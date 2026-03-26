import { useState, useEffect, useMemo } from "react";
import { Plus, ListChecks, Loader2, Calendar } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { format, subDays, startOfDay } from "date-fns";
import { HabitFormDialog } from "@/components/habits/HabitFormDialog";
import { HabitCard } from "@/components/habits/HabitCard";
import type { Tables } from "@/integrations/supabase/types";

type Habit = Tables<"habits">;
type HabitLog = Tables<"habit_logs">;

const Habits = () => {
  const { user } = useAuth();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<HabitLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);

  const today = format(new Date(), "yyyy-MM-dd");

  useEffect(() => {
    if (user) fetchData();
  }, [user]);

  const fetchData = async () => {
    try {
      const [habitsRes, logsRes] = await Promise.all([
        supabase.from("habits").select("*").eq("user_id", user!.id).order("created_at", { ascending: true }),
        supabase.from("habit_logs").select("*").eq("user_id", user!.id).gte("logged_date", format(subDays(new Date(), 30), "yyyy-MM-dd")),
      ]);
      if (habitsRes.error) throw habitsRes.error;
      if (logsRes.error) throw logsRes.error;
      setHabits(habitsRes.data || []);
      setLogs(logsRes.data || []);
    } catch {
      toast.error("Failed to load habits");
    } finally {
      setLoading(false);
    }
  };

  const todayCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    logs.filter((l) => l.logged_date === today).forEach((l) => {
      counts[l.habit_id] = (counts[l.habit_id] || 0) + (l.count || 1);
    });
    return counts;
  }, [logs, today]);

  const streaks = useMemo(() => {
    const result: Record<string, number> = {};
    habits.forEach((h) => {
      let streak = 0;
      for (let i = 0; i < 365; i++) {
        const d = format(subDays(new Date(), i), "yyyy-MM-dd");
        const hasLog = logs.some((l) => l.habit_id === h.id && l.logged_date === d);
        if (hasLog) streak++;
        else break;
      }
      result[h.id] = streak;
    });
    return result;
  }, [habits, logs]);

  const handleCreate = async (data: any) => {
    const { error } = await supabase.from("habits").insert({ ...data, user_id: user!.id });
    if (error) { toast.error("Failed to create habit"); throw error; }
    toast.success("Habit created!");
    fetchData();
  };

  const handleUpdate = async (data: any) => {
    if (!editingHabit) return;
    const { error } = await supabase.from("habits").update(data).eq("id", editingHabit.id);
    if (error) { toast.error("Failed to update habit"); throw error; }
    toast.success("Habit updated!");
    setEditingHabit(null);
    fetchData();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this habit and all its logs?")) return;
    const { error } = await supabase.from("habits").delete().eq("id", id);
    if (error) { toast.error("Failed to delete"); return; }
    toast.success("Habit deleted");
    fetchData();
  };

  const handleLog = async (habitId: string) => {
    const { error } = await supabase.from("habit_logs").insert({
      habit_id: habitId,
      user_id: user!.id,
      logged_date: today,
      count: 1,
    });
    if (error) { toast.error("Failed to log"); return; }
    fetchData();
  };

  const activeHabits = habits.filter((h) => h.is_active);
  const completedToday = activeHabits.filter((h) => (todayCounts[h.id] || 0) >= (h.target_count || 1)).length;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground">Habit Tracker</h1>
          <p className="text-muted-foreground mt-1">Build healthy routines, one day at a time</p>
        </div>
        <Button onClick={() => { setEditingHabit(null); setDialogOpen(true); }}>
          <Plus className="w-4 h-4 mr-2" /> New Habit
        </Button>
      </div>

      {/* Today's Summary */}
      {activeHabits.length > 0 && (
        <div className="bg-card shadow-card rounded-xl p-4 flex items-center gap-4">
          <Calendar className="w-8 h-8 text-primary" />
          <div>
            <p className="font-semibold text-foreground">Today — {format(new Date(), "EEEE, MMM d")}</p>
            <p className="text-sm text-muted-foreground">
              {completedToday}/{activeHabits.length} habits completed
            </p>
          </div>
          <div className="ml-auto">
            <div className="text-2xl font-bold text-primary">
              {activeHabits.length > 0 ? Math.round((completedToday / activeHabits.length) * 100) : 0}%
            </div>
          </div>
        </div>
      )}

      {/* Habits List */}
      {activeHabits.length === 0 ? (
        <div className="bg-card shadow-card rounded-xl p-8 flex flex-col items-center justify-center min-h-[300px]">
          <ListChecks className="w-12 h-12 text-muted-foreground/40 mb-4" />
          <p className="text-muted-foreground font-medium">No habits yet</p>
          <p className="text-sm text-muted-foreground/70 mb-4">Start building your daily routine</p>
          <Button onClick={() => { setEditingHabit(null); setDialogOpen(true); }}>
            <Plus className="w-4 h-4 mr-2" /> Create First Habit
          </Button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {activeHabits.map((habit) => (
            <HabitCard
              key={habit.id}
              habit={habit}
              todayCount={todayCounts[habit.id] || 0}
              streak={streaks[habit.id] || 0}
              onLog={() => handleLog(habit.id)}
              onEdit={() => { setEditingHabit(habit); setDialogOpen(true); }}
              onDelete={() => handleDelete(habit.id)}
            />
          ))}
        </div>
      )}

      <HabitFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        habit={editingHabit}
        onSave={editingHabit ? handleUpdate : handleCreate}
      />
    </div>
  );
};

export default Habits;

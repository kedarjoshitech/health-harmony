import { useState, useEffect, useCallback } from "react";
import { Plus, Target, Loader2, Trophy, RefreshCw } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { GoalFormDialog } from "@/components/goals/GoalFormDialog";
import { GoalCard } from "@/components/goals/GoalCard";
import { computeGoalProgress } from "@/lib/goalProgress";

const Goals = () => {
  const { user } = useAuth();
  const [goals, setGoals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<any>(null);
  const [tab, setTab] = useState("active");

  const [refreshing, setRefreshing] = useState(false);

  const fetchGoals = useCallback(async () => {
    const { data, error } = await supabase
      .from("goals")
      .select("*")
      .eq("user_id", user!.id)
      .order("created_at", { ascending: false });
    if (error) { toast.error("Failed to load goals"); }
    const goalsData = data || [];

    // Auto-compute progress from real data
    try {
      const progressMap = await computeGoalProgress(goalsData, user!.id);
      for (const g of goalsData) {
        if (progressMap.has(g.id)) {
          g.current_value = progressMap.get(g.id);
        }
      }
    } catch (e) {
      console.error("Progress calc error:", e);
    }

    setGoals(goalsData);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (user) fetchGoals();
  }, [user, fetchGoals]);

  const handleRefreshProgress = async () => {
    setRefreshing(true);
    await fetchGoals();
    toast.success("Progress updated from your latest data!");
    setRefreshing(false);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this goal?")) return;
    const { error } = await supabase.from("goals").delete().eq("id", id);
    if (error) { toast.error("Failed to delete"); return; }
    toast.success("Goal deleted");
    fetchGoals();
  };

  const handleStatusChange = async (id: string, status: string) => {
    const { error } = await supabase.from("goals").update({ status }).eq("id", id);
    if (error) { toast.error("Failed to update"); return; }
    toast.success(status === "completed" ? "🎉 Goal completed!" : `Goal ${status}`);
    fetchGoals();
  };

  const activeGoals = goals.filter((g) => g.status === "active");
  const completedGoals = goals.filter((g) => g.status === "completed");
  const pausedGoals = goals.filter((g) => g.status === "paused" || g.status === "abandoned");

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
          <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground">Goals & Motivation</h1>
          <p className="text-muted-foreground mt-1">Set targets, track progress, stay motivated</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" onClick={handleRefreshProgress} disabled={refreshing} title="Refresh progress from data">
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
          </Button>
          <Button onClick={() => { setEditingGoal(null); setFormOpen(true); }}>
            <Plus className="w-4 h-4 mr-2" /> Add Goal
          </Button>
        </div>
      </div>

      {/* Summary */}
      {goals.length > 0 && (
        <div className="bg-card shadow-card rounded-xl p-4 flex items-center gap-4">
          <Trophy className="w-8 h-8 text-primary" />
          <div>
            <p className="font-semibold text-foreground">{activeGoals.length} active goal{activeGoals.length !== 1 ? "s" : ""}</p>
            <p className="text-sm text-muted-foreground">{completedGoals.length} completed</p>
          </div>
        </div>
      )}

      {goals.length === 0 ? (
        <div className="bg-card shadow-card rounded-xl p-8 flex flex-col items-center justify-center min-h-[300px]">
          <Target className="w-12 h-12 text-muted-foreground/40 mb-4" />
          <p className="text-muted-foreground font-medium">No goals set yet</p>
          <p className="text-sm text-muted-foreground/70 mb-4">Set health goals to track your progress</p>
          <Button onClick={() => { setEditingGoal(null); setFormOpen(true); }}>
            <Plus className="w-4 h-4 mr-2" /> Set Your First Goal
          </Button>
        </div>
      ) : (
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="active">Active ({activeGoals.length})</TabsTrigger>
            <TabsTrigger value="completed">Completed ({completedGoals.length})</TabsTrigger>
            <TabsTrigger value="paused">Paused ({pausedGoals.length})</TabsTrigger>
          </TabsList>
          <TabsContent value="active" className="mt-4">
            {activeGoals.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No active goals</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {activeGoals.map((g) => (
                  <GoalCard
                    key={g.id}
                    goal={g}
                    onEdit={() => { setEditingGoal(g); setFormOpen(true); }}
                    onDelete={() => handleDelete(g.id)}
                    onStatusChange={(s) => handleStatusChange(g.id, s)}
                  />
                ))}
              </div>
            )}
          </TabsContent>
          <TabsContent value="completed" className="mt-4">
            {completedGoals.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No completed goals yet</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {completedGoals.map((g) => (
                  <GoalCard
                    key={g.id}
                    goal={g}
                    onEdit={() => { setEditingGoal(g); setFormOpen(true); }}
                    onDelete={() => handleDelete(g.id)}
                    onStatusChange={(s) => handleStatusChange(g.id, s)}
                  />
                ))}
              </div>
            )}
          </TabsContent>
          <TabsContent value="paused" className="mt-4">
            {pausedGoals.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No paused goals</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {pausedGoals.map((g) => (
                  <GoalCard
                    key={g.id}
                    goal={g}
                    onEdit={() => { setEditingGoal(g); setFormOpen(true); }}
                    onDelete={() => handleDelete(g.id)}
                    onStatusChange={(s) => handleStatusChange(g.id, s)}
                  />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      )}

      <GoalFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        goal={editingGoal}
        onSave={fetchGoals}
      />
    </div>
  );
};

export default Goals;

import { useState, useEffect, useMemo } from "react";
import { Plus, Pill, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { format } from "date-fns";
import { SupplementFormDialog } from "@/components/supplements/SupplementFormDialog";
import { ScheduleDialog } from "@/components/supplements/ScheduleDialog";
import { SupplementCard } from "@/components/supplements/SupplementCard";
import type { Tables } from "@/integrations/supabase/types";

type Supplement = Tables<"supplements">;
type Schedule = Tables<"supplement_schedules">;
type SupplementLog = Tables<"supplement_logs">;

const Supplements = () => {
  const { user } = useAuth();
  const [supplements, setSupplements] = useState<Supplement[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [logs, setLogs] = useState<SupplementLog[]>([]);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editingSupplement, setEditingSupplement] = useState<Supplement | null>(null);

  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleSupplementId, setScheduleSupplementId] = useState<string>("");
  const [scheduleSupplementName, setScheduleSupplementName] = useState("");
  const [editingSchedule, setEditingSchedule] = useState<Schedule | null>(null);

  const today = format(new Date(), "yyyy-MM-dd");

  useEffect(() => {
    if (user) fetchAll();
  }, [user]);

  const fetchAll = async () => {
    try {
      const [supRes, schRes, logRes] = await Promise.all([
        supabase.from("supplements").select("*").eq("user_id", user!.id).order("created_at"),
        supabase.from("supplement_schedules").select("*").eq("user_id", user!.id),
        supabase
          .from("supplement_logs")
          .select("*")
          .eq("user_id", user!.id)
          .gte("taken_at", `${today}T00:00:00`)
          .lte("taken_at", `${today}T23:59:59`),
      ]);
      if (supRes.error) throw supRes.error;
      if (schRes.error) throw schRes.error;
      if (logRes.error) throw logRes.error;
      setSupplements(supRes.data || []);
      setSchedules(schRes.data || []);
      setLogs(logRes.data || []);
    } catch {
      toast.error("Failed to load supplements");
    } finally {
      setLoading(false);
    }
  };

  // Group schedules & logs by supplement
  const schedulesBySupp = useMemo(() => {
    const map: Record<string, Schedule[]> = {};
    schedules.forEach((s) => {
      (map[s.supplement_id] ||= []).push(s);
    });
    return map;
  }, [schedules]);

  const takenTodayBySupp = useMemo(() => {
    const map: Record<string, number> = {};
    logs.filter((l) => l.status === "taken").forEach((l) => {
      map[l.supplement_id] = (map[l.supplement_id] || 0) + 1;
    });
    return map;
  }, [logs]);

  // CRUD supplements
  const handleCreateSupplement = async (data: any) => {
    const { error } = await supabase.from("supplements").insert({ ...data, user_id: user!.id });
    if (error) { toast.error("Failed to add"); throw error; }
    toast.success("Supplement added!");
    fetchAll();
  };

  const handleUpdateSupplement = async (data: any) => {
    if (!editingSupplement) return;
    const { error } = await supabase.from("supplements").update(data).eq("id", editingSupplement.id);
    if (error) { toast.error("Failed to update"); throw error; }
    toast.success("Updated!");
    setEditingSupplement(null);
    fetchAll();
  };

  const handleDeleteSupplement = async (id: string) => {
    if (!confirm("Delete this supplement and all its schedules/logs?")) return;
    const { error } = await supabase.from("supplements").delete().eq("id", id);
    if (error) { toast.error("Failed to delete"); return; }
    toast.success("Deleted");
    fetchAll();
  };

  // CRUD schedules
  const handleCreateSchedule = async (data: any) => {
    const { error } = await supabase.from("supplement_schedules").insert({
      ...data,
      supplement_id: scheduleSupplementId,
      user_id: user!.id,
    });
    if (error) { toast.error("Failed to add schedule"); throw error; }
    toast.success("Schedule added!");
    fetchAll();
  };

  const handleUpdateSchedule = async (data: any) => {
    if (!editingSchedule) return;
    const { error } = await supabase.from("supplement_schedules").update(data).eq("id", editingSchedule.id);
    if (error) { toast.error("Failed to update schedule"); throw error; }
    toast.success("Schedule updated!");
    setEditingSchedule(null);
    fetchAll();
  };

  const handleDeleteSchedule = async (id: string) => {
    const { error } = await supabase.from("supplement_schedules").delete().eq("id", id);
    if (error) { toast.error("Failed to delete schedule"); return; }
    toast.success("Schedule removed");
    fetchAll();
  };

  // Log intake
  const handleLog = async (supplementId: string, status: "taken" | "skipped") => {
    const { error } = await supabase.from("supplement_logs").insert({
      supplement_id: supplementId,
      user_id: user!.id,
      status,
    });
    if (error) { toast.error("Failed to log"); return; }
    toast.success(status === "taken" ? "Logged as taken ✅" : "Skipped");
    fetchAll();
  };

  const activeSupplements = supplements.filter((s) => s.is_active);
  const totalDoses = activeSupplements.reduce((sum, s) => sum + (schedulesBySupp[s.id]?.length || 0), 0);
  const takenTotal = Object.values(takenTodayBySupp).reduce((a, b) => a + b, 0);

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
          <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground">Supplements & Medications</h1>
          <p className="text-muted-foreground mt-1">Track your daily supplement and medication intake</p>
        </div>
        <Button onClick={() => { setEditingSupplement(null); setFormOpen(true); }}>
          <Plus className="w-4 h-4 mr-2" /> Add
        </Button>
      </div>

      {/* Today's Summary */}
      {totalDoses > 0 && (
        <div className="bg-card shadow-card rounded-xl p-4 flex items-center gap-4">
          <Pill className="w-8 h-8 text-primary" />
          <div>
            <p className="font-semibold text-foreground">Today — {format(new Date(), "EEEE, MMM d")}</p>
            <p className="text-sm text-muted-foreground">{takenTotal}/{totalDoses} doses taken</p>
          </div>
          <div className="ml-auto">
            <div className="text-2xl font-bold text-primary">
              {totalDoses > 0 ? Math.round((takenTotal / totalDoses) * 100) : 0}%
            </div>
          </div>
        </div>
      )}

      {/* Supplements List */}
      {activeSupplements.length === 0 ? (
        <div className="bg-card shadow-card rounded-xl p-8 flex flex-col items-center justify-center min-h-[300px]">
          <Pill className="w-12 h-12 text-muted-foreground/40 mb-4" />
          <p className="text-muted-foreground font-medium">No supplements configured</p>
          <p className="text-sm text-muted-foreground/70 mb-4">Add your supplements and set schedules</p>
          <Button onClick={() => { setEditingSupplement(null); setFormOpen(true); }}>
            <Plus className="w-4 h-4 mr-2" /> Add First Supplement
          </Button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {activeSupplements.map((supp) => (
            <SupplementCard
              key={supp.id}
              supplement={supp}
              schedules={schedulesBySupp[supp.id] || []}
              takenToday={takenTodayBySupp[supp.id] || 0}
              totalSchedules={(schedulesBySupp[supp.id] || []).length}
              onLog={(status) => handleLog(supp.id, status)}
              onEdit={() => { setEditingSupplement(supp); setFormOpen(true); }}
              onDelete={() => handleDeleteSupplement(supp.id)}
              onAddSchedule={() => {
                setScheduleSupplementId(supp.id);
                setScheduleSupplementName(supp.name);
                setEditingSchedule(null);
                setScheduleOpen(true);
              }}
              onEditSchedule={(sch) => {
                setScheduleSupplementId(supp.id);
                setScheduleSupplementName(supp.name);
                setEditingSchedule(sch);
                setScheduleOpen(true);
              }}
              onDeleteSchedule={handleDeleteSchedule}
            />
          ))}
        </div>
      )}

      <SupplementFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        supplement={editingSupplement}
        onSave={editingSupplement ? handleUpdateSupplement : handleCreateSupplement}
      />

      <ScheduleDialog
        open={scheduleOpen}
        onOpenChange={setScheduleOpen}
        supplementName={scheduleSupplementName}
        schedule={editingSchedule}
        onSave={editingSchedule ? handleUpdateSchedule : handleCreateSchedule}
      />
    </div>
  );
};

export default Supplements;

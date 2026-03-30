import { supabase } from "@/integrations/supabase/client";
import { format, subDays } from "date-fns";

/**
 * Compute current_value for each goal based on real data from
 * health_metrics, habit_logs, and supplement_logs.
 */
export async function computeGoalProgress(
  goals: any[],
  userId: string
): Promise<Map<string, number>> {
  const progress = new Map<string, number>();
  const today = format(new Date(), "yyyy-MM-dd");

  // Batch-fetch latest health metrics (most recent per type)
  const { data: metrics } = await supabase
    .from("health_metrics")
    .select("metric_type, value, recorded_at")
    .eq("user_id", userId)
    .order("recorded_at", { ascending: false })
    .limit(200);

  const latestByType = new Map<string, number>();
  if (metrics) {
    for (const m of metrics) {
      if (!latestByType.has(m.metric_type)) {
        latestByType.set(m.metric_type, m.value);
      }
    }
  }

  // Fetch today's habit logs for streak / completion
  const { data: habitLogs } = await supabase
    .from("habit_logs")
    .select("habit_id, logged_date")
    .eq("user_id", userId)
    .gte("logged_date", format(subDays(new Date(), 60), "yyyy-MM-dd"))
    .order("logged_date", { ascending: false });

  // Fetch active habits
  const { data: habits } = await supabase
    .from("habits")
    .select("id")
    .eq("user_id", userId)
    .eq("is_active", true);

  // Compute longest current streak across all habits
  const habitStreaks = new Map<string, number>();
  if (habitLogs && habits) {
    for (const habit of habits) {
      let streak = 0;
      let checkDate = new Date();
      const logsForHabit = habitLogs
        .filter((l) => l.habit_id === habit.id)
        .map((l) => l.logged_date);
      const logSet = new Set(logsForHabit);
      for (let i = 0; i < 60; i++) {
        const dateStr = format(checkDate, "yyyy-MM-dd");
        if (logSet.has(dateStr)) {
          streak++;
          checkDate = subDays(checkDate, 1);
        } else {
          break;
        }
      }
      habitStreaks.set(habit.id, streak);
    }
  }
  const maxStreak = Math.max(0, ...Array.from(habitStreaks.values()));

  // Fetch today's supplement data for adherence
  const { data: suppLogs } = await supabase
    .from("supplement_logs")
    .select("supplement_id, status")
    .eq("user_id", userId)
    .gte("taken_at", `${today}T00:00:00`)
    .lte("taken_at", `${today}T23:59:59`);

  const { data: schedules } = await supabase
    .from("supplement_schedules")
    .select("supplement_id")
    .eq("user_id", userId)
    .eq("is_active", true);

  const totalSchedules = schedules?.length || 0;
  const takenToday = suppLogs?.filter((l) => l.status === "taken").length || 0;
  const adherencePercent = totalSchedules > 0 ? Math.round((takenToday / totalSchedules) * 100) : 0;

  // K-Glim M specific adherence
  const { data: kglimSupps } = await supabase
    .from("supplements")
    .select("id")
    .eq("user_id", userId)
    .ilike("name", "%k-glim%");

  let kglimAdherence = 0;
  if (kglimSupps && kglimSupps.length > 0) {
    const kglimIds = kglimSupps.map((s) => s.id);
    const kglimSchedules = schedules?.filter((s) => kglimIds.includes(s.supplement_id)).length || 0;
    const kglimTaken = suppLogs?.filter((l) => kglimIds.includes(l.supplement_id) && l.status === "taken").length || 0;
    kglimAdherence = kglimSchedules > 0 ? Math.round((kglimTaken / kglimSchedules) * 100) : 0;
  }

  // Map each goal to its computed progress
  for (const goal of goals) {
    const mt = goal.metric_type;
    let value: number | null = null;

    // Health metric goals — use latest reading
    if (latestByType.has(mt)) {
      value = latestByType.get(mt)!;
    }

    // Special computed types
    switch (mt) {
      case "supplement_adherence":
        value = adherencePercent;
        break;
      case "kglim_adherence":
        value = kglimAdherence;
        break;
      case "habit_streak":
        value = maxStreak;
        break;
      case "water_intake": {
        // Use today's water metric if logged
        const waterMetric = metrics?.find(
          (m) => m.metric_type === "water" && m.recorded_at.startsWith(today)
        );
        value = waterMetric ? waterMetric.value : 0;
        break;
      }
    }

    if (value !== null) {
      progress.set(goal.id, value);
    }
  }

  return progress;
}

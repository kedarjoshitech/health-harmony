import { supabase } from "@/integrations/supabase/client";
import { format, subDays } from "date-fns";

export interface Achievement {
  id: string;
  title: string;
  description: string;
  emoji: string;
  unlocked: boolean;
  progress?: number; // 0-100
  category: "streak" | "habit" | "supplement" | "health" | "goal";
}

export async function computeAchievements(userId: string): Promise<Achievement[]> {
  const today = format(new Date(), "yyyy-MM-dd");

  // Fetch data in parallel
  const [habitsRes, habitLogsRes, suppsRes, suppLogsRes, schedulesRes, goalsRes, metricsRes] = await Promise.all([
    supabase.from("habits").select("id").eq("user_id", userId).eq("is_active", true),
    supabase.from("habit_logs").select("habit_id, logged_date").eq("user_id", userId).gte("logged_date", format(subDays(new Date(), 90), "yyyy-MM-dd")).order("logged_date", { ascending: false }),
    supabase.from("supplements").select("id").eq("user_id", userId).eq("is_active", true),
    supabase.from("supplement_logs").select("supplement_id, status, taken_at").eq("user_id", userId).gte("taken_at", format(subDays(new Date(), 90), "yyyy-MM-dd") + "T00:00:00").eq("status", "taken"),
    supabase.from("supplement_schedules").select("supplement_id").eq("user_id", userId).eq("is_active", true),
    supabase.from("goals").select("id, status").eq("user_id", userId),
    supabase.from("health_metrics").select("id, metric_type").eq("user_id", userId),
  ]);

  const habits = habitsRes.data || [];
  const habitLogs = habitLogsRes.data || [];
  const supps = suppsRes.data || [];
  const suppLogs = suppLogsRes.data || [];
  const schedules = schedulesRes.data || [];
  const goals = goalsRes.data || [];
  const metrics = metricsRes.data || [];

  // === Compute streaks ===
  // Overall streak: days where at least one habit was logged
  let overallStreak = 0;
  for (let i = 0; i < 90; i++) {
    const d = format(subDays(new Date(), i), "yyyy-MM-dd");
    const hasLog = habitLogs.some((l) => l.logged_date === d);
    if (hasLog) overallStreak++;
    else if (i > 0) break;
    else break;
  }

  // Perfect day streak: days where ALL active habits were logged
  let perfectStreak = 0;
  const habitIds = new Set(habits.map((h) => h.id));
  for (let i = 0; i < 90; i++) {
    const d = format(subDays(new Date(), i), "yyyy-MM-dd");
    const loggedIds = new Set(habitLogs.filter((l) => l.logged_date === d).map((l) => l.habit_id));
    const allDone = habits.length > 0 && [...habitIds].every((id) => loggedIds.has(id));
    if (allDone) perfectStreak++;
    else if (i > 0) break;
    else break;
  }

  // Supplement adherence days (last 30 days)
  const suppAdherenceDays = new Set<string>();
  const schedSuppIds = new Set(schedules.map((s) => s.supplement_id));
  for (let i = 0; i < 30; i++) {
    const d = format(subDays(new Date(), i), "yyyy-MM-dd");
    const dayLogs = suppLogs.filter((l) => l.taken_at.startsWith(d));
    const takenIds = new Set(dayLogs.map((l) => l.supplement_id));
    if (schedSuppIds.size > 0 && [...schedSuppIds].every((id) => takenIds.has(id))) {
      suppAdherenceDays.add(d);
    }
  }

  const goalsCompleted = goals.filter((g) => g.status === "completed").length;
  const uniqueMetricTypes = new Set(metrics.map((m) => m.metric_type)).size;
  const totalHabitLogs = habitLogs.length;

  // === Build achievements ===
  const achievements: Achievement[] = [
    // Streak badges
    {
      id: "streak-3", title: "Getting Started", description: "Log habits for 3 days in a row",
      emoji: "🔥", unlocked: overallStreak >= 3, progress: Math.min(100, (overallStreak / 3) * 100), category: "streak",
    },
    {
      id: "streak-7", title: "Week Warrior", description: "7-day habit streak",
      emoji: "⚡", unlocked: overallStreak >= 7, progress: Math.min(100, (overallStreak / 7) * 100), category: "streak",
    },
    {
      id: "streak-30", title: "Monthly Master", description: "30-day habit streak",
      emoji: "🏆", unlocked: overallStreak >= 30, progress: Math.min(100, (overallStreak / 30) * 100), category: "streak",
    },
    // Perfect day badges
    {
      id: "perfect-1", title: "Perfect Day", description: "Complete all habits in a single day",
      emoji: "⭐", unlocked: perfectStreak >= 1, progress: perfectStreak >= 1 ? 100 : 0, category: "habit",
    },
    {
      id: "perfect-7", title: "Perfect Week", description: "7 consecutive perfect days",
      emoji: "🌟", unlocked: perfectStreak >= 7, progress: Math.min(100, (perfectStreak / 7) * 100), category: "habit",
    },
    // Habit milestones
    {
      id: "habits-5", title: "Habit Builder", description: "Track 5+ active habits",
      emoji: "🎯", unlocked: habits.length >= 5, progress: Math.min(100, (habits.length / 5) * 100), category: "habit",
    },
    {
      id: "logs-50", title: "Consistent Logger", description: "Log 50 total habit entries",
      emoji: "📝", unlocked: totalHabitLogs >= 50, progress: Math.min(100, (totalHabitLogs / 50) * 100), category: "habit",
    },
    // Supplement badges
    {
      id: "supp-adherence-7", title: "Pill Perfect", description: "Take all supplements for 7 days",
      emoji: "💊", unlocked: suppAdherenceDays.size >= 7, progress: Math.min(100, (suppAdherenceDays.size / 7) * 100), category: "supplement",
    },
    {
      id: "supp-tracker", title: "Supplement Guru", description: "Track 5+ supplements",
      emoji: "🧪", unlocked: supps.length >= 5, progress: Math.min(100, (supps.length / 5) * 100), category: "supplement",
    },
    // Health metric badges
    {
      id: "metrics-3", title: "Health Monitor", description: "Track 3+ metric types",
      emoji: "📊", unlocked: uniqueMetricTypes >= 3, progress: Math.min(100, (uniqueMetricTypes / 3) * 100), category: "health",
    },
    {
      id: "metrics-100", title: "Data Driven", description: "Log 100+ health readings",
      emoji: "🔬", unlocked: metrics.length >= 100, progress: Math.min(100, (metrics.length / 100) * 100), category: "health",
    },
    // Goal badges
    {
      id: "goal-1", title: "Goal Getter", description: "Complete your first goal",
      emoji: "🏅", unlocked: goalsCompleted >= 1, progress: goalsCompleted >= 1 ? 100 : 0, category: "goal",
    },
    {
      id: "goal-5", title: "Overachiever", description: "Complete 5 goals",
      emoji: "👑", unlocked: goalsCompleted >= 5, progress: Math.min(100, (goalsCompleted / 5) * 100), category: "goal",
    },
  ];

  return achievements;
}

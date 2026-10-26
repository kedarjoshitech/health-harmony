import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";

const TABLES = [
  "profiles",
  "habits",
  "habit_logs",
  "supplements",
  "supplement_schedules",
  "supplement_logs",
  "health_metrics",
  "water_logs",
  "water_settings",
  "goals",
  "documents",
  "exercises",
  "workout_templates",
  "workout_template_exercises",
  "workout_sessions",
  "workout_sets",
  "personal_records",
  "push_subscriptions",
  "food_items",
  "food_logs",
  "glucose_readings",
  "glucose_settings",
  "pain_logs",
] as const;

export interface BackupResult {
  generatedAt: string;
  userId: string;
  counts: Record<string, number>;
  data: Record<string, unknown[]>;
}

export async function buildFullBackup(userId: string): Promise<BackupResult> {
  const data: Record<string, unknown[]> = {};
  const counts: Record<string, number> = {};

  for (const table of TABLES) {
    let all: unknown[] = [];
    let from = 0;
    const pageSize = 1000;
    // paginate to bypass 1000 row default
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const { data: rows, error } = await supabase
        .from(table as any)
        .select("*")
        .eq("user_id", userId)
        .range(from, from + pageSize - 1);
      if (error) {
        // profiles table also has user_id — if any table doesn't, skip gracefully
        console.error(`Backup error on ${table}:`, error.message);
        break;
      }
      if (!rows || rows.length === 0) break;
      all = all.concat(rows);
      if (rows.length < pageSize) break;
      from += pageSize;
    }
    data[table] = all;
    counts[table] = all.length;
  }

  return {
    generatedAt: new Date().toISOString(),
    userId,
    counts,
    data,
  };
}

export function downloadBackup(backup: BackupResult) {
  const json = JSON.stringify(backup, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `health-backup-${format(new Date(), "yyyy-MM-dd-HHmm")}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

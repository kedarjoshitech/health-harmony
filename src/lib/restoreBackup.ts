import { supabase } from "@/integrations/supabase/client";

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
  "pain_logs",
] as const;

export interface RestoreResult {
  inserted: Record<string, number>;
  skipped: Record<string, number>;
  errors: Record<string, string>;
}

export interface BackupFile {
  generatedAt?: string;
  userId?: string;
  counts?: Record<string, number>;
  data: Record<string, unknown[]>;
}

export function parseBackupFile(text: string): BackupFile {
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== "object" || !parsed.data || typeof parsed.data !== "object") {
    throw new Error("Invalid backup file: missing 'data' section.");
  }
  return parsed as BackupFile;
}

const BATCH = 200;

export async function restoreBackup(
  userId: string,
  backup: BackupFile,
  onProgress?: (table: string, done: number, total: number) => void,
): Promise<RestoreResult> {
  const inserted: Record<string, number> = {};
  const skipped: Record<string, number> = {};
  const errors: Record<string, string> = {};

  for (const table of TABLES) {
    const rows = (backup.data[table] as Record<string, unknown>[] | undefined) ?? [];
    inserted[table] = 0;
    skipped[table] = 0;
    if (rows.length === 0) {
      onProgress?.(table, 0, 0);
      continue;
    }

    // Force user_id to current user (security: never restore another user's id)
    const safeRows = rows.map((r) => ({ ...r, user_id: userId }));

    for (let i = 0; i < safeRows.length; i += BATCH) {
      const chunk = safeRows.slice(i, i + BATCH);
      const { error, count } = await supabase
        .from(table as any)
        .upsert(chunk as any, { onConflict: "id", ignoreDuplicates: false, count: "exact" });
      if (error) {
        errors[table] = error.message;
        skipped[table] += chunk.length;
        break;
      }
      inserted[table] += count ?? chunk.length;
      onProgress?.(table, Math.min(i + BATCH, safeRows.length), safeRows.length);
    }
  }

  return { inserted, skipped, errors };
}

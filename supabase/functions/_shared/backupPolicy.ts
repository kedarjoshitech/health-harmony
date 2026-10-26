// Pure rules for the monthly GitHub backup + space-safety purge.
// No Deno/npm imports so the app's test runner can verify these rules too.

/** Every table saved in a backup (same shape as the in-app JSON backup). */
export const BACKUP_TABLES = [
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
  "food_items",
  "food_logs",
  "glucose_readings",
  "glucose_settings",
  "pain_logs",
] as const;
// Deliberately excluded: google_health_tokens and push_subscriptions (login
// tokens / device keys must never be written to a repository).

/** Only purge when the database itself reaches this size (2 GB). */
export const PURGE_THRESHOLD_BYTES = 2 * 1024 * 1024 * 1024;

/** Even when purging, always keep the most recent 12 months in the app. */
export const PURGE_KEEP_MONTHS = 12;

/** High-volume log tables that may be trimmed (never settings, presets or gym records). */
export const PURGEABLE_TABLES: { table: string; column: string; isDate?: boolean }[] = [
  { table: "glucose_readings", column: "recorded_at" },
  { table: "health_metrics", column: "recorded_at" },
  { table: "water_logs", column: "logged_at" },
  { table: "food_logs", column: "consumed_at" },
  { table: "supplement_logs", column: "taken_at" },
  { table: "habit_logs", column: "logged_date", isDate: true },
  { table: "pain_logs", column: "occurred_at" },
];

/** Purge only right after a successful backup AND when the database is near full. */
export function shouldPurge(
  dbSizeBytes: number,
  backupSucceeded: boolean,
  thresholdBytes: number = PURGE_THRESHOLD_BYTES,
): boolean {
  return backupSucceeded && Number.isFinite(dbSizeBytes) && dbSizeBytes >= thresholdBytes;
}

/** Rows strictly older than this moment may be purged. */
export function purgeCutoff(now: Date, keepMonths: number = PURGE_KEEP_MONTHS): Date {
  const d = new Date(now.getTime());
  d.setUTCMonth(d.getUTCMonth() - keepMonths);
  return d;
}

/** "YYYY-MM" folder name for a backup run, in the given timezone. */
export function backupMonthLabel(now: Date, timeZone = "Asia/Kolkata"): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit" })
    .formatToParts(now);
  const y = parts.find((p) => p.type === "year")?.value;
  const m = parts.find((p) => p.type === "month")?.value;
  return `${y}-${m}`;
}

/** Safe file name for one person's backup. */
export function backupFileSlug(displayName: string | null | undefined, userId: string): string {
  const base = (displayName || "user")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "user";
  return `${base}-${userId.slice(0, 8)}`;
}

# Project rules

- Backup/purge rules (tables, threshold, keep window) live only in `supabase/functions/_shared/backupPolicy.ts` and are covered by `src/test/backupRules.test.ts` — one source of truth shared by the backup function and tests.
- Cron-triggered edge functions authenticate with the `x-cron-secret` header (`CRON_SECRET`); cron jobs are created with run_sql, never in migrations, because they embed project-specific secrets.
- GitHub backups go through the connector gateway as a single Git Data API commit per run (blobs → tree → commit → ref) so a month's files land atomically; the target repo must be private or the run aborts.
- Backup files use the same JSON shape as the in-app download (`generatedAt`, `counts`, `data`) so any backup can be restored from Settings → Restore.

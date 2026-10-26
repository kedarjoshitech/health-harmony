import { describe, expect, it } from "vitest";
import { format } from "date-fns";
import {
  BACKUP_TABLES,
  PURGE_THRESHOLD_BYTES,
  backupMonthLabel,
  purgeCutoff,
  shouldPurge,
} from "../../supabase/functions/_shared/backupPolicy";
import { lastMonthRange, lastWeekRange } from "@/lib/reviewPeriods";

const GB = 1024 * 1024 * 1024;

describe("monthly backup & purge rules", () => {
  it("never purges while the database is small (today ~35 MB)", () => {
    expect(shouldPurge(35 * 1024 * 1024, true)).toBe(false);
  });

  it("purges only once the database reaches 2 GB", () => {
    expect(PURGE_THRESHOLD_BYTES).toBe(2 * GB);
    expect(shouldPurge(2 * GB, true)).toBe(true);
  });

  it("never purges if the backup did not succeed, even when full", () => {
    expect(shouldPurge(5 * GB, false)).toBe(false);
  });

  it("keeps the most recent 12 months when purging", () => {
    const cutoff = purgeCutoff(new Date("2026-11-01T00:00:00Z"));
    expect(cutoff.toISOString()).toBe("2025-11-01T00:00:00.000Z");
  });

  it("names the backup folder by the India-time month", () => {
    // 1 Nov 00:00 UTC is already 1 Nov 05:30 in India
    expect(backupMonthLabel(new Date("2026-11-01T00:00:00Z"))).toBe("2026-11");
  });

  it("backs up glucose and pain data but never login tokens or device keys", () => {
    const tables: readonly string[] = BACKUP_TABLES;
    expect(tables).toContain("glucose_readings");
    expect(tables).toContain("pain_logs");
    expect(tables).not.toContain("google_health_tokens");
    expect(tables).not.toContain("push_subscriptions");
  });
});

describe("review report periods", () => {
  it("weekly review covers the previous Monday to Sunday", () => {
    const r = lastWeekRange(new Date(2026, 9, 26, 9)); // Mon 26 Oct 2026
    expect(format(r.from, "yyyy-MM-dd")).toBe("2026-10-19");
    expect(format(r.to, "yyyy-MM-dd")).toBe("2026-10-25");
  });

  it("monthly review on the 1st covers the whole previous month", () => {
    const r = lastMonthRange(new Date(2026, 10, 1, 9)); // 1 Nov 2026
    expect(format(r.from, "yyyy-MM-dd")).toBe("2026-10-01");
    expect(format(r.to, "yyyy-MM-dd")).toBe("2026-10-31");
  });
});

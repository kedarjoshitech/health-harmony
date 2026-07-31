// Pulls recent activity / health metrics from the Google Health API and writes them into public.health_metrics.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const CLIENT_ID = Deno.env.get("GOOGLE_HEALTH_CLIENT_ID")!;
const CLIENT_SECRET = Deno.env.get("GOOGLE_HEALTH_CLIENT_SECRET")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const API_BASE = "https://health.googleapis.com/v4";

function toISODate(d: Date) {
  return d.toISOString().slice(0, 10);
}

function toISOTime(d: Date) {
  return d.toISOString();
}

function dateAtMidnightUTC(dateStr: string) {
  return `${dateStr}T00:00:00Z`;
}

async function refreshIfNeeded(admin: any, row: any) {
  const expiresAt = new Date(row.expires_at).getTime();
  if (expiresAt - Date.now() > 60_000) return row;
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: row.refresh_token,
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
    }),
  });
  const j = await res.json();
  if (!res.ok) throw new Error("refresh failed: " + JSON.stringify(j));
  const newExpiry = new Date(Date.now() + (j.expires_in ?? 3600) * 1000).toISOString();
  await admin.from("google_health_tokens").update({
    access_token: j.access_token,
    refresh_token: j.refresh_token ?? row.refresh_token,
    expires_at: newExpiry,
  }).eq("user_id", row.user_id);
  return { ...row, access_token: j.access_token, refresh_token: j.refresh_token ?? row.refresh_token, expires_at: newExpiry };
}

async function listDataPoints(token: string, dataType: string, filter: string, pageToken?: string) {
  const url = new URL(`${API_BASE}/users/me/dataTypes/${dataType}/dataPoints`);
  url.searchParams.set("filter", filter);
  if (pageToken) url.searchParams.set("pageToken", pageToken);
  const r = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
  });
  if (!r.ok) {
    const t = await r.text();
    console.error(`API error ${dataType}`, r.status, t);
    return { dataPoints: [], nextPageToken: "" };
  }
  return r.json() as Promise<{ dataPoints: any[]; nextPageToken?: string }>;
}

async function* listAllDataPoints(token: string, dataType: string, filter: string) {
  let pageToken: string | undefined;
  do {
    const page = await listDataPoints(token, dataType, filter, pageToken);
    for (const dp of page.dataPoints ?? []) yield dp;
    pageToken = page.nextPageToken;
  } while (pageToken);
}

function parseDateField(dateObj: any): string {
  if (!dateObj) return "";
  if (dateObj.year != null && dateObj.month != null && dateObj.day != null) {
    const m = String(dateObj.month).padStart(2, "0");
    const d = String(dateObj.day).padStart(2, "0");
    return `${dateObj.year}-${m}-${d}`;
  }
  return String(dateObj);
}

async function syncUser(admin: any, row: any) {
  row = await refreshIfNeeded(admin, row);
  const token = row.access_token;

  const end = new Date();
  const start = new Date();
  start.setUTCDate(end.getUTCDate() - 6); // last 7 days inclusive
  start.setUTCHours(0, 0, 0, 0);
  end.setUTCHours(23, 59, 59, 999);

  const startDate = toISODate(start);
  const endDate = toISODate(end);
  const startTime = toISOTime(start);
  const endTime = toISOTime(end);

  const metrics: Array<{ metric_type: string; value: number; unit: string; recorded_at: string; source: string }> = [];

  // Steps: sum interval counts per day.
  const stepsFilter = `steps.interval.start_time >= "${startTime}" AND steps.interval.start_time < "${endTime}"`;
  const stepsByDay = new Map<string, number>();
  for await (const dp of listAllDataPoints(token, "steps", stepsFilter)) {
    const count = Number(dp.data?.steps?.count ?? 0);
    const intervalEnd = dp.data?.steps?.interval?.endTime;
    if (!intervalEnd) continue;
    const day = intervalEnd.slice(0, 10);
    stepsByDay.set(day, (stepsByDay.get(day) || 0) + count);
  }
  for (const [day, total] of stepsByDay) {
    if (total > 0) {
      metrics.push({ metric_type: "steps", value: total, unit: "steps", recorded_at: dateAtMidnightUTC(day), source: "fitbit" });
    }
  }

  // Daily resting heart rate.
  const hrFilter = `dailyRestingHeartRate.date >= "${startDate}" AND dailyRestingHeartRate.date < "${endDate}"`;
  for await (const dp of listAllDataPoints(token, "daily-resting-heart-rate", hrFilter)) {
    const bpm = Number(dp.data?.dailyRestingHeartRate?.beatsPerMinute);
    const date = parseDateField(dp.data?.dailyRestingHeartRate?.date);
    if (!Number.isNaN(bpm) && date) {
      metrics.push({ metric_type: "heart_rate", value: bpm, unit: "bpm", recorded_at: dateAtMidnightUTC(date), source: "fitbit" });
    }
  }

  // Sleep: sum minutes asleep per day from sessions ending that day.
  const sleepFilter = `sleep.interval.end_time >= "${startTime}" AND sleep.interval.end_time < "${endTime}"`;
  const sleepByDay = new Map<string, number>();
  for await (const dp of listAllDataPoints(token, "sleep", sleepFilter)) {
    const mins = Number(dp.data?.sleep?.summary?.minutesAsleep ?? 0);
    const endTimeStr = dp.data?.sleep?.interval?.endTime;
    if (!endTimeStr) continue;
    const day = endTimeStr.slice(0, 10);
    sleepByDay.set(day, (sleepByDay.get(day) || 0) + mins);
  }
  for (const [day, total] of sleepByDay) {
    if (total > 0) {
      metrics.push({ metric_type: "sleep", value: +(total / 60).toFixed(2), unit: "hours", recorded_at: dateAtMidnightUTC(day), source: "fitbit" });
    }
  }

  // Weight: latest sample per day.
  const weightFilter = `weight.sample_time.physical_time >= "${startTime}" AND weight.sample_time.physical_time < "${endTime}"`;
  const weightByDay = new Map<string, { kg: number; time: string }>();
  for await (const dp of listAllDataPoints(token, "weight", weightFilter)) {
    const grams = dp.data?.weight?.weightGrams;
    const physicalTime = dp.data?.weight?.sampleTime?.physicalTime;
    if (grams == null || !physicalTime) continue;
    const day = physicalTime.slice(0, 10);
    const kg = Number(grams) / 1000;
    const existing = weightByDay.get(day);
    if (!existing || physicalTime > existing.time) {
      weightByDay.set(day, { kg, time: physicalTime });
    }
  }
  for (const [day, { kg }] of weightByDay) {
    metrics.push({ metric_type: "weight", value: +(kg.toFixed(2)), unit: "kg", recorded_at: dateAtMidnightUTC(day), source: "fitbit" });
  }

  // Daily oxygen saturation.
  const spo2Filter = `dailyOxygenSaturation.date >= "${startDate}" AND dailyOxygenSaturation.date < "${endDate}"`;
  for await (const dp of listAllDataPoints(token, "daily-oxygen-saturation", spo2Filter)) {
    const pct = Number(dp.data?.dailyOxygenSaturation?.averagePercentage);
    const date = parseDateField(dp.data?.dailyOxygenSaturation?.date);
    if (!Number.isNaN(pct) && date) {
      metrics.push({ metric_type: "spo2", value: pct, unit: "%", recorded_at: dateAtMidnightUTC(date), source: "fitbit" });
    }
  }

  let inserted = 0;
  let skipped = 0;
  if (metrics.length) {
    for (const m of metrics) {
      const { error } = await admin.from("health_metrics").insert({ ...m, user_id: row.user_id });
      if (error) {
        if (error.code === "23505") {
          skipped++;
        } else {
          console.error("insert err", error);
        }
      } else {
        inserted++;
      }
    }
  }

  await admin.from("google_health_tokens").update({ last_sync_at: new Date().toISOString() }).eq("user_id", row.user_id);
  return { user_id: row.user_id, inserted, skipped, metrics_found: metrics.length };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
    const authHeader = req.headers.get("Authorization");
    const cronSecret = req.headers.get("x-cron-secret");
    const isCron = cronSecret && cronSecret === Deno.env.get("CRON_SECRET");

    let targetUserId: string | null = null;
    if (!isCron) {
      if (!authHeader) {
        return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      const supabase = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: authHeader } } });
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      targetUserId = user.id;
    }

    const query = admin.from("google_health_tokens").select("*");
    const { data: rows, error } = targetUserId ? await query.eq("user_id", targetUserId) : await query;
    if (error) throw error;
    if (!rows || rows.length === 0) {
      return new Response(JSON.stringify({ synced: 0, message: "no connected accounts" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const results = [];
    for (const row of rows) {
      try {
        results.push(await syncUser(admin, row));
      } catch (e) {
        results.push({ user_id: row.user_id, error: String(e) });
      }
    }
    return new Response(JSON.stringify({ synced: results.length, results }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});

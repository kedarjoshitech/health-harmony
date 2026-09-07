// Pulls recent activity / health metrics from the Google Health API v4 and writes them into public.health_metrics.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const CLIENT_ID = (Deno.env.get("GOOGLE_OAUTH_CLIENT_ID") || "").trim();
const CLIENT_SECRET = (Deno.env.get("GOOGLE_OAUTH_CLIENT_SECRET") || "").trim();
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const API_BASE = "https://health.googleapis.com/v4";

type Metric = { metric_type: string; value: number; unit: string; recorded_at: string; source: string };

function isoDate(d: Date) {
  return d.toISOString().slice(0, 10);
}

function dayKeyUTC(dateStr: string) {
  return `${dateStr}T00:00:00Z`;
}

// Local (device) calendar day for an instant + its utc offset ("19800s").
function localDay(instant: string, utcOffset?: string) {
  const offsetSec = utcOffset ? parseInt(String(utcOffset).replace("s", ""), 10) || 0 : 0;
  return new Date(new Date(instant).getTime() + offsetSec * 1000).toISOString().slice(0, 10);
}

function civilDay(civil: any, fallbackInstant?: string, fallbackOffset?: string) {
  const d = civil?.date;
  if (d?.year && d?.month && d?.day) {
    return `${d.year}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}`;
  }
  if (fallbackInstant) return localDay(fallbackInstant, fallbackOffset);
  return "";
}

function dateObjToStr(d: any) {
  if (!d?.year || !d?.month || !d?.day) return "";
  return `${d.year}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}`;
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

// Data types this account/device actually exposes. Empty set = discovery failed,
// in which case we just try every candidate as before.
let SUPPORTED: Set<string> = new Set();

async function discoverDataTypes(token: string) {
  const ids = new Set<string>();
  for (const path of ["/users/me/dataTypes", "/dataTypes"]) {
    try {
      const r = await fetch(`${API_BASE}${path}?pageSize=200`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      });
      if (!r.ok) {
        console.error(`dataTypes ${path} ${r.status}`, (await r.text()).slice(0, 200));
        continue;
      }
      const j = await r.json();
      for (const dt of j?.dataTypes ?? []) {
        const id = dt?.dataTypeId ?? dt?.id ?? (typeof dt?.name === "string" ? dt.name.split("/").pop() : null);
        if (id) ids.add(String(id));
      }
      if (ids.size) break;
    } catch (e) {
      console.error("dataTypes discovery failed", String(e));
    }
  }
  console.log("supported data types:", Array.from(ids).join(", "));
  return ids;
}

async function listPage(token: string, dataType: string, filter: string, pageToken?: string) {
  const url = new URL(`${API_BASE}/users/me/dataTypes/${dataType}/dataPoints`);
  if (filter) url.searchParams.set("filter", filter);
  url.searchParams.set("pageSize", "1000");
  if (pageToken) url.searchParams.set("pageToken", pageToken);
  const r = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
  });
  if (!r.ok) {
    console.error(`API error ${dataType}`, r.status, (await r.text()).slice(0, 400));
    return { dataPoints: [], nextPageToken: "" };
  }
  return r.json() as Promise<{ dataPoints: any[]; nextPageToken?: string }>;
}

async function* allPoints(token: string, dataType: string, filter: string) {
  if (SUPPORTED.size && !SUPPORTED.has(dataType)) return;
  let pageToken: string | undefined;
  let guard = 0;
  do {
    const page = await listPage(token, dataType, filter, pageToken);
    for (const dp of page.dataPoints ?? []) yield dp;
    pageToken = page.nextPageToken || undefined;
  } while (pageToken && ++guard < 50);
}


async function syncUser(admin: any, row: any, days: number) {
  row = await refreshIfNeeded(admin, row);
  const token = row.access_token;
  SUPPORTED = await discoverDataTypes(token);


  const end = new Date();
  const start = new Date();
  start.setUTCDate(end.getUTCDate() - (days - 1));
  start.setUTCHours(0, 0, 0, 0);

  const startDate = isoDate(start);
  const startTime = start.toISOString();

  const metrics: Metric[] = [];
  const push = (metric_type: string, day: string, value: number, unit: string) => {
    if (!day || !Number.isFinite(value)) return;
    metrics.push({ metric_type, value: +value.toFixed(2), unit, recorded_at: dayKeyUTC(day), source: "fitbit" });
  };

  // ---- Interval-based daily sums -------------------------------------------
  const sumByDay = async (
    dataType: string,
    field: string,
    filterField: string,
    read: (o: any) => number,
  ) => {
    const map = new Map<string, number>();
    const filter = `${filterField}.interval.start_time >= "${startTime}"`;
    for await (const dp of allPoints(token, dataType, filter)) {
      const o = dp?.[field];
      if (!o?.interval) continue;
      const day = civilDay(o.interval.civilStartTime, o.interval.startTime, o.interval.startUtcOffset);
      const v = read(o);
      if (!Number.isFinite(v)) continue;
      map.set(day, (map.get(day) || 0) + v);
    }
    return map;
  };

  const steps = await sumByDay("steps", "steps", "steps", (o) => Number(o.count ?? 0));
  for (const [day, v] of steps) if (v > 0) push("steps", day, v, "steps");

  const dist = await sumByDay("distance", "distance", "distance", (o) => Number(o.millimeters ?? 0) / 1_000_000);
  for (const [day, v] of dist) if (v > 0) push("distance", day, v, "km");

  const azm = await sumByDay("active-zone-minutes", "activeZoneMinutes", "active_zone_minutes", (o) =>
    Number(o.activeZoneMinutes ?? 0) * (o.heartRateZone === "FAT_BURN" ? 1 : 2),
  );
  for (const [day, v] of azm) if (v > 0) push("active_zone_minutes", day, v, "min");

  // ---- Daily aggregate data types ------------------------------------------
  const daily = async (
    dataType: string,
    field: string,
    filterField: string,
    read: (o: any) => number,
    metricType: string,
    unit: string,
  ) => {
    const filter = `${filterField}.date >= "${startDate}"`;
    for await (const dp of allPoints(token, dataType, filter)) {
      const o = dp?.[field];
      if (!o) continue;
      push(metricType, dateObjToStr(o.date), read(o), unit);
    }
  };

  await daily("daily-resting-heart-rate", "dailyRestingHeartRate", "daily_resting_heart_rate",
    (o) => Number(o.beatsPerMinute), "resting_heart_rate", "bpm");
  await daily("daily-oxygen-saturation", "dailyOxygenSaturation", "daily_oxygen_saturation",
    (o) => Number(o.averagePercentage), "spo2", "%");
  await daily("daily-heart-rate-variability", "dailyHeartRateVariability", "daily_heart_rate_variability",
    (o) => Number(o.averageHeartRateVariabilityMilliseconds), "hrv", "ms");
  await daily("daily-respiratory-rate", "dailyRespiratoryRate", "daily_respiratory_rate",
    (o) => Number(o.breathsPerMinute), "respiratory_rate", "br/min");

  // ---- Sleep ---------------------------------------------------------------
  const sleepTotal = new Map<string, number>();
  const sleepDeep = new Map<string, number>();
  const sleepRem = new Map<string, number>();
  const sleepFilter = `sleep.interval.end_time >= "${startTime}"`;
  for await (const dp of allPoints(token, "sleep", sleepFilter)) {
    const s = dp?.sleep;
    if (!s?.interval?.endTime) continue;
    const day = localDay(s.interval.endTime, s.interval.endUtcOffset);
    const stages: any[] = s.stages ?? [];
    let asleep = 0, deep = 0, rem = 0;
    if (stages.length) {
      for (const st of stages) {
        const mins = (new Date(st.endTime).getTime() - new Date(st.startTime).getTime()) / 60000;
        if (!Number.isFinite(mins) || mins <= 0) continue;
        if (st.type === "AWAKE") continue;
        asleep += mins;
        if (st.type === "DEEP") deep += mins;
        if (st.type === "REM") rem += mins;
      }
    } else {
      asleep = (new Date(s.interval.endTime).getTime() - new Date(s.interval.startTime).getTime()) / 60000;
    }
    if (asleep <= 0) continue;
    sleepTotal.set(day, (sleepTotal.get(day) || 0) + asleep);
    sleepDeep.set(day, (sleepDeep.get(day) || 0) + deep);
    sleepRem.set(day, (sleepRem.get(day) || 0) + rem);
  }
  for (const [day, mins] of sleepTotal) push("sleep_hours", day, mins / 60, "hours");
  for (const [day, mins] of sleepDeep) if (mins > 0) push("deep_sleep", day, mins, "min");
  for (const [day, mins] of sleepRem) if (mins > 0) push("rem_sleep", day, mins, "min");

  // ---- Weight (latest sample per day) --------------------------------------
  const weightByDay = new Map<string, { kg: number; time: string }>();
  const weightFilter = `weight.sample_time.physical_time >= "${startTime}"`;
  for await (const dp of allPoints(token, "weight", weightFilter)) {
    const w = dp?.weight;
    const grams = w?.weightGrams;
    const physicalTime = w?.sampleTime?.physicalTime;
    if (grams == null || !physicalTime) continue;
    const day = civilDay(w.sampleTime.civilTime, physicalTime, w.sampleTime.utcOffset);
    const prev = weightByDay.get(day);
    if (!prev || physicalTime > prev.time) weightByDay.set(day, { kg: Number(grams) / 1000, time: physicalTime });
  }
  for (const [day, { kg }] of weightByDay) push("weight", day, kg, "kg");

  // ---- Calories burned ------------------------------------------------------
  // The API has shipped a few names for this type; try each and keep the first
  // that returns data.
  const readEnergy = (o: any) =>
    Number(o?.energy?.kilocalories ?? o?.kilocalories ?? o?.calories ?? o?.energyKilocalories ?? NaN);

  for (const [dataType, field, filterField] of [
    ["total-calories-burned", "totalCaloriesBurned", "total_calories_burned"],
    ["calories-burned", "caloriesBurned", "calories_burned"],
    ["active-calories-burned", "activeCaloriesBurned", "active_calories_burned"],
  ] as const) {
    const map = await sumByDay(dataType, field, filterField, readEnergy);
    if (map.size) {
      for (const [day, v] of map) if (v > 0) push("calories_burned", day, v, "kcal");
      break;
    }
  }

  // ---- Workouts / exercise sessions ----------------------------------------
  type Sess = { name: string; started_at: string; ended_at: string | null; duration_minutes: number | null };
  const sessions: Sess[] = [];
  for (const [dataType, field, filterField] of [
    ["activity", "activity", "activity"],
    ["exercise-session", "exerciseSession", "exercise_session"],
    ["activity-session", "activitySession", "activity_session"],
    ["exercise", "exercise", "exercise"],
    ["workout", "workout", "workout"],
  ] as const) {
    const count = new Map<string, number>();
    const mins = new Map<string, number>();
    const filter = `${filterField}.interval.start_time >= "${startTime}"`;
    for await (const dp of allPoints(token, dataType, filter)) {
      const o = dp?.[field];
      if (!o?.interval?.startTime) continue;
      const day = civilDay(o.interval.civilStartTime, o.interval.startTime, o.interval.startUtcOffset);
      const duration = o.interval.endTime
        ? (new Date(o.interval.endTime).getTime() - new Date(o.interval.startTime).getTime()) / 60000
        : 0;
      count.set(day, (count.get(day) || 0) + 1);
      if (duration > 0) mins.set(day, (mins.get(day) || 0) + duration);
      const rawName = String(o.activityType ?? o.exerciseType ?? o.type ?? o.name ?? "Workout")
        .replace(/_/g, " ").toLowerCase();
      sessions.push({
        name: rawName.charAt(0).toUpperCase() + rawName.slice(1),
        started_at: new Date(o.interval.startTime).toISOString(),
        ended_at: o.interval.endTime ? new Date(o.interval.endTime).toISOString() : null,
        duration_minutes: duration > 0 ? Math.round(duration) : null,
      });
    }
    if (count.size) {
      for (const [day, v] of count) push("workout_sessions", day, v, "sessions");
      for (const [day, v] of mins) if (v > 0) push("exercise_minutes", day, v, "min");
      break;
    }
  }

  // Mirror synced workouts into the gym log so they show up on Gym / Dashboard.
  if (sessions.length) {
    const { data: existing } = await admin
      .from("workout_sessions")
      .select("started_at")
      .eq("user_id", row.user_id)
      .gte("started_at", startTime);
    const seen = new Set((existing || []).map((e: any) => new Date(e.started_at).toISOString()));
    const fresh = sessions
      .filter((s) => !seen.has(s.started_at))
      .filter((s, i, arr) => arr.findIndex((x) => x.started_at === s.started_at) === i)
      .map((s) => ({ ...s, user_id: row.user_id, notes: "Synced from Fitbit / Google Health" }));
    if (fresh.length) {
      const { error: wErr } = await admin.from("workout_sessions").insert(fresh);
      if (wErr) console.error("workout insert err", wErr.message);
    }
  }


  // ---- Skin temperature (nightly variation) --------------------------------
  await daily("daily-skin-temperature", "dailySkinTemperature", "daily_skin_temperature",
    (o) => Number(o.temperatureVariationCelsius ?? o.averageTemperatureCelsius ?? NaN),
    "skin_temperature", "°C");

  // ---- Hydration logged in the Fitbit app ----------------------------------
  for (const [dataType, field, filterField] of [
    ["hydration", "hydration", "hydration"],
    ["water", "water", "water"],
  ] as const) {
    const map = await sumByDay(dataType, field, filterField, (o) =>
      Number(o?.milliliters ?? o?.volume?.milliliters ?? NaN) / 1000,
    );
    if (map.size) {
      for (const [day, v] of map) if (v > 0) push("water_intake", day, v, "L");
      break;
    }
  }


  // ---- Upsert (deduplicated on the conflict key) ---------------------------
  let upserted = 0;
  const dedup = new Map<string, Metric & { user_id: string }>();
  for (const m of metrics) {
    dedup.set(`${m.metric_type}|${m.recorded_at}|${m.source}`, { ...m, user_id: row.user_id });
  }
  const rows = Array.from(dedup.values());
  for (let i = 0; i < rows.length; i += 200) {
    const chunk = rows.slice(i, i + 200);
    const { error } = await admin
      .from("health_metrics")
      .upsert(chunk, { onConflict: "user_id,metric_type,recorded_at,source" });
    if (error) console.error("upsert err", error.message);
    else upserted += chunk.length;
  }


  await admin.from("google_health_tokens").update({ last_sync_at: new Date().toISOString() }).eq("user_id", row.user_id);
  return { user_id: row.user_id, inserted: upserted, metrics_found: metrics.length, days };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
    const authHeader = req.headers.get("Authorization");
    const cronSecret = req.headers.get("x-cron-secret");
    const isCron = cronSecret && cronSecret === Deno.env.get("CRON_SECRET");

    let days = 30;
    try {
      const body = await req.json();
      const d = Number(body?.days);
      if (Number.isFinite(d) && d > 0 && d <= 365) days = Math.floor(d);
    } catch (_) { /* no body */ }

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
        results.push(await syncUser(admin, row, days));
      } catch (e) {
        console.error("sync error", e);
        results.push({ user_id: row.user_id, error: String(e) });
      }
    }
    return new Response(JSON.stringify({ synced: results.length, results }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ error: "sync failed" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});

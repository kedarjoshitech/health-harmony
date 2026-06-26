// Pulls recent activity / heartrate / sleep / weight from Fitbit (Google Health)
// and writes summarized entries into public.health_metrics.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const CLIENT_ID = Deno.env.get("GOOGLE_HEALTH_CLIENT_ID")!;
const CLIENT_SECRET = Deno.env.get("GOOGLE_HEALTH_CLIENT_SECRET")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const API_BASE = "https://healthapi.googleapis.com/v1/user/-";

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

async function gh(path: string, token: string) {
  const r = await fetch(`${API_BASE}${path}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) {
    const t = await r.text();
    console.error("API error", path, r.status, t);
    return null;
  }
  return r.json();
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

async function syncUser(admin: any, row: any) {
  row = await refreshIfNeeded(admin, row);
  const token = row.access_token;
  const day = todayISO();
  const metrics: Array<{ metric_type: string; value: number; unit: string; recorded_at: string; source: string }> = [];
  const now = new Date().toISOString();

  const steps = await gh(`/activities/date/${day}.json`, token);
  if (steps?.summary?.steps != null) {
    metrics.push({ metric_type: "steps", value: steps.summary.steps, unit: "steps", recorded_at: now, source: "fitbit" });
  }
  if (steps?.summary?.restingHeartRate != null) {
    metrics.push({ metric_type: "heart_rate", value: steps.summary.restingHeartRate, unit: "bpm", recorded_at: now, source: "fitbit" });
  }

  const sleep = await gh(`/sleep/date/${day}.json`, token);
  if (sleep?.summary?.totalMinutesAsleep != null) {
    metrics.push({ metric_type: "sleep", value: +(sleep.summary.totalMinutesAsleep / 60).toFixed(2), unit: "hours", recorded_at: now, source: "fitbit" });
  }

  const weight = await gh(`/body/log/weight/date/${day}.json`, token);
  if (weight?.weight?.[0]?.weight != null) {
    metrics.push({ metric_type: "weight", value: weight.weight[0].weight, unit: "kg", recorded_at: now, source: "fitbit" });
  }

  const spo2 = await gh(`/spo2/date/${day}.json`, token);
  if (spo2?.value?.avg != null) {
    metrics.push({ metric_type: "spo2", value: spo2.value.avg, unit: "%", recorded_at: now, source: "fitbit" });
  }

  let inserted = 0;
  if (metrics.length) {
    const rows = metrics.map((m) => ({ ...m, user_id: row.user_id }));
    const { error, count } = await admin.from("health_metrics").insert(rows, { count: "exact" });
    if (error) console.error("insert err", error);
    else inserted = count ?? metrics.length;
  }
  await admin.from("google_health_tokens").update({ last_sync_at: new Date().toISOString() }).eq("user_id", row.user_id);
  return { user_id: row.user_id, inserted };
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
      if (!authHeader) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      const supabase = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: authHeader } } });
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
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
      try { results.push(await syncUser(admin, row)); }
      catch (e) { results.push({ user_id: row.user_id, error: String(e) }); }
    }
    return new Response(JSON.stringify({ synced: results.length, results }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});

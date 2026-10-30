// Pulls continuous glucose readings from Abbott LibreLinkUp (FreeStyle Libre 2 Plus / 3)
// and stores them in public.glucose_readings. Also raises low/high glucose push alerts.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { sendToSubscriptions } from "../_shared/webpush.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

const LLU_HEADERS: Record<string, string> = {
  "accept-encoding": "gzip",
  "cache-control": "no-cache",
  connection: "Keep-Alive",
  "content-type": "application/json",
  product: "llu.android",
  version: "4.16.0",
};

const TREND: Record<number, string> = {
  1: "falling_fast",
  2: "falling",
  3: "flat",
  4: "rising",
  5: "rising_fast",
};

async function sha256Hex(input: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

// LibreLinkUp returns "8/14/2026 5:05:12 PM" in the sensor's local time.
// Our users are IST, so interpret it as Asia/Kolkata (+05:30).
function parseLluTimestamp(ts: string, offsetMinutes = 330): string | null {
  const m = String(ts).match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2}):(\d{2})\s*(AM|PM)?$/i,
  );
  if (!m) {
    const d = new Date(ts);
    return isNaN(d.getTime()) ? null : d.toISOString();
  }
  let hour = parseInt(m[4], 10);
  const ampm = m[7]?.toUpperCase();
  if (ampm === "PM" && hour < 12) hour += 12;
  if (ampm === "AM" && hour === 12) hour = 0;
  const utcMs = Date.UTC(
    +m[3], +m[1] - 1, +m[2], hour, +m[5], +m[6],
  ) - offsetMinutes * 60_000;
  return new Date(utcMs).toISOString();
}

async function llu(region: string, path: string, token?: string, accountId?: string) {
  const headers: Record<string, string> = { ...LLU_HEADERS };
  if (token) headers.authorization = `Bearer ${token}`;
  if (accountId) headers["account-id"] = accountId;
  const res = await fetch(`https://api-${region}.libreview.io${path}`, { headers });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`LibreLinkUp ${path} failed [${res.status}]: ${JSON.stringify(body).slice(0, 300)}`);
  return body;
}

async function login(email: string, password: string) {
  let region = "eu";
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(`https://api-${region}.libreview.io/llu/auth/login`, {
      method: "POST",
      headers: LLU_HEADERS,
      body: JSON.stringify({ email, password }),
    });
    const body = await res.json().catch(() => ({}));
    if (body?.data?.redirect && body?.data?.region) {
      region = body.data.region;
      continue;
    }
    if (!res.ok || !body?.data?.authTicket?.token) {
      throw new Error(`LibreLinkUp login failed [${res.status}]: ${JSON.stringify(body).slice(0, 300)}`);
    }
    return {
      region,
      token: body.data.authTicket.token as string,
      accountId: await sha256Hex(String(body.data.user?.id ?? "")),
    };
  }
  throw new Error("LibreLinkUp login: too many region redirects");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const cronSecret = Deno.env.get("CRON_SECRET");
  const isCron = !!cronSecret && req.headers.get("x-cron-secret") === cronSecret;

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  // Manual invocation must come from a signed-in user.
  let manualUserId: string | null = null;
  if (!isCron) {
    const authHeader = req.headers.get("Authorization") ?? "";
    const jwt = authHeader.replace("Bearer ", "");
    const { data, error } = await admin.auth.getUser(jwt);
    if (error || !data.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    manualUserId = data.user.id;
  }

  try {
    // Check the on/off switch first so a disabled sync never logs in to LibreLinkUp.
    let query = admin.from("glucose_settings").select("*").eq("libre_enabled", true);
    if (manualUserId) query = query.eq("user_id", manualUserId);
    const { data: settingsRows, error: sErr } = await query;
    if (sErr) throw sErr;

    if (!settingsRows || settingsRows.length === 0) {
      return new Response(JSON.stringify({ synced: 0, note: "Libre sync not enabled" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const email = Deno.env.get("LIBRE_LINKUP_EMAIL");
    const password = Deno.env.get("LIBRE_LINKUP_PASSWORD");
    if (!email || !password) throw new Error("LibreLinkUp credentials are not configured");

    const { region, token, accountId } = await login(email, password);
    const connections = await llu(region, "/llu/connections", token, accountId);
    const patient = connections?.data?.[0];
    if (!patient?.patientId) throw new Error("No LibreLinkUp connection found — accept the share invite in the app");

    const graph = await llu(region, `/llu/connections/${patient.patientId}/graph`, token, accountId);
    const points: any[] = [
      ...(graph?.data?.graphData ?? []),
      ...(graph?.data?.connection?.glucoseMeasurement ? [graph.data.connection.glucoseMeasurement] : []),
    ];

    const latest = graph?.data?.connection?.glucoseMeasurement;
    let totalInserted = 0;

    for (const s of settingsRows) {
      const rows = points
        .map((p) => {
          const recorded_at = parseLluTimestamp(p.Timestamp);
          const value = Number(p.ValueInMgPerDl ?? p.Value);
          if (!recorded_at || !Number.isFinite(value) || value <= 0) return null;
          return {
            user_id: s.user_id,
            value_mgdl: value,
            recorded_at,
            trend: TREND[Number(p.TrendArrow)] ?? null,
            source: "libre",
          };
        })
        .filter(Boolean);

      if (rows.length) {
        const { error } = await admin
          .from("glucose_readings")
          .upsert(rows, { onConflict: "user_id,recorded_at", ignoreDuplicates: true });
        if (error) throw error;
        totalInserted += rows.length;
      }

      await admin.from("glucose_settings")
        .update({ last_sync_at: new Date().toISOString() })
        .eq("user_id", s.user_id);

      // ---- Low / high glucose alert -----------------------------------------
      const value = Number(latest?.ValueInMgPerDl ?? latest?.Value);
      if (!s.alerts_enabled || !Number.isFinite(value)) continue;

      const isLow = value < Number(s.low_threshold);
      const isHigh = value > Number(s.high_threshold);
      if (!isLow && !isHigh) continue;

      const lastAlert = s.last_alert_at ? new Date(s.last_alert_at).getTime() : 0;
      if (Date.now() - lastAlert < 20 * 60_000) continue; // max 1 alert / 20 min

      const { data: subs } = await admin
        .from("push_subscriptions").select("*").eq("user_id", s.user_id);
      if (!subs || subs.length === 0) continue;

      await sendToSubscriptions(admin, subs, {
        title: isLow ? `🔻 Low glucose: ${value} mg/dL` : `🔺 High glucose: ${value} mg/dL`,
        body: isLow
          ? "Below your low threshold — treat with fast carbs and re-check in 15 min."
          : "Above your high threshold — hydrate, move, and re-check.",
        tag: "glucose-alert",
        url: "/glucose",
      });

      await admin.from("glucose_settings")
        .update({ last_alert_at: new Date().toISOString() })
        .eq("user_id", s.user_id);
    }

    return new Response(
      JSON.stringify({
        synced: totalInserted,
        latest: latest ? { value: latest.ValueInMgPerDl ?? latest.Value, at: latest.Timestamp } : null,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("libre-sync error:", e);
    return new Response(JSON.stringify({ error: String((e as Error).message || e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

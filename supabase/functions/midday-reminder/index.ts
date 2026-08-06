import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { sendToSubscriptions } from "../_shared/webpush.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

// Fires once a day (cron at 08:00 UTC = 13:30 IST): reminds to sync Fitbit
// and reports water intake so far today.

function localDateStr(tz: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const cronSecret = Deno.env.get("CRON_SECRET");
  if (!cronSecret || req.headers.get("x-cron-secret") !== cronSecret) {
    return new Response(JSON.stringify({ error: "Forbidden" }), {
      status: 403,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: profiles, error: profErr } = await supabase
      .from("profiles")
      .select("user_id, display_name, timezone");
    if (profErr) throw profErr;

    let sent = 0;

    for (const p of profiles || []) {
      const tz = p.timezone || "Asia/Kolkata";
      const today = localDateStr(tz);
      const dayStart = `${today}T00:00:00`;
      const dayEnd = `${today}T23:59:59`;

      const [waterRes, settingsRes, tokenRes] = await Promise.all([
        supabase.from("water_logs").select("amount_ml").eq("user_id", p.user_id)
          .gte("logged_at", dayStart).lte("logged_at", dayEnd),
        supabase.from("water_settings").select("daily_goal_ml").eq("user_id", p.user_id).maybeSingle(),
        supabase.from("google_health_tokens").select("last_sync_at").eq("user_id", p.user_id).maybeSingle(),
      ]);

      const waterTotal = (waterRes.data || []).reduce(
        (s: number, r: { amount_ml: number | null }) => s + (r.amount_ml || 0),
        0,
      );
      const goal = settingsRes.data?.daily_goal_ml || 3000;
      const pct = Math.round((waterTotal / goal) * 100);

      const lastSync = tokenRes.data?.last_sync_at
        ? new Date(tokenRes.data.last_sync_at)
        : null;
      const syncedToday = lastSync
        ? localDateStr(tz) === new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(lastSync)
        : false;

      const { data: subs } = await supabase
        .from("push_subscriptions").select("*").eq("user_id", p.user_id);
      if (!subs || subs.length === 0) continue;

      const name = (p.display_name || "there").split(" ")[0];
      const syncLine = syncedToday
        ? "⌚ Fitbit synced today ✅"
        : "⌚ Sync your Fitbit data now";

      const pushRes = await sendToSubscriptions(supabase, subs, {
        title: `☀️ Midday check-in, ${name}`,
        body: `${syncLine} · 💧 Water ${waterTotal}/${goal}ml (${pct}%)`,
        tag: `midday-${today}`,
        url: syncedToday ? "/water" : "/fitbit",
      });
      sent += pushRes.sent;
    }

    return new Response(JSON.stringify({ sent }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("midday-reminder error:", e);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

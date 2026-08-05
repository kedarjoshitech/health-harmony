import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { sendToSubscriptions } from "../_shared/webpush.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

// Habit-building log reminders. Cron runs every 15 min; each slot fires when
// the user's local time is within the slot window and the thing isn't logged.

type Slot = {
  key: string;
  hour: number;
  minute: number;
  title: string;
  body: string;
  url: string;
  // what to verify before nagging
  check: "meal" | "fitbit" | "supplements" | "none";
  mealType?: string;
};

const SLOTS: Slot[] = [
  { key: "breakfast", hour: 9, minute: 0, title: "🍳 Log your breakfast", body: "Add what you ate this morning — takes 20 seconds.", url: "/food", check: "meal", mealType: "breakfast" },
  { key: "fruit", hour: 11, minute: 0, title: "🍎 Fruit / mid-morning snack", body: "Had a fruit or snack? Log it now.", url: "/food", check: "meal", mealType: "snack" },
  { key: "fitbit", hour: 12, minute: 0, title: "⌚ Sync your Fitbit", body: "Open the app and tap Sync so today's steps, sleep and heart data land in your dashboard.", url: "/fitbit", check: "fitbit" },
  { key: "lunch", hour: 14, minute: 0, title: "🍛 Log your lunch", body: "What did you have for lunch? Log it before you forget.", url: "/food", check: "meal", mealType: "lunch" },
  { key: "protein", hour: 17, minute: 30, title: "🥤 Protein shake / evening snack", body: "Log your shake, tea-time snack or fruit.", url: "/food", check: "meal", mealType: "protein_shake" },
  { key: "supplements", hour: 20, minute: 0, title: "💊 Supplements pending", body: "Some of today's supplements aren't logged yet.", url: "/supplements", check: "supplements" },
  { key: "dinner", hour: 21, minute: 30, title: "🍽️ Log your dinner", body: "Close the day's food log — add your dinner.", url: "/food", check: "meal", mealType: "dinner" },
];

function localParts(tz: string) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const [h, m] = fmt.format(new Date()).split(":").map((n) => parseInt(n, 10));
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  return { hour: h, minute: m, date };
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

    const { data: profiles, error } = await supabase
      .from("profiles")
      .select("user_id, display_name, timezone");
    if (error) throw error;

    let sent = 0;
    let skipped = 0;

    for (const p of profiles || []) {
      const tz = p.timezone || "Asia/Kolkata";
      const { hour, minute, date } = localParts(tz);
      const nowMin = hour * 60 + minute;

      // Fire once per slot: cron runs every 15 min, so match a 15-min window.
      const slot = SLOTS.find((s) => {
        const slotMin = s.hour * 60 + s.minute;
        return nowMin >= slotMin && nowMin < slotMin + 15;
      });
      if (!slot) { skipped++; continue; }

      const dayStart = `${date}T00:00:00`;
      const dayEnd = `${date}T23:59:59`;

      let needed = true;
      if (slot.check === "meal") {
        const { data } = await supabase
          .from("food_logs")
          .select("id")
          .eq("user_id", p.user_id)
          .eq("meal_type", slot.mealType!)
          .gte("consumed_at", dayStart)
          .lte("consumed_at", dayEnd)
          .limit(1);
        needed = !data || data.length === 0;
      } else if (slot.check === "fitbit") {
        const { data } = await supabase
          .from("health_metrics")
          .select("id")
          .eq("user_id", p.user_id)
          .eq("source", "google_health")
          .gte("recorded_at", dayStart)
          .lte("recorded_at", dayEnd)
          .limit(1);
        needed = !data || data.length === 0;
      } else if (slot.check === "supplements") {
        const [schedules, logs] = await Promise.all([
          supabase.from("supplement_schedules").select("id").eq("user_id", p.user_id).eq("is_active", true),
          supabase.from("supplement_logs").select("id").eq("user_id", p.user_id).eq("status", "taken").gte("taken_at", dayStart).lte("taken_at", dayEnd),
        ]);
        needed = (schedules.data?.length || 0) > (logs.data?.length || 0);
      }

      if (!needed) { skipped++; continue; }

      const { data: subs } = await supabase
        .from("push_subscriptions")
        .select("id, endpoint, p256dh, auth")
        .eq("user_id", p.user_id);
      if (!subs || subs.length === 0) { skipped++; continue; }

      const name = (p.display_name || "").split(" ")[0];
      const res = await sendToSubscriptions(supabase, subs, {
        title: slot.title,
        body: name ? `${name}, ${slot.body}` : slot.body,
        tag: `${slot.key}-${date}`,
        url: slot.url,
      });
      sent += res.sent;
    }

    return new Response(JSON.stringify({ sent, skipped }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("log-reminders error:", e);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

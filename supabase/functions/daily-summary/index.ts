import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { sendToSubscriptions } from "../_shared/webpush.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

// Send daily summary push at user's local 21:00 (Asia/Kolkata default).
// Cron runs hourly; we only fire for users whose local hour == 21.

function localHour(tz: string): number {
  try {
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hour: "numeric",
      hour12: false,
    });
    return parseInt(fmt.format(new Date()), 10);
  } catch {
    return new Date().getUTCHours();
  }
}

function localDateStr(tz: string): string {
  try {
    const fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    return fmt.format(new Date()); // YYYY-MM-DD
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  // Shared-secret gate for cron-only endpoint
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
    const TARGET_HOUR = 23;

    for (const p of profiles || []) {
      const tz = p.timezone || "Asia/Kolkata";
      if (localHour(tz) !== TARGET_HOUR) continue;

      const today = localDateStr(tz);
      const dayStart = `${today}T00:00:00`;
      const dayEnd = `${today}T23:59:59`;

      const [waterRes, settingsRes, habitsRes, logsRes, suppsRes, suppLogsRes] =
        await Promise.all([
          supabase.from("water_logs").select("amount_ml").eq("user_id", p.user_id).gte("logged_at", dayStart).lte("logged_at", dayEnd),
          supabase.from("water_settings").select("daily_goal_ml").eq("user_id", p.user_id).maybeSingle(),
          supabase.from("habits").select("id").eq("user_id", p.user_id).eq("is_active", true),
          supabase.from("habit_logs").select("habit_id").eq("user_id", p.user_id).eq("logged_date", today),
          supabase.from("supplement_schedules").select("id").eq("user_id", p.user_id).eq("is_active", true),
          supabase.from("supplement_logs").select("id, status").eq("user_id", p.user_id).gte("taken_at", dayStart).lte("taken_at", dayEnd).eq("status", "taken"),
        ]);

      const { data: foodLogs } = await supabase
        .from("food_logs")
        .select("meal_type, calories, protein_g")
        .eq("user_id", p.user_id)
        .gte("consumed_at", dayStart)
        .lte("consumed_at", dayEnd);

      const waterTotal = (waterRes.data || []).reduce((s, r: any) => s + (r.amount_ml || 0), 0);
      const waterGoal = settingsRes.data?.daily_goal_ml || 3000;
      const waterPct = Math.round((waterTotal / waterGoal) * 100);
      const habitsTotal = habitsRes.data?.length || 0;
      const habitsDone = new Set((logsRes.data || []).map((l: any) => l.habit_id)).size;
      const suppTotal = suppsRes.data?.length || 0;
      const suppDone = suppLogsRes.data?.length || 0;

      const { data: subs } = await supabase
        .from("push_subscriptions")
        .select("*")
        .eq("user_id", p.user_id);
      if (!subs || subs.length === 0) continue;

      const name = (p.display_name || "there").split(" ")[0];
      const allDone = waterPct >= 100 && habitsDone === habitsTotal && suppDone === suppTotal;
      const title = allDone ? `🏆 Perfect day, ${name}!` : `🌙 Daily summary, ${name}`;
      const meals = new Set((foodLogs || []).map((f: { meal_type: string }) => f.meal_type));
      const kcal = Math.round((foodLogs || []).reduce((s: number, f: { calories: number | null }) => s + (f.calories || 0), 0));
      const protein = Math.round((foodLogs || []).reduce((s: number, f: { protein_g: number | null }) => s + (f.protein_g || 0), 0));
      const missing = ["breakfast", "lunch", "dinner", "fruit", "protein_shake"].filter((m) => !meals.has(m));
      const foodLine = (foodLogs?.length || 0) === 0
        ? "🍽️ No food logged today"
        : `🍽️ ${foodLogs!.length} entries · ${kcal} kcal · ${protein}g protein${missing.length ? ` · missing: ${missing.join(", ").replace(/_/g, " ")}` : ""}`;
      const body = `💧 Water ${waterTotal}/${waterGoal}ml (${waterPct}%) · 💊 Supplements ${suppDone}/${suppTotal} · 🎯 Habits ${habitsDone}/${habitsTotal}\n${foodLine}`;
      const pushRes = await sendToSubscriptions(supabase, subs, {
        title,
        body,
        tag: `daily-summary-${today}`,
        url: "/",
      });
      sent += pushRes.sent;
    }

    return new Response(JSON.stringify({ sent }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("daily-summary error:", e);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

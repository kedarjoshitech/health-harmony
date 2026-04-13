import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const quotes = [
  "💧 Stay hydrated, stay sharp! Time for a sip.",
  "🌊 Your body is 60% water — keep it topped up!",
  "💦 A small sip now = big energy later!",
  "🥤 Hydration break! Your future self thanks you.",
  "💧 Water is the best pre-workout. Drink up!",
  "🌿 Clear mind starts with clear water. Take a sip!",
  "💦 Every drop counts toward your daily goal!",
  "🏆 Champions stay hydrated. Time to drink!",
  "💧 Feeling tired? Water might be all you need.",
  "🌟 Small sips, big results. Drink some water now!",
];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Get current time in IST
    const now = new Date();
    const istOffset = 5.5 * 60 * 60 * 1000;
    const istNow = new Date(now.getTime() + istOffset);
    const currentHour = istNow.getHours();
    const currentMinute = istNow.getMinutes();
    const currentTimeStr = `${String(currentHour).padStart(2, "0")}:${String(currentMinute).padStart(2, "0")}:00`;
    const istDateStr = istNow.toISOString().split("T")[0];
    const dayStart = `${istDateStr}T00:00:00+05:30`;
    const dayEnd = `${istDateStr}T23:59:59+05:30`;

    // Get all users with water reminders enabled
    const { data: settings, error: settingsErr } = await supabase
      .from("water_settings")
      .select("*")
      .eq("reminders_enabled", true);

    if (settingsErr) throw settingsErr;
    if (!settings || settings.length === 0) {
      return new Response(JSON.stringify({ message: "No users with reminders enabled" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const results = [];

    for (const setting of settings) {
      // Check if current time is within reminder window
      const startParts = setting.reminder_start_time.split(":");
      const endParts = setting.reminder_end_time.split(":");
      const startMinutes = parseInt(startParts[0]) * 60 + parseInt(startParts[1]);
      const endMinutes = parseInt(endParts[0]) * 60 + parseInt(endParts[1]);
      const currentMinutes = currentHour * 60 + currentMinute;

      if (currentMinutes < startMinutes || currentMinutes > endMinutes) {
        results.push({ user_id: setting.user_id, skipped: true, reason: "outside reminder window" });
        continue;
      }

      // Check if it's time based on interval (allow 5-min tolerance)
      const minutesSinceStart = currentMinutes - startMinutes;
      const interval = setting.reminder_interval_minutes;
      const remainder = minutesSinceStart % interval;
      if (remainder > 5 && remainder < interval - 5) {
        results.push({ user_id: setting.user_id, skipped: true, reason: "not at interval" });
        continue;
      }

      // Check today's water intake vs goal
      const { data: todayLogs } = await supabase
        .from("water_logs")
        .select("amount_ml")
        .eq("user_id", setting.user_id)
        .gte("logged_at", dayStart)
        .lte("logged_at", dayEnd);

      const totalMl = todayLogs?.reduce((sum, l) => sum + l.amount_ml, 0) || 0;

      // Skip if goal already met
      if (totalMl >= setting.daily_goal_ml) {
        results.push({ user_id: setting.user_id, skipped: true, reason: "goal already met" });
        continue;
      }

      const remaining = setting.daily_goal_ml - totalMl;
      const percent = Math.round((totalMl / setting.daily_goal_ml) * 100);
      const quote = quotes[Math.floor(Math.random() * quotes.length)];

      const payload = JSON.stringify({
        title: quote,
        body: `${totalMl}ml / ${setting.daily_goal_ml}ml (${percent}%) — ${remaining}ml to go!`,
        tag: "water-reminder",
        url: "/water",
      });

      // Get push subscriptions
      const { data: subscriptions } = await supabase
        .from("push_subscriptions")
        .select("*")
        .eq("user_id", setting.user_id);

      if (!subscriptions || subscriptions.length === 0) {
        results.push({ user_id: setting.user_id, skipped: true, reason: "no push subscription" });
        continue;
      }

      for (const sub of subscriptions) {
        try {
          const res = await fetch(sub.endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json", TTL: "86400" },
            body: payload,
          });
          results.push({ user_id: setting.user_id, status: res.status });

          if (res.status === 410) {
            await supabase.from("push_subscriptions").delete().eq("id", sub.id);
          }
        } catch (e) {
          results.push({ user_id: setting.user_id, error: String(e) });
        }
      }
    }

    return new Response(JSON.stringify({ time: currentTimeStr, results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Determine escalation level from the request body
    const body = await req.json().catch(() => ({}));
    const level = body.level || 1; // 1 = 9:30 PM, 2 = 9:45 PM, 3 = 10:00 PM

    const titles = [
      "💊 K-Glim M Reminder",
      "⚠️ K-Glim M — Don't Forget!",
      "🚨 URGENT: K-Glim M Not Taken!",
    ];
    const bodies = [
      "Time to take your dinner K-Glim M dose. Tap to log it.",
      "You haven't logged your dinner K-Glim M yet. Please take it now.",
      "CRITICAL: Your dinner K-Glim M is still not logged! Take it immediately or log if already taken.",
    ];

    const title = titles[Math.min(level - 1, 2)];
    const notifBody = bodies[Math.min(level - 1, 2)];

    // Get today's date range in IST (UTC+5:30)
    const now = new Date();
    const istOffset = 5.5 * 60 * 60 * 1000;
    const istNow = new Date(now.getTime() + istOffset);
    const istDateStr = istNow.toISOString().split("T")[0];
    const dayStart = `${istDateStr}T00:00:00+05:30`;
    const dayEnd = `${istDateStr}T23:59:59+05:30`;

    // Find all K-Glim M supplements (dinner schedule — time_of_day around 21:00 or after 19:00)
    const { data: kglimSupplements } = await supabase
      .from("supplements")
      .select("id, user_id, name")
      .ilike("name", "%k-glim%")
      .eq("is_active", true);

    if (!kglimSupplements || kglimSupplements.length === 0) {
      return new Response(JSON.stringify({ message: "No K-Glim M supplements found" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const results = [];

    for (const supp of kglimSupplements) {
      // Check if there's an evening/dinner schedule (time >= 19:00)
      const { data: dinnerSchedules } = await supabase
        .from("supplement_schedules")
        .select("id")
        .eq("supplement_id", supp.id)
        .eq("is_active", true)
        .gte("time_of_day", "19:00:00");

      if (!dinnerSchedules || dinnerSchedules.length === 0) continue;

      // Check if already logged today for this supplement (evening dose)
      const { data: todayLogs } = await supabase
        .from("supplement_logs")
        .select("id, status")
        .eq("supplement_id", supp.id)
        .eq("user_id", supp.user_id)
        .eq("status", "taken")
        .gte("taken_at", dayStart)
        .lte("taken_at", dayEnd);

      // Count total schedules for this supplement today
      const { data: allSchedules } = await supabase
        .from("supplement_schedules")
        .select("id")
        .eq("supplement_id", supp.id)
        .eq("is_active", true);

      const totalSchedules = allSchedules?.length || 0;
      const takenCount = todayLogs?.length || 0;

      // If all doses taken (including dinner), skip
      if (takenCount >= totalSchedules) {
        results.push({ user_id: supp.user_id, skipped: true, reason: "all doses taken" });
        continue;
      }

      // Send push notification to this user
      const { data: subscriptions } = await supabase
        .from("push_subscriptions")
        .select("*")
        .eq("user_id", supp.user_id);

      if (!subscriptions || subscriptions.length === 0) {
        results.push({ user_id: supp.user_id, skipped: true, reason: "no push subscription" });
        continue;
      }

      const payload = JSON.stringify({
        title,
        body: notifBody,
        tag: `kglim-dinner-${level}`,
        url: "/supplements",
      });

      for (const sub of subscriptions) {
        try {
          const res = await fetch(sub.endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json", TTL: "86400" },
            body: payload,
          });
          results.push({ user_id: supp.user_id, endpoint: sub.endpoint, status: res.status, level });

          if (res.status === 410) {
            await supabase.from("push_subscriptions").delete().eq("id", sub.id);
          }
        } catch (e) {
          results.push({ user_id: supp.user_id, error: String(e) });
        }
      }
    }

    return new Response(JSON.stringify({ results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

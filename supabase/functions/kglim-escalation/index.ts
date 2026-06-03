import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const cronSecret = Deno.env.get("CRON_SECRET");
  if (!cronSecret || req.headers.get("x-cron-secret") !== cronSecret) {
    return new Response(JSON.stringify({ error: "Forbidden" }), {
      status: 403,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const body = await req.json().catch(() => ({}));
    const level = body.level || 1;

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

    const now = new Date();
    const istOffset = 5.5 * 60 * 60 * 1000;
    const istNow = new Date(now.getTime() + istOffset);
    const istDateStr = istNow.toISOString().split("T")[0];
    const dayStart = `${istDateStr}T00:00:00+05:30`;
    const dayEnd = `${istDateStr}T23:59:59+05:30`;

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

    let sent = 0;
    let skipped = 0;

    for (const supp of kglimSupplements) {
      const { data: dinnerSchedules } = await supabase
        .from("supplement_schedules")
        .select("id")
        .eq("supplement_id", supp.id)
        .eq("is_active", true)
        .gte("time_of_day", "19:00:00");

      if (!dinnerSchedules || dinnerSchedules.length === 0) continue;

      const { data: todayLogs } = await supabase
        .from("supplement_logs")
        .select("id, status")
        .eq("supplement_id", supp.id)
        .eq("user_id", supp.user_id)
        .eq("status", "taken")
        .gte("taken_at", dayStart)
        .lte("taken_at", dayEnd);

      const { data: allSchedules } = await supabase
        .from("supplement_schedules")
        .select("id")
        .eq("supplement_id", supp.id)
        .eq("is_active", true);

      const totalSchedules = allSchedules?.length || 0;
      const takenCount = todayLogs?.length || 0;
      if (takenCount >= totalSchedules) { skipped++; continue; }

      const { data: subscriptions } = await supabase
        .from("push_subscriptions")
        .select("*")
        .eq("user_id", supp.user_id);

      if (!subscriptions || subscriptions.length === 0) { skipped++; continue; }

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
          if (res.status === 410) {
            await supabase.from("push_subscriptions").delete().eq("id", sub.id);
          }
          sent++;
        } catch (e) {
          console.error("kglim-escalation push error:", e);
        }
      }
    }

    return new Response(JSON.stringify({ sent, skipped, level }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("kglim-escalation error:", e);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

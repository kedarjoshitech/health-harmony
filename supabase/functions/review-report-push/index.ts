import { createClient } from "npm:@supabase/supabase-js@2";
import { sendToSubscriptions } from "../_shared/webpush.ts";
import { backupMonthLabel } from "../_shared/backupPolicy.ts";

// Weekly (Monday 09:00 IST) and monthly (1st, 09:00 IST) phone notification
// telling each person their review report is ready to download as PDF.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

function previousMonthName(now: Date, tz: string): string {
  const d = new Date(now.getTime());
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - 1);
  return new Intl.DateTimeFormat("en-IN", { timeZone: tz, month: "long", year: "numeric" }).format(d);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const cronSecret = Deno.env.get("CRON_SECRET");
  if (!cronSecret || req.headers.get("x-cron-secret") !== cronSecret) {
    return json({ error: "Forbidden" }, 403);
  }

  let period: "week" | "month" = "week";
  try {
    const body = await req.json();
    if (body?.period === "month") period = "month";
  } catch { /* default week */ }

  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: profiles, error } = await sb.from("profiles").select("user_id, display_name, timezone");
    if (error) throw error;

    const now = new Date();
    let sent = 0;
    for (const p of profiles || []) {
      const { data: subs } = await sb.from("push_subscriptions").select("*").eq("user_id", p.user_id);
      if (!subs || subs.length === 0) continue;

      const tz = p.timezone || "Asia/Kolkata";
      const name = (p.display_name || "there").split(" ")[0];
      let title: string;
      let body: string;

      if (period === "month") {
        const { data: run } = await sb
          .from("backup_runs")
          .select("status")
          .eq("user_id", p.user_id)
          .eq("run_month", backupMonthLabel(now, tz))
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        const backupLine = run?.status === "success"
          ? "✅ Monthly backup saved to GitHub."
          : "⚠️ Monthly GitHub backup not confirmed — check Settings.";
        title = `📊 ${name}, your ${previousMonthName(now, tz)} report is ready`;
        body = `Tap to open and download the full monthly PDF. ${backupLine}`;
      } else {
        title = `📈 ${name}, your weekly health review is ready`;
        body = "Tap to open and download last week's PDF report.";
      }

      const res = await sendToSubscriptions(sb, subs, {
        title,
        body,
        tag: `review-${period}-${now.toISOString().slice(0, 10)}`,
        url: `/reports?review=${period}`,
      });
      sent += res.sent;
    }
    return json({ sent, period });
  } catch (e) {
    console.error("review-report-push error:", e);
    return json({ error: "Internal server error" }, 500);
  }
});

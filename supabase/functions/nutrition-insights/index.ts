// AI-powered nutrition insights from recent food + supplement + water logs.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const userClient = createClient(url, anon, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: uerr } = await userClient.auth.getUser();
    if (uerr || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { days = 7 } = await req.json().catch(() => ({}));
    const daysNum = Math.min(Math.max(parseInt(String(days)) || 7, 1), 30);

    const startDate = new Date(Date.now() - daysNum * 86400000).toISOString();

    const [foodRes, suppLogsRes, suppsRes, waterRes, profileRes] = await Promise.all([
      userClient.from("food_logs")
        .select("consumed_at,meal_type,food_name,quantity,source,veg_type,calories,protein_g,carbs_g,fats_g")
        .gte("consumed_at", startDate).order("consumed_at"),
      userClient.from("supplement_logs").select("taken_at,status,supplement_id").gte("taken_at", startDate),
      userClient.from("supplements").select("id,name"),
      userClient.from("water_logs").select("logged_at,amount_ml").gte("logged_at", startDate),
      userClient.from("profiles").select("display_name,age,gender,health_conditions,dietary_goals").eq("user_id", user.id).maybeSingle(),
    ]);

    const food = foodRes.data || [];
    if (food.length === 0) {
      return new Response(JSON.stringify({
        insights: "Not enough food data yet. Log a few meals first, then check back for personalized AI insights.",
        empty: true,
      }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Aggregate per day
    const byDay = new Map<string, { kcal: number; p: number; c: number; f: number; meals: number; veg: number; nonveg: number; outside: number }>();
    for (const f of food) {
      const d = new Date(f.consumed_at).toISOString().slice(0, 10);
      const x = byDay.get(d) || { kcal: 0, p: 0, c: 0, f: 0, meals: 0, veg: 0, nonveg: 0, outside: 0 };
      x.kcal += Number(f.calories) || 0;
      x.p += Number(f.protein_g) || 0;
      x.c += Number(f.carbs_g) || 0;
      x.f += Number(f.fats_g) || 0;
      x.meals++;
      if (f.veg_type === "veg") x.veg++; else x.nonveg++;
      if (f.source !== "home") x.outside++;
      byDay.set(d, x);
    }
    const dailyArr = [...byDay.entries()].sort();

    const waterByDay = new Map<string, number>();
    (waterRes.data || []).forEach((w: any) => {
      const d = new Date(w.logged_at).toISOString().slice(0, 10);
      waterByDay.set(d, (waterByDay.get(d) || 0) + Number(w.amount_ml));
    });

    const suppMap = new Map((suppsRes.data || []).map((s: any) => [s.id, s.name]));
    const suppCounts = new Map<string, number>();
    (suppLogsRes.data || []).filter((l: any) => l.status === "taken").forEach((l: any) => {
      const n = suppMap.get(l.supplement_id);
      if (n) suppCounts.set(n, (suppCounts.get(n) || 0) + 1);
    });

    const topFoods = new Map<string, number>();
    food.forEach((f: any) => topFoods.set(f.food_name, (topFoods.get(f.food_name) || 0) + 1));
    const top10 = [...topFoods.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);

    const profile: any = profileRes.data || {};
    const summary = {
      window_days: daysNum,
      profile: {
        age: profile.age || null,
        gender: profile.gender || null,
        conditions: profile.health_conditions || [],
        goals: profile.dietary_goals || [],
      },
      daily: dailyArr.map(([d, x]) => ({
        date: d,
        kcal: Math.round(x.kcal), protein_g: Math.round(x.p),
        carbs_g: Math.round(x.c), fats_g: Math.round(x.f),
        meals: x.meals, veg_meals: x.veg, nonveg_meals: x.nonveg, outside_meals: x.outside,
        water_ml: waterByDay.get(d) || 0,
      })),
      top_foods: top10.map(([n, c]) => ({ name: n, times: c })),
      supplement_adherence: [...suppCounts.entries()].map(([n, c]) => ({ name: n, doses_taken: c })),
    };

    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "AI not configured" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "system",
            content: "You are a friendly Indian nutrition coach. Analyze the user's last few days of food, water and supplement logs. Be specific, practical, and culturally aware (Indian cuisine). Avoid medical claims. Output well-formatted markdown with sections: ## Summary, ## What's Working, ## Watch Out For, ## 3 Actionable Tips. Keep total under 400 words.",
          },
          { role: "user", content: `Analyze my last ${daysNum} days:\n\n${JSON.stringify(summary, null, 2)}` },
        ],
      }),
    });

    if (aiResp.status === 429) {
      return new Response(JSON.stringify({ error: "Rate limited. Please try again in a minute." }), {
        status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (aiResp.status === 402) {
      return new Response(JSON.stringify({ error: "AI credits exhausted. Please add credits to your workspace." }), {
        status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!aiResp.ok) {
      console.error("AI gateway error:", aiResp.status, await aiResp.text());
      return new Response(JSON.stringify({ error: "AI service unavailable" }), {
        status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await aiResp.json();
    const insights = data?.choices?.[0]?.message?.content ?? "No insights generated.";

    return new Response(JSON.stringify({ insights, stats: summary }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("nutrition-insights error:", e);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

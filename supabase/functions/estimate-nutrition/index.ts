// Estimates calories and protein for a food entry using Lovable AI Gateway.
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
    // Require authenticated user — prevents anonymous AI cost abuse.
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: { user }, error: userErr } = await supabase.auth.getUser();
    if (userErr || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { food_name, quantity, source, veg_type, meal_type } = await req.json();
    if (!food_name || typeof food_name !== "string" || food_name.length > 200) {
      return new Response(JSON.stringify({ error: "Invalid food_name" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "AI not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const sourceHint =
      source === "home"
        ? "home-cooked Indian portion, moderate oil"
        : source === "parcel"
        ? "Indian restaurant takeaway/parcel — usually more oil, ghee, and slightly larger servings"
        : source === "dine_in"
        ? "Indian restaurant dine-in — richer, more oil/ghee, larger servings"
        : "typical Indian portion";

    const prompt = `Estimate nutrition for this Indian meal entry. Reply with strict JSON only.

Food: ${food_name}
Quantity / serving: ${quantity || "1 standard serving"}
Veg/Non-veg: ${veg_type || "veg"}
Meal type: ${meal_type || "adhoc"}
Context: ${sourceHint}

Return JSON: {"calories": <integer kcal>, "protein_g": <number, 1 decimal>, "carbs_g": <number, 1 decimal>, "fats_g": <number, 1 decimal>, "confidence": "low"|"medium"|"high", "note": "<short reasoning, <=80 chars>"}`;

    const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "system",
            content:
              "You are a nutrition estimator for Indian food. Be realistic, account for oil/ghee usage. Output strict JSON only, no markdown.",
          },
          { role: "user", content: prompt },
        ],
      }),
    });

    if (!resp.ok) {
      const t = await resp.text();
      console.error("AI gateway error:", resp.status, t);
      return new Response(JSON.stringify({ error: "AI service unavailable" }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await resp.json();
    const raw: string = data?.choices?.[0]?.message?.content ?? "";
    const cleaned = raw.replace(/```json|```/g, "").trim();
    let parsed: { calories?: number; protein_g?: number; carbs_g?: number; fats_g?: number; confidence?: string; note?: string } = {};
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      const m = cleaned.match(/\{[\s\S]*\}/);
      if (m) parsed = JSON.parse(m[0]);
    }

    const r1 = (n: any) => Math.max(0, Math.round((Number(n) || 0) * 10) / 10);
    return new Response(
      JSON.stringify({
        calories: Math.max(0, Math.round(Number(parsed.calories) || 0)),
        protein_g: r1(parsed.protein_g),
        carbs_g: r1(parsed.carbs_g),
        fats_g: r1(parsed.fats_g),
        confidence: parsed.confidence || "medium",
        note: parsed.note || "",
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("estimate-nutrition error:", e);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

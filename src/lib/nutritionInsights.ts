export interface NutritionLog {
  consumed_at: string;
  food_name: string;
  source: string | null;
  calories: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fats_g: number | null;
}

export interface RuleBasedInsight {
  title: string;
  detail: string;
  tone: "positive" | "attention" | "neutral";
}

export function buildNutritionInsights(
  food: NutritionLog[],
  waterMl: number,
  supplementsTaken: number,
  days: number,
): RuleBasedInsight[] {
  if (!food.length) return [{ title: "Not enough food data", detail: "Log a few meals to see nutrition patterns.", tone: "neutral" }];

  const totals = food.reduce((sum, row) => ({
    kcal: sum.kcal + Number(row.calories || 0),
    protein: sum.protein + Number(row.protein_g || 0),
    carbs: sum.carbs + Number(row.carbs_g || 0),
    fats: sum.fats + Number(row.fats_g || 0),
  }), { kcal: 0, protein: 0, carbs: 0, fats: 0 });
  const loggedDates = new Set(food.map((row) => row.consumed_at.slice(0, 10))).size || 1;
  const outside = food.filter((row) => row.source && row.source !== "home").length;
  const withMacros = food.filter((row) => row.calories !== null).length;
  const insights: RuleBasedInsight[] = [];

  insights.push({
    title: "Daily nutrition average",
    detail: `${Math.round(totals.kcal / loggedDates)} kcal, ${Math.round(totals.protein / loggedDates)} g protein, ${Math.round(totals.carbs / loggedDates)} g carbs and ${Math.round(totals.fats / loggedDates)} g fat across ${loggedDates} logged day${loggedDates === 1 ? "" : "s"}.`,
    tone: "neutral",
  });
  insights.push({
    title: outside / food.length > 0.35 ? "Outside meals are frequent" : "Most meals are home prepared",
    detail: `${outside} of ${food.length} logged items came from parcel or dine-in. Outside-food values include a preparation adjustment but remain estimates.`,
    tone: outside / food.length > 0.35 ? "attention" : "positive",
  });
  insights.push({
    title: "Hydration average",
    detail: `${Math.round(waterMl / Math.max(days, 1))} ml per calendar day in this period. Compare this with your personal target and clinician guidance.`,
    tone: waterMl / Math.max(days, 1) >= 1800 ? "positive" : "attention",
  });
  insights.push({
    title: "Logging completeness",
    detail: `${withMacros} of ${food.length} food entries include nutrition values; ${supplementsTaken} supplement doses were recorded as taken. More complete logs make trends more reliable.`,
    tone: withMacros === food.length ? "positive" : "neutral",
  });
  return insights;
}
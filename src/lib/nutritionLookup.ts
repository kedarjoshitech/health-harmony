import { FOOD_PRESETS } from "@/lib/foodPresets";

export interface NutritionEstimate {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fats_g: number;
  note: string;
}

type NutritionPerServing = Omit<NutritionEstimate, "note">;

const NUTRITION: Record<string, NutritionPerServing> = {
  "Poli / Chapati": { calories: 210, protein_g: 6, carbs_g: 42, fats_g: 3 },
  Bhakri: { calories: 170, protein_g: 4, carbs_g: 35, fats_g: 2 },
  Paratha: { calories: 260, protein_g: 6, carbs_g: 36, fats_g: 10 },
  Bread: { calories: 150, protein_g: 5, carbs_g: 28, fats_g: 2 },
  "Bhaji (Mixed Veg)": { calories: 160, protein_g: 5, carbs_g: 20, fats_g: 7 },
  Dal: { calories: 190, protein_g: 10, carbs_g: 28, fats_g: 5 },
  "Paneer Curry": { calories: 310, protein_g: 16, carbs_g: 12, fats_g: 23 },
  "Chicken Curry": { calories: 300, protein_g: 27, carbs_g: 8, fats_g: 18 },
  "Egg Curry": { calories: 240, protein_g: 14, carbs_g: 10, fats_g: 16 },
  "Plain Rice": { calories: 260, protein_g: 5, carbs_g: 57, fats_g: 1 },
  Biryani: { calories: 520, protein_g: 22, carbs_g: 68, fats_g: 18 },
  "Tawa Pulav": { calories: 430, protein_g: 9, carbs_g: 68, fats_g: 14 },
  Khichadi: { calories: 300, protein_g: 10, carbs_g: 52, fats_g: 6 },
  "Jeera Rice": { calories: 330, protein_g: 6, carbs_g: 58, fats_g: 9 },
  "Salad (Veg)": { calories: 70, protein_g: 3, carbs_g: 13, fats_g: 1 },
  "Curd / Dahi": { calories: 100, protein_g: 6, carbs_g: 8, fats_g: 5 },
  "Buttermilk / Taak": { calories: 55, protein_g: 3, carbs_g: 6, fats_g: 2 },
  "Boiled Eggs": { calories: 156, protein_g: 13, carbs_g: 1, fats_g: 11 },
  Omelette: { calories: 190, protein_g: 13, carbs_g: 3, fats_g: 14 },
  "Grilled Chicken": { calories: 165, protein_g: 31, carbs_g: 0, fats_g: 4 },
  "Fish Fry": { calories: 230, protein_g: 24, carbs_g: 8, fats_g: 12 },
  Paneer: { calories: 150, protein_g: 9, carbs_g: 3, fats_g: 12 },
  "Protein Shake": { calories: 130, protein_g: 24, carbs_g: 5, fats_g: 2 },
  "Tea / Chai": { calories: 90, protein_g: 2, carbs_g: 13, fats_g: 3 },
  Coffee: { calories: 80, protein_g: 2, carbs_g: 10, fats_g: 3 },
  Poha: { calories: 280, protein_g: 7, carbs_g: 48, fats_g: 7 },
  Upma: { calories: 260, protein_g: 7, carbs_g: 42, fats_g: 8 },
  Idli: { calories: 120, protein_g: 4, carbs_g: 25, fats_g: 1 },
  Dosa: { calories: 220, protein_g: 5, carbs_g: 36, fats_g: 7 },
  Sandwich: { calories: 300, protein_g: 10, carbs_g: 42, fats_g: 10 },
  Banana: { calories: 105, protein_g: 1.3, carbs_g: 27, fats_g: 0.4 },
  Apple: { calories: 95, protein_g: 0.5, carbs_g: 25, fats_g: 0.3 },
  Orange: { calories: 62, protein_g: 1.2, carbs_g: 15, fats_g: 0.2 },
  Papaya: { calories: 85, protein_g: 1.5, carbs_g: 22, fats_g: 0.5 },
  Watermelon: { calories: 90, protein_g: 1.8, carbs_g: 23, fats_g: 0.5 },
  "Mixed Fruit Bowl": { calories: 140, protein_g: 2, carbs_g: 35, fats_g: 1 },
};

function servingMultiplier(quantity: string, defaultServing: string): number {
  const entered = Number(quantity.match(/\d+(?:\.\d+)?/)?.[0]);
  const standard = Number(defaultServing.match(/\d+(?:\.\d+)?/)?.[0]);
  if (!Number.isFinite(entered) || entered <= 0 || !Number.isFinite(standard) || standard <= 0) return 1;
  return Math.min(5, Math.max(0.25, entered / standard));
}

export function estimatePresetNutrition(foodName: string, quantity: string, source: string): NutritionEstimate | null {
  const preset = FOOD_PRESETS.find((item) => item.name.toLowerCase() === foodName.toLowerCase());
  const base = preset ? NUTRITION[preset.name] : null;
  if (!preset || !base) return null;

  const serving = servingMultiplier(quantity, preset.default_serving);
  const sourceFactor = source === "dine_in" ? 1.25 : source === "parcel" ? 1.18 : 1;
  const round1 = (value: number) => Math.round(value * 10) / 10;
  return {
    calories: Math.round(base.calories * serving * sourceFactor),
    protein_g: round1(base.protein_g * serving),
    carbs_g: round1(base.carbs_g * serving),
    fats_g: round1(base.fats_g * serving * sourceFactor),
    note: `${preset.default_serving} reference${sourceFactor > 1 ? ", adjusted for outside preparation" : ""}`,
  };
}
import { describe, expect, it } from "vitest";
import { estimatePresetNutrition } from "@/lib/nutritionLookup";
import { buildNutritionInsights } from "@/lib/nutritionInsights";

describe("credit-free nutrition rules", () => {
  it("scales a known preset and applies the outside-food adjustment", () => {
    const home = estimatePresetNutrition("Poli / Chapati", "2 pcs", "home");
    const parcel = estimatePresetNutrition("Poli / Chapati", "4 pcs", "parcel");

    expect(home?.calories).toBe(210);
    expect(parcel?.calories).toBe(496);
    expect(parcel?.protein_g).toBe(12);
  });

  it("requires manual nutrition for unknown custom food", () => {
    expect(estimatePresetNutrition("Family recipe", "1 bowl", "home")).toBeNull();
  });

  it("builds deterministic summaries from logs", () => {
    const insights = buildNutritionInsights([
      { consumed_at: "2026-08-25T12:00:00Z", food_name: "Dal", source: "home", calories: 190, protein_g: 10, carbs_g: 28, fats_g: 5 },
      { consumed_at: "2026-08-25T18:00:00Z", food_name: "Rice", source: "parcel", calories: 300, protein_g: 5, carbs_g: 60, fats_g: 5 },
    ], 2000, 2, 1);

    expect(insights[0].detail).toContain("490 kcal");
    expect(insights).toHaveLength(4);
  });
});
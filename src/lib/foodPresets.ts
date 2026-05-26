export type FoodCategory =
  | "grain"
  | "curry"
  | "rice_dish"
  | "salad"
  | "protein"
  | "fruit"
  | "snack"
  | "drink"
  | "dairy"
  | "other";

export type VegType = "veg" | "non_veg" | "egg";
export type MealType =
  | "breakfast"
  | "lunch"
  | "dinner"
  | "evening_snack"
  | "protein_shake"
  | "fruit"
  | "adhoc";
export type FoodSource = "home" | "parcel" | "dine_in";

export const MEAL_TYPES: { value: MealType; label: string; emoji: string }[] = [
  { value: "breakfast", label: "Breakfast", emoji: "🌅" },
  { value: "lunch", label: "Lunch", emoji: "🍱" },
  { value: "dinner", label: "Dinner", emoji: "🍽️" },
  { value: "evening_snack", label: "Evening Snack", emoji: "☕" },
  { value: "protein_shake", label: "Protein Shake", emoji: "🥤" },
  { value: "fruit", label: "Fruit", emoji: "🍎" },
  { value: "adhoc", label: "Adhoc", emoji: "🍪" },
];

export const FOOD_CATEGORIES: { value: FoodCategory; label: string }[] = [
  { value: "grain", label: "Grain/Roti" },
  { value: "curry", label: "Curry/Bhaji" },
  { value: "rice_dish", label: "Rice Dish" },
  { value: "salad", label: "Salad" },
  { value: "protein", label: "Protein" },
  { value: "dairy", label: "Dairy" },
  { value: "fruit", label: "Fruit" },
  { value: "snack", label: "Snack" },
  { value: "drink", label: "Drink" },
  { value: "other", label: "Other" },
];

export const VEG_TYPES: { value: VegType; label: string; color: string }[] = [
  { value: "veg", label: "Veg", color: "text-green-600" },
  { value: "egg", label: "Egg", color: "text-yellow-600" },
  { value: "non_veg", label: "Non-Veg", color: "text-red-600" },
];

export const SOURCES: { value: FoodSource; label: string }[] = [
  { value: "home", label: "Home" },
  { value: "parcel", label: "Parcel" },
  { value: "dine_in", label: "Dine-in" },
];

export interface FoodPreset {
  name: string;
  category: FoodCategory;
  veg_type: VegType;
  default_serving: string;
}

export const FOOD_PRESETS: FoodPreset[] = [
  // Grain
  { name: "Poli / Chapati", category: "grain", veg_type: "veg", default_serving: "2 pcs" },
  { name: "Bhakri", category: "grain", veg_type: "veg", default_serving: "1 pc" },
  { name: "Paratha", category: "grain", veg_type: "veg", default_serving: "1 pc" },
  { name: "Bread", category: "grain", veg_type: "veg", default_serving: "2 slices" },
  // Curry
  { name: "Bhaji (Mixed Veg)", category: "curry", veg_type: "veg", default_serving: "1 bowl" },
  { name: "Dal", category: "curry", veg_type: "veg", default_serving: "1 bowl" },
  { name: "Paneer Curry", category: "curry", veg_type: "veg", default_serving: "1 bowl" },
  { name: "Chicken Curry", category: "curry", veg_type: "non_veg", default_serving: "1 bowl" },
  { name: "Egg Curry", category: "curry", veg_type: "egg", default_serving: "1 bowl" },
  // Rice
  { name: "Plain Rice", category: "rice_dish", veg_type: "veg", default_serving: "1 plate" },
  { name: "Biryani", category: "rice_dish", veg_type: "non_veg", default_serving: "1 plate" },
  { name: "Tawa Pulav", category: "rice_dish", veg_type: "veg", default_serving: "1 plate" },
  { name: "Khichadi", category: "rice_dish", veg_type: "veg", default_serving: "1 bowl" },
  { name: "Jeera Rice", category: "rice_dish", veg_type: "veg", default_serving: "1 plate" },
  // Salad / protein
  { name: "Salad (Veg)", category: "salad", veg_type: "veg", default_serving: "1 bowl" },
  { name: "Curd / Dahi", category: "dairy", veg_type: "veg", default_serving: "1 bowl" },
  { name: "Buttermilk / Taak", category: "dairy", veg_type: "veg", default_serving: "1 glass" },
  { name: "Boiled Eggs", category: "protein", veg_type: "egg", default_serving: "2 pcs" },
  { name: "Omelette", category: "protein", veg_type: "egg", default_serving: "1 pc" },
  { name: "Grilled Chicken", category: "protein", veg_type: "non_veg", default_serving: "100 g" },
  { name: "Fish Fry", category: "protein", veg_type: "non_veg", default_serving: "1 piece" },
  { name: "Paneer", category: "protein", veg_type: "veg", default_serving: "50 g" },
  // Snack & drink
  { name: "Protein Shake", category: "drink", veg_type: "veg", default_serving: "1 scoop" },
  { name: "Tea / Chai", category: "drink", veg_type: "veg", default_serving: "1 cup" },
  { name: "Coffee", category: "drink", veg_type: "veg", default_serving: "1 cup" },
  { name: "Poha", category: "snack", veg_type: "veg", default_serving: "1 plate" },
  { name: "Upma", category: "snack", veg_type: "veg", default_serving: "1 plate" },
  { name: "Idli", category: "snack", veg_type: "veg", default_serving: "2 pcs" },
  { name: "Dosa", category: "snack", veg_type: "veg", default_serving: "1 pc" },
  { name: "Sandwich", category: "snack", veg_type: "veg", default_serving: "1 pc" },
  // Fruits
  { name: "Banana", category: "fruit", veg_type: "veg", default_serving: "1 pc" },
  { name: "Apple", category: "fruit", veg_type: "veg", default_serving: "1 pc" },
  { name: "Orange", category: "fruit", veg_type: "veg", default_serving: "1 pc" },
  { name: "Papaya", category: "fruit", veg_type: "veg", default_serving: "1 bowl" },
  { name: "Watermelon", category: "fruit", veg_type: "veg", default_serving: "1 bowl" },
  { name: "Mixed Fruit Bowl", category: "fruit", veg_type: "veg", default_serving: "1 bowl" },
];

export function mealTypeLabel(t: string): string {
  return MEAL_TYPES.find((m) => m.value === t)?.label ?? t;
}
export function mealTypeEmoji(t: string): string {
  return MEAL_TYPES.find((m) => m.value === t)?.emoji ?? "🍽️";
}
export function vegTypeColor(t: string): string {
  return VEG_TYPES.find((v) => v.value === t)?.color ?? "";
}

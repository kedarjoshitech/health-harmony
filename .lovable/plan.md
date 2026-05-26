## Food Intake Tracking + Combined Nutrition Report

Build a new **Food** module to log daily meals, plus a combined **Nutrition Report** (food + supplements + water) you can download.

### 1. Database (new tables)

- **`food_items`** — your personal food library (reusable, so you don't retype "Poli", "Bhaji", "Biryani" daily)
  - `name`, `category` (grain / curry / rice-dish / salad / protein / fruit / snack / drink / other), `is_veg` (veg/non-veg/egg), `default_serving` (e.g. "1 bowl", "2 pcs"), `notes`, `is_preset`
- **`food_logs`** — every meal entry
  - `meal_type` (breakfast / lunch / dinner / evening_snack / protein_shake / fruit / adhoc)
  - `food_item_id` (optional — link to library) OR free-text `food_name`
  - `quantity` (e.g. "2 poli, 1 bowl bhaji" — text so it's flexible)
  - `source` (home / parcel / dine_in / restaurant_name)
  - `is_veg` (veg / non_veg / egg)
  - `consumed_at` (timestamp), `notes`
  - Optional: `calories`, `protein_g` (so you can fill if you want, skip if you don't)

RLS: each user only sees their own rows. Seeded with ~25 common Indian preset items (Poli, Bhaji, Rice, Dal, Biryani, Tawa Pulav, Khichadi, Curd, Salad, Boiled Eggs, Chicken Curry, Paneer, Protein Shake, Banana, Apple, etc.) that you can pick from instantly.

### 2. New page: `/food`

- **Quick-log buttons** at top: Breakfast • Lunch • Dinner • Evening Snack • Protein Shake • Fruit • Adhoc
- Tapping one opens a dialog with:
  - Search/pick from your food library (with category filter chips)
  - Or "Add new food" inline
  - Quantity field (free text)
  - Source toggle: Home / Parcel / Dine-in (+ optional restaurant name)
  - Veg / Non-veg / Egg toggle
  - Time (defaults to now)
- **Today timeline** — all today's meals grouped by meal type with edit/delete
- **Library tab** — manage your saved foods (add/edit/delete)

Sidebar + bottom nav get a "Food" entry (utensils icon). Bottom nav will swap Supplements for Food on mobile to keep 6 tabs; Supplements stays in sidebar.

### 3. Combined Nutrition Report (in Reports page)

Add a new section + download buttons on the existing **Reports** page:
- **Food summary** for 7/30 days: meals per day, veg vs non-veg split, home vs outside split, most-eaten items
- Combined CSV/PDF export that includes:
  - Food logs (date, meal, item, qty, source, veg/non-veg)
  - Supplement logs (already in current report)
  - Water logs (daily totals)
- Buttons: "Download Nutrition CSV" and "Download Nutrition PDF" alongside existing export buttons

### 4. Backups
The existing **Full Backup** and **Restore** flows will automatically include the new `food_items` and `food_logs` tables (added to the table list).

### Files to create / edit
- Migration: `food_items`, `food_logs` tables + RLS + preset seed
- `src/pages/Food.tsx` (new)
- `src/components/food/FoodLogDialog.tsx` (new)
- `src/components/food/FoodLibraryManager.tsx` (new)
- `src/lib/foodPresets.ts` (new)
- `src/lib/exportNutrition.ts` (new — combined food + supps + water export)
- Edit `src/App.tsx`, `src/components/AppSidebar.tsx`, `src/components/BottomTabs.tsx` (add Food route)
- Edit `src/pages/Reports.tsx` (add nutrition section + download buttons)
- Edit `src/lib/fullBackup.ts` + `src/lib/restoreBackup.ts` (include 2 new tables)

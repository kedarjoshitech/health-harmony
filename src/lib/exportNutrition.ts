import { supabase } from "@/integrations/supabase/client";
import { format, subDays, startOfWeek, startOfMonth } from "date-fns";

export interface NutritionExportOptions {
  userId: string;
  days: number;
}

interface FoodRow {
  consumed_at: string;
  meal_type: string;
  food_name: string;
  quantity: string | null;
  source: string;
  restaurant_name: string | null;
  veg_type: string;
  notes: string | null;
  calories: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fats_g: number | null;
}

interface SuppRow {
  taken_at: string;
  status: string;
  supplement_id: string;
}

interface WaterRow {
  logged_at: string;
  amount_ml: number;
}

interface MacroTotals {
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  meals: number;
}

async function fetchAll(userId: string, days: number) {
  const start = format(subDays(new Date(), days - 1), "yyyy-MM-dd");
  const end = format(new Date(), "yyyy-MM-dd");
  const startTs = `${start}T00:00:00`;
  const endTs = `${end}T23:59:59`;

  const [food, supps, suppNames, water] = await Promise.all([
    supabase.from("food_logs")
      .select("consumed_at,meal_type,food_name,quantity,source,restaurant_name,veg_type,notes,calories,protein_g,carbs_g,fats_g")
      .eq("user_id", userId).gte("consumed_at", startTs).lte("consumed_at", endTs).order("consumed_at"),
    supabase.from("supplement_logs").select("taken_at,status,supplement_id")
      .eq("user_id", userId).gte("taken_at", startTs).lte("taken_at", endTs).order("taken_at"),
    supabase.from("supplements").select("id,name,dosage,unit").eq("user_id", userId),
    supabase.from("water_logs").select("logged_at,amount_ml")
      .eq("user_id", userId).gte("logged_at", startTs).lte("logged_at", endTs).order("logged_at"),
  ]);

  const suppMap = new Map((suppNames.data || []).map((s: any) => [s.id, s]));
  return {
    food: (food.data || []) as FoodRow[],
    supps: (supps.data || []) as SuppRow[],
    suppMap,
    water: (water.data || []) as WaterRow[],
    range: { start, end },
  };
}

function emptyTotals(): MacroTotals {
  return { calories: 0, protein: 0, carbs: 0, fats: 0, meals: 0 };
}

function addRow(t: MacroTotals, f: FoodRow) {
  t.calories += Number(f.calories) || 0;
  t.protein += Number(f.protein_g) || 0;
  t.carbs += Number(f.carbs_g) || 0;
  t.fats += Number(f.fats_g) || 0;
  t.meals += 1;
}

function bucketize(food: FoodRow[]) {
  const daily = new Map<string, MacroTotals>();
  const weekly = new Map<string, MacroTotals>();
  const monthly = new Map<string, MacroTotals>();

  food.forEach((f) => {
    const d = new Date(f.consumed_at);
    const dayKey = format(d, "yyyy-MM-dd");
    const weekKey = format(startOfWeek(d, { weekStartsOn: 1 }), "yyyy-MM-dd");
    const monthKey = format(startOfMonth(d), "yyyy-MM");

    if (!daily.has(dayKey)) daily.set(dayKey, emptyTotals());
    if (!weekly.has(weekKey)) weekly.set(weekKey, emptyTotals());
    if (!monthly.has(monthKey)) monthly.set(monthKey, emptyTotals());

    addRow(daily.get(dayKey)!, f);
    addRow(weekly.get(weekKey)!, f);
    addRow(monthly.get(monthKey)!, f);
  });

  return {
    daily: [...daily.entries()].sort(([a], [b]) => a.localeCompare(b)),
    weekly: [...weekly.entries()].sort(([a], [b]) => a.localeCompare(b)),
    monthly: [...monthly.entries()].sort(([a], [b]) => a.localeCompare(b)),
  };
}

function round(n: number) { return Math.round(n * 10) / 10; }

function esc(v: string | number | null | undefined): string {
  const s = v == null ? "" : String(v);
  return s.includes(",") || s.includes('"') || s.includes("\n") ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function downloadNutritionCsv({ userId, days }: NutritionExportOptions) {
  const { food, supps, suppMap, water, range } = await fetchAll(userId, days);
  const { daily, weekly, monthly } = bucketize(food);
  const lines: string[] = [];
  lines.push(`Nutrition Report,${range.start} to ${range.end}`);
  lines.push(`Generated,${format(new Date(), "PPP p")}`);
  lines.push("");

  const writeBucket = (title: string, label: string, rows: [string, MacroTotals][]) => {
    lines.push(`=== ${title} ===`);
    lines.push(`${label},Meals,Calories (kcal),Protein (g),Carbs (g),Fats (g)`);
    rows.forEach(([k, t]) => {
      lines.push([k, t.meals, round(t.calories), round(t.protein), round(t.carbs), round(t.fats)].map(esc).join(","));
    });
    if (rows.length) {
      const totals = rows.reduce(
        (a, [, t]) => ({ calories: a.calories + t.calories, protein: a.protein + t.protein, carbs: a.carbs + t.carbs, fats: a.fats + t.fats, meals: a.meals + t.meals }),
        emptyTotals(),
      );
      const n = rows.length;
      lines.push(["TOTAL", totals.meals, round(totals.calories), round(totals.protein), round(totals.carbs), round(totals.fats)].map(esc).join(","));
      lines.push(["AVERAGE", round(totals.meals / n), round(totals.calories / n), round(totals.protein / n), round(totals.carbs / n), round(totals.fats / n)].map(esc).join(","));
    }
    lines.push("");
  };

  writeBucket("DAILY NUTRITION SUMMARY", "Date", daily);
  writeBucket("WEEKLY NUTRITION SUMMARY", "Week starting", weekly);
  writeBucket("MONTHLY NUTRITION SUMMARY", "Month", monthly);

  lines.push("=== FOOD LOGS ===");
  lines.push("Date,Time,Meal,Food,Quantity,Veg/Non-Veg,Source,Restaurant,Calories,Protein (g),Carbs (g),Fats (g),Notes");
  food.forEach((f) => {
    const d = new Date(f.consumed_at);
    lines.push([
      format(d, "yyyy-MM-dd"), format(d, "HH:mm"),
      f.meal_type, f.food_name, f.quantity || "", f.veg_type,
      f.source, f.restaurant_name || "",
      f.calories ?? "", f.protein_g ?? "", f.carbs_g ?? "", f.fats_g ?? "",
      f.notes || "",
    ].map(esc).join(","));
  });

  lines.push("");
  lines.push("=== SUPPLEMENT LOGS ===");
  lines.push("Date,Time,Supplement,Dosage,Status");
  supps.forEach((s) => {
    const d = new Date(s.taken_at);
    const sup: any = suppMap.get(s.supplement_id);
    lines.push([
      format(d, "yyyy-MM-dd"), format(d, "HH:mm"),
      sup?.name || "(unknown)", sup ? `${sup.dosage || ""} ${sup.unit || ""}`.trim() : "",
      s.status,
    ].map(esc).join(","));
  });

  lines.push("");
  lines.push("=== WATER LOGS ===");
  lines.push("Date,Time,Amount (ml)");
  water.forEach((w) => {
    const d = new Date(w.logged_at);
    lines.push([format(d, "yyyy-MM-dd"), format(d, "HH:mm"), w.amount_ml].map(esc).join(","));
  });

  const dailyWater = new Map<string, number>();
  water.forEach((w) => {
    const d = format(new Date(w.logged_at), "yyyy-MM-dd");
    dailyWater.set(d, (dailyWater.get(d) || 0) + w.amount_ml);
  });
  lines.push("");
  lines.push("=== DAILY WATER TOTALS ===");
  lines.push("Date,Total (ml)");
  [...dailyWater.entries()].sort().forEach(([d, ml]) => lines.push(`${d},${ml}`));

  download(lines.join("\n"), `nutrition-report-${range.start}-to-${range.end}.csv`, "text/csv");
}

export async function downloadNutritionPdf({ userId, days }: NutritionExportOptions) {
  const { food, supps, suppMap, water, range } = await fetchAll(userId, days);
  const { daily, weekly, monthly } = bucketize(food);

  const vegCount = food.filter((f) => f.veg_type === "veg").length;
  const eggCount = food.filter((f) => f.veg_type === "egg").length;
  const nvCount = food.filter((f) => f.veg_type === "non_veg").length;
  const homeCount = food.filter((f) => f.source === "home").length;
  const outCount = food.length - homeCount;

  const grandTotals = food.reduce<MacroTotals>(
    (a, f) => ({
      calories: a.calories + (Number(f.calories) || 0),
      protein: a.protein + (Number(f.protein_g) || 0),
      carbs: a.carbs + (Number(f.carbs_g) || 0),
      fats: a.fats + (Number(f.fats_g) || 0),
      meals: a.meals + 1,
    }),
    emptyTotals(),
  );
  const dayCount = daily.length || 1;
  const avgDaily = {
    calories: Math.round(grandTotals.calories / dayCount),
    protein: round(grandTotals.protein / dayCount),
    carbs: round(grandTotals.carbs / dayCount),
    fats: round(grandTotals.fats / dayCount),
  };

  const dailyWater = new Map<string, number>();
  water.forEach((w) => {
    const d = format(new Date(w.logged_at), "yyyy-MM-dd");
    dailyWater.set(d, (dailyWater.get(d) || 0) + w.amount_ml);
  });

  const counts = new Map<string, number>();
  food.forEach((f) => counts.set(f.food_name, (counts.get(f.food_name) || 0) + 1));
  const topFoods = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);

  const macroTable = (rows: [string, MacroTotals][], label: string) => {
    if (!rows.length) return `<p>No data.</p>`;
    const trs = rows.map(([k, t]) => `<tr><td>${k}</td><td>${t.meals}</td><td>${round(t.calories)}</td><td>${round(t.protein)}</td><td>${round(t.carbs)}</td><td>${round(t.fats)}</td></tr>`).join("");
    const totals = rows.reduce(
      (a, [, t]) => ({ calories: a.calories + t.calories, protein: a.protein + t.protein, carbs: a.carbs + t.carbs, fats: a.fats + t.fats, meals: a.meals + t.meals }),
      emptyTotals(),
    );
    const n = rows.length;
    return `<table><tr><th>${label}</th><th>Meals</th><th>Calories</th><th>Protein (g)</th><th>Carbs (g)</th><th>Fats (g)</th></tr>${trs}
      <tr class="totrow"><td><b>Total</b></td><td>${totals.meals}</td><td>${round(totals.calories)}</td><td>${round(totals.protein)}</td><td>${round(totals.carbs)}</td><td>${round(totals.fats)}</td></tr>
      <tr class="totrow"><td><b>Average</b></td><td>${round(totals.meals / n)}</td><td>${round(totals.calories / n)}</td><td>${round(totals.protein / n)}</td><td>${round(totals.carbs / n)}</td><td>${round(totals.fats / n)}</td></tr>
    </table>`;
  };

  const foodRows = food.map((f) => {
    const d = new Date(f.consumed_at);
    return `<tr><td>${format(d, "MMM d")}</td><td>${format(d, "h:mm a")}</td><td>${f.meal_type}</td><td>${f.food_name}</td><td>${f.quantity || "—"}</td><td>${f.veg_type}</td><td>${f.source}${f.restaurant_name ? ` (${f.restaurant_name})` : ""}</td><td>${f.calories ?? "—"}</td><td>${f.protein_g ?? "—"}</td><td>${f.carbs_g ?? "—"}</td><td>${f.fats_g ?? "—"}</td></tr>`;
  }).join("");

  const suppRows = supps.map((s) => {
    const d = new Date(s.taken_at);
    const sup: any = suppMap.get(s.supplement_id);
    return `<tr><td>${format(d, "MMM d")}</td><td>${format(d, "h:mm a")}</td><td>${sup?.name || "(unknown)"}</td><td>${sup ? `${sup.dosage || ""} ${sup.unit || ""}`.trim() : ""}</td><td>${s.status}</td></tr>`;
  }).join("");

  const waterRows = [...dailyWater.entries()].sort().map(([d, ml]) => `<tr><td>${d}</td><td>${ml} ml</td></tr>`).join("");
  const topFoodRows = topFoods.map(([n, c]) => `<tr><td>${n}</td><td>${c}</td></tr>`).join("");

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Nutrition Report</title>
  <style>
    body{font-family:Arial,sans-serif;padding:32px;color:#1a1a1a;max-width:960px;margin:auto}
    h1{font-size:22px;margin-bottom:4px}
    h2{font-size:16px;margin-top:24px;border-bottom:1px solid #ddd;padding-bottom:4px}
    p.meta{font-size:12px;color:#666;margin-top:0}
    table{border-collapse:collapse;width:100%;font-size:12px;margin-top:8px}
    th,td{border:1px solid #ddd;padding:5px 8px;text-align:left}
    th{background:#f5f5f5;font-weight:600}
    tr.totrow td{background:#fafafa}
    .summary{display:flex;flex-wrap:wrap;gap:12px;margin:16px 0}
    .stat{background:#f9f9f9;border-radius:8px;padding:10px 14px;min-width:110px}
    .stat .val{font-size:20px;font-weight:700}
    .stat .lbl{font-size:10px;color:#666;text-transform:uppercase}
    @media print{body{padding:16px} h2{page-break-after:avoid}}
  </style></head><body>
  <h1>Nutrition Report</h1>
  <p class="meta">${range.start} to ${range.end} · Generated ${format(new Date(), "PPP p")}</p>
  <div class="summary">
    <div class="stat"><div class="val">${avgDaily.calories}</div><div class="lbl">Avg kcal/day</div></div>
    <div class="stat"><div class="val">${avgDaily.protein}</div><div class="lbl">Avg Protein/day (g)</div></div>
    <div class="stat"><div class="val">${avgDaily.carbs}</div><div class="lbl">Avg Carbs/day (g)</div></div>
    <div class="stat"><div class="val">${avgDaily.fats}</div><div class="lbl">Avg Fats/day (g)</div></div>
    <div class="stat"><div class="val">${food.length}</div><div class="lbl">Meals Logged</div></div>
    <div class="stat"><div class="val">${vegCount}/${eggCount}/${nvCount}</div><div class="lbl">Veg/Egg/Non-Veg</div></div>
    <div class="stat"><div class="val">${homeCount}/${outCount}</div><div class="lbl">Home/Outside</div></div>
    <div class="stat"><div class="val">${supps.length}</div><div class="lbl">Supplement Doses</div></div>
    <div class="stat"><div class="val">${water.reduce((s, w) => s + w.amount_ml, 0)} ml</div><div class="lbl">Total Water</div></div>
  </div>

  <h2>Daily Nutrition Summary</h2>
  ${macroTable(daily, "Date")}

  <h2>Weekly Nutrition Summary</h2>
  ${macroTable(weekly, "Week starting")}

  <h2>Monthly Nutrition Summary</h2>
  ${macroTable(monthly, "Month")}

  ${topFoodRows ? `<h2>Most Logged Foods</h2><table><tr><th>Food</th><th>Times</th></tr>${topFoodRows}</table>` : ""}

  <h2>Food Log</h2>
  ${food.length === 0 ? "<p>No food entries.</p>" : `<table><tr><th>Date</th><th>Time</th><th>Meal</th><th>Food</th><th>Qty</th><th>Type</th><th>Source</th><th>kcal</th><th>P (g)</th><th>C (g)</th><th>F (g)</th></tr>${foodRows}</table>`}

  <h2>Supplement Log</h2>
  ${supps.length === 0 ? "<p>No supplement entries.</p>" : `<table><tr><th>Date</th><th>Time</th><th>Supplement</th><th>Dose</th><th>Status</th></tr>${suppRows}</table>`}

  <h2>Daily Water Intake</h2>
  ${waterRows ? `<table><tr><th>Date</th><th>Total</th></tr>${waterRows}</table>` : "<p>No water entries.</p>"}

  <script>window.onload=()=>window.print()</script>
  </body></html>`;

  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const win = window.open(url, "_blank");
  if (win) win.onafterprint = () => URL.revokeObjectURL(url);
}

function download(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

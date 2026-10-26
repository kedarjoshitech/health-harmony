import { supabase } from "@/integrations/supabase/client";
import { differenceInCalendarDays, format, subDays } from "date-fns";

interface Options {
  userId: string;
  /** Rolling window ending today (used when from/to are not given). */
  days?: number;
  from?: Date;
  to?: Date;
  title?: string;
}

const METRIC_LABELS: Record<string, { label: string; unit: string; normal: string }> = {
  weight: { label: "Weight", unit: "kg", normal: "varies" },
  blood_sugar_fasting: { label: "Fasting Blood Sugar", unit: "mg/dL", normal: "70–100" },
  blood_sugar_pp: { label: "Post-Meal Blood Sugar", unit: "mg/dL", normal: "<140" },
  blood_pressure_systolic: { label: "BP Systolic", unit: "mmHg", normal: "90–120" },
  blood_pressure_diastolic: { label: "BP Diastolic", unit: "mmHg", normal: "60–80" },
  mood: { label: "Mood", unit: "/10", normal: "5–10" },
  energy: { label: "Energy", unit: "/10", normal: "5–10" },
  stress: { label: "Stress", unit: "/10", normal: "1–5" },
  sleep_hours: { label: "Sleep", unit: "hours", normal: "7–9" },
  water_intake: { label: "Water", unit: "L", normal: ">2.5" },
  steps: { label: "Steps", unit: "steps", normal: ">8000" },
  distance: { label: "Distance", unit: "km", normal: "—" },
  active_zone_minutes: { label: "Active Zone Minutes", unit: "min", normal: ">22/day" },
  resting_heart_rate: { label: "Resting Heart Rate", unit: "bpm", normal: "50–75" },
  hrv: { label: "Heart Rate Variability", unit: "ms", normal: "—" },
  spo2: { label: "Blood Oxygen (SpO₂)", unit: "%", normal: "95–100" },
  respiratory_rate: { label: "Respiratory Rate", unit: "br/min", normal: "12–20" },
  deep_sleep: { label: "Deep Sleep", unit: "min", normal: "60–110" },
  rem_sleep: { label: "REM Sleep", unit: "min", normal: "90–120" },
  calories_burned: { label: "Calories Burned", unit: "kcal", normal: "—" },
  exercise_minutes: { label: "Exercise Minutes", unit: "min", normal: ">30/day" },
  workout_sessions: { label: "Device Workouts", unit: "sessions", normal: "—" },
  skin_temperature: { label: "Skin Temperature Variation", unit: "°C", normal: "±1" },
};


function avg(arr: number[]) { return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0; }
function r(n: number, d = 1) { return Math.round(n * 10 ** d) / 10 ** d; }

export async function downloadDoctorPdf({ userId, days: rollingDays = 30, from, to, title = "Clinical Health Report" }: Options) {
  const toDate = to ?? new Date();
  const fromDate = from ?? subDays(toDate, rollingDays - 1);
  const days = Math.max(1, differenceInCalendarDays(toDate, fromDate) + 1);
  const start = format(fromDate, "yyyy-MM-dd");
  const end = format(toDate, "yyyy-MM-dd");
  const startTs = `${start}T00:00:00`;
  const endTs = `${end}T23:59:59`;

  const [profileRes, metricsRes, suppsRes, suppLogsRes, foodRes, waterRes, sessionsRes, prsRes, habitsRes, habitLogsRes, painRes] = await Promise.all([
    supabase.from("profiles").select("display_name,age,gender,height_cm,weight_kg,health_conditions,dietary_goals").eq("user_id", userId).maybeSingle(),
    supabase.from("health_metrics").select("metric_type,value,unit,recorded_at,notes").eq("user_id", userId).gte("recorded_at", startTs).lte("recorded_at", endTs).order("recorded_at"),
    supabase.from("supplements").select("id,name,dosage,unit").eq("user_id", userId).eq("is_active", true),
    supabase.from("supplement_logs").select("supplement_id,status,taken_at").eq("user_id", userId).gte("taken_at", startTs).lte("taken_at", endTs),
    supabase.from("food_logs").select("consumed_at,meal_type,food_name,calories,protein_g,carbs_g,fats_g,veg_type,source").eq("user_id", userId).gte("consumed_at", startTs).lte("consumed_at", endTs),
    supabase.from("water_logs").select("logged_at,amount_ml").eq("user_id", userId).gte("logged_at", startTs).lte("logged_at", endTs),
    supabase.from("workout_sessions").select("name,started_at,duration_minutes").eq("user_id", userId).gte("started_at", startTs).lte("started_at", endTs).not("ended_at", "is", null),
    supabase.from("personal_records").select("value,reps,weight_kg,achieved_at,exercises(name,muscle_group)").eq("user_id", userId).eq("record_type", "est_1rm").order("value", { ascending: false }).limit(10),
    supabase.from("habits").select("id,name,category,target_count").eq("user_id", userId).eq("is_active", true),
    supabase.from("habit_logs").select("habit_id,logged_date,count").eq("user_id", userId).gte("logged_date", start).lte("logged_date", end),
    supabase.from("pain_logs").select("occurred_at,body_part,side,pain_level,pain_type,medication,action_taken,relief_level").eq("user_id", userId).gte("occurred_at", startTs).lte("occurred_at", endTs).order("occurred_at", { ascending: false }),
  ]);

  const [glucoseRes, glucoseSettingsRes] = await Promise.all([
    supabase.from("glucose_readings").select("value_mgdl").eq("user_id", userId).gte("recorded_at", startTs).lte("recorded_at", endTs).limit(50000),
    supabase.from("glucose_settings").select("target_low,target_high,low_threshold,high_threshold").eq("user_id", userId).maybeSingle(),
  ]);
  const glucoseVals = ((glucoseRes.data || []) as any[]).map((g) => Number(g.value_mgdl)).filter((v) => Number.isFinite(v));
  const gs: any = glucoseSettingsRes.data || {};
  const tLow = Number(gs.target_low ?? 70);
  const tHigh = Number(gs.target_high ?? 180);
  const gAvg = glucoseVals.length ? avg(glucoseVals) : 0;
  const pct = (n: number) => (glucoseVals.length ? Math.round((n / glucoseVals.length) * 100) : 0);
  const glucoseSection = glucoseVals.length ? `<h2>Continuous Glucose (CGM)</h2>
  <div class="summary">
    <div class="stat"><div class="val">${Math.round(gAvg)}</div><div class="lbl">Avg mg/dL</div></div>
    <div class="stat"><div class="val">${pct(glucoseVals.filter((v) => v >= tLow && v <= tHigh).length)}%</div><div class="lbl">Time in range (${tLow}–${tHigh})</div></div>
    <div class="stat"><div class="val">${pct(glucoseVals.filter((v) => v < tLow).length)}%</div><div class="lbl">Below range</div></div>
    <div class="stat"><div class="val">${pct(glucoseVals.filter((v) => v > tHigh).length)}%</div><div class="lbl">Above range</div></div>
    <div class="stat"><div class="val">${glucoseVals.reduce((a, b) => Math.min(a, b), Infinity)}–${glucoseVals.reduce((a, b) => Math.max(a, b), -Infinity)}</div><div class="lbl">Min–Max mg/dL</div></div>
    <div class="stat"><div class="val">${r(3.31 + 0.02392 * gAvg)}%</div><div class="lbl">Est. GMI</div></div>
    <div class="stat"><div class="val">${glucoseVals.length}</div><div class="lbl">Readings</div></div>
  </div>
  <p class="muted">Day-wise CGM graphs are available in the app's Glucose → Day-wise tab.</p>` : "";

  const profile: any = profileRes.data || {};
  const metrics = (metricsRes.data || []) as any[];
  const supps = (suppsRes.data || []) as any[];
  const suppLogs = (suppLogsRes.data || []) as any[];
  const food = (foodRes.data || []) as any[];
  const water = (waterRes.data || []) as any[];
  const sessions = (sessionsRes.data || []) as any[];
  const prs = (prsRes.data || []) as any[];
  const habits = (habitsRes.data || []) as any[];
  const habitLogs = (habitLogsRes.data || []) as any[];
  const painLogs = (painRes.data || []) as any[];


  // Metrics summary
  const metricsByType = new Map<string, any[]>();
  metrics.forEach((m) => {
    if (!metricsByType.has(m.metric_type)) metricsByType.set(m.metric_type, []);
    metricsByType.get(m.metric_type)!.push(m);
  });

  const metricSummaryRows = [...metricsByType.entries()].map(([type, rows]) => {
    const vals = rows.map((r) => Number(r.value));
    const meta = METRIC_LABELS[type] || { label: type, unit: rows[0]?.unit || "", normal: "—" };
    const latest = rows[rows.length - 1];
    return `<tr>
      <td>${meta.label}</td>
      <td>${r(avg(vals))} ${meta.unit}</td>
      <td>${Math.min(...vals)} / ${Math.max(...vals)}</td>
      <td>${r(Number(latest.value))} ${meta.unit}<br><span class="muted">${format(new Date(latest.recorded_at), "MMM d")}</span></td>
      <td>${rows.length}</td>
      <td>${meta.normal}</td>
    </tr>`;
  }).join("");

  const recentReadingsByType = [...metricsByType.entries()].map(([type, rows]) => {
    const meta = METRIC_LABELS[type] || { label: type, unit: "", normal: "—" };
    const last = rows.slice(-12);
    const trs = last.map((m) => `<tr><td>${format(new Date(m.recorded_at), "MMM d, HH:mm")}</td><td>${m.value} ${meta.unit}</td><td>${m.notes || ""}</td></tr>`).join("");
    return `<h3>${meta.label} <span class="muted">(normal: ${meta.normal})</span></h3>
      <table><tr><th>Date / Time</th><th>Value</th><th>Notes</th></tr>${trs}</table>`;
  }).join("");

  // Supplement adherence
  const totalDays = days;
  const adherenceRows = supps.map((s) => {
    const taken = suppLogs.filter((l) => l.supplement_id === s.id && l.status === "taken").length;
    const missed = suppLogs.filter((l) => l.supplement_id === s.id && l.status === "missed").length;
    const adherencePct = totalDays > 0 ? Math.round((taken / totalDays) * 100) : 0;
    const isKglim = /k-?glim/i.test(s.name);
    return `<tr${isKglim ? ' class="highlight"' : ""}>
      <td>${s.name}${isKglim ? " ⚕️" : ""}</td>
      <td>${s.dosage || "—"} ${s.unit || ""}</td>
      <td>${taken}</td>
      <td>${missed}</td>
      <td>${adherencePct}%</td>
    </tr>`;
  }).join("");
  const hasKglim = supps.some((s) => /k-?glim/i.test(s.name));

  // Nutrition
  const dayCount = Math.max(1, new Set(food.map((f) => f.consumed_at.slice(0, 10))).size);
  const totalKcal = food.reduce((s, f) => s + (Number(f.calories) || 0), 0);
  const totalP = food.reduce((s, f) => s + (Number(f.protein_g) || 0), 0);
  const totalC = food.reduce((s, f) => s + (Number(f.carbs_g) || 0), 0);
  const totalF = food.reduce((s, f) => s + (Number(f.fats_g) || 0), 0);
  const vegPct = food.length ? Math.round((food.filter((f) => f.veg_type === "veg").length / food.length) * 100) : 0;
  const homePct = food.length ? Math.round((food.filter((f) => f.source === "home").length / food.length) * 100) : 0;

  // Water
  const totalWater = water.reduce((s, w) => s + Number(w.amount_ml), 0);
  const avgWater = Math.round(totalWater / totalDays);

  // Exercise
  const totalMinutes = sessions.reduce((s, w) => s + (w.duration_minutes || 0), 0);
  const prRows = prs.map((p) => `<tr><td>${p.exercises?.name || "—"}</td><td class="muted">${p.exercises?.muscle_group || ""}</td><td>${r(Number(p.value))} kg est. 1RM</td><td>${p.weight_kg}kg × ${p.reps}</td><td>${format(new Date(p.achieved_at), "MMM d")}</td></tr>`).join("");

  // Habits
  const habitRows = habits.map((h) => {
    const logs = habitLogs.filter((l) => l.habit_id === h.id);
    const daysDone = new Set(logs.map((l) => l.logged_date)).size;
    const totalCount = logs.reduce((s, l) => s + (l.count || 1), 0);
    return `<tr><td>${h.name}</td><td class="muted">${h.category || ""}</td><td>${daysDone} / ${totalDays}</td><td>${totalCount}</td><td>${Math.round((daysDone / totalDays) * 100)}%</td></tr>`;
  }).join("");

  // Pain episodes
  const painRows = painLogs.slice(0, 40).map((p) => `<tr>
    <td>${format(new Date(p.occurred_at), "MMM d, HH:mm")}</td>
    <td>${p.body_part}${p.side ? ` (${p.side})` : ""}</td>
    <td>${p.pain_level}/10</td>
    <td>${p.pain_type || "—"}</td>
    <td>${(p.action_taken || []).join(", ") || "—"}</td>
    <td>${p.medication || "—"}</td>
    <td>${p.relief_level != null ? `${p.relief_level}/10` : "—"}</td>
  </tr>`).join("");
  const avgPain = painLogs.length ? r(avg(painLogs.map((p) => Number(p.pain_level)))) : 0;
  const painDays = new Set(painLogs.map((p) => p.occurred_at.slice(0, 10))).size;

  const conditions = (profile.health_conditions || []).join(", ") || "None recorded";
  const goals = (profile.dietary_goals || []).join(", ") || "—";

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title} — ${profile.display_name || ""}</title>
  <style>
    body{font-family:'Helvetica Neue',Arial,sans-serif;padding:32px;color:#1a1a1a;max-width:960px;margin:auto;line-height:1.45}
    h1{font-size:24px;margin:0 0 4px;color:#0f766e}
    h2{font-size:16px;margin:24px 0 6px;border-bottom:2px solid #0f766e;padding-bottom:4px;color:#0f766e}
    h3{font-size:13px;margin:14px 0 4px}
    .header{display:flex;justify-content:space-between;align-items:start;border-bottom:2px solid #0f766e;padding-bottom:12px}
    .header .meta{font-size:12px;color:#555;text-align:right}
    .pt-info{background:#f0fdfa;border:1px solid #99f6e4;border-radius:8px;padding:12px 16px;margin:12px 0;font-size:13px}
    .pt-info b{color:#0f766e}
    table{border-collapse:collapse;width:100%;font-size:12px;margin-top:6px}
    th,td{border:1px solid #ddd;padding:5px 8px;text-align:left;vertical-align:top}
    th{background:#f0fdfa;font-weight:600;color:#0f766e}
    tr.highlight td{background:#fef3c7}
    .summary{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:12px 0}
    .stat{background:#f9fafb;border-radius:8px;padding:10px 12px;border:1px solid #e5e7eb}
    .stat .val{font-size:18px;font-weight:700;color:#0f766e}
    .stat .lbl{font-size:10px;color:#555;text-transform:uppercase;letter-spacing:0.5px}
    .muted{color:#888;font-size:10px}
    .footer{margin-top:32px;padding-top:12px;border-top:1px solid #ddd;font-size:10px;color:#666;text-align:center}
    @media print{body{padding:16px}h2{page-break-after:avoid}table{page-break-inside:auto}tr{page-break-inside:avoid}}
  </style></head><body>

  <div class="header">
    <div>
      <h1>${title}</h1>
      <div style="font-size:13px;color:#555">For physician review · Self-reported data</div>
    </div>
    <div class="meta">
      <div><b>Generated:</b> ${format(new Date(), "PPP p")}</div>
      <div><b>Period:</b> ${start} → ${end} (${days} days)</div>
    </div>
  </div>

  <div class="pt-info">
    <b>Patient:</b> ${profile.display_name || "—"}
    &nbsp; <b>Age:</b> ${profile.age ?? "—"}
    &nbsp; <b>Sex:</b> ${profile.gender || "—"}
    &nbsp; <b>Height:</b> ${profile.height_cm ? `${profile.height_cm} cm` : "—"}
    &nbsp; <b>Weight:</b> ${profile.weight_kg ? `${profile.weight_kg} kg` : "—"}
    <br><b>Known conditions:</b> ${conditions}
    <br><b>Goals:</b> ${goals}
  </div>

  <h2>Vital Signs & Metrics Summary</h2>
  ${metricSummaryRows ? `<table>
    <tr><th>Metric</th><th>Average</th><th>Min / Max</th><th>Latest</th><th>Readings</th><th>Reference</th></tr>
    ${metricSummaryRows}
  </table>` : "<p>No metrics recorded in this window.</p>"}

  ${glucoseSection}

  <h2>Medication & Supplement Adherence</h2>
  ${adherenceRows ? `<table>
    <tr><th>Supplement</th><th>Dosage</th><th>Doses Taken</th><th>Missed</th><th>Adherence</th></tr>
    ${adherenceRows}
  </table>
  ${hasKglim ? '<p class="muted">⚕️ Highlighted rows indicate the prescription diabetes medication in this patient’s active list.</p>' : ""}` : "<p>No active supplements.</p>"}

  <h2>Nutrition Overview (${days} days)</h2>
  <div class="summary">
    <div class="stat"><div class="val">${Math.round(totalKcal / dayCount)}</div><div class="lbl">Avg kcal/day</div></div>
    <div class="stat"><div class="val">${r(totalP / dayCount)} g</div><div class="lbl">Avg protein/day</div></div>
    <div class="stat"><div class="val">${r(totalC / dayCount)} g</div><div class="lbl">Avg carbs/day</div></div>
    <div class="stat"><div class="val">${r(totalF / dayCount)} g</div><div class="lbl">Avg fats/day</div></div>
    <div class="stat"><div class="val">${food.length}</div><div class="lbl">Meals logged</div></div>
    <div class="stat"><div class="val">${vegPct}%</div><div class="lbl">Vegetarian meals</div></div>
    <div class="stat"><div class="val">${homePct}%</div><div class="lbl">Home-cooked</div></div>
    <div class="stat"><div class="val">${avgWater} ml</div><div class="lbl">Avg water/day</div></div>
  </div>

  <h2>Physical Activity</h2>
  <div class="summary">
    <div class="stat"><div class="val">${sessions.length}</div><div class="lbl">Workouts completed</div></div>
    <div class="stat"><div class="val">${totalMinutes}</div><div class="lbl">Total minutes</div></div>
    <div class="stat"><div class="val">${Math.round(totalMinutes / Math.max(1, days / 7))}</div><div class="lbl">Avg min/week</div></div>
  </div>
  ${prRows ? `<h3>Strength Personal Records</h3>
    <table><tr><th>Exercise</th><th>Group</th><th>Est. 1RM</th><th>Set</th><th>Date</th></tr>${prRows}</table>` : ""}

  <h2>Habit Consistency</h2>
  ${habitRows ? `<table>
    <tr><th>Habit</th><th>Category</th><th>Days Completed</th><th>Total Count</th><th>Consistency</th></tr>
    ${habitRows}
  </table>` : "<p>No active habits.</p>"}

  <h2>Pain & Arthritis Episodes</h2>
  ${painLogs.length ? `<div class="summary">
    <div class="stat"><div class="val">${painLogs.length}</div><div class="lbl">Episodes logged</div></div>
    <div class="stat"><div class="val">${painDays}</div><div class="lbl">Days with pain</div></div>
    <div class="stat"><div class="val">${avgPain}/10</div><div class="lbl">Avg pain level</div></div>
  </div>
  <table><tr><th>Date / Time</th><th>Body Part</th><th>Level</th><th>Type</th><th>Action Taken</th><th>Medication</th><th>Relief</th></tr>${painRows}</table>` : "<p>No pain episodes recorded in this window.</p>"}

  ${recentReadingsByType ? `<h2>Detailed Readings (most recent 12 per metric)</h2>${recentReadingsByType}` : ""}


  <div class="footer">
    This report is generated from self-tracked data in the Health n Harmony app. It is for informational use during clinical consultation and is not a medical diagnosis.
  </div>
  <script>window.onload=()=>window.print()</script>
  </body></html>`;

  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const win = window.open(url, "_blank");
  if (win) win.onafterprint = () => URL.revokeObjectURL(url);
}

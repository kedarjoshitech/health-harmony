import { format } from "date-fns";

export interface GReading {
  value_mgdl: number;
  recorded_at: string;
  notes: string | null;
  source: string;
}

export interface GThresholds {
  target_low: number;
  target_high: number;
}

export interface DayBucket {
  key: string;
  label: string;
  readings: GReading[];
  avg: number;
  min: number;
  max: number;
  tir: number;
  lowPct: number;
  highPct: number;
  gmi: string;
  cv: number;
}

export function groupByDay(readings: GReading[], t: GThresholds): DayBucket[] {
  const map = new Map<string, GReading[]>();
  readings.forEach((r) => {
    const key = format(new Date(r.recorded_at), "yyyy-MM-dd");
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(r);
  });
  return Array.from(map.entries())
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([key, list]) => {
      const sorted = [...list].sort(
        (a, b) => new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime(),
      );
      const values = sorted.map((r) => Number(r.value_mgdl));
      const avg = values.reduce((a, b) => a + b, 0) / values.length;
      const sd = Math.sqrt(values.reduce((a, b) => a + (b - avg) ** 2, 0) / values.length);
      const low = values.filter((v) => v < t.target_low).length;
      const high = values.filter((v) => v > t.target_high).length;
      return {
        key,
        label: format(new Date(`${key}T00:00:00`), "EEE, d MMM yyyy"),
        readings: sorted,
        avg: Math.round(avg),
        min: Math.min(...values),
        max: Math.max(...values),
        tir: Math.round(((values.length - low - high) / values.length) * 100),
        lowPct: Math.round((low / values.length) * 100),
        highPct: Math.round((high / values.length) * 100),
        gmi: (3.31 + 0.02392 * avg).toFixed(1),
        cv: Math.round((sd / avg) * 100),
      };
    });
}

/** Inline SVG day trace: x = 00:00–24:00, y = mg/dL */
function daySvg(day: DayBucket, t: GThresholds): string {
  const W = 900, H = 220, PL = 44, PR = 12, PT = 12, PB = 24;
  const yMin = 40;
  const yMax = Math.max(260, day.max + 20);
  const x = (d: Date) => {
    const mins = d.getHours() * 60 + d.getMinutes();
    return PL + (mins / 1440) * (W - PL - PR);
  };
  const y = (v: number) => PT + (1 - (v - yMin) / (yMax - yMin)) * (H - PT - PB);

  const pts = day.readings.map((r) => `${x(new Date(r.recorded_at)).toFixed(1)},${y(Number(r.value_mgdl)).toFixed(1)}`);
  const bandTop = y(t.target_high), bandBottom = y(t.target_low);
  const gridY = [70, 140, 180, 250].filter((v) => v >= yMin && v <= yMax);
  const gridX = [0, 3, 6, 9, 12, 15, 18, 21, 24];

  return `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <rect x="${PL}" y="${bandTop}" width="${W - PL - PR}" height="${Math.max(0, bandBottom - bandTop)}" fill="#10b98122"/>
  ${gridY.map((v) => `<line x1="${PL}" y1="${y(v)}" x2="${W - PR}" y2="${y(v)}" stroke="#d1d5db" stroke-width="1" stroke-dasharray="3 3"/><text x="6" y="${y(v) + 4}" font-size="11" fill="#6b7280">${v}</text>`).join("")}
  ${gridX.map((h) => { const px = PL + (h / 24) * (W - PL - PR); return `<line x1="${px}" y1="${PT}" x2="${px}" y2="${H - PB}" stroke="#eef0f3" stroke-width="1"/><text x="${px - 10}" y="${H - 6}" font-size="11" fill="#6b7280">${String(h).padStart(2, "0")}:00</text>`; }).join("")}
  <polyline fill="none" stroke="#0d9488" stroke-width="2" points="${pts.join(" ")}"/>
  ${day.readings.filter((r) => Number(r.value_mgdl) < t.target_low || Number(r.value_mgdl) > t.target_high)
    .map((r) => `<circle cx="${x(new Date(r.recorded_at)).toFixed(1)}" cy="${y(Number(r.value_mgdl)).toFixed(1)}" r="2.5" fill="${Number(r.value_mgdl) < t.target_low ? "#ef4444" : "#f59e0b"}"/>`).join("")}
</svg>`;
}

function hourTable(day: DayBucket): string {
  const buckets = Array.from({ length: 12 }, () => [] as number[]);
  day.readings.forEach((r) => {
    const h = new Date(r.recorded_at).getHours();
    buckets[Math.floor(h / 2)].push(Number(r.value_mgdl));
  });
  const cells = buckets.map((b, i) => {
    const lbl = `${String(i * 2).padStart(2, "0")}–${String(i * 2 + 2).padStart(2, "0")}`;
    if (!b.length) return `<td><div class="hl">${lbl}</div><div class="hv">—</div></td>`;
    const avg = Math.round(b.reduce((a, c) => a + c, 0) / b.length);
    return `<td><div class="hl">${lbl}</div><div class="hv">${avg}</div><div class="hs">${Math.min(...b)}–${Math.max(...b)}</div></td>`;
  });
  return `<table class="hours"><tr>${cells.join("")}</tr></table>`;
}

export function exportGlucoseDayReport(
  readings: GReading[],
  t: GThresholds,
  personName: string,
) {
  const days = groupByDay(readings, t);
  if (!days.length) return false;
  const all = readings.map((r) => Number(r.value_mgdl));
  const overallAvg = Math.round(all.reduce((a, b) => a + b, 0) / all.length);
  const overallTir = Math.round(
    (all.filter((v) => v >= t.target_low && v <= t.target_high).length / all.length) * 100,
  );

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>CGM Day-wise Report — ${personName}</title>
<style>
  body{font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#111827;padding:24px;max-width:1000px;margin:0 auto}
  h1{font-size:22px;margin:0 0 4px} h2{font-size:16px;margin:0 0 6px}
  .muted{color:#6b7280;font-size:12px}
  .kpis{display:flex;gap:10px;flex-wrap:wrap;margin:12px 0 20px}
  .kpi{border:1px solid #e5e7eb;border-radius:8px;padding:8px 12px;min-width:110px}
  .kpi b{display:block;font-size:18px}
  .day{border:1px solid #e5e7eb;border-radius:10px;padding:14px;margin-bottom:16px;page-break-inside:avoid}
  .stats{display:flex;gap:14px;flex-wrap:wrap;font-size:12px;color:#374151;margin:6px 0 8px}
  .stats span b{color:#111827}
  table.hours{width:100%;border-collapse:collapse;margin-top:8px;font-size:11px;text-align:center}
  table.hours td{border:1px solid #e5e7eb;padding:4px}
  .hl{color:#6b7280} .hv{font-weight:700;font-size:13px} .hs{color:#9ca3af}
  table.notes{width:100%;border-collapse:collapse;font-size:11px;margin-top:8px}
  table.notes td,table.notes th{border-bottom:1px solid #eee;padding:4px 6px;text-align:left}
  @media print{body{padding:10px}.day{page-break-inside:avoid}}
</style></head><body>
<h1>CGM Day-wise Report</h1>
<div class="muted">${personName} · ${days.length} days · ${format(new Date(days[days.length - 1].key + "T00:00:00"), "d MMM yyyy")} – ${format(new Date(days[0].key + "T00:00:00"), "d MMM yyyy")} · generated ${format(new Date(), "PPP p")}</div>
<div class="kpis">
  <div class="kpi"><span class="muted">Readings</span><b>${all.length}</b></div>
  <div class="kpi"><span class="muted">Average</span><b>${overallAvg} mg/dL</b></div>
  <div class="kpi"><span class="muted">Time in range</span><b>${overallTir}%</b></div>
  <div class="kpi"><span class="muted">GMI (est. A1c)</span><b>${(3.31 + 0.02392 * overallAvg).toFixed(1)}%</b></div>
  <div class="kpi"><span class="muted">Target</span><b>${t.target_low}–${t.target_high}</b></div>
</div>
${days
  .map((d) => {
    const noted = d.readings.filter((r) => r.notes);
    return `<div class="day">
    <h2>${d.label}</h2>
    <div class="stats">
      <span>Avg <b>${d.avg}</b> mg/dL</span>
      <span>Range <b>${d.min}–${d.max}</b></span>
      <span>TIR <b>${d.tir}%</b></span>
      <span>Below <b>${d.lowPct}%</b></span>
      <span>Above <b>${d.highPct}%</b></span>
      <span>Variability (CV) <b>${d.cv}%</b></span>
      <span>GMI <b>${d.gmi}%</b></span>
      <span>Readings <b>${d.readings.length}</b></span>
    </div>
    ${daySvg(d, t)}
    ${hourTable(d)}
    ${noted.length ? `<table class="notes"><tr><th>Time</th><th>Value</th><th>Note</th></tr>${noted.map((r) => `<tr><td>${format(new Date(r.recorded_at), "HH:mm")}</td><td>${Number(r.value_mgdl)}</td><td>${(r.notes || "").replace(/</g, "&lt;")}</td></tr>`).join("")}</table>` : ""}
  </div>`;
  })
  .join("")}
<script>window.onload=()=>window.print()<\/script>
</body></html>`;

  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const win = window.open(url, "_blank");
  if (win) win.onafterprint = () => URL.revokeObjectURL(url);
  return true;
}

export function exportGlucoseCsv(readings: GReading[], t: GThresholds) {
  const days = groupByDay(readings, t);
  const lines: string[] = [];
  lines.push("CGM Day-wise Summary");
  lines.push("Date,Readings,Average mg/dL,Min,Max,TIR %,Below %,Above %,CV %,GMI %");
  days.forEach((d) =>
    lines.push([d.key, d.readings.length, d.avg, d.min, d.max, d.tir, d.lowPct, d.highPct, d.cv, d.gmi].join(",")),
  );
  lines.push("");
  lines.push("All readings");
  lines.push("Date,Time,Value mg/dL,Source,Note");
  days.forEach((d) =>
    d.readings.forEach((r) => {
      const dt = new Date(r.recorded_at);
      const note = (r.notes || "").replace(/"/g, '""');
      lines.push(
        `${format(dt, "yyyy-MM-dd")},${format(dt, "HH:mm")},${Number(r.value_mgdl)},${r.source},"${note}"`,
      );
    }),
  );
  const blob = new Blob([lines.join("\n")], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `cgm-daywise-${format(new Date(), "yyyy-MM-dd")}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

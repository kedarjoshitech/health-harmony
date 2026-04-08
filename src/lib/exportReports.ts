import { format } from "date-fns";

interface DaySummary {
  date: string;
  label: string;
  habitsCompleted: number;
  habitsTotal: number;
  suppsTaken: number;
  suppsTotal: number;
}

interface MetricPoint {
  date: string;
  label: string;
  value: number;
}

function escapeCsv(val: string | number): string {
  const s = String(val);
  return s.includes(",") || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s;
}

export function exportCsv(
  dailyData: DaySummary[],
  metricSeries: Record<string, MetricPoint[]>,
  period: string
) {
  const lines: string[] = [];

  lines.push(`Health Report - ${period === "week" ? "Last 7 Days" : "Last 30 Days"}`);
  lines.push(`Generated: ${format(new Date(), "PPP p")}`);
  lines.push("");

  // Daily summary
  lines.push("Date,Habits Completed,Habits Total,Habit Rate %,Supps Taken,Supps Total,Supp Rate %");
  dailyData.forEach((d) => {
    const habitRate = d.habitsTotal > 0 ? Math.round((d.habitsCompleted / d.habitsTotal) * 100) : 0;
    const suppRate = d.suppsTotal > 0 ? Math.round((d.suppsTaken / d.suppsTotal) * 100) : 0;
    lines.push(
      [d.date, d.habitsCompleted, d.habitsTotal, habitRate, d.suppsTaken, d.suppsTotal, suppRate]
        .map(escapeCsv)
        .join(",")
    );
  });

  // Health metrics
  if (Object.keys(metricSeries).length > 0) {
    lines.push("");
    lines.push("Health Metrics");
    Object.entries(metricSeries).forEach(([type, data]) => {
      lines.push("");
      lines.push(`Metric: ${type}`);
      lines.push("Date,Value");
      data.forEach((p) => lines.push(`${p.date},${p.value}`));
    });
  }

  downloadFile(lines.join("\n"), `health-report-${period}.csv`, "text/csv");
}

export function exportPdf(
  dailyData: DaySummary[],
  metricSeries: Record<string, MetricPoint[]>,
  period: string,
  avgHabitRate: number,
  avgSuppRate: number,
  perfectDays: number
) {
  // Build a printable HTML document and trigger print-to-PDF
  const title = `Health Report — ${period === "week" ? "Last 7 Days" : "Last 30 Days"}`;
  const generated = format(new Date(), "PPP p");

  const tableRows = dailyData
    .map((d) => {
      const hr = d.habitsTotal > 0 ? Math.round((d.habitsCompleted / d.habitsTotal) * 100) : 0;
      const sr = d.suppsTotal > 0 ? Math.round((d.suppsTaken / d.suppsTotal) * 100) : 0;
      return `<tr><td>${d.date}</td><td>${d.habitsCompleted}/${d.habitsTotal}</td><td>${hr}%</td><td>${d.suppsTaken}/${d.suppsTotal}</td><td>${sr}%</td></tr>`;
    })
    .join("");

  const metricTables = Object.entries(metricSeries)
    .map(
      ([type, data]) => `
      <h3 style="margin-top:20px">${type}</h3>
      <table><tr><th>Date</th><th>Value</th></tr>
      ${data.map((p) => `<tr><td>${p.label}</td><td>${p.value}</td></tr>`).join("")}
      </table>`
    )
    .join("");

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title}</title>
  <style>
    body{font-family:Arial,sans-serif;padding:32px;color:#1a1a1a;max-width:800px;margin:auto}
    h1{font-size:22px;margin-bottom:4px}
    h2{font-size:16px;margin-top:24px;border-bottom:1px solid #ddd;padding-bottom:4px}
    h3{font-size:14px}
    p.meta{font-size:12px;color:#666;margin-top:0}
    table{border-collapse:collapse;width:100%;font-size:13px;margin-top:8px}
    th,td{border:1px solid #ddd;padding:6px 10px;text-align:left}
    th{background:#f5f5f5;font-weight:600}
    .summary{display:flex;gap:24px;margin:16px 0}
    .stat{background:#f9f9f9;border-radius:8px;padding:12px 18px}
    .stat .val{font-size:22px;font-weight:700}
    .stat .lbl{font-size:11px;color:#666}
    @media print{body{padding:16px}}
  </style></head><body>
  <h1>${title}</h1>
  <p class="meta">Generated ${generated}</p>
  <div class="summary">
    <div class="stat"><div class="val">${avgHabitRate}%</div><div class="lbl">Avg Habit Rate</div></div>
    <div class="stat"><div class="val">${avgSuppRate}%</div><div class="lbl">Avg Supp Rate</div></div>
    <div class="stat"><div class="val">${perfectDays}</div><div class="lbl">Perfect Days</div></div>
  </div>
  <h2>Daily Breakdown</h2>
  <table><tr><th>Date</th><th>Habits</th><th>Rate</th><th>Supplements</th><th>Rate</th></tr>${tableRows}</table>
  ${metricTables ? `<h2>Health Metrics</h2>${metricTables}` : ""}
  <script>window.onload=()=>window.print()</script>
  </body></html>`;

  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const win = window.open(url, "_blank");
  if (win) {
    win.onafterprint = () => URL.revokeObjectURL(url);
  }
}

function downloadFile(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

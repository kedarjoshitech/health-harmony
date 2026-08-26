import { useMemo, useState } from "react";
import { format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine,
  ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis,
} from "recharts";

export interface WindowReading {
  value_mgdl: number;
  recorded_at: string;
}

interface Props {
  readings: WindowReading[];
  targetLow: number;
  targetHigh: number;
}

// Each window is [startHour, endHour) in local time; wrap-around allowed.
const DAY_WINDOWS = [
  { key: "night", label: "Overnight sleep", emoji: "🌙", start: 0, end: 6, hint: "00:00–06:00" },
  { key: "dawn", label: "Before wake-up", emoji: "🌅", start: 6, end: 9, hint: "06:00–09:00" },
  { key: "morning", label: "After wake, before lunch", emoji: "☀️", start: 9, end: 13, hint: "09:00–13:00" },
  { key: "postlunch", label: "After lunch (0–3 h)", emoji: "🍛", start: 13, end: 16, hint: "13:00–16:00" },
  { key: "afternoon", label: "Lunch +3 h to evening", emoji: "🕓", start: 16, end: 18, hint: "16:00–18:00" },
  { key: "evening", label: "Evening snack window", emoji: "🫖", start: 18, end: 20, hint: "18:00–20:00" },
  { key: "predinner", label: "Before dinner", emoji: "🍽️", start: 20, end: 21, hint: "20:00–21:00" },
  { key: "postdinner", label: "After dinner (0–3 h)", emoji: "🌆", start: 21, end: 24, hint: "21:00–00:00" },
];

const inWindow = (hour: number, start: number, end: number) =>
  start <= end ? hour >= start && hour < end : hour >= start || hour < end;

const summarise = (values: number[], low: number, high: number) => {
  if (!values.length) return null;
  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  const sd = Math.sqrt(values.reduce((a, b) => a + (b - avg) ** 2, 0) / values.length);
  const inR = values.filter((v) => v >= low && v <= high).length;
  return {
    n: values.length,
    avg: Math.round(avg),
    min: Math.round(Math.min(...values)),
    max: Math.round(Math.max(...values)),
    cv: Math.round((sd / avg) * 100),
    tir: Math.round((inR / values.length) * 100),
    lowPct: Math.round((values.filter((v) => v < low).length / values.length) * 100),
    highPct: Math.round((values.filter((v) => v > high).length / values.length) * 100),
  };
};

const statusOf = (avg: number, low: number, high: number) =>
  avg < low ? { text: "Runs low", cls: "text-destructive" }
    : avg > high ? { text: "Runs high", cls: "text-amber-500" }
      : { text: "Stable", cls: "text-emerald-500" };

const GlucoseWindows = ({ readings, targetLow, targetHigh }: Props) => {
  const [fromHour, setFromHour] = useState(17);
  const [toHour, setToHour] = useState(19);

  const prepared = useMemo(
    () => readings.map((r) => {
      const d = new Date(r.recorded_at);
      return { v: Number(r.value_mgdl), hour: d.getHours(), day: format(d, "yyyy-MM-dd"), at: d };
    }),
    [readings],
  );

  const windowStats = useMemo(
    () => DAY_WINDOWS.map((w) => ({
      ...w,
      stats: summarise(prepared.filter((p) => inWindow(p.hour, w.start, w.end)).map((p) => p.v), targetLow, targetHigh),
    })),
    [prepared, targetLow, targetHigh],
  );

  const windowChart = useMemo(
    () => windowStats.filter((w) => w.stats).map((w) => ({ name: w.hint, label: w.label, avg: w.stats!.avg })),
    [windowStats],
  );

  const custom = useMemo(() => {
    const points = prepared.filter((p) => inWindow(p.hour, fromHour, toHour));
    const byDay = new Map<string, number[]>();
    points.forEach((p) => {
      const list = byDay.get(p.day) ?? [];
      list.push(p.v);
      byDay.set(p.day, list);
    });
    const daily = [...byDay.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([day, values]) => ({
        day: format(new Date(`${day}T00:00:00`), "dd MMM"),
        avg: Math.round(values.reduce((a, b) => a + b, 0) / values.length),
        min: Math.round(Math.min(...values)),
        max: Math.round(Math.max(...values)),
      }));
    return { summary: summarise(points.map((p) => p.v), targetLow, targetHigh), daily };
  }, [prepared, fromHour, toHour, targetLow, targetHigh]);

  const clampHour = (v: string, fallback: number) => {
    const n = parseInt(v, 10);
    return Number.isFinite(n) ? Math.min(24, Math.max(0, n)) : fallback;
  };

  return (
    <div className="space-y-4">
      {/* Custom time window */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Custom time window</CardTitle>
          <p className="text-sm text-muted-foreground">
            Pick any slot of the day (e.g. 17:00–19:00) to see how your sugar behaves there, day by day.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-2">
              <Label>From (hour)</Label>
              <Input type="number" min={0} max={24} className="w-24" value={fromHour}
                onChange={(e) => setFromHour(clampHour(e.target.value, fromHour))} />
            </div>
            <div className="space-y-2">
              <Label>To (hour)</Label>
              <Input type="number" min={0} max={24} className="w-24" value={toHour}
                onChange={(e) => setToHour(clampHour(e.target.value, toHour))} />
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                { l: "Evening 5–7 pm", f: 17, t: 19 },
                { l: "Post-lunch", f: 13, t: 16 },
                { l: "Post-dinner", f: 21, t: 24 },
                { l: "Night", f: 0, t: 6 },
              ].map((p) => (
                <Button key={p.l} size="sm" variant="outline" onClick={() => { setFromHour(p.f); setToHour(p.t); }}>
                  {p.l}
                </Button>
              ))}
            </div>
          </div>

          {custom.summary ? (
            <>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                {[
                  { l: "Average", v: `${custom.summary.avg} mg/dL` },
                  { l: "Range", v: `${custom.summary.min}–${custom.summary.max}` },
                  { l: "Time in range", v: `${custom.summary.tir}%` },
                  { l: "Variability (CV)", v: `${custom.summary.cv}%` },
                  { l: "Readings", v: `${custom.summary.n}` },
                ].map((s) => (
                  <div key={s.l} className="rounded-lg border bg-muted/30 p-3">
                    <p className="text-xs text-muted-foreground">{s.l}</p>
                    <p className="text-lg font-semibold tabular-nums">{s.v}</p>
                  </div>
                ))}
              </div>

              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={custom.daily}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="day" tick={{ fontSize: 11 }} minTickGap={20} />
                    <YAxis domain={[40, "dataMax + 20"]} tick={{ fontSize: 11 }} />
                    <ReferenceArea y1={targetLow} y2={targetHigh} fill="#10b981" fillOpacity={0.12} />
                    <RTooltip formatter={(v: number, n: string) => [`${v} mg/dL`, n]} />
                    <Line type="monotone" dataKey="max" stroke="hsl(var(--destructive))" dot={false} strokeWidth={1} strokeDasharray="4 3" />
                    <Line type="monotone" dataKey="avg" stroke="hsl(var(--primary))" dot={{ r: 2 }} strokeWidth={2} />
                    <Line type="monotone" dataKey="min" stroke="hsl(var(--muted-foreground))" dot={false} strokeWidth={1} strokeDasharray="4 3" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </>
          ) : (
            <p className="text-muted-foreground text-sm">No readings in this window for the selected period.</p>
          )}
        </CardContent>
      </Card>

      {/* Meal-anchored windows */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Day segments (wake → lunch → evening → dinner → night)</CardTitle>
          <p className="text-sm text-muted-foreground">Average glucose in each part of your day across the selected period.</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="h-72">
            {windowChart.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={windowChart}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-20} textAnchor="end" height={50} />
                  <YAxis domain={[40, "dataMax + 20"]} tick={{ fontSize: 11 }} />
                  <ReferenceArea y1={targetLow} y2={targetHigh} fill="#10b981" fillOpacity={0.12} />
                  <ReferenceLine y={targetHigh} stroke="hsl(var(--muted-foreground))" strokeDasharray="3 3" />
                  <RTooltip formatter={(v: number, _n, p) => [`${v} mg/dL`, (p?.payload as { label?: string })?.label ?? "Average"]} />
                  <Bar dataKey="avg" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-muted-foreground text-sm">No readings yet.</p>
            )}
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {windowStats.map((w) => {
              const s = w.stats;
              const status = s ? statusOf(s.avg, targetLow, targetHigh) : null;
              return (
                <div key={w.key} className="rounded-lg border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium text-sm">
                      <span className="mr-1">{w.emoji}</span>{w.label}
                    </p>
                    <Badge variant="secondary" className="shrink-0">{w.hint}</Badge>
                  </div>
                  {s ? (
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                      <span className="text-foreground font-semibold tabular-nums">{s.avg} mg/dL</span>
                      <span className={status?.cls}>{status?.text}</span>
                      <span>{s.min}–{s.max}</span>
                      <span>TIR {s.tir}%</span>
                      {s.lowPct > 0 && <span className="text-destructive">Low {s.lowPct}%</span>}
                      {s.highPct > 0 && <span className="text-amber-500">High {s.highPct}%</span>}
                      <span>{s.n} readings</span>
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-muted-foreground">No readings in this segment.</p>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default GlucoseWindows;

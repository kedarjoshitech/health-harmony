import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { format, subDays } from "date-fns";
import { Droplet, RefreshCw, TrendingUp, TrendingDown, Minus, ArrowUpRight, ArrowDownRight, AlertTriangle, Clock3 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import GlucoseWindows from "@/components/glucose/GlucoseWindows";
import GlucoseDaily from "@/components/glucose/GlucoseDaily";


import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, ReferenceArea, ResponsiveContainer,
  Tooltip as RTooltip, XAxis, YAxis,
} from "recharts";

interface Reading {
  id: string;
  value_mgdl: number;
  recorded_at: string;
  trend: string | null;
  source: string;
  notes: string | null;
}

interface Settings {
  low_threshold: number;
  high_threshold: number;
  target_low: number;
  target_high: number;
  alerts_enabled: boolean;
  libre_enabled: boolean;
  last_sync_at: string | null;
}

interface FoodLog {
  id: string;
  consumed_at: string;
  food_name: string;
  carbs_g: number | null;
}

const DEFAULTS: Settings = {
  low_threshold: 70,
  high_threshold: 180,
  target_low: 70,
  target_high: 180,
  alerts_enabled: true,
  libre_enabled: false,
  last_sync_at: null,
};

const RANGES = [
  { value: 1, label: "Today" },
  { value: 7, label: "7 days" },
  { value: 14, label: "14 days" },
  { value: 30, label: "30 days" },
  { value: 90, label: "90 days" },
];

const TrendIcon = ({ trend }: { trend: string | null }) => {
  switch (trend) {
    case "rising_fast": return <TrendingUp className="w-6 h-6" />;
    case "rising": return <ArrowUpRight className="w-6 h-6" />;
    case "falling": return <ArrowDownRight className="w-6 h-6" />;
    case "falling_fast": return <TrendingDown className="w-6 h-6" />;
    default: return <Minus className="w-6 h-6" />;
  }
};

const Glucose = () => {
  const { user } = useAuth();
  const [readings, setReadings] = useState<Reading[]>([]);
  const [foodLogs, setFoodLogs] = useState<FoodLog[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [days, setDays] = useState(7);
  const [note, setNote] = useState("");
  const [manualValue, setManualValue] = useState("");

  const load = async () => {
    if (!user) return;
    const since = subDays(new Date(), 90).toISOString();
    const [r, s, f] = await Promise.all([
      supabase.from("glucose_readings").select("*").eq("user_id", user.id)
        .gte("recorded_at", since).order("recorded_at", { ascending: false }).limit(30000),
      supabase.from("glucose_settings").select("*").eq("user_id", user.id).maybeSingle(),
      supabase.from("food_logs").select("id,consumed_at,food_name,carbs_g").eq("user_id", user.id)
        .gte("consumed_at", since).order("consumed_at", { ascending: false }),
    ]);
    if (r.error) toast.error("Failed to load glucose readings");
    setReadings((r.data as Reading[]) || []);
    setFoodLogs((f.data as FoodLog[]) || []);
    if (s.data) setSettings({ ...DEFAULTS, ...(s.data as unknown as Settings) });
    setLoading(false);
  };

  useEffect(() => { load(); }, [user]);

  const saveSettings = async (patch: Partial<Settings>) => {
    if (!user) return;
    const next = { ...settings, ...patch };
    setSettings(next);
    const { error } = await supabase.from("glucose_settings").upsert(
      {
        user_id: user.id,
        low_threshold: next.low_threshold,
        high_threshold: next.high_threshold,
        target_low: next.target_low,
        target_high: next.target_high,
        alerts_enabled: next.alerts_enabled,
        libre_enabled: next.libre_enabled,
      },
      { onConflict: "user_id" },
    );
    if (error) toast.error("Could not save settings");
  };

  const syncNow = async () => {
    setSyncing(true);
    const { data, error } = await supabase.functions.invoke("libre-sync");
    setSyncing(false);
    if (error) {
      toast.error("Sync failed — check the LibreLinkUp share is active");
      return;
    }
    toast.success(`Synced ${(data as { synced?: number })?.synced ?? 0} readings`);
    load();
  };

  const addManual = async () => {
    if (!user || !manualValue) return;
    const { error } = await supabase.from("glucose_readings").insert({
      user_id: user.id,
      value_mgdl: parseFloat(manualValue),
      recorded_at: new Date().toISOString(),
      source: "manual",
      notes: note || null,
    });
    if (error) { toast.error("Could not save reading"); return; }
    setManualValue(""); setNote("");
    toast.success("Reading saved");
    load();
  };

  const saveNote = async (id: string, value: string) => {
    const { error } = await supabase.from("glucose_readings").update({ notes: value || null }).eq("id", id);
    if (error) toast.error("Could not save note");
    else setReadings((prev) => prev.map((r) => (r.id === id ? { ...r, notes: value || null } : r)));
  };

  const inRange = useMemo(() => {
    const cutoff = subDays(new Date(), days).getTime();
    return readings.filter((r) => new Date(r.recorded_at).getTime() >= cutoff);
  }, [readings, days]);

  const stats = useMemo(() => {
    if (inRange.length === 0) return null;
    const values = inRange.map((r) => Number(r.value_mgdl));
    const low = values.filter((v) => v < settings.target_low).length;
    const high = values.filter((v) => v > settings.target_high).length;
    const tir = values.length - low - high;
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    const sd = Math.sqrt(values.reduce((a, b) => a + (b - avg) ** 2, 0) / values.length);
    return {
      count: values.length,
      avg: Math.round(avg),
      gmi: (3.31 + 0.02392 * avg).toFixed(1),
      cv: Math.round((sd / avg) * 100),
      tirPct: Math.round((tir / values.length) * 100),
      lowPct: Math.round((low / values.length) * 100),
      highPct: Math.round((high / values.length) * 100),
      min: Math.min(...values),
      max: Math.max(...values),
    };
  }, [inRange, settings]);

  const chartData = useMemo(
    () => [...inRange].reverse().map((r) => ({
      t: new Date(r.recorded_at).getTime(),
      value: Number(r.value_mgdl),
      label: format(new Date(r.recorded_at), days <= 1 ? "HH:mm" : "dd MMM HH:mm"),
    })),
    [inRange, days],
  );

  // Average by hour of day — the "daily pattern"
  const hourly = useMemo(() => {
    const buckets = Array.from({ length: 24 }, () => [] as number[]);
    inRange.forEach((r) => buckets[new Date(r.recorded_at).getHours()].push(Number(r.value_mgdl)));
    return buckets.map((b, h) => ({
      hour: `${String(h).padStart(2, "0")}:00`,
      avg: b.length ? Math.round(b.reduce((a, c) => a + c, 0) / b.length) : null,
    }));
  }, [inRange]);

  const glucoseAnalysis = useMemo(() => {
    if (inRange.length < 2) return null;
    const chronological = [...inRange].reverse();
    const spikes: { start: Reading; peak: Reading; rise: number; minutes: number }[] = [];
    for (let i = 0; i < chronological.length; i++) {
      const start = chronological[i];
      let peak = start;
      for (let j = i + 1; j < chronological.length; j++) {
        const minutes = (new Date(chronological[j].recorded_at).getTime() - new Date(start.recorded_at).getTime()) / 60000;
        if (minutes > 120) break;
        if (Number(chronological[j].value_mgdl) > Number(peak.value_mgdl)) peak = chronological[j];
      }
      const rise = Number(peak.value_mgdl) - Number(start.value_mgdl);
      const minutes = Math.round((new Date(peak.recorded_at).getTime() - new Date(start.recorded_at).getTime()) / 60000);
      if (rise >= 30 && minutes >= 10) {
        const previous = spikes.at(-1);
        if (!previous || new Date(start.recorded_at).getTime() - new Date(previous.start.recorded_at).getTime() > 120 * 60000) {
          spikes.push({ start, peak, rise: Math.round(rise), minutes });
        }
      }
    }
    const readingsByDay = new Map<string, number>();
    chronological.forEach((r) => {
      const key = format(new Date(r.recorded_at), "yyyy-MM-dd");
      readingsByDay.set(key, (readingsByDay.get(key) || 0) + 1);
    });
    const firstAt = new Date(chronological[0].recorded_at);
    const lastAt = new Date(chronological[chronological.length - 1].recorded_at);
    const coverageHours = Math.max(1, Math.round((lastAt.getTime() - firstAt.getTime()) / 3600000));
    const highestHours = hourly.filter((h) => h.avg !== null).sort((a, b) => Number(b.avg) - Number(a.avg)).slice(0, 3);
    const cutoff = subDays(new Date(), days).getTime();
    const mealResponses = foodLogs
      .filter((meal) => new Date(meal.consumed_at).getTime() >= cutoff)
      .map((meal) => {
        const mealAt = new Date(meal.consumed_at).getTime();
        const baselineCandidates = chronological.filter((r) => {
          const at = new Date(r.recorded_at).getTime();
          return at >= mealAt - 30 * 60000 && at <= mealAt + 15 * 60000;
        });
        const after = chronological.filter((r) => {
          const at = new Date(r.recorded_at).getTime();
          return at > mealAt + 15 * 60000 && at <= mealAt + 120 * 60000;
        });
        if (!baselineCandidates.length || !after.length) return null;
        const baseline = baselineCandidates.reduce((best, r) =>
          Math.abs(new Date(r.recorded_at).getTime() - mealAt) < Math.abs(new Date(best.recorded_at).getTime() - mealAt) ? r : best,
        );
        const peak = after.reduce((best, r) => Number(r.value_mgdl) > Number(best.value_mgdl) ? r : best);
        return { meal, baseline, peak, rise: Math.round(Number(peak.value_mgdl) - Number(baseline.value_mgdl)) };
      })
      .filter((result): result is NonNullable<typeof result> => result !== null)
      .sort((a, b) => b.rise - a.rise);
    return { spikes: spikes.slice(-8).reverse(), readingsByDay, firstAt, lastAt, coverageHours, highestHours, mealResponses };
  }, [inRange, hourly, foodLogs, days]);

  const latest = readings[0];
  const latestAgeMin = latest ? Math.round((Date.now() - new Date(latest.recorded_at).getTime()) / 60000) : null;
  const latestStatus = latest
    ? Number(latest.value_mgdl) < settings.low_threshold
      ? { text: "Low", cls: "text-destructive" }
      : Number(latest.value_mgdl) > settings.high_threshold
        ? { text: "High", cls: "text-amber-500" }
        : { text: "In range", cls: "text-emerald-500" }
    : null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground">Glucose (CGM)</h1>
          <p className="text-muted-foreground mt-1">FreeStyle Libre readings, time in range & patterns</p>
        </div>
        <Button onClick={syncNow} disabled={syncing} className="gap-2">
          <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} /> Sync now
        </Button>
      </div>

      {/* Latest reading */}
      <Card className="bg-gradient-to-r from-primary/10 to-accent/10 border-primary/20">
        <CardContent className="py-5">
          {latest ? (
            <div className="flex items-center gap-5 flex-wrap">
              <div className={`flex items-center gap-3 ${latestStatus?.cls}`}>
                <span className="text-5xl font-bold tabular-nums">{Number(latest.value_mgdl)}</span>
                <div className="space-y-1">
                  <TrendIcon trend={latest.trend} />
                  <p className="text-xs text-muted-foreground">mg/dL</p>
                </div>
              </div>
              <div>
                <Badge variant="secondary">{latestStatus?.text}</Badge>
                <p className="text-sm text-muted-foreground mt-1">
                  {latestAgeMin !== null && latestAgeMin < 90
                    ? `${latestAgeMin} min ago`
                    : format(new Date(latest.recorded_at), "dd MMM, HH:mm")}
                  {" · "}{latest.source}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-muted-foreground">
              No readings yet. Turn on Libre sync below, then tap “Sync now”.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Range selector */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground mr-1">Period:</span>
        {RANGES.map((r) => (
          <Button key={r.value} size="sm" variant={days === r.value ? "default" : "outline"} onClick={() => setDays(r.value)}>
            {r.label}
          </Button>
        ))}
      </div>

      {/* Time in range */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card><CardContent className="py-4">
            <p className="text-sm text-muted-foreground">Time in range</p>
            <p className="text-3xl font-bold text-emerald-500">{stats.tirPct}%</p>
            <div className="flex h-2 rounded-full overflow-hidden mt-2">
              <div className="bg-destructive" style={{ width: `${stats.lowPct}%` }} />
              <div className="bg-emerald-500" style={{ width: `${stats.tirPct}%` }} />
              <div className="bg-amber-500" style={{ width: `${stats.highPct}%` }} />
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Low {stats.lowPct}% · High {stats.highPct}%
            </p>
          </CardContent></Card>
          <Card><CardContent className="py-4">
            <p className="text-sm text-muted-foreground">Average</p>
            <p className="text-3xl font-bold">{stats.avg}<span className="text-base font-normal text-muted-foreground"> mg/dL</span></p>
            <p className="text-xs text-muted-foreground mt-1">Range {stats.min}–{stats.max}</p>
          </CardContent></Card>
          <Card><CardContent className="py-4">
            <p className="text-sm text-muted-foreground">Est. HbA1c (GMI)</p>
            <p className="text-3xl font-bold">{stats.gmi}%</p>
          </CardContent></Card>
          <Card><CardContent className="py-4">
            <p className="text-sm text-muted-foreground">Variability (CV)</p>
            <p className="text-3xl font-bold">{stats.cv}%</p>
            <p className="text-xs text-muted-foreground mt-1">{stats.count} readings</p>
          </CardContent></Card>
        </div>
      )}

      {glucoseAnalysis && (
        <div className="space-y-3">
          <div className="rounded-md border border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
            Analysis uses {stats?.count ?? 0} readings from {format(glucoseAnalysis.firstAt, "dd MMM, HH:mm")} to {format(glucoseAnalysis.lastAt, "dd MMM, HH:mm")} ({glucoseAnalysis.coverageHours} hours across {glucoseAnalysis.readingsByDay.size} calendar day{glucoseAnalysis.readingsByDay.size === 1 ? "" : "s"}).
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="text-base flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-amber-500" />Detected rises</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {glucoseAnalysis.spikes.length ? glucoseAnalysis.spikes.map((spike) => (
                  <div key={spike.start.id} className="border-b border-border pb-2 last:border-0">
                    <p className="text-sm font-medium">+{spike.rise} mg/dL in {spike.minutes} min · peak {spike.peak.value_mgdl}</p>
                    <p className="text-xs text-muted-foreground">{format(new Date(spike.start.recorded_at), "dd MMM, HH:mm")}–{format(new Date(spike.peak.recorded_at), "HH:mm")}</p>
                  </div>
                )) : <p className="text-sm text-muted-foreground">No rise of at least 30 mg/dL within two hours was detected in this period.</p>}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base flex items-center gap-2"><Clock3 className="h-4 w-4 text-primary" />Pattern summary</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm text-muted-foreground">
                <p>Your highest average hours are {glucoseAnalysis.highestHours.map((h) => `${h.hour} (${h.avg} mg/dL)`).join(", ") || "not available yet"}.</p>
                <p>Use meal notes to mark food, sleep, stress and activity; then compare them with detected rises. A short walk after meals and pairing carbohydrates with protein/fibre are general habits to discuss with your clinician.</p>
                <p className="text-xs">This is pattern detection, not diagnosis or insulin-dose advice. Keep Libre alarms enabled and discuss repeated highs/lows with your diabetes clinician.</p>
              </CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader><CardTitle className="text-base">Logged meals and two-hour response</CardTitle></CardHeader>
            <CardContent>
              {glucoseAnalysis.mealResponses.length ? (
                <div className="grid gap-3 md:grid-cols-2">
                  {glucoseAnalysis.mealResponses.slice(0, 8).map(({ meal, baseline, peak, rise }) => (
                    <div key={meal.id} className="rounded-md border border-border p-3">
                      <p className="text-sm font-medium">{meal.food_name}</p>
                      <p className="text-xs text-muted-foreground">{format(new Date(meal.consumed_at), "dd MMM, HH:mm")} · {meal.carbs_g ?? "—"} g logged carbs</p>
                      <p className="mt-1 text-sm">{baseline.value_mgdl} → {peak.value_mgdl} mg/dL <span className={rise >= 30 ? "text-amber-500" : "text-muted-foreground"}>({rise >= 0 ? "+" : ""}{rise})</span></p>
                    </div>
                  ))}
                </div>
              ) : <p className="text-sm text-muted-foreground">No logged meals have enough nearby sensor readings for comparison in this period.</p>}
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs defaultValue="trace">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="trace">📈 Trace</TabsTrigger>
          <TabsTrigger value="pattern">🕐 Daily pattern</TabsTrigger>
          <TabsTrigger value="windows">⏱️ Time windows</TabsTrigger>
          <TabsTrigger value="daywise">📅 Day-wise</TabsTrigger>

          <TabsTrigger value="log">📋 Log & notes</TabsTrigger>
          <TabsTrigger value="settings">⚙️ Settings</TabsTrigger>
        </TabsList>


        <TabsContent value="trace" className="mt-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Glucose trace</CardTitle></CardHeader>
            <CardContent className="h-80">
              {loading ? (
                <p className="text-muted-foreground">Loading...</p>
              ) : chartData.length === 0 ? (
                <p className="text-muted-foreground">No readings in this period.</p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} minTickGap={40} />
                    <YAxis domain={[40, "dataMax + 20"]} tick={{ fontSize: 11 }} />
                    <ReferenceArea y1={settings.target_low} y2={settings.target_high} fill="#10b981" fillOpacity={0.12} />
                    <RTooltip formatter={(v: number) => [`${v} mg/dL`, "Glucose"]} />
                    <Area type="monotone" dataKey="value" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.15} dot={false} strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pattern" className="mt-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Average by hour of day</CardTitle></CardHeader>
            <CardContent className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hourly}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="hour" tick={{ fontSize: 10 }} interval={1} />
                  <YAxis domain={[40, "dataMax + 20"]} tick={{ fontSize: 11 }} />
                  <ReferenceArea y1={settings.target_low} y2={settings.target_high} fill="#10b981" fillOpacity={0.12} />
                  <RTooltip formatter={(v: number) => [`${v} mg/dL`, "Average"]} />
                  <Bar dataKey="avg" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="windows" className="mt-4">
          <GlucoseWindows
            readings={inRange}
            targetLow={settings.target_low}
            targetHigh={settings.target_high}
          />
        </TabsContent>

        <TabsContent value="daywise" className="mt-4">
          <GlucoseDaily
            readings={readings}
            targetLow={settings.target_low}
            targetHigh={settings.target_high}
            personName={user?.email ?? "Me"}
          />
        </TabsContent>



        <TabsContent value="log" className="mt-4 space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Add a manual reading / note</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-3 items-end">
              <div className="space-y-2">
                <Label>Glucose (mg/dL)</Label>
                <Input type="number" className="w-36" value={manualValue} onChange={(e) => setManualValue(e.target.value)} placeholder="e.g. 124" />
              </div>
              <div className="space-y-2 flex-1 min-w-[200px]">
                <Label>Note</Label>
                <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="After lunch, walked 20 min…" />
              </div>
              <Button onClick={addManual} disabled={!manualValue}>Save</Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Recent readings</CardTitle></CardHeader>
            <CardContent className="space-y-2 max-h-[420px] overflow-y-auto">
              {inRange.slice(0, 200).map((r) => (
                <div key={r.id} className="flex items-center gap-3 py-2 border-b border-border last:border-0">
                  <Droplet className="w-4 h-4 text-primary shrink-0" />
                  <span className="font-semibold tabular-nums w-14">{Number(r.value_mgdl)}</span>
                  <span className="text-xs text-muted-foreground w-32 shrink-0">
                    {format(new Date(r.recorded_at), "dd MMM HH:mm")}
                  </span>
                  <Input
                    defaultValue={r.notes ?? ""}
                    placeholder="Add note…"
                    className="h-8 text-sm"
                    onBlur={(e) => { if (e.target.value !== (r.notes ?? "")) saveNote(r.id, e.target.value); }}
                  />
                </div>
              ))}
              {inRange.length === 0 && <p className="text-muted-foreground">Nothing logged in this period.</p>}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settings" className="mt-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Libre sync & alerts</CardTitle></CardHeader>
            <CardContent className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Automatic LibreLinkUp sync</p>
                  <p className="text-sm text-muted-foreground">Pulls new readings 3 times a day (6 AM, 2 PM, 10 PM)</p>
                </div>
                <Switch checked={settings.libre_enabled} onCheckedChange={(v) => saveSettings({ libre_enabled: v })} />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Low / high glucose alerts</p>
                  <p className="text-sm text-muted-foreground">Checked only when a sync runs (3 times a day)</p>
                </div>
                <Switch checked={settings.alerts_enabled} onCheckedChange={(v) => saveSettings({ alerts_enabled: v })} />
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {([
                  ["low_threshold", "Low alert"],
                  ["high_threshold", "High alert"],
                  ["target_low", "Target low"],
                  ["target_high", "Target high"],
                ] as const).map(([key, label]) => (
                  <div key={key} className="space-y-2">
                    <Label>{label} (mg/dL)</Label>
                    <Input
                      type="number"
                      value={settings[key]}
                      onChange={(e) => setSettings({ ...settings, [key]: Number(e.target.value) })}
                      onBlur={(e) => saveSettings({ [key]: Number(e.target.value) } as Partial<Settings>)}
                    />
                  </div>
                ))}
              </div>
              {settings.last_sync_at && (
                <p className="text-xs text-muted-foreground">
                  Last sync: {format(new Date(settings.last_sync_at), "dd MMM yyyy, HH:mm")}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                Keep the alarms in the FreeStyle Libre app switched on — those are instant and safety-critical.
                Alerts here are based on data pulled every 5 minutes.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Glucose;

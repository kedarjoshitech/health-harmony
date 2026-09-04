import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { endOfDay, format, isSameDay, startOfDay, subDays } from "date-fns";
import { CalendarDays, HeartPulse, Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import MetricFormDialog, { METRIC_TYPES, ALL_METRIC_TYPES } from "@/components/health/MetricFormDialog";
import MetricChart from "@/components/health/MetricChart";
import { motion, AnimatePresence } from "framer-motion";

interface HealthMetric {
  id: string;
  metric_type: string;
  value: number;
  unit: string;
  notes: string | null;
  recorded_at: string;
  source: string | null;
}

const CHART_CONFIGS: Record<string, { color: string; normalRange?: { min: number; max: number } }> = {
  weight: { color: "hsl(var(--primary))" },
  blood_sugar_fasting: { color: "#f59e0b", normalRange: { min: 70, max: 100 } },
  blood_sugar_pp: { color: "#ef4444", normalRange: { min: 70, max: 140 } },
  blood_pressure_systolic: { color: "#ec4899", normalRange: { min: 90, max: 120 } },
  blood_pressure_diastolic: { color: "#8b5cf6", normalRange: { min: 60, max: 80 } },
  mood: { color: "#10b981" },
  energy: { color: "#f97316" },
  stress: { color: "#ef4444" },
  sleep_hours: { color: "#6366f1", normalRange: { min: 7, max: 9 } },
  water_intake: { color: "#06b6d4", normalRange: { min: 2.5, max: 4 } },
  steps: { color: "#0ea5e9" },
  distance: { color: "#14b8a6" },
  active_zone_minutes: { color: "#f97316" },
  resting_heart_rate: { color: "#e11d48", normalRange: { min: 50, max: 75 } },
  hrv: { color: "#8b5cf6" },
  spo2: { color: "#0891b2", normalRange: { min: 95, max: 100 } },
  respiratory_rate: { color: "#64748b", normalRange: { min: 12, max: 20 } },
  deep_sleep: { color: "#4338ca" },
  rem_sleep: { color: "#7c3aed" },
  calories_burned: { color: "#ea580c" },
  exercise_minutes: { color: "#22c55e" },
  workout_sessions: { color: "#a855f7" },
  skin_temperature: { color: "#f43f5e" },
};


const RANGES = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "90", label: "3 months" },
  { value: "365", label: "1 year" },
  { value: "all", label: "All" },
  { value: "custom", label: "Custom" },
];


const HealthMetrics = () => {
  const { user } = useAuth();
  const [metrics, setMetrics] = useState<HealthMetric[]>([]);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState("30");
  const [customFrom, setCustomFrom] = useState(format(new Date(), "yyyy-MM-dd"));
  const [customTo, setCustomTo] = useState(format(new Date(), "yyyy-MM-dd"));

  const fetchMetrics = async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from("health_metrics")
      .select("*")
      .eq("user_id", user.id)
      .order("recorded_at", { ascending: false });
    if (error) {
      toast.error("Failed to load metrics");
    } else {
      setMetrics(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchMetrics();
  }, [user]);

  const handleLog = async (data: { metric_type: string; value: number; unit: string; notes: string; recorded_at?: string }) => {
    if (!user) return;
    const { error } = await supabase.from("health_metrics").insert({
      user_id: user.id,
      metric_type: data.metric_type,
      value: data.value,
      unit: data.unit,
      notes: data.notes || null,
      source: "manual",
      ...(data.recorded_at ? { recorded_at: data.recorded_at } : {}),
    });
    if (error) {
      toast.error("Failed to save metric");
    } else {
      toast.success("Metric logged!");
      fetchMetrics();
    }
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("health_metrics").delete().eq("id", id);
    if (error) {
      toast.error("Failed to delete");
    } else {
      setMetrics((prev) => prev.filter((m) => m.id !== id));
      toast.success("Deleted");
    }
  };

  const rangeMetrics = (() => {
    if (range === "all") return metrics;
    const now = new Date();
    let from: Date;
    let to: Date;

    if (range === "today") {
      from = startOfDay(now);
      to = endOfDay(now);
    } else if (range === "yesterday") {
      const yesterday = subDays(now, 1);
      from = startOfDay(yesterday);
      to = endOfDay(yesterday);
    } else if (range === "custom") {
      from = startOfDay(new Date(`${customFrom}T00:00:00`));
      to = endOfDay(new Date(`${customTo}T00:00:00`));
    } else {
      from = startOfDay(subDays(now, Number(range) - 1));
      to = endOfDay(now);
    }

    return metrics.filter((m) => {
      const recordedAt = new Date(m.recorded_at);
      return recordedAt >= from && recordedAt <= to;
    });
  })();

  const groupedMetrics = ALL_METRIC_TYPES.reduce((acc, mt) => {
    acc[mt.value] = rangeMetrics.filter((m) => m.metric_type === mt.value);
    return acc;
  }, {} as Record<string, HealthMetric[]>);

  const chartTypes = ALL_METRIC_TYPES.filter(
    (mt) => (groupedMetrics[mt.value]?.length ?? 0) > 0,
  );

  const todayMetrics = metrics.filter((m) => isSameDay(new Date(m.recorded_at), new Date()));

  const recentMetrics = rangeMetrics.slice(0, 100);

  const latestRecordedAt = metrics[0]?.recorded_at;

  const latestByType = ALL_METRIC_TYPES.flatMap((info) => {
    const metric = metrics.find((item) => item.metric_type === info.value);
    return metric ? [{ info, metric }] : [];
  })
    .sort(
      (a, b) =>
        new Date(b.metric.recorded_at).getTime() - new Date(a.metric.recorded_at).getTime(),
    )
    .slice(0, 8);

  const getMetricInfo = (type: string) => ALL_METRIC_TYPES.find((m) => m.value === type);


  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground">Health Metrics</h1>
          <p className="text-muted-foreground mt-1">Track weight, blood sugar, BP, mood & more</p>
        </div>
        <MetricFormDialog onSubmit={handleLog} />
      </div>

      {/* Today's Summary */}
      <Card className="bg-gradient-to-r from-primary/10 to-accent/10 border-primary/20">
        <CardContent className="py-4">
          <div className="flex items-center gap-3">
            <HeartPulse className="w-8 h-8 text-primary" />
            <div>
              <p className="font-semibold text-foreground">Today's Readings</p>
              <p className="text-sm text-muted-foreground">
                {todayMetrics.length === 0
                  ? "No metrics logged today — tap 'Log Metric' to start"
                  : `${todayMetrics.length} reading${todayMetrics.length > 1 ? "s" : ""} logged`}
              </p>
            </div>
          </div>
          {todayMetrics.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-3">
              {todayMetrics.map((m) => {
                const info = getMetricInfo(m.metric_type);
                return (
                  <Badge key={m.id} variant="secondary" className="gap-1">
                    {info?.icon} {info?.label}: {m.value} {m.unit}
                  </Badge>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {latestByType.length > 0 && (
        <section aria-labelledby="latest-readings-heading">
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <h2 id="latest-readings-heading" className="font-display text-lg font-bold text-foreground">
                Latest available readings
              </h2>
              <p className="text-sm text-muted-foreground">Real values only, with their recorded date</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {latestByType.map(({ info, metric }) => (
              <div key={info.value} className="border-y border-border py-3">
                <p className="truncate text-xs text-muted-foreground">
                  {info.icon} {info.label}
                </p>
                <p className="mt-1 text-lg font-bold text-foreground">
                  {metric.value.toLocaleString()} {" "}
                  <span className="text-xs font-normal text-muted-foreground">{metric.unit}</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {format(new Date(metric.recorded_at), "MMM dd, yyyy")}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground mr-1">Period:</span>
        {RANGES.map((r) => (
          <Button
            key={r.value}
            size="sm"
            variant={range === r.value ? "default" : "outline"}
            onClick={() => setRange(r.value)}
          >
            {r.label}
          </Button>
        ))}
      </div>

      {range === "custom" && (
        <div className="flex flex-col gap-3 border-y border-border py-4 sm:flex-row sm:items-end">
          <div className="grid flex-1 grid-cols-2 gap-3">
            <label className="space-y-1 text-sm text-muted-foreground">
              From
              <Input
                type="date"
                value={customFrom}
                max={customTo}
                onChange={(event) => setCustomFrom(event.target.value)}
                className="mt-1"
              />
            </label>
            <label className="space-y-1 text-sm text-muted-foreground">
              To
              <Input
                type="date"
                value={customTo}
                min={customFrom}
                max={format(new Date(), "yyyy-MM-dd")}
                onChange={(event) => setCustomTo(event.target.value)}
                className="mt-1"
              />
            </label>
          </div>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <CalendarDays className="h-4 w-4" />
            {rangeMetrics.length} reading{rangeMetrics.length === 1 ? "" : "s"}
          </p>
        </div>
      )}

      {!loading && rangeMetrics.length === 0 && (
        <div className="border-y border-border py-5 text-center">
          <p className="font-medium text-foreground">No readings in this period</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {latestRecordedAt
              ? `Latest available data is from ${format(new Date(latestRecordedAt), "MMM dd, yyyy")}. Choose Custom or All to view it.`
              : "Sync your watch or log a metric to get started."}
          </p>
        </div>
      )}

      <Tabs defaultValue="charts">
        <TabsList>
          <TabsTrigger value="charts">📊 Charts</TabsTrigger>
          <TabsTrigger value="history">📋 History</TabsTrigger>
        </TabsList>

        <TabsContent value="charts" className="mt-4">
          {loading ? (
            <p className="text-muted-foreground text-center py-8">Loading...</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {chartTypes.map((mt) => {
                const data = groupedMetrics[mt.value] || [];
                const config = CHART_CONFIGS[mt.value];
                return (
                  <MetricChart
                    key={mt.value}
                    title={mt.label}
                    icon={mt.icon}
                    data={data}
                    unit={mt.unit}
                    color={config?.color || "hsl(var(--primary))"}
                    normalRange={config?.normalRange}
                  />
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          {recentMetrics.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                No readings yet. Log your first metric!
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              <AnimatePresence>
                {recentMetrics.map((m) => {
                  const info = getMetricInfo(m.metric_type);
                  return (
                    <motion.div
                      key={m.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: -50 }}
                    >
                      <Card>
                        <CardContent className="py-3 flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <span className="text-xl">{info?.icon}</span>
                            <div>
                              <p className="font-medium text-sm">{info?.label}</p>
                              <p className="text-xs text-muted-foreground">
                                {format(new Date(m.recorded_at), "MMM dd, yyyy · h:mm a")}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="font-bold text-foreground">
                              {m.value} <span className="text-xs text-muted-foreground font-normal">{m.unit}</span>
                            </span>
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleDelete(m.id)}>
                              <Trash2 className="w-4 h-4 text-destructive" />
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default HealthMetrics;

import { useEffect, useState } from "react";
import { BarChart3, TrendingUp, Calendar, Pill, Activity, Heart, Download, FileText } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { exportCsv, exportPdf } from "@/lib/exportReports";
import { downloadNutritionCsv, downloadNutritionPdf } from "@/lib/exportNutrition";
import { downloadDoctorPdf } from "@/lib/doctorReport";
import { NutritionInsightsCard } from "@/components/reports/NutritionInsightsCard";
import { ReviewReportsCard } from "@/components/reports/ReviewReportsCard";
import { Utensils, Stethoscope } from "lucide-react";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { BarChart, Bar, XAxis, YAxis, LineChart, Line, CartesianGrid } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { format, subDays, startOfWeek, endOfWeek, eachDayOfInterval, subWeeks } from "date-fns";
import { motion } from "framer-motion";

type Period = "week" | "month";

interface DaySummary {
  date: string;
  label: string;
  habitsCompleted: number;
  habitsTotal: number;
  suppsTaken: number;
  suppsTotal: number;
}

const habitChartConfig: ChartConfig = {
  habitsCompleted: { label: "Completed", color: "hsl(var(--primary))" },
  habitsTotal: { label: "Total", color: "hsl(var(--muted-foreground))" },
};

const suppChartConfig: ChartConfig = {
  suppsTaken: { label: "Taken", color: "hsl(var(--success, 142 71% 45%))" },
  suppsTotal: { label: "Scheduled", color: "hsl(var(--muted-foreground))" },
};

const metricChartConfig: ChartConfig = {
  value: { label: "Value", color: "hsl(var(--primary))" },
};

const Reports = () => {
  const { user } = useAuth();
  const [period, setPeriod] = useState<Period>("week");
  const [dailyData, setDailyData] = useState<DaySummary[]>([]);
  const [metricSeries, setMetricSeries] = useState<Record<string, { date: string; label: string; value: number }[]>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    loadReport();
  }, [user, period]);

  const loadReport = async () => {
    if (!user) return;
    setLoading(true);

    const days = period === "week" ? 7 : 30;
    const startDate = format(subDays(new Date(), days - 1), "yyyy-MM-dd");
    const endDate = format(new Date(), "yyyy-MM-dd");

    const dateRange = eachDayOfInterval({
      start: subDays(new Date(), days - 1),
      end: new Date(),
    });

    // Fetch all data in parallel
    const [habitsRes, habitLogsRes, suppsRes, schedRes, suppLogsRes, metricsRes] = await Promise.all([
      supabase.from("habits").select("id").eq("user_id", user.id).eq("is_active", true),
      supabase.from("habit_logs").select("habit_id, logged_date").eq("user_id", user.id).gte("logged_date", startDate).lte("logged_date", endDate),
      supabase.from("supplements").select("id").eq("user_id", user.id).eq("is_active", true),
      supabase.from("supplement_schedules").select("supplement_id").eq("user_id", user.id).eq("is_active", true),
      supabase.from("supplement_logs").select("supplement_id, taken_at, status").eq("user_id", user.id).gte("taken_at", `${startDate}T00:00:00`).lte("taken_at", `${endDate}T23:59:59`).eq("status", "taken"),
      supabase.from("health_metrics").select("metric_type, value, unit, recorded_at").eq("user_id", user.id).gte("recorded_at", `${startDate}T00:00:00`).order("recorded_at", { ascending: true }).limit(500),
    ]);

    const totalHabits = habitsRes.data?.length || 0;
    const totalSchedules = schedRes.data?.length || 0;

    // Build daily habit + supplement summary
    const logsByDate = new Map<string, Set<string>>();
    (habitLogsRes.data || []).forEach((l) => {
      if (!logsByDate.has(l.logged_date)) logsByDate.set(l.logged_date, new Set());
      logsByDate.get(l.logged_date)!.add(l.habit_id);
    });

    const suppLogsByDate = new Map<string, Set<string>>();
    (suppLogsRes.data || []).forEach((l) => {
      const d = format(new Date(l.taken_at), "yyyy-MM-dd");
      if (!suppLogsByDate.has(d)) suppLogsByDate.set(d, new Set());
      suppLogsByDate.get(d)!.add(l.supplement_id);
    });

    const daily: DaySummary[] = dateRange.map((d) => {
      const dateStr = format(d, "yyyy-MM-dd");
      const labelFmt = period === "week" ? "EEE" : "MMM dd";
      return {
        date: dateStr,
        label: format(d, labelFmt),
        habitsCompleted: logsByDate.get(dateStr)?.size || 0,
        habitsTotal: totalHabits,
        suppsTaken: suppLogsByDate.get(dateStr)?.size || 0,
        suppsTotal: totalSchedules,
      };
    });
    setDailyData(daily);

    // Group health metrics by type for line charts
    const grouped: Record<string, { date: string; label: string; value: number }[]> = {};
    (metricsRes.data || []).forEach((m) => {
      if (!grouped[m.metric_type]) grouped[m.metric_type] = [];
      grouped[m.metric_type].push({
        date: m.recorded_at,
        label: format(new Date(m.recorded_at), "MMM dd"),
        value: Number(m.value),
      });
    });
    setMetricSeries(grouped);
    setLoading(false);
  };

  // Computed averages
  const avgHabitRate = dailyData.length > 0
    ? Math.round(dailyData.reduce((s, d) => s + (d.habitsTotal > 0 ? (d.habitsCompleted / d.habitsTotal) * 100 : 0), 0) / dailyData.length)
    : 0;
  const avgSuppRate = dailyData.length > 0
    ? Math.round(dailyData.reduce((s, d) => s + (d.suppsTotal > 0 ? (d.suppsTaken / d.suppsTotal) * 100 : 0), 0) / dailyData.length)
    : 0;
  const perfectDays = dailyData.filter((d) => d.habitsTotal > 0 && d.habitsCompleted >= d.habitsTotal && d.suppsTotal > 0 && d.suppsTaken >= d.suppsTotal).length;

  const METRIC_LABELS: Record<string, string> = {
    weight: "Weight", blood_sugar_fasting: "Fasting Sugar", blood_sugar_pp: "Post-Meal Sugar",
    blood_pressure_systolic: "BP Systolic", blood_pressure_diastolic: "BP Diastolic",
    mood: "Mood", energy: "Energy", stress: "Stress", sleep_hours: "Sleep", water_intake: "Water",
  };

  const anim = (i: number) => ({
    initial: { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.3, delay: i * 0.05 },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground">Reports & Analytics</h1>
        <p className="text-muted-foreground mt-1">Track your health journey over time</p>
      </div>

      {!loading && dailyData.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportCsv(dailyData, metricSeries, period)}
          >
            <Download className="w-4 h-4 mr-1" /> Habits CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportPdf(dailyData, metricSeries, period, avgHabitRate, avgSuppRate, perfectDays)}
          >
            <FileText className="w-4 h-4 mr-1" /> Habits PDF
          </Button>
          {user && (
            <>
              <Button
                variant="default"
                size="sm"
                onClick={() => downloadNutritionCsv({ userId: user.id, days: period === "week" ? 7 : 30 })}
              >
                <Utensils className="w-4 h-4 mr-1" /> Nutrition CSV
              </Button>
              <Button
                variant="default"
                size="sm"
                onClick={() => downloadNutritionPdf({ userId: user.id, days: period === "week" ? 7 : 30 })}
              >
                <Utensils className="w-4 h-4 mr-1" /> Nutrition PDF
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => downloadDoctorPdf({ userId: user.id, days: period === "week" ? 7 : 30 })}
              >
                <Stethoscope className="w-4 h-4 mr-1" /> Doctor PDF
              </Button>
            </>
          )}
        </div>
      )}

      {user && <ReviewReportsCard />}

      {user && <NutritionInsightsCard />}

      <Tabs value={period} onValueChange={(v) => setPeriod(v as Period)}>
        <TabsList>
          <TabsTrigger value="week">Last 7 Days</TabsTrigger>
          <TabsTrigger value="month">Last 30 Days</TabsTrigger>
        </TabsList>

        <TabsContent value={period} className="space-y-6 mt-4">
          {loading ? (
            <div className="flex items-center justify-center min-h-[200px]">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
            </div>
          ) : (
            <>
              {/* Summary Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { icon: Activity, label: "Habit Rate", value: `${avgHabitRate}%`, color: "text-primary" },
                  { icon: Pill, label: "Supplement Rate", value: `${avgSuppRate}%`, color: "text-success" },
                  { icon: Calendar, label: "Perfect Days", value: `${perfectDays}`, color: "text-streak" },
                  { icon: Heart, label: "Metrics Tracked", value: `${Object.keys(metricSeries).length}`, color: "text-destructive" },
                ].map((w, i) => (
                  <motion.div key={w.label} {...anim(i)} className="bg-card shadow-card rounded-xl p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <w.icon className={`w-5 h-5 ${w.color}`} />
                      <span className="text-xs font-medium text-muted-foreground">{w.label}</span>
                    </div>
                    <p className="text-xl font-display font-bold text-card-foreground">{w.value}</p>
                  </motion.div>
                ))}
              </div>

              {/* Habits Bar Chart */}
              <motion.div {...anim(4)}>
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Activity className="w-4 h-4 text-primary" /> Habits Completion
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {dailyData.some((d) => d.habitsTotal > 0) ? (
                      <ChartContainer config={habitChartConfig} className="h-[220px] w-full">
                        <BarChart data={dailyData}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} />
                          <XAxis dataKey="label" fontSize={11} tickLine={false} axisLine={false} />
                          <YAxis fontSize={11} tickLine={false} axisLine={false} />
                          <ChartTooltip content={<ChartTooltipContent />} />
                          <Bar dataKey="habitsCompleted" fill="var(--color-habitsCompleted)" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ChartContainer>
                    ) : (
                      <p className="text-sm text-muted-foreground text-center py-8">No habit data for this period</p>
                    )}
                  </CardContent>
                </Card>
              </motion.div>

              {/* Supplements Bar Chart */}
              <motion.div {...anim(5)}>
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Pill className="w-4 h-4 text-success" /> Supplement Adherence
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {dailyData.some((d) => d.suppsTotal > 0) ? (
                      <ChartContainer config={suppChartConfig} className="h-[220px] w-full">
                        <BarChart data={dailyData}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} />
                          <XAxis dataKey="label" fontSize={11} tickLine={false} axisLine={false} />
                          <YAxis fontSize={11} tickLine={false} axisLine={false} />
                          <ChartTooltip content={<ChartTooltipContent />} />
                          <Bar dataKey="suppsTaken" fill="var(--color-suppsTaken)" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ChartContainer>
                    ) : (
                      <p className="text-sm text-muted-foreground text-center py-8">No supplement data for this period</p>
                    )}
                  </CardContent>
                </Card>
              </motion.div>

              {/* Health Metric Trend Lines */}
              {Object.keys(metricSeries).length > 0 && (
                <motion.div {...anim(6)}>
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-primary" /> Health Metrics Trends
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      {Object.entries(metricSeries).map(([type, data]) => (
                        <div key={type}>
                          <p className="text-sm font-medium text-foreground mb-2">
                            {METRIC_LABELS[type] || type}
                            <Badge variant="outline" className="ml-2 text-[10px]">
                              {data.length} readings
                            </Badge>
                          </p>
                          <ChartContainer config={metricChartConfig} className="h-[160px] w-full">
                            <LineChart data={data}>
                              <CartesianGrid strokeDasharray="3 3" vertical={false} />
                              <XAxis dataKey="label" fontSize={10} tickLine={false} axisLine={false} />
                              <YAxis fontSize={10} tickLine={false} axisLine={false} />
                              <ChartTooltip content={<ChartTooltipContent />} />
                              <Line type="monotone" dataKey="value" stroke="var(--color-value)" strokeWidth={2} dot={{ r: 3 }} />
                            </LineChart>
                          </ChartContainer>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Reports;

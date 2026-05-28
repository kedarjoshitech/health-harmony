import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  format,
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  eachWeekOfInterval,
  subDays,
  subMonths,
  isSameDay,
} from "date-fns";
import { BarChart3 } from "lucide-react";

type Range = "day" | "week" | "month";

interface Row {
  consumed_at: string;
  calories: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fats_g: number | null;
}

const COLORS = {
  calories: "hsl(var(--primary))",
  protein: "hsl(160 70% 45%)",
  carbs: "hsl(40 90% 55%)",
  fats: "hsl(0 75% 60%)",
};

export function NutritionCharts() {
  const { user } = useAuth();
  const [range, setRange] = useState<Range>("day");
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  const { from, to } = useMemo(() => {
    const now = new Date();
    if (range === "day") return { from: subDays(startOfDay(now), 6), to: endOfDay(now) };
    if (range === "week") return { from: startOfWeek(subDays(now, 7 * 5), { weekStartsOn: 1 }), to: endOfWeek(now, { weekStartsOn: 1 }) };
    return { from: startOfMonth(subMonths(now, 5)), to: endOfMonth(now) };
  }, [range]);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    supabase
      .from("food_logs")
      .select("consumed_at, calories, protein_g, carbs_g, fats_g")
      .eq("user_id", user.id)
      .gte("consumed_at", from.toISOString())
      .lte("consumed_at", to.toISOString())
      .then(({ data }) => {
        setRows((data || []) as Row[]);
        setLoading(false);
      });
  }, [user, from, to]);

  const series = useMemo(() => {
    if (range === "day") {
      const days = eachDayOfInterval({ start: from, end: to });
      return days.map((d) => {
        const dayRows = rows.filter((r) => isSameDay(new Date(r.consumed_at), d));
        return {
          label: format(d, "EEE d"),
          calories: sum(dayRows, "calories"),
          protein: sum(dayRows, "protein_g"),
          carbs: sum(dayRows, "carbs_g"),
          fats: sum(dayRows, "fats_g"),
        };
      });
    }
    if (range === "week") {
      const weeks = eachWeekOfInterval({ start: from, end: to }, { weekStartsOn: 1 });
      return weeks.map((w) => {
        const wStart = startOfWeek(w, { weekStartsOn: 1 });
        const wEnd = endOfWeek(w, { weekStartsOn: 1 });
        const wRows = rows.filter((r) => {
          const d = new Date(r.consumed_at);
          return d >= wStart && d <= wEnd;
        });
        return {
          label: `W${format(wStart, "w")} (${format(wStart, "MMM d")})`,
          calories: sum(wRows, "calories"),
          protein: sum(wRows, "protein_g"),
          carbs: sum(wRows, "carbs_g"),
          fats: sum(wRows, "fats_g"),
        };
      });
    }
    // month
    const months: Date[] = [];
    for (let i = 5; i >= 0; i--) months.push(startOfMonth(subMonths(new Date(), i)));
    return months.map((m) => {
      const mEnd = endOfMonth(m);
      const mRows = rows.filter((r) => {
        const d = new Date(r.consumed_at);
        return d >= m && d <= mEnd;
      });
      return {
        label: format(m, "MMM yy"),
        calories: sum(mRows, "calories"),
        protein: sum(mRows, "protein_g"),
        carbs: sum(mRows, "carbs_g"),
        fats: sum(mRows, "fats_g"),
      };
    });
  }, [rows, range, from, to]);

  const totals = series.reduce(
    (a, s) => ({
      calories: a.calories + s.calories,
      protein: a.protein + s.protein,
      carbs: a.carbs + s.carbs,
      fats: a.fats + s.fats,
    }),
    { calories: 0, protein: 0, carbs: 0, fats: 0 },
  );

  const denom = series.length || 1;
  const avg = {
    calories: Math.round(totals.calories / denom),
    protein: Math.round(totals.protein / denom),
    carbs: Math.round(totals.carbs / denom),
    fats: Math.round(totals.fats / denom),
  };

  const macroPie = [
    { name: "Protein", value: Math.round(totals.protein), fill: COLORS.protein },
    { name: "Carbs", value: Math.round(totals.carbs), fill: COLORS.carbs },
    { name: "Fats", value: Math.round(totals.fats), fill: COLORS.fats },
  ].filter((m) => m.value > 0);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-primary" /> Nutrition Summary
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs value={range} onValueChange={(v) => setRange(v as Range)}>
          <TabsList className="grid grid-cols-3 w-full max-w-xs">
            <TabsTrigger value="day">Daily (7d)</TabsTrigger>
            <TabsTrigger value="week">Weekly (6w)</TabsTrigger>
            <TabsTrigger value="month">Monthly (6m)</TabsTrigger>
          </TabsList>

          <TabsContent value={range} className="space-y-4 mt-4">
            <div className="grid grid-cols-4 gap-2 text-center">
              <Stat label="Avg kcal" value={avg.calories} color={COLORS.calories} />
              <Stat label="Avg P (g)" value={avg.protein} color={COLORS.protein} />
              <Stat label="Avg C (g)" value={avg.carbs} color={COLORS.carbs} />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="h-56">
                    <p className="text-xs text-muted-foreground mb-1">Calories (kcal)</p>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={series} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                        <XAxis dataKey="label" fontSize={10} />
                        <YAxis fontSize={10} />
                        <Tooltip
                          contentStyle={{
                            background: "hsl(var(--popover))",
                            border: "1px solid hsl(var(--border))",
                            borderRadius: 8,
                            fontSize: 12,
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar dataKey="calories" fill={COLORS.calories} name="Calories" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="h-56">
                    <p className="text-xs text-muted-foreground mb-1">Macros stacked (g)</p>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={series} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                        <XAxis dataKey="label" fontSize={10} />
                        <YAxis fontSize={10} />
                        <Tooltip
                          contentStyle={{
                            background: "hsl(var(--popover))",
                            border: "1px solid hsl(var(--border))",
                            borderRadius: 8,
                            fontSize: 12,
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar dataKey="protein" stackId="m" fill={COLORS.protein} name="Protein" />
                        <Bar dataKey="carbs" stackId="m" fill={COLORS.carbs} name="Carbs" />
                        <Bar dataKey="fats" stackId="m" fill={COLORS.fats} name="Fats" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="h-56">
                    <p className="text-xs text-muted-foreground mb-1">Macro proportions (%)</p>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={percentSeries} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} stackOffset="expand">
                        <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                        <XAxis dataKey="label" fontSize={10} />
                        <YAxis fontSize={10} tickFormatter={(v) => `${Math.round(v * 100)}%`} />
                        <Tooltip
                          formatter={(v: number) => `${Math.round(v * 100)}%`}
                          contentStyle={{
                            background: "hsl(var(--popover))",
                            border: "1px solid hsl(var(--border))",
                            borderRadius: 8,
                            fontSize: 12,
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar dataKey="protein" stackId="p" fill={COLORS.protein} name="Protein" />
                        <Bar dataKey="carbs" stackId="p" fill={COLORS.carbs} name="Carbs" />
                        <Bar dataKey="fats" stackId="p" fill={COLORS.fats} name="Fats" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="h-56">

                      <Bar dataKey="calories" fill={COLORS.calories} name="Calories" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="h-56">
                    <p className="text-xs text-muted-foreground mb-1">Macros (g)</p>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={series} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                        <XAxis dataKey="label" fontSize={10} />
                        <YAxis fontSize={10} />
                        <Tooltip
                          contentStyle={{
                            background: "hsl(var(--popover))",
                            border: "1px solid hsl(var(--border))",
                            borderRadius: 8,
                            fontSize: 12,
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar dataKey="protein" stackId="m" fill={COLORS.protein} name="Protein" />
                        <Bar dataKey="carbs" stackId="m" fill={COLORS.carbs} name="Carbs" />
                        <Bar dataKey="fats" stackId="m" fill={COLORS.fats} name="Fats" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="h-56">
                    <p className="text-xs text-muted-foreground mb-1">Macro split (total)</p>
                    {macroPie.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                        No macro data yet
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={macroPie} dataKey="value" nameKey="name" outerRadius={70} label>
                            {macroPie.map((m, i) => (
                              <Cell key={i} fill={m.fill} />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{
                              background: "hsl(var(--popover))",
                              border: "1px solid hsl(var(--border))",
                              borderRadius: 8,
                              fontSize: 12,
                            }}
                          />
                          <Legend wrapperStyle={{ fontSize: 11 }} />
                        </PieChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>
              </>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

function sum(rs: Row[], key: keyof Row): number {
  return rs.reduce((a, r) => a + (Number(r[key]) || 0), 0);
}

function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="rounded-md border p-2 bg-muted/30">
      <p className="text-[10px] text-muted-foreground">{label}</p>
      <p className="text-base font-semibold" style={{ color }}>
        {value || "—"}
      </p>
    </div>
  );
}

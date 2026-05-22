import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { format } from "date-fns";
import { estimate1RM } from "@/lib/gymPresets";

export function ExerciseProgressChart({ exerciseId, exerciseName }: { exerciseId: string; exerciseName: string }) {
  const { user } = useAuth();

  const { data = [] } = useQuery({
    queryKey: ["progress", exerciseId],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("workout_sets")
        .select("weight_kg, reps, logged_at")
        .eq("user_id", user!.id)
        .eq("exercise_id", exerciseId)
        .eq("is_warmup", false)
        .order("logged_at");
      if (error) throw error;
      // Best estimated 1RM per day
      const byDay = new Map<string, number>();
      for (const s of data ?? []) {
        const day = format(new Date(s.logged_at), "yyyy-MM-dd");
        const rm = estimate1RM(s.weight_kg, s.reps);
        byDay.set(day, Math.max(byDay.get(day) ?? 0, rm));
      }
      return Array.from(byDay.entries()).map(([date, est1rm]) => ({
        date,
        est1rm,
        label: format(new Date(date), "MMM d"),
      }));
    },
    enabled: !!user && !!exerciseId,
  });

  if (data.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">{exerciseName}</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">No data yet — log some sets!</CardContent>
      </Card>
    );
  }

  const first = data[0].est1rm;
  const latest = data[data.length - 1].est1rm;
  const change = latest - first;

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm">{exerciseName}</CardTitle>
          <span className={`text-xs font-semibold ${change >= 0 ? "text-primary" : "text-destructive"}`}>
            {change >= 0 ? "+" : ""}{change.toFixed(1)} kg
          </span>
        </div>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={180}>
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
            <XAxis dataKey="label" fontSize={11} />
            <YAxis fontSize={11} domain={["dataMin - 5", "dataMax + 5"]} />
            <Tooltip
              contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }}
              formatter={(v: number) => [`${v.toFixed(1)} kg`, "Est. 1RM"]}
            />
            <Line type="monotone" dataKey="est1rm" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 3 }} />
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

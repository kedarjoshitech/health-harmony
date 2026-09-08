import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Trophy, Flame, Dumbbell, Timer, Weight, CalendarCheck, Activity, Medal } from "lucide-react";
import { format, startOfWeek, subDays } from "date-fns";
import { BarChart, Bar, CartesianGrid, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from "recharts";

interface Milestone {
  label: string;
  desc: string;
  earned: boolean;
  progress: number;
}

export default function GymAchievements() {
  const { user } = useAuth();

  const { data: sessions = [] } = useQuery({
    queryKey: ["gym-ach-sessions"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("workout_sessions")
        .select("id,name,started_at,ended_at,duration_minutes,notes")
        .eq("user_id", user!.id)
        .order("started_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
  });

  const { data: sets = [] } = useQuery({
    queryKey: ["gym-ach-sets"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("workout_sets")
        .select("reps,weight_kg,logged_at,is_warmup,exercise_id")
        .eq("user_id", user!.id);
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
  });

  const { data: prs = [] } = useQuery({
    queryKey: ["gym-ach-prs"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("personal_records")
        .select("*, exercises(name, muscle_group)")
        .eq("user_id", user!.id)
        .order("achieved_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
  });

  const stats = useMemo(() => {
    const totalVolume = sets.reduce(
      (a: number, s: any) => a + (s.is_warmup ? 0 : Number(s.reps) * Number(s.weight_kg)),
      0,
    );
    const totalMinutes = sessions.reduce((a: number, s: any) => a + (s.duration_minutes ?? 0), 0);

    // Day set for streak
    const dayKeys = new Set<string>(
      sessions.map((s: any) => format(new Date(s.started_at), "yyyy-MM-dd")),
    );
    let streak = 0;
    for (let i = 0; i < 400; i++) {
      const k = format(subDays(new Date(), i), "yyyy-MM-dd");
      if (dayKeys.has(k)) streak++;
      else if (i > 0) break;
    }
    // Longest weekly consistency: workouts in last 7 / 30 days
    const last7 = sessions.filter((s: any) => new Date(s.started_at) >= subDays(new Date(), 7)).length;
    const last30 = sessions.filter((s: any) => new Date(s.started_at) >= subDays(new Date(), 30)).length;

    const synced = sessions.filter((s: any) => (s.notes ?? "").toLowerCase().includes("synced")).length;

    // Weekly volume chart (last 8 weeks)
    const weeks = new Map<string, number>();
    sets.forEach((s: any) => {
      if (s.is_warmup) return;
      const wk = format(startOfWeek(new Date(s.logged_at), { weekStartsOn: 1 }), "dd MMM");
      weeks.set(wk, (weeks.get(wk) ?? 0) + Number(s.reps) * Number(s.weight_kg));
    });
    const weekly = Array.from(weeks.entries()).slice(-8).map(([week, volume]) => ({
      week,
      volume: Math.round(volume),
    }));

    return {
      totalSessions: sessions.length,
      totalSets: sets.filter((s: any) => !s.is_warmup).length,
      totalVolume: Math.round(totalVolume),
      totalMinutes,
      streak,
      last7,
      last30,
      synced,
      weekly,
      heaviest: sets.reduce((m: number, s: any) => Math.max(m, Number(s.weight_kg) || 0), 0),
    };
  }, [sessions, sets]);

  const milestones: Milestone[] = useMemo(() => {
    const m = (label: string, desc: string, value: number, target: number): Milestone => ({
      label,
      desc,
      earned: value >= target,
      progress: Math.min(100, Math.round((value / target) * 100)),
    });
    return [
      m("First Workout", "Log your first session", stats.totalSessions, 1),
      m("Getting Consistent", "10 workouts logged", stats.totalSessions, 10),
      m("Gym Regular", "50 workouts logged", stats.totalSessions, 50),
      m("Century Club", "100 workouts logged", stats.totalSessions, 100),
      m("3-Day Streak", "Train 3 days in a row", stats.streak, 3),
      m("Weekly Warrior", "4 workouts in the last 7 days", stats.last7, 4),
      m("Monthly Machine", "16 workouts in the last 30 days", stats.last30, 16),
      m("10 Tonne Club", "10,000 kg total volume", stats.totalVolume, 10000),
      m("100 Tonne Club", "100,000 kg total volume", stats.totalVolume, 100000),
      m("Set Grinder", "500 working sets", stats.totalSets, 500),
      m("Record Breaker", "5 personal records", prs.length, 5),
      m("Time Under Iron", "1,000 minutes trained", stats.totalMinutes, 1000),
    ];
  }, [stats, prs]);

  const earned = milestones.filter((x) => x.earned).length;

  const kpi = [
    { icon: Dumbbell, label: "Workouts", value: stats.totalSessions },
    { icon: Flame, label: "Current streak", value: `${stats.streak}d` },
    { icon: Weight, label: "Total volume", value: `${(stats.totalVolume / 1000).toFixed(1)}t` },
    { icon: Timer, label: "Minutes trained", value: stats.totalMinutes },
    { icon: CalendarCheck, label: "Last 30 days", value: stats.last30 },
    { icon: Activity, label: "From watch", value: stats.synced },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {kpi.map((k) => (
          <Card key={k.label}>
            <CardContent className="py-4 text-center space-y-1">
              <k.icon className="h-5 w-5 mx-auto text-primary" />
              <p className="text-xl font-bold">{k.value}</p>
              <p className="text-xs text-muted-foreground">{k.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Medal className="h-5 w-5 text-amber-500" /> Achievements
            <Badge variant="secondary" className="ml-auto">{earned}/{milestones.length}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          {milestones.map((ms) => (
            <div
              key={ms.label}
              className={`rounded-lg border p-3 ${ms.earned ? "border-amber-500/40 bg-amber-500/5" : "opacity-80"}`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-medium text-sm flex items-center gap-2">
                  <Trophy className={`h-4 w-4 ${ms.earned ? "text-amber-500" : "text-muted-foreground"}`} />
                  {ms.label}
                </p>
                {ms.earned && <Badge className="bg-amber-500/15 text-amber-600">Earned</Badge>}
              </div>
              <p className="text-xs text-muted-foreground mt-1">{ms.desc}</p>
              {!ms.earned && <Progress value={ms.progress} className="h-1.5 mt-2" />}
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Weekly training volume (kg)</CardTitle></CardHeader>
        <CardContent className="h-64">
          {stats.weekly.length === 0 ? (
            <p className="text-sm text-muted-foreground">Log some sets to see your volume trend.</p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.weekly}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="week" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} width={50} />
                <RTooltip formatter={(v: number) => [`${v} kg`, "Volume"]} />
                <Bar dataKey="volume" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Latest personal records</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {prs.length === 0 ? (
            <p className="text-sm text-muted-foreground">No records yet.</p>
          ) : (
            prs.map((pr: any) => (
              <div key={pr.id} className="flex items-center justify-between text-sm border-b last:border-0 py-2">
                <div>
                  <p className="font-medium">{pr.exercises?.name}</p>
                  <p className="text-xs text-muted-foreground">{format(new Date(pr.achieved_at), "d MMM yyyy")}</p>
                </div>
                <span className="font-semibold">{Number(pr.value).toFixed(1)} kg</span>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Recent sessions (incl. watch-synced)</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {sessions.length === 0 ? (
            <p className="text-sm text-muted-foreground">No sessions yet.</p>
          ) : (
            sessions.slice(0, 15).map((s: any) => (
              <div key={s.id} className="flex items-center justify-between text-sm border-b last:border-0 py-2">
                <div>
                  <p className="font-medium">{s.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {format(new Date(s.started_at), "d MMM yyyy, HH:mm")}
                    {(s.notes ?? "").toLowerCase().includes("synced") ? " · from watch" : ""}
                  </p>
                </div>
                <Badge variant="secondary">{s.duration_minutes ?? "—"} min</Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

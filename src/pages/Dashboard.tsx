import { useEffect, useState } from "react";
import { PushPermissionBanner } from "@/components/notifications/PushPermissionBanner";
import { motion } from "framer-motion";
import { Activity, Heart, Pill, Moon, Flame, TrendingUp, Droplets, Brain, ChevronRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { format, subDays, isToday } from "date-fns";
import { Link } from "react-router-dom";
import { AchievementsBadges } from "@/components/dashboard/AchievementsBadges";

interface HabitWithLogs {
  id: string;
  name: string;
  category: string;
  target_count: number | null;
  is_active: boolean | null;
  loggedToday: boolean;
}

interface SupplementStatus {
  id: string;
  name: string;
  category: string;
  takenToday: boolean;
}

interface LatestMetric {
  metric_type: string;
  value: number;
  unit: string;
  recorded_at: string;
}

const CATEGORY_EMOJI: Record<string, string> = {
  health: "💪", fitness: "🏃", nutrition: "🥗", mindfulness: "🧘",
  sleep: "😴", productivity: "📋", social: "👥", general: "⭐",
};

const METRIC_DISPLAY: Record<string, { icon: string; label: string }> = {
  weight: { icon: "⚖️", label: "Weight" },
  blood_sugar_fasting: { icon: "🩸", label: "Fasting Sugar" },
  blood_sugar_pp: { icon: "🩸", label: "Post-Meal Sugar" },
  blood_pressure_systolic: { icon: "❤️", label: "BP Systolic" },
  blood_pressure_diastolic: { icon: "❤️", label: "BP Diastolic" },
  mood: { icon: "😊", label: "Mood" },
  energy: { icon: "⚡", label: "Energy" },
  stress: { icon: "🧠", label: "Stress" },
  sleep_hours: { icon: "😴", label: "Sleep" },
  water_intake: { icon: "💧", label: "Water" },
  steps: { icon: "👟", label: "Steps" },
  distance: { icon: "📍", label: "Distance" },
  active_zone_minutes: { icon: "🔥", label: "Active Zone Min" },
  resting_heart_rate: { icon: "💓", label: "Resting HR" },
  hrv: { icon: "📈", label: "HRV" },
  spo2: { icon: "🫁", label: "SpO₂" },
  respiratory_rate: { icon: "🌬️", label: "Breathing Rate" },
  deep_sleep: { icon: "🌙", label: "Deep Sleep" },
  rem_sleep: { icon: "💤", label: "REM Sleep" },
};


const Dashboard = () => {
  const { user } = useAuth();
  const [profile, setProfile] = useState<{ display_name: string } | null>(null);
  const [habits, setHabits] = useState<HabitWithLogs[]>([]);
  const [supplements, setSupplements] = useState<SupplementStatus[]>([]);
  const [latestMetrics, setLatestMetrics] = useState<LatestMetric[]>([]);
  const [streak, setStreak] = useState(0);
  const [loading, setLoading] = useState(true);

  const todayStr = format(new Date(), "yyyy-MM-dd");

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      // Fetch all in parallel
      const [profileRes, habitsRes, logsRes, suppsRes, suppLogsRes, metricsRes] = await Promise.all([
        supabase.from("profiles").select("display_name").eq("user_id", user.id).single(),
        supabase.from("habits").select("*").eq("user_id", user.id).eq("is_active", true),
        supabase.from("habit_logs").select("*").eq("user_id", user.id).eq("logged_date", todayStr),
        supabase.from("supplements").select("*").eq("user_id", user.id).eq("is_active", true),
        supabase.from("supplement_logs").select("*").eq("user_id", user.id).gte("taken_at", todayStr + "T00:00:00").eq("status", "taken"),
        supabase.from("health_metrics").select("*").eq("user_id", user.id).order("recorded_at", { ascending: false }).limit(20),
      ]);

      if (profileRes.data) setProfile(profileRes.data);

      // Habits with today's status
      const todayLogHabitIds = new Set((logsRes.data || []).map((l) => l.habit_id));
      const habitsWithStatus = (habitsRes.data || []).map((h) => ({
        id: h.id,
        name: h.name,
        category: h.category,
        target_count: h.target_count,
        is_active: h.is_active,
        loggedToday: todayLogHabitIds.has(h.id),
      }));
      setHabits(habitsWithStatus);

      // Supplements with today's status
      const takenSuppIds = new Set((suppLogsRes.data || []).map((l) => l.supplement_id));
      const suppsWithStatus = (suppsRes.data || []).map((s) => ({
        id: s.id,
        name: s.name,
        category: s.category,
        takenToday: takenSuppIds.has(s.id),
      }));
      setSupplements(suppsWithStatus);

      // Latest metrics (deduplicate by type, keep most recent)
      const metricMap = new Map<string, LatestMetric>();
      (metricsRes.data || []).forEach((m) => {
        if (!metricMap.has(m.metric_type)) {
          metricMap.set(m.metric_type, {
            metric_type: m.metric_type,
            value: Number(m.value),
            unit: m.unit,
            recorded_at: m.recorded_at,
          });
        }
      });
      setLatestMetrics(Array.from(metricMap.values()));

      // Calculate streak from habit logs
      let currentStreak = 0;
      for (let i = 0; i < 365; i++) {
        const d = format(subDays(new Date(), i), "yyyy-MM-dd");
        const { count } = await supabase
          .from("habit_logs")
          .select("*", { count: "exact", head: true })
          .eq("user_id", user.id)
          .eq("logged_date", d);
        if ((count || 0) > 0) {
          currentStreak++;
        } else if (i > 0) {
          break;
        } else {
          break;
        }
      }
      setStreak(currentStreak);
      setLoading(false);
    };
    load();
  }, [user]);

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  };

  const firstName = profile?.display_name?.split(" ")[0] || "there";
  const habitsCompleted = habits.filter((h) => h.loggedToday).length;
  const habitsTotal = habits.length;
  const habitsPercent = habitsTotal > 0 ? Math.round((habitsCompleted / habitsTotal) * 100) : 0;

  const suppsTaken = supplements.filter((s) => s.takenToday).length;
  const suppsTotal = supplements.length;
  const suppsPercent = suppsTotal > 0 ? Math.round((suppsTaken / suppsTotal) * 100) : 0;

  const anim = (i: number) => ({
    initial: { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.35, delay: i * 0.06 },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground">
          {greeting()}, {firstName} 👋
        </h1>
        <p className="text-muted-foreground mt-1">Here's your health overview for today</p>
      </div>

      <PushPermissionBanner />

      {/* Quick Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { icon: Activity, label: "Habits", value: `${habitsCompleted}/${habitsTotal}`, sub: habitsTotal === 0 ? "Add habits to track" : `${habitsPercent}% done today`, color: "text-primary" },
          { icon: Pill, label: "Supplements", value: `${suppsTaken}/${suppsTotal}`, sub: suppsTotal === 0 ? "Add supplements" : `${suppsPercent}% taken today`, color: "text-success" },
          { icon: Flame, label: "Streak", value: `${streak} day${streak !== 1 ? "s" : ""}`, sub: streak === 0 ? "Log a habit to start" : "Keep it up! 🔥", color: "text-streak" },
          { icon: Heart, label: "Metrics", value: `${latestMetrics.length}`, sub: `${latestMetrics.length} types tracked`, color: "text-destructive" },
        ].map((w, i) => (
          <motion.div key={w.label} {...anim(i)} className="bg-card shadow-card rounded-xl p-4 hover:shadow-elevated transition-shadow">
            <div className="flex items-center gap-2 mb-2">
              <w.icon className={`w-5 h-5 ${w.color}`} />
              <span className="text-xs font-medium text-muted-foreground">{w.label}</span>
            </div>
            <p className="text-xl font-display font-bold text-card-foreground">{w.value}</p>
            <p className="text-[11px] text-muted-foreground mt-1">{w.sub}</p>
          </motion.div>
        ))}
      </div>

      {/* Habits Progress */}
      <motion.div {...anim(4)}>
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">🎯 Today's Habits</CardTitle>
              <Link to="/habits" className="text-xs text-primary flex items-center gap-1 hover:underline">
                View all <ChevronRight className="w-3 h-3" />
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {habitsTotal === 0 ? (
              <p className="text-sm text-muted-foreground">No active habits yet. <Link to="/habits" className="text-primary hover:underline">Create one →</Link></p>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{habitsCompleted} of {habitsTotal} completed</span>
                  <span className="font-semibold text-foreground">{habitsPercent}%</span>
                </div>
                <Progress value={habitsPercent} className="h-2" />
                <div className="flex flex-wrap gap-2 mt-2">
                  {habits.slice(0, 6).map((h) => (
                    <Badge key={h.id} variant={h.loggedToday ? "default" : "outline"} className="gap-1 text-xs">
                      {CATEGORY_EMOJI[h.category] || "⭐"} {h.name}
                      {h.loggedToday && " ✓"}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* Supplements Progress */}
      <motion.div {...anim(5)}>
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">💊 Supplement Adherence</CardTitle>
              <Link to="/supplements" className="text-xs text-primary flex items-center gap-1 hover:underline">
                View all <ChevronRight className="w-3 h-3" />
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {suppsTotal === 0 ? (
              <p className="text-sm text-muted-foreground">No active supplements. <Link to="/supplements" className="text-primary hover:underline">Add one →</Link></p>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{suppsTaken} of {suppsTotal} taken</span>
                  <span className="font-semibold text-foreground">{suppsPercent}%</span>
                </div>
                <Progress value={suppsPercent} className="h-2" />
                <div className="flex flex-wrap gap-2 mt-2">
                  {supplements.slice(0, 6).map((s) => (
                    <Badge key={s.id} variant={s.takenToday ? "default" : "outline"} className="gap-1 text-xs">
                      {s.takenToday ? "✅" : "⬜"} {s.name}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* Latest Health Metrics */}
      <motion.div {...anim(6)}>
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">📊 Latest Health Metrics</CardTitle>
              <Link to="/health-metrics" className="text-xs text-primary flex items-center gap-1 hover:underline">
                View all <ChevronRight className="w-3 h-3" />
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {latestMetrics.length === 0 ? (
              <p className="text-sm text-muted-foreground">No metrics logged yet. <Link to="/health-metrics" className="text-primary hover:underline">Log one →</Link></p>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {latestMetrics.slice(0, 6).map((m) => {
                  const info = METRIC_DISPLAY[m.metric_type];
                  return (
                    <div key={m.metric_type} className="bg-muted/50 rounded-lg p-3">
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        {info?.icon || "📋"} {info?.label || m.metric_type}
                      </p>
                      <p className="text-lg font-bold text-foreground mt-1">
                        {m.value} <span className="text-xs font-normal text-muted-foreground">{m.unit}</span>
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {isToday(new Date(m.recorded_at)) ? "Today" : format(new Date(m.recorded_at), "MMM dd")}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* Achievements & Badges */}
      <motion.div {...anim(7)}>
        <AchievementsBadges />
      </motion.div>
    </div>
  );
};

export default Dashboard;

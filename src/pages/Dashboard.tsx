import { useEffect, useMemo, useState } from "react";
import { PushPermissionBanner } from "@/components/notifications/PushPermissionBanner";
import { motion } from "framer-motion";
import { Activity, Pill, Droplets, Dumbbell, Utensils, ChevronRight, RefreshCw, Scale } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { format, subDays, isToday, formatDistanceToNowStrict, startOfDay } from "date-fns";
import { Link } from "react-router-dom";
import { AchievementsBadges } from "@/components/dashboard/AchievementsBadges";

interface LatestMetric {
  metric_type: string;
  value: number;
  unit: string;
  recorded_at: string;
}

// Metrics that arrive automatically from Fitbit / Google Health
const AUTO_METRICS: { type: string; icon: string; label: string; fmt?: (v: number) => string }[] = [
  { type: "steps", icon: "👟", label: "Steps", fmt: (v) => v.toLocaleString() },
  { type: "sleep_hours", icon: "😴", label: "Sleep" },
  { type: "resting_heart_rate", icon: "💓", label: "Resting HR" },
  { type: "calories_burned", icon: "🔥", label: "Calories" },
  { type: "active_zone_minutes", icon: "⚡", label: "Active Zone" },
  { type: "exercise_minutes", icon: "🏋️", label: "Exercise" },
  { type: "workout_sessions", icon: "🏃", label: "Workouts" },
  { type: "distance", icon: "📍", label: "Distance" },

  { type: "hrv", icon: "📈", label: "HRV" },
  { type: "spo2", icon: "🫁", label: "SpO₂" },
  { type: "respiratory_rate", icon: "🌬️", label: "Breathing" },
  { type: "skin_temperature", icon: "🌡️", label: "Skin Temp" },
  { type: "deep_sleep", icon: "🌙", label: "Deep Sleep" },
  { type: "rem_sleep", icon: "💤", label: "REM Sleep" },
];

const STABLE_METRICS = ["weight", "bmi", "body_fat", "muscle_mass", "waist"];

const Dashboard = () => {
  const { user } = useAuth();
  const [profile, setProfile] = useState<{ display_name: string; height_cm: number | null; weight_kg: number | null } | null>(null);
  const [latestMetrics, setLatestMetrics] = useState<LatestMetric[]>([]);
  const [waterMl, setWaterMl] = useState(0);
  const [waterGoal, setWaterGoal] = useState(3000);
  const [supps, setSupps] = useState<{ total: number; taken: number; pending: string[] }>({ total: 0, taken: 0, pending: [] });
  const [meals, setMeals] = useState<{ meal_type: string; calories: number | null }[]>([]);
  const [lastWorkout, setLastWorkout] = useState<{ name: string; started_at: string } | null>(null);
  const [glucose, setGlucose] = useState<{ value: number; recorded_at: string; inRange: number } | null>(null);
  const [habits, setHabits] = useState<{ id: string; name: string; category: string; loggedToday: boolean }[]>([]);
  const [goalCount, setGoalCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const todayStr = format(new Date(), "yyyy-MM-dd");

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const dayStart = startOfDay(new Date()).toISOString();
      const [profileRes, metricsRes, waterRes, waterSetRes, suppsRes, suppLogsRes, foodRes, workoutRes, glucoseRes, habitsRes, habitLogsRes, goalsRes] =
        await Promise.all([
          supabase.from("profiles").select("display_name, height_cm, weight_kg").eq("user_id", user.id).maybeSingle(),
          supabase.from("health_metrics").select("*").eq("user_id", user.id).order("recorded_at", { ascending: false }).limit(300),
          supabase.from("water_logs").select("amount_ml").eq("user_id", user.id).gte("logged_at", dayStart),
          supabase.from("water_settings").select("daily_goal_ml").eq("user_id", user.id).maybeSingle(),
          supabase.from("supplements").select("id, name").eq("user_id", user.id).eq("is_active", true),
          supabase.from("supplement_logs").select("supplement_id").eq("user_id", user.id).gte("taken_at", dayStart).eq("status", "taken"),
          supabase.from("food_logs").select("meal_type, calories").eq("user_id", user.id).gte("consumed_at", dayStart),
          supabase.from("workout_sessions").select("name, started_at").eq("user_id", user.id).order("started_at", { ascending: false }).limit(1),
          supabase.from("glucose_readings").select("value_mgdl, recorded_at").eq("user_id", user.id).gte("recorded_at", dayStart).order("recorded_at", { ascending: false }),
          supabase.from("habits").select("id, name, category").eq("user_id", user.id).eq("is_active", true),
          supabase.from("habit_logs").select("habit_id").eq("user_id", user.id).eq("logged_date", todayStr),
          supabase.from("goals").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "active"),
        ]);

      if (profileRes.data) setProfile(profileRes.data);

      const metricMap = new Map<string, LatestMetric>();
      (metricsRes.data || []).forEach((m) => {
        if (!metricMap.has(m.metric_type)) {
          metricMap.set(m.metric_type, { metric_type: m.metric_type, value: Number(m.value), unit: m.unit, recorded_at: m.recorded_at });
        }
      });
      setLatestMetrics(Array.from(metricMap.values()));

      setWaterMl((waterRes.data || []).reduce((s, w) => s + (w.amount_ml || 0), 0));
      if (waterSetRes.data?.daily_goal_ml) setWaterGoal(waterSetRes.data.daily_goal_ml);

      const takenIds = new Set((suppLogsRes.data || []).map((l) => l.supplement_id));
      const allSupps = suppsRes.data || [];
      setSupps({
        total: allSupps.length,
        taken: allSupps.filter((s) => takenIds.has(s.id)).length,
        pending: allSupps.filter((s) => !takenIds.has(s.id)).map((s) => s.name),
      });

      setMeals(foodRes.data || []);
      setLastWorkout(workoutRes.data?.[0] || null);

      const gr = glucoseRes.data || [];
      if (gr.length > 0) {
        const inRange = Math.round((gr.filter((g) => g.value_mgdl >= 70 && g.value_mgdl <= 180).length / gr.length) * 100);
        setGlucose({ value: Number(gr[0].value_mgdl), recorded_at: gr[0].recorded_at, inRange });
      }

      const loggedHabitIds = new Set((habitLogsRes.data || []).map((l) => l.habit_id));
      setHabits((habitsRes.data || []).map((h) => ({ id: h.id, name: h.name, category: h.category, loggedToday: loggedHabitIds.has(h.id) })));
      setGoalCount(goalsRes.count || 0);

      setLoading(false);
    };
    load();
  }, [user, todayStr]);

  const metricOf = (t: string) => latestMetrics.find((m) => m.metric_type === t);

  const autoToday = useMemo(
    () => AUTO_METRICS.map((a) => ({ ...a, m: metricOf(a.type) })).filter((a) => a.m),
    [latestMetrics]
  );

  const lastSync = useMemo(() => {
    const times = autoToday.map((a) => new Date(a.m!.recorded_at).getTime());
    return times.length ? new Date(Math.max(...times)) : null;
  }, [autoToday]);

  const stable = useMemo(() => STABLE_METRICS.map((t) => ({ t, m: metricOf(t) })).filter((s) => s.m), [latestMetrics]);

  const weight = metricOf("weight")?.value ?? profile?.weight_kg ?? null;
  const height = profile?.height_cm ?? null;
  const bmi = weight && height ? +(weight / Math.pow(height / 100, 2)).toFixed(1) : null;

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  };

  const firstName = profile?.display_name?.split(" ")[0] || "there";
  const waterPercent = Math.min(100, Math.round((waterMl / waterGoal) * 100));
  const suppsPercent = supps.total > 0 ? Math.round((supps.taken / supps.total) * 100) : 0;
  const mealCalories = meals.reduce((s, m) => s + (m.calories || 0), 0);
  const mealTypes = Array.from(new Set(meals.map((m) => m.meal_type)));

  const anim = (i: number) => ({
    initial: { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.35, delay: Math.min(i, 8) * 0.05 },
  });

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-56 bg-muted rounded animate-pulse" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 bg-muted rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-40 bg-muted rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground">
          {greeting()}, {firstName} 👋
        </h1>
        <p className="text-muted-foreground mt-1">
          {format(new Date(), "EEEE, dd MMM")} · {autoToday.length > 0 ? "Wearable data is in — here's your day" : "Here's your day"}
        </p>
      </div>

      <PushPermissionBanner />

      {/* 1. Auto-synced wearable data */}
      <motion.div {...anim(0)}>
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <Activity className="w-4 h-4 text-primary" /> Synced from your watch
              </CardTitle>
              <Link to="/fitbit" className="text-xs text-primary flex items-center gap-1 hover:underline">
                <RefreshCw className="w-3 h-3" /> Sync
              </Link>
            </div>
            {lastSync && (
              <p className="text-xs text-muted-foreground">
                Last reading {formatDistanceToNowStrict(lastSync)} ago
                {!isToday(lastSync) && " · wear your watch & sync for today's data"}
              </p>
            )}
          </CardHeader>
          <CardContent>
            {autoToday.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No wearable data yet. <Link to="/fitbit" className="text-primary hover:underline">Connect Google Health →</Link>
              </p>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {autoToday.map(({ type, icon, label, fmt, m }) => (
                  <div key={type} className="bg-muted/50 rounded-lg p-3">
                    <p className="text-xs text-muted-foreground flex items-center gap-1">{icon} {label}</p>
                    <p className="text-lg font-bold text-foreground mt-1">
                      {fmt ? fmt(m!.value) : m!.value}{" "}
                      <span className="text-xs font-normal text-muted-foreground">{m!.unit}</span>
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      {isToday(new Date(m!.recorded_at)) ? "Today" : format(new Date(m!.recorded_at), "MMM dd")}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* 2. Glucose (only if CGM data exists) */}
      {glucose && (
        <motion.div {...anim(1)}>
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">🩸 Glucose today</CardTitle>
                <Link to="/glucose" className="text-xs text-primary flex items-center gap-1 hover:underline">
                  Details <ChevronRight className="w-3 h-3" />
                </Link>
              </div>
            </CardHeader>
            <CardContent className="flex items-center gap-6">
              <div>
                <p className="text-2xl font-display font-bold text-foreground">
                  {glucose.value} <span className="text-xs font-normal text-muted-foreground">mg/dL</span>
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {formatDistanceToNowStrict(new Date(glucose.recorded_at))} ago
                </p>
              </div>
              <div className="flex-1">
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-muted-foreground">Time in range (70–180)</span>
                  <span className="font-semibold text-foreground">{glucose.inRange}%</span>
                </div>
                <Progress value={glucose.inRange} className="h-2" />
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* 3. What still needs logging today */}
      <motion.div {...anim(2)}>
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2"><Pill className="w-4 h-4 text-success" /> Supplements</CardTitle>
                <Link to="/supplements" className="text-xs text-primary hover:underline">Log</Link>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {supps.total === 0 ? (
                <p className="text-sm text-muted-foreground">No active supplements.</p>
              ) : (
                <>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{supps.taken} of {supps.total} taken</span>
                    <span className="font-semibold text-foreground">{suppsPercent}%</span>
                  </div>
                  <Progress value={suppsPercent} className="h-2" />
                  {supps.pending.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {supps.pending.slice(0, 6).map((n) => (
                        <Badge key={n} variant="outline" className="text-xs">⬜ {n}</Badge>
                      ))}
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2"><Droplets className="w-4 h-4 text-primary" /> Water</CardTitle>
                <Link to="/water" className="text-xs text-primary hover:underline">Log</Link>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{(waterMl / 1000).toFixed(2)} L of {(waterGoal / 1000).toFixed(1)} L</span>
                <span className="font-semibold text-foreground">{waterPercent}%</span>
              </div>
              <Progress value={waterPercent} className="h-2" />
              <p className="text-[11px] text-muted-foreground">
                {waterMl >= waterGoal ? "Goal reached 🎉" : `${((waterGoal - waterMl) / 1000).toFixed(2)} L to go`}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2"><Utensils className="w-4 h-4 text-accent-foreground" /> Food today</CardTitle>
                <Link to="/food" className="text-xs text-primary hover:underline">Log</Link>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              {meals.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nothing logged yet today.</p>
              ) : (
                <>
                  <p className="text-lg font-bold text-foreground">
                    {Math.round(mealCalories)} <span className="text-xs font-normal text-muted-foreground">kcal · {meals.length} entries</span>
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {mealTypes.map((t) => (
                      <Badge key={t} variant="secondary" className="text-xs capitalize">{t.replace("_", " ")}</Badge>
                    ))}
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2"><Dumbbell className="w-4 h-4 text-streak" /> Gym</CardTitle>
                <Link to="/gym" className="text-xs text-primary hover:underline">Open</Link>
              </div>
            </CardHeader>
            <CardContent>
              {!lastWorkout ? (
                <p className="text-sm text-muted-foreground">No workouts logged yet.</p>
              ) : (
                <>
                  <p className="text-base font-semibold text-foreground">{lastWorkout.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {isToday(new Date(lastWorkout.started_at))
                      ? "Today 💪"
                      : `${formatDistanceToNowStrict(new Date(lastWorkout.started_at))} ago · rest day?`}
                  </p>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </motion.div>

      {/* 4. Body composition — changes rarely */}
      <motion.div {...anim(3)}>
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2"><Scale className="w-4 h-4 text-muted-foreground" /> Body & vitals</CardTitle>
              <Link to="/health-metrics" className="text-xs text-primary flex items-center gap-1 hover:underline">
                Update <ChevronRight className="w-3 h-3" />
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {weight && (
                <div className="bg-muted/40 rounded-lg p-3">
                  <p className="text-xs text-muted-foreground">⚖️ Weight</p>
                  <p className="text-lg font-bold text-foreground mt-1">{weight} <span className="text-xs font-normal text-muted-foreground">kg</span></p>
                  {metricOf("weight") && (
                    <p className="text-[10px] text-muted-foreground">{format(new Date(metricOf("weight")!.recorded_at), "MMM dd")}</p>
                  )}
                </div>
              )}
              {height && (
                <div className="bg-muted/40 rounded-lg p-3">
                  <p className="text-xs text-muted-foreground">📏 Height</p>
                  <p className="text-lg font-bold text-foreground mt-1">{height} <span className="text-xs font-normal text-muted-foreground">cm</span></p>
                  <p className="text-[10px] text-muted-foreground">Constant</p>
                </div>
              )}
              {bmi && (
                <div className="bg-muted/40 rounded-lg p-3">
                  <p className="text-xs text-muted-foreground">🧮 BMI</p>
                  <p className="text-lg font-bold text-foreground mt-1">{bmi}</p>
                  <p className="text-[10px] text-muted-foreground">
                    {bmi < 18.5 ? "Underweight" : bmi < 25 ? "Normal" : bmi < 30 ? "Overweight" : "Obese"}
                  </p>
                </div>
              )}
              {stable
                .filter((s) => s.t !== "weight" && s.t !== "bmi")
                .map(({ t, m }) => (
                  <div key={t} className="bg-muted/40 rounded-lg p-3">
                    <p className="text-xs text-muted-foreground capitalize">{t.replace("_", " ")}</p>
                    <p className="text-lg font-bold text-foreground mt-1">
                      {m!.value} <span className="text-xs font-normal text-muted-foreground">{m!.unit}</span>
                    </p>
                    <p className="text-[10px] text-muted-foreground">{format(new Date(m!.recorded_at), "MMM dd")}</p>
                  </div>
                ))}
              {!weight && !height && stable.length === 0 && (
                <p className="text-sm text-muted-foreground col-span-full">
                  No body measurements yet. <Link to="/health-metrics" className="text-primary hover:underline">Add weight →</Link>
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* 5. Habits & goals — only when in use */}
      {habits.length > 0 && (
        <motion.div {...anim(4)}>
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">🎯 Today's habits</CardTitle>
                <Link to="/habits" className="text-xs text-primary flex items-center gap-1 hover:underline">
                  View all <ChevronRight className="w-3 h-3" />
                </Link>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <Progress value={Math.round((habits.filter((h) => h.loggedToday).length / habits.length) * 100)} className="h-2" />
              <div className="flex flex-wrap gap-2">
                {habits.slice(0, 8).map((h) => (
                  <Badge key={h.id} variant={h.loggedToday ? "default" : "outline"} className="text-xs">
                    {h.name}{h.loggedToday && " ✓"}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {(habits.length === 0 || goalCount === 0) && (
        <p className="text-xs text-muted-foreground">
          Optional:{" "}
          {habits.length === 0 && <Link to="/habits" className="text-primary hover:underline">set up habits</Link>}
          {habits.length === 0 && goalCount === 0 && " · "}
          {goalCount === 0 && <Link to="/goals" className="text-primary hover:underline">set a goal</Link>}
        </p>
      )}

      <motion.div {...anim(5)}>
        <AchievementsBadges />
      </motion.div>
    </div>
  );
};

export default Dashboard;

import { useState, useEffect, useMemo, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { WaterBottle } from "@/components/water/WaterBottle";
import { ConfettiBurst } from "@/components/water/ConfettiBurst";
import { WaterSettingsDialog } from "@/components/water/WaterSettingsDialog";
import { getRandomQuote, getLevel, getNextLevel, waterLevels } from "@/lib/waterGamification";
import { motion, AnimatePresence } from "framer-motion";
import { Droplets, Flame, Trophy, Plus, Minus, Clock } from "lucide-react";
import { toast } from "sonner";
import { format, startOfDay, subDays, isEqual } from "date-fns";

const quickAmounts = [100, 200, 250, 500];

export default function Water() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [quote, setQuote] = useState(getRandomQuote());
  const [confettiKey, setConfettiKey] = useState(0);
  const [goalJustReached, setGoalJustReached] = useState(false);
  const [customAmount, setCustomAmount] = useState(150);

  // Rotate quote every 30s
  useEffect(() => {
    const interval = setInterval(() => setQuote(getRandomQuote()), 30000);
    return () => clearInterval(interval);
  }, []);

  // Fetch settings
  const { data: settings } = useQuery({
    queryKey: ["water-settings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("water_settings")
        .select("*")
        .eq("user_id", user!.id)
        .maybeSingle();
      if (error) throw error;
      if (!data) {
        // Create default settings
        const { data: newData, error: insertError } = await supabase
          .from("water_settings")
          .insert({ user_id: user!.id })
          .select()
          .single();
        if (insertError) throw insertError;
        return newData;
      }
      return data;
    },
    enabled: !!user,
  });

  // Fetch today's logs
  const todayStart = startOfDay(new Date()).toISOString();
  const { data: todayLogs = [] } = useQuery({
    queryKey: ["water-logs-today", todayStart],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("water_logs")
        .select("*")
        .eq("user_id", user!.id)
        .gte("logged_at", todayStart)
        .order("logged_at", { ascending: true });
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  // Fetch last 60 days for streak calculation
  const { data: recentLogs = [] } = useQuery({
    queryKey: ["water-logs-recent"],
    queryFn: async () => {
      const sixtyDaysAgo = subDays(new Date(), 60).toISOString();
      const { data, error } = await supabase
        .from("water_logs")
        .select("logged_at, amount_ml")
        .eq("user_id", user!.id)
        .gte("logged_at", sixtyDaysAgo)
        .order("logged_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const dailyGoal = settings?.daily_goal_ml ?? 3000;
  const todayTotal = todayLogs.reduce((sum, l) => sum + l.amount_ml, 0);
  const percentage = (todayTotal / dailyGoal) * 100;
  const goalReached = percentage >= 100;

  // Calculate streak
  const streak = useMemo(() => {
    if (!recentLogs.length) return 0;
    // Group by date and sum
    const dailyTotals = new Map<string, number>();
    for (const log of recentLogs) {
      const day = format(new Date(log.logged_at), "yyyy-MM-dd");
      dailyTotals.set(day, (dailyTotals.get(day) || 0) + log.amount_ml);
    }

    let count = 0;
    // Check if today counts (include today if goal met)
    const today = format(new Date(), "yyyy-MM-dd");
    const todayAmount = dailyTotals.get(today) || 0;
    let checkDate = todayAmount >= dailyGoal ? new Date() : subDays(new Date(), 1);

    for (let i = 0; i < 60; i++) {
      const dateStr = format(checkDate, "yyyy-MM-dd");
      const total = dailyTotals.get(dateStr) || 0;
      if (total >= dailyGoal) {
        count++;
        checkDate = subDays(checkDate, 1);
      } else {
        break;
      }
    }
    return count;
  }, [recentLogs, dailyGoal]);

  const level = getLevel(streak);
  const nextLevel = getNextLevel(streak);

  // Log water mutation
  const logWater = useMutation({
    mutationFn: async (amount_ml: number) => {
      const { error } = await supabase
        .from("water_logs")
        .insert({ user_id: user!.id, amount_ml });
      if (error) throw error;
    },
    onSuccess: (_, amount) => {
      queryClient.invalidateQueries({ queryKey: ["water-logs-today"] });
      queryClient.invalidateQueries({ queryKey: ["water-logs-recent"] });

      const newTotal = todayTotal + amount;
      if (newTotal >= dailyGoal && todayTotal < dailyGoal) {
        setGoalJustReached(true);
        setConfettiKey((k) => k + 1);
        toast.success("🎉 Daily goal reached! You're amazing!");
      } else {
        toast.success(`+${amount}ml logged! 💧`);
      }
    },
    onError: () => toast.error("Failed to log water"),
  });

  // Update settings mutation
  const updateSettings = useMutation({
    mutationFn: async (newSettings: any) => {
      const { error } = await supabase
        .from("water_settings")
        .update(newSettings)
        .eq("user_id", user!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["water-settings"] });
      toast.success("Settings saved!");
    },
  });

  // Delete last log
  const undoLast = useMutation({
    mutationFn: async () => {
      if (!todayLogs.length) return;
      const lastLog = todayLogs[todayLogs.length - 1];
      const { error } = await supabase
        .from("water_logs")
        .delete()
        .eq("id", lastLog.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["water-logs-today"] });
      queryClient.invalidateQueries({ queryKey: ["water-logs-recent"] });
      toast.info("Last entry removed");
    },
  });

  return (
    <div className="space-y-6 pb-24 md:pb-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Water Tracker 💧</h1>
          <p className="text-muted-foreground text-sm">Stay hydrated, stay healthy</p>
        </div>
        {settings && (
          <WaterSettingsDialog
            settings={{
              daily_goal_ml: settings.daily_goal_ml,
              reminder_interval_minutes: settings.reminder_interval_minutes,
              reminder_start_time: settings.reminder_start_time,
              reminder_end_time: settings.reminder_end_time,
              reminders_enabled: settings.reminders_enabled,
            }}
            onSave={(s) => updateSettings.mutate(s)}
          />
        )}
      </div>

      {/* Level & Streak */}
      <div className="flex items-center gap-3">
        <Badge variant="secondary" className="text-sm px-3 py-1">
          {level.emoji} {level.name}
        </Badge>
        {streak > 0 && (
          <motion.div
            className="flex items-center gap-1 text-sm font-semibold"
            style={{ color: "hsl(var(--streak))" }}
            animate={{ scale: [1, 1.1, 1] }}
            transition={{ duration: 0.5, repeat: Infinity, repeatDelay: 3 }}
          >
            <Flame className="w-4 h-4" />
            {streak} day streak!
          </motion.div>
        )}
        {nextLevel && (
          <span className="text-xs text-muted-foreground">
            {nextLevel.minDays - streak} days to {nextLevel.emoji} {nextLevel.name}
          </span>
        )}
      </div>

      {/* Bottle + Stats */}
      <Card className="relative overflow-hidden">
        <ConfettiBurst key={confettiKey} trigger={goalJustReached} />
        <CardContent className="pt-6 flex flex-col items-center gap-6">
          <WaterBottle percentage={percentage} goalReached={goalReached} />

          {/* Amount display */}
          <div className="text-center">
            <p className="text-3xl font-bold font-display">
              {todayTotal} <span className="text-lg text-muted-foreground">/ {dailyGoal} ml</span>
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              {goalReached
                ? "🎉 Goal reached! Keep sipping!"
                : `${dailyGoal - todayTotal} ml remaining`}
            </p>
          </div>

          {/* Quick add buttons */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {quickAmounts.map((amount) => (
              <Button
                key={amount}
                variant="outline"
                size="sm"
                onClick={() => logWater.mutate(amount)}
                disabled={logWater.isPending}
                className="min-w-[80px]"
              >
                <Plus className="w-3 h-3 mr-1" />
                {amount}ml
              </Button>
            ))}
          </div>

          {/* Custom amount */}
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCustomAmount(Math.max(50, customAmount - 50))}
            >
              <Minus className="w-4 h-4" />
            </Button>
            <Button
              variant="default"
              onClick={() => logWater.mutate(customAmount)}
              disabled={logWater.isPending}
              className="min-w-[120px]"
            >
              <Droplets className="w-4 h-4 mr-2" />
              {customAmount}ml
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCustomAmount(Math.min(2000, customAmount + 50))}
            >
              <Plus className="w-4 h-4" />
            </Button>
          </div>

          {/* Undo */}
          {todayLogs.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground text-xs"
              onClick={() => undoLast.mutate()}
            >
              Undo last entry
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Motivational Quote */}
      <AnimatePresence mode="wait">
        <motion.div
          key={quote.text}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.4 }}
        >
          <Card className="bg-primary/5 border-primary/20">
            <CardContent className="py-4 text-center">
              <p className="text-sm italic text-foreground">"{quote.text}"</p>
              {quote.author && (
                <p className="text-xs text-muted-foreground mt-1">— {quote.author}</p>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </AnimatePresence>

      {/* Today's Timeline */}
      {todayLogs.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="w-4 h-4" />
              Today's Log
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {todayLogs.map((log, i) => (
                <motion.div
                  key={log.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="flex items-center justify-between text-sm py-1.5 border-b border-border/50 last:border-0"
                >
                  <span className="text-muted-foreground">
                    {format(new Date(log.logged_at), "h:mm a")}
                  </span>
                  <span className="font-medium">💧 {log.amount_ml}ml</span>
                </motion.div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Level Progress */}
      {nextLevel && (
        <Card>
          <CardContent className="py-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium">{level.emoji} {level.name}</span>
              <span className="text-sm font-medium">{nextLevel.emoji} {nextLevel.name}</span>
            </div>
            <div className="relative h-3 bg-secondary rounded-full overflow-hidden">
              <motion.div
                className="absolute inset-y-0 left-0 bg-primary rounded-full"
                initial={{ width: 0 }}
                animate={{
                  width: `${((streak - (waterLevels.find(l => l.name === level.name)?.minDays ?? 0)) / (nextLevel.minDays - (waterLevels.find(l => l.name === level.name)?.minDays ?? 0))) * 100}%`,
                }}
                transition={{ type: "spring", stiffness: 50 }}
              />
            </div>
            <p className="text-xs text-muted-foreground mt-1 text-center">
              {nextLevel.minDays - streak} more days to level up!
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

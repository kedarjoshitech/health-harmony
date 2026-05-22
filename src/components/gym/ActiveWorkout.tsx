import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Trophy, Plus, Check, X, Timer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { estimate1RM } from "@/lib/gymPresets";

interface ActiveWorkoutProps {
  sessionId: string;
  templateId: string | null;
  onFinish: () => void;
}

type TemplateExercise = {
  id: string;
  exercise_id: string;
  display_order: number;
  target_sets: number;
  target_reps: number;
  rest_seconds: number;
  exercises: { id: string; name: string; muscle_group: string };
};

type WorkoutSet = {
  id: string;
  exercise_id: string;
  set_number: number;
  reps: number;
  weight_kg: number;
  rpe: number | null;
  is_warmup: boolean;
};

export function ActiveWorkout({ sessionId, templateId, onFinish }: ActiveWorkoutProps) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [restTimer, setRestTimer] = useState<number | null>(null);

  useEffect(() => {
    if (restTimer === null || restTimer <= 0) return;
    const t = setTimeout(() => setRestTimer((r) => (r === null ? null : r - 1)), 1000);
    return () => clearTimeout(t);
  }, [restTimer]);

  const { data: templateExercises = [] } = useQuery({
    queryKey: ["template-exercises", templateId],
    queryFn: async () => {
      if (!templateId) return [];
      const { data, error } = await (supabase as any)
        .from("workout_template_exercises")
        .select("*, exercises(id, name, muscle_group)")
        .eq("template_id", templateId)
        .order("display_order");
      if (error) throw error;
      return (data ?? []) as TemplateExercise[];
    },
    enabled: !!templateId,
  });

  const { data: sets = [] } = useQuery({
    queryKey: ["session-sets", sessionId],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("workout_sets")
        .select("*")
        .eq("session_id", sessionId)
        .order("logged_at");
      if (error) throw error;
      return (data ?? []) as WorkoutSet[];
    },
  });

  const { data: lastSets = {} } = useQuery({
    queryKey: ["last-sets", user?.id, templateId],
    queryFn: async () => {
      if (!templateExercises.length) return {};
      const ids = templateExercises.map((t) => t.exercise_id);
      const { data, error } = await (supabase as any)
        .from("workout_sets")
        .select("exercise_id, weight_kg, reps, logged_at")
        .eq("user_id", user!.id)
        .neq("session_id", sessionId)
        .in("exercise_id", ids)
        .order("logged_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      const out: Record<string, { weight: number; reps: number }> = {};
      for (const r of data ?? []) {
        if (!out[r.exercise_id]) out[r.exercise_id] = { weight: r.weight_kg, reps: r.reps };
      }
      return out;
    },
    enabled: templateExercises.length > 0,
  });

  const addSet = useMutation({
    mutationFn: async (vars: { exercise_id: string; reps: number; weight_kg: number; set_number: number; rest: number }) => {
      const { error } = await (supabase as any).from("workout_sets").insert({
        user_id: user!.id,
        session_id: sessionId,
        exercise_id: vars.exercise_id,
        set_number: vars.set_number,
        reps: vars.reps,
        weight_kg: vars.weight_kg,
      });
      if (error) throw error;
      setRestTimer(vars.rest);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["session-sets", sessionId] });
      qc.invalidateQueries({ queryKey: ["personal-records"] });
      toast.success("Set logged 💪");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteSet = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from("workout_sets").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["session-sets", sessionId] }),
  });

  const finishSession = useMutation({
    mutationFn: async () => {
      const start = await (supabase as any).from("workout_sessions").select("started_at").eq("id", sessionId).single();
      const startedAt = new Date(start.data.started_at).getTime();
      const duration = Math.max(1, Math.round((Date.now() - startedAt) / 60000));
      const { error } = await (supabase as any)
        .from("workout_sessions")
        .update({ ended_at: new Date().toISOString(), duration_minutes: duration })
        .eq("id", sessionId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Workout complete! 🏆");
      qc.invalidateQueries({ queryKey: ["workout-sessions"] });
      onFinish();
    },
  });

  const totalVolume = sets.reduce((sum, s) => sum + s.weight_kg * s.reps, 0);

  return (
    <div className="space-y-4">
      {restTimer !== null && restTimer > 0 && (
        <Card className="border-primary bg-primary/5">
          <CardContent className="flex items-center justify-between py-3">
            <div className="flex items-center gap-2">
              <Timer className="h-5 w-5 text-primary animate-pulse" />
              <span className="font-mono text-2xl font-bold">{restTimer}s</span>
              <span className="text-sm text-muted-foreground">rest</span>
            </div>
            <Button size="sm" variant="ghost" onClick={() => setRestTimer(null)}>Skip</Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base">Total volume</CardTitle>
            <p className="text-2xl font-bold">{Math.round(totalVolume)} kg</p>
          </div>
          <Button onClick={() => finishSession.mutate()} className="gap-2">
            <Check className="h-4 w-4" /> Finish workout
          </Button>
        </CardHeader>
      </Card>

      {templateExercises.map((te) => {
        const exSets = sets.filter((s) => s.exercise_id === te.exercise_id);
        const last = lastSets[te.exercise_id];
        return (
          <ExerciseLogger
            key={te.id}
            exercise={te}
            sets={exSets}
            lastSet={last}
            onAdd={(reps, weight) =>
              addSet.mutate({
                exercise_id: te.exercise_id,
                reps,
                weight_kg: weight,
                set_number: exSets.length + 1,
                rest: te.rest_seconds,
              })
            }
            onDelete={(id) => deleteSet.mutate(id)}
          />
        );
      })}
    </div>
  );
}

function ExerciseLogger({
  exercise,
  sets,
  lastSet,
  onAdd,
  onDelete,
}: {
  exercise: TemplateExercise;
  sets: WorkoutSet[];
  lastSet?: { weight: number; reps: number };
  onAdd: (reps: number, weight: number) => void;
  onDelete: (id: string) => void;
}) {
  const [reps, setReps] = useState<number>(lastSet?.reps ?? exercise.target_reps);
  const [weight, setWeight] = useState<number>(lastSet?.weight ?? 0);

  useEffect(() => {
    if (lastSet) {
      setReps(lastSet.reps);
      setWeight(lastSet.weight);
    }
  }, [lastSet]);

  const progress = lastSet && weight > lastSet.weight;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-base">{exercise.exercises.name}</CardTitle>
            <p className="text-xs text-muted-foreground capitalize">
              {exercise.exercises.muscle_group} · Target {exercise.target_sets}×{exercise.target_reps}
            </p>
          </div>
          {lastSet && (
            <Badge variant="outline" className="text-xs">
              Last: {lastSet.weight}kg × {lastSet.reps}
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {sets.length > 0 && (
          <div className="space-y-1">
            {sets.map((s, i) => (
              <div key={s.id} className="flex items-center justify-between text-sm bg-muted/40 rounded px-3 py-1.5">
                <span className="font-medium">Set {i + 1}</span>
                <span className="font-mono">{s.weight_kg}kg × {s.reps}</span>
                <span className="text-xs text-muted-foreground">~{estimate1RM(s.weight_kg, s.reps)}kg 1RM</span>
                <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => onDelete(s.id)}>
                  <X className="h-3 w-3" />
                </Button>
              </div>
            ))}
          </div>
        )}
        <div className="grid grid-cols-[1fr_1fr_auto] gap-2 items-end">
          <div>
            <Label className="text-xs">Weight (kg)</Label>
            <Input type="number" step="0.5" min="0" value={weight} onChange={(e) => setWeight(parseFloat(e.target.value) || 0)} />
          </div>
          <div>
            <Label className="text-xs">Reps</Label>
            <Input type="number" min="0" value={reps} onChange={(e) => setReps(parseInt(e.target.value) || 0)} />
          </div>
          <Button onClick={() => onAdd(reps, weight)} disabled={reps <= 0 || weight <= 0} className="gap-1">
            <Plus className="h-4 w-4" /> Set
          </Button>
        </div>
        {progress && (
          <div className="flex items-center gap-1 text-xs text-primary">
            <Trophy className="h-3 w-3" /> Progressive overload! +{(weight - lastSet!.weight).toFixed(1)}kg
          </div>
        )}
      </CardContent>
    </Card>
  );
}

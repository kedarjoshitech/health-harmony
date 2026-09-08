import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Dumbbell, Play, Plus, Trophy, History, LineChart as LineIcon, Sparkles, Medal } from "lucide-react";
import { toast } from "sonner";
import { format, formatDistanceToNow } from "date-fns";
import { ActiveWorkout } from "@/components/gym/ActiveWorkout";
import { ExerciseProgressChart } from "@/components/gym/ExerciseProgressChart";
import GymAchievements from "@/components/gym/GymAchievements";

import { PRESET_TEMPLATES, MUSCLE_GROUPS } from "@/lib/gymPresets";

export default function Gym() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [activeSession, setActiveSession] = useState<{ id: string; templateId: string | null } | null>(null);
  const [tab, setTab] = useState("workouts");

  // Fetch templates
  const { data: templates = [], isLoading: tplLoading } = useQuery({
    queryKey: ["workout-templates"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("workout_templates")
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at");
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
  });

  // Seed presets if no templates
  const seedPresets = useMutation({
    mutationFn: async () => {
      // Insert exercises (deduped)
      const allEx = new Map<string, { name: string; muscle_group: string; equipment?: string }>();
      for (const t of PRESET_TEMPLATES) for (const e of t.exercises) allEx.set(e.name, e);
      const exRows = Array.from(allEx.values()).map((e) => ({
        user_id: user!.id,
        name: e.name,
        muscle_group: e.muscle_group,
        equipment: e.equipment,
        is_preset: true,
      }));
      const { data: ex, error: exErr } = await (supabase as any)
        .from("exercises")
        .insert(exRows)
        .select("id, name");
      if (exErr) throw exErr;
      const byName = new Map<string, string>(ex.map((r: any) => [r.name, r.id]));

      for (const t of PRESET_TEMPLATES) {
        const { data: tpl, error: tplErr } = await (supabase as any)
          .from("workout_templates")
          .insert({ user_id: user!.id, name: t.name, split_type: t.split_type, description: t.description })
          .select()
          .single();
        if (tplErr) throw tplErr;
        const rows = t.exercises.map((e, i) => ({
          user_id: user!.id,
          template_id: tpl.id,
          exercise_id: byName.get(e.name)!,
          display_order: i,
          target_sets: e.target_sets,
          target_reps: e.target_reps,
          rest_seconds: e.rest_seconds,
        }));
        const { error: tplxErr } = await (supabase as any).from("workout_template_exercises").insert(rows);
        if (tplxErr) throw tplxErr;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["workout-templates"] });
      toast.success("Push / Pull / Legs templates added!");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const startSession = useMutation({
    mutationFn: async (tpl: any) => {
      const { data, error } = await (supabase as any)
        .from("workout_sessions")
        .insert({ user_id: user!.id, template_id: tpl.id, name: tpl.name })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data, tpl) => {
      setActiveSession({ id: data.id, templateId: tpl.id });
      setTab("active");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // Sessions history
  const { data: sessions = [] } = useQuery({
    queryKey: ["workout-sessions"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("workout_sessions")
        .select("*")
        .eq("user_id", user!.id)
        .not("ended_at", "is", null)
        .order("started_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
  });

  // PRs
  const { data: prs = [] } = useQuery({
    queryKey: ["personal-records"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("personal_records")
        .select("*, exercises(name, muscle_group)")
        .eq("user_id", user!.id)
        .eq("record_type", "est_1rm")
        .order("value", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
  });

  // Exercises for progress charts
  const { data: exercises = [] } = useQuery({
    queryKey: ["exercises"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("exercises")
        .select("*")
        .eq("user_id", user!.id)
        .order("name");
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
  });

  const splitColor: Record<string, string> = {
    push: "bg-red-500/10 text-red-500 border-red-500/20",
    pull: "bg-blue-500/10 text-blue-500 border-blue-500/20",
    legs: "bg-green-500/10 text-green-500 border-green-500/20",
    custom: "bg-muted text-muted-foreground",
  };

  return (
    <div className="container mx-auto p-4 md:p-6 pb-24 md:pb-6 space-y-6 max-w-5xl">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-display font-bold flex items-center gap-2">
            <Dumbbell className="h-7 w-7 text-primary" /> Gym Tracker
          </h1>
          <p className="text-sm text-muted-foreground">Log lifts, track PRs, see progressive overload</p>
        </div>
        <NewTemplateDialog exercises={exercises} />
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="grid grid-cols-5 w-full">
          <TabsTrigger value="workouts"><Dumbbell className="h-4 w-4 mr-1 md:mr-2" /><span className="hidden md:inline">Workouts</span></TabsTrigger>
          <TabsTrigger value="active" disabled={!activeSession}><Play className="h-4 w-4 mr-1 md:mr-2" /><span className="hidden md:inline">Active</span></TabsTrigger>
          <TabsTrigger value="prs"><Trophy className="h-4 w-4 mr-1 md:mr-2" /><span className="hidden md:inline">PRs</span></TabsTrigger>
          <TabsTrigger value="achievements"><Medal className="h-4 w-4 mr-1 md:mr-2" /><span className="hidden md:inline">Achievements</span></TabsTrigger>
          <TabsTrigger value="progress"><LineIcon className="h-4 w-4 mr-1 md:mr-2" /><span className="hidden md:inline">Progress</span></TabsTrigger>
        </TabsList>


        <TabsContent value="workouts" className="space-y-4 mt-4">
          {!tplLoading && templates.length === 0 && (
            <Card className="border-dashed">
              <CardContent className="py-8 text-center space-y-3">
                <Sparkles className="h-8 w-8 mx-auto text-primary" />
                <div>
                  <p className="font-semibold">No templates yet</p>
                  <p className="text-sm text-muted-foreground">Start with Push / Pull / Legs presets</p>
                </div>
                <Button onClick={() => seedPresets.mutate()} disabled={seedPresets.isPending}>
                  Add PPL Templates
                </Button>
              </CardContent>
            </Card>
          )}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {templates.map((t: any) => (
              <Card key={t.id} className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <CardTitle className="text-lg">{t.name}</CardTitle>
                    <Badge variant="outline" className={splitColor[t.split_type] ?? splitColor.custom}>
                      {t.split_type}
                    </Badge>
                  </div>
                  {t.description && <p className="text-sm text-muted-foreground">{t.description}</p>}
                </CardHeader>
                <CardContent>
                  <Button className="w-full gap-2" onClick={() => startSession.mutate(t)} disabled={startSession.isPending}>
                    <Play className="h-4 w-4" /> Start Workout
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader className="flex flex-row items-center gap-2">
              <History className="h-5 w-5 text-muted-foreground" />
              <CardTitle className="text-base">Recent Workouts</CardTitle>
            </CardHeader>
            <CardContent>
              {sessions.length === 0 ? (
                <p className="text-sm text-muted-foreground">No workouts logged yet.</p>
              ) : (
                <div className="space-y-2">
                  {sessions.slice(0, 8).map((s: any) => (
                    <div key={s.id} className="flex items-center justify-between text-sm py-2 border-b last:border-0">
                      <div>
                        <p className="font-medium">{s.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(s.started_at), { addSuffix: true })}
                        </p>
                      </div>
                      <Badge variant="secondary">{s.duration_minutes ?? "—"} min</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="active" className="mt-4">
          {activeSession ? (
            <ActiveWorkout
              sessionId={activeSession.id}
              templateId={activeSession.templateId}
              onFinish={() => {
                setActiveSession(null);
                setTab("workouts");
              }}
            />
          ) : (
            <p className="text-sm text-muted-foreground text-center py-8">No active workout. Start one from Workouts tab.</p>
          )}
        </TabsContent>

        <TabsContent value="prs" className="mt-4 space-y-3">
          {prs.length === 0 ? (
            <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">No PRs yet — log some sets to set records!</CardContent></Card>
          ) : (
            prs.map((pr: any) => (
              <Card key={pr.id}>
                <CardContent className="flex items-center justify-between py-4">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-gradient-to-br from-yellow-400 to-amber-600 flex items-center justify-center">
                      <Trophy className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <p className="font-semibold">{pr.exercises?.name}</p>
                      <p className="text-xs text-muted-foreground capitalize">{pr.exercises?.muscle_group} · {format(new Date(pr.achieved_at), "MMM d, yyyy")}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-bold">{pr.value.toFixed(1)} kg</p>
                    <p className="text-xs text-muted-foreground">{pr.weight_kg}kg × {pr.reps}</p>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="achievements" className="mt-4">
          <GymAchievements />
        </TabsContent>



        <TabsContent value="progress" className="mt-4 grid gap-4 md:grid-cols-2">
          {exercises.length === 0 ? (
            <p className="text-sm text-muted-foreground col-span-full text-center py-8">No exercises yet.</p>
          ) : (
            exercises.map((e: any) => <ExerciseProgressChart key={e.id} exerciseId={e.id} exerciseName={e.name} />)
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function NewTemplateDialog({ exercises }: { exercises: any[] }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [splitType, setSplitType] = useState("custom");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  // New exercise inline
  const [newExName, setNewExName] = useState("");
  const [newExGroup, setNewExGroup] = useState("chest");

  const addExercise = useMutation({
    mutationFn: async () => {
      if (!newExName.trim()) throw new Error("Name required");
      const { error } = await (supabase as any).from("exercises").insert({
        user_id: user!.id,
        name: newExName.trim(),
        muscle_group: newExGroup,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setNewExName("");
      qc.invalidateQueries({ queryKey: ["exercises"] });
      toast.success("Exercise added");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const createTemplate = useMutation({
    mutationFn: async () => {
      if (!name.trim()) throw new Error("Template name required");
      if (selected.size === 0) throw new Error("Pick at least one exercise");
      const { data: tpl, error } = await (supabase as any)
        .from("workout_templates")
        .insert({ user_id: user!.id, name: name.trim(), split_type: splitType })
        .select()
        .single();
      if (error) throw error;
      const rows = Array.from(selected).map((eid, i) => ({
        user_id: user!.id,
        template_id: tpl.id,
        exercise_id: eid,
        display_order: i,
        target_sets: 3,
        target_reps: 10,
        rest_seconds: 90,
      }));
      const { error: e2 } = await (supabase as any).from("workout_template_exercises").insert(rows);
      if (e2) throw e2;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["workout-templates"] });
      toast.success("Template created");
      setOpen(false);
      setName("");
      setSelected(new Set());
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggle = (id: string) => {
    const next = new Set(selected);
    next.has(id) ? next.delete(id) : next.add(id);
    setSelected(next);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2"><Plus className="h-4 w-4" /> New Template</Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Create Workout Template</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Template name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Upper Body A" />
          </div>
          <div>
            <Label>Split type</Label>
            <Select value={splitType} onValueChange={setSplitType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="push">Push</SelectItem>
                <SelectItem value="pull">Pull</SelectItem>
                <SelectItem value="legs">Legs</SelectItem>
                <SelectItem value="custom">Custom</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2 border rounded-lg p-3 bg-muted/30">
            <Label className="text-xs">Quick-add new exercise</Label>
            <div className="grid grid-cols-[1fr_auto_auto] gap-2">
              <Input value={newExName} onChange={(e) => setNewExName(e.target.value)} placeholder="Exercise name" />
              <Select value={newExGroup} onValueChange={setNewExGroup}>
                <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {MUSCLE_GROUPS.map((m) => <SelectItem key={m} value={m} className="capitalize">{m}</SelectItem>)}
                </SelectContent>
              </Select>
              <Button size="icon" variant="secondary" onClick={() => addExercise.mutate()}><Plus className="h-4 w-4" /></Button>
            </div>
          </div>

          <div>
            <Label>Select exercises ({selected.size})</Label>
            <div className="border rounded-lg max-h-64 overflow-y-auto divide-y">
              {exercises.map((e: any) => (
                <label key={e.id} className="flex items-center gap-3 p-2 hover:bg-muted/40 cursor-pointer">
                  <Checkbox checked={selected.has(e.id)} onCheckedChange={() => toggle(e.id)} />
                  <div className="flex-1">
                    <p className="text-sm font-medium">{e.name}</p>
                    <p className="text-xs text-muted-foreground capitalize">{e.muscle_group}</p>
                  </div>
                </label>
              ))}
              {exercises.length === 0 && (
                <p className="text-sm text-muted-foreground p-4 text-center">Add an exercise above to get started.</p>
              )}
            </div>
          </div>

          <Button className="w-full" onClick={() => createTemplate.mutate()} disabled={createTemplate.isPending}>
            Create Template
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

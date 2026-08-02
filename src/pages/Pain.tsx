import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { format, subDays } from "date-fns";
import { Activity, Plus, Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

const BODY_PARTS = [
  "Neck", "Shoulder", "Upper Back", "Lower Back", "Elbow", "Wrist", "Hand / Fingers",
  "Hip", "Knee", "Ankle", "Foot / Toes", "Jaw", "Whole Body",
];

const SIDES = ["Left", "Right", "Both", "Center"];

const PAIN_TYPES = ["Aching", "Stiffness", "Burning", "Sharp / Stabbing", "Throbbing", "Swelling", "Tingling / Numbness"];

const ACTIONS = [
  "Painkiller", "Anti-inflammatory", "Topical gel / spray", "Hot compress", "Cold compress",
  "Rest", "Stretching", "Physiotherapy", "Massage", "Support brace", "Doctor visit", "Nothing",
];

interface PainLog {
  id: string;
  body_part: string;
  side: string | null;
  pain_level: number;
  pain_type: string | null;
  triggers: string | null;
  action_taken: string[];
  medication: string | null;
  relief_level: number | null;
  duration_minutes: number | null;
  notes: string | null;
  occurred_at: string;
}

const levelColor = (n: number) =>
  n >= 8 ? "bg-destructive/15 text-destructive" : n >= 5 ? "bg-amber-500/15 text-amber-600" : "bg-primary/10 text-primary";

const Pain = () => {
  const { user } = useAuth();
  const [logs, setLogs] = useState<PainLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);

  const [bodyPart, setBodyPart] = useState("");
  const [side, setSide] = useState("");
  const [level, setLevel] = useState([5]);
  const [painType, setPainType] = useState("");
  const [triggers, setTriggers] = useState("");
  const [actions, setActions] = useState<string[]>([]);
  const [medication, setMedication] = useState("");
  const [relief, setRelief] = useState([0]);
  const [duration, setDuration] = useState("");
  const [notes, setNotes] = useState("");

  const fetchLogs = async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from("pain_logs")
      .select("*")
      .eq("user_id", user.id)
      .order("occurred_at", { ascending: false })
      .limit(200);
    if (error) toast.error("Failed to load pain logs");
    else setLogs((data as PainLog[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const reset = () => {
    setBodyPart(""); setSide(""); setLevel([5]); setPainType(""); setTriggers("");
    setActions([]); setMedication(""); setRelief([0]); setDuration(""); setNotes("");
  };

  const toggleAction = (a: string) =>
    setActions((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));

  const handleSave = async () => {
    if (!user || !bodyPart) return;
    const { error } = await supabase.from("pain_logs").insert({
      user_id: user.id,
      body_part: bodyPart,
      side: side || null,
      pain_level: level[0],
      pain_type: painType || null,
      triggers: triggers || null,
      action_taken: actions,
      medication: medication || null,
      relief_level: relief[0] || null,
      duration_minutes: duration ? parseInt(duration, 10) : null,
      notes: notes || null,
    });
    if (error) {
      toast.error("Failed to save entry");
      return;
    }
    toast.success("Pain episode logged");
    reset();
    setOpen(false);
    fetchLogs();
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("pain_logs").delete().eq("id", id);
    if (error) toast.error("Failed to delete");
    else {
      setLogs((prev) => prev.filter((l) => l.id !== id));
      toast.success("Deleted");
    }
  };

  const last30 = useMemo(() => {
    const cutoff = subDays(new Date(), 30);
    return logs.filter((l) => new Date(l.occurred_at) >= cutoff);
  }, [logs]);

  const chartData = useMemo(
    () =>
      [...last30]
        .reverse()
        .map((l) => ({ date: format(new Date(l.occurred_at), "MMM dd"), level: l.pain_level })),
    [last30],
  );

  const topParts = useMemo(() => {
    const counts: Record<string, number> = {};
    last30.forEach((l) => { counts[l.body_part] = (counts[l.body_part] || 0) + 1; });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 4);
  }, [last30]);

  const avgLevel = last30.length
    ? (last30.reduce((s, l) => s + l.pain_level, 0) / last30.length).toFixed(1)
    : "—";

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground">Pain &amp; Arthritis</h1>
          <p className="text-muted-foreground mt-1">Log flare-ups, body part, intensity &amp; what helped</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-2 shrink-0">
              <Plus className="w-4 h-4" /> Log Pain
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Log a pain episode</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-2">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Body part</Label>
                  <Select value={bodyPart} onValueChange={setBodyPart}>
                    <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                    <SelectContent>
                      {BODY_PARTS.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Side</Label>
                  <Select value={side} onValueChange={setSide}>
                    <SelectTrigger><SelectValue placeholder="Optional" /></SelectTrigger>
                    <SelectContent>
                      {SIDES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Pain level: <span className="font-bold text-foreground">{level[0]}</span> / 10</Label>
                <Slider value={level} onValueChange={setLevel} min={1} max={10} step={1} />
              </div>

              <div className="space-y-2">
                <Label>Type of pain</Label>
                <Select value={painType} onValueChange={setPainType}>
                  <SelectTrigger><SelectValue placeholder="Optional" /></SelectTrigger>
                  <SelectContent>
                    {PAIN_TYPES.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Action taken</Label>
                <div className="flex flex-wrap gap-2">
                  {ACTIONS.map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => toggleAction(a)}
                      className={`px-3 py-1.5 rounded-full text-xs border transition-colors ${
                        actions.includes(a)
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-background text-muted-foreground border-border"
                      }`}
                    >
                      {a}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Medicine / painkiller</Label>
                  <Input placeholder="e.g. Ibuprofen 400mg" value={medication} onChange={(e) => setMedication(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Duration (minutes)</Label>
                  <Input type="number" placeholder="e.g. 120" value={duration} onChange={(e) => setDuration(e.target.value)} />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Relief after action: <span className="font-bold text-foreground">{relief[0]}</span> / 10</Label>
                <Slider value={relief} onValueChange={setRelief} min={0} max={10} step={1} />
              </div>

              <div className="space-y-2">
                <Label>Possible trigger</Label>
                <Input placeholder="e.g. cold weather, long standing, stress" value={triggers} onChange={(e) => setTriggers(e.target.value)} />
              </div>

              <div className="space-y-2">
                <Label>Notes</Label>
                <Textarea rows={2} placeholder="Anything else..." value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>

              <Button className="w-full" onClick={handleSave} disabled={!bodyPart}>Save entry</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card><CardContent className="py-4">
          <p className="text-xs text-muted-foreground">Episodes (30d)</p>
          <p className="text-2xl font-bold text-foreground">{last30.length}</p>
        </CardContent></Card>
        <Card><CardContent className="py-4">
          <p className="text-xs text-muted-foreground">Avg pain level</p>
          <p className="text-2xl font-bold text-foreground">{avgLevel}</p>
        </CardContent></Card>
        <Card className="col-span-2"><CardContent className="py-4">
          <p className="text-xs text-muted-foreground mb-2">Most affected areas</p>
          <div className="flex flex-wrap gap-2">
            {topParts.length === 0 ? (
              <span className="text-sm text-muted-foreground">No data yet</span>
            ) : topParts.map(([p, c]) => (
              <Badge key={p} variant="secondary">{p} · {c}</Badge>
            ))}
          </div>
        </CardContent></Card>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Activity className="w-4 h-4 text-primary" /> Pain trend (last 30 days)
          </CardTitle>
        </CardHeader>
        <CardContent className="h-[220px]">
          {chartData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
              No entries in the last 30 days
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis domain={[0, 10]} tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                <Line type="monotone" dataKey="level" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-muted-foreground">History</h2>
        {loading ? (
          <p className="text-muted-foreground text-sm py-6 text-center">Loading...</p>
        ) : logs.length === 0 ? (
          <Card><CardContent className="py-8 text-center text-muted-foreground">
            No pain logged yet — tap "Log Pain" when a flare-up happens.
          </CardContent></Card>
        ) : (
          logs.map((l) => (
            <Card key={l.id}>
              <CardContent className="py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-sm text-foreground">
                        {l.body_part}{l.side ? ` (${l.side})` : ""}
                      </span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${levelColor(l.pain_level)}`}>
                        {l.pain_level}/10
                      </span>
                      {l.pain_type && <Badge variant="outline" className="text-[10px]">{l.pain_type}</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {format(new Date(l.occurred_at), "MMM dd, yyyy · h:mm a")}
                      {l.duration_minutes ? ` · ${l.duration_minutes} min` : ""}
                      {l.relief_level ? ` · relief ${l.relief_level}/10` : ""}
                    </p>
                    {(l.action_taken?.length > 0 || l.medication) && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {l.action_taken?.map((a) => (
                          <Badge key={a} variant="secondary" className="text-[10px]">{a}</Badge>
                        ))}
                        {l.medication && <Badge className="text-[10px]">{l.medication}</Badge>}
                      </div>
                    )}
                    {l.triggers && <p className="text-xs text-muted-foreground mt-1">Trigger: {l.triggers}</p>}
                    {l.notes && <p className="text-xs text-muted-foreground mt-1">{l.notes}</p>}
                  </div>
                  <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={() => handleDelete(l.id)}>
                    <Trash2 className="w-4 h-4 text-destructive" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
};

export default Pain;

import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

interface GoalFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goal?: any;
  onSave: () => void;
}

const PRESET_GOALS = [
  { name: "Lower Fasting Blood Sugar", category: "health", metric_type: "blood_sugar_fasting", target_value: 100, target_unit: "mg/dL", direction: "decrease", description: "Keep fasting blood sugar below 100 mg/dL" },
  { name: "Maintain HbA1c Below 6.5%", category: "health", metric_type: "hba1c", target_value: 6.5, target_unit: "%", direction: "decrease", description: "Keep HbA1c in the healthy range for diabetics" },
  { name: "Reach Target Weight", category: "health", metric_type: "weight", target_value: 75, target_unit: "kg", direction: "decrease", description: "Achieve and maintain a healthy weight" },
  { name: "Control Blood Pressure", category: "health", metric_type: "blood_pressure_systolic", target_value: 120, target_unit: "mmHg", direction: "decrease", description: "Keep systolic BP at or below 120 mmHg" },
  { name: "100% Supplement Adherence", category: "supplement", metric_type: "supplement_adherence", target_value: 100, target_unit: "%", direction: "increase", description: "Take all scheduled supplements daily" },
  { name: "Never Miss K-Glim M", category: "supplement", metric_type: "kglim_adherence", target_value: 100, target_unit: "%", direction: "increase", description: "Take K-Glim M after every meal without missing" },
  { name: "Daily Walking Habit", category: "habit", metric_type: "habit_streak", target_value: 30, target_unit: "day streak", direction: "increase", description: "Walk daily for 30 consecutive days" },
  { name: "Drink 3L Water Daily", category: "habit", metric_type: "water_intake", target_value: 3, target_unit: "liters", direction: "increase", description: "Stay hydrated with 3 liters of water every day" },
];

export const GoalFormDialog = ({ open, onOpenChange, goal, onSave }: GoalFormDialogProps) => {
  const { user } = useAuth();
  const [showCustom, setShowCustom] = useState(!!goal);
  const [name, setName] = useState(goal?.name || "");
  const [description, setDescription] = useState(goal?.description || "");
  const [category, setCategory] = useState(goal?.category || "health");
  const [targetValue, setTargetValue] = useState(goal?.target_value?.toString() || "");
  const [targetUnit, setTargetUnit] = useState(goal?.target_unit || "");
  const [direction, setDirection] = useState(goal?.direction || "increase");
  const [targetDate, setTargetDate] = useState(goal?.target_date || "");
  const [saving, setSaving] = useState(false);

  const handlePreset = async (preset: typeof PRESET_GOALS[0]) => {
    setSaving(true);
    try {
      const { error } = await supabase.from("goals").insert({
        user_id: user!.id,
        ...preset,
        is_preset: true,
      });
      if (error) throw error;
      toast.success(`Goal "${preset.name}" added!`);
      onSave();
      onOpenChange(false);
    } catch {
      toast.error("Failed to add goal");
    } finally {
      setSaving(false);
    }
  };

  const handleCustomSave = async () => {
    if (!name.trim()) { toast.error("Name is required"); return; }
    setSaving(true);
    try {
      const data = {
        name: name.trim(),
        description: description.trim() || null,
        category,
        target_value: targetValue ? parseFloat(targetValue) : null,
        target_unit: targetUnit || null,
        direction,
        target_date: targetDate || null,
      };
      if (goal) {
        const { error } = await supabase.from("goals").update(data).eq("id", goal.id);
        if (error) throw error;
        toast.success("Goal updated!");
      } else {
        const { error } = await supabase.from("goals").insert({ ...data, user_id: user!.id });
        if (error) throw error;
        toast.success("Goal created!");
      }
      onSave();
      onOpenChange(false);
    } catch {
      toast.error("Failed to save goal");
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setName(""); setDescription(""); setCategory("health");
    setTargetValue(""); setTargetUnit(""); setDirection("increase"); setTargetDate("");
    setShowCustom(false);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) resetForm(); onOpenChange(v); }}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{goal ? "Edit Goal" : "Add a Goal"}</DialogTitle>
        </DialogHeader>

        {!showCustom && !goal ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">Choose a pre-configured goal or create your own:</p>
            <div className="grid gap-2">
              {PRESET_GOALS.map((p, i) => (
                <button
                  key={i}
                  onClick={() => handlePreset(p)}
                  disabled={saving}
                  className="text-left p-3 rounded-lg border border-border hover:border-primary hover:bg-primary/5 transition-colors"
                >
                  <p className="font-medium text-sm text-foreground">{p.name}</p>
                  <p className="text-xs text-muted-foreground">{p.description}</p>
                </button>
              ))}
            </div>
            <Button variant="outline" className="w-full" onClick={() => setShowCustom(true)}>
              Create Custom Goal
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <Label>Goal Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Lower cholesterol" />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Why this goal matters..." rows={2} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Category</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="health">Health</SelectItem>
                    <SelectItem value="habit">Habit</SelectItem>
                    <SelectItem value="supplement">Supplement</SelectItem>
                    <SelectItem value="fitness">Fitness</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Direction</Label>
                <Select value={direction} onValueChange={setDirection}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="increase">Increase ↑</SelectItem>
                    <SelectItem value="decrease">Decrease ↓</SelectItem>
                    <SelectItem value="maintain">Maintain →</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Target Value</Label>
                <Input type="number" value={targetValue} onChange={(e) => setTargetValue(e.target.value)} placeholder="100" />
              </div>
              <div>
                <Label>Unit</Label>
                <Input value={targetUnit} onChange={(e) => setTargetUnit(e.target.value)} placeholder="mg/dL, kg, %" />
              </div>
            </div>
            <div>
              <Label>Target Date (optional)</Label>
              <Input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
            </div>
            <div className="flex gap-2">
              {!goal && <Button variant="outline" onClick={() => setShowCustom(false)}>Back to Presets</Button>}
              <Button className="flex-1" onClick={handleCustomSave} disabled={saving}>
                {saving ? "Saving..." : goal ? "Update Goal" : "Create Goal"}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

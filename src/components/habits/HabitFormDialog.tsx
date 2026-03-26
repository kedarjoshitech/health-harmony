import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Habit = Tables<"habits">;

const CATEGORIES = [
  { value: "health", label: "🏥 Health" },
  { value: "fitness", label: "💪 Fitness" },
  { value: "nutrition", label: "🥗 Nutrition" },
  { value: "mindfulness", label: "🧘 Mindfulness" },
  { value: "sleep", label: "😴 Sleep" },
  { value: "hydration", label: "💧 Hydration" },
  { value: "self-care", label: "🛁 Self Care" },
  { value: "productivity", label: "📋 Productivity" },
  { value: "general", label: "📌 General" },
];

const FREQUENCIES = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "custom", label: "Custom" },
];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  habit?: Habit | null;
  onSave: (data: {
    name: string;
    description: string | null;
    category: string;
    frequency: string;
    target_count: number;
    reminder_time: string | null;
  }) => Promise<void>;
}

export function HabitFormDialog({ open, onOpenChange, habit, onSave }: Props) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("general");
  const [frequency, setFrequency] = useState("daily");
  const [targetCount, setTargetCount] = useState("1");
  const [reminderTime, setReminderTime] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (habit) {
      setName(habit.name);
      setDescription(habit.description || "");
      setCategory(habit.category);
      setFrequency(habit.frequency);
      setTargetCount(habit.target_count?.toString() || "1");
      setReminderTime(habit.reminder_time || "");
    } else {
      setName("");
      setDescription("");
      setCategory("general");
      setFrequency("daily");
      setTargetCount("1");
      setReminderTime("");
    }
  }, [habit, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        description: description.trim() || null,
        category,
        frequency,
        target_count: parseInt(targetCount) || 1,
        reminder_time: reminderTime || null,
      });
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{habit ? "Edit Habit" : "New Habit"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="habit-name">Habit Name *</Label>
            <Input id="habit-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Drink 3L water" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="habit-desc">Description</Label>
            <Textarea id="habit-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Why this habit matters..." rows={2} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Frequency</Label>
              <Select value={frequency} onValueChange={setFrequency}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {FREQUENCIES.map((f) => (
                    <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="target">Daily Target</Label>
              <Input id="target" type="number" min={1} max={100} value={targetCount} onChange={(e) => setTargetCount(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="reminder">Reminder Time</Label>
              <Input id="reminder" type="time" value={reminderTime} onChange={(e) => setReminderTime(e.target.value)} />
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" className="flex-1" disabled={saving || !name.trim()}>
              {saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              {habit ? "Update" : "Create"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

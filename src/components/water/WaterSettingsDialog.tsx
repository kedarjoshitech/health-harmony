import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Settings2 } from "lucide-react";

interface WaterSettingsData {
  daily_goal_ml: number;
  reminder_interval_minutes: number;
  reminder_start_time: string;
  reminder_end_time: string;
  reminders_enabled: boolean;
}

interface WaterSettingsDialogProps {
  settings: WaterSettingsData;
  onSave: (settings: WaterSettingsData) => void;
}

export function WaterSettingsDialog({ settings, onSave }: WaterSettingsDialogProps) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(settings);

  const handleSave = () => {
    onSave(form);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="icon">
          <Settings2 className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Water Settings</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Daily Goal (ml)</Label>
            <Input
              type="number"
              value={form.daily_goal_ml}
              onChange={(e) => setForm({ ...form, daily_goal_ml: Number(e.target.value) })}
              min={500}
              max={10000}
              step={100}
            />
          </div>
          <div className="flex items-center justify-between">
            <Label>Reminders</Label>
            <Switch
              checked={form.reminders_enabled}
              onCheckedChange={(v) => setForm({ ...form, reminders_enabled: v })}
            />
          </div>
          {form.reminders_enabled && (
            <>
              <div>
                <Label>Reminder every (minutes)</Label>
                <Input
                  type="number"
                  value={form.reminder_interval_minutes}
                  onChange={(e) => setForm({ ...form, reminder_interval_minutes: Number(e.target.value) })}
                  min={15}
                  max={180}
                  step={15}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Start Time</Label>
                  <Input
                    type="time"
                    value={form.reminder_start_time}
                    onChange={(e) => setForm({ ...form, reminder_start_time: e.target.value })}
                  />
                </div>
                <div>
                  <Label>End Time</Label>
                  <Input
                    type="time"
                    value={form.reminder_end_time}
                    onChange={(e) => setForm({ ...form, reminder_end_time: e.target.value })}
                  />
                </div>
              </div>
            </>
          )}
          <Button onClick={handleSave} className="w-full">Save Settings</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

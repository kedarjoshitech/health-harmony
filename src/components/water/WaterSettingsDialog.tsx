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
          <Button onClick={handleSave} className="w-full">Save Settings</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Plus } from "lucide-react";

const METRIC_TYPES = [
  { value: "weight", label: "Weight", unit: "kg", icon: "⚖️" },
  { value: "blood_sugar_fasting", label: "Blood Sugar (Fasting)", unit: "mg/dL", icon: "🩸" },
  { value: "blood_sugar_pp", label: "Blood Sugar (Post-Meal)", unit: "mg/dL", icon: "🩸" },
  { value: "blood_pressure_systolic", label: "Blood Pressure (Systolic)", unit: "mmHg", icon: "❤️" },
  { value: "blood_pressure_diastolic", label: "Blood Pressure (Diastolic)", unit: "mmHg", icon: "❤️" },
  { value: "mood", label: "Mood (1-10)", unit: "score", icon: "😊" },
  { value: "energy", label: "Energy Level (1-10)", unit: "score", icon: "⚡" },
  { value: "stress", label: "Stress Level (1-10)", unit: "score", icon: "🧠" },
  { value: "sleep_hours", label: "Sleep Hours", unit: "hours", icon: "😴" },
  { value: "water_intake", label: "Water Intake", unit: "liters", icon: "💧" },
];

// Metrics that arrive automatically from Fitbit / Google Health (not manually logged)
const DEVICE_METRIC_TYPES = [
  { value: "steps", label: "Steps", unit: "steps", icon: "👟" },
  { value: "distance", label: "Distance", unit: "km", icon: "📍" },
  { value: "active_zone_minutes", label: "Active Zone Minutes", unit: "min", icon: "🔥" },
  { value: "resting_heart_rate", label: "Resting Heart Rate", unit: "bpm", icon: "💓" },
  { value: "hrv", label: "Heart Rate Variability", unit: "ms", icon: "📈" },
  { value: "spo2", label: "Blood Oxygen (SpO₂)", unit: "%", icon: "🫁" },
  { value: "respiratory_rate", label: "Respiratory Rate", unit: "br/min", icon: "🌬️" },
  { value: "deep_sleep", label: "Deep Sleep", unit: "min", icon: "🌙" },
  { value: "rem_sleep", label: "REM Sleep", unit: "min", icon: "💤" },
  { value: "calories_burned", label: "Calories Burned", unit: "kcal", icon: "🔥" },
  { value: "exercise_minutes", label: "Exercise Minutes", unit: "min", icon: "🏃" },
  { value: "workout_sessions", label: "Workouts", unit: "sessions", icon: "🏋️" },
  { value: "skin_temperature", label: "Skin Temperature", unit: "°C", icon: "🌡️" },
];

const ALL_METRIC_TYPES = [...METRIC_TYPES, ...DEVICE_METRIC_TYPES];

interface MetricFormDialogProps {
  onSubmit: (data: { metric_type: string; value: number; unit: string; notes: string; recorded_at?: string }) => void;
}

const toLocalInputValue = (d: Date) => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const MetricFormDialog = ({ onSubmit }: MetricFormDialogProps) => {
  const [open, setOpen] = useState(false);
  const [metricType, setMetricType] = useState("");
  const [value, setValue] = useState("");
  const [notes, setNotes] = useState("");
  const [recordedAt, setRecordedAt] = useState(() => toLocalInputValue(new Date()));

  const selectedMetric = METRIC_TYPES.find((m) => m.value === metricType);

  const handleSubmit = () => {
    if (!metricType || !value) return;
    const when = recordedAt ? new Date(recordedAt) : new Date();
    onSubmit({
      metric_type: metricType,
      value: parseFloat(value),
      unit: selectedMetric?.unit || "",
      notes,
      recorded_at: isNaN(when.getTime()) ? undefined : when.toISOString(),
    });
    setMetricType("");
    setValue("");
    setNotes("");
    setRecordedAt(toLocalInputValue(new Date()));
    setOpen(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setRecordedAt(toLocalInputValue(new Date()));
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm" className="gap-2">
          <Plus className="w-4 h-4" /> Log Metric
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Log Health Metric</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div className="space-y-2">
            <Label>Metric Type</Label>
            <Select value={metricType} onValueChange={setMetricType}>
              <SelectTrigger>
                <SelectValue placeholder="Select metric..." />
              </SelectTrigger>
              <SelectContent>
                {METRIC_TYPES.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    {m.icon} {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {metricType && (
            <div className="space-y-2">
              <Label>Value ({selectedMetric?.unit})</Label>
              <Input
                type="number"
                step="0.1"
                placeholder={`Enter ${selectedMetric?.label}`}
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
            </div>
          )}

          <div className="space-y-2">
            <Label>Date &amp; time</Label>
            <Input
              type="datetime-local"
              value={recordedAt}
              max={toLocalInputValue(new Date())}
              onChange={(e) => setRecordedAt(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">Change this to log a reading for an earlier day.</p>
          </div>

          <div className="space-y-2">
            <Label>Notes (optional)</Label>
            <Textarea
              placeholder="Any context..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
            />
          </div>

          <Button onClick={handleSubmit} className="w-full" disabled={!metricType || !value}>
            Save Reading
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export { METRIC_TYPES, DEVICE_METRIC_TYPES, ALL_METRIC_TYPES };
export default MetricFormDialog;

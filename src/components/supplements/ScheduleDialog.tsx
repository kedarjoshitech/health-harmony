import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import type { Tables } from "@/integrations/supabase/types";

type Schedule = Tables<"supplement_schedules">;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  supplementName: string;
  schedule: Schedule | null;
  onSave: (data: any) => Promise<void>;
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MEAL_RELATIONS = [
  { value: "before_meal", label: "Before Meal" },
  { value: "with_meal", label: "With Meal" },
  { value: "after_meal", label: "After Meal" },
  { value: "empty_stomach", label: "Empty Stomach" },
  { value: "any", label: "Any Time" },
];

export function ScheduleDialog({ open, onOpenChange, supplementName, schedule, onSave }: Props) {
  const { register, handleSubmit, reset, setValue, watch } = useForm({
    defaultValues: {
      time_of_day: "08:00",
      meal_relation: "after_meal",
      days_of_week: [0, 1, 2, 3, 4, 5, 6] as number[],
    },
  });

  const mealRelation = watch("meal_relation");
  const daysOfWeek = watch("days_of_week");

  useEffect(() => {
    if (schedule) {
      reset({
        time_of_day: schedule.time_of_day?.slice(0, 5) || "08:00",
        meal_relation: schedule.meal_relation || "after_meal",
        days_of_week: schedule.days_of_week || [0, 1, 2, 3, 4, 5, 6],
      });
    } else {
      reset({ time_of_day: "08:00", meal_relation: "after_meal", days_of_week: [0, 1, 2, 3, 4, 5, 6] });
    }
  }, [schedule, open, reset]);

  const toggleDay = (day: number) => {
    const current = daysOfWeek || [];
    setValue("days_of_week", current.includes(day) ? current.filter((d) => d !== day) : [...current, day].sort());
  };

  const onSubmit = async (data: any) => {
    await onSave(data);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle>{schedule ? "Edit Schedule" : "Add Schedule"} — {supplementName}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <Label htmlFor="time">Time</Label>
            <Input id="time" type="time" {...register("time_of_day")} />
          </div>
          <div>
            <Label>Meal Relation</Label>
            <Select value={mealRelation} onValueChange={(v) => setValue("meal_relation", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {MEAL_RELATIONS.map((m) => (
                  <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Days</Label>
            <div className="flex gap-1.5 mt-1.5">
              {DAYS.map((label, i) => (
                <Badge
                  key={i}
                  variant={(daysOfWeek || []).includes(i) ? "default" : "outline"}
                  className="cursor-pointer px-2.5 py-1"
                  onClick={() => toggleDay(i)}
                >
                  {label}
                </Badge>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit">{schedule ? "Update" : "Add Schedule"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

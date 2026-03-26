import { Check, Edit2, Trash2, Flame } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import type { Tables } from "@/integrations/supabase/types";

type Habit = Tables<"habits">;

const CATEGORY_EMOJI: Record<string, string> = {
  health: "🏥", fitness: "💪", nutrition: "🥗", mindfulness: "🧘",
  sleep: "😴", hydration: "💧", "self-care": "🛁", productivity: "📋", general: "📌",
};

interface Props {
  habit: Habit;
  todayCount: number;
  streak: number;
  onLog: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function HabitCard({ habit, todayCount, streak, onLog, onEdit, onDelete }: Props) {
  const target = habit.target_count || 1;
  const completed = todayCount >= target;
  const progress = Math.min((todayCount / target) * 100, 100);

  return (
    <Card className={`transition-all ${completed ? "border-primary/40 bg-primary/5" : ""}`}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-lg">{CATEGORY_EMOJI[habit.category] || "📌"}</span>
              <h3 className={`font-semibold truncate ${completed ? "line-through text-muted-foreground" : "text-foreground"}`}>
                {habit.name}
              </h3>
            </div>
            {habit.description && (
              <p className="text-sm text-muted-foreground mb-2 line-clamp-1">{habit.description}</p>
            )}
            <div className="flex items-center gap-2 mb-2">
              <Badge variant="secondary" className="text-xs">{habit.frequency}</Badge>
              {streak > 0 && (
                <Badge variant="outline" className="text-xs gap-1">
                  <Flame className="w-3 h-3 text-orange-500" /> {streak}d
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Progress value={progress} className="h-2 flex-1" />
              <span className="text-xs text-muted-foreground whitespace-nowrap">{todayCount}/{target}</span>
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <Button
              size="icon"
              variant={completed ? "secondary" : "default"}
              className="h-10 w-10 rounded-full"
              onClick={onLog}
            >
              <Check className="w-5 h-5" />
            </Button>
            <div className="flex gap-1">
              <Button size="icon" variant="ghost" className="h-7 w-7" onClick={onEdit}>
                <Edit2 className="w-3.5 h-3.5" />
              </Button>
              <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={onDelete}>
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

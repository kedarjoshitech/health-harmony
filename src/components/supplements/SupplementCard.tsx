import { Check, Clock, Edit2, MoreVertical, Plus, Trash2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { motion } from "framer-motion";
import type { Tables } from "@/integrations/supabase/types";

type Supplement = Tables<"supplements">;
type Schedule = Tables<"supplement_schedules">;

const CATEGORY_EMOJI: Record<string, string> = {
  supplement: "💊",
  vitamin: "🌞",
  mineral: "⚡",
  protein: "💪",
  medication: "💉",
  herbal: "🌿",
  other: "📦",
};

interface Props {
  supplement: Supplement;
  schedules: Schedule[];
  takenToday: number;
  totalSchedules: number;
  onLog: (status: "taken" | "skipped") => void;
  onEdit: () => void;
  onDelete: () => void;
  onAddSchedule: () => void;
  onEditSchedule: (schedule: Schedule) => void;
  onDeleteSchedule: (id: string) => void;
}

export function SupplementCard({
  supplement,
  schedules,
  takenToday,
  totalSchedules,
  onLog,
  onEdit,
  onDelete,
  onAddSchedule,
  onEditSchedule,
  onDeleteSchedule,
}: Props) {
  const allDone = totalSchedules > 0 && takenToday >= totalSchedules;
  const emoji = CATEGORY_EMOJI[supplement.category] || "💊";

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className={`bg-card shadow-card rounded-xl p-4 border transition-colors ${
        allDone ? "border-success/30 bg-success/5" : "border-border"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-2xl">{emoji}</span>
          <div className="min-w-0">
            <h3 className="font-semibold text-foreground truncate">{supplement.name}</h3>
            <p className="text-xs text-muted-foreground">
              {supplement.dosage && `${supplement.dosage} `}
              {supplement.unit && `(${supplement.unit})`}
              {supplement.brand && ` · ${supplement.brand}`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {totalSchedules > 0 && (
            <Badge variant={allDone ? "default" : "secondary"} className="text-xs">
              {takenToday}/{totalSchedules}
            </Badge>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <MoreVertical className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={onEdit}><Edit2 className="w-4 h-4 mr-2" />Edit</DropdownMenuItem>
              <DropdownMenuItem onClick={onAddSchedule}><Clock className="w-4 h-4 mr-2" />Add Schedule</DropdownMenuItem>
              <DropdownMenuItem onClick={onDelete} className="text-destructive"><Trash2 className="w-4 h-4 mr-2" />Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Schedules */}
      {schedules.length > 0 && (
        <div className="mt-3 space-y-1.5">
          {schedules.map((s) => (
            <div key={s.id} className="flex items-center justify-between text-sm bg-muted/50 rounded-lg px-3 py-1.5">
              <span className="text-muted-foreground">
                🕐 {s.time_of_day?.slice(0, 5)} · {s.meal_relation?.replace("_", " ")}
              </span>
              <div className="flex gap-1">
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => onEditSchedule(s)}>
                  <Edit2 className="w-3 h-3" />
                </Button>
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => onDeleteSchedule(s.id)}>
                  <X className="w-3 h-3" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Quick log buttons */}
      {!allDone && (
        <div className="flex gap-2 mt-3">
          <Button size="sm" className="flex-1" onClick={() => onLog("taken")}>
            <Check className="w-4 h-4 mr-1" /> Taken
          </Button>
          <Button size="sm" variant="outline" onClick={() => onLog("skipped")}>
            <X className="w-4 h-4 mr-1" /> Skip
          </Button>
        </div>
      )}

      {allDone && (
        <p className="text-sm text-success font-medium mt-3 text-center">✅ All doses taken today</p>
      )}
    </motion.div>
  );
}

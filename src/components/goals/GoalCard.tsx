import { Target, TrendingUp, TrendingDown, Minus, Calendar, MoreVertical, Pencil, Trash2, CheckCircle2, PauseCircle } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";

interface GoalCardProps {
  goal: any;
  onEdit: () => void;
  onDelete: () => void;
  onStatusChange: (status: string) => void;
}

const directionIcon = {
  increase: <TrendingUp className="w-4 h-4 text-green-500" />,
  decrease: <TrendingDown className="w-4 h-4 text-blue-500" />,
  maintain: <Minus className="w-4 h-4 text-amber-500" />,
};

const categoryColors: Record<string, string> = {
  health: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  habit: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  supplement: "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400",
  fitness: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
};

const statusBadge: Record<string, string> = {
  active: "bg-primary/10 text-primary",
  completed: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  paused: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  abandoned: "bg-muted text-muted-foreground",
};

export const GoalCard = ({ goal, onEdit, onDelete, onStatusChange }: GoalCardProps) => {
  const progress = goal.target_value
    ? Math.min(100, Math.max(0, (goal.current_value / goal.target_value) * 100))
    : 0;

  return (
    <div className={`bg-card shadow-card rounded-xl p-4 border-l-4 ${
      goal.status === "completed" ? "border-l-green-500" :
      goal.status === "paused" ? "border-l-amber-500" :
      "border-l-primary"
    }`}>
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          {directionIcon[goal.direction as keyof typeof directionIcon] || <Target className="w-4 h-4" />}
          <h3 className="font-semibold text-foreground truncate">{goal.name}</h3>
        </div>
        <div className="flex items-center gap-1">
          <Badge variant="secondary" className={`text-[10px] ${statusBadge[goal.status] || ""}`}>
            {goal.status}
          </Badge>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7">
                <MoreVertical className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={onEdit}><Pencil className="w-3.5 h-3.5 mr-2" />Edit</DropdownMenuItem>
              {goal.status === "active" && (
                <>
                  <DropdownMenuItem onClick={() => onStatusChange("completed")}><CheckCircle2 className="w-3.5 h-3.5 mr-2" />Mark Complete</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onStatusChange("paused")}><PauseCircle className="w-3.5 h-3.5 mr-2" />Pause</DropdownMenuItem>
                </>
              )}
              {goal.status === "paused" && (
                <DropdownMenuItem onClick={() => onStatusChange("active")}><Target className="w-3.5 h-3.5 mr-2" />Resume</DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={onDelete} className="text-destructive"><Trash2 className="w-3.5 h-3.5 mr-2" />Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {goal.description && (
        <p className="text-xs text-muted-foreground mb-3 line-clamp-2">{goal.description}</p>
      )}

      <div className="flex items-center gap-2 mb-1">
        <Badge variant="outline" className={`text-[10px] ${categoryColors[goal.category] || ""}`}>
          {goal.category}
        </Badge>
        {goal.target_date && (
          <span className="text-[10px] text-muted-foreground flex items-center gap-1">
            <Calendar className="w-3 h-3" />
            {format(new Date(goal.target_date), "MMM d, yyyy")}
          </span>
        )}
      </div>

      {goal.target_value != null && (
        <div className="mt-3">
          <div className="flex justify-between text-xs text-muted-foreground mb-1">
            <span>Progress</span>
            <span className="font-medium text-foreground">
              {goal.current_value ?? 0} / {goal.target_value} {goal.target_unit || ""}
            </span>
          </div>
          <Progress value={progress} className="h-2" />
        </div>
      )}
    </div>
  );
};

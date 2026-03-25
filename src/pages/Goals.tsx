import { Target } from "lucide-react";

const Goals = () => (
  <div className="space-y-6">
    <div>
      <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground">Goals & Motivation</h1>
      <p className="text-muted-foreground mt-1">Set targets, track progress, stay motivated</p>
    </div>
    <div className="bg-card shadow-card rounded-xl p-8 flex flex-col items-center justify-center min-h-[300px]">
      <Target className="w-12 h-12 text-muted-foreground/40 mb-4" />
      <p className="text-muted-foreground font-medium">No goals set yet</p>
      <p className="text-sm text-muted-foreground/70">Goals module will be built in Phase 7</p>
    </div>
  </div>
);

export default Goals;

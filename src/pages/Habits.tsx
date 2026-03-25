import { ListChecks } from "lucide-react";

const Habits = () => (
  <div className="space-y-6">
    <div>
      <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground">Habit Tracker</h1>
      <p className="text-muted-foreground mt-1">Build healthy routines, one day at a time</p>
    </div>
    <div className="bg-card shadow-card rounded-xl p-8 flex flex-col items-center justify-center min-h-[300px]">
      <ListChecks className="w-12 h-12 text-muted-foreground/40 mb-4" />
      <p className="text-muted-foreground font-medium">No habits yet</p>
      <p className="text-sm text-muted-foreground/70">Habits will be built in Phase 2</p>
    </div>
  </div>
);

export default Habits;

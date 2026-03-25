import { Pill } from "lucide-react";

const Supplements = () => (
  <div className="space-y-6">
    <div>
      <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground">Supplements & Medications</h1>
      <p className="text-muted-foreground mt-1">Track your daily supplement and medication intake</p>
    </div>
    <div className="bg-card shadow-card rounded-xl p-8 flex flex-col items-center justify-center min-h-[300px]">
      <Pill className="w-12 h-12 text-muted-foreground/40 mb-4" />
      <p className="text-muted-foreground font-medium">No supplements configured</p>
      <p className="text-sm text-muted-foreground/70">Supplements will be pre-loaded in Phase 2</p>
    </div>
  </div>
);

export default Supplements;

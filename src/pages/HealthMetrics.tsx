import { HeartPulse } from "lucide-react";

const HealthMetrics = () => (
  <div className="space-y-6">
    <div>
      <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground">Health Metrics</h1>
      <p className="text-muted-foreground mt-1">Weight, mood, blood sugar, energy & more</p>
    </div>
    <div className="bg-card shadow-card rounded-xl p-8 flex flex-col items-center justify-center min-h-[300px]">
      <HeartPulse className="w-12 h-12 text-muted-foreground/40 mb-4" />
      <p className="text-muted-foreground font-medium">No metrics logged yet</p>
      <p className="text-sm text-muted-foreground/70">Health metrics will be built in Phase 2</p>
    </div>
  </div>
);

export default HealthMetrics;

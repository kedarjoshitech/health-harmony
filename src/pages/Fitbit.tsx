import { Watch } from "lucide-react";

const Fitbit = () => (
  <div className="space-y-6">
    <div>
      <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground">Fitbit Integration</h1>
      <p className="text-muted-foreground mt-1">Sleep, steps, heart rate & exercise data</p>
    </div>
    <div className="bg-card shadow-card rounded-xl p-8 flex flex-col items-center justify-center min-h-[300px]">
      <Watch className="w-12 h-12 text-muted-foreground/40 mb-4" />
      <p className="text-muted-foreground font-medium">Fitbit not connected</p>
      <p className="text-sm text-muted-foreground/70">Fitbit integration will be built in Phase 4</p>
    </div>
  </div>
);

export default Fitbit;

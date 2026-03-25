import { BarChart3 } from "lucide-react";

const Reports = () => (
  <div className="space-y-6">
    <div>
      <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground">Reports & Analytics</h1>
      <p className="text-muted-foreground mt-1">Daily, weekly, and monthly health summaries</p>
    </div>
    <div className="bg-card shadow-card rounded-xl p-8 flex flex-col items-center justify-center min-h-[300px]">
      <BarChart3 className="w-12 h-12 text-muted-foreground/40 mb-4" />
      <p className="text-muted-foreground font-medium">No reports available</p>
      <p className="text-sm text-muted-foreground/70">Reports will be built in Phase 7</p>
    </div>
  </div>
);

export default Reports;

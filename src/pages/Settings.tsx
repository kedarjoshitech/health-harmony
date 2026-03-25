import { Settings as SettingsIcon } from "lucide-react";

const SettingsPage = () => (
  <div className="space-y-6">
    <div>
      <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground">Settings</h1>
      <p className="text-muted-foreground mt-1">Profile, preferences, and integrations</p>
    </div>
    <div className="bg-card shadow-card rounded-xl p-8 flex flex-col items-center justify-center min-h-[300px]">
      <SettingsIcon className="w-12 h-12 text-muted-foreground/40 mb-4" />
      <p className="text-muted-foreground font-medium">Settings coming soon</p>
      <p className="text-sm text-muted-foreground/70">Profile & settings will be built in Phase 1.6</p>
    </div>
  </div>
);

export default SettingsPage;

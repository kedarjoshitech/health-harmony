import { useState } from "react";
import { Download, Database, Loader2, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { buildFullBackup, downloadBackup } from "@/lib/fullBackup";
import { toast } from "sonner";

export const BackupCard = () => {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [lastCounts, setLastCounts] = useState<Record<string, number> | null>(null);

  const handleBackup = async () => {
    if (!user) return;
    setBusy(true);
    try {
      const backup = await buildFullBackup(user.id);
      downloadBackup(backup);
      setLastCounts(backup.counts);
      const total = Object.values(backup.counts).reduce((s, n) => s + n, 0);
      toast.success(`Backup ready — ${total} records exported`);
    } catch (e) {
      console.error(e);
      toast.error("Backup failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Database className="w-5 h-5 text-primary" /> Full Data Backup
        </CardTitle>
        <CardDescription>
          Download a complete copy of all your health data as a JSON file. Recommended monthly for lifetime safekeeping.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs text-muted-foreground space-y-1">
          <p>✓ Profile, habits & logs</p>
          <p>✓ Supplements & schedules</p>
          <p>✓ Health metrics & water logs</p>
          <p>✓ Goals, gym workouts & PRs</p>
          <p>✓ Document metadata</p>
        </div>

        <Button onClick={handleBackup} disabled={busy} className="w-full">
          {busy ? (
            <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Exporting…</>
          ) : (
            <><Download className="w-4 h-4 mr-2" /> Download Full Backup</>
          )}
        </Button>

        {lastCounts && (
          <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs space-y-1">
            <div className="flex items-center gap-2 font-medium text-primary mb-1">
              <CheckCircle2 className="w-4 h-4" /> Last backup contents
            </div>
            {Object.entries(lastCounts)
              .filter(([, n]) => n > 0)
              .map(([t, n]) => (
                <div key={t} className="flex justify-between text-muted-foreground">
                  <span>{t.replace(/_/g, " ")}</span>
                  <span className="font-mono">{n}</span>
                </div>
              ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

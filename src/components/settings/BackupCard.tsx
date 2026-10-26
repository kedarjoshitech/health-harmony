import { useState, useEffect } from "react";
import { Download, Database, Loader2, CheckCircle2, CalendarClock } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { buildFullBackup, downloadBackup } from "@/lib/fullBackup";
import {
  getAutoBackupEnabled,
  setAutoBackupEnabled,
  getLastAutoBackupMonth,
} from "@/lib/autoBackup";
import { toast } from "sonner";
import { GitHubBackupSection } from "./GitHubBackupSection";

export const BackupCard = () => {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [lastCounts, setLastCounts] = useState<Record<string, number> | null>(null);
  const [autoOn, setAutoOn] = useState(true);
  const [lastMonth, setLastMonth] = useState<string | null>(null);

  useEffect(() => {
    setAutoOn(getAutoBackupEnabled());
    setLastMonth(getLastAutoBackupMonth());
  }, []);

  const handleBackup = async (markMonthly = false) => {
    if (!user) return;
    setBusy(true);
    try {
      const backup = await buildFullBackup(user.id);
      downloadBackup(backup);
      setLastCounts(backup.counts);
      if (markMonthly) {
        const d = new Date();
        const m = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        localStorage.setItem("health_last_auto_backup", m);
        setLastMonth(m);
      }
      const total = Object.values(backup.counts).reduce((s, n) => s + n, 0);
      toast.success(`Backup ready — ${total} records exported`);
    } catch (e) {
      console.error(e);
      toast.error("Backup failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const toggleAuto = (v: boolean) => {
    setAutoOn(v);
    setAutoBackupEnabled(v);
    toast.success(v ? "Monthly backup reminders on" : "Monthly backup reminders off");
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
          <p>✓ Health metrics, glucose (CGM) & water logs</p>
          <p>✓ Goals, gym workouts & PRs</p>
          <p>✓ Food, pain logs & document details</p>
        </div>

        <div className="flex items-start justify-between gap-4 rounded-lg border border-border p-3">
          <div className="space-y-0.5">
            <Label htmlFor="auto-backup" className="flex items-center gap-2 text-sm font-medium">
              <CalendarClock className="w-4 h-4 text-primary" /> Monthly auto-backup reminder
            </Label>
            <p className="text-xs text-muted-foreground">
              Prompts you once each calendar month to save a backup.
              {lastMonth && <> Last saved: <span className="font-mono">{lastMonth}</span></>}
            </p>
          </div>
          <Switch id="auto-backup" checked={autoOn} onCheckedChange={toggleAuto} />
        </div>

        <GitHubBackupSection />

        <Button onClick={() => handleBackup(true)} disabled={busy} className="w-full">
          {busy ? (
            <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Exporting…</>
          ) : (
            <><Download className="w-4 h-4 mr-2" /> Download Full Backup Now</>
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

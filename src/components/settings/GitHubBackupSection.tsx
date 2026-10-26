import { useCallback, useEffect, useState } from "react";
import { format } from "date-fns";
import { Github, Loader2, CheckCircle2, AlertTriangle, ShieldCheck } from "lucide-react";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

interface Run {
  status: string;
  created_at: string;
  repo: string | null;
  file_path: string | null;
  total_records: number;
  purged_records: number;
  error: string | null;
}

export const GitHubBackupSection = () => {
  const { user } = useAuth();
  const [last, setLast] = useState<Run | null>(null);
  const [lastOk, setLastOk] = useState<Run | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("backup_runs")
      .select("status,created_at,repo,file_path,total_records,purged_records,error")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(10);
    const rows = (data || []) as Run[];
    setLast(rows[0] ?? null);
    setLastOk(rows.find((r) => r.status === "success") ?? null);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const runNow = async () => {
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("monthly-github-backup", { body: {} });
      if (error) {
        const details = error instanceof FunctionsHttpError ? await error.context.text() : error.message;
        throw new Error(details);
      }
      toast.success(`Saved to GitHub — ${data?.people?.[0]?.records ?? 0} records`);
    } catch (e) {
      console.error("GitHub backup failed:", e);
      toast.error("GitHub backup failed. Please try again in a minute.");
    } finally {
      setBusy(false);
      load();
    }
  };

  return (
    <div className="rounded-lg border border-border p-3 space-y-3">
      <div className="flex items-start gap-2">
        <Github className="w-4 h-4 mt-0.5 text-primary" />
        <div className="space-y-0.5">
          <p className="text-sm font-medium">Automatic GitHub backup</p>
          <p className="text-xs text-muted-foreground">
            Runs on the 1st of every month to your private repository. Each month is kept as its own file.
          </p>
        </div>
      </div>

      {lastOk ? (
        <div className="flex items-start gap-2 text-xs">
          <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
          <div className="text-muted-foreground">
            Last saved <span className="text-foreground font-medium">{format(new Date(lastOk.created_at), "d MMM yyyy, p")}</span>{" "}
            · {lastOk.total_records.toLocaleString()} records
            {lastOk.repo && <> · <span className="font-mono">{lastOk.repo}</span></>}
            {lastOk.purged_records > 0 && <> · {lastOk.purged_records.toLocaleString()} old entries cleared</>}
          </div>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">No GitHub backup yet.</p>
      )}

      {last && last.status !== "success" && (
        <div className="flex items-start gap-2 text-xs text-destructive">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>Last attempt on {format(new Date(last.created_at), "d MMM")} failed. Try again below.</span>
        </div>
      )}

      <div className="flex items-start gap-2 text-xs text-muted-foreground">
        <ShieldCheck className="w-4 h-4 shrink-0 text-primary" />
        <span>
          Your data stays in the app. Entries older than 12 months are cleared only if the database ever grows past
          2 GB, and only right after a successful backup.
        </span>
      </div>

      <Button variant="outline" onClick={runNow} disabled={busy} className="w-full">
        {busy ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Backing up…</> : <><Github className="w-4 h-4 mr-2" /> Back up to GitHub now</>}
      </Button>
    </div>
  );
};

import { useRef, useState } from "react";
import { Upload, Loader2, AlertTriangle, CheckCircle2, RotateCcw } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useAuth } from "@/contexts/AuthContext";
import { parseBackupFile, restoreBackup, type BackupFile, type RestoreResult } from "@/lib/restoreBackup";
import { toast } from "sonner";

export const RestoreCard = () => {
  const { user } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<BackupFile | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string>("");
  const [result, setResult] = useState<RestoreResult | null>(null);

  const handlePick = async (file: File) => {
    try {
      if (file.size > 50 * 1024 * 1024) {
        toast.error("Backup file too large (max 50MB).");
        return;
      }
      const text = await file.text();
      const parsed = parseBackupFile(text);
      const total = Object.values(parsed.data).reduce(
        (s, arr) => s + (Array.isArray(arr) ? arr.length : 0), 0
      );
      if (total === 0) {
        toast.error("Backup file contains no records.");
        return;
      }
      setPending(parsed);
      setConfirmOpen(true);
    } catch (e) {
      console.error(e);
      toast.error("Invalid backup file. Must be a JSON file exported from this app.");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleConfirm = async () => {
    if (!user || !pending) return;
    setConfirmOpen(false);
    setBusy(true);
    setResult(null);
    try {
      const r = await restoreBackup(user.id, pending, (t, done, total) => {
        setProgress(total > 0 ? `${t}: ${done}/${total}` : t);
      });
      setResult(r);
      const totalIn = Object.values(r.inserted).reduce((s, n) => s + n, 0);
      const errCount = Object.keys(r.errors).length;
      if (errCount > 0) {
        toast.warning(`Restored ${totalIn} records with ${errCount} table errors.`);
      } else {
        toast.success(`Restored ${totalIn} records successfully.`);
      }
    } catch (e) {
      console.error(e);
      toast.error("Restore failed. Please check the file and try again.");
    } finally {
      setBusy(false);
      setProgress("");
      setPending(null);
    }
  };

  const totals = pending
    ? Object.entries(pending.data)
        .map(([t, a]) => [t, Array.isArray(a) ? a.length : 0] as const)
        .filter(([, n]) => n > 0)
    : [];
  const grandTotal = totals.reduce((s, [, n]) => s + n, 0);

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <RotateCcw className="w-5 h-5 text-primary" /> Restore from Backup
          </CardTitle>
          <CardDescription>
            Re-import data from a previously downloaded backup file. Existing rows with matching IDs are updated; new rows are added.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs flex gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
            <div className="text-amber-900 dark:text-amber-200">
              Restore merges data into your current account. It will <strong>not delete</strong> existing entries.
              All records are re-assigned to your user account for safety.
            </div>
          </div>

          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handlePick(f);
            }}
          />

          <Button
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            variant="outline"
            className="w-full"
          >
            {busy ? (
              <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Restoring… {progress}</>
            ) : (
              <><Upload className="w-4 h-4 mr-2" /> Choose Backup File</>
            )}
          </Button>

          {result && (
            <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs space-y-1">
              <div className="flex items-center gap-2 font-medium text-primary mb-1">
                <CheckCircle2 className="w-4 h-4" /> Restore complete
              </div>
              {Object.entries(result.inserted)
                .filter(([, n]) => n > 0)
                .map(([t, n]) => (
                  <div key={t} className="flex justify-between text-muted-foreground">
                    <span>{t.replace(/_/g, " ")}</span>
                    <span className="font-mono">{n}</span>
                  </div>
                ))}
              {Object.entries(result.errors).map(([t, msg]) => (
                <div key={t} className="text-destructive mt-1">
                  ⚠ {t}: {msg}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Restore {grandTotal} records?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <div>
                  This will merge the following into your account
                  {pending?.generatedAt && (
                    <> (backup from {new Date(pending.generatedAt).toLocaleString()})</>
                  )}:
                </div>
                <div className="max-h-48 overflow-y-auto rounded border border-border bg-muted/30 p-2 text-xs font-mono">
                  {totals.map(([t, n]) => (
                    <div key={t} className="flex justify-between">
                      <span>{t}</span><span>{n}</span>
                    </div>
                  ))}
                </div>
                <div className="text-xs text-muted-foreground">
                  Tip: download a fresh backup first so you can roll back if needed.
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setPending(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirm}>Restore now</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

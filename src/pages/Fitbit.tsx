import { useEffect, useState } from "react";
import { Watch, Loader2, RefreshCw, Unplug, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { Link } from "react-router-dom";

interface TokenRow {
  user_id: string;
  scope: string | null;
  expires_at: string;
  last_sync_at: string | null;
}

const Fitbit = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<null | "connect" | "sync" | "disconnect">(null);
  const [token, setToken] = useState<TokenRow | null>(null);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from("google_health_tokens" as any)
      .select("user_id, scope, expires_at, last_sync_at")
      .eq("user_id", user.id)
      .maybeSingle();
    setToken((data as any) ?? null);
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [user?.id]);

  // Handle redirect back from OAuth
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const status = params.get("google_health");
    if (!status) return;
    if (status === "connected") toast.success("Fitbit connected!");
    else toast.error(`Connection failed (${status})`);
    window.history.replaceState({}, "", window.location.pathname);
    load();
    // eslint-disable-next-line
  }, []);

  const connect = async () => {
    setBusy("connect");
    try {
      const { data, error } = await supabase.functions.invoke("google-health-oauth-start", {
        body: { return_to: `${window.location.origin}/fitbit` },
      });
      if (error) throw error;
      if (!data?.url) throw new Error("No auth URL returned");
      window.location.href = data.url;
    } catch (e: any) {
      toast.error(e.message ?? "Failed to start connection");
      setBusy(null);
    }
  };

  const sync = async (days: number) => {
    setBusy("sync");
    try {
      const { data, error } = await supabase.functions.invoke("google-health-sync", { body: { days } });
      if (error) throw error;
      const res = data?.results?.[0];
      if (res?.error) throw new Error("Sync failed on the device API");
      toast.success(`Synced ${res?.inserted ?? 0} readings from the last ${days} days`);
      await load();
    } catch (e: any) {
      toast.error(e.message ?? "Sync failed");
    } finally {
      setBusy(null);
    }
  };


  const disconnect = async () => {
    if (!user) return;
    setBusy("disconnect");
    try {
      const { error } = await supabase.from("google_health_tokens" as any).delete().eq("user_id", user.id);
      if (error) throw error;
      toast.success("Disconnected");
      setToken(null);
    } catch (e: any) {
      toast.error(e.message ?? "Failed to disconnect");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground">Fitbit / Google Health</h1>
        <p className="text-muted-foreground mt-1">Sleep, steps, heart rate, weight & SpO₂</p>
      </div>

      <div className="bg-card shadow-card rounded-xl p-6 md:p-8">
        {loading ? (
          <div className="flex items-center justify-center min-h-[200px]"><Loader2 className="animate-spin text-muted-foreground" /></div>
        ) : token ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="text-primary" />
              <div>
                <p className="font-semibold">Connected</p>
                <p className="text-sm text-muted-foreground">
                  Last sync: {token.last_sync_at ? formatDistanceToNow(new Date(token.last_sync_at), { addSuffix: true }) : "never"}
                </p>
              </div>
            </div>
            {token.scope && (
              <p className="text-xs text-muted-foreground">Scopes: {token.scope}</p>
            )}
            <div className="flex flex-wrap gap-2 pt-2">
              <Button onClick={() => sync(30)} disabled={busy !== null}>
                {busy === "sync" ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <RefreshCw className="w-4 h-4 mr-2" />}
                Sync now (30 days)
              </Button>
              <Button variant="secondary" onClick={() => sync(365)} disabled={busy !== null}>
                <RefreshCw className="w-4 h-4 mr-2" />
                Full history (1 year)
              </Button>

              <Button variant="outline" onClick={disconnect} disabled={busy !== null}>
                {busy === "disconnect" ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Unplug className="w-4 h-4 mr-2" />}
                Disconnect
              </Button>
            </div>
            <p className="text-sm text-muted-foreground pt-1">
              Synced data (steps, distance, active zone minutes, resting heart rate, HRV, SpO₂, breathing rate, sleep &amp; deep/REM sleep, weight) appears on{" "}
              <Link to="/health-metrics" className="text-primary underline">Health Metrics</Link>.
            </p>
          </div>

        ) : (
          <div className="flex flex-col items-center justify-center text-center min-h-[260px]">
            <Watch className="w-12 h-12 text-muted-foreground/40 mb-4" />
            <p className="text-muted-foreground font-medium mb-1">Fitbit not connected</p>
            <p className="text-sm text-muted-foreground/80 max-w-md mb-6">
              Connect your Fitbit (via Google Health) to automatically sync steps, heart rate, sleep, weight, and SpO₂ into your dashboard.
            </p>
            <Button onClick={connect} disabled={busy !== null} size="lg">
              {busy === "connect" ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Watch className="w-4 h-4 mr-2" />}
              Connect Fitbit
            </Button>
          </div>
        )}
      </div>

      <div className="text-xs text-muted-foreground bg-muted/40 rounded-lg p-4">
        <p className="font-medium mb-1">Setup note</p>
        <p>
          In Google Cloud Console → OAuth client, add this Authorized redirect URI:
          <br />
          <code className="text-[11px] break-all">{`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/google-health-oauth-callback`}</code>
        </p>
      </div>
    </div>
  );
};

export default Fitbit;

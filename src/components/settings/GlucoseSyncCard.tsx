import { useEffect, useState } from "react";
import { Activity, Loader2, RefreshCw } from "lucide-react";
import { format } from "date-fns";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export const GlucoseSyncCard = () => {
  const { user } = useAuth();
  const [enabled, setEnabled] = useState(false);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("glucose_settings")
      .select("libre_enabled,last_sync_at")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        setEnabled(!!data?.libre_enabled);
        setLastSync(data?.last_sync_at ?? null);
        setLoading(false);
      });
  }, [user]);

  const syncNow = async () => {
    setSyncing(true);
    const { data, error } = await supabase.functions.invoke("libre-sync");
    setSyncing(false);
    if (error) {
      toast.error("Sync failed — check the LibreLinkUp share is active");
      return;
    }
    setLastSync(new Date().toISOString());
    toast.success(`Synced ${(data as { synced?: number })?.synced ?? 0} readings`);
  };

  const toggle = async (next: boolean) => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase
      .from("glucose_settings")
      .upsert({ user_id: user.id, libre_enabled: next }, { onConflict: "user_id" });
    setSaving(false);
    if (error) {
      toast.error("Could not update glucose sensor sync");
      return;
    }
    setEnabled(next);
    if (next) {
      toast.success("Glucose sensor sync turned on — pulling readings now");
      syncNow();
    } else {
      toast.success("Glucose sensor sync turned off");
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Activity className="w-5 h-5 text-primary" /> Glucose Sensor (Libre)
        </CardTitle>
        <CardDescription>
          Turn on while you wear a FreeStyle Libre sensor. Your past readings stay saved either way.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <Label htmlFor="libre-sync" className="font-medium">Sync from LibreLinkUp</Label>
            <p className="text-sm text-muted-foreground">
              Runs 3 times a day — 6 AM, 2 PM and 10 PM
            </p>
          </div>
          <Switch
            id="libre-sync"
            checked={enabled}
            disabled={loading || saving}
            onCheckedChange={toggle}
          />
        </div>
        {enabled && (
          <div className="flex items-center justify-between gap-4 rounded-lg bg-muted/50 p-3">
            <p className="text-sm text-muted-foreground">
              Last sync: {lastSync ? format(new Date(lastSync), "dd MMM, h:mm a") : "never"}
            </p>
            <Button size="sm" variant="outline" onClick={syncNow} disabled={syncing}>
              {syncing ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <RefreshCw className="w-4 h-4 mr-2" />}
              Sync now
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

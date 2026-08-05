import { Bell, Globe, Moon, Shield, Sun } from "lucide-react";
import { useState } from "react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface AppPreferencesCardProps {
  pushEnabled: boolean;
  setPushEnabled: (v: boolean) => void;
  escalationEnabled: boolean;
  setEscalationEnabled: (v: boolean) => void;
  timezone: string;
  setTimezone: (v: string) => void;
}

const TIMEZONES = [
  { value: "Asia/Kolkata", label: "India (IST)" },
  { value: "America/New_York", label: "US Eastern" },
  { value: "America/Chicago", label: "US Central" },
  { value: "America/Denver", label: "US Mountain" },
  { value: "America/Los_Angeles", label: "US Pacific" },
  { value: "Europe/London", label: "UK (GMT/BST)" },
  { value: "Europe/Berlin", label: "Central Europe" },
  { value: "Asia/Dubai", label: "Dubai (GST)" },
  { value: "Asia/Singapore", label: "Singapore (SGT)" },
  { value: "Australia/Sydney", label: "Sydney (AEST)" },
];

export const AppPreferencesCard = ({
  pushEnabled, setPushEnabled,
  escalationEnabled, setEscalationEnabled,
  timezone, setTimezone,
}: AppPreferencesCardProps) => {
  const { theme, setTheme } = useTheme();
  const isDark = theme === "dark";
  const [testing, setTesting] = useState(false);

  const sendTestNotification = async () => {
    setTesting(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-push", {
        body: {
          title: "🔔 Test notification",
          body: "Reminders are working on this device.",
          tag: "test",
          url: "/",
        },
      });
      if (error) throw error;
      if (!data?.sent) {
        toast.error("No device registered yet — allow notifications first.");
      } else {
        toast.success("Test notification sent!");
      }
    } catch {
      toast.error("Could not send the test notification.");
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Shield className="w-5 h-5 text-primary" /> App Preferences
        </CardTitle>
        <CardDescription>Customize notifications and app behavior</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Dark Mode */}
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="flex items-center gap-2">
              {isDark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              Dark Mode
            </Label>
            <p className="text-xs text-muted-foreground">Switch between light and dark theme</p>
          </div>
          <Switch
            checked={isDark}
            onCheckedChange={(checked) => setTheme(checked ? "dark" : "light")}
          />
        </div>

        {/* Push Notifications */}
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="flex items-center gap-2"><Bell className="w-4 h-4" /> Push Notifications</Label>
            <p className="text-xs text-muted-foreground">Get reminders for habits & supplements</p>
          </div>
          <Switch checked={pushEnabled} onCheckedChange={setPushEnabled} />
        </div>

        <Button variant="outline" size="sm" onClick={sendTestNotification} disabled={testing}>
          {testing ? "Sending…" : "Send test notification"}
        </Button>

        {/* K-Glim Escalation */}
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="flex items-center gap-2"><Bell className="w-4 h-4 text-destructive" /> K-Glim Escalation</Label>
            <p className="text-xs text-muted-foreground">Critical medication reminders at 9:30, 9:45, 10:00 PM</p>
          </div>
          <Switch checked={escalationEnabled} onCheckedChange={setEscalationEnabled} />
        </div>

        {/* Timezone */}
        <div className="space-y-2">
          <Label className="flex items-center gap-2"><Globe className="w-4 h-4" /> Timezone</Label>
          <Select value={timezone} onValueChange={setTimezone}>
            <SelectTrigger><SelectValue placeholder="Select timezone" /></SelectTrigger>
            <SelectContent>
              {TIMEZONES.map((tz) => (
                <SelectItem key={tz.value} value={tz.value}>{tz.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardContent>
    </Card>
  );
};

import { Bell, Globe, Shield } from "lucide-react";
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
}: AppPreferencesCardProps) => (
  <Card>
    <CardHeader>
      <CardTitle className="flex items-center gap-2 text-lg">
        <Shield className="w-5 h-5 text-primary" /> App Preferences
      </CardTitle>
      <CardDescription>Customize notifications and app behavior</CardDescription>
    </CardHeader>
    <CardContent className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="space-y-0.5">
          <Label className="flex items-center gap-2"><Bell className="w-4 h-4" /> Push Notifications</Label>
          <p className="text-xs text-muted-foreground">Get reminders for habits & supplements</p>
        </div>
        <Switch checked={pushEnabled} onCheckedChange={setPushEnabled} />
      </div>

      <div className="flex items-center justify-between">
        <div className="space-y-0.5">
          <Label className="flex items-center gap-2"><Bell className="w-4 h-4 text-destructive" /> K-Glim Escalation</Label>
          <p className="text-xs text-muted-foreground">Critical medication reminders at 9:30, 9:45, 10:00 PM</p>
        </div>
        <Switch checked={escalationEnabled} onCheckedChange={setEscalationEnabled} />
      </div>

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

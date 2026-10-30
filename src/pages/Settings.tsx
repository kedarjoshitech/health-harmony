import { useState, useEffect } from "react";
import { Heart, Apple, LogOut, Save, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { AccountCard } from "@/components/settings/AccountCard";
import { BodyMetricsCard } from "@/components/settings/BodyMetricsCard";
import { BadgeSelector } from "@/components/settings/BadgeSelector";
import { AppPreferencesCard } from "@/components/settings/AppPreferencesCard";
import { BackupCard } from "@/components/settings/BackupCard";
import { RestoreCard } from "@/components/settings/RestoreCard";
import { GlucoseSyncCard } from "@/components/settings/GlucoseSyncCard";

const HEALTH_CONDITIONS = [
  "Diabetes", "Hypertension", "Heart Disease", "Asthma", "Thyroid",
  "PCOS", "Anxiety", "Depression", "Arthritis", "Back Pain", "Joint Pain",
  "Migraine", "Insomnia", "Acid Reflux", "Anemia", "None"
];

const DIETARY_GOALS = [
  "Weight Loss", "Muscle Gain", "Better Sleep", "Stress Reduction",
  "More Energy", "Better Digestion", "Heart Health", "Reduce Sugar",
  "Increase Protein", "Eat More Vegetables", "Quit Junk Food",
  "Stay Hydrated", "Reduce Caffeine"
];

const SettingsPage = () => {
  const { user, signOut } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [displayName, setDisplayName] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [weightKg, setWeightKg] = useState("");
  const [healthConditions, setHealthConditions] = useState<string[]>([]);
  const [dietaryGoals, setDietaryGoals] = useState<string[]>([]);
  const [pushEnabled, setPushEnabled] = useState(true);
  const [escalationEnabled, setEscalationEnabled] = useState(true);
  const [timezone, setTimezone] = useState("Asia/Kolkata");

  useEffect(() => {
    if (user) fetchProfile();
  }, [user]);

  const fetchProfile = async () => {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", user!.id)
        .maybeSingle();

      if (error) throw error;
      if (data) {
        setDisplayName(data.display_name || "");
        setAge(data.age?.toString() || "");
        setGender(data.gender || "");
        setHeightCm(data.height_cm?.toString() || "");
        setWeightKg(data.weight_kg?.toString() || "");
        setHealthConditions(data.health_conditions || []);
        setDietaryGoals(data.dietary_goals || []);
        setTimezone(data.timezone || "Asia/Kolkata");
      }
    } catch {
      toast.error("Failed to load profile");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!displayName.trim()) {
      toast.error("Display name is required");
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          display_name: displayName.trim(),
          age: age ? parseInt(age) : null,
          gender: gender || null,
          height_cm: heightCm ? parseFloat(heightCm) : null,
          weight_kg: weightKg ? parseFloat(weightKg) : null,
          health_conditions: healthConditions,
          dietary_goals: dietaryGoals,
          timezone,
        })
        .eq("user_id", user!.id);

      if (error) throw error;
      toast.success("Profile updated successfully!");
    } catch {
      toast.error("Failed to save profile");
    } finally {
      setSaving(false);
    }
  };

  const toggleItem = (item: string, list: string[], setList: (v: string[]) => void) => {
    setList(list.includes(item) ? list.filter((i) => i !== item) : [...list, item]);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground">Settings</h1>
        <p className="text-muted-foreground mt-1">Manage your profile and preferences</p>
      </div>

      <AccountCard
        email={user?.email || ""}
        displayName={displayName} setDisplayName={setDisplayName}
        age={age} setAge={setAge}
        gender={gender} setGender={setGender}
      />

      <BodyMetricsCard
        heightCm={heightCm} setHeightCm={setHeightCm}
        weightKg={weightKg} setWeightKg={setWeightKg}
      />

      <BadgeSelector
        title="Health Conditions"
        description="Select any that apply"
        icon={Heart}
        items={HEALTH_CONDITIONS}
        selected={healthConditions}
        onToggle={(item) => toggleItem(item, healthConditions, setHealthConditions)}
      />

      <BadgeSelector
        title="Dietary Goals"
        description="What are you working towards?"
        icon={Apple}
        items={DIETARY_GOALS}
        selected={dietaryGoals}
        onToggle={(item) => toggleItem(item, dietaryGoals, setDietaryGoals)}
      />

      <AppPreferencesCard
        pushEnabled={pushEnabled} setPushEnabled={setPushEnabled}
        escalationEnabled={escalationEnabled} setEscalationEnabled={setEscalationEnabled}
        timezone={timezone} setTimezone={setTimezone}
        showDiabetesMedication={healthConditions.includes("Diabetes")}
      />

      {healthConditions.includes("Diabetes") && <GlucoseSyncCard />}

      <BackupCard />
      <RestoreCard />

      <div className="flex flex-col sm:flex-row gap-3">
        <Button onClick={handleSave} disabled={saving} className="flex-1">
          {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
          Save Changes
        </Button>
        <Button variant="outline" onClick={signOut} className="text-destructive border-destructive/30 hover:bg-destructive/10">
          <LogOut className="w-4 h-4 mr-2" /> Sign Out
        </Button>
      </div>
    </div>
  );
};

export default SettingsPage;

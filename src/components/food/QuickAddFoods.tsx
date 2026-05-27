import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Zap, Plus } from "lucide-react";
import { format, subDays } from "date-fns";
import { toast } from "sonner";
import { FOOD_PRESETS, mealTypeEmoji } from "@/lib/foodPresets";

interface FrequentFood {
  food_name: string;
  meal_type: string;
  quantity: string | null;
  source: string;
  veg_type: string;
  calories: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fats_g: number | null;
  count: number;
}

interface Props {
  onChanged?: () => void;
}

export function QuickAddFoods({ onChanged }: Props) {
  const { user } = useAuth();
  const [items, setItems] = useState<FrequentFood[]>([]);
  const [loading, setLoading] = useState(true);
  const [logging, setLogging] = useState<string | null>(null);

  useEffect(() => {
    if (user) load();
  }, [user]);

  async function load() {
    if (!user) return;
    setLoading(true);
    // Pull last 60 days, aggregate by food_name keeping latest values
    const { data } = await supabase
      .from("food_logs")
      .select("food_name, meal_type, quantity, source, veg_type, calories, protein_g, carbs_g, fats_g, consumed_at")
      .eq("user_id", user.id)
      .gte("consumed_at", subDays(new Date(), 60).toISOString())
      .order("consumed_at", { ascending: false });

    const map = new Map<string, FrequentFood>();
    (data || []).forEach((r: any) => {
      const key = r.food_name.toLowerCase();
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, {
          food_name: r.food_name,
          meal_type: r.meal_type,
          quantity: r.quantity,
          source: r.source,
          veg_type: r.veg_type,
          calories: r.calories,
          protein_g: r.protein_g,
          carbs_g: r.carbs_g,
          fats_g: r.fats_g,
          count: 1,
        });
      }
    });

    let top = Array.from(map.values()).sort((a, b) => b.count - a.count).slice(0, 10);

    // If user has fewer than 6, pad with a few sensible presets
    if (top.length < 6) {
      const seeded = ["Poli (Roti)", "Bhaji", "Dal", "Rice", "Curd", "Boiled Eggs"]
        .filter((n) => !map.has(n.toLowerCase()))
        .slice(0, 6 - top.length)
        .map((n) => {
          const p = FOOD_PRESETS.find((x) => x.name === n);
          return {
            food_name: n,
            meal_type: "adhoc",
            quantity: p?.default_serving || "",
            source: "home",
            veg_type: (p?.veg_type as string) || "veg",
            calories: null,
            protein_g: null,
            carbs_g: null,
            fats_g: null,
            count: 0,
          };
        });
      top = [...top, ...seeded];
    }

    setItems(top);
    setLoading(false);
  }

  async function quickLog(f: FrequentFood) {
    if (!user) return;
    setLogging(f.food_name);
    const { error } = await supabase.from("food_logs").insert({
      user_id: user.id,
      food_name: f.food_name,
      meal_type: f.meal_type,
      quantity: f.quantity,
      source: f.source,
      veg_type: f.veg_type,
      consumed_at: new Date().toISOString(),
      calories: f.calories,
      protein_g: f.protein_g,
      carbs_g: f.carbs_g,
      fats_g: f.fats_g,
    });
    setLogging(null);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Logged ${f.food_name}`);
    onChanged?.();
    load();
  }

  if (loading) return null;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <Zap className="w-4 h-4 text-primary" /> Quick Add
          <span className="text-xs font-normal text-muted-foreground ml-1">— one tap to log</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-2">
          {items.map((f) => (
            <Button
              key={f.food_name}
              variant="outline"
              size="sm"
              disabled={logging === f.food_name}
              onClick={() => quickLog(f)}
              className="h-auto py-1.5 px-3 text-xs flex items-center gap-1.5"
              title={`${f.quantity || ""} · ${f.source} · ${f.calories ? f.calories + " kcal" : "no kcal"}`}
            >
              <Plus className="w-3 h-3" />
              <span>{mealTypeEmoji(f.meal_type)}</span>
              <span className="font-medium">{f.food_name}</span>
              {f.count > 0 && (
                <Badge variant="secondary" className="ml-1 text-[9px] px-1 py-0">
                  ×{f.count}
                </Badge>
              )}
            </Button>
          ))}
        </div>
        <p className="text-[10px] text-muted-foreground mt-3">
          Logs the food instantly with the same quantity/source/nutrition you used most recently — edit anytime from Today's Log.
        </p>
      </CardContent>
    </Card>
  );
}

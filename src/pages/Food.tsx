import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";
import { Trash2, Utensils } from "lucide-react";
import { FoodLogDialog } from "@/components/food/FoodLogDialog";
import { NutritionCharts } from "@/components/food/NutritionCharts";
import { QuickAddFoods } from "@/components/food/QuickAddFoods";
import { MEAL_TYPES, mealTypeEmoji, mealTypeLabel, vegTypeColor, type MealType } from "@/lib/foodPresets";
import { toast } from "sonner";
import { motion } from "framer-motion";

interface FoodLog {
  id: string;
  food_name: string;
  meal_type: string;
  quantity: string | null;
  source: string;
  restaurant_name: string | null;
  veg_type: string;
  consumed_at: string;
  notes: string | null;
}

interface FoodItem {
  id: string;
  name: string;
  category: string;
  veg_type: string;
  default_serving: string | null;
  is_preset: boolean;
}

const Food = () => {
  const { user } = useAuth();
  const [logs, setLogs] = useState<FoodLog[]>([]);
  const [items, setItems] = useState<FoodItem[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [defaultMeal, setDefaultMeal] = useState<MealType>("adhoc");
  const [loading, setLoading] = useState(true);

  useEffect(() => { if (user) load(); }, [user]);

  async function load() {
    if (!user) return;
    setLoading(true);
    const today = format(new Date(), "yyyy-MM-dd");
    const [{ data: lg }, { data: it }] = await Promise.all([
      supabase.from("food_logs").select("*").eq("user_id", user.id)
        .gte("consumed_at", `${today}T00:00:00`).lte("consumed_at", `${today}T23:59:59`)
        .order("consumed_at", { ascending: true }),
      supabase.from("food_items").select("*").eq("user_id", user.id).order("name"),
    ]);
    setLogs((lg || []) as FoodLog[]);
    setItems((it || []) as FoodItem[]);
    setLoading(false);
  }

  function open(meal: MealType) { setDefaultMeal(meal); setDialogOpen(true); }

  async function deleteLog(id: string) {
    const { error } = await supabase.from("food_logs").delete().eq("id", id);
    if (error) toast.error(error.message);
    else { toast.success("Removed"); load(); }
  }

  async function deleteItem(id: string) {
    if (!confirm("Delete from your library?")) return;
    const { error } = await supabase.from("food_items").delete().eq("id", id);
    if (error) toast.error(error.message);
    else { toast.success("Deleted"); load(); }
  }

  const grouped = MEAL_TYPES.map((m) => ({
    ...m,
    rows: logs.filter((l) => l.meal_type === m.value),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground flex items-center gap-2">
          <Utensils className="w-6 h-6 text-primary" /> Food Intake
        </h1>
        <p className="text-muted-foreground mt-1">Log your meals — {format(new Date(), "EEEE, MMM d")}</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
        {MEAL_TYPES.map((m) => (
          <Button key={m.value} variant="outline" onClick={() => open(m.value)} className="flex flex-col h-auto py-3">
            <span className="text-xl">{m.emoji}</span>
            <span className="text-xs mt-1">{m.label}</span>
          </Button>
        ))}
      </div>

      <QuickAddFoods onChanged={load} />

      <NutritionCharts />

      <Tabs defaultValue="today">
        <TabsList>
          <TabsTrigger value="today">Today's Log</TabsTrigger>
          <TabsTrigger value="library">My Library ({items.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="today" className="space-y-4 mt-4">
          {loading ? (
            <div className="flex items-center justify-center min-h-[200px]">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
            </div>
          ) : logs.length === 0 ? (
            <Card><CardContent className="py-12 text-center text-muted-foreground">
              No meals logged yet today. Tap a category above to start.
            </CardContent></Card>
          ) : (
            grouped.filter((g) => g.rows.length > 0).map((g, i) => (
              <motion.div key={g.value} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      <span>{g.emoji}</span> {g.label}
                      <Badge variant="outline" className="text-[10px] ml-auto">{g.rows.length}</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {g.rows.map((l) => (
                      <div key={l.id} className="flex items-start justify-between gap-2 p-2 rounded-md bg-muted/40">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium">{l.food_name}</p>
                          <p className="text-xs text-muted-foreground">
                            {l.quantity || "—"} · {format(new Date(l.consumed_at), "h:mm a")}
                            {l.restaurant_name && ` · ${l.restaurant_name}`}
                          </p>
                          <div className="flex gap-1 mt-1">
                            <Badge variant="outline" className={`text-[9px] ${vegTypeColor(l.veg_type)}`}>{l.veg_type}</Badge>
                            <Badge variant="outline" className="text-[9px]">{l.source}</Badge>
                          </div>
                        </div>
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => deleteLog(l.id)}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </motion.div>
            ))
          )}
        </TabsContent>

        <TabsContent value="library" className="mt-4">
          <Card>
            <CardContent className="pt-6">
              {items.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">
                  No saved foods yet. Foods you log will be saved here for quick access.
                </p>
              ) : (
                <div className="divide-y">
                  {items.map((it) => (
                    <div key={it.id} className="flex items-center justify-between py-2">
                      <div>
                        <p className="text-sm font-medium">{it.name}</p>
                        <p className="text-xs text-muted-foreground">{it.category} · {it.default_serving || "—"}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[9px]">{it.veg_type}</Badge>
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => deleteItem(it.id)}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <FoodLogDialog open={dialogOpen} onOpenChange={setDialogOpen} defaultMealType={defaultMeal} onLogged={load} />
    </div>
  );
};

export default Food;

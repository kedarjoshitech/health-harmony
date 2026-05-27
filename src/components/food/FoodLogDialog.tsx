import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { format } from "date-fns";
import {
  FOOD_CATEGORIES,
  FOOD_PRESETS,
  MEAL_TYPES,
  SOURCES,
  VEG_TYPES,
  type FoodCategory,
  type MealType,
  type VegType,
  type FoodSource,
} from "@/lib/foodPresets";
import { Search, Plus, Sparkles } from "lucide-react";

interface FoodItemRow {
  id: string;
  name: string;
  category: string;
  veg_type: string;
  default_serving: string | null;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultMealType?: MealType;
  onLogged?: () => void;
}

export function FoodLogDialog({ open, onOpenChange, defaultMealType = "adhoc", onLogged }: Props) {
  const { user } = useAuth();
  const [tab, setTab] = useState<"pick" | "custom">("pick");
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState<FoodCategory | "all">("all");
  const [items, setItems] = useState<FoodItemRow[]>([]);
  const [mealType, setMealType] = useState<MealType>(defaultMealType);
  const [quantity, setQuantity] = useState("");
  const [source, setSource] = useState<FoodSource>("home");
  const [restaurant, setRestaurant] = useState("");
  const [vegType, setVegType] = useState<VegType>("veg");
  const [customName, setCustomName] = useState("");
  const [notes, setNotes] = useState("");
  const [time, setTime] = useState(format(new Date(), "HH:mm"));
  const [saving, setSaving] = useState(false);
  const [picked, setPicked] = useState<{ id: string | null; name: string } | null>(null);
  const [calories, setCalories] = useState<string>("");
  const [proteinG, setProteinG] = useState<string>("");
  const [carbsG, setCarbsG] = useState<string>("");
  const [fatsG, setFatsG] = useState<string>("");
  const [estimating, setEstimating] = useState(false);
  const [estimateNote, setEstimateNote] = useState<string>("");

  useEffect(() => {
    if (!open) return;
    setMealType(defaultMealType);
    setTime(format(new Date(), "HH:mm"));
    setPicked(null);
    setCustomName("");
    setQuantity("");
    setNotes("");
    setCalories("");
    setProteinG("");
    setCarbsG("");
    setFatsG("");
    setEstimateNote("");
    loadItems();
  }, [open, defaultMealType]);

  async function loadItems() {
    if (!user) return;
    const { data } = await supabase
      .from("food_items")
      .select("id,name,category,veg_type,default_serving")
      .eq("user_id", user.id)
      .order("name");
    setItems((data || []) as FoodItemRow[]);
  }

  // Merge presets + user items for picking
  const merged = useMemo(() => {
    const userByName = new Map(items.map((i) => [i.name.toLowerCase(), i]));
    const presetRows = FOOD_PRESETS.filter((p) => !userByName.has(p.name.toLowerCase())).map((p) => ({
      id: null as string | null,
      name: p.name,
      category: p.category,
      veg_type: p.veg_type,
      default_serving: p.default_serving,
    }));
    const all = [...items, ...presetRows];
    const q = search.trim().toLowerCase();
    return all
      .filter((r) => catFilter === "all" || r.category === catFilter)
      .filter((r) => !q || r.name.toLowerCase().includes(q));
  }, [items, search, catFilter]);

  function pick(row: typeof merged[number]) {
    setPicked({ id: row.id, name: row.name });
    setVegType(row.veg_type as VegType);
    if (!quantity) setQuantity(row.default_serving || "");
  }

  async function ensureFoodItem(name: string, category: FoodCategory, vt: VegType, serving: string): Promise<string | null> {
    if (!user) return null;
    const existing = items.find((i) => i.name.toLowerCase() === name.toLowerCase());
    if (existing) return existing.id;
    const { data, error } = await supabase
      .from("food_items")
      .insert({ user_id: user.id, name, category, veg_type: vt, default_serving: serving || null })
      .select("id")
      .single();
    if (error) return null;
    return data.id;
  }

  async function estimate() {
    const name = tab === "pick" ? picked?.name : customName.trim();
    if (!name) { toast.error("Pick or enter a food first"); return; }
    setEstimating(true);
    setEstimateNote("");
    try {
      const { data, error } = await supabase.functions.invoke("estimate-nutrition", {
        body: {
          food_name: name,
          quantity: quantity || "1 standard serving",
          source,
          veg_type: vegType,
          meal_type: mealType,
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setCalories(String(data.calories ?? ""));
      setProteinG(String(data.protein_g ?? ""));
      setCarbsG(String(data.carbs_g ?? ""));
      setFatsG(String(data.fats_g ?? ""));
      setEstimateNote(`AI estimate (${data.confidence || "medium"}): ${data.note || ""}`);
      toast.success("Estimated — review and edit if needed");
    } catch (e: any) {
      toast.error(e?.message || "Estimate failed");
    } finally {
      setEstimating(false);
    }
  }


  async function save() {
    if (!user) return;
    let foodName = "";
    let foodItemId: string | null = null;



    if (tab === "pick") {
      if (!picked) { toast.error("Select a food first"); return; }
      foodName = picked.name;
      foodItemId = picked.id;
      // Persist presets to library on first use
      if (!foodItemId) {
        const preset = FOOD_PRESETS.find((p) => p.name === picked.name);
        foodItemId = await ensureFoodItem(
          picked.name,
          (preset?.category as FoodCategory) || "other",
          vegType,
          preset?.default_serving || "",
        );
      }
    } else {
      if (!customName.trim()) { toast.error("Enter a food name"); return; }
      foodName = customName.trim();
      foodItemId = await ensureFoodItem(foodName, "other", vegType, quantity);
    }

    setSaving(true);
    // Build consumed_at from today's date + time
    const [h, m] = time.split(":").map(Number);
    const consumed = new Date();
    consumed.setHours(h || 0, m || 0, 0, 0);

    const { error } = await supabase.from("food_logs").insert({
      user_id: user.id,
      food_item_id: foodItemId,
      food_name: foodName,
      meal_type: mealType,
      quantity: quantity || null,
      source,
      restaurant_name: source !== "home" && restaurant ? restaurant : null,
      veg_type: vegType,
      consumed_at: consumed.toISOString(),
      notes: notes || null,
      calories: calories ? Number(calories) : null,
      protein_g: proteinG ? Number(proteinG) : null,
      carbs_g: carbsG ? Number(carbsG) : null,
      fats_g: fatsG ? Number(fatsG) : null,
    });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Meal logged");
    onLogged?.();
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Log Meal</DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-xs">Meal Type</Label>
            <Select value={mealType} onValueChange={(v) => setMealType(v as MealType)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {MEAL_TYPES.map((m) => (
                  <SelectItem key={m.value} value={m.value}>{m.emoji} {m.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">Time</Label>
            <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </div>
        </div>

        <Tabs value={tab} onValueChange={(v) => setTab(v as "pick" | "custom")}>
          <TabsList className="grid grid-cols-2 w-full">
            <TabsTrigger value="pick"><Search className="w-3 h-3 mr-1" /> Pick from list</TabsTrigger>
            <TabsTrigger value="custom"><Plus className="w-3 h-3 mr-1" /> Custom</TabsTrigger>
          </TabsList>

          <TabsContent value="pick" className="space-y-2">
            <Input placeholder="Search food..." value={search} onChange={(e) => setSearch(e.target.value)} />
            <div className="flex flex-wrap gap-1">
              <Badge variant={catFilter === "all" ? "default" : "outline"} className="cursor-pointer" onClick={() => setCatFilter("all")}>All</Badge>
              {FOOD_CATEGORIES.map((c) => (
                <Badge key={c.value} variant={catFilter === c.value ? "default" : "outline"} className="cursor-pointer" onClick={() => setCatFilter(c.value)}>
                  {c.label}
                </Badge>
              ))}
            </div>
            <div className="max-h-56 overflow-y-auto border rounded-md divide-y">
              {merged.length === 0 && <p className="text-xs text-muted-foreground p-3 text-center">No matches</p>}
              {merged.map((r, idx) => {
                const active = picked && picked.name === r.name;
                return (
                  <button
                    key={`${r.name}-${idx}`}
                    type="button"
                    onClick={() => pick(r)}
                    className={`w-full text-left px-3 py-2 hover:bg-accent flex items-center justify-between ${active ? "bg-accent" : ""}`}
                  >
                    <div>
                      <p className="text-sm font-medium">{r.name}</p>
                      <p className="text-[10px] text-muted-foreground">{r.category} · {r.default_serving || "—"}</p>
                    </div>
                    <Badge variant="outline" className="text-[9px]">{r.veg_type}</Badge>
                  </button>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="custom" className="space-y-2">
            <div>
              <Label className="text-xs">Food name</Label>
              <Input value={customName} onChange={(e) => setCustomName(e.target.value)} placeholder="e.g. Misal Pav" />
            </div>
          </TabsContent>
        </Tabs>

        <div>
          <Label className="text-xs">Quantity / serving</Label>
          <Input value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="e.g. 2 poli + 1 bowl bhaji" />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-xs">Type</Label>
            <div className="flex gap-1 mt-1">
              {VEG_TYPES.map((v) => (
                <Badge key={v.value} variant={vegType === v.value ? "default" : "outline"} className="cursor-pointer" onClick={() => setVegType(v.value)}>
                  {v.label}
                </Badge>
              ))}
            </div>
          </div>
          <div>
            <Label className="text-xs">Source</Label>
            <div className="flex gap-1 mt-1">
              {SOURCES.map((s) => (
                <Badge key={s.value} variant={source === s.value ? "default" : "outline"} className="cursor-pointer" onClick={() => setSource(s.value)}>
                  {s.label}
                </Badge>
              ))}
            </div>
          </div>
        </div>

        {source !== "home" && (
          <div>
            <Label className="text-xs">Restaurant / Place (optional)</Label>
            <Input value={restaurant} onChange={(e) => setRestaurant(e.target.value)} placeholder="e.g. Hotel Shree" />
          </div>
        )}

        <div className="rounded-md border p-3 space-y-2 bg-muted/30">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-medium">Nutrition (optional)</Label>
            <Button type="button" size="sm" variant="secondary" onClick={estimate} disabled={estimating} className="h-7 text-xs">
              <Sparkles className="w-3 h-3 mr-1" />
              {estimating ? "Estimating..." : "Auto-estimate"}
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-[10px] text-muted-foreground">Calories (kcal)</Label>
              <Input type="number" inputMode="decimal" value={calories} onChange={(e) => setCalories(e.target.value)} placeholder="—" />
            </div>
            <div>
              <Label className="text-[10px] text-muted-foreground">Protein (g)</Label>
              <Input type="number" inputMode="decimal" value={proteinG} onChange={(e) => setProteinG(e.target.value)} placeholder="—" />
            </div>
            <div>
              <Label className="text-[10px] text-muted-foreground">Carbs (g)</Label>
              <Input type="number" inputMode="decimal" value={carbsG} onChange={(e) => setCarbsG(e.target.value)} placeholder="—" />
            </div>
            <div>
              <Label className="text-[10px] text-muted-foreground">Fats (g)</Label>
              <Input type="number" inputMode="decimal" value={fatsG} onChange={(e) => setFatsG(e.target.value)} placeholder="—" />
            </div>
          </div>
          {estimateNote && <p className="text-[10px] text-muted-foreground italic">{estimateNote}</p>}
        </div>

        <div>
          <Label className="text-xs">Notes (optional)</Label>
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} disabled={saving}>{saving ? "Saving..." : "Log Meal"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

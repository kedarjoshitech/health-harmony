import { useState } from "react";
import { BarChart3, Loader2, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { buildNutritionInsights, type NutritionLog, type RuleBasedInsight } from "@/lib/nutritionInsights";

export function NutritionInsightsCard() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [insights, setInsights] = useState<RuleBasedInsight[] | null>(null);
  const [days, setDays] = useState("7");

  const generate = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const period = Number(days);
      const since = new Date(Date.now() - period * 86400000).toISOString();
      const [food, water, supplements] = await Promise.all([
        supabase.from("food_logs").select("consumed_at,food_name,source,calories,protein_g,carbs_g,fats_g").eq("user_id", user.id).gte("consumed_at", since),
        supabase.from("water_logs").select("amount_ml").eq("user_id", user.id).gte("logged_at", since),
        supabase.from("supplement_logs").select("id").eq("user_id", user.id).eq("status", "taken").gte("taken_at", since),
      ]);
      const firstError = food.error || water.error || supplements.error;
      if (firstError) throw firstError;
      const waterMl = (water.data || []).reduce((sum, row) => sum + Number(row.amount_ml || 0), 0);
      setInsights(buildNutritionInsights((food.data || []) as NutritionLog[], waterMl, supplements.data?.length || 0, period));
    } catch (e: unknown) {
      console.error(e);
      toast.error(e instanceof Error ? e.message : "Failed to calculate insights");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="border-primary/20">
      <CardHeader>
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <BarChart3 className="w-5 h-5 text-primary" /> Nutrition Patterns
            </CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              Rule-based analysis of your recent meals, water and supplements — no paid AI.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Select value={days} onValueChange={setDays}>
              <SelectTrigger className="w-28 h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="3">Last 3 days</SelectItem>
                <SelectItem value="7">Last 7 days</SelectItem>
                <SelectItem value="14">Last 14 days</SelectItem>
                <SelectItem value="30">Last 30 days</SelectItem>
              </SelectContent>
            </Select>
            <Button onClick={generate} disabled={loading} size="sm">
              {loading ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : insights ? <RefreshCw className="w-4 h-4 mr-1" /> : <BarChart3 className="w-4 h-4 mr-1" />}
              {insights ? "Refresh" : "Analyze"}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {!insights && !loading && (
          <div className="text-center py-8 text-sm text-muted-foreground">
            Analyze your logged nutrition, hydration, and supplement patterns using fixed on-device rules.
          </div>
        )}
        {loading && (
          <div className="flex items-center justify-center py-8 text-sm text-muted-foreground gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Calculating patterns…
          </div>
        )}
        {insights && (
          <div className="grid gap-3 md:grid-cols-2">
            {insights.map((insight) => (
              <div key={insight.title} className="rounded-md border border-border p-3">
                <h3 className="font-semibold text-sm text-foreground">{insight.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{insight.detail}</p>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

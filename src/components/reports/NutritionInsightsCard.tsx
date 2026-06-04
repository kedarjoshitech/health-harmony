import { useState } from "react";
import { Sparkles, Loader2, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

// Lightweight markdown renderer: handles ## headings, **bold**, lists, paragraphs.
function renderMarkdown(md: string) {
  const lines = md.split("\n");
  const out: string[] = [];
  let inList = false;
  const closeList = () => { if (inList) { out.push("</ul>"); inList = false; } };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { closeList(); continue; }
    if (line.startsWith("## ")) {
      closeList();
      out.push(`<h3 class="font-display font-semibold text-base mt-4 mb-1 text-primary">${escape(line.slice(3))}</h3>`);
    } else if (line.startsWith("# ")) {
      closeList();
      out.push(`<h2 class="font-display font-bold text-lg mt-4 mb-1">${escape(line.slice(2))}</h2>`);
    } else if (/^[-*]\s/.test(line)) {
      if (!inList) { out.push('<ul class="list-disc pl-5 space-y-1 my-2">'); inList = true; }
      out.push(`<li>${inline(line.replace(/^[-*]\s/, ""))}</li>`);
    } else {
      closeList();
      out.push(`<p class="my-2 leading-relaxed">${inline(line)}</p>`);
    }
  }
  closeList();
  return out.join("");
}
function escape(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function inline(s: string) {
  return escape(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/`(.+?)`/g, '<code class="bg-muted px-1 rounded text-xs">$1</code>');
}

export function NutritionInsightsCard() {
  const [loading, setLoading] = useState(false);
  const [insights, setInsights] = useState<string | null>(null);
  const [days, setDays] = useState("7");

  const generate = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("nutrition-insights", {
        body: { days: parseInt(days) },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      setInsights((data as any).insights);
    } catch (e: any) {
      console.error(e);
      const msg = e?.message || "Failed to generate insights";
      if (msg.includes("Rate limit")) toast.error("Rate limited. Try again in a minute.");
      else if (msg.includes("credits")) toast.error("AI credits exhausted. Add credits to continue.");
      else toast.error(msg);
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
              <Sparkles className="w-5 h-5 text-primary" /> AI Nutrition Insights
            </CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              Personalized analysis of your recent meals, water and supplements.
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
              {loading ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : insights ? <RefreshCw className="w-4 h-4 mr-1" /> : <Sparkles className="w-4 h-4 mr-1" />}
              {insights ? "Refresh" : "Generate"}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {!insights && !loading && (
          <div className="text-center py-8 text-sm text-muted-foreground">
            Click <b>Generate</b> to get a personalized AI breakdown of your nutrition trends, what's working, what to watch, and 3 practical tips.
          </div>
        )}
        {loading && (
          <div className="flex items-center justify-center py-8 text-sm text-muted-foreground gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Analyzing your data…
          </div>
        )}
        {insights && (
          <div
            className="prose prose-sm max-w-none text-foreground"
            dangerouslySetInnerHTML={{ __html: renderMarkdown(insights) }}
          />
        )}
      </CardContent>
    </Card>
  );
}

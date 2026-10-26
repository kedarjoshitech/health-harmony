import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { format } from "date-fns";
import { CalendarRange, FileDown, Loader2, BellRing } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { downloadDoctorPdf } from "@/lib/doctorReport";
import { lastMonthRange, lastWeekRange, thisMonthSoFar, type ReviewRange } from "@/lib/reviewPeriods";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type Kind = "week" | "month" | "mtd";

export const ReviewReportsCard = () => {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const highlight = params.get("review");
  const [busy, setBusy] = useState<Kind | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (highlight && ref.current) ref.current.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [highlight]);

  const week = lastWeekRange();
  const month = lastMonthRange();
  const mtd = thisMonthSoFar();

  const run = async (kind: Kind, range: ReviewRange, title: string) => {
    if (!user) return;
    setBusy(kind);
    try {
      await downloadDoctorPdf({ userId: user.id, from: range.from, to: range.to, title });
    } catch (e) {
      console.error(e);
      toast.error("Couldn't build the report. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  const items: { kind: Kind; label: string; sub: string; range: ReviewRange; title: string; primary: boolean }[] = [
    {
      kind: "month",
      label: `${format(month.from, "MMMM yyyy")} report`,
      sub: "Full previous month",
      range: month,
      title: `Monthly Health Review — ${format(month.from, "MMMM yyyy")}`,
      primary: highlight === "month",
    },
    {
      kind: "week",
      label: `Last week report`,
      sub: `${format(week.from, "d MMM")} – ${format(week.to, "d MMM")}`,
      range: week,
      title: `Weekly Health Review — ${format(week.from, "d MMM")} to ${format(week.to, "d MMM yyyy")}`,
      primary: highlight === "week",
    },
    {
      kind: "mtd",
      label: `${format(mtd.from, "MMMM")} so far`,
      sub: `1 – ${format(mtd.to, "d MMM")}`,
      range: mtd,
      title: `Health Review — ${format(mtd.from, "MMMM yyyy")} (to date)`,
      primary: false,
    },
  ];

  return (
    <div ref={ref}>
      <Card className={cn(highlight && "ring-2 ring-primary")}>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <CalendarRange className="w-5 h-5 text-primary" /> Weekly & Monthly Review
          </CardTitle>
          <CardDescription className="flex items-start gap-1.5">
            <BellRing className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            You get a phone notification every Monday and on the 1st of each month. Each PDF covers everything: health
            metrics, glucose, supplements, food, water, workouts, habits and pain.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-3">
          {items.map((it) => (
            <Button
              key={it.kind}
              variant={it.primary ? "default" : "outline"}
              className="h-auto py-3 flex flex-col items-start gap-0.5 text-left"
              disabled={busy !== null}
              onClick={() => run(it.kind, it.range, it.title)}
            >
              <span className="flex items-center gap-1.5 font-semibold">
                {busy === it.kind ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
                {it.label}
              </span>
              <span className="text-xs opacity-80 font-normal">{it.sub}</span>
            </Button>
          ))}
        </CardContent>
      </Card>
    </div>
  );
};

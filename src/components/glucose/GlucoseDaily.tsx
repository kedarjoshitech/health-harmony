import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Download, FileText } from "lucide-react";
import { format } from "date-fns";
import {
  Area, AreaChart, CartesianGrid, ReferenceArea, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis,
} from "recharts";
import { groupByDay, exportGlucoseDayReport, exportGlucoseCsv, type GReading } from "@/lib/glucoseReport";

interface Props {
  readings: GReading[];
  targetLow: number;
  targetHigh: number;
  personName: string;
}

const DAY_OPTIONS = [7, 14, 30, 90];

export default function GlucoseDaily({ readings, targetLow, targetHigh, personName }: Props) {
  const [limit, setLimit] = useState(14);

  const days = useMemo(
    () => groupByDay(readings, { target_low: targetLow, target_high: targetHigh }).slice(0, limit),
    [readings, targetLow, targetHigh, limit],
  );

  const scoped = useMemo(() => days.flatMap((d) => d.readings), [days]);

  if (!readings.length) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          No CGM readings yet. Sync your sensor first.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="py-4 flex flex-wrap items-center gap-3 justify-between">
          <div className="flex gap-1 flex-wrap">
            {DAY_OPTIONS.map((d) => (
              <Button key={d} size="sm" variant={limit === d ? "default" : "outline"} onClick={() => setLimit(d)}>
                Last {d} days
              </Button>
            ))}
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" className="gap-2" onClick={() => exportGlucoseCsv(scoped, { target_low: targetLow, target_high: targetHigh })}>
              <Download className="w-4 h-4" /> CSV
            </Button>
            <Button size="sm" className="gap-2" onClick={() => exportGlucoseDayReport(scoped, { target_low: targetLow, target_high: targetHigh }, personName)}>
              <FileText className="w-4 h-4" /> Day-wise PDF
            </Button>
          </div>
        </CardContent>
      </Card>

      {days.map((day) => {
        const data = day.readings.map((r) => ({
          t: format(new Date(r.recorded_at), "HH:mm"),
          value: Number(r.value_mgdl),
        }));
        return (
          <Card key={day.key}>
            <CardHeader className="pb-2 flex flex-row items-center justify-between flex-wrap gap-2">
              <CardTitle className="text-base">{day.label}</CardTitle>
              <div className="flex gap-1 flex-wrap">
                <Badge variant="secondary">Avg {day.avg}</Badge>
                <Badge variant="outline">{day.min}–{day.max}</Badge>
                <Badge className={day.tir >= 70 ? "bg-emerald-500/15 text-emerald-600" : "bg-amber-500/15 text-amber-600"}>
                  TIR {day.tir}%
                </Badge>
                <Badge variant="outline">CV {day.cv}%</Badge>
                <Badge variant="outline">GMI {day.gmi}%</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data}>
                    <defs>
                      <linearGradient id="gDay" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.4} />
                        <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <ReferenceArea y1={targetLow} y2={targetHigh} fill="hsl(var(--primary))" fillOpacity={0.07} />
                    <XAxis dataKey="t" tick={{ fontSize: 10 }} minTickGap={40} />
                    <YAxis domain={[40, (m: number) => Math.max(260, m + 20)]} tick={{ fontSize: 10 }} width={34} />
                    <RTooltip />
                    <Area type="monotone" dataKey="value" stroke="hsl(var(--primary))" fill="url(#gDay)" strokeWidth={2} dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                {day.readings.length} readings · below target {day.lowPct}% · above target {day.highPct}%
              </p>
              {day.readings.some((r) => r.notes) && (
                <div className="mt-2 space-y-1">
                  {day.readings.filter((r) => r.notes).map((r, i) => (
                    <p key={i} className="text-xs">
                      <span className="text-muted-foreground">{format(new Date(r.recorded_at), "HH:mm")} · {Number(r.value_mgdl)} mg/dL — </span>
                      {r.notes}
                    </p>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

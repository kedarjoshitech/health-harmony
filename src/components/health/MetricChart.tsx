import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, ResponsiveContainer } from "recharts";
import { format } from "date-fns";

interface MetricChartProps {
  title: string;
  icon: string;
  data: { recorded_at: string; value: number }[];
  unit: string;
  color: string;
  normalRange?: { min: number; max: number };
}

const MetricChart = ({ title, icon, data, unit, color, normalRange }: MetricChartProps) => {
  const chartData = useMemo(
    () =>
      data
        .slice()
        .sort((a, b) => new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime())
        .map((d) => ({
          date: format(new Date(d.recorded_at), "MMM dd"),
          value: d.value,
        })),
    [data]
  );

  const latestValue = chartData.length > 0 ? chartData[chartData.length - 1]?.value : null;

  const chartConfig = {
    value: { label: title, color },
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <span>{icon}</span> {title}
          </CardTitle>
          {latestValue !== null && (
            <span className="text-lg font-bold text-foreground">
              {latestValue} <span className="text-xs text-muted-foreground font-normal">{unit}</span>
            </span>
          )}
        </div>
        {normalRange && (
          <p className="text-xs text-muted-foreground">
            Normal: {normalRange.min}–{normalRange.max} {unit}
          </p>
        )}
      </CardHeader>
      <CardContent>
        {chartData.length < 2 ? (
          <div className="flex items-center justify-center h-32 text-muted-foreground text-sm">
            {chartData.length === 0 ? "No data yet" : "Need 2+ readings for chart"}
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="h-48 w-full">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border/40" />
              <XAxis dataKey="date" className="text-xs" tick={{ fontSize: 11 }} />
              <YAxis className="text-xs" tick={{ fontSize: 11 }} width={40} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Line
                type="monotone"
                dataKey="value"
                stroke={color}
                strokeWidth={2}
                dot={{ r: 3, fill: color }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
};

export default MetricChart;

"use client";

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { ConsistencyWeekPoint } from "@/lib/dashboard/stats";

const tooltipStyle = {
  backgroundColor: "#111111",
  border: "1px solid #262626",
  borderRadius: "0.75rem",
  color: "#ffffff",
  fontSize: "0.875rem",
} as const;

export function ConsistencyChart({ data }: { data: ConsistencyWeekPoint[] }) {
  const maxValue = Math.max(4, ...data.flatMap((d) => [d.scheduled, d.completed]));

  return (
    <ResponsiveContainer width="100%" height={260}>
      <ComposedChart
        data={data}
        margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
        aria-label="Scheduled versus completed workouts per week"
      >
        <CartesianGrid stroke="#262626" strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fill: "#a3a3a3", fontSize: 12 }}
          axisLine={{ stroke: "#262626" }}
          tickLine={false}
        />
        <YAxis
          tick={{ fill: "#a3a3a3", fontSize: 12 }}
          axisLine={false}
          tickLine={false}
          allowDecimals={false}
          domain={[0, maxValue]}
          width={28}
        />
        <Tooltip
          contentStyle={tooltipStyle}
          labelFormatter={(label) => `Week of ${label}`}
          cursor={{ fill: "#1a1a1a" }}
        />
        <Bar
          dataKey="scheduled"
          name="Scheduled"
          fill="#3f3f46"
          radius={[6, 6, 0, 0]}
          maxBarSize={28}
        />
        <Line
          type="monotone"
          dataKey="completed"
          name="Completed"
          stroke="#86efac"
          strokeWidth={2.5}
          dot={{ fill: "#86efac", r: 3 }}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

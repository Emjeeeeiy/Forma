"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import type { VolumeWeekPoint } from "@/lib/dashboard/stats";
import { formatNumber } from "@/lib/utils";

const tooltipStyle = {
  backgroundColor: "#111111",
  border: "1px solid #262626",
  borderRadius: "0.75rem",
  color: "#ffffff",
  fontSize: "0.875rem",
} as const;

export function VolumeChart({ data }: { data: VolumeWeekPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart
        data={data}
        margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
        aria-label="Training volume per week in kilograms"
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
          tickFormatter={(value: number | string) => formatNumber(Number(value), 0)}
          width={44}
        />
        <Tooltip
          contentStyle={tooltipStyle}
          formatter={(value, _name, item) => [
            `${formatNumber(Number(value ?? 0), 0)} kg (${item?.payload?.sessions ?? 0} sessions)`,
            "Volume",
          ]}
          labelFormatter={(label) => `Week of ${label}`}
          cursor={{ fill: "#1a1a1a" }}
        />
        <Bar dataKey="volumeKg" fill="#22c55e" radius={[6, 6, 0, 0]} maxBarSize={36} />
      </BarChart>
    </ResponsiveContainer>
  );
}

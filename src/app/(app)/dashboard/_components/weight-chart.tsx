"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { WeightPoint } from "@/lib/dashboard/stats";
import { formatNumber } from "@/lib/utils";

const tooltipStyle = {
  backgroundColor: "#111111",
  border: "1px solid #262626",
  borderRadius: "0.75rem",
  color: "#ffffff",
  fontSize: "0.875rem",
} as const;

export function WeightChart({ data, goalKg }: { data: WeightPoint[]; goalKg: number | null }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart
        data={data}
        margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
        aria-label="Body weight trend in kilograms"
      >
        <CartesianGrid stroke="#262626" strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fill: "#a3a3a3", fontSize: 12 }}
          axisLine={{ stroke: "#262626" }}
          tickLine={false}
          minTickGap={24}
        />
        <YAxis
          tick={{ fill: "#a3a3a3", fontSize: 12 }}
          axisLine={false}
          tickLine={false}
          domain={["auto", "auto"]}
          tickFormatter={(value: number | string) => formatNumber(Number(value), 1)}
          width={44}
        />
        <Tooltip
          contentStyle={tooltipStyle}
          formatter={(value) => [`${formatNumber(Number(value ?? 0), 1)} kg`, "Weight"]}
          cursor={{ stroke: "#262626" }}
        />
        <Line
          type="monotone"
          dataKey="weightKg"
          stroke="#22c55e"
          strokeWidth={2.5}
          dot={{ fill: "#86efac", strokeWidth: 0, r: 3 }}
          activeDot={{ r: 5 }}
        />
        {goalKg != null ? (
          <ReferenceLine
            y={goalKg}
            stroke="#f59e0b"
            strokeDasharray="6 4"
            label={{
              value: `Goal ${formatNumber(goalKg, 1)} kg`,
              fill: "#f59e0b",
              fontSize: 12,
              position: "insideTopLeft",
            }}
          />
        ) : null}
      </LineChart>
    </ResponsiveContainer>
  );
}

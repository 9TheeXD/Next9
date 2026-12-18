"use client";

import React, { useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Line,
  ComposedChart,
} from "recharts";

interface MonthlySaved {
  month: string;
  amount: number;
  cumulative: number;
}

interface Props {
  data: MonthlySaved[];
}

interface TooltipPayloadItem {
  payload: MonthlySaved;
}

function CustomTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
}) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="chart-tip">
      <p className="text-xs font-semibold text-cs-dim mb-2">{d.month}</p>
      <div className="space-y-1">
        <p className="text-sm text-cs-amber">
          เดือนนี้: ฿{d.amount.toLocaleString()}
        </p>
        <p className="text-sm text-cs-primary">
          สะสม: ฿{d.cumulative.toLocaleString()}
        </p>
      </div>
    </div>
  );
}

export default function MoneySavedChart({ data }: Props) {
  const tickInterval = useMemo(() => {
    if (data.length <= 6) return 0;
    if (data.length <= 12) return 1;
    return Math.floor(data.length / 6) - 1;
  }, [data.length]);

  return (
    <div className="glass-card p-6">
      <div className="mb-6">
        <h3 className="text-lg font-semibold text-cs-text">
          เงินที่ประหยัดได้
        </h3>
        <p className="text-sm text-cs-mute">
          จำนวนเงินที่ไม่ต้องเสียไปเพราะซื้อบุหรี่ (รายเดือน + สะสม)
        </p>
      </div>

      <div className="chart-container" style={{ height: 300 }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="gradBar" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFB547" stopOpacity={1} />
                <stop offset="100%" stopColor="#FFB547" stopOpacity={0.55} />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="rgba(13,34,64,0.08)"
              vertical={false}
            />
            <XAxis
              dataKey="month"
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#5E728D", fontSize: 11 }}
              interval={tickInterval}
              minTickGap={12}
            />
            <YAxis
              yAxisId="bar"
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#5E728D", fontSize: 11 }}
              tickFormatter={(val: number) => `฿${val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}`}
              width={50}
            />
            <YAxis
              yAxisId="line"
              orientation="right"
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#5E728D", fontSize: 10 }}
              tickFormatter={(val: number) => `฿${val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}`}
              width={50}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(23,103,210,0.06)" }} />
            <Bar
              yAxisId="bar"
              dataKey="amount"
              fill="url(#gradBar)"
              radius={[6, 6, 0, 0]}
              barSize={data.length > 12 ? 16 : 32}
            />
            <Line
              yAxisId="line"
              type="monotone"
              dataKey="cumulative"
              stroke="#1767D2"
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 4, fill: "#1767D2", stroke: "#FFFFFF", strokeWidth: 2 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-4 flex items-center gap-6">
        <div className="flex items-center gap-2">
          <div className="h-2.5 w-2.5 rounded-full bg-cs-sun" />
          <span className="text-xs text-cs-mute">รายเดือน (฿)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="h-2.5 w-2.5 rounded-full bg-cs-primary" />
          <span className="text-xs text-cs-mute">สะสม (฿)</span>
        </div>
      </div>
    </div>
  );
}

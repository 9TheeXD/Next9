"use client";

import React, { useMemo } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

interface ReductionPoint {
  date: string;
  rate: number;
}

interface Props {
  data: ReductionPoint[];
}

interface TooltipPayloadItem {
  payload: ReductionPoint;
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
      <p className="text-xs text-cs-mute mb-1">{d.date}</p>
      <p className={`text-lg font-bold ${d.rate >= 0 ? "text-cs-primary" : "text-cs-amber"}`}>
        {d.rate >= 0 ? "↓" : "↑"} {Math.abs(d.rate)}%
      </p>
      <p className="text-xs text-cs-mute mt-1">
        {d.rate >= 0 ? "ลดลง" : "เพิ่มขึ้น"} เทียบกับ baseline
      </p>
    </div>
  );
}

export default function ReductionRateChart({ data }: Props) {
  const tickInterval = useMemo(() => {
    if (data.length <= 12) return 0;
    if (data.length <= 26) return 1;
    return Math.floor(data.length / 10) - 1;
  }, [data.length]);

  return (
    <div className="glass-card p-6">
      <div className="mb-6">
        <h3 className="text-lg font-semibold text-cs-text">
          อัตราการลดการสูบ
        </h3>
        <p className="text-sm text-cs-mute">
          เปอร์เซ็นต์ที่ลดลงเทียบกับ baseline (รายสัปดาห์)
        </p>
      </div>

      <div className="chart-container" style={{ height: 280 }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 5, right: 16, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="gradReduction" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0A7880" stopOpacity={0.18} />
                <stop offset="100%" stopColor="#0A7880" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="rgba(13,34,64,0.08)"
              vertical={false}
            />
            <XAxis
              dataKey="date"
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#5E728D", fontSize: 11 }}
              interval={tickInterval}
              minTickGap={12}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#5E728D", fontSize: 11 }}
              tickFormatter={(val: number) => `${val}%`}
              domain={["auto", "auto"]}
              width={45}
            />
            <Tooltip content={<CustomTooltip />} />
            <Area
              type="monotone"
              dataKey="rate"
              stroke="#0A7880"
              strokeWidth={2.5}
              fill="url(#gradReduction)"
              dot={false}
              activeDot={{
                r: 5,
                fill: "#0A7880",
                stroke: "#FFFFFF",
                strokeWidth: 2,
              }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

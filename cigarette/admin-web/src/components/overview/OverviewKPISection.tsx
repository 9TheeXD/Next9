"use client";

import React from "react";
import { LuUsers, LuCigaretteOff, LuDollarSign, LuTrendingDown, LuTrendingUp, LuHeart } from "react-icons/lu";
import KPICard from "../KPICard";

interface OverviewKPIs {
  totalSmokers: number;
  totalFamily: number;
  totalCigarettesAvoided: number;
  totalMoneySaved: number;
  averageReductionPercent: number;
  smokersReducing: number;
  smokersIncreasing: number;
  smokersStable: number;
}

interface Props {
  kpis: OverviewKPIs;
}

export default function OverviewKPISection({ kpis }: Props) {
  return (
    <div className="overview-kpi-grid">
      {/* Row 1 — Primary KPIs */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <KPICard
          title="ผู้สูบทั้งหมด"
          value={kpis.totalSmokers}
          subtitle={`ผู้ติดตาม ${kpis.totalFamily} คน`}
          icon={<LuUsers size={20} />}
          gradient="gradient-violet"
        />
        <KPICard
          title="บุหรี่ที่ไม่ได้สูบ"
          value={kpis.totalCigarettesAvoided.toLocaleString()}
          subtitle="สะสมตั้งแต่เริ่มต้น"
          icon={<LuCigaretteOff size={20} />}
          trend={{ value: kpis.averageReductionPercent, isPositive: true }}
          gradient="gradient-emerald"
        />
        <KPICard
          title="เงินที่ประหยัดได้"
          value={`฿${kpis.totalMoneySaved.toLocaleString()}`}
          subtitle="ไม่ต้องเสียไปกับบุหรี่"
          icon={<LuDollarSign size={20} />}
          gradient="gradient-amber"
        />
        <KPICard
          title="อัตราลดลงเฉลี่ย"
          value={`${kpis.averageReductionPercent}%`}
          subtitle="เทียบกับ baseline"
          icon={<LuTrendingDown size={20} />}
          gradient="gradient-rose"
        />
      </div>

      {/* Row 2: where smokers are heading, one card split by hairlines */}
      {(() => {
        const groups = [
          { label: "กำลังลดการสูบ", value: kpis.smokersReducing, icon: <LuTrendingDown size={18} />, color: "var(--color-cs-primary)" },
          { label: "คงที่", value: kpis.smokersStable, icon: <LuHeart size={18} />, color: "var(--color-cs-aqua)" },
          { label: "เพิ่มขึ้น", value: kpis.smokersIncreasing, icon: <LuTrendingUp size={18} />, color: "var(--color-cs-amber)" },
        ];
        const sum = groups.reduce((a, g) => a + g.value, 0);
        return (
          <div className="glass-card mt-5 p-5">
            <div className="grid grid-cols-3 divide-x divide-cs-line">
              {groups.map((g) => (
                <div key={g.label} className="px-3 first:pl-0 sm:px-6">
                  <p className="flex items-center gap-1.5 text-[13px] text-cs-mute sm:text-sm">
                    <span style={{ color: g.color }}>{g.icon}</span>
                    {g.label}
                  </p>
                  <p className="mt-1 text-2xl font-bold tabular-nums sm:text-[28px]" style={{ color: g.color }}>{g.value}</p>
                </div>
              ))}
            </div>
            {sum > 0 && (
              <div className="mt-4 flex h-2 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={groups.map((g) => `${g.label} ${g.value}`).join(", ")}>
                {groups.map((g) => g.value > 0 && <span key={g.label} style={{ flexGrow: g.value, background: g.color }} />)}
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}

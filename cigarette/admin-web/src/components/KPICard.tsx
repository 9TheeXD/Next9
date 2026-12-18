"use client";

import React, { useEffect, useState, useRef } from "react";
import type { KPICardProps } from "@/types";
import { LuArrowDown, LuArrowUp } from "react-icons/lu";

function useAnimatedCount(target: number, duration: number = 1200): number {
  const [count, setCount] = useState(0);
  const prevTarget = useRef(0);

  useEffect(() => {
    const start = prevTarget.current;
    prevTarget.current = target;
    const diff = target - start;
    // Snap when nothing to animate (also covers StrictMode's second effect run) or motion is reduced.
    if (diff === 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setCount(target);
      return;
    }

    const startTime = performance.now();
    let frameId: number;

    function step(currentTime: number) {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(Math.round(start + diff * eased));

      if (progress < 1) {
        frameId = requestAnimationFrame(step);
      }
    }

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [target, duration]);

  return count;
}

export default function KPICard({
  title,
  value,
  subtitle,
  icon,
  trend,
  gradient,
}: KPICardProps) {
  // Only animate real numbers: parseFloat("18,452") or "34%" would drop digits and suffixes.
  const isNumeric = typeof value === "number";
  const numericValue = isNumeric ? value : 0;
  const animatedValue = useAnimatedCount(isNumeric ? numericValue : 0);

  const displayValue = isNumeric
    ? numericValue >= 1000
      ? animatedValue.toLocaleString()
      : animatedValue.toString()
    : value;

  return (
    <div className={`${gradient} cs-lift relative overflow-hidden rounded-[22px] p-5 pl-6`}>
      <span aria-hidden className="absolute inset-y-5 left-0 w-1 rounded-r-full bg-[var(--kpi)]" />
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-medium text-cs-dim">{title}</p>
        <span className="text-[var(--kpi)]">{icon}</span>
      </div>
      <p className="animate-count-up text-[32px] font-bold leading-tight text-cs-text tabular-nums">{displayValue}</p>
      <div className="mt-1 flex items-center gap-2">
        {trend && (
          <span
            className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold ${
              trend.isPositive ? "bg-cs-primary/10 text-cs-primary" : "bg-cs-amber/10 text-cs-amber"
            }`}
          >
            {trend.isPositive ? <LuArrowUp size={12} /> : <LuArrowDown size={12} />}
            {Math.abs(trend.value)}%
          </span>
        )}
        {subtitle && <p className="text-[13px] text-cs-mute">{subtitle}</p>}
      </div>
    </div>
  );
}

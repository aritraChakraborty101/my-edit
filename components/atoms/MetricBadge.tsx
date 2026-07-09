import React from 'react';

interface MetricBadgeProps {
  label: string;
  value: number | string;
}

export function MetricBadge({ label, value }: MetricBadgeProps) {
  return (
    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#1a1a1f] border border-white/[0.07]">
      <span className="text-[10px] font-medium uppercase tracking-[0.07em] text-white/30">
        {label}
      </span>
      <span className="text-xs font-semibold tabular-nums text-white/60">
        {value}
      </span>
    </div>
  );
}
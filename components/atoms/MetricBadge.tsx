import React from 'react';

interface MetricBadgeProps {
  label: string;
  value: number | string;
}

export function MetricBadge({ label, value }: MetricBadgeProps) {
  return (
    <div className="flex items-center gap-1.5 text-xs text-stone-500 font-medium font-sans">
      <span className="uppercase tracking-wider opacity-70">{label}</span>
      <span className="text-stone-700 tabular-nums">{value}</span>
    </div>
  );
}
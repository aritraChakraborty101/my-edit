import React from 'react';

interface MetricBadgeProps {
  label: string;
  value: number | string;
}

export function MetricBadge({ label, value }: MetricBadgeProps) {
  return (
    <div
      className="flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px]"
      style={{
        background: 'var(--color-bg-elevated)',
        border: '1px solid var(--color-border)',
      }}
    >
      <span
        className="font-medium uppercase tracking-wider"
        style={{ color: 'var(--color-text-muted)', fontSize: '9px' }}
      >{label}</span>
      <span
        className="font-semibold tabular-nums"
        style={{ color: 'var(--color-text-secondary)' }}
      >{value}</span>
    </div>
  );
}
import React from 'react';

export type SyncStatus = 'typing' | 'saving' | 'saved';

interface StatusIndicatorProps {
  status: SyncStatus;
}

const config = {
  typing: { text: 'Editing',  color: '#f59e0b' },
  saving: { text: 'Saving…',  color: '#3b82f6' },
  saved:  { text: 'Saved',    color: '#10b981' },
};

export function StatusIndicator({ status }: StatusIndicatorProps) {
  const { text, color } = config[status];

  return (
    <div className="flex items-center gap-1.5 text-[11px]" style={{ transition: 'all 0.3s ease' }}>
      <span
        className="rounded-full"
        style={{
          width: 6, height: 6,
          background: color,
          boxShadow: `0 0 6px ${color}50`,
          animation: status === 'saving' ? 'pulse 1s ease-in-out infinite' : 'none',
          transition: 'background 0.3s ease, box-shadow 0.3s ease',
        }}
      />
      <span className="font-medium" style={{ color, transition: 'color 0.3s ease' }}>{text}</span>
      <style>{`@keyframes pulse { 0%,100% { opacity:1; } 50% { opacity:0.4; } }`}</style>
    </div>
  );
}
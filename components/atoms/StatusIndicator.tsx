import React from 'react';

export type SyncStatus = 'typing' | 'saving' | 'saved';

interface StatusIndicatorProps {
  status: SyncStatus;
}

const config = {
  typing: { text: 'Editing',  dot: 'bg-amber-400',   glow: 'shadow-amber-400/50',  textColor: 'text-amber-400' },
  saving: { text: 'Saving…',  dot: 'bg-blue-400',    glow: 'shadow-blue-400/50',   textColor: 'text-blue-400'  },
  saved:  { text: 'Saved',    dot: 'bg-emerald-400', glow: 'shadow-emerald-400/50',textColor: 'text-emerald-400'},
};

export function StatusIndicator({ status }: StatusIndicatorProps) {
  const { text, dot, glow, textColor } = config[status];

  return (
    <div className="flex items-center gap-2 text-xs transition-all duration-300">
      <span className={`w-1.5 h-1.5 rounded-full ${dot} shadow-[0_0_6px_2px] ${glow} ${status === 'saving' ? 'animate-pulse' : ''} transition-all duration-300`} />
      <span className={`font-medium ${textColor} transition-colors duration-300`}>{text}</span>
    </div>
  );
}
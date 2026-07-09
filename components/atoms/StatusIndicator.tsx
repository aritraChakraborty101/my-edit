import React from 'react';

export type SyncStatus = 'typing' | 'saving' | 'saved';

interface StatusIndicatorProps {
  status: SyncStatus;
}

export function StatusIndicator({ status }: StatusIndicatorProps) {
  const config = {
    typing: { text: 'Typing...', dotColor: 'bg-amber-400', animate: 'animate-pulse' },
    saving: { text: 'Saving...', dotColor: 'bg-blue-400', animate: 'animate-bounce' },
    saved: { text: 'Saved to cloud', dotColor: 'bg-emerald-500', animate: '' },
  };

  const active = config[status];

  return (
    <div className="flex items-center gap-2 text-xs text-stone-500 transition-all duration-200">
      <span 
        className={`h-2 w-2 rounded-full ${active.dotColor} ${active.animate}`} 
      />
      <span>{active.text}</span>
    </div>
  );
}
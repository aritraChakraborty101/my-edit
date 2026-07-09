'use client';

import React, { useState } from 'react';
import { BubbleMenu } from '@tiptap/react/menus';
import { Editor } from '@tiptap/react';

interface AIBubbleMenuProps {
  editor: Editor | null;
}

export function AIBubbleMenu({ editor }: AIBubbleMenuProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [suggestions, setSuggestions] = useState<string[] | null>(null);

  if (!editor) return null;

  const handleAIRequest = (intent: string) => {
    setIsGenerating(true);
    setTimeout(() => {
      setSuggestions([
        'A beautifully elevated way to phrase your sentence.',
        'An elegantly restructured alternative that flows much better.',
        'A concise, punchy revision of your original thought.',
      ]);
      setIsGenerating(false);
    }, 1500);
  };

  const applySuggestion = (text: string) => {
    editor.chain().focus().insertContent(text).run();
    setSuggestions(null);
  };

  return (
    <BubbleMenu
      editor={editor}
      shouldShow={({ state, from, to }) => {
        const { doc, selection } = state;
        const text = doc.textBetween(from, to, ' ');
        return !selection.empty && text.length > 3;
      }}
    >
      <div className="bg-[#1a1a22] border border-white/10 rounded-xl shadow-[0_8px_32px_rgba(0,0,0,0.5)] p-1 min-w-[220px] font-sans backdrop-blur-md">

        {/* STATE 1: Loading */}
        {isGenerating && (
          <div className="flex items-center gap-2 px-3 py-2.5 text-xs text-white/40">
            <span className="w-3.5 h-3.5 rounded-full border-2 border-violet-500/30 border-t-violet-500 animate-spin" />
            Analyzing…
          </div>
        )}

        {/* STATE 2: Suggestions */}
        {!isGenerating && suggestions && (
          <div className="flex flex-col gap-0.5">
            <span className="text-[9px] font-semibold uppercase tracking-[0.08em] text-white/25 px-3 pt-2 pb-1">
              Select to replace
            </span>
            {suggestions.map((s, i) => (
              <button
                key={i}
                onClick={() => applySuggestion(s)}
                className="text-left px-3 py-2 text-xs text-white/70 hover:bg-violet-500/15 hover:text-violet-300 rounded-lg transition-all duration-150 leading-relaxed cursor-pointer"
              >
                {s}
              </button>
            ))}
            <button
              onClick={() => setSuggestions(null)}
              className="text-center px-3 py-1.5 mt-0.5 text-[11px] text-white/25 hover:text-white/50 rounded-lg transition-colors duration-150 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}

        {/* STATE 3: Default actions */}
        {!isGenerating && !suggestions && (
          <div className="flex gap-0.5">
            {[
              { key: 'elevate',  emoji: '✨', label: 'Elevate'  },
              { key: 'simplify', emoji: '💡', label: 'Simplify' },
              { key: 'fix',      emoji: '🔧', label: 'Fix'      },
            ].map(({ key, emoji, label }) => (
              <button
                key={key}
                onClick={() => handleAIRequest(key)}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white/60 hover:bg-violet-500/15 hover:text-violet-300 rounded-lg transition-all duration-150 cursor-pointer whitespace-nowrap"
              >
                <span>{emoji}</span>
                <span>{label}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </BubbleMenu>
  );
}
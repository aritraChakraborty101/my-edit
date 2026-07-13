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
      <div
        className="rounded-xl shadow-xl p-1 min-w-[220px] font-sans"
        style={{
          background: 'var(--color-bg-surface)',
          border: '1px solid var(--color-border)',
          boxShadow: '0 8px 30px rgba(0,0,0,0.12)',
        }}
      >
        {isGenerating && (
          <div className="flex items-center gap-2 px-3 py-2.5 text-xs" style={{ color: 'var(--color-text-muted)' }}>
            <span className="w-3.5 h-3.5 rounded-full border-2 animate-spin" style={{ borderColor: 'var(--color-border-strong)', borderTopColor: 'var(--color-accent)' }} />
            Analyzing…
          </div>
        )}

        {!isGenerating && suggestions && (
          <div className="flex flex-col gap-0.5">
            <span className="text-[9px] font-semibold uppercase tracking-wider px-3 pt-2 pb-1" style={{ color: 'var(--color-text-muted)' }}>
              Select to replace
            </span>
            {suggestions.map((s, i) => (
              <button
                key={i}
                onClick={() => applySuggestion(s)}
                className="text-left px-3 py-2 text-xs rounded-lg transition-all duration-150 leading-relaxed cursor-pointer"
                style={{ color: 'var(--color-text-secondary)' }}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--color-bg-elevated)'; e.currentTarget.style.color = 'var(--color-accent)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--color-text-secondary)'; }}
              >{s}</button>
            ))}
            <button
              onClick={() => setSuggestions(null)}
              className="text-center px-3 py-1.5 mt-0.5 text-[11px] rounded-lg transition-colors duration-150 cursor-pointer"
              style={{ color: 'var(--color-text-muted)' }}
            >Cancel</button>
          </div>
        )}

        {!isGenerating && !suggestions && (
          <div className="flex gap-0.5">
            {[
              { key: 'elevate',  emoji: '✨', label: 'Elevate' },
              { key: 'simplify', emoji: '💡', label: 'Simplify' },
              { key: 'fix',      emoji: '🔧', label: 'Fix' },
            ].map(({ key, emoji, label }) => (
              <button
                key={key}
                onClick={() => handleAIRequest(key)}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-all duration-150 cursor-pointer whitespace-nowrap"
                style={{ color: 'var(--color-text-secondary)' }}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--color-bg-elevated)'; e.currentTarget.style.color = 'var(--color-accent)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--color-text-secondary)'; }}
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
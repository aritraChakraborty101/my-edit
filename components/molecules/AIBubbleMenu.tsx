'use client';

import React, { useState } from 'react';
import { BubbleMenu } from '@tiptap/react/menus';
import { Editor } from '@tiptap/react';

interface AIBubbleMenuProps {
  editor: Editor | null;
}

type AIIntent = 'elevate' | 'simplify' | 'fix';

function normalizeText(text: string) {
  return text.replace(/\s+/g, ' ').trim();
}

function sentenceCase(text: string) {
  if (!text) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function withPeriod(text: string) {
  if (!text) return text;
  return /[.!?]$/.test(text) ? text : `${text}.`;
}

function buildSuggestions(intent: AIIntent, selectedText: string) {
  const source = normalizeText(selectedText);
  if (!source) return [];

  if (intent === 'elevate') {
    return [
      withPeriod(sentenceCase(source)),
      withPeriod(sentenceCase(`In practical terms, ${source.toLowerCase()}`)),
      withPeriod(sentenceCase(`A stronger way to express this is: ${source.toLowerCase()}`)),
    ];
  }

  if (intent === 'simplify') {
    const compact = source
      .replace(/\b(very|really|quite|actually|basically|simply)\b/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    return [
      withPeriod(sentenceCase(compact || source)),
      withPeriod(sentenceCase(`Simply put, ${source.toLowerCase()}`)),
      withPeriod(sentenceCase(source.split(',')[0] || source)),
    ];
  }

  const cleaned = source
    .replace(/\s+([,.!?;:])/g, '$1')
    .replace(/([.!?]){2,}/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return [
    withPeriod(sentenceCase(cleaned || source)),
    withPeriod(sentenceCase(cleaned.replace(/\bi\b/g, 'I'))),
    withPeriod(sentenceCase(cleaned.replace(/\bteh\b/gi, 'the'))),
  ];
}

export function AIBubbleMenu({ editor }: AIBubbleMenuProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedText, setSelectedText] = useState('');
  const [lastIntent, setLastIntent] = useState<AIIntent | null>(null);
  const [selectionRange, setSelectionRange] = useState<{ from: number; to: number } | null>(null);
  const [suggestions, setSuggestions] = useState<string[] | null>(null);

  if (!editor) return null;

  const handleAIRequest = (intent: AIIntent) => {
    const { from, to } = editor.state.selection;
    const text = normalizeText(editor.state.doc.textBetween(from, to, ' '));
    if (text.length < 4) return;

    setSelectedText(text);
    setLastIntent(intent);
    setSelectionRange({ from, to });
    setIsGenerating(true);

    setTimeout(() => {
      setSuggestions(buildSuggestions(intent, text));
      setIsGenerating(false);
    }, 700);
  };

  const applySuggestion = (text: string) => {
    if (selectionRange) {
      editor.chain().focus().insertContentAt(selectionRange, text).run();
      setSelectionRange(null);
    } else {
      editor.chain().focus().insertContent(text).run();
    }
    setSuggestions(null);
    setSelectedText('');
    setLastIntent(null);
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
            Generating suggestions…
          </div>
        )}

        {!isGenerating && suggestions && (
          <div className="flex flex-col gap-0.5">
            <span className="text-[9px] font-semibold uppercase tracking-wider px-3 pt-2 pb-1" style={{ color: 'var(--color-text-muted)' }}>
              Select to replace
            </span>
            {selectedText && (
              <p className="px-3 pb-1 text-[11px] leading-snug" style={{ color: 'var(--color-text-muted)' }}>
                &ldquo;{selectedText}&rdquo;
              </p>
            )}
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
            {lastIntent && (
              <button
                onClick={() => handleAIRequest(lastIntent)}
                className="text-center px-3 py-1.5 text-[11px] rounded-lg transition-colors duration-150 cursor-pointer"
                style={{ color: 'var(--color-accent)' }}
              >Regenerate</button>
            )}
          </div>
        )}

        {!isGenerating && !suggestions && (
          <div className="flex gap-0.5">
            {([
              { key: 'elevate',  emoji: '✨', label: 'Elevate' },
              { key: 'simplify', emoji: '💡', label: 'Simplify' },
              { key: 'fix',      emoji: '🔧', label: 'Fix' },
            ] as const).map(({ key, emoji, label }) => (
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
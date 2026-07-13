'use client';

import React, { useState } from 'react';
import { BubbleMenu } from '@tiptap/react/menus';
import { Editor } from '@tiptap/react';

interface AIBubbleMenuProps {
  editor: Editor | null;
}

type AIIntent = 'elevate' | 'restructure' | 'shorten_expand';

function normalizeText(text: string) {
  return text.replace(/\s+/g, ' ').trim();
}

interface RephraseResponse {
  suggestions?: string[];
  error?: string;
}

export function AIBubbleMenu({ editor }: AIBubbleMenuProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedText, setSelectedText] = useState('');
  const [lastIntent, setLastIntent] = useState<AIIntent | null>(null);
  const [selectionRange, setSelectionRange] = useState<{ from: number; to: number } | null>(null);
  const [suggestions, setSuggestions] = useState<string[] | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!editor) return null;

  const requestSuggestions = async (intent: AIIntent, text: string, context: string) => {
    const response = await fetch('/api/rephrase', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        selectedText: text,
        intent,
        documentContext: context.slice(0, 4000),
      }),
    });

    const data = (await response.json()) as RephraseResponse;
    if (!response.ok) {
      throw new Error(data.error || 'Failed to generate AI suggestions.');
    }

    if (!data.suggestions || data.suggestions.length < 3) {
      throw new Error('AI response did not include 3 suggestions.');
    }

    return data.suggestions.slice(0, 3);
  };

  const handleAIRequest = async (intent: AIIntent) => {
    const { from, to } = editor.state.selection;
    const text = normalizeText(editor.state.doc.textBetween(from, to, ' '));
    if (text.length < 4) return;

    const contextText = normalizeText(editor.getText());

    setSelectedText(text);
    setLastIntent(intent);
    setSelectionRange({ from, to });
    setErrorMessage(null);
    setIsGenerating(true);
    setSuggestions(null);

    try {
      const nextSuggestions = await requestSuggestions(intent, text, contextText);
      setSuggestions(nextSuggestions);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to generate suggestions.';
      setErrorMessage(message);
      setSuggestions(null);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRegenerate = async () => {
    if (!lastIntent || selectedText.length < 4) return;
    const contextText = normalizeText(editor.getText());

    setErrorMessage(null);
    setIsGenerating(true);
    setSuggestions(null);

    try {
      const nextSuggestions = await requestSuggestions(lastIntent, selectedText, contextText);
      setSuggestions(nextSuggestions);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to regenerate suggestions.';
      setErrorMessage(message);
    } finally {
      setIsGenerating(false);
    }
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
    setErrorMessage(null);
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

        {!isGenerating && errorMessage && (
          <div className="px-3 py-2 text-xs" style={{ color: '#ef4444' }}>
            {errorMessage}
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
                onClick={handleRegenerate}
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
              { key: 'restructure', emoji: '🪄', label: 'Restructure' },
              { key: 'shorten_expand', emoji: '↕️', label: 'Shorten/Expand' },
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
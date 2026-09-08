'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FloatingMenu } from '@tiptap/react/menus';
import { Editor } from '@tiptap/react';

interface InlineSuggestionMenuProps {
  editor: Editor | null;
}

interface InlineSuggestResponse {
  suggestion?: string;
  error?: string;
}

function normalizeText(text: string) {
  return text.replace(/\s+/g, ' ').trim();
}

export function InlineSuggestionMenu({ editor }: InlineSuggestionMenuProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [anchorPrefix, setAnchorPrefix] = useState('');

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestIdRef = useRef(0);
  const lastPrefixRef = useRef('');

  const dismiss = useCallback(() => {
    setSuggestion(null);
    setErrorMessage(null);
  }, []);

  const insertSuggestion = useCallback(() => {
    if (!editor || !suggestion) return;
    editor.chain().focus().insertContent(` ${suggestion}`.replace(/\s+/g, ' ')).run();
    dismiss();
  }, [dismiss, editor, suggestion]);

  const fetchSuggestion = useCallback(async (prefixText: string, force = false) => {
    if (!editor) return;

    const normalizedPrefix = normalizeText(prefixText);
    if (normalizedPrefix.length < 12) {
      dismiss();
      return;
    }

    if (!force && normalizedPrefix === lastPrefixRef.current) {
      return;
    }

    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    lastPrefixRef.current = normalizedPrefix;
    setAnchorPrefix(normalizedPrefix);
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/inline-suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prefixText: normalizedPrefix,
          documentContext: normalizeText(editor.getText()).slice(-3500),
        }),
      });

      if (requestId !== requestIdRef.current) return;

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as InlineSuggestResponse;
        throw new Error(data.error || 'Failed to generate inline suggestion.');
      }
      if (!response.body) {
        throw new Error('Inline suggestion response is empty.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let accumulated = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (requestId !== requestIdRef.current) {
          await reader.cancel();
          return;
        }
        accumulated += decoder.decode(value, { stream: true });
        const cleaned = normalizeText(accumulated);
        if (cleaned) {
          setIsLoading(false);
          setSuggestion(cleaned);
        }
      }

      const finalSuggestion = normalizeText(accumulated);
      if (requestId !== requestIdRef.current) return;
      if (!finalSuggestion) {
        throw new Error('Inline suggestion response is empty.');
      }
      setSuggestion(finalSuggestion);
    } catch (error) {
      if (requestId !== requestIdRef.current) return;
      setSuggestion(null);
      setErrorMessage(error instanceof Error ? error.message : 'Failed to generate inline suggestion.');
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [dismiss, editor]);

  const scheduleSuggestion = useCallback(() => {
    if (!editor) return;

    if (!editor.isFocused) {
      dismiss();
      return;
    }

    const { selection } = editor.state;
    if (!selection.empty) {
      dismiss();
      return;
    }

    const parentText = selection.$from.parent.textContent.slice(0, selection.$from.parentOffset);
    const prefix = normalizeText(parentText);
    if (prefix.length < 12) {
      dismiss();
      return;
    }

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      void fetchSuggestion(prefix);
    }, 900);
  }, [dismiss, editor, fetchSuggestion]);

  useEffect(() => {
    if (!editor) return;

    const onUpdate = () => {
      scheduleSuggestion();
    };
    const onSelectionUpdate = () => {
      scheduleSuggestion();
    };
    const onFocus = () => {
      scheduleSuggestion();
    };
    const onBlur = () => dismiss();

    editor.on('update', onUpdate);
    editor.on('selectionUpdate', onSelectionUpdate);
    editor.on('focus', onFocus);
    editor.on('blur', onBlur);

    return () => {
      editor.off('update', onUpdate);
      editor.off('selectionUpdate', onSelectionUpdate);
      editor.off('focus', onFocus);
      editor.off('blur', onBlur);
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [dismiss, editor, scheduleSuggestion]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!editor || !editor.isFocused) return;
      if (!suggestion || isLoading) return;

      if (event.key === 'Tab') {
        event.preventDefault();
        insertSuggestion();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        dismiss();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dismiss, editor, insertSuggestion, suggestion, isLoading]);

  return (
    <FloatingMenu
      editor={editor}
      shouldShow={({ state }) => {
        if (!editor || !editor.isFocused) return false;
        if (!state.selection.empty) return false;
        return isLoading || !!suggestion || !!errorMessage;
      }}
    >
      <div
        className="rounded-xl shadow-xl p-2 min-w-[280px] font-sans"
        style={{
          background: 'var(--color-bg-surface)',
          border: '1px solid var(--color-border)',
          boxShadow: '0 8px 30px rgba(0,0,0,0.12)',
        }}
      >
        <p className="text-[10px] font-semibold uppercase tracking-wider px-1 pb-1" style={{ color: 'var(--color-text-muted)' }}>
          Inline suggestion
        </p>

        {isLoading && (
          <div className="flex items-center gap-2 px-1 py-1.5 text-xs" style={{ color: 'var(--color-text-muted)' }}>
            <span className="w-3.5 h-3.5 rounded-full border-2 animate-spin" style={{ borderColor: 'var(--color-border-strong)', borderTopColor: 'var(--color-accent)' }} />
            Thinking…
          </div>
        )}

        {!isLoading && errorMessage && (
          <p className="px-1 py-1.5 text-xs" style={{ color: '#ef4444' }}>
            {errorMessage}
          </p>
        )}

        {!isLoading && suggestion && (
          <>
            <p className="px-1 py-1.5 text-xs leading-relaxed" style={{ color: 'var(--color-text-secondary)' }}>
              {suggestion}
            </p>
            <div className="flex items-center gap-1 pt-1">
              <button
                onClick={insertSuggestion}
                className="px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer"
                style={{ background: 'var(--color-accent)', color: '#fff' }}
                title="Accept suggestion (Tab)"
              >
                Accept
              </button>
              <button
                onClick={dismiss}
                className="px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer"
                style={{ background: 'var(--color-bg-elevated)', color: 'var(--color-text-secondary)' }}
                title="Dismiss suggestion (Esc)"
              >
                Reject
              </button>
              <button
                onClick={() => void fetchSuggestion(anchorPrefix, true)}
                className="px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer"
                style={{ background: 'var(--color-bg-elevated)', color: 'var(--color-accent)' }}
              >
                Resuggest
              </button>
            </div>
          </>
        )}
      </div>
    </FloatingMenu>
  );
}

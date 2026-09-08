import { browser } from 'wxt/browser';
import { storage } from '#imports';
import { DEBOUNCE_MS, MIN_PREFIX_CHARS, STORAGE_ENABLED } from './config';
import {
  activeComposer,
  caretRect,
  insertAtCaret,
  readCaretContext,
} from './linkedin-dom';
import { GhostText } from './ghost-text';
import {
  SUGGEST_PORT,
  type BackgroundToContent,
  type ContentToBackground,
} from './messaging';

export class LinkedInSuggester {
  private enabled = true;
  private ghost = new GhostText();
  private port: ReturnType<typeof browser.runtime.connect> | null = null;

  private requestId = 0;
  private suggestion = '';
  private composer: HTMLElement | null = null;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private pausedUntil = 0;
  private lastInputAt = 0;

  async start() {
    this.enabled = (await storage.getItem<boolean>(STORAGE_ENABLED)) ?? true;
    storage.watch<boolean>(STORAGE_ENABLED, (value) => {
      this.enabled = value ?? true;
      if (!this.enabled) this.dismiss();
    });

    document.addEventListener('input', this.onInput, true);
    document.addEventListener('keydown', this.onKeydown, true);
    document.addEventListener('selectionchange', this.onSelectionChange);
    document.addEventListener('focusout', this.onFocusOut, true);
    window.addEventListener('scroll', this.dismiss, true);
    window.addEventListener('resize', this.dismiss);
  }

  // --- Port -----------------------------------------------------------------

  private ensurePort() {
    if (this.port) return this.port;
    const port = browser.runtime.connect({ name: SUGGEST_PORT });
    port.onMessage.addListener((msg: BackgroundToContent) => this.onMessage(msg));
    port.onDisconnect.addListener(() => {
      this.port = null;
    });
    this.port = port;
    return port;
  }

  private post(msg: ContentToBackground) {
    try {
      this.ensurePort().postMessage(msg);
    } catch {
      this.port = null;
    }
  }

  private onMessage(msg: BackgroundToContent) {
    if (msg.id !== this.requestId) return;

    if (msg.type === 'delta') {
      this.suggestion += msg.text;
      this.render();
      return;
    }
    if (msg.type === 'done') {
      if (!this.suggestion.trim()) this.dismiss();
      return;
    }
    if (msg.type === 'error') {
      if (msg.retryAfterSeconds) {
        this.pausedUntil = Date.now() + msg.retryAfterSeconds * 1000;
      }
      this.dismiss();
    }
  }

  // --- Events --------------------------------------------------------------

  private onInput = (event: Event) => {
    if (!this.enabled) return;
    this.lastInputAt = Date.now();
    const composer = activeComposer();
    if (!composer || !composer.contains(event.target as Node)) {
      this.dismiss();
      return;
    }
    this.composer = composer;
    this.clearGhost(); // any edit invalidates a shown suggestion

    if (Date.now() < this.pausedUntil) return;

    const ctx = readCaretContext(composer);
    if (!ctx || !ctx.collapsed || ctx.prefix.length < MIN_PREFIX_CHARS) return;

    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    this.debounceTimer = setTimeout(() => {
      this.requestSuggestion(ctx.prefix, ctx.full);
    }, DEBOUNCE_MS);
  };

  private onKeydown = (event: KeyboardEvent) => {
    if (!this.ghost.isVisible() || !this.suggestion) return;

    if (event.key === 'Tab') {
      event.preventDefault();
      event.stopImmediatePropagation();
      this.accept();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      this.dismiss();
    }
  };

  private onSelectionChange = () => {
    if (!this.ghost.isVisible()) return;
    // Ignore the selection change that typing itself produces.
    if (Date.now() - this.lastInputAt < 120) return;
    // Caret moved (arrow keys, click) — drop the stale suggestion.
    this.dismiss();
  };

  private onFocusOut = () => this.dismiss();

  // --- Core ---------------------------------------------------------------

  private requestSuggestion(prefixText: string, documentContext: string) {
    this.requestId += 1;
    this.suggestion = '';
    this.post({ type: 'request', id: this.requestId, prefixText, documentContext });
  }

  private render() {
    const text = this.suggestion.replace(/^\s+/, '').replace(/\n[\s\S]*$/, '');
    if (!text || !this.composer) return;
    const rect = caretRect();
    if (!rect) return;
    this.ghost.show(rect, text, this.composer);
  }

  private accept() {
    if (!this.composer || !this.suggestion) return;
    let text = this.suggestion.replace(/^\s+/, '').replace(/\n[\s\S]*$/, '');

    const ctx = readCaretContext(this.composer);
    const endsWithSpace = ctx ? /\s$/.test(ctx.prefix) : false;
    if (!endsWithSpace && ctx?.prefix && !/^[\s.,!?;:'")\]]/.test(text)) {
      text = ` ${text}`;
    }

    insertAtCaret(this.composer, text);
    this.dismiss();
  }

  /** Drop the current/pending suggestion but keep any scheduled request. */
  private clearGhost() {
    if (this.suggestion) this.post({ type: 'cancel', id: this.requestId });
    this.requestId += 1; // ignore late deltas for the old id
    this.suggestion = '';
    this.ghost.hide();
  }

  private dismiss = () => {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    this.clearGhost();
  };
}

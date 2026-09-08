/**
 * Wire contract shared between the web backend (`apps/web`) and the browser
 * extension (`apps/extension`). Keep this free of runtime dependencies.
 */

export const INLINE_SUGGEST_PATH = '/api/inline-suggest';
export const REPHRASE_PATH = '/api/rephrase';

/** Header carrying the extension's anonymous per-install id. */
export const DEVICE_ID_HEADER = 'X-Device-Id';

export interface InlineSuggestRequest {
  /** Text immediately before the caret (already trimmed/normalised). Min 12 chars. */
  prefixText: string;
  /** Optional wider context — the surrounding document/composer text. */
  documentContext?: string;
}

/**
 * A successful `/api/inline-suggest` response is a `text/plain; charset=utf-8`
 * stream of the raw continuation text (no envelope). Errors use `ApiError`.
 */

export type RephraseIntent = 'elevate' | 'restructure' | 'shorten_expand';

export interface RephraseRequest {
  selectedText: string;
  intent: RephraseIntent;
  documentContext?: string;
}

export interface RephraseResponse {
  suggestions: string[];
  modelUsed: string;
  fallbackUsed: boolean;
}

export interface ApiError {
  error: string;
}

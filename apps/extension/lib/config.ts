/** Backend origin, injected at build time from `WXT_API_ORIGIN`. */
export const API_ORIGIN = (
  import.meta.env.WXT_API_ORIGIN ?? 'http://localhost:3000'
).replace(/\/$/, '');

/** Minimum characters before the caret before we ask for a suggestion. */
export const MIN_PREFIX_CHARS = 15;

/** Idle time after the last keystroke before firing a request. */
export const DEBOUNCE_MS = 600;

/** storage keys */
export const STORAGE_ENABLED = 'sync:enabled';
export const STORAGE_DEVICE_ID = 'local:deviceId';

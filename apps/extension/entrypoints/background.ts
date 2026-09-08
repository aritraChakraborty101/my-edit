import { defineBackground } from 'wxt/utils/define-background';
import { browser } from 'wxt/browser';
import { storage } from '#imports';
import {
  DEVICE_ID_HEADER,
  INLINE_SUGGEST_PATH,
  type InlineSuggestRequest,
} from '@myedit/shared';
import { API_ORIGIN, STORAGE_ENABLED } from '../lib/config';
import { getDeviceId } from '../lib/device-id';
import {
  SUGGEST_PORT,
  type BackgroundToContent,
  type ContentToBackground,
} from '../lib/messaging';

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(async () => {
    await getDeviceId();
    if ((await storage.getItem<boolean>(STORAGE_ENABLED)) === null) {
      await storage.setItem(STORAGE_ENABLED, true);
    }
  });

  browser.runtime.onConnect.addListener((port) => {
    if (port.name !== SUGGEST_PORT) return;

    const inFlight = new Map<number, AbortController>();

    const send = (msg: BackgroundToContent) => {
      try {
        port.postMessage(msg);
      } catch {
        // Port closed while streaming — ignore.
      }
    };

    port.onMessage.addListener((raw: ContentToBackground) => {
      if (raw.type === 'cancel') {
        inFlight.get(raw.id)?.abort();
        inFlight.delete(raw.id);
        return;
      }
      if (raw.type === 'request') {
        void handleRequest(raw.id, raw, inFlight, send);
      }
    });

    port.onDisconnect.addListener(() => {
      for (const controller of inFlight.values()) controller.abort();
      inFlight.clear();
    });
  });
});

async function handleRequest(
  id: number,
  req: InlineSuggestRequest,
  inFlight: Map<number, AbortController>,
  send: (msg: BackgroundToContent) => void
) {
  const enabled = (await storage.getItem<boolean>(STORAGE_ENABLED)) ?? true;
  if (!enabled) {
    send({ type: 'done', id });
    return;
  }

  const controller = new AbortController();
  inFlight.set(id, controller);

  try {
    const deviceId = await getDeviceId();
    const response = await fetch(`${API_ORIGIN}${INLINE_SUGGEST_PATH}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [DEVICE_ID_HEADER]: deviceId,
      },
      body: JSON.stringify({
        prefixText: req.prefixText,
        documentContext: req.documentContext,
      } satisfies InlineSuggestRequest),
      signal: controller.signal,
    });

    if (!response.ok) {
      const retryAfter = Number(response.headers.get('Retry-After')) || undefined;
      let message = `Request failed (${response.status})`;
      try {
        const body = (await response.json()) as { error?: string };
        if (body?.error) message = body.error;
      } catch {
        /* keep default */
      }
      send({ type: 'error', id, message, retryAfterSeconds: retryAfter });
      return;
    }

    if (!response.body) {
      send({ type: 'error', id, message: 'Empty response.' });
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      const text = decoder.decode(value, { stream: true });
      if (text) send({ type: 'delta', id, text });
    }
    send({ type: 'done', id });
  } catch (error) {
    if ((error as Error)?.name === 'AbortError') return;
    send({
      type: 'error',
      id,
      message: error instanceof Error ? error.message : 'Network error.',
    });
  } finally {
    inFlight.delete(id);
  }
}

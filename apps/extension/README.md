# MyEdit extension

Manifest V3 browser extension (WXT + React). Shows ghost-text sentence
completions in LinkedIn composers; `Tab` accepts, `Esc` dismisses. All model
calls go through the `apps/web` backend — no API keys ship in the extension.

## Develop

```bash
# from the repo root
npm run dev:web          # backend on http://localhost:3000
npm run dev:ext          # launches Chromium with the extension loaded (HMR)
```

`dev:ext` opens a browser with the extension installed. Open a LinkedIn feed,
start a post, and type ~15+ characters.

The backend origin is read from `apps/extension/.env` (`WXT_API_ORIGIN`).

## Load a production build manually

```bash
npm run build:ext
# then in Chrome: chrome://extensions → Developer mode → Load unpacked
#   → apps/extension/.output/chrome-mv3
```

After loading, copy the extension id from `chrome://extensions` into the
backend's `ALLOWED_EXTENSION_ORIGINS` as `chrome-extension://<id>` (only needed
once you set that variable — an empty list reflects any origin for local dev).

## Where things live

| File | Responsibility |
|---|---|
| `lib/linkedin-dom.ts` | Every LinkedIn selector / DOM quirk. Fix here when it breaks. |
| `lib/suggester.ts` | Debounce, request lifecycle, keyboard handling. |
| `lib/ghost-text.ts` | Shadow-DOM caret overlay. |
| `entrypoints/background.ts` | Streams `/api/inline-suggest` back over a port. |
| `entrypoints/popup/` | On/off toggle. |

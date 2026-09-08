/**
 * CORS helper for endpoints called from the browser extension.
 *
 * The extension issues its API calls from the background service worker, whose
 * `Origin` is `chrome-extension://<id>`. That id is stable per build but differs
 * between developers, so origins are allow-listed via `ALLOWED_EXTENSION_ORIGINS`
 * (comma-separated). During local development an empty list falls back to `*`.
 */

const ALLOW_HEADERS = 'Content-Type, X-Device-Id';
const ALLOW_METHODS = 'POST, OPTIONS';

function allowedOrigins(): string[] {
  return (process.env.ALLOWED_EXTENSION_ORIGINS ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
}

export function corsHeaders(requestOrigin: string | null): Record<string, string> {
  const allowList = allowedOrigins();

  let allowOrigin: string;
  if (allowList.length === 0) {
    allowOrigin = requestOrigin ?? '*';
  } else if (requestOrigin && allowList.includes(requestOrigin)) {
    allowOrigin = requestOrigin;
  } else {
    allowOrigin = allowList[0];
  }

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': ALLOW_METHODS,
    'Access-Control-Allow-Headers': ALLOW_HEADERS,
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

export function preflightResponse(requestOrigin: string | null): Response {
  return new Response(null, { status: 204, headers: corsHeaders(requestOrigin) });
}

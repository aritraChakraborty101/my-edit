export type GroqMessage = {
  role: 'system' | 'user';
  content: string;
};

interface GroqResponse {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
}

export class GroqApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_PRIMARY_MODEL = process.env.GROQ_PRIMARY_MODEL ?? 'openai/gpt-oss-120b';
const DEFAULT_FALLBACK_MODEL = process.env.GROQ_FALLBACK_MODEL ?? 'qwen/qwen3.6-27b';

export interface GroqCallOptions {
  signal?: AbortSignal;
  temperature?: number;
  maxTokens?: number;
  /** For reasoning models (e.g. gpt-oss): 'low' | 'medium' | 'high'. */
  reasoningEffort?: 'low' | 'medium' | 'high';
}

function requestBody(
  model: string,
  messages: GroqMessage[],
  options: GroqCallOptions,
  extra?: Record<string, unknown>
) {
  return JSON.stringify({
    model,
    messages,
    temperature: options.temperature ?? 0.7,
    max_tokens: options.maxTokens ?? 500,
    ...(options.reasoningEffort ? { reasoning_effort: options.reasoningEffort } : {}),
    ...extra,
  });
}

export function shouldFallback(error: unknown) {
  if (!(error instanceof GroqApiError)) return false;
  if (error.status === 429) return true;

  const lower = error.message.toLowerCase();
  return (
    lower.includes('rate limit') ||
    lower.includes('token per minute') ||
    lower.includes('tokens per minute') ||
    lower.includes('capacity')
  );
}

export async function callGroqModel(
  apiKey: string,
  model: string,
  messages: GroqMessage[],
  options: GroqCallOptions = {}
) {
  const response = await fetch(GROQ_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: requestBody(model, messages, options),
    cache: 'no-store',
    signal: options.signal,
  });

  const raw = await response.text();
  if (!response.ok) {
    throw new GroqApiError(response.status, raw);
  }

  const data = JSON.parse(raw) as GroqResponse;
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error('Model returned empty content.');
  }

  return content;
}

export async function callGroqWithFallback<T>(
  apiKey: string,
  messages: GroqMessage[],
  parse: (rawContent: string) => T,
  models?: { primary?: string; fallback?: string },
  options?: GroqCallOptions
) {
  const primary = models?.primary ?? DEFAULT_PRIMARY_MODEL;
  const fallback = models?.fallback ?? DEFAULT_FALLBACK_MODEL;

  try {
    const rawContent = await callGroqModel(apiKey, primary, messages, options);
    return { result: parse(rawContent), modelUsed: primary, fallbackUsed: false as const };
  } catch (primaryError) {
    if (!shouldFallback(primaryError)) throw primaryError;
    const rawContent = await callGroqModel(apiKey, fallback, messages, options);
    return { result: parse(rawContent), modelUsed: fallback, fallbackUsed: true as const };
  }
}

export interface GroqStreamResult {
  /** UTF-8 encoded stream of raw completion text deltas (no SSE framing). */
  stream: ReadableStream<Uint8Array>;
  /** Resolves once the stream has been fully consumed. */
  completion: Promise<{ text: string; completionTokens: number }>;
}

/**
 * Calls Groq with `stream: true` and unwraps the OpenAI-style SSE frames into a
 * plain text stream of the assistant's continuation. The `completion` promise
 * resolves when `[DONE]` is seen, carrying the full text and (when the provider
 * reports it) the completion token count.
 */
export async function streamGroqModel(
  apiKey: string,
  model: string,
  messages: GroqMessage[],
  options: GroqCallOptions = {}
): Promise<GroqStreamResult> {
  const response = await fetch(GROQ_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: requestBody(model, messages, options, {
      stream: true,
      stream_options: { include_usage: true },
    }),
    cache: 'no-store',
    signal: options.signal,
  });

  if (!response.ok || !response.body) {
    const raw = await response.text().catch(() => '');
    throw new GroqApiError(response.status || 502, raw || 'Groq stream request failed.');
  }

  let resolveCompletion!: (value: { text: string; completionTokens: number }) => void;
  const completion = new Promise<{ text: string; completionTokens: number }>((resolve) => {
    resolveCompletion = resolve;
  });

  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = '';
  let fullText = '';
  let completionTokens = 0;

  const transform = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      buffer += decoder.decode(chunk, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const data = trimmed.slice(5).trim();
        if (!data || data === '[DONE]') continue;

        try {
          const json = JSON.parse(data);
          const delta: unknown = json?.choices?.[0]?.delta?.content;
          if (typeof delta === 'string' && delta.length > 0) {
            fullText += delta;
            controller.enqueue(encoder.encode(delta));
          }
          const usageTokens: unknown = json?.usage?.completion_tokens;
          if (typeof usageTokens === 'number' && usageTokens > 0) {
            completionTokens = usageTokens;
          }
        } catch {
          // Ignore malformed keep-alive lines.
        }
      }
    },
    flush() {
      if (completionTokens === 0) {
        completionTokens = Math.ceil(fullText.length / 4);
      }
      resolveCompletion({ text: fullText, completionTokens });
    },
  });

  const stream = response.body.pipeThrough(transform);
  return { stream, completion };
}

export async function streamGroqWithFallback(
  apiKey: string,
  messages: GroqMessage[],
  models?: { primary?: string; fallback?: string },
  options?: GroqCallOptions
): Promise<GroqStreamResult & { modelUsed: string; fallbackUsed: boolean }> {
  const primary = models?.primary ?? DEFAULT_PRIMARY_MODEL;
  const fallback = models?.fallback ?? DEFAULT_FALLBACK_MODEL;

  try {
    const result = await streamGroqModel(apiKey, primary, messages, options);
    return { ...result, modelUsed: primary, fallbackUsed: false };
  } catch (primaryError) {
    if (!shouldFallback(primaryError)) throw primaryError;
    const result = await streamGroqModel(apiKey, fallback, messages, options);
    return { ...result, modelUsed: fallback, fallbackUsed: true };
  }
}

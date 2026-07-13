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
  messages: GroqMessage[]
) {
  const response = await fetch(GROQ_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.7,
      max_tokens: 500,
    }),
    cache: 'no-store',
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
  models?: { primary?: string; fallback?: string }
) {
  const primary = models?.primary ?? DEFAULT_PRIMARY_MODEL;
  const fallback = models?.fallback ?? DEFAULT_FALLBACK_MODEL;

  try {
    const rawContent = await callGroqModel(apiKey, primary, messages);
    return { result: parse(rawContent), modelUsed: primary, fallbackUsed: false as const };
  } catch (primaryError) {
    if (!shouldFallback(primaryError)) throw primaryError;
    const rawContent = await callGroqModel(apiKey, fallback, messages);
    return { result: parse(rawContent), modelUsed: fallback, fallbackUsed: true as const };
  }
}

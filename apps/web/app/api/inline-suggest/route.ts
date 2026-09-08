import { NextRequest } from 'next/server';
import {
  callGroqWithFallback,
  GroqApiError,
  streamGroqWithFallback,
  type GroqMessage,
} from '@/lib/ai/groq';
import { corsHeaders, preflightResponse } from '@/lib/http/cors';
import {
  checkRateLimit,
  isDailyBudgetExhausted,
  recordTokenUsage,
} from '@/lib/rate-limit';
import { DEVICE_ID_HEADER, type InlineSuggestRequest } from '@myedit/shared';

export const maxDuration = 15;

const PRIMARY_MODEL = process.env.GROQ_PRIMARY_MODEL ?? 'openai/gpt-oss-120b';
const FALLBACK_MODEL = process.env.GROQ_FALLBACK_MODEL ?? 'openai/gpt-oss-20b';

const MAX_PREFIX = 2000;
const MAX_CONTEXT = 4000;
const MIN_PREFIX = 12;

type InlineSuggestBody = Partial<Record<keyof InlineSuggestRequest, unknown>>;

function buildMessages(prefixText: string, documentContext?: string): GroqMessage[] {
  const context = documentContext?.trim();
  const contextBlock = context ? `Document so far:\n${context}\n\n` : '';

  return [
    {
      role: 'system',
      content:
        "You autocomplete the writer's current sentence. Continue naturally from " +
        'exactly where the text stops, matching their voice, tone, and language. ' +
        'Return ONLY the continuation text that should come next — no quotes, no ' +
        'markdown, no preamble, no repeating what they already wrote. Keep it to at ' +
        'most 15 words, usually fewer. If the text already completes a thought, ' +
        'return a short, natural next phrase.',
    },
    {
      role: 'user',
      content: `${contextBlock}Text to continue:\n${prefixText}`,
    },
  ];
}

function clientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  return forwarded ? forwarded.split(',')[0]!.trim() : '0.0.0.0';
}

export async function OPTIONS(request: NextRequest) {
  return preflightResponse(request.headers.get('origin'));
}

export async function POST(request: NextRequest) {
  const cors = corsHeaders(request.headers.get('origin'));
  const jsonError = (message: string, status: number, extra?: Record<string, string>) =>
    Response.json({ error: message }, { status, headers: { ...cors, ...extra } });

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return jsonError('GROQ_API_KEY is not configured in environment variables.', 500);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError('Invalid JSON body.', 400);
  }

  const payload = (body ?? {}) as InlineSuggestBody;
  const prefixText =
    typeof payload.prefixText === 'string'
      ? payload.prefixText.trim().slice(0, MAX_PREFIX)
      : '';
  const documentContext =
    typeof payload.documentContext === 'string'
      ? payload.documentContext.trim().slice(-MAX_CONTEXT)
      : undefined;

  if (prefixText.length < MIN_PREFIX) {
    return jsonError(`prefixText must be at least ${MIN_PREFIX} characters.`, 400);
  }

  const deviceId = (request.headers.get(DEVICE_ID_HEADER) ?? '').slice(0, 100);
  const limit = await checkRateLimit(deviceId, clientIp(request));
  if (!limit.ok) {
    return jsonError('Rate limit exceeded. Slow down for a moment.', 429, {
      'Retry-After': String(limit.retryAfterSeconds),
      'X-RateLimit-Remaining': '0',
    });
  }

  if (await isDailyBudgetExhausted()) {
    return jsonError('Daily capacity reached. Please try again tomorrow.', 429, {
      'Retry-After': '3600',
    });
  }

  const messages = buildMessages(prefixText, documentContext);
  const groqOptions = {
    signal: AbortSignal.timeout(9000),
    temperature: 0.3,
    maxTokens: 160,
    reasoningEffort: 'low' as const,
  };

  try {
    const { stream, completion, modelUsed, fallbackUsed } = await streamGroqWithFallback(
      apiKey,
      messages,
      { primary: PRIMARY_MODEL, fallback: FALLBACK_MODEL },
      groqOptions
    );

    completion
      .then(({ completionTokens }) => recordTokenUsage(completionTokens))
      .catch(() => {});

    return new Response(stream, {
      status: 200,
      headers: {
        ...cors,
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Model-Used': modelUsed,
        'X-Fallback-Used': String(fallbackUsed),
        'X-RateLimit-Remaining': String(limit.remaining),
      },
    });
  } catch (streamError) {
    // Last-resort non-streaming attempt so a transient stream failure still
    // returns a usable suggestion.
    try {
      const outcome = await callGroqWithFallback(
        apiKey,
        messages,
        (raw) => raw.trim().replace(/^["']|["']$/g, ''),
        { primary: PRIMARY_MODEL, fallback: FALLBACK_MODEL },
        { ...groqOptions, maxTokens: 200 }
      );
      recordTokenUsage(Math.ceil(outcome.result.length / 4)).catch(() => {});
      return new Response(outcome.result, {
        status: 200,
        headers: {
          ...cors,
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Model-Used': outcome.modelUsed,
          'X-Fallback-Used': 'true',
          'X-RateLimit-Remaining': String(limit.remaining),
        },
      });
    } catch {
      const status = streamError instanceof GroqApiError ? streamError.status : 500;
      const message =
        streamError instanceof Error ? streamError.message : 'Unknown error.';
      return jsonError(message, status);
    }
  }
}

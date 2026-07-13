import { NextRequest, NextResponse } from 'next/server';
import { callGroqWithFallback, GroqApiError } from '@/lib/ai/groq';
import type { GroqMessage } from '@/lib/ai/groq';

interface InlineSuggestRequestBody {
  prefixText: string;
  documentContext?: string;
}

const PRIMARY_MODEL = process.env.GROQ_PRIMARY_MODEL ?? 'openai/gpt-oss-120b';
const FALLBACK_MODEL = process.env.GROQ_FALLBACK_MODEL ?? 'qwen/qwen3.6-27b';

function buildMessages(payload: InlineSuggestRequestBody): GroqMessage[] {
  const context = payload.documentContext?.trim();
  const contextBlock = context ? `\nDocument context:\n${context}\n` : '';

  return [
    {
      role: 'system',
      content:
        'You generate a short inline continuation for a writer while preserving voice and context. ' +
        'Return ONLY valid JSON in this exact shape: {"suggestion":"..."} with one suggestion string. ' +
        'No markdown, no code fences, no extra keys.',
    },
    {
      role: 'user',
      content:
        `Continue this writing naturally with 1 short next phrase or sentence (max 20 words).\n` +
        `${contextBlock}` +
        `Current text near cursor:\n${payload.prefixText}\n`,
    },
  ];
}

function extractJsonObject(text: string) {
  const trimmed = text.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) return trimmed;

  const match = trimmed.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('Model did not return JSON.');
  return match[0];
}

function parseSuggestion(modelOutput: string) {
  const jsonObject = extractJsonObject(modelOutput);
  const parsed = JSON.parse(jsonObject) as { suggestion?: unknown };
  if (typeof parsed.suggestion !== 'string') {
    throw new Error('Invalid model response: suggestion is missing.');
  }

  const suggestion = parsed.suggestion.trim();
  if (!suggestion) {
    throw new Error('Invalid model response: suggestion is empty.');
  }
  return suggestion;
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: 'GROQ_API_KEY is not configured in environment variables.' },
      { status: 500 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const payload = body as Partial<InlineSuggestRequestBody>;
  const prefixText = payload.prefixText?.trim();
  if (!prefixText || prefixText.length < 12) {
    return NextResponse.json(
      { error: 'prefixText must be at least 12 characters.' },
      { status: 400 }
    );
  }

  const messages = buildMessages({
    prefixText,
    documentContext: payload.documentContext,
  });

  try {
    const outcome = await callGroqWithFallback(
      apiKey,
      messages,
      parseSuggestion,
      { primary: PRIMARY_MODEL, fallback: FALLBACK_MODEL }
    );

    return NextResponse.json(
      {
        suggestion: outcome.result,
        modelUsed: outcome.modelUsed,
        fallbackUsed: outcome.fallbackUsed,
      },
      { status: 200 }
    );
  } catch (error) {
    const status = error instanceof GroqApiError ? error.status : 500;
    const message = error instanceof Error ? error.message : 'Unknown error.';
    return NextResponse.json({ error: message }, { status });
  }
}

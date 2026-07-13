import { NextRequest, NextResponse } from 'next/server';
import { callGroqWithFallback, GroqApiError } from '@/lib/ai/groq';
import type { GroqMessage } from '@/lib/ai/groq';

type Intent = 'elevate' | 'restructure' | 'shorten_expand';

interface RephraseRequestBody {
  selectedText: string;
  intent: Intent;
  documentContext?: string;
}

const PRIMARY_MODEL = process.env.GROQ_PRIMARY_MODEL ?? 'openai/gpt-oss-120b';
const FALLBACK_MODEL = process.env.GROQ_FALLBACK_MODEL ?? 'qwen/qwen3.6-27b';

function isIntent(value: unknown): value is Intent {
  return value === 'elevate' || value === 'restructure' || value === 'shorten_expand';
}

function buildIntentInstruction(intent: Intent) {
  if (intent === 'elevate') {
    return 'Elevate vocabulary and style while preserving meaning and tone.';
  }
  if (intent === 'restructure') {
    return 'Improve sentence structure and flow for readability while preserving meaning.';
  }
  return 'Provide concise and expanded variants while preserving core meaning.';
}

function buildMessages(payload: RephraseRequestBody): GroqMessage[] {
  const context = payload.documentContext?.trim();
  const contextBlock = context ? `\nContext:\n${context}\n` : '';

  return [
    {
      role: 'system',
      content:
        'You rewrite selected prose. Return ONLY valid JSON matching this shape: {"suggestions":["...","...","..."]}. ' +
        'No markdown, no commentary, no extra keys. Always return exactly 3 suggestions. Keep original language.',
    },
    {
      role: 'user',
      content:
        `Task: ${buildIntentInstruction(payload.intent)}\n` +
        `${contextBlock}` +
        `Selected text:\n${payload.selectedText}\n` +
        'Return three high-quality alternatives in JSON.',
    },
  ];
}

function extractJsonObject(text: string) {
  const trimmed = text.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) return trimmed;

  const match = trimmed.match(/\{[\s\S]*\}/);
  if (!match) {
    throw new Error('Model did not return JSON.');
  }
  return match[0];
}

function parseSuggestions(modelOutput: string) {
  const jsonObject = extractJsonObject(modelOutput);
  const parsed = JSON.parse(jsonObject) as { suggestions?: unknown };

  if (!Array.isArray(parsed.suggestions)) {
    throw new Error('Invalid model response: suggestions is missing.');
  }

  const suggestions = parsed.suggestions
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((item) => item.length > 0);

  if (suggestions.length < 3) {
    throw new Error('Invalid model response: expected 3 suggestions.');
  }

  return suggestions.slice(0, 3);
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
    return NextResponse.json(
      { error: 'Invalid JSON body.' },
      { status: 400 }
    );
  }

  const payload = body as Partial<RephraseRequestBody>;
  const selectedText = payload.selectedText?.trim();

  if (!selectedText || selectedText.length < 4) {
    return NextResponse.json(
      { error: 'selectedText must be at least 4 characters.' },
      { status: 400 }
    );
  }

  if (!isIntent(payload.intent)) {
    return NextResponse.json(
      { error: 'intent must be one of: elevate, restructure, shorten_expand.' },
      { status: 400 }
    );
  }

  const messages = buildMessages({
    selectedText,
    intent: payload.intent,
    documentContext: payload.documentContext,
  });

  try {
    const outcome = await callGroqWithFallback(
      apiKey,
      messages,
      parseSuggestions,
      { primary: PRIMARY_MODEL, fallback: FALLBACK_MODEL }
    );
    return NextResponse.json(
      { suggestions: outcome.result, modelUsed: outcome.modelUsed, fallbackUsed: outcome.fallbackUsed },
      { status: 200 }
    );
  } catch (error) {
    const status = error instanceof GroqApiError ? error.status : 500;
    const message = error instanceof Error ? error.message : 'Unknown error.';
    return NextResponse.json({ error: message }, { status });
  }
}

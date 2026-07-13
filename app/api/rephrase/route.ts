import { NextRequest, NextResponse } from 'next/server';

type Intent = 'elevate' | 'restructure' | 'shorten_expand';

interface RephraseRequestBody {
  selectedText: string;
  intent: Intent;
  documentContext?: string;
}

interface GroqMessage {
  role: 'system' | 'user';
  content: string;
}

interface GroqResponse {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
}

class GroqApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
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

async function callGroqModel(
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

  return parseSuggestions(content);
}

function shouldFallback(error: unknown) {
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
    const suggestions = await callGroqModel(apiKey, PRIMARY_MODEL, messages);
    return NextResponse.json(
      { suggestions, modelUsed: PRIMARY_MODEL, fallbackUsed: false },
      { status: 200 }
    );
  } catch (primaryError) {
    if (!shouldFallback(primaryError)) {
      const status = primaryError instanceof GroqApiError ? primaryError.status : 500;
      const message = primaryError instanceof Error ? primaryError.message : 'Unknown error.';
      return NextResponse.json({ error: message }, { status });
    }

    try {
      const suggestions = await callGroqModel(apiKey, FALLBACK_MODEL, messages);
      return NextResponse.json(
        { suggestions, modelUsed: FALLBACK_MODEL, fallbackUsed: true },
        { status: 200 }
      );
    } catch (fallbackError) {
      const status = fallbackError instanceof GroqApiError ? fallbackError.status : 500;
      const message = fallbackError instanceof Error ? fallbackError.message : 'Unknown error.';
      return NextResponse.json({ error: message }, { status });
    }
  }
}

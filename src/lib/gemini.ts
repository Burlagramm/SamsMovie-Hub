import { GoogleGenAI } from '@google/genai';
import {
  buildInteractionHistory,
  type ChatModelId,
  type StoredTurn,
} from './chat-config.ts';

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | null = null;

export class GeminiConfigError extends Error {
  readonly status = 503;
  constructor(message = 'AI assistant is not configured on this server yet.') {
    super(message);
    this.name = 'GeminiConfigError';
  }
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiConfigError();
  }
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedApiKey = apiKey;
  }
  return cachedClient;
}

export interface GeminiErrorResult {
  status: number;
  message: string;
}

export function classifyGeminiError(error: unknown): GeminiErrorResult {
  const explicitStatus =
    typeof error === 'object' && error !== null && 'status' in error
      ? Number((error as { status?: unknown }).status)
      : NaN;

  const rawMessage = error instanceof Error ? error.message : String(error ?? '');

  if (explicitStatus === 503 && rawMessage.includes('not configured')) {
    return { status: 503, message: rawMessage };
  }
  if (explicitStatus === 401 || explicitStatus === 403 || /api key|permission|unauthorized/i.test(rawMessage)) {
    return {
      status: 502,
      message: 'The Gemini API rejected the server credentials. Please check the server configuration.',
    };
  }
  if (explicitStatus === 429 || /quota|rate limit|resource exhausted/i.test(rawMessage)) {
    return {
      status: 429,
      message: 'The assistant is temporarily busy due to rate limits. Please wait a moment and try again.',
    };
  }
  if (explicitStatus === 400) {
    return {
      status: 400,
      message: 'The assistant could not process this message. Try shortening it and sending again.',
    };
  }
  return {
    status: 502,
    message: 'Could not generate a response right now. Please try again.',
  };
}

export async function generateCinemaChatReply(params: {
  model: ChatModelId;
  systemInstruction: string;
  history: StoredTurn[];
  userMessage: string;
}): Promise<string> {
  const ai = getGeminiClient();
  const input = buildInteractionHistory(params.history, params.userMessage);

  const interaction = await ai.interactions.create({
    model: params.model,
    input,
    system_instruction: params.systemInstruction,
    store: false,
    ...(params.model === 'gemini-3.5-flash-lite'
      ? { generation_config: { thinking_level: 'low' as const } }
      : {}),
  });

  const text = (interaction.output_text ?? '').trim();
  if (!text) {
    throw new Error('Model returned an empty response.');
  }
  return text;
}

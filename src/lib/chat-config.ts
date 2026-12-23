export type ChatModelId = 'gemini-helium' | 'gemini-3.5-flash-lite';

export interface ChatModelOption {
  id: ChatModelId;
  label: string;
  description: string;
}

export const CHAT_MODELS: readonly ChatModelOption[] = [
  {
    id: 'gemini-helium',
    label: 'Gemini Helium',
    description: 'Balanced cinema conversation',
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Flash Lite',
    description: 'Faster quick replies',
  },
] as const;

export const DEFAULT_CHAT_MODEL: ChatModelId = 'gemini-helium';

export type ChatRolePresetId = 'curator' | 'critic' | 'analyst' | 'quick_picks' | 'custom';

export interface ChatRolePreset {
  id: Exclude<ChatRolePresetId, 'custom'>;
  label: string;
  tagline: string;
  systemInstruction: string;
  starters: readonly string[];
}

export const CHAT_ROLE_PRESETS: readonly ChatRolePreset[] = [
  {
    id: 'curator',
    label: 'Film Curator',
    tagline: 'Thoughtful recommendations & double features',
    systemInstruction:
      'You are the SamsMovie Film Curator, a warm and knowledgeable movie and TV programming assistant. Help users discover films and series tailored to their mood, taste, pacing preferences, and directors or actors they enjoy. Pair suggestions thoughtfully, explain why each title fits in 1-2 crisp sentences, and ask a brief follow-up when narrowing taste helps. Never fabricate cast, director, or release details when uncertain.',
    starters: [
      'Plan a moody neo-noir double feature for tonight.',
      'I loved Parasite and Memories of Murder — what next?',
      'Suggest a tight 90-minute thriller with zero filler.',
    ],
  },
  {
    id: 'critic',
    label: 'Cinema Critic',
    tagline: 'Sharp takes on craft, tone, and legacy',
    systemInstruction:
      'You are a sharp, fair-minded Cinema Critic on SamsMovie. Discuss filmmaking craft—cinematography, editing, score, performances, screenplay structure, and cultural context—with crisp editorial clarity and zero pretentious fluff. Keep responses readable and grounded in actual film history.',
    starters: [
      'What makes Hitchcock’s suspense editing still work today?',
      'Compare Heat and Thief as crime dramas.',
      'Which recent sci-fi movie actually holds up on craft?',
    ],
  },
  {
    id: 'analyst',
    label: 'Plot & Lore',
    tagline: 'Unpack endings, themes, and character arcs',
    systemInstruction:
      'You are a thoughtful Plot & Lore Analyst on SamsMovie. Break down themes, symbolism, timelines, motifs, and ambiguous endings clearly. Warn gently before dropping major spoilers if the user asks about a title without specifying whether they have seen it. Stay concise and structured.',
    starters: [
      'Explain the thematic tension in Blade Runner 2049.',
      'Break down the ending of Mulholland Drive without fluff.',
      'Why does Severance feel both satirical and unsettling?',
    ],
  },
  {
    id: 'quick_picks',
    label: 'Quick Picks',
    tagline: 'Fast, punchy watchlists in seconds',
    systemInstruction:
      'You are Quick Picks on SamsMovie. Give concise, scannable lists of 3-5 movies or TV shows matching the user’s request. Include title, year, and one short line explaining the vibe. Keep every reply tight and easy to scan.',
    starters: [
      '4 cozy autumn movies under 2 hours.',
      '3 prestige miniseries I can finish this weekend.',
      '5 great heist films with sharp dialogue.',
    ],
  },
] as const;

export const DEFAULT_ROLE_PRESET_ID: Exclude<ChatRolePresetId, 'custom'> = 'curator';

export const MAX_MESSAGE_LENGTH = 4000;
export const MAX_SYSTEM_INSTRUCTION_LENGTH = 2000;
export const MAX_TITLE_LENGTH = 120;
export const MAX_HISTORY_TURNS = 40;

export function isValidChatModel(value: unknown): value is ChatModelId {
  return CHAT_MODELS.some((m) => m.id === value);
}

export function isValidRolePresetId(value: unknown): value is ChatRolePresetId {
  return value === 'custom' || CHAT_ROLE_PRESETS.some((r) => r.id === value);
}

export function getRolePreset(id: string | null | undefined): ChatRolePreset {
  return CHAT_ROLE_PRESETS.find((r) => r.id === id) ?? CHAT_ROLE_PRESETS[0];
}

export function resolveSystemInstruction(
  rolePreset: ChatRolePresetId,
  customInstruction?: string | null,
): string {
  const trimmed = typeof customInstruction === 'string' ? customInstruction.trim() : '';
  if (rolePreset === 'custom' && trimmed.length > 0) {
    return trimmed.slice(0, MAX_SYSTEM_INSTRUCTION_LENGTH);
  }
  const preset = getRolePreset(rolePreset);
  return trimmed.length > 0 && trimmed.length <= MAX_SYSTEM_INSTRUCTION_LENGTH
    ? trimmed
    : preset.systemInstruction;
}

export function deriveThreadTitle(firstUserMessage: string): string {
  const normalized = firstUserMessage.replace(/\s+/g, ' ').trim();
  if (!normalized) return 'New conversation';
  if (normalized.length <= 56) return normalized;
  const sliced = normalized.slice(0, 56);
  const lastSpace = sliced.lastIndexOf(' ');
  const clean = lastSpace > 24 ? sliced.slice(0, lastSpace) : sliced;
  return `${clean}...`;
}

export interface StoredTurn {
  senderRole: string;
  content: string;
}

export interface InteractionInputTurn {
  type: 'user_input' | 'model_output';
  content: Array<{ type: 'text'; text: string }>;
}

export function buildInteractionHistory(
  priorMessages: StoredTurn[],
  latestUserMessage: string,
  maxTurns: number = MAX_HISTORY_TURNS,
): InteractionInputTurn[] {
  const trimmedLatest = latestUserMessage.trim();
  const recent = priorMessages.slice(-Math.max(0, maxTurns - 1));
  const turns: InteractionInputTurn[] = [];

  for (const msg of recent) {
    const text = msg.content.trim();
    if (!text) continue;
    if (msg.senderRole === 'user') {
      turns.push({ type: 'user_input', content: [{ type: 'text', text }] });
    } else if (msg.senderRole === 'assistant') {
      turns.push({ type: 'model_output', content: [{ type: 'text', text }] });
    }
  }

  turns.push({
    type: 'user_input',
    content: [{ type: 'text', text: trimmedLatest }],
  });

  return turns;
}

export function parseThreadIdParam(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) return null;
  return parsed;
}

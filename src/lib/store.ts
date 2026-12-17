import { uid } from './format';
import type { GenerationStats } from './engine';

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  modelId?: string;
  stats?: GenerationStats;
  error?: string;
}

export interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
}

export interface Settings {
  modelId: string | null;
  systemPrompt: string;
  temperature: number;
  maxTokens: number;
  contextSize: number;
  preferGPU: boolean;
}

export const DEFAULT_SYSTEM_PROMPT =
  'You are Pocket, a helpful assistant running privately on the user\'s phone. Answer clearly and concisely. Use short paragraphs and bullet points when helpful. If you are unsure, say so.';

export const DEFAULT_SETTINGS: Settings = {
  modelId: null,
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
  temperature: 0.7,
  maxTokens: 512,
  contextSize: 2048,
  preferGPU: true,
};

const KEYS = { chats: 'pocket.chats.v1', settings: 'pocket.settings.v1', active: 'pocket.active.v1' };

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or unavailable: the app keeps working in memory */
  }
}

export const loadChats = () => read<Conversation[]>(KEYS.chats, []);
export const saveChats = (c: Conversation[]) => write(KEYS.chats, c);
export const loadSettings = (): Settings => ({ ...DEFAULT_SETTINGS, ...read<Partial<Settings>>(KEYS.settings, {}) });
export const saveSettings = (s: Settings) => write(KEYS.settings, s);
export const loadActiveId = () => read<string | null>(KEYS.active, null);
export const saveActiveId = (id: string | null) => write(KEYS.active, id);

export function newConversation(): Conversation {
  const now = Date.now();
  return { id: uid(), title: 'New chat', messages: [], createdAt: now, updatedAt: now };
}

export function titleFrom(text: string) {
  const t = text.replace(/\s+/g, ' ').trim();
  return t.length > 48 ? `${t.slice(0, 46).trimEnd()}…` : t || 'New chat';
}

/**
 * Keep the prompt inside the context window: system prompt + as many recent
 * turns as fit, leaving room for the reply. ~3.5 characters per token is a
 * conservative estimate for English.
 */
export function fitHistory(messages: Message[], contextSize: number, maxTokens: number, systemPrompt: string) {
  const budgetChars = Math.max(600, (contextSize - maxTokens - 64) * 3.5) - systemPrompt.length;
  const kept: Message[] = [];
  let used = 0;
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.error || !m.content) continue;
    used += m.content.length + 16;
    if (used > budgetChars && kept.length) break;
    kept.unshift(m);
  }
  return kept;
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { engine, type ChatTurn } from '../lib/engine';
import { uid } from '../lib/format';
import {
  fitHistory,
  loadActiveId,
  loadChats,
  newConversation,
  saveActiveId,
  saveChats,
  titleFrom,
  type Conversation,
  type Message,
  type Settings,
} from '../lib/store';

/** Conversation state + streaming generation. Persists to localStorage. */
export function useChats(settings: Settings, modelId: string | null) {
  const [chats, setChats] = useState<Conversation[]>(() => loadChats());
  const [activeId, setActiveId] = useState<string | null>(() => loadActiveId());
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Persist, but not on every streamed token.
  const saveTimer = useRef<number>(0);
  useEffect(() => {
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => saveChats(chats), streamingId ? 1500 : 150);
  }, [chats, streamingId]);
  useEffect(() => saveActiveId(activeId), [activeId]);

  const active = useMemo(() => chats.find((c) => c.id === activeId) ?? null, [chats, activeId]);

  const patch = useCallback((chatId: string, fn: (c: Conversation) => Conversation) => {
    setChats((all) => all.map((c) => (c.id === chatId ? fn(c) : c)));
  }, []);

  const patchMessage = useCallback(
    (chatId: string, msgId: string, fields: Partial<Message>) =>
      patch(chatId, (c) => ({
        ...c,
        messages: c.messages.map((m) => (m.id === msgId ? { ...m, ...fields } : m)),
      })),
    [patch],
  );

  const runGeneration = useCallback(
    async (chatId: string, history: Message[]) => {
      const reply: Message = { id: uid(), role: 'assistant', content: '', createdAt: Date.now(), modelId: modelId ?? undefined };
      patch(chatId, (c) => ({ ...c, messages: [...history, reply], updatedAt: Date.now() }));
      setStreamingId(reply.id);
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      const turns: ChatTurn[] = [
        { role: 'system', content: settings.systemPrompt },
        ...fitHistory(history, settings.contextSize, settings.maxTokens, settings.systemPrompt).map((m) => ({
          role: m.role,
          content: m.content,
        })),
      ];

      // Coalesce token updates to one render per animation frame.
      let pending: string | null = null;
      let raf = 0;
      const flush = () => {
        raf = 0;
        if (pending !== null) patchMessage(chatId, reply.id, { content: pending });
        pending = null;
      };

      try {
        const { text, stats } = await engine.generate(turns, {
          temperature: settings.temperature,
          maxTokens: settings.maxTokens,
          signal: ctrl.signal,
          onToken: (t) => {
            pending = t;
            if (!raf) raf = requestAnimationFrame(flush);
          },
        });
        cancelAnimationFrame(raf);
        patchMessage(chatId, reply.id, {
          content: text || (stats.stoppedEarly ? '' : '…'),
          stats,
          error: !text && stats.stoppedEarly ? 'Stopped before any text was generated.' : undefined,
        });
      } catch (e) {
        cancelAnimationFrame(raf);
        patchMessage(chatId, reply.id, { error: (e as Error).message || 'Generation failed.' });
      } finally {
        abortRef.current = null;
        setStreamingId(null);
      }
    },
    [modelId, patch, patchMessage, settings],
  );

  const send = useCallback(
    (text: string) => {
      const content = text.trim();
      if (!content || streamingId) return;
      let chat = active;
      if (!chat) {
        chat = newConversation();
        const created = chat;
        setChats((all) => [created, ...all]);
        setActiveId(created.id);
      }
      const userMsg: Message = { id: uid(), role: 'user', content, createdAt: Date.now() };
      const history = [...chat.messages, userMsg];
      const chatId = chat.id;
      if (chat.messages.length === 0) patch(chatId, (c) => ({ ...c, title: titleFrom(content) }));
      // Move the active chat to the top of the list.
      setChats((all) => {
        const i = all.findIndex((c) => c.id === chatId);
        if (i <= 0) return all;
        const copy = [...all];
        const [c] = copy.splice(i, 1);
        return [c, ...copy];
      });
      runGeneration(chatId, history);
    },
    [active, patch, runGeneration, streamingId],
  );

  const regenerate = useCallback(() => {
    if (!active || streamingId) return;
    const msgs = [...active.messages];
    while (msgs.length && msgs[msgs.length - 1].role === 'assistant') msgs.pop();
    if (!msgs.length) return;
    runGeneration(active.id, msgs);
  }, [active, runGeneration, streamingId]);

  const stop = useCallback(() => abortRef.current?.abort(), []);

  const startNew = useCallback(() => {
    if (streamingId) abortRef.current?.abort();
    // Reuse an existing empty chat instead of piling up blanks.
    const empty = chats.find((c) => c.messages.length === 0);
    if (empty) return setActiveId(empty.id);
    const c = newConversation();
    setChats((all) => [c, ...all]);
    setActiveId(c.id);
  }, [chats, streamingId]);

  const select = useCallback(
    (id: string) => {
      if (streamingId) abortRef.current?.abort();
      setActiveId(id);
    },
    [streamingId],
  );

  const remove = useCallback(
    (id: string) => {
      if (id === activeId && streamingId) abortRef.current?.abort();
      setChats((all) => all.filter((c) => c.id !== id));
      if (id === activeId) setActiveId(null);
    },
    [activeId, streamingId],
  );

  const clearAll = useCallback(() => {
    abortRef.current?.abort();
    setChats([]);
    setActiveId(null);
  }, []);

  return { chats, active, activeId, streamingId, send, regenerate, stop, startNew, select, remove, clearAll };
}

export type Chats = ReturnType<typeof useChats>;

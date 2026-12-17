import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowDown, ChevronDown, Menu, Settings2, SquarePen } from 'lucide-react';
import type { Chats } from '../hooks/useChats';
import type { Phase } from '../hooks/useLLM';
import type { ModelSpec } from '../lib/models';
import type { ThemeApi } from '../lib/theme';
import { Composer } from './Composer';
import { ThemeToggle } from './ThemeToggle';
import { MessageView } from './MessageView';
import { Button, IconButton, Logo, ProgressBar } from './ui';

const SUGGESTIONS = [
  { title: 'Explain simply', prompt: 'Explain how a credit score works, in simple terms.' },
  { title: 'Draft a message', prompt: 'Write a short, polite message asking my landlord to fix a leaking tap.' },
  { title: 'Plan something', prompt: 'Give me a 3-day packing checklist for a work trip.' },
  { title: 'Brainstorm', prompt: 'Suggest 5 names for a neighbourhood coffee shop.' },
];

function ModelStatus({ phase, model }: { phase: Phase; model: ModelSpec | undefined }) {
  const dot =
    phase.name === 'ready' ? 'bg-good' : phase.name === 'error' ? 'bg-bad' : 'bg-warn animate-pulse';
  const label =
    phase.name === 'ready' ? (phase.backend === 'gpu' ? 'GPU' : 'CPU') : phase.name === 'error' ? 'Error' : 'Loading';
  return (
    <span className="flex items-center gap-2">
      <span className="truncate font-semibold tracking-tight">{model?.name ?? 'No model'}</span>
      <span className="inline-flex items-center gap-1.5 rounded-full bg-sunken px-2 py-0.5 text-xs font-medium text-muted">
        <span className={`size-1.5 rounded-full ${dot}`} />
        {label}
      </span>
    </span>
  );
}

export function ChatScreen({
  chats,
  phase,
  model,
  onOpenHistory,
  onOpenSettings,
  onOpenModels,
  onRetryLoad,
  onCopy,
  theme,
}: {
  chats: Chats;
  phase: Phase;
  model: ModelSpec | undefined;
  onOpenHistory: () => void;
  onOpenSettings: () => void;
  onOpenModels: () => void;
  onRetryLoad: () => void;
  onCopy: (t: string) => void;
  theme: ThemeApi;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [pinned, setPinned] = useState(true);
  const messages = chats.active?.messages ?? [];
  const last = messages[messages.length - 1];
  const ready = phase.name === 'ready';

  // Follow the stream while the user is at the bottom; stop following if they scroll up to read.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && pinned) el.scrollTop = el.scrollHeight;
  }, [last?.content, messages.length, pinned]);
  useEffect(() => setPinned(true), [chats.activeId]);

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    setPinned(el.scrollHeight - el.scrollTop - el.clientHeight < 80);
  };

  return (
    <div className="flex h-full flex-col">
      <header className="pt-safe sticky top-0 z-10 border-b border-line bg-bg/85 backdrop-blur-xl">
        <div className="flex h-14 items-center gap-1 px-2">
          <IconButton label="Chat history" onClick={onOpenHistory} className="lg:hidden">
            <Menu size={20} />
          </IconButton>
          <button
            onClick={onOpenModels}
            className="flex h-11 min-w-0 flex-1 items-center gap-1 rounded-xl px-2 text-left hover:bg-sunken lg:flex-none"
            aria-label="Change model"
          >
            <ModelStatus phase={phase} model={model} />
            <ChevronDown size={16} className="shrink-0 text-faint" />
          </button>
          <div className="flex-1 max-lg:hidden" />
          <ThemeToggle theme={theme} />
          <IconButton label="New chat" onClick={chats.startNew}>
            <SquarePen size={19} />
          </IconButton>
          <IconButton label="Settings" onClick={onOpenSettings}>
            <Settings2 size={19} />
          </IconButton>
        </div>
        {phase.name === 'loading' && (
          <div className="px-4 pb-2">
            <ProgressBar indeterminate />
          </div>
        )}
      </header>

      <div ref={scroller} onScroll={onScroll} className="relative flex-1 overflow-y-auto overscroll-contain">
        {phase.name === 'error' && (
          <div className="mx-auto mt-4 max-w-3xl px-4">
            <div className="flex flex-col gap-3 rounded-2xl border border-bad/25 bg-bad-soft p-4 sm:flex-row sm:items-center">
              <AlertTriangle size={18} className="shrink-0 text-bad" />
              <div className="flex-1 text-sm">
                <div className="font-medium text-ink">{phase.model.name} couldn’t start</div>
                <div className="text-muted">{phase.error.message}</div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={onOpenModels}>
                  Pick another
                </Button>
                <Button size="sm" variant="primary" onClick={onRetryLoad}>
                  Retry
                </Button>
              </div>
            </div>
          </div>
        )}

        {messages.length === 0 ? (
          <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-end px-4 pb-6 pt-10 sm:justify-center">
            <div className="mb-8">
              <Logo size={44} />
              <h1 className="mt-5 text-[30px] font-semibold leading-[1.08] tracking-[-0.025em] sm:text-[38px]">
                {ready ? 'What can I help with?' : `Starting ${model?.name ?? 'model'}…`}
              </h1>
              <p className="mt-2 text-[15px] text-muted">
                {ready
                  ? `Running on this phone’s ${phase.backend === 'gpu' ? 'GPU' : 'CPU'}. Nothing you type leaves this device.`
                  : 'Loading the model into memory. This takes a few seconds.'}
              </p>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s.title}
                  disabled={!ready}
                  onClick={() => chats.send(s.prompt)}
                  className="rounded-2xl border border-line bg-panel px-4 py-3 text-left transition-colors hover:border-line-strong hover:bg-sunken disabled:opacity-50"
                >
                  <span className="block text-sm font-medium">{s.title}</span>
                  <span className="block text-sm text-muted">{s.prompt}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto grid max-w-3xl gap-6 px-4 py-6">
            {messages.map((m, i) => (
              <MessageView
                key={m.id}
                m={m}
                streaming={m.id === chats.streamingId}
                isLast={i === messages.length - 1 && m.role === 'assistant' && ready}
                onCopy={onCopy}
                onRegenerate={chats.regenerate}
              />
            ))}
          </div>
        )}
      </div>

      <div className="pb-safe relative bg-gradient-to-t from-bg via-bg to-transparent">
        {!pinned && messages.length > 0 && (
          <button
            onClick={() => setPinned(true)}
            aria-label="Scroll to latest"
            className="absolute -top-12 left-1/2 grid size-10 -translate-x-1/2 place-items-center rounded-full border border-line bg-panel text-muted shadow-panel hover:text-ink"
          >
            <ArrowDown size={18} />
          </button>
        )}
        <div className="mx-auto max-w-3xl px-3 pb-3 pt-1 sm:px-4">
          <Composer
            draftKey={chats.activeId ?? 'new'}
            disabled={!ready}
            streaming={!!chats.streamingId}
            onSend={chats.send}
            onStop={chats.stop}
            placeholder={ready ? 'Message' : 'Model is loading…'}
          />
          <p className="mt-1.5 text-center text-[11.5px] text-faint">Small on-device models make mistakes. Check important facts.</p>
        </div>
      </div>
    </div>
  );
}

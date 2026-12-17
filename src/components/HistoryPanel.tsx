import { MessageSquare, Plus, Trash2 } from 'lucide-react';
import type { Chats } from '../hooks/useChats';
import { relativeTime } from '../lib/format';
import { Button, Logo } from './ui';
import { SITE } from '../lib/site';

/** Chat history: a slide-in drawer on phones, a fixed sidebar on desktop. */
export function HistoryPanel({ chats, onNavigate, onDelete }: { chats: Chats; onNavigate?: () => void; onDelete: (id: string) => void }) {
  const list = chats.chats.filter((c) => c.messages.length > 0);
  return (
    <div className="pt-safe flex h-full flex-col bg-panel">
      <div className="flex items-center gap-2.5 px-4 pb-2 pt-4">
        <Logo size={26} />
        <span className="font-semibold tracking-tight">Pocket LLM</span>
      </div>
      <div className="px-3 py-2">
        <Button
          variant="secondary"
          className="w-full justify-start"
          onClick={() => {
            chats.startNew();
            onNavigate?.();
          }}
        >
          <Plus size={18} /> New chat
        </Button>
      </div>
      <nav aria-label="Chat history" className="flex-1 overflow-y-auto px-2 pb-4">
        {list.length === 0 ? (
          <div className="px-3 py-10 text-center text-sm text-faint">
            <MessageSquare size={20} className="mx-auto mb-2" />
            Your chats stay on this device and will show up here.
          </div>
        ) : (
          <ul className="grid gap-0.5">
            {list.map((c) => {
              const active = c.id === chats.activeId;
              return (
                <li key={c.id} className={`group flex items-center rounded-xl ${active ? 'bg-sunken' : 'hover:bg-sunken/70'}`}>
                  <button
                    onClick={() => {
                      chats.select(c.id);
                      onNavigate?.();
                    }}
                    aria-current={active ? 'true' : undefined}
                    className="flex-1 truncate px-3 py-2.5 text-left"
                  >
                    <span className={`block truncate text-[14.5px] ${active ? 'font-medium' : ''}`}>{c.title}</span>
                    <span className="block text-xs text-faint">
                      {relativeTime(c.updatedAt)} · {c.messages.length} messages
                    </span>
                  </button>
                  <button
                    onClick={() => onDelete(c.id)}
                    aria-label={`Delete chat: ${c.title}`}
                    className="mr-1 grid size-10 shrink-0 place-items-center rounded-lg text-faint opacity-100 transition hover:text-bad sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                  >
                    <Trash2 size={16} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </nav>
      <div className="pb-safe border-t border-line px-4 py-3 text-xs text-faint">
        <div>Everything runs locally. Nothing is uploaded.</div>
        <div className="mt-1">
          Built by{' '}
          <a href={SITE.authorUrl} className="font-medium text-muted hover:text-ink" rel="author">
            {SITE.author}
          </a>
          {' · '}
          <a href={SITE.linkedin} className="text-muted hover:text-ink" rel="me">
            LinkedIn
          </a>
        </div>
      </div>
    </div>
  );
}

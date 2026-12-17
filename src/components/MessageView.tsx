import { memo, useState } from 'react';
import { AlertCircle, Check, Copy, RotateCcw } from 'lucide-react';
import type { Message } from '../lib/store';
import { getModel } from '../lib/models';
import { Markdown } from './Markdown';

function Stats({ m }: { m: Message }) {
  if (!m.stats) return null;
  const s = m.stats;
  const parts = [
    `${s.tokensPerSecond.toFixed(1)} tok/s`,
    `${s.outputTokens} tokens`,
    s.firstTokenMs >= 100 ? `${(s.firstTokenMs / 1000).toFixed(1)}s to first word` : null,
    getModel(m.modelId)?.name,
    s.stoppedEarly ? 'stopped' : null,
  ].filter(Boolean);
  return <span className="tabular text-xs text-faint">{parts.join(' · ')}</span>;
}

export const MessageView = memo(function MessageView({
  m,
  streaming,
  isLast,
  onCopy,
  onRegenerate,
}: {
  m: Message;
  streaming: boolean;
  isLast: boolean;
  onCopy: (text: string) => void;
  onRegenerate: () => void;
}) {
  const [copied, setCopied] = useState(false);

  if (m.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-[20px] rounded-br-md bg-accent px-4 py-2.5 text-[15.5px] text-accent-ink">
          {m.content}
        </div>
      </div>
    );
  }

  const thinking = streaming && !m.content;
  return (
    <div className="group">
      {thinking ? (
        <div className="flex items-center gap-2 py-1 text-[15px] text-muted" aria-live="polite">
          <span className="flex gap-1">
            {[0, 1, 2].map((i) => (
              <span key={i} className="size-1.5 animate-bounce rounded-full bg-accent" style={{ animationDelay: `${i * 120}ms` }} />
            ))}
          </span>
          Reading your message…
        </div>
      ) : (
        <div className={`prose-chat break-words text-[15.5px] leading-relaxed ${streaming ? 'caret' : ''}`}>
          <Markdown text={m.content} />
        </div>
      )}
      {m.error && (
        <div className="mt-2 flex items-start gap-2 rounded-xl bg-bad-soft px-3 py-2 text-sm text-bad">
          <AlertCircle size={16} className="mt-0.5 shrink-0" /> {m.error}
        </div>
      )}
      {!streaming && (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-1 gap-y-1">
          {m.content && (
            <button
              onClick={() => {
                onCopy(m.content);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              className="-ml-2 inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-xs text-muted hover:bg-sunken hover:text-ink"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy'}
            </button>
          )}
          {isLast && (
            <button
              onClick={onRegenerate}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-xs text-muted hover:bg-sunken hover:text-ink"
            >
              <RotateCcw size={14} /> Retry
            </button>
          )}
          <span className="ml-1">
            <Stats m={m} />
          </span>
        </div>
      )}
    </div>
  );
});

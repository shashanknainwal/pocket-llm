import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Square } from 'lucide-react';

export function Composer({
  disabled,
  streaming,
  onSend,
  onStop,
  placeholder,
  draftKey,
}: {
  disabled: boolean;
  streaming: boolean;
  onSend: (text: string) => void;
  onStop: () => void;
  placeholder: string;
  draftKey: string;
}) {
  const [text, setText] = useState(() => sessionStorage.getItem(`pocket.draft.${draftKey}`) ?? '');
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setText(sessionStorage.getItem(`pocket.draft.${draftKey}`) ?? '');
  }, [draftKey]);

  useEffect(() => {
    try {
      sessionStorage.setItem(`pocket.draft.${draftKey}`, text);
    } catch {
      /* ignore */
    }
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [text, draftKey]);

  const submit = () => {
    if (!text.trim() || disabled || streaming) return;
    onSend(text);
    setText('');
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="flex items-end gap-2 rounded-[26px] border border-line bg-panel p-1.5 pl-4 shadow-panel focus-within:border-line-strong"
    >
      <label htmlFor="composer" className="sr-only">
        Message
      </label>
      <textarea
        id="composer"
        ref={ref}
        rows={1}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          // Enter sends on hardware keyboards; on phones the return key adds a line.
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia('(pointer: fine)').matches) {
            e.preventDefault();
            submit();
          }
        }}
        placeholder={placeholder}
        disabled={disabled}
        enterKeyHint="send"
        className="max-h-[180px] flex-1 resize-none bg-transparent py-2.5 leading-6 outline-none placeholder:text-faint disabled:opacity-60"
      />
      {streaming ? (
        <button
          type="button"
          onClick={onStop}
          aria-label="Stop generating"
          className="grid size-11 shrink-0 place-items-center rounded-full bg-ink text-bg transition-opacity hover:opacity-85"
        >
          <Square size={15} fill="currentColor" />
        </button>
      ) : (
        <button
          type="submit"
          aria-label="Send message"
          disabled={disabled || !text.trim()}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-accent-ink transition-all hover:bg-accent-hover disabled:bg-sunken disabled:text-faint"
        >
          <ArrowUp size={20} strokeWidth={2.4} />
        </button>
      )}
    </form>
  );
}

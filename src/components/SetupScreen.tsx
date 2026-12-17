import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, Lock, RotateCcw, WifiOff, X } from 'lucide-react';
import type { LLM } from '../hooks/useLLM';
import { modelFit, recommendModel } from '../lib/device';
import { formatBytes, formatDuration } from '../lib/format';
import { MODELS, getModel, type ModelSpec } from '../lib/models';
import { DeviceSummary } from './DeviceSummary';
import { ThemeToggle } from './ThemeToggle';
import type { ThemeApi } from '../lib/theme';
import { FAQ, SITE } from '../lib/site';
import { ModelList } from './ModelList';
import { Button, Logo, ProgressBar } from './ui';

const points = [
  { icon: Lock, title: 'Private by design', body: 'Prompts and answers never leave this phone. No account, no server.' },
  { icon: WifiOff, title: 'Works offline', body: 'Download a model once over Wi-Fi. After that, airplane mode is fine.' },
];

export function SetupScreen({
  llm,
  onInstall,
  preselectId,
  theme,
}: {
  llm: LLM;
  onInstall: (m: ModelSpec) => void;
  preselectId?: string | null;
  theme: ThemeApi;
}) {
  const { device, phase, cached } = llm;
  const recommended = useMemo(() => (device ? recommendModel(MODELS, device) : undefined), [device]);
  const [selectedId, setSelectedId] = useState<string | null>(preselectId ?? null);
  useEffect(() => {
    if (!selectedId && recommended) setSelectedId(recommended.id);
  }, [recommended, selectedId]);

  const selected = getModel(selectedId) ?? recommended ?? MODELS[2];
  const busy = phase.name === 'downloading' || phase.name === 'loading';
  const unsupported = device && !device.wasm;
  const fit = device ? modelFit(selected, device) : 'ok';

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 overflow-y-auto">
        <div className="pt-safe mx-auto grid max-w-6xl gap-7 px-4 pb-40 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-[auto_1fr] lg:content-start lg:gap-x-12 lg:gap-y-8 lg:pb-16">
          <section className="pt-6 lg:col-start-1 lg:row-start-1 lg:pt-14">
            <div className="flex items-center gap-2.5">
              <Logo size={30} />
              <span className="flex-1 text-[17px] font-semibold tracking-tight">Pocket LLM</span>
              <ThemeToggle theme={theme} className="-mr-2" />
            </div>
            <h1 className="mt-6 text-[34px] lg:mt-8 font-semibold leading-[1.05] tracking-[-0.03em] sm:text-[44px]">
              An AI assistant that runs on your phone.
            </h1>
            <p className="mt-4 max-w-md text-[17px] text-muted">
              Pick a model. It downloads once, then runs right here, even in airplane mode.
            </p>
          </section>

          <section className="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:pt-14">
            <div className="mb-3 flex items-end justify-between gap-3">
              <h2 className="text-sm font-medium text-muted">Choose a model</h2>
              <span className="text-xs text-faint">Smaller is faster · larger is smarter</span>
            </div>
            {unsupported ? (
              <div className="rounded-2xl border border-bad/30 bg-bad-soft p-4 text-bad">
                This browser can’t run WebAssembly, so it can’t run a model. Try the latest Chrome or Safari.
              </div>
            ) : (
              <ModelList
                device={device}
                selectedId={selected.id}
                recommendedId={recommended?.id}
                cached={cached}
                onSelect={(m) => !busy && setSelectedId(m.id)}
              />
            )}
            <p className="mt-4 text-xs leading-relaxed text-faint">
              Models are open-weight and downloaded from Hugging Face under their own licences. Speed depends on your phone: expect roughly 5–30 words per second.
            </p>
          </section>

          <section className="lg:col-start-1 lg:row-start-2">
            <ul className="grid gap-4">
              {points.map(({ icon: Icon, title, body }) => (
                <li key={title} className="flex gap-3">
                  <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent">
                    <Icon size={16} />
                  </span>
                  <span>
                    <span className="block font-medium">{title}</span>
                    <span className="block text-[15px] text-muted">{body}</span>
                  </span>
                </li>
              ))}
            </ul>
            <h2 className="mb-3 mt-8 text-sm font-medium text-muted">This device</h2>
            <DeviceSummary device={device} />
          </section>

          <section className="border-t border-line pt-8 lg:col-span-2 lg:mt-6" aria-labelledby="faq-title">
            <h2 id="faq-title" className="text-[22px] font-semibold tracking-tight">
              Questions
            </h2>
            <div className="mt-4 grid gap-x-12 lg:grid-cols-2">
              {FAQ.map((f) => (
                <details key={f.q} className="group border-b border-line py-1">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-2 font-medium [&::-webkit-details-marker]:hidden">
                    <h3>{f.q}</h3>
                    <span aria-hidden="true" className="text-xl leading-none text-faint transition-transform group-open:rotate-45">
                      +
                    </span>
                  </summary>
                  <p className="pb-4 text-[15px] text-muted">{f.a}</p>
                </details>
              ))}
            </div>
          </section>

          <footer className="flex flex-col gap-2 text-sm text-muted sm:flex-row sm:items-center sm:justify-between lg:col-span-2">
            <span>
              Built by{' '}
              <a href={SITE.authorUrl} className="font-medium text-ink underline-offset-4 hover:underline" rel="author">
                {SITE.author}
              </a>
            </span>
            <span className="flex gap-4">
              <a href={SITE.linkedin} className="underline-offset-4 hover:text-ink hover:underline" rel="me">
                LinkedIn
              </a>
              <a href={SITE.repo} className="underline-offset-4 hover:text-ink hover:underline">
                Open source on GitHub
              </a>
            </span>
          </footer>
        </div>
      </div>

      <InstallBar llm={llm} selected={selected} fitTooLarge={fit === 'no'} disabled={!!unsupported} onInstall={onInstall} />
    </div>
  );
}

function InstallBar({
  llm,
  selected,
  fitTooLarge,
  disabled,
  onInstall,
}: {
  llm: LLM;
  selected: ModelSpec;
  fitTooLarge: boolean;
  disabled: boolean;
  onInstall: (m: ModelSpec) => void;
}) {
  const { phase, cached, cancel } = llm;
  const isCached = selected.id in cached;

  let body;
  if (phase.name === 'downloading') {
    const pct = phase.total ? phase.loaded / phase.total : 0;
    const eta = phase.bytesPerSec > 0 ? (phase.total - phase.loaded) / phase.bytesPerSec : NaN;
    body = (
      <div className="flex items-center gap-4">
        <div className="flex-1">
          <div className="mb-2 flex items-baseline justify-between gap-3 text-sm">
            <span className="font-medium">Downloading {phase.model.name}</span>
            <span className="tabular text-muted">{Math.floor(pct * 100)}%</span>
          </div>
          <ProgressBar value={pct} />
          <div className="mt-1.5 text-xs tabular text-muted">
            {formatBytes(phase.loaded)} of {formatBytes(phase.total)}
            {phase.bytesPerSec > 0 && ` · ${formatBytes(phase.bytesPerSec)}/s · ${formatDuration(eta)} left`}
          </div>
        </div>
        <Button variant="secondary" onClick={cancel} aria-label="Cancel download">
          <X size={16} /> <span className="hidden sm:inline">Cancel</span>
        </Button>
      </div>
    );
  } else if (phase.name === 'loading') {
    body = (
      <div>
        <div className="mb-2 flex items-baseline justify-between text-sm">
          <span className="font-medium">Loading {phase.model.name} into memory</span>
          <span className="text-muted">Usually 5–20s</span>
        </div>
        <ProgressBar indeterminate />
      </div>
    );
  } else if (phase.name === 'error') {
    body = (
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-1 gap-2.5 text-sm">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-bad" />
          <div>
            <div className="font-medium text-ink">Couldn’t start {phase.model.name}</div>
            <div className="text-muted">{phase.error.message}</div>
          </div>
        </div>
        <Button variant="primary" onClick={() => onInstall(selected)}>
          <RotateCcw size={16} /> {selected.id === phase.model.id ? 'Try again' : `Use ${selected.name}`}
        </Button>
      </div>
    );
  } else {
    body = (
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="hidden text-sm text-muted sm:block">
          {isCached ? 'Already on this device. Starts in seconds.' : 'Use Wi-Fi. The download resumes if it gets interrupted.'}
        </div>
        <Button variant="primary" size="lg" disabled={disabled} onClick={() => onInstall(selected)} className="w-full sm:w-auto">
          {isCached ? `Start ${selected.name}` : `Download ${selected.name} · ${formatBytes(selected.sizeBytes)}`}
          <ArrowRight size={18} />
        </Button>
        {fitTooLarge && <p className="text-center text-xs text-warn sm:hidden">This model may be too large for this phone.</p>}
      </div>
    );
  }

  return (
    <div className="pb-safe fixed inset-x-0 bottom-0 z-20 border-t border-line bg-panel/90 backdrop-blur-xl">
      <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6" aria-live="polite">
        {body}
      </div>
    </div>
  );
}

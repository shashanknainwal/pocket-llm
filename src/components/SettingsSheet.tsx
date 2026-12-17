import { useId } from 'react';
import { DEFAULT_SYSTEM_PROMPT, type Settings } from '../lib/store';
import { formatBytes } from '../lib/format';
import { getModel } from '../lib/models';
import { Button, Sheet } from './ui';
import { SITE } from '../lib/site';
import type { ThemeApi, ThemePref } from '../lib/theme';

function Segmented<T extends number | string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-sunken p-1">
      {options.map((o) => (
        <button
          key={String(o.value)}
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={`h-9 rounded-lg text-sm font-medium transition-colors ${o.value === value ? 'bg-panel text-ink shadow-sm' : 'text-muted hover:text-ink'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Field({ label, hint, children, htmlFor }: { label: string; hint?: string; children: React.ReactNode; htmlFor?: string }) {
  return (
    <div className="py-4">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <label htmlFor={htmlFor} className="text-[15px] font-medium">
          {label}
        </label>
        {hint && <span className="text-xs text-faint">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

export function SettingsSheet({
  open,
  onClose,
  settings,
  onChange,
  cached,
  webgpu,
  onManageModels,
  onClearChats,
  chatCount,
  theme,
}: {
  open: boolean;
  onClose: () => void;
  settings: Settings;
  onChange: (s: Partial<Settings>) => void;
  cached: Record<string, number>;
  webgpu: boolean;
  onManageModels: () => void;
  onClearChats: () => void;
  chatCount: number;
  theme: ThemeApi;
}) {
  const promptId = useId();
  const tempId = useId();
  const used = Object.values(cached).reduce((a, b) => a + b, 0);
  const model = getModel(settings.modelId);
  return (
    <Sheet open={open} onClose={onClose} title="Settings">
      <section className="divide-y divide-line">
        <Field label="Appearance">
          <Segmented<ThemePref>
            label="Appearance"
            value={theme.pref}
            onChange={theme.setPref}
            options={[
              { value: 'system', label: 'System' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
          />
          <p className="mt-2 text-xs text-faint">System follows your phone’s light or dark setting.</p>
        </Field>

        <Field label="Model">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2.5">
            <div>
              <div className="font-medium">{model?.name ?? 'None'}</div>
              <div className="text-xs text-muted">
                {Object.keys(cached).length} on device · {formatBytes(used)} used
              </div>
            </div>
            <Button size="sm" onClick={onManageModels}>
              Manage
            </Button>
          </div>
        </Field>

        <Field label="Response length">
          <Segmented
            label="Response length"
            value={settings.maxTokens}
            onChange={(maxTokens) => onChange({ maxTokens })}
            options={[
              { value: 256, label: 'Short' },
              { value: 512, label: 'Medium' },
              { value: 1024, label: 'Long' },
            ]}
          />
        </Field>

        <Field label="Creativity" hint={settings.temperature.toFixed(1)} htmlFor={tempId}>
          <input
            id={tempId}
            type="range"
            min={0}
            max={1.2}
            step={0.1}
            value={settings.temperature}
            onChange={(e) => onChange({ temperature: Number(e.target.value) })}
            className="h-11 w-full accent-[var(--accent)]"
          />
          <div className="flex justify-between text-xs text-faint">
            <span>Precise</span>
            <span>Creative</span>
          </div>
        </Field>

        <Field label="Memory window" hint="Chat it remembers">
          <Segmented
            label="Memory window"
            value={settings.contextSize}
            onChange={(contextSize) => onChange({ contextSize })}
            options={[
              { value: 1024, label: '1K' },
              { value: 2048, label: '2K' },
              { value: 4096, label: '4K' },
            ]}
          />
          <p className="mt-2 text-xs text-faint">Larger windows use more RAM. Changing this reloads the model.</p>
        </Field>

        <Field label="Use GPU acceleration">
          <Segmented
            label="Use GPU acceleration"
            value={settings.preferGPU && webgpu ? 'on' : 'off'}
            onChange={(v) => onChange({ preferGPU: v === 'on' })}
            options={[
              { value: 'on', label: webgpu ? 'On' : 'Unavailable' },
              { value: 'off', label: 'CPU only' },
            ]}
          />
          <p className="mt-2 text-xs text-faint">
            {webgpu ? 'Turn off if answers look garbled on your phone.' : 'This browser has no WebGPU; the model runs on the CPU.'}
          </p>
        </Field>

        <Field label="Instructions" hint="System prompt" htmlFor={promptId}>
          <textarea
            id={promptId}
            rows={4}
            value={settings.systemPrompt}
            onChange={(e) => onChange({ systemPrompt: e.target.value })}
            className="w-full resize-y rounded-xl border border-line bg-bg px-3 py-2.5 text-[15px] leading-relaxed outline-none focus:border-accent"
          />
          {settings.systemPrompt !== DEFAULT_SYSTEM_PROMPT && (
            <button onClick={() => onChange({ systemPrompt: DEFAULT_SYSTEM_PROMPT })} className="mt-1 h-9 text-sm text-accent">
              Restore default
            </button>
          )}
        </Field>

        <Field label="Data">
          <Button variant="secondary" className="w-full text-bad" disabled={!chatCount} onClick={onClearChats}>
            Delete all chats ({chatCount})
          </Button>
          <p className="mt-2 text-xs text-faint">Chats and models are stored only in this browser. Clearing site data removes them.</p>
        </Field>

        <div className="flex items-center justify-between gap-3 pt-4 text-sm text-muted">
          <span>
            Built by{' '}
            <a href={SITE.authorUrl} className="font-medium text-ink hover:underline" rel="author">
              {SITE.author}
            </a>
          </span>
          <span className="flex gap-4">
            <a href={SITE.linkedin} className="hover:text-ink hover:underline" rel="me">
              LinkedIn
            </a>
            <a href={SITE.repo} className="hover:text-ink hover:underline">
              Source code
            </a>
          </span>
        </div>
      </section>
    </Sheet>
  );
}

import { Check, HardDrive, Trash2 } from 'lucide-react';
import { fitLabel, modelFit, type DeviceProfile, type Fit } from '../lib/device';
import { formatBytes } from '../lib/format';
import { MODELS, type ModelSpec } from '../lib/models';
import { Pill } from './ui';

const fitTone: Record<Fit, 'good' | 'accent' | 'warn' | 'bad'> = { great: 'good', ok: 'accent', tight: 'warn', no: 'bad' };

export function ModelList({
  device,
  selectedId,
  recommendedId,
  activeId,
  cached,
  onSelect,
  onDelete,
}: {
  device: DeviceProfile | null;
  selectedId: string;
  recommendedId?: string;
  activeId?: string | null;
  cached: Record<string, number>;
  onSelect: (m: ModelSpec) => void;
  onDelete?: (m: ModelSpec) => void;
}) {
  return (
    <div role="radiogroup" aria-label="Choose a model" className="overflow-hidden rounded-2xl border border-line bg-panel">
      {MODELS.map((m, i) => {
        const fit = device ? modelFit(m, device) : 'ok';
        const selected = m.id === selectedId;
        const isCached = m.id in cached;
        return (
          <div key={m.id} className={`relative flex items-stretch ${i ? 'border-t border-line' : ''} ${selected ? 'bg-accent-soft' : ''}`}>
            <button
              role="radio"
              aria-checked={selected}
              onClick={() => onSelect(m)}
              className="flex flex-1 items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-sunken/60 focus-visible:rounded-none"
            >
              <span
                className={`mt-1 grid size-5 shrink-0 place-items-center rounded-full border-2 transition-colors ${selected ? 'border-accent bg-accent' : 'border-line-strong'}`}
              >
                {selected && <Check size={12} strokeWidth={3.5} className="text-accent-ink" />}
              </span>
              <span className="flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-semibold tracking-tight">{m.name}</span>
                  {m.id === recommendedId && <Pill tone="accent">Recommended</Pill>}
                  {m.id === activeId && <Pill tone="good">In use</Pill>}
                </span>
                <span className="mt-0.5 block text-sm text-muted">{m.strengths}</span>
                <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-muted">
                  <span className="tabular">{m.maker} · {m.params}</span>
                  <span className="tabular inline-flex items-center gap-1">
                    {isCached ? (
                      <>
                        <HardDrive size={13} /> On device
                      </>
                    ) : (
                      <>{formatBytes(m.sizeBytes)} download</>
                    )}
                  </span>
                  <span className="tabular">~{m.ramGB} GB RAM</span>
                  <Pill tone={fitTone[fit]}>{fitLabel[fit]}</Pill>
                </span>
              </span>
            </button>
            {onDelete && isCached && (
              <button
                onClick={() => onDelete(m)}
                aria-label={`Delete ${m.name} from this device`}
                title="Delete from device"
                className="grid w-12 shrink-0 place-items-center text-faint transition-colors hover:text-bad"
              >
                <Trash2 size={18} />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

import { useEffect, useState } from 'react';
import type { LLM } from '../hooks/useLLM';
import { recommendModel } from '../lib/device';
import { formatBytes } from '../lib/format';
import { MODELS, getModel, type ModelSpec } from '../lib/models';
import { ModelList } from './ModelList';
import { Button, ConfirmDialog, ProgressBar, Sheet } from './ui';

export function ModelSheet({
  open,
  onClose,
  llm,
  activeId,
  onUse,
}: {
  open: boolean;
  onClose: () => void;
  llm: LLM;
  activeId: string | null;
  onUse: (m: ModelSpec) => void;
}) {
  const [selectedId, setSelectedId] = useState(activeId ?? MODELS[1].id);
  const [toDelete, setToDelete] = useState<ModelSpec | null>(null);
  useEffect(() => {
    if (open && activeId) setSelectedId(activeId);
  }, [open, activeId]);

  const selected = getModel(selectedId) ?? MODELS[1];
  const { phase, cached, device } = llm;
  const downloading = phase.name === 'downloading';
  const isActive = selected.id === activeId && phase.name === 'ready';

  let footer;
  if (downloading) {
    const pct = phase.total ? phase.loaded / phase.total : 0;
    footer = (
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <div className="mb-1.5 flex justify-between text-sm">
            <span className="font-medium">Downloading {phase.model.name}</span>
            <span className="tabular text-muted">
              {formatBytes(phase.loaded)} / {formatBytes(phase.total)}
            </span>
          </div>
          <ProgressBar value={pct} />
        </div>
        <Button onClick={llm.cancel}>Cancel</Button>
      </div>
    );
  } else {
    footer = (
      <Button variant="primary" size="lg" className="w-full" disabled={isActive || phase.name === 'loading'} onClick={() => onUse(selected)}>
        {isActive
          ? `${selected.name} is in use`
          : selected.id in cached
            ? `Switch to ${selected.name}`
            : `Download ${selected.name} · ${formatBytes(selected.sizeBytes)}`}
      </Button>
    );
  }

  return (
    <>
      <Sheet open={open && !toDelete} onClose={onClose} title="Models" wide footer={footer}>
        <p className="mb-4 text-sm text-muted">Downloaded models work offline. Delete ones you don’t use to free up storage.</p>
        <ModelList
          device={device}
          selectedId={selected.id}
          recommendedId={device ? recommendModel(MODELS, device).id : undefined}
          activeId={phase.name === 'ready' ? phase.model.id : null}
          cached={cached}
          onSelect={(m) => !downloading && setSelectedId(m.id)}
          onDelete={(m) => setToDelete(m)}
        />
      </Sheet>
      <ConfirmDialog
        open={!!toDelete}
        title={`Delete ${toDelete?.name}?`}
        body={`This frees ${formatBytes(cached[toDelete?.id ?? ''] ?? toDelete?.sizeBytes ?? 0)}. You can download it again later. Your chats are kept.`}
        confirmLabel="Delete model"
        onCancel={() => setToDelete(null)}
        onConfirm={async () => {
          const m = toDelete!;
          setToDelete(null);
          await llm.remove(m);
        }}
      />
    </>
  );
}

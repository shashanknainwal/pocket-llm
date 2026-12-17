import { useCallback, useEffect, useRef, useState } from 'react';
import { engine, EngineError, type Backend } from '../lib/engine';
import { detectDevice, type DeviceProfile } from '../lib/device';
import { MODELS, modelUrl, type ModelSpec } from '../lib/models';

export type Phase =
  | { name: 'idle' }
  | { name: 'downloading'; model: ModelSpec; loaded: number; total: number; bytesPerSec: number }
  | { name: 'loading'; model: ModelSpec }
  | { name: 'ready'; model: ModelSpec; backend: Backend }
  | { name: 'error'; model: ModelSpec; error: EngineError };

interface LoadOptions {
  contextSize: number;
  preferGPU: boolean;
}

/**
 * Owns the model lifecycle: device check → download → load → ready.
 * The chat layer only ever sees `phase` and calls `engine.generate`.
 */
export function useLLM() {
  const [device, setDevice] = useState<DeviceProfile | null>(null);
  const [phase, setPhase] = useState<Phase>({ name: 'idle' });
  const [cached, setCached] = useState<Record<string, number>>({});
  const [cacheLoaded, setCacheLoaded] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const speedRef = useRef<{ t: number; bytes: number; rate: number }>({ t: 0, bytes: 0, rate: 0 });

  const refreshCache = useCallback(async () => {
    const models = await engine.cachedModels();
    const map: Record<string, number> = {};
    for (const spec of MODELS) {
      const hit = models.find((m) => m.url === modelUrl(spec) && m.size > 0 && m.validate() === 'valid');
      if (hit) map[spec.id] = hit.size;
    }
    setCached(map);
    setCacheLoaded(true);
    return map;
  }, []);

  useEffect(() => {
    detectDevice().then(setDevice);
    refreshCache();
  }, [refreshCache]);

  const load = useCallback(async (model: ModelSpec, opts: LoadOptions) => {
    setPhase({ name: 'loading', model });
    try {
      await engine.load(model, opts);
      setPhase({ name: 'ready', model, backend: engine.backend ?? 'cpu' });
      return true;
    } catch (e) {
      setPhase({ name: 'error', model, error: e as EngineError });
      return false;
    }
  }, []);

  const install = useCallback(
    async (model: ModelSpec, opts: LoadOptions) => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      speedRef.current = { t: performance.now(), bytes: 0, rate: 0 };
      setPhase({ name: 'downloading', model, loaded: 0, total: model.sizeBytes, bytesPerSec: 0 });
      // Ask the browser not to evict a large download under storage pressure.
      navigator.storage?.persist?.().catch(() => {});
      try {
        await engine.download(
          model,
          ({ loaded, total }) => {
            const s = speedRef.current;
            const now = performance.now();
            const dt = (now - s.t) / 1000;
            if (dt >= 0.5) {
              const inst = (loaded - s.bytes) / dt;
              s.rate = s.rate ? s.rate * 0.7 + inst * 0.3 : inst;
              s.t = now;
              s.bytes = loaded;
            }
            setPhase({ name: 'downloading', model, loaded, total, bytesPerSec: s.rate });
          },
          ctrl.signal,
        );
      } catch (e) {
        const err = e as EngineError;
        if (err.kind === 'aborted') setPhase({ name: 'idle' });
        else setPhase({ name: 'error', model, error: err });
        refreshCache();
        return false;
      } finally {
        if (abortRef.current === ctrl) abortRef.current = null;
      }
      await refreshCache();
      return load(model, opts);
    },
    [load, refreshCache],
  );

  const cancel = useCallback(() => abortRef.current?.abort(), []);

  const remove = useCallback(
    async (model: ModelSpec) => {
      await engine.remove(model);
      setPhase((p) => (p.name !== 'idle' && p.model.id === model.id ? { name: 'idle' } : p));
      await refreshCache();
    },
    [refreshCache],
  );

  const reset = useCallback(() => setPhase({ name: 'idle' }), []);

  return { device, phase, cached, cacheLoaded, install, load, cancel, remove, reset, refreshCache };
}

export type LLM = ReturnType<typeof useLLM>;

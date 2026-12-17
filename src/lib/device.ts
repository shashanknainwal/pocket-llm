import type { ModelSpec } from './models';

export type Platform = 'ios' | 'android' | 'desktop';

export interface DeviceProfile {
  platform: Platform;
  /** Reported RAM in GB (Chromium only, capped at 8 by the browser). null when unknown. */
  memoryGB: number | null;
  cores: number;
  webgpu: boolean;
  wasm: boolean;
  /** True when SharedArrayBuffer is usable, i.e. multi-threaded CPU inference. */
  threads: boolean;
  storageFreeBytes: number | null;
  storagePersisted: boolean;
}

export type Fit = 'great' | 'ok' | 'tight' | 'no';

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/.test(ua)) return 'android';
  return 'desktop';
}

export async function detectWebGPU(): Promise<boolean> {
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
  if (!gpu) return false;
  try {
    return !!(await gpu.requestAdapter());
  } catch {
    return false;
  }
}

export async function detectDevice(): Promise<DeviceProfile> {
  const nav = navigator as Navigator & { deviceMemory?: number };
  let storageFreeBytes: number | null = null;
  let storagePersisted = false;
  try {
    const est = await navigator.storage?.estimate();
    if (est?.quota != null) storageFreeBytes = Math.max(0, est.quota - (est.usage ?? 0));
    storagePersisted = (await navigator.storage?.persisted?.()) ?? false;
  } catch {
    /* storage API unavailable */
  }
  return {
    platform: detectPlatform(),
    memoryGB: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null,
    cores: navigator.hardwareConcurrency || 4,
    webgpu: await detectWebGPU(),
    wasm: typeof WebAssembly === 'object',
    threads: typeof SharedArrayBuffer !== 'undefined' && self.crossOriginIsolated === true,
    storageFreeBytes,
    storagePersisted,
  };
}

/**
 * RAM we assume when the browser won't say. iPhones never report memory;
 * a Safari tab is typically killed around 1.5–2 GB, so treat iOS like a 4 GB device.
 */
export function effectiveMemoryGB(d: DeviceProfile): number {
  if (d.memoryGB != null) return d.memoryGB >= 8 ? 8 : d.memoryGB;
  return d.platform === 'desktop' ? 8 : 4;
}

export function modelFit(m: ModelSpec, d: DeviceProfile): Fit {
  if (d.storageFreeBytes != null && d.storageFreeBytes < m.sizeBytes * 1.1) return 'no';
  const mem = effectiveMemoryGB(d);
  if (mem >= m.minDeviceGB + 2) return 'great';
  if (mem >= m.minDeviceGB) return 'ok';
  if (mem >= m.minDeviceGB - 1) return 'tight';
  return 'no';
}

/** Pick the strongest model that fits comfortably, preferring speed on CPU-only devices. */
export function recommendModel(models: ModelSpec[], d: DeviceProfile): ModelSpec {
  const ranked = models.filter((m) => m.id !== 'gemma3-1b');
  const fits = ranked.filter((m) => {
    const f = modelFit(m, d);
    return f === 'great' || f === 'ok';
  });
  if (!fits.length) return ranked[0];
  // Without a GPU, larger models get slow: cap CPU-only devices at ~1B.
  const pool = d.webgpu ? fits : fits.filter((m) => m.ramGB <= 1.2);
  const best = (pool.length ? pool : fits).at(-1)!;
  // A 3B model is only a default on desktops; phones get it as an opt-in.
  if (best.tier === 'large' && d.platform !== 'desktop') return fits.at(-2) ?? best;
  return best;
}

export const fitLabel: Record<Fit, string> = {
  great: 'Runs well',
  ok: 'Should run',
  tight: 'May be slow',
  no: 'Too large',
};

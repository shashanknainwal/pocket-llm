/**
 * LocalEngine — the only module that talks to the inference runtime.
 *
 * Responsibilities:
 *  - Download a GGUF model once and keep it in the browser's private storage (OPFS).
 *  - Load it into memory, on the GPU (WebGPU) when available, otherwise on the CPU (WASM SIMD).
 *  - Stream chat completions token by token, with cancellation and speed stats.
 *
 * Everything runs inside a Web Worker owned by wllama, so the UI never freezes.
 * No prompt or response ever leaves the device.
 */
import { Wllama, WllamaAbortError, type Model } from '@wllama/wllama';
import wasmUrl from '@wllama/wllama/esm/wasm/wllama.wasm?url';
import compatWasmUrl from '@wllama/wllama-compat/wasm/wllama.wasm?url';
import { modelUrl, type ModelSpec } from './models';
import { detectWebGPU } from './device';

export type Backend = 'gpu' | 'cpu';

export interface ChatTurn {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface GenerationStats {
  promptTokens: number;
  outputTokens: number;
  tokensPerSecond: number;
  firstTokenMs: number;
  totalMs: number;
  stoppedEarly: boolean;
}

export interface DownloadProgress {
  loaded: number;
  total: number;
}

export interface GenerateOptions {
  temperature: number;
  maxTokens: number;
  signal?: AbortSignal;
  onToken: (fullText: string) => void;
}

export class EngineError extends Error {
  constructor(
    message: string,
    public kind: 'network' | 'memory' | 'storage' | 'unsupported' | 'aborted' | 'unknown',
  ) {
    super(message);
  }
}

function classify(err: unknown): EngineError {
  if (err instanceof EngineError) return err;
  if (err instanceof WllamaAbortError || (err as Error)?.name === 'AbortError')
    return new EngineError('Cancelled', 'aborted');
  const msg = String((err as Error)?.message ?? err);
  if (/fetch|network|Failed to fetch|NetworkError|ERR_|status (4|5)\d\d/i.test(msg))
    return new EngineError('Could not download the model. Check your connection and try again.', 'network');
  if (/memory|OOM|allocate|out of bounds|RangeError/i.test(msg))
    return new EngineError(
      'Your phone ran out of memory loading this model. Close other apps or pick a smaller model.',
      'memory',
    );
  if (/quota|storage|OPFS|NoModificationAllowed/i.test(msg))
    return new EngineError('Not enough free storage to save this model.', 'storage');
  return new EngineError(msg || 'Something went wrong while running the model.', 'unknown');
}

class LocalEngine {
  private wllama: Wllama;
  private queue: Promise<unknown> = Promise.resolve();
  loadedId: string | null = null;
  backend: Backend | null = null;
  contextSize = 0;

  constructor() {
    this.wllama = this.create();
  }

  private create() {
    const w = new Wllama(
      { default: wasmUrl },
      {
        allowOffline: true,
        suppressNativeLog: true,
        parallelDownloads: 2,
        logger: { debug: () => {}, log: () => {}, warn: console.warn, error: console.error },
      },
    );
    // Safari (all iPhones) needs the compat build. Serve it from our own origin
    // instead of a CDN so the app keeps working offline.
    w.setCompat({ wasm: compatWasmUrl });
    return w;
  }

  /** Serialize engine operations: one load or generation at a time. */
  private run<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.queue.then(fn, fn);
    this.queue = next.catch(() => {});
    return next;
  }

  /** navigator.gpu can exist with no usable adapter, so ask for one rather than trusting the API's presence. */
  private gpuCheck: Promise<boolean> | null = null;
  supportsWebGPU() {
    return (this.gpuCheck ??= detectWebGPU().then((ok) => ok && this.wllama.isSupportWebGPU()));
  }

  async cachedModels(): Promise<Model[]> {
    try {
      return await this.wllama.modelManager.getModels();
    } catch {
      return [];
    }
  }

  async isCached(spec: ModelSpec): Promise<boolean> {
    const url = modelUrl(spec);
    return (await this.cachedModels()).some((m) => m.url === url && m.size > 0);
  }

  async remove(spec: ModelSpec): Promise<void> {
    if (this.loadedId === spec.id) await this.unload();
    const url = modelUrl(spec);
    for (const m of await this.cachedModels()) if (m.url === url) await m.remove();
  }

  async download(spec: ModelSpec, onProgress: (p: DownloadProgress) => void, signal?: AbortSignal) {
    try {
      const url = modelUrl(spec);
      const existing = (await this.cachedModels()).find((m) => m.url === url);
      if (existing && existing.validate() === 'valid') return;
      await this.wllama.modelManager.downloadModel(url, {
        progressCallback: ({ loaded, total }) => onProgress({ loaded, total: total || spec.sizeBytes }),
        signal,
      });
    } catch (e) {
      throw classify(signal?.aborted ? new WllamaAbortError() : e);
    }
  }

  load(spec: ModelSpec, opts: { contextSize: number; preferGPU: boolean }) {
    return this.run(async () => {
      if (this.loadedId === spec.id && this.contextSize === opts.contextSize) return;
      await this.unloadNow();
      const url = modelUrl(spec);
      const model = (await this.cachedModels()).find((m) => m.url === url);
      if (!model) throw new EngineError('Model is not downloaded yet.', 'storage');
      const useGPU = opts.preferGPU && (await this.supportsWebGPU());
      try {
        await this.wllama.loadModel(model, {
          n_ctx: opts.contextSize,
          n_batch: 512,
          n_gpu_layers: useGPU ? 999 : 0,
        });
      } catch (e) {
        // A failed load can leave the worker dead; start fresh next time.
        await this.reset();
        throw classify(e);
      }
      this.loadedId = spec.id;
      this.backend = useGPU ? 'gpu' : 'cpu';
      this.contextSize = opts.contextSize;
    });
  }

  generate(messages: ChatTurn[], opts: GenerateOptions): Promise<{ text: string; stats: GenerationStats }> {
    return this.run(async () => {
      if (!this.wllama.isModelLoaded()) throw new EngineError('No model is loaded.', 'unknown');
      const start = performance.now();
      let firstToken = 0;
      let text = '';
      let stats: GenerationStats = {
        promptTokens: 0,
        outputTokens: 0,
        tokensPerSecond: 0,
        firstTokenMs: 0,
        totalMs: 0,
        stoppedEarly: false,
      };
      try {
        await this.wllama.createChatCompletion({
          messages,
          temperature: opts.temperature,
          top_p: 0.9,
          max_tokens: opts.maxTokens,
          abortSignal: opts.signal,
          stream: true,
          onData: (chunk) => {
            const delta = chunk.choices[0]?.delta?.content;
            if (delta) {
              if (!firstToken) firstToken = performance.now();
              text += delta;
              opts.onToken(text);
            }
            if (chunk.timings) {
              stats.promptTokens = chunk.timings.prompt_n + chunk.timings.cache_n;
              stats.outputTokens = chunk.timings.predicted_n;
              stats.tokensPerSecond = chunk.timings.predicted_per_second;
            }
            if (chunk.usage) {
              stats.promptTokens = chunk.usage.prompt_tokens;
              stats.outputTokens = chunk.usage.completion_tokens;
            }
          },
        });
      } catch (e) {
        const err = classify(e);
        if (err.kind !== 'aborted') throw err;
        stats.stoppedEarly = true;
      }
      const end = performance.now();
      stats.totalMs = end - start;
      stats.firstTokenMs = firstToken ? firstToken - start : 0;
      if (!stats.outputTokens) stats.outputTokens = Math.max(1, Math.round(text.length / 4));
      if (!stats.tokensPerSecond && firstToken)
        stats.tokensPerSecond = stats.outputTokens / Math.max(0.001, (end - firstToken) / 1000);
      return { text, stats };
    });
  }

  unload() {
    return this.run(() => this.unloadNow());
  }

  /** wllama instances are single-use after exit(): tear down and create a fresh one. */
  private async unloadNow() {
    if (this.loadedId === null && !this.wllama.isModelLoaded()) return;
    await this.reset();
  }

  private async reset() {
    await this.wllama.exit().catch(() => {});
    this.wllama = this.create();
    this.loadedId = null;
    this.backend = null;
  }
}

export const engine = new LocalEngine();

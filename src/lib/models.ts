export type ModelTier = 'tiny' | 'small' | 'medium' | 'large';

export interface ModelSpec {
  id: string;
  name: string;
  maker: string;
  params: string;
  /** Hugging Face repo + GGUF file. Downloaded once, then cached on the device. */
  repo: string;
  file: string;
  quant: string;
  /** Approximate download size in bytes. */
  sizeBytes: number;
  /** Approximate RAM the model needs while running (weights + 2k context), in GB. */
  ramGB: number;
  /** Minimum device RAM in GB we consider safe, leaving room for the OS. */
  minDeviceGB: number;
  tier: ModelTier;
  strengths: string;
  license: string;
}

const MB = 1024 * 1024;

/**
 * Curated catalog: small, instruction-tuned, permissively licensed models
 * that fit inside a mobile browser tab. Sizes are for the listed quantization.
 */
export const MODELS: ModelSpec[] = [
  {
    id: 'smollm2-360m',
    name: 'SmolLM2 360M',
    maker: 'Hugging Face',
    params: '0.36B',
    repo: 'HuggingFaceTB/SmolLM2-360M-Instruct-GGUF',
    file: 'smollm2-360m-instruct-q8_0.gguf',
    quant: 'Q8_0',
    sizeBytes: 386 * MB,
    ramGB: 0.6,
    minDeviceGB: 2,
    tier: 'tiny',
    strengths: 'Runs on almost anything. Short answers and simple rewrites.',
    license: 'Apache 2.0',
  },
  {
    id: 'qwen2.5-0.5b',
    name: 'Qwen2.5 0.5B',
    maker: 'Alibaba',
    params: '0.5B',
    repo: 'Qwen/Qwen2.5-0.5B-Instruct-GGUF',
    file: 'qwen2.5-0.5b-instruct-q4_k_m.gguf',
    quant: 'Q4_K_M',
    sizeBytes: 398 * MB,
    ramGB: 0.7,
    minDeviceGB: 3,
    tier: 'small',
    strengths: 'Fast on older phones. Good for quick questions and summaries.',
    license: 'Apache 2.0',
  },
  {
    id: 'llama3.2-1b',
    name: 'Llama 3.2 1B',
    maker: 'Meta',
    params: '1.2B',
    repo: 'bartowski/Llama-3.2-1B-Instruct-GGUF',
    file: 'Llama-3.2-1B-Instruct-Q4_K_M.gguf',
    quant: 'Q4_K_M',
    sizeBytes: 808 * MB,
    ramGB: 1.2,
    minDeviceGB: 4,
    tier: 'medium',
    strengths: 'Best all-rounder for most phones. Solid chat and writing help.',
    license: 'Llama 3.2 Community',
  },
  {
    id: 'gemma3-1b',
    name: 'Gemma 3 1B',
    maker: 'Google',
    params: '1B',
    repo: 'ggml-org/gemma-3-1b-it-GGUF',
    file: 'gemma-3-1b-it-Q4_K_M.gguf',
    quant: 'Q4_K_M',
    sizeBytes: 806 * MB,
    ramGB: 1.2,
    minDeviceGB: 4,
    tier: 'medium',
    strengths: 'Friendly tone, strong at explanations and everyday tasks.',
    license: 'Gemma Terms',
  },
  {
    id: 'qwen2.5-1.5b',
    name: 'Qwen2.5 1.5B',
    maker: 'Alibaba',
    params: '1.5B',
    repo: 'Qwen/Qwen2.5-1.5B-Instruct-GGUF',
    file: 'qwen2.5-1.5b-instruct-q4_k_m.gguf',
    quant: 'Q4_K_M',
    sizeBytes: 1117 * MB,
    ramGB: 1.6,
    minDeviceGB: 6,
    tier: 'medium',
    strengths: 'Noticeably smarter. Better at reasoning, maths and code.',
    license: 'Apache 2.0',
  },
  {
    id: 'llama3.2-3b',
    name: 'Llama 3.2 3B',
    maker: 'Meta',
    params: '3.2B',
    repo: 'bartowski/Llama-3.2-3B-Instruct-GGUF',
    file: 'Llama-3.2-3B-Instruct-Q4_K_M.gguf',
    quant: 'Q4_K_M',
    sizeBytes: 2019 * MB,
    ramGB: 2.6,
    minDeviceGB: 8,
    tier: 'large',
    strengths: 'Highest quality here. Needs a flagship phone with 8 GB+ RAM.',
    license: 'Llama 3.2 Community',
  },
];

export const modelUrl = (m: Pick<ModelSpec, 'repo' | 'file'>) =>
  `https://huggingface.co/${m.repo}/resolve/main/${m.file}`;

export const getModel = (id: string | null | undefined) => MODELS.find((m) => m.id === id);

# Pocket LLM

A private AI assistant that runs **entirely on your phone**, in the browser. There's no server and no account, and after the first download it works offline.

It runs small open-weight language models (Llama 3.2, Qwen2.5, Gemma 3, SmolLM2) with [wllama](https://github.com/ngxson/wllama), which is llama.cpp compiled to WebAssembly:

- **GPU**: if the phone's browser supports WebGPU, the model runs on the GPU.
- **CPU**: otherwise it falls back to the CPU, multi-threaded when the browser allows it.
- **iPhone**: Safari gets a compatibility build automatically. It's served from this app, not a CDN, so it works offline too.

## How it works

```
Phone browser ─────────────────────────────────────────────────────────────
  React UI ──prompt──▶ LocalEngine (src/lib/engine.ts)
     ▲                    │  wllama Web Worker (llama.cpp → WASM)
     │                    │    ├─ WebGPU backend  (if available)
     └── streamed tokens ─┘    └─ CPU / WASM SIMD (fallback)
                               ▲
              GGUF model file in OPFS (private browser storage)
                               ▲ first run only
                         huggingface.co
```

| Layer | File | Responsibility |
|---|---|---|
| Model catalog | `src/lib/models.ts` | Curated models with download size and RAM needs |
| Device check | `src/lib/device.ts` | Detects WebGPU, RAM, storage and threads; recommends a model |
| Engine | `src/lib/engine.ts` | Download, cache, load, stream, cancel. The only module that touches the runtime |
| Lifecycle | `src/hooks/useLLM.ts` | Idle → downloading → loading → ready / error state machine |
| Chats | `src/hooks/useChats.ts` | Conversations, streaming, fitting history to the context window, local persistence |
| Offline + threads | `public/sw.js` | Caches the app shell and adds the isolation headers multi-threading needs |

## Run locally

```bash
npm install
npm run dev
```

To test on a phone on the same Wi-Fi, open the "Network" URL Vite prints. WebGPU and offline mode need **HTTPS** on a real phone, so use a deployed build (below) for the full experience.

## Deploy (free)

**GitHub Pages:** push to `main`. `.github/workflows/deploy.yml` builds the app and publishes it to the `gh-pages` branch, which Pages serves. If the site does not appear, set *Settings → Pages → Source* to *Deploy from a branch*, then pick `gh-pages`, folder `/ (root)`.

**Netlify / Cloudflare Pages:** set the build command to `npm run build` and the output folder to `dist`. `public/_headers` sets the isolation headers.

Then open the URL on your phone and choose **Add to Home Screen** to install it like an app.

## Phone compatibility

| Phone | Engine path | Suggested model |
|---|---|---|
| iPhone (iOS 26+, Safari) | WebGPU, otherwise CPU (compat build) | Llama 3.2 1B |
| Older iPhone / iOS | CPU | Qwen2.5 0.5B |
| Android, Chrome 121+, 6 GB+ RAM | WebGPU | Qwen2.5 1.5B |
| Android, 3–4 GB RAM | CPU, multi-threaded | Qwen2.5 0.5B or SmolLM2 |
| Under 3 GB RAM | Not recommended | — |

The app checks the device and pre-selects the best fit automatically.

## Limitations

- These are small models. They're good for drafting, summarising and Q&A, but they make factual mistakes.
- The first download is 0.4–2 GB per model. It resumes if interrupted.
- iOS may evict site storage if the app goes unused for weeks, so installing to the Home Screen is recommended.

## Search and sharing (SEO)

- **Head tags:** a search-friendly title and description, a canonical URL, and Open Graph/Twitter tags with a 1200×630 preview image (`public/og-image.png`).
- **Structured data:** JSON-LD (`WebSite`, `WebApplication` and `Person`) tells Google what the app is and who built it.
- **Crawlable content:** `index.html` contains real text before JavaScript runs, and the setup screen has an FAQ written around what people search for.
- **Sitemap:** `public/sitemap.xml`. Submit it in Google Search Console.

## Author

Built by **Shashank Nainwal**: [LinkedIn](https://www.linkedin.com/in/shashanknainwal/) · [GitHub](https://github.com/shashanknainwal)

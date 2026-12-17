export const SITE = {
  name: 'Pocket LLM',
  url: 'https://shashanknainwal.github.io/pocket-llm/',
  repo: 'https://github.com/shashanknainwal/pocket-llm',
  author: 'Shashank Nainwal',
  authorUrl: 'https://www.linkedin.com/in/shashanknainwal/',
  github: 'https://github.com/shashanknainwal',
  linkedin: 'https://www.linkedin.com/in/shashanknainwal/',
};

/** Plain-language answers to the questions people actually search for; shown on the setup screen. */
export const FAQ = [
  {
    q: 'Can I run an AI model offline on my phone?',
    a: 'Yes. Pocket LLM downloads an open-source language model once, saves it in your browser’s private storage, and then runs it entirely on your phone. After that it works in airplane mode.',
  },
  {
    q: 'Is it private?',
    a: 'Your messages never leave your device. There is no server, no account and no tracking: the model runs inside your browser, and chats are saved only on your phone.',
  },
  {
    q: 'Which phones does it work on?',
    a: 'Most iPhones and Android phones from the last 4–5 years with at least 3–4 GB of RAM. Phones with WebGPU use the GPU for faster answers; others fall back to the CPU. The app checks your device and recommends a model that fits.',
  },
  {
    q: 'Which AI models can I use?',
    a: 'Small open-weight models built for phones: Llama 3.2 (1B and 3B), Qwen2.5 (0.5B and 1.5B), Gemma 3 1B and SmolLM2 360M. Downloads range from about 400 MB to 2 GB.',
  },
  {
    q: 'Is Pocket LLM free?',
    a: 'Yes. It is free and open source. Because it runs on your own phone, there are no API costs or usage limits.',
  },
  {
    q: 'Do I need to install an app?',
    a: 'No app store needed. Open the website in Safari or Chrome, and use “Add to Home Screen” to launch it like a normal app.',
  },
];

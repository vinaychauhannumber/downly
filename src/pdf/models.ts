import { ensure, type Input } from './options';
type Monitor = {
  addEventListener: (
    event: 'downloadprogress',
    listener: (event: { loaded: number }) => void,
  ) => void;
};
type LocalModel = {
  destroy: () => void;
  translate: (text: string, options?: object) => Promise<string>;
  summarize: (text: string, options?: object) => Promise<string>;
};
type API = {
  availability: (options: object) => Promise<string>;
  create: (options: object) => Promise<LocalModel>;
};
// Requests are sequential, so only one inference is in flight per document.
async function loadWorker(
  model: string,
  { signal, progress, options }: Input,
): Promise<LocalModel> {
  signal.throwIfAborted();
  const worker = new Worker('/pdfjs/ml/worker.mjs', { type: 'module' });
  function destroy() {
    signal.removeEventListener('abort', abort);
    worker.terminate();
  }
  let fail: (reason: unknown) => void = () => {};
  function abort() {
    destroy();
    fail(signal.reason);
  }
  signal.addEventListener('abort', abort, { once: true });
  function request(message: object) {
    signal.throwIfAborted();
    return new Promise<string>((resolve, reject) => {
      fail = reject;
      worker.onerror = () =>
        reject(
          Error(
            'Language worker failed. Check your connection and available memory.',
          ),
        );
      worker.onmessage = ({ data }) => {
        if (data.progress) progress(data.progress);
        else if (data.error) reject(Error(data.error));
        else resolve(data.value);
      };
      worker.postMessage(message);
    });
  }
  try {
    progress('Loading on-device model…');
    await request({ model });
  } catch (error) {
    destroy();
    throw error;
  }
  const cache = new Map<string, string>();
  return {
    destroy,
    translate: async (text) => {
      const parts = [];
      for (const sentence of text.split(/(?<=[.!?।])\s+/u)) {
        for (const chunk of sentence.match(/.{1,300}(?:\s|$)|.{1,300}/gu) ||
          []) {
          const key = chunk.replaceAll('\0', '').trim();
          if (!key) continue;
          if (!/\p{L}/u.test(key)) {
            parts.push(key);
            continue;
          }
          if (!cache.has(key)) cache.set(key, await request({ text: key }));
          parts.push(cache.get(key)!);
        }
      }
      return parts.join(' ');
    },
    summarize: (text) =>
      request({
        text,
        count:
          options.summary === 'Detailed summary'
            ? 5
            : options.summary === 'Key points'
              ? 3
              : 2,
        limit: options.summary === 'Detailed summary' ? 144 : 64,
      }),
  };
}
export async function localModel(input: Input) {
  const { slug, options: o, signal, progress } = input;
  const translation = slug === 'translate-pdf';
  if (translation) {
    ensure(o.source !== o.target, 'Choose two different languages.');
    const pair = o.source + '-' + o.target;
    if (['en-hi', 'hi-en', 'en-es', 'en-fr'].includes(pair))
      return loadWorker('opus-mt-' + pair, input);
  } else {
    return loadWorker(
      o.source === 'hi' || o.summary !== 'Detailed summary'
        ? 'paraphrase-multilingual-MiniLM-L12-v2'
        : 'flan-t5-small',
      input,
    );
  }
  const name = 'Translator';
  const api = (window as unknown as Record<string, API>)[name];
  const message =
    'This language pair requires a browser translation pack. Try English to Hindi, Spanish or French, or Hindi to English.';
  ensure(api, message);
  const settings = { sourceLanguage: o.source, targetLanguage: o.target };
  progress('Checking local language model…');
  const state = await api.availability(settings);
  signal.throwIfAborted();
  ensure(state !== 'unavailable', message);
  progress('Preparing ' + name + ' · the browser may download model files…');
  const timeout = AbortSignal.timeout(60000);
  const modelSignal = AbortSignal.any([timeout, signal]);
  const model = await api
    .create({
      ...settings,
      signal: modelSignal,
      monitor: (m: Monitor) =>
        m.addEventListener('downloadprogress', (e) =>
          progress('Language pack · ' + Math.round(e.loaded * 100) + '%'),
        ),
    })
    .catch(() => {
      throw Error(message);
    });
  if (signal.aborted) {
    model.destroy();
    signal.throwIfAborted();
  }
  return model;
}
export async function summarizeWithModel(texts: string[], input: Input) {
  const model = await localModel(input);
  try {
    const parts: string[] = [];
    for (const [i, text] of texts.entries()) {
      if (!text.trim()) continue;
      input.progress('Summarizing page ' + (i + 1) + ' of ' + texts.length);
      const bullets = input.options.summary === 'Key points';
      const generative =
        input.options.summary === 'Detailed summary' &&
        input.options.source === 'en';
      const chunks: string[] = [];
      for (const sentence of text.trim().split(/(?<=[.!?।])\s+|\n/u)) {
        for (const piece of sentence.match(/.{1,960}(?:\s|$)|.{1,960}/gu) ||
          []) {
          if (!piece.trim()) continue;
          if (!chunks.length || chunks.at(-1)!.length + piece.length >= 960)
            chunks.push(piece.trim());
          else chunks[chunks.length - 1] += '\n' + piece.trim();
        }
      }
      for (const chunk of chunks) {
        input.signal.throwIfAborted();
        const part = await model.summarize(chunk, { signal: input.signal });
        const reference = ' [p. ' + (i + 1) + ']';
        if (generative) {
          // Keep the source lead alongside generated prose for context and verification.
          const lead = chunk.split('\n').find((s) => s.length >= 20);
          parts.push(
            'AI summary · ' +
              part +
              reference +
              (lead && !part.includes(lead)
                ? '\nSource · ' + lead + reference
                : ''),
          );
        } else {
          parts.push(
            part
              .split('\n')
              .map((line) => (bullets ? '• ' : '') + line + reference)
              .join('\n'),
          );
        }
      }
    }
    return parts.join('\n\n');
  } finally {
    model.destroy();
  }
}

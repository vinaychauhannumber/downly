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
export async function localModel({
  slug,
  options: o,
  signal,
  progress,
}: Input) {
  const translation = slug === 'translate-pdf';
  const name = translation ? 'Translator' : 'Summarizer';
  const api = (window as unknown as Record<string, API>)[name];
  const message =
    'The on-device ' +
    name +
    ' model is unavailable. Check your desktop browser, language selection, available storage and language pack settings.';
  ensure(api, message);
  const settings = translation
    ? { sourceLanguage: o.source, targetLanguage: o.target }
    : {
        type: o.summary === 'Key points' ? 'key-points' : 'tldr',
        length: o.summary === 'Detailed summary' ? 'long' : 'short',
        format: 'plain-text',
        expectedInputLanguages: [o.source],
        outputLanguage: o.source,
      };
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
      for (let n = 0; n < text.length; n += 3200) {
        input.signal.throwIfAborted();
        const part = await model.summarize(text.slice(n, n + 3200), {
          signal: input.signal,
        });
        parts.push(part + ' [p. ' + (i + 1) + ']');
      }
    }
    return parts.join('\n\n');
  } finally {
    model.destroy();
  }
}

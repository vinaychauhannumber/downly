import { env, pipeline } from './transformers.min.js';

env.allowLocalModels = false;
env.backends.onnx.wasm.wasmPaths = new URL('./', self.location.href).href;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.proxy = false;

const revisions = {
  'opus-mt-en-hi': '7aad72006a1588a9c3485ed6203aed99eebbc872',
  'opus-mt-hi-en': '99853100ed9d932987a6816e8cf7b1b6742a6116',
  'opus-mt-en-es': '4b002a4c7edd54a7ced58877258b87f7efd3f892',
  'opus-mt-en-fr': '28726206f80896b90035bd99cccd5cc1e151f916',
  'paraphrase-multilingual-MiniLM-L12-v2':
    '2c4055b12046f11709e9df2c122e59ffbdc2f900',
  'flan-t5-small': '311454e83bc784267fd7eef5940ee854144abbec',
};
let generator;
let summary;
let extractive;
// Select sentences nearest the passage centroid, keeping source order.
async function selectPassages(text, count) {
  const sentences = [
    ...new Set(
      text
        .split(/(?<=[.!?।])\s+|\n/u)
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ];
  const vectors = [];
  for (let i = 0; i < sentences.length; i += 8) {
    const batch = await generator(sentences.slice(i, i + 8), {
      pooling: 'mean',
      normalize: true,
    });
    vectors.push(...batch.tolist());
  }
  const centroid = new Float32Array(vectors[0].length);
  for (const v of vectors)
    v.forEach((n, i) => {
      centroid[i] += n;
    });
  const ranked = vectors.map((v, i) => ({
    i,
    score: v.reduce((sum, n, j) => sum + n * centroid[j], 0),
  }));
  return ranked
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .sort((a, b) => a.i - b.i)
    .map(({ i }) => sentences[i])
    .join('\n');
}
self.onmessage = async ({ data }) => {
  try {
    if (data.model) {
      if (!Object.hasOwn(revisions, data.model))
        throw Error('Unknown language model');
      summary = data.model === 'flan-t5-small';
      extractive = data.model.startsWith('paraphrase-');
      generator = await pipeline(
        extractive
          ? 'feature-extraction'
          : summary
            ? 'text2text-generation'
            : 'translation',
        'Xenova/' + data.model,
        {
          revision: revisions[data.model],
          device: 'wasm',
          dtype: 'q8',
          progress_callback: ({ status, file, progress }) => {
            if (status === 'progress' && Number.isFinite(progress))
              self.postMessage({
                progress:
                  'Loading ' +
                  file.split('/').pop() +
                  ' · ' +
                  Math.round(progress) +
                  '%',
              });
          },
        },
      );
      self.postMessage({ value: 'ready' });
      return;
    }
    if (extractive) {
      self.postMessage({ value: await selectPassages(data.text, data.count) });
      return;
    }
    const [result] = await generator(
      summary ? 'Summarize the following text: ' + data.text : data.text,
      {
        max_new_tokens: summary ? data.limit : 384,
        num_beams: summary ? 2 : 4,
        no_repeat_ngram_size: summary ? 3 : 0,
      },
    );
    const value = (
      summary ? result.generated_text : result.translation_text
    )?.trim();
    if (!value) throw Error('Empty result');
    self.postMessage({ value });
  } catch (error) {
    if (data.model)
      console.warn('Language model initialization failed', error.message);
    self.postMessage({
      error: data.model
        ? 'Model download or startup failed. Check your connection, available memory and WebAssembly support.'
        : 'The local model could not process this text. Try a shorter document.',
    });
  }
};

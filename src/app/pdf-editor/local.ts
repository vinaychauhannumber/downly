import type { Item, Page, Source } from './model';
import { uid } from './model';
export function processPDF(
  body: object,
  signal: AbortSignal,
  progress: (s: string) => void,
) {
  return new Promise<Response>((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker('/pdfjs/editor.js', { type: 'module' });
    const stop = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      worker.terminate();
    };
    const cancel = () => {
      stop();
      reject(new Error('Cancelled'));
    };
    const timer = setTimeout(() => {
      stop();
      reject(
        new Error('Processing exceeded the local limit. Try a smaller PDF.'),
      );
    }, 120000);
    signal.addEventListener('abort', cancel, { once: true });
    worker.onerror = () => {
      stop();
      reject(new Error('PDF engine failed to load. Refresh and try again.'));
    };
    worker.onmessage = ({ data }) => {
      if (data.message) {
        progress(data.message);
        return;
      }
      stop();
      if (data.error) reject(new Error(data.error));
      else
        resolve(
          data.info
            ? Response.json(data.info)
            : new Response(data.result, {
                headers: { 'Content-Type': 'application/pdf' },
              }),
        );
    };
    worker.postMessage(body);
  });
}

export async function recognize(
  source: Source,
  page: Page,
  language: string,
  signal: AbortSignal,
  progress: (s: string) => void,
) {
  const { createWorker, OEM, PSM } = await import('tesseract.js');
  signal.throwIfAborted();
  const root = location.origin + '/pdfjs/ocr';
  const worker = await createWorker(language, OEM.LSTM_ONLY, {
    workerPath: root + '/worker.min.js',
    corePath: root,
    langPath: root,
    workerBlobURL: false,
    logger: (m) =>
      progress(m.status + ' ' + Math.round(m.progress * 100) + '%'),
  });
  const canvas = document.createElement('canvas');
  const cancel = () => {
    void worker.terminate();
  };
  signal.addEventListener('abort', cancel, { once: true });
  try {
    signal.throwIfAborted();
    const pg = await source.doc.getPage(page.n + 1);
    const scale = Math.min(3, 3000 / Math.max(page.w, page.h));
    const viewport = pg.getViewport({ scale, rotation: 0 });
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    await pg.render({ canvas, viewport }).promise;
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
    const task = worker.recognize(canvas, {}, { blocks: true, text: true });
    const result = await Promise.race([
      task,
      new Promise<never>((_, reject) =>
        signal.addEventListener('abort', () => reject(new Error('Cancelled')), {
          once: true,
        }),
      ),
    ]);
    const items: Item[] = [];
    for (const block of result.data.blocks || [])
      for (const para of block.paragraphs)
        for (const line of para.lines) {
          const { x0, y0, x1, y1 } = line.bbox,
            text = line.text.trim();
          const x = x0 / scale,
            y = y0 / scale,
            w = (x1 - x0) / scale,
            h = (y1 - y0) / scale;
          if (
            !text ||
            !w ||
            !h ||
            page.items.some(
              (a) =>
                ['Text', 'Locked'].includes(a.kind) &&
                a.x < x + w &&
                a.x + a.w > x &&
                a.y < y + h &&
                a.y + a.h > y,
            )
          )
            continue;
          items.push({
            kind: 'Text',
            text,
            ocr: text,
            id: uid(),
            x,
            y,
            w,
            h,
            size: h,
            confidence: line.confidence / 100,
          });
        }
    return items;
  } finally {
    signal.removeEventListener('abort', cancel);
    canvas.width = canvas.height = 0;
    await worker.terminate();
  }
}

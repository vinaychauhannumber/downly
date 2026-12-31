import type { PDFDocumentProxy } from 'pdfjs-dist';
import { ensure, type Tile, type Point, type Input } from './options';

export async function openPDF(file: Blob, signal: AbortSignal) {
  const js = await import('pdfjs-dist');
  js.GlobalWorkerOptions.workerSrc = '/pdfjs/build/pdf.worker.min.mjs';
  const task = js.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    maxImageSize: 24000000,
    cMapUrl: '/pdfjs/cmaps/',
    cMapPacked: true,
    standardFontDataUrl: '/pdfjs/standard_fonts/',
    wasmUrl: '/pdfjs/wasm/',
  });
  const destroy = () => {
    void task.destroy();
  };
  signal.addEventListener('abort', destroy, { once: true });
  try {
    const doc = await task.promise;
    ensure(
      doc.numPages > 0 && doc.numPages <= 100,
      'Choose a document with 1–100 pages.',
    );
    return doc;
  } catch (e) {
    destroy();
    if (e instanceof Error && e.name === 'PasswordException')
      throw Error('Password required. Use Unlock PDF first.');
    throw Error(
      'Unable to read this PDF. Try Repair PDF or use a smaller file.',
    );
  }
}
export function canvas(w: number, h: number) {
  ensure(
    w > 0 && h > 0 && w * h <= 18000000 && Math.max(w, h) <= 12000,
    'Page dimensions exceed the local processing limit.',
  );
  const c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}
export async function render(
  doc: PDFDocumentProxy,
  i: number,
  max: number,
  scale = 3,
) {
  const page = await doc.getPage(i + 1);
  const raw = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({
    scale: Math.min(scale, max / Math.max(raw.width, raw.height)),
  });
  const c = canvas(viewport.width, viewport.height);
  await page.render({ canvas: c, viewport }).promise;
  page.cleanup();
  return { c, w: raw.width, h: raw.height };
}
export async function image(file: File, max = 3000) {
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  ensure(
    (head[0] === 255 && head[1] === 216) ||
      (head[0] === 137 && head[1] === 80) ||
      String.fromCharCode(...head.slice(8)) === 'WEBP',
    'Use a PNG, JPEG or WebP image.',
  );
  const b = await createImageBitmap(file);
  const s = Math.min(1, max / Math.max(b.width, b.height));
  const c = canvas(s * b.width, s * b.height);
  c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height);
  b.close();
  return c;
}
export const jpg = (c: HTMLCanvasElement, q = 0.89) =>
  new Promise<Blob>((res, rej) =>
    c.toBlob(
      (b) => (b ? res(b) : rej(Error('Could not encode the image.'))),
      'image/jpeg',
      q,
    ),
  );
export async function preview(
  files: File[],
  slug: string,
  signal: AbortSignal,
  report: Input['progress'],
) {
  const tiles: Tile[] = [];
  let corners: Point[] = [];
  for (const [file, f] of files.entries()) {
    signal.throwIfAborted();
    if (['jpg-to-pdf', 'scan-to-pdf'].includes(slug)) {
      const c = await image(f, slug === 'scan-to-pdf' ? 850 : 210);
      if (slug === 'scan-to-pdf') corners = detect(c);
      tiles.push({ file, page: 0, angle: 0, url: c.toDataURL('image/jpeg') });
      continue;
    }
    if (!f.name.toLowerCase().endsWith('.pdf')) continue;
    const header = await f.slice(0, 1024).text();
    ensure(
      header.includes('%PDF-') || slug === 'repair-pdf',
      'Choose a valid PDF.',
    );
    if (['unlock-pdf', 'repair-pdf'].includes(slug)) continue;
    const doc = await openPDF(f, signal);
    try {
      const count = ['organize-pdf', 'split-pdf', 'rotate-pdf'].includes(slug)
        ? doc.numPages
        : 1;
      ensure(tiles.length + count <= 100, 'Use at most 100 pages.');
      for (let page = 0; page < count; page++) {
        signal.throwIfAborted();
        report('Previewing ' + (page + 1) + ' of ' + count);
        const { c } = await render(doc, page, slug === 'crop-pdf' ? 900 : 200);
        tiles.push({ file, page, angle: 0, url: c.toDataURL('image/jpeg') });
      }
    } finally {
      await doc.loadingTask.destroy();
    }
  }
  return { tiles, corners };
}
function detect(c: HTMLCanvasElement): Point[] {
  const { width: w, height: h } = c;
  const data = c.getContext('2d')!.getImageData(0, 0, w, h).data;
  const pts: Point[] = [
    [0, 0],
    [100, 0],
    [100, 100],
    [0, 100],
  ];
  const scores = [Infinity, Infinity, Infinity, Infinity];
  const gray = (i: number) => (data[i] + data[i + 1] + data[i + 2]) / 3;
  for (let y = 2; y < h - 2; y += 2)
    for (let x = 2; x < w - 2; x += 2) {
      const i = (y * w + x) * 4;
      if (
        gray(i) < 130 ||
        Math.abs(gray(i - 8) - gray(i + 8)) +
          Math.abs(gray(i - w * 8) - gray(i + w * 8)) <
          75
      )
        continue;
      const a = (x / w) * 100,
        b = (y / h) * 100;
      [a + b, b - a, -a - b, a - b].forEach((v, k) => {
        if (v < scores[k]) {
          scores[k] = v;
          pts[k] = [a, b];
        }
      });
    }
  if (pts[1][0] - pts[0][0] < 35 || pts[3][1] - pts[0][1] < 35)
    return [
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
    ];
  return pts;
}
export function rectify(
  c: HTMLCanvasElement,
  corners: Point[],
  enhance: string,
) {
  const [a, b, d, e] = corners.map(([x, y]) => [
    (x * (c.width - 1)) / 100,
    (y * (c.height - 1)) / 100,
  ]);
  const dist = (p: number[], q: number[]) =>
    Math.hypot(p[0] - q[0], p[1] - q[1]);
  const out = canvas(
    Math.max(dist(a, b), dist(d, e)),
    Math.max(dist(a, e), dist(b, d)),
  );
  const raw = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
  const ctx = out.getContext('2d')!,
    buf = ctx.createImageData(out.width, out.height);
  const [x1, y1] = [b[0] - d[0], b[1] - d[1]],
    [x2, y2] = [e[0] - d[0], e[1] - d[1]],
    [x3, y3] = [a[0] - b[0] + d[0] - e[0], a[1] - b[1] + d[1] - e[1]];
  const det = x1 * y2 - x2 * y1,
    g = (x3 * y2 - x2 * y3) / det,
    h = (x1 * y3 - x3 * y1) / det;
  ensure(
    Number.isFinite(g + h) && Math.min(1 + g, 1 + h, 1 + g + h) > 0,
    'Arrange the four corners clockwise.',
  );
  for (let y = 0; y < out.height; y++)
    for (let x = 0; x < out.width; x++) {
      const u = x / out.width,
        v = y / out.height;
      const map = (k: number) =>
        Math.round(
          (a[k] + ((1 + g) * b[k] - a[k]) * u + ((1 + h) * e[k] - a[k]) * v) /
            (1 + g * u + h * v),
        );
      const from = (map(1) * c.width + map(0)) * 4,
        to = (y * out.width + x) * 4;
      for (let k = 0; k < 3; k++)
        buf.data[to + k] =
          enhance === 'Original'
            ? raw[from + k]
            : enhance === 'Black and white'
              ? raw[from] + raw[from + 1] + raw[from + 2] > 420
                ? 255
                : 0
              : (raw[from + k] - 110) * 1.45 + 130;
      buf.data[to + 3] = 255;
    }
  ctx.putImageData(buf, 0, 0);
  return out;
}

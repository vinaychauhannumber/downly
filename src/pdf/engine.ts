import { PDFDocument, degrees, rgb, StandardFonts } from 'pdf-lib';
import {
  ensure,
  office,
  steps,
  validate,
  bytes,
  type Input,
  type Output,
} from './options';
import { image, jpg, openPDF, rectify, render } from './media';
const pdf = (data: Uint8Array) =>
  new Blob([Uint8Array.from(data)], { type: 'application/pdf' });
const save = async (d: PDFDocument) => pdf(await d.save());
const load = async (f: Blob) =>
  PDFDocument.load(await f.arrayBuffer(), { updateMetadata: false });
function ranges(value: string, count: number) {
  if (!value.trim()) return [Array.from({ length: count }, (_, i) => i)];
  ensure(value.length <= 400, 'Use shorter page ranges.');
  const groups = value.split(',').map((v) => {
    ensure(/^\d+(-\d+)?$/.test(v.trim()), 'Enter pages like 1,3-5.');
    const [a, b = a] = v.trim().split('-').map(Number);
    ensure(a >= 1 && a <= b && b <= count, 'Page range outside document.');
    return Array.from({ length: b - a + 1 }, (_, i) => a + i - 1);
  });
  ensure(groups.flat().length <= 100, 'Choose up to 100 pages.');
  return groups;
}
export async function pack(files: Record<string, Uint8Array>): Promise<Output> {
  const names = Object.keys(files);
  ensure(names.length, 'No files produced.');
  if (names.length === 1)
    return {
      name: names[0],
      file: new Blob([Uint8Array.from(files[names[0]])]),
    };
  const { zipSync } = await import('fflate');
  return {
    name: 'downly.zip',
    file: new Blob([Uint8Array.from(zipSync(files, { level: 0 }))], {
      type: 'application/zip',
    }),
  };
}
async function qpdf(file: Blob, action: string, input: Input) {
  const { signal, options: o } = input;
  if (action === 'protect-pdf')
    ensure(
      o.password?.length >= 10 && o.password === o.confirm,
      'Use at least 10 characters and match both passwords.',
    );
  if (action === 'unlock-pdf')
    ensure(o.password, 'Enter the document password.');
  ensure(
    !o.password ||
      (new TextEncoder().encode(o.password).length <= 127 &&
        !o.password.includes('\0')),
    'Password exceeds the PDF password limit.',
  );
  const data = await file.arrayBuffer();
  signal.throwIfAborted();
  const worker = new Worker('/pdfjs/qpdf.js', { type: 'module' });
  try {
    return await new Promise<{ file: Blob; note: string }>(
      (resolve, reject) => {
        const fail = () =>
          reject(
            Error(
              action === 'unlock-pdf'
                ? 'Unable to unlock this PDF. Check the password and file.'
                : 'QPDF could not rewrite this file. It may be protected or too damaged.',
            ),
          );
        worker.onerror = fail;
        signal.addEventListener('abort', () => reject(Error('Cancelled')), {
          once: true,
        });
        worker.onmessage = ({ data }) => {
          if (data.error) fail();
          else
            resolve({
              file: pdf(data.output),
              note: data.warnings
                ? 'Recovered with warnings. Review all pages.'
                : 'Rewrite completed.',
            });
        };
        worker.postMessage({ action, password: o.password, input: data }, [
          data,
        ]);
      },
    );
  } finally {
    worker.terminate();
  }
}
async function arrange(input: Input) {
  const { files, tiles, slug, signal, progress } = input;
  const out = await PDFDocument.create(),
    docs: PDFDocument[] = [];
  for (const f of files) {
    signal.throwIfAborted();
    docs.push(await load(f));
  }
  const list =
    slug === 'organize-pdf'
      ? tiles
      : docs.flatMap((doc, file) =>
          doc.getPageIndices().map((page) => ({ page, file, angle: 0 })),
        );
  ensure(list.length > 0 && list.length <= 100, 'Choose 1–100 pages.');
  const copied = await Promise.all(
    docs.map((d, i) =>
      out.copyPages(
        d,
        list.filter((v) => v.file === i).map((v) => v.page),
      ),
    ),
  );
  for (const [i, t] of list.entries()) {
    signal.throwIfAborted();
    progress('Copying page ' + (i + 1) + ' of ' + list.length);
    const page = copied[t.file].shift()!;
    if (t.angle)
      page.setRotation(degrees((page.getRotation().angle + t.angle) % 360));
    out.addPage(page);
  }
  return save(out);
}
async function photos(input: Input) {
  const { files, signal, progress, options: o } = input;
  const out = await PDFDocument.create();
  for (const [i, file] of files.entries()) {
    signal.throwIfAborted();
    progress('Processing image ' + (i + 1) + ' of ' + files.length);
    let c = await image(file);
    if (input.slug === 'scan-to-pdf') c = rectify(c, input.corners, o.enhance);
    const pic = await out.embedJpg(await (await jpg(c, 0.94)).arrayBuffer());
    let [w, h] =
      o.paper === 'Letter'
        ? [612, 792]
        : o.paper === 'Image'
          ? [pic.width, pic.height]
          : [595, 842];
    const landscape =
      o.orientation === 'Landscape' ||
      (o.orientation === 'Auto' && pic.width > pic.height);
    if (w > h !== landscape) [w, h] = [h, w];
    const m = Number(o.margin);
    ensure(m >= 0 && m * 2 < Math.min(w, h), 'Reduce the margin.');
    const size = pic.scaleToFit(w - 2 * m, h - 2 * m);
    out
      .addPage([w, h])
      .drawImage(pic, {
        ...size,
        x: (w - size.width) / 2,
        y: (h - size.height) / 2,
      });
  }
  return save(out);
}
async function compress(file: Blob, input: Input) {
  const { signal, options: o, progress } = input;
  if (o.level === 'Low') return (await qpdf(file, 'compress-pdf', input)).file;
  const d = await openPDF(file, signal),
    out = await PDFDocument.create();
  try {
    for (let i = 0; i < d.numPages; i++) {
      signal.throwIfAborted();
      progress('Compressing ' + (i + 1) + ' of ' + d.numPages);
      const high = o.level === 'High';
      const { c, w, h } = await render(
        d,
        i,
        high ? 1150 : 1900,
        high ? 1.25 : 2,
      );
      const pic = await out.embedJpg(
        await (await jpg(c, high ? 0.54 : 0.8)).arrayBuffer(),
      );
      out.addPage([w, h]).drawImage(pic, { width: w, height: h });
    }
    return await save(out);
  } finally {
    await d.loadingTask.destroy();
  }
}
async function modify(file: Blob, action: string, input: Input) {
  const { options: o, signal, progress, logo } = input;
  const d = await load(file),
    pages = d.getPages();
  const selected = new Set(ranges(o.pages, pages.length).flat());
  const isMark = action === 'watermark-pdf',
    isNumber = action === 'page-numbers';
  let pic = null;
  if (isMark && o.mode === 'Image' && logo) {
    const c = await image(logo, 1500);
    const png = await new Promise<Blob>((resolve, reject) =>
      c.toBlob((b) => (b ? resolve(b) : reject(Error('Invalid image.')))),
    );
    pic = await d.embedPng(await png.arrayBuffer());
  }
  if (isMark)
    ensure(
      o.mode === 'Image' ? pic : o.mark.trim(),
      'Choose a watermark image or enter text.',
    );
  const font = await d.embedFont(
    o.font === 'Courier'
      ? StandardFonts.Courier
      : o.font === 'Times'
        ? StandardFonts.TimesRoman
        : StandardFonts.Helvetica,
  );
  for (const [i, p] of pages.entries()) {
    signal.throwIfAborted();
    progress('Updating page ' + (i + 1) + ' of ' + pages.length);
    if (action === 'rotate-pdf') {
      if (selected.has(i))
        p.setRotation(degrees((p.getRotation().angle + Number(o.angle)) % 360));
      continue;
    }
    const { x, y, width: w, height: h } = p.getCropBox();
    if (action === 'crop-pdf') {
      const sides = [o.top, o.right, o.bottom, o.left].map(Number);
      ensure(
        sides.every((n) => n >= 0 && n < 100),
        'Use margins from 0 to 99%.',
      );
      const index = (((p.getRotation().angle / 90) % 4) + 4) % 4;
      const [t, r, b, l] = [...sides, ...sides]
        .slice(4 - index, 8 - index)
        .map((n) => n / 100);
      ensure(t + b < 0.99 && l + r < 0.99, 'Leave some page area visible.');
      p.setCropBox(x + w * l, y + h * b, w * (1 - l - r), h * (1 - t - b));
      continue;
    }
    const pos = isMark ? o.position : o.numberPosition;
    const text = isNumber
      ? o.format
          .replaceAll('{n}', String(+o.start + i))
          .replaceAll('{total}', String(pages.length))
      : o.mark;
    const size = isMark ? +o.size : 12,
      angle = isMark ? +o.tilt : 0;
    ensure(
      size >= 4 && size <= 200 && Number.isFinite(angle),
      'Check your text size and angle.',
    );
    const width = pic
      ? pic.scaleToFit(w * 0.32, h * 0.25).width
      : font.widthOfTextAtSize(text, size);
    const height = pic ? (width * pic.height) / pic.width : size;
    const a = (angle * Math.PI) / 180,
      cos = Math.cos(a),
      sin = Math.sin(a);
    const dx = (width * cos - height * sin) / 2,
      dy = (height * cos + width * sin) / 2;
    const hw = (Math.abs(width * cos) + Math.abs(height * sin)) / 2,
      hh = (Math.abs(height * cos) + Math.abs(width * sin)) / 2;
    const settings = {
      x:
        x +
        (pos.includes('left')
          ? 18 + hw
          : pos.includes('right')
            ? w - hw - 18
            : w / 2) -
        dx,
      y:
        y +
        (pos.includes('Top')
          ? h - 18 - hh
          : pos.includes('Bottom')
            ? 18 + hh
            : h / 2) -
        dy,
      opacity: isMark ? +o.opacity / 100 : 1,
      rotate: degrees(angle),
    };
    if (pic) p.drawImage(pic, { ...settings, width, height });
    else
      p.drawText(text, {
        ...settings,
        font,
        size,
        color: rgb(0.16, 0.18, 0.22),
      });
  }
  return save(d);
}
export async function processFiles(input: Input): Promise<Output> {
  const { slug, files, options: o, signal, progress } = input;
  validate(files, slug);
  if (input.logo) validate([input.logo], 'jpg-to-pdf');
  signal.throwIfAborted();
  ensure(files.length > 0 || slug === 'html-to-pdf', 'Choose a file to begin.');
  if (office.includes(slug)) return (await import('./office')).convert(input);
  if (
    [
      'pdf-to-word',
      'pdf-to-jpg',
      'pdf-to-powerpoint',
      'pdf-to-excel',
      'pdf-to-markdown',
      'html-to-pdf',
      'translate-pdf',
      'compare-pdf',
      'summarize-pdf',
    ].includes(slug)
  )
    return (await import('./extract')).convert(input);
  if (slug === 'split-pdf') {
    const doc = await load(files[0]),
      count = doc.getPageCount(),
      interval = o.split === 'Individual pages' ? 1 : +o.interval;
    ensure(
      Number.isInteger(interval) && interval > 0,
      'Use a positive interval.',
    );
    const groups =
      o.split === 'Ranges'
        ? ranges(o.pages, count)
        : Array.from({ length: Math.ceil(count / interval) }, (_, i) =>
            doc.getPageIndices().slice(i * interval, (i + 1) * interval),
          );
    const outputs: Record<string, Uint8Array> = {};
    for (const [i, g] of groups.entries()) {
      signal.throwIfAborted();
      progress('Creating file ' + (i + 1) + ' of ' + groups.length);
      const out = await PDFDocument.create();
      (await out.copyPages(doc, g)).forEach((p) => out.addPage(p));
      outputs['part-' + (i + 1) + '.pdf'] = await out.save();
      ensure(
        Object.values(outputs).reduce((s, v) => s + v.length, 0) <
          100 * 1024 ** 2,
        'Split output too large. Choose fewer ranges.',
      );
    }
    return pack(outputs);
  }
  const chain = slug === 'pdf-workflow' ? input.steps : [slug];
  ensure(
    chain.length > 0 && chain.every((a) => steps.includes(a) || a === slug),
    'Select supported workflow steps.',
  );
  ensure(
    new Set(chain).size === chain.length &&
      chain.indexOf('merge-pdf') <= 0 &&
      (!chain.includes('protect-pdf') || chain.at(-1) === 'protect-pdf'),
    'Use each step once, merge first and protect last.',
  );
  ensure(
    files.length === 1 ||
      chain[0] === 'merge-pdf' ||
      slug === 'organize-pdf' ||
      slug === 'jpg-to-pdf',
    'Start with Merge when using multiple files.',
  );
  let file: Blob = files[0],
    note = '';
  for (const [i, action] of chain.entries()) {
    signal.throwIfAborted();
    const report = (s: string) =>
      progress(
        (chain.length > 1
          ? 'Step ' + (i + 1) + '/' + chain.length + ' · '
          : '') + s,
      );
    const ctx = { ...input, progress: report };
    report(action.replaceAll('-', ' '));
    if (action === 'merge-pdf' || action === 'organize-pdf') {
      if (action === 'merge-pdf')
        ensure(files.length >= 2, 'Select at least two PDFs to merge.');
      file = await arrange(ctx);
    } else if (action === 'jpg-to-pdf' || action === 'scan-to-pdf')
      file = await photos(ctx);
    else if (action === 'compress-pdf') {
      const original = file,
        old = file.size;
      file = await compress(file, ctx);
      if (file.size >= old && o.level !== 'Low')
        file = (await qpdf(original, 'compress-pdf', ctx)).file;
      if (file.size >= old) {
        file = original;
        note += 'No savings possible with this preset. Original retained. ';
      }
      note +=
        'Compression: ' +
        bytes(old) +
        ' → ' +
        bytes(file.size) +
        ' (' +
        ((1 - file.size / old) * 100).toFixed(1) +
        '% saved). ';
    } else if (['repair-pdf', 'unlock-pdf', 'protect-pdf'].includes(action)) {
      const result = await qpdf(file, action, ctx).catch(async (e) => {
        if (action !== 'repair-pdf' || signal.aborted) throw e;
        report('Recovering readable page objects…');
        const recovered = await load(file);
        ensure(recovered.getPageCount() > 0, 'No recoverable pages.');
        return {
          file: await save(recovered),
          note: 'Recovered page objects without the original cross-reference table. Review carefully.',
        };
      });
      file = result.file;
      if (action !== 'protect-pdf') {
        const doc = await openPDF(file, signal);
        note += result.note + ' ' + doc.numPages + ' pages readable.';
        await doc.loadingTask.destroy();
      }
    } else file = await modify(file, action, ctx);
  }
  return { name: slug + '.pdf', file, note };
}

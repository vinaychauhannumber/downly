import { localModel, summarizeWithModel } from './models';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { PDFDocument } from 'pdf-lib';
import { ensure, type Input, type Output } from './options';
import { canvas, openPDF, render, jpg } from './media';
import { pack } from './engine';

type Line = {
  cells: string[];
  size: number;
  x: number;
  y: number;
  end: number;
};
async function rows(doc: PDFDocumentProxy, i: number) {
  const pg = await doc.getPage(i + 1),
    data = await pg.getTextContent();
  const lines: Line[] = [];
  for (const item of data.items) {
    if (!('str' in item) || !item.str.trim()) continue;
    const [, , , , x, y] = item.transform;
    const size = item.height || 12;
    let line = lines.at(-1);
    if (!line || Math.abs(line.y - y) > Math.max(2, size * 0.35)) {
      line = { cells: [], x, y, size, end: x };
      lines.push(line);
    }
    const dx = x - line.end;
    if (!line.cells.length || dx > size * 1.3 || dx < -size)
      line.cells.push(item.str.trim());
    else
      line.cells[line.cells.length - 1] +=
        (dx > size * 0.1 ? ' ' : '') + item.str.trim();
    line.end = x + item.width;
  }
  return lines;
}
const plain = (ls: Line[]) => ls.map((l) => l.cells.join(' | ')).join('\n');
function markdown(ls: Line[]) {
  const out: string[] = [];
  let columns = 0;
  for (const l of ls) {
    const txt = l.cells.join(' ');
    if (l.cells.length > 1) {
      out.push(
        '| ' + l.cells.map((c) => c.replaceAll('|', '\\|')).join(' | ') + ' |',
      );
      if (columns !== l.cells.length)
        out.push('| ' + '--- | '.repeat(l.cells.length));
      columns = l.cells.length;
    } else {
      columns = 0;
      out.push(
        '',
        (l.size >= 18 ? '## ' : l.size >= 15 ? '### ' : '') +
          txt
            .replace(/^[•▪●]\s*/, '- ')
            .replace(/https?:\/\/[^\s<>]+/g, '<$&>'),
      );
    }
  }
  return out.join('\n');
}
async function spreadsheet(pages: Line[][]) {
  const { zipSync, strToU8 } = await import('fflate');
  const data: Record<string, Uint8Array> = {};
  const ns = 'http://schemas.openxmlformats.org/',
    rel = ns + 'officeDocument/2006/relationships',
    sheet = ns + 'spreadsheetml/2006/main';
  const xml = (path: string, s: string) => {
    data[path] = strToU8('<?xml version="1.0" encoding="UTF-8"?>' + s);
  };
  const escape = (s: string) =>
    s
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;');
  const ix = pages.map((_, i) => i + 1);
  xml(
    '[Content_Types].xml',
    '<Types xmlns="' +
      ns +
      'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      ix
        .map(
          (n) =>
            '<Override PartName="/xl/worksheets/sheet' +
            n +
            '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>',
        )
        .join('') +
      '</Types>',
  );
  const relationships = (body: string) =>
    '<Relationships xmlns="' +
    ns +
    'package/2006/relationships">' +
    body +
    '</Relationships>';
  xml(
    '_rels/.rels',
    relationships(
      '<Relationship Id="rId1" Type="' +
        rel +
        '/officeDocument" Target="xl/workbook.xml"/>',
    ),
  );
  xml(
    'xl/workbook.xml',
    '<workbook xmlns="' +
      sheet +
      '" xmlns:r="' +
      rel +
      '"><sheets>' +
      ix
        .map(
          (n) =>
            '<sheet name="Page ' +
            n +
            '" sheetId="' +
            n +
            '" r:id="rId' +
            n +
            '"/>',
        )
        .join('') +
      '</sheets></workbook>',
  );
  xml(
    'xl/_rels/workbook.xml.rels',
    relationships(
      ix
        .map(
          (n) =>
            '<Relationship Id="rId' +
            n +
            '" Type="' +
            rel +
            '/worksheet" Target="worksheets/sheet' +
            n +
            '.xml"/>',
        )
        .join(''),
    ),
  );
  pages.forEach((lines, i) =>
    xml(
      'xl/worksheets/sheet' + (i + 1) + '.xml',
      '<worksheet xmlns="' +
        sheet +
        '"><sheetData>' +
        lines
          .map(
            (l) =>
              '<row>' +
              l.cells
                .map((c) =>
                  /^-?(0|[1-9]\d{0,12})(\.\d+)?$/.test(c)
                    ? '<c><v>' + c + '</v></c>'
                    : '<c t="inlineStr"><is><t>' + escape(c) + '</t></is></c>',
                )
                .join('') +
              '</row>',
          )
          .join('') +
        '</sheetData></worksheet>',
    ),
  );
  return {
    name: 'tables.xlsx',
    file: new Blob([Uint8Array.from(zipSync(data))]),
  };
}
async function compare(doc: PDFDocumentProxy, input: Input): Promise<Output> {
  ensure(input.files.length === 2, 'Choose exactly two PDFs.');
  const other = await openPDF(input.files[1], input.signal);
  const count = Math.max(doc.numPages, other.numPages),
    diff: NonNullable<Output['diff']> = [];
  ensure(count <= 30, 'Compare up to 30 pages at once.');
  const result = await PDFDocument.create();
  try {
    for (let i = 0; i < count; i++) {
      input.signal.throwIfAborted();
      input.progress('Comparing page ' + (i + 1) + ' of ' + count);
      const pair = [doc, other];
      const cs = await Promise.all(
        pair.map(async (d) =>
          i < d.numPages ? (await render(d, i, 1000)).c : canvas(1, 1),
        ),
      );
      const w = Math.max(...cs.map((c) => c.width)),
        h = Math.max(...cs.map((c) => c.height));
      const images = cs.map((c) => {
        const out = canvas(w, h);
        out.getContext('2d')!.drawImage(c, 0, 0);
        return out;
      });
      const [a, b] = images.map((c) =>
        c.getContext('2d')!.getImageData(0, 0, w, h),
      );
      for (let j = 0; j < a.data.length; j += 4)
        if (
          Math.abs(a.data[j] - b.data[j]) +
            Math.abs(a.data[j + 1] - b.data[j + 1]) +
            Math.abs(a.data[j + 2] - b.data[j + 2]) >
          65
        ) {
          a.data[j] = 255;
          a.data[j + 1] *= 0.5;
          a.data[j + 2] *= 0.55;
          b.data[j] *= 0.4;
          b.data[j + 1] = 190;
          b.data[j + 2] *= 0.7;
        }
      const page = result.addPage([w * 2, h]);
      for (const [k, c] of images.entries()) {
        c.getContext('2d')!.putImageData(k ? b : a, 0, 0);
        page.drawImage(
          await result.embedJpg(await (await jpg(c)).arrayBuffer()),
          { x: w * k, y: 0, width: w, height: h },
        );
      }
      const [before, after] = await Promise.all(
        pair.map(async (d) =>
          i < d.numPages ? plain(await rows(d, i)) : '[Missing page]',
        ),
      );
      diff.push({
        left: images[0].toDataURL('image/jpeg'),
        right: images[1].toDataURL('image/jpeg'),
        before,
        after,
      });
    }
    return {
      diff,
      name: 'comparison.pdf',
      file: new Blob([Uint8Array.from(await result.save())]),
    };
  } finally {
    await other.loadingTask.destroy();
  }
}
function summary(pages: Line[][], input: Input) {
  const { summary: mode, question } = input.options;
  const words = (s: string) =>
    s
      .toLowerCase()
      .match(/[\p{L}\p{M}\p{N}]{3,}/gu)
      ?.filter(
        (w) =>
          ![
            'the',
            'and',
            'that',
            'with',
            'this',
            'from',
            'are',
            'for',
            'what',
            'है',
            'और',
            'का',
          ].includes(w),
      ) || [];
  let chapter = '';
  const items = pages.flatMap((lines, i) =>
    lines.flatMap((l) => {
      const s = l.cells.join(' ');
      if (l.size >= 16 || /^(chapter|अध्याय)/i.test(s)) chapter = s;
      return s.split(/(?<=[.!?।])\s+/).map((text) => ({
        page: i + 1,
        text,
        chapter,
        keys: [...new Set(words(text))],
      }));
    }),
  );
  const freq = new Map<string, number>();
  const ask = mode === 'Questions and answers';
  if (ask) ensure(question?.trim(), 'Enter a question.');
  for (const key of ask ? words(question) : items.flatMap((x) => x.keys))
    freq.set(key, (freq.get(key) || 0) + 1);
  const unique = new Map<string, (typeof items)[number]>();
  for (const x of items) if (!unique.has(x.text)) unique.set(x.text, x);
  const rated = Array.from(unique.values()).map((x, i) => ({
    ...x,
    i,
    score:
      x.keys.reduce((a, k) => a + (freq.get(k) || 0), 0) /
      Math.sqrt(x.keys.length + 1),
  }));
  const select = (xs: typeof rated, n: number) =>
    xs
      .sort((a, b) => b.score - a.score)
      .slice(0, n)
      .sort((a, b) => a.i - b.i)
      .map((x) => '• ' + x.text + ' [p. ' + x.page + ']')
      .join('\n');
  if (mode === 'Chapter-wise') {
    const groups = new Map<string, typeof rated>();
    for (const x of rated) {
      const key = x.chapter || 'Page ' + x.page;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(x);
    }
    return Array.from(
      groups,
      ([key, list]) => key + '\n' + select(list, 3),
    ).join('\n\n');
  }
  if (ask)
    return (
      question +
      '\n' +
      (select(
        rated.filter((x) => x.score > 0),
        4,
      ) || 'No matching passage found.')
    );
  return select(
    rated,
    mode === 'Detailed summary' ? 12 : mode === 'Key points' ? 5 : 3,
  );
}
async function html(input: Input) {
  const { parse } = await import('parse5');
  let source = input.options.html || '';
  if (input.options.url) {
    const url = new URL(input.options.url);
    ensure(
      url.origin === 'https://en.wikipedia.org' &&
        url.pathname.startsWith('/wiki/') &&
        !url.username &&
        !url.password,
      'Only public English Wikipedia article URLs are permitted.',
    );
    // Fetch only the article title through the public CORS-enabled HTML endpoint.
    // Never forward a user-supplied scheme, host, query string or fragment.
    const title = decodeURIComponent(url.pathname.slice('/wiki/'.length));
    ensure(
      title.length > 0 && title.length <= 255 && !/[:#?]/.test(title),
      'Use a Wikipedia article title.',
    );
    const article =
      'https://en.wikipedia.org/w/rest.php/v1/page/' +
      encodeURIComponent(title) +
      '/html';
    const r = await fetch(article, {
      signal: input.signal,
      redirect: 'error',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
    ensure(
      r.ok && r.body && r.headers.get('content-type')?.includes('text/html'),
      'Page unavailable. Save and upload the HTML file instead.',
    );
    const reader = r.body.getReader();
    let total = 0;
    const decoder = new TextDecoder();
    source = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      ensure(total <= 2e6, 'Page exceeds 2 MB.');
      source += decoder.decode(value, { stream: true });
    }
    source += decoder.decode();
  } else if (input.files.length) {
    ensure(input.files[0].size <= 2000000, 'Choose HTML up to 2 MB.');
    source = await input.files[0].text();
  }
  ensure(source && source.length <= 2000000, 'Choose HTML up to 2 MB.');
  const tree = parse(source);
  const blocks: string[] = [];
  const visit = (
    node: import('parse5').DefaultTreeAdapterMap['node'],
    depth: number,
  ) => {
    if (
      depth > 80 ||
      [
        'script',
        'style',
        'noscript',
        'head',
        'template',
        'svg',
        'iframe',
      ].includes(node.nodeName)
    )
      return;
    if (/^(td|th)$/.test(node.nodeName)) blocks.push('  ');
    if ('value' in node) blocks.push(node.value.replace(/\s+/g, ' '));
    if ('childNodes' in node)
      node.childNodes.forEach((child) => visit(child, depth + 1));
    if (/^(p|div|br|h[1-6]|li|tr|section)$/.test(node.nodeName))
      blocks.push('\n');
  };
  visit(tree, 0);
  const text = blocks.join('').trim();
  ensure(text, 'No readable HTML text.');
  const d = await PDFDocument.create();
  let c = canvas(1190, 1684),
    ctx = c.getContext('2d')!,
    y = 84;
  async function flush() {
    ensure(d.getPageCount() < 100, 'HTML exceeds 100 pages.');
    const page = d.addPage([595, 842]);
    page.drawImage(await d.embedJpg(await (await jpg(c, 0.96)).arrayBuffer()), {
      width: 595,
      height: 842,
    });
    c = canvas(1190, 1684);
    ctx = c.getContext('2d')!;
    y = 84;
  }
  for (const para of text.split(/\n+/)) {
    input.signal.throwIfAborted();
    if(!para.trim())continue;
    let line = '';
    for (const word of [...para.trim().split(/\s+/), '']) {
      ctx.font = '26px sans-serif';
      ctx.fillStyle = '#101112';
      if (!word || ctx.measureText(line + word).width > 1030) {
        ctx.fillText(line, 80, y, 1030);
        line = '';
        y += 39;
        if (y > 1600) await flush();
      }
      line += word + ' ';
    }
    if(y>84)y += 10;
  }
  if (y > 84) await flush();
  return {
    name: 'document.pdf',
    file: new Blob([Uint8Array.from(await d.save())]),
  };
}
async function translate(doc: PDFDocumentProxy, pages: Line[][], input: Input) {
  const translated: string[] = [];
  const model = await localModel(input);
  const out = await PDFDocument.create();
  try {
    for (const [i, lines] of pages.entries()) {
      const { c, w, h } = await render(doc, i, 2400, 2),
        ctx = c.getContext('2d')!;
      const viewport = (await doc.getPage(i + 1)).getViewport({
        scale: c.width / w,
      });
      for (const l of lines) {
        input.signal.throwIfAborted();
        input.progress('Translating page ' + (i + 1) + ' of ' + pages.length);
        const text = await model.translate(l.cells.join(' '), {
          signal: input.signal,
        });
        translated.push(text);
        const [x, y] = viewport.convertToViewportPoint(l.x, l.y),
          size = (l.size * c.width) / w;
        ctx.font = size + 'px sans-serif';
        ctx.fillStyle = 'white';
        ctx.fillRect(
          x - 1,
          y - size,
          Math.max(1, ((l.end - l.x) * c.width) / w) + 3,
          size * 1.22,
        );
        ctx.fillStyle = '#111';
        ctx.fillText(
          text,
          x,
          y,
          Math.max(
            1,
            Math.min(c.width - x, (((l.end - l.x) * c.width) / w) * 1.15),
          ),
        );
      }
      out
        .addPage([w, h])
        .drawImage(
          await out.embedJpg(await (await jpg(c, 0.94)).arrayBuffer()),
          { width: w, height: h },
        );
    }
    return {
      name: 'translated.pdf',
      text: translated.join('\n'),
      file: new Blob([Uint8Array.from(await out.save())]),
      note: 'Image-based translation. Review text fit, especially on colored backgrounds.',
    };
  } finally {
    model.destroy();
  }
}
export async function convert(input: Input): Promise<Output> {
  const { slug, signal, progress, options: o } = input;
  if (slug === 'html-to-pdf') return html(input);
  const doc = await openPDF(input.files[0], signal);
  try {
    if (slug === 'compare-pdf') return await compare(doc, input);
    const pages: Line[][] = [],
      images: Record<string, Uint8Array> = {};
    const slides =
      slug === 'pdf-to-powerpoint'
        ? new (await import('pptxgenjs')).default()
        : null;
    if (slides) slides.layout = 'LAYOUT_WIDE';
    let length = 0;
    for (let i = 0; i < doc.numPages; i++) {
      signal.throwIfAborted();
      progress('Reading page ' + (i + 1) + ' of ' + doc.numPages);
      if (slides || slug === 'pdf-to-jpg') {
        const { c, w, h } = await render(doc, i, 3000, +o.resolution);
        if (slides) {
          const scale = Math.min(13.333 / w, 7.5 / h);
          slides.addSlide().addImage({
            data: c.toDataURL('image/jpeg', 0.92),
            x: (13.333 - w * scale) / 2,
            y: (7.5 - h * scale) / 2,
            w: w * scale,
            h: h * scale,
          });
        } else
          images['page-' + (i + 1) + '.jpg'] = new Uint8Array(
            await (await jpg(c, 0.93)).arrayBuffer(),
          );
      } else {
        const lines = await rows(doc, i);
        if (slug === 'pdf-to-markdown') {
          const annotations = await (await doc.getPage(i + 1)).getAnnotations();
          for (const a of annotations)
            if (a.url && /^https?:\/\//.test(a.url))
              lines.push({ cells: [a.url], x: 0, y: 0, end: 0, size: 12 });
        }
        pages.push(lines);
        length += plain(lines).length;
        ensure(length <= 1000000, 'Extracted text exceeds local limits.');
      }
    }
    if (slides)
      return {
        name: 'slides.pptx',
        file: (await slides.write({ outputType: 'blob' })) as Blob,
      };
    if (slug === 'pdf-to-jpg') return pack(images);
    ensure(length, 'No selectable text found. Run OCR PDF first.');
    if (slug === 'pdf-to-word') {
      const { Document, Paragraph, Packer, TextRun } = await import('docx');
      const word = new Document({
        sections: pages.map((lines) => ({
          children: lines.map(
            (l) =>
              new Paragraph({
                children: [
                  new TextRun({
                    text: l.cells.join('    '),
                    size: Math.round(Math.min(48, Math.max(8, l.size)) * 2),
                    bold: l.size >= 16,
                  }),
                ],
              }),
          ),
        })),
      });
      return { name: 'editable.docx', file: await Packer.toBlob(word) };
    }
    if (slug === 'pdf-to-excel') return spreadsheet(pages);
    if (slug === 'translate-pdf') return await translate(doc, pages, input);
    const md = slug === 'pdf-to-markdown';
    const text = md
      ? pages.map(markdown).join('\n\n---\n\n')
      : o.method === 'Browser AI' &&
          !['Chapter-wise', 'Questions and answers'].includes(o.summary)
        ? await summarizeWithModel(pages.map(plain), input)
        : summary(pages, input);
    return {
      name: md ? 'document.md' : 'summary.txt',
      file: new Blob([text], { type: 'text/plain;charset=utf-8' }),
      text,
    };
  } finally {
    await doc.loadingTask.destroy();
  }
}

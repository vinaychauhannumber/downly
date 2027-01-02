'use client';
import { track } from '@/lib/analytics';
import { useHydrated } from '@/pdf/useHydrated';
import { processPDF, recognize } from './local';
import { useState, useRef, useEffect } from 'react';
import {
  FileUp,
  LoaderCircle,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Maximize,
  Search,
  FilePenLine,
  ShieldCheck,
  ScanText,
} from 'lucide-react';
import { saveDraft, restoreDraft } from './draft';
import { Sheet } from './sheet';
import { Controls } from './controls';
import { Signature } from './signature';
import {
  type Item,
  type Source,
  type Page,
  uid,
  read,
  picture,
  width,
  height,
  box,
} from './model';
import './editor.css';
const tools = [
  'Select',
  'Edit Text',
  'Add Text',
  'Link',
  'Forms',
  'Images',
  'Signature',
  'Whiteout',
  'Redact',
  'Draw',
  'Eraser',
];
const groups = {
  Annotate: ['Highlight', 'Underline', 'Strike', 'Note'],
  Shapes: ['Rectangle', 'Circle', 'Arrow', 'Line'],
};
const names = (s: Source) => ({
  data: s.data,
  password: s.password,
  count: s.doc.numPages,
});
export default function Editor({
  mode = 'Edit Text',
  title = 'Edit PDF',
  description,
}: {
  mode?: string;
  title?: string;
  description?: string;
}) {
  const hydrated = useHydrated();
  const [sources, setSources] = useState<Source[]>([]),
    [pages, set] = useState<Page[]>([]),
    [current, focus] = useState(0),
    [id, select] = useState(''),
    [tool, choose] = useState(
      ['Forms', 'Redact'].includes(mode) ? mode : 'Edit Text',
    ),
    [zoom, scale] = useState(1);
  const [fullExport, whole] = useState(false);
  const [busy, progress] = useState(''),
    [error, fail] = useState(''),
    [fileName, name] = useState(''),
    [result, output] = useState(''),
    [flatten, bake] = useState(false),
    [signature, sign] = useState(false),
    [query, search] = useState(''),
    [dirty, mark] = useState(false);
  const [history, past] = useState<Page[][]>([]),
    [future, ahead] = useState<Page[][]>([]),
    clip = useRef<Item | null>(null),
    abort = useRef<AbortController | null>(null);
  const pdf = useRef<HTMLInputElement>(null),
    image = useRef<HTMLInputElement>(null),
    area = useRef<HTMLDivElement>(null),
    find = useRef<HTMLInputElement>(null),
    drag = useRef(0);
  const p = pages[current],
    item = p?.items.find((a) => a.id === id && !a.deleted);
  function clear() {
    if (result) URL.revokeObjectURL(result);
    output('');
    mark(true);
    fail('');
  }
  function commit(next: Page[], idx = current) {
    past([...history.slice(-59), pages]);
    ahead([]);
    set(next);
    focus(Math.min(idx, next.length - 1));
    clear();
  }
  function travel(back: boolean) {
    const [from, to] = back ? [history, future] : [future, history];
    const next = from.at(-1);
    if (!next) return;
    if (back) {
      past(from.slice(0, -1));
      ahead([...to, pages]);
    } else {
      ahead(from.slice(0, -1));
      past([...to, pages]);
    }
    set(next);
    focus(Math.min(current, next.length - 1));
    select('');
    clear();
  }
  function update(page: Page, index = current) {
    commit(
      pages.map((v, i) => (index === i ? page : v)),
      index,
    );
  }
  function change(a: Item, index = current) {
    const page = pages[index];
    update(
      {
        ...page,
        items: page.items.map((v) =>
          v.id === a.id
            ? {
                ...a,
                edited: true,
                original:
                  v.original ||
                  (/^\d+$/.test(v.id) || v.ocr ? box(v) : undefined),
              }
            : v,
        ),
      },
      index,
    );
  }
  function add(a: Item, index = current) {
    const page = pages[index];
    update({ ...page, items: [...page.items, a] }, index);
    select(a.id);
    choose('Select');
  }
  function copy(a?: Item | null) {
    if (
      !a ||
      a.readOnly ||
      a.kind === 'Locked' ||
      (a.kind === 'Image' && !a.data)
    )
      return;
    add({
      ...a,
      id: uid(),
      x: a.x + 12,
      y: a.y + 12,
      edited: false,
      original: undefined,
      ocr: undefined,
      name: a.name ? a.name + '-' + uid().slice(0, 4) : undefined,
    });
  }
  function place(x: number, y: number, index: number, kind = tool) {
    if (kind === 'Images') {
      image.current?.click();
      return;
    }
    const a: Item = {
      x,
      y,
      w: Math.max(25, Math.min(150, pages[index].w - x)),
      h: 26,
      id: uid(),
      kind,
    };
    if (kind === 'Add Text')
      Object.assign(a, { kind: 'Text', text: '', color: '#101828', size: 16 });
    if (kind === 'Forms')
      Object.assign(a, {
        kind: 'Field',
        name: 'Field-' + a.id.slice(0, 5),
        field: 'Text',
        text: '',
        options: ['Option 1', 'Option 2'],
      });
    if (kind === 'Highlight')
      Object.assign(a, { color: '#ffdf00', opacity: 0.4 });
    if (kind === 'Note') Object.assign(a, { text: 'Note', w: 60 });
    if (['Rectangle', 'Circle', 'Line', 'Arrow'].includes(kind)) a.h = 80;
    add(a, index);
  }
  function go(i: number) {
    focus(i);
    select('');
    requestAnimationFrame(() =>
      area.current
        ?.querySelector('[data-page="' + i + '"]')
        ?.scrollIntoView({ block: 'start' }),
    );
  }
  function fit(page = p) {
    if (page && area.current)
      scale(Math.min(3, (area.current.clientWidth - 36) / width(page)));
  }
  function zoomBy(step: number) {
    scale((v) => Math.max(0.15, Math.min(4, v + step)));
    go(current);
  }
  async function job(
    label: string,
    fn: (signal: AbortSignal) => Promise<void>,
  ) {
    const c = new AbortController();
    abort.current = c;
    progress(label);
    fail('');
    try {
      await fn(c.signal);
    } catch (e) {
      if (!c.signal.aborted)
        fail(e instanceof Error ? e.message : 'Please try another file.');
    } finally {
      progress('');
    }
  }
  const [language, setLanguage] = useState('eng');
  const request = (body: object, signal: AbortSignal) =>
    processPDF(body, signal, progress);
  function open(file?: File) {
    if (!file || busy) return;
    job('Reading PDF…', async (signal) => {
      if (file.size > 20 * 1024 ** 2 || sources.length >= 12)
        throw Error('Use up to 12 PDFs, each under 20 MB.');
      const data = await read(file);
      const fingerprint = Array.from(
        new Uint8Array(
          await crypto.subtle.digest('SHA-256', await file.arrayBuffer()),
        ),
        (v) => v.toString(16).padStart(2, '0'),
      ).join('');
      let password = '';
      progress('Detecting text, images and fields…');
      async function inspect() {
        return (
          await request(
            { action: 'inspect', files: [{ data, password }] },
            signal,
          )
        ).json();
      }
      const info = await inspect().catch(async (e) => {
        if (!e.message.includes('Password')) throw e;
        password = prompt('PDF password') || '';
        return inspect();
      });
      if (
        (info.signed || info.encrypted) &&
        !confirm(
          'Export creates an unencrypted copy and can invalidate digital signatures. Continue?',
        )
      )
        return;
      if (pages.length + info.pages.length > 300)
        throw Error('Maximum 300 pages.');
      progress('Preparing pages…');
      const js = await import('pdfjs-dist');
      js.GlobalWorkerOptions.workerSrc = '/pdfjs/build/pdf.worker.min.mjs';
      const doc = await js.getDocument({
        data: Uint8Array.from(atob(data.split(',')[1]), (c) => c.charCodeAt(0)),
        password,
        cMapUrl: '/pdfjs/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: '/pdfjs/standard_fonts/',
        wasmUrl: '/pdfjs/wasm/',
      }).promise;
      if (signal.aborted) {
        await doc.loadingTask.destroy();
        return;
      }
      const added: Page[] = info.pages.map((v: Page) => ({
        ...v,
        src: sources.length,
        key: uid(),
      }));
      setSources([...sources, { data, password, doc, fingerprint }]);
      if (!pages.length) {
        name(file.name.replace(/\.pdf$/i, '') + '-downly.pdf');
        let initial = added;
        try {
          const restored = restoreDraft(fingerprint, added);
          if (restored) {
            initial = restored;
            mark(true);
          }
        } catch {
          fail('Draft unavailable. Opened the original.');
        }
        set(initial);
        if (mode === 'Signature') sign(true);
        requestAnimationFrame(() => fit(initial[0]));
      } else {
        commit([...pages, ...added], pages.length);
        go(pages.length);
      }
    });
  }
  const scanTargets = pages.flatMap((v, i) =>
    v.src >= 0 && !v.items.some((a) => a.ocr || a.kind === 'Text') ? [i] : [],
  );
  function scan(indices: number[]) {
    job('Preparing OCR…', async (signal) => {
      const next = pages.slice();
      let found = 0;
      for (const [offset, index] of indices.entries()) {
        const page = pages[index];
        progress(
          'Recognizing page ' +
            (index + 1) +
            ' (' +
            (offset + 1) +
            ' of ' +
            indices.length +
            ')…',
        );
        const items = await recognize(
          sources[page.src],
          page,
          language,
          signal,
          (s) =>
            progress(
              'Page ' + (offset + 1) + ' of ' + indices.length + ' · ' + s,
            ),
        );
        found += items.length;
        next[index] = {
          ...page,
          items: [...page.items, ...items.map((a) => ({ ...a, id: uid() }))],
        };
      }
      if (signal.aborted) return;
      if (!found) throw Error('No additional text recognized. Try Add Text.');
      commit(next);
      choose('Edit Text');
      select('');
    });
  }
  function reviewOCR() {
    const candidates = pages.flatMap((v, index) =>
      v.items
        .filter(
          (a) => !a.deleted && a.confidence != null && a.confidence < 0.85,
        )
        .map((a) => ({ index, a })),
    );
    const pos = candidates.findIndex(
      (v) => v.index === current && v.a.id === id,
    );
    const target = candidates[(pos + 1) % candidates.length];
    if (!target) return;
    go(target.index);
    choose('Edit Text');
    select(target.a.id);
    requestAnimationFrame(() =>
      area.current
        ?.querySelector('.chosen')
        ?.scrollIntoView({ block: 'center' }),
    );
  }
  function apply(list = pages) {
    if (
      list.some((v) =>
        v.items.some((a) => a.kind === 'Redact' && !a.deleted),
      ) &&
      !confirm(
        'Redaction permanently rebuilds ALL pages as images. Searchable text, fields, links, metadata and signatures will be lost. Check every marked region before sharing. Continue?',
      )
    )
      return;
    job('Applying edits and verifying PDF…', async (signal) => {
      const response = await request(
        {
          action: 'export',
          files: sources.map(names),
          pages: list.map((v) => ({
            ...v,
            items: v.items.filter((a) => a.edited || !/^\d+$/.test(a.id)),
          })),
          flatten,
        },
        signal,
      );
      progress('Opening verified output…');
      const blob = await response.blob();
      const js = await import('pdfjs-dist');
      const check = await js.getDocument({ data: await blob.arrayBuffer() })
        .promise;
      if (check.numPages !== list.length)
        throw Error('Export page count mismatch');
      await check.loadingTask.destroy();
      if (signal.aborted) return;
      if (result) URL.revokeObjectURL(result);
      whole(list === pages);
      output(URL.createObjectURL(blob));
      track('pdf_edit','export');
    });
  }
  function checkpoint() {
    if (
      !confirm(
        'Save edits including added pictures and signatures in this tab until it closes? Reopen the same PDF in this tab to restore.',
      )
    )
      return;
    try {
      saveDraft(sources[0].fingerprint, pages);
      alert('Draft saved in this tab.');
    } catch {
      fail(
        'Draft exceeds browser storage or storage is disabled. Download instead.',
      );
    }
  }
  function insert(v: Page) {
    if (pages.length >= 300) {
      fail('Maximum 300 pages');
      return;
    }
    const next = pages.slice();
    next.splice(current + 1, 0, {
      ...v,
      key: uid(),
      items: v.items.map((a) =>
        a.kind === 'Field' && !/^\d+$/.test(a.id)
          ? { ...a, name: a.name + '-' + uid().slice(0, 6) }
          : a,
      ),
    });
    commit(next, current + 1);
    go(current + 1);
  }
  function stamp(numbers: boolean) {
    const text = numbers ? '' : prompt('Watermark text');
    if (!numbers && !text) return;
    commit(
      pages.map((v, i) => ({
        ...v,
        items: [
          ...v.items,
          {
            kind: 'Text',
            id: uid(),
            x: 0,
            y: numbers ? v.h - 32 : v.h / 2,
            w: v.w,
            h: 36,
            size: numbers ? 11 : 25,
            opacity: numbers ? 1 : 0.24,
            text: numbers ? String(i + 1) : text!,
            align: 'center',
          },
        ],
      })),
    );
  }
  function nextMatch() {
    for (let offset = 1; offset <= pages.length; offset++) {
      const i = (current + offset) % pages.length;
      if (
        pages[i].items.some(
          (a) =>
            !a.deleted && a.text?.toLowerCase().includes(query.toLowerCase()),
        )
      ) {
        go(i);
        return;
      }
    }
    fail('No matches');
  }
  useEffect(() => {
    function leave(e: BeforeUnloadEvent) {
      if (dirty) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    function key(e: KeyboardEvent) {
      if (busy || signature || !p) return;
      if (e.key === 'Escape') {
        select('');
        choose('Select');
        return;
      }
      const cmd = e.metaKey || e.ctrlKey,
        k = e.key.toLowerCase();
      if (
        (e.target as HTMLElement).matches(
          'textarea,input,select,[contenteditable]',
        ) &&
        !(cmd && k === 's')
      )
        return;
      if (cmd) {
        const commands: Record<string, () => void> = {
          z: () => travel(!e.shiftKey),
          y: () => travel(false),
          s: () => apply(),
          c: () => {
            clip.current = item || null;
          },
          v: () => copy(clip.current),
          d: () => copy(item),
          f: () => find.current?.focus(),
          '+': () => zoomBy(0.15),
          '=': () => zoomBy(0.15),
          '-': () => zoomBy(-0.15),
        };
        if (commands[k]) {
          e.preventDefault();
          commands[k]();
        }
      } else if (
        k === 'delete' &&
        item &&
        !item.readOnly &&
        item.kind !== 'Locked'
      )
        change({ ...item, deleted: true });
    }
    function navigate(e: MouseEvent) {
      const link = (e.target as Element).closest('a');
      if (
        dirty &&
        link &&
        link.target !== '_blank' &&
        !link.hasAttribute('download') &&
        !e.metaKey &&
        !e.ctrlKey &&
        !confirm('Leave without downloading your changes?')
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    }
    document.addEventListener('click', navigate, true);
    window.addEventListener('beforeunload', leave);
    window.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('click', navigate, true);
      window.removeEventListener('beforeunload', leave);
      window.removeEventListener('keydown', key);
    };
  });
  return (
    <main className="pdf-editor">
      <input
        hidden
        type="file"
        ref={pdf}
        accept="application/pdf,.pdf"
        aria-label="Choose PDF"
        onChange={(e) => {
          open(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <input
        hidden
        ref={image}
        type="file"
        aria-label="Choose image"
        accept="image/png,image/jpeg,image/webp"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          try {
            const img = await picture(f);
            if (item?.kind === 'Image') change({ ...item, data: img.data });
            else add({ ...img, id: uid(), kind: 'Image', x: 40, y: 40 });
          } catch {
            fail('Choose a JPG, PNG or WebP up to 8 MB and 20 megapixels.');
          }
        }}
      />
      {busy && (
        <div
          className="fixed inset-0 z-[80] bg-black/70 flex flex-col sm:flex-row items-center justify-center gap-3 p-5 text-center wrap-anywhere"
          role="status"
        >
          <LoaderCircle className="animate-spin" />
          {busy}
          <button onClick={() => abort.current?.abort()}>Cancel</button>
        </div>
      )}
      {error && (
        <div role="alert" className="bg-rose-950 p-3 text-center">
          {error} <button onClick={() => fail('')}>Dismiss</button>
        </div>
      )}
      {!p ? (
        <section className="landing bg-grid-pattern">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/5 px-4 py-2 text-emerald-300">
            <FilePenLine size={16} /> Downly PDF tools
          </div>
          <h1 className="font-black tracking-tight text-5xl md:text-7xl my-6">
            {title}{' '}
            <span className="bg-gradient-to-r from-emerald-400 via-emerald-300 to-teal-400 bg-clip-text text-transparent">
              Online
            </span>
          </h1>
          <p className="text-lg text-slate-400 px-5">
            {description ||
              'Edit text, add images, sign documents and customize your PDFs with Downly.'}
          </p>
          <div
            className="drop glass-panel"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              open(e.dataTransfer.files[0]);
            }}
          >
            <FileUp
              size={44}
              strokeWidth={1.4}
              className="mx-auto mb-6 text-emerald-300"
            />
            <button
              className="primary"
              disabled={!hydrated}
              onClick={() => pdf.current?.click()}
            >
              Upload PDF File
            </button>
            <p className="mt-4 text-slate-300">or drop your PDF here</p>
            <p className="text-slate-500 mt-2">PDF · Up to 20 MB · 300 pages</p>
          </div>
          <p className="max-w-xl mx-auto px-6 leading-6 text-slate-400">
            <ShieldCheck className="inline mr-2 text-emerald-400" size={18} />
            Your files and PDF passwords stay in this browser. Editing and OCR
            run on your device. Download your work before closing this tab.{' '}
            <a
              className="underline"
              href="/pdf-licenses/index.txt"
              target="_blank"
              rel="noopener noreferrer"
            >
              Software notices
            </a>
          </p>
        </section>
      ) : (
        <div className="workspace">
          <div className="bar">
            <button onClick={() => location.reload()}>New PDF</button>
            {sources.length === 1 && (
              <button onClick={checkpoint}>Save tab draft</button>
            )}
            <button
              aria-label="Undo"
              disabled={!history.length}
              onClick={() => travel(true)}
            >
              <Undo2 />
            </button>
            <button
              aria-label="Redo"
              disabled={!future.length}
              onClick={() => travel(false)}
            >
              <Redo2 />
            </button>
            <button aria-label="Zoom out" onClick={() => zoomBy(-0.15)}>
              <ZoomOut />
            </button>
            {Math.round(zoom * 100)}%
            <button aria-label="Zoom in" onClick={() => zoomBy(0.15)}>
              <ZoomIn />
            </button>
            <button
              title="Fit to width"
              onClick={() => {
                fit();
                go(current);
              }}
            >
              <Maximize /> Fit
            </button>
            <input
              ref={find}
              placeholder="Search text"
              aria-label="Search"
              value={query}
              onChange={(e) => search(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') nextMatch();
              }}
            />
            <button
              aria-label="Next match"
              disabled={!query}
              onClick={nextMatch}
            >
              <Search />
            </button>
            <label className="ml-auto">
              <input
                type="checkbox"
                checked={flatten}
                onChange={(e) => {
                  bake(e.target.checked);
                  clear();
                }}
              />{' '}
              Flatten forms
            </label>
            <button className="primary" onClick={() => apply()}>
              Apply Changes
            </button>
            {result && (
              <a href={result} target="_blank" rel="noopener noreferrer">
                Preview export
              </a>
            )}
            {result && (
              <a
                className="primary"
                href={result}
                download={fileName}
                onClick={() => {
                  track('save_click','pdf'); if (fullExport) mark(false);
                }}
              >
                Download PDF
              </a>
            )}
          </div>
          <div className="bar">
            {tools.map((t) => (
              <button
                key={t}
                aria-pressed={tool === t}
                onClick={() => {
                  select('');
                  if (t === 'Signature') sign(true);
                  else if (t === 'Images') image.current?.click();
                  else choose(t);
                }}
              >
                {t}
              </button>
            ))}
            {Object.entries(groups).map(([label, values]) => (
              <select
                key={label}
                aria-label={label}
                value={values.includes(tool) ? tool : ''}
                onChange={(e) => {
                  choose(e.target.value);
                  select('');
                }}
              >
                <option value="" disabled>
                  {label}
                </option>
                {values.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            ))}
            <select
              aria-label="OCR language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              <option value="eng">English</option>
              <option value="spa">Español</option>
              <option value="hin">हिन्दी</option>
            </select>
            <button
              disabled={p.src < 0 || p.items.some((a) => a.ocr)}
              onClick={() => scan([current])}
            >
              <ScanText /> OCR page
            </button>
            {scanTargets.length > 1 && (
              <button onClick={() => scan(scanTargets.slice(0, 10))}>
                OCR scans ({Math.min(10, scanTargets.length)})
              </button>
            )}
            {pages.some((v) =>
              v.items.some(
                (a) =>
                  !a.deleted && a.confidence != null && a.confidence < 0.85,
              ),
            ) && <button onClick={reviewOCR}>Review uncertain OCR</button>}
          </div>
          {item ? (
            <Controls
              a={item}
              update={(a) => change(a)}
              duplicate={() => copy(item)}
              remove={() => change({ ...item, deleted: true })}
              replace={() => image.current?.click()}
              front={() =>
                update({
                  ...p,
                  items: [...p.items.filter((v) => v !== item), item],
                })
              }
            />
          ) : (
            <div className="hint">
              {tool === 'Whiteout'
                ? 'Whiteout only hides content. Use Redact for permanent removal.'
                : tool === 'Redact'
                  ? 'Mark an area and resize it. Export converts every page to an image.'
                  : !p.items.some((a) => a.kind === 'Text') && p.src >= 0
                    ? 'No editable text detected. Try OCR page.'
                    : tool === 'Edit Text'
                      ? 'Click a text run to edit. Fonts and wrapping are approximate. Orange outlines indicate uncertain OCR.'
                      : tool === 'Select'
                        ? 'Select an object to move, resize or edit it.'
                        : tool === 'Draw'
                          ? 'Drag on the page to draw.'
                          : tool === 'Eraser'
                            ? 'Click a drawing to remove it.'
                            : 'Click to place ' + tool}
            </div>
          )}
          <div className="flex min-h-0 flex-1">
            <aside>
              <strong>
                {current + 1} / {pages.length}
              </strong>
              {p.dimensions && (
                <span>Export {p.dimensions.join(' × ')} pt</span>
              )}
              <div className="thumbs">
                {pages.map((v, i) => (
                  <button
                    key={v.key}
                    draggable
                    aria-label={'Page ' + (i + 1)}
                    aria-pressed={current === i}
                    onClick={() => go(i)}
                    onDragStart={() => (drag.current = i)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      const next = pages.slice();
                      next.splice(i, 0, ...next.splice(drag.current, 1));
                      commit(next, i);
                      go(i);
                    }}
                  >
                    <Sheet
                      page={v}
                      index={i}
                      source={sources[v.src]}
                      zoom={Math.min(86 / width(v), 108 / height(v))}
                    />
                    {i + 1}
                  </button>
                ))}
              </div>
              <select
                aria-label="Page actions"
                value=""
                onChange={(e) => {
                  const action = e.target.value;
                  if (action === 'Rotate')
                    update({ ...p, r: (p.r + 90) % 360 });
                  if (action === 'Delete page' && pages.length > 1) {
                    commit(pages.filter((v) => v !== p));
                    select('');
                  }
                  if (action === 'Duplicate page') insert(p);
                  if (action === 'Blank page')
                    insert({ ...p, items: [], src: -1, r: 0, crop: undefined });
                  if (action === 'Merge PDF') pdf.current?.click();
                  if (action === 'Number pages') stamp(true);
                  if (action === 'Watermark') stamp(false);
                  if (action === 'Extract pages') {
                    const list = prompt(
                      'Page numbers separated by commas',
                      String(current + 1),
                    )
                      ?.split(',')
                      .map((n) => pages[Number(n) - 1]);
                    if (
                      list?.length &&
                      list.every(Boolean) &&
                      list.length <= 300
                    )
                      apply(list);
                    else if (list) fail('Check page numbers.');
                  }
                  if (action === 'Resize page') {
                    const values = prompt(
                      'Export width, height in points (before rotation)',
                      [p.w, p.h].join(','),
                    )
                      ?.split(',')
                      .map(Number);
                    if (
                      values?.length === 2 &&
                      values.every((n) => n >= 20 && n <= 5000)
                    )
                      update({ ...p, dimensions: values, crop: undefined });
                  }
                  if (action === 'Crop page') {
                    const values = prompt(
                      'Left, top, width, height in points (before rotation)',
                      [0, 0, p.w, p.h].join(','),
                    )
                      ?.split(',')
                      .map(Number);
                    if (values?.length === 4) {
                      const [x, y, w, h] = values;
                      update({
                        ...p,
                        crop: { x, y, w, h },
                        dimensions: undefined,
                      });
                    }
                  }
                  if (action === 'Reset crop')
                    update({ ...p, crop: undefined, dimensions: undefined });
                }}
              >
                <option disabled value="">
                  Page tools
                </option>
                {[
                  'Rotate',
                  'Duplicate page',
                  'Delete page',
                  'Blank page',
                  'Merge PDF',
                  'Extract pages',
                  'Crop page',
                  'Resize page',
                  'Reset crop',
                  'Number pages',
                  'Watermark',
                ].map((s) => (
                  <option
                    key={s}
                    disabled={s === 'Delete page' && pages.length === 1}
                  >
                    {s}
                  </option>
                ))}
              </select>
            </aside>
            <div
              className="pages"
              ref={area}
              onScroll={(e) => {
                const el = e.currentTarget,
                  b = el.getBoundingClientRect();
                const i = Array.from(el.children).findIndex(
                  (c) =>
                    c.getBoundingClientRect().bottom >
                    b.top + Math.min(100, b.height / 3),
                );
                if (i >= 0 && i !== current) {
                  focus(i);
                  select('');
                }
              }}
            >
              {pages.map((v, i) => (
                <Sheet
                  key={v.key}
                  page={v}
                  index={i}
                  source={sources[v.src]}
                  zoom={zoom}
                  selected={i === current ? id : ''}
                  tool={tool}
                  query={query}
                  select={(s) => {
                    focus(i);
                    select(s);
                  }}
                  place={(x, y) => place(x, y, i)}
                  change={(a) => change(a, i)}
                  add={(a) => add(a, i)}
                />
              ))}
            </div>
          </div>
          {signature && (
            <Signature
              close={() => sign(false)}
              insert={(data) => {
                sign(false);
                add({
                  id: uid(),
                  kind: 'Image',
                  data,
                  x: 40,
                  y: 40,
                  w: 180,
                  h: 54,
                });
              }}
            />
          )}
        </div>
      )}
    </main>
  );
}

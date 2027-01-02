/* Local blob and data previews must never go through an image optimization server. */
/* eslint-disable @next/next/no-img-element */
'use client';
import { track } from '@/lib/analytics';
import { useHydrated } from './useHydrated';
import { useEffect, useRef, useState } from 'react';
import { UploadCloud, Camera, GripVertical } from 'lucide-react';
import { bySlug, type Tool } from './catalog';
import {
  bytes,
  defaults,
  ensure,
  formats,
  limits,
  multiple,
  office,
  steps,
  validate,
  type Output,
  type Point,
  type Settings,
  type Tile,
} from './options';
import css from './Workspace.module.css';

const positions = [
  'Top left',
  'Top center',
  'Top right',
  'Center',
  'Bottom left',
  'Bottom center',
  'Bottom right',
];
const languages = {
  en: 'English',
  hi: 'Hindi',
  es: 'Spanish',
  fr: 'French',
  de: 'German',
  it: 'Italian',
  ja: 'Japanese',
  pt: 'Portuguese',
};
const recipeKey = 'downly-pdf-workflows-1';
type Recipe = { chain: string[]; settings: Settings };
function move<T>(values: T[], from: number, to: number) {
  if (from < 0 || to < 0 || to >= values.length || from >= values.length)
    return values;
  const result = values.slice();
  result.splice(to, 0, ...result.splice(from, 1));
  return result;
}
function TextChanges({ text, other }: { text: string; other: string }) {
  const otherLines = new Set(other.split('\n'));
  return (
    <pre>
      {text.split('\n').map((line, i) => (
        <span
          key={i}
          className={
            otherLines.has(line) ? '' : 'bg-amber-300/20 text-amber-100'
          }
        >
          {line}
          {'\n'}
        </span>
      ))}
    </pre>
  );
}

export default function Workspace({ tool }: { tool: Tool }) {
  const { slug } = tool;
  const [files, setFiles] = useState<File[]>([]),
    [tiles, setTiles] = useState<Tile[]>([]),
    [options, setOptions] = useState<Settings>(defaults),
    [corners, adjust] = useState<Point[]>([]),
    [logo, setLogo] = useState<File>();
  const [pendingFiles, stageFiles] = useState<File[]>([]);
  const [busy, status] = useState(''),
    [error, fail] = useState(''),
    [result, done] = useState<Output>(),
    [url, setUrl] = useState(''),
    [chain, order] = useState([
      'merge-pdf',
      'compress-pdf',
      'watermark-pdf',
      'protect-pdf',
    ]),
    [saved, recipes] = useState<Record<string, Recipe>>({});
  const hydrated = useHydrated();
  const pick = useRef<HTMLInputElement>(null),
    job = useRef<AbortController | null>(null),
    drag = useRef(-1),
    corner = useRef(-1),
    origin = useRef<Point | null>(null);
  const workflow = slug === 'pdf-workflow',
    org = slug === 'organize-pdf',
    scan = slug === 'scan-to-pdf',
    crop = slug === 'crop-pdf',
    multi = multiple.includes(slug);
  useEffect(() => () => job.current?.abort(), []);
  useEffect(() => {
    if (!result?.file) return;
    const href = URL.createObjectURL(result.file);
    setUrl(href);
    return () => URL.revokeObjectURL(href);
  }, [result]);
  useEffect(() => {
    if (workflow) {
      try {
        recipes(JSON.parse(localStorage.getItem(recipeKey) || '{}'));
      } catch {
        fail('Saved workflows unavailable.');
      }
    }
  }, [workflow]);
  async function run(
    label: string,
    task: (signal: AbortSignal, report: (s: string) => void) => Promise<void>,
  ) {
    if (job.current) return;
    const control = new AbortController();
    job.current = control;
    const { signal } = control;
    const timer = setTimeout(
      () => control.abort('Processing timed out. Try a smaller file.'),
      slug === 'translate-pdf' || options.method === 'Browser AI'
        ? 600000
        : office.includes(slug)
          ? 300000
          : 120000,
    );
    const report = (s: string) => {
      if (!signal.aborted) status(s);
    };
    done(undefined);
    setUrl('');
    fail('');
    status(label);
    try {
      await Promise.race([
        task(signal, report),
        new Promise<never>((_, reject) =>
          signal.addEventListener(
            'abort',
            () =>
              reject(
                Error(
                  typeof signal.reason === 'string'
                    ? signal.reason
                    : 'Cancelled.',
                ),
              ),
            { once: true },
          ),
        ),
      ]);
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Cannot process this file.');
      control.abort();
    } finally {
      clearTimeout(timer);
      job.current = null;
      stageFiles([]);
      status('');
    }
  }
  function add(incoming: File[]) {
    if (!incoming.length || busy || job.current) return;
    // Show the selection immediately. Only validated files can enter the workspace.
    stageFiles(incoming);
    void run('Checking files…', async (signal, report) => {
      const next = multi ? [...files, ...incoming] : incoming;
      ensure(multi || next.length === 1, 'Choose one file.');
      validate(next, slug);
      if (slug === 'compare-pdf') ensure(next.length <= 2, 'Select two files.');
      const { preview } = await import('./media');
      const data = await preview(incoming, slug, signal, report);
      signal.throwIfAborted();
      const updated = multi
        ? [
            ...tiles,
            ...data.tiles.map((t) => ({ ...t, file: t.file + files.length })),
          ]
        : data.tiles;
      ensure(updated.length <= 100, 'Use up to 100 pages.');
      setFiles(next);
      setTiles(updated);
      adjust(data.corners);
    });
  }
  function process() {
    track('tool_usage','pdf');
    void run('Starting ' + tool.name + '…', async (signal, progress) => {
      if (slug === 'translate-pdf' || options.method === 'Browser AI') {
        status('Checking local model availability…');
      }
      const { processFiles } = await import('./engine');
      signal.throwIfAborted();
      const output = await processFiles({
        slug,
        files,
        options,
        logo,
        corners,
        tiles,
        steps: chain,
        signal,
        progress,
      });
      signal.throwIfAborted();
      done(output);
      track('pdf_result',tool.group===3?'conversion':'document');
    });
  }
  function change(key: string, value: string) {
    setOptions((prev) => ({ ...prev, [key]: value }));
    done(undefined);
  }
  function input(k: string, label: string, type = 'text', min = 0, max = 9999) {
    return (
      <label key={k}>
        {label}
        <input
          type={type}
          min={min}
          max={max}
          autoComplete={type === 'password' ? 'new-password' : 'off'}
          value={options[k] || ''}
          onChange={(e) => change(k, e.target.value)}
        />
      </label>
    );
  }
  function select(
    k: string,
    label: string,
    values: string[] | Record<string, string>,
  ) {
    return (
      <label>
        {label}
        <select value={options[k]} onChange={(e) => change(k, e.target.value)}>
          {(Array.isArray(values)
            ? values.map((v) => [v, v])
            : Object.entries(values)
          ).map(([v, l]) => (
            <option value={v} key={v}>
              {l}
            </option>
          ))}
        </select>
      </label>
    );
  }
  function settings(s: string) {
    switch (s) {
      case 'split-pdf':
        return (
          <>
            {select('split', 'Split by', [
              'Individual pages',
              'Ranges',
              'Interval',
            ])}
            {options.split === 'Ranges'
              ? input('pages', 'Ranges, e.g. 1-3,4-6')
              : options.split === 'Interval'
                ? input('interval', 'Pages per file', 'number', 1, 100)
                : null}
          </>
        );
      case 'rotate-pdf':
        return (
          <>
            {select('angle', 'Clockwise degrees', ['90', '180', '270'])}
            {input('pages', 'Pages, e.g. 1,3-5 (blank for all)')}
          </>
        );
      case 'crop-pdf':
        return ['top', 'right', 'bottom', 'left'].map((k) =>
          input(k, k + ' margin (%)', 'number', 0, 99),
        );
      case 'compress-pdf':
        return select('level', 'Compression', ['Low', 'Recommended', 'High']);
      case 'pdf-to-jpg':
        return select('resolution', 'Render scale', {
          '1': '1×',
          '2': '2×',
          '3': '3×',
        });
      case 'jpg-to-pdf':
      case 'scan-to-pdf':
        return (
          <>
            {scan &&
              select('enhance', 'Enhancement', [
                'Original',
                'Contrast',
                'Black and white',
              ])}
            {select('paper', 'Paper', ['A4', 'Letter', 'Image'])}
            {select('orientation', 'Orientation', [
              'Auto',
              'Portrait',
              'Landscape',
            ])}
            {input('margin', 'Margin (points)', 'number', 0, 200)}
          </>
        );
      case 'page-numbers':
        return (
          <>
            {input('format', 'Format · {n} and {total}')}
            {input('start', 'Start at', 'number')}
            {select('numberPosition', 'Placement', positions)}
            {select('font', 'Typeface', ['Helvetica', 'Courier', 'Times'])}
          </>
        );
      case 'watermark-pdf':
        return (
          <>
            {select('mode', 'Watermark', ['Text', 'Image'])}
            {options.mode === 'Text' ? (
              <>
                {input('mark', 'Text')}
                {input('size', 'Size (points)', 'number', 4, 200)}
              </>
            ) : (
              <label>
                Image (PNG, JPG or WebP)
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => {
                    setLogo(e.target.files?.[0]);
                    done(undefined);
                  }}
                />
              </label>
            )}
            {select('position', 'Position', positions)}
            {input('opacity', 'Opacity (%)', 'number', 1, 100)}
            {input('tilt', 'Angle (degrees)', 'number', -360, 360)}
          </>
        );
      case 'unlock-pdf':
        return input('password', 'Current PDF password', 'password');
      case 'protect-pdf':
        return (
          <>
            {input('password', 'New password (10+ characters)', 'password')}
            {input('confirm', 'Confirm password', 'password')}
          </>
        );
      case 'html-to-pdf':
        return (
          <>
            <label className="col-span-full">
              Paste HTML
              <textarea
                rows={5}
                maxLength={2000000}
                value={options.html || ''}
                onChange={(e) => change('html', e.target.value)}
              />
            </label>
            {input(
              'url',
              'Or an https://en.wikipedia.org/wiki/ article URL (overrides file and text)',
              'url',
            )}
            <p>
              URL mode sends only the article title to Wikipedia. Its servers
              see your request. Other sites are not supported.
            </p>
          </>
        );
      case 'translate-pdf':
        return (
          <>
            {select('source', 'From', languages)}
            {select('target', 'To', languages)}
            <p>
              English to Hindi, Spanish or French and Hindi to English download
              a local model from Hugging Face on first use (up to 200 MB). Other
              pairs require browser translation support. Text stays on this
              device. Use OCR first for scanned pages.
            </p>
          </>
        );
      case 'summarize-pdf':
        return (
          <>
            {select('summary', 'Output', [
              'Short summary',
              'Detailed summary',
              'Key points',
              'Chapter-wise',
              'Questions and answers',
            ])}
            {options.summary === 'Questions and answers' &&
              input('question', 'Question in the document language')}
            {!['Questions and answers', 'Chapter-wise'].includes(
              options.summary,
            ) && (
              <>
                {select('method', 'Method', [
                  'Local passage ranking',
                  'Browser AI',
                ])}
                {options.method === 'Browser AI' &&
                  select('source', 'Document language', {
                    en: 'English',
                    hi: 'Hindi',
                  })}
              </>
            )}
            <p>
              Passage ranking, chapters and answers quote the original text.
              Browser AI downloads a model from Hugging Face on first use (up to
              200 MB). Detailed English summaries include generated text and
              source context. Other AI modes select original sentences. AI may
              make mistakes. Verify the output against your PDF.
            </p>
          </>
        );
    }
  }
  function reorder(from: number, to: number) {
    done(undefined);
    if (org) setTiles(move(tiles, from, to));
    else {
      const ids = move(
        files.map((_, i) => i),
        from,
        to,
      );
      setFiles(ids.map((i) => files[i]));
      setTiles(tiles.map((t) => ({ ...t, file: ids.indexOf(t.file) })));
    }
  }
  function handles(
    i: number,
    n: number,
    sort: (i: number, j: number) => void,
    remove: () => void,
  ) {
    return (
      <div className={css.row}>
        <button
          type="button"
          aria-label={'Move earlier ' + (i + 1)}
          disabled={i === 0}
          onClick={() => sort(i, i - 1)}
        >
          ↑
        </button>
        <button
          aria-label={'Move later ' + (i + 1)}
          disabled={i === n - 1}
          onClick={() => sort(i, i + 1)}
        >
          ↓
        </button>
        <button onClick={remove}>Remove</button>
      </div>
    );
  }
  function draggable(i: number, sort: (i: number, j: number) => void) {
    return {
      draggable: true,
      onDragStart: () => (drag.current = i),
      onDragOver: (e: React.DragEvent) => e.preventDefault(),
      onDrop: (e: React.DragEvent) => {
        e.preventDefault();
        sort(drag.current, i);
        drag.current = -1;
      },
    };
  }
  function point(e: React.PointerEvent): Point {
    const b = e.currentTarget.getBoundingClientRect(),
      part = (v: number) => Math.max(0, Math.min(100, Math.round(v * 100)));
    return [
      part((e.clientX - b.left) / b.width),
      part((e.clientY - b.top) / b.height),
    ];
  }
  function saveRecipe() {
    try {
      const name = prompt('Workflow name')?.trim();
      if (!name) return;
      const values = {
        ...saved,
        [name]: {
          chain,
          settings: Object.fromEntries(
            Object.keys(defaults).map((k) => [k, options[k]]),
          ),
        },
      };
      localStorage.setItem(recipeKey, JSON.stringify(values));
      recipes(values);
    } catch {
      fail('This browser does not allow workflow storage.');
    }
  }
  const sorted = org
    ? tiles
    : files.map((_, file) => tiles.find((t) => t.file === file));
  const accept = formats[slug] || '.pdf';
  return (
    <div className={css.panel}>
      {!busy && !result && (
        <>
          <section
            className={css.drop}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              add(Array.from(e.dataTransfer.files));
            }}
          >
            <UploadCloud size={36} className="mx-auto mb-4 text-emerald-300" />
            <input
              ref={pick}
              type="file"
              style={{ display: 'none' }}
              accept={accept}
              multiple={multi}
              onChange={(e) => {
                add(Array.from(e.target.files || []));
                e.target.value = '';
              }}
            />
            <button
              className={css.primary}
              disabled={!hydrated}
              onClick={() => pick.current?.click()}
            >
              {multi && files.length ? 'Add files' : 'Select File'}
            </button>
            {scan && (
              <label>
                <Camera className="inline" size={18} /> Use camera
                <input
                  type="file"
                  style={{ display: 'none' }}
                  disabled={!hydrated}
                  capture="environment"
                  accept="image/*"
                  onChange={(e) => add(Array.from(e.target.files || []))}
                />
              </label>
            )}
            <p className="mt-3">or drop {accept.replaceAll(',', ', ')} here</p>
            <p className="mt-1 text-xs text-zinc-400">{limits}</p>
          </section>
          {office.includes(slug) && (
            <p className="mb-4 text-amber-200">
              Desktop recommended. The local LibreOffice engine downloads about
              80 MB on first conversion. Use trusted documents only.{' '}
              {slug === 'pdf-to-pdfa' &&
                'An additional 30 MB loads for local veraPDF validation.'}
            </p>
          )}
          {sorted.length > 0 && (
            <section className="space-y-3">
              {sorted.map((t, i) => {
                const f = files[t?.file ?? i];
                return (
                  <div key={i} className={css.row} {...draggable(i, reorder)}>
                    {multi && <GripVertical size={16} />}
                    {t && !crop && !scan && (
                      <img
                        src={t.url}
                        alt={'Preview ' + (i + 1)}
                        width={60}
                        height={80}
                        style={{ transform: 'rotate(' + t.angle + 'deg)' }}
                        className="h-20 object-contain"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      {f.name}
                      <p className="text-xs text-zinc-400">
                        {bytes(f.size)}
                        {org && t ? ' · page ' + (t.page + 1) : ''}
                      </p>
                    </div>
                    {multi &&
                      handles(i, sorted.length, reorder, () => {
                        if (org) setTiles(tiles.filter((_, j) => j !== i));
                        else {
                          setFiles(files.filter((_, j) => i !== j));
                          setTiles(
                            tiles
                              .filter((x) => x.file !== i)
                              .map((x) => ({
                                ...x,
                                file: x.file > i ? x.file - 1 : x.file,
                              })),
                          );
                        }
                      })}
                    {org && t && (
                      <div className={css.row}>
                        <button
                          onClick={() =>
                            setTiles(
                              tiles.map((x, j) =>
                                i === j
                                  ? { ...x, angle: (x.angle + 90) % 360 }
                                  : x,
                              ),
                            )
                          }
                        >
                          Rotate
                        </button>
                        <button
                          onClick={() =>
                            setTiles([
                              ...tiles.slice(0, i),
                              t,
                              ...tiles.slice(i),
                            ])
                          }
                        >
                          Duplicate
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
              {!multi && tiles.length > 1 && (
                <div className="flex gap-2 overflow-auto">
                  {tiles.slice(1).map((t) => (
                    <img
                      key={t.page}
                      src={t.url}
                      width={55}
                      height={80}
                      alt={'Page ' + (t.page + 1)}
                    />
                  ))}
                </div>
              )}
              {(scan || crop) && tiles[0] && (
                <div
                  className="relative mx-auto w-fit max-w-full touch-none select-none"
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    const p = point(e);
                    origin.current = p;
                    corner.current = corners.reduce(
                      (best, c, i) =>
                        Math.hypot(c[0] - p[0], c[1] - p[1]) <
                        Math.hypot(
                          corners[best][0] - p[0],
                          corners[best][1] - p[1],
                        )
                          ? i
                          : best,
                      0,
                    );
                  }}
                  onPointerMove={(e) => {
                    const a = origin.current;
                    if (!a) return;
                    const b = point(e);
                    if (scan)
                      adjust(
                        corners.map((c, i) => (i === corner.current ? b : c)),
                      );
                    else
                      setOptions({
                        ...options,
                        left: String(Math.min(a[0], b[0])),
                        right: String(100 - Math.max(a[0], b[0])),
                        top: String(Math.min(a[1], b[1])),
                        bottom: String(100 - Math.max(a[1], b[1])),
                      });
                  }}
                  onLostPointerCapture={() => (origin.current = null)}
                >
                  <img
                    draggable={false}
                    alt="Adjust document boundaries"
                    className="max-h-[55vh]"
                    src={tiles[0].url}
                  />
                  {scan ? (
                    <svg
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                      className="absolute inset-0 h-full w-full"
                    >
                      <polygon
                        points={corners.map((p) => p.join(',')).join(' ')}
                        stroke="#059669"
                        fill="#5de2b52a"
                        strokeWidth=".7"
                      />
                      {corners.map(([x, y], i) => (
                        <circle
                          key={i}
                          cx={x}
                          cy={y}
                          r={2}
                          fill="#065f46"
                          stroke="white"
                          strokeWidth=".5"
                        />
                      ))}
                    </svg>
                  ) : (
                    <div
                      className="absolute border-2 border-emerald-600 bg-emerald-400/15"
                      style={{
                        inset:
                          [
                            options.top,
                            options.right,
                            options.bottom,
                            options.left,
                          ].join('% ') + '%',
                      }}
                    />
                  )}
                </div>
              )}
            </section>
          )}
          <p className="my-4 text-zinc-300">{tool.hint}</p>
          {workflow ? (
            <>
              <div className={css.row}>
                {steps
                  .filter((s) => !chain.includes(s))
                  .map((s) => (
                    <button key={s} onClick={() => order([...chain, s])}>
                      + {bySlug(s)?.name}
                    </button>
                  ))}
              </div>
              {chain.map((s, i) => {
                const sort = (a: number, b: number) => order(move(chain, a, b));
                return (
                  <section key={s} {...draggable(i, sort)}>
                    <div className={css.row}>
                      <GripVertical size={16} />
                      <strong className="mr-auto">
                        {i + 1}. {bySlug(s)?.name}
                      </strong>
                      {handles(i, chain.length, sort, () =>
                        order(chain.filter((v) => v !== s)),
                      )}
                    </div>
                    <p className="mt-2 text-zinc-400">{bySlug(s)?.hint}</p>
                    {settings(s) && <fieldset>{settings(s)}</fieldset>}
                  </section>
                );
              })}
              <div className={css.row}>
                <button onClick={saveRecipe}>Save workflow locally</button>
                {Object.entries(saved).map(([name, r]) => (
                  <button
                    key={name}
                    onClick={() => {
                      order(r.chain);
                      setOptions({ ...defaults, ...r.settings });
                      setLogo(undefined);
                    }}
                  >
                    Load {name}
                  </button>
                ))}
              </div>
              <p>Reattach images and enter passwords each time.</p>
            </>
          ) : (
            settings(slug) && <fieldset>{settings(slug)}</fieldset>
          )}
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <button className={css.primary} onClick={process}>
              {workflow
                ? 'Run workflow'
                : slug === 'pdf-to-pdfa'
                  ? 'Convert and validate'
                  : tool.name}
            </button>
            <span className="text-xs text-zinc-400">
              Local processing ·{' '}
              <a className="underline" href="/pdf-licenses/index.txt">
                Software notices
              </a>
            </span>
          </div>
        </>
      )}
      {busy && (
        <section role="status" className="min-h-56">
          {pendingFiles.length > 0 && (
            <ul aria-label="Selected files" className="mb-4 max-h-48 space-y-2 overflow-auto">
              {pendingFiles.map((file, i) => (
                <li key={i} className="flex items-center gap-3">
                  <span aria-hidden className="skeleton h-12 w-9 shrink-0" />
                  <span className="truncate" title={file.name}>{file.name}</span>
                </li>
              ))}
            </ul>
          )}
          <p>{busy}</p>
          <progress className="my-4 block" aria-label="Processing" />
          <button onClick={() => job.current?.abort()}>Cancel</button>
        </section>
      )}
      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-red-950 p-4">
          {error}
        </p>
      )}
      {result && (
        <section>
          <h2 className="text-xl font-semibold text-emerald-300">
            Result ready
          </h2>
          <p className="my-3">{result.note}</p>
          {result.text && (
            <>
              <pre>{result.text}</pre>
              <button
                onClick={() =>
                  navigator.clipboard
                    .writeText(result.text!)
                    .catch(() => fail('Copy manually from the preview.'))
                }
              >
                Copy text
              </button>
            </>
          )}
          {result.diff?.map((p, i) => (
            <div key={i}>
              <h3 className="my-3">
                Page {i + 1} ·{' '}
                {p.before === p.after ? 'Matching text' : 'Text changed'}
              </h3>
              <div className="grid sm:grid-cols-2 gap-2">
                <div>
                  <img src={p.left} alt="Original with changes in red" />
                  <TextChanges text={p.before} other={p.after} />
                </div>
                <div>
                  <img src={p.right} alt="Revision with changes in green" />
                  <TextChanges text={p.after} other={p.before} />
                </div>
              </div>
            </div>
          ))}
          <div className="my-4 flex flex-wrap gap-3">
            {url && (
              <a
                className={css.button + ' ' + css.primary}
                href={url}
                onClick={()=>track('save_click','pdf')} download={result.name}
              >
                Download {result.name}
              </a>
            )}
            <button onClick={() => done(undefined)}>Adjust settings</button>
          </div>
        </section>
      )}
      {!busy && (files.length > 0 || result || error) && (
        <button className="mt-3" onClick={() => location.reload()}>
          Start over
        </button>
      )}
    </div>
  );
}

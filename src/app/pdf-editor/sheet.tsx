import { useRef, useState, useEffect, type PointerEvent } from 'react';
import {
  type Item,
  type Page,
  type Source,
  style,
  width,
  height,
  uid,
} from './model';

type Props = {
  page: Page;
  source?: Source;
  zoom: number;
  tool?: string;
  selected?: string;
  query?: string;
  select?: (id: string) => void;
  add?: (a: Item) => void;
  change?: (a: Item) => void;
  place?: (x: number, y: number) => void;
  index: number;
};
export function Sheet({
  page: p,
  source,
  zoom: z,
  tool,
  selected,
  select,
  add,
  change,
  place,
  index,
  query,
}: Props) {
  const outer = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const [visible, show] = useState(false),
    [status, setStatus] = useState(''),
    [draft, setDraft] = useState<Item>();
  const thumb = !tool;
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => show(entries[0].isIntersecting),
      { rootMargin: '500px' },
    );
    observer.observe(outer.current!);
    return () => observer.disconnect();
  }, []);
  const { w, h, r, n } = p;
  useEffect(() => {
    if (!visible || !source) return;
    let cancelled = false,
      stop = () => {};
    const node = canvas.current!;
    async function render() {
      setStatus('Rendering…');
      const pg = await source!.doc.getPage(n + 1);
      if (cancelled) return;
      const scale = Math.min(
        z * devicePixelRatio,
        Math.sqrt(12000000 / (w * h)),
      );
      const viewport = pg.getViewport({ scale, rotation: 0 });
      node.width = Math.ceil(viewport.width);
      node.height = Math.ceil(viewport.height);
      const task = pg.render({ canvas: node, viewport });
      stop = () => task.cancel();
      await task.promise;
      if (!cancelled) setStatus('');
    }
    render().catch(() => {
      if (!cancelled) setStatus('Page preview failed');
    });
    return () => {
      cancelled = true;
      stop();
      node.width = node.height = 0;
    };
  }, [visible, source, n, w, h, z]);
  function point(e: PointerEvent) {
    const b = outer.current!.getBoundingClientRect(),
      x = (e.clientX - b.left) / z,
      y = (e.clientY - b.top) / z;
    return r === 90
      ? [y, h - x]
      : r === 180
        ? [w - x, h - y]
        : r === 270
          ? [w - y, x]
          : [x, y];
  }
  function drag(e: PointerEvent, a?: Item, resize = false) {
    if (!tool || e.button !== 0) return;
    e.stopPropagation();
    const [x, y] = point(e);
    if (a) select?.(a.id);
    else if (tool === 'Select' || tool === 'Edit Text' || tool === 'Eraser') {
      select?.('');
      return;
    } else if (tool !== 'Draw') {
      place?.(x, y);
      return;
    }
    const points = [[x, y]];
    let latest: Item | undefined;
    const id = uid();
    function move(ev: globalThis.PointerEvent) {
      const [u, v] = point(ev as unknown as PointerEvent);
      if (a) {
        const dx = u - x,
          dy = v - y;
        if (resize) {
          const next = Math.max(5, a.w + dx);
          latest = {
            ...a,
            w: next,
            h:
              a.kind === 'Image' && !ev.shiftKey
                ? (a.h * next) / a.w
                : Math.max(5, a.h + dy),
          };
        } else {
          let left = a.x + dx,
            top = a.y + dy;
          if (Math.abs(left + a.w / 2 - w / 2) < 4) left = (w - a.w) / 2;
          if (Math.abs(top + a.h / 2 - h / 2) < 4) top = (h - a.h) / 2;
          latest = { ...a, x: left, y: top };
        }
      } else {
        points.push([u, v]);
        const xs = points.map((t) => t[0]),
          ys = points.map((t) => t[1]);
        const left = Math.min(...xs),
          top = Math.min(...ys),
          bw = Math.max(1, Math.max(...xs) - left),
          bh = Math.max(1, Math.max(...ys) - top);
        latest = {
          id,
          kind: 'Draw',
          x: left,
          y: top,
          w: bw,
          h: bh,
          points: points.map(([x, y]) => [(x - left) / bw, (y - top) / bh]),
        };
      }
      setDraft(latest);
    }
    function end() {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      if (latest) (a ? change : add)?.(latest);
      setDraft(undefined);
    }
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }
  const entries = draft
    ? p.items.some((a) => a.id === draft.id)
      ? p.items.map((a) => (a.id === draft.id ? draft : a))
      : [...p.items, draft]
    : p.items;
  return (
    <div
      ref={outer}
      data-page={thumb ? undefined : index}
      className="sheet"
      style={{ width: width(p) * z, height: height(p) * z }}
    >
      {visible && (
        <div
          className="paper"
          style={{
            width: w,
            height: h,
            transform:
              'scale(' +
              z +
              ') translate(' +
              [0, h, w, 0][r / 90] +
              'px,' +
              [0, 0, h, w][r / 90] +
              'px) rotate(' +
              r +
              'deg)',
            touchAction: tool === 'Draw' ? 'none' : undefined,
          }}
          onPointerDown={(e) => drag(e)}
        >
          <canvas ref={canvas} />
          {status && <small>{status}</small>}
          {entries.map(
            (a) =>
              a.original && (
                <div
                  key={'mask' + a.id}
                  className="mask"
                  style={style(a.original)}
                />
              ),
          )}
          {entries.map((a) => {
            if (a.deleted) return null;
            const k = a.kind,
              active = a.id === selected,
              text = k === 'Text',
              field = k === 'Field',
              native = /^\d+$/.test(a.id);
            const editable =
              tool === 'Select' ||
              (tool === 'Edit Text' && text) ||
              (tool === 'Forms' && field) ||
              (tool === 'Images' && k === 'Image') ||
              (tool === 'Eraser' && k === 'Draw') ||
              active;
            const hit =
              query && a.text?.toLowerCase().includes(query.toLowerCase());
            const ink = a.color || '#0891b2',
              stroke = a.stroke ?? 2;
            const display = a.edited || (!native && !a.ocr) || active;
            const canMove = !(native && (field || (k === 'Image' && !a.data)));
            if (thumb && !display) return null;
            return (
              <div
                key={a.id}
                title={
                  k === 'Locked'
                    ? 'Unsupported text direction or encoding'
                    : a.font || a.name || k
                }
                className={
                  'object ' +
                  (active ? 'chosen ' : '') +
                  (hit ? 'match ' : '') +
                  (a.confidence != null && a.confidence < 0.85
                    ? 'uncertain'
                    : '')
                }
                style={{
                  ...style(a),
                  pointerEvents: editable && !thumb ? 'auto' : 'none',
                  zIndex: active
                    ? 10
                    : native && !a.edited && k === 'Image'
                      ? 1
                      : 2,
                }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (tool === 'Eraser' && k === 'Draw')
                    change?.({ ...a, deleted: true });
                  else if (canMove && !text) drag(e, a);
                  else select?.(a.id);
                }}
              >
                {display && (
                  <div
                    className="content"
                    style={{
                      opacity: a.opacity ?? 1,
                      background:
                        k === 'Redact'
                          ? 'black'
                          : k === 'Whiteout'
                            ? 'white'
                            : k === 'Highlight'
                              ? ink
                              : a.bg,
                    }}
                  >
                    {text && (
                      <textarea
                        aria-label="PDF text"
                        autoFocus={active}
                        readOnly={!active}
                        value={a.text}
                        onChange={(e) =>
                          change?.({
                            ...a,
                            text: e.target.value,
                            h: Math.max(a.h, e.target.scrollHeight),
                          })
                        }
                        style={{
                          background: active ? 'white' : undefined,
                          fontFamily:
                            a.family === 'Times'
                              ? 'Times New Roman'
                              : a.family === 'Courier'
                                ? 'monospace'
                                : 'Arial',
                          fontSize: a.size,
                          fontWeight: a.bold ? 700 : 400,
                          fontStyle: a.italic ? 'italic' : 'normal',
                          textDecoration: a.underline ? 'underline' : 'none',
                          color: a.color || '#101828',
                          textAlign: a.align,
                          lineHeight: a.leading || 1.2,
                          letterSpacing: a.spacing,
                        }}
                      />
                    )}
                    {a.data && (
                      <div
                        style={{
                          width: '100%',
                          height: '100%',
                          backgroundImage: 'url(' + a.data + ')',
                          backgroundSize:
                            100 / (1 - (a.crop || 0) / 50) +
                            '% ' +
                            100 / (1 - (a.crop || 0) / 50) +
                            '%',
                          backgroundPosition: 'center',
                          transform: 'rotate(' + (a.angle || 0) + 'deg)',
                        }}
                      />
                    )}
                    {field && (
                      <div
                        style={{
                          fontSize: 11,
                          background: '#e4f0ff',
                          height: '100%',
                          border: '1px solid #456',
                        }}
                      >
                        {['CheckBox', 'Checkbox', 'RadioButton'].includes(
                          a.field || '',
                        )
                          ? a.text && a.text !== 'Off'
                            ? '✓'
                            : ''
                          : a.text || a.name}
                      </div>
                    )}
                    {k === 'Link' && (
                      <div className="border border-blue-500 bg-blue-400/20 h-full" />
                    )}
                    {k === 'Note' && (
                      <div className="bg-yellow-200 text-xs overflow-hidden h-full">
                        {a.text}
                      </div>
                    )}
                    <svg
                      width={a.w}
                      height={a.h}
                      style={{
                        position: 'absolute',
                        inset: 0,
                        pointerEvents: 'none',
                      }}
                      fill="none"
                      stroke={ink}
                      strokeWidth={stroke}
                    >
                      {k === 'Rectangle' && <rect width={a.w} height={a.h} />}
                      {k === 'Circle' && (
                        <ellipse
                          cx={a.w / 2}
                          cy={a.h / 2}
                          rx={a.w / 2}
                          ry={a.h / 2}
                        />
                      )}
                      {k === 'Draw' && (
                        <polyline
                          points={a.points
                            ?.map(([x, y]) => [x * a.w, y * a.h].join(','))
                            .join(' ')}
                        />
                      )}
                      {['Arrow', 'Line', 'Underline', 'Strike'].includes(k) && (
                        <line
                          x1="0"
                          y1={
                            k === 'Underline'
                              ? a.h
                              : k === 'Strike'
                                ? a.h / 2
                                : 0
                          }
                          x2={a.w}
                          y2={k === 'Strike' ? a.h / 2 : a.h}
                        />
                      )}
                      {k === 'Arrow' && (
                        <path
                          d={
                            'M' +
                            (a.w - 10) +
                            ' ' +
                            a.h +
                            ' L' +
                            a.w +
                            ' ' +
                            a.h +
                            ' l-5 -9'
                          }
                        />
                      )}
                    </svg>
                  </div>
                )}
                {active && canMove && (
                  <>
                    <button
                      aria-label="Move"
                      className="grip"
                      onPointerDown={(e) => drag(e, a)}
                    >
                      ✥
                    </button>
                    <button
                      aria-label="Resize"
                      className="handle"
                      onPointerDown={(e) => drag(e, a, true)}
                    />
                  </>
                )}
              </div>
            );
          })}
          {p.crop && (
            <div
              className="absolute outline-2 outline-dashed outline-orange-400 pointer-events-none"
              style={style(p.crop)}
            />
          )}
          {draft && (
            <>
              <div className="absolute left-1/2 inset-y-0 border-l border-cyan-400 pointer-events-none" />
              <div className="absolute top-1/2 inset-x-0 border-t border-cyan-400 pointer-events-none" />
            </>
          )}
        </div>
      )}
    </div>
  );
}

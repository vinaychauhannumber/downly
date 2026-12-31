import { useRef, useState } from 'react';
import { picture } from './model';
import '@fontsource/caveat/400.css';
import '@fontsource/dancing-script/400.css';

export function Signature({
  close,
  insert,
}: {
  close: () => void;
  insert: (data: string) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [mode, set] = useState('Draw'),
    [font, family] = useState('Caveat'),
    [color, ink] = useState('#142458'),
    [size, pen] = useState(4),
    [save, remember] = useState(false),
    [data, image] = useState(''),
    [name, type] = useState('');
  function clear() {
    canvas.current?.getContext('2d')?.clearRect(0, 0, 800, 240);
    image('');
  }
  async function done() {
    let url = data;
    if (mode === 'Type') {
      await document.fonts.load('96px "' + font + '"');
      const c = document.createElement('canvas');
      c.width = 800;
      c.height = 240;
      const ctx = c.getContext('2d')!;
      ctx.font = '96px "' + font + '"';
      ctx.fillStyle = color;
      ctx.fillText(name, 18, 145, 760);
      url = c.toDataURL();
    }
    if (!url) return;
    if (save) localStorage.setItem('downly-sign', url);
    insert(url);
  }
  return (
    <dialog
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      onCancel={close}
      className="m-auto rounded-2xl bg-slate-900 text-white p-6 max-w-[95vw] w-[480px] backdrop:bg-black/70"
    >
      <h2 className="text-xl font-bold">Create signature</h2>
      <p className="my-3">Visual signature only. No digital certificate.</p>
      <div className="bar">
        {['Draw', 'Type', 'Upload'].map((m) => (
          <button
            key={m}
            aria-pressed={mode === m}
            onClick={() => {
              clear();
              set(m);
            }}
          >
            {m}
          </button>
        ))}
        <input
          aria-label="Pen color"
          type="color"
          value={color}
          onChange={(e) => ink(e.target.value)}
        />
      </div>
      {mode === 'Draw' ? (
        <>
          <canvas
            width="800"
            height="240"
            className="w-full bg-white touch-none rounded"
            ref={canvas}
            onPointerDown={(e) => {
              const c = e.currentTarget;
              c.setPointerCapture(e.pointerId);
              const ctx = c.getContext('2d')!;
              ctx.lineWidth = size;
              ctx.lineCap = 'round';
              ctx.strokeStyle = color;
              ctx.beginPath();
              ctx.moveTo(
                (e.nativeEvent.offsetX * 800) / c.clientWidth,
                (e.nativeEvent.offsetY * 240) / c.clientHeight,
              );
            }}
            onPointerMove={(e) => {
              const c = e.currentTarget;
              if (!c.hasPointerCapture(e.pointerId)) return;
              const ctx = c.getContext('2d')!;
              ctx.lineTo(
                (e.nativeEvent.offsetX * 800) / c.clientWidth,
                (e.nativeEvent.offsetY * 240) / c.clientHeight,
              );
              ctx.stroke();
            }}
            onPointerUp={(e) => image(e.currentTarget.toDataURL())}
          />
          <input
            aria-label="Thickness"
            type="range"
            min={1}
            max={16}
            value={size}
            onChange={(e) => pen(+e.target.value)}
          />
          <button onClick={clear}>Clear</button>
        </>
      ) : mode === 'Type' ? (
        <>
          <select value={font} onChange={(e) => family(e.target.value)}>
            <option>Caveat</option>
            <option>Dancing Script</option>
          </select>
          <input
            placeholder="Your name"
            style={{
              fontFamily: font,
              color,
              fontSize: 34,
              background: 'white',
              width: '100%',
            }}
            value={name}
            onChange={(e) => type(e.target.value)}
          />
        </>
      ) : (
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (f)
              try {
                image((await picture(f)).data);
              } catch {
                alert('Invalid signature image');
              }
          }}
        />
      )}
      <div className="my-4">
        <label>
          <input
            type="checkbox"
            checked={save}
            onChange={(e) => remember(e.target.checked)}
          />{' '}
          Remember on this browser
        </label>
        {localStorage.getItem('downly-sign') && (
          <>
            <button
              onClick={() => insert(localStorage.getItem('downly-sign')!)}
            >
              Use saved
            </button>
            <button
              onClick={() => {
                localStorage.removeItem('downly-sign');
                close();
              }}
            >
              Forget
            </button>
          </>
        )}
      </div>
      <button onClick={close}>Cancel</button>{' '}
      <button
        className="primary"
        disabled={mode === 'Type' ? !name.trim() : !data}
        onClick={done}
      >
        Insert signature
      </button>
    </dialog>
  );
}

import type { Item } from './model';
export function Controls({
  a,
  update,
  duplicate,
  remove,
  replace,
  front,
}: {
  a: Item;
  update: (a: Item) => void;
  duplicate: () => void;
  remove: () => void;
  replace: () => void;
  front: () => void;
}) {
  const patch = (value: Partial<Item>) => update({ ...a, ...value });
  const native = /^\d+$/.test(a.id);
  const k = a.kind;
  const number = (
    key: 'size' | 'spacing' | 'leading' | 'opacity' | 'stroke' | 'crop',
    label: string,
    def: number,
    min: number,
    max: number,
    step = 1,
  ) => (
    <label>
      {label}{' '}
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={a[key] ?? def}
        onChange={(e) =>
          patch({
            [key]: Math.min(max, Math.max(min, +e.target.value)),
            ...(key === 'size' ? { baseline: undefined } : {}),
          })
        }
      />
    </label>
  );
  if (a.readOnly)
    return (
      <div className="bar">
        This field is read-only or requires a certificate-capable reader.
      </div>
    );
  const value = (
    <input
      aria-label="Value"
      maxLength={a.maxLength || undefined}
      placeholder={k === 'Link' ? 'https://…' : 'Value'}
      value={a.text || ''}
      onChange={(e) => patch({ text: e.target.value })}
    />
  );
  if (k === 'Locked')
    return (
      <div className="bar">
        This text direction or encoding is unsupported. Add a separate text box
        or run OCR on a scan.
      </div>
    );
  return (
    <div className="bar options">
      {a.confidence != null && (
        <span>OCR {Math.round(a.confidence * 100)}%</span>
      )}
      {k === 'Text' && (
        <>
          {a.font && <span title="Original font">{a.font}</span>}
          <select
            aria-label="Typeface"
            value={a.family || 'Helvetica'}
            onChange={(e) => patch({ family: e.target.value })}
          >
            <option>Helvetica</option>
            <option>Times</option>
            <option>Courier</option>
          </select>
          {number('size', 'Size', 14, 1, 500)}
          {(['bold', 'italic', 'underline'] as const).map((f) => (
            <button
              key={f}
              aria-label={f}
              aria-pressed={!!a[f]}
              style={{
                fontWeight: f === 'bold' ? 800 : 400,
                fontStyle: f === 'italic' ? 'italic' : 'normal',
                textDecoration: f === 'underline' ? f : 'none',
              }}
              onClick={() => patch({ [f]: !a[f] })}
            >
              {f[0].toUpperCase()}
            </button>
          ))}
          <select
            aria-label="Alignment"
            value={a.align || 'left'}
            onChange={(e) => patch({ align: e.target.value as Item['align'] })}
          >
            <option>left</option>
            <option>center</option>
            <option>right</option>
          </select>
          {number('leading', 'Lines', 1.2, 0.5, 5, 0.1)}
          {number('spacing', 'Tracking', 0, -5, 50, 0.1)}
        </>
      )}
      {['Text', 'Rectangle', 'Circle'].includes(k) && (
        <>
          <label>
            Fill{' '}
            <input
              type="color"
              value={a.bg || '#ffffff'}
              onChange={(e) => patch({ bg: e.target.value })}
            />
          </label>
          {a.bg && (
            <button onClick={() => patch({ bg: undefined })}>No fill</button>
          )}
        </>
      )}
      {['Link', 'Note'].includes(k) && value}
      {k === 'Field' && (
        <>
          {!native && (
            <select
              aria-label="Field type"
              value={a.field}
              onChange={(e) =>
                patch({
                  field: e.target.value,
                  text: '',
                  defaultValue: undefined,
                  maxLength: undefined,
                })
              }
            >
              {[
                'Text',
                'Multiline',
                'Checkbox',
                'Radio pair',
                'ComboBox',
                'Date',
                'Signature',
              ].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          )}
          <input
            aria-label="Field name"
            readOnly={native}
            value={a.name}
            onChange={(e) => patch({ name: e.target.value })}
          />
          {!native && ['Text', 'Multiline'].includes(a.field || '') && (
            <label>
              Character limit{' '}
              <input
                type="number"
                min={0}
                max={10000}
                value={a.maxLength ?? 0}
                onChange={(e) =>
                  patch({
                    maxLength: Math.min(10000, Math.max(0, +e.target.value)),
                  })
                }
              />
            </label>
          )}
          {!native &&
            ['Text', 'Multiline', 'ComboBox'].includes(a.field || '') && (
              <label>
                Reset value{' '}
                <input
                  placeholder="Same as value"
                  value={a.defaultValue ?? ''}
                  maxLength={a.maxLength || undefined}
                  onChange={(e) => patch({ defaultValue: e.target.value })}
                />
              </label>
            )}
          {!native && a.field === 'ComboBox' && (
            <input
              aria-label="Comma-separated choices"
              value={a.options?.join(',')}
              onChange={(e) => patch({ options: e.target.value.split(',') })}
            />
          )}
          {a.field === 'Radio pair' ? (
            <select
              aria-label="Selected radio"
              value={a.text}
              onChange={(e) => patch({ text: e.target.value })}
            >
              <option>Off</option>
              <option>First</option>
              <option>Second</option>
            </select>
          ) : ['Checkbox', 'CheckBox', 'RadioButton'].includes(
              a.field || '',
            ) ? (
            <label>
              <input
                type="checkbox"
                checked={!!a.text && a.text !== 'Off'}
                onChange={(e) =>
                  patch({ text: e.target.checked ? 'Yes' : 'Off' })
                }
              />{' '}
              Checked
            </label>
          ) : a.field === 'ComboBox' ? (
            <select
              aria-label="Choice"
              value={a.text}
              onChange={(e) => patch({ text: e.target.value })}
            >
              <option />
              {a.options?.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          ) : a.field === 'Date' ? (
            <input
              type="date"
              value={a.text}
              onChange={(e) => patch({ text: e.target.value })}
            />
          ) : a.field === 'Signature' ? (
            <span>Sign in a certificate-capable reader</span>
          ) : a.field === 'Multiline' ? (
            <textarea
              value={a.text}
              maxLength={a.maxLength || undefined}
              onChange={(e) => patch({ text: e.target.value })}
            />
          ) : (
            value
          )}
          {a.field !== 'Signature' && (
            <label>
              <input
                type="checkbox"
                checked={!!a.required}
                onChange={(e) => patch({ required: e.target.checked })}
              />{' '}
              Required
            </label>
          )}
        </>
      )}
      {k === 'Image' && (
        <>
          <button onClick={replace}>Replace image</button>
          {a.data && (
            <>
              <button
                onClick={() =>
                  patch({ angle: ((a.angle || 0) + 90) % 360, h: a.w, w: a.h })
                }
              >
                Rotate image
              </button>
              {number('crop', 'Trim %', 0, 0, 45)}
            </>
          )}
        </>
      )}
      {!['Redact', 'Whiteout', 'Link', 'Field', 'Note'].includes(k) &&
        !(k === 'Image' && !a.data) && (
          <>
            {k !== 'Image' && (
              <input
                aria-label="Color"
                type="color"
                value={a.color || '#0891b2'}
                onChange={(e) => patch({ color: e.target.value })}
              />
            )}
            {!['Image', 'Text', 'Highlight'].includes(k) &&
              number('stroke', 'Stroke', 2, 1, 40)}
            {number('opacity', 'Opacity', 1, 0, 1, 0.05)}
          </>
        )}
      {(!native || a.edited) && <button onClick={front}>Bring forward</button>}
      {!(k === 'Image' && !a.data) && (
        <button onClick={duplicate}>Duplicate</button>
      )}
      <button onClick={remove}>Delete</button>
    </div>
  );
}

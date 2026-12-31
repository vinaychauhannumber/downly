// One disposable Web Worker per operation. Object indices refer to the untouched
// source page. Reopen it for each output page so duplicates can differ.
import 'regenerator-runtime/runtime.js';
import { init } from '@embedpdf/pdfium';
import * as P from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
const { PDFDocument, PDFName: N, PDFString: S, rgb, degrees } = P;
const key = (s) => N.of(s);
const bytes = (url) =>
  Uint8Array.from(atob(url.split(',').pop()), (c) => c.charCodeAt(0));
const check = (ok, msg = 'Unable to safely process this page.') => {
  if (!ok) throw Error(msg);
};
const report = (message) => postMessage({ message });
let f, m;
function load(data, password = '') {
  const ptr = m._malloc(data.length);
  check(ptr);
  m.HEAPU8.set(data, ptr);
  const doc = f.FPDF_LoadMemDocument(ptr, data.length, password);
  check(
    doc,
    f.FPDF_GetLastError() === 4
      ? 'Password required or incorrect.'
      : 'Cannot open this PDF.',
  );
  const count = f.FPDF_GetPageCount(doc);
  check(count > 0 && count <= 300, 'Choose a PDF with 1–300 pages.');
  check(
    f.FPDF_GetDocPermissions(doc) & 8,
    'Editing is restricted. Open with the owner password.',
  );
  return {
    doc,
    count,
    close() {
      f.FPDF_CloseDocument(doc);
      m._free(ptr);
    },
  };
}
function save(doc) {
  const writer = f.PDFiumExt_OpenFileWriter();
  check(f.FPDF_SaveAsCopy(doc, writer, 3), 'Could not rebuild this PDF.');
  const len = f.PDFiumExt_GetFileWriterSize(writer);
  check(
    len > 0 && len < 100 * 1024 * 1024,
    'Output size exceeds the browser limit.',
  );
  const ptr = m._malloc(len);
  check(ptr && f.PDFiumExt_GetFileWriterData(writer, ptr, len) === len);
  const data = m.HEAPU8.slice(ptr, ptr + len);
  f.PDFiumExt_CloseFileWriter(writer);
  m._free(ptr);
  return data;
}
function content(doc, n, box) {
  const page = f.FPDF_LoadPage(doc, n);
  check(page);
  const tp = f.FPDFText_LoadPage(page);
  const u = m._malloc(512);
  const items = [];
  const floats = (count) => new Float32Array(m.HEAPU8.buffer, u, count);
  const top = box.y + box.height;
  const count = f.FPDFPage_CountObjects(page);
  check(count <= 50000, 'Page too complex for local editing.');
  for (let i = 0; i < count; i++) {
    const obj = f.FPDFPage_GetObject(page, i);
    const type = f.FPDFPageObj_GetType(obj);
    if (
      ![1, 3].includes(type) ||
      !f.FPDFPageObj_GetBounds(obj, u, u + 4, u + 8, u + 12)
    )
      continue;
    const [l, b, r, t] = floats(4);
    const a = {
      id: String(i),
      x: l - box.x,
      y: top - t,
      w: r - l,
      h: t - b,
      kind: type === 1 ? 'Text' : 'Image',
    };
    if (type === 3) {
      items.push(a);
      continue;
    }
    const len = f.FPDFTextObj_GetText(obj, tp, 0, 0);
    if (len < 4 || len > 100000) continue;
    const ptr = m._malloc(len);
    check(ptr);
    f.FPDFTextObj_GetText(obj, tp, ptr, len);
    const text = new TextDecoder('utf-16le').decode(
      m.HEAPU8.slice(ptr, ptr + len - 2),
    );
    m._free(ptr);
    if (!text.trim()) continue;
    f.FPDFPageObj_GetMatrix(obj, u);
    const [sx, sy, skew, scale, x, y] = floats(6);
    f.FPDFTextObj_GetFontSize(obj, u);
    const size = floats(1)[0] * Math.abs(scale);
    const font = f.FPDFTextObj_GetFont(obj);
    const sizeName = f.FPDFFont_GetBaseFontName(font, u, 512);
    const name =
      sizeName > 1 && sizeName <= 512
        ? new TextDecoder().decode(m.HEAPU8.slice(u, u + sizeName - 1))
        : 'Unknown';
    const ok = f.FPDFPageObj_GetFillColor(obj, u, u + 4, u + 8, u + 12);
    const [red, green, blue, alpha] = ok
      ? new Uint32Array(m.HEAPU8.buffer, u, 4)
      : [0, 0, 0, 255];
    const color =
      '#' +
      [red, green, blue].map((v) => v.toString(16).padStart(2, '0')).join('');
    if (
      Math.abs(sy) + Math.abs(skew) > 0.001 ||
      sx <= 0 ||
      scale <= 0 ||
      !size ||
      text.includes('�') ||
      f.FPDFTextObj_GetTextRenderMode(obj) === 3
    ) {
      items.push({ ...a, kind: 'Locked', text });
      continue;
    }
    items.push({
      ...a,
      x: x - box.x,
      w: Math.max(r - x + size * 0.12, size * 0.4),
      y: top - y - size * 0.84,
      h: size * 1.2,
      baseline: size * 0.84,
      text,
      font: name,
      size,
      color,
      opacity: alpha / 255,
      bold: /bold|black|heavy/i.test(name),
      italic: /italic|oblique/i.test(name),
      family: /courier|mono/i.test(name)
        ? 'Courier'
        : /times|serif|georgia/i.test(name)
          ? 'Times'
          : 'Helvetica',
    });
  }
  m._free(u);
  f.FPDFText_ClosePage(tp);
  f.FPDF_ClosePage(page);
  return items;
}
async function inspect(file) {
  const data = bytes(file.data);
  check(
    data.length <= 20 * 1024 ** 2 &&
      new TextDecoder().decode(data.slice(0, 5)) === '%PDF-',
    'Choose a valid PDF up to 20 MB.',
  );
  const src = load(data, file.password);
  const encrypted = f.FPDF_GetSecurityHandlerRevision(src.doc) >= 0;
  const pdf = await PDFDocument.load(encrypted ? save(src.doc) : data, {
    updateMetadata: false,
  });
  const pages = pdf.getPages().map((p, n) => {
    const box = p.getCropBox();
    check(
      box.width > 0 &&
        box.height > 0 &&
        box.width <= 5000 &&
        box.height <= 5000,
      'Unsupported paper dimensions.',
    );
    return {
      n,
      w: box.width,
      h: box.height,
      r: (p.getRotation().angle + 360) % 360,
      items: content(src.doc, n, box),
    };
  });
  if (pdf.catalog.has(key('AcroForm'))) {
    for (const field of pdf.getForm().getFields()) {
      const widgets = field.acroField.getWidgets();
      widgets.forEach((widget, i) => {
        const n = pdf.getPages().findIndex(
          (p) =>
            p.ref === widget.P() ||
            p.node
              .Annots()
              ?.asArray()
              .some((ref) => pdf.context.lookup(ref) === widget.dict),
        );
        if (n < 0) return;
        const box = pdf.getPage(n).getCropBox(),
          r = widget.getRectangle();
        const a = {
          id: String(1000000 + pages[n].items.length),
          kind: 'Field',
          x: r.x - box.x,
          y: box.y + box.height - r.y - r.height,
          w: r.width,
          h: r.height,
          name: field.getName(),
          readOnly: field.isReadOnly(),
          required: field.isRequired(),
          text: '',
        };
        if (field instanceof P.PDFTextField)
          Object.assign(a, {
            field: field.isMultiline() ? 'Multiline' : 'Text',
            text: field.getText() || '',
            maxLength: field.getMaxLength(),
          });
        else if (field instanceof P.PDFCheckBox)
          Object.assign(a, {
            field: 'Checkbox',
            text: field.isChecked() ? 'Yes' : 'Off',
          });
        else if (field instanceof P.PDFDropdown)
          Object.assign(a, {
            field: 'ComboBox',
            text: field.getSelected()[0] || '',
            options: field.getOptions(),
          });
        else if (field instanceof P.PDFRadioGroup)
          Object.assign(a, {
            field: 'RadioButton',
            radioOption: field.getOptions()[i],
            text: field.getSelected() === field.getOptions()[i] ? 'Yes' : 'Off',
          });
        else a.readOnly = true;
        pages[n].items.push(a);
      });
    }
  }
  const signed = f.FPDF_GetSignatureCount(src.doc) > 0;
  src.close();
  return { pages, signed, encrypted };
}
function remove(src, edits) {
  for (const page of edits) {
    const targets = page.items.filter(
      (a) => /^\d+$/.test(a.id) && a.kind !== 'Field',
    );
    if (!targets.length) continue;
    const p = f.FPDF_LoadPage(src.doc, page.n);
    check(p);
    const tp = f.FPDFText_LoadPage(p);
    const expected = f.FPDFText_CountChars(tp);
    f.FPDFText_ClosePage(tp);
    for (const a of targets.sort((a, b) => +b.id - +a.id)) {
      const obj = f.FPDFPage_GetObject(p, +a.id);
      check(
        obj && f.FPDFPageObj_GetType(obj) === (a.kind === 'Text' ? 1 : 3),
        'Source object changed. Reopen the file.',
      );
      check(f.FPDFPage_RemoveObject(p, obj), 'Cannot isolate this object.');
      f.FPDFPageObj_Destroy(obj);
    }
    check(f.FPDFPage_GenerateContent(p), 'Cannot rewrite this content stream.');
    if (targets.some((a) => a.kind === 'Text')) {
      const remaining = f.FPDFText_LoadPage(p);
      check(
        f.FPDFText_CountChars(remaining) < expected,
        'Could not verify text removal.',
      );
      f.FPDFText_ClosePage(remaining);
    }
    f.FPDF_ClosePage(p);
  }
}
const color = (s) =>
  rgb(
    ...(s || '#0891b2')
      .match(/[a-f0-9]{2}/gi)
      .map((v) => parseInt(v, 16) / 255),
  );
async function addText(pdf, p, a, x, y, fonts) {
  if (!a.text) return;
  const invisible = a.ocr && !a.edited;
  const size = a.size || 14;
  const family = a.family || 'Helvetica';
  const index = Number(!!a.bold) + 2 * Number(!!a.italic);
  let name = {
    Times: ['Times-Roman', 'Times-Bold', 'Times-Italic', 'Times-BoldItalic'],
    Courier: [
      'Courier',
      'Courier-Bold',
      'Courier-Oblique',
      'Courier-BoldOblique',
    ],
    Helvetica: [
      'Helvetica',
      'Helvetica-Bold',
      'Helvetica-Oblique',
      'Helvetica-BoldOblique',
    ],
  }[family][index];
  if (!fonts.has(name)) fonts.set(name, await pdf.embedFont(name));
  let font = fonts.get(name);
  try {
    font.encodeText(a.text.replaceAll('\n', ''));
  } catch {
    const script = /[\u0900-\u097f]/.test(a.text)
      ? 'devanagari'
      : /[\u0400-\u052f]/.test(a.text)
        ? 'cyrillic'
        : /[\u0370-\u03ff]/.test(a.text)
          ? 'greek'
          : 'latin-ext';
    if (!fonts.has(script)) {
      const data = await (
        await fetch('/pdfjs/' + script + '.woff2')
      ).arrayBuffer();
      fonts.set(script, await pdf.embedFont(data, { subset: true }));
    }
    font = fonts.get(script);
    const supported = new Set(font.getCharacterSet());
    check(
      Array.from(a.text).every(
        (c) => /\s/.test(c) || supported.has(c.codePointAt(0)),
      ),
      'Some replacement glyphs are unavailable. Choose another text or script.',
    );
  }
  const gap = a.spacing || 0;
  const measure = (s) =>
    font.widthOfTextAtSize(s, size) + gap * Math.max(0, s.length - 1);
  let baseline = y + a.h - (a.baseline ?? size);
  for (const line of a.text.split('\n')) {
    const rows = [''];
    for (const word of line.match(/\S+\s*|\s+/g) || []) {
      const last = rows.length - 1;
      if (
        !invisible &&
        rows[last] &&
        measure((rows[last] + word).trimEnd()) > a.w * 1.08
      )
        rows.push(word);
      else rows[last] += word;
    }
    for (const row of rows) {
      const text = row.trimEnd(),
        width = measure(text);
      const factor =
        width && (invisible || (width > a.w && width <= a.w * 1.08))
          ? a.w / width
          : 1;
      const left =
        x +
        (a.w - width * factor) *
          (a.align === 'right' ? 1 : a.align === 'center' ? 0.5 : 0);
      check(
        !text ||
          (left >= p.getCropBox().x - 1 &&
            left + width * factor <=
              p.getCropBox().x + p.getCropBox().width + 1 &&
            baseline > p.getCropBox().y),
        'Text exceeds the page. Resize or move it.',
      );
      const ink = color(a.color || '#101828');
      p.pushOperators(
        P.pushGraphicsState(),
        P.setCharacterSpacing(gap),
        P.setCharacterSqueeze(100 * factor),
        P.setTextRenderingMode(invisible ? 3 : 0),
      );
      p.drawText(text, {
        x: left,
        y: baseline,
        size,
        font,
        color: ink,
        opacity: a.opacity ?? 1,
      });
      p.pushOperators(P.popGraphicsState());
      if (a.underline)
        p.drawLine({
          start: { x: left, y: baseline - 1 },
          end: { x: left + width * factor, y: baseline - 1 },
          color: ink,
          thickness: size / 18,
        });
      baseline -= size * (a.leading || 1.2);
    }
  }
}
function field(pdf, p, a, x, y) {
  const form = pdf.getForm(),
    existing = /^\d+$/.test(a.id);
  const kind = a.field,
    name = a.name.trim();
  check(name, 'Enter a field name.');
  let item = form.getFieldMaybe(name);
  const options = { x, y, width: a.w, height: a.h, borderWidth: 1 };
  if (existing) {
    check(item && !item.isReadOnly(), 'Cannot change this form field.');
    if (a.deleted) {
      form.removeField(item);
      return;
    }
  } else {
    check(!item, 'Use unique field names.');
    if (kind === 'Checkbox') {
      item = form.createCheckBox(name);
      item.addToPage(p, options);
    } else if (kind === 'ComboBox') {
      item = form.createDropdown(name);
      check(
        a.options?.length &&
          a.options.every((v) => v.trim()) &&
          new Set(a.options).size === a.options.length,
        'Enter distinct choices.',
      );
      item.addOptions(a.options);
      item.addToPage(p, options);
    } else if (kind === 'Radio pair') {
      item = form.createRadioGroup(name);
      const size = Math.min(a.h, a.w / 3);
      for (const opt of ['First', 'Second'])
        item.addOptionToPage(opt, p, {
          ...options,
          x: opt === 'First' ? x : x + a.w - size,
          width: size,
          height: size,
        });
    } else if (kind === 'Signature') {
      const widget = pdf.context.obj({
        Type: 'Annot',
        Subtype: 'Widget',
        FT: 'Sig',
        T: S.of(name),
        F: 4,
        Ff: a.required ? 2 : 0,
        Rect: [x, y, x + a.w, y + a.h],
        P: p.ref,
      });
      const ref = pdf.context.register(widget);
      p.node.addAnnot(ref);
      form.acroForm.addField(ref);
      return;
    } else {
      item = form.createTextField(name);
      if (kind === 'Multiline') item.enableMultiline();
      if (a.maxLength) item.setMaxLength(a.maxLength);
      item.addToPage(p, options);
    }
  }
  if (a.required) item.enableRequired();
  else item.disableRequired();
  if (item instanceof P.PDFTextField) item.setText(a.text || '');
  if (item instanceof P.PDFCheckBox) {
    if (a.text === 'Yes') item.check();
    else item.uncheck();
  }
  if (item instanceof P.PDFDropdown) {
    if (a.text) item.select(a.text);
    else item.clear();
  }
  if (item instanceof P.PDFRadioGroup) {
    if (a.text && a.text !== 'Off') item.select(a.radioOption || a.text);
    else item.clear();
  }
  if (
    !existing &&
    (item instanceof P.PDFTextField || item instanceof P.PDFDropdown)
  )
    item.acroField.dict.set(
      key('DV'),
      P.PDFHexString.fromText(a.defaultValue ?? a.text ?? ''),
    );
}
async function draw(pdf, p, a, fonts) {
  const box = p.getCropBox(),
    left = box.x,
    top = box.y + box.height;
  const x = left + a.x,
    y = top - a.y - a.h,
    w = a.w,
    h = a.h,
    k = a.kind;
  if (a.ocr && a.edited && a.original) {
    const b = a.original;
    p.drawRectangle({
      x: left + b.x,
      y: top - b.y - b.h,
      width: b.w,
      height: b.h,
      color: rgb(1, 1, 1),
    });
  }
  if (k === 'Field') return field(pdf, p, a, x, y);
  if (a.deleted || k === 'Redact') return;
  const ink = color(a.color),
    opacity = a.opacity ?? 1;
  const shape = {
    borderColor: ink,
    borderWidth: a.stroke || 2,
    borderOpacity: opacity,
    opacity,
    color: a.bg ? color(a.bg) : undefined,
  };
  const rect = { x, y, width: w, height: h };
  if (k === 'Text') {
    if (a.bg) p.drawRectangle({ ...rect, color: color(a.bg), opacity });
    await addText(pdf, p, a, x, y, fonts);
  } else if (k === 'Image') {
    const bitmap = await createImageBitmap(new Blob([bytes(a.data)]));
    check(bitmap.width * bitmap.height <= 20000000);
    const edge = (a.crop || 0) / 100,
      sw = bitmap.width * (1 - edge * 2),
      sh = bitmap.height * (1 - edge * 2);
    const rotate = a.angle || 0;
    const canvas = new OffscreenCanvas(
      rotate % 180 ? sh : sw,
      rotate % 180 ? sw : sh,
    );
    const ctx = canvas.getContext('2d');
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((rotate * Math.PI) / 180);
    ctx.drawImage(
      bitmap,
      bitmap.width * edge,
      bitmap.height * edge,
      sw,
      sh,
      -sw / 2,
      -sh / 2,
      sw,
      sh,
    );
    bitmap.close();
    p.drawImage(
      await pdf.embedPng(await (await canvas.convertToBlob()).arrayBuffer()),
      { ...rect, opacity },
    );
  } else if (k === 'Link' || k === 'Note') {
    const annot = {
      Type: 'Annot',
      Subtype: k === 'Link' ? 'Link' : 'Text',
      Rect: [x, y, x + w, y + h],
      Border: [0, 0, 0],
      P: p.ref,
    };
    if (k === 'Link') {
      check(/^https?:\/\//i.test(a.text), 'Use an HTTP or HTTPS link.');
      annot.A = { S: 'URI', URI: S.of(new URL(a.text).href) };
    } else annot.Contents = P.PDFHexString.fromText(a.text || '');
    p.node.addAnnot(pdf.context.register(pdf.context.obj(annot)));
  } else if (k === 'Whiteout' || k === 'Highlight')
    p.drawRectangle({
      ...rect,
      opacity,
      color: k === 'Whiteout' ? rgb(1, 1, 1) : ink,
    });
  else if (k === 'Rectangle') p.drawRectangle({ ...rect, ...shape });
  else if (k === 'Circle')
    p.drawEllipse({
      x: x + w / 2,
      y: y + h / 2,
      xScale: w / 2,
      yScale: h / 2,
      ...shape,
    });
  else {
    const line = (start, end) =>
      p.drawLine({ start, end, color: ink, opacity, thickness: a.stroke || 2 });
    if (k === 'Draw') {
      const points = a.points.map(([u, v]) => ({
        x: x + w * u,
        y: y + h * (1 - v),
      }));
      for (let i = 1; i < points.length; i++) line(points[i - 1], points[i]);
    } else {
      const end = { x: x + w, y: k === 'Strike' ? y + h / 2 : y };
      line(
        { x, y: k === 'Strike' ? y + h / 2 : k === 'Underline' ? y : y + h },
        end,
      );
      if (k === 'Arrow')
        for (const angle of [-0.45, 0.45])
          line(end, {
            x: end.x - 10 * Math.cos(Math.atan2(h, w) + angle),
            y: end.y + 10 * Math.sin(Math.atan2(h, w) + angle),
          });
    }
  }
}
async function redact(data, pages) {
  const src = load(data);
  const clean = await PDFDocument.create();
  for (const [index, page] of pages.entries()) {
    check(
      !page.crop && !page.dimensions,
      'Export cropping or resizing before redacting.',
    );
    const p = f.FPDF_LoadPage(src.doc, index);
    const w = f.FPDF_GetPageWidth(p),
      h = f.FPDF_GetPageHeight(p);
    const W = Math.ceil(w * 2),
      H = Math.ceil(h * 2);
    check(W * H <= 20000000, 'Page too large for safe redaction.');
    const image = f.FPDFBitmap_Create(W, H, 0);
    check(image);
    f.FPDFBitmap_FillRect(image, 0, 0, W, H, 0xffffffff);
    f.FPDF_RenderPageBitmap(image, p, 0, 0, W, H, 0, 17);
    const ptr = f.FPDFBitmap_GetBuffer(image);
    const canvas = new OffscreenCanvas(W, H),
      ctx = canvas.getContext('2d');
    ctx.putImageData(
      new ImageData(
        new Uint8ClampedArray(m.HEAPU8.slice(ptr, ptr + 4 * W * H)),
        W,
        H,
      ),
      0,
      0,
    );
    f.FPDFBitmap_Destroy(image);
    f.FPDF_ClosePage(p);
    for (const a of page.items.filter(
      (a) => a.kind === 'Redact' && !a.deleted,
    )) {
      const { x, y, w: b, h: c } = a;
      check(
        x >= 0 && y >= 0 && x + b <= page.w && y + c <= page.h,
        'Keep redactions inside the page.',
      );
      const [l, t, r, s] = [
        [x, y, b, c],
        [page.h - y - c, x, c, b],
        [page.w - x - b, page.h - y - c, b, c],
        [y, page.w - x - b, c, b],
      ][page.r / 90];
      const area = [
        Math.floor((l * W) / w),
        Math.floor((t * H) / h),
        Math.ceil((r * W) / w) + 1,
        Math.ceil((s * H) / h) + 1,
      ];
      ctx.fillStyle = 'black';
      ctx.fillRect(...area);
      check(
        ctx.getImageData(...area).data.every((v, i) => i % 4 === 3 || v === 0),
        'Redaction verification failed.',
      );
    }
    const png = await clean.embedPng(
      await (await canvas.convertToBlob()).arrayBuffer(),
    );
    clean.addPage([w, h]).drawImage(png, { x: 0, y: 0, width: w, height: h });
  }
  src.close();
  const result = await clean.save();
  const verify = load(result);
  for (let n = 0; n < verify.count; n++) {
    const p = f.FPDF_LoadPage(verify.doc, n);
    check(
      f.FPDFPage_CountObjects(p) === 1 &&
        f.FPDFPageObj_GetType(f.FPDFPage_GetObject(p, 0)) === 3,
      'Redaction verification failed.',
    );
    f.FPDF_ClosePage(p);
  }
  verify.close();
  return result;
}
function sanitize(pdf) {
  for (const [, entry] of pdf.context.enumerateIndirectObjects()) {
    if (!(entry instanceof P.PDFDict)) continue;
    for (const name of [
      'AA',
      'OpenAction',
      'JavaScript',
      'EmbeddedFiles',
      'XFA',
    ])
      entry.delete(key(name));
    if (
      ['/JavaScript', '/Launch', '/SubmitForm', '/ImportData'].includes(
        String(entry.get(key('S'))),
      )
    ) {
      entry.delete(key('JS'));
      entry.delete(key('S'));
    }
  }
}
async function output(job) {
  const pages = job.pages;
  check(pages.length && pages.length <= 300);
  const files = job.files.map((file) => ({ ...file, data: bytes(file.data) }));
  async function prepare(file, group) {
    const src = load(file.data, file.password);
    const rewrite = group.some((p) =>
      p.items.some((a) => /^\d+$/.test(a.id) && a.kind !== 'Field'),
    );
    if (rewrite) remove(src, group);
    const data =
      rewrite || f.FPDF_GetSecurityHandlerRevision(src.doc) >= 0
        ? save(src.doc)
        : file.data;
    src.close();
    return PDFDocument.load(data, { updateMetadata: false });
  }
  const same =
    pages.every((p, i) => p.src === 0 && p.n === i) &&
    pages.length === files[0].count;
  const pdf = same
    ? await prepare(files[0], pages)
    : await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const fonts = new Map(),
    cache = new Map();
  for (const [index, page] of pages.entries()) {
    report('Applying page ' + (index + 1) + ' of ' + pages.length);
    let p;
    if (same) p = pdf.getPage(index);
    else if (page.src === -1) p = pdf.addPage([page.w, page.h]);
    else {
      const changed = page.items.some(
        (a) => /^\d+$/.test(a.id) && a.kind !== 'Field',
      );
      if (!changed && !cache.has(page.src))
        cache.set(page.src, await prepare(files[page.src], []));
      const original = changed
        ? await prepare(files[page.src], [page])
        : cache.get(page.src);
      check(
        !original.catalog.has(key('AcroForm')) ||
          !original.getForm().getFields().length,
        'Flatten the form and reopen the downloaded PDF before reordering or merging pages.',
      );
      const [copy] = await pdf.copyPages(original, [page.n]);
      p = pdf.addPage(copy);
    }
    p.setRotation(degrees(page.r));
    for (const a of page.items) await draw(pdf, p, a, fonts);
    if (page.crop) {
      const b = p.getCropBox(),
        c = page.crop;
      check(
        c.x >= 0 &&
          c.y >= 0 &&
          c.w > 0 &&
          c.h > 0 &&
          c.x + c.w <= b.width &&
          c.y + c.h <= b.height,
        'Check crop dimensions.',
      );
      p.setCropBox(b.x + c.x, b.y + b.height - c.y - c.h, c.w, c.h);
    }
    if (page.dimensions) {
      const [w, h] = page.dimensions;
      p.scale(w / p.getWidth(), h / p.getHeight());
    }
  }
  if (job.flatten && pdf.catalog.has(key('AcroForm'))) pdf.getForm().flatten();
  sanitize(pdf);
  const data = await pdf.save();
  if (
    pages.some((page) =>
      page.items.some((a) => a.kind === 'Redact' && !a.deleted),
    )
  )
    return redact(data, pages);
  return data;
}
self.onmessage = async ({ data: job }) => {
  try {
    f = await init({
      wasmBinary: await (await fetch('/pdfjs/pdfium.wasm')).arrayBuffer(),
    });
    m = f.pdfium;
    f.FPDF_InitLibrary();
    if (job.action === 'inspect')
      postMessage({ info: await inspect(job.files[0]) });
    else {
      const result = await output(job);
      postMessage({ result }, [result.buffer]);
    }
  } catch (e) {
    postMessage({ error: e.message || 'Local processing failed.' });
  }
};

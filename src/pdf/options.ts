export const formats: Record<string, string> = {
  'jpg-to-pdf': '.jpg,.jpeg,.png,.webp',
  'scan-to-pdf': '.jpg,.jpeg,.png,.webp',
  'word-to-pdf': '.doc,.docx',
  'excel-to-pdf': '.xls,.xlsx',
  'powerpoint-to-pdf': '.ppt,.pptx',
  'html-to-pdf': '.html,.htm',
};
export const multiple = [
  'merge-pdf',
  'organize-pdf',
  'compare-pdf',
  'jpg-to-pdf',
  'pdf-workflow',
];
export const office = [
  'word-to-pdf',
  'excel-to-pdf',
  'powerpoint-to-pdf',
  'pdf-to-pdfa',
];
export const steps = [
  'merge-pdf',
  'compress-pdf',
  'rotate-pdf',
  'watermark-pdf',
  'page-numbers',
  'protect-pdf',
];
export type Settings = Record<string, string>;
export const defaults: Settings = {
  level: 'Recommended',
  angle: '90',
  pages: '',
  split: 'Individual pages',
  interval: '2',
  resolution: '2',
  paper: 'A4',
  orientation: 'Auto',
  margin: '18',
  position: 'Center',
  numberPosition: 'Bottom center',
  font: 'Helvetica',
  start: '1',
  format: 'Page {n} of {total}',
  mark: 'Draft',
  opacity: '35',
  tilt: '-30',
  size: '32',
  left: '0',
  top: '0',
  right: '0',
  bottom: '0',
  enhance: 'Contrast',
  method: 'Local passage ranking',
  summary: 'Short summary',
  source: 'en',
  target: 'hi',
  mode: 'Text',
};
export type Tile = { file: number; page: number; angle: number; url: string };
export type Point = [number, number];
export type Input = {
  slug: string;
  files: File[];
  options: Settings;
  tiles: Tile[];
  steps: string[];
  corners: Point[];
  logo?: File;
  signal: AbortSignal;
  progress: (msg: string) => void;
};
export type Output = {
  file?: Blob;
  name?: string;
  note?: string;
  text?: string;
  diff?: { left: string; right: string; before: string; after: string }[];
};
export function ensure(ok: unknown, message: string): asserts ok {
  if (!ok) throw Error(message);
}
export const limits = '20 MB per file · 50 MB total · 100 pages · 12 files';
export function validate(files: File[], slug: string) {
  ensure(
    files.length <= 12 &&
      files.reduce((n, f) => n + f.size, 0) <= 50 * 1024 ** 2,
    limits,
  );
  for (const file of files) {
    ensure(file.size > 0 && file.size <= 20 * 1024 ** 2, limits);
    ensure(
      (formats[slug] || '.pdf')
        .split(',')
        .some((ext) => file.name.toLowerCase().endsWith(ext)),
      'Choose a supported file type.',
    );
  }
}
export const bytes = (n: number) =>
  n > 1048576
    ? (n / 1048576).toFixed(2) + ' MB'
    : (n / 1024).toFixed(1) + ' KB';

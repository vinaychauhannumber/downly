import type { PDFDocumentProxy } from 'pdfjs-dist';
export type Box = { x: number; y: number; w: number; h: number };
export type Item = Box & {
  id: string;
  kind: string;
  text?: string;
  size?: number;
  font?: string;
  family?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  align?: 'left' | 'center' | 'right';
  color?: string;
  bg?: string;
  leading?: number;
  spacing?: number;
  opacity?: number;
  stroke?: number;
  angle?: number;
  crop?: number;
  name?: string;
  field?: string;
  required?: boolean;
  readOnly?: boolean;
  maxLength?: number;
  defaultValue?: string;
  options?: string[];
  data?: string;
  points?: number[][];
  edited?: boolean;
  original?: Box;
  deleted?: boolean;
  confidence?: number;
  ocr?: string;
  baseline?: number;
};
export type Page = {
  src: number;
  n: number;
  w: number;
  h: number;
  r: number;
  items: Item[];
  crop?: Box;
  dimensions?: number[];
  key: string;
};
export type Source = {
  data: string;
  password: string;
  doc: PDFDocumentProxy;
  fingerprint: string;
};
export const uid = () => crypto.randomUUID();
export const box = ({ x, y, w, h }: Box) => ({ x, y, w, h });
export const style = ({ x, y, w, h }: Box) => ({
  left: x,
  top: y,
  width: w,
  height: h,
});
export const read = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(Error('File read failed'));
    r.readAsDataURL(file);
  });
export async function picture(file: File) {
  if (file.size > 8000000 || !/^image\/(jpeg|png|webp)$/.test(file.type))
    throw Error('Choose a JPG, PNG or WebP up to 8 MB.');
  const data = await read(file);
  const image = new Image();
  image.src = data;
  await image.decode();
  if (image.width * image.height > 20000000)
    throw Error('Choose an image under 20 megapixels.');
  return { data, w: 160, h: (160 * image.height) / image.width };
}
export const width = (p: Page) => (p.r % 180 ? p.h : p.w);
export const height = (p: Page) => (p.r % 180 ? p.w : p.h);

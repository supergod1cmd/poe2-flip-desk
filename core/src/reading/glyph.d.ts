// Types for glyph.js (the digit reader, carried over unchanged from 1.0.x).
import type { Anchors, Rect, Row } from './screen.ts';

export interface Pixels {
  w: number;
  h: number;
  /** RGBA, 4 bytes per pixel */
  data: Uint8Array | Uint8ClampedArray;
}
export interface GlyphRow {
  a: number;
  b: number;
  stock: number;
  okR: boolean;
  okS: boolean;
  yc: number;
  capH: number;
  txt: string;
}
export const GLYPH_T: { gw: number; gh: number; t: Record<string, string> };
export const GLYPH: {
  loadTemplates(T: typeof GLYPH_T): void;
  inkMap(img: Pixels): Float32Array;
  readRows(img: Pixels, area: { x0: number; x1: number; y0: number; y1: number }, opt?: { ink?: Float32Array }): { rows: any[]; capH: number };
  readonly ready: boolean;
};
export function glyphRead(
  crop: (r: Rect) => Promise<Pixels>,
  an: Anchors | null,
  Z: { mid: Rect } | null,
  W: number,
  H: number
): Promise<{ A: GlyphRow[]; C: GlyphRow[]; crop: Rect } | null>;
export function mergeRows(ocr: Row[], gl: GlyphRow[] | undefined): Row[];

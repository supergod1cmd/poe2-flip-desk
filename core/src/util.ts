// Small helpers used everywhere. Pure functions only.

/** A lower-case id made of words and dashes: "Orb of Annulment" -> "orb-of-annulment". */
export const slug = (s: unknown): string =>
  String(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** A short random id for recipes, readings and pools. */
export const uid = (): string => Math.random().toString(36).slice(2, 9);

/** Text from outside the app (friends' readings, poe.ninja, poe2scout), cut down to what item and
 *  player names need: letters, digits, spaces and a few marks. */
export const cleanName = (s: unknown, max = 80): string =>
  String(s ?? '')
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\p{M} '’,.:()+&-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

/** Item ids are lower-case words and dashes. */
export const idOk = (id: unknown): id is string => typeof id === 'string' && /^[a-z0-9][a-z0-9-]{0,79}$/.test(id);

/** A number typed by a person: "1,5", "1.5", "3/2" and spaces all work. NaN when empty or not a number. */
export function num(s: unknown): number {
  if (s === undefined || s === null) return NaN;
  let t = String(s).trim().replace(/,/g, '.').replace(/\s/g, '');
  if (!t) return NaN;
  if (/^[0-9.]+\/[0-9.]+$/.test(t)) {
    const [a, b] = t.split('/').map(Number);
    return b ? a / b : NaN;
  }
  const v = Number(t);
  return isFinite(v) ? v : NaN;
}

/** A number for display: fewer decimals for bigger numbers, "—" when unknown. */
export function fnum(x: number, dp?: number): string {
  if (!isFinite(x)) return '—';
  const a = Math.abs(x);
  const d = dp ?? (a >= 1000 ? 0 : a >= 100 ? 1 : a >= 1 ? 2 : a >= 0.1 ? 3 : a >= 0.01 ? 4 : 5);
  return x.toLocaleString('en-US', { maximumFractionDigits: d });
}

/** A multiplier as a percentage change: 1.05 -> "+5.00%". */
export function pct(m: number): string {
  if (!isFinite(m)) return '—';
  const v = (m - 1) * 100;
  return (v > 0 ? '+' : '') + v.toFixed(Math.abs(v) < 10 ? 2 : 1) + '%';
}

/** CSS class for a multiplier: pos / neg / mute / dim. */
export const cls = (m: number): string =>
  !isFinite(m) ? 'dim' : m > 1.0005 ? 'pos' : m < 0.9995 ? 'neg' : 'mute';

/** A tidy decimal string for a stored ratio. */
export const tidy = (v: number): string => String(+(+v).toPrecision(v >= 100 ? 6 : 4));

export const gcd = (a: number, b: number): number => {
  a = Math.round(a);
  b = Math.round(b);
  while (b) [a, b] = [b, a % b];
  return a;
};

/** Smallest whole-number form of a ratio, e.g. 7.4 : 1 -> 37 : 5 (the step an order fills in at exactly that ratio). */
export function rat(w: number, h: number): [number, number] {
  const d = (x: number) => {
    const t = String(+(+x).toPrecision(9));
    const i = t.indexOf('.');
    return i < 0 ? 0 : t.length - i - 1;
  };
  const k = 10 ** Math.min(6, Math.max(d(w), d(h)));
  const W = Math.round(w * k),
    H = Math.round(h * k),
    g = gcd(W, H) || 1;
  return [W / g, H / g];
}

/** A ratio as the game shows it: "3.2 : 1" or "1 : 40". */
export const ratioTxt = (w: number, h: number): string =>
  !(w > 0 && h > 0) ? '—' : w >= h ? fnum(w / h) + ' : 1' : '1 : ' + fnum(h / w);

/** Time since t, short: "12s ago", "5m ago", "3h ago", "2d ago"; "—" when never. */
export const ago = (t: number | undefined, now = Date.now()): string => {
  if (!t) return '—';
  const s = Math.max(0, (now - t) / 1000);
  return s < 60
    ? Math.round(s) + 's ago'
    : s < 3600
      ? Math.round(s / 60) + 'm ago'
      : s < 86400
        ? Math.round(s / 3600) + 'h ago'
        : Math.round(s / 86400) + 'd ago';
};
/** Same without " ago": "12s", "5m". */
export const age = (t: number | undefined, now = Date.now()): string => ago(t, now).replace(' ago', '');
/** Currency names compared loosely: lower case, curly quotes straightened, other marks dropped. */
export const normName = (s: unknown): string =>
  String(s)
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/[^a-z0-9' ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

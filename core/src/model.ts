// The shapes of PoE2 Flip Desk's data. The saved state keeps 1.0.x's format, so a 1.0.x
// state.json imports as it is (see state.ts for the upgrade steps).

/** The three currencies prices are kept in: Exalted, Chaos, Divine. */
export type Market = 'ex' | 'c' | 'div';
export const MARKETS: Market[] = ['ex', 'c', 'div'];

/** An exchange ratio exactly as the game shows it: [I want, I have, stock], as typed strings. */
export type Triple = [string, string, string];
/** b = buy side (I want ITEM : I have CURRENCY); s = sell side (I want CURRENCY : I have ITEM). */
export type Sides = { b: Triple; s: Triple };

export interface Depth {
  t: number;
  asks?: [number, number][];
  bids?: [number, number][];
}

export interface Item {
  id: string;
  name: string;
  /** your own picture (data:image/... only); others come from the picture list by id */
  icon?: string;
  /** picture address on GGG's image server, for items learned at runtime */
  img?: string;
  badge: '' | 'G' | 'P' | string;
  group: string;
  r: Record<Market, Sides>;
  /** gold fee to receive 1, as typed ('' when unknown) */
  g: string;
  watch: boolean;
  /** when each side was last read: { exb, exs, cb, cs, divb, divs } */
  ts?: Record<string, number>;
  /** price levels from the last reading, per market */
  d?: Partial<Record<Market, Depth>>;
  [k: string]: unknown;
}

export interface Qty {
  id: string;
  q: number;
}
export interface Recipe {
  id: string;
  name: string;
  inputs: Qty[];
  outputs: Qty[];
  verified: boolean;
  flip: boolean;
  gold: string;
  note?: string;
  tpl?: boolean;
  [k: string]: unknown;
}

export interface PoolMember {
  id: string;
  w: number;
}
export interface Pool {
  id: string;
  name: string;
  members: PoolMember[];
  inQty: number;
  buy: string;
  batch: string;
  gold: string;
  useTally: boolean;
  src?: string;
  warn?: string;
  dropped?: number;
  [k: string]: unknown;
}

export interface Rates {
  c: string;
  cBuy: string;
  linked: boolean;
  divC: string;
  divEx: string;
  ts?: { c?: number; divC?: number; divEx?: number };
  [k: string]: unknown;
}

/** The whole saved desk. Fields beyond these are kept as they are. */
export interface State {
  v: number;
  savedAt: number;
  unit: Market;
  bank: string;
  bankU: Market;
  spread: boolean;
  onlyPos: boolean;
  sort: string;
  rates: Rates;
  items: Item[];
  recipes: Recipe[];
  pools: Pool[];
  tally: Record<string, Record<string, number>>;
  pool: string;
  example: boolean;
  open: Record<string, boolean>;
  tpl3: boolean;
  showUnp: boolean;
  gems: any;
  share: { me: string; seen: Record<string, unknown>; who: Record<string, unknown>; [k: string]: unknown };
  online: { url?: string; key?: string; last?: number; out?: any[]; off?: boolean; [k: string]: unknown };
  [k: string]: any;
}

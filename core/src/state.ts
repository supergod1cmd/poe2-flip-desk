// The saved desk: defaults, and the steps that bring any saved state (1.0.x included) up to date.
// Ported from 1.0.x (01-catalogue defaults, 02-state, 15-live-reader liveInit / blankReset /
// wipePricing / priceEpochCheck, 18-desktop applyInvite, the start-up order in 38-events).
import {
  BELTON,
  BELTON_SRC,
  CAT,
  CATS,
  EMO,
  ESS,
  ESSW,
  ETIER,
  GOLD,
  ODDS,
  blankItem,
  blankR,
  essName,
  migrate,
  newPools,
  tplRecipes
} from './catalogue.ts';
import { gemDefaults } from './gems.ts';
import type { Pool, Recipe, State } from './model.ts';
import { slug, uid } from './util.ts';

/** The one-time wipe to a blank desk that 1.0.x did on 2026-12-05. */
export const RESET_TAG = 'blank-2026-12-05';
/** Prices start from scratch at this moment: older readings (yours or friends') are refused. */
export const PRICE_EPOCH = 1796824838280;
export const HOTKEYS = ['Alt+Shift+F9', 'Ctrl+Shift+F9', 'Alt+Shift+F10', 'Alt+Shift+S', 'Alt+Shift+D', 'Ctrl+Shift+S'];

export function defaults(): State {
  const items = CAT.map(c =>
    blankItem({
      id: slug(c.name),
      name: c.name,
      badge: c.badge,
      group: c.group,
      g: GOLD[c.name] !== undefined ? String(GOLD[c.name]) : ''
    })
  );
  const recipes: Recipe[] = [
    {
      id: uid(),
      name: 'Vendor a Greater Orb of Augmentation',
      inputs: [{ id: 'greater-orb-of-augmentation', q: 1 }],
      outputs: [{ id: 'orb-of-augmentation', q: 3 }],
      verified: false,
      flip: true,
      gold: '',
      note: 'Reported tech. I could not confirm this vendor recipe in the wiki, poe2db or patch notes. Sell one to a vendor, then correct the output quantity.'
    }
  ];
  for (let i = 0; i < 9; i++)
    recipes.push({
      id: uid(),
      name: 'Bench: 3 ' + EMO[i] + ' → 1 ' + EMO[i + 1],
      inputs: [{ id: slug(EMO[i]), q: 3 }],
      outputs: [{ id: slug(EMO[i + 1]), q: 1 }],
      verified: true,
      flip: true,
      gold: '',
      note: 'Reforging Bench: 3 of the same Liquid Emotion → 1 of the next tier (not Ancient ones).'
    });
  recipes.push(...tplRecipes(recipes));
  const mem = (r: boolean) => CATS.map(c => ({ id: slug((r ? 'Refined ' : '') + c[1] + ' Catalyst'), w: BELTON[c[1]] }));
  const pools: Pool[] = [
    {
      id: 'cat',
      name: 'Catalysts',
      members: mem(false),
      inQty: 3,
      buy: 'auto',
      batch: '300',
      gold: '',
      useTally: false,
      src: ODDS.cat.src,
      warn: ODDS.cat.warn
    },
    {
      id: 'rcat',
      name: 'Refined catalysts',
      members: mem(true),
      inQty: 3,
      buy: 'auto',
      batch: '60',
      gold: '',
      useTally: false,
      src: ODDS.rcat.src
    }
  ];
  pools.push(...newPools());
  return {
    v: 2,
    savedAt: 0,
    unit: 'ex',
    bank: '100',
    bankU: 'ex',
    spread: false,
    onlyPos: false,
    sort: 'm',
    rates: { c: '', cBuy: '', linked: true, divC: '', divEx: '' },
    items,
    recipes,
    pools,
    tally: {},
    pool: 'cat',
    example: false,
    open: {},
    tpl3: true,
    showUnp: false,
    gems: gemDefaults(),
    share: { me: '', seen: {}, who: {} },
    online: {}
  };
}

/** Brings a loaded state (any version, 1.0.x included) up to date. The 02-state steps of 1.0.x. */
function upgrade(st: State): State {
  st.open = st.open || {};
  const have = new Set(st.items.map(i => i.id));
  CAT.forEach(c => {
    const id = slug(c.name);
    if (!have.has(id))
      st.items.push(
        blankItem({ id, name: c.name, badge: c.badge, group: c.group, g: GOLD[c.name] !== undefined ? String(GOLD[c.name]) : '' })
      );
  });
  const ph = new Set(st.pools.map(x => x.id));
  newPools().forEach(x => {
    if (!ph.has(x.id)) st.pools.push(x);
  });
  // Pictures come from the game's image server by item id; only your own uploaded pictures stay.
  st.items.forEach(i => {
    if (i.icon && !/^data:image\//.test(i.icon)) delete i.icon;
  });
  st.pools = st.pools.filter(x => x.id !== 'gess');
  if (st.pool === 'gess') st.pool = 'cat';
  if (!st.oddsV3) {
    st.oddsV3 = 1;
    const sp = st.pools.find(x => x.id === 'sc');
    if (sp) {
      sp.src = ODDS.sc.src;
      sp.warn = ODDS.sc.warn;
    }
  }
  if (!st.oddsV2) {
    st.oddsV2 = 1;
    for (const pl of st.pools) {
      if (pl.id === 'cat') {
        pl.members.forEach(m => {
          const c = CATS.find(c => slug(c[1] + ' Catalyst') === m.id);
          if (c) m.w = BELTON[c[1]];
        });
        pl.src = ODDS.cat.src;
        pl.warn = ODDS.cat.warn;
      }
      if (pl.id === 'rcat') pl.src = ODDS.rcat.src;
      if (pl.id === 'pess') {
        pl.members.forEach(m => {
          const e = ESS.find(e => slug(essName(e, ETIER[3])) === m.id);
          if (e) m.w = ESSW[e[0]] || 1;
        });
        pl.src = ODDS.pess.src;
        pl.warn = ODDS.pess.warn;
      }
    }
  }
  if (!st.gems || !Array.isArray(st.gems.list)) st.gems = gemDefaults();
  st.share = st.share || { me: '', seen: {}, who: {} };
  st.online = st.online || {};
  for (const it of st.items) if ((it.g === '' || it.g == null) && GOLD[it.name] !== undefined) it.g = String(GOLD[it.name]);
  if (!st.tpl3) {
    st.recipes.push(...tplRecipes(st.recipes));
    st.tpl3 = true;
  }
  st.recipes.forEach(r => {
    if (r.flip === undefined) r.flip = true;
  });
  const rp = st.pools.find(x => x.id === 'rcat');
  if (rp && /^Assumption/.test(rp.src || '')) {
    rp.src = BELTON_SRC;
    rp.members.forEach(m => {
      const c = CATS.find(c => slug('Refined ' + c[1] + ' Catalyst') === m.id);
      if (c) m.w = BELTON[c[1]];
    });
  }
  // 1.1.0: sharing through a shared folder is gone; only Supabase sharing remains.
  if (st.share) delete st.share.dir;
  if (st.shareVia) st.shareVia = 'online';
  return st;
}

/** Live data defaults (1.0.x liveInit). */
export function liveInit(st: State): State {
  const s = (st.scan = Object.assign({ hotkey: 'Alt+Shift+F9', n: 0 }, st.scan || {}));
  if (!HOTKEYS.includes(s.hotkey)) s.hotkey = 'Alt+Shift+F9';
  st.book = st.book || {};
  st.log = Array.isArray(st.log) ? st.log : [];
  st.ref = st.ref || {};
  st.refMeta = st.refMeta || {};
  st.ninja = Object.assign({ league: 'auto', use: true }, st.ninja || {});
  st.rates.ts = st.rates.ts || {};
  st.rates.src = st.rates.src || {};
  st.conv = st.conv || {};
  st.items.forEach(i => {
    i.ts = i.ts || {};
    i.src = i.src || {};
    i.r = i.r || blankR();
    if (!i.r.div) i.r.div = { b: ['', '1', ''], s: ['', '', ''] };
  });
  return st;
}

/** The one-time wipe to a blank desk; keeps the hotkey, look, music, Supabase and your name. */
export function blankReset(old: State | null): State {
  const hk = old && old.scan && old.scan.hotkey,
    sh = old && old.share,
    sk = old && old.skin,
    mu = old && old.music,
    ol = old && old.online,
    sv = old && old.shareVia;
  const st = defaults();
  if (sk) st.skin = sk;
  if (mu === false) st.music = false;
  if (ol) st.online = ol;
  if (sv) st.shareVia = sv;
  st.resetTag = RESET_TAG;
  st.scan = { hotkey: hk && hk !== 'Alt+Shift+S' ? hk : 'Alt+Shift+F9', n: 0 };
  st.share = Object.assign({ me: '', who: {} }, sh || {}, { seen: {} });
  delete st.share.dir;
  return st;
}

/** Start pricing from scratch: every price, order list, rate and reading goes; anything older than
 *  `cut` is refused from then on. */
export function wipePricing(st: State, cut: number): void {
  st.items.forEach(i => {
    i.r = blankR();
    i.example = false;
    delete i.ts;
    delete i.src;
    delete i.d;
  });
  st.book = {};
  st.log = [];
  st.rates = { c: '', cBuy: '', linked: true, divC: '', divEx: '' };
  st.ref = {};
  if (st.refMeta) {
    delete st.refMeta.t;
    delete st.refMeta.n;
  }
  st.mmN = {};
  st.flipN = {};
  st.example = false;
  st.priceCut = cut;
  if (st.ninja) st.ninja.use = false;
  if (st.gems && Array.isArray(st.gems.list))
    st.gems.list.forEach((g: any) => {
      g.start = '';
      g.vals = { lvl: '', sock: '', q23: '', q2122: '', none: '', brick: '' };
    });
  if (st.online) {
    st.online.out = [];
    st.online.last = 0;
  }
  if (st.share) {
    st.share.seen = {};
    st.share.who = {};
  }
}
/** Applies the clean pricing start once. True when it wiped. */
export function priceEpochCheck(st: State): boolean {
  if ((st.priceEpoch || 0) >= PRICE_EPOCH) return false;
  wipePricing(st, Math.max(PRICE_EPOCH, st.priceCut || 0));
  st.priceEpoch = PRICE_EPOCH;
  return true;
}

/** A group invite built into a private installer: joins that Supabase group unless you turned sharing off. */
export function applyInvite(st: State, inv: { u: string; k: string } | null): void {
  if (!st.online) st.online = {};
  const on = !!(st.online.url && st.online.key && !st.online.off);
  if (inv && inv.u && inv.k && !on && !st.online.off) {
    st.online = { url: String(inv.u), key: String(inv.k), last: 0 };
    st.shareVia = 'online';
  }
}

/** Loads any saved desk (1.0.x state.json included) the way 1.0.x did at start-up. */
export function loadState(raw: unknown, opts: { invite?: { u: string; k: string } | null } = {}): {
  st: State;
  changed: boolean;
} {
  let st = defaults();
  let changed = false;
  const o = migrate(raw && typeof raw === 'object' ? JSON.parse(JSON.stringify(raw)) : null);
  if (o && o.v === 2 && Array.isArray(o.items)) st = Object.assign(defaults(), o, { tpl3: !!o.tpl3 });
  else changed = true;
  st = upgrade(st);
  if (st.resetTag !== RESET_TAG) {
    st = blankReset(st);
    changed = true;
  }
  applyInvite(st, opts.invite || null);
  if (priceEpochCheck(st)) changed = true;
  liveInit(st);
  return { st, changed };
}

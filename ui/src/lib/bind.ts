// Typed-in values, as 1.0.x's data-b bindings: a key names where the value lives in the desk.
//   x|<item>|<market>|<b|s>|<0|1>   an exchange ratio box (I want : I have)
//   g|<item>                         gold fee to receive 1
//   r|<rate>                         the rates strip
//   sc|<key>  nj|<key>  s|<key>       screen reader, poe.ninja, and top-level settings
//   pool|<key>                       the current reforge pool
//   gm|<key>  gv|<key>  gs|<key>      the current gem project (fields, values, sell toggles)
// `bnd(key)` gives an input its value and an oninput that stores the value and recalculates.
import { currentGem } from '@pfd/core';
import { app } from './app.svelte';

const pool = () => app.st.pools.find((p: any) => p.id === app.st.pool) || app.st.pools[0];
const gp = (): any => currentGem(app.desk);

export function getBind(b: string): any {
  const k = b.split('|');
  const st: any = app.st;
  switch (k[0]) {
    case 'x': {
      const it = app.desk.item(k[1]);
      return it?.r?.[k[2] as 'ex']?.[k[3] as 'b']?.[+k[4]] ?? '';
    }
    case 'g':
      return app.desk.item(k[1])?.g ?? '';
    case 'r':
      return st.rates[k[1]] ?? '';
    case 'sc':
      return st.scan?.[k[1]] ?? '';
    case 'nj':
      return st.ninja?.[k[1]] ?? '';
    case 's':
      return st[k[1]] ?? '';
    case 'pool':
      return pool()?.[k[1]] ?? '';
    case 'gm':
      return gp()?.[k[1]] ?? '';
    case 'gv':
      return gp()?.vals?.[k[1]] ?? '';
    case 'gs':
      return gp()?.sell?.[k[1]] ?? false;
  }
  return '';
}

export function setBind(b: string, v: any): void {
  const k = b.split('|');
  const st: any = app.st;
  if (k[0] === 'x') {
    const it: any = app.desk.item(k[1]);
    if (it) {
      // the Divine market is added the first time a price is typed in it
      if (!it.r[k[2]]) it.r[k[2]] = { b: ['', '', ''], s: ['', '', ''] };
      (it.r as any)[k[2]][k[3]][+k[4]] = v;
      it.example = false;
      if (+k[4] < 2) {
        (it.ts = it.ts || {})[k[2] + k[3]] = String(v).trim() ? Date.now() : 0;
        (it.src = it.src || {})[k[2] + k[3]] = 'typed';
      }
    }
  } else if (k[0] === 'g') {
    const it = app.desk.item(k[1]);
    if (it) it.g = v;
  } else if (k[0] === 'r') {
    st.rates[k[1]] = v;
    (st.rates.ts = st.rates.ts || {})[k[1]] = Date.now();
    (st.rates.src = st.rates.src || {})[k[1]] = 'typed';
  } else if (k[0] === 'sc') {
    st.scan[k[1]] = k[1] === 'burst' ? v === '1' : v;
  } else if (k[0] === 'nj') {
    st.ninja[k[1]] = k[1] === 'use' ? v === '1' : v;
    if (k[1] === 'league') st.refMeta.t = 0;
  } else if (k[0] === 's') st[k[1]] = v;
  else if (k[0] === 'pool') {
    const p = pool();
    if (p) p[k[1]] = v;
  } else if (k[0] === 'gm') {
    const g = gp();
    if (g) {
      g[k[1]] = k[1] === 'startLow' ? v === true || v === '1' : v;
      if (k[1] !== 'name' && k[1] !== 'batch') g.example = false;
    }
  } else if (k[0] === 'gv') {
    const g = gp();
    if (g) {
      g.vals[k[1]] = v;
      g.example = false;
    }
  } else if (k[0] === 'gs') {
    const g = gp();
    if (g) g.sell[k[1]] = !!v;
  }
}

/** Spread on a text input: `<input {...bnd('r|c')} />`. */
export function bnd(b: string) {
  void app.ver;
  return {
    value: String(getBind(b) ?? ''),
    oninput: (e: Event) => {
      setBind(b, (e.currentTarget as HTMLInputElement).value);
      app.changed();
    }
  };
}
/** Spread on a <select> (mark the chosen <option> with `selected`). */
export function bsel(b: string, after?: () => void) {
  return {
    onchange: (e: Event) => {
      setBind(b, (e.currentTarget as HTMLSelectElement).value);
      app.changed();
      after?.();
    }
  };
}
/** Spread on a checkbox. */
export function bchk(b: string) {
  void app.ver;
  return {
    checked: !!getBind(b),
    onchange: (e: Event) => {
      setBind(b, (e.currentTarget as HTMLInputElement).checked);
      app.changed();
    }
  };
}

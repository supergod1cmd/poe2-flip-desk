<!-- The last 24 hours for one pair: price range and average per hour, your two orders, and the volume underneath.
     Falls back to the simple bar when there is no hourly data. Same drawing as 1.0.x mmChart / mmBar. -->
<script lang="ts">
  import { fnum, ggHourly } from '@pfd/core';
  import { gg } from '../lib/gg.svelte';
  let { r }: { r: any } = $props();
  const C = $derived.by(() => {
    void gg.ver;
    const H = ggHourly(gg.data, r.X.name, r.Q.name);
    if (!H.length || !H.some((o: any) => o.vx > 0)) return null;
    const W = 480,
      L = 46,
      Rg = 84,
      T = 10,
      PH = 92,
      VT = T + PH + 14,
      VH = 34,
      XL = VT + VH + 14,
      HT = XL + 4,
      n = H.length,
      sw = (W - L - Rg) / n,
      cx = (i: number) => L + (i + 0.5) * sw;
    const lows = H.map((o: any) => o.lo).filter((x: number) => x > 0).sort((a: number, b: number) => a - b),
      highs = H.map((o: any) => o.hi).filter((x: number) => x > 0).sort((a: number, b: number) => a - b);
    const q = (a: number[], f: number) => (a.length ? a[Math.min(a.length - 1, Math.floor(f * a.length))] : NaN);
    let lo = Math.min(...[q(lows, 0.1), r.buy, r.bid].filter(x => x > 0)),
      hi = Math.max(...[q(highs, 0.9), r.sell, r.ask].filter(x => x > 0));
    const pad = (hi - lo || hi * 0.02 || 1) * 0.1;
    lo -= pad;
    hi += pad;
    const y = (p: number) => T + PH - ((Math.min(hi, Math.max(lo, p)) - lo) / (hi - lo)) * PH;
    const vmax = Math.max(...H.map((o: any) => o.vx)) || 1;
    const tm = (h: number) => String(new Date(h * 1000).getHours()).padStart(2, '0') + ':00';
    const yb = y(r.buy),
      ys = y(r.sell);
    let lb = yb,
      ls = ys;
    if (lb - ls < 12) {
      const m = (lb + ls) / 2;
      lb = m + 6;
      ls = m - 6;
    }
    let path = '',
      on = false;
    H.forEach((o: any, i: number) => {
      if (o.avg > 0) {
        path += (on ? ' L' : ' M') + `${cx(i).toFixed(1)},${y(o.avg).toFixed(1)}`;
        on = true;
      } else on = false;
    });
    const bars = H.map((o: any, i: number) => {
      const x = cx(i);
      const y1 = o.lo > 0 && o.hi > 0 ? y(o.hi) : NaN,
        y2 = o.lo > 0 && o.hi > 0 ? Math.max(y(o.lo), y1 + 2) : NaN;
      const h = o.vx > 0 ? Math.max(1.5, (o.vx / vmax) * VH) : 0;
      const tip = `${tm(o.h)} — ${o.vx > 0 ? `${fnum(o.vx, 0)} traded · ${o.lo > 0 ? fnum(o.lo) + (o.hi > o.lo ? ' – ' + fnum(o.hi) : '') : '—'}${o.avg > 0 ? ' · average ' + fnum(o.avg) : ''}` : 'no trades'}`;
      return { x, y1, y2, avgY: o.avg > 0 ? y(o.avg) : NaN, h, tip };
    });
    const ticks = [0, Math.floor((n - 1) / 2), n - 1].map(i => ({ x: cx(i), t: tm(H[i].h) }));
    return { W, L, Rg, T, PH, VT, VH, XL, HT, n, sw, lo, hi, yb, ys, lb, ls, path, bars, vmax, ticks };
  });
  const B = $derived.by(() => {
    if (C || !(r.buy > 0)) return null;
    const g = r.g || {};
    const lo = Math.min(r.bid, g.lo > 0 ? g.lo : r.bid),
      hi = Math.max(r.ask, g.hi > 0 ? g.hi : r.ask);
    const W = 420,
      x = (p: number) => 50 + ((p - lo) / (hi - lo || 1)) * (W - 100);
    return {
      W,
      x,
      g,
      marks: [
        [r.bid, 'var(--dim)', 'best buyer', 8],
        [r.ask, 'var(--dim)', 'best seller', 8],
        [r.buy, 'var(--pos)', 'your buy', 48],
        [r.sell, 'var(--gold)', 'your sell', 56]
      ] as [number, string, string, number][]
    };
  });
</script>

{#if C}<svg viewBox="0 0 {C.W} {C.HT}" class="mmchart" role="img" aria-label="Price range and volume for each of the last {C.n} hours"
    ><line x1={C.L} x2={C.W - C.Rg + 4} y1={C.ys} y2={C.ys} stroke="var(--gold)" stroke-dasharray="4 3" stroke-width="1.2" /><line
      x1={C.L}
      x2={C.W - C.Rg + 4}
      y1={C.yb}
      y2={C.yb}
      stroke="var(--pos)"
      stroke-dasharray="4 3"
      stroke-width="1.2"
    /><text x={C.W - C.Rg + 8} y={C.ls + 3.5} fill="var(--gold)" font-size="11">sell {fnum(r.sell)}</text><text
      x={C.W - C.Rg + 8}
      y={C.lb + 3.5}
      fill="var(--pos)"
      font-size="11">buy {fnum(r.buy)}</text
    ><text x={C.L - 6} y={C.T + 4} fill="var(--dim)" font-size="10" text-anchor="end">{fnum(C.hi)}</text><text
      x={C.L - 6}
      y={C.T + C.PH}
      fill="var(--dim)"
      font-size="10"
      text-anchor="end">{fnum(C.lo)}</text
    ><line x1={C.L} x2={C.W - C.Rg + 4} y1={C.T + C.PH + 0.5} y2={C.T + C.PH + 0.5} stroke="var(--line2)" />{#if C.path}<path
        d={C.path}
        fill="none"
        stroke="var(--ink)"
        stroke-opacity=".35"
        stroke-width="1"
      />{/if}{#each C.bars as b}{#if !isNaN(b.y1)}<line
          x1={b.x}
          x2={b.x}
          y1={b.y1}
          y2={b.y2}
          stroke="var(--wick)"
          stroke-width="4"
          stroke-linecap="round"
        />{/if}{#if !isNaN(b.avgY)}<circle cx={b.x} cy={b.avgY} r="2.3" fill="var(--ink)" />{/if}{#if b.h}<rect
          x={b.x - C.sw * 0.32}
          y={C.VT + C.VH - b.h}
          width={C.sw * 0.64}
          height={b.h}
          rx="1.5"
          fill="var(--vbar)"
        />{/if}<rect x={b.x - C.sw / 2} y={C.T} width={C.sw} height={C.VT + C.VH - C.T} fill="transparent"><title>{b.tip}</title></rect>{/each}<text
      x={C.L - 6}
      y={C.VT + 8}
      fill="var(--dim)"
      font-size="10"
      text-anchor="end">{fnum(C.vmax, 0)}</text
    ><text x={C.W - C.Rg + 8} y={C.VT + C.VH - 2} fill="var(--dim)" font-size="10">traded / h</text>{#each C.ticks as t}<text
        x={t.x}
        y={C.XL}
        fill="var(--dim)"
        font-size="10"
        text-anchor="middle">{t.t}</text
      >{/each}</svg
  >
  <p class="small dim" style="margin:2px 0 0">
    Bars: lowest to highest price each hour, dots: the average, dashed: your buy and sell. Bottom: {r.X.name} traded each hour. Hover an hour for its
    numbers.
  </p>{:else if B}<svg viewBox="0 0 {B.W} 58" class="mmbar" role="img" aria-label="Where your orders sit"
    >{#if B.g.lo > 0}<rect x={B.x(B.g.lo)} y="16" width={Math.max(2, B.x(B.g.hi) - B.x(B.g.lo))} height="12" rx="3" fill="var(--rest)" />{/if}{#if B.g.avg > 0}<circle
        cx={B.x(B.g.avg)}
        cy="22"
        r="3"
        fill="var(--ink)"
      />{/if}{#each B.marks as [p, c, lab, yy]}<line x1={B.x(p)} x2={B.x(p)} y1="10" y2="34" stroke={c} stroke-width="2" /><text
        x={B.x(p)}
        y={yy}
        fill={c}
        font-size="10"
        text-anchor="middle">{lab}</text
      >{/each}</svg
  >{/if}

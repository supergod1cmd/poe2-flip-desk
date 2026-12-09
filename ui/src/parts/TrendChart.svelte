<!-- One item's price over the league days: this league, the earlier leagues (scaled to today's price), and the
     expected path with the range the earlier leagues span. Same drawing as 1.0.x trChart. -->
<script lang="ts">
  import { fnum, trPct, trShort } from '@pfd/core';
  import { TR_COL } from '../lib/trends.svelte';
  let { r, h, inDiv, db }: { r: any; h: number; inDiv: boolean; db: any } = $props();
  const near = (P: Record<number, number>, d: number) => (P[d] > 0 ? P[d] : P[d - 1] > 0 ? P[d - 1] : P[d + 1] > 0 ? P[d + 1] : NaN);
  const C = $derived.by(() => {
    const S = r.S,
      D = r.d,
      cur = db.cur,
      x0 = Math.max(0, D - 28),
      x1 = D + h,
      W = 540,
      Lg = 50,
      Rg = 64,
      T = 10,
      PH = 160,
      HT = T + PH + 30;
    const f = r.f;
    if (!f) return null;
    const cx = (d: number) => Lg + ((d - x0) / (x1 - x0)) * (W - Lg - Rg);
    const now = r.now;
    const lines: { n: string; pts: [number, number][]; c: string }[] = [];
    (db.prev || []).forEach((n: string, i: number) => {
      const P = S[n];
      const a = P && near(P, D);
      if (!(a > 0)) return;
      const k = now / a;
      const pts: [number, number][] = [];
      for (let d = x0; d <= x1; d++) if (P[d] > 0) pts.push([d, P[d] * k]);
      if (pts.length > 1) lines.push({ n, pts, c: TR_COL[i % 5] });
    });
    const curP: [number, number][] = [];
    for (let d = x0; d <= D; d++) if (S[cur][d] > 0) curP.push([d, S[cur][d]]);
    const fc: [number, number][] = [
        [D, now],
        [x1, now * Math.exp(f.mv)]
      ],
      band = [now * Math.exp(f.lo), now * Math.exp(f.hi)];
    const all = [...curP, ...fc, ...lines.flatMap(l => l.pts)]
      .map(p => p[1])
      .concat(band)
      .filter(v => v > 0);
    let lo = Math.min(...all),
      hi = Math.max(...all);
    if (hi / lo < 1.04) {
      const m = Math.sqrt(hi * lo);
      lo = m / 1.03;
      hi = m * 1.03;
    }
    const lL = Math.log(lo),
      lH = Math.log(hi),
      pad = (lH - lL) * 0.08;
    const y = (v: number) => T + PH - ((Math.log(v) - lL + pad) / (lH - lL + 2 * pad)) * PH;
    const path = (pts: [number, number][]) => pts.map((p, i) => (i ? 'L' : 'M') + cx(p[0]).toFixed(1) + ',' + y(p[1]).toFixed(1)).join(' ');
    const labs: { y: number; c: string; t: string; b?: number }[] = lines.map(l => ({ y: y(l.pts[l.pts.length - 1][1]), c: l.c, t: trShort(l.n) }));
    labs.push({ y: y(fc[1][1]), c: 'var(--gold)', t: trPct(f.mv), b: 1 });
    labs.sort((a, b) => a.y - b.y);
    for (let i = 1; i < labs.length; i++) if (labs[i].y - labs[i - 1].y < 11) labs[i].y = labs[i - 1].y + 11;
    const over = labs.length ? labs[labs.length - 1].y - (T + PH) : 0;
    if (over > 0) labs.forEach(l => (l.y -= over));
    return {
      W, HT, T, PH, Lg, Rg, D, x0, x1, now, cx, y, band, lines, labs, lL, lH, pad,
      curPath: path(curP),
      fcPath: path(fc),
      linePaths: lines.map(l => ({ d: path(l.pts), c: l.c }))
    };
  });
  const u = $derived(inDiv ? 'div' : 'ex');
</script>

{#if C}<svg viewBox="0 0 {C.W} {C.HT}" class="trchart" role="img" aria-label="Price over the league days"
    ><rect x={C.cx(C.D)} y={C.T} width={C.cx(C.x1) - C.cx(C.D)} height={C.PH} fill="var(--hl)" fill-opacity=".025" /><line
      x1={C.cx(C.D)}
      x2={C.cx(C.D)}
      y1={C.T}
      y2={C.T + C.PH}
      stroke="var(--line)"
    /><path
      d="M{C.cx(C.D)},{C.y(C.now)} L{C.cx(C.x1)},{C.y(C.band[1])} L{C.cx(C.x1)},{C.y(C.band[0])} Z"
      fill="var(--gold)"
      fill-opacity=".12"
    />{#each C.linePaths as l}<path d={l.d} fill="none" stroke={l.c} stroke-width="1.3" stroke-opacity=".8" />{/each}<path
      d={C.curPath}
      fill="none"
      stroke="var(--ink)"
      stroke-width="2.2"
    /><path d={C.fcPath} fill="none" stroke="var(--gold)" stroke-width="2" stroke-dasharray="5 4" /><circle
      cx={C.cx(C.D)}
      cy={C.y(C.now)}
      r="3"
      fill="var(--ink)"
    />{#each C.labs as l}<text x={C.W - C.Rg + 6} y={l.y + 3} fill={l.c} font-size="10" font-weight={l.b ? '700' : null}>{l.t}</text>{/each}<text
      x={C.Lg - 6}
      y={C.T + 8}
      fill="var(--dim)"
      font-size="10"
      text-anchor="end">{fnum(Math.exp(C.lH + C.pad))} {u}</text
    ><text x={C.Lg - 6} y={C.T + C.PH} fill="var(--dim)" font-size="10" text-anchor="end">{fnum(Math.exp(C.lL - C.pad))} {u}</text><text
      x={C.cx(C.x0)}
      y={C.T + C.PH + 16}
      fill="var(--dim)"
      font-size="10">day {C.x0}</text
    ><text x={C.cx(C.D)} y={C.T + C.PH + 16} fill="var(--ink)" font-size="10" text-anchor="middle">today · day {C.D}</text><text
      x={C.cx(C.x1)}
      y={C.T + C.PH + 16}
      fill="var(--dim)"
      font-size="10"
      text-anchor="end">day {C.x1}</text
    ></svg
  >
  <p class="small dim" style="margin:2px 0 0">
    Thick line: this league. Thin lines: earlier leagues on the same league days, scaled to today's price so only their shape counts. Gold: the
    expected path; the shaded area spans what the earlier leagues did.
  </p>{/if}

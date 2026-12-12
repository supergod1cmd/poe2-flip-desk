<!-- Currency Desk → Arbitrage: inside one market, a buy order a step above the best buyer and a sell order a step below
     the best seller; when both fill you keep the gap. Only from your readings; GGG's hourly data gives the fill times
     and suggests busy markets you haven't read. -->
<script lang="ts">
  import { ago, cls, dur, fnum, ggId, mmDiscover, mmRows, pct, pinKey, pinnedFirst, ratioTxt } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  import { bnd, bsel } from '../lib/bind';
  import { gg } from '../lib/gg.svelte';
  import { live } from '../lib/live.svelte';
  import Icon from './Icon.svelte';
  import MMChart from './MMChart.svelte';
  import Pin from './Pin.svelte';

  gg.wanted = true;
  gg.maybe();
  const V = $derived.by(() => {
    void app.ver;
    void gg.ver;
    const all = mmRows(app.desk, gg.data);
    // the 5 that fit your order slots go by profit; pinned markets are listed first
    const top = all.filter(r => !r.need && !r.tight && !r.crossed && !r.overBudget).slice(0, 5);
    const rows = pinnedFirst(app.desk, all, r => pinKey.arb(r.X.id, r.Q.id));
    const scanned = new Set(all.map(r => [ggId(gg.data, r.X.name), ggId(gg.data, r.Q.name)].sort().join('|')));
    return { rows, top, disc: mmDiscover(app.desk, gg.data, scanned).slice(0, 10), S: app.st.mmSteps || 1, bank: app.desk.bankEx() };
  });
  const G = $derived((void gg.ver, { t: gg.data.t, league: gg.data.league, nH: Object.keys(gg.data.hours).length }));
  const money = (v: number, s?: boolean | number) => app.desk.money(v, !!s);
  function steps(k: number) {
    app.st.mmSteps = k;
    app.changed();
  }
  function size(r: any, dl: number) {
    app.st.mmN = app.st.mmN || {};
    if (!dl) {
      delete app.st.mmN[r.key];
      app.changed();
      return;
    }
    if (!r.lad || !r.lad.length) return;
    const i = Math.max(0, Math.min(r.lad.length - 1, (r.li < 0 ? 0 : r.li) + dl));
    app.st.mmN[r.key] = r.lad[i].n;
    app.changed();
  }
  function now() {
    gg.wanted = true;
    gg.update(true);
  }
  function toggle(r: any) {
    app.st.open['M' + r.X.id + r.Q.id] = !app.st.open['M' + r.X.id + r.Q.id];
    app.changed(false);
  }
</script>

{#snippet pairI(r: any)}<div class="pinrow">
    <Pin k={pinKey.arb(r.X.id, r.Q.id)} name={r.X.name + ' in ' + r.Q.name} /><span class="it"
      ><Icon it={r.X} z={24} /><span class="gold">/</span><Icon it={r.Q} z={24} /><span class="nm"
        >{r.X.name} <span class="dim">in {r.Q.name.replace(/ Orb$/, '')}</span></span
      ></span
    >
  </div>{/snippet}

<div class="mmhead">
  <p class="mute" style="margin:0;max-width:80ch">
    Place a <b>buy</b> order {V.S === 1 ? 'one step' : V.S + ' steps'} above the best buyer and a <b>sell</b> order {V.S === 1 ? 'one step' : V.S + ' steps'}
    below the best seller. When both fill you keep the gap. Each market uses 2 of your 10 order slots, so the top 5 fit at once.
  </p>
  <div class="mmsteps">
    <span class="small mute">Step inside by</span>
    <div class="seg">{#each [1, 2, 3] as k (k)}<button aria-pressed={V.S === k} onclick={() => steps(k)}>{k}</button>{/each}</div>
    <span class="small dim">1 keeps the most profit · more steps = ahead of new competitors, fills sooner</span>
  </div>
  <div class="mmsteps">
    <span class="small mute">Budget per market</span><input {...bnd('s|bank')} inputmode="decimal" style="width:80px" aria-label="Budget per market" /><select
      {...bsel('s|bankU')}
      style="width:auto;min-height:36px;padding:4px 6px"
      >{#each [['ex', 'Exalted'], ['c', 'Chaos'], ['div', 'Divine']] as [u, l] (u)}<option value={u} selected={app.st.bankU === u}>{l}</option>{/each}</select
    ><span class="small dim">the most one buy order may cost · the same as the trade size in Settings</span>
  </div>
  <div class="small dim" style="margin-top:6px">
    {#if gg.busy}{gg.msg}{:else if G.t}Hourly data: GGG, {G.league || ''}, last {G.nH} h · updated {ago(
        G.t,
        Math.max(app.clock, Date.now())
      )} · <button class="linkb" onclick={now}>update</button>{:else}<button class="linkb" onclick={now}>Load GGG hourly data</button> for fill times
      (about 40 MB the first time){/if}{#if gg.msg && !gg.busy}{' · '}<span style="color:var(--warn)">{gg.msg}</span>{/if}
  </div>
</div>
{#if V.rows.length}
  <div class="scroll">
    <table class="stack lt">
      <thead
        ><tr><th>Market</th><th class="n">You keep</th><th>Your orders</th><th class="n">Per round</th><th class="n">Fills in</th><th class="n">≈ per hour</th></tr
        ></thead
      >
      <tbody>
        {#each V.rows as r (r.X.id + '|' + r.Q.id)}
          {#if r.need}<tr><td class="first">{@render pairI(r)}</td><td colspan="5" class="small dim">needs {r.need} — read it again holding Alt</td></tr>
          {:else if r.crossed}<tr
              ><td class="first">{@render pairI(r)}</td><td colspan="5" class="small" style="color:var(--warn)"
                >the two lists overlap — check the numbers in the reading above</td
              ></tr
            >
          {:else if r.tight}<tr
              ><td class="first">{@render pairI(r)}</td><td class="n" data-l="Gap">{pct(1 + (r.gap as number))}</td><td colspan="4" class="small dim"
                >gap too small to step {V.S > 1 ? V.S + ' steps' : ''} inside{r.steps != null ? ` (${r.steps} step${r.steps === 1 ? '' : 's'} in the gap)` : ''}</td
              ></tr
            >
          {:else}
            {@const o = !!app.st.open['M' + r.X.id + r.Q.id]}
            {@const R = r as any}
            <tr class="lrw" onclick={() => toggle(r)}
              ><td class="first">{@render pairI(r)}</td><td class="n" data-l="You keep"
                ><span class="margin {cls(1 + R.margin)}">{pct(1 + R.margin)}</span>
                <div class="small dim">gap {R.steps} steps</div></td
              >
              <td data-l="Your orders" class="small"
                ><span class="kind now">buy</span> {ratioTxt(1, R.k / R.n)} <span class="kind orders" style="margin-left:6px">sell</span>
                {ratioTxt(R.m / R.n, 1)}
                <div class={'mmsz' + (R.overBudget ? ' over' : '')}>
                  <button
                    class="pm"
                    disabled={!(R.li > 0)}
                    aria-label="Smaller order"
                    title="Next smaller order that still makes money"
                    onclick={e => {
                      e.stopPropagation();
                      size(R, -1);
                    }}>−</button
                  ><span>buy <b>{fnum(R.n, 0)}</b> for {fnum(R.k, 0)} {R.Q.name.replace(/ Orb$/, '')} ≈ {money(R.cost)}</span><button
                    class="pm"
                    disabled={!(R.lad && R.li < R.lad.length - 1)}
                    aria-label="Bigger order"
                    title="Next bigger order that makes more"
                    onclick={e => {
                      e.stopPropagation();
                      size(R, 1);
                    }}>+</button
                  >{#if R.manual}<button
                      class="linkb"
                      title="Go back to the budget size"
                      onclick={e => {
                        e.stopPropagation();
                        size(R, 0);
                      }}>auto</button
                    >{/if}{#if R.overBudget}{R.one > V.bank
                      ? ` · ⚠ even 1 costs ≈ ${money(R.one)}, more than your budget`
                      : ' · ⚠ over your budget — the smallest order that still makes money'}{/if}
                </div></td
              ><td class="n" data-l="Per round"
                ><span class="pos">{money(R.profitEx, 1)}</span>
                <div class="small dim">{isFinite(R.pg) ? money(R.pg, 1) + ' / 1k gold' : 'gold fee?'}</div></td
              ><td class="n" data-l="Fills in">{dur(R.tFill)}</td><td class="n" data-l="Per hour"
                >{#if R.perHour > 0}<b>{money(R.perHour, 1)}</b>{:else}—{/if}{#if V.top.includes(r)}{' '}<span
                    class="chip ok"
                    title="Fits in your 10 order slots">slot</span
                  >{/if}{#if R.risky}{' '}<span class="tw" title="Price moved more than the gap today">⚠</span>{/if}</td
              ></tr
            >
            {#if o}<tr class="det"
                ><td colspan="6"
                  ><div class="mmd">
                    <div class="rblk">
                      <b>Type these two orders</b>
                      <ol class="steps">
                        <li>
                          Buy: I want <b>{fnum(R.n, 0)} {R.X.name}</b> : I have <b>{fnum(R.k, 0)} {R.Q.name}</b>
                          <span class="dim"
                            >— {ratioTxt(1, R.k / R.n)}, {R.exact ? '' : 'about '}{R.si} step{R.si > 1 ? 's' : ''} above the best buyer ({ratioTxt(
                              1,
                              R.bid
                            )})</span
                          >
                        </li>
                        <li>
                          Sell: I want <b>{fnum(R.m, 0)} {R.Q.name}</b> : I have <b>{fnum(R.n, 0)} {R.X.name}</b>
                          <span class="dim"
                            >— {ratioTxt(R.m / R.n, 1)}, {R.exact ? '' : 'about '}{R.si} step{R.si > 1 ? 's' : ''} below the best seller ({ratioTxt(
                              R.ask,
                              1
                            )})</span
                          >
                        </li>
                      </ol>
                      <p class="small dim" style="margin:6px 0 0">
                        The gap has {R.steps} price step{R.steps === 1 ? '' : 's'} between the best buyer and the best seller. If someone steps in front of
                        you, move one more step inside (or cancel when the gap is gone).
                      </p>
                      <p class="small" style="margin:6px 0 0">
                        When both fill: <b class="pos">+{fnum(R.m - R.k, 0)} {R.Q.name}</b> ({money(R.profitEx, 1)}) · {isFinite(R.gold)
                          ? fnum(R.gold, 0) + ' gold (' + money(R.pg, 1) + ' per 1,000 gold)'
                          : 'gold fee missing'} · uses 2 order slots{#if R.overBudget}{' · '}<span style="color:var(--warn)"
                            >bigger than your trade size — the smallest clean order</span
                          >{/if}
                      </p>
                    </div>
                    <div class="rblk">
                      <b>Last 24 h</b> <span class="small dim">GGG hourly data</span>
                      {#if R.g && R.g.nH}
                        {@const g = R.g}
                        <p class="small" style="margin:6px 0">
                          {fnum(g.vX, 0)}
                          {R.X.name} traded (≈ {fnum(g.perH, g.perH < 10 ? 1 : 0)} an hour) · price {g.lo > 0 ? fnum(g.lo) + ' – ' + fnum(g.hi) : '—'}
                          {R.Q.name} each · average {g.avg > 0 ? fnum(g.avg) : '—'} <span class="dim">(prices in {R.Q.name} per {R.X.name})</span>
                        </p>
                        <MMChart r={R} />
                        <p class="small dim" style="margin:4px 0 0">
                          Each order fills in about {dur(R.tFill)} if trading stays like the last day (you are first in line, about half the trades go your
                          way).{#if R.risky}{' '}<span style="color:var(--warn)"
                              >⚠ The price moved more than your gap today — you may end up holding the item while the price falls.</span
                            >{/if}
                        </p>
                      {:else}<p class="small dim">{live.mode === 'app' ? 'No hourly data for this pair yet.' : 'Hourly data loads in the desktop app.'}</p>
                        <MMChart r={{ ...R, g: R.g }} />{/if}
                    </div>
                  </div></td
                ></tr
              >{/if}
          {/if}
        {/each}
      </tbody>
    </table>
  </div>
{:else}<p class="mute empty">
    Read a market with both lists showing (hold Alt with the hotkey) and save it — it appears here with the two orders to place.
  </p>{/if}
{#if V.disc.length}<h2 class="lh">Busy markets you have not read</h2>
  <p class="small dim" style="margin:-4px 0 8px">Most traded in the last 24 h — read them next to see their gap.</p>
  <div class="chips">
    {#each V.disc as o (o.n + o.q)}<span class="wchip"
        ><Icon it={o.it} z={20} />{o.n} <span class="dim">vs {o.q.replace(/ Orb$/, '')} · {money(o.ex / 24, 0)}/h</span></span
      >{/each}
  </div>{/if}

<!-- Arbitrage: the gap within one market. Buy with an order near the low end of what traded in the last hours,
     sell with an order near the high end; when both fill you keep the difference. -->
<script lang="ts">
  import { arbIdeas, cls, dur, fnum, mmRows, pct, ratioTxt, type ArbIdea } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  import { gg } from '../lib/gg.svelte';
  import CkPair from '../parts/CkPair.svelte';
  import GGLine from '../parts/GGLine.svelte';

  gg.loadCache();
  gg.want();
  const PAGE = 40;
  let shown = $state(PAGE);
  const V = $derived.by(() => {
    void app.ver;
    void gg.ver;
    void app.clock;
    const d = app.desk;
    let all = arbIdeas(d, gg.data, { mm: mmRows(d, gg.data) });
    if (app.st.arbMine) all = all.filter(a => a.X.it);
    const main = all.filter(a => !a.overBudget && !a.wide);
    return { rows: app.st.arbAll ? all : main, more: all.length - main.length, S: d.st.mmSteps || 1, bank: d.bankEx() };
  });
  const money = (v: number, s?: boolean | number) => app.desk.money(v, !!s);
  const q = (a: ArbIdea) => a.Q.name.replace(/ Orb$/, '');
  function set(k: string, v: any) {
    app.st[k] = v;
    app.changed();
  }
  function toggle(a: ArbIdea) {
    app.st.open['A' + a.key] = !app.st.open['A' + a.key];
    app.changed(false);
  }
</script>

<section class="view" id="v-arbitrage">
  <h2>Arbitrage</h2>
  <div class="card">
    <p class="mute" style="margin:0;max-width:90ch">
      Markets where the price moved within each hour by more than it costs to trade: place a <b>buy</b> order near the low end and a <b>sell</b> order near
      the high end, and keep the difference when both fill. Worked out from GGG's hourly record of the trades on the Currency Exchange, so these are
      trades that already happened, not orders you can see now. Check both lists in game before placing anything. A market you read in the last hour uses
      your reading instead.
    </p>
    <div class="bar" style="margin:10px 0 0">
      <button class="btn sm" aria-pressed={!!app.st.arbMine} onclick={() => set('arbMine', !app.st.arbMine)}>Only items on my desk</button><button
        class="btn sm"
        aria-pressed={!!app.st.arbAll}
        onclick={() => set('arbAll', !app.st.arbAll)}>Also very wide gaps and items over my trade size</button
      ><span class="small dim">trade size {money(V.bank)} · steps inside the gap: {V.S} (Live → Market making)</span>
    </div>
    <GGLine />
  </div>
  {#if V.rows.length}
    <div class="scroll">
      <table class="stack lt">
        <thead
          ><tr
            ><th>Market</th><th class="n">You keep</th><th>Your orders</th><th class="n">Per round</th><th class="n">Fills in</th><th class="n">≈ per hour</th
            ></tr
          ></thead
        >
        <tbody>
          {#each V.rows.slice(0, shown) as a (a.key)}
            {@const o = !!app.st.open['A' + a.key]}
            <tr class="lrw" onclick={() => toggle(a)}
              ><td class="first"
                ><CkPair {a} />{#if a.src === 'reading' || a.wide || a.overBudget}<div style="margin-top:4px">
                    {#if a.src === 'reading'}<span class="chip ok" title="From your reading of this market in the last hour">your reading</span>{/if}
                    {#if a.wide}<span class="chip warn" title="A gap this wide usually comes from a few odd trades">very wide</span>{/if}
                    {#if a.overBudget}<span class="chip warn" title="The buy order costs more than your trade size">over trade size</span>{/if}
                  </div>{/if}</td
              ><td class="n" data-l="You keep"
                ><span class="margin {cls(1 + a.margin)}">{pct(1 + a.margin)}</span>{#if isFinite(a.typical)}<div class="small dim">
                    usually {pct(1 + a.typical)}
                  </div>{/if}</td
              ><td data-l="Your orders" class="small"
                ><span class="kind now">buy</span> {ratioTxt(1, a.k / a.n)} <span class="kind orders" style="margin-left:6px">sell</span>
                {ratioTxt(a.m / a.n, 1)}
                <div class="small dim">buy {fnum(a.n, 0)} for {fnum(a.k, 0)} {q(a)}</div></td
              ><td class="n" data-l="Per round"
                ><span class="pos">{money(a.profitEx, 1)}</span>
                <div class="small dim">{isFinite(a.pg) ? money(a.pg, 1) + ' / 1k gold' : 'gold fee?'}</div></td
              ><td class="n" data-l="Fills in">{dur(a.tFill)}</td><td class="n" data-l="Per hour"
                >{#if a.perHour > 0}<b>{money(a.perHour, 1)}</b>{:else}—{/if}</td
              ></tr
            >
            {#if o}<tr class="det"
                ><td colspan="6"
                  ><div class="mmd">
                    <div class="rblk">
                      <b>The two orders</b>
                      <ol class="steps">
                        <li>Buy: I want <b>{fnum(a.n, 0)} {a.X.name}</b> : I have <b>{fnum(a.k, 0)} {a.Q.name}</b> <span class="dim">— {ratioTxt(1, a.k / a.n)}</span></li>
                        <li>
                          When it fills, sell: I want <b>{fnum(a.m, 0)} {a.Q.name}</b> : I have <b>{fnum(a.n, 0)} {a.X.name}</b>
                          <span class="dim">— {ratioTxt(a.m / a.n, 1)}</span>
                        </li>
                      </ol>
                      <p class="small" style="margin:6px 0 0">
                        When both fill: <b class="pos">+{fnum(a.m - a.k, 0)} {a.Q.name}</b> ({money(a.profitEx, 1)}) · {isFinite(a.gold)
                          ? fnum(a.gold, 0) + ' gold (' + money(a.pg, 1) + ' per 1,000 gold)'
                          : 'gold fee missing'} · uses 2 order slots
                      </p>
                      <p class="small dim" style="margin:6px 0 0">
                        Before placing: open the market in game and check that the best buyer is below your buy and the best seller above your sell. Reading it
                        with the hotkey (hold Alt for both lists) puts it in Live → Market making with the exact orders.
                      </p>
                    </div>
                    <div class="rblk">
                      {#if a.src === 'reading'}<b>Your reading</b>
                        <p class="small" style="margin:6px 0">
                          Best buyer {ratioTxt(1, a.lo)}, best seller {ratioTxt(a.hi, 1)} · your orders sit {V.S === 1 ? 'one step' : V.S + ' steps'} inside.
                        </p>
                      {:else}<b>Last {a.nH} hours</b> <span class="small dim">GGG hourly trades</span>
                        <p class="small" style="margin:6px 0">
                          ≈ {fnum(a.perH, a.perH < 10 ? 1 : 0)}
                          {a.X.name} traded an hour (≈ {money(a.tradedEx)}) · in a usual hour the highest price was {pct(1 + a.typical)} above the lowest · your
                          orders: {V.S === 1 ? 'one step' : V.S + ' steps'} inside {fnum(a.lo)} – {fnum(a.hi)}
                          {a.Q.name} each
                        </p>{/if}
                      <p class="small dim" style="margin:4px 0 0">
                        Each order fills in about {dur(a.tFill)} if trading stays like this (you are first in line, about half the trades go your way).
                      </p>
                      {#if a.wide}<p class="small" style="margin:6px 0 0;color:var(--warn)">
                          ⚠ A gap this wide usually comes from a few odd trades, not from orders that are still there.
                        </p>{/if}
                      {#if a.overBudget}<p class="small" style="margin:6px 0 0;color:var(--warn)">
                          ⚠ The buy order costs {money(a.cost)}, more than your trade size.
                        </p>{/if}
                    </div>
                  </div></td
                ></tr
              >{/if}
          {/each}
        </tbody>
      </table>
    </div>
    {#if V.rows.length > shown}<p><button class="btn sm" onclick={() => (shown += PAGE)}>Show {Math.min(PAGE, V.rows.length - shown)} more</button></p>{/if}
    {#if !app.st.arbAll && V.more}<p class="small dim">
        {V.more} more with a very wide gap or over your trade size — <button class="linkb" onclick={() => set('arbAll', true)}>show them</button>
      </p>{/if}
  {:else}<p class="mute empty">
      {#if !Object.keys(gg.data.hours).length}No hourly data yet.{:else if V.more}Nothing within your trade size with an ordinary gap. <button
          class="linkb"
          onclick={() => set('arbAll', true)}>Show the {V.more} others</button
        >{:else}No market had a gap worth trading in the last hours.{/if}
    </p>{/if}
</section>

<!-- Reforge: put 3 (or k) of the same item in the bench for 1 random member of its pool. Is it worth it, how many to buy,
     which results to sell and which to reforge again. -->
<script lang="ts">
  import { BELTON, BNAME, CATS, UL, cls, currentPool, fnum, ledger, num, pct, perK, poolCalc, ratioTxt, refConf, refGold, reforgeHero, reforgeSim, mktEx, shortName, slug, tallyName, BI } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  import { bnd, bsel } from '../lib/bind';
  import { editLive } from '../lib/acts';
  import Icon from '../parts/Icon.svelte';
  import Sure from '../parts/Sure.svelte';
  import PoolEditor from '../dialogs/PoolEditor.svelte';

  const V = $derived.by(() => {
    void app.ver;
    const d = app.desk;
    const p = currentPool(d);
    if (!p) return null;
    const c = poolCalc(d, p);
    const hero = reforgeHero(d, c);
    const rows = c.mem
      .map((x, j) => ({ x, j }))
      .sort((a, b) => +(c.keep[b.j] && b.j !== c.bi) - +(c.keep[a.j] && a.j !== c.bi) || c.S[b.j] - c.S[a.j]);
    return { p, c, hero, rows, L: ledger(d, p, c), tl: app.st.tally[p.id] || {}, r: d.R(), de: num(app.st.rates.divEx) };
  });
  const money = (v: number, s?: boolean) => app.desk.money(v, s);
  const u = $derived((void app.ver, UL[app.st.unit as 'ex']));
  const v = (x: number) => fnum(app.desk.toU(x));

  // "How many to buy" needs a few thousand simulated batches: worked out just after the screen draws
  let conf = $state<{ key: string; f: any } | null>(null);
  $effect(() => {
    const X = V;
    if (!X || !X.hero.ok) return;
    const t = setTimeout(() => (conf = { key: X.p.id, f: refConf(X.p, X.c) }), 0);
    return () => clearTimeout(t);
  });
  let sim = $state<any>(null);
  let simFor = $state('');

  function pick(id: string) {
    app.st.pool = id;
    sim = null;
    app.changed();
  }
  function useT(on: boolean) {
    currentPool(app.desk).useTally = on;
    app.changed();
  }
  function tl(id: string, dlt: number) {
    const p = currentPool(app.desk);
    const t = (app.st.tally[p.id] = app.st.tally[p.id] || {});
    t[id] = Math.max(0, (t[id] || 0) + dlt);
    app.changed();
  }
  function tlReset() {
    app.st.tally[currentPool(app.desk).id] = {};
    app.changed();
  }
  function loadBelton() {
    const t = (app.st.tally.rcat = app.st.tally.rcat || {});
    CATS.forEach((c: any) => {
      t[slug('Refined ' + c[1] + ' Catalyst')] = (BELTON as any)[c[1]];
    });
    app.changed();
    app.toast('Loaded 601 results from Belton’s sheet');
  }
  function useN(n: number) {
    currentPool(app.desk).batch = String(n);
    app.changed();
  }
  function simulate() {
    sim = V ? reforgeSim(V.c) : null;
    simFor = V?.p.id ?? '';
    if (!sim) sim = { none: true, k: V?.c.k };
  }
</script>

{#snippet pill(q: string | null, ic: any)}<span class="cq" title={ic.name}><Icon it={ic} z={26} />{#if q != null}<b>{q}</b>{/if}</span>{/snippet}
{#snippet ar(t: string)}<span class="ca"><i>{t}</i></span>{/snippet}
{#snippet bestCell(it: any, side: 'buy' | 'sell')}{@const ok = mktEx(app.desk, it, side).filter(x => x.e > 0)}{#if !ok.length}<span
      class="small dim">no price</span
    >{:else}{@const b = side === 'buy' ? ok.reduce((a, x) => (x.e < a.e ? x : a)) : ok.reduce((a, x) => (x.e > a.e ? x : a))}<span
      class={'bcur' + (side === 'buy' ? ' buy' : '')}
      >{#if side === 'buy'}<span class="small">buy with</span>
      {/if}<Icon it={BI(app.desk, b.m)} z={18} /><b>{BNAME[b.m]}</b> <span class="small mute">{fnum(app.desk.toU(b.e))} {u}</span></span
    >{/if}{/snippet}

<section class="view" id="v-reforge">
  {#if V}
    {@const { p, c, hero, rows, L, tl: T } = V}
    <div class="bar" id="poolChips">
      {#each app.st.pools as q (q.id)}<button class="btn sm" aria-pressed={q.id === p.id} onclick={() => pick(q.id)}>{q.name}</button>{/each}
    </div>
    <p class="small" id="poolWarn" style="color:var(--warn);margin:-4px 0 10px" hidden={!(p.warn && !p.useTally)}>{p.warn ? '⚠ ' + p.warn : ''}</p>
    <div class="card rv">
      <div id="refHero">
        {#if !hero.ok}
          <div class="vtop">
            <span class="vbig dim">—</span>
            <div>
              <b class="vlab">Needs a price</b>
              <div class="small mute">
                No buy price for any of these {p.name.toLowerCase()} yet ({hero.miss} of {c.mem.length} missing). Read one on Currency Desk against Exalted,
                Chaos or Divine — or wait for the hourly prices.
              </div>
            </div>
          </div>
        {:else}
          {@const H = hero}
          <div class="vtop">
            <span class="vbig {H.verdict[0]}">{pct(H.m)}</span>
            <div>
              <b class="vlab {H.verdict[0]}">{H.verdict[1]}</b>
              <div class="small mute">
                Each {H.inIt.name} costs {money(c.a)} and is worth {money(c.Rv)} once reforged — {money(c.Rv - c.a, true)} each on average.
              </div>
            </div>
          </div>
          <div class="chain big" style="margin-top:14px">
            {@render pill(H.cost >= 10 ? fnum(H.cost, 0) : fnum(H.cost, 2), BI(app.desk, H.cur))}{@render ar('buy')}{@render pill(fnum(H.N, 0), H.inIt)}{@render ar(
              'reforge ×' + fnum(H.reforges, 0)
            )}<span class="cq"
              >{#each H.keepers as o (o.j)}<Icon it={o.x.it} z={22} />{/each}{#if !H.keepers.length}—{/if}</span
            >{@render ar('sell')}{@render pill('≈ ' + (H.back >= 10 ? fnum(H.back, 0) : fnum(H.back, 2)), BI(app.desk, H.cur))}
          </div>
          <div id="refConf" class="rconf">
            {#if !conf || conf.key !== p.id}<span class="small dim">Working out the safe batch size…</span>
            {:else if conf.f}
              {@const f = conf.f}
              {@const nm = H.inIt.name}
              {@const kq = c.k - c.q}
              {@const reff = (m: number) => m / kq}
              {@const tops = c.mem
                .map((x, j) => ({ x, j }))
                .filter(o => c.keep[o.j] && o.j !== c.bi && c.P[o.j] > 0)
                .sort((a, b) => c.S[b.j] - c.S[a.j])
                .slice(0, 3)}
              {@const pt = tops.reduce((s, o) => s + c.P[o.j], 0)}
              {@const G = refGold(app.desk, p, c)}
              {@const pg = perK(c.Rv - c.a, G)}
              {#if f.neg}
                <div class="rcl">
                  <b>How many to buy</b>
                  <span class="small mute">None — on average each {nm} loses {money(-f.mu)}, so a bigger batch only makes a loss more certain.</span>
                </div>
              {:else}
                {@const N = Math.max(c.k, Math.round(num(p.batch) || 0))}
                {@const pN = N <= f.Nmax ? f.P(N) : NaN}
                {#snippet cnt(m: number)}{#if m > 0}<b>{fnum(m, 0)}</b> <span class="dim">(≈ {fnum(reff(m), 0)} reforges)</span>
                  {:else}more than {fnum(f.Nmax, 0)}
                  {/if}{/snippet}
                <div class="rcl">
                  <b>How many to buy</b>
                  <span class="small mute"
                    >To be <b>90% sure</b> of a profit buy at least {@render cnt(f.n90)} · <b>95% sure</b>: {@render cnt(f.n95)}{#if f.n90 > 0}{' '}<button class="linkb" onclick={() => useN(f.n90)}>use {fnum(f.n90, 0)}</button>{/if}</span
                  >
                </div>
                <div class="rcl">
                  <b>Your batch</b>
                  <span class="small mute"
                    >{fnum(N, 0)}
                    {nm} → {#if isFinite(pN)}<b class={pN >= 0.9 ? 'pos' : pN >= 0.7 ? '' : 'neg'}>{Math.round(pN * 100)}%</b> chance to finish in
                      profit{:else}larger than the check covers{/if}</span
                  >
                </div>
                {#if tops.length}<div class="rcl">
                    <b>The expensive results</b>
                    <span class="small mute"
                      >{#each tops as o, i (o.j)}{#if i}{' · '}{/if}<Icon it={o.x.it} z={18} /> {o.x.it.name.replace(/^Refined /, 'R. ')} <b>{(c.P[o.j] * 100).toFixed(1)}%</b>{/each} — {(
                        pt * 100
                      ).toFixed(1)}% of reforges hit one{#if f.n90 > 0}; with {fnum(f.n90, 0)} bought there is a {Math.round(
                          (1 - Math.pow(1 - pt, reff(f.n90))) * 100
                        )}% chance of at least one{/if}</span
                    >
                  </div>{/if}
              {/if}
              <div class="rcl">
                <b>Gold</b>
                <span class="small mute"
                  >{#if isFinite(G)}about <b>{fnum(G, 0)}</b> gold per {nm} bought (exchange fees{num(p.gold) ? ' and the bench' : ''}) →
                    <b class={pg > 0 ? 'pos' : 'neg'}>{money(pg, true)}</b> per 1,000 gold{:else}a gold fee is missing for one of these items — add it on
                    the Data tab{/if}</span
                >
              </div>
            {/if}
          </div>
        {/if}
        <p class="small dim" style="margin:6px 0 0">
          Values in {({ ex: 'Exalted', c: 'Chaos', div: 'Divine' } as any)[app.st.unit]}{V.r.s > 0 ? ' · 1 c = ' + fnum(V.r.s) + ' ex' : ''}{V.de > 0
            ? ' · 1 div = ' + fnum(V.de) + ' ex'
            : ''} — from Currency Desk (Settings there for trade size)
        </p>
      </div>
      <div class="bar" id="refBatch" style="margin:12px 0 0">
        <label class="rate">Batch <input {...bnd('pool|batch')} inputmode="numeric" style="width:84px" /> {p.name.toLowerCase()} bought</label>
      </div>
    </div>
    <h2 class="lh">Each result</h2>
    <div class="scroll">
      <table class="stack lt" id="refT">
        <thead><tr><th>Result</th><th class="n">Chance</th><th>Sell for <span class="dim">best currency, each</span></th><th>Then</th></tr></thead>
        <tbody>
          {#each rows as { x, j } (x.it.id)}
            <tr>
              <td class="first"><div class="it"><Icon it={x.it} z={26} /><div class="nm">{x.it.name}</div></div></td>
              <td class="n" data-l="Chance">{(c.P[j] * 100).toFixed(1)}%</td>
              <td data-l="Sell for">{@render bestCell(x.it, j === c.bi ? 'buy' : 'sell')} <button class="linkb small" onclick={() => editLive(x.it.id)}>edit</button></td>
              <td data-l="Then"
                >{#if j === c.bi}<span class="do r">you buy this</span>{:else if c.keep[j]}<span class="do k">sell</span>{:else}<span class="do r"
                    >reforge again</span
                  >{/if}</td
              >
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    <details class="adv">
      <summary>Advanced <span class="small dim">odds, your tally, gold, variance, the sheet</span></summary>
      <div class="bar" id="refCtl">
        <label class="rate"
          >Buy <select {...bsel('pool|buy')} style="width:auto;min-height:38px"
            ><option value="auto" selected={p.buy === 'auto'}>the cheapest</option>{#each c.mem as x (x.it.id)}<option
                value={x.it.id}
                selected={p.buy === x.it.id}>{x.it.name}</option
              >{/each}</select
          ></label
        >
        <label class="rate" title="Assume you sell results this much below the listed price"
          >Sell haircut <input {...bnd('pool|hair')} placeholder="0" inputmode="decimal" style="width:64px" />%</label
        >
        <label class="rate">Gold per reforge <input {...bnd('pool|gold')} placeholder="0" inputmode="numeric" style="width:90px" /></label>
        <span class="rate"
          >Odds from <span class="seg"
            ><button aria-pressed={!p.useTally} onclick={() => useT(false)}>Default</button><button aria-pressed={!!p.useTally} onclick={() => useT(true)}
              >My tally ({c.n})</button
            ></span
          ></span
        >
        <button class="btn sm ghost" onclick={() => app.open(PoolEditor, { isNew: false })}>Edit this pool</button><button
          class="btn sm ghost"
          onclick={() => app.open(PoolEditor, { isNew: true })}>+ New pool</button
        >
      </div>
      <div id="refTally">
        <div class="small mute" style="margin-top:12px">Your tally — press + for each result you get from the bench:</div>
        <div class="tgrid">
          {#each c.mem as x (x.it.id)}<div class="tc">
              <Icon it={x.it} z={22} /><span class="small">{tallyName(x.it.name)}</span><span class="tally"
                ><button aria-label="minus one" onclick={() => tl(x.it.id, -1)}>−</button><span>{T[x.it.id] || 0}</span><button
                  aria-label="plus one"
                  onclick={() => tl(x.it.id, 1)}>+</button
                ></span
              >
            </div>{/each}
        </div>
        <div class="bar"><Sure cls="btn sm ghost" label="Clear tally" sure="Click again to clear" onyes={tlReset} /></div>
      </div>
      <div class="card" style="margin-top:12px">
        <h3>Variance check</h3>
        <p class="small mute">The average hides luck. Simulate many batches of your size.</p>
        <button class="btn sm" onclick={simulate}>Simulate</button>
        <div id="simOut">
          {#if sim && simFor === p.id}
            {#if sim.none}<p class="small dim">Needs a buy price and a batch of at least {sim.k}.</p>
            {:else}
              <p class="small dim" style="margin-top:8px">{sim.runs.toLocaleString()} simulated batches of {fnum(sim.N, 0)}.</p>
              <dl class="kv">
                <dt>Unlucky (5th pct)</dt>
                <dd class={sim.p5 >= 0 ? 'pos' : 'neg'}>{money(sim.p5, true)}</dd>
                <dt>Typical (median)</dt>
                <dd class={sim.p50 >= 0 ? 'pos' : 'neg'}>{money(sim.p50, true)}</dd>
                <dt>Lucky (95th pct)</dt>
                <dd class="pos">{money(sim.p95, true)}</dd>
                <dt>Chance of a loss</dt>
                <dd>{(sim.loss * 100).toFixed(1)}%</dd>
              </dl>
              <div class="hist" aria-label="Profit distribution">
                {#each sim.H as h, i}<div
                    class={sim.lo + ((i + 0.5) * (sim.hi - sim.lo)) / 30 < 0 ? 'l' : ''}
                    style="height:{((h / sim.max) * 100).toFixed(1)}%"
                  ></div>{/each}
              </div>
              <div class="small dim" style="display:flex;justify-content:space-between"><span>{money(sim.lo, true)}</span><span>{money(sim.hi, true)}</span></div>
            {/if}
          {/if}
        </div>
      </div>
      <div class="card" id="ledger" style="margin-top:12px">
        <h3>Is it worth it? Belton’s method</h3>
        <p class="small mute" style="margin:4px 0 14px;max-width:95ch">
          Each reforge eats {L.k} of the same item and gives back 1 random one. It pays when the <b>average value of what comes out</b> is more
          than the {L.k} you put in. Prices are in {app.st.unit === 'ex' ? 'Exalted' : app.st.unit === 'c' ? 'Chaos' : 'Divine'} (change with
          “Show in”); chances come from {c.useT ? 'your tally' : 'the default odds'}.
        </p>
        <div class="hero" style="margin:0;align-items:start">
          <div>
            <div class="small gold" style="margin-bottom:6px">1 · What one reforge gives back, on average</div>
            <div class="scroll">
              <table class="plan simple">
                <thead><tr><th>Result</th><th class="n">Chance</th><th class="n">Price</th><th class="n">Adds to one reforge</th></tr></thead>
                <tbody>
                  {#each L.rows as r (r.x.it.id)}<tr
                      ><td><Icon it={r.x.it} z={22} /> {shortName(r.x.it.name)}</td><td class="n">{(r.p * 100).toFixed(1)}%</td><td class="n"
                        >{r.s > 0 ? v(r.s) : '—'}</td
                      ><td class="n">{v(r.e)}</td></tr
                    >{/each}
                  <tr class="tot"><td colspan="3">Average value of one reforge</td><td class="n">{v(L.ret)} {u}</td></tr>
                </tbody>
              </table>
            </div>
            <p class="small dim" style="margin-top:6px">Chance × price for each result, added up.</p>
          </div>
          <div>
            <div class="small gold" style="margin-bottom:6px">2 · The verdict</div>
            {#if L.one && L.inIt}
              {@const o = L.one}
              <div class="eq">
                <div>
                  <span class="mute">Cost of one reforge</span><b>{L.k} × {v(c.a)} = {v(o.cost)} {u}</b><span class="small dim"
                    >{L.k} {shortName(L.inIt.name)} at {v(c.a)} {u} each</span
                  >
                </div>
                <div><span class="mute">Average you get back</span><b>{v(L.ret)} {u}</b><span class="small dim">from the table</span></div>
                <div class="res">
                  <span class="mute">Profit per reforge</span><b class={cls(o.m)}>{o.prof >= 0 ? '+' : ''}{v(o.prof)} {u} <small>({pct(o.m)})</small></b>
                </div>
                <div>
                  <span class="mute">With 1 Divine</span><b>{fnum(o.n)} bought → {fnum(o.rd)} reforges</b><span class="small {cls(o.m)}"
                    >{o.prof >= 0 ? '+' : ''}{v(o.prof * o.rd)} {u} profit per Divine</span
                  >
                </div>
              </div>
              <p class="small mute" style="margin-top:10px">
                {o.m > 1
                  ? 'It pays: the rare results more than cover the cheap ones.'
                  : 'It does not pay at these prices: what comes out is worth less than the 3 you put in.'} Tip: don’t sell the cheap results, put them
                back into the bench. That is what the numbers at the top of this tab assume, and it makes
                <b class={cls(c.Rv / c.a)}>{c.Rv >= c.a ? '+' : ''}{v(L.k * (c.Rv - c.a))} {u}</b> per reforge.
              </p>
            {:else}<p class="small dim">Set a buy ratio for the item you feed in.</p>{/if}
            <div class="small gold" style="margin:18px 0 6px">3 · Your real results</div>
            {#if !L.mine}
              <p class="small mute">
                Press + in the Tally column each time you reforge and your real results show up here.{p.id === 'rcat'
                  ? ' Or load the 601 results from Belton’s video:'
                  : ''}
              </p>
              {#if p.id === 'rcat'}<button class="btn sm" onclick={loadBelton}>Load Belton’s 601 results</button>{/if}
            {:else}
              {@const M = L.mine}
              <p style="margin:0">
                You reforged <b>{fnum(M.N, 0)}</b> times, using <b>{fnum(M.used, 0)}</b> items{#if isFinite(M.spent)}{' '}(cost <b>{v(M.spent)} {u}</b>){/if}. What came out is worth <b>{v(M.worth)} {u}</b> today.{#if isFinite(M.spent)}{' '}Profit: <b class={cls(M.m)}>{M.worth >= M.spent ? '+' : ''}{v(M.worth - M.spent)} {u} ({pct(M.m)})</b>.{/if}
              </p>
              {#if M.miss}<p class="small" style="color:var(--warn)">
                  {M.miss} result type{M.miss > 1 ? 's have' : ' has'} no price yet and count as 0.
                </p>{/if}
              <details style="margin-top:8px"
                ><summary class="small gold" style="cursor:pointer">Show each result</summary>
                <div class="scroll">
                  <table class="plan simple" style="margin-top:6px;width:100%">
                    <thead><tr><th>Result</th><th class="n">Times</th><th class="n">Price</th><th class="n">Worth</th></tr></thead>
                    <tbody>
                      {#each M.rows as r (r.it.id)}<tr
                          ><td><Icon it={r.it} z={22} /> {shortName(r.it.name)}</td><td class="n">{r.h}</td><td class="n">{r.s > 0 ? v(r.s) : '—'}</td><td
                            class="n">{v(r.h * r.s)}</td
                          ></tr
                        >{/each}
                    </tbody>
                  </table>
                </div></details
              >
            {/if}
          </div>
        </div>
      </div>
      <p class="small dim" id="refLogic" style="margin-top:10px">
        A result is sold when it is worth more than the bench value V (what one reforge input is worth on average), otherwise it goes back in: V
        = (Σ chance × max(worth, V)) ÷ {c.k}. Prices come from your Currency Desk readings — the best of the Exalted, Chaos and Divine markets — or the
        hourly price where you have none.
      </p>
      <div id="refNote">{#if p.src}<p class="small dim">{p.src}</p>{/if}</div>
    </details>
  {/if}
</section>

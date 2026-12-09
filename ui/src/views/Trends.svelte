<!-- Trends: each currency or unique on the same league day in earlier leagues — how it moved from here on,
     whether every league agreed, and how often that would have been right in this league. -->
<script lang="ts">
  import { TR_SORT, ago, fnum, normName, trDate, trName, trPct, trShort, trSorted, type Kind } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  import { trends, trItem, TR_COL } from '../lib/trends.svelte';
  import Icon from '../parts/Icon.svelte';
  import TrendChart from '../parts/TrendChart.svelte';

  trends.maybe();
  const isApp = $derived(app.info?.platform === 'windows');
  const S = $derived.by(() => {
    void app.ver;
    void trends.ver;
    const h = app.st.trH || 7,
      inDiv = app.st.trU === 'div',
      kind: Kind = app.st.trK || 'c',
      sort = app.st.trS || 'up';
    const db = trends.db;
    const has = !!(db && db.listT && db.listT[kind]);
    const A = has ? trends.analyse(kind, h, inDiv) : null;
    return { h, inDiv, kind, sort, db, has, A };
  });
  const L = $derived.by(() => {
    const { A, db, sort, kind } = S;
    if (!A || !db) return null;
    const q = normName(trends.q || '');
    let rows = trSorted(db, A, sort);
    if (q) rows = rows.filter(r => normName(trName(db, r.id)).includes(q));
    const total = rows.length;
    rows = rows.slice(0, trends.shown);
    let more: [string, any][] = [];
    if (q && isApp) {
      const have = new Set(A.rows.map(r => r.id));
      more = Object.entries(db.items)
        .filter(([id, x]: [string, any]) => x.k === kind && !have.has(id) && normName(x.n).includes(q))
        .slice(0, 6);
    }
    return { rows, total, more };
  });
  function set(k: string, v: any) {
    app.st[k] = v;
    if (k === 'trK') trends.shown = 40;
    app.changed();
    if (k === 'trK') trends.maybe();
  }
</script>

<section class="view" id="v-trends">
  <h2>Trends</h2>
  <div class="card" id="trHead">
    <p class="mute" style="margin:0;max-width:90ch">
      Each currency or unique on <b>the same league day</b> in earlier leagues: how it moved from this point on, whether every league agreed, and
      how often that would have been right in this league.
    </p>
    <div class="bar" style="margin:10px 0 0">
      <span class="seg"
        >{#each [['c', 'Currencies'], ['u', 'Uniques']] as [k, l] (k)}<button aria-pressed={S.kind === k} onclick={() => set('trK', k)}>{l}</button
          >{/each}</span
      ><span class="small mute">Look ahead</span><span class="seg"
        >{#each [3, 7, 14] as k (k)}<button aria-pressed={S.h === k} onclick={() => set('trH', k)}>{k} days</button>{/each}</span
      ><span class="small mute">In</span><span class="seg"
        >{#each [['ex', 'Exalted'], ['div', 'Divine']] as [k, l] (k)}<button aria-pressed={(app.st.trU || 'ex') === k} onclick={() => set('trU', k)}
            >{l}</button
          >{/each}</span
      >
      <label class="rate small"
        >Sort <select
          id="trSort"
          style="min-height:36px;width:auto"
          onchange={e => {
            app.st.trS = e.currentTarget.value;
            trends.shown = 40;
            app.changed();
          }}>{#each TR_SORT as [k, l] (k)}<option value={k} selected={S.sort === k}>{l}</option>{/each}</select
        ></label
      ><span class="sp"></span>{#if isApp}<button
          class={'btn sm' + (S.has ? '' : ' pri')}
          disabled={trends.busy}
          onclick={() => trends.update(app.st.trK || 'c', true)}>{S.has ? 'Update' : 'Load ' + (S.kind === 'u' ? 'uniques' : 'currencies')}</button
        >{/if}
    </div>
    <div class="small dim" style="margin-top:6px">
      {#if !isApp}History loads in the desktop app (from poe2scout).
      {:else if trends.busy}{trends.msg}
      {:else if trends.msg}<span style="color:var(--warn)">{trends.msg}</span>
      {:else if S.has && S.db}<b>{S.db.cur}</b>, day {S.A ? S.A.D : '…'} · compared with {#each S.db.prev || [] as n, i (n)}{#if i},{' '}{/if}<span
            title={'started ' + S.db.leagues[n].start}>{n}</span
          >{/each} · daily prices from poe2scout · updated {ago(S.db.t || S.db.listT![S.kind], app.clock)}
      {:else}Downloads each {S.kind === 'u' ? 'unique' : 'currency'}’s daily price for this league and the earlier ones from poe2scout. The first time
        takes about {S.kind === 'u' ? '5' : '10'} minutes (small files, {S.kind === 'u' ? '~750' : '~1,250'} requests); then only this league is refreshed,
        once a day.{/if}
    </div>
  </div>
  <input
    id="trQ"
    class="dataq"
    placeholder="Search currencies…"
    autocomplete="off"
    aria-label="Search currencies"
    value={trends.q}
    oninput={e => {
      trends.q = e.currentTarget.value;
      trends.shown = 40;
    }}
  />
  <div id="trBody">
    {#if S.has && S.db}
      {#if !S.A}<p class="mute empty">No history yet.</p>
      {:else if L}
        {@const { db, A, h, inDiv, kind, sort } = S}
        {@const u = inDiv ? 'div' : 'ex'}
        {@const prev = db.prev || []}
        {#if A.tot}<div class="trrec">
            <b>{Math.round((A.hit / A.tot) * 100)}%</b>
            <span class="small mute"
              >of {fnum(A.tot, 0)} forecasts replayed on earlier days of {db.cur} pointed the right way over {h} days. 50% would be a coin flip.</span
            >
          </div>{/if}
        {#if L.rows.length}
          <div class="scroll">
            <table class="stack lt">
              <thead
                ><tr
                  ><th>{kind === 'u' ? 'Unique' : 'Currency'}</th><th class="n">Now</th><th class="n">Next {h} days</th><th>Earlier leagues, same days</th><th
                    class="n">Agree</th
                  ><th class="n" title="How often this forecast pointed the right way earlier in this league">Right before</th><th class="n">Last 7 days</th><th
                  ></th></tr
                ></thead
              >
              <tbody>
                {#each L.rows as r (r.id)}
                  {@const f = r.f!}
                  {@const o = !!trends.open[r.id]}
                  {@const x = db.items[r.id] || ({} as any)}
                  <tr class="lrw" onclick={() => (trends.open[r.id] = !trends.open[r.id])}
                    ><td class="first"
                      ><div class="it">
                        <Icon it={trItem(r.id)} z={24} />
                        <div><div class="nm">{trName(db, r.id)}</div>{#if x.b}<div class="small dim">{x.b}</div>{/if}</div>
                      </div></td
                    ><td class="n" data-l="Now">{fnum(r.now)} {u}</td>
                    <td class="n" data-l={'Next ' + h + ' days'}
                      ><b class={f.mv > 0 ? 'pos' : 'neg'}>{trPct(f.mv)}</b>
                      <div class="small dim">{f.n < 2 ? '' : f.hi - f.lo > 0.01 ? trPct(f.lo) + ' to ' + trPct(f.hi) : 'same in all'}</div></td
                    >
                    <td data-l="Earlier leagues, same days"
                      ><div class="trcs">
                        {#each prev as n, i (n)}{@const l = f.legs.find((l: any) => l.n === n)}{#if l}<span class="trc" title="{n}: {fnum(l.a)} → {fnum(l.b)} {u}"
                              ><i style="background:{TR_COL[i % 5]}"></i>{trShort(n)} <b class={l.mv > 0.01 ? 'pos' : l.mv < -0.01 ? 'neg' : ''}
                                >{trPct(l.mv)}</b
                              ></span
                            >{:else}<span class="trc dim" title="{n}: no price on these days"><i style="background:{TR_COL[i % 5]}"></i>{trShort(n)} —</span
                            >{/if}{/each}
                      </div></td
                    ><td class="n" data-l="Agree"
                      >{#if f.n < 2}<span class="small dim">one league</span>{:else if f.up + f.down === 0}<span
                          class="chip"
                          title="Every earlier league stayed within 1%">flat</span
                        >{:else if f.agree}<span class="chip ok" title="Every earlier league moved the same way over these days"
                          >{f.up === f.n ? f.n + '/' + f.n + ' up' : f.n + '/' + f.n + ' down'}</span
                        >{:else}<span class="chip" title="Earlier leagues disagree">{f.up} up · {f.down} down</span>{/if}</td
                    ><td class="n" data-l="Right before">{r.it ? `${r.ih}/${r.it}` : '—'}</td><td class="n" data-l="Last 7 days">{trPct(r.mom)}</td><td
                      class="n"><span class="tog" aria-hidden="true">{o ? '▴' : '▾'}</span></td
                    ></tr
                  >
                  {#if o}<tr class="det"
                      ><td colspan="8"
                        ><div class="trd">
                          <TrendChart {r} {h} {inDiv} {db} />
                          <div class="scroll" style="margin-top:8px">
                            <table class="stack simple" style="max-width:640px">
                              <thead
                                ><tr
                                  ><th>Earlier league (same day)</th><th class="n">Day {r.d}</th><th class="n">Day {r.d + h}</th><th class="n">Move</th><th
                                    class="n"
                                    title="How closely its 3 weeks before this day matched this league">Matched</th
                                  ></tr
                                ></thead
                              >
                              <tbody>
                                {#each r.f ? r.f.legs : [] as l (l.n)}<tr
                                    ><td class="first"><b>{l.n}</b> <span class="dim small">{trDate(db, l.n, r.d)}</span></td><td class="n">{fnum(l.a)} {u}</td><td
                                      class="n">{fnum(l.b)} {u}</td
                                    ><td class="n"><b class={l.mv > 0 ? 'pos' : 'neg'}>{trPct(l.mv)}</b></td><td class="n small dim"
                                      >{isFinite(l.sim) ? Math.round(l.sim * 100) + '%' : '—'}</td
                                    ></tr
                                  >{/each}
                              </tbody>
                            </table>
                          </div>
                          <p class="small dim" style="margin:6px 0 0">
                            {#if r.it}Made on earlier days of this league, this forecast pointed the right way <b>{r.ih} of {r.it}</b> times.{:else}Not enough
                              days in this league yet to check the forecast against.{/if}
                          </p>
                        </div></td
                      ></tr
                    >{/if}
                {/each}
              </tbody>
            </table>
          </div>
        {:else}<p class="mute empty">
            {sort === 'inv'
              ? 'Nothing rose in every earlier league over these days.'
              : sort === 'sell'
                ? 'Nothing fell in every earlier league over these days.'
                : 'Nothing matches.'}
          </p>{/if}
        <div class="bar" style="margin-top:6px">
          <span class="small dim">Showing {fnum(L.rows.length, 0)} of {fnum(L.total, 0)}</span>{#if L.total > L.rows.length}<button
              class="btn sm"
              onclick={() => (trends.shown += 40)}>Show 40 more</button
            ><button class="btn sm ghost" onclick={() => (trends.shown = 1e5)}>Show all</button>{/if}
        </div>
        {#if L.more.length}<div class="small mute" style="margin:8px 0 4px">Not analysed yet:</div>
          <div class="chips">
            {#each L.more as [id, x] (id)}<button class="wchip" onclick={() => trends.analyseOne(id)}
                >{x.n}{#if x.b}{' '}<span class="dim">{x.b}</span>{/if} <span class="gold">analyse</span></button
              >{/each}
          </div>{/if}
        <details class="adv" style="margin-top:10px"
          ><summary>Why these {kind === 'u' ? 'uniques' : 'currencies'}? <span class="small dim">and what “4/4 up” means</span></summary>
          <p class="small mute" style="max-width:90ch">
            The list holds the {kind === 'u' ? '150 uniques' : '250 currencies'} traded most in {db.cur} over the last week (on poe2scout), plus anything
            you add with search, and only those with a price on the same days of at least one earlier league. Thin markets jump around, so they are left
            out unless you ask for them. <b>“4/4 up”</b> means every earlier league with data rose over the same days; “3 up · 1 down” means they disagree.
            “Rose/Fell in every league” sorts by the weakest league, so the move at the top held even in the worst league.
          </p></details
        >
      {/if}
    {/if}
  </div>
</section>

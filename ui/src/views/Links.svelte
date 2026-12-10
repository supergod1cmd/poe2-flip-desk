<!-- Links: pairs whose prices moved together, opposite, or one a day before the other — in several leagues. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { fnum, lkFilter, normName, trName, trShort, type Kind } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  import { trends, trItem } from '../lib/trends.svelte';
  import Icon from '../parts/Icon.svelte';

  trends.load();
  let q = $state('');
  const S = $derived.by(() => {
    void app.ver;
    void trends.ver;
    const kind: Kind | 'b' = app.st.lkK || 'c',
      type = app.st.lkT || 'tog',
      thr = app.st.lkR || 0.4,
      need = app.st.lkN || 'all';
    return { kind, type, thr, need, db: trends.db };
  });
  // working out every pair takes a moment: done just after the screen draws
  let res = $state<{ key: string; L: any[]; total: number } | null>(null);
  $effect(() => {
    const { kind, type, thr, need, db } = S;
    const qq = q;
    const shown = app.st.lkShown || 60;
    if (!db || !db.listT || !(db.listT.c || db.listT.u) || (kind !== 'b' && !db.listT[kind])) return;
    const key = [kind, type, thr, need, qq, shown, trends.ver].join('|');
    const t = setTimeout(() => {
      const Lk = trends.linksOf(kind)!;
      const all = lkFilter(db, Lk.out, { type, thr, need, q: qq });
      res = { key, L: all.slice(0, shown), total: all.length };
    }, untrack(() => (res ? 250 : 30)));
    return () => clearTimeout(t);
  });
  function set(k: string, v: any) {
    app.st[k] = v;
    if (k === 'lkK' || k === 'lkT') app.st.lkShown = 60;
    app.changed();
  }
</script>

{#snippet cell(id: string)}<Icon it={trItem(id)} z={20} /> <b>{trName(S.db, id)}</b>{/snippet}

<section class="view" id="v-links">
  <h2>Links</h2>
  <div class="card" id="lkHead">
    <p class="mute" style="margin:0;max-width:90ch">
      Pairs whose prices moved <b>together</b>, <b>opposite</b>, or where one moved <b>a day before</b> the other — checked separately in every league,
      after removing the move the whole market made that day. A pair only shows when it held in several leagues, because with hundreds of items some
      pairs line up once by pure chance. Strength is a rank correlation, so one huge spike day can’t make a link on its own.
    </p>
    <div class="bar" style="margin:10px 0 0">
      <span class="seg"
        >{#each [['c', 'Currencies'], ['u', 'Uniques'], ['b', 'Both']] as [k, l] (k)}<button aria-pressed={S.kind === k} onclick={() => set('lkK', k)}
            >{l}</button
          >{/each}</span
      ><span class="seg"
        >{#each [['tog', 'Rise & fall together'], ['opp', 'Move opposite'], ['lead', 'One leads, a day later']] as [k, l] (k)}<button
            aria-pressed={S.type === k}
            onclick={() => set('lkT', k)}>{l}</button
          >{/each}</span
      >
      <span class="small mute">Strength</span><span class="seg"
        >{#each [0.3, 0.4, 0.5, 0.7] as k (k)}<button aria-pressed={S.thr === k} onclick={() => set('lkR', k)}>{k}</button>{/each}</span
      ><span class="small mute">Leagues</span><span class="seg"
        >{#each [['all', 'every one'], ['most', 'all but one']] as [k, l] (k)}<button aria-pressed={S.need === k} onclick={() => set('lkN', k)}
            >{l}</button
          >{/each}</span
      >
    </div>
  </div>
  <div id="lkBody">
    {#if !S.db || !S.db.listT || !(S.db.listT.c || S.db.listT.u)}<p class="mute empty">Load the history on the Trends tab first — Links uses the same data.</p>
    {:else if S.kind !== 'b' && !S.db.listT[S.kind]}<p class="mute empty">Load {S.kind === 'u' ? 'uniques' : 'currencies'} on the Trends tab first.</p>
    {:else if !res}<p class="small dim">Working out every pair…</p>
    {:else}
      <input id="lkQ" class="dataq" placeholder="Show links for… (type a name)" bind:value={q} autocomplete="off" aria-label="Filter by item" />
      {#if res.L.length}<div class="trlinks">
          {#each res.L as x (x.t + x.a + '|' + x.b)}<div class="trl">
              {@render cell(x.a)}
              {#if x.t === 'lead'}{#if x.m > 0}<span class="dim">moves → next day</span> <span class="pos">same way</span>{:else}<span class="dim"
                    >moves → next day</span
                  > <span class="neg">the other way</span>{/if}{:else if x.m > 0}<span class="pos">rise and fall together</span>{:else}<span class="neg"
                  >move opposite</span
                >{/if}
              {@render cell(x.b)}<span class="sp"></span><span class="small"><b>{x.m.toFixed(2)}</b></span>
              <span class="small dim"
                >{#each x.per as p, i (p.L)}{#if i}{' · '}{/if}<span title="{p.L}: {p.n} days">{trShort(p.L)} {p.r.toFixed(2)}</span>{/each}</span
              >
            </div>{/each}
        </div>{:else}<p class="mute empty">No pair passes these settings. Try a lower strength or “all but one”.</p>{/if}
      <div class="bar" style="margin-top:6px">
        <span class="small dim">Showing {fnum(res.L.length, 0)} of {fnum(res.total, 0)}</span>{#if res.total > res.L.length}<button
            class="btn sm"
            onclick={() => {
              app.st.lkShown = (app.st.lkShown || 60) + 60;
              app.changed(false);
            }}>Show 60 more</button
          >{/if}
      </div>
      <details class="adv" style="margin-top:10px"
        ><summary>How to read this</summary>
        <p class="small mute" style="max-width:90ch">
          The number is the correlation of the two items' daily price changes (1 = always the same way, −1 = always opposite, 0 = no link), averaged over the
          leagues; the small numbers are each league on its own. “One leads” compares one item's change on a day with the other's the next day — the first
          item is the early signal. A correlation says the prices moved alike, not why; two items can share a cause (a patch, a build going popular) without
          one driving the other.
        </p></details
      >
    {/if}
  </div>
</section>

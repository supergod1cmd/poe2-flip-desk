<!-- A reading waiting for you: the two currencies (fix them if misread), the Market Ratio and both lists.
     Nothing is stored until you press Save. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { ago, effP, fnum, itemSearch, normName, num, okR, pendingValue, previewText, thinRows, tidy } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  import { live, type PendingRead } from '../lib/live.svelte';
  import Icon from './Icon.svelte';
  import Zones from '../dialogs/Zones.svelte';

  let { p }: { p: PendingRead } = $props();
  const ic = (v: any) => (v.id ? app.desk.item(v.id) : { name: v.read || '?' });
  const prev = $derived((void app.ver, previewText(app.desk, effP(p as any), pendingValue(p.want), pendingValue(p.have))));
  const missN = $derived([...(p.A || []), ...(p.C || [])].filter(r => !okR(r)).length);
  const warn = $derived(
    (
      [
        ['A', p.want],
        ['C', p.have]
      ] as const
    )
      .map(([k, u]) => {
        const r = ((p as any)[k] || []).filter(okR);
        if (!thinRows(r)) return '';
        return `Only ${fnum(r[0][2], 0)} ${(ic(u)?.name || '').replace(/ Orb$/, '')} at ${fnum(r[0][0])} : ${fnum(r[0][1])} in ${k === 'A' ? 'Available' : 'Competing'} — after that it is ${fnum(r[1][0])} : ${fnum(r[1][1])}.`;
      })
      .filter(Boolean)
  );
  // typed numbers: the box keeps what you type; the stored number follows it
  const shown = (v: number, j: number) => (v > 0 ? (j === 2 ? String(Math.round(v)) : tidy(v)) : '');
  function edit(k: 'A' | 'C' | 'mr', i: number, j: number, v: string) {
    let arr: number[];
    if (k === 'mr') arr = p.mr = p.mr && p.mr.length ? p.mr : ([NaN, NaN] as any);
    else {
      p[k] = p[k] || [];
      arr = (p[k][i] = p[k][i] || ([NaN, NaN, 0] as any)) as any;
    }
    arr[j] = num(v);
  }
  // the currency search
  untrack(() => (p.ns = p.ns || {}));
  const isOpen = (k: 'want' | 'have') => !!(p.ns![k] || !p[k].id);
  function nsOpen(k: 'want' | 'have') {
    p.ns![k] = true;
    p.ns![k + 'q'] = '';
    if (p[k].nw) p[k] = { id: null, name: '', read: p[k].read || '', s: 0 } as any;
  }
  function nsPick(k: 'want' | 'have', it: any) {
    p[k] = { id: it.id, name: it.name, read: p[k].read || '', s: 1 } as any;
    p.ns![k] = false;
    p.ns![k + 'q'] = null;
  }
  function nsNew(k: 'want' | 'have') {
    const q = String(p.ns![k + 'q'] != null ? p.ns![k + 'q'] : p[k].read || '').trim();
    if (!q) return;
    p[k] = { id: null, name: q, read: p[k].read || q, s: 0, nw: true } as any;
    p.ns![k] = false;
  }
  const query = (k: 'want' | 'have') => (p.ns![k + 'q'] != null ? p.ns![k + 'q'] : p[k].id ? '' : p[k].read || '');
  function results(k: 'want' | 'have', q: string) {
    void app.ver;
    const res = itemSearch(app.desk, q, 7);
    const other = k === 'want' ? p.have.id : p.want.id;
    return { list: res.filter(it => it.id !== other), exact: res.some(it => normName(it.name) === normName(q)), none: !res.length };
  }
</script>

{#snippet inp(k: 'A' | 'C' | 'mr', i: number, j: number, v: number, cl = '')}<input
    class={cl}
    value={untrack(() => shown(v, j))}
    inputmode="decimal"
    aria-label="{k} row {i + 1}"
    oninput={e => edit(k, i, j, e.currentTarget.value)}
  />{/snippet}
{#snippet lad(k: 'A' | 'C', lab: string, sub: string, unit: any)}{@const rows = p[k] || []}{@const th = thinRows(rows as any)}<div class="lad">
    <div class="lad-h"><b>{lab}</b> <span class="small dim">{sub}</span></div>
    {#if rows.length}{#each rows as r, i}<div class={'lr' + (i === 0 && th ? ' thin' : '') + (okR(r) ? '' : ' miss')}>
          <span class="rx">{@render inp(k, i, 0, r[0])}<span class="co">:</span>{@render inp(k, i, 1, r[1])}</span>{@render inp(
            k,
            i,
            2,
            r[2],
            r[2] > 0 ? 'pst' : 'pst bad'
          )}<Icon it={unit} z={16} />{#if i === 0 && th}<span class="tw" title="Little stock at the best price">⚠</span>{/if}
        </div>{/each}{:else}<div class="small dim">not read — hold Alt while pressing the hotkey</div>{/if}
  </div>{/snippet}
{#snippet nameSel(k: 'want' | 'have')}{@const v = p[k] as any}{@const it = v.id ? app.desk.item(v.id) : null}{#if !isOpen(k)}<button
      class="nmb"
      title="Change"
      onclick={() => nsOpen(k)}>{it ? it.name : v.name}<span class="dim">{' ▾'}</span></button
    >{:else}{@const q = query(k)}{@const R = results(k, q)}<div class="ns">
      {#if !v.id}{#if v.nw}<div class="small" style="color:var(--warn)">
            New currency: “{v.name}” <button class="linkb" onclick={() => nsOpen(k)}>change</button>
          </div>{:else}<div class="small" style="color:var(--warn)">
            Not recognised{#if v.read}: “{v.read}”{/if} — pick it below
          </div>{/if}{/if}
      {#if !v.nw}<input
          value={q}
          placeholder="Search currencies…"
          autocomplete="off"
          spellcheck="false"
          aria-label="Search currencies"
          oninput={e => (p.ns![k + 'q'] = e.currentTarget.value)}
          onkeydown={e => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (R.list[0]) nsPick(k, R.list[0]);
              else if (q.trim() && !R.exact) nsNew(k);
            } else if (e.key === 'Escape' && v.id) {
              e.stopPropagation();
              p.ns![k] = false;
            }
          }}
        />
        <div class="nsl">
          {#each R.list as x, i (x.id)}<button class={'nsr' + (i === 0 ? ' first' : '')} onclick={() => nsPick(k, x)}
              ><Icon it={x} z={26} /><span>{x.name}</span><span class="small dim">{x.group}</span></button
            >{/each}{#if q.trim() && !R.exact}<button class="nsr nsnew" onclick={() => nsNew(k)}>+ Add “{q.trim()}” as a new currency</button
            >{/if}{#if R.none && !q.trim()}<div class="small dim" style="padding:6px 8px">
              Type part of the name — “dex ann” finds Omen of Dextral Annulment.
            </div>{/if}
        </div>{/if}{#if v.id && !v.nw}<button class="linkb small" onclick={() => (p.ns![k] = false)}>cancel</button>{/if}
    </div>{/if}{/snippet}

<div class="card prop">
  <div class="prow">
    <div class="pslot"><Icon it={ic(p.want)} z={30} />{@render nameSel('want')}</div>
    <span class="gold arrow">⇄</span>
    <div class="pslot"><Icon it={ic(p.have)} z={30} />{@render nameSel('have')}</div>
    <span class="sp"></span><span class="small dim">{ago(p.t, Math.max(app.clock, Date.now()))}</span>
  </div>
  <div class="pe" style="margin-top:10px">
    <span class="pl">Market</span><span class="rx">{@render inp('mr', 0, 0, p.mr && p.mr[0] as any)}<span class="co">:</span>{@render inp(
        'mr',
        0,
        1,
        p.mr && p.mr[1] as any
      )}</span
    ><span class="small dim">I want : I have — fix any number that was misread</span>
  </div>
  <div class="lads">{@render lad('A', 'Available', 'fills now', ic(p.want))}{@render lad('C', 'Competing', 'orders like yours', ic(p.have))}</div>
  {#if warn.length}<div class="tline">⚠ {warn.join(' ')}</div>{/if}{#if missN}<div class="tline bad">
      {missN} ratio{missN > 1 ? 's' : ''} could not be read (red) — type {missN > 1 ? 'them' : 'it'} in, or {missN > 1 ? 'they are' : 'it is'} left
      out.
    </div>{/if}
  <div class="small mute">{prev}</div>
  <div class="bar" style="margin:10px 0 0">
    <button class="btn pri" onclick={() => live.confirm(p.pid)}>Save</button><button class="btn ghost" onclick={() => live.drop(p.pid)}>Discard</button><span
      class="sp"
    ></span>{#if live.mode === 'app' && p.file}<button class="btn sm ghost" onclick={() => app.open(Zones, { n: p.n }, { wide: true })}
        >Mark reading areas</button
      >{/if}
  </div>
</div>

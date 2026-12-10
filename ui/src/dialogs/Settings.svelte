<!-- Settings: hotkey, prices, trade size, league, reading areas, updates, sharing with friends, recent readings. -->
<script lang="ts">
  import { HOTKEYS, SB_SQL, ago, blankReset, liveInit, sbInvite } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  import { bnd, bsel } from '../lib/bind';
  import { gg } from '../lib/gg.svelte';
  import { live } from '../lib/live.svelte';
  import { ninja } from '../lib/ninja.svelte';
  import { sharing } from '../lib/sharing.svelte';
  import { updates } from '../lib/updates.svelte';
  import * as api from '../lib/api';
  import Icon from '../parts/Icon.svelte';
  import Sure from '../parts/Sure.svelte';
  import LogView from './LogView.svelte';
  import Zones from './Zones.svelte';

  const st = $derived((void app.ver, app.st));
  const m = $derived((void app.ver, app.st.refMeta || {}));
  const now = $derived(Math.max(app.clock, Date.now()));
  const on = $derived((void app.ver, sharing.on()));
  const isApp = $derived(live.mode === 'app');
  // sharing form
  let inv = $state('');
  let sbUrl = $state(app.st.online?.url || '');
  let sbKey = $state(app.st.online?.key || '');
  let me = $state(app.st.share?.me || '');
  let shMsg = $state<{ text: string; bad?: boolean } | null>(null);
  let connecting = $state(false);
  async function connect() {
    connecting = true;
    shMsg = { text: 'Connecting…' };
    shMsg = await sharing.connect({ inv, url: sbUrl, key: sbKey, me });
    connecting = false;
    inv = '';
  }
  async function copy(t: string, msg: string) {
    try {
      await navigator.clipboard.writeText(t);
      app.toast(msg);
    } catch {
      app.toast('Copy did not work — select the text and press Ctrl+C');
    }
  }
  function wipe() {
    const s = blankReset(app.st);
    s.priceCut = Date.now();
    if (s.online) {
      s.online.last = 0;
      s.online.out = [];
    }
    liveInit(s);
    live.pending = [];
    live.msg = null;
    app.replace(s);
    app.close();
    app.toast('Cleared');
  }
  const nm = (id: string) => (app.desk.item(id) || ({} as any)).name || '';
  const shInfo = $derived(on ? sharing.err || sharing.info(now) + (st.share.t ? ' · checked ' + ago(st.share.t as number, now) : '') : '');
  const upd = $derived(updates.s);
</script>

<div class="hd"><h2>Settings</h2><button class="x" aria-label="Close" onclick={() => app.close()}>×</button></div>
<div class="form">
  <label
    >Hotkey<select {...bsel('sc|hotkey', () => live.registerHotkey())}
      >{#each HOTKEYS as k (k)}<option selected={k === st.scan.hotkey}>{k}</option>{/each}</select
    ></label
  >
  <label
    >Hourly prices<select
      {...bsel('nj|use', () => {
        if (app.st.ninja.use) ninja.update(true);
      })}
      ><option value="1" selected={st.ninja.use !== false}>On (poe.ninja)</option><option value="0" selected={st.ninja.use === false}>Off</option></select
    ></label
  >
  <label
    >Trade size<span style="display:flex;gap:6px"
      ><input {...bnd('s|bank')} inputmode="decimal" /><select {...bsel('s|bankU')} style="width:auto"
        >{#each ['ex', 'c', 'div'] as u (u)}<option value={u} selected={st.bankU === u}>{u}</option>{/each}</select
      ></span
    ></label
  >
  <label
    >League<select
      {...bsel('nj|league', () => {
        if (app.st.ninja.use) ninja.update(true);
      })}
      ><option value="auto" selected={st.ninja.league === 'auto'}
        >Current{m.league && st.ninja.league === 'auto' ? ' (' + m.league + ')' : ''}</option
      >{#each m.leagues || [] as l (l)}<option selected={l === st.ninja.league}>{l}</option>{/each}</select
    ></label
  >
</div>
<p class="small mute" style="margin-top:8px">
  <b>Two price sources.</b> <b>poe.ninja</b> ({m.t ? 'updated ' + ago(m.t, now) : 'not loaded yet'}, then every hour): a price for every currency and
  the full currency list — used where you have no reading of your own. <b>GGG trade data</b> ({(void gg.ver, gg.data.t) ? 'updated ' + ago(gg.data.t, now) : 'not loaded yet'}):
  what actually traded each hour — used by Arbitrage for fill times and by Overview for the flips and recipes to check. Your own readings always come first.
</p>
<div class="form" style="margin-top:8px">
  <label
    >Contact for poe2scout <span class="small dim">(optional — they ask apps to include an email or Discord name)</span><input
      {...bnd('s|scoutContact')}
      placeholder="you@example.com"
      spellcheck="false"
    /></label
  >
</div>
<p class="small dim" style="margin-top:8px">
  Windows only allows app hotkeys with two modifier keys, so plain F9 can’t be used — Alt+Shift+F9 is the closest, and its Alt also shows Competing
  Trades. For a single key, map one to Alt+Shift+F9 in your mouse or keyboard software (or Microsoft PowerToys → Keyboard Manager).
</p>
<div class="pe" style="margin-top:12px">
  <span class="pl">Reading areas</span><span class="small"
    >{#if st.scan.zones}<b>{st.scan.zones.src === 'mark' ? 'marked by you' : 'learned automatically'}</b>{:else}<span class="dim"
        >not set yet — learned on the first reading</span
      >{/if}</span
  >{#if isApp}<button class="btn sm" onclick={() => app.open(Zones, {}, { wide: true })}>Mark them…</button>{/if}{#if st.scan.zones}<button
      class="btn sm ghost"
      onclick={() => {
        app.st.scan.zones = null;
        app.changed();
        app.toast('Reading areas reset — the next reading learns them again');
      }}>Reset</button
    >{/if}
</div>
<div class="bar">
  {#if isApp}<button class="btn sm" onclick={() => live.later()}>Read in 3 s</button>{#if !live.hot}<button
        class="btn sm"
        onclick={() => {
          app.close();
          live.registerHotkey();
        }}>Turn on the hotkey</button
      >{/if}<button class="btn sm" onclick={() => api.openCaptures().catch(e => app.toast(String(e)))}>Captures folder</button>{/if}<button
    class="btn sm"
    title="Item prices and the list of currencies, from poe.ninja"
    onclick={() => ninja.update(true)}>Update poe.ninja prices</button
  ><button
    class="btn sm"
    title="How much traded each hour and at what prices, from GGG"
    onclick={() => {
      gg.wanted = true;
      gg.update(true);
      app.toast('Loading GGG trade data — the first time takes a few minutes');
    }}>Update GGG trade data</button
  ><span class="sp"></span><Sure cls="btn sm ghost danger" label="Clear all data" sure="Click again — this clears every price and reading" onyes={wipe} />
</div>
<div class="pe" id="updRow" style="margin-top:12px;flex-wrap:wrap">
  <span class="pl">App version</span><b>{app.info?.version || ''}</b>{#if upd.state}<span class="small mute"
      >{#if upd.state === 'error'}<span class="neg">{upd.error}</span>{:else}{({
          checking: 'checking…',
          current: 'up to date',
          downloading: 'downloading ' + (upd.version || '') + '…',
          ready: 'version ' + (upd.version || '') + ' is ready',
          installing: 'installing…',
          dev: 'updates are off in a development build'
        } as any)[upd.state]}{/if}</span
    >{/if}<button class="btn sm" onclick={() => updates.check(true)}>Check for updates</button><label
    class="small"
    style="flex-direction:row;align-items:center;gap:6px"
    ><input type="checkbox" checked={st.autoUpdate !== false} onchange={e => updates.setAuto(e.currentTarget.checked)} /> Update automatically</label
  >
</div>
<h3 style="margin-top:16px">Share readings with friends</h3>
<p class="small mute" style="margin:4px 0 8px">
  Every reading you save goes to your group and theirs come back to you — the newest reading of each market wins. Your settings and everything else
  stay on this PC.
</p>
<div class="form" style="margin-top:8px">
  <label
    >Invite code <span class="small dim">(from the friend who set it up — fills in the two boxes below)</span><input
      bind:value={inv}
      placeholder="PFD1:…"
      spellcheck="false"
      autocomplete="off"
    /></label
  >
</div>
<div class="form">
  <label>Project URL<input bind:value={sbUrl} placeholder="https://abcd1234.supabase.co" spellcheck="false" autocomplete="off" /></label><label
    >Publishable key<input bind:value={sbKey} placeholder="sb_publishable_…" spellcheck="false" autocomplete="off" /></label
  ><label>Your name<input bind:value={me} placeholder="the name friends see" maxlength="40" /></label>
</div>
<div class="bar">
  <button class={'btn sm' + (on ? '' : ' pri')} disabled={connecting} onclick={connect}>{on ? 'Update' : 'Connect'}</button>{#if on}<button
      class="btn sm"
      onclick={() => sharing.poll()}>Check now</button
    ><button
      class="btn sm ghost"
      onclick={() => {
        sharing.off();
        shMsg = null;
      }}>Stop sharing</button
    >{/if}<span class="small" style:color={shMsg ? (shMsg.bad ? 'var(--neg)' : null) : sharing.err && on ? 'var(--neg)' : null}
    >{shMsg ? shMsg.text : shInfo}</span
  >
</div>
{#if on}<div class="pe" style="margin-top:10px">
    <span class="pl">Invite friends</span><button class="btn sm" onclick={() => copy(sbInvite(app.desk), 'Invite code copied — send it to your friends')}
      >Copy invite code</button
    >
  </div>
  <p class="small dim" style="margin:4px 0 0">
    Send friends the installer (PoE2 Flip Desk Setup.exe). An installer made for your group joins it by itself; otherwise they paste this invite code
    above.
  </p>{/if}
<details class="adv" style="margin-top:10px" open={!on}
  ><summary>Set up Supabase — once, about 5 minutes</summary>
  <ol class="small" style="max-width:90ch;padding-left:20px;margin:8px 0">
    <li>
      Go to <button class="linkb" onclick={() => api.openLink('https://supabase.com/dashboard')}>supabase.com/dashboard</button>, sign in and press
      <b>New project</b>: any name, a database password (you won't need it again), the region nearest you, the Free plan. Wait until it says it's ready.
    </li>
    <li>Open <b>SQL Editor</b> in the left bar, paste the setup below and press <b>Run</b>. It should say “Success. No rows returned”.</li>
    <li>
      Press <b>Connect</b> at the top of the project (or open <b>Project Settings → Data API</b>) and copy the <b>Project URL</b> — https://….supabase.co.
    </li>
    <li>Open <b>Project Settings → API Keys</b> and copy the <b>Publishable key</b> (sb_publishable_…). Never the secret key.</li>
    <li>Paste both above, type your name and press <b>Connect</b>. Then send your friends the invite code.</li>
  </ol>
  <div class="bar"><button class="btn sm" onclick={() => copy(SB_SQL, 'Setup SQL copied — paste it in Supabase → SQL Editor')}>Copy the setup SQL</button></div>
  <pre class="sql">{SB_SQL}</pre>
  <p class="small dim" style="margin:6px 0 0">
    Anyone with the invite code can add and read readings, so give it only to friends. On the free plan Supabase pauses a project after a week nobody used
    it — open it on supabase.com and press Restore.
  </p></details
>
<h3 style="margin-top:16px">Recent readings</h3>
{#if st.log.length}<ul class="logl">
    {#each st.log.slice(0, 8) as L, i (i + ':' + L.t)}<li>
        <button class="lrow" onclick={() => app.open(LogView, { i }, { wide: true })}
          >{#if L.fail}<span class="dot bad"></span><span class="small">{L.fail}</span>{:else}<Icon it={app.desk.item(L.want)} z={20} /><span class="gold"
              >⇄</span
            ><Icon it={app.desk.item(L.have)} z={20} /><span class="small">{nm(L.want)} / {nm(L.have)} · {L.did}{L.by ? ' · by ' + L.by : ''}</span
            >{/if}<span class="sp"></span><span class="small dim">{ago(L.t, now)}</span></button
        >
      </li>{/each}
  </ul>{:else}<p class="small mute">None yet.</p>{/if}
{#if live.hello}<p class="small dim" style="margin-top:12px">
    Text recognition {live.hello.ocr ? live.hello.lang : 'not available'}{app.info?.dataDir ? ' · files in ' + app.info.dataDir : ''}
  </p>{/if}

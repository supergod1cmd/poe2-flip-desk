<!-- The Live status line: is the reader ready, the hotkey, rates, price age, sharing; and the last message. -->
<script lang="ts">
  import { ago, fnum, num } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  import { live, capNo } from '../lib/live.svelte';
  import { ninja } from '../lib/ninja.svelte';
  import { sharing } from '../lib/sharing.svelte';
  import Kbd from './Kbd.svelte';
  import Settings from '../dialogs/Settings.svelte';
  import LogView from '../dialogs/LogView.svelte';
  import Zones from '../dialogs/Zones.svelte';

  const info = $derived.by(() => {
    void app.ver;
    const now = app.clock;
    const r = app.desk.R(),
      m = app.st.refMeta || {};
    return [
      r.s > 0 ? `1 c = ${fnum(r.s)} ex` : '',
      num(app.st.rates.divEx) > 0 ? `1 div = ${fnum(num(app.st.rates.divEx))} ex` : '',
      app.st.ninja.use === false ? '' : ninja.busy ? 'prices updating…' : m.t ? 'prices ' + ago(m.t, now) : '',
      sharing.err ? '' : sharing.info(now)
    ]
      .filter(Boolean)
      .join(' · ');
  });
  const recent = $derived(!!live.msg && (void app.clock, Date.now() - live.msg.t < 30000));
  const last = $derived((void app.ver, app.st.log[0]));
</script>

<div class="lbar" id="liveBar">
  <div class="lrow1">
    <div class="lstat">
      {#if live.mode === 'nowin'}<span class="dot bad"></span><span>Reading the exchange needs Windows.</span>
      {:else if live.busy}<span class="dot warn"></span><span>Reading…</span>
      {:else if live.hello && live.hello.ocr}<span class="dot ok"></span><span>Press <Kbd keys={live.hot || app.st.scan.hotkey} /> on the Currency Exchange</span>
      {:else if live.hello}<span class="dot bad"></span><span>Stopped</span>
      {:else}<span class="dot warn"></span><span>Starting…</span>{/if}
    </div>
    <span class="sp"></span><span class="small mute">{info}</span><button class="btn sm ghost" onclick={() => app.open(Settings)}>Settings</button>
  </div>
  {#if sharing.err && !recent}<div class="lmsg bad">{sharing.err}</div>
  {:else if recent && live.msg}<div class={'lmsg' + (live.msg.bad ? ' bad' : '')}>
      {live.msg.text}{#if live.msg.bad && last && last.file && live.mode === 'app'}{' '}<button class="linkb" onclick={() => app.open(LogView, { i: 0 }, { wide: true })}
          >See the capture</button
        >{' · '}<button class="linkb" onclick={() => app.open(Zones, { n: capNo(last.file) }, { wide: true })}>Mark reading areas</button>{/if}
    </div>
  {:else if live.err}<div class="lmsg bad">{live.err}</div>{/if}
</div>

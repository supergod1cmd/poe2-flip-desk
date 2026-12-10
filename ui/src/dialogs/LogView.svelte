<!-- One reading from the log: what was read, and the capture with the areas and the words that were read. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { fnum } from '@pfd/core';
  import { app } from '../lib/app.svelte';
  import { live, capNo } from '../lib/live.svelte';
  import * as api from '../lib/api';

  let { i }: { i: number } = $props();
  const L: any = untrack(() => app.st.log[+i]);
  const nm = (id: string) => (app.desk.item(id) || ({} as any)).name || id;
  let pic = $state<'none' | 'gone' | 'ok'>('none');
  let canvas: HTMLCanvasElement | undefined = $state();
  $effect(() => {
    const n = capNo(L?.file);
    if (n == null || live.mode !== 'app' || !canvas) return;
    (async () => {
      try {
        const url = await api.scanPicture(n);
        const img = new Image();
        await new Promise((res, rej) => {
          img.onload = res;
          img.onerror = () => rej(new Error('picture did not load'));
          img.src = url;
        });
        let j: any = null;
        try {
          j = await api.scanNotes(n);
        } catch {}
        const c = canvas!;
        const sc = Math.min(1, 1100 / img.width);
        c.width = img.width * sc;
        c.height = img.height * sc;
        const g = c.getContext('2d')!;
        g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        if (j) {
          g.lineWidth = 1;
          g.strokeStyle = 'rgba(134,201,143,.85)';
          ['lines', 'lw', 'lh', 'lmb'].forEach(k => (j[k] || []).forEach((l: any) => l.w.forEach((w: any) => g.strokeRect(w[1] * sc, w[2] * sc, w[3] * sc, w[4] * sc))));
          g.lineWidth = 2;
          const Z = j.zones || {};
          (
            [
              [Z.want, '#ec7a63'],
              [Z.have, '#ec7a63'],
              [Z.mid, '#9aa6ff'],
              [!j.zones && j.tip, '#9aa6ff']
            ] as [number[] | undefined, string][]
          ).forEach(([r, col]) => {
            if (r) {
              g.strokeStyle = col;
              g.strokeRect(r[0] * sc, r[1] * sc, r[2] * sc, r[3] * sc);
            }
          });
        }
        pic = 'ok';
      } catch {
        pic = 'gone';
      }
    })();
  });
</script>

{#snippet rows(arr: number[][] | null | undefined, lab: string)}{#if arr && arr.length}<p class="small" style="margin:8px 0 0">
      <span class="dim">{lab}</span>
      {arr.map(r => `${fnum(r[0])} : ${fnum(r[1])}${r[2] > 0 ? ' (' + fnum(r[2], 0) + ')' : ''}`).join(' · ')}
    </p>{/if}{/snippet}

{#if L}
  <div class="hd">
    <h2>{L.fail ? 'Not read' : nm(L.want) + ' / ' + nm(L.have)}</h2>
    <button class="x" aria-label="Close" onclick={() => app.close()}>×</button>
  </div>
  <p class="small mute">{new Date(L.t).toLocaleString()} · {L.fail || L.did}</p>
  {@render rows(L.mr && [L.mr], 'Market')}{@render rows(L.A, 'Available')}{@render rows(L.C, 'Competing')}
  <div id="logPic" style="margin-top:12px">
    {#if pic === 'ok'}<p class="small dim">Red: the I want / I have areas. Blue: the trades list. Green: text that was read.</p>{/if}
    {#if pic === 'gone'}<p class="small dim">The picture is no longer on disk.</p>{/if}
    <canvas bind:this={canvas} style="width:100%;border-radius:8px" hidden={pic !== 'ok'}></canvas>
  </div>
{/if}

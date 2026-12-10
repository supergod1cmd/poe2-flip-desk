<!-- Mark the reading areas on a capture: the window, "I want", "I have", and the trades list. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { app } from '../lib/app.svelte';
  import { capNo } from '../lib/live.svelte';
  import * as api from '../lib/api';

  let { n = null }: { n?: number | null } = $props();
  type R = { x: number; y: number; w: number; h: number };
  const STEPS: [string, string][] = [
    ['area', 'Drag a box around the <b>Currency Exchange window</b> to zoom in on it.'],
    ['want', 'Drag a box around the <b>I want</b> label and its currency name.'],
    ['have', 'Drag a box around the <b>I have</b> label and its currency name.'],
    [
      'mid',
      'Drag a box around the <b>trades list</b> in the middle — from Available Trades down to the last Competing row. Leave a little room: the list moves slightly with your mouse.'
    ]
  ];
  const STEP_TEXT = STEPS.map(([, t]) => t.split(/<b>|<\/b>/));
  let img = $state<HTMLImageElement | null>(null);
  let step = $state(0);
  let area = $state<R | null>(null);
  let r = $state<Record<string, R>>({});
  let drag = $state<R | null>(null);
  let p0: { x: number; y: number } | null = null;
  let c: HTMLCanvasElement | undefined = $state();

  const cap = untrack(() => (n != null ? n : capNo((app.st.log.find((x: any) => x.file) || {}).file)));
  (async () => {
    if (cap == null) {
      app.toast('Read the exchange once first (with Alt so both lists show), then mark the areas');
      app.close();
      return;
    }
    try {
      const url = await api.scanPicture(cap);
      const im = new Image();
      await new Promise((res, rej) => {
        im.onload = res;
        im.onerror = rej;
        im.src = url;
      });
      img = im;
    } catch {
      app.toast('The last capture is gone — read again');
      app.close();
    }
  })();
  const view = (): R => area || { x: 0, y: 0, w: img!.width, h: img!.height };
  function pt(e: PointerEvent) {
    const b = c!.getBoundingClientRect(),
      a = view();
    return { x: a.x + ((e.clientX - b.left) / b.width) * a.w, y: a.y + ((e.clientY - b.top) / b.height) * a.h };
  }
  $effect(() => {
    if (!img || !c) return;
    void step;
    void drag;
    void r;
    const a = view();
    const W = Math.min(1100, Math.max(600, a.w * 2));
    c.width = W;
    c.height = (a.h * W) / a.w;
    const k = W / a.w;
    const g = c.getContext('2d')!;
    g.drawImage(img, a.x, a.y, a.w, a.h, 0, 0, c.width, c.height);
    const R0 = (q: R | null | undefined, col: string) => {
      if (!q) return;
      g.strokeStyle = col;
      g.lineWidth = 3;
      g.strokeRect((q.x - a.x) * k, (q.y - a.y) * k, q.w * k, q.h * k);
    };
    R0(r.want, '#ec7a63');
    R0(r.have, '#ec7a63');
    R0(r.mid, '#86c98f');
    if (drag) R0(drag, '#ece4d3');
  });
  function save() {
    if (!img || !r.mid) return;
    const W = img.width,
      H = img.height,
      f = (q: R) => [q.x / W, q.y / H, q.w / W, q.h / H];
    app.st.scan.zones = { want: f(r.want), have: f(r.have), mid: f(r.mid), src: 'mark', w: W, h: H };
    app.changed();
    app.close();
    app.toast('Saved — only these areas are read from now on');
  }
</script>

<div class="hd"><h2>Mark the reading areas</h2><button class="x" aria-label="Close" onclick={() => app.close()}>×</button></div>
<p id="zMsg" class="small">
  {#if step < 4}Step {step + 1} of 4 — {STEP_TEXT[step][0]}<b>{STEP_TEXT[step][1]}</b>{STEP_TEXT[step][2]}{:else}Done. Save to read only these areas from now on.{/if}
</p>
<canvas
  bind:this={c}
  style="width:100%;border:1px solid var(--line);border-radius:8px;cursor:crosshair;touch-action:none"
  onpointerdown={e => {
    if (!img || step > 3) return;
    c!.setPointerCapture(e.pointerId);
    p0 = pt(e);
    drag = null;
  }}
  onpointermove={e => {
    if (!img || !p0) return;
    const p = pt(e);
    drag = { x: Math.min(p.x, p0.x), y: Math.min(p.y, p0.y), w: Math.abs(p.x - p0.x), h: Math.abs(p.y - p0.y) };
  }}
  onpointerup={() => {
    if (!p0) return;
    const q = drag;
    p0 = null;
    drag = null;
    if (q && q.w > 6 && q.h > 6) {
      const k = STEPS[step][0];
      if (k === 'area') area = q;
      else r[k] = q;
      step++;
    }
  }}
></canvas>
<div class="bar">
  <button
    class="btn"
    onclick={() => {
      area = null;
      r = {};
      step = 0;
    }}>Start over</button
  ><span class="sp"></span><button class="btn" onclick={() => app.close()}>Cancel</button><button class="btn pri" id="zSave" disabled={!r.mid} onclick={save}
    >Save</button
  >
</div>

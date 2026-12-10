// The Live screen's reader: one hotkey captures the game window, Windows' own text recognition reads it,
// and every reading waits for you to confirm it before anything is stored. It never sends input to the game.
// Ported from 1.0.x 15/16/17/19 (scanner start, hotkey, scanNow, confirmPending); the reading itself is core.
import {
  applyScan,
  effP,
  fullRead,
  glyphRead,
  learnZones,
  mergeRows,
  nameDict,
  noteFail,
  pendingValue,
  pickedId,
  readZones,
  shareRec,
  uid,
  zonesPx,
  type NameRead,
  type Ocr,
  type Row
} from '@pfd/core';
import { app } from './app.svelte';
import { errText, gg } from './gg.svelte';
import { ninja } from './ninja.svelte';
import { sharing } from './sharing.svelte';
import * as api from './api';

export interface PendingRead {
  pid: string;
  t: number;
  /** capture number and file (for "Mark reading areas") */
  n: number;
  file: string;
  A: Row[];
  C: Row[];
  mr: [number, number] | null;
  want: NameRead;
  have: NameRead;
  /** the currency search boxes: open state and typed text per side */
  ns?: Record<string, any>;
}

let AC: AudioContext | null = null;
function chime(n: number) {
  try {
    AC = AC || new AudioContext();
    const t = AC.currentTime;
    for (let i = 0; i < n; i++) {
      const o = AC.createOscillator(),
        g = AC.createGain();
      o.frequency.value = n > 1 ? 520 - i * 140 : 880;
      g.gain.setValueAtTime(0.0001, t + i * 0.16);
      g.gain.exponentialRampToValueAtTime(0.12, t + i * 0.16 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.16 + 0.14);
      o.connect(g).connect(AC.destination);
      o.start(t + i * 0.16);
      o.stop(t + i * 0.16 + 0.15);
    }
  } catch {}
}
/** The capture number in a capture's file name (cap-07.png → 7). */
export const capNo = (file: string | undefined): number | null => {
  const m = /cap-(\d\d)\.png$/.exec(String(file || ''));
  return m ? +m[1] : null;
};

class Live {
  /** 'app' on Windows; 'nowin' elsewhere (reading needs Windows) */
  mode = $state<'starting' | 'app' | 'nowin'>('starting');
  hello = $state<api.ReaderHello | null>(null);
  hot = $state('');
  err = $state('');
  busy = $state(false);
  pending = $state<PendingRead[]>([]);
  msg = $state<{ t: number; text: string; bad?: boolean } | null>(null);
  private zoneMiss = false;
  private started = false;

  say(text: string, bad = false) {
    this.msg = { t: Date.now(), text, bad };
  }
  async start() {
    if (this.started) return;
    this.started = true;
    // background work, as 1.0.x: prices, GGG data, friends' readings
    setInterval(() => gg.maybe(), 10 * 60e3);
    setInterval(() => sharing.poll(), 60e3);
    window.addEventListener('focus', () => sharing.poll());
    setInterval(() => {
      if (app.st.ninja && app.st.ninja.use) ninja.maybe();
    }, 5 * 60e3);
    if (app.info?.platform !== 'windows') {
      this.mode = 'nowin';
      ninja.maybe();
      return;
    }
    this.mode = 'app';
    try {
      this.hello = await api.readerHello();
      if (!this.hello.ocr)
        this.err =
          'Windows text recognition is not available (' +
          (this.hello.err || 'unknown') +
          '). Add the English language pack with “Optical character recognition” in Windows Settings → Time & language → Language.';
    } catch (e) {
      this.err = 'The screen reader did not start: ' + errText(e);
    }
    await api.onHotkey(() => this.scanNow());
    await this.registerHotkey();
    ninja.maybe();
    setTimeout(() => sharing.poll(), 1500);
  }
  async registerHotkey() {
    const k = app.st.scan.hotkey;
    this.hot = '';
    try {
      await api.hotkeySet(k);
      this.hot = k;
      if (/hotkey/i.test(this.err)) this.err = '';
    } catch {
      this.err = 'Another program uses ' + k + '. Pick another hotkey in Settings.';
    }
  }
  private fail(text: string, file: string) {
    noteFail(app.desk, text, file);
    app.changed();
    this.msg = { t: Date.now(), text, bad: true };
    chime(2);
  }
  async scanNow() {
    if (this.busy) return;
    if (this.mode !== 'app' || !this.hello) {
      app.toast('The scanner is still starting');
      return;
    }
    this.busy = true;
    const json: Record<string, any> = {};
    const st = app.st;
    try {
      const cap = await api.scanCapture();
      const W = cap.w,
        H = cap.h,
        n = cap.n;
      Object.assign(json, { t: Date.now(), cap });
      const ocr: Ocr = o => api.scanOcr(n, o);
      const D = nameDict(app.desk);
      let Rd: any = null;
      const Z = zonesPx(st.scan.zones, W, H);
      if (Z) {
        try {
          Rd = await readZones(ocr, D, Z, json);
        } catch (e) {
          json.errZ = errText(e);
        }
      }
      if (!Rd || !Rd.ok) {
        const F = await fullRead(ocr, D, W, H, json);
        if (F) {
          const marked = st.scan.zones && st.scan.zones.src === 'mark';
          const Zn = learnZones(F.an, F, W, H);
          if (Zn && !marked) {
            st.scan.zones = Zn;
            app.changed();
            try {
              const R2 = await readZones(ocr, D, zonesPx(st.scan.zones, W, H)!, json);
              if (R2.ok && R2.A.length + R2.C.length >= F.A.length + F.C.length) Rd = R2;
            } catch {}
          }
          if (!Rd || !Rd.ok) Rd = F;
          if (marked && Z) this.zoneMiss = true;
        } else if (!Rd) {
          this.fail('Currency Exchange not found on screen.', cap.file);
          return;
        }
      }
      try {
        const G = await glyphRead(r => api.scanPixels(n, r), Rd.an, zonesPx(st.scan.zones, W, H), W, H);
        if (G) {
          json.glyph = G;
          json.ocrA = Rd.A;
          json.ocrC = Rd.C;
          Rd.A = mergeRows(Rd.A, G.A);
          Rd.C = mergeRows(Rd.C, G.C);
        }
      } catch (e) {
        json.errG = errText(e);
      }
      Object.assign(json, { A: Rd.A, C: Rd.C, mr: Rd.mr, names: { want: Rd.want, have: Rd.have } });
      if (!Rd.A.length && !Rd.C.length && !Rd.mr) {
        this.fail('Found the exchange but no numbers. Point at the Market Ratio and try again.', cap.file);
        return;
      }
      this.pending.unshift({
        pid: uid(),
        t: Date.now(),
        n,
        file: cap.file,
        A: Rd.A.map((r: Row) => r.slice() as Row),
        C: Rd.C.map((r: Row) => r.slice() as Row),
        mr: Rd.mr,
        want: Rd.want,
        have: Rd.have
      });
      if (this.pending.length > 3) this.pending.length = 3;
      this.msg = this.zoneMiss
        ? {
            t: Date.now(),
            text: 'Your marked reading areas did not match this screen, so the whole screen was read. Mark them again in Settings if the window moved.',
            bad: true
          }
        : null;
      this.zoneMiss = false;
      chime(1);
      if (app.view !== 'live') app.toast('New reading — confirm it on Currency Desk');
    } catch (e) {
      json.err = errText(e);
      this.fail('Reading failed: ' + errText(e), '');
    } finally {
      if (json.cap) api.scanNotesSave(json.cap.n, json).catch(() => {});
      this.busy = false;
    }
  }
  /** Save: the reading's prices go into the desk, the readings log and (when sharing) to your friends. */
  confirm(pid: string) {
    const p = this.pending.find(x => x.pid === pid);
    if (!p) return;
    let wa = pendingValue(p.want),
      ha = pendingValue(p.have);
    if (!wa || !ha || wa === ha) {
      app.toast(!wa || !ha ? 'Pick both currencies first — search for the one that was not recognised' : 'Pick two different currencies');
      return;
    }
    wa = pickedId(app.desk, wa);
    ha = pickedId(app.desk, ha);
    const P = effP($state.snapshot(p) as any);
    const e = applyScan(app.desk, P, wa, ha, { t: p.t, file: p.file });
    api
      .readingsAdd([{ t: e.t, want: wa, have: ha, src: 'me', league: (app.st.refMeta || {}).league || '', rec: e }])
      .catch(() => {});
    if (sharing.on()) sharing.write([shareRec(app.desk, P, wa, ha, p.t)]);
    this.pending = this.pending.filter(x => x.pid !== pid);
    this.msg = { t: Date.now(), text: 'Saved ' + app.desk.item(wa)!.name + ' / ' + app.desk.item(ha)!.name + '.' };
    app.changed();
  }
  drop(pid: string) {
    this.pending = this.pending.filter(x => x.pid !== pid);
  }
  /** "Read in 3 s" from Settings. */
  later() {
    app.close();
    app.toast('Switch to the game — reading in 3 seconds');
    setTimeout(() => this.scanNow(), 3000);
  }
}
export const live = new Live();

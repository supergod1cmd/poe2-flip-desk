// Sharing readings with friends through your group's Supabase project (as in 1.0.x; the shared folder is gone).
// The desktop side talks to Supabase (readings table only, publishable key only); the rules are core/src/sharing.ts.
import { ago, devKey, recentOwn, sbErr, sbInsertRows, sbKeyBad, sbOn, sbParseInv, sbPollPath, sbTakeRows, shareApply, type ShareRec } from '@pfd/core';
import { app } from './app.svelte';
import { live } from './live.svelte';
import { errText } from './gg.svelte';
import * as api from './api';

class Sharing {
  busy = false;
  /** the last problem, shown on Currency Desk until the next good poll */
  err = $state('');

  on() {
    return sbOn(app.desk);
  }
  private async req(method: 'GET' | 'POST', path: string, body?: unknown) {
    const o: any = app.st.online;
    const r = await api.supabase(o.url, String(o.key).trim(), method, path, body);
    if (!(r.code >= 200 && r.code < 300)) throw new Error(sbErr(r.code || 0, r.text));
    return r.text.trim() ? JSON.parse(r.text) : null;
  }
  private async insert(recs: ShareRec[]) {
    const rows = sbInsertRows(app.desk, recs);
    for (let i = 0; i < rows.length; i += 200) await this.req('POST', 'readings', rows.slice(i, i + 200));
  }
  /** Sends your new reading (kept for later if Supabase can't be reached). */
  async write(recs: ShareRec[]) {
    if (!this.on() || !recs.length) return;
    try {
      await this.insert(recs);
      this.err = '';
    } catch (e) {
      const o = app.st.online;
      o.out = (o.out || []).concat(recs).slice(-300);
      this.err = 'Online sharing: ' + errText(e) + ' — will retry';
      app.changed();
    }
  }
  /** Sends what is waiting, then takes your friends' new readings. Returns how many were used. */
  private async pollOnce(): Promise<number> {
    const st = app.st,
      sh = st.share,
      o = st.online;
    sh.who = sh.who || {};
    if (!sh.me) sh.me = String(app.info?.user || '').slice(0, 40) || 'player-' + devKey(app.desk);
    if (o.out && o.out.length) {
      const q = o.out;
      o.out = [];
      try {
        await this.insert(q);
      } catch (e) {
        o.out = q.concat(o.out || []).slice(-300);
        throw e;
      }
    }
    const recs: ShareRec[] = [];
    let more = true,
      guard = 0;
    while (more && guard++ < 6) {
      const rows = (await this.req('GET', sbPollPath(app.desk))) || [];
      recs.push(...sbTakeRows(app.desk, rows));
      more = rows.length === 1000;
    }
    recs.sort((a, b) => (a.t || 0) - (b.t || 0));
    let n = 0;
    const logged: api.Reading[] = [];
    for (const r of recs)
      if (shareApply(app.desk, r)) {
        n++;
        const e = st.log[0];
        if (e && e.want && e.have) logged.push({ t: e.t, want: e.want, have: e.have, by: e.by || '', src: 'friend', league: r.lg || '', rec: e });
      }
    if (logged.length) api.readingsAdd(logged).catch(() => {});
    return n;
  }
  async poll() {
    if (!this.on() || this.busy) return;
    this.busy = true;
    try {
      const n = await this.pollOnce();
      app.st.share.t = Date.now();
      this.err = '';
      app.changed();
      if (n) live.say(`${n} reading${n > 1 ? 's' : ''} from your friends.`);
    } catch (e) {
      this.err = 'Online sharing: ' + errText(e);
    } finally {
      this.busy = false;
    }
  }
  /** Connect (or update): an invite code, or the project address and publishable key, and your name. */
  async connect(o: { inv: string; url: string; key: string; me: string }): Promise<{ text: string; bad?: boolean }> {
    let url = o.url.trim().replace(/\/+$/, ''),
      key = o.key.trim();
    const me = o.me.trim();
    if (o.inv.trim()) {
      const v = sbParseInv(o.inv);
      if (!v) return { text: 'That invite code is not complete — copy it again.', bad: true };
      url = v.u;
      key = v.k;
    }
    if (!/^https:\/\/[^\s/]+\.[^\s/]+$/.test(url)) return { text: 'Paste the Project URL — it starts with https:// and ends in .supabase.co', bad: true };
    if (!key) return { text: 'Paste the Publishable key.', bad: true };
    const bad = sbKeyBad(key);
    if (bad) return { text: bad, bad: true };
    if (!me) return { text: 'Type the name your friends will see.', bad: true };
    const st = app.st;
    const prev = st.online || {};
    const same = prev.url === url && prev.key === key;
    st.online = { url, key, last: same ? prev.last || 0 : 0, out: same ? prev.out || [] : [] };
    st.share.me = me.slice(0, 40);
    try {
      await this.req('GET', 'readings?select=id&limit=1');
    } catch (e) {
      st.online = prev;
      return { text: 'Could not connect: ' + errText(e), bad: true };
    }
    st.shareVia = 'online';
    app.changed();
    if (!same) await this.write(recentOwn(app.desk));
    await this.poll();
    return this.err ? { text: this.err, bad: true } : { text: 'Connected. Your readings go online and your friends’ come in every minute.' };
  }
  off() {
    app.st.online = { off: 1 } as any;
    this.err = '';
    app.changed();
    app.toast('Online sharing stopped');
  }
  /** "shared with Ana 5m ago, Ben 1h ago" */
  info(now = Date.now()): string {
    const sh = app.st.share || {};
    if (!this.on()) return '';
    const who = Object.entries((sh.who || {}) as Record<string, number>)
      .filter(([n]) => n && n !== sh.me)
      .sort((a, b) => b[1] - a[1]);
    return who.length
      ? 'shared with ' +
          who
            .slice(0, 3)
            .map(([n, t]) => n + ' ' + ago(t, now))
            .join(', ') +
          (who.length > 3 ? ' +' + (who.length - 3) : '')
      : 'sharing on';
  }
}
export const sharing = new Sharing();

// Sharing readings with friends through Supabase: one table of readings everyone in the group adds to and
// reads. The format is unchanged from 1.0.x, so 1.0.x and 1.1 friends share with each other. Ported from
// 1.0.x 23-sharing.js (shared folders are gone). The requests themselves are made by the desktop side.
import type { Desk } from './desk.ts';
import { blankItem } from './catalogue.ts';
import type { Scan } from './reading/store.ts';
import { applyScan } from './reading/store.ts';
import { cleanName, idOk, normName, slug, uid } from './util.ts';

export const SB_SQL = `-- PoE2 Flip Desk: the shared readings table. Paste into Supabase → SQL Editor and press Run (once).
create table if not exists public.readings (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  league text not null default '' check (char_length(league) <= 60),
  player text not null check (char_length(player) between 1 and 40),
  rec jsonb not null check (octet_length(rec::text) < 6000)
);
create index if not exists readings_league_id on public.readings (league, id);
alter table public.readings enable row level security;
grant select, insert on public.readings to anon;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'readings' and policyname = 'friends read') then
    create policy "friends read" on public.readings for select to anon using (true);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'readings' and policyname = 'friends add') then
    create policy "friends add" on public.readings for insert to anon with check (true);
  end if;
end $$;`;

export const sbOn = (d: Desk): boolean => !!(d.st.online && d.st.online.url && d.st.online.key);
/** The project address without a trailing / or /rest/v1. */
export const sbBase = (d: Desk): string =>
  String(d.st.online.url)
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/rest\/v1$/, '');
/** This computer's short id, so your own readings are not applied twice. */
export const devKey = (d: Desk): string => {
  if (!d.st.share.key) d.st.share.key = uid().slice(0, 4);
  return d.st.share.key as string;
};

/** Supabase's answer as words. */
export function sbErr(code: number, txt: string): string {
  let j: any = null;
  try {
    j = JSON.parse(txt);
  } catch (e) {}
  const m = String((j && (j.message || j.msg || j.error || j.hint)) || txt || '').slice(0, 180);
  if (/PGRST205|42P01|does not exist|Could not find the table/i.test(m) || code === 404) return 'the readings table is missing — run the setup SQL (step 2)';
  if (/42501|row-level security|permission denied/i.test(m)) return 'Supabase refused to save — run the whole setup SQL again (step 2)';
  if (code === 401 || code === 403) return 'the key was refused — copy the Publishable key again';
  if (code === 0) return 'no answer from Supabase — check the Project URL';
  if (code === 503 || code === 540 || code === 521 || code === 522) return 'the project is paused or starting — open it on supabase.com and press Restore';
  return 'Supabase answered ' + code + (m ? ': ' + m : '');
}
/** Refuses the secret and service_role keys: only the publishable key may leave Supabase. */
export function sbKeyBad(k: string): string {
  if (/^sb_secret_/i.test(k)) return 'That is the SECRET key — it must never leave Supabase. Copy the Publishable key (sb_publishable_…) instead.';
  if (/^eyJ/.test(k)) {
    try {
      let b = k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      b += '==='.slice((b.length + 3) % 4);
      const p = JSON.parse(atob(b));
      if (p.role && p.role !== 'anon') return 'That is the service_role key — never share it. Copy the Publishable key instead.';
    } catch (e) {
      return 'That key does not look right — copy the Publishable key again.';
    }
    return '';
  }
  return /^sb_publishable_[\w-]+$/i.test(k) ? '' : 'That does not look like a Supabase Publishable key (it starts with sb_publishable_).';
}
/** The project address must be https://<project>.supabase.co (the desktop side refuses anything else). */
export const sbUrlOk = (u: string): boolean => /^https:\/\/[a-z0-9][a-z0-9-]{2,62}\.supabase\.co$/.test(u.trim().replace(/\/+$/, ''));
export const sbInvite = (d: Desk): string => 'PFD1:' + btoa(JSON.stringify({ u: sbBase(d), k: String(d.st.online.key).trim() }));
export function sbParseInv(t: string): { u: string; k: string } | null {
  const m = String(t || '')
    .trim()
    .match(/^PFD1:([A-Za-z0-9+/=]+)$/);
  if (!m) return null;
  try {
    const o = JSON.parse(atob(m[1]));
    return o && o.u && o.k ? { u: String(o.u), k: String(o.k) } : null;
  } catch (e) {
    return null;
  }
}

/** One reading as shared (format 1, unchanged since 1.0.x). */
export interface ShareRec {
  v: 1;
  id: string;
  t: number;
  by: string;
  lg: string;
  want: { id: string; name: string };
  have: { id: string; name: string };
  A: number[][];
  C: number[][];
  mr: [number, number] | null;
  dev?: string;
}
export function shareRec(d: Desk, P: Scan, wa: string, ha: string, t: number): ShareRec {
  const W = d.item(wa),
    H = d.item(ha);
  return {
    v: 1,
    id: uid(),
    t,
    by: d.st.share.me || '',
    lg: (d.st.refMeta || {}).league || '',
    want: { id: wa, name: W ? W.name : wa },
    have: { id: ha, name: H ? H.name : ha },
    A: (P.A || []).slice(0, 8),
    C: (P.C || []).slice(0, 8),
    mr: P.mr || null
  };
}
/** Readings of the last day that you took yourself, to send when you first connect. */
export function recentOwn(d: Desk): ShareRec[] {
  const day = Date.now() - 864e5;
  return Object.entries((d.st.book || {}) as Record<string, any>)
    .filter(([, b]) => b && b.t > day && !b.by)
    .map(([k, b]) => {
      const [wa, ha] = k.split('>');
      return shareRec(d, b, wa, ha, b.t);
    })
    .filter(r => d.item(r.want.id) && d.item(r.have.id));
}
/** The rows to POST: league, player and the reading (with this computer's id). */
export function sbInsertRows(d: Desk, recs: ShareRec[]) {
  const me = d.st.share.me || 'player';
  return recs.map(r => ({
    league: String(r.lg || '').slice(0, 60),
    player: String(r.by || me).slice(0, 40) || 'player',
    rec: Object.assign({}, r, { dev: devKey(d) })
  }));
}
/** The next page of friends' readings: newer than the last one seen and after the clean start (or 3 days). */
export function sbPollPath(d: Desk): string {
  const since = new Date(d.st.priceCut > 0 ? d.st.priceCut : Date.now() - 3 * 864e5).toISOString();
  return `readings?select=id,player,rec&id=gt.${+(d.st.online.last || 0)}&created_at=gt.${encodeURIComponent(since)}&order=id.asc&limit=1000`;
}
/** One page of rows: remembers the last id, keeps friends' readings (not this computer's), notes who shared. */
export function sbTakeRows(d: Desk, rows: any[]): ShareRec[] {
  const sh = d.st.share,
    o = d.st.online;
  sh.who = sh.who || {};
  const recs: ShareRec[] = [];
  for (const r of rows || []) {
    o.last = Math.max(+(o.last || 0), +r.id || 0);
    const rec = r.rec;
    if (!rec || typeof rec !== 'object' || rec.dev === devKey(d)) continue;
    rec.by = cleanName(rec.by || r.player || 'a friend', 40) || 'a friend';
    recs.push(rec);
    (sh.who as Record<string, number>)[rec.by] = Math.max((sh.who as Record<string, number>)[rec.by] || 0, +rec.t || 0);
  }
  return recs;
}
/** Applies a friend's reading if it is newer than what you have, from your league and after the clean start. */
export function shareApply(d: Desk, r: any): boolean {
  const st = d.st;
  if (!r || typeof r !== 'object' || !r.want || !r.have || !(typeof r.t === 'number' && r.t > 0)) return false;
  if (st.priceCut && r.t < st.priceCut) return false;
  const myLg = (st.refMeta || {}).league;
  if (r.lg && myLg && r.lg !== myLg) return false;
  if (!(st.priceCut > 0) && Date.now() - r.t > 3 * 864e5) return false;
  const ensure = (x: any): string | null => {
    if (!x || typeof x !== 'object') return null;
    const name = cleanName(x.name);
    const id = String(x.id || slug(name));
    if (!idOk(id)) return null;
    if (!d.item(id)) {
      const byName = name && st.items.find(i => normName(i.name) === normName(name));
      if (byName) return byName.id;
      st.items.push(blankItem({ id, name: name || id, group: 'Custom' }));
    }
    return id;
  };
  const wa = ensure(r.want),
    ha = ensure(r.have);
  if (!wa || !ha || wa === ha) return false;
  const k1 = st.book[wa + '>' + ha],
    k2 = st.book[ha + '>' + wa];
  if ((k1 && k1.t >= r.t) || (k2 && k2.t >= r.t)) return false;
  const ok = (a: unknown) =>
    Array.isArray(a)
      ? a
          .filter(x => Array.isArray(x) && x.length >= 2)
          .map(x => [+x[0], +x[1], +x[2] || 0])
          .filter(x => x[0] > 0 && x[1] > 0)
          .slice(0, 8)
      : [];
  applyScan(
    d,
    { A: ok(r.A), C: ok(r.C), mr: Array.isArray(r.mr) && r.mr[0] > 0 && r.mr[1] > 0 ? [+r.mr[0], +r.mr[1]] : null },
    wa,
    ha,
    { t: +r.t, by: cleanName(r.by, 40) || 'a friend', remote: true }
  );
  return true;
}

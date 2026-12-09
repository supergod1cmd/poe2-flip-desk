/* ---------- sharing readings with friends through a cloud-synced folder ---------- */
/* Each person appends their saved readings to their own file in <shared folder>\readings, and reads everyone else's.
   Nobody writes another person's file, so the cloud sync never has two people editing one file. The newest reading of a market wins. */
const shareFile = () => {
  const sh = st.share;
  if (!sh.key) sh.key = uid().slice(0, 4);
  return (
    (String(sh.me || 'player')
      .replace(/[^A-Za-z0-9 _-]/g, '')
      .trim()
      .replace(/\s+/g, '-') || 'player') +
    '-' +
    sh.key +
    '.jsonl'
  );
};
const shareOn = () =>
  !!(SC.mode === 'app' && SC.desk && SC.desk.fs && (sbOn() || (st.share && st.share.dir)));
const devKey = () => {
  if (!st.share.key) st.share.key = uid().slice(0, 4);
  return st.share.key;
};
/* ---------- online sharing through Supabase: one table of readings that everyone in the group adds to and reads.
   The page itself may not contact other sites, so the PowerShell helper makes the web requests. ---------- */
const sbOn = () => !!(st.online && st.online.url && st.online.key);
const sbBase = () =>
  String(st.online.url)
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/rest\/v1$/, '');
const SB_SQL = `-- PoE2 Flip Desk: the shared readings table. Paste into Supabase → SQL Editor and press Run (once).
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
function sbErr(code, txt) {
  let j = null;
  try {
    j = JSON.parse(txt);
  } catch (e) {}
  const m = String((j && (j.message || j.msg || j.error || j.hint)) || txt || '').slice(0, 180);
  if (/PGRST205|42P01|does not exist|Could not find the table/i.test(m) || code === 404)
    return 'the readings table is missing — run the setup SQL (step 2)';
  if (/42501|row-level security|permission denied/i.test(m))
    return 'Supabase refused to save — run the whole setup SQL again (step 2)';
  if (code === 401 || code === 403) return 'the key was refused — copy the Publishable key again';
  if (code === 0) return 'no answer from Supabase — check the Project URL';
  if (code === 503 || code === 540 || code === 521 || code === 522)
    return 'the project is paused or starting — open it on supabase.com and press Restore';
  return 'Supabase answered ' + code + (m ? ': ' + m : '');
}
function sbKeyBad(k) {
  if (/^sb_secret_/i.test(k))
    return 'That is the SECRET key — it must never leave Supabase. Copy the Publishable key (sb_publishable_…) instead.';
  if (/^eyJ/.test(k)) {
    try {
      let b = k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      b += '==='.slice((b.length + 3) % 4);
      const p = JSON.parse(atob(b));
      if (p.role && p.role !== 'anon')
        return 'That is the service_role key — never share it. Copy the Publishable key instead.';
    } catch (e) {
      return 'That key does not look right — copy the Publishable key again.';
    }
    return '';
  }
  return /^sb_publishable_[\w-]+$/i.test(k)
    ? ''
    : 'That does not look like a Supabase Publishable key (it starts with sb_publishable_).';
}
let sbSeq = 0;
async function sbReq(method, path, body) {
  if (!SC.w) throw new Error('the helper is still starting');
  const key = String(st.online.key).trim();
  const h = { apikey: key, Accept: 'application/json' };
  if (/^eyJ/.test(key)) h.Authorization = 'Bearer ' + key;
  if (body != null) {
    h['Content-Type'] = 'application/json';
    h.Prefer = 'return=minimal';
  }
  const f = SC.dir + '\\sb-' + (sbSeq++ % 6) + '.json';
  const r = await wcmd(
    {
      op: 'http',
      method,
      url: sbBase() + '/rest/v1/' + path,
      headers: h,
      body: body == null ? '' : JSON.stringify(body),
      file: f
    },
    40000
  );
  let txt = '';
  try {
    txt = (await SC.desk.fs.readFile(f, 'utf8')).replace(/^\uFEFF/, '');
  } catch (e) {}
  if (!(r.code >= 200 && r.code < 300)) throw new Error(sbErr(+r.code || 0, txt));
  return txt.trim() ? JSON.parse(txt) : null;
}
async function sbInsert(recs) {
  const me = st.share.me || 'player';
  for (let i = 0; i < recs.length; i += 200)
    await sbReq(
      'POST',
      'readings',
      recs.slice(i, i + 200).map(r => ({
        league: String(r.lg || '').slice(0, 60),
        player: String(r.by || me).slice(0, 40) || 'player',
        rec: Object.assign({}, r, { dev: devKey() })
      }))
    );
}
async function sbPoll() {
  const sh = st.share,
    o = st.online;
  sh.who = sh.who || {};
  if (!sh.me) {
    try {
      sh.me = String((await SC.desk.os.username()) || '').slice(0, 40);
    } catch (e) {}
    if (!sh.me) sh.me = 'player-' + devKey();
  }
  if (o.out && o.out.length) {
    const q = o.out;
    o.out = [];
    try {
      await sbInsert(q);
    } catch (e) {
      o.out = q.concat(o.out || []).slice(-300);
      throw e;
    }
  }
  const since = new Date(st.priceCut > 0 ? st.priceCut : Date.now() - 3 * 864e5).toISOString(),
    recs = [];
  let more = true,
    guard = 0;
  while (more && guard++ < 6) {
    let q = `readings?select=id,player,rec&id=gt.${+o.last || 0}&created_at=gt.${encodeURIComponent(since)}&order=id.asc&limit=1000`;
    const rows = (await sbReq('GET', q)) || [];
    for (const r of rows) {
      o.last = Math.max(+o.last || 0, +r.id || 0);
      const rec = r.rec;
      if (!rec || typeof rec !== 'object' || rec.dev === devKey()) continue;
      rec.by = String(rec.by || r.player || 'a friend').slice(0, 40);
      recs.push(rec);
      sh.who[rec.by] = Math.max(sh.who[rec.by] || 0, +rec.t || 0);
    }
    more = rows.length === 1000;
  }
  recs.sort((a, b) => (a.t || 0) - (b.t || 0));
  let n = 0;
  for (const r of recs) if (shareApply(r)) n++;
  return n;
}
const sbInvite = () => 'PFD1:' + btoa(JSON.stringify({ u: sbBase(), k: String(st.online.key).trim() }));
function sbParseInv(t) {
  const m = String(t || '')
    .trim()
    .match(/^PFD1:([A-Za-z0-9+/=]+)$/);
  if (!m) return null;
  try {
    const o = JSON.parse(atob(m[1]));
    return o && o.u && o.k ? o : null;
  } catch (e) {
    return null;
  }
}
async function copyText(t, msg) {
  try {
    await navigator.clipboard.writeText(t);
    toast(msg);
  } catch (e) {
    toast('Copy did not work — select the text and press Ctrl+C');
  }
}
async function sbConnect() {
  const out = $('#shMsg');
  const say = (t, bad) => {
    if (out) {
      out.textContent = t;
      out.style.color = bad ? 'var(--neg)' : '';
    }
  };
  if (SC.mode !== 'app') {
    say('Sharing works in the desktop app.', true);
    return;
  }
  const inv = (($('#sbInv') || {}).value || '').trim();
  let url = (($('#sbUrl') || {}).value || '').trim().replace(/\/+$/, ''),
    key = (($('#sbKey') || {}).value || '').trim();
  const me = (($('#shMe') || {}).value || '').trim();
  if (inv) {
    const v = sbParseInv(inv);
    if (!v) {
      say('That invite code is not complete — copy it again.', true);
      return;
    }
    url = v.u;
    key = v.k;
  }
  if (!/^https:\/\/[^\s/]+\.[^\s/]+$/.test(url)) {
    say('Paste the Project URL — it starts with https:// and ends in .supabase.co', true);
    return;
  }
  if (!key) {
    say('Paste the Publishable key.', true);
    return;
  }
  const bad = sbKeyBad(key);
  if (bad) {
    say(bad, true);
    return;
  }
  if (!me) {
    say('Type the name your friends will see.', true);
    return;
  }
  if (!SC.w) {
    say('The helper is still starting — try again in a few seconds.', true);
    return;
  }
  const prev = st.online || {};
  const same = prev.url === url && prev.key === key;
  st.online = { url, key, last: same ? prev.last || 0 : 0, out: same ? prev.out || [] : [] };
  st.share.me = me.slice(0, 40);
  say('Connecting…');
  try {
    await sbReq('GET', 'readings?select=id&limit=1');
  } catch (e) {
    st.online = prev;
    say('Could not connect: ' + e.message, true);
    return;
  }
  st.shareVia = 'online';
  persist();
  if (!same) {
    const day = Date.now() - 864e5;
    const recs = Object.entries(st.book || {})
      .filter(([k, b]) => b && b.t > day && !b.by)
      .map(([k, b]) => {
        const [wa, ha] = k.split('>');
        return shareRec(b, wa, ha, b.t);
      })
      .filter(r => item(r.want.id) && item(r.have.id));
    await shareWrite(recs);
  }
  await sharePoll();
  liveSettings();
  const o2 = $('#shMsg');
  if (o2) {
    o2.textContent =
      SC.shareErr || 'Connected. Your readings go online and your friends’ come in every minute.';
    o2.style.color = SC.shareErr ? 'var(--neg)' : '';
  }
}
async function sbFriendFile() {
  if (!(SC.desk && SC.desk.fs && SC.dir && sbOn())) return;
  const f = SC.dir + '\\PoE2 Flip Desk - for friends.html';
  try {
    await SC.desk.fs.writeFile(
      f,
      buildDoc({ friend: { u: sbBase(), k: String(st.online.key).trim(), from: st.share.me || '' } }),
      'utf8'
    );
    try {
      await SC.desk.shell.showItemInFolder(f);
    } catch (e) {}
    toast('Saved “PoE2 Flip Desk - for friends.html” in your PoE2 Flip Desk folder');
  } catch (e) {
    toast('Could not save the file: ' + e.message);
  }
}
function shareUI() {
  const via = st.shareVia || (st.share.dir && !sbOn() ? 'folder' : 'online'),
    o = st.online || {},
    on = sbOn();
  let h = `<h3 style="margin-top:16px">Share readings with friends</h3><p class="small mute" style="margin:4px 0 8px">Every reading you save goes to your group and theirs come back to you — the newest reading of each market wins. Your settings and everything else stay on this PC.</p>`;
  if (SC.mode !== 'app') return h + '<p class="small dim">Sharing works in the desktop app.</p>';
  h += `<span class="seg">${[
    ['online', 'Online (Supabase)'],
    ['folder', 'Shared folder']
  ]
    .map(([k, l]) => `<button data-act="shareVia" data-v="${k}" aria-pressed="${via === k}">${l}</button>`)
    .join('')}</span>`;
  if (via === 'folder')
    return (
      h +
      `<div class="form" style="margin-top:8px"><label>Shared folder<input id="shDir" value="${esc(st.share.dir)}" placeholder="No folder chosen yet" readonly></label><button class="btn sm" data-act="sharePick" style="align-self:end">Choose folder…</button><label>Your name<input id="shMe" value="${esc(st.share.me || '')}" placeholder="the name friends see" maxlength="40"></label></div>
 <div class="bar"><button class="btn sm${st.share.dir ? '' : ' pri'}" data-act="shareConnect">${st.share.dir ? 'Update' : 'Connect'}</button>${st.share.dir ? '<button class="btn sm" data-act="sharePoll">Check now</button><button class="btn sm ghost" data-act="shareOff">Stop sharing</button>' : ''}<span class="small" id="shMsg">${st.share.dir && !on ? esc(SC.shareErr || shareInfo() + (st.share.t ? ' · checked ' + ago(st.share.t) : '')) : ''}</span></div><p class="small dim">A folder you share through OneDrive, Dropbox or Google Drive.</p>`
    );
  h += `<div class="form" style="margin-top:8px"><label>Invite code <span class="small dim">(from the friend who set it up — fills in the two boxes below)</span><input id="sbInv" placeholder="PFD1:…" spellcheck="false" autocomplete="off"></label></div>
 <div class="form"><label>Project URL<input id="sbUrl" value="${esc(o.url || '')}" placeholder="https://abcd1234.supabase.co" spellcheck="false" autocomplete="off"></label><label>Publishable key<input id="sbKey" value="${esc(o.key || '')}" placeholder="sb_publishable_…" spellcheck="false" autocomplete="off"></label><label>Your name<input id="shMe" value="${esc(st.share.me || '')}" placeholder="the name friends see" maxlength="40"></label></div>
 <div class="bar"><button class="btn sm${on ? '' : ' pri'}" data-act="sbConnect">${on ? 'Update' : 'Connect'}</button>${on ? '<button class="btn sm" data-act="sharePoll">Check now</button><button class="btn sm ghost" data-act="sbOff">Stop sharing</button>' : ''}<span class="small" id="shMsg"${SC.shareErr && on ? ' style="color:var(--neg)"' : ''}>${on ? esc(SC.shareErr || shareInfo() + (st.share.t ? ' · checked ' + ago(st.share.t) : '')) : ''}</span></div>`;
  if (on)
    h += `<div class="pe" style="margin-top:10px"><span class="pl">Invite friends</span><button class="btn sm" data-act="sbCopyInv">Copy invite code</button>${NATIVE ? '' : '<button class="btn sm" data-act="sbFriendFile">Make the app file for friends</button>'}</div><p class="small dim" style="margin:4px 0 0">${NATIVE ? 'Send friends the installer (PoE2 Flip Desk Setup.exe). An installer made for your group joins it by itself; otherwise they paste this invite code above.' : 'The file already holds the invite, so friends who install it are connected straight away. Friends who already have the app paste the invite code above instead.'}</p>`;
  h += `<details class="adv" style="margin-top:10px"${on ? '' : ' open'}><summary>Set up Supabase — once, about 5 minutes</summary><ol class="small" style="max-width:90ch;padding-left:20px;margin:8px 0">
  <li>Go to <a href="https://supabase.com/dashboard" target="_blank" rel="noopener">supabase.com/dashboard</a>, sign in and press <b>New project</b>: any name, a database password (you won't need it again), the region nearest you, the Free plan. Wait until it says it's ready.</li>
  <li>Open <b>SQL Editor</b> in the left bar, paste the setup below and press <b>Run</b>. It should say “Success. No rows returned”.</li>
  <li>Press <b>Connect</b> at the top of the project (or open <b>Project Settings → Data API</b>) and copy the <b>Project URL</b> — https://….supabase.co.</li>
  <li>Open <b>Project Settings → API Keys</b> and copy the <b>Publishable key</b> (sb_publishable_…). Never the secret key.</li>
  <li>Paste both above, type your name and press <b>Connect</b>. Then make the app file for your friends.</li></ol>
  <div class="bar"><button class="btn sm" data-act="sbCopySql">Copy the setup SQL</button></div><pre class="sql">${esc(SB_SQL)}</pre>
  <p class="small dim" style="margin:6px 0 0">Anyone with the invite code can add and read readings, so give it only to friends. On the free plan Supabase pauses a project after a week nobody used it — open it on supabase.com and press Restore.</p></details>`;
  return h;
}
const shareDirR = () => st.share.dir.replace(/[\\/]+$/, '') + '\\readings';
function shareRec(P, wa, ha, t) {
  const W = item(wa),
    H = item(ha);
  return {
    v: 1,
    id: uid(),
    t,
    by: st.share.me || '',
    lg: (st.refMeta || {}).league || '',
    want: { id: wa, name: W ? W.name : wa },
    have: { id: ha, name: H ? H.name : ha },
    A: (P.A || []).slice(0, 8),
    C: (P.C || []).slice(0, 8),
    mr: P.mr || null
  };
}
async function shareWrite(recs) {
  if (!shareOn() || !recs.length) return;
  if (sbOn()) {
    try {
      await sbInsert(recs);
      SC.shareErr = '';
    } catch (e) {
      const o = st.online;
      o.out = (o.out || []).concat(recs).slice(-300);
      SC.shareErr = 'Online sharing: ' + e.message + ' — will retry';
      persist();
    }
    renderLiveBar();
    return;
  }
  try {
    await SC.desk.fs.mkdir(shareDirR(), { recursive: true });
    await SC.desk.fs.appendFile(
      shareDirR() + '\\' + shareFile(),
      recs.map(r => JSON.stringify(r)).join('\n') + '\n'
    );
    SC.shareErr = '';
  } catch (e) {
    SC.shareErr = 'Could not write to the shared folder: ' + e.message;
  }
  renderLiveBar();
}
function shareApply(r) {
  if (!r || typeof r !== 'object' || !r.want || !r.have || !(typeof r.t === 'number' && r.t > 0))
    return false;
  if (st.priceCut && r.t < st.priceCut) return false;
  const myLg = (st.refMeta || {}).league;
  if (r.lg && myLg && r.lg !== myLg) return false;
  if (!(st.priceCut > 0) && Date.now() - r.t > 3 * 864e5) return false;
  const ensure = x => {
    if (!x || typeof x !== 'object') return null;
    const name = cleanName(x.name);
    const id = String(x.id || slug(name));
    if (!idOk(id)) return null;
    if (!item(id)) {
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
  const ok = a =>
    Array.isArray(a)
      ? a
          .filter(x => Array.isArray(x) && x.length >= 2)
          .map(x => [+x[0], +x[1], +x[2] || 0])
          .filter(x => x[0] > 0 && x[1] > 0)
          .slice(0, 8)
      : [];
  applyScan(
    {
      A: ok(r.A),
      C: ok(r.C),
      mr: Array.isArray(r.mr) && r.mr[0] > 0 && r.mr[1] > 0 ? [+r.mr[0], +r.mr[1]] : null
    },
    wa,
    ha,
    { t: +r.t, by: cleanName(r.by, 40) || 'a friend', remote: true }
  );
  return true;
}
async function sharePoll() {
  if (!shareOn() || SC.shareBusy) return;
  if (sbOn()) {
    if (!SC.w) return;
    SC.shareBusy = true;
    try {
      const n = await sbPoll();
      st.share.t = Date.now();
      SC.shareErr = '';
      persist();
      if (n) {
        SC.msg = { t: Date.now(), text: `${n} reading${n > 1 ? 's' : ''} from your friends.` };
        renderRates();
        renderView();
      }
    } catch (e) {
      SC.shareErr = 'Online sharing: ' + e.message;
    } finally {
      SC.shareBusy = false;
      renderLiveBar();
    }
    return;
  }
  SC.shareBusy = true;
  const sh = st.share;
  sh.seen = sh.seen || {};
  sh.who = sh.who || {};
  let n = 0;
  try {
    const dir = shareDirR();
    if (!(await SC.desk.fs.exists(dir))) await SC.desk.fs.mkdir(dir, { recursive: true });
    const mine = shareFile();
    const recs = [];
    for (const e of await SC.desk.fs.readdir(dir)) {
      if (!e.isFile || !/\.jsonl$/i.test(e.name) || e.name === mine) continue;
      const f = dir + '\\' + e.name;
      let stt;
      try {
        stt = await SC.desk.fs.stat(f);
      } catch (x) {
        continue;
      }
      const was = sh.seen[e.name] || { m: 0, s: 0, n: 0 };
      if (stt.mtimeMs === was.m && stt.size === was.s) continue;
      let txt = '';
      try {
        txt = await SC.desk.fs.readFile(f, 'utf8');
      } catch (x) {
        continue;
      }
      const lines = txt.split('\n').filter(l => l.trim());
      const from = stt.size < was.s ? 0 : was.n;
      for (const l of lines.slice(from)) {
        try {
          const r = JSON.parse(l);
          recs.push(r);
          if (r.by) sh.who[r.by] = Math.max(sh.who[r.by] || 0, r.t || 0);
        } catch (x) {}
      }
      sh.seen[e.name] = { m: stt.mtimeMs, s: stt.size, n: lines.length };
    }
    recs.sort((a, b) => (a.t || 0) - (b.t || 0));
    for (const r of recs) if (shareApply(r)) n++;
    sh.t = Date.now();
    SC.shareErr = '';
    persist();
    if (n) {
      SC.msg = { t: Date.now(), text: `${n} reading${n > 1 ? 's' : ''} from your friends.` };
      renderRates();
      renderView();
    }
  } catch (e) {
    SC.shareErr = 'Shared folder: ' + e.message;
  } finally {
    SC.shareBusy = false;
    renderLiveBar();
  }
}
async function shareConnect() {
  const dir = ($('#shDir') || {}).value || '',
    me = ($('#shMe') || {}).value || '';
  const out = $('#shMsg');
  const say = (t, bad) => {
    if (out) {
      out.textContent = t;
      out.style.color = bad ? 'var(--neg)' : '';
    }
  };
  if (SC.mode !== 'app') {
    say('Sharing works in the desktop app.', true);
    return;
  }
  const d = dir.trim();
  if (!d) {
    say('Press “Choose folder…” and pick the shared folder first.', true);
    return;
  }
  if (!me.trim()) {
    say('Type the name your friends will see.', true);
    return;
  }
  try {
    if (!(await SC.desk.fs.exists(d))) {
      say(
        'That folder does not exist on this computer. Check the path (it must be the synced copy on your disk).',
        true
      );
      return;
    }
    const first = st.share.dir !== d;
    Object.assign(st.share, { dir: d, me: me.trim().slice(0, 40) });
    if (first) st.share.seen = {};
    persist();
    await SC.desk.fs.mkdir(shareDirR(), { recursive: true });
    if (first) {
      const day = Date.now() - 864e5;
      const recs = Object.entries(st.book || {})
        .filter(([k, b]) => b && b.t > day && !b.by)
        .map(([k, b]) => {
          const [wa, ha] = k.split('>');
          return shareRec(b, wa, ha, b.t);
        })
        .filter(r => item(r.want.id) && item(r.have.id));
      await shareWrite(recs);
    }
    await sharePoll();
    say(`Connected. Your readings go to ${shareFile()}; your friends' readings are checked every minute.`);
    liveSettings();
  } catch (e) {
    say(
      /folder you chose/.test(e.message)
        ? 'Press “Choose folder…” and pick the shared folder again.'
        : 'Could not use that folder: ' + e.message,
      true
    );
  }
}
/* The shared folder is picked in Windows' own folder picker; the app can only use a folder picked there. */
async function sharePick() {
  if (!(SC.desk && SC.desk.folders)) return;
  try {
    const d = await SC.desk.folders.pickShared();
    const i = $('#shDir');
    if (d && i) i.value = d;
  } catch (e) {
    toast(e.message);
  }
}
function shareInfo() {
  const sh = st.share || {};
  if (!sh.dir && !sbOn()) return '';
  const who = Object.entries(sh.who || {})
    .filter(([n]) => n && n !== sh.me)
    .sort((a, b) => b[1] - a[1]);
  return who.length
    ? 'shared with ' +
        who
          .slice(0, 3)
          .map(([n, t]) => n + ' ' + ago(t))
          .join(', ') +
        (who.length > 3 ? ' +' + (who.length - 3) : '')
    : 'sharing on';
}

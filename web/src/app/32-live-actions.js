/* ---------- Live actions (merged into the click map) ---------- */
const LIVE_ACTS = (a, id) => ({
  liveInstall: () => {
    SC.desk &&
      SC.desk.install
        .request()
        .then(r => {
          if (r === 'installed') toast('Installing — open “PoE2 Flip Desk” from your apps');
        })
        .catch(e => toast('Install failed: ' + e.message));
  },
  scanStart: () => {
    closeModal();
    scannerStart(true);
  },
  scanRestart: () => {
    SC.restarts = 0;
    SC.err = '';
    startWorker();
    renderLiveBar();
  },
  scanDelay: () => {
    closeModal();
    toast('Switch to the game — reading in 3 seconds');
    setTimeout(() => scanNow(), 3000);
  },
  ninjaNow: () => ninjaUpdate(true),
  propOk: () => confirmPending(id),
  nsOpen: () => {
    const [pid, k] = a.dataset.k.split('|');
    const p = SC.pending.find(x => x.pid === pid);
    if (!p) return;
    p.ns = p.ns || {};
    p.ns[k] = true;
    p.ns[k + 'q'] = '';
    if (p[k].nw) p[k] = { id: null, name: '', read: p[k].read || '', s: 0 };
    renderLiveProps();
    const el = $(`[data-nsq="${pid}|${k}"]`);
    if (el) el.focus();
  },
  nsClose: () => {
    const [pid, k] = a.dataset.k.split('|');
    const p = SC.pending.find(x => x.pid === pid);
    if (!p) return;
    p.ns[k] = false;
    renderLiveProps();
  },
  nsPick: () => {
    const [pid, k] = a.dataset.k.split('|');
    const p = SC.pending.find(x => x.pid === pid);
    const it = item(id);
    if (!p || !it) return;
    p[k] = { id: it.id, name: it.name, read: p[k].read || '', s: 1 };
    p.ns[k] = false;
    p.ns[k + 'q'] = null;
    renderLiveProps();
  },
  nsNew: () => {
    const [pid, k] = a.dataset.k.split('|');
    const p = SC.pending.find(x => x.pid === pid);
    if (!p) return;
    const q = String(p.ns[k + 'q'] != null ? p.ns[k + 'q'] : p[k].read || '').trim();
    if (!q) return;
    p[k] = { id: null, name: q, read: p[k].read || q, s: 0, nw: true };
    p.ns[k] = false;
    renderLiveProps();
  },
  propDrop: () => {
    SC.pending = SC.pending.filter(x => x.pid !== id);
    renderLiveProps();
  },
  goFlip: () => {
    st.open['f' + id] = true;
    const it = item(id);
    if (it && !it.watch) it.watch = true;
    persist();
    location.hash = '#live';
  },
  liveSettings: () => liveSettings(),
  refUseN: () => {
    const p = pool();
    if (p) {
      p.batch = String(a.dataset.v);
      persist();
      renderRef();
    }
  },
  shareConnect: () => shareConnect(),
  sharePick: () => sharePick(),
  sharePoll: () => {
    sharePoll().then(() => {
      if (!$('#modal').hidden) liveSettings();
    });
  },
  shareVia: () => {
    st.shareVia = a.dataset.v;
    persist();
    liveSettings();
  },
  sbConnect: () => sbConnect(),
  sbOff: () => {
    st.online = { off: 1 };
    SC.shareErr = '';
    persist();
    liveSettings();
    renderLiveBar();
    toast('Online sharing stopped');
  },
  sbCopyInv: () => {
    if (sbOn()) copyText(sbInvite(), 'Invite code copied — send it to your friends');
  },
  sbCopySql: () => copyText(SB_SQL, 'Setup SQL copied — paste it in Supabase → SQL Editor'),
  sbFriendFile: () => sbFriendFile(),
  shareOff: () => {
    st.share.dir = '';
    if (SC.desk && SC.desk.folders) SC.desk.folders.forgetShared().catch(() => {});
    st.share.seen = {};
    persist();
    liveSettings();
    renderLiveBar();
    toast('Sharing stopped');
  },
  liveTab: () => {
    st.liveTab = a.dataset.v;
    persist();
    renderLive();
  },
  liveSort: () => {
    st.liveSort = a.dataset.v;
    persist();
    renderLiveBoards();
  },
  trH: () => {
    st.trH = +a.dataset.v;
    persist();
    renderTrends();
  },
  trU: () => {
    st.trU = a.dataset.v;
    persist();
    TR.cache = null;
    renderTrends();
  },
  skin: () => {
    st.skin = a.dataset.v;
    persist();
    applySkin(true);
  },
  music: () => {
    st.music = st.music === false;
    persist();
    applySkin(false);
  },

  trK: () => {
    st.trK = a.dataset.v;
    TR.shown = 40;
    persist();
    renderTrends();
    trMaybe();
  },
  trLoad: () => trUpdate(st.trK || 'c', true),
  trOpen: () => {
    TR.open[id] = !TR.open[id];
    renderTrends();
  },
  trMore: () => {
    TR.shown += 40;
    renderTrends();
  },
  trAll: () => {
    TR.shown = 1e5;
    renderTrends();
  },
  trOne: () => trAnalyseOne(id),
  lkK: () => {
    st.lkK = a.dataset.v;
    st.lkShown = 60;
    persist();
    renderLinks();
  },
  lkT: () => {
    st.lkT = a.dataset.v;
    st.lkShown = 60;
    persist();
    renderLinks();
  },
  lkR: () => {
    st.lkR = +a.dataset.v;
    persist();
    renderLinks();
  },
  lkN: () => {
    st.lkN = a.dataset.v;
    persist();
    renderLinks();
  },
  lkMore: () => {
    st.lkShown = (st.lkShown || 60) + 60;
    renderLinks();
  },
  mmOpen: () => {
    const [x, q] = id.split('|');
    st.open['M' + x + q] = !st.open['M' + x + q];
    renderMM();
  },
  ggNow: () => {
    GG.wanted = true;
    ggUpdate(true);
    if (!$('#modal').hidden) toast('Loading GGG trade data — the first time takes a few minutes');
  },
  updInstall: () => {
    const u = updApi();
    if (u)
      u.install().then(ok => {
        if (!ok) toast('The update is not ready yet');
      });
  },
  updCheck: () => {
    const u = updApi();
    if (!u) return;
    UPDS.manual = true;
    u.check().catch(e => toast(e.message));
  },
  updAuto: () => {
    st.autoUpdate = !(st.autoUpdate !== false);
    persist();
    if (st.autoUpdate) {
      const u = updApi();
      if (u) u.check().catch(() => {});
    }
    updRender();
  },
  gemUseN: () => {
    const pr = gp();
    if (pr) {
      pr.batch = String(a.dataset.v);
      persist();
      renderGems();
    }
  },
  mmSteps: () => {
    st.mmSteps = +a.dataset.v;
    persist();
    renderMM();
  },
  mmSz: () => {
    const d = +a.dataset.v;
    st.mmN = st.mmN || {};
    if (!d) {
      delete st.mmN[id];
      persist();
      renderMM();
      return;
    }
    const r = mmRows().find(x => x.key === id);
    if (!r || !r.lad || !r.lad.length) return;
    const i = Math.max(0, Math.min(r.lad.length - 1, (r.li < 0 ? 0 : r.li) + d));
    st.mmN[id] = r.lad[i].n;
    persist();
    renderMM();
  },
  lOpen: () => {
    st.open['L' + id] = !st.open['L' + id];
    renderLiveBoards();
  },
  editLive: () => {
    st.open['L' + id] = true;
    location.hash = '#live';
  },
  logOpen: () => logOpen(id),
  zonesOpen: () => zonesOpen(a.dataset.f),
  zonesReset: () => {
    st.scan.zones = null;
    persist();
    liveSettings();
    toast('Reading areas reset — the next reading learns them again');
  },
  zReset: () => {
    if (ZC) {
      ZC.area = null;
      ZC.r = {};
      ZC.step = 0;
      zDraw();
    }
  },
  zSave: () => {
    if (!ZC || !ZC.r.mid) return;
    const W = ZC.img.width,
      H = ZC.img.height,
      f = r => [r.x / W, r.y / H, r.w / W, r.h / H];
    st.scan.zones = { want: f(ZC.r.want), have: f(ZC.r.have), mid: f(ZC.r.mid), src: 'mark', w: W, h: H };
    persist();
    closeModal();
    toast('Saved — only these areas are read from now on');
  },
  capsOpen: () => {
    SC.desk.shell.openPath(SC.dir + '\\captures').catch(e => toast(e.message));
  },
  wipe: () => {
    if (a.dataset.sure !== '1') {
      a.dataset.sure = '1';
      a.textContent = 'Click again — this clears every price and reading';
      return;
    }
    blankReset();
    st.priceCut = Date.now();
    if (st.online) {
      st.online.last = 0;
      st.online.out = [];
    }
    liveInit();
    SC.pending = [];
    SC.msg = null;
    persist();
    closeModal();
    renderAll();
    toast('Cleared');
  }
});

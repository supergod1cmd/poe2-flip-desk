/* ---------- events ---------- */
function setBind(b, v) {
  const k = b.split('|');
  if (k[0] === 'x') {
    const it = item(k[1]);
    if (it) {
      it.r[k[2]][k[3]][+k[4]] = v;
      it.example = false;
      if (+k[4] < 2) {
        (it.ts = it.ts || {})[k[2] + k[3]] = String(v).trim() ? Date.now() : 0;
        (it.src = it.src || {})[k[2] + k[3]] = 'typed';
      }
    }
  } else if (k[0] === 'g') {
    const it = item(k[1]);
    if (it) it.g = v;
  } else if (k[0] === 'r') {
    st.rates[k[1]] = v;
    (st.rates.ts = st.rates.ts || {})[k[1]] = Date.now();
    (st.rates.src = st.rates.src || {})[k[1]] = 'typed';
  } else if (k[0] === 'sc') {
    st.scan[k[1]] = k[1] === 'burst' ? v === '1' : v;
    if (k[1] === 'hotkey') registerHotkey();
  } else if (k[0] === 'nj') {
    st.ninja[k[1]] = k[1] === 'use' ? v === '1' : v;
    if (k[1] === 'league') st.refMeta.t = 0;
  } else if (k[0] === 's') st[k[1]] = v;
  else if (k[0] === 'pool') {
    const p = pool();
    p[k[1]] = v;
  } else if (k[0] === 'gm') {
    const g = gp();
    if (g) {
      g[k[1]] = k[1] === 'startLow' || k[1] === 'omen' ? v === true || v === '1' : v;
      if (k[1] !== 'name' && k[1] !== 'batch') g.example = false;
      if (k[1] === 'name') {
        const ch = $(`#gemChips [data-id="${CSS.escape(g.id)}"]`);
        if (ch) ch.textContent = v || 'Gem';
      }
    }
  } else if (k[0] === 'gv') {
    const g = gp();
    if (g) {
      g.vals[k[1]] = v;
      g.example = false;
    }
  } else if (k[0] === 'gs') {
    const g = gp();
    if (g) g.sell[k[1]] = !!v;
  }
  persist();
}
root.addEventListener('input', e => {
  const b = e.target.dataset && e.target.dataset.b;
  if (!b || e.target.tagName === 'SELECT' || e.target.type === 'checkbox') return;
  setBind(b, e.target.value);
  // mirror same binding in other inputs
  $$(`[data-b="${CSS.escape(b)}"]`).forEach(x => {
    if (x !== e.target) x.value = e.target.value;
  });
  calcView();
});
root.addEventListener('input', e => {
  const nk = e.target.dataset && e.target.dataset.nsq;
  if (nk) {
    const [pid, k] = nk.split('|');
    const p = SC.pending.find(x => x.pid === pid);
    if (!p) return;
    p.ns = p.ns || {};
    p.ns[k + 'q'] = e.target.value;
    const l = $(`[data-nsl="${nk}"]`);
    if (l) l.innerHTML = nsList(p, k, e.target.value);
    return;
  }
  if (e.target.id === 'dataQ') {
    st.dataQ = e.target.value;
    renderData();
    return;
  }
  if (e.target.id === 'trQ') {
    TR.q = e.target.value;
    TR.shown = 40;
    renderTrends();
    return;
  }
  if (e.target.id === 'lkQ') {
    TR.lq = e.target.value;
    TR.lqFocus = true;
    clearTimeout(TR.lqT);
    TR.lqT = setTimeout(renderLinks, 250);
    return;
  }
});
root.addEventListener('keydown', e => {
  const nk = e.target.dataset && e.target.dataset.nsq;
  if (!nk) return;
  if (e.key === 'Enter') {
    e.preventDefault();
    const b = $(`[data-nsl="${nk}"] .nsr`);
    if (b) b.click();
  } else if (e.key === 'Escape') {
    const [pid, k] = nk.split('|');
    const p = SC.pending.find(x => x.pid === pid);
    if (p && p[k].id) {
      p.ns[k] = false;
      renderLiveProps();
    }
  }
});
root.addEventListener('input', e => {
  const pe = e.target.dataset && e.target.dataset.pe;
  if (!pe) return;
  const [pid, k, i, j] = pe.split('|');
  const p = SC.pending.find(x => x.pid === pid);
  if (!p) return;
  let arr;
  if (k === 'mr') arr = p.mr = p.mr && p.mr.length ? p.mr : [NaN, NaN];
  else {
    p[k] = p[k] || [];
    arr = p[k][+i] = p[k][+i] || [NaN, NaN, 0];
  }
  arr[+j] = num(e.target.value);
  const el = $(`[data-prev="${pid}"]`);
  if (el) el.textContent = propPrev(p);
});
root.addEventListener('focusout', e => {
  const f = e.target.closest && e.target.closest('#liveFlips');
  if (f && !(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('#liveFlips')))
    setTimeout(() => {
      if (!inLive()) renderLiveBoards();
    }, 0);
});
root.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'flipSort') {
    st.sort = t.value;
    persist();
    renderFlip();
    return;
  }
  if (t.id === 'recSort') {
    st.recSort = t.value;
    persist();
    renderRec();
    return;
  }
  if (t.id === 'trSort') {
    st.trS = t.value;
    TR.shown = 40;
    persist();
    renderTrends();
    return;
  }
  const b = t.dataset && t.dataset.b;
  if (b && t.type === 'checkbox') {
    setBind(b, t.checked);
    calcView();
    return;
  }
  if (b && t.tagName === 'SELECT' && b.startsWith('gm|')) {
    setBind(b, t.value);
    renderGems();
    return;
  }
  if (b && t.tagName === 'SELECT' && /^(sc|nj)\|/.test(b)) {
    setBind(b, t.value);
    renderLiveSetup();
    if (b.startsWith('nj|')) {
      if (st.ninja.use) ninjaUpdate(true);
      else calcView();
    }
    return;
  }
  if (t.dataset && (t.dataset.pw || t.dataset.ph)) {
    const pid = t.dataset.pw || t.dataset.ph,
      k = t.dataset.pw ? 'want' : 'have';
    const p = SC.pending.find(x => x.pid === pid);
    if (p) {
      const v = t.value;
      p[k] = v.startsWith('new:')
        ? { id: null, name: v.slice(4), read: v.slice(4), s: 0 }
        : Object.assign({}, p[k], { id: v || null });
      renderLiveProps();
    }
    return;
  }
  if (b && t.tagName === 'SELECT') {
    setBind(b, t.value);
    if (b.startsWith('pool|')) renderRef();
    else if (b === 's|upFam') renderUpg();
    else calcView();
  }
});
root.addEventListener('click', e => {
  const a = e.target.closest('[data-act]');
  if (!a) return;
  const act = a.dataset.act,
    id = a.dataset.id;
  const A = {
    unit: () => {
      st.unit = a.dataset.u;
      persist();
      renderAll();
    },
    link: () => {
      st.rates.linked = !st.rates.linked;
      persist();
      renderRates();
      calcView();
    },
    spread: () => {
      st.spread = !st.spread;
      persist();
      renderView();
    },
    onlyPos: () => {
      st.onlyPos = !st.onlyPos;
      persist();
      renderLiveBoards();
    },
    openFlip: () => {
      st.open['f' + id] = !st.open['f' + id];
      renderFlip();
    },
    openRec: () => {
      st.open['r' + id] = !st.open['r' + id];
      renderRec();
    },
    goRec: () => {
      st.open['r' + id] = true;
      persist();
      location.hash = '#recipes';
    },
    unwatch: () => {
      const it = item(id);
      if (it) {
        it.watch = false;
        persist();
        renderFlip();
      }
    },
    addWatch: picker,
    pickW: () => {
      const it = item(id);
      if (it) {
        it.watch = !it.watch;
        persist();
        a.classList.toggle('on', it.watch);
        renderLiveBoards();
      }
    },
    clearEx: () => {
      st.items.forEach(i => {
        if (i.example) {
          i.r = blankR();
          i.example = false;
        }
      });
      st.example = false;
      persist();
      renderView();
    },
    watchT: () => {
      const it = item(id);
      it.watch = !it.watch;
      persist();
      a.setAttribute('aria-pressed', it.watch);
      a.textContent = it.watch ? 'Listed' : 'Add';
    },
    newItem: () => itemEditor(null),
    editItem: () => itemEditor(id),
    close: closeModal,
    setIc: () => {
      editCtx.tmp.icon = a.dataset.k;
      $$('#eIcons button').forEach(b => b.classList.toggle('on', b === a));
      editCtx.prev();
    },
    saveItem: () => {
      const t = editCtx.tmp;
      t.name = $('#eName').value.trim();
      t.group = $('#eGroup').value;
      t.badge = $('#eBadge').value;
      t.g = $('#eGold').value.trim();
      if (!t.name) {
        toast('Give it a name');
        return;
      }
      if (editCtx.id) {
        Object.assign(item(editCtx.id), {
          name: t.name,
          group: t.group,
          badge: t.badge,
          icon: t.icon,
          g: t.g
        });
      } else {
        let nid = slug(t.name) || uid();
        if (item(nid)) nid += '-' + uid().slice(0, 3);
        st.items.push(
          blankItem({
            id: nid,
            name: t.name,
            group: t.group,
            badge: t.badge,
            icon: t.icon,
            g: t.g,
            watch: view() === 'flip'
          })
        );
      }
      persist();
      closeModal();
      renderAll();
    },
    delItem: () => {
      const used =
        st.recipes.some(r => [...r.inputs, ...r.outputs].some(x => x.id === editCtx.id)) ||
        st.pools.some(p => p.members.some(m => m.id === editCtx.id));
      if (used && a.dataset.sure !== '1') {
        a.dataset.sure = '1';
        a.textContent = 'Used in a recipe or pool — click again to delete';
        return;
      }
      st.items = st.items.filter(i => i.id !== editCtx.id);
      persist();
      closeModal();
      renderAll();
    },
    newRecipe: () => recEditor(null),
    editRec: () => recEditor(id),
    addLine: () => {
      readEd();
      editCtx.tmp[a.dataset.k].push({ id: st.items[0].id, q: 1 });
      drawRecEd();
    },
    rmLine: () => {
      readEd();
      editCtx.tmp[a.dataset.k].splice(+a.dataset.i, 1);
      drawRecEd();
    },
    saveRec: () => {
      readEd();
      const t = editCtx.tmp;
      if (!t.name.trim()) t.name = 'Recipe';
      if (!t.inputs.length || !t.outputs.length) {
        toast('Needs at least one input and one output');
        return;
      }
      if (editCtx.id) {
        const i = st.recipes.findIndex(r => r.id === editCtx.id);
        st.recipes[i] = t;
      } else {
        t.id = uid();
        st.recipes.push(t);
        st.open['r' + t.id] = true;
        st.open['q' + t.id] = true;
      }
      persist();
      closeModal();
      renderView();
    },
    delRec: () => {
      st.recipes = st.recipes.filter(r => r.id !== editCtx.id);
      persist();
      closeModal();
      renderView();
    },
    tplAdd: () => {
      const t = tplRecipes(st.recipes);
      st.recipes.push(...t);
      persist();
      toast(
        t.length
          ? `Added ${t.length} template recipe${t.length > 1 ? 's' : ''}`
          : 'All templates are already there'
      );
      renderView();
    },
    showUnp: () => {
      st.showUnp = !st.showUnp;
      persist();
      renderFlip();
    },
    openRF: () => {
      st.open['q' + id] = !st.open['q' + id];
      renderFlip();
    },
    pool: () => {
      st.pool = id;
      persist();
      renderRef();
    },
    newPool: () => poolEditor(true),
    editPool: () => poolEditor(false),
    addMem: () => {
      readEd();
      editCtx.tmp.members.push({ id: st.items[0].id, w: 1 });
      drawPoolEd();
    },
    rmMem: () => {
      readEd();
      editCtx.tmp.members.splice(+a.dataset.i, 1);
      drawPoolEd();
    },
    savePool: () => {
      readEd();
      const t = editCtx.tmp;
      if (t.members.length < 2) {
        toast('A pool needs at least two members');
        return;
      }
      if (editCtx.isNew) {
        st.pools.push(t);
        st.pool = t.id;
      } else {
        const i = st.pools.findIndex(p => p.id === t.id);
        st.pools[i] = t;
      }
      persist();
      closeModal();
      renderRef();
    },
    delPool: () => {
      if (st.pools.length < 2) {
        toast('Keep at least one pool');
        return;
      }
      st.pools = st.pools.filter(p => p.id !== editCtx.tmp.id);
      st.pool = st.pools[0].id;
      persist();
      closeModal();
      renderRef();
    },
    gemPick: () => {
      st.gems.cur = id;
      persist();
      renderGems();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    gemNew: () => {
      const g = gemProject({ name: 'Gem ' + (st.gems.list.length + 1) });
      st.gems.list.push(g);
      st.gems.cur = g.id;
      persist();
      renderGems();
    },
    gemCopy: () => {
      const g = JSON.parse(JSON.stringify(gp()));
      g.id = uid();
      g.name = (g.name || 'Gem') + ' copy';
      g.tally = {};
      g.example = false;
      st.gems.list.push(g);
      st.gems.cur = g.id;
      persist();
      renderGems();
    },
    gemDel: () => {
      if (a.dataset.sure !== '1') {
        a.dataset.sure = '1';
        a.textContent = 'Click again to delete';
        return;
      }
      st.gems.list = st.gems.list.filter(g => g.id !== gp().id);
      if (!st.gems.list.length) st.gems = gemDefaults();
      st.gems.cur = st.gems.list[0].id;
      persist();
      renderGems();
    },
    gtl: () => {
      const g = gp();
      g.tally = g.tally || {};
      const k = a.dataset.k;
      g.tally[k] = Math.max(0, (g.tally[k] || 0) + +a.dataset.d);
      persist();
      calcGems();
    },
    gemUseT: () => {
      gp().useTally = a.dataset.v === '1';
      persist();
      renderGems();
    },
    gemTlReset: () => {
      if (a.dataset.sure !== '1') {
        a.dataset.sure = '1';
        a.textContent = 'Click again to clear';
        return;
      }
      gp().tally = {};
      persist();
      renderGems();
    },
    gemSim: () => gemSim(),
    upMkt: () => {
      st.upMkt = a.dataset.v;
      persist();
      renderUpg();
    },
    useT: () => {
      pool().useTally = a.dataset.v === '1';
      persist();
      renderRef();
    },
    tl: () => {
      const p = pool();
      const t = (st.tally[p.id] = st.tally[p.id] || {});
      t[id] = Math.max(0, (t[id] || 0) + +a.dataset.d);
      persist();
      if (p.useTally) renderRef();
      else {
        calcRef();
        renderRefCtlCount();
      }
    },
    loadBelton: () => {
      const t = (st.tally.rcat = st.tally.rcat || {});
      CATS.forEach(c => {
        t[slug('Refined ' + c[1] + ' Catalyst')] = BELTON[c[1]];
      });
      persist();
      renderRef();
      toast('Loaded 601 results from Belton’s sheet');
    },
    tlReset: () => {
      if (a.dataset.sure !== '1') {
        a.dataset.sure = '1';
        a.textContent = 'Click again to clear';
        return;
      }
      st.tally[pool().id] = {};
      persist();
      renderRef();
    },
    sim: simulate,
    exportD,
    importD,
    copyEx: () => {
      const t = $('#exT');
      navigator.clipboard &&
        navigator.clipboard.writeText(t.value).then(
          () => toast('Copied'),
          () => {
            t.select();
            toast('Select all and copy');
          }
        );
    },
    doImport: () => {
      try {
        const o = migrate(JSON.parse($('#imT').value));
        if (!o || o.v !== 2 || !Array.isArray(o.items)) throw 0;
        st = Object.assign(defaults(), o);
        persist();
        closeModal();
        renderAll();
        toast('Imported');
      } catch (e) {
        $('#imErr').textContent = 'That does not look like an export from this desk.';
      }
    },
    clearPrices: () => {
      if (a.dataset.sure !== '1') {
        a.dataset.sure = '1';
        a.textContent = 'Click again — clears every price, order list, rate and reading';
        return;
      }
      clearPricing();
      toast('Pricing cleared — only readings from now on are used');
    },
    reset: () => {
      if (a.dataset.sure !== '1') {
        a.dataset.sure = '1';
        a.textContent = 'Click again — this wipes everything';
        return;
      }
      st = defaults();
      st.priceCut = Date.now();
      persist();
      renderAll();
    },
    cloudSave,
    ...LIVE_ACTS(a, id)
  };
  if (A[act]) {
    e.preventDefault && a.tagName !== 'A' && e.preventDefault();
    A[act]();
  }
});
function renderRefCtlCount() {
  const p = pool(),
    c = poolCalc(p);
  const b = $('#refCtl [data-act=useT][data-v="1"]');
  if (b) b.textContent = 'My tally (' + c.n + ')';
}
$('#modal').addEventListener('click', e => {
  if (e.target.id === 'modal') closeModal();
});
document.addEventListener('paste', e => {
  if (!editCtx || editCtx.type !== 'item' || $('#modal').hidden || !editCtx.takeFile) return;
  const f = [...((e.clipboardData && e.clipboardData.items) || [])].find(
    i => i.type && i.type.startsWith('image/')
  );
  if (f) {
    e.preventDefault();
    editCtx.takeFile(f.getAsFile());
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('#modal').hidden) closeModal();
});
window.addEventListener('hashchange', () => {
  renderView();
  window.scrollTo(0, 0);
});
root.addEventListener(
  'toggle',
  e => {
    if (e.target && e.target.id === 'setupD') SC.setupOpen = e.target.open;
  },
  true
);
if (st.resetTag !== RESET_TAG) {
  blankReset();
  try {
    localStorage.setItem(LS, JSON.stringify(st));
  } catch (e) {}
}
const BOOT_AT = st.savedAt || 0;
applyInvite();
if (priceEpochCheck()) {
  try {
    persist();
  } catch (e) {}
}
liveInit();
renderAll();
applySkin(false);
(async () => {
  try {
    if (window.claude && typeof window.claude.use === 'function') {
      ART = await window.claude.use('artifact');
      saveUI();
    }
  } catch (e) {}
})();
deskInit();
setInterval(() => {
  if (
    view() === 'live' &&
    $('#modal').hidden &&
    !(
      document.activeElement &&
      document.activeElement.closest &&
      document.activeElement.closest('#liveProps,#liveFlips')
    )
  ) {
    renderLiveBar();
    if (st.liveTab === 'mm') renderMM();
    else renderLiveBoards();
  }
}, 15000);
setInterval(() => {
  ggMaybe();
}, 10 * 60e3);
setInterval(() => {
  sharePoll();
}, 60e3);
window.addEventListener('focus', () => {
  sharePoll();
});
setInterval(() => {
  if (st.ninja && st.ninja.use) ninjaMaybe();
}, 5 * 60e3);
window.__fd = {
  get st() {
    return st;
  },
  // for the tests in desktop/test/
  icon,
  ICONS_HAS_SPRITE: HAS_SPRITE,
  each,
  conv,
  gemConf,
  mmCalc,
  wipePricing,
  priceEpochCheck,
  PRICE_EPOCH,
  gp,
  gemCalc,
  renderGems,
  SC,
  item,
  bestBuy,
  refEx,
  wordsOf,
  anchorsOf,
  readSection,
  readMR,
  findNames,
  tipRect,
  mrRect,
  parseRatioWS,
  learnZones,
  mergeWords,
  TR,
  trAnalyse,
  trUpdate,
  lkCompute,
  MUS,
  SONG,
  applySkin,
  HN,
  sbReq,
  sbPoll,
  sbInvite,
  sbParseInv,
  sbKeyBad,
  buildDoc,
  SB_SQL,
  shareWrite,
  shareRec,
  applyScan,
  sharePoll,
  sbOn,
  liveSettings,
  rfAll,
  rfBest,
  recPG,
  recCalc,
  itemSearch,
  catSync,
  ICONS,
  refConf,
  refGold,
  poolCalc,
  pool,
  shareApply,
  sharePoll,
  shareRec,
  GLYPH,
  glyphRead,
  mergeRows,
  GG,
  mmRows,
  ggParseHour,
  ggStats
};

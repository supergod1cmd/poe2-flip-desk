// The app's live state. The desk (`app.st`) is a plain object the core calculations read directly;
// every change goes through `app.changed()`, which bumps `app.ver` (screens recalculate from it) and
// saves the desk shortly after. Screen-only state (which tab, the open dialog, toasts) is reactive here.
import { Desk, defaults, loadState, type State } from '@pfd/core';
import type { Component } from 'svelte';
import * as api from './api';

export const VIEWS = ['live', 'reforge', 'gems', 'trends', 'links', 'data'] as const;
export type View = (typeof VIEWS)[number];
/** The tabs inside Currency Desk (the 'live' view). */
export const SUBS = ['overview', 'arbitrage', 'flips', 'recipes'] as const;
export type Sub = (typeof SUBS)[number];
// #overview, #arbitrage, #flips and #recipes open Currency Desk on that tab; 1.1.x's #flip and #mm still work.
const ALIAS: Record<string, Sub> = { overview: 'overview', arbitrage: 'arbitrage', mm: 'arbitrage', flips: 'flips', flip: 'flips', recipes: 'recipes' };
const viewOf = (h: string): View => ((VIEWS as readonly string[]).includes(h) ? (h as View) : 'live');

export interface ModalSpec {
  comp: Component<any>;
  props?: Record<string, unknown>;
  wide?: boolean;
  onClose?: () => void;
}

class App {
  /** bumped on every change to the desk: read it to recalculate */
  ver = $state(0);
  /** bumped every 15 s, for "5m ago" and other clocks */
  clock = $state(Date.now());
  view = $state<View>(viewOf(location.hash.slice(1)));
  /** the tab inside Currency Desk: Overview when the app starts */
  sub = $state<Sub>(ALIAS[location.hash.slice(1)] || 'overview');
  info = $state<api.AppInfo | null>(null);
  ready = $state(false);
  toastText = $state('');
  toastOn = $state(false);
  modal = $state<ModalSpec | null>(null);
  /** the save failed (shown in the header until the next good save) */
  saveErr = $state('');

  st: State = defaults();
  desk = new Desk(this.st);
  private saveT: ReturnType<typeof setTimeout> | undefined;
  private toastT: ReturnType<typeof setTimeout> | undefined;

  /** Call after changing the desk: screens recalculate and the desk is saved. */
  changed(save = true) {
    this.ver++;
    if (!save) return;
    this.st.savedAt = Date.now();
    clearTimeout(this.saveT);
    this.saveT = setTimeout(() => this.saveNow(), 300);
  }
  async saveNow() {
    clearTimeout(this.saveT);
    try {
      await api.stateSave(this.st);
      this.saveErr = '';
    } catch (e) {
      this.saveErr = 'Could not save: ' + String(e);
    }
  }
  /** Replaces the whole desk (import, reset). */
  replace(st: State) {
    this.st = st;
    this.desk = new Desk(st);
    this.changed();
  }
  toast(t: string) {
    this.toastText = t;
    this.toastOn = true;
    clearTimeout(this.toastT);
    this.toastT = setTimeout(() => (this.toastOn = false), 2600);
  }
  open(comp: Component<any>, props?: Record<string, unknown>, opt?: { wide?: boolean; onClose?: () => void }) {
    this.modal = { comp, props, wide: opt?.wide, onClose: opt?.onClose };
  }
  close() {
    const cb = this.modal?.onClose;
    this.modal = null;
    cb?.();
  }
  go(v: View) {
    if (location.hash !== '#' + v) location.hash = '#' + v;
    else this.view = v;
  }
  /** Opens Currency Desk on one of its tabs. */
  goSub(s: Sub) {
    this.sub = s;
    if (location.hash !== '#' + s) location.hash = '#' + s;
    else this.view = 'live';
  }

  async boot() {
    window.addEventListener('hashchange', () => {
      const h = location.hash.slice(1);
      this.view = viewOf(h);
      if (ALIAS[h]) this.sub = ALIAS[h];
      window.scrollTo(0, 0);
    });
    setInterval(() => (this.clock = Date.now()), 15000);
    const info = await api.appInfo();
    this.info = info;
    let raw: unknown = null;
    try {
      raw = await api.stateLoad();
    } catch (e) {
      this.toast('Could not read your saved desk: ' + String(e));
    }
    const inv = info.invite ? { u: info.invite.url, k: info.invite.key } : null;
    const { st, changed } = loadState(raw, { invite: inv });
    this.st = st;
    this.desk = new Desk(st);
    this.ready = true;
    this.changed(changed);
    if (st.scan?.hotkey) api.hotkeySet(st.scan.hotkey).catch(() => {});
  }
}

export const app = new App();

// App updates: the desktop side checks the newest release, downloads the installer, checks its signature
// and installs it on "Restart now" (or quietly when you close the app). This keeps what the screens show.
import { listen } from '@tauri-apps/api/event';
import { invoke } from '@tauri-apps/api/core';
import { app } from './app.svelte';

export interface UpdState {
  state: '' | 'checking' | 'current' | 'downloading' | 'ready' | 'installing' | 'error' | 'dev';
  version?: string;
  current?: string;
  progress?: number;
  error?: string;
}
class Updates {
  s = $state<UpdState>({ state: '' });
  private manual = false;
  private started = false;
  private take(s: UpdState) {
    const was = this.s.state;
    this.s = s;
    if (this.manual && s.state !== 'checking' && s.state !== was) {
      this.manual = false;
      if (s.state === 'current') app.toast('You have the newest version (' + (s.current || app.info?.version || '') + ')');
      else if (s.state === 'error') app.toast('Update check: ' + s.error);
    }
  }
  async start() {
    if (this.started) return;
    this.started = true;
    await listen<UpdState>('update', e => this.take(e.payload));
    try {
      this.take(await invoke<UpdState>('update_state'));
    } catch {}
    const auto = () => {
      if (app.st.autoUpdate !== false) this.check();
    };
    setTimeout(auto, 15000);
    setInterval(auto, 6 * 3600e3);
  }
  async check(manual = false) {
    this.manual = manual;
    try {
      this.take(await invoke<UpdState>('update_check'));
    } catch (e) {
      this.take({ state: 'error', error: String(e) });
    }
  }
  async install() {
    await app.saveNow();
    await invoke('update_install');
  }
  setAuto(on: boolean) {
    app.st.autoUpdate = on;
    app.changed();
    if (on) this.check();
  }
}
export const updates = new Updates();

/** Closing the window: save the desk, then let the desktop side close (and install a waiting update). */
export async function closeHandshake() {
  await listen('closing', async () => {
    await app.saveNow();
    await invoke('app_quit');
  });
}

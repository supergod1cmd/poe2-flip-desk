// App updates: state shown in Settings and the bar at the bottom of the window. The work (download, signature
// check, install) is done by the desktop side; wired in M4.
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
  manual = false;
  async check(manual = false) {
    this.manual = manual;
    this.s = { state: 'dev' };
  }
  async install() {}
  setAuto(on: boolean) {
    app.st.autoUpdate = on;
    app.changed();
    if (on) this.check();
  }
}
export const updates = new Updates();

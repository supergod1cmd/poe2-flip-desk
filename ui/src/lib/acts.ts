// Small actions shared by several tabs.
import { app } from './app.svelte';

/** Opens an item's prices on Currency Desk → Flips. */
export function editLive(id: string) {
  app.st.open['L' + id] = true;
  app.changed();
  app.goSub('flips');
}

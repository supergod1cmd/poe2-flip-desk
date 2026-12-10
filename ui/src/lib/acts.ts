// Small actions shared by several tabs.
import { app } from './app.svelte';

/** Opens an item's prices on the Live tab. */
export function editLive(id: string) {
  app.st.open['L' + id] = true;
  app.changed();
  app.go('live');
}

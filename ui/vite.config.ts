import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

// The page is served by Tauri from the app itself (no web server in the installed app).
export default defineConfig({
  plugins: [svelte()],
  clearScreen: false,
  server: { port: 5173, strictPort: true },
  envPrefix: ['VITE_'],
  build: {
    target: ['es2022', 'chrome120', 'safari16'],
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    assetsInlineLimit: 0 // fonts and pictures stay files, so the page needs no data: fonts
  }
});

import { mount } from 'svelte';
import '@fontsource/alegreya-sc/500.css';
import '@fontsource/alegreya-sc/700.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import './css/00-base.css';
import './css/01-header.css';
import './css/02-icons.css';
import './css/03-hero.css';
import './css/04-tables.css';
import './css/05-reforge.css';
import './css/06-modal.css';
import './css/07-skins.css';
import App from './App.svelte';

mount(App, { target: document.getElementById('app')! });

// test builds only (vite build --mode test): lets the side-by-side checks reach the app state
if (import.meta.env.MODE === 'test') Promise.all([import('./lib/app.svelte'), import('./lib/live.svelte')]).then(([a, l]) => ((window as any).__pfd = { app: a.app, live: l.live }));

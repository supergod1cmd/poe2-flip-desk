// Looks: Dark, Light and the Jewish party theme (with Hava Nagila and confetti), as in 1.0.x.
import { app } from './app.svelte';
import songUrl from '../assets/hava-nagila.mp3';

let audio: HTMLAudioElement | null = null;
const wanted = () => app.st.skin === 'jew' && app.st.music !== false;

function play() {
  if (!audio) {
    audio = new Audio();
    audio.loop = true;
    audio.volume = 0.85;
    // browsers only start sound after a click or key press
    const retry = () => {
      if (wanted() && audio!.paused) audio!.play().catch(() => {});
    };
    addEventListener('pointerdown', retry, true);
    addEventListener('keydown', retry, true);
  }
  if (!audio.src) audio.src = songUrl;
  audio.play().catch(() => {});
}
function stop() {
  audio?.pause();
}

function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = document.createElement('div');
  box.className = 'jconf';
  box.setAttribute('aria-hidden', 'true');
  const sy = ['✡', '✡', '✡', '🕎', '✨', '✡', '🎉'];
  for (let k = 0; k < 70; k++) {
    const x = document.createElement('i');
    x.textContent = sy[k % sy.length];
    x.style.left = Math.random() * 100 + 'vw';
    x.style.color = k % 2 ? '#0038b8' : '#e2b313';
    x.style.fontSize = 14 + Math.random() * 24 + 'px';
    x.style.animationDelay = Math.random() * 1.4 + 's';
    x.style.animationDuration = 2.6 + Math.random() * 2.6 + 's';
    box.appendChild(x);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 7000);
}

export function applySkin(fx: boolean) {
  const k = ['dark', 'light', 'jew'].includes(app.st.skin) ? app.st.skin : 'dark';
  document.documentElement.dataset.skin = k;
  if (app.st.song) delete app.st.song;
  if (wanted()) play();
  else stop();
  if (fx && k === 'jew') confetti();
}
export function setSkin(v: string) {
  app.st.skin = v;
  app.changed();
  applySkin(true);
}
export function toggleMusic() {
  app.st.music = app.st.music === false;
  app.changed();
  applySkin(false);
}

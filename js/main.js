/**
 * main.js — the application shell.
 *
 * Responsibilities:
 *   1. Check the browser can run WebGL and show a clear message if not.
 *   2. Preload the dinosaur models once, with a real progress bar.
 *   3. Route between sections using the URL hash (#database, #fossil-lab …).
 *   4. Load each section module lazily, the first time you visit it.
 *   5. Drive the header: menu, ambience toggle, explorer passport.
 *
 * Section modules all follow the same tiny contract:
 *   export function create(container) -> { show?, hide?, destroy? }
 */
import { preloadAll } from './core/models.js';
import { webglSupported } from './core/stage.js';
import { toast, veil, el, esc } from './core/ui.js';
import * as store from './core/store.js';
import * as audio from './core/audio.js';

/* ---------- routes: id -> loader ---------- */
const ROUTES = {
  'lost-world': () => import('./sections/lostworld.js'),
  'database':   () => import('./sections/database.js'),
  'chronicles': () => import('./sections/chronicles.js'),
  'fossil-lab': () => import('./sections/fossil.js'),
  'size-lab':   () => import('./sections/sizelab.js'),
  'timeline':   () => import('./sections/timeline.js'),
  'extinction': () => import('./sections/extinction.js'),
  'sounds':     () => import('./sections/sounds.js'),
  'challenge':  () => import('./sections/challenge.js'),
};
const DEFAULT_ROUTE = 'lost-world';
const instances = new Map();     // route -> section instance
let current = null;

/* ---------- boot ---------- */
const boot = document.getElementById('boot');
const bootBar = document.getElementById('boot-bar');
const bootMsg = document.getElementById('boot-msg');
const bootSub = document.getElementById('boot-sub');

function progress(pct, msg, sub) {
  bootBar.style.width = Math.min(100, pct) + '%';
  if (msg) bootMsg.textContent = msg;
  if (sub !== undefined) bootSub.textContent = sub;
}

async function start() {
  if (!webglSupported()) {
    boot.innerHTML = `<div class="boot-inner panel err-panel">
      <h2>3D is unavailable</h2>
      <p class="muted">Jurassic Lab needs WebGL, which this browser has turned off or does not support.
      The science sections still work — try the Timeline, Fossil Lab or Extinction Lab from the menu.</p>
      <a class="btn" href="#timeline">Continue without 3D</a></div>`;
    document.body.classList.add('no-webgl');
    boot.classList.remove('boot');
    route();
    return;
  }

  try {
    progress(8, 'Waking the models…');
    // ~3 MB of GLB files. We know roughly how big that is, so the bar can be honest.
    const EXPECTED = 3.1 * 1024 * 1024;
    await preloadAll((bytes, id) => {
      progress(8 + Math.min(82, (bytes / EXPECTED) * 82), 'Loading dinosaurs…',
        `${(bytes / 1048576).toFixed(1)} MB · ${id}`);
    });
    progress(94, 'Growing the forest…', '');
    await route();                       // build the first section before revealing
    progress(100, 'Ready', '');
    setTimeout(() => { boot.classList.add('done'); setTimeout(() => boot.remove(), 700); }, 240);
  } catch (err) {
    console.error(err);
    boot.innerHTML = `<div class="boot-inner panel err-panel">
      <h2>The expedition could not start</h2>
      <p class="muted">${esc(err.message || err)}</p>
      <p class="muted small">If you opened this file directly from your computer, the browser blocks
      loading the 3D models. Run a small local server instead — see the README.</p>
      <button class="btn" onclick="location.reload()">Try again</button></div>`;
  }
}

/* ---------- routing ---------- */
function routeId() {
  const id = (location.hash || '').replace(/^#/, '');
  return ROUTES[id] ? id : DEFAULT_ROUTE;
}

async function route() {
  const id = routeId();
  if (current === id) return;

  // hide the previous view
  if (current) {
    document.getElementById('view-' + current)?.classList.remove('active');
    instances.get(current)?.hide?.();
  }
  current = id;

  const container = document.getElementById('view-' + id);
  container.classList.add('active');
  document.querySelectorAll('.nav a').forEach(a => a.classList.toggle('active', a.dataset.route === id));
  document.getElementById('nav').classList.remove('open');
  document.getElementById('menu-btn').setAttribute('aria-expanded', 'false');

  if (!instances.has(id)) {
    // Sections are loaded the first time they are opened (lazy loading), so
    // show the veil while the module and its scenery are built.
    container.setAttribute('aria-busy', 'true');
    veil(true, 'Opening ' + (document.querySelector(`.nav a[data-route="${id}"]`)?.textContent.replace(/^\d/, '').trim() || 'section') + '…');
    try {
      const mod = await ROUTES[id]();
      instances.set(id, mod.create(container) || {});
    } catch (err) {
      console.error(err);
      container.innerHTML = `<div class="wrap"><div class="panel err-panel">
        <h3>This section failed to load</h3><p class="muted">${esc(err.message || err)}</p>
        <button class="btn" onclick="location.reload()">Reload</button></div></div>`;
      container.removeAttribute('aria-busy');
      veil(false);
      return;
    }
    container.removeAttribute('aria-busy');
    veil(false);
  }
  instances.get(id)?.show?.();
  // move keyboard focus to the new view for screen-reader users
  container.setAttribute('tabindex', '-1');
  if (document.activeElement?.closest('.nav')) container.focus({ preventScroll: true });
}

addEventListener('hashchange', route);

/* ---------- header controls ---------- */
const menuBtn = document.getElementById('menu-btn');
menuBtn.addEventListener('click', () => {
  const nav = document.getElementById('nav');
  const open = nav.classList.toggle('open');
  menuBtn.setAttribute('aria-expanded', String(open));
});
document.addEventListener('click', (e) => {
  const nav = document.getElementById('nav');
  if (nav.classList.contains('open') && !e.target.closest('#nav') && !e.target.closest('#menu-btn')) {
    nav.classList.remove('open');
    menuBtn.setAttribute('aria-expanded', 'false');
  }
});

// Ambience toggle. Audio is only ever created inside this click handler,
// which is what browsers require — and means nothing autoplays.
const soundBtn = document.getElementById('sound-toggle');
soundBtn.addEventListener('click', () => {
  const on = soundBtn.getAttribute('aria-pressed') === 'true';
  try {
    if (on) {
      audio.stopAllLayers();
      soundBtn.setAttribute('aria-pressed', 'false');
      soundBtn.title = 'Jungle ambience (off)';
    } else {
      audio.ensureAudio();
      audio.setLayer('jungle', true);
      audio.setLayer('wind', true);
      soundBtn.setAttribute('aria-pressed', 'true');
      soundBtn.title = 'Jungle ambience (on)';
      toast('Ambience on — these sounds are generated by code, not recordings. The Sounds section explains how.', { ms: 6000 });
    }
  } catch (err) {
    toast(err.message, { kind: 'error' });
  }
});

/* ---------- explorer passport ---------- */
const dlg = document.getElementById('passport');
document.getElementById('passport-btn').addEventListener('click', () => { renderPassport(); dlg.showModal(); });
document.getElementById('passport-reset').addEventListener('click', () => {
  store.reset(); renderPassport();
  toast('Progress cleared.');
});

function renderPassport() {
  const list = document.getElementById('passport-list');
  list.innerHTML = '';
  for (const s of store.STAMPS) {
    const n = store.count(s.id), done = n >= s.goal;
    list.append(el('li', { class: done ? 'got' : '' }, [
      el('span', { class: 'seal', text: done ? '★' : '·' }),
      el('span', {}, [el('b', { text: s.label }), el('br'), el('span', { class: 'muted small', text: s.how })]),
      el('span', { class: 'count', text: `${n}/${s.goal}` }),
    ]));
  }
}

function renderRing() {
  const pct = store.total();
  const ring = document.getElementById('passport-ring');
  ring.style.strokeDashoffset = String(94.25 * (1 - pct));
  document.getElementById('passport-pct').textContent = Math.round(pct * 100) + '%';
}
store.onChange(renderRing);
renderRing();

/** Sections call this to award a stamp; it shows a small celebration. */
window.JL_award = (stampId, item, message) => {
  if (store.mark(stampId, item)) {
    if (message) toast(message);
    try { audio.blip('find'); } catch {}
    return true;
  }
  return false;
};

start();

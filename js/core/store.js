/**
 * store.js — the Explorer Passport (progress tracking).
 *
 * Each stamp is a set of things the visitor has done (e.g. which fossils they
 * identified). Progress is saved to localStorage so it survives a reload, but
 * localStorage can be missing or blocked (private mode, sandboxed frames), so
 * every access is wrapped in try/catch and the app works fine without it.
 */
const KEY = 'jurassic-lab-progress-v1';

export const STAMPS = [
  { id: 'explorer',   label: 'Lost World explorer',    goal: 15, how: 'Find discovery points in the five time windows' },
  { id: 'naturalist', label: 'Dinosaur naturalist',    goal: 8,  how: 'Study each dinosaur in the database' },
  { id: 'excavator',  label: 'Fossil excavator',       goal: 8,  how: 'Dig up and identify fossils' },
  { id: 'measurer',   label: 'Size surveyor',          goal: 8,  how: 'Measure dinosaurs in the Size Lab' },
  { id: 'timekeeper', label: 'Time keeper',            goal: 3,  how: 'Visit the Triassic, Jurassic and Cretaceous' },
  { id: 'scientist',  label: 'Extinction scientist',   goal: 4,  how: 'Run each extinction scenario' },
  { id: 'listener',   label: 'Sound detective',        goal: 6,  how: 'Play the reconstructed sounds' },
  { id: 'champion',   label: 'Final challenge',        goal: 1,  how: 'Score 7 or more in the challenge' },
];

let data = {};
try { data = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { data = {}; }

const listeners = new Set();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* storage unavailable: keep in memory */ }
  listeners.forEach(fn => fn());
}

/** Record that `item` was done for stamp `id`. Returns true if it was new. */
export function mark(id, item) {
  const list = (data[id] ||= []);
  if (list.includes(item)) return false;
  list.push(item);
  save();
  return true;
}
export const has = (id, item) => (data[id] || []).includes(item);
export const count = (id) => Math.min((data[id] || []).length, STAMPS.find(s => s.id === id)?.goal ?? 99);
export function total() {
  const got = STAMPS.reduce((a, s) => a + count(s.id), 0);
  const all = STAMPS.reduce((a, s) => a + s.goal, 0);
  return got / all;
}
export function reset() { data = {}; save(); }
export function onChange(fn) { listeners.add(fn); }

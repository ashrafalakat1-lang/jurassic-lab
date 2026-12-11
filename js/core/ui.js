/**
 * ui.js — small shared helpers: safe HTML, toasts, the loading veil.
 *
 * `esc` is important: any text that goes into an HTML string is escaped first,
 * so a stray < or & can never break the page.
 */
export const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Tiny DOM builder: el('div', {class:'x'}, 'text' | node | [nodes]) */
export function el(tag, attrs = {}, kids = []) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'html') n.innerHTML = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const k of [].concat(kids)) if (k != null) n.append(k);
  return n;
}

let toastTimer = 0;
export function toast(message, { kind = 'info', ms = 4200, action } = {}) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.className = 'toast ' + (kind === 'error' ? '' : 'info');
  t.innerHTML = `<span>${esc(message)}</span>`;
  if (action) {
    const b = el('button', { class: 'btn small ghost', onclick: () => { action.run(); t.hidden = true; } }, action.label);
    t.append(b);
  }
  t.hidden = false;
  clearTimeout(toastTimer);
  if (ms) toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}

export function veil(show, message = 'Loading…') {
  const v = document.getElementById('veil');
  if (!v) return;
  document.getElementById('veil-msg').textContent = message;
  v.hidden = !show;
}

/** Friendly error panel inside a view, with a Retry button. */
export function showError(container, err, retry) {
  console.error(err);
  container.innerHTML = '';
  const box = el('div', { class: 'panel err-panel' }, [
    el('h3', { text: 'This part could not start' }),
    el('p', { class: 'muted', text: String(err && err.message || err) }),
  ]);
  if (retry) box.append(el('button', { class: 'btn', onclick: retry }, 'Try again'));
  container.append(box);
}

/** Format a number of metres as "12 m (39 ft)". */
export const metres = (m) => `${(+m).toFixed(m < 10 ? 1 : 0)} m (${Math.round(m * 3.28084)} ft)`;
export const tonnes = (t) => `${t} t (${Math.round(t * 1.102)} US tons)`;

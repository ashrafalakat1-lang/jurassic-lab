/**
 * fossil.js — the Fossil Discovery Lab.
 *
 * Three activities, in order:
 *   1. EXCAVATE — brush sediment off a buried specimen on a <canvas>. The
 *      canvas holds a sediment layer drawn in code; brushing erases pixels
 *      with "destination-out" compositing, revealing the fossil underneath.
 *   2. IDENTIFY — once enough is uncovered, match the specimen to a dinosaur.
 *   3. LEARN — the lab explains what that fossil actually tells scientists.
 *
 * The fossils are drawn with code (SVG paths rasterised into the canvas), so
 * no photographs or third-party artwork are used.
 */
import { FOSSILS, FOSSIL_SCIENCE } from '../data/content.js';
import { DINOS, DINO_IDS } from '../data/dinos.js';
import { el, esc } from '../core/ui.js';
import * as audio from '../core/audio.js';

/* Code-drawn fossil shapes, in a 100 × 100 box. */
const SHAPES = {
  tooth: 'M50 6 C62 20 70 42 68 66 C67 80 60 92 50 94 C40 92 33 80 32 66 C30 42 38 20 50 6 Z M50 18 C44 32 40 50 41 66 M50 18 C56 32 60 50 59 66',
  horn:  'M22 92 C26 70 34 48 48 30 C58 17 70 9 82 6 C78 20 72 36 64 50 C55 66 42 80 30 92 Z M40 74 C48 62 56 48 62 34',
  claw:  'M18 88 C22 62 34 38 54 22 C66 12 78 7 88 6 C84 18 76 32 66 44 C54 58 38 74 24 90 Z M34 74 C44 60 54 46 62 34',
  vertebra: 'M50 10 L62 18 L66 34 L58 44 L64 56 L62 76 L50 90 L38 76 L36 56 L42 44 L34 34 L38 18 Z M50 30 a10 10 0 1 0 0.1 0 M44 56 L56 56',
  plate: 'M50 6 C62 18 72 36 76 56 C79 72 70 86 50 94 C30 86 21 72 24 56 C28 36 38 18 50 6 Z M50 14 L50 86 M50 30 L34 54 M50 30 L66 54 M50 54 L38 74 M50 54 L62 74',
  jaw:   'M8 48 C24 40 48 36 72 38 C84 39 92 44 94 52 C92 60 82 64 70 64 C48 64 24 58 8 50 Z M20 52 L20 72 M30 55 L30 76 M40 57 L40 78 M50 58 L50 79 M60 59 L60 78 M70 59 L70 74',
  club:  'M12 50 C12 34 26 24 44 24 C62 24 76 34 76 50 C76 66 62 76 44 76 C26 76 12 66 12 50 Z M76 44 L94 40 L94 60 L76 56 Z M30 40 L34 44 M56 38 L60 42 M34 60 L38 64 M56 60 L60 64',
  crest: 'M86 90 C66 86 48 76 36 60 C24 44 20 26 26 10 C36 12 46 20 54 32 C64 46 72 64 76 82 Z M38 62 C30 48 28 32 32 20 M66 80 C60 62 52 46 42 34',
};

export function create(container) {
  const done = new Map();          // fossil id -> true when identified
  let index = 0, revealed = 0, identified = false, brushing = false;
  let ctx = null, canvas = null, total = 1;

  const wrap = el('div', { class: 'wrap fl-wrap' });
  container.append(wrap);

  function render() {
    const f = FOSSILS[index];
    wrap.innerHTML = '';
    wrap.append(
      el('div', { class: 'kicker' }, [el('span', { class: 'num', text: '4' }), el('span', { text: 'Fossil Discovery Lab' })]),
      el('h2', { text: 'Dig it up, then work out what it is' }),
      el('p', { class: 'lede', text: 'Brush away the sediment to uncover the specimen, then identify it. Real excavation is slower and far more careful — but the reasoning is the same: shape first, then comparison with known animals.' }),
      el('div', { class: 'fl-strip' }, FOSSILS.map((x, i) => el('button', {
        class: 'fl-chip chip' + (i === index ? ' on' : '') + (done.has(x.id) ? ' found' : ''),
        onclick: () => { index = i; render(); },
        'aria-label': `Specimen ${i + 1}${done.has(x.id) ? ', identified' : ''}`,
      }, [el('span', { text: String(i + 1) }), done.has(x.id) ? el('span', { text: '✓' }) : null]))),
      el('div', { class: 'fl-main' }, [
        el('div', { class: 'fl-dig panel' }, [
          el('div', { class: 'fl-canvas-box' }),
          el('div', { class: 'fl-bar' }, [el('span', { id: 'fl-fill' })]),
          el('div', { class: 'fl-dig-tools' }, [
            el('span', { class: 'small muted', id: 'fl-pct', text: '0% uncovered' }),
            el('button', { class: 'btn small ghost', onclick: () => { clearAll(); } }, 'Uncover it all'),
            el('button', { class: 'btn small ghost', onclick: () => { buildCanvas(); } }, 'Rebury'),
          ]),
          el('p', { class: 'small muted', text: 'Drag across the rock to brush. On a phone, swipe.' }),
        ]),
        el('div', { class: 'fl-side' }, [
          el('div', { class: 'card' }, [
            el('h3', { text: `Specimen ${index + 1} of ${FOSSILS.length}` }),
            el('p', { class: 'small muted', text: f.found }),
            el('p', { id: 'fl-clue', text: revealed > 0.25 ? f.clue : 'Keep brushing — the shape is still buried.' }),
          ]),
          el('div', { class: 'card', id: 'fl-id' }),
        ]),
      ]),
      el('section', { class: 'fl-science' }, [
        el('h3', { text: 'How a fossil becomes evidence' }),
        el('div', { class: 'grid3' }, FOSSIL_SCIENCE.map(s => el('div', { class: 'card' }, [
          el('b', { text: s.title }), el('p', { class: 'small muted', text: s.text }),
        ]))),
      ]),
    );
    buildCanvas();
    renderIdentify();
  }

  /* ---------- the dig canvas ---------- */
  function buildCanvas() {
    const box = wrap.querySelector('.fl-canvas-box');
    box.innerHTML = '';
    canvas = el('canvas', { class: 'fl-canvas', 'aria-label': 'Excavation site. Drag to brush away sediment.' });
    const w = 760, h = 460;
    canvas.width = w; canvas.height = h;
    box.append(canvas);
    ctx = canvas.getContext('2d');
    revealed = 0; identified = done.has(FOSSILS[index].id);

    // 1. rock matrix behind the fossil
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#2b2b2b'); g.addColorStop(1, '#1b1a18');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

    // 2. the fossil itself, drawn from its code path
    const f = FOSSILS[index];
    ctx.save();
    const s = Math.min(w, h) / 100 * 0.82;
    ctx.translate(w / 2 - 50 * s, h / 2 - 50 * s);
    ctx.scale(s, s);
    const p = new Path2D(SHAPES[f.icon]);
    ctx.fillStyle = '#d9cBA8'.replace('B', 'b');
    ctx.fill(p);
    ctx.lineWidth = 1.6; ctx.strokeStyle = '#6f6349'; ctx.stroke(p);
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    for (let i = 0; i < 120; i++) ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);

    // 3. the sediment layer on a second canvas we erase from
    const sed = document.createElement('canvas');
    sed.width = w; sed.height = h;
    const sc = sed.getContext('2d');
    const sg = sc.createLinearGradient(0, 0, w, h);
    sg.addColorStop(0, '#6d5a3f'); sg.addColorStop(0.5, '#7d6a49'); sg.addColorStop(1, '#5c4c35');
    sc.fillStyle = sg; sc.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) {   // grit
      sc.fillStyle = `rgba(${Math.random() > .5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.07})`;
      const r = 1 + Math.random() * 3;
      sc.beginPath(); sc.arc(Math.random() * w, Math.random() * h, r, 0, 7); sc.fill();
    }
    for (let i = 0; i < 26; i++) {     // bedding lines
      sc.strokeStyle = `rgba(0,0,0,${0.05 + Math.random() * 0.06})`;
      sc.lineWidth = 1 + Math.random() * 3;
      sc.beginPath();
      const y = Math.random() * h;
      sc.moveTo(0, y);
      sc.bezierCurveTo(w * 0.3, y + 14, w * 0.6, y - 14, w, y + 6);
      sc.stroke();
    }
    canvas.sed = sed; canvas.sc = sc;
    total = w * h;
    paint();
    attachBrush();
    updateProgress(true);
  }

  /** Draw the (partly erased) sediment over the fossil. */
  function paint() {
    const snapshot = ctx.getImageData ? null : null;   // nothing to keep: we redraw the sediment only
    ctx.drawImage(canvas.sed, 0, 0);
  }

  function attachBrush() {
    const brush = (e) => {
      if (!brushing || identified && revealed >= 1) return;
      const r = canvas.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * canvas.width;
      const y = ((e.clientY - r.top) / r.height) * canvas.height;
      const sc = canvas.sc;
      sc.globalCompositeOperation = 'destination-out';
      // a soft round brush, so the edge looks swept rather than cut
      const grad = sc.createRadialGradient(x, y, 0, x, y, 46);
      grad.addColorStop(0, 'rgba(0,0,0,1)'); grad.addColorStop(0.65, 'rgba(0,0,0,0.75)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
      sc.fillStyle = grad;
      sc.beginPath(); sc.arc(x, y, 46, 0, 7); sc.fill();
      sc.globalCompositeOperation = 'source-over';
      redraw();
    };
    const redraw = () => {
      // repaint rock+fossil, then the remaining sediment
      ctx.save(); ctx.globalCompositeOperation = 'source-over';
      buildBase();
      ctx.drawImage(canvas.sed, 0, 0);
      ctx.restore();
      updateProgress();
    };
    canvas.addEventListener('pointerdown', (e) => { brushing = true; canvas.setPointerCapture(e.pointerId); brush(e); });
    canvas.addEventListener('pointermove', brush);
    canvas.addEventListener('pointerup', () => { brushing = false; });
    canvas.addEventListener('pointercancel', () => { brushing = false; });
    canvas.base = null;
  }

  /** Redraw rock + fossil (cached as an ImageBitmap-like canvas for speed). */
  function buildBase() {
    if (!canvas.base) {
      const b = document.createElement('canvas');
      b.width = canvas.width; b.height = canvas.height;
      const bc = b.getContext('2d');
      const g = bc.createLinearGradient(0, 0, 0, b.height);
      g.addColorStop(0, '#2b2b2b'); g.addColorStop(1, '#1b1a18');
      bc.fillStyle = g; bc.fillRect(0, 0, b.width, b.height);
      const f = FOSSILS[index];
      const s = Math.min(b.width, b.height) / 100 * 0.82;
      bc.save();
      bc.translate(b.width / 2 - 50 * s, b.height / 2 - 50 * s);
      bc.scale(s, s);
      const p = new Path2D(SHAPES[f.icon]);
      bc.fillStyle = '#ddd0b0';
      bc.fill(p);
      bc.lineWidth = 1.6; bc.strokeStyle = '#6f6349'; bc.stroke(p);
      bc.restore();
      canvas.base = b;
    }
    ctx.drawImage(canvas.base, 0, 0);
  }

  function updateProgress(reset = false) {
    const sc = canvas.sc;
    // sample the alpha channel on a coarse grid — cheap and accurate enough
    const step = 12;
    const data = sc.getImageData(0, 0, canvas.width, canvas.height).data;
    let clear = 0, n = 0;
    for (let y = 0; y < canvas.height; y += step) {
      for (let x = 0; x < canvas.width; x += step) {
        n++;
        if (data[(y * canvas.width + x) * 4 + 3] < 40) clear++;
      }
    }
    revealed = reset ? 0 : clear / n;
    const pct = Math.round(revealed * 100);
    const fill = document.getElementById('fl-fill');
    if (fill) fill.style.width = pct + '%';
    const label = document.getElementById('fl-pct');
    if (label) label.textContent = pct + '% uncovered';
    const clue = document.getElementById('fl-clue');
    if (clue && revealed > 0.25) clue.textContent = FOSSILS[index].clue;
    if (revealed >= 0.55 && !identified) renderIdentify();
  }

  function clearAll() {
    const sc = canvas.sc;
    sc.clearRect(0, 0, canvas.width, canvas.height);
    buildBase();
    updateProgress();
  }

  /* ---------- identification ---------- */
  function renderIdentify() {
    const host = wrap.querySelector('#fl-id');
    if (!host) return;
    const f = FOSSILS[index];
    host.innerHTML = '';
    if (done.has(f.id)) return showAnswer(host, f, true);
    if (revealed < 0.55) {
      host.append(el('h3', { text: 'Identify the specimen' }),
        el('p', { class: 'small muted', text: 'Uncover at least 55% of the fossil before identifying it. Palaeontologists do the same: never name a specimen from a fragment if you can expose more.' }));
      return;
    }
    // four options: the right answer plus three plausible others
    const wrong = DINO_IDS.filter(id => id !== f.answer).sort(() => Math.random() - 0.5).slice(0, 3);
    const opts = [f.answer, ...wrong].sort(() => Math.random() - 0.5);
    host.append(el('h3', { text: 'Which animal is this from?' }),
      el('div', { class: 'fl-opts' }, opts.map(id => el('button', {
        class: 'btn ghost small', onclick: (e) => guess(id, f, host, e.currentTarget),
      }, DINOS[id].short))));
  }

  function guess(id, f, host, btn) {
    if (id === f.answer) {
      done.set(f.id, true);
      identified = true;
      try { audio.blip('ok'); } catch {}
      window.JL_award?.('excavator', f.id, `Identified: ${f.name}`);
      showAnswer(host, f, false);
      render();
    } else {
      try { audio.blip('no'); } catch {}
      btn.disabled = true;
      btn.textContent = DINOS[id].short + ' ✕';
      let hint = host.querySelector('.fl-hint');
      if (!hint) { hint = el('p', { class: 'fl-hint small' }); host.append(hint); }
      hint.textContent = hintFor(f, id);
    }
  }

  function hintFor(f, guessed) {
    const g = DINOS[guessed], a = DINOS[f.answer];
    if (g.diet !== a.diet) return `Not quite. ${g.short} was a ${g.diet.toLowerCase()}; look again at what this specimen was built to do.`;
    if (g.period !== a.period) return `Not quite. ${g.short} lived in the ${g.period[0].toUpperCase() + g.period.slice(1)}, and this specimen comes from rock of a different age.`;
    return `Not quite. Compare the shape with ${g.short}'s anatomy in the database.`;
  }

  function showAnswer(host, f, quiet) {
    host.innerHTML = '';
    host.append(
      el('span', { class: 'tag ' + f.tag, text: f.tag }),
      el('h3', { text: f.name }),
      el('p', { html: `<b>From:</b> ${esc(DINOS[f.answer].name)}` }),
      el('p', { text: f.learn }),
      el('div', { class: 'fl-opts' }, [
        el('a', { class: 'btn small ghost', href: '#database', onclick: () => { try { sessionStorage.setItem('jl-species', f.answer); } catch {} } }, `Open ${DINOS[f.answer].short} →`),
        index < FOSSILS.length - 1 ? el('button', { class: 'btn small', onclick: () => { index++; render(); } }, 'Next specimen →') : null,
      ]),
      done.size === FOSSILS.length ? el('p', { class: 'small', text: 'All eight specimens identified. The Challenge will ask about some of them.' }) : null,
    );
  }

  render();
  return {};
}

/**
 * timeline.js — the Mesozoic, to scale.
 *
 * The band at the top is drawn to scale in millions of years, so the Triassic
 * really is shorter than the Cretaceous. Dragging the handle (or using the
 * slider, which keyboards and screen readers can reach) moves through 252 to
 * 66 million years ago and swaps the panel below.
 *
 * A second activity asks "dinosaur or not?", because the most common mistake
 * in this subject is calling pterosaurs and marine reptiles dinosaurs.
 */
import { PERIODS, NOT_DINOSAURS } from '../data/content.js';
import { el, esc } from '../core/ui.js';
import * as audio from '../core/audio.js';

const START = 252, END = 66;
const pct = (mya) => ((START - mya) / (START - END)) * 100;

export function create(container) {
  let mya = 150;                           // start in the Jurassic
  const wrap = el('div', { class: 'wrap tl-wrap' });
  container.append(wrap);

  const periodAt = (m) => PERIODS.find(p => m <= p.from && m > p.to) || PERIODS[PERIODS.length - 1];

  function render() {
    const p = periodAt(mya);
    wrap.innerHTML = '';
    wrap.append(
      el('div', { class: 'kicker' }, [el('span', { class: 'num', text: '6' }), el('span', { text: 'Prehistoric Timeline' })]),
      el('h2', { text: 'The age of dinosaurs lasted 186 million years' }),
      el('p', { class: 'lede', text: 'Drag the marker. The band is drawn to scale, so you can see how uneven the three periods really are — and how little time separates T. rex from us compared with the gap between T. rex and Stegosaurus.' }),
      band(p),
      el('div', { class: 'tl-detail' }, [
        el('div', { class: 'tl-main' }, [
          el('div', { class: 'tl-head', style: `--c:${p.colour}` }, [
            el('h3', { text: p.name }),
            el('span', { class: 'tl-range', text: `${p.from}–${p.to} million years ago · ${p.from - p.to} million years` }),
            el('p', { class: 'tl-tag', text: p.tagline }),
          ]),
          el('h4', { text: 'What the world was like' }),
          el('p', { text: p.world }),
          el('h4', { text: 'What changed' }),
          el('ul', { class: 'tl-events' }, p.events.map(e =>
            el('li', {}, [el('span', { class: 'tag ' + e.tag, text: e.tag }), el('span', { text: ' ' + e.text })]))),
        ]),
        el('div', { class: 'tl-life' }, [
          el('h4', { text: 'Who lived here' }),
          el('ul', { class: 'tl-life-list' }, p.life.map(l => el('li', { class: l.dino ? 'is-dino' : 'not-dino' }, [
            el('b', { text: l.name }),
            el('span', { class: 'small muted', text: l.what }),
            el('span', { class: 'tl-pill', text: l.dino ? 'dinosaur' : 'not a dinosaur' }),
          ]))),
        ]),
      ]),
      sorter(),
      el('div', { class: 'tl-scale card' }, [
        el('h4', { text: 'A sense of the gap' }),
        el('p', { class: 'small', text: 'Stegosaurus died out about 145 million years ago. T. rex appeared about 68 million years ago. That is a gap of roughly 77 million years — longer than the 66 million years between T. rex and you. The two never met.' }),
      ]),
    );
  }

  /** The scale band with the draggable marker. */
  function band(p) {
    const b = el('div', { class: 'tl-band' });
    b.innerHTML = PERIODS.map(q => `
      <button class="tl-seg" data-id="${q.id}" style="left:${pct(q.from)}%;width:${pct(q.to) - pct(q.from)}%;--c:${q.colour}">
        <span class="tl-seg-name">${esc(q.name)}</span>
        <span class="tl-seg-span">${q.from}–${q.to}</span>
      </button>`).join('') +
      `<div class="tl-marker" style="left:${pct(mya)}%"><span>${Math.round(mya)} Ma</span></div>`;
    b.querySelectorAll('.tl-seg').forEach(seg => seg.addEventListener('click', () => {
      const q = PERIODS.find(x => x.id === seg.dataset.id);
      mya = (q.from + q.to) / 2;
      visit(q);
      render();
    }));

    // dragging
    const setFromX = (clientX) => {
      const r = b.getBoundingClientRect();
      const f = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
      mya = START - f * (START - END);
      visit(periodAt(mya));
      render();
    };
    let dragging = false;
    b.addEventListener('pointerdown', (e) => { dragging = true; b.setPointerCapture(e.pointerId); setFromX(e.clientX); });
    b.addEventListener('pointermove', (e) => { if (dragging) setFromX(e.clientX); });
    b.addEventListener('pointerup', () => { dragging = false; });

    const slider = el('input', {
      type: 'range', min: String(END), max: String(START), value: String(Math.round(mya)), step: '1',
      class: 'tl-slider', 'aria-label': 'Millions of years ago',
      oninput: (e) => { mya = +e.target.value; visit(periodAt(mya)); render(); },
    });
    return el('div', { class: 'tl-band-wrap' }, [b, slider,
      el('div', { class: 'tl-axis' }, [
        el('span', { text: '252 Ma' }), el('span', { text: '← earlier · later →' }), el('span', { text: '66 Ma' })])]);
  }

  function visit(p) {
    if (window.JL_award?.('timekeeper', p.id, `Visited the ${p.name}`)) { /* stamp awarded */ }
  }

  /* ---------- "dinosaur or not?" ---------- */
  let sorted = {};
  function sorter() {
    const items = [
      { name: 'Tyrannosaurus rex', dino: true, why: 'A theropod dinosaur.' },
      ...NOT_DINOSAURS.map(n => ({ name: n.name, dino: n.name === 'Birds', why: n.why })),
      { name: 'Stegosaurus', dino: true, why: 'A plated dinosaur from the Jurassic.' },
    ];
    const box = el('section', { class: 'tl-sorter' }, [
      el('h3', { text: 'Dinosaur, or not a dinosaur?' }),
      el('p', { class: 'small muted', text: '"Dinosaur" is a specific family tree, not a word for "big extinct animal". Try each one.' }),
      el('div', { class: 'tl-sort-grid' }, items.map((it, i) => {
        const row = el('div', { class: 'tl-sort-row' + (sorted[i] ? ' done' : '') }, [
          el('b', { text: it.name }),
          el('div', { class: 'tl-sort-btns' }, [
            el('button', { class: 'btn small ghost', onclick: () => answer(i, true, it, row) }, 'Dinosaur'),
            el('button', { class: 'btn small ghost', onclick: () => answer(i, false, it, row) }, 'Not a dinosaur'),
          ]),
          sorted[i] ? el('p', { class: 'small ' + (sorted[i] === 'right' ? 'ok' : 'bad'), text: (sorted[i] === 'right' ? '✓ ' : '✕ ') + it.why }) : null,
        ]);
        return row;
      })),
    ]);
    return box;
  }

  function answer(i, said, it, row) {
    sorted[i] = said === it.dino ? 'right' : 'wrong';
    try { audio.blip(sorted[i] === 'right' ? 'ok' : 'no'); } catch {}
    render();
  }

  render();
  return {};
}

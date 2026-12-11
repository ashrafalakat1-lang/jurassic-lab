/**
 * extinction.js — a simplified model of the end-Cretaceous collapse.
 *
 * WHAT THE MODEL DOES
 * Six groups of living things are tracked over 60 simulated months. Each has
 * three properties that decide its fate:
 *   food   — what it eats (sunlight, plants, animals, or dead material)
 *   demand — how much it needs, which rises steeply with body size
 *   refuge — how well it can shelter, hibernate or go without food
 *
 * Each month the model works out how much sunlight reaches the ground, grows
 * or shrinks the plants accordingly, then passes the effect up the food chain.
 *
 * WHAT THE MODEL IS NOT
 * It is a teaching tool, not a reconstruction of history. Real ecosystems have
 * thousands of species, feedbacks and regional differences. The numbers here
 * are illustrative; the PATTERN they show — small, sheltered, detritus-eating
 * survivors — is what the fossil record actually shows.
 */
import { KPG_EVIDENCE, SURVIVORS } from '../data/content.js';
import { GROUPS, SCENARIOS, simulate } from '../data/ecosim.js';
import { el, esc } from '../core/ui.js';

export function create(container) {
  let scenario = 'both';
  let p = { ...SCENARIOS.both };
  const wrap = el('div', { class: 'wrap ex-wrap' });
  container.append(wrap);

  function render() {
    const result = simulate(p);
    wrap.innerHTML = '';
    wrap.append(
      el('div', { class: 'kicker' }, [el('span', { class: 'num', text: '7' }), el('span', { text: 'Extinction Lab' })]),
      el('h2', { text: 'Why did some survive and not others?' }),
      el('p', { class: 'lede', text: 'Sixty-six million years ago about three-quarters of species disappeared. Change the conditions below and watch which groups come through. The pattern that emerges is the real lesson: it was not strength or size that helped.' }),

      el('div', { class: 'ex-lab' }, [
        el('div', { class: 'ex-controls panel' }, [
          el('h3', { text: 'Set the conditions' }),
          el('div', { class: 'ex-scen' }, Object.entries(SCENARIOS).map(([k, s]) => el('button', {
            class: 'chip' + (scenario === k ? ' on' : ''),
            onclick: () => { scenario = k; p = { ...s }; window.JL_award?.('scientist', k, `Ran the "${s.label}" scenario`); render(); },
          }, s.label))),
          el('p', { class: 'small muted', text: SCENARIOS[scenario].text }),
          slider('block', 'Sunlight blocked', '%', 0, 99, p.block),
          slider('months', 'How long the darkness lasts', ' months', 0, 60, p.months),
          slider('cool', 'Global cooling', ' °C', 0, 18, p.cool),
          slider('acid', 'Ocean acidification', '%', 0, 100, p.acid),
          el('button', { class: 'btn small ghost', onclick: () => { p = { ...SCENARIOS[scenario] }; render(); } }, 'Reset to scenario'),
        ]),
        el('div', { class: 'ex-out' }, [
          chart(result.series),
          el('p', { class: 'small muted ex-key', text: 'Bar shows the population after six years; the figure in brackets is the lowest point it reached on the way.' }),
          el('div', { class: 'ex-results' }, GROUPS.map(g => {
            const v = result.final[g.id];
            const low = Math.min(...result.series[g.id]);
            const state = v === 0 ? 'gone' : v < 0.3 ? 'crash' : v < 0.75 ? 'hit' : 'ok';
            return el('div', { class: 'ex-row ' + state }, [
              el('span', { class: 'ex-dot', style: `background:${g.colour}` }),
              el('span', { class: 'ex-name' }, [el('b', { text: g.name }), el('span', { class: 'small muted', text: g.note })]),
              el('span', { class: 'ex-bar' }, el('span', { style: `width:${Math.round(v * 100)}%;background:${g.colour}` })),
              el('span', { class: 'ex-val small' , text: v === 0 ? 'extinct' : `${Math.round(v * 100)}% (${Math.round(low * 100)}%)` }),
            ]);
          })),
          el('p', { class: 'ex-verdict', text: verdict(result) }),
        ]),
      ]),

      el('h3', { class: 'ex-h', text: 'Why the model behaves this way' }),
      el('div', { class: 'grid3' }, [
        card('Sunlight is the base of everything', 'Plants and plankton turn sunlight into food. Block the light and the whole pyramid loses its foundation — everything above it is living on borrowed time.'),
        card('Body size sets the bill', 'A large animal needs an enormous, constant food supply. A shrew-sized animal can survive on a handful of insects. When food collapses, large bodies become a liability.'),
        card('Dead things keep feeding you', 'Food chains based on dead material — leaf litter, carcasses, river detritus — keep working in the dark for a while. Freshwater ecosystems ran on exactly this, which is why crocodiles and turtles came through.'),
      ]),

      el('h3', { class: 'ex-h', text: 'What the fossil record actually shows' }),
      el('div', { class: 'ex-surv' }, SURVIVORS.map(s => el('div', { class: 'ex-surv-row ' + (s.survived ? 'yes' : 'no') }, [
        el('b', { text: s.group }), el('span', { class: 'ex-surv-tag', text: s.survived ? 'survived' : 'died out' }),
        el('p', { class: 'small muted', text: s.why }),
      ]))),

      el('h3', { class: 'ex-h', text: 'The evidence scientists use' }),
      el('div', { class: 'grid2' }, KPG_EVIDENCE.map(e => el('div', { class: 'card' }, [
        el('span', { class: 'tag ' + e.tag, text: e.tag }),
        el('b', { class: 'ex-ev-title', text: e.title }),
        el('p', { class: 'small muted', text: e.text }),
      ]))),

      el('div', { class: 'ex-caveat panel' }, [
        el('h4', { text: 'What this simulation is not' }),
        el('p', { text: 'This is a deliberately simple teaching model with six groups and four controls. The real event involved thousands of species, regional differences, ocean chemistry, wildfires and feedbacks this model ignores. Treat the numbers as illustrative, not as a reconstruction of history.' }),
        el('p', { class: 'small muted', text: 'What is genuinely well supported: the asteroid impact at Chicxulub, its date of about 66 million years ago, the worldwide iridium layer, and the pattern of who survived. How much the Deccan Traps volcanism contributed is still argued.' }),
      ]),
    );
  }

  function card(t, x) { return el('div', { class: 'card' }, [el('b', { text: t }), el('p', { class: 'small muted', text: x })]); }

  function slider(key, label, unit, min, max, value) {
    const out = el('output', { text: value + unit });
    return el('label', { class: 'ex-slider' }, [
      el('span', {}, [el('span', { text: label }), out]),
      el('input', {
        type: 'range', min: String(min), max: String(max), value: String(value),
        oninput: (e) => {
          p[key] = +e.target.value;
          out.textContent = e.target.value + unit;
          scenario = matchScenario();
          redrawOnly();
        },
      }),
    ]);
  }

  /** Re-run and repaint without rebuilding the sliders (so dragging stays smooth). */
  function redrawOnly() {
    const r = simulate(p);
    const host = wrap.querySelector('.ex-out');
    if (!host) return render();
    host.replaceChild(chart(r.series), host.firstChild);
    const rows = host.querySelectorAll('.ex-row');
    GROUPS.forEach((g, i) => {
      const v = r.final[g.id];
      const row = rows[i];
      if (!row) return;
      row.className = 'ex-row ' + (v === 0 ? 'gone' : v < 0.3 ? 'crash' : v < 0.75 ? 'hit' : 'ok');
      row.querySelector('.ex-bar span').style.width = Math.round(v * 100) + '%';
      const low = Math.min(...r.series[g.id]);
      row.querySelector('.ex-val').textContent = v === 0 ? 'extinct' : `${Math.round(v * 100)}% (${Math.round(low * 100)}%)`;
    });
    host.querySelector('.ex-verdict').textContent = verdict(r);
    const scen = wrap.querySelector('.ex-scen');
    if (scen) scen.querySelectorAll('.chip').forEach((c, i) => c.classList.toggle('on', Object.keys(SCENARIOS)[i] === scenario));
  }

  function matchScenario() {
    for (const [k, s] of Object.entries(SCENARIOS)) {
      if (Math.abs(s.block - p.block) < 6 && Math.abs(s.months - p.months) < 6 && Math.abs(s.cool - p.cool) < 3) return k;
    }
    return 'custom';
  }

  function verdict(result) {
    const final = result.final;
    const gone = GROUPS.filter(g => final[g.id] === 0).map(g => g.name);
    const worst = Math.min(...GROUPS.map(g => Math.min(...result.series[g.id])));
    if (!gone.length && worst > 0.9) return 'Nothing much happens. Without a sustained loss of sunlight the food chain holds — this is an ordinary Cretaceous stretch of time.';
    if (gone.includes('Large predators') && gone.includes('Large plant-eaters') && final.small > 0.2)
      return 'The familiar pattern: every large animal gone, while small sheltered ones and the things that eat dead material scrape through. That is what the rocks show at the boundary, and why birds, mammals, crocodiles and turtles are still here.';
    if (gone.length) return `Lost in this run: ${gone.join(', ')}. Look at what the survivors ate, and how big they were.`;
    return 'Severe stress, but no extinctions: several groups crash and then recover. This is roughly what most researchers think volcanism on its own would have done — which is why the impact is treated as the trigger.';
  }

  /** A small line chart, drawn as SVG from the simulated series. */
  function chart(series) {
    const W = 600, H = 240, pad = { l: 34, r: 8, t: 10, b: 24 };
    const n = series.plants.length;
    const x = (i) => pad.l + (i / (n - 1)) * (W - pad.l - pad.r);
    const y = (v) => pad.t + (1 - v) * (H - pad.t - pad.b);
    const lines = GROUPS.map(g => {
      const d = series[g.id].map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
      return `<path d="${d}" fill="none" stroke="${g.colour}" stroke-width="2.2" stroke-linejoin="round"/>`;
    }).join('');
    const grid = [0, 0.25, 0.5, 0.75, 1].map(v =>
      `<line x1="${pad.l}" y1="${y(v)}" x2="${W - pad.r}" y2="${y(v)}" stroke="rgba(233,223,199,.12)"/>
       <text x="4" y="${y(v) + 4}" fill="#b9b6a6" font-size="10">${v * 100}%</text>`).join('');
    const fig = el('figure', { class: 'ex-chart' });
    fig.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Population of each group over 60 months">
      ${grid}${lines}
      <text x="${pad.l}" y="${H - 6}" fill="#b9b6a6" font-size="10">impact</text>
      <text x="${W - pad.r}" y="${H - 6}" fill="#b9b6a6" font-size="10" text-anchor="end">6 years later</text>
    </svg>
    <figcaption class="ex-legend">${GROUPS.map(g => `<span><i style="background:${g.colour}"></i>${esc(g.name)}</span>`).join('')}</figcaption>`;
    return fig;
  }

  render();
  return {};
}

/**
 * challenge.js — the Final Explorer Challenge.
 *
 * Ten questions drawn from every section. Answer options are shuffled on each
 * run, every answer gets an explanation (right or wrong), and the summary
 * points back to the section where each missed idea is explained.
 */
import { QUIZ, SOURCES } from '../data/content.js';
import { el, esc } from '../core/ui.js';
import * as audio from '../core/audio.js';

/** Which section explains each question, for the summary. */
const SOURCE_SECTION = [
  ['#fossil-lab', 'Fossil Lab'], ['#timeline', 'Timeline'], ['#timeline', 'Timeline'],
  ['#size-lab', 'Size Lab'], ['#database', 'Dinosaur database'], ['#extinction', 'Extinction Lab'],
  ['#sounds', 'Sound Experience'], ['#database', 'Dinosaur database'], ['#extinction', 'Extinction Lab'],
  ['#size-lab', 'Size Lab'],
];

export function create(container) {
  let order = [], i = 0, answers = [], started = false;
  const wrap = el('div', { class: 'wrap q-wrap' });
  container.append(wrap);

  function begin() {
    // shuffle the option order inside each question, keeping track of the answer
    order = QUIZ.map((q, qi) => {
      const idx = q.options.map((_, k) => k).sort(() => Math.random() - 0.5);
      return { qi, idx, answerAt: idx.indexOf(q.answer) };
    });
    i = 0; answers = []; started = true;
    render();
  }

  function render() {
    wrap.innerHTML = '';
    wrap.append(el('div', { class: 'kicker' }, [el('span', { class: 'num', text: '9' }), el('span', { text: 'Final Explorer Challenge' })]));

    if (!started) return wrap.append(
      el('h2', { text: 'Ten questions on what you discovered' }),
      el('p', { class: 'lede', text: 'Everything here is answered somewhere in the lab. Wrong answers are explained, and the summary at the end tells you which section to revisit.' }),
      el('button', { class: 'btn', onclick: begin }, 'Start the challenge'),
      el('div', { class: 'q-pre grid3' }, [
        pre('Identification', 'Match fossils and anatomy to the right animal.'),
        pre('Deep time', 'Place animals in the right period — and spot the ones that are not dinosaurs.'),
        pre('How science works', 'Tell evidence apart from interpretation.'),
      ]),
    );

    if (i >= order.length) return summary();

    const { qi, idx } = order[i];
    const q = QUIZ[qi];
    const given = answers[i];
    wrap.append(
      el('div', { class: 'q-progress' }, [
        el('span', { class: 'small muted', text: `Question ${i + 1} of ${order.length}` }),
        el('span', { class: 'q-track' }, el('span', { style: `width:${(i / order.length) * 100}%` })),
        el('span', { class: 'small muted', text: `Score ${answers.filter((a, k) => a === order[k]?.answerAt).length}` }),
      ]),
      el('h2', { class: 'q-text', text: q.q }),
      el('div', { class: 'q-opts' }, idx.map((origIdx, pos) => {
        const isAnswer = pos === order[i].answerAt;
        const chosen = given === pos;
        let cls = 'q-opt';
        if (given != null) {
          if (isAnswer) cls += ' right';
          else if (chosen) cls += ' wrong';
          else cls += ' dim';
        }
        return el('button', {
          class: cls, disabled: given != null,
          onclick: () => { answers[i] = pos; try { audio.blip(isAnswer ? 'ok' : 'no'); } catch {} render(); },
        }, [el('span', { class: 'q-letter', text: 'ABCD'[pos] }), el('span', { text: q.options[origIdx] })]);
      })),
      given != null ? el('div', { class: 'q-why ' + (given === order[i].answerAt ? 'ok' : 'no') }, [
        el('b', { text: given === order[i].answerAt ? 'Correct.' : 'Not quite.' }),
        el('p', { text: q.why }),
        el('button', { class: 'btn', onclick: () => { i++; render(); window.scrollTo?.({ top: 0 }); } },
          i === order.length - 1 ? 'See your results →' : 'Next question →'),
      ]) : null,
    );
  }

  function pre(t, x) { return el('div', { class: 'card' }, [el('b', { text: t }), el('p', { class: 'small muted', text: x })]); }

  function summary() {
    const score = answers.filter((a, k) => a === order[k].answerAt).length;
    const missed = order.map((o, k) => ({ o, k })).filter(({ o, k }) => answers[k] !== o.answerAt);
    if (score >= 7) window.JL_award?.('champion', 'passed', `Challenge passed with ${score}/10`);
    const verdict = score === 10 ? 'A perfect run. You read the evidence carefully.'
      : score >= 7 ? 'A strong result — you have the main ideas.'
      : score >= 4 ? 'A fair start. The misses below point to the sections worth another look.'
      : 'Plenty still to discover. Try the sections below, then come back.';

    wrap.append(
      el('div', { class: 'q-score' }, [
        el('div', { class: 'q-score-num' }, [el('b', { text: String(score) }), el('span', { text: '/ 10' })]),
        el('div', {}, [el('h2', { text: verdict }),
          el('p', { class: 'muted', text: score >= 7 ? 'Your passport has the final stamp.' : 'Score 7 or more to earn the final passport stamp.' })]),
      ]),
      missed.length ? el('h3', { text: 'What to revisit' }) : el('h3', { text: 'Nothing missed' }),
      el('div', { class: 'q-missed' }, missed.map(({ o, k }) => {
        const q = QUIZ[o.qi];
        const [href, name] = SOURCE_SECTION[o.qi] || ['#lost-world', 'Lost World'];
        return el('div', { class: 'card' }, [
          el('b', { text: q.q }),
          el('p', { class: 'small', html: `<b>Answer:</b> ${esc(q.options[q.answer])}` }),
          el('p', { class: 'small muted', text: q.why }),
          el('a', { class: 'btn small ghost', href }, `Open the ${name} →`),
        ]);
      })),
      el('div', { class: 'q-again' }, [
        el('button', { class: 'btn', onclick: begin }, 'Try again'),
        el('a', { class: 'btn ghost', href: '#lost-world' }, 'Back to the Lost World'),
      ]),
      el('section', { class: 'q-sources' }, [
        el('h3', { text: 'Where this project\'s facts come from' }),
        el('p', { class: 'small muted', text: 'Each dinosaur file lists its own sources too. Figures that are estimates are labelled as estimates throughout.' }),
        el('ul', { class: 'src-list' }, SOURCES.map(s => el('li', {}, el('a', { href: s.url, target: '_blank', rel: 'noopener' }, s.label)))),
      ]),
    );
  }

  render();
  return {};
}

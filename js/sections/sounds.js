/**
 * sounds.js — the sound experience and the honesty panel that goes with it.
 *
 * Nothing here is a recording. Every sound is built in your browser from
 * oscillators and filtered noise by js/core/audio.js, so the project ships no
 * audio files, uses no AI-generated audio, and needs no licences.
 *
 * Nothing plays until you press something: the AudioContext is only created
 * inside a click handler.
 */
import { SOUND_NOTES } from '../data/content.js';
import { DINOS, DINO_IDS, avgMass } from '../data/dinos.js';
import { el, esc } from '../core/ui.js';
import * as audio from '../core/audio.js';

export function create(container) {
  let mass = 7;
  const wrap = el('div', { class: 'wrap sn-wrap' });
  container.append(wrap);

  function render() {
    wrap.innerHTML = '';
    wrap.append(
      el('div', { class: 'kicker' }, [el('span', { class: 'num', text: '8' }), el('span', { text: 'Sound Experience' })]),
      el('h2', { text: 'Nobody has ever heard a dinosaur' }),
      el('p', { class: 'lede', text: SOUND_NOTES.intro }),

      /* ---- ambience mixer ---- */
      el('section', { class: 'sn-block' }, [
        el('h3', { text: 'Prehistoric ambience' }),
        el('p', { class: 'small muted', text: 'Layer these up to build the soundscape of a Mesozoic river forest. Each layer is a different way of shaping noise with filters.' }),
        el('div', { class: 'sn-layers' }, SOUND_NOTES.ambience.map(a => {
          const btn = el('button', {
            class: 'sn-layer chip' + (audio.layerOn(a.id) ? ' on' : ''),
            'aria-pressed': String(audio.layerOn(a.id)),
            onclick: () => {
              try {
                audio.ensureAudio();
                const on = !audio.layerOn(a.id);
                audio.setLayer(a.id, on);
                btn.classList.toggle('on', on);
                btn.setAttribute('aria-pressed', String(on));
                syncHeader();
                if (on) window.JL_award?.('listener', 'amb-' + a.id, null);
              } catch (err) { fail(err); }
            },
          }, a.label);
          return el('div', { class: 'sn-layer-row' }, [btn, el('span', { class: 'small muted', text: a.note })]);
        })),
        volumeRow(),
      ]),

      /* ---- dinosaur calls ---- */
      el('section', { class: 'sn-block' }, [
        el('h3', { text: 'Reconstructed calls' }),
        el('p', { class: 'small muted', text: 'Press a name to hear this project\'s interpretation of that animal. The note beside each one says what the reconstruction is based on — and how firm that footing is.' }),
        el('div', { class: 'sn-calls' }, DINO_IDS.map(id => {
          const r = SOUND_NOTES.reasons[id];
          return el('div', { class: 'sn-call card' }, [
            el('div', { class: 'sn-call-top' }, [
              el('button', {
                class: 'btn small', onclick: (e) => {
                  // keep a reference: event.currentTarget is null once the
                  // handler has finished, so a timeout cannot use it
                  const btn = e.currentTarget;
                  try {
                    audio.ensureAudio();
                    const secs = audio.playCall(id);
                    btn.classList.add('playing');
                    setTimeout(() => btn.classList.remove('playing'), secs * 1000);
                    window.JL_award?.('listener', id, null);
                  } catch (err) { fail(err); }
                },
              }, '▶ ' + DINOS[id].short),
              el('span', { class: 'tag ' + r.tag, text: r.tag }),
            ]),
            el('p', { class: 'small muted', text: r.basis }),
          ]);
        })),
      ]),

      /* ---- footsteps experiment ---- */
      el('section', { class: 'sn-block' }, [
        el('h3', { text: 'Experiment: why big animals sound low' }),
        el('p', { class: 'small muted', text: 'Drag the mass slider and press the ground. A bigger body moves more air and more earth, and the sound it makes drops in pitch. This is physics you can hear, and it is the main reason reconstructions give giant dinosaurs deep voices.' }),
        el('div', { class: 'sn-foot' }, [
          el('label', { class: 'ex-slider' }, [
            el('span', {}, [el('span', { text: 'Animal mass' }), el('output', { id: 'sn-mass', text: mass + ' t' })]),
            el('input', {
              type: 'range', min: '0.02', max: '50', step: '0.02', value: String(mass),
              oninput: (e) => { mass = +e.target.value; document.getElementById('sn-mass').textContent = mass < 1 ? Math.round(mass * 1000) + ' kg' : mass.toFixed(1) + ' t'; },
            }),
          ]),
          el('button', {
            class: 'btn', onclick: () => {
              try { audio.ensureAudio(); audio.playFootstep(mass); window.JL_award?.('listener', 'footstep', null); }
              catch (err) { fail(err); }
            },
          }, '👣 Take a step'),
        ]),
        el('p', { class: 'small muted', id: 'sn-compare', text: compareText() }),
      ]),

      /* ---- the honesty panel ---- */
      el('section', { class: 'sn-block panel sn-honest' }, [
        el('h3', { text: 'How much of this is science?' }),
        el('ul', { class: 'sn-honest-list' }, [
          el('li', { html: '<span class="tag evidence">evidence</span> Parasaurolophus\' crest is a hollow tube. CT scans map the air passage, and modelling it as a pipe gives a predicted pitch. This is the one call here with real acoustic grounding.' }),
          el('li', { html: '<span class="tag hypothesis">hypothesis</span> Several calls are modelled on closed-mouth booms made by crocodilians and large birds — the dinosaurs\' closest living relatives. Reasonable, but untested.' }),
          el('li', { html: '<span class="tag debated">debated</span> Whether dinosaurs had a syrinx (the bird voice box) at all is unresolved. One fossil syrinx is known, from a Cretaceous bird.' }),
          el('li', { html: '<span class="tag art">artistic</span> Everything else: tone, texture and character are choices made to sound plausible, not findings.' }),
        ]),
        el('p', { class: 'small muted', text: 'The roars in films are built from recordings of living animals — elephants, tigers, alligators, even baby walruses. They are sound design, not palaeontology, and the same is true of the calls here.' }),
      ]),
    );
  }

  function compareText() {
    const near = DINO_IDS.map(id => ({ id, m: avgMass(DINOS[id]) })).sort((a, b) => Math.abs(a.m - mass) - Math.abs(b.m - mass))[0];
    return `At this mass you are close to ${DINOS[near.id].short} (${DINOS[near.id].mass[0]}–${DINOS[near.id].mass[1]} t).`;
  }

  function volumeRow() {
    return el('div', { class: 'sn-vol' }, [
      el('button', {
        class: 'chip', id: 'sn-mute', 'aria-pressed': String(audio.getMuted()),
        onclick: (e) => {
          try {
            audio.ensureAudio();
            const m = !audio.getMuted();
            audio.setMuted(m);
            e.currentTarget.setAttribute('aria-pressed', String(m));
            e.currentTarget.textContent = m ? '🔇 Muted' : '🔊 Sound on';
          } catch (err) { fail(err); }
        },
      }, audio.getMuted() ? '🔇 Muted' : '🔊 Sound on'),
      el('label', { class: 'sn-vol-label' }, [
        el('span', { class: 'small muted', text: 'Volume' }),
        el('input', {
          type: 'range', min: '0', max: '100', value: String(Math.round(audio.getVolume() * 100)),
          'aria-label': 'Volume',
          oninput: (e) => { try { audio.ensureAudio(); audio.setVolume(+e.target.value / 100); } catch {} },
        }),
      ]),
      el('button', { class: 'chip', onclick: () => { audio.stopAllLayers(); render(); syncHeader(); } }, 'Stop all ambience'),
    ]);
  }

  /** Keep the header's ambience button in step with this mixer. */
  function syncHeader() {
    const btn = document.getElementById('sound-toggle');
    if (!btn) return;
    const any = SOUND_NOTES.ambience.some(a => audio.layerOn(a.id));
    btn.setAttribute('aria-pressed', String(any));
    btn.title = `Jungle ambience (${any ? 'on' : 'off'})`;
  }

  function fail(err) {
    const box = wrap.querySelector('.sn-wrap') || wrap;
    let n = wrap.querySelector('.sn-error');
    if (!n) { n = el('p', { class: 'sn-error' }); wrap.prepend(n); }
    n.textContent = 'Sound could not start: ' + (err.message || err);
  }

  render();
  return { show() { render(); } };
}

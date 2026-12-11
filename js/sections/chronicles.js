/**
 * chronicles.js — "The Lost World Chronicles".
 *
 * A story for each dinosaur, told in five beats. The artwork is drawn with
 * code: layered SVG hills, trees and a silhouette of the animal, with the
 * light changing from dawn to dusk as the story advances.
 *
 * Every beat carries an evidence tag, because a story about the past is only
 * as good as its sources: some beats are things fossils show, others are
 * reasoned inference, and the section says which is which.
 */
import * as THREE from 'three';
import { createStage, frameObject } from '../core/stage.js';
import { getModel } from '../core/models.js';
import { DINOS, DINO_IDS } from '../data/dinos.js';
import { el, esc } from '../core/ui.js';
import * as audio from '../core/audio.js';

/** Sky gradients: dawn → morning → midday → afternoon → dusk. */
const SKIES = [
  ['#2d2a4a', '#c76b4e'], ['#4c7aa3', '#e4b183'], ['#5fa3cf', '#dfe9c8'],
  ['#5e86ac', '#e9c68e'], ['#2a3356', '#d4703f'],
];

export function create(container) {
  let species = 'trex', beat = 0, playing = false, timer = 0;
  let silhouetteHost = null, silStage = null, silModel = null, silMixer = null;
  try { species = sessionStorage.getItem('jl-species') || 'trex'; } catch {}
  if (!DINOS[species]) species = 'trex';

  const wrap = el('div', { class: 'wrap ch-wrap' });
  container.append(wrap);

  function render() {
    const d = DINOS[species];
    const s = d.story;
    wrap.innerHTML = '';
    wrap.append(
      el('div', { class: 'kicker' }, [el('span', { class: 'num', text: '3' }), el('span', { text: 'The Lost World Chronicles' })]),
      el('h2', { text: s.title }),
      el('p', { class: 'lede', text: `${d.short} · ${d.when} · ${d.place}` }),
      el('div', { class: 'ch-picker' }, DINO_IDS.map(id => el('button', {
        class: 'chip' + (id === species ? ' on' : ''),
        onclick: () => { species = id; beat = 0; stop(); try { sessionStorage.setItem('jl-species', id); } catch {}; render(); mountSilhouette(); },
      }, DINOS[id].short))),
      scene(d),
      el('div', { class: 'ch-controls' }, [
        el('button', { class: 'btn', id: 'ch-play', onclick: toggle }, playing ? '❚❚ Pause story' : '▶ Play story'),
        el('button', { class: 'btn ghost', onclick: () => { step(-1); stop(); } }, '← Back'),
        el('button', { class: 'btn ghost', onclick: () => { step(1); stop(); } }, 'Next →'),
        el('button', { class: 'btn ghost', onclick: () => { try { audio.ensureAudio(); audio.playCall(species); } catch {} } }, '♪ Its call'),
        speechBtn(),
      ]),
      el('ol', { class: 'ch-beats' }, s.beats.map((b, i) => el('li', { class: 'ch-beat' + (i === beat ? ' on' : '') + (i < beat ? ' past' : ''),
        onclick: () => { beat = i; stop(); render(); mountSilhouette(); } }, [
        el('span', { class: 'ch-time', text: b.time }),
        el('p', { text: b.text }),
        el('span', { class: 'tag ' + b.tag, text: b.tag }),
      ]))),
      el('p', { class: 'legend-tags small' }, [
        el('span', { class: 'tag evidence', text: 'evidence' }), el('span', { text: 'fossils show this' }),
        el('span', { class: 'tag hypothesis', text: 'hypothesis' }), el('span', { text: 'reasoned from living relatives or physics' }),
        el('span', { class: 'tag debated', text: 'debated' }), el('span', { text: 'researchers disagree' }),
      ]),
      el('p', { class: 'small muted', text: 'Stories here stay inside what the fossils and published research support. Where a beat is an interpretation, the tag says so.' }),
      el('div', { class: 'ch-next' }, [
        el('a', { class: 'btn small ghost', href: '#database' }, 'Open the file on ' + d.short),
        el('a', { class: 'btn small ghost', href: '#fossil-lab' }, 'Dig for its fossils'),
      ]),
    );
  }

  /**
   * The illustration is built in layers:
   *   1. a CSS gradient sky that shifts from dawn to dusk as the story advances
   *   2. an SVG of distant hills
   *   3. a live WebGL canvas showing the REAL 3D model, flat black, walking
   *   4. an SVG of near trees in front
   * Using the model itself means the silhouette is always an accurate shape.
   */
  function scene(d) {
    const sky = SKIES[Math.min(beat, SKIES.length - 1)];
    const fig = el('figure', { class: 'ch-figure' });
    const stageBox = el('div', { class: 'ch-stage', style: `background:linear-gradient(180deg, ${sky[0]}, ${sky[1]})` });
    stageBox.innerHTML = `
      <svg class="ch-layer ch-far" viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true">
        <circle cx="${28 + beat * 34}" cy="${beat === 2 ? 20 : 34}" r="6" fill="#ffe9b8" opacity=".92"/>
        <path d="M0 58 L34 42 L62 58 L92 38 L126 60 L160 44 L200 62 L200 100 L0 100 Z" fill="#000" opacity=".2"/>
        <path d="M0 72 L30 60 L58 72 L90 62 L124 76 L158 64 L200 76 L200 100 L0 100 Z" fill="#000" opacity=".28"/>
        ${trees(9, 78, 0.5)}
      </svg>
      <svg class="ch-layer ch-near" viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true">
        ${trees(4, 103, 1.1, 18)}
        <rect width="200" height="100" fill="#0b1a13" opacity="${beat === 4 ? 0.28 : beat === 0 ? 0.14 : 0}"/>
      </svg>`;
    fig.append(stageBox, el('figcaption', { class: 'small muted',
      text: 'The animal is the project\'s own 3D model, shown in silhouette. Skin colour, pattern and exact behaviour are interpretations, not fossil evidence.' }));
    silhouetteHost = stageBox;
    return fig;
  }

  function trees(n, base, scale, offset = 0) {
    let out = '';
    for (let i = 0; i < n; i++) {
      const x = offset + (i * 200) / n + ((i * 37) % 11);
      const h = 16 * scale * (0.7 + ((i * 13) % 7) / 10);
      out += `<path d="M${x} ${base} l${-h * 0.45} ${0} l${h * 0.45} ${-h} l${h * 0.45} ${h} Z" fill="#0d1a10" opacity=".55"/>`;
    }
    return out;
  }

  /** Optional read-aloud using the browser's own speech engine (not an audio file). */
  function speechBtn() {
    if (!('speechSynthesis' in window)) return null;
    return el('button', { class: 'btn ghost', onclick: () => {
      const b = DINOS[species].story.beats[beat];
      try {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(`${b.time}. ${b.text}`);
        u.rate = 0.95;
        speechSynthesis.speak(u);
      } catch {}
    }, title: 'Uses your browser\'s built-in text-to-speech' }, '🔊 Read aloud');
  }

  function step(dir) {
    const n = DINOS[species].story.beats.length;
    beat = (beat + dir + n) % n;
    if (beat === n - 1) window.JL_award?.('naturalist', species, `Finished the ${DINOS[species].short} story`);
    render();
    mountSilhouette();
  }
  function toggle() { playing ? stop() : play(); }
  function play() {
    playing = true;
    render();
    timer = setInterval(() => {
      const n = DINOS[species].story.beats.length;
      if (beat >= n - 1) { stop(); return; }
      step(1);
    }, 7000);
  }
  function stop() {
    playing = false;
    clearInterval(timer);
    try { speechSynthesis?.cancel(); } catch {}
    const b = document.getElementById('ch-play');
    if (b) b.textContent = '▶ Play story';
  }

  /** Build (once) the small WebGL stage that draws the walking silhouette. */
  function mountSilhouette() {
    if (!silhouetteHost) return;
    if (!silStage) {
      silStage = createStage(silhouetteHost, { fov: 16, near: 1, far: 600, alpha: true, exposure: 1 });
      silStage.controls.enabled = false;         // this is a picture, not a toy
      silStage.onFrame((dt) => silMixer?.update(dt));
      silStage.start();
    } else {
      silhouetteHost.prepend(silStage.canvas);   // move the canvas into the new figure
      silStage.resize();
    }
    setSilhouetteSpecies();
  }

  function setSilhouetteSpecies() {
    if (!silStage) return;
    if (silModel) silStage.scene.remove(silModel);
    const m = getModel(species);
    silModel = m.object;
    silMixer = m.mixer;
    m.walk?.play();
    // flat black: a silhouette needs no lighting at all
    silModel.traverse(o => { if (o.isMesh) o.material = new THREE.MeshBasicMaterial({ color: '#0d1710' }); });
    silModel.rotation.y = Math.PI;               // face left, into the scene
    silStage.scene.add(silModel);
    silStage.resize();
    frameObject(silStage.camera, silStage.controls, silModel, { azimuth: Math.PI / 2, elevation: 0.05, zoom: 1.5 });
    silStage.camera.position.y += 0.02 * silStage.camera.position.length();
  }

  render();
  mountSilhouette();
  return {
    show() {
      let want = null;
      try { want = sessionStorage.getItem('jl-species'); } catch {}
      if (want && DINOS[want] && want !== species) { species = want; beat = 0; render(); mountSilhouette(); }
      silStage?.start();
      silStage?.resize();
    },
    hide() { stop(); silStage?.stop(); },
    destroy() { stop(); silStage?.dispose(); },
  };
}

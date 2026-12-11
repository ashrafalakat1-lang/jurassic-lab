/**
 * sizelab.js — compare dinosaurs with each other and with a person.
 *
 * The view uses an ORTHOGRAPHIC camera on purpose. With a normal (perspective)
 * camera, whichever animal stands nearer looks bigger, which would make the
 * comparison dishonest. Orthographic projection removes that: equal sizes
 * really do look equal, which is how scale drawings work in science.
 *
 * Behind the animals is a grid ruled every metre, and a 1.75 m human figure
 * built from code gives an instant reference.
 */
import * as THREE from 'three';
import { createStage, addDaylight, QUALITY } from '../core/stage.js';
import { getModel, measure } from '../core/models.js';
import { DINOS, DINO_IDS } from '../data/dinos.js';
import { el, esc, metres, showError } from '../core/ui.js';

const HUMAN_H = 1.75;

export function create(container) {
  let stage, picked = ['trex', 'velociraptor'], models = new Map(), mixers = [], showHuman = true, side = true;

  const view = el('div', { class: 'sl-view' });
  const panel = el('aside', { class: 'sl-panel' });
  container.append(view, panel);

  try {
    stage = createStage(view, { ortho: true, viewHeight: 20, near: -500, far: 1000, fog: null, exposure: 1.0 });
    stage.scene.background = new THREE.Color('#121f18');
    stage.controls.enableRotate = false;      // a scale drawing should stay square-on
    stage.controls.enablePan = true;
    stage.controls.screenSpacePanning = true;
  } catch (err) { showError(container, err, () => location.reload()); return {}; }

  const lights = addDaylight(stage.scene, { span: 40, intensity: 2.4, sun: '#fff0d8', sky: '#e8eef3', ground: '#5d5a44', dir: [0.5, 1.1, 1.2] });
  lights.hemi.intensity = 1.3;

  /* ---------- the ruled backdrop ---------- */
  const grid = new THREE.Group();
  stage.scene.add(grid);
  function buildGrid(maxH, maxW) {
    grid.clear();
    const lines = [], majors = [];
    const top = Math.ceil(maxH) + 2, x0 = -4, x1 = Math.ceil(maxW) + 4;
    // a line every metre, a brighter one every five
    for (let y = 0; y <= top; y++) {
      const arr = y % 5 === 0 ? majors : lines;
      arr.push(x0, y, -3, x1, y, -3);
    }
    for (let x = x0; x <= x1; x++) {
      const arr = x % 5 === 0 ? majors : lines;
      arr.push(x, 0, -3, x, top, -3);
    }
    const mk = (pts, colour, opacity) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: colour, transparent: true, opacity }));
    };
    grid.add(mk(lines, '#2f4a3a', 0.5), mk(majors, '#5d8f76', 0.85));
    // ground plane so the animals cast shadows onto something
    const floor = new THREE.Mesh(new THREE.PlaneGeometry((x1 - x0) + 20, 60),
      new THREE.MeshStandardMaterial({ color: '#1b3024', roughness: 1 }));
    floor.position.x = (x0 + x1) / 2;
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    grid.add(floor);
  }

  /** A simple human figure, 1.75 m tall, built from boxes and cylinders. */
  function makeHuman() {
    const g = new THREE.Group();
    const skin = new THREE.MeshStandardMaterial({ color: '#e8b98f', roughness: .9, flatShading: true });
    const cloth = new THREE.MeshStandardMaterial({ color: '#ff7a3d', roughness: .95, flatShading: true });
    const dark = new THREE.MeshStandardMaterial({ color: '#2d3b4a', roughness: .95, flatShading: true });
    const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
    add(new THREE.SphereGeometry(0.105, 12, 10), skin, 0, 1.62, 0);
    add(new THREE.CapsuleGeometry(0.115, 0.42, 4, 10), cloth, 0, 1.24, 0);
    for (const s of [-1, 1]) {
      add(new THREE.CapsuleGeometry(0.045, 0.46, 3, 8), skin, 0, 1.2, s * 0.17);
      add(new THREE.CapsuleGeometry(0.06, 0.68, 3, 8), dark, 0, 0.47, s * 0.08);
    }
    g.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
    g.userData.label = 'Adult human, 1.75 m';
    return g;
  }
  const human = makeHuman();
  stage.scene.add(human);

  /* ---------- labels drawn as HTML over the canvas ---------- */
  const labelLayer = el('div', { class: 'sl-labels' });
  view.append(labelLayer);

  function layout() {
    // remove old models
    for (const [, m] of models) stage.scene.remove(m.object);
    models.clear(); mixers = [];
    labelLayer.innerHTML = '';

    const list = picked.filter(id => DINOS[id]);
    const dims = list.map(id => measure(id));
    const tallest = Math.max(...dims.map(d => d.height), showHuman ? HUMAN_H : 0, 2);

    // Lay the animals out left to right like a museum scale chart. Each model
    // has its own origin, so we shift by -min.x to put its nose/tail on the
    // cursor exactly.
    const gap = Math.max(tallest * 0.1, 0.9);
    let cursor = 0;
    const spans = [];
    list.forEach((id, i) => {
      const m = getModel(id);
      m.walk?.play();
      m.object.position.set(cursor - dims[i].min.x, 0, 0);
      stage.scene.add(m.object);
      models.set(id, m);
      mixers.push(m.mixer);
      spans.push({ id, x0: cursor, x1: cursor + dims[i].length, h: dims[i].height });
      cursor += dims[i].length + gap;
    });
    human.visible = showHuman;
    if (showHuman) {
      human.position.set(cursor + 0.4, 0, 0);
      cursor += 0.9 + gap;
    }

    const totalW = Math.max(cursor - gap, 2);

    // Fit the whole chart: the view must be tall enough for the tallest animal
    // AND wide enough for the whole row, so we convert width into height
    // using the canvas aspect ratio.
    const aspect = Math.max((view.clientWidth || 1) / (view.clientHeight || 1), 0.4);
    const pad = aspect < 1.1 ? 2 : 5;          // less waste on narrow screens
    const vh = Math.max((totalW + pad) / aspect, tallest + 2) * 1.06;
    const midX = totalW / 2;
    buildGrid(vh, totalW);            // the grid fills the view, like graph paper
    stage.camera.userData.viewHeight = vh;
    stage.camera.position.set(midX, vh * 0.44, 60);
    stage.controls.target.set(midX, vh * 0.44, 0);
    stage.camera.zoom = 1;
    stage.resize();
    stage.controls.update();

    // HTML labels, positioned each frame from the 3D positions
    const mk = (text, sub) => {
      const n = el('div', { class: 'sl-label' }, [el('b', { text }), sub ? el('span', { text: sub }) : null]);
      labelLayer.append(n);
      return n;
    };
    labelTargets = spans.map((s, i) => ({
      node: mk(DINOS[s.id].short, `${metres(DINOS[s.id].length)} long · ${metres(DINOS[s.id].height)} tall`),
      pos: new THREE.Vector3((s.x0 + s.x1) / 2, s.h + vh * (i % 2 ? 0.1 : 0.035), 0),
    }));
    if (showHuman) labelTargets.push({ node: mk('Human', '1.75 m'), pos: new THREE.Vector3(human.position.x, HUMAN_H + vh * 0.16, 0) });
    // a ruler up the left edge: 0 m, 5 m, 10 m …
    for (let m = 0; m <= Math.ceil(vh); m += 5) {
      const n = el('div', { class: 'sl-label sl-rule' }, el('b', { text: m + ' m' }));
      labelLayer.append(n);
      labelTargets.push({ node: n, pos: new THREE.Vector3(-1.4, m, 0) });
    }

    renderPanel();
  }

  let labelTargets = [];
  const v = new THREE.Vector3();
  stage.onFrame((dt) => {
    mixers.forEach(m => m.update(dt));
    const r = stage.canvas.getBoundingClientRect();
    for (const t of labelTargets) {
      v.copy(t.pos).project(stage.camera);
      let x = (v.x * 0.5 + 0.5) * r.width;
      const y = (-v.y * 0.5 + 0.5) * r.height;
      // keep labels inside the canvas instead of letting them hang off the edge
      const half = t.node.offsetWidth / 2;
      x = Math.max(half + 4, Math.min(r.width - half - 4, x));
      t.node.style.transform = `translate(${x}px, ${y}px)`;
      t.node.style.opacity = (v.x > -1.1 && v.x < 1.1 && v.y > -1.1 && v.y < 1.1) ? '1' : '0';
    }
  });

  /* ---------- the control panel ---------- */
  function renderPanel() {
    panel.innerHTML = '';
    const list = picked.filter(id => DINOS[id]);
    panel.append(
      el('div', { class: 'kicker' }, [el('span', { class: 'num', text: '5' }), el('span', { text: 'Dinosaur Size Lab' })]),
      el('h2', { text: 'How big, really?' }),
      el('p', { class: 'small muted', text: 'Pick up to four animals. The view is a true scale drawing: no perspective, so sizes can be compared directly.' }),
      el('div', { class: 'sl-pick' }, DINO_IDS.map(id => el('button', {
        class: 'chip' + (picked.includes(id) ? ' on' : ''),
        onclick: () => {
          if (picked.includes(id)) picked = picked.filter(x => x !== id);
          else { picked = [...picked, id]; if (picked.length > 4) picked.shift(); }
          if (!picked.length) picked = [id];
          window.JL_award?.('measurer', id, `Measured ${DINOS[id].short}`);
          layout();
        },
      }, DINOS[id].short))),
      el('div', { class: 'sl-toggles' }, [
        el('button', { class: 'chip' + (showHuman ? ' on' : ''), 'aria-pressed': String(showHuman),
          onclick: () => { showHuman = !showHuman; layout(); } }, 'Show human'),
        el('button', { class: 'chip', onclick: () => { stage.camera.zoom *= 1.25; stage.camera.updateProjectionMatrix(); } }, 'Zoom in'),
        el('button', { class: 'chip', onclick: () => { stage.camera.zoom /= 1.25; stage.camera.updateProjectionMatrix(); } }, 'Zoom out'),
        el('button', { class: 'chip', onclick: () => layout() }, 'Reset'),
      ]),
      el('table', { class: 'sl-table stack' }, [
        el('thead', {}, el('tr', {}, ['Animal', 'Length', 'Height', 'Mass estimate', 'Vs human'].map(h => el('th', { text: h })))),
        el('tbody', {}, list.map(id => {
          const d = DINOS[id];
          return el('tr', {}, [
            el('td', { text: d.short }),
            el('td', { text: metres(d.length) }),
            el('td', { text: metres(d.height) }),
            el('td', { text: d.mass[1] < 1 ? `${Math.round(d.mass[0] * 1000)}–${Math.round(d.mass[1] * 1000)} kg` : `${d.mass[0]}–${d.mass[1]} t` }),
            el('td', { text: `${(d.height / HUMAN_H).toFixed(1)}× taller` }),
          ]);
        })),
      ]),
      el('h3', { text: 'Mass is an estimate, not a measurement' }),
      el('p', { class: 'small muted', text: 'Nobody has weighed a dinosaur. Mass is worked out by building a body around the skeleton and assuming a density, so different studies get different answers. The bars below show the published range — the width of the bar is the uncertainty.' }),
      el('div', { class: 'sl-bars' }, list.map(id => {
        const d = DINOS[id];
        const max = Math.max(...list.map(x => DINOS[x].mass[1]), 1);
        const l = (d.mass[0] / max) * 100, r = (d.mass[1] / max) * 100;
        return el('div', { class: 'sl-bar-row' }, [
          el('span', { class: 'sl-bar-name small', text: d.short }),
          el('span', { class: 'sl-bar-track' }, el('span', { class: 'sl-bar-fill', style: `left:${l}%;width:${Math.max(r - l, 1.5)}%` })),
          el('span', { class: 'sl-bar-val small muted', text: d.mass[1] < 1 ? `${Math.round(d.mass[0] * 1000)}–${Math.round(d.mass[1] * 1000)} kg` : `${d.mass[0]}–${d.mass[1]} t` }),
        ]);
      })),
      el('h3', { text: 'What is known, what is estimated' }),
      el('ul', { class: 'sl-notes' }, [
        el('li', { html: '<span class="tag evidence">known</span> Individual bone lengths, measured directly from the fossil.' }),
        el('li', { html: '<span class="tag hypothesis">reconstructed</span> Total body length, where missing bones are filled in from relatives.' }),
        el('li', { html: '<span class="tag debated">estimated</span> Body mass and standing height, which depend on the model used.' }),
      ]),
      el('p', { class: 'small muted', text: list.map(id => `${DINOS[id].short}: ${DINOS[id].lengthNote}`).join(' ') }),
    );
  }

  layout();
  return {
    show() { stage.start(); stage.resize(); layout(); },
    hide() { stage.stop(); },
    destroy() { stage.dispose(); },
  };
}

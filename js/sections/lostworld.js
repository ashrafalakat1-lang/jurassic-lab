/**
 * lostworld.js — the explorable 3D environment.
 *
 * What happens here:
 *   • A 320 m landscape is generated from a maths function (no heightmap image):
 *     rolling hills, a carved river channel, a lake basin and a volcanic ridge.
 *   • Trees, ferns, cycads and rocks are scattered with InstancedMesh, with
 *     density driven by which zone each point falls in.
 *   • Dinosaurs walk along looping paths, animated by their GLB walk clip.
 *   • Fifteen discovery points are hidden across five zones. Finding one
 *     explains a piece of palaeo-ecology and stamps your passport.
 *
 * Controls: drag to look, scroll/pinch to zoom, W A S D or arrows to walk,
 * on-screen pad on touch devices, and zone buttons to travel instantly.
 */
import * as THREE from 'three';
import { createStage, addDaylight, QUALITY } from '../core/stage.js';
import { makeGround, scatter, makeWater, makeVolcano, makeMotes, makeSky, rng } from '../core/nature.js';
import { getModel } from '../core/models.js';
import { DINOS } from '../data/dinos.js';
import { el, esc, showError } from '../core/ui.js';
import * as audio from '../core/audio.js';

const SIZE = 320;                       // world is SIZE × SIZE metres
const WATER = -2.6;

/* ---------- the landscape, as a function ---------- */
const riverZ = (x) => Math.sin(x * 0.014) * 34 + Math.sin(x * 0.041) * 9;

/** Smooth 0→1 ramp, used to blend landforms into each other without seams. */
const ramp = (t) => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c); };

function height(x, z) {
  // Rolling hills, always above the water line so the land never floods.
  let h = 7 + Math.sin(x * 0.033) * 1.6 + Math.cos(z * 0.027) * 1.9 + Math.sin((x + z) * 0.016) * 2.2;
  h += Math.max(0, (x + z) * 0.010) * 1.2;                       // ground rises to the north-east
  const dv = Math.hypot(x + 118, z - 112);                       // volcanic apron
  h += Math.pow(Math.max(0, 1 - dv / 90), 2) * 10;
  // River and lake are blended IN at a fixed bed depth, rather than subtracted,
  // so they are reliably below the water line wherever they run.
  const river = ramp(1 - Math.abs(z - riverZ(x)) / 24);
  h = h * (1 - river) + (-4.4) * river;
  const lake = ramp(1 - Math.hypot(x - 96, z + 86) / 44);
  h = h * (1 - lake) + (-6.4) * lake;
  return h;
}

/* ---------- zones ---------- */
const ZONES = [
  { id: 'river',   name: 'River valley',   at: [-10, 20],   colour: '#78c6d6', about: 'Fast water, sandbars and mud. Most dinosaur fossils come from places like this, because floods bury bodies quickly.' },
  { id: 'prairie', name: 'Fern prairie',   at: [70, 60],    about: 'Open ground thick with ferns and horsetails. There was no grass in the Mesozoic — grasses only became common long after the dinosaurs.', colour: '#8fbf5a' },
  { id: 'forest',  name: 'Conifer forest', at: [-80, -40],  about: 'Tall araucaria-like conifers. This is the canopy that giant sauropods fed in, twelve metres up.', colour: '#4f7a33' },
  { id: 'lake',    name: 'Lakeshore',      at: [96, -86],   about: 'Still water and soft mud. Footprints set here, dried and were buried — which is why trackways survive.', colour: '#5fb0a8' },
  { id: 'volcano', name: 'Ash ridge',      at: [-108, 96],  about: 'Volcanic ash falls bury landscapes in hours and contain crystals that can be dated precisely. Ash layers are how we know a fossil\'s age.', colour: '#ff7a3d' },
];

/* ---------- discovery points ---------- */
const FINDS = [
  { id: 'f1',  zone: 'river',   at: [-18, 34],  title: 'Fossil-rich riverbank', tag: 'evidence', text: 'A cut bank exposes layered sandstone. Rivers bury bones fast and keep them away from scavengers, so floodplain rock is where most dinosaur skeletons are found.' },
  { id: 'f2',  zone: 'river',   at: [30, 44],   title: 'Trackway in the mud', tag: 'evidence', text: 'Three-toed prints in a straight line. Measuring the stride and the hip height lets you calculate how fast the animal was moving — a fossil you can do arithmetic with.' },
  { id: 'f3',  zone: 'river',   at: [-52, 8],   title: 'Horsetail thicket', tag: 'evidence', text: 'Horsetails grew in dense stands along water. They are still alive today, almost unchanged — a living link to the Mesozoic.' },
  { id: 'f4',  zone: 'prairie', at: [64, 72],   title: 'Fern prairie', tag: 'evidence', text: 'Ferns, not grass. Grasslands did not exist yet, so plant-eaters cropped ferns, cycads and low conifer branches instead.' },
  { id: 'f5',  zone: 'prairie', at: [104, 38],  title: 'Cycad stand', tag: 'evidence', text: 'Cycads look like palms but are far older. Their tough, toxic leaves suggest plant-eaters needed strong guts and slow digestion.' },
  { id: 'f6',  zone: 'prairie', at: [44, 96],   title: 'Browse line', tag: 'hypothesis', text: 'Foliage stripped to a clean height. In modern parks this tells you how tall the biggest browser is; the same reasoning is used for sauropod habitats.' },
  { id: 'f7',  zone: 'forest',  at: [-74, -52], title: 'Araucaria canopy', tag: 'evidence', text: 'Monkey-puzzle relatives dominated Jurassic forests. Fossilised araucaria cones and wood are common in the Morrison Formation.' },
  { id: 'f8',  zone: 'forest',  at: [-110, -18],title: 'Fallen log, petrified', tag: 'evidence', text: 'Minerals seep into wood and replace it cell by cell. The result keeps the grain — and sometimes the growth rings, which record ancient seasons.' },
  { id: 'f9',  zone: 'forest',  at: [-44, -84], title: 'Nesting ground', tag: 'debated', text: 'Clustered nest mounds have been found for several dinosaurs, implying colonies. How much parental care they gave is still argued.' },
  { id: 'f10', zone: 'lake',    at: [92, -74],  title: 'Mud flat', tag: 'evidence', text: 'Fine mud takes a crisp impression. Skin textures, footprints and even raindrop marks have been preserved in sediment like this.' },
  { id: 'f11', zone: 'lake',    at: [118, -104],title: 'Shed teeth', tag: 'evidence', text: 'Predatory dinosaurs replaced teeth continuously, so shed crowns litter feeding sites. They are the most common theropod fossil of all.' },
  { id: 'f12', zone: 'lake',    at: [62, -96],  title: 'Freshwater life', tag: 'evidence', text: 'Turtles, crocodile relatives, fish and amphibians shared these waters. Many of these groups survived the extinction that removed the dinosaurs.' },
  { id: 'f13', zone: 'volcano', at: [-96, 86],  title: 'Ash fall layer', tag: 'evidence', text: 'A pale band of volcanic ash. Crystals inside it contain radioactive elements that decay at a known rate — this is how fossil ages are measured.' },
  { id: 'f14', zone: 'volcano', at: [-126, 70], title: 'Lava field', tag: 'evidence', text: 'Enormous eruptions happened repeatedly in the Mesozoic. One series, the Deccan Traps, was erupting as the dinosaurs disappeared.' },
  { id: 'f15', zone: 'volcano', at: [-80, 118], title: 'Burnt forest', tag: 'hypothesis', text: 'Charcoal in rock records ancient wildfires. Charcoal is common around the extinction boundary, though how widespread the fires were is debated.' },
];

/** Which dinosaurs walk where. */
const RESIDENTS = [
  { id: 'brachiosaurus', zone: 'forest',  path: [[-80, -40], [-40, -70], [-100, -90]], speed: 1.4 },
  { id: 'triceratops',   zone: 'prairie', path: [[70, 60], [110, 80], [60, 100]], speed: 1.8 },
  { id: 'parasaurolophus', zone: 'river', path: [[10, 30], [-40, 20], [-20, 60]], speed: 2.0 },
  { id: 'stegosaurus',   zone: 'prairie', path: [[40, 40], [90, 30], [70, 10]], speed: 1.5 },
  { id: 'trex',          zone: 'river',   path: [[-70, 40], [-20, 70], [-90, 80]], speed: 2.2 },
  { id: 'spinosaurus',   zone: 'lake',    path: [[96, -70], [130, -95], [80, -110]], speed: 1.9 },
];

export function create(container) {
  let stage, dispose = [], found = new Set();
  try {
    stage = buildWorld(container, (f) => onFind(f), (speciesId) => openSpecies(speciesId));
  } catch (err) {
    showError(container, err, () => location.reload());
    return {};
  }

  /* ---------- HUD ---------- */
  const hud = el('div', { class: 'lw-hud' });
  const zoneBar = el('div', { class: 'lw-zones' },
    ZONES.map(z => el('button', {
      class: 'chip', 'data-zone': z.id,
      onclick: () => { stage.travelTo(z); setZoneInfo(z); },
    }, z.name)));
  const counter = el('div', { class: 'lw-count panel' }, [
    el('b', { id: 'lw-found', text: '0' }), el('span', { text: ` / ${FINDS.length} discoveries` }),
  ]);
  const info = el('aside', { class: 'lw-info panel', hidden: true });
  const hint = el('div', { class: 'lw-hint panel' }, [
    el('p', { class: 'small', html: '<b>Explore.</b> Drag to look · scroll to zoom · <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> to walk. Click a glowing marker to make a discovery, or click a dinosaur to open its file.' }),
    el('button', { class: 'btn small ghost', onclick: () => hint.remove() }, 'Got it'),
  ]);
  hud.append(zoneBar, counter, info, hint);

  // touch movement pad
  if (matchMedia('(pointer: coarse)').matches) {
    const pad = el('div', { class: 'lw-pad' },
      ['up', 'left', 'right', 'down'].map(d => el('button', { class: 'pad ' + d, 'aria-label': 'Walk ' + d }, '')));
    pad.addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (b) stage.setMove(b.classList[1], true); });
    pad.addEventListener('pointerup', () => stage.clearMove());
    pad.addEventListener('pointerleave', () => stage.clearMove());
    pad.addEventListener('pointercancel', () => stage.clearMove());
    hud.append(pad);
  }
  container.append(hud);

  function setZoneInfo(z) {
    hint.remove();
    zoneBar.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c.dataset.zone === z.id));
    info.hidden = false;
    info.innerHTML = `<h3>${esc(z.name)}</h3><p class="muted">${esc(z.about)}</p>`;
  }

  function onFind(f) {
    hint.remove();
    found.add(f.id);
    document.getElementById('lw-found').textContent = String(found.size);
    info.hidden = false;
    info.innerHTML = `<span class="tag ${f.tag}">${f.tag}</span>
      <h3>${esc(f.title)}</h3><p>${esc(f.text)}</p>
      <p class="muted small">Zone: ${esc(ZONES.find(z => z.id === f.zone).name)}</p>`;
    window.JL_award?.('explorer', f.id, `Discovery ${found.size} of ${FINDS.length}: ${f.title}`);
    if (found.size === FINDS.length) {
      info.innerHTML += `<p class="small"><b>Every discovery found.</b> Head to the Challenge to test what you learned.</p>`;
    }
  }

  function openSpecies(id) {
    hint.remove();
    const d = DINOS[id];
    info.hidden = false;
    info.innerHTML = `<h3>${esc(d.name)}</h3><p class="muted small">${esc(d.when)} · ${esc(d.diet)}</p>
      <p>${esc(d.blurb)}</p>
      <a class="btn small" href="#database">Open full file</a>`;
    // the database section reads this to preselect the species
    sessionStorage.setItem?.('jl-species', id);
  }

  return {
    show() { stage.start(); },
    hide() { stage.stop(); },
    destroy() { stage.dispose(); dispose.forEach(f => f()); },
  };
}

/* ====================================================================== */

function buildWorld(container, onFind, onSpecies) {
  const stage = createStage(container, {
    fov: 58, near: 0.5, far: 1200,
    fog: ['#c6d2c0', 65, 310],
    exposure: 1.2,
  });
  const { scene, camera, controls } = stage;

  scene.add(makeSky(600, '#3a6c93', '#e3b57f'));
  const lights = addDaylight(scene, { span: 95, intensity: 3.0, sun: '#ffe6c0', sky: '#dce8f2', ground: '#5c6440', dir: [-0.7, 1.2, 0.5] });
  lights.hemi.intensity = 1.05;

  // ground
  const ground = makeGround(SIZE, QUALITY.low ? 90 : 150, height,
    { low: '#44682c', high: '#7d8c48', rock: '#8a7855', sand: '#b7a173' });
  scene.add(ground);

  // water: river + lake share one big transparent sheet at the water level
  const water = makeWater(SIZE, SIZE, WATER, { colour: '#2f6f78', opacity: 0.84 });
  scene.add(water.mesh);
  stage.onFrame((dt, t) => water.update(t));

  // volcano, placed beyond the play area
  const volcano = makeVolcano(92, 68);
  volcano.group.position.set(-168, 6, 168);
  scene.add(volcano.group);
  stage.onFrame((dt, t) => volcano.update(t));

  // which zone is a point in? (nearest zone centre)
  const zoneAt = (x, z) => ZONES.reduce((best, zo) => {
    const d = Math.hypot(x - zo.at[0], z - zo.at[1]);
    return d < best.d ? { d, zo } : best;
  }, { d: 1e9, zo: ZONES[0] }).zo.id;

  const half = SIZE / 2 - 8;
  const inWater = (x, z) => height(x, z) < WATER + 0.6;

  // Scatter plants. Each callback picks a random spot and rejects bad ones
  // (under water, or in a zone where that plant does not belong).
  const place = (allow) => (i, r) => {
    const x = (r() * 2 - 1) * half, z = (r() * 2 - 1) * half;
    if (inWater(x, z)) return null;
    if (!allow(zoneAt(x, z), x, z)) return null;
    return { x, z };
  };
  scene.add(scatter('conifer', 190, place(zo => zo === 'forest' || (zo === 'river' && Math.random() > 0.6)), height, { seed: 11 }));
  scene.add(scatter('treefern', 150, place(zo => zo !== 'volcano'), height, { seed: 23 }));
  scene.add(scatter('cycad', 120, place(zo => zo === 'prairie' || zo === 'river'), height, { seed: 31 }));
  scene.add(scatter('fern', 520, place(zo => zo !== 'volcano'), height, { seed: 47 }));
  scene.add(scatter('rock', 110, place(() => true), height, { seed: 59 }));

  const motes = makeMotes(220, 120, 16);
  scene.add(motes.points);
  stage.onFrame((dt, t) => motes.update(t));

  /* ---------- discovery markers ---------- */
  const markerGeo = new THREE.OctahedronGeometry(0.9, 0);
  const markerMat = new THREE.MeshStandardMaterial({ color: '#ffd27a', emissive: '#ff8a2a', emissiveIntensity: 1.5, flatShading: true });
  const markers = [];
  for (const f of FINDS) {
    const m = new THREE.Mesh(markerGeo, markerMat.clone());
    m.position.set(f.at[0], height(f.at[0], f.at[1]) + 2.4, f.at[1]);
    m.userData.find = f;
    m.castShadow = true;
    scene.add(m);
    // a soft halo so markers read from a distance
    const halo = new THREE.Mesh(new THREE.RingGeometry(1.4, 2.4, 18), new THREE.MeshBasicMaterial({ color: '#ffb155', transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
    halo.rotation.x = -Math.PI / 2;
    halo.position.set(m.position.x, height(f.at[0], f.at[1]) + 0.15, m.position.z);
    scene.add(halo);
    m.userData.halo = halo;
    markers.push(m);
  }
  stage.onFrame((dt, t) => {
    for (const m of markers) {
      m.rotation.y = t * 0.9;
      m.position.y = height(m.position.x, m.position.z) + 2.4 + Math.sin(t * 1.6 + m.position.x) * 0.25;
      if (m.userData.done) continue;
      m.userData.halo.scale.setScalar(1 + Math.sin(t * 2 + m.position.z) * 0.12);
    }
  });

  /* ---------- roaming dinosaurs ---------- */
  const residents = [];
  const budget = QUALITY.low ? 4 : RESIDENTS.length;
  for (const r of RESIDENTS.slice(0, budget)) {
    const { object, mixer, walk } = getModel(r.id);
    walk?.play();
    object.userData.species = r.id;
    object.traverse(o => { if (o.isMesh) o.userData.species = r.id; });
    // curve through the patrol points, looping
    const pts = r.path.map(([x, z]) => new THREE.Vector3(x, 0, z));
    const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
    object.userData.curve = curve;
    object.userData.u = Math.random();
    object.userData.speed = r.speed / curve.getLength();
    object.userData.stepPhase = 0;
    scene.add(object);
    residents.push({ object, mixer, data: r });
  }
  const up = new THREE.Vector3(0, 1, 0), p0 = new THREE.Vector3(), p1 = new THREE.Vector3();
  stage.onFrame((dt) => {
    for (const r of residents) {
      const o = r.object, u = o.userData;
      u.u = (u.u + u.speed * dt) % 1;
      u.curve.getPointAt(u.u, p0);
      u.curve.getPointAt((u.u + 0.01) % 1, p1);
      o.position.set(p0.x, height(p0.x, p0.z), p0.z);
      // models face +x, so yaw is measured from that axis
      o.rotation.y = Math.atan2(p1.x - p0.x, p1.z - p0.z) - Math.PI / 2;
      r.mixer.update(dt);
      // a footstep sound when the animal is close and the cycle comes round
      u.stepPhase += dt * r.data.speed * 0.9;
      if (u.stepPhase > 1) {
        u.stepPhase = 0;
        const dist = camera.position.distanceTo(o.position);
        if (dist < 55 && audio.isReady()) {
          const mass = (DINOS[r.data.id].mass[0] + DINOS[r.data.id].mass[1]) / 2;
          audio.playFootstep(mass, { gain: 0.5 * (1 - dist / 55) });
        }
      }
    }
  });

  /* ---------- camera: orbit around a walking focus point ---------- */
  const focus = new THREE.Vector3(ZONES[0].at[0], 0, ZONES[0].at[1]);
  controls.minDistance = 6;
  controls.maxDistance = 95;
  controls.maxPolarAngle = Math.PI * 0.49;    // never go under the ground
  controls.target.copy(focus);
  camera.position.set(focus.x + 20, 9, focus.z + 20);

  const move = { up: false, down: false, left: false, right: false };
  const KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
  const kd = (e) => { const k = KEYS[e.code]; if (k && !e.metaKey && !e.ctrlKey) { move[k] = true; e.preventDefault(); } };
  const ku = (e) => { const k = KEYS[e.code]; if (k) move[k] = false; };
  addEventListener('keydown', kd); addEventListener('keyup', ku);

  const fwd = new THREE.Vector3(), right = new THREE.Vector3();
  let travel = null;
  stage.onFrame((dt) => {
    if (travel) {   // smooth flight to a zone
      travel.t = Math.min(1, travel.t + dt / 1.1);
      const e = 1 - Math.pow(1 - travel.t, 3);
      focus.lerpVectors(travel.from, travel.to, e);
      if (travel.t >= 1) travel = null;
    } else {
      const speed = 22 * dt;
      fwd.subVectors(controls.target, camera.position).setY(0).normalize();
      right.crossVectors(fwd, up).normalize();
      if (move.up) focus.addScaledVector(fwd, speed);
      if (move.down) focus.addScaledVector(fwd, -speed);
      if (move.left) focus.addScaledVector(right, -speed);
      if (move.right) focus.addScaledVector(right, speed);
      focus.x = THREE.MathUtils.clamp(focus.x, -half, half);
      focus.z = THREE.MathUtils.clamp(focus.z, -half, half);
    }
    focus.y = Math.max(height(focus.x, focus.z), WATER) + 1.6;
    // move the orbit target to the focus, carrying the camera with it
    const delta = focus.clone().sub(controls.target);
    controls.target.copy(focus);
    camera.position.add(delta);
    // keep the camera above the ground
    const minY = height(camera.position.x, camera.position.z) + 2.5;
    if (camera.position.y < minY) camera.position.y = minY;
  });

  /* ---------- clicking ---------- */
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downAt = null;
  stage.canvas.addEventListener('pointerdown', e => { downAt = { x: e.clientX, y: e.clientY }; });
  stage.canvas.addEventListener('pointerup', (e) => {
    if (!downAt || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 6) return;   // a drag, not a click
    const r = stage.canvas.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(pointer, camera);
    const hits = ray.intersectObjects([...markers, ...residents.map(x => x.object)], true);
    if (!hits.length) return;
    const obj = hits[0].object;
    if (obj.userData.find) {
      if (!obj.userData.done) {
        obj.userData.done = true;
        obj.material.color.set('#8fd16a');
        obj.material.emissive.set('#3f8a2a');
        obj.userData.halo.material.opacity = 0.12;
      }
      onFind(obj.userData.find);
    } else {
      let o = obj;
      while (o && !o.userData.species) o = o.parent;
      if (o) onSpecies(o.userData.species);
    }
  });

  // Add ?debug to the URL to inspect the scene from the console, e.g.
  //   JL_debug.markers[0].position
  if (location.search.includes('debug')) window.JL_debug = { stage, scene, camera, markers, residents, height };

  stage.travelTo = (zone) => {
    travel = { t: 0, from: focus.clone(), to: new THREE.Vector3(zone.at[0], 0, zone.at[1]) };
  };
  stage.setMove = (dir, on) => { if (dir in move) move[dir] = on; };
  stage.clearMove = () => Object.keys(move).forEach(k => move[k] = false);
  const origDispose = stage.dispose;
  stage.dispose = () => { removeEventListener('keydown', kd); removeEventListener('keyup', ku); origDispose(); };
  return stage;
}

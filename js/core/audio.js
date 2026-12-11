/**
 * audio.js — the sound engine, built with the Web Audio API.
 *
 * WHERE THESE SOUNDS COME FROM
 * ----------------------------
 * Every sound in Jurassic Lab is SYNTHESISED BY THIS CODE at the moment you
 * press play: oscillators, filtered noise and envelopes. There are no audio
 * files in this project, no sampled recordings and no AI-generated audio.
 * The code is original work for this project, so the licence is ours (CC0).
 *
 * Nobody has ever recorded a dinosaur. The animal calls here are ARTISTIC
 * RECONSTRUCTIONS shaped by published hypotheses (see js/data/content.js for
 * the reasoning and sources behind each one) — not evidence.
 *
 * Nothing plays until the visitor presses a button: browsers block audio until
 * a real click anyway, and we never start an AudioContext before that.
 */

let ctx = null;            // the AudioContext (created on first user gesture)
let master = null;         // master volume
let ambienceBus = null;    // all background layers
const layers = new Map();  // name -> { gain, nodes[], on }
let muted = false, volume = 0.7;
const listeners = new Set();

export const isReady = () => !!ctx;
export const onAudioChange = (fn) => listeners.add(fn);
const emit = () => listeners.forEach(f => f(state()));
export const state = () => ({ ready: !!ctx, muted, volume, layers: [...layers].map(([n, l]) => [n, l.on]) });

/** Create the AudioContext. MUST be called from inside a click handler. */
export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) throw new Error('This browser has no Web Audio support, so sound is unavailable.');
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : volume;
  master.connect(ctx.destination);
  ambienceBus = ctx.createGain();
  ambienceBus.gain.value = 0.9;
  ambienceBus.connect(master);
  emit();
  return ctx;
}

export function setVolume(v) {
  volume = Math.max(0, Math.min(1, v));
  if (master) master.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.05);
  emit();
}
export function setMuted(m) {
  muted = m;
  if (master) master.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.05);
  emit();
}
export const getVolume = () => volume;
export const getMuted = () => muted;

/* ---------- building blocks ---------- */

/** A looping buffer of white noise (the raw material for wind, rain, water). */
let noiseBuf = null;
function noise() {
  if (!noiseBuf) {
    const n = ctx.sampleRate * 3;
    noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    // "brown-ish" noise: smoother and deeper than pure white noise
    let last = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf; src.loop = true; src.start();
  return src;
}

/** Slow random wobble applied to a parameter — makes loops feel alive. */
function lfo(param, { rate = 0.1, depth = 1, base = 0 }) {
  const osc = ctx.createOscillator(); osc.frequency.value = rate;
  const g = ctx.createGain(); g.gain.value = depth;
  osc.connect(g); g.connect(param);
  param.value = base;
  osc.start();
  return [osc, g];
}

const env = (param, t, pts) => { // pts: [[timeOffset, value], …] ramped
  param.cancelScheduledValues(t); param.setValueAtTime(pts[0][1], t);
  for (let i = 1; i < pts.length; i++) param.linearRampToValueAtTime(pts[i][1], t + pts[i][0]);
};

/* ---------- ambience layers ---------- */

const LAYER_BUILDERS = {
  /** Wind: noise through a sweeping low-pass filter. */
  wind(out) {
    const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'lowpass'; f.frequency.value = 420; f.Q.value = 0.8;
    g.gain.value = 0.5;
    n.connect(f); f.connect(g); g.connect(out);
    const a = lfo(f.frequency, { rate: 0.07, depth: 260, base: 480 });
    const b = lfo(g.gain, { rate: 0.05, depth: 0.22, base: 0.45 });
    return [n, ...a, ...b];
  },
  /** River: brighter band-passed noise, like water over stones. */
  river(out) {
    const n = noise(), f = ctx.createBiquadFilter(), hp = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 0.6;
    hp.type = 'highpass'; hp.frequency.value = 600;
    g.gain.value = 0.3;
    n.connect(hp); hp.connect(f); f.connect(g); g.connect(out);
    const a = lfo(f.frequency, { rate: 0.23, depth: 420, base: 1500 });
    return [n, ...a];
  },
  /** Rain: hiss plus individual droplet ticks. */
  rain(out) {
    const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'highpass'; f.frequency.value = 1100;
    g.gain.value = 0.32;
    n.connect(f); f.connect(g); g.connect(out);
    const drops = setInterval(() => {
      if (!ctx || ctx.state !== 'running') return;
      const t = ctx.currentTime, o = ctx.createOscillator(), dg = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(900 + Math.random() * 1800, t);
      o.frequency.exponentialRampToValueAtTime(400, t + 0.06);
      env(dg.gain, t, [[0, 0], [0.004, 0.08], [0.09, 0]]);
      o.connect(dg); dg.connect(out); o.start(t); o.stop(t + 0.1);
    }, 110);
    return [n, { stop() { clearInterval(drops); } }];
  },
  /** Jungle: insect shimmer plus occasional distant animal calls. */
  jungle(out) {
    const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'bandpass'; f.frequency.value = 5200; f.Q.value = 7;
    g.gain.value = 0.12;
    n.connect(f); f.connect(g); g.connect(out);
    const trill = lfo(g.gain, { rate: 7.5, depth: 0.07, base: 0.1 });
    const chirps = setInterval(() => {
      if (!ctx || ctx.state !== 'running' || Math.random() > 0.55) return;
      const t = ctx.currentTime + Math.random() * 0.4;
      const o = ctx.createOscillator(), cg = ctx.createGain(), pan = ctx.createStereoPanner?.();
      o.type = 'triangle';
      const base = 1800 + Math.random() * 2200;
      o.frequency.setValueAtTime(base, t);
      o.frequency.linearRampToValueAtTime(base * (0.7 + Math.random() * 0.6), t + 0.18);
      env(cg.gain, t, [[0, 0], [0.03, 0.06], [0.22, 0]]);
      o.connect(cg);
      if (pan) { pan.pan.value = Math.random() * 2 - 1; cg.connect(pan); pan.connect(out); } else cg.connect(out);
      o.start(t); o.stop(t + 0.3);
    }, 1700);
    return [n, ...trill, { stop() { clearInterval(chirps); } }];
  },
};

/** Turn an ambience layer on or off. Returns the new state. */
export function setLayer(name, on) {
  ensureAudio();
  let L = layers.get(name);
  if (on) {
    if (L?.on) return true;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(ambienceBus);
    const nodes = LAYER_BUILDERS[name](gain);
    gain.gain.setTargetAtTime(1, ctx.currentTime, 1.2);     // fade in gently
    layers.set(name, { gain, nodes, on: true });
  } else if (L?.on) {
    L.on = false;
    L.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
    setTimeout(() => { L.nodes.forEach(n => { try { n.stop?.(); n.disconnect?.(); } catch {} }); L.gain.disconnect(); }, 1600);
    layers.delete(name);
  }
  emit();
  return on;
}
export const layerOn = (name) => !!layers.get(name)?.on;
export function stopAllLayers() { [...layers.keys()].forEach(n => setLayer(n, false)); }

/* ---------- dinosaur vocalisations (reconstructions) ---------- */
/*
 * Each recipe is a small synth patch. The ideas behind them:
 *  - Big animals make low sounds: a bigger air column vibrates more slowly.
 *  - Birds and crocodilians (the dinosaurs' closest living relatives) often
 *    make closed-mouth booms and rumbles, so several calls start muffled.
 *  - Parasaurolophus' head crest is a long hollow tube; researchers have
 *    modelled it as a resonator, so its call is built from strong harmonics.
 *  - Velociraptor was a small feathered animal, so it gets bird-like chirps,
 *    not a roar.
 */
export const VOICES = {
  trex:            { f0: 42,  dur: 3.4, type: 'rumble', bend: -0.22, growl: 7,  noise: 0.18, formants: [120, 260] },
  spinosaurus:     { f0: 58,  dur: 2.6, type: 'rumble', bend: 0.18,  growl: 11, noise: 0.3,  formants: [180, 420] },
  brachiosaurus:   { f0: 28,  dur: 4.2, type: 'rumble', bend: 0.08,  growl: 4,  noise: 0.08, formants: [90, 190] },
  triceratops:     { f0: 95,  dur: 2.2, type: 'bellow', bend: -0.3,  growl: 9,  noise: 0.16, formants: [320, 740] },
  stegosaurus:     { f0: 78,  dur: 2.4, type: 'bellow', bend: 0.22,  growl: 6,  noise: 0.12, formants: [240, 560] },
  ankylosaurus:    { f0: 86,  dur: 1.8, type: 'grunt',  bend: -0.18, growl: 13, noise: 0.22, formants: [300, 640] },
  parasaurolophus: { f0: 72,  dur: 3.6, type: 'horn',   bend: 0.12,  growl: 3,  noise: 0.06, formants: [288, 576, 864, 1152] },
  velociraptor:    { f0: 620, dur: 1.4, type: 'chirp',  bend: 0.5,   growl: 0,  noise: 0.35, formants: [1800, 3100] },
};

/** Play one call. Returns roughly how long it lasts, in seconds. */
export function playCall(species, { gain = 0.9 } = {}) {
  ensureAudio();
  const v = VOICES[species] || VOICES.trex;
  const t = ctx.currentTime + 0.02;
  const out = ctx.createGain();
  out.gain.value = gain;
  out.connect(master);

  // Body of the call: a saw/triangle tone that bends in pitch
  const osc = ctx.createOscillator();
  osc.type = v.type === 'chirp' ? 'triangle' : 'sawtooth';
  osc.frequency.setValueAtTime(v.f0, t);
  osc.frequency.linearRampToValueAtTime(v.f0 * (1 + v.bend), t + v.dur * 0.7);
  osc.frequency.linearRampToValueAtTime(v.f0 * (1 + v.bend * 0.4), t + v.dur);

  // "Growl": a fast wobble in volume, like air pulsing past tissue
  const trem = ctx.createGain(); trem.gain.value = 1;
  if (v.growl) {
    const g = ctx.createOscillator(); g.frequency.value = v.growl;
    const ga = ctx.createGain(); ga.gain.value = 0.35;
    g.connect(ga); ga.connect(trem.gain); g.start(t); g.stop(t + v.dur + 0.3);
  }

  // Formants: resonant peaks that give a voice its character/vowel
  const sum = ctx.createGain(); sum.gain.value = 1 / Math.max(v.formants.length, 1);
  for (const f of v.formants) {
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = v.type === 'horn' ? 14 : 5;
    osc.connect(bp); bp.connect(sum);
  }
  osc.connect(sum);                       // keep some of the raw tone too

  // Breath noise
  if (v.noise) {
    const n = noise(), nf = ctx.createBiquadFilter(), ng = ctx.createGain();
    nf.type = 'bandpass'; nf.frequency.value = v.formants[0] * 1.6; nf.Q.value = 1.2;
    ng.gain.value = v.noise;
    env(ng.gain, t, [[0, 0], [0.12, v.noise], [v.dur * 0.6, v.noise * 0.5], [v.dur, 0]]);
    n.connect(nf); nf.connect(ng); ng.connect(trem);
    setTimeout(() => { try { n.stop(); n.disconnect(); } catch {} }, (v.dur + 0.5) * 1000);
  }

  // Mouth opening: a low-pass that opens then closes (closed-mouth → open → closed)
  const mouth = ctx.createBiquadFilter();
  mouth.type = 'lowpass';
  const open = v.type === 'chirp' ? 6000 : v.formants[v.formants.length - 1] * 2.2;
  env(mouth.frequency, t, [[0, open * 0.25], [v.dur * 0.3, open], [v.dur, open * 0.3]]);

  // Overall loudness shape
  const amp = ctx.createGain();
  const peak = v.type === 'chirp' ? 0.5 : 0.85;
  env(amp.gain, t, v.type === 'chirp'
    ? [[0, 0], [0.02, peak], [0.1, peak * 0.3], [0.2, peak], [0.35, 0], [0.5, peak * 0.8], [0.75, 0], [v.dur, 0]]
    : [[0, 0], [v.dur * 0.12, peak], [v.dur * 0.7, peak * 0.75], [v.dur, 0]]);

  sum.connect(trem); trem.connect(mouth); mouth.connect(amp); amp.connect(out);
  osc.start(t); osc.stop(t + v.dur + 0.1);
  setTimeout(() => out.disconnect(), (v.dur + 0.5) * 1000);
  return v.dur;
}

/** A footstep. `mass` in tonnes decides how deep and how long the thud is. */
export function playFootstep(mass = 6, { gain = 0.8 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const f0 = 95 / Math.max(Math.cbrt(mass), 0.6);          // heavier = lower
  const out = ctx.createGain(); out.gain.value = gain; out.connect(master);
  const o = ctx.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(f0 * 2.4, t);
  o.frequency.exponentialRampToValueAtTime(f0, t + 0.12);
  const og = ctx.createGain();
  env(og.gain, t, [[0, 0], [0.008, 0.9], [0.4 + mass * 0.01, 0]]);
  o.connect(og); og.connect(out); o.start(t); o.stop(t + 0.8);
  // crunch of leaf litter
  const n = noise(), nf = ctx.createBiquadFilter(), ng = ctx.createGain();
  nf.type = 'bandpass'; nf.frequency.value = 2600; nf.Q.value = 0.8;
  env(ng.gain, t, [[0, 0], [0.006, 0.22], [0.14, 0]]);
  n.connect(nf); nf.connect(ng); ng.connect(out);
  setTimeout(() => { try { n.stop(); n.disconnect(); out.disconnect(); } catch {} }, 900);
}

/** Short interface sounds: 'find' (discovery), 'ok', 'no'. */
export function blip(kind = 'ok') {
  if (!ctx) return;
  const t = ctx.currentTime;
  const notes = { find: [660, 990], ok: [520, 780], no: [300, 190] }[kind] || [500, 700];
  const out = ctx.createGain(); out.gain.value = 0.3; out.connect(master);
  notes.forEach((f, i) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f;
    const s = t + i * 0.09;
    env(g.gain, s, [[0, 0], [0.01, 0.5], [0.22, 0]]);
    o.connect(g); g.connect(out); o.start(s); o.stop(s + 0.3);
  });
  setTimeout(() => out.disconnect(), 800);
}

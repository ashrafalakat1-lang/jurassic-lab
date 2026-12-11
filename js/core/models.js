/**
 * models.js — loads the dinosaur GLB files once and hands out copies.
 *
 * - Reads models/manifest.json to know which file belongs to which species.
 * - Downloads every GLB with fetch() so we can show real download progress
 *   (bytes received) on the loading screen.
 * - Parses each file with Three.js' GLTFLoader and keeps the result in a cache.
 * - getModel(id) returns a fresh clone, so many sections can show the same
 *   dinosaur at once without fighting over one object.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const cache = new Map();      // id -> { scene, clips }
let manifest = null;

async function getManifest() {
  if (manifest) return manifest;
  const res = await fetch('models/manifest.json');
  if (!res.ok) throw new Error(`Could not read models/manifest.json (HTTP ${res.status}).`);
  manifest = (await res.json()).models;
  return manifest;
}

/** fetch() a file and report progress as bytes arrive. */
async function fetchWithProgress(url, onBytes) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not download ${url} (HTTP ${res.status}).`);
  if (!res.body || !res.body.getReader) { const b = await res.arrayBuffer(); onBytes(b.byteLength); return b; }
  const reader = res.body.getReader();
  const chunks = []; let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); got += value.length; onBytes(value.length);
  }
  const out = new Uint8Array(got); let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out.buffer;
}

/** Download + parse every model. onProgress(receivedBytes, label). */
export async function preloadAll(onProgress = () => {}) {
  const m = await getManifest();
  let received = 0;
  const ids = Object.keys(m);
  // download in parallel; parse as each one finishes
  await Promise.all(ids.map(async (id) => {
    if (cache.has(id)) return;
    const buf = await fetchWithProgress(m[id].file, (n) => { received += n; onProgress(received, id); });
    const gltf = await loader.parseAsync(buf, '');
    normalise(gltf.scene, m[id].length);
    gltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    cache.set(id, { scene: gltf.scene, clips: gltf.animations });
  }));
}

/**
 * Make any GLB behave like our built-in ones: feet on y = 0, facing +x,
 * and (if the manifest gives a length) scaled so its length in metres is right.
 */
function normalise(root, length) {
  const box = new THREE.Box3().setFromObject(root);
  if (length) {
    const s = length / Math.max(box.max.x - box.min.x, 1e-6);
    root.scale.multiplyScalar(s);
    box.setFromObject(root);
  }
  root.position.y -= box.min.y;
}

/** A new copy of a dinosaur: { object, mixer, walk } */
export function getModel(id) {
  const c = cache.get(id);
  if (!c) throw new Error(`Model "${id}" is not loaded.`);
  const object = c.scene.clone(true);
  const mixer = new THREE.AnimationMixer(object);
  const clip = c.clips.find(a => a.name === 'Walk') || c.clips[0];
  const walk = clip ? mixer.clipAction(clip) : null;
  object.userData.species = id;
  return { object, mixer, walk };
}

/** Real-world dimensions of a model in metres, plus its bounding box. */
export function measure(id) {
  const box = new THREE.Box3().setFromObject(cache.get(id).scene);
  const s = box.getSize(new THREE.Vector3());
  return { length: s.x, height: s.y, width: s.z, min: box.min.clone(), max: box.max.clone() };
}

export const isLoaded = (id) => cache.has(id);

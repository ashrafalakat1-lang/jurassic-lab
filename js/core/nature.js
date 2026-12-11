/**
 * nature.js — code-generated scenery. No downloaded textures or models here:
 * every tree, rock, fern and hill is built from Three.js primitives.
 *
 * Performance note: scenery is drawn with InstancedMesh. One InstancedMesh
 * sends a single draw call for hundreds of copies, which is what makes a
 * forest of 400 trees run smoothly on a phone.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { QUALITY } from './stage.js';

/** Deterministic pseudo-random numbers, so a world looks the same every visit. */
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

const mat = (o) => new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, flatShading: true, ...o });

/* ---------------- terrain ---------------- */

/**
 * Rolling ground. `height(x, z)` returns metres; colours are picked from
 * height and steepness so slopes look rocky and hollows look lush.
 */
export function makeGround(size, segs, height, { low = '#3f5a2c', high = '#6b7b42', rock = '#5a5346', sand = '#8d7a52', sandBelow = 0.35, greenOver = 9 } = {}) {
  const g = new THREE.PlaneGeometry(size, size, segs, segs);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const cLow = new THREE.Color(low), cHigh = new THREE.Color(high), cRock = new THREE.Color(rock), cSand = new THREE.Color(sand);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = height(x, z);
    pos.setY(i, y);
    // steepness from neighbouring samples
    const d = size / segs;
    const slope = Math.abs(height(x + d, z) - y) + Math.abs(height(x, z + d) - y);
    tmp.copy(y < sandBelow ? cSand : cLow).lerp(cHigh, THREE.MathUtils.clamp(y / greenOver, 0, 1));
    tmp.lerp(cRock, THREE.MathUtils.clamp(slope / (d * 1.1), 0, 0.85));
    cols[i * 3] = tmp.r; cols[i * 3 + 1] = tmp.g; cols[i * 3 + 2] = tmp.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat({ vertexColors: true }));
  m.receiveShadow = true;
  m.name = 'ground';
  return m;
}

/* ---------------- plants ---------------- */

/** A tall conifer: trunk plus stacked cones. Returns merged geometry + material. */
function coniferGeo(r) {
  const parts = [];
  const h = 7 + r() * 9;
  const trunk = new THREE.CylinderGeometry(h * 0.025, h * 0.055, h * 0.62, 6);
  trunk.translate(0, h * 0.31, 0);
  parts.push(colorise(trunk, '#4a3826'));
  const tiers = 3 + Math.floor(r() * 3);
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers;
    const cr = h * (0.3 - t * 0.19), ch = h * (0.3 - t * 0.09);
    const c = new THREE.ConeGeometry(cr, ch, 7);
    c.translate(0, h * (0.42 + t * 0.42), 0);
    parts.push(colorise(c, i % 2 ? '#2f4d27' : '#375b2c'));
  }
  return mergeGeometries(parts);
}

/** A tree fern: slim trunk with a crown of drooping fronds. */
function treeFernGeo(r) {
  const parts = [];
  const h = 2.6 + r() * 3.4;
  const trunk = new THREE.CylinderGeometry(h * 0.045, h * 0.075, h, 6);
  trunk.translate(0, h / 2, 0);
  parts.push(colorise(trunk, '#53402b'));
  const fronds = 7 + Math.floor(r() * 4);
  for (let i = 0; i < fronds; i++) {
    const a = (i / fronds) * Math.PI * 2 + r() * 0.3;
    const len = h * (0.5 + r() * 0.3);
    const f = new THREE.PlaneGeometry(len, len * 0.3, 3, 1);
    // bend the frond downwards along its length
    const p = f.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const t = (p.getX(k) + len / 2) / len;
      p.setZ(k, -t * t * len * 0.45);
    }
    f.translate(len / 2, 0, 0);
    f.rotateY(a);
    f.translate(0, h, 0);
    parts.push(colorise(f, i % 2 ? '#3c6b2e' : '#4a7d33'));
  }
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}

/** A cycad: squat barrel with a crown of stiff fronds. */
function cycadGeo(r) {
  const parts = [];
  const h = 0.7 + r() * 0.9;
  const t = new THREE.CylinderGeometry(h * 0.3, h * 0.38, h, 7);
  t.translate(0, h / 2, 0);
  parts.push(colorise(t, '#4b4330'));
  const n = 8 + Math.floor(r() * 5);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const len = h * (1.1 + r() * 0.7);
    const f = new THREE.PlaneGeometry(len, len * 0.16, 2, 1);
    f.translate(len / 2, 0, 0);
    f.rotateZ(0.5 + r() * 0.25);
    f.rotateY(a);
    f.translate(0, h, 0);
    parts.push(colorise(f, '#527f31'));
  }
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}

/** Ground fern tuft — cheap, used in big numbers. */
function fernGeo(r) {
  const parts = [];
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r();
    const len = 0.5 + r() * 0.7;
    const f = new THREE.PlaneGeometry(len, len * 0.28, 2, 1);
    f.translate(len / 2, len * 0.12, 0);
    f.rotateZ(0.65);
    f.rotateY(a);
    parts.push(colorise(f, i % 2 ? '#3f7a2f' : '#4f8c36'));
  }
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}

function rockGeo(r) {
  const g = new THREE.IcosahedronGeometry(0.6 + r() * 0.8, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.7 + r() * 0.6), p.getY(i) * (0.5 + r() * 0.4), p.getZ(i) * (0.7 + r() * 0.6));
  g.computeVertexNormals();
  return colorise(g, '#5c564a');
}

function colorise(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}

const BUILDERS = { conifer: coniferGeo, treefern: treeFernGeo, cycad: cycadGeo, fern: fernGeo, rock: rockGeo };

/**
 * Scatter one kind of plant as an InstancedMesh.
 * @param kind   'conifer' | 'treefern' | 'cycad' | 'fern' | 'rock'
 * @param count  how many (automatically reduced on low-power devices)
 * @param place  (i, rand) -> {x, z, scale?, rotY?} or null to skip
 * @param ground (x, z) -> height
 */
export function scatter(kind, count, place, ground, { seed = 7, shadows = true } = {}) {
  const r = rng(seed);
  const geo = BUILDERS[kind](r);
  const n = Math.max(1, Math.round(count * (kind === 'fern' ? QUALITY.density * 0.8 : QUALITY.density)));
  const mesh = new THREE.InstancedMesh(geo, mat({ vertexColors: true, side: THREE.DoubleSide }), n);
  mesh.castShadow = shadows && kind !== 'fern';
  mesh.receiveShadow = true;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  let used = 0;
  for (let i = 0; i < n * 3 && used < n; i++) {
    const spot = place(used, r);
    if (!spot) continue;
    const sc = spot.scale ?? (0.75 + r() * 0.6);
    p.set(spot.x, ground(spot.x, spot.z) - 0.05, spot.z);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), spot.rotY ?? r() * Math.PI * 2);
    s.set(sc, sc * (0.85 + r() * 0.35), sc);
    mesh.setMatrixAt(used++, m.compose(p, q, s));
  }
  mesh.count = used;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.frustumCulled = false;
  return mesh;
}

/* ---------------- water ---------------- */

/**
 * A low-poly water surface with slow rolling waves.
 * Call the returned `update(t)` each frame.
 */
export function makeWater(width, depth, level = 0, { colour = '#2b6b74', opacity = 0.82 } = {}) {
  const segs = QUALITY.low ? 24 : 48;
  const g = new THREE.PlaneGeometry(width, depth, segs, segs);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, mat({ color: colour, transparent: true, opacity, roughness: 0.18, metalness: 0.1, flatShading: true }));
  m.position.y = level;
  m.receiveShadow = true;
  const base = g.attributes.position.array.slice();
  return {
    mesh: m,
    update(t) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = base[i * 3], z = base[i * 3 + 2];
        p.setY(i, Math.sin(x * 0.22 + t * 0.9) * 0.1 + Math.cos(z * 0.31 - t * 0.7) * 0.08);
      }
      p.needsUpdate = true;
      g.computeVertexNormals();
    },
  };
}

/* ---------------- volcano & atmosphere ---------------- */

/** A distant volcano cone with a glowing crater and a drifting smoke plume. */
export function makeVolcano(radius = 70, height = 46) {
  const grp = new THREE.Group();
  const cone = new THREE.ConeGeometry(radius, height, 16, 4, true);
  const p = cone.attributes.position;
  for (let i = 0; i < p.count; i++) {   // rough up the slopes
    const y = p.getY(i);
    const f = 1 + (Math.sin(p.getX(i) * 0.12) + Math.cos(p.getZ(i) * 0.1)) * 0.03;
    p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f);
    p.setY(i, y + Math.sin(p.getX(i) * 0.3) * 0.6);
  }
  cone.computeVertexNormals();
  cone.translate(0, height / 2, 0);
  const m = new THREE.Mesh(cone, mat({ color: '#3a3330', side: THREE.DoubleSide }));
  grp.add(m);
  const crater = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.17, 14), mat({ color: '#ff5a1e', emissive: '#ff4400', emissiveIntensity: 1.6 }));
  crater.rotation.x = -Math.PI / 2;
  crater.position.y = height - 0.5;
  grp.add(crater);

  // smoke: a column of soft points that rise and recycle
  const N = QUALITY.low ? 60 : 140;
  const pos = new Float32Array(N * 3), seeds = new Float32Array(N);
  for (let i = 0; i < N; i++) { seeds[i] = Math.random(); pos[i * 3 + 1] = height; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const smoke = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#8d8477', size: radius * 0.26, transparent: true, opacity: 0.3, depthWrite: false, sizeAttenuation: true }));
  grp.add(smoke);

  return {
    group: grp,
    update(t) {
      const a = geo.attributes.position;
      for (let i = 0; i < N; i++) {
        const life = (t * 0.06 + seeds[i]) % 1;
        a.setXYZ(i,
          Math.sin(seeds[i] * 31 + life * 3) * radius * 0.5 * life + life * radius * 0.5,
          height + life * height * 1.5,
          Math.cos(seeds[i] * 17 + life * 2) * radius * 0.5 * life);
      }
      a.needsUpdate = true;
      smoke.material.opacity = 0.3;
      crater.material.emissiveIntensity = 1.3 + Math.sin(t * 1.7) * 0.35;
    },
  };
}

/** Floating motes of pollen/spores caught in sunbeams. */
export function makeMotes(count, radius, height = 12) {
  const N = Math.round(count * QUALITY.density);
  const pos = new Float32Array(N * 3), seeds = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * radius;
    pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.random() * height; pos[i * 3 + 2] = Math.sin(a) * r;
    seeds[i * 2] = Math.random() * 10; seeds[i * 2 + 1] = 0.3 + Math.random() * 0.7;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffe9b0', size: 0.17, transparent: true, opacity: 0.75, depthWrite: false }));
  const base = pos.slice();
  return {
    points: pts,
    update(t) {
      const a = geo.attributes.position;
      for (let i = 0; i < N; i++) {
        a.setY(i, ((base[i * 3 + 1] + t * seeds[i * 2 + 1] * 0.35) % height));
        a.setX(i, base[i * 3] + Math.sin(t * 0.4 + seeds[i * 2]) * 0.6);
      }
      a.needsUpdate = true;
    },
  };
}

/** A sky dome shaded from horizon colour to zenith colour. */
export function makeSky(radius, top = '#2a4a63', bottom = '#c98a52') {
  const g = new THREE.SphereGeometry(radius, 24, 16);
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  const ct = new THREE.Color(top), cb = new THREE.Color(bottom), tmp = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const t = THREE.MathUtils.clamp((p.getY(i) / radius + 0.15) / 0.9, 0, 1);
    tmp.copy(cb).lerp(ct, Math.pow(t, 0.7));
    c[i * 3] = tmp.r; c[i * 3 + 1] = tmp.g; c[i * 3 + 2] = tmp.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
}

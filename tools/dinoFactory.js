/**
 * dinoFactory.js — builds ORIGINAL low-poly dinosaur models from code.
 *
 * Used only by tools/build-models.mjs (Node) to bake the models into real
 * .glb files in /models. The website itself never runs this file: it just
 * loads the finished GLB files with Three.js' GLTFLoader.
 *
 * How a model is made
 * -------------------
 * 1. The body, neck, head and tail are ONE "lofted" tube: we take a list of
 *    control points along the spine [x, y, halfWidth, halfHeight], draw a
 *    smooth curve through them, and wrap an oval ring of vertices around the
 *    curve at regular steps. Joining neighbouring rings with triangles gives
 *    a smooth, organic body. All units are METRES, so the models are true to
 *    scale (the Size Lab relies on this).
 * 2. Each leg is a smaller loft whose origin is at the hip/shoulder joint.
 *    Legs are kept as separate named nodes ("leg_hind_L" …) so a walk
 *    animation can swing them.
 * 3. Extra features (horns, plates, sail, club, crest, teeth, eyes) are made
 *    from simple shapes and merged into the body.
 * 4. Colour is stored per vertex (darker back, paler belly = "countershading",
 *    a pattern many living animals use). Faces are left flat for a clean,
 *    stylised low-poly look.
 *
 * Coordinates: +x = forward (head), +y = up, ±z = left/right, ground at y = 0.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const C = (hex) => new THREE.Color(hex);
const smooth = (t) => t * t * (3 - 2 * t);

/**
 * Builds a tube along a smooth curve in the XY plane.
 * @param {number[][]} ctrl  [x, y, halfWidth(z), halfHeight] control points
 * @param {object} o  seg = rings, rad = vertices per ring, z = side offset,
 *                    paint(info) -> THREE.Color for each vertex
 */
function loft(ctrl, o = {}) {
  const seg = o.seg ?? 48, rad = o.rad ?? 12, z0 = o.z ?? 0;
  const curve = new THREE.CatmullRomCurve3(ctrl.map(p => new THREE.Vector3(p[0], p[1], 0)), false, 'centripetal');
  const n = ctrl.length - 1;
  const pts = [], radii = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    pts.push(curve.getPoint(t));
    // interpolate the widths between the two neighbouring control points
    const f = t * n, k = Math.min(Math.floor(f), n - 1), s = smooth(f - k);
    radii.push([
      THREE.MathUtils.lerp(ctrl[k][2], ctrl[k + 1][2], s),
      THREE.MathUtils.lerp(ctrl[k][3], ctrl[k + 1][3], s),
    ]);
  }
  const pos = [], col = [], idx = [];
  const tmp = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    // tangent from neighbours; "up" = tangent rotated 90° in the XY plane
    const a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, seg)];
    const T = tmp.subVectors(b, a).normalize();
    const N = new THREE.Vector3(-T.y, T.x, 0);
    for (let j = 0; j < rad; j++) {
      const th = (j / rad) * Math.PI * 2;
      const [rw, rh] = radii[i];
      const x = pts[i].x + N.x * rh * Math.cos(th);
      const y = pts[i].y + N.y * rh * Math.cos(th);
      const z = z0 + rw * Math.sin(th);
      pos.push(x, y, z);
      // approximate surface "upness" for countershading
      const ny = N.y * Math.cos(th) / Math.max(rh, 1e-3);
      const nz = Math.sin(th) / Math.max(rw, 1e-3);
      const up = ny / Math.hypot(ny, nz, N.x * Math.cos(th) / Math.max(rh, 1e-3));
      const c = o.paint ? o.paint({ up, u: i / seg, x, y, z }) : C('#888');
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) {
    const a = i * rad + j, b = i * rad + (j + 1) % rad, c = a + rad, d = b + rad;
    idx.push(a, c, b, b, c, d);
  }
  // end caps (triangle fans to a centre vertex)
  for (const [ring, flip] of [[0, true], [seg, false]]) {
    const ci = pos.length / 3;
    pos.push(pts[ring].x, pts[ring].y, z0);
    const cc = col.slice(ring * rad * 3, ring * rad * 3 + 3);
    col.push(...cc);
    for (let j = 0; j < rad; j++) {
      const a = ring * rad + j, b = ring * rad + (j + 1) % rad;
      flip ? idx.push(ci, a, b) : idx.push(ci, b, a);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return finish(g);
}

/** Convert to flat-shaded, non-indexed geometry with only position/normal/color. */
function finish(g) {
  let ng = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(ng.attributes)) if (!['position', 'color'].includes(k)) ng.deleteAttribute(k);
  ng.computeVertexNormals();
  return ng;
}

/** Give any primitive geometry a solid vertex colour and flat normals. */
function solid(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = C(hex), n = g.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return finish(g);
}

/** A cone (horn, spike, tooth, claw) from base point `at` pointing along `dir`. */
function spike(at, dir, len, r, hex, sides = 6) {
  const g = new THREE.ConeGeometry(r, len, sides);
  g.translate(0, len / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize());
  g.applyQuaternion(q);
  g.translate(...at);
  return solid(g, hex);
}

function blob(at, r, hex, scale = [1, 1, 1], detail = 1) {
  const g = new THREE.IcosahedronGeometry(r, detail);
  g.scale(...scale);
  g.translate(...at);
  return solid(g, hex);
}

/** Flat plate/sail from a 2D outline (x,y) extruded thinly along z. */
function plate(outline, thick, hex, { at = [0, 0, 0], rotY = 0, rotX = 0, rotZ = 0 } = {}) {
  const s = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false });
  g.translate(0, 0, -thick / 2);
  g.rotateZ(rotZ); g.rotateX(rotX); g.rotateY(rotY);
  g.translate(...at);
  return solid(g, hex);
}

/** Countershading painter: back colour on top, belly colour below, optional stripes. */
function painter({ back, belly, stripe = null, stripeFreq = 2, stripeFrom = -99, stripeTo = 99 }) {
  const cb = C(back), cl = C(belly), cs = stripe ? C(stripe) : null;
  return ({ up, x }) => {
    const t = smooth(THREE.MathUtils.clamp((up + 0.35) / 1.0, 0, 1));
    const c = cl.clone().lerp(cb, t);
    if (cs && up > 0.15 && x > stripeFrom && x < stripeTo && Math.sin(x * stripeFreq * Math.PI) > 0.55) c.lerp(cs, 0.65);
    return c;
  };
}

/** Sample the spine curve: returns the top surface point at a given x. */
function spineTop(ctrl, x) {
  for (let i = 0; i < ctrl.length - 1; i++) {
    const a = ctrl[i], b = ctrl[i + 1];
    if (x >= a[0] && x <= b[0]) {
      const s = (x - a[0]) / (b[0] - a[0]);
      return { y: THREE.MathUtils.lerp(a[1], b[1], s), rh: THREE.MathUtils.lerp(a[3], b[3], s), rw: THREE.MathUtils.lerp(a[2], b[2], s) };
    }
  }
  return { y: ctrl[0][1], rh: 0, rw: 0 };
}

/* ------------------------------------------------------------------ */
/*  SPECIES — every number is in metres                               */
/* ------------------------------------------------------------------ */
const SPECIES = {
  trex: {
    paint: { back: '#5f4630', belly: '#cdb48a', stripe: '#3c2b1d', stripeFreq: 1.1, stripeFrom: -6, stripeTo: 2.5 },
    spine: [[-6.6, 2.55, .03, .03], [-5.5, 2.85, .13, .16], [-4.0, 3.25, .26, .33], [-2.3, 3.65, .46, .56], [-0.6, 3.95, .72, .88],
      [0.9, 3.85, .86, 1.05], [2.3, 3.75, .66, .86], [3.3, 4.05, .44, .55], [4.0, 4.45, .40, .5], [4.45, 4.55, .45, .62],
      [5.0, 4.38, .36, .48], [5.5, 4.22, .22, .32], [5.78, 4.15, .08, .12]],
    legs: [
      { name: 'hind', at: [-0.4, 3.9, 0.62], pts: [[0, 0, .42, .5], [0.55, -1.4, .3, .32], [-0.25, -2.7, .16, .16], [0.1, -3.75, .14, .12], [0.65, -3.82, .12, .06]] },
      { name: 'arm', at: [1.7, 3.35, 0.6], pts: [[0, 0, .12, .12], [0.35, -0.35, .07, .07], [0.62, -0.28, .05, .04]], arm: true },
    ],
    extra(p) {
      const g = [];
      for (const s of [-1, 1]) {
        g.push(blob([4.72, 4.75, 0.38 * s], 0.08, '#16110c'));
        g.push(blob([4.72, 4.95, 0.3 * s], 0.13, '#4d3826', [1.6, 0.5, 0.8])); // brow ridge
        for (let i = 0; i < 7; i++) g.push(spike([4.75 + i * 0.13, 4.0 - i * 0.03, 0.24 * s * (1 - i * 0.06)], [0, -1, 0], 0.12, 0.035, '#efe7d2', 4));
      }
      return g;
    },
  },

  velociraptor: {
    paint: { back: '#7a5a3a', belly: '#e3d2b0', stripe: '#3a2a1c', stripeFreq: 9, stripeFrom: -0.8, stripeTo: 0.4 },
    spine: [[-1.05, 0.55, .012, .012], [-0.8, 0.52, .03, .05], [-0.4, 0.52, .06, .08], [-0.05, 0.54, .1, .12], [0.2, 0.53, .11, .13],
      [0.4, 0.55, .08, .09], [0.52, 0.65, .05, .055], [0.58, 0.76, .045, .05], [0.66, 0.8, .05, .056], [0.79, 0.78, .033, .035], [0.89, 0.76, .012, .015]],
    legs: [
      { name: 'hind', at: [0, 0.5, 0.075], pts: [[0, 0, .05, .06], [0.08, -0.17, .035, .035], [-0.06, -0.33, .02, .02], [0, -0.48, .018, .016], [0.08, -0.5, .015, .01]], claw: true },
      { name: 'arm', at: [0.36, 0.5, 0.08], pts: [[0, 0, .025, .025], [0.06, -0.1, .018, .018], [0.15, -0.12, .012, .012]], arm: true, wing: true },
    ],
    extra() {
      const g = [];
      for (const s of [-1, 1]) {
        g.push(blob([0.69, 0.82, 0.042 * s], 0.012, '#120d08'));
        for (let i = 0; i < 4; i++) g.push(spike([0.74 + i * 0.03, 0.75, 0.022 * s], [0, -1, 0], 0.012, 0.004, '#efe7d2', 4));
      }
      // feather crest on the head and a fan of tail feathers (Velociraptor had feathers: quill knobs on its arm bone)
      g.push(plate([[0, 0], [0.12, 0.02], [0.05, 0.05]], 0.01, '#4a3524', { at: [0.58, 0.85, 0] }));
      g.push(plate([[0, 0], [-0.35, 0.06], [-0.4, 0], [-0.35, -0.06]], 0.012, '#5a4029', { at: [-0.75, 0.53, 0], rotX: Math.PI / 2 }));
      return g;
    },
  },

  triceratops: {
    paint: { back: '#5b6b3c', belly: '#cbbf8c', stripe: '#3d4a26', stripeFreq: 0.9, stripeFrom: -3.5, stripeTo: 2 },
    spine: [[-4.2, 1.6, .03, .03], [-3.3, 1.9, .16, .2], [-2.2, 2.3, .36, .45], [-0.9, 2.55, .85, .85], [0.6, 2.45, 1.0, 1.0],
      [1.8, 2.2, .8, .85], [2.5, 1.95, .5, .6], [3.0, 1.75, .45, .6], [3.6, 1.55, .3, .45], [4.0, 1.35, .12, .2], [4.15, 1.25, .03, .05]],
    legs: [
      { name: 'hind', at: [-0.8, 2.3, 0.62], pts: [[0, 0, .35, .4], [0.15, -1.0, .24, .24], [-0.05, -1.8, .17, .17], [0.1, -2.25, .2, .1]] },
      { name: 'front', at: [1.7, 1.95, 0.72], pts: [[0, 0, .28, .3], [-0.1, -0.85, .2, .2], [0.05, -1.5, .16, .16], [0.15, -1.9, .18, .09]] },
    ],
    extra() {
      const g = [];
      // frill: a broad bony shield behind the head, tilted back over the neck.
      // Outline drawn in (side-to-side, up) coordinates, then stood up and tilted.
      const tilt = 0.75, base = new THREE.Vector3(2.85, 1.95, 0);
      const rim = [];
      for (let i = 0; i <= 16; i++) { const a = Math.PI * (i / 16); rim.push([Math.cos(a) * 1.15, Math.sin(a) * 1.35]); }
      const fr = plate([[1.0, -0.2], ...rim, [-1.0, -0.2]], 0.14, '#7f6a3e', { rotY: -Math.PI / 2 });
      fr.rotateZ(tilt); fr.translate(base.x, base.y, base.z);
      g.push(fr);
      // little bony knobs (epoccipitals) around the frill edge
      for (let i = 1; i < 16; i++) {
        const a = Math.PI * (i / 16);
        const v = new THREE.Vector3(0, Math.sin(a) * 1.35, Math.cos(a) * 1.15).applyAxisAngle(new THREE.Vector3(0, 0, 1), tilt);
        const d = new THREE.Vector3(0, Math.sin(a), Math.cos(a)).applyAxisAngle(new THREE.Vector3(0, 0, 1), tilt);
        g.push(spike(v.add(base).toArray(), d.toArray(), 0.2, 0.08, '#d9c79a', 5));
      }
      for (const s of [-1, 1]) {
        g.push(spike([3.05, 2.2, 0.26 * s], [0.75, 0.55, 0.12 * s], 1.0, 0.13, '#ece0c0', 7)); // brow horns
        g.push(blob([3.25, 1.95, 0.4 * s], 0.06, '#141008'));
      }
      g.push(spike([3.75, 1.85, 0], [0.4, 1, 0], 0.32, 0.09, '#ece0c0', 6)); // nose horn
      g.push(spike([4.0, 1.35, 0], [1, -0.6, 0], 0.28, 0.1, '#3a3020', 5)); // beak
      return g;
    },
  },

  brachiosaurus: {
    paint: { back: '#6b7466', belly: '#c9c4ac', stripe: '#4c5448', stripeFreq: 0.5, stripeFrom: -8, stripeTo: 1 },
    spine: [[-13.2, 3.4, .05, .05], [-10.5, 4.3, .32, .36], [-7.5, 5.4, .72, .82], [-3.6, 6.4, 1.35, 1.45], [-1.0, 6.9, 1.65, 1.85],
      [1.2, 7.6, 1.42, 1.55], [2.6, 8.7, .82, .92], [3.5, 10.0, .52, .56], [4.2, 11.4, .42, .44], [4.8, 12.4, .36, .38],
      [5.25, 12.95, .4, .42], [5.8, 12.95, .32, .33], [6.35, 12.75, .15, .16]],
    seg: 70,
    legs: [
      { name: 'hind', at: [-3.4, 6.1, 1.05], pts: [[0, 0, .9, .9], [0.3, -2.4, .56, .56], [0, -4.7, .45, .45], [0.25, -6.0, .55, .25]] },
      { name: 'front', at: [1.3, 7.2, 1.15], pts: [[0, 0, .75, .75], [-0.2, -3.1, .5, .5], [0.1, -6.1, .4, .4], [0.25, -7.15, .45, .22]] },
    ],
    extra() {
      const g = [blob([5.45, 13.35, 0], 0.28, '#5d665a', [1.4, 1, 1])]; // nasal arch
      for (const s of [-1, 1]) g.push(blob([5.6, 13.1, 0.3 * s], 0.07, '#141210'));
      return g;
    },
  },

  stegosaurus: {
    paint: { back: '#6e6a3c', belly: '#d2c79c', stripe: '#4a4628', stripeFreq: 1.4, stripeFrom: -4, stripeTo: 2 },
    spine: [[-4.6, 1.9, .04, .04], [-3.6, 2.3, .16, .19], [-2.3, 2.8, .36, .42], [-0.8, 3.05, .76, .78], [0.6, 2.75, .8, .85],
      [1.8, 2.1, .55, .6], [2.7, 1.55, .3, .32], [3.3, 1.22, .19, .21], [3.75, 1.06, .13, .13], [4.05, 0.96, .05, .05]],
    legs: [
      { name: 'hind', at: [-0.6, 2.55, 0.55], pts: [[0, 0, .4, .45], [0.25, -1.15, .25, .25], [-0.05, -2.1, .17, .17], [0.1, -2.5, .2, .1]] },
      { name: 'front', at: [1.6, 1.75, 0.58], pts: [[0, 0, .25, .27], [-0.05, -0.8, .17, .17], [0.05, -1.4, .14, .14], [0.12, -1.7, .16, .09]] },
    ],
    extra(p) {
      const g = [];
      // two staggered rows of kite-shaped plates (largest over the hips)
      const xs = [2.6, 2.1, 1.6, 1.05, 0.5, -0.05, -0.6, -1.15, -1.7, -2.25, -2.75, -3.2];
      xs.forEach((x, i) => {
        const t = spineTop(p.spine, x);
        const h = 0.25 + 0.65 * Math.exp(-((x + 0.4) ** 2) / 4.5);
        const w = h * 0.75, side = i % 2 ? 1 : -1;
        g.push(plate([[-w / 2, 0], [0, -h * 0.05], [w / 2, 0], [w * 0.1, h], [-w * 0.15, h * 0.8]], 0.05,
          i % 3 ? '#9a6b3b' : '#a5733f', { at: [x, t.y + t.rh * 0.85, side * 0.1], rotX: side * 0.12 }));
      });
      // thagomizer: four tail spikes
      for (const s of [-1, 1]) for (const k of [0, 1]) g.push(spike([-3.75 - k * 0.45, 2.1 - k * 0.12, 0.08 * s], [-0.35, 0.45, 0.8 * s], 0.75, 0.07, '#e9dcbc', 6));
      for (const s of [-1, 1]) g.push(blob([3.6, 1.15, 0.12 * s], 0.035, '#141008'));
      return g;
    },
  },

  spinosaurus: {
    paint: { back: '#4f5c4a', belly: '#d1c2a0', stripe: '#2f382c', stripeFreq: 0.8, stripeFrom: -7, stripeTo: 3 },
    spine: [[-7.6, 1.95, .04, .32], [-6.0, 2.1, .1, .46], [-4.0, 2.4, .25, .56], [-2.0, 2.62, .45, .6], [-0.3, 2.78, .6, .75],
      [1.4, 2.84, .65, .8], [2.8, 3.0, .45, .55], [3.8, 3.5, .3, .33], [4.6, 3.75, .28, .3], [5.2, 3.72, .22, .26],
      [6.0, 3.56, .13, .14], [6.75, 3.42, .07, .08]],
    seg: 60,
    legs: [
      { name: 'hind', at: [-0.2, 2.55, 0.55], pts: [[0, 0, .38, .42], [0.4, -0.85, .24, .25], [-0.15, -1.7, .14, .14], [0.05, -2.45, .13, .1], [0.5, -2.52, .12, .05]] },
      { name: 'arm', at: [2.3, 2.4, 0.5], pts: [[0, 0, .15, .15], [0.4, -0.6, .1, .1], [0.78, -0.75, .07, .06]], arm: true },
    ],
    extra(p) {
      const g = [];
      // the sail: tall neural spines joined by skin, tallest over the hips
      const out = [];
      for (let x = -2.4; x <= 3.2; x += 0.35) {
        const t = spineTop(p.spine, x);
        out.push([x, t.y + t.rh * 0.8 + 1.75 * Math.exp(-((x - 0.3) ** 2) / 3.2) * (0.93 + 0.07 * Math.cos(x * 5))]);
      }
      const base = [...out].reverse().map(([x]) => { const t = spineTop(p.spine, x); return [x, t.y + t.rh * 0.6]; });
      g.push(plate([...out, ...base], 0.08, '#8a4f2f'));
      for (const s of [-1, 1]) {
        g.push(blob([5.0, 3.92, 0.22 * s], 0.06, '#120e0a'));
        for (let i = 0; i < 8; i++) g.push(spike([5.3 + i * 0.17, 3.42 - i * 0.02, 0.11 * s], [0, -1, 0], 0.1, 0.025, '#efe7d2', 4));
      }
      g.push(blob([5.1, 4.02, 0], 0.12, '#6a3d28', [1.6, 0.6, 0.6])); // small head crest
      return g;
    },
  },

  ankylosaurus: {
    paint: { back: '#6a5a3e', belly: '#c8b892', stripe: '#4b3f2a', stripeFreq: 2, stripeFrom: -2, stripeTo: 2 },
    spine: [[-3.6, 0.95, .05, .05], [-2.8, 1.1, .12, .12], [-1.6, 1.35, .3, .3], [-0.4, 1.6, 1.0, .62], [0.8, 1.6, 1.08, .62],
      [1.8, 1.42, .8, .5], [2.5, 1.18, .46, .36], [3.0, 1.06, .43, .31], [3.35, 0.96, .3, .2], [3.5, 0.9, .1, .08]],
    legs: [
      { name: 'hind', at: [-0.4, 1.25, 0.7], pts: [[0, 0, .3, .32], [0.1, -0.55, .21, .21], [0, -0.98, .17, .17], [0.1, -1.2, .2, .08]] },
      { name: 'front', at: [1.6, 1.15, 0.72], pts: [[0, 0, .25, .27], [0.05, -0.5, .18, .18], [0, -0.88, .15, .15], [0.1, -1.1, .17, .08]] },
    ],
    extra(p) {
      const g = [blob([-3.75, 0.95, 0], 0.32, '#8b7a58', [1.2, 0.6, 1.3])]; // tail club
      for (const s of [-1, 1]) g.push(blob([-3.65, 0.95, 0.28 * s], 0.2, '#8b7a58', [1.2, 0.7, 1]));
      // rows of bony studs (osteoderms) and side spikes
      for (let x = -1.8; x <= 2.2; x += 0.42) {
        const t = spineTop(p.spine, x);
        for (const k of [-0.7, -0.3, 0.1, 0.5, 0.85]) {
          const a = k * 1.25;
          g.push(spike([x, t.y + Math.cos(a) * t.rh * 0.95, Math.sin(a) * t.rw * 0.95], [0, Math.cos(a), Math.sin(a)], 0.14, 0.09, '#a08f68', 5));
          if (k !== 0.1) g.push(spike([x, t.y + Math.cos(-a) * t.rh * 0.95, Math.sin(-a) * t.rw * 0.95], [0, Math.cos(-a), Math.sin(-a)], 0.14, 0.09, '#a08f68', 5));
        }
        for (const s of [-1, 1]) g.push(spike([x, t.y - t.rh * 0.1, s * t.rw * 0.98], [0, -0.1, s], 0.32, 0.09, '#d2c39c', 5));
      }
      for (const s of [-1, 1]) {
        g.push(spike([3.0, 1.25, 0.38 * s], [-0.6, 0.4, 0.6 * s], 0.3, 0.08, '#d2c39c', 5)); // head horns
        g.push(blob([3.15, 1.15, 0.33 * s], 0.045, '#141008'));
      }
      return g;
    },
  },

  parasaurolophus: {
    paint: { back: '#7a4e36', belly: '#e0cca6', stripe: '#4e2f20', stripeFreq: 1.2, stripeFrom: -4, stripeTo: 2 },
    spine: [[-5.0, 2.0, .04, .05], [-3.8, 2.4, .15, .32], [-2.3, 2.8, .35, .52], [-0.7, 3.05, .65, .8], [0.8, 2.85, .65, .8],
      [2.0, 2.5, .45, .5], [2.9, 2.5, .25, .28], [3.5, 2.78, .22, .25], [3.9, 2.88, .22, .26], [4.35, 2.68, .15, .15], [4.62, 2.52, .12, .07]],
    legs: [
      { name: 'hind', at: [-0.6, 2.85, 0.55], pts: [[0, 0, .4, .45], [0.35, -1.3, .25, .26], [-0.1, -2.4, .16, .16], [0.05, -2.8, .15, .1], [0.35, -2.85, .12, .05]] },
      { name: 'front', at: [1.7, 2.25, 0.45], pts: [[0, 0, .14, .15], [0.05, -1.0, .1, .1], [0.1, -2.15, .07, .07], [0.2, -2.25, .08, .05]] },
    ],
    extra() {
      const g = [];
      // the famous hollow crest: a tube that curves back from the snout over the head
      g.push(loft([[4.1, 2.95, .07, .07], [3.85, 3.18, .1, .11], [3.4, 3.4, .1, .11], [2.8, 3.55, .09, .1], [2.45, 3.6, .05, .06]],
        { seg: 20, rad: 8, paint: painter({ back: '#b5532f', belly: '#d58a55' }) }));
      for (const s of [-1, 1]) g.push(blob([3.95, 2.98, 0.19 * s], 0.045, '#140e08'));
      return g;
    },
  },
};

/** Build one dinosaur. Returns { group, clip } where clip is a walk cycle. */
export function buildDino(id) {
  const p = SPECIES[id];
  if (!p) throw new Error('Unknown species ' + id);
  const paint = painter(p.paint);
  const legPaint = painter({ back: p.paint.back, belly: p.paint.belly });
  const parts = [loft(p.spine, { seg: p.seg ?? 56, rad: 14, paint }), ...(p.extra ? p.extra(p) : [])];

  const group = new THREE.Group();
  group.name = id;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, name: id + '_skin' });
  const body = new THREE.Mesh(mergeGeometries(parts), mat);
  body.name = 'body';
  body.castShadow = body.receiveShadow = true;
  group.add(body);

  const legNodes = [];
  for (const leg of p.legs) for (const side of [-1, 1]) {
    const geos = [loft(leg.pts, { seg: 16, rad: 9, paint: legPaint })];
    const last = leg.pts[leg.pts.length - 1];
    // claws / toes
    const r = last[2];
    if (!leg.arm) for (const dz of [-0.6, 0, 0.6]) geos.push(spike([last[0] + r * 0.6, last[1] - last[3] * 0.4, dz * r], [1, -0.25, dz * 0.4], r * 1.1, r * 0.35, '#2a241c', 4));
    else geos.push(spike([last[0], last[1], 0], [1, -0.6, 0], r * 3, r * 0.6, '#2a241c', 4));
    if (leg.claw) geos.push(spike([-0.0, -0.47, 0], [0.4, 0.9, 0], 0.07, 0.012, '#1e1a14', 4)); // raptor sickle claw (held up off the ground)
    // feathered "wing" fan hanging from the raptor's arm
    if (leg.wing) geos.push(plate([[-0.02, 0.01], [0.16, -0.1], [0.12, -0.16], [0.04, -0.18], [-0.06, -0.12], [-0.1, -0.06]], 0.006, '#6b4c30'));
    const node = new THREE.Mesh(mergeGeometries(geos), mat);
    node.name = `leg_${leg.name}_${side < 0 ? 'R' : 'L'}`;
    node.position.set(leg.at[0], leg.at[1], leg.at[2] * side);
    node.castShadow = true;
    node.userData.phase = leg.name === 'front' ? (side < 0 ? 0 : Math.PI) : (side < 0 ? Math.PI : 0);
    node.userData.arm = !!leg.arm;
    group.add(node);
    legNodes.push(node);
  }

  // Put the feet exactly on the ground (y = 0)
  const box = new THREE.Box3().setFromObject(group);
  group.children.forEach(c => (c.position.y -= box.min.y));
  group.updateMatrixWorld(true);

  // Walk cycle: each leg swings forward/back around its hip (z axis)
  const hip = p.legs[0].at[1];
  const dur = 0.9 * Math.sqrt(Math.max(hip, 0.4)); // big animals take slower strides
  const tracks = [];
  for (const n of legNodes) {
    const times = [], vals = [];
    const amp = n.userData.arm ? 0.12 : 0.38;
    for (let k = 0; k <= 12; k++) {
      const t = (k / 12) * dur;
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.sin((k / 12) * Math.PI * 2 + n.userData.phase) * amp);
      times.push(t); vals.push(q.x, q.y, q.z, q.w);
    }
    tracks.push(new THREE.QuaternionKeyframeTrack(`${n.name}.quaternion`, times, vals));
  }
  const clip = new THREE.AnimationClip('Walk', dur, tracks);
  return { group, clip };
}

export const SPECIES_IDS = Object.keys(SPECIES);

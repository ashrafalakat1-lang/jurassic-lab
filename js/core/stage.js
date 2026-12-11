/**
 * stage.js — one reusable Three.js "stage" (renderer + scene + camera + loop).
 *
 * Every 3D section (Lost World, Database, Size Lab) creates its own stage on
 * the first visit (lazy loading) and the stage pauses itself when its view is
 * hidden, so only the section you are looking at costs any GPU time.
 *
 * Quality is chosen from the device: phones get a lower pixel ratio and
 * smaller shadow maps, which is the single biggest win for mobile performance.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/** Rough device tier used to scale quality. */
export const QUALITY = (() => {
  const mobile = matchMedia('(max-width: 820px), (pointer: coarse)').matches;
  const cores = navigator.hardwareConcurrency || 4;
  const low = mobile || cores <= 4;
  return {
    mobile, low,
    pixelRatio: Math.min(window.devicePixelRatio || 1, low ? 1.5 : 2),
    shadowMap: low ? 1024 : 2048,
    shadows: true,
    density: low ? 0.5 : 1,   // multiplier for scenery counts
  };
})();

export function webglSupported() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}

/**
 * @param {HTMLElement} container  element the canvas fills
 * @param {object} o  { fov, near, far, fog:[color,near,far], background, shadows }
 */
export function createStage(container, o = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'stage';
  container.prepend(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !QUALITY.low, alpha: !!o.alpha, powerPreference: 'high-performance' });
  if (o.alpha) renderer.setClearAlpha(0);
  renderer.setPixelRatio(QUALITY.pixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Neutral tone mapping keeps the warm browns and greens saturated;
  // ACES looks cinematic but drains colour out of mid-tones.
  renderer.toneMapping = THREE.NeutralToneMapping ?? THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = o.exposure ?? 1.0;
  if (o.shadows !== false && QUALITY.shadows) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  const scene = new THREE.Scene();
  if (o.background) scene.background = new THREE.Color(o.background);
  if (o.fog) scene.fog = new THREE.Fog(o.fog[0], o.fog[1], o.fog[2]);

  // An orthographic camera has no perspective, so two objects of the same size
  // look the same size wherever they stand. That matters for honest comparison.
  const camera = o.ortho
    ? new THREE.OrthographicCamera(-10, 10, 10, -10, o.near ?? 0.1, o.far ?? 2000)
    : new THREE.PerspectiveCamera(o.fov ?? 50, 1, o.near ?? 0.1, o.far ?? 2000);
  camera.userData.viewHeight = o.viewHeight ?? 20;   // metres visible top to bottom
  camera.position.set(0, 2, 8);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;            // gives the camera weight/smoothness
  controls.dampingFactor = 0.06;
  controls.screenSpacePanning = false;

  const clock = new THREE.Clock();
  const updaters = new Set();
  let raf = 0, running = false;

  function resize() {
    const w = container.clientWidth || 1, h = container.clientHeight || 1;
    renderer.setSize(w, h, false);
    if (camera.isOrthographicCamera) {
      const vh = camera.userData.viewHeight, vw = vh * (w / h);
      camera.left = -vw / 2; camera.right = vw / 2;
      camera.top = vh / 2; camera.bottom = -vh / 2;
    } else {
      camera.aspect = w / h;
    }
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  function frame() {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);   // clamp after a tab switch
    const t = clock.elapsedTime;
    controls.update();
    updaters.forEach(fn => fn(dt, t));
    renderer.render(scene, camera);
  }

  const stage = {
    canvas, renderer, scene, camera, controls,
    /** register a per-frame callback; returns an unsubscribe function */
    onFrame(fn) { updaters.add(fn); return () => updaters.delete(fn); },
    start() { if (!running) { running = true; clock.getDelta(); frame(); } },
    stop() { running = false; cancelAnimationFrame(raf); },
    resize,
    dispose() {
      stage.stop(); ro.disconnect(); controls.dispose();
      scene.traverse(obj => {
        obj.geometry?.dispose?.();
        const m = obj.material;
        if (Array.isArray(m)) m.forEach(x => x.dispose()); else m?.dispose?.();
      });
      renderer.dispose(); canvas.remove();
    },
  };
  return stage;
}

/** Standard outdoor lighting: sun + sky bounce, with a shadow camera that fits `span` metres. */
export function addDaylight(scene, { span = 40, sun = '#ffe6c2', sky = '#9fd3ff', ground = '#3c4a2a', intensity = 2.6, dir = [1, 1.4, 0.8] } = {}) {
  const hemi = new THREE.HemisphereLight(sky, ground, 1.1);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(sun, intensity);
  key.position.set(dir[0] * span, dir[1] * span, dir[2] * span);
  if (QUALITY.shadows) {
    key.castShadow = true;
    key.shadow.mapSize.set(QUALITY.shadowMap, QUALITY.shadowMap);
    const c = key.shadow.camera;
    c.left = -span; c.right = span; c.top = span; c.bottom = -span;
    c.near = 1; c.far = span * 4;
    key.shadow.bias = -0.0012;
    key.shadow.normalBias = 0.04;
  }
  scene.add(key);
  const fill = new THREE.DirectionalLight('#bcd3ff', 0.35);
  fill.position.set(-span, span * 0.6, -span * 0.5);
  scene.add(fill);
  return { hemi, key, fill };
}

/**
 * Frame an object so it fills the view.
 *
 * A bounding SPHERE is the easy way to do this, but it wastes a lot of screen
 * on long thin animals. Instead we work out the distance needed to fit the
 * box's height and its width separately, and take whichever is larger.
 */
export function frameObject(camera, controls, object, { azimuth = 0.9, elevation = 0.28, zoom = 1, margin = 1.18 } = {}) {
  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  const tanY = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
  const tanX = tanY * Math.max(camera.aspect, 0.4);
  const distH = (size.y * 0.5) / tanY;
  const distW = (Math.max(size.x, size.z) * 0.5) / tanX;
  const dist = Math.max(distH, distW) * margin * zoom;
  camera.position.set(
    centre.x + Math.cos(azimuth) * Math.cos(elevation) * dist,
    centre.y + Math.sin(elevation) * dist,
    centre.z + Math.sin(azimuth) * Math.cos(elevation) * dist,
  );
  controls.target.copy(centre);
  controls.update();
  return { box, size, centre, dist };
}

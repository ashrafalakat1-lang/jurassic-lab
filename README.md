# Jurassic Lab — Explore the Lost World

An interactive 3D prehistoric exploration built for the Hour of AI / Hack Club
Explorables Challenge. Nine sections: explore a landscape, study eight
dinosaurs, read their stories, excavate fossils, compare sizes, scrub a
timeline, run an extinction experiment, hear reconstructed sounds, and take a
final challenge.

Plain HTML, CSS and JavaScript with Three.js. No build step, no framework,
no AI-generated images or audio.

---

## Run it

The app loads `.glb` model files with `fetch()`, and browsers block that when a
page is opened straight from disk (`file://`). So it needs a server — any one
will do:

```bash
cd jurassic-lab
python3 -m http.server 8000      # then open http://localhost:8000
# or:  npx serve .
```

### Deploy to Netlify

Drag the folder onto netlify.com/drop, or connect the repo. `netlify.toml` is
already set up: there is no build command, the publish folder is `.`, and the
models and library are served with long cache headers.

---

## How the project is organised

```
index.html              the shell: header, nav, the nine <section> views
netlify.toml            deployment config
css/style.css           all styling, written in one file, section by section
models/                 the eight dinosaurs as .glb, plus LICENSE and manifest
vendor/                 Three.js and the three add-ons used (no CDN needed)
js/
  main.js               boot, loading screen, hash router, header, passport
  core/
    stage.js            a reusable Three.js renderer + camera + render loop
    models.js           downloads and parses the GLB files once, clones them
    nature.js           code-generated trees, ferns, rocks, water, volcano
    audio.js            the whole sound engine, synthesised with Web Audio
    store.js            explorer passport progress (localStorage)
    ui.js               small helpers: safe HTML, toasts, error panels
  data/
    dinos.js            the eight dinosaurs: facts, anatomy, stories, sources
    content.js          timeline, fossils, extinction evidence, quiz
    ecosim.js           the Extinction Lab's ecosystem model (tested on its own)
  sections/             one file per section, all with the same tiny contract
tools/
  dinoFactory.js        builds the dinosaur meshes from code
  build-models.mjs      exports them to models/*.glb
tests/                  Playwright scripts and the ecosystem model test
```

### The section contract

Every file in `js/sections/` exports one function:

```js
export function create(container) {
  // build the section inside `container`
  return {
    show()    {},   // called each time the section becomes visible
    hide()    {},   // called when leaving it (3D sections pause here)
    destroy() {},   // called if the section is torn down
  };
}
```

`main.js` imports a section the first time you open it (`await import(...)`),
keeps the instance, and calls `show`/`hide` after that. This is why the first
visit to a section takes a moment and later visits are instant — and why only
the section you are looking at uses any GPU time.

---

## The parts worth explaining

### 1. The dinosaur models are built from code

There are no downloaded models in this project. `tools/dinoFactory.js` builds
each animal from a **spine**: a list of control points along the body, each
giving a position and a half-width and half-height.

```js
spine: [[-6.6, 2.55, .03, .03],   // tail tip:  [x, y, halfWidth, halfHeight]
        [-0.6, 3.95, .72, .88],   // hips:      widest part of the body
        [ 4.45, 4.55, .45, .62]]  // head
```

A smooth curve is drawn through those points, an oval ring of vertices is
wrapped around the curve at regular steps, and neighbouring rings are joined
with triangles — a technique called *lofting*. Legs are smaller lofts kept as
separate named nodes so they can swing, and features like Stegosaurus' plates
or Spinosaurus' sail are built from simple shapes and merged in.

Colour is stored per vertex: darker along the back, paler on the belly. That
pattern is called **countershading** and most living animals use it.

Every number is in **metres**, so the models are true to published size
estimates — which is what makes the Size Lab honest.

To rebuild the `.glb` files after editing the factory:

```bash
npm install three@0.170.0
node tools/build-models.mjs
```

**Using different models instead.** Drop any GLB into `models/` with the same
filename and add its real body length to `models/manifest.json`:

```json
"trex": { "file": "models/trex.glb", "length": 12.3 }
```

`js/core/models.js` will re-scale it to that length and stand it on the ground
automatically. Record the new licence in `models/LICENSE.txt`. Quaternius'
CC0 dinosaur pack is a good drop-in source.

### 2. The landscape is a maths function, not a heightmap image

In `js/sections/lostworld.js`:

```js
function height(x, z) {
  let h = 7 + Math.sin(x * 0.033) * 1.6 + Math.cos(z * 0.027) * 1.9 + ...
  const river = ramp(1 - Math.abs(z - riverZ(x)) / 24);
  h = h * (1 - river) + (-4.4) * river;     // blend a river bed in
  ...
}
```

Hills come from layered sine waves. The river and lake are **blended in** at a
fixed bed depth rather than subtracted, which guarantees they sit below the
water line everywhere while the land never floods. The same function places
every tree, positions the markers and keeps the camera above ground.

Scenery is drawn with `InstancedMesh`: one draw call for hundreds of copies.
That is the single biggest reason a forest of 400 trees runs on a phone.

### 3. Quality scales to the device

`js/core/stage.js` picks a tier once at startup from screen size and CPU cores,
and everything reads from it:

```js
QUALITY = { mobile, low, pixelRatio, shadowMap, density }
```

Low-power devices get a 1.5× pixel ratio instead of 2×, 1024px shadow maps
instead of 2048, half the scenery, and no antialiasing.

### 4. The Size Lab uses an orthographic camera on purpose

With a normal perspective camera, whichever animal stands closer looks bigger —
which would make a size comparison dishonest. An orthographic camera has no
perspective, so equal sizes really do look equal. That is how scale drawings
work in science, and it is why the Size Lab looks like graph paper.

Framing is worked out from the bounding box, converting the row's total width
into a view height using the canvas aspect ratio, so the chart always fits.

### 5. All the audio is synthesised, live, by code

`js/core/audio.js` contains no audio files. Wind is filtered noise with a
sweeping filter; a river is narrow-band noise; rain is hiss plus scheduled
droplets. Dinosaur calls are built from an oscillator, a pitch bend, a tremolo
"growl", band-pass **formants** (the resonant peaks that give a voice its
character) and a filter that opens and closes like a mouth.

Nothing plays until you click: the `AudioContext` is only created inside a
click handler, which is also what browsers require.

The Sounds section is explicit that these are reconstructions, not recordings,
and tags each one by how well supported it is. Parasaurolophus is the only call
with real acoustic grounding — its hollow crest has been CT-scanned and
modelled as a resonating pipe.

### 6. The Extinction Lab runs a real (if simple) model

`js/data/ecosim.js` is deliberately separate from the interface so it can be
read and tested on its own. Six groups, each with a food source, a demand set
by body size, a shelter factor, and a *floor* — the fraction that rides out bad
times as seeds, spores, cysts or burrowing animals. Each month:

```
new = old + growth · old · (1 − old) − losses · old
```

That is the standard logistic growth rule. Plants are limited by light, with a
compensation point below which dim light is worth nothing. Animals are limited
by whether their food supply covers what a body that size needs. **Reaching
zero is permanent** — the most important rule in the model.

Run the test to see it reproduce the real pattern:

```bash
node tests/ecosim.test.mjs
```

```
Asteroid impact  (end / lowest point)
  plants 100%/11%  plankton 97%/3%  insects 100%/99%
  small 100%/97%   bigherb 0%/0%    bigcarn 0%/0%
```

Large animals die out, plants crash to a tenth and recover from the seed bank,
and small detritus-eaters barely notice. That matches the fossil record — and
"volcanism only" stresses everything without wiping anything out, which is why
the asteroid is treated as the trigger.

### 7. Honesty markers everywhere

Every fact in `js/data/` carries a tag:

| tag | meaning |
|---|---|
| `evidence` | fossils directly show this |
| `hypothesis` | reasoned from living relatives or physics, not proven |
| `debated` | specialists actively disagree |
| `art` | an artistic choice made for this project |

This is the part that makes it a science project rather than a dinosaur poster.
Body masses are shown as ranges because nobody has weighed a dinosaur.

---

## Testing

The `tests/` folder holds the scripts used during development. They need
Chrome and `playwright-core`, and a server running on port 8765.

```bash
npm install playwright-core
python3 -m http.server 8765 &

node tests/ecosim.test.mjs          # the extinction model (no browser needed)
node tests/e2e.mjs 1440 900         # every section at desktop size
node tests/e2e.mjs 390 844          # every section at phone size
node tests/app.mjs database out.png # screenshot one section
```

`e2e.mjs` opens all nine sections, checks each renders, runs the whole quiz,
starts the audio engine, and reports any console error or horizontal overflow.

Add `?debug` to the URL to get `window.JL_debug` in the Lost World, which
exposes the scene, camera, markers and the height function.

---

## Accessibility and browser support

- Needs WebGL. Without it, a clear message appears and the non-3D sections
  (Timeline, Fossil Lab, Extinction Lab, Sounds, Challenge) still work.
- Every control is a real button or input, reachable by keyboard, with a
  visible focus ring and a 44px minimum touch target.
- The timeline has a slider as well as the draggable band.
- `prefers-reduced-motion` turns off animation.
- Progress is saved in `localStorage` and the app works fine if that is blocked.

---

## Credits and licences

- **Dinosaur models** — original work for this project, built from code,
  released CC0. See `models/LICENSE.txt`.
- **All sounds** — synthesised in the browser by `js/core/audio.js`. No audio
  files, no recordings, no AI-generated audio.
- **All artwork** — code-generated (SVG, canvas and Three.js geometry). No
  AI-generated images.
- **Three.js** r170 — MIT licence, vendored in `vendor/` with its licence file.
- **Fonts** — Big Shoulders Display and Manrope from Google Fonts (Open Font
  Licence).
- **Scientific sources** — listed per dinosaur in the database, and all
  together at the end of the Challenge. Key references include Erickson et al.
  2004 on tyrannosaur growth, Turner et al. 2007 on Velociraptor quill knobs,
  Alvarez et al. 1980 on the iridium layer, Schulte et al. 2010 on Chicxulub,
  and Ibrahim et al. 2020 on the Spinosaurus tail.

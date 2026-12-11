/**
 * build-models.mjs — bakes the code-built dinosaurs into real .glb files.
 *
 *   npm install three@0.170.0     (once, in the project folder)
 *   node tools/build-models.mjs
 *
 * Output: models/<id>.glb (one per species, with a "Walk" animation clip)
 * The GLTFExporter normally runs in a browser, so we add a tiny FileReader
 * stand-in for Node.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { buildDino, SPECIES_IDS } from './dinoFactory.js';

globalThis.FileReader = class {
  readAsArrayBuffer(blob) { blob.arrayBuffer().then(b => { this.result = b; this.onloadend?.(); }); }
  readAsDataURL(blob) { blob.arrayBuffer().then(b => { this.result = 'data:application/octet-stream;base64,' + Buffer.from(b).toString('base64'); this.onloadend?.(); }); }
};

mkdirSync(new URL('../models/', import.meta.url), { recursive: true });
const exporter = new GLTFExporter();
for (const id of SPECIES_IDS) {
  const { group, clip } = buildDino(id);
  const glb = await exporter.parseAsync(group, { binary: true, animations: [clip] });
  writeFileSync(new URL(`../models/${id}.glb`, import.meta.url), Buffer.from(glb));
  console.log(`${id}.glb`, (glb.byteLength / 1024).toFixed(0), 'KB');
}

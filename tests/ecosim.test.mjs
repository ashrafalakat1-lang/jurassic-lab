/* Checks that the Extinction Lab model reproduces the pattern the fossil
   record actually shows, rather than any pattern at all.
   Run: node tests/ecosim.test.mjs */
import { simulate, SCENARIOS, GROUPS } from '../js/data/ecosim.js';
const pc = v => (v*100).toFixed(0)+'%';
let fails = 0;
const check = (name, ok, detail='') => { console.log((ok?'  PASS  ':'  FAIL  ')+name+(detail?' — '+detail:'')); if(!ok) fails++; };

for (const [k,s] of Object.entries(SCENARIOS)) {
  const { final, series } = simulate(s);
  const low = id => Math.min(...series[id]);
  console.log(`\n${s.label}  (end / lowest point)`);
  console.log('  ' + GROUPS.map(g=>`${g.id} ${pc(final[g.id])}/${pc(low(g.id))}`).join('  '));

  if (k === 'none') {
    check('control: nothing is harmed', GROUPS.every(g => low(g.id) > 0.9));
  }
  if (k === 'impact' || k === 'both') {
    check('large plant-eaters die out', final.bigherb === 0, pc(final.bigherb));
    check('large predators die out', final.bigcarn === 0, pc(final.bigcarn));
    check('small animals survive', final.small > 0.3, pc(final.small));
    check('detritivores survive', final.insects > 0.3, pc(final.insects));
    check('plants crash but recover', low('plants') < 0.3 && final.plants > 0.5, `${pc(low('plants'))} → ${pc(final.plants)}`);
    check('plankton crash hardest in the sea', low('plankton') < 0.2, pc(low('plankton')));
  }
  if (k === 'volcano') {
    check('volcanism alone wipes out nobody', GROUPS.every(g => final[g.id] > 0));
    check('but large animals are visibly stressed', low('bigherb') < 0.9, pc(low('bigherb')));
    check('plankton suffer from acidification', low('plankton') < 0.85, pc(low('plankton')));
  }
}
console.log(fails ? `\n${fails} CHECK(S) FAILED` : '\nAll ecosystem checks passed');
process.exit(fails ? 1 : 0);

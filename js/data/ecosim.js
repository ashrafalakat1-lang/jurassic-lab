/**
 * ecosim.js — the simplified ecosystem model used by the Extinction Lab.
 *
 * It lives in its own file so it can be read and tested on its own
 * (tests/ecosim.test.mjs), separately from the interface that drives it.
 *
 * THE IDEA IN ONE LINE
 * Sunlight feeds plants, plants feed big plant-eaters, big plant-eaters feed
 * big predators — so anything that needs a lot of food every day is in trouble
 * the moment that chain breaks.
 *
 * HOW A POPULATION CHANGES EACH MONTH
 * Every group uses the same logistic rule, the standard way biologists model
 * a population with a limited food supply:
 *
 *     new = old + growth·old·(1 − old) − losses·old
 *
 * `old·(1 − old)` means growth is fastest when a population is well below its
 * normal level and slows as it fills back up. Three things differ per group:
 *
 *   food    what it eats, which decides its food supply that month
 *   demand  how much it needs — body size, where 1.0 is a very large animal
 *   refuge  0–1: how well it shelters, fasts, hibernates or switches foods
 *   floor   the fraction that rides out bad times in a protected form:
 *           seeds and roots underground, spores, cysts, eggs, burrows
 *
 * The floor is the reason plants come back. After the real impact there is a
 * "fern spike" in the fossil record: a layer stuffed with fern spores, because
 * ferns recolonised the dead landscape from spores that survived the dark.
 *
 * Reaching zero is permanent. That is the most important rule in the model.
 */

export const GROUPS = [
  { id: 'plants',   name: 'Land plants',            food: 'sun',     demand: 1.00, refuge: 0.55, floor: 0.10, colour: '#8fd16a', note: 'Seeds and roots wait underground even when every leaf dies.' },
  { id: 'plankton', name: 'Ocean plankton',         food: 'sun',     demand: 1.00, refuge: 0.15, floor: 0.03, colour: '#5fd0d6', note: 'Floating plants have nowhere to hide from darkness.' },
  { id: 'insects',  name: 'Insects & detritivores', food: 'dead',    demand: 0.20, refuge: 0.90, floor: 0.12, colour: '#f2c14e', note: 'Eat dead material, which does not need sunlight.' },
  { id: 'small',    name: 'Small mammals & birds',  food: 'mixed',   demand: 0.30, refuge: 0.80, floor: 0.06, colour: '#ffb155', note: 'Small bodies, burrows, seeds and insects.' },
  { id: 'bigherb',  name: 'Large plant-eaters',     food: 'plants',  demand: 0.80, refuge: 0.10, floor: 0,    colour: '#c2703c', note: 'Need hundreds of kilos of living plants every day.' },
  { id: 'bigcarn',  name: 'Large predators',        food: 'animals', demand: 0.55, refuge: 0.08, floor: 0,    colour: '#ff7a3d', note: 'Depend on large plant-eaters, so they fall last and hardest.' },
];

export const SCENARIOS = {
  impact:  { label: 'Asteroid impact', block: 92, months: 20, cool: 10, acid: 35,
    text: 'A 10 km asteroid strikes. Dust and sulfur droplets thrown into the stratosphere cut sunlight sharply for a few years.' },
  volcano: { label: 'Volcanism only',  block: 25, months: 44, cool: 5,  acid: 60,
    text: 'The Deccan Traps erupt over a long period. Cooling and ocean acidification are serious, but the darkness is far less severe.' },
  both:    { label: 'Both together',   block: 94, months: 26, cool: 12, acid: 65,
    text: 'The impact lands on an already-stressed world. This is close to what most researchers think happened.' },
  none:    { label: 'Neither',         block: 4,  months: 2,  cool: 0,  acid: 5,
    text: 'A control run: an ordinary Cretaceous world, to show what the model does when nothing goes wrong.' },
};

export const MONTHS = 72;
const EXTINCT_BELOW = 0.03;
const GROW = 0.5;        // how fast a group rebuilds when well fed
const UPKEEP = 0.03;     // background losses each month
/* A healthy population settles just below 1 because of upkeep. We divide the
   output by that level so an untouched world reads as a clean 100%. */
const HEALTHY = 1 - UPKEEP / GROW;

/**
 * Light actually usable by a plant. Below roughly 5% of full sunlight, a leaf
 * burns more sugar than it makes — the "compensation point" — so very dim
 * light is worth nothing at all.
 */
const usableLight = (light) => Math.max(0, light - 0.05) / 0.95;

/**
 * @param {{block:number, months:number, cool:number, acid:number}} par
 * @returns {{series: Record<string, number[]>, final: Record<string, number>, light: number[]}}
 */
export function simulate(par) {
  const pop = Object.fromEntries(GROUPS.map(g => [g.id, HEALTHY]));
  const series = Object.fromEntries(GROUPS.map(g => [g.id, []]));
  const lightSeries = [];

  for (let t = 0; t < MONTHS; t++) {
    // Sunlight is fully cut during the dark period, then dust settles out of
    // the sky over about 14 months.
    const inDark = t < par.months;
    const fade = inDark ? 1 : Math.max(0, 1 - (t - par.months) / 14);
    const light = 1 - (par.block / 100) * fade;
    const cold = (par.cool / 15) * fade;                  // 0–1 cold stress
    const acid = (par.acid / 100) * (inDark ? 1 : 0.4);
    lightSeries.push(light);

    const next = { ...pop };
    for (const g of GROUPS) {
      if (pop[g.id] === 0) { next[g.id] = 0; continue; }   // extinction is permanent

      // 1. How much food is on offer this month?
      let supply;
      switch (g.food) {
        case 'sun':     supply = usableLight(light); break;
        case 'plants':  supply = pop.plants; break;
        case 'animals': supply = pop.bigherb; break;
        // dead material is plentiful at first, then runs down with the living world
        case 'dead':    supply = 0.40 + 0.60 * Math.max(pop.plants, pop.bigherb, pop.small); break;
        default:        supply = 0.45 * pop.plants + 0.40 * pop.insects + 0.15; break;
      }

      // 2. Is that enough for a body this size?
      const ratio = supply / g.demand;
      const growth = GROW * Math.min(1, ratio);
      let losses = UPKEEP + cold * (1 - g.refuge) * 0.10;
      // starvation: what is missing, softened by how well the group can shelter
      if (ratio < 1) losses += (1 - ratio) * (1 - g.refuge) * 0.55;
      if (g.id === 'plankton') losses += acid * 0.10;

      // 3. Logistic step
      let v = pop[g.id] + growth * pop[g.id] * (1 - pop[g.id]) - losses * pop[g.id];
      if (v < g.floor) v = g.floor;                        // the protected remnant
      if (v < EXTINCT_BELOW) v = 0;
      next[g.id] = Math.max(0, Math.min(1, v));
    }
    Object.assign(pop, next);
    for (const g of GROUPS) series[g.id].push(Math.min(1, pop[g.id] / HEALTHY));
  }
  const final = Object.fromEntries(GROUPS.map(g => [g.id, Math.min(1, pop[g.id] / HEALTHY)]));
  return { series, final, light: lightSeries };
}

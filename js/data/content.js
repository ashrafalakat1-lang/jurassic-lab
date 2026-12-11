/**
 * content.js — content for the timeline, fossil lab, extinction lab,
 * sound notes and the final challenge.
 *
 * Same certainty tags as dinos.js: evidence / hypothesis / debated / art.
 */

/* ============================ TIMELINE ============================ */

export const PERIODS = [
  {
    id: 'triassic', name: 'Triassic', from: 252, to: 201, colour: '#b4552f',
    tagline: 'Dinosaurs begin — as a minor group',
    world: 'All land was joined in one supercontinent, Pangaea. Its interior was a baking desert, and the poles had no ice. There were no flowers and no grass: forests were conifers, ferns, cycads and horsetails.',
    life: [
      { name: 'Eoraptor', what: 'One of the earliest known dinosaurs, about 1 m long', dino: true },
      { name: 'Herrerasaurus', what: 'An early predatory dinosaur from Argentina', dino: true },
      { name: 'Plateosaurus', what: 'An early long-necked plant-eater, ancestor-shaped for sauropods', dino: true },
      { name: 'Postosuchus', what: 'A large crocodile-line predator — NOT a dinosaur', dino: false },
      { name: 'Eudimorphodon', what: 'An early pterosaur — a flying reptile, NOT a dinosaur', dino: false },
      { name: 'Morganucodon', what: 'An early mammal relative, the size of a shrew', dino: false },
    ],
    events: [
      { tag: 'evidence', text: 'The period opens just after the Permian–Triassic extinction, the worst in Earth\'s history, which removed the great majority of marine species.' },
      { tag: 'evidence', text: 'The oldest widely accepted dinosaurs appear about 235–230 million years ago in what is now Argentina and Brazil.' },
      { tag: 'evidence', text: 'For most of the Triassic, crocodile-line reptiles were the dominant large animals. Dinosaurs were a small part of the fauna.' },
      { tag: 'evidence', text: 'The first pterosaurs take to the air, and the first true mammals appear — both small and both overshadowed.' },
      { tag: 'hypothesis', text: 'An extinction at the end of the Triassic, linked to enormous volcanic eruptions as Pangaea tore apart, removed many competitors and left dinosaurs to expand.' },
    ],
  },
  {
    id: 'jurassic', name: 'Jurassic', from: 201, to: 145, colour: '#4f8f4a',
    tagline: 'The age of giants',
    world: 'Pangaea split apart and new seaways opened. The climate turned warm and humid, and lush conifer forests spread. Still no flowering plants — the undergrowth was ferns and horsetails.',
    life: [
      { name: 'Brachiosaurus', what: 'A 12 m-tall sauropod feeding high in the canopy', dino: true },
      { name: 'Stegosaurus', what: 'A plated plant-eater with a spiked tail', dino: true },
      { name: 'Allosaurus', what: 'The major predator of the Morrison Formation', dino: true },
      { name: 'Diplodocus', what: 'A 25 m sauropod with a whip-like tail', dino: true },
      { name: 'Archaeopteryx', what: 'A feathered dinosaur close to the origin of birds', dino: true },
      { name: 'Ichthyosaurs', what: 'Dolphin-shaped marine reptiles — NOT dinosaurs', dino: false },
    ],
    events: [
      { tag: 'evidence', text: 'Sauropods reach enormous sizes. Air-filled bones and fast growth are what made bodies this large possible.' },
      { tag: 'evidence', text: 'Archaeopteryx, around 150 million years old, preserves feathers and wings alongside teeth and a bony tail.' },
      { tag: 'evidence', text: 'Birds are dinosaurs. Every living bird descends from small feathered theropods like these.' },
      { tag: 'hypothesis', text: 'Wetter, more stable climates and widespread conifer forest supported the huge plant-eating herds this period is famous for.' },
    ],
  },
  {
    id: 'cretaceous', name: 'Cretaceous', from: 145, to: 66, colour: '#3f7fa5',
    tagline: 'Flowers, horns and the last day',
    world: 'Continents drifted close to their modern positions and sea levels were high — a shallow sea even split North America in two. Flowering plants spread rapidly, bringing bees, butterflies and modern-looking forests.',
    life: [
      { name: 'Tyrannosaurus rex', what: 'The last and largest North American tyrannosaur', dino: true },
      { name: 'Triceratops', what: 'A horned plant-eater with a vast skull', dino: true },
      { name: 'Velociraptor', what: 'A small feathered hunter from Mongolia', dino: true },
      { name: 'Spinosaurus', what: 'A sail-backed fish-eater in North Africa', dino: true },
      { name: 'Quetzalcoatlus', what: 'A giraffe-sized pterosaur — NOT a dinosaur', dino: false },
      { name: 'Mosasaurus', what: 'A giant marine lizard — NOT a dinosaur', dino: false },
    ],
    events: [
      { tag: 'evidence', text: 'Flowering plants appear and spread from roughly 125 million years ago, reshaping food chains on land.' },
      { tag: 'evidence', text: 'Horned and duck-billed dinosaurs become extremely abundant in North America, often in large bone beds.' },
      { tag: 'evidence', text: 'A layer of clay rich in iridium marks the end of the period at 66 million years ago, found at sites worldwide.' },
      { tag: 'evidence', text: 'Roughly three-quarters of species disappear. Every dinosaur except the birds is gone.' },
    ],
  },
];

/** Things people often call dinosaurs that are not. Used in the timeline and quiz. */
export const NOT_DINOSAURS = [
  { name: 'Pterosaurs (e.g. Pteranodon)', why: 'Flying reptiles. They are close relatives of dinosaurs but sit on their own branch.' },
  { name: 'Mosasaurs, plesiosaurs, ichthyosaurs', why: 'Marine reptiles. Different groups entirely — some are closer to lizards and snakes.' },
  { name: 'Dimetrodon', why: 'A sail-backed synapsid that died out about 40 million years BEFORE the first dinosaur. It is closer to us than to a dinosaur.' },
  { name: 'Woolly mammoth, sabre-tooth cat', why: 'Ice Age mammals, tens of millions of years after the dinosaurs.' },
  { name: 'Birds', why: 'Trick entry: birds ARE dinosaurs — the only branch that survived.' },
];

/* ============================ FOSSIL LAB ============================ */
/*
 * Each specimen is drawn as code (an SVG path) so nothing is traced from a
 * photograph. `dig` gives the buried shape; `answer` is the dinosaur it
 * belongs to; `learn` explains what a palaeontologist gets from it.
 */
export const FOSSILS = [
  {
    id: 'tooth-trex', name: 'A large conical tooth', answer: 'trex', icon: 'tooth',
    found: 'Hell Creek Formation, Montana · 66 million years old',
    clue: 'Thick and banana-shaped in cross-section with coarse serrations, about 25 cm long including the root.',
    learn: 'Tooth shape reveals diet. A thick cone resists twisting forces, which fits an animal that bit through bone, while thin blade-like teeth suit slicing flesh. Serration size can even help identify the species.',
    tag: 'evidence',
  },
  {
    id: 'horn-tri', name: 'A long brow horn core', answer: 'triceratops', icon: 'horn',
    found: 'Hell Creek Formation, Montana · 66 million years old',
    clue: 'A bony core about 90 cm long, curved forward. In life it was covered by a keratin sheath, so the real horn was longer still.',
    learn: 'Horn cores show growth rings and healed injuries. Punctures matching another individual\'s horns tell us these animals fought each other, not only predators.',
    tag: 'evidence',
  },
  {
    id: 'claw-velo', name: 'A sickle-shaped foot claw', answer: 'velociraptor', icon: 'claw',
    found: 'Djadochta Formation, Mongolia · 75 million years old',
    clue: 'A sharply curved claw core about 6.5 cm along the outer edge, from the second toe.',
    learn: 'Claw curvature can be compared with living birds. Strongly hooked claws in eagles and hawks grip struggling prey, which is why many researchers think this claw pinned rather than slashed.',
    tag: 'debated',
  },
  {
    id: 'vert-brach', name: 'A hollow neck vertebra', answer: 'brachiosaurus', icon: 'vertebra',
    found: 'Morrison Formation, Colorado · 152 million years old',
    clue: 'A bone nearly a metre long but startlingly light, full of air chambers separated by thin walls.',
    learn: 'Air spaces inside bone show that sauropods had a bird-like air-sac breathing system. This is how a neck that long could be held up at all — and it is strong evidence for the dinosaur–bird link.',
    tag: 'evidence',
  },
  {
    id: 'plate-steg', name: 'A broad kite-shaped plate', answer: 'stegosaurus', icon: 'plate',
    found: 'Morrison Formation, Wyoming · 150 million years old',
    clue: 'A thin plate about 60 cm tall, its surface scored with branching grooves.',
    learn: 'The grooves carried blood vessels, so the plate was living tissue covered in skin, not dead armour. That makes cooling and display both plausible — and the argument is still open.',
    tag: 'debated',
  },
  {
    id: 'jaw-spino', name: 'A snout tip with conical teeth', answer: 'spinosaurus', icon: 'jaw',
    found: 'Kem Kem Beds, Morocco · 95 million years old',
    clue: 'A long narrow jaw fragment. The teeth are smooth cones without serrations, and the nostril sits far back.',
    learn: 'Unserrated cones are gripping teeth, not cutting teeth — the pattern seen in fish-eaters such as gharials. Chemical isotopes locked in the enamel add independent evidence of a watery life.',
    tag: 'evidence',
  },
  {
    id: 'club-anky', name: 'A fused mass of tail bone', answer: 'ankylosaurus', icon: 'club',
    found: 'Hell Creek Formation, Montana · 66 million years old',
    clue: 'Two large plates of bone fused around the final tail vertebrae, forming a solid knob.',
    learn: 'Because the club\'s mass and the tail\'s stiffness can both be measured, engineers can calculate the force of a swing. That is how we know a large club could, in principle, break bone.',
    tag: 'hypothesis',
  },
  {
    id: 'crest-para', name: 'A hollow curved tube of bone', answer: 'parasaurolophus', icon: 'crest',
    found: 'Dinosaur Park Formation, Alberta · 75 million years old',
    clue: 'A tube around 1.2 m long sweeping back from the skull, hollow along its whole length and closed at the tip.',
    learn: 'CT scanning maps the air passage without cutting the fossil. Treating that passage as a musical pipe lets researchers calculate the pitch it would resonate at — science turning a bone into a sound.',
    tag: 'evidence',
  },
];

/** How fossils form and what each type of evidence gives us. */
export const FOSSIL_SCIENCE = [
  { title: 'Burial comes first', text: 'A body must be covered quickly — by river sand, volcanic ash or a dune collapse — before scavengers and weather destroy it. This is why floodplains and deserts give us most dinosaur fossils.' },
  { title: 'Minerals replace bone', text: 'Groundwater carries dissolved minerals into the tiny spaces inside bone. Over millions of years the bone turns to rock while keeping its shape, and sometimes its internal structure.' },
  { title: 'Dating the rock, not the bone', text: 'Ages come from volcanic ash layers above and below the fossil. Radioactive elements in those crystals decay at a known rate, which is how 66 million years is measured rather than guessed.' },
  { title: 'Trace fossils count too', text: 'Footprints, nests, eggs, droppings and bite marks record behaviour. A trackway can give walking speed; a coprolite full of bone fragments shows what an animal actually swallowed.' },
  { title: 'What never fossilises', text: 'Colour, soft organs, sounds and most behaviour are rarely preserved. This is the honest limit of the science — and the reason good reconstructions say which parts are inferred.' },
];

/* ============================ EXTINCTION LAB ============================ */

export const KPG_EVIDENCE = [
  { tag: 'evidence', title: 'A worldwide iridium layer', text: 'A thin clay layer at the 66-million-year boundary is enriched in iridium, a metal rare in Earth\'s crust but common in asteroids. It has now been found at sites on every continent.' },
  { tag: 'evidence', title: 'The Chicxulub crater', text: 'A buried crater about 180 km across sits under the Yucatán Peninsula in Mexico. Drilling has dated it to the boundary and recovered its shattered rock.' },
  { tag: 'evidence', title: 'Shocked quartz and glass beads', text: 'Quartz grains with crossing fracture patterns form only under extreme pressure. Tiny glass spheres — melted rock thrown into the sky — are found in the same layer.' },
  { tag: 'evidence', title: 'A record of the day itself', text: 'At the Tanis site in North Dakota, fish are preserved with impact debris lodged in their gills, which points to deposition within hours of the strike.' },
  { tag: 'evidence', title: 'Deccan Traps volcanism', text: 'Vast lava flows in India were erupting across this same interval, releasing carbon dioxide and sulfur over a much longer period.' },
  { tag: 'debated', title: 'How the two combined', text: 'Most researchers treat the asteroid as the trigger. How much the volcanism added — before, during or after — is still actively argued.' },
];

export const SURVIVORS = [
  { group: 'Birds', survived: true, why: 'Small, able to fly to new food, and some ate seeds — which survive long after living plants die.' },
  { group: 'Mammals', survived: true, why: 'Mostly small, often burrowing, and able to eat insects and detritus rather than fresh leaves.' },
  { group: 'Crocodiles', survived: true, why: 'Cold-blooded, able to go months without food, and living in freshwater food chains fed by dead material.' },
  { group: 'Non-bird dinosaurs', survived: false, why: 'All of them needed a lot of food, and the large ones depended on living plants that stopped growing.' },
  { group: 'Pterosaurs', survived: false, why: 'The survivors were all large species by this time, with no small-bodied forms left to scrape through.' },
  { group: 'Ammonites', survived: false, why: 'Their young floated as plankton, and the plankton food web collapsed first.' },
];

/* ============================ SOUNDS ============================ */
/*
 * Notes shown beside every sound. Honesty matters more here than anywhere
 * else in the project: nobody has ever heard a dinosaur.
 */
export const SOUND_NOTES = {
  intro: 'Every sound in Jurassic Lab is generated by code in your browser using the Web Audio API — there are no recordings and no AI-generated audio anywhere in this project. Nobody has ever recorded a dinosaur, so the animal calls below are reconstructions: informed guesses built from anatomy and from the sounds made by their closest living relatives, birds and crocodilians.',
  reasons: {
    trex: { basis: 'Modelled as a closed-mouth boom, the way crocodiles and some large birds vocalise without opening the jaws. Large bodies produce low frequencies.', tag: 'hypothesis' },
    spinosaurus: { basis: 'A bellow with a watery rasp, drawing on crocodilian calls — its anatomy suggests a life spent in and around water.', tag: 'art' },
    brachiosaurus: { basis: 'Very low and slow. The sheer size of the air passages in a 12 m-tall animal would push its voice far below ours.', tag: 'hypothesis' },
    triceratops: { basis: 'A resonant bellow. Ceratopsians have no known specialised sound structure, so this is largely an artistic choice.', tag: 'art' },
    stegosaurus: { basis: 'A low hoot. Stegosaurus has no preserved vocal anatomy at all — this is pure interpretation.', tag: 'art' },
    ankylosaurus: { basis: 'A short grunt, with a nod to the long looping nasal passages preserved inside ankylosaur skulls.', tag: 'hypothesis' },
    parasaurolophus: { basis: 'The best-grounded sound here. Researchers CT-scanned the hollow crest and modelled the air column as a resonating pipe, producing a deep brass-like note.', tag: 'evidence' },
    velociraptor: { basis: 'Bird-like chirps and hisses rather than a roar. Velociraptor was a small feathered animal closely related to birds.', tag: 'hypothesis' },
  },
  ambience: [
    { id: 'jungle', label: 'Forest insects', note: 'Insect chorus. Beetles, cockroaches and early relatives of crickets were abundant well before the dinosaurs.' },
    { id: 'wind', label: 'Wind in the canopy', note: 'Filtered noise shaped by a slow sweeping filter, standing in for wind through conifer needles.' },
    { id: 'river', label: 'River', note: 'Narrow-band noise. Rivers are where most dinosaur fossils come from, because sediment buries bodies quickly.' },
    { id: 'rain', label: 'Rainfall', note: 'Hiss plus individual droplets. Jurassic and Cretaceous climates were generally warm and wet.' },
  ],
};

/* ============================ FINAL CHALLENGE ============================ */

export const QUIZ = [
  {
    q: 'A fossil tooth is a thick cone with coarse serrations, about 25 cm long. Which animal is the best match?',
    options: ['Tyrannosaurus rex', 'Brachiosaurus', 'Parasaurolophus', 'Stegosaurus'], answer: 0,
    why: 'Thick conical teeth resist twisting and suit crushing bone. The three plant-eaters had pegs, beaks or grinding batteries instead.',
  },
  {
    q: 'Which of these is NOT a dinosaur?',
    options: ['Velociraptor', 'Pteranodon', 'Triceratops', 'Archaeopteryx'], answer: 1,
    why: 'Pteranodon is a pterosaur — a flying reptile on its own branch of the family tree. Archaeopteryx is a feathered dinosaur, and birds are dinosaurs too.',
  },
  {
    q: 'In which period did the first dinosaurs appear?',
    options: ['Triassic', 'Jurassic', 'Cretaceous', 'Permian'], answer: 0,
    why: 'The oldest widely accepted dinosaurs are about 235–230 million years old, in the Triassic. They were a minor group for millions of years before becoming dominant.',
  },
  {
    q: 'Roughly how heavy was an adult Velociraptor?',
    options: ['About 15 kg', 'About 150 kg', 'About 1 tonne', 'About 6 tonnes'], answer: 0,
    why: 'Around 15 kg — about the size of a large turkey. Films scaled it up dramatically.',
  },
  {
    q: 'Quill knobs on a Velociraptor forearm bone are evidence of what?',
    options: ['It could fly', 'It had feathers with shafts', 'It was venomous', 'It swam'], answer: 1,
    why: 'Quill knobs are the bumps that anchor shafted feathers in living birds. They show feathers were present, but Velociraptor could not fly.',
  },
  {
    q: 'What is the iridium layer evidence for?',
    options: ['A volcanic winter only', 'An asteroid or comet impact', 'A sudden sea-level fall', 'A magnetic reversal'], answer: 1,
    why: 'Iridium is rare in Earth\'s crust but common in asteroids. A worldwide iridium-rich layer at exactly 66 million years is a key piece of the impact case, backed by the Chicxulub crater.',
  },
  {
    q: 'Which dinosaur\'s hollow head crest has been modelled as a musical resonator?',
    options: ['Ankylosaurus', 'Spinosaurus', 'Parasaurolophus', 'Triceratops'], answer: 2,
    why: 'CT scans of the crest map the air passage inside it. Treating that passage as a pipe gives a predicted deep, brass-like note.',
  },
  {
    q: 'Which statement about Stegosaurus plates is best supported right now?',
    options: ['They were solid armour', 'They were a second brain', 'They were skin-covered and probably used for display', 'They stored water'], answer: 2,
    why: 'Blood-vessel grooves show the plates were living, skin-covered tissue. Display is currently favoured, with heat exchange as a possible side effect — the question is not settled.',
  },
  {
    q: 'Which group of large animals survived the end-Cretaceous extinction?',
    options: ['Pterosaurs', 'Ammonites', 'Birds', 'Mosasaurs'], answer: 2,
    why: 'Birds are the only dinosaur branch that survived. Small size, flight and seed-eating all helped when living plants stopped growing.',
  },
  {
    q: 'Why is a dinosaur\'s body mass always given as a range?',
    options: ['Scientists disagree about metric units', 'Mass is calculated from the skeleton, never weighed', 'Fossils gain weight over time', 'Only juveniles are ever found'], answer: 1,
    why: 'Mass is reconstructed by modelling the body around the bones. Different assumptions about muscle and air spaces give different answers, so an honest figure is a range.',
  },
];

/* ============================ GENERAL SOURCES ============================ */

export const SOURCES = [
  { label: 'Alvarez, Alvarez, Asaro & Michel 1980, "Extraterrestrial cause for the Cretaceous–Tertiary extinction", Science 208', url: 'https://www.science.org/doi/10.1126/science.208.4448.1095' },
  { label: 'Schulte et al. 2010, "The Chicxulub asteroid impact and mass extinction at the Cretaceous–Paleogene boundary", Science 327', url: 'https://www.science.org/doi/10.1126/science.1177265' },
  { label: 'DePalma et al. 2019, "A seismically induced onshore surge deposit at the KPg boundary, North Dakota", PNAS 116(17)', url: 'https://www.pnas.org/doi/10.1073/pnas.1817407116' },
  { label: 'International Commission on Stratigraphy — International Chronostratigraphic Chart', url: 'https://stratigraphy.org/chart' },
  { label: 'Natural History Museum (London) — Dinosaurs', url: 'https://www.nhm.ac.uk/discover/dinosaurs.html' },
  { label: 'American Museum of Natural History — Dinosaurs', url: 'https://www.amnh.org/dinosaurs' },
  { label: 'Smithsonian National Museum of Natural History — Deep Time', url: 'https://naturalhistory.si.edu/exhibits/david-h-koch-hall-fossils-deep-time' },
];

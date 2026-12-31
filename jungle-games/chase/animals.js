// JUNGLE GAMES - the shared wildlife: every animal and every Darwin's Garden crop.
// Real animals (the kinds you also find in Minecraft, none of its designs). Meat only from
// animals that are halal food (cow, sheep, goat, camel, llama, chicken, rabbit); the rest count as "caught" and run off.
// Needs THREE, animals-art.js and wild-art.js. Loaded by chase/ (single player) and battle-royale/ (multiplayer).
'use strict';
const SPECIES = [
  // id, name, meat, size, body, head, kind, extra
  { id:'cow', name:'Cow', meat:true, s:1.3, c:0xf0eee7, h:0xe7ddd0, k:'quad', horns:true, spots:0x292724 },
  { id:'sheep', name:'Sheep', meat:true, s:1.0, c:0xf1efe8, h:0x2e2a28, k:'quad', fluffy:true },
  { id:'goat', name:'Goat', meat:true, s:0.95, c:0xd8d2c4, h:0xd8d2c4, k:'quad', horns:true, beard:true },
  { id:'camel', name:'Camel', meat:true, s:1.5, c:0xc9a06a, h:0xc9a06a, k:'tall', hump:true },
  { id:'llama', name:'Llama', meat:true, s:1.2, c:0xe6dcc8, h:0xe6dcc8, k:'tall', ears:true },
  { id:'chicken', name:'Chicken', meat:true, s:0.55, c:0xfafafa, h:0xfafafa, k:'bird', comb:0xd6332e },
  { id:'rabbit', name:'Rabbit', meat:true, s:0.45, c:0x9a7a5c, h:0x9a7a5c, k:'small', ears:true },
  { id:'pig', name:'Pig', meat:false, s:1.0, c:0xeea0a6, h:0xeea0a6, k:'quad', snout:true },
  { id:'horse', name:'Horse', meat:false, s:1.4, c:0x7a4b2a, h:0x7a4b2a, k:'tall', mane:0x2a1a10 },
  { id:'donkey', name:'Donkey', meat:false, s:1.1, c:0x8c8378, h:0x8c8378, k:'tall', ears:true },
  { id:'mule', name:'Mule', meat:false, s:1.2, c:0x5e4634, h:0x5e4634, k:'tall', ears:true },
  { id:'fox', name:'Fox', meat:false, s:0.7, c:0xe2762c, h:0xe2762c, k:'quad', tail:0xf4efe6, ears:true },
  { id:'wolf', name:'Wolf', meat:false, s:0.9, c:0x8d8b86, h:0x8d8b86, k:'quad', tail:0x8d8b86, ears:true },
  { id:'cat', name:'Cat', meat:false, s:0.55, c:0x3a3a3c, h:0x3a3a3c, k:'quad', tail:0x3a3a3c, ears:true },
  { id:'ocelot', name:'Ocelot', meat:false, s:0.7, c:0xd9a441, h:0xd9a441, k:'quad', tail:0xd9a441, ears:true, spots:0x4a3418 },
  { id:'panda', name:'Panda', meat:false, s:1.2, c:0xf4f4f0, h:0xf4f4f0, k:'quad', patches:0x1c1c1c },
  { id:'polarbear', name:'Polar bear', meat:false, s:1.4, c:0xf3f1ea, h:0xf3f1ea, k:'quad' },
  { id:'armadillo', name:'Armadillo', meat:false, s:0.55, c:0xb08a72, h:0xd2a48c, k:'quad', shell:true },
  { id:'turtle', name:'Turtle', meat:false, s:0.7, c:0x4f8f3c, h:0x7fae5a, k:'turtle' },
  { id:'frog', name:'Frog', meat:false, s:0.45, c:0x6fae3a, h:0x6fae3a, k:'frog' },
  { id:'axolotl', name:'Axolotl', meat:false, s:0.5, c:0xf3a8c8, h:0xf3a8c8, k:'small', gills:0xd65a8a },
  { id:'parrot', name:'Parrot', meat:false, s:0.5, c:0xd6332e, h:0x3a8ee6, k:'bird', fly:true },
  { id:'bee', name:'Bee', meat:false, s:0.3, c:0xf2c12e, h:0x2a2a2a, k:'bee', fly:true },
];
// Darwin's Garden's 11 crops
const PRODUCE = [
  { id:'apple', name:'Apple', c:0xd6332e, f:'round' }, { id:'banana', name:'Banana', c:0xf2d23a, f:'long' },
  { id:'strawberry', name:'Strawberry', c:0xe0303f, f:'berry' }, { id:'orange', name:'Orange', c:0xf28c1e, f:'round' },
  { id:'mango', name:'Mango', c:0xf5a623, f:'oval' }, { id:'blueberry', name:'Blueberries', c:0x3b4fb8, f:'cluster' },
  { id:'tomato', name:'Tomato', c:0xe2402c, f:'round' }, { id:'carrot', name:'Carrot', c:0xf07c1a, f:'cone' },
  { id:'potato', name:'Potato', c:0xb08a56, f:'oval' }, { id:'beans', name:'Beans', c:0x5aa84a, f:'long' },
  { id:'avocado', name:'Avocado', c:0x3d6b2a, f:'oval' },
];

// ---------------------------------------------------------------- models
const haloGeo = new THREE.RingGeometry(0.45, 0.6, 28), haloMat = new THREE.MeshBasicMaterial({ color:0xffe27a, transparent:true, opacity:0.5, side:THREE.DoubleSide });
// the animals themselves are sculpted: tools/animals.mjs -> animals-art.js, shown by wild-art.js
function makeAnimal(sp){ return WildArt.animal(sp); }
function makeProduce(p){
  const g = new THREE.Group();
  g.add(WildArt.crop(p.id));
  const halo = new THREE.Mesh(haloGeo, haloMat);
  halo.rotation.x = -Math.PI / 2; halo.position.y = 0.05; g.add(halo);
  return g;
}


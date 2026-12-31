// NO FREEZES WHILE YOU PLAY (the designer 2026-12-30: "lagged a bit"). Loaded last by both modes, after still.js.
// The graphics card has to learn every new paint, and every animal has to be unpacked, the first time you see one. That used to happen
// in the middle of a run and stopped the picture for up to a second. Here it all happens behind the title, one small piece at a time.
// If you press play before it is done, the rest is done in one go first. The rules of the games never look at any of this.
'use strict';
const Ready = (() => {
  const T = THREE, jobs = [], box = new T.Group(), size = new T.Vector2(); let timer = 0, tests = /[#&-](sim|.*test)/.test(location.hash);
  box.name = 'behind the title';
  /** one picture of a single dot, with everything in it, seen or not: afterwards the card knows every paint and has every shape */
  function meet(all){
    const was = []; scene.add(box); scene.updateMatrixWorld(true); const auto = scene.autoUpdate; scene.autoUpdate = false;
    (all ? scene : box).traverse(o => { was.push(o, o.visible, o.frustumCulled); o.visible = true; o.frustumCulled = false; });
    renderer.getDrawingBufferSize(size); renderer.setScissorTest(true); renderer.setScissor(0, 0, 1, 1);
    try { renderer.render(scene, camera); } finally { renderer.setScissorTest(false); renderer.setScissor(0, 0, innerWidth, innerHeight); scene.autoUpdate = auto; for (let i = 0; i < was.length; i += 3){ was[i].visible = was[i + 1]; was[i].frustumCulled = was[i + 2]; } scene.remove(box); while (box.children.length) box.remove(box.children[0]); }
  }
  const put = o => { if (o) box.add(o); }, mesh = (g, m) => { const o = new T.Mesh(g, m); box.add(o); return o; };
  function run(){ const f = jobs.shift(); if (f) try { f(); } catch (e){ console.warn('ready', e); } }
  function next(){ timer = 0; if (!jobs.length) return; if (window.EARTH && EARTH.busy){ timer = setTimeout(next, 200); return; } run(); timer = setTimeout(next, 24); }
  const api = { add:(...f) => jobs.push(...f), meet, put, mesh, get left(){ return jobs.length; }, all(){ clearTimeout(timer); while (jobs.length) run(); }, off:tests };
  if (!tests) timer = setTimeout(next, 350);
  return api;
})();
(() => {
  const T = THREE, { add, put, mesh, meet } = Ready, first = (o, k, f) => { const g = o[k]; o[k] = function(...a){ if (!Ready.off) Ready.all(); return g.apply(this, a); }; };
  add(() => meet(true));
  if (typeof SPECIES !== 'undefined') for (const s of SPECIES) add(() => put(makeAnimal(s).g), () => meet());
  if (typeof PRODUCE !== 'undefined') for (const s of PRODUCE) add(() => { const g = makeProduce(s); put(g.g || g); }, () => meet());
  // every effect once. The samples are kept, so the card never forgets a paint when the last ring of its kind is gone
  const E = Effects, each = o => Object.entries(o).filter(e => e[0] !== 'steel').map(e => e[1]), one = (g, f) => add(() => { mesh(g, f()); meet(); }), solid = (g, m) => add(() => { const o = mesh(g, m); o.castShadow = o.receiveShadow = true; meet(); });
  one(E.drop, () => E.fire()); one(E.drop, () => E.water()); one(E.disc, () => E.halo(0xffffff));
  if (typeof startHunt === 'function'){
    solid(pillarGeo, pillarMat); solid(capGeo, pillarTop); one(E.disc, () => E.bubble()); one(E.disc, () => E.vortex()); one(E.disc, () => E.beam(0xffffff, .2, .8));
    add(() => { const a = makeAnimal(SPECIES[0]); a.g.traverse(o => { if (o.isMesh) o.material = FUN.goldMat; }); put(a.g); meet(); });
    add(() => { const f = VOLCANO.figure({ dark:0x17121c, scale:1.25 }); put(f.g); meet(); });
    first(window, 'startGame');
  } else {
    one(E.drop, () => E.air()); for (const f of each(E.bladeOf)) one(E.blade, f); one(E.blade, () => E.bladeOf.steel(0xffffff)); for (const f of each(E.coneOf)) one(E.cone, f); for (const f of each(E.discOf)) one(E.disc, f);
    one(E.twister, () => E.twist({ seed:0, a:.9 })); one(E.surf, () => E.breaker()); one(E.disc, () => E.beam(0xffffff, .2, .8));
    for (const id of ['meteor', 'root', 'slab', 'viper', 'seedball']) add(() => { put(WildArt.prop(id)); meet(); });
    add(() => { const g = new T.Group(); Scenery.gift(g); put(g); meet(); }); for (const k in LOOT) add(() => { put(lootModel(k)); meet(); }); for (const k in WPN) add(() => { put(weaponModel(k)); meet(); });
    first(window, 'startMatch');
  }
})();

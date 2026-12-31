// JUNGLE GAMES - SINGLE PLAYER (the designer 2026-11-30, monkey removed 2026-12-14). Free roam: animals spawn around you in small
// herds, wander, and FLEE when you come near - always a little faster than your normal run, so you catch them with boost,
// dash, homing and your elements (the water orb bubbles an animal in place). Catch one, any kind = +1 meat (the designer
// 2026-12-30), and it is pulled in to you. HUNT.got counts every kind: the pause menu lists it. Every fruit and vegetable from Darwin's Garden lies around the jungle to pick up.
// Models live in animals.js. Loaded after the main script; uses its globals (P, mode, MAXRUN, groundH, scene, toast, sfx, fx*).
'use strict';
const HUNT = { on:false, meat:0, fruit:0, got:{}, animals:[], food:[], spawnT:0, t:0, FLEE_R:26, ANIMAL_CAP:32, FOOD_CAP:34 };
const bubGeo = new THREE.SphereGeometry(1, 32, 22), bubMat = Effects.bubble();

// ---------------------------------------------------------------- spawning (herds near you, never in sight-line close)
HUNT.dry = () => true;                                             // volcano.js knows where the lava is: nothing spawns or walks into it
function huntSpot(minD, maxD){ let x, z, n = 0; do { const a = rnd() < 0.65 && n < 3 ? cam.yaw + Math.PI + R(-0.9, 0.9) : rnd() * Math.PI * 2, d = minD + rnd() * (maxD - minD); /* mostly ahead of you */ x = P.pos.x + Math.sin(a) * d; z = P.pos.z + Math.cos(a) * d; } while (!HUNT.dry(x, z) && ++n < 12); return { x, z }; }
function addAnimal(sp, x, z){
  const m = makeAnimal(sp), a = { sp, m, x, z, yaw:rnd() * 6.28, spd:0, wander:R(1, 4), ph:rnd() * 6, big:FUN.natural({ sp }), born:0, scared:false };
  m.g.position.set(x, groundH(x, z), z); m.g.scale.setScalar(0.01); scene.add(m.g); HUNT.animals.push(a); return a;
}
function spawnHerd(){
  const sp = SPECIES[(rnd() * SPECIES.length) | 0], c = huntSpot(32, 72), n = sp.s > 1.2 ? 2 + (rnd() * 2 | 0) : 3 + (rnd() * 4 | 0);
  for (let i = 0; i < n && HUNT.animals.length < HUNT.ANIMAL_CAP; i++){
    addAnimal(sp, c.x + R(-5, 5), c.z + R(-5, 5));
  }
}
function spawnFood(){
  const p = PRODUCE[(rnd() * PRODUCE.length) | 0], c = huntSpot(12, 95), g = makeProduce(p);
  g.position.set(c.x, groundH(c.x, c.z), c.z); scene.add(g);
  HUNT.food.push({ p, g, x:c.x, z:c.z, ph:rnd() * 6 });
}
function huntClear(){ for (const a of HUNT.animals) scene.remove(a.m.g); for (const f of HUNT.food) scene.remove(f.g); HUNT.animals.length = 0; HUNT.food.length = 0; }

// ---------------------------------------------------------------- per-step update
function huntStep(dt){
  if (!HUNT.on || mode !== 'play') return;
  HUNT.t += dt;
  HUNT.spawnT -= dt;
  if (HUNT.spawnT <= 0){
    HUNT.spawnT = 0.8;
    if (HUNT.animals.length < HUNT.ANIMAL_CAP) spawnHerd();
    for (let k = 0; k < 3 && HUNT.food.length < HUNT.FOOD_CAP; k++) spawnFood();
  }
  const run = MAXRUN * 1.08;                                       // just a little faster than your normal run
  for (let i = HUNT.animals.length - 1; i >= 0; i--){
    const a = HUNT.animals[i], dx = a.x - P.pos.x, dz = a.z - P.pos.z, d = Math.hypot(dx, dz);
    a.born = Math.min(1, a.born + dt * 4); a.big += ((a.wantBig || FUN.natural(a)) - a.big) * Math.min(1, dt * 5); const size = a.sp.s * a.big; a.m.g.scale.setScalar(size * a.born);
    if (d > 150){ scene.remove(a.m.g); HUNT.animals.splice(i, 1); continue; }
    let want = 0;
    if (a.trapT > 0){ a.trapT -= dt; a.bub.visible = true; a.bub.position.set(a.x, groundH(a.x, a.z) + 0.6 * a.sp.s, a.z); a.spd = 0; }
    else if (a.dance){ if (a.bub) a.bub.visible = false; a.yaw += dt * 5; want = 0; }
    else if (d < HUNT.FLEE_R){ if (!a.scared){ a.scared = true; FUN.startle(a); } want = run * (a.gold ? 1.2 : 1); a.yaw = Math.atan2(dx, dz) + Math.sin(HUNT.t * 1.7 + a.ph) * 0.35; }   // flee, zig-zagging a little
    else { a.scared = false; if (a.bub) a.bub.visible = false; a.wander -= dt; if (a.wander <= 0){ a.wander = R(2, 5); a.yaw += R(-1.6, 1.6); a.walk = rnd() < 0.6; } want = a.walk ? 2.2 * a.sp.s : 0; }
    a.spd += (want - a.spd) * Math.min(1, dt * (want > a.spd && d < HUNT.FLEE_R ? 9 : 4));   // startled animals bolt
    const nx = a.x + Math.sin(a.yaw) * a.spd * dt, nz = a.z + Math.cos(a.yaw) * a.spd * dt;
    if (HUNT.dry(nx, nz)){ a.x = nx; a.z = nz; } else a.yaw += Math.PI * 0.7;                // turn back at the lava
    const gy = groundH(a.x, a.z) + (a.sp.fly ? 1.4 + Math.sin(HUNT.t * 3 + a.ph) * 0.4 : 0);
    a.m.g.position.set(a.x, gy, a.z); a.m.g.rotation.y = a.yaw;
    a.ph += dt * (2 + a.spd * 0.9);
    const sw = Math.sin(a.ph) * Math.min(0.9, a.spd * 0.08);
    a.m.legs.forEach((l, k) => l.rotation.x = (k % 2 ? sw : -sw) * (k < 2 ? 1 : -1));
    a.m.wings.forEach((w, k) => w.rotation.z = (k ? -1 : 1) * (a.sp.fly || a.spd > 3 ? Math.sin(HUNT.t * 30) * 0.8 : 0.1));
    if (a.sp.k === 'frog' || a.sp.k === 'small') a.m.g.position.y += Math.abs(Math.sin(a.ph)) * Math.min(0.6, a.spd * 0.04);
    // caught?
    if (a.dance) a.m.g.position.y += Math.abs(Math.sin(HUNT.t * 6.8)) * 0.7;
    const reach = (1.5 + size * 0.6) * FUN.reach();
    if (d < reach && Math.abs(P.pos.y - gy) < 2.6 * Math.max(a.big, FUN.reach())){
      scene.remove(a.m.g); HUNT.animals.splice(i, 1);
      if (a.bub) scene.remove(a.bub);
      HUNT.meat++; HUNT.got[a.sp.id] = (HUNT.got[a.sp.id] || 0) + 1;
      FUN.caught(a);
    }
  }
  // produce: pick up by running over it
  for (let i = HUNT.food.length - 1; i >= 0; i--){
    const f = HUNT.food[i], d = Math.hypot(f.x - P.pos.x, f.z - P.pos.z);
    if (d > 140){ scene.remove(f.g); HUNT.food.splice(i, 1); continue; }
    f.g.rotation.y += dt * 1.5; if (f.fall > 0) f.fall = Math.max(0, f.fall - dt * 16); const fy = groundH(f.x, f.z) + (f.fall || 0); f.g.position.y = fy + Math.sin(HUNT.t * 3 + f.ph) * 0.08;
    if (f.fling){ f.g.rotation.x = f.fall > 0 ? HUNT.t * 6 : 0; }
    if (d < 2.4 * FUN.reach() && Math.abs(P.pos.y - fy) < 2.4 * FUN.reach()){ scene.remove(f.g); HUNT.food.splice(i, 1); HUNT.fruit++; HUNT.got[f.p.id] = (HUNT.got[f.p.id] || 0) + 1; FUN.fruit(f); }
  }
}
function huntClearAll(){ for (const a of HUNT.animals) if (a.bub) scene.remove(a.bub); huntClear(); }
// the water orb (main script) asks for things it can bubble: every animal
bubbleTargets = () => HUNT.on ? HUNT.animals.map(a => ({ pos:a.m.g.position, s:a.sp.s, trap(){
  a.trapT = 2.8; if (!a.bub){ a.bub = new THREE.Mesh(bubGeo, bubMat); a.bub.scale.setScalar(1.1 * a.sp.s + 0.4); scene.add(a.bub); }
  FUN.pop(a.m.g.position, 'BUBBLED!', '#7fd8ff'); } })) : [];
// the objective arrow points at the nearest animal
objectiveTarget = () => { let best = null, bd = 1e9; for (const a of HUNT.animals){ const d = Math.hypot(a.x - P.pos.x, a.z - P.pos.z); if (d < bd){ bd = d; best = a.m.g.position; } } return best; };

// ---------------------------------------------------------------- hooks into the game
(function(){
  const st = step;
  step = function(dt){ st(dt); huntStep(dt); };
  const hud = updHud;
  updHud = function(){
    hud();
    $('huntbar').style.display = HUNT.on && mode === 'play' ? 'block' : 'none';
    if (HUNT.on) $('huntScore').textContent = '🍖 ' + HUNT.meat + '   🍎 ' + HUNT.fruit;
  };
  const tt = toTitle;
  toTitle = function(){ HUNT.on = false; huntClearAll(); tt(); };
  window.startHunt = function(rush){
    huntClearAll(); startGame();
    Object.assign(HUNT, { on:true, meat:0, fruit:0, got:{}, t:0, spawnT:0 });
    FUN.start(!!rush);
  };
  $('bPlay').onclick = () => window.startHunt(true);
  // test hooks: #hunt starts the game; #hunttest runs it synchronously and prints HUNT TEST PASS / FAIL (also in the tab title)
  if (/(^|-)hunt/.test(HASH) && !/hunttest/.test(HASH)) setTimeout(() => { window.startHunt(); $('toast').style.opacity = 0; }, 50);
  if (/hunttest/.test(HASH)) setTimeout(() => {
    const out = [];
    try {
    window.startHunt(); mode = 'play';
    for (let i = 0; i < 240; i++) step(STEP);                       // spawning
    if (HUNT.animals.length < 4) out.push('animals spawned: ' + HUNT.animals.length);
    if (HUNT.food.length < 6) out.push('food spawned: ' + HUNT.food.length);
    // an animal near you runs away at more than your run speed
    const a = HUNT.animals[0]; a.x = P.pos.x + 6; a.z = P.pos.z; a.spd = 0;
    for (let i = 0; i < 120; i++) step(STEP);
    if (!(a.spd > MAXRUN)) out.push('flee speed ' + a.spd.toFixed(1) + ' <= run ' + MAXRUN);
    // the water orb bubbles it in place
    const t = bubbleTargets().find(q => q.pos === a.m.g.position);
    if (!t) out.push('no bubble target'); else { t.trap(); const x0 = a.x; for (let i = 0; i < 30; i++) step(STEP); if (Math.abs(a.x - x0) > 0.01) out.push('bubbled animal moved'); }
    if (!objectiveTarget()) out.push('no objective');
    // touch it -> caught
    { const before = HUNT.meat; P.pos.set(a.x, groundH(a.x, a.z), a.z); step(STEP); if (HUNT.meat !== before + 1) out.push('catch did not count'); }
    // every kind counts, one by one, and flies to you
    for (const sp of SPECIES){ const b = HUNT.meat, k = HUNT.got[sp.id] || 0, q = addAnimal(sp, P.pos.x + 1, P.pos.z); P.pos.y = groundH(P.pos.x, P.pos.z); P.vel.set(0, 0, 0); P.state = 'ground'; step(STEP); step(STEP); if (HUNT.meat <= b || (HUNT.got[sp.id] || 0) <= k || HUNT.animals.includes(q)) out.push('touching a ' + sp.name + ' did not count'); }
    if (Object.keys(HUNT.got).filter(k => SPECIES.some(s => s.id === k)).reduce((n, k) => n + HUNT.got[k], 0) !== HUNT.meat) out.push('the kinds do not add up to the meat');
    // food pickup
    const f = HUNT.food[0], fb = HUNT.fruit; P.pos.set(f.x, groundH(f.x, f.z), f.z); step(STEP); if (HUNT.fruit !== fb + 1 || !HUNT.got[f.p.id]) out.push('fruit pickup');
    for (const n of ['MK', 'monkey', 'tag', 'shrines', 'race', 'finish']) if (typeof window[n] !== 'undefined' || (()=>{ try { return eval('typeof ' + n) !== 'undefined'; } catch (e) { return false; } })()) out.push('old mode code still loaded: ' + n);
    for (const sp of SPECIES){ try { makeAnimal(sp); } catch (e) { out.push('model ' + sp.id + ': ' + e.message); } }
    for (const p of PRODUCE){ try { makeProduce(p); } catch (e) { out.push('produce ' + p.id + ': ' + e.message); } }
    // abilities unlock by level now (no shrines)
    if (typeof abilCount !== 'function') out.push('no abilCount');
    } catch (e) { out.push('threw: ' + e.message); }
    const r = document.createElement('div'); r.id = 'huntResult'; r.textContent = out.length ? 'HUNT TEST FAIL ' + out.join('; ') : 'HUNT TEST PASS (' + SPECIES.length + ' animals, ' + PRODUCE.length + ' crops, ' + vines.length + ' vines)';
    document.body.appendChild(r); document.title = r.textContent;
  }, 50);
})();
// test hook: #huntshot - a line-up of every animal and crop in front of the camera (for screenshots)
if (/huntshot/.test(HASH)) setTimeout(() => {
  window.startHunt(); mode = 'play'; $('toast').style.opacity = 0; $('title').classList.remove('show');
  huntClear(); HUNT.on = false;
  const hs = document.createElement('style'); hs.textContent = '#pause,#elems,.hud{display:none!important}'; document.head.appendChild(hs); paused = false; P.pos.set(P.pos.x + 30, 0, P.pos.z + 30); P.pos.y = groundH(P.pos.x, P.pos.z); P.vel.set(0, 0, 0); P.state = 'ground'; cam.pitch = -0.12;
  const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
  SPECIES.forEach((sp, i) => { const m = makeAnimal(sp), row = i < 12 ? 0 : 1, col = (i % 12) - 5.5, x = P.pos.x + fx * (7 + row * 4.5) + rx * col * 1.5, z = P.pos.z + fz * (7 + row * 4.5) + rz * col * 1.5;
    m.g.position.set(x, groundH(x, z), z); m.g.rotation.y = cam.yaw + Math.PI; scene.add(m.g); });
  PRODUCE.forEach((p, i) => { const g = makeProduce(p), x = P.pos.x + fx * 4.5 + rx * (i - 5) * 0.75, z = P.pos.z + fz * 4.5 + rz * (i - 5) * 0.75; g.position.set(x, groundH(x, z), z); scene.add(g); });
  for (let i = 0; i < 30; i++) updCamera(1 / 30);
  const r = () => { renderer.render(scene, camera); requestAnimationFrame(r); }; r();
}, 60);
// test hook: #vineshot - stand in the thick of the filler forest and look up the trunks (screenshot)
if (/vineshot/.test(HASH)) setTimeout(() => {
  window.startHunt(); mode = 'play'; huntClear(); HUNT.on = false;
  const hs = document.createElement('style'); hs.textContent = '#pause,#elems,.hud,#toast{display:none!important}'; document.head.appendChild(hs); paused = false;
  let best = forest[0], bn = 0;
  for (let i = 0; i < forest.length; i += 7){ const f = forest[i]; let n = 0; for (const v of vines) if (Math.abs(v.a.x - f.x) < 25 && Math.abs(v.a.z - f.z) < 25) n++; if (n > bn){ bn = n; best = f; } }
  P.pos.set(best.x + 3, groundH(best.x + 3, best.z + 3), best.z + 3); P.vel.set(0, 0, 0); P.state = 'ground'; cam.pitch = -0.35;
  for (let i = 0; i < 40; i++){ updCamera(1 / 30); updVines(1 / 30); }
  streamForest(camera.position.x, camera.position.z);
  const r = () => { renderer.render(scene, camera); requestAnimationFrame(r); }; r();
}, 60);


// JUNGLE GAMES - MULTIPLAYER: hunting + foraging inside the battle royale (Notion 2026-12-14).
// The same animals and Darwin's Garden crops as single player (../chase/animals.js). Animals wander the island and flee from
// whoever comes near; there is nothing to catch here (the designer 2026-12-30: "wood and fruits are the only two items", hunting is
// single player). Fruit and vegetables lie around: +10 health each. Bots go for them when they're hurt and have nobody to fight. Loaded after the main script: uses ents, player, scene, terrainH, WATER_Y, MAP_R, game, toast, rand.
'use strict';
const WILD = { animals:[], food:[], ANIMALS:36, FOODS:70, FLEE_R:16, FLEE:9.4, respawnT:0, ids:0, fruit:0 };

function wildSpot(){
  for (let k = 0; k < 40; k++){
    const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * (MAP_R - 20), x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (terrainH(x, z) < WATER_Y + 0.4) continue;
    if (game.state === 'play' && ents.some(e => e.alive && e.state === 'ground' && Math.hypot(e.pos.x - x, e.pos.z - z) < 35)) continue;
    return { x, z };
  }
  return null;
}
function wildAnimal(){
  const c = wildSpot(); if (!c) return;
  const sp = SPECIES[Math.random() * SPECIES.length | 0], m = makeAnimal(sp);
  m.g.position.set(c.x, terrainH(c.x, c.z), c.z); scene.add(m.g);
  addAnimal(sp, m, c);
}
function addAnimal(sp, m, c){
  WILD.animals.push({ id:++WILD.ids, sp, m, x:c.x, z:c.z, yaw:Math.random() * 6.28, spd:0, wander:rand(1, 4), walk:false, ph:Math.random() * 6 });
  if (HOOK.animal) HOOK.animal(WILD.animals[WILD.animals.length - 1]);
}
function wildFood(){
  const c = wildSpot(); if (!c) return;
  const p = PRODUCE[Math.random() * PRODUCE.length | 0], g = makeProduce(p);
  g.position.set(c.x, terrainH(c.x, c.z), c.z); scene.add(g);
  WILD.food.push({ id:++WILD.ids, p, g, x:c.x, z:c.z, ph:Math.random() * 6 });
  if (HOOK.food) HOOK.food(WILD.food[WILD.food.length - 1]);
}
function wildClear(){
  for (const a of WILD.animals) scene.remove(a.m.g); for (const f of WILD.food) scene.remove(f.g);
  WILD.animals.length = 0; WILD.food.length = 0; WILD.fruit = 0;
}
function wildFill(){ while (WILD.animals.length < WILD.ANIMALS) wildAnimal(); while (WILD.food.length < WILD.FOODS) wildFood(); }
function wildHeal(e, amt){ e.hp = Math.min(100, e.hp + amt); }

// one animal's legs and wings (also for animals that another player's page moves, online.js)
function wildPose(a, dt){
  const gy = terrainH(a.x, a.z) + (a.sp.fly ? 1.4 + Math.sin(game.time * 3 + a.ph) * 0.4 : 0);
  a.m.g.position.set(a.x, gy, a.z); a.m.g.rotation.y = a.yaw;
  a.ph += dt * (2 + a.spd * 0.9);
  const sw = Math.sin(a.ph) * Math.min(0.9, a.spd * 0.08);
  a.m.legs.forEach((l, k) => l.rotation.x = (k % 2 ? sw : -sw) * (k < 2 ? 1 : -1));
  a.m.wings.forEach((w, k) => w.rotation.z = (k ? -1 : 1) * (a.sp.fly || a.spd > 3 ? Math.sin(game.time * 30) * 0.8 : 0.1));
  return gy;
}
function wildAte(f){ WILD.fruit++; toast('+10 health · ' + f.p.name.toLowerCase()); sfx.play('pick', null, 1); }
function wildStep(dt){
  if (game.state !== 'play') return;
  const hunters = ents.filter(e => e.alive && e.state === 'ground');
  for (let i = WILD.animals.length - 1; i >= 0; i--){
    const a = WILD.animals[i];
    let near = null, nd = 1e9;
    for (const e of hunters){ const d = Math.hypot(e.pos.x - a.x, e.pos.z - a.z); if (d < nd){ nd = d; near = e; } }
    let want = 0;
    if (near && nd < WILD.FLEE_R){ want = WILD.FLEE; a.yaw = Math.atan2(a.x - near.pos.x, a.z - near.pos.z) + Math.sin(game.time * 1.7 + a.ph) * 0.35; }
    else { a.wander -= dt; if (a.wander <= 0){ a.wander = rand(2, 5); a.yaw += rand(-1.6, 1.6); a.walk = Math.random() < 0.6; } want = a.walk ? 2 * a.sp.s : 0; }
    a.spd += (want - a.spd) * Math.min(1, dt * (want > a.spd ? 8 : 4));
    let nx = a.x + Math.sin(a.yaw) * a.spd * dt, nz = a.z + Math.cos(a.yaw) * a.spd * dt;
    if (Math.hypot(nx, nz) > MAP_R - 8 || terrainH(nx, nz) < WATER_Y + 0.2){ a.yaw += Math.PI * 0.7; nx = a.x; nz = a.z; }   // turn back at the shore
    a.x = nx; a.z = nz;
    const gy = wildPose(a, dt);
  }
  for (let i = WILD.food.length - 1; i >= 0; i--){
    const f = WILD.food[i];
    f.g.rotation.y += dt * 1.5;
    for (const e of hunters){
      if (Math.hypot(e.pos.x - f.x, e.pos.z - f.z) > 1.6 || Math.abs(e.pos.y - terrainH(f.x, f.z)) > 2.2) continue;
      if (e.hp >= 100 && e.isBot) continue;                         // bots leave food alone when they're full
      scene.remove(f.g); WILD.food.splice(i, 1); wildHeal(e, 10);
      if (HOOK.ate) HOOK.ate(f, e);
      if (e === player) wildAte(f);
      break;
    }
  }
  WILD.respawnT -= dt; if (WILD.respawnT <= 0){ WILD.respawnT = 4; if (WILD.animals.length < WILD.ANIMALS) wildAnimal(); if (WILD.food.length < WILD.FOODS) wildFood(); }
}

// bots forage: hurt and nobody to fight -> walk to the nearest food or animal within 45 m
function wildBotGoal(e){
  if (e.state !== 'ground' || e.hp >= 75 || (e.ai.target && e.ai.target.alive)) return;
  if (Math.hypot(e.pos.x - storm.cx, e.pos.z - storm.cz) > storm.r - 8) return;     // the Haze comes first
  let best = null, bd = 45;
  for (const f of WILD.food){ const d = Math.hypot(f.x - e.pos.x, f.z - e.pos.z); if (d < bd){ bd = d; best = f; } }
  if (!best) return;
  const dx = best.x - e.pos.x, dz = best.z - e.pos.z, d = Math.hypot(dx, dz) || 1;
  e.in.mx = dx / d; e.in.mz = dz / d; e.in.sprint = !!best.sp; e.yaw = Math.atan2(dx, dz);
}

// ---------------------------------------------------------------- hooks
(function(){
  if (!SND.pick) SND.pick = k => { tone(880, .07, 'triangle', .08 * k, 1320); tone(1320, .09, 'triangle', .06 * k, 1760, .06); };
  const nm = newMatch; newMatch = function(){ nm(); wildClear(); wildFill(); };
  const cm = clearMatch; clearMatch = function(){ cm(); wildClear(); };
  const st = step; step = function(dt){ st(dt); wildStep(dt); };
  const bt = botThink; botThink = function(e, dt){ bt(e, dt); wildBotGoal(e); };
  // test hook: #wildtest - a whole match without rendering, checks the plane, hunting, foraging and the controller layer
  if (/wildtest/.test(HASH)) addEventListener('load', () => {
    const out = [];
    try {
      startMatch();
      if (!bus.props || bus.props.length !== 2) out.push('plane has no propellers');
      if (player.ctrl !== 'local' || ents.filter(e => e.ctrl === 'bot').length !== ents.length - 1) out.push('controllers wrong');
      if (WILD.animals.length < 20 || WILD.food.length < 40) out.push('wild not filled: ' + WILD.animals.length + '/' + WILD.food.length);
      // a remote player can take over a bot still on the plane and drive it
      const r = Net.join('peer1', 'Tester<b>', 'fire');
      if (!r || r.ctrl !== 'remote' || r.name.includes('<')) out.push('Net.join');
      else { Net.input('peer1', { jump:true }); CONTROLLERS.remote(r, 1 / 60); if (!r.in.jump) out.push('remote input not applied'); Net.leave('peer1'); if (r.ctrl !== 'bot') out.push('Net.leave'); }
      // fly the whole line: everybody jumps and lands
      for (let i = 0; i < 60 * 60 && ents.some(e => e.state === 'bus' || e.state === 'fall'); i++){ if (player.state === 'bus' && bus.t > bus.dur * 0.3) player.in.jump = true; step(1 / 60); }
      if (ents.some(e => e.state === 'bus')) out.push('someone stayed on the plane');
      // an animal is not an item, a fruit is
      player.hp = 50; const a = WILD.animals.find(q => q.sp.meat), n = WILD.animals.length; a.x = player.pos.x + 0.5; a.z = player.pos.z; step(1 / 60);
      if (WILD.animals.length < n || player.hp > 51) out.push('an animal was picked up');
      const f = WILD.food[0]; f.x = player.pos.x; f.z = player.pos.z; const hp0 = player.hp; step(1 / 60);
      if (!(player.hp > hp0) || WILD.fruit !== 1) out.push('fruit did not heal');
      // a fleeing animal runs from a hunter
      const b = WILD.animals[0]; b.x = player.pos.x + 5; b.z = player.pos.z; b.spd = 0; for (let i = 0; i < 60; i++) step(1 / 60);
      if (!(b.spd > 8)) out.push('animal did not flee: ' + b.spd.toFixed(1));
    } catch (e) { out.push('threw: ' + e.message); }
    document.title = out.length ? 'WILD TEST FAIL ' + out.join('; ') : 'WILD TEST PASS (' + WILD.animals.length + ' animals, ' + WILD.food.length + ' crops, ' + ents.length + ' players)';
  });
})();

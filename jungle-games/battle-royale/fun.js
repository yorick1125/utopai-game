// JUNGLE GAMES - BATTLE ROYALE: the fun layer (the designer 2026-12-15). Loaded last.
// Launch mushrooms (anyone who steps on one flies and glides), one SECOND CHANCE per match for the player, eliminations that
// refill you (so attacking beats hiding), multi-kill calls with a beat of slow motion, a CROWN on whoever leads in eliminations,
// gift crates from the sky, and an island event every ~45 s. Every rule except the second chance applies to bots too.
'use strict';
(function(){
const PADS = 40, GIFT_EVERY = 38, EVENT_EVERY = 45, GOLD = 0xffd23a;
const QUIP = ['needs a minute', 'had a plan, allegedly', 'is now a spectator', 'blames the ping', 'will remember this', 'went home early', 'tripped on you'];
const MULTI = ['', '', 'DOUBLE', 'TRIPLE', 'QUADRUPLE', 'RAMPAGE'];
const F = window.BRFUN = { pads:[], gifts:[], crown:null, chance:true, multi:0, multiT:0, slow:0, giftT:20, event:null, eventT:0, nextEvent:40, bag:[], stat:{ launch:0, gifts:0, crowns:0, chance:0, events:[] } };
const beamG = new THREE.CylinderGeometry(.6, .6, 70, 10, 1, true); beamG.translate(0, 35, 0);
const beamM = c => softBeam(c, .20, .8);
const GC = new THREE.Color(GOLD), mine = e => e === player;
SND.launch = v => { tone(180, .35, 'sine', .3 * v, 760); noise(.3, .2 * v, 700, 'bandpass', 2600); };
SND.horn = v => { tone(220, .5, 'sawtooth', .12 * v); tone(330, .5, 'sawtooth', .1 * v, null, .12); tone(440, .7, 'sawtooth', .1 * v, null, .24); };
SND.multi = v => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .16, 'square', .1 * v, null, i * .06));

// ---------------------------------------------------------------- launch mushrooms, in mirrored pairs
const clear = (x, z) => { if (Math.hypot(x, z) > MAP_R - 25 || terrainH(x, z) < WATER_Y + .5 || groundAt(x, z, 200) - terrainH(x, z) > .1) return false; let ok = true; obNear(x, z, o => { if (Math.hypot(o.x - x, o.z - z) < o.r + 2.4) ok = false; }); return ok; };
F.buildPads = seed => { for (const p of F.pads) scene.remove(p.g); F.pads.length = 0; seeded(seed, placePads); };
function placePads(){ for (let k = 0; k < 4000 && F.pads.length < PADS; k++){
  const x = rand(12, MAP_R - 30), z = rand(-MAP_R + 30, MAP_R - 30); if (!clear(x, z) || !clear(-x, z) || F.pads.some(p => Math.hypot(p.x - x, p.z - z) < 26)) continue;
  for (const s of [1, -1]){ const g = new THREE.Group(), y = terrainH(x * s, z); g.position.set(x * s, y, z); const cap = WildArt.prop('mushroom'); g.rotation.y = x; g.add(cap); scene.add(g); F.pads.push({ x:x * s, z, y, g, cap, sq:0 }); }
} }
F.buildPads(WORLD + 2);
function pads(dt){
  for (const p of F.pads){ if (p.sq > 0){ p.sq = Math.max(0, p.sq - dt * 2.5); p.g.scale.set(1 + p.sq * .25, 1 - p.sq * .5, 1 + p.sq * .25); }
    for (const e of ents){ if (!e.alive || e.state !== 'ground' || e.vine || e.tree || GUEST && !mine(e) || e.vel.y > 6 || Math.abs(e.pos.x - p.x) > 2 || Math.abs(e.pos.z - p.z) > 2 || e.pos.y - p.y > 2) continue;
      const s = Math.hypot(e.vel.x, e.vel.z) || 1; e.vel.y = 30; e.kb.x = e.vel.x / s * 24; e.kb.z = e.vel.z / s * 24; e.pos.y += .8; e.onGround = e.wasGround = false; e.glideT = 9; p.sq = 1; e.thrown = true; F.stat.launch++; glow.burst(p.x, p.y + 1, p.z, 20, 6, GC, .4, .6); sfx.play('launch', e.pos, .9); if (mine(e)) shakeAt(e.pos, .25); } }
}

// ---------------------------------------------------------------- gifts from the sky
function gift(x, z){
  if (x === undefined){ let k = 0; do { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * Math.max(6, Math.min(storm.tr, 170)) * .8; x = storm.tx + Math.cos(a) * r; z = storm.tz + Math.sin(a) * r; } while (!clear(x, z) && ++k < 60); if (k >= 60) return; }
  const g = new THREE.Group(); const ch = Scenery.gift(g);
  g.add(new THREE.Mesh(beamG, beamM(GOLD))); const y = Math.max(groundAt(x, z, 200), WATER_Y); g.position.set(x, y + 60, z); scene.add(g); F.gifts.push({ x, z, y, g, ch }); if (HOOK.gift) HOOK.gift(x, z);
}
function openGift(b, e){
  if (HOOK.opened) HOOK.opened(b, e);
  scene.remove(b.g); F.stat.gifts++; const l = ['mango', 'wood', 'mango', 'wood', 'mango', 'wood']; l.forEach((t, i) => spawnLoot(t, b.x + Math.cos(i / l.length * 6.283) * 2.6, b.z + Math.sin(i / l.length * 6.283) * 2.6));
  glow.burst(b.x, b.y + 1, b.z, 60, 9, GC, .6, 1, 3); sfx.play('multi', b.g.position, .6); if (mine(e)) bigMsg('SKY GIFT', 'all yours. for about four seconds'); else if (e) toast(e.name + ' opened a sky gift');
}
function gifts(dt){
  F.giftT -= dt; if (F.giftT <= 0 && !GUEST){ F.giftT = GIFT_EVERY; gift(); toast('A SKY GIFT is falling. Follow the gold beam'); sfx.play('horn', null, .5); }
  for (let i = F.gifts.length - 1; i >= 0; i--){ const b = F.gifts[i], P = b.g.position; if (P.y > b.y){ P.y = Math.max(b.y, P.y - dt * 7); b.g.rotation.y += dt * .6; if (P.y <= b.y) b.ch.visible = false; continue; }
    if (GUEST) continue; const e = ents.find(q => q.alive && q.state === 'ground' && Math.hypot(q.pos.x - b.x, q.pos.z - b.z) < 2.2 && Math.abs(q.pos.y - b.y) < 3); if (e){ F.gifts.splice(i, 1); openGift(b, e); } }
}
const botBase = botThink; botThink = function(e, dt){ botBase(e, dt); if (e.state !== 'ground' || e.ai.target && e.ai.target.alive || Math.hypot(e.pos.x - storm.cx, e.pos.z - storm.cz) > storm.r - 8) return; let b = null, bd = 55; for (const q of F.gifts){ const d = Math.hypot(q.x - e.pos.x, q.z - e.pos.z); if (d < bd){ bd = d; b = q; } } if (b && bd > .5){ e.in.mx = (b.x - e.pos.x) / bd; e.in.mz = (b.z - e.pos.z) / bd; e.in.sprint = true; e.yaw = Math.atan2(e.in.mx, e.in.mz); } };

// ---------------------------------------------------------------- the crown: whoever leads in eliminations (2 or more)
const crown = CROWN.make(), crownBeam = new THREE.Mesh(beamG, beamM(GOLD)); crownBeam.scale.set(.4, 1, .4); scene.add(crownBeam); crown.visible = crownBeam.visible = false;   // the crown itself: crown.js
function giveCrown(e){ if (F.crown === e) return; F.crown = e; if (!e) return; F.stat.crowns++; sfx.play('horn', null, .6); if (mine(e)) bigMsg('YOU HAVE THE CROWN', 'everyone can see you. good luck'); else toast('👑 ' + e.name + ' has the crown. Take it from them'); }
function crownTick(dt){ const c = F.crown, on = !!(c && c.alive && c.state !== 'bus'); crown.visible = on; crownBeam.visible = on && !mine(c) && !document.body.classList.contains('winner'); if (!on) return; CROWN.seat(crown, c); CROWN.tick(crown); crownBeam.position.set(c.pos.x, c.pos.y + 2.2, c.pos.z); }

// ---------------------------------------------------------------- eliminations
const dmgBase = damage; damage = function(t, amt, src, elem, opt){ if (t.safeT > game.time) return; return dmgBase(t, amt, src, elem, opt); };
F.chanceMsg = k => { bigMsg('SECOND CHANCE', (k ? k.name + ' thinks you\'re gone' : 'the Haze spat you out') + '. last one'); sfx.play('horn', null, 1); flash(.2); F.slow = .5; };
const killBase = kill; kill = function(v, k, elem){
  if (!GUEST && (mine(v) ? F.chance : v.ctrl === 'remote' && !v.usedChance) && game.time < 170 && alive().length > 8){           // one life back, dropped from the sky
    if (mine(v)) F.chance = false; else v.usedChance = true; F.stat.chance++; if (k && k !== v) addFeed(k, v, elem); v.tree = null; if (v.vine) releaseVine(v, false); v.hp = 100; v.shield = 50; v.burnT = v.stunT = v.slowT = 0; v.poisonT = 0; v.grap = null; v.safeT = game.time + 9; v.state = 'fall';
    v.pos.set(lerp(v.pos.x, storm.tx, .35), groundAt(v.pos.x, v.pos.z, 200) + 75, lerp(v.pos.z, storm.tz, .35)); v.vel.set(0, -4, 0); if (HOOK.chance) HOOK.chance(v, k, elem); if (mine(v)) F.chanceMsg(k); return; }
  killBase(v, k, elem); if (!k || k === v) return;
  k.hp = Math.min(100, k.hp + 35); k.shield = Math.min(100, k.shield + 25); k.ult = Math.min(100, k.ult + 20);
  if (F.crown === v){ for (const t of ['mango', 'wood', 'mango', 'wood']) spawnLoot(t, v.pos.x + rand(-2, 2), v.pos.z + rand(-2, 2)); F.crown = null; k.ult = 100; giveCrown(k); if (mine(k)) bigMsg('CROWN TAKEN', v.name + ' ' + pick(QUIP)); }
  else if (k.kills >= 2 && (!F.crown || k.kills > F.crown.kills)) giveCrown(k);
  if (!mine(k)) return;
  F.multi = F.multiT > 0 ? F.multi + 1 : 1; F.multiT = 10; F.slow = game.over ? 1.1 : .28; shakeAt(player.pos, .4); glow.burst(v.pos.x, v.pos.y + 1, v.pos.z, 50, 9, GC, .5, 1, 3);
  if (game.over) return; if (F.multi > 1){ bigMsg(MULTI[Math.min(5, F.multi)], player.kills + ' eliminations'); sfx.play('multi', null, 1); } else if (F.crown !== player || player.kills > 2) bigMsg('ELIMINATED', v.name + ' ' + pick(QUIP));
};


// ---------------------------------------------------------------- island events
const EV = {
  moon:{ t:15, n:'MOON JUMP', s:'gravity is having a day off', tick(dt){ for (const e of ents) if (e.alive && e.state === 'ground' && !e.onGround && !e.swim && !e.vine) e.vel.y += 18 * dt; } },
  power:{ t:13, n:'FULL POWER', s:'ultimates for everyone. sorry', tick(dt){ for (const e of ents) if (e.alive && e.state === 'ground') e.ult = Math.min(100, e.ult + 17 * dt); } },
  gifts:{ t:10, n:'GIFT RAIN', s:'five crates, zero manners', start(){ for (let i = 0; i < 5; i++) gift(); } },
};
function startEvent(id){ if (!id){ if (!F.bag.length) F.bag = Object.keys(EV).sort(() => Math.random() - .5); id = F.bag.pop(); } F.event = id; F.eventT = EV[id].t; F.stat.events.push(id); if (EV[id].start && !(GUEST && id === 'gifts')) EV[id].start(); if (HOOK.event) HOOK.event(id); bigMsg(EV[id].n, EV[id].s); sfx.play('horn', null, 1); }
F.tick = dt => { if (F.multiT > 0) F.multiT -= dt; pads(dt); gifts(dt); crownTick(dt); if (GUEST && F.event){ F.eventT -= dt; if (EV[F.event].tick) EV[F.event].tick(dt); if (F.eventT <= 0) F.event = null; } };
Object.assign(F, { gift, openGift, startEvent, giveCrown });
const stepBase = step; step = function(dt){
  if (F.slow > 0){ F.slow -= dt; if (!(window.BRNET && BRNET.role)) dt *= .3; } stepBase(dt); if (game.state !== 'play' || !player) return;   // no slow motion online: the clock belongs to everybody
  F.tick(dt);
  if (F.event){ F.eventT -= dt; if (EV[F.event].tick) EV[F.event].tick(dt); if (F.eventT <= 0){ F.event = null; F.nextEvent = EVENT_EVERY - 12; } } else if (!game.over && game.time > 30){ F.nextEvent -= dt; if (F.nextEvent <= 0) startEvent(); }
};
// the map shows what is worth running to: mushrooms (red), gifts (gold squares), the crown
const miniBase = drawMini; drawMini = function(){
  miniBase(); const dot = (x, z, r, c) => { mctx.fillStyle = c; mctx.strokeStyle = '#000'; mctx.lineWidth = 1; mctx.beginPath(); mctx.arc(w2m(x), w2m(z), r, 0, 6.283); mctx.fill(); mctx.stroke(); };
  for (const p of F.pads) if (Math.hypot(p.x - storm.cx, p.z - storm.cz) < storm.r) dot(p.x, p.z, 1.9, '#ff5a50');
  const b = 3.2 + Math.sin(game.time * 6) * .8; for (const g of F.gifts){ mctx.fillStyle = '#ffd23a'; mctx.strokeStyle = '#000'; mctx.lineWidth = 1.2; mctx.beginPath(); mctx.rect(w2m(g.x) - b, w2m(g.z) - b, b * 2, b * 2); mctx.fill(); mctx.stroke(); }
  const c = F.crown; if (c && c.alive && c !== player){ mctx.font = '11px sans-serif'; mctx.textAlign = 'center'; mctx.fillText('👑', w2m(c.pos.x), w2m(c.pos.z) + 4); }
};
const clearBase = clearMatch; clearMatch = function(){ clearBase(); for (const b of F.gifts) scene.remove(b.g); F.gifts.length = 0; F.crown = null; crown.visible = crownBeam.visible = false; scene.add(crown); Object.assign(F, { chance:true, multi:0, multiT:0, slow:0, giftT:30, event:null, nextEvent:12, stat:{ launch:0, gifts:0, crowns:0, chance:0, events:[] } }); };

// #brfuntest: three whole matches played by bots + forced checks. #brshot-pad|crown|chance: a still.
const toGround = () => { for (let i = 0; i < 3600 && player.state !== 'ground'; i++){ if (player.state === 'bus' && bus.t > bus.dur * .4) player.in.jump = true; step(1 / 60); } };
if (/brfuntest/.test(HASH)) setTimeout(() => {
  const out = [], info = []; let launches = 0;
  try {
    if (F.pads.length < 12) out.push('only ' + F.pads.length + ' pads');
    for (let m = 0; m < 3; m++){ startMatch(); player.botCtl = true; player.ctrl = 'bot'; const t0 = performance.now(); let n = 0; while (game.time < 420 && !game.over){ step(1 / 30); n++; for (const e of ents) if (!isFinite(e.pos.x + e.pos.y + e.pos.z)) throw new Error('NaN position'); }
      const s = F.stat; info.push(`${game.time.toFixed(0)}s launches ${s.launch} gifts ${s.gifts} crowns ${s.crowns} chance ${s.chance} ${s.events} ${((performance.now() - t0) / n).toFixed(1)}ms/step`); if (!game.over) out.push('match ' + m + ' never ended'); launches += s.launch; if (m === 2 && !launches) out.push('no launches'); if (!s.events.length) out.push('no events'); }
    startMatch(); toGround(); player.hp = 1; player.wood = 0; damage(player, 50, ents[3], 'fire'); if (!player.alive || player.state !== 'fall' || F.chance) out.push('second chance failed'); toGround(); player.safeT = 0; player.botCtl = false; player.ctrl = 'local'; const p = F.pads[0]; player.pos.set(p.x, p.y, p.z); player.vel.set(5, 0, 0); player.onGround = true; let top = 0; for (let i = 0; i < 90; i++){ step(1 / 60); top = Math.max(top, player.pos.y - p.y); } if (top < 9) out.push('pad only ' + top.toFixed(1) + ' m');
    for (const e of ents) e.kills = 0; F.crown = null; const a = ents.filter(e => e.alive && e !== player); for (const e of a.slice(0, 3)) kill(e, player, 'fire'); if (F.multi !== 3 || F.crown !== player) out.push('multi ' + F.multi + ' crown ' + (F.crown && F.crown.name)); info.push('pad height ' + top.toFixed(1));
    player.safeT = 0; F.chance = false; kill(player, a[5], 'fire'); if (player.alive) out.push('player cannot die');
  } catch (e) { out.push('threw ' + e.stack.slice(0, 300)); }
  document.title = (out.length ? 'BRFUN TEST FAIL ' + out.join('; ') : 'BRFUN TEST PASS') + ' | ' + info.join(' | ');
}, 300);
if (/brshot/.test(HASH)) setTimeout(() => {
  startMatch(); toGround(); const w = HASH.split('-')[1]; F.nextEvent = 99;
  if (w === 'pad'){ const p = F.pads[2]; player.pos.set(p.x, p.y, p.z - 7); player.yaw = 0; gift(p.x + 6, p.z + 14); F.gifts[F.gifts.length - 1].g.position.y = p.y + 6; } if (w === 'crown'){ const b = ents.find(e => e.alive && e !== player); b.state = 'ground'; b.model.root.visible = true; b.pos.copy(player.pos); b.pos.x += Math.sin(player.yaw) * 7; b.pos.z += Math.cos(player.yaw) * 7; b.ctrl = 'remote'; b.kills = 3; giveCrown(b); }
  if (w === 'chance'){ player.hp = 1; player.wood = 0; damage(player, 50, ents[3], 'fire'); for (let i = 0; i < 40; i++) step(1 / 60); }
  player.pitch = -.12; for (let i = 0; i < 4; i++) step(1 / 60); const s = step; step = function(){ for (const k of ['toast', 'bigmsg']) {} };
}, 300);
})();

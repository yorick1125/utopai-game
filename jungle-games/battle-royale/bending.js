// JUNGLE GAMES - BATTLE ROYALE: how a player moves and fights (the designer 2026-12-30: "copy the player mechanic and the fighting style,
// not the world", from the elementarenapvp account). Own code, own look, our jungle and our characters. Loaded after fun.js.
//   strikes  every attack is a move of your element's fighting style (styles.js) and throws your element. Four in a row, the 4th is a wide one that sends people flying
//   dodge    quick tap of SHIFT (or X): a roll, back flip or cartwheel the way you move. Nothing hits you for the first moment. Once per jump in the air
//   aim      hold right-click: the camera comes in over the shoulder and you walk; left-click then shoots straight at the crosshair, or uses the weapon you found
//   counter  tap Z: a shot that arrives in that moment goes back to whoever sent it, and other hits barely hurt
//   stream   hold Z: your element pours out of your hands
//   hover    hold SPACE in the air: your element holds you up for a while
//   Q        does something else in the air than on the ground
//   shots    that meet in the air break on each other
// Bots do all of it too, as often as the difficulty says (BOT below). index.html keeps the numbers of the elements (EL).
'use strict';
(function(){
const TAU = Math.PI * 2, ease = p => 1 - Math.pow(1 - clamp(p, 0, 1), 1.7), out01 = (p, a, b) => p < a ? smooth(p / a) : p < b ? 1 : 1 - smooth((p - b) / (1 - b));
const DODGE = .44, SAFE = .32, CTR = .42, STREAM = 1.8, REACH = 15, GUARD_CD = 1.7, DODGE_CD = .9;
const S = window.BEND = { stat:{ strikes:0, finishers:0, dodges:0, slipped:0, caught:0, blocked:0, clash:0, streams:0, hovers:0, airQ:0, tumbles:0, throws:0 }, force:null };

// one row per element: the four strikes (m = move, s = side: 1 right, -1 left), how long and how it hovers, what the stream does
const LOOK = {
  fire:{ chain:STYLES.CHAIN.fire, fuel:2.3, lift:1.6, dps:34, push:0, big:1 },
  water:{ chain:STYLES.CHAIN.water, fuel:2.2, lift:.4, dps:32, push:3.4, big:1 },
  grass:{ chain:STYLES.CHAIN.grass, fuel:2, lift:.2, dps:34, push:0, big:.95 },
  wind:{ chain:STYLES.CHAIN.wind, fuel:3, lift:.9, dps:30, push:2.6, big:1.1 },
};
const POWER = [.9, .9, 1, 1.5, 1], PAUSE = [.85, .85, 1, 1.6, 1], AIMED = 4;   // the four strikes both add up to 4.3: the same damage per second as one plain shot after another, or as the aimed shot (the 5th)
const BOT = {                                                          // chance per shot they see coming, and how often per second in a fight
  rookie:{ dodge:0, counter:0, flip:.02, stream:0, hover:.05 }, pro:{ dodge:.03, counter:0, flip:.06, stream:.02, hover:.12 }, allstar:{ dodge:.09, counter:.04, flip:.13, stream:.08, hover:.25 },
  superstar:{ dodge:.18, counter:.09, flip:.2, stream:.2, hover:.38 }, hof:{ dodge:.3, counter:.16, flip:.3, stream:.35, hover:.5 }, hum:{ dodge:.16, counter:.08, flip:.12, stream:.2, hover:.25 } };

function st(e){ if (!e.bend){ e.bend = { i:0, last:-9, mv:null, pend:null, dodT:0, dodX:0, dodZ:0, dodK:'b', airD:false, safe:0, ctrT:0, gWas:false, want:false, hold:0, tick:0, fuel:LOOK[e.elem].fuel, hov:false, airT:0, low:0, landT:0, did:false, tumT:0, slam:null, fight:0, bx:0, aiT:Math.random() * .1, plan:null, holdT:0, hovP:false };
  e.cd.dodge = e.cd.guard = e.cd.stream = 0; e.in.dodge = e.in.guard = e.in.hover = false; } return e.bend; }
S.st = st; S.LOOK = LOOK; S.BOT = BOT;
const mine = e => e === player && !e.botCtl, free = e => e.alive && e.state === 'ground' && !e.vine && !e.tree;

Object.assign(SND, {
  dodge:v => noise(.22, .2 * v, 900, 'bandpass', 3200), clash:v => { noise(.18, .3 * v, 2600, 'bandpass', 500); tone(520, .1, 'triangle', .12 * v, 160); },
  catch:v => { tone(420, .12, 'triangle', .22 * v, 1260); noise(.25, .22 * v, 900, 'bandpass', 4200); tone(1260, .16, 'sine', .12 * v, null, .08); },
  guard:v => { tone(240, .14, 'sine', .14 * v, 480); noise(.16, .1 * v, 700, 'bandpass', 1800); }, stream:v => noise(.22, .16 * v, 1100, 'bandpass', 700),
});

// ================================================================ the shots: bent blades, long drops, rolling rocks
const bladeG = Effects.blade;                                         // convex side = the way it flies; shapes and paints: effects.js
const shine = (c, o) => new THREE.MeshBasicMaterial({ color:c, transparent:true, opacity:o, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide });
const bladeM = { fire:Effects.bladeOf.fire(), water:Effects.bladeOf.water(), wind:Effects.bladeOf.wind() }, ROLL = [.5, -.5, 0, 0, 0];
const SHOT = {}; for (const k of ORDER) SHOT[k] = POWER.map((m, i) => { const A = EL[k].atk, last = i === 3; return Object.assign({}, A, { dmg:A.dmg * m, sdmg:(A.sdmg || 0) * m, size:last ? LOOK[k].big : A.size, speed:A.speed * (last ? .82 : i === AIMED ? 1.5 : 1), grav:i === AIMED ? 0 : A.grav }); });
S.SHOT = SHOT;
const spawn0 = spawnProj;
spawnProj = function(o, at, dir, A, elem, extra){
  const n = projs.length; spawn0(o, at, dir, A, elem, extra); const p = projs[n]; if (!p || p.st === undefined || !LOOK[elem]) return;
  const last = p.st === 3; if (elem === 'grass'){ p.mesh.scale.setScalar(A.size); return; }
  if (elem === 'wind' || last){ p.mesh.geometry = bladeG; p.mesh.material = bladeM[elem]; p.mesh.scale.setScalar(last ? 1.55 : .85); p.blade = last ? 1.55 : .85; p.roll = last ? 0 : ROLL[p.st]; }
  else p.long = true;
};
function dressed(dt){                                                  // point them where they fly, and leave a trail along the whole blade
  for (const p of projs){ if (!p.blade && !p.long) continue; p.mesh.lookAt(p.pos.x + p.vel.x, p.pos.y + p.vel.y, p.pos.z + p.vel.z); if (!p.blade) continue; p.mesh.rotateZ(p.roll);
    if (SIM) continue; p.mesh.updateMatrix(); const n = p.blade > 1 ? 4 : 1; for (let i = 0; i < n; i++){ if (p.elem === 'wind' && Math.random() < .72) continue; const a = Math.PI * (.12 + Math.random() * .76), v = _a.set(Math.cos(a), 0, Math.sin(a)).applyMatrix4(p.mesh.matrix); if (p.elem === 'fire') emitFlame(v.x, v.y, v.z); else (p.elem === 'water' ? dust : glow).emit(v.x, v.y, v.z, rand(-.5, .5), rand(-.5, .5), rand(-.5, .5), p.elem === 'water' ? C.foam : C[p.elem], p.elem === 'water' ? .34 : .5, .22); } }
}
const _a = new V3(), _b = new V3(), _e = new THREE.Euler();

// ================================================================ strikes
const moveTime = (e, i) => clamp(EL[e.elem].atk.rate * PAUSE[i] * 1.05, .26, .62);
const move = (e, b, i) => i === AIMED ? [STYLES.AIMED[e.elem], b.side = b.side === 1 ? -1 : 1] : LOOK[e.elem].chain[i];
function show(e, i){ const b = st(e), c = move(e, b, i); b.mv = { m:c[0], s:c[1], t:0, d:moveTime(e, i) }; b.fight = 2.6; }
S.show = show;
function busy(e, b){ return e.cd.atk > 0 || e.stunT > 0 || e.dashT > 0 || b.pend || b.hold > 0 || b.slam || b.dodT > .14 || b.ctrT > .2; }
function next(e, b){ const i = e.in.aim ? AIMED : game.time - b.last < .55 ? b.i : 0, r = EL[e.elem].atk.rate * PAUSE[i] * (e.isBot ? SK().rate : 1); e.cd.atk = r; b.last = game.time + r; if (i !== AIMED) b.i = (i + 1) % 4; e.atkAnim = .18; show(e, i); S.stat.strikes++; if (i === 3) S.stat.finishers++; return i; }
attack = function(e){
  const b = st(e); if (busy(e, b)) return; const i = next(e, b); if (mine(e)) e.aimPt.copy(cameraAim());
  if (e.elem !== 'grass') return shoot(e, i);
  b.pend = { t:.13, i }; const f = fwdFlat(e); if (!SIM){ const x = e.pos.x + f.x, z = e.pos.z + f.z; dust.burst(x, e.pos.y + .1, z, 8, 3, C.dirt, .4, .5, 8, 4); dust.burst(x, e.pos.y + .4, z, 4, 2, C.stone, .6, .4, 2, 4); }   // the rock comes up first, then it is struck
};
S.swing = e => { const b = st(e); if (!busy(e, b)) next(e, b); };           // a guest shows their own strike at once; the page that runs the match sends the shot
function limb(e, i){                                                     // where the shot leaves the body
  const b = st(e), [m, s] = i === AIMED ? [STYLES.AIMED[e.elem], b.side || 1] : LOOK[e.elem].chain[i], f = fwdFlat(e), r = rightOf(e.yaw), [side, up, fw] = STYLES.FROM[m];
  return new V3(e.pos.x + r.x * side * s + f.x * fw, e.pos.y + up, e.pos.z + r.z * side * s + f.z * fw);
}
/** wrestling and jiu-jitsu end in a throw when somebody is close enough to be held: up and down in front of you instead of flying away */
function held(e){ if (e.elem !== 'grass' && e.elem !== 'water') return null; const f = fwdFlat(e); for (const t of ents){ if (t === e || !t.alive || t.state !== 'ground' || Math.abs(t.pos.y - e.pos.y) > 1.2) continue; const x = t.pos.x - e.pos.x, z = t.pos.z - e.pos.z, d = Math.hypot(x, z); if (d < 3 && x * f.x + z * f.z > d * .55) return t; } return null; }
function shoot(e, i){
  const hug = i === 3 && held(e); if (hug) S.stat.throws++;
  if (mine(e)) e.aimPt.copy(cameraAim()); const A = SHOT[e.elem][i], o = limb(e, i); spawnProj(e, o, aimDirFrom(e, o, A), A, e.elem, { st:i, kb:hug ? e.elem === 'water' ? -2.5 : 2 : i === 3 ? 17 : 3, up:i === 3 ? hug ? 9 : 7 : 0 });
  sfx.play(e.elem, e.pos, 1); if (i === 3){ sfx.play('whoosh', e.pos, .5); if (mine(e)) shakeAmt = Math.max(shakeAmt, .12); }
}
// a push. Bots on the easy settings push a person less, the way they also hurt them less
function push(src, t, x, z, kb, up){ if (!t.alive || GUEST) return; const k = src && src.isBot && !t.isBot ? clamp(SK().dmg, .25, 1) : 1, n = Math.hypot(x, z) || 1, y = up * k; knock(t, x / n * kb * k, y > 2 ? y : 0, z / n * kb * k); if (y >= 6) t.stunT = Math.max(t.stunT, .25); }
const explode0 = explode; explode = function(p, hit){ explode0(p, hit); if (hit.ent && p.kb && p.elem) push(p.owner, hit.ent, p.vel.x, p.vel.z, p.kb, p.up || 0);
  if (p.st === 3 && p.up && p.A.splash) for (const t of ents){ if (t === p.owner || t === hit.ent || !t.alive || t.state !== 'ground' || t.pos.distanceTo(p.pos) > p.A.splash + .5) continue; push(p.owner, t, t.pos.x - p.pos.x || .01, t.pos.z - p.pos.z, p.kb * .75, p.up); } };   // the wide one also throws whoever it lands next to
const knock0 = knock; knock = function(e, x, y, z){ knock0(e, x, y, z); if (y >= 6 && e.alive && !e.vine && !e.tree){ const b = st(e); if (b.tumT <= 0) S.stat.tumbles++; b.tumT = .6; b.slam = null; } };

// ================================================================ dodge
S.dodge = dodge;
function dodge(e){
  const b = st(e); if (!free(e) || e.swim || e.cd.dodge > 0 || e.stunT > .3 || b.slam || e.dashT > 0 || e.grap || !e.onGround && b.airD) return false;
  let x = e.in.mx, z = e.in.mz; const l = Math.hypot(x, z); if (l > .1){ x /= l; z /= l; } else { x = -Math.sin(e.yaw); z = -Math.cos(e.yaw); }
  const s = Math.max(Math.hypot(e.vel.x, e.vel.z), MOVE.dodge * moveK(e)); if (!e.onGround) b.airD = true;
  e.vel.set(x * s, e.onGround ? 5.5 : Math.max(e.vel.y, 5.5), z * s); e.onGround = e.wasGround = false; e.stunT = 0; e.glideT = 0; b.tumT = 0; b.pend = null; b.mv = null; b.dodT = DODGE; b.safe = SAFE; b.dodK = way(e, x, z); b.did = true; b.fight = 2.6; e.cd.dodge = DODGE_CD; e.flipT = 0; S.stat.dodges++;
  if (!SIM) for (let i = 0; i < 12; i++){ const a = i / 12 * TAU; glow.emit(e.pos.x + Math.cos(a) * .5, e.pos.y + .25, e.pos.z + Math.sin(a) * .5, Math.cos(a) * 3 - x * 4, .6, Math.sin(a) * 3 - z * 4, C[e.elem], .4, .35); }
  sfx.play('dodge', e.pos, mine(e) ? .8 : .5); return true;
}
function way(e, x, z){ const y = Motion.face(e), f = x * Math.sin(y) + z * Math.cos(y), r = -x * Math.cos(y) + z * Math.sin(y); return Math.abs(f) >= Math.abs(r) ? f >= 0 ? 'f' : 'b' : r > 0 ? 'r' : 'l'; }
const hit0 = projHit; projHit = function(p){ const h = hit0(p); if (h && h.ent && h.ent.bend && h.ent.bend.safe > 0){ if (!p.slip){ p.slip = true; S.stat.slipped++; } return null; } return h; };

// ================================================================ counter: what comes in goes back
function guard(e, held){
  const b = st(e), ok = free(e) && e.stunT <= 0 && !b.slam && !(e.dashT > 0);
  if (held && !b.gWas && ok && e.cd.guard <= 0){ b.ctrT = CTR * (e.isBot ? 1 : SK().window); e.cd.guard = GUARD_CD; b.fight = 2.6; b.mv = null; b.pend = null; sfx.play('guard', e.pos, mine(e) ? .8 : .4); }
  b.want = held && ok && b.dodT <= 0; b.gWas = held;
}
S.guard = guard;
const shieldG = Effects.disc, shields = {};
function shield(e, b){                                                   // a ring of the element in front of the hands while the moment lasts
  const on = b.ctrT > 0 && e.alive; if (!on){ if (b.ring) b.ring.visible = false; return; } if (SIM) return;
  if (!b.ring){ b.ring = new THREE.Mesh(shieldG, shields[e.elem] || (shields[e.elem] = Effects.halo(EL[e.elem].col))); e.model.root.add(b.ring); } b.ring.visible = true; const k = 1 - b.ctrT / CTR; b.ring.position.set(0, 1.25, .95); b.ring.scale.setScalar(.75 + .45 * smooth(Math.min(1, k * 3))); b.ring.rotation.z = game.time * 6;
  const a = game.time * 14, f = fwdFlat(e), r = rightOf(e.yaw); for (let i = 0; i < 2; i++){ const q = a + i * Math.PI, x = Math.cos(q) * 1.05, y = Math.sin(q) * 1.05; glow.emit(e.pos.x + f.x * .95 + r.x * x, e.pos.y + 1.25 + y, e.pos.z + f.z * .95 + r.z * x, f.x, 0, f.z, C[e.elem], .4, .25); }
}
const near2 = (p, x, y, z, vx, vy, vz, dt) => { const rx = p.pos.x - x, ry = p.pos.y - y, rz = p.pos.z - z, v2 = vx * vx + vy * vy + vz * vz, t = v2 > 1e-6 ? clamp(-(rx * vx + ry * vy + rz * vz) / v2, 0, dt) : 0; return (rx + vx * t) ** 2 + (ry + vy * t) ** 2 + (rz + vz * t) ** 2; };
function gone(p){ const i = projs.indexOf(p); if (i >= 0){ scene.remove(p.mesh); projs.splice(i, 1); } }
function catching(dt){
  for (const e of ents){ const b = e.bend; if (!b || b.ctrT <= 0 || !e.alive || e.state !== 'ground') continue;
    for (const p of projs.slice()){ if (p.owner === e || p.meteor || near2(p, e.pos.x, e.pos.y + 1.2, e.pos.z, p.vel.x, p.vel.y, p.vel.z, dt) > (2.1 + p.A.size) ** 2) continue; gone(p); back(e, b, p); } }
}
function back(e, b, p){
  const f = fwdFlat(e); glow.burst(e.pos.x + f.x, e.pos.y + 1.3, e.pos.z + f.z, 16, 6, C[p.elem] || C[e.elem], .5, .4); if (GUEST) return;
  const o = p.owner, from = new V3(e.pos.x, e.pos.y + 1.35, e.pos.z), A = Object.assign({}, p.A, { speed:p.A.speed * 1.2, dmg:p.A.dmg * 1.25, grav:0 }), T = o && o.alive && o.state === 'ground' ? new V3(o.pos.x, o.pos.y + 1.1, o.pos.z).addScaledVector(o.vel, o.pos.distanceTo(e.pos) / A.speed) : from.clone().sub(p.vel);
  const dir = T.sub(from).normalize(); from.addScaledVector(dir, 1.1); spawnProj(e, from, dir, A, p.elem, { st:p.st, kb:12, up:0, back:true }); if (p.st === undefined) delete projs[projs.length - 1].st;
  b.ctrT = Math.max(b.ctrT, .2); e.cd.guard = Math.min(e.cd.guard, .45); e.ult = Math.min(100, e.ult + 6); b.mv = { m:'palms', s:1, t:0, d:.36 }; S.stat.caught++; sfx.play('catch', e.pos, 1); if (HOOK.caughtShot) HOOK.caughtShot(e); if (e === player) S.told();
}
S.told = () => { toast('Sent it back!'); shakeAmt = Math.max(shakeAmt, .15); };
const damage0 = damage; damage = function(t, amt, src, elem, opt){
  const b = t.bend; if (!GUEST && b && src && src !== t && !(opt && opt.dot)){ if (b.safe > 0){ S.stat.slipped++; return; }
    if (b.ctrT > 0){ amt *= .2; S.stat.blocked++; const x = src.pos.x - t.pos.x, z = src.pos.z - t.pos.z; if (Math.hypot(x, z) < 5) push(t, src, x, z, 12, 0); } b.fight = 2.6; }
  return damage0(t, amt, src, elem, opt);
};

// ================================================================ two shots meet: both break. The wide 4th strike goes through a plain one
S.puff = (x, y, z, a, b2) => { glow.burst(x, y, z, 14, 6, C[a] || C.white, .5, .35); glow.burst(x, y, z, 14, 6, C[b2] || C.white, .5, .35); dust.burst(x, y, z, 6, 3, C.white, .5, .4); sfx.play('clash', _b.set(x, y, z), .7); };
function clashes(dt){
  if (GUEST) return; for (let i = projs.length - 1; i > 0; i--){ const p = projs[i]; if (!p || p.meteor) continue;
    for (let j = i - 1; j >= 0; j--){ const q = projs[j]; if (q.owner === p.owner || q.meteor || near2(p, q.pos.x, q.pos.y, q.pos.z, p.vel.x - q.vel.x, p.vel.y - q.vel.y, p.vel.z - q.vel.z, dt) > (p.A.size + q.A.size + .4) ** 2) continue;
      const x = (p.pos.x + q.pos.x) / 2, y = (p.pos.y + q.pos.y) / 2, z = (p.pos.z + q.pos.z) / 2, pw = p.st === 3, qw = q.st === 3; S.puff(x, y, z, p.elem, q.elem); S.stat.clash++; if (HOOK.clash) HOOK.clash(x, y, z, p.elem, q.elem);
      if (pw === qw || !pw) gone(p); if (pw === qw || !qw) gone(q); i = Math.min(i, projs.length); break; } }
}
S.clashAt = (x, y, z, a, b2) => { S.puff(x, y, z, a, b2); const l = projs.filter(p => !p.meteor && (p.elem === a || p.elem === b2) && (p.pos.x - x) ** 2 + (p.pos.y - y) ** 2 + (p.pos.z - z) ** 2 < 49).slice(0, 2); if (l.length === 2 && l[0].owner !== l[1].owner) l.forEach(gone); };   // on a guest's screen
const proj0 = updateProjs; updateProjs = function(dt){ clashes(dt); catching(dt); proj0(dt); dressed(dt); };

// ================================================================ stream
const beamG = Effects.cone, beamM = {}; for (const k of ORDER) beamM[k] = Effects.coneOf[k]();
function aimLine(e){ if (GUEST && e !== player) return lookDir(e.yaw, e.pitch); if (mine(e)) e.aimPt.copy(cameraAim()); const d = e.aimPt.clone().sub(_a.set(e.pos.x, e.pos.y + 1.4, e.pos.z)); return d.lengthSq() < 4 ? lookDir(e.yaw, e.pitch) : d.normalize(); }
function pour(e, b, dt){
  const L_ = LOOK[e.elem], d = aimLine(e), f = fwdFlat(e), o = new V3(e.pos.x + f.x * .7, e.pos.y + 1.4, e.pos.z + f.z * .7), wall = rayCast(o, d, REACH, e, true), len = Math.max(1, wall.t);
  b.fight = 2.6; b.beam = b.beam || beam(e); b.beam.visible = true; b.beam.position.set(0, 1.4, .7); b.beam.scale.set(1.5 * len / REACH, 1.5 * len / REACH, len); b.beam.lookAt(o.x + d.x * 9, o.y + d.y * 9, o.z + d.z * 9); 
  if (!SIM) for (let i = 0; i < 5; i++){ const s = rand(20, 30), w = .11, vx = (d.x + rand(-w, w)) * s, vy = (d.y + rand(-w, w)) * s, vz = (d.z + rand(-w, w)) * s, t = len / s * rand(.7, 1);
    if (e.elem === 'fire') glow.emit(o.x, o.y, o.z, vx, vy + 1, vz, i % 3 ? C.fire : C.ember, rand(.5, 1.1), t); else if (e.elem === 'water'){ if (i) dust.emit(o.x, o.y, o.z, vx, vy + 1.5, vz, i % 4 ? C.water : C.foam, rand(.4, .85), t, 5); else glow.emit(o.x, o.y, o.z, vx, vy + 1.5, vz, C.foam, .3, t, 5); }
    else if (e.elem === 'wind') glow.emit(o.x + rand(-.3, .3), o.y + rand(-.3, .3), o.z + rand(-.3, .3), vx, vy, vz, C.wind, rand(.35, .7), t); else dust.emit(o.x, o.y - .2, o.z, vx, vy + 1.5, vz, i % 3 === 0 ? C.stone : i % 3 === 1 ? C.leaf : C.dirt, rand(.35, .7), t, 5); }
  b.tick -= dt; if (b.tick > 0) return; b.tick = .15; sfx.play('stream', e.pos, mine(e) ? .8 : .5); if (GUEST) return;
  if (wall.type === 'solid' && wall.hit && wall.hit.build) hitSolid(wall.hit, L_.dps * .15 * 2);
  for (const t of ents){ if (t === e || !t.alive || t.state !== 'ground') continue; _b.set(t.pos.x - o.x, t.pos.y + 1.1 - o.y, t.pos.z - o.z); const r = _b.length(); if (r > len + .8) continue; const u = _b.dot(d); if (u < 0 || r * r - u * u > (.75 + u * .12) ** 2) continue;
    damage(t, L_.dps * .15, e, e.elem); if (!t.alive) continue; if (e.elem === 'fire') setBurn(t, e, 3); else if (e.elem !== 'wind') t.slowT = Math.max(t.slowT, .6); if (L_.push) push(e, t, d.x, d.z, L_.push, 0); }
}
function beam(e){ const m = new THREE.Mesh(beamG, beamM[e.elem]); m.visible = false; e.model.root.add(m); return m; }
function stop(e, b){ if (b.hold > 0){ e.cd.stream = 2 + 3 * b.hold / STREAM; b.hold = 0; } if (b.beam) b.beam.visible = false; }

// ================================================================ hover
function hoverFx(e, b, dt){
  if (b.slab) b.slab.visible = b.hov && e.elem === 'grass'; if (!b.hov || SIM) return; const P = e.pos, f = fwdFlat(e), r = rightOf(e.yaw);
  if (e.elem === 'fire'){ for (const s of [-1, 1]){ glow.emit(P.x + r.x * s * .5, P.y + .75, P.z + r.z * s * .5, rand(-.6, .6), -9, rand(-.6, .6), Math.random() < .6 ? C.fire : C.ember, rand(.35, .6), .22); glow.emit(P.x + r.x * s * .16 - f.x * .15, P.y + .1, P.z + r.z * s * .16 - f.z * .15, rand(-.7, .7), -10, rand(-.7, .7), Math.random() < .6 ? C.fire : C.ember, rand(.45, .75), .24); } }
  else if (e.elem === 'wind'){ for (let i = 0; i < 3; i++){ const a = game.time * 16 + i * 2.1, q = .75 + .15 * Math.sin(a * .3); glow.emit(P.x + Math.cos(a) * q, P.y - .15 + (i - 1) * .16, P.z + Math.sin(a) * q, -Math.sin(a) * 5, -.6, Math.cos(a) * 5, C.wind, .42, .26); } }
  else if (e.elem === 'water'){ for (let i = 0; i < 4; i++) (i ? dust : glow).emit(P.x + rand(-.35, .35), P.y - rand(0, .3), P.z + rand(-.35, .35), rand(-1.4, 1.4), rand(-9, -5), rand(-1.4, 1.4), i % 3 ? C.water : C.foam, rand(.4, .7), .4, 9); }
  else { if (!b.slab){ b.slab = WildArt.prop('slab'); b.slab.position.y = -.2; e.model.root.add(b.slab); } b.slab.visible = true; b.slab.rotation.y += dt * .5; if (Math.random() < dt * 40) dust.emit(P.x + rand(-.6, .6), P.y - .4, P.z + rand(-.6, .6), 0, -3, 0, Math.random() < .5 ? C.dirt : C.leaf, .3, .6, 5); }
}

// ================================================================ Q in the air
const up = e => e.pos.y - Math.max(groundAt(e.pos.x, e.pos.z, e.pos.y), WATER_Y);
S.airQ = e => S.force !== null ? S.force : free(e) && !e.onGround && !e.swim && !e.grap && up(e) > 1.6;
const useQ0 = useQ; useQ = function(e){
  if (e.cd.q > 0 || e.stunT > 0) return; const b = st(e); if (b.slam) return; if (!S.airQ(e)) return useQ0(e);
  e.cd.q = EL[e.elem].q.cd; S.stat.airQ++; if (e.elem === 'wind'){ e.vel.y = Math.max(e.vel.y, 13); e.airJ = Math.max(e.airJ || 0, 1); b.fuel = LOOK.wind.fuel; b.mv = { m:'twirl', s:1, t:0, d:.5 }; ring(e); return; }
  sfx.play('whoosh', e.pos, 1); if (GUEST && e !== player) return;
  if (mine(e)) e.aimPt.copy(cameraAim()); const d = e.aimPt.clone().sub(e.pos); if (S.force !== null && e === player) d.copy(cameraAim()).sub(e.pos); const h = Math.hypot(d.x, d.z) || 1, H = Math.min(h, Math.max(2, up(e)) * 2.4), v = new V3(d.x / h * H, -Math.max(2, up(e)), d.z / h * H).normalize(); b.slam = { d:v, t:0 }; b.did = true; e.treeUsed = true; e.glideT = 0; b.hov = false; if (e.elem === 'water') e.healT = Math.max(e.healT, 1);
};
const RING = { fire:{ r:5.4, dmg:28, kb:11, up:7 }, water:{ r:6, dmg:20, kb:17, up:8 }, grass:{ r:5.4, dmg:26, kb:7, up:8 }, wind:{ r:8, dmg:16, kb:20, up:8 } };
function ring(e){
  const R = RING[e.elem], P = e.pos; S.ringFx(e.elem, P.x, P.y, P.z); if (HOOK.ring) HOOK.ring(e, P.x, P.y, P.z); if (GUEST) return;
  for (const t of ents){ if (t === e || !t.alive || t.state !== 'ground') continue; const x = t.pos.x - P.x, z = t.pos.z - P.z, d = Math.hypot(x, z); if (d > R.r || Math.abs(t.pos.y - P.y) > (e.elem === 'wind' ? 6 : 3)) continue; damage(t, R.dmg * (1 - d / R.r * .35), e, e.elem); if (!t.alive) continue; push(e, t, x, z, R.kb, R.up); if (e.elem === 'fire') setBurn(t, e, 4); if (e.elem === 'grass') t.stunT = Math.max(t.stunT, .5); }
  for (const s of solids.slice()) if (s.build && s.owner !== e && Math.hypot((s.x0 + s.x1) / 2 - P.x, (s.z0 + s.z1) / 2 - P.z) < R.r) hitSolid(s, 90);
  if (e.elem === 'wind') for (const p of projs.slice()) if (p.owner !== e && !p.meteor && p.pos.distanceTo(P) < R.r) gone(p);
}
S.ringFx = (elem, x, y, z) => {
  const R = RING[elem], c = C[elem]; sfx.play(elem === 'wind' ? 'whoosh' : 'boom', _b.set(x, y, z), .8); shakeAt(_b.set(x, y, z), .45); if (SIM) return;
  const m = new THREE.Mesh(Effects.disc, Effects.discOf[elem]()); m.renderOrder = 3; m.rotation.x = -Math.PI / 2; m.position.set(x, y + (elem === 'wind' ? 1 : .15), z); scene.add(m); let t = 0;
  for (let i = 0; i < 36; i++){ const a = i / 36 * TAU, s = rand(8, 14); if (elem === 'fire') glow.emit(x, y + .4, z, Math.cos(a) * s, rand(.5, 3), Math.sin(a) * s, i % 3 ? C.fire : C.ember, rand(.6, 1.1), .45, 0, 2); else if (elem === 'grass') dust.emit(x + Math.cos(a), y + .2, z + Math.sin(a), Math.cos(a) * s * .7, rand(3, 7), Math.sin(a) * s * .7, i % 3 ? C.dirt : C.stone, rand(.4, .9), .7, 16); else if (elem === 'water') (i % 4 ? dust : glow).emit(x, y + .3, z, Math.cos(a) * s, rand(2, 6), Math.sin(a) * s, i % 3 ? c : C.foam, rand(.5, .9), .5, 12, 1); else glow.emit(x, y + 1, z, Math.cos(a) * s, rand(-1, 1), Math.sin(a) * s, c, rand(.5, .9), .5, 0, 1); }
  effects.push({ update(dt){ t += dt; const k = Math.min(1, t / .32); m.scale.setScalar(.5 + (R.r - .5) * ease(k)); m.material.uniforms.k.value = k * k; if (k >= 1){ scene.remove(m); m.material.dispose(); return false; } return true; } });
};

// ================================================================ every step, for everybody
function clock(e, b, dt){ for (const k of ['safe', 'ctrT', 'dodT', 'tumT', 'landT', 'fight']) if (b[k] > 0) b[k] -= dt; if (b.mv){ b.mv.t += dt; if (b.mv.t >= b.mv.d) b.mv = null; } }
function before(e, b, dt){
  clock(e, b, dt); const cd = e.cd; if (cd.dodge > 0) cd.dodge -= dt; if (cd.guard > 0) cd.guard -= dt; if (cd.stream > 0) cd.stream -= dt; const max = LOOK[e.elem].fuel;
  if (b.pend){ b.pend.t -= dt; if (b.pend.t <= 0){ const i = b.pend.i; b.pend = null; if (e.stunT <= 0 && !GUEST) shoot(e, i); } }
  if (e.onGround || e.vine || e.tree || e.swim) b.fuel = Math.min(max, b.fuel + dt * 1.6);
  const can = e.in.hover && free(e) && !e.onGround && !e.swim && !(e.stunT > 0) && !b.slam && !(e.dashT > 0) && !e.grap && !(e.glideT > 0) && b.dodT <= 0 && b.fuel > 0 && b.airT > .22 && e.vel.y < 3.5;
  if (can && !b.hov){ S.stat.hovers++; if (mine(e)) sfx.play('whoosh', e.pos, .4); } b.hov = can;
  if (can){ b.fuel -= dt; b.did = true; e.vel.y = lerp(e.vel.y, LOOK[e.elem].lift, Math.min(1, dt * 9)) + MOVE.G * dt; let x = e.in.mx, z = e.in.mz; const l = Math.hypot(x, z), k = Math.min(1, dt * 2.4), v = MOVE.hover * moveK(e); if (l > 1){ x /= l; z /= l; } e.vel.x += (x * v - e.vel.x) * k; e.vel.z += (z * v - e.vel.z) * k; }
  if (b.slam){ b.slam.t += dt; if (e.vine || e.tree || e.grap) b.slam = null; else { e.vel.copy(b.slam.d).multiplyScalar(44); e.vel.y += MOVE.G * dt; e.kb.set(0, 0, 0); if (!SIM) for (let i = 0; i < 2; i++){ const x = e.pos.x + rand(-.4, .4), y = e.pos.y + rand(.2, 1.4), z = e.pos.z + rand(-.4, .4); if (e.elem === 'fire') emitFlame(x, y, z); else if (e.elem === 'water') glow.emit(x, y, z, 0, 2, 0, C.foam, .5, .4); else dust.emit(x, y, z, 0, 2, 0, C.dirt, .5, .4); } } }
}
function after(e, b, dt){
  if (e.onGround || e.swim){ b.airT = 0; b.low = 0; b.airD = false; b.did = false; } else if (e.vine || e.tree){ b.airT = 0; b.airD = false; b.low = 0; } else { b.airT += dt; b.low = Math.min(b.low, e.vel.y); }
  if (b.slam && (e.onGround || e.swim || b.slam.t > 1.8)){ b.slam = null; b.landT = .4; ring(e); }
  if (b.want && b.ctrT <= 0 && !e.vine && !e.tree && e.stunT <= 0 && (b.hold > 0 || e.cd.stream <= 0)){ if (b.hold <= 0) S.stat.streams++; b.hold += dt; const s = Math.hypot(e.vel.x, e.vel.z); if (e.onGround && s > 6){ e.vel.x *= 6 / s; e.vel.z *= 6 / s; } pour(e, b, dt); if (b.hold >= STREAM) stop(e, b); } else if (b.hold > 0) stop(e, b);
  hoverFx(e, b, dt); shield(e, b);
}
const ent0 = updateEnt; updateEnt = function(e, dt){ const b = st(e), on = e.alive && e.state === 'ground'; if (on) before(e, b, dt); else { b.hov = false; b.slam = null; b.pend = null; b.want = false; if (b.hold > 0) stop(e, b); hoverFx(e, b, dt); shield(e, b); } ent0(e, dt); if (on && e.alive && e.state === 'ground') after(e, b, dt); };
const apply0 = applyActions; applyActions = function(e){ const i = e.in; if (e.state === 'ground' && e.alive) S.act(e); i.dodge = false; apply0(e); };
S.act = e => { const i = e.in; if (i.dodge) dodge(e); guard(e, !!i.guard); };

// somebody else on a guest's screen: the page that runs the match says what they are doing (13 bits up in the flags)
S.flags = e => { const b = e.bend; return b ? (b.ctrT > 0 ? 1 : 0) | (b.dodT > 0 ? 2 : 0) | (b.hold > 0 ? 4 : 0) | (b.hov ? 8 : 0) | (b.tumT > 0 ? 16 : 0) | (b.slam ? 32 : 0) | (e.in.aim ? 64 : 0) | (e.med ? 128 : 0) | (e.pick ? 256 : 0) : 0; };
S.other = (e, dt, f) => {
  const b = st(e); clock(e, b, dt); if (f & 1){ if (b.ctrT <= 0) b.ctrT = CTR; } else b.ctrT = Math.min(b.ctrT, 0); if (f & 2){ if (b.dodT <= 0 && !b.dodO){ b.dodT = DODGE; const s = Math.hypot(e.vel.x, e.vel.z) || 1; b.dodK = way(e, e.vel.x / s, e.vel.z / s); sfx.play('dodge', e.pos, .5); } b.safe = Math.max(b.safe, .05); } b.dodO = !!(f & 2);
  if (f & 16 && b.tumT <= 0 && !b.tumO) b.tumT = .6; b.tumO = !!(f & 16); b.aim = !!(f & 64); PICK.set(e, f & 256); e.med = !!(f & 128); e.medB += ((e.med ? 1 : 0) - e.medB) * Math.min(1, dt * 9); b.hov = !!(f & 8); b.slam = f & 32 ? b.slam || { d:new V3(0, -1, 0), t:0 } : null; if (e.onGround) b.airT = 0; else b.airT += dt;
  if (f & 4){ b.hold += dt; pour(e, b, dt); } else if (b.hold > 0) stop(e, b); hoverFx(e, b, dt); shield(e, b);
};
const clear0 = clearMatch; clearMatch = function(){ clear0(); for (const k in S.stat) S.stat[k] = 0; };

// ================================================================ the body
const anim0 = animate;
animate = function(e, dt){
  const M = e.model, B_ = M.body.rotation, b = st(e); B_.x = b.bx > Math.PI ? b.bx - TAU : b.bx < -Math.PI ? b.bx + TAU : b.bx; B_.y = B_.z = 0; for (const l of M.legs) l.rotation.z = 0; M.head.rotation.x = 0;
  anim0(e, dt); hands(e, b, M, dt); b.bx = B_.x; if (!e.alive || e.state !== 'ground' || e.vine || e.tree || e.glideT > 0 && !e.onGround) return; soles = 0; b.over = false; pose(e, b, M); if (!(b.dodT > 0 || b.tumT > 0 || b.slam || b.over) && !(e.sitT > 0)) Motion.plant(e, M, soles);
};
// how far each hand is closed (0 = open palm, 1 = fist), how the wrists bend
function hands(e, b, M, dt){
  const W = M.wear; if (!W || SIM) return; W.driven = true; W.dt += dt; W.ground = e.onGround ? e.pos.y : undefined; const G = W.grip, B = W.wrist, sp = Math.hypot(e.vel.x, e.vel.z), hold = e.vine || M.glider.visible, held = e.kz && e.kz.t > 0 || e.wpn && M.wpns[e.wpn.id].visible; let r = .36, l = .36, wr = 0, wl = 0;
  if (sp > 4) r = l = .62; if (!e.onGround && !e.swim) r = l = .12; if (e.swim) r = l = .08;
  if (b.mv || b.ctrT > 0 || b.hold > 0){ const m = b.mv && b.ctrT <= 0 && !(b.hold > 0) ? b.mv.m : 'palms', k = m === 'palms' ? .05 : STYLES.STAND[e.elem].open; r = l = k; if (k < .1) wr = wl = -.75; } else if (b.fight > 0) r = l = STYLES.STAND[e.elem].open; if (b.hov) r = l = .06, wr = wl = -.9;
  if (hold) r = l = 1; if (held) l = 1, wl = 0; if (M.pickaxe.visible) r = 1, wr = 0; if (e.drawT > 0) r = .9; G[0] = r; G[1] = l; B[0] = wr; B[1] = wl;
}
const T_ = {}; let soles = 0;                                           // where every joint should go; only what is set is touched. soles: how flat the feet are on the ground
function put(M, w){
  const m = (o, k, v) => { if (v !== undefined) o[k] = lerp(o[k], v, w); }, [aR, aL] = M.arms, [lR, lL] = M.legs; if (T_.ar) m(aR.rotation, 'y', 0); if (T_.al) m(aL.rotation, 'y', 0); if (T_.lr) m(lR.rotation, 'y', 0); if (T_.ll) m(lL.rotation, 'y', 0); if (T_.lr || T_.ll) soles = Math.max(soles, w);
  if (T_.ar){ m(aR.rotation, 'x', T_.ar[0]); m(aR.rotation, 'z', T_.ar[1]); m(M.elbows[0].rotation, 'x', T_.ar[2]); } if (T_.al){ m(aL.rotation, 'x', T_.al[0]); m(aL.rotation, 'z', T_.al[1]); m(M.elbows[1].rotation, 'x', T_.al[2]); }
  if (T_.lr){ m(lR.rotation, 'x', T_.lr[0]); m(lR.rotation, 'z', T_.lr[1]); m(M.knees[0].rotation, 'x', T_.lr[2]); } if (T_.ll){ m(lL.rotation, 'x', T_.ll[0]); m(lL.rotation, 'z', T_.ll[1]); m(M.knees[1].rotation, 'x', T_.ll[2]); }
}
function turn(M, x, y, z, h, drop){ const R = M.body.rotation; R.set(x, y, z); _e.set(x, y, z); _a.set(0, h, 0).applyEuler(_e); M.body.position.set(-_a.x, h - _a.y + drop, -_a.z); }   // about the middle of the body, not the feet. On the ground motion.js then puts the feet back on it
function twist(M, x, y, still){ const T = M.torso.rotation; T.x += x; T.y += still ? y * .6 : y; if (still) M.body.rotation.y += y * .4; }              // from the waist, so the legs can keep running
function soft(M, w){ const T = M.torso.rotation; T.set(T.x * (1 - w), T.y * (1 - w), T.z * (1 - w)); for (let i = 0; i < 2; i++){ M.feet[i].rotation.x *= 1 - w; M.legs[i].rotation.y *= 1 - w; } }
// joints of the striking side first, the other side second; s = -1 is the same strike mirrored
function sides(s, a, a2, l, l2){ const f = v => v && [v[0], v[1] * s, v[2]]; if (s > 0){ T_.ar = a; T_.al = a2; T_.lr = l; T_.ll = l2; } else { T_.al = f(a); T_.ar = f(a2); T_.ll = f(l); T_.lr = f(l2); } }
function pose(e, b, M){
  T_.ar = T_.al = T_.lr = T_.ll = undefined; const g = e.onGround, sp = Math.hypot(e.vel.x, e.vel.z), sit = e.sitT > .3, aim = -1.5 - e.pitch * .8 - Motion.lean(M), x0 = M.body.rotation.x, kz = e.kz && e.kz.t > 0;
  if (b.dodT > 0){
    const p = 1 - b.dodT / DODGE, a = ease(p) * TAU, tuck = Math.sin(Math.PI * Math.min(1, p * 1.05)), w = p > .8 ? (1 - p) / .2 : Math.min(1, p * 12), y0 = M.body.rotation.x * (1 - w); soft(M, w); if (b.dodK === 'f') M.torso.rotation.x += .5 * tuck;
    if (b.dodK === 'f'){ sides(1, [-1.2, .2, -1.7], [-1.2, -.2, -1.7], [-1.9 * tuck, 0, 2.1 * tuck], [-1.7 * tuck, 0, 2 * tuck]); put(M, w); turn(M, a + y0, 0, 0, .85, .25 * tuck); }
    else if (b.dodK === 'b'){ sides(1, [-2.9, -.15, -.1], [-2.9, .15, -.1], [-.9 * tuck, 0, .5], [.35 * tuck, 0, .3]); put(M, w); turn(M, -a + y0, 0, 0, .95, .3 * tuck); }
    else { const s = b.dodK === 'r' ? 1 : -1; sides(1, [-.1, -2.5, -.1], [-.1, 2.5, -.1], [0, -.75 * tuck, .1], [0, .75 * tuck, .1]); put(M, w); turn(M, y0, 0, a * s, .95, .2 * tuck); }
    return;
  }
  if (b.tumT > 0){ const p = 1 - b.tumT / .6; soft(M, 1); sides(1, [-.6, -1.4, -.5], [-.4, 1.4, -.5], [-.8, -.2, .9], [.2, .2, .6]); put(M, 1); turn(M, -ease(p) * TAU, 0, 0, .95, .2 * Math.sin(Math.PI * p)); return; }
  if (b.slam){ soft(M, 1); if (e.elem === 'fire'){ sides(1, [.7, -.7, -.4], [.7, .7, -.4], [-1.05, 0, .02], [-1.2, 0, 1.9]); put(M, 1); turn(M, -.45, 0, 0, .9, 0); } else if (e.elem === 'water'){ sides(1, [-2.9, .1, -.05], [-2.9, -.1, -.05], [.1, 0, .1], [-.1, 0, .1]); put(M, 1); turn(M, 1.7, 0, 0, .9, 0); } else { sides(1, [-2.7, .1, -.5], [-2.7, -.1, -.5], [-.9, 0, 1.6], [-.6, 0, 1.4]); put(M, 1); turn(M, .35, 0, 0, .9, 0); } return; }
  if (kz) return;
  if (b.mv && !(e.flipT > 0)){ strike(e, b, M, g, sp, sit, aim, x0); return; }
  if (b.ctrT > 0 || b.hold > 0){                                       // hands out, feet wide
    const c = b.ctrT > 0, k = c ? Math.min(1, (CTR - b.ctrT) * 14) : 1, w = Math.sin(game.time * 30) * (c ? 0 : .03), wide = g && sp < 6 && !sit; sides(1, [c ? -1.35 : aim + w, c ? .42 : .16, c ? -.75 : -.08], [c ? -1.55 : aim - w, c ? -.42 : -.16, c ? -.75 : -.08], wide ? [-.5, -.42, .75] : undefined, wide ? [-.5, .42, .75] : undefined); put(M, k); if (wide) turn(M, x0, 0, 0, .9, 0); return; }
  if (b.hov){ const q = Math.sin(game.time * 5) * .06; if (e.elem === 'fire') sides(1, [.2 + q, -.5, -.05], [.2 - q, .5, -.05], [.12, -.1, .45], [-.3, .1, .75]); else if (e.elem === 'wind') sides(1, [-.35 + q, -1.15, -.15], [-.35 - q, 1.15, -.15], [-.75, .12, 1.25], [-.35, -.05, .8]); else sides(1, [-.25 + q, -.95, -.2], [-.25 - q, .95, -.2], [.4, -.12, .35], [-.55, .12, .5]);
    if (e.atkAnim > 0) T_.ar = undefined; soft(M, .5); put(M, 1); turn(M, .1 + Math.min(.3, sp * .012), e.elem === 'grass' ? .5 : 0, 0, .95, e.elem === 'grass' ? -.05 : 0); return; }
  if (b.landT > 0 && g && !sit){ crouch(M, Math.sin(Math.PI * Math.min(1, (1 - b.landT / .34) * .72 + .28)) * (sp > 8 ? .45 : 1)); return; }
  if (b.fight > 0 && g && !sit && sp < 8 && !e.wpn && !(e.chopT > 0)){ const F = STYLES.STAND[e.elem], w = Math.min(1, b.fight * 3) * (1 - sp / 8), q = Math.sin(game.time * F.bob + e.pos.x) * .05, still = sp < .6, v = (z, o) => [z[0] + o, z[1], z[2]]; sides(1, v(F.a, q), v(F.b, -q), still ? F.l : undefined, still ? F.k : undefined); put(M, w); M.torso.rotation.x += F.bow * w * (still ? 1 : .5); if (still){ turn(M, .03, -.28 * w, 0, .9, 0); if (e.elem === 'wind') Motion.st(e).lift = Math.max(0, Math.sin(game.time * 13 + e.pos.x)) * .05 * w; } }
}
const norm = a => Math.atan2(Math.sin(a), Math.cos(a));
function crouch(M, c){ sides(1, [-.55, -1.05, -.2], [-.55, 1.05, -.2], [-1.15, -.18, 1.9], [-1.15, .18, 1.9]); put(M, c); turn(M, lerp(norm(M.body.rotation.x), .38, c), 0, norm(M.body.rotation.z) * (1 - c), .5, 0); }
const OLD = { palms:1, twirl:1 };                                       // the two moves that are no strikes: sending a shot back, and the air burst
const mixV = (a, c, k) => a === undefined ? c : c === undefined ? a : [lerp(a[0], c[0], k), lerp(a[1], c[1], k), lerp(a[2], c[2], k)], V0 = [0, 0, 0];
function strike(e, b, M, g, sp, sit, aim, x0){
  const { m, s, t, d } = b.mv, p = t / d; if (OLD[m]) return turned(e, b, M, g, sp, sit, aim, x0);
  const D = STYLES.M[m], K = D.k, still = g && sp < 3 && !sit, legs = !sit && (D.kick || still); let i = 0; while (i < K.length - 2 && p >= K[i + 1][0]) i++;
  const u = clamp((p - K[i][0]) / (K[i + 1][0] - K[i][0]), 0, 1), q = i === 0 ? ease(u) : smooth(u), A = K[i][1], B = K[i + 1][1], w = p < .08 ? p / .08 : p > .86 && !D.whole ? (1 - p) / .14 : 1;
  const real = v => v && typeof v[0] === 'string' ? [v[0] === 'aim' ? aim : -1.62 - e.pitch * .8, v[1], v[2]] : v, J = k => mixV(real(A[k]), real(B[k]), q), n = (k, z) => lerp(A[k] === undefined ? z : A[k], B[k] === undefined ? z : B[k], q);
  sides(s, J('a'), J('b'), legs ? J('l') : undefined, legs ? J('k') : undefined); put(M, w);
  const T = mixV(A.t || V0, B.t || V0, q), R = mixV(A.r || V0, B.r || V0, q), x = M.torso.rotation;
  if (!D.kick){ x.x += T[0] * w; x.y += (still ? .62 : 1) * T[1] * s * w; x.z += T[2] * s * w; if (still) M.body.rotation.y += T[1] * s * w * .38; }
  else { soft(M, w); x.x += T[0] * w; x.y += T[1] * s * w; x.z += T[2] * s * w; if (sit) return; const run = g && sp > 5 && !D.whole ? .6 : 1; turn(M, lerp(x0, R[0] * run, w), D.whole ? R[1] * s : R[1] * s * w, R[2] * s * w, n('h', .95), 0); }
  if (sit) return; const st_ = Motion.st(e), f = n('f', 0) * w; if (f){ M.body.position.z += f; } if (g) st_.lift = n('up', 0) * w; else M.body.position.y += n('up', 0) * w * .5; b.over = !!D.roll;
}
function turned(e, b, M, g, sp, sit, aim, x0){
  const { m, s, t, d } = b.mv, p = t / d, x = out01(p, .22, .5), w = p < .08 ? p / .08 : p > .82 ? (1 - p) / .18 : 1, still = g && sp < 3 && !sit;
  if (m === 'palms'){ sides(s, [lerp(-.5, aim, x), .12, lerp(-2.2, -.05, x)], [lerp(-.5, aim, x), -.12, lerp(-2.2, -.05, x)], still ? [-.45, -.4, .7] : undefined, still ? [-.45, .4, .7] : undefined); put(M, w); if (!sit) twist(M, .16 * x * w, 0, still); return; }
  const a = ease(p) * TAU, k = Math.sin(Math.PI * p); sides(s, [-1.45, -.8, -.1], [-1.45, .8, -.1], undefined, sit ? undefined : [.05, .05, .25]); put(M, w); if (sit) return; soft(M, w); turn(M, lerp(x0, 0, w), a * s, 0, .95, 0);
}

// ================================================================ bots
const bot0 = botThink; botThink = function(e, dt){ bot0(e, dt); brain(e, dt); };
function brain(e, dt){
  const i = e.in, b = st(e), ai = e.ai, K = BOT[game.diff] || BOT.hum; i.dodge = i.guard = i.hover = false; if (!e.alive || e.state !== 'ground') return; const T = ai.target && ai.target.alive ? ai.target : null;
  b.aiT -= dt; if (b.aiT <= 0){ b.aiT = .07; for (const p of projs){ if (p.owner === e || p.meteor || p.seen && p.seen.has(e)) continue; _a.set(e.pos.x - p.pos.x, e.pos.y + 1.1 - p.pos.y, e.pos.z - p.pos.z); const d = _a.length(); if (d > 26) continue; const v = p.vel.length(), u = _a.dot(p.vel) / v; if (u <= 0 || d * d - u * u > 3.4) continue;
      (p.seen = p.seen || new Set()).add(e); const t = d / v, r = Math.random(); if (t < .13 || b.plan) continue; if (r < K.counter && e.cd.guard <= 0) b.plan = { t:t - .16, k:'guard' }; else if (r < K.counter + K.dodge * (e.br ? .3 : 1) && e.cd.dodge <= 0) b.plan = { t:t - .14, k:'dodge' }; } }
  if (b.plan){ b.plan.t -= dt; if (b.plan.t <= 0){ if (b.plan.k === 'dodge'){ const s = Math.random() < .5 ? 1 : -1; i.mx = Math.cos(e.yaw) * s; i.mz = -Math.sin(e.yaw) * s; } i[b.plan.k] = true; b.plan = null; } }
  if (!T || ai.leap || ai.climb) return; const d = T.pos.distanceTo(e.pos), able = ai.react <= 0;
  if (able && d < 45 && !e.br && Math.random() < dt * K.flip) i.dodge = true;
  if (b.holdT > 0){ b.holdT -= dt; if (d < REACH + 3){ i.guard = true; i.fire = false; } } else if (able && d < REACH - 2 && e.cd.stream <= 0 && Math.random() < dt * K.stream * 2) b.holdT = rand(.8, 1.9);
  if (e.onGround) b.hovP = Math.random() < K.hover; else i.hover = b.hovP;
}

// ================================================================ keys and buttons
let shiftAt = 0; addEventListener('keydown', ev => { if (ev.repeat) return; if (ev.code === 'KeyX') pressed.dodge = true; if (ev.code.startsWith('Shift')) shiftAt = performance.now(); });
addEventListener('keyup', ev => { if (ev.code.startsWith('Shift') && performance.now() - shiftAt < 220) pressed.dodge = true; });
const input0 = playerInput; playerInput = function(){ const d = !!pressed.dodge, e = player; st(e); input0(); if (e.botCtl) return; const i = e.in; i.dodge = d; i.hover = !!(keys.Space || tbtn.jump); i.guard = !!(keys.KeyZ || tbtn.guard);
  // right-click aims, left-click shoots: the weapon you found if you have one and it is not empty, else your element. A drawn bow stays drawn until you let go
  const W = e.wpn && WPN[e.wpn.id], arm = !!W && (!W.ammo || e.wpn.ammo > 0); i.aim = rmbDown && e.alive && e.state === 'ground'; if (arm && mouseDown && (i.aim || e.drawT > 0)){ i.wpn = true; i.fire = false; } };

if (TOUCH){ const hud0 = updateHud; updateHud = function(dt){ hud0(dt); const e = player; for (const [k, v] of [['dodge', e.cd.dodge], ['guard', e.cd.guard]]) if (tbtn.el && tbtn.el[k]) tbtn.el[k].style.opacity = v > 0 ? .45 : 1; }; }
})();

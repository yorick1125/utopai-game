// JUNGLE GAMES - BATTLE ROYALE ONLINE (Notion: "Fortnite-style building and jungle harvesting", 2026-12-26). Loaded last.
// Friends in one room (4-letter code, rooms.js). The page of the player who opened the room (the HUB) runs the whole match,
// bots included; everybody else (a GUEST) moves their own character and shows the rest:
//   guest -> hub, 20 times a second : where I am, what I hold down, what I pressed, where I aim
//   hub -> guests, 12 times a second: where everybody is + the list of things that happened (shot, tree chopped, wall built...)
// Only the hub decides hits, health, wood, building, chopping, loot, animals, the Haze and who wins, so those can't differ.
// A guest who leaves is taken over by a bot. No chat, no accounts, nothing is stored.
'use strict';
(function(){
const MAX = 8, TICK = 1 / 12, SEND = 1 / 20, DELAY = .14;            // DELAY: guests show the others this much in the past, so they glide
const PRESS = ['q', 'f', 'wall', 'ramp', 'floor', 'roof', 'kz', 't0', 't1', 't2', 't3', 'dodge'], WPNS = Object.keys(WPN), KIND = ['foe', 'wall', 'beam', 'stone', 'earth'];
const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
const num = (v, a, b) => clamp(Number.isFinite(+v) ? +v : 0, a, b), int = (v, a, b) => Math.floor(num(v, a, b));
const tag = s => String(s ?? '').replace(/[^A-Za-z0-9_]/g, '').slice(0, 14) || 'Player', nid = s => String(s ?? '').replace(/[^a-z0-9]/gi, '').slice(0, 12);
const elemOf = s => EL[s] ? s : 'fire', S = () => performance.now() / 1000;
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (!HASH) localStorage.setItem(k, v); } catch (e) {} return null; };

const O = window.BRNET = { id:Math.random().toString(36).slice(2, 12), name:tag(store('jg_br_name') || 'Player' + (100 + Math.random() * 900 | 0)),
  tx:null, role:'', hub:'', code:'', peers:new Map(), live:false, busy:false, out:[], sendT:0, tickN:0, press:[], ep:0, bytes:0 };
let HUB = false, ids = 0;                                            // HUB: my page runs an online match right now
const ev = (...a) => { if (HUB) O.out.push(a); };

// ================================================================ the hub: write down everything that happens
const base = { spawnProj, spawnLoot, addBlock, addRamp, damage, knock, kill, hitSolid, useQ, useF, useWeapon, fireBow, useTool, build, harvest, fellTree, kaizenStrike, kzDash, kzPlunge, kzWave,
  stormTarget, updateEnt, step, newMatch, jumpOut, showEnd, showMenu, remote:CONTROLLERS.remote };
let net = false;                                                     // true while a guest replays something the hub said
const replay = fn => { net = true; try { fn(); } finally { net = false; } };

spawnProj = function(e, o, dir, A, elem, extra){
  if (GUEST && !net) return; base.spawnProj(e, o, dir, A, elem, extra);
  if (HUB) ev('P', e.i, r2(o.x), r2(o.y), r2(o.z), r3(dir.x), r3(dir.y), r3(dir.z), r2(A.speed), A.size, A.grav || 0, A.splash || 0, elem, extra && extra.meteor ? 1 : 0, extra && extra.life ? extra.life : 2.4, extra && extra.st !== undefined ? extra.st : -1, extra && extra.back ? 1 : 0);
};
spawnLoot = function(type, x, z, amt){ if (GUEST && !net) return; const n = loot.length; base.spawnLoot(type, x, z, amt); if (loot.length === n) return; const l = loot[n]; l.id = ++ids; ev('L', l.id, type, r2(l.x), r2(l.z), l.amt); };
let kind = '';
build = function(e, k){ if (GUEST) return; kind = k; base.build(e, k); kind = ''; };
addBlock = function(cx, y0, cz, w, h, d, mat, opt){
  if (GUEST && opt && opt.build && !net) return { mesh:new THREE.Group() }; const s = base.addBlock(cx, y0, cz, w, h, d, mat, opt);
  if (opt && opt.build && !GUEST){ s.id = ++ids; ev('B', s.id, 0, r2(cx), r2(y0), r2(cz), w, r2(h), d, opt.stone ? 1 : 0, kind === 'roof' ? 1 : 0); } return s;
};
addRamp = function(cx, cz, y0, dir, run, rise, width, mat, opt){
  if (GUEST && opt && opt.build && !net) return { mesh:new THREE.Group() }; const s = base.addRamp(cx, cz, y0, dir, run, rise, width, mat, opt);
  if (opt && opt.build && !GUEST){ s.id = ++ids; ev('B', s.id, 1, r2(cx), r2(y0), r2(cz), dir, 0, 0, opt.stone ? 1 : 0, 0); } return s;
};
knock = function(e, x, y, z){ if (GUEST && !net) return; base.knock(e, x, y, z); if (HUB && e.ctrl === 'remote') ev('k', e.i, r2(x), r2(y), r2(z)); };
useQ = function(e){ const can = e.cd.q <= 0 && e.stunT <= 0 && !(e.bend && e.bend.slam), air = can && BEND.airQ(e); if (GUEST && !net) return; base.useQ(e); if (can) ev('Q', e.i, r3(e.yaw), air ? 1 : 0); };
useF = function(e){ const can = e.ult >= 100 && e.stunT <= 0; if (GUEST && !net) return; base.useF(e); if (can) ev('F', e.i, r3(e.yaw), r2(e.aimPt.x), r2(e.aimPt.y), r2(e.aimPt.z)); };
useWeapon = function(e){ if (GUEST && !net) return; const n = e.cd.wpn, m = e.wpn && WPN[e.wpn.id].kind === 'melee'; base.useWeapon(e); if (m && n <= 0) ev('M', e.i); };
fireBow = function(e){ if (!GUEST) base.fireBow(e); };
useTool = function(e, n){ if (GUEST && !net) return; const o = TECH[n][0], had = e.ore[o]; base.useTool(e, n); if (e.ore[o] < had) ev('t', e.i, n, r2(e.aimPt.x), r2(e.aimPt.y), r2(e.aimPt.z)); };
harvest = function(e){ if (!GUEST) base.harvest(e); };
fellTree = function(o){ base.fellTree(o); ev('T', trees.indexOf(o)); };
const kz = (code, fn) => function(e){ if (GUEST && !net) { if (code === 'w') O.press.push('kzw'); return; } const w = kzState(e), st = w.win <= 0 ? 0 : w.step, n = e.cd.kz, was = w.plunge; fn(e);
  if (code === 'w' || code === 'p' ? code === 'w' || !was && w.plunge : e.cd.kz > Math.max(0, n)) ev('K', e.i, code, st, r3(e.yaw)); };
kaizenStrike = kz('s', kaizenStrike); kzDash = kz('d', kzDash); kzPlunge = kz('p', kzPlunge); kzWave = kz('w', kzWave);
stormTarget = function(i){ if (GUEST) return; base.stormTarget(i); ev('S', stormNow()); };
const SK_ = ['cx', 'cz', 'r', 'fx', 'fz', 'fr', 'tx', 'tz', 'tr', 'phase', 't', 'wait', 'shrink', 'dps'], stormNow = () => [storm.state, ...SK_.map(k => r2(storm[k]))];
kill = function(v, k, elem){ base.kill(v, k, elem); if (HUB && !v.alive) ev('D', v.i, k && k !== v ? k.i : -1, String(elem || ''), v.place); };

Object.assign(HOOK, {
  damage(t, amt, src, elem, dot, em, sh, a){
    if (!HUB) return;
    if (src && src.ctrl === 'remote' && src !== t){ if (dot){ t.dotNet = (t.dotNet || 0) + amt; if (t.dotNet < 8) return; amt = t.dotNet; t.dotNet = 0; } ev('d', src.i, t.i, Math.round(amt), em, sh ? 1 : 0, dot ? 1 : 0, String(elem || '')); }
    if (t.ctrl === 'remote' && !dot) ev('h', t.i, em, String(elem || ''), Math.round(a), src ? src.i : -1);
  },
  chopped(e, o, amt, c){ ev('C', e.i, trees.indexOf(o), amt || 15, amt ? c ? 2 : 1 : 0); }, swung(e){ if (HUB) ev('v', e.i, e.pk.s); }, struck(e, kind, p, c, amt){ if (HUB && p) ev('V', e.i, KIND.indexOf(kind), r2(p.x), r2(p.y), r2(p.z), c ? 1 : 0, amt); }, broke(s){ ev('X', s.id); }, took(l, e, msg){ ev('l', l.id, e.i, msg); },
  grew(b){ ev('b', berries.indexOf(b), b.kind); }, picked(b, e){ ev('y', berries.indexOf(b), e.i); },
  animal(a){ ev('A', a.id, SPECIES.indexOf(a.sp), r2(a.x), r2(a.z)); },
  food(f){ ev('O', f.id, PRODUCE.indexOf(f.p), r2(f.x), r2(f.z)); }, ate(f, e){ ev('o', f.id, e.i); },
  gift(x, z){ ev('G', r2(x), r2(z)); }, opened(b, e){ ev('g', r2(b.x), r2(b.z), e ? e.i : -1); }, event(id){ ev('E', id); },
  clash(x, y, z, a, b){ ev('c', r2(x), r2(y), r2(z), a, b); }, ring(e, x, y, z){ ev('W', e.i, r2(x), r2(y), r2(z)); }, caughtShot(e){ if (e.ctrl === 'remote') ev('U', e.i); },
  chance(v, k, elem){ if (v.ctrl === 'remote'){ v.ep = (v.ep || 0) + 1; v.nin = null; } ev('R', v.i, v.ep || 0, r2(v.pos.x), r2(v.pos.y), r2(v.pos.z), k && k !== v ? k.i : -1, String(elem || '')); },
});

// ---- a friend's character on the hub: they say where they are, the hub does everything else
function onInput(m){
  const e = ents.find(q => q.ctrl === 'remote' && q.netId === m.from); if (!HUB || !e || !e.alive || !Array.isArray(m.p) || !Array.isArray(m.a) || int(m.ep, 0, 99) !== (e.ep || 0)) return;
  const L = MAP_R + 80, t = S(), old = e.nin, p = [num(m.p[0], -L, L), num(m.p[1], -20, 200), num(m.p[2], -L, L)];
  if (old && old.s > 0){ const dt = Math.min(1, t - old.t), max = 95 * dt + 7, d = Math.hypot(p[0] - old.p[0], p[1] - old.p[1], p[2] - old.p[2]); if (d > max) for (let i = 0; i < 3; i++) p[i] = old.p[i] + (p[i] - old.p[i]) * max / d; }   // no teleporting
  e.nin = { t, s:int(m.s, 0, 2), p, v:[3, 4, 5].map(i => num(m.p[i], -60, 60)), yaw:num(m.p[6], -1e4, 1e4), pitch:num(m.p[7], -1.3, 1.3), g:int(m.g, 0, 15), h:int(m.h, 0, 1023), vine:int(m.v, -1, vines.length - 1), tree:int(m.w, -1, trees.length - 1),
    a:m.a.slice(0, 3).map(v => num(v, -400, 400)), press:(old ? old.press : []).concat((Array.isArray(m.q) ? m.q : []).filter(k => k === 'kzw' || k === 'guard' || PRESS.includes(k)).slice(0, 8)).slice(-16) };
  const kt = int(m.kt, 0, KZ.length - 1); if (kt !== e.kzTier){ e.kzTier = kt; paintKaizen(e); }
}
CONTROLLERS.remote = function(e, dt){
  const r = e.nin; if (!HUB) return base.remote(e, dt); const i = e.in; i.mx = i.mz = 0; i.jump = i.sprint = i.fire = i.wpn = i.harv = i.guard = i.hover = false; if (!r) return;
  if (S() - r.t > 3) r.h = 0;                                         // their tab went quiet
  e.yaw = r.yaw; e.pitch = r.pitch; e.aimPt.set(r.a[0], r.a[1], r.a[2]); if (e.state === 'bus' && r.s > 0) jumpOut(e);
  i.fire = !!(r.h & 1); i.wpn = !!(r.h & 2); i.harv = !!(r.h & 4); i.sprint = !!(r.h & 8); i.guard = !!(r.h & 16); i.hover = !!(r.h & 32); i.aim = !!(r.h & 64); i.med = !!(r.h & 128); PICK.set(e, r.h & 256); i.crit = !!(r.h & 512); for (const k of r.press) if (k === 'kzw'){ if (e.state === 'ground' && e.cd.kz <= 0) kzWave(e); } else i[k] = true; r.press.length = 0;
};
function holdVine(e, i){                                              // the vine somebody else is swinging on
  const v = i >= 0 ? vines[i] : null; if (e.nv && e.nv !== v){ if (e.nv.user === e) e.nv.user = null; restVine(e.nv); } e.nv = v; if (!v) return;
  v.user = e; _vd.copy(vineHand(e)).sub(v.a); const L = _vd.length(); if (L < .1) return; _vq.setFromUnitVectors(_down, _vd.normalize()); v.m.quaternion.copy(_vq); v.m.scale.set(1, L, 1);
}
function pose(e, dt, vine, tree){ holdVine(e, vine); e.vine = e.nv; e.tree = tree >= 0 ? trees[tree] : null; animate(e, dt); e.vine = null; e.tree = null; }
updateEnt = function(e, dt){
  const r = e.nin; if (!(HUB && e.ctrl === 'remote' && r && e.alive && e.state !== 'bus')) return base.updateEnt(e, dt);
  const k = Math.min(1, dt * 20), to = () => { e.pos.x += (r.p[0] - e.pos.x) * k; e.pos.y += (r.p[1] - e.pos.y) * k; e.pos.z += (r.p[2] - e.pos.z) * k; e.vel.set(r.v[0], r.v[1], r.v[2]); };
  if (e.state === 'fall'){ if (r.s === 2){ e.state = 'ground'; e.pos.set(r.p[0], r.p[1], r.p[2]); e.gliding = false; } else { e.model.root.visible = true; to(); e.gliding = !!(r.g & 4); animate(e, dt); return; } }
  base.updateEnt(e, dt); if (!e.alive){ holdVine(e, -1); return; }     // burning, poison, cooldowns, weapon: as for everybody
  to(); e.kb.set(0, 0, 0); e.onGround = !!(r.g & 1); e.swim = !!(r.g & 2); e.glideT = r.g & 8 ? .2 : 0; VITALS.fall(e); pose(e, 0, r.vine, r.tree);
};

const F_ = { ground:1, swim:2, gliding:4, glide:8, atk:16, swing:32, draw:64, kz:128, dash:256, burn:512, heal:1024, poison:2048, stun:4096 };
const flags = e => (e.onGround ? 1 : 0) | (e.swim ? 2 : 0) | (e.gliding ? 4 : 0) | (e.glideT > 0 ? 8 : 0) | (e.atkAnim > 0 ? 16 : 0) | (e.swingT > 0 ? 32 : 0) | (e.drawT > 0 ? 64 : 0) | (e.kz && e.kz.t > 0 ? 128 : 0) | (e.dashT > 0 ? 256 : 0) | (e.burnT > 0 ? 512 : 0) | (e.healT > 0 ? 1024 : 0) | (e.poisonT > 0 ? 2048 : 0) | (e.stunT > 0 ? 4096 : 0) | BEND.flags(e) << 13;
const vineOf = e => { const v = e.vine || e.nv; return v ? vines.indexOf(v) : -1; }, treeOf = e => e.tree ? trees.indexOf(e.tree) : e.ctrl === 'remote' && e.nin ? e.nin.tree : -1;
function snapshot(){
  O.tickN++; const mine = {}; for (const e of ents) if (e.ctrl === 'remote') mine[e.netId] = [r2(e.wood), r2(e.ult), e.kills, Math.round(e.dmgDealt), e.ore.stone, e.ore.iron, e.ore.gold, e.ore.diamond, e.wpn ? WPNS.indexOf(e.wpn.id) : -1, e.wpn ? e.wpn.ammo : 0,
    r2(Math.max(0, e.cd.q)), r2(e.burnT), r2(e.slowT), r2(e.stunT), r2(e.poisonT || 0), r2(e.healT), r2(e.scanT || 0), r2(e.hasteT || 0)];
  const m = { type:'s', t:r3(game.time), b:r2(bus.t), st:r2(storm.t), e:ents.map(e => e.state === 'bus' ? 0 : [r2(e.pos.x), r2(e.pos.y), r2(e.pos.z), r2(e.yaw % 6.2832), r2(e.pitch), e.state === 'fall' ? 1 : 2, flags(e), Math.ceil(e.hp), Math.round(e.shield), vineOf(e), treeOf(e), e.wpn ? WPNS.indexOf(e.wpn.id) : -1]), p:mine, x:O.out };
  if (O.tickN % 3 === 0) m.w = WILD.animals.map(a => [a.id, r2(a.x), r2(a.z), r2(a.yaw)]);
  O.out = []; O.tx.send(m);
}

// ================================================================ a guest: show what the hub says, move my own character
const at = i => ents[int(i, 0, ents.length - 1)], byId = (list, id) => list.findIndex(q => q.id === id);
const EVT = {
  P(i, x, y, z, dx, dy, dz, speed, size, grav, splash, elem, meteor, life, st, back){
    if (!EL[elem] && !PROJ_PROTO[elem] && elem !== 'shuriken') return; const e = at(i), o = new V3(num(x, -400, 400), num(y, -20, 300), num(z, -400, 400));
    replay(() => spawnProj(e, o, new V3(num(dx, -1, 1), num(dy, -1, 1), num(dz, -1, 1)), { speed:num(speed, 0, 150), dmg:0, size:num(size, .1, 2), grav:num(grav, 0, 40), splash:num(splash, 0, 9), sdmg:0 }, elem, Object.assign({ life:num(life, .1, 5), meteor:!!meteor }, st >= 0 ? { st:int(st, 0, 4) } : {})));
    if (st >= 0 && !back && e !== player && e.alive) BEND.show(e, int(st, 0, 4));
    if (!meteor) sfx.play(EL[elem] ? elem : 'whoosh', o, EL[elem] ? 1 : .5);
  },
  L(id, type, x, z, amt){ if (!LOOT[type]) return; replay(() => spawnLoot(type, num(x, -400, 400), num(z, -400, 400), int(amt, 0, 500))); loot[loot.length - 1].id = id; },
  l(id, i, msg){
    const k = byId(loot, id); if (k < 0) return; const l = loot[k], me = at(i) === player; glow.burst(l.x, l.y, l.z, 14, 3, new THREE.Color(LOOT[l.type].beam), .4, .5); scene.remove(l.g); loot.splice(k, 1); if (!me) return;
    toast(String(msg || '').slice(0, 60)); sfx.play('pick', null, .7);
    if (l.type.startsWith('w_')){ const w = l.type.slice(2); if (!player.wpn || player.wpn.id !== w) bigMsg(WPN[w].ic + ' ' + WPN[w].name, w === 'bow' ? 'Right-click to aim · hold click to draw, let go to shoot' : 'Right-click to aim · click to use'); }
    const T = TECH.find(t => t[0] === l.type); if (T && !(player.techSeen && player.techSeen[T[0]])){ (player.techSeen = player.techSeen || {})[T[0]] = true; bigMsg(T[2] + ' UNLOCKED', 'Press ' + T[3] + ' · uses 1 ' + T[0]); }
  },
  B(id, ramp, x, y, z, a, h, d, stone, roof){
    const mat = stone ? MAT.bstone : MAT.bwood, opt = { build:true, hp:150, stone:!!stone }; x = num(x, -400, 400); y = num(y, -20, 200); z = num(z, -400, 400); let s;
    replay(() => { s = ramp ? addRamp(x, z, y, int(a, 0, 3), 4, 4, 4, mat, opt) : addBlock(x, y, z, num(a, .1, 8), num(h, .1, 30), num(d, .1, 8), mat, opt); }); s.id = id;
    if (roof){ const p = new THREE.Mesh(roofGeo, mat); p.scale.set(.72, 1.5 / .3, .72); p.position.y = (.15 + .75) / .3; p.rotation.y = Math.PI / 4; p.castShadow = true; s.mesh.add(p); } sfx.play('build', new V3(x, y, z), .6);
  },
  X(id){ const k = byId(solids, id); if (k < 0) return; const s = solids[k], c = new V3((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2, (s.z0 + s.z1) / 2); dust.burst(c.x, c.y, c.z, 22, 5, s.stone ? C.stone : C.wood, .6, .8, 10, 2); scene.remove(s.mesh); solids.splice(k, 1); sfx.play('break', c, .6); },
  C(i, k, amt, pick){ const e = at(i), o = trees[k]; if (!o || !e.alive) return; if (pick) PICK.chips(e, o, pick === 2); else chopFx(e, o); if (e === player) toast('+' + int(amt === undefined ? 15 : amt, 0, 99) + ' wood'); },
  v(i, s){ const e = at(i); if (e === player || !e.alive || !e.pk) return; e.pk.s = s > 0 ? -1 : 1; PICK.start(e); },
  V(i, k, x, y, z, c, amt){ const e = at(i); if (!e.alive) return; PICK.fx(e, KIND[int(k, 0, KIND.length - 1)], new V3(num(x, -400, 400), num(y, -20, 300), num(z, -400, 400)), !!c); if (e === player && amt > 0) toast('+' + int(amt, 0, 99) + ' wood'); },
  T(k){ const o = trees[k]; if (o && o.alive) base.fellTree(o); },
  b(k, kindOf){ const b = berries[k]; if (b && BERRY[kindOf]) setBerries(b, kindOf); },
  y(k, i){ const b = berries[k], e = at(i); if (!b || !b.ready) return; if (e === player){ const p = player, was = [p.hp, p.ult, p.cd.harv]; p.cd.harv = 0; const only = berries; berries = [b]; const q = p.pos.clone(); p.pos.set(b.x, b.y, b.z); replay(() => pickBerries(p)); p.pos.copy(q); berries = only; p.hp = was[0]; p.ult = was[1]; }
    else { b.ready = false; b.fruit.visible = false; if (b.kind === 'snake') snakeLunge(b, e); } b.regrow = 1e9; },
  k(i, x, y, z){ const e = at(i); if (e === player && e.alive) replay(() => knock(e, num(x, -60, 60), num(y, -60, 60), num(z, -60, 60))); },
  Q(i, yaw, air){ const e = at(i); if (!e.alive) return; if (e !== player) e.yaw = num(yaw, -1e4, 1e4); e.cd.q = 0; e.stunT = 0; replay(() => { const b = addBlock; addBlock = () => 0; BEND.force = !!air; try { base.useQ(e); } finally { addBlock = b; BEND.force = null; } }); },
  c(x, y, z, a, b){ BEND.clashAt(num(x, -400, 400), num(y, -20, 300), num(z, -400, 400), EL[a] ? a : '', EL[b] ? b : ''); },
  W(i, x, y, z){ const e = at(i); if (e !== player) BEND.ringFx(e.elem, num(x, -400, 400), num(y, -20, 300), num(z, -400, 400)); }, U(i){ if (at(i) === player) BEND.told(); },
  F(i, yaw, x, y, z){ const e = at(i); if (!e.alive) return; if (e !== player) e.yaw = num(yaw, -1e4, 1e4); const c = cameraAim; cameraAim = () => new V3(num(x, -400, 400), num(y, -20, 300), num(z, -400, 400)); e.aimPt.copy(cameraAim()); e.ult = 100; e.stunT = 0; try { base.useF(e); } finally { cameraAim = c; } },
  M(i){ const e = at(i); if (!e.alive || !e.wpn || WPN[e.wpn.id].kind !== 'melee') return; e.cd.wpn = 0; replay(() => useWeapon(e)); },
  t(i, n, x, y, z){ const e = at(i); n = int(n, 0, 3); if (!e.alive || n === 0) return; const c = cameraAim, o = TECH[n][0]; cameraAim = () => new V3(num(x, -400, 400), num(y, -20, 300), num(z, -400, 400)); e.aimPt.copy(cameraAim()); e.cd.tool = 0; e.stunT = 0; e.ore[o]++; const st = e.state; e.state = 'ground'; try { base.useTool(e, n); } finally { cameraAim = c; e.state = st; } },
  K(i, code, st, yaw){ const e = at(i); if (!e.alive || !e.kz) return; if (e !== player) e.yaw = num(yaw, -1e4, 1e4); const s = kzState(e); s.step = int(st, 0, KZ_CHAIN.length - 1); s.win = .7; e.cd.kz = 0; e.stunT = 0; e.state = 'ground';
    replay(() => { const c = cameraAim; cameraAim = () => e.aimPt; try { ({ s:kaizenStrike, d:kzDash, p:kzPlunge, w:kzWave }[code] || (() => 0))(e); } finally { cameraAim = c; } }); },
  S(a){ setStorm(a); }, E(id){ if (['moon', 'power', 'gifts'].includes(id)) BRFUN.startEvent(id); },
  G(x, z){ BRFUN.gift(num(x, -400, 400), num(z, -400, 400)); toast('A SKY GIFT is falling. Follow the gold beam'); }, g(x, z, i){ const k = BRFUN.gifts.findIndex(b => Math.hypot(b.x - x, b.z - z) < .1); if (k >= 0) BRFUN.openGift(BRFUN.gifts.splice(k, 1)[0], i < 0 ? null : at(i)); },
  A(id, k, x, z){ const sp = SPECIES[k]; if (!sp) return; const m = makeAnimal(sp); scene.add(m.g); addAnimal(sp, m, { x:num(x, -400, 400), z:num(z, -400, 400) }); const a = WILD.animals[WILD.animals.length - 1]; a.id = id; a.to = [a.x, a.z, 0]; },
  O(id, k, x, z){ const p = PRODUCE[k]; if (!p) return; const g = makeProduce(p); x = num(x, -400, 400); z = num(z, -400, 400); g.position.set(x, terrainH(x, z), z); scene.add(g); WILD.food.push({ id, p, g, x, z, ph:0 }); },
  o(id, i){ const k = byId(WILD.food, id); if (k < 0) return; const f = WILD.food[k]; scene.remove(f.g); WILD.food.splice(k, 1); if (at(i) === player) wildAte(f); },
  d(si, ti, amt, em, sh, dot, elem){ if (at(si) !== player) return; const t = at(ti); em = int(em, -1, 1); dmgNum(t, num(amt, 0, 999), em > 0, !!sh, !!dot, em < 0, EL[elem] ? elem : player.elem); if (dot) return; hitMarker(em > 0, em < 0); if (em && EL[elem]) elementHit(t, elem, em); },
  h(i, em, elem, a, si){ if (at(i) !== player) return; KAIZEN.gain(num(a, 0, 200), 'hurt'); hurtFlash(EL[elem] ? int(em, -1, 1) : 0, elem); if (si >= 0) player.lastHit = at(si); },
  D(i, k, elem, place){ const v = at(i); if (!v.alive) return; holdVine(v, -1); v.nv = null; if (v === player && v.vine) releaseVine(v, false); const by = k < 0 ? null : at(k); if (by) v.lastHit = by; replay(() => base.kill(v, by, String(elem))); v.place = int(place, 1, N_PLAYERS); },
  R(i, ep, x, y, z, k, elem){ const v = at(i), by = k < 0 ? null : at(k); if (by) addFeed(by, v, elem); if (v !== player) return; if (v.vine) releaseVine(v, false); v.tree = null; v.grap = null; v.state = 'fall'; v.onGround = false; v.gliding = false; v.pos.set(num(x, -400, 400), num(y, -20, 300), num(z, -400, 400)); v.vel.set(0, -4, 0); O.ep = int(ep, 0, 99); BRFUN.chanceMsg(by); },
};
function setStorm(a){ if (!Array.isArray(a)) return; if (['wait', 'shrink', 'done'].includes(a[0])) storm.state = a[0]; SK_.forEach((k, i) => { storm[k] = num(a[i + 1], -1e3, 1e3); }); storm.phase = int(storm.phase, 0, PHASES.length - 1); }

function onSnap(m){
  if (!GUEST || !Array.isArray(m.e)) return; const t = num(m.t, 0, 1e5), d = t - game.time; game.time = Math.abs(d) > 1 ? t : game.time + d * .1; O.lastSnap = S();
  if (Math.abs(bus.t - m.b) > .4) bus.t = num(m.b, 0, 1e4); if (Math.abs(storm.t - m.st) > .5) storm.t = num(m.st, 0, 1e4);
  for (const x of Array.isArray(m.x) ? m.x : []) if (Array.isArray(x) && Object.prototype.hasOwnProperty.call(EVT, x[0])) try { EVT[x[0]](...x.slice(1)); } catch (e) { O.err = x[0] + ': ' + e.message; console.warn('online event', x[0], e); }
  if (!GUEST || !player) return;                                      // that was the end of the match
  m.e.slice(0, ents.length).forEach((r, i) => { const e = ents[i]; if (!Array.isArray(r)){ return; }
    r = r.map(v => num(v, -1e4, 1e9)); if (e.alive){ e.hp = r[7]; e.shield = r[8]; } if (e === player) return; e.q.push([t, ...r]); if (e.q.length > 8) e.q.shift(); });
  const p = m.p && m.p[O.id], e = player; if (Array.isArray(p) && e.alive){ const v = p.map(x => num(x, -1, 1e6)); e.wood = v[0]; e.ult = v[1]; e.kills = v[2]; e.dmgDealt = v[3]; TECH.forEach((T, k) => { e.ore[T[0]] = v[4 + k]; });
    const w = WPNS[v[8]]; if (!w) e.wpn = null; else if (!e.wpn || e.wpn.id !== w) e.wpn = { id:w, ammo:v[9] }; else e.wpn.ammo = v[9]; e.cd.q = v[10]; e.burnT = v[11]; e.slowT = v[12]; e.stunT = v[13]; e.poisonT = v[14]; e.healT = v[15]; e.scanT = v[16]; e.hasteT = v[17]; }
  for (const w of Array.isArray(m.w) ? m.w : []){ const k = byId(WILD.animals, w[0]); if (k >= 0) WILD.animals[k].to = [num(w[1], -400, 400), num(w[2], -400, 400), num(w[3], -1e4, 1e4)]; }
}
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
function showOther(e, dt){
  if (!e.alive){ animate(e, dt); return; } const q = e.q, t = game.time - DELAY; if (!q.length){ e.pos.copy(bus.pos); e.model.root.visible = false; return; }
  let a = q[0], b = q[q.length - 1]; for (let i = 1; i < q.length; i++) if (q[i][0] >= t){ a = q[i - 1]; b = q[i]; break; } else a = q[i];
  const gap = b[0] - a[0], k = gap > 0 ? clamp((t - a[0]) / gap, 0, 1) : 1, far = Math.hypot(b[1] - a[1], b[2] - a[2], b[3] - a[3]) > 12;
  e.pos.set(lerp(a[1], b[1], far ? 1 : k), lerp(a[2], b[2], far ? 1 : k), lerp(a[3], b[3], far ? 1 : k)); if (gap > 0 && !far) e.vel.set((b[1] - a[1]) / gap, (b[2] - a[2]) / gap, (b[3] - a[3]) / gap); else if (gap <= 0) e.vel.multiplyScalar(Math.max(0, 1 - dt * 8));
  e.yaw = turn(a[4], b[4], k); e.pitch = b[5]; e.state = b[6] === 1 ? 'fall' : 'ground'; const f = b[7];
  e.onGround = !!(f & F_.ground); e.swim = !!(f & F_.swim); e.gliding = !!(f & F_.gliding); e.glideT = f & F_.glide ? .2 : 0; e.stunT = f & F_.stun ? .1 : 0; e.dashT = f & F_.dash ? .1 : 0; e.burnT = e.slowT = e.healT = e.poisonT = 0;
  if (f & F_.atk) e.atkAnim = Math.max(e.atkAnim, .1); if (f & F_.swing) e.swingT = Math.max(e.swingT, .1); e.drawT = f & F_.draw ? .6 : 0; if (e.kz){ if (f & F_.kz) e.kz.t = Math.max(e.kz.t, .1); else e.kz.t = Math.max(0, e.kz.t - dt); }
  e.chopT = Math.max(0, (e.chopT || 0) - dt); e.atkAnim = Math.max(0, e.atkAnim - dt); e.swingT = Math.max(0, e.swingT - dt); const w = WPNS[b[12]]; if (!w) e.wpn = null; else if (!e.wpn || e.wpn.id !== w) e.wpn = { id:w, ammo:1 };
  if (e.scanT > 0) e.scanT -= dt; if (e.grap && ((e.grap.t += dt) > 1.4 || e.grap.pt.distanceTo(e.pos) < 2.6)) e.grap = null;
  const P = e.pos; if (f & F_.burn && Math.random() < dt * 25 || f & F_.dash) emitFlame(P.x + rand(-.3, .3), P.y + rand(.3, 1.7), P.z + rand(-.3, .3));
  if (f & F_.heal && Math.random() < dt * 30) glow.emit(P.x + rand(-.6, .6), P.y + rand(0, .5), P.z + rand(-.6, .6), 0, rand(2, 4), 0, C.heal, .4, .7);
  if (f & F_.poison && Math.random() < dt * 18) glow.emit(P.x + rand(-.3, .3), P.y + rand(.8, 1.8), P.z + rand(-.3, .3), 0, 1, 0, POISON_COL, .25, .5);
  BEND.other(e, dt, f >> 13); e.model.root.visible = true; pose(e, dt, b[10], b[11]);
}
function guestStep(dt){
  game.time += dt; if (game.state !== 'play' || !player){ glow.update(dt); dust.update(dt); return; } const e = player, i = e.in;
  updateBus(dt); updateStorm(dt);
  if (e.alive){
    if (O.auto) O.auto(e, dt); else playerInput(); if (e.state === 'bus' && i.jump){ i.jump = false; jumpOut(e); }
    if (e.state === 'ground'){ for (const k of PRESS) if (i[k]) O.press.push(k); if (i.guard && !O.held) O.press.push('guard'); O.held = i.guard; BEND.act(e); if (i.fire){ if (e.pick) PICK.swing(e); else BEND.swing(e); } }
    for (const k of PRESS) i[k] = false;
    if (e.state !== 'bus'){ base.updateEnt(e, dt); if (e.kz && e.kz.t > 0 && e.state !== 'ground') e.kz.t -= dt; } else { e.pos.copy(bus.pos); e.model.root.visible = false; }
  } else animate(e, dt);
  for (const o of ents) if (o !== e) showOther(o, dt);
  updateProjs(dt); updateKaizen(dt); updateZones(dt); for (let k = effects.length - 1; k >= 0; k--) if (!effects[k].update(dt)) effects.splice(k, 1);
  for (const l of loot){ l.t += dt; l.g.children[0].position.y = Math.sin(l.t * 2.5) * .15; l.g.rotation.y += dt * 1.5; }
  updateBerries(dt); ARC.tick(dt); BRFUN.tick(dt);
  for (const a of WILD.animals){ if (!a.to) continue; const dx = a.to[0] - a.x, dz = a.to[1] - a.z, k = Math.min(1, dt * 4); a.spd = lerp(a.spd, Math.min(12, Math.hypot(dx, dz) * 4), Math.min(1, dt * 6)); a.x += dx * k; a.z += dz * k; a.yaw = turn(a.yaw, a.to[2], k); wildPose(a, dt); }
  for (const f of WILD.food) f.g.rotation.y += dt * 1.5; glow.update(dt); dust.update(dt);
  O.sendT -= dt; if (O.sendT > 0) return; O.sendT = SEND; if (!e.alive) return; const aim = e.state === 'ground' ? (O.auto ? e.aimPt : cameraAim()) : e.pos;
  O.tx.send({ type:'i', from:O.id, ep:O.ep, s:e.state === 'bus' ? 0 : e.state === 'fall' ? 1 : 2, p:[r2(e.pos.x), r2(e.pos.y), r2(e.pos.z), r2(e.vel.x), r2(e.vel.y), r2(e.vel.z), r3(e.yaw), r3(e.pitch)], g:(e.onGround ? 1 : 0) | (e.swim ? 2 : 0) | (e.gliding ? 4 : 0) | (e.glideT > 0 ? 8 : 0),
    h:(i.fire ? 1 : 0) | (i.wpn ? 2 : 0) | (i.harv ? 4 : 0) | (i.sprint ? 8 : 0) | (i.guard ? 16 : 0) | (i.hover ? 32 : 0) | (i.aim ? 64 : 0) | (i.med ? 128 : 0) | (e.pick ? 256 : 0) | (i.crit ? 512 : 0), v:e.vine ? vines.indexOf(e.vine) : -1, w:e.tree ? trees.indexOf(e.tree) : -1, q:O.press.splice(0, 8), a:[r2(aim.x), r2(aim.y), r2(aim.z)], kt:KAIZEN.tier() });
}
jumpOut = function(e){ if (GUEST && e !== player) return; base.jumpOut(e); };
step = function(dt){ if (GUEST) return guestStep(dt); base.step(dt); if (HUB && O.tx){ O.sendT -= dt; if (O.sendT <= 0){ O.sendT = TICK; snapshot(); } } };
newMatch = function(){ base.newMatch(); ents.forEach((e, i) => { e.i = i; e.q = []; e.ep = 0; e.nin = null; }); };
setInterval(() => { if (HUB && document.hidden) for (let i = 0; i < 25; i++) step(.04); }, 1000);   // a hidden tab stops drawing; the match must go on for the others

// ================================================================ starting, ending and the room
function world(seed){                                                 // the same vines, berry bushes and mushrooms as the player who opened the room
  if (seed === WORLD) return; WORLD = seed; resetTrees(); for (const b of berries) scene.remove(b.g); berries = []; for (const v of vines) scene.remove(v.m); vines = [];
  seeded(seed, buildBerries); seeded(seed + 1, buildVines); BRFUN.buildPads(seed + 2); floraDirty = true;
}
function seat(e, p){                                                  // a friend takes a bot's place on the plane
  scene.remove(e.model.root); e.ctrl = 'remote'; e.isBot = false; e.netId = p.id; e.name = p.name; e.elem = p.elem; e.model = makeCharacter(p.elem, e.skin); scene.add(e.model.root); e.model.root.visible = false; e.kzTier = p.kt || 0; giveKaizen(e);
}
function hubStart(){
  if (O.role !== 'hub' || O.live || O.peers.size < 1) return; O.live = true; startMatch(); player.name = O.name; let k = 1; for (const p of O.peers.values()) if (k < MAX) seat(ents[k++], p);
  O.tx.send({ type:'start', seed:WORLD, bus:[bus.from.x, bus.from.y, bus.from.z, bus.to.x, bus.to.y, bus.to.z, bus.dur], storm:stormNow(), ents:ents.map(e => [e.name, e.elem, e.skin, e === player ? KAIZEN.tier() : e.kzTier || 0, e === player ? O.id : e.netId || '']),
    ber:berries.map(b => b.kind), loot:loot.map(l => ['L', l.id, l.type, r2(l.x), r2(l.z), l.amt]), wild:WILD.animals.map(a => ['A', a.id, SPECIES.indexOf(a.sp), r2(a.x), r2(a.z)]).concat(WILD.food.map(f => ['O', f.id, PRODUCE.indexOf(f.p), r2(f.x), r2(f.z)])) });
  O.out = []; O.sendT = 0; HUB = true;
}
function guestStart(m){
  if (O.role !== 'guest' || !Array.isArray(m.ents) || !Array.isArray(m.bus)) return; O.live = true; UA.event('start'); ARC.bgmPlay(); ARENA.stopCountdown();
  if (preview){ scene.remove(preview.root); preview = null; } $('menu').classList.add('hide'); $('end').classList.add('hide'); $('hud').classList.remove('hide'); if (TOUCH) $('touch').classList.remove('hide');
  GUEST = false; clearMatch(); world(int(m.seed, 0, 2e9)); game.state = 'play'; game.finalTwo = game.over = false; game.time = 0; ARC.stop(); GUEST = true; BRFUN.chance = false; O.ep = 0; O.press.length = 0; O.lastSnap = S();
  m.ents.slice(0, N_PLAYERS).forEach((r, i) => { const mine = r[4] === O.id, e = makeEnt(tag(r[0]), elemOf(r[1]), !mine, int(r[2], 0, 0xffffff)); e.i = i; e.q = []; e.kzTier = int(r[3], 0, KZ.length - 1); e.ctrl = mine ? 'local' : 'remote'; ents.push(e); if (mine) player = e; });
  if (!player){ GUEST = false; O.live = false; return showMenu(); } for (const e of ents){ giveKaizen(e); e.state = 'bus'; }
  const b = m.bus.map(v => num(v, -400, 400)); bus.from.set(b[0], b[1], b[2]); bus.to.set(b[3], b[4], b[5]); bus.dir.copy(bus.to).sub(bus.from).normalize(); bus.dur = Math.max(5, b[6]); bus.t = 0; bus.active = true; bus.pos.copy(bus.from); bus.mesh.visible = true; setStorm(m.storm);
  (Array.isArray(m.ber) ? m.ber : []).forEach((k, i) => { if (berries[i] && BERRY[k]) setBerries(berries[i], k); }); for (const x of [].concat(m.loot || [], m.wild || [])) if (Array.isArray(x) && ['L', 'A', 'O'].includes(x[0])) EVT[x[0]](...x.slice(1));
  player.yaw = Math.atan2(bus.dir.x, bus.dir.z); player.pitch = -.35; setupAbilityHud(); updateLockUI(); audio(); $('toast').style.opacity = 0;
}
function matchOff(){ HUB = GUEST = false; O.live = false; O.out = []; for (const v of vines) if (v.user && v.user.nv === v){ v.user.nv = null; v.user = null; restVine(v); } }
function toRoom(){ if (O.role === 'hub' && O.live) O.tx.send({ type:'lobby' }); matchOff(); showMenu(); draw(); }

showEnd = function(win, k){
  base.showEnd(win, k); if (!O.role) return; ARENA.stopCountdown(); $('change').textContent = 'LEAVE THE ROOM'; endButton();
};
const othersIn = () => HUB && !game.over && ents.some(e => e.ctrl === 'remote' && e.alive);
function endButton(){ $('again').textContent = O.role ? (othersIn() ? 'WATCH' : 'BACK TO THE ROOM') : 'DROP AGAIN'; if (!O.role) $('change').textContent = 'CHANGE ELEMENT'; }
setInterval(() => { if (O.role && !$('end').classList.contains('hide')) endButton(); else if (HUB && player && !player.alive && !othersIn() && O.watching){ O.watching = false; $('end').classList.remove('hide'); updateLockUI(); } }, 500);
$('again').onclick = () => { if (!O.role) return startMatch(); if (othersIn()){ O.watching = true; $('end').classList.add('hide'); updateLockUI(); } else toRoom(); };
$('change').onclick = () => { if (O.role) leave(); showMenu(); };
showMenu = function(){ base.showMenu(); endButton(); draw(); };

// ---- the room on the menu
const box = document.createElement('div'); box.id = 'friends';
box.innerHTML = `<style>#menu{justify-content:safe center}#friends{margin:12px auto 0;max-width:720px;padding:10px 16px;border-radius:16px;background:rgba(0,0,0,.42);border:1px solid rgba(255,255,255,.18);font:600 14px system-ui,sans-serif;text-align:center}
#friends h3{margin:0 0 8px;font:800 13px system-ui,sans-serif;letter-spacing:4px}#friends .r{display:flex;gap:8px;justify-content:center;align-items:center;margin:6px 0;flex-wrap:wrap}
#friends input{width:132px;padding:9px 10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.45);color:#fff;font:700 15px system-ui,sans-serif;text-align:center}#friends #fCode{text-transform:uppercase;letter-spacing:4px}
#friends button{min-width:132px;padding:10px 14px;border:0;border-radius:10px;background:var(--gold);color:#3a2600;font:800 14px system-ui,sans-serif;letter-spacing:1px;cursor:pointer}#friends button.g{background:rgba(255,255,255,.16);color:#fff}#friends button:disabled{opacity:.45}
#friends .code{font:900 34px system-ui,sans-serif;letter-spacing:10px;color:var(--gold);margin-left:10px}#friends small{display:block;opacity:.72;font-weight:500;margin-top:6px;line-height:1.45}#fErr{color:#ffb3a0}#fOut{display:flex;gap:0 26px;justify-content:center;flex-wrap:wrap}</style>
<h3>PLAY WITH FRIENDS</h3>
<div id="fOut"><div class="r"><input id="fName" maxlength="14" aria-label="Your name" placeholder="YOUR NAME"><button id="fNew">OPEN A ROOM</button></div><div class="r"><input id="fCode" maxlength="4" aria-label="Room code" placeholder="CODE"><button id="fJoin" class="g">JOIN</button></div></div>
<div id="fIn" style="display:none"><div class="code" id="fShow"></div><div class="r"><button id="fCopy" class="g">COPY THE CODE</button></div><div id="fWho"></div><div class="r"><button id="fGo">START THE MATCH</button><button id="fBye" class="g">LEAVE THE ROOM</button></div></div>
<div id="fErr"></div><small>Up to ${MAX} friends, bots take the other places. Only your name and your moves are shared, with the players in your room, while you play. No chat. A room connects you directly, so open it to people you know.</small>`;
$('play').after(box); $('fName').value = O.name; $('fName').onchange = () => { O.name = tag($('fName').value); $('fName').value = O.name; store('jg_br_name', O.name); };
if (!window.Rooms && typeof Rooms === 'undefined' || !Rooms.ready() || SIM) box.style.display = 'none';
const err = t => { $('fErr').textContent = t || ''; };
function draw(){
  const on = !!O.role; $('fOut').style.display = on ? 'none' : ''; $('fIn').style.display = on ? '' : 'none'; $('play').style.display = on ? 'none' : ''; if (!on) return; const hide = !!(window.STREAM && STREAM.streamer); $('fShow').textContent = hide ? '••••' : O.code; $('fCopy').style.display = hide ? '' : 'none';
  const who = $('fWho'); who.textContent = ''; const all = [{ id:O.id, name:O.name, elem:game.elem }, ...O.peers.values()].sort((a, b) => (b.id === O.hub) - (a.id === O.hub)); for (const [i, p] of all.entries()){ const d = document.createElement('div'); d.textContent = (p.id === O.hub ? '★ ' : '') + EL[p.elem].icon + ' ' + (hide ? 'Player ' + (i + 1) : p.name) + (p.id === O.id ? ' (you)' : ''); who.appendChild(d); }
  const go = $('fGo'); go.style.display = O.role === 'hub' ? '' : 'none'; go.disabled = O.peers.size < 1; if (O.role === 'guest' && O.live) err('A match is still running. You join the next one.'); else if (/still running/.test($('fErr').textContent)) err('');
}
const hello = () => { if (O.tx) O.tx.send({ type:'hello', from:O.id, name:O.name, elem:game.elem, kt:KAIZEN.tier() }); };
setInterval(() => { if (!O.role) return; hello(); const t = S(); let gone = false; for (const [id, p] of O.peers) if (t - p.seen > 8 && !(O.role === 'hub' && O.live)){ O.peers.delete(id); gone = true; } if (gone) draw(); }, 1000);
function recv(m){
  if (!m || typeof m !== 'object') return; const id = nid(m.from);
  if (m.type === 'hello'){ if (!id || id === O.id) return; const was = O.peers.get(id), p = { id, name:tag(m.name), elem:elemOf(m.elem), kt:int(m.kt, 0, KZ.length - 1), seen:S() }; if (!was && O.peers.size >= MAX) return; O.peers.set(id, p); if (!was || was.elem !== p.elem || was.name !== p.name) draw(); if (!was) hello(); }
  else if (m.type === 'bye'){ O.peers.delete(id); draw(); }
  else if (O.role !== 'guest') return;
  else if (m.type === 'fly'){ if (O.role === 'guest' && !O.live && game.state === 'menu' && window.EARTH && EARTH.ready && !EARTH.busy) EARTH.fly({ quiet:muted, hold:() => O.role === 'guest' && !O.live }); }
  else if (m.type === 'start') guestStart(m); else if (m.type === 's') onSnap(m); else if (m.type === 'lobby'){ matchOff(); if (game.state !== 'menu') showMenu(); draw(); }
}
function gone(id){ O.peers.delete(id); if (HUB){ const e = ents.find(q => q.netId === id && q.ctrl === 'remote'); if (e){ e.nin = null; holdVine(e, -1); e.tree = null; const y = e.name; Net.leave(id); e.netId = null; if (e.alive) toast(y + ' left. A bot plays on'); } } draw(); }
function lost(){ if (O.role !== 'guest') return; leave(); if (game.state !== 'menu') showMenu(); err('The player who opened the room left.'); }
function leave(){ const tx = O.tx; O.tx = null; O.role = O.hub = O.code = ''; O.peers.clear(); matchOff(); if (tx) tx.close(); draw(); }
async function enter(opening){
  if (O.busy || O.role) return; const code = opening ? Array.from({ length:4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random() * 24 | 0]).join('') : $('fCode').value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  if (code.length < 4) return err('Type the 4 letters your friend gave you.'); O.name = tag($('fName').value); $('fName').value = O.name; store('jg_br_name', O.name); O.busy = true; err('Connecting…'); $('fNew').disabled = $('fJoin').disabled = true;
  const o = { id:'jgames-br-' + code.toLowerCase(), me:O.id, max:MAX, recv, lost, gone, accept:() => !O.live, guard:m => { if (m.type === 'i') onInput(m); return m.type === 'hello'; } };
  try { const tx = opening ? await Rooms.host(o) : await Rooms.join(o); O.tx = tx; O.role = tx.host ? 'hub' : 'guest'; O.hub = tx.hub; O.code = code; err(''); hello(); }
  catch (e){ err(e.type === 'peer-unavailable' || e.type === 'timeout' ? 'No room with that code. Check it with your friend.' : e.message); }
  O.busy = false; $('fNew').disabled = $('fJoin').disabled = false; draw();
}
$('fNew').onclick = () => enter(true); $('fJoin').onclick = () => enter(false); $('fGo').onclick = () => { if (O.role !== 'hub' || O.live || O.peers.size < 1) return; if (window.EARTH && EARTH.ready && !EARTH.busy){ O.tx.send({ type:'fly' }); renderer.domElement.requestPointerLock(); EARTH.fly({ quiet:muted, white:hubStart }); } else hubStart(); };   // everybody in the room flies down together $('fBye').onclick = () => { leave(); err(''); };
for (const id of ['fName', 'fCode']) $(id).addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && id === 'fCode') enter(false); });
addEventListener('beforeunload', () => { if (O.tx) O.tx.close(); });
$('fCopy').onclick = async () => { let ok = true; try { await navigator.clipboard.writeText(O.code); } catch (e) { ok = false; } $('fCopy').textContent = ok ? 'COPIED' : 'COULD NOT COPY'; setTimeout(() => { $('fCopy').textContent = 'COPY THE CODE'; }, 1500); };
Object.assign(O, { draw, enter, leave, hubStart, snapshot, world, isHub:() => HUB, isGuest:() => GUEST });
draw();
})();

// JUNGLE GAMES - BATTLE ROYALE: YOU WON (the designer 2026-12-30: "the victory banner should stay until you press any key, then the game should
// be gameover and everything stops, the banner still shows the map, but the player is ... the sole winner in a cool looking pose facing the
// camera with confidence"). Our own moves. The last hit plays out, then the match stands still for good: nobody else is left on the
// screen, you whirl in, land, throw your element to the sky and look into the camera, the island behind you. VICTORY waits for a key.
// Then the results come, and nothing starts by itself any more.   Test: node tests/winner.mjs, look at it: #winshot-t=3
'use strict';
(function(){
const PI = Math.PI, TAU = PI * 2, cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k, ss = t => (t = cl(t), t * t * (3 - 2 * t)), out = t => 1 - Math.pow(1 - cl(t), 3), back = t => { t = cl(t) - 1; return 1 + t * t * (2.2 * t + 1.2); };
const LAST = .95, READY = 1.5, W = window.WINNER = { on:false, over:false, wait:0, t:0, face:0, at:new V3(), done:null };

// ---- the poses, in motion.js's own numbers: legs [forward, outwards, turned, knee, foot], arms [forward, outwards, turned in, elbow]
const P = (body, torso, head, LR, LL, AR, AL) => { const o = Motion.pose(); o.set([...body, ...torso, ...head, ...LR, ...LL, ...AR, ...AL]); return o; };
const POSE = {
  coil:P([.10, 0, 0], [.42, -.75, 0], [-.30, .35], [-.95, .20, .1, 1.55, -.60], [-.55, .22, -.1, 1.35, -.75], [.55, .35, .6, -1.9], [-.75, .55, .7, -1.8]),
  whirl:P([.02, 0, .10], [.05, .55, 0], [-.05, -.2], [-1.25, .10, 0, 1.75, .30], [.25, .08, 0, .55, .6], [-1.35, 1.15, 0, -.35], [-1.15, 1.35, 0, -.30]),
  land:P([.20, 0, 0], [.55, -.30, 0], [-.55, .15], [-1.50, .42, .35, 2.05, -.75], [-.30, .62, -.45, 1.55, -1.05], [-.62, .16, .1, -.35], [1.05, .75, 0, -.55]),
  sky:P([-.06, .10, 0], [-.16, .18, -.05], [-.34, -.10], [-.16, .22, .30, .16, -.02], [.10, .30, -.40, .14, -.14], [-3.02, .05, 0, -.10], [.38, .42, .3, -.95]),
  proud:P([-.03, .20, 0], [-.08, .22, -.04], [-.02, -.38], [-.24, .22, .30, .20, .02], [.14, .32, -.52, .12, -.10], [-1.12, .34, -.10, -1.98], [.30, .58, 1.05, -1.78]),   // the right fist up, the element burning round it, the left hand on the hip
};
const T = Motion.pose(), blend = (a, b, k) => { for (let i = 0; i < T.length; i++) T[i] = a[i] + (b[i] - a[i]) * k; return T; };
const KEYS = [[0, 'coil'], [.16, 'coil'], [.40, 'whirl'], [.62, 'whirl'], [.76, 'land'], [1.02, 'land'], [1.34, 'sky'], [2.05, 'sky'], [2.55, 'proud']];

// ---- a clear place close by: flat, dry, nothing in front of it, the light on the face and the island falling away behind
function clear(x, z, a, need){
  const h = terrainH(x, z), sx = Math.sin(a), cx = Math.cos(a); if (h < WATER_Y + .7) return -1e9; let s = 0;
  for (let i = 0; i < 8; i++){ const q = i / 8 * TAU; if (Math.abs(terrainH(x + Math.sin(q) * 1.6, z + Math.cos(q) * 1.6) - h) > .55) return -1e9; }
  for (const t of need){ const dx = t.x - x, dz = t.z - z, f = dx * sx + dz * cx, l = Math.abs(dx * cx - dz * sx), r = t.r || 1; if (f > -2.6 && f < 8.5 && l < 2.6 + r) return -1e9; if (f <= -2.6 && f > -30 && l < r + 1.4) s -= 5; else if (f < -4 && f > -40 && l < 16) s += .5; }
  for (const b of solids){ const dx = cl(x, b.x0, b.x1) - x, dz = cl(z, b.z0, b.z1) - z, f = dx * sx + dz * cx, l = Math.abs(dx * cx - dz * sx); if (f > -3 && f < 8.5 && l < 3.4) return -1e9; }
  for (const d of [2, 4, 6]) if (terrainH(x + sx * d, z + cx * d) - h > .5) return -1e9; if (terrainH(x + sx * 4, z + cx * 4) < WATER_Y - .2) s -= 4;
  for (const d of [12, 24, 40, 60]){ const g = terrainH(x - sx * d, z - cx * d); s += cl((h - g) * .4, -4, 3); if (g < WATER_Y) s += .8; } return s;
}
const big = () => trees.filter(t => t.alive !== false).concat((flora.rocks || []).map(r => ({ x:r.x, z:r.z, r:r.s })), BRFUN.pads.map(q => ({ x:q.x, z:q.z, r:1.9 })), berries.map(q => ({ x:q.x, z:q.z, r:.8 })));   // everything that could stand in the picture
function path(t){ const k = out(t / 1.15); return [mix(-1.9 * W.way, .10, k), mix(7.2, 2.95, k)]; }
function free(way){ W.way = way; let n = 0; const near = big().filter(t => Math.hypot(t.x - W.at.x, t.z - W.at.z) < 14); for (let i = 0; i <= 12; i++){ const [a, d] = path(i / 12), x = W.at.x + Math.sin(W.face + a) * d, z = W.at.z + Math.cos(W.face + a) * d; for (let q = .35; q <= 1; q += .13){ const px = mix(W.at.x, x, q), pz = mix(W.at.z, z, q); for (const t of near) if (Math.hypot(t.x - px, t.z - pz) < (t.r || 1) + 1.1) n++; for (const b of solids) if (px > b.x0 - .6 && px < b.x1 + .6 && pz > b.z0 - .6 && pz < b.z1 + .6) n++; if (terrainH(px, pz) > W.at.y + 1.1) n++; } } return n; }
function place(p){
  const near = big().filter(t => Math.hypot(t.x - p.x, t.z - p.z) < 110), sunA = Math.atan2(40, 30); let best = null, bs = -1e8;
  for (let i = 0; i < 260; i++){ const r = i ? 3 + 58 * Math.sqrt(i / 260) : 0, q = i * 2.39996, x = p.x + Math.sin(q) * r, z = p.z + Math.cos(q) * r; if (Math.hypot(x, z) > MAP_R - 12) continue; for (const da of [-.75, -.4, .4, .75]){ const a = sunA + da, s = clear(x, z, a, near) - r * .05; if (s > bs){ bs = s; best = [x, z, a]; } } }
  return best || [p.x, p.z, sunA + .5];
}

// the big ground plants between the camera and you step aside while you stand there, and come back with the next match
let away = [];
function ferns(back){
  const f = flora.ferns, m = new THREE.Matrix4(), none = new THREE.Matrix4().makeScale(0, 0, 0); if (!f) return; for (const [i, k] of away) f.setMatrixAt(i, k); away = [];
  if (!back) for (let i = 0; i < f.count; i++){ f.getMatrixAt(i, m); const x = m.elements[12], z = m.elements[14]; if (Math.hypot(x - W.at.x, z - W.at.z) > 14) continue; const r = Math.hypot(m.elements[0], m.elements[2]) * 1.05 + .35; let hit = Math.hypot(x - W.at.x, z - W.at.z) < r + .5;
    for (let t = 0; t <= 12 && !hit; t++){ const [a, d] = path(t / 12); for (let q = .1; q <= 1.15 && !hit; q += .07) hit = Math.hypot(W.at.x + Math.sin(W.face + a) * d * q - x, W.at.z + Math.cos(W.face + a) * d * q - z) < r; } if (hit) away.push([i, m.clone()]); }
  if (!back) for (const [i] of away) f.setMatrixAt(i, none); f.instanceMatrix.needsUpdate = true;
}
function begin(){
  W.on = true; W.t = 0; const e = player, M = e.model; document.body.classList.add('winner'); if (document.pointerLockElement) document.exitPointerLock();
  for (const o of ents) if (o !== e) o.model.root.visible = false; for (const p of projs) scene.remove(p.mesh); projs = []; zones = []; for (const f of effects) try { f.update(99); } catch (x) {} effects = [];
  for (const d of dnums) d.el.remove(); dnums.length = 0; if (e.vine){ e.vine.user = null; e.vine = null; } Object.assign(e, { tree:null, sitT:0, sitB:null, state:'ground', onGround:true, swim:false, gliding:false, glideT:0, stunT:0, dashT:0, chopT:0, atkAnim:0, hp:Math.max(1, e.hp) }); e.vel.set(0, 0, 0); e.kb.set(0, 0, 0);
  const [x, z, a] = place(e.pos); e.pos.set(x, terrainH(x, z), z); W.at.copy(e.pos); W.face = a; { let b = 1, bn = 1e9; for (const w of [1, -1, .35, -.35, 0]){ const n = free(w) + (1 - Math.abs(w)) * 2; if (n < bn){ bn = n; b = w; } } W.way = b; } ferns(); for (const l of loot) if (Math.hypot(l.x - x, l.z - z) < 14) l.g.visible = false; for (const f of WILD.food) if (Math.hypot(f.x - x, f.z - z) < 9) f.g.visible = false; M.glider.visible = M.pickaxe.visible = false; for (const id in M.wpns) M.wpns[id].visible = false; if (e.kz){ e.kz.t = 0; e.kz.hand.visible = false; e.kz.back.visible = true; } M.root.visible = true; floraDirty = true;
  storm.r = 1e4; game.state = 'won'; $('hud').classList.add('hide'); updateLockUI(); $('touch').classList.add('hide'); $('bigmsg').style.opacity = $('toast').style.opacity = $('hurt').style.opacity = 0; ARENA.hold();
}

const V = new V3(), hand = j => player.model.elbows[j].localToWorld(V.set(0, -.36, .02));
function element(dt){                                                     // what your element does around you
  const t = W.t, el = player.elem, c = C[el], c2 = { fire:C.ember, water:C.foam, grass:C.leaf, wind:C.white }[el] || C.white, p = W.at, n = k => { let m = Math.floor(k); if (Math.random() < k - m) m++; return m; };
  if (t > .16 && t < .74) for (let i = n(dt * 170); i--;){ const a = Math.random() * TAU, h = Math.random() * 2, r = .75; glow.emit(p.x + Math.sin(a) * r, p.y + h, p.z + Math.cos(a) * r, Math.cos(a) * 5, .8, -Math.sin(a) * 5, i % 3 ? c : c2, rand(.25, .55), .3); }
  if (t > .74 && !W.hit){ W.hit = true; sfx.play('land', null, 1); shakeAmt = .5; for (let i = 0; i < 46; i++){ const a = i / 46 * TAU, s = rand(4, 8); dust.emit(p.x + Math.sin(a) * .5, p.y + .12, p.z + Math.cos(a) * .5, Math.sin(a) * s, rand(.4, 2), Math.cos(a) * s, i % 3 ? C.dirt : C.leaf, rand(.18, .5), rand(.4, .8), 5); glow.emit(p.x + Math.sin(a) * .6, p.y + .15, p.z + Math.cos(a) * .6, Math.sin(a) * s * 1.2, rand(.2, 1.4), Math.cos(a) * s * 1.2, i & 1 ? c : c2, rand(.3, .7), .5, 1); } }
  if (t > 1.24 && t < 2.2){ const h = hand(0); for (let i = n(dt * 210); i--;){ const a = Math.random() * TAU, r = rand(0, .16); glow.emit(h.x + Math.sin(a) * r, h.y, h.z + Math.cos(a) * r, Math.sin(a + t * 9) * 1.5, rand(3, 9), Math.cos(a + t * 9) * 1.5, i % 3 ? c : c2, rand(.3, .8), rand(.3, .6), -1); } if (!W.up){ W.up = true; sfx.play(ARENA.shout(el), null, .9); glow.burst(h.x, h.y, h.z, 46, 8, c, .7, .7, 0); } }
  // then it circles you quietly, for as long as you like
  if (t > 1.9) for (let i = n(dt * 34); i--;){ const k = Math.random(), a = t * 1.7 + k * TAU + (i & 1) * PI, r = .95 + .25 * k; glow.emit(p.x + Math.sin(a) * r, p.y + .1 + k * 2.1, p.z + Math.cos(a) * r, Math.cos(a) * 1.5, .7, -Math.sin(a) * 1.5, i % 4 ? c : c2, rand(.12, .34), rand(.7, 1.2)); }
  if (t > 2.3) for (let i = n(dt * 70); i--;){ const h = hand(0), a = Math.random() * TAU, r = rand(0, .07); glow.emit(h.x + Math.sin(a) * r, h.y + .08, h.z + Math.cos(a) * r, Math.sin(a + t * 6) * .35, rand(.5, 1.5), Math.cos(a + t * 6) * .35, i % 3 ? c : c2, rand(.10, .26), rand(.25, .5), -.6); }
}
function pose(t){
  const M = player.model; let i = 0; while (i < KEYS.length - 2 && t >= KEYS[i + 1][0]) i++; const [t0, a] = KEYS[i], [t1, b] = KEYS[i + 1], u = (t - t0) / (t1 - t0); blend(POSE[a], POSE[b], b === 'sky' ? back(u) : b === 'land' ? out(u) : ss(u));
  const live = ss((t - 2.3) / .6), br = Math.sin(t * 2.1); T[3] += .022 * br * live; T[6] -= .018 * br * live; T[7] += .05 * Math.sin(t * .7) * live; T[18] += .02 * br * live; T[21] += .03 * br * live;
  const jump = Math.sin(PI * cl((t - .18) / .54)), spin = -TAU * 1.0 * ss((t - .16) / .56) + TAU; M.root.position.copy(W.at); M.root.rotation.set(0, W.face + (t < .74 ? PI * (1 - ss((t - .1) / .62)) + spin : 0), 0); M.body.position.set(0, 0, 0); if (M.wear){ const w = M.wear, k = ss((t - 1.0) / .25), o = ss((t - 2.2) / .4); w.grip[0] = mix(.75, 1, k); w.grip[1] = .72; w.wrist[0] = w.wrist[1] = 0; w.palm[0] = mix(0, .5, o); w.dt = W.dt || .016; w.driven = true; w.ground = W.at.y; } Motion.put(M, T); const m = Motion.st(player); m.fly = -9; m.lift = 0; m.turned = false; Motion.plant(player, M, t > .7 ? 1 : 0); M.body.position.y += jump * .95;
}

// ---- the camera sweeps in low from the side, then only drifts
function film(dt){
  const t = W.t, k = out(t / 1.15), s = 1 - k, big = innerWidth / innerHeight, wide = cl((big - .55) / 1.2); const [pa, pd] = path(t), a = W.face + pa + .10 * Math.sin(t * .22) * ss((t - 1.6) / 2), d = pd + mix(1.5, 0, wide) - .22 * ss((t - 1.1) / 1.2), h = mix(2.4, .92, k), ty = mix(1.0, 1.20, k) + .16 * ss((t - 1.2) / .5) * (1 - ss((t - 2) / .6)), side = mix(0, .0, k);
  const x = W.at.x + Math.sin(a) * d, z = W.at.z + Math.cos(a) * d, y = Math.max(W.at.y + h, terrainH(x, z) + .35), q = shakeAmt > 0 ? shakeAmt * .08 : 0; camera.position.set(x + rand(-q, q), y + rand(-q, q), z + rand(-q, q)); if (shakeAmt > 0) shakeAmt = Math.max(0, shakeAmt - dt * 2.5);
  if (Math.abs(camera.fov - 50) > .05){ camera.fov = t < .02 ? 62 : mix(camera.fov, 50, Math.min(1, dt * 5)); camera.updateProjectionMatrix(); } camera.lookAt(W.at.x + side, W.at.y + ty - .20, W.at.z);
  sky.position.copy(camera.position); sun.position.set(W.at.x + 40, W.at.y + 95, W.at.z + 30); sun.target.position.copy(W.at); scene.fog.color.lerp(FOG, Math.min(1, dt * 6)); scene.background.copy(scene.fog.color); scene.fog.density = mix(scene.fog.density, .0055, Math.min(1, dt * 6)); $('haze').style.opacity = 0;
}

// ---------------------------------------------------------------- in the game
const winBase = onWinner; onWinner = function(w){ if (w !== player || SIM || DEMO && !/winshot/.test(HASH)) return winBase(w); KAIZEN.save(); game.over = true; W.wait = LAST; W.over = false; W.hit = W.up = false; ARC.victory(); sfx.play('elim', null, 1); };
const lk = updateLockUI; updateLockUI = function(){ lk(); if (W.on) $('lock').classList.add('hide'); };
const st = step; step = function(dt){ if (W.on){ game.time += dt; if (W.over){ dt *= 0; return; } W.t += dt; W.dt = dt; pose(W.t); element(dt); glow.update(dt); dust.update(dt); if (W.t > READY) ARENA.ready(); return; }
  st(dt); if (W.wait > 0 && game.over){ W.wait -= dt; if (W.wait <= 0) begin(); } };
const cam = updateCamera; updateCamera = function(dt){ W.on ? film(W.over ? 0 : dt) : cam(dt); };
const stop = () => { if (!W.on && !W.wait) return; W.on = W.over = false; W.wait = 0; document.body.classList.remove('winner'); ferns(true); if (ARENA.drop) ARENA.drop(); };
function next(){ if (!W.on || W.over || W.t < READY) return false; W.over = true; ARENA.drop(); showEnd(true); ARENA.stopCountdown(); return true; }
W.next = next; const grab = e => { if (W.on && !W.over){ if (e.type === 'keydown' && (e.repeat || /^(F\d+|Meta|OS|Alt|PrintScreen)/.test(e.key))) return; e.preventDefault(); e.stopImmediatePropagation(); next(); } }; addEventListener('keydown', grab, true); addEventListener('mousedown', grab, true); addEventListener('touchstart', grab, { capture:true, passive:false });
const startB = startMatch; startMatch = function(){ stop(); startB(); }; const menuB = showMenu; showMenu = function(){ stop(); menuB(); };

if (/winshot/.test(HASH)) setTimeout(() => { const m = HASH.match(/el=([a-z]+)/); if (m) game.elem = m[1]; startMatch(); for (const e of ents) if (e !== player){ e.alive = false; e.model.root.visible = false; } bus.active = false; bus.mesh.visible = false; player.state = 'ground'; const p = POIS[+(HASH.match(/poi=(\d+)/) || [0, 5])[1]]; player.pos.set(p.x + 6, terrainH(p.x + 6, p.z + 6), p.z + 6); player.kills = 7; player.dmgDealt = 812; onWinner(player); }, 700);
})();

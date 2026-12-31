// JUNGLE GAMES - BATTLE ROYALE: THE SWORD IS YOUR PICKAXE (the designer 2026-12-31: "the sword has the same functionality as the pickaxe from fortnite,
// pressing tab toggles auto sprint, press q toggles either pickaxe mode or brawl mode"). Loaded after vitals.js, before online.js.
//   Q     brawl mode (your element, as always) <-> pickaxe mode: the sword in your right hand. Hold left-click and it keeps swinging
//   hits  a tree gives wood and falls, wooden buildings give wood, walls somebody built break, a player loses 20 health (Fortnite's numbers: 20, 75 on a wall, twice that on the weak spot)
//   spot  after the first hit a blue mark shows on what you hit. Look at it while you swing: double wood, double damage, and it jumps to another place
//   Tab   auto sprint on and off: you sprint whenever you move, as long as your legs can
// The element move that was on Q is on V. E next to a tree still chops, with the sword too.
'use strict';
(() => {
  const K = window.PICK = { TREE:[25, 50], WOOD:[15, 30], BEAM:[10, 20], WALL:[75, 150], FOE:20, RATE:.5, HIT:.17, LAST:.46, REACH:2.8, SPOT:.34, auto:false, spot:null, streak:0, stat:{ swings:0, tree:0, weak:0, foe:0, wall:0, beam:0, air:0, stone:0 } }, KEY = 'jg_br_autosprint', T = THREE;
  const mine = e => e === player && !e.botCtl, clean = () => !DEBUG_MUTE, _o = new V3(), _d = new V3(), _p = new V3(), _q = new V3(); try { K.auto = clean() && localStorage.getItem(KEY) === '1'; } catch (_){}
  Object.assign(SND, { unsheathe:v => { noise(.20, .20 * v, 2600, 'bandpass', 6800); tone(1900, .22, 'triangle', .05 * v, 2900, .05); }, sheathe:v => { noise(.18, .18 * v, 5200, 'bandpass', 1500); tone(240, .05, 'square', .07 * v, 140, .12); },
    clink:v => { tone(2300, .09, 'triangle', .14 * v, 1700); noise(.05, .22 * v, 5200, 'highpass'); }, thunk:v => { tone(170, .09, 'square', .15 * v, 80); noise(.08, .24 * v, 1300, 'bandpass', 500); },
    weak:v => { const f = 620 * Math.pow(1.122, Math.min(9, K.streak)); tone(f, .16, 'triangle', .20 * v, f * 1.5); tone(f * 2, .22, 'sine', .11 * v, null, .03); }, swish:v => noise(.16, .13 * v, 700, 'bandpass', 2400) });

  // ---------------------------------------------------------------- everybody has one: in the right hand, or on the back
  const make0 = makeEnt; makeEnt = function(...a){ const e = make0(...a); e.pick = false; e.pk = { on:false, t:0, s:-1, done:true }; e.in.crit = false; return e; };
  const give0 = giveKaizen; giveKaizen = function(e){ give0(e); const m = kaizenModel(); m.position.set(0, -.335, .012); m.rotation.x = .35; m.scale.setScalar(1.2); m.visible = false; e.model.elbows[0].add(m); e.kz.pk = m; paintKaizen(e); };
  const paint0 = paintKaizen; paintKaizen = function(e){ paint0(e); if (e.kz && e.kz.pk) e.kz.pk.userData.tier(KZ[kzTierOf(e)]); };
  K.set = (e, on) => { if (e.pick === !!on) return; e.pick = !!on; e.pk.on = false; if (mine(e)){ K.spot = null; K.streak = 0; } if (!SIM && e.alive && e.state === 'ground') sfx.play(on ? 'unsheathe' : 'sheathe', e.pos, mine(e) ? .8 : .4); };

  // ---------------------------------------------------------------- a swing
  const busy = e => { const b = e.bend; return e.cd.harv > 0 || e.stunT > 0 || e.vine || e.tree || e.state !== 'ground' || e.med || b && (b.dodT > .14 || b.hold > 0 || b.slam || b.ctrT > .2) || e.kz && e.kz.t > 0; };
  K.start = e => { const k = e.pk; k.on = true; k.t = 0; k.done = false; k.s = -k.s; K.stat.swings++; if (!SIM) sfx.play('swish', e.pos, mine(e) ? .7 : .4); };
  /** the button is down. A guest shows the swing at once; the page that runs the match decides what it hits */
  K.swing = e => { if (busy(e)) return false; e.cd.harv = K.RATE; K.start(e); if (HOOK.swung) HOOK.swung(e); return true; };
  const attack0 = attack; attack = function(e){ if (e.pick) K.swing(e); else attack0(e); };

  /** what is in front of the blade: { foe } or { tree } or { solid, at, n } or { stone, at } or null */
  K.find = e => {
    const f = fwdFlat(e); let foe = null, fd = 2.5; for (const t of ents){ if (t === e || !t.alive || t.state !== 'ground' || Math.abs(t.pos.y - e.pos.y) > 1.9) continue; const x = t.pos.x - e.pos.x, z = t.pos.z - e.pos.z, d = Math.hypot(x, z); if (d < fd && (d < .7 || (x * f.x + z * f.z) / d > .62)){ fd = d; foe = t; } } if (foe) return { foe };
    if (mine(e)) e.aimPt.copy(cameraAim()); _o.set(e.pos.x, e.pos.y + 1.45, e.pos.z); _d.copy(e.aimPt).sub(_o); if (_d.lengthSq() < .01) _d.copy(f); _d.normalize(); const r = rayCast(_o, _d, K.REACH, e, true);
    if (r.type === 'obst') return r.hit.kind === 'tree' ? { tree:r.hit, at:r.point } : { stone:true, at:r.point }; if (r.type === 'solid') return { solid:r.hit, at:r.point };
    const fx = e.pos.x + f.x * 1.2, fz = e.pos.z + f.z * 1.2; let best = null, bd = 1.25; obNear(fx, fz, o => { if (o.kind !== 'tree') return; const d = Math.hypot(o.x - fx, o.z - fz) - o.r; if (d < bd){ bd = d; best = o; } }); if (best) return { tree:best };
    return r.type === 'ground' ? { earth:true, at:r.point } : null; };
  const wooden = s => s.mesh && s.mesh.material === MAT.wood;

  /** the blade arrives. c = on the weak spot */
  K.hit = e => {
    const h = K.find(e), c = !!e.in.crit; let where = null, kind = '', amt = 0; if (!h){ K.stat.air++; after(e, null, false); return; }
    if (h.foe){ const t = h.foe, x = t.pos.x - e.pos.x, z = t.pos.z - e.pos.z, d = Math.hypot(x, z) || 1; damage(t, K.FOE, e, 'kaizen'); knock(t, x / d * 3, 0, z / d * 3); K.stat.foe++; if (e === player) KAIZEN.gain(K.FOE * .4, 'hit'); kind = 'foe'; where = _p.set(t.pos.x, t.pos.y + 1.2, t.pos.z); }
    else if (h.tree){ const o = h.tree; if (!o.alive) return; o.hp -= K.TREE[+c]; amt = K.WOOD[+c]; e.wood += amt; K.stat.tree++; if (c) K.stat.weak++; K.chips(e, o, c); if (HOOK.chopped) HOOK.chopped(e, o, amt, c); if (mine(e)) toast('+' + amt + ' wood'); if (o.hp <= 0) fellTree(o); after(e, h, c); return; }
    else if (h.solid){ const s = h.solid; if (s.build){ kind = 'wall'; K.stat.wall++; if (c) K.stat.weak++; hitSolid(s, K.WALL[+c]); } else if (wooden(s)){ kind = 'beam'; K.stat.beam++; if (c) K.stat.weak++; amt = K.BEAM[+c]; e.wood += amt; if (mine(e)) toast('+' + amt + ' wood'); } else { kind = 'stone'; K.stat.stone++; } where = h.at; }
    else { kind = h.stone ? 'stone' : 'earth'; if (h.stone) K.stat.stone++; where = h.at; }
    K.fx(e, kind, where, c, h.solid && h.solid.stone); if (HOOK.struck) HOOK.struck(e, kind, where, c, amt); after(e, h, c); };
  // wood flies off the trunk where the blade goes in, and a few leaves come down
  K.chips = (e, o, c) => { if (SIM) return; const a = Math.atan2(e.pos.x - o.x, e.pos.z - o.z), nx = Math.sin(a), nz = Math.cos(a), s = mine(e) && K.spot && K.spot.o === o ? K.spot.p : null, x = s ? s.x : o.x + nx * o.r, y = s ? s.y : e.pos.y + 1.35, z = s ? s.z : o.z + nz * o.r; sfx.play('chop', e.pos, mine(e) ? .9 : .5);
    for (let i = 0; i < (c ? 22 : 14); i++){ const v = rand(1.5, 5), t = rand(-1.1, 1.1); dust.emit(x + nx * .06, y + rand(-.12, .12), z + nz * .06, (nx * Math.cos(t) - nz * Math.sin(t)) * v, rand(.8, 4), (nz * Math.cos(t) + nx * Math.sin(t)) * v, i % 3 ? C.wood : C.dirt, rand(.05, .14), rand(.45, .9), 13); } for (let i = 0; i < 4; i++) dust.emit(e.pos.x + rand(-2, 2), e.pos.y + rand(3.5, 5.5), e.pos.z + rand(-2, 2), rand(-.6, .6), -.4, rand(-.6, .6), C.leaf, rand(.10, .18), rand(1.4, 2.2), .6, .4);
    if (c){ sfx.play('weak', e.pos, .8); if (mine(e)) K.pop(); } if (mine(e)) shakeAmt = Math.max(shakeAmt, c ? .10 : .06); };
  K.fx = (e, kind, p, c, stone) => { if (SIM) return; const v = mine(e) ? .8 : .5; if (kind === 'foe'){ glow.burst(p.x, p.y, p.z, 9, 5, C.white, .22, .22); sfx.play('thunk', p, v); } else if (kind === 'stone'){ glow.burst(p.x, p.y, p.z, 12, 5, C.ember, .12, .35, 9); dust.burst(p.x, p.y, p.z, 5, 2, C.stone, .3, .5, 5); sfx.play('clink', p, v * .8); } else if (kind === 'earth'){ dust.burst(p.x, p.y, p.z, 9, 3, C.dirt, .22, .5, 9, 1.5); sfx.play('thunk', p, v * .6); }
    else { dust.burst(p.x, p.y, p.z, 11, 4, stone ? C.stone : C.wood, .28, .5, 8, 1); sfx.play('chop', p, v); if (c) sfx.play('weak', e.pos, .8); } if (c && mine(e) && K.spot) K.pop(); if (mine(e) && kind !== 'earth') shakeAmt = Math.max(shakeAmt, c ? .10 : .06); };

  // ---------------------------------------------------------------- the weak spot, only for the one who swings
  const what = h => h && (h.tree || h.solid && (h.solid.build || wooden(h.solid)) && h.solid) || null;
  function after(e, h, c){ if (!mine(e)) return; const o = what(h); K.streak = c ? K.streak + 1 : 0; if (!o) return; if (h.tree ? !o.alive : !solids.includes(o)){ if (K.spot && K.spot.o === o) K.spot = null; return; } K.place(e, o, h); }
  K.place = (e, o, h) => {
    const s = { o, t:4, age:0, p:new V3(), n:new V3() }, old = K.spot && K.spot.o === o ? K.spot : null; const eye = e.pos.y + 1.5; let n = 0;
    do { if (h.tree){ const a = Math.atan2(e.pos.x - o.x, e.pos.z - o.z) + (DICE() - .5) * 1.5, y = clamp(eye + (DICE() - .5) * 1.1, o.y === undefined ? eye - .5 : o.y + .5, o.top - .4), r = o.r; s.n.set(Math.sin(a), 0, Math.cos(a)); s.p.set(o.x + s.n.x * r, y, o.z + s.n.z * r); }
      else { const p = h.at, d = [[p.x - o.x0, -1, 0], [o.x1 - p.x, 1, 0], [p.z - o.z0, 0, -1], [o.z1 - p.z, 0, 1]].sort((a, b) => Math.abs(a[0]) - Math.abs(b[0]))[0], w = () => (DICE() - .5) * 1.6; s.n.set(d[1], 0, d[2]); s.p.set(d[1] ? (d[1] < 0 ? o.x0 : o.x1) : clamp(p.x + w(), o.x0 + .25, o.x1 - .25), clamp(p.y + w() * .6, o.y0 + .25, o.y1 - .25), d[2] ? (d[2] < 0 ? o.z0 : o.z1) : clamp(p.z + w(), o.z0 + .25, o.z1 - .25)); } } while (old && ++n < 12 && s.p.distanceTo(old.p) < .45);
    K.spot = s; };
  const DICE = Math.random;                                            // never the island's own numbers
  /** is the crosshair on it? */
  K.on = e => { const s = K.spot; if (!s || !e.pick || e.pos.distanceTo(s.p) > 4.4) return false; const d = lookDir(e.yaw, e.pitch); _q.copy(s.p).sub(camera.position); const t = _q.dot(d); return t > 0 && _q.addScaledVector(d, -t).length() < K.SPOT; };
  let mark = null, ring = null, ringT = 0; const paint = () => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 8, 64, 64, 62); g.addColorStop(0, 'rgba(120,215,255,.75)'); g.addColorStop(.45, 'rgba(40,150,255,.42)'); g.addColorStop(1, 'rgba(20,110,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    x.strokeStyle = '#eafaff'; x.lineWidth = 6; x.shadowColor = '#29a8ff'; x.shadowBlur = 12; x.beginPath(); x.arc(64, 64, 34, 0, 7); x.stroke(); x.beginPath(); x.arc(64, 64, 7, 0, 7); x.fillStyle = '#fff'; x.fill(); for (let i = 0; i < 4; i++){ const a = i * Math.PI / 2; x.beginPath(); x.moveTo(64 + Math.cos(a) * 26, 64 + Math.sin(a) * 26); x.lineTo(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46); x.stroke(); } return new T.CanvasTexture(c); };
  const sprite = () => { const m = new T.Sprite(new T.SpriteMaterial({ map:mark ? mark.material.map : paint(), transparent:true, depthTest:false, depthWrite:false, fog:false, toneMapped:false })); m.renderOrder = 20; m.visible = false; scene.add(m); return m; };
  K.pop = () => { if (!K.spot || SIM) return; if (!ring) ring = sprite(); ring.position.copy(K.spot.p).addScaledVector(K.spot.n, .12); ringT = .28; glow.burst(ring.position.x, ring.position.y, ring.position.z, 14, 4, C.water || C.white, .22, .35); };
  K.tick = dt => { if (!mark){ mark = sprite(); ring = ring || sprite(); } const e = player, s = K.spot, live = s && e.alive && e.pick && (s.t -= dt) > 0 && (s.o.kind === 'tree' ? s.o.alive : solids.includes(s.o)) && e.pos.distanceTo(s.p) < 6.5; if (s && !live) K.spot = null; mark.visible = !!live;
    if (live){ s.age += dt; const k = Math.min(1, s.age / .14); mark.position.copy(s.p).addScaledVector(s.n, .12); mark.scale.setScalar((.50 + .04 * Math.sin(game.time * 9)) * (1.7 - .7 * k)); mark.material.opacity = k * Math.min(1, s.t * 3); mark.material.rotation = game.time * .9; }
    ringT = Math.max(0, ringT - dt); ring.visible = ringT > 0; if (ringT > 0){ const k = 1 - ringT / .28; ring.scale.setScalar(.6 + 1.3 * k); ring.material.opacity = 1 - k; } };

  // ---------------------------------------------------------------- time passes
  K.run = (e, dt) => { const k = e.pk; if (!k || !k.on) return; k.t += dt; if (!k.done && k.t >= K.HIT){ k.done = true; if (e.alive && e.state === 'ground'){ if (!GUEST) K.hit(e); else if (e === player){ const h = K.find(e), c = !!e.in.crit; after(e, h, c); } } } if (k.t >= K.LAST || !e.alive) k.on = false; };
  const ent0 = updateEnt; updateEnt = function(e, dt){ K.run(e, dt); ent0(e, dt); };
  const new0 = newMatch; newMatch = function(){ new0(); K.spot = null; K.streak = 0; };
  const hud0 = updateHud; updateHud = function(dt){ hud0(dt); K.tick(dt); };

  // ---------------------------------------------------------------- how it looks. Two swings that flow into each other: over the shoulder down to the left, and back across to the right
  const mix = (a, b, k) => a + (b - a) * k, ss = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t)), tip = new V3();
  K.pose = (e, M) => {
    const k = e.pk, sw = e.kz.pk, [aR, aL] = M.arms, [eR, eL] = M.elbows, W = M.wear, sp = Math.hypot(e.vel.x, e.vel.z), L = Motion.lean(M); if (W){ W.grip[0] = 1; W.wrist[0] = 0; }
    // carried: low at your side while you run, the point forward and up when you stand
    const x = aR.rotation.x, calm = 1 - ss(sp / 5); let rx = mix(.10 + x * .55, .02, calm), rz = mix(-.24, -.20, calm), re = mix(-1.02, -.72, calm), wr = mix(.62, .28, calm), w = 0;
    if (k.on){ const p = k.t / K.LAST, a = ss(p / .16), b = ss((p - .16) / .24), out = 1 - ss((p - .62) / .38); w = Math.min(1, a * 1.2) * out; let X, Z, E, R, tx, ty; if (k.s > 0){ X = mix(-2.75, -.62, b) - L * .5; Z = mix(-.62, .50, b); E = mix(-1.45, -.10, b); R = mix(-.35, 1.32, b); tx = mix(-.14, .26, b); ty = mix(-.50, .48, b); } else { X = mix(-1.05, -1.42, b) - e.pitch * .6 - L; Z = mix(1.02, -1.12, b); E = mix(-1.05, -.10, b); R = mix(.55, 1.28, b); tx = mix(.10, .06, b); ty = mix(.56, -.46, b); }
      rx = mix(rx, X, w); rz = mix(rz, Z, w); re = mix(re, E, w); wr = mix(wr, R, w); M.torso.rotation.x += tx * w; M.torso.rotation.y += ty * w; M.head.rotation.y -= ty * w * .7; // the weight goes from the back foot to the front one; while you run, your legs keep running
      const g = w * (1 - ss(sp / 3)) * (e.onGround ? 1 : 0); if (g > 0){ const j = k.s > 0 ? 1 : 0, f = mix(.35, 1, b), F = M.legs[1], B_ = M.legs[0]; F.rotation.x = mix(F.rotation.x, -.42 * f - .18, g); M.knees[1].rotation.x = mix(M.knees[1].rotation.x, .52 * f + .16, g); F.rotation.z = mix(F.rotation.z, .10, g); B_.rotation.x = mix(B_.rotation.x, .34 * f - .06, g); M.knees[0].rotation.x = mix(M.knees[0].rotation.x, .40, g); B_.rotation.z = mix(B_.rotation.z, -.16, g); M.body.rotation.y += (j ? .26 - .40 * b : -.20 + .44 * b) * g; M.torso.rotation.x += .16 * b * g; Motion.settle(M, g); }
      aL.rotation.set(mix(aL.rotation.x, mix(-.5, .55, b), w * .8), 0, mix(aL.rotation.z, .42, w * .8)); eL.rotation.x = mix(eL.rotation.x, -1.0, w * .8);
      if (!SIM && b > .05 && b < .98 && out > .9 && M.root.visible){ sw.updateWorldMatrix(true, false); tip.set(0, 0, 1.02).applyMatrix4(sw.matrixWorld); const q = k.tip; if (q) for (let i = 0; i < 4; i++){ const u = i / 4; glow.emit(mix(q.x, tip.x, u), mix(q.y, tip.y, u), mix(q.z, tip.z, u), 0, 0, 0, C.white, .11, .13); } (k.tip = k.tip || new V3()).copy(tip); } else k.tip = null; }
    aR.rotation.set(rx, 0, rz); eR.rotation.x = re; sw.rotation.x = wr; };
  const anim0 = animate; animate = function(e, dt){
    const k = e.pk, sw = e.kz && e.kz.pk; if (k && k.on && e.alive) Motion.st(e).hot = .5; if (GUEST && e !== player) K.run(e, dt); anim0(e, dt); if (!sw) return; const M = e.model, chop = M.pickaxe.visible, strike = e.kz.t > 0; M.pickaxe.visible = false;
    const on = e.alive && !strike && !M.glider.visible && !e.vine && !e.tree && e.state === 'ground' && !(e.medB > .3) && (e.pick || chop); sw.visible = on; if (!on) return; e.kz.back.visible = false; if (e.wpn) for (const id in M.wpns) M.wpns[id].visible = false;
    const b = e.bend; if (chop || b && (b.dodT > 0 || b.tumT > 0 || b.slam) || e.sitT > .3){ sw.rotation.x = chop ? 1.25 : .5; if (M.wear) M.wear.grip[0] = 1; return; } if (b && (b.mv || b.hold > 0 || b.ctrT > 0) && !k.on){ sw.rotation.x = .9; return; } K.pose(e, M); };

  // ---------------------------------------------------------------- the keys
  const in0 = playerInput; playerInput = function(){
    const mode = !!pressed.mode, auto = !!pressed.auto; in0(); const e = player, i = e.in; if (e.botCtl) return;
    if (auto){ K.auto = !K.auto; if (clean()) try { localStorage.setItem(KEY, K.auto ? '1' : '0'); } catch (_){} toast(K.auto ? 'Auto sprint on' : 'Auto sprint off'); }
    if (mode && e.alive && e.state !== 'bus'){ K.set(e, !e.pick); toast(e.pick ? 'Pickaxe mode' : 'Brawl mode'); }
    if (K.auto && Math.hypot(i.mx, i.mz) > .05) i.sprint = true; if (e.pick){ i.aim = i.wpn = false; i.fire = mouseDown || !!tbtn.fire; } i.crit = e.pick && K.on(e); };
})();

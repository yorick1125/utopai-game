// YOU, IN SINGLE PLAYER: Chase, with the same sculpted body, cloth and way of moving as the players of the multiplayer (the designer 2026-12-30), in his own clothes:
// orange gi, blue shirt, belt and boots, twists, red headband, monkey tail. Running, jumping and landing come from ../battle-royale/motion.js,
// the skin and the clothes from body.js, the steering from ../feel.js. Here: the poses only this game has (vine, trunk, rail, fire jet, homing dash, branch, lotus).
//   Hero.make() -> { g, parts:{ torso, tail }, wear(top, trim, pants) }     Hero.animate(dt)     every picture, reads P
// Loaded before the game. Speeds and rules stay in index.html.
'use strict';
const Hero = (() => {
  const T = THREE, PI = Math.PI, TAU = PI * 2, X = {}, WAIST = 1.113, { min, max, abs, sin, cos, sign } = Math, cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k, ss = t => (t = cl(t), t * t * (3 - 2 * t)), norm = a => Math.atan2(sin(a), cos(a));
  const { BX, BY, BZ, TX, TY, TZ, HX, HY, LR, LL, AR, AL } = Motion.keys, { leg, arm } = Motion, W = Motion.world; let M = null, E = null, boost = 0, special = 0, sage = 0, off = new T.Quaternion(), was = '', flat = new T.Quaternion();
  const pose = Motion.pose(), q = new T.Quaternion(), q2 = new T.Quaternion(), fake = new T.Vector3(), UPY = new T.Vector3(0, 1, 0);

  X.make = () => {
    const g = new T.Group(), root = new T.Group(); g.add(root); const joint = (p, x, y, z = 0) => { const o = new T.Group(); o.position.set(x, y, z); p.add(o); return o; }, body = joint(root, 0, 0), torso = joint(body, 0, WAIST, -.013), legs = [], knees = [], feet = [], arms = [], elbows = [];
    for (const s of [-1, 1]){ const l = joint(body, s * .0987, 1.0), k = joint(l, 0, -.462); legs.push(l); knees.push(k); feet.push(joint(k, 0, -.447, -.029)); const a = joint(torso, s * .1974, 1.535 - WAIST, -.023); arms.push(a); elbows.push(joint(a, 0, -.275)); }
    const head = joint(torso, 0, 1.686 - WAIST, -.014), J = { body, torso, head, legs, knees, feet, arms, elbows }, wear = Body.wear(root, J, { hair:'fire', top:0xd96410, trim:0x173f94, pants:0xcc5c0e, shirt:0x1f4ba6, wraps:0x2350a8, leather:0x18316f, band:0xcf1f20, metal:0xe0b23a, skin:0x8a5636, mark:5 });
    M = Motion.setUp({ root, wear, ...J }); const tail = joint(body, 0, 1.02, -.13); wear.driven = true;
    E = { pos:P0, vel:new T.Vector3(), yaw:0, pitch:0, onGround:true, in:{}, bend:null, model:M, flipT:0, br:null }; const names = Body.names, dye = (n, hex) => { const i = names.indexOf(n); wear.dyes[i].setHex(hex); };
    return { g, parts:{ torso, tail, body, head }, model:M, wear(top, trim, pants){ dye('top', top); dye('pants', pants === undefined ? new T.Color(top).multiplyScalar(.93).getHex() : pants); } }; };
  const P0 = new T.Vector3();

  const zero = o => { o.fill(0); return o; };
  // ---- hanging on a vine: both hands on it, one above the other; legs forward on the way up, trailing on the way down
  function swing(o, t){ const k = cl(P.vel.y / 13, -1, 1), up_ = max(0, k), dn = max(0, -k), s = sin(t * 2.6) * .10; arm(o, AR, -2.98, -.30, -.10); arm(o, AL, -2.72, -.33, -.62); leg(o, LR, mix(-.30, -1.15, up_) + .75 * dn + s, .04, .42 + .55 * dn, .35); leg(o, LL, mix(-.55, -1.35, up_) + 1.05 * dn - s, .05, .80 + .50 * dn, .40); o[BX] = -.10 * up_ + .14 * dn; o[TX] = .06 * dn - .10 * up_; o[HX] = -.24 + .20 * up_; }
  // ---- standing sideways on a rail, low, the front arm where you go
  function surf(o, t, d){ const w = sin(t * 3.1) * .05, f = d > 0 ? 1 : 0, F = f ? AL : AR, B = f ? AR : AL; leg(o, f ? LL : LR, -.70 + w, .60, 1.02, -.36, .25); leg(o, f ? LR : LL, -.98 - w, .44, 1.52, -.58, .15); arm(o, F, -.30, 1.42 + w, -.22, .1); arm(o, B, .28, 1.12 - w, -.62, .1); o[BX] = .20; o[TX] = .22 + w * .5; o[TY] = d * .34; o[HY] = d * 1.08; o[HX] = -.14; o[BZ] = -d * .07; }
  // ---- flying on fire: arms swept back, palms open, looking where you go
  function jet(o, t){ const w = sin(t * 17) * .03; arm(o, AR, .62 + w, .34, -.10); arm(o, AL, .62 - w, .34, -.10); leg(o, LR, .10 + w, .06, .16, .62); leg(o, LL, -.24 - w, .06, .62, .50); o[TX] = -.10; }
  // ---- a ball with a target
  function ball(o){ leg(o, LR, -2.05, .06, 2.25, .3); leg(o, LL, -2.05, .06, 2.25, .3); arm(o, AR, -1.15, .10, -1.75, .4); arm(o, AL, -1.15, .10, -1.75, .4); o[TX] = .55; o[HX] = .35; }
  // ---- the dash in the air: one knee up, chest forward, arms thrown back
  function lunge(o){ leg(o, LR, -1.25, .04, 1.65, .4); leg(o, LL, .42, .03, .30, .6); arm(o, AR, .85, .30, -.25); arm(o, AL, .85, .30, -.25); o[TX] = .20; o[HX] = -.45; }
  /** turn about the middle of the body, not about the feet */
  const about = (a, h) => { M.body.rotation.x = a; M.body.position.y = h - h * cos(a); M.body.position.z = -h * sin(a); };

  X.animate = dt => {
    const st = P.state, t = clock.t, sp = Math.hypot(P.vel.x, P.vel.z), m = Motion.st(E), g = hero, W_ = M.wear, G_ = W_.grip, B_ = W_.wrist; P0.copy(P.pos); E.vel.copy(P.vel); E.flipT = P.flipT; E.br = P.plat; E.onGround = st === 'ground'; E.pitch = 0; E.yaw = norm(cam.yaw + PI);
    if (g.position.distanceToSquared(P.pos) > 16){ m.face = P.face; m.first = true; m.off = 0; off.identity(); was = ''; W_.cloth.fresh = true; }           // put somewhere else: nothing swings after you
    M.root.position.set(0, 0, 0); M.root.rotation.set(0, 0, 0); Motion.flat(M); M.body.position.set(0, 0, 0); M.body.rotation.set(0, 0, 0);
    const home = st === 'home', jetting = P.jet && st === 'air', dash = P.dashT > 0 && st === 'air' && !jetting, other = st === 'swing' || st === 'grind' || st === 'wall' || home || jetting || dash; let r = .36, wr = 0;
    if (!other || st === 'wall'){                                                                                              // on your feet, in a jump, or up a trunk
      if (st === 'wall'){ const v = max(7, abs(P.vel.y)); E.vel.set(sin(m.face) * v, 0, cos(m.face) * v); E.yaw = m.face; E.onGround = true; E.br = t; } else if (P.sitK > .02 || P.med){ m.face = P.face; E.yaw = P.face; }
      E.pace = 1 + cl((sp - 17) / 17) * .75; Motion.go(E, dt, M, false); if (E.onGround && !(P.sitK > 0) && !(P.medB > .004)) Motion.plant(E, M); boost += ((st === 'ground' && sp > 24 ? cl((sp - 24) / 6) : 0) - boost) * min(1, dt * 7);
      if (boost > .01){ const w = sin(m.ph * TAU) * .10; for (const j of [0, 1]){ const s = j ? 1 : -1, a = M.arms[j].rotation; a.x = mix(a.x, 1.02 + w * s, boost); a.y = mix(a.y, 0, boost); a.z = mix(a.z, .24 * s, boost); M.elbows[j].rotation.x = mix(M.elbows[j].rotation.x, -.14, boost); } M.torso.rotation.x += .20 * boost; M.torso.rotation.y *= 1 - .6 * boost; M.head.rotation.x -= .18 * boost; }   // flat out: chest low, arms streaming behind
      if (st === 'ground' || st === 'air') P.face = m.face; if (st === 'ground') r = sp > 4 ? mix(.62, .10, boost) : .36; else if (st === 'air') r = .12; else r = .5;
    } else {
      zero(pose); boost = 0; const d = -P.rdir; if (st === 'swing') swing(pose, t); else if (st === 'grind') surf(pose, t, d); else if (home) ball(pose); else if (jetting) jet(pose, t); else lunge(pose);
      if (m.first){ m.P.set(pose); m.first = false; } else { const k = 1 - Math.exp(-dt * (home ? 30 : 15)); for (let i = 0; i < pose.length; i++) m.P[i] += (pose[i] - m.P[i]) * k; } Motion.put(M, m.P); m.air = 0; m.land = 0; m.airT = st === 'air' ? .3 : 0; m.vy = P.vel.y;
      if (st === 'swing'){ M.root.position.y = HAND - 1.86; r = 1; } else if (st === 'grind'){ E.onGround = true; m.A = 1; m.fly = -9; m.lift = 0; Motion.plant(E, M, 1); E.onGround = false; r = .15; } else if (home){ about(t * 24, .98); r = .95; }
      else if (jetting || dash){ const v = P.vel.length() || 1, a = jetting ? 1.32 - cl(Math.asin(cl(P.vel.y / v, -1, 1)), -.5, 1.4) * .92 : .72; X.pitch = mix(X.pitch || 0, a, min(1, dt * 9)); about(X.pitch, 1.0); m.P[HX] = -X.pitch * .62; r = .04; if (jetting) wr = -1.15; }
    }
    if (!jetting && !dash) X.pitch = 0;
    lotus(m, dt); perch(m);
    // which way the whole body points: on your feet as you run; round the vine, the trunk or the rail as it was
    let turned = true; if (st === 'grind'){ P.face = Math.atan2(P.vel.x, P.vel.z); qT.setFromAxisAngle(UPV, P.face + PI / 2 * P.rdir); m.face = P.face; } else if (st === 'swing'){ _a.subVectors(P.vine.a, P.H).normalize(); basisQ(_a, P.vel); if (sp > 1) P.face = m.face = Math.atan2(P.vel.x, P.vel.z); } else if (st === 'wall'){ basisQ(P.n, UPV); M.root.position.y -= .44; m.face = P.face; }
    else { if (other && sp > 1){ m.face = norm(m.face + norm(Math.atan2(P.vel.x, P.vel.z) - m.face) * min(1, dt * 14)); P.face = m.face; } qT.setFromAxisAngle(UPV, m.face); turned = false; }
    M.root.rotation.y = 0; const now = st === 'air' || st === 'ground' || home ? 'free' : st; if (was && was !== now) off.copy(g.quaternion).multiply(q.copy(qT).invert()); was = now; off.slerp(flat, 1 - Math.exp(-dt * 15)); g.quaternion.copy(off).multiply(qT); g.position.copy(P.pos);
    if (P.sitK > 0 && P.sitAt){ const b = P.sitAt, c = cos(b.ang), s = sin(b.ang), v = -(P.pos.x - b.x) * s + (P.pos.z - b.z) * c, w = (P.sitS * (b.hw - .3) - v) * ss(P.sitK); g.position.x -= s * w; g.position.z += c * w; }        // onto the edge
    // the hands, the cloth
    if (P.medB > .3){ r = .22; wr = .3; } G_[0] = G_[1] = r; B_[0] = B_[1] = wr; W_.dt += dt; W_.ground = st === 'ground' && !(P.sitK > 0) && !P.plat ? P.pos.y : undefined;
  };
  // ---- stand still on a branch and you sit down on it, legs hanging over the side; any move gets you up again
  function perch(m){
    const br = P.state === 'ground' && P.plat && P.plat.t === 'b' && hspd() < .8 && !P.med && mode === 'play' && hero.scale.x < 1.3 ? P.plat : null, dt = X.dt; P.stillT = br ? (P.stillT || 0) + dt : 0;
    if (P.stillT > .55 && !P.sitB){ P.sitB = br; const v = -(P.pos.x - br.x) * sin(br.ang) + (P.pos.z - br.z) * cos(br.ang), look = -sin(P.face) * sin(br.ang) + cos(P.face) * cos(br.ang); P.sitS = (br.hw > 1 && abs(v) > .3 ? v : look) < 0 ? -1 : 1; } if (!br) P.sitB = null; P.sitK = cl((P.sitK || 0) + (P.sitB ? dt * 4 : -dt * 8));
    if (P.sitB){ P.sitAt = P.sitB; const to = Math.atan2(-sin(br.ang) * P.sitS, cos(br.ang) * P.sitS); P.face = m.face = norm(m.face + norm(to - m.face) * min(1, dt * 12)); } if (!(P.sitK > 0)) return;
    const k = ss(P.sitK), L = (a, b) => a + (b - a) * k, sw = sin(clock.t * 1.9) * .16; M.body.rotation.set(L(M.body.rotation.x, 0), L(M.body.rotation.y, 0), 0); M.body.position.y = L(M.body.position.y, -.82); M.torso.rotation.set(L(M.torso.rotation.x, .05), L(M.torso.rotation.y, 0), 0);
    for (const j of [0, 1]){ const s = j ? 1 : -1, l = M.legs[j].rotation, a = M.arms[j].rotation; l.set(L(l.x, -1.50), L(l.y, 0), L(l.z, .10 * s)); M.knees[j].rotation.x = L(M.knees[j].rotation.x, 1.42 + sw * s); M.feet[j].rotation.x = L(M.feet[j].rotation.x, .28); a.set(L(a.x, .34), L(a.y, 0), L(a.z, .34 * s)); M.elbows[j].rotation.x = L(M.elbows[j].rotation.x, -.12); } }
  // ---- sage mode: legs crossed, light round you
  function lotus(m, dt){
    X.dt = dt; P.medB = (P.medB || 0) + ((P.med ? 1 : 0) - (P.medB || 0)) * min(1, dt * 7); const k = ss(P.medB), L = (a, b) => a + (b - a) * k, glow = M.wear.glow.value; if (k < .004){ glow.w = 0; return; } const br = sin(clock.t * 1.6) * .012;
    M.body.rotation.set(L(M.body.rotation.x, 0), L(M.body.rotation.y, 0), L(M.body.rotation.z, 0)); M.torso.rotation.set(L(M.torso.rotation.x, .03 + br), L(M.torso.rotation.y, 0), L(M.torso.rotation.z, 0)); M.head.rotation.set(L(M.head.rotation.x, .10), L(M.head.rotation.y, 0), 0);
    for (const j of [0, 1]){ const s = j ? 1 : -1, l = M.legs[j].rotation, a = M.arms[j].rotation; l.set(L(l.x, -1.42), L(l.y, .92 * s), L(l.z, .12 * s)); M.knees[j].rotation.x = L(M.knees[j].rotation.x, 2.36); M.feet[j].rotation.x = L(M.feet[j].rotation.x, .5); a.set(L(a.x, -.62), L(a.y, .25 * s), L(a.z, .34 * s)); M.elbows[j].rotation.x = L(M.elbows[j].rotation.x, -.78); }
    M.body.position.y = L(M.body.position.y, -.84 + br); glow.set(1.0, .50, .10, k * (.26 + .07 * sin(clock.t * 5))); }

  // what motion.js asks of the world
  const beep = (f, d, type, v, f2) => { if (AU.ctx && !AU.muted && v > .01) tone(AU.ctx.currentTime, d, f, f2 || f, v, type); }, hiss = (d, v, f, type, f2) => { if (AU.ctx && !AU.muted && v > .01) nz(AU.ctx.currentTime, d, f, f2 || f, 1, v, type); }; let earth = null;
  X.under = () => P.plat || P.state === 'wall' ? 'wood' : 'grass'; X.foot = v => Feel.step(X.under(), v, hiss, beep);
  Object.assign(W, { sim:() => false, time:() => clock.t, me:() => true, far:() => 0, ground:(x, z) => groundH(x, z), step:(e, v) => { if (mode === 'play' && !paused) X.foot(v); }, dust:(...a) => PX.emit(...a), dirt:() => earth || (earth = [new T.Color(0x6b5136), new T.Color(0x5c8a34)]), gait:{ run:6.5, from:10, to:7.5, walk:.95, stride:1.62, at:9, more:.52 } });
  return X;
})();

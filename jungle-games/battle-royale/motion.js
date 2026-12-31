// JUNGLE GAMES - BATTLE ROYALE: how a body runs, starts, stops, turns, jumps and lands (the designer 2026-12-30: "the player movement ... copy
// paste it like Element Arena. The running especially"). Studied from their videos, made with our own character and our own numbers.
//   facing   the body turns to where it runs; it turns to the crosshair only while it fights or aims. Then the hips follow the feet and the chest the aim
//   run      leaning forward, elbows bent and pumping, shoulders against hips, long strides, the heel kicked up high behind
//   start    low and leaning. stop: a short skid. turns: leaning into them. landing: a deep crouch with the arms wide, then straight on
//   air      up: one knee high, the other leg hanging. down: arms up and wide. second jump: a tucked somersault
// Only looks: speeds are in MOVE (index.html), strikes and dodges in bending.js. Loaded before the game; index.html's animate() calls go() and bending.js plant().
'use strict';
const Motion = (() => {
  const PI = Math.PI, TAU = PI * 2, DEG = PI / 180, cl = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k, ss = t => (t = cl(t, 0, 1), t * t * (3 - 2 * t)), norm = a => Math.atan2(Math.sin(a), Math.cos(a)), rand = (a, b) => a + Math.random() * (b - a);
  // what this file asks of the game it runs in. Single player gives its own answers (../chase/hero.js)
  const OF = { sim:() => SIM, time:() => game.time, me:e => e === player, far:e => e.pos.distanceTo(player.pos), ground:(x, z) => terrainH(x, z), step:(e, v) => Feel.step(under(e), v, noise, tone), dust:(...a) => dust.emit(...a), dirt:() => [C.dirt, C.leaf],
    gait:{ run:4.6, from:5.6, to:1.7, walk:.95, stride:1.50, at:5.5, more:.32 } };   // the run is all there at run m/s, the sprint begins at from and is all there to m/s later. Strides a second: walk to stride at at m/s, more in a sprint
  // one pose = where every joint is. legs: forward, outwards, turned, knee, foot. arms: forward, outwards, turned in, elbow
  const BX = 0, BY = 1, BZ = 2, TX = 3, TY = 4, TZ = 5, HX = 6, HY = 7, LR = 8, LL = 13, AR = 18, AL = 22, N = 26, pose = () => new Float64Array(N);
  const leg = (o, i, x, out, kn, ft = 0, y = 0) => { o[i] = x; o[i + 1] = out; o[i + 2] = y; o[i + 3] = kn; o[i + 4] = ft; }, arm = (o, i, x, out, el, tw = 0) => { o[i] = x; o[i + 1] = out; o[i + 2] = tw; o[i + 3] = el; };
  const blend = (a, b, w) => { if (w > 0) for (let i = 0; i < N; i++) a[i] += (b[i] - a[i]) * w; };

  // ---- one leg through a whole stride, in twelfths: 0 = the foot lands, .38 = it leaves the ground, .67 = heel at its highest, .83 = knee at its highest
  const HIP = [34, 30, 19, 3, -15, -27, -24, -4, 27, 54, 64, 52], KNEE = [14, 38, 54, 40, 20, 24, 72, 122, 134, 112, 68, 27], FOOT = [14, -9, -32, -26, -13, 16, 28, 24, 14, 4, 0, 8], OFF = .38;
  const at = (K, p) => { p = (p - Math.floor(p)) * 12; const i = Math.floor(p), t = p - i, a = K[(i + 11) % 12], b = K[i % 12], c = K[(i + 1) % 12], d = K[(i + 2) % 12]; return (b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))) * DEG; };
  // the faster, the shorter a foot is on the ground: down = the part of a stride it stands. The keys above are for .38
  const down = (A, S) => mix(OFF, .27 - .05 * S, A), warp = (p, q) => { p -= Math.floor(p); return p < q ? p / q * OFF : OFF + (p - q) / (1 - q) * (1 - OFF); };
  const swing = (p, A, S) => at(HIP, p) * A * (1 + .14 * S), bend = (p, A, S) => mix(.12, at(KNEE, p) * (1 + .05 * S), Math.pow(A, 1.2)), roll = (p, A) => at(FOOT, p) * A;
  /** how high the hips are over the lowest point of that foot, less than standing straight */
  function reach(p, A, S){ const a = -swing(p, A, S), s = a + bend(p, A, S), f = s + roll(p, A); return 1.0 - (.462 * Math.cos(a) + .447 * Math.cos(s) + .090 * Math.cos(f) + Math.max(-.085 * Math.sin(f), .20 * Math.sin(f))); }

  const st = e => e.mo || (e.mo = { face:e.yaw, ph:Math.random(), v0:0, acc:0, tr:0, hip:0, back:false, hot:0, turn:false, air:0, airT:0, vy:0, land:0, landK:0, lead:1, skid:0, A:0, S:0, fly:-9, lift:0, P:pose(), first:true, step:0 });
  const run = pose(), up = pose(), dn = pose(), low = pose(), sk = pose(), T = pose();

  // ---- the poses
  function running(o, m, A, S, t, hot){
    const p = m.ph, c = Math.cos(TAU * (p - .42)), h = m.hip, d = m.back ? -.35 : 1, pel = (.08 + .06 * S) * A * d, still = 1 - A, br = Math.sin(t * 1.9 + m.v1) * still;
    o[BX] = pel; o[BY] = h * .6 + .13 * A * Math.cos(TAU * (p - .87)); o[BZ] = .035 * A * Math.sin(TAU * p);
    o[TX] = ((.30 + .24 * S) * (hot ? .55 : 1) * d) * A + .02 * br + .03 * still; o[TY] = -h * .6 + (.13 + .20) * A * c; o[TZ] = 0; o[HX] = -(o[BX] + o[TX]) * .75 - .02 * br; o[HY] = -.22 * A * c;
    // legs: standing = feet a little apart, the left one half a step ahead
    const dn_ = down(A, S); for (const [i, q, x] of [[LR, warp(p, dn_), .06], [LL, warp(p + .5, dn_), -.10]]) leg(o, i, mix(x, -swing(q, 1, S), A) - pel, mix(.07, .015, A), mix(i === LL ? .16 : .08, bend(q, 1, S), Math.pow(A, 1.1)), mix(-x - (i === LL ? .16 : .08), roll(q, 1), A), h * .4);
    // arms: elbows at a right angle, pumping against the legs
    const w = (.80 + .22 * S) * A; for (const [i, k] of [[AR, c], [AL, -c]]) arm(o, i, mix(.04 + .015 * br, -.02 - w * k - .10 * S, A), mix(.15, .17 + .05 * S, A), mix(-.42, -1.52 - .34 * k, A), mix(.25, .42, A));
  }
  function rising(o, m){ const R = m.lead > 0; leg(o, R ? LR : LL, -1.45, .05, 1.75, .35); leg(o, R ? LL : LR, .30, .04, .55, .55); arm(o, R ? AL : AR, -.95, .38, -1.25, .35); arm(o, R ? AR : AL, .35, .62, -.95, .2); o[BX] = .04; o[TX] = .10; o[HX] = -.12; o[TY] = R ? -.18 : .18; }
  function falling(o, m, t){ const q = Math.sin(t * 11 + m.v1) * .07, R = m.lead > 0; leg(o, R ? LR : LL, -.78, .12, 1.18, .30); leg(o, R ? LL : LR, -.18, .14, .78, .35); arm(o, AR, -.45 + q, 2.02, -.70, 0); arm(o, AL, -.45 - q, 2.02, -.70, 0); o[BX] = .02; o[TX] = .16; o[HX] = .06; o[TY] = 0; }
  function crouched(o){ leg(o, LR, -1.42, .24, 2.12, -.86); leg(o, LL, -1.12, .26, 1.94, -.90); arm(o, AR, -.22, 1.02, -.55, .1); arm(o, AL, -.42, 1.02, -.55, .1); o[BX] = .16; o[TX] = .46; o[HX] = -.42; }
  function skidding(o, m){ const R = m.lead > 0; leg(o, R ? LR : LL, -.92, .06, .34, -.06); leg(o, R ? LL : LR, -.42, .10, 1.42, -.50); arm(o, AR, -.35, .72, -.75, .1); arm(o, AL, -.35, .72, -.75, .1); o[BX] = -.14; o[TX] = -.04; o[HX] = .12; }
  function swimming(o, m, A, t){ const a = TAU * m.ph; for (const [i, q] of [[AR, a], [AL, a + PI]]) arm(o, i, mix(-.5, -1.55 + 1.45 * Math.cos(q), A), mix(.95 + .2 * Math.sin(t * 3), .30 + .22 * Math.sin(q), A), mix(-.7, -.25 - .75 * Math.max(0, Math.sin(q)), A), .1); for (const [i, q] of [[LR, a * 2], [LL, a * 2 + PI]]) leg(o, i, .1 + .34 * Math.sin(q), .05, .35 + .25 * Math.cos(q), .5); o[BX] = .30 * A; o[TX] = .30 * A; o[HX] = -.45 * A; o[BY] = o[TY] = 0; }

  function put(M, P){
    M.body.rotation.set(P[BX], P[BY], P[BZ]); M.torso.rotation.set(P[TX], P[TY], P[TZ]); M.head.rotation.set(P[HX], P[HY], 0);
    for (const [i, j, s] of [[LR, 0, -1], [LL, 1, 1]]){ M.legs[j].rotation.set(P[i], P[i + 2], P[i + 1] * s); M.knees[j].rotation.x = P[i + 3]; M.feet[j].rotation.x = P[i + 4]; }
    for (const [i, j, s] of [[AR, 0, -1], [AL, 1, 1]]){ M.arms[j].rotation.set(P[i], -P[i + 2] * s, P[i + 1] * s); M.elbows[j].rotation.x = P[i + 3]; }
  }

  // ---- what the arms do with something in the hands. aim = the arm points where you look, however far the body leans
  const LEAN = M => M.body.rotation.x + M.torso.rotation.x, set = (M, j, x, z, el) => { M.arms[j].rotation.set(x, 0, z); M.elbows[j].rotation.x = el; };
  function hands(e, M, m, chop){
    const L = LEAN(M), aim = -1.5 - e.pitch * .8 - L, W = e.wpn ? WPN[e.wpn.id] : null, kz = e.kz && e.kz.t > 0, held = W && M.wpns[e.wpn.id];
    if (held) held.rotation.x = W.kind === 'melee' ? e.swingT > 0 ? 1.15 : .35 : W.kind === 'bow' ? .45 : e.swingT > 0 ? 1.3 : -1.1;
    if (kz){ blade(e, M, m, aim); return; }
    if (chop){ const k = 1 - e.chopT / CHOP_T, w = k < .45 ? mix(-1.1, -2.7, ss(k / .45)) : mix(-2.7, -.75, ss((k - .45) / .25)); set(M, 0, w, -.1, -.22); M.torso.rotation.x = k < .45 ? -.08 : .32; M.torso.rotation.y = k < .45 ? -.2 : .25; }
    else if (e.atkAnim > 0) set(M, 0, aim, 0, -.07);
    if (!W) return;
    if (W.kind === 'bow' && e.drawT > 0){ const k = e.drawT / W.draw; set(M, 1, aim, .15, -.05); held.rotation.x = -e.pitch * .8 - L - aim + .05; set(M, 0, aim, -.22 - k * .42, -.40 - 1.55 * k); }
    else if (e.swingT > 0){ const k = 1 - e.swingT / .25; if (W.kind === 'melee'){ set(M, 1, mix(-2.5, -.5, ss(k * 1.25)) - L * .5, mix(.75, -.75, ss(k * 1.25)), -.16); M.torso.rotation.y += mix(.35, -.45, ss(k * 1.25)); } else { set(M, 1, aim, 0, mix(-.9, -.05, ss(k * 3))); M.torso.rotation.y -= .25 * (1 - k); } }
    else if (W.kind === 'melee'){ const x = M.arms[1].rotation.x; set(M, 1, .22 + x * .34, .20, -.95); }
  }
  // the five Kaizen strikes, the dash and the plunge: the sword is in the left hand
  function blade(e, M, m, aim){
    const s = e.kzc, t = cl(1 - e.kz.t / .3, 0, 1), k = ss(t * 1.35), arc = !s ? 'r' : s.plunge ? 'down' : s.dashT > 0 ? 'dash' : KZ_CHAIN[(s.step + KZ_CHAIN.length - 1) % KZ_CHAIN.length].arc; e.kz.hand.rotation.x = 1.15; const tw = v => { M.torso.rotation.y += v; };
    if (arc === 'r'){ set(M, 1, aim, mix(1.35, -.95, k), -.12); tw(mix(.45, -.55, k)); } else if (arc === 'l'){ set(M, 1, aim, mix(-.95, 1.35, k), -.12); tw(mix(-.55, .45, k)); }
    else if (arc === 'up'){ set(M, 1, mix(-.1, -2.75, k), .1, -.14); M.torso.rotation.x += mix(.35, -.25, k); } else if (arc === 'spin'){ set(M, 1, aim, 1.15, -.08); set(M, 0, .3, -1.1, -.4); m.spin = ss(t) * TAU; }
    else if (arc === 'down'){ set(M, 1, -2.4, -.25, -.2); set(M, 0, -2.4, .25, -.2); M.torso.rotation.x += .3; } else { set(M, 1, aim, -.12, mix(-1.7, -.03, ss(t * 2.4))); set(M, 0, .8, -.35, -.9); tw(mix(.2, -.6, k)); }
  }

  /** every step for somebody on their feet, in the water or in a jump (not on a vine, a trunk, a glider or sitting: index.html) */
  function go(e, dt, M, chop){
    const m = st(e), sp = Math.hypot(e.vel.x, e.vel.z), g = e.onGround, b = e.bend, t = OF.time(); if (m.v1 === undefined) m.v1 = e.pos.x % 6;
    // where the body faces
    const roll = b && (b.dodT > 0 || b.tumT > 0), hot = !!(e.in.aim || b && (b.mv || b.pend || b.ctrT > 0 || b.hold > 0 || b.aim) || e.atkAnim > 0 || e.swingT > 0 || e.drawT > 0 || e.kz && e.kz.t > 0 || chop); if (hot) m.hot = .5; else m.hot -= dt;
    const fight = m.hot > 0, go_ = sp > (g ? 1.4 : 3), vd = Math.atan2(e.vel.x, e.vel.z), off = norm(e.yaw - m.face); if (go_ || fight) m.turn = false; else if (Math.abs(off) > 1.15) m.turn = true; else if (Math.abs(off) < .08) m.turn = false;
    if (dt > 0 && !roll){ const d = norm((fight || m.turn ? e.yaw : go_ ? vd : m.face) - m.face), k = d * (1 - Math.exp(-dt * (fight ? 22 : m.turn ? 6 : 12))); m.face = norm(m.face + k); m.tr += (k / dt - m.tr) * Math.min(1, dt * 12); }
    M.root.rotation.y = m.face; if (OF.sim()) return;
    // how fast, and how that changes
    if (dt > 0){ m.acc += (cl((sp - m.v0) / dt, -160, 160) - m.acc) * Math.min(1, dt * 16); m.v0 = sp; }
    const rel = norm(vd - m.face), wide = go_ && fight ? Math.abs(rel) : 0; if (wide > 1.9) m.back = true; else if (wide < 1.35) m.back = false;
    const want = go_ && fight ? cl(m.back ? norm(rel - PI) : rel, -1.25, 1.25) : 0; m.hip += (want - m.hip) * Math.min(1, dt * 14);
    const stepping = m.turn && g ? .34 : 0; m.A += (Math.max(stepping, cl(sp / OF.gait.run, 0, 1)) - m.A) * Math.min(1, dt * 18); m.S += (cl((sp - OF.gait.from) / OF.gait.to, 0, 1) - m.S) * Math.min(1, dt * 8); const A = m.A, S = m.S;
    const old = m.ph; m.ph += dt * (e.swim ? .5 + sp * .05 : sp > .4 || stepping ? (mix(OF.gait.walk, OF.gait.stride, cl(sp / OF.gait.at, 0, 1)) + OF.gait.more * S) * (e.pace || 1) : 0) * (m.back ? -1 : 1); if (m.ph >= 1 || m.ph < 0) m.ph -= Math.floor(m.ph);

    // off the ground, and back on it
    if (!g && !e.swim){ if (m.airT === 0) m.lead = m.ph < .5 ? 1 : -1; m.airT += dt; m.vy = e.vel.y; } else { if (m.airT > .16 && g && dt > 0){ m.landK = cl((-m.vy - 1) / 12, 0, 1); m.land = .32; } if (dt > 0) m.airT = 0; } if (m.land > 0) m.land -= dt;
    m.air += ((g || e.swim ? 0 : 1) - m.air) * Math.min(1, dt * (g ? 26 : 15));
    const P = T; running(P, m, A, S, t, fight);
    // starting: lower and further forward. turning: into the bend. looking round while standing or running
    const s0 = cl(m.acc / 95, 0, 1) * (1 - S * .6) * (g ? 1 : 0); P[TX] += s0 * .26 * (m.back ? -1 : 1); P[BX] += s0 * .07; P[LR] -= s0 * .12; P[LL] -= s0 * .12; P[LR + 3] += s0 * .22; P[LL + 3] += s0 * .22;
    const bank = cl(-m.tr * .052, -.34, .34) * cl(sp / 8, 0, 1) * (fight ? .4 : 1); P[BZ] += bank; P[TZ] += bank * .35;
    const see = fight ? 0 : cl(off, -1.2, 1.2) * ss((2.7 - Math.abs(off)) / .7); P[HY] += see * .55; P[TY] += see * (.12 + .26 * (1 - A)); P[HX] -= e.pitch * (fight ? .45 : .30) * (fight ? 1 : ss((2.7 - Math.abs(off)) / .7));
    if (e.swim){ swimming(low, m, cl(sp / 3, 0, 1), t); low[HY] = P[HY]; blend(P, low, 1); }
    m.skid += ((g && !fight && !(m.land > 0) ? cl((-m.acc - 28) / 45, 0, 1) * cl((sp - 1.5) / 4, 0, 1) : 0) - m.skid) * Math.min(1, dt * (m.skid > .4 ? 7 : 22)); if (m.skid > .02){ for (let i = 0; i < N; i++) sk[i] = P[i]; skidding(sk, m); blend(P, sk, m.skid); } else if (g && A > .3) m.lead = m.ph < .5 ? 1 : -1;
    if (m.air > .01){ for (let i = 0; i < N; i++) up[i] = dn[i] = P[i]; rising(up, m); falling(dn, m, t); blend(up, dn, ss((4 - e.vel.y) / 11)); if (fight) for (let i = BY; i < LR; i++) if (i !== BZ) up[i] = mix(up[i], P[i], .5); blend(P, up, m.air); }
    if (m.land > 0 && g){ const u = 1 - m.land / .32, w = (u < .22 ? ss(u / .22) : 1 - ss((u - .22) / .78)) * m.landK * (1 - .42 * cl(sp / 9, 0, 1)); for (let i = 0; i < N; i++) low[i] = P[i]; crouched(low); blend(P, low, w); }
    // nothing jumps from one pose to the next
    const Q = m.P; if (m.first){ m.first = false; Q.set(P); } else { const a = 1 - Math.exp(-dt * 70), c = 1 - Math.exp(-dt * 38); for (let i = 0; i < N; i++) Q[i] += (P[i] - Q[i]) * (i >= LR && i < AR ? a : c); }
    put(M, Q); m.spin = 0; hands(e, M, m, chop); if (m.spin) M.body.rotation.y += m.spin;

    // height: between two steps both feet are off the ground
    const q = (m.ph % .5 + .5) % .5, D = down(A, S); m.fly = -9; m.lift = 0; if (g && A > .5 && q > D && m.skid < .3 && !(m.land > .1 && m.landK > .3)){ const u = (q - D) / (.5 - D), a = -reach(OFF, A, S), c = -reach(0, A, S); m.fly = mix(a, c, u) + (.045 + .04 * S) * A * Math.sin(PI * u); }
    // a step up or down (a wall, a branch, a stone) is climbed, not jumped to
    if (dt > 0){ const dy = e.pos.y - (m.y0 === undefined ? e.pos.y : m.y0), slope = Math.max(.05, sp * dt * 1.1); m.y0 = e.pos.y; if (g && m.g0 && Math.abs(dy) > slope && Math.abs(dy) < 1.2) m.off = cl((m.off || 0) - dy, -.8, .8); m.g0 = g; m.off = (m.off || 0) * Math.exp(-dt * (g ? 15 : 30)); if (Math.abs(m.off) < .002) m.off = 0; } M.root.position.y += m.off || 0;
    if (e.swim) M.body.position.y = -.25;
    // the second jump: a tucked somersault that opens up
    if (e.flipT > 0 && !g && !(b && (b.dodT > 0 || b.tumT > 0 || b.slam))){ const p = 1 - e.flipT / .5, k = Math.sin(PI * cl(p * 1.12, 0, 1)), a = (1 - Math.pow(1 - p, 1.6)) * TAU; for (const j of [0, 1]){ const s = j ? 1 : -1; M.legs[j].rotation.x = mix(M.legs[j].rotation.x, -1.95, k); M.knees[j].rotation.x = mix(M.knees[j].rotation.x, 2.2, k); M.arms[j].rotation.x = mix(M.arms[j].rotation.x, -1.25, k); M.arms[j].rotation.z = mix(M.arms[j].rotation.z, .12 * s, k); M.elbows[j].rotation.x = mix(M.elbows[j].rotation.x, -1.75, k); } M.torso.rotation.x = mix(M.torso.rotation.x, .55, k); M.body.rotation.set(a, 0, 0); M.body.position.set(0, .95 - .95 * Math.cos(a), -.95 * Math.sin(a)); m.turned = true; } else m.turned = false;

    // earth thrown up by the feet
    if (g && dt > 0 && !e.br && Math.abs(e.pos.x - camera.position.x) + Math.abs(e.pos.z - camera.position.z) < 45){ const f0 = Math.floor(old * 2), f1 = Math.floor(m.ph * 2); if (A > .25 && f0 !== f1 && e.model.root.visible){ const d = OF.me(e) ? 0 : OF.far(e); if (d < 22) OF.step(e, (.16 + .16 * A + .16 * S) * (d ? .8 * (1 - d / 22) : 1)); } if (A > .8 && f0 !== f1 || m.skid > .35 && Math.random() < dt * 34){ const r = f1 ? 1 : -1, cx = Math.cos(m.face), sx = Math.sin(m.face), x = e.pos.x + cx * .13 * r + sx * .25, z = e.pos.z - sx * .13 * r + cx * .25, k = m.skid > .35 ? 1 : -.35; const [D1, D2] = OF.dirt(); for (let i = 0; i < (S > .4 ? 4 : 2); i++) OF.dust(x, e.pos.y + .06, z, e.vel.x * .22 * k + rand(-.8, .8), rand(.6, 1.9), e.vel.z * .22 * k + rand(-.8, .8), i % 3 ? D1 : D2, rand(.07, .15), rand(.25, .45), 9); } }
  }

  // ---- the feet touch the ground, whatever the pose is: the lowest point of the two boots is put on it
  const m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), HEEL = [-.090, -.085], TOE = [-.090, .20];
  // One leg made longer or shorter by d: hip and knee turn, the sole keeps its tilt. Used to put each foot on its own bit of ground
  const TH = .462, SH = .447; function raise(M, j, d, tilt){ const L = M.legs[j].rotation, K = M.knees[j].rotation, F = M.feet[j].rotation, k = K.x, D = Math.sqrt(TH * TH + SH * SH + 2 * TH * SH * Math.cos(k)), D2 = cl(D - d, .30, TH + SH - .002), k2 = Math.acos(cl((D2 * D2 - TH * TH - SH * SH) / (2 * TH * SH), -1, 1)), off = (kn, DD) => Math.asin(cl(SH * Math.sin(kn) / DD, -1, 1)), dh = off(k, D) - off(k2, D2); L.x += dh; K.x = k2; F.x += -dh - (k2 - k) + tilt; }
  function plant(e, M, soles = 0){
    const m = st(e); if (OF.sim() || !e.onGround || e.swim || m.turned) return; if (soles > 0) for (let j = 0; j < 2; j++) M.feet[j].rotation.x = mix(M.feet[j].rotation.x, cl(-(M.body.rotation.x + M.legs[j].rotation.x + M.knees[j].rotation.x), -.9, .6), soles);
    // standing or walking on a slope: one knee bends more, the soles lie on the ground
    const still = cl(1.35 - m.A * 1.6, 0, 1); let sink = 0; if (still > 0 && !e.br && e.pos.y - OF.ground(e.pos.x, e.pos.z) < .06){ const f = m.face, s = Math.sin(f), c = Math.cos(f), h = [], W = [.13, -.13]; for (let j = 0; j < 2; j++){ const z = -Math.sin(M.legs[j].rotation.x + M.body.rotation.x) * .55, x0 = -W[j]; h[j] = (OF.ground(e.pos.x + c * x0 + s * z, e.pos.z - s * x0 + c * z) - e.pos.y) * still; } const g = (OF.ground(e.pos.x + s * .2, e.pos.z + c * .2) - OF.ground(e.pos.x - s * .2, e.pos.z - c * .2)) / .4, lo = Math.min(h[0], h[1]); if (Math.abs(h[0] - h[1]) > .004 || Math.abs(g) > .02){ const t = -Math.atan(g) * still; for (let j = 0; j < 2; j++) raise(M, j, cl(h[j] - lo, 0, .34), cl(t, -.5, .5)); sink = lo; } }
    let lo = 9; M.body.updateMatrix(); for (let j = 0; j < 2; j++){ M.legs[j].updateMatrix(); M.knees[j].updateMatrix(); M.feet[j].updateMatrix(); m1.multiplyMatrices(M.body.matrix, M.legs[j].matrix); m2.multiplyMatrices(m1, M.knees[j].matrix); m1.multiplyMatrices(m2, M.feet[j].matrix); const E = m1.elements; for (const [y, z] of [HEEL, TOE]) lo = Math.min(lo, E[5] * y + E[9] * z + E[13]); }
    const y = M.body.position.y; M.body.position.y = Math.max(y - lo, m.fly) + m.lift + sink;
  }
  /** a pose made after plant(): the lower of the two feet back on the ground, the soles flat by k */
  function settle(M, k){ let lo = 9; for (let j = 0; j < 2; j++) M.feet[j].rotation.x = mix(M.feet[j].rotation.x, cl(-(M.body.rotation.x + M.legs[j].rotation.x + M.knees[j].rotation.x), -.9, .6), k); M.body.updateMatrix(); for (let j = 0; j < 2; j++){ M.legs[j].updateMatrix(); M.knees[j].updateMatrix(); M.feet[j].updateMatrix(); m1.multiplyMatrices(M.body.matrix, M.legs[j].matrix); m2.multiplyMatrices(m1, M.knees[j].matrix); m1.multiplyMatrices(m2, M.feet[j].matrix); const E = m1.elements; for (const [y, z] of [HEEL, TOE]) lo = Math.min(lo, E[5] * y + E[9] * z + E[13]); } M.body.position.y -= lo * k; }
  /** everything this file turns, straight again: for the poses that are made somewhere else */
  function flat(M){ M.torso.rotation.set(0, 0, 0); for (let j = 0; j < 2; j++){ M.feet[j].rotation.x = 0; M.legs[j].rotation.y = M.legs[j].rotation.z = 0; M.arms[j].rotation.y = 0; } }
  /** the way the body faces while it hangs, glides or sits: the way you look */
  function follow(e, dt){ const m = st(e); m.face = norm(m.face + norm(e.yaw - m.face) * (1 - Math.exp(-dt * 16))); m.airT = e.onGround ? 0 : .1; m.vy = e.vel.y; m.fly = -9; m.lift = 0; m.first = true; return m.face; }
  const setUp = M => { for (const l of M.legs) l.rotation.order = 'YXZ'; for (const a of M.arms) a.rotation.order = 'XZY'; return M; };
  return { world:OF, keys:{ BX, BY, BZ, TX, TY, TZ, HX, HY, LR, LL, AR, AL }, leg, arm, go, plant, settle, put, pose, flat, follow, setUp, st, face:e => st(e).face, lean:LEAN };
})();

// NINJA WRLD - weapon animation (the designer 2026-12-14: "the spear is held, but the attacks still look like hand strikes").
// Every weapon has its OWN animation set. A pose is: where the right palm is (relative to the chest, in his own frame:
// +x = his LEFT, +y up, +z forward), which way the weapon points, spine twist / lean and a lunge step. Both arms are
// solved with two-bone IK onto the weapon's grip, so the hands stay on the shaft / hilt in every frame, and the weapon
// itself is placed from the pose (never from the forearm line any more).
//   SPEAR   two hands on the shaft, rear hand at the hip: THRUST · HIGH THRUST · LOW SWEEP (longest reach)
//   SWORD   one hand, the other guards the chest: DIAGONAL CUT · BACKCUT · TWO-HAND OVERHEAD CHOP
//   KATANA  two hands on the hilt, chudan guard: DRAW CUT (from the left hip) · KESA CUT · THRUST
//   PISTOL  low ready · two-hand aim · recoil kick · reload (magazine out, new one in, rack)
// Guard / block stances are per weapon too. Loaded after hero.js (needs aimDir/turnBone/L/AY/AX/MOVES/POSES).
'use strict';
(function(){
  const W = window.Weapons = {};
  const V3 = THREE.Vector3, v = () => new V3();
  const _s = v(), _e = v(), _w = v(), _t = v(), _d = v(), _p = v(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _q4 = new THREE.Quaternion();
  const ss = u => u*u*(3 - 2*u);

  // ---------- poses (keyframes). R = right palm, D = weapon direction, L = left palm (one-handed weapons only)
  const G = {
    spear:  {R:[-0.20, -0.30, 0.12], D:[0.02, 0.10, 1], tw:-0.35, lean:0.06},
    katana: {R:[-0.02, -0.30, 0.32], D:[0, 0.70, 0.72], tw:0, lean:0.04},
    sword:  {R:[-0.22, -0.20, 0.30], D:[0.15, 0.60, 0.78], L:[0.20, -0.08, 0.26], tw:-0.12, lean:0.04},
  };
  const BLOCK = {
    spear:  {R:[-0.25, 0.05, 0.22], D:[1, 0.15, 0.08], tw:0, lean:-0.04},
    katana: {R:[-0.12, 0.10, 0.30], D:[0.85, 0.45, 0.15], tw:0.1, lean:-0.04},
    sword:  {R:[-0.20, 0.05, 0.30], D:[0.75, 0.60, 0.20], L:[0.16, 0.0, 0.30], tw:0, lean:-0.04},
  };
  const K = (t, o) => Object.assign({t}, o);
  const MV = {
    spear:{dur:1.25, cost:22, stance:'ready', label:'SPEAR · THRUST · HIGH THRUST · SWEEP', hits:[0.2, 0.5, 0.85],
      segs:[['thrust', 0, 0.3], ['thrust', 0.3, 0.62], ['slashR', 0.62, 1]], keys:[
      K(0.00, G.spear),
      K(0.10, {R:[-0.24, -0.28, -0.06], D:[0.02, 0.08, 1], tw:-0.48, lean:0.02}),
      K(0.20, {R:[-0.06, -0.18, 0.50], D:[0, 0.03, 1], tw:0.12, lean:0.22, lu:0.24}),
      K(0.32, {R:[-0.20, -0.28, 0.10], D:[0.02, 0.10, 1], tw:-0.35, lean:0.06, lu:0.05}),
      K(0.40, {R:[-0.25, -0.24, -0.06], D:[0.02, 0.16, 1], tw:-0.5, lean:0.02}),
      K(0.50, {R:[-0.05, -0.06, 0.52], D:[0, 0.14, 1], tw:0.15, lean:0.2, lu:0.26}),
      K(0.64, {R:[0.15, -0.25, 0.15], D:[-0.80, 0.0, 0.60], tw:0.6, lean:0.12, lu:0.05}),
      K(0.85, {R:[-0.15, -0.27, 0.15], D:[0.80, -0.06, 0.60], tw:-0.6, lean:0.18, lu:0.12}),
      K(1.00, G.spear)]},
    katana:{dur:1.1, cost:22, stance:'ready', label:'KATANA · DRAW CUT · KESA · THRUST', hits:[0.22, 0.55, 0.85],
      segs:[['slashR', 0, 0.32], ['slashR', 0.3, 0.7], ['thrust', 0.68, 1]], keys:[
      K(0.00, G.katana),
      K(0.09, {R:[0.13, -0.36, 0.10], D:[0.55, -0.05, -0.85], tw:-0.55, lean:0.05}),      // hand on the hilt at the left hip
      K(0.15, {R:[0.06, -0.26, 0.34], D:[0.60, 0.0, 0.80], tw:-0.2, lean:0.1, lu:0.08}),
      K(0.22, {R:[-0.30, -0.12, 0.40], D:[-0.85, 0.10, 0.50], tw:0.55, lean:0.14, lu:0.16}), // draw cut, flat across
      K(0.34, {R:[-0.18, 0.18, 0.12], D:[-0.25, 0.90, -0.35], tw:0.28, lean:-0.06}),       // over the right shoulder
      K(0.55, {R:[0.15, -0.35, 0.35], D:[0.55, -0.55, 0.62], tw:-0.35, lean:0.26, lu:0.16}), // kesa: shoulder to opposite hip
      K(0.68, {R:[0, -0.28, 0.28], D:[0, 0.40, 0.90], tw:-0.1, lean:0.06}),
      K(0.75, {R:[-0.02, -0.25, 0.10], D:[0, 0.12, 1], tw:0, lean:0.02}),
      K(0.85, {R:[0, -0.14, 0.52], D:[0, 0.05, 1], tw:0, lean:0.22, lu:0.3}),               // thrust
      K(1.00, G.katana)]},
    sword:{dur:1.2, cost:22, stance:'ready', label:'SWORD · CUT · BACKCUT · OVERHEAD', hits:[0.24, 0.55, 0.88],
      segs:[['slashR', 0, 0.36], ['slashL', 0.36, 0.7], ['overhead', 0.7, 1]], keys:[
      K(0.00, G.sword),
      K(0.12, {R:[-0.32, 0.15, 0.0], D:[-0.35, 0.75, -0.55], L:[0.25, -0.05, 0.30], tw:0.38, lean:-0.04}),
      K(0.24, {R:[0.12, -0.30, 0.42], D:[0.60, -0.45, 0.65], L:[0.28, -0.15, 0.10], tw:-0.38, lean:0.22, lu:0.15}),
      K(0.40, {R:[0.18, -0.15, 0.25], D:[0.85, 0.10, 0.30], L:[0.30, -0.15, 0.0], tw:-0.46, lean:0.08}),
      K(0.55, {R:[-0.35, -0.05, 0.35], D:[-0.85, 0.10, 0.45], L:[0.25, -0.10, 0.20], tw:0.46, lean:0.12, lu:0.1}),
      K(0.70, {R:[-0.08, 0.32, 0.05], D:[0, 0.75, -0.65], L:[-0.03, 0.27, 0.05], tw:0, lean:-0.1}),
      K(0.88, {R:[-0.05, -0.28, 0.48], D:[0, -0.50, 0.86], L:[0.0, -0.30, 0.42], tw:0, lean:0.3, lu:0.2}),
      K(1.00, G.sword)]},
  };
  // grip geometry of each model (arsenal.js builds them along +Z): where the RIGHT palm sits on it, and the left
  const GRIP = {spear:{r:-0.25, l:0.25}, katana:{r:0.07, l:-0.08}, sword:{r:0, l:null}};

  // ---------- IK ----------
  function aimWorld(h, bone, child, dir, w){
    const b = h.bones[bone], c = h.bones[child]; if (!b || !c || w <= 0.001) return;
    const bp = b.getWorldPosition(_s), cp = c.getWorldPosition(_e);
    const cur = _w.subVectors(cp, bp).normalize(), tgt = _t.copy(dir).normalize();
    _q.setFromUnitVectors(cur, tgt); _q2.identity().slerp(_q, Math.min(1, w));
    const bw = b.getWorldQuaternion(_q3), pw = b.parent.getWorldQuaternion(_q4).invert();
    b.quaternion.copy(pw.multiply(_q2.multiply(bw))); b.updateMatrixWorld(true);
  }
  const S0 = v(), E0 = v(), H0 = v(), Tg = v(), dirST = v(), pole = v(), elb = v();
  function ik(h, side, palm, poleDir, w = 1){
    const A = h.bones[side + 'Arm'], B = h.bones[side + 'ForeArm'], C = h.bones[side + 'Hand']; if (!A || !B || !C) return;
    A.getWorldPosition(S0); B.getWorldPosition(E0); C.getWorldPosition(H0);
    const l1 = S0.distanceTo(E0), l2 = E0.distanceTo(H0);
    Tg.copy(palm).addScaledVector(dirST.subVectors(palm, S0).normalize(), -0.07);      // the wrist sits a palm short of the grip
    dirST.subVectors(Tg, S0); let d = dirST.length(); dirST.normalize();
    d = Math.max(0.05, Math.min(d, (l1 + l2)*0.995));
    const a = (l1*l1 - l2*l2 + d*d)/(2*d), hh = Math.sqrt(Math.max(0, l1*l1 - a*a));
    pole.copy(poleDir).addScaledVector(dirST, -poleDir.dot(dirST)); if (pole.lengthSq() < 1e-6) pole.set(0, -1, 0); pole.normalize();
    elb.copy(S0).addScaledVector(dirST, a).addScaledVector(pole, hh);
    aimWorld(h, side + 'Arm', side + 'ForeArm', _d.subVectors(elb, S0), w);
    B.getWorldPosition(E0); Tg.copy(S0).addScaledVector(dirST, d);
    aimWorld(h, side + 'ForeArm', side + 'Hand', _d.subVectors(Tg, E0), w);
  }
  // his own frame -> world
  const chest = v(), qY = new THREE.Quaternion();
  function frame(h){ (h.bones.Spine2 || h.bones.Spine1).getWorldPosition(chest); h.g.getWorldQuaternion(qY); }
  const toW = (a, out, isDir) => { out.set(a[0], a[1], a[2]).applyQuaternion(qY); if (!isDir) out.add(chest); return out; };
  const RP = v(), DW = v(), LP = v(), pR = v(), pL = v(), palmOut = v();
  function palmOf(h, side, out){
    const hd = h.bones[side + 'Hand'].getWorldPosition(out), fa = h.bones[side + 'ForeArm'].getWorldPosition(_p);
    return out.addScaledVector(_d.subVectors(out, fa).normalize(), 0.07);
  }

  // apply one pose: body first (twist / lean / lunge), then both arms onto the grip, then record where the weapon goes
  function pose(h, kind, P){
    if (!h || !h.bones) return;
    if (P.tw) turnBone(h, 'Spine', AY, P.tw*0.7), turnBone(h, 'Spine1', AY, P.tw*0.3);
    if (P.lean) turnBone(h, 'Spine', AX, P.lean);
    if (h.inner) h.inner.position.z = P.lu || 0;
    h.g.updateMatrixWorld(true); frame(h);
    toW(P.R, RP); toW(P.D, DW, true).normalize();
    toW([-0.55, -0.75, -0.15], pR, true); toW([0.55, -0.75, -0.15], pL, true);
    ik(h, 'Right', RP, pR);
    const g = GRIP[kind] || GRIP.sword;
    if (g.l != null) LP.copy(RP).addScaledVector(DW, g.l - g.r); else toW(P.L || [0.2, -0.08, 0.26], LP);
    ik(h, 'Left', LP, pL);
    palmOf(h, 'Right', palmOut);
    h.wset = {pos:palmOut.clone().addScaledVector(DW, -g.r), dir:DW.clone()};
    h.wlunge = true;
  }
  function lerpPose(a, b, u){
    const o = {}, m = (x, y) => x == null && y == null ? null : [0, 1, 2].map(i => (x || y)[i] + ((y || x)[i] - (x || y)[i])*u);
    o.R = m(a.R, b.R); o.D = m(a.D, b.D); o.L = (a.L || b.L) ? m(a.L, b.L) : null;
    o.tw = (a.tw || 0) + ((b.tw || 0) - (a.tw || 0))*u; o.lean = (a.lean || 0) + ((b.lean || 0) - (a.lean || 0))*u; o.lu = (a.lu || 0) + ((b.lu || 0) - (a.lu || 0))*u;
    return o;
  }
  function sample(keys, f){
    let i = 0; while (i < keys.length - 2 && f > keys[i + 1].t) i++;
    const a = keys[i], b = keys[i + 1], u = ss(Math.max(0, Math.min(1, (f - a.t)/Math.max(1e-4, b.t - a.t))));
    return lerpPose(a, b, u);
  }
  const kindOf = h => h && h.kit && h.kit.katana ? h.kit.bladeKind : null;

  // ---------- public ----------
  W.apply = function(h, name, f){ const M = MOVES[name]; if (M && M.keys) pose(h, name, sample(M.keys, f)); };
  W.guard = function(h, block){ const k = kindOf(h); if (k) pose(h, k, (block ? BLOCK : G)[k]); };
  W.windup = function(h, name, k){ const M = MOVES[name]; if (M && M.keys) pose(h, name, sample(M.keys, M.keys[1].t*Math.max(0, Math.min(1, k)))); };
  W.endFrame = function(h){ if (!h.wset && h.wlunge && h.inner){ h.inner.position.z = 0; h.wlunge = false; } };
  // pistol: mode 'ready' | 'aim' | 'reload'. aim uses his pitch; rec 0..1 = recoil kick; u = reload progress
  W.gun = function(h, mode, o = {}){
    if (!h || !h.bones) return;
    h.g.updateMatrixWorld(true); frame(h);
    let R, D, Lh;
    if (mode === 'aim'){
      const sp = Math.sin(o.pitch || 0), cp = Math.cos(o.pitch || 0), rec = o.rec || 0;
      D = [0.02, sp + 0.04 + rec*0.45, cp]; const n = Math.hypot(...D); D = D.map(x => x/n);
      R = [-0.06 + D[0]*0.5, 0.1 + D[1]*0.5 - rec*0.02, D[2]*0.5 - rec*0.07];
      Lh = [R[0] + 0.035, R[1] - 0.035, R[2] - 0.015];                                    // support hand cups the grip
      turnBone(h, 'Spine', AY, 0.12);
    } else if (mode === 'reload'){
      const u = o.u || 0;
      R = [-0.05, -0.14, 0.32]; D = [0.35, 0.55, 0.76];                                   // gun tipped up and in, mag well to the left hand
      const belt = [0.16, -0.42, 0.04], well = [R[0] + 0.02, R[1] - 0.09, R[2] - 0.02];
      const k = u < 0.35 ? ss(u/0.35) : u < 0.7 ? 1 - ss((u - 0.35)/0.35) : 0;            // down to the belt for a fresh mag, back up
      Lh = well.map((x, i) => x + (belt[i] - x)*k);
      if (u > 0.82){ const r = ss((u - 0.82)/0.18); Lh = [R[0] + 0.02, R[1] + 0.05 - r*0.04, R[2] + 0.05 - r*0.1]; } // rack the slide
    } else {
      R = [-0.04, -0.27, 0.30]; D = [0.02, -0.62, 0.78]; Lh = [R[0] + 0.035, R[1] - 0.03, R[2] - 0.01];
    }
    toW(R, RP); toW(D, DW, true).normalize(); toW([-0.55, -0.75, -0.15], pR, true); toW([0.55, -0.75, -0.15], pL, true); toW(Lh, LP);
    ik(h, 'Right', RP, pR); ik(h, 'Left', LP, pL);
    palmOf(h, 'Right', palmOut);
    h.wgun = {pos:palmOut.clone(), dir:DW.clone()};
  };
  W.kit = {ik, aimWorld, frame, toW, palmOf, GRIP, lerpPose, sample, qY, chest};         // blades.js and gunplay.js pose with the same tools
  W.MOVES = MV;
  W.KINDS = ['spear', 'sword', 'katana'];

  // the blade moves replace the old fist-timeline versions (same names: the rest of the game asks for MOVES.spear etc.)
  Object.assign(MOVES, MV);
  POSES.ready = (h, w) => W.guard(h);
})();

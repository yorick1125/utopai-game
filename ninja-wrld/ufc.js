// NINJA WRLD - UFC CONTROLS (the designer by voice, 2026-12-25): one button per weapon of the body, so a fight is a set of choices.
//   Left click = LEFT PUNCH   Right click = RIGHT PUNCH   Q = LEFT KICK   E = RIGHT KICK   F = TAKEDOWN   G = CHOKE   Space = GUARD
//   Left punch: fast, stops his swing.    Right punch: heavy.    Left kick: to the body, goes under a high guard and drops his hands.
//   Right kick: to the head, the hardest and the slowest - blocked, it leaves you open.
//   Throw the same thing three times in a row and he reads it. Takedown works on hands up, mid-swing, or right after you hit him.
//   ON THE GROUND you are on top: punches = ground and pound (he slips out faster), F = hold him down, G = take his back and
//   HOLD G for the rear-naked choke. A tired man taps quickly, a fresh one fights your hands.
// Bare-hand floors (1-20) and the testing ground, solo rounds only. Weapons, guns and online keep their own controls.
// Loaded after duel.js and testground.js. duel.js asks UFC.read() what a single strike does.
'use strict';
(function(){
  const U = window.UFC = {};
  const solo = () => !!window.Duel && !ONLINE;
  U.on = () => solo() && eraLv() === 0;
  const live = () => U.on() && state === 'play' && !paused() && !DEMO;
  const word = (t, c) => { if (!window.NWWord) return; const e = $("nwParry"); if (e){ e.style.fontSize = "clamp(22px,3.2vw,40px)"; e.style.whiteSpace = "nowrap"; } NWWord(t, c); }, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  U.live = live; U.word = word;                              // flow.js

  // ---------- the moves ----------
  Object.assign(MOVES, {
    lpunch:{dur:0.4,  cost:5,  label:'LEFT PUNCH',  stance:true, single:true, dmg:6,  stun:0.32, reach:0.8, segs:[['jab', 0, 1]], hits:[0.38]},
    rpunch:{dur:0.55, cost:9,  label:'RIGHT PUNCH', stance:true, single:true, dmg:11, stun:0.4,  reach:0.8, segs:[['cross', 0, 1]], hits:[0.42]},
    lkick: {dur:0.7,  cost:14, label:'LEFT KICK',   stance:true, single:true, dmg:12, stun:0.45, reach:1.08, low:true, segs:[['lkick', 0, 1]], hits:[0.44]},
    rkick: {dur:0.9,  cost:20, label:'RIGHT KICK',  stance:true, single:true, dmg:21, stun:0.6,  reach:1.08, segs:[['kick', 0, 1]], hits:[0.48]},
    ground:{dur:1e9,  cost:0,  label:'GROUND', segs:[]},
    gnp:   {dur:0.01, cost:0,  label:'GROUND AND POUND', segs:[]},
  });
  STRIKE_SFX.lkick = STRIKE_SFX.kick;
  POSES.lkick = (h, w) => {                                  // left round kick to the body, leaning away from it
    turnBone(h, 'Hips', AY, -0.7*w);
    aimDir(h, 'LeftUpLeg', 'LeftLeg', L(0.45, 0.1, 0.85), w); aimDir(h, 'LeftLeg', 'LeftFoot', L(-0.1, 0.3, 0.95), w);
    turnBone(h, 'Spine', AX, -0.25*w); turnBone(h, 'Spine', L(0, 0, 1), -0.3*w);
  };
  const STRIKES = ['lpunch', 'rpunch', 'lkick', 'rkick'];

  // what this strike does to him (duel.js D.land). The same strike 3 times in a row = he sees it coming.
  U.read = function(mv, g){
    const M = MOVES[mv.name], h = g.uh && now - g.uh.t < 2.2 ? g.uh : (g.uh = {k:'', n:0, c:0, t:0});
    h.n = h.k === mv.name ? h.n + 1 : 1; h.k = mv.name; h.t = now; h.c++;
    const seen = h.n >= 3 && !g.tgStatic && !(g.open > now); if (seen) h.n = h.c = 0;
    return {dmg:M.dmg, stun:M.stun, low:!!M.low && !seen, seen, last:!seen && h.c % 4 === 0};
  };

  // ---------- input: one press waits a moment, so combos chain ----------
  let q = null, holdG = false;
  U.press = function(kind){ if (live()) q = {kind, t:now}; };
  U.hold = on => { holdG = on; };
  U.guard = on => NWSetGuard(on);
  const KEYS = {KeyQ:'lkick', KeyE:'rkick', KeyF:'shoot', KeyG:'choke'};
  addEventListener('keydown', e => {
    if (typing(e) || !live()) return;
    const k = KEYS[e.code];
    if (!k && e.code !== 'Space') return;
    e.stopImmediatePropagation(); e.preventDefault(); if (e.repeat) return;
    if (!k) return U.guard(true);
    if (k === 'choke') holdG = true;
    U.press(k);
  }, true);
  addEventListener('keyup', e => { if (e.code === 'KeyG') holdG = false; if (e.code === 'Space' && U.on()) U.guard(false); }, true);
  addEventListener('blur', () => { holdG = false; q = null; });
  addEventListener('mousedown', e => {
    if (!live() || TOUCH || document.pointerLockElement !== renderer.domElement) return;
    if (e.button === 0) U.press('lpunch');                   // the game still sees the click: held on a laptop it hacks
    if (e.button === 2){ e.stopImmediatePropagation(); U.press('rpunch'); }
  }, true);

  // ---------- on the ground ----------
  const G = () => chase.move && chase.move.name === 'ground' ? chase.move : null;
  U.ground = G;
  function takeDown(g, phase){
    g.yaw = Math.atan2(P.x - g.x, P.z - g.z); if (phase === 'back') g.yaw = chase.g.rotation.y;
    const hip = {x:g.x - Math.sin(g.yaw)*0.95, z:g.z - Math.cos(g.yaw)*0.95}, was = {x:hip.x, z:hip.z};
    collide(hip, 0.35); g.x += hip.x - was.x; g.z += hip.z - was.z;           // never through the cage
    g.react = {kind:'ground', t:0}; g.atk = null; g.guardUntil = 0; g.down = 0;
    chase.move = {name:'ground', t:0, g, hit:0, from:P.clone(), phase, ctl:phase === 'back' ? 0.5 : 0.75, sub:0, arm:0, punchT:-9, gripT:-9, hip};
    g.react.mv = chase.move; mouseDown = false; hackT = 0;
  }
  function release(text, col, push){
    const mv = G(); if (!mv) return; const g = mv.g;
    g.react = null; chase.move = null; if (g.m.inner) { g.m.inner.position.y = g.m.inner.position.z = 0; } q = null;
    const a = g.yaw; g.x = mv.hip.x; g.z = mv.hip.z; P.x = g.x + Math.sin(a)*1.3; P.z = g.z + Math.cos(a)*1.3; collide(P, 0.32); collide(g, 0.3);
    g.awareUntil = now + 5; g.fcd = 0.7; chase.recUntil = now + (push || 0.25); word(text, col);
  }
  function finish(kind){                                     // through the game's own knockout: wallet, K.O. time, sounds
    const mv = G(), g = mv.g; g.hp = 0;
    if (kind === 'choke'){ g.x = mv.hip.x; g.z = mv.hip.z; }
    if (g.m.inner) { g.m.inner.position.y = g.m.inner.position.z = 0; }
    g.react = {kind, t:MOVES[kind].dur};
    chase.move = {name:kind, t:MOVES[kind].dur, g, hit:0, from:P.clone()}; q = null; holdG = false;
    word(kind === 'choke' ? 'HE TAPPED' : 'FINISHED', '#ffd86b');
    _updateMove(0.001);
  }
  function groundTick(dt){
    const mv = G(), g = mv.g, s = clamp(Duel.s, 0, 1), still = g.tgStatic ? 0.35 : 1; mv.t += dt; g.react.t = mv.t;
    P.x = mv.hip.x - (mv.phase === 'back' ? Math.sin(g.yaw)*0.4 : 0); P.z = mv.hip.z - (mv.phase === 'back' ? Math.cos(g.yaw)*0.4 : 0);
    chase.g.rotation.y = mv.phase === 'back' ? g.yaw : g.yaw + Math.PI;
    const k = q && q.kind; 
    if (k && now - mv.gripT > 0.45 && k === 'shoot'){        // F: put your weight back on him
      q = null; mv.gripT = now; const weak = sage < 5; sage = Math.max(0, sage - 5); renderSage();
      mv.ctl = Math.min(1, mv.ctl + (weak ? 0.06 : 0.17)); sfxNoise(0.12, 0.2, 0, 'lowpass', 500, 160, 0.8);
    } else if (k === 'choke'){
      q = null;
      if (mv.phase !== 'back'){
        if (mv.ctl >= 0.4){ mv.phase = 'back'; mv.sub = 0; mv.t = 0; chokeSfx(0.7); word('ON HIS BACK', '#4fd8ff'); }
        else word('HOLD HIM FIRST', '#8fa3c4');
      }
    } else if (STRIKES.includes(k) && mv.phase !== 'back' && now - mv.punchT > 0.42){
      q = null; mv.punchT = now; mv.arm = k === 'rpunch' || k === 'rkick' ? 1 : -1; mv.landed = false; swingSfx(mv.arm > 0 ? 'cross' : 'jab');
    }
    if (!mv.landed && mv.punchT > 0 && now - mv.punchT > 0.13){
      mv.landed = true; g.hp -= (mv.arm > 0 ? 9 : 7)*(sage < 1 ? 0.5 : 1); g.hitT = now; mv.ctl -= 0.07; sage = Math.max(0, sage - 2); renderSage();
      impactSfx(mv.arm > 0 ? 'cross' : 'jab', 1, false); shake = 0.2;
      if (g.hp <= 0) return finish('gnp');
    }
    mv.ctl -= dt*(mv.phase === 'back' ? 0.15 + 0.17*s : 0.12 + 0.14*s)*still;
    if (mv.phase === 'back'){
      if (holdG){ mv.sub += dt/(1.1 + 2.1*clamp(g.hp/(g.hp0 || 100), 0, 1) + 0.6*s); sage = Math.max(0, sage - 6*dt); renderSage(); }
      else mv.sub = Math.max(0, mv.sub - dt*0.3);
      if (mv.sub >= 1) return finish('choke');
    }
    if (mv.ctl <= 0) release(mv.phase === 'back' ? 'HE BROKE THE GRIP' : 'HE GOT UP', '#ff4d4d', 0.35);
  }

  // ---------- poses ----------
  const leg = (h, s, up, low, w) => { const k = s === 'Left' ? 1 : -1; aimDir(h, s + 'UpLeg', s + 'Leg', L(up[0]*k, up[1], up[2]), w); aimDir(h, s + 'Leg', s + 'Foot', L(low[0]*k, low[1], low[2]), w); };
  const arm = (h, s, up, low, w) => { const k = s === 'Left' ? 1 : -1; aimDir(h, s + 'Arm', s + 'ForeArm', L(up[0]*k, up[1], up[2]), w); aimDir(h, s + 'ForeArm', s + 'Hand', L(low[0]*k, low[1], low[2]), w); };
  const _applyMove = applyMove;
  applyMove = function(h, mv){
    if (mv.name !== 'ground') return _applyMove.call(this, h, mv);
    const w = Math.min(1, mv.t*6);
    if (mv.phase === 'back'){                                // seated behind him, legs hooked round, the arm under the chin
      h.inner.position.y = -0.84*w;
      leg(h, 'Left', [0.5, 0.12, 0.85], [-0.12, -0.3, 0.94], w); leg(h, 'Right', [0.5, 0.12, 0.85], [-0.12, -0.3, 0.94], w);
      turnBone(h, 'Spine', AX, (holdG ? -0.3 : -0.12)*w);
      aimDir(h, 'RightArm', 'RightForeArm', L(-0.35, 0.1, 1), w); aimDir(h, 'RightForeArm', 'RightHand', L(1, 0.15, 0.25), w);
      aimDir(h, 'LeftArm', 'LeftForeArm', L(0.5, 0.2, 0.85), w); aimDir(h, 'LeftForeArm', 'LeftHand', L(-0.4, 0.8, -0.1), w);
      return;
    }
    h.inner.position.y = -0.55*w;                            // mount: knees either side of his ribs
    leg(h, 'Left', [0.5, -0.6, 0.62], [0.1, -0.35, -0.93], w); leg(h, 'Right', [0.5, -0.6, 0.62], [0.1, -0.35, -0.93], w);
    const p = Math.max(0, 1 - Math.abs((now - mv.punchT) - 0.14)/0.16), grip = Math.max(0, 1 - (now - mv.gripT)*2.5);
    turnBone(h, 'Spine', AX, (0.35 + 0.35*grip + 0.2*p)*w);
    for (const s of ['Left', 'Right']){
      const on = p > 0 && (s === 'Right') === (mv.arm > 0);
      if (on) arm(h, s, [-0.02, -0.55, 0.85], [-0.08, -0.75, 0.65], w); else arm(h, s, [0.3, -0.75, 0.6], [-0.15, grip > 0 ? -0.6 : 0.5, 0.75], w);
    }
    turnBone(h, 'Spine1', AY, p*mv.arm*0.4*w);
  };
  const _reactPose = reactPose;
  reactPose = function(g){
    if (!g.react || g.react.kind !== 'ground') return _reactPose.call(this, g);
    const mv = g.react.mv, m = g.m, sq = Math.sin(now*11)*0.12;
    if (mv.phase === 'back'){                                // sat up against you, pulling at the arm. The hips are the anchor.
      m.inner.position.y = -0.84; const ox = mv.hip.x - g.x, oz = mv.hip.z - g.z;
      m.inner.position.x = 0; m.inner.position.z = ox*Math.sin(g.yaw) + oz*Math.cos(g.yaw);
      leg(m, 'Left', [0.22, 0.1 + sq*0.6, 0.95], [0.05, -0.25, 0.95], 1); leg(m, 'Right', [0.22, 0.1 - sq*0.6, 0.95], [0.05, -0.25, 0.95], 1);
      arm(m, 'Left', [0.25, 0.1, 0.9], [-0.5, 0.75, -0.15 + sq], 1); arm(m, 'Right', [0.25, 0.1, 0.9], [-0.5, 0.75, -0.15 - sq], 1);
      turnBone(m, 'Head', AX, -0.25 - 0.3*mv.sub); return {tilt:0, lift:0};
    }
    m.inner.position.z = 0;
    const hit = Math.max(0, 1 - (now - (g.hitT || -9))*4);
    arm(m, 'Left', [0.35, 0.1, 0.9], [-0.35, 0.85, 0.35 + sq], 1); arm(m, 'Right', [0.35, 0.1, 0.9], [-0.35, 0.85, 0.35 - sq], 1);
    turnBone(m, 'Head', AY, hit*0.7*(mv.arm || 1)); turnBone(m, 'Hips', L(0, 0, 1), sq*(1.3 - mv.ctl));
    return {tilt:-Math.PI/2, lift:0.12};
  };

  // ---------- running a move ----------
  let pinned = null;
  const _updateMove = updateMove;
  updateMove = function(dt){
    const mv = chase.move, M = MOVES[mv.name];
    if (mv.name === 'ground'){ if (!mv.g.react || mv.g.down > now){ chase.move = null; return; } return groundTick(dt); }
    if (M.single){
      if (mv.air){                                           // nobody there: the strike still flies
        mv.t += dt; if (!mv.seg){ mv.seg = 1; swingSfx(M.segs[0][0]); } if (mv.t >= M.dur) chase.move = null; return;
      }
      const g = mv.g, d = Math.hypot(g.x - P.x, g.z - P.z);  // step in with it: a punch needs less room than a kick
      if (mv.t < M.hits[0]*M.dur && d > M.reach){ const k = Math.min(d - M.reach, 5*dt); P.x += (g.x - P.x)/d*k; P.z += (g.z - P.z)/d*k; collide(P, 0.32); }
    }
    const r = _updateMove.call(this, dt);
    if (pinned){ const g = pinned; pinned = null; if (state === 'play' && g.down <= now) takeDown(g, 'mount'); }
    return r;
  };
  const _fight = Duel.fight;                                 // testing ground: nobody jumps in while you practise on the ground
  Duel.fight = function(g, dt){ if (window.TG && TG.on && G()){ g.walk = 0; g.atk = null; return true; } return _fight.call(this, g, dt); };
  const _finish = Duel.finish;
  Duel.finish = function(mv){
    if (!U.on() || mv.name !== 'shoot') return _finish.call(this, mv);
    const g = mv.g; g.hp -= 10; if (g.hp <= 0) return _finish.call(this, mv);
    word('TAKEDOWN', '#ffd86b'); pinned = g; return false;
  };
  const _works = Duel.takedownWorks;
  Duel.takedownWorks = g => _works(g) || (U.on() && (g.tgStatic || (g.atk && g.atk.t > -0.3) || now - (g.hitT || -9) < 0.8 || g.hp < (g.hp0 || 100)*0.35));

  // every frame, from the game loop: `t` = the man in reach
  U.tick = function(dt, t){
    if (!U.on() || state !== 'play'){ q = null; if (state !== 'play') holdG = false; ui(null); return; }
    ui(t);
    if (!q || G()) return;
    if (now - q.t > 0.4){ q = null; return; }
    if (chase.downUntil > now || chase.grabbedUntil > now || chase.recUntil > now) return;
    const FL = window.Flow;                                  // flow.js: leaps, dodges, launches, finishers
    if (FL && FL.busy()){ if (chase.move.name === 'air' && FL.air(q.kind)) q = null; return; }
    if (FL && q.kind === 'shoot' && FL.focus >= 100 && FL.finisher(t)){ q = null; return; }
    let mv = chase.move;
    if (mv){                                                 // cut the end of a strike to chain the next one
      const M = MOVES[mv.name]; if (!M.single || mv.t < M.dur*0.62 || (mv.g && mv.g.hp <= 0)) return;
      if (!mv.air) t = mv.g; chase.move = null;
    }
    const kind = q.kind; q = null;
    if (t && (t.down > now || t.react || Math.hypot(t.x - P.x, t.z - P.z) > meleeReach())) t = null;
    if (FL && STRIKES.includes(kind)){ t = FL.target(t, kind); if (t && Math.hypot(t.x - P.x, t.z - P.z) > meleeReach() - 0.3) return FL.leap(kind, t); }
    if (kind === 'launch' && !t) return;
    if (!t){
      if (!STRIKES.includes(kind)) return word('TOO FAR', '#8fa3c4');
      if (kind === 'lpunch' && aimedDev) return;             // that click is for the laptop
      chase.move = {name:kind, t:0, hit:0, air:true, from:P.clone(), g:{hp:1, x:P.x, z:P.z}}; return;
    }
    if (kind !== 'choke') return startMove(kind, t);
    const behind = Math.abs(wrap(Math.atan2(P.x - t.x, P.z - t.z) - t.yaw)) > 1.4;
    if (behind && (!Duel.aware(t) || t.tgStatic)) return startMove('choke', t);
    if (behind && (t.open > now || t.stun > now)){ chase.g.rotation.y = Math.atan2(t.x - P.x, t.z - P.z); word('ON HIS BACK', '#4fd8ff'); return takeDown(t, 'back'); }
    word(behind ? 'HURT HIM FIRST' : 'GET BEHIND HIM', '#8fa3c4');
  };
  Duel.hint = (_hint => (g, kind) => !U.on() ? _hint(g, kind)
    : g.atk && g.atk.t < 0.2 ? 'GUARD'
    : g.open > now ? 'OPEN · RIGHT KICK'
    : Math.abs(wrap(Math.atan2(P.x - g.x, P.z - g.z) - g.yaw)) > 1.4 && !Duel.aware(g) ? 'CHOKE'
    : Duel.guarded(g) ? 'LEFT KICK OR TAKEDOWN' : '')(Duel.hint);

  // ---------- on screen: the buttons, mirrored round the middle, and the two bars of a ground fight ----------
  const css = document.createElement('style');
  css.textContent = `#ufcKeys{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);display:none;gap:6px;font:600 12px system-ui,"Segoe UI",sans-serif;color:#d4e7ea;white-space:nowrap}
#ufcKeys.on{display:flex}#ufcKeys span{min-width:92px;text-align:center;padding:5px 8px;border-radius:7px;background:rgba(3,22,31,.72);border:1px solid rgba(175,226,220,.2)}
#ufcKeys b{display:block;color:#f4c47e;font-size:13px}#ufcKeys span.dim{opacity:.35}
#ufcGround{position:absolute;left:50%;bottom:84px;transform:translateX(-50%);display:none;width:min(320px,70vw);font:600 13px system-ui,"Segoe UI",sans-serif;color:#e6efe9;text-align:center}
#ufcGround.on{display:block}#ufcGround div{height:9px;border-radius:5px;background:rgba(3,22,31,.8);overflow:hidden;margin:3px 0 9px;border:1px solid rgba(175,226,220,.2)}
#ufcGround i{display:block;height:100%;margin:0 auto;background:#77d5c2}#ufcGround .c i{background:#f4c47e}
#ufcPad{display:none;position:absolute;right:max(14px,env(safe-area-inset-right));bottom:max(16px,env(safe-area-inset-bottom));grid-template-columns:repeat(2,84px);gap:8px;pointer-events:auto}
#ufcPad div{height:50px;display:flex;align-items:center;justify-content:center;text-align:center;border-radius:12px;font:700 12px/1.15 system-ui,"Segoe UI",sans-serif;color:#fff;background:rgba(7,24,35,.7);border:1px solid rgba(175,226,220,.45);user-select:none;-webkit-user-select:none}
#ufcPad div:active,#ufcPad div.on{background:#f4c47e;color:#082d31}#ufcPad .wide{grid-column:1/3}
body.touch.ufcfight #ufcPad{display:grid}body.touch.ufcfight :is(#btnHack,#btnCrouch,#btnCover,#btnGuard),body.touch #ufcKeys{display:none!important}
body.touch.ufcfight #tgBar{left:calc(50% - 98px);bottom:10px;top:auto;width:auto;max-width:calc(100vw - 210px);flex-wrap:wrap;justify-content:center;zoom:.72}
body.touch.ufcfight #ufcGround{left:32%;bottom:24px;width:34vw}
body:has(#tgBar.on):not(.touch) #ufcGround{bottom:122px}
@media (max-width:900px){#ufcKeys span{min-width:0;padding:4px 6px;font-size:10px}}`;
  document.head.appendChild(css);
  const keysEl = document.createElement('div'); keysEl.id = 'ufcKeys'; $('hud').appendChild(keysEl);
  const gr = document.createElement('div'); gr.id = 'ufcGround'; gr.innerHTML = '<em style="font-style:normal">CONTROL</em><div class="k"><i></i></div><span><em style="font-style:normal">CHOKE</em><div class="c"><i></i></div></span>'; $('hud').appendChild(gr);
  const pad = document.createElement('div'); pad.id = 'ufcPad';
  pad.innerHTML = [['lpunch', 'LEFT PUNCH'], ['rpunch', 'RIGHT PUNCH'], ['lkick', 'LEFT KICK'], ['rkick', 'RIGHT KICK'], ['shoot', 'TAKEDOWN'], ['choke', 'CHOKE'], ['guard', 'GUARD'], ['dodge', 'DODGE']].map(([k, n]) => `<div data-k="${k}">${n}</div>`).join('');
  $('hud').appendChild(pad);
  for (const b of pad.children){
    const k = b.dataset.k;
    b.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); b.classList.add('on'); if (k === 'guard') return U.guard(true); if (k === 'dodge') return window.Flow && Flow.dodge(); if (k === 'choke') holdG = true; if (window.Flow) Flow.hold(k, true); U.press(k); }, {passive:false});
    for (const ev of ['touchend', 'touchcancel']) b.addEventListener(ev, e => { e.preventDefault(); b.classList.remove('on'); if (k === 'guard') U.guard(false); if (k === 'choke') holdG = false; if (window.Flow) Flow.hold(k, false); }, {passive:false});
  }
  let shown = '';
  const strip = {
    stand:[['Q', 'LEFT KICK'], ['LEFT CLICK', 'LEFT PUNCH'], ['F', 'TAKEDOWN'], ['SHIFT', 'DODGE'], ['SPACE', 'GUARD'], ['G', 'CHOKE'], ['RIGHT CLICK', 'RIGHT PUNCH'], ['E', 'RIGHT KICK']],
    air:[['Q', 'LEFT KICK'], ['LEFT CLICK', 'LEFT PUNCH'], ['F', 'SLAM'], ['RIGHT CLICK', 'RIGHT PUNCH'], ['E', 'RIGHT KICK']],
    mount:[['LEFT CLICK', 'LEFT PUNCH'], ['F', 'HOLD HIM DOWN'], ['G', 'TAKE HIS BACK'], ['RIGHT CLICK', 'RIGHT PUNCH']],
    back:[['F', 'FIX YOUR GRIP'], ['HOLD G', 'CHOKE']],
  };
  function ui(t){
    const mv = G(), mode = !U.on() || state !== 'play' ? '' : mv ? mv.phase : chase.move && chase.move.name === 'air' ? 'air' : 'stand';
    if (mode !== shown){ shown = mode; keysEl.classList.toggle('on', !!mode); if (mode) keysEl.innerHTML = strip[mode].map(([k, n]) => `<span><b>${k}</b>${n}</span>`).join('');
      gr.classList.toggle('on', !!mv); gr.lastChild.style.visibility = mode === 'back' ? '' : 'hidden'; }
    const near = !!mode && (!!mv || !!chase.move || foes().some(g => g.down <= now && Math.hypot(g.x - P.x, g.z - P.z) < 3.4));
    document.body.classList.toggle('ufcfight', near);
    if (mv){ gr.querySelector('.k i').style.width = clamp(mv.ctl, 0, 1)*100 + '%'; gr.querySelector('.c i').style.width = clamp(mv.sub, 0, 1)*100 + '%'; }
  }
  const _toMenu = toMenu;
  toMenu = function(){ document.body.classList.remove('ufcfight'); if (chase && chase.inner) chase.inner.position.y = 0; return _toMenu.apply(this, arguments); };
})();

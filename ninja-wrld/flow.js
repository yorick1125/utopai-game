// NINJA WRLD - FLOW FIGHTING (Notion row, 2026-12-29: "make MMA fighting similar to the 3D Spider-Man games").
// Same buttons as ufc.js. What it adds is how those games move:
//   LEAP      a punch or kick thrown at someone out of reach flies to him. Hold a direction to pick who, and hop from man to man.
//   DODGE     Shift. Lines flash round your head when a hit is coming; dodge when they turn red = PERFECT: slow motion, he is wide open.
//   LAUNCH    hold a punch: the uppercut takes him off his feet and you go up with him. Punches and kicks keep him up, F slams him.
//   FOCUS     clean hits and perfect dodges fill the bar. Full: F = FINISHER, a sure knockout. Or H spends it to heal.
//   HITS      the count of clean hits in a row. Getting hit, or waiting too long, sets it back to zero.
// Bare-hand floors (1-20) and the testing ground, solo rounds only. Loaded after ufc.js. All the tuning knobs are in T.
'use strict';
(function(){
  const T = {
    LEAP:7, SPEED:17, DODGE:3.1, DODGE_T:0.34, PERFECT:0.3, SENSE:0.62, SLOW:0.3, SLOW_MS:750, OPEN:1.5,
    HOLD:0.3, AIR_Y:1.05, AIR_T:0.95, AIR_HITS:5, SLAM:20, SLAM_R:2.4,
    GAIN:5, GAIN_DODGE:20, GAIN_PARRY:15, GAIN_KO:8, HEAL:45, COMBO_T:3.6,
  };
  const F_ = window.Flow = { T, focus:0, combo:0, best:0, dodges:0, perfect:0, leaps:0, launches:0, finishers:0 };
  const U = window.UFC, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), word = U.word, on = () => U.on() && state === 'play';
  const dist = g => Math.hypot(g.x - P.x, g.z - P.z), up = g => g.down <= now && !g.react && g.hp > 0;
  const spend = n => { sage = Math.max(0, sage - n); renderSage(); };
  const slowmo = (k, ms) => { if (window.Rush){ Rush.slow = k; Rush.slowUntil = performance.now() + ms; } };

  // ---------- the moves ----------
  Object.assign(MOVES, {
    leap:  {dur:1e9, cost:0,  label:'LEAP', segs:[]},
    dodge: {dur:1e9, cost:4,  label:'DODGE', segs:[]},
    launch:{dur:0.62, cost:15, label:'UPPERCUT', stance:true, single:true, dmg:10, stun:0.7, reach:0.75, segs:[['upper', 0, 1]], hits:[0.4]},
    air:   {dur:1e9, cost:0,  label:'IN THE AIR', segs:[]},
    slam:  {dur:0.01, cost:0, label:'SLAM', segs:[]},
    finisher:{dur:1e9, cost:0, label:'FINISHER', segs:[]},
    finished:{dur:0.01, cost:0, label:'FINISHER', segs:[]},
  });
  STRIKE_SFX.upper = STRIKE_SFX.cross; STRIKE_SFX.knee = STRIKE_SFX.kick;
  const leg = (h, s, u, l, w) => { const k = s === 'Left' ? 1 : -1; aimDir(h, s + 'UpLeg', s + 'Leg', L(u[0]*k, u[1], u[2]), w); aimDir(h, s + 'Leg', s + 'Foot', L(l[0]*k, l[1], l[2]), w); };
  const arm = (h, s, u, l, w) => { const k = s === 'Left' ? 1 : -1; aimDir(h, s + 'Arm', s + 'ForeArm', L(u[0]*k, u[1], u[2]), w); aimDir(h, s + 'ForeArm', s + 'Hand', L(l[0]*k, l[1], l[2]), w); };
  POSES.upper = (h, w) => {                                  // from the hips, straight up under the chin
    turnBone(h, 'Spine', AY, 0.45*w); turnBone(h, 'Spine', AX, -0.22*w);
    arm(h, 'Right', [0.05, 0.35, 0.9], [0.1, 0.98, 0.15], w); arm(h, 'Left', [0.3, -0.7, 0.6], [-0.15, 0.8, 0.55], w);
  };
  POSES.fly = (h, w) => {                                    // in flight: one knee up, the other leg trailing
    turnBone(h, 'Spine', AX, 0.18*w);
    leg(h, 'Right', [0.08, 0.15, 0.95], [0.02, -0.85, -0.35], w); leg(h, 'Left', [0.06, -0.75, -0.62], [0.02, -0.35, -0.92], w);
    arm(h, 'Left', [0.35, -0.35, 0.85], [-0.2, 0.55, 0.8], w); arm(h, 'Right', [0.45, -0.55, -0.6], [0.1, 0.35, 0.75], w);
  };
  POSES.knee = (h, w) => {                                   // flying knee, hands pulling his head down on it
    turnBone(h, 'Spine', AX, -0.2*w);
    leg(h, 'Right', [0.02, 0.62, 0.8], [0.02, -0.8, -0.55], w); leg(h, 'Left', [0.06, -0.85, -0.5], [0.02, -0.45, -0.88], w);
    arm(h, 'Left', [0.15, 0.1, 0.95], [-0.2, 0.05, 0.95], w); arm(h, 'Right', [0.15, 0.1, 0.95], [-0.2, 0.05, 0.95], w);
  };
  const tuck = (h, w) => { leg(h, 'Right', [0.12, -0.35, 0.9], [0.05, -0.75, -0.65], w); leg(h, 'Left', [0.12, -0.8, 0.45], [0.05, -0.6, -0.78], w); };

  // ---------- who ----------
  function wish(){                                           // the direction the player is holding, or null
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw); let x = 0, z = 0;
    if (keys.KeyW || keys.ArrowUp){ x += fx; z += fz; } if (keys.KeyS || keys.ArrowDown){ x -= fx; z -= fz; }
    if (keys.KeyD || keys.ArrowRight){ x += rx; z += rz; } if (keys.KeyA || keys.ArrowLeft){ x -= rx; z -= rz; }
    if (stick.id !== null){ x += fx*-stick.y + rx*stick.x; z += fz*-stick.y + rz*stick.x; }
    const l = Math.hypot(x, z); return l > 0.25 ? {x:x/l, z:z/l} : null;
  }
  function clear(ax, az, bx, bz){                            // nothing solid between two points
    const n = Math.ceil(Math.hypot(bx - ax, bz - az)/0.25);
    for (let i = 1; i < n; i++){ const x = ax + (bx - ax)*i/n, z = az + (bz - az)*i/n; for (const b of solids) if (x > b.minx - 0.2 && x < b.maxx + 0.2 && z > b.minz - 0.2 && z < b.maxz + 0.2) return false; }
    return true;
  }
  function pick(dir, cone, range){
    let best = null, bs = 1e9;
    for (const g of foes()){
      const d = dist(g); if (!up(g) || d > range) continue;
      const a = dir ? Math.acos(clamp(((g.x - P.x)*dir.x + (g.z - P.z)*dir.z)/Math.max(d, 0.01), -1, 1)) : 0;
      if (a > cone) continue; const s = a*2.4 + d*0.3; if (s < bs && clear(P.x, P.z, g.x, g.z)){ bs = s; best = g; }
    }
    return best;
  }
  // called by ufc.js for every strike: t = the man in reach. Returns who to hit (he may be metres away).
  F_.target = function(t, kind){
    const dir = wish();
    if (t && dir){                                           // someone is in reach, but you are pushing towards another one
      const a = Math.acos(clamp(((t.x - P.x)*dir.x + (t.z - P.z)*dir.z)/Math.max(dist(t), 0.01), -1, 1));
      if (a > 1.1){ const o = pick(dir, 0.7, T.LEAP); if (o) return o; }
    }
    if (t) return t;
    if (kind === 'lpunch' && aimedDev && aimedDev.pos.distanceTo(new V(P.x, 1, P.z)) <= aimedDev.range) return null;    // that click is for the laptop
    return pick(dir || {x:-Math.sin(yaw), z:-Math.cos(yaw)}, 0.75, T.LEAP) || (dir ? null : foes().filter(g => up(g) && Duel.aware(g) && dist(g) < 4.5 && clear(P.x, P.z, g.x, g.z)).sort((a, b) => dist(a) - dist(b))[0] || null);
  };

  // ---------- leap ----------
  F_.leap = function(kind, g){
    chase.move = {name:'leap', t:0, g, hit:0, from:P.clone(), kind, d0:dist(g), y:0}; leaveCover(); crouch = false; $('btnCrouch').classList.remove('on');
    chase.g.rotation.y = Math.atan2(g.x - P.x, g.z - P.z); sfxNoise(0.22, 0.24, 0, 'bandpass', 500, 2600, 1.1); F_.leaps++;
  };
  function leapTick(mv, dt){
    const g = mv.g, d = dist(g), stop = 0.95; mv.t += dt;
    chase.g.rotation.y = Math.atan2(g.x - P.x, g.z - P.z);
    if (g.down > now || (g.react && g.react.kind !== 'air') || mv.t > 0.8){ chase.move = null; return; }
    const step = Math.min(Math.max(0, d - stop), T.SPEED*dt), x = P.x, z = P.z;
    P.x += (g.x - P.x)/Math.max(d, 0.01)*step; P.z += (g.z - P.z)/Math.max(d, 0.01)*step; collide(P, 0.32);
    mv.y = Math.sin(clamp(1 - (d - stop)/Math.max(0.1, mv.d0 - stop), 0, 1)*Math.PI)*Math.min(0.55, mv.d0*0.11);
    if (d - step <= stop + 0.05){ chase.move = null; startMove(mv.kind, g); if (chase.move) chase.move.t = MOVES[mv.kind].dur*0.12; return; }
    if (Math.hypot(P.x - x, P.z - z) < step*0.3) chase.move = null;      // something in the way
  }

  // ---------- the warning, and the dodge ----------
  function threat(){                                         // seconds until the next hit that would reach you, and from whom
    let best = 9, who = null;
    for (const g of foes()){
      const a = g.atk; if (!a || a.show || g.down > now || dist(g) > 2.7) continue;
      const M = MOVES[a.mv], h = M.hits[a.hit]; if (h === undefined) continue;
      const s = h*M.dur - a.t; if (s < best && s > -0.05){ best = s; who = g; }
    }
    return {s:best, g:who};
  }
  F_.threat = threat;
  F_.dodge = function(){
    if (!on() || chase.downUntil > now || chase.grabbedUntil > now || now < (F_.nextDodge || 0)) return false;
    const mv = chase.move;
    if (mv && (!(MOVES[mv.name].single || mv.name === 'leap') || (mv.g && mv.g.hp <= 0))) return false;
    const th = threat(); let dir = wish();
    if (!dir){                                               // no direction: away from whoever is swinging, or straight back
      const g = th.g || foes().filter(up).sort((a, b) => dist(a) - dist(b))[0], d = g ? Math.max(dist(g), 0.01) : 1;
      dir = g ? {x:(P.x - g.x)/d, z:(P.z - g.z)/d} : {x:Math.sin(yaw), z:Math.cos(yaw)};
    }
    if (mv && mv.g && mv.g.react) mv.g.react = null;
    const face = th.g ? Math.atan2(th.g.x - P.x, th.g.z - P.z) : chase.g.rotation.y;
    chase.move = {name:'dodge', t:0, hit:0, from:P.clone(), g:{hp:1, x:P.x, z:P.z}, dir, face, side:Math.sin(Math.atan2(dir.x, dir.z) - face), back:Math.cos(Math.atan2(dir.x, dir.z) - face)};
    chase.safeUntil = Math.max(chase.safeUntil || 0, now + T.DODGE_T + 0.08); chase.recUntil = 0; F_.nextDodge = now + 0.42; F_.dodges++; spend(4);
    leaveCover(); hackT = 0; hackDev = null; sfxNoise(0.18, 0.2, 0, 'bandpass', 900, 3200, 1.4);
    if (th.g && th.s < T.PERFECT){
      const g = th.g; g.atk = null; g.open = now + T.OPEN; g.guardUntil = 0; g.awareUntil = now + 4; F_.perfect++;
      slowmo(T.SLOW, T.SLOW_MS); gain(T.GAIN_DODGE); word('PERFECT DODGE', '#4fd8ff'); tone(980, 0.35, 'sine', 0.12, 0, 420); tone(1960, 0.12, 'triangle', 0.08);
    }
    return true;
  };
  function dodgeTick(mv, dt){
    mv.t += dt; const u = clamp(mv.t/T.DODGE_T, 0, 1), v = T.DODGE/T.DODGE_T*(1.7 - 1.4*u);     // quick out, soft landing
    P.x += mv.dir.x*v*dt; P.z += mv.dir.z*v*dt; collide(P, 0.32); mv.y = Math.sin(u*Math.PI)*0.14;
    chase.g.rotation.y = mv.face; if (u >= 1) chase.move = null;
  }
  addEventListener('keydown', e => {
    if (e.repeat || typing(e) || !U.live()) return;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight'){ if (foes().some(g => up(g) && dist(g) < 5.5 && (Duel.aware(g) || g.tgStatic))) F_.dodge(); }   // nobody near: Shift is just running
    if (e.code === 'KeyH') F_.heal();
  }, true);

  // ---------- hold a punch: the launcher ----------
  const held = {lpunch:0, rpunch:0};                         // when the button went down (0 = up)
  F_.hold = (k, down) => { if (k in held) held[k] = down ? performance.now() : 0; };
  addEventListener('mousedown', e => { if (U.live() && !TOUCH && document.pointerLockElement === renderer.domElement) F_.hold(e.button === 2 ? 'rpunch' : e.button === 0 ? 'lpunch' : '', true); }, true);
  addEventListener('mouseup', e => F_.hold(e.button === 2 ? 'rpunch' : e.button === 0 ? 'lpunch' : '', false), true);
  addEventListener('blur', () => { held.lpunch = held.rpunch = 0; });

  // ---------- in the air ----------
  function rise(g){
    const a = Math.atan2(g.x - P.x, g.z - P.z);
    g.react = {kind:'air', t:0}; g.atk = null; g.guardUntil = 0; g.open = 0; F_.launches++;
    chase.move = {name:'air', t:0, g, hit:0, from:P.clone(), y:0.05, vy:4.4, left:T.AIR_T, hits:0, st:null, a}; chase.safeUntil = now + 0.5; word('LAUNCHED', '#ffd86b');
  }
  function airTick(mv, dt){
    const g = mv.g; mv.t += dt; if (g.react) g.react.t = mv.t; mv.left -= dt; chase.safeUntil = Math.max(chase.safeUntil || 0, now + 0.12);
    const goal = T.AIR_Y; mv.vy += ((goal - mv.y)*34 - mv.vy*8)*dt; mv.y = Math.max(0, mv.y + mv.vy*dt);      // springs up and hangs
    const gx = P.x + Math.sin(mv.a)*0.82, gz = P.z + Math.cos(mv.a)*0.82; g.x += (gx - g.x)*Math.min(1, dt*14); g.z += (gz - g.z)*Math.min(1, dt*14); collide(g, 0.3);
    chase.g.rotation.y = mv.a; g.yaw = mv.a + Math.PI;
    if (mv.st){
      mv.st.t += dt; const M = MOVES[mv.st.k];
      if (!mv.st.done && mv.st.t >= M.hits[0]*M.dur*0.8){
        mv.st.done = true; mv.hits++; mv.left = Math.max(mv.left, 0.55); mv.vy = 1.2; g.hitT = now; shake = 0.22;
        impactSfx(M.segs[0][0] === 'lkick' ? 'kick' : M.segs[0][0], 1, mv.hits >= T.AIR_HITS); g.hp -= M.dmg*0.75*(1 + stats().mma.lv*0.006)*(sage < 1 ? 0.6 : 1); landed(g);
        if (g.hp <= 0) return ko(g, 'slam', 'FINISHED');
      }
      if (mv.st.t >= M.dur*0.8) mv.st = null;
    }
    if (!mv.st && (mv.left <= 0 || mv.hits >= T.AIR_HITS)) drop(mv, false);
  }
  F_.air = function(kind){                                   // a button while you are up there
    const mv = chase.move; if (!mv || mv.name !== 'air') return false;
    if (kind === 'shoot') return drop(mv, true), true;
    if (mv.st && !mv.st.done) return false;
    const k = MOVES[kind] && MOVES[kind].single && kind !== 'launch' ? kind : null; if (!k) return true;
    if (mv.hits >= T.AIR_HITS) return true;
    spend(moveCost(k)*0.6); mv.st = {k, t:0, done:false}; swingSfx(MOVES[k].segs[0][0]); return true;
  };
  function drop(mv, slam){                                   // he comes down: dropped, or thrown down on the others
    const g = mv.g; g.react = null; g.awareUntil = now + 5; chase.move = null; chase.g.position.y = 0;
    if (slam){
      g.hp -= T.SLAM*(1 + stats().mma.lv*0.006); slamSfx(); shake = 0.45; landed(g); word('SLAM', '#ffd86b');
      for (const o of foes()) if (o !== g && up(o) && Math.hypot(o.x - g.x, o.z - g.z) < T.SLAM_R){ o.atk = null; o.stun = now + 1; o.hitT = now; o.awareUntil = now + 4; }
      if (g.hp <= 0) return ko(g, 'slam', 'FINISHED');
    } else slamSfx(0.5);
    g.down = now + (slam ? 2 : 1.3); chase.recUntil = now + 0.15;
  }
  function ko(g, name, text, col){                           // through the game's own knockout: wallet, K.O. time, sounds
    g.hp = 0; g.atk = null; g.react = {kind:name, t:MOVES[name].dur}; chase.move = {name, t:MOVES[name].dur, g, hit:0, from:P.clone()}; chase.g.position.y = 0;
    if (text) word(text, col || '#ffd86b'); gain(T.GAIN_KO); _updateMove(0.001);
  }

  // ---------- focus ----------
  function gain(n){ const was = F_.focus; F_.focus = clamp(F_.focus + n, 0, 100); if (was < 100 && F_.focus >= 100){ tone(660, 0.12, 'triangle', 0.1); tone(990, 0.25, 'triangle', 0.1, ac ? ac.currentTime + 0.09 : 0); } }
  F_.gain = gain;
  function landed(g){ F_.combo++; F_.comboT = now; F_.best = Math.max(F_.best, F_.combo); gain(T.GAIN + Math.min(10, F_.combo)*0.4); }
  F_.heal = function(){
    if (!on() || F_.focus < 25 || Duel.hp >= Duel.T.HP - 1) return false;
    const h = F_.focus/100*T.HEAL; Duel.heal(h); F_.focus = 0; word('+' + Math.round(h) + ' HEALTH', '#7dffb0'); tone(520, 0.3, 'sine', 0.12, 0, 1040); return true;
  };
  // full bar + F: three finishers, never the same twice in a row
  const FIN = ['knee', 'spin', 'slam']; let lastFin = '';
  F_.finisher = function(t){
    if (F_.focus < 100 || !on()) return false;
    const g = (t && up(t) && t) || F_.target(null, 'rkick'); if (!g) return false;
    let k = F_.force || FIN[Math.random()*3 | 0]; if (!F_.force) while (k === lastFin) k = FIN[Math.random()*3 | 0]; lastFin = k;
    F_.focus = 0; F_.finishers++; chase.g.rotation.y = Math.atan2(g.x - P.x, g.z - P.z); g.atk = null; g.guardUntil = 0; g.react = {kind:'hold', t:0};
    chase.move = {name:'finisher', k, t:0, g, hit:0, from:P.clone(), y:0, phase:0, side:Math.random() < 0.5 ? 1 : -1}; leaveCover(); crouch = false; $('btnCrouch').classList.remove('on');
    for (const o of foes()) if (o !== g) o.atk = null;
    sfxNoise(0.3, 0.3, 0, 'bandpass', 400, 2600, 1); tone(110, 0.6, 'sine', 0.3, 0, 55); return true;
  };
  const FT = {knee:{hit:0.24, dur:0.75}, spin:{hit:0.5, dur:0.95}, slam:{hit:0.72, dur:1.0}};
  function finTick(mv, dt){
    const g = mv.g, Q = FT[mv.k], d = dist(g), a = Math.atan2(g.x - P.x, g.z - P.z); chase.safeUntil = now + 0.6; g.yaw = a + Math.PI;
    if (mv.phase === 0){                                     // get to him first
      const stop = mv.k === 'knee' ? 1.5 : mv.k === 'slam' ? 0.6 : 0.95, st = Math.min(Math.max(0, d - stop), T.SPEED*dt); mv.t += dt; chase.g.rotation.y = a;
      P.x += (g.x - P.x)/Math.max(d, 0.01)*st; P.z += (g.z - P.z)/Math.max(d, 0.01)*st; collide(P, 0.32);
      if (d - st <= stop + 0.05 || mv.t > 0.7){
        mv.phase = 1; mv.t = 0; mv.a = a; slowmo(0.45, 1500);
        const see = s => { const b = a + Math.PI/2*s, x = (P.x + g.x)/2, z = (P.z + g.z)/2; return clear(x, z, x + Math.sin(b)*3.1, z + Math.cos(b)*3.1); }; if (!see(mv.side) && see(-mv.side)) mv.side = -mv.side;      // the camera goes to the open side
      }
      return;
    }
    mv.t += dt; if (g.react) g.react.t = mv.t; const u = clamp(mv.t/Q.hit, 0, 1);
    if (mv.k === 'knee'){ mv.y = Math.sin(Math.min(1, mv.t/(Q.hit*2))*Math.PI)*0.75; if (!mv.done){ const st = Math.min(Math.max(0, d - 0.62), 4.5*dt); P.x += Math.sin(a)*st; P.z += Math.cos(a)*st; } chase.g.rotation.y = a; }
    else if (mv.k === 'spin') chase.g.rotation.y = a + mv.side*Math.PI*2*Math.min(1, mv.t/(Q.hit*0.92));      // a full turn into the head kick
    else { g.lift = mv.done ? 0 : Math.sin(Math.min(1, u*1.12)*Math.PI*0.9)*1.15; mv.y = mv.done ? 0 : Math.max(0, g.lift - 0.75)*0.5; chase.g.rotation.y = mv.a; const o = 0.55 - 0.65*Math.min(1, u*1.3)*(1 - clamp((u - 0.7)/0.3, 0, 1)) + 0.25*clamp((u - 0.7)/0.3, 0, 1); g.x = P.x + Math.sin(mv.a)*o; g.z = P.z + Math.cos(mv.a)*o; g.yaw = mv.a + Math.PI; }
    if (!mv.done && mv.t >= Q.hit){
      mv.done = true; g.hitT = now; shake = 0.55; landed(g); slowmo(0.22, 520);
      if (mv.k === 'slam') slamSfx(); else impactSfx('kick', 1.1, true); tone(58, 0.7, 'sine', 0.45, 0, 30);
      const f = $('flash'); f.style.opacity = 0.4; setTimeout(() => f.style.opacity = 0, 120);
    }
    if (mv.done && mv.k !== 'slam'){ const k = 3.6*dt; g.x += Math.sin(a)*k; g.z += Math.cos(a)*k; collide(g, 0.3); }
    if (mv.t >= Q.dur){ g.lift = 0; ko(g, 'finished', 'FINISHER', '#ffd84a'); }
  }

  // ---------- plugging in ----------
  const TICK = {leap:leapTick, dodge:dodgeTick, air:airTick, finisher:finTick};
  F_.busy = () => !!chase.move && !!TICK[chase.move.name];
  const _updateMove = updateMove;
  updateMove = function(dt){
    const mv = chase.move, own = TICK[mv.name];
    if (own){ own(mv, dt); if (chase.move === mv) chase.g.position.set(P.x, mv.y || 0, P.z); else chase.g.position.set(P.x, 0, P.z); return; }
    return _updateMove.call(this, dt);
  };
  const _land = Duel.land;                                   // every clean strike: the count, the bar, and the uppercut takes him up
  let lift = null;
  Duel.land = function(mv, kind, last){
    const ok = _land.call(this, mv, kind, last); if (!on()) return ok;
    if (ok){ landed(mv.g); if (mv.name === 'launch' && mv.g.hp > 0) lift = mv.g; }
    return ok;
  };
  const _um2 = updateMove;
  updateMove = function(dt){ const r = _um2.call(this, dt); if (lift){ const g = lift; lift = null; if (state === 'play' && g.down <= now && g.hp > 0) rise(g); } return r; };
  const _parried = Duel.parried; Duel.parried = function(g){ gain(on() ? T.GAIN_PARRY : 0); return _parried.call(this, g); };
  const _hurt = Duel.hurt; Duel.hurt = function(){ F_.combo = 0; const mv = chase.move; if (mv && mv.name === 'air' && mv.g) mv.g.react = null; return _hurt.apply(this, arguments); };
  const _start = startFloor;
  startFloor = function(){ F_.focus = F_.combo = 0; F_.nextDodge = 0; held.lpunch = held.rpunch = 0; cine = 0; $('tags').style.opacity = ''; return _start.apply(this, arguments); };
  const _hint = Duel.hint;
  Duel.hint = (g, kind) => !on() ? _hint(g, kind) : g.atk && g.atk.t < 0.2 ? 'DODGE' : F_.focus >= 100 ? (TOUCH ? 'TAKEDOWN = FINISHER' : 'F = FINISHER') : g.open > now || g.stun > now + 0.25 ? 'HOLD PUNCH · LAUNCH' : _hint(g, kind);

  const _applyMove = applyMove;
  applyMove = function(h, mv){
    if (h !== chase || !TICK[mv.name]) return _applyMove.call(this, h, mv);
    if (mv.name === 'leap') return POSES.fly(h, Math.min(1, mv.t*14));
    if (mv.name === 'dodge'){                                // slips: the body leans the way it goes, hands stay home
      const w = Math.sin(clamp(mv.t/T.DODGE_T, 0, 1)*Math.PI); POSES.stance(h, 1); crouchPose(h, 0.55*w); turnBone(h, 'Spine', L(0, 0, 1), -0.75*mv.side*w); turnBone(h, 'Spine', AX, 0.5*mv.back*w);
      return;
    }
    if (mv.name === 'air'){
      POSES.stance(h, 1); tuck(h, Math.min(1, mv.t*6));
      if (mv.st){ const M = MOVES[mv.st.k], u = mv.st.t/(M.dur*0.8); POSES[M.segs[0][0]](h, Math.min(1, u*6, (1 - u)*6)); } else if (mv.t < 0.25) POSES.upper(h, 1 - mv.t*4);
      return;
    }
    const u = clamp(mv.t/FT[mv.k].hit, 0, 1);                // the finishers
    if (mv.phase === 0) return POSES.fly(h, Math.min(1, mv.t*14));
    const out = clamp((mv.t - FT[mv.k].hit)*4 - 0.4, 0, 1); POSES.stance(h, 1);
    if (mv.k === 'knee') POSES.knee(h, 1 - out);
    else if (mv.k === 'spin') POSES.kick(h, clamp((u - 0.55)*4, 0, 1)*(1 - out));
    else { crouchPose(h, mv.done ? 0.7*(1 - out) : 0.25*(1 - u)); const lo = mv.done ? 1 - out : 0; arm(h, 'Left', [0.2, 0.25 - 1.1*lo, 0.9], [-0.35, 0.35 - 0.9*lo, 0.85], 1); arm(h, 'Right', [0.2, 0.25 - 1.1*lo, 0.9], [-0.35, 0.35 - 0.9*lo, 0.85], 1); turnBone(h, 'Spine', AX, -0.25*(1 - lo) + 0.6*lo); }
  };
  const _reactPose = reactPose;
  reactPose = function(g){
    const k = g.react && g.react.kind; if (k !== 'air' && k !== 'hold') return _reactPose.call(this, g);
    const m = g.m, mv = chase.move, snap = Math.max(0, 1 - (now - (g.hitT || -9))*4.5);
    if (k === 'air'){                                        // off his feet, folded back, limbs loose
      const y = mv && mv.g === g ? mv.y : 0, s = Math.sin(now*7)*0.12;
      arm(m, 'Left', [0.75, 0.2 + s, 0.5], [0.3, 0.55, 0.6], 1); arm(m, 'Right', [0.75, 0.2 - s, 0.5], [0.3, 0.55, 0.6], 1);
      leg(m, 'Left', [0.15, -0.55 + s, 0.8], [0.05, -0.9, 0.1], 1); leg(m, 'Right', [0.15, -0.7 - s, 0.6], [0.05, -0.9, -0.2], 1);
      turnBone(m, 'Head', AX, -0.4 - 0.5*snap); turnBone(m, 'Spine', AX, -0.25 - 0.35*snap); return {tilt:-0.5 - 0.15*snap, lift:0.15 + y};
    }
    if (!mv || mv.name !== 'finisher') return {tilt:0, lift:0};
    turnBone(m, 'Head', AX, -0.7*snap); turnBone(m, 'Spine', AX, -0.4*snap);
    if (mv.k === 'slam'){
      if (mv.phase && !mv.done){ const u = clamp(mv.t/FT.slam.hit, 0, 1); leg(m, 'Left', [0.2, -0.3, 0.9], [0.05, -0.8, 0.4], u); leg(m, 'Right', [0.2, -0.3, 0.9], [0.05, -0.8, 0.4], u); return {tilt:-Math.PI/2*Math.min(1, u*1.3), lift:0.12 + (g.lift || 0)}; }
      return mv.done ? {tilt:-Math.PI/2, lift:0.12} : {tilt:0, lift:0};
    }
    if (!mv.done) return {tilt:0, lift:0};
    const q = clamp((mv.t - FT[mv.k].hit)/0.4, 0, 1); return {tilt:-Math.PI/2*q, lift:0.12*q + Math.sin(q*Math.PI)*0.6};
  };

  // ---------- every frame ----------
  let cine = 0;
  const _update = update;
  update = function(dt){
    if (on()){
      for (const k in held) if (held[k] && performance.now() - held[k] > T.HOLD*1000){      // still holding: up he goes
        const mv = chase.move; if (mv && mv.name === k){ held[k] = 0; if (dist(mv.g) < 2.6) U.press('launch'); } else if (performance.now() - held[k] > 700) held[k] = 0;
      }
      if (F_.combo && now - F_.comboT > T.COMBO_T) F_.combo = 0;
    }
    const r = _update.call(this, dt); draw();
    // the finisher has its own camera: round to the side, closer, then back behind you
    const mv = chase && chase.move, want = on() && mv && mv.name === 'finisher' ? 1 : 0; if (!mv || mv.name === 'finisher') cineAt = mv ? mv : cineAt;
    cine += (want - cine)*(1 - Math.exp(-dt*(want ? 16 : 9)));
    if (cine > 0.01 && cineAt && state === 'play'){
      const g = cineAt.g, a = Math.atan2(g.x - P.x, g.z - P.z) + Math.PI/2*cineAt.side, mx = (P.x + g.x)/2, mz = (P.z + g.z)/2, c = new V(mx + Math.sin(a)*3.1, 1.25, mz + Math.cos(a)*3.1); octClamp(c, 0.3);
      const q0 = camera.quaternion.clone(), p0 = camera.position.clone(); camera.position.copy(c); camera.lookAt(mx, 1.15, mz); camera.quaternion.slerp(q0, 1 - cine); camera.position.lerp(p0, 1 - cine);
      $('tags').style.opacity = 1 - cine;
    } else if (cineAt){ cineAt = null; $('tags').style.opacity = ''; }
    return r;
  };
  let cineAt = null;

  // ---------- on screen: focus + hits in the middle, and the warning round your head ----------
  const css = document.createElement('style');
  css.textContent = `#flowBar{position:absolute;left:50%;bottom:76px;transform:translateX(-50%);display:none;width:min(300px,56vw);text-align:center;font:600 12px system-ui,"Segoe UI",sans-serif;color:#d4e7ea;text-shadow:0 1px 2px #000,0 0 6px #000}
#flowBar.on{display:block}#flowBar .b{height:9px;border-radius:5px;background:rgba(3,22,31,.8);border:1px solid rgba(175,226,220,.25);overflow:hidden;margin-top:4px}
#flowBar .b i{display:block;height:100%;margin:0 auto;background:#4fd8ff;border-radius:5px}#flowBar.full .b i{background:#ffd84a;box-shadow:0 0 12px #ffd84a}#flowBar.full .l{color:#ffd84a}
#flowBar .h{font:900 26px Orbitron,system-ui,sans-serif;color:#fff;text-shadow:0 2px 0 #000,0 0 14px #4fd8ff;height:32px;line-height:32px}#flowBar .h.pop{animation:flowPop .16s}@keyframes flowPop{0%{transform:scale(1.35)}100%{transform:scale(1)}}
#flowSense{position:fixed;left:0;top:0;width:150px;height:110px;margin:-88px 0 0 -75px;z-index:23;pointer-events:none;opacity:0;color:#4fd8ff}#flowSense.now{color:#ff4d4d}
#ufcGround{bottom:150px!important}body:has(#tgBar.on):not(.touch) #flowBar{bottom:118px}body:has(#tgBar.on):not(.touch) #ufcGround{bottom:192px!important}
body.touch #flowBar{bottom:16px;width:32vw;pointer-events:auto}body.touch:has(#tgBar.on) #flowBar{bottom:62px}body.touch #flowBar .h{font-size:20px;height:24px;line-height:24px}body.touch #flowBar.on~#ufcGround,body.touch.ufcfight #ufcGround{bottom:88px!important;left:50%;width:32vw}`;
  document.head.appendChild(css);
  const bar = document.createElement('div'); bar.id = 'flowBar'; bar.innerHTML = '<div class="h"></div><div class="l"></div><div class="b"><i></i></div>'; $('hud').appendChild(bar);
  const [hEl, lEl] = bar.children, fill = bar.querySelector('i');
  bar.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); F_.heal(); }, {passive:false});
  const sense = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); sense.id = 'flowSense'; sense.setAttribute('viewBox', '-75 -88 150 110');
  sense.innerHTML = [-72, -44, -16, 16, 44, 72].map(d => { const a = d*Math.PI/180, x = Math.sin(a), y = -Math.cos(a); return `<line x1="${(x*36).toFixed(1)}" y1="${(y*36).toFixed(1)}" x2="${(x*60).toFixed(1)}" y2="${(y*60).toFixed(1)}" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>`; }).join('');
  document.body.appendChild(sense);
  let shownC = -1, shownF = '';
  function draw(){
    const live = on(); bar.classList.toggle('on', live); 
    if (!live){ sense.style.opacity = 0; return; }
    if (shownC !== F_.combo){ hEl.textContent = F_.combo > 1 ? F_.combo + ' HITS' : ''; if (F_.combo > shownC){ hEl.classList.remove('pop'); void hEl.offsetWidth; hEl.classList.add('pop'); } shownC = F_.combo; }
    const full = F_.focus >= 100, hurt = Duel.hp < Duel.T.HP - 1 && F_.focus >= 25, txt = full ? (hurt ? (TOUCH ? 'TAKEDOWN = FINISHER · TAP = HEAL' : 'F = FINISHER · H = HEAL') : TOUCH ? 'TAKEDOWN = FINISHER' : 'F = FINISHER') : hurt ? (TOUCH ? 'FOCUS · TAP = HEAL' : 'FOCUS · H = HEAL') : 'FOCUS';
    if (txt !== shownF){ shownF = txt; lEl.textContent = txt; bar.classList.toggle('full', full); }
    fill.style.width = F_.focus.toFixed(0) + '%';
    const th = threat(), mv = chase.move;
    if (th.g && th.s < T.SENSE && !(mv && mv.name === 'dodge') && chase.downUntil <= now){
      const q = new V(P.x, (crouch ? 1.15 : 1.68) + (mv && mv.y || 0), P.z).project(camera);
      sense.style.left = (q.x + 1)/2*innerWidth + 'px'; sense.style.top = (1 - q.y)/2*innerHeight + 'px'; sense.classList.toggle('now', th.s < T.PERFECT); sense.style.opacity = 1;
      sense.style.transform = `scale(${(0.8 + 0.25*Math.sin(now*40)*0.3 + 0.2*(1 - th.s/T.SENSE)).toFixed(2)})`;
    } else sense.style.opacity = 0;
  }
})();

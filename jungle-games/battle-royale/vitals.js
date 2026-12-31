// JUNGLE GAMES - BATTLE ROYALE: YOU, IN THREE BARS (the designer 2026-12-30), top left. Loaded after bending.js, before online.js.
//   red    health. Fruit fills it
//   blue   shield. It is simply how much wood you have: chopping fills it, building and being hit cost it (e.shield and e.wood are one number, 0 to 100)
//   green  rest. Sprinting drains it, and the more you sprint, the longer it lasts: 20 seconds at first, up to 45 (Fortnite: 6.7). Empty = you run until it is full again: 10 seconds, or 3 if you meditate (hold B: sage mode)
// Wood and fruit are the only two things there are to pick up.
// FALLING: from up to FALL metres nothing happens; from higher it is always the same small knock of 10 health, and it never finishes you off.
'use strict';
(() => {
  const V = window.VITALS = { FALL:9, HURT:10, REST:10, SAGE:3, STAY:[20, 45], GROW:.15, WOOD:100, falls:0 }, KEY = 'jg_br_stay', TAU = Math.PI * 2, mine = e => e === player, own = () => { let v = 0; try { v = +localStorage.getItem(KEY); } catch (_){} return Math.min(V.STAY[1], Math.max(V.STAY[0], v || 0)); };
  let saved = 0; const keep = v => { if (DEBUG_MUTE || Math.abs(v - saved) < .25) return; saved = v; try { localStorage.setItem(KEY, v.toFixed(2)); } catch (_){} };

  // ---- one number for wood and shield
  const make0 = makeEnt; makeEnt = function(...a){ const e = make0(...a); let wood = 30; delete e.shield; delete e.wood; const set = v => { wood = Math.min(V.WOOD, Math.max(0, +v || 0)); };
    Object.defineProperty(e, 'wood', { get:() => wood, set, enumerable:true }); Object.defineProperty(e, 'shield', { get:() => wood, set, enumerable:true }); Object.assign(e, { rest:1, stay:V.STAY[0], tired:false, med:false, medB:0, topY:-1e9, thrown:false }); return e; };
  const new0 = newMatch; newMatch = function(){ new0(); saved = own(); if (player) player.stay = saved; };

  // ---- sprinting. index.html asks before every step whether the legs still can
  V.can = e => !e.tired;
  V.run = (e, dt) => { e.rest -= dt / e.stay; e.stay = Math.min(V.STAY[1], e.stay + dt * V.GROW); if (e.rest <= 0){ e.rest = 0; e.tired = true; if (mine(e)){ sfx.play('tired', null, .7); keep(e.stay); toast('Out of breath. Hold B to meditate'); } } };
  SND.tired = v => { noise(.35, .16 * v, 900, 'bandpass', 380); noise(.35, .13 * v, 1100, 'bandpass', 420, .42); }; SND.sage = v => { tone(136.1, 1.6, 'sine', .22 * v); tone(272.2, 1.4, 'sine', .07 * v, null, .1); }; SND.fresh = v => { tone(523, .10, 'sine', .10 * v); tone(784, .16, 'sine', .09 * v, null, .08); };
  function rest(e, dt){
    const still = e.onGround && !e.swim && !e.vine && !e.tree && e.stunT <= 0 && Math.hypot(e.in.mx, e.in.mz) < .05 && Math.hypot(e.vel.x, e.vel.z) < 1.2 && !e.in.fire && !e.in.aim && !(e.chopT > 0) && !(e.atkAnim > 0), was = e.med;
    e.med = !!e.in.med && still; if (e.med && !was){ e.medT = 0; if (!SIM) sfx.play('sage', e.pos, mine(e) ? .8 : .3); } if (e.med) e.medT += dt; e.medB += ((e.med ? 1 : 0) - e.medB) * Math.min(1, dt * 9);
    if (e.boosting || e.in.sprint && !e.onGround && !e.tired) return; const full = e.rest >= 1; e.rest = Math.min(1, e.rest + dt / (e.med ? V.SAGE : V.REST)); if (e.rest >= 1){ if (!full && mine(e) && e.tired) sfx.play('fresh', null, .7); e.tired = false; } }

  // ---- falling
  V.fall = e => { const b = e.bend, free = e.onGround || e.swim || e.vine || e.nv || e.tree || e.grap || e.glideT > 0 || b && b.hov; if (e.state !== 'ground'){ e.topY = -1e9; e.thrown = false; return; } if (b && b.slam) e.thrown = true;
    if (e.onGround && !e.wasUp0){ } if (e.onGround && e.topY > -1e8 && !e.thrown && e.topY - e.pos.y > V.FALL && !GUEST){ V.falls++; if (e.hp > 1) damage(e, Math.min(V.HURT, e.hp - 1), null, 'fall', { direct:true }); if (mine(e)){ sfx.play('down', null, .5); Feel.bump(.5); } }
    if (free){ e.topY = e.onGround ? -1e9 : e.pos.y; if (e.onGround || e.swim) e.thrown = false; } else e.topY = Math.max(e.topY, e.pos.y); };
  const ent0 = updateEnt; updateEnt = function(e, dt){ if (e.alive && e.state === 'ground') rest(e, dt); ent0(e, dt); if (e.alive && !(e.ctrl === 'remote' && e.nin)) V.fall(e); };

  // ---- sage mode: legs crossed, light rising round you
  V.pose = (e, M) => { const m = smooth(e.medB), L = (a, b) => a + (b - a) * m; if (m < .004) return false; const br = Math.sin(game.time * 1.6) * .012 * m, B = M.body, W = M.wear;
    B.rotation.set(L(B.rotation.x, 0), L(B.rotation.y, 0), L(B.rotation.z, 0)); M.torso.rotation.set(L(M.torso.rotation.x, .03 + br), L(M.torso.rotation.y, 0), L(M.torso.rotation.z, 0)); M.head.rotation.set(L(M.head.rotation.x, .10), L(M.head.rotation.y, 0), 0);
    for (let j = 0; j < 2; j++){ const s = j ? 1 : -1, l = M.legs[j].rotation, a = M.arms[j].rotation; l.set(L(l.x, -1.42), L(l.y, .92 * s), L(l.z, .12 * s)); M.knees[j].rotation.x = L(M.knees[j].rotation.x, 2.36); M.feet[j].rotation.x = L(M.feet[j].rotation.x, .5); a.set(L(a.x, -.62), L(a.y, .25 * s), L(a.z, .34 * s)); M.elbows[j].rotation.x = L(M.elbows[j].rotation.x, -.78); }
    B.position.y = L(B.position.y, -.84 + br); if (W){ W.grip[0] = W.grip[1] = .22; W.wrist[0] = W.wrist[1] = .3; W.glow.value.set(1.0, .50, .10, m * (.26 + .07 * Math.sin(game.time * 5))); }
    if (!SIM && e.model.root.visible && Math.random() < m * .9){ const a = Math.random() * TAU, r = .55 + Math.random() * .75; glow.emit(e.pos.x + Math.cos(a) * r, e.pos.y + Math.random() * .4, e.pos.z + Math.sin(a) * r, -Math.cos(a) * .5, 1.2 + Math.random() * 1.7, -Math.sin(a) * .5, C.ember, .14 + Math.random() * .16, .9 + Math.random() * .5, -1); } return true; };
  const anim0 = animate; animate = function(e, dt){ anim0(e, dt); if (e.medB > .004 && e.alive && e.state === 'ground') V.pose(e, e.model); else if (e.lit) e.model.wear.glow.value.w = 0; e.lit = e.medB > .004; };

  // ---- keys, and bots that have run out of breath with nobody near
  const in0 = playerInput; playerInput = function(){ in0(); if (!player.botCtl) player.in.med = !!keys.KeyB; };
  const bot0 = botThink; botThink = function(e, dt){ bot0(e, dt); const i = e.in; i.med = false; if (e.tired && e.state === 'ground' && !(e.ai.target && e.ai.target.alive) && game.time - e.hitTime > 6 && Math.hypot(e.pos.x - storm.cx, e.pos.z - storm.cz) < storm.r - 12 && !e.br){ i.med = true; i.mx = i.mz = 0; i.jump = i.sprint = i.harv = false; } };

  // ---- the bars
  const st = document.createElement('style'); st.textContent = `#vit{position:absolute;top:14px;left:16px;width:min(290px,36vw);display:flex;flex-direction:column;gap:7px;filter:drop-shadow(0 2px 5px rgba(0,0,0,.45))}
#vit .v{height:20px;position:relative;transform:skewX(-14deg);border-radius:5px;overflow:hidden;background:rgba(6,14,10,.62);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.28)}#vit .v:nth-child(3){height:13px}
#vit .v i,#vit .v u{position:absolute;left:0;top:0;bottom:0;width:100%;transform-origin:0 50%}#vit .v u{background:rgba(255,255,255,.75);transition:transform .55s .12s ease-out}#vit .v i{box-shadow:inset 0 5px 0 rgba(255,255,255,.26),inset 0 -4px 0 rgba(0,0,0,.16)}
#vit .h i{background:linear-gradient(#ff6a5c,#d3231f)}#vit .s i{background:linear-gradient(#7cc4ff,#1f6df0)}#vit .r i{background:linear-gradient(#9dfb78,#2fae3a)}#vit .r.tired i{background:linear-gradient(#8d978c,#59655a)}#vit .r.sage i{background:linear-gradient(#ffd98a,#f39a1e)}
#vit .v b{position:absolute;right:10px;top:0;line-height:20px;font:900 13px/20px Rubik,system-ui,sans-serif;transform:skewX(14deg);text-shadow:0 1px 2px #000}#vit .h.low{animation:vlow .7s infinite}@keyframes vlow{50%{box-shadow:inset 0 0 0 1.5px #fff,0 0 16px #ff4433}}#feed{top:104px!important;left:16px!important}body #pzBtn{left:50%!important;right:auto!important;top:14px!important;transform:translateX(-50%)}body.watching #vit,body.winner #vit{display:none!important}`; document.head.appendChild(st);
  const box = document.createElement('div'); box.id = 'vit'; box.innerHTML = '<div class="v h"><u></u><i></i><b></b></div><div class="v s"><u></u><i></i><b></b></div><div class="v r"><i></i></div>'; $('hud').appendChild(box);
  const row = [...box.children].map(d => ({ d, i:d.querySelector('i'), u:d.querySelector('u'), b:d.querySelector('b'), k:-1, t:'' })), put = (r, k, t) => { k = Math.round(clamp(k, 0, 1) * 500) / 500; if (k !== r.k){ r.k = k; r.i.style.transform = `scaleX(${k})`; if (r.u) r.u.style.transform = `scaleX(${k})`; } if (r.b && t !== r.t) r.b.textContent = r.t = t; };
  let ready = false; const hud0 = updateHud; updateHud = function(dt){ hud0(dt); const e = player, on = e.alive && e.state !== 'bus'; box.style.display = on ? '' : 'none'; if (!on) return; put(row[0], e.hp / 100, String(Math.ceil(Math.max(0, e.hp)))); put(row[1], e.wood / V.WOOD, String(Math.floor(e.wood))); put(row[2], e.rest); row[0].d.classList.toggle('low', e.hp < 30); row[2].d.classList.toggle('tired', e.tired && !e.med); row[2].d.classList.toggle('sage', e.med);
    if (e.ult >= 100 && !ready) toast(EL[e.elem].f.name + ' is ready. Press F'); ready = e.ult >= 100; };
})();

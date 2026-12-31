// JUNGLE GAMES - BATTLE ROYALE: THE CHOSEN ONE (the designer 2026-12-31: "every game 10% chance of being the avatar"). One match in ten you have all
// four elements and all four fighting styles: 1 fire, 2 grass, 3 water, 4 air (the order of the cards in the menu). Everybody can see it: four
// lights turn round you, the one you are using is the big one. Our own name for it. Loaded after vitals.js.
//   what is shared: health, wood, rest, the ultimate. What each element keeps for itself: how long its V move still needs
// Test: #chosen in the address = always (also #demo-chosen). Tests with any other # never roll.
'use strict';
(() => {
  const K = window.CHOSEN = { CHANCE:.10, stat:{ matches:0, times:0, switches:0 } }, TAU = Math.PI * 2, always = /chosen/.test(HASH), room = () => !!(window.BRNET && BRNET.role);
  K.roll = () => always || !HASH && !navigator.webdriver && !room() && Math.random() < K.CHANCE;
  const new0 = newMatch; newMatch = function(){ new0(); K.stat.matches++; if (player && K.roll()) K.make(player); };
  K.make = e => { e.chosen = { q:{}, orbs:null }; K.stat.times++; };

  /** use another element from now on */
  K.use = (e, k) => {
    const c = e.chosen; if (!c || !EL[k] || e.elem === k || !e.alive) return false; const b = BEND.st(e), part = b.fuel / BEND.LOOK[e.elem].fuel;
    c.q[e.elem] = game.time + Math.max(0, e.cd.q); e.elem = k; e.cd.q = Math.max(0, (c.q[k] || 0) - game.time); b.i = 0; b.pend = null; b.fuel = part * BEND.LOOK[k].fuel; if (b.hold > 0) b.hold = 0;
    for (const n of ['beam', 'ring']) if (b[n]){ e.model.root.remove(b[n]); b[n] = null; }
    K.stat.switches++; if (e === player) setupAbilityHud(); if (SIM || e.state !== 'ground') return true;
    sfx.play(k, e.pos, .7); for (let i = 0; i < 26; i++){ const a = i / 26 * TAU, x = Math.cos(a), z = Math.sin(a); glow.emit(e.pos.x + x * .5, e.pos.y + .3 + i / 26 * 1.5, e.pos.z + z * .5, x * 2.6 - z * 3, 1.6, z * 2.6 + x * 3, C[k], .55, .45, 0, 2); } return true;
  };
  const input0 = playerInput; playerInput = function(){ const e = player; if (e && e.chosen) ORDER.forEach((k, i) => { if (pressed['t' + i]){ pressed['t' + i] = false; K.use(e, k); } }); input0(); };
  // played by the computer (tests, the picture behind the menu): the element that beats whoever is in front
  const bot0 = botThink; botThink = function(e, dt){ bot0(e, dt); const c = e.chosen, T = c && e.ai.target; if (!T || !T.alive || (c.wait = (c.wait || 0) - dt) > 0) return; c.wait = 4 + Math.random() * 3; K.use(e, ORDER.find(k => ELEMENTS.match(k, T.elem) > 0) || ORDER[Math.random() * 4 | 0]); };

  // ---------------------------------------------------------------- the four lights
  const orbs = () => ORDER.map(k => ({ k, big:0 }));                       // nothing solid: each one is made of its element
  const anim0 = animate; animate = function(e, dt){
    anim0(e, dt); const c = e.chosen; if (!c || SIM || !(dt > 0) || !e.alive || e.state !== 'ground' || !e.model.root.visible) return; if (!c.orbs) c.orbs = orbs();
    c.orbs.forEach((o, i) => { o.big += ((o.k === e.elem ? 1 : 0) - o.big) * Math.min(1, dt * 8); const a = game.time * 1.5 + i * TAU / 4, x = e.pos.x + Math.cos(a) * 1.02, z = e.pos.z + Math.sin(a) * 1.02, y = e.pos.y + .78 + Math.sin(game.time * 2.2 + i * TAU / 4) * .10, n = .20 + .20 * o.big, vx = e.vel.x * .8, vy = e.vel.y * .8, vz = e.vel.z * .8;
      if (o.k === 'fire'){ glow.emit(x, y, z, vx, vy + .5, vz, C.fire, n * 1.5, .12); if (Math.random() < .3) glow.emit(x, y, z, vx + rand(-.4, .4), vy + 1.4, vz + rand(-.4, .4), C.ember, .16, .4); }
      else if (o.k === 'water'){ glow.emit(x, y, z, vx, vy, vz, C.water, n * .9, .10); if (Math.random() < .35) dust.emit(x, y, z, vx + rand(-.5, .5), vy + rand(.2, 1), vz + rand(-.5, .5), C.foam, n * .5, .35, 5); }
      else if (o.k === 'grass'){ glow.emit(x, y, z, vx, vy, vz, C.grass, n * .9, .10); if (Math.random() < .25) dust.emit(x, y, z, vx + rand(-.5, .5), vy + rand(.2, .8), vz + rand(-.5, .5), C.leaf, n * .6, .45, 2); }
      else if (Math.random() < .5) glow.emit(x, y, z, vx, vy, vz, C.wind, n * 1.5, .12); });
  };

  // ---------------------------------------------------------------- telling you, once, in the plane
  SND.chosen = v => { [392, 523, 659, 784].forEach((f, i) => { tone(f, .9 - i * .1, 'triangle', .13 * v, null, i * .13); tone(f * 2, .5, 'sine', .04 * v, null, i * .13); }); };
  const start0 = startMatch; startMatch = function(){ start0(); if (!player || !player.chosen || SIM) return; bigMsg('YOU ARE THE CHOSEN ONE', 'All four elements: 1 fire · 2 grass · 3 water · 4 air'); bigT = 5; sfx.play('chosen', null, 1); };
})();

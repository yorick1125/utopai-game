// NINJA WRLD - reward prediction error (the designer 2026-12-10: "I don't feel reward prediction error").
// Dopamine fires on the GAP between the reward you expected and the one you got. Before this file every reward was shown
// in advance and always identical, so the gap was always zero. Now the game sets an expectation, then breaks it:
//  - THE LAPTOP: the HUD says about what it holds. What is really inside is decrypted in slow motion when you drain it:
//    less than expected, normal, x2, x5, a x10 JACKPOT, or a TRAP (x3, but everyone wakes up). You must still reach the exit
//    with it: a big find makes the way out tense.
//  - CRITICAL K.O.: about 1 takedown in 6 hits the jackpot - slow motion, full sage, a longer knockout, a little loot.
//  - THE GOLDEN ONE: now and then one opponent is gold. Never announced. Drop him before you leave.
// Everything is EARNED by playing: nothing here can be bought, staked or lost beyond the floor you're on (no gambling).
// Off in online matches. Tune it here. Test hook: window.Rush (see Rush.force).
'use strict';
(function(){
  //        id          chance  multiplier
  const LOOT = [['dust',   .20, 0.6], ['normal', .42, 1], ['hot', .21, 2], ['trap', .07, 3], ['rare', .08, 5], ['jackpot', .02, 10]];
  const CRIT = 1/6, GOLD = 0.14, GOLD_PAY = 3, PITY = 4;          // PITY: after this many plain laptops, the next one is at least x2
  const LOOK = { dust:['ALMOST EMPTY', '#8fa3c4'], normal:['DECRYPTED', '#2ee6ff'], hot:['OVERCLOCKED', '#4fd8ff'], trap:['IT\'S A TRAP', '#ff4d4d'], rare:['WHALE WALLET', '#c77bff'], jackpot:['JACKPOT', '#ffd84a'] };
  const Rush = window.Rush = { LOOT, force:null, forceCrit:null, forceGold:null, dry:0, slowUntil:0, slow:1 };

  Rush.roll = function(n){
    if (Rush.force) return LOOT.find(l => l[0] === Rush.force);
    let x = Math.random(), hit = LOOT[1];
    for (const l of LOOT){ x -= l[1]; if (x < 0){ hit = l; break; } }
    if (n < 5 && hit[0] === 'trap') hit = LOOT[2];                 // no traps while you are learning
    if (hit[2] < 2 && Rush.dry >= PITY) hit = LOOT[2];
    Rush.dry = hit[2] < 2 ? Rush.dry + 1 : 0;
    return hit;
  };

  // ---- overlay
  const css = document.createElement('style');
  css.textContent = `#rush{position:fixed;left:50%;top:30%;transform:translate(-50%,-50%);z-index:27;pointer-events:none;text-align:center;opacity:0;transition:opacity .25s;font-family:Orbitron,system-ui,sans-serif;width:94vw}
#rush b{display:block;font-size:clamp(26px,6vw,60px);font-weight:900;letter-spacing:3px;text-shadow:0 0 24px currentColor,0 3px 0 #000}
#rush span{display:block;font:700 clamp(18px,3.4vw,30px) 'Share Tech Mono',monospace;color:#fff;margin-top:4px;text-shadow:0 2px 0 #000}
#rush.pop b{animation:rushPop .35s cubic-bezier(.2,2,.4,1)}@keyframes rushPop{0%{transform:scale(.5)}100%{transform:scale(1)}}
#rushV{position:fixed;inset:0;z-index:24;pointer-events:none;opacity:0;transition:opacity .5s}
.rspark{position:fixed;z-index:26;pointer-events:none;width:8px;height:8px;border-radius:2px;left:50%;top:30%}`;
  document.head.appendChild(css);
  const el = document.createElement('div'); el.id = 'rush'; el.innerHTML = '<b></b><span></span>'; document.body.appendChild(el);
  const veil = document.createElement('div'); veil.id = 'rushV'; document.body.appendChild(veil);
  const [word, sub] = el.children; let hideT = 0, run = 0;
  function show(w, s, col, ms){ word.textContent = w; sub.textContent = s; word.style.color = col; el.style.opacity = 1; clearTimeout(hideT); if (ms) hideT = setTimeout(() => el.style.opacity = 0, ms); }
  function pop(w, s, col, ms, sparks){
    show(w, s, col, ms); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    if (!sparks) return;
    veil.style.background = `radial-gradient(circle, transparent 40%, ${col}66)`; veil.style.opacity = 1; setTimeout(() => veil.style.opacity = 0, 500);
    for (let i = 0; i < sparks; i++){ const d = document.createElement('div'); d.className = 'rspark'; d.style.background = i % 3 ? col : '#fff'; document.body.appendChild(d);
      const a = i/sparks*Math.PI*2, r = 120 + Math.random()*260;   // an even, symmetric burst
      d.animate([{ transform:'translate(0,0) scale(1.4)', opacity:1 }, { transform:`translate(${Math.cos(a)*r}px,${Math.sin(a)*r*.7 + 60}px) rotate(400deg) scale(.3)`, opacity:0 }], { duration:700 + Math.random()*500, easing:'cubic-bezier(.1,.8,.4,1)' }).onfinish = () => d.remove(); }
    if (navigator.vibrate) try { navigator.vibrate(sparks > 30 ? [60, 40, 120] : 40); } catch (e) {}
  }
  const at = s => ac ? ac.currentTime + s : 0;
  const chord = (notes, vol, gap = .07) => notes.forEach((f, i) => { tone(f, .5, 'triangle', vol, at(i*gap)); tone(f*2, .35, 'sine', vol*.5, at(i*gap)); });

  // ---- slow motion: the world eases down for a beat, then back
  function slowmo(k, ms){ Rush.slow = k; Rush.slowUntil = performance.now() + ms; }
  const _update = update;
  update = function(dt){ return _update.call(this, dt*(performance.now() < Rush.slowUntil ? Rush.slow : 1)); };

  const pay = (frac, bucks) => {                                   // a small reward on the spot: coins in compete, B-Bucks in training
    if (MODE === 'compete' || IN514){ const c = F.base*frac*(MODE === 'compete' ? 1 : TRAIN_PAY); btc += c; saveProgress(); renderStats(); return '+' + fmtNum(c) + ' BTC'; }
    if (window.NWMeta) NWMeta.addBucks(bucks, ''); return '+' + bucks + ' B-BUCKS';
  };

  // ---- THE LAPTOP: about one second of "decrypting", then the truth
  function reveal(hit){
    const [id, , mult] = hit, [name, col] = LOOK[id], big = mult >= 3, my = ++run, floor = F, t0 = performance.now(), LEN = 950;
    slowmo(.3, LEN); const compete = MODE === 'compete', target = floor.reward;
    for (let i = 0; i < 9; i++) tone(260*Math.pow(1.12, i), .07, 'square', .05, at(i*.1));      // the cue: you know something is coming, not what
    (function spin(){
      if (my !== run || F !== floor || state !== 'play'){ if (my === run) el.style.opacity = 0; return; }
      if (performance.now() - t0 < LEN){ show('DECRYPTING', compete ? fmtNum(floor.base*(.4 + Math.random()*9)) + ' BTC' : Array.from({ length:8 }, () => '01X#'[Math.random()*4|0]).join(''), '#7fb8ff', 0); return setTimeout(spin, 45); }
      const usual = mult === 1 || (mult < 1 && !compete) ? '' : '  (x' + mult + ')';
      pop(name, (compete ? fmtNum(target) + ' BTC' : id === 'normal' ? 'ACCESS GRANTED' : mult < 1 ? 'NOTHING EXTRA' : 'FLOOR BONUS') + usual, col, big ? 2600 : 1500, id === 'jackpot' ? 60 : big ? 36 : mult > 1 ? 18 : 0);
      if (id === 'dust') { tone(300, .18, 'triangle', .07); tone(220, .3, 'triangle', .07, at(.15)); }
      else if (id === 'normal') chord([523, 659], .06);
      else if (id === 'hot') chord([523, 659, 784], .08);
      else if (id === 'rare') { slowmo(.4, 450); shake = .3; chord([523, 659, 784, 1046, 1318], .09); }
      else if (id === 'jackpot') { slowmo(.3, 900); shake = .5; tone(65, .9, 'sine', .5, 0, 32); chord([523, 659, 784, 1046, 1318, 1568, 2093], .1, .08); }
      else { slowmo(.4, 400); shake = .4; for (let i = 0; i < 4; i++) tone(440, .16, 'sawtooth', .09, at(i*.22), 660);
        for (const g of foes()){ g.down = 0; g.react && !chase.move && (g.react = null); }       // everyone is back on his feet
        if (!compete){ meter = 1; lastSeen = { x:P.x, z:P.z }; } }
      if (big) toast(id === 'trap' ? 'They are all awake. Get it out of here!' : 'Now get it out alive.');
    })();
  }

  // ---- THE GOLDEN ONE
  function gild(g){
    g.gold = true;
    const mat = own(new THREE.MeshBasicMaterial({ color:0xffc83a, transparent:true, opacity:.2, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide }));
    const aura = new THREE.Mesh(new THREE.CylinderGeometry(.42, .55, 2.0, 24, 1, true), mat); aura.position.y = 1; g.m.g.add(aura);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.3, .025, 8, 32), own(new THREE.MeshBasicMaterial({ color:0xffd84a }))); ring.rotation.x = Math.PI/2; ring.position.y = 2.05; g.m.g.add(ring);
    g.halo = [aura, ring]; if (g.tag) g.name = '★ ' + g.name;
  }
  const _startFloor = startFloor;
  startFloor = function(n, quick){
    run++; el.style.opacity = 0; Rush.slowUntil = 0;
    const r = _startFloor.call(this, n, quick);
    F.base = F.reward; F.loot = null;
    if (ONLINE) return r;
    const lap = devices.find(d => d.name === 'LAPTOP');
    if (lap){ const hack = lap.hack; lap.hack = function(){
      const floor = F, hit = Rush.roll(n); floor.loot = hit; floor.reward = floor.base*hit[2];
      hack.call(lap); if (F !== floor) return;
      $('toast').style.opacity = 0; reveal(hit);
    }; }
    const pool = MODE === 'compete' ? rivals : guards;
    if (pool.length && (Rush.forceGold !== null ? Rush.forceGold : n > 1 && Math.random() < GOLD)) gild(pool[Math.random()*pool.length|0]);
    return r;
  };

  // ---- CRITICAL K.O.
  const _updateMove = updateMove;
  updateMove = function(dt){
    const g = chase.move && chase.move.g, k0 = kos, r = _updateMove.call(this, dt);
    if (kos > k0 && g && !ONLINE){
      if (g.gold){
        g.gold = false; for (const h of g.halo) h.visible = false; if (g.tag) g.name = g.name.replace('★ ', '');
        slowmo(.3, 900); shake = .5; sage = sageMax(); renderSage(); tone(65, .9, 'sine', .5, 0, 32); chord([659, 784, 988, 1318, 1568, 1976], .1);
        pop('GOLDEN K.O.', pay(GOLD_PAY, 60), '#ffd84a', 2400, 48);
      } else if (Rush.forceCrit !== null ? Rush.forceCrit : Math.random() < CRIT){
        slowmo(.35, 650); shake = .4; sage = sageMax(); g.down += koTime()*.75; renderSage(); tone(80, .5, 'sine', .45, 0, 40); chord([784, 988, 1318], .09);
        pop('CRITICAL K.O.', 'SAGE FULL · ' + pay(.25, 10), '#ff9a2e', 1500, 24);
      }
    }
    return r;
  };

  // ---- training pays no coins, so its laptop pays B-Bucks (only when it beat the usual)
  const _cleared = floorCleared;
  floorCleared = function(){
    const hit = !ONLINE && F.loot, r = _cleared.apply(this, arguments);
    if (hit && hit[2] > 1 && MODE !== 'compete' && !IN514 && window.NWMeta) NWMeta.addBucks(15*hit[2], LOOK[hit[0]][0]);
    return r;
  };
  Rush.lootLine = () => { const h = !ONLINE && F.loot; return h && h[2] !== 1 ? `<span style="color:${LOOK[h[0]][1]}">${LOOK[h[0]][0]} x${h[2]}</span>` : ''; };
})();

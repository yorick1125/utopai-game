// NINJA WRLD - fight layer (Notion "Realistic MMA movement with anime combat feel", 2026-11-30).
// UFC-style DEFENSE on top of the existing strikes, plus an original synthesized street soundtrack.
//  - GUARD: hold Q or right mouse (touch: GUARD). Hands up in a high guard; blocked hits never knock you down
//    or cost your hack, but each block drains sage energy (your stamina). Out of sage = the guard breaks.
//  - PARRY: guard in the last 0.25 s before a hit lands -> the attacker is staggered for 1.1 s (counter window),
//    no sage cost, "PARRY" flash. Timing beats mashing - that's the UFC feel.
//  - SOUNDTRACK: an original 2015-2020-style trap beat (808 slides, triplet hi-hat rolls, clap, dark bell melody),
//    built from oscillators at runtime - nothing licensed. Plays when the licensed playlist is off (the default).
// Loaded after the game and meta.js; hooks hitPlayer and the animation mixer, changes no other rules.
'use strict';
(function(){
  const GUARD_COST = 9, PARRY_WIN = 0.25, STAGGER = 1.1;
  let guard = false, guardAt = -99, lastPress = -99, guardK = 0;

  // ---- input
  window.NWGuard = () => guard; window.NWSetGuard = on => setGuard(on);
  const setGuard = on => {
    if (on && !guard){ const t = typeof now !== 'undefined' ? now : 0; guardAt = t >= lastPress && t - lastPress < 0.5 ? -99 : t; lastPress = t; }   // tapping it like mad is not a parry
    guard = on;
  };
  addEventListener('keydown', e => { if (e.code === 'KeyQ' && !e.repeat && !(e.target && e.target.tagName === 'INPUT')) setGuard(true); });
  addEventListener('keyup', e => { if (e.code === 'KeyQ') setGuard(false); });
  addEventListener('mousedown', e => { if (e.button === 2) setGuard(true); });
  addEventListener('mouseup', e => { if (e.button === 2) setGuard(false); });
  addEventListener('contextmenu', e => { if (typeof state !== 'undefined' && state === 'play') e.preventDefault(); });
  const pad = document.getElementById('btnCover');
  if (pad){
    const b = document.createElement('div'); b.id = 'btnGuard'; b.className = 'tbtn'; b.textContent = 'GUARD';
    pad.parentNode.insertBefore(b, pad.nextSibling);
    b.addEventListener('touchstart', e => { setGuard(true); e.preventDefault(); }, { passive:false });
    for (const ev of ['touchend', 'touchcancel']) b.addEventListener(ev, e => { setGuard(false); e.preventDefault(); }, { passive:false });
  }
  const css = document.createElement('style');
  css.textContent = '#btnGuard{width:70px;height:70px;font-size:16px;right:calc(max(22px,env(safe-area-inset-right)) + 104px);bottom:calc(max(20px,env(safe-area-inset-bottom)) + 78px)}#nwParry{position:fixed;left:50%;top:40%;transform:translate(-50%,-50%) scale(1);z-index:26;font:900 64px system-ui,sans-serif;color:#4fd8ff;text-shadow:0 0 18px #4fd8ff,0 4px 0 #000;opacity:0;pointer-events:none;transition:opacity .25s,transform .25s}';
  document.head.appendChild(css);
  const parryEl = document.createElement('div'); parryEl.id = 'nwParry'; parryEl.textContent = 'PARRY'; document.body.appendChild(parryEl);
  function flashWord(txt, col){
    parryEl.textContent = txt; parryEl.style.color = col; parryEl.style.textShadow = '0 0 18px ' + col + ',0 4px 0 #000';
    parryEl.style.opacity = 1; parryEl.style.transform = 'translate(-50%,-50%) scale(1.15)';
    setTimeout(() => { parryEl.style.opacity = 0; parryEl.style.transform = 'translate(-50%,-50%) scale(1)'; }, 380);
  }

  window.NWWord = flashWord;
  // ---- blocked / parried hits
  if (typeof hitPlayer === 'function'){
    const orig = hitPlayer;
    hitPlayer = function(final, from, kind){
      const t = typeof now !== 'undefined' ? now : 0;
      const solo = window.Duel && !ONLINE;
      if (solo && chase.move) return orig.apply(this, arguments);      // no guarding in the middle of your own swing
      if (guard && t >= guardAt && t - guardAt <= PARRY_WIN){                        // perfect timing
        if (from && solo) Duel.parried(from); else if (from) { from.down = t + STAGGER; from.atk = null; }
        flashWord('PARRY', '#4fd8ff'); tick(1400, 0.08); impactSfx && impactSfx('jab', 0.6, false);
        guardAt = -99; return;
      }
      if (guard && typeof sage !== 'undefined' && sage >= GUARD_COST){ // a solid block: pushed back, nothing lost
        sage -= GUARD_COST; if (typeof renderSage === 'function') renderSage();
        if (from && typeof P !== 'undefined'){ P.x += Math.sin(from.yaw) * 0.12; P.z += Math.cos(from.yaw) * 0.12; }
        flashWord('BLOCK', '#ffd86b'); tick(260, 0.1); if (typeof shake !== 'undefined') shake = 0.08;
        return;
      }
      if (guard) flashWord('GUARD BROKEN', '#ff4d4d');
      return orig.apply(this, arguments);
    };
  }
  function tick(f, v){
    if (typeof ac === 'undefined' || !ac || typeof master === 'undefined') return;
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.value = f;
    g.gain.setValueAtTime(v, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.12);
    o.connect(g); g.connect(master); o.start(); o.stop(ac.currentTime + 0.13);
  }

  // ---- high guard pose: forearms up in front of the face, chin tucked, blended in and out
  const origUpdate = THREE.AnimationMixer.prototype.update;
  THREE.AnimationMixer.prototype.update = function(dt){
    const r = origUpdate.call(this, dt);
    if (typeof chase === 'undefined' || !chase || this !== chase.mixer) return r;
    const want = guard && (location.hash.includes('-guard') || (typeof state !== 'undefined' && state === 'play')) && !(chase.downUntil > now) ? 1 : 0;
    guardK += (want - guardK) * Math.min(1, dt * 14);
    if (guardK > 0.01){
      // a high guard on the game's own aiming helper: elbows in, forearms up in front of the face, chin tucked
      const k = guardK;
      aimDir(chase, 'LeftArm', 'LeftForeArm', L(0.22, -0.45, 0.85), k);  aimDir(chase, 'LeftForeArm', 'LeftHand', L(-0.3, 0.92, 0.25), k);
      aimDir(chase, 'RightArm', 'RightForeArm', L(-0.22, -0.45, 0.85), k); aimDir(chase, 'RightForeArm', 'RightHand', L(0.3, 0.92, 0.25), k);
      const sp = chase.bones.Spine; if (sp) sp.rotateX(0.15 * k);
    }
    return r;
  };

  // ---- original trap beat (WebAudio, scheduled with a look-ahead clock)
  const BPM = 140, STEP = 60 / BPM / 4;                          // 16th notes; half-time feel (clap on beat 3)
  const ROOT = 43.65;                                             // F1
  const BASS = [0, -1, -1, -1, -1, -1, 0, -1, -1, -1, 3, -1, -1, -1, -1, -1, 0, -1, -1, -1, -1, -1, 0, -1, -1, 7, -1, -1, 5, -1, -1, -1];
  const BELL = [12, -1, -1, 15, -1, -1, 17, -1, 15, -1, -1, -1, 13, -1, 12, -1, 12, -1, -1, 15, -1, -1, 20, -1, 19, -1, 17, -1, 15, -1, -1, -1];
  let beatOn = false, nextT = 0, step = 0, bus = null, timer = 0;
  function beatAllowed(){ return typeof EDITION !== 'undefined' && EDITION.beat && !EDITION.music && typeof ac !== 'undefined' && ac && typeof master !== 'undefined'; }
  function startBeat(){
    if (beatOn || !beatAllowed()) return;
    bus = ac.createGain(); bus.gain.value = 0.32; bus.connect(master);
    beatOn = true; nextT = ac.currentTime + 0.1; step = 0;
    timer = setInterval(schedule, 50);
  }
  function hz(semi){ return ROOT * Math.pow(2, semi / 12); }
  function env(node, t, a, peak, d){ node.gain.setValueAtTime(0.0001, t); node.gain.exponentialRampToValueAtTime(peak, t + a); node.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function noise(t, dur, hp, v){
    const len = Math.ceil(ac.sampleRate * dur), buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = buf; f.type = 'highpass'; f.frequency.value = hp; s.connect(f); f.connect(g); g.connect(bus); env(g, t, 0.002, v, dur); s.start(t); s.stop(t + dur + 0.02);
  }
  function play808(t, semi, len){
    const o = ac.createOscillator(), g = ac.createGain(), ws = ac.createWaveShaper(), c = new Float32Array(256);
    for (let i = 0; i < 256; i++){ const x = i / 128 - 1; c[i] = Math.tanh(x * 2.5); }
    ws.curve = c; o.type = 'sine';
    o.frequency.setValueAtTime(hz(semi) * 2.2, t); o.frequency.exponentialRampToValueAtTime(hz(semi), t + 0.05);   // punch + glide
    o.connect(ws); ws.connect(g); g.connect(bus); env(g, t, 0.004, 0.9, len); o.start(t); o.stop(t + len + 0.05);
  }
  function bell(t, semi){
    for (const [mul, v] of [[1, 0.09], [2.01, 0.035], [3.98, 0.015]]){
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = hz(semi + 24) * mul;
      o.connect(g); g.connect(bus); env(g, t, 0.003, v, 0.7); o.start(t); o.stop(t + 0.8);
    }
  }
  function schedule(){
    if (!beatOn) return;
    const playing = typeof state !== 'undefined' && (state === 'play' || state === 'sys');
    while (nextT < ac.currentTime + 0.2){
      const s = step % 32, t = nextT;
      if (playing){
        if (BASS[s] >= 0) play808(t, BASS[s], STEP * 5);
        if (s % 16 === 8) { noise(t, 0.18, 1200, 0.5); noise(t + 0.012, 0.15, 2500, 0.3); }   // clap on 3
        const roll = (s >= 28) ? 3 : (s % 8 === 6 ? 2 : 1);                                   // triplet / 32nd rolls
        for (let r = 0; r < roll; r++) noise(t + r * STEP / roll, 0.03, 8000, s % 4 === 0 ? 0.16 : 0.1);
        if (BELL[s] >= 0 && Math.floor(step / 32) % 2 === 1) bell(t, BELL[s]);                // melody every other bar
      }
      nextT += STEP; step++;
    }
  }
  // start once the game has an audio context (after the first click into a floor)
  const poll = setInterval(() => { if (beatAllowed()){ startBeat(); clearInterval(poll); } }, 500);

  // test hook: #...-fighttest -> FIGHT TEST PASS / FAIL in #fightResult
  if (location.hash.includes('fighttest')){
    const out = [];
    if (!hitPlayer.toString().includes('PARRY')) out.push('hitPlayer not hooked');
    if (BASS.length !== 32 || BELL.length !== 32) out.push('pattern length');
    const r = document.createElement('div'); r.id = 'fightResult'; r.textContent = out.length ? 'FIGHT TEST FAIL ' + out.join('; ') : 'FIGHT TEST PASS';
    document.body.appendChild(r);
  }
  // test hook: #...-guard -> hold the guard (screenshots)
  const SHOT_GUARD = location.hash.includes('-guard');
  if (SHOT_GUARD) guard = true;
})();

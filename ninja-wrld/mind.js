// NINJA WRLD - MIND LAYER (Notion "Ninja World", Claude's design 2026-11-30, built 2026-12-25). Loaded after ufc.js.
// Every mechanic gives information first, takes it away, then asks for it. Harder = more to hold, never faster buttons.
//   1 RECON       TRAIN, floor 3+: an overhead look at the guards' routes and the wallet code, then lights out. T = look again (15 sage)
//   2 WALLET CODE the digits hang on the walls (walk close and they light up again); the laptop asks for them: as shown, backwards or low to high
//   3 FEINTS      red "!" = a real strike, guard it. Yellow "?" = bait: keep your hands and he is open. (hooks in duel.js)
//   4 RULE FLOORS every 10th floor flips one rule (yellow is real, red is bait), from floor 50 the code is backwards too
//   5 BREATHS     meditation room, optional: count the glows, tap on every 4th
//   6 THE TOWER   COMPETE from floor 11: win to ascend, lose to descend one floor, never below your last ten (11, 21, 31...)
// Each skill has its own staircase: 2 clean in a row = harder, 1 miss = easier. FOCUS rank = game skill only, no claims about the brain.
'use strict';
(function(){
  const M = window.NWMeta, DEBUG = location.hash.length > 1, clampN = (v, a, b) => Math.min(b, Math.max(a, v));
  const def = { code:1, feint:1, breath:1, run:{}, best:3, rules:0 }, S = Object.assign(def, (M && M.ls.get('nw_focus', {})) || {});
  const save = () => { if (M) M.ls.set('nw_focus', S); show(); };
  function score(skill, ok){ if (ok){ if ((S.run[skill] = (S.run[skill] || 0) + 1) >= 2){ S.run[skill] = 0; S[skill] = Math.min(10, S[skill] + 1); } } else { S.run[skill] = 0; S[skill] = Math.max(1, S[skill] - 1); } save(); }
  const RANKS = ['E', 'D', 'C', 'B', 'A', 'S'], points = () => S.code + S.feint + S.breath - 3 + Math.min(6, S.rules), focus = () => RANKS[clampN(Math.floor(points()/5), 0, 5)];

  // ---------- look ----------
  const css = document.createElement('style'); css.textContent = `
#mdRecon{position:fixed;inset:0;z-index:28;display:none;pointer-events:none;font-family:'Share Tech Mono',monospace;color:#dff6ff;text-align:center}
#mdRecon svg{position:absolute;inset:0;width:100%;height:100%} #mdRecon .t{position:absolute;left:0;right:0;top:5%;font-size:26px;letter-spacing:5px;text-shadow:0 2px 8px #000} #mdRecon .t small{display:block;font-size:15px;letter-spacing:2px;opacity:.85;margin-top:6px}
#mdRecon .bar{position:absolute;left:50%;bottom:7%;width:260px;height:6px;margin-left:-130px;background:#ffffff33;border-radius:4px;overflow:hidden} #mdRecon .bar i{display:block;height:100%;background:#2ee6ff}
.mdDig{position:absolute;transform:translate(-50%,-50%);background:#04142af2;border:2px solid #2ee6ff;border-radius:10px;padding:4px 12px 6px;font:900 34px/1 system-ui,sans-serif;color:#fff} .mdDig small{display:block;font-size:12px;color:#2ee6ff;margin-bottom:3px;letter-spacing:1px}
body.mdRc #tags{visibility:hidden}
#mdPad{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:45;display:none;width:min(330px,90vw);box-sizing:border-box;padding:18px;text-align:center;color:#dff6ff;font-family:'Share Tech Mono',monospace}
#mdPad h3{margin:0 0 4px;letter-spacing:4px;font-size:18px} #mdPad .rule{font-size:19px;color:#ffd84a;margin:6px 0 10px;letter-spacing:1px} #mdPad .slots{display:flex;justify-content:center;gap:6px;margin-bottom:12px} #mdPad .slots b{width:32px;height:42px;line-height:42px;border-bottom:3px solid #2ee6ff;font-size:28px;background:#ffffff10}
#mdPad .keys{display:grid;grid-template-columns:repeat(3,1fr);gap:7px} #mdPad .keys button{font:800 22px system-ui,sans-serif;padding:11px 0;color:#fff;background:#10345c;border:1px solid #2f8bff;border-radius:9px;cursor:pointer} #mdPad .keys button:hover{background:#1a4d85} #mdPad.bad{animation:mdShake .3s}
@keyframes mdShake{25%{margin-left:-10px}75%{margin-left:10px}}
#mdRe{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:30;display:none;font:700 13px system-ui,sans-serif;color:#dff6ff;background:#04142ac0;border:1px solid #2ee6ff;border-radius:9px;padding:7px 12px;cursor:pointer}
.rtag .feint{color:#ffd84a;font-weight:bold;font-size:30px}
body:not(.touch) #mdRe{bottom:74px} body:not(.touch) #tlBar{bottom:116px} body.tlOn #toast{bottom:206px!important;top:auto!important}
#btnBreath{transition:none} #focusRow{margin-top:6px}`;
  document.head.appendChild(css);
  const el = (id, cls) => { const d = document.createElement('div'); d.id = id; if (cls) d.className = cls; document.body.appendChild(d); return d; };
  const rec = el('mdRecon'), pad = el('mdPad', 'sysbox'), re = el('mdRe'); re.textContent = '[T] RECON AGAIN · 15 SAGE';
  if (TOUCH) re.textContent = 'RECON AGAIN · 15 SAGE';
  const row = document.createElement('div'); row.id = 'focusRow'; row.className = 'stat'; const wal = document.querySelector('#stats .wal'); if (wal) wal.parentNode.insertBefore(row, wal);
  function show(){ row.innerHTML = `<div class="row"><span>FOCUS</span><b>RANK ${focus()}</b></div><div class="fx">Longest code ${S.best} · feints read ${S.reads || 0} · rule floors ${S.rules}</div>`; }
  show();

  const Mind = window.Mind = { on:false, code:null, flip:false, extra:0, S, focus, score };
  const solo = () => !ONLINE && !(window.TG && TG.on);

  // ---------- 3 + 4: feints ----------
  Mind.feintOdds = () => solo() ? 0.12 + S.feint*0.035 : 0;
  Mind.tell = a => (!!a.feint !== Mind.flip) ? '<div class="feint">?</div>' : '<div class="warn">!</div>';
  let heldTaught = 0;
  Mind.feintDone = g => {                                              // he pulled it: did you bite?
    if (!solo()) return;
    if (window.NWGuard && NWGuard()){ sage = Math.max(0, sage - 10); renderSage(); score('feint', false); if (heldTaught++ < 3) toast(Mind.flip ? 'BAITED. On this floor red is the bait' : 'BAITED. Yellow is a bait: keep your hands down'); tone(180, 0.18, 'sawtooth', 0.05); }
    else { g.open = now + 1.0; S.reads = (S.reads || 0) + 1; score('feint', true); toast('READ HIM. He is open!'); tone(1180, 0.09, 'triangle', 0.08); }
  };

  // ---------- 2: the code on the walls ----------
  let panels = [];
  const ORD = ['1ST', '2ND', '3RD', '4TH', '5TH', '6TH', '7TH'];
  function digitTex(i, d, lit){ return floorTexture(128, 128, (g, w, h) => { g.fillStyle = lit ? '#06264a' : '#070c14'; g.fillRect(0, 0, w, h); g.strokeStyle = lit ? '#2ee6ff' : '#1c2a3c'; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10);
    g.textAlign = 'center'; g.fillStyle = lit ? '#2ee6ff' : '#33465e'; g.font = 'bold 22px monospace'; g.fillText(ORD[i], w/2, 32); g.fillStyle = lit ? '#fff' : '#22303f'; g.font = 'bold 76px sans-serif'; g.fillText(lit ? d : '·', w/2, 106); }); }
  function setup(n){
    Mind.code = null; panels = []; Mind.flip = n % 10 === 0 && solo(); Mind.extra = 0; Mind.clean = true;
    const lap = devices.find(d => d.name === 'LAPTOP');
    if (!lap || MODE === 'compete' || n < 3 || !solo()) return;
    const len = clampN(3 + Math.floor((S.code - 1)/2), 3, 7), digits = []; while (digits.length < len){ const d = Math.floor(Math.random()*10); if (!digits.includes(d)) digits.push(d); }
    const rules = S.code < 4 ? ['same'] : S.code < 6 ? ['same', 'back'] : ['same', 'back', 'sort'], rule = Mind.flip && n >= 50 ? 'back' : rules[Math.floor(Math.random()*rules.length)];
    const answer = rule === 'back' ? digits.slice().reverse() : rule === 'sort' ? digits.slice().sort((a, b) => a - b) : digits;
    Mind.code = { digits, rule, answer:answer.join(''), solved:false, lockT:-1, typed:'' }; Mind.extra = 30;
    // mirrored slots: the four diagonal walls, two panels each
    const side = 2*W*(Math.SQRT2 - 1), slots = []; for (const off of [-1, 1]) for (const k of [7, 1, 5, 3]) slots.push([k, off]);
    for (let i = slots.length - 1; i > 0; i--){ const j = Math.floor(Math.random()*(i + 1)); [slots[i], slots[j]] = [slots[j], slots[i]]; }
    digits.forEach((d, i) => { const [k, off] = slots[i], phi = -Math.PI/2 + k*Math.PI/4, ux = Math.cos(phi), uz = Math.sin(phi), r = W - 0.2;
      const on = digitTex(i, d, true), dark = digitTex(i, d, false), m = add(new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.72), own(new THREE.MeshBasicMaterial({ map:dark }))));
      m.position.set(ux*r - uz*off*side*0.24, 1.55, uz*r + ux*off*side*0.24); m.rotation.y = Math.atan2(-ux, -uz); panels.push({ m, on, dark, d, i, lit:false }); });
    const can = lap.can, why = lap.why;
    lap.can = () => Mind.code && !Mind.code.solved && can() ? false : can();
    lap.why = () => !can() ? why() : now < Mind.code.lockT ? `LOCKED ${Math.ceil(Mind.code.lockT - now)}s` : TOUCH ? 'CODE NEEDED · TAP HACK' : 'CODE NEEDED · CLICK';
    lap.isLap = true;
  }

  // ---------- 1: recon ----------
  let rT = 0, rDur = 0, saved = null, first = false;
  function recon(again){
    if (again){ if (sage < 15) return toast('Not enough sage to look again'); sage -= 15; renderSage(); Mind.clean = false; }
    first = !again; state = 'recon'; clearInput(); rT = 0; rDur = again ? 4 : 5 + Mind.code.digits.length*0.6;
    saved = { near:camera.near, far:scene.fog.far, nf:scene.fog.near, pos:camera.position.clone(), rot:camera.rotation.clone() };
    const half = Math.tan(camera.fov*Math.PI/360), h = Math.max(W*1.28/half, W*1.12/(half*camera.aspect)) + H;
    camera.near = h - H + 0.75; camera.updateProjectionMatrix(); scene.fog.near = 900; scene.fog.far = 1000;
    camera.position.set(0, h, 0); camera.rotation.set(-Math.PI/2, 0, 0); camera.updateMatrixWorld(true);
    const px = (x, y, z) => { const q = new THREE.Vector3(x, y, z).project(camera); return [(q.x + 1)/2*innerWidth, (1 - q.y)/2*innerHeight]; };
    let svg = '';
    for (const g of guards){ const p = g.wps.map(([i, j]) => px(cellX(i), 0, cellZ(j))); if (p.length > 1) svg += `<polygon points="${p.map(q => q.join()).join(' ')}" fill="none" stroke="#ff5a6a" stroke-width="3" stroke-dasharray="9 7"/>`; svg += p.map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="6" fill="#ff5a6a"/>`).join(''); }
    { const q = px(P.x, 0, P.z); svg += `<circle cx="${q[0]}" cy="${q[1]}" r="9" fill="none" stroke="#2ee6ff" stroke-width="4"/>`; }
    rec.innerHTML = `<svg>${svg}</svg><div class="t">RECON<small>Remember the code and the red routes</small></div>` + panels.map(p => { const k = 0.93, q = px(p.m.position.x*k, 1, p.m.position.z*k); return `<div class="mdDig" style="left:${q[0]}px;top:${q[1]}px"><small>${ORD[p.i]}</small>${p.d}</div>`; }).join('') + '<div class="bar"><i></i></div>';
    rec.style.display = 'block'; document.body.classList.add('mdRc'); tone(520, 0.12, 'sine', 0.06);
  }
  function endRecon(){
    if (state !== 'recon') return; rec.style.display = 'none'; document.body.classList.remove('mdRc'); camera.near = saved.near; camera.updateProjectionMatrix(); scene.fog.near = saved.nf; scene.fog.far = saved.far; chase.camT = null;
    state = 'play'; tone(240, 0.25, 'sine', 0.08); $('flash').style.opacity = 0;
    if (first && window.NWTools && NWTools.wants()){ first = false; NWTools.open(lock); } else lock();
  }
  re.onclick = e => { e.stopPropagation(); if (state === 'play' && Mind.code && !Mind.code.solved) recon(true); };
  re.addEventListener('mousedown', e => e.stopPropagation());

  // ---------- the keypad: no countdown, the floor waits while you think ----------
  const RULE = { same:'In order', back:'Backwards, last one first', sort:'From low to high' };
  function openPad(){ const c = Mind.code; state = 'pad'; clearInput(); if (document.exitPointerLock) document.exitPointerLock(); c.typed = ''; draw(); pad.style.display = 'block'; }
  function closePad(){ if (state !== 'pad') return; pad.style.display = 'none'; state = 'play'; clearInput(); lock(); }
  function draw(){ const c = Mind.code; pad.innerHTML = `<h3>WALLET CODE</h3><div class="rule">${RULE[c.rule]}</div><div class="slots">${[...c.answer].map((_, i) => `<b>${c.typed[i] || ''}</b>`).join('')}</div><div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, '✕'].map(k => `<button data-k="${k}">${k}</button>`).join('')}</div>`; if (LANG === 'fr' && window.toFR) {} }
  function press(k){
    const c = Mind.code; if (k === '✕') return closePad(); if (k === '⌫'){ c.typed = c.typed.slice(0, -1); return draw(); }
    if (c.typed.length >= c.answer.length) return; c.typed += k; tone(600 + 60*k, 0.05, 'square', 0.05); draw();
    if (c.typed.length < c.answer.length) return;
    if (c.typed === c.answer){
      c.solved = true; S.best = Math.max(S.best, c.answer.length); if (Mind.clean) score('code', true); else save();
      tone(880, 0.12, 'triangle', 0.1); tone(1320, 0.2, 'triangle', 0.1, ac && ac.currentTime + 0.1); toast('Code accepted. Drain it!'); setTimeout(closePad, 260);
    } else {
      Mind.clean = false; score('code', false); c.lockT = now + 10; pad.classList.remove('bad'); void pad.offsetWidth; pad.classList.add('bad'); tone(160, 0.3, 'sawtooth', 0.08);
      const lap = devices.find(d => d.name === 'LAPTOP'), g = guards.filter(o => !(o.down > now)).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0];
      if (g){ g.yaw = Math.atan2(lap.pos.x - g.x, lap.pos.z - g.z); g.wait = 2; }
      toast('Wrong code. Laptop locked 10 s, a guard is looking'); setTimeout(closePad, 420);
    }
  }
  pad.addEventListener('mousedown', e => e.stopPropagation()); pad.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('[data-k]'); if (b) press(b.dataset.k); });
  addEventListener('keydown', e => {
    if (state === 'pad'){ e.stopImmediatePropagation(); e.preventDefault(); const d = e.key; if (/^[0-9]$/.test(d)) press(d); else if (e.code === 'Backspace') press('⌫'); else if (e.code === 'Escape') press('✕'); return; }
    if (state === 'recon'){ if (['Space', 'Enter'].includes(e.code)){ e.stopImmediatePropagation(); e.preventDefault(); if (rT > 0.6) endRecon(); } return; }
    if (e.code === 'KeyT' && !e.repeat && state === 'play' && !paused() && Mind.code && !Mind.code.solved && !typing(e)) recon(true);
  }, true);
  addEventListener('pointerdown', () => { if (state === 'recon' && rT > 0.6) endRecon(); });

  // ---------- hooks ----------
  let inStart = false, dropTo = 0;
  const _sys = showSys; showSys = function(html, next, auto){
    if (!inStart) return _sys.apply(this, arguments);
    const add = []; if (Mind.flip) add.push('<span class="v">RULE SWITCH: yellow ? is real, red ! is the bait</span>'); if (Mind.code) add.push('<span class="g">The laptop wants a code. Watch the walls</span>');
    if (add.length) html = html.replace(/<\/div>$/, '<br>' + add.join('<br>') + '</div>');
    return _sys.call(this, html, () => { next(); if (Mind.code && state === 'play') recon(false); }, auto ? auto + (Mind.flip ? 1.4 : 0) : auto);
  };
  const _start = startFloor; startFloor = function(n, quick){
    if (quick && dropTo) n = dropTo; dropTo = 0; if (state === 'recon'){ first = false; endRecon(); } pad.style.display = 'none';
    const _build = buildFloor; buildFloor = function(k){ _build(k); setup(k); }; inStart = true;
    try { return _start.call(this, n, quick); } finally { inStart = false; buildFloor = _build; }
  };
  const checkpoint = n => Math.floor((n - 1)/10)*10 + 1;
  Mind.fall = n => n <= 10 ? n : Math.max(checkpoint(n), n - 1);
  for (const name of ['busted', 'outplayed']){ const f = window[name]; window[name] = function(){
    const n = floorN, down = MODE === 'compete' && solo() && Mind.fall(n) < n; if (down){ dropTo = Mind.fall(n); reachedC = Math.max(checkpoint(n), Math.min(reachedC, dropTo)); saveProgress(); }
    const r = f.apply(this, arguments); if (down) setTimeout(() => { const s = $('endSub'); if (!/DOWN TO/.test(s.textContent)) s.textContent += ` · DOWN TO FLOOR ${Mind.fall(n)}`; }, 0); return r; }; }
  const _clear = floorCleared; floorCleared = function(){ if (Mind.flip && solo()){ S.rules++; save(); } return _clear.apply(this, arguments); };
  const _menu = toMenu; toMenu = function(){ dropTo = 0; if (state === 'recon'){ first = false; endRecon(); } pad.style.display = rec.style.display = 'none'; const r = _menu.apply(this, arguments); show(); return r; };

  // ---------- 5: breath counting ----------
  const PERIOD = 3.4, every = () => 4 + Math.floor((S.breath - 1)/3), btn = document.createElement('button'); btn.className = 'btn zm'; btn.id = 'btnBreath'; $('btnZen').parentNode.appendChild(btn);
  let bt0 = -1, hits = 0, used = -1;
  btn.onclick = e => { e.stopPropagation(); if (!zen) return; if (bt0 < 0){ bt0 = zen.t + 0.6; hits = 0; used = -1; tone(396, 0.8, 'sine', 0.05); return; }
    const n = Math.floor((zen.t - bt0)/PERIOD) + 1; if (n === used || zen.t < bt0) return; used = n;
    if (n % every() === 0){ hits++; score('breath', true); tone(528, 1.2, 'sine', 0.09); zen.msg = hits > 1 ? `Yes. ${hits} in a row` : 'Yes. Keep counting'; if (M && hits <= 3) M.addBucks(5, 'STILL MIND'); }
    else { score('breath', false); bt0 = zen.t + 0.6; hits = 0; used = -1; zen.msg = 'You lost the count. That is fine. From one again'; } };
  const _zen = updateZen; updateZen = function(dt){ _zen(dt); if (!zen) return;
    if (bt0 < 0 || zen.t < bt0){ btn.textContent = bt0 < 0 ? 'COUNT YOUR BREATHS' : '...'; btn.style.boxShadow = ''; if (bt0 >= 0 && zen.msg) $('zenLine').textContent = zen.msg; return; }
    const u = ((zen.t - bt0) % PERIOD)/PERIOD, glow = Math.sin(u*Math.PI); btn.textContent = `TAP ON EVERY ${every()}TH GLOW`; btn.style.boxShadow = `0 0 ${10 + 46*glow}px ${2 + 12*glow}px rgba(255,150,40,${0.15 + 0.75*glow})`; zen.circle.material.opacity = 0.2 + 0.75*glow; if (zen.msg) $('zenLine').textContent = zen.msg; };
  const _enter = enterZen; enterZen = function(){ bt0 = -1; btn.style.boxShadow = ''; return _enter.apply(this, arguments); };

  // ---------- every frame ----------
  let last = performance.now();
  (function tick(){
    requestAnimationFrame(tick); const t = performance.now(), dt = Math.min(0.25, (t - last)/1000); last = t;
    if (typeof state === 'undefined' || !chase) return;
    if (state === 'recon'){ rT += dt; const b = rec.querySelector('.bar i'); if (b) b.style.width = Math.max(0, 1 - rT/rDur)*100 + '%'; if (rT >= rDur) endRecon(); }
    const c = Mind.code, play = state === 'play' && !paused(); re.style.display = play && c && !c.solved ? 'block' : 'none';
    if (!c) return;
    for (const p of panels){ const near = state === 'play' && Math.hypot(p.m.position.x - P.x, p.m.position.z - P.z) < 2.6; if (near !== p.lit){ p.lit = near; p.m.material.map = near ? p.on : p.dark; p.m.material.needsUpdate = true; if (near) tone(900, 0.05, 'sine', 0.04); } }
    if (play && !c.solved && now >= c.lockT && (window.Gunplay && Gunplay.on() ? keys.KeyE : mouseDown || touchHack || keys.Space) && aimedDev && aimedDev.isLap && /CODE|CODE/.test($('prompt').textContent) && aimedDev.pos.distanceTo(new THREE.Vector3(P.x, 1, P.z)) <= aimedDev.range) openPad();
  })();

  // ---------- test hooks: #title-mindtest, #demo-f12-recon (picture) ----------
  if (/mindtest/.test(location.hash)) (function w(){ if (!chase || state !== 'menu') return setTimeout(w, 200);
    const out = [], ok = (c, m) => { if (!c) out.push(m); };
    ok(Mind.fall(7) === 7 && Mind.fall(15) === 14 && Mind.fall(11) === 11 && Mind.fall(21) === 21 && Mind.fall(100) === 99, 'tower drop');
    S.code = 1; S.run = {}; score('code', true); ok(S.code === 1, 'one clean must not raise it'); score('code', true); ok(S.code === 2, 'two clean raise it'); score('code', false); ok(S.code === 1, 'a miss lowers it');
    setMode('train'); startFloor(2, true); ok(!Mind.code, 'no code on floor 2'); startFloor(5, true); ok(Mind.code && Mind.code.answer.length === 3 && panels.length === 3, 'code on floor 5');
    const lap = devices.find(d => d.name === 'LAPTOP'); ok(!lap.can(), 'laptop open without the code'); state = 'play'; recon(false); ok(state === 'recon', 'recon'); endRecon(); ok(state === 'play', 'back from recon');
    openPad(); const right = Mind.code.answer, wrong = [...right].reverse().join('') === right ? '000' : [...right].reverse().join(''); for (const d of wrong) press(d); ok(!lap.can() && Mind.code.lockT > now, 'wrong code locks'); state = 'pad'; Mind.code.typed = ''; for (const d of right) press(d); ok(Mind.code.solved && lap.can(), 'right code opens');
    S.code = 10; startFloor(50, true); ok(Mind.flip && Mind.code.rule === 'back' && Mind.code.answer.length === 7 && Mind.code.answer === Mind.code.digits.slice().reverse().join(''), 'floor 50 rules'); ok(Mind.tell({ feint:true }).includes('warn') && Mind.tell({}).includes('feint'), 'flipped tells');
    setMode('compete'); startFloor(15, true); ok(!Mind.code, 'no code in compete'); reachedC = 15; state = 'play'; busted(); ok(reachedC === 14, 'compete loss drops a floor'); startFloor(floorN, true); ok(floorN === 14, 'retry is one floor down'); reachedC = 1;
    const d = document.createElement('div'); d.id = 'mindResult'; d.textContent = out.length ? 'MIND TEST FAIL ' + out.join('; ') : 'MIND TEST PASS'; document.body.appendChild(d);
  })();
})();

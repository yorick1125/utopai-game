// NINJA WRLD - BATTLE PASS (the designer 2026-12-15). Loaded after meta.js. A second lane beside the free season track:
// same XP, same 20 tiers, 20 more rewards - outfits, auras, K.O. effects, emotes. LOOKS ONLY, nothing changes a fight.
// Free like the rest of the game (the designer 2026-12-31: "make every single game free, completely free"): you reach a tier, you have it.
// Every reward can be tried on first; no random prizes, no countdown, it never expires.
'use strict';
(function(){
  const M = window.NWMeta; if (!M) return;
  const PASS = [[1, 'skin', 'neon'], [2, 'ko', 'pixels'], [3, 'emote', 'shadowbox'], [4, 'aura', 'frost'], [5, 'skin', 'sakura'],
    [6, 'ko', 'petals'], [7, 'emote', 'pushups'], [8, 'aura', 'petalsA'], [9, 'skin', 'venom'], [10, 'aura', 'flame'],
    [11, 'ko', 'shock'], [12, 'skin', 'storm'], [13, 'emote', 'spin'], [14, 'aura', 'voltage'], [15, 'skin', 'ember'],
    [16, 'ko', 'lightning'], [17, 'emote', 'levitate'], [18, 'skin', 'phantom'], [19, 'ko', 'coins'], [20, 'skin', 'mogul']];
  const AURAS = { frost:['FROST', 0x8fe3ff, 0.5], petalsA:['SAKURA', 0xff9cc4, -0.35], flame:['FLAME', 0xff6a1a, 1.5], voltage:['VOLTAGE', 0xfff07a, 3] };
  const KOS = { pixels:['PIXELS', 0x2ee6ff], petals:['PETALS', 0xff9cc4], shock:['SHOCKWAVE', 0xffffff], lightning:['LIGHTNING', 0xfff07a], coins:['COINS', 0xffc93a] };
  const EM = { shadowbox:'SHADOWBOX', pushups:'PUSH-UPS', spin:'SPIN', levitate:'LEVITATE' };
  for (const k in EM) M.EMOTES.push([k, EM[k], null]);
  const KIND = { skin:'OUTFIT', aura:'AURA', ko:'K.O. EFFECT', emote:'EMOTE' };
  const nameOf = (k, v) => k === 'skin' ? CHASE_SKINS[v].name : k === 'aura' ? AURAS[v][0] : k === 'ko' ? KOS[v][0] : EM[v];
  const hex = n => '#' + n.toString(16).padStart(6, '0');

  const bag = M.ls.get('nw_pass', {}) || {};                    // {aura, ko}
  let trying = null;
  const save = () => M.ls.set('nw_pass', bag);
  const got = t => t[0] <= M.tier;
  function give(t, quiet){                                      // outfits and emotes join the player's own lists
    if (t[1] === 'skin'){ M.skins.add(t[2]); M.ls.set('nw_skins', [...M.skins]); }
    if (t[1] === 'emote'){ M.owned.add(t[2]); M.ls.set('nw_emotes', [...M.owned]); }
    if (!quiet) M.toast('PASS · ' + KIND[t[1]] + ': ' + nameOf(t[1], t[2]));
  }
  const sync = () => { for (const t of PASS) if (got(t)) give(t, true); };
  M.onTier = n => { const t = PASS[n - 1]; if (t) give(t); };

  // ---------- looks: aura around Chase, burst on a K.O. ----------
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    r.addColorStop(0, '#fff'); r.addColorStop(.4, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
  const N = 46, aPos = new Float32Array(N*3), aGeo = new THREE.BufferGeometry(); aGeo.setAttribute('position', new THREE.BufferAttribute(aPos, 3));
  const aMat = new THREE.PointsMaterial({ map:dot, size:0.13, transparent:true, opacity:.85, depthWrite:false, blending:THREE.AdditiveBlending });
  const aura = new THREE.Points(aGeo, aMat); aura.frustumCulled = false; aura.visible = false; scene.add(aura);
  const seed = [...Array(N)].map(() => [Math.random(), Math.random(), Math.random()]);
  function tickAura(t){
    const id = trying && trying[1] === 'aura' ? trying[2] : bag.aura, A = AURAS[id];
    aura.visible = !!(A && chase && chase.g.visible !== false && state !== 'zen' && state !== 'boot'); if (!aura.visible) return;
    aMat.color.setHex(A[1]); const v = A[2], bolt = id === 'voltage', fire = id === 'flame';
    for (let i = 0; i < N; i++){
      const [a, b, c] = seed[i]; let y = (b + t*v*(0.3 + c*0.4)) % 1; if (y < 0) y += 1;
      const an = a*6.283 + t*(bolt ? 5 : 0.7) + y*2, r = (fire ? 0.5*(1 - y*0.75) : 0.55) + c*0.12 + (bolt ? Math.sin(t*40 + i)*0.07 : 0);
      aPos[i*3] = chase.g.position.x + Math.cos(an)*r; aPos[i*3 + 1] = chase.g.position.y + y*(fire ? 1.9 : 2.0); aPos[i*3 + 2] = chase.g.position.z + Math.sin(an)*r;
    }
    aGeo.attributes.position.needsUpdate = true;
  }
  const bursts = [];
  function burst(id, x, y, z){
    const K = KOS[id]; if (!K) return;
    const g = new THREE.Group(), parts = [], mat = new THREE.MeshBasicMaterial({ color:K[1], transparent:true, side:THREE.DoubleSide, depthWrite:false });
    if (id === 'shock' || id === 'lightning'){ const r = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48), mat); r.rotation.x = -Math.PI/2; r.position.y = -y + 0.06; g.add(r); parts.push({ m:r, ring:true }); }
    if (id === 'lightning') for (let b = 0; b < 3; b++){
      const p = []; for (let k = 0; k <= 8; k++) p.push(new THREE.Vector3((Math.random() - .5)*(k ? 0.5 : 0), 3 - k*0.5 - y*0.4, (Math.random() - .5)*(k ? 0.5 : 0)));
      const l = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p, false, 'catmullrom', 0), 24, 0.03, 4), mat); g.add(l); parts.push({ m:l, bolt:true });
    } else {
      const geo = id === 'coins' ? new THREE.CylinderGeometry(0.07, 0.07, 0.015, 14) : id === 'petals' ? new THREE.CircleGeometry(0.06, 5) : id === 'pixels' ? new THREE.BoxGeometry(0.09, 0.09, 0.09) : new THREE.SphereGeometry(0.05, 8, 6);
      for (let i = 0; i < 26; i++){ const m = new THREE.Mesh(geo, mat), a = Math.random()*6.283, s = 1.2 + Math.random()*2.4; g.add(m);
        parts.push({ m, vx:Math.cos(a)*s, vy:1.5 + Math.random()*3, vz:Math.sin(a)*s, g:id === 'petals' ? 2 : 7, sp:Math.random()*12 }); }
    }
    g.position.set(x, y, z); scene.add(g); bursts.push({ g, parts, mat, t:0 });
  }
  function tickBursts(dt){
    for (let i = bursts.length - 1; i >= 0; i--){ const b = bursts[i]; b.t += dt; b.mat.opacity = Math.max(0, 1 - b.t/1.1);
      for (const p of b.parts){
        if (p.ring){ const s = 0.2 + b.t*4; p.m.scale.set(s, s, 1); continue; }
        if (p.bolt){ p.m.visible = b.t < 0.28 && Math.sin(b.t*90) > -0.4; continue; }
        p.vy -= p.g*dt; p.m.position.x += p.vx*dt; p.m.position.y = Math.max(-b.g.position.y + 0.05, p.m.position.y + p.vy*dt); p.m.position.z += p.vz*dt; p.m.rotation.x += p.sp*dt; p.m.rotation.y += p.sp*dt;
      }
      if (b.t > 1.1){ scene.remove(b.g); b.g.traverse(o => o.geometry && o.geometry.dispose()); b.mat.dispose(); bursts.splice(i, 1); } }
  }
  const downs = new Map(); let last = performance.now(), tryT = 0;
  (function tick(){
    requestAnimationFrame(tick); const t = performance.now(), dt = Math.min(0.05, (t - last)/1000); last = t;
    if (typeof chase === 'undefined' || !chase || typeof state === 'undefined') return;
    tickAura(t/1000); tickBursts(dt);
    if (state === 'play' && bag.ko) for (const g of foes()){ const d = g.down > now; if (d && !downs.get(g) && Math.hypot(g.x - P.x, g.z - P.z) < 26) burst(bag.ko, g.x, 1, g.z); downs.set(g, d); }
    else if (state !== 'play') downs.clear();
    if (trying && state === 'menu'){ tryT -= dt; if (tryT <= 0){ tryT = 3.3; if (trying[1] === 'ko') burst(trying[2], P.x, 1, P.z); if (trying[1] === 'emote') M.emote(trying[2], true); } }
    else if (trying) stopTry(true);
  })();

  // ---------- emotes (bone rotations after the mixer, like meta.js) ----------
  const inOut = (t, a, b) => Math.min(1, t*a)*Math.min(1, Math.max(0, (3.1 - t)*b));
  Object.assign(M.emoteFns, {
    shadowbox(rot, t){ const p = Math.max(0, Math.sin(t*9)), q = Math.max(0, -Math.sin(t*9)); rot('LeftArm', 0, 0, -0.5 - p*0.9); rot('LeftForeArm', 0, 0, -1.9 + p*1.8); rot('RightArm', 0, 0, -0.5 - q*0.9); rot('RightForeArm', 0, 0, -1.9 + q*1.8); rot('Spine', 0, (p - q)*0.45, 0); rot('Hips', 0, (q - p)*0.15, 0); },
    pushups(rot, t){ const k = inOut(t, 3, 4), d = (Math.sin(t*7)*0.5 + 0.5)*k; chase.g.rotation.x = 1.42*k; chase.g.position.y = 0.36*k - d*0.14; rot('LeftArm', 0, 0, -1.2*k); rot('RightArm', 0, 0, -1.2*k); rot('LeftForeArm', 0, 0, -d*1.1); rot('RightForeArm', 0, 0, -d*1.1); },
    spin(rot, t){ const k = inOut(t, 2, 3); rot('Hips', 0, t*t*k*6 % 6.283, 0); rot('LeftArm', 0, 0, 1.1*k); rot('RightArm', 0, 0, 1.1*k); },
    levitate(rot, t, s){ const k = inOut(t, 1.2, 2); chase.g.position.y = k*(0.55 + s*0.04); rot('LeftUpLeg', -1.2*k, 0, 0.5*k); rot('RightUpLeg', -1.2*k, 0, -0.5*k); rot('LeftLeg', 1.9*k, 0, 0); rot('RightLeg', 1.9*k, 0, 0); rot('LeftForeArm', 0, 0, -1.2*k); rot('RightForeArm', 0, 0, -1.2*k); },
  });

  // ---------- trying a reward on (free, on the title) ----------
  const css = document.createElement('style'); css.textContent = `.nwLane{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:7px;margin:8px 0 12px}
#nwPanel button.nwPr{box-sizing:border-box;background:#1a1430;border:1px solid #5a4aa0;border-radius:10px;padding:7px 4px;text-align:center;font:700 11px system-ui,sans-serif;color:#dfe}
#nwPanel button.nwPr:hover,#nwPanel button.nwPr:focus-visible{border-color:#ffd84a} #nwPanel button.nwPr.got{border-color:#ffd84a;background:#2a2038}
.nwPr small{display:block;opacity:.65;font-size:9px;letter-spacing:1px} .nwPr .nwSw{width:24px;height:24px}
#nwPanel .box.wide{max-height:88vh;overflow-y:auto;box-sizing:border-box} #nwPanel button.buy{font-size:17px;padding:10px 22px;background:#ffd84a;color:#141005;border-color:#ffd84a} #nwPanel button.buy:disabled{background:#2a2f3c;color:#8fa0b8;border-color:#3a4356;cursor:default}
#nwTry{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:41;display:flex;gap:10px;align-items:center;font:800 15px system-ui,sans-serif;color:#ffd84a;background:#0d1726ee;border:2px solid #ffd84a;border-radius:12px;padding:10px 14px;white-space:nowrap}
#nwTry button{font:700 14px system-ui,sans-serif;color:#141005;background:#ffd84a;border:0;border-radius:8px;padding:8px 14px;cursor:pointer}
body.trying #start>*{visibility:hidden} body.trying #start{background:none!important;pointer-events:none} body.trying #stats,body.trying #cyberBg{visibility:hidden}`;
  document.head.appendChild(css);
  function stopTry(quiet){
    if (!trying) return; const wasSkin = trying[1] === 'skin'; trying = null; document.body.classList.remove('trying'); if (chase && state === 'menu'){ chase.g.rotation.x = 0; M.emote(null); }
    const b = document.getElementById('nwTry'); if (b) b.remove();
    if (wasSkin && chase) restyleChase(chase, M.skin); if (!quiet) M.openSeason();
  }
  function tryOn(t){
    if (state !== 'menu') return; stopTry(true); trying = t; tryT = 0; document.body.classList.add('trying');
    if (t[1] === 'skin') restyleChase(chase, t[2]);
    const b = document.createElement('div'); b.id = 'nwTry'; b.innerHTML = '<span>TRYING ON · ' + nameOf(t[1], t[2]) + '</span><button>BACK</button>'; document.body.appendChild(b);
    b.addEventListener('mousedown', e => e.stopPropagation()); b.querySelector('button').onclick = e => { e.stopPropagation(); stopTry(false); };
  }

  // ---------- the pass screen: both lanes ----------
  const glyph = (s, c) => '<div style="font-size:19px;line-height:30px' + (c ? ';color:' + c : '') + '">' + s + '</div>';
  const icon = (k, v) => k === 'skin' ? '<div class="nwSw" style="background:linear-gradient(135deg,' + hex(CHASE_SKINS[v].top) + ' 55%,' + hex(CHASE_SKINS[v].collar) + ' 55%)"></div>'
    : k === 'aura' ? '<div class="nwSw" style="background:radial-gradient(circle,#0000 35%,' + hex(AURAS[v][1]) + ')"></div>'
    : k === 'ko' ? glyph('✹', hex(KOS[v][1])) : glyph(k === 'emote' ? '💃' : '💵');
  M.openSeason = function(){
    const t = M.tier, into = t >= PASS.length ? 1 : (M.xp % M.SEASON.per)/M.SEASON.per;
    const free = M.TRACK.map(([n, k, v]) => '<div class="nwTier ' + (n <= t ? 'got' : n === t + 1 ? 'next' : '') + '"><b>' + n + (n <= t ? ' ✓' : '') + '</b>' + icon(k, v) + (k === 'bucks' ? v : k === 'skin' ? CHASE_SKINS[v].name : v.toUpperCase()) + '</div>').join('');
    const more = PASS.map((q, i) => '<button class="nwPr ' + (got(q) ? 'got' : '') + '" data-p="' + i + '"><small>' + q[0] + (got(q) ? ' ✓' : '') + '</small>' + icon(q[1], q[2]) + nameOf(q[1], q[2]) + '<small>' + KIND[q[1]] + '</small></button>').join('');
    const row = s => '<div class="row"><span>' + s + '</span></div><div class="nwLock" style="margin-top:0">';
    const wear = (kind, cur, all) => { const l = Object.keys(all).filter(v => PASS.some(q => q[1] === kind && q[2] === v && got(q))); return !l.length ? '' : row(KIND[kind]) +
      [''].concat(l).map(v => '<button data-w="' + kind + ':' + v + '" class="' + ((cur || '') === v ? 'on' : '') + '">' + (v ? all[v][0] : 'NONE') + '</button>').join('') + '</div>'; };
    const p = M.panel('<h3>' + M.SEASON.name + '</h3><div class="row"><span>TIER ' + t + ' / ' + PASS.length + '</span><span>' + M.xp + ' XP</span></div><div id="nwSeasonBar"><i style="width:' + (into*100).toFixed(0) + '%"></i></div>' +
      '<div class="row"><b style="color:#ffd84a">BATTLE PASS</b><span style="opacity:.8">Tap any reward to try it on first.</span></div><div class="nwLane">' + more + '</div>' +
      '<div class="row"><b style="color:#2ee6ff">SEASON</b></div><div class="nwLane">' + free + '</div><p style="opacity:.7;font-size:13px;margin:0 0 8px">XP: every floor +40, FLAWLESS +20, SPEED +20, weekly challenge +150.</p>' +
      row('OUTFIT') + Object.keys(CHASE_SKINS).filter(k => M.skins.has(k)).map(k => '<button data-eq="' + k + '" class="' + (k === M.skin ? 'on' : '') + '">' + CHASE_SKINS[k].name + '</button>').join('') + '</div>' +
      wear('aura', bag.aura, AURAS) + wear('ko', bag.ko, KOS));
    const box = p.querySelector('.box'); box.classList.add('wide');
    const again = () => { const y = box.scrollTop; p.remove(); M.openSeason(); document.querySelector('#nwPanel .box').scrollTop = y; };
    p.querySelectorAll('[data-p]').forEach(b => b.onclick = e => { e.stopPropagation(); p.remove(); tryOn(PASS[+b.dataset.p]); });
    p.querySelectorAll('[data-eq]').forEach(b => b.onclick = e => { e.stopPropagation(); M.equip(b.dataset.eq); again(); });
    p.querySelectorAll('[data-w]').forEach(b => b.onclick = e => { e.stopPropagation(); const [k, v] = b.dataset.w.split(':'); bag[k] = v; save(); again(); });
  };

  sync();

  // ---------- test hooks (never saved): #title-pass = every tier reached, #title-try=N, #title-passtest ----------
  const H = location.hash, ready = f => (function w(){ if (typeof chase === 'undefined' || !chase || state !== 'menu') return setTimeout(w, 200); f(); })();
  if (/-pass\b/.test(H)){ M.xp = 2000; sync(); M.render(); }
  const tn = (H.match(/try=(\d+)/) || [])[1]; if (tn) ready(() => tryOn(PASS[tn - 1]));
  if (/passtest/.test(H)) ready(() => {
    const out = [], ok = (c, m) => { if (!c) out.push(m); };
    ok(PASS.length === 20 && new Set(PASS.map(q => q[1] + q[2])).size === 20, 'duplicate reward'); ok(PASS.every((q, i) => q[0] === i + 1 && nameOf(q[1], q[2])), 'bad tier');
    const x0 = M.xp; M.xp = 0; ok(!got(PASS[5]), 'a tier nobody reached yet is given');
    M.xp = 500; sync(); ok(M.skins.has('sakura') && M.owned.has('shadowbox'), 'reached tiers not given'); ok(!M.skins.has('venom'), 'tier 9 given at tier 5');
    M.addXP(400); ok(M.skins.has('venom'), 'tier 9 not given when reached'); M.openSeason(); ok(document.querySelectorAll('.nwPr').length === 20, 'lane not drawn');
    document.querySelector('#nwPanel').remove(); for (const q of PASS) tryOn(q); ok(document.querySelectorAll('#nwTry').length === 1, 'try bar'); stopTry(true); ok(chase.skin === M.skin, 'trying on changed the outfit');
    for (const k in KOS) burst(k, 0, 1, 0);
    M.xp = x0;
    const el = document.createElement('div'); el.id = 'passResult'; el.textContent = out.length ? 'PASS TEST FAIL ' + out.join('; ') : 'PASS TEST PASS'; document.body.appendChild(el);
  });
})();

// NINJA WRLD - TOOL LOADOUT (Notion "Ninja World" mechanic 5, built 2026-12-25). Loaded after mind.js.
// TRAIN floor 6+, solo: right after the recon you pick 3 tools for the plan in your head. No countdown.
//   SMOKE   a cloud nobody can see through, 6 s     DECOY  a noise 7 m ahead, guards walk over     GRAPPLE  a pull forward, over anything
// Keys 1 2 3 or tap the slot. Unseen with tools left over = B-Bucks. From floor 15 one guard changes his route once the code is in (update your plan).
'use strict';
(function(){
  const M = window.NWMeta, KIND = {
    smoke:{ n:'SMOKE', i:'☁', d:'A cloud nobody sees through. 6 s' }, decoy:{ n:'DECOY', i:'♪', d:'A noise 7 m ahead. Guards go and look' }, grapple:{ n:'GRAPPLE', i:'➹', d:'Pulls you 9 m forward, over anything' } };
  const css = document.createElement('style'); css.textContent = `
#tlPick{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:45;display:none;width:min(520px,94vw);box-sizing:border-box;padding:18px;text-align:center;color:#dff6ff;font-family:'Share Tech Mono',monospace}
#tlPick h3{margin:0 0 12px;letter-spacing:4px;font-size:18px} #tlPick .g{display:grid;grid-template-columns:repeat(3,1fr);gap:9px} #tlPick button{font:800 15px system-ui,sans-serif;color:#fff;background:#10345c;border:1px solid #2f8bff;border-radius:10px;padding:12px 6px;cursor:pointer} #tlPick button:hover{background:#1a4d85} #tlPick button i{display:block;font:normal 34px/1.2 system-ui,sans-serif;color:#2ee6ff} #tlPick button small{display:block;font-weight:500;font-size:13px;opacity:.9;margin-top:5px;line-height:1.3}
#tlPick .pick,#tlBar{display:flex;justify-content:center;gap:8px} #tlPick .pick{margin:14px 0 12px} #tlPick .pick b{width:46px;height:46px;line-height:46px;border:2px dashed #2ee6ff88;border-radius:9px;font-size:26px;color:#2ee6ff} #tlPick .ends{display:flex;justify-content:center;gap:9px} #tlPick .ends button{min-width:120px} #tlPick button:disabled{opacity:.35;cursor:default}
#tlBar{position:fixed;left:50%;bottom:56px;transform:translateX(-50%);z-index:30;display:none} #tlBar b{position:relative;width:48px;height:48px;line-height:48px;text-align:center;border:1px solid #2ee6ff;border-radius:10px;background:#04142ac0;color:#2ee6ff;font:normal 26px/48px system-ui,sans-serif;cursor:pointer} #tlBar b.used{opacity:.25} #tlBar b small{position:absolute;left:5px;top:3px;font:700 12px/1 system-ui,sans-serif;color:#fff}`;
  document.head.appendChild(css);
  const el = (id, cls) => { const d = document.createElement('div'); d.id = id; if (cls) d.className = cls; document.body.appendChild(d); return d; };
  const box = el('tlPick', 'sysbox'), bar = el('tlBar'); let picked = [], used = [], fogs = [], pull = null, moved = false, then = null;
  const wants = () => MODE !== 'compete' && !ONLINE && floorN >= 6 && !(window.TG && TG.on);
  function draw(){ box.innerHTML = '<h3>PICK 3 TOOLS</h3><div class="g">' + Object.entries(KIND).map(([k, t]) => `<button data-k="${k}"><i>${t.i}</i>${t.n}<small>${t.d}</small></button>`).join('') + '</div><div class="pick">' + [0, 1, 2].map(i => `<b>${picked[i] ? KIND[picked[i]].i : ''}</b>`).join('') + `</div><div class="ends"><button data-e="undo" ${picked.length ? '' : 'disabled'}>UNDO</button><button data-e="go" ${picked.length === 3 ? '' : 'disabled'}>GO IN</button></div>`; }
  function drawBar(){ bar.innerHTML = picked.map((k, i) => `<b data-i="${i}" class="${used[i] ? 'used' : ''}" title="${KIND[k].n}"><small>${i + (window.Gunplay && Gunplay.fits() ? 6 : 1)}</small>${KIND[k].i}</b>`).join(''); }
  function open(next){ then = next; picked = []; used = []; state = 'tools'; clearInput(); if (document.exitPointerLock) document.exitPointerLock(); draw(); box.style.display = 'block'; }
  function go(){ if (state !== 'tools' || picked.length < 3) return; box.style.display = 'none'; state = 'play'; clearInput(); drawBar(); if (then) then(); then = null; }
  function choose(k){ if (picked.length < 3){ picked.push(k); tone(620 + 80*picked.length, 0.05, 'triangle', 0.06); draw(); } }
  const stop = e => e.stopPropagation(); for (const o of [box, bar]) for (const t of ['mousedown', 'touchstart']) o.addEventListener(t, stop);
  box.addEventListener('click', e => { stop(e); const b = e.target.closest('button'); if (!b) return; if (b.dataset.k) choose(b.dataset.k); else if (b.dataset.e === 'go') go(); else { picked.pop(); draw(); } });
  bar.addEventListener('click', e => { stop(e); const b = e.target.closest('[data-i]'); if (b) use(+b.dataset.i); });

  // ---------- the tools ----------
  const free = (x, z) => { const q = new THREE.Vector3(x, 0, z); collide(q, 0.35); return Math.hypot(q.x - x, q.z - z) < 0.02; };
  const ahead = d => [P.x - Math.sin(yaw)*d, P.z - Math.cos(yaw)*d];
  function reach(max){ for (let d = max; d > 1.4; d -= 0.4){ const [x, z] = ahead(d); if (free(x, z)) return [x, z]; } return null; }
  let puffT = null; const puffTex = () => puffT || (puffT = floorTexture(128, 128, (g, w, h) => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, 'rgba(225,238,248,.95)'); r.addColorStop(0.6, 'rgba(190,212,228,.6)'); r.addColorStop(1, 'rgba(190,212,228,0)'); g.clearRect(0, 0, w, h); g.fillStyle = r; g.fillRect(0, 0, w, h); }));
  function use(i){
    if (state !== 'play' || paused() || !picked[i] || used[i] || pull) return; const k = picked[i];
    if (k === 'smoke'){ const g = add(new THREE.Group()); for (let n = 0; n < 16; n++){ const s = new THREE.Sprite(new THREE.SpriteMaterial({ map:puffTex(), transparent:true, opacity:0, depthWrite:false })), a = n*2.4, r = 0.35 + 1.5*Math.sqrt(n/16); s.position.set(Math.cos(a)*r, 0.5 + (n % 4)*0.5, Math.sin(a)*r); s.scale.setScalar(1.9); g.add(s); } g.position.set(P.x, 0, P.z); fogs.push({ g, x:P.x, z:P.z, t0:now }); tone(140, 0.5, 'sine', 0.1); toast('SMOKE. Nobody can see through it'); }
    else if (k === 'decoy'){ const q = reach(7); if (!q) return toast('No room to throw it'); distractNear(cellOf(q[0], q[1]), yaw, 14, 5, false); tone(980, 0.08, 'square', 0.08); tone(740, 0.12, 'square', 0.08, ac && ac.currentTime + 0.12); }
    else { const q = reach(9); if (!q) return toast('Nowhere to land'); pull = { x0:P.x, z0:P.z, x1:q[0], z1:q[1], t:0, T:0.18 + 0.03*Math.hypot(q[0] - P.x, q[1] - P.z) }; tone(300, 0.12, 'sawtooth', 0.06); tone(900, 0.2, 'sine', 0.06); }
    used[i] = true; drawBar();
  }
  const _sees = sees; sees = function(ox, oy, oz){                     // a cloud anywhere on the line of sight blocks it
    for (const f of fogs){ if (now - f.t0 > 6) continue; const dx = P.x - ox, dz = P.z - oz, L = dx*dx + dz*dz || 1, u = Math.max(0, Math.min(1, ((f.x - ox)*dx + (f.z - oz)*dz)/L)); if (Math.hypot(ox + dx*u - f.x, oz + dz*u - f.z) < 1.8) return 0; }
    return _sees.apply(this, arguments); };
  addEventListener('keydown', e => { if (typing(e) || e.repeat) return;
    if (state === 'tools'){ e.stopImmediatePropagation(); e.preventDefault(); const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code); if (i >= 0) choose(Object.keys(KIND)[i]); else if (e.code === 'Backspace'){ picked.pop(); draw(); } else if (['Space', 'Enter'].includes(e.code)) go(); return; }
    const i = (window.Gunplay && Gunplay.on() ? ['Digit6', 'Digit7', 'Digit8'] : ['Digit1', 'Digit2', 'Digit3']).indexOf(e.code); if (i >= 0 && picked.length){ use(i); if (window.Gunplay && Gunplay.on()) e.stopImmediatePropagation(); } }, true);      // on the gun floors 1-5 are the weapon slots

  // ---------- flow: recon ends -> pick -> play ----------
  const Tools = window.NWTools = { wants, open, reset(){ picked = []; used = []; fogs = []; pull = null; moved = false; then = null; box.style.display = bar.style.display = 'none'; }, reroute, use, choose, go, get fogs(){ return fogs; }, get used(){ return used; } };
  const _start = startFloor; startFloor = function(){ Tools.reset(); return _start.apply(this, arguments); };
  const _menu = toMenu; toMenu = function(){ Tools.reset(); return _menu.apply(this, arguments); };
  const _clear = floorCleared; floorCleared = function(){ const left = picked.length - used.filter(Boolean).length; if (left > 0 && ghost && M && wants()) M.addBucks(3*left, 'TOOLS LEFT'); picked = []; return _clear.apply(this, arguments); };
  function reroute(){                                                   // the plan changed: one guard walks his route the other way round, with one new stop
    const up = guards.filter(g => !(g.down > now) && g.wps.length > 1); if (!up.length) return null; const g = up[Math.floor(Math.random()*up.length)];
    g.wps.reverse(); for (let t = 0; t < 60; t++){ const x = (Math.random()*2 - 1)*W*0.8, z = (Math.random()*2 - 1)*D*0.8, c = cellOf(x, z); if (free(cellX(c[0]), cellZ(c[1])) && (findPath(cellOf(g.x, g.z), c) || []).length){ g.wps[0] = c; break; } }
    g.wp = 0; g.path = null; g.pathKey = ''; toast(`GUARD ${guards.indexOf(g) + 1} CHANGED HIS ROUTE`); tone(440, 0.12, 'square', 0.07); tone(330, 0.18, 'square', 0.07, ac && ac.currentTime + 0.14); return g; }

  let last = performance.now();
  (function tick(){ requestAnimationFrame(tick); const t = performance.now(), dt = Math.min(0.1, (t - last)/1000); last = t; if (typeof state === 'undefined' || !chase) return;
    const play = state === 'play' && !paused(); bar.style.display = play && picked.length ? 'flex' : 'none'; document.body.classList.toggle('tlOn', play && picked.length > 0);
    if (play && !moved && floorN >= 15 && window.Mind && Mind.code && Mind.code.solved && wants()){ moved = true; reroute(); }
    if (pull && play){ pull.t += dt; const u = Math.min(1, pull.t/pull.T), k = u*u*(3 - 2*u); P.x = pull.x0 + (pull.x1 - pull.x0)*k; P.z = pull.z0 + (pull.z1 - pull.z0)*k; if (u >= 1) pull = null; }
    for (const f of fogs){ const a = now - f.t0, o = Math.min(1, a*4)*Math.max(0, Math.min(1, 7 - a)); f.g.visible = o > 0; f.g.children.forEach((s, i) => { s.material.opacity = o*0.8; s.material.rotation = a*0.15*(i % 2 ? 1 : -1); }); }
  })();

  if (/toolstest/.test(location.hash)) (function w(){ if (!chase || state !== 'menu') return setTimeout(w, 200); const out = [], ok = (c, m) => { if (!c) out.push(m); };
    try { setMode('train'); startFloor(4, true); ok(!wants(), 'no tools on floor 4'); startFloor(20, true); state = 'play'; open(); ok(state === 'tools', 'picker'); choose('smoke'); go(); ok(state === 'tools', 'needs 3'); choose('decoy'); choose('grapple'); choose('smoke'); go(); ok(state === 'play' && picked.join() === 'smoke,decoy,grapple', 'three picked');
      grace = 0; const g = guards[0]; const s0 = (() => { for (let a = 0; a < 6.28; a += 0.2){ const s = _sees(P.x + Math.sin(a)*2.5, 1.7, P.z + Math.cos(a)*2.5, a + Math.PI, 2, 20); if (s > 0) return a; } return null; })(); ok(s0 !== null, 'open line'); use(0); ok(fogs.length === 1 && sees(P.x + Math.sin(s0)*2.5, 1.7, P.z + Math.cos(s0)*2.5, s0 + Math.PI, 2, 20) === 0, 'smoke blocks sight'); use(0); ok(fogs.length === 1, 'one use each');
      g.x = P.x + 1; g.z = P.z; g.down = 0; g.state = 'patrol'; for (let a = 0; a < 6.3 && !used[1]; a += 0.5){ yaw = a; use(1); } ok(used[1] && g.state === 'distract', 'decoy pulls a guard'); const x = P.x, z = P.z; for (let a = 0; a < 6.3 && !used[2]; a += 0.5){ yaw = a; use(2); } ok(!!pull, 'grapple'); if (pull) ok(free(pull.x1, pull.z1), 'lands free');
      const r = reroute(); ok(!!r, 'reroute'); } catch (e) { out.push('ERR ' + e.message); }
    const d = document.createElement('div'); d.id = 'mindResult'; d.textContent = out.length ? 'TOOLS TEST FAIL ' + out.join('; ') : 'TOOLS TEST PASS'; document.body.appendChild(d); })();
})();

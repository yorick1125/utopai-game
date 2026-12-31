// NINJA WRLD - arsenal layer (the designer 2026-12-02, eras re-cut 2026-12-14): the higher you climb, the more the fight changes.
//   TIER 0  floors 1-20   MMA only (the original game)
//   TIER 1  floors 21-65  + a BLADE that evolves: SPEAR 21-35 (reach 3.3, thrusts) -> SWORD 36-50 (straight steel, chop)
//                         -> KATANA 51-65 (three fast cuts). Rivals carry the same weapon.
//   TIER 2  floors 66-85  + FIREARMS: a pistol. Aim with the crosshair, click to shoot (2 hits = KO). Rivals and alerted
//                         guards shoot back. You get a health bar; it refills when you stay out of fire.
//   TIER 3  floors 86-100 BATTLE ROYALE (genre style only, no brand): a red FIREWALL ring closes on the laptop, SHIELD
//                         and MED KIT crates to loot, G / BUILD drops a hard-light wall, every KO is an ELIMINATION,
//                         no health regen. In COMPETE the last one standing takes the laptop.
// The era table, the katana move and the rivals' weapon choice live in index.html (ERAS, eraLv, MOVES.katana).
// KOs stay KOs - people fall over, no blood, no wounds (13+).
'use strict';
(function(){
  const A = window.Arsenal = {};
  const MAG = 12, RELOAD = 1.3, FIRE_CD = 0.2, FOE_HP = 2, MAX_WALLS = 4;
  let hp = 100, shield = 0, ammo = MAG, reloadT = 0, fireCd = 0, lastShot = -9, lastHurt = -9, walls = 0, wallCd = 0;
  let fw = null, loot = [], fx = [], kit = [], wantBuild = false, ended = false;
  const solo = () => window.Duel && !ONLINE ? window.Duel : null;      // solo rounds: one health system, the duel's
  const SHOT = {kill:0.52, killR:0.35, guns:5, royale:14};                          // a hit takes 52% of a foe's health; what a hit takes from you
  const lv = () => { const e = eraLv(); return e === 0 ? 0 : e <= 3 ? 1 : e - 2; };   // era (0-5) -> weapon tier (0-3)
  const up = new THREE.Vector3(0, 1, 0), _p = new THREE.Vector3(), _q = new THREE.Vector3(), _r = new THREE.Vector3();

  // ---------- HUD ----------
  const css = document.createElement('style');
  css.textContent = `#arsenal{position:absolute;left:16px;top:160px;width:min(220px,40vw);font-family:'Share Tech Mono',monospace;font-size:12px;letter-spacing:2px;color:#dfe8ff;pointer-events:none}
body.compete #arsenal{top:184px}
#arsenal .era{display:inline-block;font:700 12px 'Bebas Neue',Impact,sans-serif;letter-spacing:3px;padding:2px 8px;border:1px solid currentColor;border-radius:4px;margin-bottom:5px;background:rgba(0,0,0,.35)}
#arsenal .bar{height:7px;background:rgba(255,255,255,.1);margin:2px 0 5px} #arsenal .bar i{display:block;height:100%;transition:width .12s}
#arsenal .hp i{background:linear-gradient(90deg,#2bd96b,#9fef00);box-shadow:0 0 8px #2bd96b} #arsenal .sh i{background:linear-gradient(90deg,#3a8bff,#7fd0ff);box-shadow:0 0 8px #3a8bff}
#arsenal .hp.low i{background:#ff4d4d;box-shadow:0 0 8px #ff4d4d}
#arsenal .ammo{font-size:15px;color:#ffd36b} #arsenal .row{display:flex;justify-content:space-between}
#fwWarn{position:absolute;left:50%;top:26%;transform:translateX(-50%);font:900 26px 'Bebas Neue',Impact,sans-serif;letter-spacing:3px;color:#ff3355;text-shadow:0 0 14px #ff3355,0 3px 0 #000;opacity:0;transition:opacity .2s;pointer-events:none}
#hurt{position:fixed;inset:0;pointer-events:none;z-index:24;opacity:0;transition:opacity .25s;background:radial-gradient(circle,rgba(255,0,40,0) 45%,rgba(255,0,40,.55))}
#btnBuild{display:none} body.touch.royale #btnBuild{display:flex;width:58px;height:58px;right:calc(max(22px,env(safe-area-inset-right)) + 96px);bottom:calc(max(26px,env(safe-area-inset-bottom)) + 170px);font-size:12px}
@media (max-width:700px),(max-height:500px){ #arsenal{top:136px;left:10px} body.compete #arsenal{top:152px} }`;
  document.head.appendChild(css);
  const hud = document.getElementById('hud');
  const hudBox = document.createElement('div'); hudBox.id = 'arsenal'; hud.appendChild(hudBox);
  const warn = document.createElement('div'); warn.id = 'fwWarn'; warn.textContent = 'Get inside the firewall!'; hud.appendChild(warn);
  const hurt = document.createElement('div'); hurt.id = 'hurt'; document.body.appendChild(hurt);
  const bb = document.createElement('div'); bb.id = 'btnBuild'; bb.className = 'tbtn'; bb.textContent = 'BUILD'; hud.appendChild(bb);
  bb.addEventListener('touchstart', e => { wantBuild = true; e.preventDefault(); }, {passive:false});
  addEventListener('keydown', e => { if (e.code === 'KeyG' && !e.repeat && state === 'play' && !paused()) wantBuild = true; });
  let hudKey = '';
  function renderHUD(alive){
    const E = eraOf(), L = lv();
    const key = [L, Math.round(hp), Math.round(shield), ammo, reloadT > 0, walls, alive].join('|');
    if (key === hudKey) return; hudKey = key;
    let h = `<div class="era" style="color:${E.col}">${E.name}</div>`;
    if (L >= 2){
      if (!solo()) h += `<div class="row"><span>HP ${Math.ceil(hp)}</span>${L >= 3 ? `<span>SHIELD ${Math.ceil(shield)}</span>` : ''}</div>`;
      if (!solo()) h += `<div class="bar hp${hp < 35 ? ' low' : ''}"><i style="width:${hp}%"></i></div>`;
      else if (L >= 3) h += `<div class="row"><span>SHIELD ${Math.ceil(shield)}</span></div>`;
      if (L >= 3) h += `<div class="bar sh"><i style="width:${shield}%"></i></div>`;
      h += `<div class="ammo">${reloadT > 0 ? 'RELOADING…' : '▮ ' + ammo + ' / ' + MAG}</div>`;
    }
    if (L >= 3) h += `<div class="row"><span>ALIVE ${alive}</span><span>${MAX_WALLS - walls} walls left ${TOUCH ? '' : '[G]'}</span></div>`;
    hudBox.innerHTML = h;
  }

  // ---------- weapon models (world space, re-made each floor; forward = +Z) ----------
  function makeKatana(){
    const g = new THREE.Group();
    const steel = own(std(0xdfe6ee, {metalness:.9, roughness:.22})), dark = own(std(0x15151a, {roughness:.9})), gold = own(std(0xc9a24a, {metalness:.8, roughness:.35}));
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.034, 0.74), steel); blade.position.z = 0.5;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.019, 0.08, 4), steel); tip.rotation.x = Math.PI/2; tip.scale.set(0.35, 1, 1); tip.position.z = 0.9;
    const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.012, 14), gold); guard.rotation.x = Math.PI/2; guard.position.z = 0.125;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.034, 0.25), dark);
    const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.036, 0.04), own(std(0x8a1420, {roughness:.8}))); wrap.position.z = -0.05;
    g.add(blade, tip, guard, grip, wrap); return add(g);
  }
  function makeSpear(){                              // ash shaft, leaf-shaped iron head, leather binding
    const g = new THREE.Group();
    const wood = own(std(0x7a5634, {roughness:.85})), iron = own(std(0xb9c0c8, {metalness:.85, roughness:.3})), wrap = own(std(0x3a2414, {roughness:.9}));
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.019, 1.95, 8), wood); shaft.rotation.x = Math.PI/2; shaft.position.z = 0.35;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.26, 4), iron); head.rotation.x = Math.PI/2; head.scale.set(1, 1, 0.3); head.position.z = 1.45;
    const bind = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.08, 8), wrap); bind.rotation.x = Math.PI/2; bind.position.z = 1.3;
    const butt = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.012, 0.06, 8), iron); butt.rotation.x = Math.PI/2; butt.position.z = -0.64;
    g.add(shaft, head, bind, butt); return add(g);
  }
  function makeSword(){                              // straight double-edged blade, cross guard, round pommel
    const g = new THREE.Group();
    const steel = own(std(0xcfd6de, {metalness:.9, roughness:.28})), dark = own(std(0x2a1d14, {roughness:.85})), brass = own(std(0xb08a3c, {metalness:.8, roughness:.35}));
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.01, 0.78), steel); blade.position.z = 0.52;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.09, 4), steel); tip.rotation.x = Math.PI/2; tip.scale.set(1, 0.3, 1); tip.position.z = 0.955;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.03), brass); guard.position.z = 0.12;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.2, 8), dark); grip.rotation.x = Math.PI/2;
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), brass); pommel.position.z = -0.11;
    g.add(blade, tip, guard, grip, pommel); return add(g);
  }
  const BLADE_MAKER = {spear:makeSpear, sword:makeSword, katana:makeKatana};
  function makePistol(){
    const g = new THREE.Group(), m = own(std(0x1b1d22, {metalness:.5, roughness:.45}));
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.04, 0.19), m); slide.position.set(0, 0.035, 0.06);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, 0.045), m); grip.position.set(0, -0.015, -0.01); grip.rotation.x = -0.25;
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.008, 0.01), own(basic(0x9fef00))); sight.position.set(0, 0.06, 0.14);
    g.add(slide, grip, sight); g.muzzle = new THREE.Vector3(0, 0.035, 0.16); return add(g);
  }
  function arm(h){
    if (!h || !h.bones) return;
    if (window.Gunplay && Gunplay.fits()){ Gunplay.arm(h); kit.push(h); return; }
    const kind = h.wpn || blade(), forged = window.Blades && Blades.fits() && Forge.on;
    h.kit = {katana: lv() >= 1 ? (forged ? add(Forge.make(kind === 'shield' ? 'sword' : kind)) : BLADE_MAKER[BLADE_MAKER[kind] ? kind : blade()]()) : null, bladeKind: kind, pistol: lv() >= 2 ? makePistol() : null};
    if (forged){ const s = {katana:'saya', sword:'scabbard', shield:'shield'}[h.wpn === 'shield' ? 'shield' : kind]; h.kit.extra = s ? add(Forge.make(s)) : null; }
    kit.push(h);
  }
  A.arm = arm;
  const bpos = (h, name, out) => (h.bones[name] || h.bones.Spine1).getWorldPosition(out);
  function poseKit(h, swinging){
    const k = h.kit; if (!k) return;
    const hand = bpos(h, 'RightHand', _p), fore = bpos(h, 'RightForeArm', _q), dir = _r.subVectors(hand, fore).normalize();
    const vis = h.g.visible !== false;
    if (k.katana){
      k.katana.visible = vis;
      if (h.wset && h.wset.up) k.katana.up.copy(h.wset.up);
      if (h.wset){                                    // weapons.js posed him: the blade goes exactly where the pose put it
        k.katana.position.copy(h.wset.pos); const d = h.wset.dir;
        k.katana.lookAt(h.wset.pos.x + d.x, h.wset.pos.y + d.y, h.wset.pos.z + d.z);
      } else if (swinging){                                  // the blade carries on the line of the forearm, a little raised
        k.katana.position.copy(hand); dir.addScaledVector(up, k.bladeKind === 'spear' ? 0.05 : 0.25).normalize();
        k.katana.lookAt(hand.x + dir.x, hand.y + dir.y, hand.z + dir.z);
        if (k.bladeKind === 'spear') k.katana.position.addScaledVector(dir, -0.35);   // gripped a third of the way up the shaft
      } else {                                        // sheathed across the back, hilt over the right shoulder
        const back = bpos(h, 'Spine2', new THREE.Vector3()), yawB = h.g.rotation.y;
        const bx = -Math.sin(yawB), bz = -Math.cos(yawB), sx = Math.cos(yawB), sz = -Math.sin(yawB);
        k.katana.position.set(back.x + bx*0.16 - sx*0.12, back.y + 0.22, back.z + bz*0.16 - sz*0.12);
        k.katana.lookAt(k.katana.position.x + sx*0.5, k.katana.position.y - 0.85, k.katana.position.z + sz*0.5);
      }
    }
    if (k.pistol){
      k.pistol.visible = vis && !swinging && !h.wset;
      if (h.wgun){ const p = h.wgun.pos, d = h.wgun.dir; k.pistol.position.copy(p); k.pistol.lookAt(p.x + d.x, p.y + d.y, p.z + d.z); return; }
      _r.subVectors(hand, fore).normalize();
      k.pistol.position.copy(hand).addScaledVector(_r, 0.03);
      k.pistol.lookAt(hand.x + _r.x, hand.y + _r.y, hand.z + _r.z);
    }
  }

  // ---------- floor setup ----------
  A.onFloor = function(){
    gunTurn = 3; hp = 100; shield = lv() >= 3 ? 50 : 0; ammo = MAG;
    for (const h of [chase].concat(guards.map(g => g.m), rivals.map(r => r.m))) if (h) h.kit = null; reloadT = 0; fireCd = 0; lastShot = lastHurt = -9; walls = 0; wallCd = 0; ended = false; hudKey = '';
    loot = []; fx = []; kit = []; fw = null; wantBuild = false;
    document.body.classList.toggle('royale', lv() >= 3);
    for (const g of guards) g.hp = FOE_HP;
    for (const r of rivals) { r.hp = FOE_HP; r.shootCd = 1.5 + Math.random()*2; }
    if (window.Blades) Blades.onFloor();
    if (window.Gunplay) Gunplay.onFloor();
    if (lv() >= 1){ arm(chase); for (const g of guards) arm(g.m); for (const r of rivals) arm(r.m); }
    hadRivals = rivals.length;
    if (lv() >= 3) setupRoyale();
    renderHUD(alive());
  };
  const alive = () => 1 + (MODE === 'compete' ? rivals : guards).length;
  let hadRivals = 0, gunTurn = 0;                              // solo: they take turns shooting, faster the better they are
  const turnOver = () => { if (solo()) gunTurn = now + Math.max(0.35, 1.15 - solo().s*0.6)*(lv() >= 3 ? 0.55 : 1); };

  // ---------- royale: firewall + loot ----------
  function laptopPos(){
    if (F.lap) return F.lap;
    const d = devices.find(d => d.name === 'LAPTOP'); return d ? {x:d.pos.x, z:d.pos.z} : {x:0, z:0};
  }
  function setupRoyale(){
    const c = laptopPos(), r0 = Math.max(...[[-W, -D], [W, -D], [-W, D], [W, D]].map(([x, z]) => Math.hypot(x - c.x, z - c.z))) + 0.5;   // starts outside every corner
    const tex = new THREE.CanvasTexture((() => { const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256; const g = cv.getContext('2d');
      const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(255,40,80,0)'); gr.addColorStop(1, 'rgba(255,40,80,1)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
      g.fillStyle = 'rgba(255,190,210,.9)'; for (let y = 0; y < 256; y += 32) g.fillRect(0, y, 64, 3); for (let x = 0; x < 64; x += 16) g.fillRect(x, 0, 2, 256); return cv; })());
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(24, 1);
    const wall = add(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, H, 64, 1, true),
      own(new THREE.MeshBasicMaterial({map:tex, color:0xff3a66, transparent:true, opacity:.42, side:THREE.DoubleSide, depthWrite:false, blending:THREE.AdditiveBlending}))));
    wall.position.set(c.x, H/2, c.z);
    const ring = add(new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 96), own(new THREE.MeshBasicMaterial({color:0xff3a66, transparent:true, opacity:.8, side:THREE.DoubleSide}))));
    ring.rotation.x = -Math.PI/2; ring.position.set(c.x, 0.03, c.z);
    fw = {c, r0, r:r0, rMin:3.2, t0:6, t1:66, wall, ring, tex, told:false};
    // loot crates: shield and med kits, away from walls/cover and from the spawn
    const free = (x, z) => solids.every(b => x < b.minx - 0.6 || x > b.maxx + 0.6 || z < b.minz - 0.6 || z > b.maxz + 0.6);
    if (!(window.Gunplay && Gunplay.fits())) for (let t = 0, n = 0; t < 300 && n < 5; t++){
      const x = (Math.random()*2 - 1)*(W - 1.2), z = (Math.random()*2 - 1)*(D - 1.2);
      if (!free(x, z) || Math.hypot(x - P.x, z - P.z) < 2.5 || loot.some(l => Math.hypot(l.x - x, l.z - z) < 2.5)) continue;
      const kind = n % 2 ? 'med' : 'shield', col = kind === 'med' ? 0x2bd96b : 0x3a8bff;
      const m = add(new THREE.Group());
      m.add(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.42), own(std(0x20232b, {roughness:.6, emissive:col, emissiveIntensity:.25}))));
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.46), own(new THREE.MeshBasicMaterial({color:col}))); lid.position.y = 0.17; m.add(lid);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 8, 1, true), own(new THREE.MeshBasicMaterial({color:col, transparent:true, opacity:.25, depthWrite:false})));
      beam.position.y = 1.3; m.add(beam);
      m.position.set(x, 0.2, z); loot.push({x, z, kind, m}); n++;
    }
  }
  A.ring = () => fw;
  function tickRoyale(dt){
    if (!fw) return false;
    const k = Math.max(0, Math.min(1, (now - fw.t0)/(fw.t1 - fw.t0)));
    fw.r = fw.r0 + (fw.rMin - fw.r0)*k;
    fw.wall.scale.set(fw.r, 1, fw.r); fw.ring.scale.set(fw.r, fw.r, 1); fw.tex.offset.y -= dt*0.4;
    if (!fw.told && now > fw.t0){ fw.told = true; toast('FIREWALL closing on the laptop'); tone(160, 0.6, 'sawtooth', 0.08, 0, 90); }
    const out = Math.hypot(P.x - fw.c.x, P.z - fw.c.z) > fw.r;
    warn.style.opacity = out && state === 'play' ? 1 : 0;
    if (out && state === 'play' && hurtPlayer(8*dt, 'THE FIREWALL', null, true)) return true;
    for (const l of loot){
      if (!l.m) continue;
      l.m.rotation.y += dt*1.5; l.m.position.y = 0.2 + Math.sin(now*3 + l.x)*0.05;
      if (Math.hypot(P.x - l.x, P.z - l.z) < 0.85 && chase.downUntil <= now){
        if (l.kind === 'shield'){ if (shield >= 100) continue; shield = Math.min(100, shield + 50); toast('+50 SHIELD'); tone(880, 0.2, 'triangle', 0.08, 0, 1320); }
        else { const D = solo(); if ((D ? D.hp : hp) >= 100) continue; if (D) D.heal(50); else hp = Math.min(100, hp + 50); toast('+50 MED KIT'); tone(660, 0.2, 'triangle', 0.08, 0, 990); }
        world.remove(l.m); l.m = null;
      }
    }
    return false;
  }
  function build(){
    wantBuild = false;
    if (lv() < 3 || state !== 'play' || chase.downUntil > now || chase.move) return;
    if (walls >= MAX_WALLS){ toast('No walls left on this floor'); return; }
    if (wallCd > 0) return;
    const a = chase.g.rotation.y, dx = Math.sin(a), dz = Math.cos(a), alongX = Math.abs(dz) >= Math.abs(dx);   // snap to the grid, like the genre
    const x = alongX ? P.x + dx*0.4 : P.x + Math.sign(dx)*1.15, z = alongX ? P.z + Math.sign(dz)*1.15 : P.z + dz*0.4;
    if (Math.abs(x) > W - 0.3 || Math.abs(z) > D - 0.3) return;
    const mat = own(new THREE.MeshStandardMaterial({color:0x7fd0ff, emissive:0x3a8bff, emissiveIntensity:.6, transparent:true, opacity:.55, roughness:.3}));
    const w = alongX ? 2 : 0.16, d = alongX ? 0.16 : 2;
    const m = box(w, 2.4, d, mat, x, 1.2, z, {solid:true, los:true, coverH:2.4});
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), own(new THREE.LineBasicMaterial({color:0xcff0ff})));
    m.add(edges); m.scale.y = 0.05; fx.push({grow:m, t:0});
    walls++; wallCd = 0.6; tone(300, 0.08, 'square', 0.06, 0, 900); sfxNoise(0.12, 0.15, 0, 'highpass', 2000, 0, 0.6);
    for (const o of rivals.concat(guards)) collide(o, 0.3);
  }

  // ---------- shooting ----------
  function pickFoe(){
    let best = null, bestA = 1e9; const f = new THREE.Vector3(); camera.getWorldDirection(f);
    for (const g of foes()){
      if (g.elim || g.down > now || (g.st && g.st.dn)) continue;
      const pos = new THREE.Vector3(g.x, 1.3, g.z), to = pos.clone().sub(camera.position), dist = to.length();
      if (dist > 26) continue; to.normalize();
      const ang = Math.acos(Math.min(1, f.dot(to))); if (ang > Math.max(0.07, 0.42/dist)) continue;
      ray.set(camera.position, to); ray.near = 0; ray.far = dist - 0.4;
      if (ray.intersectObjects(losTargets, false).length) continue;
      if (ang < bestA){ bestA = ang; best = g; }
    }
    return best;
  }
  function muzzleOf(h){ const k = h.kit && h.kit.pistol; return k ? k.localToWorld(k.muzzle.clone()) : bpos(h, 'RightHand', new THREE.Vector3()); }
  function tracer(from, to, col){
    const g = new THREE.BufferGeometry().setFromPoints([from, to]);
    const l = add(new THREE.Line(g, own(new THREE.LineBasicMaterial({color:col, transparent:true, opacity:1}))));
    const flash = add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), own(new THREE.MeshBasicMaterial({color:0xffe08a}))));
    flash.position.copy(from); fx.push({line:l, flash, t:0});
  }
  function gunSfx(vol = 1){
    if (!ac || vol <= 0.02) return; const t = ac.currentTime;
    sfxNoise(0.09, 0.5*vol, t, 'bandpass', 1800, 600, 0.8); tone(120, 0.12, 'sine', 0.5*vol, t, 45); sfxNoise(0.25, 0.12*vol, t + 0.02, 'lowpass', 900, 200, 0.6);
  }
  function fire(target){
    if (reloadT > 0 || fireCd > 0) return;
    if (ammo <= 0){ reloadT = RELOAD; return; }
    ammo--; fireCd = FIRE_CD; lastShot = now; hackT = 0; hackDev = null; ghost = false;
    gunSfx(1); shake = Math.max(shake, 0.08);
    const from = muzzleOf(chase), f = new THREE.Vector3(); camera.getWorldDirection(f);
    let to;
    if (target){
      to = new THREE.Vector3(target.x, 1.3, target.z);
      const D = solo(), out = D ? D.shootFoe(target, lv() >= 3 ? SHOT.killR : SHOT.kill) : (target.hp = (target.hp ?? FOE_HP) - 1) <= 0; target.hitT = now;
      const k = Math.atan2(target.x - P.x, target.z - P.z); target.x += Math.sin(k)*0.15; target.z += Math.cos(k)*0.15; collide(target, 0.3);
      impactSfx('cross', 0.8, out);
      if (out){
        if (target.isRemote) Net.emit('ko', {to:target.id, yaw:k, name:Net.name});
        else { target.down = now + koTime()*(D ? 2.5 : 1); target.react = null; target.atk = null; target.hack = 0; target.state = MODE === 'compete' ? 'go' : 'patrol'; target.path = null; if (!D) target.hp = FOE_HP; }
        kos++; toast(lv() >= 3 ? `ELIMINATED ${target.name || 'GUARD'}` : `${target.name || 'Guard'} is down`);
      }
    } else {
      ray.set(camera.position, f); ray.near = 0.5; ray.far = 40;
      const hit = ray.intersectObjects(rayTargets, false)[0];
      to = hit ? hit.point : camera.position.clone().addScaledVector(f, 30);
    }
    tracer(from, to, 0xffe9a8);
    if (ammo <= 0) reloadT = RELOAD;
    // gunshots are loud: guards nearby come running and the room heats up
    if (MODE !== 'compete'){
      meter = Math.min(1, meter + 0.22);
      for (const o of guards) if (o.down <= now && !o.elim && Math.hypot(o.x - P.x, o.z - P.z) < 14)
        Object.assign(o, {state:'distract', tx:P.x, tz:P.z, tyaw:o.yaw, until:now + 4, dance:false});
    }
  }
  A.tick = function(dt, koTarget){
    if (window.Gunplay && Gunplay.on()){ wantBuild = false; return; }      // gunplay.js
    if (fireCd > 0) fireCd -= dt; if (wallCd > 0) wallCd -= dt;
    if (reloadT > 0){ reloadT -= dt; if (reloadT <= 0){ ammo = MAG; tone(900, 0.05, 'square', 0.05); } }
    if (FIREFIGHT && state === 'play'){                           // screenshot hook: #demo-f80-c-firefight
      if (now < 40) now = 40;
      if (!FIREFIGHT.wall){ FIREFIGHT.wall = 1; wantBuild = true; }
      const t = pickFoe() || (MODE === 'compete' ? rivals : guards).find(o => o.down <= now);
      if (t){ yaw = Math.atan2(P.x - t.x, P.z - t.z); }
      actPress = now % 0.5 < dt;
    }
    if (wantBuild) build();
    if (lv() < 2 || state !== 'play' || DEMO_IDLE()) return;
    if (koTarget || chase.move || chase.downUntil > now) return;          // up close, the click is a melee move
    const t = pickFoe(), pr = $('prompt');
    if (t && (!pr.textContent || !hackDev)){
      pr.textContent = `${TOUCH ? 'TAP' : '[CLICK]'} SHOOT ${t.name || 'GUARD'}${reloadT > 0 ? ' · RELOADING…' : ''}`; pr.style.color = '#ffd36b';
    }
    if (actPress && (t || !aimedDev)) fire(t);
    // aiming stance: face where the camera looks; the arms are posed in after() (weapons.js: aim + recoil)
    aimNow = !!(t || now - lastShot < 0.6);
    if (aimNow){ chase.g.rotation.y += wrap(yaw + Math.PI - chase.g.rotation.y)*Math.min(1, dt*18); chase.g.updateMatrixWorld(true); }
  };
  const DEMO_IDLE = () => false;
  let aimNow = false;
  const FIREFIGHT = DEMO && location.hash.includes('firefight') ? {} : null;

  // ---------- getting hurt ----------
  function hurtPlayer(n, byName, from, storm){
    if (ended || state !== 'play' || DEMO) return false;
    if (!storm && shield > 0){ const s = Math.min(shield, n); shield -= s; n -= s; }
    const D = solo(); if (!D) hp -= n; lastHurt = now;
    if (!storm){ hurt.style.opacity = 1; setTimeout(() => hurt.style.opacity = 0, 160); shake = Math.max(shake, 0.18); ghost = false; }
    if (D) return n > 0 && D.shot(n, lv() >= 3 ? 'ELIMINATED' : 'KNOCKED OUT', `${byName} · FLOOR ${floorN}` + (lv() >= 3 ? ` · ${alive()} ALIVE` : ''), from);
    if (hp > 0) return false;
    if (lv() >= 3 || MODE !== 'compete'){                        // royale: eliminated. TRAIN: the guards took you
      ended = true; busted();
      const t = $('endTitle'), sb = $('endSub');
      t.textContent = lv() >= 3 ? 'ELIMINATED' : 'BUSTED'; sb.textContent = `${byName} · FLOOR ${floorN}` + (lv() >= 3 ? ` · ${alive()} ALIVE` : '');
      return true;
    }
    chase.downUntil = now + 1.8; hackT = 0; hackDev = null; leaveCover(); hp = 100; ghost = false;
    toast(`${byName} dropped you`); impactSfx('kick', 1.1, true);
    return false;
  }
  // tg = the player (undefined) or another rival (royale free-for-all)
  function foeShoots(o, h, dmg, tg){
    const me = !tg, tx = me ? P.x : tg.x, tz = me ? P.z : tg.z;
    const from = muzzleOf(h), aimY = me && crouch ? 0.9 : 1.35;
    const d = Math.hypot(tx - o.x, tz - o.z), dir = new THREE.Vector3(tx - from.x, aimY - from.y, tz - from.z).normalize();
    ray.set(from, dir); ray.near = 0; ray.far = d;
    if (ray.intersectObjects(losTargets, false).length) return false;   // no clean line: hold fire
    const chance = Math.max(0.15, 0.82 - d/28 - (me && crouch ? 0.12 : 0) - (me && cover ? 0.25 : 0));
    const hit = Math.random() < chance;
    const to = new THREE.Vector3(tx, aimY, tz); if (!hit) to.add(new THREE.Vector3((Math.random() - .5)*1.4, (Math.random() - .3)*0.8, (Math.random() - .5)*1.4));
    tracer(from, to, 0xff7a7a); gunSfx(Math.max(0.25, nearVol(o.x, o.z)));
    o.aimT = now; o.aimX = tx; o.aimZ = tz;
    if (!hit) return false;
    if (!me){                                                   // bot hits bot: two hits and he's out
      const D = solo(), out = D ? D.shootFoe(tg, SHOT.kill, o) : (tg.hp = (tg.hp ?? FOE_HP) - 1) <= 0; tg.hitT = now;
      if (out){ tg.down = now + 99; tg.react = null; tg.atk = null; tg.hack = 0; tg.by = o.name; }
      return false;
    }
    return hurtPlayer(dmg, o.name || 'A guard', o, false);
  }
  function aimAt(o, h){                                         // the foe's gun arm swings onto his target
    const ax = o.aimX ?? P.x, az = o.aimZ ?? P.z;
    const ty = Math.atan2(ax - o.x, az - o.z); o.yaw = ty; h.g.rotation.y = ty; h.g.updateMatrixWorld(true);
    const dy = ((crouch ? 0.9 : 1.35) - 1.45)/Math.max(1, Math.hypot(ax - o.x, az - o.z));
    aimDir(h, 'RightArm', 'RightForeArm', L(0.05, dy, 1), 1); aimDir(h, 'RightForeArm', 'RightHand', L(0.02, dy, 1), 1);
  }

  // ---------- once per frame, after the AI ----------
  A.after = function(dt){
    if (state !== 'play' && state !== 'sys') return false;
    const L = lv(), F2 = floorN, scale = Math.min(1, Math.max(0, (F2 - 50)/50));
    // foes shoot back from range
    if (L >= 2 && state === 'play' && chase.downUntil <= now && !(window.Gunplay && Gunplay.on())){
      if (MODE === 'compete') for (const r of rivals){
        if (r.elim || r.down > now || r.react || r.atk) continue;
        let tg, d = Math.hypot(P.x - r.x, P.z - r.z);
        const angry = F.won || Math.hypot(P.x - F.lap.x, P.z - F.lap.z) < 4 || L >= 3;
        if (L >= 3) for (const o of rivals){                    // royale = free-for-all: the nearest body is the target
          if (o === r || o.down > now) continue; const dd = Math.hypot(o.x - r.x, o.z - r.z); if (dd < d){ d = dd; tg = o; } }
        r.shootCd -= dt;
        if (d > 2.4 && d < 16 && angry && r.shootCd <= 0 && now > 4 && (tg || now >= gunTurn)){
          if (!tg) turnOver();
          r.shootCd = (L >= 3 ? 2.2 : 1.4) - scale*0.6 + Math.random();
          if (foeShoots(r, r.m, L >= 3 ? SHOT.royale : SHOT.guns, tg)) return true;
        }
        if (now - (r.aimT || -9) < 0.45) aimAt(r, r.m);
      }
      else for (const g of guards){
        if (g.elim || g.down > now || g.react) continue;
        const d = Math.hypot(P.x - g.x, P.z - g.z), hot = (L >= 3 && now > 4) || meter >= 0.999 || (g.seeing && meter > 0.5);
        g.shootCd = (g.shootCd ?? 1) - dt;
        if (hot && d > 1.2 && d < 15 && g.shootCd <= 0 && now >= gunTurn){ turnOver(); g.shootCd = 1.5 - scale*0.6 + Math.random()*0.8; if (foeShoots(g, g.m, SHOT.guns)) return true; }
        if (now - (g.aimT || -9) < 0.45) aimAt(g, g.m);
      }
    }
    // royale: KO = elimination; the last one standing takes the laptop
    if (L >= 3){
      for (const list of [rivals, guards]) for (let i = list.length - 1; i >= 0; i--){
        const o = list[i]; if (o.down <= now || o.elim) continue;
        o.elim = true; o.m.g.visible = false; if (o.tag) o.tag.remove(); if (o.cone) o.cone.visible = false;
        list.splice(i, 1);                                     // gone from the floor for good
        if (solo()) solo().eliminated(o);
        if (o.m.kit){ for (const w of Object.values(o.m.kit)) if (w && w.isObject3D) w.visible = false; o.m.kit = null; }
        toast(o.by ? `${o.by} ELIMINATED ${o.name} · ${alive()} ALIVE` : `ELIMINATED ${o.name || 'GUARD'} · ${alive()} ALIVE`); tone(1200, 0.1, 'square', 0.06); tone(1600, 0.15, 'square', 0.06, ac && ac.currentTime + 0.08);
      }
      if (MODE === 'compete' && !ONLINE && !F.won && hadRivals && !rivals.length && state === 'play'){
        if (solo()) solo().lastStanding(); else { F.won = true; drawLaptop(true); gate.open = true; openGate(); }
        toast('LAST ONE STANDING · the laptop is yours. Get to the EXIT');
      }
      if (tickRoyale(dt)) return true;
    } else warn.style.opacity = 0;
    // health comes back when you stay out of fire (not in the royale)
    if (L === 2 && !solo() && now - lastHurt > 4 && hp < 100) hp = Math.min(100, hp + 8*dt);
    // weapons: every armed body holds its weapon in its own stance (weapons.js), the weapon goes where the pose puts it
    const WP = window.Weapons, D2 = window.Duel && !ONLINE ? window.Duel : null;
    if (window.Blades && Blades.on()) Blades.bodies(kit, dt);
    else if (window.Gunplay && Gunplay.on()) Gunplay.bodies(kit, dt);
    else for (const h of kit){
      if (!h.kit) continue;
      let sw, o = null, down, phone, block = false;
      if (h === chase){ sw = !!(chase.move && BLADE_MOVES.has(chase.move.name)); down = chase.downUntil > now || chase.grabbedUntil > now; phone = !!hackDev; block = !!(window.NWGuard && NWGuard()); }
      else { o = rivals.find(r => r.m === h) || guards.find(g => g.m === h); sw = !!(o && o.atk && BLADE_MOVES.has(o.atk.mv)); down = !!(o && (o.down > now || o.react)); phone = !!h.phoneOn; block = !!(o && D2 && D2.guarded && D2.guarded(o)); }
      if (WP && !h.wset && !down && h.g.visible !== false){
        if (o && o.atk && o.atk.t < 0 && BLADE_MOVES.has(o.atk.mv)) WP.windup(h, o.atk.mv, 1 + o.atk.t/0.4);        // the tell: he chambers his weapon
        else if (L === 1 && !phone) WP.guard(h, block);
        else if (L >= 2 && h === chase && !chase.move && !phone){
          if (reloadT > 0) WP.gun(h, 'reload', {u:1 - reloadT/RELOAD});
          else if (aimNow) WP.gun(h, 'aim', {pitch, rec:Math.max(0, 1 - (now - lastShot)/0.13)});
          else WP.gun(h, 'ready');
        }
      }
      const posed = !!h.wset;
      poseKit(h, sw || (down && L === 1));                    // knocked about: the weapon stays in his hand
      h.wset = null; h.wgun = null;
      if (!posed && h.wlunge && h.inner){ h.inner.position.z = 0; h.wlunge = false; }
    }
    // effects: tracers fade, walls grow
    for (let i = fx.length - 1; i >= 0; i--){
      const e = fx[i]; e.t += dt;
      if (e.grow){ e.grow.scale.y = Math.min(1, 0.05 + e.t*4); e.grow.position.y = 1.2*e.grow.scale.y; if (e.t > 0.3) fx.splice(i, 1); continue; }
      e.line.material.opacity = Math.max(0, 1 - e.t/0.09); e.flash.visible = e.t < 0.05;
      if (e.t > 0.1){ world.remove(e.line); world.remove(e.flash); fx.splice(i, 1); }
    }
    renderHUD(alive());
    return false;
  };

  // ---------- test hook: #title-armstest runs every era headlessly, result in document.title ----------
  if (location.hash.includes('armstest')) (function wait(){
    if (typeof chase === 'undefined' || !chase){ setTimeout(wait, 200); return; }
    const out = [];
    try {
      for (const [mode, fl] of ['train', 'compete'].flatMap(m => [5, 25, 40, 55, 70, 90].map(f => [m, f]))){
        setMode(mode); startFloor(fl); state = 'play'; $('sys').classList.remove('show'); now = 2;
        const era = lv(); let shots = 0, ko = 0, walls0 = walls; const G2 = window.Gunplay && Gunplay.on();
        for (let i = 0; i < 600 && state === 'play'; i++){
          if (G2){ const t = foes().find(o => !o.elim && o.down <= now); if (t){ const v = new THREE.Vector3(t.x, 1.1, t.z).sub(camera.position).normalize(); yaw = Math.atan2(-v.x, -v.z); pitch = Math.asin(v.y); } Gunplay.trigger(i % 40 < 30, true); shots = Gunplay.fired; if (i === 30 && !Gunplay.build('wall')) throw new Error('no wall'); }
          else if (era >= 2 && i % 15 === 0){ const t = (MODE === 'compete' ? rivals : guards).find(o => !o.elim && o.down <= now); if (t){ fire(t); shots++; } }
          if (era >= 3 && i === 30 && !G2) build();
          update(1/60);
        }
        ko = era >= 3 ? (MODE === 'compete' ? hadRivals - rivals.length : -1) : (MODE === 'compete' ? rivals : guards).filter(o => o.down > now).length;
        out.push(`${mode}${fl}:era${era}${era >= 2 ? `/shots${shots}/down${ko}/hp${Math.round(hp)}` : ''}${era >= 3 ? `/walls${walls - walls0}/fw${fw ? fw.r.toFixed(1) : '-'}/t${now.toFixed(1)}/${state === 'play' ? 'alive' : $('endSub').textContent}` : ''}/${eraOf().id}${chase.kit && chase.kit.katana ? '/' + chase.kit.bladeKind : ''}`);
        if (era >= 1 && !(chase.kit && (G2 ? chase.kit.gun : chase.kit.katana) && chase.kit.bladeKind === blade())) throw new Error('no ' + blade() + ' at floor ' + fl);
        if (eraOf().id !== ['mma', 'spear', 'sword', 'katana', 'guns', 'royale'][[5, 25, 40, 55, 70, 90].indexOf(fl)]) throw new Error('wrong era at floor ' + fl);
        if (era >= 1 && !MOVES[strikeKind(element)]) throw new Error('no move for ' + strikeKind(element));
        if (era >= 2 && !shots) throw new Error('no shots at floor ' + fl);
        if (strikeKind(element) !== (era >= 1 ? blade() : strikeKind(element))) throw new Error('strike');
      }
      document.title = 'ARSENAL TEST PASS ' + out.join(' ');
    } catch (e) { document.title = 'ARSENAL TEST FAIL ' + e.message + ' ' + out.join(' '); console.error(e); }
  })();
})();

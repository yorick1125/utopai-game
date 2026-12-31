// JUNGLE GAMES · CHASE - build a house from scratch, step by step (the designer 2026-11-30: "realism should have the steps like GTA 6").
// Single player only. Hold F at a tree to chop wood. Press B to stake out a plot in front of you, then
// hold F at the site to work on the current step. Each step costs wood, takes time, and adds its pieces one by one - in the
// order a real builder works: layout -> posts -> beams -> joists -> floor -> wall frames -> siding -> rafters -> roof ->
// door/windows/steps -> furniture. A raised stilt house: the right build for a jungle (dry floor, air flows under, no floods).
// Progress is saved (jg_house / jg_wood). Loaded after hunt.js; uses the game's globals (P, scene, groundH, trunks, keys, ...).
'use strict';
const HOUSE_W = 6, HOUSE_D = 5, FLOOR = 1.5, WALL_H = 2.6, RIDGE = 1.6;
const BUILD_STEPS = [
  { name:'Stake out the plot', wood:2, secs:3, why:'Four stakes and string mark the corners. Measure both diagonals: when they are equal, the corners are square.' },
  { name:'Dig and set the posts', wood:8, secs:6, why:'Nine posts go deep, below the soft topsoil. A raised floor stays dry in the rains and keeps snakes and termites out.' },
  { name:'Lay the beams', wood:6, secs:5, why:'Three heavy beams sit on the posts. Beams carry the whole floor down to the posts.' },
  { name:'Floor joists', wood:8, secs:5, why:'Joists run across the beams about every 70 cm. Closer joists = a stiffer floor that doesn\'t bounce.' },
  { name:'Floor planks', wood:10, secs:6, why:'Planks are nailed across the joists, edge to edge. Now you can stand in your house.' },
  { name:'Frame the walls', wood:12, secs:7, why:'Studs every 60 cm, a plate along the top. Leave openings for the door and windows, with a header beam over each.' },
  { name:'Wall boards', wood:14, secs:7, why:'Horizontal boards, each one overlapping the board below, so rain runs off the outside instead of in.' },
  { name:'Roof rafters', wood:8, secs:5, why:'Rafters lean in pairs onto a ridge beam. A steep roof sheds tropical rain fast; the overhang keeps the walls dry.' },
  { name:'Shingle the roof', wood:10, secs:6, why:'Wooden shingles from the bottom row up, every row overlapping the one below - like fish scales.' },
  { name:'Door, windows and steps', wood:6, secs:5, why:'Hang the door, add window shutters for storms, and build steps up to the door.' },
  { name:'Furnish it', wood:6, secs:4, why:'A bed, a table and stools. A house becomes a home.' },
];
const BUILD = { house:null, wood:0, work:0, paid:false, chopT:0, hud:null };

// ---------------------------------------------------------------- the pieces of each step (house-local coordinates)
const BMAT = {};
function bm(c){ return BMAT[c] || (BMAT[c] = new THREE.MeshLambertMaterial({ color:c })); }
function houseSteps(h){
  const gl = (lx, lz) => { const c = Math.cos(h.yaw), s = Math.sin(h.yaw), wx = h.x + lx * c + lz * s, wz = h.z - lx * s + lz * c; return groundH(wx, wz) - h.gy; };
  const steps = BUILD_STEPS.map(() => []);
  const box = (k, w, ht, d, c, x, y, z, rx, ry, rz) => steps[k].push({ w, h:ht, d, c, x, y, z, rx:rx || 0, ry:ry || 0, rz:rz || 0 });
  const hw = HOUSE_W / 2, hd = HOUSE_D / 2, F = FLOOR, WH = WALL_H;
  // 0 layout: stakes, string around, and the two diagonals (equal = square)
  for (const [x, z] of [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]]) box(0, 0.08, 0.7, 0.08, 0xd9b98a, x, gl(x, z) + 0.3, z);
  box(0, HOUSE_W, 0.02, 0.02, 0xffffff, 0, gl(0, -hd) + 0.5, -hd); box(0, HOUSE_W, 0.02, 0.02, 0xffffff, 0, gl(0, hd) + 0.5, hd);
  box(0, 0.02, 0.02, HOUSE_D, 0xffffff, -hw, gl(-hw, 0) + 0.5, 0); box(0, 0.02, 0.02, HOUSE_D, 0xffffff, hw, gl(hw, 0) + 0.5, 0);
  const dg = Math.hypot(HOUSE_W, HOUSE_D), da = Math.atan2(HOUSE_D, HOUSE_W);
  box(0, dg, 0.02, 0.02, 0xff5a5a, 0, gl(0, 0) + 0.55, 0, 0, da, 0); box(0, dg, 0.02, 0.02, 0xff5a5a, 0, gl(0, 0) + 0.55, 0, 0, -da, 0);
  // 1 posts: 3 x 3 grid, from below the ground up to the underside of the beams
  for (const x of [-hw + 0.2, 0, hw - 0.2]) for (const z of [-hd + 0.2, 0, hd - 0.2]){ const g0 = gl(x, z) - 0.5, top = F - 0.51; box(1, 0.26, top - g0, 0.26, 0x6b4423, x, (top + g0) / 2, z); }
  // 2 beams along the length
  for (const z of [-hd + 0.2, 0, hd - 0.2]) box(2, HOUSE_W + 0.2, 0.25, 0.24, 0x7a4e2a, 0, F - 0.385, z);
  // 3 joists across, about every 70 cm
  for (let i = 0; i <= 8; i++) box(3, 0.1, 0.2, HOUSE_D + 0.1, 0x8a5a32, -hw + 0.05 + i * (HOUSE_W - 0.1) / 8, F - 0.16, 0);
  // 4 floor planks
  for (let i = 0; i < 10; i++) box(4, HOUSE_W + 0.1, 0.06, 0.48, i % 2 ? 0xb07a45 : 0xa8723f, 0, F - 0.03, -hd + 0.25 + i * 0.5);
  // 5 wall frame: studs (skip the door + windows), top plates, headers
  const door = x => Math.abs(x) < 0.55, win = z => Math.abs(z) < 0.65;
  for (let x = -hw; x <= hw + 0.01; x += 0.6){ box(5, 0.08, WH, 0.12, 0xc89a62, x, F + WH / 2, -hd + 0.06); if (!door(x)) box(5, 0.08, WH, 0.12, 0xc89a62, x, F + WH / 2, hd - 0.06); }
  for (let z = -hd + 0.6; z <= hd - 0.6 + 0.01; z += 0.6) for (const s of [-1, 1]){ if (!win(z)) box(5, 0.12, WH, 0.08, 0xc89a62, s * (hw - 0.06), F + WH / 2, z);
    else { box(5, 0.12, 0.9, 0.08, 0xc89a62, s * (hw - 0.06), F + 0.45, z); box(5, 0.12, 0.6, 0.08, 0xc89a62, s * (hw - 0.06), F + WH - 0.3, z); } }
  box(5, HOUSE_W, 0.1, 0.14, 0xb88a55, 0, F + WH + 0.05, -hd + 0.06); box(5, HOUSE_W, 0.1, 0.14, 0xb88a55, 0, F + WH + 0.05, hd - 0.06);
  box(5, 0.14, 0.1, HOUSE_D, 0xb88a55, -hw + 0.06, F + WH + 0.05, 0); box(5, 0.14, 0.1, HOUSE_D, 0xb88a55, hw - 0.06, F + WH + 0.05, 0);
  box(5, 1.3, 0.2, 0.14, 0xa07040, 0, F + 2.1, hd - 0.06);                                                   // door header
  for (const s of [-1, 1]) box(5, 0.14, 0.18, 1.4, 0xa07040, s * (hw - 0.06), F + 1.95, 0);                 // window headers
  // 6 wall boards, row by row from the bottom, around the openings
  for (let r = 0; r < 9; r++){
    const y = F + 0.15 + r * 0.29, c = r % 2 ? 0x8a5a30 : 0x94633a;
    box(6, HOUSE_W + 0.08, 0.27, 0.04, c, 0, y, -hd - 0.02);                                                   // back wall
    if (y > F + 2.05) box(6, HOUSE_W + 0.08, 0.27, 0.04, c, 0, y, hd + 0.02);                                   // front, above the door
    else for (const s of [-1, 1]) box(6, hw - 0.55, 0.27, 0.04, c, s * (0.55 + (hw - 0.55) / 2), y, hd + 0.02);
    for (const s of [-1, 1]){
      if (y < F + 0.9 || y > F + 1.9) box(6, 0.04, 0.27, HOUSE_D + 0.08, c, s * (hw + 0.02), y, 0);
      else for (const t of [-1, 1]) box(6, 0.04, 0.27, hd - 0.65, c, s * (hw + 0.02), y, t * (0.65 + (hd - 0.65) / 2));
    }
  }
  // 7 rafters on a ridge beam
  const rl = Math.hypot(hd + 0.4, RIDGE), ra = Math.atan2(RIDGE, hd + 0.4);
  box(7, HOUSE_W + 0.6, 0.18, 0.12, 0x7a4e2a, 0, F + WH + RIDGE, 0);
  for (let x = -hw - 0.2; x <= hw + 0.21; x += 0.75) for (const s of [-1, 1]) box(7, 0.08, 0.16, rl, 0x9a6a3a, x, F + WH + RIDGE / 2 + 0.05, s * (hd + 0.4) / 2, s * ra, 0, 0);
  // 8 shingles: rows from the eave up, both slopes, then the gable ends
  for (let r = 0; r < 7; r++) for (const s of [-1, 1]){
    const k = (r + 0.5) / 7, z = s * (hd + 0.4) * (1 - k), y = F + WH + 0.15 + RIDGE * k;
    box(8, HOUSE_W + 0.8, 0.05, rl / 7 + 0.08, r % 2 ? 0x5a3a1e : 0x66421f, 0, y, z, s * ra, 0, 0);
  }
  for (const s of [-1, 1]) for (let r = 0; r < 5; r++){ const k = r / 5, w = HOUSE_D * (1 - k); box(8, 0.04, RIDGE / 5, w, 0x8a5a30, s * (hw + 0.02), F + WH + RIDGE * (k + 0.1), 0); }
  // 9 door (a little open), window shutters, steps up to the door
  box(9, 1.0, 2.0, 0.06, 0x5c3a1a, 0.3, F + 1.0, hd + 0.35, 0, 0.9, 0);
  for (const s of [-1, 1]) for (const t of [-1, 1]) box(9, 0.04, 1.0, 0.62, 0x4f7a3a, s * (hw + 0.1), F + 1.4, t * 0.95, 0, s * t * 0.5, 0);
  for (let i = 0; i < 4; i++){ const z = hd + 0.5 + i * 0.4; box(9, 1.2, 0.08, 0.36, 0x9a6a3a, 0, F - 0.3 - i * 0.37, z); }
  for (const s of [-1, 1]) box(9, 0.08, 0.08, 1.9, 0x7a4e2a, s * 0.6, F - 0.65, hd + 1.1, 0.75, 0, 0);
  // 10 furniture: bed, table, stools, a lantern
  box(10, 1.0, 0.3, 2.0, 0x7a4e2a, -hw + 0.8, F + 0.15, -hd + 1.3); box(10, 0.9, 0.12, 1.9, 0xe9e2d0, -hw + 0.8, F + 0.36, -hd + 1.3); box(10, 0.6, 0.12, 0.3, 0xffffff, -hw + 0.8, F + 0.46, -hd + 0.55);
  box(10, 1.2, 0.08, 0.8, 0xa8723f, hw - 1.2, F + 0.75, -hd + 1.2); for (const [x, z] of [[-0.5, -0.3], [0.5, -0.3], [-0.5, 0.3], [0.5, 0.3]]) box(10, 0.06, 0.72, 0.06, 0x7a4e2a, hw - 1.2 + x, F + 0.36, -hd + 1.2 + z);
  for (const s of [-1, 1]) box(10, 0.35, 0.45, 0.35, 0x8a5a32, hw - 1.2 + s * 0.9, F + 0.22, -hd + 1.2);
  box(10, 0.18, 0.25, 0.18, 0xffd36b, hw - 1.2, F + 0.92, -hd + 1.2);
  return steps;
}

// ---------------------------------------------------------------- the house in the world
function houseBuild(h){
  if (h.g) scene.remove(h.g);
  h.gy = groundH(h.x, h.z);
  h.g = new THREE.Group(); h.g.position.set(h.x, h.gy, h.z); h.g.rotation.y = h.yaw; scene.add(h.g);
  h.pieces = houseSteps(h).map(list => list.map(p => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.h, p.d), bm(p.c));
    m.position.set(p.x, p.y, p.z); m.rotation.set(p.rx, p.ry, p.rz); m.castShadow = m.receiveShadow = true; m.visible = false; h.g.add(m); return m;
  }));
  for (let k = 0; k < h.step; k++) for (const m of h.pieces[k]) m.visible = true;
  houseFloor(h);
}
function houseFloor(h){                                                 // once the planks are down you can stand on it
  if (h.plat || h.step <= 4) return;
  h.plat = { t:'r', x:h.x, z:h.z, ang:-h.yaw, hl:HOUSE_W / 2 + 0.05, hw:HOUSE_D / 2 + 0.05, y:h.gy + FLOOR, tree:-1, house:true };
  plats.push(h.plat);
}
function houseSave(){ if (NOSAVE || /test|shot/.test(HASH)) return; const h = BUILD.house; store.set('jg_wood', String(BUILD.wood)); store.set('jg_house', h ? JSON.stringify({ x:h.x, z:h.z, yaw:h.yaw, step:h.step }) : ''); }
function houseLoad(){
  if (NOSAVE || /test|shot/.test(HASH)) return;
  BUILD.wood = Math.max(0, parseInt(store.get('jg_wood') || '0', 10) || 0);
  try { const d = JSON.parse(store.get('jg_house') || 'null'); if (d && isFinite(d.x) && isFinite(d.z)){ BUILD.house = { x:+d.x, z:+d.z, yaw:+d.yaw || 0, step:Math.max(0, Math.min(BUILD_STEPS.length, d.step | 0)) }; houseBuild(BUILD.house); } } catch (e) {}
}
function placeHouse(){
  const h = BUILD.house;
  if (h && (h.step > 0 || BUILD.work > 0)) return toast('YOUR HOUSE', 'work on it: hold F at the site', '#ffd84a');
  const yaw = cam.yaw, x = P.pos.x - Math.sin(yaw) * 9, z = P.pos.z - Math.cos(yaw) * 9;
  for (const t of trunks) if (Math.hypot(t.x - x, t.z - z) < 5 + (t.rb || 1)) return toast('NOT HERE', 'too close to a tree - find a clearing', '#ff7a5c');
  BUILD.house = { x, z, yaw:yaw + Math.PI, step:0 }; houseBuild(BUILD.house); BUILD.work = 0; BUILD.paid = false;
  sfx('lvl'); toast('PLOT CHOSEN', 'hold F here to start: ' + BUILD_STEPS[0].name, '#ffd84a'); houseSave();
}

// ---------------------------------------------------------------- chopping and working
function buildActive(){ return mode === 'play' && !(window.FUN && FUN.rush); }   // building is for free roam, not the 2:30 run
function nearTrunk(){ for (const t of trunks){ if (t.top !== undefined && P.pos.y > t.top) continue; const d = Math.hypot(t.x - P.pos.x, t.z - P.pos.z) - (t.rb || 1); if (d < 1.9) return t; } return null; }
function buildStep(dt){
  if (!buildActive()) return;
  const h = BUILD.house, holding = keys.KeyF || BUILD.touch;
  const atSite = h && h.step < BUILD_STEPS.length && Math.hypot(P.pos.x - h.x, P.pos.z - h.z) < 9;
  if (holding && atSite){
    const st = BUILD_STEPS[h.step];
    if (!BUILD.paid){
      if (BUILD.wood < st.wood){ if (!BUILD.nag || BUILD.nag < performance.now()){ BUILD.nag = performance.now() + 2500; toast('NEED ' + st.wood + ' WOOD', 'you have ' + BUILD.wood + ' - hold F at a tree to chop', '#ff7a5c'); } return; }
      BUILD.wood -= st.wood; BUILD.paid = true; BUILD.work = 0; toast(st.name.toUpperCase(), st.why, '#ffd84a');
    }
    const list = h.pieces[h.step], before = Math.floor(BUILD.work / st.secs * list.length);
    BUILD.work += dt;
    const after = Math.min(list.length, Math.floor(BUILD.work / st.secs * list.length));
    for (let i = before; i < after; i++){ const m = list[i]; m.visible = true; m.scale.setScalar(0.01); m.userData.pop = 0; BUILD.popping = BUILD.popping || []; BUILD.popping.push(m); }
    if (after > before) sfx('land');
    if (BUILD.work >= st.secs){
      for (const m of list) m.visible = true;
      h.step++; BUILD.paid = false; BUILD.work = 0; houseFloor(h); houseSave();
      _a.set(h.x, h.gy + FLOOR + 1, h.z); fxRing(_a, 0xffd84a, 4, true); sfx('lvl');
      if (h.step >= BUILD_STEPS.length){ sfx('win'); toast('HOME BUILT', 'from four stakes to a furnished house', '#ffd84a'); }
      else toast('STEP ' + h.step + ' DONE', 'next: ' + BUILD_STEPS[h.step].name + ' (' + BUILD_STEPS[h.step].wood + ' wood)', '#a6f26a');
    }
  } else if (holding && P.state === 'ground'){
    const t = nearTrunk(); if (!t) return;
    BUILD.chopT += dt;
    if (BUILD.chopT >= 0.5){ BUILD.chopT = 0; BUILD.wood++; sfx('kick'); _a.set(t.x, P.pos.y + 1.2, t.z); fxPuff(_a, 3, 0x8a5a30); houseSave(); }
  } else BUILD.chopT = 0;
  // pieces pop into place
  if (BUILD.popping) for (let i = BUILD.popping.length - 1; i >= 0; i--){ const m = BUILD.popping[i]; m.userData.pop += dt * 6; m.scale.setScalar(Math.min(1, m.userData.pop)); if (m.userData.pop >= 1) BUILD.popping.splice(i, 1); }
}
function buildHud(){
  if (!BUILD.hud){
    BUILD.hud = document.createElement('div'); BUILD.hud.id = 'buildHud';
    BUILD.hud.style.cssText = 'position:fixed;left:14px;bottom:14px;max-width:340px;background:rgba(0,0,0,.55);border:2px solid #000;border-radius:10px;padding:8px 12px;color:#fff;font:600 13px/1.4 system-ui,sans-serif;z-index:5;pointer-events:none';
    document.body.appendChild(BUILD.hud);
  }
  const show = buildActive(); BUILD.hud.style.display = show ? 'block' : 'none'; if (!show) return;
  const h = BUILD.house;
  let s = '<b style="color:#ffcf5a">🪵 ' + BUILD.wood + ' wood</b>';
  if (!h) s += '<br><b>B</b> stake out a house plot here · hold <b>F</b> at a tree to chop';
  else if (h.step >= BUILD_STEPS.length) s += '<br>🏠 <b>Home built.</b> All 11 steps.';
  else {
    const st = BUILD_STEPS[h.step], pct = BUILD.paid ? Math.round(BUILD.work / st.secs * 100) : 0;
    s += '<br>🏗️ Step <b>' + (h.step + 1) + ' / ' + BUILD_STEPS.length + '</b>: ' + st.name + ' · ' + st.wood + ' wood' + (BUILD.paid ? ' · ' + pct + '%' : '') +
      '<br><span style="opacity:.8">' + st.why + '</span><br><span style="color:#b9e38a">hold <b>F</b> at the site to work · at a tree to chop</span>';
  }
  BUILD.hud.innerHTML = s;
}

// ---------------------------------------------------------------- hooks
(function(){
  const st = step; step = function(dt){ st(dt); buildStep(dt); };
  const hud = updHud; updHud = function(){ hud(); buildHud(); };
  addEventListener('keydown', e => { if (e.code === 'KeyB' && !e.repeat && buildActive()) placeHouse(); });
  // controls card on the title
  const ctr = document.querySelector('#title .ctr');
  if (ctr) ctr.insertAdjacentHTML('beforeend', '<b>HOLD F</b><span>At a tree: chop wood. At your house: build the next step</span><b>B</b><span>Stake out a house plot (free roam)</span>');
  houseLoad();
  // test hook: #buildtest - chop, stake, build all 11 steps synchronously -> BUILD TEST PASS / FAIL in #buildResult
  if (/buildtest/.test(HASH)) setTimeout(() => {
    const out = [];
    window.startHunt(); mode = 'play';
    // stand next to a tree and chop
    const t = trunks.find(t => !t.filler) || trunks[0]; P.pos.set(t.x + (t.rb || 1) + 1, groundH(t.x + (t.rb || 1) + 1, t.z), t.z); P.state = 'ground';
    keys.KeyF = true; for (let i = 0; i < 240; i++) buildStep(STEP); keys.KeyF = false;
    if (BUILD.wood < 3) out.push('chopping gave ' + BUILD.wood + ' wood');
    // a clear spot for the plot
    BUILD.house = null; const spot = huntSpot(30, 60); P.pos.set(spot.x, groundH(spot.x, spot.z), spot.z);
    for (let tries = 0; tries < 40 && !BUILD.house; tries++){ const s2 = huntSpot(30, 120); P.pos.set(s2.x, groundH(s2.x, s2.z), s2.z); placeHouse(); }
    if (!BUILD.house) out.push('no plot placed');
    else {
      const h = BUILD.house; BUILD.wood = 200; P.pos.set(h.x, groundH(h.x, h.z), h.z);
      keys.KeyF = true; for (let i = 0; i < 120 * 80 && h.step < BUILD_STEPS.length; i++) buildStep(STEP); keys.KeyF = false;
      if (h.step !== BUILD_STEPS.length) out.push('house reached step ' + h.step);
      const used = 200 - BUILD.wood, cost = BUILD_STEPS.reduce((a, s) => a + s.wood, 0); if (used !== cost) out.push('wood used ' + used + ' != ' + cost);
      if (!h.plat || !plats.includes(h.plat)) out.push('floor not walkable');
      if (h.pieces.flat().some(m => !m.visible)) out.push('hidden pieces left');
    }
    const r = document.createElement('div'); r.id = 'buildResult';
    r.textContent = out.length ? 'BUILD TEST FAIL ' + out.join('; ') : 'BUILD TEST PASS (' + BUILD_STEPS.length + ' steps, ' + BUILD.house.pieces.flat().length + ' pieces, ' + BUILD_STEPS.reduce((a, s) => a + s.wood, 0) + ' wood)';
    document.body.appendChild(r); document.title = r.textContent;
  }, 80);
  // test hook: #buildshot=N - a house finished up to step N, camera looking at it
  const bs = HASH.match(/buildshot=(\d+)/);
  if (bs) setTimeout(() => {
    window.startHunt(); mode = 'play'; huntClear(); HUNT.on = false;
    const hs = document.createElement('style'); hs.textContent = '#pause,#elems,.hud,#toast,#buildHud{display:none!important}'; document.head.appendChild(hs); paused = false;
    let ok = false;
    for (let tries = 0; tries < 60 && !ok; tries++){ const s2 = huntSpot(30, 140); P.pos.set(s2.x, groundH(s2.x, s2.z), s2.z); BUILD.house = null; placeHouse(); ok = !!BUILD.house; }
    const h = BUILD.house; h.step = Math.min(BUILD_STEPS.length, +bs[1]); houseBuild(h);
    P.pos.set(h.x - Math.sin(cam.yaw) * -1, groundH(h.x, h.z), h.z); cam.yaw = h.yaw + Math.PI + 0.6; cam.pitch = -0.05;
    const back = 12; P.pos.set(h.x + Math.sin(cam.yaw) * back, 0, h.z + Math.cos(cam.yaw) * back); P.pos.y = groundH(P.pos.x, P.pos.z); P.vel.set(0, 0, 0); P.state = 'ground';
    for (let i = 0; i < 40; i++){ updCamera(1 / 30); }
    streamForest(camera.position.x, camera.position.z);
    const r = () => { renderer.render(scene, camera); requestAnimationFrame(r); }; r();
  }, 80);
})();

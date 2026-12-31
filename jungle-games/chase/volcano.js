// JUNGLE GAMES - SINGLE PLAYER: the end goal (the designer 2026-12-29: "Jungle Games needs an end goal: No. 1 Hunter. Climb a volcano to
// unlock the wormhole." and "The Mastermind kills Solana and kidnaps Luna. All five feel anger. They must climb the volcano and defeat
// the Mastermind." the designer 2026-12-30: "Remove the names ... There's no name, okay?" So the five climbers have none: only their colours differ.)
//   1. The volcano always stands beside the jungle (the designer 2026-12-30: "it's always there. You become the number one hunter once you
//      reach the volcano"). You start as hunter No. 100, every catch moves you up one place, and reaching the volcano makes you No. 1.
//   2. Five paths go up it, with the same moves as the jungle in a different order.
//   3. At the top of each path: you vs the Mastermind (clash.js).
//   4. After the fifth he is beaten, Luna is free and the wormhole opens over the crater: jump in, back to 2020.
// The mountain is brown rock you can run on, green at the foot. Only the top is lava (the designer 2026-12-30: "mostly brown, mostly like a mountain ... only the
// top is full of lava"): touch that and you are back on the last rock you reached. Fell off? Run up a pillar, or R for the last rock. Uses the globals of the other files.
'use strict';
(function(){
const SAVE = !HASH && !navigator.webdriver, PLACES = 100;
const read = (k, d) => { try { const v = JSON.parse(store.get(k)); return typeof v === 'number' && isFinite(v) ? v : d; } catch (e) { return d; } };
const write = (k, v) => { if (SAVE) store.set(k, JSON.stringify(v)); };
const SUITS = [0x2f9e57, 0xf28a1d, 0x7a4fd0, 0xc93030, 0x2f6fe0];
const ORDER = [['jump', 'leaf', 'vine', 'wall', 'wall', 'rings'], ['vine', 'wall', 'rings', 'wall', 'jump', 'leaf'], ['leaf', 'wall', 'jump', 'wall', 'rings', 'vine'], ['wall', 'jump', 'wall', 'leaf', 'vine', 'rings'], ['rings', 'wall', 'vine', 'jump', 'wall', 'leaf']];
const MOVES = { jump:[11, 1.5], vine:[30, -1], wall:[0, 11], leaf:[24, 20], rings:[46, 18] };   // gap between the rocks, height gained
const DECK = 5.2, SPIRE = 5.8, SPIRE_R = 2, ARENA = 17, RIM = 46, HOT = 66, NA = 256, BASE_Y = 7, HEARTS = 5;

const V = window.VOLCANO = { on:false, k:0, cp:0, phase:'climb', hearts:HEARTS, foe:null, t:0, off:false, falls:0, hunts:clamp(read('jg_hunter', 0), 0, 1e6), done:clamp(read('jg_volcano', 0), 0, 5), burns:0, built:null, guide:false };
V.reached = V.done > 0 || read('jg_no1', 0) === 1;
V.place = () => V.reached ? 1 : Math.max(2, PLACES - V.hunts);

// ---------------------------------------------------------------- screen
const css = document.createElement('style');
css.textContent = `#vBar{top:92px;left:50%;transform:translateX(-50%);text-align:center;font-size:18px;line-height:1.35;display:none;white-space:nowrap}
#vBar b{font-weight:normal;font-size:26px} #vCard{top:32%;left:50%;transform:translate(-50%,-50%);width:min(92vw,860px);text-align:center;font-size:clamp(26px,5vw,52px);line-height:1.1;opacity:0;transition:opacity .35s;pointer-events:none} #vCard small{display:block;font-size:.42em;margin-top:10px;opacity:.9}
#vRank{margin-top:10px;font-size:14px;opacity:.9} body.volcano #huntbar,body.volcano #chips{display:none!important} #vEnd{z-index:20} #vEnd .yr{font-size:clamp(80px,20vw,150px);line-height:.95;color:var(--gold,#ffd84a)}
#vGo{position:fixed;left:16px;top:150px;z-index:6;display:none}`;
document.head.appendChild(css);
document.body.insertAdjacentHTML('beforeend', '<div class="hud" id="vBar"></div><div class="hud" id="vCard"></div><button id="vGo" class="alt">Go to the volcano (V)</button><div class="ov" id="vEnd"><div class="card"></div></div>');
document.querySelector('#title .btns').insertAdjacentHTML('beforeend', '<button class="alt" id="bVol" style="grid-column:1/-1">The volcano <small></small></button>');
document.querySelector('#title .btns').insertAdjacentHTML('afterend', '<div id="vRank"></div>');
function drawTitle(){
  const n = V.place();
  $('bVol').querySelector('small').textContent = !V.reached ? 'Go there' : V.done >= 5 ? 'Beaten. Climb it again' : V.done ? 'Climb ' + (V.done + 1) + ' of 5' : 'Climb it';
  $('vRank').textContent = 'You are hunter No. ' + n + (n > 1 ? '. Reach the volcano to be No. 1' : '');
}
let queue = [], cardT = 0;
const say = (...lines) => { queue = lines.slice(); cardT = 0; };
function cards(dt){ cardT -= dt; if (cardT > 0) return; const e = $('vCard'); if (queue.length){ const [big, small, color, secs] = queue.shift(); e.innerHTML = big + (small ? '<small>' + small + '</small>' : ''); e.style.color = color || '#fff'; e.style.opacity = 1; cardT = secs || 2.6; } else if (e.style.opacity !== '0') e.style.opacity = 0; }

// ---------------------------------------------------------------- No. 100 -> No. 2: every catch is one place. No. 1 waits at the volcano
const caughtBase = FUN.caught;
FUN.caught = function(a){
  caughtBase(a); if (V.on) return; const before = V.place(); V.hunts++; write('jg_hunter', V.hunts); const n = V.place();
  if (n === before) return;
  if (n % 10 === 0 || n === 2) sysMsg('HUNTERS', 'You are hunter <b>No. ' + n + '</b>', 'Reach the volcano to be No. 1');
};

// ---------------------------------------------------------------- the mountain
// it stands on the west side: jungle, a strip of open ground, a ring of lava, the first rock of the first path
const FOOT = 239, SHORE = FOOT + 10, C = { x:bb.x0 - 85 - SHORE, z:bb.z0 + 350 }, far = (x, z) => Math.hypot(x - C.x, z - C.z);
const flatGround = groundH; let G_ = null;   // the heights of the mountain, ring by ring: what you see and stand on
const slope = (x, z, r) => { let i = r / 2, a = Math.atan2(z - C.z, x - C.x) / TAU; a = (a - Math.floor(a)) * NA; const j = i | 0, q = a | 0, n = (q + 1) % NA, u = a - q, v = i - j, A = j * NA, B = A + NA; if (B + NA > G_.length) return 0.3; return (G_[A + q % NA] * (1 - u) + G_[A + n] * u) * (1 - v) + (G_[B + q % NA] * (1 - u) + G_[B + n] * u) * v; };
groundH = function(x, z){ if (Math.abs(x - C.x) > SHORE + 20 || Math.abs(z - C.z) > SHORE + 20) return flatGround(x, z); const r = far(x, z), k = (r - SHORE) / 20; return k >= 1 ? flatGround(x, z) : k > 0 ? 0.3 + (flatGround(x, z) - 0.3) * k : slope(x, z, r); };
HUNT.dry = (x, z) => Math.abs(x - C.x) > SHORE || far(x, z) > SHORE - 20;   // animals graze on its foot, not higher
// seen from the jungle it is a mountain in the haze, never gone in it
const HAZE = { value:1 }, hazy = m => { const old = m.onBeforeCompile; m.onBeforeCompile = sh => { old(sh); sh.uniforms.haze = HAZE; sh.fragmentShader = 'uniform float haze;\n' + sh.fragmentShader.replace('#include <fog_fragment>', 'float clear = haze * smoothstep(2.0, 30.0, vLand.y); float mist = 1.0 - exp(-fogDensity * fogDensity * fogDepth * fogDepth * mix(1.0, 0.2, clear)); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, min(mist, mix(1.0, 0.55, clear)));'); }; return m; };
function build(){
  if (V.built) return;
  const rock = hazy(Landscape.crag(0x9a7657, 0x573d2c, .9)), black = hazy(Landscape.crag(0x84634c, 0x4a3527, .3, 5.2)), burnt = hazy(Landscape.crag(0x86705f, 0x34271f, 0, 7.5)), near = V.near = new THREE.Group(); scene.add(near);   // near = everything you only need to see from close by
  // the paths first (all five have the same length and height), then the mountain fits itself under them
  const paths = ORDER.map((moves, k) => { const D = [{ s:0, r:DECK, y:BASE_Y }]; moves.forEach((m, i) => { const a = D[i], [gap, dy] = MOVES[m], last = i === moves.length - 1, wall = m === 'wall', r = last ? ARENA : wall ? SPIRE : DECK; D.push({ s:wall ? a.s + a.r + 6.5 + SPIRE_R : a.s + a.r + gap + r, r, y:a.y + dy, move:m }); }); return { k, D, a:k * TAU / 5 }; });                   // the first path starts on the jungle side
  const L = paths[0].D[6].s, R0 = RIM + L; if (Math.abs(R0 - FOOT) > 1) console.warn('volcano: the paths start at ' + R0 + ', FOOT says ' + FOOT);
  for (const p of paths){ p.ux = -Math.cos(p.a); p.uz = -Math.sin(p.a); p.len = p.D[6].s; for (const d of p.D){ const q = RIM + p.len - d.s; d.q = q; d.x = C.x - p.ux * q; d.z = C.z - p.uz * q; } }
  // under every path its own slope: the lowest curve that bends the way a volcano does (steep at the top), always 6 m under the rocks of that path
  const N0 = Math.floor((R0 + 8) / 2), under = p => { const low = r => { let m = 1e9; for (let i = 0; i < 7; i++){ const d = p.D[i], n = p.D[i + 1]; if (Math.abs(r - d.q) <= d.r + 2) m = Math.min(m, d.y); if (n && r <= d.q && r >= n.q) m = Math.min(m, d.y, n.y); } return m; };
    const h = []; let run = p.D[6].y - 6; for (let i = 0; i <= N0; i++){ if (i * 2 >= RIM) run = Math.min(run, low(i * 2) - 6); h.push(Math.max(0.5, run)); }
    const hull = []; for (let i = RIM / 2; i <= N0; i++){ while (hull.length > 1){ const [x1, y1] = hull[hull.length - 2], [x2, y2] = hull[hull.length - 1]; if ((y2 - y1) * (i - x1) >= (h[i] - y1) * (x2 - x1)) hull.pop(); else break; } hull.push([i, h[i]]); }
    for (let j = 0; j + 1 < hull.length; j++) for (let i = hull[j][0]; i <= hull[j + 1][0]; i++) h[i] = hull[j][1] + (hull[j + 1][1] - hull[j][1]) * (i - hull[j][0]) / (hull[j + 1][0] - hull[j][0]); return h; }, slopes = paths.map(under);
  // five ridges stand up between the five paths (a mountain, not a plate), gullies are cut into them. Along the paths nothing comes near the rocks above
  const ease = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, FLOOR = Math.min(...slopes.map(h => h[RIM / 2])) - 9, PEAK = paths[0].D[6].y + 9, ridge = (r, a) => { const way = Math.abs(((a * 5 / TAU) % 1 + 1) % 1 - 0.5) * 2, off = (1 - way) * TAU / 10 * r; return ease(18, 18 + Math.min(34, 7 + r * 0.1), off); };   // way: 1 on a path, 0 half way between two
  const rows = Math.ceil(SHORE / 2) + 1, gully = new Float32Array(rows * NA); G_ = new Float32Array(rows * NA);
  for (let j = 0; j < rows; j++) for (let i = 0; i < NA; i++){ const r = j * 2, a = i / NA * TAU, x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r, own = slopes[Math.round(a * 5 / TAU) % 5], low = j <= N0 ? own[Math.max(j, RIM / 2)] : 0, tall = PEAK * Math.pow(clamp(1 - (Math.max(r, RIM) - RIM) / (R0 - RIM), 0, 1), 1.55), up = low + Math.max(0, tall - low) * ridge(Math.max(r, RIM), a), h = r < RIM ? FLOOR + Math.max(0, up - FLOOR) * ease(24, RIM, r) : up, on = ease(RIM + 2, RIM + 46, r) * ease(R0 + 6, R0 - 50, r);
    const deep = Math.pow(0.5 + 0.5 * Math.cos(a * 13 + 1.7 * Math.sin(a * 3 + 1) + 0.9 * Math.sin(r * 0.03 + a * 2)), 3), fine = 0.5 + 0.5 * Math.cos(a * 29 + r * 0.07 + 2 * Math.sin(a * 5)), rough = Landscape.noise(1, x / 90, z / 90);
    gully[j * NA + i] = on * (deep * 0.75 + fine * 0.25); G_[j * NA + i] = r > R0 - 4 ? h + (0.3 - h) * ease(R0 - 4, SHORE, r) : Math.max(0.3, h - Math.min(1, h / 12) * on * (5.2 * deep + 1.5 * fine + 2.4 * rough)); }
  const pos = new Float32Array(rows * NA * 3), idx = []; for (let j = 0; j < rows; j++) for (let i = 0; i < NA; i++){ const a = i / NA * TAU, k = j * NA + i, r = j === rows - 1 ? SHORE + 1 : j * 2; pos.set([Math.cos(a) * r, j === rows - 1 ? -0.4 : G_[k], Math.sin(a) * r], k * 3); if (j < rows - 1){ const n = j * NA + (i + 1) % NA; idx.push(k, n, k + NA, n, n + NA, k + NA); } }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); cg.setAttribute('gully', new THREE.BufferAttribute(gully, 1)); cg.setIndex(idx); cg.computeVertexNormals();
  const cone = new THREE.Mesh(cg, hazy(Landscape.volcano(C.x, C.z, HOT))); cone.position.set(C.x, 0, C.z); cone.receiveShadow = true; scene.add(cone); V.cone = cone;
  const hill = new THREE.DataTexture(G_, NA, rows, THREE.RedFormat, THREE.FloatType); hill.needsUpdate = true; Landscape.here.hill.value = hill; Landscape.here.fire.value.set(C.x, C.z, SHORE, 0);   // the grass grows on its foot
  // the flat ground sinks under it, and goes on around it
  const bed = (x, z) => { const r = far(x, z); return r < SHORE ? Math.max(-4, 0.2 - (SHORE - r) * 0.5) : groundH(x, z); }, gp = jungleGround.geometry.attributes.position; for (let i = 0; i < gp.count; i++) if (far(gp.getX(i), gp.getZ(i)) < SHORE + 21) gp.setY(i, bed(gp.getX(i), gp.getZ(i))); gp.needsUpdate = true; jungleGround.geometry.computeVertexNormals();
  const gx = C.x - SHORE - 260, gz0 = bb.z0 - EDGE - 60, gz1 = bb.z1 + EDGE; groundPatch(gx, bb.x0 - EDGE + 1, gz0, gz1, (bb.x0 - EDGE - gx) / 5 | 0, (gz1 - gz0) / 5 | 0, (x, z) => bed(x, z) - (x > bb.x0 - EDGE - 6 ? 0.15 : 0));
  const cyl = (x, y, z, r0, r1, h, m) => {                             // a piece of rock: round, but broken at the sides. The top keeps its edge
    const parts = clamp(Math.round(h / 1.6), 2, 14), g = new THREE.CylinderGeometry(r0, r1, h, 26, parts), q = g.attributes.position; for (let i = 0; i < q.count; i++){ const px = q.getX(i), py = q.getY(i), pz = q.getZ(i), d = Math.hypot(px, pz); if (d < 0.1) continue; const a = Math.atan2(pz, px), down = Math.min(1, (h / 2 - py) / 0.7), k = 1 - down * (0.05 + 0.13 * Landscape.noise(2, (a / TAU) * 2 + x * 0.37, (y + py) / 23 + z * 0.11) + 0.05 * Math.sin(a * 5 + py * 1.3 + x)); q.setX(i, px * k); q.setZ(i, pz * k); } g.computeVertexNormals();
    const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; near.add(o); return o; };
  for (const p of paths) p.D.forEach((d, i) => {
    const under = groundH(d.x, d.z) - 4; cyl(d.x, d.y - 0.7, d.z, d.r, d.r * 0.86, 1.4, i > 4 ? burnt : rock); if (i < 6 && d.move !== 'wall') trunks.push({ x:d.x, z:d.z, gy:under + 1, top:d.y - 1, lip:d.y + 1, rb:d.r * 0.7, rt:d.r * 0.47 });   // you can run up the pillar
    cyl(d.x, (d.y + under) / 2 - 1, d.z, d.r * 0.5, d.r * 0.75, d.y - under, black);
    const pl = { t:'c', x:d.x, z:d.z, r:d.r, y:d.y, tree:-1, vol:{ k:p.k, i } }; plats.push(pl); d.plat = pl;
    if (d.move === 'wall'){ const h = d.y + 5 - under; cyl(d.x, under + h / 2, d.z, SPIRE_R, SPIRE_R, h, rock); trunks.push({ x:d.x, z:d.z, gy:under, top:d.y + 5, rb:SPIRE_R, rt:SPIRE_R }); }
    const n = p.D[i + 1]; if (!n) return; const at = s => ({ x:C.x - p.ux * (RIM + p.len - s), z:C.z - p.uz * (RIM + p.len - s) }), e = d.s + d.r, f = n.s - n.r, pad = at(e - 1.7), land = at(f + 2);
    if (n.move === 'vine'){ const m = at((e + f) / 2); addVine(m.x, d.y + 15, m.z, 18, 7, true); cyl(m.x, d.y + 16, m.z, 2.4, 1.2, 2, rock); }
    else if (n.move === 'leaf') near.add(addLeafPad(pad.x, d.y, pad.z, land.x, n.y, land.z, 4).g);
    else if (n.move === 'rings'){ const m = at((e + f) / 2), ry = d.y + 16; near.add(addDashRing(m.x, ry, m.z, land.x, n.y, land.z, 4).m, addLeafPad(pad.x, d.y, pad.z, m.x, ry - 1, m.z, 2).g); }
  });
  // the wormhole over the crater, and the leaf that throws you into it
  const last = paths[4], ar = last.D[6], wy = ar.y + 9; const hole = V.hole = new THREE.Group(); hole.position.set(C.x, wy, C.z);
  const swirl = new THREE.Mesh(Effects.disc, Effects.vortex()); swirl.scale.setScalar(8); swirl.renderOrder = 3; hole.add(swirl);
  hole.lookAt(C.x - last.ux * 50, wy, C.z - last.uz * 50); hole.visible = false; scene.add(hole);
  V.pad = addLeafPad(ar.x + last.ux * (ARENA - 1.7), ar.y, ar.z + last.uz * (ARENA - 1.7), C.x, wy - 1, C.z, 3); V.pad.cd = 1e9; V.pad.g.visible = false;
  // Luna, held on a rock in the crater (below the wormhole)
  const luna = V.luna = figure({ top:0x1f9d55, pants:0xc8202a }); luna.g.position.set(C.x, ar.y, C.z); cyl(C.x, (ar.y + FLOOR - 3) / 2, C.z, 2.6, 4.4, ar.y - FLOOR + 3, black); scene.add(luna.g);
  const cage = V.cage = new THREE.Group(); for (let i = 0; i < 10; i++){ const b = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3, 6), black); b.position.set(Math.cos(i / 10 * TAU) * 1.5, 1.5, Math.sin(i / 10 * TAU) * 1.5); cage.add(b); } cage.position.copy(luna.g.position); scene.add(cage);
  V.built = paths; V.luna.g.visible = cage.visible = false; near.visible = false;
}
// somebody else, built on the same joints as you (Luna, the Mastermind, Darius)
const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k).getHex();
const figure = o => People.make({ top:o.top || 0x222222, trim:shade(o.top || 0x222222, .72), pants:o.pants, hair:o.dark || o.bald ? 'none' : 'long', cloak:!!o.dark, dark:o.dark, scale:o.scale });
const suit = hex => YOU.wear(hex, shade(hex, .72));

// ---------------------------------------------------------------- where you are
const path = () => V.built[V.k], arena = () => path().D[6];
function stand(i, back){ const p = path(), d = p.D[i], off = i === 6 ? -(ARENA - 3) : back || (d.move === 'wall' ? -(SPIRE_R + 1.6) : 0);
  P.pos.set(d.x + p.ux * off, d.y, d.z + p.uz * off); P.vel.set(0, 0, 0); Object.assign(P, { state:'ground', plat:d.plat, airJumps:AJ(), dashes:AD(), dashT:0, wallAvail:true, vine:null, wall:null, flipT:0, jumpBuf:0, rail:null, home:null, lockT:0, panelT:0, jet:false });
  P.face = Math.atan2(p.ux, p.uz); hero.quaternion.setFromAxisAngle(UPV, P.face); cam.yaw = Math.atan2(-p.ux, -p.uz); cam.pitch = 0.2; cam.tgt.copy(P.pos).y += 1.15; hero.position.copy(P.pos); resetCloth(); }
function burn(){ V.burns++; sfx('fire'); shake(0.35);
  if (V.phase === 'fight'){ CLASH.hurt(null, true); if (V.phase === 'fight' && V.hearts > 0) stand(6); return; } toast('LAVA', '', '#ff8a3a'); stand(V.phase === 'won' ? 6 : V.cp); }
function climb(k){ V.k = k; V.cp = 0; V.phase = 'climb'; V.t = 0; V.hearts = HEARTS; if (V.foe) V.foe.m.g.visible = false; CLASH.stop(); suit(SUITS[k]); stand(0); }
function enter(k, first, again){
  const from = k == null ? (V.done >= 5 ? 0 : V.done) : k; if (again) leave(); if (V.on) return;
  FUN.start(false); FUN.on = false; HUNT.on = false; huntClearAll();                     // clears the jungle run: events, animals
  startGame(); if (!V.foe) V.foe = { m:figure({ dark:0x17121c, scale:1.25 }), pos:new V3(), hp:1, state:'calm', t:0, n:0 }, scene.add(V.foe.m.g);
  V.on = true; V.guide = false; V.fog = scene.fog.density; scene.fog.density = 0.0036; HAZE.value = 0; V.near.visible = true; document.body.classList.add('volcano'); $('vGo').style.display = 'none'; V.hole.visible = false; V.cage.visible = V.luna.g.visible = true; V.pad.cd = 1e9; V.pad.g.visible = false;
  climb(from);
  const go = ['Climb the volcano', from ? (from + 1) + ' of 5' : '', '#ffd84a'], no1 = first ? [['NO. 1 HUNTER', 'you reached the volcano', '#ffd84a']] : [];
  if (from === 0) say(...no1, ['The Mastermind killed Solana.', '', '#ff6b4a'], ['He took Luna.', '', '#ff6b4a'], ['All five of them are angry.', '', '#ffd84a', 3], go); else say(...no1, go);
}
function leave(){ V.guide = false; if (!V.on) return; V.on = false; HAZE.value = 1; V.luna.g.visible = V.cage.visible = V.hole.visible = V.pad.g.visible = false; V.pad.cd = 1e9; if (V.foe) V.foe.m.g.visible = false; document.body.classList.remove('volcano'); scene.fog.density = V.fog; queue = []; $('vCard').style.opacity = 0; $('vBar').style.display = 'none'; $('vEnd').classList.remove('show'); CLASH.stop(); FUN.wear(FUN.worn || 0) || suit(0xf28a1d); }

// ---------------------------------------------------------------- vs THE MASTERMIND
// how it plays is in clash.js. Here: it begins, you get back up, he is beaten
function fight(){ V.phase = 'fight'; V.hearts = HEARTS; CLASH.start(); }
V.again = () => { fight(); stand(6); say(['Get back up', '', '#ffd84a', 1.6]); };
function beaten(){
  V.t = 0; const last = V.k === 4; V.phase = last ? 'fall' : 'next'; sfx('win'); if (V.k + 1 > V.done){ V.done = V.k + 1; write('jg_volcano', V.done); }
  if (last) say(['The Mastermind is beaten.', '', '#ffd84a'], ['Luna is free.', '', '#8dff5a'], ['The wormhole is open.', 'jump in', '#9be7ff', 4]); else say(['You beat him.', 'but the Mastermind got away', '#ffd84a', 2.2], ['Climb the volcano', (V.k + 2) + ' of 5', '#ffd84a']);
}
function home(){
  mode = 'done'; V.phase = 'home'; hadLock = false; if (document.exitPointerLock) document.exitPointerLock(); $('touch').style.display = 'none'; $('elems').style.display = 'none'; sfx('win'); queue = []; $('vCard').style.opacity = 0;
  $('vEnd').firstChild.innerHTML = '<div class="yr">2020</div><div style="font-size:22px;margin-top:10px">They made it home.</div><div class="btns" style="margin-top:18px"><button id="vAgain">Climb again</button><button class="alt" id="vQuit">Title</button></div>';
  $('vEnd').classList.add('show'); $('vAgain').onclick = () => { leave(); enter(0); }; $('vQuit').onclick = () => toTitle();
}
function volStep(dt){
  V.t += dt; const v = P.state === 'ground' && P.plat && P.plat.vol;
  if (V.phase === 'climb' && v && v.k === V.k && v.i > V.cp){ V.cp = v.i; if (v.i === 6){ fight(); say(['THE MASTERMIND', 'gold flash: parry   red flash: get away', '#ff6b4a', 3]); } else sfx('ring'); }
  else if (V.phase === 'fight') CLASH.step(dt);
  else if (V.phase === 'next'){ V.foe.m.g.position.y += 26 * dt; if (V.t > 2.2) climb(V.k + 1); }
  else if (V.phase === 'fall'){ const g = V.foe.m.g; g.position.x += path().ux * 16 * dt; g.position.z += path().uz * 16 * dt; g.position.y += (9 - V.t * 22) * dt; g.rotation.x += dt * 5; if (V.t > 1.8){ V.phase = 'won'; g.visible = false; g.rotation.x = 0; V.cage.visible = false; V.hole.visible = true; V.pad.cd = 0; V.pad.g.visible = true; sfx('orb'); } }
  else if (V.phase === 'won'){ V.hole.rotateZ(dt * 1.5); _a.copy(P.pos); _a.y += 1; if (_a.distanceTo(V.hole.position) < 4.5) return home(); }
  if (mode !== 'play' || P.state === 'swing' || P.plat && P.state === 'ground'){ if (v) V.off = false; return; }
  if (P.state !== 'ground' && P.pos.y > groundH(P.pos.x, P.pos.z) + 0.15) return; const r = far(P.pos.x, P.pos.z);
  if (V.phase !== 'climb' || r < HOT) return burn(); if (r > SHORE + 60) return stand(V.cp);        // the lava, or off the arena, or gone back to the jungle
  if (!V.off){ V.off = true; V.falls++; toast('ON THE MOUNTAIN', 'run up a pillar to get back on the rocks' + ($('touch').style.display === 'block' ? '' : ' (R: last rock)'), '#ffd84a'); }
}

// ---------------------------------------------------------------- reaching it: run there from the jungle. That is what makes you No. 1
function arrive(){
  const r = far(P.pos.x, P.pos.z); if (r > SHORE + 3) return;
  const first = !V.reached; if (first){ V.reached = true; write('jg_no1', 1); sysMsg('NO. 1 HUNTER', 'You are the <b>No. 1 hunter</b>', 'You reached the volcano'); sfx('win'); shake(0.4); }
  if (!FUN.rush) return enter(null, first);
  if (first) toast('NO. 1 HUNTER', 'you reached the volcano', '#ffd84a');           // the timed run goes on: only the lava at the top throws you off
  if (r < HOT && P.state === 'ground' && !P.plat){ sfx('fire'); shake(0.35); const x = (P.pos.x - C.x) / (r || 1), z = (P.pos.z - C.z) / (r || 1); P.state = 'air'; P.vel.set(x * 24, 15, z * 24); P.lockT = 0.5; P.jet = false; }
}
/** the button and V: before you have been there the arrow shows the way, afterwards you are taken back to your place on it */
function go(){ if (V.on) return; if (V.reached) return enter(); if (mode === 'play' && HUNT.on && !FUN.rush && V.guide){ V.guide = false; return; } if (!(mode === 'play' && HUNT.on && !FUN.rush)) window.startHunt(false); V.guide = true; toast('THE VOLCANO', 'follow the arrow', '#ffd84a'); }

// ---------------------------------------------------------------- hooks into the game
const stepBase = step; step = function(dt){ stepBase(dt); if (mode !== 'play') return; if (V.on) volStep(dt); else if (HUNT.on) arrive(); };
const respawnBase = respawn; respawn = function(i){ if (V.on && V.built) return stand(V.phase === 'climb' ? V.cp : 6); respawnBase(i); };
const arrowBase = objectiveTarget; objectiveTarget = () => { if (!V.on && V.guide){ const r = far(P.pos.x, P.pos.z) || 1; return _c.set(C.x + (P.pos.x - C.x) / r * SHORE, 0, C.z + (P.pos.z - C.z) / r * SHORE); } if (!V.on) return arrowBase(); if (V.phase === 'climb'){ const d = path().D[Math.min(6, V.cp + 1)]; return _c.set(d.x, d.y, d.z); } return V.phase === 'fight' ? V.foe.pos : V.hole.position; };
const homeBase = homeTarget; homeTarget = function(){
  if (V.on && V.phase === 'fight' && P.state === 'air' && mode === 'play'){ const p = V.foe.m.g.position, d = P.pos.distanceTo(p), f = camDir(), fl = Math.hypot(p.x - P.pos.x, p.z - P.pos.z) || 1; if (d > 1.5 && d < 30 && ((p.x - P.pos.x) * f.x + (p.z - P.pos.z) * f.z) / fl > 0.3) return { kind:'animal', obj:{ p }, y:1 }; }
  return homeBase();
};
const ambBase = updAmbient; updAmbient = function(dt){ ambBase(dt); if (!V.on) V.near.visible = far(camera.position.x, camera.position.z) < SHORE + 230; };
const titleBase = toTitle; toTitle = function(){ leave(); titleBase(); drawTitle(); };
const hudBase = updHud; updHud = function(){
  hudBase(); { const b = $('vGo'), t = V.guide ? 'Arrow: the volcano (V)' : 'Go to the volcano (V)'; b.style.display = mode === 'play' && HUNT.on && !FUN.rush && !V.on ? 'block' : 'none'; if (b.textContent !== t) b.textContent = t; }
  if (HUNT.on && !V.on) $('huntScore').textContent += '   HUNTER No. ' + V.place();
  const end = $('fEnd'); if (mode === 'done' && end.classList.contains('show') && !$('vLine')){ end.querySelector('.btns').insertAdjacentHTML('beforebegin', '<div id="vLine" style="margin-top:12px;font-size:18px;color:#ffd84a">HUNTER No. ' + V.place() + '</div>'); { end.querySelector('.btns').insertAdjacentHTML('beforeend', '<button class="alt" id="fVol">THE VOLCANO</button>'); $('fVol').onclick = () => { end.classList.remove('show'); go(); }; } }
  const on = V.on && mode === 'play'; $('vBar').style.display = on ? 'block' : 'none'; if (!on) return; $('sub').textContent = (V.k + 1) + ' of 5';
  const html = V.phase === 'climb' ? '↑ ' + V.cp + ' of 6' : V.phase === 'won' ? 'Jump into the wormhole' : ''; if (html !== V.html) $('vBar').innerHTML = V.html = html;
};
const cardLoop = now => { const dt = Math.min(0.1, (now - (cardLoop.t || now)) / 1000); cardLoop.t = now; if (V.on && !paused) cards(dt); requestAnimationFrame(cardLoop); }; requestAnimationFrame(cardLoop);
const huntBase = window.startHunt; window.startHunt = function(rush){ leave(); const l = $('vLine'); if (l) l.remove(); huntBase(rush); };
$('bVol').onclick = go; $('vGo').onclick = e => { e.stopPropagation(); go(); };
addEventListener('keydown', e => { if (e.code === 'KeyV' && !e.repeat && mode === 'play' && HUNT.on && !FUN.rush) go(); });
Object.assign(V, { enter, leave, stand, path, figure, go, C, SHORE, HOT, arena, beaten, ARENA, HEARTS }); build(); drawTitle();

// ---------------------------------------------------------------- tests: #volcanotest = the whole ending with normal controls; #volcanoshot-<what> = a still
const face = (x, z) => { cam.yaw = Math.atan2(-(x - P.pos.x), -(z - P.pos.z)); };
function climber(secs, slop){                                    // plays with the keys a player has: W, SPACE, hold E. slop 0..1 = late and off target
  let t0 = V.t, press = 0;
  for (let i = 0; i < secs * 120 && V.phase === 'climb'; i++){
    const p = path(), a = p.D[V.cp], b = p.D[V.cp + 1], s = (P.pos.x - C.x) * p.ux + (P.pos.z - C.z) * p.uz + RIM + p.len, side = (P.pos.x - C.x) * -p.uz + (P.pos.z - C.z) * p.ux, at = (q, o) => face(C.x + p.ux * (q - RIM - p.len) - p.uz * o, C.z + p.uz * (q - RIM - p.len) + p.ux * o); press -= STEP;
    const go = () => { if (press <= 0){ press = 0.25 + slop * Math.random() * 0.15; P.jumpBuf = 0.1; } };
    if (P.state === 'ground'){ if (a.move === 'wall' && s < a.s + 1.5 && V.cp > 0 && Math.abs(side) < 3.4 && s > a.s - 5) at(s + 0.3, 4.2); else if (b.move === 'leaf' || b.move === 'rings') at(Math.max(s + 0.2, a.s + a.r - 1.7), slop * Math.sin(i * 0.01) * 0.7); else at(b.s, slop * Math.sin(i * 0.01) * 0.7); }
    else if (P.state !== 'wall') at(b.s, 0);
    keys.KeyW = P.lockT <= 0; touchGrab = false; if (P.state === 'ground' && !P.plat && V.off){ stand(V.cp); V.off = false; }   // fell on the mountain: R
    if (P.state === 'ground' && (b.move === 'jump' || b.move === 'vine' || b.move === 'wall') && s > a.s + a.r - 1 - slop * Math.random() * 1.5) go();
    if (b.move === 'jump' && P.state === 'air' && P.vel.y < 0 && P.pos.y < b.y + 0.8 && s < b.s - b.r && P.airJumps > 0) go();
    if (b.move === 'vine'){ const mid = (a.s + a.r + b.s - b.r) / 2; if (P.state === 'air' && s < mid) touchGrab = s > a.s + a.r + 2; else if (P.state === 'swing'){ touchGrab = true; if (s > mid + 6 + slop * Math.random() * 3 && P.vel.y > 2) go(); } else if (P.state === 'air' && s > mid && P.vel.y < 0 && s < b.s - b.r && P.airJumps > 0) go(); }
    if (i % 4 === 0){ updCamera(1 / 30); P.homeTgt = null; }
    step(STEP);
  }
  keys.KeyW = touchGrab = false; return V.t - t0;
}
if (/volcanotest/.test(HASH)) setTimeout(() => {
  const out = []; let info = ''; const wait = n => { for (let i = 0; i < n * 120 && mode === 'play'; i++) step(STEP); };
  try {
    V.hunts = V.done = 0; V.reached = false; drawTitle(); if (V.place() !== 100 || $('bVol').disabled) out.push('starts at No. ' + V.place()); if (groundH(C.x, C.z) < 20 || groundH(0, 0) !== flatGround(0, 0)) out.push('the volcano does not stand beside the jungle');
    window.startHunt(false);
    const grab = () => { const a = HUNT.animals[0] || addAnimal(SPECIES[0], P.pos.x, P.pos.z); P.pos.set(a.x, groundH(a.x, a.z), a.z); P.vel.set(0, 0, 0); P.state = 'ground'; step(STEP); };
    for (let i = 0; i < 400 && V.place() > 51; i++) grab(); if (V.hunts !== 49) out.push('49 catches counted as ' + V.hunts); updHud(); if (!/No\. 51/.test($('huntScore').textContent)) out.push('the place is not on the screen: ' + $('huntScore').textContent);
    for (let i = 0; i < 800 && V.hunts < 104; i++) grab(); updHud(); if (V.place() !== 2 || V.on) out.push('catching alone makes you No. ' + V.place()); if ($('vGo').style.display !== 'block') out.push('no button to the volcano');
    // run there with the keys a player has: the arrow shows the way
    toTitle(); $('bVol').onclick(); if (!V.guide || V.on || mode !== 'play') out.push('the title button does not start the walk'); { const t = objectiveTarget(); if (Math.abs(far(t.x, t.z) - SHORE) > 1) out.push('the arrow does not point at the volcano'); }
    { let s = 0, i = 0; for (; i < 120 * 120 && !V.on; i++){ const t = objectiveTarget(); if (t) face(t.x, t.z); keys.KeyW = true; if (P.state === 'wall' || i % 90 === 0) P.jumpBuf = 0.1; if (i % 4 === 0) updCamera(1 / 30); step(STEP); if (HUNT.animals.some(a => far(a.x, a.z) < SHORE - 60)) s++; } keys.KeyW = false; info += 'walked there in ' + (i / 120).toFixed(0) + ' s  '; if (!V.on || !V.reached || V.place() !== 1) out.push('running to the volcano does not make you No. 1: ' + V.place() + ' at ' + far(P.pos.x, P.pos.z).toFixed(0) + ' m'); if (s) out.push('animals stood in the lava for ' + s + ' steps'); } toTitle();
    // in the timed run: No. 1 as well, but the run goes on
    V.reached = false; window.startHunt(true); { const a = 0.35, x = C.x + Math.cos(a) * (SHORE + 2), z = C.z + Math.sin(a) * (SHORE + 2); P.pos.set(x, groundH(x, z), z); P.state = 'ground'; for (let i = 0; i < 120 * 3; i++){ P.vel.x = -15 * Math.cos(a); P.vel.z = -15 * Math.sin(a); step(STEP); } } const up = SHORE - far(P.pos.x, P.pos.z); P.pos.set(C.x + HOT - 4, groundH(C.x + HOT - 4, C.z), C.z); P.vel.set(0, 0, 0); P.state = 'ground'; for (let i = 0; i < 120 * 1.5; i++) step(STEP); if (V.on || !V.reached || mode !== 'play' || up < 20 || far(P.pos.x, P.pos.z) < HOT + 5) out.push('the timed run at the volcano: ' + [V.on, V.reached, mode, up.toFixed(1), far(P.pos.x, P.pos.z).toFixed(0)]); toTitle();
    for (const [name, slop] of [['clean', 0], ['clumsy', 1]]){
      const T = []; V.done = 0; V.burns = V.falls = 0; enter(0); if (HUNT.on || FUN.on || !V.on || Math.abs(P.pos.x - C.x) > 400) out.push('not on the volcano');
      for (let k = 0; k < 5; k++){ if (V.k !== k || V.phase !== 'climb') { out.push(name + ': path ' + k + ' is ' + V.k + '/' + V.phase); break; }
        const s = climber(100, slop); if (V.phase !== 'fight'){ out.push(name + ' path ' + (k + 1) + ' stuck at rock ' + V.cp + ' (' + (path().D[V.cp + 1] || {}).move + ') state ' + P.state); break; }
        const t = V.t; CLASH.bot(150, slop); if (V.phase === 'fight'){ out.push(name + ' path ' + (k + 1) + ' never beat him, hp ' + V.foe.hp); break; } T.push(s.toFixed(0)); updHud(); wait(2.4); }
      if (V.phase === 'won'){ const p = path(); for (let i = 0; i < 120 * 12 && mode === 'play'; i++){ face(C.x, C.z); keys.KeyW = P.lockT <= 0; if (i % 4 === 0) updCamera(1 / 30); step(STEP); } keys.KeyW = false; if (mode !== 'done' || !$('vEnd').classList.contains('show') || !/2020/.test($('vEnd').textContent)) out.push(name + ': no 2020, ' + mode + ' ' + V.phase); } else out.push(name + ': the wormhole never opened, ' + V.phase);
      info += name + ' climbs ' + T.join('/') + ' s, fell ' + V.falls + ', lava ' + V.burns + '  '; toTitle(); if (V.on || document.body.classList.contains('volcano') || Math.abs(groundH(0, 0)) > 5) out.push('did not go back to the jungle'); if (V.done !== 5) out.push('progress ' + V.done);
    }
    // R and lava bring you back
    enter(2);
    climb(1); V.cp = 3; const drop = r => { P.pos.set(C.x + r, groundH(C.x + r, C.z), C.z); P.vel.set(0, 0, 0); P.state = 'ground'; P.plat = null; step(STEP); return Math.hypot(P.pos.x - path().D[3].x, P.pos.z - path().D[3].z) < 5; }; if (drop(150)) out.push('the brown rock burns'); if (!drop(HOT - 6)) out.push('lava does not bring you back to the last rock'); drop(150); respawn(0); if (Math.hypot(P.pos.x - path().D[3].x, P.pos.z - path().D[3].z) > 5) out.push('R does not bring you back');
    for (const k of [0, 2]){ climb(k); const d = path().D[k ? 1 : 2]; V.cp = 0; let i = 0; P.pos.set(d.x - path().ux * 9, 0, d.z - path().uz * 9); P.pos.y = groundH(P.pos.x, P.pos.z); P.vel.set(0, 0, 0); P.state = 'ground'; P.plat = null; for (; i < 360 && !(P.plat && P.plat.vol); i++){ face(d.x, d.z); keys.KeyW = true; if (i === 30) P.jumpBuf = 0.1; if (i % 4 === 0) updCamera(1 / 30); step(STEP); } keys.KeyW = false; if (!(P.plat && P.plat.vol)) out.push('cannot run up the pillar of path ' + (k + 1) + ': ' + P.state + ' ' + P.pos.y.toFixed(1) + ' of ' + d.y); } toTitle();
    window.startHunt(false); wait(3); if (HUNT.animals.length < 4) out.push('no hunting after the volcano'); toTitle();
  } catch (e) { out.push('threw ' + e.stack.slice(0, 400)); }
  document.title = (out.length ? 'VOLCANO TEST FAIL ' + out.join('; ') : 'VOLCANO TEST PASS') + ' | ' + info;
}, 50);
if (/volcanoshot/.test(HASH)) setTimeout(() => {                 // #volcanoshot-climb-2, -fight-0, -won
  const w = HASH.split('-'); if (w[1] === 'far'){ window.startHunt(false); huntClear(); HUNT.spawnT = 1e9; const [x, y, z] = [[0, 24, 0], [140, 60, 420], [C.x + SHORE + 40, 0, C.z + 10], [bb.x0 + 60, 0, C.z]][+w[2] || 0]; P.pos.set(x, y || groundH(x, z), z); P.vel.set(0, 0, 0); cam.yaw = Math.atan2(-(C.x - x), -(C.z - z)); cam.pitch = 0.1; cam.tgt.copy(P.pos); updAmbient(1 / 60); paused = true; for (let i = 0; i < 40; i++) updCamera(1 / 60); $('pause').classList.remove('show'); return; } enter(+w[2] || 0); if (w[1] === 'fight'){ V.cp = 5; stand(6); step(STEP); for (let i = 0; i < 260; i++) step(STEP); stand(6); } else if (w[1] === 'won'){ V.leave(); enter(4); V.cp = 5; stand(6); step(STEP); CLASH.stop(); beaten(); for (let i = 0; i < 300; i++) step(STEP); stand(6); } else if (w[1] === 'rock'){ stand(+w[3] || 2); }
  paused = true; for (let i = 0; i < 40; i++) updCamera(1 / 60); $('pause').classList.remove('show'); queue = [];
}, 50);
})();

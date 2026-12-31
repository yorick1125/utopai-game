// JUNGLE GAMES - SINGLE PLAYER: Darius and his backstory (the designer 2026-12-29: "Add ... Darius to JG, 3D").
// In free roam he stands behind the first tree. Walk up to him and he tells you who he is, one line at a time. Walk away and he stops.
// Who he is (UtopAi notes): the red neurosurgeon, Muay Thai, the strongest of the five. Hope, children's joy, family, laughter, dreams
// even in the face of death. He reminds the others why society exists. Loaded after volcano.js (it lends him its figure() and its cards).
'use strict';
(function(){
const LINES = [
  ['I am Darius.', 'I operate on brains.'],
  ['People meet me on the worst day of their life.', ''],
  ['I have held a brain in these hands.', 'everything a person loves fits inside'],
  ['The children still laugh.', 'even the very sick ones'],
  ['I asked one of them how.', '"I have dreams for when I\'m better."'],
  ['So I train. Muay Thai, every morning.', 'hands that heal should also be able to protect'],
  ['The others argue about how to run a society.', 'Chase wants freedom. Nikolai wants order'],
  ['I remind them what it is for.', 'family, laughter, and a kid with a dream'],
];
const D = window.DARIUS = { on:false, line:-1, t:0, near:false, heard:false, m:null, pos:new V3(), LINES };
const t = T[0], ang = t.out + Math.PI;
D.pos.set(t.x + Math.cos(ang) * (t.r + 1.9), t.Y, t.z + Math.sin(ang) * (t.r + 1.9));
D.m = VOLCANO.figure({ top:0xc93030, pants:0x26262e, scale:1.15, bald:true }); D.m.g.position.copy(D.pos); D.m.g.visible = false; scene.add(D.m.g);
const card = $('vCard');
function show(i){ D.line = i; D.t = 3.4; const [big, small] = LINES[i]; card.innerHTML = big + (small ? '<small>' + small + '</small>' : ''); card.style.color = '#ffd9d0'; card.style.opacity = 1; }
function stop(){ if (D.line >= 0) card.style.opacity = 0; D.line = -1; }
const st = step; step = function(dt){
  st(dt); const live = HUNT.on && !FUN.rush && !VOLCANO.on && mode === 'play'; D.m.g.visible = live; if (!live) return stop();
  const dx = P.pos.x - D.pos.x, dz = P.pos.z - D.pos.z, d = Math.hypot(dx, dz) + Math.abs(P.pos.y - D.pos.y);
  if (d < 14){ let y = Math.atan2(dx, dz) - D.m.g.rotation.y; y = Math.atan2(Math.sin(y), Math.cos(y)); D.m.g.rotation.y += y * Math.min(1, dt * 5); }
  if (d < 2.6 && D.line < 0 && !D.near){ D.near = true; show(0); sfx('grab'); }
  if (d > 9){ D.near = false; stop(); }
  if (D.line >= 0){ D.t -= dt; if (D.t <= 0){ if (D.line + 1 < LINES.length) show(D.line + 1); else { D.heard = true; stop(); } } }
};
const tt = toTitle; toTitle = function(){ D.m.g.visible = false; D.near = false; stop(); tt(); };
// test: #dariustest
if (/dariustest/.test(HASH)) setTimeout(() => {
  const out = [], run = n => { for (let i = 0; i < n * 120; i++) step(STEP); }, at = (x, z) => { P.pos.set(x, t.Y, z); P.vel.set(0, 0, 0); P.state = 'ground'; }, seen = [];
  try {
    window.startHunt(false); huntClear(); run(0.1); if (!D.m.g.visible) out.push('he is not there'); if (D.line >= 0) out.push('he talks before you come');
    const beside = () => at(D.pos.x - Math.sin(ang) * 1.2, D.pos.z + Math.cos(ang) * 1.2); beside(); for (let i = 0; i < 120 * 40; i++){ step(STEP); if (D.line >= 0 && seen[seen.length - 1] !== D.line) seen.push(D.line); } if (seen.join() !== LINES.map((l, i) => i).join() || !D.heard) out.push('lines heard: ' + seen);
    if (D.line >= 0) out.push('he starts over while you stand there'); at(D.pos.x + 40, D.pos.z); run(0.1); beside(); run(0.2); if (D.line !== 0) out.push('he does not talk again when you come back'); at(D.pos.x + 40, D.pos.z); run(0.1); if (D.line !== -1 || card.style.opacity !== '0') out.push('he keeps talking when you leave');
    window.startHunt(true); run(0.1); if (D.m.g.visible) out.push('he is in the timed run'); toTitle(); VOLCANO.hunts = 99; VOLCANO.enter(0); run(0.1); if (D.m.g.visible) out.push('he is on the volcano twice'); toTitle();
  } catch (e) { out.push('threw ' + e.stack.slice(0, 300)); }
  document.title = out.length ? 'DARIUS TEST FAIL ' + out.join('; ') : 'DARIUS TEST PASS';
}, 60);
if (/dariusshot/.test(HASH)) setTimeout(() => { window.startHunt(false); huntClear(); HUNT.spawnT = 99; P.pos.set(D.pos.x + Math.cos(ang + 1.1) * 2.1, t.Y, D.pos.z + Math.sin(ang + 1.1) * 2.1); P.vel.set(0, 0, 0); for (let i = 0; i < 260; i++) step(STEP); cam.yaw = Math.atan2(-(D.pos.x - P.pos.x), -(D.pos.z - P.pos.z)) + 0.5; paused = true; for (let i = 0; i < 40; i++) updCamera(1 / 60); $('pause').classList.remove('show'); }, 60);
})();

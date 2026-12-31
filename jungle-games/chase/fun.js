// JUNGLE GAMES - SINGLE PLAYER: the fun layer (the designer 2026-12-15: "make it as fun as possible").
// RUSH = a 2:30 score run. In the air, SPACE pounces on the animal in your sights: catch it, bounce, pounce on the next one.
// Every catch and every trick (vine, rail, tree run, launcher) keeps the COMBO alive. Catches fill the GIANT meter (X).
// A golden animal is always out there. Every half minute something silly happens.
// No animal follows you or runs at you, and none can be ridden (the designer 2026-12-30).
// Free roam has all of it except the clock, the missions and the results. Loaded last; uses the globals of the main script + hunt.js.
'use strict';
(function(){
const RUSH_SECS = 150, COMBO_MAX = 20, GIANT_SECS = 9, GIANT = 4.2, SAVE = !HASH && !navigator.webdriver;
const ICON = { cow:'🐄', sheep:'🐑', goat:'🐐', camel:'🐪', llama:'🦙', chicken:'🐔', rabbit:'🐇', pig:'🐖', horse:'🐎', donkey:'🐴', mule:'🐴', fox:'🦊', wolf:'🐺', cat:'🐈', ocelot:'🐆', panda:'🐼', polarbear:'🐻', armadillo:'🦔', turtle:'🐢', frog:'🐸', axolotl:'🦎', parrot:'🦜', bee:'🐝' };
const WORDS = [[5, 'WILD'], [10, 'FERAL'], [15, 'UNSTOPPABLE'], [20, 'KING OF THE JUNGLE'], [30, 'LEGEND'], [50, 'ARE YOU OK?']];
const RANKS = [[0, 'E', 'Lunch'], [10000, 'D', 'Tourist'], [30000, 'C', 'Scout'], [150000, 'B', 'Tracker'], [350000, 'A', 'Apex'], [700000, 'S', 'King of the Jungle']];
const FLIP = ['was not ready', 'saw nothing', 'wants a rematch', 'blames the vine', 'is telling everyone', 'had plans today'];
const read = (k, d) => { try { const v = JSON.parse(store.get(k)); return v == null ? d : v; } catch (e) { return d; } };
const write = (k, v) => { if (SAVE) store.set(k, JSON.stringify(v)); };
const album = read('jg_album', {});

const F = window.FUN = {
  rush:false, on:false, t:0, left:0, score:0, combo:0, comboT:0, best:0, catches:0, meter:0, giantT:0, size:1, slow:0, stop:0, smashed:0, air:0, golds:0,
  event:null, eventT:0, nextEvent:22, goldT:12, missions:[], fall:[], flying:[], felled:[], drowned:[], was:'ground', swingT:0, railT:0, beep:0, newOnes:0, hinted:0,
};
F.natural = a => a.sp.s < 0.7 ? 2 : 1.4;   // a bit larger than life, so you can read them at full speed
F.reach = () => F.size > 1.2 ? 1 + (F.size - 1) * 0.85 : 1;
F.timeScale = dt => { if (F.stop > 0){ F.stop -= dt; return 0.04; } if (F.slow > 0){ F.slow -= dt; return 0.3; } return 1; };

// ---------------------------------------------------------------- screen
const css = document.createElement('style');
css.textContent = `
.fun{position:fixed;z-index:6;pointer-events:none;text-shadow:0 3px 0 rgba(0,0,0,.55);color:#fff;display:none}
body.funon .fun{display:block} body.funon:not(.rush) .rushonly{display:none!important}
body.rush #sub,body.rush #chips,body.rush #huntbar{display:none!important} body.rush #arrowWrap{top:92px}
body.funon #kzLbl{display:none}
#fTop{top:8px;left:50%;transform:translateX(-50%);text-align:center;line-height:1}
#fTime{font-size:22px;letter-spacing:2px;color:#d9ffc2} #fTime.hot{color:#ff6b4a;font-size:34px}
#fScore{font-size:44px;margin-top:2px;font-variant-numeric:tabular-nums}
#fCombo{right:24px;top:34%;text-align:right;line-height:.95;transform-origin:100% 50%}
#fCombo b{display:block;font-size:84px;font-weight:normal} #fCombo span{font-size:19px;letter-spacing:2px}
#fCombo i{display:block;height:9px;margin-top:8px;background:rgba(0,0,0,.5);border-radius:5px;overflow:hidden;width:190px;margin-left:auto} #fCombo i u{display:block;height:100%;background:currentColor}
#fMis{left:16px;top:118px;font-size:14px;line-height:1.75} #fMis .done{color:#ffd84a;text-decoration:line-through;opacity:.75}
#fEvent{top:21%;left:50%;transform:translate(-50%,-50%);text-align:center;white-space:nowrap;font-size:clamp(34px,6.5vw,76px);line-height:1;opacity:0} #fEvent small{display:block;font-size:.3em;margin-top:8px;letter-spacing:1px}
#fEvent.go{animation:evIn 2.4s ease-out forwards} @keyframes evIn{0%{opacity:0;scale:2.4;rotate:-7deg}12%{opacity:1;scale:.94;rotate:2deg}20%{scale:1;rotate:0deg}78%{opacity:1}100%{opacity:0}}
#fGiant{left:50%;bottom:134px;transform:translateX(-50%);width:min(340px,70vw);text-align:center;font-size:13px;letter-spacing:2px;pointer-events:auto}
#fGiant i{display:block;height:12px;border-radius:7px;background:rgba(0,0,0,.5);overflow:hidden;margin-top:3px;border:1px solid rgba(255,90,120,.7)} #fGiant i u{display:block;height:100%;background:linear-gradient(90deg,#ff3d77,#ffb13d)}
#fGiant.full{font-size:22px;color:#ffd84a;animation:gp .45s infinite alternate} @keyframes gp{to{scale:1.08}}
.fpop{position:fixed;z-index:7;pointer-events:none;font-size:26px;white-space:nowrap;text-shadow:0 3px 0 rgba(0,0,0,.6);animation:fp 1s ease-out forwards;translate:-50% -50%} .fpop small{font-size:.62em;display:block;text-align:center}
@keyframes fp{0%{scale:.3;opacity:0}14%{scale:1.25;opacity:1}24%{scale:1}70%{opacity:1}100%{opacity:0;transform:translateY(-74px)}}
#fEdge{inset:0;opacity:0;transition:opacity .25s} #fEnd{z-index:20}
#fEnd .card{max-width:620px} #fEnd .rk{font-size:132px;line-height:.9;text-shadow:0 7px 0 rgba(0,0,0,.45);animation:rk .5s .35s both cubic-bezier(.2,1.8,.4,1)} @keyframes rk{from{scale:4;opacity:0}}
#fEnd .sc{font-size:52px;margin:8px 0 2px} #fEnd .row{display:flex;justify-content:center;gap:24px;flex-wrap:wrap;margin:16px 0;font-size:15px} #fEnd .row b{display:block;font-size:26px;font-weight:normal;color:#ffd84a}
#fAlbum{display:flex;flex-wrap:wrap;justify-content:center;gap:4px 8px;margin-top:14px;font-size:26px;line-height:1.2} #fAlbum span{filter:brightness(0) invert(.6) opacity(.5)} #fAlbum span.on{filter:none} #fAlbum span.au{filter:drop-shadow(0 0 5px #ffd84a) drop-shadow(0 0 2px #ffd84a)}
#fFit{display:flex;justify-content:center;gap:8px;margin-top:14px} #fFit button{width:36px;height:36px;min-width:0;padding:0;margin:0;border-radius:50%;border:2px solid rgba(255,255,255,.25);font-size:12px;color:#b9c9a8;box-shadow:none} #fFit button.on{border:3px solid #fff}
#title details{margin-top:14px;text-align:left} #title summary{cursor:pointer;text-align:center;color:#b9e38a;font-size:14px;padding:8px} #title .card{max-height:calc(100vh - 24px);overflow:auto}
@media(max-width:760px){#fCombo b{font-size:54px}#fCombo i{width:110px}#fCombo{top:24%;right:14px}#fMis{font-size:12px;top:96px;max-width:44vw}#fScore{font-size:32px}#fGiant{bottom:124px;width:46vw}.fpop{font-size:20px}}
@media(max-height:500px){#fCombo{left:16px;right:auto;top:200px;text-align:left;transform-origin:0 50%}#fCombo b{font-size:44px}#fCombo i{margin-left:0;width:110px}#fCombo span{font-size:13px}#fGiant{bottom:112px}#fScore{font-size:30px}}
@media(prefers-reduced-motion:reduce){.fpop,#fGiant.full{animation-duration:1s;animation-iteration-count:1}}`;
document.head.appendChild(css);
document.body.insertAdjacentHTML('beforeend', `<div class="fun" id="fEdge"></div>
<div class="fun" id="fTop"><div id="fTime" class="rushonly"></div><div id="fScore">0</div></div><div class="fun" id="fCombo"><b></b><span></span><i><u></u></i></div>
<div class="fun rushonly" id="fMis"></div><div class="fun" id="fEvent"></div><div class="fun" id="fGiant"><em style="font-style:normal"></em><i><u></u></i></div>
<div class="ov" id="fEnd"><div class="card"></div></div>`);
// hunt.js wires the timed run. Free roam stays available without a clock.
$('bFree').onclick = () => window.startHunt(false);
document.querySelector('#title .ctr').insertAdjacentHTML('afterbegin',
  '<b>SPACE, SPACE</b><span>Jump, then pounce. Bounce to reach another animal.</span><b>X</b><span>Turn giant when the pink meter fills.</span>');
// outfits: a new gi for every few kinds in the album. Earned by playing, never sold
const OUTFITS = [[0, 'Sunrise', 0xf28a1d, 0xd2700f], [4, 'Leaf', 0x3fae4a, 0x2a7f35], [8, 'River', 0x2f8fe0, 0x1f66ac], [12, 'Flamingo', 0xff6fae, 0xd14585], [16, 'Midnight', 0x3a3350, 0x241f36], [20, 'Cloud', 0xf2efe6, 0xc9c2b0], [23, 'Gold', 0xffc629, 0xc98a00]];
const kinds = () => SPECIES.filter(s => album[s.id]).length;
F.wear = i => { const o = OUTFITS[i]; if (!o || kinds() < o[0]) return false; YOU.wear(o[2], o[3]); F.worn = i; write('jg_outfit', i); return true; };
F.wear(read('jg_outfit', 0)) || F.wear(0);
function drawOutfits(){
  $('fFit').innerHTML = OUTFITS.map((o, i) => { const ok = kinds() >= o[0]; return `<button data-i="${i}" ${ok ? '' : 'disabled'} class="${F.worn === i ? 'on' : ''}" style="background:${ok ? '#' + o[2].toString(16).padStart(6, '0') : '#1a2417'}" aria-label="${o[1]} outfit${ok ? '' : ', locked: catch ' + o[0] + ' kinds'}" title="${o[1]}${ok ? '' : ': catch ' + o[0] + ' kinds'}">${ok ? '' : o[0]}</button>`; }).join('');
  $('fFit').querySelectorAll('button').forEach(b => b.onclick = () => { F.wear(+b.dataset.i); drawOutfits(); sfx('ring'); });
}
function drawTitle(){
  drawOutfits();
  const b = read('jg_rush_best', 0), n = SPECIES.filter(s => album[s.id]).length;
  $('fBest').textContent = (b ? 'Best run ' + b.toLocaleString() + '  ·  ' : '') + 'Caught ' + n + ' of ' + SPECIES.length + ' kinds';
  if (window.BIODECK) BIODECK.label();
}
const pv = new V3();
F.pop = (pos, text, color, size) => {
  pv.copy(pos); pv.y += 1.2; pv.project(camera); if (pv.z > 1 || document.querySelectorAll('.fpop').length > 14) return;
  const e = document.createElement('div'); e.className = 'fpop'; e.innerHTML = text; e.style.color = color || '#fff'; if (size) e.style.fontSize = size + 'px';
  e.style.left = clamp((pv.x + 1) / 2, 0.08, 0.92) * innerWidth + 'px'; e.style.top = clamp((1 - pv.y) / 2, 0.14, 0.8) * innerHeight + 'px';
  document.body.appendChild(e); setTimeout(() => e.remove(), 1000);
};
function shout(big, small, color){ const e = $('fEvent'); e.innerHTML = big + (small ? '<small>' + small + '</small>' : ''); e.style.color = color || '#ffd84a'; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }

// ---------------------------------------------------------------- sound: a voice for every animal, notes that climb with the combo
const now = () => AU.ctx.currentTime, PENTA = [0, 2, 4, 7, 9];
function voice(sp, big){
  if (!AU.ctx) return; const t = now(), k = big > 1.5 ? 0.5 : 1, id = sp.id;
  if (id === 'cow') tone(t, 0.75, 190 * k, 120 * k, 0.2, 'sawtooth');
  else if (id === 'sheep' || id === 'goat' || id === 'llama' || id === 'camel') for (let i = 0; i < 6; i++) tone(t + i * 0.07, 0.08, (id === 'camel' ? 190 : 430) * k * (1 + (i % 2) * 0.12), 380 * k * (id === 'camel' ? 0.45 : 1), 0.13, 'sawtooth');
  else if (id === 'chicken' || id === 'parrot') for (let i = 0; i < 4; i++) tone(t + i * 0.085, 0.07, (i === 3 ? 1150 : 780) * k, (i === 3 ? 640 : 560) * k, 0.12, 'square');
  else if (id === 'horse' || id === 'donkey' || id === 'mule') for (let i = 0; i < 8; i++) tone(t + i * 0.055, 0.07, (1000 - i * 75) * k, (820 - i * 65) * k, 0.1, 'sawtooth');
  else if (id === 'pig' || id === 'panda' || id === 'polarbear') for (let i = 0; i < 3; i++) nz(t + i * 0.13, 0.11, 420 * k, 180 * k, 5, 0.5);
  else if (id === 'frog') for (let i = 0; i < 2; i++){ tone(t + i * 0.17, 0.06, 190 * k, 260 * k, 0.2, 'square'); tone(t + i * 0.17 + 0.06, 0.07, 280 * k, 170 * k, 0.2, 'square'); }
  else if (id === 'bee') tone(t, 0.5, 230 * k, 170 * k, 0.14, 'sawtooth');
  else if (id === 'wolf') tone(t, 0.7, 330 * k, 640 * k, 0.15, 'triangle');
  else if (id === 'cat' || id === 'ocelot' || id === 'fox'){ tone(t, 0.14, 560 * k, 940 * k, 0.11, 'sawtooth'); tone(t + 0.13, 0.28, 930 * k, 430 * k, 0.11, 'sawtooth'); }
  else tone(t, 0.16, 1300 * k, 2200 * k, 0.1, 'triangle');
}
function ding(n){ if (!AU.ctx) return; const i = Math.min(n, 19), f = 392 * Math.pow(2, (PENTA[i % 5] + 12 * (i / 5 | 0)) / 12), t = now(); tone(t, 0.22, f, f, 0.15, 'triangle'); tone(t + 0.05, 0.3, f * 1.5, f * 1.5, 0.09, 'triangle'); nz(t, 0.09, 900, 250, 0.8, 0.4); }
function boom(){ if (!AU.ctx) return; const t = now(); tone(t, 0.34, 95, 34, 0.5); nz(t, 0.28, 380, 70, 0.7, 0.55, 'lowpass'); }
function fanfare(){ if (!AU.ctx) return; [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => { const f = 440 * Math.pow(2, s / 12); tone(now() + i * 0.075, 0.28, f, f, 0.12, 'square'); }); }

// ---------------------------------------------------------------- confetti: one instanced mesh, 260 pieces
const CN = 260, conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.22, 0.34), new THREE.MeshBasicMaterial({ side:THREE.DoubleSide }), CN), cf = [], cd = new THREE.Object3D(), cc = new THREE.Color();
for (let i = 0; i < CN; i++){ conf.setColorAt(i, cc.setHex([0xffd84a, 0xff4d7a, 0x4fd8ff, 0x8dff5a, 0xb16cff, 0xffffff][i % 6])); cf.push({ l:0, v:new V3(), p:new V3(), s:1 }); cd.position.y = -999; cd.updateMatrix(); conf.setMatrixAt(i, cd.matrix); }
conf.frustumCulled = false; scene.add(conf); let cHead = 0;
function burst(p, n, k){ for (let i = 0; i < n; i++){ const c = cf[cHead]; cHead = (cHead + 1) % CN; const a = Math.random() * TAU, s = (3 + Math.random() * 8) * (k || 1); c.p.copy(p); c.v.set(Math.cos(a) * s, (5 + Math.random() * 9) * (k || 1), Math.sin(a) * s); c.l = 1.5; c.s = 0.7 + (k || 1) * 0.4; } }
function confetti(dt){ for (let i = 0; i < CN; i++){ const c = cf[i]; if (c.l <= 0) continue; c.l -= dt; c.v.y -= 15 * dt; c.v.multiplyScalar(1 - 1.4 * dt); c.p.addScaledVector(c.v, dt);
  if (c.l <= 0) cd.position.set(0, -999, 0); else cd.position.copy(c.p); cd.rotation.set(c.l * 9 + i, c.l * 7, i); cd.scale.setScalar(c.s * Math.min(1, c.l * 3)); cd.updateMatrix(); conf.setMatrixAt(i, cd.matrix); } conf.instanceMatrix.needsUpdate = true; }

// ---------------------------------------------------------------- score + combo
const comboSecs = () => Math.max(2.6, 7 - F.combo * 0.18), mult = () => clamp(F.combo, 1, COMBO_MAX);   // the longer the chain, the less time you get; the multiplier stops at x20
const CC = n => n >= 20 ? '#ff5ad0' : n >= 15 ? '#ff5a3d' : n >= 10 ? '#ff9a2a' : n >= 5 ? '#ffd84a' : '#b9ff8a';
function addCombo(){ F.combo++; F.comboT = comboSecs(); F.best = Math.max(F.best, F.combo); const w = WORDS.find(x => x[0] === F.combo); if (w){ shout(w[1], F.combo + ' in a row', CC(F.combo)); fanfare(); } const e = $('fCombo'); if (e.animate) e.animate([{ scale:1.35 }, { scale:1 }], { duration:220, easing:'ease-out' }); }
function trick(name, pts){ if (!F.on) return; if (F.combo > 0) F.comboT = comboSecs(); F.score += pts * mult(); if (F.combo > 0) F.pop(P.pos, name, '#9be7ff', 18); }
function mission(id, n){ for (const m of F.missions) if (!m.done && m.id === id){ m.n = n == null ? m.n + 1 : Math.max(m.n, n); if (m.n >= m.goal){ m.done = true; F.score += 5000; shout('MISSION DONE', m.text + '  +5,000', '#8dff5a'); fanfare(); } } }
function pickMissions(){
  const sp = SPECIES[Math.random() * SPECIES.length | 0];
  const all = [['air', 8, 'Pounce on 8 animals'], ['combo', 12, 'Reach a x12 combo'], ['gold', 1, 'Catch the golden one'], ['smash', 12, 'Flatten 12 trees as a giant'], ['swing', 3, 'Catch 3 right off a vine or rail'],
    ['fruit', 12, 'Grab 12 fruit'], ['dive', 3, 'Dive-bomb 3 animals'], ['sp:' + sp.id, 2, 'Catch 2: ' + ICON[sp.id] + ' ' + sp.name.toLowerCase()]];
  F.missions = all.sort(() => Math.random() - 0.5).slice(0, 3).map(([id, goal, text]) => ({ id, goal, text, n:0, done:false })); F.wanted = (F.missions.find(m => m.id.startsWith('sp:')) || { id:'' }).id.slice(3);
}

// ---------------------------------------------------------------- catching
F.startle = a => { if (Math.random() < 0.3) F.pop(a.m.g.position, a.gold ? '✨!' : '!', '#ffe27a', 34); };
F.caught = a => {
  const st = P.state, pos = a.m.g.position.clone(); pos.y += 0.6; const home = st === 'home' || F.pounced > 0, big = a.big > F.natural(a) * 1.5;
  let pts = a.sp.fly ? 250 : a.sp.k === 'small' || a.sp.k === 'frog' ? 200 : 120, tag = '';
  const bonus = (n, t) => { pts += n; tag = tag || t; };
  if (F.size > 1.5) bonus(100, 'STOMPED');
  else {
    if (F.swingT > 0){ bonus(250, 'OFF THE VINE'); mission('swing'); } else if (F.railT > 0){ bonus(250, 'OFF THE RAIL'); mission('swing'); }
    if (P.jet) bonus(200, 'ON FIRE'); if (home){ bonus(100, 'POUNCE'); mission('air'); F.air++; }
    if (P.vel.y < -17 && st === 'air' || F.dive > 0){ bonus(200, 'DIVE BOMB'); mission('dive'); }
    if (a.trapT > 0) bonus(80, 'SPLASH'); if (st === 'ground' && hspd() > 28) bonus(60, 'TACKLE');
  }
  if (big) bonus(300, 'BIG ONE'); if (a.gold){ pts += 3000; tag = 'GOLDEN'; mission('gold'); F.golds++; }
  addCombo(); F.catches++; mission('combo', F.combo); mission('sp:' + a.sp.id);
  pts *= mult(); F.score += pts; F.meter = F.giantT > 0 ? F.meter : Math.min(100, F.meter + 9); SAGE.v = Math.min(SAGE.max, SAGE.v + 18);
  const fresh = !album[a.sp.id]; if (fresh || a.gold && album[a.sp.id] < 2){ album[a.sp.id] = a.gold ? 2 : 1; write('jg_album', album); if (fresh) F.newOnes++; }
  F.pop(pos, '+1 🍖<small>' + a.sp.name.toUpperCase() + '</small>' + (tag ? '<small>' + tag + '</small>' : '') + (fresh ? '<small style="color:#8dff5a">NEW!</small>' : Math.random() < 0.12 ? '<small style="color:#fff">' + FLIP[Math.random() * FLIP.length | 0] + '</small>' : ''), a.gold ? '#ffd84a' : CC(F.combo), a.gold ? 44 : 26 + Math.min(14, F.combo));
  voice(a.sp, a.big); ding(F.combo - 1); burst(pos, a.gold ? 90 : 14, a.gold ? 1.7 : 1); fxRing(pos, a.gold ? 0xffd84a : 0x9be7ff, a.gold ? 4 : 1.8, true); shake(a.gold ? 0.6 : 0.22); F.stop = 0.045;
  if (a.gold){ F.slow = 0.7; F.meter = 100; F.goldT = 16; shout('GOLDEN ' + a.sp.name.toUpperCase(), F.rush ? '+10 seconds' : 'giant mode ready', '#ffd84a'); if (F.rush) F.left += 10; fanfare(); if (a.beam) scene.remove(a.beam); }
  // captured: it is pulled in to you
  if (F.flying.length < 12){ scene.add(a.m.g); F.flying.push({ g:a.m.g, from:a.m.g.position.clone(), t:0, s:a.m.g.scale.x }); }
  // bounce: you are thrown up off it, with your air jump back, ready to pounce again
  if (st === 'home' || st === 'air'){ const f = hspd() > 4 ? _b.set(P.vel.x, 0, P.vel.z).normalize() : _b.copy(camFwdH()), sp = clamp(hspd() * 0.55, 13, 24); P.state = 'air'; P.home = null; P.vel.set(f.x * sp, 14.5, f.z * sp); P.flipT = 0.5; P.airJumps = AJ(); P.dashes = AD(); P.wallAvail = true; P.lockT = 0; }
};
F.fruit = f => { F.score += 50 * mult(); if (F.combo > 0) F.comboT = comboSecs(); F.meter = F.giantT > 0 ? F.meter : Math.min(100, F.meter + 3); SAGE.v = Math.min(SAGE.max, SAGE.v + 6); mission('fruit'); sfx('ring'); F.pop(f.g.position, '+1 🍎<small>' + f.p.name.toUpperCase() + '</small>', '#a6f26a', 20); };

// pounce: animals are homing targets too, and they win over leaves and rings
const baseHome = homeTarget;
homeTarget = function(){
  if (P.state !== 'air' || mode !== 'play' || !HUNT.on) return baseHome();
  const f = camDir(); let best = null, bs = 1e9;
  for (const a of HUNT.animals){ const p = a.m.g.position; _b.set(p.x - P.pos.x, p.y + 0.4 - P.pos.y, p.z - P.pos.z); const d = _b.length(); if (d < 1.5 || d > 36) continue;
    const fl = Math.hypot(_b.x, _b.z) || 1, dot = (_b.x * f.x + _b.z * f.z) / (fl * (Math.hypot(f.x, f.z) || 1)); if (dot < 0.5) continue;   // judged left/right only: you look ahead, they are below
    const sc = d * (1.8 - dot) * (a.gold ? 0.6 : 1); if (sc < bs){ bs = sc; best = { kind:'animal', obj:{ p, a }, y:0.2 }; } }
  return best || baseHome();
};

// ---------------------------------------------------------------- GIANT
function goGiant(){ if (!F.on || F.meter < 100 || F.giantT > 0) return; F.giantT = GIANT_SECS; shout('GIANT', 'step on everything', '#ff5a8a'); boom(); fanfare(); shake(0.7); F.slow = 0.35; burst(P.pos, 60, 1.6); }
const treeOf = new Map(); { const fl = trunks.filter(t => t.filler); fl.forEach((t, i) => { if (forest[i]) treeOf.set(t, forest[i]); }); }
const fTrunk = new THREE.CylinderGeometry(0.75, 1.1, 1, 8), fCan = new THREE.IcosahedronGeometry(1, 1), fMat = [0x4f8f2c, 0x3f7a24].map(c => new THREE.MeshLambertMaterial({ color:c, flatShading:true }));
function fellNear(r, dirx, dirz){
  for (const [t, f] of treeOf){ if (f.dead || Math.abs(t.x - P.pos.x) > r || Math.abs(t.z - P.pos.z) > r || P.pos.y > t.top) continue;
    f.dead = true; F.felled.push([t, f, t.top]); const top = t.top; t.top = -999; forestMesh.at = null;
    for (const v of vines) if (v.pooled && Math.abs(v.a.x - t.x) < 3 && Math.abs(v.a.z - t.z) < 3){ F.drowned.push([v, v.a.y]); v.a.y -= 900; if (v.g) v.g.position.y -= 900; }
    F.score += 100 * mult(); F.smashed++; mission('smash'); if (F.combo > 0) F.comboT = comboSecs(); boom(); shake(0.3); F.pop(_a.set(t.x, P.pos.y + 3, t.z), 'TIMBER', '#ffb13d', 22);
    if (F.fall.length > 10) continue;
    const g = new THREE.Group(), h = top - t.gy, m = new THREE.Mesh(fTrunk, barkMat); m.scale.set(t.rb, h, t.rb); m.position.y = h / 2; g.add(m);
    for (let k = 0; k < 3; k++){ const c = new THREE.Mesh(fCan, fMat[k % 2]); c.scale.set(4, 3, 4); c.position.set(k - 1, h + k - 1, 1 - k); g.add(c); }
    g.position.set(t.x, t.gy, t.z); scene.add(g); const l = Math.hypot(dirx, dirz) || 1; F.fall.push({ g, ax:new V3(dirz / l, 0, -dirx / l), t:0, h, dx:dirx / l, dz:dirz / l });
  }
}
function regrow(){ for (const [t, f, top] of F.felled){ t.top = top; f.dead = false; } for (const [v, y] of F.drowned){ v.a.y = y; if (v.g) v.g.position.y = y; } F.felled.length = F.drowned.length = 0; forestMesh.at = null; for (const x of F.fall) scene.remove(x.g); F.fall.length = 0; }
const deepBase = animHero; let grown = 1;
animHero = function(dt){
  deepBase(dt); if (F.size !== grown){ grown = F.size; hero.scale.setScalar(grown); }
};
const camBase = updCamera;
updCamera = function(dt){ camBase(dt); const k = F.size - 1; if (k < 0.02) return; _a.subVectors(camera.position, cam.tgt).multiplyScalar(1 + k * 0.72); camera.position.copy(cam.tgt).add(_a); camera.position.y += k * 1.5; _b.copy(cam.tgt); _b.y += k * 1.15; camera.lookAt(_b); };

// ---------------------------------------------------------------- the golden one, and the surprises
const beamGeo = new THREE.CylinderGeometry(0.5, 0.5, 60, 16, 1, true), beamMat = Effects.beam(0xffd84a, .22, .8); beamGeo.translate(0, 30, 0);
const goldMat = new THREE.MeshPhongMaterial({ color:0xffc629, emissive:0x8a5200, shininess:90, specular:0xffffff, skinning:true }); F.goldMat = goldMat;
function spawnGold(){
  const sp = SPECIES[Math.random() * SPECIES.length | 0], c = huntSpot(40, 60), a = addAnimal(sp, c.x, c.z); a.gold = true; a.m.g.traverse(o => { if (o.isMesh) o.material = goldMat; }); a.wantBig = F.natural(a) * 1.3; a.beam = new THREE.Mesh(beamGeo, beamMat); scene.add(a.beam); F.gold = a;
  if (AU.ctx) [1568, 2093, 2637].forEach((f, i) => tone(now() + i * 0.07, 0.4, f, f, 0.07, 'sine'));
}
const EVENTS = {
  fruit:{ secs:11, name:'FRUIT RAIN', sub:'open your arms', color:'#a6f26a', tick(dt){ F.rainT = (F.rainT || 0) - dt; if (F.rainT > 0 || HUNT.food.length > 90) return; F.rainT = 0.13; const p = PRODUCE[Math.random() * PRODUCE.length | 0], g = makeProduce(p), a = Math.random() * TAU, d = 3 + Math.random() * 24, x = P.pos.x + P.vel.x * 0.9 + Math.sin(a) * d, z = P.pos.z + P.vel.z * 0.9 + Math.cos(a) * d; g.position.set(x, 30, z); scene.add(g); HUNT.food.push({ p, g, x, z, ph:0, fall:26, fling:true }); } },
  moon:{ secs:13, name:'MOON JUMP', sub:'gravity is having a day off', color:'#b9a6ff', start(){ G = 11; }, stop(){ G = 32; } },
  big:{ secs:13, name:'EVERYTHING IS HUGE', sub:'who fed them?', color:'#ff5a8a', start(){ HUNT.animals.forEach(a => a.wantBig = a.sp.s < 0.7 ? 5 : 2.8); }, tick(){ HUNT.animals.forEach(a => { if (!a.wantBig) a.wantBig = a.sp.s < 0.7 ? 5 : 2.8; }); }, stop(){ HUNT.animals.forEach(a => a.wantBig = F.natural(a) * (a.gold ? 1.3 : 1)); } },
  dance:{ secs:11, name:'DANCE BREAK', sub:'they can\'t run and dance', color:'#4fd8ff', start(){ F.beat = 0; BEATS.level(1.7); },   // the song itself, turned up; rings land on its beats
    tick(dt){ HUNT.animals.forEach(a => { a.dance = true; }); F.beat += dt; const n = BEATS.beat(F.beat); if (n !== F.lastBeat){ F.lastBeat = n; fxRing(_a.copy(P.pos), [0xff4d7a, 0x4fd8ff, 0xffd84a, 0x8dff5a][n % 4], n % 2 ? 7 : 4, true); if (n % 2 && shakeA < 0.1) shake(0.1); } },
    stop(){ HUNT.animals.forEach(a => a.dance = false); BEATS.level(1); } },
};
let bag = [];
function startEvent(id){ if (!id){ if (!bag.length) bag = Object.keys(EVENTS).sort(() => Math.random() - 0.5); id = bag.pop(); } stopEvent(); F.event = id; const e = EVENTS[id]; F.eventT = e.secs; if (e.start) e.start(); shout(e.name, e.sub, e.color); sfx('boost'); }
function stopEvent(){ if (F.event && EVENTS[F.event].stop) EVENTS[F.event].stop(); F.event = null; }

// ---------------------------------------------------------------- every step
const stepBase = step;
step = function(dt){
  if (!F.on || mode !== 'play') return stepBase(dt);
  const pre = P.state; F.pounced = pre === 'home' ? 0.12 : Math.max(0, (F.pounced || 0) - dt); F.dive = P.state === 'air' && P.vel.y < -17 ? 0.1 : Math.max(0, (F.dive || 0) - dt);
  if (F.size > 2) fellNear(F.size * 0.85, P.vel.x || 0.1, P.vel.z);
  stepBase(dt);
  F.t += dt; F.swingT -= dt; F.railT -= dt; if (P.state === 'swing') F.swingT = 1.1; if (P.state === 'grind') F.railT = 1.1;
  if (P.state !== F.was){ const s = P.state; if (s === 'swing') trick('SWING', 40); else if (s === 'grind') trick('GRIND', 40); else if (s === 'wall') trick('TREE RUN', 40); F.was = s; }
  if (F.combo > 0){ F.comboT -= dt; if (F.comboT <= 0){ if (F.combo >= 5) F.pop(P.pos, 'combo over', '#c9c9c9', 20); F.combo = 0; } }
  // giant
  const want = F.giantT > 0 ? GIANT : 1; F.size += (want - F.size) * Math.min(1, dt * 7); if (Math.abs(F.size - want) < 0.01) F.size = want;
  if (F.giantT > 0){ F.giantT -= dt; F.meter = Math.max(0, F.giantT / GIANT_SECS * 100); F.foot = (F.foot || 0) - dt * hspd(); if (P.state === 'ground' && F.foot < 0){ F.foot = 11; boom(); shake(0.28); fxRing(P.pos, 0xffd2a0, 3, true); fxPuff(P.pos, 4); } if (F.giantT <= 0) F.meter = 0; }
  // golden animal
  if (!F.gold || HUNT.animals.indexOf(F.gold) < 0){ if (F.gold){ if (F.gold.beam) scene.remove(F.gold.beam); F.gold = null; } F.goldT -= dt; if (F.goldT <= 0){ spawnGold(); F.goldT = 14; } }
  else { const g = F.gold; g.beam.position.copy(g.m.g.position); if (Math.random() < dt * 9) FX2.emit(g.x, g.m.g.position.y + 1, g.z, R(-2, 2), R(2, 5), R(-2, 2), 0.7, 1); }
  // surprises
  if (F.event){ F.eventT -= dt; const e = EVENTS[F.event]; if (e.tick) e.tick(dt); if (F.eventT <= 0){ stopEvent(); F.nextEvent = F.rush ? 14 : 30; } } else { F.nextEvent -= dt; if (F.nextEvent <= 0 && !(F.rush && F.left < 8)) startEvent(); }
  // the clock
  if (F.rush){ const s = Math.ceil(F.left); F.left -= dt; if (F.left < 10 && Math.ceil(F.left) !== s && AU.ctx) tone(now(), 0.12, F.left < 4 ? 1320 : 880, F.left < 4 ? 1320 : 880, 0.16, 'square'); if (F.left <= 0) finish(); }
};
// tumbling animals and falling trees are only for show: once per frame
const ambBase = updAmbient;
updAmbient = function(dt){
  ambBase(dt); confetti(dt); if (mode !== 'play' || !F.on || paused) return;
  for (let i = F.flying.length - 1; i >= 0; i--){ const x = F.flying[i]; x.t += dt; const k = Math.min(1, x.t / 0.38), e = k * k; x.g.position.set(x.from.x + (P.pos.x - x.from.x) * e, x.from.y + (P.pos.y + 1.1 - x.from.y) * e + Math.sin(k * Math.PI) * 1.1, x.from.z + (P.pos.z - x.from.z) * e); x.g.rotation.y += dt * 9; x.g.scale.setScalar(x.s * Math.max(0.02, 1 - e)); if (k >= 1){ scene.remove(x.g); F.flying.splice(i, 1); } }
  for (let i = F.fall.length - 1; i >= 0; i--){ const x = F.fall[i]; x.t += dt; const a = Math.min(1.5, x.t * x.t * 1.9); x.g.quaternion.setFromAxisAngle(x.ax, a); if (a >= 1.5 && !x.hit){ x.hit = true; boom(); shake(0.25); _a.set(x.g.position.x + x.dx * x.h * 0.8, groundH(x.g.position.x, x.g.position.z) + 1, x.g.position.z + x.dz * x.h * 0.8); fxPuff(_a, 8, 0x7fbf4a); } if (x.t > 1.7){ x.g.position.y -= dt * 6; if (x.t > 2.5){ scene.remove(x.g); F.fall.splice(i, 1); } } }
};
const hudBase = updHud; let misText = '';
updHud = function(){
  hudBase(); const on = F.on && mode === 'play'; document.body.classList.toggle('funon', on); document.body.classList.toggle('rush', on && F.rush); if (!on) return;
  { const t = '🍖 ' + HUNT.meat + '\u2003🍎 ' + HUNT.fruit; if ($('fScore').textContent !== t) $('fScore').textContent = t; }   // the designer 2026-12-30: top middle = two numbers, meat and fruit; the points only show at the end of a run
  if (F.rush){ const s = Math.max(0, Math.ceil(F.left)), e = $('fTime'); e.textContent = s >= 60 ? (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0') : s; e.classList.toggle('hot', s <= 10); const t = F.missions.map(m => `<div class="${m.done ? 'done' : ''}">${m.done ? '★' : '☆'} ${m.text}${m.goal > 1 && !m.done ? ' · ' + Math.min(m.n, m.goal) + '/' + m.goal : ''}</div>`).join(''); if (t !== misText) $('fMis').innerHTML = misText = t; }
  const c = $('fCombo'); c.style.visibility = F.combo > 1 ? 'visible' : 'hidden'; if (F.combo > 1){ c.children[0].style.transform = 'scale(' + (1 + BEATS.pulse() * 0.12) + ')'; c.children[0].style.transformOrigin = '100% 60%'; c.style.color = CC(F.combo); c.children[0].textContent = 'x' + F.combo; c.children[1].textContent = 'COMBO'; c.querySelector('u').style.width = clamp(F.comboT / comboSecs(), 0, 1) * 100 + '%'; }
  const g = $('fGiant'), full = F.meter >= 100 && F.giantT <= 0; g.classList.toggle('full', full); g.firstChild.textContent = full ? (TOUCH ? 'TAP HERE: GIANT' : 'PRESS X: GIANT') : F.giantT > 0 ? 'SMASH!' : 'GIANT'; g.querySelector('u').style.width = F.meter + '%';
  const ed = $('fEdge'); ed.style.opacity = F.giantT > 0 ? 0.8 : F.event ? 0.45 : 0; ed.style.boxShadow = 'inset 0 0 130px ' + (F.giantT > 0 ? '#ff3d77' : F.event ? EVENTS[F.event].color : '#000');
  if (F.t < 14 && F.catches < 2 && P.state === 'ground'){ promptEl.textContent = TOUCH ? 'Tap JUMP, then JUMP again to pounce' : 'SPACE to jump, SPACE again to pounce on an animal'; promptEl.style.opacity = 1; }
};

// ---------------------------------------------------------------- start, finish
function clearRun(){ stopEvent(); regrow(); for (const x of F.flying) scene.remove(x.g); if (F.gold && F.gold.beam) scene.remove(F.gold.beam); F.gold = null; F.flying.length = 0; F.size = 1; F.giantT = 0; F.slow = F.stop = 0; }
F.start = rush => { clearRun(); Object.assign(F, { rush, on:true, t:0, left:RUSH_SECS, score:0, combo:0, comboT:0, best:0, catches:0, meter:0, nextEvent:rush ? 18 : 30, goldT:10, smashed:0, air:0, golds:0, newOnes:0, was:'ground', missions:[] }); $('fEnd').classList.remove('show'); if (rush) pickMissions();
  for (let i = 0; i < 3; i++) spawnHerd(); shout(rush ? 'GO!' : 'FREE ROAM', rush ? 'catch everything that moves' : 'no clock. build a house', '#ffd84a'); fanfare(); };
const titleBase = toTitle; toTitle = function(){ clearRun(); F.on = false; $('fEnd').classList.remove('show'); titleBase(); drawTitle(); };
function finish(){
  stopEvent();
  const had = kinds() - F.newOnes, won = OUTFITS.filter(o => o[0] > had && o[0] <= kinds()).pop(), nextO = OUTFITS.find(o => o[0] > kinds()); if (won) F.wear(OUTFITS.indexOf(won));
  const s = Math.round(F.score), old = read('jg_rush_best', 0), rec = s > old, i = RANKS.reduce((n, r, k) => s >= r[0] ? k : n, 0), r = RANKS[i], nx = RANKS[i + 1]; if (rec) write('jg_rush_best', s);
  mode = 'done'; F.lastRank = r[1]; hadLock = false; if (document.exitPointerLock) document.exitPointerLock(); $('touch').style.display = 'none'; $('elems').style.display = 'none';
  const col = ['#b9c1cc', '#6fd26b', '#4fd8ff', '#c08bff', '#ff9f1a', '#ffd84a'][i];
  $('fEnd').firstChild.innerHTML = `<div class="rk" style="color:${col}">${r[1]}</div><div style="font-size:20px;margin-top:10px">${r[2]}</div><div class="sc">${s.toLocaleString()}</div>
    <div style="color:${rec ? '#8dff5a' : '#cfe8c4'}">${rec ? 'NEW BEST' + (old ? ', up ' + (s - old).toLocaleString() : '') : 'Best ' + old.toLocaleString() + ' · ' + (old - s).toLocaleString() + ' short'}</div>
    <div class="row"><div><b>${F.catches}</b>caught</div><div><b>x${F.best}</b>best combo</div><div><b>${F.missions.filter(m => m.done).length}/3</b>missions</div><div><b>${F.smashed}</b>trees</div>${F.newOnes ? `<div><b>${F.newOnes}</b>new kinds</div>` : ''}</div>
    ${nx ? `<div style="opacity:.8;font-size:14px">${(nx[0] - s).toLocaleString()} more for rank ${nx[1]}</div>` : ''}${won ? `<div style="color:#8dff5a;font-size:18px;margin-top:8px">NEW OUTFIT: ${won[1].toUpperCase()}. You're wearing it</div>` : nextO ? `<div style="opacity:.8;font-size:14px;margin-top:4px">${nextO[0] - kinds()} more ${nextO[0] - kinds() > 1 ? 'kinds' : 'kind'} for the ${nextO[1]} outfit</div>` : ''}<div class="btns" style="margin-top:18px"><button id="fAgain" style="font-size:22px;padding:15px 34px">AGAIN${TOUCH ? '' : ' (SPACE)'}</button><button class="alt" id="fQuit">TITLE</button></div>`;
  $('fEnd').classList.add('show'); F.endAt = performance.now(); $('fAgain').onclick = () => window.startHunt(true); $('fQuit').onclick = () => toTitle(); sfx('win'); if (rec || i > 2) setTimeout(fanfare, 450); if (!DEBUG_MUTE) UA.event('finish');
}
addEventListener('keydown', e => { if (e.repeat) return; if (e.code === 'KeyX') goGiant(); if (e.code === 'Space' && $('fEnd').classList.contains('show') && performance.now() - F.endAt > 900) window.startHunt(true); });
$('fGiant').addEventListener('touchstart', e => { e.preventDefault(); goGiant(); }, { passive:false }); $('fGiant').addEventListener('mousedown', goGiant);
drawTitle();

// ---------------------------------------------------------------- tests: #funtest = a simple bot plays a whole run; #funshot-<what> = a still for screenshots
function bot(secs, each){
  for (let i = 0; i < secs * 120 && mode === 'play'; i++){
    if (i % 4 === 0){ let b = null, bd = 1e9; for (const a of HUNT.animals){ const d = Math.hypot(a.x - P.pos.x, a.z - P.pos.z) * (a.gold ? 0.5 : 1); if (d < bd){ bd = d; b = a; } } if (b) cam.yaw = Math.atan2(-(b.x - P.pos.x), -(b.z - P.pos.z)); updCamera(1 / 30); P.homeTgt = homeTarget(); }
    keys.KeyW = true; keys.ShiftLeft = true; if (F.meter >= 100) goGiant();
    if (P.state === 'ground' && i % 50 === 0 || P.state === 'air' && P.homeTgt && i % 26 === 0) P.jumpBuf = 0.1;
    if (i % 2 === 0) updAmbient(1 / 60); step(STEP); if (each) each(i);
  }
  keys.KeyW = keys.ShiftLeft = false;
}
// #humantest: clumsy players - slow turning, late presses, missed chances - to set the rank scores
function human(skill){
  let aim = cam.yaw, think = 0, press = 0.6, goal = null;
  for (let i = 0; mode === 'play' && i < 40000; i++){
    think -= STEP; press -= STEP;
    if (think <= 0){ think = 0.9 - skill * 0.6 + Math.random() * 0.5; goal = null; let bd = 1e9; for (const a of HUNT.animals){ const d = Math.hypot(a.x - P.pos.x, a.z - P.pos.z); if (d < bd && Math.random() < 0.6 + skill * 0.35){ bd = d; goal = a; } } }
    if (goal) aim = Math.atan2(-(goal.x - P.pos.x), -(goal.z - P.pos.z)); let d = aim - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); cam.yaw += clamp(d, -1, 1) * (1.5 + skill * 3.5) * STEP + Math.sin(i * 0.011) * (1 - skill) * 0.004;
    if (i % 4 === 0){ updCamera(1 / 30); P.homeTgt = homeTarget(); }
    keys.KeyW = true; keys.ShiftLeft = Math.random() < 0.4 + skill * 0.6;
    if (press <= 0){ press = 0.75 - skill * 0.35 + Math.random() * 0.6; if (P.state === 'ground' ? Math.random() < 0.5 + skill * 0.4 : Math.random() < 0.35 + skill * 0.5) P.jumpBuf = 0.1; if (F.meter >= 100 && Math.random() < 0.3) goGiant(); }
    step(STEP);
  }
  keys.KeyW = keys.ShiftLeft = false; return [Math.round(F.score), F.catches, F.best, F.lastRank];
}
if (/humantest/.test(HASH)) setTimeout(() => { const o = []; for (const sk of [0, 0.35, 0.7, 1]){ const r = []; for (let k = 0; k < 5; k++){ window.startHunt(true); r.push(human(sk)); } r.sort((a, b) => a[0] - b[0]); o.push('skill ' + sk + ': ' + r.map(x => x.join('/')).join('  ')); } document.title = 'HUMAN DONE | ' + o.join(' | '); }, 50);
if (/funtest/.test(HASH)) setTimeout(() => {
  const out = [], seenE = new Set(); let info = '';
  try {
    window.startHunt(true); let maxSize = 0, worst = 0; const t0 = performance.now();
    bot(330, () => {  if (F.event) seenE.add(F.event); maxSize = Math.max(maxSize, F.size); if (!isFinite(P.pos.x + P.pos.y + P.vel.y)) throw new Error('position is NaN in state ' + P.state); worst = Math.max(worst, HUNT.animals.length); });
    info = `score ${Math.round(F.score)} rank ${F.lastRank} caught ${F.catches} combo ${F.best} pounces ${F.air} trees ${F.smashed} gold ${F.golds} events ${[...seenE]} missions ${F.missions.filter(m => m.done).length} most animals ${worst} time ${((performance.now() - t0) / 1000).toFixed(1)}s`;
    if (mode !== 'done') out.push('the run did not end'); if (F.catches < 15) out.push('too few catches'); if (maxSize < 3) out.push('never giant'); if (!F.smashed) out.push('no tree fell'); if (G !== 32) out.push('gravity not restored');
    for (const id in EVENTS){ window.startHunt(true); startEvent(id); bot(EVENTS[id].secs + 1); if (F.event === id) out.push(id + ' never ended'); } if (G !== 32) out.push('gravity stuck');
    window.startHunt(true); if (forest.some(f => f.dead)) out.push('trees not regrown'); toTitle();
    window.startHunt(false); if (F.rush || !buildActive()) out.push('free roam cannot build'); bot(5); toTitle();
  } catch (e) { out.push('threw ' + e.stack.slice(0, 300)); }
  document.title = (out.length ? 'FUN TEST FAIL ' + out.join('; ') : 'FUN TEST PASS') + ' | ' + info;
}, 50);
if (/funshot/.test(HASH)) setTimeout(() => {
  window.startHunt(true); const w = HASH.split('-')[1]; F.nextEvent = 99; bot(w === 'play' ? 9 : 5);
  if (w === 'giant'){ F.meter = 100; goGiant(); bot(1.6); } else if (w === 'end'){ bot(20); F.left = 0.01; bot(0.2); }
  else if (EVENTS[w]){ startEvent(w); bot(3); }
  paused = true; for (let i = 0; i < 12; i++) updCamera(1 / 60); $('pause').classList.remove('show');
}, 50);
})();

// JUNGLE GAMES - BATTLE ROYALE: the competitive shell (Notion queue 2026-11-30):
//  * "blue for victory, red for defeat" - a full-width band across the screen when a match ends (style of the genre,
//    our own look and words: VICTORY / DEFEAT).
//  * "the core should mainly be competitive" + "could become an e-sport": a local RANK (rating + tiers) and the
//    JUNGLE CUP format - 3 drops, points for placement + eliminations (the scoring pro BR leagues use), cup total.
//  * "variable reward loop, simplicity of CS:GO": after every match a free DROP - a random title earned by playing,
//    better odds the better you place. Never sold, never bought (no loot boxes: halal + Quebec-legal).
//  * "lose track of time": the next drop starts by itself after a short countdown (toggle, saved).
//  * "very clippable and streamable": K saves the last 15 s as a video you can post (stream.js; browsers without a video encoder record the next 15 s).
'use strict';
(() => {
const SAVE = !DEBUG_MUTE && !SIM && !DEMO;        // test runs never touch the player's rank / drops
const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
const store = (k, v) => { if (SAVE) try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

// ---------------------------------------------------------------- rank
const TIERS = [[0, 'Bronze', '#c98a4b'], [1100, 'Silver', '#cfd8e3'], [1250, 'Gold', '#ffd36b'], [1400, 'Platinum', '#5fe3d0'], [1550, 'Diamond', '#7cc4ff'], [1700, 'Jungle Legend', '#ff7ae0']];
const tierOf = r => { let t = TIERS[0]; for (const x of TIERS) if (r >= x[0]) t = x; return t; };
const PLACE_PTS = p => p === 1 ? 12 : p === 2 ? 9 : p === 3 ? 7 : p === 4 ? 5 : p === 5 ? 4 : p <= 10 ? 2 : p <= 15 ? 1 : 0;
const rankDelta = (place, kills) => Math.round((place === 1 ? 32 : place <= 3 ? 16 : place <= 10 ? 4 : -8 - Math.min(10, place - 10)) + Math.min(kills, 8) * 2);

// ---------------------------------------------------------------- drops (titles you can wear under your name)
const DROPS = [
  ['common', '#cfd8e3', ['Leaf Walker', 'Mud Runner', 'Twig Snapper', 'Rain Catcher', 'Berry Picker', 'Root Hopper']],
  ['rare', '#5fb8ff', ['Vine Dancer', 'Canopy Ghost', 'River Breaker', 'Storm Dodger', 'Ember Fox']],
  ['epic', '#c07cff', ['Thunder Runner', 'Tide Caller', 'Stone Heart', 'Sky Splitter']],
  ['legendary', '#ffb43a', ['King of the Canopy', 'Last Light', 'The Unbroken']],
];
function rollDrop(place){
  // better placement = better odds; every match drops something
  const w = place === 1 ? [30, 35, 25, 10] : place <= 3 ? [45, 33, 17, 5] : place <= 10 ? [60, 28, 10, 2] : [75, 20, 4, 1];
  let r = Math.random() * 100, i = 0; while (r > w[i]) { r -= w[i]; i++; }
  const [rar, col, list] = DROPS[i];
  return { rar, col, title: list[Math.floor(Math.random() * list.length)] };
}

const A = window.ARENA = {
  rating: load('jg_br_rating', 1000), titles: load('jg_br_titles', []), worn: load('jg_br_title', ''),
  cup: load('jg_br_cup', { n: 0, pts: 0, log: [] }), auto: load('jg_br_auto', true), countT: null, rec: null,
};

// ---------------------------------------------------------------- UI
const css = document.createElement('style');
css.textContent = `
#cod{position:fixed;left:0;right:0;top:50%;transform:translateY(-50%) scaleY(0);height:150px;z-index:60;pointer-events:none;display:flex;flex-direction:column;align-items:center;justify-content:center;transition:transform .25s cubic-bezier(.2,1.4,.4,1),opacity .4s}
#cod.show{transform:translateY(-50%) scaleY(1)}#cod.fade{opacity:0}
#cod.win{background:linear-gradient(90deg,transparent,rgba(20,90,220,.88) 18%,rgba(40,140,255,.92) 50%,rgba(20,90,220,.88) 82%,transparent)}
#cod.lose{background:linear-gradient(90deg,transparent,rgba(170,20,30,.88) 18%,rgba(225,40,50,.92) 50%,rgba(170,20,30,.88) 82%,transparent)}
#cod b{font:900 72px/1 system-ui,sans-serif;letter-spacing:14px;color:#fff;text-shadow:0 4px 0 rgba(0,0,0,.35)}#cod i{font:600 18px system-ui;color:#fff;opacity:.9;margin-top:8px;font-style:normal;letter-spacing:3px}
#cod.low{top:79%}#cod u{position:absolute;left:0;right:0;top:100%;margin-top:20px;text-align:center;text-decoration:none;font:800 17px system-ui,sans-serif;letter-spacing:5px;color:#fff;text-shadow:0 2px 8px #000;animation:codKey 1.4s ease-in-out infinite}@keyframes codKey{50%{opacity:.35}}
body.winner #pzBtn,body.winner #watchBar,body.winner #crownTag{display:none!important}
#cod:before,#cod:after{content:'';position:absolute;left:0;right:0;height:3px;background:rgba(255,255,255,.7)}#cod:before{top:0}#cod:after{bottom:0}
.arena{margin-top:10px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap;font:600 14px system-ui}
.arena .chip{padding:6px 12px;border-radius:999px;background:rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.2)}
.arena .drop{animation:dropIn .6s cubic-bezier(.2,1.6,.4,1)}@keyframes dropIn{from{transform:scale(.2) rotate(-8deg);opacity:0}}
#nextDrop{margin-top:10px;font:600 14px system-ui;opacity:.85}#nextDrop button{margin-left:8px}
#recDot{position:fixed;top:14px;right:14px;z-index:70;font:700 14px system-ui;color:#fff;background:rgba(200,0,0,.75);padding:6px 10px;border-radius:8px;display:none}`;
document.head.appendChild(css);
const band = document.createElement('div'); band.id = 'cod'; document.body.appendChild(band);
const rec = document.createElement('div'); rec.id = 'recDot'; document.body.appendChild(rec);
const panel = document.querySelector('#end .panel');
const info = document.createElement('div'); info.className = 'arena'; panel.appendChild(info);
const next = document.createElement('div'); next.id = 'nextDrop'; panel.appendChild(next);

function showBand(win, sub){
  band.className = (win ? 'win' : 'lose');
  band.innerHTML = '<b>' + (win ? 'VICTORY' : 'DEFEAT') + '</b><i>' + sub + '</i>';
  void band.offsetHeight; band.classList.add('show');
  if (!win) setTimeout(() => band.classList.add('fade'), /bandtest/.test(HASH) ? 60000 : 2300);
}
A.showBand = showBand;
// a win stays on the screen until you press a key (winner.js)
A.hold = () => { showBand(true, '#1 JUNGLE LEGEND'); band.classList.add('low'); };
A.ready = () => { if (!band.classList.contains('low') || band.querySelector('u')) return; const u = document.createElement('u'); u.textContent = TOUCH ? 'TAP TO CONTINUE' : 'PRESS ANY KEY'; band.appendChild(u); };
A.drop = () => { band.className = ''; };
A.shout = el => el;

function tierChip(r){ const t = tierOf(r); return '<span class="chip" style="color:' + t[2] + '">' + t[1] + ' · ' + r + '</span>'; }

function stopCountdown(){ if (A.countT) { clearInterval(A.countT); A.countT = null; } next.textContent = ''; }
A.stopCountdown = stopCountdown;
function startCountdown(){
  stopCountdown(); if (!A.auto) { next.innerHTML = '<button class="btn ghost" id="autoOn">Auto next drop: off</button>'; next.querySelector('button').onclick = () => { A.auto = true; store('jg_br_auto', true); startCountdown(); }; return; }
  let s = 8;
  const draw = () => { next.innerHTML = 'Next drop in <b>' + s + '</b> s <button class="btn ghost" id="autoOff">Stay here</button>'; next.querySelector('button').onclick = () => { A.auto = false; store('jg_br_auto', false); stopCountdown(); startCountdown(); }; };
  draw();
  A.countT = setInterval(() => { s--; if (s <= 0) { stopCountdown(); if (game.state !== 'menu') startMatch(); } else draw(); }, 1000);
}

// ---------------------------------------------------------------- the match result
const baseShowEnd = showEnd;
showEnd = function(win, k){
  baseShowEnd(win, k);
  if (SIM) return;
  const place = win ? 1 : (player.place || N_PLAYERS), kills = player.kills || 0;
  if (!win || !(window.WINNER && WINNER.over)) showBand(win, win ? '#1 JUNGLE LEGEND' : '#' + place + ' OF ' + N_PLAYERS);
  // rank
  const before = A.rating, d = rankDelta(place, kills); A.rating = Math.max(0, A.rating + d); store('jg_br_rating', A.rating);
  const up = tierOf(A.rating)[1] !== tierOf(before)[1];
  // cup: 3 drops, placement points + 1 per elimination
  const pts = PLACE_PTS(place) + kills;
  if (A.cup.n >= 3) A.cup = { n: 0, pts: 0, log: [] };
  A.cup.n++; A.cup.pts += pts; A.cup.log.push([place, kills, pts]); store('jg_br_cup', A.cup);
  const cupDone = A.cup.n >= 3;
  // drop
  const dr = rollDrop(place), fresh = !A.titles.includes(dr.title);
  if (fresh) { A.titles.push(dr.title); store('jg_br_titles', A.titles); }
  info.innerHTML = tierChip(A.rating) + '<span class="chip">' + (d >= 0 ? '+' : '') + d + ' rank' + (up ? (A.rating > before ? ' · PROMOTED!' : ' · demoted') : '') + '</span>' +
    '<span class="chip">JUNGLE CUP ' + A.cup.n + '/3 · +' + pts + ' pts · total ' + A.cup.pts + (cupDone ? ' · CUP DONE' : '') + '</span>' +
    '<span class="chip drop" style="color:' + dr.col + ';border-color:' + dr.col + '">' + dr.rar.toUpperCase() + ' DROP: "' + dr.title + '"' + (fresh ? ' NEW' : ' (have it)') + '</span>' +
    (A.titles.length ? '<span class="chip">Wear: <select id="wearTitle"><option value="">none</option>' + A.titles.map(t => '<option' + (t === A.worn ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></span>' : '');
  const sel = info.querySelector('#wearTitle'); if (sel) sel.onchange = () => { A.worn = sel.value; store('jg_br_title', A.worn); };
  startCountdown();
};
// leaving the end screen by hand cancels the countdown
for (const id of ['again', 'change']) { const b = $(id); if (b) b.addEventListener('click', stopCountdown); }

// menu: rank + worn title under the record line
const baseMenu = showMenu;
showMenu = function(){ baseMenu(); stopCountdown(); const r = $('record'); if (r) r.innerHTML = (r.textContent ? r.textContent + '<br>' : '') + tierOf(A.rating)[1] + ' · ' + A.rating + ' rank' + (A.worn ? ' · "' + A.worn + '"' : '') + (A.cup.n && A.cup.n < 3 ? ' · Jungle Cup ' + A.cup.n + '/3 (' + A.cup.pts + ' pts)' : ''); };

// ---------------------------------------------------------------- K = clip the next 15 s
addEventListener('keydown', e => {
  if (e.code !== 'KeyK' || e.repeat || A.rec || window.STREAM && !STREAM.C.off) return;   // stream.js saves the LAST 15 s where the browser can
  const cv = renderer && renderer.domElement; if (!cv || !cv.captureStream || typeof MediaRecorder === 'undefined') return;
  const chunks = [], r = new MediaRecorder(cv.captureStream(60), { mimeType: MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm' });
  A.rec = r; let s = 15; rec.style.display = 'block'; rec.textContent = '● CLIP 15';
  const tk = setInterval(() => { s--; rec.textContent = '● CLIP ' + s; }, 1000);
  r.ondataavailable = ev => ev.data.size && chunks.push(ev.data);
  r.onstop = () => { clearInterval(tk); rec.style.display = 'none'; A.rec = null;
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' })); a.download = 'jungle-clip-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.webm'; a.click(); };
  r.start(500); setTimeout(() => r.state !== 'inactive' && r.stop(), 15000);
});

// test hooks: #bandtest-win / #bandtest-lose shows the end of a match; #arenatest checks the rules
if (/bandtest-(win|lose)/.test(HASH)) setTimeout(() => { $('menu').classList.add('hide'); newMatch(); player.place = 7; player.kills = 3; game.state = 'over'; showEnd(/win/.test(HASH)); document.title = 'BAND SHOWN'; }, 800);
if (/arenatest/.test(HASH)) {
  const f = [];
  if (PLACE_PTS(1) !== 12 || PLACE_PTS(4) !== 5 || PLACE_PTS(20) !== 0) f.push('cup points');
  if (rankDelta(1, 3) <= 0 || rankDelta(20, 0) >= 0) f.push('rank delta');
  if (tierOf(1000)[1] !== 'Bronze' || tierOf(1720)[1] !== 'Jungle Legend') f.push('tiers');
  let legend = 0; for (let i = 0; i < 4000; i++) if (rollDrop(1).rar === 'legendary') legend++;
  if (legend < 250 || legend > 600) f.push('drop odds ' + legend);
  document.title = f.length ? 'ARENA TEST FAIL ' + f.join(', ') : 'ARENA TEST PASS';
}
})();

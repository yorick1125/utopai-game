// THE PAUSE MENU of both modes (the designer 2026-12-30: "There should also be a pause menu."). Esc or P opens and closes it, on a phone the
// button at the top, and it opens by itself when you leave the window. Resume, Start again, Controls, Sound, Title.
// Single player: the jungle stands still. Battle royale with bots: too. With friends the match goes on for the others, so it says so.
// Single player also lists what you have: every animal under the meat, every fruit under the fruit (the designer 2026-12-30).
// Test: #pausetest in either mode.
'use strict';
(function(){
const solo = typeof streamForest === 'function', byId = id => document.getElementById(id), touchy = matchMedia('(pointer: coarse)').matches;
const M = window.PAUSE = { on:false };
const css = document.createElement('style');
css.textContent = `#pzBtn{position:fixed;z-index:12;cursor:pointer;pointer-events:auto;touch-action:manipulation}
#pzCtl{display:none;margin-top:16px;max-height:38dvh;overflow:auto;text-align:left} #pzCtl.show{display:block} #pzNote{display:none}
#pz{position:fixed;inset:0;z-index:30;display:none;align-items:center;justify-content:center;background:rgba(3,16,12,.62)} #pz.show{display:flex}
#pz .in{width:min(420px,92vw);max-height:92dvh;overflow:auto;box-sizing:border-box;padding:26px 28px;border-radius:20px;text-align:center;background:rgba(10,38,28,.95);border:2px solid rgba(255,255,255,.16)}
#pz .in>b{display:block;font:400 46px 'Luckiest Guy',Impact,sans-serif;color:var(--gold,#ffe14a);text-shadow:0 4px 0 #7a4b00;margin-bottom:16px}
#pz button{display:block;width:100%;margin:10px 0 0;padding:13px 6px;font:900 17px Rubik,system-ui,sans-serif;border-radius:13px;border:2px solid rgba(255,255,255,.2);background:#1f5138;color:#fff;cursor:pointer} #pz button.go{background:var(--gold,#ffe14a);color:#3b2600;border-color:transparent} #pz button:hover{filter:brightness(1.1)}
#pz #pzCtl{font:500 13px/1.9 Rubik,system-ui,sans-serif} #pz #pzNote.show{display:block;font:700 13px/1.4 Rubik,system-ui,sans-serif;color:#ffd9a0;margin-bottom:6px}
`;
document.head.appendChild(css);
const btn = document.createElement('button'); btn.id = 'pzBtn'; btn.textContent = touchy ? '❚❚' : 'Pause'; btn.setAttribute('aria-label', 'Pause'); document.body.appendChild(btn);
const list = (again, title) => `<button class="go" id="pzGo">Resume</button><button class="alt" id="pzAgain">${again}</button><button class="alt" id="pzKeys">Controls</button><button class="alt" id="pzSound"></button><button class="alt" id="bQuit">${title}</button>`;
let isMuted, flip, playing, open, close, box;

if (solo){                                                               // ---- single player: its own card, now a menu
  css.textContent += `body.chase #pzBtn{top:13px;right:277px;font:600 13px var(--sans);padding:6px 10px;border-radius:10px;background:#0a3029c9;color:var(--ink);border:1px solid var(--line);box-shadow:none;letter-spacing:0}
body.chase #pause .btns{display:grid;grid-template-columns:100%;gap:10px;margin-top:20px} body.chase #pause .card{width:min(520px,94%);max-height:94dvh;overflow:auto;text-align:center}
#pzGot{display:grid;grid-template-columns:1fr 1fr;margin-top:14px;font:500 15px/1.3 var(--sans)} #pzGot>div{padding:0 20px} #pzGot>div+div{border-left:1px solid var(--line)}
#pzGot h2{margin:0 0 8px;font:800 24px/1.2 var(--sans);color:var(--gold)} #pzGot .l{max-height:216px;overflow:auto} #pzGot p{display:flex;justify-content:space-between;margin:0;padding:4px 2px} #pzGot p b{font-variant-numeric:tabular-nums} #pzGot em{font-style:normal;opacity:.6}
body.chase #pause .btns{max-width:344px;margin-left:auto;margin-right:auto} body.chase #pause h1{margin:0}
body.chase #pzCtl .ctr{display:grid;grid-template-columns:minmax(80px,32%) 1fr;gap:8px 14px;font:400 13px/1.5 var(--sans);text-align:left;max-height:none} body.chase #pzCtl b{color:var(--gold)}
@media(max-width:700px){body.chase #pzBtn{top:12px;right:auto;left:50%;transform:translateX(-50%);margin-top:52px}}`;
  box = byId('pause'); box.firstChild.innerHTML = '<h1 style="font-size:40px">Paused</h1><div id="pzGot"></div><div class="btns">' + list('Start again', 'Title').replace('</button>', '</button><button class="alt" id="pzDeck">Biodeck</button>') + '</div><div id="pzCtl"></div>';
  byId('pzCtl').appendChild(document.querySelector('#title .ctr').cloneNode(true));
  isMuted = () => AU.muted; flip = () => { aInit(); setMute(!AU.muted); };
  playing = () => mode === 'play';
  const side = (icon, word, n, all) => { const have = all.filter(s => HUNT.got[s.id]).sort((a, b) => HUNT.got[b.id] - HUNT.got[a.id]); return `<div><h2>${icon} ${n} ${word}</h2><div class="l">${have.map(s => `<p data-id="${s.id}"><span>${s.name}</span><b>${HUNT.got[s.id]}</b></p>`).join('') || '<em>None yet</em>'}</div></div>`; };
  open = () => { byId('pzGot').innerHTML = side('🍖', 'meat', HUNT.meat, SPECIES) + side('🍎', 'fruit', HUNT.fruit, PRODUCE); paused = true; hadLock = false; mouseGrab = mouseFire = touchGrab = touchFire = touchBoost = false; if (document.pointerLockElement) document.exitPointerLock(); };
  byId('pzGot').onclick = e => { const p = e.target.closest('[data-id]'); if (p && window.BIODECK) BIODECK.show(p.dataset.id); };
  byId('pzDeck').onclick = e => { e.stopPropagation(); BIODECK.show(); };
  close = again => { paused = false; if (again){ if (VOLCANO.on) VOLCANO.enter(VOLCANO.k, false, true); else window.startHunt(FUN.rush); } else lockPointer(); };
  byId('bQuit').onclick = () => { M.on = false; box.classList.remove('show'); paused = false; toTitle(); };
  // losing the mouse (Esc) already set `paused` and showed the card: make that this menu
  document.addEventListener('pointerlockchange', () => { if (paused && box.classList.contains('show') && !M.on) M.show(); else if (!paused && M.on){ M.on = false; box.classList.remove('show'); } });
} else {                                                                 // ---- battle royale
  css.textContent += `#pzBtn{left:16px;top:14px;font:900 13px Rubik,system-ui,sans-serif;padding:8px 14px;border-radius:12px;background:rgba(0,0,0,.45);color:#fff;border:2px solid rgba(255,255,255,.25)}`;
  box = document.createElement('div'); box.id = 'pz'; box.innerHTML = '<div class="in"><b>PAUSED</b><div id="pzNote">Your friends are still playing: the match goes on.</div>' + list('NEW MATCH', 'CHANGE ELEMENT') + '<div id="pzCtl">' + document.querySelector('#menu .keys').innerHTML + '</div></div>'; document.body.appendChild(box);
  const online = () => !!(window.BRNET && BRNET.role), rec = byId('pzCtl').querySelector('#record'); if (rec) rec.remove();
  isMuted = () => muted; flip = () => { muted = !muted; BEATS.mute(muted); };
  playing = () => game.state === 'play' && byId('end').classList.contains('hide');
  open = () => { byId('pzNote').classList.toggle('show', online()); byId('pzAgain').style.display = online() ? 'none' : ''; byId('bQuit').textContent = online() ? 'LEAVE THE ROOM' : 'CHANGE ELEMENT'; for (const k in player.in) if (typeof player.in[k] === 'boolean') player.in[k] = false; player.in.mx = player.in.mz = 0; if (document.pointerLockElement) document.exitPointerLock(); };
  close = again => { if (again) startMatch(); if (!touchy) try { const p = renderer.domElement.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e){} updateLockUI(); };
  byId('bQuit').onclick = () => { M.on = false; box.classList.remove('show'); byId('change').onclick(); };
  const st = step; step = function(dt){ if (M.on && !online()) return; st(dt); };
  const lk = updateLockUI; updateLockUI = function(){ lk(); if (M.on) byId('lock').classList.add('hide'); };
  let had = false; document.addEventListener('pointerlockchange', () => { const now = document.pointerLockElement === renderer.domElement, lost = had && !now; had = now; if (now && M.on) M.hide(false, true); else if (lost && !M.on && playing()) M.show(); });
}
const word = () => { byId('pzSound').textContent = 'Sound: ' + (isMuted() ? 'off' : 'on'); };
M.show = () => { if (M.on || !playing()) return; M.on = true; open(); word(); byId('pzCtl').classList.remove('show'); box.classList.add('show'); if (typeof updateLockUI === 'function') updateLockUI(); };
M.hide = (again, held) => { if (!M.on) return; M.on = false; box.classList.remove('show'); if (!held) close(again); };
const press = (id, f) => { byId(id).onclick = e => { e.stopPropagation(); f(); }; };
press('pzGo', () => M.hide()); press('pzAgain', () => M.hide(true)); press('pzKeys', () => byId('pzCtl').classList.toggle('show')); press('pzSound', () => { flip(); word(); });
btn.onclick = e => { e.stopPropagation(); e.preventDefault(); btn.blur(); M.on ? M.hide() : M.show(); };
for (const n of ['touchstart', 'mousedown']) for (const o of [btn, box]) o.addEventListener(n, e => e.stopPropagation());
addEventListener('keydown', e => {
  if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  if (!e.repeat && (e.code === 'KeyP' || e.code === 'Escape')){ if (M.on) M.hide(); else M.show(); }
  else if (M.on && e.code !== 'KeyM') e.stopImmediatePropagation();       // nothing you press in the menu reaches the game
}, true);
const away = () => { if (!M.on && playing() && !location.hash) M.show(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });
setInterval(() => { btn.style.display = playing() && !M.on ? '' : 'none'; }, 200);

if (/pausetest/.test(location.hash)) setTimeout(() => {
  const out = [], key = c => dispatchEvent(new KeyboardEvent('keydown', { code:c, bubbles:true })), shown = () => box.classList.contains('show');
  try {
    key('KeyP'); if (M.on) out.push('opens on the title');
    if (solo) window.startHunt(false); else startMatch();
    const at = () => solo ? P.pos.y + P.pos.x : game.time, fly = () => { if (solo){ P.pos.y += 8; P.state = 'air'; } }; fly(); const a0 = at(); for (let i = 0; i < 20; i++) step(1 / 120); if (at() === a0) out.push('the game does not run');
    if (solo){ Object.assign(HUNT, { meat:5, fruit:3, got:{ cow:2, pig:3, apple:3 } }); }
    key('KeyP'); if (!M.on || !shown() || (solo && !paused)) out.push('P does not open it'); if (solo && !/5 meat.*Pig3.*Cow2.*3 fruit.*Apple3/.test(byId('pzGot').textContent)) out.push('the list: ' + byId('pzGot').textContent); const t = at(); if (!solo) for (let i = 0; i < 20; i++) step(1 / 60); if (at() !== t) out.push('the game goes on behind the menu');
    byId('pzKeys').click(); if (!byId('pzCtl').classList.contains('show') || byId('pzCtl').textContent.length < 150) out.push('no controls'); const m = isMuted(); byId('pzSound').click(); if (isMuted() === m) out.push('the sound button does nothing'); byId('pzSound').click();
    key('KeyP'); if (M.on || shown() || (solo && paused)) out.push('P does not close it'); key('Escape'); if (!M.on) out.push('Esc does not open it'); byId('pzGo').click(); if (M.on) out.push('Resume does not close it');
    for (let i = 0; i < 20; i++) step(1 / 60); if (at() === t) out.push('the game does not go on');
    btn.click(); if (!M.on) out.push('the button does not open it'); byId('pzAgain').click(); if (M.on || !playing() || (solo ? HUNT.meat + HUNT.fruit : game.time > 1)) out.push('Start again: ' + [M.on, playing(), solo ? HUNT.meat : game.time]);
    if (solo){ VOLCANO.hunts = 99; VOLCANO.reached = true; VOLCANO.enter(2); M.show(); byId('pzAgain').click(); if (!VOLCANO.on || VOLCANO.k !== 2 || paused) out.push('Start again on the volcano: ' + [VOLCANO.on, VOLCANO.k, paused]); }
    M.show(); byId('bQuit').click(); if (M.on || shown() || playing()) out.push('Title does not leave');
  } catch (e){ out.push('threw ' + e.stack.slice(0, 300)); }
  document.title = out.length ? 'PAUSE TEST FAIL ' + out.join('; ') : 'PAUSE TEST PASS';
}, 300);
})();

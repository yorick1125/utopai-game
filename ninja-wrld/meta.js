// NINJA WRLD - meta layer (Notion queue 2026-11-30). Loaded after the game; hooks its functions, changes no rules.
//  - B-BUCKS: earned by playing (floors, wins, streaks, weekly challenges), spent on emotes. Never bought for
//    random rewards - no loot boxes, ever.
//  - WEEKLY CHALLENGES: three per week, the same for everyone (seeded by the ISO week), reset Monday.
//  - EMOTES & DANCES: Wave / Dance / Flex / Bow - keys 5 6 7 8 or the EMOTE pad. Procedural, on Chase's own bones.
//  - ANIME IMPACT: every landed strike gets a hit-stop freeze, a screen shake and a white impact flash.
//  - CLIPS: K (or the CLIP button) records the next 15 s of the game to a .webm you can post.
//  - STREAKS: floors cleared in a row without losing build a B-Bucks multiplier ("one more floor").
//  - SKILL-BASED MATCHMAKING: QUICK MATCH joins a room for your rating tier (Bronze / Silver / Gold).
//  - SEASON 1 (free): XP from every floor, win and weekly challenge fills a 20-tier track of OUTFITS (colourways of
//    Chase's own streetwear), emotes and B-Bucks. Nothing on it changes a fight. The paid lane beside it = pass.js. (Random loot, earned only: rush.js.)
//  - BETA: a badge on the title - the game keeps getting weekly updates.
'use strict';
(function(){
  const ls = { get(k, d){ try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
               set(k, v){ try { if (!DEBUG_HOOK) localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const DEBUG_HOOK = location.hash.length > 1;
  let bucks = ls.get('nw_bbucks', 0), streak = 0, rating = ls.get('nw_rating', 1000);
  const owned = new Set(ls.get('nw_emotes', ['wave']));
  const EMOTES = [['wave', 'WAVE', 0], ['dance', 'DANCE', 150], ['flex', 'FLEX', 100], ['bow', 'BOW', 80]];

  // ---- ISO week + this week's three challenges (same for every player)
  function weekKey(d = new Date()){
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - day); const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return t.getUTCFullYear() + '-W' + Math.ceil(((t - y0) / 864e5 + 1) / 7);
  }
  const POOL = [['floors', 'Clear %n floors', [5, 8, 12]], ['flawless', 'Clear %n floors FLAWLESS', [2, 3, 5]], ['kos', 'Land %n takedowns', [10, 20, 30]],
    ['wins', 'Win %n COMPETE floors', [3, 5, 8]], ['streak', 'Reach a streak of %n', [3, 5, 7]], ['emote', 'Emote %n times', [5, 10, 15]]];
  function challenges(){
    const wk = weekKey(); let h = 0; for (const c of wk) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const pick = [], used = new Set();
    while (pick.length < 3){ h = (h * 1103515245 + 12345) >>> 0; const i = h % POOL.length; if (used.has(i)) continue; used.add(i);
      const p = POOL[i], n = p[2][(h >>> 8) % 3]; pick.push({ id:p[0], text:p[1].replace('%n', n), n, reward:100 + n * 10 }); }
    return { wk, list:pick };
  }
  let prog = ls.get('nw_week', {}); if (prog.wk !== weekKey()) prog = { wk:weekKey(), c:{}, paid:{} };
  function bump(id, by = 1, absolute = false){
    if (prog.wk !== weekKey()) prog = { wk:weekKey(), c:{}, paid:{} };     // Monday came while the game was open
    prog.c[id] = absolute ? Math.max(prog.c[id] || 0, by) : (prog.c[id] || 0) + by;
    for (const ch of challenges().list) if (ch.id === id && !prog.paid[ch.text] && prog.c[id] >= ch.n){
      prog.paid[ch.text] = true; addBucks(ch.reward, 'WEEKLY CHALLENGE: ' + ch.text); addXP(150);
    }
    ls.set('nw_week', prog);
  }
  // ---- SEASON 1: 20 tiers x 100 XP, every reward known in advance (cosmetic or B-Bucks)
  const SEASON = { name:'SEASON 1 · MONTRÉAL-NORD', per:100 };
  const TRACK = [[1, 'bucks', 50], [2, 'skin', 'sunset'], [3, 'bucks', 50], [4, 'bucks', 75], [5, 'skin', 'forest'], [6, 'bucks', 75],
    [7, 'emote', 'bow'], [8, 'bucks', 100], [9, 'skin', 'royal'], [10, 'bucks', 100], [11, 'emote', 'flex'], [12, 'bucks', 125],
    [13, 'skin', 'arctic'], [14, 'bucks', 125], [15, 'emote', 'dance'], [16, 'bucks', 150], [17, 'skin', 'crimson'], [18, 'bucks', 150],
    [19, 'bucks', 200], [20, 'skin', 'gold']];
  let xp = ls.get('nw_season_xp', 0), skin = ls.get('nw_skin', 'nord');
  const skins = new Set(ls.get('nw_skins', ['nord']));
  const tierOf = x => Math.min(TRACK.length, Math.floor(x / SEASON.per));
  function grant(t){
    const [n, kind, v] = t;
    if (kind === 'bucks') return addBucks(v, 'SEASON TIER ' + n);
    if (kind === 'emote' && owned.has(v)) return addBucks(EMOTES.find(e => e[0] === v)[2], 'SEASON TIER ' + n + ' (emote already owned)');
    if (kind === 'emote'){ owned.add(v); ls.set('nw_emotes', [...owned]); return toast('TIER ' + n + ' · NEW EMOTE: ' + v.toUpperCase()); }
    skins.add(v); ls.set('nw_skins', [...skins]); toast('TIER ' + n + ' · NEW OUTFIT: ' + CHASE_SKINS[v].name);
  }
  function addXP(n){
    const t0 = tierOf(xp); xp += Math.round(n); ls.set('nw_season_xp', xp);
    for (let k = t0; k < tierOf(xp); k++){ grant(TRACK[k]); if (NWMeta.onTier) NWMeta.onTier(k + 1); }
    render();
  }
  function equip(id){ if (!skins.has(id)) return; skin = id; ls.set('nw_skin', id); if (typeof chase !== 'undefined' && chase) restyleChase(chase, id); }
  function addBucks(n, why){ bucks += Math.round(n); ls.set('nw_bbucks', bucks); toast('+' + Math.round(n) + ' B-BUCKS' + (why ? ' · ' + why : '')); render(); }

  // rush.js, duel.js (addBucks) and pass.js (the rest)
  window.NWMeta = { addBucks, toast:s => toast(s), ls, SEASON, TRACK, EMOTES, panel:h => panel(h), render:() => render(), addXP:n => addXP(n), equip:id => equip(id), skins, owned, emoteFns:{},
    get xp(){ return xp; }, set xp(v){ xp = v; }, get skin(){ return skin; }, get tier(){ return tierOf(xp); }, onTier:null, openSeason:() => openSeason(),
    emote:(id, force) => { if (!id){ emote = null; return; } const had = owned.has(id); if (force) owned.add(id); doEmote(id); if (!had) owned.delete(id); } };
  // ---- small UI: B-Bucks + BETA on the title, a weekly panel, an emote/clip pad in game
  const css = document.createElement('style');
  css.textContent = `#nwMeta{font:600 13px system-ui,sans-serif;color:#cfe;display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;max-width:560px}@media (max-height:500px){#nwMeta{margin-top:6px;gap:5px;max-width:56vw}#nwMeta button{padding:4px 7px!important;font-size:11px!important}}
#nwRec{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:30;display:none;font:800 13px system-ui,sans-serif;color:#ff4d4d;text-shadow:0 1px 3px #000}
#nwMeta button{font:700 12px system-ui,sans-serif;color:#fff;background:rgba(0,0,0,.55);border:1px solid #2ee6ff;border-radius:8px;padding:6px 10px;cursor:pointer}
@media (max-width:900px),(max-height:500px){#nwBeta{display:none}}#nwBeta{position:fixed;top:12px;right:16px;z-index:30;font:800 12px system-ui,sans-serif;letter-spacing:2px;color:#111;background:#2ee6ff;border-radius:6px;padding:4px 8px}
#nwMeta button.pass{background:#ffd84a;color:#141005;border-color:#ffd84a}
#nwPanel{position:fixed;inset:0;z-index:40;background:rgba(5,10,20,.85);display:flex;align-items:center;justify-content:center}
#nwPanel .box{background:#0d1726;border:2px solid #4aa3ff;border-radius:14px;padding:22px;max-width:460px;width:92%;color:#dfe;font:500 15px system-ui,sans-serif}
#nwPanel h3{margin:0 0 10px;color:#2ee6ff;letter-spacing:2px}#nwPanel .row{display:flex;justify-content:space-between;margin:8px 0;gap:10px}
#nwPanel button{font:700 13px system-ui,sans-serif;color:#fff;background:#173a5a;border:1px solid #4aa3ff;border-radius:8px;padding:6px 12px;cursor:pointer}
#nwPanel .box.wide{max-width:640px}#nwSeasonBar{height:10px;background:#16263a;border-radius:6px;overflow:hidden;margin:6px 0 14px}
#nwSeasonBar i{display:block;height:100%;background:linear-gradient(90deg,#2ee6ff,#ffd84a)}
.nwTrack{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}.nwTier{background:#132236;border:1px solid #2b4a6a;border-radius:10px;padding:8px 4px;text-align:center;font:700 12px system-ui,sans-serif}
.nwTier.got{border-color:#2ee6ff;background:#0c2240}.nwTier.next{border-color:#ffd84a;box-shadow:0 0 10px #ffd84a66}.nwTier b{display:block;font-size:11px;opacity:.7;margin-bottom:4px}
.nwSw{width:26px;height:26px;border-radius:50%;margin:0 auto 4px;border:2px solid #0008}.nwLock{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.nwLock button.on{background:#123a7a;border-color:#2ee6ff}
#nwToast{position:fixed;left:50%;top:18%;transform:translateX(-50%);z-index:45;font:800 18px system-ui,sans-serif;color:#ffd84a;text-shadow:0 2px 0 #000;pointer-events:none;transition:opacity .4s}
#nwHit{position:fixed;inset:0;z-index:25;pointer-events:none;background:radial-gradient(circle,rgba(255,255,255,.55),rgba(255,255,255,0) 60%);opacity:0;transition:opacity .12s}`;
  document.head.appendChild(css);
  const shelf = document.getElementById('extras') || document.getElementById('start');
  const bar = document.createElement('div'); bar.id = 'nwMeta'; shelf.appendChild(bar);
  const beta = document.createElement('div'); beta.id = 'nwBeta'; beta.textContent = 'BETA · WEEKLY UPDATES'; shelf.appendChild(beta);
  const recDot = document.createElement('div'); recDot.id = 'nwRec'; recDot.textContent = '⏺ REC'; document.body.appendChild(recDot);
  const toastEl = document.createElement('div'); toastEl.id = 'nwToast'; document.body.appendChild(toastEl);
  const hitEl = document.createElement('div'); hitEl.id = 'nwHit'; document.body.appendChild(hitEl);
  let toastT = 0, recording = false;
  function toast(s){ toastEl.textContent = s; toastEl.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => toastEl.style.opacity = 0, 2200); }
  function render(){
    recDot.style.display = recording ? 'block' : 'none';
    bar.innerHTML = '';
    const mk = (label, fn) => { const b = document.createElement('button'); b.textContent = label; b.onclick = e => { e.stopPropagation(); fn(); }; bar.appendChild(b); };
    if (!window.NW_IN514) mk('💵 ' + bucks + ' B-BUCKS', openShop);   // inside 514 there is no cash on screen, only crypto
    mk('⭐ BATTLE PASS · ' + tierOf(xp) + ' / ' + TRACK.length, () => NWMeta.openSeason()); bar.lastChild.className = 'pass';
    mk('📅 WEEKLY', openWeekly);
    mk('💃 EMOTE', () => { const l = EMOTES.filter(e => owned.has(e[0])); emoteI = (emoteI + 1) % l.length; doEmote(l[emoteI][0]); });   // each press = your next emote
    mk(recording ? '⏺ REC…' : '🎬 CLIP (K)', startClip);
    if (streak > 1) mk('🔥 STREAK x' + streak, () => {});
  }
  function panel(html){ const p = document.createElement('div'); p.id = 'nwPanel'; p.innerHTML = '<div class="box">' + html + '<div class="row"><span></span><button data-x>Close</button></div></div>';
    p.addEventListener('click', e => { if (e.target === p || e.target.hasAttribute('data-x')) p.remove(); e.stopPropagation(); }); document.body.appendChild(p); return p; }
  function openWeekly(){
    const c = challenges(), next = new Date(); next.setDate(next.getDate() + ((8 - (next.getDay() || 7)) % 7 || 7)); next.setHours(0, 0, 0, 0);
    const days = Math.ceil((next - new Date()) / 864e5);
    panel('<h3>WEEKLY CHALLENGES · ' + c.wk + '</h3>' + c.list.map(ch => '<div class="row"><span>' + (prog.paid[ch.text] ? '✅ ' : '') + ch.text + '</span><span>' + Math.min(prog.c[ch.id] || 0, ch.n) + ' / ' + ch.n + ' · +' + ch.reward + '</span></div>').join('') +
      '<div class="row" style="opacity:.7"><span>New challenges in ' + days + ' day' + (days === 1 ? '' : 's') + '</span></div>');
  }
  function openSeason(){
    const t = tierOf(xp), into = t >= TRACK.length ? 1 : (xp % SEASON.per) / SEASON.per;
    const hex = n => '#' + n.toString(16).padStart(6, '0');
    const tile = ([n, kind, v]) => {
      const cls = n <= t ? 'got' : n === t + 1 ? 'next' : '';
      const icon = kind === 'skin' ? '<div class="nwSw" style="background:' + hex(CHASE_SKINS[v].top) + '"></div>' + CHASE_SKINS[v].name
        : kind === 'emote' ? '<div style="font-size:20px">💃</div>' + v.toUpperCase() : '<div style="font-size:20px">💵</div>' + v;
      return '<div class="nwTier ' + cls + '"><b>TIER ' + n + (n <= t ? ' ✓' : '') + '</b>' + icon + '</div>';
    };
    const p = panel('<h3>' + SEASON.name + '</h3><div class="row"><span>TIER ' + t + ' / ' + TRACK.length + '</span><span>' + xp + ' XP</span></div>' +
      '<div id="nwSeasonBar"><i style="width:' + (into * 100).toFixed(0) + '%"></i></div>' +
      '<p style="opacity:.8;margin:0 0 10px">Free for everyone. XP from every floor (+40, FLAWLESS +20, SPEED +20), every online win (+60) and every weekly challenge (+150). Outfits are looks only - they never change a fight.</p>' +
      '<div class="nwTrack">' + TRACK.map(tile).join('') + '</div><h3 style="margin-top:16px">OUTFITS</h3><div class="nwLock">' +
      Object.keys(CHASE_SKINS).filter(k => skins.has(k)).map(k => '<button data-eq="' + k + '" class="' + (k === skin ? 'on' : '') + '">' + (k === skin ? '✓ ' : '') + CHASE_SKINS[k].name + '</button>').join('') + '</div>');
    p.querySelector('.box').classList.add('wide');
    p.querySelectorAll('[data-eq]').forEach(b => b.onclick = ev => { ev.stopPropagation(); equip(b.dataset.eq); p.remove(); openSeason(); });
  }
  function openShop(){
    const p = panel('<h3>B-BUCKS · ' + bucks + '</h3><p style="opacity:.8">Earned by playing: floors, wins, streaks, weekly challenges. Spent on emotes. No random prizes - you always know what you get.</p>' +
      EMOTES.filter(e => e[2] !== null || owned.has(e[0])).map(e => '<div class="row"><span>' + e[1] + '</span>' + (owned.has(e[0]) ? '<button data-play="' + e[0] + '">PLAY</button>' : '<button data-buy="' + e[0] + '">' + e[2] + ' B-BUCKS</button>') + '</div>').join(''));
    p.querySelectorAll('[data-buy]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const e = EMOTES.find(x => x[0] === b.dataset.buy);
      if (bucks < e[2]) return toast('Not enough B-Bucks yet - keep climbing.'); bucks -= e[2]; owned.add(e[0]); ls.set('nw_bbucks', bucks); ls.set('nw_emotes', [...owned]); p.remove(); render(); openShop(); toast(e[1] + ' unlocked!'); });
    p.querySelectorAll('[data-play]').forEach(b => b.onclick = ev => { ev.stopPropagation(); p.remove(); doEmote(b.dataset.play); });
  }

  // ---- emotes: procedural poses on Chase's bones, applied right after his animation mixer updates
  let emote = null, emoteT = 0, emoteI = -1;
  function doEmote(id){ if (!owned.has(id) || typeof chase === 'undefined' || !chase) return; if (!emote) bump('emote'); emote = id; emoteT = 0; chase.g.rotation.x = 0; chase.g.position.y = 0; }   // mashing the key is one emote
  const origUpdate = THREE.AnimationMixer.prototype.update;
  let hitstop = 0;
  THREE.AnimationMixer.prototype.update = function(dt){
    if (performance.now() < hitstop) return this;                    // anime hit-stop: the world freezes for a beat
    const r = origUpdate.call(this, dt);
    if (emote && typeof chase !== 'undefined' && chase && this === chase.mixer){
      emoteT += dt; const B = chase.bones, s = Math.sin(emoteT * 6), c = Math.cos(emoteT * 3);
      const rot = (n, x, y, z) => { const b = B[n]; if (b){ b.rotateX(x); b.rotateY(y); b.rotateZ(z); } };
      if (emote === 'wave'){ rot('RightArm', 0, 0, -2.2); rot('RightForeArm', 0, 0, -0.6 + s * 0.5); }
      else if (emote === 'dance'){ rot('Hips', 0, s * 0.35, 0); rot('Spine', 0, 0, s * 0.18); rot('LeftArm', 0, 0, -1.6 - c * 0.6); rot('RightArm', 0, 0, -1.6 + c * 0.6); rot('LeftUpLeg', s * 0.25, 0, 0); rot('RightUpLeg', -s * 0.25, 0, 0); }
      else if (emote === 'flex'){ rot('LeftArm', 0, 0, -1.4); rot('RightArm', 0, 0, -1.4); rot('LeftForeArm', 0, 0, -1.6); rot('RightForeArm', 0, 0, -1.6); }
      else if (NWMeta.emoteFns[emote]) NWMeta.emoteFns[emote](rot, emoteT, s, c);
      else if (emote === 'bow'){ rot('Spine', Math.min(1, emoteT * 3) * 0.7, 0, 0); }
      if (emoteT > 3.2) emote = null;
    }
    return r;
  };
  addEventListener('keydown', e => {
    if (e.target && e.target.tagName === 'INPUT') return;
    const k = ['Digit5', 'Digit6', 'Digit7', 'Digit8'].indexOf(e.code);
    if (k >= 0 && !e.repeat && !(k === 0 && window.Gunplay && Gunplay.on())) doEmote(EMOTES[k][0]);
    if (e.code === 'KeyK' && !e.repeat) startClip();
  });

  // ---- anime impact on every landed hit
  if (typeof impactSfx === 'function'){
    const orig = impactSfx;
    impactSfx = function(kind, vol = 1, final = false){
      hitstop = performance.now() + (final ? 120 : 60);
      hitEl.style.opacity = final ? 0.9 : 0.5; setTimeout(() => hitEl.style.opacity = 0, final ? 140 : 80);
      const cv = document.querySelector('canvas');
      if (cv){ const m = final ? 10 : 5; cv.style.transform = 'translate(' + (Math.random() * 2 - 1) * m + 'px,' + (Math.random() * 2 - 1) * m + 'px)'; setTimeout(() => cv.style.transform = '', final ? 160 : 90); }
      return orig.call(this, kind, vol, final);
    };
  }

  // ---- floors, wins, losses: B-Bucks, streaks, challenges, rating
  if (typeof floorCleared === 'function'){
    const orig = floorCleared;
    floorCleared = function(){
      streak++; const flaw = typeof ghost !== 'undefined' && ghost;
      bump('floors'); if (flaw) bump('flawless'); bump('streak', streak, true);
      if (typeof kos !== 'undefined' && kos) bump('kos', kos);
      if (typeof MODE !== 'undefined' && MODE === 'compete') bump('wins');
      const r = orig.apply(this, arguments);
      addBucks((10 + (flaw ? 5 : 0)) * Math.min(5, streak), streak > 1 ? 'STREAK x' + Math.min(5, streak) : 'floor cleared');
      const fast = typeof now !== 'undefined' && now < SPEED_PAR;
      if (fast) addBucks(10, 'SPEED CLEAR under ' + SPEED_PAR + ' s');
      addXP(40 + (flaw ? 20 : 0) + (fast ? 20 : 0));
      return r;
    };
  }
  for (const name of ['busted', 'outplayed']) if (typeof window[name] === 'function'){
    const orig = window[name];
    window[name] = function(){ addXP(10); if (streak > 1) toast('Streak of ' + streak + ' ended - go again!'); streak = 0; render(); return orig.apply(this, arguments); };
  }
  if (typeof declareWinner === 'function'){
    const orig = declareWinner;
    declareWinner = function(id, name){
      const me = typeof Net !== 'undefined' && id === Net.id;
      rating = Math.max(400, rating + (me ? 25 : -15)); ls.set('nw_rating', rating);
      if (me){ addBucks(40, 'online win'); bump('wins'); addXP(60); }
      return orig.apply(this, arguments);
    };
  }
  // ---- skill-based matchmaking: QUICK MATCH -> QUICK-B / QUICK-S / QUICK-G by your rating
  const tier = () => rating < 1100 ? 'B' : rating < 1400 ? 'S' : 'G';
  if (typeof joinRoom === 'function'){
    const orig = joinRoom;
    joinRoom = function(code, ...more){ return orig.call(this, code === 'QUICK' ? 'QUICK' + tier() : code, ...more); };
    const q = document.getElementById('btnQuick'); if (q) q.onclick = e => { e.stopPropagation(); joinRoom('QUICK'); toast('Matching you with players at your level (' + { B:'Bronze', S:'Silver', G:'Gold' }[tier()] + ')'); };
  }

  // ---- clips: record the next 15 s of the game canvas (+ game audio when available)
  function startClip(){
    if (recording) return;
    const cv = document.querySelector('canvas'); if (!cv || !cv.captureStream || typeof MediaRecorder === 'undefined') return toast('Clips need a browser that can record (Chrome / Edge / Firefox).');
    const stream = cv.captureStream(30);
    try { if (typeof ac !== 'undefined' && ac && ac.createMediaStreamDestination && typeof master !== 'undefined' && master){ const d = ac.createMediaStreamDestination(); master.connect(d); d.stream.getAudioTracks().forEach(t => stream.addTrack(t)); } } catch (e) {}
    const rec = new MediaRecorder(stream, { mimeType:MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm' }), chunks = [];
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    rec.onstop = () => { recording = false; render(); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(chunks, { type:'video/webm' })); a.download = 'ninjawrld-clip.webm'; a.click(); toast('Clip saved - post it!'); };
    rec.start(); recording = true; render(); toast('Recording 15 s…'); setTimeout(() => rec.state !== 'inactive' && rec.stop(), 15000);
  }
  // ---- short rounds: every solo floor has an 80-second clock (online rounds are the host's call)
  const ROUND_LIMIT = 80, SPEED_PAR = 60;
  const clock = document.createElement('div');
  clock.style.cssText = 'position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:30;font:800 22px system-ui,sans-serif;color:#fff;text-shadow:0 2px 0 #000;pointer-events:none;display:none';
  document.body.appendChild(clock);
  setInterval(() => {
    const playing = typeof state !== 'undefined' && state === 'play' && !(typeof ONLINE !== 'undefined' && ONLINE) && !(window.TG && TG.on);   // no clock in the testing ground
    clock.style.display = playing ? 'block' : 'none';
    if (!playing) return;
    const limit = ROUND_LIMIT + ((window.Mind && Mind.extra) || 0), left = Math.max(0, limit - now);   // floors with a wallet code get 30 s more
    clock.textContent = Math.floor(left / 60) + ':' + String(Math.floor(left % 60)).padStart(2, '0');
    clock.style.color = left < 15 ? '#ff4d4d' : now < SPEED_PAR ? '#2ee6ff' : '#fff';
    if (left <= 0){ busted(); const t = document.getElementById('endTitle'), sb = document.getElementById('endSub');
      if (t) t.textContent = 'TIME UP'; if (sb) sb.textContent = 'FLOOR ' + floorN + ' · ' + limit + ' SECONDS PER FLOOR'; }
  }, 200);
  render();
  // test hook: #...-emote=dance plays an emote as soon as Chase is loaded (for screenshots)
  const em = (location.hash.match(/emote=([a-z]+)/) || [])[1];
  if (em){ owned.add(em); const iv = setInterval(() => { if (typeof chase !== 'undefined' && chase){ clearInterval(iv); doEmote(em); emoteT = -999; } }, 100); }
  // test hooks: #...-skin=sunset wears an outfit, #...-season opens the track (screenshots)
  const sk = (location.hash.match(/skin=([a-z]+)/) || [])[1];
  if (sk){ skins.add(sk); const iv = setInterval(() => { if (typeof chase !== 'undefined' && chase){ clearInterval(iv); equip(sk); } }, 100); }
  if (/season/.test(location.hash)){ const xpH = +((location.hash.match(/xp=(\d+)/) || [])[1] || 0); if (xpH){ xp = xpH; for (let k = 0; k < tierOf(xp); k++) if (TRACK[k][1] === 'skin') skins.add(TRACK[k][2]); render(); } setTimeout(openSeason, 300); }
  // test hook: #metatest - checks the pure parts, result in document.title (META TEST PASS / FAIL ...)
  if (location.hash.includes('metatest')) (() => {
    const out = [];
    const c1 = challenges(), c2 = challenges();
    if (c1.list.length !== 3 || JSON.stringify(c1) !== JSON.stringify(c2)) out.push('challenges not stable');
    if (new Set(c1.list.map(c => c.id)).size !== 3) out.push('duplicate challenge');
    const xpKeep = xp; xp = SEASON.per * TRACK.length;   // a finished track: the challenge's XP must not pay a tier here
    const b0 = bucks, ch = c1.list[0]; bump(ch.id, ch.n, ch.id === 'streak'); bump(ch.id, ch.n, ch.id === 'streak');
    if (bucks !== b0 + ch.reward) out.push('reward paid ' + (bucks - b0) + ' expected ' + ch.reward);
    xp = xpKeep;
    owned.add('dance'); doEmote('dance'); if (chase && emote !== 'dance') out.push('emote did not start');
    if (typeof floorCleared !== 'function' || !floorCleared.toString().includes("streak++")) out.push('floorCleared not hooked');
    if (!/hitstop/.test(impactSfx.toString())) out.push('impactSfx not hooked');
    if (!/QUICK/.test(joinRoom.toString())) out.push('joinRoom not hooked');
    const x0 = xp, s0 = skins.size; xp = 0; addXP(SEASON.per * 2 + 5); if (tierOf(xp) !== 2 || !skins.has('sunset')) out.push('season tier 2 did not unlock SUNSET');
    if (chase){ equip('sunset'); if (chase.skin !== 'sunset') out.push('equip did not restyle'); equip('nord'); }
    if (TRACK.some(t => t[1] === 'skin' && !CHASE_SKINS[t[2]])) out.push('track names an unknown outfit');
    xp = x0;
    const res = document.createElement('div'); res.id = 'metaResult'; res.textContent = out.length ? 'META TEST FAIL ' + out.join('; ') : 'META TEST PASS'; document.body.appendChild(res);
  })();
})();

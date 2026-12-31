// NINJA WRLD - TESTING GROUND (the designer 2026-12-14): a sandbox from the main menu to try every combat style on dummies.
//   1 MMA · 2 SPEAR · 3 SWORD · 4 KATANA · 5 GUNS - switch any time (keys or the bar at the bottom).
//   Two TRAINING DUMMIES stand still, two SPARRING PARTNERS fight back (the duel AI). Knocked out = they get back up
//   on their mark a moment later. Health bars + HIT / K.O. pops = feedback. No clock, no laptop, no cameras, no
//   detection, nothing saved (floors, wallet, streaks, season XP are never touched). You can't lose here.
// Test hooks: #tg=spear (start straight in a style), add -move=0.2 (freeze Chase at 20% of his combo, for screenshots)
// and -cam=side|front|back. #tg=katana-tgtest runs every style headlessly -> document.title "TG TEST PASS ...".
'use strict';
(function(){
  const TG = window.TG = {on:false, style:0, hits:0, kos:0};
  const STYLES = [
    {id:'mma', name:'MMA', era:0, col:'#2ee6ff'}, {id:'spear', name:'SPEAR', era:1, col:'#d9a35b'},
    {id:'sword', name:'SWORD', era:2, col:'#cfd6de'}, {id:'katana', name:'KATANA', era:3, col:'#ff5a7a'},
    {id:'guns', name:'GUNS', era:4, col:'#ffd36b'}];
  const FLOOR = 43;                                     // a floor big enough for four bodies (the number is never shown)

  // ---------- UI ----------
  const css = document.createElement('style');
  css.textContent = `#tgBar{position:fixed;left:50%;bottom:72px;transform:translateX(-50%);z-index:31;display:none;gap:6px;align-items:center;font:700 13px 'Share Tech Mono',monospace;letter-spacing:2px}
#tgBar.on{display:flex} #tgBar b{display:block;padding:8px 12px;border:1px solid #2ee6ff55;border-radius:6px;background:rgba(4,10,24,.78);color:#a9bbd9;cursor:pointer;user-select:none}
#tgBar b.sel{color:#04101e;background:var(--c);border-color:var(--c);box-shadow:0 0 14px var(--c)} #tgBar b i{font-style:normal;opacity:.6;margin-right:6px}
#tgBar .st{padding:8px 10px;color:#dfe8ff;background:rgba(4,10,24,.6);border-radius:6px} #tgBar b.x{color:#ff8a8a;border-color:#ff8a8a66}
.tgPop{position:fixed;z-index:30;pointer-events:none;font:900 20px 'Bebas Neue',Impact,sans-serif;letter-spacing:2px;color:#fff;text-shadow:0 0 10px #2ee6ff,0 2px 0 #000;transform:translate(-50%,-50%);transition:transform .6s ease-out,opacity .6s}
.tgPop.ko{font-size:34px;color:#ffd36b;text-shadow:0 0 16px #ff8a1a,0 3px 0 #000}
.tgName{position:fixed;z-index:29;pointer-events:none;transform:translate(-50%,-100%);font:700 10px 'Share Tech Mono',monospace;letter-spacing:2px;padding:2px 6px;border-radius:3px;background:rgba(4,10,24,.7)}
@media (max-width:700px){ #tgBar{bottom:auto;top:8px;flex-wrap:wrap;justify-content:center;width:96vw} #tgBar b{padding:6px 8px} }`;
  document.head.appendChild(css);
  const bar = document.createElement('div'); bar.id = 'tgBar';
  bar.innerHTML = STYLES.map((s, i) => `<b data-i="${i}" style="--c:${s.col}"><i>${i + 1}</i>${s.name}</b>`).join('') +
    `<span class="st" id="tgStat">HITS 0 · K.O. 0</span><b class="x" id="tgExit">EXIT</b>`;
  document.body.appendChild(bar);
  for (const b of bar.querySelectorAll('b[data-i]')){
    b.addEventListener('mousedown', e => e.stopPropagation());
    b.addEventListener('click', e => { e.stopPropagation(); TG.set(+b.dataset.i); });
    b.addEventListener('touchstart', e => { e.stopPropagation(); e.preventDefault(); TG.set(+b.dataset.i); }, {passive:false});
  }
  const ex = document.getElementById('tgExit');
  ex.addEventListener('mousedown', e => e.stopPropagation());
  ex.addEventListener('click', e => { e.stopPropagation(); quitToMenu(); });
  // the menu button, under ONLINE
  const row = document.createElement('div'); row.className = 'btns'; row.id = 'tgRow';
  row.innerHTML = [['btnTG', 'MMA', 0], ['btnTG3', 'KATANA', 3], ['btnTG4', 'GUNS', 4]].map(([id, n, i]) =>
    `<button class="btn alt" id="${id}" data-s="${i}" style="border-color:#f4c47e66;color:#f4c47e">${n}<small>TEST IT NOW</small></button>`).join('');
  { const md = document.querySelector('#start .btns.modes'); md.parentNode.insertBefore(row, md.nextSibling); }   // on the main menu itself (the designer 2026-12-25), not in a drawer
  row.querySelectorAll('button').forEach(b => { b.onclick = e => { e.stopPropagation(); TG.start(+b.dataset.s); }; });
  // 1-5 switch style (caught before meta.js turns 5 into an emote)
  addEventListener('keydown', e => {
    if (!TG.on || state !== 'play') return;
    const guns = window.Gunplay && Gunplay.on(), i = (guns ? ['Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'] : ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5']).indexOf(e.code); if (i < 0) return;      // with guns 1-5 are the weapon slots, so the styles sit on 6-0
    e.stopImmediatePropagation(); if (!e.repeat) TG.set(i);
  }, true);

  function renderBar(){
    bar.querySelectorAll('b[data-i]').forEach(b => { b.classList.toggle('sel', +b.dataset.i === TG.style); b.firstChild.textContent = window.Gunplay && TG.style === 4 && Gunplay.fits() ? (+b.dataset.i + 6) % 10 : +b.dataset.i + 1; });
    document.getElementById('tgStat').textContent = `HITS ${TG.hits} · K.O. ${TG.kos}`;
  }
  function pop(g, text, ko){
    const q = new THREE.Vector3(g.x, ko ? 1.9 : 1.6 + Math.random()*0.3, g.z).project(camera);
    if (q.z > 1) return;
    const d = document.createElement('div'); d.className = 'tgPop' + (ko ? ' ko' : ''); d.textContent = text;
    d.style.left = ((q.x + 1)/2*innerWidth + (Math.random() - 0.5)*30) + 'px'; d.style.top = ((1 - q.y)/2*innerHeight) + 'px';
    document.body.appendChild(d);
    requestAnimationFrame(() => { d.style.transform = 'translate(-50%,-160%)'; d.style.opacity = 0; });
    setTimeout(() => d.remove(), 700);
  }

  // ---------- switching style: the weapons are re-dealt to everyone ----------
  TG.set = function(i){
    if (!TG.on) return;
    TG.style = i; window.TG_ERA = STYLES[i].era;
    for (const h of [chase].concat(guards.map(g => g.m))){
      if (!h || !h.kit) continue;
      for (const w of [h.kit.katana, h.kit.pistol, h.kit.extra]) if (w && w.parent) w.parent.remove(w);
      if (window.Gunplay) Gunplay.disarm(h);
      h.kit = null;
    }
    if (chase){ chase.move = null; if (chase.inner) chase.inner.position.z = 0; }
    for (const g of guards){ g.react = null; g.atk = null; }
    if (window.Arsenal) Arsenal.onFloor(floorN);
    for (const g of guards){ g.hp = g.hp0 || 100; g.tgShots = 0; }
    renderBar(); toast(window.Gunplay && Gunplay.fits() ? 'GUNS · 1-5 = weapons' : `${STYLES[i].name}${i ? ' · every attack uses the ' + STYLES[i].name.toLowerCase().replace('guns', 'pistol') : ' · fists and kicks'}`);
  };

  // ---------- start / stop ----------
  TG.start = function(i){
    TG.on = true; TG.hits = TG.kos = 0; TG.style = i; window.TG_ERA = STYLES[i].era;
    setMode('train'); initAudio(); startMusic(); $('start').classList.add('hidden');
    startFloor(FLOOR); lock();
  };
  const _toMenu = toMenu;
  toMenu = function(){
    { const sm = $("floorTag").querySelector("small"); if (sm) sm.style.display = ""; }
    if (TG.on){ TG.on = false; window.TG_ERA = null; bar.classList.remove('on'); names.forEach(n => n.remove()); names = []; }
    return _toMenu.apply(this, arguments);
  };
  let names = [];
  const _start = startFloor;
  startFloor = function(n, quick){
    if (!TG.on) return _start.call(this, n, quick);
    const r = _start.call(this, FLOOR, true);
    // no laptop, no cameras, no clock: just the room and four bodies
    devices.length = 0;
    for (const cm of cams){ cm.g.visible = false; cm.cone.visible = false; }
    cams.length = 0;
    while (guards.length > 4){ const g = guards.pop(); g.m.g.visible = false; g.cone.visible = false; }
    // in a line in front of where you start, facing you: dummies close in the middle, sparring partners on the wings
    const L0 = Math.hypot(P.x, P.z) > 0.5 ? Math.hypot(P.x, P.z) : 1, fx = P.x ? -P.x/L0 : 0, fz = P.z || P.x ? -P.z/L0 : -1, sx = fz, sz = -fx;
    const spots = [[-0.9, 3.0], [0.9, 3.0], [-2.7, 4.6], [2.7, 4.6]].map(([a, f]) => [P.x + sx*a + fx*f, P.z + sz*a + fz*f]);
    names.forEach(n => n.remove()); names = [];
    guards.forEach((g, k) => {
      const [x, z] = spots[k] || [0, 3]; g.x = x; g.z = z; collide(g, 0.3); g.home_x = g.x; g.home_z = g.z;
      g.yaw = Math.atan2(P.x - g.x, P.z - g.z); g.tgStatic = k < 2; g.down = 0; g.react = null; g.atk = null; g.tgKO = false; g.tgShots = 0;
      g.hp = g.hp0 || 100; g.lastHp = g.hp; g.lastHit = g.hitT || -9; g.wps = [cellOf(g.x, g.z)]; g.wp = 0; g.wait = 0;
      const tag = document.createElement('div'); tag.className = 'tgName';
      tag.textContent = g.tgStatic ? 'TRAINING DUMMY' : 'SPARRING PARTNER'; tag.style.color = g.tgStatic ? '#a9bbd9' : '#ff8a8a';
      document.body.appendChild(tag); names.push(tag); g.tgTag = tag;
    });
    floorN = n; $('floorTag').firstChild.nodeValue = 'TESTING GROUND'; $('rank').textContent = '';
    $('sysBody').innerHTML = `<div class="big">TESTING GROUND</div><div class="ln">Switch style with <span class="g">1-5</span> · with guns <span class="g">6-0</span><br>
      <span class="s">Training dummies stand still · Sparring partners fight back</span><br>${TOUCH ? '' : ''}Nothing here is saved · <span class="r">EXIT</span> to leave</div>`;
    bar.classList.add('on'); renderBar();
    for (const g of guards) g.hp = g.hp0 = g.lastHp = g.tgStatic ? 100 : 70;      // enough health to practise wrestling and a choke
    return r;
  };

  // a training dummy: stands on its mark, turns to face you, takes the hits (sparring partners use the normal duel AI)
  TG.guard = function(g, dt){
    g.seeing = false; g.cone.visible = false;
    if (!g.tgStatic) return false;
    const isDown = g.down > now;
    play(g.m, 'Idle', 1); if (!isDown) g.m.mixer.update(dt); crouchPose(g.m, 0);
    if (!isDown && !g.react) turnG(g, Math.atan2(P.x - g.x, P.z - g.z), dt*2.5);
    let tilt = isDown ? -Math.PI/2 : 0, lift = isDown ? 0.12 : 0;
    g.m.g.position.set(g.x, 0, g.z); g.m.g.rotation.set(0, g.yaw, 0, 'YXZ'); g.m.g.updateMatrixWorld(true);
    if (g.react){ const r = reactPose(g); tilt = r.tilt; lift = r.lift; }
    g.m.g.position.set(g.x, lift, g.z); g.m.g.rotation.set(tilt, g.yaw, 0, 'YXZ');
    if (g.m.eyes) g.m.eyes.set(isDown ? 0x222831 : 0x7fb8ff);
    return true;
  };

  // ---------- every frame, after the game ----------
  const TEST_MOVE = (location.hash.match(/move=([\d.]+)/) || [])[1], TEST_CAM = (location.hash.match(/cam=(\w+)/) || [])[1];
  const _update = update;
  update = function(dt){
    const r = _update.call(this, dt);
    if (!TG.on || state !== 'play') return r;
    grace = 1e9; meter = 0;
    $("obj").innerHTML = '&gt; Try <span class="b">' + STYLES[TG.style].name + '</span> on the dummies';
    { const sm = $("floorTag").querySelector("small"); if (sm) sm.style.display = "none"; }
    if (window.Duel && Duel.hp < 30){ Duel.hp = 100; toast('Back on your feet - nobody loses in the testing ground'); }
    chase.downUntil = Math.min(chase.downUntil, now + 1.2);
    for (const g of guards){
      g.cone.visible = false;
      const isDown = g.down > now;
      if (g.hp < g.lastHp || (g.hitT || -9) > g.lastHit){ TG.hits++; pop(g, STYLES[TG.style].era === 4 ? 'HIT' : ['HIT', 'HIT!', 'CLEAN'][Math.floor(Math.random()*3)]); renderBar();
        if (STYLES[TG.style].era === 4 && !isDown && ++g.tgShots >= 3){ g.down = now + 2.2; g.react = null; g.atk = null; } }
      g.lastHp = g.hp; g.lastHit = g.hitT || -9;
      if (g.down > now && !g.tgKO){ g.tgKO = true; TG.kos++; pop(g, 'K.O.', true); renderBar(); }
      else if (g.tgKO && g.down <= now){                      // back on his mark, full health
        g.tgKO = false; g.x = g.home_x; g.z = g.home_z; g.hp = g.hp0 || 100; g.lastHp = g.hp; g.tgShots = 0; g.react = null; g.atk = null;
        g.awareUntil = 0; g.notice = 0; g.open = 0; g.stun = 0;
      }
      if (g.tgTag){ const q = new THREE.Vector3(g.x, g.down > now ? 0.7 : 2.25, g.z).project(camera), on = q.z < 1 && Math.abs(q.x) < 1.1 && Math.abs(q.y) < 1.1;
        g.tgTag.style.display = on ? 'block' : 'none'; if (on){ g.tgTag.style.left = ((q.x + 1)/2*innerWidth) + 'px'; g.tgTag.style.top = ((1 - q.y)/2*innerHeight) + 'px'; } }
    }
    if (TEST_MOVE != null && TG.style > 0 && TG.style < 4 && chase.kit && chase.kit.katana){   // screenshot hook: freeze the combo
      const name = STYLES[TG.style].id, f = +TEST_MOVE;
      Weapons.apply(chase, name, f); const w = chase.wset, k = chase.kit.katana;
      k.position.copy(w.pos); k.lookAt(w.pos.x + w.dir.x, w.pos.y + w.dir.y, w.pos.z + w.dir.z); k.visible = true; chase.wset = null;
    }
    if (TEST_CAM){
      const yawC = chase.g.rotation.y, off = {side:[1, 0], front:[0, 1], back:[0, -1]}[TEST_CAM] || [1, 0];
      const fx = Math.sin(yawC), fz = Math.cos(yawC), sx = Math.cos(yawC), sz = -Math.sin(yawC);
      camera.position.set(P.x + (fx*off[1] - sx*off[0])*3.2, 1.35, P.z + (fz*off[1] - sz*off[0])*3.2);
      camera.lookAt(P.x + fx*0.6, 1.05, P.z + fz*0.6);
    }
    return r;
  };

  // ---------- hooks ----------
  const H = location.hash, auto = (H.match(/tg=(\w+)/) || [])[1];
  if (auto) (function wait(){
    if (typeof chase === 'undefined' || !chase || !document.getElementById('btnTG')){ setTimeout(wait, 200); return; }
    const i = Math.max(0, STYLES.findIndex(s => s.id === auto));
    TG.start(i);
    if (/move=|cam=/.test(H)) setTimeout(() => { state = 'play'; $('sys').classList.remove('show'); }, 1500);
    if (/tgtest/.test(H)) setTimeout(() => {
      const out = [];
      try {
        state = 'play'; $('sys').classList.remove('show');
        for (let s = 0; s < STYLES.length; s++){
          TG.set(s); const k = chase.kit;
          if (s >= 1 && s <= 3 && !(k && k.katana && k.bladeKind === STYLES[s].id)) throw new Error('no ' + STYLES[s].id);
          const G2 = s === 4 && window.Gunplay && Gunplay.on(); if (s === 4 && !(k && (G2 ? Gunplay.slots().length === 5 : k.pistol))) throw new Error('no guns');
          for (const q of guards){ q.down = 0; q.tgKO = false; q.hp = q.hp0 || 100; }
          const g = guards[0]; P.set(g.x, 0, g.z + 1.4); yaw = 0; chase.g.rotation.y = Math.PI; let hit0 = TG.hits;
          if (s < 4){ startMove(strikeKind(element), g); for (let f = 0; f < 120; f++) update(1/60); }
          else if (G2){ g.x = P.x; g.z = P.z - 3; for (let f = 0; f < 120; f++){ const v = new THREE.Vector3(g.x, 1.2, g.z).sub(camera.position).normalize(); yaw = Math.atan2(-v.x, -v.z); pitch = Math.asin(v.y); Gunplay.trigger(f > 20, true); update(1/60); } Gunplay.trigger(false, false); }
          else { for (let f = 0; f < 120; f++){ actPress = f % 20 === 0; update(1/60); } }
          if (s >= 1 && s <= 3 && !(MOVES[STYLES[s].id].keys)) throw new Error('fist timeline for ' + STYLES[s].id);
          out.push(`${STYLES[s].id}:hits${TG.hits - hit0}`);
          if (TG.hits === hit0) throw new Error('no hit landed with ' + STYLES[s].id);
        }
        const saved = localStorage.getItem('ninjawrld_floor');
        document.title = 'TG TEST PASS ' + out.join(' ') + ' guards' + guards.length + ' saved' + saved;
      } catch (e){ document.title = 'TG TEST FAIL ' + e.message + ' ' + out.join(' '); console.error(e); }
    }, 3500);
  })();
})();

// JUNGLE GAMES - BATTLE ROYALE: made to be clipped, watched and streamed (Notion: "a format that could literally become an e sport
// and it needs to be very clippable and streamable", 2026-12-29). Loaded last.
//   K             = saves the LAST 15 seconds as an .mp4 (the picture is always being kept, so press it after it happened)
//   WATCH         = once you are out: follow any living player, or fly the camera freely
//   STREAMER MODE = players' names and the room code never appear on the screen
'use strict';
(function(){
const KEEP = 15, FPS = 30, even = v => Math.max(2, Math.floor(v / 2) * 2);
const S = window.STREAM = { streamer:false, clip:null, info:null, load:0 };
const css = document.createElement('style'); css.textContent = `
#watchBar{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:8px;pointer-events:none}
#watchBar .r{display:flex;gap:10px;justify-content:center;align-items:center;pointer-events:auto}
#watchBar button{width:170px;padding:10px 0;border:0;border-radius:12px;background:rgba(0,0,0,.6);color:#fff;font:800 14px system-ui,sans-serif;letter-spacing:1px;cursor:pointer}
#watchBar button.a{width:52px;font-size:20px}#watchBar button.on{background:var(--gold);color:#3a2600}
#wName{width:270px;padding:7px 0;border-radius:12px;background:rgba(0,0,0,.6);text-align:center;font:800 17px system-ui,sans-serif}#wName small{display:block;font-weight:600;font-size:12px;opacity:.8;margin-top:2px}
#watchBar .t{font:600 12px system-ui,sans-serif;opacity:.8;text-shadow:0 1px 4px #000;text-align:center}
body.watching #bottom,body.watching #cross,body.watching #aimtag,body.watching #hint,body.watching .tb{display:none!important}
#streamer{padding:10px 18px;border:0;border-radius:12px;background:rgba(255,255,255,.16);color:#fff;font:800 13px system-ui,sans-serif;letter-spacing:1px;cursor:pointer}#streamer.on{background:var(--gold);color:#3a2600}
body.streamer #fName,body.streamer #fCode{-webkit-text-security:disc}
@media (max-width:700px){#watchBar button{width:128px}#watchBar button.a{width:44px}#wName{width:200px}}`;
document.head.appendChild(css);

// ================================================================ K: the last 15 seconds
// One hardware video encoder keeps the last 15 s in memory; K wraps them in an .mp4. No second recording, no waiting.
const C = { enc:null, cfg:null, buf:[], dec:null, w:0, h:0, next:0, n:0, busy:false, off:TOUCH || SIM || typeof VideoEncoder === 'undefined' };
S.C = C;
async function arm(){
  if (C.busy || C.off) return; C.busy = true; const cv = renderer.domElement, sw = cv.width, sh = cv.height; let cfg = null;
  for (const [codec, hw, top, rate] of [['avc1.64002a', 'prefer-hardware', 1080, 9e6], ['avc1.42e02a', 'prefer-hardware', 1080, 9e6], ['avc1.42e028', 'no-preference', 720, 5e6]]){
    const k = Math.min(1, top / Math.min(sw, sh), 1920 / Math.max(sw, sh)), c = { codec, width:even(sw * k), height:even(sh * k), bitrate:rate, framerate:FPS, latencyMode:'realtime', hardwareAcceleration:hw, avc:{ format:'avc' } };
    try { if ((await VideoEncoder.isConfigSupported(c)).supported){ cfg = c; break; } } catch (e) {}
  }
  if (!cfg){ C.off = true; C.busy = false; return; }                  // no encoder here: K records the next 15 s instead (arena.js)
  disarm(); C.cfg = cfg; C.w = sw; C.h = sh; C.n = 0; C.next = 0;
  const enc = C.enc = new VideoEncoder({ output(chunk, meta){ if (enc !== C.enc) return; if (meta && meta.decoderConfig) C.dec = meta.decoderConfig;
      const d = new Uint8Array(chunk.byteLength); chunk.copyTo(d); C.buf.push({ t:chunk.timestamp, key:chunk.type === 'key', d }); trim(); },
    error(e){ if (enc !== C.enc) return; console.warn('clip recorder', e.message); C.enc = null; if (++C.fails > 3) C.off = true; } });
  enc.configure(cfg); C.busy = false; S.info = cfg;
}
C.fails = 0;
function disarm(){ if (C.enc && C.enc.state !== 'closed') try { C.enc.close(); } catch (e) {} C.enc = null; C.buf = []; C.dec = null; }
function trim(){ const from = C.buf[C.buf.length - 1].t - KEEP * 1e6; let cut = 0; for (let i = 1; i < C.buf.length && C.buf[i].t <= from; i++) if (C.buf[i].key) cut = i; if (cut) C.buf.splice(0, cut); }
function grab(now){
  if (C.off || game.state !== 'play' && !(window.WINNER && WINNER.on && !WINNER.over)){ if (C.enc && !(window.WINNER && WINNER.on)) disarm(); return; } const cv = renderer.domElement;
  if (!C.enc || cv.width !== C.w || cv.height !== C.h){ arm(); return; } if (now < C.next || C.enc.encodeQueueSize > 3) return;
  C.next = Math.max(C.next + 1000 / FPS, now - 1000 / FPS); const t0 = performance.now();
  const f = new VideoFrame(cv, { timestamp:Math.round(now * 1000) }); C.enc.encode(f, { keyFrame:C.n++ % FPS === 0 }); f.close(); S.load = S.load * .98 + (performance.now() - t0) * .02;
}
// ---- the smallest .mp4 that every phone, TikTok and YouTube can read: one H.264 track
const u8 = (...a) => a, u16 = v => [v >> 8 & 255, v & 255], u32 = v => [v >>> 24, v >>> 16 & 255, v >>> 8 & 255, v & 255], str = s => [...s].map(c => c.charCodeAt(0)), zero = n => new Array(n).fill(0);
const box = (type, ...parts) => { let n = 8; for (const p of parts) n += p.length; const o = new Uint8Array(n); o.set(u32(n)); o.set(str(type), 4); let at = 8; for (const p of parts){ o.set(p, at); at += p.length; } return o; };
const MATRIX = [].concat(u32(65536), zero(12), u32(65536), zero(12), u32(1 << 30)), COL = { bt709:1, bt470bg:5, smpte170m:6, 'iec61966-2-1':13, rgb:0 };
function mp4(list, dec, w, h){
  const TS = 90000, t0 = list[0].t, at = list.map(c => Math.round((c.t - t0) * TS / 1e6)), dur = at.map((v, i) => i < at.length - 1 ? Math.max(1, at[i + 1] - v) : TS / FPS), all = dur.reduce((a, b) => a + b, 0), ms = Math.round(all / TS * 1000);
  const runs = []; for (const d of dur){ const l = runs[runs.length - 1]; if (l && l[1] === d) l[0]++; else runs.push([1, d]); } const keys = list.map((c, i) => c.key ? i + 1 : 0).filter(Boolean), cs = dec.colorSpace || {};
  const colr = cs.matrix ? [box('colr', str('nclx'), u16(COL[cs.primaries] ?? 1), u16(COL[cs.transfer] ?? 1), u16(COL[cs.matrix] ?? 1), [cs.fullRange ? 128 : 0])] : [];
  const avcC = box('avcC', new Uint8Array(dec.description.buffer || dec.description, dec.description.byteOffset || 0, dec.description.byteLength));
  const avc1 = box('avc1', zero(6), u16(1), zero(16), u16(w), u16(h), u32(0x480000), u32(0x480000), zero(4), u16(1), zero(32), u16(24), u16(65535), avcC, ...colr);
  const ftyp = box('ftyp', str('isom'), u32(512), str('isomiso2avc1mp41'));
  const moov = where => box('moov', box('mvhd', zero(12), u32(1000), u32(ms), u32(65536), u16(256), zero(10), MATRIX, zero(24), u32(2)),
    box('trak', box('tkhd', u32(3), zero(8), u32(1), zero(4), u32(ms), zero(16), MATRIX, u32(w * 65536), u32(h * 65536)),
      box('mdia', box('mdhd', zero(12), u32(TS), u32(all), u16(0x55c4), zero(2)), box('hdlr', zero(8), str('vide'), zero(12), str('video'), [0]),
        box('minf', box('vmhd', u32(1), zero(8)), box('dinf', box('dref', zero(4), u32(1), box('url ', u32(1)))),
          box('stbl', box('stsd', zero(4), u32(1), avc1), box('stts', zero(4), u32(runs.length), runs.flatMap(r => [...u32(r[0]), ...u32(r[1])])), box('stss', zero(4), u32(keys.length), keys.flatMap(u32)),
            box('stsc', zero(4), u32(1), u32(1), u32(list.length), u32(1)), box('stsz', zero(8), u32(list.length), list.flatMap(c => u32(c.d.length))), box('stco', zero(4), u32(1), u32(where)))))));
  const m = moov(ftyp.length + moov(0).length + 8), data = list.reduce((n, c) => n + c.d.length, 0);
  return new Blob([ftyp, m, new Uint8Array([...u32(data + 8), ...str('mdat')]), ...list.map(c => c.d)], { type:'video/mp4' });
}
S.mp4 = mp4; S.grab = grab; S.clip = () => { const i = C.buf.findIndex(c => c.key); return i < 0 || !C.dec || !C.dec.description ? null : mp4(C.buf.slice(i), C.dec, C.cfg.width, C.cfg.height); };
let tagT = 0; const dot = $('recDot'), say = t => { dot.textContent = t; dot.style.display = 'block'; clearTimeout(tagT); tagT = setTimeout(() => { dot.style.display = 'none'; }, 2200); };
addEventListener('keydown', e => {
  if (e.code !== 'KeyK' || e.repeat || C.off || game.state !== 'play') return;
  const secs = C.buf.length > 1 ? Math.round((C.buf[C.buf.length - 1].t - C.buf[0].t) / 1e6) : 0, b = secs ? S.clip() : null; if (!b) return say('● NOTHING TO CLIP YET');
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'jungle-clip-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.mp4'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  say('● CLIP SAVED · LAST ' + secs + ' S');
});
const frameBase = frame; frame = function(t){ frameBase(t); grab(performance.now()); };

// ================================================================ WATCH: follow anybody, or fly
const W = S.W = { on:false, free:false, who:null, pos:new V3(), yaw:0, pitch:0, idle:9, py:0, pp:0 };
const bar = document.createElement('div'); bar.id = 'watchBar'; bar.className = 'hide';
bar.innerHTML = `<div class="r"><button class="a" id="wPrev" aria-label="Previous player">◀</button><div id="wName"></div><button class="a" id="wNext" aria-label="Next player">▶</button></div>
<div class="r"><button id="wFree">FREE CAMERA</button><button id="wBack">BACK</button></div><div class="t">${TOUCH ? 'Left stick to fly · drag to look around' : '← → next player · F free camera · WASD, Space and Ctrl to fly, Shift faster · K clip'}</div>`;
document.body.appendChild(bar);
const watchBtn = document.createElement('button'); watchBtn.id = 'watch'; watchBtn.className = 'btn ghost hide'; watchBtn.textContent = 'WATCH'; $('again').parentNode.after(watchBtn);
const live = () => ents.filter(e => e.alive && e.state !== 'bus' && e !== player);
function start(){ const l = live(); if (W.on || !player || player.alive || !l.length) return; ARENA.stopCountdown(); W.on = true; W.free = false; W.who = specTarget && specTarget.alive && l.includes(specTarget) ? specTarget : l[0]; W.idle = 9; W.py = player.yaw; W.pp = player.pitch; W.yaw = W.who.yaw; W.pitch = -.2;
  $('end').classList.add('hide'); bar.classList.remove('hide'); document.body.classList.add('watching'); updateLockUI(); }
function stop(showIt){ if (!W.on) return; W.on = false; for (const k in pressed) pressed[k] = false; bar.classList.add('hide'); document.body.classList.remove('watching'); if (window.BRNET) BRNET.watching = false; if (document.pointerLockElement) document.exitPointerLock(); if (showIt) $('end').classList.remove('hide'); updateLockUI(); }
function hop(n){ const l = live(); if (!l.length) return; const i = l.indexOf(W.who); W.who = l[(i + n + l.length) % l.length]; W.free = false; W.idle = 9; W.yaw = W.who.yaw; }
function fly(){ W.free = !W.free; if (W.free){ W.pos.copy(camera.position); const d = camera.getWorldDirection(new V3()); W.yaw = Math.atan2(d.x, d.z); W.pitch = Math.asin(clamp(d.y, -1, 1)); } else { if (!W.who || !W.who.alive) hop(1); W.idle = 9; } }
Object.assign(S, { watch:start, stopWatching:stop, hop, fly });
watchBtn.onclick = start; $('wPrev').onclick = () => hop(-1); $('wNext').onclick = () => hop(1); $('wFree').onclick = fly; $('wBack').onclick = () => stop(true);
addEventListener('keydown', e => { if (!W.on || e.repeat) return; if (e.code === 'ArrowLeft') hop(-1); else if (e.code === 'ArrowRight') hop(1); else if (e.code === 'KeyF') fly(); if (/^(Arrow|Control|Space)/.test(e.code)) e.preventDefault(); });
const camBase = updateCamera; updateCamera = function(dt){
  if (!W.on) return camBase(dt); const dy = player.yaw - W.py, dp = player.pitch - W.pp; W.py = player.yaw; W.pp = player.pitch;   // the mouse and the thumb already turn these two
  if (!W.who || !W.who.alive){ W.dead = (W.dead || 0) + dt; if (W.dead > 1.5 && !W.free){ W.dead = 0; hop(1); } } else W.dead = 0;
  const l = live(); specTarget = W.who && W.who.alive ? W.who : l[0] || W.who; camBase(dt); W.yaw += dy; W.pitch = clamp(W.pitch + dp, -1.45, 1.45); let look, focus;
  if (W.free){
    const f = lookDir(W.yaw, W.pitch), r = rightOf(W.yaw), v = (keys.ShiftLeft || keys.ShiftRight ? 42 : 14) * dt, a = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) + tj.y, b = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + tj.x, c = (keys.Space ? 1 : 0) - (keys.ControlLeft ? 1 : 0);
    W.pos.addScaledVector(f, a * v).addScaledVector(r, b * v); W.pos.y += c * v; const R = Math.hypot(W.pos.x, W.pos.z), top = MAP_R + 60; if (R > top){ W.pos.x *= top / R; W.pos.z *= top / R; }
    W.pos.y = clamp(W.pos.y, Math.max(WATER_Y, terrainH(W.pos.x, W.pos.z)) + .7, 150); look = f; focus = W.pos; camera.position.copy(W.pos);
  } else {
    const e = specTarget; if (!e || !e.pos) return; W.idle = dy || dp ? 0 : W.idle + dt; if (W.idle > 2){ const k = Math.min(1, dt * 3); W.yaw += Math.atan2(Math.sin(e.yaw - W.yaw), Math.cos(e.yaw - W.yaw)) * k; W.pitch += (-.2 - W.pitch) * k; }   // let go of the mouse and it goes back behind them
    look = lookDir(W.yaw, W.pitch); const pv = new V3(e.pos.x, e.pos.y + 1.7, e.pos.z); camera.position.copy(pv).addScaledVector(look, -camClear(pv, look, 6)); const g = terrainH(camera.position.x, camera.position.z) + .95; if (camera.position.y < g) camera.position.y = g; focus = e.pos;
  }
  camera.lookAt(camera.position.x + look.x * 10, camera.position.y + look.y * 10, camera.position.z + look.z * 10); sky.position.copy(camera.position); sun.position.set(focus.x + 40, focus.y + 95, focus.z + 30); sun.target.position.copy(focus);
};
const miniBase = drawMini; drawMini = function(){ miniBase(); if (!W.on) return;
  for (const e of live()){ mctx.fillStyle = EL[e.elem].css; mctx.beginPath(); mctx.arc(w2m(e.pos.x), w2m(e.pos.z), e === W.who && !W.free ? 5 : 3, 0, 6.283); mctx.fill(); if (e === W.who && !W.free){ mctx.strokeStyle = '#fff'; mctx.lineWidth = 1.5; mctx.stroke(); } }
  if (W.free){ mctx.strokeStyle = '#fff'; mctx.lineWidth = 2; mctx.strokeRect(w2m(W.pos.x) - 4, w2m(W.pos.z) - 4, 8, 8); } };
const lockBase = updateLockUI; updateLockUI = function(){ lockBase(); if (W.on) $('lock').classList.add('hide'); };
const hudBase = updateHud; let shown = ''; updateHud = function(dt){ hudBase(dt); if (!W.on) return; const e = W.who, t = W.free ? 'FREE CAMERA' : !e ? '' : EL[e.elem].icon + ' ' + e.name, s = W.free ? live().length + ' left' : !e ? '' : e.alive ? Math.ceil(e.hp) + ' health · ' + Math.ceil(e.shield) + ' shield · ' + e.kills + ' KO' : 'is out';
  if (t + s !== shown){ shown = t + s; $('wName').textContent = t; const q = document.createElement('small'); q.textContent = s; $('wName').appendChild(q); } $('wFree').classList.toggle('on', W.free); };
const endBase = showEnd; showEnd = function(win, k){ if (W.on) stop(false); endBase(win, k); };
const menuBase = showMenu; showMenu = function(){ if (W.on) stop(false); menuBase(); }; const newBase = newMatch; newMatch = function(){ if (W.on) stop(false); newBase(); };
let overT = 0;
setInterval(() => {                                                   // when to offer it, and when it is over
  const N = window.BRNET, end = !$('end').classList.contains('hide'), can = game.state === 'play' && player && !player.alive && !game.over && live().length > 0;
  watchBtn.classList.toggle('hide', !(end && can && $('again').textContent !== 'WATCH')); if (N && N.watching && !W.on && !end) start();
  if (!W.on) return; if (game.state !== 'play') return stop(false); if (end) return stop(false); overT = game.over ? overT + 1 : 0; if (overT > 8) { overT = 0; stop(true); }
}, 250);

// ================================================================ STREAMER MODE: no names, no room code on the screen
const btn = document.createElement('button'); btn.id = 'streamer'; btn.type = 'button'; ($('friends') || $('play')).after(btn);
function setMode(on){ S.streamer = !!on; document.body.classList.toggle('streamer', S.streamer); btn.classList.toggle('on', S.streamer); btn.textContent = 'STREAMER MODE ' + (S.streamer ? 'ON · names and room code hidden' : 'OFF'); btn.setAttribute('aria-pressed', S.streamer); try { if (!HASH) localStorage.setItem('jg_br_streamer', S.streamer ? '1' : ''); } catch (e) {} if (window.BRNET && BRNET.draw) BRNET.draw(); }
S.set = setMode; btn.onclick = () => setMode(!S.streamer); let was = ''; try { was = localStorage.getItem('jg_br_streamer'); } catch (e) {} setMode(was === '1');
let masked = null; const mask = () => { if (!S.streamer || masked === ents || !ents.length) return; masked = ents; ents.forEach((e, i) => { e.name = e === player ? 'You' : 'Player ' + (i + 1); }); feedEl.textContent = ''; };
const stepBase = step; step = function(dt){ mask(); stepBase(dt); };   // after the start message went out, so friends still see each other's real names on their own screens
})();

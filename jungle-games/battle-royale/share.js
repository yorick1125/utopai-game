// JUNGLE GAMES - BATTLE ROYALE: SHARE IT (the designer 2026-12-30: "it has to be easily shareable on social media"). Loaded after stream.js and winner.js.
// The game remembers your best moment by itself: knock-outs in a row, the crown, the win, or whatever you pressed K on. The result screen offers it:
//   SHARE VIDEO    an upright video (1080 x 1920, what TikTok, Reels and Shorts want), already made while you read the result, with the knock-outs counted on it
//   SHARE PICTURE  an upright picture: your winning pose, or the best frame of your moment
// One press opens the computer's own share window. Where there is none, the file lands in Downloads and the text for the post is on the clipboard.
// No music is put in, no other player's name is on it. Nothing leaves the computer by itself.
'use strict';
(function(){
const SECS = 12, AFTER = 2.6, W = 1080, H = 1920, TOP = 400, BOX = 1080, X = window.SHARE = { best:null, video:null, pic:null, state:'', URL:'', stat:{} }, C = STREAM.C;
const now = () => performance.now() * 1000, clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v, back = t => { t = clamp01(t) - 1; return 1 + t * t * (2.6 * t + 1.6); };
let marks = [], wait = null;                                                                              // marks = what happened when; wait = a moment that is still running

// ---------------------------------------------------------------- the best moment
X.mark = (score, title, word) => { const t = now(); marks.push({ t, word }); marks = marks.filter(m => t - m.t < 2e7); if (C.off || !player) return; if (!wait || score >= wait.score) wait = { score, title, at:t }; else wait.at = Math.max(wait.at, t); };
function keep(w){ if (X.best && X.best.score > w.score) return; const b = C.buf, end = now(); let i = 0; for (let k = 0; k < b.length; k++) if (b[k].key && b[k].t <= Math.max(end - SECS * 1e6, 0)) i = k; while (i < b.length && !b[i].key) i++; if (b.length - i < 20 || !C.dec) return; X.best = { score:w.score, title:w.title, list:b.slice(i), dec:C.dec, cfg:C.cfg, marks:marks.filter(m => m.t >= b[i].t), peak:w.at }; X.video = null; }
X.flush = () => { if (wait){ const w = wait; wait = null; keep(w); } };
const st0 = step; step = function(dt){ st0(dt); if (wait && now() - wait.at > AFTER * 1e6) X.flush(); };
const kill0 = kill; kill = function(v, k, elem){ const alive = v.alive, held = BRFUN.crown === v; kill0(v, k, elem); if (!alive || v.alive || SIM || DEMO) return;
  if (k === player && v !== player){ const n = BRFUN.multi; X.mark(n * 10 + player.kills * .1, n > 1 ? n + ' KNOCK-OUTS IN A ROW' : 'KNOCK-OUT', held ? 'CROWN TAKEN' : n > 1 ? 'x' + n : 'KO'); } if (v === player) X.mark(1, 'SO CLOSE', ''); };
const won0 = onWinner; onWinner = function(w){ won0(w); if (w === player && !SIM && !DEMO){ X.mark(500, 'VICTORY', 'VICTORY'); wait.at += 2.2e6; } };
addEventListener('keydown', e => { if (e.code === 'KeyK' && !e.repeat && game.state === 'play' && !C.off && C.buf.length > 40){ const w = { score:900, title:'WATCH THIS', at:now() }; keep(w); } });
const new0 = newMatch; newMatch = function(){ new0(); marks = []; wait = null; X.best = X.video = X.pic = null; X.state = ''; draw(); };

// ---------------------------------------------------------------- the upright page round the picture
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }; let page = null, tiny = null, mid = null;
const FONT = 'Rubik,"Arial Black",system-ui,sans-serif', words = (g, t, y, size, col, k = 1) => { g.save(); g.translate(W / 2, y); g.scale(k, k); g.font = `900 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(t).width; if (w > W - 90) g.scale((W - 90) / w, (W - 90) / w); g.lineJoin = 'round'; g.lineWidth = size * .20; g.strokeStyle = 'rgba(8,22,14,.88)'; g.strokeText(t, 0, 0); g.fillStyle = col; g.fillText(t, 0, 0); g.restore(); };
function sheet(src, sw, sh, full){
  if (!page){ page = mk(W, H); tiny = mk(27, 48); mid = mk(135, 240); } const g = page.getContext('2d', { alpha:false }), a = tiny.getContext('2d'), b = mid.getContext('2d'); g.imageSmoothingEnabled = a.imageSmoothingEnabled = b.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  if (full){ g.drawImage(src, 0, 0, W, H); return g; } const nw = Math.min(sw, sh * W / H), nh = nw * H / W; a.drawImage(src, (sw - nw) / 2, (sh - nh) / 2, nw, nh, 0, 0, 27, 48); b.filter = 'blur(7px)'; b.drawImage(tiny, -8, -14, 151, 268); b.filter = 'none'; g.drawImage(mid, 0, 0, W, H); g.fillStyle = 'rgba(4,14,8,.34)'; g.fillRect(0, 0, W, H);
  const q = Math.min(sw, sh); g.drawImage(src, (sw - q) / 2, (sh - q) / 2, q, q, 0, TOP, BOX, BOX); g.fillStyle = '#ffd34a'; g.fillRect(0, TOP - 6, W, 6); g.fillRect(0, TOP + BOX, W, 6); return g; }
const me = () => STREAM.streamer || !player || player.name === 'You' ? '' : player.name;
let last = ''; const stats = () => { if (player){ const k = player.kills; last = [k ? k + ' KO' : '', me()].filter(Boolean).join('  ·  '); } return last; };   // the video is still being made when you go back to the title: nobody is playing then
function letters(g, m, t){ words(g, 'JUNGLE GAMES', 235, 128, '#ffd34a'); let l = null; for (const x of m.marks) if (x.word && x.t <= t && t - x.t < 1.9e6) l = x; const y = TOP + BOX + 125; if (l){ const s = (t - l.t) / 1e6; words(g, l.word, y, 150, l.word === 'VICTORY' ? '#7cc4ff' : '#fff', .4 + .6 * back(s / .22)); } else words(g, m.title, y, 92, '#fff'); words(g, X.line || stats(), y + 112, 50, '#d9f7c8'); }

// ---------------------------------------------------------------- the video: unpack, lay out, pack again. A few seconds for twelve
async function make(m){
  if (typeof VideoDecoder === 'undefined') return null; let cfg = null; for (const [codec, hw] of [['avc1.64002a', 'prefer-hardware'], ['avc1.640028', 'no-preference'], ['avc1.42e028', 'no-preference']]){ const c = { codec, width:W, height:H, bitrate:1e7, framerate:30, hardwareAcceleration:hw, avc:{ format:'avc' } }; try { if ((await VideoEncoder.isConfigSupported(c)).supported){ cfg = c; break; } } catch (e) {} } if (!cfg) return null;
  const list = [], t0 = performance.now(); let dec = null, err = null, n = 0; const enc = new VideoEncoder({ output(c, meta){ if (meta && meta.decoderConfig) dec = meta.decoderConfig; const d = new Uint8Array(c.byteLength); c.copyTo(d); list.push({ t:c.timestamp, key:c.type === 'key', d }); }, error(e){ err = e; } }); enc.configure(cfg);
  const ready = [], dcd = new VideoDecoder({ output(f){ ready.push(f); }, error(e){ err = e; } }); dcd.configure({ codec:m.dec.codec, description:m.dec.description, codedWidth:m.dec.codedWidth, codedHeight:m.dec.codedHeight });
  const lay = () => { while (ready.length){ const f = ready.shift(), t = f.timestamp; letters(sheet(f, f.displayWidth, f.displayHeight), m, t); f.close(); const o = new VideoFrame(page, { timestamp:t }); enc.encode(o, { keyFrame:n++ % 60 === 0 }); o.close(); } }, rest = () => new Promise(r => setTimeout(r, 0));
  for (const c of m.list){ if (err || X.best !== m) break; dcd.decode(new EncodedVideoChunk({ type:c.key ? 'key' : 'delta', timestamp:c.t, data:c.d })); while ((dcd.decodeQueueSize > 4 || enc.encodeQueueSize > 4) && !err){ await rest(); lay(); } lay(); X.done = n / m.list.length; }
  if (!err && X.best === m){ await dcd.flush(); lay(); await enc.flush(); } for (const f of ready) f.close(); try { dcd.close(); enc.close(); } catch (e) {} if (err || X.best !== m || !dec || !list.length) { if (err) console.warn('share video', err.message); return null; } X.stat = { frames:n, ms:Math.round(performance.now() - t0) }; return STREAM.mp4(list, dec, W, H); }

// ---------------------------------------------------------------- the picture
async function photo(){
  if (WINNER.on){ const s = renderer.getSize(new THREE.Vector2()), pr = renderer.getPixelRatio(), as = camera.aspect, fv = camera.fov, p = camera.position.clone(), q = camera.quaternion.clone(); let g; try { renderer.setPixelRatio(1); renderer.setSize(W, H, false); camera.aspect = W / H; camera.fov = 46; const a = WINNER.face + .12, d = 3.35; camera.position.set(WINNER.at.x + Math.sin(a) * d, WINNER.at.y + .95, WINNER.at.z + Math.cos(a) * d); camera.lookAt(WINNER.at.x, WINNER.at.y + 1.06, WINNER.at.z); camera.updateProjectionMatrix(); renderer.render(scene, camera); g = sheet(renderer.domElement, W, H, true); }
      finally { renderer.setPixelRatio(pr); renderer.setSize(s.x, s.y, false); camera.aspect = as; camera.fov = fv; camera.position.copy(p); camera.quaternion.copy(q); camera.updateProjectionMatrix(); renderer.render(scene, camera); }
    const f = g.createLinearGradient(0, 1180, 0, H); f.addColorStop(0, 'rgba(4,16,40,0)'); f.addColorStop(1, 'rgba(4,16,40,.82)'); g.fillStyle = f; g.fillRect(0, 1180, W, H - 1180); words(g, 'JUNGLE GAMES', 175, 122, '#ffd34a'); words(g, 'VICTORY', 1480, 190, '#fff'); words(g, '#1 OF ' + ents.length, 1622, 78, '#7cc4ff'); words(g, stats(), 1716, 54, '#d9f7c8'); return blob(); }
  const m = X.best; if (!m) return null; const f = await frameAt(m, m.peak + 1.2e5); if (!f) return null; letters(sheet(f, f.displayWidth, f.displayHeight), Object.assign({}, m, { marks:[] }), 0); f.close(); return blob(); }
const blob = () => new Promise(r => page.toBlob(r, 'image/jpeg', .93));
async function frameAt(m, t){ if (typeof VideoDecoder === 'undefined') return null; let last = null; const d = new VideoDecoder({ output(f){ if (!last || f.timestamp <= t){ if (last) last.close(); last = f; } else f.close(); }, error(){} }); d.configure({ codec:m.dec.codec, description:m.dec.description, codedWidth:m.dec.codedWidth, codedHeight:m.dec.codedHeight }); let k = 0; m.list.forEach((c, i) => { if (c.key && c.t <= t) k = i; }); for (let i = k; i < m.list.length && (i === k || m.list[i].t <= t); i++) d.decode(new EncodedVideoChunk({ type:m.list[i].key ? 'key' : 'delta', timestamp:m.list[i].t, data:m.list[i].d })); try { await d.flush(); d.close(); } catch (e) {} return last; }

// ---------------------------------------------------------------- the two buttons
const css = document.createElement('style'); css.textContent = `#share{display:flex;gap:12px;justify-content:center;margin:14px 0 2px}#share .btn{min-width:210px;background:linear-gradient(#54c8ff,#1f6df0);color:#fff;box-shadow:0 5px 0 #143f96}#share .btn:disabled{opacity:.55;cursor:default}#shareSay{min-height:20px;text-align:center;font:600 14px Rubik,system-ui,sans-serif;opacity:.9}`; document.head.appendChild(css);
const box = document.createElement('div'); box.id = 'share'; box.innerHTML = '<button class="btn" id="shVideo" type="button">SHARE VIDEO</button><button class="btn" id="shPic" type="button">SHARE PICTURE</button>'; const say = document.createElement('div'); say.id = 'shareSay'; $('endStats').after(box, say); const bv = $('shVideo'), bp = $('shPic');
function draw(){ bv.style.display = X.best ? '' : 'none'; bv.disabled = !X.video; bv.textContent = X.video ? 'SHARE VIDEO' : 'MAKING THE VIDEO ' + Math.round((X.done || 0) * 100) + '%'; bp.style.display = X.best || WINNER.on ? '' : 'none'; if (X.state !== say.textContent) say.textContent = X.state; }
X.text = () => { const w = WINNER.on, k = player ? player.kills : 0; return (w ? `#1 of ${ents.length} in Jungle Games` + (k ? ` with ${k} knock-out${k > 1 ? 's' : ''}` : '') : k > 1 ? `${k} knock-outs in one round of Jungle Games` : 'I was THIS close in Jungle Games') + ' #junglegames #gaming' + (X.URL ? ' ' + X.URL : ''); };
async function send(b, ext){ if (!b) return; const name = 'jungle-games-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + ext, file = new File([b], name, { type:b.type }), text = X.text(); X.sent = { name, size:b.size, text };
  try { if (navigator.canShare && navigator.canShare({ files:[file] })){ await navigator.share({ files:[file], text }); X.state = 'Shared'; draw(); return; } } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); let c = false; try { await navigator.clipboard.writeText(text); c = true; } catch (e) {} X.state = 'Saved in your Downloads' + (c ? ', and the text for the post is copied' : ''); draw(); }
box.addEventListener('pointerenter', () => ARENA.stopCountdown()); box.addEventListener('focusin', () => ARENA.stopCountdown());   // whoever goes for these buttons is not pulled into the next match
bv.onclick = () => send(X.video, '.mp4'); bp.onclick = async () => { bp.disabled = true; try { send(await photo(), '.jpg'); } finally { bp.disabled = false; } };
let busy = null; async function prepare(){ X.flush(); const m = X.best; draw(); if (!m || X.video || busy === m) return; busy = m; X.done = 0; X.line = stats(); const timer = setInterval(draw, 200); try { const v = await make(m); if (X.best === m){ X.video = v; if (!v) X.best = null; } } finally { clearInterval(timer); if (busy === m) busy = null; draw(); } }
X.prepare = prepare; X.photo = photo; const end0 = showEnd; showEnd = function(win, k){ end0(win, k); X.state = ''; prepare(); };
draw();
})();

// The landing page (index.html): counters + checkout, the little playable game on the first screen, the treehouse
// slider and the breakable labels. Art in media/v2/ is exported from the game itself (scripts/canopy.gd, prey.gd, toe_stage.gd).
{
// ---------- counters + checkout (anonymous, no cookies) ----------
const SITE_ENDPOINT = 'https://wkjmqtanrbowngbsfqlw.supabase.co/functions/v1/track';
const TRACK_OFF = !SITE_ENDPOINT || navigator.webdriver || location.protocol === 'file:';
const siteTrack = (e, target) => {
  if (TRACK_OFF) return;
  const body = JSON.stringify({ g: 'site', e, ed: target || 'page', v: '1', p: 'web', d: 0 });
  // text/plain on purpose: a JSON-typed beacon needs a CORS preflight, which beacons fail, so it was silently dropped.
  try { navigator.sendBeacon(SITE_ENDPOINT, new Blob([body], { type: 'text/plain' })) || fetch(SITE_ENDPOINT, { method: 'POST', body, keepalive: true }); } catch (_) {}
};
const store = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch (_) { return null; } };
try {
  if (!sessionStorage.getItem('utopai_visit')) {
    sessionStorage.setItem('utopai_visit', '1');
    siteTrack('visit', new URLSearchParams(location.search).get('ref') === 'share' ? (utopaiSource(), 'share') : 'src-' + utopaiSource());
  }
} catch (_) {}
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const found = $('#found');
if (store('utopai_found')) found.hidden = true;
found.querySelectorAll('button').forEach(b => b.onclick = () => { siteTrack('found', 'src-' + b.dataset.src); store('utopai_found', '1'); found.textContent = 'Thank you!'; });

// Instagram / TikTok in-app browsers block Apple Pay: on an iPhone hand the checkout to Safari (iOS 17+), else same tab.
const IN_APP = /Instagram|FBAN|FBAV|FB_IAB|musical_ly|TikTok|BytedanceWebview/i.test(navigator.userAgent);
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
$('#buyToe').addEventListener('click', ev => {
  if (!(IN_APP && IOS)) return;
  const url = ev.currentTarget.href; ev.preventDefault();
  let left = false; const mark = () => { left = true; };
  document.addEventListener('visibilitychange', mark, { once: true }); addEventListener('pagehide', mark, { once: true });
  location.href = 'x-safari-' + url;
  setTimeout(() => { if (!left) location.href = url; }, 1500);
});
const TARGETS = [['play/chase.html', 'chase'], ['play/darwins-garden.html', 'darwins-garden'], ['buy.stripe.com', 'theory-of-everything'],
  ['tiktok.com', 'devlog'], ['yorick1125.itch.io', 'developer']];
document.addEventListener('click', ev => {
  const a = ev.target.closest('a[href]'); if (!a) return;
  const hit = TARGETS.find(([k]) => a.href.includes(k)); if (hit) siteTrack('click', hit[1]);
});

// ---------- sound: only after a tap, soft, with a mute button ----------
const CALM = matchMedia('(prefers-reduced-motion:reduce)').matches;
let ac = null, muted = store('utopai_mute') === '1';
const paintSound = () => {
  $('#wav').style.display = muted ? 'none' : ''; $('#mut').style.display = muted ? '' : 'none';
  $('#snd').setAttribute('aria-pressed', String(!muted));
};
$('#snd').onclick = () => { muted = !muted; store('utopai_mute', muted ? '1' : '0'); paintSound(); };
paintSound();
const tone = (f, len = .16, vol = .05, type = 'triangle', to = f) => {
  if (muted || !ac || navigator.webdriver) return;
  const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime;
  o.type = type; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(to, n + len);
  g.gain.setValueAtTime(vol, n); g.gain.exponentialRampToValueAtTime(.0001, n + len);
  o.connect(g).connect(ac.destination); o.start(n); o.stop(n + len);
};
const wake = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (_) {} };
const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
const chord = (root, notes) => notes.forEach((s, i) => setTimeout(() => tone(root * Math.pow(2, s / 12), .3, .045), i * 80));

// ---------- the little game: the real painted jungle, the real Chase ----------
const cv = $('#game'), cx = cv.getContext('2d'), hint = $('#hint'), A = {};
let W = 0, H = 0, D = 1, G = 0, live = false, seen = true, last = 0;
const ready = Promise.all(['j0', 'j1', 'j2', 'soil', 'chase', 'ouch', 'goat', 'rock', 'stump'].map(n => new Promise(r => {
  const i = new Image(); i.onload = i.onerror = r; i.src = 'media/v2/' + n + '.webp'; A[n] = i; })));
const size = () => {
  const r = cv.getBoundingClientRect(); D = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height;
  G = H * (W > 859 ? .70 : .665); cv.width = Math.round(W * D); cv.height = Math.round(H * D);
};
let t = 0, dist = 0, y = 0, vy = 0, jumps = 0, hurt = 0, seeds = 0, played = false, spin = 0, next = .9, pop = 0, goatY = 0, goatV = 0, squash = 0, combo = 0, praised = false;
let things = [], bits = [];
const U = () => Math.min(H, 900) / 844;                        // one size unit, so it feels the same on every screen
const speed = () => (played ? 300 + Math.min(seeds, 30) * 4 : 285) * U();
const heroX = () => W * (W > 859 ? .30 : .2);
const goatX = () => heroX() + Math.min(W * .48, 330 * U());
const jump = user => {
  if (user && !played) { played = true; hint.classList.add('off'); }
  if (hurt > .55 || jumps >= 2) return;
  vy = (jumps ? -720 : -820) * U(); spin = jumps ? 1 : 0; jumps++; squash = -1;
  for (let i = 0; i < 6; i++) bits.push({ x: heroX() - 10 + Math.random() * 20, y: G + y, vx: -60 - Math.random() * 120, vy: -Math.random() * 90, l: .4, c: '#d4f763', s: 4 });
  if (user) tone(jumps > 1 ? 420 : 300, .16, .035, 'sine', jumps > 1 ? 820 : 620);
};
const spawn = () => {
  const x = W + 120, u = U(), k = Math.random() < .5 ? 'rock' : 'stump', h = (k === 'rock' ? 46 : 52) * u;
  things.push({ k, x, w: h * (k === 'rock' ? 1.54 : 1.33), h });
  for (let i = 0; i < 5; i++) { const a = i / 2 - 1; things.push({ k: 'seed', x: x + a * 115 * u + 12, y: -(168 - 78 * a * a) * u }); }
  next = 1.6 + Math.random() * .6;
};
const step = dt => {
  t += dt; const u = U(), v = speed() * (hurt > 0 ? .45 : 1), hx = heroX(), gx = goatX(); dist += v * dt;
  next -= dt; if (next < 0) spawn();
  vy += 2350 * u * dt; y += vy * dt;
  if (y >= 0) { if (jumps) squash = 1; y = 0; vy = 0; jumps = 0; spin = 0; }
  if (spin > 0) spin = Math.max(0, spin - dt * 2.3);
  squash *= Math.pow(.0004, dt); hurt = Math.max(0, hurt - dt); pop = Math.max(0, pop - dt * 4);
  goatV += 2350 * u * dt; goatY = Math.min(0, goatY + goatV * dt);
  for (const o of things) {
    o.x -= v * dt;
    if (o.k !== 'seed') {
      if (goatY === 0 && o.x > gx && o.x - gx < 95 * u) goatV = -740 * u;
      if (!played && y === 0 && o.x > hx && o.x - hx < 98 * u) jump(false);
      if (!o.hit && hurt <= 0 && Math.abs(o.x - hx) < o.w * .32 + 14 * u && y > -o.h * .7) {
        o.hit = true; hurt = .9; vy = -430 * u; jumps = 2; spin = 0; combo = 0;
        const lost = Math.min(seeds, 3); seeds -= lost; if (played) tone(190, .3, .05, 'square', 70);
        for (let i = 0; i < 5 + lost * 4; i++) bits.push({ x: hx, y: G + y - 50 * u, vx: -160 + Math.random() * 380, vy: -200 - Math.random() * 260, l: .9, c: i % 2 ? '#ffd45e' : '#c9846a', s: 6 });
      }
    } else if (!o.got && Math.abs(o.x - hx) < 42 * u && Math.abs(o.y - (y - 62 * u)) < 70 * u) {
      o.got = true;
      if (played) { seeds++; pop = 1; tone(SCALE[Math.min(combo++, 8)], .2, .045); }
      for (let i = 0; i < 7; i++) bits.push({ x: o.x, y: G + o.y, vx: -170 + Math.random() * 300, vy: -180 + Math.random() * 260, l: .5, c: i % 2 ? '#fff6b8' : '#ffd45e', s: 5 });
      if (seeds === 12 && !praised) {
        praised = true; const c = $('#cta'); c.textContent = 'Keep running'; chord(523, [0, 4, 7, 12]);
        c.animate([{ scale: 1 }, { scale: 1.09 }, { scale: 1 }], { duration: 420, iterations: 2 });
      }
    }
  }
  things = things.filter(o => o.x > -90 && !o.got);
  for (const b of bits) { b.l -= dt; b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt; }
  bits = bits.filter(b => b.l > 0);
};
const glow = (x, yy, r, rgb, a) => {
  const g = cx.createRadialGradient(x, yy, 0, x, yy, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
  cx.fillStyle = g; cx.fillRect(x - r, yy - r, r * 2, r * 2);
};
const layer = (img, top, h, par, alpha) => {
  if (!img.width) return; const w = Math.round(h * img.width / img.height); cx.globalAlpha = alpha;
  for (let x = -((dist * par) % w); x < W; x += w) cx.drawImage(img, Math.floor(x), top, w + 1, h);
  cx.globalAlpha = 1;
};
const down = (y0, y1, a, b) => { const g = cx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); cx.fillStyle = g; cx.fillRect(0, y0, W, y1 - y0); };
const oval = (x, yy, rx, ry, c) => { cx.fillStyle = c; cx.beginPath(); cx.ellipse(x, yy, rx, ry, 0, 0, 7); cx.fill(); };
const draw = () => {
  cx.setTransform(D, 0, 0, D, 0, 0); cx.imageSmoothingEnabled = false;
  const u = U(), hx = heroX(), gx = goatX(), L = G * 1.045, sx = W * .6, sy = G * .42;
  down(0, L * .45, '#3a9089', '#eef2a6'); down(L * .45, L, '#eef2a6', '#116461');
  layer(A.j0, 0, L, .10, .63); glow(sx, sy, Math.max(W * .6, G * .7), '243,255,176', .62);
  layer(A.j1, 0, L, .26, .92); glow(sx, sy, G * .45, '255,247,180', .55);
  for (let i = 0; i < 7; i++) {                                // sun shafts
    const x = ((i * 163) % 900) / 900 * W * 1.4 + Math.sin(t * .3 + i * 4) * 14, w = [14, 40, 90, 22, 60][i % 5] * u, b = L * .45;
    const g = cx.createLinearGradient(0, 0, 0, L * .95); g.addColorStop(0, 'rgba(255,250,190,.22)'); g.addColorStop(1, 'rgba(255,250,190,0)');
    cx.fillStyle = g; cx.beginPath(); cx.moveTo(x, 0); cx.lineTo(x + w, 0); cx.lineTo(x + w * 1.8 - b, L * .95); cx.lineTo(x - b, L * .95); cx.fill();
  }
  layer(A.j2, 0, L, .44, 1);
  down(0, G * .62, 'rgba(12,16,44,.88)', 'rgba(12,26,52,0)');
  for (let i = 0; i < 16; i++) {                               // fireflies
    const s = W + 40, x = (((i * 97 - dist * .3 + Math.sin(t + i) * 20) % s) + s) % s - 20, yy = G * (.5 + .46 * (i * 37 % 100) / 100) + Math.sin(t * 1.3 + i * 2) * 12;
    cx.fillStyle = `rgba(255,246,150,${.4 + .35 * Math.sin(t * 3 + i)})`; cx.fillRect(x, yy, 4, 4);
  }
  const sh = Math.max(H - G + 4, 250 * u), sw = sh * 360 / 126;
  cx.fillStyle = '#1a152a'; cx.fillRect(0, G, W, H - G);
  if (A.soil.width) for (let x = -(dist % sw); x < W; x += sw) cx.drawImage(A.soil, Math.floor(x), G - 4, Math.ceil(sw) + 1, sh);
  down(G + 24, H, 'rgba(26,21,42,0)', 'rgba(26,21,42,1)');
  for (const o of things) {
    if (o.k === 'seed') {
      const yy = G + o.y + Math.sin(t * 6 + o.x * .02) * 3, s = 9 * u;
      glow(o.x, yy, 26 * u, '255,226,122', .6); oval(o.x, yy, s + 2.5, s * 1.3 + 2.5, '#8a4b1c'); oval(o.x, yy, s, s * 1.3, '#ffc83d');
      cx.fillStyle = '#fff7c2'; cx.fillRect(o.x - s * .5, yy - s * .7, s * .45, s * .7);
    } else { oval(o.x, G + 4, o.w * .55, 6 * u, 'rgba(12,20,40,.5)'); if (A[o.k].width) cx.drawImage(A[o.k], o.x - o.w / 2, G - o.h + 5, o.w, o.h); }
  }
  cx.imageSmoothingEnabled = true;
  const gh = 92 * u, gw = gh * 150 / 105; oval(gx, G + 4, 40 * u, 6 * u, 'rgba(12,20,40,.42)');
  if (A.goat.width) cx.drawImage(A.goat, (goatY < 0 ? 8 : Math.floor(t * 26) % 8) * 150, 0, 150, A.goat.height, gx - gw / 2, G + goatY - gh * .9 + 3, gw, gh);
  oval(hx, G + 4, 34 * u, 6 * u, `rgba(12,20,40,${Math.max(.12, .5 + y / 500)})`);
  const ch = 178 * u, sq = squash * .12; cx.save(); cx.translate(hx, G + y + 3);   // Chase: 200 px cells, feet at 90.5%
  if (spin > 0) { cx.translate(0, -ch * .42); cx.rotate((1 - spin) * Math.PI * 2); cx.translate(0, ch * .42); }
  else cx.rotate(y < 0 ? Math.max(-.2, Math.min(.2, vy / 4200)) : .05);
  cx.scale(1 + sq, 1 - sq);
  const im = hurt > 0 ? A.ouch : A.chase, fr = hurt > 0 ? 0 : y < 0 ? 3 : 2 + Math.floor(t * 11) % 4;
  if (im.width && !(hurt > 0 && Math.floor(t * 20) % 3 === 0)) cx.drawImage(im, fr * 200, 0, 200, 200, -ch / 2, -ch * .905, ch, ch);
  cx.restore();
  for (const b of bits) { cx.globalAlpha = Math.min(1, b.l * 3); cx.fillStyle = b.c; cx.fillRect(b.x, b.y, b.s, b.s); } cx.globalAlpha = 1;
  if (played) {
    const s = seeds + (seeds === 1 ? ' seed' : ' seeds'); cx.font = `600 ${(26 + pop * 8) * u}px Pixelify, monospace`; cx.textAlign = 'center';
    cx.lineWidth = 6; cx.lineJoin = 'round'; cx.strokeStyle = '#33160f'; cx.strokeText(s, W / 2, G + 50 * u); cx.fillStyle = '#ffd45e'; cx.fillText(s, W / 2, G + 50 * u);
  }
};
const frame = n => {
  if (!live) return; const dt = Math.min(.033, Math.max(0, (n - last) / 1000)); last = n;
  if (!CALM || played) step(dt); draw(); requestAnimationFrame(frame);
};
const run = () => { const on = seen && !document.hidden; if (on && !live) { live = true; last = performance.now(); requestAnimationFrame(frame); } else if (!on) live = false; };
size(); ready.then(() => { size(); draw(); run(); });
addEventListener('resize', () => { size(); draw(); });
new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; bar(); run(); }, { threshold: .12 }).observe($('#hero'));
const near = new Set();                                         // the floating button steps aside when a section has its own
const bar = () => $('#bar').classList.toggle('on', !seen && !near.size);
const own = new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? near.add(e.target) : near.delete(e.target)); bar(); });
$$('.way .btn, .sys, .buy .btn, #end .btn, .row').forEach(b => own.observe(b));
document.addEventListener('visibilitychange', run);
cv.addEventListener('pointerdown', () => { wake(); jump(true); });
addEventListener('keydown', e => {
  if ((e.code !== 'Space' && e.code !== 'ArrowUp') || scrollY > 80 || e.target.closest('a,button,input')) return;
  e.preventDefault(); if (!e.repeat) { wake(); jump(true); }
});
if (matchMedia('(hover:hover) and (pointer:fine)').matches) hint.textContent = 'Space or click to jump';

// ---------- the three walk ----------
const kids = $$('.kid i');
if (!CALM) { let f = 0; setInterval(() => { if (document.hidden) return; f++; kids.forEach((k, i) => k.style.backgroundPosition = (2 + (f + i) % 4) / 7 * 100 + '% 0'); }, 150); }

// ---------- clips load and play only when they are on screen ----------
const vids = new IntersectionObserver(es => es.forEach(({ target: v, isIntersecting: on }) => {
  if (on) { if (!v.src) v.src = v.dataset.src; if (!CALM) v.play().catch(() => {}); else v.controls = true; } else v.pause();
}), { rootMargin: '120px' });
$$('video').forEach(v => vids.observe(v));

// ---------- the house: 19 pictures, one per skill, in the game's own order ----------
const SKILLS = ['Floor', 'Drywall', 'Painting', 'Doors and windows', 'Solar roof', 'Garden', 'Plumbing', 'Electricity', 'Ventilation', 'Fridge', 'Stove', 'Gym', 'Truck', 'Boat and dock', 'Computer', 'Rocket', 'AI', 'Robot'];
const RANKS = [[0, 'E', 'Kid With a Hammer', '#b9c1cc'], [3, 'D', 'Apprentice', '#6fd26b'], [7, 'C', 'Handyman', '#4fd8ff'], [11, 'B', 'Craftsman', '#c08bff'], [15, 'A', 'Master Builder', '#ff9f1a'], [18, 'S', 'Architect of Everything', '#ffd36b']];
const box = $('#house'), lvl = $('#lvl'), rankEl = $('#rank'), stages = [];
let shown = 0, rank = 'E', touched = false;
rankEl.style.color = RANKS[0][3];
const loadHouse = () => {
  if (stages.length) return; stages[0] = box.firstElementChild;
  for (let i = 1; i < 19; i++) { const im = new Image(); im.alt = ''; im.style.visibility = 'hidden'; im.src = 'media/v2/house_' + String(i).padStart(2, '0') + '.webp'; box.append(im); stages[i] = im; }
};
const setHouse = n => {
  lvl.style.setProperty('--v', n / 18 * 100 + '%'); if (n === shown) return;
  stages.forEach((s, i) => s.style.visibility = i === n || (i === shown && !stages[n].complete) ? 'visible' : 'hidden');
  const r = [...RANKS].reverse().find(q => n >= q[0]);
  $('#skill').textContent = n ? `Learned: ${SKILLS[n - 1]} (${n} of 18)` : '0 of 18 skills'; $('#who').textContent = r[2]; rankEl.textContent = r[1]; rankEl.style.color = r[3];
  if (touched && n > shown) tone(392 * Math.pow(2, n / 12), .16, .03);
  if (r[1] !== rank) {
    if (n > shown) { rankEl.classList.remove('up'); void rankEl.offsetWidth; rankEl.classList.add('up'); if (touched) chord(440, [0, 4, 7, 12]); }
    rank = r[1];
  }
  shown = n;
};
lvl.addEventListener('pointerdown', () => { touched = true; wake(); });
lvl.addEventListener('input', () => { touched = true; loadHouse(); setHouse(+lvl.value); });
new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { loadHouse(); o.disconnect(); } }, { rootMargin: '900px' }).observe(box);
new IntersectionObserver((e, o) => {                           // shows itself once: builds up to 6, then it's your turn
  if (!e[0].isIntersecting) return; o.disconnect(); if (CALM) return; loadHouse(); let n = 0;
  const id = setInterval(() => { if (touched || n >= 6) return clearInterval(id); n++; lvl.value = n; setHouse(n); }, 260);
}, { threshold: .6 }).observe(box);

// ---------- break the labels ----------
let broken = 0;
$$('.tag').forEach(b => b.onclick = () => {
  wake(); const p = b.parentElement, at = b.offsetTop; b.remove(); p.classList.add('free');
  tone(900, .2, .05, 'square', 160); setTimeout(() => tone(784, .5, .05), 140);
  if (!CALM) for (let i = 0; i < 9; i++) {
    const s = document.createElement('span'), c = i % 3 - 1, r = () => Math.random() - .5; s.className = 'shard';
    s.style.cssText = `left:${10 + i % 3 * 32}px;top:${at + (i / 3 | 0) * 14}px;background:${i < 3 ? '#d4363c' : '#fff3df'}`; p.append(s);
    s.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${c * 80 + r() * 40}px,${-40 + r() * 60}px) rotate(${r() * 400}deg)`, opacity: 1, offset: .4 },
      { transform: `translate(${c * 120}px,190px) rotate(${r() * 900}deg)`, opacity: 0 }], { duration: 950, easing: 'ease-out' }).onfinish = () => s.remove();
  }
  if (++broken === 2) $('#lab').textContent = 'There. They have names. So do you.';
});
}

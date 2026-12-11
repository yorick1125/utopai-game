// The moment after buying Theory of Everything (Yorick 2026-12-10: "as soon as a purchase hits, a rush of endorphins").
// site_games.mjs copies this to play/toe-party.js. The play page calls toeParty() ONCE per purchase, and only after toe-play
// confirmed with Stripe that it is PAID. Anticipation -> burst -> a warm thank-you -> PLAY. Mirrored on the centre line.
// No strobing (one soft bloom), honours prefers-reduced-motion, all sound synthesised, always skippable. Resolves on PLAY.
window.toeParty = function () {
  return new Promise((resolve) => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const el = document.createElement('div'); el.id = 'toe-party';
    el.innerHTML = `<style>
#toe-party{position:fixed;inset:0;z-index:50;overflow:hidden;background:#140a26;color:#fff;font-family:"Segoe UI",Arial,sans-serif;text-align:center;transition:opacity .5s;user-select:none;-webkit-user-select:none}
#toe-party canvas{position:absolute;inset:0;width:100%;height:100%}
#toe-party .tp{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:clamp(8px,1.8vh,18px);padding:18px;pointer-events:none}
#toe-party .tp>*{opacity:0}
#toe-party.go .tp>*{animation:tpIn .6s cubic-bezier(.2,1.5,.4,1) both}
#toe-party h1{margin:0;font-size:clamp(50px,13vmin,130px);line-height:1;font-weight:900;letter-spacing:.02em;color:#fff6cf;-webkit-text-stroke:10px #8a3c00;paint-order:stroke fill;text-shadow:0 6px 0 #5a2400,0 0 44px rgba(255,200,70,.85)}
#toe-party.go h1{animation:tpSlam .65s cubic-bezier(.2,1.6,.35,1) both}
#toe-party .sub{font-size:clamp(15px,2.8vmin,26px);font-weight:800;letter-spacing:.22em;text-indent:.22em;color:#3a1600;text-shadow:0 0 12px #fff3c4}
#toe-party .pic{width:min(660px,86vw,66vh);aspect-ratio:1.94;background:url(../media/toe_restored.jpg) center/cover;border:4px solid #ffe08a;border-radius:16px;box-shadow:0 0 60px rgba(255,205,90,.75),0 16px 40px rgba(0,0,0,.45)}
#toe-party p{margin:0;max-width:620px;font-size:clamp(16px,2.6vmin,22px);line-height:1.4;font-weight:600;background:rgba(40,12,50,.78);border-radius:14px;padding:10px 20px}
#toe-party p b{color:#ffe08a}
#toe-party button{pointer-events:auto;border:3px solid #fff3c4;border-radius:16px;padding:15px 58px;font:900 clamp(20px,3.2vmin,28px) "Segoe UI",Arial,sans-serif;letter-spacing:.14em;color:#3a1600;background:linear-gradient(180deg,#fff3a8,#ffc82e 50%,#ff9a1e);cursor:pointer;box-shadow:0 8px 0 #9a4a00,0 0 46px rgba(255,210,80,.8)}
#toe-party button:active{transform:translateY(5px)}
#toe-party.go .sub{animation-delay:.3s}#toe-party.go .pic{animation-delay:.65s}#toe-party.go p{animation-delay:1.3s}#toe-party.go button{animation-delay:1.7s}
@keyframes tpIn{from{opacity:0;transform:translateY(26px) scale(.9)}to{opacity:1;transform:none}}
@keyframes tpSlam{from{opacity:0;transform:scale(2.4)}60%{opacity:1}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){#toe-party.go .tp>*{animation:none!important;opacity:1}}
</style><canvas></canvas><div class="tp"><h1>IT'S YOURS!</h1><div class="sub">THEORY OF EVERYTHING</div><div class="pic"></div>
<p>Chase, Luna and Darwin have a treehouse to rebuild, and <b>you</b> just showed up.<br>Somewhere, a solo developer is doing a very bad happy dance.</p><button>PLAY NOW</button></div>`;
    document.body.appendChild(el);
    const cv = el.querySelector('canvas'), c = cv.getContext('2d'); let W, H, D;
    const size = () => { D = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * D; cv.height = H * D; };
    size(); addEventListener('resize', size);
    // ---- sound: a rise, a warm boom, a major arpeggio, then a soft chord
    let ac = null; try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {}
    let sung = false;
    const sing = () => {
      if (sung || !ac || ac.state !== 'running') return; sung = true;
      const out = ac.createGain(); out.gain.value = 0.3; out.connect(ac.destination); const t0 = ac.currentTime + 0.03;
      const note = (f, t, len, type, vol, f2) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t0 + t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + t + len);
        g.gain.setValueAtTime(0.0001, t0 + t); g.gain.exponentialRampToValueAtTime(vol, t0 + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + t + len); o.connect(g).connect(out); o.start(t0 + t); o.stop(t0 + t + len + 0.05); };
      note(150, 0, 0.5, 'sine', 0.9, 45);
      [261.6, 329.6, 392, 523.3].forEach((f) => note(f, 0, 1.6, 'triangle', 0.22));
      [523.3, 659.3, 784, 1046.5, 1318.5, 1568, 2093].forEach((f, i) => { note(f, 0.1 + i * 0.085, 0.7, 'sine', 0.3); note(f * 2, 0.1 + i * 0.085, 0.35, 'sine', 0.07); });
      [349.2, 440, 523.3].forEach((f) => note(f, 1.0, 1.2, 'triangle', 0.16));
      [261.6, 392, 523.3, 659.3, 1046.5].forEach((f) => note(f, 1.7, 3.6, 'triangle', 0.17));
    };
    // ---- confetti: every piece is born with its mirror twin
    const pal = ['#ffd23e', '#ff5f8f', '#39d98a', '#4fc3ff', '#b18cff', '#ffffff']; let bits = [], rings = [];
    const pair = (x, y, vx, vy, big) => { const col = pal[Math.random() * 6 | 0], s = (big || 7) + Math.random() * 8, a = Math.random() * 6, w = (Math.random() - 0.5) * 12; for (const m of [1, -1]) bits.push({ x: W / 2 + m * x, y, vx: m * vx, vy, col, s, a: m * a, w: m * w, t: 0 }); };
    const burst = (dx, y, n, p) => { if (calm) return; for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = p * (0.3 + Math.random() * 0.7); pair(dx, y, Math.cos(a) * v, Math.sin(a) * v - p * 0.4); } if (bits.length > 900) bits.splice(0, bits.length - 900); };
    const BOOM = calm ? 0.05 : 0.8; let boomed = false, next = 2.2, start = performance.now(), last = start, dead = false, ask = false;
    const boom = () => { boomed = true; el.classList.add('go'); sing(); try { navigator.vibrate && navigator.vibrate([60, 40, 120]); } catch (e) {}
      burst(0, H * 0.42, 110, Math.max(W, H) * 0.9); for (let i = 0; i < (calm ? 0 : 70); i++) pair(W / 2 + 10, H, -W * (0.15 + Math.random() * 0.5), -H * (0.7 + Math.random() * 0.8)); rings = [0, 0.12, 0.26]; };
    const frame = (now) => {
      if (dead) return; const dt = Math.min(0.05, (now - last) / 1000), t = (now - start) / 1000; last = now;
      c.setTransform(D, 0, 0, D, 0, 0); const cx = W / 2, cy = H * 0.42, R = Math.hypot(W, H) * 0.6;
      if (!boomed) {   // anticipation: sparks of light rush to the centre
        const k = t / BOOM; c.fillStyle = '#140a26'; c.fillRect(0, 0, W, H);
        for (let i = 0; i < 40; i++) { const a = -Math.PI / 2 + i / 40 * Math.PI * 2, r = R * Math.max(0, 1 - k * (1.1 + (Math.min(i, 40 - i) % 5) * 0.12)); c.fillStyle = '#ffd86a'; c.beginPath(); c.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2 + 3 * k, 0, 7); c.fill(); }
        const g = c.createRadialGradient(cx, cy, 0, cx, cy, 40 + 160 * k * k); g.addColorStop(0, 'rgba(255,246,200,' + Math.min(1, k) + ')'); g.addColorStop(1, 'rgba(255,200,80,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
        if (t >= BOOM) boom();
      } else {
        const u = t - BOOM, bloom = Math.min(1, u / 0.35), g = c.createRadialGradient(cx, cy, 0, cx, cy, R);
        g.addColorStop(0, '#fff0a8'); g.addColorStop(0.3, '#ffc245'); g.addColorStop(0.65, '#ff7f5c'); g.addColorStop(1, '#8a3fb0'); c.globalAlpha = bloom; c.fillStyle = g; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
        c.fillStyle = 'rgba(255,250,215,.20)'; const sw = calm ? 0 : Math.sin(u * 0.5) * 0.09;   // rays breathe in and out, mirrored
        for (let i = 0; i < 12; i++) for (const m of [1, -1]) { const a = Math.PI / 24 + i * Math.PI / 12 + sw, w = 0.06; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + m * Math.sin(a - w) * R * 1.4, cy - Math.cos(a - w) * R * 1.4); c.lineTo(cx + m * Math.sin(a + w) * R * 1.4, cy - Math.cos(a + w) * R * 1.4); c.fill(); }
        if (!calm) for (const d of rings) { const q = (u - d) / 0.9; if (q > 0 && q < 1) { c.strokeStyle = 'rgba(255,255,255,' + (1 - q) * 0.7 + ')'; c.lineWidth = 14 * (1 - q) + 1; c.beginPath(); c.arc(cx, cy, R * q, 0, 7); c.stroke(); } }
        if (u > next) { next = u + 2.6; burst(W * (0.22 + Math.random() * 0.2), H * (0.15 + Math.random() * 0.3), 26, Math.min(W, H) * 0.6); }
        bits = bits.filter((b) => (b.t += dt) < 6 && b.y < H + 40);
        for (const b of bits) { const dr = Math.pow(0.28, dt); b.vx *= dr; b.vy = b.vy * dr + 420 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt; c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.scale(1, Math.cos(b.t * 7)); c.fillStyle = b.col; c.fillRect(-b.s / 2, -b.s / 3, b.s, b.s * 0.66); c.restore(); }
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    // browsers block sound until a tap on a fresh page: the first tap plays the fanfare, every tap is another burst
    el.addEventListener('pointerdown', (e) => { if (!boomed) return; if (ac && ac.state !== 'running') ac.resume().then(sing, () => {}); burst(Math.abs(e.clientX - W / 2), e.clientY, 22, Math.min(W, H) * 0.7); });
    el.querySelector('button').onclick = () => { if (ask) return; ask = true; burst(0, H * 0.8, 60, Math.max(W, H) * 0.7); el.style.opacity = 0; setTimeout(() => { dead = true; removeEventListener('resize', size); el.remove(); try { ac && ac.close(); } catch (e) {} resolve(); }, 550); };
  });
};

// HOW IT FEELS TO MOVE (the designer 2026-12-30: "priority is always the satisfying player controller, the gameplay keep as is"). Shared by both modes, loaded before the game.
// Top speeds, jump heights and every rule belong to the games. This is only what happens between a key and the body:
//   drive   speed and heading are two things. The heading follows the keys at once and a bend never costs speed; speed comes hard at first, then softly; the other way = plant a foot, stop dead, go
//   rest    keys up = you stop, you do not slide
//   air     in the air you can still turn
//   Eyes    the camera: it dips when you land, leans a hair into a bend, trembles when something heavy lands, comes back softly after a trunk stood in the way
//   steps   every footfall is heard, by what is under it
//   seek    coming down near a branch you drift over it, and once on it you stay on it (the designer 2026-12-31: "make it easier to land on a branch")
'use strict';
const Feel = (() => {
  const { min, max, abs, sin, cos, atan2, exp, hypot, PI } = Math, cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k, norm = a => atan2(sin(a), cos(a)), F = {};
  /** v = velocity (x, z), mx mz = where the keys push (0 to 1), top = the speed asked for, over = how fast speed above it goes (m/s each second) */
  /** leaves right in front of the camera are not drawn, so a treetop never hides you */
  F.seeThrough = m=>{const old=m.onBeforeCompile;m.onBeforeCompile=(sh,r)=>{if(old)old.call(m,sh,r);sh.fragmentShader=sh.fragmentShader.replace('#include <fog_fragment>','if(fogDepth<8.0&&fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))>(fogDepth-4.5)/3.5)discard;\n#include <fog_fragment>');};m.customProgramCacheKey=()=>'see-through leaves';return m;};
  F.drive = (v, mx, mz, top, dt, over = 22, grip = 1) => {
    const l = hypot(mx, mz) || 1, want = top * min(1, l), to = atan2(mx, mz); let s = hypot(v.x, v.z), a = s > .4 ? atan2(v.x, v.z) : to; const d = norm(to - a);
    if (abs(d) > 2.0 && s > 2.4){ s -= (62 + s * 3.2) * grip * dt; if (s <= 2.4){ s = 2.4; a = to; } }                                                  // the other way: brake with everything, then go
    else { a = norm(a + cl(d, -1, 1) * min(1, dt * mix(26, 11, cl(s / 20)) * grip) + 0); if (s < want) s = min(want, s + mix(92, 30, cl(s / max(want, 1)) ** 1.5) * grip * dt); else if (s > want) s = max(want, s - over * dt); }
    v.x = sin(a) * s; v.z = cos(a) * s; return s; };
  F.rest = (v, dt, grip = 1) => { const s = hypot(v.x, v.z); if (s < .05){ v.x = v.z = 0; return 0; } const n = max(0, s - (30 + s * 1.5) * grip * dt) / s; v.x *= n; v.z *= n; return s * n; };
  F.air = (v, mx, mz, run, dt, hold = 26, turn = 5.2) => { const l = hypot(mx, mz) || 1, s = hypot(v.x, v.z), want = max(s, run * min(1, l)), to = atan2(mx, mz); if (s < 1.5){ v.x += (mx / l * want - v.x) * min(1, dt * 5); v.z += (mz / l * want - v.z) * min(1, dt * 5); return; }
    const a0 = atan2(v.x, v.z), d = norm(to - a0); if (abs(d) > 2.1){ const n = max(0, s - hold * dt) / s; v.x *= n; v.z *= n; return; } const a = a0 + cl(d, -1, 1) * min(1, dt * turn), q = s < want ? min(want, s + 20 * dt) : s; v.x = sin(a) * q; v.z = cos(a) * q; };

  // ---- landing on a branch. For the player only, never for bots. Steer away or jump, and none of it happens.
  // a branch: cx cz = its middle, ux uz = along it (away from the trunk), hl = half its length, hw = half its width, y = where you stand
  // k = what this player is doing: b the branch he comes down on, on the one he stands on, off the one he just left, grip = how long it still holds him
  const LAND = F.landing = { REACH:2.2, FAST:.07, WIDE:.75, LONG:.55, UNDER:1.0, GRIP:.45, SOON:.8 };
  F.lander = () => ({ b:null, on:null, off:null, offT:0, grip:0, up:false });
  const along = (b, x, z) => (x - b.cx) * b.ux + (z - b.cz) * b.uz, beside = (b, x, z) => (z - b.cz) * b.ux - (x - b.cx) * b.uz;
  /** is this spot over the branch, or so close that it counts? */
  F.over = (b, x, z) => abs(along(b, x, z)) < b.hl + LAND.LONG && abs(beside(b, x, z)) < b.hw + LAND.WIDE;
  /** in the air. each(f) = calls f with every branch around, mx mz = where the keys push, g = gravity (0 = he sinks at one speed) */
  F.seek = (k, each, p, v, mx, mz, g, dt) => {
    if (k.on){ k.off = k.on; k.offT = .9; k.on = null; k.grip = 0; } k.offT -= dt; k.b = null; if (v.y > 3) return;
    const keys = hypot(mx, mz), far = LAND.REACH + LAND.FAST * hypot(v.x, v.z); let best = null, bs = 1e9, tx = 0, tz = 0, bt = 0;
    each(b => { if (b === k.off && k.offT > 0) return; const dy = p.y - b.y; if (dy < -LAND.UNDER) return;
      const t = dy <= 0 ? 0 : g ? (v.y + Math.sqrt(v.y * v.y + 2 * g * dy)) / g : dy / max(1, -v.y); if (t > LAND.SOON) return;                          // when he is down at its height
      const x = p.x + v.x * t, z = p.z + v.z * t, u = along(b, x, z), s = beside(b, x, z), u1 = cl(u, .9 - b.hl, b.hl - .35), s1 = cl(s, -.45 * b.hw, .45 * b.hw), miss = hypot(u - u1, s - s1); if (miss > far) return;   // and how far beside it
      const x1 = b.cx + b.ux * u1 - b.uz * s1, z1 = b.cz + b.uz * u1 + b.ux * s1, dx = x1 - p.x, dz = z1 - p.z, d = hypot(dx, dz); if (keys > .2 && d > .7 && dx * mx + dz * mz < -.2 * d * keys) return;                     // he steers away from it
      const score = miss + t * 1.5; if (score < bs){ bs = score; best = b; bt = t; tx = x1 - x; tz = z1 - z; } });
    if (!best) return; k.b = best; const dy = p.y - best.y;
    if (dy >= 0){ const q = min(14 * dt / max(bt, .08), 70 * dt / max(.01, hypot(tx, tz))); v.x += tx * q; v.z += tz * q; return; }                      // over it: drift there while falling
    if (k.up || !g || v.y < -15 || v.y > 0 && v.y * v.y > 2 * g * (.05 - dy) || !F.over(best, p.x, p.z)) return; k.up = true; v.y = Math.sqrt(2 * g * (.15 - dy));       // the feet just under its edge: up he goes, once a jump
  };
  /** he came down on it: the run goes on along the branch, not over its side */
  F.grip = (k, b, v) => { k.on = b; k.off = null; k.up = false; k.grip = LAND.GRIP; const a = v.x * b.ux + v.z * b.uz, s = (v.z * b.ux - v.x * b.uz) * .1, room = b.hl * 2.9, q = cl(a, -room, room); v.x = b.ux * q - b.uz * s; v.z = b.uz * q + b.ux * s; };
  /** the first moments on it, after every step: the edge holds him, and brings him in if he came down beside it */
  F.hold = (k, p, v, dt) => { const b = k.on; if (!b || k.grip <= 0) return; k.grip -= dt; const u = along(b, p.x, p.z), s = beside(b, p.x, p.z), us = abs(u), ss = abs(s), U = b.hl - .15, S = b.hw; let du = 0, ds = 0;
    if (u > U){ du = max(U - u, -10 * dt); const o = v.x * b.ux + v.z * b.uz; if (o > 0){ v.x -= b.ux * o; v.z -= b.uz * o; } }
    if (ss > S){ const q = Math.sign(s), o = (v.z * b.ux - v.x * b.uz) * q; ds = -q * min(ss - S, 10 * dt); if (o > 0){ v.x += b.uz * o * q; v.z -= b.ux * o * q; } }
    p.x += b.ux * du - b.uz * ds; p.z += b.uz * du + b.ux * ds; };

  // ---- the camera's own body
  const E = F.eyes = { dip:0, dv:0, roll:0, kick:0, kv:0, shake:0, t:0, gap:-1 };
  F.land = fall => { E.dv -= cl((fall - 5) / 30, 0, 1) * 3.4; };                                    // fall = how fast you came down
  F.bump = k => { E.shake = max(E.shake, min(.9, k)); };
  F.punch = k => { E.kv -= k; };                                                                    // a small push in when something of yours lands
  /** side = how fast you move sideways on the screen, turn = how fast you look round */
  F.look = (dt, side, turn) => { E.t += dt; const h = min(dt, .033), n = dt > .033 ? 2 : 1; for (let i = 0; i < n; i++){ E.dv += (-E.dip * 190 - E.dv * 19) * h; E.dip += E.dv * h; E.kv += (-E.kick * 260 - E.kv * 22) * h; E.kick += E.kv * h; } E.roll += (cl(side * -.0016, -.022, .022) - E.roll) * min(1, dt * 6); E.shake = max(0, E.shake - dt * (1.2 + E.shake * 2.4)); };
  /** a trunk or a wall between you and the camera: in at once, out again gently */
  F.gap = (d, dt) => { if (E.gap < 0 || d < E.gap) E.gap = d; else E.gap = min(d, E.gap + (d - E.gap) * (1 - exp(-dt * 5.5)) + dt * .4); return E.gap; };
  F.tilt = cam => { const s = E.shake * E.shake, t = E.t * 38; cam.rotateZ(E.roll + s * .020 * sin(t * 1.13 + 2)); cam.rotateX(s * .016 * sin(t * .91)); cam.rotateY(s * .016 * sin(t * 1.21 + 4)); };

  // ---- a blow that lands stops the world for a blink. Alone only: friends share one clock
  let hold = 0, since = 9; F.stop = t => { if (since > .22){ hold = t; since = 0; } }; F.clock = dt => { since += dt; if (hold <= 0) return dt; hold -= dt; return dt * .06; };
  F.reset = () => { Object.assign(E, { dip:0, dv:0, roll:0, kick:0, kv:0, shake:0, gap:-1 }); hold = 0; };

  /** one footfall. ground: 'grass' 'dirt' 'wood' 'stone' 'water'. noise and tone are the game's own */
  F.step = (on, v, noise, tone) => { const r = .88 + Math.random() * .24; if (on === 'wood'){ tone(150 * r, .07, 'triangle', .22 * v, 92 * r); noise(.035, .07 * v, 1900 * r, 'bandpass'); } else if (on === 'stone'){ noise(.045, .15 * v, 2500 * r, 'bandpass', 900); tone(118 * r, .045, 'sine', .16 * v, 70); } else if (on === 'water'){ noise(.16, .16 * v, 900 * r, 'bandpass', 2600); tone(300 * r, .07, 'sine', .05 * v, 520); } else { noise(.075, (on === 'dirt' ? .15 : .11) * v, (on === 'dirt' ? 620 : 1500) * r, 'bandpass', on === 'dirt' ? 260 : 700); tone(84 * r, .06, 'sine', .20 * v, 48); if (on === 'grass') noise(.05, .045 * v, 4300 * r, 'highpass', null, .018); } };
  return F;
})();

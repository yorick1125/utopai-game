// BRANCHES (the designer 2026-12-30: "the trees look good, but the actual branches lacked a bit"). Shared by both modes, loaded after wild-art.js.
// Only how they look: where you can stand, sit, grind and climb never asks this file. A branch grows out of its trunk with a thick
// collar, bends a little, has knots, forks into twigs with leaves at the end, and the bark runs along the wood with moss on top.
// Everything is made once, while the page loads, with its own numbers, so the seeded islands stay the same for everybody in a room.
'use strict';
const Branches = (() => {
  const T = THREE, TAU = Math.PI * 2, LEN = 5.5;                          // LEN: the metres a branch of length 1 is drawn for
  const lerp = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const dice = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
  /** soft bumps along something: a value from -1 to 1 for every x */
  function bumps(seed){ const r = dice(seed), v = Array.from({ length:256 }, () => r() * 2 - 1); return x => { const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f); return lerp(v[i & 255], v[i + 1 & 255], s); }; }

  // ---------------------------------------------------------------- the paint: bark along the wood, darker below, moss where rain stays
  function paint(moss, tone = [1, 1, 1]){
    const m = Rainforest.wood(.93, true), base = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      base.call(m, sh, r); sh.uniforms.mossMore = { value:moss }; sh.uniforms.tone = { value:new T.Vector3(...tone) };
      sh.vertexShader = 'varying vec3 upN; varying vec3 at;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec3 n = normal; vec4 q = vec4(position, 1.);
        #ifdef USE_INSTANCING
          mat3 im = mat3(instanceMatrix); n = im * (n / vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2]))); q = instanceMatrix * q;
        #endif
        upN = normalize(mat3(modelMatrix) * n); at = (modelMatrix * q).xyz; }`);
      sh.fragmentShader = 'uniform float mossMore; uniform vec3 tone; varying vec3 upN; varying vec3 at;\nfloat spot(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1, 0), vec2(127.1, 311.7)), dot(i + vec2(0, 1), vec2(127.1, 311.7)), dot(i + 1., vec2(127.1, 311.7)))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }\n' + sh.fragmentShader.replace('/*more*/', `
        { vec3 n = normalize(upN); vec2 p = at.xz * .42 + at.y * .11;
          vec3 soft = mapTexelToLinear(texture2D(greenMap, p)).rgb, bark = diffuseColor.rgb; float big = spot(at.xz * .85 + at.y * .3), small = spot(at.xz * 4.7 + at.y * 2.);
          float grow = smoothstep(.42, .66, n.y * .55 + (big - .5) * .9 + (small - .5) * .34 + (bark.g - .16) * 1.1 - .35 + mossMore);
          diffuseColor.rgb *= tone * mix(.46, 1.12, smoothstep(-.95, .35, n.y));                 // the underside stays in its own shade
          diffuseColor.rgb = mix(diffuseColor.rgb, soft * vec3(1.35, 1.75, .8) * (.72 + .6 * small), grow); }`);
    };
    m.customProgramCacheKey = () => 'branch bark'; return m;
  }

  // ---------------------------------------------------------------- the shape: rings of points along a line
  function sculptor(){
    const pos = [], uv = [], idx = [], seams = [];
    /** rows: { p, side, up, w (half width), t (height over the line), b (depth under it), v (metres along) }; flat < 1 makes the top flatter */
    function sweep(rows, sides, around = 1, flat = 1, rough = null){
      const first = pos.length / 3, n = sides + 1;
      rows.forEach((o, k) => { for (let i = 0; i <= sides; i++){
        const a = -Math.PI / 2 + TAU * i / sides, c = Math.cos(a), s = Math.sin(a), j = i % sides, g = rough ? rough(k, j) : 1;
        const h = s > 0 ? Math.pow(s, flat) * o.t : s * o.b * g, w = c * o.w * (s > .25 ? 1 : g);
        for (let q = 0; q < 3; q++) pos.push(o.p[q] + o.side[q] * w + o.up[q] * h);
        uv.push(i / sides * around, o.v / 4);
        if (k && i){ const z = pos.length / 3 - 1; idx.push(z - n - 1, z, z - n, z - n - 1, z - 1, z); } }
        seams.push([first + k * n, first + k * n + sides]); });
      const cap = (row, turn) => { const c = pos.length / 3, o = rows[row], s = first + row * n; pos.push(...o.p); uv.push(.5, o.v / 4 + .05); for (let i = 0; i < sides; i++) turn ? idx.push(c, s + i, s + i + 1) : idx.push(c, s + i + 1, s + i); };
      return { cap };
    }
    /** a thin twig from a to b that hangs or rises on its way: r0, r1 = thickness at both ends */
    function twig(pts, r0, r1, sides = 5){
      const rows = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = [(b[0] - a[0]) * (pts.unit || 1), b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1;
        const f = d.map(x => x / l), sl = Math.hypot(f[2], f[0]) || 1, side = [-f[2] / sl, 0, f[0] / sl], up = [side[1] * f[2] - side[2] * f[1], side[2] * f[0] - side[0] * f[2], side[0] * f[1] - side[1] * f[0]], r = lerp(r0, r1, i / (pts.length - 1)), q = pts.unit || 1;
        side[0] /= q; up[0] /= q; if (up[1] < 0) up.forEach((x, k) => up[k] = -x); return { p, side, up, w:r, t:r, b:r, v:i * .5 }; });
      sweep(rows, sides, .5);
    }
    function done(){
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const N = g.attributes.normal, v = new T.Vector3(); for (const [a, b] of seams){ v.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); }
      g.computeBoundingSphere(); return g;
    }
    return { sweep, twig, done, pos, uv, idx };
  }
  /** little sprays of leaves on twigs: [[x, y, z], [dx, dy, dz], size][] */
  function sprays(list, seed, unit = 1){
    const r = dice(seed), p = [], uv = [], ix = [];
    for (const [a, d, s] of list) for (let k = 0; k < 3; k++){
      const turn = (k - 1) * .85 + (r() - .5) * .4, c = Math.cos(turn), z = Math.sin(turn), fx = d[0] * c - d[2] * z, fz = d[0] * z + d[2] * c, lift = d[1] + (r() - .35) * .5, l = s * (.85 + r() * .3), w = l * .36, tip = (r() - .5) * .7, n = p.length / 3;
      for (let i = 0; i <= 2; i++){ const f = i / 2, x = fx * l * f, y = lift * l * f - f * f * l * .38, zz = fz * l * f; for (const q of [-1, 1]){ p.push(a[0] + (x - fz * w * q) / unit, a[1] + y + tip * w * q, a[2] + zz + fx * w * q); uv.push(q > 0 ? 1 : 0, f); } if (i){ const b = n + i * 2; ix.push(b - 2, b - 1, b, b, b - 1, b + 1); } }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }

  // ---------------------------------------------------------------- a branch to stand on. x = 0 at the trunk to 1 at the tip (scaled to its length), y = 0 is where the feet are
  const half = u => .57 * (1 - .46 * u);
  function limb(seed, near){
    const S = sculptor(), r = dice(seed), wig = bumps(seed + 5), lump = bumps(seed + 11), bend = (r() < .5 ? -1 : 1) * (.10 + r() * .07), ph = r() * 9;
    const mid = u => (bend * Math.sin(Math.PI * Math.min(1, u) * 1.35) + .05 * wig(u * 6 + ph)) * smooth(0, .22, u);
    const at = near ? [-.09, -.01, .03, .075, .14, .22, .32, .43, .54, .65, .76, .87, .96, 1.02] : [-.09, .04, .3, .65, 1.02], sides = near ? 12 : 6;
    const knot = [.25 + r() * .2, .58 + r() * .2], kside = r() < .5 ? 3 : 9;
    S.sweep(at.map(u => { const c = Math.exp(-Math.max(0, u) * LEN / .5), end = smooth(.9, 1.03, u), w = u < -.05 ? .24 : half(u) * (1 - .3 * end) + .1 * c, t = .16 + (u < -.05 ? .1 : .13 * c), b = .62 * (1 - .5 * u) * (1 - .35 * end) + .6 * c;
      return { p:[u, -.16 - .05 * end, mid(u)], side:[0, 0, 1], up:[0, 1, 0], w:w * (1 + .06 * wig(u * 9 + 31)), t:t + .012 * wig(u * 14), b, v:u * LEN }; }), sides, 1, .62,
      (k, i) => { const u = at[k]; let g = 1 + .11 * lump(i * 1.7 + u * 13) + .05 * lump(i * 4.1 + 60 + u * 5); for (const q of knot) if (Math.abs(i - kside * (sides / 12)) < 1.6) g += .3 * Math.exp(-(((u - q) * LEN) ** 2) / .05); return g; }).cap(at.length - 1, false);
    if (!near) return { wood:S.done() };
    const leaves = [], go = (u, sd, len, y0, dy, turn, thick) => { const z0 = mid(u) + sd * half(u) * .55, a = turn * sd, dx = Math.cos(a), dz = Math.sin(a), pts = []; pts.unit = LEN;
      for (let i = 0; i <= 3; i++){ const f = i / 3, k = len * f; pts.push([u + (dx * k + .12 * wig(i + u * 20) * f) / LEN, y0 + dy * k - .16 * len * f * f + .05 * wig(i * 2 + 9), z0 + dz * k + .1 * wig(i * 3 + 40) * f]); }
      S.twig(pts, thick, thick * .28); const e = pts[3], m = pts[2]; leaves.push([m, [dx, .1, dz], .8], [e, [dx, .05, dz], .95]); };
    go(.95, .25, 1.5, -.22, .08, .15, .15); go(.93, 1, 1.25, -.25, .02, .62, .12); go(.9, -1, 1.2, -.24, .1, .7, .11);           // the fork at the end
    const s0 = r() < .5 ? 1 : -1; go(.38 + r() * .08, s0, 1.05, -.3, .06, .95, .1); go(.64 + r() * .08, -s0, 1.15, -.28, -.04, .85, .095);
    { const u = .5 + r() * .1, z = mid(u) - s0 * half(u) * .8, p = [[u, -.36, z], [u + .035, -.3, z - s0 * .3]]; p.unit = LEN; S.twig(p, .13, .1, 6); }   // where one broke off long ago
    return { wood:S.done(), leaves:sprays(leaves, seed + 3, LEN) };
  }
  const KINDS = 3, shapes = []; for (let k = 0; k < KINDS; k++) shapes.push(limb(1201 + k * 977, true)); const far = limb(1201, false);

  /** all branches of a mode. near: metres with twigs and leaves; put(matrix, colour of its leaves, distance², which one) */
  class Crowd {
    constructor(scene, cap, near = 48){
      const wood = paint(.22), green = Rainforest.leaves(), make = (g, m, n, cast) => { const i = new T.InstancedMesh(g, m, n); i.count = 0; i.frustumCulled = false; i.castShadow = cast; i.receiveShadow = true; scene.add(i); return i; };
      this.n2 = near * near; this.nc = Math.min(cap, 420); this.fc = cap;
      this.near = shapes.map(s => ({ wood:make(s.wood, wood, this.nc, true), leaves:make(s.leaves, green, this.nc, false), n:0 })); this.far = make(far.wood, wood, cap, false); this.f = 0;
      const white = new T.Color(1, 1, 1); for (const s of this.near){ s.leaves.count = this.nc; for (let i = 0; i < this.nc; i++) s.leaves.setColorAt(i, white); s.leaves.count = 0; }
    }
    start(){ for (const s of this.near) s.n = 0; this.f = 0; }
    put(m, col, d2, id){ const s = this.near[id % KINDS]; if (d2 < this.n2 && s.n < this.nc){ s.wood.setMatrixAt(s.n, m); s.leaves.setMatrixAt(s.n, m); s.leaves.setColorAt(s.n++, col); } else if (this.f < this.fc) this.far.setMatrixAt(this.f++, m); }
    show(){ const up = (i, n) => { i.count = n; i.visible = n > 0; i.instanceMatrix.updateRange.count = n * 16; i.instanceMatrix.needsUpdate = true; if (i.instanceColor){ i.instanceColor.updateRange.count = n * 3; i.instanceColor.needsUpdate = true; } }; for (const s of this.near){ up(s.wood, s.n); up(s.leaves, s.n); } up(this.far, this.f); }
  }

  // ---------------------------------------------------------------- a rail: one long smooth branch with a ridge of moss to stand on
  const railPaint = paint(.62), up = new T.Vector3(0, 1, 0);
  function rail(curve, steps, seed){
    const S = sculptor(), lump = bumps(seed + 7), len = curve.getLength(), P = curve.getSpacedPoints(steps), f = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), sides = 9, seg = len / steps;
    S.sweep(P.map((p, i) => { f.subVectors(P[Math.min(steps, i + 1)], P[Math.max(0, i - 1)]).normalize(); a.crossVectors(f, up); if (a.lengthSq() < 1e-4) a.set(1, 0, 0); a.normalize(); b.crossVectors(a, f).normalize();
      const s = i * seg, e = Math.min(s, len - s), k = .5 + .5 * smooth(0, 1.4, e), r = .36 * k * (1 + .13 * lump(s * .45) + .06 * lump(s * 1.7 + 40));
      return { p:[p.x, p.y, p.z], side:a.toArray(), up:b.toArray(), w:r, t:.4 * k, b:r * 1.1, v:s }; }), sides, 1, .8, (k, i) => 1 + .12 * lump(i * 2.3 + k * seg * .6 + 90)).cap(0, true);
    { const n = (steps) * (sides + 1), c = S.pos.length / 3, p = P[steps]; S.pos.push(p.x, p.y, p.z); S.uv.push(.5, len / 4); for (let i = 0; i < sides; i++) S.idx.push(c, n + i + 1, n + i); }
    const m = new T.Mesh(S.done(), railPaint); m.castShadow = m.receiveShadow = true; return m;
  }

  // ---------------------------------------------------------------- a great bough, wide enough to run on: from the trunk out along x, flat and mossy on top
  const boughPaint = paint(.45), boughs = new Map();
  function bough(len, seed){
    const id = len + '/' + seed; if (!boughs.has(id)){
      const S = sculptor(), r = dice(seed), lump = bumps(seed + 3), wig = bumps(seed + 21), n = 16, rows = [];
      for (let i = 0; i <= n; i++){ const u = i / n, x = u * len, c = Math.exp(-x / 1.1), end = smooth(.86, 1, u); rows.push({ p:[x, -.3, .12 * wig(u * 5)], side:[0, 0, 1], up:[0, 1, 0], w:(1.66 - .16 * u) * (1 - .22 * end) + .5 * c + .1 * wig(u * 9 + 50), t:.3 - .04 * end, b:(.92 - .36 * u) * (1 - .3 * end) + .7 * c, v:x * .7 }); }
      S.sweep(rows, 18, 2, .3, (k, i) => 1 + .13 * lump(i * 1.9 + k * .8) + .06 * lump(i * 4.3 + k * 2 + 70)).cap(n, false);
      const leaves = [], go = (x, sd, l, y0, turn, thick) => { const a = turn * sd, dx = Math.cos(a), dz = Math.sin(a), pts = []; for (let i = 0; i <= 3; i++){ const f = i / 3, k = l * f; pts.push([x + dx * k, y0 + .1 * k - .2 * l * f * f + .08 * wig(i * 2 + x), sd * 1.05 + dz * k + .15 * wig(i * 3 + 40) * f]); } S.twig(pts, thick, thick * .28, 6); leaves.push([pts[1], [dx, .1, dz], 1], [pts[2], [dx, .1, dz], 1.2], [pts[3], [dx, .05, dz], 1.4]); };
      go(len * .95, 1, 1.9, -.45, .5, .24); go(len * .94, -1, 1.7, -.42, .62, .22); go(len * (.62 + r() * .1), 1, 1.5, -.55, 1.05, .17); go(len * (.7 + r() * .1), -1, 1.6, -.5, .95, .18);
      boughs.set(id, { wood:S.done(), leaves:sprays(leaves, seed + 1) });
    }
    const q = boughs.get(id), g = new T.Group(), w = new T.Mesh(q.wood, boughPaint), l = new T.Mesh(q.leaves, boughLeaves); w.castShadow = w.receiveShadow = l.receiveShadow = true; g.add(w, l); return g;
  }
  const boughLeaves = Rainforest.leaves(); boughLeaves.color.setRGB(.16, .36, .1);
  return { Crowd, rail, bough, paint, limb };
})();

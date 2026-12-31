// HOW THE SCULPTED MODELS LOOK AND MOVE (animals in both modes, the hero in single player). Needs THREE; the shapes come from animals-art.js.
// One paint for everything: every corner of a model says what it is made of (fur, skin, eye, horn, feather, scales, wet skin, wool, long hair, cloth).
// Close to the camera the coat is real hair: thin layers over the skin, each with only the strands that reach that high.
// makeAnimal still gives { g, legs, wings }: the games turn legs and wings as before, knees, neck and tail follow here.
'use strict';
const WildArt = (() => {
  const T = THREE, W = {}, small = matchMedia('(pointer: coarse)').matches, { floor, sin, cos, abs, min, max, sqrt, PI } = Math, time = { value:0 };
  // ---------------------------------------------------------------- the painted patterns, all four in one picture (they repeat without a seam)
  const rnd = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(90210), field = (n, m) => { const f = Float32Array.from({ length:n * m }, rnd); return (u, v) => { u = (u % 1 + 1) % 1 * n; v = (v % 1 + 1) % 1 * m; const i = floor(u), j = floor(v), a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), g = (x, y) => f[(y % m) * n + x % n]; return (g(i, j) * (1 - s) + g(i + 1, j) * s) * (1 - t) + (g(i, j + 1) * (1 - s) + g(i + 1, j + 1) * s) * t; }; };
  const dots = n => { const p = Float32Array.from({ length:n * n * 3 }, rnd); return (u, v) => { u = (u % 1 + 1) % 1 * n; v = (v % 1 + 1) % 1 * n; const i = floor(u), j = floor(v); let a = 9, b = 9, id = 0; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++){ const X = i + x, Y = j + y, k = ((Y + n) % n * n + (X + n) % n) * 3, d = (X + p[k] - u) ** 2 + (Y + p[k + 1] - v) ** 2; if (d < a){ b = a; a = d; id = p[k + 2]; } else if (d < b) b = d; } return [sqrt(a), sqrt(b), id]; }; };
  function picture(size, f){ const d = new Uint8Array(size * size * 4); for (let j = 0, k = 0; j < size; j++) for (let i = 0; i < size; i++) for (const v of f(i / size, j / size)) d[k++] = min(255, max(0, v * 255)); const t = new T.DataTexture(d, size, size, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.generateMipmaps = true; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t; }
  const bend = field(5, 4), clump = field(22, 4), hairs = field(96, 7), fine = field(190, 14), soft = field(9, 9), curl = dots(15), curl2 = dots(34), scale = dots(26), barb = field(6, 5);
  const coat = picture(small ? 256 : 512, (u, v) => {
    const w = u + .05 * bend(u, v), fur = .18 + .30 * clump(w, v) + .34 * hairs(w, v) + .24 * fine(w, v);                           // r: hair along v
    const x = u + .03 * soft(u, v), y = v + .03 * soft(v, u), a = curl(x, y), b = curl2(x, y), wool = .25 + .5 * (1 - a[0]) * (.65 + .35 * sin(a[0] * 22)) + .28 * (1 - b[0]);   // g: locks of wool
    const c = scale(u, v), cell = min(1, (c[1] - c[0]) * 3.4) * (.8 + .2 * c[2]);                                                   // b: scales, leather
    const q = .5 + .32 * sin((u * 64 + v * 0) * PI * 2 + barb(u, v) * 3) + .3 * (barb(v, u) - .5); return [fur, wool, cell, q]; });   // a: barbs of a feather
  const tuft = dots(56), strands = picture(small ? 128 : 256, (u, v) => { const [a, , id] = tuft(u, v), h = .40 + .60 * id; return [h * max(0, 1 - (a / .62) ** 2), id, 0, 1]; });

  // ---------------------------------------------------------------- the paint
  const U = { coat:{ value:coat }, strands:{ value:strands }, uTime:time };
  const white = [0, 1, 2, 3, 4, 5, 6].map(() => new T.Color(1, 1, 1)), none = new T.Vector4(0, 0, 0, 0);
  /** dyes = seven colours: 0 always white, 1 top, 2 trim, 3 trousers, 4 skin, 5 shirt + belt + boots, 6 headband */
  function paint(layer, dyes = white, dark = none){
    const m = new T.MeshStandardMaterial({ color:0xffffff, roughness:.85, metalness:0, skinning:true }); m.customProgramCacheKey = () => 'wild' + layer;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U, { uDye:{ value:dyes }, uDark:{ value:dark } }); const L = layer ? '\n#define LAYERS\n' : '\n';
      sh.vertexShader = L + `attribute vec4 aTint, aFlow;\n#ifdef LAYERS\nattribute float aLayer; varying float vLayer;\n#endif\n#ifndef USE_SKINNING\nattribute vec4 skinIndex;\n#endif\nvarying vec3 vB, vBN, vFlow; varying vec4 vTint; varying float vFur; flat varying float vKind; uniform vec3 uDye[7];\n` + sh.vertexShader.replace('#include <begin_vertex>', `
        float size = pow(clamp(length(modelMatrix[0].xyz), .2, 2.2), .55); vB = position * size; vBN = normal; vFlow = aFlow.xyz; vTint = vec4(aTint.rgb * uDye[int(skinIndex.z)], aTint.a); vFur = aFlow.w; vKind = skinIndex.w;
        vec3 transformed = position;
        #ifdef LAYERS
          vLayer = aLayer; float len = aFlow.w * .16; vec3 lie = normalize(normal + aFlow.xyz * (vKind == 7. ? .15 : 1.05) * (.35 + aLayer)); transformed += lie * len * aLayer; transformed.y -= len * aLayer * aLayer * .18;
        #endif`);
      sh.fragmentShader = L + `uniform sampler2D coat, strands; uniform float uTime;\n#ifdef LAYERS\nvarying float vLayer;\n#endif\nvarying vec3 vB, vBN, vFlow; varying vec4 vTint; varying float vFur; flat varying float vKind; uniform vec4 uDark; float wH, wGloss, wSheen; vec3 wW;
        vec4 around(float f, float down){ vec3 p = vB * f; vec4 a = texture2D(coat, p.zy), s = texture2D(coat, p.yz); return mix(s, a, down) * wW.x + texture2D(coat, p.xz + .37) * wW.y + texture2D(coat, p.xy + .71) * wW.z; }
        float shingle(vec2 q){ float r = floor(q.y); q.x += mod(r, 2.) * .5; vec2 c = vec2(fract(q.x) - .5, fract(q.y)); float e = c.y - (.86 - 1.7 * c.x * c.x), w = max(.05, fwidth(q.y) * 1.2); return mix(.58 + .42 * smoothstep(-.9, -.02, e) - .16 * smoothstep(.07, .0, abs(c.x)), .30 + .38 * smoothstep(0., .4, e), smoothstep(-w, w, e)); }
        vec3 rough2(vec3 pos, vec3 n, float h){ vec3 sx = dFdx(pos), sy = dFdy(pos), r1 = cross(sy, n), r2 = cross(n, sx); float d = dot(sx, r1); d *= float(gl_FrontFacing) * 2. - 1.; vec3 g = sign(d) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(d) * n - g); }\n` + sh.fragmentShader
        .replace('#include <map_fragment>', `
          wW = pow(abs(normalize(vBN)), vec3(4.)); wW /= wW.x + wW.y + wW.z; vec3 fl = normalize(vFlow); float down = smoothstep(.45, .9, abs(fl.y)); vec3 tint = vTint.rgb; if (vKind != 2.) tint = mix(tint, uDark.rgb * (.55 + .9 * dot(tint, vec3(.33))), uDark.a); tint = pow(tint, vec3(2.2)); wH = .5; wGloss = 0.; wSheen = 0.;
          #ifdef LAYERS
            vec3 ap = abs(vBN); vec2 q = ap.x > ap.y && ap.x > ap.z ? vB.zy : ap.y > ap.z ? vB.xz : vB.xy; float cur = vKind == 7. ? 3.4 : vKind == 8. ? 6. : 6.6; if (vKind == 7.) q += .010 * vec2(sin(vLayer * 9. + vB.y * 60.), cos(vLayer * 9. + vB.x * 60.));
            vec4 st = texture2D(strands, q * cur); if (vFur < .012 || st.r < vLayer * .92 + .05) discard; vec4 c = around(1.6, down); tint *= mix(.42, 1.22, vLayer) * (.80 + .40 * st.g) * (.72 + .56 * (vKind == 7. ? c.g : c.r)); wSheen = .8; roughnessFactorW = .92;
          #else
            vec4 a = around(1.5, down), b = around(5.2, down); roughnessFactorW = .85;
            if (vKind < .5){ float h = a.r * .45 + b.r * .55; wH = h * .0045; tint *= .46 + 1.08 * h; wSheen = 1.; roughnessFactorW = .82; }
            else if (vKind < 1.5){ wH = b.b * .0011 + a.b * .0012; tint *= .84 + .20 * b.b; wGloss = .10; roughnessFactorW = .56; }
            else if (vKind < 2.5){ wH = 0.; wGloss = 1.; roughnessFactorW = .07; }
            else if (vKind < 3.5){ wH = a.r * .0016; tint *= .70 + .55 * a.r; wGloss = .30; roughnessFactorW = .38; }
            else if (vKind < 4.5){ vec2 q = wW.x > .5 ? mix(vec2(vB.y, -vB.z), vec2(vB.z, -vB.y), down) : wW.y > .5 ? vec2(vB.x, -vB.z) : vec2(vB.x, -vB.y); float s = vFur > .02 ? shingle(q * vec2(21., 15.)) : .8; wH = b.a * .0007 + a.r * .0010; tint *= (.50 + .62 * s) * (.80 + .36 * b.a); wSheen = .6; wGloss = .06; roughnessFactorW = .62; }
            else if (vKind < 5.5){ wH = b.b * .0024 + a.r * .0008; tint *= .58 + .50 * b.b; wGloss = .06; roughnessFactorW = .60; }
            else if (vKind < 6.5){ wH = b.b * .0007 * clamp(1.4 - fwidth(vB.x + vB.y + vB.z) * 260., 0., 1.); tint *= .88 + .16 * b.b; wGloss = .5; roughnessFactorW = .30; }
            else if (vKind < 7.5){ wH = a.g * .010 + b.g * .004; tint *= .48 + .55 * a.g + .28 * b.g; wSheen = 1.1; roughnessFactorW = .96; }
            else if (vKind < 8.5){ float h = a.r * .6 + b.r * .4; wH = h * .008; tint *= .38 + 1.25 * h; wSheen = .7; wGloss = .10; roughnessFactorW = .50; }
            else if (vKind > 12.5){ wH = a.b * .0006; tint *= .82 + .30 * a.r; wGloss = 1.4; roughnessFactorW = .30; }
            else if (vKind > 11.5){ wH = b.b * .00007 + b.r * .00010; tint *= .97 + .05 * a.b; wGloss = .13; wSheen = .22; roughnessFactorW = .50; }
            else if (vKind > 10.5){ float v = abs(fract(vTint.a * 9.) - .5); wH = a.r * .0016; tint *= .80 + .40 * a.r; wSheen = .5; wGloss = .12; roughnessFactorW = .50; }
            else if (vKind > 9.5){ wH = b.b * .0003; tint *= .95 + .06 * b.b; wGloss = .22; roughnessFactorW = .30; }
            else { vec2 q = (wW.x > .5 ? vB.zy : wW.y > .5 ? vB.xz : vB.xy) * 2000.; float s = .5 + .25 * sin(q.x + q.y) + .25 * sin(q.x - q.y); float far = clamp(1. - fwidth(q.x) * .5, 0., 1.); s = mix(.5, s, far); wH = s * .00025 + a.r * .0006; tint *= .86 + .22 * s + .10 * (a.r - .5); wSheen = .45; roughnessFactorW = .84; }
          #endif
          diffuseColor.rgb *= tint;`)
        .replace('void main() {', 'float roughnessFactorW = .8;\nvoid main() {')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughnessFactorW;')
        .replace('#include <normal_fragment_maps>', '#ifndef LAYERS\nif (vKind < 1.5 || vKind > 2.5) normal = rough2(-vViewPosition, normal, wH);\n#endif')
        .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= vTint.a; reflectedLight.directDiffuse *= mix(.50, 1., vTint.a);
          vec3 eyeV = normalize(vViewPosition), upV = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz); float edge = 1. - clamp(dot(normal, eyeV), 0., 1.), sky = .5 + .5 * dot(normal, upV);
          totalEmissiveRadiance += diffuseColor.rgb * wSheen * (pow(edge, 2.6) * (.25 + .85 * sky) * vec3(1.05, 1.05, .92)) * vTint.a;
          #if NUM_DIR_LIGHTS > 0
          if (vKind > 11.5 && vKind < 12.5){ float w = dot(normal, directionalLights[0].direction); totalEmissiveRadiance += diffuseColor.rgb * vec3(1.15, .30, .15) * smoothstep(-.40, .08, w) * smoothstep(.60, .05, w) * .42 * vTint.a; }   // light under human skin
          #endif
          if (wGloss > 0.){ vec3 r = reflect(-eyeV, normal); float t = dot(r, upV); vec3 env = mix(vec3(.05, .09, .035), vec3(.55, .74, .78), smoothstep(-.15, .55, t)); if (vKind > 12.5) env *= diffuseColor.rgb * 5. / (.6 + dot(diffuseColor.rgb, vec3(1.))); totalEmissiveRadiance += env * wGloss * (vKind > 12.5 ? .42 : .035 + .55 * pow(edge, 4.)) * mix(.4, 1., vTint.a); if (vKind == 2.){ vec3 lamp = normalize(upV * .85 + vec3(.32, .0, .62)); totalEmissiveRadiance += vec3(1.5) * smoothstep(.970, .985, dot(r, lamp)) + vec3(.10, .13, .14) * smoothstep(.2, .9, t); } }`);
    };
    return m;
  }
  // W.skin is for bodies with bones, W.paint for things without. Never share one between the two: this three.js keeps whichever program it met first, and a
  // mushroom drawn with the program of the animals wears the bones of the last animal, stretched right across the picture
  W.dyed = paint; W.skin = paint(false); W.paint = paint(false); W.paint.skinning = false; W.hair = paint(true); W.hair.side = T.FrontSide;

  // ---------------------------------------------------------------- shapes out of the small file
  function shape(A, bytes, c){
    const n = c.n, p = new Int16Array(bytes, c.p, n * 3), a = new Uint8Array(bytes, c.a, n * 16), pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), tint = new Uint8Array(n * 4), flow = new Int8Array(n * 4), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), k = c.s / 32767, fur = c.f / .16 * 127 / 255;
    for (let i = 0; i < n * 3; i++) pos[i] = p[i] * k;
    for (let i = 0; i < n; i++){ const q = i * 16, o = i * 4; for (let j = 0; j < 3; j++){ nor[o + j] = a[q + j] << 24 >> 24; flow[o + j] = a[q + 8 + j] << 24 >> 24; } for (let j = 0; j < 4; j++) tint[o + j] = a[q + 4 + j]; flow[o + 3] = min(127, a[q + 11] * fur); si[o] = a[q + 12]; si[o + 1] = a[q + 13]; si[o + 3] = a[q + 3]; sw[o] = a[q + 14]; sw[o + 1] = 255 - a[q + 14]; si[o + 2] = a[q + 15]; }
    const g = new T.BufferGeometry(), B = T.BufferAttribute; g.setAttribute('position', new B(pos, 3)); g.setAttribute('normal', new B(nor, 4, true)); g.setAttribute('aTint', new B(tint, 4, true)); g.setAttribute('aFlow', new B(flow, 4, true)); g.setAttribute('skinIndex', new B(si, 4)); g.setAttribute('skinWeight', new B(sw, 4, true)); g.setIndex(new B(new Uint16Array(bytes, c.i, c.t), 1)); g.computeBoundingSphere(); g.boundingSphere.radius *= 1.25; return g;
  }
  /** the coat: the same skin again and again, a little further out each time. Only where there is hair */
  function fleece(g, layers){
    const f = g.attributes.aFlow.array, kind = g.attributes.skinIndex.array, id = g.index.array, keep = []; for (let i = 0; i < id.length; i += 3){ const [a, b, c] = [id[i], id[i + 1], id[i + 2]], ok = v => f[v * 4 + 3] > 1 && (kind[v * 4 + 3] === 0 || kind[v * 4 + 3] === 7 || kind[v * 4 + 3] === 8); if (ok(a) && ok(b) && ok(c)) keep.push(a, b, c); } if (!keep.length) return null;
    const map = new Map(), from = []; for (const v of keep) if (!map.has(v)){ map.set(v, from.length); from.push(v); } const n = from.length; if (n * layers > 65535) layers = floor(65535 / n);
    const o = new T.BufferGeometry(); for (const [name, at] of Object.entries(g.attributes)){ const s = at.itemSize, src = at.array, d = new src.constructor(n * layers * s); for (let l = 0, w = 0; l < layers; l++) for (const v of from) for (let j = 0; j < s; j++) d[w++] = src[v * s + j]; o.setAttribute(name, new T.BufferAttribute(d, s, at.normalized)); }
    const lay = new Uint8Array(n * layers * 4); for (let l = 0; l < layers; l++) for (let i = 0; i < n; i++) lay[(l * n + i) * 4] = (l + 1) / layers * 255; o.setAttribute('aLayer', new T.BufferAttribute(lay, 4, true)); const ix = new Uint16Array(keep.length * layers); for (let l = 0, w = 0; l < layers; l++) for (const v of keep) ix[w++] = l * n + map.get(v); o.setIndex(new T.BufferAttribute(ix, 1)); o.boundingSphere = g.boundingSphere; return o;
  }

  // ---------------------------------------------------------------- one model: skin, coat, bones
  const kinds = new Map(); let bytes = null;
  W.open = src => { const s = atob(src), b = new Uint8Array(s.length); for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i); return b.buffer; };
  function kind(name){ let k = kinds.get(name); if (k) return k; if (!bytes){ bytes = W.open(ANIMALS_ART.data); ANIMALS_ART.data = ''; } const A = ANIMALS_ART[name]; k = { A, near:shape(A, bytes, A.near), far:shape(A, bytes, A.far), inv:A.b.map(b => new T.Matrix4().makeTranslation(-b[2], -b[3], -b[4])) }; k.hair = small ? null : fleece(k.near, 14); kinds.set(name, k); return k; }
  W.shape = shape; W.fleece = fleece;
  // things that stand or lie around: battle-royale/props-art.js (tools/props.mjs)
  const still = new Map(); let box = null;
  // Every shape and paint of three.js takes random numbers for its name tag. Friends in a room build the same island from the same random numbers, so things
  // that are only made the first time somebody needs them must not touch those.
  const dice = Math.random, aside = f => { const r = Math.random; Math.random = dice; try { return f(); } finally { Math.random = r; } };
  W.propGeo = id => { let g = still.get(id); if (!g) aside(() => { if (!box){ box = W.open(PROPS_ART.data); PROPS_ART.data = ''; } g = shape(PROPS_ART[id], box, PROPS_ART[id].near); still.set(id, g); }); return g; };
  W.prop = (id, mat = W.paint, s = 1) => { const m = new T.Mesh(W.propGeo(id), mat); m.scale.setScalar(s); m.castShadow = m.receiveShadow = true; return m; };
  /** any plain shape can wear the sculpted paint: kind 13 = metal and jewels */
  W.dress = (g, kind) => { const n = g.attributes.position.count, B = T.BufferAttribute, a = new Uint8Array(n * 4).fill(255), f = new Int8Array(n * 4), k = new Uint8Array(n * 4); for (let i = 0; i < n; i++){ f[i * 4 + 1] = 127; k[i * 4 + 2] = 1; k[i * 4 + 3] = kind; } g.setAttribute('aTint', new B(a, 4, true)); g.setAttribute('aFlow', new B(f, 4, true)); g.setAttribute('skinIndex', new B(k, 4)); return g; };
  /** one paint per colour for the parts with a slot */
  const tints = new Map(); W.tinted = (hex, all = 0xffffff, glow = 0) => { const k = [hex, all, glow].join(); if (!tints.has(k)) aside(() => { const m = paint(false, [all, hex, hex, hex, hex, hex, hex].map(h => new T.Color(h))); if (glow) m.emissive.setHex(glow); tints.set(k, m); }); return tints.get(k); };
  /** bones: [[name, parent, x, y, z]] in the pose the model was sculpted in */
  W.skeleton = (b, inv) => { const by = {}, list = b.map(([n, p, x, y, z]) => { const o = new T.Bone(); o.name = n; by[n] = o; o.home = [x, y, z]; const q = p ? by[p].home : [0, 0, 0]; o.position.set(x - q[0], y - q[1], z - q[2]); if (p) by[p].add(o); return o; }); return { by, sk:new T.Skeleton(list, inv) }; };
  const eye = new T.Vector3(), at = new T.Vector3(), clear = new T.MeshStandardMaterial({ color:0xe8f4f2, transparent:true, opacity:.34, roughness:.16, side:T.DoubleSide, depthWrite:false }); let reach = 15, full = 0, now = -1;
  // a wing of glass with veins (the bee)
  function glass(s){ const g = new T.Group(); for (const [L, w, a, z] of [[.40, .125, .30, .02], [.27, .085, .75, -.02]]){ const n = 9, P = [], I = []; for (let i = 0; i <= n; i++){ const t = i / n, e = w * sin(PI * min(1, t * .80 + .12)) + .006; for (const q of [-1, 1]){ const u = L * t, v = q * e * (q > 0 ? .55 : 1); P.push(s * (u * cos(a) + v * -sin(a) * -1), .012 * t, z - u * sin(a) + v * cos(a)); } if (i < n){ const k = i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); geo.setIndex(I); geo.computeVertexNormals(); g.add(new T.Mesh(geo, clear)); const V = [], line = (a, b) => V.push(...a, ...b), pt = i => P.slice(i * 3, i * 3 + 3); for (let i = 0; i < n; i++){ line(pt(i * 2), pt(i * 2 + 2)); line(pt(i * 2 + 1), pt(i * 2 + 3)); const m = k => [0, 1, 2].map(j => (pt(k * 2)[j] * .4 + pt(k * 2 + 1)[j] * .6)); line(m(i), m(i + 1)); if (i % 2 && i < 8) line(pt(i * 2), m(i + 1)), line(m(i), pt(i * 2 + 3)); } const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(V, 3)); g.add(new T.LineSegments(lg, veins)); } return g; }
  const veins = new T.LineBasicMaterial({ color:0x3a2a18, transparent:true, opacity:.75 });

  W.animal = sp => {
    const K = kind(sp.id), A = K.A, g = new T.Group(), hold = new T.Group(), { by, sk } = W.skeleton(A.b, K.inv), I = new T.Matrix4(), mesh = (geo, mat) => { const m = new T.SkinnedMesh(geo, mat); m.bind(sk, I); m.castShadow = m.receiveShadow = mat === W.skin; hold.add(m); return m; };
    hold.add(by.body); g.add(hold); const near = mesh(K.near, W.skin), far = mesh(K.far, W.skin), hair = K.hair ? mesh(K.hair, W.hair) : null; near.visible = false; if (hair) hair.visible = false; g.scale.setScalar(sp.s);
    const legs = (A.l || ['FL', 'FR', 'HL', 'HR']).map(n => by[n]), wings = (A.w || []).map(n => by[n]); if (A.c) wings.forEach((w, i) => w.add(glass(i ? 1 : -1)));
    const last = legs.map(() => 0), bent = legs.map(() => 0), ph = Math.random() * 9, hop = sp.k === 'small' || sp.k === 'frog'; let pace = 0;
    g.updateMatrixWorld = function(force){
      if (this.visible){
        // knees, neck, tail: they follow what the game does with the legs
        const t = time.value + ph; let top = 0; legs.forEach((l, i) => { const r = l.rotation.x, v = last[i] - r, q = v / (abs(v) + abs(r) * .25 + 1e-4); last[i] = r; top = max(top, abs(r)); bent[i] += (max(0, q) - bent[i]) * .35; }); pace += (min(1, top * 1.6) - pace) * .08;
        if (legs.length === 4 && !A.l) for (let i = 0; i < 4; i++){ const n = ['FL2', 'FR2', 'HL2', 'HR2'][i]; if (by[n]) by[n].rotation.x = bent[i] * pace * (i < 2 ? 1.35 : -.95); }
        const run = pace, l0 = last[0] || 0, b = by.body, y0 = b.home[1]; if (legs.length === 4){ b.rotation.x = (hop ? .10 : .055) * run * sin(l0 * 2); b.position.y = y0 + .02 * run * abs(l0); }
        if (by.neck){ by.neck.rotation.x = .045 * sin(t * .9) - .10 * run * l0; by.head.rotation.x = .05 * sin(t * 1.3 + 1) + .10 * run * l0; by.head.rotation.y = .16 * sin(t * .55) * (1 - run); }
        if (by.tail){ by.tail.rotation.y = .18 * sin(t * 1.9) * (1 - .4 * run); by.tail.rotation.x = -.10 * run; if (by.tail2) by.tail2.rotation.y = .28 * sin(t * 1.9 - .8); }
        // near: every hair. far: a light copy
        if (now !== time.value){ now = time.value; reach += ((full > 4 ? 6 : 15) - reach) * .1; full = 0; } eye.setFromMatrixPosition(camera.matrixWorld); at.setFromMatrixPosition(this.matrixWorld); const d = eye.distanceTo(at) / max(.45, this.scale.x), c = near.visible ? 34 : 30; near.visible = d < c; far.visible = !near.visible; if (hair){ hair.visible = near.visible && d < reach && near.material === W.skin; if (hair.visible) full++; }
      }
      T.Object3D.prototype.updateMatrixWorld.call(this, force);
    };
    return { g, legs, wings };
  };
  /** fruit and vegetables: one still shape each */
  const crops = new Map(); W.crop = id => { if (!crops.has(id)){ if (!bytes){ bytes = W.open(ANIMALS_ART.data); ANIMALS_ART.data = ''; } crops.set(id, shape(ANIMALS_ART[id], bytes, ANIMALS_ART[id].near)); } const m = new T.Mesh(crops.get(id), W.paint); m.castShadow = m.receiveShadow = true; return m; };
  if (typeof Rainforest !== 'undefined'){ const tick = Rainforest.tick; Rainforest.tick = dt => { time.value += dt; tick(dt); }; } else W.tick = dt => { time.value += dt; };
  return W;
})();

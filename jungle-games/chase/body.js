// THE PLAYER'S BODY, both modes (the designer 2026-12-30: "maximize the quality of the player 3d graphics"). The shapes are sculpted (tools/fighter.mjs -> fighter-art.js).
//   paint   real materials: every thread, pore and grain has its own bumps, shine and shadow, and everything mirrors the sky and the jungle around it
//   bones   the games move 13 joints (body, torso, head, arms, elbows, legs, knees, feet). Here they become 29: the back bends in a curve, the shoulders rise with the
//           arms, the neck shares the turn of the head, wrists and fingers open and close, the toes stay on the ground when the heel lifts
//   cloth   the tails of the vest, the ends of the belt and of the headband are cloth with weight, made anew every picture: they fall, swing, stream behind you and lie round the legs
//   Body.wear(root, joints, look) -> { dyes, grip, tick }      joints as in index.html's makeCharacter; look = { hair, beard, top, trim, pants, skin, shirt, band, wraps, leather, hairs, metal }
// Only looks: nothing here changes a rule of the game. Loaded after fighter-art.js and wild-art.js.
'use strict';
const Body = (() => {
  const T = THREE, B = {}, { sin, cos, abs, min, max, sqrt, PI, floor, acos } = Math, TAU = PI * 2, V = T.Vector3, cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k, ss = t => (t = cl(t), t * t * (3 - 2 * t)), small = matchMedia('(pointer: coarse)').matches;
  const DICE = Math.random, aside = f => { const r = Math.random; Math.random = DICE; try { return f(); } finally { Math.random = r; } };   // things made late must not touch the random numbers of the island (see wild-art.js)

  // ================================================================ what things are made of: seven little pictures that repeat (bumps x, bumps y, height, shine)
  let detail = null;
  function pictures(){
    if (detail) return detail; const N = 256, rnd = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(5113), grid = (n, m) => { const f = Float32Array.from({ length:n * m }, rnd); return (u, v) => { u = (u % 1 + 1) % 1 * n; v = (v % 1 + 1) % 1 * m; const i = floor(u), j = floor(v), a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), g = (x, y) => f[(y % m) * n + x % n]; return (g(i, j) * (1 - s) + g(i + 1, j) * s) * (1 - t) + (g(i, j + 1) * (1 - s) + g(i + 1, j + 1) * s) * t; }; };
    const dots = n => { const p = Float32Array.from({ length:n * n * 3 }, rnd); return (u, v) => { u = (u % 1 + 1) % 1 * n; v = (v % 1 + 1) % 1 * n; const i = floor(u), j = floor(v); let a = 9, b = 9, id = 0; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++){ const X = i + x, Y = j + y, k = ((Y + n) % n * n + (X + n) % n) * 3, d = (X + p[k] - u) ** 2 + (Y + p[k + 1] - v) ** 2; if (d < a){ b = a; a = d; id = p[k + 2]; } else if (d < b) b = d; } return [sqrt(a), sqrt(b), id]; }; };
    const soft = grid(6, 6), mid = grid(23, 23), fine = grid(90, 90), long = grid(110, 6), long2 = grid(46, 4), pores = dots(26), pores2 = dots(44), grain = dots(17), grain2 = dots(38), dent = dots(9);
    const weave = (n, loose, lean) => { const tu = Float32Array.from({ length:n }, () => .72 + .5 * rnd()), tv = Float32Array.from({ length:n }, () => .72 + .5 * rnd()); return (u, v) => { const x = u * n + (mid(u, v) - .5) * loose, y = v * n + (mid(v, u) - .5) * loose, i = ((floor(x) % n) + n) % n, j = ((floor(y) % n) + n) % n, a = x - floor(x) - .5, b = y - floor(y) - .5, over = lean ? (i + j) % 4 < 2 : (i + j) % 2 === 0, wa = min(1, .46 * tu[i] + .04), wb = min(1, .46 * tv[j] + .04), A = max(0, 1 - (a / wa) ** 2), C = max(0, 1 - (b / wb) ** 2), up = lean ? .80 : cos(b * PI) * .55 + .45, vp = lean ? .80 : cos(a * PI) * .55 + .45; return max(sqrt(A) * (over ? up : .46), sqrt(C) * (over ? .46 : vp)) * .92 + .08 * fine(u, v); }; };
    const linen = weave(44, .7, false), twill = weave(56, .4, true), gauze = weave(30, 1.5, false), K = [
      [linen, .85, h => .55 + .45 * h], [twill, .75, h => .55 + .45 * h], [gauze, 1.2, h => .5 + .5 * h],
      [(u, v) => { const a = pores(u, v), b = pores2(u, v); return .62 + .16 * soft(u, v) - .42 * max(0, 1 - a[0] * 3.4) - .20 * max(0, 1 - b[0] * 3.2) - .16 * max(0, 1 - (a[1] - a[0]) * 7) + .08 * fine(u, v); }, .50, h => .4 + .7 * h],   // skin: pores and the fine net between them
      [(u, v) => .5 * long(u + .02 * soft(u, v), v) + .3 * long2(u, v) + .2 * fine(u, v), 1.0, h => .35 + .65 * h],                                       // hair along v
      [(u, v) => { const a = grain(u + .02 * soft(u, v), v), b = grain2(u, v); return .30 * min(1, (a[1] - a[0]) * 2.6) + .38 * min(1, (b[1] - b[0]) * 2.2) + .22 * soft(u, v) + .10 * fine(u, v); }, .95, h => .25 + .75 * h],   // leather
      [(u, v) => .55 + .22 * min(1, dent(u, v)[0]) + .10 * long(v, u) + .08 * fine(u, v), .45, h => .4 + .6 * h]];                                        // hammered metal
    const D = new Uint8Array(N * N * 4 * K.length), H = new Float32Array(N * N); K.forEach(([f, k, s], l) => { for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[j * N + i] = f(i / N, j / N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++){ const o = (l * N * N + j * N + i) * 4, h = H[j * N + i], x = H[j * N + (i + N - 1) % N] - H[j * N + (i + 1) % N], y = H[(j + N - 1) % N * N + i] - H[(j + 1) % N * N + i]; D[o] = cl(.5 + x * k) * 255; D[o + 1] = cl(.5 + y * k) * 255; D[o + 2] = cl(h) * 255; D[o + 3] = cl(s(h)) * 255; } });
    detail = new T.DataTexture2DArray(D, N, N, K.length); detail.format = T.RGBAFormat; detail.type = T.UnsignedByteType; detail.wrapS = detail.wrapT = T.RepeatWrapping; detail.magFilter = T.LinearFilter; detail.minFilter = T.LinearMipmapLinearFilter; detail.generateMipmaps = true; detail.anisotropy = 8; detail.needsUpdate = true; return detail;
  }
  // ---- the pictures baked from the sculpture (tools/bake.mjs): 0 which way every dot looks | light, dirt, trim | open sky, dullness, gold thread. Near and far
  let baked = null; const blank = c => { const t = new T.DataTexture(new Uint8Array(c), 1, 1, T.RGBAFormat); t.needsUpdate = true; return t; };
  B.baked = () => baked || (baked = [0, 1].map(l => [0, 1, 2].map(k => { const u = { value:blank([[128, 128, 255, 255], [128, 0, 0, 255], [230, 128, 0, 255]][k]) }, src = FIGHTER_ART.paint && FIGHTER_ART.paint[l] && FIGHTER_ART.paint[l][k]; if (!src) return u; const i = new Image(), t = new T.Texture(i); t.format = T.RGBFormat; t.flipY = false; t.anisotropy = 8; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; i.onload = () => { t.needsUpdate = true; u.value = t; }; i.src = src; FIGHTER_ART.paint[l][k] = ''; return u; })));
  // ---- the sky and the jungle as a mirror sees them: what shines shows this
  let mirror = null;
  B.mirror = () => { if (mirror) return mirror; const s = new T.Scene(), m = new T.ShaderMaterial({ side:T.BackSide, depthWrite:false, vertexShader:'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader:`varying vec3 d;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
      void main(){ vec3 q = normalize(d); float a = atan(q.x, q.z); vec3 sky = mix(vec3(1.55, 1.75, 1.70), vec3(.42, .82, 1.35), smoothstep(.10, .95, q.y)); float cloud = n(vec2(a * 3., q.y * 7.)) * .6 + n(vec2(a * 7., q.y * 15.)) * .4; sky += vec3(.9, .85, .75) * smoothstep(.55, .85, cloud) * smoothstep(.05, .35, q.y);
        sky += vec3(16., 12.6, 8.4) * smoothstep(.955, .995, dot(q, normalize(vec3(40., 95., 30.)))); float edge = .10 + .32 * n(vec2(a * 2.6, 1.)) + .14 * n(vec2(a * 11., 4.)); vec3 leaves = mix(vec3(.05, .13, .03), vec3(.26, .44, .11), n(vec2(a * 16., q.y * 20.))); leaves *= .55 + 1.1 * smoothstep(-.1, .5, q.y);
        vec3 c = mix(leaves, sky, smoothstep(edge - .05, edge + .05, q.y)); float gap = smoothstep(.80, .90, n(vec2(a * 9., 7.))); c = mix(c, vec3(.9, 1.1, .8), gap * smoothstep(-.02, .04, q.y) * .6); c = mix(c, mix(vec3(.20, .25, .09), vec3(.10, .09, .05), smoothstep(-.25, -.9, q.y)), smoothstep(.02, -.10, q.y)); gl_FragColor = vec4(c, 1.);\n#include <encodings_fragment>\n }` });
    aside(() => { const o = new T.Mesh(new T.SphereGeometry(10, 48, 32), m); s.add(o); const p = new T.PMREMGenerator(renderer); mirror = p.fromScene(s, .015).texture; p.dispose(); }); return mirror; };

  // ================================================================ the paint
  /** embroidered between the shoulder blades: 1 fire, 2 water, 3 leaf, 4 wind, 5 sun. x = thread, y = the shadow round it */
  const EMBLEM = `
  float eDrop(vec2 p, float r, float h){ float y = p.y / h, w = r * sqrt(max(0., 1. - y * y)) * (y > 0. ? pow(max(0., 1. - y), .75) * 1.25 : 1.); return abs(p.x) - (abs(y) < 1. ? w : -abs(p.y) + h); }
  vec2 emblem(vec3 b){ if (b.z > -.05) return vec2(0.); vec2 p = (b.xy - vec2(0., 1.4300)) / .0500; p.x = abs(p.x); float r = length(p); if (r > 1.25) return vec2(0.); float d = abs(r - .97) - .055;
    if (uMark < 1.5){ float a = eDrop(p - vec2(0., .02), .36, .68), i = eDrop(p - vec2(0., -.22), .17, .34), s = eDrop(mat2(.88, .47, -.47, .88) * (p - vec2(.42, -.12)), .17, .44); d = min(d, max(min(a, s), -(i - .07))); d = min(d, i); }
    else if (uMark < 2.5){ d = min(d, max(eDrop(p - vec2(0., .10), .40, .68), -(eDrop(p - vec2(0., .02), .27, .48)))); d = min(d, abs(p.y + .20 + .07 * cos(p.x * 9.)) - .045 + step(.24, p.x)); d = min(d, max(abs(p.y + .60 - .06 * cos(p.x * 9.)) - .05, p.x - .55)); }
    else if (uMark < 3.5){ float w = .40 * sqrt(max(0., 1. - pow(abs(p.y) / .72, 1.6))) ; float leaf = p.x - w; float v = min(abs(p.x) - .03, abs(fract((p.y - p.x * .9) * 3.6) - .5) * .278 - .022); d = min(d, max(leaf, -v)); d = min(d, max(abs(p.x) - .035, abs(p.y + .74) - .10)); }
    else if (uMark < 4.5){ for (int i = 0; i < 3; i++){ float y = .38 - .36 * float(i), l = i == 1 ? .62 : .44; vec2 q = p - vec2(l - .16, y + .13); float hook = max(abs(length(q) - .13) - .045, -q.x - .02 + step(q.y, -.05) * -1.); d = min(d, max(abs(p.y - y) - .045, p.x - l + .16)); d = min(d, hook); } }
    else { float a = atan(p.x, p.y), k = abs(fract(a / .7854 + .5) - .5) * .7854; d = min(d, r - .34); d = min(d, max(k * r - .12 * (1. - (r - .42) / .40), abs(r - .60) - .19)); }
    float px = fwidth(p.y) + .012; float on = smoothstep(px, -px, d); return vec2(on * (.86 + .14 * sin((p.x + p.y) * 60.)), smoothstep(.10, 0., d) * (1. - on)); }\n`;
  const NAMES = ['one', 'top', 'trim', 'pants', 'skin', 'shirt', 'band', 'wraps', 'leather', 'hairs', 'metal'], USED = { one:0xffffff, top:0xb0402a, trim:0x2c2320, pants:0x3a3430, skin:0x8a5636, shirt:0xd8cdb8, band:0xcf1f20, wraps:0xd9ccb2, leather:0x5a3d28, hairs:0x1c1310, metal:0xd6a24a };
  B.paint = (dyes, cloth, far) => {
    const m = new T.MeshStandardMaterial({ color:0xffffff, roughness:1, metalness:0, skinning:!cloth, envMap:B.mirror(), envMapIntensity:.62, side:cloth ? T.DoubleSide : T.FrontSide }), sway = new V(); m.shadowSide = cloth ? T.DoubleSide : T.BackSide; m.customProgramCacheKey = () => 'body' + (cloth ? 1 : 0); const pics = B.baked()[far ? 1 : 0], mark = m.userData.mark = { value:0 }; m.userData.sway = sway; const glow = m.userData.glow = { value:new T.Vector4(0, 0, 0, 0) };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { detail:{ value:pictures() }, uDye:{ value:dyes }, uSway:{ value:sway }, uGlow:glow, uMark:mark, tLook:pics[0], tTone:pics[1], tMat:pics[2] }); const D = cloth ? '#define CLOTH\n' : '';
      sh.vertexShader = D + `uniform vec3 uDye[11]; uniform vec3 uSway; varying vec3 vB, vBN, vM0, vM1, vM2; varying vec4 vTint; flat varying float vKind;\n#ifdef CLOTH\nattribute vec3 aTan; attribute vec4 aAt; varying vec4 vAt;\n#else\nattribute vec4 aTint, aFlow; attribute vec2 aUv; varying vec3 vFlow, vPic; flat varying float vSlot;\n#endif\n` + sh.vertexShader
        .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
          #ifdef CLOTH
            vM0 = normalMatrix * aTan; vM2 = normalMatrix * objectNormal; vM1 = cross(vM2, vM0); vB = vec3(aAt.xy, 0.); vBN = vec3(0., 0., 1.); vAt = aAt; vKind = aAt.w > 1.5 ? 0. : 7.; vTint = vec4(1.);
          #else
            mat3 q = normalMatrix * mat3(skinMatrix); vM0 = q[0]; vM1 = q[1]; vM2 = q[2]; vB = position; vBN = normal; vFlow = aFlow.xyz; vKind = skinIndex.w; vTint = vec4(aTint.rgb * uDye[int(skinIndex.z)], aTint.a); vSlot = skinIndex.z; vPic = aUv.x > .99999 && aUv.y > .99999 ? vec3(0.) : vec3(fract(aUv.x * 65535. / 32768.) * 32768. / 32767., aUv.y * 65535. / 32767., aUv.x * 65535. > 32767.5 ? -1. : 1.);
          #endif`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifndef CLOTH\ntransformed += uSway * aFlow.w;\n#endif');
      sh.fragmentShader = D + `uniform mediump sampler2DArray detail; uniform vec3 uDye[11]; uniform vec4 uGlow; varying vec3 vB, vBN, vM0, vM1, vM2; varying vec4 vTint; flat varying float vKind; vec3 bOff; float bRough, bMetal, bSheen, bSkin, bCav;\n#ifdef CLOTH\nvarying vec4 vAt;\n#else\nvarying vec3 vFlow, vPic; flat varying float vSlot; uniform float uMark; uniform sampler2D tLook, tTone, tMat;\n#endif\n` + (cloth ? '' : EMBLEM) + sh.fragmentShader
        .replace('#include <map_fragment>', `
          float L, F, K; bSheen = 0.; bSkin = 0.; bMetal = 0.; float R0, R1, dark = .0; vec3 tint = vTint.rgb;
          if (vKind < .5){ L = 0.; F = 15.; K = 1.1; R0 = .94; R1 = .80; bSheen = .30; dark = .42; } else if (vKind < 1.5){ L = 3.; F = 13.; K = .42; R0 = .58; R1 = .40; bSkin = 1.; dark = .10; } else if (vKind < 2.5){ L = 3.; F = 1.; K = 0.; R0 = R1 = .04; } else if (vKind < 3.5){ L = 4.; F = 16.; K = 1.5; R0 = .74; R1 = .42; bSheen = .16; dark = .62; }
          else if (vKind < 4.5){ L = 5.; F = 10.; K = 1.15; R0 = .72; R1 = .40; dark = .40; } else if (vKind < 5.5){ L = 6.; F = 9.; K = .8; R0 = .42; R1 = .22; bMetal = 1.; dark = .15; } else if (vKind < 6.5){ L = 2.; F = 13.; K = 1.35; R0 = .97; R1 = .86; bSheen = .22; dark = .55; } else if (vKind < 7.5){ L = 1.; F = 14.; K = 1.0; R0 = .90; R1 = .72; bSheen = .34; dark = .40; } else { L = 3.; F = 18.; K = .35; R0 = .40; R1 = .26; bSkin = .8; dark = .06; }
          #ifdef CLOTH
            float hem = vAt.z, x = abs(vAt.x); bool inside = !gl_FrontFacing; float px = fwidth(hem) + 1e-5; vec3 top = uDye[vAt.w > 1.5 ? (vAt.w > 2.5 ? 6 : 2) : 1], trim = uDye[2]; tint = top;
            if (vAt.w < 1.5){ float band = smoothstep(.0300 + px, .0300 - px, hem); tint = mix(tint, trim, band); float line = smoothstep(px, -px, abs(hem - .0345) - .0011) + smoothstep(px, -px, abs(hem - .0555) - .0011); float tri = abs(fract(x * 38.) - .5) * 2., zig = smoothstep(.10, -.10, abs((hem - .0360) / .0180 - tri) - .20) * step(.0355, hem) * step(hem, .0545); tint = mix(tint, uDye[10] * .92, clamp(line + zig, 0., 1.)); tint *= 1. - .30 * smoothstep(.0022 + px, .0022 - px, abs(hem - .0268)) ; if (inside) tint = mix(trim * .9, tint, .12); }
            else { float line = smoothstep(px, -px, abs(hem - .012) - .0012); tint = mix(tint, uDye[10] * .9, line); } tint *= 1. - .35 * smoothstep(.0040, .0, hem); bCav = 1.;
            float fall = smoothstep(0., -.10, vAt.y), wv = vAt.x * 78. + 1.6 * sin(vAt.y * 7.) + vAt.w * 2.; float crease = sin(wv) + .45 * sin(wv * 2.3 + 1.); tint *= 1. + .10 * crease * fall;               // it hangs in soft folds
          #else
            bCav = vTint.a; bool pic = abs(vPic.z) > .5; vec3 look, tone, mat; if (pic){ look = texture2D(tLook, vPic.xy).xyz * 2. - 1.; tone = texture2D(tTone, vPic.xy).xyz; mat = texture2D(tMat, vPic.xy).xyz; look.x *= sign(vPic.z); bCav = mat.r;
              float gold = smoothstep(.30, .62, mat.b); tint = mix(tint, uDye[2] * 1.25, smoothstep(.30, .62, tone.b)); tint = mix(tint, uDye[10], gold); if (gold > .5 && vKind != 5.){ bMetal = .55; R0 = .62; R1 = .40; }
              if (vSlot == 1. && uMark > .5){ vec2 e = emblem(vB); tint = mix(tint, uDye[6], e.x); tint *= 1. - .45 * e.y; } tint *= tone.r * 2.; tint = mix(tint, tint * .55 + vec3(.33, .25, .16) * .42 * tone.r * 2., tone.g); }
          #endif
          vec3 w = pow(abs(normalize(vBN)), vec3(6.)); w /= w.x + w.y + w.z; vec4 a = texture(detail, vec3(vB.zy * F, L)), b = texture(detail, vec3(vB.xz * F, L)), c = texture(detail, vec3(vB.xy * F, L)), d = a * w.x + b * w.y + c * w.z;
          K *= clamp(1.35 - length(vViewPosition) * .11, .25, 1.); bOff = (vec3(0., a.g - .5, a.r - .5) * w.x + vec3(b.r - .5, 0., b.g - .5) * w.y + vec3(c.r - .5, c.g - .5, 0.) * w.z) * 2. * K;
          vec4 big = texture(detail, vec3(vB.zy * 1.7 + vB.x, 3.)); float worn = big.b;                       // a little dust and wear, never the same twice
          tint = pow(max(tint, vec3(0.)), vec3(2.2)); 
          #ifdef CLOTH
          tint *= .60;
          #else
          if (vKind < .5 || (vKind > 6.5 && vKind < 7.5)) tint *= .76;
          #endif
          tint *= 1. - dark + dark * 1.45 * d.b; if (vKind != 2. && bSkin < .5) tint *= .84 + .30 * worn; bRough = mix(R0, R1, d.a * d.b * 1.3); if (bSkin > .5) bRough += .10 * (worn - .5);
          #ifndef CLOTH
          if (pic) bRough += (mat.g - .5) * .9;
          #endif
          diffuseColor.rgb *= tint;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(bRough, .04, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = bMetal;')
        .replace('#include <normal_fragment_maps>', `
          #ifdef CLOTH
            normal = normalize(normal + normalize(vM0) * (cos(wv) + .45 * 2.3 * cos(wv * 2.3 + 1.)) * .20 * fall * (gl_FrontFacing ? 1. : -1.));
          #else
            if (pic) normal = normalize(vM0 * look.x + vM1 * look.y + vM2 * look.z);
          #endif
          normal = normalize(normal + (normalize(vM0) * bOff.x + normalize(vM1) * bOff.y + normalize(vM2) * bOff.z));`)
        .replace('#include <aomap_fragment>', `{ vec3 eyeV = normalize(vViewPosition), upV = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz); float edge = 1. - clamp(dot(normal, eyeV), 0., 1.), sky = .5 + .5 * dot(normal, upV), ao = bCav * bCav;
          reflectedLight.indirectDiffuse *= mix(ao, 1., .12); reflectedLight.directDiffuse *= mix(.45, 1., bCav); reflectedLight.indirectSpecular *= clamp(pow(clamp(dot(normal, eyeV), 0., 1.) + bCav, 1.6) - 1. + bCav, 0., 1.);
          if (bSkin > .5) reflectedLight.indirectDiffuse *= mix(vec3(1.12, .94, .88), vec3(1.), bCav);                          // light bounces red inside skin
          #if NUM_DIR_LIGHTS > 0
            vec3 ld = directionalLights[0].direction, lc = directionalLights[0].color; float nl = dot(normal, ld);
            if (bSkin > .5) totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, .26, .13) * lc * .16 * smoothstep(-.42, .10, nl) * smoothstep(.55, .0, nl) * bCav;
            totalEmissiveRadiance += diffuseColor.rgb * bSheen * lc * .55 * pow(edge, 3.) * (.35 + .65 * clamp(nl + .4, 0., 1.)) * bCav;
          #endif
          totalEmissiveRadiance += (diffuseColor.rgb * .9 + .012) * pow(edge, 3.5) * sky * vec3(.62, .82, .78) * (bSkin > .5 ? .45 : .75) * bCav;   // the open sky behind you draws an edge of light
          if (vKind == 2.) totalEmissiveRadiance += vec3(1.7) * smoothstep(.966, .984, dot(reflect(-eyeV, normal), normalize(upV * .80 + vec3(.34, 0., .62))));
          totalEmissiveRadiance += uGlow.rgb * (uGlow.a * .10 + uGlow.a * pow(edge, 2.) * 1.2); }`);
    };
    return m;
  };

  // ================================================================ shapes and joints
  const shapes = new Map(); let bytes = null, HOME = null, NAMESB = null;
  function shape(c){
    const n = c.n, p = new Int16Array(bytes, c.p, n * 3), a = new Uint8Array(bytes, c.a, n * 16), pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), tint = new Uint8Array(n * 4), flow = new Int8Array(n * 4), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), k = c.s / 32767;
    for (let i = 0; i < n * 3; i++) pos[i] = p[i] * k; for (let i = 0; i < n; i++){ const q = i * 16, o = i * 4; for (let j = 0; j < 3; j++){ nor[o + j] = a[q + j] << 24 >> 24; flow[o + j] = a[q + 8 + j] << 24 >> 24; } for (let j = 0; j < 4; j++) tint[o + j] = a[q + 4 + j]; flow[o + 3] = min(127, a[q + 11] / 255 * c.f * 127); si[o] = a[q + 12]; si[o + 1] = a[q + 13]; si[o + 2] = a[q + 15]; si[o + 3] = a[q + 3]; sw[o] = a[q + 14]; sw[o + 1] = 255 - a[q + 14]; }
    const g = new T.BufferGeometry(), A = T.BufferAttribute; g.setAttribute('position', new A(pos, 3)); g.setAttribute('normal', new A(nor, 4, true)); g.setAttribute('aTint', new A(tint, 4, true)); g.setAttribute('aFlow', new A(flow, 4, true)); g.setAttribute('aUv', new A(new Uint16Array(bytes, c.u, c.n * 2), 2, true)); g.setAttribute('skinIndex', new A(si, 4)); g.setAttribute('skinWeight', new A(sw, 4, true)); g.setIndex(new A(new Uint16Array(bytes, c.i, c.t), 1)); g.boundingSphere = new T.Sphere(new V(0, 1, 0), 2.6); return g;
  }
  function open(){ if (bytes) return; bytes = WildArt.open(FIGHTER_ART.data); FIGHTER_ART.data = ''; NAMESB = FIGHTER_ART.b.map(b => b[0]); HOME = {}; for (const [n, , x, y, z] of FIGHTER_ART.b) HOME[n] = new V(x, y, z); }
  // Sunbird regalia. Each feather is lofted around its joint. The rolled lip,
  // lacquer and raised midrib share the fighter's packed vertex format and dyes.
  const regalia = {};
  function plumage(lod){
    if (regalia[lod]) return regalia[lod];
    const fine = lod === 'near', g = new T.BufferGeometry(), ix = [];
    const position = [], normal = [], aTint = [], aFlow = [], aUv = [], skinIndex = [], skinWeight = [];
    function panel(bone, map, u0, u1, v0, v1, nu, nv, slot, kind, shade){
      const base = position.length / 3, id = NAMESB.indexOf(bone);
      for (let j=0;j<=nv;j++) for (let i=0;i<=nu;i++){
        const u=u0+(u1-u0)*i/nu, v=v0+(v1-v0)*j/nv, p=map(u,v);
        const du=map(u+.0001,v).sub(map(u-.0001,v));
        const dv=map(u,v+.0001).sub(map(u,v-.0001));
        const n=du.cross(dv).normalize(), light=cl(shade*(.70+.30*sin(cl(v)*2.25)));
        position.push(...p.toArray()); normal.push(...n.multiplyScalar(127).toArray(),0);
        const c=255*light;
        aTint.push(c,c,c,255); aFlow.push(0,-127,0,0); aUv.push(65535,65535);
        skinIndex.push(id,0,slot,kind); skinWeight.push(255,0,0,0);
        if(i && j){ const d=base+j*(nu+1)+i, a=d-nu-2; ix.push(a,a+1,d,a,d,d-1); }
      }
    }
    // Positive u runs clockwise seen from above, v runs down the plate.
    function feather(bone, angle, y, length, radius, arc, flare, tip, slot, sweep=0){
      const o=HOME[bone], steps=fine?8:4;
      function surface(u,v,h=0){
        const a=angle+arc*u*(1-.18*v)+sweep*v;
        const r=radius+flare*v+.012*sin(PI*v)+.008*(1-sqrt(u*u+.002))+h;
        return new V(o.x+r*sin(a),y-length*v-tip*v*(1-sqrt(u*u+.002)),o.z+r*cos(a));
      }
      const face=(u,v)=>surface(u,v);
      // du cross dv points inward, so reverse the u interval and normals together.
      const outer=(u,v)=>face(-u,v);
      const edge = 1;
      panel(bone,outer,-edge,edge,0,.92,steps,fine?5:2,slot,4,1);
      panel(bone,outer,-1,1,.92,1,steps,1,10,5,1);
      panel(bone,(u,v)=>surface(-u,1,-.009*v),-1,1,0,1,steps,1,2,4,.68);
      // Tuck the root and both returns underneath the old leather shell.
      const depth=bone.startsWith('sh') ? .043 : .028;
      panel(bone,(u,v)=>surface(-u,0,-depth*(1-v)).add(new V(0,(1-v)*.022,0)),-1,1,0,1,steps,1,slot,4,.94);
      if (!fine) return;
      if (slot===1){
        // A split chevron inlaid around the central quill.
        for(const sign of [-1,1]){
          const line=(u,v)=>surface(-u,v+.18*(1-abs(u)),.0022);
          panel(bone,line,.44*sign-.37,.44*sign+.37,.42,.46,6,1,10,5,1);
          panel(bone,line,.44*sign-.37,.44*sign+.37,.46,.52,6,1,2,4,.96);
        }
      }
      for (const side of [-1,1]){
        panel(bone,(u,v)=>surface(-side,v,-depth*(.5+side*u)),-.5,.5,0,1,1,5,2,4,.74);
        panel(bone,(u,v)=>surface(-u,v,.0015),side*.975-.025,side*.975+.025,0,.92,1,5,10,5,.92);
        panel(bone,(u,v)=>surface(-u*(1.2-v),v,.002+.003*(1-abs(u)/.065)),side*.0325-.0325,side*.0325+.0325,.09,.92,1,6,10,5,1);
      }
    }
    for (const s of [-1,1]){
      const side=s>0?'L':'R', out=s*PI/2;
      // Three sweeping pinions fan away from the sword shoulder.
      for(let i=0;i<3;i++){
        const tall=s<0?1:.76;
        feather('sh'+side,out,1.476+i*.049,.068,.084+i*.005,1.68,.012*tall,.047*tall,i===2?1:2);
      }
      for(const f of [-1,1]){
        feather('sh'+side,out+f*1.05,1.557,.104,.091,.55,.006,s<0?.074:.033,2,-f*.42);
      }
      feather('sh'+side,out,1.58,.102,.092,.87,.026,s<0?.105:.065,1);
      feather('el'+side,out,1.235,.133,.056,1.64,-.006,.033,2);
      feather('el'+side,out,1.22,.077,.062,1.12,-.005,.043,1);
      feather('kn'+side,0,.493,.149,.069,1.15,-.012,.055,2);
      feather('kn'+side,0,.582,.12,.078,.99,.003,.045,1);
    }
    for(const [name,data] of Object.entries({position,normal,aTint,aFlow,aUv,skinIndex,skinWeight})){
      const Type=name==='position'?Float32Array:name==='aUv'?Uint16Array:['normal','aFlow'].includes(name)?Int8Array:Uint8Array;
      g.setAttribute(name,new T.BufferAttribute(new Type(data),data.length*3/position.length,!['position','skinIndex'].includes(name)));
    }
    g.setIndex(ix); return regalia[lod]=g;
  }
  function outfit(ids){
    const key = ids.join(); if (shapes.has(key)) return shapes.get(key); open(); const out = {}; for (const lod of ['near', 'far']){ const list = ids.map(id => shape(FIGHTER_ART[id][lod])).concat(plumage(lod)), g = new T.BufferGeometry(); let nv = 0, ni = 0; for (const s of list){ nv += s.attributes.position.count; ni += s.index.count; }
      for (const [name, at] of Object.entries(list[0].attributes)){ const d = new at.array.constructor(nv * at.itemSize); let q = 0; for (const s of list){ d.set(s.attributes[name].array, q); q += s.attributes[name].array.length; } g.setAttribute(name, new T.BufferAttribute(d, at.itemSize, at.normalized)); } const ix = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, k = 0; for (const s of list){ const a = s.index.array; for (let i = 0; i < a.length; i++) ix[k++] = a[i] + v; v += s.attributes.position.count; } g.setIndex(new T.BufferAttribute(ix, 1)); g.boundingSphere = list[0].boundingSphere; out[lod] = g; } shapes.set(key, out); return out; }
  B.home = n => { open(); return HOME[n]; };

  // ================================================================ cloth. One pattern for everybody, own points for each
  let PAT = null;
  function pattern(){
    if (PAT) return PAT; const S = 1.05, pts = [], pin = [], at = [], link = [], tri = [], nb = [], part = [];
    /** a piece: C across, R down. f(c, r) = where it hangs at rest, bone = what holds it, held(c, r) = how firmly it follows (1 = sewn on), cut = the column after which it is slit, from row s */
    function piece(C, R, f, bone, { kind, uv, cut = -1, s = 0, free = 1 }){ const o = pts.length, id = (c, r) => o + r * C + c; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++){ pts.push(f(c, r)); pin.push(r === 0 ? bone : null); at.push([...uv(c, r), kind]); part.push(bone); }
      const L = (a, b, k) => { const p = pts[a], q = pts[b]; link.push([a, b, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), k]); }, open_ = (c, r) => c === cut && r >= s; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++){ if (r + 1 < R) L(id(c, r), id(c, r + 1), 1); if (c + 1 < C && r && !open_(c, r)) L(id(c, r), id(c + 1, r), .9); if (r + 2 < R) L(id(c, r), id(c, r + 2), .22); if (c + 1 < C && r + 1 < R && !open_(c, r)){ if ((c + r) & 1) L(id(c, r), id(c + 1, r + 1), .35); else L(id(c + 1, r), id(c, r + 1), .35); }
          nb.push([open_(c - 1, r) || !c ? id(c, r) : id(c - 1, r), open_(c, r) || c === C - 1 ? id(c, r) : id(c + 1, r), r ? id(c, r - 1) : id(c, r), r + 1 < R ? id(c, r + 1) : id(c, r)]); if (c + 1 < C && r + 1 < R && !open_(c, r)) tri.push(id(c, r), id(c, r + 1), id(c + 1, r), id(c + 1, r), id(c, r + 1), id(c + 1, r + 1)); } return [o, pts.length]; }
    // the tails: from one side of the belt's knot round the back to the other. Short in front, long behind, slit in the middle of the back
    const C = 28, R = 10, half = C / 2, ang = c => { const k = c < half ? c / (half - 1) : (C - 1 - c) / (half - 1), a = mix(.13, PI - .012, k ** .96); return c < half ? a : -a; }, len = a => mix(.27, .55, ((1 - cos(a)) / 2) ** 1.25) - .04 * Math.exp(-(((abs(a) - 1.5) / .5) ** 2)), top = a => [sin(a) * .149 * S, 1.056 * S, (-.020 + cos(a) * (cos(a) > 0 ? .116 : .118)) * S];
    const tails = piece(C, R, (c, r) => { const a = ang(c), l = len(a) * S * r / (R - 1), p = top(a), fl = .19, q = Math.hypot(1, fl), pl = .012 * sin(c * PI) * (r / R); return [p[0] + sin(a) * (l * fl / q + pl), p[1] - l / q, p[2] + cos(a) * (l * fl / q + pl)]; }, 'hips', { kind:1, cut:half - 1, s:2, uv:(c, r) => { const a = ang(c), l = len(a) * S; return [a * (.149 + .08 * r / (R - 1)) * S, -l * r / (R - 1), l * (1 - r / (R - 1))]; } });
    // where the slit and the front edges are: the trim runs along them too
    for (let i = tails[0]; i < tails[1]; i++){ const c = (i - tails[0]) % C, r = floor((i - tails[0]) / C), w = c < half ? c : C - 1 - c, back = half - 1 - w, step = .042; at[i][2] = min(at[i][2], w * step * (1 + r * .04)); if (r >= 2) at[i][2] = min(at[i][2], back * step * (1 + r * .04)); else at[i][2] = min(at[i][2], back * step + (2 - r) * .055); }
    for (const s of [1, -1]) piece(3, 9, (c, r) => { const t = r / 8, w = mix(.014, .026, ss(t * 1.6)); return [s * (.016 + .055 * t) * S + (c - 1) * w, (1.050 - .30 * t) * S, (.150 + .02 * t) * S]; }, 'hips', { kind:2, uv:(c, r) => [(c - 1) * .026, -r / 8 * .30, min((8 - r) / 8 * .30, c === 1 ? 1 : 1)] });
    // the two ends of the scarf: from under its edge down both sides of the back, the emblem stays free between them
    for (const s of [1, -1]) piece(4, 11, (c, r) => { const t = r / 10, w = mix(.012, .0195, ss(t * 2.2)); return [s * (.092 + .012 * t) * S + (c - 1.5) * w, (1.482 - .40 * t) * S, (-.150 - .045 * t) * S - Math.abs(c - 1.5) * w * .15]; }, 'chest', { kind:3, uv:(c, r) => [(c - 1.5) * .0195, -r / 10 * .42, (10 - r) / 10 * .42] });
    const n = pts.length, A = new Float32Array(n * 4); at.forEach((v, i) => A.set(v, i * 4)); const la = new Uint16Array(link.length), lb = new Uint16Array(link.length), lr = new Float32Array(link.length), lk = new Float32Array(link.length); link.forEach(([a, b, r, k], i) => { la[i] = a; lb[i] = b; lr[i] = r; lk[i] = k; });
    const N4 = new Uint16Array(n * 4); nb.forEach((v, i) => N4.set(v, i * 4)); return PAT = { n, rest:new Float32Array(pts.flat()), pin, part, tails, at:new T.BufferAttribute(A, 4), idx:new T.BufferAttribute(Uint16Array.from(tri), 1), la, lb, lr, lk, nb:N4, legs:tails[1] + 54 };
  }
  const m4 = new T.Matrix4(), inv = new T.Matrix4(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), q3 = new T.Quaternion(), v1 = new V(), v2 = new V(), v3 = new V(), v4 = new V(), ONE = new V(1, 1, 1), EY = new V(0, 1, 0), EZ = new V(0, 0, 1), EX = new V(1, 0, 0), eul = new T.Euler(), I4 = new T.Matrix4(), caps = new Float32Array(4 * 7), eye = new V();
  const OUT = new Float32Array(900);
  class Cloth {
    constructor(bones, dyes){ const P = pattern(), g = new T.BufferGeometry(); this.P = P; this.bones = bones; this.p = new Float32Array(P.n * 3); this.q = new Float32Array(P.n * 3); this.nor = new Float32Array(P.n * 3); this.tan = new Float32Array(P.n * 3); const A = (d, k) => { const a = new T.BufferAttribute(d, k); a.setUsage(T.DynamicDrawUsage); return a; };
      g.setAttribute('position', A(this.p, 3)); g.setAttribute('normal', A(this.nor, 3)); g.setAttribute('aTan', A(this.tan, 3)); g.setAttribute('aAt', P.at); g.setIndex(P.idx); g.boundingSphere = new T.Sphere(new V(), 2); this.mat = B.paint(dyes, true); const m = this.mesh = new T.Mesh(g, this.mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrixWorld = () => {}; m.matrixWorld.copy(I4); this.at = new V(1e9, 0, 0); this.vel = new V(); this.fresh = true; this.ph = DICE() * 9; this.t = 0; }
    /** put everything where it hangs, right now */
    lay(){ const { P, p, q } = this; for (let i = 0; i < P.n; i++){ const b = this.bones[P.part[i]]; v1.set(P.rest[i * 3], P.rest[i * 3 + 1], P.rest[i * 3 + 2]).sub(HOME[P.part[i]]).applyMatrix4(b.matrixWorld); p[i * 3] = q[i * 3] = v1.x; p[i * 3 + 1] = q[i * 3 + 1] = v1.y; p[i * 3 + 2] = q[i * 3 + 2] = v1.z; } this.fresh = false; }
    tick(dt, root, ground){
      const { P, p, q, vel } = this, n = P.n; v1.setFromMatrixPosition(root.matrixWorld); const dx = v1.x - this.at.x, dy = v1.y - this.at.y, dz = v1.z - this.at.z, far = dx * dx + dy * dy + dz * dz > 16; this.at.copy(v1); this.mesh.geometry.boundingSphere.center.set(v1.x, v1.y + 1, v1.z); if (far || this.fresh){ this.lay(); vel.set(0, 0, 0); dt = max(dt, .016); } else if (dt > 0){ const k = 1 - Math.exp(-dt * 14); vel.x += (cl(dx / dt, -45, 45) - vel.x) * k; vel.y += (cl(dy / dt, -45, 45) - vel.y) * k; vel.z += (cl(dz / dt, -45, 45) - vel.z) * k; }
      if (dt > 0){ const steps = dt > .024 ? 2 : 1, h = min(dt, .05) / steps, carry = far ? 0 : .82; if (!far) for (let i = 0, k = 0; i < n; i++, k += 3){ p[k] += dx * carry; p[k + 1] += dy * carry; p[k + 2] += dz * carry; q[k] += dx * carry; q[k + 1] += dy * carry; q[k + 2] += dz * carry; }
        const sp = vel.length(), wx = -vel.x * .62, wy = -vel.y * .55, wz = -vel.z * .62, over = sp > 26 ? 26 / sp : 1, fl = min(1, sp / 12);
        // the legs, thighs and shins, and the hips: cloth lies on them
        const joint = (n1, n2, r, o) => { v2.setFromMatrixPosition(this.bones[n1].matrixWorld); caps[o] = v2.x; caps[o + 1] = v2.y; caps[o + 2] = v2.z; v2.setFromMatrixPosition(this.bones[n2].matrixWorld); caps[o + 3] = v2.x - caps[o]; caps[o + 4] = v2.y - caps[o + 1]; caps[o + 5] = v2.z - caps[o + 2]; caps[o + 6] = r; }; joint('hipL', 'knL', .134, 0); joint('hipR', 'knR', .134, 7); joint('knL', 'ftL', .112, 14); joint('knR', 'ftR', .112, 21);
        m4.extractRotation(this.bones.hips.matrixWorld); for (let i = 0, k = 0; i < P.legs; i++, k += 3){ v2.set(P.rest[k], 0, P.rest[k + 2] + .02).normalize().applyMatrix4(m4); OUT[k] = v2.x; OUT[k + 1] = v2.y; OUT[k + 2] = v2.z; }
        for (let s = 0; s < steps; s++){ this.t += h; const h2 = h * h, damp = Math.pow(.10, h * 1.0), t = this.t * 9 + this.ph;
          for (let i = 0, k = 0; i < n; i++, k += 3){ const x = p[k], y = p[k + 1], z = p[k + 2]; if (P.pin[i]) continue; const ph = P.at.array[i * 4 + 1] * 13 + P.at.array[i * 4] * 7, f = sin(t * (.6 + fl) + ph) * (1.1 + 15 * fl), nx = this.nor[k], ny = this.nor[k + 1], nz = this.nor[k + 2], g = -10.5; p[k] += (x - q[k]) * damp + (wx * over + nx * f) * h2; p[k + 1] += (y - q[k + 1]) * damp + (g + wy * over + ny * f) * h2; p[k + 2] += (z - q[k + 2]) * damp + (wz * over + nz * f) * h2; q[k] = x; q[k + 1] = y; q[k + 2] = z; }
          for (let i = 0, k = 0; i < n; i++, k += 3) if (P.pin[i]){ v2.set(P.rest[k], P.rest[k + 1], P.rest[k + 2]).sub(HOME[P.pin[i]]).applyMatrix4(this.bones[P.pin[i]].matrixWorld); p[k] = q[k] = v2.x; p[k + 1] = q[k + 1] = v2.y; p[k + 2] = q[k + 2] = v2.z; }
          for (let it = 0; it < 4; it++){ const { la, lb, lr, lk, pin } = P; for (let i = 0; i < la.length; i++){ const a = la[i] * 3, b = lb[i] * 3, x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], d = sqrt(x * x + y * y + z * z) || 1e-6, e = (d - lr[i]) / d * lk[i], fa = pin[la[i]] ? 0 : pin[lb[i]] ? 1 : .5, fb = pin[lb[i]] ? 0 : pin[la[i]] ? 1 : .5; if (lk[i] < .3 && e > 0) continue; p[a] += x * e * fa; p[a + 1] += y * e * fa; p[a + 2] += z * e * fa; p[b] -= x * e * fb; p[b + 1] -= y * e * fb; p[b + 2] -= z * e * fb; }
            if (it > 1) for (let i = 0, k = 0; i < P.legs; i++, k += 3) if (!pin[i]){ const ow = OUT[k], ov = OUT[k + 1], oz = OUT[k + 2]; for (let c = 0; c < 28; c += 7){ const x = p[k] - caps[c], y = p[k + 1] - caps[c + 1], z = p[k + 2] - caps[c + 2], ax = caps[c + 3], ay = caps[c + 4], az = caps[c + 5], u = cl((x * ax + y * ay + z * az) / (ax * ax + ay * ay + az * az)), ex = x - ax * u, ey = y - ay * u, ez = z - az * u, d = sqrt(ex * ex + ey * ey + ez * ez), r = caps[c + 6], w = ex * ow + ey * ov + ez * oz; if (w < r * .35 && u > 0 && u < 1 && w > -.34){ const sx = ex - ow * w, sy = ey - ov * w, sz = ez - oz * w, s2 = sx * sx + sy * sy + sz * sz; if (s2 < r * r){ const m = sqrt(r * r - s2) - w; p[k] += ow * m; p[k + 1] += ov * m; p[k + 2] += oz * m; q[k] += ow * m * .9; q[k + 1] += ov * m * .9; q[k + 2] += oz * m * .9; continue; } } if (d < r && d > 1e-5){ const m = (r - d) / d; p[k] += ex * m; p[k + 1] += ey * m; p[k + 2] += ez * m; q[k] += ex * m * .6; q[k + 1] += ey * m * .6; q[k + 2] += ez * m * .6; } } } }
          for (let k = P.legs * 3; k < n * 3; k += 3) if (!P.pin[k / 3]) for (const [b, r, oy, oz] of BACK){ v2.set(0, oy, oz).applyMatrix4(this.bones[b].matrixWorld); const x = p[k] - v2.x, y = p[k + 1] - v2.y, z = p[k + 2] - v2.z, d = sqrt(x * x + y * y + z * z); if (d < r){ const m = (r - d) / (d || 1); p[k] += x * m; p[k + 1] += y * m; p[k + 2] += z * m; } }
          if (ground !== undefined) for (let k = 1; k < n * 3; k += 3) if (p[k] < ground + .012) p[k] = ground + .012; } }
      // which way every point looks
      const { nb } = P, N = this.nor, T_ = this.tan; for (let i = 0, k = 0, j = 0; i < n; i++, k += 3, j += 4){ const a = nb[j] * 3, b = nb[j + 1] * 3, c = nb[j + 2] * 3, d = nb[j + 3] * 3; let ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2]; const wx = p[c] - p[d], wy = p[c + 1] - p[d + 1], wz = p[c + 2] - p[d + 2]; let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, l = 1 / (sqrt(nx * nx + ny * ny + nz * nz) || 1); N[k] = nx * l; N[k + 1] = ny * l; N[k + 2] = nz * l; l = 1 / (sqrt(ux * ux + uy * uy + uz * uz) || 1); T_[k] = ux * l; T_[k + 1] = uy * l; T_[k + 2] = uz * l; }
      const A = this.mesh.geometry.attributes; A.position.needsUpdate = A.normal.needsUpdate = A.aTan.needsUpdate = true;
    }
  }
  const BACK = [['chest', .150, .06, -.02], ['chest', .142, -.03, -.02], ['chest', .130, -.10, -.02], ['hips', .150, .07, -.03], ['head', .112, .06, .010]];

  // ================================================================ putting it on
  const LOOKS = { fire:['f_head', 'f_twists'], water:['f_head', 'f_locs'], grass:['f_beard', 'f_afro'], wind:['f_beard', 'f_crop'] };
  B.wear = (root, J, look) => aside(() => {
    open(); const dyes = NAMES.map(n => new T.Color(look[n] === undefined ? USED[n] : look[n])), mat = B.paint(dyes, false), mat2 = B.paint(dyes, false, true), bones = {}, list = NAMESB.map(n => { const b = new T.Bone(); b.name = n; b.matrixAutoUpdate = false; bones[n] = b; return b; }), sk = new T.Skeleton(list, NAMESB.map(n => new T.Matrix4().makeTranslation(-HOME[n].x, -HOME[n].y, -HOME[n].z)));
    const G = outfit([...(look.parts || LOOKS[look.hair] || LOOKS.fire), 'f_mask', 'f_vest', 'f_cowl', 'f_belt', 'f_pants', 'f_leg', 'f_arm']), wear = (g, m) => { const x = new T.SkinnedMesh(g, m); x.bind(sk, I4); x.castShadow = x.receiveShadow = true; root.add(x); return x; }, near = wear(G.near, mat), far = wear(G.far, mat2), cloth = new Cloth(bones, dyes); root.add(cloth.mesh);
    // where the game's joints sit when standing
    const rest = {}; for (const [n, g] of [['body', J.body], ['torso', J.torso], ['head', J.head], ['armR', J.arms[0]], ['armL', J.arms[1]], ['legR', J.legs[0]], ['legL', J.legs[1]]]){ const p = rest[n] = new V(); for (let o = g; o && o !== root; o = o.parent) p.add(o.position); } const arm0 = J.arms.map(a => a.position.clone()), follow = (n, g, r) => { v1.copy(HOME[n]).sub(r); bones[n].matrixWorld.copy(g.matrixWorld).multiply(m4.makeTranslation(v1.x, v1.y, v1.z)); };
    mat.userData.mark.value = mat2.userData.mark.value = look.mark || { fire:1, water:2, grass:3, wind:4 }[look.hair] || 1; const me = { dyes, mat, cloth, near, far, bones, root, grip:[.38, .38], wrist:[0, 0], palm:[0, 0], dt:0, hold:[.38, .38], bend:[0, 0], turn:[0, 0], glow:(mat2.userData.glow.value = mat.userData.glow.value, mat.userData.glow), lift:[0, 0], sway:new V(), sv:new V(), was:new V(1e9, 0, 0), ground:undefined, last:0 }, ph = DICE() * 9;
    /** the arm's own swing tells the shoulder how far to rise and to reach */
    function shoulders(){ for (let i = 0; i < 2; i++){ const s = i ? 1 : -1, a = J.arms[i]; v1.set(0, -1, 0).applyQuaternion(a.quaternion); const up = ss((v1.y + .55) / 1.45), fw = cl(v1.z), out = cl(v1.x * s); me.lift[i] = up; const rise = up * .52 + out * .10 * (1 - up), reach = fw * (1 - up * .6) * .34 - cl(-v1.z) * .22; q1.setFromAxisAngle(EZ, rise * s); q2.setFromAxisAngle(EY, -reach * s); q1.multiply(q2); me['cq' + i] = (me['cq' + i] || new T.Quaternion()).copy(q1); const n = i ? 'L' : 'R'; v2.copy(HOME['sh' + n]).sub(HOME['cl' + n]); v3.copy(v2).applyQuaternion(q1).sub(v2); a.position.copy(arm0[i]).add(v3); } }
    function pose(dt){
      const t = performance.now() / 1000 + ph, br = sin(t * 1.55), BW = J.body.matrixWorld, TW = J.torso.matrixWorld, HW = J.head.matrixWorld; q1.setFromRotationMatrix(BW); q2.setFromRotationMatrix(TW); const s = me.size = v4.setFromMatrixColumn(BW, 0).length(); m4.extractRotation(BW); q1.setFromRotationMatrix(m4); m4.extractRotation(TW); q2.setFromRotationMatrix(m4); v4.setScalar(s);
      const place = (n, p, q) => bones[n].matrixWorld.compose(p, q, v4), via = (n, W, r) => v3.copy(HOME[n]).sub(r).applyMatrix4(W);
      q3.copy(q1).slerp(q2, .10); place('hips', via('hips', BW, rest.body), q3); q3.copy(q1).slerp(q2, .55); const a = via('spine', BW, rest.body).clone(), b = via('spine', TW, rest.torso); a.lerp(b, .55); place('spine', a, q3); follow('chest', J.torso, rest.torso); v1.set(1 + .010 * br, 1 + .004 * br, 1 + .022 * br); bones.chest.matrixWorld.multiply(m4.makeScale(v1.x, v1.y, v1.z));
      m4.extractRotation(HW); q3.setFromRotationMatrix(m4); q1.copy(q2).slerp(q3, .42); const nk = via('neck', TW, rest.torso).clone(); place('neck', nk, q1); v3.copy(HOME.head).sub(HOME.neck).multiplyScalar(s).applyQuaternion(q1).add(nk); place('head', v3, q3);
      for (let i = 0; i < 2; i++){ const n = i ? 'L' : 'R', sg = i ? 1 : -1, k = 1 - Math.exp(-dt * 16); q3.copy(q2).multiply(me['cq' + i]); place('cl' + n, via('cl' + n, TW, rest.torso), q3); bones['sh' + n].matrixWorld.copy(J.arms[i].matrixWorld); bones['el' + n].matrixWorld.copy(J.elbows[i].matrixWorld);
        me.hold[i] += (me.grip[i] - me.hold[i]) * k; me.bend[i] += (me.wrist[i] - me.bend[i]) * k; me.turn[i] += (me.palm[i] - me.turn[i]) * k; const H = bones['ha' + n].matrixWorld, up = HOME['el' + n], c = me.hold[i]; v1.copy(HOME['ha' + n]).sub(up); eul.set(me.bend[i], me.turn[i] * sg, 0, 'YXZ'); H.copy(J.elbows[i].matrixWorld).multiply(m4.makeRotationFromEuler(eul).setPosition(v1));
        const curl = (name, par, x, y, z) => { v1.copy(HOME[name + n]).sub(HOME[par + n]); eul.set(x, y, z, 'XYZ'); bones[name + n].matrixWorld.copy(bones[par + n].matrixWorld).multiply(m4.makeRotationFromEuler(eul).setPosition(v1)); }; curl('fa', 'ha', 0, 0, -sg * mix(-.22, 1.42, c)); curl('fb', 'fa', 0, 0, -sg * mix(-.18, 1.62, c)); curl('ta', 'ha', -.55 * c, 0, -sg * mix(-.25, .55, c)); curl('tb', 'ta', -.35 * c, 0, -sg * mix(-.05, .75, c)); }
      for (let i = 0; i < 2; i++){ const n = i ? 'L' : 'R'; bones['hip' + n].matrixWorld.copy(J.legs[i].matrixWorld); bones['kn' + n].matrixWorld.copy(J.knees[i].matrixWorld); const F = bones['ft' + n].matrixWorld.copy(J.feet[i].matrixWorld); v1.set(0, 0, 1).transformDirection(F); v2.copy(HOME['to' + n]).sub(HOME['ft' + n]); v3.copy(v2).applyMatrix4(F); const low = 1 - cl((v3.y - (me.ground === undefined ? root.matrixWorld.elements[13] : me.ground) - .05) / .16), lift = cl(-v1.y - .10, 0, .95) * low; bones['to' + n].matrixWorld.copy(F).multiply(m4.makeRotationX(-lift).setPosition(v2)); }
    }
    // a giant's cloth: worked out at his normal size, then drawn as big as he is
    let small_ = null; const grow = new T.Matrix4(), shrink = new T.Matrix4();
    function flow(dt, r){ const s = me.size, M = cloth.mesh.matrixWorld; if (abs(s - 1) < .002){ cloth.bones = bones; M.copy(I4); return cloth.tick(dt, r, me.ground); }
      v1.setFromMatrixPosition(r.matrixWorld); const oy = v1.y; grow.makeScale(s, s, s).setPosition(v1.x * (1 - s), v1.y * (1 - s), v1.z * (1 - s)); shrink.copy(grow).invert(); small_ = small_ || Object.fromEntries(NAMESB.map(n => [n, { matrixWorld:new T.Matrix4() }])); for (const n of NAMESB) small_[n].matrixWorld.multiplyMatrices(shrink, bones[n].matrixWorld); cloth.bones = small_; cloth.tick(dt, r, me.ground === undefined ? undefined : oy + (me.ground - oy) / s); M.copy(grow); }
    const up0 = T.Object3D.prototype.updateMatrixWorld; let stamp = 0;
    root.updateMatrixWorld = function(force){
      if (!this.visible){ up0.call(this, force); me.was.x = 1e9; me.cloth.fresh = true; return; } shoulders(); up0.call(this, force); const now = performance.now(); let dt = min(.1, me.dt); me.dt = 0; if (!me.driven) dt = stamp ? min(.05, (now - stamp) / 1000) : 0; stamp = now;
      pose(dt); at.setFromMatrixPosition(this.matrixWorld); eye.setFromMatrixPosition(camera.matrixWorld); const d = eye.distanceTo(at) * (camera.fov / 70), n = d < (small ? 5 : 13), show = d < 60; near.visible = n; far.visible = !n;
      // hair and cloth
      if (d < 26){ if (me.was.x > 1e8){ me.was.copy(at); me.sway.set(0, 0, 0); me.sv.set(0, 0, 0); } if (dt > 0){ v1.copy(at).sub(me.was).divideScalar(dt); if (v1.lengthSq() > 2500) v1.setScalar(0); me.was.copy(at); v1.multiplyScalar(-.0042); if (v1.length() > .075) v1.setLength(.075); v1.x += .0018 * sin(now * .0019 + ph); v1.sub(me.sway).multiplyScalar(170); me.sv.addScaledVector(v1, dt).multiplyScalar(Math.exp(-dt * 9)); me.sway.addScaledVector(me.sv, dt); if (me.sway.length() > .11) me.sway.setLength(.11); } m4.extractRotation(bones.head.matrixWorld).transpose(); mat.userData.sway.copy(me.sway).applyMatrix4(m4); mat2.userData.sway.copy(mat.userData.sway); }
      cloth.mesh.visible = show; if (show && (dt > 0 || cloth.fresh)) flow(dt, this); else if (!show) cloth.fresh = true;
    };
    return me;
  });
  const at = new V(); B.names = NAMES; B.used = USED; return B;
})();

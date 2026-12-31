// THE FIGHTERS ON SCREEN: the sculpted bodies of fighters-art.js on the skeleton of models/soldier.js, drawn like a moving anime cel.
//   Fighters.dress(h, 'chase', dyes)   puts a sculpted body on a human made by hero.js makeHuman()   -> h.outfit, h.wear(dyes), h.shut(0..1), h.fist
//   dyes = { top, accent, legs, skin, under, wrap, glove, shoe, sole, light, metal } in ordinary colours (0xrrggbb)
//   Fighters.tick(dt, camera)          once per picture: hair and cloth swing, eyes blink, far fighters get the light version
// One paint for everything: two flat tones with a hand-drawn edge, coloured shadows, a rim of light, ink lines round the form.
// The arena sets the mood through Fighters.mood({ key, shade, rim, ink }). 514 loads this file too: the same Chase inside and outside.
'use strict';
const Fighters = (() => {
  const T = THREE, F = {}, live = [], NAMES = ['white', 'top', 'accent', 'legs', 'skin', 'under', 'wrap', 'glove', 'shoe', 'sole', 'light', 'metal'];
  const BASE = { white:0xffffff, top:0x21418f, accent:0x1fc4d8, legs:0x2a2f3d, skin:0x9a5f3e, under:0x161c30, wrap:0xe9dfca, glove:0x262a36, shoe:0x2f3a55, sole:0xf0ede6, light:0x2ee6ff, metal:0xf2b63c };
  // ---- the mood of the place, shared by everybody
  const M = F.M = { uKey:{ value:new T.Color(1.08, 1.0, .90) }, uShade:{ value:new T.Color(.40, .42, .68) }, uShadeSkin:{ value:new T.Color(.60, .41, .42) }, uRim:{ value:new T.Color(.55, .85, 1.0) }, uInk:{ value:new T.Color(.020, .012, .030) }, uAmb:{ value:new T.Color(.10, .11, .16) }, uTime:{ value:0 }, uWind:{ value:.35 } };
  F.mood = o => { for (const [k, u] of [['key', 'uKey'], ['shade', 'uShade'], ['skin', 'uShadeSkin'], ['rim', 'uRim'], ['ink', 'uInk'], ['amb', 'uAmb']]) if (o[k]) M[u].value.setRGB(...o[k]); if (o.wind !== undefined) M.uWind.value = o.wind; };

  // ---- out of the small file, into the skeleton's own directions (centimetres, up = z, his left = -x)
  let bytes = null; const shapes = new Map();
  function open(){ if (bytes) return; const s = atob(FIGHTERS_ART.data), b = new Uint8Array(s.length); for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i); bytes = b.buffer; FIGHTERS_ART.data = ''; }
  // the legs are 12 % shorter than the skeleton's (hero.js shortLegs): everything below the hip is squeezed the same way, the foot keeps its size
  const HIP = 100.86, ANKLE = 13.22, SHORT = .88, squeeze = z => z >= HIP ? z : z >= ANKLE ? HIP - (HIP - z) * SHORT : z + (HIP - ANKLE) * (1 - SHORT);
  function shape(id, level, order){
    const key = id + level; if (shapes.has(key)) return shapes.get(key); open(); const c = FIGHTERS_ART[id][level], n = c.n, p = new Int16Array(bytes, c.p, n * 3), a = new Uint8Array(bytes, c.a, n * 16), k = c.s / 32767 * 100;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), tint = new Uint8Array(n * 4), what = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++){ const q = i * 16, b = (a[q + 0] << 24 >> 24) / 127, d = (a[q + 1] << 24 >> 24) / 127, e = (a[q + 2] << 24 >> 24) / 127; pos[i * 3] = -p[i * 3] * k; pos[i * 3 + 1] = p[i * 3 + 2] * k; pos[i * 3 + 2] = p[i * 3 + 1] * k;  { const e2 = i * 3 + 2, x = Math.abs(pos[i * 3]), z = pos[e2]; if (x < 40) pos[e2] = squeeze(z); } nor[i * 3] = -b; nor[i * 3 + 1] = e; nor[i * 3 + 2] = d;
      for (let j = 0; j < 4; j++) tint[i * 4 + j] = a[q + 4 + j]; what[i * 3] = a[q + 3]; what[i * 3 + 1] = a[q + 15]; what[i * 3 + 2] = a[q + 11] / 255 * c.f; si[i * 4] = order[a[q + 12]]; si[i * 4 + 1] = order[a[q + 13]]; const w = a[q + 14] / 255; sw[i * 4] = w; sw[i * 4 + 1] = 1 - w; }
    const g = new T.BufferGeometry(), B = T.BufferAttribute; g.setAttribute('position', new B(pos, 3)); g.setAttribute('normal', new B(nor, 3)); g.setAttribute('aTint', new B(tint, 4, true)); g.setAttribute('aWhat', new B(what, 3)); g.setAttribute('skinIndex', new B(si, 4)); g.setAttribute('skinWeight', new B(sw, 4)); g.setIndex(new B(new Uint16Array(bytes, c.i, c.t), 1)); g.userData.shared = true; shapes.set(key, g); return g;
  }

  // ---- the paint
  const HEAD = `
    #include <common>
    #include <skinning_pars_vertex>
    attribute vec4 aTint; attribute vec3 aWhat; uniform vec3 uDye[12], uSway; uniform float uTime, uWind, uPhase, uShut;
    vec3 swing(vec3 world, vec3 down, float s){                  // hair and cloth: hang down whatever the body does, trail behind, flutter
      vec3 fall = (vec3(0., -1., 0.) - down) * .16 * s * step(.0, 1.); float t = uTime + uPhase;
      vec3 air = vec3(sin(t * 2.1 + world.y * 9.), .35 * sin(t * 3.3 + world.x * 7.), cos(t * 1.7 + world.y * 8.)) * (.010 + .030 * uWind) + vec3(sin(t * 11. + world.y * 21.), 0., cos(t * 9.7 + world.y * 19.)) * .045 * min(1., length(uSway) * 5.);
      vec3 d = fall + (uSway + air) * s; d.y += dot(d.xz, d.xz) * 1.6; return d; }`;
  const VERT = HEAD + `
    #include <shadowmap_pars_vertex>
    varying vec3 vN, vView, vRest, vWorld; varying vec4 vC; varying float vLid, vSway; flat varying float vKind;
    void main(){
      vec3 rest = position; float s = aWhat.z; vKind = aWhat.x; vLid = s; vRest = position * .01; if (vKind == 8.) { rest.z -= uShut * s * 12.5; }
      #include <skinbase_vertex>
      #include <beginnormal_vertex>
      #include <skinnormal_vertex>
      vec3 transformed = rest;
      #include <skinning_vertex>
      #include <defaultnormal_vertex>
      vec4 worldPosition = modelMatrix * vec4(transformed, 1.);
      vSway = (vKind == 2. || vKind == 8.) ? 0. : s;
      if (vSway > .001) worldPosition.xyz += swing(worldPosition.xyz, normalize(mat3(modelMatrix) * (skinMatrix * vec4(0., 0., -1., 0.)).xyz), vSway);
      vec4 mv = viewMatrix * worldPosition; vN = normalize(transformedNormal); vView = -mv.xyz; vWorld = worldPosition.xyz; vC = vec4(pow(aTint.rgb, vec3(2.2)) * uDye[int(aWhat.y + .5)], aTint.a); gl_Position = projectionMatrix * mv;
      #include <shadowmap_vertex>
    }`;
  const FRAG = `
    #include <common>
    #include <packing>
    #include <bsdfs>
    #include <lights_pars_begin>
    #include <shadowmap_pars_fragment>
    uniform vec3 uKey, uShade, uShadeSkin, uRim, uAmb, uSkin, uFlash; uniform float uTime, uShut, uGlow, uHit; varying vec3 vN, vView, vRest, vWorld; varying vec4 vC; varying float vLid, vSway; flat varying float vKind;
    float h31(vec3 p){ p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float cloud(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
    void main(){
      vec3 N = normalize(vN), V = normalize(vView), C = vC.rgb; float K = vKind, skin = K == 1. ? 1. : 0.; if (K == 6.){ gl_FragColor = vec4(C * uGlow, 1.); return; }
      vec3 Lk = vec3(0., 1., 0.), Lc = vec3(1.); float sha = 1.;
      #if NUM_DIR_LIGHTS > 0
        Lk = directionalLights[0].direction; Lc = directionalLights[0].color;
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          sha = getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, directionalLightShadows[0].shadowBias, directionalLightShadows[0].shadowRadius, vDirectionalShadowCoord[0]);
        #endif
      #endif
      float hand = (cloud(vRest * 38.) - .5) * .10 + (cloud(vRest * 110.) - .5) * .05, nl = dot(N, Lk), occ = vC.a; if (skin > .5 && vRest.z > 1.50) nl += .26;       // a face is never lost in its own shadow
      // the lid comes down over the eye
      if (K == 2.){ float edge = mix(1.25, .27, uShut); if (vLid > edge){ C = uSkin; skin = 1.; K = 1.; occ = .9; nl = .4; if (vLid < edge + .06) C *= .10; } else { gl_FragColor = vec4(C * mix(.62, 1., occ) * (.55 + .45 * smoothstep(-.4, .3, nl)) * mix(vec3(.80, .82, .95), uKey, .8) + uFlash * uHit, 1.); 
        #include <tonemapping_fragment>
        #include <encodings_fragment>
        return; } }
      float w = max(fwidth(nl) * .9, .022) + skin * .03, tone = smoothstep(.10 - w, .10 + w, nl + hand + (occ - .72) * .42) * smoothstep(.25, .60, sha), high = smoothstep(.70 - w, .70 + w, nl + hand * .6) * tone, deep = smoothstep(.52, .20, occ + hand);
      vec3 dark = C * mix(uShade, uShadeSkin, skin), light = C * uKey * mix(vec3(1.), Lc, .25), col = mix(dark, light, tone); if (skin > .5) col += C * vec3(.34, .07, .03) * smoothstep(.0, .5, tone) * (1. - smoothstep(.5, 1., tone));      // a warm line where light turns to shadow on skin
      col += light * high * (skin > .5 ? .13 : .17); col *= mix(1., .58, deep); col += C * uAmb;
      #if NUM_HEMI_LIGHTS > 0
        col += C * getHemisphereLightIrradiance(hemisphereLights[0], GeometricContext(-vView, N, V)) * .10;
      #endif
      // lamps near him colour the side they shine on
      #if NUM_POINT_LIGHTS > 0
        for (int i = 0; i < NUM_POINT_LIGHTS; i++){ vec3 d = pointLights[i].position + vView; float l = length(d); float f = punctualLightIntensityToIrradianceFactor(l, pointLights[i].distance, pointLights[i].decay); float q = dot(N, d / max(l, .001)); col += C * pointLights[i].color * min(f, 1.6) * smoothstep(.05, .30, q + hand) * .16; }
      #endif
      float nv = clamp(dot(N, V), 0., 1.), up = N.y * .5 + .5; vec3 H = normalize(Lk + V); float nh = dot(N, H);
      if (K == 3.){ float ring = smoothstep(.50, .62, 1. - abs(N.y - .32) * 1.5 + hand * 2.) * smoothstep(.2, .7, nv); col += (C * 2.2 + vec3(.05, .035, .03)) * ring * (.25 + .75 * tone); }
      if (K == 4.){ col += (C * .6 + .06) * smoothstep(.90, .94, nh + hand * .2) * tone; }
      if (K == 9.){ vec2 q = vec2(vRest.x, vRest.z - 1.7335); float r = length(q), a = atan(q.y, q.x), e = fwidth(r) * 1.2 + .00008, ray = abs(fract(a / 6.28318 * 12. + .25) - .5) * r * .5236; float d = min(abs(r - .0056) - .0009, r - .0026); d = min(d, max(ray - .00075 * smoothstep(.0118, .0076, r) * 1.6, max(.0074 - r, r - .0116))); d = min(d, max(abs(abs(q.x) - .0285) - .0004, abs(q.y) - .0098)); if (N.z * 0. + abs(q.x) < .0312) C *= mix(.30, 1., smoothstep(-e, e, d)); K = 5.; }
      if (K == 7.){ float a = atan(vRest.x, vRest.y + .012); C *= .86 + .22 * sin(a * 150.) * smoothstep(.03, .12, length(vRest.xy)); K = 0.; }
      if (K == 3.) C *= mix(.38, 1., smoothstep(.05, .62, dot(N, V)));
      if (K == 5.){ vec3 R = reflect(-V, N); float g = R.y * .5 + .5 + hand; vec3 m = mix(C * .28, C * 1.05, smoothstep(.30, .36, g)); m = mix(m, C * .55, smoothstep(.50, .53, g)); m = mix(m, C * 1.5 + .12, smoothstep(.70, .74, g)); col = m * mix(vec3(.55, .55, .75), vec3(1.), tone * .7 + .3) + C * .9 * smoothstep(.93, .96, nh); }
      // the rim: a clean band of light on the side away from the key
      float rim = smoothstep(.60, .74, 1. - nv + hand * .5) * smoothstep(-.35, .35, -dot(N, normalize(vec3(Lk.x, 0., Lk.z) + 1e-4)) + up * .45) * smoothstep(.25, .55, occ); col += uRim * rim * (skin > .5 ? .30 : .42) * (.35 + C * 1.6);
      col = mix(col, uFlash, uHit * (.35 + .65 * (1. - nv)));
      gl_FragColor = vec4(col, 1.);
      #include <tonemapping_fragment>
      #include <encodings_fragment>
    }`;
  const INKV = HEAD + `
    uniform float uWide; varying vec3 vInk;
    void main(){
      vec3 rest = position; float s = aWhat.z, kind = aWhat.x;
      #include <skinbase_vertex>
      #include <beginnormal_vertex>
      #include <skinnormal_vertex>
      vec3 transformed = rest;
      #include <skinning_vertex>
      vec4 wp = modelMatrix * vec4(transformed, 1.); if (kind != 2. && kind != 8. && s > .001) wp.xyz += swing(wp.xyz, normalize(mat3(modelMatrix) * (skinMatrix * vec4(0., 0., -1., 0.)).xyz), s);
      vec4 mv = viewMatrix * wp; float wide = clamp(uWide * -mv.z / projectionMatrix[1][1], .0009, .0065) * mix(.55, 1.15, aTint.a); if (kind == 2. || kind == 8. || kind == 6.) wide = 0.; if (kind == 1.) wide *= .85;
      if (kind == 2. || kind == 8.) mv.z -= .012; else { mv.xyz += normalize((viewMatrix * modelMatrix * vec4(objectNormal, 0.)).xyz) * wide; mv.z -= .0015; } vInk = pow(aTint.rgb, vec3(2.2)) * uDye[int(aWhat.y + .5)]; gl_Position = projectionMatrix * mv;
    }`;
  const INKF = `uniform vec3 uInk; varying vec3 vInk; void main(){ gl_FragColor = vec4(uInk + vInk * vInk * .16 + vInk * .035, 1.);
      #include <tonemapping_fragment>
      #include <encodings_fragment>
    }`;

  // ---- dressing a human. The shadow always comes from the light version: nobody sees the difference, the graphics card does
  const SHADE = new T.MeshBasicMaterial({ skinning:true, colorWrite:false, depthWrite:false }); SHADE.userData.own = true;
  const lin = h => new T.Color(h).convertSRGBToLinear();
  F.dress = (h, id, dyes = {}) => {
    const body = h.meshes.body, sk = body.skeleton, nm = b => b.name.replace(/^mixamorig:?/, ''), at = n => { let b = h.bones[n]; while (b){ const i = sk.bones.indexOf(b); if (i >= 0) return i; b = b.parent; } return 0; }, order = FIGHTERS_ART.bones.map(at);
    h.meshes.visor.visible = body.visible = false; const inv = sk.boneInverses.map((m, i) => { const n = nm(sk.bones[i]); if (!/(Left|Right)(Leg|Foot|ToeBase)$/.test(n)) return m.clone(); const at0 = new T.Vector3().setFromMatrixPosition(m.clone().invert()), dz = squeeze(at0.z) - at0.z; return m.clone().multiply(new T.Matrix4().makeTranslation(0, 0, -dz)); }), bones = new T.Skeleton(sk.bones, inv), D = NAMES.map(() => new T.Color(1, 1, 1)), own = { uDye:{ value:D }, uSway:{ value:new T.Vector3() }, uPhase:{ value:Math.random() * 40 }, uShut:{ value:0 }, uSkin:{ value:D[4] }, uGlow:{ value:2.4 }, uHit:{ value:0 }, uFlash:{ value:new T.Color(1.6, 1.5, 1.3) } };
    const U = Object.assign(T.UniformsUtils.clone(T.UniformsLib.lights), own, M), paint = new T.ShaderMaterial({ vertexShader:VERT, fragmentShader:FRAG, uniforms:U, lights:true, skinning:true }), ink = new T.ShaderMaterial({ vertexShader:INKV, fragmentShader:INKF, uniforms:Object.assign({ uWide:{ value:.0021 } }, own, M), skinning:true, side:T.BackSide });
    paint.userData.own = ink.userData.own = true; const put = (id, level, m, cast) => { const x = new T.SkinnedMesh(shape(id, level, order), m); x.frustumCulled = false; x.castShadow = cast; x.receiveShadow = m === paint; x.position.copy(body.position); x.quaternion.copy(body.quaternion); x.scale.copy(body.scale); body.parent.add(x); x.bind(bones, body.bindMatrix); return x; };
    const near = [], far = []; for (const part of [].concat(id)){ near.push(put(part, 'near', paint, false), put(part, 'near', ink, false)); far.push(put(part, 'far', paint, false), put(part, 'far', ink, false)); put(part, 'far', SHADE, true).renderOrder = -9; } for (const x of [...near, ...far]) x.userData.part = 'body';
    h.outfit = [near[0]]; h.shell = far[0]; h.eyes = D[10]; h.dyes = D; h.look = own; h.wear = o => { for (const k in o) if (o[k] !== undefined && NAMES.indexOf(k) >= 0) D[NAMES.indexOf(k)].copy(lin(o[k])); }; h.wear(Object.assign({}, BASE, dyes)); h.shut = v => { me.shut = v; }; h.locs = h.locs || [];
    const me = { h, near, far, own, last:null, sway:new T.Vector3(), vel:new T.Vector3(), shut:null, blink:2 + Math.random() * 3, isNear:null }; live.push(me); return h;
  };

  // ---- hands: open, a fist, or round a grip. The clips leave fingers half open, so they are set after the clip has run
  const FX = new T.Vector3(), qa = new T.Quaternion(), fingers = new WeakMap(), AXIS = new T.Vector3(0, 1, 0);   // fingers curl round the rig's forward direction
  F.hands = (h, left, right) => {
    let f = fingers.get(h); if (!f){ const sk = h.meshes.body.skeleton, m = new T.Matrix4(), p = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), s = new T.Vector3(); f = { Left:[], Right:[] };
      for (const side of ['Left', 'Right']) for (const n of ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb']) for (const j of [1, 2, 3]){ const b = h.bones[side + 'Hand' + n + j]; if (!b) continue; const i = sk.bones.indexOf(b); if (i < 0) continue; m.copy(sk.boneInverses[i]).invert(); let a = b.parent, k = -1; while (a && (k = sk.bones.indexOf(a)) < 0) a = a.parent; p.copy(sk.boneInverses[k]); p.multiply(m); p.decompose(v, q, s); const rest = q.clone(); m.decompose(v, q, s); const ax = (n === 'Thumb' ? new T.Vector3(side === 'Left' ? .515 : -.515, .27, -.53) : AXIS).clone().normalize().applyQuaternion(q.invert()); f[side].push({ b, rest, ax, n, j, dir:side === 'Left' ? -1 : 1 }); }
      fingers.set(h, f); }
    for (const [side, k] of [['Left', left], ['Right', right]]) for (const { b, rest, ax, n, j, dir } of f[side]){ const a = n === 'Thumb' ? [0, .42, .85, .75][j] * k : [0, 1.45, 1.75, 1.15][j] * k + (n === 'Pinky' ? .06 : 0); b.quaternion.copy(rest).multiply(qa.setFromAxisAngle(ax, a * dir)); }
  };

  // ---- every picture
  const W = new T.Vector3(), V = new T.Vector3(), E = new T.Vector3();
  F.tick = (dt, camera) => {
    dt = Math.min(dt, .05); M.uTime.value += dt; E.setFromMatrixPosition(camera.matrixWorld);
    for (let i = live.length; i--;){ const m = live[i], g = m.h.g; let top = g; while (top.parent) top = top.parent; if (!top.isScene){ if (m.seen) live.splice(i, 1); continue; } m.seen = true;
      m.h.bones.Head.getWorldPosition(W); if (!m.last) m.last = W.clone(); V.subVectors(W, m.last).divideScalar(Math.max(dt, .004)); if (V.lengthSq() > 900) V.set(0, 0, 0); m.last.copy(W);
      // a soft spring that lags behind the head
      const k = 90, c = 11; FX.copy(V).multiplyScalar(-.052); FX.x = Math.max(-.34, Math.min(.34, FX.x)); FX.y = Math.max(-.12, Math.min(.30, FX.y)); FX.z = Math.max(-.34, Math.min(.34, FX.z)); m.vel.addScaledVector(FX.sub(m.sway), k * dt).multiplyScalar(Math.exp(-c * dt)); m.sway.addScaledVector(m.vel, dt); if (m.sway.length() > .4) m.sway.setLength(.4); m.own.uSway.value.copy(m.sway);
      m.blink -= dt; const b = m.blink < 0 ? Math.sin(Math.min(1, -m.blink / .16) * Math.PI) : 0; if (m.blink < -.16) m.blink = 1.6 + Math.random() * 3.6; const want = m.shut === null ? b : Math.max(m.shut, m.shut >= 1 ? 1 : b); m.own.uShut.value += (want - m.own.uShut.value) * Math.min(1, dt * 40);
      m.own.uHit.value *= Math.exp(-dt * 14); const fist = m.h.fist || [.86, .86]; m.f0 = m.f0 === undefined ? fist[0] : m.f0 + (fist[0] - m.f0) * Math.min(1, dt * 16); m.f1 = m.f1 === undefined ? fist[1] : m.f1 + (fist[1] - m.f1) * Math.min(1, dt * 16); F.hands(m.h, m.f0, m.f1);
      const n = E.distanceTo(W) < (m.isNear ? 7.6 : 7); if (n !== m.isNear){ m.isNear = n; m.near.forEach(x => x.visible = n); m.far.forEach(x => x.visible = !n); } }
  };
  F.live = live; F.BASE = BASE; return F;
})();

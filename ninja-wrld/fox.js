// THE NINE-TAILED FOX of the meditation room (folklore kitsune, our own design). The body is sculpted by tools/make-fox.mjs (fox-art.js); this file paints it like the fighters,
// grows its nine tails (one shape, bent and moved by the graphics card) and gives the room its own calm light.
'use strict';
const Fox = (() => {
  const T = THREE, U = { uTime:{ value:0 }, uFade:{ value:0 }, uInk:{ value:new T.Color(.055, .012, .010) }, uKey:{ value:new T.Color(1.10, .98, .84) }, uShade:{ value:new T.Color(.60, .40, .56) }, uRim:{ value:new T.Color(1.30, .52, .10) }, uSky:{ value:new T.Color(.26, .40, .56) }, uL:{ value:new T.Vector3(.40, .72, .56).normalize() } }, SIZE = 2.62;
  let body = null, tails = null;
  function bodyShape(){ if (body) return body; const raw = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); return u.buffer; }, n = FOX_ART.n, p = new Int16Array(raw(FOX_ART.p)), b = new Uint8Array(raw(FOX_ART.b)), I = new Uint16Array(raw(FOX_ART.i)), pos = new Float32Array(n*3), nor = new Float32Array(n*3), tint = new Uint8Array(n*4), flow = new Float32Array(n*4);
    for (let i = 0; i < n; i++){ for (let j = 0; j < 3; j++){ pos[i*3 + j] = p[i*3 + j]/32767*FOX_ART.s; nor[i*3 + j] = b[i*12 + j]/127.5 - 1; tint[i*4 + j] = b[i*12 + 4 + j]; flow[i*4 + j] = b[i*12 + 8 + j]/127.5 - 1; } tint[i*4 + 3] = b[i*12 + 7]; flow[i*4 + 3] = b[i*12 + 3]; } FOX_ART.p = FOX_ART.b = FOX_ART.i = '';
    body = new T.BufferGeometry(); body.setAttribute('position', new T.BufferAttribute(pos, 3)); body.setAttribute('normal', new T.BufferAttribute(nor, 3)); body.setAttribute('aTint', new T.BufferAttribute(tint, 4, true)); body.setAttribute('aFlow', new T.BufferAttribute(flow, 4)); body.setIndex(new T.BufferAttribute(I, 1)); body.userData.shared = true; return body; }
  // a tail = a smooth core and tufts lying along it. Every corner knows only: how far along, which way round, how far out, which tail
  function tailShape(){ if (tails) return tails; const a = [], q = [], c = [], I = []; let seed = 7; const R = () => (seed = (seed*16807) % 2147483647)/2147483647, put = (u, th, out, k, nr, nt, nu, lu, sh) => { a.push(u, th, out, k); q.push(nr, nt, nu); c.push(lu, sh, 0); return a.length/4 - 1; };
    for (let k = 0; k < 9; k++){ const S = 44, N = 14, base = a.length/4; for (let i = 0; i <= S; i++) for (let j = 0; j <= N; j++) put(i/S*.985, j/N*Math.PI*2, 0, k, 1, 0, .05, i/S, .55); for (let i = 0; i < S; i++) for (let j = 0; j < N; j++){ const A = base + i*(N + 1) + j, B = A + N + 1; I.push(A, A + 1, B, B, A + 1, B + 1); }
      for (let r = 0; r < 30; r++) for (let j = 0; j < 9; j++){ const u = .05 + r/30*.90 + (R() - .5)*.02, th = (j + (r % 2)*.5 + (R() - .5)*.35)/9*Math.PI*2, len = (.085 + .055*R())*(u > .85 ? .8 : 1), lift = .020 + .060*R()*Math.sin(Math.min(1, u*1.15)*Math.PI*.8 + .25), w = .30 + .10*R(), dep = .034, ring = [];
        for (const [f, wide, up] of [[0, .65, -.012], [.34, 1, .012 + lift*.30], [.70, .60, .010 + lift*.72]]) for (const [s, h] of [[-1, 0], [0, 1], [1, 0]]) ring.push(put(Math.min(.999, u + len*f), th + s*w*wide*.62, up + h*dep*wide*.62 - (h ? 0 : .012), k, h ? 1 : .45, s*.9, -.10 - .2*f, u + len*.35, .62 + .38*f)); const tip = put(Math.min(1, u + len), th, .012 + lift, k, .8, 0, .3, u + len*.35, 1);
        for (let f = 0; f < 2; f++) for (let s = 0; s < 2; s++){ const A = ring[f*3 + s], B = ring[f*3 + s + 1], C = ring[f*3 + s + 3], D = ring[f*3 + s + 4]; I.push(A, B, C, C, B, D); } I.push(ring[6], ring[7], tip, ring[7], ring[8], tip); } }
    tails = new T.BufferGeometry(); tails.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(a.length/4*3), 3)); tails.setAttribute('aT', new T.Float32BufferAttribute(a, 4)); tails.setAttribute('aQ', new T.Float32BufferAttribute(q, 3)); tails.setAttribute('aL', new T.Float32BufferAttribute(c, 3)); for (let i = 0; i < I.length; i += 3){ const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } tails.setIndex(I); tails.userData.shared = true; return tails; }
  const TAIL = `attribute vec4 aT; attribute vec3 aQ, aL; uniform float uTime;
    float thick(float u){ return mix(.045, .205, smoothstep(.0, .62, u)) * pow(max(0., 1. - pow(u, 5.)), .75); }
    vec3 turn(float u, float a, float k){ float w = sin(uTime * 1.15 - u * 3.6 + k * 1.9) * .24 * u + sin(uTime * .63 + k * 2.7) * .06, g = a * (.42 + u * .78) + w; float curl = smoothstep(.55, 1., u); g -= sign(a) * curl * .85 * smoothstep(.1, .8, abs(a)); return normalize(vec3(sin(g), cos(g * .82) * (1. - .18 * u), -.62 * (1. - smoothstep(.0, .45, u)) + .16 * sin(uTime * .9 + k + u * 4.) * u - .10)); }
    void tail(out vec3 P, out vec3 D, float u, float k){ float a = (k - 4.) / 4. * 1.50, len = 3.05 - abs(k - 4.) * .07; P = vec3((k - 4.) * .018, .30, -.40); D = vec3(0.); const int N = 22; for (int i = 0; i < N; i++){ float v = (float(i) + .5) / float(N) * u; D = turn(v, a, k); P += D * len * u / float(N); } D = turn(u, a, k); P.z -= .06 * abs(mod(k, 2.) - .5) * u; }`;
  const NOISE = `float h31(vec3 p){ p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float cloud(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
  const VERT = ink => `#ifdef TAIL
    ${TAIL}
    #else
    attribute vec4 aTint, aFlow; uniform float uTime;
    #endif
    varying vec3 vN, vV, vP, vF; varying vec4 vC; varying float vK;
    void main(){ vec3 p, n;
      #ifdef TAIL
        vec3 D; tail(p, D, aT.x, aT.w); vec3 B = normalize(cross(D, vec3(0., 0., 1.))), Q = cross(B, D), r = cos(aT.y) * B + sin(aT.y) * Q, o = -sin(aT.y) * B + cos(aT.y) * Q; float R = thick(aT.x); p += r * max(.0, R + aT.z * smoothstep(0., .10, R) * smoothstep(1.02, .93, aT.x)); n = normalize(r * aQ.x + o * aQ.y + D * aQ.z);
        float u = aL.x; vec3 c = mix(vec3(.38, .023, .003), vec3(.74, .085, .010), smoothstep(.02, .30, u)); c = mix(c, vec3(1., .25, .020), smoothstep(.40, .70, u)); c = mix(c, vec3(.96, .80, .56), smoothstep(.755, .775, u)); vC = vec4(c, aL.y); vK = 0.; vF = vec3(0., 0., 1.); vP = vec3(aT.y * 1.1, aT.w * 3., aT.x * 3.);
      #else
        p = position; n = normal; vC = vec4(pow(aTint.rgb, vec3(2.2)), aTint.a); vK = aFlow.w; vF = aFlow.xyz; vP = p; float br = sin(uTime * .785) * .010; p += n * br * smoothstep(.45, .85, p.y) * smoothstep(1.15, .95, p.y);
      #endif
      vec4 w = modelMatrix * vec4(p, 1.), m = viewMatrix * w; vN = normalize(mat3(modelMatrix) * n); vV = cameraPosition - w.xyz;
      ${ink ? 'if (vK == 2.) m.z -= .03; else m.xyz += normalize(mat3(viewMatrix) * vN) * clamp(.0030 * -m.z / projectionMatrix[1][1], .002, .022); m.z -= .004;' : ''}
      gl_Position = projectionMatrix * m; }`;
  const FRAG = ink => `uniform float uTime, uFade; uniform vec3 uInk, uKey, uShade, uRim, uSky, uL; varying vec3 vN, vV, vP, vF; varying vec4 vC; varying float vK; ${NOISE}
    void main(){ float born = cloud(vP * 9. + vec3(0., -uTime * .6, 0.)) * .55 + cloud(vP * 24.) * .25 + (1. - uFade) * .0, gone = uFade * 1.05 - born - .06; if (uFade < .995 && gone < 0.) discard; vec3 ember = uFade < .995 ? vec3(3.2, .85, .10) * smoothstep(.10, .0, gone) : vec3(0.);
      ${ink ? 'gl_FragColor = vec4(uInk + vC.rgb * vC.rgb * .10 + ember, 1.); }' : `
      vec3 N = normalize(vN), V = normalize(vV), C = vC.rgb; if (vK == 2.){ gl_FragColor = vec4(C * (C.r > .25 ? 1.9 + .5 * sin(uTime * 1.6) : 1.) + ember, 1.); return; }
      vec3 f = normalize(vF + 1e-4), q = vP - f * dot(vP, f) * .90; float s1 = cloud(q * 58.), s2 = cloud(q * 130.), hair = (s1 - .5) * .62 + (s2 - .5) * .38; if (vK != 0.) hair = 0.;
      float nl = dot(N, uL), occ = vC.a, w = max(fwidth(nl) * .9, .03), k = nl + hair * .55 + (occ - .75) * .55, tone = smoothstep(.14 - w, .14 + w, k), high = smoothstep(.66 - w, .66 + w, nl + hair * .8) * tone; C *= 1. + hair * .34;
      vec3 col = mix(C * uShade, C * uKey, tone); col += C * high * .24; col *= mix(1., .50, smoothstep(.56, .22, occ + hair * .25)); col += C * uSky * (.35 + .35 * N.y);
      float nv = clamp(dot(N, V), 0., 1.), rim = smoothstep(.58, .76, 1. - nv + hair * .30) * smoothstep(.2, .55, occ); col += uRim * rim * (.16 + C * .75) * (.75 + .25 * sin(uTime * 2. + vP.y * 5.)); if (vK == 3.) col += vec3(.35) * smoothstep(.90, .95, dot(N, normalize(uL + V)));
      gl_FragColor = vec4(col + ember, 1.); }`}`;
  const paints = {}, paint = (tail, ink) => paints[tail + '' + ink] || (paints[tail + '' + ink] = new T.ShaderMaterial({ vertexShader:VERT(ink), fragmentShader:FRAG(ink), uniforms:U, defines:tail ? { TAIL:1 } : {}, side:ink ? T.BackSide : tail ? T.DoubleSide : T.FrontSide, extensions:{ derivatives:true } }));
  buildFox = function(){ const g = new T.Group(); g.position.set(0, 0, -5.6); g.userData.base = SIZE; g.userData.eyes = []; g.userData.fxAnimate = now => { U.uTime.value = now; U.uFade.value = fade.value/.9; }; const fade = { value:0 };
    for (const tail of [0, 1]) for (const ink of [0, 1]){ const m = new T.Mesh(tail ? tailShape() : bodyShape(), paint(tail, ink)); m.frustumCulled = false; m.raycast = () => {}; m.castShadow = !tail && !ink; g.add(m); }
    return { g, mats:[], edge:{ uniforms:{ alpha:fade } } }; };
  // the room's own light: soft, no glare; the fights get theirs back when he leaves
  const CALM = { exposure:.80, bloom:.26, knee:1.55, sat:1.12, vig:.22, shafts:0, contrast:1.03 }; let kept = null; const mood = {};
  const calm = on => { if (on && !kept){ kept = Object.assign({}, Stage.look); for (const k in Fighters.M) mood[k] = Fighters.M[k].value.clone ? Fighters.M[k].value.clone() : Fighters.M[k].value; Object.assign(Stage.look, CALM); Fighters.mood({ key:[1.06, .98, .90], shade:[.46, .50, .74], rim:[1.0, .55, .22], amb:[.10, .12, .16], wind:.15 }); } else if (!on && kept){ Object.assign(Stage.look, kept); kept = null; for (const k in mood) if (k !== 'uTime') if (mood[k].copy) Fighters.M[k].value.copy(mood[k]); else Fighters.M[k].value = mood[k]; } };
  // the sky of the arenas stands behind the opening in the wall, above the sea of clouds
  let old = null;
  const sky = on => { const M = Stage.M; if (on && !old){ old = {}; for (const k in M) if (M[k].value && M[k].value.clone && k !== 'uMirrorM') old[k] = M[k].value.clone(); else if (typeof M[k].value === 'number' && k !== 'uTime') old[k] = M[k].value; Stage.mood(Arena.MOODS.island); world.traverse(o => { if (o.geometry && o.geometry.type === 'SphereGeometry' && o.geometry.parameters.radius === 180) o.visible = false; }); } else if (!on && old){ for (const k in old) if (old[k].copy) M[k].value.copy(old[k]); else M[k].value = old[k]; old = null; } };
  const tick = Arena.tick; Arena.tick = dt => { tick(dt); if (state === 'zen' && old) Stage.sky.visible = true; };
  const enter = enterZen; enterZen = function(...a){ const r = enter.apply(this, a); calm(true); sky(true); return r; }; const back = restoreFromZen; restoreFromZen = function(...a){ calm(false); sky(false); return back.apply(this, a); };
  return { U, CALM };
})();

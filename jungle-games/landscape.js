// THE LAND of both modes (the designer 2026-12-30: "the ground should have a little dirt but it should be mostly green, much more green than
// brown, and improve the quality of the river visually"). Loaded right after rainforest.js. Trees, sky and vines are not touched here.
//   ground  - moss and grass everywhere, dirt in about one place in eight, rock where it is steep, wet sand and pebbles at the water
//   grass   - real blades around the camera, made on the graphics card: they bow in the wind and step aside for the player
//   water   - you see the river bed through it, the jungle mirrored on it, it runs along the river, foams at the banks, rings round a swimmer
// Nothing here uses the random numbers of the games or changes a height, so the rules never notice.
'use strict';
const Landscape = (() => {
  const T = THREE, { time, small, tileMap, picture, RELIEF, SIZE } = Rainforest, TAU = Math.PI * 2;
  const rng = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const L = { walker:{ value:new T.Vector4(0, -999, 0, 1) }, eye:{ value:new T.Vector3() }, DIRT:.13 };

  // ---------------------------------------------------------------- soft noise in a picture: the ground and the grass read the same one
  const N = 256, field = (cells, seed) => { const r = rng(seed), v = Float32Array.from({ length:cells * cells }, r), s = t => t * t * (3 - 2 * t);
    return (x, y) => { x *= cells / N; y *= cells / N; const i = x | 0, j = y | 0, u = s(x - i), w = s(y - j), a = i % cells, b = (i + 1) % cells, c = (j % cells) * cells, d = ((j + 1) % cells) * cells; return (v[c + a] * (1 - u) + v[c + b] * u) * (1 - w) + (v[d + a] * (1 - u) + v[d + b] * u) * w; }; };
  const maskData = new Uint8Array(N * N * 4);
  { const o = [[5, 11, 23], [6, 13, 29], [16, 37, 71], [4, 9, 31]].map((c, k) => { const f = c.map((n, i) => field(n, 911 + k * 97 + i * 13)), out = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) out[j * N + i] = f[0](i, j) * .58 + f[1](i, j) * .28 + f[2](i, j) * .14; return out; });
    o.forEach((a, k) => { const order = [...a.keys()].sort((x, y) => a[x] - a[y]); order.forEach((at, rank) => { maskData[at * 4 + k] = rank / (N * N) * 255; }); }); }   // every value equally common
  const maskMap = new T.DataTexture(maskData, N, N, T.RGBAFormat); maskMap.wrapS = maskMap.wrapT = T.RepeatWrapping; maskMap.magFilter = T.LinearFilter; maskMap.minFilter = T.LinearMipmapLinearFilter; maskMap.generateMipmaps = true; maskMap.needsUpdate = true;
  const at = (k, u, v) => { u = (u % 1 + 1) % 1 * N | 0; v = (v % 1 + 1) % 1 * N | 0; return maskData[(v * N + u) * 4 + k] / 255; };
  const bare = (x, z) => at(0, x / 131, z / 131) * .5 + at(1, z / 41 + .4, x / 41 + .4) * .36 + at(2, x / 11, z / 11) * .14;
  let edge; { const r = rng(77), a = Float32Array.from({ length:20000 }, () => bare(r() * 1000, r() * 1000)).sort(); edge = a[Math.floor(a.length * (1 - L.DIRT))]; }   // so that DIRT is really the share of brown

  // small waves that repeat, as slopes (rg) and height (b)
  const waveMap = (() => { const M = 256, r = rng(5), w = []; for (let k = 0; k < 46; k++){ const f = 2 + Math.pow(r(), 1.7) * 26, a = r() * TAU; w.push([Math.round(f * Math.cos(a)), Math.round(f * Math.sin(a)), r() * TAU, 1 / Math.pow(f, 1.12)]); }
    const h = new Float32Array(M * M); let top = 0; for (let j = 0; j < M; j++) for (let i = 0; i < M; i++){ let s = 0; for (const q of w) s += Math.sin((q[0] * i + q[1] * j) / M * TAU + q[2]) * q[3]; s = 1 - Math.abs(s) * .9; h[j * M + i] = s; top = Math.max(top, Math.abs(s)); }
    const d = new Uint8Array(M * M * 4), H = (i, j) => h[(j + M) % M * M + (i + M) % M] / top; for (let j = 0; j < M; j++) for (let i = 0; i < M; i++){ const k = (j * M + i) * 4; d[k] = 128 + 127 * Math.max(-1, Math.min(1, (H(i + 1, j) - H(i - 1, j)) * 3.4)); d[k + 1] = 128 + 127 * Math.max(-1, Math.min(1, (H(i, j + 1) - H(i, j - 1)) * 3.4)); d[k + 2] = 255 * (H(i, j) * .5 + .5); d[k + 3] = 255; }
    const t = new T.DataTexture(d, M, M, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = small ? 1 : 4; t.needsUpdate = true; return t; })();

  // ---------------------------------------------------------------- what the shaders know about this place. A mode fills it in with place()
  const PLACE = { glsl:'float groundY(vec2 p){ return 0.; } float wear(vec2 p){ return 0.; } float rockiness(vec2 p){ return 0.; }', uniforms:{}, water:-1e3 };
  L.place = o => { Object.assign(PLACE, o); L.here = PLACE.uniforms; }; L.noise = at;
  const uniforms = { maskMap:{ value:maskMap }, waveMap:{ value:waveMap }, clock:time, walker:L.walker, eye:L.eye };
  const LAND = () => `
    uniform sampler2D maskMap; uniform float clock; uniform vec4 walker;
    ${PLACE.glsl}
    float bare(vec2 p){ return texture2D(maskMap, p / 131.).r * .5 + texture2D(maskMap, p.yx / 41. + .4).g * .36 + texture2D(maskMap, p / 11.).b * .14; }
    float dirtAt(vec2 p){ return smoothstep(${(edge - .035).toFixed(4)}, ${(edge + .03).toFixed(4)}, bare(p) + wear(p)); }
    vec3 greenAt(vec2 p){                                                  // the green of this spot: deep, fresh or sunny
      float a = texture2D(maskMap, p / 173. + .2).a, b = texture2D(maskMap, p / 23.).g;
      return mix(mix(vec3(.050, .150, .022), vec3(.105, .245, .030), smoothstep(.15, .7, a)), vec3(.215, .320, .045), smoothstep(.62, 1., a * .7 + b * .3) * .8) * (.86 + .28 * b);
    }`;
  const give = (sh, more) => { Object.assign(sh.uniforms, uniforms, PLACE.uniforms, more); };

  // ---------------------------------------------------------------- the ground
  function ground(){
    const m = new T.MeshStandardMaterial({ color:0xffffff, roughness:.95 }), maps = {}; for (const k of ['moss', 'earth', 'stone']){ maps[k + 'Map'] = { value:picture(k) }; maps[k + 'Cut'] = { value:picture(k, true) }; }
    m.onBeforeCompile = sh => {
      give(sh, maps); const wet = PLACE.water.toFixed(3);
      sh.vertexShader = 'varying vec3 vLand; varying vec3 vUpN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLand = (modelMatrix * vec4(position, 1.)).xyz; vUpN = normal;');
      sh.fragmentShader = `varying vec3 vLand; varying vec3 vUpN; uniform sampler2D mossMap, earthMap, stoneMap, mossCut, earthCut, stoneCut, waveMap;
        ${LAND()}
        ${RELIEF}
        vec2 slope; float shoreK;
        float bumpH, gloss;
        vec3 lin(vec3 c){ return c * c * (c * .3 + .7); }
        vec2 hash2(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract(vec2((p.x + p.y) * p.x, (p.x + p.y) * p.y) * vec2(91.7, 47.3)); }
        vec4 pebbles(vec2 p){                                                  // round stones: rgb and height
          vec2 i = floor(p), f = p - i, best = vec2(0.); float d = 9.; for (int a = -1; a < 2; a++) for (int b = -1; b < 2; b++){ vec2 g = vec2(a, b), h = hash2(i + g), r = g + .15 + h * .7 - f; float e = dot(r, r) * (1.1 + h.x * 1.5); if (e < d){ d = e; best = h; } }
          float up = sqrt(max(0., 1. - d * 3.4)); vec3 c = mix(vec3(.17, .16, .14), vec3(.42, .38, .31), best.y); c = mix(c, vec3(.33, .21, .14), step(.8, best.x)); c = mix(c, vec3(.13, .17, .15), step(best.x, .2)); return vec4(c * (.35 + .75 * up), up); }
        vec3 bumped(vec3 n, vec3 at, float h, float k){ vec3 sx = dFdx(at), sy = dFdy(at), a = cross(sy, n), b = cross(n, sx); float det = dot(sx, a); return normalize(abs(det) * n - sign(det) * (dFdx(h) * a + dFdy(h) * b) * k); }
        ` + sh.fragmentShader.replace('#include <map_fragment>', `
          vec2 p = vLand.xz; float away = length(vViewPosition), wide = smoothstep(9., 60., away);
          vec2 pm = p / ${SIZE.moss.toFixed(2)}, pe = p.yx / ${SIZE.earth.toFixed(2)}, ps = vec2(p.x + p.y, vLand.y * 1.3 + p.y * .4) / ${SIZE.stone.toFixed(2)};
          vec4 mossR = texture2D(mossCut, pm), earthR = texture2D(earthCut, pe), stoneR = texture2D(stoneCut, ps);
          vec3 moss = lin(texture2D(mossMap, pm).rgb), moss2 = lin(texture2D(mossMap, p.yx / 11.3 + .31).rgb);
          vec3 rock = lin(texture2D(stoneMap, ps).rgb) * 1.65; float steep = 1. - vUpN.y, dirt = dirtAt(p), wall = smoothstep(.20, .42, steep); vec3 dX = dFdx(vLand), dY = dFdy(vLand);
          if (wall > .01){                                                       // a cliff is painted from the side, in a small and a big size, so that nothing is stretched
            vec2 w = pow(abs(vUpN.xz), vec2(4.)); w /= w.x + w.y;
            #define SIDE(s, k) (textureGrad(s, vLand.zy / k, dX.zy / k, dY.zy / k) * w.x + textureGrad(s, vLand.xy / k, dX.xy / k, dY.xy / k) * w.y)
            moss = mix(moss, mix(lin(SIDE(mossMap, 2.1).rgb), lin(SIDE(mossMap, 17.).rgb), .25 + .6 * wide), wall); moss2 = mix(moss2, lin(SIDE(mossMap, 31.).rgb), wall); rock = mix(rock, mix(lin(SIDE(stoneMap, 3.4).rgb), lin(SIDE(stoneMap, 23.).rgb), .25 + .55 * wide) * 1.65, wall); mossR = mix(mossR, SIDE(mossCut, 2.1), wall); stoneR = mix(stoneR, SIDE(stoneCut, 3.4), wall); dirt *= 1. - wall; }
          float leafy = mix(dot(moss, vec3(.3, .6, .1)), dot(moss2, vec3(.3, .6, .1)), .3 + .55 * wide) / .092;
          vec3 green = greenAt(p) * mix(.30, 1.12, clamp(leafy * .62, 0., 1.45)) * 1.08; green = mix(green, moss * 1.95, .40 * (1. - wide)); green *= mix(1., mix(.55, 1.14, smoothstep(.12, .72, mossR.b)), 1. - wide);
          vec3 soil = mix(lin(texture2D(earthMap, pe).rgb), lin(texture2D(earthMap, p / 13. + .17).rgb), .10 + .6 * wide) * vec3(1.75, 1.55, 1.30); soil *= mix(1., mix(.60, 1.10, smoothstep(.10, .70, earthR.b)), 1. - wide);
          dirt = smoothstep(.40, .60, dirt + (earthR.b - mossR.b) * .42 * step(.02, dirt) * step(dirt, .98) );           // whatever stands higher covers the other: moss creeps in between the fallen leaves
          vec3 land = mix(green, soil, dirt * .92);
          float stony = clamp(smoothstep(.17, .34, steep + (min(.45, dot(rock, vec3(.33))) - .16) * .6) * smoothstep(.05, .15, steep) * .85 + rockiness(p), 0., 1.); land = mix(land, mix(rock * .8, green, .45 * (1. - dirt)), stony);
          gloss = 0.; bumpH = 0.; shoreK = 0.; slope = mix(mix(slopeOf(mossR), slopeOf(earthR).yx, dirt) , slopeOf(stoneR), stony) * (1. - .8 * wall);
          float over = vLand.y - (${wet});                                      // the water line: a strip of wet sand and pebbles, then the bed
          if (over < 1.6){
            float rough = texture2D(maskMap, p / 7.).b, line = over + (rough - .5) * .55, shore = 1. - smoothstep(.18, .62, line), patchy = texture2D(maskMap, p / 9. + .5).g; vec4 big = pebbles(p * 4.2), fine = pebbles(p * 11. + 7.);
            vec3 sand = mix(vec3(.20, .155, .095), vec3(.30, .245, .16), patchy) * (.75 + .9 * dot(soil, vec3(.33)) / .16 * .3); float few = smoothstep(.25, .8, patchy + rough * .3 - .1);
            sand = mix(sand, fine.rgb, step(.02, fine.a) * few * (1. - wide)); sand = mix(sand, big.rgb, step(.02, big.a) * smoothstep(.45, .85, patchy) * (1. - .7 * wide));
            land = mix(land, sand, shore); shoreK = shore; bumpH = mix(bumpH, (big.a * smoothstep(.45, .85, patchy) + fine.a * few * .35) * .35, shore);
            float damp = 1. - smoothstep(.05, .75, line); land *= mix(1., .55, damp); gloss = damp * .55;
            if (over < 0.){ vec2 q = p / 5.2; float w1 = texture2D(waveMap, q + vec2(clock * .035, clock * .012)).b, w2 = texture2D(waveMap, q.yx * 1.13 - vec2(clock * .029, .0)).b; land *= .9 + 3.2 * pow(min(w1, w2) * 1.12, 6.) * smoothstep(0., -.5, over); land = mix(land, land * vec3(.55, .85, .72), smoothstep(-.3, -2., over)); }
          }
          diffuseColor.rgb = land;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness - gloss;')
        .replace('#include <normal_fragment_maps>', `if (shoreK > .01) normal = bumped(normal, -vViewPosition, bumpH, .16 * (1. - smoothstep(20., 60., away))); if (away < 60.) normal = carved(normal, -vViewPosition, vLand.xz, slope * .95 * (1. - shoreK) * (1. - smoothstep(16., 60., away)));`)
        .replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb += diffuseColor.rgb * .10;\n#include <tonemapping_fragment>');   // light the leaves above pass on
    };
    return m;
  }

  // ---------------------------------------------------------------- rock you can put anywhere: the stone is laid on in world space, so nothing is stretched and no two pieces look the same
  const ROCK = `varying vec3 vLand; varying vec3 vUpN; uniform sampler2D stoneMap, mossMap, stoneCut, waveMap;
        vec2 slo(vec4 r){ vec2 s = r.xy * 2. - 1.; return s / max(.25, sqrt(max(0., 1. - dot(s, s)))); }
        vec3 triCut(vec3 p, vec3 w){ vec2 a = slo(texture2D(stoneCut, p.zy)), b = slo(texture2D(stoneCut, p.xz)), c = slo(texture2D(stoneCut, p.xy)); return vec3(0., a.y, a.x) * w.x + vec3(b.x, 0., b.y) * w.y + vec3(c, 0.) * w.z; }
        vec3 lin(vec3 c){ return c * c * (c * .3 + .7); }
        vec3 tri(sampler2D s, vec3 p, vec3 w){ return texture2D(s, p.zy).rgb * w.x + texture2D(s, p.xz).rgb * w.y + texture2D(s, p.xy).rgb * w.z; }
        vec3 bumped(vec3 n, vec3 at, float h, float k){ vec3 sx = dFdx(at), sy = dFdy(at), a = cross(sy, n), b = cross(n, sx); float det = dot(sx, a); return normalize(abs(det) * n - sign(det) * (dFdx(h) * a + dFdy(h) * b) * k); }
        float bumpH;`, rockMaps = { stoneMap:{ value:picture('stone') }, mossMap:{ value:picture('moss') }, stoneCut:{ value:picture('stone', true) } };
  const onWorld = sh => { sh.vertexShader = 'varying vec3 vLand; varying vec3 vUpN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n \n#ifdef USE_INSTANCING\n vLand = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz; mat3 L3 = mat3(modelMatrix) * mat3(instanceMatrix); vUpN = normalize(L3 * (normal / vec3(dot(L3[0], L3[0]), dot(L3[1], L3[1]), dot(L3[2], L3[2]))));\n#else\n vLand = (modelMatrix * vec4(position, 1.)).xyz; mat3 L3 = mat3(modelMatrix); vUpN = normalize(L3 * (normal / vec3(dot(L3[0], L3[0]), dot(L3[1], L3[1]), dot(L3[2], L3[2]))));\n#endif\n'); };
  // light, dark = the two colours it goes between; moss = how much green lies on the flat parts
  // cut = blocks: every block has its own shade and dark joints round it (the shape brings aCut and aTone, see battle-royale/scenery.js)
  /** the same stone a little out of focus: what the light plays on, so that it never crawls when you stand close */
  const SOFT = 'vec3 soft(sampler2D m, vec3 p, vec3 w){ return texture2D(m, p.zy, 1.2).rgb * w.x + texture2D(m, p.xz, 1.2).rgb * w.y + texture2D(m, p.xy, 1.2).rgb * w.z; }\n';
  // rides = the stone moves up or down and its grain goes with it (a pillar that rises out of the ground)
  L.crag = (light, dark, moss = .5, grain = 3.6, cut = false, rides = false) => {
    const m = new T.MeshStandardMaterial({ color:0xffffff, roughness:.93 }), c = h => { const k = new T.Color(h).convertSRGBToLinear(); return `vec3(${k.r.toFixed(4)}, ${k.g.toFixed(4)}, ${k.b.toFixed(4)})`; };
    m.onBeforeCompile = sh => { give(sh, rockMaps); onWorld(sh); if (rides) sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>').replace(/(vLand = \(modelMatrix \* vec4\(position, 1\.\)\)\.xyz;)/, '$1 vLand.y -= modelMatrix[3].y;'); if (cut){ sh.vertexShader = 'attribute vec4 aCut; attribute float aTone; varying vec4 vCut; varying float vTone;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCut = aCut; vTone = aTone;'); sh.fragmentShader = 'varying vec4 vCut; varying float vTone;\n' + sh.fragmentShader; }
      sh.fragmentShader = ROCK + SOFT + LAND() + '\n' + sh.fragmentShader.replace('#include <map_fragment>', `
          vec3 wn = normalize(vUpN), w = pow(abs(wn), vec3(5.)); w /= w.x + w.y + w.z; float away = length(vViewPosition);
          vec3 s = lin(tri(stoneMap, vLand / ${grain.toFixed(2)}, w)); float g = dot(s, vec3(.33)) / .115, big = texture2D(maskMap, vLand.xz / 19. + vLand.y / 23.).g;
          vec3 land = mix(${c(dark)}, ${c(light)}, clamp(g * .42 + big * .42 - .08, 0., 1.)) * (.45 + .6 * min(g, 1.6)); land = mix(land, land * s / (dot(s, vec3(.33)) + .002), .35);
          float mossy = smoothstep(.35, .8, wn.y + (big - .5) * .7 + (g - 1.) * -.12) * ${moss.toFixed(2)}; vec3 green = greenAt(vLand.xz) * (.4 + .9 * dot(lin(texture2D(mossMap, vLand.xz / 2.3).rgb), vec3(.3, .6, .1)) / .092); land = mix(land, green, mossy);
          ${cut ? 'float rim = min(vCut.z - abs(vCut.x), vCut.w - abs(vCut.y)), joint = smoothstep(.0, .10, rim + (g - 1.) * .02); land = mix(land, vec3(dot(land, vec3(.33))) * vec3(1.06, 1., .86), .35 * (1. - mossy)); land *= vTone * mix(.30, 1., joint) * (.86 + .22 * smoothstep(.10, .20, rim)); g = mix(1., g, .45);' : ''}
          bumpH = mix(dot(lin(soft(stoneMap, vLand / ${grain.toFixed(2)}, w)), vec3(.33)) / .115, g, smoothstep(5., 14., away)) * .13${cut ? ' - (1. - joint) * .10' : ''}; diffuseColor.rgb = land;`)
        .replace('#include <normal_fragment_maps>', `${cut ? 'normal = bumped(normal, -vViewPosition, bumpH, .5 * (1. - smoothstep(25., 80., away)));' : ''} if (away < 60.) normal = normalize(normal + (viewMatrix * vec4(triCut(vLand / ${grain.toFixed(2)}, w), 0.)).xyz * ${cut ? '.55' : '.95'} * (1. - smoothstep(18., 60., away)));`)
        .replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb += diffuseColor.rgb * .08;\n#include <tonemapping_fragment>'); };
    m.customProgramCacheKey = () => 'crag' + [light, dark, moss, grain, cut]; return m;
  };
  // ---------------------------------------------------------------- the volcano: a brown mountain, green at the foot. Only the top is lava (the designer 2026-12-30)
  L.volcano = (x, z, hot) => {
    const m = new T.MeshStandardMaterial({ color:0xffffff, roughness:.96 });
    m.onBeforeCompile = sh => { give(sh, rockMaps); onWorld(sh); const f = n => n.toFixed(2);
      sh.vertexShader = 'attribute float gully; varying float vGully;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGully = gully;');
      sh.fragmentShader = 'varying float vGully;\n' + ROCK + LAND() + `
        vec3 fire2(vec2 p, float open){                                          // dark plates drifting on something very hot
          vec2 d = vec2(clock * .05, -clock * .035); float a = texture2D(waveMap, p / 17. + d * .3).b, b = texture2D(waveMap, p.yx / 7.3 - d * .5 + a * .12).b, c = texture2D(maskMap, p / 43. + d * .12).g;
          float heat = smoothstep(.62, 1.02, a * .50 + b * .46 + (c - .5) * .34 + open * .16); return mix(vec3(.026, .013, .011), vec3(.78, .085, .008), smoothstep(0., .55, heat)) + vec3(.75, .42, .06) * pow(heat, 3.) + vec3(.050, .006, .0) * (.7 + .3 * sin(clock * 1.7 + c * 9.)); }
        float lavaAt(vec2 p){ float r = distance(p, vec2(${f(x)}, ${f(z)})); return 1. - smoothstep(${f(hot - 5)}, ${f(hot + 4)}, r + (texture2D(maskMap, p / 47.).g - .5) * 15.); }
        ` + sh.fragmentShader.replace('#include <map_fragment>', `
          vec3 wn = normalize(vUpN), w = pow(abs(wn), vec3(4.)); w /= w.x + w.y + w.z; float away = length(vViewPosition), wide = smoothstep(18., 120., away), r = distance(vLand.xz, vec2(${f(x)}, ${f(z)}));
          vec3 s = lin(mix(tri(stoneMap, vLand / 5.7, w), tri(stoneMap, vLand.yzx / 31., w.yzx), .25 + .6 * wide)); float g = dot(s, vec3(.33)) / .115, big = texture2D(maskMap, vLand.xz / 71.).r, mid = texture2D(maskMap, vLand.xz / 17. + vLand.y / 29.).g;
          float bands = .5 + .5 * sin(vLand.y * .85 + mid * 3.5 + big * 5.); vec3 land = mix(vec3(.080, .043, .024), vec3(.255, .148, .080), clamp(.25 + .35 * big + .32 * mid + .20 * bands - .12, 0., 1.));
          land = mix(land, vec3(.30, .20, .125), smoothstep(.72, .95, wn.y) * .45 * mid); land *= .40 + .66 * min(g, 1.7); land *= 1. - .50 * vGully;                              // worn ground on the flat parts, shade in the gullies
          vec3 green = greenAt(vLand.xz) * (.4 + .9 * dot(lin(texture2D(mossMap, vLand.xz / 3.1).rgb), vec3(.3, .6, .1)) / .092); land = mix(green, land, rockiness(vLand.xz));
          float burnt = 1. - smoothstep(0., 34., r - ${f(hot)} + (mid - .5) * 26.); land = mix(land, vec3(.030, .023, .021) * (.5 + .6 * g), burnt * .9); float lava = lavaAt(vLand.xz);
          bumpH = g * .35 + bands * .1; diffuseColor.rgb = land;`)
        .replace('#include <normal_fragment_maps>', 'normal = bumped(normal, -vViewPosition, bumpH, .55 * (1. - smoothstep(50., 200., away)));')
        .replace('#include <tonemapping_fragment>', `gl_FragColor.rgb += diffuseColor.rgb * .08 + vec3(1., .20, .03) * .30 * exp(-max(0., r - ${f(hot)}) * .10) * (.4 + .6 * vGully);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, fire2(wn.y > .62 ? vLand.xz : abs(wn.x) > abs(wn.z) ? vec2(vLand.z, vLand.y * .8 - clock * .5) : vec2(vLand.x, vLand.y * .8 - clock * .5), 1. - smoothstep(20., 40., r)), lava);\n#include <tonemapping_fragment>`); };
    return m;
  };

  // ---------------------------------------------------------------- grass. One order each for the thick grass near you, the longer grass behind it and the flowers
  // Every tuft belongs to a square as big as the lawn; the graphics card always puts it in the square next to the camera, so nothing is ever moved by hand.
  function lawn(o){
    const r = rng(o.seed), pos = [], extra = [], idx = [], edge = [];                  // pos.y = how far up the blade, extra = lean direction, lean, side
    if (o.flower){
      const vert = (x, y, z, part, s) => { pos.push(x, y, z); extra.push(0, part, s); return pos.length / 3 - 1; };
      for (const w of [0, 1.57]){ const a = Math.cos(w) * .012, b = Math.sin(w) * .012, i = vert(-a, 0, -b, 0, 0); vert(a, 0, b, 0, 0); vert(a, 1, b, 0, 1); vert(-a, 1, -b, 0, 1); idx.push(i, i + 1, i + 2, i, i + 2, i + 3); }
      const n = 7; for (let k = 0; k < n; k++){ const a = k / n * TAU, c = Math.cos(a), s = Math.sin(a), i = vert(0, 1, 0, 1, .15); vert(c * .036 - s * .025, 1.02, s * .036 + c * .025, 1, .6); vert(c * .036 + s * .025, 1.02, s * .036 - c * .025, 1, .6); vert(c * .082, .99, s * .082, 1, 1); idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
      for (let k = 0; k < 6; k++){ const a = k / 6 * TAU, b = (k + 1) / 6 * TAU, i = vert(0, 1.06, 0, 2, 1); vert(Math.cos(a) * .022, 1.03, Math.sin(a) * .022, 2, .7); vert(Math.cos(b) * .022, 1.03, Math.sin(b) * .022, 2, .7); idx.push(i, i + 2, i + 1); }
    } else for (let k = 0; k < o.blades; k++){
      const a = k / o.blades * TAU + r() * .9, reach = Math.sqrt(r()) * o.spread, x = Math.cos(a) * reach, z = Math.sin(a) * reach, face = r() * TAU, w = o.wide * (.7 + r() * .6), tall = .55 + r() * .6, lean = .25 + r() * .75, i = pos.length / 3;
      for (let s = 0; s <= o.parts; s++){ const u = s / o.parts, half = w * (s === o.parts ? 0 : 1 - Math.pow(u, 1.8) * .55); for (const side of s === o.parts ? [0] : [-1, 1]){ pos.push(x + Math.cos(face) * half * side, u * tall, z + Math.sin(face) * half * side); extra.push(face + Math.PI / 2, lean, u); edge.push(side); } }
      for (let s = 0; s < o.parts; s++){ const b = i + s * 2; if (s === o.parts - 1) idx.push(b, b + 1, b + 2); else idx.push(b, b + 1, b + 3, b, b + 3, b + 2); }
    }
    const g = new T.InstancedBufferGeometry(), spots = new Float32Array(o.n * 4), side = Math.ceil(Math.sqrt(o.n)), cell = o.size / side; g.instanceCount = o.n;
    for (let k = 0; k < o.n; k++) spots.set([((k % side) + r()) * cell, ((k / side | 0) + r()) * cell, r(), r()], k * 4);
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(pos.map((v, i) => i % 3 === 1 ? 1 : 0), 3)); if (!o.flower) g.setAttribute('edge', new T.Float32BufferAttribute(edge, 1)); g.setAttribute('extra', new T.Float32BufferAttribute(extra, 3)); g.setAttribute('spot', new T.InstancedBufferAttribute(spots, 4)); g.setIndex(idx);
    const m = new T.MeshLambertMaterial({ color:0xffffff, side:T.DoubleSide }), size = o.size.toFixed(1);
    m.onBeforeCompile = sh => {
      give(sh, {});
      sh.vertexShader = `attribute float edge; attribute vec3 extra; attribute vec4 spot; uniform vec3 eye; varying vec3 vTint; varying vec3 vBlade;
        ${LAND()}
        ` + sh.vertexShader.replace('#include <begin_vertex>', `
        vec2 home = spot.xy + floor((eye.xz - spot.xy) / ${size} + .5) * ${size}; float gone = distance(home, eye.xz);
        float stand = (1. - smoothstep(${(o.size * .36).toFixed(1)}, ${(o.size * .485).toFixed(1)}, gone)) * ${o.from ? `smoothstep(${o.from[0].toFixed(1)}, ${o.from[1].toFixed(1)}, gone)` : '1.'};
        vec3 transformed = vec3(home.x, -500., home.y); vTint = vec3(0.); vBlade = vec3(0.);
        if (stand > .01){
          float dirt = dirtAt(home), y = groundY(home), wild = texture2D(maskMap, home / 37.).r; vec3 green = greenAt(home);
          stand *= (1. - smoothstep(.18, .7, dirt)) * (1. - rockiness(home)) * smoothstep(${(PLACE.water + .35).toFixed(2)}, ${(PLACE.water + 1.0).toFixed(2)}, y + spot.z * .3);
          float gust = sin(dot(home, vec2(.11, .07)) - clock * 1.7) * .5 + sin(dot(home, vec2(-.05, .16)) - clock * 1.1 + 2.) * .5, flutter = sin(clock * (3.5 + spot.z * 2.) + spot.w * 40.);
          float turn = spot.w * 6.2832, c = cos(turn), s = sin(turn), u = ${o.flower ? 'min(position.y, 1.)' : 'extra.z'};
          float tall = ${o.tall.toFixed(3)} * (.62 + .5 * spot.z + .45 * wild) * stand; vec2 q = mat2(c, s, -s, c) * position.xz * (.55 + .45 * stand)${o.flower ? ' * step(.03, stand) * (.75 + spot.z * .6)' : ''};
          vec2 bow = ${o.flower ? 'vec2(0.)' : 'vec2(cos(extra.x + turn), sin(extra.x + turn)) * extra.y * u * u * .55'} + vec2(.8, .5) * (gust * .22 + .14 + flutter * .05) * u * u;
          vec2 off = home - walker.xy; float close = (1. - smoothstep(.25, walker.w, length(off))) * step(abs(walker.z - y), 1.2); bow += normalize(off + .001) * close * u * 1.1;
          transformed = vec3(home.x + q.x + bow.x * tall, y - .03 + position.y * tall * (1. - .5 * close) - dot(bow, bow) * tall * .18, home.y + q.y + bow.y * tall);
          ${o.flower ? `float kind = fract(spot.z * 7.13 + texture2D(maskMap, home / 61.).b * 3.); vec3 petal = kind < .3 ? vec3(.92, .88, .80) : kind < .52 ? vec3(.95, .62, .06) : kind < .72 ? vec3(.55, .22, .85) : kind < .88 ? vec3(.92, .22, .38) : vec3(.20, .42, .95);
          vTint = extra.y < .5 ? green * (.5 + extra.z) : extra.y < 1.5 ? petal * (.35 + .55 * extra.z) : vec3(.85, .55, .05) * extra.z; if (texture2D(maskMap, home / 53. + .3).a < .60) transformed.y = -500.;`
          : `float one = fract(extra.y * 37.7 + spot.w * 5.3), two = fract(extra.x * 11.3 + spot.z * 3.1); vec2 way = vec2(cos(extra.x + turn), sin(extra.x + turn));
          vec3 tip = mix(green, vec3(.24, .345, .050), .10 + .42 * one) * (1.10 + .55 * two); tip = mix(tip, vec3(.42, .36, .15), step(.93, two) * .75);
          vTint = mix(green * vec3(.20, .24, .22), tip, u * u * .35 + u * .65) * (.90 + .20 * spot.w) * (1. + .20 * dot(way, vec2(.8, .6))); vBlade = vec3(edge, u, one);`}
        }`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);').replace('#include <project_vertex>', `#include <project_vertex>
        #if NUM_DIR_LIGHTS > 0
          vBlade.z = pow(clamp(dot(normalize(mvPosition.xyz), directionalLights[0].direction), 0., 1.), 4.);
        #endif`);
      sh.fragmentShader = 'varying vec3 vTint; varying vec3 vBlade;\n' + sh.fragmentShader.split('( gl_FrontFacing ) ? vLightFront : vLightBack').join('vLightFront').split('( gl_FrontFacing ) ? vIndirectFront : vIndirectBack').join('vIndirectFront')
        .replace('#include <color_fragment>', o.flower ? 'diffuseColor.rgb = vTint;' : 'float half1 = vBlade.x, rib = exp(-half1 * half1 * 60.); diffuseColor.rgb = vTint * (1. + .16 * half1 - .30 * rib * (1. - vBlade.y) + .10 * sin(half1 * 17.) * (1. - abs(half1)));')
        .replace('#include <tonemapping_fragment>', `gl_FragColor.rgb += diffuseColor.rgb * .12;
          #if NUM_DIR_LIGHTS > 0
            gl_FragColor.rgb += diffuseColor.rgb * vec3(1.2, 1.1, .3) * vLightFront * vBlade.z * .55 * vBlade.y;
          #endif
          #include <tonemapping_fragment>`);
    };
    m.customProgramCacheKey = () => 'lawn' + o.seed;
    const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.onBeforeRender = (a, b, cam) => { L.eye.value.setFromMatrixPosition(cam.matrixWorld); }; return mesh;
  }
  L.grass = scene => {
    const all = small ? [lawn({ seed:3, n:5200, size:34, blades:5, parts:2, spread:.2, wide:.022, tall:.46 })]
      : [lawn({ seed:3, n:19000, size:44, blades:7, parts:3, spread:.21, wide:.0165, tall:.46 }), lawn({ seed:4, n:15000, size:120, blades:5, parts:2, spread:.34, wide:.036, tall:.58, from:[13, 22] }), lawn({ seed:5, n:2600, size:70, flower:true, tall:.46 })];
    for (const m of all) scene.add(m); L.lawns = all; return all;
  };

  // ---------------------------------------------------------------- the water
  L.water = (w, y, sunDir) => {
    const screen = new T.DataTexture(null, 4, 4, T.RGBFormat); screen.minFilter = screen.magFilter = T.LinearFilter; screen.generateMipmaps = false;
    const mine = { screen:{ value:screen }, frame:{ value:new T.Vector2(1, 1) }, sunDir:{ value:sunDir }, clip:{ value:new T.Matrix4() }, wade:{ value:new T.Vector4(0, 0, 0, 0) } }, zero = new T.Vector2(), box = new T.Vector2();
    const m = new T.MeshStandardMaterial({ color:0xffffff, roughness:1, transparent:true }); L.wade = mine.wade;
    m.onBeforeCompile = sh => {
      give(sh, mine);
      sh.vertexShader = 'varying vec3 vLand;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLand = (modelMatrix * vec4(position, 1.)).xyz;');
      sh.fragmentShader = `varying vec3 vLand; uniform sampler2D waveMap, screen; uniform vec2 frame; uniform vec3 sunDir; uniform mat4 clip; uniform vec4 wade;
        ${LAND()}
        vec3 seen(vec2 uv){ vec3 c = texture2D(screen, uv).rgb; return c * c; }
        ` + sh.fragmentShader.replace('#include <fog_fragment>', `
          float lit = dot(gl_FragColor.rgb, vec3(.33)); lit *= lit;                                     // how much light falls here, shadows included
          vec3 view = normalize(cameraPosition - vLand); float away = distance(cameraPosition, vLand), deep = max(0., vLand.y - groundY(vLand.xz)), calm = 1. / (1. + away * .022);
          vec2 r = along(vLand.xz), t = vec2(clock, 0.);
          vec3 a = texture2D(waveMap, r * vec2(.085, .13) - t * .085).rgb, b = texture2D(waveMap, r.yx * vec2(.21, .16) - t.yx * .13 + .37).rgb, c = texture2D(waveMap, r * vec2(.027, .05) - t * .030).rgb;
          vec3 e = texture2D(waveMap, r * vec2(.43, .52) - t * vec2(.21, 0.)).rgb; vec2 slope = (a.xy - .5) * .34 + (b.yx - .5) * .30 + (c.xy - .5) * .30 + (e.xy - .5) * .26 * smoothstep(40., 8., away);
          vec2 from = vLand.xz - wade.xy; float ring = length(from); if (wade.w > .01 && ring < 7.) slope += from / max(ring, .1) * sin(ring * 5.5 - clock * 9.) * exp(-ring * .55) * .55 * wade.w;
          slope *= mix(.35, 1., smoothstep(0., .8, deep)); vec3 n = normalize(vec3(-slope.x * calm, 1., -slope.y * calm));
          vec2 uv = gl_FragCoord.xy / frame, push = n.xz * vec2(1., -1.) * .11 * smoothstep(0., 1.1, deep) / (1. + away * .05);
          float path = deep * (1. + .9 / max(.25, view.y)) * .62; vec3 left = exp(-path * vec3(.95, .34, .42));     // red goes first, green last
          vec3 water = seen(clamp(uv + push, .001, .999)) * left + vec3(.010, .125, .098) * (.35 + 1.3 * lit) * (1. - left.g);
          vec3 back = reflect(-view, n); back.y = abs(back.y); float f = .025 + .975 * pow(1. - clamp(dot(n, view), 0., 1.), 5.);
          vec4 q = clip * vec4(vLand + back * mix(16., 46., smoothstep(4., 60., away)), 1.); vec2 m = q.xy / q.w * .5 + .5; m += n.xz * .03;   // the jungle on the other bank, mirrored
          vec3 sky = mix(vec3(.10, .26, .16), vec3(.52, .76, .80), smoothstep(.15, .75, back.y + a.b * .12)); float in1 = smoothstep(0., .08, m.x) * smoothstep(1., .92, m.x) * smoothstep(1., .90, m.y) * step(0., q.w) * step(.0, m.y);
          vec3 mirror = mix(sky, seen(clamp(m, .001, .999)) * 1.05, in1 * .88); water = mix(water, mirror, clamp(f * 1.15, 0., .92));
          float glint = max(0., dot(back, sunDir)); water += vec3(1., .86, .62) * (pow(glint, 420.) * 5. + pow(glint, 60.) * .28) * smoothstep(.10, .5, lit);
          float froth = texture2D(maskMap, r / vec2(9., 3.4) - t * .11).b, fine = texture2D(maskMap, r / 2.3 - t * .19).b, lap = .16 + .10 * sin(clock * 1.3 + r.x * .5 + froth * 5.);   // foam: a thin lapping line at the bank, streaks in the fast middle
          float lace = smoothstep(.42, .85, fine * .55 + froth * .55), foam = (1. - smoothstep(lap * .2, lap + .16, deep)) * lace * .8 * smoothstep(90., 25., away) + smoothstep(.86, 1., froth * .62 + c.b * .42) * smoothstep(.5, 1.6, deep) * .45 * fine;
          water = mix(water, vec3(.70, .82, .78) * (.28 + .85 * lit), clamp(foam, 0., .8));
          gl_FragColor = vec4(sqrt(max(water, 0.)), smoothstep(0., .07, deep));
          #include <fog_fragment>`);
    };
    const mesh = new T.Mesh(new T.PlaneGeometry(w, w), m); mesh.rotation.x = -Math.PI / 2; mesh.position.y = y; mesh.receiveShadow = true; mesh.renderOrder = -3;
    mesh.onBeforeRender = (r, s, cam) => {                                  // everything solid is drawn: take that picture, it is what lies under and what is mirrored
      if (r.getRenderTarget()) return; r.getDrawingBufferSize(box);
      if (screen.image.width !== box.x || screen.image.height !== box.y){ screen.dispose(); screen.image = { data:null, width:box.x, height:box.y }; screen.needsUpdate = true; mine.frame.value.copy(box); }
      r.copyFramebufferToTexture(zero, screen); mine.clip.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    };
    return mesh;
  };
  Rainforest.ground = ground; const tick = Rainforest.tick; Rainforest.tick = dt => { tick(dt); if (L.follow) L.follow(); };
  return L;
})();

// JUNGLE GAMES - SINGLE PLAYER: you vs THE MASTERMIND on top of the volcano (the designer 2026-12-30: "the fighting mechanics should be copied
// from Sonic Frontiers" and "we should have all four elements that we can use"). The way it plays comes from there, everything you see and hear is ours.
//   click (or hold)       a string of six hits; the first one flies at him from anywhere on the rock
//   SPACE, SPACE          homing attack: you bounce off him and can go again.  C in the air = stomp
//   hold E / right click  parry. No timing needed, but the ring of fire and the lava columns cannot be parried
//   SHIFT                 sidestep, nothing can touch you while it lasts
//   hold C and run        a trail of light: close it around him and he is lifted, his guard is gone and you get a heart back
//   1 2 3 4               air: a storm of blades.  fire: a zigzag rush.  earth: a leap and a slam.  water: orbs that hold him in a bubble
//   Hitting him refills the energy. 25 hits without being hit = FLOW: faster and stronger until he touches you.
// He warns before everything: gold = parry it, red = jump or get out. Fill the gold bar under his health and he staggers.
// Loaded after volcano.js, which decides when a fight starts and what happens after it.
'use strict';
(function(){
const V = VOLCANO, C = window.CLASH = { on:false, hits:0, flow:0, act:null, inv:0, buf:0, next:0, guard:false, ring:[], shots:[], stats:{} };
const HEALTH = [170, 210, 250, 290, 360], PLAN = [['slash', 'wave', 'guard'], ['rocks', 'slash', 'guard', 'wave'], ['slash', 'pillars', 'wave', 'guard', 'rocks'], ['rocks', 'pillars', 'slash', 'guard', 'wave', 'slash'], ['slash', 'wave', 'rocks', 'pillars', 'guard']];
const COST = { air:20, fire:25, earth:30, water:20 }, FLOW = 25, JUNGLE_COST = Object.assign({}, SAGE.cost);
const f3 = () => V.foe, floor = () => V.arena().y, live = () => C.on && V.on && V.phase === 'fight' && mode === 'play', lerpK = (a, b, k) => a + (b - a) * k, rand = (a, b) => a + Math.random() * (b - a), smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const v1 = new V3(), v2 = new V3(), v3 = new V3();

// ---------------------------------------------------------------- how a body stands: body x y z, left arm x z elbow, right arm x z elbow, left leg x z knee, right leg x z knee, height
const POSE = {
  ready:[.16, .35, 0, -.9, .25, -1.6, -.7, -.25, -1.7, -.35, .12, .5, .25, -.12, .45, -.06], right:[.28, -.60, 0, -.6, .3, -1.9, -1.6, -.05, -.05, -.6, .1, .6, .5, -.1, .35, -.05], left:[.28, .60, 0, -1.6, .05, -.05, -.6, -.3, -1.9, .5, .1, .35, -.6, -.1, .6, -.05],
  kick:[-.35, .9, .1, -.5, .8, -1.2, .4, -.9, -.6, .1, .1, .25, -1.55, -.35, .08, .03], upper:[-.30, -.2, 0, .4, .4, -.7, -2.7, -.1, -.3, -1.5, .05, 1.7, .35, -.05, .2, .12], wheel:[-.1, 0, 0, -.3, 1.2, -.3, -.3, -1.2, -.3, .15, .1, .3, -1.45, -.5, 0, .1],
  raise:[-.35, 0, 0, -3.0, .2, -.3, -3.0, -.2, -.3, -.7, .1, 1.3, .3, -.1, .9, .1], smash:[.85, 0, 0, -.9, -.15, -.1, -.9, .15, -.1, -.5, .1, .9, .6, -.1, .6, -.1], block:[.10, 0, 0, -1.5, -.55, -1.5, -1.5, .55, -1.5, -.2, .2, .45, .2, -.2, .45, -.08],
  slip:[.45, 0, .5, -.5, .9, -1, -.5, -.9, -1, -1, .2, 1.6, -.6, -.2, 1.5, -.15], dive:[1.45, 0, 0, -2.9, .1, 0, -2.9, -.1, 0, .1, .05, .1, .25, -.05, .2, .1], stomp:[0, 0, 0, .9, .9, -.3, .9, -.9, -.3, .05, .05, 0, -1.4, -.05, 2.0, .05],
  spin:[0, 0, 0, -.1, 1.5, 0, -.1, -1.5, 0, .1, .1, .2, -.6, -.1, 1.2, .15], cast:[-.1, 0, 0, -1.55, .25, -.2, -1.55, -.25, -.2, -.3, .1, .4, .3, -.1, .35, 0], ouch:[-.55, 0, .2, .3, .9, -.6, .3, -.9, -.6, -.7, .15, .8, -.2, -.15, 1.0, 0],
  calm:[.05, .2, 0, -.25, .35, -.4, -.25, -.35, -.4, -.15, .08, .3, .15, -.08, .35, 0], cock:[.2, .95, 0, -.9, .3, -1.4, .9, -.7, -.9, -.5, .1, .7, .4, -.1, .5, -.12], slash:[.45, -.95, 0, .3, .6, -.6, -1.5, .25, -.1, -.8, .1, .9, .6, -.1, .3, -.12],
  // the four elements fight in four styles, the same as in the multiplayer (../battle-royale/styles.js): Muay Thai knee, wrestling lift and slam, jiu-jitsu pull and sweep, taekwondo wheel kick
  knee:[-.30, .3, 0, -.75, .32, -1.15, -.75, -.32, -1.15, .28, 0, .04, -1.95, -.10, 2.05, .12], pull:[.12, .5, 0, -1.15, .1, -1.1, -1.5, -.3, -.1, -.45, .12, .55, .25, -.15, .4, -.05], sweep:[.10, -.6, .10, -.7, .9, -.55, -.55, .75, -.8, -.5, .05, .95, -.62, .45, .05, -.10],
  lift:[-.1, .3, 0, -2.8, .3, -.2, -.3, -.4, -1.2, -.2, .1, .4, .2, -.1, .4, 0], tired:[.95, 0, .1, .1, .25, -.25, .1, -.25, -.25, -.7, .15, 1.1, -.3, -.15, .9, -.2], limp:[-.35, 0, 0, .2, 1.1, -.3, .2, -1.1, -.3, -.25, .25, .5, -.1, -.25, .6, 0]
};
const poser = () => ({ q:POSE.calm.slice(), w:0, to(name, k){ const g = POSE[name]; for (let i = 0; i < 16; i++) this.q[i] += (g[i] - this.q[i]) * k; } });
// The player rig is indexed right-to-left and its origin is at the soles.
const rig = YOU.model, playerPose = {
  body:rig.body, head:rig.head, shL:rig.arms[1], shR:rig.arms[0],
  elL:rig.elbows[1], elR:rig.elbows[0], hipL:rig.legs[1], hipR:rig.legs[0],
  knL:rig.knees[1], knR:rig.knees[0]
};
function wear(p, q, w, spin){                                           // p = the joints, w = how much of the pose counts
  const s = (j, x, y, z) => { const r = j.rotation; r.set(lerpK(r.x, x, w), y == null ? r.y : lerpK(r.y, y, w), z == null ? r.z : lerpK(r.z, z, w)); };
  s(p.body, q[0], q[1] + (spin || 0), q[2]); s(p.shL, q[3], 0, q[4]); s(p.elL, q[5]); s(p.shR, q[6], 0, q[7]); s(p.elR, q[8]); s(p.hipL, q[9], 0, q[10]); s(p.knL, q[11]); s(p.hipR, q[12], 0, q[13]); s(p.knR, q[14]); p.body.position.y = lerpK(p.body.position.y, (p === playerPose ? 0 : .76) + q[15], w); if (p.head) p.head.rotation.x = lerpK(p.head.rotation.x, -q[0] * .5, w);
}

// ---------------------------------------------------------------- what it looks like
const LIGHT = { depthWrite:false, transparent:true, blending:THREE.AdditiveBlending, side:THREE.DoubleSide, fog:false }, root = new THREE.Group(); root.visible = false; scene.add(root);
// glowing sparks: every one has its own colour, size, weight
const DOTS = 700, dots = (() => { const g = new THREE.BufferGeometry(), p = new Float32Array(DOTS * 3).fill(-1e4), c = new Float32Array(DOTS * 4); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('tint', new THREE.BufferAttribute(c, 4));
  const m = new THREE.ShaderMaterial(Object.assign({}, LIGHT, { vertexShader:'attribute vec4 tint; varying vec3 vC; void main(){ vC = tint.rgb; vec4 e = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * e; gl_PointSize = min(160., tint.a * projectionMatrix[1][1] * 420. / -e.z); }', fragmentShader:'varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = max(0., 1. - d); gl_FragColor = vec4(vC * (a * a + pow(a, 7.) * 1.6), 1.); }' })), pts = new THREE.Points(g, m); pts.frustumCulled = false; root.add(pts);
  const L = Array.from({ length:DOTS }, () => ({ t:1, life:1 })); let at = 0; const k = new THREE.Color();
  return { add(x, y, z, vx, vy, vz, color, size, life, fall){ const o = L[at]; at = (at + 1) % DOTS; k.setHex(color); Object.assign(o, { x, y, z, vx, vy, vz, r:k.r, g:k.g, b:k.b, size, life, fall:fall || 0, t:0 }); },
    burst(pos, n, color, speed, size, fall){ for (let i = 0; i < n; i++){ const a = Math.random() * TAU, u = rand(-1, 1), s = Math.sqrt(1 - u * u), v = speed * rand(.35, 1); this.add(pos.x, pos.y, pos.z, Math.cos(a) * s * v, u * v + speed * .2, Math.sin(a) * s * v, color, size * rand(.5, 1.2), rand(.25, .6), fall || 0); } },
    step(dt){ for (let i = 0; i < DOTS; i++){ const o = L[i]; if (o.t >= o.life){ if (p[i * 3 + 1] > -9e3){ p[i * 3 + 1] = -1e4; c[i * 4 + 3] = 0; } continue; } o.t += dt; const u = Math.min(1, o.t / o.life), d = Math.max(0, 1 - 2.6 * dt); o.vx *= d; o.vz *= d; o.vy = o.vy * d - o.fall * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; p[i * 3] = o.x; p[i * 3 + 1] = o.y; p[i * 3 + 2] = o.z; const b = 1 - u; c[i * 4] = o.r * b; c[i * 4 + 1] = o.g * b; c[i * 4 + 2] = o.b * b; c[i * 4 + 3] = o.size * (.5 + .5 * b); } g.attributes.position.needsUpdate = g.attributes.tint.needsUpdate = true; } }; })();
const pool = (n, make) => { const a = Array.from({ length:n }, () => { const m = make(); m.visible = false; m.userData.t = 9; m.userData.life = 1; root.add(m); return m; }); let i = 0; return { all:a, next(){ const m = a[i]; i = (i + 1) % n; m.visible = true; m.userData.t = 0; return m; } }; };
const picture = (size, draw) => { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); return t; };
// the flash of a hit: a star with uneven points
const starMap = picture(256, (g, s) => { g.translate(s / 2, s / 2); const r = g.createRadialGradient(0, 0, 0, 0, 0, s * .32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.75)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(-s / 2, -s / 2, s, s); for (let i = 0; i < 14; i++){ const a = i / 14 * TAU + (i % 3) * .1, l = s * (i % 2 ? .28 : .49), w = s * (i % 2 ? .012 : .02); g.save(); g.rotate(a); const q = g.createLinearGradient(0, 0, l, 0); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(0, -w); g.lineTo(l, 0); g.lineTo(0, w); g.fill(); g.restore(); } });
const stars = pool(8, () => new THREE.Sprite(new THREE.SpriteMaterial({ map:starMap, transparent:true, blending:THREE.AdditiveBlending, depthWrite:false, depthTest:false, fog:false })));
function star(pos, size, color, life){ const s = stars.next(); s.position.copy(pos); s.material.color.setHex(color); s.material.rotation = Math.random() * TAU; s.userData.size = size; s.userData.life = life || .22; }
// a crescent of light: the sweep of a hand or foot, and the blades of the air
const moon = (() => { const n = 26, pos = [], uv = [], idx = []; for (let i = 0; i <= n; i++){ const u = i / n, a = (u - .5) * 2.7, w = Math.sin(u * Math.PI) * .34 + .004; for (const s of [0, 1]){ const r = 1 - s * w; pos.push(Math.sin(a) * r, 0, Math.cos(a) * r); uv.push(u, s); } if (i < n){ const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g; })();
const glow = (color, frag) => new THREE.ShaderMaterial(Object.assign({}, LIGHT, { uniforms:{ c:{ value:new THREE.Color(color) }, a:{ value:1 }, t:{ value:0 } }, vertexShader:'varying vec2 vU; varying vec3 vP; void main(){ vU = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader:'uniform vec3 c; uniform float a, t; varying vec2 vU; varying vec3 vP; void main(){ ' + frag + ' }' }));
const moonMat = c => glow(c, 'float e = 1. - vU.y; float k = pow(e, 2.2) * smoothstep(0., .25, vU.x) * smoothstep(1., .8, vU.x); gl_FragColor = vec4((c * k + vec3(1.) * pow(e, 9.) * .9) * a, 1.);');
const sweeps = pool(12, () => new THREE.Mesh(moon, moonMat(0xffffff)));
function sweep(pos, yaw, tilt, size, color, life){ const m = sweeps.next(); m.position.copy(pos); m.rotation.set(0, yaw, tilt, 'YXZ'); m.material.uniforms.c.value.setHex(color); Object.assign(m.userData, { size, life:life || .2, yaw }); return m; }
// a wall of fire that runs outwards, a column of lava, the mark that warns of it
const NOISE = 'float n = sin(vP.x * 9. + t * 7.) * sin(vP.z * 11. - t * 5.) * .5 + .5;', fireMat = () => glow(0xff5a12, NOISE + ' float h = vU.y; float k = pow(1. - h, 1.4) * (.55 + .6 * n) * smoothstep(1., .55, h + n * .3); gl_FragColor = vec4((c * k * 1.5 + vec3(1., .8, .3) * pow(max(0., 1. - h), 5.) * .8) * a, 1.);');
const wallGeo = new THREE.CylinderGeometry(1.02, 1, 1, 72, 1, true).translate(0, .5, 0), waves = pool(4, () => new THREE.Mesh(wallGeo, fireMat()));
const colGeo = new THREE.CylinderGeometry(1, 1.12, 1, 28, 1, true).translate(0, .5, 0), columns = pool(6, () => { const m = new THREE.Mesh(colGeo, glow(0xff5410, 'float n = sin(vP.y * 26. - t * 30. + sin(vP.x * 5.) * 2.) * .5 + .5; float m2 = sin(vP.x * 14. + vP.y * 9. - t * 22.) * .5 + .5; float k = n * .6 + m2 * .4; vec3 q = mix(vec3(.22, .02, .0), vec3(1., .30, .03), smoothstep(.15, .7, k)); q = mix(q, vec3(1., .82, .35), smoothstep(.72, 1., k)); gl_FragColor = vec4(q, a * (.55 + .45 * k) * smoothstep(1., .55, vU.y + m2 * .25));')); m.material.blending = THREE.NormalBlending; return m; });
const markMat = c => glow(c, 'float r = length(vP.xy); float k = smoothstep(.90, .97, r) * step(r, 1.) + step(r, t) * .30 + smoothstep(.04, .0, abs(r - t)) * .8; gl_FragColor = vec4(c * k * a, 1.);'), marks = pool(6, () => { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 48), markMat(0xff3a18)); return m; });
// the floor breaks where something heavy lands
const crackMap = picture(512, (g, s) => { g.translate(s / 2, s / 2); g.lineCap = 'round'; const arm = (a, l, w, x, y) => { for (let i = 0; i < 7 && l > 5; i++){ const nx = x + Math.cos(a) * l, ny = y + Math.sin(a) * l; for (const [k, col] of [[4.5, 'rgba(255,70,10,.16)'], [2, 'rgba(255,120,30,.5)'], [.7, 'rgba(255,230,160,1)']]){ g.strokeStyle = col; g.lineWidth = w * k; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); } if (i && Math.random() < .5) arm(a + rand(.5, .9) * (Math.random() < .5 ? 1 : -1), l * .6, w * .55, nx, ny); x = nx; y = ny; a += rand(-.5, .5); l *= .82; w *= .74; } }; for (let i = 0; i < 9; i++) arm(i / 9 * TAU + rand(-.2, .2), 46, 5, 0, 0); });
const cracks = pool(4, () => new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial(Object.assign({}, LIGHT, { map:crackMap, polygonOffset:true, polygonOffsetFactor:-4 }))));
const stoneGeo = new THREE.IcosahedronGeometry(1, 1); { const p = stoneGeo.attributes.position; for (let i = 0; i < p.count; i++){ const k = .78 + .3 * Math.abs(Math.sin(p.getX(i) * 7 + p.getY(i) * 5.3 + p.getZ(i) * 9.1)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * .85, p.getZ(i) * k); } stoneGeo.computeVertexNormals(); }
const stoneMat = Landscape.crag(0x8a6750, 0x3c2a20, 0, 1.7), chunks = pool(34, () => { const m = new THREE.Mesh(stoneGeo, stoneMat); m.castShadow = true; m.userData.v = new V3(); return m; });
function debris(x, y, z, n, speed, size){ for (let i = 0; i < n; i++){ const m = chunks.next(), a = rand(0, TAU), s = speed * rand(.3, 1); m.position.set(x + Math.cos(a) * rand(.2, 1.4), y + .2, z + Math.sin(a) * rand(.2, 1.4)); m.userData.v.set(Math.cos(a) * s, rand(.6, 1.3) * speed, Math.sin(a) * s); m.userData.size = size * rand(.4, 1); m.userData.life = rand(.9, 1.5); } }
const hotMat = new THREE.MeshBasicMaterial({ color:0xff6a1c, fog:false }), bolts = pool(8, () => { const g = new THREE.Group(), a = new THREE.Mesh(stoneGeo, stoneMat), b = new THREE.Mesh(stoneGeo, hotMat); b.scale.setScalar(.86); b.rotation.set(1, 2, .5); a.scale.set(.98, .8, .9); g.add(a, b); return g; });
const bubbleMat = o => new THREE.ShaderMaterial({ transparent:true, depthWrite:false, fog:false, side:THREE.DoubleSide, uniforms:{ t:{ value:0 }, a:{ value:1 }, c:{ value:new THREE.Color(o) } }, vertexShader:'varying vec3 vN, vE, vP; uniform float t; void main(){ vP = position; vec3 p = position * (1. + .035 * sin(position.y * 7. + t * 6.) + .03 * sin(position.x * 8. - t * 5.)); vec4 e = modelViewMatrix * vec4(p, 1.); vN = normalMatrix * normal; vE = -e.xyz; gl_Position = projectionMatrix * e; }', fragmentShader:'uniform vec3 c; uniform float t, a; varying vec3 vN, vE, vP; void main(){ vec3 n = normalize(vN), e = normalize(vE); float f = pow(1. - abs(dot(n, e)), 2.4); float s = pow(max(0., dot(reflect(-e, n), normalize(vec3(.4, .8, .5)))), 26.); float w = .5 + .5 * sin(vP.y * 9. + sin(vP.x * 6. + t * 3.) * 2. + t * 4.); gl_FragColor = vec4(c * (.55 + f * 1.3 + w * .12) + s, a * (.20 + f * .75 + s + w * .06)); }' });
const orbGeo = new THREE.SphereGeometry(1, 28, 20), orbs = pool(6, () => new THREE.Mesh(orbGeo, bubbleMat(0x4fc3ff))), bubble = new THREE.Mesh(orbGeo, bubbleMat(0x4fc3ff)); bubble.visible = false; root.add(bubble);
// his guard: a shell of violet plates
const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.ShaderMaterial(Object.assign({}, LIGHT, { uniforms:{ t:{ value:0 }, a:{ value:0 }, h:{ value:0 } }, vertexShader:'varying vec3 vN, vE, vP; void main(){ vP = position; vec4 e = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vE = -e.xyz; gl_Position = projectionMatrix * e; }', fragmentShader:'uniform float t, a, h; varying vec3 vN, vE, vP; void main(){ float f = pow(1. - abs(dot(normalize(vN), normalize(vE))), 2.); vec2 g = vec2(atan(vP.z, vP.x) * 5., vP.y * 5.); float l = smoothstep(.40, .5, max(abs(fract(g.x + step(1., mod(g.y, 2.)) * .5) - .5), abs(fract(g.y) - .5))); vec3 c = mix(vec3(.42, .16, 1.), vec3(1.), h); gl_FragColor = vec4(c * (f * .9 + l * (.35 + .3 * sin(vP.y * 5. - t * 5.)) + h * .5) * a, 1.); }' }))); shell.visible = false; root.add(shell);
// the trail you draw around him
const TRAIL = 120, trail2 = (() => { const g = new THREE.BufferGeometry(), p = new Float32Array(TRAIL * 6), u = new Float32Array(TRAIL * 4), idx = []; for (let i = 0; i < TRAIL; i++){ u.set([i, 0, i, 1], i * 4); if (i < TRAIL - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setIndex(idx); const m = new THREE.Mesh(g, glow(0x3fd8ff, 'float k = pow(1. - vU.y, 1.8) * (.7 + .3 * sin(vU.x * .7 - t * 16.)); gl_FragColor = vec4((c * k * 1.3 + vec3(1.) * pow(1. - vU.y, 12.)) * a, 1.);')); m.frustumCulled = false; m.visible = false; root.add(m); return m; })();
function drawTrail(a){ const n = Math.min(TRAIL, C.ring.length), p = trail2.geometry.attributes.position; trail2.visible = n > 1 && a > 0; if (!trail2.visible) return; for (let i = 0; i < n; i++){ const q = C.ring[C.ring.length - n + i]; p.setXYZ(i * 2, q.x, q.y + .03, q.z); p.setXYZ(i * 2 + 1, q.x, q.y + .95, q.z); } p.needsUpdate = true; trail2.geometry.setDrawRange(0, (n - 1) * 6); trail2.material.uniforms.a.value = a; }
function fxStep(dt){
  dots.step(dt); const T = performance.now() / 1000; shell.material.uniforms.t.value = bubble.material.uniforms.t.value = trail2.material.uniforms.t.value = T;
  for (const s of stars.all) if (s.visible){ const o = s.userData; o.t += dt; const u = o.t / o.life; if (u >= 1){ s.visible = false; continue; } s.scale.setScalar(o.size * (.55 + .6 * Math.sqrt(u))); s.material.opacity = 1 - u * u; }
  for (const m of sweeps.all) if (m.visible){ const o = m.userData; o.t += dt; const u = o.t / o.life; if (u >= 1){ m.visible = false; continue; } m.rotation.y = o.yaw + (u - .5) * 1.5; m.scale.setScalar(o.size * (.85 + .25 * u)); m.material.uniforms.a.value = 1 - u * u; }
  for (const m of cracks.all) if (m.visible){ const o = m.userData; o.t += dt; const u = o.t / 2.4; if (u >= 1) m.visible = false; else m.material.opacity = Math.pow(1 - u, 1.5); }
  for (const m of chunks.all) if (m.visible){ const o = m.userData; o.t += dt; if (o.t >= o.life){ m.visible = false; continue; } o.v.y -= 26 * dt; m.position.addScaledVector(o.v, dt); m.rotation.x += dt * 7; m.rotation.z += dt * 5; m.scale.setScalar(o.size * Math.min(1, (o.life - o.t) * 4)); if (m.position.y < floor() + .1 && o.v.y < 0 && Math.hypot(m.position.x - V.arena().x, m.position.z - V.arena().z) < V.ARENA){ m.position.y = floor() + .1; o.v.multiplyScalar(.45); o.v.y *= -1; } }
  for (const w of waves.all) w.material.uniforms.t.value = T; for (const m of columns.all) m.material.uniforms.t.value = T; for (const m of orbs.all) m.material.uniforms.t.value = T;
}
const crack = (x, z, size) => { const m = cracks.next(); m.position.set(x, floor() + .04, z); m.rotation.set(-Math.PI / 2, 0, rand(0, TAU)); m.scale.setScalar(size); };

// ---------------------------------------------------------------- what it sounds like
const snd = (() => { const S = { hit:t => { nz(t, .10, 2600, 300, .8, .42, 'lowpass'); tone(t, .12, 190, 55, .30); }, big:t => { nz(t, .28, 1500, 90, .7, .6, 'lowpass'); tone(t, .32, 130, 34, .42); }, swing:t => { nz(t, .13, 900, 3400, 1.6, .15); }, block:t => { tone(t, .16, 1250, 900, .10, 'square'); nz(t, .10, 5200, 2600, 3, .20); }, parry:t => { [1760, 2349, 3520].forEach((q, i) => tone(t + i * .012, .5, q, q * .99, .09, 'sine')); nz(t, .22, 6200, 1800, 1.5, .28); }, warn:t => { tone(t, .16, 980, 1480, .10, 'triangle'); }, danger:t => { tone(t, .28, 260, 170, .15, 'sawtooth'); }, dodge:t => { nz(t, .2, 2600, 500, 1.2, .2); }, flow:t => { [392, 587, 784, 1175].forEach((q, i) => tone(t + i * .05, .4, q, q, .08, 'triangle')); }, blade:t => { nz(t, .16, 5200, 1500, 2.4, .22); } };
  return n => { if (!AU.ctx || AU.muted) return; try { S[n](AU.ctx.currentTime); } catch (e) {} }; })();

// ---------------------------------------------------------------- on the screen
const css = document.createElement('style');
css.textContent = `#cBoss{position:fixed;left:50%;top:14px;transform:translateX(-50%);width:min(560px,58vw);z-index:6;display:none;text-align:center;pointer-events:none;font-family:var(--sans,system-ui);color:#fff;text-shadow:0 1px 4px #000a}
#cBoss b{display:block;font-size:19px;letter-spacing:.04em;font-weight:700;margin-bottom:5px} #cBoss .b{height:12px;background:#0b0710c9;border-radius:7px;overflow:hidden;position:relative} #cBoss .b i,#cBoss .b u{position:absolute;inset:0;transform-origin:left;border-radius:7px} #cBoss .b u{background:#ffe9d0;transition:transform .5s .15s} #cBoss .b i{background:linear-gradient(#ff7a5a,#c81f3a)}
#cBoss .s{height:5px;width:70%;margin:5px auto 0;background:#0b0710a8;border-radius:4px;overflow:hidden} #cBoss .s i{display:block;height:100%;background:#ffd24a;transform-origin:left} #cLife{margin-top:7px;font-size:23px;line-height:1;color:#ff6170;letter-spacing:3px} #cLife span{color:#ffffff45}
#cHits{position:fixed;right:34px;top:38%;z-index:6;display:none;text-align:right;pointer-events:none;color:#fff;font-family:var(--sans,system-ui);text-shadow:0 2px 6px #000b;font-size:17px;font-weight:700} #cHits b{display:block;font-size:58px;line-height:.95;font-weight:800} #cHits .f{height:5px;width:120px;margin:7px 0 0 auto;background:#0b0710a8;border-radius:4px;overflow:hidden} #cHits .f i{display:block;height:100%;background:#58d5ff;transform-origin:left} #cHits.on b{color:#8be6ff}
body.summitCut :is(.hud,#sage,#cBoss,#cKeys,#lock,#lines){visibility:hidden}
body.summitCut :is(#elems,#mute,#bStatus,#pzBtn){opacity:0!important}
body.summitCut::after{content:"";position:fixed;inset:0;pointer-events:none;z-index:8;border-block:8vh solid #090711;box-shadow:inset 0 0 14vmin #18072588}
#cKeys{position:fixed;left:18px;top:50%;transform:translateY(-50%);z-index:6;display:none;pointer-events:none;background:#071d18c9;border-radius:12px;padding:12px 16px;color:#e9fff4;font:15px/1.75 var(--sans,system-ui)} #cKeys b{color:#ffd84a;font-weight:700;display:inline-block;min-width:112px} body.clash #arrow,body.clash #dist,body.clash #vBar,body.clash #lock{display:none!important}
@media (max-width:760px),(max-height:480px){#cKeys{display:none!important}#cHits{top:26%;right:14px}#cHits b{font-size:38px}#cBoss b{font-size:15px}}`;
document.head.appendChild(css);
const KEYS = [['Click', 'hit him (hold = keep hitting)'], ['Space, Space', 'homing attack'], ['Hold E', 'parry'], ['Shift', 'sidestep'], ['Hold C + run', 'draw a ring around him'], ['C in the air', 'stomp'], ['1 2 3 4', 'air, fire, earth, water']];
document.body.insertAdjacentHTML('beforeend', '<div id="cBoss"><b>THE MASTERMIND</b><div class="b"><u></u><i></i></div><div class="s"><i></i></div><div id="cLife"></div></div><div id="cHits"><b></b>hits<div class="f"><i></i></div></div><div id="cKeys">' + KEYS.map(k => '<div><b>' + k[0] + '</b>' + k[1] + '</div>').join('') + '</div>');
const E = { boss:$('cBoss'), hits:$('cHits'), keys:$('cKeys'), life:$('cLife'), hp:document.querySelector('#cBoss .b i'), lag:document.querySelector('#cBoss .b u'), st:document.querySelector('#cBoss .s i'), flow:document.querySelector('#cHits .f i'), n:document.querySelector('#cHits b') }, labels = { bGrab:'HIT', bDash:'DODGE', bMed:'PARRY' }, before = {}; let shown = '';
function screen(on){ E.boss.style.display = on ? 'block' : 'none'; if (!on) E.hits.style.display = E.keys.style.display = 'none'; else E.keys.style.display = V.k === 0 && !TOUCH ? 'block' : 'none'; document.body.classList.toggle('clash', on); for (const id in labels){ const e = $(id); if (!e) continue; if (on){ if (!before[id]) before[id] = e.textContent; e.textContent = labels[id]; } else if (before[id]) e.textContent = before[id]; } }
function draw(){ const f = f3(), s = [Math.ceil(f.hp), f.st | 0, V.hearts, C.hits, C.flow].join(); if (s === shown) return; shown = s; const hp = 'scaleX(' + clamp(f.hp / f.max, 0, 1) + ')'; E.hp.style.transform = E.lag.style.transform = hp; E.st.style.transform = 'scaleX(' + clamp(f.st / 100, 0, 1) + ')'; E.life.innerHTML = '♥'.repeat(V.hearts) + '<span>' + '♥'.repeat(V.HEARTS - V.hearts) + '</span>'; E.hits.style.display = C.hits > 1 ? 'block' : 'none'; E.n.textContent = C.hits; E.flow.style.transform = 'scaleX(' + clamp(C.hits / FLOW, 0, 1) + ')'; E.hits.classList.toggle('on', C.flow > 0); }

// ---------------------------------------------------------------- the fight begins and ends
const mine = poser(), his = poser();
function endIntro(){
  if (!C.intro) return;
  C.intro = 0;
  document.body.classList.remove('summitCut');
  camera.fov = 66;
  camera.updateProjectionMatrix();
}
function summitCamera(){
  const f = f3(), t = C.intro, d = toHim(v1);
  const shot = (back, across, height, focus, fov) => {
    camera.position.set(f.pos.x - v1.x * back + v1.z * across, floor() + height,
                        f.pos.z - v1.z * back - v1.x * across);
    camera.lookAt(f.pos.x, floor() + focus, f.pos.z);
    camera.fov = fov;
    camera.updateProjectionMatrix();
  };
  if (t < 1.05){
    const k = smooth(t / 1.05);
    shot(d + 3 - k, 2.25 - k * 1.15, .65 + k * .8, 1.4, 50 - k * 10);
  } else if (t < 2.25){
    const k = 1 - Math.exp(-5 * (t - 1.05));
    shot(3.4 - k * 1.35, .8 - k * .55, 1.25 + k * .44, 1.93, 44 - k * 9);
  } else {
    const k = smooth((t - 2.25) / .75);
    shot(d + 4, 5 - k * 2, 1.1 + 2 * k, 1.2, 49 + k * 17);
  }
}
C.start = function(){
  const opening = !C.on && !quietMotion.matches && !/(clash|volcano)(test|shot)/.test(HASH);
  C.clear(); C.on = true; root.visible = true; const f = f3(), a = V.arena(), k = V.k; Object.assign(C, { hits:0, flow:0, act:null, inv:1, buf:0, next:0, guard:false, ringT:0, spin:0, air:0, stomp:false }); C.ring.length = 0;
  Object.assign(f, { hp:HEALTH[k], max:HEALTH[k], st:0, state:'calm', t:1.6, n:0, y:0, vy:0, hit:0, poise:0, open:false, kind:'', left:0, shot:0, rage:false, pose:'calm', face:0, held:0 }); f.pos.set(a.x, a.y, a.z); f.m.g.visible = true; f.m.g.position.copy(f.pos); f.m.g.rotation.set(0, 0, 0);
  if (opening){
    toHim(v1);
    f.face = Math.atan2(-v1.x, -v1.z);
    cam.yaw = f.face + .3;
    cam.pitch = .2;
    C.intro = STEP;
    document.body.classList.add('summitCut');
  }
  Object.assign(SAGE.cost, COST); SAGE.v = Math.max(SAGE.v, 60); ecd.fill(0); shown = ''; screen(true); draw(); FUN.stop = FUN.slow = 0;
};
C.clear = function(){ endIntro(); C.on = false; C.act = null; C.guard = false; for (const p of [stars, sweeps, waves, columns, marks, cracks, chunks, bolts, orbs]) for (const m of p.all) m.visible = false; C.shots.length = 0; C.ring.length = 0; trail2.visible = bubble.visible = shell.visible = false; Object.assign(SAGE.cost, JUNGLE_COST); if (P.state === 'clash') P.state = 'air'; screen(false); };
C.stop = () => { C.clear(); root.visible = false; };

// ---------------------------------------------------------------- hurting him, hurting you
const toHim = out => { const f = f3(); out.set(f.pos.x - P.pos.x, 0, f.pos.z - P.pos.z); const d = out.length(); if (d > .01) out.multiplyScalar(1 / d); else out.set(Math.sin(P.face), 0, Math.cos(P.face)); return d; };
const heart = out => { const f = f3(); return out.set(f.pos.x, f.pos.y + f.y + 1.35, f.pos.z); };
/** dmg on his health, st on the gold bar. breaks = goes through the guard */
function strike(dmg, st, o = {}){
  const f = f3(); if (f.state === 'ko') return false; heart(v1); if (o.from) v1.lerp(o.from, .35); C.stats.hits = (C.stats.hits || 0) + 1;
  if (f.state === 'guard' && !o.breaks){ snd('block'); shell.material.uniforms.h.value = 1; f.guardHits = (f.guardHits || 0) + 1; f.hp = Math.max(1, f.hp - dmg * .12); star(v1, 2.2, 0x9a6bff, .16); dots.burst(v1, 7, 0xa27bff, 7, .22); C.stats.blocked = (C.stats.blocked || 0) + 1; if (f.guardHits >= 9) stagger('GUARD BROKEN'); return false; }
  if (f.state === 'guard') stagger('GUARD BROKEN');
  const open = f.state === 'stagger' || f.state === 'held'; dmg *= (open ? 1.5 : 1) * (C.flow > 0 ? 1.4 : 1); f.hp -= dmg; f.hit = .16; if (!open){ f.st += st; f.poise += o.light ? 1 : .5; }
  C.hits++; C.sinceHit = 0; if (!o.free) SAGE.v = Math.min(SAGE.max, SAGE.v + 4.5); if (C.hits === FLOW){ C.flow = 1; snd('flow'); FUN.pop(P.pos, 'FLOW', '#8be6ff', 40); fxRing(v2.copy(P.pos).setY(P.pos.y + 1), 0x58d5ff, 3, false); }
  const big = o.big; star(v1, big ? 5 : 2.6 + Math.random() * .8, o.color || 0xffd9a0, big ? .3 : .2); dots.burst(v1, big ? 34 : 12, o.color || 0xffb050, big ? 17 : 10, big ? .5 : .3, 9); snd(big ? 'big' : 'hit'); FUN.stop = Math.max(FUN.stop, big ? .10 : .035); shake(big ? .5 : .16);
  if (f.hp <= 0) return knockout(); if (f.st >= 100 && !open) stagger('STAGGERED'); return true;
}
function stagger(word, secs){ const f = f3(); if (f.state === 'ko') return; f.state = 'stagger'; f.t = secs || 2.5; f.st = 0; f.poise = 0; f.guardHits = 0; f.pose = 'tired'; clearTells(); FUN.pop(heart(v1), word, '#ffd24a', 34); fxRing(v1, 0xffd24a, 2.6, false); C.stats.staggers = (C.stats.staggers || 0) + 1; }
C.hurt = function(from, always){
  if (!always && (C.inv > 0 || f3().state === 'ko')) return; V.hearts--; C.inv = 1.35; C.hits = 0; C.flow = 0; C.act = null; C.guard = false; C.ring.length = 0; if (P.state === 'clash' || P.state === 'home') P.state = 'air'; C.stats.hurt = (C.stats.hurt || 0) + 1;
  snd('big'); sfx('land'); shake(.5); FUN.stop = .07; FUN.pop(P.pos, 'OUCH', '#ff6b4a', 30); star(v1.copy(P.pos).setY(P.pos.y + 1), 3.4, 0xff4030, .25); dots.burst(v1, 20, 0xff5a3a, 9, .35, 8); C.ouch = .4;
  if (from){ v1.set(P.pos.x - from.x, 0, P.pos.z - from.z); if (v1.lengthSq() < .01) v1.set(-Math.sin(P.face), 0, -Math.cos(P.face)); v1.normalize(); P.state = 'air'; P.home = null; P.plat = null; P.vel.set(v1.x * 9, 7.5, v1.z * 9); P.lockT = .25; }
  if (V.hearts <= 0) V.again();
};
/** something of his reaches you. parry: can it be parried? */
function threat(src, parry, bolt){
  if (C.act && C.act.k === 'dodge' || C.inv > 0){ if (C.act && C.act.k === 'dodge' && !C.act.close){ C.act.close = true; FUN.slow = .22; SAGE.v = Math.min(SAGE.max, SAGE.v + 10); FUN.pop(P.pos, 'CLOSE!', '#9be7ff', 26); C.stats.close = (C.stats.close || 0) + 1; } return 'missed'; }
  if (C.act && /special|finish/.test(C.act.k)) return 'missed';
  if (C.guard && parry){ C.stats.parries = (C.stats.parries || 0) + 1; snd('parry'); FUN.slow = .3; shake(.25); SAGE.v = Math.min(SAGE.max, SAGE.v + 18); C.hits++; v1.copy(P.pos); v1.y += 1.2; star(v1, 5, 0xfff0b0, .3); dots.burst(v1, 26, 0xffe08a, 14, .34, 5); fxRing(v1, 0xffe08a, 2.4, false); FUN.pop(P.pos, 'PARRY', '#ffe08a', 34); if (!bolt) stagger('OPEN', 2.1); return 'parried'; }
  C.hurt(src); return 'hit';
}
function knockout(){ const f = f3(); f.hp = 0; f.state = 'ko'; f.t = 0; clearTells(); C.guard = false; C.ring.length = 0; bubble.visible = false; const d = toHim(v1); C.act = { k:'finish', t:0, x:P.pos.x, y:P.pos.y, z:P.pos.z, dx:v1.x, dz:v1.z, d, hit:false }; P.state = 'clash'; P.home = null; FUN.slow = .5; return true; }
function clearTells(){ for (const m of marks.all) m.visible = false; const f = f3(); f.queue = null; f.warn = ''; }

// ---------------------------------------------------------------- what you do
const STRING = [['right', 2.2, .10], ['left', 2.2, .10], ['kick', 3, .12], ['upper', 3, .12], ['wheel', 3.6, .14], ['smash', 7, .20]];
function hitHim(){                                                     // the next blow of the string: fly to him, then land it
  const f = f3(), i = C.next % STRING.length, d = toHim(v1), side = (i % 2 ? 1 : -1) * (.25 + .12 * i), a = Math.atan2(-v1.x, -v1.z) + side, fast = C.flow > 0 ? .8 : 1; C.next = i + 1; C.nextT = .75;
  C.act = { k:'strike', i, t:0, go:clamp(d / 62, .045, .30) * fast, x:P.pos.x, y:P.pos.y, z:P.pos.z, a, r:1.45, end:STRING[i][2] * fast + .09, done:false }; P.state = 'clash'; P.home = null; P.plat = null; if (d > 5) snd('dodge'); snd('swing');
}
function sidestep(w){ const d = toHim(v1); if (w.lengthSq() > .01) v2.copy(w).normalize(); else v2.set(-v1.z, 0, v1.x); C.act = { k:'dodge', t:0, dx:v2.x, dz:v2.z, y:P.pos.y }; P.state = 'clash'; P.home = null; C.guard = false; snd('dodge'); for (let i = 0; i < 14; i++) dots.add(P.pos.x, P.pos.y + rand(.2, 1.7), P.pos.z, -v2.x * rand(1, 6), 0, -v2.z * rand(1, 6), 0x7fe9ff, .34, .3); }
C.cast = function(i){
  const e = ELS[i]; if (ecd[i] > 0 || C.act && /special|finish/.test(C.act.k)) return; if (SAGE.v < COST[e.id]){ toast('NOT ENOUGH ENERGY', 'hit him to refill it', '#ffb347'); sfx('fizzle'); ecd[i] = .4; return; }
  SAGE.v -= COST[e.id]; ecd[i] = 1.6; sfx(e.id); C.guard = false; C.stats[e.id] = (C.stats[e.id] || 0) + 1; const d = toHim(v1); C.act = { k:'special', e:e.id, t:0, n:0, x:P.pos.x, y:P.pos.y, z:P.pos.z, dx:v1.x, dz:v1.z, d }; P.state = 'clash'; P.home = null; P.plat = null; P.vel.set(0, 0, 0); C.inv = Math.max(C.inv, .3);
};
const drop = () => { C.act = null; P.vel.set(0, 0, 0); if (P.pos.y <= floor() + .05){ P.pos.y = floor(); P.state = 'ground'; P.plat = V.arena().plat; } else { P.state = 'air'; P.vel.y = 2; P.coyote = 0; P.airJumps = AJ(); P.dashes = AD(); } };
const near = (a, r, y) => { const f = f3(); P.pos.set(f.pos.x + Math.sin(a) * r, y, f.pos.z + Math.cos(a) * r); }, lookHim = () => { const d = toHim(v1); if (d > .2) P.face = Math.atan2(v1.x, v1.z); };
function doing(dt){                                                    // the move you are in the middle of
  const A = C.act, f = f3(), y0 = floor(); A.t += dt; P.vel.set(0, 0, 0); lookHim();
  if (A.k === 'strike'){
    const u = smooth(A.t / A.go), S = STRING[A.i], tx = f.pos.x + Math.sin(A.a) * A.r, tz = f.pos.z + Math.cos(A.a) * A.r, ty = Math.max(y0, f.pos.y + f.y); P.pos.set(lerpK(A.x, tx, u), lerpK(A.y, ty, u), lerpK(A.z, tz, u));
    if (A.t >= A.go + .03 && !A.done){ A.done = true; const last = A.i === 5; heart(v2); v3.copy(P.pos); v3.y += 1.2; sweep(v3.lerp(v2, .3), P.face, [.25, -.25, .1, 1.45, 0, 1.5][A.i], last ? 2.4 : 1.55, C.flow > 0 ? 0x58d5ff : 0xffc46a, .2); v2.copy(P.pos); v2.y += 1.3;
      const ok = strike(S[1], last ? 10 : 3.5, { light:true, big:last, from:v2, color:C.flow > 0 ? 0x7fdcff : 0 }); toHim(v1); if (f.state !== 'guard' && f.state !== 'ko'){ const p = last ? 5 : .35; f.kx = v1.x * p * 3; f.kz = v1.z * p * 3; if (A.i === 3 && f.state !== 'stagger') f.vy = 0; if (last){ crack(f.pos.x, f.pos.z, 2.4); debris(f.pos.x, y0, f.pos.z, 7, 7, .22); } } if (!ok && f.state === 'guard'){ C.next = 0; } }
    if (A.t >= A.go + A.end){ if (C.buf > 0 && f.state !== 'ko'){ C.buf = 0; hitHim(); } else drop(); }
  } else if (A.k === 'dodge'){
    const v = 27 * (1 - smooth(A.t / .24) * .75); P.pos.x += A.dx * v * dt; P.pos.z += A.dz * v * dt; P.pos.y = Math.max(y0, A.y - A.t * 2); if (A.t > .24) drop();
  } else if (A.k === 'homing'){                                        // you bounce off him, up and back
    P.pos.x += A.dx * 5 * dt; P.pos.z += A.dz * 5 * dt; P.pos.y += (11 - A.t * 26) * dt; C.spin += dt * 17; if (A.t > .26 || C.buf > 0 && A.t > .1){ if (C.buf > 0){ C.buf = 0; hitHim(); } else { drop(); P.vel.set(A.dx * 3, 4, A.dz * 3); } }
  } else if (A.k === 'stomp'){
    P.pos.y -= 58 * dt; if (Math.random() < .8) dots.add(P.pos.x + rand(-.4, .4), P.pos.y + 1.6, P.pos.z + rand(-.4, .4), 0, 4, 0, 0x7fe9ff, .4, .3); if (P.pos.y <= y0){ P.pos.y = y0; const d = toHim(v1); crack(P.pos.x, P.pos.z, 2.6); debris(P.pos.x, y0, P.pos.z, 8, 7, .22); fxRing(v2.copy(P.pos).setY(y0 + .15), 0xffd9a0, 3.4, true); snd('big'); shake(.4); if (d < 4.2) strike(6, 16, { big:true }); if (C.act === A) drop(); }
  } else if (A.k === 'finish') finish(A, dt);
  else if (A.k === 'special') SPECIAL[A.e](A, dt, f, y0);
  if (C.act && C.act.k !== 'finish') keepIn();
}
const SPECIAL = {
  air(A, dt, f, y0){                                                   // up, spinning: seven blades of wind go after him
    P.pos.y = lerpK(P.pos.y, y0 + 3.6, Math.min(1, dt * 9)); C.spin += dt * 24; if (A.t > .15 + A.n * .085 && A.n < 7){ const a = P.face + (A.n - 3) * .5, m = sweeps.next(); m.material.uniforms.c.value.setHex(0xc9f6ff); m.userData.t = 99; m.userData.life = 1e9; m.visible = true; m.scale.setScalar(1.25); m.position.set(P.pos.x + Math.sin(a) * .9, P.pos.y + 1.1, P.pos.z + Math.cos(a) * .9); C.shots.push({ k:'blade', m, v:new V3(Math.sin(a) * 15, rand(-1, 5), Math.cos(a) * 15), t:0, tilt:rand(-1, 1) }); A.n++; snd('blade'); }
    if (Math.random() < .7) dots.add(P.pos.x + rand(-1.2, 1.2), P.pos.y + rand(0, 2), P.pos.z + rand(-1.2, 1.2), 0, 5, 0, 0xc9f6ff, .3, .4); if (A.t > .95) drop();
  },
  fire(A, dt, f, y0){                                                  // five burning dashes straight through him
    const T = .15, i = Math.floor(A.t / T), u = A.t / T - i; if (i > 5) return drop(); if (A.leg !== i){ A.leg = i; A.fx = P.pos.x; A.fz = P.pos.z; const a = Math.atan2(P.pos.x - f.pos.x, P.pos.z - f.pos.z) + Math.PI + (i % 2 ? .62 : -.62); A.a = a; A.did = false; snd('swing'); }
    const r = i === 5 ? 2.4 : 4.4, tx = f.pos.x + Math.sin(A.a) * r, tz = f.pos.z + Math.cos(A.a) * r; P.pos.set(lerpK(A.fx, tx, u), y0 + .25 + Math.sin(u * Math.PI) * .5, lerpK(A.fz, tz, u)); P.face = Math.atan2(tx - A.fx, tz - A.fz);
    for (let n = 0; n < 4; n++) dots.add(P.pos.x + rand(-.35, .35), P.pos.y + rand(.2, 1.6), P.pos.z + rand(-.35, .35), rand(-1.5, 1.5), rand(1, 5), rand(-1.5, 1.5), Math.random() < .2 ? 0xb07028 : 0x8a2606, rand(.45, .95), rand(.25, .5)); if (u > .45 && !A.did && i < 5){ A.did = true; strike(2.6, 6, { free:true, color:0xff7a2a, big:i === 4 }); }
  },
  earth(A, dt, f, y0){                                                 // high above him, then down with a rock around your fists. Goes through any guard
    if (A.t < .42){ const u = smooth(A.t / .42); P.pos.set(lerpK(A.x, f.pos.x - A.dx * .4, u), lerpK(A.y, y0 + 9, Math.sin(u * Math.PI / 2)), lerpK(A.z, f.pos.z - A.dz * .4, u)); if (Math.random() < .6) dots.add(P.pos.x, P.pos.y + .3, P.pos.z, rand(-2, 2), -3, rand(-2, 2), 0xd9a860, .4, .5); return; }
    if (A.t < .56) return; if (!A.fall){ A.fall = true; snd('swing'); } if (!A.did){ P.pos.y -= 64 * dt; P.pos.x = f.pos.x - A.dx * .4; P.pos.z = f.pos.z - A.dz * .4; if (P.pos.y <= y0 + .9){ P.pos.y = y0; A.did = A.t; P.pos.x -= A.dx * 1.2; P.pos.z -= A.dz * 1.2; crack(f.pos.x, f.pos.z, 5); debris(f.pos.x, y0, f.pos.z, 20, 11, .5); fxRing(v2.copy(f.pos).setY(y0 + .15), 0xffb060, 7, true); fxPuff(f.pos, 16, 0x9a8460); sfx('earth'); shake(.8); f.y = 0; strike(10, 100, { breaks:true, free:true, big:true, color:0xffc070 }); } }
    else if (A.t > A.did + .3) drop();
  },
  water(A, dt, f, y0){                                                 // six orbs, then a bubble he cannot get out of
    P.pos.y = Math.max(y0, A.y); if (A.t > .06 + A.n * .07 && A.n < 6){ const a = A.n / 6 * TAU, m = orbs.next(); m.scale.setScalar(.34); m.position.set(P.pos.x + Math.cos(a) * 1.4, P.pos.y + 1.3 + Math.sin(a) * .7, P.pos.z + Math.sin(a) * 1.4); C.shots.push({ k:'orb', m, v:new V3(Math.cos(a) * 7, 5, Math.sin(a) * 7), t:-.12 }); A.n++; sfx('bubble'); } if (A.t > .62) drop();
  } };
function finish(A, dt){                                                // the last blow: back, a breath, and through him
  const f = f3(), a = V.arena(), y0 = a.y; if (A.t < .34){ const u = smooth(A.t / .34); P.pos.set(lerpK(A.x, f.pos.x - A.dx * 7, u), lerpK(A.y, y0 + 3.2, u), lerpK(A.z, f.pos.z - A.dz * 7, u)); for (let i = 0; i < 4; i++){ const q = rand(0, TAU); dots.add(P.pos.x + Math.cos(q) * 2.4, P.pos.y + 1 + rand(-1.4, 1.4), P.pos.z + Math.sin(q) * 2.4, -Math.cos(q) * 8, 0, -Math.sin(q) * 8, [0xc9f6ff, 0xff7a2a, 0xffc070, 0x4fc3ff][i], .45, .28); } return; }
  if (A.t < .50) return; if (!A.hit){ const u = (A.t - .50) / .13; P.pos.x += A.dx * 80 * dt; P.pos.z += A.dz * 80 * dt; P.pos.y = lerpK(P.pos.y, y0 + .5, Math.min(1, dt * 14)); P.face = Math.atan2(A.dx, A.dz); dots.burst(v1.copy(P.pos).setY(P.pos.y + 1), 5, 0xfff0c0, 4, .6); if (u >= 1){ A.hit = true; f.vy = 15; f.kx = A.dx * 7; f.kz = A.dz * 7; heart(v1); star(v1, 11, 0xffffff, .5); star(v1, 7, 0xffc46a, .6); dots.burst(v1, 90, 0xffd070, 26, .6, 6); dots.burst(v1, 40, 0x8a4dff, 16, .7, 4); fxRing(v1, 0xffffff, 8, false); crack(f.pos.x, f.pos.z, 5); debris(f.pos.x, y0, f.pos.z, 14, 12, .4); snd('big'); sfx('earth'); shake(1); FUN.stop = .16; FUN.slow = .9; FUN.pop(v1, 'K.O.', '#ffd84a', 60); } return; }
  P.pos.y = Math.max(y0, P.pos.y - 9 * dt); const d = Math.hypot(P.pos.x - a.x, P.pos.z - a.z); if (d > V.ARENA - 1.2){ P.pos.x = a.x + (P.pos.x - a.x) / d * (V.ARENA - 1.2); P.pos.z = a.z + (P.pos.z - a.z) / d * (V.ARENA - 1.2); } if (A.t > 1.5){ drop(); C.stop(); V.beaten(); }
}
function keepIn(){ const a = V.arena(), x = P.pos.x - a.x, z = P.pos.z - a.z, d = Math.hypot(x, z), m = V.ARENA - .75; if (d > m){ P.pos.x = a.x + x / d * m; P.pos.z = a.z + z / d * m; const o = (P.vel.x * x + P.vel.z * z) / d; if (o > 0){ P.vel.x -= x / d * o; P.vel.z -= z / d * o; } } }
// the ring of light: closed when you come back to where it began (or cross it), with him inside
function ringStep(dt, on){
  const R0 = C.ring; if (!on){ C.ringT -= dt; if (C.ringT < -.35) R0.length = 0; drawTrail(clamp(1 + C.ringT / .35, 0, 1)); return; } C.ringT = 0; const l = R0[R0.length - 1]; if (!l || Math.hypot(P.pos.x - l.x, P.pos.z - l.z) > .55) R0.push({ x:P.pos.x, y:P.pos.y, z:P.pos.z }); if (R0.length > TRAIL) R0.shift(); drawTrail(1);
  if (Math.random() < .5) dots.add(P.pos.x, P.pos.y + rand(0, .9), P.pos.z, 0, 2, 0, 0x7fe9ff, .3, .4); const f = f3();
  for (let i = 0; i < R0.length - 14; i++){ if (Math.hypot(R0[i].x - P.pos.x, R0[i].z - P.pos.z) > 1.3) continue; let turn = 0; const loop = R0.slice(i); for (let j = 0; j < loop.length; j++){ const p = loop[j], q = loop[(j + 1) % loop.length], a = Math.atan2(p.x - f.pos.x, p.z - f.pos.z), b = Math.atan2(q.x - f.pos.x, q.z - f.pos.z); turn += Math.atan2(Math.sin(b - a), Math.cos(b - a)); } if (Math.abs(turn) < 5) continue;
    for (const p of loop) dots.add(p.x, p.y + .4, p.z, (f.pos.x - p.x) * 1.6, 7, (f.pos.z - p.z) * 1.6, 0x7fe9ff, .55, .6); C.stats.rings = (C.stats.rings || 0) + 1; R0.length = 0; trail2.visible = false; sfx('orb'); fxRing(v1.copy(f.pos).setY(floor() + .2), 0x58d5ff, 6, true); if (V.hearts < V.HEARTS){ V.hearts++; FUN.pop(P.pos, '+♥', '#ff8a9a', 34); } if (f.state !== 'ko'){ f.vy = 9; strike(8, 0, { breaks:true, big:true, color:0x7fe9ff }); if (f.state !== 'ko') stagger('CAUGHT', 2.7); } return; }
}

// ---------------------------------------------------------------- what he does
const warn = (f, red) => { f.warn = red ? 'red' : 'gold'; snd(red ? 'danger' : 'warn'); heart(v1); v1.y += .75; star(v1, 3.2, red ? 0xff3020 : 0xffd24a, .45); };
const pace = f => (f.rage ? .7 : 1);
function choose(f){                                                    // the next thing on his list for this round
  const L = PLAN[V.k], what = L[f.n++ % L.length]; f.kind = what; f.poise = 0; f.guardHits = 0;
  if (what === 'guard'){ f.state = 'guard'; f.t = 2.3; f.pose = 'block'; snd('block'); return; }
  f.state = 'tell'; f.t = ({ slash:.72, wave:.80, rocks:.62, pillars:.60 }[what] - V.k * .035) * pace(f); f.pose = { slash:'cock', wave:'raise', rocks:'lift', pillars:'lift' }[what]; warn(f, what === 'wave' || what === 'pillars'); f.left = what === 'slash' ? (V.k < 2 ? 1 : V.k < 4 ? 2 : 3) : what === 'rocks' ? 3 + (V.k >> 1) : what === 'pillars' ? 3 + (V.k > 3 ? 1 : 0) : V.k > 2 ? 2 : 1; f.shot = 0;
}
const rest = (f, s) => { f.state = 'calm'; f.t = (s || 1.0 - V.k * .1) * pace(f); f.pose = 'calm'; f.warn = ''; };
function foeStep(dt){
  const f = f3(), a = V.arena(), k = V.k, d = toHim(v1); f.t -= dt; f.hit -= dt; if (k === 4 && !f.rage && f.hp < f.max * .5 && f.state !== 'ko'){ f.rage = true; heart(v2); star(v2, 9, 0xff2030, .5); dots.burst(v2, 60, 0xff3040, 18, .5); FUN.pop(v2, 'HE IS FURIOUS', '#ff5a5a', 34); sfx('fire'); }
  // carried by blows, falling
  if (f.kx || f.kz){ f.pos.x += f.kx * dt; f.pos.z += f.kz * dt; const s = Math.max(0, 1 - 6 * dt); f.kx *= s; f.kz *= s; if (Math.abs(f.kx) + Math.abs(f.kz) < .1) f.kx = f.kz = 0; }
  if (f.state !== 'held'){ f.y += f.vy * dt; f.vy -= 26 * dt; if (f.state === 'stagger' && f.vy < 0 && f.y > .1) f.vy = Math.max(f.vy, -2.5); if (f.y <= 0 && f.vy < 0){ f.y = 0; f.vy = 0; } }
  { const x = f.pos.x - a.x, z = f.pos.z - a.z, r = Math.hypot(x, z), m = f.state === 'ko' ? 99 : V.ARENA - 2.2; if (r > m){ f.pos.x = a.x + x / r * m; f.pos.z = a.z + z / r * m; } }
  const face = Math.atan2(-v1.x, -v1.z), turn = rate => { const e = Math.atan2(Math.sin(face - f.face), Math.cos(face - f.face)); f.face += e * Math.min(1, dt * rate); };
  if (f.state === 'calm'){ turn(9); const an = V.t * .55, want = clamp(d, 0, 9) - 5.5; f.pos.x += (-v1.x * want * .5 + Math.cos(an) * 1.6 + (a.x - f.pos.x) * .25) * dt; f.pos.z += (-v1.z * want * .5 + Math.sin(an) * 1.6 + (a.z - f.pos.z) * .25) * dt; if (f.hit > 0) f.t = Math.max(f.t, .3); if (f.poise >= 8){ f.poise = 0; f.state = 'burst'; f.t = .34; f.pose = 'block'; snd('danger'); heart(v2); star(v2, 4, 0x9a6bff, .3); } else if (f.t <= 0) choose(f); }
  else if (f.state === 'burst'){ if (f.t <= 0){ heart(v2); fxRing(v2, 0x9a6bff, 5, false); dots.burst(v2, 40, 0x9a6bff, 15, .45); snd('big'); if (d < 5 && !(C.act && C.act.k === 'special')){ C.act = null; P.state = 'air'; P.plat = null; P.vel.set(-v1.x * 15, 7, -v1.z * 15); P.lockT = .3; C.next = 0; } rest(f, .35); } }
  else if (f.state === 'guard'){ turn(9); if (f.t <= 0) rest(f, .4); }
  else if (f.state === 'tell'){ turn(f.kind === 'slash' ? 12 : 6); if (f.t <= 0) act(f, d); }
  else if (f.state === 'lunge'){                                       // the blow itself: at you, fast
    const u = clamp(1 - f.t / .17, 0, 1); f.pos.x = lerpK(f.lx, f.tx, smooth(u)); f.pos.z = lerpK(f.lz, f.tz, smooth(u)); f.y = Math.max(0, lerpK(0, f.ty, smooth(u))); if (Math.random() < .9) dots.add(f.pos.x, f.pos.y + f.y + rand(.3, 1.8), f.pos.z, 0, 1, 0, 0x9a3dff, .6, .35);
    if (f.t <= 0){ f.pose = 'slash'; heart(v2); sweep(v2, f.face, rand(-.4, .4), 2.7, 0xb04dff, .22); snd('swing'); const got = toHim(v1) < 2.9 && Math.abs(P.pos.y - f.pos.y - f.y) < 2.2 ? threat(f.pos, true) : 'missed'; if (f.state === 'stagger') return; f.left--; if (f.left > 0 && got !== 'hit'){ f.state = 'tell'; f.t = .36 * pace(f); f.pose = 'cock'; warn(f); } else { f.state = 'after'; f.t = .6; f.warn = ''; } } }
  else if (f.state === 'throw'){ turn(9); f.shot -= dt; if (f.shot <= 0 && f.left > 0){ f.left--; f.shot = .38 * pace(f); const m = bolts.next(); m.scale.setScalar(.5); heart(v2); v2.y += .9; m.position.copy(v2); v3.set(P.pos.x, P.pos.y + 1, P.pos.z).sub(v2).normalize(); C.shots.push({ k:'bolt', m, v:v3.clone().multiplyScalar(17 + k), t:0 }); sfx('fire'); f.pose = f.left % 2 ? 'slash' : 'lift'; } if (f.left <= 0 && f.shot <= 0){ f.state = 'after'; f.t = .55; f.warn = ''; } }
  else if (f.state === 'lava'){ turn(6); f.shot -= dt; if (f.shot <= 0 && f.left > 0){ f.left--; f.shot = .42 * pace(f); const m = marks.next(), w = f.left % 2 ? .35 : 0; m.position.set(P.pos.x + P.vel.x * w, a.y + .05, P.pos.z + P.vel.z * w); m.rotation.x = -Math.PI / 2; m.scale.setScalar(2.1); C.shots.push({ k:'mark', m, t:0 }); } if (f.left <= 0 && f.shot <= 0){ f.state = 'after'; f.t = .6; f.warn = ''; } }
  else if (f.state === 'after'){ if (f.t <= 0) rest(f); }
  else if (f.state === 'stagger'){ if (f.hit > 0) f.t = Math.max(f.t, .12); if (f.t <= 0 && f.y <= 0) rest(f, .5); }
  else if (f.state === 'held'){ f.y = lerpK(f.y, 1.3 + Math.sin(V.t * 3) * .15, Math.min(1, dt * 4)); if (f.t <= 0){ bubble.visible = false; dots.burst(heart(v2), 40, 0x4fc3ff, 10, .4, 12); sfx('bubble'); f.vy = 0; rest(f, .55); } }
  if (f.st > 0 && f.state === 'calm') f.st = Math.max(0, f.st - 2 * dt);
}
function act(f, d){
  const a = V.arena(); toHim(v1);
  if (f.kind === 'slash'){ const g = Math.max(0, d - 1.6); f.state = 'lunge'; f.t = .17; f.lx = f.pos.x; f.lz = f.pos.z; f.tx = f.pos.x - v1.x * g; f.tz = f.pos.z - v1.z * g; f.ty = clamp(P.pos.y - f.pos.y - .3, 0, 5); sfx('boost'); }
  else if (f.kind === 'rocks') f.state = 'throw'; else if (f.kind === 'pillars') f.state = 'lava';
  else { f.pose = 'smash'; f.left--; const m = waves.next(); m.position.set(f.pos.x, a.y, f.pos.z); C.shots.push({ k:'wave', m, r:1, t:0 }); crack(f.pos.x, f.pos.z, 3.4); debris(f.pos.x, a.y, f.pos.z, 9, 8, .3); sfx('earth'); shake(.4); if (f.left > 0){ f.state = 'tell'; f.t = .62; f.pose = 'raise'; warn(f, true); } else { f.state = 'after'; f.t = .75; f.warn = ''; } }
}
function shotsStep(dt){
  const f = f3(), a = V.arena(), S = C.shots;
  for (let i = S.length - 1; i >= 0; i--){ const s = S[i], m = s.m; if (!m.visible){ S.splice(i, 1); continue; } s.t += dt; let end = false;
    if (s.k === 'blade' || s.k === 'orb'){ heart(v1); v2.subVectors(v1, m.position); const d = v2.length(), sp = s.k === 'blade' ? 34 : 24; if (s.t > .1 || s.k === 'orb' && s.t > 0) s.v.lerp(v2.multiplyScalar(sp / (d || 1)), Math.min(1, dt * (6 + s.t * 16))); m.position.addScaledVector(s.v, dt); if (s.k === 'blade'){ m.rotation.set(s.tilt, Math.atan2(s.v.x, s.v.z), 0, 'YXZ'); m.material.uniforms.a.value = 1; if (Math.random() < .5) dots.add(m.position.x, m.position.y, m.position.z, 0, 0, 0, 0xc9f6ff, .3, .25); } else if (Math.random() < .5) dots.add(m.position.x, m.position.y, m.position.z, 0, -1, 0, 0x4fc3ff, .3, .35, 4);
      if (d < 1.1 || s.t > 2.2){ end = true; if (d < 1.1){ strike(s.k === 'blade' ? 1.7 : 1.1, s.k === 'blade' ? 4 : 2, { free:true, color:s.k === 'blade' ? 0xc9f6ff : 0x4fc3ff, breaks:s.k === 'orb' }); if (s.k === 'orb' && f.state !== 'ko'){ if (f.state !== 'held'){ clearTells(); f.state = 'held'; f.t = 2.6; f.vy = 0; f.pose = 'limp'; bubble.visible = true; sfx('water'); } } } } }
    else if (s.k === 'bolt'){ m.position.addScaledVector(s.v, dt); m.rotation.x += dt * 8; m.rotation.y += dt * 5; if (Math.random() < .8) dots.add(m.position.x, m.position.y, m.position.z, rand(-1, 1), 1, rand(-1, 1), 0xff6a1c, .6, .4);
      if (s.back){ if (heart(v1).distanceTo(m.position) < 1.5){ strike(5, 34, { big:true, color:0xff8a3a, breaks:true }); end = true; } } else { v1.copy(P.pos); v1.y += 1; if (v1.distanceTo(m.position) < 1.25){ const r = threat(m.position, true, true); if (r === 'parried'){ s.back = true; s.t = 0; heart(v1); s.v.copy(v1.sub(m.position).normalize().multiplyScalar(34)); } else if (r === 'hit'){ end = true; if (!C.on) return; } } } if (s.t > 2.4) end = true; if (end) dots.burst(m.position, 14, 0xff7a2a, 8, .35, 8); }
    else if (s.k === 'wave'){ s.r += (9.5 + V.k) * dt; m.scale.set(s.r, 1.05, s.r); m.material.uniforms.a.value = clamp((V.ARENA + 5 - s.r) / 4, 0, 1); const d = Math.hypot(P.pos.x - m.position.x, P.pos.z - m.position.z); if (!s.hit && Math.abs(d - s.r) < .6 && P.pos.y < a.y + .95){ s.hit = threat(m.position, false) !== 'missed'; if (!C.on) return; } if (s.r > V.ARENA + 5) end = true; }
    else if (s.k === 'mark'){ m.material.uniforms.t.value = clamp(s.t / .78, 0, 1); m.material.uniforms.a.value = 1; if (s.t > .78){ const q = columns.next(); q.position.copy(m.position); q.scale.set(1.9, .1, 1.9); C.shots.push({ k:'column', m:q, t:0 }); debris(m.position.x, a.y, m.position.z, 5, 9, .25); sfx('fire'); shake(.25); end = true; } }
    else if (s.k === 'column'){ const h = 8 * smooth(s.t / .14); m.scale.set(1.9, h + .1, 1.9); m.material.uniforms.a.value = clamp((.62 - s.t) / .25, 0, 1); if (Math.random() < .8) dots.add(m.position.x + rand(-1.5, 1.5), a.y + rand(0, h), m.position.z + rand(-1.5, 1.5), 0, 9, 0, 0xff6a1c, .7, .5); if (!s.hit && s.t < .42 && Math.hypot(P.pos.x - m.position.x, P.pos.z - m.position.z) < 2 && P.pos.y < a.y + h){ s.hit = threat(m.position, false) !== 'missed'; if (!C.on) return; } if (s.t > .62) end = true; }
    if (end){ m.visible = false; if (s.k === 'blade'){ m.userData.t = 9; m.userData.life = .1; } const at = S.indexOf(s); if (at >= 0) S.splice(at, 1); }
  }
}

// ---------------------------------------------------------------- every step
let wasHit = false, wasMed = false;
addEventListener('mousedown', e => { if (e.button === 0 && live() && document.pointerLockElement === renderer.domElement) C.buf = .28; });
function input(dt){
  const w = getWish(), g = mouseGrab || touchGrab, f = f3(); C.buf -= dt; C.nextT = (C.nextT || 0) - dt; if (C.nextT <= 0 && !C.act) C.next = 0; if (g) C.buf = Math.max(C.buf, wasHit ? .05 : .28); wasHit = g;
  const moving = w.lengthSq() > .01, parry = keys.KeyE || mouseFire || touchMed && !moving, ring = (keys.KeyC || touchMed && moving) && P.state === 'ground' && moving, stop = C.act && /special|finish|homing/.test(C.act.k);
  P.swingCd = .2; P.fireHold = 0; if (C.act && C.act.k === 'finish') return;
  if (dashPressed && !stop && !(C.act && C.act.k === 'dodge')){ dashPressed = false; sidestep(w); } dashPressed = false;
  if (parry && !stop && !(C.act && C.act.k === 'dodge')){ if (!C.guard){ C.guard = true; C.act = { k:'parry', t:0, y:P.pos.y }; P.state = 'clash'; P.home = null; P.vel.set(0, 0, 0); snd('swing'); } } else if (C.guard){ C.guard = false; if (C.act && C.act.k === 'parry') drop(); }
  if (keys.KeyC && P.state === 'air' && !C.act && P.pos.y > floor() + 1.6){ C.act = { k:'stomp', t:0 }; P.state = 'clash'; snd('swing'); }
  if (C.buf > 0 && !C.act && P.state !== 'home' && toHim(v1) < 34){ C.buf = 0; hitHim(); }
  ringStep(dt, ring && !C.act);
}
C.step = function(dt){                                                 // called by volcano.js after the normal movement
  const f = f3(), a = V.arena(); C.inv -= dt; C.ouch = (C.ouch || 0) - dt; C.sinceHit = (C.sinceHit || 0) + dt; if (C.sinceHit > 6 && C.hits){ C.hits = 0; C.flow = 0; } for (let i = 0; i < 4; i++) if (ecd[i] > 1.6) ecd[i] = 1.6;
  if (C.act){ if (C.act.k === 'parry'){ C.act.t += dt; lookHim(); P.vel.set(0, 0, 0); if (P.pos.y > floor()) P.pos.y = Math.max(floor(), P.pos.y - (C.act.t > .8 ? 12 : 1) * dt); } else doing(dt); if (!C.on) return; }
  else { if (P.state === 'ground'){ const cap = keys.KeyC || touchMed ? 19 : boostHeld() ? 20 : 14, s = hspd(); if (s > cap){ P.vel.x *= cap / s; P.vel.z *= cap / s; } } keepIn();
    // the homing attack, or falling onto him
    if ((P.state === 'home' || P.state === 'air' && P.vel.y < 0) && f.state !== 'ko'){ const d = toHim(v1), dy = P.pos.y - f.pos.y - f.y; if (d < 1.9 && dy > -.9 && dy < 3){ P.home = null; P.state = 'clash'; C.act = { k:'homing', t:0, dx:-v1.x, dz:-v1.z }; C.inv = Math.max(C.inv, .25); const ok = strike(5, 12, { color:0x9be7ff }); if (!ok) FUN.pop(heart(v2), 'BLOCKED', '#b79bff', 26); fxRing(v2.copy(P.pos).setY(P.pos.y + .6), 0x7fe9ff, 2, false); } }
    if (P.state === 'ground' && f.state !== 'ko'){ const d = toHim(v1); if (d < 1.1){ P.pos.x -= v1.x * (1.1 - d); P.pos.z -= v1.z * (1.1 - d); } } }
  if (f.state === 'ko'){ f.t -= dt; f.y += f.vy * dt; if (C.act && C.act.hit){ f.vy -= 13 * dt; f.pos.x += (f.kx || 0) * dt; f.pos.z += (f.kz || 0) * dt; } else f.vy = 0; } else { foeStep(dt); if (!C.on) return; }
  shotsStep(dt); if (!C.on) return; if (P.pos.y < a.y - .01 && P.state !== 'air'){ P.pos.y = a.y; }
};
// he and you, drawn: once per frame
function dress(dt){
  const f = f3(), A = C.act, parts = f.m.parts; shell.material.uniforms.h.value *= Math.max(0, 1 - dt * 9);
  his.to(f.hit > 0 && f.state === 'calm' ? 'ouch' : f.pose, Math.min(1, dt * (f.state === 'lunge' || f.pose === 'slash' || f.pose === 'smash' ? 30 : 13))); wear(parts, his.q, 1, f.state === 'ko' ? f.t * 5 : 0); if (C.intro) parts.head.rotation.x += .18 * Math.sin(C.intro * Math.PI / 1.5); const g = f.m.g; g.position.set(f.pos.x, f.pos.y + f.y + (f.state === 'calm' ? .10 + Math.sin(V.t * 2.4) * .06 : 0), f.pos.z); g.rotation.set(f.state === 'ko' ? f.t * 4 : 0, f.face, 0); if (f.state === 'tell'){ g.position.x += Math.sin(V.t * 71) * .025; }
  heart(v1); shell.visible = f.state === 'guard' || shell.material.uniforms.a.value > .02; shell.material.uniforms.a.value += ((f.state === 'guard' ? 1 : 0) - shell.material.uniforms.a.value) * Math.min(1, dt * 12); shell.position.copy(v1); shell.scale.setScalar(1.75); shell.rotation.y += dt * .6; if (bubble.visible){ bubble.position.copy(v1); bubble.scale.setScalar(1.85); }
  if (!dt) return wear(playerPose, mine.q, mine.w, 0); if (Math.random() < (f.rage ? .9 : .35)) dots.add(f.pos.x + rand(-.4, .4), f.pos.y + f.y + rand(.2, 2), f.pos.z + rand(-.4, .4), 0, rand(1, 3), 0, f.rage ? 0xff2838 : 0x6a2cff, rand(.3, .6), .6); if (C.flow > 0 && Math.random() < .9) dots.add(P.pos.x + rand(-.3, .3), P.pos.y + rand(.1, 1.7), P.pos.z + rand(-.3, .3), 0, rand(2, 4), 0, 0x3fc8ff, rand(.35, .7), .45);
  let name = null, spin = 0; if (A) name = A.k === 'strike' ? A.t < A.go ? 'dive' : STRING[A.i][0] : A.k === 'parry' ? 'block' : A.k === 'dodge' ? 'slip' : A.k === 'stomp' ? 'stomp' : A.k === 'homing' ? 'spin' : A.k === 'finish' ? A.t < .5 ? 'raise' : 'dive' : { air:'wheel', fire:'knee', earth:A.t < .56 ? 'raise' : 'smash', water:A.t < .18 ? 'pull' : 'sweep' }[A.e]; else if (C.ouch > 0) name = 'ouch'; else if (P.state === 'ground' && hspd() < .8) name = 'ready';
  if (A && A.k === 'strike' && A.i === 4 && A.t >= A.go) spin = smooth((A.t - A.go) / .2) * TAU; if (A && (A.k === 'homing' || A.e === 'air')) spin = C.spin; if (A && A.k === 'strike' && A.go < .06 && A.t < A.go) name = STRING[A.i][0];
  mine.w += ((name ? 1 : 0) - mine.w) * Math.min(1, dt * (name ? 30 : 10)); if (name) mine.to(name, Math.min(1, dt * 26)); if (mine.w > .02) wear(playerPose, mine.q, mine.w, spin);
}
const animBase = animHero; animHero = function(dt){ animBase(dt); if (!C.on || !V.on) return; dress(paused ? 0 : dt); if (!paused) fxStep(dt); draw(); };
const stepWas = step; step = function(dt){
  if (!live()) return stepWas(dt);
  if (C.intro){
    if (C.intro < 1.05 && C.intro + dt >= 1.05) snd('block');
    C.intro += dt;
    if (C.intro < 3 && !mouseGrab && !touchGrab && !mouseFire && !keys.KeyE && !keys.KeyC && !touchMed && P.jumpBuf <= 0) return;
    endIntro();
  }
  input(dt); const c = keys.KeyC, m = touchMed, e = keys.KeyE; keys.KeyC = touchMed = keys.KeyE = false; const jet = mouseFire, q = keys.KeyQ, two = keys.Digit2; mouseFire = keys.KeyQ = keys.Digit2 = false; stepWas(dt); keys.KeyC = c; touchMed = m; keys.KeyE = e; mouseFire = jet; keys.KeyQ = q; keys.Digit2 = two;
};
const castWas = castEl; castEl = function(i){ if (live()){ if (!paused){ endIntro(); C.cast(i); } return; } castWas(i); };
// the camera keeps both of you in the picture. Your own look around is kept for a moment
const camWas = updCamera; let side = .4;
updCamera = function(dt){
  if (!live()) return camWas(dt);
  if (C.intro) return summitCamera();
  const f = f3(), A = C.act, d = toHim(v1), close = clamp(1 - d / 9, 0, 1); cam.idle += dt; side += ((A && A.k === 'finish' ? 1.1 : .30 + close * .45) - side) * Math.min(1, dt * 2.5);
  if (cam.idle > .7){ const want = Math.atan2(-v1.x, -v1.z) + side, e = Math.atan2(Math.sin(want - cam.yaw), Math.cos(want - cam.yaw)); cam.yaw += e * Math.min(1, dt * (d < 1.5 ? .6 : 2.6)); cam.pitch += (.20 + close * .06 - cam.pitch) * Math.min(1, dt * 2); }
  const y = Math.max(floor(), (P.pos.y * .6 + (f.pos.y + Math.min(f.y, 3)) * .4)); const mid = f.state === 'ko' ? .2 : .42; v2.set(lerpK(P.pos.x, f.pos.x, mid), y + 1.25, lerpK(P.pos.z, f.pos.z, mid)); cam.tgt.lerp(v2, Math.min(1, dt * 9)); const D = 5.6 + d * .44, cp = Math.cos(cam.pitch);
  camera.position.set(cam.tgt.x + Math.sin(cam.yaw) * cp * D, Math.max(floor() + .5, cam.tgt.y + Math.sin(cam.pitch) * D), cam.tgt.z + Math.cos(cam.yaw) * cp * D); if (shakeA > 0){ if (!quietMotion.matches){ camera.position.x += rand(-1, 1) * shakeA * .16; camera.position.y += rand(-1, 1) * shakeA * .16; } shakeA = Math.max(0, shakeA - dt * 1.7); } camera.lookAt(cam.tgt); const fov = A && (A.k === 'finish' || A.e === 'fire') ? 60 : 66; camera.fov += (fov - camera.fov) * Math.min(1, dt * 5); camera.updateProjectionMatrix();
};
const hudWas = updHud; updHud = function(){ hudWas(); if (!live()) return; const f = f3(), T = TOUCH; $('sageLbl').textContent = 'ENERGY  ·  ' + Math.floor(SAGE.v) + (SAGE.v < 20 ? '  ·  hit him to refill' : ''); $('sage').classList.toggle('low', SAGE.v < 20);
  let p = f.warn === 'gold' ? (T ? 'PARRY!' : 'HOLD E: PARRY!') : f.warn === 'red' ? f.kind === 'wave' ? (T ? 'JUMP!' : 'SPACE: JUMP!') : 'GET OUT OF THE CIRCLES!' : f.state === 'guard' ? 'He blocks: earth, water or a ring break his guard' : f.state === 'stagger' ? 'HE IS OPEN: HIT HIM!' : ''; if (p){ promptEl.textContent = p; promptEl.style.opacity = 1; } };

// ---------------------------------------------------------------- a player who knows the buttons. slop 0..1 = slow and sloppy
C.bot = function(secs, slop, use = {}){
  let think = 0, m = {}, loop = 0, k = V.k; C.stats = {}; const off = () => { keys.KeyW = keys.KeyA = keys.KeyS = keys.KeyD = keys.KeyE = keys.KeyC = false; touchGrab = mouseGrab = false; }; const look = (x, z) => { cam.yaw = Math.atan2(-(x - P.pos.x), -(z - P.pos.z)); };
  let i = 0; for (; i < secs * 120 && V.phase === 'fight' && V.k === k && mode === 'play'; i++){
    const f = f3(), a = V.arena(), d = toHim(v1); think -= STEP; if (think <= 0){ think = .06 + slop * rand(.1, .42); m = { warn:f.warn, kind:f.kind, state:f.state, lost:Math.random() < slop * .22, t:f.t }; } off(); look(f.pos.x, f.pos.z);
    const wave = C.shots.find(s => s.k === 'wave' && !s.hit && s.r < Math.hypot(P.pos.x - s.m.position.x, P.pos.z - s.m.position.z) + .3 && Math.hypot(P.pos.x - s.m.position.x, P.pos.z - s.m.position.z) - s.r < 2.6 + slop * rand(-1.6, 1)), mark = C.shots.find(s => /mark|column/.test(s.k) && Math.hypot(P.pos.x - s.m.position.x, P.pos.z - s.m.position.z) < 2.5), bolt = C.shots.find(s => s.k === 'bolt' && !s.back && s.m.position.distanceTo(P.pos) < 7);
    if (loop > 0){ loop -= STEP; const an = Math.atan2(P.pos.x - f.pos.x, P.pos.z - f.pos.z) + .5; look(f.pos.x + Math.sin(an) * 4.2, f.pos.z + Math.cos(an) * 4.2); keys.KeyW = keys.KeyC = true; if (C.stats.rings !== C.rs) loop = 0; }
    else if (m.lost){ keys.KeyW = Math.random() < .5; }
    else if (wave){ if (P.state === 'ground') P.jumpBuf = .1; else if (C.act && C.act.k === 'strike') dashPressed = true; }
    else if (mark){ look(a.x, a.z); keys.KeyW = true; if (P.state === 'ground' && i % 60 === 0) dashPressed = true; else if (C.act && C.act.k === 'strike') dashPressed = true; }
    else if (m.warn === 'gold' || bolt){ keys.KeyE = true; }
    else if (m.warn === 'red'){ if (d < 5) keys.KeyS = true; }
    else if (use.elements !== false && SAGE.v > 45 && f.state !== 'ko' && !C.act && P.state === 'ground' && i % 40 === 0){ castEl(m.state === 'guard' ? 2 : (C.stats.hits || 0) % 4); }
    else if (use.ring !== false && m.state === 'stagger' && V.hearts < 3 && P.state === 'ground' && !C.act){ loop = 2.6; C.rs = C.stats.rings; }
    else if (m.state !== 'guard' || use.elements === false) touchGrab = true;
    if (i % 4 === 0){ const y = cam.yaw; updCamera(1 / 30); cam.yaw = y; P.homeTgt = homeTarget(); } step(STEP);
  }
  off(); return i / 120;
};
if (/clashtest/.test(HASH)) setTimeout(() => {
  const out = [], info = [], S = {}; const go = n => { for (let i = 0; i < n * 120 && V.phase === 'fight'; i++) step(STEP); }, fresh = k => { V.enter(k); V.cp = 5; V.stand(6); step(STEP); if (V.phase !== 'fight') out.push('no fight on path ' + (k + 1)); return f3(); }, quiet = f => { f.state = 'calm'; f.t = 1e6; f.warn = ''; f.poise = -1e6; C.shots.length = 0; };
  try {
    let f = fresh(0); quiet(f); if (ELS.length !== 4) out.push('not four elements'); // the string: six hits from across the rock
    { const h = f.hp; P.pos.set(V.arena().x + 11, floor(), V.arena().z); touchGrab = true; go(2.2); touchGrab = false; go(.5); if (C.hits < 6) out.push('the string gave ' + C.hits + ' hits'); if (h - f.hp < 18) out.push('the string took only ' + (h - f.hp).toFixed(1)); info.push('string ' + C.hits + ' hits ' + (h - f.hp).toFixed(0)); }
    for (let i = 0; i < 4; i++){ quiet(f); f.hp = f.max; SAGE.v = 100; ecd.fill(0); C.hits = 0; C.flow = 0; P.pos.set(V.arena().x + 8, floor(), V.arena().z + 3); P.state = 'ground'; const h = f.hp; castEl(i); go(2.6); if (SAGE.v > 99) out.push(ELS[i].id + ' costs nothing'); if (h - f.hp < 6) out.push(ELS[i].id + ' took ' + (h - f.hp).toFixed(1)); info.push(ELS[i].id + ' ' + (h - f.hp).toFixed(0)); if (P.state === 'clash') out.push(ELS[i].id + ' never ends'); }
    quiet(f); f.hp = f.max; f.st = 0; bubble.visible = false; f.y = 0; { const h = f.hp; P.pos.set(f.pos.x + 7, floor() + 4, f.pos.z); P.state = 'air'; P.plat = null; P.vel.set(0, 0, 0); cam.yaw = Math.atan2(7, 0); updCamera(1 / 60); const t = homeTarget(); if (!t) out.push('no homing target'); else { P.homeTgt = t; P.jumpBuf = .1; go(.8); if (f.hp >= h) out.push('the homing attack does nothing'); if (P.pos.y < floor() + .5 && P.state === 'ground') info.push('landed'); } }
    // guard: normal hits bounce off, earth breaks it. Parry turns his blow around, his rocks fly back at him
    quiet(f); f.state = 'guard'; f.t = 9; f.hp = f.max; C.flow = 0; C.next = 0; P.pos.set(f.pos.x + 3, floor(), f.pos.z); P.state = 'ground'; C.act = null; touchGrab = true; go(.5); touchGrab = false; if (f.hp < f.max - 3) out.push('his guard does not hold'); go(.3); f.state = 'guard'; f.t = 9; SAGE.v = 100; ecd.fill(0); castEl(2); go(1.2); if (f.state !== 'stagger') out.push('earth does not break the guard: ' + f.state);
    const hit = (kind, before) => { quiet(f); C.act = null; C.guard = false; C.inv = 0; P.vel.set(0, 0, 0); P.pos.set(V.arena().x + 5, floor(), V.arena().z); P.state = 'ground'; f.pos.set(V.arena().x, floor(), V.arena().z); f.y = 0; V.hearts = V.HEARTS; f.hp = f.max; f.n = PLAN[V.k].indexOf(kind); f.t = 0; f.poise = 0; for (let i = 0; i < 120 * 3 && !(V.hearts < V.HEARTS); i++){ if (f.state === 'after' || f.state === 'stagger') { if (!C.shots.length) break; } if (before) before(i); else { P.vel.x = P.vel.z = 0; } step(STEP); } keys.KeyE = false; const r = [V.hearts, f.hp, f.state]; go(.2); return r; };
    V.leave(); f = fresh(4); for (const kind of ['slash', 'wave', 'rocks', 'pillars']) if (hit(kind)[0] === V.HEARTS) out.push('standing still does not hurt: ' + kind); { const r = hit('slash', () => { keys.KeyE = true; }); if (r[0] < V.HEARTS || r[2] !== 'stagger') out.push('parry: ' + r); } { const r = hit('rocks', () => { keys.KeyE = true; }); if (r[0] < V.HEARTS || r[1] >= f.max) out.push('his rocks do not fly back: ' + r); } { const r = hit('wave', () => { keys.KeyE = true; }); if (r[0] === V.HEARTS) out.push('the ring of fire can be parried'); }
    // sidestep, ring, flow, out of hearts, the way back to the jungle keeps its prices
    quiet(f); C.act = null; C.inv = 0; P.pos.set(V.arena().x + 5, floor(), V.arena().z); P.state = 'ground'; dashPressed = true; step(STEP); go(.1); V.hearts = V.HEARTS; if (threat(f.pos, true) !== 'missed') out.push('a sidestep gets hit'); go(.5);
    { V.hearts = 2; f.pos.set(V.arena().x, floor(), V.arena().z); f.state = 'guard'; f.t = 99; const n = C.stats.rings || 0; P.pos.set(f.pos.x + 5, floor(), f.pos.z); P.state = 'ground'; let i = 0; for (; i < 120 * 5 && (C.stats.rings || 0) === n; i++){ const an = Math.atan2(P.pos.x - f.pos.x, P.pos.z - f.pos.z) + .4; cam.yaw = Math.atan2(-(f.pos.x + Math.sin(an) * 5 - P.pos.x), -(f.pos.z + Math.cos(an) * 5 - P.pos.z)); keys.KeyW = keys.KeyC = true; step(STEP); } keys.KeyW = keys.KeyC = false; if ((C.stats.rings || 0) === n) out.push('the ring never closes'); else if (V.hearts !== 3 || f.state !== 'stagger') out.push('the ring: hearts ' + V.hearts + ' ' + f.state); info.push('ring in ' + (i / 120).toFixed(1) + ' s'); }
    C.inv = 0; V.hearts = 1; C.hurt(f.pos); step(STEP); if (V.hearts !== V.HEARTS || V.phase !== 'fight' || f.hp !== f.max) out.push('no second try'); V.leave(); if (SAGE.cost.fire !== JUNGLE_COST.fire || document.body.classList.contains('clash') || root.visible) out.push('the fight stays on in the jungle');
    for (const [name, slop, use] of [['sharp', 0, {}], ['clumsy', 1, {}], ['only clicks and parries', .4, { elements:false, ring:false }]]){ const T = []; for (let k = 0; k < 5; k++){ fresh(k); let tries = 0; const s = C.bot(150, slop, use); if (V.phase === 'fight'){ out.push(name + ' never beats round ' + (k + 1) + ': ' + f3().hp.toFixed(0) + ' left, state ' + f3().state + ' / ' + P.state); V.leave(); break; } T.push(s.toFixed(0) + (C.stats.hurt ? ' (-' + C.stats.hurt + ')' : '')); V.leave(); } info.push(name + ': ' + T.join(', ') + ' s'); }
  } catch (e) { out.push('threw ' + e.stack.slice(0, 500)); }
  document.title = (out.length ? 'CLASH TEST FAIL ' + out.join('; ') : 'CLASH TEST PASS') + ' | ' + info.join(', ');
}, 80);
// #clashshot-<string|air|fire|earth|water|parry|ring|wave|lava|guard|end>-<round>-<seconds> = a still of the fight
if (/clashshot/.test(HASH)) setTimeout(() => { const w = HASH.split('-'), k = +w[2] || 0, s = +w[3] || .5; V.enter(k); V.cp = 5; V.stand(6); step(STEP); const f = f3(), frame = () => { step(STEP); step(STEP); animHero(1 / 60); updCamera(1 / 60); updAmbient(1 / 60); }; f.t = 1e6; P.pos.set(V.arena().x + 5, floor(), V.arena().z + 3); for (let i = 0; i < 40; i++) frame(); f.t = 1e6; const what = w[1]; SAGE.v = 100; if (what === 'string') touchGrab = true; else if (ELS.some(e => e.id === what)) castEl(ELS.findIndex(e => e.id === what)); else if (what === 'parry'){ f.n = 0; f.t = 0; keys.KeyE = true; } else if (what === 'wave'){ f.kind = 'wave'; f.state = 'tell'; f.t = 0; f.left = 1; } else if (what === 'lava'){ f.kind = 'pillars'; f.state = 'tell'; f.t = 0; f.left = 3; } else if (what === 'guard'){ f.state = 'guard'; f.t = 9; } else if (what === 'end'){ f.hp = 1; touchGrab = true; }
  for (let i = 0; i < s * 60; i++){ if (what === 'ring'){ const an = Math.atan2(P.pos.x - f.pos.x, P.pos.z - f.pos.z) + .4; cam.yaw = Math.atan2(-(f.pos.x + Math.sin(an) * 5 - P.pos.x), -(f.pos.z + Math.cos(an) * 5 - P.pos.z)); keys.KeyW = keys.KeyC = true; cam.idle = 0; } if (what === 'lava') P.vel.set(0, 0, 0); frame(); if (what === 'end' && C.act && C.act.k === 'finish') touchGrab = false; } paused = true; updHud(); $('pause').classList.remove('show'); $('toast').style.opacity = 0; }, 80);
})();

// THE HERO - Chase's body, shared by Ninja Wrld AND 514 (the designer 2026-12-02: "outside or inside they should look the exact same").
// Needs three r128 + GLTFLoader + SkeletonUtils + models/soldier.js loaded first, and a global `scene` at call time.
// Everything here is plain globals (classic script) so both pages call the same functions.
'use strict';
const HV = THREE.Vector3;
const H_own = m => { m.userData.own = true; return m; };
const H_std = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({color, roughness:.8, metalness:0}, o));
const H_basic = color => new THREE.MeshBasicMaterial({color});
// ---------- characters: one rigged, motion-captured human (Mixamo "Vanguard") ----------
// Every person is a clone with its own skeleton + AnimationMixer (Idle / Walk / Run clips). Crouch and the phone pose
// are layered on top by bending bones after the mixer runs. Chase = same body darkened, visor off, locs + gold chain
// bolted onto his head and chest bones.
let MODEL = null;
function loadModel(){
  return new Promise((ok, fail) => new THREE.GLTFLoader().load(window.SOLDIER_GLB, g => {
    g.scene.traverse(o => { if (o.isMesh) o.geometry.userData.shared = true; });
    MODEL = g; if (sculpted('chase')) shortLegs(g); ok();
  }, undefined, fail));
}
const LEG_K = 0.88;      // leg length factor (legs were too long relative to the torso)
// The clips carry their own bone sizes, so the only honest way to shorten a leg is in the clips: knee and ankle sit closer to the hip.
// (Before 2026-12-30 the clips undid the shorter legs and only the lowering was left: every foot stood 10 cm inside the floor.)
let LEG_DROP = 0;
function shortLegs(g){
  const own = /(Left|Right)(Leg|Foot)$/;
  g.scene.traverse(o => { if (own.test(o.name)) o.position.multiplyScalar(LEG_K); });
  for (const c of g.animations) for (const t of c.tracks) if (/(Left|Right)(Leg|Foot)\.position$/.test(t.name)) for (let i = 0; i < t.values.length; i++) t.values[i] *= LEG_K;
  LEG_DROP = 0.104;
}
function makeHuman(){
  const g = new THREE.Group(), inner = THREE.SkeletonUtils.clone(MODEL.scene); inner.rotation.y = Math.PI; g.add(inner);
  const bones = {}, meshes = {};
  inner.traverse(o => {
    if (o.isBone || /^mixamorig/.test(o.name)) bones[o.name.replace(/^mixamorig:?/, '')] = o;
    if (o.isMesh){ o.frustumCulled = false; o.castShadow = true;
      const visor = /visor/i.test(o.name);
      o.material = H_own(visor ? o.material.clone() : toon({skinning:true, map:o.material.map, color:o.material.color}));
      meshes[visor ? 'visor' : 'body'] = o; }
  });
  // body proportions (Notion 2026-11-30: legs too long for the torso): shorten the thighs 12% along the bone
  // (shins and feet follow), then lower the whole body by exactly what the feet lifted, so they stay on the floor.
  // The lowering sits on its own wrapper group because crouching rewrites inner.position.y every frame.
  const legFix = new THREE.Group(); g.remove(inner); legFix.add(inner); g.add(legFix);
  const footY = () => { g.updateMatrixWorld(true); const p = new THREE.Vector3(); bones.LeftFoot.getWorldPosition(p); return p.y; };
  if (LEG_DROP) legFix.position.y = -LEG_DROP;
  else if (bones.LeftUpLeg && bones.RightUpLeg && bones.LeftFoot){
    const before = footY();
    for (const s of ['Left', 'Right']) bones[s + 'UpLeg'].scale.y *= LEG_K;
    legFix.position.y -= footY() - before;
  }
  const mixer = new THREE.AnimationMixer(inner), acts = {};
  for (const clip of MODEL.animations) acts[clip.name] = mixer.clipAction(clip);
  acts.Idle.play();
  return {g, inner, bones, meshes, mixer, acts, cur:'Idle', crouchK:0};
}
function play(h, name, ts=1){
  if (h.cur !== name){ h.acts[h.cur].fadeOut(0.22); h.acts[name].reset().setEffectiveWeight(1).fadeIn(0.22).play(); h.cur = name; }
  h.acts[name].timeScale = ts;
}
function bend(b, x, y=0, z=0){ if (!b) return; if (x) b.rotateX(x); if (y) b.rotateY(y); if (z) b.rotateZ(z); }
const CROUCH = {hip:-1.0, knee:1.9, foot:-0.5, spine:0.3};
const PHONE = {arm:[0.9, 0, 0], fore:[0, 0, 0], foreBend:1.6};
// after mixer.update: knees bent, hips dropped (k = 0..1)
function crouchPose(h, k){
  h.inner.position.y = -0.36*k;
  if (k <= 0.001) return;
  for (const s of ['Left', 'Right']){ bend(h.bones[s + 'UpLeg'], CROUCH.hip*k); bend(h.bones[s + 'Leg'], CROUCH.knee*k); bend(h.bones[s + 'Foot'], CROUCH.foot*k); }
  bend(h.bones.Spine, CROUCH.spine*k);
}
function phonePose(h){
  bend(h.bones.RightArm, PHONE.arm[0], PHONE.arm[1], PHONE.arm[2]);
  bend(h.bones.RightForeArm, PHONE.fore[0], PHONE.fore[1], PHONE.fore[2] + PHONE.foreBend);
}
function attach(bone, obj){                // add obj to a bone, sized in metres (the rig's bones live in centimetres)
  bone.add(obj); obj.updateMatrixWorld(true);
  const ws = new HV(); bone.getWorldScale(ws); obj.scale.multiplyScalar(1/ws.x); return obj;
}
// Chase's own body: shaped tubes + a face-painted head built in the rig's bind pose and SKINNED to the mocap skeleton
// (each ring weighted to its bone, blended across joints). One SkinnedMesh per fabric, each with a painted colour map
// and a bump (normal) map, so the jacket reads as quilted nylon, the jeans as denim, the boots as nubuck.
const OUTFIT = {skin:0x4a2c1d, hoodie:0x8d9099, puffer:0x15161a, denim:0x1f3152, boot:0x9a6a30};
// ---- procedural fabric textures (colour map + normal map made from a height map) ----
function heightToNormal(hc, strength){
  const w = hc.width, h = hc.height, src = hc.getContext('2d').getImageData(0, 0, w, h).data;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), out = g.createImageData(w, h);
  const H = (x, y) => src[(((y + h) % h)*w + ((x + w) % w))*4]/255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++){
    const dx = (H(x+1, y) - H(x-1, y))*strength, dy = (H(x, y+1) - H(x, y-1))*strength, l = Math.hypot(dx, dy, 1), i = (y*w + x)*4;
    out.data[i] = (-dx/l*0.5 + 0.5)*255; out.data[i+1] = (dy/l*0.5 + 0.5)*255; out.data[i+2] = (1/l*0.5 + 0.5)*255; out.data[i+3] = 255;
  }
  g.putImageData(out, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function fabric(size, paint, bump, strength){
  const mk = f => { const c = document.createElement('canvas'); c.width = c.height = size; f(c.getContext('2d'), size); return c; };
  const map = new THREE.CanvasTexture(mk(paint)); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8;
  map.encoding = THREE.sRGBEncoding;
  return {map, normalMap:heightToNormal(mk(bump), strength)};
}
const noise = (g, s, n, a, col) => { for (let i = 0; i < n; i++){ g.fillStyle = `rgba(${col},${Math.random()*a})`; g.fillRect(Math.random()*s, Math.random()*s, 1 + Math.random()*2, 1 + Math.random()*2); } };
let FABRIC = null;
function makeFabrics(){
  if (FABRIC) return FABRIC;
  const puffer = fabric(256, (g, s) => {            // 4 quilted channels per tile, darker toward each stitch line
    for (let b = 0; b < 4; b++){ const gr = g.createLinearGradient(0, b*64, 0, b*64 + 64);
      gr.addColorStop(0, '#0b0c0f'); gr.addColorStop(.18, '#1d1f25'); gr.addColorStop(.45, '#2a2d35'); gr.addColorStop(.8, '#191b20'); gr.addColorStop(1, '#0b0c0f');
      g.fillStyle = gr; g.fillRect(0, b*64, s, 64); }
    g.fillStyle = 'rgba(255,255,255,.05)'; for (let b = 0; b < 4; b++) for (let x = 0; x < s; x += 8) g.fillRect(x, b*64 + 1, 4, 1);
    noise(g, s, 1500, .05, '255,255,255');
  }, (g, s) => {
    for (let b = 0; b < 4; b++) for (let y = 0; y < 64; y++){ const v = Math.sin(y/64*Math.PI); g.fillStyle = `rgb(${v*255|0},${v*255|0},${v*255|0})`; g.fillRect(0, b*64 + y, s, 1); }
  }, 2.2);
  const denim = fabric(256, (g, s) => {
    g.fillStyle = '#1e2f4e'; g.fillRect(0, 0, s, s);
    for (let i = -s; i < s*2; i += 3){ g.strokeStyle = i % 2 ? 'rgba(120,150,200,.12)' : 'rgba(0,0,0,.18)'; g.beginPath(); g.moveTo(i, 0); g.lineTo(i + s*0.6, s); g.stroke(); }
    noise(g, s, 4000, .12, '170,190,230');
  }, (g, s) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, s, s);
    for (let i = -s; i < s*2; i += 3){ g.strokeStyle = i % 2 ? '#a0a0a0' : '#606060'; g.beginPath(); g.moveTo(i, 0); g.lineTo(i + s*0.6, s); g.stroke(); }
  }, 1.4);
  const boot = fabric(128, (g, s) => { g.fillStyle = '#9a6a30'; g.fillRect(0, 0, s, s); noise(g, s, 2500, .12, '60,35,10'); noise(g, s, 800, .1, '255,220,160');
    g.strokeStyle = 'rgba(60,35,10,.6)'; g.setLineDash([3, 3]); g.strokeRect(6, 6, s - 12, s - 12); },
    (g, s) => { g.fillStyle = '#808080'; g.fillRect(0, 0, s, s); noise(g, s, 3000, .5, '255,255,255'); g.strokeStyle = '#303030'; g.setLineDash([3, 3]); g.strokeRect(6, 6, s - 12, s - 12); }, 1.0);
  const white = fabric(128, (g, s) => { g.fillStyle = '#eeeeee'; g.fillRect(0, 0, s, s); noise(g, s, 1500, .08, '0,0,0'); g.strokeStyle = 'rgba(0,0,0,.15)'; g.strokeRect(4, 4, s - 8, s - 8); },
    (g, s) => { g.fillStyle = '#808080'; g.fillRect(0, 0, s, s); noise(g, s, 1500, .3, '255,255,255'); }, 0.6);
  const fleece = fabric(128, (g, s) => { g.fillStyle = '#c4c7cf'; g.fillRect(0, 0, s, s); noise(g, s, 3000, .15, '40,40,50'); noise(g, s, 1000, .12, '255,255,255'); },
    (g, s) => { g.fillStyle = '#808080'; g.fillRect(0, 0, s, s); noise(g, s, 4000, .6, '255,255,255'); }, 0.8);
  const skin = fabric(128, (g, s) => { g.fillStyle = '#4a2c1d'; g.fillRect(0, 0, s, s); noise(g, s, 2000, .08, '20,8,4'); noise(g, s, 600, .05, '255,190,150'); },
    (g, s) => { g.fillStyle = '#808080'; g.fillRect(0, 0, s, s); noise(g, s, 2500, .3, '255,255,255'); }, 0.4);
  const rash = fabric(128, (g, s) => { g.fillStyle = '#e6e6ea'; g.fillRect(0, 0, s, s); g.fillStyle = 'rgba(0,0,0,.06)'; for (let y = 0; y < s; y += 4) g.fillRect(0, y, s, 1); noise(g, s, 900, .05, '0,0,0'); },
    (g, s) => { g.fillStyle = '#808080'; g.fillRect(0, 0, s, s); }, 0.2);
  const face = paintFace(false), faceClosed = paintFace(true);
  return FABRIC = {puffer, denim, boot, fleece, white, rash, skin, face, faceClosed};
}
// (Notion 2026-12-10) MMA fighter, fully clothed: rash guard, fight shorts over leggings, open-finger gloves, wraps, headband
const CHASE_STYLE = {fighter:true, top:'rash', legs:'rash', feet:'rash', collar:'rash', quilt:false, tint:{top:0x22345c, collar:0x157a92, legs:0x1b1e26, skin:0xc79a86, sole:0xe8e8ea, tights:0x141a2c, wrap:0xd9d2c4, glove:0x23262e, feet:0x4a5264}, boost:{}};
// the face, painted for the head's spherical UVs (face centred at u = 0.25). closed = meditation: shut lids, lashes, calm brows
function paintFace(closed){
  const fc = document.createElement('canvas'); fc.width = 2048; fc.height = 1024; const f = fc.getContext('2d'); f.scale(2, 2);   // drawn in 1024x512 units, stored at 2x
  let seed = 7; const rnd = () => (seed = (seed*16807) % 2147483647)/2147483647;      // same stubble on both faces
  f.fillStyle = '#5c3726'; f.fillRect(0, 0, 1024, 512);   // warmer, a touch lighter so the face reads under toon shading
  for (let i = 0; i < 9000; i++){ f.fillStyle = `rgba(20,8,4,${rnd()*.06})`; f.fillRect(rnd()*1024, rnd()*512, 1 + rnd()*2, 1 + rnd()*2); }
  const X = u => u*1024, Y = v => v*512, cx = X(0.25);
  const shade = (x, y, rx, ry, col) => { const gr = f.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry)); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); f.save(); f.translate(x, y); f.scale(rx/Math.max(rx, ry), ry/Math.max(rx, ry)); f.translate(-x, -y); f.fillStyle = gr; f.beginPath(); f.arc(x, y, Math.max(rx, ry), 0, Math.PI*2); f.fill(); f.restore(); };
  shade(cx, Y(0.47), 70, 34, 'rgba(20,8,4,.35)');                         // brow ridge / eye sockets
  shade(cx - 70, Y(0.56), 40, 30, 'rgba(255,190,150,.06)'); shade(cx + 70, Y(0.56), 40, 30, 'rgba(255,190,150,.06)');   // cheekbone highlights
  for (const sd of [-1, 1]){
    const ex = cx + sd*X(0.047), ey = Y(0.47);
    f.save(); f.translate(ex, ey); f.scale(1.45, 1.45); f.translate(-ex, -ey);
    if (closed){
      shade(ex, ey - 2, 20, 9, 'rgba(25,10,5,.35)');                                                         // lid crease shadow
      f.strokeStyle = '#120804'; f.lineWidth = 3.2; f.beginPath(); f.ellipse(ex, ey - 2, 16, 6, 0, Math.PI*0.08, Math.PI*0.92); f.stroke();   // shut lid line
      f.lineWidth = 1.4; for (let k = -3; k <= 3; k++){ const lx = ex + k*4.2; f.beginPath(); f.moveTo(lx, ey + 3.5 - Math.abs(k)*0.4); f.lineTo(lx + sd*0.6 + k*0.4, ey + 6.5 - Math.abs(k)*0.3); f.stroke(); }  // lashes
    } else {
      // Taper the outside corner into the upper line. Use the same contour
      // as the iris mask, so the off-centre pupil always sits inside the eye.
      const lid = () => {
        f.beginPath(); f.moveTo(ex-sd*21,ey+3);
        f.bezierCurveTo(ex-sd*11,ey-11,ex+sd*5,ey-14,ex+sd*23,ey-6);
        f.quadraticCurveTo(ex+sd*13,ey+17,ex-sd*21,ey+3); f.closePath();
      };
      f.fillStyle = '#fff4e5'; lid(); f.fill();
      shade(ex, ey - 6, 22, 7, 'rgba(60,40,40,.45)');                                                        // upper lid casts a shadow on the white
      const ix = ex - sd*2, iy = ey + 1;
      f.save(); lid(); f.clip();
      const ig = f.createRadialGradient(ix, iy + 3, 1, ix, iy, 11); ig.addColorStop(0, '#c98a3a'); ig.addColorStop(0.45, '#7a4318'); ig.addColorStop(0.85, '#3a1c0a'); ig.addColorStop(1, '#100604');
      f.fillStyle = ig; f.beginPath(); f.ellipse(ix, iy, 9.5, 11, 0, 0, Math.PI*2); f.fill();                // warm amber-brown iris
      f.strokeStyle = 'rgba(230,170,90,.35)'; f.lineWidth = 0.7;
      for (let k = 0; k < 28; k++){ const a = k/28*Math.PI*2; f.beginPath(); f.moveTo(ix + Math.cos(a)*4.6, iy + Math.sin(a)*5.4); f.lineTo(ix + Math.cos(a)*8.6, iy + Math.sin(a)*10); f.stroke(); }   // striations
      f.strokeStyle = '#0c0503'; f.lineWidth = 1.4; f.beginPath(); f.ellipse(ix, iy, 9.3, 10.8, 0, 0, Math.PI*2); f.stroke();   // limbal ring
      f.fillStyle = '#050302'; f.beginPath(); f.ellipse(ix, iy + 0.5, 4.2, 5.2, 0, 0, Math.PI*2); f.fill();   // pupil
      f.fillStyle = 'rgba(0,0,0,.35)'; f.fillRect(ex - 24, ey - 12, 48, 7);                                   // lid shadow over the iris top
      f.restore();
      f.fillStyle = '#ffffff'; f.beginPath(); f.arc(ex - sd*2 - 3.5, ey - 3.5, 3.2, 0, Math.PI*2); f.fill();      // anime highlights
      f.beginPath(); f.arc(ex - sd*2 + 3, ey + 4.5, 1.4, 0, Math.PI*2); f.fill();
      f.fillStyle = '#160c1c'; f.beginPath(); f.moveTo(ex-sd*22,ey+4);
      f.bezierCurveTo(ex-sd*14,ey-13,ex+sd*4,ey-16,ex+sd*22,ey-10);
      f.lineTo(ex+sd*28,ey-12); f.lineTo(ex+sd*22,ey-4);
      f.quadraticCurveTo(ex,ey-16,ex-sd*22,ey+4); f.fill();
      f.strokeStyle='#261119'; f.lineWidth=1.4; f.beginPath();
      f.moveTo(ex+sd*22,ey-4); f.quadraticCurveTo(ex+sd*13,ey+12,ex,ey+8); f.stroke();
      shade(ex,ey+13,16,2,'rgba(249,163,104,.34)');
    }
    const by = closed ? 2 : 0;                                              // brows relax down a touch when calm
    const bx = ex + sd*2, bt = ey - 22 + by;                                  // strong angled brows
    f.fillStyle = '#0d0603'; f.beginPath(); f.moveTo(bx - sd*24, bt + 4 - sd*0); f.quadraticCurveTo(bx, bt - 4, bx + sd*22, bt + (closed ? 2 : -2)); f.lineTo(bx + sd*22, bt + (closed ? 7 : 4)); f.quadraticCurveTo(bx, bt + 3, bx - sd*24, bt + 10); f.fill();
    f.restore();
  }
  f.strokeStyle = 'rgba(15,6,3,.7)'; f.lineWidth = 3; f.lineCap = 'round';                       // anime nose: one small shadow stroke
  f.beginPath(); f.moveTo(cx + 4, Y(0.565)); f.quadraticCurveTo(cx + 8, Y(0.6), cx - 2, Y(0.612)); f.stroke();
  f.fillStyle = 'rgba(20,6,4,.35)'; f.beginPath(); f.ellipse(cx - 9, Y(0.598), 6, 3, 0, 0, Math.PI*2); f.ellipse(cx + 9, Y(0.598), 6, 3, 0, 0, Math.PI*2); f.fill();   // nostril shadows
  const ly = Y(0.678);                                                    // lips: full, plum-brown, with a highlight on the lower one
  f.fillStyle = '#4a2224'; f.beginPath(); f.moveTo(cx - 30, ly); f.quadraticCurveTo(cx - 14, ly - 10, cx, ly - 5); f.quadraticCurveTo(cx + 14, ly - 10, cx + 30, ly); f.quadraticCurveTo(cx, ly + 3, cx - 30, ly); f.fill();
  f.fillStyle = '#5e2c2a'; f.beginPath(); f.moveTo(cx - 28, ly + 1); f.quadraticCurveTo(cx, ly + 20, cx + 28, ly + 1); f.quadraticCurveTo(cx, ly + 4, cx - 28, ly + 1); f.fill();
  f.fillStyle = 'rgba(255,200,180,.18)'; f.beginPath(); f.ellipse(cx + 2, ly + 9, 10, 3, 0, 0, Math.PI*2); f.fill();
  f.strokeStyle = '#140805'; f.lineWidth = 2.6; f.beginPath(); f.moveTo(cx - 30, ly); f.quadraticCurveTo(cx, ly + 4, cx + 30, ly); f.stroke();   // mouth line
  for (let i = 0; i < 2600; i++){                                       // short beard + moustache, stubble texture
    const a = rnd()*Math.PI*2, r = rnd();
    const x = cx + Math.cos(a)*X(0.035)*Math.sqrt(r), y = Y(0.755) + Math.sin(a)*Y(0.055)*Math.sqrt(r);
    if (y < Y(0.6) || (Math.abs(x - cx) < 30 && y > Y(0.66) && y < Y(0.7))) continue;
    f.fillStyle = `rgba(12,6,3,${0.35 + rnd()*0.5})`; f.fillRect(x, y, 1.5, 2.5);
  }
  for (let i = 0; i < 350; i++){ const x = cx + (rnd() - .5)*52, y = Y(0.637) + rnd()*8; f.fillStyle = 'rgba(12,6,3,.6)'; f.fillRect(x, y, 1.5, 2); }
  f.fillStyle = '#140b06'; f.fillRect(0, 0, 1024, Y(0.3)); for (let x = 0; x < 1024; x += 2) f.fillRect(x, Y(0.3), 2, rnd()*10);   // hairline
  const t = new THREE.CanvasTexture(fc); t.encoding=THREE.sRGBEncoding;t.anisotropy = 8; return t;
}
// ---------- Kurama-style chakra cloak: two shells over his whole silhouette, skinned to the same skeleton ----------
// inner = a glowing skin hugging the body; outer = flames licking upward. power 0..1 builds with the sage energy.
const CHAKRA_U = {time:{value:0}, power:{value:0}};
function chakraMaterial(inflate, rise, alpha, freq, skinned = true){
  return new THREE.ShaderMaterial({
    skinning:skinned, transparent:true, depthWrite:false,
    uniforms:{time:CHAKRA_U.time, power:CHAKRA_U.power, inflate:{value:inflate}, rise:{value:rise}, alpha:{value:alpha}, freq:{value:freq}},
    vertexShader:`
      #include <common>
      #include <skinning_pars_vertex>
      uniform float time, inflate, rise, power, freq; attribute vec3 aWhat; varying float vFace;
      varying vec3 vN; varying vec3 vView; varying vec3 vW; varying float vUp;
      void main(){
        #include <skinbase_vertex>
        #include <beginnormal_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vec4 wp = modelMatrix * vec4(transformed, 1.0);
        vec3 wn = normalize(mat3(modelMatrix) * objectNormal);
        float n = sin(wp.y*freq - time*6.0 + wp.x*7.0)*0.5 + sin(wp.y*freq*0.6 - time*4.3 + wp.z*9.0)*0.5;
        float pw = smoothstep(0.0, 1.0, power);
        wp.xyz += wn * inflate * (0.75 + 0.35*n) * pw;
        float lick = max(0.0, wn.y*0.6 + 0.4) * (0.5 + 0.5*n);
        wp.y += lick * rise * pw;
        wp.xz += wn.xz * rise * 0.25 * (0.5 + 0.5*sin(time*3.0 + wp.y*12.0)) * pw;
        vFace = aWhat.x == 1. || aWhat.x == 2. || aWhat.x == 8. ? .30 : aWhat.x == 3. ? .34 : 1.; vW = wp.xyz; vN = wn; vView = normalize(cameraPosition - wp.xyz); vUp = lick;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader:`
      uniform float time, alpha, power; varying float vFace;
      varying vec3 vN; varying vec3 vView; varying vec3 vW; varying float vUp;
      void main(){
        float fr = pow(1.0 - abs(dot(normalize(vN), vView)), 1.6);
        float f1 = sin(vW.y*16.0 - time*9.0 + sin(vW.x*11.0 + time*1.7)*2.0)*0.5 + 0.5;
        float f2 = sin(vW.y*9.0 - time*5.0 + vW.z*13.0)*0.5 + 0.5;
        float flick = 0.45 + 0.55*f1*f2;
        float a = (fr*fr*1.05 + 0.05) * vFace * flick * alpha * smoothstep(0.0, 1.0, power);
        vec3 deep = vec3(0.95, 0.22, 0.0), hot = vec3(1.0, 0.62, 0.08), core = vec3(1.0, 0.92, 0.55);
        vec3 c = mix(deep, hot, fr);
        c = mix(c, core, pow(f1*fr, 3.0));
        gl_FragColor = vec4(pow(c, vec3(2.2)) * 1.5, clamp(a, 0.0, 0.95));
      }`,
  });
}
function addChakraCloak(h){
  const inner = chakraMaterial(0.02, 0.025, 0.85, 9.0), outer = chakraMaterial(0.085, 0.26, 0.62, 6.0);
  h.cloak = [];
  for (const m of h.shell ? [h.shell] : h.outfit) for (const [mat, ord] of [[inner, 5], [outer, 6]]){
    const c = new THREE.SkinnedMesh(m.geometry, mat);
    c.position.copy(m.position); c.quaternion.copy(m.quaternion); c.scale.copy(m.scale);
    c.frustumCulled = false; c.renderOrder = ord; c.visible = false;
    m.parent.add(c); c.bind(m.skeleton, m.bindMatrix); h.cloak.push(c);
  }
}
// Three painted values on the key-light side, with the arena lights and
// skinned shadow maps preserved. Filter at the pixel footprint so moving
// sleeves and small faces don't flicker between bands.
const H_RIM = {rimCol:{value:new THREE.Color(0x79bada)}, rimK:{value:0.085}};
const toon = (o, part='cloth') => {
  const m = new THREE.MeshStandardMaterial(Object.assign({roughness:.76},o));
  const skin = part==='face'||part==='skin';
  m.onBeforeCompile = sh => {
    sh.uniforms.rimCol = H_RIM.rimCol; sh.uniforms.rimK = H_RIM.rimK;
    sh.uniforms.inkSurface = {value:new THREE.Vector3(skin?1:0, part==='hair'?1:0, part==='gold'?1:0)};
    sh.fragmentShader = 'uniform vec3 rimCol, inkSurface; uniform float rimK;\n' + sh.fragmentShader.replace('#include <tonemapping_fragment>',`
      vec3 eyeDir = normalize(vViewPosition);
      vec3 keyDir = normalize(vec3(.45,.75,.55));
      #if NUM_DIR_LIGHTS > 0
        keyDir = directionalLights[0].direction;
      #endif
      float skinK = inkSurface.x, hairK = inkSurface.y, metalK = inkSurface.z;
      float keySide = dot(normal, keyDir);
      float penumbra = clamp(fwidth(keySide)*.85,.032,.24) + skinK*.05;
      float core = smoothstep(.14-penumbra,.14+penumbra,keySide);
      float plane = smoothstep(.70-penumbra,.70+penumbra,keySide);
      vec3 albedo = diffuseColor.rgb;
      vec3 shadowInk = mix(vec3(.52,.56,.78),vec3(.86,.55,.53),skinK);
      vec3 band = mix(shadowInk,vec3(1.09,1.02,.94),core) + plane*vec3(.29,.245,.18);
      vec3 diffuseLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
      vec3 lit = mix(diffuseLight, albedo*band, .52 + .12*skinK);
      float edge = 1.0-clamp(dot(normal,eyeDir),0.,1.);
      float lip = smoothstep(.49,.76,edge)*smoothstep(-.32,.55,normal.y-normal.x*.38);
      vec3 rim = rimCol * rimK * lip * mix(.94,.32,skinK);
      float shine = dot(normal, normalize(keyDir+eyeDir+vec3(.00001)));
      float streak = smoothstep(.82,.91,shine)*(1.0-smoothstep(.945,.99,shine));
      vec3 spec = (reflectedLight.directSpecular+reflectedLight.indirectSpecular)*mix(.66,.24,skinK);
      spec += vec3(.070,.044,.039)*hairK*streak;
      spec += vec3(.72,.53,.20)*metalK*smoothstep(.89,.94,shine);
      gl_FragColor.rgb = lit + rim + spec + totalEmissiveRadiance;
      #include <tonemapping_fragment>`);
  };
  m.customProgramCacheKey = () => 'hero-ink-v2';
  return m;
};
const OUTLINE = new THREE.ShaderMaterial({
  skinning:true, side:THREE.BackSide, uniforms:{w:{value:0.0017}},
  vertexShader:`
    #include <common>
    #include <skinning_pars_vertex>
    uniform float w;
    void main(){
      #include <skinbase_vertex>
      #include <beginnormal_vertex>
      #include <skinnormal_vertex>
      #include <begin_vertex>
      #include <skinning_vertex>
      vec4 vp = modelViewMatrix * vec4(transformed, 1.0);
      float width = clamp(w * (-vp.z) / projectionMatrix[1][1], .00072, .0041);
      vp.xyz += normalize(normalMatrix * objectNormal) * width;
      gl_Position = projectionMatrix * vp;
    }`,
  fragmentShader:`void main(){ gl_FragColor = vec4(0.063, 0.044, 0.097, 1.0); }`,
});
function addOutlines(meshes){
  for (const m of meshes){
    if (!m.isSkinnedMesh) continue;
    const o = new THREE.SkinnedMesh(m.geometry, OUTLINE);
    o.position.copy(m.position); o.quaternion.copy(m.quaternion); o.scale.copy(m.scale); o.frustumCulled = false;
    m.parent.add(o); o.bind(m.skeleton, m.bindMatrix);
  }
}
const HEAD_SCALE = 1.12;
// OUTFITS (Ninja Wrld Season track): colourways of the same streetwear - never a different character.
// The chosen one lives in localStorage 'nw_skin', so the SAME Chase walks out into 514 in it.
const CHASE_SKINS = {
  nord:   {name:'NORD',      top:0x22345c, collar:0x157a92},
  sunset: {name:'SUNSET',    top:0xe0742a, collar:0xf3dcbc, boost:2.6},
  forest: {name:'FOREST',    top:0x5e6b3a, collar:0xcdbf92, boost:2.2},
  royal:  {name:'ROYAL',     top:0x2f5fd0, collar:0xdce6ff, boost:2.1},
  arctic: {name:'ARCTIC',    top:0xdfe6ee, collar:0xa9b6c4, legs:0x56648a, boost:3.2},
  crimson:{name:'CRIMSON',   top:0xb8282e, collar:0x2b2b30, boost:2.3},
  gold:   {name:'GOLD RUSH', top:0xe8ac2c, collar:0x4a2e18, legs:0x34343c, boost:2.6},
  // battle pass colourways (pass.js): looks only
  neon:   {name:'NEON NIGHT',  top:0x14161f, collar:0x2ee6ff, legs:0x14161f, glow:0x06303a},
  sakura: {name:'SAKURA',      top:0xc23a74, collar:0xffb3d0, legs:0x3a2a38, boost:2.2},
  storm:  {name:'STORM',       top:0x3a3fd0, collar:0xfff07a, legs:0x20264a, glow:0x101a55, boost:2},
  venom:  {name:'VENOM',       top:0x1d2b1c, collar:0x9fef00, legs:0x141a14, glow:0x1b3a00},
  ember:  {name:'EMBER',       top:0x3a0f0c, collar:0xff7a2a, legs:0x1c1210, glow:0x551400},
  phantom:{name:'PHANTOM',     top:0xe9ecf5, collar:0x8a7bff, legs:0xe9ecf5, glow:0x15123a, boost:3},
  mogul:  {name:'GOLD STANDARD', top:0x101014, collar:0xffc93a, legs:0xd9a21f, glow:0x2a1c00},
};
function chaseStyle(id){
  if (id === undefined){ try { id = JSON.parse(localStorage.getItem('nw_skin') || '"nord"'); } catch (e) { id = 'nord'; } }
  if (!CHASE_SKINS[id]) id = 'nord';
  const k = CHASE_SKINS[id], tint = {...CHASE_STYLE.tint, top:k.top, collar:k.collar};
  if (k.legs !== undefined) tint.legs = k.legs;
  return {...CHASE_STYLE, skin:id, tint, boost:CHASE_STYLE.fighter ? {} : {top:k.boost || 1.0}};
}
// recolour a built Chase in place (no rebuild): top, collar and jeans only
function restyleChase(h, id){
  const st = chaseStyle(id), T = st.tint;
  if (h.wear){ h.wear(CHASE_DYES[st.skin]); h.skin = st.skin; return; }
  for (const m of h.outfit || []){ const p = m.userData.part;
    if (p !== 'top' && p !== 'collar' && p !== 'legs') continue;
    m.material.color.setHex(T[p] !== undefined ? T[p] : 0xffffff);
    if (st.boost[p]) m.material.color.multiplyScalar(st.boost[p]);
    if (m.material.emissive) m.material.emissive.setHex(p !== 'collar' && CHASE_SKINS[st.skin].glow || 0); }
  if (h.band) h.band.color.setHex(T.collar);
  h.skin = st.skin;
}
function buildOutfit(h, st = CHASE_STYLE){
  const body = h.meshes.body, skel = body.skeleton, FB = makeFabrics();
  const raw = n => skel.bones.findIndex(b => b.name.replace(/^mixamorig:?/, '') === n);
  // end bones (Toe_End, finger tips) may not be skinned joints: weight them to their parent, place them by their rest offset
  const nm = o => o.name.replace(/^mixamorig:?/, '');
  const idx = n => { let o = h.bones[n]; while (o && raw(nm(o)) < 0) o = o.parent; return raw(nm(o)); };   // nearest skinned ancestor (this rig leaves some finger joints unskinned)
  const bindM = i => new THREE.Matrix4().copy(skel.boneInverses[i]).invert();
  const bp = n => { const i = raw(n); if (i >= 0) return new HV().setFromMatrixPosition(bindM(i));
    const p = new HV(); let o = h.bones[n];                                        // compose rest offsets up to the skinned ancestor
    while (raw(nm(o)) < 0){ o.updateMatrix(); p.applyMatrix4(o.matrix); o = o.parent; }
    return p.applyMatrix4(bindM(raw(nm(o)))); };
  const US = bp('Head').distanceTo(bp('Hips')) > 5 ? 100 : 1;        // this rig's bind pose is in centimetres (Z up)
  const up = bp('Head').sub(bp('Hips')).normalize();
  const fwd = new HV().crossVectors(bp('LeftUpLeg').sub(bp('RightUpLeg')).normalize(), up).normalize();
  const side = new HV().crossVectors(up, fwd).normalize();
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a)/(b - a))); return t*t*(3 - 2*t); };
  const parts = {};
  const part = k => parts[k] || (parts[k] = {pos:[], uv:[], si:[], sw:[], ind:[]});
  function vert(P, p, u, v, bw){
    P.pos.push(p.x, p.y, p.z); P.uv.push(u, v);
    const a = bw.filter(x => x[0] >= 0 && x[1] > 0.001).slice(0, 4), tot = a.reduce((s, x) => s + x[1], 0) || 1;
    while (a.length < 4) a.push([0, 0]);
    P.si.push(...a.map(x => x[0])); P.sw.push(...a.map(x => x[1]/tot)); return P.pos.length/3 - 1;
  }
  // tube along a bone chain. radii per joint (m); depth = front-back squash (per joint or one number);
  // t0/t1 trim the first/last segment; tile = metres per texture repeat; bulge(k, t) shapes muscles and folds
  function tube(fab, chain, radii, o={}){
    const P = part(fab), N = o.ring || 22, S = o.steps || 9, ids = chain.map(idx), tile = (o.tile || 0.5)*US;
    const pts = chain.map((n, k) => { const p = bp(n); if (o.shift && o.shift[k]) p.addScaledVector(o.shift[k], US); return p; });
    let prev = null, first = null, last = null, vAcc = 0, lastC = null;
    for (let k = 0; k < chain.length - 1; k++){
      const axis = pts[k+1].clone().sub(pts[k]).normalize();
      const ref = Math.abs(axis.dot(fwd)) > 0.9 ? up : fwd;
      const u = new HV().crossVectors(axis, ref).normalize(), v = new HV().crossVectors(u, axis).normalize();
      const ta = k === 0 ? (o.t0 || 0) : 0, tb = k === chain.length - 2 ? (o.t1 || 1) : 1;
      for (let s = (k ? 1 : 0); s <= S; s++){
        const t = ta + (tb - ta)*s/S, c = pts[k].clone().lerp(pts[k+1], t);
        if (lastC) vAcc += c.distanceTo(lastC)/tile; lastC = c;
        let r = (radii[k] + (radii[k+1] - radii[k])*t)*US;
        if (o.bulge) r *= o.bulge(k, t);
        const dep = Array.isArray(o.depth) ? o.depth[k] + (o.depth[k+1] - o.depth[k])*t : (o.depth || 1);
        const lastSeg = k === chain.length - 2;
        const wN = lastSeg && !o.blendEnd ? 0 : 0.5*sm(0.65, 1, t), wP = k ? 0.5*(1 - sm(0, 0.35, t)) : 0;
        const bw = [[ids[k], 1 - wN - wP], [ids[k+1], wN], [k ? ids[k-1] : -1, wP]];
        const ring = [], circ = 2*Math.PI*r/tile;
        for (let j = 0; j <= N; j++){
          const a = j/N*Math.PI*2, sh = o.shape ? o.shape(a, k, t) : 1;
          ring.push(vert(P, c.clone().addScaledVector(u, Math.cos(a)*r*sh).addScaledVector(v, Math.sin(a)*r*dep*sh), j/N*circ, vAcc, bw));
        }
        if (prev) for (let j = 0; j < N; j++){ const a = prev[j], b = prev[j+1], c2 = ring[j], d = ring[j+1]; P.ind.push(a, c2, b, b, c2, d); }   // outward-facing (was inside-out: lit wrong + the ink hull covered the front)
        if (!first) first = {ring, c, bw}; last = {ring, c, bw}; prev = ring;
      }
    }
    if (o.cap) for (const [e, flip] of [[first, true], [last, false]]){
      const m = vert(P, e.c, 0, 0, e.bw);
      for (let j = 0; j < N; j++){ const a = e.ring[j], b = e.ring[j+1]; flip ? P.ind.push(m, b, a) : P.ind.push(m, a, b); }
    }
  }
  function head(){
    const P = part('face'), R = 40, Q = 28, b = idx('Head');
    const center = bp('Head').addScaledVector(up, 0.092*US).addScaledVector(fwd, 0.012*US), base = P.pos.length/3;
    for (let i = 0; i <= Q; i++) for (let j = 0; j <= R; j++){
      const th = i/Q*Math.PI, ph = j/R*Math.PI*2;
      let x = Math.sin(th)*Math.cos(ph)*0.09*HEAD_SCALE, y = Math.cos(th)*0.115*HEAD_SCALE, z = Math.sin(th)*Math.sin(ph)*0.1*HEAD_SCALE;
      const front = Math.max(0, Math.sin(ph));                       // ph = 90 deg is the face
      if (y < -0.015) x *= Math.max(0.25, 1 - (-0.015 - y)*3.4*(0.35 + 0.65*front));     // jaw narrows to a pointed chin
      if (y < -0.06) z += front*(-0.06 - y)*0.5;                      // chin forward
      if (front < 0.2 && y > -0.02) { x *= 1.04; z *= 1.08; }        // fuller back of the skull
      const p = center.clone().addScaledVector(side, x*US).addScaledVector(up, y*US).addScaledVector(fwd, z*US);
      vert(P, p, j/R, 1 - i/Q, [[b, 1]]);         // v = 1 at the crown: the canvas top (hairline) is the top of the head
    }
    for (let i = 0; i < Q; i++) for (let j = 0; j < R; j++){ const a = base + i*(R+1) + j, c = a + R + 1; P.ind.push(a, a + 1, c, a + 1, c + 1, c); }
  }
  const D = up.clone().multiplyScalar(-1);
  const bump = (t, at, w) => Math.exp(-Math.pow((t - at)/w, 2));
  if (st.fighter){
    // TORSO: rash guard over a V-shaped back - narrow waist, chest, lats, traps
    tube('top', ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck'], [0.142, 0.132, 0.152, 0.186, 0.066],
         {depth:[0.78, 0.74, 0.74, 0.68, 0.95], steps:10, ring:32, tile:0.4, shift:[D.clone().multiplyScalar(0.05)], cap:true,
          shape:(a, k, t) => { const f = Math.sin(a), sd = Math.cos(a), hi = k === 2 ? t : k === 3 ? 1 - t : 0;
            let m = 1 + 0.07*hi*Math.pow(Math.abs(sd), 3);                                      // lats
            m += 0.10*hi*bump(Math.abs(sd), 0.48, 0.3)*Math.max(0, f);                          // two pecs
            if (k < 2) m += 0.018*Math.max(0, f)*Math.cos((k + t)*Math.PI*3.2)*bump(sd, 0, 0.5); // a hint of abs
            return m; }});
    tube('collar', ['Spine2', 'Neck'], [0.09, 0.061], {depth:0.95, t0:0.82, steps:3, tile:0.3});              // neckband
    tube('skin', ['Neck', 'Head'], [0.06, 0.054], {steps:4, ring:18, tile:0.2});
    tube('legs', ['Hips', 'Spine'], [0.153, 0.142], {depth:0.8, t1:0.42, shift:[D.clone().multiplyScalar(0.13)], tile:0.3, ring:28, cap:true});   // shorts: seat + waistband
    tube('collar', ['Hips', 'Spine'], [0.157, 0.152], {depth:0.8, t0:0.02, t1:0.2, steps:2, ring:28, tile:0.3});                      // coloured waistband
    head();
    for (const s of ['Left', 'Right']){
      tube('legs', [s + 'UpLeg', s + 'Leg'], [0.094, 0.104], {t1:0.72, steps:9, tile:0.3, ring:24, bulge:(k, t) => 1 + 0.03*Math.sin(t*9)});   // loose short leg
      tube('collar', [s + 'UpLeg', s + 'Leg'], [0.096, 0.107], {t0:0.66, t1:0.73, steps:2, tile:0.3, ring:24});                               // trim at the hem
      tube('tights', [s + 'UpLeg', s + 'Leg', s + 'Foot'], [0.086, 0.058, 0.041], {steps:11, tile:0.3, ring:24, blendEnd:true,
           bulge:(k, t) => k === 0 ? 1 + 0.06*bump(t, 0.45, 0.3) : 1 + 0.2*bump(t, 0.28, 0.22)});                                               // thigh + calf
      tube('wrap', [s + 'Leg', s + 'Foot'], [0.053, 0.05], {t0:0.8, t1:0.96, steps:5, tile:0.2, ring:20, shift:[new HV(), new HV()]});   // ankle wrap
      tube('feet', [s + 'Foot', s + 'ToeBase', s + 'Toe_End'], [0.05, 0.05, 0.036], {steps:6, cap:true, depth:0.82, tile:0.2, ring:20,
           shift:[D.clone().multiplyScalar(0.015).addScaledVector(fwd, -0.03), D.clone().multiplyScalar(0.004), new HV()]});
      tube('sole', [s + 'Foot', s + 'ToeBase', s + 'Toe_End'], [0.054, 0.053, 0.039], {steps:4, cap:true, depth:0.28, ring:20, tile:0.2,
           shift:[D.clone().multiplyScalar(0.07).addScaledVector(fwd, -0.035), D.clone().multiplyScalar(0.032), D.clone().multiplyScalar(0.022)]});
      // ARMS: deltoid, biceps, forearm taper
      tube('collar', [s + 'Shoulder', s + 'Arm', s + 'ForeArm', s + 'Hand'], [0.034, 0.07, 0.047, 0.033], {steps:10, tile:0.3, ring:22, blendEnd:true,
           bulge:(k, t) => k === 0 ? 1 + 0.05*t : k === 1 ? 1 + 0.16*bump(t, 0.12, 0.18) + 0.13*bump(t, 0.55, 0.22) : 1 + 0.17*bump(t, 0.25, 0.22)});
      tube('wrap', [s + 'ForeArm', s + 'Hand'], [0.044, 0.039], {t0:0.76, steps:5, tile:0.2, ring:20, bulge:(k, t) => 1 + 0.035*Math.sin(t*70)});
      tube('glove', [s + 'Hand', s + 'HandMiddle1', s + 'HandMiddle2'], [0.041, 0.05, 0.036], {steps:6, ring:20, cap:true, depth:0.64, tile:0.2, bulge:(k, t) => k === 0 ? 1 + 0.1*bump(t, 0.75, 0.3) : 1});
      for (const [fg, r0] of [['Index', 0.0135], ['Middle', 0.014], ['Ring', 0.0132], ['Pinky', 0.0115]]){
        tube('glove', [s + 'Hand' + fg + '1', s + 'Hand' + fg + '2'], [r0*1.3, r0*1.22], {steps:3, ring:12, cap:true, tile:0.2});
        tube('skin', [s + 'Hand' + fg + '2', s + 'Hand' + fg + '3', s + 'Hand' + fg + '4'], [r0, r0*0.92, r0*0.78], {steps:3, ring:12, cap:true, tile:0.2});
      }
      tube('glove', [s + 'HandThumb1', s + 'HandThumb2'], [0.023, 0.018], {steps:3, ring:12, cap:true, tile:0.2});
      tube('skin', [s + 'HandThumb2', s + 'HandThumb3', s + 'HandThumb4'], [0.0155, 0.014, 0.011], {steps:3, ring:12, cap:true, tile:0.2});
    }
  } else {
  // torso: quilted puffer, broad chest and shoulders, slight taper at the waist, hem flaring over the jeans
  tube('top', ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck'], [0.165, 0.148, 0.165, 0.185, 0.085],
       {depth:[0.72, 0.7, 0.72, 0.66, 0.9], steps:10, ring:28, tile:0.48, shift:[D.clone().multiplyScalar(0.1)], cap:true,
        shape:(a, k, t) => k >= 2 ? 1 + 0.08*Math.pow(Math.abs(Math.cos(a)), 3) : 1,           // shoulders wider than deep
        bulge:(k, t) => st.quilt ? 1 + 0.035*Math.sin((k + t)*7.5*Math.PI) : (k === 0 && t < 0.3 ? 0.97 : 0.93)});   // quilt puffs / hoodie
  tube('legs', ['Hips', 'Spine'], [0.175, 0.17], {depth:0.75, t1:0.35, shift:[D.clone().multiplyScalar(0.16)], tile:0.3});  // waistband below the hem
  tube('collar', ['Spine2', 'Neck'], [0.13, 0.085], {depth:0.85, t0:0.55, steps:4, tile:0.3});       // hoodie collar
  tube('skin', ['Neck', 'Head'], [0.05, 0.05], {steps:3, ring:16, tile:0.2});
  if (st.quilt){ const F = k => fwd.clone().multiplyScalar(k);                                    // metal zip down the front of the puffer
    tube('zip', ['Hips', 'Spine', 'Spine1', 'Spine2'], [0.007, 0.007, 0.007, 0.007], {steps:6, ring:6, tile:0.1,
         shift:[F(0.125).add(D.clone().multiplyScalar(0.08)), F(0.112), F(0.128), F(0.13)]}); }
  head();
  for (const s of ['Left', 'Right']){
    // baggy jeans, wide at the hip, knee crease, stacked over the boot
    tube('legs', [s + 'UpLeg', s + 'Leg', s + 'Foot'], [0.098, 0.078, 0.088], {t1:0.78, steps:10, tile:0.3,
         bulge:(k, t) => k === 1 && t > 0.6 ? 1 + 0.07*Math.sin((t - 0.6)*40) : k === 0 && t < 0.25 ? 1.06 : 1});
    tube('feet', [s + 'Leg', s + 'Foot'], [0.066, 0.072], {t0:0.62, steps:4, tile:0.2, ring:18});
    tube('feet', [s + 'Foot', s + 'ToeBase', s + 'Toe_End'], [0.075, 0.07, 0.052], {steps:4, cap:true, depth:0.78, tile:0.2, ring:18,
         shift:[D.clone().multiplyScalar(0.02), D.clone().multiplyScalar(0.01), D.clone().multiplyScalar(0.0)]});
    tube('sole', [s + 'Foot', s + 'ToeBase', s + 'Toe_End'], [0.082, 0.08, 0.06], {steps:4, cap:true, depth:0.3, ring:18, tile:0.2,     // chunky rubber sole
         shift:[D.clone().multiplyScalar(0.075), D.clone().multiplyScalar(0.05), D.clone().multiplyScalar(0.035)]});
    // puffer sleeves (quilted), elastic cuff, then hands with a proper thumb
    tube('top', [s + 'Shoulder', s + 'Arm', s + 'ForeArm', s + 'Hand'], [0.085, 0.084, 0.072, 0.056], {t1:0.8, steps:8, tile:0.48,
         bulge:(k, t) => st.quilt ? (k === 1 ? 1.04 : 1)*(1 + 0.04*Math.sin((k + t)*6*Math.PI)) : 0.88});
    tube('skin', [s + 'Hand', s + 'HandMiddle1'], [0.033, 0.041], {steps:4, ring:16, cap:true, depth:0.55, tile:0.2});         // palm
    for (const [fg, r0] of [['Index', 0.0105], ['Middle', 0.011], ['Ring', 0.0102], ['Pinky', 0.0088]])                       // four fingers, three knuckles each
      tube('skin', [s + 'Hand' + fg + '1', s + 'Hand' + fg + '2', s + 'Hand' + fg + '3', s + 'Hand' + fg + '4'], [r0, r0*0.92, r0*0.85, r0*0.72],
           {steps:3, ring:10, cap:true, depth:0.85, tile:0.2, bulge:(k, t) => 1 + 0.08*Math.sin(t*Math.PI)});
    tube('skin', [s + 'HandThumb1', s + 'HandThumb2', s + 'HandThumb3', s + 'HandThumb4'], [0.018, 0.0135, 0.012, 0.0095], {steps:3, ring:10, cap:true, depth:0.85, tile:0.2});
  }
  }
  // one SkinnedMesh per fabric
  const FABS = {
    puffer:{...FB.puffer, roughness:0.42, metalness:0.05, ns:0.9}, denim:{...FB.denim, roughness:0.92, ns:0.6},
    rash:{...FB.rash, roughness:0.8, ns:0.1},
    boot:{...FB.boot, roughness:0.95, ns:0.5}, fleece:{...FB.fleece, roughness:1, ns:0.7}, white:{...FB.white, roughness:0.7, ns:0.4},
    skin:{...FB.skin, roughness:0.55, ns:0.3}, face:{map:FB.face, normalMap:FB.skin.normalMap, roughness:0.55, ns:0.25},
  };
  const T = st.tint || {};
  const mats = {top:{...FABS[st.top], tint:T.top}, legs:{...FABS[st.legs], tint:T.legs}, feet:{...FABS[st.feet], tint:T.feet},
                collar:{...FABS[st.collar], tint:T.collar}, skin:{...FABS.skin, tint:T.skin}, face:{...FABS.face, tint:T.skin},
                sole:{...FABS.white, tint:T.sole !== undefined ? T.sole : 0xf2f2f2}, zip:{tint:0x9ea3ad}, tights:{...FABS.rash, tint:T.tights}, wrap:{...FABS.fleece, tint:T.wrap}, glove:{...FABS.rash, tint:T.glove}};
  const inv = new THREE.Matrix4().copy(body.bindMatrix).invert(), tmp = new HV(), meshes = [];
  for (const [k, P] of Object.entries(parts)){
    for (let i = 0; i < P.pos.length; i += 3){ tmp.set(P.pos[i], P.pos[i+1], P.pos[i+2]).applyMatrix4(inv); P.pos[i] = tmp.x; P.pos[i+1] = tmp.y; P.pos[i+2] = tmp.z; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P.pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(P.uv, 2));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(P.si, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(P.sw, 4));
    geo.setIndex(P.ind); geo.computeVertexNormals();
    const m = mats[k], ns = m.ns === undefined ? .42 : m.ns;
    const mat = toon({skinning:true, map:m.map||null,normalMap:m.normalMap||null,
      normalScale:new THREE.Vector2(ns,ns),roughness:m.roughness||.81,metalness:m.metalness||0},k);
    if (m.tint !== undefined) mat.color.setHex(m.tint);
    if (st.boost && st.boost[k]) mat.color.multiplyScalar(st.boost[k]);
    const mesh = new THREE.SkinnedMesh(geo, mat);mesh.receiveShadow=true;
    mesh.frustumCulled = false; mesh.castShadow = true; mesh.userData.part = k;
    mesh.position.copy(body.position); mesh.quaternion.copy(body.quaternion); mesh.scale.copy(body.scale);
    body.parent.add(mesh); mesh.bind(skel, body.bindMatrix); meshes.push(mesh);
  }
  return meshes;
}
// THE SCULPTED CHASE (2026-12-30, fighters.js + fighters-art.js): the same outfits, in ordinary colours. Pages without those two files keep the older body below.
const sculpted = id => typeof Fighters !== 'undefined' && typeof FIGHTERS_ART !== 'undefined' && !!FIGHTERS_ART[id];
const CHASE_DYES = {
  nord:   {top:0x20407f, accent:0x18c3da, legs:0x2b3142, under:0x27314f, shoe:0x2c3a5e},
  sunset: {top:0xe2652a, accent:0xffe6bd, legs:0x3b2433, under:0x43293b, shoe:0x7a2f22},
  forest: {top:0x55702c, accent:0xe0cf8c, legs:0x2f3326, under:0x333a2a, shoe:0x4a3a22},
  royal:  {top:0x2c57e0, accent:0xf1f5ff, legs:0x1d2a5e, under:0x223068, shoe:0x1f3f9e},
  arctic: {top:0xdfe9f4, accent:0x6fb6e8, legs:0x51638c, under:0x2a3550, shoe:0xb8c8da},
  crimson:{top:0xb01f2a, accent:0x26262e, legs:0x23232b, under:0x2c2c36, shoe:0x7a141c},
  gold:   {top:0xf0ab24, accent:0x5a3216, legs:0x2f2f38, under:0x31313c, shoe:0x8a5a1a},
  neon:   {top:0x171a26, accent:0x2ee6ff, legs:0x171a26, under:0x232838, shoe:0x14606e},
  sakura: {top:0xd23f82, accent:0xffc2dc, legs:0x3a2838, under:0x432d41, shoe:0x8f2c5c},
  storm:  {top:0x3b3fe0, accent:0xfff07a, legs:0x20264a, under:0x262c58, shoe:0x2a2d9a},
  venom:  {top:0x1f3320, accent:0x9fef00, legs:0x161d17, under:0x222e25, shoe:0x35600e},
  ember:  {top:0x4a120e, accent:0xff7a2a, legs:0x221412, under:0x32201d, shoe:0x8a2f12},
  phantom:{top:0xeceffa, accent:0x8a7bff, legs:0xdfe3f2, under:0x4a4866, shoe:0xc9c6ee},
  mogul:  {top:0x141418, accent:0xffc93a, legs:0xb98614, under:0x272731, shoe:0x2a2413},
};
function sculptedChase(){
  const h = makeHuman(); scene.add(h.g); h.g.rotation.order = 'YXZ'; h.g.updateMatrixWorld(true); const st = chaseStyle(); h.skin = st.skin; h.locs = [];
  Fighters.dress(h, 'chase', CHASE_DYES[st.skin]); addChakraCloak(h);
  h.phone = attach(h.bones.RightHand, new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.015, 0.14), H_basic(0x2ee6ff))); h.phone.position.set(0, 0.08, 0.03); h.phone.visible = false;
  return h;
}
/** eyes shut (meditation) or open, for both bodies */
function setEyes(h, shut){ if (h.shut) h.shut(shut ? 1 : null); else if (h.faceMesh){ const f = makeFabrics(); h.faceMesh.material.map = shut ? f.faceClosed : f.face; } }
function makeChase(){
  if (sculpted('chase')) return sculptedChase();
  const h = makeHuman(); scene.add(h.g); h.g.rotation.order = 'YXZ'; h.g.updateMatrixWorld(true);
  h.meshes.visor.visible = false; h.meshes.body.visible = false;
  const st = chaseStyle(); h.outfit = buildOutfit(h, st); h.skin = st.skin;
  const FB = makeFabrics();
  h.faceMesh = h.outfit.find(m => m.material.map === FB.face);
  addOutlines(h.outfit);
  addChakraCloak(h);
  const skinMat = toon({map:FB.skin.map, normalMap:FB.skin.normalMap,normalScale:new THREE.Vector2(.16,.16),color:0xecc1a1,roughness:.58},'skin');
  const locTex = fabric(64, (g, s) => { g.fillStyle = '#1a110a'; g.fillRect(0, 0, s, s); for (let y = 0; y < s; y += 6){ g.fillStyle = 'rgba(70,45,25,.5)'; g.fillRect(0, y, s, 2); } noise(g, s, 400, .3, '0,0,0'); },
                     (g, s) => { for (let y = 0; y < s; y++){ const v = (Math.sin(y/s*Math.PI*10) + 1)/2; g.fillStyle = `rgb(${v*255|0},${v*255|0},${v*255|0})`; g.fillRect(0, y, s, 1); } }, 2.5);
  const loc = toon({map:locTex.map,roughness:.6},'hair');
  const ink = new THREE.MeshBasicMaterial({color:0x0a070c, side:THREE.BackSide});
  const gold = toon({color:0xee9220, emissive:0x150900, roughness:.43},'gold');
  const hair = attach(h.bones.Head, new THREE.Group()); hair.scale.multiplyScalar(HEAD_SCALE); hair.position.y += 0.006;
  // scalp: parted sections with a loc root in each (not stripes - it read like a beanie)
  const scalpTex = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#2a170c'; g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#160c06'; g.fillRect(0, 0, 512, 256);
    for (let r = 0; r < 13; r++) for (let k = 0; k < 26; k++){ const x = k*19.7 + (r % 2)*9.8 + 10, y = r*19.7 + 10;
      const gr = g.createRadialGradient(x - 2, y - 3, 1, x, y, 9); gr.addColorStop(0, '#40281a'); gr.addColorStop(0.55, '#2c1a0e'); gr.addColorStop(1, '#140b06');
      g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, 8, 7.5, 0, 0, Math.PI*2); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.encoding = THREE.sRGBEncoding; return t; })();
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.1, 32, 18, 0, Math.PI*2, 0, Math.PI*0.5), toon({map:scalpTex},'hair'));
  cap.position.set(0, 0.13, -0.022); cap.rotation.x = -0.32; cap.scale.set(1.03, 1.0, 1.1); hair.add(cap);   // tilted back: hairline sits above the brows
  // nose + ears give the head a real silhouette; the face itself is painted
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.015, 18, 12), skinMat); nose.scale.set(1.25, 0.85, 0.95); nose.position.set(0, 0.055, 0.104); hair.add(nose);
  for (const s of [-1, 1]){ const wing = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 12, 8), skinMat); wing.scale.set(1.1, 0.8, 0.9); wing.position.set(s*0.0145, 0.052, 0.096); hair.add(wing); }   // nostril wings
  const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.012, 0.034, 12), skinMat); bridge.position.set(0, 0.068, 0.103); bridge.rotation.x = 0.32; hair.add(bridge);
  for (const s of [-1, 1]){ const ear = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), skinMat); ear.scale.set(0.45, 1.1, 0.8); ear.position.set(s*0.092, 0.085, 0.0); hair.add(ear); }
  // locs: curved tubes that hang, bend outward and swing
  h.locs = [];
  // (2026-11-30) the face stays clear: locs start further back, the side ones sweep backward, more of them, smoother tubes
  for (let i = 0; i < 40; i++){
    const a = Math.PI*0.5 + (i/39)*Math.PI, len = 0.15 + Math.random()*0.09, out = 0.02 + Math.random()*0.03;
    const curve = new THREE.CatmullRomCurve3([new HV(0, 0, 0), new HV(0, -len*0.35, out), new HV(0, -len*0.7, out*1.3), new HV(0, -len, out*0.8)]);
    const p = new THREE.Group(); p.position.set(Math.sin(a)*0.093, 0.145, Math.cos(a)*0.093 - 0.014);
    const sweep = Math.cos(a) > -0.2 ? Math.sign(Math.sin(a))*0.35*(Math.cos(a) + 0.2) : 0;   // side locs angle back, away from the cheeks
    p.rotation.order = 'YXZ'; p.rotation.set(-0.18, a + sweep, 0); p.userData.rx = -0.18;     // local X = swing out from the head
    const thick = 0.014 + Math.random()*0.005;
    const lg = new THREE.TubeGeometry(curve, 16, thick, 10, false); p.add(new THREE.Mesh(lg, loc));
    const lo = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, thick + 0.0035, 10, false), ink); p.add(lo);        // ink line round each loc
    const tip = new THREE.Mesh(new THREE.SphereGeometry(thick, 7, 5), loc); tip.position.copy(curve.getPoint(1)); p.add(tip);
    if (i % 5 === 2){ const c = new THREE.Mesh(new THREE.CylinderGeometry(thick + 0.004, thick + 0.004, 0.022, 10), gold); c.position.copy(curve.getPoint(0.7)); p.add(c); }
    hair.add(p); h.locs.push(p);
  }
  // HEADBAND: cloth round the brow, a gold sun plate in front, two tails at the back that swing with the locs
  const cloth = toon({color:chaseStyle().tint.collar, side:THREE.DoubleSide});
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.1045, 0.1075, 0.036, 40, 1, true), cloth);
  band.scale.z = 1.12; band.position.set(0, 0.128, -0.002); band.rotation.x = -0.1; hair.add(band);
  const bandInk = new THREE.Mesh(new THREE.CylinderGeometry(0.1085, 0.1115, 0.045, 40, 1, true), ink); bandInk.scale.z = 1.12; bandInk.position.copy(band.position); bandInk.rotation.copy(band.rotation); hair.add(bandInk);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.028, 0.008), gold); plate.position.set(0, 0.139, 0.118); plate.rotation.x = -0.1; hair.add(plate);
  // A stamped brass sun with a recessed ring and two fitted rivets.
  const seal = document.createElement('canvas'); seal.width=512; seal.height=224;
  const stamp = seal.getContext('2d');
  const brass = stamp.createLinearGradient(0,0,512,224);
  for (const [at,color] of [[0,'#c07027'],[.26,'#ffdc80'],[.41,'#fff1a7'],[.49,'#e79a37'],[1,'#ffcf60']]) brass.addColorStop(at,color);
  stamp.fillStyle=brass;stamp.fillRect(0,0,512,224);
  stamp.strokeStyle='#894220';stamp.lineWidth=7;stamp.strokeRect(9,9,494,206);
  stamp.fillStyle='#602e23';stamp.translate(256,112);
  for(let k=0;k<12;k++){
    stamp.rotate(Math.PI/6);
    stamp.beginPath();stamp.moveTo(-7,-60);stamp.lineTo(0,k%3===2?-90:-79);
    stamp.lineTo(7,-60);stamp.fill();
  }
  stamp.beginPath();stamp.arc(0,0,49,0,Math.PI*2);stamp.lineWidth=10;stamp.stroke();
  for(const x of [-204,0,204]){
    stamp.beginPath();stamp.arc(x,0,x===0?31:13,0,Math.PI*2);stamp.fill();
  }
  const emblem = new THREE.CanvasTexture(seal); emblem.encoding=THREE.sRGBEncoding; emblem.anisotropy=4;
  const sun = new THREE.Mesh(new THREE.PlaneGeometry(.0615,.0275), toon({map:emblem, roughness:.56}));
  sun.position.set(0, .1395, .1224); sun.rotation.x = -.1; hair.add(sun);
  for (const s of [-1, 1]){ const tp = new THREE.Group(); tp.position.set(s*0.018, 0.12, -0.125); tp.rotation.set(0.35, 0, s*0.22); tp.userData.rx = 0.35;
    const ribbon=new THREE.PlaneGeometry(.03,.2,2,10), rp=ribbon.attributes.position;
    for(let i=0;i<rp.count;i++){
      const u=.5-rp.getY(i)*5,v=rp.getX(i)/.015;
      rp.setXYZ(i, rp.getX(i)*(1-.27*u)+s*.012*Math.sin(u*4.6),
        rp.getY(i)+.013*v*s*u*u, -.018*Math.sin(u*4.1)+.004*v*v);
    }
    ribbon.computeVertexNormals();
    const strip = new THREE.Mesh(ribbon, cloth); strip.position.y = -0.1; tp.add(strip); hair.add(tp); h.locs.push(tp); }
  h.band = cloth;
  const chest = attach(h.bones.Spine2, new THREE.Group());
  // a real Cuban-style chain: 64 interlocking oval links round the neck, each turned 90 deg from the last
  const chain = new THREE.Group(); chain.position.set(0, 0.0, 0.11); chain.rotation.x = 1.3; chest.add(chain);
  const linkG = new THREE.TorusGeometry(0.0062, 0.0022, 6, 12); linkG.scale(1.45, 1, 1);
  for (let k = 0, N = 64; k < N; k++){ const a = k/N*Math.PI*2, l = new THREE.Mesh(linkG, gold);
    l.position.set(Math.cos(a)*0.1, Math.sin(a)*0.1, 0); l.rotation.set(k % 2 ? Math.PI/2 : 0, 0, a + Math.PI/2); chain.add(l); }
  const pend = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.008, 24), gold); pend.rotation.x = Math.PI/2; pend.position.set(0, -0.08, 0.17); chest.add(pend);
  const hood = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.045, 12, 28, Math.PI*1.1),
                              toon({map:FB.fleece.map, color:0x9a9da6}));
  if (st.fighter){ chain.visible = pend.visible = hood.visible = false; }      // no jewellery or hood in the cage
  hood.position.set(0, 0.17, -0.06); hood.rotation.set(Math.PI/2 + 0.45, 0, Math.PI*0.95); chest.add(hood);
  hair.traverse(o => { if (o.isMesh) o.castShadow = true; });
  h.phone = attach(h.bones.RightHand, new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.015, 0.14), H_basic(0x2ee6ff)));
  h.phone.position.set(0, 0.08, 0.03); h.phone.visible = false;
  return h;
}
// ---- procedural MMA / meditation poses ----
// Limbs are AIMED at directions in the character's own frame (+x = his LEFT, +y up, +z forward), which works whatever
// the rig's bone axes are. w = 0..1 blends from the mocap pose to the move.
const _a = new HV(), _b = new HV(), _c = new HV(), _d = new HV(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(),
      _q3 = new THREE.Quaternion(), _q4 = new THREE.Quaternion(), _q5 = new THREE.Quaternion();
const L = (x, y, z) => new HV(x, y, z);
function aimDir(h, bone, child, dir, w){
  const b = h.bones[bone], c = h.bones[child]; if (!b || !c || w <= 0.001) return;
  const bp = b.getWorldPosition(_a), cp = c.getWorldPosition(_b);
  const cur = _c.subVectors(cp, bp).normalize();
  const tgt = _d.copy(dir).normalize().applyQuaternion(h.g.getWorldQuaternion(_q1));
  _q2.setFromUnitVectors(cur, tgt); _q5.identity().slerp(_q2, Math.min(1, w));
  const bw = b.getWorldQuaternion(_q3), pw = b.parent.getWorldQuaternion(_q4).invert();
  b.quaternion.copy(pw.multiply(_q5.multiply(bw))); b.updateMatrixWorld(true);
}
function turnBone(h, bone, axis, ang){
  const b = h.bones[bone]; if (!b || Math.abs(ang) < 1e-4) return;
  _q2.setFromAxisAngle(_d.copy(axis).applyQuaternion(h.g.getWorldQuaternion(_q1)).normalize(), ang);
  const bw = b.getWorldQuaternion(_q3), pw = b.parent.getWorldQuaternion(_q4).invert();
  b.quaternion.copy(pw.multiply(_q2.multiply(bw))); b.updateMatrixWorld(true);
}
const AX = L(1, 0, 0), AY = L(0, 1, 0);
const POSES = {
  stand(){},
  stance(h, w){                       // hands up at the chin, chin tucked
    aimDir(h, 'LeftArm', 'LeftForeArm', L(0.3, -0.6, 0.75), w);  aimDir(h, 'LeftForeArm', 'LeftHand', L(-0.15, 0.8, 0.55), w);
    aimDir(h, 'RightArm', 'RightForeArm', L(-0.3, -0.65, 0.7), w); aimDir(h, 'RightForeArm', 'RightHand', L(0.15, 0.85, 0.5), w);
  },
  jab(h, w){
    aimDir(h, 'LeftArm', 'LeftForeArm', L(-0.05, 0.12, 1), w); aimDir(h, 'LeftForeArm', 'LeftHand', L(-0.05, 0.1, 1), w);
    turnBone(h, 'Spine1', AY, -0.3*w);
  },
  cross(h, w){
    aimDir(h, 'RightArm', 'RightForeArm', L(0.08, 0.12, 1), w); aimDir(h, 'RightForeArm', 'RightHand', L(0.08, 0.1, 1), w);
    turnBone(h, 'Spine', AY, 0.55*w); turnBone(h, 'Spine1', AY, 0.2*w);
  },
  kick(h, w){                         // right roundhouse to the head, lean back over the standing leg
    turnBone(h, 'Hips', AY, 0.7*w);
    aimDir(h, 'RightUpLeg', 'RightLeg', L(-0.45, 0.5, 0.75), w); aimDir(h, 'RightLeg', 'RightFoot', L(0.05, 0.7, 0.72), w);
    turnBone(h, 'Spine', AX, -0.35*w); turnBone(h, 'Spine', L(0, 0, 1), 0.3*w);
  },
  shoot(h, w){                        // double-leg: level change, penetration step, arms around the hips
    crouchPose(h, w);
    turnBone(h, 'Spine', AX, 0.75*w); turnBone(h, 'Spine1', AX, 0.25*w);
    aimDir(h, 'LeftArm', 'LeftForeArm', L(0.25, -0.35, 1), w);  aimDir(h, 'LeftForeArm', 'LeftHand', L(-0.45, -0.25, 0.85), w);
    aimDir(h, 'RightArm', 'RightForeArm', L(-0.25, -0.35, 1), w); aimDir(h, 'RightForeArm', 'RightHand', L(0.45, -0.25, 0.85), w);
  },
  choke(h, w){                        // rear-naked choke: choking arm round the neck, other hand behind his head
    crouchPose(h, 0.35*w);
    aimDir(h, 'RightArm', 'RightForeArm', L(-0.35, 0.15, 1), w); aimDir(h, 'RightForeArm', 'RightHand', L(1, 0.15, 0.25), w);
    aimDir(h, 'LeftArm', 'LeftForeArm', L(0.55, 0.35, 0.8), w);  aimDir(h, 'LeftForeArm', 'LeftHand', L(-0.4, 0.75, -0.2), w);
    turnBone(h, 'Spine', AX, -0.15*w);
  },
  sit(h, w){                          // cross-legged meditation, back straight, hands resting on the knees
    turnBone(h, 'Spine', AX, -0.32*w); turnBone(h, 'Spine1', AX, -0.12*w); turnBone(h, 'Neck', AX, -0.22*w); turnBone(h, 'Head', AX, -0.16*w);
    aimDir(h, 'LeftUpLeg', 'LeftLeg', L(0.72, -0.1, 0.68), w);   aimDir(h, 'LeftLeg', 'LeftFoot', L(-0.92, -0.05, 0.36), w);
    aimDir(h, 'RightUpLeg', 'RightLeg', L(-0.72, -0.1, 0.68), w); aimDir(h, 'RightLeg', 'RightFoot', L(0.92, 0.12, 0.34), w);
    aimDir(h, 'LeftFoot', 'LeftToeBase', L(-0.5, -0.2, 0.8), w);  aimDir(h, 'RightFoot', 'RightToeBase', L(0.5, -0.2, 0.8), w);
    aimDir(h, 'LeftArm', 'LeftForeArm', L(0.3, -0.85, 0.3), w);   aimDir(h, 'LeftForeArm', 'LeftHand', L(0.3, -0.3, 0.9), w);
    aimDir(h, 'RightArm', 'RightForeArm', L(-0.3, -0.85, 0.3), w); aimDir(h, 'RightForeArm', 'RightHand', L(-0.3, -0.3, 0.9), w);
    aimDir(h, 'LeftHand', 'LeftHandMiddle1', L(0.35, -0.3, 0.88), w); aimDir(h, 'RightHand', 'RightHandMiddle1', L(-0.35, -0.3, 0.88), w);
    h.inner.position.y = SIT_DROP*w;
  },
};
const SIT_DROP = -0.86;
// katana: two-handed grip in front of the belly, then three cuts (right-to-left, backhand, thrust)
Object.assign(POSES, {
  ready(h, w){
    aimDir(h, 'RightArm', 'RightForeArm', L(0.1, -0.75, 0.6), w); aimDir(h, 'RightForeArm', 'RightHand', L(0.35, 0.1, 0.95), w);
    aimDir(h, 'LeftArm', 'LeftForeArm', L(-0.05, -0.8, 0.55), w); aimDir(h, 'LeftForeArm', 'LeftHand', L(-0.3, 0.05, 0.95), w);
  },
  slashR(h, w){                       // diagonal cut from his right shoulder across to his left hip
    turnBone(h, 'Spine', AY, 0.6*w); turnBone(h, 'Spine1', AY, 0.25*w);
    aimDir(h, 'RightArm', 'RightForeArm', L(0.55, -0.15, 0.85), w); aimDir(h, 'RightForeArm', 'RightHand', L(0.75, -0.35, 0.55), w);
    aimDir(h, 'LeftArm', 'LeftForeArm', L(0.35, -0.55, 0.75), w);
  },
  slashL(h, w){                       // backhand: sweep back out to his right
    turnBone(h, 'Spine', AY, -0.55*w); turnBone(h, 'Spine1', AY, -0.2*w);
    aimDir(h, 'RightArm', 'RightForeArm', L(-0.75, 0.05, 0.65), w); aimDir(h, 'RightForeArm', 'RightHand', L(-0.85, 0.15, 0.4), w);
  },
  overhead(h, w){                     // sword: both hands bring the blade up and over, the body folds into the chop
    turnBone(h, 'Spine', AX, 0.32*w);
    aimDir(h, 'RightArm', 'RightForeArm', L(0.1, 0.55, 0.8), w); aimDir(h, 'RightForeArm', 'RightHand', L(0.05, -0.2, 1), w);
    aimDir(h, 'LeftArm', 'LeftForeArm', L(-0.1, 0.5, 0.82), w); aimDir(h, 'LeftForeArm', 'LeftHand', L(-0.1, -0.2, 1), w);
  },
  thrust(h, w){                       // lunge: both hands drive the point straight in
    turnBone(h, 'Spine', AX, 0.2*w);
    aimDir(h, 'RightArm', 'RightForeArm', L(0.12, 0, 1), w); aimDir(h, 'RightForeArm', 'RightHand', L(0.08, 0.02, 1), w);
    aimDir(h, 'LeftArm', 'LeftForeArm', L(-0.1, -0.1, 1), w); aimDir(h, 'LeftForeArm', 'LeftHand', L(-0.25, 0, 1), w);
  },
});
// a move = timeline of poses. seg: [pose, start, end] (fraction of dur); stance is held under strikes
const MOVES = {
  choke:{dur:1.8, cost:15, label:'REAR-NAKED CHOKE', segs:[['choke', 0, 1]]},
  shoot:{dur:1.0, cost:25, label:'DOUBLE-LEG TAKEDOWN', segs:[['shoot', 0, 1]]},
  combo:{dur:1.3, cost:30, label:'JAB · CROSS · HEAD KICK', stance:true, segs:[['jab', 0, 0.28], ['cross', 0.24, 0.52], ['kick', 0.5, 1]],
         hits:[0.14, 0.4, 0.78]},
  // element strike styles (Ninja Wrld elements): same reaction as combo, different rhythm
  boxing:{dur:1.2, cost:30, label:'JAB · CROSS · JAB · CROSS', stance:true, segs:[['jab', 0, 0.26], ['cross', 0.22, 0.5], ['jab', 0.46, 0.72], ['cross', 0.68, 1]],
         hits:[0.13, 0.37, 0.6, 0.86]},
  tkd:{dur:1.25, cost:30, label:'ROUND KICK · HEAD KICK', stance:true, segs:[['kick', 0, 0.48], ['kick', 0.46, 1]],
         hits:[0.3, 0.8]},
};
MOVES.katana = {dur:1.1, cost:22, label:'KATANA · THREE CUTS', stance:'ready', segs:[['slashR', 0, 0.38], ['slashL', 0.32, 0.7], ['thrust', 0.64, 1]],
                 hits:[0.2, 0.52, 0.84]};
// spear (floors 21-35): two straight thrusts from range, then a wide sweep - slower, but it hits from furthest away
MOVES.spear = {dur:1.2, cost:22, label:'SPEAR · THRUST · THRUST · SWEEP', stance:'ready', segs:[['thrust', 0, 0.3], ['thrust', 0.3, 0.62], ['slashR', 0.6, 1]],
                hits:[0.17, 0.47, 0.82]};
// sword (floors 36-50): heavy straight-sword rhythm - cut, backcut, overhead chop
MOVES.sword = {dur:1.2, cost:22, label:'SWORD · CUT · BACKCUT · OVERHEAD', stance:'ready', segs:[['slashL', 0, 0.36], ['slashR', 0.32, 0.68], ['overhead', 0.64, 1]],
                hits:[0.2, 0.52, 0.86]};

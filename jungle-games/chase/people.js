// THE PEOPLE OF SINGLE PLAYER: you, the Mastermind, Luna and Darius. The shapes are sculpted (tools/hero.mjs -> hero-art.js), the paint is wild-art.js.
// The joints are the same ones as before (body, torso, head, shL, elL, hipL, knL ...), so every move of the game works on them unchanged.
//   People.make({ top, trim, pants, skin, hair:'twists' | 'long' | 'none', cloak, dark, scale }) -> { g, parts, wear(top, trim, pants) }
//   People.sword(colour, glow)   People.tail() -> { set(points, size), gold(on) }
// Loaded before the game itself.
'use strict';
const People = (() => {
  const T = THREE, P = {}, small = matchMedia('(pointer: coarse)').matches, shapes = new Map(); let bytes = null, coat = null;
  function get(name){ let s = shapes.get(name); if (s) return s; if (!bytes){ bytes = WildArt.open(HERO_ART.data); HERO_ART.data = ''; } const A = HERO_ART[name]; s = { A, near:WildArt.shape(A, bytes, A.near), far:WildArt.shape(A, bytes, A.far), inv:A.b.map(b => new T.Matrix4().makeTranslation(-b[2], -b[3], -b[4])) }; if (small) s.near = s.far; shapes.set(name, s); return s; }
  const group = (par, x, y, z) => { const g = new T.Group(); g.position.set(x, y, z); if (par) par.add(g); return g; };
  function joints(){
    const H = {}, root = new T.Group(); H.body = group(root, 0, .76, 0); H.torso = group(H.body, 0, 0, 0); H.head = group(H.torso, 0, .74, 0); H.neck = group(H.torso, 0, .56, -.1); H.tail = group(H.body, 0, -.02, -.15);
    H.shL = group(H.torso, .27, .48, 0); H.elL = group(H.shL, 0, -.28, 0); H.shR = group(H.torso, -.27, .48, 0); H.elR = group(H.shR, 0, -.28, 0); H.hipL = group(H.body, .11, -.05, 0); H.knL = group(H.hipL, 0, -.3, 0); H.hipR = group(H.body, -.11, -.05, 0); H.knR = group(H.hipR, 0, -.3, 0); H.ftL = group(H.knL, 0, -.305, -.010); H.ftR = group(H.knR, 0, -.305, -.010);
    H.band = group(H.head, 0, .080, -.236); H.sash = group(H.body, 0, .106, .150); return { H, root };
  }
  const I = new T.Matrix4(), eye = new T.Vector3(), at = new T.Vector3(), was = new T.Vector3();
  /** a sculpted body on any set of joints. rest = where a bone sits when standing (null: as sculpted), size = how much bigger than sculpted */
  const inverse = (A, rest, size) => A.b.map(b => { const r = rest ? rest(b[0]) : null; return r ? new T.Matrix4().makeTranslation(-r[0], -r[1], -r[2]).scale(new T.Vector3(size, size, size)) : new T.Matrix4().makeTranslation(-b[2], -b[3], -b[4]); });
  P.make = o => {
    const { H, root } = joints(), dyes = [0xffffff, o.top, o.trim || o.top, o.pants === undefined ? o.top : o.pants, o.skin || 0x8a5636, o.accent || 0x4a6fe0, o.band || 0xcf1f20].map(h => new T.Color(h)), dark = o.dark === undefined ? new T.Vector4(0, 0, 0, 0) : new T.Vector4(...new T.Color(o.dark).toArray(), .97);
    const mat = WildArt.dyed(false, dyes, dark), curls = o.hair === 'twists' && !small ? WildArt.dyed(true, dyes, dark) : null, near = [], far = [], wear = (name, m) => { const S = get(name), sk = new T.Skeleton(S.A.b.map(b => H[b[0]]), S.inv); for (const [geo, list] of [[S.near, near], [S.far, far]]){ const x = new T.SkinnedMesh(geo, m); x.bind(sk, I); x.castShadow = x.receiveShadow = true; x.frustumCulled = false; root.add(x); list.push(x); } };
    wear('hero', mat); if (o.hair === 'twists'){ wear('hero_twists', mat); if (curls){ const n = near[near.length - 1], x = new T.SkinnedMesh(coat || (coat = WildArt.fleece(n.geometry, 5)), curls); curls.side = T.FrontSide; x.bind(n.skeleton, I); x.receiveShadow = true; x.frustumCulled = false; root.add(x); near.push(x); } } if (o.hair === 'long') wear('hero_long', mat); if (o.cloak) wear('hero_cloak', WildArt.paint);
    if (o.cloak){ const v = new T.Mesh(new T.SphereGeometry(1, 28, 20), new T.MeshBasicMaterial({ color:0x040206, fog:false })); v.scale.set(.186, .216, .206); v.position.set(0, -.008, .028); H.head.add(v); }
    if (o.cloak) [[-1, 0xff2020], [1, 0x9b4dff]].forEach(([s, c]) => { const e = new T.Mesh(new T.SphereGeometry(.024, 14, 10), new T.MeshBasicMaterial({ color:c, fog:false, toneMapped:false })); e.scale.set(1.55, .62, .45); e.position.set(.070 * s, .002, .218); e.rotation.set(0, .42 * s, .34 * s); H.head.add(e); const h = new T.Mesh(new T.PlaneGeometry(.26, .20), new T.ShaderMaterial({ transparent:true, depthWrite:false, blending:T.AdditiveBlending, uniforms:{ c:{ value:new T.Color(c) } }, vertexShader:'varying vec2 q; void main(){ q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader:'varying vec2 q; uniform vec3 c; void main(){ float d = max(0., 1. - length(q)); gl_FragColor = vec4(c * d * d * .75, 1.); }' })); h.position.set(.070 * s, .002, .246); H.head.add(h); });
    const ph = Math.random() * 9; let wind = 0, first = true;
    root.updateMatrixWorld = function(force){
      if (this.visible){
        // the ends of the headband and of the belt hang, and fly behind you when you move
        at.setFromMatrixPosition(this.matrixWorld); const t = performance.now() / 1000 + ph, m = first ? 0 : Math.min(1, was.copy(at).sub(root.userData.at || at).length() * 3.2); first = false; (root.userData.at = root.userData.at || new T.Vector3()).copy(at); wind += (m - wind) * .10;
        H.band.rotation.set(.85 * wind + .10 * Math.sin(t * 2.1) + .16 * wind * Math.sin(t * 13), .10 * Math.sin(t * 1.7) + .20 * wind * Math.sin(t * 9.3), 0); H.sash.rotation.set(-.10 * wind + .05 * Math.sin(t * 1.9) + .14 * wind * Math.sin(t * 11), 0, .05 * Math.sin(t * 1.3) + .14 * wind * Math.sin(t * 8));
        const n = o.near || eye.setFromMatrixPosition(camera.matrixWorld).distanceTo(at) < 26 * this.scale.x; near.forEach(x => x.visible = n); far.forEach(x => x.visible = !n);
      }
      T.Object3D.prototype.updateMatrixWorld.call(this, force);
    };
    root.scale.setScalar(o.scale || 1); return { g:root, parts:H, wear(top, trim, pants){ dyes[1].setHex(top); dyes[2].setHex(trim === undefined ? top : trim); dyes[3].setHex(pants === undefined ? top : pants); } };
  };
  const HAIR = { fire:'hero_twists', water:'hero_long', grass:'hero_afro', wind:'hero_crop' }, inBones = new Map(), swapped = new Set(), bent = new T.Vector3();
  /** a fighter of the battle royale: J = its own joints (body, torso, head, legs, knees, feet, arms, elbows), worn by the same sculpted body, 1.2 times the size */
  P.fighter = (root, J, elem, o) => {
    const K = 1.2, H = { body:J.body, torso:J.torso, head:J.head, shL:J.arms[1], elL:J.elbows[1], shR:J.arms[0], elR:J.elbows[0], hipL:J.legs[1], knL:J.knees[1], hipR:J.legs[0], knR:J.knees[0], ftL:J.feet[1], ftR:J.feet[0], band:group(J.head, 0, .096, -.283), sash:group(J.body, 0, 1.040, .180) };
    const rest = n => { const p = [0, 0, 0]; for (let g = H[n]; g && g !== root; g = g.parent){ p[0] += g.position.x; p[1] += g.position.y; p[2] += g.position.z; } return p; }, dyes = [0xffffff, o.top, o.trim, o.pants, o.skin, o.accent, o.band].map(h => new T.Color(h)), mat = WildArt.dyed(false, dyes), near = [], far = []; let sk = null;
    for (const name of ['hero', HAIR[elem] || 'hero_twists']){ const S = get(name); if (!inBones.has(name)) inBones.set(name, inverse(S.A, rest, K)); if (!swapped.has(name)){ swapped.add(name); for (const g of [S.near, S.far]) g.boundingSphere.set(new T.Vector3(0, 1, 0), 2.9); } if (!sk) sk = new T.Skeleton(S.A.b.map(b => H[b[0]]), inBones.get(name)); for (const [geo, list] of [[S.near, near], [S.far, far]]){ const x = new T.SkinnedMesh(geo, mat); x.bind(sk, I); x.castShadow = x.receiveShadow = true; root.add(x); list.push(x); } }
    const ph = Math.random() * 9, last = new T.Vector3(1e9, 0, 0); let wind = 0;
    root.updateMatrixWorld = function(force){
      if (this.visible){ bent.setFromMatrixPosition(this.matrixWorld); const d = eye.setFromMatrixPosition(camera.matrixWorld).distanceTo(bent), n = d < 10; near.forEach(x => x.visible = n); far.forEach(x => x.visible = !n);
        if (d < 45){ const t = performance.now() / 1000 + ph, m = last.x > 1e8 ? 0 : Math.min(1, last.sub(bent).length() * 2.4); wind += (m - wind) * .10; H.band.rotation.set(.85 * wind + .10 * Math.sin(t * 2.1) + .16 * wind * Math.sin(t * 13), .10 * Math.sin(t * 1.7) + .20 * wind * Math.sin(t * 9.3), 0); H.sash.rotation.set(-.10 * wind + .05 * Math.sin(t * 1.9) + .14 * wind * Math.sin(t * 11), 0, .05 * Math.sin(t * 1.3) + .14 * wind * Math.sin(t * 8)); } last.copy(bent); }
      T.Object3D.prototype.updateMatrixWorld.call(this, force);
    };
    return { near, far, dyes };
  };
  P.sword = (hex, glow) => { const S = get('hero_sword'), dyes = [0xffffff, hex, hex, hex, hex, hex, hex].map(h => new T.Color(h)), m = WildArt.dyed(false, dyes), x = new T.Mesh(S.near, m), g = new T.Group(); g.userData.wear = h => { for (let i = 1; i < 7; i++) dyes[i].setHex(h); }; if (glow) m.emissive.setHex(glow); x.castShadow = x.receiveShadow = true; g.add(x); return g; };
  P.tail = () => {
    const S = get('hero_tail'), g = new T.Group(), { by, sk } = WildArt.skeleton(S.A.b, S.inv), skin = WildArt.dyed(false), hair = WildArt.dyed(true), list = Object.values(by), coat = small ? null : WildArt.fleece(S.near, 12), up = new T.Vector3(0, 1, 0), m4 = new T.Matrix4(), a = new T.Vector3(); hair.side = T.FrontSide; g.add(...list);
    for (const [geo, m] of [[S.near, skin], [coat, hair]]) if (geo){ const x = new T.SkinnedMesh(geo, m); x.bind(sk, I); x.castShadow = m === skin; x.receiveShadow = true; x.frustumCulled = false; g.add(x); }
    return { g, set(pts, size = 1){ for (let i = 0; i < list.length; i++){ const p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)], r = pts[Math.max(0, i - 1)], b = list[i]; b.position.copy(p); a.copy(p).multiplyScalar(2).sub(i + 1 < pts.length ? q : p.clone().multiplyScalar(2).sub(r)); m4.lookAt(a, p, up); b.quaternion.setFromRotationMatrix(m4); b.scale.set(size, size, Math.max(.2, p.distanceTo(i + 1 < pts.length ? q : r) / .1)); } }, gold(on){ skin.color.setRGB(...(on ? [3.4, 2.5, .9] : [1, 1, 1])); hair.color.copy(skin.color); } };
  };
  return P;
})();

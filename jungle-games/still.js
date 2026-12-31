// THE SAME PICTURE, LESS WORK (Notion "Quality, performance and security", 2026-12-29). Loaded last by both modes.
// The graphics card likes a few big orders and hates a thousand small ones. Every hanging vine, berry bush and tree root was an
// order of its own (1,600 a frame); here each kind is drawn in one go, animals are one piece per moving part, and things that are
// hidden are no longer worked out. The rules of the games never look at any of this: vines, bushes and animals stay what they were.
'use strict';
(() => {
  const T = THREE, own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // hidden things are not worked out; they are the moment they show again
  const world = T.Object3D.prototype.updateMatrixWorld;
  T.Object3D.prototype.updateMatrixWorld = function(force){ if (this.visible || !this.parent) world.call(this, force); else this.matrixWorldNeedsUpdate = true; };

  // ---------------------------------------------------------------- gluing: parts that never move against each other become one shape
  const jungle = Rainforest.material(0xffffff).onBeforeCompile.toString(), whites = new Map(), tint = new T.Color(), nm = new T.Matrix3(), p = new T.Vector3();
  function white(m){                                                     // a plain colour can live in the corners of the shape: then all share one white paint
    if (!m.isMeshStandardMaterial || m.map || m.bumpMap || m.normalMap || m.emissiveMap || m.transparent || m.vertexColors || m.alphaTest || m.side !== T.FrontSide || (own(m, 'onBeforeCompile') && m.onBeforeCompile.toString() !== jungle)) return null;
    const key = [m.roughness, m.metalness, m.emissive.getHex(), m.emissiveIntensity, m.flatShading, m.fog].join('|');
    if (!whites.has(key)) whites.set(key, new T.MeshStandardMaterial({ color:0xffffff, roughness:m.roughness, metalness:m.metalness, emissive:m.emissive.clone(), emissiveIntensity:m.emissiveIntensity, flatShading:m.flatShading, fog:m.fog, vertexColors:true }));
    return whites.get(key);
  }
  function glued(list, coloured){                                        // list of meshes with the same parent
    let nv = 0, ni = 0, v = 0, k = 0; for (const { geometry:g } of list){ nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = coloured ? null : new Float32Array(nv * 2), col = coloured ? new Float32Array(nv * 3) : null, idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    for (const m of list){
      const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv; m.updateMatrix(); nm.getNormalMatrix(m.matrix);
      if (col){ tint.copy(m.material.color); if (own(m.material, 'onBeforeCompile')) tint.convertSRGBToLinear(); }
      for (let i = 0; i < P.count; i++){ p.fromBufferAttribute(P, i).applyMatrix4(m.matrix).toArray(pos, (v + i) * 3); p.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray(nor, (v + i) * 3);
        if (col) tint.toArray(col, (v + i) * 3); else if (U){ uv[(v + i) * 2] = U.getX(i); uv[(v + i) * 2 + 1] = U.getY(i); } }
      const n = g.index ? g.index.count : P.count; for (let i = 0; i < n; i++) idx[k + i] = v + (g.index ? g.index.getX(i) : i);
      v += P.count; k += n;
    }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3));
    if (uv) geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); if (col) geo.setAttribute('color', new T.BufferAttribute(col, 3)); geo.setIndex(new T.BufferAttribute(idx, 1));
    if (list[0].geometry.attributes.aTint){ geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(nv * 2), 2)); for (const name of ['aTint', 'aFlow', 'skinIndex']){ const a = list[0].geometry.attributes[name], all = new a.array.constructor(nv * a.itemSize); let q = 0; for (const m of list){ all.set(m.geometry.attributes[name].array, q); q += m.geometry.attributes[name].array.length; } geo.setAttribute(name, new T.BufferAttribute(all, a.itemSize, a.normalized)); } }   // sculpted things bring their own paint
    geo.computeBoundingSphere(); return geo;
  }
  /** the direct parts of a group, sorted into shapes: [{ list, geo, mat, cast, get, order }] */
  function sort(group){
    const sets = new Map();
    for (const m of group.children) if (m.isMesh && !m.isInstancedMesh && !m.children.length && m.visible && !Array.isArray(m.material) && m.matrix.determinant() >= 0){
      const w = white(m.material), key = (w || m.material).uuid + m.castShadow + m.receiveShadow + m.renderOrder;
      if (!sets.has(key)) sets.set(key, { list:[], mat:w || m.material, coloured:!!w, cast:m.castShadow, get:m.receiveShadow, order:m.renderOrder }); sets.get(key).list.push(m); }
    return [...sets.values()].map(s => { s.geo = glued(s.list, s.coloured); s.n = s.list.length; return s; });
  }
  const piece = s => { const m = new T.Mesh(s.geo, s.mat); m.castShadow = s.cast; m.receiveShadow = s.get; m.renderOrder = s.order; return m; };
  /** makers of animals, fruit and players: the first of its kind is glued, the others share its shapes */
  function kin(make, groups, name = x => x.id){
    const known = new Map(), fix = (made, id) => {
      const all = groups(made); if (!known.has(id)) known.set(id, all.map(g => { const at = new Map(g.children.map((c, i) => [c, i])); return sort(g).filter(s => s.n > 1).map(s => { s.at = s.list.map(m => at.get(m)); s.list = null; return s; }); }));
      known.get(id).forEach((sets, i) => { const g = all[i], old = g.children.slice(); for (const s of sets){ for (const j of s.at) g.remove(old[j]); g.add(piece(s)); } }); return made; };
    const maker = (...a) => fix(make(...a), name(...a)); maker.fix = fix; return maker;
  }
  makeAnimal = kin(makeAnimal, a => [a.g, ...a.legs, ...a.wings]);
  makeProduce = kin(makeProduce, g => [g]);

  // ---------------------------------------------------------------- one order for many of the same shape, each where it is right now
  class Many {
    constructor(geo, mat, cap, cast, get){ const m = this.m = new T.InstancedMesh(geo, mat, cap); m.count = 0; m.frustumCulled = false; m.castShadow = !!cast; m.receiveShadow = !!get; m.instanceMatrix.setUsage(T.DynamicDrawUsage); this.cap = cap; this.n = 0; scene.add(m); }
    put(mx){ if (this.n < this.cap) mx.toArray(this.m.instanceMatrix.array, 16 * this.n++); }
    show(){ const a = this.m.instanceMatrix; this.m.count = this.n; this.m.visible = this.n > 0; if (this.n){ a.updateRange.offset = 0; a.updateRange.count = this.n * 16; a.needsUpdate = true; } this.n = 0; }
  }
  /** things that never move: taken out of the scene and drawn together */
  function still(list){ if (list.length < 2) return; const a = list[0], m = new Many(a.geometry, a.material, list.length, a.castShadow, a.receiveShadow); for (const o of list){ o.updateMatrix(); m.put(o.matrix); scene.remove(o); } m.show(); }

  const mx = new T.Matrix4(), out = o => { if (o.parent) o.parent.remove(o); }; let draw = () => {};

  if (typeof streamVines === 'function'){                                // ---- single player
    const course = vines.filter(v => !v.pooled), some = course.length || 1;
    const ropes = [new Many(vineGeo, new T.MeshStandardMaterial({ color:0x3d6b20, roughness:.95 }), VPOOL_N + 20, true), new Many(vineGeo, new T.MeshStandardMaterial({ color:0x3d6b20, roughness:.96 }), some, true)];
    const leaves = new Many(vineLeafGeo, vineLeafMat, (VPOOL_N + 20) * 3 + course.reduce((n, v) => n + v.leaves.length, 0));
    const lit = new T.Mesh(vineGeo, ropes[0].m.material); lit.matrixAutoUpdate = false; lit.castShadow = true; lit.frustumCulled = false; scene.add(lit);   // the one you can grab glows
    draw = () => {
      lit.visible = false;
      for (const v of vines){
        const g = v.g; if (!g) continue; if (g.parent) out(g); if (!g.visible) continue; g.updateMatrix(); v.rope.updateMatrix(); mx.multiplyMatrices(g.matrix, v.rope.matrix);
        if (v.mat.emissive.getHex()){ lit.visible = true; lit.material = v.mat; lit.matrix.copy(mx); lit.matrixWorldNeedsUpdate = true; } else ropes[v.pooled ? 0 : 1].put(mx);
        for (const l of v.leaves){ l.m.updateMatrix(); leaves.put(mx.multiplyMatrices(g.matrix, l.m.matrix)); }
      }
      ropes[0].show(); ropes[1].show(); leaves.show();
    };
    still(scene.children.filter(o => o.geometry === rootGeo));           // the roots round every tree
    still(scene.children.filter(o => o.geometry === vineGeo && o.isMesh && !o.isInstancedMesh && o !== lit));   // what the rails hang from
  } else {                                                               // ---- battle royale
    const ropes = new Many(vineGeo, vineMat, 3400), tufts = new Many(G.ico, vines[0] ? vines[0].m.children[0].material : vineMat, 3400);
    const plain = new Map(['berry', 'berry_blue'].map(n => [WildArt.propGeo(n), WildArt.propGeo(n + '_far')])), bushes = new Many(berries[0] ? berries[0].body.geometry : G.ico1, berries[0] ? berries[0].body.material : vineMat, 170, true, true), fruit = new Map();
    weaponModel = kin(weaponModel, m => [m], id => id);
    makeCharacter = kin(makeCharacter, m => [m.body, m.torso, m.head, ...m.legs, ...m.knees, ...m.feet, ...m.arms, ...m.elbows, m.glider, m.pickaxe, ...Object.values(m.wpns)], (elem, skin) => elem + skin);
    ents.forEach(e => makeCharacter.fix(e.model, e.elem + e.skin)); if (preview) makeCharacter.fix(preview, game.elem + SKINS[1]);   // those already standing there
    const near = (x, z, r) => (x - camera.position.x) ** 2 + (z - camera.position.z) ** 2 < r * r;
    draw = () => {
      for (const l of loot){ l.g.visible = near(l.x, l.z, 170); l.g.children[0].visible = near(l.x, l.z, 90); }                 // far away a find is only its light, then nothing (the light has faded out by then)
      for (const v of vines){ const m = v.m; if (m.parent) out(m); if (!m.visible) continue; m.updateMatrix(); ropes.put(m.matrix); const l = m.children[0]; l.updateMatrix(); tufts.put(mx.multiplyMatrices(m.matrix, l.matrix)); }
      for (const b of berries){
        if (b.body.parent){ out(b.body); out(b.fruit); } if (!near(b.x, b.z, 190)) continue; b.g.updateMatrix(); b.body.updateMatrix(); bushes.put(mx.multiplyMatrices(b.g.matrix, b.body.matrix)); if (!b.fruit.visible) continue;
        const far = !near(b.x, b.z, 26), look = (b.kind === 'snake' ? 'red' : b.kind) + (far ? ' far' : ''); if (!fruit.has(look)) fruit.set(look, sort(far ? { children:b.fruit.children.map(m => { const c = m.clone(); c.geometry = plain.get(m.geometry) || m.geometry; return c; }) } : b.fruit).map(s => { const k = new Many(s.geo, s.mat, 170, s.cast, s.get); k.m.renderOrder = s.order; return k; }));
        for (const k of fruit.get(look)) k.put(b.g.matrix);
      }
      ropes.show(); tufts.show(); bushes.show(); for (const all of fruit.values()) for (const k of all) k.show();
    };
  }
  const tick = Rainforest.tick; Rainforest.tick = dt => { tick(dt); draw(); };   // both loops call it right before the picture is made
})();

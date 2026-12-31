// NINJA WRLD - THE GREEN CROWN (Notion 2026-12-25). Reach floor 100 in TRAIN or COMPETE and it is yours for good.
// Cosmetic only, earned only, never sold. Everyone in your online room sees it. "Share" makes a picture of Chase wearing it.
'use strict';
(function(){
  const M = window.NWMeta, HOOK = /crown/.test(location.hash); let has = HOOK || !!(M && M.ls.get('nw_crown', false));
  // a jewelled ring with eight points, mirrored front to back and side to side. Bright materials: the tower is dark
  function build(){
    const g = new THREE.Group(), metal = new THREE.MeshPhongMaterial({ color:0x023f18, emissive:0x003a14, specular:0x3f9a63, shininess:90, side:THREE.DoubleSide }), gem = new THREE.MeshPhongMaterial({ color:0x07813a, emissive:0x05602c, specular:0x9fe8bd, shininess:160, flatShading:true });
    const N = 64, R = 0.112, pos = [], idx = []; for (let i = 0; i <= N; i++){ const a = i/N*Math.PI*2, k = Math.abs(((i/N*8) % 1) - 0.5)*2, big = Math.round(i/N*8) % 2 === 0, top = 0.035 + Math.pow(k, 1.6)*(big ? 0.075 : 0.05), f = 1 + top*0.9;
      pos.push(Math.sin(a)*R, 0, Math.cos(a)*R, Math.sin(a)*R*f, top, Math.cos(a)*R*f); if (i < N){ const b = i*2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); g.add(new THREE.Mesh(geo, metal));
    for (const [y, r] of [[0.004, 0.0085], [0.03, 0.005]]){ const t = new THREE.Mesh(new THREE.TorusGeometry(R*(1 + y*0.9), r, 10, 48), metal); t.rotation.x = Math.PI/2; t.position.y = y; g.add(t); }
    for (let i = 0; i < 8; i++){ const a = i*Math.PI/4, big = i % 2 === 0, top = 0.035 + (big ? 0.075 : 0.05), f = 1 + top*0.9;
      const o = new THREE.Mesh(new THREE.OctahedronGeometry(big ? 0.014 : 0.009), gem); o.position.set(Math.sin(a)*R*f, top + 0.008, Math.cos(a)*R*f); g.add(o);
      const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.012), gem); s.scale.set(0.8, 1.25, 0.8); s.position.set(Math.sin(a)*(R + 0.006), 0.018, Math.cos(a)*(R + 0.006)); g.add(s); }
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.translate(32, 32); x.fillStyle = '#fff'; for (const q of [0, 1]){ x.beginPath(); x.ellipse(0, 0, q ? 3 : 30, q ? 30 : 3, 0, 0, 7); x.fill(); } const tex = new THREE.CanvasTexture(c);
    g.userData.stars = [0, 1, 2].map(i => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map:tex, color:0xd8ffe8, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending })); s.scale.setScalar(0.07); g.add(s); s.userData.i = i; return s; });
    return g;
  }
  function put(h){ if (!h || h.crown || !h.bones || !h.bones.Head) return; h.crown = build(); const seat = attach(h.bones.Head, new THREE.Group()), k = h === chase ? 1.06 : 0.98; h.crown.scale.setScalar(k); h.crown.position.set(0, h === chase ? 0.2 : 0.17, -0.02); h.crown.rotation.x = -0.12; seat.add(h.crown); shining.add(h.crown); }
  const shining = new Set();
  (function tick(){ requestAnimationFrame(tick); if (typeof chase === 'undefined' || !chase) return;
    if (!has && state !== 'boot' && Math.max(reachedC, reachedT) >= 100 && !/#/.test(location.hash)) earn();
    if (has) put(chase); const t = performance.now()/1000;
    for (const c of shining){ if (!c.parent){ shining.delete(c); continue; } for (const s of c.userData.stars){ const u = (t*0.55 + s.userData.i/3) % 1, a = (Math.floor(t*0.55 + s.userData.i/3)*2.4 + s.userData.i*2.1); s.material.opacity = Math.sin(u*Math.PI); s.position.set(Math.sin(a)*0.13, 0.07, Math.cos(a)*0.13); s.scale.setScalar((0.03 + 0.08*Math.sin(u*Math.PI))); } }
  })();
  function earn(){ has = true; if (M) M.ls.set('nw_crown', true); put(chase); button(); if (typeof toast === 'function') toast('FLOOR 100. The green crown is yours'); for (let i = 0; i < 5; i++) tone(523*Math.pow(2, [0, 4, 7, 12, 16][i]/12), 0.6, 'triangle', 0.09, ac && ac.currentTime + i*0.12); }

  // ---------- online: one bit in the messages we already send ----------
  const _emit = Net.emit; Net.emit = function(type, data){ if (has && (type === 'st' || type === 'hello')) data = Object.assign({}, data, { cr:1 }); return _emit.call(this, type, data); };
  const _st = Net.handlers.st; Net.handlers.st = m => { _st(m); if (m.cr === 1){ const r = remotes.get(m.from); if (r) put(r.m); } };

  // ---------- the share picture: 1080 x 1350 ----------
  async function picture(){
    const w = 1080, h = 1350, old = { a:camera.aspect, p:camera.position.clone(), q:camera.quaternion.clone(), f:camera.fov, pr:renderer.getPixelRatio(), s:renderer.getSize(new THREE.Vector2()), fog:scene.fog }, hp = chase.bones.Head.getWorldPosition(new THREE.Vector3()), y = chase.g.rotation.y;
    chase.g.updateMatrixWorld(true); scene.fog = null; const l = new THREE.PointLight(0x7dffb0, 1.6, 6); l.position.set(hp.x + Math.sin(y)*1.2, hp.y + 0.7, hp.z + Math.cos(y)*1.2); scene.add(l);
    camera.fov = 36; camera.aspect = w/h; camera.position.set(hp.x + Math.sin(y + 0.12)*2.05, hp.y + 0.12, hp.z + Math.cos(y + 0.12)*2.05); camera.lookAt(hp.x, hp.y - 0.02, hp.z); camera.updateProjectionMatrix();
    renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.render(scene, camera);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(renderer.domElement, 0, 0, w, h);
    scene.remove(l); scene.fog = old.fog; renderer.setPixelRatio(old.pr); renderer.setSize(old.s.x, old.s.y); camera.fov = old.f; camera.aspect = old.a; camera.position.copy(old.p); camera.quaternion.copy(old.q); camera.updateProjectionMatrix();
    for (const [y0, y1, a0, a1] of [[0, 330, .85, 0], [h - 430, h, 0, .92]]){ const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, `rgba(2,10,20,${a0})`); gr.addColorStop(1, `rgba(2,10,20,${a1})`); g.fillStyle = gr; g.fillRect(0, y0, w, y1 - y0); }
    const fr = LANG === 'fr', T = (s, y, f, col, blur) => { g.font = f; g.fillStyle = col; g.shadowColor = col; g.shadowBlur = blur || 0; g.fillText(s, w/2, y); g.shadowBlur = 0; }; g.textAlign = 'center';
    T('NINJA WRLD', 110, "900 76px 'Bebas Neue',Impact,sans-serif", '#ffffff'); T(fr ? 'ÉTAGE 100' : 'FLOOR 100', h - 190, "900 150px 'Bebas Neue',Impact,sans-serif", '#4dff9d', 34); T(fr ? 'La couronne verte. Gagnée, jamais vendue.' : 'The green crown. Earned, never sold.', h - 110, '700 38px system-ui,sans-serif', '#eafff2');
    g.strokeStyle = '#2fe88a'; g.lineWidth = 10; g.strokeRect(20, 20, w - 40, h - 40); return c;
  }
  async function share(){
    const c = await picture(), blob = await new Promise(r => c.toBlob(r, 'image/png')), file = new File([blob], 'ninja-wrld-floor-100.png', { type:'image/png' });
    try { if (navigator.canShare && navigator.canShare({ files:[file] })){ await navigator.share({ files:[file], text:'Floor 100. NINJA WRLD' }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Picture saved');
  }
  function button(){ if (document.getElementById('btnCrown')) return; const d = document.createElement('div'); d.className = 'btns'; d.innerHTML = '<button class="btn" id="btnCrown" style="border-color:#2fe88a;color:#4dff9d">MY GREEN CROWN<small>SHARE THE PICTURE</small></button>'; const s = $('start'), m = s.querySelector('.modes'); m.parentNode.insertBefore(d, m.nextSibling); d.firstChild.onclick = e => { e.stopPropagation(); share(); }; }
  if (has) button();
  window.Crown = { get has(){ return has; }, earn, put, picture, build };
})();

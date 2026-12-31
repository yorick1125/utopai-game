// NINJA WRLD - CHASE'S BACKSTORY, IN 3D (the designer 2026-12-29). Loaded after crown.js.
// It is told in the meditation room, between two floors: Chase gets up, says one part and acts it out, then sits down again.
// One new part after each floor you clear until all seven are told (saved in nw_story); CHASE'S STORY replays them from the start.
// Who he is comes from the UtopAi notes: British, raised in New York, Japan from 12 to 14 (martial arts), then the UK; Bitcoin and
// freedom led him to cryptography, programming, networking and cybersecurity. It never holds you up: ENTER FLOOR works the whole time.
'use strict';
(function(){
  const M = window.NWMeta, fr = () => LANG === 'fr', D = 8.5;
  const PARTS = [
    ['NEW YORK', 'NEW YORK', 'I was born British, but New York raised me. You learn to read a street there before you learn to read a book.', 'Je suis né britannique, mais c\'est New York qui m\'a élevé. Là-bas, on apprend à lire une rue avant de lire un livre.', 'idle'],
    ['JAPAN, AGE 12', 'JAPON, 12 ANS', 'At twelve I landed in Japan. I did not speak the language. So I learned the one they spoke on the mat.', 'À douze ans, j\'arrive au Japon. Je ne parlais pas la langue. Alors j\'ai appris celle du tatami.', 'boxing'],
    ['JAPAN, AGE 14', 'JAPON, 14 ANS', 'Two years. I got thrown more than anybody. Nobody laughed. They only ever said: again.', 'Deux ans. Personne ne s\'est fait projeter plus que moi. Personne n\'a ri. Ils disaient juste : encore.', 'tkd'],
    ['THE UK', 'LE ROYAUME-UNI', 'Then the UK. Tall grey blocks, fast mouths. I kept my hands up and my head clear.', 'Puis le Royaume-Uni. Des tours grises, des grandes gueules. J\'ai gardé les mains hautes et la tête claire.', 'stance'],
    ['BITCOIN', 'BITCOIN', 'One night I read about Bitcoin. Money nobody can switch off. I had to know how that works.', 'Un soir, je lis sur le Bitcoin. De l\'argent que personne ne peut éteindre. Il fallait que je comprenne.', 'phone'],
    ['THE KEYBOARD', 'LE CLAVIER', 'So: cryptography. Then code. Then networks. Then how people break in, and how you keep them out.', 'Alors : la cryptographie. Puis le code. Puis les réseaux. Puis comment on entre, et comment on l\'empêche.', 'phone'],
    ['THE TOWER', 'LA TOUR', 'Nobody tells me how to live, and I tell nobody how to live. That is freedom. Somebody at the top disagrees. So I climb.', 'Personne ne me dit comment vivre, et je ne le dis à personne. C\'est ça, la liberté. Quelqu\'un en haut n\'est pas d\'accord. Alors je monte.', 'cross'],
  ];
  let told = Math.min(PARTS.length, Math.max(0, +(M && M.ls.get('nw_story', 0)) || 0)), part = -1, t = 0, all = false, k = 0, waiting = false;
  const css = document.createElement('style'); css.textContent = `
#zenStory{display:none;margin:0 auto 12px;padding:10px 16px;max-width:460px;box-sizing:border-box;background:rgba(255,255,255,.86);border:1px solid #8fcbef;border-radius:10px;color:#123a5e;font:600 16px/1.4 system-ui,sans-serif}
#zenStory b{display:block;font-size:12px;letter-spacing:3px;color:#b34d00;margin-bottom:3px}
@media (max-width:700px),(max-height:500px){#zenStory{font-size:14px;padding:7px 12px}}`; document.head.appendChild(css);
  const box = document.createElement('div'); box.id = 'zenStory'; $('zenLine').after(box);
  const btn = document.createElement('button'); btn.className = 'btn zm'; btn.id = 'btnStory'; $('btnZen').parentNode.appendChild(btn);
  function tell(i){ part = i; t = 0; const p = PARTS[i]; box.innerHTML = '<b></b><span></span>'; box.firstChild.textContent = (fr() ? p[1] : p[0]) + '  ' + (i + 1) + ' / ' + PARTS.length; box.lastChild.textContent = '"' + (fr() ? p[3] : p[2]) + '"'; box.style.display = 'block';
    if (i >= told){ told = i + 1; if (M) M.ls.set('nw_story', told); } label(); }
  function stop(){ part = -1; all = false; box.style.display = 'none'; label(); }
  function label(){ btn.style.display = told ? '' : 'none'; btn.textContent = part >= 0 && all ? (part < PARTS.length - 1 ? (fr() ? 'SUITE' : 'NEXT') : (fr() ? 'FIN' : 'DONE')) : (fr() ? 'L\'HISTOIRE DE CHASE' : 'CHASE\'S STORY'); }
  btn.onclick = e => { e.stopPropagation(); waiting = false; if (part >= 0 && all){ if (part < PARTS.length - 1) tell(part + 1); else stop(); } else { all = true; tell(0); } };
  const _enter = enterZen; enterZen = function(){ stop(); k = 0; waiting = told < PARTS.length; return _enter.apply(this, arguments); };
  const _zen = updateZen; updateZen = function(dt){
    if (waiting && zen && zen.t > 4){ waiting = false; tell(told); }                       // his energy is full first, then he talks
    if (part >= 0){ t += dt; if (!all && t > D + 1.5) stop(); }
    k += ((part >= 0 && (all || t < D) ? 1 : 0) - k)*(1 - Math.exp(-dt*3.5));              // up on his feet, and down again: one smooth move
    const act = part >= 0 ? PARTS[part][4] : 'idle', sit = POSES.sit;
    if (k > 0.004 && !DEV_POSE && !DEV_MOVE) POSES.sit = (h, w) => {
      sit(h, w*(1 - k)); if (k < 0.6) return; const u = Math.min(1, (k - 0.6)/0.3);
      if (act === 'phone') phonePose(h);
      else if (act === 'stance' || act === 'cross') POSES.stance(h, u);
      else if (MOVES[act]){ const c = t % 2.4, d = MOVES[act].dur; if (c < d) applyMove(h, {name:act, t:c}); else POSES.stance(h, Math.min(1, (c - d)*5, (2.4 - c)*5)); }
    };
    try { _zen(dt); } finally { POSES.sit = sit; }
    if (zen && chase){ if (act === 'phone' && k > 0.6) chase.phone.visible = true; setEyes(chase, !(k > 0.5)); }
  };
  label();
  window.Story = { PARTS, get told(){ return told; }, set told(v){ told = v; label(); }, get part(){ return part; }, get up(){ return k; }, D };
  // ---------- test: #title-storytest ----------
  if (/storytest/.test(location.hash)) (async () => {
    const out = [], ok = (c, m) => { if (!c) out.push(m); }, wait = ms => new Promise(r => setTimeout(r, ms));
    for (let i = 0; i < 200 && (typeof chase === 'undefined' || !chase || !F && state !== 'title' && i < 60); i++) await wait(250);
    try {
      const run = s => { for (let i = 0; i < s*30; i++) updateZen(1/30); }, hip = () => { chase.g.updateMatrixWorld(true); return chase.bones.Head.getWorldPosition(new V()).y; };
      told = 0; for (let n = 0; n < PARTS.length; n++){
        enterZen(n + 2); ok(part < 0, 'he talks before he sat down'); run(3); const low = hip(); run(2); ok(part === n && told === n + 1, 'floor ' + (n + 2) + ': part ' + part + ' told ' + told); run(2.5); const high = hip();
        ok(high > low + 0.5, 'part ' + n + ': not on his feet (' + low.toFixed(2) + ' ' + high.toFixed(2) + ')'); ok(!$('btnZen').disabled, 'the door is held shut'); ok(box.textContent.includes(PARTS[n][fr() ? 3 : 2]), 'text ' + n);
        ok(chase.phone.visible === (PARTS[n][4] === 'phone'), 'phone ' + n); run(9); ok(part < 0 && box.style.display === 'none', 'part ' + n + ' never ends'); run(2); ok(Math.abs(hip() - low) < 0.06, 'part ' + n + ': he does not sit down again'); restoreFromZen();
      }
      enterZen(9); run(8); ok(part < 0, 'it repeats on its own'); btn.onclick({ stopPropagation(){} }); for (let n = 0; n < PARTS.length; n++){ ok(part === n, 'replay ' + n); run(11); ok(part === n, 'replay goes on without you'); btn.onclick({ stopPropagation(){} }); }
      ok(part < 0, 'replay ends'); const s0 = POSES.sit.toString().includes('aimDir'); ok(s0, 'the sitting pose was not put back'); zenToMenu(); ok(Math.abs(chase.inner.position.y) < 1e-6, 'left the room at the wrong height');
    } catch (e){ out.push('error ' + e.message + ' ' + (e.stack || '').split('\n')[1]); }
    document.title = out.length ? 'STORY TEST FAIL ' + out.slice(0, 5).join(' | ') : 'STORY TEST PASS';
  })();
})();

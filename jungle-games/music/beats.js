// JUNGLE GAMES - the beat player, shared by single player and battle royale (the designer 2026-12-15: 2015-2020 hip hop beats).
// What plays where = music/config.js. All original (tools/make-beats.mjs). Shuffled, never the same one twice until all have played. N = next beat.
// BEATS.play() starts (or carries on), .pause(), .next(), .mute(bool), .level(0..1) for ducking; .pulse() = 0..1, peaks on each beat.
'use strict';
window.BEATS = (() => {
  const CFG = window.JUNGLE_MUSIC || {}, ALL = [['still_floating', 'Still Floating', 132], ['still_floating_menu', 'Still Floating (night)', 132], ['night_vines', 'Night Vines', 141], ['flute_season', 'Flute Season', 150], ['mango_plug', 'Mango Plug', 156], ['pie_neuf_drill', 'Pie-IX Drill', 143], ['golden_hour', 'Golden Hour', 146]];
  const pickList = ids => { const l = (ids || []).map(id => ALL.find(b => b[0] === id)).filter(Boolean); return l.length ? l : ALL; };
  let LIST = pickList(CFG.match), where = 'match';
  const DIR = new URL('.', document.currentScript.src).href, a = new Audio(); a.preload = 'auto'; a.volume = CFG.volume || 0.5;
  let bag = [], cur = null, vol = CFG.volume || 0.5, duck = 1, fails = 0, wanted = false, tag = null;
  const setVol = () => { a.volume = Math.min(1, vol * duck); };
  function label(){
    if (!tag){ tag = document.createElement('div'); tag.id = 'nowPlaying'; tag.style.cssText = 'position:fixed;left:16px;top:44%;z-index:8;pointer-events:none;font:800 15px system-ui,sans-serif;color:#fff;background:rgba(0,0,0,.6);border-left:4px solid #ffd84a;padding:9px 14px;border-radius:0 8px 8px 0;transform:translateX(-120%);transition:transform .35s ease-out'; document.body.appendChild(tag); }
    const touch = matchMedia('(pointer:coarse)').matches; tag.innerHTML = '♪ ' + cur[1] + (touch ? '' : '<span style="opacity:.65;font-weight:600"> · N: next beat</span>'); tag.style.transform = 'translateX(-16px)'; clearTimeout(label.t); label.t = setTimeout(() => { tag.style.transform = 'translateX(-120%)'; }, 3600);
  }
  // 'menu' or 'match': the first song of a scene is always its theme, then the rest shuffled
  function scene(s){
    if (CFG.on === false) return;
    if (s === where && cur){ wanted = true; if (a.paused) a.play().catch(() => {}); return; }
    where = s; LIST = pickList(CFG[s]); bag = LIST.slice(1).sort(() => Math.random() - 0.5); bag.push(LIST[0]); next();
  }
  // browsers only allow sound after the first tap: the menu theme starts there
  const first = () => { removeEventListener('pointerdown', first); removeEventListener('keydown', first); setTimeout(() => { if (!cur) scene('menu'); }, 60); };
  addEventListener('pointerdown', first); addEventListener('keydown', first);
  function next(){
    if (CFG.on === false) return;                                                  // no music for now: config.js
    if (!bag.length){ bag = LIST.slice().sort(() => Math.random() - 0.5); if (bag[bag.length - 1] === cur) bag.unshift(bag.pop()); }
    cur = bag.pop(); a.src = DIR + cur[0] + '.mp3'; wanted = true; a.play().then(() => { fails = 0; label(); }).catch(() => {});
  }
  a.addEventListener('ended', next);
  a.addEventListener('error', () => { if (wanted && ++fails < LIST.length) next(); });      // a missing file never means silence
  addEventListener('keydown', e => { if (e.code === 'KeyN' && !e.repeat && wanted && !a.paused) next(); });
  return { el:a, get LIST(){ return LIST; }, next, scene, get name(){ return cur && cur[1]; },
    play(){ wanted = true; if (!cur) next(); else if (a.paused) a.play().catch(() => {}); },
    pause(){ wanted = false; a.pause(); }, mute(m){ a.muted = !!m; }, volume(v){ vol = v; setVol(); }, level(v){ duck = v; setVol(); },
    beat(t){ return Math.floor((cur && !a.paused ? a.currentTime * cur[2] : t * 140) / 120); },               // which beat we are on (t = fallback clock)
    pulse(){ if (!cur || a.paused) return 0; const b = a.currentTime * cur[2] / 120; return Math.pow(1 - (b - Math.floor(b)), 3); } };   // half-time, the way you nod to it
})();

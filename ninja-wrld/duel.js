// NINJA WRLD - DUEL (the designer 2026-12-11: "when I start a round I need a feeling of I don't know if I'm gonna win or lose").
// Randomising the payout (rush.js) is not enough: if the WIN is certain there is nothing to predict. So now you can lose:
//  1. THEY FIGHT BACK. Both sides have health. One click no longer means one knockout: they cover up, counter, feint and hear
//     you run. Read them:  open -> strike   hands up -> takedown (hold guard + click)   "!" -> guard (late = PARRY, big opening)
//     Sneaking up (crouch) on someone who hasn't noticed you is still a one-move choke.
//  2. THE WALLET CHANGES HANDS. Draining the laptop only starts the last stand: the exit takes seconds to unlock. A rival who
//     drains first carries the wallet and you can knock it out of him; if you go down, you lose. Nobody has won until the gate.
//  3. FAIR MATCHES. Hidden Elo rating per mode: every round draws opponents a bit above or below your level, so you win a bit
//     more than half whatever your skill. The chance shown before the round is that real number - beating it is the rush.
// Nothing is staked or bought. Solo only (online rounds keep their own rules). All the tuning knobs are in T.
'use strict';
(function(){
  const T = {
    START:{ compete:1250, train:1450 }, EDGE:50, SPREAD:110, K_NEW:100, K:44,          // rating: EDGE = how far under your level the average opponent is
    HP:100, REGEN:3, REGEN_AFTER:5, RECOIL:0.6,                         // you
    DRAIN:{ compete:6.5, train:4.5 }, GATE:{ compete:6, train:7 },   // seconds
    HIT:{ jab:9, cross:13, kick:20 }, HURT:{ jab:7, cross:10, kick:14 },
  };
  const D = window.Duel = { T, s:0.3, odds:0.5, hp:T.HP, force:null, log:null };
  const YOU = 'you', clamp = (v, a, b) => Math.max(a, Math.min(b, v)), word = (t, c) => window.NWWord && NWWord(t, c);
  // weapon floors: your reach is the longer one. They still have to step inside it.
  const foeStart = () => Math.min(2.0, rivalStartR() + 0.35), foeHit = () => Math.min(2.1, rivalHitR() + 0.05);
  const guarding = () => !!(window.NWGuard && NWGuard());
  let lastHurt = -99, target = null, crew = 1, nextAtk = 0, dtags = [], done = false;

  // ---- rating (one per mode; never saved under a test hook)
  const key = () => SK('nw_duel_' + MODE), mem = {};
  function load(){
    if (mem[MODE]) return mem[MODE];
    let r = null; try { if (!location.hash) r = JSON.parse(localStorage.getItem(key())); } catch (e) {}
    return mem[MODE] = r && isFinite(r.r) && isFinite(r.n) ? r : { r:T.START[MODE] || 1250, n:0 };
  }
  D.rating = load;
  const gauss = () => Math.sqrt(-2*Math.log(1 - Math.random()))*Math.cos(Math.PI*2*Math.random());
  function draw(n){
    const p = _params(n), c = (MODE === 'compete' ? p.rivals : p.guards) - 1, crowd = MODE === 'compete' ? Math.min(320, c*150) : Math.min(540, c*230);   // one good rival = several weaker ones
    const me = load(), rr = me.r - T.EDGE - Math.max(0, 4 - me.n)*95 + clamp(gauss(), -2, 2)*T.SPREAD;
    D.odds = 1/(1 + Math.pow(10, (rr - me.r)/400));
    D.s = D.force !== null ? D.force : clamp((rr - crowd - 600)/900, -0.3, 1.7);   // how good they are this round: 0 = clumsy, 1 = expert
  }
  function result(won){
    if (done || ONLINE) return; done = true;
    const me = load(); me.r = clamp(me.r + (me.n < 10 ? T.K_NEW : T.K)*((won ? 1 : 0) - D.odds), 250, 2200); me.n++;
    if (!location.hash) try { localStorage.setItem(key(), JSON.stringify(me)); } catch (e) {}
    if (D.log) D.log.push({ won, odds:D.odds, s:D.s, t:now, r:me.r, why:won ? 'win' : D.why || 'time', hp:D.hp });
    // the surprise itself: pay it by how unlikely it was
    if (won && D.odds < 0.5 && window.NWMeta && NWMeta.addBucks) NWMeta.addBucks(Math.round((1 - D.odds)*40), 'UPSET WIN');
  }

  // ---- round setup
  const _params = params;
  params = function(n){
    const p = _params.call(this, n), s = D.s;
    if (ONLINE) return p;
    p.gSpeed *= 0.9 + s*0.25; p.gChase *= 0.9 + s*0.3; p.detect *= 0.85 + s*0.45; p.botSpeed *= 0.88 + s*0.3;
    p.botHack = 10.5 - s*3.5 - (n - 1)*0.012;
    if (MODE !== 'compete') p.guards = Math.min(7, p.guards + (n <= 14 && s > 0.5 ? 1 : 0));
    return p;
  };
  const _start = startFloor;
  startFloor = function(n, quick){
    if (!ONLINE) draw(n);
    dtags.forEach(t => t.remove()); dtags = []; target = null; done = false; D.why = ''; D.hp = T.HP; lastHurt = -99; hurtV.style.opacity = 0;
    const r = _start.call(this, n, quick);
    hud.style.display = ONLINE ? 'none' : '';
    if (ONLINE) return r;
    if (chase) chase.safeUntil = chase.recUntil = 0;
    crew = Math.max(1, foes().length); nextAtk = 0;
    for (const g of foes()){
      const st = Math.random();                              // every one of them fights differently, and you find out the hard way
      g.style = st < .3 ? 'brawler' : st < .55 ? 'counter' : st < .75 ? 'ghost' : 'all';
      g.hp = g.hp0 = 100*(0.66 + D.s*0.5)*(g.style === 'brawler' ? 1.15 : 1)*(0.9 + Math.random()*0.2)/(1 + 0.3*(crew - 1));   // a crowd: each one is weaker
      g.fcd = 0.4; g.stun = g.open = g.guardUntil = g.guardFrom = g.notice = g.awareUntil = 0; g.walk = 0;
    }
    const lap = devices.find(d => d.name === 'LAPTOP'); if (lap){ lap.time = T.DRAIN[MODE]*(1 + (n - 1)/MAX_FLOOR*0.25); lap.bank = 0; }
    const pc = Math.round(D.odds*100), col = pc >= 60 ? '#2ee6ff' : pc >= 45 ? '#ffd86b' : '#ff5a5a';
    const ln = $('sysBody').querySelector('.ln');
    if (ln){
      const d = document.createElement('div'); d.className = 'duelOdds'; d.innerHTML = `<small>CHANCE YOU WIN</small><b style="color:${col}">${pc}%</b>`; ln.parentNode.insertBefore(d, ln);
      if (n === 1 && !quick) ln.innerHTML = `<b>Open</b>: mix punches and kicks<br><b>Hands up</b>: left kick or takedown<br><span class="r">!</span> : dodge${TOUCH ? '' : ' (SHIFT)'} or guard${TOUCH ? '' : ' (hold SPACE)'}. Just in time = PERFECT`;
    }
    hudTick(); return r;
  };

  // ---- awareness: running is loud, crouching is silent
  const dist = g => Math.hypot(P.x - g.x, P.z - g.z);
  const facing = g => Math.abs(wrap(Math.atan2(P.x - g.x, P.z - g.z) - g.yaw));
  D.aware = g => F.holder === YOU || g.awareUntil > now || (MODE !== 'compete' && ((g.seeing && meter > 0.4) || meter >= 0.999));
  function listen(g, dt){
    const d = dist(g), sp = chase.spd || 0, ear = (crouch ? 0.5 : sp > 4 ? 4.4 : sp > 0.5 ? 2.3 : 1.2)*(g.style === 'ghost' ? 1.35 : 1);
    const seen = facing(g) < 0.95 && d < (crouch ? 2.6 : 4);
    if (d < ear || seen || (chase.move && d < 2.5)) g.notice += dt*(1.1 + D.s*1.7)*(seen ? 1.6 : 1); else g.notice = Math.max(0, g.notice - dt*0.6);
    g.notice = Math.min(1.2, g.notice);
    if (g.notice > 0.55){ if (!(g.awareUntil > now) && d < 3.2) tone(720, 0.07, 'triangle', 0.06); g.awareUntil = now + 2.5; }
  }
  D.guarded = g => g.guardUntil > now && now >= g.guardFrom && !(g.open > now) && !g.atk;

  // ---- one opponent fighting you. Returns true when fighting took his turn.
  D.fight = function(g, dt){
    g.walk = 0; listen(g, dt);
    if (g.hp <= 0) return true;                              // finished, about to drop
    if (g.open > now || g.stun > now){ g.atk = null; return true; }
    if (g.atk){ swing(g, dt); return true; }
    const d = dist(g);
    if (chase.downUntil > now || state !== 'play' || !D.aware(g) || d > (g === F.holder ? foeStart() : meleeReach() + 0.4)){ if (d > meleeReach() + 0.8) g.fcd = Math.max(g.fcd, 0.25); return false; }
    target = g;
    g.yaw += wrap(Math.atan2(P.x - g.x, P.z - g.z) - g.yaw)*Math.min(1, dt*9);
    if (d > 1.35 || d < 0.75){
      const k = (d > 1.35 ? 1 : -1)*F.botSpeed*0.7*dt; g.x += (P.x - g.x)/Math.max(d, .01)*k; g.z += (P.z - g.z)/Math.max(d, .01)*k; collide(g, 0.3);
      if (d > 1.35) g.walk = 1.3;
    }
    g.fcd -= dt;
    const busy = foes().filter(o => o !== g && o.atk && !o.atk.show).length;
    if (g.fcd <= 0 && d < foeStart() && now >= nextAtk && busy < (D.s > 0.9 ? 2 : 1)){
      const wind = g.snap ? 0.3 : clamp(0.62 - D.s*0.22, 0.32, 0.7);
      g.atk = { t:-wind, hit:0, mv:rivalMove(), feint:!g.snap && Math.random() < 0.06 + D.s*0.22 + (window.Mind ? Mind.feintOdds() : 0), sure:g.snap }; g.snap = false; g.guardUntil = 0;
      tone(620, 0.06, 'square', 0.05*Math.max(.3, nearVol(g.x, g.z)));
    }
    return true;
  };
  function rest(g){                                          // between two attacks: sometimes hands up, sometimes wide open
    nextAtk = now + (crew > 1 ? Math.max(0.15, 0.7 - D.s*0.4) : 0);
    g.fcd = Math.max(0.45, 1.35 - D.s*0.5)*(g.style === 'brawler' ? 0.75 : 1)*(0.6 + Math.random()*0.8);
    if (Math.random() < 0.22 + D.s*0.3 + (g.style === 'counter' ? 0.2 : 0)){ g.guardFrom = now; g.guardUntil = now + 0.6 + Math.random()*0.8; }
  }
  function swing(g, dt){
    const a = g.atk, M = MOVES[a.mv]; a.t += dt;
    if (a.feint && a.t > -0.12){ if (window.Mind) Mind.feintDone(g); g.atk = null; g.fcd = 0.3 + Math.random()*0.3; return; }
    if (a.t < 0){ g.yaw += wrap(Math.atan2(P.x - g.x, P.z - g.z) - g.yaw)*Math.min(1, dt*10); return; }
    a.seg = a.seg || 0;
    while (a.seg < M.segs.length && a.t >= M.segs[a.seg][1]*M.dur){ swingSfx(M.segs[a.seg][0], nearVol(g.x, g.z)*0.8); a.seg++; }
    while (g.atk === a && a.hit < M.hits.length && a.t >= M.hits[a.hit]*M.dur){
      const last = a.hit === M.hits.length - 1, kind = strikeAt(M, a.hit); a.hit++;
      if (!a.show && state === 'play' && dist(g) < foeHit() && chase.downUntil <= now && !(chase.safeUntil > now)) hitPlayer(last, g, kind);
    }
    if (a.t >= M.dur && g.atk === a){ g.atk = null; if (a.show) g.fcd = 0.6; else rest(g); }
  }
  // you got hit clean (called from hitPlayer, so blocks and parries never get here)
  D.downTime = 1.1;
  D.hurt = function(final, from, kind){
    lastHurt = now; D.hp -= (T.HURT[kind] || 8)*Math.max(0.5, 0.85 + D.s*0.75)/(1 + 0.22*(crew - 1)); target = from;
    const lap = devices.find(d => d.name === 'LAPTOP'); if (lap) lap.bank = (lap.bank || 0)*0.85;
    const mv = chase.move;                                   // he beat you to it: your own move stops (unless it already finished its man)
    if (mv && kind !== 'jab' && mv.g.hp > 0){ mv.g.react = null; chase.move = null; }
    if (final) chase.safeUntil = now + 1.7;
    if (D.hp <= 0){
      D.hp = 0; const who = from.name || 'A GUARD', carry = F.holder === YOU;
      lose(carry ? 'ROBBED' : 'KNOCKED OUT', `${who} ${carry ? 'TOOK THE WALLET' : 'FINISHED YOU'} · FLOOR ${floorN}`);
    }
  };
  // ---- guns (arsenal.js) use THIS health: one bar for you, one for them
  D.shot = function(n, title, sub, from){                    // you were shot / burned by the firewall. true = out
    lastHurt = now; if (from) target = from;
    D.hp -= n; if (D.hp > 0) return false;
    D.hp = 0; lose(F.holder === YOU ? 'ROBBED' : title, sub); return true;
  };
  D.heal = n => { D.hp = Math.min(T.HP, D.hp + n); };
  D.shootFoe = function(g, share, by){                       // a bullet takes that share of his full health. true = he drops
    g.notice = 1; g.awareUntil = now + 4; if (!by) target = g;
    g.hp -= (g.hp0 || 100)*share; if (g.hp > 0) return false;
    g.hp = (g.hp0 || 100)*0.65; g.hack = (g.hack || 0)*0.6; g.open = g.stun = g.guardUntil = 0; g.atk = g.react = null;
    dropWallet(g, by); return true;
  };
  function dropWallet(g, by){                                // the man with the wallet went down: whoever did it has it now
    if (F.holder !== g) return;
    if (by && by.down <= now && !by.elim){ F.holder = by; say(by.name + ' HAS IT', 'DROP HIM BEFORE THE EXIT OPENS', '#ff5a5a'); return; }
    F.holder = YOU; F.won = true; F.reward *= 1.5; say('STOLEN', 'x1.5 · ' + (gate.open ? 'GET OUT' : 'HOLD ON'), '#ffd84a'); chordUp();
  }
  D.lastStanding = function(){                               // battle royale: nobody left, the wallet is yours and the exit opens
    if (F.holder === YOU) return; F.holder = YOU; F.won = true; F.gateAt = now; drawLaptop(true); chordUp();
  };
  D.eliminated = g => dropWallet(g, null);
  function lose(title, sub){ if (done) return; D.why = title; busted(); $('endTitle').textContent = title; $('endSub').textContent = sub; }

  const _move = startMove;
  startMove = function(kind, g){ if (!ONLINE && chase.recUntil > now) return; return _move.call(this, kind, g); };
  // ---- your moves (touch has no spare thumb, so there the takedown comes up by itself against a guard)
  D.kind = (g, behind) => guarding() || (TOUCH && D.guarded(g)) ? 'shoot' : behind && !D.aware(g) && F.holder !== g ? 'choke' : strikeKind(element);
  // one short word under the fight, so his hands stay visible
  D.hint = (g, kind) => g.atk && g.atk.t < 0.2 ? 'GUARD' : kind === 'choke' ? 'CHOKE' : kind === 'shoot' ? (TOUCH ? 'TAKEDOWN' : 'CLICK = TAKEDOWN') : D.guarded(g) ? 'GUARD + CLICK' : 'STRIKE';
  D.takedownWorks = g => D.guarded(g) || g.open > now || !D.aware(g);
  D.start = function(kind, g){
    target = g;
    if (!MOVES[kind].stance) return;
    if (D.aware(g) && !g.atk && !(g.open > now) && Math.random() < (0.1 + D.s*0.33 + (g.style === 'counter' ? 0.12 : 0))*(MOVES[kind].single ? 0.4 : 1)){ g.guardFrom = now + 0.22; g.guardUntil = now + 1.25; }
    g.notice = 1; g.awareUntil = now + 4;
  };
  D.lunge = function(g, dt){                                 // a strike steps in and tracks him a little
    const d = dist(g); chase.g.rotation.y += wrap(Math.atan2(g.x - P.x, g.z - P.z) - chase.g.rotation.y)*Math.min(1, dt*8);
    if (d > 1.15 && !(chase.move && MOVES[chase.move.name].single)){ const k = Math.min(d - 1.1, 2.6*dt); P.x += (g.x - P.x)/d*k; P.z += (g.z - P.z)/d*k; collide(P, 0.32); }
  };
  D.sprawl = function(g){
    g.awareUntil = now + 4; chase.move = null; hitPlayer(false, g, 'cross'); if (state !== 'play') return;
    chase.downUntil = now + 0.8; chase.safeUntil = now + 1.3; word('SPRAWLED', '#ff4d4d'); slamSfx(0.7); rest(g);
  };
  D.land = function(mv, kind, last){                         // false = it did not land clean
    const g = mv.g;
    if (dist(g) > meleeReach() + 0.1 || g.hp <= 0) return false;      // a spear lands from further than a fist
    const S = MOVES[mv.name].single && window.UFC ? UFC.read(mv, g) : null;      // one strike per button (ufc.js)
    if (S){ last = S.last; if (S.seen && !g.atk){ g.guardFrom = now; g.guardUntil = now + 0.9; } }
    if (S && S.low && D.guarded(g)){ g.guardUntil = now; word('HANDS DOWN', '#ffd86b'); }
    if (D.guarded(g)){
      // your combo dies on his guard and leaves you open for a moment: he fires back. Guard it, parry it, or eat it.
      g.hp = Math.max(1, g.hp - 1.5); g.snap = true; g.fcd = 0.06; g.guardUntil = now; chase.move = null; chase.recUntil = now + T.RECOIL*(mv.name === 'rkick' ? 1.5 : 1);
      tone(170, 0.09, 'square', 0.1); word(S && S.seen ? 'HE READ IT' : 'BLOCKED', '#8fa3c4'); return false;
    }
    const open = g.open > now, counter = g.atk && g.atk.t < 0.1, k = open ? 1.7 : counter ? 1.4 : 1;
    g.hp -= (S ? S.dmg : T.HIT[kind] || 10)*(armed() ? 1.1 : 1)*k*(1 + stats().mma.lv*0.006)*(0.85 + Math.random()*0.3)*(sage < 1 ? 0.6 : 1);
    if (counter && !open) word('COUNTER', '#ffd86b');
    const armor = g.atk && !open && (g.atk.sure || Math.random() < 0.15 + D.s*0.4);           // sometimes he walks through it and swings anyway
    if (!armor){ g.atk = null; g.stun = now + (S ? S.stun : 0.42); } sage = Math.min(sageMax(), sage + 3); renderSage();
    if (last && !open){                                      // he covers up after a full combo: mashing walks into a counter
      if (Math.random() < 0.5 + D.s*0.35){ g.guardFrom = now + 0.4; g.guardUntil = now + 1.3; }
      g.fcd = 0.5 + Math.random()*0.5;
    }
    if (g.hp <= 0){ g.hp = 0; g.atk = null; g.react = { kind:mv.name, t:mv.t }; }
    return true;
  };
  D.finish = function(mv){                                   // true = knockout
    const g = mv.g;
    if (mv.name === 'choke') g.hp = 0;
    else if (mv.name === 'shoot'){
      g.hp -= 45;
      if (g.hp > 0){ g.react = null; g.down = now + 2; g.guardUntil = 0; g.awareUntil = now + 6; word('TAKEDOWN', '#ffd86b'); return false; }
    }
    if (g.hp > 0) return false;
    g.hp = g.hp0*0.65; g.hack = (g.hack || 0)*0.6; g.open = g.stun = g.guardUntil = 0; g.awareUntil = now + 20;
    dropWallet(g, null);
    return true;
  };
  D.parried = function(g){ g.atk = null; g.open = now + 1.5; g.guardUntil = 0; g.awareUntil = now + 4; sage = Math.min(sageMax(), sage + 12); renderSage(); };

  // ---- rivals (compete): race, carry, defend
  D.brain = function(r, dt){
    r.hacking = false;
    if (r.state === 'distract') r.state = 'go';
    if (D.fight(r, dt)) return;
    const gx = gate.x, gz = -W + 0.6;                        // the octagon is as deep as it is wide
    if (F.holder === YOU){ if (!goTo(r, P.x, P.z, F.botSpeed*1.06, dt)) r.walk = 1.3; return; }
    if (F.holder){
      const i = rivals.indexOf(r), mine = F.holder === r;
      if (!goTo(r, mine ? gx : clamp(gx + (i % 2 ? 1.6 : -1.6), -W + 1, W - 1), mine ? gz : gz + 1.2, F.botSpeed*(mine ? 0.95 : 0.8), dt)) r.walk = 1.3;
      else r.yaw += wrap(-r.yaw)*Math.min(1, dt*6);         // back to the gate, watching the room
      if (mine && gate.open && Math.hypot(r.x - gx, r.z - gz) < 0.6){ D.why = 'outplayed'; outplayed(r); $('endSub').textContent = `${r.name} GOT OUT WITH THE WALLET · FLOOR ${floorN}`; }
      return;
    }
    const spot = F.lapSpots[r.spot] || F.lapSpots[0], sx = cellX(spot[0]), sz = cellZ(spot[1]);
    if (Math.hypot(r.x - sx, r.z - sz) < 0.35){
      r.yaw += wrap(Math.atan2(F.lap.x - r.x, F.lap.z - r.z) - r.yaw)*Math.min(1, dt*8);
      r.hacking = true; r.hack += dt; if (r.hack >= F.botHack && state === 'play') drained(r);
    } else if (!goTo(r, sx, sz, F.botSpeed, dt)) r.walk = 1.3;
  };
  let brawlT = 0;
  function brawl(dt){                                        // rivals want it too: they drop each other at the laptop
    if ((brawlT -= dt) > 0 || F.holder) return; brawlT = 1;
    const at = rivals.filter(r => r.hacking && r.down <= now && !r.react && !r.atk);
    if (at.length < 2 || Math.random() > 0.3) return;
    at.sort((a, b) => b.hack - a.hack); const [v, k] = at;
    v.down = now + 3.5; v.hack *= 0.7; k.yaw = Math.atan2(v.x - k.x, v.z - k.z); k.atk = { t:0, hit:0, mv:rivalMove(), show:true };
    impactSfx('kick', nearVol(v.x, v.z), true); toast(`${k.name} dropped ${v.name}`);
  }
  function drained(who){
    if (F.holder) return;
    F.holder = who; F.won = who === YOU; F.gateAt = now + T.GATE[MODE] + D.s*1.5; drawLaptop(true);
    if (who === YOU){
      for (const g of foes()) if (g.down > now) g.down = Math.min(g.down, now + 2.2);      // the alarm wakes everyone up
      tone(440, 0.5, 'sawtooth', 0.07, 0, 880); toast('ALARM. Survive until the exit opens.');
    } else { say(who.name + ' HAS IT', 'DROP HIM BEFORE THE EXIT OPENS', '#ff5a5a'); tone(330, 0.6, 'sawtooth', 0.09, 0, 165); }
  }
  D.drained = () => drained(YOU);
  D.canExit = () => F.holder === YOU;

  // ---- poses for whoever is fighting you; true = posed
  D.pose = function(g){
    const m = g.m;
    if (g.down > now) return false;
    if (g.atk){ if (g.atk.t >= 0) applyMove(m, { name:g.atk.mv, t:g.atk.t }); else { POSES.stance(m, 1); turnBone(m, 'Spine1', AY, 0.35*(1 + g.atk.t)); } return true; }
    const snap = Math.max(0, 1 - (now - (g.hitT || -9))*4.5);
    if (snap > 0 || g.open > now){
      const k = Math.max(snap, g.open > now ? 0.55 + 0.15*Math.sin(now*9) : 0);
      turnBone(m, 'Head', AX, -0.6*k); turnBone(m, 'Spine', AX, (snap > 0 ? -0.3 : 0.45)*k); return true;
    }
    if (D.guarded(g)){
      aimDir(m, 'LeftArm', 'LeftForeArm', L(0.22, -0.45, 0.85), 1); aimDir(m, 'LeftForeArm', 'LeftHand', L(-0.3, 0.92, 0.25), 1);
      aimDir(m, 'RightArm', 'RightForeArm', L(-0.22, -0.45, 0.85), 1); aimDir(m, 'RightForeArm', 'RightHand', L(0.3, 0.92, 0.25), 1);
      turnBone(m, 'Spine', AX, 0.15); return true;
    }
    if (D.aware(g) && dist(g) < 2.8 && !g.hacking){ POSES.stance(m, 0.8); return true; }
    return false;
  };

  // ---- HUD: a fighting-game header, mirrored round the clock. Top bar = health, thin bar = the wallet.
  const css = document.createElement('style');
  css.textContent = `#duelHud{position:absolute;left:0;right:0;top:14px;height:0;font-family:'Share Tech Mono',monospace;font-size:12px;color:#cfe3ff;text-shadow:0 1px 3px #000}
#duelHud>div{position:absolute;width:min(230px,21vw)}#duelHud .l{right:calc(50% + 52px);text-align:right}#duelHud .r{left:calc(50% + 52px);text-align:left}
#duelHud .h{height:12px;background:rgba(8,16,34,.75);border:1px solid #2a4a80;position:relative;overflow:hidden}#duelHud .h i,#duelHud .w i{position:absolute;top:0;bottom:0;transition:width .12s}
#duelHud .l i{right:0}#duelHud .r i{left:0}#duelHud .l .h i{background:linear-gradient(270deg,#2ee6ff,#1a6bff)}#duelHud .r .h i{background:linear-gradient(90deg,#ff5a5a,#b5179e)}
#duelHud .w{height:5px;margin-top:3px;background:rgba(8,16,34,.6);position:relative;overflow:hidden}#duelHud .w i{background:#f7931a;box-shadow:0 0 6px #f7931a}
#duelHud .n{margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#duelHud .low i{animation:duelLow .4s infinite alternate}@keyframes duelLow{to{opacity:.35}}
#duelSay{position:fixed;left:50%;top:26%;transform:translate(-50%,-50%);z-index:26;pointer-events:none;text-align:center;opacity:0;transition:opacity .25s;font-family:Orbitron,system-ui,sans-serif;width:94vw}
#duelSay b{display:block;font-size:clamp(24px,5vw,50px);font-weight:900;letter-spacing:3px;text-shadow:0 0 22px currentColor,0 3px 0 #000}#duelSay span{font:700 clamp(14px,2.4vw,20px) 'Share Tech Mono',monospace;color:#fff;text-shadow:0 2px 0 #000}
#duelHurt{position:fixed;inset:0;z-index:4;pointer-events:none;opacity:0;background:radial-gradient(circle,transparent 45%,rgba(255,30,50,.6));transition:opacity .2s}
.duelOdds{margin:6px 0 10px}.duelOdds small{display:block;font:14px 'Share Tech Mono',monospace;letter-spacing:3px;opacity:.8}.duelOdds b{font:900 46px Orbitron,system-ui,sans-serif;text-shadow:0 0 18px currentColor}
.rtag .hb{width:64px;height:5px;margin:3px auto 0;background:rgba(255,255,255,.2)}.rtag .hb i{display:block;height:100%;background:#ff5a5a}.rtag .tip{font-size:19px;letter-spacing:1px}.rtag .warn{font-size:38px;line-height:1}
#detect{top:66px!important}@media (max-width:700px),(max-height:500px){#duelHud{top:140px}#detect{top:184px!important}}`;
  document.head.appendChild(css);
  const hud = document.createElement('div'); hud.id = 'duelHud';
  hud.innerHTML = ['l', 'r'].map(s => `<div class="${s}"><div class="h"><i></i></div><div class="w"><i></i></div><div class="n"></div></div>`).join(''); $('hud').appendChild(hud);
  const side = k => { const d = hud.querySelector('.' + k); return { h:d.children[0], w:d.children[1], n:d.children[2] }; }, A = side('l'), B = side('r');
  const sayEl = document.createElement('div'); sayEl.id = 'duelSay'; sayEl.innerHTML = '<b></b><span></span>'; document.body.appendChild(sayEl);
  const hurtV = document.createElement('div'); hurtV.id = 'duelHurt'; document.body.appendChild(hurtV);
  let sayT = 0;
  function say(a, b, col){ sayEl.children[0].textContent = a; sayEl.children[0].style.color = col; sayEl.children[1].textContent = b; sayEl.style.opacity = 1; clearTimeout(sayT); sayT = setTimeout(() => sayEl.style.opacity = 0, 1700); }
  function chordUp(){ [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, 'triangle', 0.1, ac ? ac.currentTime + i*0.07 : 0)); shake = 0.4; }
  const pct = v => (clamp(v, 0, 1)*100).toFixed(0) + '%';
  function hudTick(){
    const lap = devices.find(d => d.name === 'LAPTOP'); if (!lap) return;
    const near = foes().filter(g => g.down <= now).sort((a, b) => dist(a) - dist(b))[0];
    const t = F.holder && F.holder !== YOU ? F.holder : target && target.down <= now && dist(target) < 4 ? target : near;
    const lead = MODE === 'compete' ? Math.max(0, ...rivals.map(r => r.hack/F.botHack)) : 0;
    $('prompt').style.top = t && dist(t) < 2.6 ? 'calc(50% + 190px)' : '';
    A.h.firstChild.style.width = pct(D.hp/T.HP); A.h.classList.toggle('low', D.hp < 35);
    A.w.firstChild.style.width = pct(F.holder ? (F.holder === YOU ? 1 : 0) : (lap.bank || 0)/(lap.time*hackSpeed())); A.n.textContent = F.holder === YOU ? 'YOU · WALLET' : 'YOU';
    B.h.firstChild.style.width = t ? pct(t.hp/t.hp0) : '0%'; B.w.firstChild.style.width = pct(F.holder ? (F.holder === YOU ? 0 : 1) : lead);
    B.n.textContent = t ? (t.name || 'GUARD') + (F.holder === t ? ' · WALLET' : '') : '';
    hurtV.style.opacity = state === 'play' ? clamp((40 - D.hp)/40, 0, 1)*(0.75 + 0.25*Math.sin(now*7)) : 0;
    if (F.holder){
      const left = Math.max(0, F.gateAt - now);
      $('obj').innerHTML = F.holder === YOU ? `&gt; <span class="g">You have the wallet</span><br>${gate.open ? 'Get to the <b>EXIT</b>' : `Survive · exit opens in <b>${left.toFixed(1)}</b>`}`
        : `&gt; <span class="r">${F.holder.name} has the wallet</span><br>${gate.open ? 'Stop him NOW' : `Knock him out · exit opens in <b>${left.toFixed(1)}</b>`}`;
      if (!gate.open) $('exitTag').textContent = 'EXIT · ' + left.toFixed(1);
    }
    for (const g of guards){                                 // guards have no name tag: give them a small fight tag
      if (!g.dtag){ g.dtag = document.createElement('div'); g.dtag.className = 'rtag'; $('tags').appendChild(g.dtag); dtags.push(g.dtag); }
      const q = new THREE.Vector3(g.x, 2.15, g.z).project(camera), on = g.down <= now && !g.react && q.z < 1 && Math.abs(q.x) < 1.1 && Math.abs(q.y) < 1.1 && (D.aware(g) || g.hp < g.hp0);
      g.dtag.style.display = on ? 'block' : 'none'; if (!on) continue;
      g.dtag.style.left = ((q.x + 1)/2*innerWidth) + 'px'; g.dtag.style.top = ((1 - q.y)/2*innerHeight) + 'px'; g.dtag.innerHTML = D.tag(g);
    }
  }
  D.tag = g => (g.atk && g.atk.t < 0 ? (window.Mind ? Mind.tell(g.atk) : '<div class="warn">!</div>') : g.open > now ? '<div class="tip" style="color:#ffd86b">OPEN</div>' : D.guarded(g) ? '<div class="tip" style="color:#7fb8ff">HANDS UP</div>' : '') + (g.hp < g.hp0 ? `<div class="hb"><i style="width:${pct(g.hp/g.hp0)}"></i></div>` : '');

  // ---- every frame
  const _update = update;
  let beat = 0;
  update = function(dt){
    const r = _update.call(this, dt);
    if (ONLINE || !F || state !== 'play') return r;
    if (now - lastHurt > T.REGEN_AFTER) D.hp = Math.min(T.HP, D.hp + T.REGEN*dt);
    if (MODE === 'compete') brawl(dt); else if (F.holder){ meter = 1; lastSeen = { x:P.x, z:P.z }; }
    if (F.holder && !gate.open && now >= F.gateAt){ gate.open = true; openGate(); if (F.holder === YOU) say('EXIT OPEN', 'RUN', '#2bff7a'); else say('EXIT OPEN', 'LAST CHANCE', '#ff5a5a'); }
    if ((D.hp < 35 || F.holder) && (beat -= dt) <= 0){ beat = D.hp < 35 ? 0.55 : 0.85; tone(58, 0.16, 'sine', 0.35, 0, 40); }   // heartbeat
    hudTick(); return r;
  };

  // ---- results feed the rating; a surprise says so on the banner
  const wrapEnd = (name, won) => { const f = window[name]; window[name] = function(){ if (!ONLINE) result(won); return f.apply(this, arguments); }; };
  wrapEnd('floorCleared', true); wrapEnd('busted', false); wrapEnd('outplayed', false);
  const _show = showResult;
  showResult = function(win, sub, then, hold){
    const p = Math.round(D.odds*100), tail = ONLINE || !done ? '' : win && p < 45 ? ` · UPSET (${p}%)` : !win && p > 62 ? ` · UPSET (${p}%)` : !win && F.holder === YOU ? ' · SO CLOSE' : '';
    sayEl.style.opacity = 0; hurtV.style.opacity = 0;
    return _show.call(this, win, () => (typeof sub === 'function' ? sub() : sub || '') + tail, then, hold);
  };
})();

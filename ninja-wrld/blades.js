// NINJA WRLD - SWORD FIGHTING (the designer 2026-12-30: "the swords like Ghost of Tsushima"). Floors 21-65 (spear, sword, katana) and the testing ground, solo.
//   LEFT CLICK  quick cut, up to five in a row        RIGHT CLICK  heavy cut: breaks his guard (hold it: a dash cut from far away)
//   SPACE       guard. Just before he hits = PARRY, at the last moment = PERFECT PARRY: slow motion, he is wide open
//   SHIFT       dodge      F  technique (costs focus)      H  heal (costs focus)      Q / E  change stance      V  standoff
//   A BLUE spark on his weapon can be parried. A RED one cannot: dodge it.
//   Four stances, one per element, each made to break one kind of weapon: EARTH blades, WATER shields, AIR spears, FIRE great blades.
//   He keeps his guard up. Heavy cuts, parries and dodges wear it down (the white line): at zero he staggers and every cut lands.
// Health, wallet, rating and knockouts stay duel.js. Feet are planted: they step where the body goes. Own poses, own names, no blood.
'use strict';
(function(){
  const K = Weapons.kit, V3 = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ss = u => u*u*(3 - 2*u), TAU = Math.PI*2;
  const T = {
    PARRY:0.30, PERFECT:0.15, BLOCK_COST:8, DODGE:2.9, DODGE_T:0.32, DODGE_WIN:0.32, CHAIN:0.55, BUFFER:0.42,
    LIGHT:12, LAST:19, HEAVY:18, HEAVY_LAST:25, COUNTER:1.9, OPEN:1.4, SKY:40, WINDS:58,
    STAG_LIGHT:7, STAG_HEAVY:22, MATCH:2, STAG_PARRY:46, STAG_DODGE:55, OPEN_T:2.0, REST:0.95, PACE:0.45, PAIR:0.75, DOWN:2.2, HP:1.35, EDGE:0.35,
    FOCUS_HIT:1.6, FOCUS_PARRY:9, FOCUS_PERFECT:20, FOCUS_DODGE:14, FOCUS_KO:10, FOCUS_START:12, HEAL:36, SO_WIN:[0.42, 0.36, 0.31],
  };
  const B = window.Blades = { T, focus:0, stance:0, cam:0, kos:0, parries:0, perfects:0, staggers:0, guard:false, guardT:-9 };
  const solo = () => !!window.Duel && !ONLINE && typeof Forge !== 'undefined' && Forge.on && sculpted('chase');
  B.fits = () => solo() && eraLv() >= 1 && eraLv() <= 3;
  B.on = () => B.fits() && !!F && !!chase;
  const live = () => B.on() && state === 'play' && !paused() && !DEMO, word = (t, c) => window.UFC ? UFC.word(t, c) : NWWord(t, c);
  const dist = g => Math.hypot(g.x - P.x, g.z - P.z), up = g => g.down <= now && !g.react && g.hp > 0, wpn = () => blade();
  const slow = (k, ms) => { Rush.slow = k; Rush.slowUntil = performance.now() + ms; }, stop = ms => { if (performance.now() + ms > Rush.slowUntil) slow(0.05, ms); };
  const spend = n => { sage = Math.max(0, sage - n); renderSage(); }, gain = n => { const a = B.pips(); B.focus = clamp(B.focus + n, 0, 100); if (B.pips() > a) tone(880, 0.3, 'triangle', 0.09, 0, 1320); };
  B.pips = () => Math.floor((B.focus + 0.01)/33.33); B.gain = gain;

  // ---------- stances ----------
  const STANCES = [
    {id:'earth', name:'EARTH STANCE', beats:'katana', tip:'against blades', col:0xffb43a, css:'#ffc45a', move:'b_earth', icon:'M12 3 21 12 12 21 3 12Z'},
    {id:'water', name:'WATER STANCE', beats:'shield', tip:'against shields', col:0x3aa8ff, css:'#5fb8ff', move:'b_water', icon:'M2 9q5-5 10 0t10 0v3q-5 5-10 0t-10 0ZM2 16q5-5 10 0t10 0v3q-5 5-10 0t-10 0Z'},
    {id:'air', name:'AIR STANCE', beats:'spear', tip:'against spears', col:0x8ff0e0, css:'#9ff5e4', move:'b_air', icon:'M3 9h11a3 3 0 1 0-3-3h-3a6 6 0 1 1 6 6H3ZM3 14h13a4 4 0 1 1-4 4h3a1 1 0 1 0 1-1H3Z'},
    {id:'fire', name:'FIRE STANCE', beats:'great', tip:'against great blades', col:0xff5a2a, css:'#ff8a5a', move:'b_fire', icon:'M12 2q1 5 4 8t2 7a6 5 0 0 1-12 0q0-3 2-5q1 2 2 2q-1-7 2-12Z'},
  ];
  const GAP = {katana:1.52, sword:1.52, shield:1.5, spear:2.15, great:1.85}, gapOf = k => GAP[k] || 1.52;      // how far apart they stand when the weapon lands
  const FOE_STANCE = {katana:0, sword:0, shield:1, spear:2, great:3}, st = () => STANCES[B.stance]; B.color = () => st().col;

  // ---------- poses. R = right palm, D = where the weapon points, L = left palm (one-handed), all from his chest: +x his LEFT, +y up, +z forward.
  // tw / lean / lu = twist, lean and lean-in of the body, h = how low he stands, f = feet [left x, left z, right x, right z], spin, hop.
  const F0 = [.16, -.24, -.13, .26], FR = [.17, -.46, -.13, .50], FL = [.13, .50, -.18, -.44], S0 = [.13, .28, -.17, -.26], SL = [.13, .60, -.18, -.42], WIDE = [.30, .02, -.30, -.04];
  const DEF = {R:[-.02, -.30, .32], D:[0, .62, .78], L:[.28, -.16, .10], tw:0, lean:0, lu:0, h:.06, f:F0, spin:0, hop:0, one:0, S:[0, .02, 1]}, KEYS = Object.keys(DEF);
  const mix = (a, b, u) => { const o = {}; for (const k of KEYS){ const x = a[k] === undefined ? DEF[k] : a[k], y = b[k] === undefined ? DEF[k] : b[k]; o[k] = typeof x === 'number' ? x + (y - x)*u : x.map((v, i) => v + (y[i] - v)*u); } return o; };
  const at = (t, o) => Object.assign({t}, o), sample = (keys, f, from) => { let i = 0; while (i < keys.length - 2 && f > keys[i + 1].t) i++; const a = keys[i], b = keys[i + 1], u = ss(clamp((f - a.t)/Math.max(1e-4, b.t - a.t), 0, 1)); return mix(from && i === 0 ? from : a, b, u); };
  const GUARDS = {
    katana:[{R:[-.02, -.28, .33], D:[0, .58, .81], lean:.05, h:.09}, {R:[-.21, -.02, .20], D:[.04, .98, -.10], tw:.34, h:.10, f:S0}, {R:[-.24, -.42, .02], D:[-.24, -.24, -.94], tw:.66, lean:.12, h:.15, f:FL}, {R:[-.05, .40, .10], D:[-.06, .48, -.87], lean:-.05, h:.05, f:S0}],
    spear:[{R:[-.20, -.28, .06], D:[.04, .10, 1], tw:-.40, h:.12, f:S0}, {R:[-.16, -.40, .12], D:[.52, .72, .46], tw:-.2, h:.10, f:S0}, {R:[-.24, -.06, -.02], D:[.05, -.36, .93], tw:-.45, lean:.10, h:.15, f:S0}, {R:[-.24, .30, -.04], D:[.10, -.12, .99], tw:-.42, h:.07, f:S0}],
    great:[{R:[-.22, -.16, .20], D:[-.30, .74, -.60], tw:.30, h:.10, f:S0}],
    shield:[{R:[-.30, -.14, .10], D:[-.16, .76, .62], L:[.10, -.08, .42], tw:-.30, lean:.06, h:.12, f:S0}],
  };
  GUARDS.sword = GUARDS.katana.map((p, i) => Object.assign({}, p, {L:[[.24, -.12, .24], [.26, -.06, .26], [.22, -.02, .34], [.24, .06, .30]][i]}));
  const BLOCKS = {katana:{R:[-.12, .06, .36], D:[.80, .56, .20], lean:-.04, h:.12, f:S0}, sword:{R:[-.16, .02, .36], D:[.70, .68, .20], L:[.18, .12, .36], lean:-.04, h:.12, f:S0}, spear:{R:[-.25, .02, .28], D:[1, .22, .06], lean:-.04, h:.12, f:S0}, great:{R:[-.18, .0, .30], D:[.75, .62, .15], h:.13, f:S0}, shield:{R:[-.32, -.16, .02], D:[-.2, .7, .3], L:[.04, .02, .48], S:[0, .06, 1], tw:-.35, lean:.08, h:.15, f:S0}};
  const CARRY = {katana:{R:[-.30, -.44, -.06], D:[-.20, -.20, -.96], one:1, h:0}, spear:{R:[-.29, -.24, .14], D:[-.05, .97, .18], one:1, h:0}, great:{R:[-.22, .0, .24], D:[-.10, .34, -.94], one:1, h:0}}; CARRY.sword = CARRY.shield = CARRY.katana;
  const RUN = {spear:{R:[-.31, -.32, .02], D:[-.05, .16, .98], one:1, h:0}}, HILT = {R:[.10, -.36, .24], D:[.16, -.26, -.95]}, OUT = {R:[-.04, -.20, .44], D:[.84, .06, .54], tw:-.25};
  const REEL = {R:[-.34, -.42, .14], D:[-.40, -.74, .54], L:[.34, -.36, .12], one:0, tw:.30, lean:.46, h:.20, f:WIDE, S:[.7, -.2, .6]}, FLINCH = {R:[-.32, -.24, .16], D:[-.45, .50, .70], L:[.34, -.10, .16], lean:-.22, h:.10, f:S0, S:[.5, .1, .8]};

  // the cuts (keyframes). They follow on from each other: every one starts where the last one ended.
  const kesa = (a, b, c, d) => [at(a, {R:[-.20, .24, .04], D:[-.28, .78, -.55], tw:.48, lean:-.05, f:F0, h:.08}), at(b, {R:[.06, -.12, .54], D:[.42, -.16, .89], tw:-.12, lean:.20, lu:.12, f:FR, h:.17}), at(c, {R:[.24, -.40, .30], D:[.82, -.50, .28], tw:-.60, lean:.26, lu:.14, f:FR, h:.19}), at(d, {R:[.23, -.38, .29], D:[.80, -.42, .36], tw:-.52, lean:.20, lu:.10, f:FR, h:.15})];
  const rise = (a, b, c, d) => [at(a, {R:[.25, -.40, .14], D:[.70, -.45, -.55], tw:-.64, lean:.18, f:FR, h:.17}), at(b, {R:[-.04, -.02, .55], D:[-.10, .12, .98], tw:.02, lean:.08, lu:.14, f:FL, h:.15}), at(c, {R:[-.36, .22, .22], D:[-.72, .66, -.20], tw:.58, lean:-.05, lu:.10, f:FL, h:.11}), at(d, {R:[-.34, .16, .22], D:[-.66, .72, -.10], tw:.48, lean:0, lu:.08, f:FL, h:.11})];
  const flatL = (a, b, c, d) => [at(a, {R:[-.36, .02, .02], D:[-.80, .12, -.58], tw:.68, lean:.04, f:FL, h:.14}), at(b, {R:[.02, -.06, .56], D:[.12, 0, .99], tw:-.05, lean:.14, lu:.16, f:FR, h:.18}), at(c, {R:[.34, -.08, .26], D:[.93, .02, -.10], tw:-.68, lean:.14, lu:.16, f:FR, h:.19}), at(d, {R:[.33, -.10, .27], D:[.92, .05, .05], tw:-.58, lean:.12, lu:.12, f:FR, h:.16})];
  const flatR = (a, b, c, d) => [at(a, {R:[.30, -.02, .12], D:[.86, .16, -.48], tw:-.68, lean:.05, f:FR, h:.15}), at(b, {R:[-.04, -.04, .56], D:[-.12, .02, .99], tw:.05, lean:.14, lu:.16, f:FL, h:.17}), at(c, {R:[-.38, -.06, .24], D:[-.92, .08, -.20], tw:.68, lean:.12, lu:.14, f:FL, h:.17}), at(d, {R:[-.36, -.08, .25], D:[-.90, .14, -.05], tw:.58, lean:.10, lu:.10, f:FL, h:.14})];
  const over = (a, b, c, d) => [at(a, {R:[-.03, .42, .04], D:[0, .50, -.87], tw:.10, lean:-.18, f:F0, h:.02}), at(b, {R:[-.01, -.10, .57], D:[0, .04, 1], lean:.28, lu:.22, f:FR, h:.22}), at(c, {R:[0, -.40, .42], D:[0, -.50, .87], lean:.42, lu:.24, f:FR, h:.28}), at(d, {R:[0, -.40, .40], D:[0, -.46, .89], lean:.36, lu:.20, f:FR, h:.25})];
  const stab = (a, b, c, d, hi = 0) => [at(a, {R:[-.27, -.24 + hi*.6, -.16], D:[.04, .06 + hi*.3, 1], tw:-.68, lean:-.02, f:S0, h:.14}), at(b, {R:[-.01, -.14 + hi, .54], D:[0, .02 + hi*.6, 1], tw:.24, lean:.24, lu:.28, f:SL, h:.24}), at(c, {R:[-.01, -.14 + hi, .52], D:[0, .02 + hi*.6, 1], tw:.22, lean:.24, lu:.28, f:SL, h:.24}), at(d, {R:[-.12, -.22 + hi*.5, .28], D:[.02, .06, 1], tw:-.10, lean:.14, lu:.16, f:SL, h:.18})];
  const sweep = (a, b, c, d, y = 0) => [at(a, {R:[.18, -.20, .06], D:[-.90, .06 + y, .42], tw:.76, lean:.08, f:SL, h:.16}), at(b, {R:[-.02, -.22, .32], D:[0, -.03 + y, 1], tw:0, lean:.18, lu:.10, f:FR, h:.20}), at(c, {R:[-.20, -.24, .06], D:[.90, -.04 + y, .42], tw:-.76, lean:.16, lu:.10, f:FR, h:.20}), at(d, {R:[-.20, -.24, .08], D:[.84, 0, .54], tw:-.62, lean:.10, lu:.06, f:FR, h:.16})];
  const chop = (a, b, c, d) => [at(a, {R:[-.10, .26, -.04], D:[.05, .78, -.62], tw:.10, lean:-.14, f:S0, h:.04}), at(b, {R:[-.05, -.10, .36], D:[0, -.02, 1], lean:.26, lu:.20, f:SL, h:.22}), at(c, {R:[-.04, -.28, .30], D:[0, -.30, .95], lean:.36, lu:.22, f:SL, h:.27}), at(d, {R:[-.04, -.28, .28], D:[0, -.26, .96], lean:.30, lu:.18, f:SL, h:.23})];
  const cut = (dur, hits, keys, o = {}) => Object.assign({dur, hits, cost:3, label:'CUT DOWN', stance:'ready', blade:true, single:true, reach:2.35, arc:1.15, dmg:T.LIGHT, segs:hits.map((h, i) => [o.snd || 'slashR', Math.max(0, h - .22), h + .02]), keys:[at(0, {})].concat(keys)}, o);
  Object.assign(MOVES, {
    b_c1:cut(.50, [.42], kesa(.20, .42, .54, 1)), b_c2:cut(.48, [.40], rise(.16, .40, .54, 1)), b_c3:cut(.50, [.42], flatL(.18, .42, .56, 1)), b_c4:cut(.50, [.42], flatR(.18, .42, .56, 1)), b_c5:cut(.80, [.46], over(.24, .46, .56, 1), {dmg:T.LAST, last:true}),
    b_s1:cut(.46, [.42], stab(.20, .42, .58, 1), {reach:3.0, arc:.7, snd:'thrust'}), b_s2:cut(.46, [.42], stab(.20, .42, .58, 1, .16), {reach:3.0, arc:.7, snd:'thrust'}), b_s3:cut(.54, [.42], sweep(.20, .42, .58, 1), {reach:2.8, arc:1.7}), b_s5:cut(.82, [.46], chop(.26, .46, .56, 1), {reach:2.9, dmg:T.LAST, last:true}),
    b_earth:cut(.98, [.36, .68], [at(.20, {R:[-.26, -.12, -.08], D:[.06, .06, 1], tw:-.72, lean:-.04, f:F0, h:.14}), at(.36, {R:[0, -.06, .60], D:[0, 0, 1], tw:.24, lean:.26, lu:.32, f:FR, h:.24}), at(.44, {R:[0, -.06, .58], D:[0, 0, 1], tw:.22, lean:.26, lu:.32, f:FR, h:.24}), at(.56, {R:[-.24, -.10, -.02], D:[.05, .05, 1], tw:-.60, lean:.04, f:FR, h:.17}), at(.68, {R:[0, -.02, .61], D:[0, .02, 1], tw:.26, lean:.28, lu:.36, f:[.17, -.50, -.13, .60], h:.26}), at(.80, {R:[0, -.02, .58], D:[0, .02, 1], tw:.22, lean:.26, lu:.34, f:[.17, -.50, -.13, .60], h:.25}), at(1, {R:[-.03, -.22, .40], D:[0, .30, .95], lean:.14, lu:.16, f:FR, h:.17})], {heavy:true, dmg:T.HEAVY, reach:2.7, arc:.8, cost:8, snd:'thrust'}),
    b_water:cut(1.12, [.24, .50, .76], kesa(.12, .24, .32, .36).concat([at(.42, {R:[.26, -.38, .10], D:[.72, -.40, -.56], tw:-.66, lean:.18, f:FR, h:.18}), at(.50, {R:[-.04, -.02, .55], D:[-.10, .12, .98], tw:.02, lean:.10, lu:.16, f:FL, h:.16}), at(.58, {R:[-.36, .20, .22], D:[-.74, .62, -.24], tw:.62, lu:.12, f:FL, h:.13})], flatL(.66, .76, .84, 1)), {heavy:true, dmg:T.HEAVY*.72, reach:2.5, arc:1.5, cost:8}),
    b_air:cut(1.02, [.32, .66], [at(.14, {R:[-.36, .02, .02], D:[-.82, .14, -.56], tw:.70, h:.14, f:FL}), at(.32, {R:[.02, -.04, .56], D:[.12, 0, .99], tw:-.05, lean:.10, lu:.12, h:.14, f:FR}), at(.40, {R:[.34, -.06, .26], D:[.93, .04, -.10], tw:-.66, h:.10, f:FR, spin:.9, hop:.06}), at(.53, {R:[.16, .02, .40], D:[.70, .10, .60], tw:-.40, h:.04, f:F0, spin:3.7, hop:.22}), at(.66, {R:[.02, -.10, .56], D:[.16, -.06, .98], tw:-.05, lean:.20, lu:.18, h:.20, f:FR, spin:TAU}), at(.76, {R:[.32, -.24, .28], D:[.90, -.30, .10], tw:-.66, lean:.24, lu:.18, h:.22, f:FR, spin:TAU}), at(1, {R:[.30, -.26, .30], D:[.88, -.22, .30], tw:-.52, lean:.18, lu:.12, h:.17, f:FR, spin:TAU})], {heavy:true, dmg:T.HEAVY, reach:2.7, arc:2.6, cost:8}),
    b_fire:cut(1.08, [.54], [at(.18, {R:[-.12, .06, .14], D:[-.20, .84, -.50], tw:.30, lean:.16, h:.28, f:F0}), at(.38, {R:[-.03, .44, 0], D:[0, .34, -.94], lean:-.24, h:0, hop:.62, f:[.14, .10, -.14, .12]}), at(.54, {R:[0, -.20, .55], D:[0, -.24, .97], lean:.44, lu:.24, h:.30, f:FR}), at(.62, {R:[0, -.44, .42], D:[0, -.58, .81], lean:.54, lu:.26, h:.34, f:FR}), at(.84, {R:[0, -.44, .42], D:[0, -.56, .83], lean:.52, lu:.26, h:.34, f:FR}), at(1, {R:[-.01, -.38, .38], D:[0, -.30, .95], lean:.30, lu:.16, h:.22, f:FR})], {heavy:true, dmg:T.HEAVY_LAST*1.25, reach:2.6, arc:1.6, cost:10, slam:true, last:true}),
    b_dash:{dur:1e9, cost:8, label:'DASH CUT', segs:[], blade:true}, b_dodge:{dur:1e9, cost:4, label:'DODGE', segs:[], blade:true}, b_sky:{dur:1e9, cost:0, label:'TECHNIQUE', segs:[], blade:true}, b_ko:{dur:0.01, cost:0, label:'CUT DOWN', segs:[], blade:true},
  });
  const CHAINS = {katana:['b_c1', 'b_c2', 'b_c3', 'b_c4', 'b_c5'], sword:['b_c1', 'b_c4', 'b_c3', 'b_c5'], spear:['b_s1', 'b_s2', 'b_s3', 'b_s5']};

  // ---------- them ----------
  const foe = (dur, hits, keys, o = {}) => Object.assign({dur, hits, cost:0, stance:'ready', blade:true, segs:hits.map(h => [o.snd || 'slashR', Math.max(0, h - .2), h + .02]), keys, reach:2.2, run:5.2, label:''}, o);
  const shift = (list, t0, k) => list.map(p => at(t0 + p.t*k, p));
  Object.assign(MOVES, {
    f_ka1:foe(1.05, [.17, .56], kesa(0, .17, .24, .34).concat(rise(.42, .56, .66, 1))), f_ka2:foe(.72, [.26], flatL(0, .26, .38, 1)), f_ka4:foe(.72, [.26], over(0, .26, .36, 1)),
    f_ka3:foe(.90, [.30], [at(0, {R:[-.28, -.02, -.10], D:[.08, .02, 1], tw:-.75, lean:.08, h:.22, f:F0}), at(.30, {R:[0, -.08, .62], D:[0, 0, 1], tw:.26, lean:.34, lu:.36, h:.28, f:FR}), at(.62, {R:[0, -.08, .60], D:[0, 0, 1], tw:.22, lean:.32, lu:.34, h:.27, f:FR}), at(1, {R:[-.03, -.22, .40], D:[0, .3, .95], lean:.12, h:.15, f:FR})], {red:true, run:10.5, snd:'thrust', reach:2.4}),
    f_sh1:foe(.70, [.26], kesa(0, .26, .36, 1).map(p => Object.assign(p, {L:[.20, -.10, .30]}))),
    f_sh3:foe(1.10, [.18, .58], kesa(0, .18, .26, .38).concat(flatR(.44, .58, .68, 1)).map(p => Object.assign(p, {L:[.20, -.10, .28]}))),
    f_sh2:foe(.95, [.30], [at(0, {R:[-.34, -.24, -.06], D:[-.2, .72, -.4], L:[.12, -.12, .16], tw:.62, lean:.02, h:.22, f:F0}), at(.30, {R:[-.36, -.30, -.10], D:[-.3, .4, -.7], L:[-.02, -.02, .60], tw:-.62, lean:.34, lu:.36, h:.22, f:FL}), at(.60, {R:[-.36, -.30, -.10], D:[-.3, .4, -.7], L:[-.02, -.02, .58], tw:-.58, lean:.30, lu:.32, h:.21, f:FL}), at(1, Object.assign({}, GUARDS.shield[0]))], {red:true, run:7.5, snd:'overhead', bash:true}),
    f_sp1:foe(1.05, [.20, .60], stab(0, .20, .30, .38).concat(stab(.46, .60, .70, 1, .14)), {snd:'thrust', reach:2.8}), f_sp2:foe(.72, [.28], stab(0, .28, .42, 1, .10), {snd:'thrust', reach:2.8}),
    f_sp3:foe(1.00, [.34], sweep(0, .34, .46, 1, -.28), {red:true, run:4.5, reach:2.8}),
    f_gr1:foe(.95, [.32], flatL(0, .32, .46, 1), {run:3.6, reach:2.5, big:true}), f_gr3:foe(1.35, [.22, .62], flatR(0, .22, .30, .42).concat(flatL(.48, .62, .72, 1)), {run:3.6, reach:2.5, big:true}),
    f_gr2:foe(1.20, [.30], [at(0, {R:[-.03, .44, 0], D:[0, .40, -.92], lean:-.22, h:.02, f:F0}), at(.30, {R:[0, -.22, .54], D:[0, -.26, .96], lean:.44, lu:.24, h:.28, f:FR}), at(.38, {R:[0, -.44, .42], D:[0, -.56, .83], lean:.52, lu:.26, h:.33, f:FR}), at(.76, {R:[0, -.44, .42], D:[0, -.54, .84], lean:.50, lu:.24, h:.32, f:FR}), at(1, Object.assign({}, GUARDS.great[0]))], {red:true, run:5.0, slam:true, reach:2.6, big:true, snd:'overhead'}),
  });
  const KIND = {
    katana:{hp:1, stag:62, blue:['f_ka1', 'f_ka2', 'f_ka4'], red:['f_ka3'], p:.24, wind:0}, sword:{hp:1, stag:62, blue:['f_ka1', 'f_ka2'], red:['f_ka3'], p:.24, wind:0},
    shield:{hp:1.05, stag:92, blue:['f_sh1', 'f_sh3'], red:['f_sh2'], p:.34, wind:.04}, spear:{hp:.86, stag:54, blue:['f_sp1', 'f_sp2'], red:['f_sp3'], p:.36, wind:.04}, great:{hp:1.55, stag:118, blue:['f_gr1', 'f_gr3'], red:['f_gr2'], p:.48, wind:.18},
  };
  const POOL = {spear:['spear', 'katana'], sword:['katana', 'shield', 'spear'], katana:['katana', 'great', 'spear', 'shield']};
  Object.assign(Duel.T.HURT, {slashR:22, thrust:22, overhead:34});
  B.onFloor = function(){                                    // before the weapons are handed out: who carries what
    B.focus = T.FOCUS_START; B.guard = false; B.guardT = -9; q = null; SO = null; B.stood = false; held = 0; marks.length = 0; Stage.hit.dark = 0; combo = {i:0, t:-9}; nextAtk = 0; drawnT = -9; flash_ = 0; standHint = null;
    if (chase){ chase.wpn = null; rest0(chase); } if (!B.fits()){ for (const g of foes()) g.m.wpn = null; return; }
    const pool = POOL[wpn()], r = mulberry32(floorN*77 + eraLv());
    foes().forEach((g, i) => { const k = window.TG && TG.on ? ['katana', 'shield', 'spear', 'great'][i % 4] : pool[Math.floor(r()*pool.length + i) % pool.length]; arm(g, k); });
  };
  function arm(g, k){ g.wpn = g.m.wpn = k; g.kd = KIND[k]; g.m.wpn = k; rest0(g.m); g.stag = g.stag0 = g.kd.stag; g.blk = false; g.tired = g.clash = 0; g.hits = 0; g.side = Math.random() < .5 ? 1 : -1; g.gp = Math.random()*GUARDS[k].length | 0; if (g.hp0 && !g.kdDone){ g.hp0 *= g.kd.hp*T.HP; g.hp = g.hp0; g.kdDone = true; } }
  const rest0 = h => { h.bl = null; if (h.inner){ h.inner.rotation.y = Math.PI; h.inner.position.set(0, 0, 0); } };
  const _start = startFloor;
  startFloor = function(){ const r = _start.apply(this, arguments); if (B.on()) for (const g of foes()){ if (!g.kd) arm(g, g.m.wpn || 'katana'); else if (!g.kdDone){ g.hp0 *= g.kd.hp*T.HP; g.hp = g.hp0; g.kdDone = true; } } return r; };
  for (const f of ['toMenu', 'enterZen']){ const o = window[f]; window[f] = function(){ if (chase && chase.bl) rest0(chase); SO = null; bars(false); Stage.hit.dark = 0; return o.apply(this, arguments); }; }

  // ---------- sounds: steel, not fists ----------
  const t0 = d => ac ? ac.currentTime + d : 0;
  const clang = (v = 1, hi = 1) => { if (!ac) return; [1870, 2660, 3490, 5230].forEach((f, i) => tone(f*hi*(1 + Math.random()*.03), .32 - i*.05, 'sine', .10*v/(1 + i*.5), 0, f*hi*.985)); sfxNoise(.05, .30*v, 0, 'highpass', 3000, 0, .6); tone(210, .07, 'triangle', .16*v, 0, 120); };
  const slice = (v = 1, big) => { sfxNoise(.13, .42*v, 0, 'bandpass', 4200, 500, .9); tone(big ? 70 : 105, big ? .28 : .14, 'sine', (big ? .55 : .34)*v, 0, 38); };
  const swish = (v = 1, big) => sfxNoise(big ? .26 : .17, .24*v, 0, 'bandpass', big ? 380 : 700, big ? 2100 : 3400, 1.5);
  const ting = red => { tone(red ? 1480 : 2960, .28, 'sine', .11, 0, red ? 1400 : 2920); tone(red ? 740 : 4440, .20, 'triangle', .05); };
  const draw_ = out => { sfxNoise(out ? .22 : .30, .20, 0, 'bandpass', out ? 1800 : 4200, out ? 5200 : 1500, 2.4); if (!out) tone(420, .05, 'square', .05, t0(.28), 260); };

  // ---------- who ----------
  const wish = () => { const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw); let x = 0, z = 0; if (keys.KeyW || keys.ArrowUp){ x += fx; z += fz; } if (keys.KeyS || keys.ArrowDown){ x -= fx; z -= fz; } if (keys.KeyD || keys.ArrowRight){ x += rx; z += rz; } if (keys.KeyA || keys.ArrowLeft){ x -= rx; z -= rz; } const l = Math.hypot(x, z); return l > .25 ? {x:x/l, z:z/l} : null; };
  const clear = (ax, az, bx, bz) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az)/.25); for (let i = 1; i < n; i++){ const x = ax + (bx - ax)*i/n, z = az + (bz - az)*i/n; for (const b of solids) if (x > b.minx - .15 && x < b.maxx + .15 && z > b.minz - .15 && z < b.maxz + .15) return false; } return true; };
  function pick(range, skip){ const dir = wish() || {x:-Math.sin(yaw), z:-Math.cos(yaw)}; let best = null, bs = 1e9; for (const g of foes()){ const d = dist(g); if (!up(g) || d > range || (skip && skip.includes(g))) continue; const a = Math.acos(clamp(((g.x - P.x)*dir.x + (g.z - P.z)*dir.z)/Math.max(d, .01), -1, 1)); const s = a*1.5 + d*.55 - (g.open > now ? .5 : 0); if (a < (d < 2.2 ? 2.4 : 1.25) && s < bs && clear(P.x, P.z, g.x, g.z)){ bs = s; best = g; } } return best; }
  const nearest = r => foes().filter(g => up(g) && dist(g) < r && (Duel.aware(g) || g.tgStatic)).sort((a, b) => dist(a) - dist(b))[0] || null;
  const faceTo = (x, z, k) => { chase.g.rotation.y += wrap(Math.atan2(x - P.x, z - P.z) - chase.g.rotation.y)*k; };

  // ---------- your moves ----------
  let q = null, held = 0, combo = {i:0, t:-9}, drawnT = -9, nextAtk = 0, flash_ = 0, SO = null, standHint = null; const marks = [];
  const busyWith = () => chase.move && chase.move.name;
  B.press = k => { if (live()) q = {k, t:now}; };
  B.drawn = () => !!chase && (now - drawnT < 3.2 || !!nearest(6));
  const recover = mv => { const M = MOVES[mv.name]; return M && M.hits && mv.t > (M.hits[M.hits.length - 1] + (M.heavy ? .13 : .09))*M.dur; };
  function begin(name, g, extra){ const M = MOVES[name]; spend(M.cost); leaveCover(); crouch = false; $('btnCrouch').classList.remove('on'); hackT = 0; hackDev = null; drawnT = now; chase.move = Object.assign({name, t:0, g:g || {hp:1, x:P.x, z:P.z}, tg:g || null, hit:0, from:P.clone(), face:g ? null : (w => w ? Math.atan2(w.x, w.z) : B.drawn() && !chase.spd ? chase.g.rotation.y : yaw + Math.PI)(wish())}, extra);
    if (g && Duel.aware(g) && !g.atk) g.sawT = now; return chase.move; }
  function light(){
    const C = CHAINS[wpn()], i = now - combo.t < T.CHAIN ? (combo.i + 1) % C.length : 0, reach = MOVES[C[i]].reach, g = pick(reach + 2.3); combo = {i, t:now + MOVES[C[i]].dur};
    const mv = begin(C[i], g); if (g && B.counter > now){ mv.counter = true; B.counter = 0; } swish(.9, MOVES[C[i]].last);
  }
  function heavy(){ const g = pick(MOVES[st().move].reach + 2.6); combo.t = -9; begin(st().move, g); swish(1, true); }
  function dashCut(){ const g = pick(8); if (!g) return heavy(); combo.t = -9; begin('b_dash', g, {ph:0}); swish(1, true); FX.dust(P.x, P.z, 9, 1.1); Stage.hit.lines = .8; }
  B.dodge = function(){
    if (!live() || chase.downUntil > now || chase.grabbedUntil > now || now < (B.nextDodge || 0)) return false; const mv = chase.move; if (mv && !(mv.name.startsWith('b_') && !['b_sky', 'b_dash'].includes(mv.name))) return false;
    const th = threat(), n = th.g || nearest(5); let d = wish(); if (!d && n){ const l = Math.max(dist(n), .01); d = {x:(P.x - n.x)/l, z:(P.z - n.z)/l}; } if (!d) d = {x:Math.sin(yaw), z:Math.cos(yaw)};
    const face = n ? Math.atan2(n.x - P.x, n.z - P.z) : chase.g.rotation.y; B.guard = false; begin('b_dodge', null, {dir:d, face, side:Math.sin(Math.atan2(d.x, d.z) - face), back:Math.cos(Math.atan2(d.x, d.z) - face)}); chase.safeUntil = Math.max(chase.safeUntil || 0, now + T.DODGE_T + .06); chase.recUntil = 0; B.nextDodge = now + .40; FX.dust(P.x, P.z, 7, .9); sfxNoise(.18, .2, 0, 'bandpass', 900, 3200, 1.4);
    if (th.g && th.s < T.DODGE_WIN){ const g = th.g, red = g.atk && MOVES[g.atk.mv].red; g.atk = null; g.tired = now + 1.3; wear(g, T.STAG_DODGE*(red ? 1.4 : 1)); gain(T.FOCUS_DODGE); B.counter = now + 1.3; slow(.28, 620); word('PERFECT DODGE', '#4fd8ff'); tone(980, .35, 'sine', .12, 0, 420); FX.ring(P.x, P.z, 2.6, 0x4fd8ff, .7); Stage.hit.zoom = .7; Stage.hit.tint = [.55, .85, 1]; Stage.hit.tintK = .16; }
    return true; };
  B.heal = function(){ if (!live() || B.pips() < 1 || Duel.hp >= Duel.T.HP - 1) return false; B.focus -= 33.33; Duel.heal(T.HEAL); word('+' + T.HEAL + ' HEALTH', '#7dffb0'); tone(520, .3, 'sine', .12, 0, 1040); FX.ring(P.x, P.z, 1.5, 0x7dffb0, .7); FX.rise(P.x, P.z, 0x7dffb0, 16); return true; };
  B.setStance = function(i){ i = (i + 4) % 4; if (i === B.stance) return; B.stance = i; drawnT = now; flash_ = now; tone(330 + i*70, .10, 'triangle', .08, 0, 420 + i*90); if (chase) FX.ring(P.x, P.z, 1.0, st().col, .4); };
  function technique(){
    const p = B.pips(); if (p < 1) return word('NOT ENOUGH FOCUS', '#8fa3c4'); const all = p >= 3, g = pick(7.5) || nearest(7.5); if (!g) return word('NOBODY IN REACH', '#8fa3c4');
    const list = [g]; if (all) for (const o of foes().filter(o => o !== g && up(o) && dist(o) < 9 && clear(P.x, P.z, o.x, o.z)).sort((a, b) => dist(a) - dist(b)).slice(0, 2)) list.push(o);
    B.focus -= all ? 99.9 : 33.33; B.focus = Math.max(0, B.focus); begin('b_sky', g, {list, all, i:0, ph:0, pt:0, cuts:[]}); word(all ? 'THREE WINDS' : 'SKY CUT', st().css); tone(90, .7, 'sine', .4, 0, 45); tone(660, .5, 'triangle', .08, 0, 1320); draw_(false);
  }
  const TICK = {
    b_dodge(mv, dt){ mv.t += dt; const u = clamp(mv.t/T.DODGE_T, 0, 1), v = T.DODGE/T.DODGE_T*(1.7 - 1.4*u); P.x += mv.dir.x*v*dt; P.z += mv.dir.z*v*dt; collide(P, .32); chase.g.rotation.y += wrap(mv.face - chase.g.rotation.y)*Math.min(1, dt*18); if (u >= 1) chase.move = null; },
    b_dash(mv, dt){                                          // hold the heavy cut: across the room in one step, blade first
      mv.t += dt; const g = mv.g, d = dist(g); faceTo(g.x, g.z, 1); chase.safeUntil = Math.max(chase.safeUntil || 0, now + .05);
      if (mv.ph === 0){ const s = Math.min(Math.max(0, d - 1.7), 19*dt); P.x += (g.x - P.x)/Math.max(d, .01)*s; P.z += (g.z - P.z)/Math.max(d, .01)*s; collide(P, .32); if (d - s <= 1.8 || mv.t > .55){ chase.move = null; if (d - s < 2.4){ const m = begin('b_c3', g); m.t = MOVES.b_c3.dur*.24; m.dash = true; } } } },
    b_sky(mv, dt){                                           // gone - and only then do they fall
      mv.t += dt; mv.pt += dt; chase.safeUntil = now + .5; for (const g of mv.list){ g.stun = Math.max(g.stun || 0, now + .3); g.atk = null; }
      const g = mv.list[mv.i];
      if (mv.ph === 0){ Stage.hit.dark = Math.min(.55, mv.pt*4); faceTo(g.x, g.z, Math.min(1, dt*20)); if (Math.random() < .7) FX.rise(P.x, P.z, st().col, 2); if (mv.pt > (mv.i ? .10 : .30)){ mv.ph = 1; mv.pt = 0; const a = Math.atan2(g.x - P.x, g.z - P.z), e = {x:g.x + Math.sin(a)*1.5, z:g.z + Math.cos(a)*1.5}; collide(e, .34); mv.a = {x:P.x, z:P.z}; mv.b = e; chase.g.rotation.y = a; swish(1.2, true); Stage.hit.lines = 1; Stage.hit.zoom = .8; FX.dust(P.x, P.z, 8, 1.2); } }
      else if (mv.ph === 1){ const u = clamp(mv.pt/.09, 0, 1); P.x = mv.a.x + (mv.b.x - mv.a.x)*u; P.z = mv.a.z + (mv.b.z - mv.a.z)*u; if (u >= 1){ const d = new V3(mv.b.x - mv.a.x, 0, mv.b.z - mv.a.z).normalize(); mv.cuts.push({g, d}); FX.slash(new V3(g.x, 1.25, g.z), d, st().col, 2.2); mv.ph = 0; mv.pt = 0; mv.i++; if (mv.i >= mv.list.length){ mv.ph = 2; } } }
      else if (mv.pt > .30 && !mv.done){ mv.done = true; Stage.hit.dark = 0; slow(.25, 260); draw_(false); for (const c of mv.cuts) if (c.g.down <= now && !c.g.react) land(c.g, {dmg:mv.all ? T.WINDS : T.SKY, stag:200, kind:'overhead', dir:c.d, power:1.3, tech:true}); }
      else if (mv.done && mv.pt > .62){ Stage.hit.dark = 0; chase.move = null; } },
  };
  // one of the planted cuts
  function cutTick(mv, dt){
    const M = MOVES[mv.name], h0 = M.hits[0]*M.dur, g = mv.tg; const was = mv.t; mv.t += dt;
    if (g && up(g)){ faceTo(g.x, g.z, Math.min(1, dt*14)); const d = dist(g), next = M.hits.find(h => h*M.dur > was), left = next === undefined ? 0 : next*M.dur - was; const gp = gapOf(wpn()); if (left > 0 && d > gp + .05){ const s = Math.min(d - gp, Math.min(M.heavy ? 11 : 9, (d - gp)/Math.max(left, dt))*dt); P.x += (g.x - P.x)/d*s; P.z += (g.z - P.z)/d*s; collide(P, .32); } }
    else { if (mv.face !== null && mv.face !== undefined) chase.g.rotation.y += wrap(mv.face - chase.g.rotation.y)*Math.min(1, dt*14); if (mv.t < h0){ P.x += Math.sin(chase.g.rotation.y)*1.6*dt; P.z += Math.cos(chase.g.rotation.y)*1.6*dt; collide(P, .32); } }
    mv.seg = mv.seg || 0; while (mv.seg < M.segs.length && mv.t >= M.segs[mv.seg][1]*M.dur){ if (mv.seg) swish(.9, M.heavy); mv.seg++; }
    while (mv.hit < M.hits.length && mv.t >= M.hits[mv.hit]*M.dur){ const i = mv.hit++; if (M.slam){ const a = chase.g.rotation.y; FX.slam(P.x + Math.sin(a)*1.2, P.z + Math.cos(a)*1.2, .7, st().col); slamSfx0(.6); } strike(mv, M, i); if (chase.move !== mv) return; }
    if (mv.t >= M.dur){ combo.t = Math.max(combo.t, now); chase.move = null; }
  }
  const slamSfx0 = v => { tone(58, .35, 'sine', .8*v, 0, 32); sfxNoise(.3, .35*v, 0, 'lowpass', 700, 90, .7); };
  function strike(mv, M, i){
    let any = false; const a = chase.g.rotation.y, last = i === M.hits.length - 1;
    for (const g of foes()){ if (g.down > now || g.react || g.hp <= 0) continue; const d = dist(g); if (d > M.reach) continue; const off = Math.abs(wrap(Math.atan2(g.x - P.x, g.z - P.z) - a)); if (off > (d < 1.1 ? 1.9 : M.arc) && g !== mv.tg) continue;
      any = true; land(g, {dmg:M.dmg*(M.heavy && last && M.hits.length > 1 ? 1.2 : 1)*(mv.dash ? 1.7 : 1), stag:M.heavy || mv.dash ? T.STAG_HEAVY*(STANCES[B.stance].beats === g.wpn || (g.wpn === 'sword' && B.stance === 0) ? T.MATCH : 1)*(M.hits.length > 2 ? .62 : M.hits.length > 1 ? .8 : 1.35) : T.STAG_LIGHT, heavy:!!M.heavy || !!mv.dash, last:!!M.last, counter:mv.counter, kind:M.segs[Math.min(i, M.segs.length - 1)][0], dir:null, power:M.last || mv.dash ? .95 : M.heavy ? .8 : .5, side:/c2|c4/.test(mv.name) ? -1 : 1}); if (chase.move !== mv) return; }
    if (!any && M.heavy) Stage.hit.zoom = Math.max(Stage.hit.zoom, .15);
  }
  const wear = (g, n) => { if (g.open > now || !g.stag0) return; g.stag -= n; g.stagT = now; if (g.stag <= 0) stagger(g); };
  function stagger(g){ g.open = now + T.OPEN_T; g.stag = g.stag0; g.atk = null; g.blk = false; g.guardUntil = 0; g.hits = 0; B.staggers++; const p = new V3(g.x, 1.3, g.z); FX.hit(p, new V3(0, 0, 0), .7, 0xffffff, 'parry'); clang(1, .55); tone(150, .3, 'square', .10, 0, 60); word('STAGGERED', '#ffffff'); shake = .3; }
  // a cut reaches him
  function land(g, c){
    const dx = g.x - P.x, dz = g.z - P.z, l = Math.max(.01, Math.hypot(dx, dz)), dir = c.dir || new V3(dx/l, 0, dz/l), p = new V3(g.x, 1.32, g.z).addScaledVector(dir, -.22), aware = Duel.aware(g) || g.tgStatic, open = g.open > now; g.notice = 1; g.awareUntil = now + 5; drawnT = now;
    if (!c.tech && !open && g.blk && !c.counter){            // his guard is up: steel on steel
      const q0 = p.clone().addScaledVector(dir, -.24); q0.y = 1.38; FX.hit(q0, dir, c.heavy ? .55 : .25, 0xffd27a, 'clash'); clang(c.heavy ? 1.1 : .75, c.heavy ? .8 : 1.1); g.clash = now + .24; g.x += dir.x*(c.heavy ? .28 : .10); g.z += dir.z*(c.heavy ? .28 : .10); collide(g, .3); stop(c.heavy ? 70 : 32); shake = Math.max(shake, c.heavy ? .22 : .1);
      const match = c.heavy && c.stag > T.STAG_HEAVY; wear(g, c.stag); g.hits++; if (g.open > now) return; if (match) g.good = now + .5;
      if (!c.heavy && g.hits >= 2 && !g.tgStatic && Math.random() < .28 + Duel.s*.30){ g.snap = true; g.fcd = .02; g.hits = 0; chase.recUntil = now + .16; } return; }
    const mid = g.atk && g.atk.t > -.5, k = (open ? T.OPEN : mid ? 1.2 : !aware ? 2 : 1)*(c.counter ? T.COUNTER : 1)*(1 + stats().mma.lv*.006)*(.9 + Math.random()*.2)*(sage < 1 ? .7 : 1);
    g.hp -= c.dmg*k; g.hitT = now; g.hitS = c.side || 1; gain(T.FOCUS_HIT); sage = Math.min(sageMax(), sage + 4); renderSage();
    const armour = !open && !c.heavy && !c.tech && !c.counter && g.atk && (g.wpn === 'great' || g.atk.t > -.30);      // once his blade has sparked a quick cut does not stop him if (!armour) g.atk = null; if (!open && !armour){ g.stun = now + (c.heavy ? .60 : .40); g.chain = (g.chainT > now ? g.chain : 0) + 1; g.chainT = now + 1.2; if (g.chain >= 3){ g.chain = 0; g.stun = now + .14; g.quick = now + 1.2; g.fcd = .05; } } wear(g, c.heavy ? c.stag*.5 : T.STAG_LIGHT*.6);
    const out = g.hp <= 0; g.x += dir.x*(out ? .35 : c.heavy ? .32 : .16); g.z += dir.z*(out ? .35 : c.heavy ? .32 : .16); collide(g, .3);
    FX.hit(p, dir, out ? 1.25 : c.power, st().col, 'blade'); FX.slash(p, new V3(-dir.z*(c.side || 1), c.kind === 'thrust' ? .05 : c.last ? 1.6 : -.55*(c.side || 1), dir.x*(c.side || 1)), st().col, c.kind === 'thrust' ? .6 : 1 + c.power*.5); FX.flash(g.m, 0xffffff, out ? 1 : .7); slice(out ? 1.2 : .8, c.heavy || out); shake = out ? .4 : c.heavy ? .3 : .16; Arena.cheer = Math.min(1.5, (Arena.cheer || 0) + .1);
    if (c.counter) word('COUNTER', '#ffd86b'); if (g.tgStatic && window.TG) TG.hits++;
    if (out){ stop(120); fell(g, c.tech); } else stop(c.heavy ? 75 : 40);
  }
  function fell(g, tech){ g.hp = 0; g.atk = null; g.blk = false; g.open = g.stun = 0; g.react = {kind:'felled', t:0}; B.kos++; gain(T.FOCUS_KO); falling.push(g); Arena.cheer = 1.6; if (!tech && foes().filter(o => o !== g && up(o) && Duel.aware(o) && dist(o) < 9).length === 0) slow(.30, 520); }
  const falling = [];
  function fallTick(dt){ for (let i = falling.length; i--;){ const g = falling[i]; if (!g.react || g.react.kind !== 'felled' || !foes().includes(g)){ falling.splice(i, 1); continue; } g.react.t += dt; if (g.react.t < .95) continue; falling.splice(i, 1);      // through the game's own knockout: wallet, K.O. time, rewards
      const keep = chase.move, r = chase.g.rotation.y; g.react = {kind:'b_ko', t:.01}; chase.move = {name:'b_ko', t:.01, g, hit:0, from:P.clone()}; updateMove(.001); if (g.down > now) g.down = now + (g.down - now)*(MODE === 'compete' ? 1 : T.DOWN); if (state === 'play'){ chase.move = keep; chase.g.rotation.y = r; } g.stag = g.stag0; g.open = 0; } }

  // ---------- their blade reaches you ----------
  const _hit = hitPlayer;
  hitPlayer = function(final, from, kind){
    if (!B.on() || !from || !from.kd) return _hit.apply(this, arguments);
    if (chase.safeUntil > now || state !== 'play') return; const M = from.atk ? MOVES[from.atk.mv] : {}, red = !!M.red, since = now - B.guardT, d = new V3(from.x - P.x, 0, from.z - P.z).normalize(), p = new V3(P.x, 1.40, P.z).addScaledVector(d, .52);
    if (M.slam) FX.slam((P.x + from.x)/2, (P.z + from.z)/2, .5, 0xff3a3a);
    const free = !chase.move || recover(chase.move) || (chase.move.name.startsWith('b_') && since < T.PARRY);
    if (B.guard && free && !red){
      chase.g.rotation.y = Math.atan2(from.x - P.x, from.z - P.z); if (chase.move) chase.move = null; chase.blT = now;
      if (since <= T.PARRY){ const perfect = since <= T.PERFECT; from.atk = null; from.snap = false; from.tired = now + 1.2; from.stun = now + (perfect ? .8 : .5); B.parries++; B.guardT = -9; B.counter = now + 1.2; sage = Math.min(sageMax(), sage + 10); renderSage(); from.x -= -d.x*.2; from.z -= -d.z*.2; collide(from, .3);
        if (perfect){ B.perfects++; gain(T.FOCUS_PERFECT); FX.hit(p, d, 1, 0x4fd8ff, 'parry'); clang(1.3, 1.25); slow(.24, 560); from.stag = 0; wear(from, 1); word('PERFECT PARRY', '#4fd8ff'); }
        else { gain(T.FOCUS_PARRY); FX.hit(p, d, .7, 0x8fe4ff, 'clash'); clang(1.1, 1.05); slow(.4, 160); wear(from, T.STAG_PARRY); word('PARRY', '#8fe4ff'); } shake = .18; return; }
      if (sage >= T.BLOCK_COST){ spend(T.BLOCK_COST); FX.hit(p, d, .35, 0xffd27a, 'clash'); clang(M.big ? 1.2 : .8, M.big ? .7 : .95); const b = M.big ? .5 : .22; P.x -= d.x*b; P.z -= d.z*b; collide(P, .32); shake = M.big ? .25 : .12; return; }
      B.guard = false; word('GUARD BROKEN', '#ff4d4d');
    }
    // both blades meet
    const mv = chase.move; if (!red && mv && MOVES[mv.name].hits && mv.hit < MOVES[mv.name].hits.length && MOVES[mv.name].hits[mv.hit]*MOVES[mv.name].dur - mv.t < .07){ FX.hit(p, d, .5, 0xffd27a, 'clash'); clang(1.1, .9); from.stun = now + .3; from.atk = null; chase.move = null; chase.recUntil = now + .12; stop(80); return; }
    slice(red ? 1.1 : .8, red); B.focus = Math.max(0, B.focus - 4); combo.t = -9; return _hit.call(this, red, from, red ? 'overhead' : 'slashR');
  };
  function threat(){ let s = 9, who = null; for (const g of foes()){ const a = g.atk; if (!a || a.show || g.down > now || !g.kd || dist(g) > 3.6) continue; const M = MOVES[a.mv], h = M.hits[a.hit]; if (h === undefined) continue; const t = h*M.dur - a.t; if (t < s && t > -.04){ s = t; who = g; } } return {s, g:who}; }
  B.threat = threat;

  // ---------- how they fight ----------
  function listen(g, dt){
    const d = dist(g), sp = chase.spd || 0, ear = (crouch ? .5 : sp > 4 ? 4.4 : sp > .5 ? 2.3 : 1.2)*(g.style === 'ghost' ? 1.35 : 1), seen = Math.abs(wrap(Math.atan2(P.x - g.x, P.z - g.z) - g.yaw)) < .95 && d < (crouch ? 2.6 : 5);
    if (d < ear || seen || (chase.move && d < 3)) g.notice += dt*(1.1 + Duel.s*1.7)*(seen ? 1.6 : 1); else g.notice = Math.max(0, g.notice - dt*.6);
    g.notice = Math.min(1.2, g.notice); if (g.notice > .55){ if (!(g.awareUntil > now) && d < 4) tone(720, .07, 'triangle', .06); g.awareUntil = now + 2.5; } }
  const _fight = Duel.fight;
  Duel.fight = function(g, dt){
    if (!B.on() || !g.kd) return _fight.apply(this, arguments);
    g.walk = 0; listen(g, dt); g.blk = false; if (g.stag < g.stag0 && now - (g.stagT || -9) > 3) g.stag = Math.min(g.stag0, g.stag + 26*dt);
    if (g.hp <= 0) return true; if (!(g.open > now)) g.fcd -= dt*.5; if (g.open > now || g.stun > now || g.clash > now){ g.atk = null; g.blk = g.clash > now; return true; }
    if (g.atk){ swing(g, dt); return true; }
    const d = dist(g), s = Duel.s + T.EDGE; if (chase.downUntil > now || state !== 'play' || !Duel.aware(g) || d > (g === F.holder ? 2.6 : 3.7)){ if (d > 4) g.fcd = Math.max(g.fcd, .3); return false; }
    g.yaw += wrap(Math.atan2(P.x - g.x, P.z - g.z) - g.yaw)*Math.min(1, dt*9); g.blk = !(g.tired > now) && !g.hacking;
    g.fcd -= dt; const busy = foes().filter(o => o !== g && o.atk && !o.atk.show).length, mine = g.fcd <= .1 && now >= nextAtk && busy < (s > T.PAIR ? 2 : 1);
    // keep the distance: in when it is his turn, round you when it is not
    const gp = gapOf(g.wpn), want = mine ? gp + .45 : foes().length > 1 && busy ? 3.0 : gp + .92, k = clamp((d - want)*2.4, -1, 1)*F.botSpeed*.52, ux = (P.x - g.x)/Math.max(d, .01), uz = (P.z - g.z)/Math.max(d, .01); g.x += ux*k*dt; g.z += uz*k*dt; if (!mine){ const c = .55*g.side; g.x += uz*c*dt; g.z -= ux*c*dt; if (Math.random() < dt*.35) g.side *= -1; } const bx = g.x, bz = g.z; collide(g, .3); if (Math.hypot(g.x - bx, g.z - bz) > .01) g.side *= -1;
    for (const o of foes()) if (o !== g && o.down <= now){ const a = g.x - o.x, b = g.z - o.z, l = Math.hypot(a, b); if (l < 1.1 && l > .01){ g.x += a/l*dt*1.4; g.z += b/l*dt*1.4; } }
    if (g.fcd <= 0 && mine && d < gp + 1.15){ const kd = g.kd, red = !g.snap && Math.random() < kd.p*(.7 + clamp(s, 0, 1)*.5), L = red ? kd.red : kd.blue, wind = (g.snap || g.quick > now ? .34 : clamp(.70 - s*.20, .42, .78)) + kd.wind; g.atk = {t:-wind, w:wind, hit:0, mv:L[Math.random()*L.length | 0], feint:!g.snap && !red && Math.random() < .05 + clamp(s, 0, 1.4)*.17 + (window.Mind ? Mind.feintOdds()*.6 : 0)}; g.snap = false; g.quick = 0; if (nearVol(g.x, g.z) > .3) tone(300, .05, 'triangle', .04); }
    return true; };
  function swing(g, dt){
    const a = g.atk, M = MOVES[a.mv]; a.t += dt; const h = g.m, w = h.kit && h.kit.katana;
    if (!a.gl && a.t > -.34 && !a.feint){ a.gl = 1; ting(M.red); const c = M.red ? 0xff3434 : 0x49b4ff; if (w){ const tip = new V3(0, 0, w.userData.tip || 1).applyMatrix4(w.matrixWorld); FX.put(0, tip, null, .26, .34, c); FX.put(9, tip, null, .30, .8, c, {a:.8}); if (M.red) FX.put(1, tip, null, .32, .6, c); } }
    if (w && a.gl) w.userData.glint(M.red ? 0xff3434 : 0x49b4ff, clamp(1 - (a.t + .34)/.5, 0, 1));
    if (a.feint && a.t > -.16){ if (window.Mind) Mind.feintDone(g); g.atk = null; g.fcd = .35 + Math.random()*.4; return; }
    const d = dist(g), next = M.hits[a.hit], left = next === undefined ? 0 : next*M.dur - a.t; if (left > .05) g.yaw += wrap(Math.atan2(P.x - g.x, P.z - g.z) - g.yaw)*Math.min(1, dt*(a.t < 0 ? 10 : 6));
    const gp = gapOf(g.wpn); if (left > 0 && left < .42 && d > gp + .05 && d < 4.5){ const s = Math.min(d - gp, Math.min(M.run, (d - gp)/Math.max(left - .03, dt))*dt); g.x += Math.sin(g.yaw)*s; g.z += Math.cos(g.yaw)*s; collide(g, .3); }
    a.seg = a.seg || 0; while (a.seg < M.segs.length && a.t >= M.segs[a.seg][1]*M.dur){ swish(nearVol(g.x, g.z)*.9, M.big); a.seg++; }
    while (g.atk === a && a.hit < M.hits.length && a.t >= M.hits[a.hit]*M.dur){ a.hit++; const off = Math.abs(wrap(Math.atan2(P.x - g.x, P.z - g.z) - g.yaw)), near = dist(g) < M.reach && off < 1.3; if (!a.show && state === 'play' && near && chase.downUntil <= now && !(chase.safeUntil > now)) hitPlayer(false, g, 'slashR'); else if (M.slam){ FX.slam(g.x + Math.sin(g.yaw)*1.3, g.z + Math.cos(g.yaw)*1.3, .5, 0xff3a3a); slamSfx0(.5*nearVol(g.x, g.z)); a.miss = true; } else a.miss = true; }
    if (g.atk === a && a.t >= M.dur){ g.atk = null; if (w) w.userData.glint(null, 0); const s = Duel.s + T.EDGE; g.tired = now + (M.red ? .8 : .45)*(1.2 - clamp(s, 0, 1)*.4); nextAtk = now + (foes().length > 1 ? Math.max(.1, .5 - s*.4) : 0); g.fcd = Math.max(.3, T.REST - s*T.PACE)*(g.style === 'brawler' ? .75 : 1)*(.65 + Math.random()*.8); } }
  const _guarded = Duel.guarded; Duel.guarded = g => B.on() && g.kd ? !!g.blk : _guarded(g);
  const _pose = Duel.pose; Duel.pose = function(g){ return B.on() && g.kd ? g.down <= now && !g.hacking : _pose.apply(this, arguments); };
  const _hint = Duel.hint; Duel.hint = (g, k) => !B.on() ? _hint(g, k) : k === 'choke' ? 'CLICK = SILENT TAKEDOWN' : '';
  const iconOf = (i, c, n = 18) => `<svg width="${n}" height="${n}" viewBox="0 0 24 24"><path fill="${c}" d="${STANCES[i].icon}"/></svg>`;
  const _tag = Duel.tag; Duel.tag = g => { if (!B.on() || !g.kd) return _tag(g); const i = FOE_STANCE[g.wpn], m = i === B.stance, pc = v => (clamp(v, 0, 1)*100).toFixed(0) + '%'; return dist(g) > 7 && g.hp >= g.hp0 ? '' : g.hp <= 0 ? '' : `<div class="blI${m ? ' m' : ''}">${iconOf(i, m ? STANCES[i].css : 'rgba(255,255,255,.75)', m ? 24 : 18)}</div><div class="hb"><i style="width:${pc(g.hp/g.hp0)}"></i></div><div class="sb"><i style="width:${g.open > now ? 0 : pc(g.stag/g.stag0)}"></i></div>`; };

  // ---------- plugging the moves in ----------
  const _pd = pickDevice; pickDevice = function(){ const r = _pd.apply(this, arguments); return B.on() && nearest(3.6) ? (aimedDev = null) : r; };      // a click is a cut while somebody is in front of you
  const _um = updateMove; updateMove = function(dt){ const mv = chase.move, M = MOVES[mv.name]; if (!M.blade || mv.name === 'b_ko') return _um.call(this, dt); if (TICK[mv.name]) TICK[mv.name](mv, dt); else cutTick(mv, dt); chase.g.position.set(P.x, 0, P.z); };
  const _am = applyMove; applyMove = function(h, mv){ if (MOVES[mv.name] && MOVES[mv.name].blade) return; return _am.apply(this, arguments); };
  const _rp = reactPose; reactPose = function(g){ if (!g.react || (g.react.kind !== 'felled' && g.react.kind !== 'b_ko')) return _rp.apply(this, arguments); const u = clamp((g.react.t - .38)/.42, 0, 1), k = u*u; return g.react.kind === 'b_ko' ? {tilt:-Math.PI/2, lift:.12} : {tilt:-Math.PI/2*k, lift:.12*k}; };
  B.tick = function(dt, t){                                  // from the game loop, before the moves run
    if (!B.on() || state !== 'play'){ q = null; return; } fallTick(dt); const near = nearest(5.5); B.cam += ((near ? .75 : 0) - B.cam)*Math.min(1, dt*3); if (near && !crouch) drawnT = now;
    if (chase.downUntil > now || chase.grabbedUntil > now){ B.guard = false; return; }
    if (B.guard && !chase.move){ if (near) faceTo(near.x, near.z, Math.min(1, dt*14)); drawnT = now; }
    else if (near && !chase.move && !(keys.ShiftLeft && wish()) && B.drawn() && !crouch) faceTo(near.x, near.z, Math.min(1, dt*11));      // eyes on him, whichever way the feet go
    if (held && performance.now() - held > 380 && !chase.move){ held = 0; dashCut(); return; }
    if (!q) return; if (now - q.t > T.BUFFER){ q = null; return; } if (chase.recUntil > now) return; const mv = chase.move;
    if (mv && !(MOVES[mv.name].blade && (recover(mv) || (mv.name === 'b_dodge' && mv.t > T.DODGE_T*.55)))) return; const k = q.k; q = null;
    if (mv) combo.t = Math.max(combo.t, now); chase.move = null; B.guard = false;
    if (k === 'light'){ if (t && !Duel.aware(t) && !t.tgStatic && Math.abs(wrap(Math.atan2(P.x - t.x, P.z - t.z) - t.yaw)) > 1.4) return startMove('choke', t); const aim = !nearest(3.6) && aimedDev; if (aim) return; light(); }
    else if (k === 'heavy') heavy(); else if (k === 'tech') technique(); };

  // ---------- the standoff: he draws, you wait, you let go when he strikes ----------
  function canStand(){ if (B.stood || !live() || chase.move || (window.TG && TG.on && false)) return null; const g = pick(9); return g && dist(g) > 2.6 && !g.atk && !F.holder ? g : null; }
  function standoff(g){
    B.stood = true; q = null; B.guard = false; chase.move = null; crouch = false; const a = Math.atan2(g.x - P.x, g.z - P.z); SO = {g, n:0, t:0, ph:'walk', a, view:viewFor(g), cam:0, from:camera.position.clone(), q0:camera.quaternion.clone()}; g.atk = null; g.awareUntil = now + 9; bars(true); tone(70, 1.4, 'sine', .35, 0, 48); draw_(false); say('HOLD LEFT CLICK'); held = 0; }
  // where the camera stands: low behind his hip if there is room, otherwise side on, the two of them face to face
  const VIEWS = [[2.5, 1.0, .80, 0], [2.5, -1.0, .80, 0], [2.0, 1.35, .85, 0], [2.0, -1.35, .85, 0], [-1.3, 3.3, .95, 1], [-1.3, -3.3, .95, 1], [-1.0, 2.5, 1.0, 1], [-1.0, -2.5, 1.0, 1]];
  function viewFor(g){ const a = Math.atan2(g.x - P.x, g.z - P.z), s = Math.sin(a), c = Math.cos(a); let best = VIEWS[0], bs = 1e9; VIEWS.forEach((v, i) => { const p = new V3(P.x - s*v[0] + c*v[1], v[2], P.z - c*v[0] - s*v[1]), q0 = p.clone(); octClamp(p, .3); const score = i*.05 + p.distanceTo(q0)*3 + (clear(P.x, P.z, p.x, p.z) ? 0 : 6) + (clear(p.x, p.z, P.x + s*2.4, P.z + c*2.4) ? 0 : 6); if (score < bs){ bs = score; best = v; } }); return best; }
  function soTick(dt){
    const S = SO, g = S.g; S.t += dt; S.cam = Math.min(1, S.cam + dt*1.6); const a = Math.atan2(g.x - P.x, g.z - P.z), d = dist(g); chase.g.rotation.y += wrap(a - chase.g.rotation.y)*Math.min(1, dt*10); g.yaw += wrap(a + Math.PI - g.yaw)*Math.min(1, dt*10); const down = mouseDown || S.auto;
    const go = (to, v) => { const s = Math.min(Math.max(0, d - to), v*dt); g.x -= Math.sin(a)*s; g.z -= Math.cos(a)*s; return d - s <= to + .02; };
    if (S.ph === 'walk'){ if (go(2.5, S.n ? 6.5 : 2.1) && S.t > .5){ S.ph = 'wait'; S.t = 0; S.when = (S.n ? .35 : 1.1) + Math.random()*(S.n ? .8 : 2.1); S.feint = !S.n && Math.random() < .35 + clamp(Duel.s, 0, 1)*.3 ? S.when*(.35 + Math.random()*.3) : 0; } if (S.n && !down && S.t > .4) S.need = true; }
    else if (S.ph === 'wait'){
      if (!S.held){ if (down){ S.held = true; S.t = 0; say('LET GO WHEN HE STRIKES'); tone(180, .1, 'triangle', .08); } else if (S.t > 5) return lost('TOO LATE'); }
      else { if (!down) return lost('TOO EARLY'); if (S.feint && S.t > S.feint){ S.feint = 0; S.twitch = .3; tone(300, .06, 'square', .05); } if (S.twitch > 0) S.twitch -= dt; if (S.t > S.when){ S.ph = 'strike'; S.t = 0; ting(true); const k = g.m.kit && g.m.kit.katana; if (k){ const tip = new V3(0, 0, k.userData.tip).applyMatrix4(k.matrixWorld); FX.put(0, tip, null, .26, .4, 0xff3434); } swish(1, true); } } }
    else if (S.ph === 'strike'){ go(1.5, 5); const win = T.SO_WIN[Math.min(2, S.n)]*(1.12 - clamp(Duel.s, 0, 1.2)*.16); if (!down){ S.ph = 'cut'; S.t = 0; swish(1.2, true); const e = {x:g.x + Math.sin(a)*1.4, z:g.z + Math.cos(a)*1.4}; collide(e, .34); S.p0 = {x:P.x, z:P.z}; S.p1 = e; Stage.hit.lines = 1; } else if (S.t > win) return lost('TOO LATE'); }
    else if (S.ph === 'cut'){ const u = clamp(S.t/.08, 0, 1); P.x = S.p0.x + (S.p1.x - S.p0.x)*u; P.z = S.p0.z + (S.p1.z - S.p0.z)*u; chase.g.rotation.y = S.face = S.face === undefined ? a : S.face; g.yaw = S.face + Math.PI;
      if (u >= 1 && !S.slash){ S.slash = true; const dr = new V3(Math.sin(S.face), 0, Math.cos(S.face)); FX.slash(new V3(g.x, 1.3, g.z), new V3(dr.z, -.5, -dr.x), 0xffffff, 2.4); Stage.hit.frame = 1; Stage.hit.frameT = .08; } if (S.t > .55 && !S.done){ S.done = true; g.hp = 0; gain(34); g.hitT = now; const dr = new V3(Math.sin(S.face), 0, Math.cos(S.face)); FX.hit(new V3(g.x, 1.3, g.z), dr, 1.2, st().col, 'blade'); slice(1.2, true); fell(g, true); g.react.t = .1; }
      if (S.t > .95){ const nx = S.n < 2 ? foes().filter(o => up(o) && dist(o) < 9 && clear(P.x, P.z, o.x, o.z)).sort((x, y) => dist(x) - dist(y))[0] : null; if (nx){ Object.assign(S, {g:nx, n:S.n + 1, t:0, ph:'walk', held:false, slash:false, done:false, face:undefined, a:Math.atan2(nx.x - P.x, nx.z - P.z)}); S.view = viewFor(nx); S.shot = null; S.cam = .35; S.from.copy(camera.position); S.q0.copy(camera.quaternion); say('HOLD LEFT CLICK'); } else end(S.n + 1); } }
    if (S.done && g.react && g.react.kind === 'felled') g.react.t = Math.min(.9, g.react.t + dt);
    if (!SO) return;
    for (const o of foes()){ if (o.down <= now) { const w = o === g && S.ph === 'walk'; play(o.m, w ? 'Walk' : 'Idle', w ? (S.n ? 1.8 : 1.1) : 1); o.m.mixer.update(dt); crouchPose(o.m, 0); } o.m.g.position.set(o.x, 0, o.z); o.m.g.rotation.set(0, o.yaw, 0, 'YXZ'); if (o.react){ const r = reactPose(o); o.m.g.position.y = r.lift; o.m.g.rotation.x = r.tilt; } o.m.g.updateMatrixWorld(true); }
    play(chase, 'Idle', 1); chase.mixer.update(dt); crouchPose(chase, 0); chase.g.position.set(P.x, 0, P.z); chase.g.rotation.x = 0; chase.g.updateMatrixWorld(true); keyFollow(P.x, P.z); if (window.Arsenal) B.bodies(B.kit || [], dt);
    // low, over his hip, the other one small against the light
    const e = ss(S.cam), v = S.view, s0 = Math.sin(a), c0 = Math.cos(a);
    if (S.ph !== 'cut' || !S.shot){ const pos = new V3(P.x - s0*v[0] + c0*v[1], v[2], P.z - c0*v[0] - s0*v[1]); octClamp(pos, .25); S.shot = {pos, at:v[3] ? new V3(P.x + s0*Math.min(d, 3)*.5, 1.05, P.z + c0*Math.min(d, 3)*.5) : new V3(P.x + s0*2.4 + c0*v[1]*.12, 1.12, P.z + c0*2.4 - s0*v[1]*.12)}; }      // when he moves the camera does not: he is simply on the other side
    camera.position.copy(S.from).lerp(S.shot.pos, e); camera.lookAt(S.shot.at); const q1 = camera.quaternion.clone(); camera.quaternion.copy(S.q0).slerp(q1, e); }
  function end(n){ SO = null; bars(false); word(n > 1 ? n + ' IN ONE BREATH' : 'STANDOFF WON', '#ffd84a'); gain(34); for (const o of foes()){ o.fcd = Math.max(o.fcd || 0, 1.4); o.tired = now + 1.2; } chase.safeUntil = now + .8; yaw = chase.g.rotation.y + Math.PI; chase.camT = null; drawnT = now; }
  function lost(t){ const g = SO.g; SO = null; bars(false); yaw = chase.g.rotation.y + Math.PI; chase.camT = null; for (const o of foes()) o.awareUntil = now + 5; g.atk = {t:0, w:.4, hit:0, mv:'f_ka3', gl:1}; chase.safeUntil = 0; const hp = Duel.hp; Duel.hp = Math.max(8, hp - 34) + 26; hitPlayer(true, g, 'overhead'); g.atk = null; g.fcd = 1.2; word(t, '#ff4d4d'); }
  B.standoff = () => SO; B.challenge = () => { const g = canStand(); if (g) standoff(g); return !!g; };

  // ================================================================ the body: feet that stay where they are put, both hands on the weapon
  const _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), S1 = new V3(), E1 = new V3(), H1 = new V3(), TG1 = new V3(), dl = new V3(), pl = new V3(), eb = new V3(), RP = new V3(), DW = new V3(), LP = new V3(), pR = new V3(), pL = new V3(), Q0 = new THREE.Quaternion(), YUP = new V3(0, 1, 0);
  function leg(h, side, foot, pole, toe){
    const A = h.bones[side + 'UpLeg'], C = h.bones[side + 'Leg'], E = h.bones[side + 'Foot']; A.getWorldPosition(S1); C.getWorldPosition(E1); E.getWorldPosition(H1); const l1 = S1.distanceTo(E1), l2 = E1.distanceTo(H1); dl.subVectors(foot, S1); let d = dl.length(); dl.normalize(); d = clamp(d, .1, (l1 + l2)*.998);
    const a = (l1*l1 - l2*l2 + d*d)/(2*d), k = Math.sqrt(Math.max(0, l1*l1 - a*a)); pl.copy(pole).addScaledVector(dl, -pole.dot(dl)); if (pl.lengthSq() < 1e-6) pl.set(0, 0, 1); pl.normalize(); eb.copy(S1).addScaledVector(dl, a).addScaledVector(pl, k); K.aimWorld(h, side + 'UpLeg', side + 'Leg', _d.subVectors(eb, S1), 1); C.getWorldPosition(E1); TG1.copy(S1).addScaledVector(dl, d); K.aimWorld(h, side + 'Leg', side + 'Foot', _d.subVectors(TG1, E1), 1); if (toe) K.aimWorld(h, side + 'Foot', side + 'ToeBase', toe, 1); }
  // which way the legs run while the chest looks at him: backwards is the same walk played backwards
  const _play = play; play = function(h, name, ts){ const gp = window.Gunplay && Gunplay.on(); if (h.bl && gp && h !== chase && name !== 'Idle' && h.bl.sp !== undefined){ name = h.bl.sp < 1.9 ? 'Walk' : 'Run'; ts = Math.max(.5, h.bl.sp/(name === 'Walk' ? 1.5 : 3.7)); } if (h.bl && h.bl.rev && (gp || B.on()) && name !== 'Idle') ts = -(ts || 1)*.9; return _play.call(this, h, name, ts); };
  function turnY(h, bone, a){ turnBone(h, bone, AY, a); }
  // ---- the walking body, shared with the gun floors (gunplay.js)
  B.fresh = (h, x, z) => { const f = h.bones.LeftFoot.getWorldPosition(_a).y - h.g.position.y, t = h.bones.LeftToeBase ? h.bones.LeftToeBase.getWorldPosition(_b).y - h.g.position.y : .03; return {feet:null, lx:x, lz:z, vx:0, vz:0, hip:0, ank:clamp(f, .06, .13), toe:clamp(t - f, -.12, -.02), legs:0, mv:null}; };
  B.drift = (s, x, z, dt) => { if (dt > 0){ const jump = Math.hypot(x - s.lx, z - s.lz) > 1.1, k = Math.min(1, dt*14); s.vx += ((jump ? 0 : (x - s.lx)/dt) - s.vx)*k; s.vz += ((jump ? 0 : (z - s.lz)/dt) - s.vz)*k; if (jump) s.feet = null; s.lx = x; s.lz = z; } return s.sp = Math.hypot(s.vx, s.vz); };
  B.leg = leg;
  const limbs = B.limbs = function(h, s, p, x, z, face, spin, sp, dt, me){
    let a = 0; s.rev = false; if (sp > .5 && s.legs < .9){ a = wrap(Math.atan2(s.vx, s.vz) - face); if (Math.abs(a) > (s.back ? 1.35 : 1.85)){ a = wrap(a + Math.PI); s.rev = s.back = true; } else s.back = false; } s.hip += wrap(a*(1 - s.legs) - s.hip)*Math.min(1, dt*10); if (Math.abs(s.hip) > 1.7) s.hip *= .9;
    h.g.updateMatrixWorld(true); const hipT = s.hip + p.tw*.32*s.legs; if (Math.abs(hipT) > .001) turnY(h, 'Hips', hipT); if (h.bones.Spine && Math.abs(s.hip) > .001) turnY(h, 'Spine', -s.hip*.9);
    if (s.legs > .02 && h.bones.LeftToeBase){ if (!s.feet) s.feet = ['Left', 'Right'].map(n => { h.bones[n + 'Foot'].getWorldPosition(_a); return {x:_a.x, z:_a.z, a:face, t:1, T:.2, y:0, fx:_a.x, fz:_a.z, tx:_a.x, tz:_a.z, fa:face, ta:face}; });
      const sy = Math.sin(face + spin), cy = Math.cos(face + spin), hop = p.hop || 0; s.feet.forEach((f, i) => { const lx = p.f[i*2], lz = p.f[i*2 + 1], wx = x + lx*cy + lz*sy + p.lu*0, wz = z - lx*sy + lz*cy, out = (i ? -1 : 1)*(lz < 0 ? .62 : .16) + face + spin, ot = s.feet[1 - i];
        if (f.t < 1){ f.t = Math.min(1, f.t + dt/f.T); f.tx += (wx - f.tx)*Math.min(1, dt*12); f.tz += (wz - f.tz)*Math.min(1, dt*12); f.ta = out; const u = ss(f.t); f.x = f.fx + (f.tx - f.fx)*u; f.z = f.fz + (f.tz - f.fz)*u; f.a = f.fa + wrap(f.ta - f.fa)*u; f.y = Math.sin(f.t*Math.PI)*f.lift; }
        else { const e = Math.hypot(wx - f.x, wz - f.z); if (hop > .03 || e > 1.1){ f.x = wx; f.z = wz; f.a = out; f.y = 0; } else if ((e > .11 || Math.abs(wrap(out - f.a)) > .5) && (ot.t >= .6 || e > .42)){ f.t = 0; f.fx = f.x; f.fz = f.z; f.fa = f.a; f.tx = wx + s.vx*.08; f.tz = wz + s.vz*.08; f.T = s.mv ? .12 : .19; f.lift = Math.min(.11, .03 + e*.14); if (me && e > .3 && s.mv) FX.dust(wx, wz, 2, .4); } }
        const n = i ? 'Right' : 'Left'; h.bones[n + 'Foot'].getWorldPosition(_a); _b.set(f.x, h.g.position.y + s.ank + f.y + hop*.9, f.z); _a.lerp(_b, s.legs); _c.set(Math.sin(f.a + (i ? -.1 : .1)), .18, Math.cos(f.a + (i ? -.1 : .1))); const tl = .14; _d.set(Math.sin(f.a)*tl, s.toe - f.y*.5, Math.cos(f.a)*tl); const toe = s.legs > .6 ? _d.clone() : null; leg(h, n, _a, _c, toe); }); } else s.feet = null;
  };
  function body(h, o, dt){
    const me = h === chase, kind = me ? h.kit.bladeKind : h.wpn || h.kit.bladeKind, w = h.kit.katana, x = me ? P.x : o.x, z = me ? P.z : o.z, face = h.g.rotation.y; if (h.g.visible === false){ w.visible = false; if (h.kit.extra) h.kit.extra.visible = false; return; } w.visible = true;
    let s = h.bl; if (!s){ const f = h.bones.LeftFoot.getWorldPosition(_a).y - h.g.position.y, t = h.bones.LeftToeBase ? h.bones.LeftToeBase.getWorldPosition(_b).y - h.g.position.y : .03; s = h.bl = {P:mix(CARRY[kind], CARRY[kind], 0), feet:null, lx:x, lz:z, vx:0, vz:0, hip:0, draw:0, arms:0, ank:clamp(f, .06, .13), toe:clamp(t - f, -.12, -.02), up:new V3(0, 1, 0), tip:null, mv:null, legs:0}; }
    if (dt > 0){ const jump = Math.hypot(x - s.lx, z - s.lz) > 1.1, k = Math.min(1, dt*14); s.vx += ((jump ? 0 : (x - s.lx)/dt) - s.vx)*k; s.vz += ((jump ? 0 : (z - s.lz)/dt) - s.vz)*k; if (jump) s.feet = null; s.lx = x; s.lz = z; } const sp = Math.hypot(s.vx, s.vz);
    const down = me ? chase.downUntil > now || chase.grabbedUntil > now : o.down > now, phone = me ? !!hackDev : !!h.phoneOn, felled = !me && o.react && o.react.kind === 'felled', other = me ? chase.move && !MOVES[chase.move.name].blade : o.react && !felled;
    if (down || other){ h.inner.rotation.y = Math.PI; if (down){ h.inner.position.x = h.inner.position.z = 0; } s.feet = null; s.legs = 0; s.mv = null; if (down){ if (!s.fell){ const hand = h.bones.RightHand.getWorldPosition(_a); s.fell = {x:hand.x, z:hand.z, a:face + 1.2 + (x*7 % 1)}; } w.position.set(s.fell.x, .035, s.fell.z); w.up.set(0, 0, 1); w.lookAt(s.fell.x + Math.sin(s.fell.a), .02, s.fell.z + Math.cos(s.fell.a)); w.userData.glint(null, 0); } else { s.draw = 0; sheathe(h, s, w, kind, face); } extra(h, s, face, null); return; } s.fell = null;
    // ---- what he is doing
    let want, rate = 13, fight = true, legs = null; const so = SO;
    if (felled){ const u = clamp(o.react.t/.38, 0, 1); want = mix(FLINCH, REEL, ss(u)); want.tw = .7*(o.hitS || 1)*(1 - u*.5); want.lean = -.30 + .1*u; want.h = .10 + .28*ss(u); legs = o.react.t < .42 ? 1 : 0; rate = 18; }
    else if (me && chase.move){ const mv = chase.move, M = MOVES[mv.name]; legs = 1;
      if (s.mv !== mv){ s.mv = mv; s.from = s.P; s.from.spin = 0; }
      if (M.keys){ const f = clamp(mv.t/M.dur, 0, 1); want = sample(M.keys, f, s.from); rate = 0; }
      else if (mv.name === 'b_dodge'){ const k = Math.sin(clamp(mv.t/T.DODGE_T, 0, 1)*Math.PI), g0 = GUARDS[kind][B.stance]; want = mix(g0, Object.assign({}, g0, {h:.26, lean:.20 + .35*Math.max(0, mv.back) - .3*Math.max(0, -mv.back), tw:(g0.tw || 0) - .3*mv.side, f:[.22, .10, -.22, -.06]}), k); want.roll = -.42*mv.side*k; rate = 24; }
      else if (mv.name === 'b_dash'){ want = Object.assign({}, MOVES.b_c3.keys[1], {lean:.40, h:.24, f:FL}); rate = 30; legs = 0; }
      else { const go = mv.ph === 1 || (mv.i > 0 && mv.ph === 0), fin = mv.ph === 2; want = fin ? (mv.done ? {R:[-.34, -.20, .30], D:[-.62, -.34, .70], tw:.5, lean:.10, h:.10, f:FL} : {R:[-.36, .04, .26], D:[-.90, .20, -.30], tw:.70, lean:.18, lu:.10, h:.22, f:FL}) : go ? {R:[-.30, .02, .40], D:[-.80, .06, .30], tw:.55, lean:.36, h:.26, f:FL} : Object.assign({}, HILT, {tw:-.55, lean:.30, h:.26, f:[.16, -.40, -.12, .42]}); rate = go ? 40 : 18; } }
    else if (so && (me || o === so.g)){ legs = me || so.ph !== 'walk' ? 1 : null; if (me) want = so.ph === 'cut' ? (so.t < .5 ? {R:[-.36, .10, .28], D:[-.86, .36, -.2], tw:.72, lean:.16, lu:.10, h:.22, f:FL} : {R:[-.34, -.20, .30], D:[-.60, -.40, .68], tw:.45, h:.10, f:FL}) : so.held ? Object.assign({}, HILT, {tw:-.58, lean:.30, h:.24, f:[.16, -.36, -.12, .38]}) : {R:[-.24, -.42, .10], D:[-.2, -.3, .9], h:.03, f:[.12, -.05, -.12, .06]}; else want = so.ph === 'strike' ? sample(MOVES.f_ka4.keys, clamp(so.t/.5, 0, .3)) : so.twitch > 0 ? MOVES.f_ka4.keys[0] : GUARDS[kind][o.gp || 0]; rate = so.ph === 'strike' || so.ph === 'cut' ? 26 : 9; s.mv = null; }
    else if (!me && o.atk){ const a = o.atk, M = MOVES[a.mv]; legs = a.t > -.1 || sp < .8 ? 1 : null; if (s.mv !== a){ s.mv = a; s.from = s.P; } if (!M.keys){ want = GUARDS[kind][o.gp || 0]; } else if (a.t < 0){ const u = ss(clamp(1 + a.t/((a.w || .5)*.72), 0, 1)), sh = a.t > -.3 ? Math.sin(a.t*90)*.006 : 0; want = mix(s.from, M.keys[0], u); want.R = [want.R[0] + sh, want.R[1], want.R[2]]; rate = 0; } else { want = sample(M.keys, clamp(a.t/M.dur, 0, 1)); rate = 0; } }
    else { s.mv = null;
      if (!me && o.open > now){ const k = Math.min(1, (o.open - now)*2.5), y = Math.sin(now*3.4 + x); want = mix(GUARDS[kind][0], REEL, k); want.tw += .10*y; want.lean += .05*Math.sin(now*6.8); legs = 1; rate = 12; }
      else if (!me && o.stun > now){ want = Object.assign({}, FLINCH, {tw:.55*(o.hitS || 1), one:0}); legs = 1; rate = 26; }
      else if (me ? B.guard || now - (chase.blT || -9) < .16 : o.clash > now){ want = BLOCKS[kind]; const t = me ? now - (chase.blT || -9) : .24 - (o.clash - now); if (t < .2) want = mix(want, Object.assign({}, want, {lean:-.22, lu:-.14, R:[want.R[0], want.R[1] + .04, want.R[2] - .14]}), 1 - t/.2); rate = 28; }
      else { const aw = me ? B.drawn() && !crouch && !phone : (Duel.aware(o) || o.tgStatic) && !phone && dist(o) < 9; if (aw && !(me && sp > 4.1)) want = GUARDS[kind][me ? B.stance : o.gp || 0]; else { fight = false; want = kind === 'spear' && sp > 2.4 ? RUN.spear : CARRY[kind]; if (me && aw) fight = true; } } }
    const armed0 = kind === 'spear' || kind === 'great' || kind === 'shield' || fight || rate === 0 || !!so && me === false, drawTo = armed0 ? 1 : 0;
    if (s.draw !== drawTo && !(so && me)){ if (s.draw === 0 && me) draw_(true); if (s.draw === 1 && me) draw_(false); const was = s.draw; s.draw = clamp(s.draw + (drawTo ? dt/.20 : -dt/.42), 0, 1); if (rate === 0 && drawTo) s.draw = 1; if (was === 1 && s.draw === 1 && !drawTo) s.draw = .999; }
    if (so && me) s.draw = so.held && so.ph !== 'cut' ? .12 : so.ph === 'cut' ? 1 : 0;
    // ---- blend, breathe
    const k = rate ? 1 - Math.exp(-dt*rate) : 1; s.P = rate ? mix(s.P, want, dt > 0 ? k : .0) : mix(want, want, 0); const p = mix(s.P, s.P, 0); if (!s.mv && fight){ const b = Math.sin(now*2.1 + x*3); p.h += .010*b; p.R[1] += .008*b; p.D[1] += .012*Math.sin(now*1.7 + z); } if (s.draw < 1 && s.draw > 0){ const u = s.draw, a = u < .5 ? mix(HILT, OUT, ss(Math.max(0, (u - .15)/.35))) : mix(OUT, p, ss((u - .5)/.5)); p.R = a.R; p.D = a.D; }
    // ---- hips and legs
    const spin = p.spin || 0; h.inner.rotation.y = Math.PI + spin; h.inner.position.set(0, -p.h*(1) + (p.hop || 0), p.lu); const planted = legs !== null ? legs : clamp((1.15 - sp)/.45, 0, 1)*(fight ? 1 : 0); s.legs += (planted - s.legs)*Math.min(1, dt*(planted > s.legs ? 14 : 10)); if (dt === 0) s.legs = planted;
    limbs(h, s, p, x, z, face, spin, sp, dt, me);
    // ---- chest and arms
    const ca = Math.cos(spin), sa = Math.sin(spin), AXs = _c.set(ca, 0, -sa).clone(); if (p.tw){ turnY(h, 'Spine', p.tw*.38); turnY(h, 'Spine1', p.tw*.30); } if (p.lean){ turnBone(h, 'Spine', AXs, p.lean*.75); turnBone(h, 'Spine1', AXs, p.lean*.25); } if (want.roll) turnBone(h, 'Spine', new V3(sa, 0, ca), want.roll);
    if (h.bones.Head && fight && !felled){ turnY(h, 'Head', -clamp(p.tw*.75, -.75, .75)); if (p.lean > .1) turnBone(h, 'Head', AXs, -p.lean*.5); }
    h.g.updateMatrixWorld(true); const bare = s.draw <= 0; if (!bare || (so && me && so.held)){ K.frame(h); if (spin) K.qY.multiply(Q0.setFromAxisAngle(YUP, spin)); K.toW(p.R, RP); K.toW(p.D, DW, true); if (DW.lengthSq() < .04) DW.set(0, 1, 0); DW.normalize(); K.toW([-.55, -.75, -.15], pR, true); K.toW([.55, -.75, -.15], pL, true); const reachW = !s.mv && p.one > .5 ? .85 : 1; K.ik(h, 'Right', RP, pR, reachW);
      const G = GRIPS[kind]; if (p.one < .5 && !phone){ if (G.l !== null) LP.copy(RP).addScaledVector(DW, G.l - G.r); else K.toW(p.L, LP); if (s.draw < .5) K.toW([.20, -.34, .16], LP); K.ik(h, 'Left', LP, pL); } const hand = K.palmOf(h, 'Right', _a);
      if (s.draw < .42 && !armed0 || s.draw < .42 && (kind === 'katana' || kind === 'sword')) sheathe(h, s, w, kind, face); else { // the edge leads the way it is moving
        w.position.copy(hand).addScaledVector(DW, -G.r); const tip = _b.copy(w.position).addScaledVector(DW, w.userData.tip || 1); if (!s.tip) s.tip = tip.clone(); const v = _d.subVectors(tip, s.tip).divideScalar(Math.max(dt, .004)); s.tip.copy(tip); const f0 = _c.set(-Math.sin(face)*.7, .75, -Math.cos(face)*.7); if (v.length() > 2.2 && dt > 0 && v.length() < 60) f0.copy(v).normalize().negate(); f0.addScaledVector(DW, -f0.dot(DW)); if (f0.lengthSq() > .01){ f0.normalize(); if (s.up.dot(f0) < -.95) s.up.addScaledVector(AXs, .2); s.up.lerp(f0, Math.min(1, dt*22)); } s.up.addScaledVector(DW, -s.up.dot(DW)); if (s.up.lengthSq() < .01) s.up.set(0, 1, .01); s.up.normalize(); w.up.copy(s.up); w.lookAt(_b.copy(w.position).add(DW)); }
    } else { s.tip = null; sheathe(h, s, w, kind, face); }
    h.fist = [bare ? .5 : p.one > .5 ? .6 : .97, bare ? .5 : 1]; extra(h, s, face, p); }
  const GRIPS = {katana:{r:.05, l:-.085}, sword:{r:.02, l:null}, shield:{r:.02, l:null}, spear:{r:-.22, l:.26}, great:{r:.08, l:-.20}};
  // the sheath hangs at the left hip, the blade goes back into it
  const hipAt = (h, face, out) => { h.bones.Hips.getWorldPosition(out); const s = Math.sin(face), c = Math.cos(face); return out.set(out.x + c*.175 + s*.10, out.y + .05, out.z - s*.175 + c*.10); }, sayaDir = (face, out) => { const s = Math.sin(face), c = Math.cos(face); return out.set(c*.16 - s*.93, -.30, -s*.16 - c*.93).normalize(); };
  function sheathe(h, s, w, kind, face){ if (kind !== 'katana' && kind !== 'sword'){ return; } hipAt(h, face, _a); sayaDir(face, _b); w.position.copy(_a).addScaledVector(_b, -.135); w.up.set(0, 1, 0); w.lookAt(_c.copy(w.position).add(_b)); }
  function extra(h, s, face, p){ const e = h.kit.extra; if (!e) return; e.visible = true; if (e.kind === 'shield'){ const l = h.bones.LeftHand.getWorldPosition(_a), f = h.bones.LeftForeArm.getWorldPosition(_b); l.lerp(f, .35); const S = p ? p.S : [.3, .6, .4], q0 = h.g.getWorldQuaternion(Q0); _c.set(S[0], S[1], S[2]).applyQuaternion(q0).normalize(); e.position.copy(l).addScaledVector(_c, .06); e.up.set(0, 1, 0); e.lookAt(_d.copy(e.position).add(_c)); } else { hipAt(h, face, _a); sayaDir(face, _b); e.position.copy(_a); e.up.set(0, 1, 0); e.lookAt(_c.copy(_a).add(_b)); } }
  B.bodies = function(kit, dt){ B.kit = kit; for (const h of kit){ if (!h.kit || !h.kit.katana) continue; const o = h === chase ? null : rivals.find(r => r.m === h) || guards.find(g => g.m === h); if (h !== chase && !o) continue; body(h, o, dt); h.wset = h.wgun = null; } };
  B.poses = {GUARDS, BLOCKS, CARRY, mix, sample};

  // ---------- buttons ----------
  addEventListener('keydown', e => { if (typing(e) || !live()) return; const c = e.code; if (!['Space', 'KeyQ', 'KeyE', 'KeyF', 'KeyH', 'KeyV', 'ShiftLeft', 'ShiftRight'].includes(c)) return; if (SO){ e.stopImmediatePropagation(); e.preventDefault(); return; }
    if (c.startsWith('Shift')){ if (!e.repeat && foes().some(g => up(g) && dist(g) < 5.5 && (Duel.aware(g) || g.tgStatic))) B.dodge(); return; }
    e.stopImmediatePropagation(); e.preventDefault(); if (e.repeat) return; if (c === 'Space'){ B.guard = true; B.guardT = now; drawnT = now; if (chase.move && MOVES[chase.move.name].blade && recover(chase.move)) chase.move = null; } else if (c === 'KeyQ') B.setStance(B.stance + 3); else if (c === 'KeyE') B.setStance(B.stance + 1); else if (c === 'KeyF') B.press('tech'); else if (c === 'KeyH') B.heal(); else if (c === 'KeyV') B.challenge(); }, true);
  addEventListener('keyup', e => { if (e.code === 'Space') B.guard = false; }, true); addEventListener('blur', () => { B.guard = false; held = 0; q = null; });
  addEventListener('mousedown', e => { if (!live() || TOUCH || document.pointerLockElement !== renderer.domElement) return; if (SO){ if (e.button === 0) mouseDown = true; e.stopImmediatePropagation(); return; } if (e.button === 0) B.press('light'); if (e.button === 2){ e.stopImmediatePropagation(); held = performance.now(); } }, true);
  addEventListener('mouseup', e => { if (e.button === 2 && held){ held = 0; if (live() && !SO) B.press('heavy'); } }, true);

  // ---------- on screen ----------
  const css = document.createElement('style'); css.textContent = `#blHud{position:absolute;left:50%;bottom:72px;transform:translateX(-50%);display:none;text-align:center;color:#fff;font:600 12px system-ui,"Segoe UI",sans-serif;text-shadow:0 1px 2px #000,0 0 6px #000}#blHud.on{display:block}
#blHud .st{display:flex;gap:10px;justify-content:center;align-items:center;height:44px}#blHud .st span{width:32px;height:32px;display:grid;place-items:center;border-radius:50%;background:rgba(6,12,26,.62);border:1px solid rgba(255,255,255,.22);transition:all .12s}#blHud .st span.on{width:42px;height:42px;border-color:currentColor;box-shadow:0 0 14px currentColor}
#blHud .p{display:flex;gap:8px;justify-content:center;margin-top:7px}#blHud .p i{width:58px;height:8px;border-radius:5px;background:rgba(6,12,26,.75);border:1px solid rgba(255,255,255,.25);overflow:hidden}#blHud .p b{display:block;height:100%;background:#ffd84a}#blHud .p i.full b{box-shadow:0 0 10px #ffd84a}#blHud .l{height:16px;margin-top:3px;color:#ffe9a8}
#blKeys{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);display:none;gap:6px;font:600 12px system-ui,"Segoe UI",sans-serif;color:#d4e7ea;white-space:nowrap}#blKeys.on{display:flex}#blKeys span{min-width:88px;text-align:center;padding:5px 8px;border-radius:7px;background:rgba(3,22,31,.72);border:1px solid rgba(175,226,220,.2)}#blKeys b{display:block;color:#f4c47e;font-size:13px}
.rtag .blI{line-height:0;filter:drop-shadow(0 1px 2px #000);opacity:.85}.rtag .blI.m{opacity:1;filter:drop-shadow(0 0 6px currentColor)}.rtag .sb{width:64px;height:3px;margin:2px auto 0;background:rgba(255,255,255,.12)}.rtag .sb i{display:block;height:100%;background:#fff}
#blBars{position:fixed;inset:0;z-index:22;pointer-events:none}#blBars i{position:absolute;left:0;right:0;height:0;background:#000;transition:height .45s}#blBars i:first-child{top:0}#blBars i:last-of-type{bottom:0}#blBars.on i{height:12vh}#blBars b{position:absolute;left:0;right:0;bottom:4vh;text-align:center;font:700 22px Orbitron,system-ui,sans-serif;letter-spacing:4px;color:#fff;opacity:0;transition:opacity .2s}#blBars.on b{opacity:1}
body.blSo #hud>*:not(#blBars),body.blSo #tags{visibility:hidden}body:has(#tgBar.on) #blHud{bottom:116px}@media (max-width:1000px){#blKeys span{min-width:0;padding:4px 6px;font-size:10px}}`; document.head.appendChild(css);
  const hud = document.createElement('div'); hud.id = 'blHud'; hud.innerHTML = `<div class="st">${STANCES.map((s, i) => `<span style="color:${s.css}">${iconOf(i, s.css, 20)}</span>`).join('')}</div><div class="p"><i><b></b></i><i><b></b></i><i><b></b></i></div><div class="l"></div>`; $('hud').appendChild(hud);
  const keysEl = document.createElement('div'); keysEl.id = 'blKeys'; keysEl.innerHTML = [['Q', 'STANCE'], ['LEFT CLICK', 'QUICK CUT'], ['F', 'TECHNIQUE'], ['SPACE', 'GUARD · PARRY'], ['SHIFT', 'DODGE'], ['H', 'HEAL'], ['RIGHT CLICK', 'HEAVY CUT'], ['E', 'STANCE']].map(([k, n]) => `<span><b>${k}</b>${n}</span>`).join(''); $('hud').appendChild(keysEl);
  const barsEl = document.createElement('div'); barsEl.id = 'blBars'; barsEl.innerHTML = '<i></i><i></i><b></b>'; document.body.appendChild(barsEl);
  const bars = on => { barsEl.classList.toggle('on', on); document.body.classList.toggle('blSo', on); }, say = t => { barsEl.lastChild.textContent = t; };
  let shown = '';
  function draw(){ const on = B.on() && state === 'play'; hud.classList.toggle('on', on && !TOUCH); keysEl.classList.toggle('on', on && !TOUCH); if (!on) return; const p = B.pips(), stand = canStand(), label = now - flash_ < 1.4 ? st().name + ' · ' + st().tip : stand ? 'V = STANDOFF' : p >= 3 ? 'F = THREE WINDS' : p >= 1 && Duel.hp < Duel.T.HP - 20 ? 'H = HEAL' : p >= 1 ? 'F = SKY CUT' : ''; const key = [B.stance, B.focus.toFixed(0), label].join('|'); if (key === shown) return; shown = key; [...hud.children[0].children].forEach((e, i) => e.classList.toggle('on', i === B.stance)); [...hud.children[1].children].forEach((e, i) => { const v = clamp((B.focus - i*33.33)/33.33, 0, 1); e.firstChild.style.width = (v*100).toFixed(0) + '%'; e.classList.toggle('full', v >= .999); }); hud.children[2].textContent = label; }
  const _update = update; update = function(dt){ if (SO){ if (B.on() && state === 'play'){ soTick(dt); return; } SO = null; bars(false); } const r = _update.call(this, dt); draw(); return r; };
})();

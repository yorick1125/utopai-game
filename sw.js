// OFFLINE PLAY for the free games on the site (written to <site>/sw.js by tools/site_games.mjs, which fills in BUILD and FILES).
// Online the newest version always wins: the page comes from the network, and files are only taken from the copy on the
// device when that copy belongs to the very same build. The paid game is never kept: it is not in FILES.
const BUILD = 'build-2598f8db4c03';
const FILES = {"play/chase.pck":"5c8207524d54","play/darwins-garden.pck":"29c3b6a9f13d","play/index.apple-touch-icon.png":"278d81b2db7e","play/index.audio.position.worklet.js":"be33985bc716","play/index.audio.worklet.js":"5b476a9c9ce6","play/index.icon.png":"f8ef1ae2214c","play/index.js":"33c94cb3175f","play/index.png":"3cb4495c0b98","play/index.wasm":"fc74679e3b97","play/music/after_chase/title_blanguage.ogg":"706e2506be10","play/music/bedtime/bedtime_boogie.ogg":"8723977e4248","play/music/ending/fatihah.ogg":"3a4913c28ab4","play/music/farm/farm_euphoria.ogg":"35742b304260","play/music/future/future_inthefuture.ogg":"1b53ab6e2b0d","play/music/harvest/harvest_girigiri.ogg":"5afaaef340aa","play/music/hunt/hunt_kankan.ogg":"c14c3d1994d6","play/music/hunt/hunt_oriental_trap.ogg":"3b5d8814c6e8","play/music/hunt/hunt_raining.ogg":"4d9b760b3a25","play/music/luna/luna_latin.ogg":"6457aa2f040f","play/music/plane/plane_timegear.ogg":"ea8b91de3b62","play/music/quiz/quiz_personalityquiz.ogg":"065f18eceb8d","play/music/stars/stars_lucki.ogg":"0739ca9d5b12","play/music/title/title_master_of_minds.ogg":"c7c7ddee61c8","play/music/vision_elijah/vision_phase_vox.ogg":"1477bd463ada","play/music/vision_luna/vision_loat.ogg":"18965bd17d7e","play/small.audio.position.worklet.js":"be33985bc716","play/small.audio.worklet.js":"5b476a9c9ce6","play/small.js":"75f89c5b08a8","play/small.wasm":"d8d890e9c113"};            // path from the site's root -> hash of its content
const ROOT = new URL('./', self.location).href, BOX = 'utopai-offline';
const PAGES = { 'play/chase.html': ['Chase', 'play/chase.pck'], 'play/darwins-garden.html': ["Darwin's Garden", 'play/darwins-garden.pck'] };
// Darwin's Garden runs on its own lighter engine (play/small.*, tools/garden_light.mjs); it only shares the pictures of index.*
const ENGINE = (page) => { const light = page === 'play/darwins-garden.html' && !!FILES['play/small.wasm'];
  return Object.keys(FILES).filter((f) => light ? f.startsWith('play/small.') || /^play\/index\..*png$/.test(f) : f.startsWith('play/index.')); };
const key = (f) => ROOT + f + '?h=' + (FILES[f] || 'page');
let stale = false;                  // the page on screen is newer than this worker: stay out of its way

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

async function keep(page) {
  const box = await caches.open(BOX), want = [...ENGINE(page), PAGES[page][1]];
  for (const f of want) {
    if (await box.match(key(f))) continue;
    const r = await fetch(ROOT + f, { cache: 'no-cache' });          // asks "still the same?": no second download when it is
    if (!r.ok) return;
    await box.put(key(f), r);
  }
  const html = await fetch(ROOT + page, { cache: 'no-cache' });
  if (!html.ok || !(await html.clone().text()).includes(BUILD)) return;   // a newer version went live meanwhile: next visit
  await box.put(key(page), html);
  const now = new Set([...Object.keys(FILES), ...Object.keys(PAGES)].map(key));
  for (const old of await box.keys()) if (!now.has(old.url)) await box.delete(old);
}
self.addEventListener('message', (e) => {
  const page = e.data && e.data.keep;
  if (Object.hasOwn(PAGES, page)) e.waitUntil(keep(page).then(() => e.source && e.source.postMessage({ kept: page }), () => {}));
});

async function open(req, page) {    // a game page: the network's, or the kept one when there is no connection (or almost none)
  const box = await caches.open(BOX), mine = await box.match(key(page));
  try {
    const r = await (mine ? Promise.race([fetch(req), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 5000))]) : fetch(req));
    if (!r.ok) throw new Error(r.status);
    stale = !(await r.clone().text()).includes(BUILD);
    return r;
  } catch (err) { if (!mine) throw err; stale = false; return mine; }
}
async function home(req) {          // the site's front page without a connection: the games that are on this device
  try { return await fetch(req); } catch (err) {
    const box = await caches.open(BOX); let links = '';
    for (const p in PAGES) if (await box.match(key(p))) links += '<a href="' + ROOT + p + '">' + PAGES[p][0] + '</a>';
    if (!links) throw err;
    return new Response('<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>UtopAi - offline</title><style>body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:#160b26;color:#fff;font:18px/1.5 system-ui,sans-serif;text-align:center}a{width:min(320px,86vw);padding:20px 0;border-radius:10px;background:#6a2bd9;color:#fff;text-decoration:none;font-size:23px}</style><h1>No connection</h1><div>These still work:</div>' + links + '</html>', { headers: { 'content-type': 'text/html; charset=utf-8' } });
  }
}
async function file(req, f) {
  const box = await caches.open(BOX), mine = await box.match(key(f));
  if (mine) return mine;
  const r = await fetch(req);
  if (r.ok && f.startsWith('play/music/')) box.put(key(f), r.clone()).catch(() => {});   // a song you have heard is yours offline too
  return r;
}
self.addEventListener('fetch', (e) => {
  const url = e.request.url.split(/[?#]/)[0];
  if (e.request.method !== 'GET' || !url.startsWith(ROOT) || e.request.headers.has('range')) return;
  const f = decodeURIComponent(url.slice(ROOT.length));
  if (e.request.mode === 'navigate') {
    if (Object.hasOwn(PAGES, f)) e.respondWith(open(e.request, f));
    else if (f === '' || f === 'index.html') e.respondWith(home(e.request));
  } else if (!stale && Object.hasOwn(FILES, f)) e.respondWith(file(e.request, f));
});

// OFFLINE PLAY for the free games on the site (written to <site>/sw.js by tools/site_games.mjs, which fills in BUILD and FILES).
// Online the newest version always wins: the page comes from the network, and files are only taken from the copy on the
// device when that copy belongs to the very same build. The paid game is never kept: it is not in FILES.
const BUILD = 'build-9ab02998c064';
const FILES = {"play/chase.pck":"3645024c074e","play/darwins-garden.pck":"6fa88bd81bc4","play/index.apple-touch-icon.png":"278d81b2db7e","play/index.audio.position.worklet.js":"be33985bc716","play/index.audio.worklet.js":"5b476a9c9ce6","play/index.icon.png":"f8ef1ae2214c","play/index.js":"33c94cb3175f","play/index.png":"3cb4495c0b98","play/index.wasm":"fc74679e3b97","play/music/after_chase/title_blanguage.ogg":"fe4ebb1e67f9","play/music/bedtime/bedtime_boogie.ogg":"49db1d4d731f","play/music/ending/fatihah.ogg":"e0c9b8f62ec6","play/music/farm/farm_euphoria.ogg":"7fe4e4ac32be","play/music/future/future_inthefuture.ogg":"191c0c3a3bfe","play/music/harvest/harvest_girigiri.ogg":"52e7ade878c8","play/music/hunt/hunt_kankan.ogg":"152ede6e52bd","play/music/hunt/hunt_oriental_trap.ogg":"41b7f59daa05","play/music/hunt/hunt_raining.ogg":"283efcb20fb5","play/music/luna/luna_latin.ogg":"4ec73a95834e","play/music/plane/plane_timegear.ogg":"0ede08d6b2bf","play/music/quiz/quiz_personalityquiz.ogg":"ae77657c75ef","play/music/stars/stars_lucki.ogg":"2c6b211d9b6c","play/music/title/title_master_of_minds.ogg":"d5f98a772e4d","play/music/vision_elijah/vision_phase_vox.ogg":"b7d6313ec365","play/music/vision_luna/vision_loat.ogg":"50a14ce50a5a","play/small.audio.position.worklet.js":"be33985bc716","play/small.audio.worklet.js":"5b476a9c9ce6","play/small.js":"cb0f813d8e5a","play/small.wasm":"d8d890e9c113"};            // path from the site's root -> hash of its content
const ROOT = new URL('./', self.location).href, BOX = 'utopai-offline';
const PAGES = { 'play/chase.html': ['Chase', 'play/chase.pck'], 'play/darwins-garden.html': ["Darwin's Garden", 'play/darwins-garden.pck'] };
// The free games run on their own lighter engine (play/small.*, tools/garden_light.mjs); they only share the pictures of index.*
const ENGINE = () => { const light = !!FILES['play/small.wasm'];
  return Object.keys(FILES).filter((f) => light ? f.startsWith('play/small.') || /^play\/index\..*png$/.test(f) : f.startsWith('play/index.')); };
const key = (f) => ROOT + f + '?h=' + (FILES[f] || 'page');
let stale = false;                  // the page on screen is newer than this worker: stay out of its way

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

async function keep(page) {
  const box = await caches.open(BOX), want = [...ENGINE(), PAGES[page][1]];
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

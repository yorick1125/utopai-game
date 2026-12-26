// WHERE PLAYERS COME FROM. No cookies, no ids, no third-party trackers: one word ("tiktok", "youtube"...) remembered on
// the player's own device, and a per-day count on our own server. Used by index.html and by the games in play/.
//   Put ?ref=tiktok on any link (or utm_source=tiktok). Without one: the in-app browser or the referring site tells us.
(function () {
  // Yorick's own devices (marked by logging in to the admin panel on the portfolio) are never counted: every call to the counter is dropped.
  let mine = false; try { mine = localStorage.getItem('utopai_me') === '1'; } catch (_) {}
  if (mine) {
    const isTrack = u => String(u && u.url || u).includes('/functions/v1/track');
    const f = window.fetch.bind(window), sb = navigator.sendBeacon.bind(navigator);
    window.fetch = (u, o) => isTrack(u) ? Promise.resolve(new Response('ok')) : f(u, o);
    navigator.sendBeacon = (u, d) => isTrack(u) ? true : sb(u, d);
  }
  const KNOWN = ['tiktok', 'instagram', 'youtube', 'linkedin', 'itch', 'friend', 'other', 'direct'];
  const ALIAS = { tt: 'tiktok', ig: 'instagram', insta: 'instagram', yt: 'youtube', li: 'linkedin', share: 'friend', 'itch.io': 'itch' };
  const ENDPOINT = 'https://wkjmqtanrbowngbsfqlw.supabase.co/functions/v1/track';
  const norm = s => { s = String(s || '').toLowerCase().trim(); s = ALIAS[s] || s; return KNOWN.includes(s) ? s : (s ? 'other' : ''); };
  function detect() {
    const q = new URLSearchParams(location.search);
    const tag = norm(q.get('ref') || q.get('utm_source')); if (tag) return tag;
    const ua = navigator.userAgent;
    if (/TikTok|musical_ly|BytedanceWebview/i.test(ua)) return 'tiktok';
    if (/Instagram/i.test(ua)) return 'instagram';
    let host = ''; try { host = document.referrer ? new URL(document.referrer).hostname : ''; } catch (_) {}
    if (!host || host === location.hostname) return 'direct';
    if (/(^|\.)tiktok\.com$/.test(host)) return 'tiktok';
    if (/(^|\.)instagram\.com$/.test(host)) return 'instagram';
    if (/(^|\.)(youtube\.com|youtu\.be)$/.test(host)) return 'youtube';
    if (/(^|\.)(linkedin\.com|lnkd\.in)$/.test(host)) return 'linkedin';
    if (/(^|\.)(itch\.io|itch\.zone)$/.test(host)) return 'itch';
    return 'other';
  }
  // a later plain visit never erases a known source ("direct" only counts when nothing else is known)
  window.utopaiSource = function () {
    let kept = ''; try { kept = norm(localStorage.getItem('utopai_src')); } catch (_) {}
    const now = detect(), src = now !== 'direct' ? now : (kept || 'direct');
    try { localStorage.setItem('utopai_src', src); } catch (_) {}
    return src;
  };
  window.utopaiSend = function (g, e, ed) {
    if (navigator.webdriver || location.protocol === 'file:') return;
    const body = JSON.stringify({ g, e, ed, v: '1', p: 'web', d: 0 });
    try { navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'text/plain' })) || fetch(ENDPOINT, { method: 'POST', body, keepalive: true }); } catch (_) {}
  };
  // a game page: <script src="../source.js" data-game="chase"></script> counts one play per browser session, by source
  const game = document.currentScript && document.currentScript.dataset.game;
  if (game) { try { const k = 'utopai_src_' + game; if (!sessionStorage.getItem(k)) { sessionStorage.setItem(k, '1'); window.utopaiSend(game, 'source', 'src-' + window.utopaiSource()); } } catch (_) {} }
})();

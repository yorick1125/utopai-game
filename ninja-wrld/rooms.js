// ROOMS: real players over the internet with no server of ours (2026-12-26).
// The player who opens a room is its hub: everyone connects to the hub, and the hub passes each message on to the others.
// Only the introduction goes through PeerJS's free public service (0.peerjs.com); the game itself goes player to player.
// Players in a room are connected directly, so they could see each other's internet address. Fine for friends with a code.
// For strangers (quick match) set Rooms.relay = { urls, username, credential } (a TURN server): then everything goes through
// it and nobody sees anybody's address. PeerJS's own free relay is gone (checked 2026-12-26: its names no longer resolve),
// so without one, two players behind very strict networks cannot connect, and quick match stays out of published builds.
// The hub is the referee: it stamps every message with the sender it really came from, and it drops orders only a hub may give.
// The same file is used by Ninja Wrld and Jungle Games: change it in one, copy it to the other.
'use strict';
const Rooms = (() => {
  const STUN = { urls:'stun:stun.l.google.com:19302' };
  const MSG_PER_SEC = 90;
  const ready = () => typeof Peer !== 'undefined';
  const mkPeer = (id, strangers) => { const r = api.relay, o = { debug:0, config:{ sdpSemantics:'unified-plan', iceServers:r ? [STUN, r] : [STUN], iceTransportPolicy:r && strangers ? 'relay' : 'all' } }; return id ? new Peer(id, o) : new Peer(o); };
  const plain = d => d && typeof d === 'object' && !Array.isArray(d) && !(d instanceof ArrayBuffer) ? d : null;
  const err = (type, msg) => Object.assign(new Error(msg), { type });
  const safeId = s => String(s ?? '').replace(/[^a-z0-9]/gi, '').slice(0, 12);

  // o: { id, me, max, strangers, accept(), guard(m), recv(m), gone(id), lost() }
  function host(o){
    return new Promise((ok, fail) => {
      if (!ready()) return fail(err('nolib', 'Online play needs lib/peerjs.min.js.'));
      const peer = mkPeer(o.id, o.strangers), conns = new Map(); let open = false, closed = false;
      const to = setTimeout(() => { if (!open){ peer.destroy(); fail(err('network', 'Could not reach the room service. Check your internet and try again.')); } }, 15000);
      const all = (m, except) => { for (const c of conns.keys()) if (c !== except && c.open) try { c.send(m); } catch (e) {} };
      const drop = c => { const w = conns.get(c); if (!w) return; conns.delete(c); if (w.id){ all({ type:'bye', from:w.id }); if (o.gone) o.gone(w.id); } };
      peer.on('open', () => { if (open) return; open = true; clearTimeout(to); ok({ host:true, hub:o.me, count:() => conns.size, send:m => all(m), close:async () => { closed = true; all({ type:'_end' }); await new Promise(r => setTimeout(r, 60)); peer.destroy(); } }); });
      peer.on('disconnected', () => { if (!closed) try { peer.reconnect(); } catch (e) {} });       // friends already in stay in
      peer.on('error', e => { if (!open){ clearTimeout(to); peer.destroy(); fail(err(e.type, e.type === 'unavailable-id' ? 'That room code is taken. Try again.' : 'Connection problem (' + (e.type || e.message) + ').')); } });
      peer.on('connection', c => {
        c.on('open', () => {
          if (conns.size >= o.max - 1 || (o.accept && !o.accept())){ try { c.send({ type:'_full' }); } catch (e) {} setTimeout(() => c.close(), 400); return; }
          conns.set(c, { id:'', n:0, t:0 }); c.send({ type:'_hub', id:o.me });
        });
        c.on('data', d => {
          const m = plain(d), w = conns.get(c); if (!m || !w || typeof m.type !== 'string' || m.type[0] === '_') return;
          const s = Math.floor(performance.now()/1000); if (s !== w.t){ w.t = s; w.n = 0; } if (++w.n > MSG_PER_SEC) return;
          if (!w.id){ const id = safeId(m.from); if (!id || id === o.me || [...conns.values()].some(x => x.id === id)){ c.close(); return; } w.id = id; }
          m.from = w.id;                                    // nobody can speak as somebody else
          if (m.type === 'bye'){ drop(c); c.close(); return; }
          if (o.guard && !o.guard(m)) return;
          o.recv(m); all(m, c);
        });
        c.on('close', () => drop(c)); c.on('error', () => drop(c));
      });
    });
  }

  // One guest identity can try several rooms in a row (quick match does).
  function guest(strangers){
    if (!ready()) return Promise.reject(err('nolib', 'Online play needs lib/peerjs.min.js.'));
    return new Promise((ok, fail) => {
      const peer = mkPeer(null, strangers); let up = false, onErr = null, mine = false;
      const to = setTimeout(() => { if (!up){ peer.destroy(); fail(err('network', 'Could not reach the room service. Check your internet and try again.')); } }, 15000);
      peer.on('error', e => { if (!up){ clearTimeout(to); peer.destroy(); fail(err(e.type, 'Connection problem (' + (e.type || e.message) + ').')); } else if (onErr) onErr(e); });
      peer.on('open', () => { if (up) return; up = true; clearTimeout(to); ok({
        close:() => { if (!mine) peer.destroy(); },
        // o: { id, recv(m), lost() }
        join:(o, ms = 12000) => new Promise((yes, no) => {
          let done = false, bye = false; const c = peer.connect(o.id, { reliable:true });
          const end = (e, tx) => { if (done) return; done = true; clearTimeout(t); onErr = null; if (e){ try { c.close(); } catch (x) {} no(e); } else { mine = true; yes(tx); } };
          const t = setTimeout(() => end(err('timeout', 'The room did not answer.')), ms);
          onErr = e => { if (e.type === 'peer-unavailable') end(err('peer-unavailable', 'Room not found.')); };
          const lost = () => { if (done && !bye){ bye = true; peer.destroy(); if (o.lost) o.lost(); } };
          c.on('data', d => { const m = plain(d); if (!m || typeof m.type !== 'string') return;
            if (m.type === '_full') return end(err('full', 'That room is full or already playing.'));
            if (m.type === '_hub') return end(null, { host:false, hub:safeId(m.id), count:() => 1, send:x => { if (c.open) try { c.send(x); } catch (e) {} }, close:async () => { bye = true; await new Promise(r => setTimeout(r, 60)); peer.destroy(); } });
            if (m.type === '_end') return lost();
            if (done && m.type[0] !== '_') o.recv(m); });
          c.on('close', lost); c.on('error', () => end(err('network', 'Could not connect to the room.')));
        }) }); });
    });
  }

  async function join(o){
    const g = await guest(o.strangers);
    try { return await g.join(o); } catch (e) { g.close(); throw e; }
  }

  // Quick match without a matchmaking server: rooms have known names (<prefix>0, <prefix>1...). Join the first one that has
  // a free place; if a name is free, open that room and wait for the next player.
  async function quick(o){
    const g = await guest(o.strangers); let busy = null;
    for (let pass = 0; pass < 2; pass++) for (let k = 0; k < (o.slots || 6); k++){
      for (let again = 0; again < 3; again++){
        try { return await g.join(Object.assign({}, o, { id:o.prefix + k }), 4500); }
        catch (e){
          busy = e; if (e.type === 'timeout') continue;                     // knocked while the room was still opening: knock again
          if (e.type !== 'peer-unavailable') break;
          try { const tx = await host(Object.assign({}, o, { id:o.prefix + k })); g.close(); return tx; }
          catch (x){ busy = x; if (x.type !== 'unavailable-id'){ g.close(); throw x; } }       // somebody opened it first: join them
        }
      }
    }
    g.close(); throw busy || err('full', 'Every room is full. Try again.');
  }
  const api = { relay:null, ready, host, join, quick, safeId };
  return api;
})();

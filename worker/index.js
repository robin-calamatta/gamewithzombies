// The meeting point. It runs no game: it passes messages between up to four devices, keeps track of who hosts,
// hands the job to somebody else when the host leaves, and keeps the list of public games.
import { DurableObject } from 'cloudflare:workers';
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ', newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (n) => LETTERS[n % LETTERS.length]).join('');
const room = (env, name) => env.ROOM.get(env.ROOM.idFromName(name));

export default {
  async fetch(req, env) {
    const url = new URL(req.url), path = url.pathname;
    if (env.HOME && url.hostname.endsWith('.workers.dev') && req.method === 'GET' && path === '/') return Response.redirect(env.HOME + '/' + url.search, 302);
    if (path === '/api/rooms' && req.method === 'POST') { for (let i = 0; i < 8; i++) { const code = newCode(); if (await room(env, code).open(code)) return json({ code }); } return json({ error: 'busy' }, 503); }
    if (path === '/api/rooms') return json({ rooms: await room(env, 'list').list() });
    const info = path.match(/^\/api\/room\/([A-Z]{4})$/); if (info) return json(await room(env, info[1]).info());
    const ws = path.match(/^\/ws\/([A-Z]{4})$/); if (ws) return room(env, ws[1]).fetch(req);
    return env.ASSETS.fetch(req);
  },
};

export class Room extends DurableObject {
  async open(code) { const at = await this.ctx.storage.get('at'); if (at && Date.now() - at < 12 * 3600e3) return false; await this.ctx.storage.put({ at: Date.now(), code }); await this.ctx.storage.setAlarm(Date.now() + 12 * 3600e3); return true; }
  async info() { return { ok: !!(await this.ctx.storage.get('at')), people: this.ctx.getWebSockets().length }; }
  async alarm() { if (this.ctx.getWebSockets().length) return this.ctx.storage.setAlarm(Date.now() + 6 * 3600e3); await this.ctx.storage.deleteAll(); }
  // the public list lives in a room of its own
  async announce(code, info) { const l = (await this.ctx.storage.get('list')) || {}; if (info) l[code] = { ...info, code, at: Date.now() }; else delete l[code]; for (const k in l) if (Date.now() - l[k].at > 100e3) delete l[k]; await this.ctx.storage.put('list', l); }
  async list() { const l = (await this.ctx.storage.get('list')) || {}; return Object.values(l).filter((r) => Date.now() - r.at < 100e3 && r.n < 4).sort((a, b) => b.at - a.at).slice(0, 30); }

  async fetch(req) {
    if (req.headers.get('Upgrade') !== 'websocket') return json({ error: 'expected websocket' }, 426); const url = new URL(req.url), id = url.searchParams.get('id') || '', [client, server] = Object.values(new WebSocketPair());
    const refuse = (why) => { server.accept(); server.send(JSON.stringify({ k: 'refused', why })); server.close(4000, why); return new Response(null, { status: 101, webSocket: client }); };
    if (!(await this.ctx.storage.get('at'))) return refuse('noroom'); if (!/^[a-z0-9]{8,20}$/.test(id)) return refuse('badid'); for (const w of this.ctx.getWebSockets(id)) try { w.close(4001, 'elsewhere'); } catch { /* gone */ } const others = this.live().filter((w) => w.deserializeAttachment().id !== id); if (others.length >= 4) return refuse('full');
    this.ctx.acceptWebSocket(server, [id]); server.serializeAttachment({ id, at: Date.now() }); await this.roster(); return new Response(null, { status: 101, webSocket: client });
  }
  live(not) { return this.ctx.getWebSockets().filter((w) => w !== not && w.readyState === 1 && w.deserializeAttachment()); }
  // the first device is the host for as long as it stays; after that the one that has been here longest
  async roster(not, drop) { const all = this.live(not).sort((a, b) => a.deserializeAttachment().at - b.deserializeAttachment().at), ids = [...new Set(all.map((w) => w.deserializeAttachment().id))]; let host = this.host ?? (await this.ctx.storage.get('host')); if (!ids.includes(host) || host === drop) host = ids.find((i) => i !== drop) || ids[0]; if (host !== this.host) { this.host = host; await this.ctx.storage.put('host', host || ''); } this.hostSeen = Date.now(); const m = JSON.stringify({ k: 'room', host, ids }); for (const w of all) try { w.send(m); } catch { /* gone */ } }
  async webSocketMessage(ws, data) {
    if (data === 'ping') return ws.send('pong'); const me = ws.deserializeAttachment(); if (!me) return; this.host ??= await this.ctx.storage.get('host');
    if (me.id === this.host) { this.hostSeen = Date.now(); if (typeof data === 'string' && data.startsWith('{"k":"pub"')) { const m = JSON.parse(data), code = await this.ctx.storage.get('code'); const i = m.info; return room(this.env, 'list').announce(code, i && { name: String(i.name).slice(0, 14), mode: String(i.mode).slice(0, 40), n: Number(i.n) || 1 }); } if (typeof data === 'string' && data.startsWith('{"to":"')) { const id = data.slice(7, data.indexOf('"', 7)); for (const w of this.ctx.getWebSockets(id)) try { w.send(data); } catch { /* gone */ } return; } for (const w of this.live(ws)) try { w.send(data); } catch { /* gone */ } return; }
    if (typeof data !== 'string' || data.length > 6000) return; if (data === '{"k":"stale"}') { if (Date.now() - (this.hostSeen || 0) > 4000) { const old = this.host; await this.roster(null, old); } return; } const msg = `{"from":"${me.id}","m":${data}}`; for (const w of this.ctx.getWebSockets(this.host)) try { w.send(msg); } catch { /* gone */ }
  }
  async webSocketClose(ws) { await this.gone(ws); } async webSocketError(ws) { await this.gone(ws); }
  async gone(ws) { await this.roster(ws); if (!this.live(ws).length) { const code = await this.ctx.storage.get('code'); if (code) await room(this.env, 'list').announce(code, null); } }
}

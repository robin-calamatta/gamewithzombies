// The line to the room. Reconnects by itself. Whoever hosts runs the game; the room decides who that is.
export class Net {
  constructor(code, id, on) { this.code = code; this.id = id; this.on = on; this.wait = 400; this.dead = false; this.connect(); this.beat = setInterval(() => { if (this.ws?.readyState === 1) { if (performance.now() - this.seen > 15000) return this.ws.close(); this.ws.send('ping'); } }, 5000); }
  connect() {
    if (this.dead) return; const ws = this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/${this.code}?id=${this.id}`); ws.binaryType = 'arraybuffer'; this.seen = performance.now();
    ws.onopen = () => { this.wait = 400; this.on.open?.(); }; ws.onmessage = (e) => { this.seen = performance.now(); if (e.data === 'pong') return; if (typeof e.data !== 'string') return this.on.binary?.(e.data); let m; try { m = JSON.parse(e.data); } catch { return; } if (m.k === 'refused') { this.dead = true; this.on.refused?.(m.why); return; } this.on.message?.(m); };
    ws.onclose = () => { if (this.ws !== ws || this.dead) return; this.on.lost?.(); this.timer = setTimeout(() => this.connect(), this.wait); this.wait = Math.min(4000, this.wait * 1.7); };
  }
  send(m) { if (this.ws?.readyState === 1 && this.ws.bufferedAmount < 200000) { this.ws.send(m instanceof ArrayBuffer ? m : JSON.stringify(m)); return true; } return false; }
  close() { this.dead = true; clearInterval(this.beat); clearTimeout(this.timer); this.ws?.close(); }
}
// a snapshot is a little text followed by the zombies as plain numbers
const enc = new TextEncoder(), dec = new TextDecoder();
export function pack(o, z) { const a = enc.encode(JSON.stringify(o)), pad = (4 - a.length % 4) % 4, b = new Uint8Array(4 + a.length + pad + z.byteLength); new DataView(b.buffer).setUint32(0, a.length, true); b.set(a, 4); b.set(new Uint8Array(z.buffer, z.byteOffset, z.byteLength), 4 + a.length + pad); return b.buffer; }
export function unpack(buf) { const n = new DataView(buf).getUint32(0, true), o = JSON.parse(dec.decode(new Uint8Array(buf, 4, n))), at = 4 + n + (4 - n % 4) % 4; return { o, z: new Int16Array(buf.slice(at)) }; }

export const store = { get(k, d) { try { const v = localStorage.getItem('azl:' + k); return v === null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem('azl:' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
export const rid = (n = 10) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (v) => 'abcdefghjkmnpqrstuvwxyz23456789'[v % 31]).join('');

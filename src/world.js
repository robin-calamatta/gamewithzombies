// Turns snapshots into smooth movement: keeps the last few and shows a moment slightly in the past.
const TAU = Math.PI * 2, mix = (a, b, f) => a + (b - a) * f, ang = (a, b, f) => a + (((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI) * f;
export class World {
  constructor(delay) { this.delay = delay; this.f = []; this.off = null; this.jit = 0; }
  push(o, z, now) {
    if (this.map) for (let k = 0; k < this.map.doors.length; k++) this.map.setDoor(k, !!(o.dr >> k & 1)); // gates that opened on the host's computer open here too
    if (this.map && o.sa) this.map.dock(o.sa[1] ? o.sa[0] : -1);
    const last = this.f[this.f.length - 1]; if (last && o.t < last.o.t - .5) { this.f = []; this.off = null; } // somebody else took over, or a checkpoint
    const off = now / 1000 - o.t; if (this.off === null) this.off = off; else { this.jit = Math.max(this.jit * .995, Math.abs(off - this.off)); this.off += (off - this.off) * (off < this.off ? .2 : .02); }
    const ix = new Map(); for (let k = 0; k < z.length; k += 6) ix.set(z[k], k); this.f.push({ o, z, ix }); if (this.f.length > 12) this.f.shift();
  }
  get last() { return this.f[this.f.length - 1]?.o; }
  sample(now) {
    const n = this.f.length; if (!n) return null; const t = now / 1000 - this.off - this.delay - (this.delay > .05 ? Math.min(.1, this.jit) : 0); let k = n - 1; while (k > 0 && this.f[k - 1].o.t > t) k--; if (k === 0 && n > 1) k = 1; const b = this.f[k], a = this.f[Math.max(0, k - 1)], span = b.o.t - a.o.t, f = span > 0 ? Math.max(0, Math.min(1.25, (t - a.o.t) / span)) : 1;
    const z = []; for (let i = 0; i < b.z.length; i += 6) { const id = b.z[i], j = a.ix.get(id), x = b.z[i + 2] / 100, y = b.z[i + 3] / 100, r = b.z[i + 4] / 1000; const q = { i: id, k: b.z[i + 1] & 63, st: b.z[i + 1] >> 6, x, y, a: r, hp: b.z[i + 5] / 1000 }; if (j !== undefined) { const ax = a.z[j + 2] / 100, ay = a.z[j + 3] / 100; if (Math.abs(ax - x) + Math.abs(ay - y) < 4) { q.x = mix(ax, x, f); q.y = mix(ay, y, f); q.a = ang(a.z[j + 4] / 1000, r, f); } } z.push(q); }
    const o = this.last, p = o.p.map((u) => { const c = b.o.p.find((v) => v.id === u.id), e = a.o.p.find((v) => v.id === u.id); if (!c || !e || c.tp !== e.tp) return { ...u }; return { ...u, x: mix(e.x, c.x, f), y: mix(e.y, c.y, f), a: ang(e.a, c.a, f) }; });
    const np = o.np.map((u) => { const c = b.o.np.find((v) => v[0] === u[0]), e = a.o.np.find((v) => v[0] === u[0]), [i, k2, x, y, r, mv, hp, follow, safe] = u; return { i, k: k2, x: c && e ? mix(e[2], c[2], f) : x, y: c && e ? mix(e[3], c[3], f) : y, a: c && e ? ang(e[4], c[4], f) : r, mv, hp, follow, safe }; });
    const pe = (o.pe || []).map((u) => { const c = b.o.pe?.find((v) => v[0] === u[0]), e = a.o.pe?.find((v) => v[0] === u[0]), [i, k2, x, y, r, mv] = u; return { i, k: k2, x: c && e ? mix(e[2], c[2], f) : x, y: c && e ? mix(e[3], c[3], f) : y, a: r, mv }; });
    const sh = o.sh.map(([i, k2, x, y, r, d, q, T]) => { const tt = Math.max(0, q + Math.min(.25, t - o.t)), g = Math.max(0, Math.min(1, tt / (k2 === 'frag' ? .55 : T))); return { i, k: k2, x: x + Math.cos(r) * d * g, y: y + Math.sin(r) * d * g, a: r, f: g, t: tt }; });
    const bu = o.bu && a.o.bu && b.o.bu ? { x: mix(a.o.bu[0], b.o.bu[0], f), y: o.bu[1], a: o.bu[2], hp: o.bu[3], go: o.bu[4] } : o.bu ? { x: o.bu[0], y: o.bu[1], a: o.bu[2], hp: o.bu[3], go: o.bu[4] } : null;
    let ride = null; if (o.rn) { let c = b.o.rn, e = a.o.rn || c, d = c[0], L = this.map?.run?.loop ? this.map.run.len : 0, q = d - e[0]; if (L) q -= Math.round(q / L) * L; if (Math.abs(q) < 12) d = e[0] + q * f; ride = { d: L ? (d + L) % L : d, go: c[1] }; }
    return { o, t, z, p, np, pe, sh, bu, ride };
  }
}

// Things that run on a fixed track: the night bus, trains, a harvester, a roller coaster, a Zamboni.
// Where one is depends only on how far along its track it has gone, so everybody can work that out from a single number.
import { ZOMBIES, CELL } from './data.js';
const H = Math.hypot, TAU = Math.PI * 2, STEP = .5;
// a rounded rectangle, clockwise from the middle of the top; or a straight line
export function track(o) {
  const P = []; if (o.line) { const [x0, y, x1] = o.line; for (let d = 0; d <= Math.abs(x1 - x0); d += STEP) P.push([x0 + Math.sign(x1 - x0) * d, y, x1 > x0 ? 0 : Math.PI]); } else {
    const { x0, y0, x1, y1, r } = o, raw = []; const seg = (ax, ay, bx, by) => { const l = H(bx - ax, by - ay); for (let d = 0; d < l; d += .1) raw.push([ax + (bx - ax) * d / l, ay + (by - ay) * d / l, Math.atan2(by - ay, bx - ax)]); }, arc = (cx, cy, a0) => { for (let a = 0; a < Math.PI / 2; a += .1 / r) raw.push([cx + Math.cos(a0 + a) * r, cy + Math.sin(a0 + a) * r, a0 + a + Math.PI / 2]); };
    seg(x0 + r, y0, x1 - r, y0); arc(x1 - r, y0 + r, -Math.PI / 2); seg(x1, y0 + r, x1, y1 - r); arc(x1 - r, y1 - r, 0); seg(x1 - r, y1, x0 + r, y1); arc(x0 + r, y1 - r, Math.PI / 2); seg(x0, y1 - r, x0, y0 + r); arc(x0 + r, y0 + r, Math.PI); for (let k = 0; k < raw.length; k += STEP / .1) P.push(raw[Math.round(k)] || raw[raw.length - 1]); }
  return { ...o, P, len: P.length * STEP, loop: !o.line };
}
export function pose(run, d) { const n = run.P.length; if (run.loop) d = ((d % run.len) + run.len) % run.len; else if (d < 0 || d > run.len) return null; const k = d / STEP, i = Math.min(n - 1, Math.floor(k)), a = run.P[i], b = run.P[run.loop ? (i + 1) % n : Math.min(n - 1, i + 1)], f = k - i; return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, a: a[2] + (((b[2] - a[2] + Math.PI) % TAU + TAU) % TAU - Math.PI) * f }; }
export const spot = (q, p) => local(q, p);
export const nearestOn = (run, x, y) => { let best = 0, bd = 1e9; run.P.forEach((p, k) => { const d = H(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = k; } }); return best * STEP; };
const local = (q, p) => { const c = Math.cos(q.a), s = Math.sin(q.a), dx = p.x - q.x, dy = p.y - q.y; return [dx * c + dy * s, -dx * s + dy * c]; };
export const aboard = (run, q, p, m = 0) => { if (!q) return false; const [u, v] = local(q, p); return Math.abs(u) < run.L / 2 + m && Math.abs(v) < run.W / 2 + m; };
// keep somebody on the same spot of the floor while the floor moves
export function carry(q0, q1, p) { const [u, v] = local(q0, p), c = Math.cos(q1.a), s = Math.sin(q1.a); p.x = q1.x + u * c - v * s; p.y = q1.y + u * s + v * c; if (p.a !== undefined) p.a += q1.a - q0.a; }
export const cars = (run, d) => Array.from({ length: run.cars || 1 }, (_, k) => pose(run, d - k * (run.gap || 0))).filter(Boolean);

export const newRide = (run) => ({ d: run.at || 0, v: 0, st: run.k === 'zam' ? 'go' : 'wait', t: run.first ?? run.wait, n: 0, laps: 0 });
export function stepRide(sim, dt) {
  const run = sim.map.run, s = sim.s, r = s.run; if (!run || !r) return; const old = pose(run, r.d);
  if (r.st === 'wait') { r.v = 0; if (!run.buy && (!run.power || s.power)) { const was = r.t; r.t -= dt; if (run.warn && was > run.warn && r.t <= run.warn) sim.ev('ridewarn', { k: run.k, x: old?.x, y: old?.y }); if (r.t <= 0) { r.st = 'go'; if (!run.loop) r.d = 0; r.from = r.d; sim.ev('ridego', { k: run.k, x: old?.x, y: old?.y }); } } }
  else {
    let top = run.v; if (run.stops) { const next = run.stops[(r.n + 1) % run.stops.length].d, left = ((next - r.d) % run.len + run.len) % run.len; if (left < 14) top = Math.max(1.6, run.v * left / 14); if (left < .35 || left > run.len - .6 && r.v > 0 && r.moved > 20) { r.st = 'wait'; r.t = run.wait; r.n = (r.n + 1) % run.stops.length; r.moved = 0; sim.ev('ridestop', { k: run.k, n: run.stops[r.n].name, x: old.x, y: old.y }); } }
    r.v += Math.max(-9 * dt, Math.min((run.acc || 4) * dt, top - r.v)); if (r.st === 'go') { r.d += r.v * dt; r.moved = (r.moved || 0) + r.v * dt; }
    if (run.loop) { if (r.d >= run.len) r.d -= run.len; if (run.laps && r.moved >= run.len * run.laps) { r.st = 'wait'; r.t = run.wait; r.moved = 0; } } else if (r.d > run.len + (run.cars || 1) * (run.gap || 0)) { r.st = 'wait'; r.t = run.wait; r.moved = 0; }
  }
  const now = pose(run, r.d); if (run.ride && old && now && r.v > 0) { for (const l of [s.z, s.items, s.turrets, s.players.filter((p) => p.bot || p.on), s.pets]) for (const q of l) if (aboard(run, old, q, .1)) carry(old, now, q); }
  if (r.v > 1.5) { const by = sim.get(r.by); for (const [k, c] of cars(run, r.d).entries()) { for (const z of [...s.z]) { if (z.dead) continue; const [u, v] = local(c, z); if (Math.abs(v) > run.W / 2 + .35 || Math.abs(u) > run.L / 2 + .5) continue; if (run.ride && u < run.L / 2 - .9) continue; if (z.hitBy === r.from + k * 1e4) continue; z.hitBy = r.from + k * 1e4; sim.hit(z, ZOMBIES[z.k].boss ? 700 : 1e6, by, { gore: 2, a: c.a + (v > 0 ? .8 : -.8), dx: 0, dy: 0, through: 1 }); if (sim.tick % 2) sim.ev('splatride', { x: z.x, y: z.y }); }
    if (!run.ride) for (const p of sim.up()) { const [u, v] = local(c, p); if (Math.abs(v) < run.W / 2 + .2 && Math.abs(u) < run.L / 2 + .3 && !(p.runAt > s.t - 1.2)) { p.runAt = s.t; p.inv = 0; sim.hurt(p, run.dmg || 60, c.x, c.y); p.x += -Math.sin(c.a) * Math.sign(v || 1) * (run.W / 2 + .9 - Math.abs(v)); p.y += Math.cos(c.a) * Math.sign(v || 1) * (run.W / 2 + .9 - Math.abs(v)); sim.map.slide(p, .4); p.tp++; } } } }
}

/* ---------- the sea, the storm and the light ---------- */
export const TILT = 34; // seconds from one roll of the ship to the next
export const tiltAt = (t) => { const c = t % TILT, side = Math.floor(t / TILT) & 1 ? 1 : -1; return c < TILT - 9 ? 0 : side * Math.sin((c - TILT + 9) / 9 * Math.PI); };
export const tideAt = (round, t) => { const r = round % 4; return round < 2 ? 0 : r === 2 ? 1 : r === 3 ? 2 : 0; };
export const beamAt = (t) => (t * .55) % TAU;
export function stepSea(sim, dt) {
  const m = sim.map, s = sim.s; if (m.tilts && s.round > 0) { const k = tiltAt(s.t); if (Math.abs(k) > .02) { if (!s.rolled) { s.rolled = 1; sim.ev('heel', { side: Math.sign(k) }); } for (const q of [...s.z, ...s.players.filter((p) => p.bot)]) { q.y += k * 3.1 * dt; m.slide(q, .4, true); } } else s.rolled = 0; }
  if (m.low) { const want = tideAt(s.round, s.t); s.tide = (s.tide || 0) + Math.max(-dt * .25, Math.min(dt * .25, want - (s.tide || 0))); if (want > 0 && s.tideSaid !== s.round) { s.tideSaid = s.round; sim.toast('The tide is coming in', 'Get to high ground. Water slows you down'); } for (const p of sim.up()) { const l = m.low[m.i(Math.floor(p.x / CELL), Math.floor(p.y / CELL))]; if (l && s.tide > 2.6 - l) p.slow = Math.max(p.slow || 0, .3); } }
  if (m.beam && s.power && sim.tick % 6 === 0) { const a = beamAt(s.t); for (const z of [...s.z]) { if (z.dead) continue; const d = H(z.x - m.beam.x, z.y - m.beam.y), q = Math.atan2(z.y - m.beam.y, z.x - m.beam.x), off = Math.abs(((q - a + Math.PI) % TAU + TAU) % TAU - Math.PI); if (d < 24 && off * Math.max(3, d) < 1.7) sim.hit(z, ZOMBIES[z.k].boss ? 40 : z.mx * .3, null, { gore: 2, through: 1 }); } }
}
export const icy = (m, x, y) => m.ice !== undefined && m.floor[m.i(Math.floor(x / CELL), Math.floor(y / CELL))] === m.ice;

// Long levels that run from left to right, with stops along the way. A route is a list of pieces;
// each theme dresses them differently. Gates hold you at a stop until its job is done, then stay open,
// so you can always walk back for a side job.
import { CELL } from './data.js';
import { GameMap, OPEN, WALL, LOW, DOOR, FLOOR, rng } from './map.js';
import { MALL_THEMES } from './mall.js';
const mid = GameMap.mid, F = FLOOR;

// a..b is the strip you walk along, in squares from the top. row(y) says what the ground is
const THEMES = {
  ...MALL_THEMES,
  suburb: { a: 7, b: 14, north: 'houses', row: (y) => (y < 9 || y > 13 ? F.grass : y === 9 || y === 13 ? F.pave : F.road), room: F.wood, wall: '#8fa3a6', inside: ['shelf', 'shelf', 'table', 'crate'], out: ['car', 'car', 'tree', 'crate', 'fenceh'], south: F.grass, dash: 11.5 },
  main: { a: 7, b: 14, north: 'shops', row: (y) => (y < 9 || y > 12 ? F.pave : F.road), room: F.tile, wall: '#8d5b45', inside: ['shelf', 'shelf', 'shelf', 'counterh'], out: ['car', 'car', 'crate', 'benchh', 'barrier'], south: F.pave, dash: 11 },
  highway: { a: 5, b: 14, north: 'rail', row: (y) => (y === 5 || y === 14 ? F.dirt : F.road), room: F.tile, wall: '#7d7468', inside: ['shelf', 'shelf', 'crate'], out: ['car', 'car', 'car', 'car', 'truck', 'barrier'], south: F.pave, dash: 9.5, density: 1.7 },
  sewer: { a: 7, b: 13, north: 'solid', row: (y) => (y === 10 || y === 11 ? F.water : F.concrete), room: F.concrete, wall: '#5f6a5c', inside: ['crate', 'pipes', 'crate'], out: ['crate', 'pipes', 'barrel', 'barrel'], south: F.concrete, density: .7 },
  woods: { a: 5, b: 15, north: 'trees', row: (y) => (y > 8 && y < 12 ? F.dirt : F.grass), room: F.wood, wall: '#6b4a30', inside: ['table', 'crate', 'shelf'], out: ['tree', 'tree', 'tree', 'rock2', 'log'], south: F.grass, density: 1.5 },
  school: { a: 8, b: 12, north: 'solid', row: () => F.tile, room: F.wood, wall: '#7f8f86', inside: ['desk', 'desk', 'desk', 'desk', 'shelf'], out: ['lockers', 'benchh', 'crate'], south: F.wood, density: .55 },
  bridge: { a: 6, b: 14, north: 'rail', row: (y) => (y === 6 || y === 14 ? F.concrete : F.road), room: F.concrete, wall: '#6f7d86', inside: ['crate', 'barrel'], out: ['car', 'barrier', 'crate', 'barrel'], south: F.concrete, dash: 10, density: .8, water: 1 },
  stadium: { a: 7, b: 13, north: 'solid', row: () => F.concrete, room: F.tile, wall: '#6b7078', inside: ['lockers', 'benchh', 'crate'], out: ['barrier', 'crate', 'benchh'], south: F.concrete, density: .7 },
};
const SIZE = { car: [2, 1], truck: [4, 2], shelf: [1, 1], table: [2, 1], crate: [1, 1], fenceh: [1, 1], counterh: [3, 1], benchh: [3, 1], barrier: [1, 1], pipes: [2, 1], barrel: [1, 1], tree: [1, 1], rock2: [1, 1], log: [2, 1], desk: [1, 1], lockers: [3, 1], pump: [1, 1], planter: [1, 1], rack: [2, 1], kiosk: [2, 2], gondola: [3, 1], freezer: [3, 1], cart: [1, 1], pillar: [1, 1], seats: [3, 1], ac: [2, 2], vent: [1, 1], xtree: [2, 2], gifts: [1, 1], pallet: [2, 1], snowpile: [1, 1], boxcar: [7, 2], container: [4, 2], tent: [3, 2] };
const TALL = new Set(['boxcar', 'container', 'truck', 'pillar', 'xtree']); // these stop bullets too

class Maker {
  constructor(def, w, h) { this.def = def; this.R = rng(def.seed); const m = this.m = new GameMap(w, h); m.g.fill(WALL); m.hid = new Uint8Array(w * h).fill(1); m.theme = def.theme; m.route = def.square ? 0 : 1; m.marksOnGround = []; m.extras = []; m.weather = def.weather; m.floor.fill(F.grass); m.fronts = []; }
  carve(x, y, w, h, fl) { const m = this.m; for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) if (a > 0 && b > 0 && a < m.w - 1 && b < m.h - 1) { const i = m.i(a, b); m.g[i] = OPEN; m.hid[i] = 0; if (fl !== undefined) m.floor[i] = typeof fl === 'function' ? fl(b) : fl; } }
  wall(x, y, w, h) { const m = this.m; for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) if (m.in(a, b)) { const i = m.i(a, b); m.g[i] = WALL; m.hid[i] = 0; } }
  room(x, y, w, h, fl) { this.wall(x, y, w, h); this.carve(x + 1, y + 1, w - 2, h - 2, fl); }
  block(x, y, w, h, style = 0) { const m = this.m; m.roofs ||= new Uint8Array(m.w * m.h); this.wall(x, y, w, h); for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) if (m.in(a, b)) m.roofs[m.i(a, b)] = 1 + style % 4; }
  put(k, x, y, o = {}) { const m = this.m, [w, h] = SIZE[k]; for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) if (!m.free(x + a, y + b) || this.keep?.has(m.i(x + a, y + b))) return false; for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) { const i = m.i(x + a, y + b); m.g[i] = TALL.has(k) ? WALL : LOW; if (TALL.has(k)) m.hid[i] = 1; } const alias = { fenceh: 'fence', counterh: 'counter3', benchh: 'bench' }[k] || k; m.props.push({ k: alias, x: (x + w / 2) * CELL, y: (y + h / 2) * CELL, r: this.R(), a: 0, ...o }); return [x, y, w, h]; }
  unput(p) { const m = this.m; m.props.pop(); for (let a = 0; a < p[2]; a++) for (let b = 0; b < p[3]; b++) { const i = m.i(p[0] + a, p[1] + b); m.g[i] = OPEN; m.hid[i] = 0; } }
  mark(id, x, y) { this.m.anchors[id] = { x: mid(x), y: mid(y) }; this.guard(x, y, 1); }
  loot(x, y) { this.m.loot.push({ x: mid(x), y: mid(y) }); this.guard(x, y, 1); }
  guard(x, y, r) { this.keep ||= new Set(); for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (this.m.in(x + a, y + b)) this.keep.add(this.m.i(x + a, y + b)); }
  spots() { const m = this.m; return [...Object.values(m.anchors), ...m.loot]; }
  joined(from) { const m = this.m, D = m.flood([from], false, this._d ||= new Uint16Array(m.w * m.h)); return this.spots().every((a) => D[m.i(Math.floor(a.x / CELL), Math.floor(a.y / CELL))] < 65535); }
  scatter(kinds, x, y, w, h, n) { for (let k = 0, t = 0; k < n && t < n * 8; t++) { const kind = kinds[Math.floor(this.R() * kinds.length)], p = this.put(kind, x + Math.floor(this.R() * w), y + Math.floor(this.R() * h), kind === 'car' ? { burn: this.R() < .2, a: (this.R() - .5) * .25 } : {}); if (!p) continue; if (this.joined(this.m.anchors.start)) k++; else this.unput(p); } }
  lamp(x, y, o) { this.m.lamps.push({ x: mid(x), y: mid(y), ...o }); }
  door(cells, o) { const m = this.m, c = cells.map(([x, y]) => m.i(x, y)); for (const i of c) { m.g[i] = OPEN; m.hid[i] = 0; } m.doors.push({ cells: c, x: cells.reduce((s, q) => s + mid(q[0]), 0) / cells.length, y: cells.reduce((s, q) => s + mid(q[1]), 0) / cells.length, v: cells[0][0] === cells[cells.length - 1][0], n: cells.length, open: true, ...o }); return m.doors.length - 1; }
  finish() { const m = this.m; if (!this.joined(m.anchors.start)) { const D = m.flood([m.anchors.start]); throw new Error('cut off in ' + this.def.name + ': ' + Object.entries(m.anchors).filter(([, a]) => D[m.i(Math.floor(a.x / CELL), Math.floor(a.y / CELL))] === 65535).map((e) => e[0])); } for (const d of m.doors) { d.open = false; for (const i of d.cells) m.g[i] = DOOR; } m.edge = new Uint8Array(m.w * m.h); return m; }
}

// Gun boards, a mystery box and an ammo locker, spread along the way with their backs to something solid.
export function stock(m, def, guns) {
  const from = m.anchors[def.start || 'start']; for (const k of m.doors.keys()) m.setDoor(k, true); const D = m.flood([from]).slice(), at = (x, y) => D[m.i(x, y)], far = (list, x, y, r) => list.every((q) => Math.hypot(q.x - mid(x), q.y - mid(y)) > r), all = [];
  const spots = [...Object.values(m.anchors), ...m.loot], fits = (x, y, strict) => m.free(x, y) && m.at(x, y - 1) === WALL && !m.edge?.[m.i(x, y - 1)] && m.free(x, y + 1) && m.free(x - 1, y) && m.free(x + 1, y) && at(x, y) < 65535 && far(spots, x, y, strict ? 3.4 : 2.4) && far(m.doors, x, y, 4.5) && (m.fronts || []).every((f) => Math.abs(f.x - mid(x)) > (strict ? 3.4 : 2.2) || Math.abs(f.y - mid(y)) > 3) && far(m.props, x, y, 1.7) && (!(m.bus || m.exitAt) || Math.hypot((m.bus || m.exitAt).x - mid(x), (m.bus || m.exitAt).y - mid(y)) > 7);
  for (const strict of [1, 0]) { if (all.length > 40) break; all.length = 0; for (let y = 2; y < m.h - 2; y++) for (let x = 2; x < m.w - 3; x++) if (fits(x, y, strict)) all.push([at(x, y), x, y]); } all.sort((a, b) => a[0] - b[0]); const end = Math.min(all[all.length - 1][0], def.bus ? Math.max(40, D[m.i(Math.floor(m.anchors[def.bus].x / CELL), Math.floor(m.anchors[def.bus].y / CELL))]) : 1e9), used = [];
  const reach = () => { const E = m.flood([from]); return spots.every((a) => E[m.i(Math.floor(a.x / CELL), Math.floor(a.y / CELL))] < 65535); };
  const clear = (x, y) => m.props.every((p) => !['tree', 'car', 'truck', 'boxcar', 'container', 'pipes', 'log', 'xtree', 'pillar', 'kiosk', 'ac', 'gondola', 'freezer'].includes(p.k) || Math.abs(p.x - mid(x)) > 3 || p.y < mid(y) - 1 || p.y > mid(y) + 6); // nothing tall between it and the camera
  const place = (f, wide, make) => { const want = f * (def.square || def.layout ? all[all.length - 1][0] : Math.max(end, all[all.length - 1][0])); for (const [, x, y] of [...all].sort((a, b) => Math.abs(a[0] - want) - Math.abs(b[0] - want))) { if (!clear(x, y) || used.some(([u, v]) => Math.hypot(u - x, v - y) < 5)) continue; if (wide === 2 && !(all.some(([, u, v]) => u === x + 1 && v === y))) continue; const cells = wide ? Array.from({ length: wide }, (_, k) => m.i(x + k, y)) : []; for (const i of cells) m.g[i] = LOW; if (!reach()) { for (const i of cells) m.g[i] = OPEN; continue; } used.push([x, y]); m.things.push(make(x, y)); return; } throw new Error('no room for a shop in ' + def.name); };
  const wall = (gun) => (x, y) => ({ k: 'wall', gun, side: 't', x: mid(x), y: mid(y), board: 1 }), F = [.07, .42, .72]; guns.forEach((g, k) => place(F[k], 0, wall(g))); place(.5, 2, (x, y) => ({ k: 'crate', x: (x + 1) * CELL, y: mid(y) })); place(.3, 1, (x, y) => ({ k: 'ammo', x: mid(x), y: mid(y) })); if (def.n > 10) place(.6, 1, (x, y) => ({ k: 'upgrade', free: 1, x: mid(x), y: mid(y) }));
  for (const k of m.doors.keys()) m.setDoor(k, false); return m;
}

export function buildRoute(def) {
  const T = THEMES[def.theme], H = 21, W = 3 + def.pieces.reduce((s, p) => s + p[1], 0) + 2, k = new Maker(def, W, H), m = k.m, { a, b } = T, h = b - a + 1; m.wall = T.wall; m.cut = 1; m.waterEdge = T.water; m.void = T.dark; if (def.theme === 'lot') for (let i = 0; i < m.floor.length; i++) if (m.floor[i] === F.grass) m.floor[i] = F.snow; m.rail = T.rail; if (T.bays) for (let u = 4; u < W - 4; u += 2) m.marksOnGround.push({ k: 'bay', x: u, y0: 6, y1: 8.2 }, { k: 'bay', x: u, y0: 12, y1: 14.6 });
  k.carve(2, a, W - 4, h, T.row); if (T.dash) m.marksOnGround.push({ k: 'dash', y: T.dash, x0: 2, x1: W - 2 }); if (def.theme === 'highway') m.marksOnGround.push({ k: 'line', y: 6.05, x0: 2, x1: W - 2 }, { k: 'line', y: 13.95, x0: 2, x1: W - 2 }, { k: 'dash', y: 7.8, x0: 2, x1: W - 2, c: 1 }, { k: 'dash', y: 11.6, x0: 2, x1: W - 2, c: 1 });
  let x = 2; const later = [], R = k.R, gates = []; m.anchors.start = { x: mid(5), y: mid(a + (h >> 1)) }; k.guard(5, a + (h >> 1), 2);
  const backdrop = (x0, w) => { if (T.north === 'shops') { for (let u = 0; u < w;) { const n = Math.min(w - u, 5 + Math.floor(R() * 4)); k.block(x0 + u, 1, n, a - 1, Math.floor(R() * 4)); if (n > 4) m.fronts.push({ k: T.front, x: (x0 + u + n / 2) * CELL, y: a * CELL, r: R(), w: n * CELL }); u += n; } } else if (T.north === 'houses') { for (let u = 1; u + 7 <= w; u += 9) { k.block(x0 + u, 2, 7, a - 3, Math.floor(R() * 4)); m.fronts.push({ x: (x0 + u + 3.5) * CELL, y: (a - 1) * CELL, r: R(), w: 7 * CELL, house: 1 }); } } else if (T.north === 'solid') { k.wall(x0, a - 1, w, 1); k.wall(x0, b + 1, w, 1); } };
  const furnish = (x0, y0, w, hh, n) => later.push(() => k.scatter(T.inside, x0, y0, w, hh, n));
  for (const [type, w, o = {}] of def.pieces) {
    const cx = x + (w >> 1), y = a + (h >> 1); if (o.id && ['run', 'square', 'end'].includes(type)) k.mark(o.id, cx, y);
    if (type === 'run') { backdrop(x, w); const X = x; later.push(() => k.scatter(T.out, X + 1, a, w - 2, h, Math.round(w * .3 * (T.density || 1) * (o.dense || 1)))); if (o.loot) k.loot(cx, R() < .5 ? a : b); }
    if (type === 'room' || type === 'locked') { // a building on the far side that you can walk into
      const top = Math.max(1, a - 7), rh = a - top + (T.north === 'solid' ? 0 : 0); backdrop(x, 0); k.room(x, top, w, rh, T.room); const dx = x + (w >> 1) - 1, cells = [[dx, a - 1], [dx + 1, a - 1]]; if (T.north === 'solid') { k.wall(x, b + 1, w, 1); }
      if (type === 'locked') { const d = k.door(cells, { lock: o.id, name: o.name }); m.extras.push({ id: o.id, door: d }); } else for (const [u, v] of cells) { m.g[m.i(u, v)] = OPEN; m.hid[m.i(u, v)] = 0; m.floor[m.i(u, v)] = T.room; } k.guard(dx, a - 2, 1); k.guard(dx + 1, a - 2, 1); k.guard(dx, a, 1); k.guard(dx + 1, a, 1);
      k.mark(o.id, dx, top + 2); if (o.loot !== 0) k.loot(x + w - 3, top + 2); if (type === 'room') furnish(x + 1, top + 1, w - 2, rh - 2, Math.round(w * .55)); k.lamp(x + (w >> 1), top + 2, { in: 1 }); const X = x; later.push(() => k.scatter(T.out, X + 1, a + 2, w - 2, h - 2, Math.round(w * .16 * (T.density || 1)))); }
    if (type === 'south') { // a yard or room on the near side
      backdrop(x, w); const y1 = b + 1, y2 = Math.min(H - 2, b + 6); if (T.north === 'solid') { k.room(x, b + 1, w, y2 - b, T.south); const dx = x + (w >> 1) - 1; k.carve(dx, b + 1, 2, 1, T.south); k.guard(dx, b + 2, 1); k.guard(dx + 1, b, 1); k.mark(o.id, dx, b + 3); k.loot(x + w - 3, y2 - 2); furnish(x + 1, b + 2, w - 2, y2 - b - 2, Math.round(w * .5)); } else { k.carve(x, y1, w, y2 - y1 + 1, T.south); k.mark(o.id, x + (w >> 1), b + 3); k.loot(x + w - 3, y2 - 1); const X = x; later.push(() => k.scatter([...T.out, 'crate', 'crate'], X + 1, y1, w - 2, y2 - y1, Math.round(w * .35))); } }
    if (type === 'square') { // room to fight
      const y1 = Math.max(1, a - 5), y2 = Math.min(H - 2, b + 5); if (T.north === 'solid') { k.wall(x, y1 - 1, w, y2 - y1 + 3); } k.carve(x + (T.north === 'solid' ? 1 : 0), y1, w - (T.north === 'solid' ? 2 : 0), y2 - y1 + 1, T.south); k.carve(x, a, w, h, T.row); k.loot(x + 3, y1 + 1); if (w > 14) k.loot(x + w - 4, y2 - 1); if (o.pumps) for (const [u, v] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) { k.put('pump', cx + u, y + v); } const X = x; later.push(() => k.scatter(o.kinds || [...T.out, 'crate'], X + 1, y1, w - 2, y2 - y1, Math.round(w * .5 * (o.dense ?? 1)))); for (const q of [3, w - 4]) k.lamp(x + q, y1 + 1, T.north === 'solid' || T.inside2 ? { in: 1 } : {}); }
    if (type === 'field') { const y1 = 1, y2 = H - 2; k.carve(x, y1, w, y2, T.field ?? F.grass); k.mark(o.id, cx, y); if (T.field === undefined) m.pitch = { x: cx, y, w: w - 4, h: 15 }; if (o.tree) { k.put('xtree', cx - 1, 3); for (const [u, v] of [[-8, 5], [7, 5], [-8, 15], [7, 15], [-13, 10], [12, 10]]) k.put(u % 2 ? 'gifts' : 'planter', cx + u, v); for (const [u, v] of [[-3, 3], [2, 3], [-2, 5], [1, 5]]) k.put('gifts', cx + u, v); } for (const [u, v] of [[2, 1], [w - 3, 1], [2, H - 3], [w - 3, H - 3], [w >> 1, 1], [w >> 1, H - 3]]) { k.loot(x + u, v + 1); k.lamp(x + u, v + 1); } }
    if (type === 'end') { backdrop(x, w); const by = T.north === 'solid' ? a : a + 1; for (let u = 0; u < 6; u++) for (let v = 0; v < 2; v++) { const i = m.i(x + w - 8 + u, by + v); m.g[i] = LOW; m.hid[i] = 0; } const spot = { x: (x + w - 5) * CELL, y: (by + 1) * CELL }; if (o.exit) { m.exitAt = spot; m.props.push({ k: o.exit, ...spot, r: 0, a: 0 }); } else m.bus = spot; k.mark(o.id || 'bus', x + w - 5, by + 4 > b ? b : by + 4); }
    if (o.gate) gates.push([x + w, o.gate]); for (let u = x + 4; u < x + w; u += 10) if (!['room', 'locked', 'square', 'field'].includes(type)) k.lamp(u, T.north === 'solid' ? a : a, T.north === 'solid' || T.inside2 ? { in: 1 } : {}); x += w;
  }
  // gates: a fence across everything, with a way through on the strip
  for (const [gx, name] of gates) { for (let y = 1; y < H - 1; y++) if (m.free(gx, y) && (y < a || y > b)) k.wall(gx, y, 1, 1); const cells = []; for (let y = a; y <= b; y++) cells.push([gx, y]); for (const [u, v] of cells) { k.guard(u, v, 0); k.guard(u - 1, v, 0); k.guard(u + 1, v, 0); } k.door(cells, { gate: name }); }
  if (def.lane) { for (let u = 2; u < W - 2; u++) for (let v = 9; v <= 11; v++) k.guard(u, v, 0); }
  for (const f of later) f(); return k.finish();
}
// a freight yard: rows of box cars with gaps, nothing like a street
export function buildYard(def) {
  const W = 66, H = 46, k = new Maker(def, W, H), m = k.m; m.wall = '#6f665c'; k.carve(1, 1, W - 2, H - 2, F.gravel); k.mark('start', 33, 23); k.mark('mid', 33, 23); k.guard(33, 23, 4); k.mark('nw', 7, 6); k.mark('ne', 58, 7); k.mark('sw', 8, 39); k.mark('se', 58, 39); k.mark('shed', 33, 5); for (const [x, y] of [[12, 22], [52, 24], [24, 41], [44, 4], [4, 30], [62, 16]]) k.loot(x, y);
  for (const y of [11, 17, 28, 34]) { m.marksOnGround.push({ k: 'rail', y: y + 1, x0: 1, x1: W - 1 }); for (let x = 3 + Math.floor(k.R() * 3); x < W - 9;) { if (k.R() < .74) k.put('boxcar', x, y); x += 7 + (k.R() < .55 ? 3 : 1) + Math.floor(k.R() * 2); } }
  k.room(27, 2, 13, 7, F.concrete); const d = k.door([[32, 8], [33, 8]], { lock: 'shed', name: 'signal shed' }); m.extras.push({ id: 'shed', door: d }); k.guard(32, 9, 1); k.guard(33, 9, 1);
  for (let u = 0; u < 6; u++) for (let v = 0; v < 2; v++) m.g[m.i(30 + u, 19 + v)] = LOW; m.bus = { x: 33 * CELL, y: 20 * CELL }; m.anchors.bus = { x: mid(33), y: mid(23) };
  k.scatter(['container', 'container', 'crate', 'crate', 'barrel', 'car'], 2, 2, W - 5, H - 5, 34); for (const [x, y] of [[6, 14], [22, 15], [44, 15], [60, 14], [6, 32], [22, 31], [44, 31], [60, 32], [33, 25], [33, 11], [16, 43], [50, 43]]) k.lamp(x, y); return k.finish();
}

// A map is a grid. Towns are put together from hand-drawn blocks; the seed only decides the dressing,
// so a level is the same for everybody, every time.
import { CELL } from './data.js';

export const OPEN = 0, WALL = 1, LOW = 2, WINDOW = 3, DOOR = 4; // LOW stops feet but not bullets
export const FLOOR = { grass: 0, road: 1, pave: 2, wood: 3, tile: 4, dirt: 5, concrete: 6, water: 7, gravel: 8, carpet: 9, snow: 10, ice: 11, metal: 12, sand: 13, midway: 14 };

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class GameMap {
  constructor(w, h) {
    this.w = w; this.h = h; this.g = new Uint8Array(w * h); this.floor = new Uint8Array(w * h);
    this.props = []; this.lamps = []; this.doors = []; this.windows = []; this.anchors = {}; this.loot = []; this.things = []; this.out = new Uint8Array(w * h); this.version = 0;
  }
  i(cx, cy) { return cy * this.w + cx; }
  in(cx, cy) { return cx >= 0 && cy >= 0 && cx < this.w && cy < this.h; }
  at(cx, cy) { return this.in(cx, cy) ? this.g[cy * this.w + cx] : WALL; }
  cell(x, y) { return this.at(Math.floor(x / CELL), Math.floor(y / CELL)); }
  static mid(c) { return (c + .5) * CELL; }
  // what stops whom
  blocks(code, zombie) { return code !== OPEN && !(zombie && code === WINDOW); }
  // pushes a circle out of the walls
  slide(p, r, zombie) {
    if (this.chasm && (p.on || this.chasm[this.i(Math.floor(p.x / CELL), Math.floor(p.y / CELL))])) return; // on something that hangs over the drop
    const x0 = Math.floor((p.x - r) / CELL), x1 = Math.floor((p.x + r) / CELL), y0 = Math.floor((p.y - r) / CELL), y1 = Math.floor((p.y + r) / CELL);
    for (let k = 0; k < 2; k++) for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      if (!this.blocks(this.at(cx, cy), zombie)) continue;
      const nx = Math.max(cx * CELL, Math.min(p.x, (cx + 1) * CELL)), ny = Math.max(cy * CELL, Math.min(p.y, (cy + 1) * CELL));
      let dx = p.x - nx, dy = p.y - ny; const d = Math.hypot(dx, dy);
      if (d >= r) continue;
      if (d > 1e-5) { p.x = nx + dx / d * r; p.y = ny + dy / d * r; } else { // centre is inside: leave by the nearest open side
        const mx = (cx + .5) * CELL, my = (cy + .5) * CELL, sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => !this.blocks(this.at(cx + a, cy + b), zombie)).sort((a, b) => (b[0] * (p.x - mx) + b[1] * (p.y - my)) - (a[0] * (p.x - mx) + a[1] * (p.y - my)));
        if (sides[0]) { const [a, b] = sides[0]; if (a) p.x = mx + a * (CELL / 2 + r); else p.y = my + b * (CELL / 2 + r); }
      }
    }
  }
  move(p, dx, dy, r, zombie) { const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (r * .8))); for (let k = 0; k < n; k++) { p.x += dx / n; p.y += dy / n; this.slide(p, r, zombie); } }
  // how far a bullet gets
  ray(x, y, a, max) {
    const dx = Math.cos(a), dy = Math.sin(a); let cx = Math.floor(x / CELL), cy = Math.floor(y / CELL); const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
    const tx = Math.abs(CELL / dx), ty = Math.abs(CELL / dy); let mx = ((dx > 0 ? (cx + 1) * CELL - x : x - cx * CELL) / Math.abs(dx)) || 0, my = ((dy > 0 ? (cy + 1) * CELL - y : y - cy * CELL) / Math.abs(dy)) || 0, t = 0;
    if (!isFinite(mx) || dx === 0) mx = Infinity; if (!isFinite(my) || dy === 0) my = Infinity;
    while (t < max) { if (mx < my) { t = mx; mx += tx; cx += sx; } else { t = my; my += ty; cy += sy; } if (t >= max) break; const c = this.at(cx, cy); if (c === WALL || c === DOOR) return t; }
    return max;
  }
  sees(x, y, x2, y2) { const d = Math.hypot(x2 - x, y2 - y); return d < .01 || this.ray(x, y, Math.atan2(y2 - y, x2 - x), d) >= d - .01; }
  walkable(x, y, x2, y2, r) { const d = Math.hypot(x2 - x, y2 - y), n = Math.ceil(d / .5); for (let k = 1; k <= n; k++) { const px = x + (x2 - x) * k / n, py = y + (y2 - y) * k / n; if (this.cell(px - r, py - r) || this.cell(px + r, py - r) || this.cell(px - r, py + r) || this.cell(px + r, py + r)) return false; } return true; }
  setDoor(k, open) { const d = this.doors[k]; if (!d || d.open === open) return; d.open = open; for (const c of d.cells) this.g[c] = open ? OPEN : DOOR; this.version++; }
  // distance in steps from a set of places to everywhere; zombies may also use windows
  flood(sources, zombie, out) {
    const { w, h, g } = this, D = out || new Uint16Array(w * h); D.fill(65535); let q = this._q || (this._q = new Int32Array(w * h * 6)), a = 0, b = 0; const cap = q.length;
    for (const s of sources) { const cx = Math.floor(s.x / CELL), cy = Math.floor(s.y / CELL); if (this.in(cx, cy)) { const i = cy * w + cx; D[i] = 0; q[b++] = i; } }
    while (a < b) { const i = q[a++], cx = i % w, cy = (i / w) | 0, d = D[i]; for (let k = 0; k < 4; k++) { const nx = cx + (k === 0) - (k === 1), ny = cy + (k === 2) - (k === 3); if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const j = ny * w + nx, c = g[j]; if (c !== OPEN && !(zombie && c === WINDOW)) continue; const e = d + (c === WINDOW ? 5 : 1); if (e < D[j]) { D[j] = e; if (b < cap) q[b++] = j; } } }
    return D;
  }
  // which way is downhill from here
  flow(D, x, y, zombie) {
    const { w, h } = this, cx = Math.max(0, Math.min(w - 1, Math.floor(x / CELL))), cy = Math.max(0, Math.min(h - 1, Math.floor(y / CELL))); let best = D[cy * w + cx], bx = 0, by = 0;
    const ok = (a, b) => this.in(a, b) && !this.blocks(this.g[b * w + a], zombie);
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { if (!ox && !oy) continue; const nx = cx + ox, ny = cy + oy; if (!ok(nx, ny)) continue; if (ox && oy && (!ok(cx + ox, cy) || !ok(cx, cy + oy) || this.g[cy * w + nx] || this.g[ny * w + cx])) continue; const d = D[ny * w + nx] + (ox && oy ? .4 : 0); if (d < best) { best = d; bx = ox; by = oy; } }
    if (!bx && !by) return null; const tx = GameMap.mid(cx + bx) - x, ty = GameMap.mid(cy + by) - y, l = Math.hypot(tx, ty) || 1; return [tx / l, ty / l];
  }
  // the train map: which station is standing next to it, or none
  dock(k) { if (!this.plat || this.docked === k) return; this.docked = k; const g = this.stations[k]?.g; this.plat.all.forEach((i, n) => { this.g[i] = g ? g[n] : WALL; }); this.version++; }
  live(t) { return t.sta === undefined || t.sta === this.docked; }
  free(cx, cy) { return this.in(cx, cy) && this.g[cy * this.w + cx] === OPEN; }
}

/* ---------- town blocks: 14 x 12 squares ----------
   . yard   p paving   , wood floor   ; tile floor   # wall   w low wall (see through)
   x crate  c shelf or counter  f fence  T tree  C car (lies left to right)  G pump  L lamp
   * loot   o the spot missions point at   R solid roof (a building you can't enter)              */
export const PIECES = {
  house: `
..............
.##w####w###..
.#,,,#,,,,,#..
.#,*,,,,c,,#..
.#,,,#,,c,,,..
.####,,,,,,,..
.#,,,,,o,,,#..
.w,,c,,,,,*w..
.#,,c,,,,,,#..
.####,,#####..
..T.......T...
..............`,
  house2: `
...T..........
.fffff..ffff..
.f........f...
.f..#w##w##...
....#,,,,,#...
.T..#,c,o,,...
....#,c,,,,...
....#,,,,,#.T.
....##,,#w#...
.f....*...f...
.fffff..ffff..
..............`,
  store: `
pppppppppppppp
p############p
p#;;;;;;;;;*#p
p#;ccc;ccc;;#p
p#;;;;;;;;;;#p
p#;ccc;ccc;;;p
p#;;;;;;;;;;;p
p#;;c;;;o;;;#p
p#*;c;;;;;;;#p
p##ww;;;ww###p
ppppppppppCCpp
ppLppppppppppp`,
  gas: `
pppppppppppppp
p######ppppppp
p#;c;;;ppLpppp
p#;c;*;ppppppp
p#;;;;#ppGpppp
p###;##ppppppp
pppppppopGpppp
pppppppppppppp
ppCCpppppGpppp
pppppppppppppp
pLpppppppppCCp
pppppppppppppp`,
  parking: `
pppppppppppppp
ppCCpppppCCppp
pppppppppppppp
ppCCppppppppLp
ppppppppCCpppp
ppppppoppppppp
pppppppppppppp
pCCppppppCCppp
pppppppppppppp
pLppCCppppCCpp
ppppppppppp*pp
pppppppppppppp`,
  park: `
..T......T....
......T.......
.T..........T.
....pppppp....
...pp....pp...
...p..o...p.L.
...pp....pp...
.T..pppppp....
...........*..
..xx......T...
.T......T.....
.....T........`,
  church: `
..............
...########...
...#,,,,,,#...
...#,c,,c,#...
.T.#,c,,c,#.T.
...w,,,,,,w...
...#,c,,c,#...
...w,c,,c,w...
...#,,o,,,#...
...#*,,,,,#...
...###,,###...
...L.pppp.....`,
  school: `
pppppppppppppp
#######w######
#;;c;#;;;#;c;#
#;;c;#;;;#;;;#
#;*;;;;;;;;;;#
##;###;;;###;#
p;;;;;;o;;;;;p
p;;;;;;;;;;;;p
##;###;;;###;#
#;c;;#;;;#;c;#
#;;;;w;;;#;*;#
#######;;#####`,
  garage: `
pppppppppppppp
p###########pp
p#;;;;;;;;;#pp
p#;CC;;;x;;;pp
p#;;;;;;;;;;pp
p#;;;;o;;;;#pp
p#*;;;;;;c;#pp
p#;;;;;;;c;#pp
p####;;;####pp
pppppppppppppp
ppxpppppppCCpp
pppLpppppppppp`,
  offices: `
pppppppppppppp
pRRRRRppRRRRRp
pRRRRRppRRRRRp
pRRRRRppRRRRRp
pRRRRRppRRRRRp
ppppppoppppppp
pppppppppppLpp
pRRRRpppRRRRRp
pRRRRpppRRRRRp
pRRRRp*pRRRRRp
pRRRRpppRRRRRp
pppppppppppppp`,
  depot: `
pppppppppppppp
p#####w######p
p#;;;;;;;;;;#p
p#;;cc;;;;;;pp
p#;;;;;o;;;;pp
p####;;;#####p
pppppppppppppp
pppppppppppppp
pppppppppppLpp
pxxppppppppppp
ppppppppppp*pp
pppppppppppppp`,
  field: `
....L....L....
.gggggggggggg.
.gggggggggggg.
.gggggggggggg.
.gggggggggggg.
.ggggggoggggg.
.gggggggggggg.
.gggggggggggg.
.gggggggggggg.
.gggggggggggg.
.gggggggggggg.
....L....L....`,
  lot: `
..............
.xx....T......
.x............
......xx...x..
..T.......xx..
......o.......
..x...........
..xx.....T....
..........*...
.T....x.......
...........T..
..............`,
};
export const PW = 14, PH = 12, ST = 4; // block size and street width, in squares

const code = { '#': WALL, R: WALL, w: LOW, x: LOW, c: LOW, f: LOW, T: LOW, C: LOW, G: LOW };
const prop = { x: 'crate', c: 'shelf', f: 'fence', T: 'tree', G: 'pump' };
const floorOf = { g: FLOOR.grass, '.': FLOOR.grass, p: FLOOR.pave, ',': FLOOR.wood, ';': FLOOR.tile };

export function buildTown(def) {
  const R = rng(def.seed || 1), rows = def.layout, bw = rows[0].length, bh = rows.length, W = ST + bw * (PW + ST), H = ST + bh * (PH + ST), m = new GameMap(W, H); m.theme = def.theme || 'town';
  m.floor.fill(FLOOR.road);
  const ox = (b) => ST + b * (PW + ST), oy = (b) => ST + b * (PH + ST);
  rows.forEach((row, by) => row.forEach((name, bx) => {
    const lines = PIECES[name].trim().split('\n'); if (lines.length !== PH || lines.some((l) => l.length !== PW)) throw new Error('bad piece ' + name + ' ' + lines.map((l) => l.length));
    const base = lines[0].includes('p') || lines[11].includes('p') ? FLOOR.pave : FLOOR.grass;
    lines.forEach((line, y) => [...line].forEach((ch, x) => {
      const cx = ox(bx) + x, cy = oy(by) + y, i = m.i(cx, cy); m.g[i] = code[ch] || OPEN; let fl = floorOf[ch];
      if (fl === undefined) { fl = base; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = floorOf[lines[y + b]?.[x + a]]; if (q === FLOOR.wood || q === FLOOR.tile) fl = q; } }
      m.floor[i] = fl; const X = GameMap.mid(cx), Y = GameMap.mid(cy);
      if (prop[ch]) m.props.push({ k: prop[ch], x: X, y: Y, r: R() }); if (ch === 'w') m.props.push({ k: 'sill', x: X, y: Y });
      if (ch === 'C' && line[x - 1] !== 'C') m.props.push({ k: 'car', x: X + CELL / 2, y: Y, r: R(), a: 0 }); if (ch === 'L') { m.lamps.push({ x: X, y: Y }); }
      if (ch === '*') m.loot.push({ x: X, y: Y }); if (ch === 'o') m.anchors[bx + ',' + by] = { x: X, y: Y }; if (ch === 'R') m.g[i] = WALL, (m.roofs ||= new Uint8Array(W * H))[i] = 1 + ((bx * 3 + by * 5 + (x > 6) + (y > 6) * 2) % 4);
    }));
  }));
  // crossroads are places too: "x2,1" is the corner above and left of block 2,1
  for (let by = 0; by <= bh; by++) for (let bx = 0; bx <= bw; bx++) m.anchors['x' + bx + ',' + by] = { x: (bx * (PW + ST) + ST / 2) * CELL, y: (by * (PH + ST) + ST / 2) * CELL };
  // roadblocks: "v1,0" closes the street left of block 1 in row 0, "h1,0" the one above it
  for (const s of def.closed || []) { const v = s[0] === 'v', [bx, by] = s.slice(1).split(',').map(Number); for (let k = 0; k < ST; k++) { const cx = v ? bx * (PW + ST) + k : ox(bx) + (PW >> 1), cy = v ? oy(by) + (PH >> 1) : by * (PH + ST) + k; if (m.in(cx, cy)) { m.g[m.i(cx, cy)] = LOW; m.props.push({ k: 'barrier', x: GameMap.mid(cx), y: GameMap.mid(cy), v }); } } }
  // the edge of the map
  for (let cx = 0; cx < W; cx++) for (const cy of [0, H - 1]) edge(m, cx, cy); for (let cy = 1; cy < H - 1; cy++) for (const cx of [0, W - 1]) edge(m, cx, cy);
  // wrecks in the streets, but never so that a place gets cut off
  const from = m.anchors[def.start] || Object.values(m.anchors)[0]; const need = () => { const D = m.flood([from]); return Object.values(m.anchors).every((a) => D[m.i(Math.floor(a.x / CELL), Math.floor(a.y / CELL))] < 65535); };
  if (!need()) { const D = m.flood([from]); throw new Error('cut off: ' + Object.entries(m.anchors).filter(([, a]) => D[m.i(Math.floor(a.x / CELL), Math.floor(a.y / CELL))] === 65535).map((e) => e[0]) + ' in ' + def.name); }
  const lane = new Set(); for (const p of def.path || []) lane.add(p);
  for (let n = 0, tries = 0; n < (def.wrecks ?? bw * bh) && tries < 200; tries++) {
    const cx = 2 + Math.floor(R() * (W - 5)), cy = 2 + Math.floor(R() * (H - 4)), up = R() < .5, c2x = cx + (up ? 0 : 1), c2y = cy + (up ? 1 : 0), cs = [m.i(cx, cy), m.i(c2x, c2y)];
    if (cs.some((i) => m.floor[i] !== FLOOR.road || m.g[i]) || (def.clearRoads || []).some((r) => cy >= r * (PH + ST) && cy < r * (PH + ST) + ST) || Math.hypot(GameMap.mid(cx) - from.x, GameMap.mid(cy) - from.y) < 6) continue;
    for (const i of cs) m.g[i] = LOW; if (!need()) { for (const i of cs) m.g[i] = OPEN; continue; } m.props.push({ k: 'car', x: (GameMap.mid(cx) + GameMap.mid(c2x)) / 2, y: (GameMap.mid(cy) + GameMap.mid(c2y)) / 2, a: up ? Math.PI / 2 : 0, r: R(), burn: R() < .25 }); n++;
  }
  // the bus waits where the level ends
  if (def.bus && !def.steps?.some((s) => s.type === 'payload')) { const a = m.anchors[def.bus], ax = Math.floor(a.x / CELL), ay = Math.floor(a.y / CELL), spots = []; for (let y = ay - 5; y <= ay + 4; y++) for (let x = ax - 8; x <= ax + 3; x++) { const cs = []; for (let u = 0; u < 6; u++) for (let v = 0; v < 2; v++) cs.push([x + u, y + v]); if (cs.some(([u, v]) => !m.free(u, v) || (Math.abs(u - ax) < 2 && Math.abs(v - ay) < 2) || m.loot.some((l) => Math.hypot(GameMap.mid(u) - l.x, GameMap.mid(v) - l.y) < 2.3))) continue; spots.push([Math.hypot(x + 2.5 - ax, (y + .5 - ay) * 1.3), x, y, cs]); }
    spots.sort((p, q) => p[0] - q[0]); for (const [, x, y, cs] of spots.slice(0, 20)) { for (const [u, v] of cs) m.g[m.i(u, v)] = LOW; if (need()) { m.bus = { x: (x + 3) * CELL, y: (y + 1) * CELL }; break; } for (const [u, v] of cs) m.g[m.i(u, v)] = OPEN; } }
  for (let bx = 0; bx <= bw; bx++) for (let by = 0; by <= bh; by++) if (R() < .8) { const X = (bx * (PW + ST) + .5) * CELL + (bx === 0 ? CELL : 0), Y = (by * (PH + ST) + .5) * CELL + (by === 0 ? CELL : 0), i = m.i(Math.floor(X / CELL), Math.floor(Y / CELL)); if (m.g[i] === OPEN) m.lamps.push({ x: X, y: Y }); }
  return m;
}
function edge(m, cx, cy) { m.g[m.i(cx, cy)] = WALL; (m.edge ||= new Uint8Array(m.w * m.h))[m.i(cx, cy)] = 1; }

/* ---------- survival: the Bus Depot ---------- */
export function buildDepot() {
  const W = 58, H = 42, m = new GameMap(W, H); m.theme = 'depot'; m.floor.fill(FLOOR.grass); m.out.fill(1); const mid = GameMap.mid;
  const room = (x0, y0, x1, y1, fl) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = m.i(x, y), wall = x === x0 || y === y0 || x === x1 || y === y1; if (wall) { if (m.g[i] !== WALL) m.g[i] = WALL; } else m.g[i] = OPEN; m.floor[i] = fl; m.out[i] = 0; } };
  room(6, 7, 19, 22, FLOOR.pave); room(19, 7, 40, 22, FLOOR.concrete); room(40, 7, 51, 22, FLOOR.concrete); room(6, 22, 19, 35, FLOOR.wood); room(19, 22, 37, 35, FLOOR.tile); room(37, 22, 51, 35, FLOOR.tile);
  m.areas = [{ n: 'Bus yard', x: 6, y: 7, X: 19, Y: 22 }, { n: 'Garage', x: 19, y: 7, X: 40, Y: 22 }, { n: 'Boiler room', x: 40, y: 7, X: 51, Y: 22 }, { n: 'Ticket office', x: 6, y: 22, X: 19, Y: 35 }, { n: 'Waiting hall', x: 19, y: 22, X: 37, Y: 35 }, { n: 'Wash bay', x: 37, y: 22, X: 51, Y: 35 }];
  const door = (cells, cost, name) => { const c = cells.map(([x, y]) => m.i(x, y)); for (const i of c) m.g[i] = DOOR; const cx = cells.reduce((s, q) => s + mid(q[0]), 0) / cells.length, cy = cells.reduce((s, q) => s + mid(q[1]), 0) / cells.length; m.doors.push({ cells: c, cost, name, x: cx, y: cy, v: cells[0][0] === cells[1][0], open: false }); };
  door([[27, 22], [28, 22], [29, 22]], 750, 'Garage'); door([[19, 28], [19, 29], [19, 30]], 750, 'Ticket office'); door([[37, 27], [37, 28], [37, 29]], 1000, 'Wash bay'); door([[11, 22], [12, 22], [13, 22]], 1000, 'Bus yard'); door([[19, 13], [19, 14], [19, 15]], 1000, 'Bus yard'); door([[40, 12], [40, 13], [40, 14]], 1250, 'Boiler room'); door([[45, 22], [46, 22], [47, 22]], 1250, 'Boiler room');
  const win = (x, y, v) => { m.g[m.i(x, y)] = WINDOW; m.windows.push({ i: m.i(x, y), x: mid(x), y: mid(y), v, area: null }); };
  [[23, 35], [28, 35], [33, 35], [9, 35], [15, 35], [41, 35], [47, 35], [10, 7], [15, 7], [23, 7], [30, 7], [36, 7], [44, 7]].forEach(([x, y]) => win(x, y, 0)); [[6, 26], [6, 32], [6, 12], [6, 18], [51, 26], [51, 32], [51, 10], [51, 17]].forEach(([x, y]) => win(x, y, 1));
  const put = (k, x, y, w = 1, h = 1, o = {}) => { for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) m.g[m.i(x + a, y + b)] = LOW; m.props.push({ k, x: (x + w / 2) * CELL, y: (y + h / 2) * CELL, r: ((x * 7 + y * 13) % 10) / 10, ...o }); };
  // garage: two buses on the floor, one of them worth fixing
  put('bus', 24, 11, 6, 2, { a: 0 }); put('wreckbus', 32, 16, 6, 2, { a: 0 }); put('crate', 21, 18); put('crate', 22, 18); put('crate', 38, 9); put('shelf', 20, 8); put('shelf', 21, 8); put('crate', 24, 19);
  put('car', 9, 10, 2, 1); put('wreckbus', 10, 15, 6, 2, { a: 0 }); put('crate', 17, 9); put('crate', 8, 20);
  for (const y of [25, 28, 31]) { put('bench', 23, y, 3, 1); put('bench', 30, y, 3, 1); }
  put('shelf', 9, 26, 3, 1, { k: 'counter' }); put('shelf', 9, 29, 3, 1, { k: 'counter' }); put('shelf', 15, 31, 1, 2, { k: 'counter2' });
  put('washer', 41, 26, 1, 3); put('washer', 47, 26, 1, 3); put('crate', 43, 32); put('boiler', 43, 10, 2, 2); put('boiler', 47, 16, 2, 2); put('crate', 50, 20);
  for (const [x, y] of [[21, 24], [35, 33], [21, 20], [39, 20], [8, 8], [17, 20], [8, 34], [17, 24], [39, 24], [49, 33], [42, 20], [49, 8]]) m.lamps.push({ x: mid(x), y: mid(y), in: 1 });
  const T = (k, x, y, o = {}) => { m.things.push({ k, x: mid(x), y: mid(y), ...o }); if (['perk', 'upgrade', 'power', 'crate'].includes(k)) m.g[m.i(Math.round(x), Math.round(y))] = LOW; };
  T('wall', 20.1, 26, { gun: 'compact', side: 'l' }); T('wall', 36, 24, { gun: 'pump', side: 'r' }); T('wall', 7, 24, { gun: 'revolver', side: 'l' }); T('wall', 20, 16.6, { gun: 'carbine', side: 'l' }); T('wall', 50, 29, { gun: 'drum', side: 'r' }); T('wall', 7, 15, { gun: 'hunting', side: 'l' }); T('wall', 41, 18, { gun: 'lmg', side: 'l' }); T('wall', 33, 8, { gun: 'double', side: 't' });
  T('perk', 35, 34, { perk: 'samaritan', free: 1 }); T('perk', 39, 34, { perk: 'gut' }); T('perk', 8, 34, { perk: 'wind' }); T('perk', 18, 8, { perk: 'hands' }); T('perk', 39, 21, { perk: 'tap' }); T('perk', 50, 13, { perk: 'mule' });
  T('power', 42, 21); T('upgrade', 46, 8.2); T('crate', 14, 34); T('crate', 38, 18); T('crate', 48, 34); T('crate', 8, 9);
  m.traps = [{ name: 'electric gate', z: [28.5 * CELL, 22.5 * CELL, 2.4, 1.1], fx: 'zap', dmg: .5 }]; T('trap', 27.98, 20.6, { ...m.traps[0] }); m.secret = { parts: ['spark plugs', 'fuel pump', 'steering wheel'], what: 'the old bus', how: 'Fit the parts', wait: 'The engine needs 75 seconds to warm up', done: 'The old bus runs' };
  T('part', 17, 33, { part: 0 }); T('part', 49, 24, { part: 1 }); T('part', 8, 14, { part: 2 }); T('oldbus', 27, 13.6); m.start = { x: mid(28), y: mid(29.5) };
  for (let x = 0; x < W; x++) { edge(m, x, 0); edge(m, x, H - 1); } for (let y = 0; y < H; y++) { edge(m, 0, y); edge(m, W - 1, y); }
  const R = rng(5); for (let n = 0; n < 40; n++) { const x = 1 + Math.floor(R() * (W - 2)), y = 1 + Math.floor(R() * (H - 2)); if (m.out[m.i(x, y)] && (x < 4 || x > 53 || y < 5 || y > 37)) m.props.push({ k: 'tree', x: mid(x), y: mid(y), r: R(), soft: 1 }); }
  m.anchors.start = m.start; return m;
}

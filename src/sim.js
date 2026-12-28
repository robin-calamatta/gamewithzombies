// The whole game with no graphics: one computer runs this and tells the others what happened.
// Everything that changes lives in this.s, which is plain data, so it can be saved, sent and picked up by somebody else.
import { WALLS, BOX_FROM, BOX_COST, killPay, AMMO_PICKUP, START_MONEY, lateMoney, ammoCost, CELL, levelBonus, sharp, MAX_LEVEL, GUNS, GUN_IDS, PERKS, PERK_IDS, ZOMBIES, Z, DIFFS, DROPS, CHARS, BLEED_OUT, REVIVE_TIME, UPGRADE_COST, tierDamage, tierMag } from './data.js';
import { buildTown, buildDepot } from './map.js';
import { LEVELS } from './levels.js';
import { botThink } from './bots.js';
import { STEPS } from './steps.js';
import { buildRoute, buildYard, stock } from './routes.js';
import { DO, tickMoves } from './moves.js';

const TAU = Math.PI * 2, H = Math.hypot;
export const turn = (a, b, m) => { let d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI; return a + Math.max(-m, Math.min(m, d)); };
export const makeMap = (cfg) => { if (cfg.mode === 'survival') return buildDepot(); const l = LEVELS[cfg.level - 1]; return stock(l.pieces ? buildRoute(l) : l.square ? buildYard(l) : buildTown(l), l, WALLS[l.n]); };

// used by the simulation for bots, and by each player's own device for themselves
export function playerSpeed(p, rally) { if (p.st === 1) return .9; if (p.st) return 0; return 5.1 * (CHARS[p.c]?.sp || 1) * (p.ad > 0 ? 1.35 : 1) * (p.pk.includes('wind') ? 1.2 : 1) * (rally ? 1.25 : 1) * (p.cr != null ? .72 : 1) * (p.wh > 0 ? 1.15 : 1) * (p.slow > 0 ? .6 : 1) * (GUNS[p.g[p.gi]?.[0]]?.slow || 1); }
export const PR = .42; // player radius
export function pushFromBus(p, b) { if (!b) return; const c = Math.cos(b.a), s = Math.sin(b.a), dx = p.x - b.x, dy = p.y - b.y, u = dx * c + dy * s, v = -dx * s + dy * c, L = 4.6 + PR, W = 1.5 + PR; if (Math.abs(u) >= L || Math.abs(v) >= W) return; if (L - Math.abs(u) < W - Math.abs(v)) { const k = Math.sign(u || 1) * L; p.x = b.x + k * c - v * s; p.y = b.y + k * s + v * c; } else { const k = Math.sign(v || 1) * W; p.x = b.x + u * c - k * s; p.y = b.y + u * s + k * c; } }

export class Sim {
  constructor(cfg, state) {
    this.cfg = cfg; this.map = makeMap(cfg); this.lv = cfg.mode === 'survival' ? null : LEVELS[cfg.level - 1]; this.diff = DIFFS[cfg.diff] || DIFFS.normal; this.events = []; this.hist = new Map(); this.floods = new Map(); this.field = null; this.fieldAt = -1; this.tick = 0; this.zById = new Map();
    this.map.windows.forEach((w, k) => { (this.winAt ||= new Map()).set(w.i, k); });
    if (state) { this.s = state; this.syncDoors(); this.zById = new Map(state.z.map((z) => [z.i, z])); } else this.fresh();
  }
  fresh() {
    const s = this.s = { t: 0, next: 1, seed: (this.cfg.seed || 7) >>> 0, players: [], z: [], items: [], shots: [], haz: [], turrets: [], pets: [], side: null, npcs: [], nests: [], bus: null, step: -1, st: {}, doors: this.map.doors.map(() => false), boards: this.map.windows.map(() => 6), power: false, round: 0, left: 0, spawnIn: 6, breather: 6, special: 0, crate: 0, crateUses: 0, trap: 0, buffs: {}, rally: 0, combo: 0, comboT: 0, kills: 0, score: 0, downs: 0, deaths: 0, tapes: 0, wave: 0, quest: { parts: 0, have: [], st: 0 }, over: null, chests: [], dropPts: 0 };
    if (this.lv) this.setupLevel(); else this.setupSurvival();
  }
  R() { const s = this.s; s.seed = (s.seed + 0x6d2b79f5) >>> 0; let t = s.seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  id() { this.s.next = this.s.next >= 32000 ? 1 : this.s.next + 1; return this.s.next; }
  ev(e, o) { this.events.push({ e, ...o }); }
  say(lines) { for (const [who, text] of lines || []) this.ev('say', { who, text }); }
  toast(text, big) { this.ev('toast', { text, big }); }
  syncDoors() { this.s.doors.forEach((o, k) => this.map.setDoor(k, o)); }
  anchor(k) { return this.map.anchors[k]; }

  /* ---------- people ---------- */
  addPlayer(o) {
    let p = this.s.players.find((q) => q.id === o.id); if (p) { p.gone = false; p.bot = !!o.bot; p.dev = o.dev; return p; }
    const at = this.spawnPoint(), n = this.s.players.length, start = 'pistol';
    p = { id: o.id, dev: o.dev, n: String(o.name || 'Player').slice(0, 14), c: CHARS[o.char] ? o.char : 'dutch', bot: !!o.bot, x: at.x + (n % 2 ? 1.1 : -1.1), y: at.y + (n > 1 ? 1.1 : 0), a: 0, hp: 100, mx: 100, st: 0, bl: 0, rv: 0, g: [[start, 0, GUNS[start].mag, -1]], gi: 0, cd: 0, rl: 0, rt: 1, nd: 2, ndc: 0, ab: 0, ab2: 0, lv: Math.max(1, Math.min(MAX_LEVEL, (o.load?.lv | 0) || 1)), as: o.load?.as === 1 ? 1 : 0, ta: 0, ey: 0, ck: 0, si: 0, ad: 0, mc: 0, pk: [], pt: START_MONEY, sc: 0, kl: 0, dn: 0, rvs: 0, tp: 1, cr: null, wh: 0, slow: 0, hurt: 99, inv: 2, self: 1, inp: {}, seen: {}, hold: 0, mv: 0 };
    p.nd = this.trait(p, 'nade') ? 4 : 2; this.health(p, true);
    if (this.lv && o.load) { for (const k of (o.load.perks || []).slice(0, 2)) if (PERKS[k]) this.perk(p, k, true); }
    if (this.lv) this.unpack(p, this.cfg.level > 1 ? o.load?.kit : null);
    if (o.bot && this.lv) this.give(p, ['compact', 'compact', 'pump', 'compact', 'carbine', 'carbine', 'drum', 'carbine', 'lmg', 'lmg'][this.cfg.level - 1], 0, true);
    if (!this.lv && this.s.round > 1) p.pt = 500 + 350 * this.s.round;
    this.map.slide(p, PR); this.s.players.push(p); return p;
  }
  trait(p, t) { return CHARS[p.c]?.trait === t; }
  nadeCap(p) { return this.trait(p, 'nade') ? 6 : 4; }
  health(p, fill) { p.mx = Math.round(100 * (CHARS[p.c]?.hp || 1) * levelBonus(p.lv) * (p.pk.includes('gut') ? 1.65 : 1)); if (fill) p.hp = p.mx; else p.hp = Math.min(p.hp, p.mx); }
  // everybody starts level one with a pistol. After that you arrive with what you left the last level with
  unpack(p, kit) {
    const max = p.pk.includes('mule') ? 3 : 2, ok = (Array.isArray(kit?.g) ? kit.g : []).filter((g) => GUNS[g?.[0]]).slice(0, max); if (!ok.length) { p.pt = lateMoney(this.cfg.level); return; }
    p.g = ok.map(([k, t]) => [k, t]).map(([k, t], n) => { const tier = Math.max(0, Math.min(3, t | 0)), pool = GUNS[k].pool === Infinity ? -1 : Math.round(GUNS[k].pool * tierMag(tier)); return [k, tier, Math.round(GUNS[k].mag * tierMag(tier)), pool < 0 ? -1 : Math.max(Math.round(pool / 4), Math.min(pool, ok[n][3] | 0))]; }); p.gi = 0; p.pt = Math.max(0, Math.min(999999, kit.m | 0)); p.nd = Math.max(p.nd, Math.min(this.nadeCap(p), kit.n | 0));
  }
  packed(p) { return { g: p.g.filter((g, k) => !(p.lent && k === p.gi)).map((g) => [...g]), m: p.pt, n: p.nd }; }
  spawnPoint() { const up = this.s.players.filter((p) => p.st === 0 && !p.gone); if (up.length && (this.s.t > 3 || this.s.step > 0)) return { x: up[0].x, y: up[0].y }; const c = this.s.check; if (c) return c; return this.lv ? this.anchor(this.lv.start) : this.map.start; }
  removePlayer(id) { const k = this.s.players.findIndex((p) => p.id === id); if (k < 0) return; const p = this.s.players[k]; this.dropCarry(p); this.s.players.splice(k, 1); }
  get(id) { return this.s.players.find((p) => p.id === id); }
  up() { return this.s.players.filter((p) => p.st === 0); }
  crew() { return Math.max(1, this.s.players.length); }
  give(p, k, tier = 0, quiet) {
    const g = GUNS[k], mag = Math.round(g.mag * tierMag(tier)), pool = g.pool === Infinity ? -1 : Math.round(g.pool * tierMag(tier)), have = p.g.findIndex((q) => q[0] === k), max = p.pk.includes('mule') ? 3 : 2;
    if (have >= 0) { p.g[have] = [k, Math.max(tier, p.g[have][1]), Math.round(g.mag * tierMag(Math.max(tier, p.g[have][1]))), pool < 0 ? -1 : Math.round(g.pool * tierMag(Math.max(tier, p.g[have][1])))]; p.gi = have; } else if (p.g.length < max) { p.g.push([k, tier, mag, pool]); p.gi = p.g.length - 1; } else { const old = p.g[p.gi]; p.g[p.gi] = [k, tier, mag, pool]; if (this.lv && !quiet && old[0] !== 'pistol') this.item('gun', p.x, p.y, { gun: old[0], tier: old[1], ttl: 60 }); }
    p.rl = 0; if (!quiet) this.ev('get', { p: p.id, x: p.x, y: p.y });
  }
  perk(p, k, quiet) { if (p.pk.includes(k)) return; p.pk.push(k); if (k === 'gut') this.health(p, true); if (k === 'samaritan') p.self = Math.max(p.self, 1); if (!quiet) this.ev('perk', { p: p.id, k, x: p.x, y: p.y }); }
  item(k, x, y, o = {}) { const i = { i: this.id(), k, x, y, t: 0, ...o }; this.s.items.push(i); return i; }
  dropCarry(p) { if (p.cr == null) return; this.item('part', p.x, p.y, { part: p.cr }); p.cr = null; }
  // money comes from kills and nothing else; everything else you do is score and experience
  pay(p, n) { p.pt += (this.lv ? Math.round(n * killPay(this.cfg.level) / 5) * 5 : n) * (this.s.buffs.double > 0 ? 2 : 1); }
  points(p, n) { if (!p) return; const m = 1 + Math.min(4, Math.floor(this.s.combo / 10)); p.sc += n * m; this.s.score += n * m; }
  teleport(p, x, y) { p.x = x; p.y = y; p.tp++; }

  input(id, m) { const p = this.get(id); if (!p || p.bot) return; if (m.tp === p.tp && p.st < 2 && isFinite(m.x) && isFinite(m.y)) { const d = H(m.x - p.x, m.y - p.y); if (d < 6) { p.x = m.x; p.y = m.y; this.map.slide(p, PR * .9); } else p.tp++; } if (isFinite(m.a)) p.a = m.a; p.inp = m; }

  hurt(p, dmg, x, y, blast) {
    if (p.st !== 0 || p.inv > 0 || this.s.over) return; if (p.wh > 0) dmg *= .3; if (p.ta > 0) dmg *= .4; if (this.trait(p, 'armor')) dmg *= .88; if (blast && this.trait(p, 'blast')) dmg *= .5; for (const h of this.s.haz) if (H(h.x - p.x, h.y - p.y) < h.r) { if (h.k === 'dome') dmg *= .35; if (h.k === 'smoke') dmg *= .55; } dmg *= this.diff.dmg; p.hp -= dmg; p.hurt = 0; if (dmg > 30) p.inv = .55; this.ev('ouch', { p: p.id, x: p.x, y: p.y, fx: x, fy: y, d: Math.round(dmg) });
    if (p.hp <= 0) { p.hp = 0; p.st = 1; p.bl = BLEED_OUT; p.rv = 0; p.dn++; this.s.downs++; p.rl = 0; p.wh = p.ta = p.ey = p.ck = p.si = p.ad = 0; p.downGi = p.gi; this.dropCarry(p); const k = p.g.findIndex((g) => g[0] === 'pistol'); if (k < 0) { p.g.push(['pistol', 0, 12, -1]); p.gi = p.g.length - 1; p.lent = 1; } else p.gi = k; this.ev('down', { p: p.id, n: p.n, x: p.x, y: p.y }); if (!this.lv) p.pk = p.pk.filter((q) => q === 'samaritan'); this.health(p); this.ev('radio', { k: this.s.players.length > 1 ? 'down' : 'solo' }); }
  }
  getUp(p, by) { p.st = 0; p.hp = p.mx * (by ? .6 : .5); p.inv = 2.5; p.rv = 0; p.hurt = 99; if (p.lent) { p.g = p.g.filter((g, k) => k !== p.gi); p.lent = 0; } p.gi = Math.min(p.downGi || 0, p.g.length - 1); this.ev('up', { p: p.id, n: p.n, by: by?.id, x: p.x, y: p.y }); if (by) { by.rvs++; this.points(by, 100); } }
  die(p) { p.st = 2; p.dead = 0; this.s.deaths++; this.ev('dead', { p: p.id, n: p.n, x: p.x, y: p.y }); if (!this.lv) { p.g = [['pistol', 0, 12, -1]]; p.gi = 0; p.pk = []; this.health(p); } }
  respawn(p) { const at = this.spawnPoint(); p.st = 0; p.hp = p.mx; p.inv = 3; p.nd = Math.max(1, p.nd); if (p.lent) { p.g = p.g.filter((g, k) => k !== p.gi); p.lent = 0; } p.gi = Math.min(p.gi, p.g.length - 1); p.x = at.x; p.y = at.y; this.map.slide(p, PR); p.tp++; this.ev('up', { p: p.id, n: p.n, x: p.x, y: p.y, back: 1 }); }

  /* ---------- zombies ---------- */
  hpScale() { if (this.lv) return (1 + (this.cfg.level - 1) * .11) * (1 + (this.crew() - 1) * .12) * this.diff.hp; const r = this.s.round; return (r < 10 ? .75 + r * .32 : 3.95 * Math.pow(1.1, r - 10)) * this.diff.hp; }
  spawn(k, x, y, o = {}) {
    if (this.s.z.length >= 170) return null; const d = ZOMBIES[k], boss = d.boss, hp = boss ? d.hp * (1 + (this.crew() - 1) * .6) * this.diff.hp * (this.lv ? 1 : .55 + this.s.round * .05) : d.hp * this.hpScale(), fast = this.lv ? 1 : Math.min(1.5, .95 + this.s.round * .035);
    const z = { i: this.id(), k, x, y, a: this.R() * TAU, hp, mx: hp, st: 0, tt: 0, sp: d.speed * (.86 + this.R() * .28) * (boss ? 1 : fast), kx: 0, ky: 0, cd: 1 + this.R() * 2, see: 0, awake: o.sleep ? 0 : 1, lost: 0, ...o }; this.s.z.push(z); this.zById.set(z.i, z); if (o.rise) z.rise = .9; return z;
  }
  pick(mix) { let s = 0; for (const k in mix) s += mix[k]; let r = this.R() * s; for (const k in mix) if ((r -= mix[k]) <= 0) return Z[k]; return 0; }
  // somewhere out of sight but close enough to matter
  spawnSpot(near, far) {
    const ps = this.up(); if (!ps.length || !this.field) return null;
    for (let n = 0; n < 24; n++) { const p = ps[Math.floor(this.R() * ps.length)], a = this.R() * TAU, d = near + this.R() * (far - near), x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d, cx = Math.floor(x / CELL), cy = Math.floor(y / CELL); if (!this.map.free(cx, cy)) continue; const f = this.field[cy * this.map.w + cx]; if (f > 60) continue; if (ps.some((q) => H(q.x - x, q.y - y) < near * .95)) continue; return { x: (cx + .5) * CELL, y: (cy + .5) * CELL }; } return null;
  }
  wake(x, y, r) { for (const z of this.s.z) if (!z.awake && H(z.x - x, z.y - y) < r) { z.awake = 1; z.st = 1; this.ev('growl', { i: z.i, k: z.k, x: z.x, y: z.y }); } }
  targets() { const t = this.s.players.filter((p) => p.st === 0 && !(p.ck > 0)); this.lures = this.s.haz.filter((h) => h.k === 'decoy').map((h) => ({ x: h.x, y: h.y, decoy: 1, far: 13 })); for (const p of this.s.players) if (p.st === 0 && p.ta > 0) this.lures.push({ x: p.x, y: p.y, p, far: 14 }); for (const n of this.s.npcs) if (n.hp > 0 && n.follow) t.push(n); if (this.s.bus?.hp > 0) t.push(this.s.bus); return t; }
  hit(z, dmg, by, o = {}) { // o: x,y direction of push, push, crit, gore
    if (z.hp <= 0) return; const s = this.s, d = ZOMBIES[z.k]; if (by) { dmg *= levelBonus(by.lv); if (by.si > 0 && by.st === 0) by.hp = Math.min(by.mx, by.hp + Math.min(9, dmg * .06)); } if (s.buffs.insta > 0 && !d.boss) dmg = Math.max(dmg, z.hp); z.awake = 1; if (z.st === 0) z.st = 1; z.hp -= dmg; const push = (o.push || 0) / (d.heavy ? 8 : 1); if (push) { z.kx += (o.dx || 0) * push; z.ky += (o.dy || 0) * push; }
    const purse = by?.pt || 0; if (z.hp > 0) { if (!d.heavy && push > 1.6 && z.st !== 5) { z.st = 3; z.tt = .32; } this.ev('hit', { i: z.i, x: z.x, y: z.y, a: o.a || 0, d: Math.round(dmg), c: o.crit ? 1 : 0, by: by?.id }); return; }
    this.zById.delete(z.i); this.hist.delete(z.i); z.dead = 1; s.kills++; s.combo++; s.comboT = 3; if (by) { by.kl++; this.points(by, d.pts); this.pay(by, d.pts); } this.ev('die', { i: z.i, k: z.k, x: z.x, y: z.y, a: o.a || z.a, f: o.gore || 0, by: by?.id, m: by ? by.pt - purse : 0, za: z.a, d: Math.round(dmg), c: o.crit ? 1 : 0 });
    if (d.id === 'bloater') this.boom(z.x, z.y, 3.2, 70 * this.hpScale(), by, { gas: 1, hurt: 20 });
    if (d.boss) { s.bossDead = 1; for (let n = 0; n < 3; n++) this.item('drop', z.x + n * 1.4 - 1.4, z.y, { d: ['ammo', 'nuke', 'insta'][n], ttl: 30 }); }
    if (!this.lv) { s.dropPts += 1; if (s.dropPts > 14 && this.R() < (by && this.trait(by, 'luck') ? .08 : .05) && s.items.filter((i) => i.k === 'drop').length < 3 && !this.map.out[this.map.i(Math.floor(z.x / CELL), Math.floor(z.y / CELL))]) { s.dropPts = 0; const all = Object.keys(DROPS); this.item('drop', z.x, z.y, { d: all[Math.floor(this.R() * all.length)], ttl: 26 }); } } else if (this.R() < (by && this.trait(by, 'luck') ? .075 : .045)) this.item(this.R() < .55 ? 'ammo' : this.R() < .6 ? 'med' : 'nade', z.x, z.y, { ttl: 25 });
  }
  boom(x, y, r, dmg, by, o = {}) {
    this.ev('boom', { x, y, r, gas: o.gas }); this.wake(x, y, 22);
    for (const z of [...this.s.z]) { if (z.dead) continue; const d = H(z.x - x, z.y - y); if (d < r + .4) { const f = 1 - .6 * d / r, a = Math.atan2(z.y - y, z.x - x); this.hit(z, dmg * f, by, { dx: Math.cos(a), dy: Math.sin(a), a, push: 9 * f, gore: 1 }); } }
    for (const n of this.s.nests) if (n.hp > 0 && H(n.x - x, n.y - y) < r + 1) this.hitNest(n, dmg, by); if (o.hurt) for (const p of this.up()) if (H(p.x - x, p.y - y) < r) this.hurt(p, o.hurt, x, y, 1);
  }
  hitNest(n, dmg, by) { n.hp -= dmg; n.fl = 1; this.ev('nest', { x: n.x, y: n.y, dead: n.hp <= 0 ? 1 : 0 }); if (n.hp <= 0) { this.points(by, 500); this.boom(n.x, n.y, 4, 200, by, { gas: 1 }); } }

  /* ---------- shooting ---------- */
  ray(x, y, a, len, r, from, lag, pierce, hitFn) { // everything a bullet goes through, nearest first
    const c = Math.cos(a), s = Math.sin(a), wall = this.map.ray(x, y, a, len), list = [];
    for (const z of this.s.z) { if (z.dead) continue; let zx = z.x, zy = z.y; if (lag > 0) { const h = this.hist.get(z.i); if (h) { const k = ((this.tick - lag) % 16 + 16) % 16 * 2; if (h.from <= this.tick - lag) { zx = h[k]; zy = h[k + 1]; } } } const dx = zx - x, dy = zy - y, t = dx * c + dy * s; if (t < -.3 || t > wall + .5) continue; const off = Math.abs(-dx * s + dy * c); if (off < ZOMBIES[z.k].r + r) list.push([t, z]); }
    for (const n of this.s.nests) if (n.hp > 0) { const dx = n.x - x, dy = n.y - y, t = dx * c + dy * s; if (t > 0 && t < wall + 1 && Math.abs(-dx * s + dy * c) < 1.2) list.push([t, n, 1]); }
    list.sort((p, q) => p[0] - q[0]); let end = wall, n = 0; for (const [t, z, nest] of list) { hitFn(z, nest, n, t); n++; if (n > pierce || nest || ZOMBIES[z.k]?.heavy) { end = Math.max(.2, t); break; } } return { len: end, hits: n };
  }
  fire(p) {
    const s = this.s, slot = p.g[p.gi], g = GUNS[slot[0]], tier = slot[1], fast = (p.ad > 0 ? 1.4 : 1) * (p.pk.includes('tap') ? 1.33 : 1) * (s.rally > 0 ? 1.2 : 1), solo = this.lv ? 1 + (this.cfg.level - 1) * .035 : 1; p.cd = g.rate / fast; slot[2]--;
    const lag = p.inp.vt ? Math.max(0, Math.min(14, Math.round((s.t - p.inp.vt) * 30))) : 0, ox = p.x + Math.cos(p.a) * .55, oy = p.y + Math.sin(p.a) * .55, len = [], angs = [], shots = s.buffs.triple > 0 ? [-.13, 0, .13] : [0];
    if (g.lob) { for (const o of shots) { const a = p.a + o, d = Math.min(g.range, Math.max(4, p.inp.ad || 12)), wall = this.map.ray(p.x, p.y, a, d); s.shots.push({ i: this.id(), k: 'gren', x: ox, y: oy, a, d: Math.min(wall - .4, d), t: 0, T: .25 + d * .035, dmg: g.dmg * tierDamage(tier) * solo, by: p.id }); } this.ev('shot', { p: p.id, x: ox, y: oy, a: p.a, g: slot[0], t: tier }); this.wake(p.x, p.y, 14); return; }
    if (g.chain) { const used = []; let cx = ox, cy = oy, path = [ox, oy], best = null, bd = g.range; for (const z of s.z) { if (z.dead) continue; const d = H(z.x - ox, z.y - oy), da = Math.abs(turn(0, Math.atan2(z.y - oy, z.x - ox) - p.a, 9)); if (d < bd && (da < .32 || d < 1.6) && this.map.sees(ox, oy, z.x, z.y)) { bd = d; best = z; } } while (best && used.length < g.chain + tier * 2) { used.push(best); path.push(best.x, best.y); cx = best.x; cy = best.y; const last = best; best = null; bd = 5; for (const z of s.z) if (!z.dead && z !== last && !used.includes(z)) { const d = H(z.x - cx, z.y - cy); if (d < bd) { bd = d; best = z; } } } if (used.length < 1) { const l = this.map.ray(ox, oy, p.a, 7); path.push(ox + Math.cos(p.a) * l, oy + Math.sin(p.a) * l); for (const n of s.nests) if (n.hp > 0 && H(n.x - ox, n.y - oy) < 9) { this.hitNest(n, g.dmg * tierDamage(tier) * 2, p); path = [ox, oy, n.x, n.y]; } } used.forEach((z, k) => this.hit(z, g.dmg * tierDamage(tier) * (this.lv ? solo : Math.max(1, s.round * .28)) * (1 - k * .06), p, { a: p.a, gore: 2, push: 3, dx: Math.cos(p.a), dy: Math.sin(p.a) })); this.ev('shot', { p: p.id, x: ox, y: oy, a: p.a, g: slot[0], t: tier, path: path.map((v) => Math.round(v * 100) / 100) }); this.wake(p.x, p.y, 14); return; }
    for (const o of shots) for (let k = 0; k < (g.pellets || 1); k++) {
      const a = p.a + o + (this.R() + this.R() - 1) * g.spread * (p.mv ? 1.25 : 1) * (this.trait(p, 'steady') ? .75 : 1); angs.push(a);
      const r = this.ray(ox, oy, a, g.range, .16, p, lag, (g.pierce || 0) + (tier > 1 ? 1 : 0) + (p.ey > 0 ? 3 : 0), (z, nest, n, t) => { const crit = p.ey > 0 || this.R() < (this.trait(p, 'crit') ? .15 : .08), dmg = g.dmg * tierDamage(tier) * solo * (n ? .75 : 1) * (crit ? 2.2 : 1) * (g.pellets ? Math.max(.45, 1.15 - t / g.range * .7) : 1); if (nest) this.hitNest(z, dmg, p); else this.hit(z, dmg, p, { dx: Math.cos(a), dy: Math.sin(a), a, push: g.push, crit, gore: g.pellets && t < 4 ? 1 : 0 }); }); len.push(Math.round(r.len * 10) / 10);
    }
    this.ev('shot', { p: p.id, x: ox, y: oy, a: p.a, g: slot[0], t: tier, an: angs.map((a) => Math.round(a * 1000) / 1000), l: len }); this.wake(p.x, p.y, 13);
  }
  melee(p) { const s = this.s, big = this.trait(p, 'melee'), dmg = (big ? 135 : 95) * Math.max(1, this.hpScale() * .8); p.mc = big ? .48 : .6; p.cd = Math.max(p.cd, .3); this.ev('swing', { p: p.id, x: p.x, y: p.y, a: p.a, big: big ? 1 : 0 }); const R = big ? 2.7 : 2.1; for (const z of [...s.z]) { if (z.dead) continue; const d = H(z.x - p.x, z.y - p.y) - ZOMBIES[z.k].r; if (d > R - .4) continue; const a = Math.atan2(z.y - p.y, z.x - p.x); if (Math.abs(turn(0, a - p.a, 9)) < 1.05 || d < .4) this.hit(z, dmg, p, { a, dx: Math.cos(a), dy: Math.sin(a), push: big ? 7 : 9, gore: big ? 3 : 0 }); } for (const n of s.nests) if (n.hp > 0 && H(n.x - p.x, n.y - p.y) < 2.8) this.hitNest(n, dmg, p); }
  ability(p, n = 0) {
    const c = CHARS[p.c].moves[n]; if (n) p.ab2 = c[2]; else p.ab = c[2]; this.ev('ability', { p: p.id, c: p.c, k: c[0], n, x: p.x, y: p.y }); DO[c[0]](this, p, sharp(p.lv, p.as, n));
  }

  /* ---------- one player, one tick ---------- */
  stepPlayer(p, dt) {
    const s = this.s, m = p.inp, seen = p.seen, edge = (k) => { const v = m[k] || 0, h = seen[k] !== undefined && v !== seen[k]; seen[k] = v; return h; };
    p.cd -= dt; p.mc -= dt; p.ab = Math.max(0, p.ab - dt); p.ab2 = Math.max(0, p.ab2 - dt); for (const k of ['ta', 'ey', 'ck', 'si', 'ad']) if (p[k] > 0) p[k] -= dt; p.ndc -= dt; p.inv -= dt; p.slow -= dt; p.hurt += dt; p.mv = m.mv || 0; if (m.d) p.inv = Math.max(p.inv, .12);
    const sw = edge('s'), re = edge('r'), nade = edge('g'), ab = edge('b'), ab2 = edge('b2'), me = edge('m'), use = edge('e');
    if (p.st === 2) { p.dead = (p.dead || 0) + dt; if (this.lv && p.dead > 45 && this.up().length) this.respawn(p); return; }
    const slot = p.g[p.gi], g = GUNS[slot[0]];
    if (p.st === 1) {
      const by = s.players.find((q) => q.st === 0 && q.inp.u && H(q.x - p.x, q.y - p.y) < 2.1 && q.cr == null); // someone is helping
      if (by) { const fast = (this.trait(by, 'medic') ? 1.43 : 1) * (by.pk.includes('samaritan') ? 2 : 1) * (s.haz.some((h) => h.k === 'heal' && H(h.x - p.x, h.y - p.y) < h.r) ? 2 : 1); p.rv += dt / REVIVE_TIME * fast; by.hold = p.rv; if (p.rv >= 1) this.getUp(p, by); }
      else { p.rv = Math.max(0, p.rv - dt * .5); p.bl -= dt * (this.diff === DIFFS.easy ? .7 : 1); const alone = !s.players.some((q) => q !== p && q.st === 0); if (alone && p.self > 0 && (s.players.length === 1)) { p.rv += dt * .7; if (p.rv >= 1) { p.self--; this.getUp(p); this.boom(p.x, p.y, 4.5, 60 * this.hpScale(), p); } } else if (p.bl <= 0) return this.die(p); }
      if (p.st !== 1) return;
    } else {
      if (p.hurt > 4.5 && p.hp < p.mx) p.hp = Math.min(p.mx, p.hp + 32 * dt);
      if (sw && p.g.length > 1) { p.gi = (p.gi + (m.sd === -1 ? p.g.length - 1 : 1)) % p.g.length; p.rl = 0; p.cd = Math.max(p.cd, .22); this.ev('swap', { p: p.id }); return; }
      if (me && p.mc <= 0) this.melee(p); if (nade && p.nd > 0 && p.ndc <= 0) { p.nd--; p.ndc = .7; const d = Math.max(3, Math.min(13, m.ad || 9)), w = this.map.ray(p.x, p.y, p.a, d); s.shots.push({ i: this.id(), k: 'frag', x: p.x, y: p.y, a: p.a, d: Math.max(0, w - .4), t: 0, T: 1.15, dmg: 260 * Math.max(1, this.hpScale() * .7), by: p.id }); this.ev('throw', { p: p.id, x: p.x, y: p.y }); }
      if (ab && p.ab <= 0) this.ability(p, 0); if (ab2 && p.ab2 <= 0) this.ability(p, 1);
      if (p.wh > 0) { p.wh -= dt; p.whc -= dt; if (p.whc <= 0) { p.whc = .18; for (const z of [...s.z]) { if (z.dead) continue; const d = H(z.x - p.x, z.y - p.y); if (d < 3.1) this.hit(z, 65 * Math.max(1, this.hpScale()), p, { dx: (z.x - p.x) / (d || 1), dy: (z.y - p.y) / (d || 1), a: Math.atan2(z.y - p.y, z.x - p.x), push: 3, gore: 3 }); } } }
    }
    const reloadIt = () => { if (p.rl > 0 || slot[3] === 0) return; const full = Math.round(g.mag * tierMag(slot[1])); if (slot[2] >= full) return; p.rt = p.rl = g.reload / ((p.pk.includes('hands') ? 2 : 1) * (s.rally > 0 ? 1.4 : 1)); this.ev('reload', { p: p.id, x: p.x, y: p.y, g: slot[0] }); };
    if (p.rl > 0) { p.rl -= dt; if (p.rl <= 0) { p.rl = 0; const full = Math.round(g.mag * tierMag(slot[1])), n = slot[3] < 0 ? full - slot[2] : Math.min(full - slot[2], slot[3]); slot[2] += n; if (slot[3] > 0) slot[3] -= n; } } else if (re || slot[2] <= 0) reloadIt();
    if (m.f && p.cd <= 0 && p.rl <= 0 && p.wh <= 0 && p.cr !== 99) { if (slot[2] > 0) this.fire(p); else if (slot[3] === 0) { p.cd = .3; this.ev('dry', { p: p.id, x: p.x, y: p.y }); const k = p.g.findIndex((q) => q[2] > 0 || q[3] !== 0); if (k >= 0) p.gi = k; } }
    // using things
    p.hint = null; if (p.st !== 0) { p.hold = 0; return; } const u = this.nearest(p);
    if (u) { p.hint = { t: u.text, c: u.cost || 0, h: u.hold ? 1 : 0, no: u.cost && p.pt < u.cost ? 1 : 0 }; if (u.revive) { p.hint.p = 1; if (!m.u) p.hold = 0; } else if (u.hold) { if (m.u) { p.hold += dt / u.hold * (this.trait(p, 'fix') ? 1.33 : 1); if (p.hold >= 1) { p.hold = 0; u.act(); } } else p.hold = 0; } else { p.hold = 0; if (use && u.act) { if (u.cost && p.pt < u.cost) this.ev('no', { p: p.id }); else { if (u.act() !== false && u.cost) { p.pt -= u.cost; this.ev('buy', { p: p.id, x: p.x, y: p.y }); } } } } } else p.hold = 0;
    // walking over things
    for (const it of s.items) { if (it.gone || H(it.x - p.x, it.y - p.y) > (it.k === 'drop' ? 1.5 : 1.1)) continue; if (it.k === 'drop') this.takeDrop(it, p); else if (it.k === 'ammo') { this.refill(p, this.trait(p, 'scav') ? .3 : AMMO_PICKUP); this.gone(it, p, 'Ammo'); } else if (it.k === 'med') { if (p.hp < p.mx) { p.hp = Math.min(p.mx, p.hp + 60); this.gone(it, p, 'Medkit'); } } else if (it.k === 'nade') { if (p.nd < this.nadeCap(p)) { p.nd++; this.gone(it, p, 'Grenade'); } } else if (it.k === 'key') { s.side.st = 1; this.gone(it, p, ''); this.ev('key', { x: it.x, y: it.y }); this.toast(it.name[0].toUpperCase() + it.name.slice(1), 'It opens something back the way you came'); this.ev('radio', { k: 'key' }); } else if (it.k === 'tape') { s.tapes = 1; this.gone(it, p, ''); this.ev('tape', { n: this.cfg.level }); } }
  }
  gone(it, p, text) { it.gone = 1; this.ev('pick', { p: p.id, x: it.x, y: it.y, text }); }
  refill(p, f) { for (const g of p.g) { const d = GUNS[g[0]]; if (g[3] < 0) continue; const max = Math.round(d.pool * tierMag(g[1])); g[3] = Math.min(max, g[3] + Math.ceil(max * f)); } }
  takeDrop(it, p) { const s = this.s, d = DROPS[it.d]; it.gone = 1; this.ev('drop', { d: it.d, x: it.x, y: it.y, p: p.id }); if (d.time) s.buffs[it.d] = d.time; if (it.d === 'ammo') for (const q of s.players) { this.refill(q, 1); q.nd = this.nadeCap(q); } if (it.d === 'nuke') { for (const z of [...s.z]) if (!ZOMBIES[z.k].boss) this.hit(z, 1e6, null, { gore: 1 }); else this.hit(z, z.mx * .08, null); for (const q of s.players) this.pay(q, 400); } if (it.d === 'repair') s.boards = s.boards.map(() => 6); }

  // the one thing the use button would do right now
  nearest(p) {
    const s = this.s, m = this.map; let best = null, bd = 1e9; const add = (x, y, r, o) => { const d = H(x - p.x, y - p.y); if (d < r && d + (o.pri || 0) < bd) { bd = d + (o.pri || 0); best = o; } };
    for (const q of s.players) if (q.st === 1 && q !== p) add(q.x, q.y, 2, { text: 'Revive ' + q.n, hold: 1, revive: 1, pri: -5 }); if (p.cr != null) { const f = this.lv && STEPS[this.stepDef?.type]?.drop?.(this, p); if (f) return f; if (!best) return { text: 'Put it down', act: () => { this.dropCarry(p); } }; return best; }
    for (const it of s.items) { if (it.gone) continue; if (it.k === 'gun') add(it.x, it.y, 1.7, { text: 'Take ' + GUNS[it.gun].name, act: () => { it.gone = 1; this.give(p, it.gun, it.tier || 0); } }); if (it.k === 'part') add(it.x, it.y, 1.7, { text: 'Pick up the ' + (this.partName(it.part)), act: () => { it.gone = 1; p.cr = it.part; this.ev('get', { p: p.id, x: p.x, y: p.y }); } }); }
    for (const c of s.chests) if (!c.open) add(c.x, c.y, 1.9, { text: 'Open the crate', hold: .8, act: () => { c.open = 1; this.ev('chest', { x: c.x, y: c.y }); this.openChest(c); if (c.side) this.sideDone(p); } });
    if (this.lv && s.side) { const sd = s.side, d = m.doors[sd.door]; if (sd.st === 1 && d) add(d.x, d.y, 2.7, { text: 'Unlock the ' + d.name, hold: 1, act: () => { sd.st = 2; this.openDoor(sd.door); this.sideDone(p); } }); else if (sd.st === 0 && d) add(d.x, d.y, 2.4, { text: `Locked. Find the ${sd.keyName}`, pri: 2, act: () => false }); }
    if (this.lv) STEPS[this.stepDef?.type]?.use?.(this, p, add); else m.doors.forEach((d, k) => { if (!s.doors[k]) add(d.x, d.y, 2.6, { text: 'Open the way to the ' + d.name.toLowerCase(), cost: d.cost, act: () => { s.doors[k] = true; m.setDoor(k, true); this.fieldAt = -1; this.ev('door', { k, x: d.x, y: d.y }); } }); });
    m.windows.forEach((w, k) => { if (s.boards[k] < 6) add(w.x, w.y, 2.1, { text: 'Board it up', hold: .55, pri: .3, act: () => { s.boards[k]++; this.points(p, 10); this.ev('board', { x: w.x, y: w.y, up: 1 }); } }); });
    for (const t of m.things) {
      if (t.k === 'wall') { const g = GUNS[t.gun], h = p.g.find((q) => q[0] === t.gun); if (h && h[3] < Math.round(g.pool * tierMag(h[1]))) add(t.x, t.y, 2, { text: g.name + ' ammo', cost: ammoCost(g, h[1]), pri: .4, act: () => { h[3] = Math.round(g.pool * tierMag(h[1])); h[2] = Math.round(g.mag * tierMag(h[1])); } }); else if (!h) add(t.x, t.y, 2, { text: 'Buy ' + g.name, cost: g.cost, pri: .4, act: () => this.give(p, t.gun) }); }
      if (t.k === 'ammo') { const h = p.g[p.gi], g = GUNS[h[0]], full = Math.round(g.pool * tierMag(h[1])); if (h[3] >= 0) add(t.x, t.y, 2.2, h[3] >= full ? { text: g.name + ' is full', pri: .4, act: () => false } : { text: `Fill your ${g.name}`, cost: ammoCost(g, h[1]), pri: .4, act: () => { h[3] = full; h[2] = Math.round(g.mag * tierMag(h[1])); } }); else add(t.x, t.y, 2.2, { text: 'Ammo locker. Your pistol never runs out', pri: .4, act: () => false }); }
      if (t.k === 'perk') { const q = PERKS[t.perk]; if (!s.power && !t.free) add(t.x, t.y, 2.2, { text: q.name + '. Needs power', act: () => false }); else if (!p.pk.includes(t.perk)) add(t.x, t.y, 2.2, { text: p.pk.length >= 4 ? 'You already have four perks' : `${q.name}: ${q.about.toLowerCase()}`, cost: p.pk.length >= 4 ? 0 : q.cost, act: () => { if (p.pk.length >= 4) return false; this.perk(p, t.perk); } }); }
      if (t.k === 'power' && !s.power) add(t.x, t.y, 2.2, { text: 'Turn on the power', act: () => { s.power = true; this.ev('power', { x: t.x, y: t.y }); this.ev('radio', { k: 'power' }); this.toast('Power is on', 'Perk machines, the trap and the upgrade bench now work'); } });
      if (t.k === 'upgrade') { const g = p.g[p.gi], n = g[1]; add(t.x, t.y, 2.3, !s.power ? { text: 'Upgrade bench. Needs power', act: () => false } : n >= 3 ? { text: 'Fully upgraded', act: () => false } : { text: `Upgrade your ${GUNS[g[0]].name}`, cost: UPGRADE_COST[n], act: () => { g[1]++; const d = GUNS[g[0]]; g[2] = Math.round(d.mag * tierMag(g[1])); if (g[3] >= 0) g[3] = Math.round(d.pool * tierMag(g[1])); this.ev('upgrade', { p: p.id, x: t.x, y: t.y }); } }); }
      if (t.k === 'trap') add(t.x, t.y, 2.3, !s.power ? { text: 'Electric gate. Needs power', pri: 1, act: () => false } : s.trap > 0 || s.trapCool > 0 ? { text: s.trap > 0 ? 'Running' : 'Recharging', pri: 1, act: () => false } : { text: 'Run the electric gate', cost: 1000, pri: 1, act: () => { s.trap = 25; s.trapBy = p.id; this.ev('trap', { x: t.x, y: t.y }); } });
      if (t.k === 'part' && !s.quest.have.includes(t.part) && s.quest.st === 0) add(t.x, t.y, 1.7, { text: 'Take the ' + this.partName(t.part), hold: 1, act: () => { s.quest.have.push(t.part); this.ev('radio', { k: 'part' }); this.ev('part', { x: t.x, y: t.y }); this.toast(`Bus part ${s.quest.have.length} of 3`, 'Something in the garage could use these'); } });
      if (t.k === 'oldbus') { const q = s.quest; if (q.st === 0) add(t.x, t.y, 3.2, q.have.length < 3 ? { text: `The old bus is missing ${3 - q.have.length} part${q.have.length === 2 ? '' : 's'}`, act: () => false, pri: 1 } : !s.power ? { text: 'The garage lift needs power', act: () => false } : { text: 'Fit the parts', hold: 5, act: () => { q.st = 1; q.t = 75; this.toast('Hold on', 'The engine needs 75 seconds to warm up'); this.ev('siren', { x: t.x, y: t.y }); } }); if (q.st === 3) add(t.x, t.y, 3.2, { text: 'Leave on the bus and win', hold: 2, act: () => { this.finish(true, 'escaped'); } }); }
    }
    const cr = m.things.filter((t) => t.k === 'crate')[s.crate]; if (cr) { if (s.roll) { if (s.roll.done && s.roll.by === p.id) add(cr.x, cr.y, 2.2, { text: 'Take ' + GUNS[s.roll.gun].name, act: () => { this.give(p, s.roll.gun); s.roll = null; }, pri: -1 }); } else add(cr.x, cr.y, 2.2, { text: 'Open the mystery box', cost: BOX_COST, pri: .4, act: () => { const have = p.g.map((g) => g[0]), all = GUN_IDS.filter((k) => k !== 'pistol' && !have.includes(k) && (!this.lv || BOX_FROM[k] <= this.cfg.level)), w = all.map((k) => (GUNS[k].wonder ? .5 : 1)); let r = this.R() * w.reduce((a, b) => a + b); let k = 0; while ((r -= w[k]) > 0) k++; s.roll = { gun: all[k], t: 0, by: p.id }; s.crateUses++; this.ev('roll', { x: cr.x, y: cr.y }); } }); }
    return best;
  }
  openDoor(k) { this.s.doors[k] = true; this.map.setDoor(k, true); this.fieldAt = -1; const d = this.map.doors[k]; this.ev('door', { k, x: d.x, y: d.y }); }
  sideDone(p) { const s = this.s, sd = s.side; sd.st = 2; const a = sd.door != null ? this.anchor(sd.lock) : null; if (a) { this.item('gun', a.x, a.y, { gun: sd.gun, tier: 1, ttl: 9999 }); this.item('ammo', a.x - 1.2, a.y, { ttl: 9999 }); this.item('med', a.x, a.y + 1.2, { ttl: 9999 }); this.item('nade', a.x + 1.2, a.y + 1.2, { ttl: 9999 }); } this.points(p, 750); this.toast('Side job done', `${GUNS[sd.gun].name} Mk II`); this.ev('radio', { k: 'side' }); this.ev('sidejob', { n: this.cfg.level }); }
  partName(n) { return this.lv ? (this.lv.steps.find((q) => q.names)?.names[n] || 'part') : ['spark plugs', 'fuel pump', 'steering wheel'][n]; }
  openChest(c) { const x = c.x, y = c.y + 1.4; if (GUNS[c.k] && !c.side) { this.item('nade', x - .5, y, { ttl: 200 }); this.item('med', x + .6, y, { ttl: 200 }); } else if (GUNS[c.k]) this.item('gun', x, y, { gun: c.k, tier: c.side ? 1 : 0, ttl: 999 }); else if (c.k === 'medkit') { this.item('med', x - .5, y, { ttl: 200 }); this.item('med', x + .6, y, { ttl: 200 }); } else if (c.k === 'nades') { for (let n = 0; n < this.crew() + 1; n++) this.item('nade', x + n * .5 - .7, y, { ttl: 200 }); } else for (let n = 0; n < this.crew() + 1; n++) this.item('ammo', x + n * .6 - .9, y, { ttl: 200 }); }

  /* ---------- zombies think ---------- */
  stepZombie(z, dt, T, grid) {
    const s = this.s, d = ZOMBIES[z.k], m = this.map; if (z.rise > 0) { z.rise -= dt; return; }
    if (z.frz > 0) { z.frz -= dt; z.x += z.kx * dt; z.y += z.ky * dt; z.kx *= .9; z.ky *= .9; this.map.slide(z, Math.min(d.r, .7), true); if (z.st === 2 || z.st === 4) z.st = 1; return; }
    z.cd -= dt; z.x += z.kx * dt * 2.2; z.y += z.ky * dt * 2.2; const damp = Math.exp(-dt * 7); z.kx *= damp; z.ky *= damp;
    let t = null, td = 1e9; for (const q of T) { const r = q.bus ? H(q.x - z.x, q.y - z.y) - 2.6 : H(q.x - z.x, q.y - z.y); if (r < td) { td = r; t = q; } } let lure = null; for (const q of this.lures) { const r = H(q.x - z.x, q.y - z.y); if (r < q.far && !d.boss) { lure = q; t = q.p || q; td = r; } }
    if (!z.awake) { if (t && !t.bus && (td < 5.5 || (td < 11 && (z.i + this.tick) % 10 === 0 && m.sees(z.x, z.y, t.x, t.y)))) { z.awake = 1; z.st = 1; this.wake(z.x, z.y, 5); this.ev('growl', { i: z.i, k: z.k, x: z.x, y: z.y }); } else { z.st = 0; return; } }
    if (!t) { z.st = 0; return; }
    if (z.st === 3) { z.tt -= dt; if (z.tt <= 0) z.st = 1; m.slide(z, Math.min(d.r, .7), true); return; }
    if (z.st === 2) { z.tt -= dt; z.a = turn(z.a, Math.atan2(t.y - z.y, t.x - z.x), dt * 5); if (z.tt <= 0) { z.st = 1; z.cd = .55; if (td < d.reach + .55 && !t.decoy) this.bite(t, d.dmg * (this.lv ? 1 + (this.cfg.level - 1) * .045 : Math.min(2, .85 + s.round * .04)), z.x, z.y); if (d.id === 'green') this.ev('slam', { x: z.x, y: z.y, r: 2.6 }); } return; }
    if (z.st === 4) return this.special(z, dt, t, td, d);
    if (d.boss) { if (this.bossMind(z, dt, t, td)) return; } else if (d.id === 'brute' && z.cd < 0 && td > 4.5 && td < 11 && !t.bus && m.walkable(z.x, z.y, t.x, t.y, .6)) { z.st = 4; z.sp4 = 'charge'; z.tt = 1.75; z.ca = Math.atan2(t.y - z.y, t.x - z.x); this.ev('roar', { i: z.i, k: z.k, x: z.x, y: z.y }); return; } else if (d.id === 'spitter' && z.cd < 0 && td > 3.5 && td < 11 && m.sees(z.x, z.y, t.x, t.y)) { z.st = 4; z.sp4 = 'spit'; z.tt = .6; return; }
    if (td < d.reach + (t.bus ? .4 : 0) && z.cd <= .2) { z.st = 2; z.tt = d.heavy ? .55 : .34; this.ev('swipe', { i: z.i, k: z.k, x: z.x, y: z.y }); return; }
    z.st = 1; let dir; if ((z.i + this.tick) % 9 === 0 || z.see === undefined) z.see = td < 12 && !t.bus && m.walkable(z.x, z.y, t.x, t.y, .35) ? 1 : 0;
    if (z.see) { const l = td || 1; dir = [(t.x - z.x) / l, (t.y - z.y) / l]; } else dir = lure ? m.flow(this.flood(lure), z.x, z.y) : this.field && m.flow(this.field, z.x, z.y, true);
    if (!dir) { if (td < 3) { dir = [(t.x - z.x) / td, (t.y - z.y) / td]; } else { z.lost += dt; if (z.lost > 4 && !z.quest) { if (this.lv && z.home) { z.awake = 0; z.st = 0; z.lost = 0; } else this.vanish(z); return; } dir = [Math.cos(z.i + s.t * .3), Math.sin(z.i + s.t * .3)]; } } else z.lost = 0;
    let sp = z.sp * (z.slow > 0 ? .5 : 1); z.slow = (z.slow || 0) - dt;
    if (this.winAt) { const wx = Math.floor((z.x + dir[0] * .95) / CELL), wy = Math.floor((z.y + dir[1] * .95) / CELL), here = m.i(Math.floor(z.x / CELL), Math.floor(z.y / CELL)), k = this.winAt.get(m.i(wx, wy)), inW = this.winAt.has(here); if (k !== undefined && s.boards[k] > 0 && !inW) { z.st = 5; z.a = turn(z.a, Math.atan2(m.windows[k].y - z.y, m.windows[k].x - z.x), dt * 8); z.rip = (z.rip || 0) + dt * (d.heavy ? 4 : 1); if (z.rip > 1.25) { z.rip = 0; s.boards[k]--; this.ev('board', { x: m.windows[k].x, y: m.windows[k].y }); } m.slide(z, .4, true); return; } if (inW) sp *= .5; }
    // keep some elbow room
    let sx = 0, sy = 0; const gx = Math.floor(z.x / 1.6), gy = Math.floor(z.y / 1.6); for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) { const c = grid.get((gx + ox) * 1000 + gy + oy); if (c) for (const q of c) if (q !== z) { const dx = z.x - q.x, dy = z.y - q.y, dd = dx * dx + dy * dy, r = d.r + ZOMBIES[q.k].r; if (dd < r * r && dd > 1e-6) { const l = Math.sqrt(dd), f = (r - l) / r * (ZOMBIES[q.k].heavy && !d.heavy ? 2 : d.heavy ? .2 : 1); sx += dx / l * f; sy += dy / l * f; } } }
    let vx = dir[0] + sx * 1.6, vy = dir[1] + sy * 1.6; const l = H(vx, vy) || 1; if (l > 1) { vx /= l; vy /= l; } const ox = z.x, oy = z.y; z.x += vx * sp * dt; z.y += vy * sp * dt; m.slide(z, Math.min(d.r, .68), true); if (s.bus) { const k = { x: z.x, y: z.y }; pushFromBus(k, s.bus); z.x = k.x; z.y = k.y; }
    z.a = turn(z.a, Math.atan2(vy, vx), dt * 7); z.stuck = H(z.x - ox, z.y - oy) < sp * dt * .15 ? (z.stuck || 0) + dt : 0; if (z.stuck > 1.2) { z.see = 0; const f = this.field && m.flow(this.field, z.x, z.y, true); if (f) { z.x += f[0] * .12; z.y += f[1] * .12; } if (z.stuck > 7 && td > 14 && !z.quest) this.vanish(z); }
  }
  vanish(z) { z.dead = 1; this.zById.delete(z.i); this.hist.delete(z.i); if (!this.lv) this.s.left++; }
  bite(t, dmg, x, y) { if (t.bus) { t.hp -= dmg * .5 * this.diff.dmg; this.ev('clang', { x, y }); } else if (t.npc) { t.hp -= dmg * .5 * this.diff.dmg; t.hurt = 0; this.ev('ouch', { x: t.x, y: t.y, d: Math.round(dmg) }); } else this.hurt(t, dmg, x, y); }
  special(z, dt, t, td, d) {
    const m = this.map; z.tt -= dt;
    if (z.sp4 === 'spit') { z.a = turn(z.a, Math.atan2(t.y - z.y, t.x - z.x), dt * 6); if (z.tt <= 0) { z.st = 1; z.cd = 3.4 + this.R(); this.s.shots.push({ i: this.id(), k: 'spit', x: z.x, y: z.y, a: Math.atan2(t.y - z.y, t.x - z.x), d: td, t: 0, T: .3 + td * .055, dmg: d.dmg }); this.ev('spit', { x: z.x, y: z.y }); } return; }
    if (z.sp4 === 'charge') { const wind = d.boss ? 2.3 : 1.05; if (z.tt > wind) { z.ca = turn(z.ca, Math.atan2(t.y - z.y, t.x - z.x), dt * 1.5); z.a = z.ca; return; } const v = d.boss ? 9.5 : 9; const ox = z.x, oy = z.y; z.x += Math.cos(z.ca) * v * dt; z.y += Math.sin(z.ca) * v * dt; m.slide(z, .68, true); z.a = z.ca; for (const p of this.up()) if (H(p.x - z.x, p.y - z.y) < d.r + .75 && !(z.hitT?.[p.id] > this.s.t)) { (z.hitT ||= {})[p.id] = this.s.t + 1.5; this.hurt(p, d.dmg, z.x, z.y); } if (H(z.x - ox, z.y - oy) < v * dt * .4) { this.ev('slam', { x: z.x, y: z.y, r: 2 }); z.tt = 0; z.kx = z.ky = 0; } if (z.tt <= 0) { z.st = 3; z.tt = d.boss ? 1.3 : .9; z.cd = 5; } return; }
    if (z.sp4 === 'pound') { if (z.tt <= 0) { z.st = 1; z.cd = 1.2; this.ev('slam', { x: z.x, y: z.y, r: 5.4 }); for (const p of this.up()) if (H(p.x - z.x, p.y - z.y) < 5.4) this.hurt(p, 48, z.x, z.y); } return; }
    if (z.sp4 === 'roar') { if (z.tt <= 0) { z.st = 1; const n = 6 + this.crew() * 2; for (let k = 0; k < n; k++) { const q = this.spawnSpot(11, 22); if (q) this.spawn(this.R() < .5 ? Z.runner : Z.walker, q.x, q.y, { rise: 1 }); } } return; }
    if (z.sp4 === 'throw') { z.a = turn(z.a, Math.atan2(t.y - z.y, t.x - z.x), dt * 4); if (z.tt <= 0) { z.st = 1; z.cd = 1; const all = this.up(); for (const p of all) { const dd = H(p.x - z.x, p.y - z.y); if (z.hp / z.mx < .35) for (const o of [-3, 3]) { this.s.shots.push({ i: this.id(), k: 'rock', x: z.x, y: z.y, a: Math.atan2(p.y - z.y, p.x + o - z.x), d: H(p.x + o - z.x, p.y - z.y), t: 0, T: 1.5, dmg: 42 }); this.s.haz.push({ i: this.id(), k: 'warn', x: p.x + o, y: p.y, r: 2.6, t: 1.5 }); } this.s.shots.push({ i: this.id(), k: 'rock', x: z.x, y: z.y, a: Math.atan2(p.y - z.y, p.x - z.x), d: dd, t: 0, T: 1.25, dmg: 42 }); this.s.haz.push({ i: this.id(), k: 'warn', x: p.x, y: p.y, r: 2.6, t: 1.25 }); } this.ev('throwrock', { x: z.x, y: z.y }); } }
  }
  bossMind(z, dt, t, td) {
    if (z.cd > 0) return false; const f = z.hp / z.mx, r = this.R(), go = (k, tt, cd) => { z.st = 4; z.sp4 = k; z.tt = tt; z.cd = cd; z.ca = Math.atan2(t.y - z.y, t.x - z.x); this.ev('roar', { i: z.i, k: z.k, x: z.x, y: z.y, w: k }); return true; };
    z.roars ||= 0; if (f < .35 && !z.mad) { z.mad = 1; z.sp *= 1.3; this.toast('Big Green is furious', ''); this.ev('radio', { k: 'bosslow' }); } if (f < .8 - z.roars * .2 && z.roars < 4) { z.roars++; return go('roar', 1.6, 2); }
    if (td < 5) { if (r < .6) { this.s.haz.push({ i: this.id(), k: 'warn', x: z.x, y: z.y, r: 5.4, t: f < .4 ? .85 : 1.1 }); return go('pound', f < .4 ? .85 : 1.1, 1.4); } return false; }
    if (r < .45 && this.map.walkable(z.x, z.y, t.x, t.y, .6)) return go('charge', 3.3, 3); if (r < .9) return go('throw', .8, 1.5); z.cd = 1; return false;
  }

  /* ---------- the clock ---------- */
  step(dt) {
    const s = this.s; if (s.over) { this.tick++; return; } s.t += dt; this.tick++; if (s.rally > 0) s.rally -= dt; if ((s.comboT -= dt) <= 0) s.combo = 0; for (const k in s.buffs) if (s.buffs[k] > 0) s.buffs[k] -= dt;
    if (s.roll) { s.roll.t += dt; if (s.roll.t > 2.6) s.roll.done = 1; if (this.lv && s.roll.t > 13) s.roll = null; }
    const T = this.targets(); if (this.tick % 6 === 0 || this.fieldAt < 0 || !this.field) { this.fieldAt = this.tick; if (T.length) this.field = this.map.flood(T, true, this.field); }
    for (const p of s.players) if (p.bot) botThink(this, p, dt); for (const p of [...s.players]) this.stepPlayer(p, dt);
    const grid = new Map(); for (const z of s.z) { const k = Math.floor(z.x / 1.6) * 1000 + Math.floor(z.y / 1.6), c = grid.get(k); if (c) c.push(z); else grid.set(k, [z]); }
    for (const z of s.z) if (!z.dead) this.stepZombie(z, dt, T, grid); const w = this.tick % 16 * 2; for (const z of s.z) { if (z.dead) continue; let h = this.hist.get(z.i); if (!h) { h = new Float32Array(32); h.from = this.tick; this.hist.set(z.i, h); } h[w] = z.x; h[w + 1] = z.y; }
    if (s.z.some((z) => z.dead)) s.z = s.z.filter((z) => !z.dead);
    for (const q of s.shots) { q.t += dt; const f = Math.min(1, q.t / (q.k === 'frag' ? .55 : q.T)); q.cx = q.x + Math.cos(q.a) * q.d * f; q.cy = q.y + Math.sin(q.a) * q.d * f; if (q.t >= q.T) { q.dead = 1; const by = this.get(q.by); if (q.k === 'spit') { this.ev('splat', { x: q.cx, y: q.cy }); s.haz.push({ i: this.id(), k: 'acid', x: q.cx, y: q.cy, r: 1.5, t: 3.5 }); for (const p of this.up()) if (H(p.x - q.cx, p.y - q.cy) < 1.5) { this.hurt(p, q.dmg, q.cx, q.cy); p.slow = .7; } } else if (q.k === 'rock') { this.ev('slam', { x: q.cx, y: q.cy, r: 2.6 }); for (const p of this.up()) if (H(p.x - q.cx, p.y - q.cy) < 2.6) this.hurt(p, q.dmg, q.cx, q.cy); } else this.boom(q.cx, q.cy, q.k === 'frag' ? 4.4 : q.k === 'shell' ? 3 : 3.6, q.dmg * (this.lv || q.k === 'shell' ? 1 : Math.max(1, s.round * .12)), by); } } s.shots = s.shots.filter((q) => !q.dead);
    tickMoves(this, dt); for (const h of s.haz) { h.t -= dt; if (h.k === 'acid' && this.tick % 12 === 0) for (const p of this.up()) if (H(p.x - h.x, p.y - h.y) < h.r && p.acid !== this.tick) { p.acid = this.tick; this.hurt(p, 4, h.x, h.y, 1); p.slow = .5; } if (h.k === 'heal') { for (const p of this.up()) if (H(p.x - h.x, p.y - h.y) < h.r) p.hp = Math.min(p.mx, p.hp + 22 * dt); } } s.haz = s.haz.filter((h) => h.t > 0);
    for (const t of s.turrets) { t.t -= dt; t.cd -= dt; let b = null, bd = 15; for (const z of s.z) { const d = H(z.x - t.x, z.y - t.y); if (!z.dead && z.awake && d < bd && this.map.sees(t.x, t.y, z.x, z.y)) { bd = d; b = z; } } if (b) { t.a = turn(t.a, Math.atan2(b.y - t.y, b.x - t.x), dt * 12); if (t.cd <= 0) { t.cd = .12; this.hit(b, 24 * Math.max(1, this.hpScale() * .8), this.get(t.by), { a: t.a, dx: Math.cos(t.a), dy: Math.sin(t.a), push: .7 }); this.ev('shot', { x: t.x + Math.cos(t.a) * .7, y: t.y + Math.sin(t.a) * .7, a: t.a, g: 'compact', t: 0, an: [t.a], l: [bd] }); } } } s.turrets = s.turrets.filter((t) => t.t > 0);
    for (const it of s.items) { it.t += dt; if (it.ttl && it.t > it.ttl) it.gone = 1; } s.items = s.items.filter((i) => !i.gone);
    for (const n of s.npcs) this.stepNpc(n, dt); if (this.lv) this.stepLevel(dt); else this.stepSurvival(dt);
    if (s.players.length && !s.over && !s.players.some((p) => p.st === 0) && !(s.players.length === 1 && s.players[0].st === 1 && s.players[0].self > 0)) this.finish(false, 'down');
  }
  finish(win, why) { const s = this.s; s.over = { win, why, t: Math.round(s.t), kills: s.kills, score: s.score, downs: s.downs, deaths: s.deaths, tapes: s.tapes, side: s.side?.st === 2 ? 1 : 0, nightmare: win && this.cfg.level === 10 && this.cfg.diff === 'nightmare' ? 1 : 0, round: s.round, stars: win && this.lv ? 1 + (s.deaths === 0) + (s.t <= this.lv.par) : 0, par: this.lv?.par, level: this.cfg.level, mode: this.cfg.mode, players: s.players.map((p) => ({ kit: win && this.lv && !p.bot ? this.packed(p) : undefined, lv: p.lv, id: p.id, n: p.n, c: p.c, bot: p.bot, sc: p.sc, kl: p.kl, dn: p.dn, rvs: p.rvs })) }; this.ev('over', { win }); }
  stepNpc(n, dt) { if (n.safe) return; n.hurt = (n.hurt || 0) + dt; if (n.hp > 0 && n.hurt > 4) n.hp = Math.min(n.mx, n.hp + 12 * dt); if (!n.follow) return; let b = null, bd = 1e9; for (const p of this.up()) { const d = H(p.x - n.x, p.y - n.y); if (d < bd) { bd = d; b = p; } } n.mv = 0; if (!b || bd < 2.2 + (n.slot || 0) * .5) return; const dir = this.map.walkable(n.x, n.y, b.x, b.y, .3) ? [(b.x - n.x) / bd, (b.y - n.y) / bd] : this.map.flow(this.flood({ x: b.x, y: b.y }), n.x, n.y); if (!dir) return; n.mv = 1; const v = bd > 6 ? 5 : 4.3; this.map.move(n, dir[0] * v * dt, dir[1] * v * dt, .36); n.a = turn(n.a, Math.atan2(dir[1], dir[0]), dt * 8); }
  flood(at) { const k = Math.floor(at.x / CELL) + ',' + Math.floor(at.y / CELL) + ':' + this.map.version; let f = this.floods.get(k); if (!f) { f = this.map.flood([at]); this.floods.set(k, f); if (this.floods.size > 24) this.floods.delete(this.floods.keys().next().value); } return f; }

  /* ---------- campaign ---------- */
  setupLevel() {
    const s = this.s, l = this.lv, m = this.map, from = this.anchor(l.start), R = () => this.R(); l.chest.forEach((k, n) => { const spots = m.loot; if (!spots.length) return; const at = spots[(n * 3 + l.seed) % spots.length]; if (s.chests.some((c) => c.x === at.x && c.y === at.y)) { const o = spots.find((q) => !s.chests.some((c) => c.x === q.x && c.y === q.y)); if (o) s.chests.push({ x: o.x, y: o.y, k, open: 0 }); } else s.chests.push({ x: at.x, y: at.y, k, open: 0 }); });
    for (const k of m.doors.keys()) m.setDoor(k, true); if (l.side) { const sd = l.side; s.side = { st: 0, ...sd, say: undefined }; if (sd.lock) { s.side.door = m.doors.findIndex((d) => d.lock === sd.lock); const a = this.anchor(sd.key); this.item('key', a.x, a.y, { name: sd.keyName }); } else { const a = this.anchor(sd.chestAt); s.side.st = 1; s.chests.push({ x: a.x, y: a.y - 3, k: sd.gun, open: 0, side: 1 }); this.map.slide(s.chests[s.chests.length - 1], .5); } }
    const free = m.loot.filter((q) => !s.chests.some((c) => c.x === q.x && c.y === q.y)).sort((a, b) => H(b.x - from.x, b.y - from.y) - H(a.x - from.x, a.y - from.y)); const tp = free[0] || null; if (tp) this.item('tape', tp.x, tp.y);
    for (let n = 0, g = 0; n < l.sleepers && g < 900; g++) { const cx = 1 + Math.floor(R() * (m.w - 2)), cy = 1 + Math.floor(R() * (m.h - 2)), x = (cx + .5) * CELL, y = (cy + .5) * CELL; if (!m.free(cx, cy) || H(x - from.x, y - from.y) < 15) continue; const D = this.flood(from); if (D[m.i(cx, cy)] === 65535) continue; const k = this.pick(l.mix); this.spawn(ZOMBIES[k].heavy ? 0 : k, x, y, { sleep: 1, home: 1 }); n++; } for (const k of m.doors.keys()) m.setDoor(k, false);
    this.say(l.intro); this.nextStep();
  }
  nextStep() {
    const s = this.s, was = this.stepDef; if (was?.gate) { const k = this.map.doors.findIndex((d) => d.gate === was.gate); if (k >= 0) this.openDoor(k); } s.step++; s.st = {}; this.findStep(); const d = this.stepDef; if (!d) return this.finish(true, 'done'); if (s.step > 0) { this.say(d.say); this.toast('Checkpoint', d.text); } else this.say(d.say); if (this.lv.side && s.step === 1) this.say(this.lv.side.say);
    const up = this.up()[0]; if (up) s.check = { x: up.x, y: up.y }; STEPS[d.type].start?.(this, d, s.st); for (const p of s.players) if (p.st === 2) this.respawn(p); this.wantSave = 1;
  }
  findStep() { this.stepDef = this.lv?.steps[this.s.step] || null; return this.stepDef; }
  stepLevel(dt) {
    const s = this.s, l = this.lv, d = this.stepDef || this.findStep(); if (!d) return; const near = STEPS[d.type].tick(this, d, s.st, dt); if (near) return this.nextStep(); if (s.over) return;
    // the director: pressure comes in waves, with room to breathe
    s.wave += dt; const beat = s.wave % 38, calm = beat > 24, boost = s.st.boost || 1, crew = 1 + (this.crew() - 1) * .45, stay = s.st.age = (s.st.age || 0) + dt, linger = 1 + Math.min(.6, Math.max(0, stay - 60) / 150), rate = l.rate * crew * linger * this.diff.rate * boost * (boost > 1 ? 1 : calm ? .25 : 1.15), cap = Math.round(l.cap * (1 + (this.crew() - 1) * .28) * (boost > 1 ? 1.25 : 1)); s.spawnAcc = (s.spawnAcc || 0) + rate * dt; if (stay > 100 && !s.st.told && !['payload', 'escort', 'boss'].includes(d.type)) { s.st.told = 1; this.ev('radio', { k: 'linger' }); }
    if (s.t < 5) s.spawnAcc = 0; while (s.spawnAcc >= 1) { s.spawnAcc--; if (s.z.filter((z) => z.awake).length >= cap) break; const q = this.spawnSpot(17, 30); if (q) this.spawn(this.pick(l.mix), q.x, q.y, { st: 1 }); }
    if (this.tick % 45 === 0) { const ps = this.up(); if (ps.length) for (const z of s.z) if (z.awake && !z.quest && !ZOMBIES[z.k].boss && ps.every((p) => H(p.x - z.x, p.y - z.y) > 42)) this.vanish(z); }
  }

  /* ---------- survival ---------- */
  setupSurvival() { const s = this.s; s.breather = 7; s.left = 0; this.ev('radio', { k: 'start' }); }
  roundSize(r) { const n = this.crew(); return Math.round((5 + r * 2.6 + r * r * .09) * (1 + (n - 1) * .45) * this.diff.rate); }
  roundMix(r) { const m = { walker: Math.max(.25, 1 - r * .05) }; if (r > 2) m.runner = Math.min(1, (r - 2) * .12); if (r > 3) m.crawler = .12; if (r > 5) m.spitter = Math.min(.2, (r - 5) * .03); if (r > 6) m.bloater = Math.min(.2, (r - 6) * .03); if (r > 8) m.brute = Math.min(.12, (r - 8) * .012); return m; }
  stepSurvival(dt) {
    const s = this.s, m = this.map; if (s.roll) { if (s.roll.t > 13) s.roll = null; if (!s.roll && s.crateUses >= 5 && this.R() < .5) { s.crateUses = 0; s.crate = (s.crate + 1 + Math.floor(this.R() * 3)) % 4; this.toast('The mystery box moved'); } }
    if (s.trap > 0) { s.trap -= dt; if (s.trap <= 0) { s.trapCool = 40; } const t = m.things.find((q) => q.k === 'trap'), by = this.get(s.trapBy), gy = 22.5 * CELL; if (this.tick % 5 === 0) { for (const z of [...s.z]) if (!z.dead && Math.abs(z.x - t.x) < 2.4 && Math.abs(z.y - gy) < 1.1) this.hit(z, ZOMBIES[z.k].boss ? 60 : z.mx * .5, by, { gore: 2 }); for (const p of this.up()) if (Math.abs(p.x - t.x) < 2.2 && Math.abs(p.y - gy) < .9) this.hurt(p, 30, t.x, gy); } } else if (s.trapCool > 0) s.trapCool -= dt;
    const q = s.quest; if (q.st === 1) { q.t -= dt; if (q.t < 40 && !q.boss) { q.boss = 1; const w = this.spawnAt(); if (w) { this.spawn(Z.green, w.x, w.y, { quest: 1 }); s.bossDead = 0; this.toast('Big Green', 'He followed the noise'); } } if (q.t <= 0 && s.bossDead) { q.st = 3; q.t = 0; this.ev('radio', { k: 'ready' }); this.toast('The old bus runs', 'Leave on it and win, or stay and keep playing'); for (const p of s.players) for (const k of PERK_IDS) this.perk(p, k, true); this.ev('drop', { d: 'insta', x: m.start.x, y: m.start.y }); } }
    if (s.breather > 0) { s.breather -= dt; if (s.breather <= 0) { s.round++; s.special = s.round % 5 === 0 ? 1 : 0; s.left = s.special ? Math.round(this.roundSize(s.round) * .6) : this.roundSize(s.round); s.spawnIn = 1; if (s.round > 5 && s.round % 10 === 0) { s.bossDue = 1; } for (const p of s.players) if (p.st === 2) this.respawn(p); this.ev('round', { n: s.round, dogs: s.special }); if (s.special) this.ev('radio', { k: 'dogs' }); this.wantSave = 1; } return; }
    const cap = Math.min(150, Math.round((18 + s.round * 1.6) * (1 + (this.crew() - 1) * .4))); s.spawnIn -= dt; if (s.left > 0 && s.spawnIn <= 0 && s.z.length < cap) {
      s.spawnIn = Math.max(.12, (s.special ? .9 : 1) * Math.pow(.93, s.round)) / (1 + (this.crew() - 1) * .3); if (s.special) { const k = this.spawnSpot(6, 14); if (k && !m.out[m.i(Math.floor(k.x / CELL), Math.floor(k.y / CELL))]) { this.spawn(Z.hound, k.x, k.y, { rise: 1, st: 1 }); s.left--; this.ev('bolt', { x: k.x, y: k.y }); } } else { const w = this.spawnAt(); if (w) { this.spawn(this.pick(this.roundMix(s.round)), w.x, w.y, { st: 1 }); s.left--; } } }
    if (s.bossDue && s.z.length > 3) { const w = this.spawnAt(); if (w) { s.bossDue = 0; this.spawn(Z.green, w.x, w.y); this.toast('Big Green', 'He is back'); this.ev('radio', { k: 'big' }); } }
    if (s.left <= 0 && !s.z.length) { this.ev('roundend', { n: s.round }); if (s.special) { const p = this.up()[0]; if (p) this.item('drop', p.x + 1.5, p.y, { d: 'ammo', ttl: 40 }); } s.breather = 9; for (const p of s.players) { p.nd = Math.min(this.nadeCap(p), p.nd + 2); } }
  }
  // outside a window that leads to where the players are
  spawnAt() { const ps = this.up(), m = this.map; if (!ps.length) return null; const P = this.flood(ps[Math.floor(this.R() * ps.length)]), list = []; m.windows.forEach((w) => { const cx = w.i % m.w, cy = Math.floor(w.i / m.w), [ix, iy, ox, oy] = w.v ? (cx < m.w / 2 ? [1, 0, -1, 0] : [-1, 0, 1, 0]) : cy < m.h / 2 ? [0, 1, 0, -1] : [0, -1, 0, 1], d = P[m.i(cx + ix, cy + iy)]; if (d < 65535) list.push([d, w, ox, oy]); }); if (!list.length) return null; list.sort((a, b) => a[0] - b[0]); const n = Math.min(list.length, 5), [, w, ox, oy] = list[Math.floor(this.R() * this.R() * n * .999)] || list[0], k = 3 + this.R() * 3, side = (this.R() - .5) * 5; const x = w.x + ox * k * CELL + (oy ? side : 0), y = w.y + oy * k * CELL + (ox ? side : 0); return { x: Math.max(2.3, Math.min(m.w * CELL - 2.3, x)), y: Math.max(2.3, Math.min(m.h * CELL - 2.3, y)) }; }

  /* ---------- for everybody else ---------- */
  objective() { const s = this.s; if (this.lv) { const d = this.stepDef || this.findStep(); return d ? { text: d.text, ...STEPS[d.type].show(this, d, s.st) } : null; } const q = s.quest, o = { text: s.breather > 0 ? (s.round ? 'Get ready' : 'Board the windows') : '', marks: [] }; if (q.st === 1) { o.text = 'Keep the engine warming up'; o.time = Math.max(0, q.t); o.marks.push([27.5 * CELL, 13.6 * CELL, 'goal']); } if (q.st === 3) { o.text = 'The bus is ready in the garage'; o.marks.push([27.5 * CELL, 13.6 * CELL, 'exit']); } return o; }
  snap() {
    const s = this.s, r = (v) => Math.round(v * 100) / 100, o = { t: r(s.t), o: this.objective(), sp: s.step, k: s.kills, sc: s.score, cb: s.combo, dr: s.doors.reduce((a, d, k) => a | (d ? 1 << k : 0), 0), bd: s.boards.join(''), pw: s.power ? 1 : 0, rd: s.round, lf: s.left + s.z.length, sl: s.special, bf: Object.fromEntries(Object.entries(s.buffs).filter((e) => e[1] > 0).map(([k, v]) => [k, Math.ceil(v)])), ry: s.rally > 0 ? 1 : 0, ov: s.over, cr: s.crate, rl: s.roll ? [s.roll.gun, r(s.roll.t), s.roll.by] : null, tr: s.trap > 0 ? 1 : 0, q: [s.quest.st, s.quest.have],
      p: s.players.map((p) => ({ id: p.id, dev: p.dev, n: p.n, c: p.c, bt: p.bot ? 1 : 0, x: r(p.x), y: r(p.y), a: r(p.a), hp: Math.ceil(p.hp), mx: p.mx, st: p.st, bl: p.st === 1 ? r(p.bl) : p.st === 2 ? r(45 - (p.dead || 0)) : 0, rv: r(p.rv), g: p.g.map((g) => [g[0], g[1], g[2], g[3]]), gi: p.gi, rl: r(p.rl), rt: r(p.rt), nd: p.nd, ab: r(p.ab), a2: r(p.ab2), lv: p.lv, fx: (p.ta > 0 ? 1 : 0) | (p.ey > 0 ? 2 : 0) | (p.ck > 0 ? 4 : 0) | (p.si > 0 ? 8 : 0) | (p.ad > 0 ? 16 : 0), pk: p.pk, pt: p.pt, s: p.sc, kl: p.kl, dn: p.dn, rs: p.rvs, tp: p.tp, cr: p.cr, wh: p.wh > 0 ? 1 : 0, sw: p.slow > 0 ? 1 : 0, h: p.hint, hd: r(p.hold), mv: p.mv ? 1 : 0, sf: p.self, f: p.inp.f ? 1 : 0 })),
      it: s.items.map((i) => [i.i, i.k, r(i.x), r(i.y), i.d || i.gun || i.part, i.ttl && i.ttl - i.t < 6 ? 1 : 0]), sh: s.shots.map((q) => [q.i, q.k, r(q.x), r(q.y), r(q.a), r(q.d), r(q.t), r(q.T)]), hz: s.haz.map((h) => [h.i, h.k, r(h.x), r(h.y), h.r, r(h.t)]), pe: s.pets.map((q) => [q.i, q.k, r(q.x), r(q.y), r(q.a), q.mv ? 1 : 0]), sd: s.side ? [s.side.st, s.side.door ?? -1] : null, tu: s.turrets.map((t) => [t.i, r(t.x), r(t.y), r(t.a), r(t.t)]), np: s.npcs.map((n) => [n.i, n.k, r(n.x), r(n.y), r(n.a), n.mv ? 1 : 0, Math.max(0, r(n.hp / n.mx)), n.follow ? 1 : 0, n.safe ? 1 : 0]), ns: s.nests.map((n) => [r(n.x), r(n.y), Math.max(0, r(n.hp / n.mx))]), ch: s.chests.map((c) => [c.x, c.y, c.open]), bu: s.bus ? [r(s.bus.x), r(s.bus.y), r(s.bus.a), Math.max(0, r(s.bus.hp / s.bus.mx)), s.bus.go ? 1 : 0] : null, bs: null };
    const b = s.z.find((z) => ZOMBIES[z.k].boss); if (b) o.bs = [ZOMBIES[b.k].name, Math.max(0, r(b.hp / b.mx) || .01)];
    const z = new Int16Array(s.z.length * 6); let n = 0; for (const q of s.z) { if (q.dead) continue; z[n++] = q.i; z[n++] = q.k | (q.frz > 0 ? 7 : q.rise > 0 ? 6 : q.st) << 6; z[n++] = q.x * 100; z[n++] = q.y * 100; z[n++] = Math.round((((q.a % TAU) + TAU) % TAU) * 1000); z[n++] = Math.max(0, Math.round(q.hp / q.mx * 1000)); } return { o, z: z.subarray(0, n) };
  }
  save() { return JSON.stringify({ cfg: this.cfg, s: this.s }, (k, v) => (k === 'hint' ? undefined : typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1000) / 1000 : v)); }
  static load(txt) { const { cfg, s } = JSON.parse(txt); for (const p of s.players) { p.seen = {}; p.inp = {}; } const m = new Sim(cfg, s); m.findStep(); return m; }
}

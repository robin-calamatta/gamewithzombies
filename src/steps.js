// The kinds of mission. start() sets up, tick() returns true when done, show() is what players see,
// use() offers something to press, goal() tells computer players where to go.
import { CELL, Z, ZOMBIES } from './data.js';
const H = Math.hypot, near = (sim, at, r) => sim.up().filter((p) => H(p.x - at.x, p.y - at.y) < r);
const mark = (a, k = 'goal') => [a.x, a.y, k];

export const STEPS = {
  goto: { tick: (sim, d) => near(sim, sim.anchor(d.at), d.r || 5).length > 0, show: (sim, d) => ({ marks: [mark(sim.anchor(d.at))] }), goal: (sim, d) => sim.anchor(d.at) },

  exit: { // everybody still standing has to be there
    tick(sim) { const at = sim.anchor(sim.lv.bus), up = sim.up(); return up.length > 0 && near(sim, at, 6).length === up.length && !sim.s.players.some((p) => p.st === 1); },
    show(sim) { const at = sim.anchor(sim.lv.bus), up = sim.s.players.filter((p) => p.st < 2).length; return { marks: [mark(at, 'exit')], count: [near(sim, at, 6).length, up] }; }, goal: (sim) => sim.anchor(sim.lv.bus) },

  clear: { start(sim, d, st) { st.from = sim.s.kills; st.n = Math.round(d.n * (1 + (sim.crew() - 1) * .4)); st.boost = d.boost; }, tick: (sim, d, st) => sim.s.kills - st.from >= st.n, show: (sim, d, st) => ({ marks: [], count: [Math.min(st.n, sim.s.kills - st.from), st.n] }), goal: (sim, d, st, p) => { const z = sim.s.z.filter((q) => q.awake).sort((a, b) => H(a.x - p.x, a.y - p.y) - H(b.x - p.x, b.y - p.y))[0]; return z ? { x: z.x, y: z.y, shoot: 1, far: 8 } : p; } },

  hold: { start(sim, d, st) { st.t = d.secs; st.boost = d.boost; }, tick(sim, d, st, dt) { const on = near(sim, sim.anchor(d.at), d.r).length > 0; st.on = on ? 1 : 0; if (on) st.t -= dt; return st.t <= 0; },
    show: (sim, d, st) => ({ marks: [mark(sim.anchor(d.at), 'hold')], time: st.t, zone: [sim.anchor(d.at).x, sim.anchor(d.at).y, d.r], warn: st.on ? 0 : 1 }), goal: (sim, d) => sim.anchor(d.at) },

  rescue: { start(sim, d) { d.at.forEach((k, n) => { const a = sim.anchor(k); sim.s.npcs.push({ i: sim.id(), npc: 1, k: 'survivor' + (n % 4), x: a.x, y: a.y, a: n, hp: 0, mx: 1, follow: 0, safe: 0 }); }); },
    tick(sim) { const at = sim.anchor(sim.lv.bus); for (const n of sim.s.npcs) if (n.follow && !n.safe && H(n.x - at.x, n.y - at.y) < 6) { n.safe = 1; n.follow = 0; sim.ev('saved', { x: n.x, y: n.y }); const p = near(sim, at, 12)[0]; sim.points(p, 250); } return sim.s.npcs.every((n) => n.safe); },
    use(sim, p, add) { for (const n of sim.s.npcs) if (!n.follow && !n.safe) add(n.x, n.y, 2, { text: 'Come with us', act: () => { n.follow = 1; n.slot = sim.s.npcs.filter((q) => q.follow).length - 1; sim.ev('cheer', { x: n.x, y: n.y }); sim.wake(n.x, n.y, 16); } }); },
    show(sim) { const ns = sim.s.npcs, w = ns.filter((n) => !n.follow && !n.safe), lead = ns.some((n) => n.follow && !n.safe); return { marks: [...w.map((n) => mark(n)), ...(lead ? [mark(sim.anchor(sim.lv.bus), 'exit')] : [])], count: [ns.filter((n) => n.safe).length, ns.length] }; },
    goal(sim, d, st, p) { const w = sim.s.npcs.filter((n) => !n.follow && !n.safe).sort((a, b) => H(a.x - p.x, a.y - p.y) - H(b.x - p.x, b.y - p.y))[0]; return w ? { x: w.x, y: w.y, press: 1 } : sim.anchor(sim.lv.bus); } },

  carry: { start(sim, d, st) { st.in = 0; d.at.forEach((k, n) => { const a = sim.anchor(k); sim.item('part', a.x, a.y, { part: n }); }); },
    tick: (sim, d, st) => st.in >= d.at.length,
    drop(sim, p) { const d = sim.stepDef, a = sim.anchor(d.to); return H(p.x - a.x, p.y - a.y) < 4.5 ? { text: 'Hand over the ' + d.names[p.cr], act: () => { p.cr = null; sim.s.st.in++; sim.points(p, 300); sim.ev('part', { x: a.x, y: a.y }); } } : null; },
    show(sim, d, st) { const held = sim.s.players.some((p) => p.cr != null); return { marks: [...sim.s.items.filter((i) => i.k === 'part').map((i) => mark(i)), ...(held ? [mark(sim.anchor(d.to), 'exit')] : [])], count: [st.in, d.at.length] }; },
    goal(sim, d, st, p) { if (p.cr != null) { const a = sim.anchor(d.to); return { x: a.x, y: a.y, press: 4 }; } const w = sim.s.items.filter((i) => i.k === 'part').sort((a, b) => H(a.x - p.x, a.y - p.y) - H(b.x - p.x, b.y - p.y))[0]; return w ? { x: w.x, y: w.y, press: 1 } : sim.anchor(d.to); } },

  power: { start(sim, d, st) { st.g = d.at.map(() => 0); }, tick(sim, d, st, dt) { st.boost = 1; d.at.forEach((k, n) => { if (st.g[n] >= 1) return; const c = near(sim, sim.anchor(k), d.r).length; if (c) { const was = st.g[n]; st.g[n] += dt / d.secs * (1 + (c - 1) * .3); st.boost = d.boost; if (was === 0 || Math.floor(was * 8) !== Math.floor(st.g[n] * 8)) sim.ev('gen', { x: sim.anchor(k).x, y: sim.anchor(k).y }); if (st.g[n] >= 1) { sim.ev('power', { x: sim.anchor(k).x, y: sim.anchor(k).y }); sim.toast(`Generator ${st.g.filter((g) => g >= 1).length} of ${d.at.length}`); for (const p of sim.up()) sim.points(p, 150); } } }); return st.g.every((g) => g >= 1); },
    show(sim, d, st) { const on = st.g.find((g, n) => g < 1 && near(sim, sim.anchor(d.at[n]), d.r).length); return { marks: d.at.filter((k, n) => st.g[n] < 1).map((k) => mark(sim.anchor(k))), count: [st.g.filter((g) => g >= 1).length, d.at.length], bar: on, gens: d.at.map((k, n) => [sim.anchor(k).x, sim.anchor(k).y, Math.min(1, st.g[n])]) }; },
    goal(sim, d, st, p) { const k = d.at.filter((q, n) => st.g[n] < 1).map((q) => sim.anchor(q)).sort((a, b) => H(a.x - p.x, a.y - p.y) - H(b.x - p.x, b.y - p.y))[0]; return k || sim.anchor(sim.lv.bus); } },

  nests: { start(sim, d) { d.at.forEach((k) => { const a = sim.anchor(k), hp = d.hp * (1 + (sim.crew() - 1) * .5) * sim.diff.hp; sim.s.nests.push({ x: a.x, y: a.y, hp, mx: hp, t: 2 }); }); },
    tick(sim, d, st, dt) { for (const n of sim.s.nests) { if (n.hp <= 0) continue; n.t -= dt; if (n.t <= 0) { n.t = 2.6 / (1 + (sim.crew() - 1) * .3); const p = sim.up().find((q) => H(q.x - n.x, q.y - n.y) < 26); if (p && sim.s.z.filter((z) => z.awake).length < sim.lv.cap * 1.2) for (let k = 0; k < 8; k++) { const a = sim.R() * 6.28, x = n.x + Math.cos(a) * 2.4, y = n.y + Math.sin(a) * 2.4; if (!sim.map.cell(x, y)) { sim.spawn(sim.pick(sim.lv.mix), x, y, { rise: 1, st: 1 }); break; } } } } return sim.s.nests.every((n) => n.hp <= 0); },
    show: (sim) => ({ marks: sim.s.nests.filter((n) => n.hp > 0).map((n) => mark(n)), count: [sim.s.nests.filter((n) => n.hp <= 0).length, sim.s.nests.length] }),
    goal(sim, d, st, p) { const n = sim.s.nests.filter((q) => q.hp > 0).sort((a, b) => H(a.x - p.x, a.y - p.y) - H(b.x - p.x, b.y - p.y))[0]; return n ? { x: n.x, y: n.y, shoot: 1 } : p; } },

  switch: { start(sim, d, st) { st.t = d.limit; st.boost = 1; const a = sim.anchor(d.at); sim.ev('siren', { x: a.x, y: a.y }); }, tick(sim, d, st, dt) { st.t -= dt; if (st.t <= 0 && !st.late) { st.late = 1; st.boost = 4; sim.toast('Too late', d.late || 'The whole town is awake. Shut it off!'); } if (sim.tick % 240 === 0) sim.ev('siren', { x: sim.anchor(d.at).x, y: sim.anchor(d.at).y }); return !!st.off; },
    use(sim, p, add) { const a = sim.anchor(sim.stepDef.at); add(a.x, a.y, 2.4, { text: sim.stepDef.use || 'Shut off the siren', hold: 3, act: () => { sim.s.st.off = 1; sim.ev('sirenoff', { x: a.x, y: a.y }); sim.points(p, 400); } }); },
    show: (sim, d, st) => ({ marks: [mark(sim.anchor(d.at))], time: Math.max(0, st.t), warn: st.late || st.t < 20 ? 1 : 0, siren: 1 }), goal: (sim, d) => ({ ...sim.anchor(d.at), hold: 1 }) },

  escort: { start(sim, d, st) { st.boost = d.boost; const a = sim.anchor(d.at); sim.s.npcs.push({ i: sim.id(), npc: 1, k: d.who || 'abel', x: a.x, y: a.y, a: 0, hp: 420, mx: 420, follow: 1, safe: 0, slot: 0 }); },
    tick(sim, d) { const n = sim.s.npcs[0], b = sim.anchor(d.to); if (n.hp <= 0) { sim.finish(false, d.who || 'abel'); return false; } if (H(n.x - b.x, n.y - b.y) < 6) { n.safe = 1; n.follow = 0; sim.ev('saved', { x: n.x, y: n.y }); return true; } return false; },
    show: (sim, d) => ({ marks: [mark(sim.anchor(d.to), 'exit'), mark(sim.s.npcs[0], 'friend')], bar: Math.max(0, sim.s.npcs[0].hp / sim.s.npcs[0].mx), barName: d.whoName || 'Abel' }), goal: (sim, d) => sim.anchor(d.to) },

  payload: { start(sim, d) { const a = sim.anchor(d.path[0]), hp = d.hp * (1 + (sim.crew() - 1) * .35); sim.s.bus = { bus: 1, x: a.x + 5, y: a.y, a: 0, hp, mx: hp }; for (const p of sim.s.players) sim.teleport(p, a.x + 5 + (Math.random() * 4 - 2), a.y + 2.6); },
    tick(sim, d, st, dt) { const b = sim.s.bus, end = sim.anchor(d.path[1]); if (b.hp <= 0) { sim.finish(false, 'bus'); return false; } const c = near(sim, b, 8.5).length; b.go = c ? 1 : 0; if (c) { b.x += d.speed * (1 + (c - 1) * .12) * dt; if (sim.tick % 30 === 0) b.hp = Math.min(b.mx, b.hp + 4); } return b.x > end.x - 6; },
    show(sim, d) { const b = sim.s.bus, e = sim.anchor(d.path[1]), s = sim.anchor(d.path[0]); return { marks: [mark(b, 'friend')], bar: Math.max(0, b.hp / b.mx), barName: 'Bus', prog: Math.min(1, (b.x - s.x) / (e.x - 6 - s.x)), warn: b.go ? 0 : 1 }; }, goal: (sim, d, st, p) => ({ x: sim.s.bus.x + 1, y: sim.s.bus.y + (p.y > sim.s.bus.y ? 2.8 : -2.8) }) },

  // walk over everything on the list
  grab: { start(sim, d, st) { st.boost = d.boost; st.in = 0; const names = ['Blankets', 'Medicine', 'Gas can', 'Boots', 'Batteries', 'Canned soup', 'Winter coats', 'A map']; d.at.forEach((k, n) => { const a = sim.anchor(k); sim.item('sup', a.x, a.y, { name: names[n % 8], part: n % 4 }); }); }, tick: (sim, d, st) => st.in >= d.at.length,
    show: (sim, d, st) => ({ marks: sim.s.items.filter((i) => i.k === 'sup').map((i) => mark(i)), count: [st.in || 0, d.at.length] }), goal(sim, d, st, p) { return sim.s.items.filter((i) => i.k === 'sup').sort((a, b) => H(a.x - p.x, a.y - p.y) - H(b.x - p.x, b.y - p.y))[0] || p; } },

  // waves against a boarded hall, with time to rebuild in between
  siege: { start(sim, d, st) { st.w = 0; st.left = 0; st.rest = 12; st.solo = 1; st.in = 0; sim.s.boards = sim.s.boards.map(() => 6); },
    tick(sim, d, st, dt) {
      const s = sim.s; if (st.rest > 0) { st.rest -= dt; if (st.rest <= 0) { st.w++; st.mop = 0; st.left = Math.round(d.size * (1 + (st.w - 1) * .38) * (1 + (sim.crew() - 1) * .45) * sim.diff.rate); sim.toast(`Wave ${st.w} of ${d.waves}`, st.w === d.waves ? 'The last one' : ''); sim.ev('growl', { i: 0, k: 0, x: s.players[0]?.x, y: s.players[0]?.y }); } return false; }
      const up = s.z.filter((z) => z.awake).length; st.in -= dt; if (st.left > 0 && st.in <= 0 && up < sim.lv.cap) { st.in = Math.max(.25, 1.15 - st.w * .16) / (1 + (sim.crew() - 1) * .35); const w = sim.spawnAt(); if (w) { sim.spawn(sim.pick(sim.lv.mix), w.x, w.y, { st: 1 }); st.left--; } }
      if (st.left <= 0) { st.mop += dt; if (st.mop > 45) for (const z of [...s.z]) if (!z.dead) sim.vanish(z); if (!s.z.some((z) => !z.dead)) { if (st.w >= d.waves) return true; st.rest = 15; sim.ev('roundend', { n: st.w }); for (const p of s.players) if (p.st === 2) sim.respawn(p); } } return false;
    },
    show: (sim, d, st) => (st.rest > 0 ? { text: 'Board up the shopfronts', marks: sim.map.windows.filter((w, k) => sim.s.boards[k] < 3).map((w) => [w.x, w.y, 'hold']), time: st.rest } : { text: `Wave ${st.w} of ${d.waves}`, marks: [], count: [st.left + sim.s.z.length, 0] }), goal: (sim) => sim.anchor('mid') },

  // find the ones that matter
  hunt: { start(sim, d, st) { st.boost = d.boost; for (const k of d.at) { const a = sim.anchor(k); sim.spawn(Z[d.z], a.x, a.y, { quest: 1, sleep: 1, cd: 1.2 }); } }, tick: (sim) => !sim.s.z.some((z) => z.quest && !z.dead),
    show(sim, d) { const l = sim.s.z.filter((z) => z.quest && !z.dead); return { marks: l.map((z) => [z.x, z.y, 'foe']), count: [d.at.length - l.length, d.at.length] }; }, goal(sim, d, st, p) { const z = sim.s.z.filter((q) => q.quest && !q.dead).sort((a, b) => H(a.x - p.x, a.y - p.y) - H(b.x - p.x, b.y - p.y))[0]; return z ? { x: z.x, y: z.y, shoot: 1, far: 7 } : p; } },

  // a wall of fire comes from the left. It is slower when somebody is on the ground, never when you dawdle
  flee: { start(sim, d, st) { st.x = sim.anchor(sim.lv.start).x - d.lead; }, tick(sim, d, st, dt) {
      const up = sim.up(), last = up.length ? Math.min(...up.map((p) => p.x)) : st.x, gap = last - st.x; st.x += d.speed * (sim.s.players.some((p) => p.st === 1) ? .12 : gap > 36 ? 3.2 : gap > 24 ? 1.6 : 1) * (sim.diff.rate < 1 ? .85 : 1) * dt; if (sim.tick % 15 === 0) { for (const p of up) if (p.x < st.x) { sim.hurt(p, 13, st.x, p.y, 1); p.slow = 0; } for (const z of [...sim.s.z]) if (!z.dead && z.x < st.x - .5) sim.hit(z, 1e6, null, { gore: 2 }); }
      return up.length > 0 && !sim.s.players.some((p) => p.st === 1) && up.every((p) => p.x > sim.anchor(d.to).x - 9); },
    show: (sim, d, st) => ({ marks: [mark(sim.anchor(d.to))], fire: Math.round(st.x * 10) / 10 }), goal: (sim, d) => ({ ...sim.anchor(d.to), rush: 1 }) },

  boss: { start(sim, d) { const a = sim.anchor(d.at); sim.s.bossDead = 0; sim.spawn(Z[d.boss], a.x + 6 * CELL, a.y, { st: 1, quest: 1, cd: 3 }); sim.ev('bossin', { name: ZOMBIES[Z[d.boss]].name }); }, tick: (sim) => !!sim.s.bossDead, show: () => ({ marks: [] }), goal: (sim, d, st, p) => { const z = sim.s.z.find((q) => q.quest); return z ? { x: z.x, y: z.y, shoot: 1, far: 9 } : p; } },
};

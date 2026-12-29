// Computer team mates. They stick with the people, revive first, shoot second, and do the mission when nobody else is there.
import { GUNS, ZOMBIES, CELL } from './data.js';
import { playerSpeed, PR, pushFromBus, turn } from './sim.js';
import { STEPS } from './steps.js';
const H = Math.hypot;

export function botThink(sim, p, dt) {
  const s = sim.s, m = sim.map, inp = (p.inp = { ...p.inp, f: 0, u: 0, mv: 0 }); for (const k of ['s', 'r', 'g', 'b', 'b2', 'm', 'e']) inp[k] ||= 0; if (p.st === 2) return;
  if (!sim.lv && s.round > 1 && p.tierFor !== s.round) { p.tierFor = s.round; const k = s.round < 4 ? 'compact' : s.round < 8 ? 'carbine' : 'lmg'; sim.give(p, k, Math.min(3, Math.floor(s.round / 6)), true); }
  for (const g of p.g) if (g[3] >= 0 && g[3] < 30) g[3] = 60; // they never run dry
  let foe = null, fd = 1e9, close = 0, ax = 0, ay = 0; for (const z of s.z) { if (z.dead) continue; const d = H(z.x - p.x, z.y - p.y) - ZOMBIES[z.k].r; if (d < (z.k === 5 ? 4.6 : 3.6) && z.awake) { close++; const w = ((z.k === 5 ? 4.8 : 3.8) - d) * (ZOMBIES[z.k].heavy || z.k === 5 ? 2 : 1); ax += (p.x - z.x) / (d + .6) * w; ay += (p.y - z.y) / (d + .6) * w; } if (d < fd && (z.awake || d < 7) && d < GUNS[p.g[p.gi][0]].range * .8 && m.sees(p.x, p.y, z.x, z.y)) { fd = d; foe = z; } }
  for (const h of s.haz) if (h.k === 'warn' || h.k === 'acid' || h.k === 'gift') { const d = H(h.x - p.x, h.y - p.y); if (d < h.r + 1) { ax += (p.x - h.x + .01) / (d + .2) * 9; ay += (p.y - h.y) / (d + .2) * 9; } }
  let aim = foe, goal = null; const people = s.players.filter((q) => !q.bot && q.st < 2), lead = people.sort((a, b) => H(a.x - p.x, a.y - p.y) - H(b.x - p.x, b.y - p.y))[0], down = s.players.filter((q) => q.st === 1 && q !== p).sort((a, b) => H(a.x - p.x, a.y - p.y) - H(b.x - p.x, b.y - p.y))[0];
  const helper = down && s.players.filter((q) => q.bot && q.st === 0).sort((a, b) => H(a.x - down.x, a.y - down.y) - H(b.x - down.x, b.y - down.y))[0] === p;
  if (p.st === 1) { if (aim) { p.a = Math.atan2(aim.y - p.y, aim.x - p.x); inp.f = 1; } return; }
  const task = sim.lv && sim.stepDef ? STEPS[sim.stepDef.type].goal(sim, sim.stepDef, s.st, p) : null; let stop = 1.2, hands = false;
  if (helper) { goal = down; stop = 1.3; if (H(down.x - p.x, down.y - p.y) < 1.9) { inp.u = 1; hands = true; } }
  else if (lead) { goal = lead; stop = 3.5 + (p.id.charCodeAt(p.id.length - 1) % 3); }
  else if (task) { goal = task; const d = H(task.x - p.x, task.y - p.y); if (task.shoot) { stop = task.far || 6; if (!foe && d < 13 && m.sees(p.x, p.y, task.x, task.y)) aim = task; } if (task.press && d < 1.9 * (task.press > 1 ? 2 : 1) && sim.tick % 12 === 0) inp.e++; if (task.hold && d < 2.2) { inp.u = 1; hands = true; } if (task.press === 4) stop = 3; }
  else if (!sim.lv) { goal = m.start; stop = 5; }
  if (aim) { const wob = Math.sin(s.t * 2.3 + p.x) * .1 + Math.sin(s.t * 5.1 + p.y) * .06; p.a = turn(p.a, Math.atan2(aim.y - p.y, aim.x - p.x) + wob, dt * 6); if (Math.abs(turn(0, Math.atan2(aim.y - p.y, aim.x - p.x) - p.a, 9)) < .22 && (s.t * .8 + p.id.charCodeAt(1) * .3) % 1 < .75) inp.f = 1; inp.ad = H(aim.x - p.x, aim.y - p.y); }
  if (close >= 3 && p.mc <= 0 && fd < 1.4) inp.m++; if (close >= 6 && p.nd > 0 && sim.R() < dt) inp.g++; if ((close >= 5 || (p.hp < 45 && close > 1) || s.z.some((z) => ZOMBIES[z.k].boss)) && p.ab <= 0) inp.b++; if (close >= 4 && p.ab2 <= 0 && p.ab > 0) inp.b2++;
  let vx = 0, vy = 0; if (goal) { const d = H(goal.x - p.x, goal.y - p.y); if (d > stop || (task && !lead && !m.sees(p.x, p.y, goal.x, goal.y))) { const f = m.walkable(p.x, p.y, goal.x, goal.y, PR) ? [(goal.x - p.x) / d, (goal.y - p.y) / d] : m.flow(sim.flood(goal), p.x, p.y); if (f) { vx = f[0]; vy = f[1]; } } }
  if (close) { const l = H(ax, ay) || 1, w = hands ? 0 : Math.min(task?.rush && !lead ? .8 : 1.7, l * .35); const go = hands ? 0 : task?.rush && !lead ? 1.5 : .85; vx = vx * go + ax / l * w; vy = vy * go + ay / l * w; } else if (hands) vx = vy = 0;
  const l = H(vx, vy); if (l > .12) { const v = playerSpeed(p, s.rally > 0) * Math.min(1, l) / l * dt; const ox = p.x, oy = p.y; m.move(p, vx * v, vy * v, PR); pushFromBus(p, s.bus); inp.mv = 1; if (H(p.x - ox, p.y - oy) < v * l * .2) { p.jam = (p.jam || 0) + dt; if (p.jam > .4) { const f = goal && m.flow(sim.flood(goal), p.x, p.y); if (f) m.move(p, f[0] * v, f[1] * v, PR); } } else p.jam = 0; if (!aim) p.a = turn(p.a, Math.atan2(vy, vx), dt * 7); }
}

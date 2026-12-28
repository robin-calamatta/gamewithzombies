// Computer players finish every level, with 1 and with 4 on the team.
import { Sim } from '../src/sim.js'; import { LEVELS } from '../src/levels.js'; import { TICK } from '../src/data.js';
const only = process.argv[2] ? [Number(process.argv[2])] : LEVELS.map((l) => l.n); let bad = 0;
for (const n of only) for (const crew of [1, 4]) { const res = []; for (const seed of [1, 2, 3]) {
  const sim = new Sim({ mode: 'campaign', level: n, diff: 'normal', seed: seed * 7919 }); for (let k = 0; k < crew; k++) sim.addPlayer({ id: 'b' + k, name: 'Bot ' + k, char: ['dutch', 'kit', 'sully', 'doc'][k], bot: true });
  const t0 = performance.now(); let max = 0; while (!sim.s.over && sim.s.t < 900) { sim.step(TICK); sim.events.length = 0; max = Math.max(max, sim.s.z.length); if (sim.tick % 300 === 0) sim.snap(); if (sim.s.players.some((p) => !isFinite(p.x)) || sim.s.z.some((z) => !isFinite(z.x))) throw new Error('NaN'); }
  const o = sim.s.over; res.push(`${o ? (o.win ? 'WIN ' : 'lost') : 'STUCK'} ${Math.round(sim.s.t)}s step ${sim.s.step + 1}/${LEVELS[n - 1].steps.length} kills ${sim.s.kills} downs ${sim.s.downs} max ${max} ${((performance.now() - t0) / sim.tick).toFixed(2)}ms`); if (!o) { bad++; const p = sim.s.players[0]; res.push(`at ${p.x.toFixed(1)},${p.y.toFixed(1)} st${p.st} left ${JSON.stringify(sim.s.st)}`); } }
  if (crew === 4 && !res.some((r) => r.startsWith('WIN'))) bad++; console.log(`L${n} x${crew}: ` + res.join(' | ')); }
if (bad) { console.log(bad + ' problems'); process.exit(1); }

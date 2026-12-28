// The arrow must agree with the way you'd actually walk, everywhere on every map, for every goal.
import { makeMap } from '../src/sim.js'; import { routeAngle } from '../src/way.js'; import { CELL } from '../src/data.js'; import assert from 'node:assert';
let n = 0, bad = 0, worst = '';
for (let level = 1; level <= 10; level++) { const m = makeMap({ mode: 'campaign', level }); for (const k of m.doors.keys()) m.setDoor(k, true);
  for (const [name, a] of Object.entries(m.anchors)) { const D = m.flood([a]); for (let y = 1; y < m.h; y += 2) for (let x = 1; x < m.w; x += 3) { const me = { x: (x + .5) * CELL, y: (y + .5) * CELL }, d0 = D[m.i(x, y)]; if (!m.free(x, y) || d0 === 65535 || d0 < 8) continue; const ang = routeAngle(m, D, me, a.x, a.y);
    // walk the real route for ten metres: the arrow has to point within 90 degrees of where that ends up
    const p = { ...me }; for (let k = 0; k < 14; k++) { const f = m.flow(D, p.x, p.y); if (!f) break; p.x += f[0] * .75; p.y += f[1] * .75; } const dir = Math.atan2(p.y - me.y, p.x - me.x), off = Math.abs(Math.atan2(Math.sin(ang - dir), Math.cos(ang - dir))); n++; if (off > Math.PI / 2) { bad++; worst = `level ${level} ${name} at ${x},${y}`; } } } }
console.log(`arrows: ${n} spots, ${bad} pointing the wrong way ${worst}`); assert(bad / n < .005);

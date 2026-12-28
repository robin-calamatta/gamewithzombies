// Which way an arrow points. If walking there is hardly longer than going straight, point straight at it.
// If something big is in the way, point at the furthest spot on the walking route you can already see.
import { CELL } from './data.js';
export function routeAngle(map, D, me, x, y) {
  const straight = Math.atan2(y - me.y, x - me.x), steps = D[map.i(Math.floor(me.x / CELL), Math.floor(me.y / CELL))], direct = Math.abs(x - me.x) + Math.abs(y - me.y);
  if (steps === 65535 || steps * CELL <= direct * 1.12 + 5) return straight;
  const p = { x: me.x, y: me.y }; let tx = x, ty = y, any = false;
  for (let k = 0; k < 60; k++) { const f = map.flow(D, p.x, p.y); if (!f) break; p.x += f[0] * .75; p.y += f[1] * .75; if (map.sees(me.x, me.y, p.x, p.y)) { tx = p.x; ty = p.y; any = true; } else if (k > 6) break; }
  return any ? Math.atan2(ty - me.y, tx - me.x) : straight;
}

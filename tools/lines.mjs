import { LEVELS } from '../src/levels.js'; import { BARKS, EXTRA } from '../src/barks.js';
const out = [...EXTRA]; for (const l of LEVELS) { out.push(...l.intro); for (const s of l.steps) out.push(...(s.say || [])); } for (const c in BARKS) for (const k in BARKS[c]) for (const t of BARKS[c][k]) out.push([c, t]); console.log(JSON.stringify(out));

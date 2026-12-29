// One small picture per perk, so you can tell at a glance what somebody has.
import { PERKS } from './data.js';
const DRAW = {
  gut: '<path d="M12 21C5 15.5 2.5 12 2.5 8.4 2.5 5.4 4.8 3.5 7.3 3.5c2 0 3.700 1 4.700 2.900 1-1.900 2.700-2.900 4.700-2.900 2.500 0 4.800 1.900 4.800 4.900C21.500 12 19 15.500 12 21z"/><path d="M12 8v7M8.500 11.500h7" stroke="var(--c)" stroke-width="2.600"/>',
  hands: '<path d="M4 9.500A8.500 8.500 0 0 1 19 7l2.500-2v7h-7l2.300-2.300A5.500 5.500 0 0 0 7 10.500z"/><path d="M20 14.500A8.500 8.500 0 0 1 5 17l-2.500 2v-7h7l-2.300 2.300a5.500 5.500 0 0 0 9.800-.800z"/>',
  samaritan: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
  wind: '<path d="M9 3h5v9l6.500 3.500c1 .600 1.500 1.500 1.500 2.700V20H8z"/><path d="M1.500 7H6M1.500 11.500H6M1.500 16H6" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/>',
  tap: '<path d="M4.500 21V9.500C4.500 6 6 3.500 7.500 2.500 9 3.500 10.500 6 10.500 9.500V21zM13.500 21V9.500c0-3.500 1.500-6 3-7 1.500 1 3 3.500 3 7V21z"/><path d="M4 17.500h7M13 17.500h7" stroke="var(--c)" stroke-width="1.600"/>',
  mule: '<path d="M8 6V5c0-2 1.500-3 4-3s4 1 4 3v1h1.500C19.500 6 21 7.500 21 9.500V21H3V9.500C3 7.500 4.500 6 6.500 6zm2 0h4V5c0-.700-.700-1.200-2-1.200S10 4.300 10 5z"/><path d="M7 13h10v4.500H7z" fill="none" stroke="var(--c)" stroke-width="1.800"/>',
  dead: '<circle cx="12" cy="12" r="7.500" fill="none" stroke="currentColor" stroke-width="2.400"/><path d="M12 1.500v6M12 16.500v6M1.500 12h6M16.500 12h6" stroke="currentColor" stroke-width="2.400"/><circle cx="12" cy="12" r="2"/>',
  scav: '<path d="M3 8.500 12 4l9 4.500v9L12 22l-9-4.500z"/><path d="m3.500 9 8.500 4.200L20.500 9M12 13.200V21" fill="none" stroke="var(--c)" stroke-width="1.800"/>',
  boots: '<path d="M12 1.500 14.300 7l5.200-2.500-1.800 5.500 5.300 1.500-5 3 3 5-5.800-1.200L12 23l-3.200-4.700L3 19.500l3-5-5-3L6.300 10 4.500 4.500 9.700 7z"/><path d="M8.500 12.200 11 14.700l4.700-5" fill="none" stroke="var(--c)" stroke-width="2.400"/>',
};
export const icon = (k, c = '') => `<svg class="pi ${c}" viewBox="0 0 24 24" style="--c:${PERKS[k].color}" role="img" aria-label="${PERKS[k].name}"><g fill="currentColor">${DRAW[k]}</g></svg>`;
export const icons = (list, c) => (list.length ? `<div class="pks">${list.map((k) => icon(k, c)).join('')}</div>` : '');
export const explain = (k) => `<div class="pex">${icon(k)}<span><b>${PERKS[k].name}</b><small>${PERKS[k].about}</small></span></div>`;

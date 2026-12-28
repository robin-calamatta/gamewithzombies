// Every number worth tuning lives here: characters, guns, perks, zombies.

export const CELL = 1.5;            // metres per map square
export const TICK = 1 / 30;         // the simulation runs 30 times a second
export const MAX_PLAYERS = 4;
export const BLEED_OUT = 30;        // seconds a downed player has
export const REVIVE_TIME = 4;
export const COLORS = ['#ffc21a', '#ff5b8a', '#57d6ff', '#7ee06a'];

export const CHARS = {
  dutch: { name: 'Dutch', role: 'The Driver', color: '#ffc21a', ability: 'Turret', about: 'Drops a turret that shoots for 14 seconds.', cool: 45 },
  kit: { name: 'Kit', role: 'The Cheerleader', color: '#ff5b8a', ability: 'Rally', about: 'The whole team moves, shoots and reloads faster for 8 seconds.', cool: 40 },
  sully: { name: 'Sully', role: 'The Sword Guy', color: '#57d6ff', ability: 'Whirlwind', about: 'Three seconds of spinning blade. Nothing can grab him.', cool: 28 },
  doc: { name: 'Doc Imani', role: 'The Medic', color: '#7ee06a', ability: 'Healing field', about: 'Heals everyone inside, and revives go twice as fast.', cool: 38 },
};
export const CHAR_IDS = Object.keys(CHARS);

// rate = seconds between shots, spread in radians, push = knockback
export const GUNS = {
  pistol: { name: 'Service Pistol', dmg: 27, rate: .19, mag: 12, pool: Infinity, reload: 1.1, range: 22, spread: .025, push: .6, snd: 'pistol', len: .34 },
  revolver: { name: 'Judge Revolver', dmg: 95, rate: .42, mag: 6, pool: 72, reload: 1.9, range: 26, spread: .012, pierce: 1, push: 2, snd: 'revolver', len: .42, cost: 900 },
  compact: { name: 'Compact SMG', dmg: 23, rate: .085, mag: 28, pool: 252, reload: 1.5, range: 18, spread: .07, push: .5, snd: 'smg', len: .46, cost: 1000 },
  drum: { name: 'Drum Gun', dmg: 25, rate: .095, mag: 60, pool: 300, reload: 2.6, range: 19, spread: .085, push: .6, snd: 'smg2', len: .62, cost: 1600 },
  pump: { name: 'Pump Shotgun', dmg: 26, rate: .72, mag: 7, pool: 63, reload: 2.2, range: 12, spread: .19, pellets: 8, pierce: 1, push: 5, snd: 'pump', len: .7, cost: 1200 },
  double: { name: 'Double Barrel', dmg: 42, rate: .28, mag: 2, pool: 60, reload: 1.5, range: 10, spread: .27, pellets: 9, pierce: 1, push: 8, snd: 'double', len: .6, cost: 1100 },
  carbine: { name: 'Carbine', dmg: 36, rate: .115, mag: 30, pool: 240, reload: 1.8, range: 26, spread: .035, push: .8, snd: 'rifle', len: .74, cost: 1800 },
  hunting: { name: 'Hunting Rifle', dmg: 210, rate: .85, mag: 5, pool: 60, reload: 2.1, range: 38, spread: .004, pierce: 5, push: 6, snd: 'sniper', len: .95, cost: 1500 },
  lmg: { name: 'Light Machine Gun', dmg: 40, rate: .09, mag: 100, pool: 300, reload: 4.2, range: 26, spread: .06, pierce: 1, push: 1, slow: .85, snd: 'lmg', len: .95, cost: 3000 },
  thumper: { name: 'Grenade Launcher', dmg: 230, rate: .8, mag: 6, pool: 36, reload: 3, range: 20, spread: .02, lob: 'grenade', push: 0, snd: 'thump', len: .6, box: 1 },
  arc: { name: 'Arc Caster', dmg: 150, rate: .55, mag: 14, pool: 84, reload: 2.4, range: 15, spread: .05, chain: 6, push: 0, snd: 'arc', len: .75, box: 1, wonder: 1 },
};
export const GUN_IDS = Object.keys(GUNS);
export const TIER_NAMES = ['', 'Mk II', 'Mk III', 'Mk IV'];
export const tierDamage = (t) => 1 + t * 1.1;
export const tierMag = (t) => 1 + t * .35;
export const UPGRADE_COST = [2500, 5000, 9000];

export const PERKS = {
  gut: { name: 'Iron Gut', about: 'Two thirds more health', color: '#ff4b3a', cost: 2500 },
  hands: { name: 'Quick Hands', about: 'Reload twice as fast', color: '#7ee06a', cost: 2000 },
  samaritan: { name: 'Good Samaritan', about: 'Revive twice as fast. Alone, get back up by yourself', color: '#57d6ff', cost: 1500 },
  wind: { name: 'Second Wind', about: 'Move a fifth faster', color: '#ffc21a', cost: 1500 },
  tap: { name: 'Double Tap', about: 'Shoot a third faster', color: '#ff8a2b', cost: 2000 },
  mule: { name: 'Pack Mule', about: 'Carry a third gun', color: '#c58bff', cost: 3000 },
};
export const PERK_IDS = Object.keys(PERKS);

// st numbers are shared with the renderer: 0 idle, 1 chase, 2 attack, 3 stagger, 4 special, 5 at a window
export const ZOMBIES = [
  { id: 'walker', hp: 75, speed: 2.05, r: .42, dmg: 22, reach: .95, pts: 60, size: 1 },
  { id: 'runner', hp: 65, speed: 4.5, r: .4, dmg: 18, reach: .95, pts: 70, size: .97 },
  { id: 'crawler', hp: 45, speed: 1.5, r: .4, dmg: 16, reach: .85, pts: 60, size: 1 },
  { id: 'hound', hp: 48, speed: 6, r: .38, dmg: 15, reach: .9, pts: 70, size: 1 },
  { id: 'brute', hp: 850, speed: 1.9, r: .75, dmg: 45, reach: 1.5, pts: 300, size: 1.65, heavy: 1 },
  { id: 'bloater', hp: 170, speed: 1.4, r: .6, dmg: 12, reach: .9, pts: 90, size: 1.2 },
  { id: 'spitter', hp: 90, speed: 2, r: .42, dmg: 14, reach: .9, pts: 90, size: 1.08 },
  { id: 'green', hp: 9000, speed: 2.3, r: 1.25, dmg: 55, reach: 2.4, pts: 2500, size: 3, heavy: 1, boss: 1, name: 'Big Green' },
];
export const Z = Object.fromEntries(ZOMBIES.map((z, i) => [z.id, i]));

export const DROPS = {
  insta: { name: 'Instant Kill', color: '#ff4b3a', time: 20 },
  double: { name: 'Double Points', color: '#ffc21a', time: 25 },
  ammo: { name: 'Max Ammo', color: '#7ee06a' },
  nuke: { name: 'Bomb', color: '#ff8a2b' },
  repair: { name: 'Full Repair', color: '#57d6ff' },
  triple: { name: 'Triple Shot', color: '#c58bff', time: 20 },
};

export const DIFFS = {
  easy: { name: 'Easy', hp: .8, dmg: .6, rate: .8 },
  normal: { name: 'Normal', hp: 1, dmg: 1, rate: 1 },
  nightmare: { name: 'Nightmare', hp: 1.35, dmg: 1.5, rate: 1.3 },
};

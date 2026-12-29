// Every number worth tuning lives here: characters, guns, perks, zombies.

export const CELL = 1.5;            // metres per map square
export const TICK = 1 / 30;         // the simulation runs 30 times a second
export const MAX_PLAYERS = 4;
export const BLEED_OUT = 30;        // seconds a downed player has
export const REVIVE_TIME = 4;
export const COLORS = ['#ffc21a', '#ff5b8a', '#57d6ff', '#7ee06a'];

/* Twenty people. hp and sp are multipliers, trait is always on, moves are the two specials.
   unlock: how you get them (nothing = from the start). Levels only ever add a little, see levelBonus. */
const C = (name, role, color, hp, sp, trait, m1, m2, unlock) => ({ name, role, color, hp, sp, trait, moves: [m1, m2], unlock });
export const CHARS = {
  dutch: C('Dutch', 'The Driver', '#ffc21a', 1.05, 1, 'fix', ['turret', 'Turret', 38], ['wave', 'Bus Horn', 18]),
  kit: C('Kit', 'The Cheerleader', '#ff5b8a', .95, 1.06, 'quick', ['rally', 'Rally', 36], ['slam', 'High Kick', 16]),
  sully: C('Sully', 'The Sword Guy', '#57d6ff', 1.05, 1.02, 'melee', ['whirl', 'Whirlwind', 26], ['strike', 'Dash Slash', 12]),
  doc: C('Doc Imani', 'The Medic', '#7ee06a', .95, 1, 'medic', ['heal', 'Healing Field', 32], ['pulse', 'Adrenaline Shot', 60]),
  moose: C('Moose', 'The Goalie', '#e2574c', 1.45, .9, 'armor', ['taunt', 'Come Get Me', 28], ['slam', 'Body Check', 16], { level: 1 }),
  wren: C('Wren', 'The Hunter', '#a9b84a', .85, 1.05, 'crit', ['eye', 'Deadeye', 30], ['cloak', 'Go Quiet', 30], { level: 2 }),
  pip: C('Pip', 'The Birthday Clown', '#ff8ad8', .95, 1.02, 'nade', ['decoy', 'Party Box', 24], ['smoke', 'Confetti', 26], { level: 3 }),
  nan: C('Nan', 'The Retired Firefighter', '#ff7a3c', 1.1, .95, 'blast', ['freeze', 'Extinguisher', 24], ['wave', 'Fire Hose', 16], { level: 4 }),
  rook: C('Rook', 'The Night Guard', '#7f8cff', 1.2, .95, 'armor', ['dome', 'Riot Shield', 34], ['shock', 'Taser', 16], { level: 5 }),
  vera: C('Vera', 'The Electrician', '#ffe14a', .95, 1, 'fix', ['shock', 'Short Circuit', 18], ['drone', 'Drone', 36], { level: 6 }),
  echo: C('Echo', 'The DJ', '#c06bff', .95, 1.03, 'quick', ['wave', 'Drop the Bass', 15], ['pull', 'Feedback Loop', 32], { level: 7 }),
  abel: C('Abel', 'The Radio Man', '#b9a6d8', .9, .96, 'steady', ['drone', 'Old Reliable', 34], ['barrage', 'Call It In', 40], { level: 8 }),
  hattie: C('Hattie', 'The Miner', '#d79a4a', 1.15, .95, 'blast', ['mines', 'Blasting Caps', 24], ['slam', 'Pickaxe Drop', 16], { level: 9 }),
  quill: C('Professor Quill', 'The Scientist', '#6fe0c8', .85, 1, 'steady', ['pull', 'Tiny Black Hole', 34], ['freeze', 'Liquid Nitrogen', 26], { level: 10 }),
  lou: C('Big Lou', 'The Butcher', '#d8433a', 1.25, .93, 'melee', ['siphon', 'Blood Rush', 30], ['strike', 'Cleaver Charge', 14], { kills: 500 }),
  basil: C('Basil', 'The Chef', '#f3f0e4', 1, 1, 'scav', ['fire', 'Grease Fire', 24], ['saw', 'Frying Pan', 11], { round: 5 }),
  ray: C('Ray and Biscuit', 'The Dog Walker', '#c98a55', 1, 1.03, 'luck', ['dog', 'Good Boy', 34], ['ammo', 'Treat Bag', 45], { side: 3 }),
  sarge: C('Sarge', 'The Quartermaster', '#7c8f55', 1.1, .97, 'scav', ['ammo', 'Resupply', 42], ['barrage', 'Mortar Strike', 38], { round: 10 }),
  miko: C('Miko', 'The Courier', '#35e0ff', .85, 1.1, 'quick', ['adren', 'Red Light Run', 26], ['strike', 'Drive-by', 12], { stars: 18 }),
  little: C('Little Green', 'Half Zombie, All Heart', '#9ad04a', 1.3, .95, 'melee', ['taunt', 'Family Meeting', 28], ['siphon', 'Snack Time', 32], { boss: 1 }),
};
export const TRAITS = { fix: 'Opens, repairs and fits things a third faster', quick: 'Dashes recharge faster', melee: 'Hits 40% harder up close', medic: 'Revives 30% faster', armor: 'Takes 12% less damage', crit: 'More critical hits', nade: 'Carries two more grenades', blast: 'Half damage from blasts and acid', steady: 'Shoots a quarter straighter', scav: 'Gets more from ammo boxes', luck: 'Zombies drop more' };
export const MOVES = {
  turret: 'Drops a turret that shoots by itself.', rally: 'The whole team moves, shoots and reloads faster.', whirl: 'Spin with a blade out.', heal: 'A circle that heals, and doubles revive speed.', taunt: 'Every zombie nearby goes for you, and you take far less damage.', eye: 'Every shot is a critical hit and goes through.', decoy: 'Zombies chase it. Then it goes off.', freeze: 'Freezes everything in front of you.',
  wave: 'Blows everything in front of you off its feet.', slam: 'Knocks back everything around you.', strike: 'Dash through a line of zombies, cutting as you go.', pulse: 'Heals the team at once, and picks up anyone down close by.', cloak: 'Zombies lose sight of you.', smoke: 'Zombies inside crawl and miss.', dome: 'A dome that stops most damage inside it.', shock: 'Lightning jumps through everything close.', drone: 'Follows you and shoots.', pull: 'Drags zombies into one spot.', barrage: 'Shells land where you aim.', mines: 'Three mines around your feet.', siphon: 'Damage you do heals you.', fire: 'Sets the ground on fire.', saw: 'Bounces from zombie to zombie.', dog: 'A dog that hunts for you.', ammo: 'Ammo and a grenade for everybody.', adren: 'You run and shoot much faster.',
};
export const MAX_LEVEL = 10;
export const xpFor = (lv) => 120 + lv * 90;                      // from this level to the next
export const levelBonus = (lv) => 1 + (Math.max(1, Math.min(MAX_LEVEL, lv)) - 1) * .01; // health and damage: 9% at most
// level 3: pick which of the two moves gets stronger. Level 8: both.
export const sharp = (lv, pick, n) => (lv >= 8 || (lv >= 3 && pick === n) ? 1.3 : 1);
export const unlockText = (u) => !u ? '' : u.level ? `Finish level ${u.level}` : u.kills ? `${u.kills} kills in total` : u.round ? `Reach round ${u.round} in survival` : u.side ? `Do ${u.side} side jobs` : u.stars ? `Earn ${u.stars} stars` : 'Beat Big Green on Nightmare';
export const isOpen = (id, prog) => { const u = CHARS[id]?.unlock; if (!u) return !!CHARS[id]; const d = prog.done || {}; return u.level ? !!d[u.level] : u.kills ? (prog.kills || 0) >= u.kills : u.round ? (prog.best || 0) >= u.round : u.side ? Object.keys(prog.side || {}).length >= u.side : u.stars ? Object.values(d).reduce((a, b) => a + b, 0) >= u.stars : !!prog.nightmare; };
export const CHAR_IDS = Object.keys(CHARS);

// rate = seconds between shots, spread in radians, push = knockback
export const GUNS = {
  pistol: { name: 'Service Pistol', dmg: 27, rate: .19, mag: 12, pool: Infinity, reload: 1.1, range: 22, spread: .025, push: .6, snd: 'pistol', len: .34 },
  revolver: { name: 'Judge Revolver', dmg: 95, rate: .42, mag: 6, pool: 42, reload: 1.9, range: 26, spread: .012, pierce: 1, push: 2, snd: 'revolver', len: .42, cost: 900 },
  compact: { name: 'Compact SMG', dmg: 23, rate: .085, mag: 28, pool: 140, reload: 1.5, range: 18, spread: .07, push: .5, snd: 'smg', len: .46, cost: 1000 },
  drum: { name: 'Drum Gun', dmg: 25, rate: .095, mag: 60, pool: 180, reload: 2.6, range: 19, spread: .085, push: .6, snd: 'smg2', len: .62, cost: 1600 },
  pump: { name: 'Pump Shotgun', dmg: 26, rate: .72, mag: 7, pool: 35, reload: 2.2, range: 12, spread: .19, pellets: 8, pierce: 1, push: 5, snd: 'pump', len: .7, cost: 1200 },
  double: { name: 'Double Barrel', dmg: 42, rate: .28, mag: 2, pool: 32, reload: 1.5, range: 10, spread: .27, pellets: 9, pierce: 1, push: 8, snd: 'double', len: .6, cost: 1100 },
  carbine: { name: 'Carbine', dmg: 36, rate: .115, mag: 30, pool: 150, reload: 1.8, range: 26, spread: .035, push: .8, snd: 'rifle', len: .74, cost: 1800 },
  hunting: { name: 'Hunting Rifle', dmg: 210, rate: .85, mag: 5, pool: 35, reload: 2.1, range: 38, spread: .004, pierce: 5, push: 6, snd: 'sniper', len: .95, cost: 1500 },
  lmg: { name: 'Light Machine Gun', dmg: 40, rate: .09, mag: 100, pool: 200, reload: 4.2, range: 26, spread: .06, pierce: 1, push: 1, slow: .85, snd: 'lmg', len: .95, cost: 3000 },
  whisper: { name: 'Whisper', dmg: 33, rate: .1, mag: 32, pool: 160, reload: 1.5, range: 20, spread: .045, push: .5, quiet: 1, snd: 'hush', len: .66, cost: 1700 },
  auto: { name: 'Auto Shotgun', dmg: 23, rate: .26, mag: 10, pool: 50, reload: 2.6, range: 12, spread: .2, pellets: 8, pierce: 1, push: 4, snd: 'auto', len: .78, cost: 2400 },
  battle: { name: 'Battle Rifle', dmg: 88, rate: .22, mag: 20, pool: 80, reload: 2, range: 32, spread: .015, pierce: 2, push: 2.5, snd: 'battle', len: .86, cost: 2600 },
  flame: { name: 'Flamethrower', dmg: 15, rate: .075, mag: 90, pool: 270, reload: 3, range: 7.2, spread: 0, flame: 1, push: 0, slow: .9, snd: 'flame', len: .8, box: 1 },
  thumper: { name: 'Grenade Launcher', dmg: 230, rate: .8, mag: 6, pool: 18, reload: 3, range: 20, spread: .02, lob: 'grenade', push: 0, snd: 'thump', len: .6, box: 1 },
  arc: { name: 'Arc Caster', dmg: 150, rate: .55, mag: 14, pool: 42, reload: 2.4, range: 15, spread: .05, chain: 6, push: 0, snd: 'arc', len: .75, box: 1, wonder: 1 },
};
// what each campaign level has on its walls, and from which level the mystery box can hold a gun
export const WALLS = { 1: ['compact', 'pump'], 2: ['compact', 'double', 'pump'], 3: ['compact', 'revolver', 'pump'], 4: ['drum', 'pump', 'compact'], 5: ['drum', 'double', 'carbine'], 6: ['carbine', 'pump', 'drum'], 7: ['carbine', 'drum', 'pump'], 8: ['carbine', 'hunting', 'drum'], 9: ['lmg', 'carbine', 'pump'], 10: ['lmg', 'carbine', 'drum'],
  11: ['carbine', 'pump', 'lmg'], 12: ['carbine', 'whisper', 'pump'], 13: ['auto', 'lmg', 'whisper'], 14: ['auto', 'carbine', 'whisper'], 15: ['lmg', 'auto', 'carbine'], 16: ['whisper', 'battle', 'auto'], 17: ['battle', 'auto', 'lmg'], 18: ['battle', 'lmg', 'whisper'], 19: ['auto', 'battle', 'lmg'], 20: ['battle', 'lmg', 'auto'] };
export const BOX_FROM = { compact: 1, pump: 1, double: 1, revolver: 1, drum: 2, carbine: 3, hunting: 4, arc: 4, thumper: 5, lmg: 6, whisper: 11, auto: 13, battle: 15, flame: 17 };
export const killPay = (level) => (level > 5 ? .24 : .35); // share of a zombie's points paid in cash on campaign levels
export const AMMO_PICKUP = .18; // how much of a full load one ammo pickup gives
export const BOX_COST = 950, START_MONEY = 500;
export const lateMoney = (level) => (level > 1 ? Math.min(5500, START_MONEY + 250 * (level - 1) + Math.max(0, level - 10) * 150) : START_MONEY); // for somebody who joins without having played the level before
export const ammoCost = (g, tier) => Math.round((g.cost || 2400) * (tier ? .6 : .3) / 50) * 50;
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
  dead: { name: 'Deadeye', about: 'More critical hits, and they hit harder', color: '#e8ff5a', cost: 2500 },
  scav: { name: 'Scavenger', about: 'Ammo pickups hold more than half again', color: '#c98a55', cost: 1500 },
  boots: { name: 'Blast Boots', about: 'Explosions can\'t hurt you', color: '#8a9ab0', cost: 2000 },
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
  { id: 'green', hp: 12000, speed: 2.3, r: 1.25, dmg: 55, reach: 2.4, pts: 2500, size: 3, heavy: 1, boss: 1, name: 'Big Green' },
  { id: 'elf', hp: 42, speed: 5.1, r: .32, dmg: 13, reach: .85, pts: 60, size: .7 },
  { id: 'guard', hp: 150, speed: 1.95, r: .46, dmg: 24, reach: 1, pts: 120, size: 1.08 },
  { id: 'screamer', hp: 230, speed: 2.7, r: .42, dmg: 18, reach: .95, pts: 150, size: 1.12 },
  { id: 'santa', hp: 46000, speed: 2.35, r: 1.2, dmg: 60, reach: 2.4, pts: 4000, size: 2.7, heavy: 1, boss: 1, name: 'The Mall Santa' },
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

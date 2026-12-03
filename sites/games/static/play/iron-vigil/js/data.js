// ---------- Constants & game data ----------
const W = 24, H = 18, TS = 32;          // map size in tiles, tile size in px
const T = { FLOOR: 0, WALL: 1, LOW: 2, TREE: 3 };
const COVER = { 0: 0, 1: 40, 2: 20, 3: 40 }; // defence bonus a tile gives when adjacent
const VISION = 11;
const SAVE_KEY = 'ironVigil.save.v1';
const HIRE_COST = 75;
const SQUAD_SIZE = 4;

const DIRS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIRS8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

const RANKS = [
  { name: 'Rookie', short: 'RKE', xp: 0 },
  { name: 'Private', short: 'PVT', xp: 3 },
  { name: 'Corporal', short: 'CPL', xp: 8 },
  { name: 'Sergeant', short: 'SGT', xp: 15 },
  { name: 'Lieutenant', short: 'LT', xp: 25 },
  { name: 'Captain', short: 'CPT', xp: 40 },
  { name: 'Major', short: 'MAJ', xp: 60 },
  { name: 'Colonel', short: 'COL', xp: 90 },
];

const FIRST_NAMES = ['Ana', 'Bo', 'Cass', 'Dmitri', 'Eli', 'Fen', 'Grace', 'Hiro', 'Ines', 'Jonah', 'Kira', 'Luca',
  'Mara', 'Nico', 'Oona', 'Pax', 'Quinn', 'Rosa', 'Sol', 'Tamsin', 'Uri', 'Vera', 'Wes', 'Yara', 'Zed'];
const LAST_NAMES = ['Abara', 'Brandt', 'Castillo', 'Dorn', 'Eklund', 'Falk', 'Grieve', 'Hale', 'Ivers', 'Jansen',
  'Kovac', 'Lund', 'Mercer', 'Novak', 'Okafor', 'Price', 'Quill', 'Reyes', 'Sato', 'Teague', 'Ulm', 'Voss',
  'Ward', 'Yeun', 'Zelenko'];

const ENEMIES = {
  grunt:   { name: 'Grunt',   letter: 'G', hp: 4, aim: 62, mobility: 6, dmg: [2, 4], ammo: 3, weapon: 'rifle',   color: '#d9534f', ideal: [4, 8], aggro: 1 },
  skitter: { name: 'Skitter', letter: 'S', hp: 3, aim: 55, mobility: 9, dmg: [1, 3], ammo: 3, weapon: 'carbine', color: '#e8a33d', ideal: [2, 5], aggro: 2 },
  hulk:    { name: 'Hulk',    letter: 'H', hp: 9, aim: 50, mobility: 5, dmg: [3, 6], ammo: 2, weapon: 'shotgun', color: '#a04ad9', ideal: [1, 4], aggro: 1.5 },
  // Chapter 2
  warden:  { name: 'Warden',  letter: 'W', hp: 5, aim: 68, mobility: 4, dmg: [3, 5], ammo: 2, weapon: 'marksman', color: '#4fc3c7', ideal: [8, 13], aggro: 0.8, vision: 14 },
  spitter: { name: 'Spitter', letter: 'P', hp: 4, aim: 55, mobility: 6, dmg: [1, 3], ammo: 3, weapon: 'carbine', color: '#7bd35a', ideal: [4, 7], aggro: 1.2, acid: true },
  overseer:{ name: 'Overseer', letter: 'O', hp: 16, aim: 70, mobility: 5, dmg: [4, 6], ammo: 4, weapon: 'rifle', color: '#e8c547', ideal: [5, 9], aggro: 1, boss: true },
  bulwark: { name: 'Bulwark', letter: 'B', hp: 6, aim: 60, mobility: 5, dmg: [3, 4], ammo: 3, weapon: 'rifle',   color: '#8fa3b8', ideal: [3, 7], aggro: 1.3, armor: 1 },
  mortar:  { name: 'Mortar',  letter: 'M', hp: 5, aim: 50, mobility: 4, dmg: [2, 3], ammo: 2, weapon: 'carbine', color: '#c9874f', ideal: [9, 14], aggro: 0.6, mortar: true },
  hierarch:{ name: 'Hierarch', letter: 'X', hp: 22, aim: 75, mobility: 5, dmg: [4, 7], ammo: 4, weapon: 'rifle', color: '#ff5fa2', ideal: [5, 9], aggro: 1, boss: true, armor: 1,
             calls: ['bulwark', 'grunt', 'skitter'] },
  // Chapters 5–6
  juggernaut:{ name: 'Juggernaut', letter: 'J', hp: 10, aim: 58, mobility: 4, dmg: [4, 6], ammo: 3, weapon: 'rifle', color: '#9fb4ff', ideal: [3, 7], aggro: 1.2, armor: 2 },
  sovereign: { name: 'Sovereign', letter: 'V', hp: 28, aim: 78, mobility: 5, dmg: [5, 7], ammo: 4, weapon: 'rifle', color: '#ff3b3b', ideal: [5, 9], aggro: 1, boss: true, armor: 2,
             calls: ['juggernaut', 'bulwark', 'skitter'] },
};
const ENEMY_INFO = {
  grunt: 'Standard trooper with a rifle. Takes cover and trades fire at mid range. Dangerous in numbers, manageable alone.',
  skitter: 'Fast and fragile scout. Rushes around your flanks to catch soldiers without cover. Kill it before it gets an angle.',
  hulk: 'Huge, slow brute with a shotgun. Soaks up a lot of damage and hits very hard up close. Keep your distance, suppress it, or blow it up.',
  warden: 'Marksman with 14 sight. Can shoot you from beyond your own vision, but reveals itself with a muzzle flash when it fires.',
  spitter: 'Lobs acid at groups of soldiers: 2 damage in a 3×3 area, ignoring cover. Spread out!',
  overseer: 'Enemy commander. Tough, accurate, and calls in reinforcements once wounded to half health.',
  bulwark: 'Armoured shock trooper. Armour 1: every bullet does 1 less damage (minimum 1). Explosions shred the armour for good.',
  mortar: 'Artillery. Marks a 3×3 area near any soldier its allies can see; the shell lands at the start of the next enemy turn. Move out of the red zone, or kill the Mortar to cancel the strike.',
  hierarch: 'Supreme commander. Armoured, very tough and deadly accurate. Calls in a Bulwark squad when wounded to half health.',
  juggernaut: 'Walking tank. Armour 2: every bullet does 2 less damage (minimum 1). Slow, but hits hard. Explosions shred the armour; until then, crits and big hits are your friends.',
  sovereign: 'The mind behind the invasion. Armour 2, huge health, deadly aim. Calls in a Juggernaut squad when wounded to half health.',
};
const ACID = { range: 7, radius: 1.5, dmg: 2, cooldown: 2 };
const MORTAR = { range: 14, dmg: 4, cooldown: 3 }; // 3×3 area, lands next enemy turn
const NIGHT_SIGHT = 4; // night missions: everyone's sight is reduced by this much (min 5)

// Weapons: rangeMod(distance) adds/subtracts aim. range = max firing distance.
const WEAPONS = {
  rifle:   { name: 'Assault Rifle', dmg: [3, 5], ammo: 4, range: 11, crit: 0,
             rangeMod: d => d <= 3 ? 15 : d > 9 ? -Math.round((d - 9) * 4) : 0 },
  sniper:  { name: 'Sniper Rifle',  dmg: [4, 6], ammo: 3, range: 20, crit: 10,
             rangeMod: d => d <= 3 ? -20 : d >= 7 ? 10 : 0 },
  shotgun: { name: 'Shotgun',       dmg: [4, 7], ammo: 2, range: 7,  crit: 15,
             rangeMod: d => d <= 2 ? 30 : d <= 4 ? 15 : -Math.round((d - 4) * 10) },
  lmg:     { name: 'Machine Gun',   dmg: [4, 6], ammo: 3, range: 11, crit: 0,
             rangeMod: d => d <= 3 ? 5 : d > 8 ? -Math.round((d - 8) * 4) : 0 },
  carbine: { name: 'Carbine',       dmg: [2, 4], ammo: 3, range: 10, crit: 0,
             rangeMod: d => d <= 3 ? 10 : d > 8 ? -Math.round((d - 8) * 4) : 0 },
  marksman:{ name: 'Marksman Rifle', dmg: [3, 5], ammo: 2, range: 14, crit: 5,
             rangeMod: d => d <= 3 ? -15 : d >= 8 ? 5 : 0 },
};

// Soldier classes: stat modifiers are applied on top of the soldier's personal stats at deployment.
const CLASSES = {
  rifleman: {
    name: 'Rifleman', letter: 'R', weapon: 'rifle', hp: 1, aim: 0, mobility: 6, vision: 11,
    role: 'Reliable all-rounder.',
    perk: 'Fire & Move: firing as the first action costs only 1 AP. You can then move to cover, but not fire again.',
  },
  sniper: {
    name: 'Sniper', letter: 'S', weapon: 'sniper', hp: -1, aim: 5, mobility: 5, vision: 14,
    role: 'Long range killer, fragile and static.',
    perk: 'Squadsight: can shoot any enemy the squad sees, given a clear line of fire. Must not move before firing (needs 2 AP). Weak up close.',
  },
  breacher: {
    name: 'Breacher', letter: 'B', weapon: 'shotgun', hp: 1, aim: 0, mobility: 8, vision: 11,
    role: 'Fast close-quarters assault.',
    perk: 'Point Blank: big aim bonus within 4 tiles and +15% crit, but accuracy collapses beyond 5 tiles (max 7).',
  },
  heavy: {
    name: 'Heavy', letter: 'H', weapon: 'lmg', hp: 2, aim: -5, mobility: 4, vision: 11,
    role: 'Tough, hard-hitting, slow.',
    perk: 'Suppression (2 ammo): pin a target. It gets −25 aim, and the Heavy fires on it if it moves.',
  },
  demo: {
    name: 'Demolitions', letter: 'D', weapon: 'carbine', hp: 0, aim: 0, mobility: 6, vision: 11, grenades: 2,
    role: 'Area damage and cover removal.',
    perk: 'Frag Grenade (2/mission): 2–4 damage to everything in a 3×3 blast. Ignores cover, never misses, destroys low walls. Can hurt your own troops.',
  },
  medic: {
    name: 'Medic', letter: 'M', weapon: 'carbine', hp: 0, aim: 0, mobility: 6, vision: 11, medkits: 2,
    role: 'Keeps the squad fighting.',
    perk: 'Medkit (2/mission, 1 AP): heal yourself or an adjacent soldier for 4 HP and clear suppression. '
      + 'Triage: if the Medic survives, every wounded soldier is out one mission less.',
  },
};
const MEDKIT_HEAL = 4;
const CLASS_KEYS = Object.keys(CLASSES);

// ---------- Progression ----------
// Everyone starts as a Rifleman. Each victory unlocks the next specialist class.
const UNLOCK_ORDER = ['sniper', 'breacher', 'heavy', 'demo', 'medic']; // medic: unlocked by winning mission 5, featured in mission 6
const TRAIN_COST = 60;          // retrain a soldier into another unlocked class
const VARIETY_BONUS = 15;       // credits per distinct class beyond the first, on victory
const SPECIALIST_BONUS = 60;    // featured class deployed and survives
const COMBINED_ARMS_MIN = 3;    // distinct classes needed for the aim bonus
const COMBINED_ARMS_AIM = 5;

// Class-wide upgrades bought in the Armory. Tiers must be bought in order.
// mods: aim, hp, ammo, dmg, vision, mobility, crit, grenades, grenadeDmg, suppress, range
// Armory upgrades, bought in order. req = victories needed before that tier can be bought.
const UPGRADES = {
  rifleman: [
    { name: 'Extended Mags',   desc: '+1 ammo',              cost: 60,  mods: { ammo: 1 } },
    { name: 'Combat Optics',   desc: '+5 aim, +5% crit',     cost: 120, mods: { aim: 5, crit: 5 } },
    { name: 'Ballistic Vest',  desc: '+1 HP, +1 move',       cost: 160, req: 4,  mods: { hp: 1, mobility: 1 } },
    { name: 'Hollow Points',   desc: '+1 damage, +5 aim',    cost: 220, req: 7,  mods: { dmg: 1, aim: 5 } },
    { name: 'Veteran Kit',     desc: '+1 ammo, +1 HP, +10% crit', cost: 300, req: 10, mods: { ammo: 1, hp: 1, crit: 10 } },
  ],
  sniper: [
    { name: 'Match Rounds',    desc: '+1 damage',            cost: 80,  mods: { dmg: 1 } },
    { name: 'Spotter Scope',   desc: '+2 sight, +10% crit',  cost: 140, mods: { vision: 2, crit: 10 } },
    { name: 'Ghillie Suit',    desc: '+1 HP, +1 move',       cost: 160, req: 4,  mods: { hp: 1, mobility: 1 } },
    { name: 'Anti-Materiel Rifle', desc: '+1 damage, +5% crit', cost: 220, req: 7, mods: { dmg: 1, crit: 5 } },
    { name: 'Ballistic Computer', desc: '+10 aim, +1 ammo',  cost: 300, req: 10, mods: { aim: 10, ammo: 1 } },
  ],
  breacher: [
    { name: 'Slug Rounds',     desc: '+2 max range, +5 aim', cost: 80,  mods: { range: 2, aim: 5 } },
    { name: 'Ceramic Plates',  desc: '+2 HP',                cost: 140, mods: { hp: 2 } },
    { name: 'Breaching Drills', desc: '+1 move, +10% crit',  cost: 160, req: 4,  mods: { mobility: 1, crit: 10 } },
    { name: 'Magnum Shells',   desc: '+1 damage',            cost: 220, req: 7,  mods: { dmg: 1 } },
    { name: 'Reactive Armor',  desc: '+2 HP, +5 aim',        cost: 300, req: 10, mods: { hp: 2, aim: 5 } },
  ],
  heavy: [
    { name: 'Belt Feed',       desc: '+2 ammo',              cost: 80,  mods: { ammo: 2 } },
    { name: 'Shredder Rounds', desc: '+1 damage, suppression −10 more aim', cost: 140, mods: { dmg: 1, suppress: 10 } },
    { name: 'Load-Bearing Rig', desc: '+1 move, +1 HP',      cost: 160, req: 4,  mods: { mobility: 1, hp: 1 } },
    { name: 'Gyro Mount',      desc: '+10 aim',              cost: 220, req: 7,  mods: { aim: 10 } },
    { name: 'Heavy Barrel',    desc: '+1 damage, +1 ammo, +2 range', cost: 300, req: 10, mods: { dmg: 1, ammo: 1, range: 2 } },
  ],
  demo: [
    { name: 'Bandolier',       desc: '+1 grenade',           cost: 80,  mods: { grenades: 1 } },
    { name: 'HE Charges',      desc: '+1 grenade damage',    cost: 140, mods: { grenadeDmg: 1 } },
    { name: 'Blast Vest',      desc: '+2 HP',                cost: 160, req: 4,  mods: { hp: 2 } },
    { name: 'Ammo Harness',    desc: '+1 grenade, +5 aim',   cost: 220, req: 7,  mods: { grenades: 1, aim: 5 } },
    { name: 'Thermobaric Fill', desc: '+1 grenade damage, +1 rifle damage', cost: 300, req: 10, mods: { grenadeDmg: 1, dmg: 1 } },
  ],
  medic: [
    { name: 'Extra Medkit',    desc: '+1 medkit',            cost: 80,  mods: { medkits: 1 } },
    { name: 'Stim Packs',      desc: '+2 healing per medkit', cost: 140, mods: { heal: 2 } },
    { name: 'Combat Medic',    desc: '+1 HP, +5 aim',        cost: 160, req: 4,  mods: { hp: 1, aim: 5 } },
    { name: 'Nano Gel',        desc: '+1 medkit, +1 move',   cost: 220, req: 7,  mods: { medkits: 1, mobility: 1 } },
    { name: 'Field Surgeon',   desc: '+2 healing, +1 damage', cost: 300, req: 10, mods: { heal: 2, dmg: 1 } },
  ],
};

// Mission themes. A featured class gets a specialist bonus and a map that suits it.
const THEMES = {
  standard:  { name: 'Patrol',         cls: null,       desc: 'Mixed terrain with a few buildings.' },
  open:      { name: 'Open Ground',    cls: 'sniper',   desc: 'Long sightlines and sparse cover. Enemies hold distant positions.' },
  urban:     { name: 'Close Quarters', cls: 'breacher', desc: 'Dense buildings, tight corners and short sightlines.' },
  assault:   { name: 'Breakthrough',   cls: 'heavy',    desc: 'A large enemy force, led by a Hulk, is already advancing on you.' },
  fortified: { name: 'Entrenched',     cls: 'demo',     desc: 'Enemies are dug in behind fortifications and will not leave them.' },
};
const THEME_FOR_CLASS = { sniper: 'open', breacher: 'urban', heavy: 'assault', demo: 'fortified' };

// Chapter 1: five hand-designed missions. Level n is played until won (index = victories so far).
// Each victory unlocks the next class, and the following mission is built around it.
// pods: enemy groups; aim: bonus enemy aim. After Chapter 1, missions are procedural.
const LEVELS = [
  {
    title: 'First Contact', theme: 'standard', reward: 100, aim: -10,
    brief: 'A small hostile patrol was spotted near an abandoned farm. Your squad is green. Move from cover to cover, '
      + 'keep soldiers within sight of each other, and fire from behind solid cover (the blue shields).',
    tip: 'Tip: hover a tile to see its cover. Overwatch [O] fires at enemies that move into view.',
    pods: [['grunt', 'grunt'], ['grunt']],
  },
  {
    title: 'Long Watch', theme: 'open', reward: 120, aim: -5,
    brief: 'Hostiles have taken the far side of an open field. There is little cover to advance through. '
      + 'Let a Sniper pick them off from range while the Riflemen spot for them.',
    tip: 'Tip: Snipers can fire at anything the squad sees (Squadsight), but only if they have not moved this turn.',
    pods: [['grunt', 'grunt'], ['grunt', 'skitter']],
  },
  {
    title: 'Room to Room', theme: 'urban', reward: 140, aim: 0,
    brief: 'The enemy has fallen back into a cluster of buildings. Sightlines are short and every doorway is a risk. '
      + 'Breachers clear rooms at point-blank range.',
    tip: 'Tip: a Breacher needs to be within ~4 tiles. Have Riflemen cover them on overwatch while they close in.',
    pods: [['grunt', 'skitter'], ['grunt', 'grunt'], ['skitter']],
  },
  {
    title: 'Breakthrough', theme: 'assault', reward: 160, aim: 2,
    brief: 'A large force, led by a Hulk, is pushing straight at your position, and it is already moving. '
      + 'Hold a line. Heavies can suppress the Hulk and stop it closing in.',
    tip: 'Tip: a suppressed enemy loses 25 aim and gets shot if it moves. Set up overwatch before ending your turn.',
    pods: [['hulk', 'grunt'], ['grunt', 'skitter']],
  },
  {
    title: 'Dug In', theme: 'fortified', reward: 200, aim: 4, chapterEnd: 1,
    brief: 'The last enemy stronghold. They are entrenched behind fortifications and will not leave them. '
      + 'Blast their cover apart with Demolitions, then finish them. This ends Chapter 1.',
    tip: 'Tip: grenades never miss and destroy low walls. Strip their cover, then shoot.',
    pods: [['grunt', 'grunt'], ['hulk', 'grunt'], ['grunt', 'skitter']],
  },
  // ---------- Chapter 2: objectives beyond "kill everything", new enemy types ----------
  {
    title: 'Black Box', theme: 'standard', reward: 220, aim: 6, obj: { type: 'retrieve' }, featured: 'medic',
    brief: 'A downed drone\'s flight recorder lies deep in enemy territory. Grab it and carry it back to the evac zone '
      + '(green, left edge). Watch for Wardens: marksmen who can see further than you can. '
      + 'A long walk under fire: bring your new Medic to keep the carrier standing.',
    tip: 'Tip: step onto the black box to pick it up. If the carrier falls, it drops where they stood.',
    pods: [['grunt', 'warden'], ['grunt', 'skitter'], ['grunt', 'grunt']],
  },
  {
    title: 'Hold the Line', theme: 'assault', reward: 240, aim: 6,
    obj: { type: 'defend', turns: 8, waves: [
      { turn: 2, pod: ['grunt', 'skitter'] },
      { turn: 4, pod: ['grunt', 'grunt', 'warden'] },
      { turn: 6, pod: ['hulk', 'skitter'] },
    ] },
    brief: 'Engineers need eight turns to finish a relay station behind you. Enemy waves will come from the east. '
      + 'Survive until the end of turn 8, or wipe out every wave.',
    tip: 'Tip: dig in. Heavies on suppression and soldiers on overwatch make each wave pay for crossing open ground.',
    pods: [['grunt', 'grunt']],
  },
  {
    title: 'Lost Patrol', theme: 'urban', reward: 260, aim: 8, hp: 1, obj: { type: 'rescue' },
    brief: 'A scout is pinned down in an enemy-held block. Reach them, then escort them back to the evac zone. '
      + 'New threat: Spitters lob acid that hits everyone bunched together.',
    tip: 'Tip: the scout joins your squad when a soldier moves next to them. They cannot fight, so keep them in cover.',
    pods: [['spitter', 'grunt'], ['grunt', 'skitter'], ['warden', 'grunt']],
  },
  {
    title: "Dead Man's Switch", theme: 'open', reward: 280, aim: 6,
    obj: { type: 'disarm', count: 3, turns: 12 },
    brief: 'Three demolition charges are wired to blow the bridge network. Disarm all of them before the end of turn 12. '
      + 'You can\'t afford to wait for a perfect position.',
    tip: 'Tip: stand on a charge and use Disarm [X] (1 AP). You don\'t have to kill every enemy.',
    pods: [['grunt', 'spitter'], ['warden', 'grunt'], ['skitter', 'grunt']],
  },
  {
    title: 'The Overseer', theme: 'fortified', reward: 350, aim: 10, hp: 1, obj: { type: 'boss' }, chapterEnd: 2,
    brief: 'The enemy commander, the Overseer, has been located in a fortified command post. Kill it and the offensive collapses. '
      + 'When wounded, it will call in reinforcements.',
    tip: 'Tip: the mission ends when the Overseer dies. Grenades and flanking shots bypass its fortifications.',
    pods: [['overseer', 'grunt', 'spitter'], ['warden', 'grunt'], ['hulk', 'skitter']],
  },
  // ---------- Chapter 3: Counteroffensive. Armoured Bulwarks, night operations ----------
  {
    title: 'Iron Wall', theme: 'standard', reward: 380, aim: 10, hp: 1,
    brief: 'With the Overseer dead, the enemy is regrouping behind a new kind of trooper: the Bulwark, '
      + 'armoured so that every bullet does 1 less damage. Break their line.',
    tip: 'Tip: any explosion strips a Bulwark\'s armour permanently. Grenade first, then shoot. Big single hits (Snipers, crits) lose less to armour.',
    pods: [['bulwark', 'grunt'], ['grunt', 'warden'], ['grunt', 'skitter']],
  },
  {
    title: 'Night Run', theme: 'urban', reward: 400, aim: 10, hp: 1, night: true, obj: { type: 'retrieve' },
    brief: 'A courier crashed in the old quarter after dark. Recover the data core and get it out. '
      + 'At night everyone\'s sight is cut by 4. You will stumble into each other at close range.',
    tip: 'Tip: Breachers thrive at night. Snipers can still use squadsight on anything a teammate spots.',
    pods: [['grunt', 'spitter'], ['bulwark', 'grunt'], ['skitter', 'skitter'], ['warden', 'grunt']],
  },
  {
    title: 'Convoy', theme: 'open', reward: 420, aim: 12, hp: 1,
    obj: { type: 'defend', turns: 9, waves: [
      { turn: 2, pod: ['grunt', 'warden'] },
      { turn: 4, pod: ['bulwark', 'skitter', 'grunt'] },
      { turn: 6, pod: ['hulk', 'spitter'] },
      { turn: 8, pod: ['grunt', 'grunt', 'skitter'] },
    ] },
    brief: 'A refugee convoy is crossing the plain behind you. Hold the road for nine turns against four waves.',
    tip: 'Tip: cover is sparse here. Pick your spots early and let overwatch do the work.',
    pods: [['grunt', 'warden']],
  },
  {
    title: 'Blackout', theme: 'fortified', reward: 440, aim: 12, hp: 1, night: true,
    obj: { type: 'disarm', count: 4, turns: 16 },
    brief: 'The enemy has rigged the power plant with four charges and dug in around it. In the dark. '
      + 'Disarm all four before the end of turn 16.',
    tip: 'Tip: entrenched enemies won\'t leave their posts. Charges far from them can be disarmed quietly.',
    pods: [['bulwark', 'grunt'], ['spitter', 'grunt'], ['warden', 'skitter']],
  },
  {
    title: 'Broken Arrow', theme: 'assault', reward: 500, aim: 12, hp: 2, obj: { type: 'rescue' }, chapterEnd: 3,
    brief: 'A scout carrying the enemy\'s battle plans is trapped behind an advancing assault force. '
      + 'Punch through, grab them and get them out. This ends Chapter 3.',
    tip: 'Tip: the assault force is already moving. Let it come to you, then push through the gap.',
    pods: [['hulk', 'bulwark'], ['grunt', 'spitter'], ['warden', 'grunt'], ['skitter', 'skitter']],
  },
  // ---------- Chapter 4: Endgame. Mortars and the Hierarch ----------
  {
    title: 'Shellshock', theme: 'open', reward: 520, aim: 14, hp: 2,
    brief: 'Enemy Mortars are shelling the valley. A Mortar marks a 3×3 area near any soldier its allies can see, '
      + 'and the shell lands at the start of the next enemy turn. Keep moving, and hunt the spotters and the guns.',
    tip: 'Tip: a red MORTAR zone means "leave now". Killing the Mortar before it lands cancels the strike.',
    pods: [['mortar', 'grunt'], ['bulwark', 'warden'], ['grunt', 'skitter', 'grunt']],
  },
  {
    title: 'Deep Signal', theme: 'urban', reward: 540, aim: 14, hp: 2, night: true, obj: { type: 'retrieve' },
    brief: 'An enemy relay inside the city holds the location of their high command. Steal the core, at night, '
      + 'under Mortar cover.',
    tip: 'Tip: whoever carries the core is the mortar\'s favourite target. Keep them moving and in cover.',
    pods: [['mortar', 'bulwark'], ['spitter', 'grunt'], ['warden', 'skitter'], ['grunt', 'grunt']],
  },
  {
    title: 'Last Bridge', theme: 'assault', reward: 560, aim: 15, hp: 2,
    obj: { type: 'defend', turns: 10, waves: [
      { turn: 2, pod: ['grunt', 'skitter', 'spitter'] },
      { turn: 4, pod: ['bulwark', 'warden', 'grunt'] },
      { turn: 6, pod: ['hulk', 'mortar'] },
      { turn: 8, pod: ['bulwark', 'skitter', 'skitter'] },
    ] },
    brief: 'Engineers are wiring the last bridge for demolition. Hold it for ten turns against everything the enemy throws at you.',
    tip: 'Tip: don\'t bunch up. Mortars and Spitters punish soldiers standing together.',
    pods: [['grunt', 'grunt']],
  },
  {
    title: 'Scorched Earth', theme: 'standard', reward: 600, aim: 16, hp: 2,
    obj: { type: 'disarm', count: 4, turns: 15 },
    brief: 'Retreating forces have set charges across the farmland to deny it to us. Four charges, fifteen turns.',
    tip: 'Tip: split into two pairs, one per side, and meet in the middle.',
    pods: [['mortar', 'grunt'], ['bulwark', 'spitter'], ['warden', 'grunt'], ['skitter', 'grunt']],
  },
  {
    title: 'The Hierarch', theme: 'fortified', reward: 800, aim: 16, hp: 2, obj: { type: 'boss' }, chapterEnd: 4,
    brief: 'The Hierarch, supreme commander of the invasion, is in its fortress. It is armoured, deadly accurate, '
      + 'and will call in Bulwarks when hurt. Kill it and end the war.',
    tip: 'Tip: shred its armour with explosives first. Every point of damage matters.',
    pods: [['hierarch', 'bulwark', 'spitter'], ['mortar', 'warden'], ['hulk', 'grunt'], ['bulwark', 'skitter']],
  },
  // ---------- Chapter 5: Remnants. Juggernauts ----------
  {
    title: 'Aftershock', theme: 'standard', reward: 650, aim: 17, hp: 2,
    brief: 'The Hierarch is dead, but its army has not surrendered. A remnant column is led by a Juggernaut: '
      + 'Armour 2, so every bullet does 2 less damage. Find a way to crack it.',
    tip: 'Tip: one grenade strips a Juggernaut\'s armour for good. Snipers and crits still hurt it badly.',
    pods: [['juggernaut', 'grunt'], ['grunt', 'warden'], ['skitter', 'grunt'], ['spitter']],
  },
  {
    title: 'Cold Trail', theme: 'urban', reward: 670, aim: 17, hp: 2, night: true, obj: { type: 'rescue' },
    brief: 'An intelligence officer went to ground in the old quarter when the remnants swept through. '
      + 'Find them in the dark and bring them home.',
    tip: 'Tip: move in pairs at night. Anything can be around the next corner.',
    pods: [['bulwark', 'grunt'], ['skitter', 'skitter'], ['spitter', 'grunt'], ['warden', 'grunt']],
  },
  {
    title: 'Ironclad', theme: 'open', reward: 690, aim: 18, hp: 2,
    obj: { type: 'disarm', count: 4, turns: 15 },
    brief: 'Remnant engineers have mined the dam. Four charges, fifteen turns, and a Juggernaut guarding the open ground.',
    tip: 'Tip: you don\'t have to kill the Juggernaut. Keep it busy and get your fastest soldiers onto the charges.',
    pods: [['juggernaut', 'mortar'], ['warden', 'grunt'], ['skitter', 'grunt'], ['spitter', 'skitter']],
  },
  {
    title: 'Siege Lines', theme: 'fortified', reward: 710, aim: 18, hp: 2, obj: { type: 'retrieve' },
    brief: 'The remnants\' supply codes are held inside their fortified lines. Break in, take the code box, and get it back to evac.',
    tip: 'Tip: dug-in enemies won\'t chase the carrier far. Blow a hole, grab it and run.',
    pods: [['bulwark', 'mortar'], ['juggernaut', 'grunt'], ['warden', 'spitter'], ['grunt', 'skitter']],
  },
  {
    title: 'Breaking Point', theme: 'assault', reward: 760, aim: 19, hp: 2, chapterEnd: 5,
    obj: { type: 'defend', turns: 10, waves: [
      { turn: 2, pod: ['grunt', 'skitter', 'spitter'] },
      { turn: 4, pod: ['juggernaut', 'warden'] },
      { turn: 6, pod: ['bulwark', 'mortar', 'grunt'] },
      { turn: 8, pod: ['hulk', 'skitter', 'skitter'] },
    ] },
    brief: 'The remnants throw everything they have left at the forward base. Hold for ten turns. This ends Chapter 5.',
    tip: 'Tip: save a grenade for the Juggernaut wave on turn 4.',
    pods: [['grunt', 'grunt']],
  },
  // ---------- Chapter 6: The Source. The Sovereign ----------
  {
    title: 'Into the Dark', theme: 'urban', reward: 800, aim: 20, hp: 3, night: true,
    brief: 'Captured codes point to a hidden command city. Your squad goes in at night to clear the outer district.',
    tip: 'Tip: Breachers and overwatch control the dark. Don\'t walk into the open without a spotter.',
    pods: [['juggernaut', 'skitter'], ['bulwark', 'grunt'], ['spitter', 'warden'], ['grunt', 'skitter', 'grunt']],
  },
  {
    title: 'The Long Road', theme: 'open', reward: 820, aim: 20, hp: 3, obj: { type: 'rescue' },
    brief: 'A deep-cover agent has the route to the enemy\'s source. They are pinned on the far side of the plain. Get them out.',
    tip: 'Tip: the agent cannot fight. Plan the route back before you reach them.',
    pods: [['mortar', 'warden'], ['juggernaut', 'grunt'], ['skitter', 'skitter'], ['spitter', 'grunt']],
  },
  {
    title: 'Firestorm', theme: 'standard', reward: 840, aim: 21, hp: 3,
    obj: { type: 'disarm', count: 4, turns: 14 },
    brief: 'The enemy will burn the valley rather than lose it. Four incendiary charges, fourteen turns, and two Mortars watching.',
    tip: 'Tip: mortar zones land next enemy turn. Disarm, then step out of the red.',
    pods: [['mortar', 'grunt'], ['mortar', 'bulwark'], ['juggernaut', 'skitter'], ['warden', 'grunt']],
  },
  {
    title: 'Hive Gate', theme: 'assault', reward: 880, aim: 21, hp: 3,
    obj: { type: 'defend', turns: 10, waves: [
      { turn: 2, pod: ['bulwark', 'skitter', 'grunt'] },
      { turn: 4, pod: ['juggernaut', 'spitter'] },
      { turn: 6, pod: ['hulk', 'mortar', 'skitter'] },
      { turn: 8, pod: ['juggernaut', 'warden', 'grunt'] },
    ] },
    brief: 'Engineers are breaching the gate to the Sovereign\'s citadel. Hold them off for ten turns.',
    tip: 'Tip: two Juggernaut waves. Spread your grenades between them.',
    pods: [['grunt', 'skitter']],
  },
  {
    title: 'The Sovereign', theme: 'fortified', reward: 1200, aim: 22, hp: 3, obj: { type: 'boss' }, chapterEnd: 6,
    brief: 'The Sovereign, the mind behind the whole invasion, waits in its citadel. Armour 2, enormous health, '
      + 'and Juggernauts on call. Kill it and end this for good.',
    tip: 'Tip: grenades first, then everything you have. When it calls for help, the Juggernauts arrive next to it.',
    pods: [['sovereign', 'bulwark', 'spitter'], ['juggernaut', 'warden'], ['mortar', 'grunt'], ['hulk', 'skitter']],
  },
];

const OBJECTIVES = {
  eliminate: 'Eliminate all hostiles.',
  retrieve: 'Recover the black box and carry it to the evac zone.',
  defend: 'Survive until the end of the final turn.',
  rescue: 'Reach the scout and escort them to the evac zone.',
  disarm: 'Disarm every charge before time runs out.',
  boss: 'Kill the enemy commander.',
};
const EVAC_COLS = 2; // x < EVAC_COLS is the evac zone (the deployment edge)
const GRENADE_RANGE = 8, GRENADE_RADIUS = 1.5, GRENADE_DMG = [2, 4];
const SUPPRESS_PENALTY = 25;

const OP_ADJ = ['Silent', 'Broken', 'Crimson', 'Iron', 'Hollow', 'Pale', 'Burning', 'Frozen', 'Last', 'Shattered', 'Quiet', 'Black'];
const OP_NOUN = ['Lantern', 'Harbor', 'Spire', 'Meridian', 'Orchard', 'Anvil', 'Tide', 'Crown', 'Vigil', 'Static', 'Ember', 'Gate'];

// ---------- Small helpers ----------
const U = {
  randInt: (a, b) => a + Math.floor(Math.random() * (b - a + 1)),
  pick: arr => arr[Math.floor(Math.random() * arr.length)],
  shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; },
  clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
  dist: (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by),
  sleep: ms => new Promise(r => setTimeout(r, ms)),
  uid: () => Math.random().toString(36).slice(2, 10),
};

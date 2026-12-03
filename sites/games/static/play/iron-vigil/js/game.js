// ---------- Game state, rules, AI, campaign, saving ----------
const G = {
  data: null,           // persisted: { version, campaign, mission }
  vis: new Uint8Array(W * H), // tiles the player can currently see (runtime only)
  sel: null,            // selected unit id
  targetId: null,       // targeted enemy id
  hover: null,          // hovered tile {x,y}
  busy: false,          // true while actions animate
  reach: null,          // cached reach for selected unit
  effects: [],          // tracers / floating text
};
const M = () => G.data.mission;
const C = () => G.data.campaign;

// ---------- Saving (localStorage survives closing the browser) ----------
const Save = {
  load() {
    try { const s = localStorage.getItem(SAVE_KEY); return s ? JSON.parse(s) : null; }
    catch (e) { console.warn('Load failed', e); return null; }
  },
  write() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(G.data)); }
    catch (e) { console.warn('Save failed', e); }
  },
  wipe() { localStorage.removeItem(SAVE_KEY); },
  exportFile() {
    const blob = new Blob([JSON.stringify(G.data, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `iron-vigil-save-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  async importFile(file) {
    const data = JSON.parse(await file.text());
    if (!data || !data.campaign) throw new Error('Not a save file');
    G.data = data; Save.write(); location.reload();
  },
};

// ---------- Campaign ----------
// Personal stats are class-neutral; class modifiers are added on deployment (see soldierStats).
function newSoldier(cls = 'rifleman') {
  return {
    id: U.uid(), first: U.pick(FIRST_NAMES), last: U.pick(LAST_NAMES), cls,
    rank: 0, xp: 0, kills: 0, missions: 0,
    maxHp: 5 + U.randInt(0, 1), aim: 60 + U.randInt(0, 10), mobility: 6, wounded: 0,
  };
}

function newCampaign() {
  const roster = Array.from({ length: 6 }, () => newSoldier('rifleman'));
  return {
    credits: 150, missionsWon: 0, missionsPlayed: 0, roster, memorial: [],
    squad: roster.slice(0, SQUAD_SIZE).map(s => s.id), history: [],
    unlocked: ['rifleman'], upgrades: {}, nextTheme: 'standard',
  };
}

function soldierName(s) { return `${RANKS[s.rank].short} ${s.first} ${s.last}`; }

// Sum of the Armory upgrades bought for a class.
function classMods(cls, ups = (G.data && G.data.campaign.upgrades) || {}) {
  const mods = { aim: 0, hp: 0, ammo: 0, dmg: 0, vision: 0, mobility: 0, crit: 0, grenades: 0, grenadeDmg: 0, suppress: 0, range: 0, medkits: 0, heal: 0 };
  for (const u of (UPGRADES[cls] || []).slice(0, ups[cls] || 0)) for (const k in u.mods) mods[k] += u.mods[k];
  return mods;
}

// Effective stats of a soldier with class modifiers and Armory upgrades applied.
function soldierStats(s) {
  const k = CLASSES[s.cls] || CLASSES.rifleman, w = WEAPONS[k.weapon], md = classMods(s.cls);
  return {
    maxHp: Math.max(3, s.maxHp + k.hp + md.hp), aim: s.aim + k.aim + md.aim,
    mobility: k.mobility + md.mobility, vision: k.vision + md.vision,
    weapon: k.weapon, dmg: [w.dmg[0] + md.dmg, w.dmg[1] + md.dmg], ammo: w.ammo + md.ammo,
    grenades: k.grenades ? k.grenades + md.grenades : 0,
    grenadeDmg: [GRENADE_DMG[0] + md.grenadeDmg, GRENADE_DMG[1] + md.grenadeDmg],
    critBonus: md.crit, rangeBonus: md.range, suppress: SUPPRESS_PENALTY + md.suppress,
    medkits: k.medkits ? k.medkits + md.medkits : 0, heal: MEDKIT_HEAL + md.heal,
  };
}

const isUnlocked = cls => C().unlocked.includes(cls);

// Paid retraining into any unlocked class. Rank and XP are kept.
// Each newly unlocked class comes with one free training, so the featured mission is always playable.
const freeTraining = cls => !!((C().vouchers || {})[cls] > 0);

function trainSoldier(s, cls) {
  const c = C();
  if (!CLASSES[cls] || !isUnlocked(cls) || s.cls === cls) return false;
  const free = freeTraining(cls);
  if (!free && c.credits < TRAIN_COST) return false;
  if (free) c.vouchers[cls]--; else c.credits -= TRAIN_COST;
  s.cls = cls;
  c.history.unshift(`${soldierName(s)} trained as ${CLASSES[cls].name} (${free ? 'free' : `−${TRAIN_COST} cr`})`);
  Save.write(); return true;
}

function nextUpgrade(cls) { return (UPGRADES[cls] || [])[C().upgrades[cls] || 0] || null; }

function buyUpgrade(cls) {
  const c = C(), up = nextUpgrade(cls);
  if (!up || !isUnlocked(cls) || c.credits < up.cost || (up.req || 0) > c.missionsWon) return false;
  c.credits -= up.cost; c.upgrades[cls] = (c.upgrades[cls] || 0) + 1;
  c.history.unshift(`Armory: ${CLASSES[cls].name} ${up.name} (−${up.cost} cr)`);
  Save.write(); return true;
}

// Bring older saves up to the current format.
function migrate(data) {
  const c = data.campaign;
  let i = 0;
  for (const s of c.roster.concat(c.memorial)) if (!CLASSES[s.cls]) s.cls = 'rifleman';
  if (!c.unlocked) {
    // Unlock by victories so far, plus any class soldiers already hold.
    const have = new Set(['rifleman', ...UNLOCK_ORDER.slice(0, c.missionsWon), ...c.roster.map(s => s.cls)]);
    c.unlocked = CLASS_KEYS.filter(k => have.has(k));
    c.upgrades = {};
    c.nextTheme = 'standard';
  }
  // Classes added to UNLOCK_ORDER later (e.g. Medic) unlock for campaigns that already earned them, with a free training.
  for (const k of UNLOCK_ORDER.slice(0, c.missionsWon)) if (!c.unlocked.includes(k)) {
    c.unlocked.push(k);
    c.vouchers = c.vouchers || {}; c.vouchers[k] = (c.vouchers[k] || 0) + 1;
    c.history = c.history || []; c.history.unshift(`New class available: ${CLASSES[k].name} (first training free)`);
  }
  const m = data.mission;
  if (m && !m.obj) m.obj = { type: 'eliminate' };
  if (m && !m.classes) {
    m.classes = [...new Set(m.units.filter(u => u.team === 'player').map(u => u.cls || 'rifleman'))];
    m.theme = 'standard'; m.featured = null; m.combinedArms = false; m.level = null;
  }
  if (m) for (const u of m.units) {
    if (u.weapon) continue;
    if (u.team === 'player') {
      const s = c.roster.find(r => r.id === u.soldierId);
      u.cls = s ? s.cls : 'rifleman';
      const st = soldierStats(s || { cls: 'rifleman', maxHp: u.maxHp, aim: u.aim });
      Object.assign(u, { weapon: st.weapon, vision: st.vision, grenades: st.grenades, letter: CLASSES[u.cls].letter,
        grenadeDmg: st.grenadeDmg, suppress: st.suppress, critBonus: 0, rangeBonus: 0 });
    } else {
      u.weapon = ENEMIES[u.type].weapon; u.vision = VISION;
    }
  }
  return data;
}

function promote(s) {
  const ups = [];
  while (s.rank < RANKS.length - 1 && s.xp >= RANKS[s.rank + 1].xp) {
    s.rank++; s.aim += 4;
    if (s.rank % 2 === 0) s.maxHp += 1;
    ups.push(RANKS[s.rank].name);
  }
  return ups;
}

function availableSoldiers() { return C().roster.filter(s => s.wounded <= 0); }

function hireSoldier() {
  const c = C();
  if (c.credits < HIRE_COST) return null;
  c.credits -= HIRE_COST;
  const s = newSoldier(); c.roster.push(s);
  if (c.squad.length < SQUAD_SIZE) c.squad.push(s.id);
  Save.write();
  return s;
}

// Keep squad valid: only healthy soldiers, fill empty slots automatically.
// Drops wounded/dead soldiers from the squad. fill = also top the squad up from ready soldiers
// (after a mission, or when it's empty) — never while the player is hand-picking at the base.
function tidySquad(fill = true) {
  const c = C();
  const ok = new Set(availableSoldiers().map(s => s.id));
  c.squad = c.squad.filter(id => ok.has(id));
  if (fill || !c.squad.length) for (const s of availableSoldiers()) {
    if (c.squad.length >= SQUAD_SIZE) break;
    if (!c.squad.includes(s.id)) c.squad.push(s.id);
  }
  // Command keeps you supplied: if you have fewer than 4 healthy soldiers, free Rifleman recruits arrive.
  // Wounded soldiers don't count. New arrivals join the squad if there's room.
  while (availableSoldiers().length < SQUAD_SIZE) {
    const s = newSoldier(); c.roster.push(s);
    if (c.squad.length < SQUAD_SIZE) c.squad.push(s.id);
    c.history.unshift('Command sent a fresh recruit: ' + soldierName(s));
  }
}

// ---------- Mission setup ----------
function newMission(theme = 'standard', level = null, objSpec = null) {
  const c = C();
  const diff = c.missionsWon;
  const tiles = Board.generate(theme);
  const rooms = Board.lastRooms || [];
  const units = [];
  const used = new Set();
  const take = (x, y) => used.add(Board.idx(x, y));
  const free = (x, y) => Board.passable(tiles, x, y) && !used.has(Board.idx(x, y));

  // Player deployment on the left edge, near the middle.
  const spawn = [];
  for (let x = 0; x < 3; x++) for (let y = 0; y < H; y++) if (free(x, y)) spawn.push([x, y]);
  spawn.sort((a, b) => (Math.abs(a[1] - H / 2) - a[0] * 0.3) - (Math.abs(b[1] - H / 2) - b[0] * 0.3));
  for (const id of c.squad) {
    const s = c.roster.find(r => r.id === id);
    if (!s) continue;
    const [x, y] = spawn.shift(); take(x, y);
    const st = soldierStats(s);
    units.push({
      id: U.uid(), team: 'player', soldierId: s.id, name: soldierName(s), short: s.last,
      cls: s.cls, letter: CLASSES[s.cls].letter,
      x, y, hp: st.maxHp, maxHp: st.maxHp, aim: st.aim, mobility: st.mobility, vision: st.vision,
      weapon: st.weapon, dmg: st.dmg, ammo: st.ammo, maxAmmo: st.ammo, grenades: st.grenades,
      grenadeDmg: st.grenadeDmg, critBonus: st.critBonus, rangeBonus: st.rangeBonus, suppress: st.suppress,
      medkits: st.medkits, heal: st.heal,
      ap: 2, overwatch: false, alive: true, kills: 0,
    });
  }

  // Enemies never start inside the squad's initial sight.
  const startSeen = new Set();
  for (const p of units) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
    if (Board.canSee(tiles, p.x, p.y, x, y, p.vision + 1)) startSeen.add(Board.idx(x, y));
  const freeE = (x, y) => free(x, y) && !startSeen.has(Board.idx(x, y));

  // Enemy pods: fixed line-ups for Chapter 1 levels, procedural afterwards.
  let podPlan;
  if (level) podPlan = level.pods;
  else {
    // Procedural missions follow Chapter 6 (diff >= 30): start at its difficulty and creep up slowly.
    const extra = Math.max(0, diff - LEVELS.length);
    let count = Math.min(8 + Math.floor(extra / 2), 12) + (theme === 'assault' ? 1 : 0);
    if (objSpec && objSpec.type === 'defend') count = 2 + Math.floor(extra / 4); // the waves bring the rest
    const pool = ['grunt', 'grunt', 'grunt'];
    if (diff >= 1) pool.push('skitter', 'skitter');
    if (diff >= 3) pool.push('hulk');
    if (diff >= 6) pool.push('warden');
    if (diff >= 8) pool.push('spitter');
    if (diff >= 10) pool.push('bulwark');
    if (diff >= 15) pool.push('mortar');
    if (diff >= 20) pool.push('juggernaut');
    podPlan = [];
    let left = count, forceHulk = theme === 'assault';
    while (left > 0) {
      const size = Math.min(left, left === 4 ? 2 : U.randInt(2, 3));
      left -= size;
      let hulkUsed = false;
      podPlan.push(Array.from({ length: size }, () => {
        let type = U.pick(pool);
        if (forceHulk) { type = 'hulk'; forceHulk = false; }
        const big = t => t === 'hulk' || t === 'mortar' || t === 'juggernaut';
        if (big(type) && hulkUsed) type = 'grunt';
        if (big(type)) hulkUsed = true;
        return type;
      }));
    }
  }
  const extraD = Math.max(0, diff - LEVELS.length);
  const hpBonus = level ? (level.hp || 0) : 3 + Math.floor(extraD / 4), aimBonus = level ? level.aim : Math.min(22 + extraD, 30);
  const night = level ? !!level.night : Math.random() < 0.25;
  const minX = theme === 'open' ? 15 : 11;
  // Close Quarters: enemies hole up inside buildings.
  const roomSpots = [];
  if (theme === 'urban') for (const r of rooms)
    for (let x = r.x + 1; x < r.x + r.w - 1; x++) for (let y = r.y + 1; y < r.y + r.h - 1; y++) if (x >= 10) roomSpots.push([x, y]);
  const pods = [];
  const centers = [];
  for (const types of podPlan) {
    const size = types.length;
    let cx, cy, tries = 0;
    const bad = () => !freeE(cx, cy) || centers.some(([px, py]) => U.dist(px, py, cx, cy) < 5);
    if (roomSpots.length) { do { [cx, cy] = U.pick(roomSpots); tries++; } while (tries < 200 && bad()); }
    if (!roomSpots.length || bad()) {
      tries = 0;
      do { cx = U.randInt(minX, W - 1); cy = U.randInt(0, H - 1); tries++; } while (tries < 500 && bad());
    }
    centers.push([cx, cy]);
    const pod = { id: pods.length, active: theme === 'assault', dug: theme === 'fortified', goal: null };
    pods.push(pod);
    // BFS outward from centre for member spots.
    const q = [[cx, cy]], seen = new Set([Board.idx(cx, cy)]);
    let placed = 0;
    while (q.length && placed < size) {
      const [x, y] = q.shift();
      if (freeE(x, y)) {
        take(x, y);
        units.push(makeEnemy(types[placed], x, y, pod.id, aimBonus, hpBonus));
        placed++;
      }
      for (const [dx, dy] of DIRS8) {
        const nx = x + dx, ny = y + dy, k = Board.idx(nx, ny);
        if (Board.inb(nx, ny) && !seen.has(k) && Board.passable(tiles, nx, ny)) { seen.add(k); q.push([nx, ny]); }
      }
    }
  }

  if (theme === 'fortified') fortify(tiles, units);

  const classes = [...new Set(units.filter(u => u.team === 'player').map(u => u.cls))];
  const obj = setupObjective(objSpec || { type: 'eliminate' }, { tiles, units, free, take, roomSpots, centers });
  if (night) for (const u of units) u.vision = Math.max(5, (u.vision || VISION) - NIGHT_SIGHT);
  return {
    night, strikes: [],
    name: level ? `Mission ${diff + 1}: ${level.title}` : `Operation ${U.pick(OP_ADJ)} ${U.pick(OP_NOUN)}`,
    level: level ? diff : null, obj, aimBonus, hpBonus,
    theme, featured: (level && level.featured) || THEMES[theme].cls, classes, combinedArms: classes.length >= COMBINED_ARMS_MIN,
    tiles, explored: new Array(W * H).fill(0), turn: 1, phase: 'player',
    units, pods, log: [], reward: level ? level.reward : 100 + diff * 20, over: null,
  };
}

function makeEnemy(type, x, y, podId, aimBonus = 0, hpBonus = 0) {
  const e = ENEMIES[type];
  return {
    id: U.uid(), team: 'enemy', type, name: e.name, letter: e.letter, podId,
    x, y, hp: e.hp + hpBonus, maxHp: e.hp + hpBonus,
    aim: e.aim + aimBonus, mobility: e.mobility, vision: e.vision || VISION, weapon: e.weapon,
    dmg: e.dmg.slice(), ammo: e.ammo, maxAmmo: e.ammo,
    ap: 2, overwatch: false, alive: true, kills: 0, acidCd: 0, strikeCd: 1, armor: e.armor || 0,
  };
}

// Place objective items (black box, charges, scout) and return the mission's objective state.
function setupObjective(spec, { tiles, units, free, take, roomSpots, centers }) {
  const o = JSON.parse(JSON.stringify(spec));
  const pickTile = (minX, ok = () => true) => {
    for (let t = 0; t < 600; t++) {
      const x = U.randInt(minX, W - 1), y = U.randInt(0, H - 1);
      if (free(x, y) && ok(x, y)) return [x, y];
    }
    for (let x = W - 1; x >= 0; x--) for (let y = 0; y < H; y++) if (free(x, y)) return [x, y];
  };
  // Prefer spots near (but not on) an enemy pod, so objectives are guarded.
  const nearPod = (x, y) => centers.some(([cx, cy]) => U.dist(x, y, cx, cy) <= 4);
  if (o.type === 'retrieve') {
    o.item = pickTile(15, nearPod) || pickTile(15); o.carrier = null;
  } else if (o.type === 'rescue') {
    const spots = roomSpots.filter(([x, y]) => free(x, y) && x >= 14);
    const [x, y] = spots.length ? U.pick(spots) : (pickTile(15, nearPod) || pickTile(15));
    take(x, y);
    units.push({
      id: U.uid(), team: 'player', type: 'vip', cls: 'vip', name: 'Scout Vance', short: 'Vance', letter: 'V',
      x, y, hp: 5, maxHp: 5, aim: 0, mobility: 6, vision: 8, weapon: 'carbine', dmg: [0, 0], ammo: 0, maxAmmo: 0,
      ap: 0, captive: true, overwatch: false, alive: true, kills: 0,
    });
    o.vipId = units[units.length - 1].id;
  } else if (o.type === 'disarm') {
    o.devices = [];
    for (let i = 0; i < (o.count || 3); i++) {
      // Spread across the middle of the map: reachable within the time limit, not tucked in corners.
      const ok = (x, y) => x <= 18 && y >= 2 && y <= H - 3 && o.devices.every(d => U.dist(d.x, d.y, x, y) >= 5);
      const p = pickTile(7, ok) || pickTile(7, (x, y) => o.devices.every(d => U.dist(d.x, d.y, x, y) >= 4));
      if (p) o.devices.push({ x: p[0], y: p[1], done: false });
    }
  } else if (o.type === 'defend') {
    for (const w of o.waves) w.spawned = false;
  } else if (o.type === 'boss') {
    const boss = units.find(u => u.team === 'enemy' && ENEMIES[u.type].boss);
    o.bossId = boss ? boss.id : null; o.called = false;
  }
  return o;
}

// Reinforcements: an already-active pod near the east edge (or near a given point).
function spawnPod(types, near = null) {
  const m = M();
  const pod = { id: m.pods.length, active: true, dug: false, goal: null };
  m.pods.push(pod);
  const spots = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!Board.passable(m.tiles, x, y) || unitAt(x, y)) continue;
    if (!near && x < W - 3) continue;
    spots.push([x, y]);
  }
  const anchor = near || U.pick(spots);
  spots.sort((a, b) => U.dist(a[0], a[1], anchor[0], anchor[1]) - U.dist(b[0], b[1], anchor[0], anchor[1]));
  types.forEach((t, i) => { if (spots[i]) m.units.push(makeEnemy(t, spots[i][0], spots[i][1], pod.id, m.aimBonus || 0, m.hpBonus || 0)); });
  log(`Enemy reinforcements: ${types.map(t => ENEMIES[t].name).join(', ')}!`, 'warn');
}

// Entrenched: ring each enemy with low walls (leaving at least one gap), keeping the map connected.
function fortify(tiles, units) {
  const enemies = units.filter(u => u.team === 'enemy');
  const occupied = new Set(units.map(u => Board.idx(u.x, u.y)));
  const spawn = units.find(u => u.team === 'player');
  for (const e of enemies) {
    const dirs = U.shuffle(DIRS4.slice()).slice(0, 3);
    const placed = [];
    for (const [dx, dy] of dirs) {
      const x = e.x + dx, y = e.y + dy, i = Board.idx(x, y);
      if (Board.passable(tiles, x, y) && !occupied.has(i)) { tiles[i] = T.LOW; placed.push(i); }
    }
    // Undo if this cut anyone off.
    const seen = Board.flood(tiles, spawn.x, spawn.y);
    if (enemies.some(o => !seen[Board.idx(o.x, o.y)])) for (const i of placed) tiles[i] = T.FLOOR;
  }
}

// What the next mission will be: a Chapter 1 level, or a procedural mission afterwards.
function nextOperation() {
  const c = C(), level = LEVELS[c.missionsWon] || null;
  const theme = level ? level.theme : (THEMES[c.nextTheme] ? c.nextTheme : 'standard');
  const obj = level ? (level.obj || { type: 'eliminate' }) : (c.nextObj || { type: 'eliminate' });
  return { level, theme, obj, index: c.missionsWon };
}

// Procedural objective for missions after the hand-made chapters.
function randomObjective() {
  const type = U.pick(['eliminate', 'eliminate', 'retrieve', 'defend', 'rescue', 'disarm']);
  if (type === 'defend') {
    const pool = ['grunt', 'grunt', 'skitter', 'warden', 'spitter', 'bulwark'];
    const wave = n => Array.from({ length: n }, () => U.pick(pool));
    return { type, waves: [{ turn: 2, pod: wave(2) }, { turn: 4, pod: wave(3) }, { turn: 6, pod: ['hulk', ...wave(1)] }, { turn: 8, pod: ['mortar', ...wave(2)] }], turns: 10 };
  }
  if (type === 'disarm') return { type, count: 4, turns: 14 };
  return { type };
}

function squadPreview() {
  const c = C();
  const classes = [...new Set(c.squad.map(id => c.roster.find(s => s.id === id)).filter(Boolean).map(s => s.cls))];
  return { classes, variety: Math.max(0, classes.length - 1) * VARIETY_BONUS, combinedArms: classes.length >= COMBINED_ARMS_MIN };
}

function startMission() {
  tidySquad(false);
  if (!C().squad.length) return false;
  const { level, theme, obj } = nextOperation();
  G.data.mission = newMission(theme, level, obj);
  G.sel = null; G.targetId = null; G.reach = null; G.effects = [];
  const m = M(), th = THEMES[theme];
  log(`${m.name} (${th.name}) begins. Objective: ${OBJECTIVES[m.obj.type]}`, 'sys');
  if (level) log(level.tip, 'dim');
  if (m.featured) log(`Specialist bonus: +${SPECIALIST_BONUS} cr if a ${CLASSES[m.featured].name} survives.`, 'sys');
  if (m.combinedArms) log(`Combined Arms: ${m.classes.length} classes deployed, +${COMBINED_ARMS_AIM} aim for the whole squad.`, 'good');
  if (theme === 'assault') log('Enemy forces are already advancing on your position!', 'warn');
  updateVis();
  selectNext();
  Save.write();
  return true;
}

// ---------- Queries ----------
const units = () => M().units;
const alive = team => units().filter(u => u.alive && u.team === team);
const unitById = id => units().find(u => u.id === id);
const unitAt = (x, y) => units().find(u => u.alive && u.x === x && u.y === y);
const selUnit = () => (G.sel && unitById(G.sel)) || null;
const curTurn = () => (G.data.mission || G.lastMission || { turn: 0 }).turn;
// Enemies are visible in your sight, or briefly after firing from the dark (Wardens, Spitters).
const isVisible = u => u.team === 'player' || !!G.vis[Board.idx(u.x, u.y)] || (u.revealedUntil !== undefined && curTurn() <= u.revealedUntil);
const soldiersAlive = () => alive('player').filter(u => u.type !== 'vip');
// Units the enemy can target: captive VIPs are ignored until rescued.
const targetablePlayers = () => alive('player').filter(u => !u.captive);

function log(msg, cls = '') {
  const m = M(); if (!m) return;
  m.log.push({ msg, cls, turn: m.turn });
  if (m.log.length > 80) m.log.shift();
  if (typeof UI !== 'undefined') UI.refreshLog();
}

function updateVis() {
  const m = M(); G.vis.fill(0);
  for (const u of targetablePlayers()) {
    const v = u.vision || VISION;
    for (let y = Math.max(0, u.y - v); y <= Math.min(H - 1, u.y + v); y++)
      for (let x = Math.max(0, u.x - v); x <= Math.min(W - 1, u.x + v); x++) {
        const i = Board.idx(x, y);
        if (G.vis[i]) continue;
        if (Board.canSee(m.tiles, u.x, u.y, x, y, v)) { G.vis[i] = 1; m.explored[i] = 1; }
      }
  }
}

const weaponOf = u => WEAPONS[u.weapon] || WEAPONS.rifle;

// Hit chance with breakdown. opts: {fx, fy} shoot-from position, {overwatch}
function hitInfo(s, t, opts = {}) {
  const sf = aimLine(s, t, opts.fx ?? s.x, opts.fy ?? s.y);
  const [fx, fy] = sf.from; // angle and range are measured from where the shooter actually fires
  const w = weaponOf(s);
  const parts = [['Aim', s.aim]];
  const ci = Board.coverInfo(M().tiles, t.x, t.y, fx, fy), cover = ci.value;
  if (cover) parts.push([ci.angled ? (cover >= 20 ? 'Full cover (angled)' : 'Half cover (angled)') : (cover >= 40 ? 'Full cover' : 'Half cover'), -cover]);
  const d = U.dist(fx, fy, t.x, t.y);
  const rm = w.rangeMod(d);
  if (rm) parts.push([d <= 4 ? (rm > 0 ? 'Close range' : 'Too close') : (rm > 0 ? 'Long range bonus' : 'Long range'), rm]);
  if (s.team === 'player' && M().combinedArms) parts.push(['Combined arms', COMBINED_ARMS_AIM]);
  if (s.suppressedBy) { const g = unitById(s.suppressedBy); parts.push(['Suppressed', -((g && g.suppress) || SUPPRESS_PENALTY)]); }
  if (opts.overwatch) parts.push(['Reaction shot', -15]);
  const chance = U.clamp(parts.reduce((a, p) => a + p[1], 0), 1, 99);
  const crit = (cover === 0 ? 40 : 5) + w.crit + (s.critBonus || 0);
  return { chance, crit, cover, flanked: cover === 0, parts, lean: sf.lean };
}

// Geometry only: can s fire at t from (fx,fy)? Snipers use squadsight from their own tile.
// Where a shot at t actually travels: from the shooter's tile or a lean-out spot beside its cover,
// always to the target's own tile (you can peek out yourself, but never shoot "around" the target's cover).
function aimLine(s, t, fx = s.x, fy = s.y) { return Board.shotFrom(M().tiles, fx, fy, t.x, t.y); }

function lineOfFire(s, t, fx = s.x, fy = s.y) {
  if (!t.alive) return false;
  const tiles = M().tiles, w = weaponOf(s), range = w.range + (s.rangeBonus || 0);
  if (Board.canSee(tiles, fx, fy, t.x, t.y, Math.min(range, s.vision || VISION))) return true;
  return s.team === 'player' && s.cls === 'sniper' && fx === s.x && fy === s.y &&
    isVisible(t) && Board.canSee(tiles, fx, fy, t.x, t.y, range);
}

// Why this soldier can't fire right now (null = can fire).
function fireBlock(u) {
  if (u.type === 'vip') return 'The scout cannot fight';
  if (u.ap <= 0) return 'No actions left';
  if (u.shot) return 'Already fired this turn';
  if (u.ammo <= 0) return 'Out of ammo, reload';
  if (u.cls === 'sniper' && u.ap < 2) return 'Snipers must not move before firing';
  return null;
}

function canShoot(s, t, fx = s.x, fy = s.y) {
  if (s.team === 'player' && fireBlock(s)) return false;
  return s.ammo > 0 && lineOfFire(s, t, fx, fy);
}

function clearSuppressionBy(id) {
  for (const u of units()) if (u.suppressedBy === id) delete u.suppressedBy;
  const s = unitById(id); if (s) delete s.suppressing;
}

// ---------- Effects ----------
// The line a shot or aim actually travels (from a lean-out spot if the shooter/target is peeking).
function shotLine(s, t) {
  const l = aimLine(s, t);
  return { x0: l.from[0] + 0.5, y0: l.from[1] + 0.5, x1: l.to[0] + 0.5, y1: l.to[1] + 0.5 };
}
function fxTracer(s, t, hit) {
  const jitter = hit ? 0 : 0.6, L = shotLine(s, t);
  G.effects.push({
    type: 'tracer', x0: L.x0, y0: L.y0,
    x1: L.x1 + (Math.random() - 0.5) * jitter * 2, y1: L.y1 + (Math.random() - 0.5) * jitter * 2,
    color: s.team === 'player' ? '#9fd4ff' : '#ff9f80', t0: performance.now(), dur: 350,
  });
}
function fxText(x, y, text, color) {
  G.effects.push({ type: 'text', x: x + 0.5, y: y + 0.2, text, color, t0: performance.now(), dur: 1300 });
}

function fxBlast(x, y, color = null) {
  G.effects.push({ type: 'blast', x: x + 0.5, y: y + 0.5, r: GRENADE_RADIUS + 0.5, color, t0: performance.now(), dur: 600 });
}

// ---------- Core actions ----------
function killUnit(t, killer) {
  t.hp = 0; t.alive = false; t.overwatch = false;
  if (killer && killer.team !== t.team) killer.kills++;
  delete t.suppressedBy;
  clearSuppressionBy(t.id);
  log(`${t.name} is down!`, t.team === 'player' ? 'bad' : 'good');
  if (G.targetId === t.id) G.targetId = null;
  // A fallen carrier drops the black box where they stood.
  const o = M().obj;
  if (o && o.type === 'retrieve' && o.carrier === t.id) {
    o.carrier = null; o.item = [t.x, t.y];
    log('The black box is dropped!', 'bad');
  }
}

// An enemy firing from outside your sight gives its position away until your next turn ends.
function revealShooter(s) {
  if (s.team === 'enemy' && !isVisible(s)) {
    s.revealedUntil = M().turn + 1;
    log(`Muzzle flash! ${s.name} spotted firing from the dark.`, 'warn');
  }
}

async function shoot(s, t, opts = {}) {
  const info = hitInfo(s, t, opts);
  revealShooter(s);
  s.ammo--;
  const hit = Math.random() * 100 < info.chance;
  const seen = isVisible(s) || isVisible(t);
  fxTracer(s, t, hit);
  if (seen) await U.sleep(250);
  if (hit) {
    let dmg = U.randInt(s.dmg[0], s.dmg[1]);
    const crit = Math.random() * 100 < info.crit;
    if (crit) dmg = Math.ceil(dmg * 1.5);
    const blocked = t.armor ? Math.min(t.armor, dmg - 1) : 0;
    dmg -= blocked;
    t.hp -= dmg;
    fxText(t.x, t.y, crit ? `CRIT -${dmg}` : `-${dmg}`, crit ? '#ffd84a' : '#ff6b6b');
    log(`${s.name} hits ${t.name} for ${dmg}${crit ? ' (critical!)' : ''}${blocked ? ` (armour absorbs ${blocked})` : ''}. [${info.chance}%]`, s.team === 'player' ? 'good' : 'bad');
    if (t.hp <= 0) killUnit(t, s);
  } else {
    fxText(t.x, t.y, 'MISS', '#bbbbbb');
    log(`${s.name} misses ${t.name}. [${info.chance}%]`, 'dim');
  }
  if (seen) await U.sleep(450);
}

// Move along a path one tile at a time; opposing overwatch can interrupt.
// Walks the path step by step. Allies can be passed through (never stopped on); an unseen enemy
// in the way halts the move. Returns the number of steps actually taken.
async function moveUnit(u, path, { reactions = true } = {}) {
  let steps = 0;
  for (let k = 0; k < path.length; k++) {
    const [x, y] = path[k];
    const o = units().find(w => w.alive && w !== u && w.x === x && w.y === y);
    if (o && (o.team !== u.team || k === path.length - 1)) {
      if (u.team === 'player' && o.team !== u.team) {
        log(`${u.short} runs into a hidden ${o.name} and stops!`, 'bad');
        fxText(o.x, o.y, '!', '#ff6b6b');
      }
      break;
    }
    u.x = x; u.y = y; steps++;
    if (o) continue; // sharing an ally's tile mid-move: no stopping, no reactions here
    if (u.team === 'player') { updateVis(); onPlayerStep(u); }
    if (isVisible(u)) await U.sleep(85);
    if (!reactions) continue;
    // Suppressing gunner fires the moment its target moves.
    if (u.suppressedBy) {
      const w = unitById(u.suppressedBy);
      clearSuppressionBy(u.suppressedBy);
      if (w && w.alive && w.ammo > 0 && lineOfFire(w, u)) {
        log(`${w.name} opens up on the suppressed ${u.name}!`, w.team === 'player' ? 'good' : 'bad');
        await shoot(w, u, { overwatch: true });
        if (!u.alive) return steps;
      }
    }
    for (const w of units()) {
      if (!w.alive || !w.overwatch || w.team === u.team || w.ammo <= 0) continue;
      if (!lineOfFire(w, u)) continue;
      w.overwatch = false;
      log(`${w.name} reacts on overwatch!`, w.team === 'player' ? 'good' : 'bad');
      await shoot(w, u, { overwatch: true });
      if (!u.alive) return steps;
    }
  }
  return steps;
}

// Inactive pods wake up when spotted, then scramble to cover.
async function checkContacts() {
  const m = M();
  for (const pod of m.pods) {
    if (pod.active) continue;
    const members = alive('enemy').filter(e => e.podId === pod.id);
    if (!members.length || !members.some(e => G.vis[Board.idx(e.x, e.y)])) continue;
    pod.active = true;
    const names = members.map(e => e.name).join(', ');
    log(`Contact! ${names} spotted.`, 'warn');
    for (const e of members) {
      const best = pod.dug ? null : bestAiTile(e, e.mobility, true);
      if (best) {
        const r = Board.reach(m.tiles, units(), e, e.mobility);
        await moveUnit(e, Board.path(r.prev, Board.idx(e.x, e.y), Board.idx(best.x, best.y)), { reactions: false });
      }
      e.ap = 0;
    }
  }
}

// Objective hooks when a player unit enters a tile.
function onPlayerStep(u) {
  const o = M().obj;
  if (!o) return;
  if (o.type === 'retrieve' && !o.carrier && o.item && u.x === o.item[0] && u.y === o.item[1] && u.type !== 'vip') {
    o.carrier = u.id; o.item = null;
    fxText(u.x, u.y, 'BLACK BOX', '#ffd84a');
    log(`${u.name} grabs the black box. Get it to the evac zone!`, 'good');
  }
  if (o.type === 'rescue') {
    const v = unitById(o.vipId);
    if (v && v.alive && v.captive && u !== v && Math.max(Math.abs(u.x - v.x), Math.abs(u.y - v.y)) <= 1) {
      v.captive = false; v.ap = 2;
      fxText(v.x, v.y, 'RESCUED', '#5fe07a');
      log('Scout Vance joins the squad. Escort them to the evac zone!', 'good');
      updateVis();
    }
  }
}

const inEvac = u => u.x < EVAC_COLS;

function checkEnd() {
  const m = M();
  if (!m || m.over) return true;
  const o = m.obj || { type: 'eliminate' };
  if (!soldiersAlive().length) { finishMission(false); return true; }
  const enemiesLeft = alive('enemy').length;
  if (o.type === 'retrieve') {
    const c = o.carrier && unitById(o.carrier);
    if (c && c.alive && inEvac(c)) { log('The black box is secured!', 'good'); finishMission(true); return true; }
  } else if (o.type === 'rescue') {
    const v = unitById(o.vipId);
    if (!v || !v.alive) { finishMission(false, false, 'Scout Killed'); return true; }
    if (!v.captive && inEvac(v)) { log('Scout Vance is safe!', 'good'); finishMission(true); return true; }
  } else if (o.type === 'disarm') {
    if (o.devices.every(d => d.done)) { log('All charges disarmed!', 'good'); finishMission(true); return true; }
  } else if (o.type === 'defend') {
    if (!enemiesLeft && o.waves.every(w => w.spawned)) { finishMission(true); return true; }
  } else if (o.type === 'boss') {
    const b = unitById(o.bossId);
    if (!b || !b.alive) { log('The Overseer is dead! Enemy forces scatter.', 'good'); finishMission(true); return true; }
  } else if (!enemiesLeft) { finishMission(true); return true; }
  return false;
}

// Turn-limit objectives, checked at the start of each player turn.
function checkTurnLimits() {
  const m = M(), o = m.obj;
  if (!o) return false;
  if (o.type === 'defend' && m.turn > o.turns) { log('The line held! The relay is online.', 'good'); finishMission(true); return true; }
  if (o.type === 'disarm' && m.turn > o.turns) {
    fxBlast(...(() => { const d = o.devices.find(d => !d.done); return [d.x, d.y]; })(), '#ff5030');
    log('The charges detonate!', 'bad'); finishMission(false, false, 'Charges Detonated'); return true;
  }
  return false;
}

// Disarm the charge the unit is standing on (1 AP).
function deviceAt(x, y) { const o = M().obj; return o && o.type === 'disarm' ? o.devices.find(d => !d.done && d.x === x && d.y === y) : null; }
function playerDisarm(u) {
  if (!u || u.ap <= 0 || !deviceAt(u.x, u.y)) return;
  return runAction(async () => {
    u.ap -= 1; u.overwatch = false;
    deviceAt(u.x, u.y).done = true;
    fxText(u.x, u.y, 'DISARMED', '#5fe07a');
    const o = M().obj, left = o.devices.filter(d => !d.done).length;
    log(`${u.name} disarms a charge. ${left} left.`, 'good');
    await U.sleep(300);
  });
}

// ---------- Player commands ----------
function getReach(u) {
  if (G.reach && G.reach.id === u.id && G.reach.x === u.x && G.reach.y === u.y && G.reach.ap === u.ap) return G.reach;
  const r = Board.reach(M().tiles, units(), u, u.mobility * Math.min(u.ap, 2), o => isVisible(o));
  G.reach = { id: u.id, x: u.x, y: u.y, ap: u.ap, ...r };
  return G.reach;
}

function moveCost(u, x, y) {
  if (u.ap <= 0) return 0;
  const r = getReach(u), i = Board.idx(x, y);
  const d = r.dist[i];
  if (!isFinite(d) || d === 0) return 0;
  const o = unitAt(x, y);
  if (o && isVisible(o)) return 0;
  return d <= u.mobility ? 1 : 2;
}

function selectUnit(u) { G.sel = u ? u.id : null; G.targetId = null; G.mode = null; G.reach = null; UI.refresh(); }
function selectNext() {
  const list = alive('player');
  if (!list.length) { G.sel = null; return; }
  const cur = list.findIndex(u => u.id === G.sel);
  for (let k = 1; k <= list.length; k++) {
    const u = list[(cur + k + list.length) % list.length];
    if (u.ap > 0) { G.sel = u.id; G.targetId = null; G.mode = null; G.reach = null; return; }
  }
  G.sel = list[0].id;
}

async function runAction(fn) {
  if (G.busy || !M() || M().phase !== 'player' || M().over) return;
  G.busy = true; UI.refresh();
  try { await fn(); }
  finally {
    G.busy = false; G.reach = null;
    if (!checkEnd()) {
      const u = selUnit();
      if (!u || !u.alive || u.ap <= 0) selectNext();
      Save.write(); UI.refresh();
      if (alive('player').every(p => p.ap <= 0)) { await U.sleep(350); endTurn(); }
    }
  }
}

function playerMove(u, x, y) {
  const cost = moveCost(u, x, y);
  if (!cost || cost > u.ap) return;
  const r = getReach(u);
  const path = Board.path(r.prev, Board.idx(u.x, u.y), Board.idx(x, y));
  return runAction(async () => {
    u.ap -= cost;
    const steps = await moveUnit(u, path);
    // Stopped short by a hidden enemy: refund the dash if the distance covered fits in one move.
    if (steps < path.length && cost === 2 && u.alive && r.dist[Board.idx(u.x, u.y)] <= u.mobility) u.ap += 1;
    updateVis();
    await checkContacts();
  });
}

function playerShoot(u, t) {
  if (!u || !t || !canShoot(u, t)) return;
  return runAction(async () => {
    // Rifleman "Fire & Move": shooting first keeps 1 AP for moving.
    if (u.cls === 'rifleman' && u.ap === 2) { u.ap = 1; u.shot = true; }
    else u.ap = 0;
    u.overwatch = false;
    await shoot(u, t);
  });
}

function playerSuppress(u, t) {
  if (!u || !t || u.cls !== 'heavy' || u.ammo < 2 || !canShoot(u, t)) return;
  return runAction(async () => {
    u.ap = 0; u.ammo -= 2;
    clearSuppressionBy(u.id);
    t.suppressedBy = u.id; u.suppressing = t.id;
    G.effects.push({ type: 'tracer', ...shotLine(u, t), color: '#ffb347', t0: performance.now(), dur: 500 });
    fxText(t.x, t.y, 'SUPPRESSED', '#ffb347');
    log(`${u.name} suppresses ${t.name}. (−${u.suppress || SUPPRESS_PENALTY} aim, fires if it moves)`, 'good');
    await U.sleep(500);
  });
}

// Tiles and units a grenade at (x,y) would hit.
function grenadeArea(x, y) {
  const tiles = [];
  for (let yy = y - 2; yy <= y + 2; yy++) for (let xx = x - 2; xx <= x + 2; xx++)
    if (Board.inb(xx, yy) && U.dist(x, y, xx, yy) <= GRENADE_RADIUS) tiles.push([xx, yy]);
  const hit = units().filter(u => u.alive && tiles.some(([a, b]) => a === u.x && b === u.y));
  return { tiles, hit };
}

function grenadeBlock(u, x, y) {
  if (!u || u.cls !== 'demo') return 'Not a demolitions expert';
  if (u.ap <= 0) return 'No actions left';
  if (u.shot) return 'Already fired this turn';
  if (!u.grenades) return 'No grenades left';
  if (x === undefined) return null;
  if (U.dist(u.x, u.y, x, y) > GRENADE_RANGE) return 'Out of throwing range';
  if (!G.vis[Board.idx(x, y)]) return 'Target must be in sight';
  return null;
}

function playerGrenade(u, x, y) {
  if (grenadeBlock(u, x, y)) return;
  return runAction(async () => {
    const m = M();
    u.ap = 0; u.grenades--; u.overwatch = false;
    const { tiles, hit } = grenadeArea(x, y);
    G.effects.push({ type: 'tracer', x0: u.x + 0.5, y0: u.y + 0.5, x1: x + 0.5, y1: y + 0.5, color: '#ffcf70', t0: performance.now(), dur: 300 });
    await U.sleep(300);
    fxBlast(x, y);
    log(`${u.name} throws a frag grenade!`, 'good');
    let wrecked = 0;
    for (const [tx, ty] of tiles) {
      const i = Board.idx(tx, ty);
      if (m.tiles[i] === T.LOW) { m.tiles[i] = T.FLOOR; wrecked++; }
    }
    if (wrecked) log(`The blast destroys ${wrecked} piece${wrecked > 1 ? 's' : ''} of cover.`, 'dim');
    for (const t of hit) {
      const gd = u.grenadeDmg || GRENADE_DMG;
      const dmg = U.randInt(gd[0], gd[1]);
      t.hp -= dmg;
      fxText(t.x, t.y, `-${dmg}`, '#ffb347');
      log(`${t.name} takes ${dmg} blast damage.`, t.team === 'player' ? 'bad' : 'good');
      if (t.armor > 0) { t.armor = 0; fxText(t.x, t.y - 0.5, 'ARMOUR SHREDDED', '#ffd84a'); log(`${t.name}'s armour is shredded!`, 'good'); }
      if (t.team === 'enemy' && !m.pods[t.podId].active) m.pods[t.podId].active = true;
      if (t.hp <= 0) killUnit(t, u);
    }
    await U.sleep(600);
    updateVis();
    await checkContacts();
  });
}

// Medic: heal self or an adjacent soldier.
function healBlock(u, t) {
  if (!u || u.cls !== 'medic') return 'Not a medic';
  if (u.ap <= 0) return 'No actions left';
  if (!(u.medkits > 0)) return 'No medkits left';
  if (!t) return null;
  if (t.team !== 'player' || !t.alive || t.captive) return 'Choose a soldier';
  if (Math.max(Math.abs(t.x - u.x), Math.abs(t.y - u.y)) > 1) return 'Must be adjacent';
  if (t.hp >= t.maxHp && !t.suppressedBy) return 'Not hurt';
  return null;
}
function playerHeal(u, t) {
  if (healBlock(u, t)) return;
  return runAction(async () => {
    u.ap -= 1; u.medkits--; u.overwatch = false;
    const amt = Math.min(u.heal || MEDKIT_HEAL, t.maxHp - t.hp);
    t.hp += amt;
    if (t.suppressedBy) { const g = unitById(t.suppressedBy); if (g) delete g.suppressing; delete t.suppressedBy; }
    fxText(t.x, t.y, amt ? `+${amt}` : 'STEADY', '#5fe07a');
    log(`${u.name} patches up ${t === u ? 'themself' : t.name}${amt ? ` (+${amt} HP)` : ''}.`, 'good');
    await U.sleep(400);
  });
}

function playerOverwatch(u) {
  if (!u || u.ap <= 0 || u.ammo <= 0 || u.shot) return;
  return runAction(async () => { u.ap = 0; u.overwatch = true; fxText(u.x, u.y, 'OVERWATCH', '#ffd84a'); log(`${u.name} is on overwatch.`); });
}

function playerReload(u) {
  if (!u || u.ap <= 0 || u.ammo >= u.maxAmmo) return;
  return runAction(async () => { u.ap -= 1; u.ammo = u.maxAmmo; fxText(u.x, u.y, 'RELOAD', '#9fd4ff'); log(`${u.name} reloads.`, 'dim'); });
}

function abortMission() {
  if (G.busy || !M()) return;
  log('Squad evacuated from the area.', 'warn');
  finishMission(false, true);
}

// ---------- Enemy turn ----------
async function endTurn() {
  const m = M();
  if (!m || m.over || m.phase !== 'player' || G.busy) return;
  m.phase = 'enemy';
  G.targetId = null;
  Save.write(); // if the tab closes mid-enemy-turn, it replays from here
  await enemyTurn();
}

async function enemyTurn() {
  const m = M();
  G.busy = true; UI.refresh();
  try {
   // The turn is saved after every enemy action, so a page refresh resumes it instead of replaying (and re-rolling) it.
   if (!m.enemyStarted) {
    for (const e of alive('enemy')) { e.ap = 2; e.acted = false; e.overwatch = false; if (e.acidCd > 0) e.acidCd--; if (e.strikeCd > 0) e.strikeCd--; }
    // Mortar shells marked last turn land now (cancelled if the Mortar died).
    for (const st of (m.strikes || []).splice(0)) {
      const gun = unitById(st.by);
      if (!gun || !gun.alive) { log('A marked mortar strike fizzles: the Mortar is down.', 'good'); continue; }
      await landStrike(st.x, st.y);
      if (checkEnd()) return;
    }
    // Scripted arrivals: defence waves and the Overseer's call for help.
    const o = m.obj || {};
    if (o.type === 'defend') for (const w of o.waves) if (!w.spawned && w.turn <= m.turn) { w.spawned = true; spawnPod(w.pod); }
    if (o.type === 'boss' && !o.called) {
      const b = unitById(o.bossId);
      if (b && b.alive && b.hp <= b.maxHp / 2) {
        o.called = true;
        log(`The ${b.name} screams for reinforcements!`, 'warn');
        spawnPod(ENEMIES[b.type].calls || ['grunt', 'grunt', 'skitter'], [b.x, b.y]);
        m.pods[b.podId].active = true;
      }
    }
    m.enemyStarted = true; Save.write();
   }
    // Inactive pods patrol.
    for (const pod of m.pods) {
      if (pod.active || pod.dug) continue;
      const members = alive('enemy').filter(e => e.podId === pod.id);
      if (!members.length) continue;
      if (!pod.goal || members.some(e => U.dist(e.x, e.y, pod.goal[0], pod.goal[1]) < 2) || Math.random() < 0.15) {
        let gx, gy;
        do { gx = U.randInt(0, W - 1); gy = U.randInt(0, H - 1); } while (!Board.passable(m.tiles, gx, gy));
        pod.goal = [gx, gy];
      }
      for (const e of members) {
        if (e.acted) continue;
        const r = Board.reach(m.tiles, units(), e, 3);
        let best = null, bd = U.dist(e.x, e.y, pod.goal[0], pod.goal[1]);
        for (let i = 0; i < W * H; i++) {
          if (!isFinite(r.dist[i]) || r.occ.has(i)) continue;
          const d = U.dist(i % W, (i / W) | 0, pod.goal[0], pod.goal[1]) + Math.random();
          if (d < bd) { bd = d; best = i; }
        }
        if (best !== null) await moveUnit(e, Board.path(r.prev, Board.idx(e.x, e.y), best));
        e.acted = true;
        if (checkEnd()) return;
        Save.write();
      }
      await checkContacts();
      Save.write();
    }
    // Active enemies fight.
    for (const e of alive('enemy')) {
      const pod = m.pods[e.podId];
      if (!pod.active || e.ap <= 0 || !e.alive || e.acted) continue;
      await aiAct(e);
      e.acted = true;
      if (checkEnd()) return;
      Save.write();
    }
    // Back to the player.
    m.enemyStarted = false;
    m.turn++;
    m.phase = 'player';
    for (const p of alive('player')) { p.ap = p.captive ? 0 : 2; p.overwatch = false; p.shot = false; clearSuppressionBy(p.id); }
    updateVis();
    if (checkTurnLimits()) return;
    G.sel = null; selectNext();
    log(`— Turn ${m.turn} —`, 'sys');
    const lim = objectiveStatus();
    if (lim && lim.urgent) log(lim.text, 'warn');
    Save.write();
  } finally {
    G.busy = false; G.reach = null; UI.refresh();
  }
}

// One-line objective progress for the HUD. urgent = worth a log warning at turn start.
function objectiveStatus() {
  const m = M(); if (!m) return null;
  const o = m.obj || { type: 'eliminate' };
  const left = alive('enemy').length;
  switch (o.type) {
    case 'retrieve': {
      const c = o.carrier && unitById(o.carrier);
      return { text: c ? `${c.short} has the black box. Reach the evac zone (green).` : 'Find the black box (yellow) and pick it up.' };
    }
    case 'rescue': {
      const v = unitById(o.vipId);
      return { text: v && v.captive ? 'Reach Scout Vance (white) to free them.' : 'Escort Scout Vance to the evac zone (green).' };
    }
    case 'disarm': {
      const done = o.devices.filter(d => d.done).length, tl = o.turns - m.turn;
      return { text: `Charges disarmed ${done}/${o.devices.length}. ${tl > 0 ? `${tl + 1} turns left` : 'LAST TURN'}.`, urgent: tl <= 2 };
    }
    case 'defend': {
      const next = o.waves.find(w => !w.spawned);
      return { text: `Hold until the end of turn ${o.turns} (now ${m.turn}).${next ? ` Next wave on turn ${next.turn}.` : ' No more waves.'}`, urgent: !!next && next.turn === m.turn };
    }
    case 'boss': {
      const b = unitById(o.bossId);
      return { text: b ? `Kill the ${b.name} (HP ${b.hp}/${b.maxHp}${b.armor ? `, Armour ${b.armor}` : ''}). ${o.called ? 'Reinforcements called.' : ''}` : 'Kill the enemy commander.' };
    }
    default: return { text: `Eliminate all hostiles. ${left} remaining.` };
  }
}

// Spitter acid: best 3×3 blast reachable from (e.x, e.y) that hits players but no enemies.
function bestAcidTarget(e) {
  const tiles = M().tiles, targets = targetablePlayers();
  let best = null;
  for (const p of targets) for (const [dx, dy] of [[0, 0], ...DIRS8]) {
    const x = p.x + dx, y = p.y + dy;
    if (!Board.inb(x, y) || U.dist(e.x, e.y, x, y) > ACID.range || !Board.canSee(tiles, e.x, e.y, x, y, ACID.range)) continue;
    const { hit } = grenadeArea(x, y);
    if (hit.some(h => h.team === 'enemy')) continue;
    const n = hit.filter(h => h.team === 'player' && !h.captive).length;
    if (!best || n > best.n) best = { x, y, n };
  }
  return best;
}

// Mortar: target the 3×3 spot catching the most soldiers that any active enemy can currently see.
function bestStrikeTarget(e) {
  const m = M(), tiles = m.tiles;
  const spotters = alive('enemy').filter(o => m.pods[o.podId] && m.pods[o.podId].active);
  const spotted = targetablePlayers().filter(p => spotters.some(o => Board.canSee(tiles, o.x, o.y, p.x, p.y, o.vision || VISION)));
  let best = null;
  for (const p of spotted) for (const [dx, dy] of [[0, 0], ...DIRS8]) {
    const x = p.x + dx, y = p.y + dy;
    if (!Board.inb(x, y) || U.dist(e.x, e.y, x, y) > MORTAR.range) continue;
    if ((m.strikes || []).some(s => U.dist(s.x, s.y, x, y) < 2)) continue;
    const { hit } = grenadeArea(x, y);
    if (hit.some(h => h.team === 'enemy')) continue;
    const n = hit.filter(h => h.team === 'player' && !h.captive).length;
    if (n && (!best || n > best.n)) best = { x, y, n };
  }
  return best;
}

async function landStrike(x, y) {
  const m = M();
  fxBlast(x, y);
  log('A mortar shell slams down!', 'bad');
  const { tiles, hit } = grenadeArea(x, y);
  for (const [tx, ty] of tiles) { const i = Board.idx(tx, ty); if (m.tiles[i] === T.LOW) m.tiles[i] = T.FLOOR; }
  for (const t of hit) {
    if (t.captive) continue;
    t.hp -= MORTAR.dmg;
    fxText(t.x, t.y, `-${MORTAR.dmg}`, '#ff6b6b');
    log(`${t.name} is caught in the blast for ${MORTAR.dmg}.`, t.team === 'player' ? 'bad' : 'good');
    if (t.hp <= 0) killUnit(t, null);
  }
  updateVis();
  await U.sleep(600);
}

async function throwAcid(e, x, y) {
  revealShooter(e);
  e.acidCd = ACID.cooldown;
  G.effects.push({ type: 'tracer', x0: e.x + 0.5, y0: e.y + 0.5, x1: x + 0.5, y1: y + 0.5, color: '#9be26b', t0: performance.now(), dur: 300 });
  await U.sleep(300);
  fxBlast(x, y, '#7bd35a');
  log(`${e.name} spits acid!`, 'bad');
  for (const t of grenadeArea(x, y).hit) {
    if (t.captive) continue;
    t.hp -= ACID.dmg;
    fxText(t.x, t.y, `-${ACID.dmg}`, '#9be26b');
    log(`${t.name} is burned for ${ACID.dmg}.`, t.team === 'player' ? 'bad' : 'good');
    if (t.hp <= 0) killUnit(t, e);
  }
  await U.sleep(500);
}

function bestShotFrom(e, x, y) {
  let best = null;
  for (const p of targetablePlayers()) {
    if (!lineOfFire(e, p, x, y)) continue;
    const info = hitInfo(e, p, { fx: x, fy: y });
    if (!best || info.chance > best.chance) best = { t: p, ...info };
  }
  return best;
}

function scoreTile(e, x, y, defensiveOnly) {
  const tiles = M().tiles, type = ENEMIES[e.type];
  let s = 0, minD = Infinity;
  for (const p of targetablePlayers()) {
    const d = U.dist(x, y, p.x, p.y);
    minD = Math.min(minD, d);
    if (d > VISION + 2) continue;
    const cov = Board.coverAt(tiles, x, y, p.x, p.y);
    s += cov * 0.6;
    if (cov === 0 && Board.canSee(tiles, p.x, p.y, x, y)) s -= 25;
  }
  if (!defensiveOnly) {
    const b = bestShotFrom(e, x, y);
    if (b) s += b.chance * 0.4 * type.aggro + (b.flanked ? 15 * type.aggro : 0);
    const [lo, hi] = type.ideal;
    if (minD < lo) s -= (lo - minD) * 6;
    if (minD > hi) s -= (minD - hi) * 3;
  }
  return s + Math.random() * 4;
}

function bestAiTile(e, range, defensiveOnly = false) {
  const r = Board.reach(M().tiles, units(), e, range);
  // Suppressed enemies are reluctant to leave their position.
  let best = { x: e.x, y: e.y, score: scoreTile(e, e.x, e.y, defensiveOnly) + (e.suppressedBy ? 30 : 5) };
  for (let i = 0; i < W * H; i++) {
    if (!isFinite(r.dist[i]) || r.occ.has(i) || r.dist[i] === 0) continue;
    const x = i % W, y = (i / W) | 0;
    const sc = scoreTile(e, x, y, defensiveOnly);
    if (sc > best.score) best = { x, y, score: sc };
  }
  return best.x === e.x && best.y === e.y ? null : best;
}

async function aiAct(e) {
  const m = M();
  if (e.ammo <= 0) { e.ammo = e.maxAmmo; e.ap--; if (isVisible(e)) { fxText(e.x, e.y, 'RELOAD', '#ff9f80'); await U.sleep(400); } }
  // Spitters open with acid when they can catch two soldiers (or one, sometimes).
  if (ENEMIES[e.type].acid && e.acidCd <= 0 && e.ap >= 1) {
    const a = bestAcidTarget(e);
    if (a && (a.n >= 2 || (a.n === 1 && Math.random() < 0.4))) { e.ap = 0; await throwAcid(e, a.x, a.y); return; }
  }
  // Mortars shell any soldier their side can see.
  if (ENEMIES[e.type].mortar && e.strikeCd <= 0 && e.ap >= 1) {
    const st = bestStrikeTarget(e);
    if (st) {
      e.ap = 0; e.strikeCd = MORTAR.cooldown;
      revealShooter(e);
      m.strikes = m.strikes || [];
      m.strikes.push({ x: st.x, y: st.y, by: e.id });
      fxText(st.x, st.y, 'INCOMING', '#ff6b6b');
      log(`${e.name} marks a strike zone! The shell lands next enemy turn. Get out of the red area.`, 'warn');
      await U.sleep(500);
      return;
    }
  }
  const now = bestShotFrom(e, e.x, e.y);
  if (e.ap >= 1 && now && now.chance >= 65 && e.ammo > 0) { e.ap = 0; await shoot(e, now.t); return; }
  const dug = m.pods[e.podId] && m.pods[e.podId].dug; // entrenched enemies hold their fortifications
  if (e.ap >= 1 && !dug) {
    const best = bestAiTile(e, e.mobility);
    if (best) {
      const r = Board.reach(m.tiles, units(), e, e.mobility);
      await moveUnit(e, Board.path(r.prev, Board.idx(e.x, e.y), Board.idx(best.x, best.y)));
      if (!e.alive) return;
    }
    e.ap--;
  }
  if (e.ap >= 1) {
    const b = bestShotFrom(e, e.x, e.y);
    if (b && b.chance >= 25 && e.ammo > 0) await shoot(e, b.t);
    else if (e.ammo > 0) { e.overwatch = true; if (isVisible(e)) { fxText(e.x, e.y, 'OVERWATCH', '#ff9f80'); log(`${e.name} takes overwatch.`, 'warn'); await U.sleep(300); } }
    e.ap = 0;
  }
}

// ---------- Mission end ----------
function finishMission(victory, aborted = false, reason = null) {
  const c = C(), m = M();
  if (m.over) return;
  c.missionsPlayed++;
  if (victory) c.missionsWon++;
  const bonuses = [];
  if (victory) {
    const variety = Math.max(0, m.classes.length - 1) * VARIETY_BONUS;
    if (variety) bonuses.push([`Squad variety (${m.classes.length} classes)`, variety]);
    if (m.featured && m.units.some(u => u.team === 'player' && u.alive && u.cls === m.featured))
      bonuses.push([`Specialist bonus (${CLASSES[m.featured].name})`, SPECIALIST_BONUS]);
  }
  const reward = victory ? m.reward + bonuses.reduce((a, b) => a + b[1], 0) : 0;
  c.credits += reward;
  // Progression: a victory unlocks the next class, and the next mission favours it.
  let unlocked = null;
  if (victory) {
    unlocked = UNLOCK_ORDER.find(k => !c.unlocked.includes(k)) || null;
    if (unlocked) {
      c.unlocked.push(unlocked); c.nextTheme = THEME_FOR_CLASS[unlocked] || 'standard';
      c.vouchers = c.vouchers || {}; c.vouchers[unlocked] = (c.vouchers[unlocked] || 0) + 1;
    }
    else c.nextTheme = U.pick(Object.keys(THEMES));
    // After the hand-made chapters, each procedural mission rolls a random objective.
    c.nextObj = LEVELS[c.missionsWon] ? null : randomObjective();
  }
  const deployed = new Set(m.units.filter(u => u.team === 'player').map(u => u.soldierId));
  for (const s of c.roster) if (!deployed.has(s.id) && s.wounded > 0) s.wounded--;
  const report = [];
  const triage = m.units.some(u => u.team === 'player' && u.alive && u.cls === 'medic');
  for (const u of m.units.filter(u => u.team === 'player')) {
    const s = c.roster.find(r => r.id === u.soldierId);
    if (!s) continue;
    if (!u.alive) {
      s.diedOn = m.name; s.kills += u.kills;
      c.roster = c.roster.filter(r => r !== s);
      c.memorial.unshift(s);
      report.push({ name: soldierName(s), status: 'Killed in action', cls: 'bad' });
      continue;
    }
    s.missions++; s.kills += u.kills;
    s.xp += (victory ? 1 : 0) + u.kills * 2;
    const ups = promote(s);
    const missing = u.maxHp - u.hp;
    const raw = missing > 0 ? Math.ceil(missing / 2) : 0;
    s.wounded = triage ? Math.max(0, raw - 1) : raw;
    let status = s.wounded ? `Wounded (out ${s.wounded} mission${s.wounded > 1 ? 's' : ''})` : raw ? 'Patched up by the Medic' : 'Unharmed';
    if (s.wounded && triage) status += ' · Triage −1';
    if (u.kills) status += ` · ${u.kills} kill${u.kills > 1 ? 's' : ''}`;
    if (ups.length) status += ` · Promoted to ${ups[ups.length - 1]}!`;
    report.push({ name: soldierName(s), status, cls: ups.length ? 'good' : (s.wounded ? 'warn' : '') });
  }
  const title = victory ? 'Mission Success' : aborted ? 'Mission Aborted' : reason || 'Squad Wiped Out';
  c.history.unshift(`${m.name}: ${title}${reward ? ` (+${reward} cr)` : ''}`);
  c.history = c.history.slice(0, 30);
  if (unlocked) c.history.unshift(`New class unlocked: ${CLASSES[unlocked].name}`);
  const lvl = m.level !== null && m.level !== undefined ? LEVELS[m.level] : null;
  const chapterDone = victory && lvl ? (lvl.chapterEnd || (lvl.final ? 1 : 0)) : 0;
  if (chapterDone) c.history.unshift(`Chapter ${chapterDone} complete!`);
  m.over = { victory, aborted, title, report, reward, base: victory ? m.reward : 0, bonuses, unlocked, chapterDone,
    nextTheme: nextOperation().theme };
  const over = m.over;
  G.lastMission = m; // kept for drawing the final board behind the results screen
  G.data.mission = null;
  tidySquad();
  Save.write();
  G.busy = false;
  setTimeout(() => UI.showResults(over), 700);
}

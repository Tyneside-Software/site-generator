// Deep Static — run state, seeded RNG, save/meta, map generation, rewards, market, repair, events.
// Everything here is DOM-free so the test bot can drive whole runs headless.
const SAVE_KEY = 'deepStatic.save.v1';
const S = { meta: null, run: null, last: null }; // the whole save
const FX = []; // visual events for the UI (floaters, shakes); the engine pushes, the UI drains

const RUNNERS = {
  volt: { name: 'Volt', hp: 75, mod: 'heatsink', color: '#ffe600', desc: 'Runs hot. Big hits, Heat tricks, Overclock every turn and dodge the Meltdown.' },
  hex: { name: 'Hex', hp: 66, mod: 'bloom', color: '#00ff66', desc: 'Rots the grid. Corrode stacks, control and long Link chains.' },
  aegis: { name: 'Aegis', hp: 72, mod: 'bulwark', color: '#00e5ff', desc: 'Holds the line. Firewall that lasts, Spikes, and hitting with your shields.' },
  cipher: { name: 'Cipher', hp: 70, mod: 'cipherkey', color: '#ff00ff', desc: 'Breaks the code. Prism cards, forced Links and very long chains.' },
  daemon: { name: 'Daemon', hp: 68, mod: 'hive', color: '#ff9f40', desc: 'Commands a swarm. Builds Drones that fire every turn, then spends them.' },
};
const UNLOCKS = [
  { at: 60, kind: 'pack', n: 1, name: 'Card pack I', desc: '8 new cards: Prism attacks, Rust Bite, Fission…' },
  { at: 140, kind: 'runner', key: 'hex', name: 'Runner: Hex', desc: 'A second runner built around Corrode.' },
  { at: 190, kind: 'runner', key: 'aegis', pack: 5, name: 'Runner: Aegis', desc: 'Firewall and Spikes, plus 8 Aegis cards for the pool.' },
  { at: 230, kind: 'pack', n: 2, name: 'Card pack II', desc: '8 new cards: Cache cards, Overdrive, Omega Strike…' },
  { at: 330, kind: 'pack', n: 4, name: 'Mod pack', desc: '6 new mods: Ghost Key, Compiler, Neon Crown…' },
  { at: 390, kind: 'runner', key: 'cipher', pack: 6, name: 'Runner: Cipher', desc: 'Prism and forced Links, plus 9 Cipher cards for the pool.' },
  { at: 450, kind: 'pack', n: 3, name: 'Card pack III', desc: '8 new cards: Kernel Panic, Bastion OS, Prism Storm…' },
  { at: 520, kind: 'runner', key: 'daemon', pack: 7, name: 'Runner: Daemon', desc: 'Drones that fire every turn, plus 9 Daemon cards for the pool.' },
];
// Campaigns: longer runs that start with a deck you build from a budget. Each unlocks by beating the one before;
// the first unlocks with your first win. rules are read by the engine through campRule().
const CAMPAIGNS = [
  { key: 'blackout', name: 'Blackout', budget: 24, reward: 120,
    desc: 'The full descent. Four Layers, past the Core and into the Deep Vault, where Zero waits.',
    notes: ['4 Layers: Gridlands, Undercity Net, Core, Deep Vault.', 'Final boss: Zero.'],
    layers: [{ enc: 0 }, { enc: 1 }, { enc: 2 }, { enc: 3, boss: ['zero'] }], rules: {} },
  { key: 'ghost', name: 'Ghost Signal', budget: 26, reward: 170,
    desc: 'Something is breeding in the Vault. The grid is busier and its elites hit harder.',
    notes: ['4 Layers. Final boss: the Mother Hive.', 'Enemies have 10% more Integrity.', 'Elites are twice as common, start with 1 Boost and drop an extra card.'],
    layers: [{ enc: 0 }, { enc: 1 }, { enc: 2 }, { enc: 3, boss: ['mother'] }], rules: { hp: 1.1, eliteBoost: 1, eliteW: 2, eliteCards: 1 } },
  { key: 'zerohour', name: 'Zero Hour', budget: 30, reward: 250,
    desc: 'Five Layers. The Hive, then a Vault beneath the Vault, and Zero at the bottom of it.',
    notes: ['5 Layers. Bosses: the Mother Hive, then Zero.', 'Enemies have 15% more Integrity.', 'Repair heals 20% instead of 30%.', 'You start with a free common mod.'],
    layers: [{ enc: 0 }, { enc: 1 }, { enc: 2 }, { enc: 3, boss: ['mother'] }, { enc: 3, name: 'Zero Point', hp: 1.3, boss: ['zero'] }],
    rules: { hp: 1.15, repair20: true, freeMod: true } },
];
const DRAFT_COST = { common: 2, uncommon: 3, rare: 5 };
const DRAFT_MIN = 10, DRAFT_COPIES = 2, DRAFT_RARES = 3, DRAFT_BASICS = 4, DRAFT_CREDIT = 8;
const THREATS = [
  '', 'Elites have 15% more Integrity.', 'Normal enemies have 10% more Integrity.', 'Bosses hit 10% harder.',
  'You start with 10% less max Integrity.', 'Repair heals 20% instead of 30%.', 'You start with a Burnout in your deck.',
  'Elites start with 2 Boost.', 'Market prices are 20% higher.', 'Enemies start combat with 5 Firewall.', 'Bosses have 25% more Integrity.',
];
const FLOORS = 14, COLS = 7;

// ---------- RNG (mulberry32, state kept in the run so reloads can't reroll) ----------
function makeRng(holder, field = 'rng') {
  const f = () => {
    let t = holder[field] = (holder[field] + 0x6D2B79F5) | 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    f, int: (a, b) => a + Math.floor(f() * (b - a + 1)), chance: p => f() < p,
    pick: arr => (arr.length ? arr[Math.floor(f() * arr.length)] : undefined),
    shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; },
    weighted(items) { const tot = items.reduce((s, [, w]) => s + w, 0); let r = f() * tot; for (const [it, w] of items) { if ((r -= w) < 0) return it; } return items[items.length - 1][0]; },
  };
}
const R = () => makeRng(S.run);

// ---------- Save / meta ----------
function newMeta() {
  return migrateMeta({ v: 2, data: 0, runs: 0, wins: 0, bestFloor: 0, threat: {}, beaten: {}, seenUnlocks: 0 });
}
// Older saves only knew Volt and Hex and had no campaigns. Fill in what's missing; never drop anything.
function migrateMeta(m) {
  m.threat = m.threat || {}; m.beaten = m.beaten || {};
  for (const k of Object.keys(RUNNERS)) { if (m.threat[k] == null) m.threat[k] = 0; if (m.beaten[k] == null) m.beaten[k] = -1; }
  m.camps = m.camps || { done: [], won: {} };
  m.v = 2;
  return m;
}
const Save = {
  load() {
    try { const d = JSON.parse(localStorage.getItem(SAVE_KEY)); if (d && d.meta) Object.assign(S, d); } catch (e) { console.warn('save unreadable', e); }
    if (!S.meta) S.meta = newMeta(); else migrateMeta(S.meta);
  },
  write() { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ meta: S.meta, run: S.run, last: S.last })); } catch (e) { console.warn('save failed', e); } },
  wipe() { localStorage.removeItem(SAVE_KEY); S.meta = newMeta(); S.run = null; S.last = null; },
};
const unlocked = () => UNLOCKS.filter(u => S.meta.data >= u.at);
const nextUnlock = () => UNLOCKS.find(u => S.meta.data < u.at);
const runnerUnlocked = key => key === 'volt' || unlocked().some(u => u.kind === 'runner' && u.key === key);
const packsUnlocked = () => [0, ...unlocked().filter(u => u.kind === 'pack' || u.pack).map(u => u.n || u.pack)];
const campUnlocked = i => i === 0 ? S.meta.wins > 0 : !!S.meta.camps.done[i - 1];
function campRule(run, name) { return run.camp != null ? CAMPAIGNS[run.camp].rules[name] || 0 : 0; }

// ---------- Layers ----------
// A normal run is three Layers (ENCOUNTERS 0–2). A campaign lists its own: { enc, name?, hp?, boss? }.
function layerCount(run) { return run.layers ? run.layers.length : 3; }
function layerSpec(run, i = run.layer) { return run.layers ? run.layers[i] : { enc: i }; }
function layerName(run, i = run.layer) { const sp = layerSpec(run, i); return sp.name || LAYER_NAMES[sp.enc]; }
function layerEnc(run) { return ENCOUNTERS[layerSpec(run).enc]; }
function layerBoss(run) { return run.map.boss || layerEnc(run).boss[0]; }

// ---------- Mod flags ----------
function modFlag(run, name) { let n = 0; for (const k of run.mods) { const f = MODS[k].flags; if (f && f[name]) n += f[name] === true ? 1 : f[name]; } return n; }
function hasMod(run, key) { return run.mods.includes(key); }

// ---------- Run lifecycle ----------
function newRun(runner, threat, seed, camp = null) {
  seed = seed == null ? (Math.random() * 2 ** 31) | 0 : seed;
  const rd = RUNNERS[runner];
  const run = {
    v: 1, seed, rng: seed, runner, threat, uid: 0,
    maxHp: threat >= 4 ? Math.round(rd.hp * 0.9) : rd.hp, hp: 0, credits: 99,
    deck: [], mods: [], scripts: [null, null, null],
    layer: 0, map: null, pos: null, screen: 'map', combat: null, reward: null, market: null, event: null, pending: null,
    removeCost: 75, rarePity: 0, fights: 0, lastEnc: null, lastElite: null,
    packs: packsUnlocked(), stats: { floor: 0, elites: 0, bosses: 0, kills: 0 }, startedAt: Date.now(),
  };
  run.hp = run.maxHp;
  if (camp != null) { run.camp = camp; run.layers = CAMPAIGNS[camp].layers.map(l => ({ ...l })); }
  S.run = run;
  for (const k of STARTERS[runner]) gainCard(run, k, false, true);
  if (threat >= 6) gainCard(run, 'burnout', false, true);
  gainMod(run, rd.mod);
  run.map = genMap(run);
  if (camp != null) { run.screen = 'draft'; run.draft = { picks: [], basics: { strike: 0, guard: 0 }, filter: 'all' }; }
  return run;
}

// ---------- Campaign deck building ----------
function draftBudget(run) { return CAMPAIGNS[run.camp].budget; }
function draftSpent(run) { return run.draft.picks.reduce((n, k) => n + DRAFT_COST[CARDS[k].r], 0); }
function draftPool(run) {
  return Object.values(CARDS).filter(c => DRAFT_COST[c.r] && run.packs.includes(c.pack))
    .sort((a, b) => 'MCYPW'.indexOf(a.c) - 'MCYPW'.indexOf(b.c) || DRAFT_COST[a.r] - DRAFT_COST[b.r] || a.name.localeCompare(b.name));
}
function draftDeck(run) { const d = run.draft; return [...CORE_DECK[run.runner], ...Array(d.basics.strike).fill('strike'), ...Array(d.basics.guard).fill('guard'), ...d.picks]; }
// Why a card can't be added right now, or null.
function draftBlock(run, key) {
  const d = run.draft, c = CARDS[key];
  if (d.picks.filter(k => k === key).length >= DRAFT_COPIES) return `Max ${DRAFT_COPIES} copies`;
  if (c.r === 'rare' && d.picks.filter(k => CARDS[k].r === 'rare').length >= DRAFT_RARES) return `Max ${DRAFT_RARES} rares`;
  if (draftSpent(run) + DRAFT_COST[c.r] > draftBudget(run)) return 'Over budget';
  return null;
}
function draftAdd(run, key) { if (!draftBlock(run, key)) run.draft.picks.push(key); }
function draftRemove(run, i) { run.draft.picks.splice(i, 1); }
function draftBasic(run, key, n) { const b = run.draft.basics; b[key] = Math.max(0, Math.min(DRAFT_BASICS, b[key] + n)); }
function draftDone(run) {
  if (draftDeck(run).length < DRAFT_MIN) return false;
  const left = draftBudget(run) - draftSpent(run);
  run.deck = [];
  for (const k of draftDeck(run)) gainCard(run, k, false, true);
  if (run.threat >= 6) gainCard(run, 'burnout', false, true);
  run.credits += left * DRAFT_CREDIT;
  if (campRule(run, 'freeMod')) gainMod(run, randomMod(run, 'common'));
  run.draft = null; run.screen = 'map';
  return true;
}
function floorNo(run) { return run.layer * FLOORS + (run.pos ? run.pos.r + 1 : 0); }

function gainCard(run, key, up = false, quiet = false) {
  const inst = { id: ++run.uid, key, up: !!up };
  run.deck.push(inst);
  if (!quiet) FX.push({ k: 'toast', text: `+ ${CARDS[key].name}${up ? '+' : ''}` });
  return inst;
}
function gainMod(run, key) {
  if (!key || run.mods.includes(key)) return;
  run.mods.push(key);
  if (MODS[key].pickup) MODS[key].pickup(run);
  FX.push({ k: 'toast', text: `Mod: ${MODS[key].name}` });
}
function gainScript(run, key) {
  const i = run.scripts.indexOf(null);
  if (i < 0 || !key) return false;
  run.scripts[i] = key; FX.push({ k: 'toast', text: `Script: ${SCRIPTS[key].name}` });
  return true;
}
function healRun(run, n) { run.hp = Math.min(run.maxHp, run.hp + n); }
function hurtRun(run, n) { run.hp = Math.max(1, run.hp - n); }
function upgradeRandom(run, n) {
  const can = makeRng(run).shuffle(run.deck.filter(c => !c.up && CARDS[c.key].type !== 'junk'));
  for (const c of can.slice(0, n)) { c.up = true; FX.push({ k: 'toast', text: `Upgraded ${CARDS[c.key].name}` }); }
}

// ---------- Card / mod pools ----------
function cardPool(run, rarity) {
  return Object.values(CARDS).filter(c => c.r === rarity && run.packs.includes(c.pack));
}
function randomCard(run, rarity, exclude = []) {
  const rng = makeRng(run);
  const pool = cardPool(run, rarity).filter(c => !exclude.includes(c.key));
  return rng.weighted(pool.map(c => [c.key, c.tag === run.runner ? 1.6 : c.tag ? 0.45 : 1])) || 'strike';
}
function rollRarity(run, kind) {
  const rng = makeRng(run);
  if (kind === 'boss') return 'rare';
  const rare = kind === 'elite' ? 0.15 : Math.min(0.3, 0.05 + run.rarePity * 0.01);
  const unc = kind === 'elite' ? 0.4 : kind === 'market' ? 0.35 : 0.33;
  const r = rng.f();
  if (r < rare) { run.rarePity = 0; return 'rare'; }
  if (r < rare + unc) return 'uncommon';
  run.rarePity++; return 'common';
}
function cardChoices(run, kind) {
  const n = Math.max(1, 3 + modFlag(run, 'choices'));
  const out = [];
  const rng = makeRng(run);
  for (let i = 0; i < n; i++) {
    const key = randomCard(run, rollRarity(run, kind), out.map(o => o.key));
    const upChance = kind === 'boss' ? 0 : [0, 0.12, 0.25, 0.3][run.layer] || 0.35;
    out.push({ key, up: rng.chance(upChance) });
  }
  return out;
}
function modPool(run, rarity) {
  return Object.values(MODS).filter(m => m.r === rarity && !run.mods.includes(m.key) && (m.pack === 0 || run.packs.includes(m.pack)));
}
function randomMod(run, rarity) {
  const rng = makeRng(run);
  rarity = rarity || rng.weighted([['common', 50], ['uncommon', 35], ['rare', 15]]);
  const pool = modPool(run, rarity).length ? modPool(run, rarity) : modPool(run, 'common').concat(modPool(run, 'uncommon'));
  const m = rng.pick(pool);
  return m ? m.key : null;
}
function randomScript(run) { return makeRng(run).pick(Object.keys(SCRIPTS)); }

// ---------- Map ----------
// A layer is 14 floors × 7 columns. Six paths climb from floor 0; they may share nodes but never cross.
function genMap(run) {
  const rng = makeRng(run);
  const nodes = Array.from({ length: FLOORS }, () => Array(COLS).fill(null));
  const node = (r, c) => (nodes[r][c] = nodes[r][c] || { r, c, type: null, next: [] });
  const starts = [];
  for (let p = 0; p < 6; p++) {
    let c = rng.int(0, COLS - 1);
    if (p === 1) while (c === starts[0]) c = rng.int(0, COLS - 1);
    starts.push(c);
    for (let r = 0; r < FLOORS - 2; r++) {
      const cur = node(r, c);
      const opts = rng.shuffle([c - 1, c, c + 1].filter(x => x >= 0 && x < COLS));
      let nc = c;
      for (const o of opts) {
        // An edge (r,c)->(r+1,o) crosses an existing (r,c2)->(r+1,o2) if they swap order.
        const crosses = nodes[r].some(n => n && n !== cur && n.next.some(o2 => (n.c - c) * (o2 - o) < 0));
        if (!crosses) { nc = o; break; }
      }
      node(r + 1, nc);
      if (!cur.next.includes(nc)) cur.next.push(nc);
      c = nc;
    }
  }
  const boss = node(FLOORS - 1, 3);
  boss.type = 'boss';
  const sp = layerSpec(run);
  for (const n of nodes[FLOORS - 2]) if (n) n.next = [3];
  // Types, assigned top-down so we can look at parents.
  const parents = (r, c) => (r ? nodes[r - 1].filter(p => p && p.next.includes(c)) : []);
  for (let r = 0; r < FLOORS - 1; r++) for (const n of nodes[r]) {
    if (!n) continue;
    if (r === 0) { n.type = 'fight'; continue; }
    if (r === 7) { n.type = 'cache'; continue; }
    if (r === FLOORS - 2) { n.type = 'repair'; continue; }
    const ps = parents(r, n.c).map(p => p.type);
    for (let tries = 0; tries < 12; tries++) {
      const t = rng.weighted([
        ['fight', r < 3 ? 60 : 45], ['event', 22], ['elite', r >= 4 ? 12 * (campRule(run, 'eliteW') || 1) : 0],
        ['repair', r >= 5 && r !== FLOORS - 3 ? 12 : 0], ['market', r >= 3 ? 9 : 0],
      ]);
      n.type = t;
      if (!(['elite', 'repair', 'market'].includes(t) && ps.includes(t))) break;
    }
  }
  return { nodes, boss: sp.boss || rng.pick(ENCOUNTERS[sp.enc].boss) };
}
function mapNode(run, r, c) { return run.map.nodes[r] && run.map.nodes[r][c]; }
function reachable(run) {
  if (!run.pos) return run.map.nodes[0].filter(Boolean);
  const cur = mapNode(run, run.pos.r, run.pos.c);
  return cur.next.map(c => mapNode(run, run.pos.r + 1, c));
}

// Enter a map node: sets up the screen for it.
function enterNode(run, r, c) {
  const n = mapNode(run, r, c);
  run.pos = { r, c }; (run.path = run.path || []).push({ layer: run.layer, r, c }); run.stats.floor = Math.max(run.stats.floor, floorNo(run));
  const rng = makeRng(run);
  const enc = layerEnc(run);
  if (n.type === 'fight') {
    const list = run.fights < 3 ? enc.easy : enc.hard;
    let pick; do { pick = rng.pick(list); } while (list.length > 1 && JSON.stringify(pick) === run.lastEnc);
    run.lastEnc = JSON.stringify(pick); run.fights++;
    startCombat(run, 'fight', pick);
  } else if (n.type === 'elite') {
    let pick; do { pick = rng.pick(enc.elite); } while (enc.elite.length > 1 && JSON.stringify(pick) === run.lastElite);
    run.lastElite = JSON.stringify(pick);
    startCombat(run, 'elite', pick);
  } else if (n.type === 'boss') {
    startCombat(run, 'boss', layerBoss(run));
  } else if (n.type === 'event') {
    const seen = run.seenEvents || (run.seenEvents = []);
    let pool = EVENTS.filter(e => !seen.includes(e.key));
    if (!pool.length) { run.seenEvents = []; pool = EVENTS; }
    const ev = rng.pick(pool); run.seenEvents.push(ev.key);
    run.event = { key: ev.key, done: false, result: null }; run.screen = 'event';
  } else if (n.type === 'market') {
    run.market = makeMarket(run); run.screen = 'market';
  } else if (n.type === 'repair') {
    run.screen = 'repair';
  } else if (n.type === 'cache') {
    const m = randomMod(run);
    run.reward = { kind: 'cache', credits: 0, cards: [], mod: m, script: null, bossMods: null };
    run.screen = 'reward';
  }
}

// ---------- Rewards ----------
function makeReward(run, kind) {
  const rng = makeRng(run);
  const rw = { kind, credits: 0, cards: [], mod: null, script: null, bossMods: null, cardsTaken: [] };
  if (kind === 'fight') rw.credits = rng.int(12, 20);
  if (kind === 'elite') rw.credits = rng.int(26, 36);
  if (kind === 'boss') rw.credits = rng.int(70, 90);
  rw.cards.push(cardChoices(run, kind));
  if (run.bounty) { rw.credits += run.bounty; run.bounty = 0; }
  if (kind === 'elite') { rw.mod = randomMod(run); for (let i = 0; i < modFlag(run, 'eliteCards') + campRule(run, 'eliteCards'); i++) rw.cards.push(cardChoices(run, 'elite')); }
  if (kind === 'boss') {
    const pool = rng.shuffle(modPool(run, 'boss'));
    rw.bossMods = pool.slice(0, 3).map(m => m.key);
  }
  if (kind !== 'boss' && rng.chance((kind === 'elite' ? 0.5 : 0.4) + modFlag(run, 'scriptChance'))) rw.script = randomScript(run);
  return rw;
}
// Called by the UI/bot after the reward screen. Advances to the map (or next layer / victory).
function leaveReward(run) {
  const rw = run.reward;
  run.reward = null;
  if (rw && rw.kind === 'boss') {
    if (run.layer >= layerCount(run) - 1) return endRun(run, true);
    run.layer++; run.fights = 0; run.lastEnc = null; run.lastElite = null;
    run.map = genMap(run); run.pos = null;
    healRun(run, Math.round((run.maxHp - run.hp) * 0.75));
  }
  run.screen = 'map';
}

// ---------- Market ----------
function price(run, base) {
  const rng = makeRng(run);
  let p = Math.round(base * (0.9 + rng.f() * 0.2));
  if (run.threat >= 8) p = Math.round(p * 1.2);
  p = Math.round(p * (1 - modFlag(run, 'discount')));
  return p;
}
function makeMarket(run) {
  const rng = makeRng(run);
  const cards = [];
  for (let i = 0; i < 5; i++) {
    const r = rollRarity(run, 'market');
    const key = randomCard(run, r, cards.map(c => c.key));
    cards.push({ key, up: false, cost: price(run, { common: 50, uncommon: 78, rare: 150 }[r]), sold: false });
  }
  const sale = rng.int(0, 4); cards[sale].cost = Math.round(cards[sale].cost / 2); cards[sale].sale = true;
  const mods = [];
  for (let i = 0; i < 3; i++) {
    const rar = rng.weighted([['common', 50], ['uncommon', 35], ['rare', 15]]);
    const pool = modPool(run, rar).filter(m => !mods.some(x => x.key === m.key));
    const m = rng.pick(pool); if (m) mods.push({ key: m.key, cost: price(run, { common: 150, uncommon: 210, rare: 270 }[rar]), sold: false });
  }
  const scripts = [];
  for (let i = 0; i < 3; i++) scripts.push({ key: randomScript(run), cost: price(run, 55), sold: false });
  return { cards, mods, scripts, removeUsed: false };
}
function buy(run, kind, i) {
  const m = run.market, item = m[kind][i];
  if (!item || item.sold || run.credits < item.cost) return false;
  if (kind === 'scripts' && !run.scripts.includes(null)) return false;
  run.credits -= item.cost; item.sold = true;
  if (kind === 'cards') gainCard(run, item.key, item.up);
  if (kind === 'mods') gainMod(run, item.key);
  if (kind === 'scripts') gainScript(run, item.key);
  return true;
}
function removeCost(run) { return Math.round(run.removeCost * (1 - modFlag(run, 'discount'))); }

// ---------- Deck operations (remove / upgrade / duplicate / transform) ----------
function deckOp(run, op, id) {
  const i = run.deck.findIndex(c => c.id === id); if (i < 0) return;
  const c = run.deck[i];
  if (op === 'remove') { run.deck.splice(i, 1); FX.push({ k: 'toast', text: `Removed ${CARDS[c.key].name}` }); }
  if (op === 'upgrade') { c.up = true; FX.push({ k: 'toast', text: `Upgraded ${CARDS[c.key].name}` }); }
  if (op === 'duplicate') gainCard(run, c.key, c.up);
  if (op === 'transform') {
    run.deck.splice(i, 1);
    const rar = CARDS[c.key].r === 'rare' ? 'rare' : makeRng(run).chance(0.3) ? 'uncommon' : 'common';
    gainCard(run, randomCard(run, rar, [c.key]));
  }
}
function canOp(op, c) {
  const d = CARDS[c.key];
  if (op === 'upgrade') return !c.up && d.type !== 'junk';
  if (op === 'duplicate' || op === 'transform') return d.type !== 'junk' || op === 'transform';
  return true;
}

// ---------- Repair ----------
function repairPct(run) { return run.threat >= 5 || campRule(run, 'repair20') ? 0.2 : 0.3; }
function repairOptions(run) {
  const opts = [];
  if (!modFlag(run, 'noPatch')) opts.push({ key: 'patch', name: 'Patch', desc: `Heal ${Math.round(run.maxHp * repairPct(run))} Integrity.` });
  opts.push({ key: 'optimise', name: 'Optimise', desc: 'Upgrade a card.' });
  if (modFlag(run, 'compile')) opts.push({ key: 'compile', name: 'Compile', desc: 'Upgrade 2 random cards.' });
  return opts;
}
function doRepair(run, key) {
  if (key === 'patch') { healRun(run, Math.round(run.maxHp * repairPct(run))); run.screen = 'map'; }
  if (key === 'compile') { upgradeRandom(run, 2); run.screen = 'map'; }
  if (key === 'optimise') return { pick: 'upgrade', n: 1 };
}

// ---------- Events ----------
function eventDef(run) { return EVENTS.find(e => e.key === run.event.key); }
function chooseEvent(run, i) {
  const ch = eventDef(run).choices[i];
  if (!ch || (ch.can && !ch.can(run))) return null;
  const res = ch.go(run) || null;
  if (run.event) { run.event.done = true; run.event.chosen = i; }
  return res;
}

// ---------- Run end ----------
function dataEarned(run, win) {
  const camp = run.camp != null && win ? CAMPAIGNS[run.camp].reward : 0;
  return run.stats.floor + run.stats.elites * 10 + run.stats.bosses * 25 + (win ? 50 : 0) + run.threat * 5 * (win ? 1 : 0) + camp;
}
function endRun(run, win) {
  const m = S.meta;
  const earned = dataEarned(run, win);
  const before = unlocked().length;
  m.data += earned; m.runs++;
  const campsBefore = CAMPAIGNS.filter((c, i) => campUnlocked(i)).length;
  if (win) {
    m.wins++;
    if (run.camp != null) {
      m.camps.done[run.camp] = true;
      const w = m.camps.won[run.camp] = m.camps.won[run.camp] || [];
      if (!w.includes(run.runner)) w.push(run.runner);
    } else {
      m.beaten[run.runner] = Math.max(m.beaten[run.runner], run.threat);
      if (run.threat === m.threat[run.runner] && m.threat[run.runner] < 10) m.threat[run.runner]++;
    }
  }
  const newCamps = CAMPAIGNS.filter((c, i) => campUnlocked(i)).slice(campsBefore).map(c => 'Campaign: ' + c.name);
  m.bestFloor = Math.max(m.bestFloor, run.stats.floor);
  S.last = { win, runner: run.runner, threat: run.threat, floor: run.stats.floor, layer: run.layer, earned,
    stats: run.stats, deck: run.deck.length, mods: run.mods.slice(), newUnlocks: [...unlocked().slice(before).map(u => u.name), ...newCamps], camp: run.camp != null ? run.camp : null,
    killedBy: run.killedBy || null };
  S.run = null;
  return S.last;
}

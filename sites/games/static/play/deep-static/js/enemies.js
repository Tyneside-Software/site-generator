// Deep Static — enemies. Each enemy picks a move at the end of its turn (shown as its intent).
// Move acts:
//   ['atk', dmg, hits]   attack the player
//   ['fw', n]            self Firewall           ['fwAll', n]   Firewall to every ally
//   ['boost', n]         self Boost              ['boostAll', n]
//   ['debuff', st, n]    status on the player (exposed / glitched / corrode)
//   ['junk', key, n, pile]  add junk cards to the player's 'discard' | 'draw'
//   ['heal', n]          heal self               ['summon', key, max]
//   ['steal', n]         take credits (returned if killed)   ['flee']
//   ['heat', n]          add Heat to the player   ['strip']   remove the player's Firewall
//   ['scramble']         recolour the player's hand and draw pile
//   ['grow', n]          permanent +n Boost (The Static)
//   ['drain', n]         the player gets n fewer Cycles next turn   ['cleanse']  remove its own Corrode, Exposed, Glitched
//   ['spikes', n]        permanent self Spikes                      ['emp', n]   destroy n of the player's Drones
// ai(e, g) returns a move key. Helpers: g.rng.chance(p), g.rng.pick(arr), e.hist (previous move keys), e.turns.
const ENEMIES = {};
function enemy(key, def) { ENEMIES[key] = Object.assign({ key }, def); }
const last = (e, k, n = 1) => e.hist.slice(-n).length === n && e.hist.slice(-n).every(h => h === k);
const cycle = (e, list) => list[e.turns % list.length];

// ---------- Layer 1: Gridlands ----------
enemy('crawler', { name: 'Crawler', hp: [16, 20], glyph: '◣', color: '#ff3366',
  moves: { bite: { acts: [['atk', 6]] }, harden: { acts: [['fw', 6], ['boost', 1]] } },
  ai: (e, g) => (last(e, 'bite', 2) || (!last(e, 'harden') && g.rng.chance(0.3)) ? 'harden' : 'bite') });
enemy('mite', { name: 'Spark Mite', hp: [10, 13], glyph: '✶', color: '#ffe600',
  moves: { sting: { acts: [['atk', 3, 2]] }, zap: { acts: [['atk', 5]] } },
  ai: (e, g) => (last(e, 'sting') ? 'zap' : g.rng.chance(0.65) ? 'sting' : 'zap') });
enemy('leech', { name: 'Leech', hp: [20, 24], glyph: '§', color: '#7bd35a',
  moves: { drain: { acts: [['atk', 4], ['debuff', 'corrode', 3]] }, latch: { acts: [['atk', 8]] } },
  ai: e => cycle(e, ['drain', 'latch', 'latch']) });
enemy('sentry', { name: 'Sentry', hp: [28, 32], glyph: '▣', color: '#00e5ff',
  moves: { shield: { acts: [['fw', 8]] }, zap: { acts: [['atk', 11]] } },
  ai: e => cycle(e, ['shield', 'zap']) });
enemy('spammer', { name: 'Spammer', hp: [24, 28], glyph: '✉', color: '#ff9f40',
  moves: { spam: { acts: [['atk', 4], ['junk', 'spam', 1, 'discard']] }, poke: { acts: [['atk', 8]] } },
  ai: (e, g) => (e.turns === 0 || (!last(e, 'spam') && g.rng.chance(0.4)) ? 'spam' : 'poke') });
enemy('glitchling', { name: 'Glitchling', hp: [18, 22], glyph: '▒', color: '#b06bff',
  moves: { scramble: { acts: [['atk', 5], ['debuff', 'glitched', 1]] }, hit: { acts: [['atk', 8]] } },
  ai: (e, g) => (last(e, 'scramble') ? 'hit' : g.rng.chance(0.5) ? 'scramble' : 'hit') });
// Layer 1 elites
enemy('warden', { name: 'Firewall Warden', hp: [62, 66], glyph: '⛨', color: '#00ffff', elite: true,
  moves: { lockdown: { acts: [['fw', 12], ['atk', 8]] }, beam: { acts: [['atk', 20]] }, rally: { acts: [['boost', 2], ['fw', 6]] } },
  ai: e => cycle(e, ['lockdown', 'rally', 'beam']) });
enemy('lancer', { name: 'Lancer', hp: [30, 32], glyph: '↯', color: '#ff00ff', elite: true,
  moves: { lance: { acts: [['atk', 9]] }, pierce: { acts: [['atk', 6], ['debuff', 'exposed', 1]] } },
  ai: (e, g) => (last(e, 'lance') ? 'pierce' : g.rng.chance(0.6) ? 'lance' : 'pierce') });
enemy('swarmnode', { name: 'Swarm Node', hp: [46, 50], glyph: '⬢', color: '#ffe600', elite: true,
  moves: { spawn: { acts: [['summon', 'mite', 3], ['fw', 6]] }, pulse: { acts: [['atk', 7]] }, overcharge: { acts: [['boostAll', 1], ['atk', 5]] } },
  ai: e => cycle(e, ['spawn', 'pulse', 'overcharge']) });
// Layer 1 boss
enemy('archivist', { name: 'The Archivist', hp: [130, 130], glyph: '▦', color: '#00ff66', boss: true,
  moves: {
    index: { acts: [['fw', 12], ['junk', 'spam', 2, 'draw']] },
    compress: { acts: [['atk', 7, 2]] },
    deeparchive: { acts: [['atk', 18]] },
    reorganise: { acts: [['boost', 1], ['fw', 10]] },
  },
  ai: e => cycle(e, ['index', 'compress', 'deeparchive', 'reorganise', 'compress', 'deeparchive']) });

// ---------- Layer 2: Undercity Net ----------
enemy('hunter', { name: 'Hunter', hp: [40, 44], glyph: '⌖', color: '#ff3366',
  moves: { shoot: { acts: [['atk', 10]] }, mark: { acts: [['atk', 5], ['debuff', 'exposed', 1]] } },
  ai: (e, g) => (e.turns === 0 ? 'mark' : last(e, 'shoot') ? 'mark' : g.rng.chance(0.65) ? 'shoot' : 'mark') });
enemy('ransom', { name: 'Ransomware', hp: [32, 36], glyph: '$', color: '#ffe600',
  moves: { extort: { acts: [['atk', 8], ['steal', 15]] }, lock: { acts: [['fw', 10]] }, flee: { acts: [['flee']] } },
  ai: e => (e.turns >= 3 ? 'flee' : e.turns === 2 ? 'lock' : 'extort') });
enemy('proxy', { name: 'Proxy Drone', hp: [30, 34], glyph: '◈', color: '#00e5ff',
  moves: { shieldall: { acts: [['fwAll', 9]] }, ping: { acts: [['atk', 8]] } },
  ai: (e, g) => (last(e, 'shieldall') ? 'ping' : g.rng.chance(0.5) ? 'shieldall' : 'ping') });
enemy('corruptor', { name: 'Corruptor', hp: [42, 46], glyph: '☣', color: '#7bd35a',
  moves: { infect: { acts: [['atk', 5], ['debuff', 'corrode', 4]] }, seed: { acts: [['atk', 7], ['junk', 'glitch', 2, 'discard']] }, bash: { acts: [['atk', 10]] } },
  ai: e => cycle(e, ['infect', 'bash', 'seed', 'bash']) });
enemy('bruiser', { name: 'Bruiser', hp: [56, 60], glyph: '■', color: '#ff7a3d',
  moves: { slam: { acts: [['atk', 12]] }, charge: { acts: [['boost', 2], ['fw', 8]] } },
  ai: e => cycle(e, ['charge', 'slam', 'slam']) });
enemy('nanite', { name: 'Nanite', hp: [14, 16], glyph: '·', color: '#c0c0ff',
  moves: { nip: { acts: [['atk', 5]] }, swarm: { acts: [['atk', 3], ['boost', 1]] } },
  ai: (e, g) => (g.rng.chance(0.6) ? 'nip' : 'swarm') });
// Layer 2 elites
enemy('furnace', { name: 'Furnace', hp: [90, 96], glyph: '♨', color: '#ff7a3d', elite: true,
  moves: { heatwave: { acts: [['heat', 3], ['atk', 9]] }, stoke: { acts: [['fw', 14], ['boost', 2]] }, blast: { acts: [['atk', 6, 3]] } },
  ai: e => cycle(e, ['heatwave', 'stoke', 'blast']) });
enemy('mirror', { name: 'Mirror', hp: [78, 82], glyph: '◐', color: '#e0e0ff', elite: true, spikes: 2,
  moves: { reflect: { acts: [['fw', 16]] }, shard: { acts: [['atk', 5, 2], ['debuff', 'glitched', 1]] }, shatter: { acts: [['atk', 15]] } },
  ai: e => cycle(e, ['shard', 'reflect', 'shatter']) });
enemy('twinhunter', { name: 'Twin Hunter', hp: [50, 54], glyph: '⌖', color: '#ff00ff', elite: true,
  moves: { volley: { acts: [['atk', 5, 2]] }, cover: { acts: [['fwAll', 10]] }, snipe: { acts: [['atk', 13]] } },
  ai: e => cycle(e, e.slot % 2 ? ['cover', 'snipe', 'volley'] : ['volley', 'cover', 'snipe']) });
// Layer 2 boss: three heads. A dead head reboots after 3 turns unless all three are down together.
enemy('hydrabite', { name: 'Hydra: Bite', hp: [54, 54], glyph: '◤', color: '#ff3366', boss: true, head: true,
  moves: { bite: { acts: [['atk', 11]] }, gnash: { acts: [['atk', 3, 3]] }, coil: { acts: [['fw', 10]] } },
  ai: e => cycle(e, ['bite', 'coil', 'gnash']) });
enemy('hydraguard', { name: 'Hydra: Guard', hp: [54, 54], glyph: '◆', color: '#00ffff', boss: true, head: true,
  moves: { ward: { acts: [['fwAll', 8]] }, ram: { acts: [['atk', 8]] } },
  ai: e => cycle(e, ['ward', 'ram']) });
enemy('hydrahex', { name: 'Hydra: Hex', hp: [54, 54], glyph: '◥', color: '#b06bff', boss: true, head: true,
  moves: { curse: { acts: [['debuff', 'exposed', 1], ['debuff', 'glitched', 1]] }, spit: { acts: [['atk', 4], ['debuff', 'corrode', 3]] }, hiss: { acts: [['boostAll', 1]] } },
  ai: e => cycle(e, ['spit', 'curse', 'hiss', 'spit']) });

// ---------- Layer 3: Core ----------
enemy('sentinel', { name: 'Core Sentinel', hp: [72, 78], glyph: '⛊', color: '#00ffff',
  moves: { strike: { acts: [['atk', 15]] }, brace: { acts: [['fw', 15], ['atk', 8]] } },
  ai: e => cycle(e, ['brace', 'strike']) });
enemy('shade', { name: 'Shade', hp: [46, 50], glyph: '◌', color: '#9f8fff',
  moves: { flurry: { acts: [['atk', 5, 3]] }, fade: { acts: [['fw', 12], ['debuff', 'glitched', 1]] } },
  ai: (e, g) => (last(e, 'flurry') ? 'fade' : g.rng.chance(0.7) ? 'flurry' : 'fade') });
enemy('devourer', { name: 'Devourer', hp: [80, 86], glyph: '●', color: '#ff3366',
  moves: { devour: { acts: [['atk', 10], ['heal', 8]] }, crush: { acts: [['atk', 16]] } },
  ai: e => cycle(e, ['devour', 'crush']) });
enemy('surgeling', { name: 'Surge', hp: [50, 55], glyph: 'ϟ', color: '#ffe600',
  moves: { overload: { acts: [['heat', 3], ['atk', 10]] }, discharge: { acts: [['atk', 7, 2]] } },
  ai: e => cycle(e, ['overload', 'discharge']) });
enemy('herald', { name: 'Herald', hp: [60, 66], glyph: '♆', color: '#ff00ff',
  moves: { anthem: { acts: [['boostAll', 2], ['fw', 8]] }, smite: { acts: [['atk', 11]] } },
  ai: e => cycle(e, ['anthem', 'smite', 'smite']) });
enemy('wisp', { name: 'Wisp', hp: [34, 38], glyph: '❖', color: '#7fffd4',
  moves: { flicker: { acts: [['atk', 8], ['debuff', 'glitched', 1]] }, burn: { acts: [['atk', 10]] } },
  ai: (e, g) => (last(e, 'flicker') ? 'burn' : g.rng.chance(0.5) ? 'flicker' : 'burn') });
// Layer 3 elites
enemy('executioner', { name: 'Executioner', hp: [140, 150], glyph: '⚔', color: '#ff3366', elite: true,
  moves: { windup: { acts: [['fw', 20], ['boost', 3]] }, execute: { acts: [['atk', 28]] }, cleave: { acts: [['atk', 9, 2]] } },
  ai: e => cycle(e, ['cleave', 'windup', 'execute']) });
enemy('choir', { name: 'Choir Node', hp: [50, 54], glyph: '♪', color: '#ff00ff', elite: true,
  moves: { hymn: { acts: [['boostAll', 1], ['fwAll', 6]] }, note: { acts: [['atk', 10]] } },
  ai: e => cycle(e, e.slot === 1 ? ['hymn', 'note'] : ['note', 'hymn']) });
enemy('null', { name: 'Null', hp: [130, 136], glyph: '∅', color: '#e0e0ff', elite: true,
  moves: { erase: { acts: [['strip'], ['atk', 14]] }, void: { acts: [['atk', 8], ['junk', 'glitch', 2, 'draw']] }, collapse: { acts: [['atk', 20]] } },
  ai: e => cycle(e, ['void', 'erase', 'collapse']) });
// Layer 3 boss
enemy('static', { name: 'The Static', hp: [300, 300], glyph: '░', color: '#ffffff', boss: true,
  moves: {
    noise: { acts: [['atk', 6, 3], ['grow', 1]] },
    feedback: { acts: [['atk', 15], ['debuff', 'glitched', 2], ['grow', 1]] },
    wall: { acts: [['fw', 25], ['junk', 'glitch', 2, 'discard'], ['grow', 1]] },
    scramble: { acts: [['scramble'], ['atk', 10], ['grow', 1]] },
    overwhelm: { acts: [['atk', 34], ['grow', 1]] },
  },
  ai: e => {
    if (e.hp <= e.maxHp / 2 && !e.mem.scrambled) { e.mem.scrambled = true; return 'scramble'; }
    return cycle(e, ['noise', 'feedback', 'wall', 'noise', 'overwhelm']);
  } });

// ---------- Encounters ----------
// easy: first three fights of a layer. hard: the rest. elites / boss as named.
const ENCOUNTERS = [
  { // Layer 1
    easy: [['crawler'], ['mite', 'mite'], ['leech'], ['glitchling']],
    hard: [['sentry'], ['crawler', 'mite'], ['spammer'], ['glitchling', 'mite'], ['leech', 'crawler'], ['sentry', 'mite'], ['spammer', 'glitchling']],
    elite: [['warden'], ['lancer', 'lancer'], ['swarmnode', 'mite']],
    boss: [['archivist']],
  },
  { // Layer 2
    easy: [['hunter'], ['ransom', 'nanite'], ['proxy', 'nanite'], ['nanite', 'nanite', 'nanite']],
    hard: [['corruptor'], ['bruiser'], ['hunter', 'proxy'], ['ransom', 'hunter'], ['corruptor', 'nanite'], ['bruiser', 'proxy'], ['nanite', 'nanite', 'hunter']],
    elite: [['furnace'], ['mirror'], ['twinhunter', 'twinhunter']],
    boss: [['hydrabite', 'hydraguard', 'hydrahex']],
  },
  { // Layer 3
    easy: [['sentinel'], ['shade', 'wisp'], ['devourer'], ['wisp', 'wisp']],
    hard: [['herald', 'shade'], ['surgeling', 'wisp'], ['devourer', 'wisp'], ['sentinel', 'shade'], ['herald', 'surgeling'], ['wisp', 'wisp', 'shade']],
    elite: [['executioner'], ['choir', 'choir', 'choir'], ['null']],
    boss: [['static']],
  },
];
const LAYER_NAMES = ['Gridlands', 'Undercity Net', 'Core'];

// ---------- v2: more enemies for Layers 1–3 ----------
enemy('scrubber', { name: 'Scrubber', hp: [22, 26], glyph: '⌫', color: '#7fffd4',
  moves: { scrub: { acts: [['cleanse'], ['fw', 6], ['atk', 5]] }, swipe: { acts: [['atk', 9]] } },
  ai: (e, g) => ((e.st.corrode > 2 || e.st.exposed) && !last(e, 'scrub') ? 'scrub' : g.rng.chance(0.35) && !last(e, 'scrub') ? 'scrub' : 'swipe') });
enemy('throttler', { name: 'Throttler', hp: [20, 24], glyph: '⌛', color: '#ff9f40',
  moves: { choke: { acts: [['atk', 5], ['drain', 1]] }, jab: { acts: [['atk', 8]] } },
  ai: e => cycle(e, ['choke', 'jab', 'jab']) });
enemy('sapper', { name: 'Sapper', hp: [70, 74], glyph: '✇', color: '#ff7a3d', elite: true,
  moves: { plant: { acts: [['junk', 'burnout', 1, 'discard'], ['fw', 8]] }, blast: { acts: [['atk', 8, 2]] }, fuse: { acts: [['heat', 3], ['atk', 7]] } },
  ai: e => cycle(e, ['blast', 'plant', 'fuse']) });
enemy('gatekeeper', { name: 'The Gatekeeper', hp: [125, 125], glyph: '⛩', color: '#00e5ff', boss: true,
  moves: {
    barrage: { acts: [['atk', 4, 3]] }, lockout: { acts: [['fw', 14], ['spikes', 1]] },
    crush: { acts: [['atk', 17]] }, throttle: { acts: [['atk', 7], ['drain', 1]] },
  },
  ai: e => cycle(e, ['barrage', 'lockout', 'crush', 'throttle', 'barrage', 'crush']) });

enemy('pyre', { name: 'Pyreling', hp: [30, 34], glyph: '♠', color: '#ff7a3d',
  moves: { ignite: { acts: [['heat', 2], ['atk', 7]] }, flare: { acts: [['atk', 4, 2]] } },
  ai: (e, g) => (last(e, 'ignite') ? 'flare' : g.rng.chance(0.55) ? 'ignite' : 'flare') });
enemy('bouncer', { name: 'Bouncer', hp: [48, 52], glyph: '▩', color: '#c0c0ff', spikes: 2,
  moves: { shove: { acts: [['atk', 10]] }, brace: { acts: [['fw', 10], ['atk', 4]] } },
  ai: e => cycle(e, ['shove', 'brace']) });
enemy('tollgate', { name: 'Tollgate', hp: [100, 106], glyph: '⊓', color: '#ffe600', elite: true,
  moves: { toll: { acts: [['steal', 20], ['fw', 14]] }, gate: { acts: [['atk', 14], ['drain', 1]] }, fine: { acts: [['atk', 5, 3]] } },
  ai: e => cycle(e, ['toll', 'fine', 'gate']) });
enemy('broker', { name: 'The Broker', hp: [230, 230], glyph: '¤', color: '#ffe600', boss: true,
  moves: {
    audit: { acts: [['steal', 25], ['atk', 10]] }, hire: { acts: [['summon', 'nanite', 2], ['fw', 12]] },
    margin: { acts: [['fwAll', 12], ['boostAll', 1]] }, liquidate: { acts: [['atk', 7, 3]] },
  },
  ai: e => cycle(e, ['audit', 'hire', 'liquidate', 'margin', 'audit', 'liquidate']) });

enemy('reaper', { name: 'Reaper', hp: [58, 64], glyph: '☽', color: '#b06bff',
  moves: { reap: { acts: [['atk', 15]] }, harvest: { acts: [['atk', 7], ['drain', 1]] } },
  ai: e => cycle(e, ['harvest', 'reap', 'reap']) });
enemy('echo', { name: 'Echo', hp: [40, 44], glyph: '◍', color: '#9f8fff',
  moves: { mimic: { acts: [['atk', 6, 2], ['debuff', 'exposed', 1]] }, phase: { acts: [['fw', 14], ['cleanse']] } },
  ai: (e, g) => (last(e, 'mimic', 2) ? 'phase' : g.rng.chance(0.7) ? 'mimic' : 'phase') });
enemy('seraph', { name: 'Seraph', hp: [150, 156], glyph: '✠', color: '#ffffff', elite: true,
  moves: { halo: { acts: [['fwAll', 16], ['cleanse']] }, judge: { acts: [['atk', 12, 2]] }, blind: { acts: [['debuff', 'glitched', 2], ['debuff', 'exposed', 2], ['atk', 8]] } },
  ai: e => cycle(e, ['blind', 'judge', 'halo']) });
enemy('watcher', { name: 'Watcher', hp: [20, 22], glyph: '◉', color: '#ff3366',
  moves: { stare: { acts: [['atk', 7]] }, blink: { acts: [['debuff', 'glitched', 1], ['atk', 4]] } },
  ai: (e, g) => (g.rng.chance(0.6) ? 'stare' : 'blink') });
enemy('overseer', { name: 'The Overseer', hp: [280, 280], glyph: '⊙', color: '#ff3366', boss: true,
  moves: {
    deploy: { acts: [['summon', 'watcher', 2], ['fw', 18]] }, gaze: { acts: [['debuff', 'exposed', 2], ['atk', 12]] },
    pulse: { acts: [['atk', 7, 3]] }, purge: { acts: [['strip'], ['atk', 20]] }, override: { acts: [['scramble'], ['fw', 25]] },
  },
  ai: e => {
    if (e.hp <= e.maxHp / 2 && !e.mem.override) { e.mem.override = true; return 'override'; }
    return cycle(e, ['deploy', 'gaze', 'pulse', 'purge', 'gaze', 'pulse']);
  } });

// ---------- Layer 4: Deep Vault (campaigns) ----------
enemy('vaultguard', { name: 'Vault Guard', hp: [88, 94], glyph: '⛫', color: '#00e5ff',
  moves: { lock: { acts: [['fw', 16], ['atk', 11]] }, bash: { acts: [['atk', 20]] }, emp: { acts: [['emp', 2], ['atk', 13]] } },
  ai: e => cycle(e, ['lock', 'bash', 'emp', 'bash']) });
enemy('phantom', { name: 'Phantom', hp: [56, 60], glyph: '◬', color: '#9f8fff',
  moves: { haunt: { acts: [['atk', 7, 3]] }, vanish: { acts: [['fw', 18], ['cleanse']] }, chill: { acts: [['atk', 11], ['drain', 1]] } },
  ai: (e, g) => (last(e, 'haunt') ? g.rng.pick(['vanish', 'chill']) : g.rng.chance(0.55) ? 'haunt' : 'chill') });
enemy('tracker', { name: 'Tracker', hp: [62, 66], glyph: '⊕', color: '#ff3366',
  moves: { mark: { acts: [['debuff', 'exposed', 2], ['atk', 8]] }, kill: { acts: [['atk', 21]] } },
  ai: e => cycle(e, ['mark', 'kill']) });
enemy('nullbyte', { name: 'Null Byte', hp: [30, 34], glyph: '¬', color: '#e0e0ff',
  moves: { nibble: { acts: [['atk', 9]] }, corrupt: { acts: [['junk', 'glitch', 1, 'draw'], ['atk', 6]] } },
  ai: (e, g) => (last(e, 'corrupt') ? 'nibble' : g.rng.chance(0.4) ? 'corrupt' : 'nibble') });
enemy('crusher', { name: 'Crusher', hp: [100, 108], glyph: '▼', color: '#ff7a3d',
  moves: { charge: { acts: [['boost', 3], ['fw', 12]] }, crush: { acts: [['atk', 26]] } },
  ai: e => cycle(e, ['charge', 'crush', 'crush']) });
enemy('siren', { name: 'Siren', hp: [58, 62], glyph: '♫', color: '#ff00ff',
  moves: { song: { acts: [['boostAll', 2], ['debuff', 'glitched', 1]] }, wail: { acts: [['atk', 15]] } },
  ai: e => cycle(e, ['song', 'wail', 'wail']) });
enemy('archon', { name: 'Archon', hp: [175, 185], glyph: '⚖', color: '#ffe600', elite: true,
  moves: { sentence: { acts: [['atk', 10, 2], ['drain', 1]] }, decree: { acts: [['fw', 20], ['boost', 2], ['cleanse']] }, judgement: { acts: [['atk', 30]] } },
  ai: e => cycle(e, ['sentence', 'decree', 'judgement']) });
enemy('twindaemon', { name: 'Twin Daemon', hp: [92, 98], glyph: '♅', color: '#ff00ff', elite: true,
  moves: { burn: { acts: [['atk', 8, 2]] }, guard: { acts: [['fwAll', 14]] }, hex: { acts: [['debuff', 'corrode', 5], ['atk', 6]] } },
  ai: e => cycle(e, e.slot % 2 ? ['guard', 'hex', 'burn'] : ['burn', 'guard', 'hex']) });
enemy('blackwall', { name: 'Blackwall', hp: [150, 160], glyph: '█', color: '#c0c0ff', elite: true, spikes: 3,
  moves: { wall: { acts: [['fw', 30]] }, ram: { acts: [['strip'], ['atk', 16]] }, pulse: { acts: [['atk', 6, 3]] } },
  ai: e => cycle(e, ['wall', 'ram', 'pulse']) });
enemy('broodling', { name: 'Broodling', hp: [16, 18], glyph: '∗', color: '#7bd35a',
  moves: { nip: { acts: [['atk', 6]] }, latch: { acts: [['atk', 3], ['debuff', 'exposed', 1]] } },
  ai: (e, g) => (g.rng.chance(0.65) ? 'nip' : 'latch') });
enemy('zero', { name: 'Zero', hp: [480, 480], glyph: '⓪', color: '#ffffff', boss: true,
  moves: {
    null: { acts: [['atk', 9, 3]] }, fork: { acts: [['summon', 'nullbyte', 2], ['fw', 20]] },
    erase: { acts: [['strip'], ['atk', 20]] }, drain: { acts: [['drain', 1], ['emp', 3], ['atk', 14]] },
    end: { acts: [['atk', 40]] }, rewrite: { acts: [['scramble'], ['cleanse'], ['fw', 30]] },
  },
  ai: e => {
    if (e.hp <= e.maxHp / 2 && !e.mem.rewrite) { e.mem.rewrite = true; return 'rewrite'; }
    return cycle(e, ['null', 'fork', 'erase', 'drain', 'null', 'end']);
  } });
enemy('mother', { name: 'Mother Hive', hp: [430, 430], glyph: '⬣', color: '#7bd35a', boss: true,
  moves: {
    brood: { acts: [['summon', 'broodling', 4], ['fw', 14]] }, swarm: { acts: [['boostAll', 1], ['atk', 12]] },
    spit: { acts: [['debuff', 'corrode', 6], ['atk', 10]] }, crush: { acts: [['atk', 34]] },
  },
  ai: e => cycle(e, ['brood', 'swarm', 'spit', 'brood', 'crush']) });

// v2 additions to the encounter tables.
ENCOUNTERS[0].easy.push(['throttler']);
ENCOUNTERS[0].hard.push(['scrubber', 'mite'], ['throttler', 'crawler'], ['scrubber', 'glitchling']);
ENCOUNTERS[0].elite.push(['sapper']);
ENCOUNTERS[0].boss.push(['gatekeeper']);
ENCOUNTERS[1].easy.push(['pyre', 'nanite']);
ENCOUNTERS[1].hard.push(['bouncer'], ['pyre', 'hunter'], ['bouncer', 'nanite']);
ENCOUNTERS[1].elite.push(['tollgate']);
ENCOUNTERS[1].boss.push(['broker']);
ENCOUNTERS[2].easy.push(['echo', 'wisp']);
ENCOUNTERS[2].hard.push(['reaper'], ['reaper', 'wisp'], ['echo', 'herald']);
ENCOUNTERS[2].elite.push(['seraph']);
ENCOUNTERS[2].boss.push(['overseer']);
ENCOUNTERS.push({ // Layer 4: Deep Vault (campaigns only)
  easy: [['vaultguard'], ['phantom', 'nullbyte'], ['tracker'], ['nullbyte', 'nullbyte', 'nullbyte']],
  hard: [['crusher'], ['siren', 'tracker'], ['vaultguard', 'nullbyte'], ['phantom', 'siren'], ['crusher', 'nullbyte'], ['tracker', 'phantom'], ['siren', 'vaultguard']],
  elite: [['archon'], ['twindaemon', 'twindaemon'], ['blackwall']],
  boss: [['zero'], ['mother']],
});
LAYER_NAMES.push('Deep Vault');
// What a boss fight is called on the map.
function bossLabel(keys) { return keys.some(k => ENEMIES[k].head) ? 'The Hydra Proxy' : keys.map(k => ENEMIES[k].name).join(', '); }

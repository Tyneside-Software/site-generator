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

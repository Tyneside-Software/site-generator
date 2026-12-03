/* Lumen Reach — game data tables. All balance numbers live here. */
(function () {
  // Terrain: f = food, i = industry, l = lore, mv = move cost (0 = impassable), def = defence bonus
  LR.TERRAIN = {
    water:  { name: 'Water',  f: 2, i: 0, l: 1, mv: 0, def: 0,    fill: '#071f3d', edge: '#0d4478' },
    grass:  { name: 'Grass',  f: 3, i: 0, l: 0, mv: 1, def: 0,    fill: '#0f4528', edge: '#1a7040' },
    plains: { name: 'Plains', f: 2, i: 1, l: 0, mv: 1, def: 0,    fill: '#36401a', edge: '#5a6c24' },
    forest: { name: 'Forest', f: 1, i: 2, l: 0, mv: 2, def: 0.25, fill: '#0a3020', edge: '#145a38' },
    hills:  { name: 'Hills',  f: 1, i: 2, l: 0, mv: 2, def: 0.5,  fill: '#432f12', edge: '#70501d' },
    dunes:  { name: 'Dunes',  f: 0, i: 1, l: 1, mv: 1, def: 0,    fill: '#4a3e15', edge: '#786424' },
    peak:   { name: 'Peaks',  f: 0, i: 1, l: 1, mv: 0, def: 0,    fill: '#2a2a44', edge: '#55557e' }
  };

  LR.SPECIALS = {
    wheat: { name: 'Wheat',     f: 2, i: 0, l: 0, on: ['grass', 'plains'], color: '#ffe600' },
    game:  { name: 'Game',      f: 1, i: 1, l: 0, on: ['forest'],          color: '#ff9933' },
    ore:   { name: 'Ore',       f: 0, i: 2, l: 0, on: ['hills', 'peak'],   color: '#c0c8d8' },
    fish:  { name: 'Fish',      f: 2, i: 0, l: 0, on: ['water'],           color: '#33ccff' },
    shard: { name: 'Glowshard', f: 0, i: 0, l: 3, on: ['dunes', 'hills', 'plains'], color: '#ff00ff' }
  };

  // Units. cls: melee | ranged | mounted | siege | civil.
  LR.UNITS = {
    pioneer:  { name: 'Pioneer',   abbr: 'PI', cls: 'civil',   cost: 30, str: 0,  mv: 2, tech: null, desc: 'Founds a city. Costs 1 population. Defenceless.' },
    warrior:  { name: 'Warrior',   abbr: 'WR', cls: 'melee',   cost: 20, str: 8,  mv: 2, tech: null, desc: 'Basic infantry.' },
    archer:   { name: 'Archer',    abbr: 'AR', cls: 'ranged',  cost: 28, str: 5,  rs: 8,  range: 2, mv: 2, tech: 'archery', desc: 'Shoots 2 hexes with no return fire. Weak in melee.' },
    spear:    { name: 'Spearman',  abbr: 'SP', cls: 'melee',   cost: 28, str: 11, mv: 2, tech: 'bronze', antiMounted: true, desc: '+100% vs mounted units.' },
    rider:    { name: 'Rider',     abbr: 'RD', cls: 'mounted', cost: 34, str: 12, mv: 4, tech: 'riding', desc: 'Fast. +50% vs ranged and siege. Can move after attacking. No terrain bonus.' },
    sword:    { name: 'Swordsman', abbr: 'SW', cls: 'melee',   cost: 42, str: 16, mv: 2, tech: 'iron', desc: 'Strong all-round infantry.' },
    catapult: { name: 'Catapult',  abbr: 'CT', cls: 'siege',   cost: 48, str: 5,  rs: 14, range: 2, mv: 2, tech: 'mathematics', desc: '+100% vs cities, −50% vs units. Needs protection.' },
    pike:     { name: 'Pikeman',   abbr: 'PK', cls: 'melee',   cost: 48, str: 18, mv: 2, tech: 'engineering', antiMounted: true, desc: '+100% vs mounted units.' },
    crossbow: { name: 'Crossbow',  abbr: 'XB', cls: 'ranged',  cost: 50, str: 9,  rs: 16, range: 2, mv: 2, tech: 'machinery', desc: 'Heavy ranged unit, no return fire.' },
    knight:   { name: 'Knight',    abbr: 'KN', cls: 'mounted', cost: 60, str: 22, mv: 4, tech: 'chivalry', desc: 'Heavy cavalry. +50% vs ranged and siege. Can move after attacking.' }
  };
  LR.UNIT_ORDER = ['pioneer', 'warrior', 'archer', 'spear', 'rider', 'sword', 'catapult', 'pike', 'crossbow', 'knight'];

  LR.BUILDINGS = {
    granary: { name: 'Granary', cost: 40, tech: 'agriculture', desc: '+2 food' },
    forge:   { name: 'Forge',   cost: 50, tech: 'bronze',      desc: '+2 industry' },
    library: { name: 'Library', cost: 45, tech: 'writing',     desc: '+2 lore, +15% lore' },
    walls:   { name: 'Walls',   cost: 45, tech: 'masonry',     desc: '+75 max HP, +5 city strength' },
    harbor:  { name: 'Harbor',  cost: 45, tech: 'sailing',     desc: '+1 food per worked water tile', needsWater: true },
    academy: { name: 'Academy', cost: 80, tech: 'philosophy',  desc: '+3 lore, +25% lore' },
    foundry: { name: 'Foundry', cost: 90, tech: 'engineering', desc: '+3 industry, +20% industry' }
  };
  LR.BUILDING_ORDER = ['granary', 'forge', 'library', 'walls', 'harbor', 'academy', 'foundry'];

  LR.WONDERS = {
    terraces:    { name: 'Verdant Terraces', cost: 110, tech: 'sailing',     desc: '+1 food in every city you own' },
    circle:      { name: 'Stone Circle',     cost: 110, tech: 'masonry',     desc: '+2 lore in every city you own' },
    citadel:     { name: 'Iron Citadel',     cost: 150, tech: 'engineering', desc: 'Your new units start as veterans (+25%)' },
    observatory: { name: 'Star Observatory', cost: 160, tech: 'astronomy',   desc: '+50% lore in this city' },
    spire:       { name: 'Lumen Spire',      cost: 180, tech: 'radiance',    desc: 'Completing it wins the game (Beacon victory)' }
  };
  LR.WONDER_ORDER = ['terraces', 'circle', 'citadel', 'observatory', 'spire'];

  // Tech tree. tier sets base cost. col/row place it in the tree overlay.
  LR.TECH_TIER_COST = [0, 30, 65, 110, 170, 220];
  LR.TECHS = {
    agriculture: { name: 'Agriculture',    tier: 1, req: [],                          row: 0 },
    archery:     { name: 'Archery',        tier: 1, req: [],                          row: 2 },
    bronze:      { name: 'Bronze Working', tier: 1, req: [],                          row: 4 },
    riding:      { name: 'Riding',         tier: 2, req: ['agriculture'],             row: 0 },
    sailing:     { name: 'Sailing',        tier: 2, req: ['agriculture'],             row: 1 },
    writing:     { name: 'Writing',        tier: 2, req: ['agriculture'],             row: 2 },
    masonry:     { name: 'Masonry',        tier: 2, req: ['bronze'],                  row: 3 },
    iron:        { name: 'Iron Working',   tier: 2, req: ['bronze'],                  row: 4 },
    chivalry:    { name: 'Chivalry',       tier: 3, req: ['riding', 'iron'],          row: 0 },
    philosophy:  { name: 'Philosophy',     tier: 3, req: ['writing', 'masonry'],      row: 1 },
    mathematics: { name: 'Mathematics',    tier: 3, req: ['writing', 'archery'],      row: 2 },
    engineering: { name: 'Engineering',    tier: 3, req: ['iron', 'masonry'],         row: 4 },
    astronomy:   { name: 'Astronomy',      tier: 4, req: ['philosophy', 'mathematics'], row: 1 },
    machinery:   { name: 'Machinery',      tier: 4, req: ['mathematics', 'engineering'], row: 3 },
    radiance:    { name: 'Radiance',       tier: 5, req: ['astronomy', 'engineering'], row: 2 }
  };
  LR.TECH_ORDER = Object.keys(LR.TECHS);

  // Houses. Index 0 is always the player in a normal game.
  LR.FACTIONS = [
    { key: 'tide',   name: 'Tidewardens',   leader: 'You',             color: '#00ffff', glow: 'rgba(0,255,255,',
      cities: ['Lanternhold', 'Saltmere', 'Brightwick', 'Kelda', 'Oarsend', 'Fenlight', 'Gullstone', 'Wyke', 'Marrow Bay', 'Tidesreach', 'Hollin', 'Dunmere'] },
    { key: 'vesh',   name: 'Vesh Dominion', leader: 'Archon Ysolde',   color: '#ff00ff', glow: 'rgba(255,0,255,',
      personality: { expand: 0.9, aggression: 1.3, science: 0.9, wonder: 0.6, attackRatio: 1.25 },
      cities: ['Veshara', 'Corvant', 'Myrr', 'Thessaly Gate', 'Olvane', 'Sable Reach', 'Druum', 'Kesh', 'Ivrel', 'Nocturne', 'Asht', 'Morrow'] },
    { key: 'aurum',  name: 'Aurum League',  leader: 'Magistra Oriel',  color: '#ffe600', glow: 'rgba(255,230,0,',
      personality: { expand: 1.3, aggression: 0.8, science: 1.2, wonder: 1.4, attackRatio: 1.6 },
      cities: ['Aurelon', 'Goldfield', 'Halcyon', 'Pellam', 'Sunmarch', 'Ostrel', 'Vintner', 'Caldwell', 'Brassby', 'Amberly', 'Corran', 'Sallow'] },
    { key: 'cinder', name: 'Cinder Clans',  leader: 'Warchief Brakka', color: '#ff8800', glow: 'rgba(255,136,0,',
      personality: { expand: 1.0, aggression: 1.5, science: 0.8, wonder: 0.4, attackRatio: 1.15 },
      cities: ['Emberhall', 'Ashkarn', 'Scorch', 'Grimfold', 'Kilnmouth', 'Redhollow', 'Smeltby', 'Charn', 'Brand', 'Tinder', 'Slagmoor', 'Pyre'] }
  ];
  LR.DEFAULT_PERSONALITY = { expand: 1.1, aggression: 1.0, science: 1.0, wonder: 1.0, attackRatio: 1.35 };

  LR.SIZES = {
    small:  { name: 'Small',  W: 18, H: 14, rivals: 1 },
    medium: { name: 'Medium', W: 22, H: 16, rivals: 2 },
    large:  { name: 'Large',  W: 26, H: 18, rivals: 3 }
  };
  LR.LENGTHS = { quick: { name: 'Quick', turns: 45 }, standard: { name: 'Standard', turns: 60 } };

  LR.DIFFS = {
    novice:    { name: 'Novice',    mult: 0.8,  warTurn: 30, capBonus: 0, desc: 'AI yields −20%, no AI attacks before turn 30. You start with an extra Warrior.' },
    captain:   { name: 'Captain',   mult: 1.0,  warTurn: 18, capBonus: 0, desc: 'A fair fight. AI may attack from turn 18.' },
    warlord:   { name: 'Warlord',   mult: 1.25, warTurn: 12, capBonus: 2, desc: 'AI yields +25%, unit cap +2, attacks from turn 12.' },
    sovereign: { name: 'Sovereign', mult: 1.5,  warTurn: 8,  capBonus: 2, desc: 'AI yields +50%, an extra Pioneer each, attacks from turn 8. Unlock: win on Warlord.' }
  };
  LR.DIFF_ORDER = ['novice', 'captain', 'warlord', 'sovereign'];

  LR.BANNERS = {
    none:   { name: 'No banner', desc: 'Start plain.', unlock: null },
    plough: { name: 'Banner of the Plough', desc: '+2 food in your capital.', unlock: 'Finish any game.' },
    forge:  { name: 'Banner of the Forge',  desc: 'Start knowing Bronze Working.', unlock: 'Win by Conquest.' },
    quill:  { name: 'Banner of the Quill',  desc: 'Start knowing Writing.', unlock: 'Win by Beacon.' },
    horn:   { name: 'Banner of the Horn',   desc: 'Start with an extra Warrior.', unlock: 'Win on Score.' }
  };
  LR.BANNER_ORDER = ['none', 'plough', 'forge', 'quill', 'horn'];

  LR.FOCI = {
    balanced: { name: 'Balanced', w: { f: 1.1, i: 1.0, l: 0.9 } },
    growth:   { name: 'Growth',   w: { f: 2.2, i: 0.7, l: 0.5 } },
    industry: { name: 'Industry', w: { f: 0.8, i: 2.0, l: 0.5 } },
    lore:     { name: 'Lore',     w: { f: 0.8, i: 0.6, l: 2.2 } }
  };

  LR.RULES = {
    cityMinDist: 3,
    unitCapBase: 3, unitCapPerCity: 2,
    pioneerCityCost: 6,
    cityBaseHP: 100, wallsHP: 75,
    cityHeal: 20,
    techCityScale: 0.06,
    growBase: 8, growPerPop: 4,
    ruinCount: 0.018 // per tile
  };
})();

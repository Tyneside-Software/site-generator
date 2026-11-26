// Shardline balance. Mechanical model follows Bloons TD 6 (layers, pierce,
// damage types, one upgrade path). Names, shapes, and numbers are original.

// pathClear matches the drawn road. Half of the 52px stroke, so a cell whose
// centre sits on the grass beside the verge can take a tower.
const FIELD = { w: 960, h: 640, cell: 40, cols: 24, rows: 16, pathClear: 26 };

const ROADS = [
  {
    name: "Kiln Road",
    line: "A long loop. The gate is on the right.",
    waypoints: [
      [-36, 156],
      [268, 156],
      [268, 324],
      [96, 324],
      [96, 508],
      [612, 508],
      [612, 156],
      [808, 156],
      [808, 508],
      [996, 508],
    ],
    scenery: [
      { kind: "pond", x: 448, y: 336, rx: 92, ry: 62, block: true },
      { kind: "stones", x: 692, y: 328, r: 34, block: true },
      { kind: "shrine", x: 404, y: 214, r: 32, block: true },
    ],
  },
  {
    name: "Switchback",
    line: "Five lanes, folded back on themselves.",
    waypoints: [
      [-40, 100],
      [860, 100],
      [860, 220],
      [100, 220],
      [100, 340],
      [860, 340],
      [860, 460],
      [100, 460],
      [100, 560],
      [1000, 560],
    ],
    scenery: [
      { kind: "shrine", x: 480, y: 160, r: 28, block: true },
      { kind: "stones", x: 480, y: 400, r: 28, block: true },
    ],
  },
  {
    name: "Cinder Bend",
    line: "The gate sits inside the bend.",
    waypoints: [
      [-40, 140],
      [800, 140],
      [800, 500],
      [180, 500],
      [180, 300],
      [620, 300],
    ],
    scenery: [
      { kind: "pond", x: 480, y: 400, rx: 70, ry: 44, block: true },
      { kind: "shrine", x: 360, y: 220, r: 28, block: true },
    ],
  },
  {
    name: "Quiet Gate",
    line: "The road climbs to a gate at the top.",
    waypoints: [
      [-40, 540],
      [700, 540],
      [700, 340],
      [200, 340],
      [200, 160],
      [860, 160],
      [860, 36],
    ],
    scenery: [
      { kind: "stones", x: 440, y: 450, r: 30, block: true },
      { kind: "shrine", x: 480, y: 250, r: 28, block: true },
    ],
  },
];

const START_GOLD = 650;
const START_LIVES = 50;
const SELL_RATE = 0.7;

const ENEMIES = {
  mote: { hp: 1, speed: 50, radius: 7, color: "#ffffff", children: [], immune: [], camo: false },
  spark: { hp: 1, speed: 68, radius: 8, color: "#5ce1ff", children: ["mote"], immune: [], camo: false },
  ember: { hp: 1, speed: 86, radius: 9, color: "#39ff14", children: ["spark"], immune: [], camo: false },
  flare: { hp: 1, speed: 114, radius: 10, color: "#ffe14a", children: ["ember"], immune: [], camo: false },
  cinder: { hp: 1, speed: 142, radius: 11, color: "#ff4d9a", children: ["flare"], immune: [], camo: false },
  plate: { hp: 1, speed: 48, radius: 13, color: "#d5dee6", children: ["flare", "flare"], immune: ["pierce"], camo: false },
  glimmer: { hp: 1, speed: 102, radius: 10, color: "#c084fc", children: ["ember"], immune: [], camo: true },
  geode: { hp: 12, speed: 54, radius: 16, color: "#ff9f1c", children: ["plate", "plate"], immune: [], camo: false },
  monolith: { hp: 180, speed: 30, radius: 26, color: "#b388ff", children: ["geode", "geode", "geode", "geode"], immune: [], camo: false },
};

const TOWERS = {
  quill: {
    name: "Quill",
    hotkey: "1",
    cost: 150,
    role: "Fast bolts. Plate shrugs them off.",
    blurb: "Fires a fast bolt. It pops one soft layer at a time. Plate shrugs the bolt off, and it cannot see a Glimmer.",
    attack: "bolt",
    range: 118,
    cooldown: 0.42,
    damage: 1,
    pierce: 1,
    shotSpeed: 580,
    damageType: "pierce",
    sees: false,
    bolts: 1,
    upgrades: {
      A: [
        { name: "Swift Fletching", cost: 90, text: "Shoots much faster.", fx: { cooldown: 0.28 } },
        { name: "Twin Quill", cost: 170, text: "A second bolt flies with the first.", fx: { bolts: 2 } },
      ],
      B: [
        { name: "Longnib", cost: 110, text: "Longer reach, and the bolt passes through.", fx: { range: 170, pierce: 2 } },
        { name: "Skewer", cost: 210, text: "The bolt runs through a whole file.", fx: { pierce: 6 } },
      ],
    },
  },
  kiln: {
    name: "Kiln",
    hotkey: "2",
    cost: 260,
    role: "Bursting pots. Cracks Plate.",
    blurb: "Throws a pot that bursts on the road. The blast cracks Plate and catches a pack. It cannot see a Glimmer.",
    attack: "bomb",
    range: 150,
    cooldown: 1.18,
    damage: 1,
    splash: 54,
    shotSpeed: 260,
    damageType: "blast",
    sees: false,
    bombs: 1,
    burn: 0,
    upgrades: {
      A: [
        { name: "Wide Mouth", cost: 150, text: "A wider blast.", fx: { splash: 82 } },
        { name: "Scorch", cost: 250, text: "Whatever survives keeps burning.", fx: { burn: 2.1 } },
      ],
      B: [
        { name: "Bellows", cost: 140, text: "Loads the next pot sooner.", fx: { cooldown: 0.78 } },
        { name: "Double Pot", cost: 230, text: "Two pots, one volley.", fx: { bombs: 2 } },
      ],
    },
  },
  prism: {
    name: "Prism",
    hotkey: "3",
    cost: 340,
    role: "Magic beam. Sees Glimmer.",
    blurb: "Fires a magic beam. This is the tower that can see a Glimmer.",
    attack: "beam",
    range: 136,
    cooldown: 0.64,
    damage: 1,
    damageType: "magic",
    sees: true,
    reveal: false,
    upgrades: {
      A: [
        { name: "Bright Beam", cost: 180, text: "Skips a layer. Damage 2.", fx: { damage: 2 } },
        { name: "Lance", cost: 300, text: "Skips two layers. Damage 3.", fx: { damage: 3 } },
      ],
      B: [
        { name: "Far Lens", cost: 160, text: "A much longer beam.", fx: { range: 210 } },
        { name: "Beacon", cost: 260, text: "Glimmers in range are revealed to every tower.", fx: { reveal: true } },
      ],
    },
  },
  briar: {
    name: "Briar",
    hotkey: "4",
    cost: 100,
    role: "Slows the road, then pricks it.",
    blurb: "Spreads a green tangle over the road. Anything inside walks at about two thirds of its pace, and the thorns prick it. Plate shrugs the prick off, but still slows. It cannot see a Glimmer.",
    attack: "aura",
    range: 84,
    cooldown: 0.5,
    damage: 1,
    damageType: "pierce",
    sees: false,
    slow: 0.62,
    slowDur: 0.4,
    root: 0,
    aura: 0.5,
    upgrades: {
      A: [
        { name: "Sap", cost: 70, text: "A heavier slow.", fx: { slow: 0.42 } },
        { name: "Root", cost: 130, text: "Pins the strongest foe in the tangle.", fx: { root: 1.15 } },
      ],
      B: [
        { name: "Thorns", cost: 70, text: "The tangle bites harder.", fx: { damage: 2 } },
        { name: "Ironbarb", cost: 140, text: "Barbs crack Plate.", fx: { damageType: "blast", damage: 2 } },
      ],
    },
  },
};

const TOWER_ORDER = ["quill", "kiln", "prism", "briar"];

// Twenty waves. Gold from a perfect clear equals total hit points popped.
const WAVES = [
  { hint: "Quills are enough. Build where the road folds back on itself.", groups: [{ type: "mote", count: 14, gap: 0.48 }] },
  { groups: [{ type: "mote", count: 18, gap: 0.4 }] },
  { groups: [{ type: "mote", count: 10, gap: 0.36 }, { type: "spark", count: 8, gap: 0.42 }] },
  { groups: [{ type: "spark", count: 16, gap: 0.36 }] },
  { groups: [{ type: "spark", count: 8, gap: 0.32 }, { type: "ember", count: 10, gap: 0.4 }] },
  { groups: [{ type: "ember", count: 8, gap: 0.34 }, { type: "flare", count: 8, gap: 0.4 }] },
  { hint: "Plate shrugs off quills. Crack it with a kiln or a prism.", groups: [{ type: "plate", count: 5, gap: 0.85 }] },
  { groups: [{ type: "flare", count: 14, gap: 0.32 }, { type: "spark", count: 8, gap: 0.28 }] },
  { hint: "Glimmers hide from quills and kilns. A prism can see them.", groups: [{ type: "glimmer", count: 8, gap: 0.55 }, { type: "ember", count: 6, gap: 0.36 }] },
  { groups: [{ type: "flare", count: 8, gap: 0.3 }, { type: "plate", count: 6, gap: 0.7 }, { type: "glimmer", count: 4, gap: 0.5 }] },
  { groups: [{ type: "cinder", count: 14, gap: 0.32 }] },
  { groups: [{ type: "plate", count: 8, gap: 0.55 }, { type: "cinder", count: 8, gap: 0.3 }] },
  { hint: "Geodes are thick. What they shed still has to be popped.", groups: [{ type: "geode", count: 3, gap: 1.1 }, { type: "flare", count: 8, gap: 0.28 }] },
  { groups: [{ type: "glimmer", count: 10, gap: 0.4 }, { type: "cinder", count: 10, gap: 0.28 }] },
  { groups: [{ type: "geode", count: 5, gap: 0.95 }, { type: "plate", count: 6, gap: 0.45 }] },
  { groups: [{ type: "plate", count: 10, gap: 0.42 }, { type: "glimmer", count: 8, gap: 0.36 }] },
  { groups: [{ type: "geode", count: 6, gap: 0.8 }, { type: "cinder", count: 12, gap: 0.26 }] },
  { groups: [{ type: "geode", count: 8, gap: 0.7 }, { type: "plate", count: 8, gap: 0.36 }] },
  { groups: [{ type: "cinder", count: 12, gap: 0.24 }, { type: "glimmer", count: 8, gap: 0.32 }, { type: "geode", count: 8, gap: 0.62 }] },
  { hint: "The Monolith. Slow it, crack it, and do not let it reach the gate.", groups: [{ type: "monolith", count: 1, gap: 0.5 }, { type: "geode", count: 4, gap: 0.85 }, { type: "plate", count: 8, gap: 0.4 }] },
];

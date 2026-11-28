// Shardline balance. Mechanical model follows Bloons TD 6 (layers, pierce,
// damage types, one upgrade path). Names, shapes, and numbers are original.

// pathClear matches the drawn road. Half of the 52px stroke, so a cell whose
// centre sits on the grass beside the verge can take a tower.
const FIELD = { w: 960, h: 640, cell: 40, cols: 24, rows: 16, pathClear: 26 };

const ROADS = [
  {
    name: "Kiln Road",
    line: "A long walk, then the gate.",
    waypoints: [
      [-36, 80],
      [760, 80],
      [760, 300],
      [240, 300],
      [240, 460],
      [760, 460],
      [760, 580],
      [996, 580],
    ],
    scenery: [
      { kind: "pond", x: 480, y: 190, rx: 78, ry: 42, block: true },
      { kind: "shrine", x: 460, y: 380, r: 26, block: true },
      { kind: "stones", x: 520, y: 530, r: 26, block: true },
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
      [-40, 560],
      [760, 560],
      [760, 400],
      [140, 400],
      [140, 240],
      [820, 240],
      [820, 100],
      [220, 100],
      [220, -40],
    ],
    scenery: [
      { kind: "stones", x: 450, y: 480, r: 26, block: true },
      { kind: "shrine", x: 480, y: 320, r: 26, block: true },
    ],
  },
];

const START_GOLD = 650;
const START_LIVES = 50;
const SELL_RATE = 1;

const ENEMIES = {
  mote: { hp: 1, speed: 88, radius: 7, color: "#ffffff", children: [], immune: [], camo: false, note: "The smallest body. One pop." },
  spark: { hp: 1, speed: 108, radius: 8, color: "#5ce1ff", children: ["mote"], immune: [], camo: false, note: "A little faster than a Mote." },
  ember: { hp: 1, speed: 126, radius: 9, color: "#39ff14", children: ["spark"], immune: [], camo: false, note: "Faster still." },
  flare: { hp: 1, speed: 148, radius: 10, color: "#ffe14a", children: ["ember"], immune: [], camo: false, note: "Fast. A Plate sheds two of these." },
  cinder: { hp: 1, speed: 172, radius: 11, color: "#ff4d9a", children: ["flare"], immune: [], camo: false, note: "The fastest body. A Pyre sheds these." },
  plate: { hp: 1, speed: 70, radius: 13, color: "#d5dee6", children: ["flare", "flare"], immune: ["pierce"], camo: false, note: "A quill shatters on it. A kiln cracks it." },
  bulwark: { hp: 12, speed: 58, radius: 15, color: "#7f8c99", children: ["plate"], immune: ["pierce"], camo: false, note: "Thicker than Plate. A quill still does nothing. A kiln or a prism cracks it." },
  clinker: { hp: 1, speed: 46, radius: 14, color: "#6a5344", children: ["spark", "spark"], immune: ["blast"], camo: false, note: "Fired clay. A kiln cannot melt it. A quill chips it." },
  glimmer: { hp: 1, speed: 132, radius: 10, color: "#c084fc", children: ["ember"], immune: [], resist: ["pierce", "blast", "laser"], camo: true, note: "Hides from a quill and a kiln. Anything but magic bites for half. A prism can see it, and the hard beam pops it." },
  veil: { hp: 80, speed: 42, radius: 22, color: "#8b6cff", children: ["glimmer", "glimmer", "glimmer", "glimmer"], immune: [], resist: ["pierce", "blast", "laser"], camo: true, note: "A large Glimmer. It hides, and it is thick. Anything but magic bites for half. A prism can see it. It sheds Glimmers." },
  geode: { hp: 12, speed: 48, radius: 16, color: "#ff9f1c", children: ["plate", "plate"], immune: [], camo: false, note: "A quill chews the shell. Plates walk out." },
  spire: { hp: 48, speed: 40, radius: 18, color: "#d7c4ff", children: ["plate", "plate"], immune: [], camo: false, note: "Thick. A heavy quill chews it." },
  monolith: { hp: 162, speed: 34, radius: 26, color: "#b388ff", children: ["geode", "geode"], immune: [], camo: false, note: "The shell. A late one is thicker than this base. The drone can stay for what it sheds." },
  cairn: { hp: 280, speed: 22, radius: 34, color: "#d08a45", children: ["spire"], immune: [], camo: false, note: "Slow. A Spire walks out." },
  pyre: { hp: 96, speed: 46, radius: 24, color: "#ff5a1f", children: ["cinder", "cinder", "cinder", "cinder", "cinder", "cinder", "cinder", "cinder"], immune: [], camo: false, note: "Pops into a crowd of fast Cinders." },
  pillar: { hp: 100, speed: 36, radius: 18, color: "#9ec4ff", children: ["plate", "plate"], immune: [], camo: false, note: "A pale column. Plates walk out." },
  crag: { hp: 240, speed: 16, radius: 40, color: "#8ea384", children: ["geode", "geode", "geode"], immune: [], camo: false, note: "Slow and wide. Three Geodes walk out." },
  coil: { hp: 108, speed: 56, radius: 22, color: "#ff6a3d", children: ["cinder", "cinder", "cinder", "cinder", "cinder", "cinder"], immune: [], camo: false, note: "Quick. Cinders walk out." },
  gyre: { hp: 320, speed: 22, radius: 40, color: "#3d5cff", children: ["coil", "coil", "coil"], immune: [], camo: false, note: "Slow and blue. Three Coils walk out, and those shed Cinders." },
  maelstrom: { hp: 480, speed: 14, radius: 52, color: "#1c2f8a", children: ["gyre", "gyre", "gyre"], immune: [], camo: false, note: "Slow. Three Gyres walk out, and those shed Coils." },
  obelisk: { hp: 180, speed: 24, radius: 22, color: "#e4c56a", children: ["pillar", "pillar"], immune: [], camo: false, note: "Two Pillars walk out." },
  gloam: { hp: 140, speed: 24, radius: 26, color: "#7ee0d0", children: ["glimmer", "glimmer", "glimmer", "glimmer", "glimmer", "glimmer"], immune: [], camo: false, note: "The lantern can be seen. The Glimmers inside cannot, until something reveals them." },
  hearth: { hp: 200, speed: 18, radius: 36, color: "#a84832", children: ["spire", "spire", "spire"], immune: [], camo: false, note: "Slow. Three Spires walk out." },
  sliver: { hp: 72, speed: 64, radius: 14, color: "#d7fff6", children: ["spire"], immune: [], camo: false, note: "Fast. A Spire walks out when it pops." },
  coffer: { hp: 168, speed: 26, radius: 28, color: "#c4a15a", children: ["bulwark", "bulwark"], immune: [], camo: false, note: "The chest takes a quill. The Bulwarks it sheds do not." },
  barrow: { hp: 360, speed: 12, radius: 44, color: "#5c5478", children: ["monolith", "monolith", "monolith"], immune: [], camo: false, note: "Slow. Three Monoliths walk out. The drone stays for them." },
  henge: { hp: 520, speed: 8, radius: 54, color: "#8a93a8", children: ["barrow", "barrow", "barrow"], immune: [], camo: false, note: "Slow. Three Barrows walk out, and those shed Monoliths." },
  brick: { hp: 24, speed: 28, radius: 20, color: "#9a4530", children: ["clinker", "clinker", "clinker"], immune: ["blast"], camo: false, note: "A big Clinker. A kiln still cannot melt it. A quill chips it." },
  clamp: { hp: 160, speed: 14, radius: 40, color: "#3f322c", children: ["brick", "brick", "brick"], immune: ["blast"], camo: false, note: "Slow. Three Bricks walk out. A kiln cannot melt any of that clay." },
  keep: { hp: 280, speed: 9, radius: 48, color: "#241814", children: ["clamp", "clamp", "clamp"], immune: ["blast"], camo: false, note: "Slow. Three Clamps walk out. A kiln cannot melt any of that clay." },
  bonfire: { hp: 180, speed: 22, radius: 32, color: "#ff8a2a", children: ["cinder", "cinder", "cinder", "cinder", "cinder", "cinder", "cinder", "cinder", "cinder", "cinder", "cinder", "cinder"], immune: [], camo: false, note: "A rush of Cinders walks out. They are the fastest bodies on the road." },
  inferno: { hp: 320, speed: 16, radius: 42, color: "#ff2e1a", children: ["pyre", "pyre", "pyre"], immune: [], camo: false, note: "Slow. Three Pyres walk out, and those shed fast Cinders." },
  caldera: { hp: 480, speed: 10, radius: 52, color: "#6b1c12", children: ["inferno", "inferno", "inferno"], immune: [], camo: false, note: "Slow. Three Infernos walk out, and those shed Pyres." },
};

const TOWERS = {
  quill: {
    name: "Quill",
    hotkey: "1",
    cost: 150,
    role: "Fast bolts. Short reach.",
    blurb: "The fast gun, with a short reach. The swift path shreds a file while the foe stays in front of it. The heavy path bites a thick body, and still does 1 to anything thin. It shatters on Plate, chips Clinker and Brick, and cannot see a Glimmer.",
    attack: "bolt",
    range: 76,
    cooldown: 0.2,
    damage: 1,
    pierce: 1,
    shotSpeed: 580,
    damageType: "pierce",
    sees: false,
    bolts: 1,
    upgrades: {
      A: [
        { name: "Swift Fletching", cost: 90, text: "Shoots much faster at that one foe.", fx: { cooldown: 0.16 } },
        { name: "Twin Quill", cost: 170, text: "A second bolt into the same foe.", fx: { bolts: 2 } },
        { name: "Tripoint", cost: 360, text: "Three bolts, a little faster. Still one foe.", fx: { bolts: 3, cooldown: 0.13 } },
        { name: "Quickshaft", cost: 530, text: "The same three bolts, fired faster.", fx: { cooldown: 0.11 } },
        { name: "Stormquill", cost: 700, text: "A fourth bolt into that one foe.", fx: { bolts: 4, cooldown: 0.11 } },
      ],
      B: [
        { name: "Longnib", cost: 110, text: "A little further. Still a short reach.", fx: { range: 88 } },
        { name: "Deepnib", cost: 210, text: "Damage 3 to a thick body. A small foe still takes 1.", fx: { thick: 3 } },
        { name: "Gorepoint", cost: 400, text: "Damage 8 to a thick body. It fires slower.", fx: { thick: 8, cooldown: 0.32 } },
        { name: "Spitshaft", cost: 650, text: "Damage 14 when the body is at least that thick. A little further, and it fires slower.", fx: { thick: 14, range: 96, cooldown: 0.4 } },
        { name: "Heartspike", cost: 1100, text: "Damage 18 when the body is at least that thick, fired a little faster. Anything thinner takes 1.", fx: { thick: 18, range: 96, cooldown: 0.36 } },
      ],
    },
  },
  kiln: {
    name: "Kiln",
    hotkey: "2",
    cost: 260,
    role: "Blast a pack. Cracks Plate.",
    blurb: "Cracks Plate, and shatters on Clinker, Brick, and Clamp. One hot pot and one volley are the crowd control. A further pot is a poor trade for a laser. The children still walk out. The kiln by the gate throws a little further, so those children stay in reach. It cannot see a Glimmer.",
    attack: "bomb",
    range: 124,
    cooldown: 1.18,
    damage: 1,
    splash: 58,
    shotSpeed: 260,
    damageType: "blast",
    sees: false,
    bombs: 1,
    burn: 0,
    upgrades: {
      A: [
        { name: "Wide Mouth", cost: 150, text: "A wider blast.", fx: { splash: 96 } },
        { name: "Scorch", cost: 250, text: "Whatever survives keeps burning.", fx: { burn: 3.2 } },
        { name: "Kilnbelly", cost: 420, text: "Each pot hits for 2 and spreads further.", fx: { splash: 108, damage: 2 } },
        { name: "Cinderbath", cost: 680, text: "Damage 3. A wider blast, and the burn lasts longer.", fx: { splash: 124, damage: 3, burn: 4.2 } },
        { name: "Magma Mouth", cost: 980, text: "Damage 4. A wider blast, and the burn lasts longer.", fx: { splash: 150, damage: 4, burn: 6 } },
      ],
      B: [
        { name: "Bellows", cost: 140, text: "Throws each pot faster.", fx: { cooldown: 0.82 } },
        { name: "Double Pot", cost: 230, text: "Two pots, one volley.", fx: { bombs: 2 } },
        { name: "Triple Pot", cost: 400, text: "Three pots, thrown faster.", fx: { bombs: 3, cooldown: 0.7 } },
        { name: "Drumfire", cost: 640, text: "Four pots, thrown faster.", fx: { bombs: 4, cooldown: 0.58 } },
        { name: "Volley", cost: 920, text: "Six pots, thrown faster.", fx: { bombs: 6, cooldown: 0.5 } },
      ],
    },
  },
  prism: {
    name: "Prism",
    hotkey: "3",
    cost: 260,
    role: "Long beam. Sees Glimmer and Veil.",
    blurb: "The only tower that sees a Glimmer or a Veil. One path is the hard beam: one foe at a time, and the shot that cracks a single Bulwark. The other reaches further, and from Beacon on it shows what hides to every tower. Magic cracks Plate, Clinker, and Brick.",
    attack: "beam",
    range: 150,
    cooldown: 0.78,
    damage: 1,
    damageType: "magic",
    sees: true,
    reveal: false,
    revealTime: 0.3,
    upgrades: {
      A: [
        { name: "Bright Beam", cost: 180, text: "Damage 2. Still one foe. The layers inside walk out.", fx: { damage: 2 } },
        { name: "Lance", cost: 300, text: "Damage 3. Still one foe.", fx: { damage: 3 } },
        { name: "Sever", cost: 560, text: "Damage 5, fired faster. Still one foe.", fx: { damage: 5, cooldown: 0.7 } },
        { name: "White Ray", cost: 900, text: "Damage 8, fired faster.", fx: { damage: 8, cooldown: 0.64 } },
        { name: "Lancespire", cost: 1400, text: "Damage 12, fired faster. Still one foe.", fx: { damage: 12, cooldown: 0.58 } },
      ],
      B: [
        { name: "Far Lens", cost: 160, text: "A longer beam.", fx: { range: 160 } },
        { name: "Beacon", cost: 260, text: "Glimmers in range are revealed to every tower.", fx: { reveal: true } },
        { name: "Lantern", cost: 480, text: "Further reach. Damage 2, and the reveal lingers.", fx: { range: 175, revealTime: 0.7, damage: 2 } },
        { name: "Procession", cost: 760, text: "Further reach. The reveal lasts longer.", fx: { range: 185, revealTime: 1, damage: 2 } },
        { name: "Daybreak", cost: 1200, text: "Further reach. Damage 3, and Glimmers stay revealed.", fx: { range: 200, revealTime: 1.4, damage: 3 } },
      ],
    },
  },
  briar: {
    name: "Briar",
    hotkey: "4",
    cost: 100,
    role: "Slows the road for the quill.",
    blurb: "The partner for a short quill. A root holds one thick body still. A clinging slow keeps a whole file walking slowly after they leave. The prick is weak and will not crack Plate. It cannot see a Glimmer.",
    attack: "aura",
    range: 92,
    cooldown: 2.2,
    damage: 1,
    damageType: "pierce",
    sees: false,
    slow: 0.5,
    slowDur: 0.7,
    root: 0,
    rootCd: 3.3,
    aura: 2.2,
    upgrades: {
      A: [
        { name: "Sap", cost: 70, text: "A heavier slow.", fx: { slow: 0.4 } },
        { name: "Root", cost: 130, text: "Pins the strongest foe in the tangle.", fx: { root: 0.7 } },
        { name: "Taproot", cost: 240, text: "A longer pin, and a slightly heavier slow.", fx: { slow: 0.38, root: 0.9 } },
        { name: "Holdfast", cost: 420, text: "A longer pin. The next body is pinned faster.", fx: { root: 1.05, rootCd: 2.8 } },
        { name: "Worldroot", cost: 700, text: "Holds longer, then lets it creep.", fx: { slow: 0.42, root: 1.15, rootCd: 2.6 } },
      ],
      B: [
        { name: "Thorns", cost: 70, text: "Pricks faster. Still a light bite.", fx: { aura: 1.5 } },
        { name: "Hookthorn", cost: 140, text: "The slow clings longer after they leave the tangle.", fx: { slowDur: 1.8, slow: 0.5 } },
        { name: "Barbcoil", cost: 240, text: "Pricks faster. The slow clings longer.", fx: { aura: 1.05, slowDur: 2.2 } },
        { name: "Snareline", cost: 420, text: "A faster prick. The slow clings further down the road.", fx: { aura: 0.75, slowDur: 2.8, slow: 0.5 } },
        { name: "Clutchthorn", cost: 700, text: "Pricks faster, and the slow follows them further.", fx: { aura: 0.55, slowDur: 3.4, slow: 0.5 } },
      ],
    },
  },
  hive: {
    name: "Hive",
    hotkey: "5",
    cost: 420,
    role: "One drone per fat shell.",
    blurb: "Locks a foe inside the ring. The drone follows that foe until it pops, stays with everything that body sheds, and flies home once those descendants are gone. It will not lock a Plate or a Bulwark on its own. Up to three drones, one foe each. The finished brood bites harder. A keener drone is for one fat shell: two drones will not share it, and a body of 1200 or more takes 6 from each bolt. That outbites a heavy quill on that one body. A poor buy against a file. It cannot see a Glimmer.",
    attack: "drone",
    range: 116,
    cooldown: 0.2,
    damage: 1,
    pierce: 1,
    shotSpeed: 560,
    damageType: "pierce",
    sees: false,
    bolts: 1,
    drones: 1,
    droneSpeed: 220,
    upgrades: {
      A: [
        { name: "Second Drone", cost: 180, text: "A second drone. Each locks its own foe.", fx: { drones: 2 } },
        { name: "Twin Tempo", cost: 260, text: "Those two bite faster.", fx: { cooldown: 0.16 } },
        { name: "Third Drone", cost: 460, text: "Three drones out. Still one foe each.", fx: { drones: 3 } },
        { name: "Twin Brood", cost: 740, text: "Two bolts from each drone. They bite slower. Still one foe each.", fx: { bolts: 2, cooldown: 0.3 } },
        { name: "Brood", cost: 1080, text: "Those two bolts come faster. Each drone finishes what its foe sheds, then flies home.", fx: { bolts: 2, cooldown: 0.28 } },
      ],
      B: [
        { name: "Keen Sting", cost: 170, text: "The one drone bites faster. It stays with what that body sheds, then flies home.", fx: { cooldown: 0.16 } },
        { name: "Barbed Sting", cost: 290, text: "A faster bite on that one body.", fx: { cooldown: 0.13 } },
        { name: "Twin Sting", cost: 560, text: "Two bolts into the body it is following.", fx: { bolts: 2, cooldown: 0.15 } },
        { name: "Deep Sting", cost: 860, text: "The two bolts come faster.", fx: { cooldown: 0.12 } },
        // Two bolts of 6 every 0.11s is about 109 a second. A Heartspike is 18
        // every 0.36s, about 50 a second, and only while the shell sits in its
        // short reach. The keen drone stays on the shell. 1200 is under the
        // wave-72 shell and above the 720 shell, so a thinner body still takes 1.
        // Wave 77 is 3000 so this one drone still cannot finish both. At the
        // old 2700, thick 6 already could. Do not raise the bite without
        // rechecking that pair.
        { name: "Shellsting", cost: 1240, text: "Each bolt does 6 to a body of 1200 or more, fired a little faster. Anything thinner takes 1.", fx: { bolts: 2, cooldown: 0.11, thick: 6, thickAt: 1200 } },
      ],
    },
  },
  // One damage to a normal body, on a slow tick, so it does not outbite a quill
  // or a prism there. The heavy bite is only for a body that shrugs off pierce,
  // and the surplus does not spill. Autoplay buys two once the practised set
  // can hold: this bite, then a longer beam.
  laser: {
    name: "Laser",
    hotkey: "6",
    cost: 340,
    role: "Long beam. One Plate at a time.",
    blurb: "A solid beam. It stays on one foe until that body dies or walks out of range, then it takes the next Plate or Bulwark it can reach. It leaves a softer body when a Plate or a Bulwark comes into range. Those take the heavy bite. Anything else takes 1. It does not splash, and it cannot see a Glimmer or a Veil. It is the better buy once two kilns are down.",
    attack: "laser",
    range: 150,
    cooldown: 0.95,
    damage: 1,
    plate: 4,
    damageType: "laser",
    sees: false,
    upgrades: {
      A: [
        { name: "Hard Glass", cost: 160, text: "Damage 5 to Plate and Bulwark. Anything else still takes 1.", fx: { plate: 5 } },
        { name: "Deep Glass", cost: 280, text: "Damage 8 to a body a quill cannot bite.", fx: { plate: 8 } },
        { name: "White Bore", cost: 500, text: "Damage 11 to Plate and Bulwark. Still one foe.", fx: { plate: 11 } },
        { name: "Platebore", cost: 820, text: "Damage 14 to a body a quill cannot bite.", fx: { plate: 14 } },
        { name: "Heartglass", cost: 1200, text: "Damage 30 to Plate and Bulwark, fired faster. Anything else still takes 1.", fx: { plate: 30, cooldown: 0.78 } },
      ],
      B: [
        { name: "Far Glass", cost: 140, text: "A longer beam.", fx: { range: 168 } },
        { name: "Long Glass", cost: 240, text: "Further still. Still one foe.", fx: { range: 186 } },
        { name: "Keen Glass", cost: 420, text: "Further, and the beam ticks a little faster.", fx: { range: 200, cooldown: 0.92 } },
        { name: "White Reach", cost: 680, text: "Further. Damage 4 to Plate and Bulwark.", fx: { range: 214, plate: 4 } },
        { name: "Dayglass", cost: 980, text: "The longest beam. It ticks faster. Damage 8 to a body a quill cannot bite.", fx: { range: 228, cooldown: 0.82, plate: 8 } },
      ],
    },
  },
};

const TOWER_ORDER = ["quill", "kiln", "prism", "briar", "hive", "laser"];

// The first twenty waves are authored. Popping pays 1 gold per hit point, and a
// cleared wave also pays `pay`. The file before the first Plate, and the file
// before the first Glimmer, pays for that tower even if the purse was empty.
// Wave 19 rehearses the Monolith. The road does not end there.
const WAVES = [
  { pay: 70, hint: "A quill chews one foe at a time. The bend is where it keeps firing.", groups: [{ type: "mote", count: 16, gap: 0.45 }] },
  { pay: 70, groups: [{ type: "spark", count: 12, gap: 0.3 }] },
  { pay: 70, groups: [{ type: "mote", count: 8, gap: 0.28 }, { type: "spark", count: 8, gap: 0.26 }, { type: "ember", count: 6, gap: 0.3 }] },
  { pay: 80, hint: "The next file pays for a kiln. Plates follow it.", groups: [{ type: "ember", count: 14, gap: 0.28 }] },
  { pay: 210, groups: [{ type: "flare", count: 16, gap: 0.34 }] },
  { pay: 40, hint: "Plate shrugs off quills. Crack it with a kiln.", groups: [{ type: "plate", count: 3, gap: 1.1 }] },
  { pay: 60, groups: [{ type: "flare", count: 10, gap: 0.32 }, { type: "spark", count: 10, gap: 0.28 }] },
  { pay: 210, hint: "This file pays for a prism. Glimmers follow it.", groups: [{ type: "ember", count: 10, gap: 0.34 }, { type: "flare", count: 8, gap: 0.4 }] },
  { pay: 50, hint: "Glimmers hide from quills and kilns. A prism can see them.", groups: [{ type: "glimmer", count: 4, gap: 1.4 }, { type: "ember", count: 4, gap: 0.5 }] },
  { pay: 50, hint: "Clinker shrugs off a kiln. Chip it with a quill.", groups: [{ type: "clinker", count: 6, gap: 0.9 }, { type: "plate", count: 5, gap: 0.75, hold: 1.4 }] },
  { pay: 40, hint: "Cinders are fast. A wider blast, or a second pot, catches the rush.", groups: [{ type: "cinder", count: 12, gap: 0.28 }] },
  { pay: 40, groups: [{ type: "cinder", count: 10, gap: 0.5 }] },
  { pay: 40, hint: "A tight pack of Plate. Faster pots crack more of them.", groups: [{ type: "plate", count: 8, gap: 0.3 }] },
  { pay: 190, hint: "A quill chews a Geode's shell. The pay is for a Beacon: the next Glimmers are too many for one beam.", groups: [{ type: "geode", count: 2, gap: 1.3 }, { type: "spark", count: 8, gap: 0.3 }] },
  { pay: 30, hint: "More Glimmers than one beam can chew. A Beacon lets the others see.", groups: [{ type: "glimmer", count: 12, gap: 0.34 }, { type: "cinder", count: 8, gap: 0.3 }] },
  { pay: 20, hint: "A Spire is thick. A heavy quill chews it. It sheds Plate.", groups: [{ type: "spire", count: 1, gap: 0.5 }, { type: "flare", count: 8, gap: 0.32 }] },
  { groups: [{ type: "geode", count: 2, gap: 1.05 }, { type: "plate", count: 6, gap: 0.48 }, { type: "cinder", count: 8, gap: 0.3 }] },
  { groups: [{ type: "spire", count: 1, gap: 0.4 }, { type: "geode", count: 2, gap: 1.0 }, { type: "plate", count: 4, gap: 0.55 }, { type: "glimmer", count: 6, gap: 0.4 }, { type: "cinder", count: 4, gap: 0.32 }] },
  { hint: "One step smaller than the Monolith. If this leaks, the Monolith will.", groups: [{ type: "spire", count: 1, gap: 0.4 }, { type: "geode", count: 3, gap: 0.9 }, { type: "plate", count: 5, gap: 0.5 }, { type: "glimmer", count: 8, gap: 0.36 }, { type: "cinder", count: 6, gap: 0.3 }] },
  { hint: "The Monolith walks. A quill bites, a prism tracks it, a kiln cracks what it sheds.", groups: [{ type: "monolith", count: 1, gap: 0.5 }, { type: "plate", count: 5, gap: 0.5 }, { type: "glimmer", count: 8, gap: 0.36 }, { type: "cinder", count: 6, gap: 0.3 }] },
];

// Waves 21 through 200 are the charted curve. Wave 201 through 300 are measured
// too: the same slope, with the caps rising slowly enough that a ranked road
// still holds. Past that, here be dragons. A group `hp` replaces that body's own hit points and
// leaves its children alone. Thick shells and
// Bulwarks grow faster than a rank-2 tower can chew, which is what the later
// ranks are for. Swarm counts grow slower, so a handful of grown towers beat
// a verge full of base ones, and still fall behind if the ranks stop.
const LATE_KINDS = ["rush", "plates", "glimmers", "boss", "file", "mixed", "bulwark", "parade"];

function lateGap(value, floor) {
  return Math.round(Math.max(floor, value) * 100) / 100;
}

function lateCount(base, step, per, cap) {
  return Math.max(1, Math.min(cap, Math.round(base + step * per)));
}

function snapThick(hp) {
  return Math.max(36, Math.round(hp / 36) * 36);
}

function lateBossHp(n) {
  const step = Math.max(0, n - 20);
  // Through wave 80 the shell is tuned to survive the opening and pop on the
  // far fold. The same quadratic then walks the children out of a ranked
  // defence. Past that hinge the shell still thickens, slowly enough that
  // the chase finishes it with road left.
  const curved = 420 + step * 13 + step * step * 0.1;
  if (step <= 60) return snapThick(curved);
  const hinge = 420 + 60 * 13 + 60 * 60 * 0.1;
  const linear = snapThick(hinge + (step - 60) * 22);
  if (n <= 200) return linear;
  // A fast Coil on Kiln Road was leaving with a scrap of health. Past the
  // chart the shell still thickens, at a step that chase can finish.
  const chart = snapThick(hinge + (180 - 60) * 22);
  return snapThick(chart + (n - 200) * 3);
}

function lateBulwarkHp(n) {
  const step = Math.max(0, n - 20);
  // The pack used to die under a carpet of pots. Nine kilns and the lasers
  // crack the walls, and a swift quill on the gate takes what they shed.
  // The late walls thicken more slowly so the last one is not still walking
  // when the children start.
  const curved = Math.round(18 + step * 1.5 + step * step * 0.008);
  if (n <= 200) return curved;
  // Twelve walls at the chart thickness still fall on Kiln Road once they
  // thicken further. Past the chart the pack stays that thick. The shells
  // and the longer files are what keep climbing.
  const chartStep = 180;
  return Math.round(18 + chartStep * 1.5 + chartStep * chartStep * 0.008);
}

function pastChartCap(n, cap) {
  if (n <= 200) return cap;
  return cap + Math.ceil((n - 200) / 25);
}

function pastChartWalls(n, cap) {
  if (n <= 200) return cap;
  return cap + Math.floor((n - 200) / 40);
}

function latePay(n) {
  const step = n - 20;
  if (step <= 20) return 110;
  if (step <= 60) return 150;
  if (step <= 120) return 190;
  return 230;
}

function lateHint(kind, shape) {
  if (shape === "pair") return "Two shells, one after the other. A brood can lock each one. One keener drone cannot.";
  if (shape === "trio") return "Three Pillars, spaced along the road. Each sheds Plate.";
  if (shape === "cairn") return "A slow Cairn. It sheds a Spire when it pops.";
  if (shape === "pyre") return "A Pyre pops into a crowd of Cinders.";
  if (shape === "crag") return "A slow Crag. It sheds three Geodes, and the drone stays for them.";
  if (shape === "brace") return "A shell and a Cairn on the road together. Two drones, two foes.";
  if (shape === "coil") return "Two Coils, one after the other. Each drone can lock one.";
  if (shape === "gyre") return "Two Gyres, spaced apart. Each breaks into three Coils. Each drone can lock one.";
  if (shape === "obelisk") return "An Obelisk. It sheds two Pillars.";
  if (shape === "gloam") return "A Gloam. It sheds Glimmers. A Beacon lets every tower see them.";
  if (shape === "hearth") return "A Hearth. It sheds three Spires. A brood can lock each one.";
  if (shape === "sliver") return "A Sliver. It runs, then sheds a Spire. The drone can stay for that.";
  if (shape === "coffer") return "A Coffer. It sheds two Bulwarks. Pierce will not crack those.";
  if (shape === "barrow") return "A slow Barrow. It breaks into three Monoliths. The drone stays for them.";
  if (shape === "clamp") return "A slow Clamp. It breaks into Bricks. A kiln cannot melt them. A quill can.";
  if (shape === "bonfire") return "A Bonfire. It sheds a rush of Cinders.";
  if (shape === "inferno") return "A slow Inferno. It breaks into three Pyres, and those shed fast Cinders.";
  if (shape === "henge") return "A slow Henge. It breaks into three Barrows. The drones stay for them.";
  if (shape === "maelstrom") return "A slow Maelstrom. It breaks into three Gyres. Each drone can lock one.";
  if (shape === "caldera") return "A slow Caldera. It breaks into three Infernos, and those shed Pyres.";
  if (shape === "keep") return "A slow Keep. It breaks into Clamps. A kiln cannot melt them. A quill can.";
  if (kind === "boss" || kind === "parade") return "A thicker shell. A hive follows it. A briar holds it for the quill.";
  if (kind === "glimmers") return "More Glimmers than one beam can chew. A Beacon lets the others see.";
  if (kind === "bulwark") return "Pierce will not crack a Bulwark. A laser holds one. A hotter kiln cracks a pack.";
  if (kind === "plates") return "A longer plate file. A laser holds one. A blast cracks the pack.";
  if (kind === "rush") return "A fast file, then a second beat of it.";
  if (kind === "file") return "A spaced file. A wider burn finishes what the pot missed.";
  if (kind === "mixed") return "Plates, then Glimmers, then a fast file.";
  return "";
}

// The practised guns cover a normal file and a normal shell. These three waves
// are the jobs the other paths are for, and each one is ranked before it arrives.
// One fat shell: the keener drone follows it, and a brood will not put two
// drones on the same foe. Two shells far apart: one drone cannot chase both.
// One Bulwark: pierce and the drones will not lock it, and the hot pot is too
// slow, so the hard beam cracks it.
function examWave(n) {
  if (n === 76) {
    return {
      pay: latePay(n),
      hint: "One fat shell. The drone that pops it stays for the shed. Another drone will not share it.",
      groups: [{ type: "monolith", count: 1, gap: 0.5, hp: 3100 }],
    };
  }
  if (n === 77) {
    return {
      pay: latePay(n),
      hint: "Two shells, far apart. A brood locks each one. The hard beam can finish only one.",
      // 3000 keeps one Shellsting from finishing both. Both hives together leak nothing.
      groups: [{ type: "monolith", count: 2, gap: 5.2, hp: 3000 }],
    };
  }
  if (n === 78) {
    return {
      pay: latePay(n),
      hint: "One thick Bulwark. Pierce will not touch it. The hard beam cracks it.",
      groups: [{ type: "bulwark", count: 1, gap: 0.5, hp: 340 }],
    };
  }
  return null;
}

// From wave 48 the big body changes shape. The new bodies take the same guns.
// None of them is immune or hidden. A Gloam's children are hidden, and a
// Coffer's Bulwarks ignore pierce. A pair, a coil, a brace, and a trio put more than
// one lockable body on the road. Waves 40, 80, and 200 stay a single Monolith.
const BIG_SHAPES = ["shell", "pair", "cairn", "pyre", "trio", "crag", "brace", "coil", "obelisk", "gloam", "hearth", "sliver", "coffer"];

function shellGroups(n, scale, salt) {
  const hp = snapThick(lateBossHp(n) * scale);
  const shape = n < 48 || n === 80 || n === 200 ? "shell" : BIG_SHAPES[(Math.floor(n / 8) + (salt || 0)) % BIG_SHAPES.length];
  // One boss in three, from wave 120. The 13-shape cycle stays, so earlier
  // shells do not move. Waves 40, 80, and 200 stay a single Monolith.
  if ((salt || 0) === 0 && n >= 120 && n < 200 && Math.floor(n / 8) % 3 === 0) {
    return { shape: "barrow", groups: [{ type: "barrow", count: 1, gap: 0.5, hp: hp }] };
  }
  // Named waves only, all after 100, so the beamless run and the 13-shape cycle stay put.
  if ((salt || 0) === 0 && (n === 160 || n === 184)) {
    return { shape: "clamp", groups: [{ type: "clamp", count: 1, gap: 0.5, hp: snapThick(hp * 0.42) }] };
  }
  if ((salt || 0) === 0 && (n === 136 || n === 176)) {
    return { shape: "inferno", groups: [{ type: "inferno", count: 1, gap: 0.5, hp: hp }] };
  }
  // Two fat bodies, far enough apart that one pot does not cover both. Each
  // sheds ordinary Coils. Named waves only, after 100, so the 13-shape cycle stays.
  if ((salt || 0) === 0 && (n === 112 || n === 128 || n === 152)) {
    return { shape: "gyre", groups: [{ type: "gyre", count: 2, gap: 9.6, hp: snapThick(hp * 0.58) }] };
  }
  if ((salt || 0) === 2 && (n === 148 || n === 180)) {
    return { shape: "bonfire", groups: [{ type: "bonfire", count: 1, gap: 0.5, hp: snapThick(hp * 0.7) }] };
  }
  // One step above the apex lines. After the chart, so waves through 200 stay put.
  if ((salt || 0) === 0 && n === 224) {
    return { shape: "henge", groups: [{ type: "henge", count: 1, gap: 0.5, hp: hp }] };
  }
  if ((salt || 0) === 0 && n === 248) {
    return { shape: "maelstrom", groups: [{ type: "maelstrom", count: 1, gap: 0.5, hp: hp }] };
  }
  if ((salt || 0) === 0 && n === 272) {
    return { shape: "caldera", groups: [{ type: "caldera", count: 1, gap: 0.5, hp: hp }] };
  }
  if ((salt || 0) === 0 && n === 296) {
    return { shape: "keep", groups: [{ type: "keep", count: 1, gap: 0.5, hp: snapThick(hp * 0.42) }] };
  }
  if (shape === "pair") return { shape, groups: [{ type: "monolith", count: 2, gap: 5, hp: snapThick(hp * 0.58) }] };
  if (shape === "trio") return { shape, groups: [{ type: "pillar", count: 3, gap: 4.2, hp: snapThick(hp * 0.32) }] };
  if (shape === "cairn") return { shape, groups: [{ type: "cairn", count: 1, gap: 0.5, hp: hp }] };
  if (shape === "pyre") return { shape, groups: [{ type: "pyre", count: 1, gap: 0.5, hp: hp }] };
  if (shape === "crag") return { shape, groups: [{ type: "crag", count: 1, gap: 0.5, hp: hp }] };
  if (shape === "coil") return { shape, groups: [{ type: "coil", count: 2, gap: 4.4, hp: snapThick(hp * 0.5) }] };
  if (shape === "obelisk") return { shape, groups: [{ type: "obelisk", count: 1, gap: 0.5, hp: hp }] };
  // Same hit points as the shell it replaces. It is slower, and the Glimmers are the new part.
  if (shape === "gloam") return { shape, groups: [{ type: "gloam", count: 1, gap: 0.5, hp: hp }] };
  // Same hit points, slower still. The three Spires are born with road left.
  if (shape === "hearth") return { shape, groups: [{ type: "hearth", count: 1, gap: 0.5, hp: hp }] };
  // Fast. A full shell at this speed would leave the road before the drone finishes.
  if (shape === "sliver") return { shape, groups: [{ type: "sliver", count: 1, gap: 0.5, hp: snapThick(hp * 0.42) }] };
  // A little under a full shell. The Bulwarks are the part pierce cannot crack.
  if (shape === "coffer") return { shape, groups: [{ type: "coffer", count: 1, gap: 0.5, hp: snapThick(hp * 0.9) }] };
  if (shape === "brace") {
    return {
      shape,
      groups: [
        { type: "monolith", count: 1, gap: 0.5, hp: snapThick(hp * 0.58) },
        { type: "cairn", count: 1, gap: 0.5, hp: snapThick(hp * 0.62), hold: 5.6 },
      ],
    };
  }
  return { shape: "shell", groups: [{ type: "monolith", count: 1, gap: 0.5, hp: hp }] };
}

function lateHold(step) {
  return Math.round((5 + Math.min(step, 160) * 0.012) * 10) / 10;
}

// A file of six or more arrives as two beats. A shorter one stays one pack,
// and a lead holds the road quiet before it.
function setGroupHp(groups, type, hp) {
  if (!hp) return;
  for (let i = 0; i < groups.length; i++) {
    if (groups[i].type === type) groups[i].hp = hp;
  }
}

function pushStream(groups, type, count, gap, lead) {
  if (count <= 0) return;
  const beat = count >= 6 ? Math.ceil(count / 2) : count;
  const first = { type: type, count: beat, gap: gap };
  if (lead) first.hold = lead;
  groups.push(first);
  if (count > beat) groups.push({ type: type, count: count - beat, gap: gap, hold: 5.4 });
}

function takeShell(groups, shell, lead) {
  for (let i = 0; i < shell.groups.length; i++) {
    const group = shell.groups[i];
    if (i === 0 && lead) group.hold = (group.hold || 0) + lead;
    groups.push(group);
  }
}

function generatedWave(n) {
  const exam = examWave(n);
  if (exam) return exam;
  const step = n - 20;
  const kind = LATE_KINDS[(n - 21) % LATE_KINDS.length];
  const groups = [];
  let shape = "";
  // Through wave 200 the caps keep a swarm from outrunning the charted defence.
  // Past the chart a file gains one body every 25 waves. A Bulwark pack gains
  // one every 40, because pierce cannot help with those.
  const count = (base, per, cap) => lateCount(base, step, per, pastChartCap(n, cap));
  const wallCount = (base, per, cap) => lateCount(base, step, per, pastChartWalls(n, cap));
  const hold = lateHold(step);
  if (kind === "rush") {
    pushStream(groups, "cinder", count(12, 0.38, 80), lateGap(0.5 - step * 0.0004, 0.34), 0);
    if (step > 24) pushStream(groups, "plate", count(2, 0.04, 14), 0.7, hold);
  } else if (kind === "plates") {
    pushStream(groups, "plate", count(8, 0.16, 40), lateGap(0.55 - step * 0.0004, 0.4), 0);
    // After the early chart. Sooner, the extra purse buys a briar rank the road is not ready for.
    if (step >= 10) pushStream(groups, "clinker", count(4, 0.05, 14), 0.55, hold);
    // After wave 100. A brick purse in the opening buys a rank the road is not ready for.
    if (n >= 126) pushStream(groups, "brick", count(2, 0.01, 4), 0.7, hold);
    pushStream(groups, "flare", count(6, 0.08, 24), 0.48, hold);
  } else if (kind === "glimmers") {
    pushStream(groups, "glimmer", count(8, 0.22, 48), lateGap(0.5 - step * 0.0004, 0.36), 0);
    // The lesson glimmers stay one pop. Later files are thick, so half a quill
    // bite is not enough and the hard beam earns its gold.
    setGroupHp(groups, "glimmer", n >= 160 ? 10 : n >= 80 ? 6 : 0);
    pushStream(groups, "cinder", count(6, 0.1, 28), 0.46, hold);
    // After wave 100, so the beamless road is unchanged. One thick hider, then two.
    if (n >= 126) pushStream(groups, "veil", n >= 175 ? 2 : 1, 1.1, hold);
  } else if (kind === "boss") {
    const sparkN = count(6, 0.06, 20);
    const leadSparks = Math.max(3, Math.round(sparkN * 0.45));
    pushStream(groups, "spark", leadSparks, 0.46, 0);
    const shell = shellGroups(n, 1, 0);
    shape = shell.shape;
    takeShell(groups, shell, hold);
    pushStream(groups, "plate", count(2, 0.04, 10), 0.72, hold);
    pushStream(groups, "spark", sparkN - leadSparks, 0.44, Math.round(hold * 0.7 * 10) / 10);
  } else if (kind === "file") {
    pushStream(groups, "cinder", count(10, 0.28, 60), lateGap(0.62 - step * 0.0005, 0.4), 0);
    pushStream(groups, "flare", count(6, 0.06, 20), 0.5, hold);
  } else if (kind === "mixed") {
    pushStream(groups, "plate", count(4, 0.07, 18), 0.58, 0);
    pushStream(groups, "glimmer", count(6, 0.09, 28), 0.48, hold);
    setGroupHp(groups, "glimmer", n >= 160 ? 10 : n >= 80 ? 6 : 0);
    pushStream(groups, "cinder", count(5, 0.08, 24), 0.44, hold);
    if (step >= 40) {
      const shell = shellGroups(n, 0.62, 1);
      shape = shell.shape;
      takeShell(groups, shell, hold);
    }
  } else if (kind === "bulwark") {
    const wall = wallCount(4, 0.05, 12);
    const wallGap = lateGap(0.62 - step * 0.0004, 0.42);
    const wallHp = lateBulwarkHp(n);
    const wallBeat = wall >= 6 ? Math.ceil(wall / 2) : wall;
    groups.push({ type: "bulwark", count: wallBeat, gap: wallGap, hp: wallHp });
    if (wall > wallBeat) groups.push({ type: "bulwark", count: wall - wallBeat, gap: wallGap, hp: wallHp, hold: 5.4 });
    pushStream(groups, "cinder", count(4, 0.06, 16), 0.48, hold);
  } else {
    pushStream(groups, "cinder", count(4, 0.05, 16), 0.46, 0);
    const shell = shellGroups(n, 1.12, 2);
    shape = shell.shape;
    takeShell(groups, shell, hold);
    groups.push({
      type: "bulwark",
      count: wallCount(2, 0.025, 6),
      gap: 0.85,
      hp: Math.round(lateBulwarkHp(n) * 0.85),
      hold: hold,
    });
    pushStream(groups, "glimmer", count(6, 0.07, 22), 0.5, hold);
  }
  let hint = lateHint(kind, shape);
  if (kind === "plates" && step >= 10) hint = "Plates and Clinker. A kiln cracks the plates. A quill chips the Clinker.";
  if (kind === "plates" && n >= 126) hint = "Plates, Clinker, and Brick. A kiln cracks the plates. A quill chips the clay.";
  if (kind === "glimmers" && n >= 126) hint = "A Veil hides in that file. A prism can see it. It sheds Glimmers.";
  if (n === 200) hint = "The last charted shell. Beyond this, here be dragons.";
  if (n > 200) hint = "Here be dragons.";
  return { pay: latePay(n), hint: hint, groups: groups };
}

function waveDef(n) {
  if (n >= 1 && n <= WAVES.length) return WAVES[n - 1];
  return generatedWave(n);
}

function waveAt(index) {
  return waveDef(index + 1);
}

function groupRbe(group) {
  const bonus = group.hp ? Math.max(0, group.hp - ENEMIES[group.type].hp) : 0;
  return group.count * (typeRbe(group.type) + bonus);
}

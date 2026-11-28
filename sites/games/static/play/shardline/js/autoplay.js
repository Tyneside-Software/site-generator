// The practised defence. The test harness and the watch mode share this plan,
// so what plays on the board is the same sequence the suite measures.
const tileRanks = {};
let maxRank = 5;
// Stations spread the defence along the road. Stacked mode parks every tower
// on the opening bend, which the suite uses to show that pile leaking early.
let placeSpread = true;

function stationFor(kind, index, road) {
  // Quiet Gate climbs off the top of the board. The shared seats leave that
  // last vertical bare, and the fast children of a popped Glimmer walk it.
  // The heavy gun and its root sit on the long lane. A swift gun and the
  // shed kiln sit on the exit itself.
  const quiet = {
    quill: [0.62, 0.18, 0.93, 0.84],
    kiln: [0.34, 0.97, 0.55],
    prism: [0.28, 0.7],
    briar: [0.62, 0.93],
    hive: [0.24, 0.42],
    // The plate gun sits where a long sightline crosses the middle. The second
    // beam sits further down, and its path grows the reach toward the gate.
    laser: [0.48, 0.74],
  };
  const table = road === 3 ? quiet : {
    // First quill is the heavy gun on the middle straight. The next two are the
    // swift guns. The fourth is the second heavy gun, on the late fold, so a
    // fat shell is finished there instead of beside the first gun.
    quill: [0.55, 0.18, 0.78, 0.84],
    kiln: [0.34, 0.88, 0.62],
    prism: [0.28, 0.7],
    briar: [0.54, 0.8],
    // The keen drone meets the shell on the opening and follows it. The brood
    // meets the next bodies on the return straight, still with half the road
    // ahead. An exit seat would lock them where the chase is already over.
    hive: [0.24, 0.42],
    laser: [0.46, 0.72],
  };
  const list = table[kind] || [0.4];
  return list[Math.min(index, list.length - 1)];
}

function tilesAlong(game, range, along, limit) {
  const want = game.path.length * along;
  const goal = pointAt(game.path, want);
  const band = Math.max(96, game.path.length * 0.16);
  const sit = Math.min(Math.max(range, 88), 150);
  const scored = [];
  for (let r = 0; r < FIELD.rows; r++) {
    for (let c = 0; c < FIELD.cols; c++) {
      if (!canBuild(game, c, r)) continue;
      const at = cellCenter(c, r);
      const stand = Math.hypot(at.x - goal.x, at.y - goal.y);
      if (stand > sit) continue;
      let score = 0;
      let hits = 0;
      for (let i = 0; i < game.samples.length; i++) {
        const s = game.samples[i];
        if (Math.hypot(s.x - at.x, s.y - at.y) > range) continue;
        const d = Math.min(i * 12, game.path.length);
        const near = 1 - Math.min(1, Math.abs(d - want) / band);
        if (near <= 0) continue;
        score += near;
        hits += 1;
      }
      if (hits < 3) continue;
      score -= stand * 0.015;
      scored.push({ c, r, score, hits });
    }
  }
  scored.sort((a, b) => b.score - a.score || b.hits - a.hits);
  return scored.slice(0, limit || 16);
}

function teachingCap() {
  return Math.min(2, maxRank);
}

function rankedTiles(game, range) {
  const key = (game.road || 0) + ":" + range;
  if (tileRanks[key]) return tileRanks[key];
  const saved = game.occupied;
  game.occupied = new Set();
  const tiles = bestTiles(game, range, 400);
  game.occupied = saved;
  tileRanks[key] = tiles;
  return tiles;
}

function countKinds(game) {
  const have = { quill: 0, kiln: 0, prism: 0, briar: 0, hive: 0, laser: 0 };
  for (const tower of game.towers) have[tower.kind] += 1;
  return have;
}

function keptGold(game, buying) {
  const have = countKinds(game);
  let keep = 0;
  if (buying !== "kiln" && have.kiln < 1) keep += TOWERS.kiln.cost;
  if (buying !== "prism" && have.kiln > 0 && have.prism < 1) keep += TOWERS.prism.cost;
  return keep;
}

// The practised pair stays at the card price. Further copies cost more, so a
// late purse buys a few towers along the road instead of paving every cell.
function reinforcementCost(kind, owned) {
  const base = TOWERS[kind].cost;
  const included = kind === "quill" ? 4 : kind === "prism" ? 1 : 2;
  if (owned < included) return base;
  const n = owned - included + 1;
  // Two kilns are the crowd control. A third costs more than another laser,
  // so a stack of pots spends the purse and still leaves the plates.
  const scale = kind === "kiln" ? 8 : 1.5;
  return Math.round(base * n * n * scale);
}

function buyKind(game, kind, alongOverride, strict) {
  const have = countKinds(game);
  const cost = reinforcementCost(kind, have[kind] || 0);
  if (game.gold - cost < keptGold(game, kind)) return false;
  const surcharge = cost - TOWERS[kind].cost;
  const along = alongOverride != null ? alongOverride : placeSpread ? stationFor(kind, have[kind] || 0, game.road) : 0.16;
  const tiles = tilesAlong(game, TOWERS[kind].range, along, 24);
  // A planned station may fall back to the busiest tile. A reinforcement must
  // stay on the stretch it was bought for, or the later road stays empty.
  if (!strict && (placeSpread || !tiles.length)) {
    for (const tile of rankedTiles(game, TOWERS[kind].range)) tiles.push(tile);
  }
  for (const tile of tiles) {
    if (!canBuild(game, tile.c, tile.r)) continue;
    game.gold -= surcharge;
    const tower = placeTower(game, kind, tile.c, tile.r);
    if (!tower) {
      game.gold += surcharge;
      return false;
    }
    tower.invested += surcharge;
    // The shed kiln faces the gate. Strong would chew the shell and let the
    // last children walk the exit. Cinder Bend's gate is inside the field, so
    // a kiln that actually sits on that last stretch does the same job.
    const seat = kind === "kiln" ? towerAlong(game, tower) : 0;
    const shed = kind === "kiln" && (game.road === 0 ? along >= 0.8 || seat >= 0.85 : game.road === 2 && seat >= 0.8);
    // The fold kiln is the one that meets a shell's plates. Its throw reaches
    // a little further down the last tenth. The blast itself stays the same size.
    if (kind === "kiln" && seat >= 0.85) tower.shedReach = 50;
    // A laser wants the lead Plate. Strong would sit on a fat shell and bite it for 1.
    tower.targeting = kind === "laser" || shed ? "first" : "strong";
    return true;
  }
  return false;
}

function holdFor(game, kind) {
  if (game.gold < TOWERS[kind].cost) return false;
  return buyKind(game, kind);
}

function raisePrisms(game) {
  const prisms = game.towers.filter((tower) => tower.kind === "prism");
  if (!prisms.length) return false;
  const beacon = prisms[0];
  if (beacon.rankA === 0 && beacon.rankB < teachingCap() && payUpgrade(game, beacon, "B")) return true;
  for (let i = 1; i < prisms.length; i++) {
    const tower = prisms[i];
    if (tower.rankB === 0 && tower.rankA < teachingCap() && payUpgrade(game, tower, "A")) return true;
  }
  return false;
}

function nextCount(game, type) {
  const wave = waveAt(game.wave);
  if (!wave) return 0;
  let count = 0;
  for (const group of wave.groups) if (group.type === type) count += group.count;
  return count;
}

function nextNeedsKiln(game) {
  return nextCount(game, "plate") + nextCount(game, "bulwark") + nextCount(game, "cinder") + nextCount(game, "geode") + nextCount(game, "spire") + nextCount(game, "monolith") + nextCount(game, "cairn") + nextCount(game, "pyre") + nextCount(game, "pillar") + nextCount(game, "crag") + nextCount(game, "coil") + nextCount(game, "gyre") + nextCount(game, "maelstrom") + nextCount(game, "obelisk") + nextCount(game, "gloam") + nextCount(game, "hearth") + nextCount(game, "sliver") + nextCount(game, "coffer") + nextCount(game, "barrow") + nextCount(game, "henge") + nextCount(game, "bonfire") + nextCount(game, "inferno") + nextCount(game, "caldera") > 0;
}

function nextThick(game) {
  return nextCount(game, "geode") + nextCount(game, "spire") + nextCount(game, "monolith") + nextCount(game, "cairn") + nextCount(game, "pyre") + nextCount(game, "pillar") + nextCount(game, "crag") + nextCount(game, "coil") + nextCount(game, "gyre") + nextCount(game, "maelstrom") + nextCount(game, "obelisk") + nextCount(game, "gloam") + nextCount(game, "hearth") + nextCount(game, "sliver") + nextCount(game, "coffer") + nextCount(game, "barrow") + nextCount(game, "henge") + nextCount(game, "brick") + nextCount(game, "clamp") + nextCount(game, "keep") + nextCount(game, "bonfire") + nextCount(game, "inferno") + nextCount(game, "caldera") > 0;
}

function raiseKilns(game) {
  const kilns = game.towers.filter((tower) => tower.kind === "kiln");
  if (!kilns.length) return false;
  const wide = kilns[0];
  if (wide.rankB === 0 && wide.rankA < teachingCap() && payUpgrade(game, wide, "A")) return true;
  if (kilns.length > 1) {
    const burst = kilns[1];
    if (burst.rankA === 0 && burst.rankB < teachingCap() && payUpgrade(game, burst, "B")) return true;
  }
  return false;
}

function spendPlan(game, allow) {
  if (!buildingOpen(game)) return false;
  // Once the practised set is at rank 5, the late buyer owns the quiet.
  // The lesson raises would lock a new tower onto the wrong path.
  if (game.wave >= 20 && maxRank > 2 && coreReady(game)) return false;
  const have = countKinds(game);
  if (allow.quill && have.quill < 2) return buyKind(game, "quill") || true;
  // Buy the counter when the roster shows it. Gold from a wave is spent in the next quiet.
  if (allow.kiln && have.kiln < 1 && nextNeedsKiln(game)) return holdFor(game, "kiln");
  if (allow.prism && have.prism < 1 && nextCount(game, "glimmer") > 0) return holdFor(game, "prism");
  if (allow.quill && have.kiln > 0 && have.prism > 0 && raiseHero(game)) return true;
  if (allow.prism && nextCount(game, "glimmer") >= 6 && raisePrisms(game)) return true;
  if (allow.kiln && have.kiln < 2 && (nextCount(game, "plate") >= 5 || nextCount(game, "cinder") >= 8 || nextThick(game))) {
    if (holdFor(game, "kiln")) return true;
  }
  if (allow.briar && have.briar < 1 && nextThick(game) && buyKind(game, "briar")) return true;
  if (allow.quill && nextThick(game) && raiseQuills(game)) return true;
  if (allow.kiln && raiseKilns(game)) return true;
  if (allow.prism && nextCount(game, "glimmer") >= 8 && raisePrisms(game)) return true;
  if (allow.briar && have.briar > 0 && nextThick(game) && raise(game, "briar", "A")) return true;
  if (allow.quill && raiseQuills(game)) return true;
  if (allow.prism && raisePrisms(game)) return true;
  if (allow.briar && raise(game, "briar", "A")) return true;
  if (allow.quill && have.quill < 4 && buyKind(game, "quill")) return true;
  if (allow.briar && have.briar < 2 && nextThick(game) && buyKind(game, "briar")) return true;
  return false;
}

function coreReady(game) {
  let heavy = 0;
  let wide = 0;
  let prism = false;
  let briar = false;
  for (const tower of game.towers) {
    if (tower.kind === "quill" && tower.rankB >= maxRank) heavy += 1;
    if (tower.kind === "kiln" && tower.rankA >= maxRank) wide += 1;
    if (tower.kind === "prism" && (tower.rankA >= maxRank || tower.rankB >= maxRank)) prism = true;
    if (tower.kind === "briar" && tower.rankA >= maxRank) briar = true;
  }
  return heavy >= 2 && wide >= 1 && prism && briar;
}

function coverAlong(game) {
  const seen = new Array(game.samples.length).fill(0);
  for (const tower of game.towers) {
    const range = statsFor(tower).range;
    for (let i = 0; i < game.samples.length; i++) {
      const sample = game.samples[i];
      if (Math.hypot(sample.x - tower.x, sample.y - tower.y) <= range) seen[i] += 1;
    }
  }
  const spots = [];
  const step = 4;
  for (let i = 0; i < seen.length; i += step) {
    spots.push({ cover: seen[i], along: game.samples.length > 1 ? i / (game.samples.length - 1) : 0.5 });
  }
  // Furthest bare stretch first. A nearer gap would stack another kiln on the
  // opening guns, and the rest of the road would never see a shell.
  spots.sort((a, b) => a.cover - b.cover || b.along - a.along);
  return spots;
}

function freshPath(game, tower) {
  if (tower.rankA > 0) return "A";
  if (tower.rankB > 0) return "B";
  if (tower.kind === "quill") {
    let heavy = 0;
    for (const other of game.towers) if (other.kind === "quill" && other.rankB > 0) heavy += 1;
    // One swift quill sits on the gate, where a late shell sheds fast
    // children. The other guns stay heavy: two on the practised seats,
    // and further copies wherever they are not already on that gate.
    const along = towerAlong(game, tower);
    let gateSwift = 0;
    for (const other of game.towers) {
      if (other !== tower && other.kind === "quill" && other.rankA > 0 && towerAlong(game, other) >= 0.9) gateSwift += 1;
    }
    if (along >= 0.9 && gateSwift < 1) return "A";
    return heavy < 4 ? "B" : "A";
  }
  if (tower.kind === "kiln") {
    let volleys = 0;
    for (const other of game.towers) if (other !== tower && other.kind === "kiln" && other.rankB > 0) volleys += 1;
    if (tower.rankA === 0 && tower.rankB === 0 && volleys < 1) return "B";
    return "A";
  }
  if (tower.kind === "prism") {
    let lances = 0;
    for (const other of game.towers) if (other !== tower && other.kind === "prism" && other.rankA > 0) lances += 1;
    // One beacon shows what hides. Further prisms are the hard beam.
    // A Glimmer shrugs off half of every bite that is not magic, and a Coil
    // on the short road needs more than one lance.
    if (tower.rankA === 0 && tower.rankB === 0 && lances < 4) return "A";
    return "B";
  }
  if (tower.kind === "hive") {
    let keen = 0;
    for (const other of game.towers) if (other !== tower && other.kind === "hive" && other.rankB > 0) keen += 1;
    if (tower.rankA === 0 && tower.rankB === 0 && keen < 1) return "B";
    return "A";
  }
  if (tower.kind === "laser") {
    let bores = 0;
    let reaches = 0;
    for (const other of game.towers) {
      if (other === tower || other.kind !== "laser") continue;
      if (other.rankA > 0) bores += 1;
      if (other.rankB > 0) reaches += 1;
    }
    if (bores < 1) return "A";
    if (reaches < 1) return "B";
    return "A";
  }
  let clings = 0;
  for (const other of game.towers) if (other !== tower && other.kind === "briar" && other.rankB > 0) clings += 1;
  if (tower.rankA === 0 && tower.rankB === 0 && clings < 1) return "B";
  return "A";
}

function raiseOwned(game, allow) {
  for (const tower of game.towers) {
    if (!allow[tower.kind]) continue;
    const path = freshPath(game, tower);
    if (climbPath(game, tower, path, maxRank)) return true;
  }
  return false;
}

function towerAlong(game, tower) {
  let best = Infinity;
  let dist = 0;
  for (let i = 0; i < game.samples.length; i++) {
    const sample = game.samples[i];
    const gap = Math.hypot(sample.x - tower.x, sample.y - tower.y);
    if (gap < best) {
      best = gap;
      dist = i;
    }
  }
  return game.samples.length > 1 ? dist / (game.samples.length - 1) : 0.5;
}

function partnerBriar(game, allow) {
  if (!allow.briar) return false;
  const heavies = [];
  for (const tower of game.towers) if (tower.kind === "quill" && tower.rankB >= 2) heavies.push(tower);
  if (countKinds(game).briar >= heavies.length) return false;
  for (const quill of heavies) {
    let near = false;
    for (const tower of game.towers) {
      if (tower.kind === "briar" && Math.hypot(tower.x - quill.x, tower.y - quill.y) < 150) near = true;
    }
    if (near) continue;
    const along = towerAlong(game, quill);
    if (buyKind(game, "briar", along, true)) return true;
    if (buyKind(game, "briar", Math.min(0.96, along + 0.06), true)) return true;
  }
  return false;
}

function tryAlong(game, kind, spots) {
  for (const spot of spots) {
    for (const offset of [0, 0.08, -0.08]) {
      const along = Math.min(0.96, Math.max(0.04, spot.along + offset));
      if (buyKind(game, kind, along, true)) return true;
    }
  }
  return false;
}

// After the practised boxes, prisms and quills cover the bare road. Lasers
// take the gold a third kiln would have spent. Two kilns are the crowd
// control. A quill still cannot touch a Bulwark.
function placeOnBare(game, allow) {
  const have = countKinds(game);
  const spots = coverAlong(game);
  const late = spots.filter((spot) => spot.along >= 0.4);
  if (allow.prism && have.prism < 4 && tryAlong(game, "prism", spots)) return true;
  if (allow.laser && have.laser < 8 && game.wave >= 40 && tryAlong(game, "laser", spots.filter((spot) => spot.along >= 0.2 && spot.along <= 0.92))) return true;
  if (allow.quill && have.quill < 6 && tryAlong(game, "quill", spots.filter((spot) => spot.along >= 0.3))) return true;
  if (allow.kiln && have.kiln < 2 && tryAlong(game, "kiln", late.length ? late : spots)) return true;
  return false;
}

// The hard beam sits beside the later heavy quill, so a fat body is wounded
// in the middle and finished further down. A Bulwark still has to walk into it.
function lanceAlong(game) {
  const heavies = game.towers.filter((tower) => tower.kind === "quill" && tower.rankB >= 2);
  heavies.sort((a, b) => towerAlong(game, a) - towerAlong(game, b));
  const seat = heavies.length > 1 ? heavies[1] : heavies[0];
  return seat ? towerAlong(game, seat) : 0.84;
}

// After the wave-40 shell, and not before, field the three tools the lesson
// never buys. Rank 2 is enough to show the path. The top ranks wait until the
// core can hold, and the hard beam is finished before the hives are, so the
// single Bulwark still meets a ranked beam. A hive bought here has not fought
// the wave-40 shell.
function fieldSpecials(game, allow) {
  if (!placeSpread || maxRank <= 2 || game.wave < 40) return false;
  const shown = 2;
  const prisms = game.towers.filter((tower) => tower.kind === "prism");
  const hives = game.towers.filter((tower) => tower.kind === "hive");
  const keen = hives.find((tower) => tower.rankB > 0);
  const brood = hives.find((tower) => tower.rankA > 0);
  const lance = prisms.find((tower) => tower.rankA > 0);
  const bareHive = hives.find((tower) => tower.rankA === 0 && tower.rankB === 0);
  const barePrism = prisms.find((tower) => tower.rankA === 0 && tower.rankB === 0);
  if (allow.hive && (!keen || keen.rankB < shown)) {
    if (!keen && bareHive) return climbPath(game, bareHive, "B", shown);
    if (!keen) {
      const along = stationFor("hive", 0, game.road);
      return buyKind(game, "hive", along, true) || buyKind(game, "hive", along - 0.06, true) || buyKind(game, "hive", along + 0.06, true);
    }
    return climbPath(game, keen, "B", shown);
  }
  if (allow.hive && (!brood || brood.rankA < shown)) {
    if (!brood && bareHive) return climbPath(game, bareHive, "A", shown);
    if (!brood) {
      const along = stationFor("hive", 1, game.road);
      return buyKind(game, "hive", along, true) || buyKind(game, "hive", along - 0.06, true) || buyKind(game, "hive", along + 0.06, true);
    }
    return climbPath(game, brood, "A", shown);
  }
  if (allow.prism && (!lance || lance.rankA < shown)) {
    if (!lance && barePrism) return climbPath(game, barePrism, "A", shown);
    if (!lance) {
      const along = lanceAlong(game);
      return buyKind(game, "prism", along, true) || buyKind(game, "prism");
    }
    return climbPath(game, lance, "A", shown);
  }
  // A rank-2 plate gun, before the hard beam is finished. The beamless road
  // still has an answer for Bulwark, and the lesson kiln is already down.
  if (allow.laser && game.wave >= 40 && maxRank > 2) {
    const lasers = game.towers.filter((tower) => tower.kind === "laser");
    const bore = lasers.find((tower) => tower.rankA > 0);
    const bareLaser = lasers.find((tower) => tower.rankA === 0 && tower.rankB === 0);
    if (!bore || bore.rankA < shown) {
      if (!bore && bareLaser) return climbPath(game, bareLaser, "A", shown);
      if (!bore) {
        const along = laserSeat(game, 0);
        return buyKind(game, "laser", along, true) || buyKind(game, "laser", along - 0.08, true) || buyKind(game, "laser", along + 0.08, true) || buyKind(game, "laser", along, false);
      }
      return climbPath(game, bore, "A", shown);
    }
  }
  if (allow.prism && lance && coreReady(game) && lance.rankA < maxRank) return climbPath(game, lance, "A", maxRank);
  return false;
}

// The barest stretch that still has road ahead of the gate. A fixed fraction
// lands in the hive cluster and the laser never gets a tile.
function laserSeat(game, index) {
  const spots = coverAlong(game).filter((spot) => spot.along >= 0.2 && spot.along <= 0.92);
  if (!spots.length) return stationFor("laser", index, game.road);
  if (index >= 2) {
    // Later beams take the next bare stretches. A fixed band left the fold,
    // where Kiln Road actually holds a pack, with no gun on it.
    const rest = spots.filter((spot) => spot.along >= 0.35);
    const list = rest.length ? rest : spots;
    return list[Math.min(index - 2, list.length - 1)].along;
  }
  return spots[Math.min(index, spots.length - 1)].along;
}

// The file kiln, the hard beam, and the clinging briar are bought once the
// practised set can already hold. Each is one tower, then ranked on that path.
// The hard beam and both hives are usually already down by then.
function ensureSibling(game, allow) {
  const kilns = game.towers.filter((tower) => tower.kind === "kiln");
  const prisms = game.towers.filter((tower) => tower.kind === "prism");
  const briars = game.towers.filter((tower) => tower.kind === "briar");
  const unranked = (tower) => tower.rankA === 0 && tower.rankB === 0;
  if (allow.kiln && kilns.length < 2 && !kilns.some((tower) => tower.rankB > 0) && !kilns.some(unranked)) {
    if (buyKind(game, "kiln", 0.5, true) || buyKind(game, "kiln")) return true;
  }
  if (allow.prism && !prisms.some((tower) => tower.rankA > 0) && !prisms.some(unranked)) {
    const along = lanceAlong(game);
    if (buyKind(game, "prism", along, true) || buyKind(game, "prism")) return true;
  }
  if (allow.briar && !briars.some((tower) => tower.rankB > 0) && !briars.some(unranked)) {
    const swift = game.towers.find((tower) => tower.kind === "quill" && tower.rankA > 0);
    const along = swift ? Math.max(0.04, towerAlong(game, swift) - 0.12) : 0.18;
    if (buyKind(game, "briar", along, true) || buyKind(game, "briar")) return true;
  }
  return false;
}

// One keener drone for the single shell, then a brood for several shells.
// Each is seated with a long road still ahead, so the lock is a chase and
// not a shot at the gate. The lesson buyer never reaches this.
function ensureHive(game, allow) {
  if (!allow.hive) return false;
  const hives = game.towers.filter((tower) => tower.kind === "hive");
  const unranked = (tower) => tower.rankA === 0 && tower.rankB === 0;
  if (hives.some(unranked)) return false;
  if (!hives.some((tower) => tower.rankB > 0)) {
    const along = stationFor("hive", 0, game.road);
    return buyKind(game, "hive", along, true) || buyKind(game, "hive", along - 0.06, true) || buyKind(game, "hive", along + 0.06, true);
  }
  if (!hives.some((tower) => tower.rankA > 0)) {
    const along = stationFor("hive", 1, game.road);
    return buyKind(game, "hive", along, true) || buyKind(game, "hive", along - 0.06, true) || buyKind(game, "hive", along + 0.06, true);
  }
  return false;
}

// The plate gun, then a longer beam. Both wait until the practised set is
// finished, so the lesson kiln and the hard beam are not skipped for it.
function ensureLaser(game, allow) {
  if (!allow.laser || !placeSpread || maxRank <= 2 || game.wave < 40) return false;
  const lasers = game.towers.filter((tower) => tower.kind === "laser");
  const bore = lasers.find((tower) => tower.rankA > 0);
  const reach = lasers.find((tower) => tower.rankB > 0);
  const bare = lasers.find((tower) => tower.rankA === 0 && tower.rankB === 0);
  const buyLaser = (index) => {
    const along = laserSeat(game, index);
    return buyKind(game, "laser", along, true) || buyKind(game, "laser", along - 0.08, true) || buyKind(game, "laser", along + 0.08, true) || buyKind(game, "laser", along, false);
  };
  if (!bore || bore.rankA < maxRank) {
    if (!bore && bare) return climbPath(game, bare, "A", maxRank);
    if (!bore) return buyLaser(0);
    return climbPath(game, bore, "A", maxRank);
  }
  if (!reach || reach.rankB < maxRank) {
    if (!reach && bare) return climbPath(game, bare, "B", maxRank);
    if (!reach) return buyLaser(1);
    return climbPath(game, reach, "B", maxRank);
  }
  const second = lasers.filter((tower) => tower.rankA > 0);
  // One long beam, then plate guns. Eight is the purse a kiln stack used to take.
  if (second.length < 7) {
    if (bare) return climbPath(game, bare, "A", maxRank);
    return buyLaser(second.length + 1);
  }
  for (let i = 1; i < second.length; i++) {
    if (second[i].rankA < maxRank) return climbPath(game, second[i], "A", maxRank);
  }
  return false;
}

// Once the practised set is at rank 5, keep spending. Finish the towers already
// down, field the sibling path of each tower, pair a briar with each heavy
// quill, then the two lasers, then fill the least-watched stretch.
function reinforce(game, allow) {
  if (!placeSpread || game.wave < 20 || maxRank <= 2 || !coreReady(game)) return false;
  // Finish the guns already down, including Shellsting, before the plate
  // guns climb past the rank that was bought for the bulwark waves.
  if (raiseOwned(game, allow)) return true;
  if (ensureSibling(game, allow)) return true;
  if (ensureHive(game, allow)) return true;
  if (partnerBriar(game, allow)) return true;
  if (ensureLaser(game, allow)) return true;
  return placeOnBare(game, allow);
}

function payUpgrade(game, tower, path) {
  const rank = path === "A" ? tower.rankA : tower.rankB;
  const spec = TOWERS[tower.kind].upgrades[path][rank];
  if (!spec || game.gold - spec.cost < keptGold(game, "")) return false;
  return upgradeTower(game, tower.id, path);
}

function raise(game, kind, path) {
  for (const tower of game.towers) {
    if (tower.kind !== kind) continue;
    if (path === "A" && tower.rankB > 0) continue;
    if (path === "B" && tower.rankA > 0) continue;
    const rank = path === "A" ? tower.rankA : tower.rankB;
    if (rank >= teachingCap()) continue;
    if (payUpgrade(game, tower, path)) return true;
  }
  return false;
}

function raiseHero(game) {
  const hero = game.towers.find((tower) => tower.kind === "quill");
  if (!hero || hero.rankA > 0 || hero.rankB >= teachingCap()) return false;
  return payUpgrade(game, hero, "B");
}

function raiseQuills(game) {
  const quills = game.towers.filter((tower) => tower.kind === "quill");
  if (!quills.length) return false;
  const hero = quills[0];
  // The first quill is the boss gun: further reach, then a heavy bolt into a thick body.
  if (hero.rankA === 0 && hero.rankB < teachingCap() && payUpgrade(game, hero, "B")) return true;
  for (let i = 1; i < quills.length; i++) {
    const tower = quills[i];
    if (game.wave >= 20 && maxRank > 2 && tower.rankA === 0 && tower.rankB === 0) continue;
    if (tower.rankB === 0 && tower.rankA < teachingCap() && payUpgrade(game, tower, "A")) return true;
  }
  return false;
}

function climbPath(game, tower, path, ceiling) {
  if (!tower) return false;
  if (path === "A" && tower.rankB > 0) return false;
  if (path === "B" && tower.rankA > 0) return false;
  const rank = path === "A" ? tower.rankA : tower.rankB;
  if (rank >= ceiling) return false;
  return payUpgrade(game, tower, path);
}

// The quiet after wave 20 holds 398 gold. Gorepoint costs 400. Spending the
// purse on a cheaper sidegrade leaves the heavy quill at its lesson rank for
// the first generated shell. Send instead, and buy the bite the moment it is affordable.
function biteShort(game) {
  if (!placeSpread || maxRank <= 2 || game.wave < 20 || game.wave >= 36) return false;
  const hero = game.towers.find((tower) => tower.kind === "quill" && tower.rankA === 0);
  if (!hero || hero.rankB >= 3) return false;
  const spec = TOWERS.quill.upgrades.B[hero.rankB];
  return !!(spec && game.gold < spec.cost);
}

function climb(game, allow) {
  // Sibling paths wait until this set can hold. Buying them earlier spends
  // the quiet that should be growing the two heavy quills and the hot kiln.
  if (coreReady(game)) return false;
  const ceiling = maxRank;
  const thick = nextThick(game);
  const plates = nextCount(game, "plate") + nextCount(game, "bulwark");
  const glimmers = nextCount(game, "glimmer");
  const rush = nextCount(game, "cinder") >= 8;
  const hero = game.towers.find((tower) => tower.kind === "quill");
  const kiln = game.towers.find((tower) => tower.kind === "kiln");
  const prism = game.towers.find((tower) => tower.kind === "prism");
  const briar = game.towers.find((tower) => tower.kind === "briar");
  if (allow.quill && maxRank > 2 && game.wave >= 20 && hero && hero.rankA === 0 && hero.rankB < 4) {
    if (climbPath(game, hero, "B", ceiling)) return true;
  }
  if (allow.quill && thick) {
    const heavy = game.towers.filter((tower) => tower.kind === "quill" && tower.rankA === 0);
    for (const quill of heavy) {
      if (climbPath(game, quill, "B", ceiling)) return true;
    }
    if (heavy.length < 2 && heavy[0] && heavy[0].rankB >= ceiling && game.gold >= TOWERS.quill.cost + 200 && buyKind(game, "quill")) return true;
  }
  if (allow.kiln && (plates > 0 || rush)) {
    const pots = game.towers.filter((tower) => tower.kind === "kiln");
    const volley = pots.some((tower) => tower.rankB > 0);
    for (const pot of pots) {
      if (pot.rankB > 0) {
        if (climbPath(game, pot, "B", ceiling)) return true;
        continue;
      }
      // The first kiln is the hot pot. The other one is the volley.
      // Opening that second pot on the hot path is how the stack used to start.
      if (pot !== kiln && !volley) {
        if (climbPath(game, pot, "B", ceiling)) return true;
        continue;
      }
      if (climbPath(game, pot, "A", ceiling)) return true;
    }
  }
  if (allow.prism && glimmers >= 4 && climbPath(game, prism, prism && prism.rankA > 0 ? "A" : "B", ceiling)) return true;
  if (allow.briar && thick && climbPath(game, briar, briar && briar.rankB > 0 ? "B" : "A", ceiling)) return true;
  if (allow.quill && climbPath(game, hero, "B", ceiling)) return true;
  if (allow.kiln && climbPath(game, kiln, kiln && kiln.rankB > 0 ? "B" : "A", ceiling)) return true;
  if (allow.prism && climbPath(game, prism, prism && prism.rankA > 0 ? "A" : "B", ceiling)) return true;
  if (allow.briar && climbPath(game, briar, "A", ceiling)) return true;
  if (allow.quill) {
    for (const quill of game.towers) {
      if (quill.kind !== "quill" || quill.rankA > 0 || quill.rankB === 0 || quill === hero) continue;
      if (climbPath(game, quill, "B", ceiling)) return true;
    }
  }
  if (allow.kiln) {
    for (const pot of game.towers) {
      if (pot.kind !== "kiln" || pot === kiln || pot.rankA > 0) continue;
      if (climbPath(game, pot, "B", ceiling)) return true;
    }
  }
  if (allow.quill && raiseQuills(game)) return true;
  return false;
}

// The next rank on a path already open. It does not place a tower, start a
// path, or send the wave. The kiln and prism purses stay put.
function autoUpgrade(game) {
  if (!buildingOpen(game)) return false;
  for (const tower of game.towers) {
    const path = tower.rankA > 0 ? "A" : tower.rankB > 0 ? "B" : "";
    if (!path) continue;
    if (climbPath(game, tower, path, maxRank)) return true;
  }
  return false;
}

// One quiet action: a placement or an upgrade, or else the wave is sent.
// Returns true when gold was spent. This is the optimal road.
function autoAct(game, allow) {
  if (!buildingOpen(game)) return false;
  const use = allow || { quill: true, kiln: true, prism: true, briar: true, hive: true, laser: true };
  if (biteShort(game)) {
    callWave(game);
    return false;
  }
  const special = fieldSpecials(game, use);
  const climbing = !special && game.wave >= 20 && maxRank > 2 && climb(game, use);
  const bought = special || climbing || spendPlan(game, use) || reinforce(game, use);
  if (!bought && buildingOpen(game)) callWave(game);
  return bought;
}

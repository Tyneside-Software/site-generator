function createGame(roadIndex) {
  const index = Math.max(0, Math.min(ROADS.length - 1, roadIndex || 0));
  const road = ROADS[index];
  const map = createMap(road);
  return {
    time: 0,
    acc: 0,
    speed: 1,
    paused: false,
    phase: "ready",
    lives: START_LIVES,
    gold: START_GOLD,
    wave: 0,
    road: index,
    roadName: road.name,
    hint: WAVES[0].hint || "",
    banner: { text: "", until: 0 },
    towers: [],
    enemies: [],
    shots: [],
    beams: [],
    particles: [],
    floaters: [],
    events: [],
    queue: [],
    occupied: new Set(),
    selected: null,
    pops: 0,
    leaked: 0,
    shake: 0,
    nextId: 1,
    lastPopSfx: -1,
    waveMark: null,
    path: map.path,
    blocked: map.blocked,
    samples: map.samples,
    scenery: road.scenery,
    seen: {},
  };
}

function pushEvent(game, event) {
  game.events.push(event);
  if (game.events.length > 40) game.events.shift();
}

function statsFor(tower) {
  const base = TOWERS[tower.kind];
  const stats = {
    attack: base.attack,
    range: base.range,
    cooldown: base.cooldown,
    damage: base.damage,
    pierce: base.pierce || 1,
    splash: base.splash || 0,
    shotSpeed: base.shotSpeed || 480,
    damageType: base.damageType,
    sees: !!base.sees,
    bolts: base.bolts || 1,
    bombs: base.bombs || 1,
    burn: base.burn || 0,
    reveal: !!base.reveal,
    revealTime: base.revealTime || 0.3,
    slow: base.slow || 1,
    slowDur: base.slowDur || 0.4,
    root: base.root || 0,
    rootCd: base.rootCd || 3.3,
    aura: base.aura || base.cooldown,
    thick: base.thick || 0,
    thickAt: base.thickAt || 0,
    plate: base.plate == null ? base.damage : base.plate,
    drones: base.drones || 0,
    droneSpeed: base.droneSpeed || 0,
  };
  const chosen = tower.rankA > 0 ? "A" : tower.rankB > 0 ? "B" : null;
  const rank = chosen === "A" ? tower.rankA : chosen === "B" ? tower.rankB : 0;
  if (chosen) {
    for (let i = 0; i < rank; i++) Object.assign(stats, base.upgrades[chosen][i].fx);
  }
  if (tower.shedReach) stats.range += tower.shedReach;
  return stats;
}

function canBuild(game, col, row) {
  if (col < 0 || row < 0 || col >= FIELD.cols || row >= FIELD.rows) return false;
  const key = cellKey(col, row);
  if (game.blocked.has(key)) return false;
  if (game.occupied.has(key)) return false;
  return true;
}

function bestTiles(game, range, limit) {
  const scored = [];
  for (let r = 0; r < FIELD.rows; r++) {
    for (let c = 0; c < FIELD.cols; c++) {
      if (!canBuild(game, c, r)) continue;
      const at = cellCenter(c, r);
      let hits = 0;
      const segs = new Set();
      for (const s of game.samples) {
        if (Math.hypot(s.x - at.x, s.y - at.y) <= range) {
          hits++;
          segs.add(s.seg);
        }
      }
      if (hits === 0) continue;
      scored.push({ c, r, score: hits + segs.size * 6, hits });
    }
  }
  scored.sort((a, b) => b.score - a.score || b.hits - a.hits);
  return scored.slice(0, limit || scored.length);
}

function buildingOpen(game) {
  return game.phase === "ready" || game.phase === "break";
}

function placeTower(game, kind, col, row) {
  const spec = TOWERS[kind];
  if (!spec || !canBuild(game, col, row) || game.gold < spec.cost) return null;
  if (!buildingOpen(game)) return null;
  game.gold -= spec.cost;
  const at = cellCenter(col, row);
  const tower = {
    id: game.nextId++,
    kind,
    col,
    row,
    x: at.x,
    y: at.y,
    rankA: 0,
    rankB: 0,
    invested: spec.cost,
    targeting: kind === "hive" ? "strong" : "first",
    cooldown: 0.15,
    aura: 0,
    rootCd: 1.2,
    fired: -10,
    lockId: 0,
    drones: [],
  };
  if (kind === "hive") ensureDrones(game, tower);
  game.towers.push(tower);
  game.occupied.add(cellKey(col, row));
  game.selected = tower.id;
  pushEvent(game, { type: "place" });
  return tower;
}

function towerById(game, id) {
  return game.towers.find((t) => t.id === id) || null;
}

function upgradeTower(game, id, path) {
  const tower = towerById(game, id);
  if (!tower || (path !== "A" && path !== "B")) return false;
  if (path === "A" && tower.rankB > 0) return false;
  if (path === "B" && tower.rankA > 0) return false;
  const rank = path === "A" ? tower.rankA : tower.rankB;
  const spec = TOWERS[tower.kind].upgrades[path][rank];
  if (!spec || game.gold < spec.cost) return false;
  if (!buildingOpen(game)) return false;
  game.gold -= spec.cost;
  tower.invested += spec.cost;
  if (path === "A") tower.rankA += 1;
  else tower.rankB += 1;
  tower.fired = game.time;
  if (tower.kind === "hive") ensureDrones(game, tower);
  pushEvent(game, { type: "upgrade" });
  return true;
}

function sellTower(game, id) {
  const index = game.towers.findIndex((t) => t.id === id);
  if (index < 0 || !buildingOpen(game)) return 0;
  const tower = game.towers[index];
  const refund = Math.floor(tower.invested * SELL_RATE);
  game.gold += refund;
  game.occupied.delete(cellKey(tower.col, tower.row));
  game.towers.splice(index, 1);
  if (game.selected === id) game.selected = null;
  pushEvent(game, { type: "sell", gold: refund });
  return refund;
}

function setTargeting(game, id, mode) {
  const tower = towerById(game, id);
  if (!tower || !buildingOpen(game)) return;
  if (!["first", "last", "strong", "close"].includes(mode)) return;
  tower.targeting = mode;
}

function typeRbe(type) {
  const def = ENEMIES[type];
  let total = def.hp;
  for (const child of def.children) total += typeRbe(child);
  return total;
}

function enemyRbe(enemy) {
  let total = enemy.hp;
  for (const child of enemy.childTypes) total += typeRbe(child);
  return total;
}

function seenTypes(game) {
  const found = [];
  if (!game.seen) return found;
  for (const type in ENEMIES) {
    if (game.seen[type]) found.push(type);
  }
  return found;
}

function spawnEnemy(game, type, dist, hp) {
  const def = ENEMIES[type];
  if (game.seen && def) game.seen[type] = true;
  const max = hp && hp > 0 ? hp : def.hp;
  const enemy = {
    id: game.nextId++,
    type,
    hp: max,
    hpMax: max,
    speed: def.speed,
    color: def.color,
    radius: def.radius,
    childTypes: def.children.slice(),
    immune: def.immune.slice(),
    resist: (def.resist || []).slice(),
    camo: def.camo,
    dist,
    alive: true,
    slowFactor: 1,
    slowUntil: 0,
    rootUntil: 0,
    revealedUntil: 0,
    rootedBy: {},
    burnUntil: 0,
    burnNext: 0,
    ancestors: [],
    x: 0,
    y: 0,
    dx: 1,
    dy: 0,
  };
  sit(game, enemy);
  game.enemies.push(enemy);
  return enemy;
}

function sit(game, enemy) {
  const p = pointAt(game.path, enemy.dist);
  enemy.x = p.x;
  enemy.y = p.y;
  enemy.dx = p.dx;
  enemy.dy = p.dy;
}

function immuneTo(enemy, type) {
  return enemy.immune.indexOf(type) !== -1;
}

// A resisted bite still lands. Half, rounded up, and never less than 1.
function resistedDamage(enemy, type, damage) {
  if (damage <= 0 || !enemy.resist || enemy.resist.indexOf(type) < 0) return damage;
  return Math.max(1, Math.ceil(damage / 2));
}

function burst(game, x, y, color, n, reach) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + hash(game.nextId, i);
    const sp = reach ? (reach / 0.42) * (0.35 + hash(i, n) * 0.75) : 30 + hash(i, n) * 50;
    game.particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0.35 + hash(n, i) * 0.2,
      max: 0.5,
      color,
      size: 2 + (i % 3),
    });
  }
  if (game.particles.length > 280) game.particles.splice(0, game.particles.length - 280);
}

function floater(game, x, y, text, color) {
  game.floaters.push({ x, y, text, color, life: 0.85, vy: -32 });
  if (game.floaters.length > 30) game.floaters.shift();
}

function soak(game, enemy, damage, type, ignoreImmunity, bucket, spill) {
  if (!enemy || !enemy.alive || damage <= 0) return;
  if (!ignoreImmunity && immuneTo(enemy, type)) return;
  if (!ignoreImmunity) damage = resistedDamage(enemy, type, damage);
  const use = Math.min(enemy.hp, damage);
  enemy.hp -= use;
  game.gold += use;
  bucket.gold += use;
  if (enemy.hp > 0) return;
  enemy.alive = false;
  game.pops += 1;
  bucket.pops += 1;
  if (game.time - game.lastPopSfx > 0.045) {
    game.lastPopSfx = game.time;
    pushEvent(game, { type: "pop" });
  }
  burst(game, enemy.x, enemy.y, enemy.color, enemy.hpMax > 8 ? 12 : 7);
  let excess = damage - use;
  if (spill != null) excess = Math.min(excess, spill);
  const kids = [];
  for (let i = 0; i < enemy.childTypes.length; i++) {
    const kid = spawnEnemy(game, enemy.childTypes[i], Math.max(0, enemy.dist - i * 14));
    kid.ancestors = enemy.ancestors.concat(enemy.id);
    kids.push(kid);
  }
  // A killing blow may nick a thick child for 1. That nick stops there.
  // A child born at 1 hp is the shed: flares, cinders, glimmers. They walk
  // at full health. A thick bite and a laser pass spill 0, so they nick nothing.
  if (excess > 0) {
    for (const kid of kids) {
      if (kid.hpMax <= 1) continue;
      soak(game, kid, 1, type, true, bucket, 0);
    }
  }
}

function hitEnemy(game, enemy, damage, type, spill) {
  if (!enemy || !enemy.alive) return 0;
  if (immuneTo(enemy, type)) return 0;
  const before = { x: enemy.x, y: enemy.y };
  const bucket = { gold: 0, pops: 0 };
  soak(game, enemy, damage, type, false, bucket, spill);
  if (bucket.gold > 0) floater(game, before.x, before.y - enemy.radius, "+" + bucket.gold, "#39ff14");
  return bucket.gold;
}

function visible(game, enemy, sees) {
  if (!enemy.camo) return true;
  if (sees) return true;
  return enemy.revealedUntil > game.time;
}

function onField(enemy) {
  return enemy.x > -12 && enemy.x < FIELD.w + 12 && enemy.y > -12 && enemy.y < FIELD.h + 12;
}

function speedMul(enemy, now) {
  if (now < enemy.rootUntil) return 0;
  if (now < enemy.slowUntil) return enemy.slowFactor;
  return 1;
}

function applySlow(enemy, factor, duration, now) {
  if (now >= enemy.slowUntil || factor < enemy.slowFactor) enemy.slowFactor = factor;
  enemy.slowUntil = now + duration;
}

function inRange(tower, enemy, range) {
  return Math.hypot(enemy.x - tower.x, enemy.y - tower.y) <= range + enemy.radius * 0.25;
}

function targetKey(tower, enemy) {
  if (tower.targeting === "last") return -enemy.dist;
  if (tower.targeting === "close") return -Math.hypot(enemy.x - tower.x, enemy.y - tower.y);
  if (tower.targeting === "strong") return enemyRbe(enemy) * 1000 + enemy.dist;
  return enemy.dist;
}

function pickTarget(game, tower, stats) {
  const gate = tower.targeting === "first" || tower.targeting === "last";
  let best = null;
  let bestKey = 0;
  let worth = null;
  let worthKey = 0;
  for (const enemy of game.enemies) {
    if (!enemy.alive || !onField(enemy)) continue;
    if (!visible(game, enemy, stats.sees)) continue;
    if (!inRange(tower, enemy, stats.range)) continue;
    const key = targetKey(tower, enemy);
    if (!best || key > bestKey) {
      best = enemy;
      bestKey = key;
    }
    // First and last still catch a mote at the gate. Strong and close leave
    // Plate alone unless a real foe is there: Clinker, or anything as heavy
    // as a Cinder. A spark is not that foe. If every foe shrugs the shot off,
    // the tower still fires, so the shatter shows.
    if (immuneTo(enemy, stats.damageType)) continue;
    if (!gate && enemyRbe(enemy) < 5) continue;
    if (!worth || key > worthKey) {
      worth = enemy;
      worthKey = key;
    }
  }
  return worth || best;
}

function laserHeld(game, tower, stats) {
  if (!tower.lockId) return null;
  const held = game.enemies.find((enemy) => enemy.id === tower.lockId);
  if (!held || !held.alive || !onField(held)) return null;
  if (!visible(game, held, stats.sees)) return null;
  if (!inRange(tower, held, stats.range)) return null;
  // A Plate or a Bulwark is the job. The beam keeps one of those until it
  // dies or leaves range. A softer lock is dropped the moment one of those
  // walks into the beam, so a fat shell does not keep the gun while its
  // plates leave. Two beams still split a pack: a plate lock is not broken
  // just because another plate is also in range.
  if (!immuneTo(held, "pierce")) {
    for (const enemy of game.enemies) {
      if (enemy === held || !enemy.alive || !onField(enemy)) continue;
      if (!visible(game, enemy, stats.sees)) continue;
      if (!inRange(tower, enemy, stats.range)) continue;
      if (!immuneTo(enemy, "pierce")) continue;
      tower.lockId = 0;
      return null;
    }
  }
  return held;
}

function laserAcquire(game, tower, stats) {
  // The heavy bite is why this tower is on the road. Two beams split a pack
  // of Plates. They share one only when it is the only body a quill cannot bite.
  const taken = {};
  for (const other of game.towers) {
    if (other === tower || other.kind !== "laser" || !other.lockId) continue;
    taken[other.lockId] = true;
  }
  let plate = null;
  let plateKey = 0;
  let shared = null;
  let sharedKey = 0;
  for (const enemy of game.enemies) {
    if (!enemy.alive || !onField(enemy)) continue;
    if (!visible(game, enemy, stats.sees)) continue;
    if (!inRange(tower, enemy, stats.range)) continue;
    if (!immuneTo(enemy, "pierce")) continue;
    const key = targetKey(tower, enemy);
    if (!shared || key > sharedKey) {
      shared = enemy;
      sharedKey = key;
    }
    if (taken[enemy.id]) continue;
    if (!plate || key > plateKey) {
      plate = enemy;
      plateKey = key;
    }
  }
  const next = plate || shared || pickTarget(game, tower, stats);
  tower.lockId = next ? next.id : 0;
  return next;
}

function aimAt(game, tower, enemy, shotSpeed, origin) {
  const ox = origin ? origin.x : tower.x;
  const oy = origin ? origin.y : tower.y;
  const dist = Math.max(1, Math.hypot(enemy.x - ox, enemy.y - oy));
  const lead = Math.min(0.55, dist / shotSpeed);
  const ahead = pointAt(game.path, enemy.dist + enemy.speed * speedMul(enemy, game.time) * lead);
  return ahead;
}

function launchBolts(game, tower, stats, target, x, y, from) {
  const ox = from ? from.x : x;
  const oy = from ? from.y : y;
  const aim = aimAt(game, tower, target, stats.shotSpeed, { x: ox, y: oy });
  const dx = aim.x - ox;
  const dy = aim.y - oy;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  const gap = stats.bolts > 2 ? 6 : 12;
  for (let i = 0; i < stats.bolts; i++) {
    const off = (i - (stats.bolts - 1) / 2) * gap;
    const tx = aim.x + nx * off;
    const ty = aim.y + ny * off;
    const vx = tx - ox;
    const vy = ty - oy;
    const vlen = Math.max(1, Math.hypot(vx, vy));
    game.shots.push({
      kind: "bolt",
      x: x,
      y: y,
      vx: (vx / vlen) * stats.shotSpeed,
      vy: (vy / vlen) * stats.shotSpeed,
      damage: stats.damage,
      damageType: stats.damageType,
      pierce: stats.pierce,
      thick: stats.thick || 0,
      thickAt: stats.thickAt || 0,
      sees: stats.sees,
      hit: {},
      alive: true,
      life: 1.4,
    });
  }
  pushEvent(game, { type: "shoot", kind: "bolt" });
}

function fire(game, tower, stats, target) {
  tower.fired = game.time;
  tower.cooldown = stats.cooldown;
  if (stats.attack === "bolt") {
    launchBolts(game, tower, stats, target, tower.x, tower.y - 8, tower);
    return;
  }
  if (stats.attack === "bomb") {
    // The centre of the volley meets the foe. Spare pots land behind it and
    // ahead of it, further apart than one blast, so a file is caught on both
    // sides. A heavy pot is the pack tool. A volley is the file tool.
    const step = stats.bombs > 1 ? Math.max(96, Math.round((stats.splash || 70) * 1.5)) : 0;
    const dist = Math.max(1, Math.hypot(target.x - tower.x, target.y - tower.y));
    const lead = Math.min(0.55, dist / stats.shotSpeed);
    const center = target.dist + target.speed * speedMul(target, game.time) * lead;
    const mid = (stats.bombs - 1) / 2;
    for (let i = 0; i < stats.bombs; i++) {
      const at = Math.max(0, Math.min(game.path.length - 1, center + (i - mid) * step));
      const aim = pointAt(game.path, at);
      const tx = aim.x;
      const ty = aim.y;
      const travel = Math.max(0.28, Math.hypot(tx - tower.x, ty - tower.y) / stats.shotSpeed);
      game.shots.push({
        kind: "bomb",
        x: tower.x,
        y: tower.y,
        tx,
        ty,
        born: game.time + i * 0.08,
        dur: travel,
        arc: 36,
        damage: stats.damage,
        splash: stats.splash,
        damageType: stats.damageType,
        sees: stats.sees,
        burn: stats.burn,
        alive: true,
        started: false,
      });
    }
    pushEvent(game, { type: "shoot", kind: "bomb" });
    return;
  }
  if (stats.attack === "beam") {
    hitEnemy(game, target, stats.damage, stats.damageType);
    game.beams.push({ x1: tower.x, y1: tower.y - 16, x2: target.x, y2: target.y, life: 0.12, max: 0.12 });
    pushEvent(game, { type: "shoot", kind: "beam" });
  }
}

function explode(game, shot) {
  shot.alive = false;
  const splash = shot.splash || 70;
  burst(game, shot.tx, shot.ty, "#ffb15a", Math.round(6 + splash / 24), splash);
  game.beams.push({ x1: shot.tx, y1: shot.ty, life: 0.38, max: 0.38, ring: splash });
  for (const enemy of game.enemies.slice()) {
    if (!enemy.alive) continue;
    if (!visible(game, enemy, shot.sees)) continue;
    if (Math.hypot(enemy.x - shot.tx, enemy.y - shot.ty) > shot.splash + enemy.radius) continue;
    if (immuneTo(enemy, shot.damageType)) {
      burst(game, enemy.x, enemy.y, "#e4c4a8", 5);
      continue;
    }
    hitEnemy(game, enemy, shot.damage, shot.damageType);
    if (shot.burn && enemy.alive) {
      enemy.burnUntil = Math.max(enemy.burnUntil, game.time + shot.burn);
      if (enemy.burnNext < game.time) enemy.burnNext = game.time + 0.45;
    }
    // A body that just popped sheds children at this spot. The burn stays on
    // whoever survived the pot. It does not catch the shed.
  }
}

function cloneTower(tower) {
  return {
    id: tower.id,
    kind: tower.kind,
    col: tower.col,
    row: tower.row,
    x: tower.x,
    y: tower.y,
    rankA: tower.rankA,
    rankB: tower.rankB,
    invested: tower.invested,
    targeting: tower.targeting,
    cooldown: tower.cooldown,
    aura: tower.aura,
    rootCd: tower.rootCd,
    fired: tower.fired,
    lockId: tower.lockId || 0,
    shedReach: tower.shedReach || 0,
    drones: (tower.drones || []).map((drone) => ({
      id: drone.id,
      x: drone.x,
      y: drone.y,
      fx: drone.fx,
      fy: drone.fy,
      state: drone.state,
      targetId: drone.targetId,
      lineId: drone.lineId || 0,
      cooldown: drone.cooldown,
    })),
  };
}

// A drone parks on the grass side of the hub, away from the nearest road.
function droneHome(game, tower, index, count) {
  let nx = 0;
  let ny = -1;
  let best = Infinity;
  const samples = game.samples || [];
  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i];
    const dx = tower.x - sample.x;
    const dy = tower.y - sample.y;
    const dist = Math.hypot(dx, dy);
    if (dist < best && dist > 0.5) {
      best = dist;
      nx = dx / dist;
      ny = dy / dist;
    }
  }
  const alongX = -ny;
  const alongY = nx;
  const spread = (index - (count - 1) / 2) * 13;
  const out = count > 1 ? 16 : 10;
  return {
    x: tower.x + nx * out + alongX * spread,
    y: tower.y + ny * out + alongY * spread,
  };
}

function ensureDrones(game, tower) {
  const stats = statsFor(tower);
  if (!tower.drones) tower.drones = [];
  const want = stats.drones || 1;
  while (tower.drones.length < want) {
    const home = droneHome(game, tower, tower.drones.length, want);
    tower.drones.push({
      id: tower.drones.length + 1,
      x: home.x,
      y: home.y,
      fx: nxOf(home, tower),
      fy: nyOf(home, tower),
      state: "idle",
      targetId: 0,
      lineId: 0,
      cooldown: 0.1 + tower.drones.length * 0.05,
    });
  }
}

function nxOf(home, tower) {
  const dx = home.x - tower.x;
  const dy = home.y - tower.y;
  const dist = Math.hypot(dx, dy);
  return dist > 0.5 ? dx / dist : 1;
}

function nyOf(home, tower) {
  const dx = home.x - tower.x;
  const dy = home.y - tower.y;
  const dist = Math.hypot(dx, dy);
  return dist > 0.5 ? dy / dist : 0;
}

function enemyById(game, id) {
  if (!id) return null;
  for (const enemy of game.enemies) if (enemy.alive && enemy.id === id) return enemy;
  return null;
}

function flyToward(drone, x, y, speed, dt) {
  const dx = x - drone.x;
  const dy = y - drone.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1.5 || dist <= speed * dt) {
    drone.x = x;
    drone.y = y;
    if (dist > 0.5) {
      drone.fx = dx / dist;
      drone.fy = dy / dist;
    }
    return true;
  }
  drone.fx = dx / dist;
  drone.fy = dy / dist;
  drone.x += drone.fx * speed * dt;
  drone.y += drone.fy * speed * dt;
  return false;
}

// Nose at a point. A step shorter than this leaves the last facing alone.
function faceAt(drone, x, y) {
  const dx = x - drone.x;
  const dy = y - drone.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= 0.5) return;
  drone.fx = dx / dist;
  drone.fy = dy / dist;
}

function nearestRoad(game, x, y) {
  let best = Infinity;
  let rx = 0;
  let ry = -1;
  const samples = game.samples;
  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i];
    const dx = x - sample.x;
    const dy = y - sample.y;
    const dist = Math.hypot(dx, dy);
    if (dist < best) {
      best = dist;
      if (dist > 0.5) {
        rx = dx / dist;
        ry = dy / dist;
      }
    }
  }
  return { dist: best, x: rx, y: ry };
}

// The perch sits off the verge. The flight to it may cross the road. Shoving
// every step pinned a drone on the wrong side of a bend.
function shoveOffRoad(game, x, y) {
  let px = x;
  let py = y;
  for (let n = 0; n < 3; n++) {
    const road = nearestRoad(game, px, py);
    if (road.dist >= 50) break;
    const push = 50 - road.dist + 0.5;
    px += road.x * push;
    py += road.y * push;
  }
  return { x: px, y: py };
}

function pushOffRoad(game, spot) {
  const clear = shoveOffRoad(game, spot.x, spot.y);
  spot.x = clear.x;
  spot.y = clear.y;
  return spot;
}

// Hover beside the foe, off the road. The side already occupied wins a tie,
// so the drone does not flicker across the track. The flight to that perch
// may cross the road, and so may the flight home.
function dronePerch(game, enemy, drone) {
  const ux = enemy.dx || 1;
  const uy = enemy.dy || 0;
  const span = Math.hypot(ux, uy) || 1;
  const tx = ux / span;
  const ty = uy / span;
  const gap = 68;
  const back = 24;
  const sides = [-1, 1].map((sign) => ({
    x: enemy.x - ty * sign * gap - tx * back,
    y: enemy.y + tx * sign * gap - ty * back,
  }));
  let best = sides[0];
  let bestScore = -Infinity;
  for (const spot of sides) {
    let clear = Infinity;
    const samples = game.samples;
    for (let i = 0; i < samples.length; i++) {
      const along = Math.min(i * 12, game.path.length);
      if (Math.abs(along - enemy.dist) < 48) continue;
      const dist = Math.hypot(samples[i].x - spot.x, samples[i].y - spot.y);
      if (dist < clear) clear = dist;
    }
    if (clear === Infinity) clear = gap;
    const stay = Math.hypot(spot.x - drone.x, spot.y - drone.y);
    const score = clear - stay * 0.35;
    if (score > bestScore) {
      bestScore = score;
      best = spot;
    }
  }
  return pushOffRoad(game, best);
}

function droneTaken(game, drone) {
  const taken = {};
  for (const otherTower of game.towers) {
    if (!otherTower.drones) continue;
    for (const other of otherTower.drones) {
      if (other !== drone && other.state === "chase" && other.targetId) taken[other.targetId] = true;
    }
  }
  return taken;
}

function inLine(enemy, lineId) {
  if (enemy.id === lineId) return true;
  const ancestors = enemy.ancestors;
  for (let i = 0; i < ancestors.length; i++) if (ancestors[i] === lineId) return true;
  return false;
}

function claimDroneTarget(game, tower, stats, drone) {
  const taken = droneTaken(game, drone);
  let best = null;
  let bestKey = 0;
  for (const enemy of game.enemies) {
    if (!enemy.alive || !onField(enemy) || taken[enemy.id]) continue;
    if (!visible(game, enemy, stats.sees)) continue;
    if (immuneTo(enemy, stats.damageType)) continue;
    if (!inRange(tower, enemy, stats.range)) continue;
    const key = targetKey(tower, enemy);
    if (!best || key > bestKey) {
      best = enemy;
      bestKey = key;
    }
  }
  return best;
}

// Children of the locked body, including Plate and Bulwark. A fresh lock still
// refuses those. The drone stays until every descendant is gone.
function claimLine(game, tower, stats, drone) {
  if (!drone.lineId) return null;
  const taken = droneTaken(game, drone);
  let best = null;
  let bestKey = 0;
  for (const enemy of game.enemies) {
    if (!enemy.alive || !onField(enemy) || taken[enemy.id]) continue;
    if (!inLine(enemy, drone.lineId)) continue;
    if (!visible(game, enemy, stats.sees)) continue;
    const key = targetKey(tower, enemy);
    if (!best || key > bestKey) {
      best = enemy;
      bestKey = key;
    }
  }
  return best;
}

function sendDroneHome(game, tower, drone, index) {
  drone.state = "return";
  drone.targetId = 0;
  drone.lineId = 0;
  const home = droneHome(game, tower, index, tower.drones.length);
  faceAt(drone, home.x, home.y);
}

// The ring only grants a new lock. The drone stays with that foe outside the
// ring, and with every descendant, then flies home once that line is gone.
function updateDrones(game, tower, stats, dt) {
  ensureDrones(game, tower);
  const speed = stats.droneSpeed || 220;
  const gun = 104;
  for (let index = 0; index < tower.drones.length; index++) {
    const drone = tower.drones[index];
    if (drone.state !== "chase") {
      const home = droneHome(game, tower, index, tower.drones.length);
      const parked = flyToward(drone, home.x, home.y, speed, dt);
      drone.state = parked ? "idle" : "return";
      drone.targetId = 0;
      drone.lineId = 0;
      if (!parked) continue;
      const next = claimDroneTarget(game, tower, stats, drone);
      if (!next) continue;
      drone.state = "chase";
      drone.targetId = next.id;
      drone.lineId = next.id;
      faceAt(drone, next.x, next.y);
      continue;
    }
    let target = enemyById(game, drone.targetId);
    if (!target) {
      target = claimLine(game, tower, stats, drone);
      if (!target) {
        sendDroneHome(game, tower, drone, index);
        continue;
      }
      drone.targetId = target.id;
      faceAt(drone, target.x, target.y);
    }
    const perch = dronePerch(game, target, drone);
    flyToward(drone, perch.x, perch.y, speed, dt);
    faceAt(drone, target.x, target.y);
    drone.cooldown -= dt;
    if (drone.cooldown > 0) continue;
    if (Math.hypot(drone.x - target.x, drone.y - target.y) > gun) continue;
    launchBolts(game, tower, stats, target, drone.x, drone.y);
    drone.cooldown = stats.cooldown;
    tower.fired = game.time;
    if (!target.alive) {
      const heir = claimLine(game, tower, stats, drone);
      if (!heir) sendDroneHome(game, tower, drone, index);
      else {
        drone.targetId = heir.id;
        faceAt(drone, heir.x, heir.y);
      }
    }
  }
}

function markWave(game, n) {
  game.waveMark = {
    wave: n,
    gold: game.gold,
    lives: game.lives,
    pops: game.pops,
    leaked: game.leaked,
    nextId: game.nextId,
    towers: game.towers.map(cloneTower),
    occupied: Array.from(game.occupied),
  };
}

function restoreWave(game) {
  const mark = game.waveMark;
  if (!mark) return false;
  game.gold = mark.gold;
  game.lives = mark.lives;
  game.pops = mark.pops;
  game.leaked = mark.leaked;
  game.nextId = mark.nextId;
  game.towers = mark.towers.map(cloneTower);
  game.occupied = new Set(mark.occupied);
  game.enemies = [];
  game.queue = [];
  game.shots = [];
  game.beams = [];
  game.particles = [];
  game.floaters = [];
  game.selected = null;
  game.paused = false;
  game.shake = 0;
  game.banner = { text: "", until: 0 };
  game.wave = mark.wave - 1;
  game.phase = mark.wave <= 1 ? "ready" : "break";
  const upcoming = waveDef(mark.wave);
  game.hint = (upcoming && upcoming.hint) || "Same wave. Change the defence, then send.";
  return true;
}

function appendWave(game, n) {
  const def = waveDef(n);
  if (!def) return false;
  markWave(game, n);
  game.wave = n;
  game.phase = "combat";
  game.hint = "Watch the road.";
  game.banner = { text: "Wave " + n, until: game.time + 2.2 };
  let t = game.time + 0.4;
  if (game.queue.length) t = game.queue[game.queue.length - 1].at + 0.85;
  for (const group of def.groups) {
    if (group.hold) t += group.hold;
    for (let i = 0; i < group.count; i++) {
      game.queue.push({ type: group.type, at: t, hp: group.hp || 0 });
      t += group.gap;
    }
  }
  pushEvent(game, { type: "wave", wave: n });
  return true;
}

function callWave(game) {
  if (game.phase === "ready") return appendWave(game, 1);
  if (game.phase === "break") return appendWave(game, game.wave + 1);
  return false;
}

function leak(game, enemy) {
  if (!enemy.alive) return;
  const loss = enemyRbe(enemy);
  enemy.alive = false;
  game.lives -= loss;
  game.leaked += loss;
  floater(game, Math.min(FIELD.w - 40, enemy.x), enemy.y, "-" + loss, "#ff4d6d");
  game.shake = Math.min(9, game.shake + Math.min(6, loss / 5));
  pushEvent(game, { type: "leak", loss });
  if (game.lives <= 0) {
    game.lives = 0;
    game.phase = "lost";
    pushEvent(game, { type: "lose" });
  }
}

function tick(game, dt) {
  if (game.phase === "won" || game.phase === "lost") return;

  while (game.queue.length && game.queue[0].at <= game.time) {
    const spawn = game.queue.shift();
    spawnEnemy(game, spawn.type, 0, spawn.hp);
  }

  for (const enemy of game.enemies) {
    if (!enemy.alive) continue;
    const mul = speedMul(enemy, game.time);
    enemy.dist += enemy.speed * mul * dt;
    sit(game, enemy);
    if (enemy.dist >= game.path.length) leak(game, enemy);
    if (game.phase === "lost") return;
  }

  for (const enemy of game.enemies) {
    if (!enemy.alive || enemy.burnUntil <= game.time || game.time < enemy.burnNext) continue;
    enemy.burnNext += 0.45;
    hitEnemy(game, enemy, 1, "blast");
  }

  for (const tower of game.towers) {
    const stats = statsFor(tower);
    if (!stats.reveal) continue;
    for (const enemy of game.enemies) {
      if (!enemy.alive || !enemy.camo) continue;
      if (inRange(tower, enemy, stats.range)) enemy.revealedUntil = game.time + (stats.revealTime || 0.3);
    }
  }

  for (const tower of game.towers) {
    const stats = statsFor(tower);
    if (stats.attack === "drone") {
      updateDrones(game, tower, stats, dt);
      continue;
    }
    if (stats.attack === "laser") {
      let target = laserHeld(game, tower, stats);
      if (!target) target = laserAcquire(game, tower, stats);
      tower.cooldown -= dt;
      if (target && tower.cooldown <= 0) {
        const bite = immuneTo(target, "pierce") ? Math.max(stats.damage, stats.plate || 0) : stats.damage;
        hitEnemy(game, target, bite, stats.damageType, 0);
        tower.fired = game.time;
        tower.cooldown = stats.cooldown;
        pushEvent(game, { type: "shoot", kind: "laser" });
        if (!target.alive) laserAcquire(game, tower, stats);
      }
      continue;
    }
    if (stats.attack === "aura") {
      const near = [];
      for (const enemy of game.enemies) {
        if (!enemy.alive || !onField(enemy)) continue;
        if (!visible(game, enemy, stats.sees)) continue;
        if (!inRange(tower, enemy, stats.range)) continue;
        near.push(enemy);
        applySlow(enemy, stats.slow, stats.slowDur, game.time);
      }
      tower.aura -= dt;
      if (tower.aura <= 0) {
        tower.aura = stats.aura;
        tower.fired = game.time;
        for (const enemy of near) {
          if (enemy.alive) hitEnemy(game, enemy, stats.damage, stats.damageType);
        }
      }
      if (stats.root) {
        tower.rootCd -= dt;
        const fresh = [];
        for (const enemy of near) {
          if (!enemy.rootedBy[tower.id]) fresh.push(enemy);
        }
        if (tower.rootCd <= 0 && fresh.length) {
          let strongest = fresh[0];
          for (const enemy of fresh) if (enemyRbe(enemy) > enemyRbe(strongest)) strongest = enemy;
          if (strongest.alive) {
            strongest.rootedBy[tower.id] = true;
            strongest.rootUntil = game.time + stats.root;
            tower.rootCd = stats.rootCd || 3.3;
          }
        }
        for (const enemy of game.enemies) {
          if (!enemy.alive || !enemy.rootedBy[tower.id]) continue;
          let inside = false;
          for (const candidate of near) if (candidate === enemy) inside = true;
          if (!inside) enemy.rootedBy[tower.id] = false;
        }
      }
      continue;
    }
    tower.cooldown -= dt;
    if (tower.cooldown > 0) continue;
    const target = pickTarget(game, tower, stats);
    if (!target) continue;
    fire(game, tower, stats, target);
  }

  for (const shot of game.shots) {
    if (!shot.alive) continue;
    if (shot.kind === "bolt") {
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
      shot.life -= dt;
      for (const enemy of game.enemies) {
        if (!shot.alive || !enemy.alive) continue;
        if (shot.hit[enemy.id]) continue;
        if (!visible(game, enemy, shot.sees)) continue;
        if (Math.hypot(enemy.x - shot.x, enemy.y - shot.y) > enemy.radius + 6) continue;
        shot.hit[enemy.id] = true;
        if (immuneTo(enemy, shot.damageType)) {
          shot.alive = false;
          burst(game, enemy.x, enemy.y, "#d5dee6", 4);
          break;
        }
        // The heavy bite lands only when the body is at least that thick.
        // A geode meets Deepnib and does not meet Heartspike. The surplus of
        // that bite does not spill, so the shed spawns and walks.
        const gate = shot.thickAt || shot.thick;
        const thickHit = shot.thick && enemy.hpMax >= gate;
        const bite = thickHit ? shot.thick : shot.damage;
        hitEnemy(game, enemy, bite, shot.damageType, thickHit ? 0 : null);
        shot.pierce -= 1;
        if (shot.pierce <= 0) {
          shot.alive = false;
          break;
        }
      }
      if (shot.life <= 0 || shot.x < -80 || shot.x > FIELD.w + 80 || shot.y < -80 || shot.y > FIELD.h + 80) {
        shot.alive = false;
      }
      continue;
    }
    if (shot.kind === "bomb") {
      if (game.time < shot.born) continue;
      const p = (game.time - shot.born) / shot.dur;
      if (p >= 1) explode(game, shot);
    }
  }

  game.enemies = game.enemies.filter((e) => e.alive);
  game.shots = game.shots.filter((s) => s.alive);

  if (game.phase === "combat" && game.queue.length === 0 && game.enemies.length === 0) {
    const paid = grantRoundPay(game);
    game.phase = "break";
    const next = waveAt(game.wave);
    game.hint = (next && next.hint) || "The road is clear. Build, then send.";
    game.banner = { text: paid ? ("Round +" + paid) : "Build", until: game.time + 2.2 };
  }

  for (const particle of game.particles) {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 20 * dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  for (const floater of game.floaters) {
    floater.life -= dt;
    floater.y += floater.vy * dt;
  }
  game.floaters = game.floaters.filter((f) => f.life > 0);
  for (const beam of game.beams) beam.life -= dt;
  game.beams = game.beams.filter((b) => b.life > 0);
  game.shake = Math.max(0, game.shake - dt * 12);
}

function step(game, dt) {
  if (game.paused || game.phase === "won" || game.phase === "lost") return;
  game.acc += dt * game.speed;
  const h = 1 / 60;
  let n = 0;
  while (game.acc >= h && n < 30) {
    game.time += h;
    tick(game, h);
    game.acc -= h;
    n += 1;
    if (game.phase === "won" || game.phase === "lost") {
      game.acc = 0;
      break;
    }
  }
  if (n === 30) game.acc = 0;
}

function grantRoundPay(game) {
  const def = waveDef(game.wave);
  const pay = def && def.pay ? def.pay : 0;
  if (pay) game.gold += pay;
  return pay;
}

function waveRoster(index) {
  const wave = waveAt(index);
  if (!wave) return [];
  const counts = [];
  const seen = {};
  for (const group of wave.groups) {
    if (seen[group.type] == null) {
      seen[group.type] = counts.length;
      counts.push({ type: group.type, count: 0 });
    }
    counts[seen[group.type]].count += group.count;
  }
  return counts;
}



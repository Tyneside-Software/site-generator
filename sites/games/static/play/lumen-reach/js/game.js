/* Lumen Reach — rules engine. Pure state + functions, no DOM (the AI and the sim harness call into this). */
(function () {
  var T = LR.TERRAIN, U = LR.UNITS, R = LR.RULES;

  // ---------- state helpers ----------
  LR.grid = function (g) { return g._grid || (g._grid = new LR.Grid(g.map.W, g.map.H)); };
  LR.log = function (g, pid, msg, kind, tile) {
    var e = { turn: g.turn, pid: pid, msg: msg, kind: kind || 'info', tile: tile == null ? -1 : tile, seq: ++g.logSeq };
    g.log.push(e);
    if (g.log.length > 300) g.log.splice(0, g.log.length - 300);
    return e;
  };
  LR.player = function (g, pid) { return g.players[pid]; };
  LR.cityById = function (g, id) { for (var k = 0; k < g.cities.length; k++) if (g.cities[k].id === id) return g.cities[k]; return null; };
  LR.unitById = function (g, id) { for (var k = 0; k < g.units.length; k++) if (g.units[k].id === id) return g.units[k]; return null; };
  LR.citiesOf = function (g, pid) { return g.cities.filter(function (c) { return c.owner === pid; }); };
  LR.unitsOf = function (g, pid) { return g.units.filter(function (u) { return u.owner === pid; }); };
  LR.isMil = function (u) { return U[u.type].cls !== 'civil'; };

  LR.index = function (g) {
    var N = g.map.W * g.map.H, ua = new Array(N).fill(null), ca = new Array(N).fill(null);
    g.units.forEach(function (u) { ua[u.tile] = u; });
    g.cities.forEach(function (c) { ca[c.tile] = c; });
    g._ua = ua; g._ca = ca;
  };
  LR.unitAt = function (g, i) { if (!g._ua) LR.index(g); return g._ua[i]; };
  LR.cityAt = function (g, i) { if (!g._ca) LR.index(g); return g._ca[i]; };
  LR.passable = function (g, i) { return T[g.map.t[i]].mv > 0; };

  // ---------- new game ----------
  LR.newGame = function (o) {
    var size = LR.SIZES[o.size || 'medium'], nP = 1 + size.rivals;
    var seed = o.seed != null ? o.seed : (Math.random() * 1e9) | 0;
    var map = LR.generateMap(seed, o.size || 'medium', nP);
    var g = {
      v: 1, seed: seed, rng: seed ^ 0x5bd1e995, turn: 1, cur: 0, logSeq: 0,
      size: o.size || 'medium', length: o.length || 'standard', diff: o.diff || 'captain', banner: o.banner || 'none',
      turnLimit: LR.LENGTHS[o.length || 'standard'].turns, allAI: !!o.allAI,
      map: { W: map.W, H: map.H, t: map.t, sp: map.sp, ruin: map.ruin },
      players: [], cities: [], units: [], owner: new Array(map.W * map.H).fill(-1),
      wonders: {}, nextId: 1, log: [], over: null, recent: [], spire: {}
    };
    // Pick rival factions
    var rivals = [1, 2, 3];
    if (o.rivals) rivals = o.rivals.slice();
    else { LR.shuffle(g, rivals); rivals = rivals.slice(0, size.rivals); }
    var facs = [0].concat(rivals);
    var starts = map.starts.slice();
    facs.forEach(function (f, pid) {
      var F = LR.FACTIONS[f];
      g.players.push({
        id: pid, faction: f, name: F.name, leader: F.leader, color: F.color, human: pid === 0 && !o.allAI,
        alive: true, techs: {}, research: null, lore: 0, kills: 0, lost: 0, capital: -1, cityNames: 0,
        personality: F.personality || LR.DEFAULT_PERSONALITY, explored: new Array(map.W * map.H).fill(0), ai: {}
      });
    });
    g.players.forEach(function (p, pid) {
      var s = starts[pid];
      var c = LR.foundCityAt(g, pid, s, true);
      p.capital = c.id;
      var free = LR.grid(g).nb[s].filter(function (j) { return LR.passable(g, j) && !LR.unitAt(g, j); });
      var place = function (type) { var j = free.shift(); if (j != null) LR.makeUnit(g, pid, type, j); };
      place('warrior'); place('pioneer');
      if (!p.human || o.allAI) {
        if (g.diff === 'sovereign') place('pioneer');
      }
      if (p.human) {
        if (g.diff === 'novice') place('warrior');
        if (g.banner === 'forge') p.techs.bronze = 1;
        if (g.banner === 'quill') p.techs.writing = 1;
        if (g.banner === 'horn') place('warrior');
      }
    });
    g.players.forEach(function (p) { LR.refreshVis(g, p.id); });
    LR.log(g, null, 'The age of lanterns begins. ' + g.turnLimit + ' turns remain before the long night.', 'sys');
    LR.beginTurn(g);
    return g;
  };

  LR.makeUnit = function (g, pid, type, tile) {
    var u = { id: g.nextId++, owner: pid, type: type, tile: tile, hp: 100, mv: U[type].mv, acted: false, moved: false,
      fort: false, sleep: false, vet: false, kills: 0, path: null };
    if (LR.isMil(u) && g.wonders.citadel === pid) u.vet = true;
    g.units.push(u);
    if (g._ua) g._ua[tile] = u;
    return u;
  };
  LR.removeUnit = function (g, u) {
    var k = g.units.indexOf(u); if (k >= 0) g.units.splice(k, 1);
    if (g._ua && g._ua[u.tile] === u) g._ua[u.tile] = null;
  };

  // ---------- cities ----------
  LR.cityName = function (g, pid) {
    var p = g.players[pid], list = LR.FACTIONS[p.faction].cities, n = p.cityNames++;
    return n < list.length ? list[n] : list[n % list.length] + ' ' + ['II', 'III', 'IV'][Math.floor(n / list.length) - 1 | 0];
  };
  LR.canFound = function (g, pid, i) {
    if (!LR.passable(g, i)) return 'Cannot settle here.';
    var grid = LR.grid(g);
    for (var k = 0; k < g.cities.length; k++) if (grid.dist(g.cities[k].tile, i) < R.cityMinDist) return 'Too close to ' + g.cities[k].name + ' (cities need 2 empty hexes between them).';
    if (g.owner[i] >= 0) { var oc = LR.cityById(g, g.owner[i]); if (oc && oc.owner !== pid) return 'Inside foreign territory.'; }
    return null;
  };
  LR.foundCityAt = function (g, pid, i, isCap) {
    var c = { id: g.nextId++, owner: pid, origOwner: pid, name: LR.cityName(g, pid), tile: i, pop: 1, food: 0, prod: 0,
      build: null, buildings: {}, hp: R.cityBaseHP, focus: 'balanced', founded: g.turn, capital: !!isCap, struck: false };
    g.cities.push(c);
    if (g._ca) g._ca[i] = c;
    g.owner[i] = c.id;
    LR.claim(g, c);
    if (g.map.ruin[i]) g.map.ruin[i] = 0;
    return c;
  };
  LR.cityRadius = function (c) { return c.pop >= 3 ? 2 : 1; };
  LR.claim = function (g, c) {
    var rad = LR.cityRadius(c), grid = LR.grid(g), got = 0;
    grid.within(c.tile, rad).forEach(function (j) {
      if (g.owner[j] < 0) { g.owner[j] = c.id; got++; }
    });
    return got;
  };
  LR.cityTiles = function (g, c) {
    var out = [], grid = LR.grid(g);
    grid.within(c.tile, 2).forEach(function (j) { if (g.owner[j] === c.id && j !== c.tile) out.push(j); });
    return out;
  };
  LR.maxHP = function (c) { return R.cityBaseHP + (c.buildings.walls ? R.wallsHP : 0); };

  LR.tileYield = function (g, i) {
    var t = T[g.map.t[i]], y = { f: t.f, i: t.i, l: t.l }, s = g.map.sp[i];
    if (s) { var S = LR.SPECIALS[s]; y.f += S.f; y.i += S.i; y.l += S.l; }
    return y;
  };

  // Full yield breakdown for a city. Cached per call site; cheap enough to recompute.
  LR.cityYield = function (g, c) {
    var p = g.players[c.owner], w = LR.FOCI[c.focus].w;
    var tiles = LR.cityTiles(g, c).map(function (j) {
      var y = LR.tileYield(g, j);
      var enemy = LR.unitAt(g, j); if (enemy && enemy.owner !== c.owner) return null; // occupied by an enemy
      if (c.buildings.harbor && g.map.t[j] === 'water') y.f += 1;
      return { i: j, y: y, v: y.f * w.f + y.i * w.i + y.l * w.l + (y.f + y.i + y.l) * 0.01 };
    }).filter(Boolean);
    var cy = LR.tileYield(g, c.tile);
    var f = 3 + (g.map.sp[c.tile] ? cy.f : 0), ind = 3 + (g.map.sp[c.tile] ? cy.i : 0), lore = 2 + (g.map.sp[c.tile] ? cy.l : 0);
    // Greedy pick by focus, but lean on food when the city would stall (focus sets the surplus it aims for).
    var floor = { balanced: 2, growth: 4, industry: 1, lore: 1 }[c.focus] || 2, worked = [];
    var fSoFar = f + (c.buildings.granary ? 2 : 0);
    for (var slot = 0; slot < c.pop && tiles.length; slot++) {
      var need = (2 * c.pop + floor - fSoFar) / (c.pop - slot);
      var bi = 0, bv = -1e9;
      for (var k = 0; k < tiles.length; k++) {
        var v = tiles[k].v + (need > 0 ? tiles[k].y.f * Math.min(3, need) * 0.9 : 0);
        if (v > bv) { bv = v; bi = k; }
      }
      var pickT = tiles.splice(bi, 1)[0]; worked.push(pickT); fSoFar += pickT.y.f;
    }
    worked.forEach(function (o) { f += o.y.f; ind += o.y.i; lore += o.y.l; });
    lore += Math.ceil(c.pop / 2);
    var B = c.buildings;
    if (B.granary) f += 2;
    if (B.forge) ind += 2;
    if (B.library) lore += 2;
    if (B.academy) lore += 3;
    if (B.foundry) ind += 3;
    if (g.wonders.terraces === c.owner) f += 1;
    if (g.wonders.circle === c.owner) lore += 2;
    if (c.capital && p.human && g.banner === 'plough') f += 2;
    var lm = 1 + (B.library ? 0.15 : 0) + (B.academy ? 0.25 : 0) + (B.observatory ? 0.5 : 0);
    var im = 1 + (B.foundry ? 0.2 : 0);
    if (!p.human) { var m = LR.DIFFS[g.diff].mult; lm *= m; im *= m; f = f * (1 + (m - 1) * 0.5); }
    lore = Math.round(lore * lm); ind = Math.round(ind * im); f = Math.round(f);
    var net = f - 2 * c.pop, need = LR.growNeed(c);
    return { food: f, ind: ind, lore: lore, net: net, need: need, worked: worked.map(function (o) { return o.i; }),
      growIn: net > 0 ? Math.ceil((need - c.food) / net) : (net < 0 ? -Math.ceil((c.food + 1) / -net) : 0) };
  };
  LR.growNeed = function (c) { return R.growBase + R.growPerPop * c.pop; };

  // ---------- production ----------
  LR.unitCap = function (g, pid) {
    var n = LR.citiesOf(g, pid).length, cap = R.unitCapBase + R.unitCapPerCity * n;
    if (!g.players[pid].human) cap += LR.DIFFS[g.diff].capBonus;
    return cap;
  };
  LR.milCount = function (g, pid) { return g.units.filter(function (u) { return u.owner === pid && LR.isMil(u); }).length; };
  LR.hasTech = function (g, pid, t) { return !t || !!g.players[pid].techs[t]; };
  LR.buildCost = function (g, c, b) {
    if (b.kind === 'unit') return b.key === 'pioneer' ? U.pioneer.cost + R.pioneerCityCost * (LR.citiesOf(g, c.owner).length - 1) : U[b.key].cost;
    if (b.kind === 'bld') return LR.BUILDINGS[b.key].cost;
    return LR.WONDERS[b.key].cost;
  };
  LR.buildName = function (b) { return b.kind === 'unit' ? U[b.key].name : b.kind === 'bld' ? LR.BUILDINGS[b.key].name : LR.WONDERS[b.key].name; };
  LR.coastal = function (g, c) { return LR.grid(g).within(c.tile, 2).some(function (j) { return g.map.t[j] === 'water' && g.owner[j] === c.id; }); };
  // Everything a city could build right now, with a reason when blocked.
  LR.buildOptions = function (g, c) {
    var pid = c.owner, out = [], y = LR.cityYield(g, c);
    var add = function (kind, key, def, blocked) {
      var b = { kind: kind, key: key }, cost = LR.buildCost(g, c, b);
      var have = (c.build && c.build.kind === kind && c.build.key === key) ? c.prod : Math.min(c.prod, cost);
      out.push({ kind: kind, key: key, name: def.name, cost: cost, desc: def.desc, blocked: blocked || null,
        turns: Math.max(1, Math.ceil((cost - have) / Math.max(1, y.ind))) });
    };
    LR.UNIT_ORDER.forEach(function (k) {
      var d = U[k]; if (!LR.hasTech(g, pid, d.tech)) return;
      var bl = null;
      if (k === 'pioneer' && c.pop < 2) bl = 'Needs population 2';
      if (k !== 'pioneer' && LR.milCount(g, pid) >= LR.unitCap(g, pid)) bl = 'Unit cap reached (' + LR.unitCap(g, pid) + ')';
      add('unit', k, d, bl);
    });
    LR.BUILDING_ORDER.forEach(function (k) {
      var d = LR.BUILDINGS[k]; if (!LR.hasTech(g, pid, d.tech) || c.buildings[k]) return;
      if (d.needsWater && !LR.coastal(g, c)) return;
      add('bld', k, d);
    });
    LR.WONDER_ORDER.forEach(function (k) {
      var d = LR.WONDERS[k]; if (!LR.hasTech(g, pid, d.tech) || g.wonders[k] != null) return;
      add('won', k, d);
    });
    return out;
  };
  LR.setBuild = function (g, c, kind, key) {
    var prev = c.build;
    c.build = kind ? { kind: kind, key: key } : null;
    if (prev && prev.key === 'spire' && g.spire[c.owner] === c.id) delete g.spire[c.owner];
    if (kind === 'won' && key === 'spire' && g.spire[c.owner] !== c.id) {
      g.spire[c.owner] = c.id;
      LR.log(g, null, g.players[c.owner].name + ' has begun the LUMEN SPIRE in ' + c.name + '!', 'alert', c.tile);
    }
  };

  function spawnTile(g, c) {
    if (!LR.unitAt(g, c.tile)) return c.tile;
    var grid = LR.grid(g), best = null;
    grid.nb[c.tile].concat(grid.within(c.tile, 2)).some(function (j) {
      if (LR.passable(g, j) && !LR.unitAt(g, j) && !LR.cityAt(g, j) && (g.owner[j] === c.id || grid.dist(j, c.tile) === 1)) { best = j; return true; }
      return false;
    });
    return best;
  }

  function cityTurn(g, c) {
    var p = g.players[c.owner], y = LR.cityYield(g, c);
    // growth
    c.food += y.net;
    if (c.food >= y.need) {
      c.food -= y.need; c.pop++;
      var got = LR.claim(g, c);
      if (p.human) LR.log(g, c.owner, c.name + ' grew to ' + c.pop + (got ? ' and its light spread.' : '.'), 'good', c.tile);
    } else if (c.food < 0) {
      if (c.pop > 1) { c.pop--; if (p.human) LR.log(g, c.owner, c.name + ' is starving and lost a citizen!', 'bad', c.tile); }
      c.food = 0;
    }
    // production
    c.prod += y.ind;
    if (c.build) {
      var b = c.build, cost = LR.buildCost(g, c, b);
      if (b.kind === 'won' && g.wonders[b.key] != null) { c.build = null; }
      else if (c.prod >= cost) {
        if (b.kind === 'unit') {
          var blocked = null;
          if (b.key === 'pioneer' && c.pop < 2) blocked = 'needs population 2';
          else if (b.key !== 'pioneer' && LR.milCount(g, c.owner) >= LR.unitCap(g, c.owner)) blocked = 'unit cap reached';
          var st = blocked ? null : spawnTile(g, c);
          if (!blocked && st == null) blocked = 'no room to deploy';
          if (blocked) { c.prod = cost; if (p.human) LR.log(g, c.owner, c.name + ': ' + U[b.key].name + ' waiting (' + blocked + ').', 'warn', c.tile); }
          else {
            c.prod -= cost;
            if (b.key === 'pioneer') c.pop--;
            LR.makeUnit(g, c.owner, b.key, st);
            if (p.human) LR.log(g, c.owner, c.name + ' trained a ' + U[b.key].name + '.', 'good', c.tile);
            c.build = null;
          }
        } else if (b.kind === 'bld') {
          c.prod -= cost; c.buildings[b.key] = 1;
          if (b.key === 'walls') c.hp += R.wallsHP;
          if (p.human) LR.log(g, c.owner, c.name + ' built a ' + LR.BUILDINGS[b.key].name + '.', 'good', c.tile);
          c.build = null;
        } else {
          c.prod -= cost; g.wonders[b.key] = c.owner; c.buildings[b.key] = 1; c.build = null;
          if (b.key === 'spire') delete g.spire[c.owner];
          LR.log(g, null, p.name + ' completed the ' + LR.WONDERS[b.key].name + ' in ' + c.name + '!', b.key === 'spire' ? 'alert' : 'sys', c.tile);
          if (b.key === 'citadel') LR.unitsOf(g, c.owner).forEach(function (u) { if (LR.isMil(u)) u.vet = true; });
          if (b.key === 'spire') LR.win(g, c.owner, 'beacon');
          // Anyone else building this wonder keeps the industry for their next build.
          g.cities.forEach(function (o) { if (o.build && o.build.kind === 'won' && o.build.key === b.key) { if (g.spire[o.owner] === o.id) delete g.spire[o.owner]; o.build = null; } });
        }
      }
    }
    // A city with nothing to build banks at most what its next likely build would cost.
    if (!c.build) c.prod = Math.min(c.prod, 120);
    if (c.hitTurn == null || c.hitTurn < g.turn - 1) c.hp = Math.min(LR.maxHP(c), c.hp + R.cityHeal);
    c.struck = false;
    return y;
  }

  // ---------- research ----------
  LR.techCost = function (g, pid, key) {
    var n = Math.max(1, LR.citiesOf(g, pid).length);
    return Math.round(LR.TECH_TIER_COST[LR.TECHS[key].tier] * (1 + R.techCityScale * (n - 1)));
  };
  LR.canResearch = function (g, pid, key) {
    var p = g.players[pid], t = LR.TECHS[key];
    if (p.techs[key]) return false;
    return t.req.every(function (r) { return p.techs[r]; });
  };
  LR.availableTechs = function (g, pid) { return LR.TECH_ORDER.filter(function (k) { return LR.canResearch(g, pid, k); }); };
  LR.lorePerTurn = function (g, pid) { return LR.citiesOf(g, pid).reduce(function (s, c) { return s + LR.cityYield(g, c).lore; }, 0); };
  LR.unlocksOf = function (key) {
    var out = [];
    LR.UNIT_ORDER.forEach(function (k) { if (U[k].tech === key) out.push(U[k].name); });
    LR.BUILDING_ORDER.forEach(function (k) { if (LR.BUILDINGS[k].tech === key) out.push(LR.BUILDINGS[k].name); });
    LR.WONDER_ORDER.forEach(function (k) { if (LR.WONDERS[k].tech === key) out.push(LR.WONDERS[k].name + ' (wonder)'); });
    return out;
  };
  function research(g, p, lore) {
    p.lore += lore;
    var guard = 0;
    while (p.research && p.lore >= LR.techCost(g, p.id, p.research) && guard++ < 3) {
      var key = p.research;
      p.lore -= LR.techCost(g, p.id, key);
      p.techs[key] = 1; p.research = null;
      LR.log(g, p.human ? p.id : -2, (p.human ? 'Research complete: ' : p.name + ' learned ') + LR.TECHS[key].name + '.', p.human ? 'good' : 'info');
      if (p.human && key === 'radiance') LR.log(g, p.id, 'You can now build the Lumen Spire. Finishing it wins the game.', 'alert');
    }
  }

  // ---------- visibility ----------
  LR.refreshVis = function (g, pid) {
    var grid = LR.grid(g), N = grid.N, vis = new Uint8Array(N), p = g.players[pid];
    g._vis = g._vis || {};
    g.units.forEach(function (u) {
      if (u.owner !== pid) return;
      var r = 2 + (g.map.t[u.tile] === 'hills' ? 1 : 0);
      grid.within(u.tile, r).forEach(function (j) { vis[j] = 1; });
    });
    g.cities.forEach(function (c) {
      if (c.owner !== pid) return;
      grid.within(c.tile, 3).forEach(function (j) { if (grid.dist(j, c.tile) <= 2 || g.owner[j] === c.id) vis[j] = 1; });
    });
    for (var i = 0; i < N; i++) if (vis[i]) p.explored[i] = 1;
    // remember enemy cities we can see
    p.ai.seenCities = p.ai.seenCities || {};
    g.cities.forEach(function (c) { if (c.owner !== pid && vis[c.tile]) p.ai.seenCities[c.id] = 1; });
    g._vis[pid] = vis;
    return vis;
  };
  LR.vis = function (g, pid) { return (g._vis && g._vis[pid]) || LR.refreshVis(g, pid); };
  LR.revealAll = function (g, pid) { var p = g.players[pid]; for (var i = 0; i < p.explored.length; i++) p.explored[i] = 1; };

  // ---------- movement ----------
  LR.enemyZoc = function (g, pid, i) {
    var nb = LR.grid(g).nb[i];
    for (var k = 0; k < nb.length; k++) {
      var u = LR.unitAt(g, nb[k]); if (u && u.owner !== pid && LR.isMil(u)) return true;
      var c = LR.cityAt(g, nb[k]); if (c && c.owner !== pid) return true;
    }
    return false;
  };
  // Dijkstra over this turn's movement. Returns { tile: {rem, prev, stop} }; stop=false means pass-through only.
  LR.reachable = function (g, u, mvOverride) {
    var grid = LR.grid(g), start = mvOverride != null ? mvOverride : u.mv, out = {};
    out[u.tile] = { rem: start, prev: -1, stop: true };
    if (start <= 0) return out;
    var heap = new LR.Heap(); heap.push({ i: u.tile, f: -start });
    while (heap.size()) {
      var n = heap.pop(), cur = out[n.i];
      if (-n.f !== cur.rem || cur.rem <= 0) continue;
      if (n.i !== u.tile && !cur.stop && cur.rem <= 0) continue;
      var nb = grid.nb[n.i];
      for (var k = 0; k < nb.length; k++) {
        var j = nb[k];
        if (!LR.passable(g, j)) continue;
        var ou = LR.unitAt(g, j), oc = LR.cityAt(g, j);
        if (ou && ou.owner !== u.owner) continue;
        if (oc && oc.owner !== u.owner) continue;
        var rem = Math.max(0, cur.rem - T[g.map.t[j]].mv);
        if (LR.enemyZoc(g, u.owner, j)) rem = 0;
        var stop = !ou;
        if (!out[j] || out[j].rem < rem) {
          out[j] = { rem: rem, prev: n.i, stop: stop };
          if (rem > 0) heap.push({ i: j, f: -rem });
        }
      }
    }
    return out;
  };
  LR.pathFromReach = function (reach, dest) {
    var path = [], i = dest;
    while (i !== -1 && reach[i]) { path.unshift(i); i = reach[i].prev; }
    return path;
  };
  // Long-range A* path (ignores own units and ZOC, avoids known enemy cities and units). Returns tile list including start.
  LR.findPath = function (g, u, dest, opts) {
    opts = opts || {};
    var grid = LR.grid(g), start = u.tile;
    if (!LR.passable(g, dest)) return null;
    var gScore = {}, prev = {}, heap = new LR.Heap();
    gScore[start] = 0; heap.push({ i: start, f: grid.dist(start, dest) });
    var limit = opts.limit || 4000, steps = 0;
    while (heap.size() && steps++ < limit) {
      var n = heap.pop();
      if (n.i === dest) break;
      var gs = gScore[n.i];
      if (n.f - grid.dist(n.i, dest) > gs + 1e-6) continue;
      var nb = grid.nb[n.i];
      for (var k = 0; k < nb.length; k++) {
        var j = nb[k];
        if (!LR.passable(g, j)) continue;
        var ou = LR.unitAt(g, j), oc = LR.cityAt(g, j);
        if (j !== dest) {
          if (oc && oc.owner !== u.owner) continue;
          if (ou && ou.owner !== u.owner && (!opts.vis || opts.vis[j])) continue;
        }
        var cost = T[g.map.t[j]].mv + (opts.avoid && opts.avoid[j] ? opts.avoid[j] : 0);
        var ng = gs + cost;
        if (gScore[j] == null || ng < gScore[j]) { gScore[j] = ng; prev[j] = n.i; heap.push({ i: j, f: ng + grid.dist(j, dest) }); }
      }
    }
    if (gScore[dest] == null) return null;
    var path = [], i = dest;
    while (i !== start) { path.unshift(i); i = prev[i]; if (i == null) return null; }
    path.unshift(start);
    return path;
  };

  // Move along a path that reachable() validated. Picks up ruins, updates vision.
  LR.moveUnit = function (g, u, dest, reach) {
    reach = reach || LR.reachable(g, u);
    if (!reach[dest] || !reach[dest].stop || dest === u.tile) return false;
    var path = LR.pathFromReach(reach, dest);
    g._ua[u.tile] = null;
    for (var k = 1; k < path.length; k++) {
      u.tile = path[k];
      if (g.map.ruin[u.tile]) LR.ruin(g, u);
    }
    g._ua[u.tile] = u;
    u.mv = reach[dest].rem; u.moved = true; u.fort = false; u.sleep = false;
    LR.refreshVis(g, u.owner);
    return true;
  };
  // Follow a stored multi-turn path as far as possible this turn.
  LR.followPath = function (g, u) {
    if (!u.path || !u.path.length) return false;
    var reach = LR.reachable(g, u), best = -1, bestK = -1;
    for (var k = 0; k < u.path.length; k++) { var j = u.path[k]; if (reach[j] && reach[j].stop && j !== u.tile) { best = j; bestK = k; } else if (!reach[j]) break; }
    if (best < 0) { u.path = null; return false; }
    LR.moveUnit(g, u, best, reach);
    u.path = u.path.slice(bestK + 1);
    if (!u.path.length) u.path = null;
    return true;
  };
  LR.setGoto = function (g, u, dest) {
    var path = LR.findPath(g, u, dest, { vis: LR.vis(g, u.owner) });
    if (!path) return false;
    u.path = path.slice(1); u.sleep = false;
    LR.followPath(g, u);
    return true;
  };

  LR.ruin = function (g, u) {
    var p = g.players[u.owner], i = u.tile; g.map.ruin[i] = 0;
    var roll = LR.randInt(g, 4), msg;
    if (roll === 0) { var amt = 15 + g.turn * 2; p.lore += amt; msg = 'found old star charts: +' + amt + ' lore'; }
    else if (roll === 1 && LR.milCount(g, u.owner) < LR.unitCap(g, u.owner)) {
      var spot = LR.grid(g).nb[i].filter(function (j) { return LR.passable(g, j) && !LR.unitAt(g, j) && !LR.cityAt(g, j); })[0];
      if (spot != null) { LR.makeUnit(g, u.owner, 'warrior', spot); msg = 'freed a band of survivors: a Warrior joins you'; }
      else { p.lore += 20; msg = 'found old tablets: +20 lore'; }
    } else if (roll === 2) {
      var cs = LR.citiesOf(g, u.owner), grid = LR.grid(g);
      cs.sort(function (a, b) { return grid.dist(a.tile, i) - grid.dist(b.tile, i); });
      if (cs[0]) { cs[0].prod += 25; msg = 'salvaged tools: +25 industry in ' + cs[0].name; } else { p.lore += 20; msg = 'found tablets: +20 lore'; }
    } else {
      for (var k = 0; k < g.map.W * g.map.H; k++) if (LR.grid(g).dist(k, i) <= 6) p.explored[k] = 1;
      p.lore += 10; msg = 'found a lantern-map: the land around is revealed (+10 lore)';
    }
    LR.log(g, p.human ? u.owner : -2, (p.human ? 'Ruins: your ' + U[u.type].name + ' ' : p.name + ' explored ruins and ') + msg + '.', p.human ? 'good' : 'info', i);
  };

  // ---------- combat ----------
  LR.hpf = function (hp, max) { return 0.5 + 0.5 * hp / (max || 100); };
  LR.cityStrength = function (g, c) {
    var gar = LR.unitAt(g, c.tile), techs = Object.keys(g.players[c.owner].techs).length;
    var s = 3 + c.pop * 0.8 + (c.buildings.walls ? 5 : 0) + techs * 0.35;
    if (gar && gar.owner === c.owner && LR.isMil(gar)) s += 0.35 * U[gar.type].str * (gar.vet ? 1.25 : 1) * LR.hpf(gar.hp);
    if (c.capital) s += 2;
    return s * LR.hpf(c.hp, LR.maxHP(c));
  };
  // Returns {A, D, notes[]} for an attacker against a tile.
  LR.combatStrengths = function (g, a, tile) {
    var ad = U[a.type], c = LR.cityAt(g, tile), d = LR.unitAt(g, tile), notes = [];
    var ranged = !!ad.rs, A = (ranged ? ad.rs : ad.str) * LR.hpf(a.hp), D;
    if (a.vet) { A *= 1.25; notes.push('Veteran +25%'); }
    if (c && c.owner !== a.owner) {
      D = LR.cityStrength(g, c);
      if (ad.cls === 'siege') { A *= 2; notes.push('Siege vs city +100%'); }
      if (c.buildings.walls) notes.push('Walls');
      return { A: A, D: D, city: c, notes: notes };
    }
    var dd = U[d.type];
    D = dd.str * LR.hpf(d.hp);
    if (d.vet) D *= 1.25;
    if (ad.cls === 'siege') { A *= 0.5; notes.push('Siege vs units −50%'); }
    if (ad.cls === 'mounted' && (dd.cls === 'ranged' || dd.cls === 'siege')) { A *= 1.5; notes.push('Mounted vs ' + dd.cls + ' +50%'); }
    if (dd.antiMounted && ad.cls === 'mounted') { D *= 2; notes.push(dd.name + ' vs mounted +100%'); }
    if (ad.antiMounted && dd.cls === 'mounted') { A *= 2; notes.push(ad.name + ' vs mounted +100%'); }
    if (dd.cls !== 'mounted') {
      var tdef = T[g.map.t[tile]].def;
      if (tdef) { D *= 1 + tdef; notes.push(T[g.map.t[tile]].name + ' +' + Math.round(tdef * 100) + '%'); }
    }
    if (d.fort && dd.cls !== 'mounted') { D *= 1.25; notes.push('Fortified +25%'); }
    return { A: A, D: D, unit: d, notes: notes };
  };
  function chanceAtLeast(base, hp) { // P(base * U(0.85,1.15) >= hp)
    if (base <= 0) return 0;
    return LR.clamp((1.15 - hp / base) / 0.3, 0, 1);
  }
  LR.preview = function (g, a, tile) {
    var s = LR.combatStrengths(g, a, tile), ad = U[a.type], ranged = !!ad.rs;
    var d = s.unit;
    if (d && U[d.type].cls === 'civil') return { civil: true, kill: 1, die: 0, dealMin: 100, dealMax: 100, takeMin: 0, takeMax: 0, notes: ['Defenceless: captured'], A: s.A, D: 0 };
    var r = s.A / Math.max(0.1, s.D), deal = 30 * Math.pow(r, 1.25), take = ranged ? 0 : 30 * Math.pow(r, -1.25);
    var targetHP = s.city ? s.city.hp : d.hp;
    var res = { A: s.A, D: s.D, notes: s.notes, city: s.city, ranged: ranged,
      dealMin: Math.min(targetHP, Math.round(deal * 0.85)), dealMax: Math.min(targetHP, Math.round(deal * 1.15)),
      takeMin: Math.min(a.hp, Math.round(take * 0.85)), takeMax: Math.min(a.hp, Math.round(take * 1.15)),
      kill: chanceAtLeast(deal, targetHP), die: ranged ? 0 : chanceAtLeast(take, a.hp), deal: deal, take: take };
    if (s.city && ranged) { res.kill = 0; res.dealMax = Math.min(res.dealMax, s.city.hp - 1); res.dealMin = Math.min(res.dealMin, s.city.hp - 1); }
    if (s.city && !ranged) res.capture = res.kill;
    return res;
  };
  LR.targets = function (g, u) {
    var ad = U[u.type], out = [];
    if (ad.cls === 'civil' || u.acted || u.mv <= 0) return out;
    var grid = LR.grid(g), vis = LR.vis(g, u.owner), range = ad.range || 1;
    grid.within(u.tile, range).forEach(function (j) {
      if (j === u.tile || !vis[j]) return;
      var c = LR.cityAt(g, j), d = LR.unitAt(g, j);
      if ((c && c.owner !== u.owner) || (d && d.owner !== u.owner)) {
        if (!ad.rs && !LR.passable(g, j)) return;
        out.push(j);
      }
    });
    return out;
  };

  LR.attack = function (g, a, tile) {
    var pv = LR.preview(g, a, tile), ad = U[a.type], c = LR.cityAt(g, tile), d = LR.unitAt(g, tile);
    var ap = g.players[a.owner], res = { tile: tile, from: a.tile };
    var victimPid = c ? c.owner : d.owner, vp = g.players[victimPid];
    vp.ai.hostile = vp.ai.hostile || {}; vp.ai.hostile[a.owner] = g.turn;
    a.acted = true; a.fort = false; a.sleep = false; a.moved = true;
    a.mv = ad.cls === 'mounted' ? Math.max(0, a.mv - 1) : 0;
    if (pv.civil && !c) {
      var victim = d, vo = g.players[victim.owner];
      LR.removeUnit(g, victim);
      LR.log(g, victim.owner, (vo.human ? 'Your ' : vo.name + "'s ") + 'Pioneer was destroyed by ' + ap.name + '.', vo.human ? 'bad' : 'info', tile);
      if (!ad.rs) stepInto(g, a, tile);
      res.killed = true; g.recent.push({ tile: tile, kind: 'kill', turn: g.turn });
      LR.refreshVis(g, a.owner);
      return res;
    }
    var dealt = Math.round(pv.deal * (0.85 + 0.3 * LR.rand(g)));
    var taken = pv.ranged ? 0 : Math.round(pv.take * (0.85 + 0.3 * LR.rand(g)));
    res.dealt = dealt; res.taken = taken;
    g.recent.push({ tile: tile, kind: 'hit', turn: g.turn, from: a.tile });
    if (c && c.owner !== a.owner) {
      var oldOwner = c.owner;
      c.hitTurn = g.turn;
      a.hp -= taken;
      if (pv.ranged) c.hp = Math.max(1, c.hp - dealt); else c.hp -= dealt;
      if (a.hp <= 0) { killUnit(g, a, oldOwner); res.died = true; return res; }
      if (c.hp <= 0 && !pv.ranged) { LR.capture(g, c, a); res.captured = true; LR.creditKill(g, a); }
      else LR.log(g, oldOwner, ap.name + ' attacked ' + c.name + ' (−' + dealt + ' HP, ' + c.hp + '/' + LR.maxHP(c) + ' left).', g.players[oldOwner].human ? 'bad' : 'info', tile);
      return res;
    }
    var dOwner = d.owner;
    d.hp -= dealt; a.hp -= taken;
    if (d.hp <= 0) {
      killUnit(g, d, a.owner); res.killed = true;
      // a garrison that wins holds its city instead of following through
      var home = LR.cityAt(g, a.tile);
      if (!pv.ranged && a.hp > 0 && !LR.cityAt(g, tile) && !(home && home.owner === a.owner)) stepInto(g, a, tile);
    }
    if (a.hp <= 0) { killUnit(g, a, dOwner); res.died = true; }
    else if (!res.killed && g.players[dOwner].human) LR.log(g, dOwner, 'Your ' + U[d.type].name + ' was attacked by ' + ap.name + ' (−' + dealt + ' HP).', 'bad', tile);
    LR.refreshVis(g, a.owner);
    if (res.killed && !res.died) LR.creditKill(g, a);
    return res;
  };
  function stepInto(g, a, tile) {
    g._ua[a.tile] = null; a.tile = tile; g._ua[tile] = a;
    if (g.map.ruin[tile]) LR.ruin(g, a);
  }
  function killUnit(g, u, killerPid) {
    var owner = g.players[u.owner], killer = killerPid != null ? g.players[killerPid] : null;
    LR.removeUnit(g, u);
    owner.lost++;
    if (killer) {
      killer.kills++;
      // credit the nearest attacker for veterancy: the one that hit last is still adjacent or in range
    }
    var msg = owner.human ? 'Your ' + U[u.type].name + ' was destroyed' + (killer ? ' by ' + killer.name : '') + '.' :
      (killer && killer.human ? 'You destroyed a ' + owner.name + ' ' + U[u.type].name + '.' : owner.name + ' lost a ' + U[u.type].name + '.');
    LR.log(g, owner.human ? u.owner : (killer ? killerPid : -2), msg, owner.human ? 'bad' : (killer && killer.human ? 'good' : 'info'), u.tile);
    g.recent.push({ tile: u.tile, kind: 'kill', turn: g.turn });
  }
  // Called after attack() for the attacker that scored a kill.
  LR.creditKill = function (g, a) { if (!a || a.hp <= 0) return; a.kills++; if (a.kills >= 2 && !a.vet) { a.vet = true; if (g.players[a.owner].human) LR.log(g, a.owner, 'Your ' + U[a.type].name + ' is now a veteran (+25%).', 'good', a.tile); } };

  LR.capture = function (g, c, a) {
    var old = g.players[c.owner], np = g.players[a.owner];
    var gar = LR.unitAt(g, c.tile);
    if (gar && gar.owner !== a.owner) killUnit(g, gar, a.owner);
    var oldOwner = c.owner;
    c.owner = a.owner; c.pop = Math.max(1, c.pop - 1); c.build = null; c.prod = 0; c.food = 0;
    c.hp = Math.round(LR.maxHP(c) * 0.3); c.focus = 'balanced';
    if (g.spire[oldOwner] === c.id) delete g.spire[oldOwner];
    stepInto(g, a, c.tile);
    // enemy units on the captured city's land are not moved; territory now belongs to the new owner
    LR.log(g, null, np.name + ' captured ' + c.name + ' from ' + old.name + '!', np.human ? 'good' : (old.human ? 'bad' : 'alert'), c.tile);
    g.recent.push({ tile: c.tile, kind: 'capture', turn: g.turn });
    if (c.capital) {
      c.capital = false;
      var rest = LR.citiesOf(g, oldOwner).sort(function (x, y) { return y.pop - x.pop; });
      if (rest[0]) rest[0].capital = true;
    }
    if (!LR.citiesOf(g, oldOwner).length) LR.eliminate(g, oldOwner, a.owner);
    LR.refreshVis(g, a.owner);
    LR.checkConquest(g);
  };
  LR.eliminate = function (g, pid, by) {
    var p = g.players[pid]; p.alive = false;
    g.units.filter(function (u) { return u.owner === pid; }).forEach(function (u) { LR.removeUnit(g, u); });
    delete g.spire[pid];
    LR.log(g, null, p.name + ' has been extinguished' + (by != null ? ' by ' + g.players[by].name : '') + '.', 'alert');
    if (p.human && !g.over) LR.win(g, by != null ? by : -1, 'conquest');
  };
  LR.checkConquest = function (g) {
    if (g.over) return;
    g.players.forEach(function (p) {
      if (!p.alive || g.over) return;
      var all = g.players.every(function (o) {
        if (o.id === p.id) return true;
        var cap = LR.cityById(g, o.capital);
        return (cap && cap.owner === p.id) || !o.alive;
      });
      if (all) LR.win(g, p.id, 'conquest');
    });
  };
  LR.win = function (g, pid, type) {
    if (g.over) return;
    g.over = { winner: pid, type: type, turn: g.turn, scores: g.players.map(function (p) { return LR.score(g, p.id); }) };
    LR.log(g, null, (pid >= 0 ? g.players[pid].name : 'Nobody') + ' wins by ' + type.toUpperCase() + '.', 'alert');
  };

  // ---------- scoring ----------
  LR.score = function (g, pid) {
    var p = g.players[pid], cs = LR.citiesOf(g, pid);
    var pop = cs.reduce(function (s, c) { return s + c.pop; }, 0);
    var terr = 0; for (var i = 0; i < g.owner.length; i++) { if (g.owner[i] >= 0) { var c = LR.cityById(g, g.owner[i]); if (c && c.owner === pid) terr++; } }
    var w = Object.keys(g.wonders).filter(function (k) { return g.wonders[k] === pid; }).length;
    var parts = { pop: pop * 3, cities: cs.length * 6, techs: Object.keys(p.techs).length * 4, wonders: w * 12, land: Math.floor(terr / 3), kills: p.kills * 2 };
    parts.total = parts.pop + parts.cities + parts.techs + parts.wonders + parts.land + parts.kills;
    return parts;
  };
  LR.power = function (g, pid) {
    return g.units.reduce(function (s, u) {
      if (u.owner !== pid || !LR.isMil(u)) return s;
      var d = U[u.type]; return s + Math.max(d.str, d.rs || 0) * LR.hpf(u.hp) * (u.vet ? 1.25 : 1);
    }, 0);
  };

  // ---------- turn flow ----------
  LR.beginTurn = function (g) {
    var p = g.players[g.cur];
    // heal and refresh units
    g.units.forEach(function (u) {
      if (u.owner !== p.id) return;
      if (!u.moved && !u.acted && u.hp < 100) {
        var own = g.owner[u.tile] >= 0 && (LR.cityById(g, g.owner[u.tile]) || {}).owner === p.id;
        var inCity = LR.cityAt(g, u.tile) && LR.cityAt(g, u.tile).owner === p.id;
        u.hp = Math.min(100, u.hp + (inCity ? 25 : own ? 15 : 10));
      }
      if (!u.moved && !u.acted && LR.isMil(u)) u.fort = true;
      u.mv = U[u.type].mv; u.acted = false; u.moved = false;
    });
    var lore = 0;
    LR.citiesOf(g, p.id).forEach(function (c) { lore += cityTurn(g, c).lore; });
    research(g, p, lore);
    LR.index(g);
    LR.refreshVis(g, p.id);
    // wake sleepers that can see an enemy close by
    var vis = LR.vis(g, p.id), grid = LR.grid(g);
    g.units.forEach(function (u) {
      if (u.owner !== p.id || !u.sleep) return;
      // garrisons only wake for an adjacent enemy; field units for one within 2
      var hc = LR.cityAt(g, u.tile), rad = hc && hc.owner === p.id ? 1 : 2;
      var near = grid.within(u.tile, rad).some(function (j) { var e = LR.unitAt(g, j); return e && e.owner !== p.id && vis[j] && LR.isMil(e); });
      if (near) u.sleep = false;
    });
    // continue multi-turn moves
    g.units.forEach(function (u) { if (u.owner === p.id && u.path) LR.followPath(g, u); });
    p.turnsPlayed = (p.turnsPlayed || 0) + 1;
  };

  function cityStrikes(g, pid) {
    var grid = LR.grid(g), vis = LR.vis(g, pid);
    LR.citiesOf(g, pid).forEach(function (c) {
      if (c.struck) return;
      var best = null, bestV = -1;
      grid.within(c.tile, 2).forEach(function (j) {
        var e = LR.unitAt(g, j);
        if (!e || e.owner === pid || !vis[j]) return;
        var D = U[e.type].str * LR.hpf(e.hp) * (e.vet ? 1.25 : 1) * (U[e.type].cls === 'mounted' ? 1 : 1 + T[g.map.t[j]].def);
        if (U[e.type].cls === 'civil') D = 1;
        var dmg = 30 * Math.pow(LR.cityStrength(g, c) * 0.6 / Math.max(1, D), 1.25);
        var v = Math.min(dmg, e.hp) + (dmg >= e.hp ? 40 : 0);
        if (v > bestV) { bestV = v; best = { e: e, dmg: dmg }; }
      });
      if (!best) return;
      c.struck = true;
      var e = best.e, dealt = Math.round(best.dmg * (0.85 + 0.3 * LR.rand(g)));
      e.hp -= dealt;
      g.recent.push({ tile: e.tile, kind: 'hit', turn: g.turn, from: c.tile });
      if (e.hp <= 0) killUnit(g, e, pid);
      else if (g.players[e.owner].human) LR.log(g, e.owner, c.name + ' fired on your ' + U[e.type].name + ' (−' + dealt + ' HP).', 'bad', e.tile);
    });
  }

  LR.endTurn = function (g) {
    if (g.over) return;
    var pid = g.cur;
    cityStrikes(g, pid);
    // advance to next living player
    var n = g.players.length, next = pid;
    for (var k = 0; k < n; k++) {
      next = (next + 1) % n;
      if (next === 0) {
        g.turn++;
        g.recent = g.recent.filter(function (r) { return r.turn >= g.turn - 1; });
        if (g.turn > g.turnLimit) { scoreVictory(g); return; }
      }
      if (g.players[next].alive) break;
    }
    g.cur = next;
    LR.beginTurn(g);
  };
  function scoreVictory(g) {
    g.turn = g.turnLimit;
    var best = -1, bestS = -1;
    g.players.forEach(function (p) { if (!p.alive) return; var s = LR.score(g, p.id).total; if (s > bestS) { bestS = s; best = p.id; } });
    LR.win(g, best, 'score');
  }

  // ---------- save/load ----------
  LR.serialize = function (g) {
    return JSON.stringify(g, function (k, v) { return k.charAt(0) === '_' ? undefined : v; });
  };
  LR.deserialize = function (s) {
    var g = JSON.parse(s);
    LR.index(g);
    g.players.forEach(function (p) { if (p.alive) LR.refreshVis(g, p.id); });
    return g;
  };
})();

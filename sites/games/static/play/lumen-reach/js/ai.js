/* Lumen Reach — AI rival. Plays by the same rules and fog as the player (it knows each rival's total
   military strength, which the player also sees in the Rivals panel). See DESIGN.md "AI rival". */
(function () {
  var U = LR.UNITS, T = LR.TERRAIN;
  var AI = LR.AI = {};

  function unitValue(u) { return U[u.type].cost * (u.vet ? 1.25 : 1); }
  function uPower(u) { var d = U[u.type]; return Math.max(d.str, d.rs || 0) * LR.hpf(u.hp) * (u.vet ? 1.25 : 1); }

  AI.play = function (g, pid) {
    if (g.over) return;
    var ctx = analyze(g, pid);
    chooseWar(g, ctx);
    chooseResearch(g, ctx);
    ctx.cities.forEach(function (c) { chooseBuild(g, ctx, c); });
    runUnits(g, ctx);
  };

  // ---------------- analysis ----------------
  function analyze(g, pid) {
    var p = g.players[pid], grid = LR.grid(g), vis = LR.refreshVis(g, pid);
    var ctx = { g: g, pid: pid, p: p, grid: grid, vis: vis, P: p.personality, cities: LR.citiesOf(g, pid) };
    ctx.units = LR.unitsOf(g, pid);
    ctx.mil = ctx.units.filter(LR.isMil);
    ctx.enemies = g.units.filter(function (u) { return u.owner !== pid && vis[u.tile]; });
    ctx.enemyMil = ctx.enemies.filter(LR.isMil);
    ctx.knownCities = g.cities.filter(function (c) { return c.owner !== pid && p.ai.seenCities && p.ai.seenCities[c.id]; });
    ctx.myPower = LR.power(g, pid);
    ctx.power = {};
    g.players.forEach(function (o) { if (o.id !== pid && o.alive) ctx.power[o.id] = LR.power(g, o.id) + LR.citiesOf(g, o.id).length * 5; });
    // threat around each city
    ctx.threat = {}; ctx.defense = {};
    ctx.cities.forEach(function (c) {
      var t = 0, d = 0;
      ctx.enemyMil.forEach(function (e) { var dist = grid.dist(e.tile, c.tile); if (dist <= 4) t += uPower(e) * (dist <= 2 ? 1 : 0.6); });
      ctx.mil.forEach(function (u) { if (grid.dist(u.tile, c.tile) <= 2) d += uPower(u); });
      ctx.threat[c.id] = t; ctx.defense[c.id] = d + LR.cityStrength(g, c) * 0.6;
    });
    var mounted = ctx.enemyMil.filter(function (e) { return U[e.type].cls === 'mounted'; }).length;
    ctx.mountedShare = ctx.enemyMil.length ? mounted / ctx.enemyMil.length : 0;
    ctx.diff = LR.DIFFS[g.diff];
    return ctx;
  }

  function chooseWar(g, ctx) {
    var p = ctx.p, ai = p.ai, P = ctx.P, grid = ctx.grid;
    var hostile = ai.hostile || {};
    // Whoever is raising a Lumen Spire must be stopped.
    var spireOwner = null;
    Object.keys(g.spire).forEach(function (o) { o = +o; if (o !== ctx.pid && g.players[o].alive) spireOwner = o; });
    var cands = [];
    g.players.forEach(function (o) {
      if (o.id === ctx.pid || !o.alive) return;
      var cities = ctx.knownCities.filter(function (c) { return c.owner === o.id; });
      if (!cities.length) return;
      var dist = 99;
      cities.forEach(function (c) { ctx.cities.forEach(function (m) { dist = Math.min(dist, grid.dist(c.tile, m.tile)); }); });
      var ratio = ctx.myPower / Math.max(5, ctx.power[o.id]);
      var provoked = hostile[o.id] != null && g.turn - hostile[o.id] < 8;
      var allowed = g.turn >= ctx.diff.warTurn || (provoked && g.diff !== 'novice') || (provoked && g.turn >= 20);
      var need = Math.max(0.95, P.attackRatio - Math.max(0, g.turn - ctx.diff.warTurn) * 0.012 * P.aggression);
      if (o.id === spireOwner) need = 0.6;
      else if (g.turn > g.turnLimit - 12) need *= 0.85;
      if (provoked) need *= 0.85;
      var score = ratio - dist * 0.04 + (o.id === spireOwner ? 3 : 0) + (provoked ? 0.3 : 0) + (o.human ? 0.1 : 0);
      cands.push({ pid: o.id, ratio: ratio, need: need, allowed: allowed || o.id === spireOwner, score: score });
    });
    cands.sort(function (a, b) { return b.score - a.score; });
    var cur = ai.war != null ? cands.filter(function (c) { return c.pid === ai.war; })[0] : null;
    if (cur && cur.allowed && cur.ratio >= cur.need * 0.65 && !(spireOwner != null && cur.pid !== spireOwner)) {
      // keep the current war
    } else {
      ai.war = null; ai.target = null; ai.gatherSince = null;
      for (var k = 0; k < cands.length; k++) if (cands[k].allowed && cands[k].ratio >= cands[k].need) { ai.war = cands[k].pid; ai.warSince = g.turn; break; }
    }
    // pick a target city
    if (ai.war != null) {
      var tc = ai.target != null ? LR.cityById(g, ai.target) : null;
      if (!tc || tc.owner !== ai.war) {
        var best = null, bestV = 1e9;
        var from = armyCentre(ctx);
        ctx.knownCities.forEach(function (c) {
          if (c.owner !== ai.war) return;
          var v = grid.dist(from, c.tile) * 2 + LR.cityStrength(g, c) + c.hp / 15 - (c.capital ? 2 : 0) - (g.spire[c.owner] === c.id ? 40 : 0);
          if (v < bestV) { bestV = v; best = c; }
        });
        ai.target = best ? best.id : null; ai.gatherSince = g.turn;
      }
      if (spireOwner === ai.war && g.spire[spireOwner] != null) {
        var sc = LR.cityById(g, g.spire[spireOwner]);
        if (sc && p.ai.seenCities[sc.id]) ai.target = sc.id;
      }
    }
    ctx.war = ai.war; ctx.target = ai.target != null ? LR.cityById(g, ai.target) : null;
    ctx.spireOwner = spireOwner;
  }
  function armyCentre(ctx) {
    var cap = LR.cityById(ctx.g, ctx.p.capital) || ctx.cities[0];
    return cap ? cap.tile : (ctx.units[0] ? ctx.units[0].tile : 0);
  }

  // ---------------- research ----------------
  function techClosure(key, out) { out[key] = 1; LR.TECHS[key].req.forEach(function (r) { techClosure(r, out); }); return out; }
  function chooseResearch(g, ctx) {
    var p = ctx.p; if (p.research) return;
    var avail = LR.availableTechs(g, ctx.pid); if (!avail.length) return;
    var P = ctx.P, threatened = ctx.cities.some(function (c) { return ctx.threat[c.id] > 5; });
    var beacon = P.wonder >= 1.2 || g.turn > g.turnLimit * 0.35;
    var path = beacon ? techClosure('radiance', {}) : {};
    var coastal = ctx.cities.some(function (c) { return LR.coastal(g, c); });
    var w = {
      agriculture: 3, archery: 2.5 + (threatened ? 3 : 0), bronze: 2.8 + ctx.mountedShare * 4,
      riding: 1.6 * P.aggression, sailing: coastal ? 1.8 : 0.4, writing: 3 * P.science, masonry: 2 + (threatened ? 1.5 : 0) + P.wonder * 0.5,
      iron: 2.4 * P.aggression, chivalry: 2 * P.aggression, philosophy: 2.6 * P.science, mathematics: 1.8 + (ctx.war != null ? 2.5 : 0),
      engineering: 2.4, astronomy: 2 * P.science, machinery: 1.6 * P.aggression, radiance: 6
    };
    var best = null, bestV = -1;
    avail.forEach(function (k) {
      var v = (w[k] || 1) * (path[k] ? 1 + 1.2 * P.wonder : 1) / Math.sqrt(LR.techCost(g, ctx.pid, k)) * (0.85 + 0.3 * LR.rand(g));
      if (v > bestV) { bestV = v; best = k; }
    });
    p.research = best;
  }

  // ---------------- production ----------------
  function bestUnit(opts, pred, key) {
    var best = null;
    opts.forEach(function (o) {
      if (o.kind !== 'unit' || o.blocked || !pred(U[o.key], o.key)) return;
      if (!best || U[o.key][key || 'str'] > U[best.key][key || 'str']) best = o;
    });
    return best;
  }
  function chooseBuild(g, ctx, c) {
    c.focus = (c.build && c.build.key === 'spire') ? 'industry' : (c.pop < 3 ? 'growth' : (c.pop >= 6 && ctx.P.science > 1.1 ? 'lore' : 'balanced'));
    var opts = LR.buildOptions(g, c), P = ctx.P, grid = ctx.grid;
    var threat = ctx.threat[c.id], defense = ctx.defense[c.id];
    var garrison = LR.unitAt(g, c.tile); if (garrison && (garrison.owner !== ctx.pid || !LR.isMil(garrison))) garrison = null;
    var danger = threat > defense * 0.7 && threat > 4;
    // Don't abandon a nearly finished build unless in danger.
    if (c.build) {
      var cost = LR.buildCost(g, c, c.build);
      if (!danger || c.prod > cost * 0.6 || c.build.kind !== 'unit' && c.build.key === 'spire') return;
      if (c.build.kind === 'unit' && U[c.build.key].cls !== 'civil') return;
    }
    var cand = [];
    var add = function (o, s) { if (o && !o.blocked) cand.push({ o: o, s: s }); };
    var melee = bestUnit(opts, function (d) { return d.cls === 'melee' && !d.antiMounted; });
    var anti = bestUnit(opts, function (d) { return d.antiMounted; });
    var ranged = bestUnit(opts, function (d) { return d.cls === 'ranged'; }, 'rs');
    var mounted = bestUnit(opts, function (d) { return d.cls === 'mounted'; });
    var siege = bestUnit(opts, function (d) { return d.cls === 'siege'; }, 'rs');
    var bestMelee = [melee, anti].filter(Boolean).sort(function (a, b) { return U[b.key].str - U[a.key].str; })[0];
    var nCities = ctx.cities.length, milN = ctx.mil.length;
    var nearby = ctx.mil.filter(function (u) { return grid.dist(u.tile, c.tile) <= 1; }).length;

    if (!garrison && nearby === 0) add(ranged || bestMelee, 100);
    if (danger) {
      if (ctx.mountedShare > 0.35 && anti) add(anti, 92);
      add(ranged, 88); add(bestMelee, 85);
    }
    // expansion
    var pioneers = ctx.units.filter(function (u) { return u.type === 'pioneer'; }).length +
      ctx.cities.filter(function (o) { return o.build && o.build.key === 'pioneer'; }).length;
    var area = g.map.W * g.map.H;
    var targetCities = Math.round((2.5 + area / 110) * P.expand);
    if (nCities < targetCities && pioneers < 1 + Math.floor(nCities / 3) && !danger && c.pop >= 2 && hasSite(g, ctx)) {
      var early = g.turn < g.turnLimit * 0.5 ? 1 : 0.5;
      add(opts.filter(function (o) { return o.key === 'pioneer'; })[0], (milN >= nCities ? 72 : 50) * P.expand * early);
    }
    // army size
    var desired = nCities * 1.3 + (g.turn / 9) * P.aggression + (ctx.war != null ? 4 : 0) + (ctx.spireOwner != null ? 6 : 0);
    if (ctx.war != null && ctx.target && ctx.target.buildings.walls) desired += 1;
    if (milN < desired) {
      var base = 50 + (ctx.war != null ? 18 : 0) + (milN < nCities ? 15 : 0) + (ctx.spireOwner != null && ctx.war === ctx.spireOwner ? 25 : 0);
      var comp = { siege: 0, ranged: 0, melee: 0, mounted: 0 };
      ctx.mil.forEach(function (u) { var cl = U[u.type].cls; comp[cl] = (comp[cl] || 0) + 1; });
      var tot = Math.max(1, milN);
      if (ctx.war != null && siege && comp.siege / tot < 0.22) add(siege, base + 6);
      if (ranged && comp.ranged / tot < 0.3) add(ranged, base + 3);
      if (ctx.mountedShare > 0.3 && anti) add(anti, base + 4);
      if (mounted && comp.mounted / tot < 0.3 * P.aggression) add(mounted, base + 2);
      add(bestMelee, base);
    }
    // buildings
    var y = LR.cityYield(g, c);
    opts.forEach(function (o) {
      if (o.blocked || o.kind === 'unit') return;
      var s = 0;
      if (o.kind === 'bld') {
        if (o.key === 'granary') s = 28 + (y.net <= 1 ? 12 : 0);
        if (o.key === 'forge') s = 30 + (y.ind < 6 ? 8 : 0);
        if (o.key === 'library') s = 26 * P.science + c.pop * 2;
        if (o.key === 'walls') s = 12 + (danger ? 45 : 0) + (borderCity(g, ctx, c) ? 16 : 0) + (c.capital ? 8 : 0);
        if (o.key === 'harbor') s = 10 + grid.within(c.tile, 2).filter(function (j) { return g.map.t[j] === 'water' && g.owner[j] === c.id; }).length * 4;
        if (o.key === 'academy') s = 30 * P.science + c.pop * 2;
        if (o.key === 'foundry') s = 34 + c.pop;
        s -= o.turns * 0.8;
      } else {
        var topCity = ctx.cities.slice().sort(function (a, b) { return LR.cityYield(g, b).ind - LR.cityYield(g, a).ind; })[0];
        var isTop = topCity === c;
        if (o.key === 'spire') s = isTop ? 130 : 0;
        else s = (isTop || c.capital ? 30 : 12) * P.wonder - o.turns * 0.6;
        if (danger) s *= 0.3;
        // someone else is about to beat us? don't bother
        if (o.key !== 'spire' && o.turns > 14) s *= 0.4;
      }
      add(o, s);
    });
    // At the unit cap with better units available: retire the weakest obsolete unit to make room.
    if (LR.milCount(g, ctx.pid) >= LR.unitCap(g, ctx.pid) && !danger && bestMelee == null) {
      var anyBest = bestUnit(LR.buildOptions(g, c).map(function (o) { var q = {}; for (var k2 in o) q[k2] = o[k2]; q.blocked = null; return q; }), function (d) { return d.cls === 'melee'; });
      if (anyBest) {
        var weakest = ctx.mil.filter(function (u) { return g.units.indexOf(u) >= 0 && !LR.cityAt(g, u.tile); }).sort(function (a, b) { return uPower(a) - uPower(b); })[0];
        if (weakest && U[weakest.type].str * 1.8 <= U[anyBest.key].str) {
          LR.removeUnit(g, weakest); ctx.mil = ctx.mil.filter(function (u) { return u !== weakest; }); ctx.units = LR.unitsOf(g, ctx.pid);
          LR.setBuild(g, c, 'unit', anyBest.key); return;
        }
      }
    }
    if (!cand.length) { add(bestMelee || ranged, 10); }
    if (!cand.length) return;
    cand.sort(function (a, b) { return b.s - a.s; });
    var pick = cand[0].o;
    if (c.build && c.build.kind === pick.kind && c.build.key === pick.key) return;
    LR.setBuild(g, c, pick.kind, pick.key);
  }
  function borderCity(g, ctx, c) {
    return ctx.knownCities.some(function (e) { return ctx.grid.dist(e.tile, c.tile) <= 7; });
  }

  // ---------------- city sites ----------------
  function siteScore(g, ctx, i, from) {
    var p = ctx.p, grid = ctx.grid;
    if (!p.explored[i] || LR.canFound(g, ctx.pid, i)) return -1;
    if (LR.unitAt(g, i) && LR.unitAt(g, i).owner !== ctx.pid) return -1;
    var s = 0, fresh = 0;
    grid.within(i, 2).forEach(function (j) {
      if (!p.explored[j]) { s += 2; fresh++; return; }
      var own = g.owner[j];
      if (own >= 0) return;
      var y = LR.tileYield(g, j), v = y.f * 1.3 + y.i + y.l * 0.9;
      if (g.map.t[j] === 'water') v *= 0.55;
      s += grid.dist(i, j) === 1 ? v * 1.2 : v; fresh++;
    });
    if (fresh < 7) return -1;
    var nearOwn = 99, nearEnemy = 99;
    ctx.cities.concat(ctx.knownCities).forEach(function (c) {
      var d = grid.dist(c.tile, i);
      if (c.owner === ctx.pid) nearOwn = Math.min(nearOwn, d); else nearEnemy = Math.min(nearEnemy, d);
    });
    if (nearOwn > 6) s -= (nearOwn - 6) * 4;
    if (nearEnemy < 5) s -= (5 - nearEnemy) * 5;
    if (ctx.enemyMil.some(function (e) { return grid.dist(e.tile, i) <= 2; })) s -= 15;
    if (from != null) s -= grid.dist(from, i) * 1.4;
    if (g.map.t[i] === 'hills') s += 3;
    if (grid.nb[i].some(function (j) { return g.map.t[j] === 'water'; })) s += 2;
    return s;
  }
  function hasSite(g, ctx) {
    if (ctx._hasSite != null) return ctx._hasSite;
    var cap = LR.cityById(g, ctx.p.capital) || ctx.cities[0];
    for (var i = 0; i < ctx.grid.N; i++) if (siteScore(g, ctx, i, cap ? cap.tile : null) > 8) return (ctx._hasSite = true);
    return (ctx._hasSite = false);
  }
  function pickSite(g, ctx, u, taken) {
    var best = -1, bestV = 0;
    for (var i = 0; i < ctx.grid.N; i++) {
      if (taken.some(function (t) { return ctx.grid.dist(t, i) < 3; })) continue;
      var v = siteScore(g, ctx, i, u.tile);
      if (v > bestV) { bestV = v; best = i; }
    }
    return best;
  }

  // ---------------- movement helpers ----------------
  function moveToward(g, ctx, u, dest, opts) {
    opts = opts || {};
    if (u.mv <= 0 || u.tile === dest) return false;
    var path = LR.findPath(g, u, dest, { vis: ctx.vis, avoid: opts.avoid });
    if (!path) return false;
    var reach = LR.reachable(g, u), best = -1;
    for (var k = 1; k < path.length; k++) {
      var r = reach[path[k]];
      if (!r) break;
      if (r.stop && (!opts.safe || opts.safe(path[k]))) best = path[k];
      if (opts.stopAt != null && ctx.grid.dist(path[k], dest) <= opts.stopAt && r.stop) { best = path[k]; break; }
    }
    if (best < 0) return false;
    return LR.moveUnit(g, u, best, reach);
  }
  function enemyAdj(g, ctx, i) {
    return ctx.grid.nb[i].reduce(function (n, j) { var e = LR.unitAt(g, j); return n + (e && e.owner !== ctx.pid && LR.isMil(e) ? 1 : 0); }, 0);
  }
  function inEnemyCityRange(g, ctx, i) {
    return ctx.knownCities.some(function (c) { return c.owner !== ctx.pid && ctx.grid.dist(c.tile, i) <= 2; });
  }
  function nearestCity(ctx, tile, pred) {
    var best = null, bd = 1e9;
    ctx.cities.forEach(function (c) { if (pred && !pred(c)) return; var d = ctx.grid.dist(c.tile, tile); if (d < bd) { bd = d; best = c; } });
    return best;
  }

  // ---------------- tactics ----------------
  function attackEV(g, ctx, u, tile, role) {
    var pv = LR.preview(g, u, tile), c = LR.cityAt(g, tile), d = LR.unitAt(g, tile);
    var tv = c ? 60 + c.pop * 12 + (c.capital ? 40 : 0) + (g.spire[c.owner] === c.id ? 200 : 0) : (d ? unitValue(d) : 0);
    var mv = unitValue(u);
    var deal = (pv.dealMin + pv.dealMax) / 2, take = (pv.takeMin + pv.takeMax) / 2;
    var ev = deal / 100 * tv + pv.kill * tv * 0.7 - take / 100 * mv - pv.die * mv * 1.2;
    if (c && !pv.ranged) {
      ev += (pv.capture || 0) * 400;
      if (!pv.capture) ev -= take / 100 * mv * 0.8; // grinding walls with infantry is costly
    }
    if (pv.civil) ev = 60;
    // Melee that wins steps forward: penalise ending next to lots of enemies.
    if (!pv.ranged && pv.kill > 0.5 && !c) ev -= enemyAdj(g, ctx, tile) * 6 * (1 - u.hp / 120);
    // Before war is allowed, only fight in self-defence.
    var owner = c ? c.owner : d.owner;
    if (!warAllowedOn(g, ctx, owner) && !nearHome(g, ctx, tile)) return -1;
    if (role === 'garrison' && !pv.ranged) { if (pv.kill < 0.75) return -1; ev -= 15; }
    if (ctx.war === owner) ev *= 1.15;
    return ev * ctx.P.aggression;
  }
  function warAllowedOn(g, ctx, owner) {
    if (ctx.war === owner) return true;
    var h = ctx.p.ai.hostile || {};
    if (h[owner] != null && g.turn - h[owner] < 8) return true;
    return g.turn >= ctx.diff.warTurn && g.players[owner] && ctx.power[owner] != null && ctx.myPower > ctx.power[owner] * 0.8;
  }
  function nearHome(g, ctx, tile) {
    var own = g.owner[tile];
    if (own >= 0) { var oc = LR.cityById(g, own); if (oc && oc.owner === ctx.pid) return true; }
    return ctx.cities.some(function (c) { return ctx.grid.dist(c.tile, tile) <= 3; });
  }
  function attackPass(g, ctx, roles) {
    for (var guard = 0; guard < 60 && !g.over; guard++) {
      var best = null;
      ctx.units.forEach(function (u) {
        if (u.hp <= 0 || !LR.isMil(u) || u.acted || u.mv <= 0 || g.units.indexOf(u) < 0) return;
        LR.targets(g, u).forEach(function (t) {
          var ev = attackEV(g, ctx, u, t, roles[u.id]);
          // Ranged first: they take no damage and soften targets for melee.
          if (U[u.type].rs) ev += 4;
          if (ev > 2 && (!best || ev > best.ev)) best = { u: u, t: t, ev: ev };
        });
      });
      if (!best) break;
      LR.attack(g, best.u, best.t);
      ctx.vis = LR.vis(g, ctx.pid);
    }
    ctx.units = LR.unitsOf(g, ctx.pid);
  }

  // ---------------- unit orders ----------------
  function runUnits(g, ctx) {
    var roles = {}, grid = ctx.grid, p = ctx.p;
    // 1. Pioneers
    var taken = [];
    ctx.units.forEach(function (u) { if (u.type === 'pioneer' && u.aiSite != null) taken.push(u.aiSite); });
    ctx.units.filter(function (u) { return u.type === 'pioneer'; }).forEach(function (u) {
      roles[u.id] = 'pioneer';
      if (u.aiSite != null && LR.canFound(g, ctx.pid, u.aiSite)) { taken.splice(taken.indexOf(u.aiSite), 1); u.aiSite = null; }
      if (u.aiSite == null) { u.aiSite = pickSite(g, ctx, u, taken); if (u.aiSite >= 0) taken.push(u.aiSite); else u.aiSite = null; }
      if (u.aiSite == null) {
        // Nowhere left to settle: walk home and join the city (+1 population).
        var hc = nearestCity(ctx, u.tile);
        if (hc && ctx.grid.dist(hc.tile, u.tile) <= 1) { LR.removeUnit(g, u); hc.pop++; LR.claim(g, hc); }
        else if (hc) moveToward(g, ctx, u, hc.tile, { stopAt: 1 });
        return;
      }
      // danger: flee to nearest city if an enemy is next to us
      if (enemyAdj(g, ctx, u.tile) && !LR.cityAt(g, u.tile)) {
        var home = nearestCity(ctx, u.tile);
        if (home) moveToward(g, ctx, u, home.tile, {});
        return;
      }
      if (u.tile !== u.aiSite) moveToward(g, ctx, u, u.aiSite, { safe: function (i) { return enemyAdj(g, ctx, i) === 0; } });
      if (u.tile === u.aiSite && !LR.canFound(g, ctx.pid, u.tile)) {
        LR.removeUnit(g, u);
        var c = LR.foundCityAt(g, ctx.pid, u.tile, false);
        LR.log(g, -2, p.name + ' founded ' + c.name + '.', 'info', c.tile);
        ctx.cities.push(c); LR.refreshVis(g, ctx.pid);
        chooseBuild(g, ctx, c);
      }
    });
    ctx.units = LR.unitsOf(g, ctx.pid);

    // 2. Garrisons: keep one military unit in every city (prefer ranged).
    var assigned = {};
    ctx.cities.forEach(function (c) {
      var u = LR.unitAt(g, c.tile);
      if (u && u.owner === ctx.pid && LR.isMil(u)) { roles[u.id] = 'garrison'; assigned[u.id] = 1; }
    });
    ctx.cities.forEach(function (c) {
      var occ = LR.unitAt(g, c.tile);
      if (occ && occ.owner === ctx.pid && LR.isMil(occ)) return;
      var best = null, bd = 1e9;
      ctx.units.forEach(function (u) {
        if (!LR.isMil(u) || assigned[u.id] || u.mv <= 0) return;
        if (u.aiExplore && ctx.threat[c.id] < 3) return;
        var d = grid.dist(u.tile, c.tile) - (U[u.type].cls === 'ranged' ? 1 : 0);
        if (d < bd && d <= 7) { bd = d; best = u; }
      });
      if (best) { roles[best.id] = 'garrison'; assigned[best.id] = 1; best.aiCity = c.id;
        if (occ && occ.owner === ctx.pid) { var spot = grid.nb[c.tile].filter(function (j) { return LR.passable(g, j) && !LR.unitAt(g, j); })[0]; if (spot != null) { var r0 = LR.reachable(g, occ); if (r0[spot]) LR.moveUnit(g, occ, spot, r0); } }
        moveToward(g, ctx, best, c.tile, {});
      }
    });

    // 3. Opening strikes (ranged first) before anyone moves.
    attackPass(g, ctx, roles);
    if (g.over) return;

    // 4. Wounded retreat.
    ctx.units.forEach(function (u) {
      if (!LR.isMil(u) || roles[u.id] || u.hp >= 45 || u.mv <= 0) return;
      var home = nearestCity(ctx, u.tile);
      roles[u.id] = 'heal';
      if (!home) return;
      if (grid.dist(u.tile, home.tile) <= 1 && enemyAdj(g, ctx, u.tile) === 0) return; // rest here
      moveToward(g, ctx, u, home.tile, { safe: function (i) { return enemyAdj(g, ctx, i) === 0; } });
    });

    // 5. Defend: intercept enemies near our cities.
    var intruders = ctx.enemyMil.filter(function (e) { return g.units.indexOf(e) >= 0 && ctx.cities.some(function (c) { return grid.dist(c.tile, e.tile) <= 3; }); });
    var free = ctx.units.filter(function (u) { return LR.isMil(u) && !roles[u.id] && u.mv > 0 && !u.aiExplore; });
    intruders.forEach(function (e) {
      var need = uPower(e) * 1.3, got = 0;
      free.sort(function (a, b) { return grid.dist(a.tile, e.tile) - grid.dist(b.tile, e.tile); });
      free.slice().forEach(function (u) {
        if (got >= need || roles[u.id] || grid.dist(u.tile, e.tile) > 6) return;
        roles[u.id] = 'defend'; got += uPower(u);
        var stop = U[u.type].rs ? 2 : 1;
        moveToward(g, ctx, u, e.tile, { stopAt: stop, safe: function (i) { return U[u.type].rs ? enemyAdj(g, ctx, i) === 0 : true; } });
      });
    });

    // 6. Explore early with one unit.
    var exploring = ctx.units.filter(function (u) { return u.aiExplore && g.units.indexOf(u) >= 0; });
    var rivalsKnown = {}; ctx.knownCities.forEach(function (c) { rivalsKnown[c.owner] = 1; });
    var rivalsAlive = g.players.filter(function (o) { return o.alive && o.id !== ctx.pid; }).length;
    var unfound = Object.keys(rivalsKnown).length < rivalsAlive;
    var wantScouts = g.turn < 12 ? 1 : unfound ? (g.turn < g.turnLimit * 0.5 ? 2 : 1) : (g.turn < g.turnLimit * 0.4 ? 1 : 0);
    while (exploring.length < wantScouts) {
      var scout = ctx.units.filter(function (u) { return LR.isMil(u) && !roles[u.id] && u.mv > 0 && !u.aiExplore; })
        .sort(function (a, b) { return U[b.type].mv - U[a.type].mv; })[0];
      if (scout && (ctx.mil.length > ctx.cities.length || g.turn < 12)) { scout.aiExplore = true; exploring.push(scout); } else break;
    }
    exploring.forEach(function (u) {
      if (roles[u.id]) return;
      roles[u.id] = 'explore';
      var dest = exploreTarget(g, ctx, u);
      if (dest == null || wantScouts === 0) { u.aiExplore = false; roles[u.id] = null; return; }
      moveToward(g, ctx, u, dest, { safe: function (i) { return (u.hp > 60 || enemyAdj(g, ctx, i) === 0) && !inEnemyCityRange(g, ctx, i); } });
    });

    // 7. Army: gather, then assault the target city.
    var army = ctx.units.filter(function (u) { return LR.isMil(u) && !roles[u.id] && g.units.indexOf(u) >= 0; });
    var tgt = ctx.target;
    if (ctx.war != null && tgt) {
      var tt = tgt.tile;
      var near = army.filter(function (u) { return grid.dist(u.tile, tt) <= 6; });
      var nearPow = near.reduce(function (s, u) { return s + uPower(u) * (U[u.type].cls === 'siege' ? 1.6 : 1); }, 0);
      var defPow = LR.cityStrength(g, tgt) * 1.2 + g.units.filter(function (e) { return e.owner === tgt.owner && LR.isMil(e) && grid.dist(e.tile, tt) <= 3 && ctx.vis[e.tile]; }).reduce(function (s, e) { return s + uPower(e) * 0.8; }, 0);
      var waited = g.turn - (p.ai.gatherSince || g.turn);
      var spire = g.spire[tgt.owner] === tgt.id;
      // Once committed, stay committed while the army still has teeth.
      var need = p.ai.lastGo ? 0.6 : 1.15 / ctx.P.aggression;
      var go = nearPow >= defPow * need || (waited > 5 && nearPow >= defPow * 0.7) || (spire && nearPow >= defPow * 0.5);
      p.ai.lastGo = go;
      army.forEach(function (u) {
        roles[u.id] = 'army';
        var d = grid.dist(u.tile, tt), ranged = !!U[u.type].rs;
        if (!go) {
          if (d > 5) moveToward(g, ctx, u, tt, { stopAt: 5, safe: function (i) { return !inEnemyCityRange(g, ctx, i); } });
          else if (d < 4) moveAway(g, ctx, u, tt, 4);
          return;
        }
        var want = ranged ? 2 : 1;
        if (d > want + 2) { moveToward(g, ctx, u, tt, { stopAt: want }); return; }
        // pick the best assault hex we can reach
        var reach = LR.reachable(g, u), bestT = null, bestV = -1e9;
        Object.keys(reach).forEach(function (k) {
          k = +k; var r = reach[k]; if (!r.stop) return;
          var dd = grid.dist(k, tt); if (dd > want || dd < 1) return;
          var v = (T[g.map.t[k]].def || 0) * 10 - enemyAdj(g, ctx, k) * (ranged ? 12 : 4) + (dd === want ? 5 : 0) + r.rem;
          if (v > bestV) { bestV = v; bestT = k; }
        });
        if (bestT != null && bestT !== u.tile) LR.moveUnit(g, u, bestT, reach);
        else if (bestT == null) moveToward(g, ctx, u, tt, { stopAt: want });
      });
    }
    // 8. Everyone else: hold near the most exposed city.
    ctx.units.forEach(function (u) {
      if (!LR.isMil(u) || roles[u.id] || u.mv <= 0 || g.units.indexOf(u) < 0) return;
      var front = ctx.cities.slice().sort(function (a, b) { return (ctx.threat[b.id] - ctx.threat[a.id]) || (exposure(g, ctx, b) - exposure(g, ctx, a)); })[0];
      if (!front) return;
      if (grid.dist(u.tile, front.tile) > 2) moveToward(g, ctx, u, front.tile, { stopAt: 2 });
      else u.fort = true;
    });

    // 9. Final strikes after moving into position.
    attackPass(g, ctx, roles);
  }
  function exposure(g, ctx, c) {
    var d = 99; ctx.knownCities.forEach(function (e) { d = Math.min(d, ctx.grid.dist(e.tile, c.tile)); });
    return -d;
  }
  function moveAway(g, ctx, u, from, dist) {
    var reach = LR.reachable(g, u), best = null, bv = -1e9;
    Object.keys(reach).forEach(function (k) {
      k = +k; if (!reach[k].stop) return;
      var d = ctx.grid.dist(k, from); if (d < dist) return;
      var v = -Math.abs(d - dist) * 3 + (T[ctx.g.map.t[k]].def || 0) * 6 - enemyAdj(g, ctx, k) * 8;
      if (v > bv) { bv = v; best = k; }
    });
    if (best != null && best !== u.tile) LR.moveUnit(g, u, best, reach);
  }
  function exploreTarget(g, ctx, u) {
    var p = ctx.p, grid = ctx.grid, best = null, bv = -1e9;
    for (var i = 0; i < grid.N; i++) {
      if (!p.explored[i] || !LR.passable(g, i) || LR.unitAt(g, i)) continue;
      var unk = 0; grid.within(i, 2).forEach(function (j) { if (!p.explored[j] && LR.passable(g, j)) unk++; });
      var v = unk * 2 + (g.map.ruin[i] ? 25 : 0) - grid.dist(u.tile, i) * 1.5;
      if (unk === 0 && !g.map.ruin[i]) continue;
      if (inEnemyCityRange(g, ctx, i)) continue;
      if (v > bv) { bv = v; best = i; }
    }
    return best;
  }

  // Best city sites for a player's pioneer (used by the UI to suggest spots).
  AI.suggestSites = function (g, pid, u, n) {
    var ctx = analyze(g, pid), out = [];
    for (var i = 0; i < ctx.grid.N; i++) {
      var v = siteScore(g, ctx, i, u.tile);
      if (v > 0) out.push({ i: i, v: v });
    }
    out.sort(function (a, b) { return b.v - a.v; });
    var pick = [];
    out.forEach(function (o) { if (pick.length < (n || 3) && pick.every(function (q) { return ctx.grid.dist(q, o.i) >= 3; })) pick.push(o.i); });
    return pick;
  };
  AI._dbg = { moveToward: moveToward, exploreTarget: exploreTarget, analyze: analyze };
  // Run a whole AI turn and pass it on (used by UI loop and sim).
  AI.turn = function (g) { var pid = g.cur; AI.play(g, pid); if (!g.over && g.cur === pid) LR.endTurn(g); };
})();

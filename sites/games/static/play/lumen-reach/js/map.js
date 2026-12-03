/* Lumen Reach — procedural continent generation and start placement. */
(function () {
  function valueNoise(rnd, W, H, cell) {
    var gw = Math.ceil(W / cell) + 2, gh = Math.ceil(H / cell) + 2, g = [];
    for (var k = 0; k < gw * gh; k++) g.push(rnd());
    return function (x, y) {
      var fx = x / cell, fy = y / cell, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
      tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      var a = g[y0 * gw + x0], b = g[y0 * gw + x0 + 1], c = g[(y0 + 1) * gw + x0], d = g[(y0 + 1) * gw + x0 + 1];
      return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
    };
  }
  function fbm(rnd, W, H, base) {
    var n1 = valueNoise(rnd, W, H, base), n2 = valueNoise(rnd, W, H, base / 2), n3 = valueNoise(rnd, W, H, base / 4);
    return function (x, y) { return n1(x, y) * 0.6 + n2(x, y) * 0.28 + n3(x, y) * 0.12; };
  }
  function percentile(vals, p) {
    var s = vals.slice().sort(function (a, b) { return a - b; });
    return s[Math.min(s.length - 1, Math.floor(p * s.length))];
  }

  function components(grid, t, passable) {
    var comp = new Int32Array(grid.N).fill(-1), sizes = [], id = 0;
    for (var i = 0; i < grid.N; i++) {
      if (comp[i] >= 0 || !passable(t[i])) continue;
      var stack = [i], n = 0; comp[i] = id;
      while (stack.length) {
        var c = stack.pop(); n++;
        grid.nb[c].forEach(function (j) { if (comp[j] < 0 && passable(t[j])) { comp[j] = id; stack.push(j); } });
      }
      sizes.push(n); id++;
    }
    return { comp: comp, sizes: sizes };
  }

  function tileScore(grid, t, sp, i) {
    var s = 0;
    grid.within(i, 2).forEach(function (j) {
      var T = LR.TERRAIN[t[j]], y = { f: T.f, i: T.i, l: T.l };
      if (sp[j]) { var S = LR.SPECIALS[sp[j]]; y.f += S.f; y.i += S.i; y.l += S.l; }
      var v = y.f * 1.2 + y.i + y.l * 0.8;
      if (t[j] === 'water') v *= 0.6;
      s += grid.dist(i, j) === 1 ? v * 1.3 : v;
    });
    return s;
  }

  // Returns { W, H, t: [terrain], sp: [special|null], ruin: [0/1], starts: [tile] }
  LR.generateMap = function (seed, sizeKey, nPlayers) {
    var S = LR.SIZES[sizeKey], W = S.W, H = S.H;
    for (var attempt = 0; attempt < 30; attempt++) {
      var m = tryGen(seed + attempt * 7919, W, H, nPlayers);
      if (m) return m;
    }
    throw new Error('map generation failed');
  };

  function tryGen(seed, W, H, nPlayers) {
    var rnd = LR.makeRng(seed), grid = new LR.Grid(W, H), N = grid.N;
    var elevN = fbm(rnd, W, H, 6), moistN = fbm(rnd, W, H, 5);
    var elev = [], moist = [];
    for (var i = 0; i < N; i++) {
      var c = grid.col(i) + 0.5 * (grid.row(i) & 1), r = grid.row(i);
      var dx = (c - (W - 1) / 2) / (W / 2), dy = (r - (H - 1) / 2) / (H / 2);
      var d = Math.sqrt(dx * dx * 0.9 + dy * dy * 1.1);
      elev.push(elevN(c, r * 0.866) - Math.pow(d, 2.2) * 0.75);
      moist.push(moistN(c, r * 0.866));
    }
    var seaLvl = percentile(elev, 0.40);
    var land = [], i2;
    for (i2 = 0; i2 < N; i2++) if (elev[i2] > seaLvl) land.push(elev[i2]);
    var peakLvl = percentile(land, 0.94), hillLvl = percentile(land, 0.80);
    var landMoist = []; for (i2 = 0; i2 < N; i2++) if (elev[i2] > seaLvl) landMoist.push(moist[i2]);
    var forestLvl = percentile(landMoist, 0.68), grassLvl = percentile(landMoist, 0.36), duneLvl = percentile(landMoist, 0.10);
    var t = new Array(N);
    for (i2 = 0; i2 < N; i2++) {
      var e = elev[i2], mo = moist[i2], c2 = grid.col(i2), r2 = grid.row(i2);
      if (e <= seaLvl || c2 === 0 || r2 === 0 || c2 === W - 1 || r2 === H - 1) t[i2] = 'water';
      else if (e > peakLvl) t[i2] = 'peak';
      else if (e > hillLvl) t[i2] = mo > forestLvl ? 'forest' : 'hills';
      else if (mo > forestLvl) t[i2] = 'forest';
      else if (mo > grassLvl) t[i2] = 'grass';
      else if (mo > duneLvl) t[i2] = 'plains';
      else t[i2] = 'dunes';
    }
    var passable = function (x) { return LR.TERRAIN[x].mv > 0; };
    // Knock holes in peak ridges that split the land, then drown leftover islets.
    for (var guard = 0; guard < 40; guard++) {
      var cc = components(grid, t, passable);
      var big = cc.sizes.map(function (n, k) { return { n: n, k: k }; }).filter(function (o) { return o.n >= 6; });
      if (big.length <= 1) break;
      var fixed = false;
      for (i2 = 0; i2 < N && !fixed; i2++) {
        if (t[i2] !== 'peak') continue;
        var seen = {};
        grid.nb[i2].forEach(function (j) { if (cc.comp[j] >= 0 && cc.sizes[cc.comp[j]] >= 6) seen[cc.comp[j]] = 1; });
        if (Object.keys(seen).length >= 2) { t[i2] = 'hills'; fixed = true; }
      }
      if (!fixed) break;
    }
    var cc2 = components(grid, t, passable), main = 0;
    cc2.sizes.forEach(function (n, k) { if (n > cc2.sizes[main]) main = k; });
    for (i2 = 0; i2 < N; i2++) if (passable(t[i2]) && cc2.comp[i2] !== main) t[i2] = 'water';
    if (cc2.sizes[main] < N * 0.4) return null;

    // Specials
    var sp = new Array(N).fill(null);
    for (i2 = 0; i2 < N; i2++) {
      var opts = [];
      for (var k in LR.SPECIALS) if (LR.SPECIALS[k].on.indexOf(t[i2]) >= 0) opts.push(k);
      if (!opts.length) continue;
      var chance = t[i2] === 'water' ? (grid.nb[i2].some(function (j) { return t[j] !== 'water'; }) ? 0.1 : 0) : 0.11;
      if (rnd() < chance) {
        var pick = opts[Math.floor(rnd() * opts.length)];
        if (pick === 'shard' && rnd() < 0.5) continue; // shards are rarer
        sp[i2] = pick;
      }
    }

    // Starts: farthest-point sampling over good land tiles.
    var cand = [];
    for (i2 = 0; i2 < N; i2++) {
      if (cc2.comp[i2] !== main || !(t[i2] === 'grass' || t[i2] === 'plains' || t[i2] === 'forest' || t[i2] === 'hills')) continue;
      var landN = grid.within(i2, 2).filter(function (j) { return passable(t[j]); }).length;
      if (landN < 12) continue;
      cand.push({ i: i2, s: tileScore(grid, t, sp, i2) });
    }
    if (cand.length < nPlayers * 4) return null;
    // Only the better half of the land is eligible for a start.
    var cut = percentile(cand.map(function (o) { return o.s; }), 0.5);
    cand = cand.filter(function (o) { return o.s >= cut; });
    var best = null;
    for (var trial = 0; trial < 60; trial++) {
      var starts = [cand[Math.floor(rnd() * cand.length)]];
      while (starts.length < nPlayers) {
        var bestC = null, bestV = -1;
        for (var q = 0; q < cand.length; q++) {
          var md = 99;
          for (var z = 0; z < starts.length; z++) md = Math.min(md, grid.dist(cand[q].i, starts[z].i));
          var v = Math.min(md, 12) * 10 + cand[q].s * 0.5 + rnd() * 4;
          if (v > bestV) { bestV = v; bestC = cand[q]; }
        }
        starts.push(bestC);
      }
      var minD = 99, minS = 999;
      for (var a = 0; a < starts.length; a++) {
        minS = Math.min(minS, starts[a].s);
        for (var b = a + 1; b < starts.length; b++) minD = Math.min(minD, grid.dist(starts[a].i, starts[b].i));
      }
      var val = Math.min(minD, 11) * 10 + minS;
      if (minD >= 6 && (!best || val > best.val)) best = { val: val, starts: starts.map(function (o) { return o.i; }) };
    }
    if (!best) return null;
    // Make sure each start has something to work with.
    best.starts.forEach(function (s) {
      var ring = grid.nb[s].filter(function (j) { return passable(t[j]); });
      var foodTiles = ring.filter(function (j) { return t[j] === 'grass' || sp[j] === 'wheat' || sp[j] === 'game'; }).length;
      LR.shuffle({ rng: seed ^ s }, ring).forEach(function (j) {
        if (foodTiles >= 2) return;
        if (t[j] === 'dunes' || t[j] === 'plains' || t[j] === 'hills') { t[j] = 'grass'; sp[j] = null; foodTiles++; }
      });
      var near = grid.within(s, 2).filter(function (j) { return j !== s && passable(t[j]); });
      var haveFood = near.some(function (j) { return sp[j] === 'wheat' || sp[j] === 'game'; });
      if (!haveFood) {
        var g = near.filter(function (j) { return (t[j] === 'grass' || t[j] === 'plains') && !sp[j]; });
        if (g.length) sp[g[Math.floor(rnd() * g.length)]] = 'wheat';
      }
      if (t[s] === 'hills' || t[s] === 'forest') t[s] = 'plains';
      sp[s] = null;
    });
    // Ruins
    var ruin = new Array(N).fill(0), want = Math.round(N * LR.RULES.ruinCount);
    var ruinCand = [];
    for (i2 = 0; i2 < N; i2++) {
      if (!passable(t[i2]) || cc2.comp[i2] !== main) continue;
      if (best.starts.some(function (s) { return grid.dist(s, i2) < 4; })) continue;
      ruinCand.push(i2);
    }
    for (var n2 = 0; n2 < want && ruinCand.length; n2++) {
      var idx = Math.floor(rnd() * ruinCand.length), tile = ruinCand.splice(idx, 1)[0];
      ruin[tile] = 1;
      ruinCand = ruinCand.filter(function (j) { return grid.dist(j, tile) >= 3; });
    }
    return { W: W, H: H, t: t, sp: sp, ruin: ruin, starts: best.starts };
  }

  LR.tileScore = tileScore;
})();

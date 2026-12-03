/* Lumen Reach — canvas renderer. Reads game state + UI view state, draws the map. */
(function () {
  var R = LR.Render = {};
  var SQ3 = Math.sqrt(3);
  var cv, ctx, dpr = 1, W = 0, H = 0;
  R.cam = { x: 0, y: 0, s: 30 };

  R.init = function (canvas) {
    cv = canvas; ctx = cv.getContext('2d');
    R.resize();
  };
  R.resize = function () {
    var r = cv.parentElement.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    W = Math.max(100, r.width); H = Math.max(100, r.height);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
  };
  R.size = function () { return { w: W, h: H }; };

  function center(grid, i) { var p = grid.px(i, R.cam.s); return { x: p.x - R.cam.x, y: p.y - R.cam.y }; }
  R.center = center;
  R.centerOn = function (g, i) {
    var grid = LR.grid(g), p = grid.px(i, R.cam.s);
    R.cam.x = p.x - W / 2; R.cam.y = p.y - H / 2; R.clamp(g);
  };
  R.clamp = function (g) {
    var s = R.cam.s, mw = SQ3 * s * (g.map.W + 0.5), mh = 1.5 * s * g.map.H + s * 0.5;
    var pad = 80;
    R.cam.x = mw + pad * 2 < W ? (mw - W) / 2 : LR.clamp(R.cam.x, -pad - s, mw - W + pad);
    R.cam.y = mh + pad * 2 < H ? (mh - H) / 2 - s : LR.clamp(R.cam.y, -pad - s, mh - H + pad);
  };
  R.fit = function (g) {
    var sx = W / (SQ3 * (g.map.W + 0.5) + 1), sy = H / (1.5 * g.map.H + 1);
    R.cam.s = LR.clamp(Math.min(sx, sy), 14, 44);
  };
  R.zoom = function (g, f, mx, my) {
    var old = R.cam.s, ns = LR.clamp(old * f, 14, 60);
    var wx = (R.cam.x + mx) / old, wy = (R.cam.y + my) / old;
    R.cam.s = ns; R.cam.x = wx * ns - mx; R.cam.y = wy * ns - my; R.clamp(g);
  };
  // Pixel -> tile (nearest centre among candidates), or -1.
  R.pick = function (g, mx, my) {
    var grid = LR.grid(g), s = R.cam.s, wx = mx + R.cam.x, wy = my + R.cam.y;
    var r = Math.round(wy / (1.5 * s)), best = -1, bd = 1e9;
    for (var rr = r - 1; rr <= r + 1; rr++) {
      if (rr < 0 || rr >= g.map.H) continue;
      var c = Math.round(wx / (SQ3 * s) - 0.5 * (rr & 1));
      for (var cc = c - 1; cc <= c + 1; cc++) {
        if (cc < 0 || cc >= g.map.W) continue;
        var i = rr * g.map.W + cc, p = grid.px(i, s), d = (p.x - wx) * (p.x - wx) + (p.y - wy) * (p.y - wy);
        if (d < bd) { bd = d; best = i; }
      }
    }
    return bd <= s * s ? best : -1;
  };

  function hexPath(x, y, s) {
    ctx.beginPath();
    for (var k = 0; k < 6; k++) {
      var a = Math.PI / 180 * (60 * k - 30);
      var px = x + s * Math.cos(a), py = y + s * Math.sin(a);
      if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
  function corners(x, y, s) {
    var out = [];
    for (var k = 0; k < 6; k++) { var a = Math.PI / 180 * (60 * k - 30); out.push({ x: x + s * Math.cos(a), y: y + s * Math.sin(a) }); }
    return out;
  }
  function ownerPid(g, i) { var id = g.owner[i]; if (id < 0) return -1; var c = LR.cityById(g, id); return c ? c.owner : -1; }

  // view: { me, sel: {unit|city}, reach, targets, hover, path, showWorked, time }
  R.draw = function (g, view) {
    if (!ctx) return;
    var grid = LR.grid(g), s = R.cam.s, me = view.me, p = g.players[me];
    var vis = LR.vis(g, me), explored = p.explored;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#03030a'; ctx.fillRect(0, 0, W, H);
    var vis0 = [], N = grid.N;
    for (var i = 0; i < N; i++) {
      var c = center(grid, i);
      if (c.x < -s * 2 || c.y < -s * 2 || c.x > W + s * 2 || c.y > H + s * 2) continue;
      vis0.push(i);
    }
    // terrain
    vis0.forEach(function (i) {
      var c = center(grid, i);
      if (!explored[i]) {
        hexPath(c.x, c.y, s * 0.97); ctx.fillStyle = '#05050d'; ctx.fill();
        return;
      }
      var t = LR.TERRAIN[g.map.t[i]];
      hexPath(c.x, c.y, s * 0.97); ctx.fillStyle = t.fill; ctx.fill();
      ctx.strokeStyle = t.edge; ctx.lineWidth = 1; ctx.stroke();
      drawTerrainMark(g.map.t[i], c.x, c.y, s, t);
      var sp = g.map.sp[i];
      if (sp) {
        var S = LR.SPECIALS[sp];
        ctx.fillStyle = S.color; ctx.shadowColor = S.color; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.arc(c.x + s * 0.42, c.y - s * 0.3, Math.max(2.5, s * 0.1), 0, 7); ctx.fill(); ctx.shadowBlur = 0;
      }
      if (g.map.ruin[i]) {
        ctx.strokeStyle = '#ffe600'; ctx.lineWidth = 1.5; ctx.shadowColor = '#ffe600'; ctx.shadowBlur = 6;
        var rx = c.x - s * 0.42, ry = c.y + s * 0.15, rh = s * 0.3;
        ctx.beginPath(); ctx.moveTo(rx - s * 0.12, ry); ctx.lineTo(rx - s * 0.12, ry - rh); ctx.moveTo(rx + s * 0.12, ry); ctx.lineTo(rx + s * 0.12, ry - rh * 0.6);
        ctx.moveTo(rx - s * 0.2, ry - rh); ctx.lineTo(rx + s * 0.05, ry - rh); ctx.stroke(); ctx.shadowBlur = 0;
      }
    });
    // territory tint + borders
    vis0.forEach(function (i) {
      if (!explored[i]) return;
      var op = ownerPid(g, i); if (op < 0) return;
      var c = center(grid, i), col = g.players[op].color;
      hexPath(c.x, c.y, s * 0.97); ctx.globalAlpha = 0.11; ctx.fillStyle = col; ctx.fill(); ctx.globalAlpha = 1;
      var cs = corners(c.x, c.y, s * 0.95);
      grid.nb[i].forEach(function (j) {
        if (ownerPid(g, j) === op) return;
        var cj = center(grid, j), pts = cs.map(function (q, k) { return { k: k, d: (q.x - cj.x) * (q.x - cj.x) + (q.y - cj.y) * (q.y - cj.y) }; })
          .sort(function (a, b) { return a.d - b.d; });
        var a = cs[pts[0].k], b = cs[pts[1].k];
        ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.shadowColor = col; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.shadowBlur = 0;
      });
    });
    // fog over explored-but-not-visible
    vis0.forEach(function (i) {
      if (!explored[i] || vis[i]) return;
      var c = center(grid, i);
      hexPath(c.x, c.y, s); ctx.fillStyle = 'rgba(3,3,10,0.5)'; ctx.fill();
    });
    // worked tiles of the selected city
    if (view.sel && view.sel.city && view.sel.city.owner === me) {
      var y = LR.cityYield(g, view.sel.city);
      LR.cityTiles(g, view.sel.city).concat([view.sel.city.tile]).forEach(function (i) {
        var c = center(grid, i), worked = y.worked.indexOf(i) >= 0 || i === view.sel.city.tile;
        hexPath(c.x, c.y, s * 0.82);
        ctx.strokeStyle = worked ? 'rgba(255,230,0,0.9)' : 'rgba(255,230,0,0.25)'; ctx.lineWidth = worked ? 2 : 1; ctx.stroke();
        if (i !== view.sel.city.tile) drawYield(LR.tileYield(g, i), c.x, c.y + s * 0.38, s, worked);
      });
    }
    // reachable
    if (view.reach) {
      Object.keys(view.reach).forEach(function (k) {
        k = +k; var r = view.reach[k]; if (!r.stop || k === view.sel.unit.tile) return;
        var c = center(grid, k); hexPath(c.x, c.y, s * 0.9);
        ctx.fillStyle = r.rem > 0 ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.11)'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.2; ctx.stroke();
      });
    }
    // suggested city sites for a selected pioneer
    (view.sites || []).forEach(function (i, k) {
      var c = center(grid, i);
      ctx.setLineDash([4, 3]); ctx.strokeStyle = '#ffe600'; ctx.lineWidth = 2; ctx.shadowColor = '#ffe600'; ctx.shadowBlur = 8;
      hexPath(c.x, c.y, s * 0.8); ctx.stroke(); ctx.setLineDash([]); ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffe600'; ctx.font = 'bold ' + Math.round(s * 0.42) + 'px Courier New'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(k === 0 ? '★' : '☆', c.x, c.y);
    });
    // planned path
    if (view.path && view.path.length > 1) {
      ctx.strokeStyle = view.pathFar ? 'rgba(255,230,0,0.7)' : 'rgba(0,255,255,0.9)'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
      ctx.beginPath(); view.path.forEach(function (i, k) { var c = center(grid, i); if (k) ctx.lineTo(c.x, c.y); else ctx.moveTo(c.x, c.y); }); ctx.stroke();
      ctx.setLineDash([]);
    }
    // recent combat markers (from rival turns)
    (view.recent || []).forEach(function (r) {
      if (!vis[r.tile] && !explored[r.tile]) return;
      // a small spark where fighting happened during the rivals' turns (not an order target)
      var c = center(grid, r.tile), k = s * 0.16, ox = c.x - s * 0.5, oy = c.y + s * 0.42;
      ctx.strokeStyle = r.kind === 'capture' ? '#ffe600' : r.kind === 'kill' ? '#ff3366' : '#ff9933'; ctx.lineWidth = 2;
      ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 6;
      ctx.beginPath(); ctx.moveTo(ox - k, oy - k); ctx.lineTo(ox + k, oy + k); ctx.moveTo(ox + k, oy - k); ctx.lineTo(ox - k, oy + k); ctx.stroke();
      ctx.shadowBlur = 0;
    });
    // cities
    g.cities.forEach(function (c) {
      if (!explored[c.tile]) return;
      var pc = center(grid, c.tile); if (pc.x < -s * 3 || pc.x > W + s * 3 || pc.y < -s * 3 || pc.y > H + s * 3) return;
      drawCity(g, c, pc.x, pc.y, s, c.owner === me, view);
    });
    // units
    g.units.forEach(function (u) {
      if (!vis[u.tile]) return;
      var pc = center(grid, u.tile); if (pc.x < -s || pc.x > W + s || pc.y < -s || pc.y > H + s) return;
      drawUnit(g, u, pc.x, pc.y, s, u.owner === me, view);
    });
    // attack targets
    (view.targets || []).forEach(function (i) {
      var c = center(grid, i), pulse = 0.6 + 0.4 * Math.sin(view.time / 180);
      ctx.strokeStyle = 'rgba(255,51,102,' + pulse + ')'; ctx.lineWidth = 3; ctx.shadowColor = '#ff3366'; ctx.shadowBlur = 10;
      hexPath(c.x, c.y, s * 0.9); ctx.stroke(); ctx.shadowBlur = 0;
      // white inner ring keeps targets readable on red/magenta territory
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.35 + 0.5 * pulse) + ')'; ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]); hexPath(c.x, c.y, s * 0.72); ctx.stroke(); ctx.setLineDash([]);
    });
    // selection + hover
    var selTile = view.sel ? (view.sel.unit ? view.sel.unit.tile : view.sel.city ? view.sel.city.tile : view.sel.tile) : -1;
    if (selTile >= 0) {
      var sc = center(grid, selTile);
      ctx.strokeStyle = '#ffe600'; ctx.lineWidth = 2.5; ctx.shadowColor = '#ffe600'; ctx.shadowBlur = 12;
      hexPath(sc.x, sc.y, s * 0.96); ctx.stroke(); ctx.shadowBlur = 0;
    }
    if (view.hover >= 0) {
      var hc = center(grid, view.hover);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.5; hexPath(hc.x, hc.y, s * 0.96); ctx.stroke();
    }
  };

  function drawTerrainMark(t, x, y, s, T) {
    ctx.strokeStyle = T.edge; ctx.lineWidth = 1.2;
    if (t === 'forest') {
      for (var k = -1; k <= 1; k += 2) {
        var tx = x + k * s * 0.22, ty = y + s * 0.05;
        ctx.beginPath(); ctx.moveTo(tx, ty - s * 0.3); ctx.lineTo(tx - s * 0.14, ty + s * 0.05); ctx.lineTo(tx + s * 0.14, ty + s * 0.05); ctx.closePath();
        ctx.strokeStyle = '#1f8a52'; ctx.stroke();
      }
    } else if (t === 'hills') {
      ctx.strokeStyle = '#a0742a';
      ctx.beginPath(); ctx.arc(x - s * 0.15, y + s * 0.15, s * 0.22, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + s * 0.2, y + s * 0.22, s * 0.18, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    } else if (t === 'peak') {
      ctx.strokeStyle = '#9a9ad0'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(x - s * 0.4, y + s * 0.3); ctx.lineTo(x - s * 0.05, y - s * 0.38); ctx.lineTo(x + s * 0.2, y + s * 0.05); ctx.lineTo(x + s * 0.4, y - s * 0.15);
      ctx.lineTo(x + s * 0.55, y + s * 0.3); ctx.stroke();
    } else if (t === 'water') {
      ctx.strokeStyle = 'rgba(51,153,255,0.35)';
      ctx.beginPath(); ctx.moveTo(x - s * 0.35, y); ctx.quadraticCurveTo(x - s * 0.2, y - s * 0.12, x, y); ctx.quadraticCurveTo(x + s * 0.2, y + s * 0.12, x + s * 0.35, y); ctx.stroke();
    } else if (t === 'dunes') {
      ctx.strokeStyle = '#8a7a2a';
      ctx.beginPath(); ctx.moveTo(x - s * 0.35, y + s * 0.1); ctx.quadraticCurveTo(x - s * 0.1, y - s * 0.15, x + s * 0.3, y + s * 0.1); ctx.stroke();
    } else if (t === 'grass') {
      ctx.strokeStyle = 'rgba(60,200,110,0.35)';
      ctx.beginPath(); ctx.moveTo(x - s * 0.1, y + s * 0.15); ctx.lineTo(x - s * 0.14, y); ctx.moveTo(x + s * 0.05, y + s * 0.15); ctx.lineTo(x + s * 0.08, y - s * 0.02); ctx.stroke();
    }
  }
  function drawYield(y, x, cy, s, strong) {
    if (s < 18) return;
    var parts = [];
    if (y.f) parts.push({ v: y.f, c: '#7dff6b' });
    if (y.i) parts.push({ v: y.i, c: '#ffaa33' });
    if (y.l) parts.push({ v: y.l, c: '#ff66ff' });
    ctx.font = 'bold ' + Math.round(s * 0.3) + 'px Courier New'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var w = s * 0.28, x0 = x - (parts.length - 1) * w / 2;
    ctx.globalAlpha = strong ? 1 : 0.5;
    parts.forEach(function (p, k) { ctx.fillStyle = p.c; ctx.fillText(p.v, x0 + k * w, cy); });
    ctx.globalAlpha = 1;
  }
  function drawCity(g, c, x, y, s, mine, view) {
    var col = g.players[c.owner].color, spire = g.spire[c.owner] === c.id;
    ctx.shadowColor = col; ctx.shadowBlur = spire ? 26 + 8 * Math.sin(view.time / 200) : 16;
    hexPath(x, y, s * 0.72); ctx.fillStyle = '#0a0a18'; ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.stroke(); ctx.shadowBlur = 0;
    // lantern
    ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.moveTo(x, y - s * 0.34); ctx.lineTo(x + s * 0.2, y); ctx.lineTo(x, y + s * 0.34); ctx.lineTo(x - s * 0.2, y); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    if (c.capital) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, s * 0.48, 0, 7); ctx.stroke(); }
    if (c.buildings.walls) { ctx.strokeStyle = 'rgba(200,200,220,0.8)'; ctx.lineWidth = 1.5; hexPath(x, y, s * 0.82); ctx.stroke(); }
    // label
    var fs = Math.max(10, Math.round(s * 0.36));
    ctx.font = 'bold ' + fs + 'px Courier New'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    var label = c.name + ' ' + c.pop, tw = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(5,5,16,0.82)'; ctx.fillRect(x - tw / 2 - 4, y - s * 0.95 - fs, tw + 8, fs + 3);
    ctx.fillStyle = col; ctx.fillText(label, x, y - s * 0.95 + 2);
    var maxHP = LR.maxHP(c);
    if (c.hp < maxHP) bar(x, y + s * 0.62, s * 1.1, c.hp / maxHP, '#ff3366');
    if (mine && c.build) {
      var cost = LR.buildCost(g, c, c.build); bar(x, y - s * 0.92, tw + 8, Math.min(1, c.prod / cost), '#ffaa33', 2);
    }
    if (mine && !c.build && g.cur === view.me) {
      ctx.fillStyle = '#ffe600'; ctx.font = 'bold ' + fs + 'px Courier New'; ctx.textBaseline = 'middle'; ctx.fillText('!', x + tw / 2 + 10, y - s * 0.95 - fs / 2 + 1);
    }
  }
  function bar(x, y, w, f, col, h) {
    h = h || 3;
    ctx.fillStyle = 'rgba(20,20,40,0.9)'; ctx.fillRect(x - w / 2, y, w, h);
    ctx.fillStyle = col; ctx.fillRect(x - w / 2, y, w * LR.clamp(f, 0, 1), h);
  }
  function drawUnit(g, u, x, y, s, mine, view) {
    var col = g.players[u.owner].color, d = LR.UNITS[u.type], r = s * 0.46;
    var inCity = LR.cityAt(g, u.tile);
    if (inCity) { y += s * 0.18; r = s * 0.36; }
    ctx.shadowColor = col; ctx.shadowBlur = 8;
    ctx.beginPath();
    if (d.cls === 'mounted') { ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); }
    else if (d.cls === 'ranged' || d.cls === 'siege') { ctx.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7); }
    else if (d.cls === 'civil') { ctx.arc(x, y, r * 0.85, 0, 7); }
    else { ctx.moveTo(x, y - r); for (var k = 1; k < 6; k++) { var a = -Math.PI / 2 + k * Math.PI / 3; ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); } ctx.closePath(); }
    ctx.fillStyle = '#07071a'; ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = u.fort ? 3.2 : 2; ctx.stroke(); ctx.shadowBlur = 0;
    ctx.fillStyle = col; ctx.font = 'bold ' + Math.max(9, Math.round(r * 0.75)) + 'px Courier New'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(d.abbr, x, y + 1);
    if (u.hp < 100) bar(x, y + r + 2, r * 1.8, u.hp / 100, u.hp > 50 ? '#00ff66' : u.hp > 25 ? '#ffe600' : '#ff3366');
    if (u.vet) { ctx.fillStyle = '#ffe600'; ctx.font = 'bold ' + Math.round(r * 0.6) + 'px Courier New'; ctx.fillText('★', x - r * 0.95, y - r * 0.8); }
    if (mine && g.cur === view.me && u.mv > 0 && !u.acted && !u.sleep && !u.path) {
      ctx.fillStyle = '#ffffff'; ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 6;
      ctx.beginPath(); ctx.arc(x + r * 0.9, y - r * 0.8, Math.max(2, r * 0.16), 0, 7); ctx.fill(); ctx.shadowBlur = 0;
    }
    if (u.path && mine) { ctx.fillStyle = '#ffe600'; ctx.font = 'bold ' + Math.round(r * 0.55) + 'px Courier New'; ctx.fillText('»', x + r * 0.95, y - r * 0.8); }
  }
})();

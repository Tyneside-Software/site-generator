// ---------- Map generation, line of sight, cover, pathfinding ----------
const Board = {
  idx: (x, y) => y * W + x,
  inb: (x, y) => x >= 0 && y >= 0 && x < W && y < H,
  tile(tiles, x, y) { return Board.inb(x, y) ? tiles[y * W + x] : T.WALL; },
  passable(tiles, x, y) { return Board.tile(tiles, x, y) === T.FLOOR; },
  opaque(tiles, x, y) { const t = Board.tile(tiles, x, y); return t === T.WALL || t === T.TREE; },

  // Map shape per mission theme.
  THEME_MAPS: {
    standard:  { rooms: [2, 4], rw: [4, 7], rh: [4, 6], gap: 2, lines: [12, 18], trees: [6, 12] },
    open:      { rooms: [0, 1], rw: [4, 5], rh: [4, 5], gap: 2, lines: [7, 10],  trees: [3, 6] },
    urban:     { rooms: [5, 8], rw: [4, 6], rh: [4, 5], gap: 1, lines: [5, 8],   trees: [0, 2] },
    assault:   { rooms: [2, 3], rw: [4, 7], rh: [4, 6], gap: 2, lines: [12, 18], trees: [6, 10] },
    fortified: { rooms: [1, 3], rw: [4, 6], rh: [4, 5], gap: 2, lines: [10, 14], trees: [5, 9] },
  },

  generate(theme = 'standard') {
    const P = Board.THEME_MAPS[theme] || Board.THEME_MAPS.standard;
    for (let attempt = 0; attempt < 100; attempt++) {
      const t = new Array(W * H).fill(T.FLOOR);
      const set = (x, y, v) => { if (Board.inb(x, y)) t[y * W + x] = v; };
      const get = (x, y) => Board.tile(t, x, y);

      // Buildings: walled rectangles with doors and windows (low cover).
      const rooms = [];
      const want = U.randInt(P.rooms[0], P.rooms[1]);
      for (let i = 0; i < want * 10 && rooms.length < want; i++) {
        const w = U.randInt(P.rw[0], P.rw[1]), h = U.randInt(P.rh[0], P.rh[1]);
        const x = U.randInt(5, W - w - 1), y = U.randInt(1, H - h - 1);
        const g = P.gap;
        if (rooms.some(r => x < r.x + r.w + g && x + w + g > r.x && y < r.y + r.h + g && y + h + g > r.y)) continue;
        rooms.push({ x, y, w, h });
        const perim = [];
        for (let xx = x; xx < x + w; xx++) for (let yy = y; yy < y + h; yy++) {
          const edge = xx === x || yy === y || xx === x + w - 1 || yy === y + h - 1;
          if (!edge) continue;
          set(xx, yy, T.WALL);
          const corner = (xx === x || xx === x + w - 1) && (yy === y || yy === y + h - 1);
          if (!corner) perim.push([xx, yy]);
        }
        U.shuffle(perim);
        const doors = U.randInt(2, 3);
        for (let d = 0; d < doors; d++) set(perim[d][0], perim[d][1], T.FLOOR);
        for (let d = doors; d < doors + U.randInt(1, 3); d++) set(perim[d][0], perim[d][1], T.LOW);
        if (Math.random() < 0.7) set(U.randInt(x + 1, x + w - 2), U.randInt(y + 1, y + h - 2), T.LOW);
      }
      // Scattered low walls / crates.
      const lines = U.randInt(P.lines[0], P.lines[1]);
      for (let i = 0; i < lines; i++) {
        let x = U.randInt(3, W - 1), y = U.randInt(0, H - 1);
        const len = U.randInt(1, 3), horiz = Math.random() < 0.5;
        for (let k = 0; k < len; k++) { if (get(x, y) === T.FLOOR) set(x, y, T.LOW); horiz ? x++ : y++; }
      }
      // Trees / pillars (full cover, block sight).
      const trees = U.randInt(P.trees[0], P.trees[1]);
      for (let i = 0; i < trees; i++) {
        const x = U.randInt(3, W - 1), y = U.randInt(0, H - 1);
        if (get(x, y) === T.FLOOR) set(x, y, T.TREE);
      }
      // Clear deployment zone, give it a bit of cover.
      for (let x = 0; x < 3; x++) for (let y = 0; y < H; y++) set(x, y, T.FLOOR);
      const my = H >> 1;
      set(3, my - 3, T.LOW); set(3, my - 2, T.LOW); set(3, my + 1, T.LOW); set(3, my + 2, T.LOW);

      // Connectivity: everything must be reachable from deployment.
      const seen = Board.flood(t, 1, my);
      let floor = 0, reach = 0;
      for (let i = 0; i < t.length; i++) if (t[i] === T.FLOOR) { floor++; if (seen[i]) reach++; }
      if (reach < floor * 0.85) continue;
      for (let i = 0; i < t.length; i++) if (t[i] === T.FLOOR && !seen[i]) t[i] = T.WALL;
      Board.lastRooms = rooms;
      return t;
    }
    throw new Error('Map generation failed');
  },

  flood(tiles, sx, sy) {
    const seen = new Uint8Array(W * H);
    const q = [[sx, sy]]; seen[Board.idx(sx, sy)] = 1;
    while (q.length) {
      const [x, y] = q.pop();
      for (const [dx, dy] of DIRS4) {
        const nx = x + dx, ny = y + dy;
        if (!Board.passable(tiles, nx, ny) || seen[Board.idx(nx, ny)]) continue;
        seen[Board.idx(nx, ny)] = 1; q.push([nx, ny]);
      }
    }
    return seen;
  },

  // Is the straight line between two tile centres free of opaque tiles?
  // Squeezing diagonally between two opaque tiles that touch at a corner counts as blocked.
  lineClear(tiles, x0, y0, x1, y1) {
    const dx = x1 - x0, dy = y1 - y0;
    const n = Math.max(Math.abs(dx), Math.abs(dy)) * 24; // fine steps: no slipping past wall corners
    let px = x0, py = y0;
    for (let i = 1; i <= n; i++) {
      const f = i / n;
      const tx = Math.floor(x0 + 0.5 + dx * f), ty = Math.floor(y0 + 0.5 + dy * f);
      if (tx === px && ty === py) continue;
      if (tx !== px && ty !== py && Board.opaque(tiles, tx, py) && Board.opaque(tiles, px, ty)) return false;
      px = tx; py = ty;
      if ((tx === x0 && ty === y0) || (tx === x1 && ty === y1)) continue;
      if (Board.opaque(tiles, tx, ty)) return false;
    }
    return true;
  },

  // Positions a unit at (ax,ay) can look from towards (bx,by): its own tile, plus "stepping out"
  // around a wall/tree it is hugging — but only full cover that actually faces the target.
  peekSpots(tiles, ax, ay, bx, by) {
    const out = [[ax, ay]];
    const dx = bx - ax, dy = by - ay;
    for (const [cx, cy] of DIRS4) {
      if (!Board.inb(ax + cx, ay + cy) || !Board.opaque(tiles, ax + cx, ay + cy)) continue;
      if (dx * cx + dy * cy <= 0) continue; // that wall is beside or behind us, not between us and the target
      for (const [px, py] of [[cy, cx], [-cy, -cx]]) {
        const sx = ax + px, sy = ay + py;
        if (Board.passable(tiles, sx, sy)) out.push([sx, sy]);
      }
    }
    return out;
  },

  // One-way sight from (ax,ay) to (bx,by), limited by range. Returns the line used ({ from, to }) or null.
  // Only the LOOKER may lean out around cover it hugs; a unit tucked behind a wall is not visible
  // through that wall just because it could peek (it reveals itself when it fires: muzzle flash).
  sightLine(tiles, ax, ay, bx, by, range = VISION) {
    if (U.dist(ax, ay, bx, by) > range) return null;
    if (Board.lineClear(tiles, ax, ay, bx, by)) return { from: [ax, ay], to: [bx, by] };
    for (const [sx, sy] of Board.peekSpots(tiles, ax, ay, bx, by).slice(1))
      if (Board.lineClear(tiles, sx, sy, bx, by)) return { from: [sx, sy], to: [bx, by] };
    return null;
  },

  // Where a shot is actually taken from: the shooter's tile or a lean-out spot beside the wall it hugs,
  // whichever has a clear line and leaves the target the least cover (then the shortest range).
  shotFrom(tiles, sx, sy, tx, ty) {
    let best = null, bc = Infinity;
    for (const [px, py] of Board.peekSpots(tiles, sx, sy, tx, ty)) {
      if (!Board.lineClear(tiles, px, py, tx, ty)) continue;
      const c = Board.coverAt(tiles, tx, ty, px, py) * 100 + U.dist(px, py, tx, ty) + (px === sx && py === sy ? 0 : 0.5);
      if (c < bc) { bc = c; best = { from: [px, py], to: [tx, ty], lean: px !== sx || py !== sy, clear: true }; }
    }
    if (best) return best;
    return { from: [sx, sy], to: [tx, ty], lean: false, clear: false };
  },
  canSee(tiles, ax, ay, bx, by, range = VISION) { return !!Board.sightLine(tiles, ax, ay, bx, by, range); },

  // Cover a unit standing at (tx,ty) gets against a shooter at (sx,sy). 0 = flanked/exposed.
  // Cover works fully when the shooter is in front of it (within 45°); at a steeper angle
  // it only partly protects (half value); beyond ~63° it doesn't count at all.
  coverInfo(tiles, tx, ty, sx, sy) {
    let best = 0, angled = false;
    const dx = sx - tx, dy = sy - ty;
    for (const [cx, cy] of DIRS4) {
      if (!Board.inb(tx + cx, ty + cy)) continue;
      const v = COVER[Board.tile(tiles, tx + cx, ty + cy)];
      if (!v) continue;
      const along = dx * cx + dy * cy, perp = Math.abs(dx * cy - dy * cx);
      if (along <= 0) continue;
      const val = along >= perp ? v : along * 2 >= perp ? v / 2 : 0;
      if (val > best) { best = val; angled = val < v; }
    }
    return { value: best, angled };
  },
  coverAt(tiles, tx, ty, sx, sy) { return Board.coverInfo(tiles, tx, ty, sx, sy).value; },

  // Dijkstra over 8 directions (diagonal 1.5, no corner cutting).
  // blocks(u) decides whether another unit blocks passage (allies never do).
  reach(tiles, units, unit, maxCost, blocks = () => true) {
    const N = W * H;
    const dist = new Float32Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1);
    const occ = new Map();
    for (const u of units) if (u.alive && u !== unit) occ.set(Board.idx(u.x, u.y), u);
    const s = Board.idx(unit.x, unit.y);
    dist[s] = 0;
    const open = [s];
    while (open.length) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (dist[open[i]] < dist[open[bi]]) bi = i;
      const cur = open[bi]; open[bi] = open[open.length - 1]; open.pop();
      const cx = cur % W, cy = (cur / W) | 0;
      for (const [dx, dy] of DIRS8) {
        const nx = cx + dx, ny = cy + dy;
        if (!Board.passable(tiles, nx, ny)) continue;
        if (dx && dy && (!Board.passable(tiles, cx + dx, cy) || !Board.passable(tiles, cx, cy + dy))) continue;
        const n = Board.idx(nx, ny);
        const o = occ.get(n);
        if (o && o.team !== unit.team && blocks(o)) continue;
        const nd = dist[cur] + (dx && dy ? 1.5 : 1);
        if (nd > maxCost || nd >= dist[n]) continue;
        dist[n] = nd; prev[n] = cur; open.push(n);
      }
    }
    return { dist, prev, occ };
  },

  path(prev, start, end) {
    const out = [];
    for (let c = end; c !== start && c !== -1; c = prev[c]) out.push([c % W, (c / W) | 0]);
    return out.reverse();
  },
};

function hash(a, b) {
  let n = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function buildPath(waypoints) {
  const segs = [];
  let length = 0;
  for (let i = 1; i < waypoints.length; i++) {
    const ax = waypoints[i - 1][0];
    const ay = waypoints[i - 1][1];
    const bx = waypoints[i][0];
    const by = waypoints[i][1];
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    segs.push({ ax, ay, bx, by, len, start: length, ux: dx / len, uy: dy / len });
    length += len;
  }
  return { waypoints, segs, length };
}

function pointAt(path, dist) {
  if (dist <= 0) {
    const s = path.segs[0];
    return { x: s.ax, y: s.ay, dx: s.ux, dy: s.uy, seg: 0 };
  }
  if (dist >= path.length) {
    const s = path.segs[path.segs.length - 1];
    return { x: s.bx, y: s.by, dx: s.ux, dy: s.uy, seg: path.segs.length - 1 };
  }
  for (let i = 0; i < path.segs.length; i++) {
    const s = path.segs[i];
    if (dist <= s.start + s.len) {
      const t = dist - s.start;
      return { x: s.ax + s.ux * t, y: s.ay + s.uy * t, dx: s.ux, dy: s.uy, seg: i };
    }
  }
  const s = path.segs[path.segs.length - 1];
  return { x: s.bx, y: s.by, dx: s.ux, dy: s.uy, seg: path.segs.length - 1 };
}

function distToPath(path, x, y) {
  let best = Infinity;
  for (const s of path.segs) {
    const vx = s.bx - s.ax;
    const vy = s.by - s.ay;
    const t = Math.max(0, Math.min(1, ((x - s.ax) * vx + (y - s.ay) * vy) / (s.len * s.len)));
    const px = s.ax + vx * t;
    const py = s.ay + vy * t;
    const d = Math.hypot(x - px, y - py);
    if (d < best) best = d;
  }
  return best;
}

function insideScenery(s, x, y) {
  if (s.rx) {
    const nx = (x - s.x) / s.rx;
    const ny = (y - s.y) / s.ry;
    return nx * nx + ny * ny <= 1;
  }
  return Math.hypot(x - s.x, y - s.y) <= s.r;
}

function createMap(road) {
  const path = buildPath(road.waypoints);
  const scenery = road.scenery || [];
  const blocked = new Set();
  for (let r = 0; r < FIELD.rows; r++) {
    for (let c = 0; c < FIELD.cols; c++) {
      const x = (c + 0.5) * FIELD.cell;
      const y = (r + 0.5) * FIELD.cell;
      let block = distToPath(path, x, y) < FIELD.pathClear;
      if (!block) {
        for (const s of scenery) {
          if (s.block && insideScenery(s, x, y)) block = true;
        }
      }
      if (block) blocked.add(c + "," + r);
    }
  }
  const samples = [];
  for (let d = 0; d <= path.length; d += 12) samples.push(pointAt(path, d));
  return { path, blocked, samples };
}

function cellKey(c, r) {
  return c + "," + r;
}

function cellCenter(c, r) {
  return { x: (c + 0.5) * FIELD.cell, y: (r + 0.5) * FIELD.cell };
}

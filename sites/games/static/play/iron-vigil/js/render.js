// ---------- Canvas rendering ----------
const R = {
  canvas: null, ctx: null, pos: {},

  init() {
    R.canvas = document.getElementById('board');
    R.canvas.width = W * TS; R.canvas.height = H * TS;
    R.ctx = R.canvas.getContext('2d');
    requestAnimationFrame(R.frame);
  },

  frame(now) {
    R.draw(now);
    requestAnimationFrame(R.frame);
  },

  draw(now) {
    const ctx = R.ctx, m = G.data && (G.data.mission || G.lastMission);
    ctx.fillStyle = '#07090b';
    ctx.fillRect(0, 0, R.canvas.width, R.canvas.height);
    if (!m) return;
    const live = !!G.data.mission;

    // Terrain
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = Board.idx(x, y);
      if (!m.explored[i]) continue;
      R.drawTile(x, y, m.tiles[i]);
      if (!G.vis[i]) { ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x * TS, y * TS, TS, TS); }
    }

    if (m.night) { ctx.fillStyle = 'rgba(5,10,40,0.28)'; ctx.fillRect(0, 0, W * TS, H * TS); }
    R.drawObjective(m, now);
    R.drawStrikes(m, now);

    const sel = live ? selUnit() : null;
    const myTurn = live && m.phase === 'player' && !G.busy;

    const grenading = myTurn && sel && (G.mode === 'grenade' || G.mode === 'heal');
    if (myTurn && sel && G.mode === 'grenade') R.drawGrenadePreview(m, sel);
    if (myTurn && sel && G.mode === 'heal') {
      // Medkit reach: self + the 8 neighbours; soldiers who can be helped get a green ring.
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const x = sel.x + dx, y = sel.y + dy;
        if (!Board.inb(x, y)) continue;
        ctx.fillStyle = 'rgba(95,224,122,0.12)'; ctx.fillRect(x * TS + 1, y * TS + 1, TS - 2, TS - 2);
        const t = unitAt(x, y);
        if (t && !healBlock(sel, t)) { ctx.strokeStyle = '#5fe07a'; ctx.lineWidth = 2; ctx.strokeRect(x * TS + 2, y * TS + 2, TS - 4, TS - 4); }
      }
    }

    // Movement range
    if (myTurn && sel && sel.ap > 0 && !grenading) {
      const r = getReach(sel);
      for (let i = 0; i < W * H; i++) {
        const d = r.dist[i];
        if (!isFinite(d) || d === 0) continue;
        const x = i % W, y = (i / W) | 0;
        const o = unitAt(x, y); if (o && isVisible(o)) continue;
        ctx.fillStyle = d <= sel.mobility ? 'rgba(70,150,255,0.20)' : 'rgba(255,200,60,0.16)';
        ctx.fillRect(x * TS + 1, y * TS + 1, TS - 2, TS - 2);
      }
    }

    // Hover: path preview + cover shields at destination
    if (myTurn && sel && G.hover && !grenading) {
      const { x, y } = G.hover;
      const cost = moveCost(sel, x, y);
      const hu = unitAt(x, y);
      if (cost) {
        const r = getReach(sel);
        const path = Board.path(r.prev, Board.idx(sel.x, sel.y), Board.idx(x, y));
        ctx.strokeStyle = cost === 1 ? '#6fb4ff' : '#ffc84a'; ctx.lineWidth = 3; ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.moveTo((sel.x + 0.5) * TS, (sel.y + 0.5) * TS);
        for (const [px, py] of path) ctx.lineTo((px + 0.5) * TS, (py + 0.5) * TS);
        ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = cost === 1 ? '#6fb4ff' : '#ffc84a'; ctx.lineWidth = 2;
        ctx.strokeRect(x * TS + 3, y * TS + 3, TS - 6, TS - 6);
        R.drawShields(m, x, y);
      } else if (!hu && m.explored[Board.idx(x, y)]) {
        ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
        ctx.strokeRect(x * TS + 2, y * TS + 2, TS - 4, TS - 4);
      }
    }
    if (sel && myTurn) R.drawShields(m, sel.x, sel.y);

    // Target line
    // Suppression links
    for (const u of m.units) {
      const t = u.alive && u.suppressing && m.units.find(x => x.id === u.suppressing);
      if (!t || !t.alive || !isVisible(t)) continue;
      ctx.strokeStyle = 'rgba(255,179,71,0.7)'; ctx.lineWidth = 2; ctx.setLineDash([3, 5]);
      ctx.beginPath(); ctx.moveTo((u.x + 0.5) * TS, (u.y + 0.5) * TS); ctx.lineTo((t.x + 0.5) * TS, (t.y + 0.5) * TS); ctx.stroke();
      ctx.setLineDash([]);
    }

    if (myTurn && sel && sel.ap > 0 && !grenading) {
      const tid = G.targetId || (G.hover && (() => { const u = unitAt(G.hover.x, G.hover.y); return u && u.team === 'enemy' && isVisible(u) ? u.id : null; })());
      const t = tid && unitById(tid);
      if (t && t.alive && lineOfFire(sel, t)) {
        const info = hitInfo(sel, t);
        ctx.strokeStyle = G.targetId ? '#ff5555' : 'rgba(255,85,85,0.6)'; ctx.lineWidth = 2;
        const L = shotLine(sel, t);
        ctx.beginPath(); ctx.moveTo(L.x0 * TS, L.y0 * TS); ctx.lineTo(L.x1 * TS, L.y1 * TS); ctx.stroke();
        R.label(`${info.chance}%`, (t.x + 0.5) * TS, t.y * TS - 14, '#fff', '#a02020');
      }
    }

    // Units
    for (const u of m.units) {
      if (!u.alive) continue;
      if (u.team === 'enemy' && !isVisible(u)) { R.pos[u.id] = { x: u.x, y: u.y }; continue; }
      const p = R.pos[u.id] || (R.pos[u.id] = { x: u.x, y: u.y });
      p.x += (u.x - p.x) * 0.35; p.y += (u.y - p.y) * 0.35;
      if (Math.abs(p.x - u.x) < 0.01) p.x = u.x;
      if (Math.abs(p.y - u.y) < 0.01) p.y = u.y;
      R.drawUnit(u, p.x, p.y, u.id === G.sel, u.id === G.targetId, live && m.phase === 'player');
    }

    // Effects
    G.effects = G.effects.filter(f => now - f.t0 < f.dur);
    for (const f of G.effects) {
      const k = (now - f.t0) / f.dur;
      if (f.type === 'blast') {
        const r = Math.max(1, f.r * TS * (0.4 + Math.max(0, k) * 0.6));
        ctx.globalAlpha = 1 - k;
        const g = ctx.createRadialGradient(f.x * TS, f.y * TS, 0, f.x * TS, f.y * TS, r);
        if (f.color) { g.addColorStop(0, '#f0ffd0'); g.addColorStop(0.4, f.color); g.addColorStop(1, 'rgba(60,120,20,0)'); }
        else { g.addColorStop(0, '#fff6c0'); g.addColorStop(0.4, '#ffb347'); g.addColorStop(1, 'rgba(200,60,20,0)'); }
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x * TS, f.y * TS, r, 0, 7); ctx.fill();
        ctx.globalAlpha = 1;
      } else if (f.type === 'tracer') {
        ctx.globalAlpha = 1 - k; ctx.strokeStyle = f.color; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(f.x0 * TS, f.y0 * TS); ctx.lineTo(f.x1 * TS, f.y1 * TS); ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (f.type === 'text') {
        ctx.globalAlpha = Math.min(1, 2 - k * 2);
        ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.lineWidth = 4; ctx.strokeStyle = '#000'; ctx.strokeText(f.text, f.x * TS, (f.y - k * 0.8) * TS);
        ctx.fillStyle = f.color; ctx.fillText(f.text, f.x * TS, (f.y - k * 0.8) * TS);
        ctx.globalAlpha = 1;
      }
    }

    if (live && m.phase === 'enemy') {
      R.label('ENEMY ACTIVITY', R.canvas.width / 2, 18, '#ffd0d0', 'rgba(120,20,20,0.85)');
    }
  },

  drawTile(x, y, t) {
    const ctx = R.ctx, px = x * TS, py = y * TS;
    ctx.fillStyle = (x + y) % 2 ? '#2b3527' : '#283224';
    ctx.fillRect(px, py, TS, TS);
    if (t === T.WALL) {
      ctx.fillStyle = '#4f5662'; ctx.fillRect(px, py, TS, TS);
      ctx.fillStyle = '#6b7482'; ctx.fillRect(px, py, TS, 6);
      ctx.strokeStyle = '#2c3038'; ctx.lineWidth = 1; ctx.strokeRect(px + 0.5, py + 0.5, TS - 1, TS - 1);
    } else if (t === T.LOW) {
      ctx.fillStyle = '#6e5232'; ctx.fillRect(px + 5, py + 9, TS - 10, TS - 14);
      ctx.fillStyle = '#93714a'; ctx.fillRect(px + 5, py + 9, TS - 10, 4);
      ctx.strokeStyle = '#3e2d1a'; ctx.strokeRect(px + 5.5, py + 9.5, TS - 11, TS - 15);
    } else if (t === T.TREE) {
      ctx.fillStyle = '#1c3d20'; ctx.beginPath(); ctx.arc(px + TS / 2 + 2, py + TS / 2 + 3, 13, 0, 7); ctx.fill();
      ctx.fillStyle = '#2f6b34'; ctx.beginPath(); ctx.arc(px + TS / 2, py + TS / 2, 13, 0, 7); ctx.fill();
      ctx.fillStyle = '#3f8a45'; ctx.beginPath(); ctx.arc(px + TS / 2 - 3, py + TS / 2 - 4, 6, 0, 7); ctx.fill();
    }
  },

  drawShields(m, x, y) {
    const ctx = R.ctx;
    for (const [dx, dy] of DIRS4) {
      if (!Board.inb(x + dx, y + dy)) continue;
      const v = COVER[Board.tile(m.tiles, x + dx, y + dy)];
      if (!v) continue;
      const cx = (x + 0.5 + dx * 0.36) * TS, cy = (y + 0.5 + dy * 0.36) * TS;
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy - 6); ctx.lineTo(cx + 5, cy - 6); ctx.lineTo(cx + 5, cy);
      ctx.quadraticCurveTo(cx + 5, cy + 5, cx, cy + 7); ctx.quadraticCurveTo(cx - 5, cy + 5, cx - 5, cy); ctx.closePath();
      ctx.fillStyle = v >= 40 ? '#4aa3ff' : 'rgba(74,163,255,0.25)';
      ctx.fill(); ctx.strokeStyle = '#d8ecff'; ctx.lineWidth = 1.5; ctx.stroke();
    }
  },

  drawUnit(u, fx, fy, selected, targeted, showAp) {
    const ctx = R.ctx, cx = (fx + 0.5) * TS, cy = (fy + 0.5) * TS;
    const color = u.type === 'vip' ? '#e6e6e6' : u.team === 'player' ? '#3b8fd9' : ENEMIES[u.type].color;
    // Bosses get a gold halo; enemies seen only by their muzzle flash get a dashed ring.
    if (u.team === 'enemy' && ENEMIES[u.type].boss) {
      ctx.strokeStyle = 'rgba(232,197,71,0.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, 16, 0, 7); ctx.stroke();
    }
    if (u.team === 'enemy' && !G.vis[Board.idx(u.x, u.y)]) {
      ctx.strokeStyle = 'rgba(255,120,80,0.8)'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.arc(cx, cy, 15, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    }
    if (selected) {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, 14.5, 0, 7); ctx.stroke();
    }
    if (targeted) {
      ctx.strokeStyle = '#ff4444'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, 15, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - 19, cy); ctx.lineTo(cx - 11, cy); ctx.moveTo(cx + 11, cy); ctx.lineTo(cx + 19, cy);
      ctx.moveTo(cx, cy - 19); ctx.lineTo(cx, cy - 11); ctx.moveTo(cx, cy + 11); ctx.lineTo(cx, cy + 19); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(cx + 1, cy + 9, 10, 4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = color;
    if (u.team === 'player') { ctx.beginPath(); ctx.arc(cx, cy, 11, 0, 7); ctx.fill(); }
    else { ctx.beginPath(); ctx.moveTo(cx, cy - 13); ctx.lineTo(cx + 12, cy); ctx.lineTo(cx, cy + 13); ctx.lineTo(cx - 12, cy); ctx.closePath(); ctx.fill(); }
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(u.letter, cx, cy + 1); ctx.textBaseline = 'alphabetic';

    // HP pips
    const pw = Math.min(5, 26 / u.maxHp), total = pw * u.maxHp, x0 = cx - total / 2, y0 = fy * TS + 1;
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(x0 - 1, y0 - 1, total + 2, 5);
    for (let i = 0; i < u.maxHp; i++) {
      ctx.fillStyle = i < u.hp ? (u.team === 'player' ? '#5fe07a' : '#ff6464') : '#333';
      ctx.fillRect(x0 + i * pw, y0, pw - 1, 3);
    }
    // AP pips
    if (u.team === 'player' && showAp) {
      for (let i = 0; i < 2; i++) {
        ctx.fillStyle = i < u.ap ? '#ffd84a' : 'rgba(255,255,255,0.15)';
        ctx.beginPath(); ctx.arc(cx - 4 + i * 8, (fy + 1) * TS - 3, 2.5, 0, 7); ctx.fill();
      }
    }
    if (u.overwatch) R.label('OW', cx + 12, fy * TS + 10, '#000', u.team === 'player' ? '#ffd84a' : '#ff9f80', 9);
    if (u.suppressedBy) R.label('SUP', cx - 11, fy * TS + 10, '#000', '#ffb347', 9);
  },

  // Evac zone, black box, charges, carrier marker.
  drawObjective(m, now) {
    const ctx = R.ctx, o = m.obj;
    if (!o) return;
    if (o.type === 'retrieve' || o.type === 'rescue') {
      ctx.fillStyle = 'rgba(80,220,120,0.13)';
      ctx.fillRect(0, 0, EVAC_COLS * TS, H * TS);
      ctx.strokeStyle = 'rgba(80,220,120,0.6)'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.moveTo(EVAC_COLS * TS, 0); ctx.lineTo(EVAC_COLS * TS, H * TS); ctx.stroke(); ctx.setLineDash([]);
      R.label('EVAC', EVAC_COLS * TS / 2, 14, '#08210f', '#5fe07a', 10);
    }
    const pulse = 0.5 + 0.5 * Math.sin(now / 250);
    if (o.type === 'retrieve' && o.item) {
      const [x, y] = o.item;
      ctx.fillStyle = `rgba(255,216,74,${0.25 + 0.25 * pulse})`; ctx.fillRect(x * TS + 2, y * TS + 2, TS - 4, TS - 4);
      ctx.fillStyle = '#1a1a1a'; ctx.fillRect(x * TS + 9, y * TS + 10, 14, 12);
      ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = 2; ctx.strokeRect(x * TS + 9, y * TS + 10, 14, 12);
    }
    if (o.type === 'retrieve' && o.carrier) {
      const c = m.units.find(u => u.id === o.carrier);
      if (c && c.alive) R.label('BOX', (c.x + 0.5) * TS, (c.y + 1) * TS + 4, '#000', '#ffd84a', 9);
    }
    if (o.type === 'disarm') for (const d of o.devices) {
      const cx = (d.x + 0.5) * TS, cy = (d.y + 0.5) * TS;
      if (d.done) { ctx.fillStyle = 'rgba(95,224,122,0.5)'; ctx.beginPath(); ctx.arc(cx, cy, 7, 0, 7); ctx.fill(); continue; }
      ctx.fillStyle = `rgba(255,60,40,${0.3 + 0.4 * pulse})`; ctx.beginPath(); ctx.arc(cx, cy, 12, 0, 7); ctx.fill();
      ctx.fillStyle = '#2a0a08'; ctx.fillRect(cx - 6, cy - 5, 12, 10);
      ctx.fillStyle = '#ff5030'; ctx.fillRect(cx - 2, cy - 2, 4, 4);
    }
  },

  // Marked mortar zones: always shown (the strike is telegraphed).
  drawStrikes(m, now) {
    const ctx = R.ctx, pulse = 0.5 + 0.5 * Math.sin(now / 180);
    for (const st of m.strikes || []) {
      for (const [tx, ty] of grenadeArea(st.x, st.y).tiles) {
        ctx.fillStyle = `rgba(255,40,30,${0.18 + 0.2 * pulse})`; ctx.fillRect(tx * TS + 1, ty * TS + 1, TS - 2, TS - 2);
      }
      ctx.strokeStyle = '#ff4030'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
      ctx.strokeRect((st.x - 1) * TS + 1, (st.y - 1) * TS + 1, 3 * TS - 2, 3 * TS - 2); ctx.setLineDash([]);
      R.label('MORTAR', (st.x + 0.5) * TS, (st.y - 1) * TS - 2, '#fff', '#a02020', 9);
    }
  },

  // Throw range ring + blast area under the cursor, with expected damage on units.
  drawGrenadePreview(m, u) {
    const ctx = R.ctx;
    ctx.strokeStyle = 'rgba(255,179,71,0.5)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.arc((u.x + 0.5) * TS, (u.y + 0.5) * TS, GRENADE_RANGE * TS, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
    if (!G.hover) return;
    const { x, y } = G.hover, bad = grenadeBlock(u, x, y);
    const { tiles, hit } = grenadeArea(x, y);
    for (const [tx, ty] of tiles) {
      ctx.fillStyle = bad ? 'rgba(150,150,150,0.18)' : 'rgba(255,120,40,0.30)';
      ctx.fillRect(tx * TS + 1, ty * TS + 1, TS - 2, TS - 2);
      if (!bad && m.tiles[Board.idx(tx, ty)] === T.LOW) {
        ctx.strokeStyle = '#ff7a3d'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(tx * TS + 8, ty * TS + 8); ctx.lineTo(tx * TS + TS - 8, ty * TS + TS - 8);
        ctx.moveTo(tx * TS + TS - 8, ty * TS + 8); ctx.lineTo(tx * TS + 8, ty * TS + TS - 8); ctx.stroke();
      }
    }
    if (bad) return;
    const gd = u.grenadeDmg || GRENADE_DMG;
    for (const h of hit) if (isVisible(h))
      R.label(`-${gd[0]}~${gd[1]}`, (h.x + 0.5) * TS, h.y * TS - 6, '#000', h.team === 'player' ? '#ff6b6b' : '#ffb347', 10);
  },

  label(text, x, y, fg, bg, size = 12) {
    const ctx = R.ctx;
    y = Math.max(size, y); // keep labels for top-row units on the canvas
    ctx.font = `bold ${size}px system-ui, sans-serif`; ctx.textAlign = 'center';
    const w = ctx.measureText(text).width + 8;
    ctx.fillStyle = bg; ctx.fillRect(x - w / 2, y - size + 1, w, size + 4);
    ctx.fillStyle = fg; ctx.fillText(text, x, y + 1);
  },
};

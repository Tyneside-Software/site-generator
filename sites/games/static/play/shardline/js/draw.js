function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function strokePath(ctx, path) {
  ctx.beginPath();
  const first = path.waypoints[0];
  ctx.moveTo(first[0], first[1]);
  for (let i = 1; i < path.waypoints.length; i++) ctx.lineTo(path.waypoints[i][0], path.waypoints[i][1]);
}

function drawGround(ctx) {
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, FIELD.w, FIELD.h);
  ctx.strokeStyle = "rgba(57, 255, 20, 0.07)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = FIELD.cell; x < FIELD.w; x += FIELD.cell) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, FIELD.h);
  }
  for (let y = FIELD.cell; y < FIELD.h; y += FIELD.cell) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(FIELD.w, y + 0.5);
  }
  ctx.stroke();
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = "rgba(57, 255, 20, " + (0.12 + hash(i, 13) * 0.35) + ")";
    ctx.fillRect(hash(i, 11) * FIELD.w, hash(i, 12) * FIELD.h, 2, 2);
  }
}

function drawPond(ctx, pond) {
  ctx.save();
  ctx.translate(pond.x, pond.y);
  ctx.scale(1, pond.ry / pond.rx);
  const g = ctx.createRadialGradient(-12, -14, 8, 0, 0, pond.rx);
  g.addColorStop(0, "#083848");
  g.addColorStop(0.55, "#031018");
  g.addColorStop(1, "#000");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, pond.rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(pond.x, pond.y);
  ctx.strokeStyle = "rgba(92, 225, 255, 0.55)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(-16, -8, 28, 10, -0.4, 0.2, 2.4);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(18, 10, 22, 8, 0.3, 0.4, 2.6);
  ctx.stroke();
  ctx.fillStyle = "#0a3a28";
  ctx.beginPath();
  ctx.ellipse(-30, 8, 11, 5, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStones(ctx, spot) {
  const rocks = [
    [-16, 6, 16],
    [8, -4, 13],
    [2, 12, 9],
  ];
  for (const rock of rocks) {
    ctx.fillStyle = "#07080c";
    ctx.strokeStyle = "#7a9a7a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(spot.x + rock[0], spot.y + rock[1], rock[2], rock[2] * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawShrine(ctx, spot) {
  ctx.strokeStyle = "rgba(57, 255, 20, 0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(spot.x, spot.y + 16, 26, 8, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#031208";
  ctx.strokeStyle = "#39ff14";
  roundRect(ctx, spot.x - 16, spot.y - 6, 12, 24, 2);
  ctx.fill();
  ctx.stroke();
  roundRect(ctx, spot.x + 4, spot.y - 10, 12, 28, 2);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(spot.x, spot.y - 6, 16, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = "#ff9f1c";
  ctx.beginPath();
  ctx.arc(spot.x, spot.y + 2, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawRoad(ctx, game) {
  const ink = FIELD.pathClear * 2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(57, 255, 20, 0.45)";
  ctx.lineWidth = ink;
  strokePath(ctx, game.path);
  ctx.stroke();
  ctx.strokeStyle = "#050805";
  ctx.lineWidth = Math.max(8, ink - 10);
  strokePath(ctx, game.path);
  ctx.stroke();
  ctx.strokeStyle = "rgba(57, 255, 20, 0.28)";
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 16]);
  strokePath(ctx, game.path);
  ctx.stroke();
  ctx.setLineDash([]);

  let gateAt = game.path.length;
  for (let d = game.path.length; d >= 0; d -= 6) {
    const probe = pointAt(game.path, d);
    if (probe.x >= 36 && probe.x <= FIELD.w - 36 && probe.y >= 36 && probe.y <= FIELD.h - 36) {
      gateAt = d;
      break;
    }
  }
  const end = pointAt(game.path, gateAt);
  const back = pointAt(game.path, Math.max(0, gateAt - 28));
  const px = -end.dy;
  const py = end.dx;
  ctx.strokeStyle = "#39ff14";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(back.x + px * 30, back.y + py * 30);
  ctx.lineTo(back.x - px * 30, back.y - py * 30);
  ctx.stroke();
  ctx.strokeStyle = "#ff4d6d";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(end.x - end.dx * 14 + px * 18, end.y - end.dy * 14 + py * 18);
  ctx.lineTo(end.x - end.dx * 14 - px * 18, end.y - end.dy * 14 - py * 18);
  ctx.stroke();

  const start = pointAt(game.path, Math.min(48, game.path.length * 0.08));
  ctx.fillStyle = "#39ff14";
  ctx.font = "12px 'Courier New', Courier, monospace";
  const label = (game.roadName || "Road").toUpperCase();
  const lx = Math.max(8, Math.min(FIELD.w - ctx.measureText(label).width - 8, start.x + 12));
  const ly = Math.max(16, Math.min(FIELD.h - 8, start.y - 32));
  ctx.fillText(label, lx, ly);
}

function drawRange(ctx, x, y, range, ok) {
  ctx.beginPath();
  ctx.arc(x, y, range, 0, Math.PI * 2);
  ctx.fillStyle = ok ? "rgba(57, 255, 20, 0.08)" : "rgba(255, 77, 109, 0.1)";
  ctx.fill();
  ctx.strokeStyle = ok ? "#39ff14" : "#ff4d6d";
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawQuill(ctx, tower, stats) {
  ctx.fillStyle = "#39ff14";
  roundRect(ctx, tower.x - 4, tower.y - 16, 8, 26, 2);
  ctx.fill();
  ctx.fillStyle = "#b8ffb8";
  ctx.beginPath();
  ctx.moveTo(tower.x, tower.y - 28);
  ctx.lineTo(tower.x + 7, tower.y - 8);
  ctx.lineTo(tower.x, tower.y - 12);
  ctx.lineTo(tower.x - 7, tower.y - 8);
  ctx.closePath();
  ctx.fill();
  if (stats.bolts > 1) {
    ctx.fillStyle = "#7a9a7a";
    ctx.beginPath();
    ctx.moveTo(tower.x + 8, tower.y - 24);
    ctx.lineTo(tower.x + 14, tower.y - 8);
    ctx.lineTo(tower.x + 6, tower.y - 10);
    ctx.closePath();
    ctx.fill();
  }
  if (stats.damage > 1 || stats.thick > 1) {
    ctx.strokeStyle = "#ffe14a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tower.x, tower.y - 28);
    ctx.lineTo(tower.x, tower.y - 36);
    ctx.stroke();
  }
}

function drawKiln(ctx, tower, stats, now) {
  ctx.fillStyle = "#3a2208";
  ctx.strokeStyle = "#ff9f1c";
  ctx.lineWidth = 2;
  roundRect(ctx, tower.x - 14, tower.y - 8, 28, 18, 4);
  ctx.fill();
  ctx.stroke();
  const wide = Math.max(0, (stats.splash || 70) - 70);
  const pot = 12 + wide / 16;
  ctx.fillStyle = "#ff9f1c";
  ctx.beginPath();
  ctx.arc(tower.x, tower.y - 6, pot, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = "#1a1008";
  roundRect(ctx, tower.x + pot * 0.5, tower.y - 10 - pot, 6, pot + 2, 1);
  ctx.fill();
  const hot = now - tower.fired < 0.18;
  ctx.fillStyle = hot ? "#ffe14a" : "#ff6a00";
  ctx.beginPath();
  ctx.ellipse(tower.x - 2, tower.y, 6 + wide / 22, 5 + wide / 28, 0, 0, Math.PI * 2);
  ctx.fill();
  if (wide > 0) {
    ctx.strokeStyle = "rgba(255, 225, 74, 0.9)";
    ctx.lineWidth = 1.5 + wide / 80;
    ctx.stroke();
  }
}

function drawPrism(ctx, tower, stats, now) {
  const spin = now * 0.8;
  ctx.save();
  ctx.translate(tower.x, tower.y - 4);
  ctx.rotate(Math.sin(spin) * 0.15);
  ctx.fillStyle = "#101018";
  ctx.beginPath();
  ctx.moveTo(-12, 12);
  ctx.lineTo(12, 12);
  ctx.lineTo(8, 4);
  ctx.lineTo(-8, 4);
  ctx.closePath();
  ctx.fill();
  const g = ctx.createLinearGradient(-10, -18, 10, 14);
  g.addColorStop(0, "#f4fff8");
  g.addColorStop(0.45, "#c084fc");
  g.addColorStop(1, "#5ce1ff");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(11, 8);
  ctx.lineTo(-11, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  if (stats.reveal) {
    ctx.strokeStyle = "rgba(192, 132, 252, 0.95)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(tower.x, tower.y - 6, 18 + Math.sin(now * 3) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawBriarField(ctx, x, y, range, now, hot, bad) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, range, 0, Math.PI * 2);
  ctx.fillStyle = bad ? "rgba(255, 77, 109, 0.07)" : hot ? "rgba(57, 255, 20, 0.07)" : "rgba(57, 255, 20, 0.03)";
  ctx.fill();
  ctx.lineWidth = 1.25;
  ctx.setLineDash([10, 12]);
  ctx.lineDashOffset = -now * 16;
  ctx.strokeStyle = bad ? "rgba(255, 77, 109, 0.65)" : hot ? "rgba(184, 255, 184, 0.45)" : "rgba(57, 255, 20, 0.28)";
  ctx.stroke();
  ctx.setLineDash([]);
  if (!bad) {
    ctx.strokeStyle = "rgba(57, 255, 20, 0.18)";
    ctx.lineWidth = 1;
    ctx.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      const a = now * 0.3 + (i * Math.PI * 2) / 3;
      const reach = range * 0.58;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * range * 0.16, y + Math.sin(a) * range * 0.16);
      ctx.quadraticCurveTo(
        x + Math.cos(a + 0.45) * reach * 0.55,
        y + Math.sin(a + 0.45) * reach * 0.55,
        x + Math.cos(a) * reach,
        y + Math.sin(a) * reach
      );
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawBriarLashes(ctx, game) {
  for (const tower of game.towers) {
    if (tower.kind !== "briar") continue;
    const age = game.time - tower.fired;
    if (age < 0 || age >= 0.24) continue;
    const stats = statsFor(tower);
    const alpha = 1 - age / 0.24;
    for (const enemy of game.enemies) {
      if (!enemy.alive) continue;
      if (Math.hypot(enemy.x - tower.x, enemy.y - tower.y) > stats.range + enemy.radius * 0.25) continue;
      ctx.strokeStyle = "rgba(184, 255, 184, " + (alpha * 0.45) + ")";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(tower.x, tower.y);
      ctx.lineTo(enemy.x, enemy.y);
      ctx.stroke();
    }
  }
}

function drawSnare(ctx, enemy, x, y, now) {
  const rooted = now < enemy.rootUntil;
  const slowed = now < enemy.slowUntil;
  if (!rooted && !slowed) return;
  ctx.save();
  ctx.strokeStyle = rooted ? "rgba(255, 225, 74, 0.8)" : "rgba(57, 255, 20, 0.45)";
  ctx.lineWidth = rooted ? 2 : 1.25;
  ctx.beginPath();
  ctx.arc(x, y, enemy.radius + 4, 0, Math.PI * 2);
  ctx.stroke();
  if (rooted) {
    ctx.beginPath();
    ctx.moveTo(x - 4, y - enemy.radius - 12);
    ctx.lineTo(x - 4, y + enemy.radius);
    ctx.moveTo(x + 5, y - enemy.radius - 8);
    ctx.lineTo(x + 5, y + enemy.radius - 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBriarTethers(ctx, game) {
  ctx.save();
  ctx.lineCap = "round";
  for (const enemy of game.enemies) {
    if (!enemy.alive || game.time >= enemy.slowUntil) continue;
    let best = null;
    let bestD = Infinity;
    for (const tower of game.towers) {
      if (tower.kind !== "briar") continue;
      const reach = statsFor(tower).range + enemy.radius;
      const d = Math.hypot(enemy.x - tower.x, enemy.y - tower.y);
      if (d <= reach && d < bestD) {
        best = tower;
        bestD = d;
      }
    }
    if (!best) continue;
    ctx.strokeStyle = game.time < enemy.rootUntil ? "rgba(255, 225, 74, 0.45)" : "rgba(184, 255, 184, 0.28)";
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.lineDashOffset = -game.time * 28;
    ctx.beginPath();
    ctx.moveTo(best.x, best.y);
    ctx.lineTo(enemy.x, enemy.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

function drawHive(ctx, tower, stats, now) {
  ctx.save();
  ctx.translate(tower.x, tower.y);
  ctx.fillStyle = "#071018";
  ctx.strokeStyle = "#5ce1ff";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 6;
    const px = Math.cos(a) * 13;
    const py = Math.sin(a) * 13;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#5ce1ff";
  ctx.beginPath();
  ctx.arc(0, 0, 3.2 + Math.sin((now || 0) * 4 + tower.id) * 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (!tower.drones) drawDroneBody(ctx, tower.x, tower.y - 22, 1, 0);
}

function drawDroneBody(ctx, x, y, fx, fy) {
  const ang = Math.hypot(fx, fy) > 0.01 ? Math.atan2(fy, fx) : 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = "#041018";
  ctx.strokeStyle = "#5ce1ff";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(8, 0);
  ctx.lineTo(-6, 4.5);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-6, -4.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawDrones(ctx, game) {
  for (const tower of game.towers) {
    if (tower.kind !== "hive" || !tower.drones) continue;
    for (const drone of tower.drones) drawDroneBody(ctx, drone.x, drone.y, drone.fx, drone.fy);
  }
}

function drawBriar(ctx, tower, stats, now) {
  const sway = Math.sin((now || 0) * 3 + tower.id) * 0.12;
  ctx.save();
  ctx.translate(tower.x, tower.y);
  ctx.rotate(sway);
  ctx.strokeStyle = stats.damageType === "blast" ? "#ffe14a" : "#b8ffb8";
  ctx.lineWidth = 2.5;
  ctx.lineCap = "round";
  for (let i = 0; i < 7; i++) {
    const a = hash(tower.id, i) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(Math.cos(a) * 8, Math.sin(a) * 6, Math.cos(a) * 15, Math.sin(a) * 13);
    ctx.stroke();
  }
  ctx.fillStyle = "#39ff14";
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function laserMuzzle(tower, enemy) {
  const originY = tower.y - 4;
  if (!enemy) return { x: tower.x, y: originY - 16, ang: -Math.PI / 2 };
  const ang = Math.atan2(enemy.y - originY, enemy.x - tower.x);
  return {
    x: tower.x + Math.cos(ang) * 16,
    y: originY + Math.sin(ang) * 16,
    ang: ang,
  };
}

function laserTarget(game, tower) {
  if (!game || !tower.lockId || !game.enemies) return null;
  return game.enemies.find((enemy) => enemy.id === tower.lockId && enemy.alive) || null;
}

function drawLaser(ctx, tower, game) {
  const enemy = laserTarget(game, tower);
  const muzzle = laserMuzzle(tower, enemy);
  ctx.save();
  ctx.translate(tower.x, tower.y - 4);
  ctx.fillStyle = "#14080c";
  ctx.beginPath();
  ctx.moveTo(-13, 14);
  ctx.lineTo(13, 14);
  ctx.lineTo(8, 5);
  ctx.lineTo(-8, 5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#3a1818";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.rotate(muzzle.ang);
  ctx.fillStyle = "#2a1014";
  ctx.fillRect(2, -3.2, 14, 6.4);
  ctx.fillStyle = "#ff5a3c";
  ctx.beginPath();
  ctx.arc(16, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff4e6";
  ctx.beginPath();
  ctx.arc(16, 0, 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLaserBeams(ctx, game) {
  for (const tower of game.towers) {
    if (tower.kind !== "laser") continue;
    const enemy = laserTarget(game, tower);
    if (!enemy) continue;
    const muzzle = laserMuzzle(tower, enemy);
    const pulse = 0.72 + Math.sin(game.time * 16 + tower.id) * 0.28;
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(255, 70, 48, " + (0.28 * pulse) + ")";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(muzzle.x, muzzle.y);
    ctx.lineTo(enemy.x, enemy.y);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255, 90, 60, " + (0.95 * pulse) + ")";
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.strokeStyle = "rgba(255, 244, 230, 0.95)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
}

function drawTower(ctx, game, tower) {
  const stats = statsFor(tower);
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.beginPath();
  ctx.ellipse(tower.x, tower.y + 12, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (tower.kind === "quill") drawQuill(ctx, tower, stats);
  else if (tower.kind === "kiln") drawKiln(ctx, tower, stats, game.time);
  else if (tower.kind === "prism") drawPrism(ctx, tower, stats, game.time);
  else if (tower.kind === "hive") drawHive(ctx, tower, stats, game.time);
  else if (tower.kind === "laser") drawLaser(ctx, tower, game);
  else drawBriar(ctx, tower, stats, game.time);

  const rank = tower.rankA + tower.rankB;
  for (let i = 0; i < rank; i++) {
    ctx.fillStyle = "#39ff14";
    ctx.fillRect(tower.x - 8 + i * 7, tower.y + 16, 5, 3);
  }
  if (game.selected === tower.id) {
    ctx.strokeStyle = "#39ff14";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(tower.x - 18, tower.y - 36, 36, 56);
  }
}

function coreColor(enemy) {
  if (!enemy.childTypes.length) return "#ffffff";
  return ENEMIES[enemy.childTypes[0]].color;
}

function drawCairn(ctx, enemy, x, y) {
  ctx.fillStyle = "#6a3d22";
  ctx.beginPath();
  ctx.ellipse(x, y + 6, enemy.radius * 1.15, enemy.radius * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = enemy.color;
  ctx.beginPath();
  ctx.ellipse(x - 8, y - 2, enemy.radius * 0.72, enemy.radius * 0.48, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x + 10, y - 4, enemy.radius * 0.55, enemy.radius * 0.4, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f0c48a";
  ctx.beginPath();
  ctx.ellipse(x, y - 10, enemy.radius * 0.42, enemy.radius * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#3a2012";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - 6, y - 8);
  ctx.lineTo(x + 2, y + 6);
  ctx.moveTo(x + 8, y - 6);
  ctx.lineTo(x + 4, y + 8);
  ctx.stroke();
}

function drawPyre(ctx, enemy, x, y, now) {
  const flicker = 2 + Math.sin(now * 9 + enemy.id) * 2;
  ctx.fillStyle = "#7a240c";
  ctx.beginPath();
  ctx.ellipse(x, y + 8, enemy.radius * 0.7, enemy.radius * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = enemy.color;
  ctx.beginPath();
  ctx.moveTo(x, y - enemy.radius - flicker);
  ctx.lineTo(x + enemy.radius * 0.7, y + 8);
  ctx.lineTo(x - enemy.radius * 0.7, y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffb15a";
  ctx.beginPath();
  ctx.moveTo(x, y - enemy.radius * 0.55 - flicker);
  ctx.lineTo(x + 6, y + 6);
  ctx.lineTo(x - 6, y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffe14a";
  ctx.beginPath();
  ctx.arc(x, y + 2, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawPillar(ctx, enemy, x, y) {
  const h = enemy.radius * 2.4;
  const w = enemy.radius * 0.7;
  const g = ctx.createLinearGradient(x, y - h, x, y + enemy.radius);
  g.addColorStop(0, "#e8f4ff");
  g.addColorStop(0.45, enemy.color);
  g.addColorStop(1, "#243044");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.lineTo(x + w, y - h + 10);
  ctx.lineTo(x + w * 0.8, y + enemy.radius);
  ctx.lineTo(x - w * 0.8, y + enemy.radius);
  ctx.lineTo(x - w, y - h + 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#d5e6f5";
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawCrag(ctx, enemy, x, y) {
  ctx.fillStyle = "#3e4a3c";
  ctx.beginPath();
  ctx.ellipse(x, y + enemy.radius * 0.35, enemy.radius * 1.15, enemy.radius * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = enemy.color;
  ctx.beginPath();
  ctx.ellipse(x - enemy.radius * 0.32, y, enemy.radius * 0.52, enemy.radius * 0.38, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x + enemy.radius * 0.38, y + 2, enemy.radius * 0.46, enemy.radius * 0.34, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#d5e2c4";
  ctx.beginPath();
  ctx.ellipse(x, y - enemy.radius * 0.32, enemy.radius * 0.4, enemy.radius * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#243026";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - 6, y - enemy.radius * 0.15);
  ctx.lineTo(x + 2, y + enemy.radius * 0.22);
  ctx.moveTo(x + 10, y - 2);
  ctx.lineTo(x + 4, y + enemy.radius * 0.28);
  ctx.stroke();
}

function drawGyre(ctx, enemy, x, y, now) {
  const spin = now * 1.5 + enemy.id;
  ctx.lineCap = "round";
  ctx.strokeStyle = enemy.color;
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  for (let i = 0; i < 32; i++) {
    const t = i / 31;
    const a = spin + t * Math.PI * 4.4;
    const rad = enemy.radius * (0.16 + t * 0.98);
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad * 0.7;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.strokeStyle = "#ff6a3d";
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const a = -spin * 1.4 + t * Math.PI * 2.8;
    const rad = enemy.radius * (0.12 + t * 0.42);
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad * 0.7;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.fillStyle = "#c9d4ff";
  ctx.beginPath();
  ctx.arc(x, y, enemy.radius * 0.16, 0, Math.PI * 2);
  ctx.fill();
}

function drawCoil(ctx, enemy, x, y, now) {
  ctx.strokeStyle = enemy.color;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  const spin = now * 2.4 + enemy.id;
  for (let i = 0; i < 20; i++) {
    const t = i / 19;
    const a = spin + t * Math.PI * 3.4;
    const rad = enemy.radius * (0.22 + t * 0.9);
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad * 0.7;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.fillStyle = "#ffb15a";
  ctx.beginPath();
  ctx.arc(x, y, enemy.radius * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffe14a";
  ctx.beginPath();
  ctx.arc(x, y, 3.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawObelisk(ctx, enemy, x, y) {
  const h = enemy.radius * 2.8;
  const w = enemy.radius * 0.82;
  const g = ctx.createLinearGradient(x, y - h, x, y + enemy.radius);
  g.addColorStop(0, "#fff6d8");
  g.addColorStop(0.42, enemy.color);
  g.addColorStop(1, "#5a4630");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.lineTo(x + w, y - h + 14);
  ctx.lineTo(x + w * 0.92, y + enemy.radius);
  ctx.lineTo(x - w * 0.92, y + enemy.radius);
  ctx.lineTo(x - w, y - h + 14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#fff1c2";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#7a5a32";
  ctx.fillRect(x - w * 1.2, y + enemy.radius - 3, w * 2.4, 6);
}

function drawGloam(ctx, enemy, x, y, now) {
  const r = enemy.radius;
  const glow = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
  glow.addColorStop(0, "#e8fff8");
  glow.addColorStop(0.45, enemy.color);
  glow.addColorStop(1, "#1a4a48");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.ellipse(x, y + 2, r * 0.82, r * 0.95, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#d8fff6";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = "rgba(232, 255, 248, 0.85)";
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.42, y - r * 0.7);
  ctx.lineTo(x - r * 0.42, y + r * 0.75);
  ctx.moveTo(x, y - r * 0.9);
  ctx.lineTo(x, y + r * 0.9);
  ctx.moveTo(x + r * 0.42, y - r * 0.7);
  ctx.lineTo(x + r * 0.42, y + r * 0.75);
  ctx.stroke();
  ctx.fillStyle = "#143834";
  ctx.fillRect(x - r * 0.28, y - r * 1.15, r * 0.56, r * 0.28);
  const pulse = 3 + Math.sin(now * 4 + enemy.id) * 1.2;
  ctx.fillStyle = "#f4fff8";
  ctx.beginPath();
  ctx.arc(x, y + 2, pulse, 0, Math.PI * 2);
  ctx.fill();
}

function drawHearth(ctx, enemy, x, y) {
  const r = enemy.radius;
  ctx.fillStyle = "#3a221c";
  ctx.beginPath();
  ctx.moveTo(x - r * 1.05, y + r * 0.55);
  ctx.lineTo(x - r * 0.85, y - r * 0.45);
  ctx.lineTo(x + r * 0.85, y - r * 0.45);
  ctx.lineTo(x + r * 1.05, y + r * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#e7b089";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = "rgba(231, 176, 137, 0.45)";
  ctx.beginPath();
  ctx.moveTo(x - r * 0.7, y - r * 0.1);
  ctx.lineTo(x + r * 0.7, y - r * 0.1);
  ctx.moveTo(x - r * 0.55, y + r * 0.18);
  ctx.lineTo(x + r * 0.55, y + r * 0.18);
  ctx.stroke();
  const mouth = ctx.createRadialGradient(x, y + r * 0.15, 2, x, y + r * 0.15, r * 0.45);
  mouth.addColorStop(0, "#ffe14a");
  mouth.addColorStop(0.55, "#ff5a1f");
  mouth.addColorStop(1, "#3a120c");
  ctx.fillStyle = mouth;
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.12, r * 0.42, r * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2a1612";
  ctx.fillRect(x - r * 0.72, y + r * 0.48, r * 0.22, r * 0.28);
  ctx.fillRect(x + r * 0.5, y + r * 0.48, r * 0.22, r * 0.28);
}

function drawSliver(ctx, game, enemy, x, y) {
  const ahead = pointAt(game.path, Math.min(game.path.length, enemy.dist + 28));
  const back = pointAt(game.path, Math.max(0, enemy.dist - 10));
  const ang = Math.atan2(ahead.y - back.y, ahead.x - back.x);
  const r = enemy.radius;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  const g = ctx.createLinearGradient(-r * 1.8, 0, r * 1.8, 0);
  g.addColorStop(0, "#f4fffc");
  g.addColorStop(0.45, enemy.color);
  g.addColorStop(1, "#6ec8c0");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(r * 2.1, 0);
  ctx.lineTo(r * 0.15, r * 0.55);
  ctx.lineTo(-r * 1.5, 0);
  ctx.lineTo(r * 0.15, -r * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1.25;
  ctx.stroke();
  ctx.restore();
}

function drawCoffer(ctx, enemy, x, y) {
  const r = enemy.radius;
  ctx.fillStyle = "#6a4a28";
  ctx.fillRect(x - r, y - r * 0.55, r * 2, r * 1.15);
  ctx.fillStyle = enemy.color;
  ctx.fillRect(x - r * 0.92, y - r * 0.48, r * 1.84, r * 0.95);
  ctx.strokeStyle = "#ffe7b0";
  ctx.lineWidth = 2;
  ctx.strokeRect(x - r * 0.92, y - r * 0.48, r * 1.84, r * 0.95);
  ctx.beginPath();
  ctx.moveTo(x - r * 0.92, y - r * 0.05);
  ctx.lineTo(x + r * 0.92, y - r * 0.05);
  ctx.stroke();
  ctx.fillStyle = "#fff1c2";
  ctx.beginPath();
  ctx.moveTo(x, y - r * 0.22);
  ctx.lineTo(x + r * 0.16, y);
  ctx.lineTo(x, y + r * 0.28);
  ctx.lineTo(x - r * 0.16, y);
  ctx.closePath();
  ctx.fill();
}

function drawBrick(ctx, enemy, x, y) {
  const r = enemy.radius;
  ctx.fillStyle = "#6b3024";
  ctx.beginPath();
  ctx.moveTo(x - r, y + r * 0.15);
  ctx.lineTo(x - r * 0.55, y - r * 0.85);
  ctx.lineTo(x + r * 0.15, y - r);
  ctx.lineTo(x + r, y - r * 0.2);
  ctx.lineTo(x + r * 0.72, y + r * 0.7);
  ctx.lineTo(x - r * 0.2, y + r * 0.9);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#c46a48";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = "#9a4530";
  ctx.fillRect(x - r * 0.35, y - r * 0.35, r * 0.7, r * 0.28);
  ctx.fillRect(x - r * 0.15, y + r * 0.08, r * 0.62, r * 0.26);
  ctx.strokeStyle = "#241c18";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.45, y - r * 0.05);
  ctx.lineTo(x + r * 0.1, y + r * 0.22);
  ctx.lineTo(x + r * 0.55, y - r * 0.08);
  ctx.stroke();
}

function drawClamp(ctx, enemy, x, y) {
  const r = enemy.radius;
  ctx.fillStyle = "#2a211c";
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.22, r, r * 0.48, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = enemy.color;
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.16, r * 0.86, r * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
  const marks = [-0.42, 0, 0.42];
  for (let i = 0; i < marks.length; i++) {
    const bx = x + r * marks[i];
    const bw = r * 0.28;
    const bh = r * (i === 1 ? 0.72 : 0.5);
    const top = y - bh * 0.35;
    ctx.fillStyle = i === 1 ? "#c45a3a" : "#9a4530";
    ctx.fillRect(bx - bw / 2, top, bw, bh);
    ctx.strokeStyle = "#3a2218";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(bx - bw / 2, top, bw, bh);
  }
  ctx.strokeStyle = "#1c1612";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.6, y + r * 0.28);
  ctx.lineTo(x - r * 0.05, y + r * 0.12);
  ctx.lineTo(x + r * 0.48, y + r * 0.32);
  ctx.stroke();
}

function drawBonfire(ctx, enemy, x, y, now) {
  const flicker = 3 + Math.sin(now * 8 + enemy.id) * 3;
  const r = enemy.radius;
  ctx.fillStyle = "#7a240c";
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.35, r * 0.95, r * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = enemy.color;
  ctx.beginPath();
  ctx.moveTo(x, y - r * 1.15 - flicker);
  ctx.lineTo(x + r * 0.85, y + r * 0.38);
  ctx.lineTo(x - r * 0.85, y + r * 0.38);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffb15a";
  ctx.beginPath();
  ctx.moveTo(x, y - r * 0.62 - flicker * 0.6);
  ctx.lineTo(x + r * 0.38, y + r * 0.22);
  ctx.lineTo(x - r * 0.38, y + r * 0.22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffe14a";
  ctx.beginPath();
  ctx.arc(x, y + r * 0.05, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
}

function drawInferno(ctx, enemy, x, y, now) {
  const r = enemy.radius;
  const flicker = 2 + Math.sin(now * 7 + enemy.id) * 2;
  ctx.fillStyle = "#4a120c";
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.28, r, r * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
  const tongues = [-0.38, 0, 0.38];
  for (let i = 0; i < tongues.length; i++) {
    const tx = x + r * tongues[i];
    const tall = i === 1 ? 1.05 : 0.72;
    const wide = i === 1 ? 0.32 : 0.24;
    ctx.fillStyle = i === 1 ? "#ff2e1a" : "#ff5a1f";
    ctx.beginPath();
    ctx.moveTo(tx, y - r * tall - flicker);
    ctx.lineTo(tx + r * wide, y + r * 0.28);
    ctx.lineTo(tx - r * wide, y + r * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = i === 1 ? "#ffe14a" : "#ffb15a";
    ctx.beginPath();
    ctx.moveTo(tx, y - r * tall * 0.45 - flicker * 0.4);
    ctx.lineTo(tx + r * wide * 0.4, y + r * 0.12);
    ctx.lineTo(tx - r * wide * 0.4, y + r * 0.12);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBarrow(ctx, enemy, x, y) {
  const r = enemy.radius;
  ctx.fillStyle = "#2e2a3c";
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.28, r, r * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = enemy.color;
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.2, r * 0.88, r * 0.44, 0, 0, Math.PI * 2);
  ctx.fill();
  const stones = [-0.4, 0, 0.4];
  for (let i = 0; i < stones.length; i++) {
    const sx = x + r * stones[i];
    const top = y - r * (i === 1 ? 0.95 : 0.62);
    ctx.fillStyle = i === 1 ? "#efe6ff" : "#b388ff";
    ctx.beginPath();
    ctx.moveTo(sx, top);
    ctx.lineTo(sx + r * 0.14, y + r * 0.08);
    ctx.lineTo(sx - r * 0.14, y + r * 0.08);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = "#1c1824";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.62, y + r * 0.34);
  ctx.lineTo(x - r * 0.05, y + r * 0.16);
  ctx.lineTo(x + r * 0.5, y + r * 0.38);
  ctx.stroke();
}

function drawHenge(ctx, enemy, x, y) {
  const r = enemy.radius;
  ctx.fillStyle = "#3a4150";
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.32, r, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = enemy.color;
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.26, r * 0.86, r * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  const stones = [-0.62, -0.36, -0.12, 0.12, 0.36, 0.58, 0];
  for (let i = 0; i < stones.length; i++) {
    const sx = x + r * stones[i];
    const tall = i === 6 ? 0.95 : 0.42 + (i % 3) * 0.12;
    const top = y - r * tall;
    const w = r * (i === 6 ? 0.16 : 0.11);
    ctx.fillStyle = i % 2 === 0 ? "#c5cedb" : enemy.color;
    ctx.fillRect(sx - w / 2, top, w, y + r * 0.08 - top);
  }
  ctx.strokeStyle = "#1c2128";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.7, y + r * 0.38);
  ctx.lineTo(x - r * 0.08, y + r * 0.18);
  ctx.lineTo(x + r * 0.55, y + r * 0.4);
  ctx.stroke();
}

function drawMaelstrom(ctx, enemy, x, y, now) {
  const spin = (now || 0) * 1.1 + enemy.id;
  const arms = [
    { color: enemy.color, turn: 1, width: 6 },
    { color: "#3d5cff", turn: -1.35, width: 4 },
    { color: "#9eb6ff", turn: 1.7, width: 2.5 },
  ];
  ctx.lineCap = "round";
  for (let arm = 0; arm < arms.length; arm++) {
    const spec = arms[arm];
    ctx.strokeStyle = spec.color;
    ctx.lineWidth = spec.width;
    ctx.beginPath();
    for (let i = 0; i < 28; i++) {
      const t = i / 27;
      const a = spin * spec.turn + t * Math.PI * 3.6;
      const rad = enemy.radius * (0.08 + t * 0.92);
      const px = x + Math.cos(a) * rad;
      const py = y + Math.sin(a) * rad * 0.72;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.fillStyle = "#ff6a3d";
  ctx.beginPath();
  ctx.arc(x, y, enemy.radius * 0.12, 0, Math.PI * 2);
  ctx.fill();
}

function drawCaldera(ctx, enemy, x, y, now) {
  const r = enemy.radius;
  const flicker = 2 + Math.sin((now || 0) * 6 + enemy.id) * 2;
  ctx.fillStyle = "#2a0c08";
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.12, r, r * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = enemy.color;
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.16, r * 0.78, r * 0.48, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ff2e1a";
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.18, r * 0.42, r * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffe14a";
  ctx.beginPath();
  ctx.arc(x, y + r * 0.16 - flicker * 0.2, r * 0.1 + flicker * 0.15, 0, Math.PI * 2);
  ctx.fill();
}

function drawKeep(ctx, enemy, x, y) {
  const r = enemy.radius;
  ctx.fillStyle = enemy.color;
  ctx.fillRect(x - r * 0.72, y - r * 0.15, r * 1.44, r * 0.95);
  ctx.fillStyle = "#3f322c";
  ctx.fillRect(x - r * 0.16, y + r * 0.22, r * 0.32, r * 0.58);
  ctx.fillStyle = "#6a5344";
  for (let i = 0; i < 5; i++) {
    const w = r * 0.2;
    ctx.fillRect(x - r * 0.78 + i * r * 0.32, y - r * 0.48, w, r * 0.36);
  }
  ctx.strokeStyle = "#6a5344";
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x - r * 0.72, y - r * 0.15, r * 1.44, r * 0.95);
}

function drawVeil(ctx, enemy, x, y, now) {
  const r = enemy.radius;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin((now || 0) * 1.3 + enemy.id) * 0.06);
  ctx.fillStyle = "#3a2468";
  ctx.beginPath();
  ctx.arc(0, 2, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = enemy.color;
  ctx.beginPath();
  ctx.arc(-r * 0.16, -r * 0.06, r * 0.72, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#d8ccff";
  ctx.beginPath();
  ctx.arc(r * 0.14, r * 0.02, r * 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#f4f0ff";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-r * 0.34, -r * 0.08);
  ctx.quadraticCurveTo(0, r * 0.16, r * 0.4, r * 0.02);
  ctx.stroke();
  ctx.strokeStyle = "rgba(244, 240, 255, 0.55)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.86, 0.4, 2.2);
  ctx.stroke();
  ctx.restore();
}

function drawEnemy(ctx, game, enemy) {
  const heavy = enemy.type === "monolith" || enemy.type === "crag" || enemy.type === "obelisk" || enemy.type === "hearth" || enemy.type === "coffer" || enemy.type === "barrow" || enemy.type === "henge" || enemy.type === "clamp" || enemy.type === "keep" || enemy.type === "inferno" || enemy.type === "caldera" || enemy.type === "gyre" || enemy.type === "maelstrom";
  const bob = heavy ? 0 : Math.sin(game.time * 5 + enemy.id) * 1.2;
  const x = enemy.x;
  const y = enemy.y + bob;
  const revealed = enemy.revealedUntil > game.time;
  ctx.save();
  if (enemy.camo && !revealed) ctx.globalAlpha = 0.45;
  ctx.fillStyle = "rgba(0,0,0,0.2)";
  ctx.beginPath();
  ctx.ellipse(x, y + enemy.radius * 0.75, enemy.radius * 0.8, enemy.radius * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();

  if (enemy.type === "plate") {
    ctx.fillStyle = "#9aa4ae";
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * 2 * i) / 8 - Math.PI / 8;
      const px = x + Math.cos(a) * (enemy.radius + 2);
      const py = y + Math.sin(a) * (enemy.radius + 2);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else if (enemy.type === "clinker") {
    ctx.fillStyle = "#4e3d34";
    ctx.beginPath();
    ctx.moveTo(x - enemy.radius, y + 2);
    ctx.lineTo(x - enemy.radius * 0.35, y - enemy.radius);
    ctx.lineTo(x + enemy.radius * 0.55, y - enemy.radius * 0.65);
    ctx.lineTo(x + enemy.radius, y + enemy.radius * 0.2);
    ctx.lineTo(x + enemy.radius * 0.3, y + enemy.radius * 0.85);
    ctx.lineTo(x - enemy.radius * 0.55, y + enemy.radius * 0.65);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#8d7360";
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.strokeStyle = "#241c18";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - enemy.radius * 0.4, y - enemy.radius * 0.1);
    ctx.lineTo(x + enemy.radius * 0.05, y + enemy.radius * 0.2);
    ctx.lineTo(x + enemy.radius * 0.48, y - enemy.radius * 0.02);
    ctx.stroke();
  } else if (enemy.type === "bulwark") {
    ctx.fillStyle = enemy.color;
    ctx.beginPath();
    ctx.moveTo(x, y - enemy.radius - 3);
    ctx.lineTo(x + enemy.radius + 2, y - 2);
    ctx.lineTo(x + enemy.radius - 1, y + enemy.radius);
    ctx.lineTo(x - enemy.radius + 1, y + enemy.radius);
    ctx.lineTo(x - enemy.radius - 2, y - 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#d5dee6";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#c5ced6";
    ctx.fillRect(x - 3, y - enemy.radius + 2, 6, enemy.radius * 1.2);
  } else if (enemy.type === "geode") {
    ctx.fillStyle = enemy.color;
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (Math.PI * 2 * i) / 7 - Math.PI / 2;
      const rad = enemy.radius + (i % 2 === 0 ? 2 : -1);
      const px = x + Math.cos(a) * rad;
      const py = y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else if (enemy.type === "spire") {
    const g = ctx.createLinearGradient(x, y - 20, x, y + 16);
    g.addColorStop(0, "#f4e9ff");
    g.addColorStop(0.5, enemy.color);
    g.addColorStop(1, "#241430");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, y - 22);
    ctx.lineTo(x + 12, y + 4);
    ctx.lineTo(x + 6, y + 16);
    ctx.lineTo(x - 7, y + 14);
    ctx.lineTo(x - 14, y + 2);
    ctx.closePath();
    ctx.fill();
  } else if (enemy.type === "cairn") {
    drawCairn(ctx, enemy, x, y);
  } else if (enemy.type === "pyre") {
    drawPyre(ctx, enemy, x, y, game.time);
  } else if (enemy.type === "pillar") {
    drawPillar(ctx, enemy, x, y);
  } else if (enemy.type === "crag") {
    drawCrag(ctx, enemy, x, y);
  } else if (enemy.type === "coil") {
    drawCoil(ctx, enemy, x, y, game.time);
  } else if (enemy.type === "gyre") {
    drawGyre(ctx, enemy, x, y, game.time);
  } else if (enemy.type === "maelstrom") {
    drawMaelstrom(ctx, enemy, x, y, game.time);
  } else if (enemy.type === "obelisk") {
    drawObelisk(ctx, enemy, x, y);
  } else if (enemy.type === "gloam") {
    drawGloam(ctx, enemy, x, y, game.time);
  } else if (enemy.type === "hearth") {
    drawHearth(ctx, enemy, x, y);
  } else if (enemy.type === "sliver") {
    drawSliver(ctx, game, enemy, x, y);
  } else if (enemy.type === "coffer") {
    drawCoffer(ctx, enemy, x, y);
  } else if (enemy.type === "barrow") {
    drawBarrow(ctx, enemy, x, y);
  } else if (enemy.type === "henge") {
    drawHenge(ctx, enemy, x, y);
  } else if (enemy.type === "brick") {
    drawBrick(ctx, enemy, x, y);
  } else if (enemy.type === "clamp") {
    drawClamp(ctx, enemy, x, y);
  } else if (enemy.type === "keep") {
    drawKeep(ctx, enemy, x, y);
  } else if (enemy.type === "bonfire") {
    drawBonfire(ctx, enemy, x, y, game.time);
  } else if (enemy.type === "inferno") {
    drawInferno(ctx, enemy, x, y, game.time);
  } else if (enemy.type === "caldera") {
    drawCaldera(ctx, enemy, x, y, game.time);
  } else if (enemy.type === "veil") {
    drawVeil(ctx, enemy, x, y, game.time);
  } else if (enemy.type === "monolith") {
    const g = ctx.createLinearGradient(x, y - 30, x, y + 24);
    g.addColorStop(0, "#f4e9ff");
    g.addColorStop(0.45, enemy.color);
    g.addColorStop(1, "#1a1030");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, y - 32);
    ctx.lineTo(x + 20, y + 8);
    ctx.lineTo(x + 10, y + 22);
    ctx.lineTo(x - 12, y + 20);
    ctx.lineTo(x - 22, y + 4);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = enemy.color;
    ctx.beginPath();
    ctx.arc(x, y, enemy.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  if (enemy.type !== "monolith" && enemy.type !== "cairn" && enemy.type !== "pyre" && enemy.type !== "pillar" && enemy.type !== "crag" && enemy.type !== "coil" && enemy.type !== "gyre" && enemy.type !== "maelstrom" && enemy.type !== "obelisk" && enemy.type !== "gloam" && enemy.type !== "hearth" && enemy.type !== "sliver" && enemy.type !== "coffer" && enemy.type !== "clinker" && enemy.type !== "barrow" && enemy.type !== "henge" && enemy.type !== "brick" && enemy.type !== "clamp" && enemy.type !== "keep" && enemy.type !== "bonfire" && enemy.type !== "inferno" && enemy.type !== "caldera" && enemy.type !== "veil") {
    ctx.fillStyle = coreColor(enemy);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(3, enemy.radius * 0.42), 0, Math.PI * 2);
    ctx.fill();
  }

  if (enemy.camo) {
    ctx.strokeStyle = revealed ? "#39ff14" : "rgba(57, 255, 20, 0.55)";
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, enemy.radius + 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  drawSnare(ctx, enemy, x, y, game.time);

  if (enemy.hpMax > 1) {
    const w = enemy.radius >= 22 || enemy.type === "bulwark" || enemy.type === "sliver" ? 36 : 20;
    const ratio = Math.max(0, enemy.hp / enemy.hpMax);
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fillRect(x - w / 2, y - enemy.radius - 10, w, 4);
    ctx.fillStyle = ratio < 0.35 ? "#ff4d6d" : "#39ff14";
    ctx.fillRect(x - w / 2, y - enemy.radius - 10, w * ratio, 4);
  }
  ctx.restore();
}

function drawShots(ctx, game) {
  for (const shot of game.shots) {
    if (shot.kind === "bolt") {
      ctx.strokeStyle = "#b8ffb8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(shot.x, shot.y);
      const len = Math.hypot(shot.vx, shot.vy) || 1;
      ctx.lineTo(shot.x - (shot.vx / len) * 10, shot.y - (shot.vy / len) * 10);
      ctx.stroke();
      continue;
    }
    if (game.time < shot.born) continue;
    const p = Math.min(1, (game.time - shot.born) / shot.dur);
    const x = shot.x + (shot.tx - shot.x) * p;
    const y = shot.y + (shot.ty - shot.y) * p - Math.sin(p * Math.PI) * shot.arc;
    const splash = shot.splash || 70;
    const body = 3.2 + splash / 42;
    ctx.fillStyle = "#ffe14a";
    ctx.beginPath();
    ctx.arc(x, y, body, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ff9f1c";
    ctx.beginPath();
    ctx.arc(x, y, body * 0.62, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const beam of game.beams) {
    const alpha = Math.max(0, beam.life / beam.max);
    if (beam.ring) {
      const grown = beam.ring * (0.72 + 0.28 * (1 - alpha));
      ctx.strokeStyle = "rgba(255, 212, 90, " + alpha + ")";
      ctx.lineWidth = Math.max(2, Math.min(5, beam.ring / 40));
      ctx.beginPath();
      ctx.arc(beam.x1, beam.y1, grown, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "rgba(255, 140, 40, " + alpha * 0.18 + ")";
      ctx.fill();
      continue;
    }
    ctx.strokeStyle = "rgba(215, 198, 255, " + alpha + ")";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(beam.x1, beam.y1);
    ctx.lineTo(beam.x2, beam.y2);
    ctx.stroke();
  }
}

function draw(ctx, game, view) {
  ctx.clearRect(0, 0, FIELD.w, FIELD.h);
  ctx.save();
  if (game.shake > 0.25) {
    const j = game.shake;
    const frame = Math.floor(game.time * 60);
    ctx.translate((hash(frame, 3) - 0.5) * j * 2.2, (hash(frame, 4) - 0.5) * j * 2.2);
  }

  drawGround(ctx);
  for (const scenery of game.scenery || []) {
    if (scenery.kind === "pond") drawPond(ctx, scenery);
    else if (scenery.kind === "stones") drawStones(ctx, scenery);
    else if (scenery.kind === "shrine") drawShrine(ctx, scenery);
  }
  drawRoad(ctx, game);

  for (const tower of game.towers) {
    if (tower.kind !== "briar") continue;
    const stats = statsFor(tower);
    drawBriarField(ctx, tower.x, tower.y, stats.range, game.time, game.time - tower.fired < 0.24, false);
  }

  if (view.ghost) {
    const at = cellCenter(view.ghost.c, view.ghost.r);
    const spec = TOWERS[view.ghost.kind];
    if (view.ghost.kind === "briar") drawBriarField(ctx, at.x, at.y, spec.range, game.time, false, !view.ghost.ok);
    else drawRange(ctx, at.x, at.y, spec.range, view.ghost.ok);
  }
  if (game.selected) {
    const tower = towerById(game, game.selected);
    if (tower && tower.kind !== "briar") drawRange(ctx, tower.x, tower.y, statsFor(tower).range, true);
  }

  if (view.ghost) {
    const at = cellCenter(view.ghost.c, view.ghost.r);
    ctx.globalAlpha = 0.55;
    drawTower(ctx, game, {
      id: -1,
      kind: view.ghost.kind,
      x: at.x,
      y: at.y,
      rankA: 0,
      rankB: 0,
      fired: -10,
    });
    ctx.globalAlpha = 1;
    if (!view.ghost.ok) {
      ctx.strokeStyle = "#ff4d6d";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(at.x - 10, at.y - 10);
      ctx.lineTo(at.x + 10, at.y + 10);
      ctx.moveTo(at.x + 10, at.y - 10);
      ctx.lineTo(at.x - 10, at.y + 10);
      ctx.stroke();
    }
  }

  for (const tower of game.towers) drawTower(ctx, game, tower);

  const ordered = game.enemies.filter((e) => e.alive).sort((a, b) => a.dist - b.dist);
  for (const enemy of ordered) drawEnemy(ctx, game, enemy);
  drawDrones(ctx, game);
  drawBriarTethers(ctx, game);
  drawBriarLashes(ctx, game);
  drawShots(ctx, game);
  drawLaserBeams(ctx, game);

  for (const particle of game.particles) {
    ctx.globalAlpha = Math.max(0, particle.life / particle.max);
    ctx.fillStyle = particle.color;
    ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
    ctx.globalAlpha = 1;
  }
  ctx.font = "12px 'Courier New', Courier, monospace";
  for (const item of game.floaters) {
    ctx.globalAlpha = Math.max(0, item.life);
    ctx.fillStyle = item.color;
    ctx.fillText(item.text, item.x, item.y);
    ctx.globalAlpha = 1;
  }

  if (game.banner.text && game.time < game.banner.until) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.88)";
    ctx.strokeStyle = "#39ff14";
    ctx.lineWidth = 2;
    roundRect(ctx, FIELD.w / 2 - 110, 16, 220, 36, 4);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.fillStyle = "#39ff14";
    ctx.font = "18px 'Courier New', Courier, monospace";
    ctx.textAlign = "center";
    ctx.shadowColor = "#39ff14";
    ctx.shadowBlur = 10;
    ctx.fillText(game.banner.text, FIELD.w / 2, 40);
    ctx.restore();
  }

  ctx.restore();
}

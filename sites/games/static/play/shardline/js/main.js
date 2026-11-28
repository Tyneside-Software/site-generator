const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");
const overlay = document.getElementById("overlay");
const cardTitle = document.getElementById("card-title");
const cardLede = document.getElementById("card-lede");
const cardList = document.getElementById("card-list");
const playButton = document.getElementById("play");
const restartButton = document.getElementById("restart");
const chooseButton = document.getElementById("choose");
const watchButton = document.getElementById("watch");
const roadsBox = document.getElementById("roads");
const titleList = document.getElementById("card-list").innerHTML;
const live = document.getElementById("live");

let game = createGame();
let audio = createAudio();
let running = false;
let autoplay = false;
let autoAt = 0;
let autoNote = "";
let announced = "";
let inspectSig = "";
let sendHtml = "";
let autoHtml = "";
let codexHeld = false;
const view = { ghost: null, mx: 0, my: 0 };

const els = {
  wave: document.getElementById("wave"),
  roadName: document.getElementById("road-name"),
  lives: document.getElementById("lives"),
  gold: document.getElementById("gold"),
  livesStat: document.getElementById("lives-stat"),
  send: document.getElementById("send"),
  speed: document.getElementById("speed"),
  pause: document.getElementById("pause"),
  mute: document.getElementById("mute"),
  auto: document.getElementById("auto"),
  hint: document.getElementById("hint"),
  shop: document.getElementById("shop"),
  inspect: document.getElementById("inspect"),
  roster: document.getElementById("roster"),
  mobs: document.getElementById("mobs"),
  mobsNote: document.getElementById("mobs-note"),
  codex: document.getElementById("codex"),
  codexNote: document.getElementById("codex-note"),
  codexGrid: document.getElementById("codex-grid"),
  place: document.getElementById("place-card"),
  placeName: document.getElementById("place-name"),
  placeBlurb: document.getElementById("place-blurb"),
  placeFacts: document.getElementById("place-facts"),
};

// Largest 3:2 board that fits a slot. Game coordinates stay in FIELD space.
function sizeToFit(maxW, maxH) {
  const ratio = FIELD.w / FIELD.h;
  let width = Math.max(0, maxW);
  let height = width / ratio;
  if (height > maxH) {
    height = Math.max(0, maxH);
    width = height * ratio;
  }
  return { width: Math.floor(width), height: Math.floor(height) };
}

function viewportSize() {
  const vv = window.visualViewport;
  return {
    w: Math.round(vv ? vv.width : document.documentElement.clientWidth),
    h: Math.round(vv ? vv.height : document.documentElement.clientHeight),
  };
}

function fit() {
  const vp = viewportSize();
  const bar = document.querySelector(".back-bar").offsetHeight || 42;
  document.documentElement.style.setProperty("--bar", bar + "px");

  // Shell inset 8px, gap 8px, canvas border 3px. Matched in css/game.css.
  // The road picker hides the shop, so the map uses the whole window.
  const inset = 8;
  const gap = 8;
  const frame = 6;
  const picking = overlay.classList.contains("picking") && !overlay.hidden;
  const panel = picking ? 0 : Math.round(Math.min(340, Math.max(260, vp.w * 0.18)));
  const dock = sizeToFit(
    vp.w - panel - inset * 2 - (picking ? 0 : gap) - frame,
    vp.h - bar - inset * 2 - frame
  );
  const strip = Math.round(Math.min(360, Math.max(200, vp.h * 0.34)));
  const stack = sizeToFit(
    vp.w - inset * 2 - frame,
    vp.h - bar - inset * 2 - gap - strip - frame
  );
  const dockOk = dock.width >= 480 && dock.height >= 280;
  const useDock = dockOk && dock.width * dock.height >= stack.width * stack.height;
  const board = useDock ? dock : stack;

  document.documentElement.dataset.layout = useDock ? "dock" : "stack";
  const stage = document.getElementById("stage");
  if (useDock) {
    document.documentElement.style.setProperty("--panel", panel + "px");
    stage.style.height = "";
  } else {
    stage.style.height = (board.height + frame) + "px";
  }

  const width = Math.max(1, board.width);
  const height = Math.max(1, board.height);
  canvas.style.width = width + "px";
  canvas.style.height = height + "px";

  let dpr = Math.min(2, window.devicePixelRatio || 1);
  const longest = Math.max(width, height) * dpr;
  if (longest > 3840) dpr *= 3840 / longest;
  const bw = Math.max(1, Math.round(width * dpr));
  const bh = Math.max(1, Math.round(height * dpr));
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
  }
  ctx.setTransform((width / FIELD.w) * dpr, 0, 0, (height / FIELD.h) * dpr, 0, 0);
}

function worldPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * FIELD.w,
    y: ((event.clientY - rect.top) / rect.height) * FIELD.h,
  };
}

function cellAt(point) {
  return {
    c: Math.floor(point.x / FIELD.cell),
    r: Math.floor(point.y / FIELD.cell),
  };
}

function towerAt(point) {
  let found = null;
  let best = 20;
  for (const tower of game.towers) {
    const d = Math.hypot(tower.x - point.x, tower.y - point.y);
    if (d < best) {
      best = d;
      found = tower;
    }
  }
  return found;
}

function buildShop() {
  els.shop.innerHTML = "";
  for (const kind of TOWER_ORDER) {
    const spec = TOWERS[kind];
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tower";
    button.dataset.kind = kind;
    button.title = spec.role;
    button.innerHTML =
      '<span class="gem" style="color:' + gemColor(kind) + '">' + spec.name.slice(0, 1) + "</span>" +
      "<span><b>" + spec.name + "</b><small>" + spec.role + "</small></span>" +
      '<span class="price">' + spec.cost + "</span>";
    button.addEventListener("click", () => chooseTower(kind));
    els.shop.appendChild(button);
  }
}

function gemColor(kind) {
  if (kind === "quill") return "#39ff14";
  if (kind === "kiln") return "#ff9f1c";
  if (kind === "prism") return "#c084fc";
  if (kind === "hive") return "#5ce1ff";
  if (kind === "laser") return "#ff5a3c";
  return "#b8ffb8";
}

function chooseTower(kind) {
  if (autoplay || !running || !buildingOpen(game)) return;
  game.selected = null;
  view.ghost = view.ghost && view.ghost.kind === kind ? null : { kind, c: 0, r: 0, ok: false };
  sync();
}

function renderRoster() {
  const index = game.phase === "combat" ? -1 : game.wave;
  const bits = [];
  if (game.phase === "combat") {
    const counts = {};
    for (const enemy of game.enemies) {
      if (!enemy.alive) continue;
      counts[enemy.type] = (counts[enemy.type] || 0) + 1;
    }
    for (const type of Object.keys(counts)) {
      bits.push('<i style="background:' + ENEMIES[type].color + '"></i>' + counts[type] + " " + pretty(type));
    }
    if (bits.length) els.roster.innerHTML = bits.join("");
    else els.roster.textContent = game.queue.length ? "The next file is on its way." : "The road is clear for a moment.";
    return;
  }
  const roster = waveRoster(index);
  if (!roster.length) {
    els.roster.textContent = "";
    return;
  }
  els.roster.innerHTML = roster.map((entry) =>
    '<i style="background:' + ENEMIES[entry.type].color + '"></i>' + entry.count + " " + pretty(entry.type)
  ).join("");
}

function pretty(type) {
  return type.charAt(0).toUpperCase() + type.slice(1);
}

function mobFacts(type) {
  const def = ENEMIES[type];
  const bits = [def.hp + " hp", "speed " + def.speed];
  if (def.immune.indexOf("pierce") !== -1) bits.push("shrugs off a quill");
  if (def.immune.indexOf("blast") !== -1) bits.push("shrugs off a kiln");
  if (def.camo) bits.push("hides");
  if (!def.children.length) bits.push("nothing inside");
  else {
    const tally = {};
    const order = [];
    for (const child of def.children) {
      if (!tally[child]) {
        tally[child] = 0;
        order.push(child);
      }
      tally[child] += 1;
    }
    const shed = order.map((child) => {
      const n = tally[child];
      const name = pretty(child);
      return n + " " + (n === 1 ? name : name + "s");
    }).join(", ");
    bits.push("breaks into " + shed);
  }
  return bits.join(" · ");
}

function paintMob(canvas, type) {
  const def = ENEMIES[type];
  const size = 180;
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext("2d");
  g.clearRect(0, 0, size, size);
  const enemy = {
    id: 0,
    type: type,
    x: size / 2,
    y: size / 2 + 8,
    radius: def.radius,
    color: def.color,
    hp: def.hp,
    hpMax: def.hp,
    camo: def.camo,
    revealedUntil: 1,
    alive: true,
    dist: Math.min(game.path.length * 0.35, 480),
    childTypes: def.children,
    rootUntil: 0,
    slowUntil: 0,
  };
  drawEnemy(g, { time: 0, path: game.path }, enemy);
}

function renderCodex() {
  const types = seenTypes(game);
  els.codexNote.textContent = types.length
    ? "Bodies that have walked this road. Hit points are the base. A late wave can send the same body thicker."
    : "Nothing has walked this road yet.";
  els.codexGrid.innerHTML = "";
  for (const type of types) {
    const card = document.createElement("article");
    card.className = "mob";
    card.dataset.type = type;
    const portrait = document.createElement("canvas");
    portrait.className = "mob-pic";
    portrait.width = 180;
    portrait.height = 180;
    portrait.setAttribute("aria-hidden", "true");
    const copy = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = pretty(type);
    const note = document.createElement("p");
    note.textContent = ENEMIES[type].note || "";
    const facts = document.createElement("p");
    facts.className = "mob-facts";
    facts.textContent = mobFacts(type);
    copy.appendChild(title);
    copy.appendChild(note);
    copy.appendChild(facts);
    card.appendChild(portrait);
    card.appendChild(copy);
    els.codexGrid.appendChild(card);
    paintMob(portrait, type);
  }
}

function dismissCodex() {
  els.codex.hidden = true;
  codexHeld = false;
  els.mobs.setAttribute("aria-pressed", "false");
}

function openCodex() {
  if (!running) return;
  if (els.codex.hidden) {
    codexHeld = !game.paused;
    if (codexHeld) game.paused = true;
  }
  renderCodex();
  els.codex.hidden = false;
  els.mobs.setAttribute("aria-pressed", "true");
  sync();
}

function closeCodex() {
  if (els.codex.hidden) return;
  els.codex.hidden = true;
  els.mobs.setAttribute("aria-pressed", "false");
  if (codexHeld) {
    game.paused = false;
    codexHeld = false;
  }
  sync();
}

function sync() {
  const shownWave = game.wave === 0 ? "—" : String(game.wave);
  els.roadName.textContent = game.roadName || "Kiln Road";
  els.wave.textContent = shownWave;
  els.lives.textContent = String(game.lives);
  els.gold.textContent = String(game.gold);
  els.livesStat.classList.toggle("low", game.lives <= 12 && game.lives > 0);
  els.hint.textContent = game.hint || "";
  const seenCount = seenTypes(game).length;
  els.mobsNote.textContent = seenCount === 0 ? "Nothing seen yet." : seenCount === 1 ? "1 body seen on this road." : seenCount + " bodies seen on this road.";
  els.mobs.setAttribute("aria-pressed", els.codex.hidden ? "false" : "true");
  els.speed.textContent = "Speed " + game.speed + "×";
  els.pause.textContent = game.paused ? "Resume" : "Pause";
  els.mute.textContent = audio.muted ? "Sound off" : "Sound on";
  els.auto.setAttribute("aria-pressed", autoplay ? "true" : "false");
  els.auto.dataset.phase = game.phase;
  els.auto.dataset.towers = String(game.towers.length);
  els.auto.dataset.wave = String(game.wave);
  els.auto.dataset.mode = autoplay ? "optimal" : "upgrades";
  if (autoplay) setAutoHtml("<strong>Smart autoplay on</strong><small>" + (autoNote || "Playing the optimal road.") + "</small>");
  else setAutoHtml("<strong>Smart autoplay</strong><small>" + (autoNote || "Upgrades only. You place and send.") + "</small>");
  if (watchButton) watchButton.textContent = "Watch " + (game.roadName || "this road");
  if (!buildingOpen(game)) view.ghost = null;

  let sendLabel = "Send wave 1";
  let sendSub = autoplay ? "Smart autoplay will send." : "Build first. Then the round runs itself.";
  let sendDisabled = !running;
  if (autoplay && (game.phase === "ready" || game.phase === "break")) sendDisabled = true;
  if (game.phase === "break") {
    sendLabel = "Send wave " + (game.wave + 1);
    sendSub = autoplay ? "Smart autoplay will send." : "Spend the gold, then send.";
  } else if (game.phase === "combat") {
    sendLabel = "Wave " + game.wave + " is walking";
    sendSub = "Watch it through.";
    sendDisabled = true;
  } else if (game.phase === "won") {
    sendLabel = game.roadName + " is held";
    sendSub = game.pops + " popped · " + game.leaked + " leaked";
    sendDisabled = true;
  } else if (game.phase === "lost") {
    sendLabel = "The gate broke";
    sendSub = "Fell on wave " + game.wave + ".";
    sendDisabled = true;
  }
  els.send.disabled = sendDisabled;
  setHtml(els.send, "<strong>" + sendLabel + "</strong><small>" + sendSub + "</small>");

  for (const button of els.shop.querySelectorAll(".tower")) {
    const kind = button.dataset.kind;
    const spec = TOWERS[kind];
    button.disabled = autoplay || !running || !buildingOpen(game) || game.gold < spec.cost;
    button.setAttribute("aria-pressed", view.ghost && view.ghost.kind === kind ? "true" : "false");
  }
  renderPlaceCard();
  renderRoster();
  const tower = game.selected ? towerById(game, game.selected) : null;
  const sig = tower ? [tower.id, tower.rankA, tower.rankB, tower.targeting, game.phase, autoplay ? 1 : 0].join(":") : "";
  if (sig !== inspectSig) {
    inspectSig = sig;
    renderInspect();
  }
  updateAfford();

  const news = game.road + ":" + game.phase + ":" + game.wave + ":" + game.lives;
  if (news !== announced) {
    announced = news;
    if (game.phase === "won") live.textContent = game.roadName + " is held.";
    else if (game.phase === "lost") live.textContent = "The gate broke on wave " + game.wave + ".";
    else if (game.phase === "combat") live.textContent = "Wave " + game.wave + ". Watch the road.";
    else if (game.phase === "break") live.textContent = "The road is clear. Build, then send.";
  }
}

function setHtml(el, html) {
  if (sendHtml === html) return;
  sendHtml = html;
  el.innerHTML = html;
}

function setAutoHtml(html) {
  if (autoHtml === html) return;
  autoHtml = html;
  els.auto.innerHTML = html;
}

function setAutoplay(on) {
  autoplay = !!on;
  autoAt = performance.now() + 450;
  autoNote = on ? "Playing the optimal road." : "";
  view.ghost = null;
  if (autoplay && game && game.speed === 1) game.speed = 2;
  sync();
}

function towerSnap() {
  return game.towers.map((tower) => ({
    id: tower.id,
    rankA: tower.rankA,
    rankB: tower.rankB,
    invested: tower.invested,
  }));
}

function noteAutoChange(before) {
  const seen = {};
  for (const row of before) seen[row.id] = row;
  let changed = null;
  for (const tower of game.towers) {
    const prev = seen[tower.id];
    if (!prev || prev.rankA !== tower.rankA || prev.rankB !== tower.rankB || prev.invested !== tower.invested) changed = tower;
  }
  if (!changed) return;
  game.selected = changed.id;
  inspectSig = "";
  const spec = TOWERS[changed.kind];
  const prev = seen[changed.id];
  if (!prev) {
    autoNote = "Placed a " + spec.name + ".";
    return;
  }
  const path = changed.rankA > prev.rankA ? "A" : "B";
  const rank = path === "A" ? changed.rankA : changed.rankB;
  const up = TOWERS[changed.kind].upgrades[path][rank - 1];
  autoNote = (up ? up.name : "A rank") + " on the " + spec.name + ".";
}

function driveAutoplay(now) {
  if (!running || !overlay.hidden) return;
  if (game.paused) {
    autoAt = now + 400;
    return;
  }
  if (!buildingOpen(game)) {
    if (autoplay && game.phase === "combat") autoNote = "Watching the road.";
    return;
  }
  if (now < autoAt) return;
  const before = towerSnap();
  const phase = game.phase;
  const bought = autoplay ? autoAct(game) : autoUpgrade(game);
  if (bought && (autoplay || !view.ghost)) noteAutoChange(before);
  else if (autoplay && game.phase === "combat" && phase !== "combat") autoNote = "Sending the next wave.";
  autoAt = now + 700;
}

function updateAfford() {
  const tower = game.selected ? towerById(game, game.selected) : null;
  if (!tower) return;
  for (const button of els.inspect.querySelectorAll(".path-btn")) {
    const path = button.dataset.path;
    if (!path || button.dataset.locked === "1") continue;
    const rank = path === "A" ? tower.rankA : tower.rankB;
    const spec = TOWERS[tower.kind].upgrades[path][rank];
    if (!spec) continue;
    button.disabled = autoplay || !buildingOpen(game) || game.gold < spec.cost;
  }
}

function renderInspect() {
  const tower = game.selected ? towerById(game, game.selected) : null;
  if (!tower) {
    els.inspect.hidden = true;
    els.inspect.innerHTML = "";
    return;
  }
  const spec = TOWERS[tower.kind];
  const stats = statsFor(tower);
  const chosen = tower.rankA > 0 ? "A" : tower.rankB > 0 ? "B" : "";
  const open = buildingOpen(game);
  els.inspect.hidden = false;
  const hands = open && !autoplay;
  const aims = ["first", "strong", "last", "close"].map((mode) =>
    '<button type="button" class="aim" data-aim="' + mode + '" aria-pressed="' + (tower.targeting === mode ? "true" : "false") + '"' + (hands ? "" : " disabled") + ">" + pretty(mode) + "</button>"
  ).join("");
  els.inspect.innerHTML =
    "<h2>" + spec.name + "</h2>" +
    '<p class="blurb">' + spec.blurb + "</p>" +
    '<p class="keys">' + (autoplay ? "Smart autoplay is running this tower. " : open ? "" : "Locked while the road walks. ") + describeStats(stats) + "</p>" +
    '<div class="aims">' + aims + "</div>" +
    '<div class="paths">' + pathButton(tower, "A", chosen) + pathButton(tower, "B", chosen) + "</div>" +
    '<button type="button" class="sell" id="sell"' + (hands ? "" : " disabled") + ">Sell · " + Math.floor(tower.invested * SELL_RATE) + "</button>";
  els.inspect.querySelector("#sell").addEventListener("click", () => {
    if (autoplay) return;
    sellTower(game, tower.id);
    sync();
  });
  for (const button of els.inspect.querySelectorAll(".aim")) {
    button.addEventListener("click", () => {
      if (autoplay) return;
      setTargeting(game, tower.id, button.dataset.aim);
      sync();
    });
  }
  for (const button of els.inspect.querySelectorAll(".path-btn")) {
    button.addEventListener("click", () => {
      if (autoplay) return;
      upgradeTower(game, tower.id, button.dataset.path);
      sync();
    });
  }
}

function pathButton(tower, path, chosen) {
  const rank = path === "A" ? tower.rankA : tower.rankB;
  const locked = chosen !== "" && chosen !== path;
  const spec = TOWERS[tower.kind].upgrades[path][rank];
  if (locked) {
    return '<button type="button" class="path-btn" data-locked="1" disabled><span><b>Path ' + path + "</b><small>Locked</small></span></button>";
  }
  if (!spec) {
    return '<button type="button" class="path-btn" data-locked="1" disabled><span><b>Path ' + path + "</b><small>Mastered</small></span></button>";
  }
  const afford = game.gold >= spec.cost && !autoplay;
  return '<button type="button" class="path-btn" data-path="' + path + '"' + (afford ? "" : " disabled") + ">" +
    "<span><b>" + spec.name + "</b><small>" + spec.text + "</small></span>" +
    '<span class="price">' + spec.cost + "</span></button>";
}

function renderPlaceCard() {
  const spec = view.ghost ? TOWERS[view.ghost.kind] : null;
  if (!spec) {
    els.place.hidden = true;
    return;
  }
  els.place.hidden = false;
  els.placeName.textContent = spec.name;
  els.placeBlurb.textContent = spec.blurb;
  els.placeFacts.textContent = towerFacts(spec);
}

function seconds(n) {
  return String(Math.round(n * 100) / 100);
}

function towerFacts(spec) {
  const bits = ["Range " + spec.range];
  if (spec.attack === "aura") {
    bits.push("pricks every " + seconds(spec.aura || spec.cooldown) + "s");
    bits.push("moves at " + Math.round(spec.slow * 100) + "% speed");
    bits.push(spec.damage + " " + spec.damageType + " prick");
  } else if (spec.attack === "drone") {
    bits.push("bites every " + seconds(spec.cooldown) + "s");
    bits.push(spec.damage + " " + spec.damageType);
  } else {
    bits.push("every " + seconds(spec.cooldown) + "s");
    bits.push(spec.damage + " " + spec.damageType);
  }
  if (spec.splash) bits.push("splash " + spec.splash);
  if (spec.pierce > 1) bits.push("pierce " + spec.pierce);
  if (spec.drones) bits.push(spec.drones + (spec.drones === 1 ? " drone" : " drones"));
  if (spec.sees) bits.push("sees Glimmer and Veil");
  else bits.push("blind to Glimmer and Veil");
  if (spec.plate > spec.damage) bits.push(spec.plate + " vs Plate and Bulwark");
  if (spec.attack === "laser") bits.push("holds one foe");
  if (spec.attack === "drone") bits.push("will not lock Plate");
  else if (spec.damageType === "pierce") bits.push("shatters on Plate, chips Clinker and Brick");
  else if (spec.damageType === "blast") bits.push("cracks Plate, shatters on Clinker, Brick, and Clamp");
  return bits.join(" · ");
}

function describeStats(stats) {
  const bits = ["range " + Math.round(stats.range)];
  if (stats.attack === "aura") {
    bits.push("pricks every " + seconds(stats.aura) + "s");
    bits.push("moves at " + Math.round(stats.slow * 100) + "% speed");
    bits.push(stats.damage + " " + stats.damageType + " prick");
  } else if (stats.attack === "drone") {
    bits.push("bites every " + seconds(stats.cooldown) + "s");
    bits.push(stats.damage + " " + stats.damageType);
  } else {
    bits.push("every " + seconds(stats.cooldown) + "s");
    bits.push(stats.damage + " " + stats.damageType);
  }
  if (stats.pierce > 1) bits.push("pierce " + stats.pierce);
  if (stats.splash) bits.push("splash " + Math.round(stats.splash));
  if (stats.bombs > 1) bits.push(stats.bombs + " pots");
  if (stats.burn) bits.push("burns for " + seconds(stats.burn) + "s");
  if (stats.sees) bits.push("sees Glimmer and Veil");
  else if (stats.attack !== "beam") bits.push("blind to Glimmer and Veil");
  if (stats.reveal) bits.push("reveals Glimmer and Veil");
  if (stats.plate > stats.damage) bits.push(stats.plate + " vs Plate and Bulwark");
  if (stats.attack === "laser") bits.push("holds one foe");
  if (stats.root) bits.push("pins the strongest for " + seconds(stats.root) + "s");
  if (stats.slowDur > 0.5) bits.push("slow lingers " + seconds(stats.slowDur) + "s");
  if (stats.drones) bits.push(stats.drones + (stats.drones === 1 ? " drone" : " drones"));
  if (stats.bolts > 1) bits.push(stats.bolts + " bolts");
  if (stats.thick > stats.damage) {
    bits.push(stats.thickAt > stats.thick ? stats.thick + " vs a body of " + stats.thickAt + "+" : stats.thick + " vs a thick body");
  }
  return bits.join(" · ");
}

function formatWave(wave) {
  if (!wave) return "";
  return "Wave " + wave;
}

function readMarks() {
  try {
    const raw = localStorage.getItem("shardline-best") || "";
    if (!raw) return {};
    if (raw.trim().charAt(0) === "{") {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    }
    const score = Number(raw);
    if (!score) return {};
    const road = Math.floor(score / 100);
    const wave = score % 100;
    if (wave <= 0) return {};
    return { [road]: wave };
  } catch (err) {
    return {};
  }
}

function showTitle() {
  running = false;
  endShown = false;
  dismissCodex();
  const road = game ? game.road : 0;
  const speed = game ? game.speed : 1;
  game = createGame(road);
  game.speed = speed;
  view.ghost = null;
  inspectSig = "";
  sendHtml = "";
  announced = "";
  overlay.hidden = false;
  overlay.classList.add("picking");
  cardTitle.textContent = "Shardline";
  cardLede.textContent = "Pick a road. Shatter what walks it.";
  cardList.innerHTML = titleList;
  roadsBox.hidden = false;
  renderRoads();
  playButton.hidden = true;
  restartButton.hidden = true;
  chooseButton.hidden = true;
  watchButton.hidden = false;
  sync();
  fit();
}

function renderRoads() {
  const marks = readMarks();
  roadsBox.innerHTML = ROADS.map((road, index) => {
    const mark = formatWave(Number(marks[index] || 0));
    return '<button type="button" class="road-pick" data-road="' + index + '" aria-pressed="' + (index === game.road ? "true" : "false") + '">' +
      "<span><b>" + road.name + "</b><small>" + road.line + "</small></span>" +
      (mark ? '<span class="mark">' + mark + "</span>" : "") +
      "</button>";
  }).join("");
}

function markRoadPressed(index) {
  for (const button of roadsBox.querySelectorAll(".road-pick")) {
    button.setAttribute("aria-pressed", Number(button.dataset.road) === index ? "true" : "false");
  }
}

function previewRoad(index) {
  if (running || !ROADS[index]) return;
  if (index === game.road && game.phase === "ready" && game.wave === 0 && game.towers.length === 0) {
    markRoadPressed(index);
    return;
  }
  const speed = game.speed;
  game = createGame(index);
  game.speed = speed;
  view.ghost = null;
  inspectSig = "";
  sendHtml = "";
  announced = "";
  markRoadPressed(index);
  sync();
}

function showEnd() {
  if (game.phase !== "won" && game.phase !== "lost") return;
  dismissCodex();
  const marks = remember();
  overlay.hidden = false;
  overlay.classList.remove("picking");
  roadsBox.hidden = true;
  const bestLine = "<li>Best on this road: " + (formatWave(Number(marks[game.road] || 0)) || "Wave " + game.wave) + "</li>";
  playButton.hidden = false;
  chooseButton.hidden = false;
  watchButton.hidden = true;
  if (game.phase === "won") {
    cardTitle.textContent = "Held";
    cardLede.textContent = game.roadName + " is quiet.";
    cardList.innerHTML =
      "<li>" + game.pops + " bodies popped</li>" +
      "<li>Life lost along the way: " + game.leaked + "</li>" +
      bestLine;
    playButton.textContent = "Walk it again";
    restartButton.hidden = true;
  } else {
    cardTitle.textContent = "Broken";
    cardLede.textContent = "Wave " + game.wave + " reached the gate. Replay returns to the quiet before it.";
    cardList.innerHTML =
      "<li>Towers, gold, and lives go back to the moment you sent wave " + game.wave + ".</li>" +
      "<li>" + game.pops + " bodies popped before the gate broke</li>" +
      bestLine;
    playButton.textContent = "Replay wave " + game.wave;
    restartButton.hidden = false;
    restartButton.textContent = "Start over";
  }
}

function remember() {
  try {
    const marks = readMarks();
    const waveScore = game.phase === "won" ? WAVES.length : Math.max(0, game.wave);
    const key = String(game.road || 0);
    marks[key] = Math.max(Number(marks[key] || 0), waveScore);
    localStorage.setItem("shardline-best", JSON.stringify(marks));
    return marks;
  } catch (err) {
    return { [game.road]: game.wave };
  }
}

function startGame(index) {
  dismissCodex();
  audio.resume();
  const speed = game.speed;
  const road = Number.isInteger(index) ? index : (game.road || 0);
  game = createGame(road);
  game.speed = speed;
  running = true;
  endShown = false;
  view.ghost = null;
  inspectSig = "";
  sendHtml = "";
  announced = "";
  overlay.hidden = true;
  overlay.classList.remove("picking");
  playButton.hidden = true;
  restartButton.hidden = true;
  chooseButton.hidden = true;
  if (autoplay) autoAt = performance.now() + 450;
  sync();
  fit();
}

function replayWave() {
  if (!restoreWave(game)) {
    startGame();
    return;
  }
  audio.resume();
  running = true;
  view.ghost = null;
  inspectSig = "";
  overlay.hidden = true;
  overlay.classList.remove("picking");
  announced = "";
  restartButton.hidden = true;
  chooseButton.hidden = true;
  if (autoplay) autoAt = performance.now() + 450;
  sync();
  fit();
}

function onPointer(event) {
  const point = worldPoint(event);
  view.mx = point.x;
  view.my = point.y;
  if (!running || !buildingOpen(game)) {
    view.ghost = null;
    return;
  }
  if (!view.ghost) return;
  const cell = cellAt(point);
  view.ghost.c = cell.c;
  view.ghost.r = cell.r;
  const spec = TOWERS[view.ghost.kind];
  view.ghost.ok = canBuild(game, cell.c, cell.r) && game.gold >= spec.cost;
}

function onClick(event) {
  if (!running || game.phase === "won" || game.phase === "lost") return;
  const point = worldPoint(event);
  if (!buildingOpen(game) || autoplay) {
    const tower = towerAt(point);
    game.selected = tower ? tower.id : null;
    view.ghost = null;
    sync();
    return;
  }
  if (view.ghost) {
    const cell = cellAt(point);
    const placed = placeTower(game, view.ghost.kind, cell.c, cell.r);
    if (placed) view.ghost = null;
    sync();
    return;
  }
  const tower = towerAt(point);
  game.selected = tower ? tower.id : null;
  sync();
}

function onKey(event) {
  if (!els.codex.hidden) {
    if (event.key === "Escape") closeCodex();
    return;
  }
  if (event.key === " " && event.target === document.body) event.preventDefault();
  if (event.key === "a" || event.key === "A") {
    if (event.target && event.target.tagName === "INPUT") return;
    if (!running) {
      endShown = false;
      startGame(game.road || 0);
      setAutoplay(true);
      return;
    }
    if (overlay.hidden) setAutoplay(!autoplay);
    return;
  }
  if (!running) return;
  if (event.key === "1") chooseTower("quill");
  else if (event.key === "2") chooseTower("kiln");
  else if (event.key === "3") chooseTower("prism");
  else if (event.key === "4") chooseTower("briar");
  else if (event.key === "5") chooseTower("hive");
  else if (event.key === "6") chooseTower("laser");
  else if (event.key === "Escape") {
    view.ghost = null;
    game.selected = null;
    sync();
  } else if (event.key === " " || event.key === "Enter") {
    if (autoplay) return;
    if (event.target && event.target.tagName === "BUTTON") return;
    callWave(game);
    sync();
  } else if (event.key === "p" || event.key === "P") {
    game.paused = !game.paused;
    sync();
  } else if (event.key === "x" || event.key === "X") {
    cycleSpeed();
    sync();
  } else if ((event.key === "Backspace" || event.key === "Delete") && game.selected && buildingOpen(game)) {
    sellTower(game, game.selected);
    sync();
  }
}

const SPEEDS = [1, 2, 3, 5, 10];

function cycleSpeed() {
  const at = SPEEDS.indexOf(game.speed);
  game.speed = SPEEDS[at < 0 ? 0 : (at + 1) % SPEEDS.length];
}

function drainEvents() {
  for (const event of game.events) audio.play(event);
  game.events.length = 0;
}

let last = performance.now();
let endShown = false;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (running) step(game, dt);
  if (running) driveAutoplay(now);
  draw(ctx, game, view);
  if (running) {
    sync();
    drainEvents();
    if ((game.phase === "won" || game.phase === "lost") && !endShown) {
      endShown = true;
      showEnd();
    }
  }
  requestAnimationFrame(frame);
}

els.send.addEventListener("click", () => {
  if (autoplay) return;
  callWave(game);
  sync();
});
els.auto.addEventListener("click", () => {
  if (!running) {
    endShown = false;
    startGame(game.road || 0);
    setAutoplay(true);
    return;
  }
  setAutoplay(!autoplay);
});
watchButton.addEventListener("click", () => {
  endShown = false;
  startGame(game.road || 0);
  setAutoplay(true);
});
els.speed.addEventListener("click", () => {
  cycleSpeed();
  sync();
});
els.pause.addEventListener("click", () => {
  game.paused = !game.paused;
  sync();
});
els.mute.addEventListener("click", () => {
  audio.toggle();
  sync();
});
els.mobs.addEventListener("click", openCodex);
els.codex.addEventListener("click", (event) => {
  if (event.target === els.codex) closeCodex();
});
document.getElementById("codex-close").addEventListener("click", closeCodex);
playButton.addEventListener("click", () => {
  endShown = false;
  if (game.phase === "lost") replayWave();
  else startGame();
});
restartButton.addEventListener("click", () => {
  endShown = false;
  startGame();
});
chooseButton.addEventListener("click", () => {
  showTitle();
});
roadsBox.addEventListener("click", (event) => {
  const button = event.target.closest(".road-pick");
  if (!button || running) return;
  autoplay = false;
  startGame(Number(button.dataset.road));
});
roadsBox.addEventListener("pointerover", (event) => {
  const button = event.target.closest(".road-pick");
  if (!button) return;
  previewRoad(Number(button.dataset.road));
});
canvas.addEventListener("pointermove", onPointer);
canvas.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  onClick(event);
});
canvas.addEventListener("contextmenu", (event) => {
  event.preventDefault();
  view.ghost = null;
  sync();
});
window.addEventListener("keydown", onKey);
window.addEventListener("resize", fit);
if (window.visualViewport) window.visualViewport.addEventListener("resize", fit);

buildShop();
fit();
showTitle();

const previewParams = new URLSearchParams(location.search);
const preview = previewParams.get("preview");
if (preview === "battle") stageBattle();
else if (preview === "live") stageLive();
else if (preview === "win") stageEnd("won");
else if (preview === "lose") stageEnd("lost");
else if (preview === "place") stagePlace(previewParams.get("tower") || "quill");
else if (preview === "road") stageRoad(Number(previewParams.get("n") || 0));
else if (preview === "snare") stageSnare();
else if (preview === "laser") {
  startGame(0);
  game.gold = 4000;
  const tile = bestTiles(game, TOWERS.laser.range, 1)[0];
  const laser = placeTower(game, "laser", tile.c, tile.r);
  let bestGap = Infinity;
  let dist = 240;
  for (let i = 0; i < game.samples.length; i++) {
    const sample = game.samples[i];
    const gap = Math.hypot(sample.x - laser.x, sample.y - laser.y);
    if (gap < bestGap && sample.x > 40 && sample.x < 900) {
      bestGap = gap;
      dist = i * 12;
    }
  }
  const wall = spawnEnemy(game, "bulwark", dist, 90);
  wall.speed = 0;
  const ahead = spawnEnemy(game, "plate", Math.max(0, dist - 70));
  ahead.speed = 0;
  const veil = spawnEnemy(game, "veil", Math.min(game.path.length - 40, dist + 150));
  veil.speed = 0;
  game.phase = "combat";
  game.wave = 12;
  game.hint = "The beam stays on the Bulwark.";
  for (let i = 0; i < 30; i++) step(game, 1 / 60);
  game.paused = true;
  if (laser) game.selected = laser.id;
  sync();
} else if (preview === "pick") previewRoad(Number(previewParams.get("n") || 0));
else if (preview === "codex") {
  startGame(0);
  if (previewParams.get("fresh") !== "1") {
    ["mote", "plate", "glimmer", "veil", "sliver", "clamp", "bonfire", "inferno"].forEach((type, i) => {
      spawnEnemy(game, type, 80 + i * 70);
    });
  }
  openCodex();
  document.documentElement.dataset.codex = els.codex.hidden ? "closed" : "open";
  document.documentElement.dataset.paused = game.paused ? "yes" : "no";
  document.documentElement.dataset.seen = seenTypes(game).join(",");
} else if (preview === "upgrade") {
  startGame(0);
  const tile = bestTiles(game, TOWERS.quill.range, 1)[0];
  const tower = placeTower(game, "quill", tile.c, tile.r);
  upgradeTower(game, tower.id, "A");
  game.gold = 5000;
  let beatNow = performance.now();
  for (let i = 0; i < 3; i++) {
    beatNow += 800;
    driveAutoplay(beatNow);
  }
  document.documentElement.dataset.mode = autoplay ? "optimal" : "upgrades";
  document.documentElement.dataset.rank = String(tower.rankA);
  document.documentElement.dataset.towers = String(game.towers.length);
  document.documentElement.dataset.phase = game.phase;
  document.documentElement.dataset.sent = els.send.disabled ? "locked" : "open";
  const shopButton = els.shop.querySelector(".tower");
  document.documentElement.dataset.shop = shopButton && shopButton.disabled ? "locked" : "open";
} else if (preview === "auto") {
  startGame(Number(previewParams.get("n") || 0));
  setAutoplay(true);
  const beats = Number(previewParams.get("beats") || 0);
  let beatNow = performance.now();
  for (let i = 0; i < beats; i++) {
    beatNow += 800;
    driveAutoplay(beatNow);
    sync();
  }
  // Fast-forward the watched defence to a wave, for a still of the road.
  const watchWave = Number(previewParams.get("watch") || 0);
  if (watchWave > 0) {
    let guard = 0;
    while (guard < 400000 && !(game.phase === "combat" && game.wave >= watchWave && game.enemies.length > 0)) {
      if (buildingOpen(game)) {
        beatNow += 800;
        driveAutoplay(beatNow);
      }
      step(game, 1 / 60);
      guard += 1;
    }
    const hold = Number(previewParams.get("hold") || 120);
    for (let i = 0; i < hold; i++) step(game, 1 / 60);
    sync();
  }
}

const speedPick = Number(previewParams.get("speed"));
if (SPEEDS.indexOf(speedPick) >= 0) game.speed = speedPick;

fit();
sync();
draw(ctx, game, view);
requestAnimationFrame(frame);

function stageBattle() {
  running = true;
  overlay.hidden = true;
  game.gold = 4000;
  const kinds = ["quill", "kiln", "prism", "briar", "hive", "laser"];
  for (const kind of kinds) {
    const tile = bestTiles(game, TOWERS[kind].range, 1)[0];
    if (tile) placeTower(game, kind, tile.c, tile.r);
  }
  const kiln = game.towers.find((t) => t.kind === "kiln");
  if (kiln) upgradeTower(game, kiln.id, "A");
  const parade = ["mote", "spark", "ember", "flare", "cinder", "plate", "clinker", "brick", "clamp", "keep", "bulwark", "glimmer", "veil", "geode", "spire", "pillar", "monolith", "barrow", "henge", "cairn", "pyre", "bonfire", "inferno", "caldera", "crag", "coil", "gyre", "maelstrom", "obelisk", "gloam", "hearth", "sliver", "coffer"];
  parade.forEach((type, i) => spawnEnemy(game, type, 40 + i * 130));
  game.phase = "combat";
  game.wave = 10;
  game.hint = "Plate shrugs off quills. Clinker and Brick shrug off a kiln. A prism can see Glimmer.";
  game.paused = true;
  const prism = game.towers.find((t) => t.kind === "prism");
  game.selected = prism ? prism.id : game.towers[0].id;
}

function stageRoad(index) {
  const speed = game.speed;
  game = createGame(index);
  game.speed = speed;
  running = true;
  overlay.hidden = true;
}

function stagePlace(kind) {
  running = true;
  overlay.hidden = true;
  if (!TOWERS[kind]) kind = "quill";
  const tile = bestTiles(game, TOWERS[kind].range, 1)[0];
  view.ghost = {
    kind,
    c: tile ? tile.c : 4,
    r: tile ? tile.r : 4,
    ok: !!(tile && canBuild(game, tile.c, tile.r)),
  };
}

function stageSnare() {
  running = true;
  overlay.hidden = true;
  const tile = bestTiles(game, TOWERS.briar.range, 1)[0];
  const tower = tile ? placeTower(game, "briar", tile.c, tile.r) : null;
  game.phase = "combat";
  game.wave = 7;
  game.hint = "Watch the road.";
  if (tower) {
    const spots = [];
    game.samples.forEach((sample, index) => {
      if (Math.hypot(sample.x - tower.x, sample.y - tower.y) < TOWERS.briar.range - 12) spots.push(index * 12);
    });
    const mid = spots[Math.floor(spots.length / 2)] || 200;
    spawnEnemy(game, "plate", mid);
    spawnEnemy(game, "flare", Math.max(0, mid - 46));
    spawnEnemy(game, "cinder", mid + 48);
  }
  for (let i = 0; i < 40; i++) step(game, 1 / 60);
  game.paused = true;
}

function stageLive() {
  running = true;
  overlay.hidden = true;
  for (const kind of ["quill", "quill", "kiln", "prism", "briar"]) {
    const tile = bestTiles(game, TOWERS[kind].range, 1)[0];
    if (tile) placeTower(game, kind, tile.c, tile.r);
  }
  callWave(game);
}

function stageEnd(phase) {
  running = true;
  game.phase = phase;
  game.wave = phase === "won" ? 20 : 7;
  game.pops = phase === "won" ? 480 : 90;
  game.leaked = phase === "won" ? 6 : 50;
  endShown = true;
  showEnd();
}

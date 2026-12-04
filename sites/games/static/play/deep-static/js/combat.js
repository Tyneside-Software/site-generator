// Deep Static — combat engine. Synchronous and DOM-free: the UI animates from FX and the save.
// The combat lives in run.combat:
//   c = { kind, turn, cycles, heat, fw, st, draw, hand, discard, purged, powers, enemies, lastColor, ... }
// Card effects receive a context g (see Ctx below) with g.t (target), g.linked, g.hot and action methods.
const DRONE_DMG = 3, MAX_DRONES = 10, HAND_MAX = 10, BASE_CYCLES = 3, BASE_DRAW = 5, MELT_AT = 10, MELT_DMG = 8;
const newSt = () => ({ exposed: 0, glitched: 0, corrode: 0, boost: 0, spikes: 0, phased: 0, jammed: 0, drones: 0 });

function cardDef(inst) { return CARDS[inst.key]; }
function cardColor(inst) { return inst.color || CARDS[inst.key].c; }

// ---------- Context ----------
class Ctx {
  constructor(run) { this.run = run; this.c = run.combat; this.rng = makeRng(run); this.t = null; this.linked = false; this.hot = false; }
  foes() { return this.c.enemies.filter(e => e.alive); }
  // Player attack. target: enemy | 'all' | 'rand'. fixed: true for effect damage (ignores Boost/Glitched).
  hit(target, base, times = 1, fixed = false) {
    for (let i = 0; i < times; i++) {
      if (this.c.over) return;
      const list = target === 'all' ? this.foes() : target === 'rand' ? [this.rng.pick(this.foes())] : [target];
      for (const e of list) {
        if (!e || !e.alive) continue;
        damageEnemy(this, e, playerDmg(this.c, base, e, fixed), !fixed);
      }
    }
  }
  block(n) {
    n = Math.max(0, Math.floor(n)); if (!n || this.c.over) return;
    this.c.fw += n; FX.push({ k: 'block', who: 'p', n });
    for (const p of this.c.powers) { const h = CARDS[p.key].hooks; if (h && h.blockGain) h.blockGain(this, p, n); }
  }
  draw(n) { drawCards(this, n); }
  cycles(n) { this.c.cycles += n; FX.push({ k: 'text', who: 'p', text: `+${n} CYCLE${n > 1 ? 'S' : ''}`, cls: 'y' }); }
  heal(n) { const r = this.run; const h = Math.min(n, r.maxHp - r.hp); r.hp += h; if (h) FX.push({ k: 'heal', who: 'p', n: h }); }
  loseHp(n) { loseHp(this, n); }
  heat(n) { changeHeat(this, n); }
  reshuffle() { const c = this.c; c.draw.push(...c.discard); c.discard = []; this.rng.shuffle(c.draw); }
  status(target, key, n) {
    if (!n || this.c.over) return;
    if (target === 'self') {
      const s = this.c.st; s[key] = (s[key] || 0) + n;
      if (key === 'drones') { s.drones = Math.min(MAX_DRONES, s.drones); }
      FX.push({ k: 'status', who: 'p', key, n }); return;
    }
    const list = target === 'all' ? this.foes() : [target];
    for (const e of list) {
      if (!e || !e.alive) continue;
      let m = n;
      if (key === 'corrode' && !this.c.bloomUsed && modFlag(this.run, 'bloom')) { m += modFlag(this.run, 'bloom'); this.c.bloomUsed = true; }
      if (key === 'jammed') e.st.jammed = 1; else e.st[key] += m;
      FX.push({ k: 'status', who: e.uid, key, n: m });
    }
  }
  addCard(key, pile, up = false, extra = {}) {
    const c = this.c;
    const inst = Object.assign({ id: ++this.run.uid, key, up, temp: true }, extra);
    if (pile === 'hand' && c.hand.length < HAND_MAX) c.hand.push(inst);
    else if (pile === 'draw') c.draw.splice(this.rng.int(0, c.draw.length), 0, inst);
    else c.discard.push(inst);
  }
}

function playerDmg(c, base, e, fixed) {
  let n = base;
  if (!fixed) { n += c.st.boost; if (c.st.glitched > 0) n = Math.floor(n * 0.75); }
  if (e && e.st.exposed > 0) n = Math.floor(n * 1.5);
  return Math.max(0, n);
}
function enemyDmg(c, e, base, run) {
  let n = base + e.st.boost;
  if (run && run.threat >= 3 && ENEMIES[e.key].boss) n = Math.floor(n * 1.1);
  if (e.st.glitched > 0) n = Math.floor(n * 0.75);
  if (c.st.exposed > 0) n = Math.floor(n * 1.5);
  return Math.max(0, n);
}

function damageEnemy(g, e, n, isAttack) {
  const absorbed = Math.min(e.fw, n);
  e.fw -= absorbed; const rest = n - absorbed;
  e.hp -= rest;
  FX.push({ k: 'dmg', who: e.uid, n: rest, blocked: absorbed });
  if (isAttack && e.st.spikes > 0) loseHp(g, e.st.spikes, true);
  if (e.hp <= 0) killEnemy(g, e);
}
function killEnemy(g, e) {
  if (!e.alive) return;
  e.alive = false; e.hp = 0;
  const run = g.run, c = g.c;
  run.stats.kills++;
  FX.push({ k: 'kill', who: e.uid });
  if (e.stolen) { run.credits += e.stolen; FX.push({ k: 'toast', text: `Recovered ${e.stolen} credits` }); e.stolen = 0; }
  if (ENEMIES[e.key].head) e.reboot = 3;
  for (const k of run.mods) if (MODS[k].enemyDied) MODS[k].enemyDied(g, e);
  checkWin(g);
}
// Damage the player. fromEnemy: an attack (Firewall, Phased and Spikes apply). Otherwise direct Integrity loss.
function hitPlayer(g, e, n) {
  const c = g.c;
  const absorbed = Math.min(c.fw, n);
  c.fw -= absorbed; let rest = n - absorbed;
  if (c.st.phased > 0) rest = 0;
  FX.push({ k: 'dmg', who: 'p', n: rest, blocked: absorbed });
  if (rest) loseHp(g, rest, false, true);
  if (c.st.spikes > 0 && e && e.alive) damageEnemy(g, e, c.st.spikes, false);
}
function loseHp(g, n, show = true, already = false) {
  const run = g.run;
  if (n <= 0) return;
  run.hp -= n;
  if (show && !already) FX.push({ k: 'dmg', who: 'p', n, blocked: 0 });
  if (run.hp <= 0) {
    if (hasMod(run, 'blackbox') && !run.usedBlackbox) {
      run.usedBlackbox = true; run.hp = Math.round(run.maxHp * 0.3);
      run.mods = run.mods.filter(k => k !== 'blackbox');
      FX.push({ k: 'toast', text: 'Black Box: rebooted at 30%!' });
      return;
    }
    run.hp = 0;
    g.c.over = 'defeat';
  }
}
function changeHeat(g, n) {
  const c = g.c;
  if (n < 0) { c.heat = Math.max(0, c.heat + n); return; }
  if (!n) return;
  c.heat += n;
  FX.push({ k: 'heat', n });
  for (const p of c.powers) { const h = CARDS[p.key].hooks; if (h && h.heatGain) h.heatGain(g, p, n); }
  if (c.heat >= MELT_AT && !c.over) meltdown(g);
}
function meltdown(g) {
  const c = g.c, run = g.run;
  c.heat = 0; c.meltdowns = (c.meltdowns || 0) + 1;
  FX.push({ k: 'banner', text: 'MELTDOWN', cls: 'bad' });
  let dmg = MELT_DMG;
  if (c.powers.some(p => CARDS[p.key].flags && CARDS[p.key].flags.noMeltDamage)) dmg = 0;
  if (modFlag(run, 'meltHalf')) dmg = Math.floor(dmg / 2);
  if (dmg) { FX.push({ k: 'dmg', who: 'p', n: dmg, blocked: 0 }); loseHp(g, dmg, false); }
  g.addCard('burnout', 'discard');
  for (const p of c.powers) { const h = CARDS[p.key].hooks; if (h && h.meltdown) h.meltdown(g, p); }
  for (const k of run.mods) if (MODS[k].meltdown) MODS[k].meltdown(g);
}
function hotAt(run, c) {
  let t = 5 - modFlag(run, 'hotDrop');
  for (const p of c.powers) { const d = CARDS[p.key].hotDrop; if (d) t -= d(p.u); }
  return Math.max(1, t);
}
function powerFlag(c, name) { let n = 0; for (const p of c.powers) { const f = CARDS[p.key].flags; if (f && f[name]) n += f[name] === true ? 1 : f[name]; } return n; }
function maxOverclocks(run, c) { return 1 + modFlag(run, 'overclocks') + powerFlag(c, 'overclocks'); }

function drawCards(g, n) {
  const c = g.c;
  for (let i = 0; i < n; i++) {
    if (!c.draw.length) { if (!c.discard.length) return; g.reshuffle(); FX.push({ k: 'shuffle' }); }
    const inst = c.draw.pop();
    if (c.hand.length >= HAND_MAX) c.discard.push(inst); else c.hand.push(inst);
  }
}

// ---------- Setup ----------
function makeEnemy(run, key, slot) {
  const d = ENEMIES[key], rng = makeRng(run);
  let hp = rng.int(d.hp[0], d.hp[1]);
  if (run.threat >= 1 && d.elite) hp = Math.round(hp * 1.15);
  if (run.threat >= 2 && !d.elite && !d.boss) hp = Math.round(hp * 1.1);
  if (run.threat >= 10 && d.boss) hp = Math.round(hp * 1.25);
  const mul = (layerSpec(run).hp || 1) * (campRule(run, 'hp') || 1);
  if (mul !== 1) hp = Math.round(hp * mul);
  const e = { uid: 'e' + (++run.uid), key, name: d.name, hp, maxHp: hp, fw: run.threat >= 9 ? 5 : 0, st: newSt(),
    hist: [], turns: 0, mem: {}, intent: null, alive: true, stolen: 0, slot, reboot: 0 };
  e.st.spikes = d.spikes || 0;
  if (run.threat >= 7 && d.elite) e.st.boost += 2;
  if (d.elite) e.st.boost += campRule(run, 'eliteBoost');
  return e;
}
function startCombat(run, kind, keys) {
  run.combat = {
    kind, turn: 0, cycles: 0, heat: 0, fw: 0, st: newSt(), draw: [], hand: [], discard: [], purged: [], powers: [],
    enemies: [], lastColor: null, overclocks: 0, playedTurn: 0, playedCombat: 0, linksTurn: 0,
    next: { cycles: 0, draw: 0, keepFw: false, fw: 0 }, carry: 0, forceLink: 0, discount: 0, flags: {}, phase: 'player', enemyIdx: 0,
    bloomUsed: false, cheapUsed: {}, over: null, meltdowns: 0,
  };
  run.screen = 'combat';
  const c = run.combat, g = new Ctx(run);
  keys.forEach((k, i) => c.enemies.push(makeEnemy(run, k, i)));
  c.draw = g.rng.shuffle(run.deck.map(x => ({ ...x })));
  for (const k of run.mods) if (MODS[k].combatStart) MODS[k].combatStart(g);
  for (const e of c.enemies) e.intent = ENEMIES[e.key].ai(e, g);
  startTurn(run);
}

// ---------- Player turn ----------
function startTurn(run) {
  const c = run.combat, g = new Ctx(run);
  c.turn++; c.phase = 'player';
  const keep = c.next.keepFw || powerFlag(c, 'keepFw');
  if (!keep) c.fw = Math.min(c.fw, modFlag(run, 'fwKeep'));
  c.st.spikes = 0; c.st.phased = 0;
  c.cycles = BASE_CYCLES + modFlag(run, 'cycles') + c.next.cycles + c.carry;
  c.cycles = Math.max(0, c.cycles);
  const extraDraw = c.next.draw, nextFw = c.next.fw || 0;
  c.next = { cycles: 0, draw: 0, keepFw: false, fw: 0 }; c.carry = 0;
  c.overclocks = 0; c.playedTurn = 0; c.linksTurn = 0; c.lastColor = null; c.discount = 0; c.forceLink = 0;
  drawCards(g, BASE_DRAW + modFlag(run, 'draw') + extraDraw);
  if (nextFw) g.block(nextFw);
  for (const k of run.mods) if (MODS[k].turnStart) MODS[k].turnStart(g);
  for (const p of c.powers) { const h = CARDS[p.key].hooks; if (h && h.turnStart) h.turnStart(g, p); }
}

function cardCost(run, inst) {
  const d = cardDef(inst), c = run.combat;
  if (d.cost < 0) return -1;
  let n = inst.up && d.costUp != null ? d.costUp : d.cost;
  if (c && c.discount) n -= c.discount;
  if (c && modFlag(run, 'cheapFirst') && (d.c === 'P' || d.type === 'ins') && !c.cheapUsed[d.key]) n -= 1;
  return Math.max(0, n);
}
function wouldLink(run, inst) {
  const c = run.combat, col = cardColor(inst);
  if (col === 'W') return false;
  if (c.forceLink > 0 || powerFlag(c, 'allLink')) return true;
  if (c.playedTurn === 0) return !!modFlag(run, 'firstLinks');
  const prev = c.lastColor;
  return !!prev && (prev === 'P' || col === 'P' || prev === col);
}
// Returns a reason string if the card can't be played, else null.
function cantPlay(run, inst) {
  const c = run.combat, d = cardDef(inst);
  if (!c || c.phase !== 'player' || c.over) return 'Not your turn';
  const cost = cardCost(run, inst);
  if (cost < 0 || !d.play && d.type !== 'ins') return 'Unplayable';
  if (cost > c.cycles) return 'Not enough Cycles';
  if (d.canPlay && !d.canPlay(new Ctx(run))) return d.why || 'Must be the first card this turn';
  return null;
}
function needsTarget(inst) { return !!cardDef(inst).tgt; }

function playCard(run, handIdx, targetUid) {
  const c = run.combat, inst = c.hand[handIdx];
  if (!inst || cantPlay(run, inst)) return false;
  const d = cardDef(inst), g = new Ctx(run);
  const foes = g.foes();
  if (d.tgt) {
    g.t = foes.find(e => e.uid === targetUid) || (foes.length === 1 ? foes[0] : null);
    if (!g.t) return false;
  }
  c.cycles -= cardCost(run, inst);
  if (modFlag(run, 'cheapFirst') && (d.c === 'P' || d.type === 'ins')) c.cheapUsed[d.key] = true;
  c.hand.splice(handIdx, 1);
  g.linked = wouldLink(run, inst);
  if (c.forceLink > 0) c.forceLink--;
  g.hot = c.heat >= hotAt(run, c);
  const col = cardColor(inst);
  c.lastColor = col === 'W' ? null : col;
  c.playedTurn++; c.playedCombat++;
  if (g.linked) { c.linksTurn++; FX.push({ k: 'link', n: c.linksTurn }); }
  FX.push({ k: 'play', key: d.key, color: col });
  const times = d.type !== 'ins' && c.playedTurn === 1 && powerFlag(c, 'doubleFirst') ? 2 : 1;
  for (let i = 0; i < times && !c.over; i++) {
    if (d.tgt && (!g.t || !g.t.alive)) g.t = g.rng.pick(g.foes());
    if (d.play) d.play(g, inst.up, inst);
  }
  if (d.type === 'ins') c.powers.push({ key: d.key, u: inst.up });
  if (g.linked && !c.over) {
    for (const p of c.powers) { const h = CARDS[p.key].hooks; if (h && h.link) h.link(g, p); }
    for (const k of run.mods) if (MODS[k].link) MODS[k].link(g);
  }
  if (d.type === 'ins') c.purged.push(inst);
  else if (d.purge || inst.purge) { c.purged.push(inst); const fw = modFlag(run, 'purgeFw'); if (fw) g.block(fw); }
  else c.discard.push(inst);
  for (const k of run.mods) if (MODS[k].cardPlayed && !c.over) MODS[k].cardPlayed(g, d, inst);
  checkWin(g);
  return true;
}

function canOverclock(run) { const c = run.combat; return c && c.phase === 'player' && !c.over && c.overclocks < maxOverclocks(run, c); }
function overclock(run) {
  if (!canOverclock(run)) return false;
  const c = run.combat, g = new Ctx(run);
  c.overclocks++; c.cycles++;
  FX.push({ k: 'text', who: 'p', text: 'OVERCLOCK', cls: 'y' });
  g.heat(Math.max(0, 3 + modFlag(run, 'overclockHeat')));
  for (const k of run.mods) if (MODS[k].overclock && !c.over) MODS[k].overclock(g);
  for (const p of c.powers) { const h = CARDS[p.key].hooks; if (h && h.overclock && !c.over) h.overclock(g, p); }
  checkWin(g);
  return true;
}

function useScript(run, slot, targetUid) {
  const key = run.scripts[slot], c = run.combat;
  if (!key || !c || c.phase !== 'player' || c.over) return false;
  const s = SCRIPTS[key], g = new Ctx(run);
  if (s.tgt) { const foes = g.foes(); g.t = foes.find(e => e.uid === targetUid) || (foes.length === 1 ? foes[0] : null); if (!g.t) return false; }
  run.scripts[slot] = null;
  s.use(g);
  checkWin(g);
  return true;
}

// End the player's turn. The enemy phase then runs one enemy at a time via enemyStep() (the UI paces it).
function endPlayerTurn(run) {
  const c = run.combat, g = new Ctx(run);
  if (c.phase !== 'player' || c.over) return false;
  for (const p of c.powers) { const h = CARDS[p.key].hooks; if (h && h.turnEnd) h.turnEnd(g, p); }
  if (c.st.drones > 0) for (let t = 0; t < 1 + powerFlag(c, 'droneFire') && !c.over; t++) fireDrones(g);
  if (c.over) return true;
  for (const inst of c.hand) if (inst.key === 'burnout') loseHp(g, 2);
  const keep = c.hand.filter(i => cardDef(i).cache);
  c.discard.push(...c.hand.filter(i => !cardDef(i).cache));
  c.hand = keep;
  c.carry = Math.min(modFlag(run, 'carry'), c.cycles);
  c.heat = Math.max(0, c.heat - (2 + modFlag(run, 'cool')));
  if (c.st.corrode > 0) { loseHp(g, c.st.corrode); c.st.corrode--; }
  if (c.st.exposed > 0) c.st.exposed--;
  if (c.st.glitched > 0) c.st.glitched--;
  if (c.over) return true;
  c.phase = 'enemy'; c.enemyIdx = 0;
  for (const e of c.enemies) if (e.alive) e.fw = 0;
  return true;
}
// One enemy acts. Returns false when the enemy phase is finished (and the next player turn has started).
function enemyStep(run) {
  const c = run.combat;
  if (!c || c.phase !== 'enemy' || c.over) return false;
  while (c.enemyIdx < c.enemies.length && !c.enemies[c.enemyIdx].alive) c.enemyIdx++;
  if (c.enemyIdx >= c.enemies.length) { endEnemyPhase(run); return false; }
  const e = c.enemies[c.enemyIdx++], g = new Ctx(run);
  FX.push({ k: 'act', who: e.uid });
  if (e.st.jammed) { e.st.jammed = 0; FX.push({ k: 'text', who: e.uid, text: 'JAMMED', cls: 'c' }); }
  else runMove(g, e, ENEMIES[e.key].moves[e.intent]);
  if (c.over) return false;
  e.turns++; e.hist.push(e.intent);
  if (e.alive && e.st.corrode > 0) {
    damageEnemy(g, e, e.st.corrode, false);
    if (!powerFlag(c, 'corrodeStays')) e.st.corrode--;
  }
  if (e.st.exposed > 0) e.st.exposed--;
  if (e.st.glitched > 0) e.st.glitched--;
  if (e.alive) e.intent = ENEMIES[e.key].ai(e, g);
  return !c.over;
}
function runMove(g, e, mv) {
  const c = g.c, run = g.run;
  for (const a of mv.acts) {
    if (c.over || !e.alive) return;
    const [k, x, y, z] = a;
    if (k === 'atk') for (let i = 0; i < (y || 1) && !c.over && e.alive; i++) hitPlayer(g, e, enemyDmg(c, e, x, run));
    if (k === 'fw') { e.fw += x; FX.push({ k: 'block', who: e.uid, n: x }); }
    if (k === 'fwAll') for (const f of g.foes()) { f.fw += x; FX.push({ k: 'block', who: f.uid, n: x }); }
    if (k === 'boost' || k === 'grow') { e.st.boost += x; FX.push({ k: 'status', who: e.uid, key: 'boost', n: x }); }
    if (k === 'boostAll') for (const f of g.foes()) { f.st.boost += x; FX.push({ k: 'status', who: f.uid, key: 'boost', n: x }); }
    if (k === 'debuff') { c.st[x] += y; FX.push({ k: 'status', who: 'p', key: x, n: y }); }
    if (k === 'junk') { for (let i = 0; i < y; i++) g.addCard(x, z); FX.push({ k: 'text', who: 'p', text: `+${y} ${CARDS[x].name}`, cls: 'm' }); }
    if (k === 'heal') { const h = Math.min(x, e.maxHp - e.hp); e.hp += h; if (h) FX.push({ k: 'heal', who: e.uid, n: h }); }
    if (k === 'summon') {
      if (c.enemies.filter(f => f.alive && f.key === x).length < y) {
        const ne = makeEnemy(run, x, c.enemies.length); ne.intent = ENEMIES[x].ai(ne, g); c.enemies.push(ne);
        FX.push({ k: 'text', who: e.uid, text: 'SUMMON', cls: 'm' });
      }
    }
    if (k === 'steal') { const s = Math.min(run.credits, x); run.credits -= s; e.stolen += s; if (s) FX.push({ k: 'text', who: 'p', text: `−${s} CR`, cls: 'm' }); }
    if (k === 'flee') { e.alive = false; e.fled = true; FX.push({ k: 'text', who: e.uid, text: 'FLED', cls: 'm' }); checkWin(g); }
    if (k === 'heat') changeHeat(g, x);
    if (k === 'strip') { if (c.fw) FX.push({ k: 'text', who: 'p', text: 'FIREWALL STRIPPED', cls: 'm' }); c.fw = 0; }
    if (k === 'drain') { c.next.cycles -= x; FX.push({ k: 'text', who: 'p', text: `−${x} CYCLE NEXT TURN`, cls: 'm' }); }
    if (k === 'cleanse') { e.st.corrode = 0; e.st.exposed = 0; e.st.glitched = 0; FX.push({ k: 'text', who: e.uid, text: 'CLEANSED', cls: 'c' }); }
    if (k === 'spikes') { e.st.spikes += x; FX.push({ k: 'status', who: e.uid, key: 'spikes', n: x }); }
    if (k === 'emp') { const n = Math.min(c.st.drones || 0, x); if (n) { c.st.drones -= n; FX.push({ k: 'text', who: 'p', text: `EMP: −${n} DRONE${n > 1 ? 'S' : ''}`, cls: 'm' }); } }
    if (k === 'scramble') {
      for (const inst of c.hand.concat(c.draw)) if ('MCY'.includes(cardColor(inst))) inst.color = g.rng.pick(['M', 'C', 'Y']);
      FX.push({ k: 'banner', text: 'SIGNAL SCRAMBLED', cls: 'bad' });
    }
  }
}
function endEnemyPhase(run) {
  const c = run.combat;
  // Hydra heads reboot if the others survived long enough.
  const heads = c.enemies.filter(e => ENEMIES[e.key].head);
  if (heads.some(h => h.alive)) for (const h of heads) {
    if (!h.alive && h.reboot > 0 && --h.reboot === 0) {
      h.alive = true; h.hp = Math.round(h.maxHp / 2); h.st = newSt(); h.fw = 0; h.intent = ENEMIES[h.key].ai(h, new Ctx(run));
      FX.push({ k: 'text', who: h.uid, text: 'REBOOTED', cls: 'm' });
    }
  }
  startTurn(run);
}

function checkWin(g) {
  const c = g.c;
  if (c.over) return;
  if (c.enemies.every(e => !e.alive)) c.over = 'victory';
}

// Called once the UI has shown the end of combat. Sets up rewards or ends the run.
function finishCombat(run) {
  const c = run.combat;
  if (!c || !c.over) return;
  if (c.over === 'defeat') {
    const alive = c.enemies.filter(e => e.alive).map(e => e.name);
    run.killedBy = alive.length ? alive.join(', ') : 'Meltdown';
    run.combat = null;
    return endRun(run, false);
  }
  const kind = c.kind;
  if (kind === 'elite') run.stats.elites++;
  if (kind === 'boss') run.stats.bosses++;
  run.combat = null;
  for (const k of run.mods) if (MODS[k].combatEnd) MODS[k].combatEnd(run, kind);
  run.reward = makeReward(run, kind);
  run.screen = 'reward';
}

// ---------- Previews for the UI ----------
function previewDamage(run, base, target, multi) {
  const c = run.combat;
  if (!c) return base;
  if (multi || !target) return playerDmg(c, base, null, false);
  return playerDmg(c, base, target, false);
}
function intentInfo(run, e) {
  const mv = ENEMIES[e.key].moves[e.intent]; if (!mv) return [];
  const c = run.combat, out = [];
  for (const [k, x, y, z] of mv.acts) {
    if (k === 'atk') out.push({ icon: 'atk', text: `${enemyDmg(c, e, x, run)}${y > 1 ? '×' + y : ''}`, tip: `Attack for ${enemyDmg(c, e, x, run)}${y > 1 ? `, ${y} times` : ''}` });
    else if (k === 'fw' || k === 'fwAll') out.push({ icon: 'def', text: `+${x}${k === 'fwAll' ? ' ALL' : ''}`, tip: k === 'fw' ? `Gain ${x} Firewall` : `Give every enemy ${x} Firewall` });
    else if (k === 'boost' || k === 'boostAll' || k === 'grow') out.push({ icon: 'buff', text: `+${x}`, tip: k === 'boostAll' ? `All enemies gain ${x} Boost` : `Gain ${x} Boost` });
    else if (k === 'debuff') out.push({ icon: 'debuff', text: `${y}`, tip: `Apply ${y} ${STATUS_INFO[x].name}` });
    else if (k === 'junk') out.push({ icon: 'junk', text: `${y}`, tip: `Add ${y} ${CARDS[x].name} to your ${z} pile` });
    else if (k === 'heal') out.push({ icon: 'heal', text: `${x}`, tip: `Heal ${x}` });
    else if (k === 'summon') out.push({ icon: 'summon', text: '', tip: `Summon a ${ENEMIES[x].name}` });
    else if (k === 'steal') out.push({ icon: 'steal', text: `${x}`, tip: `Steal up to ${x} credits (kill it to get them back)` });
    else if (k === 'flee') out.push({ icon: 'flee', text: '', tip: 'Escape with the stolen credits' });
    else if (k === 'heat') out.push({ icon: 'heat', text: `+${x}`, tip: `Add ${x} Heat to you` });
    else if (k === 'strip') out.push({ icon: 'strip', text: '', tip: 'Remove all your Firewall' });
    else if (k === 'drain') out.push({ icon: 'drain', text: `−${x}`, tip: `You get ${x} fewer Cycle${x > 1 ? 's' : ''} next turn` });
    else if (k === 'cleanse') out.push({ icon: 'cleanse', text: '', tip: 'Remove its own Corrode, Exposed and Glitched' });
    else if (k === 'spikes') out.push({ icon: 'spikes', text: `+${x}`, tip: `Gain ${x} Spikes for good (your attacks take ${x} damage back per hit)` });
    else if (k === 'emp') out.push({ icon: 'emp', text: `${x}`, tip: `Destroy up to ${x} of your Drones` });
    else if (k === 'scramble') out.push({ icon: 'scramble', text: '', tip: 'Scramble the colours of your hand and draw pile' });
  }
  return out;
}
const STATUS_INFO = {
  exposed: { name: 'Exposed', tip: 'Takes 50% more attack damage. Fades by 1 each turn.', cls: 'm' },
  glitched: { name: 'Glitched', tip: 'Deals 25% less attack damage. Fades by 1 each turn.', cls: 'c' },
  corrode: { name: 'Corrode', tip: 'Loses this much Integrity at the end of its turn, then it drops by 1.', cls: 'g' },
  boost: { name: 'Boost', tip: '+1 damage per attack hit, per stack. Lasts the combat.', cls: 'y' },
  spikes: { name: 'Spikes', tip: 'Attackers take this much damage per hit.', cls: 'c' },
  phased: { name: 'Phased', tip: 'Attacks can\'t reach your Integrity until your next turn.', cls: 'c' },
  drones: { name: 'Drones', tip: `At the end of your turn, each Drone deals ${DRONE_DMG} damage to a random enemy (ignores Boost). Max ${MAX_DRONES}.`, cls: 'y' },
  jammed: { name: 'Jammed', tip: 'Its next intent fizzles.', cls: 'c' },
};

// ---------- Drones ----------

function droneDmg(c) { return DRONE_DMG + powerFlag(c, 'droneDmg'); }
// Every Drone fires once at a random enemy.
function fireDrones(g) {
  const n = g.c.st.drones || 0;
  if (!n || g.c.over) return;
  FX.push({ k: 'text', who: 'p', text: `${n} DRONE${n > 1 ? 'S FIRE' : ' FIRES'}`, cls: 'y' });
  g.hit('rand', droneDmg(g.c), n, true);
}
// The total attack damage enemies intend this turn (for Predict and the bot).
function incomingAtk(run) {
  const c = run.combat; let n = 0;
  if (!c) return 0;
  for (const e of c.enemies) if (e.alive && !e.st.jammed) for (const [k, x, y] of (ENEMIES[e.key].moves[e.intent] || { acts: [] }).acts) if (k === 'atk') n += enemyDmg(c, e, x, run) * (y || 1);
  return n;
}

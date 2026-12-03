// ---------- DOM UI: side panel, base screen, results ----------
const $ = sel => document.querySelector(sel);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const UI = {
  init() {
    const cv = $('#board');
    const tileAt = ev => {
      const r = cv.getBoundingClientRect();
      const x = Math.floor((ev.clientX - r.left) / r.width * W), y = Math.floor((ev.clientY - r.top) / r.height * H);
      return Board.inb(x, y) ? { x, y } : null;
    };
    cv.addEventListener('mousemove', ev => { G.hover = tileAt(ev); UI.refreshHover(); });
    cv.addEventListener('mouseleave', () => { G.hover = null; UI.refreshHover(); });
    cv.addEventListener('contextmenu', ev => { ev.preventDefault(); G.targetId = null; G.mode = null; UI.refresh(); });
    cv.addEventListener('click', ev => { const t = tileAt(ev); if (t) UI.clickTile(t.x, t.y); });

    document.addEventListener('keydown', ev => {
      if (UI.dialogKey(ev)) return;
      if (!G.data.mission || !$('#modal').classList.contains('hidden')) return;
      const u = selUnit();
      const k = ev.key.toLowerCase();
      if (k === 'tab') { ev.preventDefault(); if (!G.busy) { selectNext(); G.mode = null; G.reach = null; UI.refresh(); } }
      else if (k === 'f' || k === 'enter') UI.fire();
      else if (k === 'o') playerOverwatch(u);
      else if (k === 'r') playerReload(u);
      else if (k === 'e') UI.endTurn();
      else if ((k === 's' && u && u.cls === 'heavy') || (k === 'g' && u && u.cls === 'demo') || (k === 'h' && u && u.cls === 'medic')) UI.ability();
      else if (k === 'x') playerDisarm(u);
      else if (k === 'escape') { G.targetId = null; G.mode = null; UI.refresh(); }
      else if (/^[1-9]$/.test(k)) { const t = UI.targets()[+k - 1]; if (t) { G.targetId = t.id; UI.refresh(); } }
    });

    $('#btnFire').onclick = () => UI.fire();
    $('#btnOverwatch').onclick = () => playerOverwatch(selUnit());
    $('#btnReload').onclick = () => playerReload(selUnit());
    $('#btnAbility').onclick = () => UI.ability();
    $('#btnDisarm').onclick = () => playerDisarm(selUnit());
    $('#btnEnd').onclick = () => UI.endTurn();
    $('#btnAbort').onclick = async () => {
      if (await UI.ask({ title: 'Evacuate?', body: 'The mission counts as a failure (no reward), but everyone gets out.', ok: 'Evacuate', danger: true })) abortMission();
    };
  },

  // In-game confirmation dialog (replaces the browser's confirm/alert). Resolves true for OK, false for cancel.
  // Enter confirms, Escape cancels; game hotkeys are blocked while it is open.
  ask({ title, body = '', ok = 'Confirm', cancel = 'Cancel', danger = false }) {
    UI.closeDialog(false);
    return new Promise(resolve => {
      const d = $('#dialog');
      d.innerHTML = `<div class="card ${danger ? 'danger' : ''}" role="dialog" aria-modal="true">
        <h2>${esc(title)}</h2><div class="dialog-body">${body}</div>
        <div class="btnrow">${cancel ? `<button id="dlgNo">${esc(cancel)}</button>` : ''}
        <button id="dlgYes" class="${danger ? 'danger' : 'primary'}">${esc(ok)}</button></div></div>`;
      d.classList.remove('hidden');
      UI._dialog = resolve;
      $('#dlgYes').onclick = () => UI.closeDialog(true);
      if (cancel) $('#dlgNo').onclick = () => UI.closeDialog(false);
      d.onclick = ev => { if (ev.target === d) UI.closeDialog(false); };
      $('#dlgYes').focus();
    });
  },
  tell(title, body) { return UI.ask({ title, body, ok: 'OK', cancel: null }); },
  closeDialog(v) {
    const r = UI._dialog; if (!r) return;
    UI._dialog = null; $('#dialog').classList.add('hidden'); $('#dialog').innerHTML = ''; r(v);
  },
  dialogKey(ev) {
    if (!UI._dialog) return false;
    if (ev.key === 'Escape') UI.closeDialog(false);
    else if (ev.key === 'Enter') { ev.preventDefault(); UI.closeDialog(true); }
    return true;
  },

  clickTile(x, y) {
    const m = G.data.mission;
    if (!m || G.busy || m.phase !== 'player') return;
    const sel = selUnit();
    if (G.mode === 'heal') {
      const t = unitAt(x, y), why = healBlock(sel, t || { team: 'none' });
      if (why) { fxText(x, y, why.toUpperCase(), '#bbb'); return; }
      G.mode = null;
      playerHeal(sel, t);
      return;
    }
    if (G.mode === 'grenade') {
      const why = grenadeBlock(sel, x, y);
      if (why) { fxText(x, y, why.toUpperCase(), '#bbb'); return; }
      G.mode = null;
      playerGrenade(sel, x, y);
      return;
    }
    const u = unitAt(x, y);
    if (u && u.team === 'player') { selectUnit(u); return; }
    if (!sel) return;
    if (u && u.team === 'enemy' && isVisible(u)) {
      if (!lineOfFire(sel, u)) { fxText(u.x, u.y, 'NO LINE OF FIRE', '#bbb'); return; }
      const why = fireBlock(sel);
      if (G.targetId === u.id && !why) playerShoot(sel, u);
      else { G.targetId = u.id; UI.refresh(); if (why) fxText(sel.x, sel.y, why.toUpperCase(), '#bbb'); }
      return;
    }
    G.targetId = null;
    playerMove(sel, x, y);
  },

  fire() {
    const u = selUnit(); if (!u || G.busy) return;
    G.mode = null;
    const t = G.targetId && unitById(G.targetId);
    if (t) playerShoot(u, t);
    else { const first = UI.targets()[0]; if (first) { G.targetId = first.id; UI.refresh(); } }
  },

  // Class ability: Heavy = suppress the current target, Demolitions = grenade targeting mode.
  ability() {
    const u = selUnit(); if (!u || G.busy) return;
    if (u.cls === 'heavy') {
      const t = (G.targetId && unitById(G.targetId)) || UI.targets()[0];
      if (t) playerSuppress(u, t);
    } else if (u.cls === 'demo') {
      if (grenadeBlock(u)) return;
      G.mode = G.mode === 'grenade' ? null : 'grenade';
      G.targetId = null; UI.refresh();
    } else if (u.cls === 'medic') {
      if (healBlock(u)) return;
      G.mode = G.mode === 'heal' ? null : 'heal';
      G.targetId = null; UI.refresh();
    }
  },

  endTurn() {
    const m = G.data.mission; if (!m || G.busy || m.phase !== 'player') return;
    if (alive('player').some(p => p.ap === 2)) {
      UI.ask({ title: 'End turn?', body: 'Some soldiers have not acted yet.', ok: 'End turn' })
        .then(yes => { const m2 = G.data.mission; if (yes && m2 && !G.busy && m2.phase === 'player') endTurn(); });
      return;
    }
    endTurn();
  },

  targets() {
    const u = selUnit(); if (!u) return [];
    return alive('enemy').filter(e => isVisible(e) && lineOfFire(u, e))
      .sort((a, b) => hitInfo(u, b).chance - hitInfo(u, a).chance);
  },

  // ----- Mission screen -----
  showMission() {
    $('#base').classList.add('hidden'); $('#mission').classList.remove('hidden');
    UI.refresh(); UI.refreshLog();
  },

  refresh() {
    const m = G.data.mission;
    if (!m) return;
    $('#opName').textContent = m.name;
    $('#turnInfo').textContent = `${m.night ? '🌙 Night · ' : ''}Turn ${m.turn} · ${m.phase === 'player' ? 'Your move' : 'Enemy activity'} · Hostiles seen: ${alive('enemy').filter(isVisible).length}`;
    const u = selUnit();
    const myTurn = m.phase === 'player' && !G.busy;

    // Squad strip
    $('#squad').innerHTML = alive('player').concat(m.units.filter(x => x.team === 'player' && !x.alive)).map(p => `
      <div class="sq ${p.id === G.sel ? 'sel' : ''} ${p.alive ? '' : 'dead'}" data-id="${p.id}">
        <div class="sq-name"><span class="cls-tag ${p.type === 'vip' ? 'vip' : ''}">${p.letter}</span> ${esc(p.name)}${p.captive ? ' <span class="dim">(captive)</span>' : ''}</div>
        <div class="bar"><i style="width:${p.hp / p.maxHp * 100}%"></i></div>
        <div class="sq-meta">${p.alive ? `HP ${p.hp}/${p.maxHp} · AP ${'●'.repeat(p.ap)}${'○'.repeat(Math.max(0, 2 - p.ap))}${p.overwatch ? ' · OW' : ''}${p.suppressing ? ' · SUP' : ''}` : 'KIA'}</div>
      </div>`).join('');
    document.querySelectorAll('#squad .sq').forEach(el => el.onclick = () => {
      const p = unitById(el.dataset.id); if (p && p.alive && !G.busy && m.phase === 'player') selectUnit(p);
    });

    // Selected unit
    const k = u && CLASSES[u.cls], w = u && weaponOf(u);
    $('#objective').innerHTML = `<div class="obj-head">OBJECTIVE</div><div>${esc((objectiveStatus() || {}).text || '')}</div>`;
    if (u && u.type === 'vip') $('#unitInfo').innerHTML = `
      <div class="big">${esc(u.name)} <span class="cls-name">Civilian</span></div>
      <div class="stats"><span>HP <b>${u.hp}/${u.maxHp}</b></span><span>Move <b>${u.mobility}</b></span></div>
      <div class="perk">Cannot fight. Get them to the green evac zone on the left edge.</div>`;
    else $('#unitInfo').innerHTML = u ? `
      <div class="big">${esc(u.name)} <span class="cls-name">${k.name}</span></div>
      <div class="stats"><span>HP <b>${u.hp}/${u.maxHp}</b></span><span>Aim <b>${u.aim}</b></span>
      <span>Move <b>${u.mobility}</b></span><span>Sight <b>${u.vision}</b></span></div>
      <div class="stats"><span>${w.name} <b>${u.dmg[0]}–${u.dmg[1]}</b> dmg</span><span>Ammo <b>${u.ammo}/${u.maxAmmo}</b></span>
      ${u.cls === 'demo' ? `<span>Grenades <b>${u.grenades}</b></span>` : ''}${u.cls === 'medic' ? `<span>Medkits <b>${u.medkits}</b> (+${u.heal} HP)</span>` : ''}</div>
      <div class="perk">${esc(k.perk)}</div>` : '<div class="dim">No soldier selected</div>';

    // Targets
    const tl = u && myTurn && u.ap > 0 && G.mode !== 'grenade' && u.type !== 'vip' ? UI.targets() : [];
    $('#targets').innerHTML = tl.length ? tl.map((e, i) => {
      const h = hitInfo(u, e);
      return `<div class="tg ${e.id === G.targetId ? 'sel' : ''}" data-id="${e.id}">
        <span class="key">${i + 1}</span> ${esc(e.name)} <span class="dim">HP ${e.hp}/${e.maxHp}</span>
        <span class="pct">${h.chance}%</span></div>`;
    }).join('') : `<div class="dim">${G.mode === 'grenade' ? 'Choose a tile within 8 tiles that you can see. Right-click to cancel.' : G.mode === 'heal' ? 'Click yourself or an adjacent soldier to heal. Right-click to cancel.' : u && u.ap > 0 ? 'No targets in sight' : ''}</div>`;
    document.querySelectorAll('#targets .tg').forEach(el => el.onclick = () => {
      if (G.targetId === el.dataset.id) UI.fire(); else { G.targetId = el.dataset.id; UI.refresh(); }
    });

    // Shot breakdown
    const t = G.targetId && unitById(G.targetId);
    if (u && t && t.alive) {
      const h = hitInfo(u, t);
      $('#shot').innerHTML = `<div class="shot-head">${h.chance}% to hit · ${h.crit}% crit${h.flanked ? ' · <b class="good">FLANKED</b>' : ''}</div>` +
        (h.lean ? '<div class="dim">Leaning out around cover: angle and range measured from the lean spot.</div>' : '') +
        h.parts.map(([n, v]) => `<div class="row"><span>${n}</span><span>${v > 0 && n !== 'Aim' ? '+' : ''}${v}</span></div>`).join('') +
        `<div class="row dim"><span>Damage</span><span>${u.dmg[0]}-${u.dmg[1]}</span></div>` +
        (fireBlock(u) && myTurn ? `<div class="warn">${esc(fireBlock(u))}</div>` : '') +
        (u.cls === 'rifleman' && u.ap === 2 ? '<div class="dim">Fire & Move: you keep 1 AP to move after this shot.</div>' : '');
    } else $('#shot').innerHTML = '';

    const can = myTurn && u && u.ap > 0;
    $('#btnFire').disabled = !(can && !fireBlock(u) && tl.length);
    $('#btnFire').textContent = G.targetId ? 'Fire! [F]' : 'Aim [F]';
    $('#btnOverwatch').disabled = !(can && u.ammo > 0 && !u.shot);
    $('#btnReload').disabled = !(can && u.ammo < u.maxAmmo);
    const ab = $('#btnAbility');
    if (u && u.cls === 'heavy') {
      ab.classList.remove('hidden'); ab.textContent = 'Suppress [S]';
      ab.title = 'Uses 2 ammo. Target gets −25 aim and you fire if it moves. Lasts until your next turn.';
      ab.disabled = !(can && !fireBlock(u) && u.ammo >= 2 && tl.length);
    } else if (u && u.cls === 'demo') {
      ab.classList.remove('hidden'); ab.textContent = G.mode === 'grenade' ? 'Cancel grenade' : `Grenade (${u.grenades}) [G]`;
      ab.title = '2–4 damage in a 3×3 area. Ignores cover, destroys low walls, hurts friendlies too.';
      ab.disabled = !(myTurn && !grenadeBlock(u));
      ab.classList.toggle('active', G.mode === 'grenade');
    } else if (u && u.cls === 'medic') {
      ab.classList.remove('hidden'); ab.textContent = G.mode === 'heal' ? 'Cancel medkit' : `Medkit (${u.medkits}) [H]`;
      ab.title = `1 AP: heal yourself or an adjacent soldier for ${u.heal} HP and clear suppression. Then click the soldier.`;
      ab.disabled = !(myTurn && !healBlock(u));
      ab.classList.toggle('active', G.mode === 'heal');
    } else ab.classList.add('hidden');
    const onCharge = u && deviceAt(u.x, u.y);
    $('#btnDisarm').classList.toggle('hidden', !onCharge);
    $('#btnDisarm').disabled = !(can && onCharge);
    $('#btnEnd').disabled = !myTurn;
    $('#btnAbort').disabled = !myTurn;
    UI.refreshHover();
  },

  refreshHover() {
    const m = G.data.mission, el = $('#hoverInfo');
    if (!m || !G.hover) { el.textContent = ''; return; }
    const { x, y } = G.hover, i = Board.idx(x, y);
    if (!m.explored[i]) { el.textContent = 'Unexplored'; return; }
    const names = { 0: 'Open ground', 1: 'Wall (full cover)', 2: 'Low wall (half cover)', 3: 'Tree (full cover)' };
    const u = selUnit();
    let txt = names[m.tiles[i]];
    const o = unitAt(x, y);
    if (o && isVisible(o)) txt = `${o.name} · HP ${o.hp}/${o.maxHp}${o.armor ? ` · Armour ${o.armor}` : ''}${o.suppressedBy ? ' · SUPPRESSED' : ''}`;
    const st = (m.strikes || []).find(s => Math.abs(s.x - x) <= 1 && Math.abs(s.y - y) <= 1);
    if (st) txt += ` · MORTAR ZONE: ${MORTAR.dmg} damage at the start of the enemy turn`;
    if (G.mode === 'grenade' && u) {
      const why = grenadeBlock(u, x, y);
      const n = grenadeArea(x, y).hit.filter(h => isVisible(h));
      txt += why ? ` · ${why}` : ` · Grenade hits ${n.length} unit${n.length === 1 ? '' : 's'}`;
    } else if (o && isVisible(o)) { /* unit info only */ }
    else if (u && m.phase === 'player') { const c = moveCost(u, x, y); if (c) txt += c === 1 ? ' · Move (1 AP)' : ' · Dash (2 AP)'; }
    el.textContent = txt;
  },

  refreshLog() {
    const m = G.data.mission; if (!m) return;
    const el = $('#log');
    el.innerHTML = m.log.slice(-40).map(l => `<div class="${l.cls}">${esc(l.msg)}</div>`).join('');
    el.scrollTop = el.scrollHeight;
  },

  // ----- Results -----
  showResults(over) {
    $('#modal').innerHTML = `
      <div class="card">
        <h2 class="${over.victory ? 'good' : 'bad'}">${over.title}</h2>
        ${over.reward ? `<div class="report">
          <div class="row"><span>Mission reward</span><span>${over.base} cr</span></div>
          ${(over.bonuses || []).map(([n, v]) => `<div class="row good"><span>${esc(n)}</span><span>+${v} cr</span></div>`).join('')}
          <div class="row"><b>Total</b><b>${over.reward} cr</b></div></div>` : ''}
        ${over.unlocked ? `<div class="unlock">New class unlocked: <b>${CLASSES[over.unlocked].name}</b>.
          Your first ${CLASSES[over.unlocked].name} training is <b>free</b>. Use the Train menu on any soldier in the roster. The next operation, <b>${THEMES[over.nextTheme].name}</b>, favours this class.</div>` : ''}
        ${over.chapterDone === 1 ? `<div class="unlock"><b>Chapter 1 complete!</b> Every class is unlocked.
          Chapter 2 brings new enemies (Wardens, Spitters) and new kinds of mission: retrieval, defence, rescue and bomb disposal.</div>` : ''}
        ${over.chapterDone === 2 ? `<div class="unlock"><b>Chapter 2 complete! The Overseer is dead.</b>
          Chapter 3 brings armoured Bulwarks (explosives shred their armour) and night operations where everyone's sight is cut.</div>` : ''}
        ${over.chapterDone === 3 ? `<div class="unlock"><b>Chapter 3 complete!</b> The battle plans reveal the enemy's high command.
          Chapter 4: Mortars that shell anything their troops can see, and the Hierarch itself.</div>` : ''}
        ${over.chapterDone === 4 ? `<div class="unlock"><b>The Hierarch is dead!</b> But its army fights on.
          Chapter 5: the Remnants, led by Juggernauts with Armour 2.</div>` : ''}
        ${over.chapterDone === 5 ? `<div class="unlock"><b>Chapter 5 complete!</b> The remnants are broken, and their codes lead to the source.
          Chapter 6: strike the hidden citadel and kill the Sovereign.</div>` : ''}
        ${over.chapterDone === 6 ? `<div class="unlock"><b>The Sovereign is dead. The war is won!</b> Your campaign continues with
          randomly generated operations that keep getting harder. How long can your veterans last?</div>` : ''}
        ${!over.victory && !over.aborted ? '<p class="dim">The mission can be retried. Command sends free Rifleman recruits whenever you have fewer than 4 healthy soldiers.</p>' : ''}
        ${over.aborted ? '<p class="dim">You can retry this mission.</p>' : ''}
        <div class="report">${over.report.map(r => `<div class="row"><span>${esc(r.name)}</span><span class="${r.cls}">${esc(r.status)}</span></div>`).join('')}</div>
        <button id="btnToBase" class="primary">Return to base</button>
      </div>`;
    $('#modal').classList.remove('hidden');
    $('#btnToBase').onclick = () => { $('#modal').classList.add('hidden'); G.lastMission = null; UI.showBase(); };
  },

  // ----- Base / campaign screen -----
  showBase() {
    $('#mission').classList.add('hidden'); $('#base').classList.remove('hidden');
    tidySquad(false); Save.write();
    const c = C();
    const rankRow = s => {
      const next = RANKS[s.rank + 1];
      return next ? `${s.xp}/${next.xp} XP` : `${s.xp} XP (max)`;
    };
    $('#baseStats').innerHTML = `
      <span>Credits <b>${c.credits}</b></span><span>Missions won <b>${c.missionsWon}/${c.missionsPlayed}</b></span>
      <span>Roster <b>${c.roster.length}</b></span><span>Fallen <b>${c.memorial.length}</b></span>`;
    const trainable = c.unlocked.length > 1;
    $('#roster').innerHTML = c.roster.map(s => {
      const inSquad = c.squad.includes(s.id), st = soldierStats(s), k = CLASSES[s.cls];
      const opts = c.unlocked.filter(key => key !== s.cls);
      const affordable = opts.filter(key => freeTraining(key) || c.credits >= TRAIN_COST);
      const train = trainable
        ? `<select class="train" data-id="${s.id}" ${affordable.length ? '' : 'disabled'}>
            <option value="">Train… (${TRAIN_COST} cr)</option>
            ${affordable.map(key => `<option value="${key}">${CLASSES[key].name}${freeTraining(key) ? ' (FREE)' : ''}</option>`).join('')}</select>` : '';
      return `<div class="sol ${inSquad ? 'in' : ''} ${s.wounded > 0 ? 'hurt' : ''}" data-id="${s.id}">
        <div class="sol-top"><b><span class="cls-tag">${k.letter}</span> ${esc(soldierName(s))}</b><span>${inSquad ? 'IN SQUAD' : s.wounded > 0 ? `WOUNDED (${s.wounded})` : 'Ready'}</span></div>
        <div class="sol-stats"><span class="cls-name">${k.name}</span> ${train}</div>
        <div class="sol-stats">HP ${st.maxHp} · Aim ${st.aim} · Move ${st.mobility} · ${rankRow(s)}</div>
        <div class="sol-stats dim">${s.missions} missions · ${s.kills} kills</div>
      </div>`;
    }).join('');
    document.querySelectorAll('#roster .train').forEach(sel => {
      sel.onclick = ev => ev.stopPropagation();
      sel.onchange = async () => {
        const s = c.roster.find(r => r.id === sel.dataset.id), to = sel.value;
        if (!s || !to) return UI.showBase();
        const k = CLASSES[to], w = WEAPONS[k.weapon];
        const price = freeTraining(to) ? '<b class="good">Free</b> (unlock bonus)' : `<b class="warn">${TRAIN_COST} cr</b> (you have ${c.credits})`;
        const yes = await UI.ask({
          title: `Train as ${k.name}?`, ok: 'Train',
          body: `<p><b>${esc(soldierName(s))}</b> retrains from ${CLASSES[s.cls].name} to <span class="cls-name">${k.name}</span>. Rank and XP are kept.</p>
            <p class="small dim">${w.name} ${w.dmg[0]}–${w.dmg[1]} dmg · Move ${k.mobility} · Sight ${k.vision}</p>
            <p class="small">${esc(k.perk)}</p><p>Cost: ${price}</p>`,
        });
        if (yes) trainSoldier(s, to);
        UI.showBase();
      };
    });

    // Next operation briefing + squad variety preview.
    const op = nextOperation(), th = THEMES[op.theme], sq = squadPreview();
    const feat = (op.level && op.level.featured) || th.cls;
    const squadCls = new Set(sq.classes);
    // Enemy intel: counts per type, flagging types the player has never faced in earlier levels.
    let intel = '';
    if (op.level) {
      const counts = {};
      for (const t of op.level.pods.flat()) counts[t] = (counts[t] || 0) + 1;
      if (op.level.obj && op.level.obj.waves) for (const w of op.level.obj.waves) for (const t of w.pod) counts[t] = (counts[t] || 0) + 1;
      const seenBefore = new Set(LEVELS.slice(0, op.index).flatMap(l => l.pods.flat().concat(l.obj && l.obj.waves ? l.obj.waves.flatMap(w => w.pod) : [])));
      const hpB = op.level.hp || 0, aimB = op.level.aim || 0;
      intel = Object.entries(counts).map(([t, n]) => {
        const fresh = !seenBefore.has(t), e = ENEMIES[t];
        return `<div class="enemy-intel"><span style="color:${e.color}">■</span> ${fresh ? '<b class="warn">NEW</b> ' : ''}<b>${e.name} ×${n}</b>
          <span class="dim">HP ${e.hp + hpB} · Aim ${e.aim + aimB} · Move ${e.mobility} · Dmg ${e.dmg[0]}–${e.dmg[1]}</span>
          <div class="small">${esc(ENEMY_INFO[t])}</div></div>`;
      }).join('');
    }
    const chap = Math.floor(op.index / 5) + 1;
    $('#nextOp').innerHTML = `
      ${op.level ? `<div class="dim small">CHAPTER ${chap} · MISSION ${op.index % 5 + 1} OF 5</div>
        <div class="big">${esc(op.level.title)} <span class="cls-name">${th.name}</span></div>
        <div class="brief-text">${esc(op.level.brief)}</div>
        <div><b>Objective:</b> ${esc(OBJECTIVES[op.obj.type])}${op.obj.turns ? ` (${op.obj.turns} turns)` : ''} · Reward ${op.level.reward} cr</div>
        ${op.level.night ? `<div class="warn">🌙 Night operation: everyone's sight is cut by ${NIGHT_SIGHT} (minimum 5).</div>` : ''}
        <div class="intel">${intel}</div>`
      : `<div class="big">${th.name}</div><div class="dim">${esc(th.desc)}</div>
        <div><b>Objective:</b> ${esc(OBJECTIVES[op.obj.type])}${op.obj.turns ? ` (${op.obj.turns} turns)` : ''}</div>`}
      ${feat ? `<div class="${squadCls.has(feat) ? 'good' : 'warn'}">Specialist bonus: +${SPECIALIST_BONUS} cr if a ${CLASSES[feat].name} deploys and survives
        ${squadCls.has(feat) ? '✓' : `· no ${CLASSES[feat].name} in squad${freeTraining(feat) ? ' (you have a free training for one)' : ''}`}</div>` : ''}
      <div>Squad variety: <b>${sq.classes.length}</b> class${sq.classes.length === 1 ? '' : 'es'} → <b>+${sq.variety} cr</b> on victory</div>
      <div class="${sq.combinedArms ? 'good' : 'dim'}">Combined Arms (${COMBINED_ARMS_MIN}+ classes): +${COMBINED_ARMS_AIM} aim for the whole squad ${sq.combinedArms ? '✓ active' : ''}</div>`;

    // Armory: classes, unlocks, upgrades.
    $('#armory').innerHTML = CLASS_KEYS.map(key => {
      const k = CLASSES[key], w = WEAPONS[k.weapon];
      if (!isUnlocked(key)) {
        const n = UNLOCK_ORDER.indexOf(key) + 1;
        return `<div class="guide locked"><span class="cls-tag">?</span> <b>${k.name}</b>
          <span class="dim">— locked. Unlocks with victory #${n} (${c.missionsWon}/${n}).</span></div>`;
      }
      const lvl = c.upgrades[key] || 0;
      const ups = UPGRADES[key].map((u, i) => {
        if (i < lvl) return `<div class="up owned">✓ ${u.name} <span class="dim">${u.desc}</span></div>`;
        const gated = (u.req || 0) > c.missionsWon;
        if (i === lvl && !gated) return `<div class="up"><button class="buy" data-cls="${key}" ${c.credits < u.cost ? 'disabled' : ''}>Buy ${u.cost} cr</button> ${u.name} <span class="dim">${u.desc}</span></div>`;
        return `<div class="up dim">🔒 ${u.name} — ${u.desc}${gated ? ` · needs ${u.req} victories (${c.missionsWon}/${u.req})` : ''}</div>`;
      }).join('');
      const count = c.roster.filter(s => s.cls === key).length;
      return `<div class="guide"><div><span class="cls-tag">${k.letter}</span> <b>${k.name}</b> <span class="dim">— ${esc(k.role)} · ${count} in roster</span></div>
        <div class="small dim">${w.name} ${w.dmg[0]}–${w.dmg[1]} dmg, ${w.ammo} ammo · Move ${k.mobility} · Sight ${k.vision}</div>
        <div class="small">${esc(k.perk)}</div>${ups}</div>`;
    }).join('');
    document.querySelectorAll('#armory .buy').forEach(b => b.onclick = async () => {
      const key = b.dataset.cls, u = UPGRADES[key][c.upgrades[key] || 0];
      const yes = await UI.ask({
        title: `Buy ${u.name}?`, ok: `Buy for ${u.cost} cr`,
        body: `<p><span class="cls-name">${CLASSES[key].name}</span> upgrade: ${esc(u.desc)}.</p>
          <p class="small dim">Applies to every ${CLASSES[key].name} in the roster, now and in future.</p>
          <p>Cost: <b class="warn">${u.cost} cr</b> (you have ${c.credits})</p>`,
      });
      if (yes) buyUpgrade(key);
      UI.showBase();
    });
    document.querySelectorAll('#roster .sol').forEach(el => el.onclick = () => {
      const s = c.roster.find(r => r.id === el.dataset.id);
      if (!s || s.wounded > 0) return;
      if (c.squad.includes(s.id)) c.squad = c.squad.filter(id => id !== s.id);
      else if (c.squad.length < SQUAD_SIZE) c.squad.push(s.id);
      Save.write(); UI.showBase();
    });
    $('#memorial').innerHTML = c.memorial.length ? c.memorial.map(s =>
      `<div class="dim">${esc(soldierName(s))} — ${s.kills} kills, fell during ${esc(s.diedOn || 'unknown')}</div>`).join('') : '<div class="dim">No one has fallen. Yet.</div>';
    $('#btnHire').textContent = `Hire Rifleman recruit (${HIRE_COST} cr)`;
    $('#btnHire').disabled = c.credits < HIRE_COST;
    $('#btnHire').onclick = () => { hireSoldier(); UI.showBase(); };
    $('#btnLaunch').disabled = !c.squad.length;
    $('#btnLaunch').textContent = `Launch ${op.level ? op.level.title : th.name} (${c.squad.length}/${SQUAD_SIZE} soldiers)`;
    $('#btnLaunch').onclick = () => { if (startMission()) UI.showMission(); };
    $('#btnExport').onclick = () => Save.exportFile();
    $('#btnImport').onclick = () => $('#importFile').click();
    $('#importFile').onchange = async ev => {
      const f = ev.target.files[0]; if (!f) return;
      try { await Save.importFile(f); } catch (e) { UI.tell('Import failed', esc('Could not import: ' + e.message)); }
    };
    $('#btnReset').onclick = async () => {
      if (!await UI.ask({ title: 'Delete campaign?', body: 'Start over from scratch. This cannot be undone (export a backup first if unsure).', ok: 'Delete', danger: true })) return;
      Save.wipe(); location.reload();
    };
  },
};

// Deep Static — DOM UI. Renders from S (the save); every action goes through UI.act so it saves and redraws.
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const NODE_STYLE = {
  fight: { g: '✕', col: '#ff3366', name: 'Fight' }, elite: { g: '☠', col: '#ffe600', name: 'Elite' },
  event: { g: '?', col: '#00ffff', name: 'Event' }, repair: { g: '✚', col: '#00ff66', name: 'Repair' },
  market: { g: '$', col: '#ff00ff', name: 'Market' }, cache: { g: '◆', col: '#ffe600', name: 'Cache (free mod)' },
  boss: { g: '♛', col: '#ff00ff', name: 'Boss' },
};
const INTENT_GLYPH = { atk: '⚔', def: '⛨', buff: '▲', debuff: '☣', junk: '✉', heal: '✚', summon: '⊕', steal: '$', flee: '⇢', heat: '♨', strip: '⊘', scramble: '≈', drain: '⌛', cleanse: '✧', spikes: '✹', emp: 'ϟ' };

const UI = {
  sel: null, hoverFoe: null, busy: false, ending: false, pickup: { runner: 'volt', threat: 0, camp: 0 },

  // ---------- Generic action wrapper ----------
  act(fn) {
    if (UI.busy) return;
    fn();
    Save.write();
    UI.render();
    UI.flushFx();
    UI.checkCombatOver();
  },

  render() {
    const run = S.run;
    UI.renderHud();
    const scr = run ? run.screen : (S.last && UI.showLast ? 'over' : 'title');
    const fnName = { title: 'renderTitle', map: 'renderMap', combat: 'renderCombat', reward: 'renderReward', market: 'renderMarket',
      repair: 'renderRepair', event: 'renderEvent', over: 'renderOver', draft: 'renderDraft' }[scr] || 'renderTitle';
    UI[fnName]();
  },

  // ---------- HUD ----------
  renderHud() {
    const run = S.run, h = $('#hud');
    if (!run) { h.classList.add('hidden'); return; }
    h.classList.remove('hidden');
    const inCombat = run.screen === 'combat' && run.combat;
    h.innerHTML = `
      <span class="who" style="color:${RUNNERS[run.runner].color}">${RUNNERS[run.runner].name}</span>
      <span class="stat" data-tip="Integrity: reach 0 and the run ends.">♥ <b class="g">${run.hp}</b>/${run.maxHp}</span>
      <span class="stat" data-tip="Credits: spend them at Markets.">¢ <b class="y">${run.credits}</b></span>
      <span class="stat" data-tip="${esc(layerName(run))}: floor ${run.pos ? run.pos.r + 1 : 0} of ${FLOORS}. Layer ${run.layer + 1} of ${layerCount(run)}.">Floor <b class="c">${floorNo(run)}</b> · ${esc(layerName(run))}</span>
      ${run.camp != null ? `<span class="stat y" data-tip="${esc('Campaign: ' + CAMPAIGNS[run.camp].name + '\n' + CAMPAIGNS[run.camp].notes.join('\n'))}">${esc(CAMPAIGNS[run.camp].name)}</span>` : ''}
      ${run.threat ? `<span class="stat m" data-tip="${esc(THREATS.slice(1, run.threat + 1).map((t, i) => `${i + 1}. ${t}`).join('\n'))}">Threat ${run.threat}</span>` : ''}
      <span class="mods">${run.mods.map(k => `<span class="modchip ${MODS[k].r === 'boss' ? 'boss' : MODS[k].r === 'start' ? 'start' : ''}" data-tip="${esc(MODS[k].name + '\n' + MODS[k].text)}">${MODS[k].glyph || '◆'}</span>`).join('')}</span>
      <span class="scripts">${run.scripts.map((k, i) => k
        ? `<span class="script full ${UI.sel && UI.sel.kind === 'script' && UI.sel.slot === i ? 'sel' : ''}" data-script="${i}" data-tip="${esc(SCRIPTS[k].name + '\n' + SCRIPTS[k].text + (inCombat ? '\nClick to run it.' : '\nUsable in combat.'))}">${esc(SCRIPTS[k].name)}</span>`
        : `<span class="script" data-tip="Empty script slot">·</span>`).join('')}</span>
      <span class="spacer"></span>
      ${run.screen === 'draft' ? '' : `<button data-act="deck">Deck (${run.deck.length})</button>`}
      <button data-act="menu">Menu</button>`;
  },

  // ---------- Title ----------
  renderTitle() {
    const m = S.meta, nu = nextUnlock(), pick = UI.pickup;
    if (!runnerUnlocked(pick.runner)) pick.runner = 'volt';
    if (!campUnlocked(pick.camp)) pick.camp = 0;
    pick.threat = Math.min(pick.threat, m.threat[pick.runner]);
    const prevAt = nu ? (UNLOCKS[UNLOCKS.indexOf(nu) - 1] || { at: 0 }).at : 0;
    const pct = nu ? Math.round(((m.data - prevAt) / (nu.at - prevAt)) * 100) : 100;
    $('#screen').innerHTML = `
      <div class="title-wrap">
        <div class="panel">
          <div class="logo">DEEP STATIC</div>
          <div class="tagline">Jack in. Chain your code. Don't melt.</div>
          ${S.run ? `<div class="btnrow" style="margin-bottom:14px"><button class="primary" data-act="continue">Continue run</button>
            <span class="dim small">${RUNNERS[S.run.runner].name}${S.run.camp != null ? ' · ' + esc(CAMPAIGNS[S.run.camp].name) : ''} · floor ${floorNo(S.run)} · ${S.run.hp}/${S.run.maxHp} Integrity</span></div>` : ''}
          <h3>Choose a runner</h3>
          <div class="runners">${Object.entries(RUNNERS).map(([k, r]) => {
            const ok = runnerUnlocked(k);
            return `<div class="runner ${pick.runner === k ? 'sel' : ''} ${ok ? '' : 'locked'}" data-runner="${k}">
              <div class="rn" style="color:${r.color}">${r.name}</div>
              <div class="small">${ok ? esc(r.desc) : 'Locked: earn Data to unlock.'}</div>
              <div class="small dim" style="margin-top:6px">${r.hp} Integrity · ${MODS[r.mod].name}: ${esc(MODS[r.mod].text)}</div>
              ${m.beaten[k] >= 0 ? `<div class="small y">Best win: Threat ${m.beaten[k]}</div>` : ''}</div>`;
          }).join('')}</div>
          <h3>Threat</h3>
          <div class="threats">${Array.from({ length: m.threat[pick.runner] + 1 }, (_, i) =>
            `<button class="${pick.threat === i ? 'sel' : ''}" data-threat="${i}" data-tip="${esc(i ? THREATS.slice(1, i + 1).map((t, j) => `${j + 1}. ${t}`).join('\n') : 'Standard run.')}">${i}</button>`).join('')}
            ${m.threat[pick.runner] < 10 ? `<span class="dim small" style="align-self:center">Win at your highest Threat to unlock the next.</span>` : ''}</div>
          <div class="btnrow" style="margin-top:14px"><button class="primary" data-act="newrun">Start run</button>
            <button data-act="howto">How to play</button></div>
          <h3 style="margin-top:20px">Campaigns</h3>
          <div class="small dim">Longer runs. Build your starting deck from a budget, then descend further than ever. ${campUnlocked(0) ? 'Beat each campaign to unlock the next.' : '<b class="y">Win a run to unlock the first campaign.</b>'}</div>
          <div class="camps">${CAMPAIGNS.map((cp, i) => {
            const ok = campUnlocked(i), won = m.camps.won[i] || [];
            return `<div class="camp ${ok ? '' : 'locked'} ${ok && pick.camp === i ? 'sel' : ''}" data-campaign="${i}">
              <div class="rn">${i + 1}. ${esc(cp.name)} ${m.camps.done[i] ? '<span class="g small">✓ beaten</span>' : ''}</div>
              <div class="small">${ok ? esc(cp.desc) : i === 0 ? 'Locked: win a run first.' : `Locked: beat ${esc(CAMPAIGNS[i - 1].name)} first.`}</div>
              ${ok ? `<div class="small dim" style="margin-top:4px">${cp.notes.map(esc).join(' · ')} · ${cp.budget} build points · +${cp.reward} Data for a win</div>` : ''}
              ${won.length ? `<div class="small y">Beaten with ${won.map(k => RUNNERS[k].name).join(', ')}</div>` : ''}</div>`;
          }).join('')}</div>
          <div class="btnrow" style="margin-top:10px"><button class="primary" data-act="newcampaign" ${campUnlocked(pick.camp) ? '' : 'disabled'}>Start campaign as ${RUNNERS[pick.runner].name}</button></div>
        </div>
        <div class="panel">
          <h2>Records</h2>
          <div>Runs <b class="c">${m.runs}</b> · Wins <b class="g">${m.wins}</b> · Best floor <b class="y">${m.bestFloor}</b></div>
          <div style="margin-top:10px">Data <b class="g">${m.data}</b>${nu ? ` / ${nu.at} for the next unlock` : ' · everything unlocked'}</div>
          <div class="databar"><i style="width:${pct}%"></i></div>
          <h3 style="margin-top:14px">Unlocks</h3>
          ${UNLOCKS.map(u => `<div class="small" style="margin:5px 0">${m.data >= u.at ? '<span class="g">✓</span>' : `<span class="dim">${u.at}</span>`} <b>${esc(u.name)}</b> <span class="dim">${esc(u.desc)}</span></div>`).join('')}
          <p class="small dim" style="margin-top:12px">Data comes from every run: 1 per floor, 10 per elite, 25 per boss, 50 for a win (plus 5 per Threat level).</p>
          ${S.last ? `<div class="small" style="margin-top:8px">Last run: ${S.last.win ? '<span class="g">Victory</span>' : `<span class="bad">Lost on floor ${S.last.floor}</span>`} · +${S.last.earned} Data</div>` : ''}
          <div class="btnrow" style="margin-top:16px"><button class="danger" data-act="wipe">Wipe save</button></div>
        </div>
      </div>`;
  },

  // ---------- Map ----------
  renderMap() {
    const run = S.run, nodes = run.map.nodes, reach = reachable(run);
    const W = 700, ROWH = 74, H = FLOORS * ROWH + 40;
    const pos = (r, c) => {
      const jx = ((r * 37 + c * 91 + run.layer * 13) % 17) - 8, jy = ((r * 53 + c * 29) % 11) - 5;
      return r === FLOORS - 1 ? [W / 2, 40] : [60 + c * ((W - 120) / (COLS - 1)) + jx, H - 40 - r * ROWH + jy];
    };
    const path = run.path || [];
    const visited = new Set(path.filter(p => p.layer === run.layer).map(p => `${p.r},${p.c}`));
    let lines = '', circles = '';
    for (const row of nodes) for (const n of row) {
      if (!n) continue;
      const [x, y] = pos(n.r, n.c);
      for (const nc of n.next) {
        const [x2, y2] = pos(n.r + 1, nc);
        const taken = visited.has(`${n.r},${n.c}`) && visited.has(`${n.r + 1},${nc}`);
        lines += `<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke="${taken ? '#00ff66' : 'rgba(0,255,255,0.28)'}" stroke-width="${taken ? 4 : 2}" ${taken ? '' : 'stroke-dasharray="5 5"'}/>`;
      }
    }
    for (const row of nodes) for (const n of row) {
      if (!n) continue;
      const [x, y] = pos(n.r, n.c), st = NODE_STYLE[n.type];
      const isReach = reach.includes(n), here = run.pos && run.pos.r === n.r && run.pos.c === n.c;
      const past = !isReach && run.pos && n.r <= run.pos.r && !here;
      const rad = n.type === 'boss' ? 30 : 19;
      circles += `<g class="mnode ${isReach ? 'reach' : ''} ${past ? 'past' : ''} ${here ? 'here' : ''}" ${isReach ? `data-node="${n.r},${n.c}"` : ''} style="color:${st.col}"
        data-tip="${st.name}${n.type === 'boss' ? ': ' + esc(bossLabel(layerBoss(run))) : ''}">
        <circle class="ring" cx="${x}" cy="${y}" r="${rad}" stroke="${st.col}"/>
        <text x="${x}" y="${y + (n.type === 'boss' ? 9 : 6)}" text-anchor="middle" font-size="${n.type === 'boss' ? 28 : 18}" fill="${st.col}">${st.g}</text>
        ${visited.has(`${n.r},${n.c}`) && !here ? `<circle cx="${x}" cy="${y}" r="5" fill="#00ff66"/>` : ''}</g>`;
    }
    $('#screen').innerHTML = `
      <div class="map-wrap">
        <div class="map-box" id="mapbox" style="max-height:calc(100vh - 150px);overflow-y:auto">
          <svg viewBox="0 0 ${W} ${H}">${lines}${circles}</svg></div>
        <div class="panel legend">
          <h2>${esc(layerName(run))}</h2>
          <div class="small dim" style="margin-bottom:8px">Layer ${run.layer + 1} of ${layerCount(run)}. Pick a glowing node. Climb to the boss at the top: <b class="m">${esc(bossLabel(layerBoss(run)))}</b>.</div>
          ${Object.entries(NODE_STYLE).map(([k, s]) => `<div><span class="lg" style="color:${s.col}">${s.g}</span>${s.name}</div>`).join('')}
          <p class="small dim">Elites drop mods. Repairs heal or upgrade. Markets sell cards, mods, scripts and card removal.</p>
        </div>
      </div>`;
    const box = $('#mapbox'), row = run.pos ? run.pos.r + 1 : 0;
    box.scrollTop = Math.max(0, ((H - 40 - row * ROWH) / H) * box.scrollHeight - box.clientHeight * 0.6);
  },

  // ---------- Combat ----------
  fmt(inst, target) {
    const run = S.run, c = run && run.combat;
    const num = (val, base) => (val > base ? `<span class="num up">${val}</span>` : val < base ? `<span class="num down">${val}</span>` : `${val}`);
    return {
      d: (n, multi) => (c ? num(previewDamage(run, n, multi ? null : target, multi), n) : `${n}`),
      b: n => `${n}`,
      heat: c ? c.heat : 0, played: c ? Math.max(0, c.playedTurn) : 0, links: c ? c.linksTurn : 0,
      fw: c ? c.fw : 0, drones: c ? c.st.drones || 0 : 0, incoming: c ? incomingAtk(run) : 0,
    };
  },
  cardHTML(inst, o = {}) {
    const d = CARDS[inst.key], run = S.run, col = inst.color || d.c;
    const base = inst.up && d.costUp != null ? d.costUp : d.cost;
    const cost = o.combat ? cardCost(run, inst) : base;
    let text = d.text(inst.up, UI.fmt(inst, o.target));
    const kws = new Set();
    const linkNow = o.combat && run.combat && wouldLink(run, inst);   // "Link" only lights up when this card would Link now.
    text = text.replace(/\b(Link|Hot|Purge|Cache|Install|Prism|Unplayable)\b/g, (w) => { kws.add(w); return `<b class="kw ${w === 'Hot' ? 'hot' : ''} ${w === 'Link' ? (linkNow ? 'link on' : 'link') : ''}">${w}</b>`; });
    for (const st of ['Exposed', 'Glitched', 'Corrode', 'Boost', 'Jam', 'Firewall', 'Heat', 'Cycle', 'Drone', 'Spikes']) if (text.includes(st)) kws.add(st);
    const tip = [o.tip, ...[...kws].map(k => KEYWORDS[k]).filter(Boolean)].filter(Boolean).join('\n');
    const scr = inst.color && inst.color !== d.c ? ' (scrambled)' : '';
    return `<div class="card ${col} ${inst.up ? 'up' : ''} ${o.cls || ''}" ${o.attrs || ''} ${tip ? `data-tip="${esc(tip)}"` : ''}>
      ${cost >= 0 ? `<div class="cost ${cost < base ? 'cheaper' : ''}">${cost}</div>` : ''}
      <div class="cname">${esc(d.name)}${inst.up ? '+' : ''}</div>
      <div class="ctype">${COLOR_NAME[col]}${scr} · ${TYPE_NAME[d.type]}</div>
      <div class="ctext">${text}</div>
      <div class="crar ${d.r}">${d.r === 'starter' ? '' : d.r}</div></div>`;
  },
  renderCombat() {
    const run = S.run, c = run.combat;
    if (!c) return;
    const sel = UI.sel, targeting = sel && ((sel.kind === 'card' && c.hand[sel.idx] && needsTarget(c.hand[sel.idx])) || (sel.kind === 'script' && SCRIPTS[run.scripts[sel.slot]] && SCRIPTS[run.scripts[sel.slot]].tgt));
    const foesHTML = c.enemies.map(e => {
      const d = ENEMIES[e.key];
      if (!e.alive && !(d.head && e.reboot > 0)) return e.fled ? '' : `<div class="foe dead ${d.elite ? 'elite' : ''} ${d.boss ? 'boss' : ''}" data-uid="${e.uid}"><div class="glyph" style="color:${d.color}">${d.glyph}</div><div class="fname">${esc(e.name)}</div></div>`;
      if (!e.alive) return `<div class="foe dead boss" data-uid="${e.uid}"><div class="glyph" style="color:${d.color}">${d.glyph}</div><div class="fname">${esc(e.name)}</div><div class="reboot">Rebooting in ${e.reboot}</div></div>`;
      const ints = c.phase === 'player' || true ? intentInfo(run, e) : [];
      const sts = Object.entries(e.st).filter(([k, n]) => n > 0).map(([k, n]) => `<span class="stchip ${STATUS_INFO[k].cls}" data-tip="${esc(STATUS_INFO[k].name + ': ' + STATUS_INFO[k].tip)}">${STATUS_INFO[k].name}${k === 'jammed' ? '' : ' ' + n}</span>`).join('');
      return `<div class="foe ${d.elite ? 'elite' : ''} ${d.boss ? 'boss' : ''} ${targeting ? 'targetable' : ''}" data-uid="${e.uid}" data-tip="${esc(UI.foeDetails(run, e))}">
        <div class="intents">${e.st.jammed ? `<span class="intent def" data-tip="Jammed: this intent will fizzle.">JAMMED</span>` : ints.map(it => `<span class="intent ${it.icon}" data-tip="${esc(it.tip)}">${INTENT_GLYPH[it.icon]} ${it.text}</span>`).join('')}</div>
        <div class="glyph" style="color:${d.color}">${d.glyph}</div>
        <div class="fname">${esc(e.name)}</div>
        ${UI.vitals(e.hp, e.maxHp, e.fw, false)}
        <div class="statuses">${sts}</div></div>`;
    }).join('');
    const hotT = hotAt(run, c);
    const heatCells = Array.from({ length: 10 }, (_, i) => `<i class="${i < c.heat ? 'on' : ''} ${i < c.heat && c.heat >= hotT ? 'hot' : ''} ${i < c.heat && c.heat >= 8 ? 'crit' : ''} ${i === hotT ? 'mark' : ''}"></i>`).join('');
    const psts = Object.entries(c.st).filter(([k, n]) => n > 0).map(([k, n]) => `<span class="stchip ${STATUS_INFO[k].cls}" data-tip="${esc(STATUS_INFO[k].name + ': ' + STATUS_INFO[k].tip)}">${STATUS_INFO[k].name} ${n}</span>`).join('');
    const powers = c.powers.map(p => `<span class="power" data-tip="${esc(CARDS[p.key].name + (p.u ? '+' : '') + '\n' + CARDS[p.key].text(p.u, UI.fmt()).replace(/<[^>]+>/g, ''))}">${esc(CARDS[p.key].name)}${p.u ? '+' : ''}</span>`).join('');
    const hand = c.hand.map((inst, i) => {
      const why = cantPlay(run, inst);
      const link = !why && wouldLink(run, inst) && linkMatters(run, inst);
      const isSel = sel && sel.kind === 'card' && sel.idx === i;
      const target = UI.hoverFoe ? c.enemies.find(e => e.uid === UI.hoverFoe) : (c.enemies.filter(e => e.alive).length === 1 ? c.enemies.find(e => e.alive) : null);
      return UI.cardHTML(inst, { combat: true, target, cls: `${why ? 'off' : ''} ${link ? 'linkable' : ''} ${isSel ? 'sel' : ''}`,
        attrs: `data-hand="${i}"`, tip: why ? `✕ ${why}` : '' });
    }).join('');
    const lc = c.lastColor;
    const ocLeft = maxOverclocks(run, c) - c.overclocks;
    $('#screen').innerHTML = `
      <div class="combat">
        <div class="foes">${foesHTML}</div>
        <div class="chainbar">${powerFlag(c, 'allLink') ? `<b class="g">Perfect Chain</b>: every card you play Links. Links this turn: <b class="g">${c.linksTurn}</b>` : c.forceLink > 0 ? `<b class="g">Forced Link</b>: your next ${c.forceLink > 1 ? c.forceLink + ' cards Link' : 'card Links'}, whatever its colour.` : lc ? `Chain: <b style="color:${{ M: '#ff00ff', C: '#00ffff', Y: '#ffe600', P: '#ffffff' }[lc]}">${COLOR_NAME[lc]}</b> · play ${lc === 'P' ? 'any colour' : COLOR_NAME[lc] + ' or Prism'} to Link · Links this turn: <b class="g">${c.linksTurn}</b>` : c.playedTurn === 0 && modFlag(run, 'firstLinks') ? `<b class="g">Prism Shard</b>: the first card you play this turn Links.` : `<span class="dim">Play two cards of the same colour in a row to Link.</span>`}</div>
        <div class="pzone">
          <div class="pstat" id="pstat">
            <div class="row"><b>${RUNNERS[run.runner].name}</b>${psts ? `<span class="statuses" style="margin:0">${psts}</span>` : ''}</div>
            ${UI.vitals(run.hp, run.maxHp, c.fw, true)}
            <div class="row small" style="margin-top:8px" data-tip="Heat: Overclocking and some cards add Heat. Cards with Hot get a bonus at ${hotT}+ Heat (the magenta mark). At 10 you Meltdown: lose ${MELT_DMG} Integrity, Heat resets, and a Burnout joins your discard pile. Cools by ${2 + modFlag(run, 'cool')} at the end of your turn.">
              <span>HEAT <b class="${c.heat >= hotT ? 'y' : ''}">${c.heat}</b>/10 ${c.heat >= hotT ? '<b class="y">HOT</b>' : ''}</span><span class="dim">Hot at ${hotT}</span></div>
            <div class="heatbar">${heatCells}</div>
            ${powers ? `<div class="powers">${powers}</div>` : ''}
          </div>
          <div class="ctrls">
            <div data-tip="Cycles: spend them to play cards. Refills to ${BASE_CYCLES + modFlag(run, 'cycles')} each turn."><div class="cycles">${c.cycles}</div><div class="small dim" style="text-align:center">CYCLES</div></div>
            <button class="warn" data-act="overclock" ${canOverclock(run) ? '' : 'disabled'} data-tip="Overclock [O]: +1 Cycle, +${Math.max(0, 3 + modFlag(run, 'overclockHeat'))} Heat. ${ocLeft} left this turn.">Overclock ${ocLeft > 1 ? '×' + ocLeft : ''}</button>
            <button class="primary endturn" data-act="endturn" ${c.phase === 'player' && !c.over ? '' : 'disabled'}>${c.phase === 'enemy' ? 'Enemy turn…' : 'End turn'}</button>
          </div>
          <div class="piles">
            <button data-pile="draw" data-tip="Draw pile (shown sorted, not in order)">Draw ${c.draw.length}</button>
            <button data-pile="discard">Discard ${c.discard.length}</button>
            <button data-pile="purged" data-tip="Purged and installed cards (gone for this combat)">Purged ${c.purged.length}</button>
          </div>
        </div>
        <div class="hand">${hand || '<span class="dim" style="align-self:center">No cards in hand.</span>'}</div>
      </div>`;
  },

  // The enemy popup: its live numbers, what it does next, its statuses, and every move it can make.
  foeDetails(run, e) {
    const d = ENEMIES[e.key], lines = [];
    lines.push(e.name.toUpperCase() + (d.boss ? ' · BOSS' : d.elite ? ' · ELITE' : ''));
    lines.push(`Integrity ${e.hp}/${e.maxHp}${e.fw ? ` · Firewall ${e.fw}` : ''}`);
    const next = intentInfo(run, e).map(it => it.tip);
    if (e.st.jammed) lines.push('Next: nothing (Jammed)');
    else if (next.length) lines.push(`Next: ${next.join(', ')}`);
    const sts = Object.entries(e.st).filter(([k, n]) => n > 0 && k !== 'jammed')
      .map(([k, n]) => `${STATUS_INFO[k].name} ${n}: ${STATUS_INFO[k].tip.split('. ')[0].replace(/\.$/, '')}`);
    if (sts.length) lines.push('', ...sts);
    lines.push('', 'Moves');
    for (const k of Object.keys(d.moves)) {
      const txt = intentInfo(run, Object.assign({}, e, { intent: k })).map(it => it.tip).join(', ');
      lines.push(`· ${k[0].toUpperCase() + k.slice(1)}: ${txt || 'special'}`);
    }
    if (FOE_TIPS[e.key]) lines.push('', FOE_TIPS[e.key]);
    return lines.join('\n');
  },

  // Integrity bar with a Firewall chip beside it. Firewall also shows as a cyan band over the bar.
  vitals(hp, maxHp, fw, isPlayer) {
    const tip = isPlayer ? 'Your Firewall: absorbs damage before your Integrity. Clears at the start of your turn.'
      : 'Firewall: absorbs your damage before its Integrity. Clears at the start of its turn.';
    return `<div class="vitals ${fw ? 'shielded' : ''}">
      <div class="fwchip ${fw ? '' : isPlayer ? 'zero' : 'none'}" data-tip="${tip}"><span>⛨</span><b>${fw}</b></div>
      <div class="hpbar ${isPlayer ? 'p' : ''}" data-tip="Integrity ${hp}/${maxHp}${fw ? `, plus ${fw} Firewall` : ''}">
        <i style="width:${Math.max(0, (hp / maxHp) * 100)}%"></i>
        ${fw ? `<s style="width:${Math.min(100, (fw / maxHp) * 100)}%"></s>` : ''}
        <span>${hp}/${maxHp}</span></div></div>`;
  },

  clickCard(i) {
    const run = S.run, c = run.combat;
    if (UI.busy || !c || c.phase !== 'player') return;
    const inst = c.hand[i]; if (!inst) return;
    const why = cantPlay(run, inst);
    if (why) { UI.shake(`[data-hand="${i}"]`); UI.toast(why); return; }
    if (UI.sel && UI.sel.kind === 'card' && UI.sel.idx === i) { UI.sel = null; UI.render(); return; }
    const alive = c.enemies.filter(e => e.alive);
    if (needsTarget(inst) && alive.length > 1) { UI.sel = { kind: 'card', idx: i }; UI.render(); return; }
    UI.sel = null;
    UI.act(() => playCard(run, i, alive[0] && alive[0].uid));
  },
  clickFoe(uid) {
    const run = S.run, sel = UI.sel;
    if (!sel || UI.busy) return;
    UI.sel = null; UI.hoverFoe = null;
    if (sel.kind === 'card') UI.act(() => playCard(run, sel.idx, uid));
    if (sel.kind === 'script') UI.act(() => useScript(run, sel.slot, uid));
  },
  clickScript(slot) {
    const run = S.run, c = run.combat, key = run.scripts[slot];
    if (!key) return;
    if (!c || run.screen !== 'combat') { UI.toast('Scripts run in combat.'); return; }
    if (UI.busy || c.phase !== 'player') return;
    const s = SCRIPTS[key], alive = c.enemies.filter(e => e.alive);
    if (s.tgt && alive.length > 1) { UI.sel = { kind: 'script', slot }; UI.render(); return; }
    UI.act(() => useScript(run, slot, alive[0] && alive[0].uid));
  },
  async endTurn() {
    const run = S.run;
    if (UI.busy || !run.combat || run.combat.phase !== 'player') return;
    UI.sel = null;
    UI.act(() => endPlayerTurn(run));
    if (run.combat && run.combat.phase === 'enemy') await UI.enemyPhase();
  },
  async enemyPhase() {
    const run = S.run;
    UI.busy = true; UI.render();
    await sleep(350);
    while (S.run === run && run.combat && run.combat.phase === 'enemy') {
      const c = run.combat, idx = c.enemyIdx;
      const more = enemyStep(run);
      Save.write(); UI.render(); UI.flushFx();
      if (!more) break;
      await sleep(520);
    }
    UI.busy = false; UI.render(); UI.flushFx();
    UI.checkCombatOver();
  },
  checkCombatOver() {
    const run = S.run;
    if (!run || !run.combat || !run.combat.over || UI.ending) return;
    UI.ending = true; UI.busy = true;
    const win = run.combat.over === 'victory';
    setTimeout(() => UI.banner(win ? 'SIGNAL CLEAR' : 'FLATLINED', win ? 'good' : 'bad'), 300);
    setTimeout(() => {
      const res = finishCombat(run);
      if (res) UI.showLast = true;
      UI.ending = false; UI.busy = false; UI.sel = null;
      Save.write(); UI.render(); UI.flushFx();
    }, 1500);
  },

  // ---------- Reward ----------
  renderReward() {
    const run = S.run, rw = run.reward;
    rw.taken = rw.taken || {};
    const items = [];
    if (rw.credits) items.push(`<div class="ritem ${rw.taken.credits ? 'taken' : ''}"><span>¢ <b class="y">${rw.credits}</b> credits</span>
      <button data-rw="credits" ${rw.taken.credits ? 'disabled' : ''}>${rw.taken.credits ? 'Taken' : 'Take'}</button></div>`);
    if (rw.mod) items.push(`<div class="ritem ${rw.taken.mod ? 'taken' : ''}"><span><span class="modchip">${MODS[rw.mod].glyph}</span> <b>${esc(MODS[rw.mod].name)}</b> <span class="dim">${esc(MODS[rw.mod].text)}</span></span>
      <button data-rw="mod" ${rw.taken.mod ? 'disabled' : ''}>${rw.taken.mod ? 'Taken' : 'Take'}</button></div>`);
    if (rw.script) items.push(`<div class="ritem ${rw.taken.script ? 'taken' : ''}"><span>Script <b class="c">${esc(SCRIPTS[rw.script].name)}</b> <span class="dim">${esc(SCRIPTS[rw.script].text)}</span></span>
      <button data-rw="script" ${rw.taken.script || !run.scripts.includes(null) ? 'disabled' : ''}>${rw.taken.script ? 'Taken' : run.scripts.includes(null) ? 'Take' : 'Slots full'}</button></div>`);
    rw.cards.forEach((set, si) => {
      const done = rw.taken['cards' + si];
      items.push(`<div class="panel" style="border-color:${done ? 'rgba(0,255,102,0.3)' : ''}">
        <div class="btnrow" style="justify-content:space-between"><h3 style="margin:0">${done ? (done === 'skip' ? 'Skipped' : 'Added to your deck') : 'Choose a card to add to your deck'}</h3>
          ${done ? '' : `<button data-rw="skip${si}">Skip</button>`}</div>
        ${done ? '' : `<div class="cardrow">${set.map((cc, ci) => UI.cardHTML({ key: cc.key, up: cc.up }, { attrs: `data-rwcard="${si},${ci}"` })).join('')}</div>`}</div>`);
    });
    if (rw.bossMods && rw.bossMods.length) {
      const done = rw.taken.boss;
      items.push(`<div class="panel" style="border-color:var(--magenta)"><h3>${done ? `Installed ${esc(MODS[done].name)}` : 'Boss core: choose one'}</h3>
        ${done ? '' : `<div class="shop-grid">${rw.bossMods.map(k => `<div class="modcard boss" data-bossmod="${k}"><div class="mg">${MODS[k].glyph}</div><b>${esc(MODS[k].name)}</b><div class="small">${esc(MODS[k].text)}</div></div>`).join('')}</div>`}</div>`);
    }
    const title = { fight: 'Signal clear', elite: 'Elite down', boss: 'Boss down', cache: 'Data cache' }[rw.kind];
    $('#screen').innerHTML = `<div class="center-col">
      <h2>${title}</h2>
      ${rw.kind === 'boss' ? `<div class="small">You heal 75% of your missing Integrity as you descend to ${run.layer < layerCount(run) - 1 ? esc(layerName(run, run.layer + 1)) : 'the surface'}.</div>` : ''}
      ${items.join('')}
      <div class="btnrow" style="justify-content:flex-end"><button class="primary" data-act="leavereward">${rw.kind === 'boss' ? (run.layer >= layerCount(run) - 1 ? (run.camp != null ? 'Finish the campaign' : 'Finish the run') : 'Descend') : 'Continue'}</button></div></div>`;
  },
  takeReward(what) {
    const run = S.run, rw = run.reward; rw.taken = rw.taken || {};
    UI.act(() => {
      if (what === 'credits' && !rw.taken.credits) { run.credits += rw.credits; rw.taken.credits = true; }
      if (what === 'mod' && !rw.taken.mod) { gainMod(run, rw.mod); rw.taken.mod = true; }
      if (what === 'script' && !rw.taken.script && gainScript(run, rw.script)) rw.taken.script = true;
      if (what.startsWith('skip')) rw.taken['cards' + what.slice(4)] = 'skip';
    });
  },
  async leaveReward() {
    const run = S.run, rw = run.reward; rw.taken = rw.taken || {};
    if (rw.bossMods && rw.bossMods.length && !rw.taken.boss) {
      if (!await UI.ask({ title: 'Leave the boss core?', body: 'You haven\'t chosen a boss mod. They are powerful.', ok: 'Leave it' })) return;
    }
    UI.act(() => {
      if (rw.credits && !rw.taken.credits) run.credits += rw.credits;
      if (rw.kind === 'cache' && rw.mod && !rw.taken.mod) gainMod(run, rw.mod);
      const res = leaveReward(run);
      if (res) UI.showLast = true;
    });
  },

  // ---------- Market ----------
  renderMarket() {
    const run = S.run, m = run.market;
    const cards = m.cards.map((it, i) => `<div class="shop-item ${it.sold ? 'sold' : ''}">${UI.cardHTML({ key: it.key, up: it.up }, { attrs: `data-buy="cards,${i}"` })}
      <span class="price ${it.sale ? 'sale' : ''}">${it.cost} cr${it.sale ? ' SALE' : ''}</span></div>`).join('');
    const mods = m.mods.map((it, i) => `<div class="shop-item ${it.sold ? 'sold' : ''}"><div class="modcard" data-buy="mods,${i}"><div class="mg">${MODS[it.key].glyph}</div><b>${esc(MODS[it.key].name)}</b><div class="small">${esc(MODS[it.key].text)}</div></div><span class="price">${it.cost} cr</span></div>`).join('');
    const scripts = m.scripts.map((it, i) => `<div class="shop-item ${it.sold ? 'sold' : ''}"><div class="modcard" style="border-color:var(--cyan)" data-buy="scripts,${i}"><b class="c">${esc(SCRIPTS[it.key].name)}</b><div class="small">${esc(SCRIPTS[it.key].text)}</div></div><span class="price">${it.cost} cr</span></div>`).join('');
    $('#screen').innerHTML = `<div class="center-col" style="max-width:1100px">
      <div class="btnrow" style="justify-content:space-between"><h2 style="margin:0">Black Market</h2><span>You have <b class="y">${run.credits}</b> credits</span></div>
      <div class="panel"><h3>Programs</h3><div class="shop-grid">${cards}</div></div>
      <div class="panel" style="border-color:var(--yellow)"><h3>Mods</h3><div class="shop-grid">${mods}</div></div>
      <div class="panel" style="border-color:var(--cyan)"><h3>Scripts</h3><div class="shop-grid">${scripts}</div>
        <div class="btnrow" style="margin-top:14px"><button data-act="remove" ${m.removeUsed || run.credits < removeCost(run) ? 'disabled' : ''}>Remove a card · ${removeCost(run)} cr</button>
        <span class="small dim">${m.removeUsed ? 'Used here.' : 'Once per market. Costs 25 more each time.'}</span></div></div>
      <div class="btnrow" style="justify-content:flex-end"><button class="primary" data-act="leavemarket">Leave</button></div></div>`;
  },
  async buy(kind, i) {
    const run = S.run, it = run.market[kind][i];
    if (!it || it.sold) return;
    if (run.credits < it.cost) { UI.toast('Not enough credits'); return; }
    if (kind === 'scripts' && !run.scripts.includes(null)) { UI.toast('Script slots full'); return; }
    const name = kind === 'cards' ? CARDS[it.key].name : kind === 'mods' ? MODS[it.key].name : SCRIPTS[it.key].name;
    if (!await UI.ask({ title: `Buy ${name}?`, body: `<p>Cost: <b class="y">${it.cost} cr</b> (you have ${run.credits}).</p>`, ok: 'Buy' })) return;
    UI.act(() => buy(run, kind, i));
  },
  removeService() {
    const run = S.run, cost = removeCost(run);
    UI.openPicker('remove', 1, `Remove a card (${cost} cr)`, picked => {
      if (!picked) return;
      run.credits -= cost; run.removeCost += 25; run.market.removeUsed = true;
    });
  },

  // ---------- Campaign deck building ----------
  renderDraft() {
    const run = S.run, d = run.draft, cp = CAMPAIGNS[run.camp];
    const og = $('.draftgrid'), ol = $('.dlist');
    const keep = og && UI._draftFilter === d.filter ? { grid: og.scrollTop, list: ol ? ol.scrollTop : 0, win: window.scrollY } : null;
    const budget = draftBudget(run), spent = draftSpent(run), deck = draftDeck(run);
    const filters = [['all', 'All'], ['mine', RUNNERS[run.runner].name], ['M', 'Magenta'], ['C', 'Cyan'], ['Y', 'Yellow'], ['P', 'Prism']];
    const pool = draftPool(run).filter(c => d.filter === 'all' || (d.filter === 'mine' ? c.tag === run.runner : c.c === d.filter));
    const grid = pool.map(c => {
      const why = draftBlock(run, c.key), have = d.picks.filter(k => k === c.key).length;
      return `<div class="shop-item draftitem ${why ? 'full' : ''}">${UI.cardHTML({ key: c.key, up: false }, { cls: 'mini', attrs: `data-dadd="${c.key}"`, tip: why ? '✕ ' + why : 'Click to add' })}
        <span class="price">${DRAFT_COST[c.r]} BP${have ? ` · ×${have}` : ''}</span></div>`;
    }).join('');
    const tipOf = k => esc(CARDS[k].name + '\n' + CARDS[k].text(false, UI.fmt()).replace(/<[^>]+>/g, ''));
    const row = (k, extra) => `<div class="drow ${CARDS[k].c}" data-tip="${tipOf(k)}" ${extra || ''}><span class="dname">${esc(CARDS[k].name)}</span>`;
    const core = CORE_DECK[run.runner].map(k => `${row(k)}<span class="dim small">core</span></div>`).join('');
    const basics = ['strike', 'guard'].map(k => `${row(k)}<span class="small">+${d.basics[k]}</span>
      <button class="tiny" data-dbasic="${k},-1" ${d.basics[k] ? '' : 'disabled'}>−</button><button class="tiny" data-dbasic="${k},1" ${d.basics[k] < DRAFT_BASICS ? '' : 'disabled'}>+</button></div>`).join('');
    const picks = d.picks.map((k, i) => `${row(k, `data-ddel="${i}"`)}<span class="small dim">${DRAFT_COST[CARDS[k].r]} BP ✕</span></div>`).join('');
    $('#screen').innerHTML = `<div class="draft">
      <div class="panel dpool">
        <div class="btnrow" style="justify-content:space-between"><h2 style="margin:0">${esc(cp.name)}: build your deck</h2>
          <span>Budget <b class="${spent >= budget ? 'bad' : 'y'}">${budget - spent}</b> / ${budget} BP</span></div>
        <div class="small dim">Common ${DRAFT_COST.common} · Uncommon ${DRAFT_COST.uncommon} · Rare ${DRAFT_COST.rare} build points. Up to ${DRAFT_COPIES} of each card and ${DRAFT_RARES} rares. Unspent points become ${DRAFT_CREDIT} credits each.</div>
        <div class="btnrow filters" style="margin:10px 0">${filters.map(([k, n]) => `<button class="${d.filter === k ? 'sel' : ''}" data-dfilter="${k}">${n}</button>`).join('')}</div>
        <div class="draftgrid">${grid || '<span class="dim">No cards here.</span>'}</div>
      </div>
      <div class="panel ddeck">
        <h3 style="margin-top:0">Your deck <b class="${deck.length < DRAFT_MIN ? 'bad' : 'g'}">${deck.length}</b> <span class="dim small">(min ${DRAFT_MIN})</span></h3>
        <div class="small dim">${RUNNERS[run.runner].name} · ${run.maxHp} Integrity · ${esc(MODS[RUNNERS[run.runner].mod].name)}</div>
        <div class="dlist">${core}${basics}${picks || '<div class="small dim" style="margin:8px 0">Pick cards on the left. Click a pick here to take it back.</div>'}</div>
        <div class="btnrow" style="justify-content:flex-end;margin-top:12px"><button class="primary" data-act="draftdone" ${deck.length < DRAFT_MIN ? 'disabled' : ''}>Jack in</button></div>
      </div></div>`;
    // Re-rendering replaces the grid, so put the scroll back where it was (unless the filter changed).
    if (keep) { const g = $('.draftgrid'), l = $('.dlist'); if (g) g.scrollTop = keep.grid; if (l) l.scrollTop = keep.list; window.scrollTo(0, keep.win); }
    UI._draftFilter = d.filter;
  },

  // ---------- Repair ----------
  renderRepair() {
    const run = S.run;
    $('#screen').innerHTML = `<div class="center-col"><h2>Repair node</h2>
      <div class="small dim">A quiet relay. Time to patch your rig or polish your code. Choose one.</div>
      ${repairOptions(run).map(o => `<div class="choice" data-repair="${o.key}"><b>${o.name}</b><span>${esc(o.desc)}</span></div>`).join('')}</div>`;
  },
  doRepair(key) {
    const run = S.run;
    if (key === 'optimise') {
      UI.openPicker('upgrade', 1, 'Optimise: upgrade a card', picked => { if (picked) run.screen = 'map'; });
      return;
    }
    UI.act(() => doRepair(run, key));
  },

  // ---------- Event ----------
  renderEvent() {
    const run = S.run, ev = eventDef(run), done = run.event.done;
    $('#screen').innerHTML = `<div class="center-col"><h2>${esc(ev.title)}</h2>
      <div class="panel" style="border-color:var(--cyan)"><div class="event-text">${esc(ev.text)}</div></div>
      ${done ? `<div class="small">You chose <b class="y">${esc(ev.choices[run.event.chosen].label)}</b>.</div>
        <div class="btnrow" style="justify-content:flex-end"><button class="primary" data-act="leaveevent">Continue</button></div>`
      : ev.choices.map((ch, i) => { const ok = !ch.can || ch.can(run); return `<div class="choice ${ok ? '' : 'no'}" data-choice="${i}"><b>${esc(ch.label)}</b><span>${esc(ch.desc)}</span></div>`; }).join('')}
    </div>`;
  },
  chooseEvent(i) {
    const run = S.run;
    let res = null;
    UI.act(() => { res = chooseEvent(run, i); });
    if (res && res.pick) UI.openPicker(res.pick, res.n || 1, { remove: 'Remove a card', upgrade: 'Upgrade a card', duplicate: 'Duplicate a card', transform: 'Transform a card' }[res.pick], () => {}, true);
  },

  // ---------- Run over ----------
  renderOver() {
    const L = S.last;
    $('#screen').innerHTML = `<div class="center-col">
      <div class="logo" style="font-size:40px;color:${L.win ? '#00ff66' : '#ff3366'};text-shadow:0 0 18px ${L.win ? '#00ff66' : '#ff3366'}">${L.win ? (L.camp != null ? 'CAMPAIGN COMPLETE' : 'STATIC PURGED') : 'FLATLINED'}</div>
      <div class="panel">
        <div>${RUNNERS[L.runner].name} · ${L.camp != null ? 'Campaign: ' + esc(CAMPAIGNS[L.camp].name) : 'Threat ' + L.threat} · reached floor <b class="c">${L.floor}</b>${L.killedBy && !L.win ? ` · taken down by <b class="bad">${esc(L.killedBy)}</b>` : ''}</div>
        <div style="margin-top:8px">Kills <b>${L.stats.kills}</b> · Elites <b class="y">${L.stats.elites}</b> · Bosses <b class="m">${L.stats.bosses}</b> · Deck ${L.deck} cards</div>
        <div style="margin-top:8px">Mods: ${L.mods.map(k => `<span class="modchip" data-tip="${esc(MODS[k].name + '\n' + MODS[k].text)}">${MODS[k].glyph}</span>`).join(' ')}</div>
        <h3 style="margin-top:14px">+${L.earned} Data <span class="dim">(total ${S.meta.data})</span></h3>
        ${L.newUnlocks.length ? `<div class="unlocks">${L.newUnlocks.map(n => `<div class="y">★ Unlocked: <b>${esc(n)}</b></div>`).join('')}</div>` : ''}
        ${L.win && L.camp == null && S.meta.threat[L.runner] > L.threat ? `<div class="m" style="margin-top:6px">★ Threat ${S.meta.threat[L.runner]} unlocked for ${RUNNERS[L.runner].name}</div>` : ''}
      </div>
      <div class="btnrow" style="justify-content:flex-end"><button class="primary" data-act="totitle">Back to title</button></div></div>`;
  },

  // ---------- Overlay: deck view / pile view / picker ----------
  openDeck(list, title) {
    const sorted = list.slice().sort((a, b) => 'MCYPW'.indexOf(CARDS[a.key].c) - 'MCYPW'.indexOf(CARDS[b.key].c) || CARDS[a.key].name.localeCompare(CARDS[b.key].name));
    $('#overlay').innerHTML = `<div class="ohead"><h2 style="margin:0">${esc(title)} (${list.length})</h2><button data-act="closeov">Close</button></div>
      <div class="ogrid">${sorted.map(inst => UI.cardHTML(inst, { cls: 'mini' })).join('') || '<span class="dim">Empty.</span>'}</div>`;
    $('#overlay').classList.remove('hidden');
    UI.picker = null;
  },
  // op: remove | upgrade | duplicate | transform. onDone(picked: bool). mandatory: no cancel button.
  openPicker(op, n, title, onDone, mandatory = false) {
    const run = S.run;
    const list = run.deck.filter(cd => canOp(op, cd));
    if (!list.length) { UI.toast('No cards can be chosen.'); onDone(false); return; }
    UI.picker = { op, n, onDone, mandatory };
    $('#overlay').innerHTML = `<div class="ohead"><h2 style="margin:0">${esc(title)}</h2>${mandatory ? '' : '<button data-act="cancelpick">Cancel</button>'}</div>
      <div class="ogrid">${list.map(inst => UI.cardHTML(op === 'upgrade' ? { ...inst, up: true } : inst, { cls: 'pickable', attrs: `data-pick="${inst.id}"` })).join('')}</div>
      ${op === 'upgrade' ? '<p class="small dim" style="text-align:center">Shown as they will be after the upgrade.</p>' : ''}`;
    $('#overlay').classList.remove('hidden');
  },
  pick(id) {
    const run = S.run, p = UI.picker; if (!p) return;
    deckOp(run, p.op, id);
    p.n--;
    if (p.n > 0) { UI.openPicker(p.op, p.n, 'Choose another card', p.onDone, true); return; }
    UI.closeOverlay();
    UI.act(() => p.onDone(true));
  },
  closeOverlay(cancel) {
    $('#overlay').classList.add('hidden'); $('#overlay').innerHTML = '';
    if (cancel && UI.picker) { const p = UI.picker; UI.picker = null; UI.act(() => p.onDone(false)); }
    UI.picker = null;
  },

  // ---------- Dialog ----------
  ask({ title, body = '', ok = 'OK', cancel = 'Cancel', danger = false }) {
    UI.closeDialog(false);
    return new Promise(resolve => {
      const d = $('#dialog');
      d.innerHTML = `<div class="dcard ${danger ? 'danger' : ''}"><h2>${esc(title)}</h2><div>${body}</div>
        <div class="btnrow">${cancel ? `<button id="dlgNo">${esc(cancel)}</button>` : ''}<button id="dlgYes" class="${danger ? 'danger' : 'primary'}">${esc(ok)}</button></div></div>`;
      d.classList.remove('hidden');
      UI._dlg = resolve;
      $('#dlgYes').onclick = () => UI.closeDialog(true);
      if (cancel) $('#dlgNo').onclick = () => UI.closeDialog(false);
      d.onclick = ev => { if (ev.target === d) UI.closeDialog(false); };
    });
  },
  closeDialog(v) { const r = UI._dlg; if (!r) return; UI._dlg = null; $('#dialog').classList.add('hidden'); $('#dialog').innerHTML = ''; r(v); },

  howTo() {
    UI.ask({ title: 'How to play', cancel: null, ok: 'Jack in', body: `<div class="rules small">
      <p><b class="y">Cycles</b>: you get 3 each turn to play cards. Draw 5 cards a turn.</p>
      <p><b class="c">Firewall</b> absorbs damage and clears at the start of your turn. Enemies show exactly what they'll do next (their <b>intent</b>).</p>
      <p><b class="g">Link</b>: play a card of the <b>same colour</b> as the last card you played this turn and its Link bonus fires.
        Magenta = attack, Cyan = defence and control, Yellow = Heat and power, Prism links with anything. Cards that would Link are tagged LINK.</p>
      <p><b class="y">Heat</b>: Overclock [O] for +1 Cycle and +3 Heat. Cards with <b>Hot</b> get a bonus at 5+ Heat.
        Heat cools by 2 each turn. Hit 10 and you <b class="bad">Meltdown</b>: lose 8 Integrity and gain a Burnout.</p>
      <p>Status: <b class="m">Exposed</b> takes +50% attack damage · <b class="c">Glitched</b> deals −25% · <b class="g">Corrode</b> loses that much each turn, then fades · <b class="y">Boost</b> +1 damage per hit · <b class="y">Drones</b> each hit a random enemy for 3 at the end of your turn.</p>
      <p><b class="y">Campaigns</b> unlock with your first win: longer runs (4–5 Layers) where you build your starting deck from a budget.</p>
      <p><b class="c">Keyboard</b>: arrows (or Tab) move, Enter or Space selects, Esc backs out. Combat: arrows cycle your hand, 1–9 play a card, then 1–5 or arrows pick a target · E end turn · O overclock · Z/X/V scripts · A draw pile · S discard · D deck · M menu. Elsewhere, 1–9 pick a choice and C continues.</p>
      <p>Climb three Layers. Pick your path on the map: elites are dangerous but drop mods. Win or lose, you earn Data that unlocks new cards, a new runner and harder Threat levels.</p>
</div>` });
  },
  async menu() {
    const run = S.run;
    const d = $('#dialog');
    UI.closeDialog(false);
    const choice = await new Promise(resolve => {
      d.innerHTML = `<div class="dcard"><h2>Menu</h2><div class="small dim">Your run saves automatically after every action.</div>
        <div class="btnrow" style="justify-content:flex-start;margin-top:14px"><button id="mHow">How to play</button><button id="mTitle">Title screen</button><button id="mAbandon" class="danger">Abandon run</button><button id="mClose" class="primary">Back</button></div></div>`;
      d.classList.remove('hidden');
      const done = v => { d.classList.add('hidden'); d.innerHTML = ''; resolve(v); };
      $('#mHow').onclick = () => done('how'); $('#mTitle').onclick = () => done('title'); $('#mAbandon').onclick = () => done('abandon'); $('#mClose').onclick = () => done(null);
      d.onclick = ev => { if (ev.target === d) done(null); };
    });
    if (choice === 'how') UI.howTo();
    if (choice === 'title') { UI.toTitle = true; UI.render(); }
    if (choice === 'abandon' && await UI.ask({ title: 'Abandon run?', body: 'The run ends here. You still earn Data for the floors you cleared.', ok: 'Abandon', danger: true })) {
      run.killedBy = 'Abandoned'; endRun(run, false); UI.showLast = true; Save.write(); UI.render();
    }
  },

  // ---------- Effects ----------
  flushFx() {
    const items = FX.splice(0);
    let stagger = 0;
    for (const f of items) {
      if (f.k === 'toast') { UI.toast(f.text); continue; }
      if (f.k === 'banner') { UI.banner(f.text, f.cls); continue; }
      if (f.k === 'act') { const el = $(`.foe[data-uid="${f.who}"]`); if (el) { el.classList.add('acting'); setTimeout(() => el.classList.remove('acting'), 300); } continue; }
      const el = f.who === 'p' ? $('#pstat') : f.who ? $(`.foe[data-uid="${f.who}"]`) : f.k === 'link' ? $('.chainbar') : f.k === 'heat' ? $('#pstat') : null;
      if (!el) continue;
      let text = '', col = '#fff';
      if (f.k === 'dmg') { if (!f.n && !f.blocked) continue; text = f.n ? `-${f.n}` : `⛨${f.blocked}`; col = f.n ? '#ff3366' : '#00ffff'; if (f.n && f.who === 'p') UI.shake('#pstat'); }
      if (f.k === 'block') { text = `+${f.n}⛨`; col = '#00ffff'; }
      if (f.k === 'heal') { text = `+${f.n}`; col = '#00ff66'; }
      if (f.k === 'status') { text = `${STATUS_INFO[f.key].name} ${f.key === 'jammed' ? '' : f.n}`; col = { m: '#ff00ff', c: '#00ffff', g: '#00ff66', y: '#ffe600' }[STATUS_INFO[f.key].cls]; }
      if (f.k === 'text') { text = f.text; col = { y: '#ffe600', m: '#ff00ff', c: '#00ffff' }[f.cls] || '#fff'; }
      if (f.k === 'link') { text = `LINK ×${f.n}`; col = '#00ff66'; }
      if (f.k === 'heat') { text = `+${f.n} HEAT`; col = '#ff9f40'; }
      if (!text) continue;
      const r = el.getBoundingClientRect();
      const fl = document.createElement('div');
      fl.className = 'floater'; fl.textContent = text; fl.style.color = col;
      fl.style.left = `${r.left + r.width / 2 + ((stagger * 23) % 50) - 25}px`; fl.style.top = `${r.top + r.height * 0.35 - (stagger % 3) * 14}px`;
      fl.style.animationDelay = `${Math.min(stagger, 6) * 0.08}s`;
      document.body.append(fl); stagger++;
      setTimeout(() => fl.remove(), 1600);
    }
  },
  toast(text) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = text; $('#toasts').append(t); setTimeout(() => t.remove(), 2500); },
  banner(text, cls = '') { const b = $('#banner'); b.className = cls; b.textContent = text; void b.offsetWidth; b.classList.remove('hidden'); clearTimeout(UI._bt); UI._bt = setTimeout(() => b.classList.add('hidden'), 1300); },
  shake(sel) { const el = $(sel); if (!el) return; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); },

  // ---------- Input ----------
  init() {
    document.addEventListener('click', async ev => {
      const t = ev.target.closest('[data-act],[data-hand],[data-uid],[data-script],[data-node],[data-runner],[data-threat],[data-rw],[data-rwcard],[data-bossmod],[data-buy],[data-repair],[data-choice],[data-pick],[data-pile],[data-campaign],[data-dadd],[data-ddel],[data-dbasic],[data-dfilter]');
      if (!t) { if (UI.sel) { UI.sel = null; UI.render(); } return; }
      const run = S.run, ds = t.dataset;
      if (ds.act) return UI.onAct(ds.act);
      if (ds.hand !== undefined) return UI.clickCard(+ds.hand);
      if (ds.uid) return UI.clickFoe(ds.uid);
      if (ds.script !== undefined) return UI.clickScript(+ds.script);
      if (ds.node) { const [r, c] = ds.node.split(',').map(Number); return UI.act(() => enterNode(run, r, c)); }
      if (ds.runner) { if (runnerUnlocked(ds.runner)) { UI.pickup.runner = ds.runner; UI.render(); } return; }
      if (ds.threat !== undefined) { UI.pickup.threat = +ds.threat; return UI.render(); }
      if (ds.campaign !== undefined) { if (campUnlocked(+ds.campaign)) { UI.pickup.camp = +ds.campaign; UI.render(); } return; }
      if (ds.dadd) { const why = draftBlock(run, ds.dadd); if (why) { UI.toast(why); return; } return UI.act(() => draftAdd(run, ds.dadd)); }
      if (ds.ddel !== undefined) return UI.act(() => draftRemove(run, +ds.ddel));
      if (ds.dbasic) { const [k, n] = ds.dbasic.split(','); return UI.act(() => draftBasic(run, k, +n)); }
      if (ds.dfilter) return UI.act(() => { run.draft.filter = ds.dfilter; });
      if (ds.rw) return UI.takeReward(ds.rw);
      if (ds.rwcard) { const [si, ci] = ds.rwcard.split(',').map(Number); const cc = run.reward.cards[si][ci];
        return UI.act(() => { gainCard(run, cc.key, cc.up); run.reward.taken = run.reward.taken || {}; run.reward.taken['cards' + si] = true; }); }
      if (ds.bossmod) return UI.act(() => { gainMod(run, ds.bossmod); run.reward.taken = run.reward.taken || {}; run.reward.taken.boss = ds.bossmod; });
      if (ds.buy) { const [k, i] = ds.buy.split(','); return UI.buy(k, +i); }
      if (ds.repair) return UI.doRepair(ds.repair);
      if (ds.choice !== undefined) { const ev2 = eventDef(run).choices[+ds.choice]; if (ev2.can && !ev2.can(run)) return; return UI.chooseEvent(+ds.choice); }
      if (ds.pick) return UI.pick(+ds.pick);
      if (ds.pile) { const c = run.combat; return UI.openDeck(c[ds.pile], { draw: 'Draw pile', discard: 'Discard pile', purged: 'Purged' }[ds.pile]); }
    });
    document.addEventListener('contextmenu', ev => { if (UI.sel) { ev.preventDefault(); UI.sel = null; UI.render(); } });
    document.addEventListener('mouseover', ev => {
      const tipEl = ev.target.closest('[data-tip]');
      const tip = $('#tip');
      if (tipEl && tipEl.dataset.tip) { tip.textContent = tipEl.dataset.tip; tip.classList.remove('hidden'); } else tip.classList.add('hidden');
      const foe = ev.target.closest('.foe.targetable');
      const uid = foe ? foe.dataset.uid : null;
      if (uid !== UI.hoverFoe && UI.sel) { UI.hoverFoe = uid; UI.refreshHand(); }
    });
    document.addEventListener('mousemove', ev => {
      const tip = $('#tip'); if (tip.classList.contains('hidden')) return;
      const x = Math.min(ev.clientX + 16, window.innerWidth - tip.offsetWidth - 8), y = Math.min(ev.clientY + 16, window.innerHeight - tip.offsetHeight - 8);
      tip.style.left = x + 'px'; tip.style.top = y + 'px';
    });
    // Keyboard input lives in keys.js.
  },
  refreshHand() { if (S.run && S.run.screen === 'combat') UI.renderCombat(); },
  async onAct(a) {
    const run = S.run;
    if (a === 'continue') { UI.toTitle = false; UI.showLast = false; return UI.render(); }
    if (a === 'newrun') {
      if (run && !await UI.ask({ title: 'Start a new run?', body: 'Your current run will be abandoned.', ok: 'Start new run', danger: true })) return;
      if (run) { run.killedBy = 'Abandoned'; endRun(run, false); }
      newRun(UI.pickup.runner, UI.pickup.threat);
      UI.toTitle = false; UI.showLast = false; Save.write(); UI.render(); UI.flushFx();
      if (S.meta.runs === 0 && !S.meta.seenHelp) { S.meta.seenHelp = true; Save.write(); UI.howTo(); }
      return;
    }
    if (a === 'newcampaign') {
      if (!campUnlocked(UI.pickup.camp)) return;
      if (run && !await UI.ask({ title: 'Start a campaign?', body: 'Your current run will be abandoned.', ok: 'Start campaign', danger: true })) return;
      if (run) { run.killedBy = 'Abandoned'; endRun(run, false); }
      newRun(UI.pickup.runner, 0, null, UI.pickup.camp);
      UI.toTitle = false; UI.showLast = false; Save.write(); UI.render(); UI.flushFx();
      return;
    }
    if (a === 'draftdone') {
      const n = draftDeck(run).length, left = draftBudget(run) - draftSpent(run);
      if (n < DRAFT_MIN) { UI.toast(`Your deck needs at least ${DRAFT_MIN} cards (add picks or basics).`); return; }
      if (!await UI.ask({ title: 'Jack in with this deck?', body: `<p>${n} cards.${left ? ` Your ${left} unspent build points become <b class="y">${left * DRAFT_CREDIT} credits</b>.` : ''}</p><p class="dim">You can't change the deck after this, except through the usual rewards and markets.</p>`, ok: 'Jack in' })) return;
      return UI.act(() => draftDone(run));
    }
    if (a === 'howto') return UI.howTo();
    if (a === 'wipe') { if (await UI.ask({ title: 'Wipe save?', body: 'Deletes your Data, unlocks, records and any run in progress. This cannot be undone.', ok: 'Wipe everything', danger: true })) { Save.wipe(); UI.render(); } return; }
    if (a === 'deck') return UI.openDeck(run.deck, 'Your deck');
    if (a === 'menu') return UI.menu();
    if (a === 'closeov') return UI.closeOverlay();
    if (a === 'cancelpick') return UI.closeOverlay(true);
    if (a === 'overclock') return UI.act(() => overclock(run));
    if (a === 'endturn') return UI.endTurn();
    if (a === 'leavereward') return UI.leaveReward();
    if (a === 'leavemarket') return UI.act(() => { run.market = null; run.screen = 'map'; });
    if (a === 'remove') return UI.removeService();
    if (a === 'leaveevent') return UI.act(() => { run.event = null; run.screen = 'map'; });
    if (a === 'totitle') { UI.showLast = false; return UI.render(); }
  },
};

const KEYWORDS = {
  Link: 'Link: triggers when this card is the same colour as the previous card you played this turn.',
  Hot: 'Hot: bonus while your Heat is at the Hot mark (5+ by default).',
  Purge: 'Purge: removed for the rest of this combat once played.',
  Cache: 'Cache: stays in your hand at the end of your turn.',
  Install: 'Install: a lasting effect for the rest of this combat.',
  Prism: 'Prism: Links with any colour, and any colour Links with it.',
  Unplayable: 'Unplayable: junk. It just clogs your hand.',
  Exposed: 'Exposed: takes 50% more attack damage.', Glitched: 'Glitched: deals 25% less attack damage.',
  Corrode: 'Corrode: loses that much Integrity at the end of its turn, then drops by 1.',
  Boost: 'Boost: +1 damage per attack hit, per stack.', Jam: 'Jam: the enemy\'s next intent fizzles.',
  Firewall: 'Firewall: absorbs damage. Yours clears at the start of your turn.',
  Heat: 'Heat: at 10 you Meltdown (lose 8 Integrity, gain a Burnout). Cools by 2 each turn.',
  Cycle: 'Cycles: the energy you spend to play cards.',
  Drone: `Drones: at the end of your turn, each Drone deals ${DRONE_DMG} damage to a random enemy (ignores Boost). Max ${MAX_DRONES}.`,
  Spikes: 'Spikes: attackers take this much damage per hit.',
};

// The LINK tag marks only cards with their own "Link:" bonus. Mods and Installs that reward every Link
// (Chain Mail, "whenever you Link") are not the card's own effect, so they don't tag it.
function linkMatters(run, inst) {
  return /\bLink:/.test(CARDS[inst.key].text(inst.up, UI.fmt()));
}

// Short descriptions shown when hovering an enemy.
const FOE_TIPS = Object.fromEntries(Object.keys(ENEMIES).map(k => [k, '']));
Object.assign(FOE_TIPS, {
  ransom: 'Steals credits, then flees on its 4th turn. Kill it to get them back.',
  swarmnode: 'Summons Spark Mites.', mirror: 'Spikes 3: you take 3 damage per hit you land on it.',
  archivist: 'Files Spam into your deck, then dumps huge attacks.',
  hydrabite: 'A dead head reboots at half Integrity after 3 turns, unless all three heads are down.',
  hydraguard: 'A dead head reboots at half Integrity after 3 turns, unless all three heads are down.',
  hydrahex: 'A dead head reboots at half Integrity after 3 turns, unless all three heads are down.',
  furnace: 'Pumps Heat into you. Watch for Meltdown.', null: 'Strips your Firewall.',
  static: 'Grows 1 Boost stronger every turn. At half Integrity it scrambles your card colours.',
  scrubber: 'Cleans off its own Corrode, Exposed and Glitched.', throttler: 'Drains your Cycles for next turn.',
  sapper: 'Plants Burnouts in your deck and pumps Heat into you.', gatekeeper: 'Grows Spikes over the fight: every hit you land on it costs you.',
  bouncer: 'Spikes 2: you take 2 damage per hit you land on it.', tollgate: 'Steals credits (kill it to get them back) and drains your Cycles.',
  broker: 'Steals credits and hires Nanites. Kill it to get the credits back.', echo: 'Phases out and cleans its debuffs.',
  seraph: 'Shields its allies and cleans their debuffs.', overseer: 'Summons Watchers. At half Integrity it scrambles your card colours.',
  vaultguard: 'Its EMP destroys your Drones.', phantom: 'Cleans its debuffs and drains your Cycles.', blackwall: 'Spikes 3, huge Firewall, strips yours.',
  archon: 'Drains your Cycles. Cleans its debuffs.', zero: 'Summons Null Bytes, EMPs your Drones. At half Integrity it scrambles your card colours.',
  mother: 'Summons swarms of Broodlings. Kill them fast or they overwhelm you.',
});

// The title screen can be shown while a run exists.
const _render = UI.render;
UI.render = function () {
  if (UI.toTitle) { UI.renderHud(); $('#hud').classList.add('hidden'); return UI.renderTitle(); }
  return _render();
};

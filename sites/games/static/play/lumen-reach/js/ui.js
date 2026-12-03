/* Lumen Reach — UI controller: input, panels, tooltips, overlays, turn loop, saves and records. */
(function () {
  var U = LR.UNITS, Rn = LR.Render;
  var UI = LR.UI = { g: null, me: 0, sel: null, reach: null, targets: [], hover: -1, path: null, pathFar: false, lastSeq: 0, busy: false, dirty: true };
  var SAVE_KEY = 'lumenreach.save.v1', REC_KEY = 'lumenreach.records.v1';
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function pct(x) { return Math.round(x * 100) + '%'; }
  function yieldStr(y) {
    var out = [];
    out.push('<span class="f">' + y.f + ' food</span>'); out.push('<span class="i">' + y.i + ' ind</span>');
    if (y.l) out.push('<span class="l">' + y.l + ' lore</span>');
    return out.join(' · ');
  }

  // ---------------- saves & records ----------------
  UI.save = function () { try { if (UI.g && !UI.g.over) localStorage.setItem(SAVE_KEY, LR.serialize(UI.g)); } catch (e) { /* storage full or blocked */ } };
  UI.loadSave = function () { try { var s = localStorage.getItem(SAVE_KEY); return s ? LR.deserialize(s) : null; } catch (e) { return null; } };
  UI.clearSave = function () { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } };
  UI.records = function () {
    var r = null; try { r = JSON.parse(localStorage.getItem(REC_KEY) || 'null'); } catch (e) { r = null; }
    r = r || {};
    r.played = r.played || 0; r.wins = r.wins || { conquest: 0, beacon: 0, score: 0 }; r.losses = r.losses || 0;
    r.byDiff = r.byDiff || {}; r.best = r.best || 0; r.fastest = r.fastest || null; r.kills = r.kills || 0;
    r.banners = r.banners || { none: 1 }; r.sovereign = !!r.sovereign;
    return r;
  };
  UI.saveRecords = function (r) { try { localStorage.setItem(REC_KEY, JSON.stringify(r)); } catch (e) { /* ignore */ } };

  // ---------------- dialogs ----------------
  UI.confirm = function (title, html, okLabel, onOk, cancelLabel) {
    $('dialogTitle').textContent = title; $('dialogBody').innerHTML = html;
    $('dialogOk').textContent = okLabel || 'OK'; $('dialogCancel').textContent = cancelLabel || 'Cancel';
    $('dialogCancel').classList.toggle('hidden', cancelLabel === false);
    $('dialog').classList.remove('hidden');
    $('dialogOk').onclick = function () { $('dialog').classList.add('hidden'); if (onOk) onOk(); };
    $('dialogCancel').onclick = function () { $('dialog').classList.add('hidden'); };
    $('dialogOk').focus();
  };

  // ---------------- start / loop ----------------
  UI.start = function (g) {
    UI.g = g; UI.me = 0; UI.sel = null; UI.lastSeq = 0; UI.busy = false;
    g.players.forEach(function (p, k) { if (p.human) UI.me = k; });
    $('title').classList.add('hidden'); $('game').classList.remove('hidden');
    Rn.resize(); Rn.cam.s = 32;
    var cap = LR.cityById(g, g.players[UI.me].capital) || LR.citiesOf(g, UI.me)[0];
    Rn.centerOn(g, cap ? cap.tile : 0);
    UI.lastSeq = Math.max(0, g.logSeq - 6);
    if (!g.players[g.cur].human && !g.over) UI.runAI();
    UI.refresh(); UI.flushToasts();
    if (g.over) UI.gameOver();
    UI.save();
  };
  UI.refresh = function () {
    var g = UI.g; if (!g) return;
    if (UI.sel && UI.sel.unit && g.units.indexOf(UI.sel.unit) < 0) UI.sel = null;
    if (UI.sel && UI.sel.city && g.cities.indexOf(UI.sel.city) < 0) UI.sel = null;
    var u = UI.sel && UI.sel.unit;
    if (u && u.owner === UI.me && g.cur === UI.me) { UI.reach = LR.reachable(g, u); UI.targets = LR.targets(g, u); }
    else { UI.reach = null; UI.targets = []; }
    UI.sites = (u && u.type === 'pioneer' && u.owner === UI.me && g.cur === UI.me) ? LR.AI.suggestSites(g, UI.me, u, 3) : null;
    renderHUD(); renderSel(); renderRivals(); renderLog();
    UI.dirty = true;
  };
  function frame(t) {
    if (UI.g && !$('game').classList.contains('hidden') && (UI.dirty || UI.targets.length || Object.keys(UI.g.spire).length)) {
      Rn.draw(UI.g, { me: UI.me, sel: UI.sel, reach: UI.reach, targets: UI.targets, hover: UI.hover, path: UI.path || selRoute(), pathFar: UI.path ? UI.pathFar : true, time: t, recent: UI.g.recent, sites: UI.sites });
      UI.dirty = false;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // ---------------- HUD ----------------
  function empireYield() {
    var g = UI.g, t = { f: 0, i: 0, l: 0 };
    LR.citiesOf(g, UI.me).forEach(function (c) { var y = LR.cityYield(g, c); t.f += y.net; t.i += y.ind; t.l += y.lore; });
    return t;
  }
  function renderHUD() {
    var g = UI.g, p = g.players[UI.me], y = empireYield();
    $('turnInfo').innerHTML = 'Turn <b>' + g.turn + '</b>/' + g.turnLimit;
    var cap = LR.unitCap(g, UI.me), mil = LR.milCount(g, UI.me);
    $('empireStats').innerHTML = '<span title="Food surplus across all cities">Food <b class="f">' + (y.f >= 0 ? '+' : '') + y.f + '</b></span>' +
      '<span title="Industry per turn across all cities">Ind <b class="i">' + y.i + '</b></span>' +
      '<span title="Lore per turn (research)">Lore <b class="l">+' + y.l + '</b></span>' +
      '<span title="Military units / unit cap (3 + 2 per city)">Units <b class="' + (mil >= cap ? 'warn' : 'sys') + '">' + mil + '/' + cap + '</b></span>' +
      '<span title="Current score">Score <b class="good">' + LR.score(g, UI.me).total + '</b></span>';
    var rb = $('researchBtn');
    if (p.research) {
      var cost = LR.techCost(g, UI.me, p.research), turns = y.l > 0 ? Math.max(1, Math.ceil((cost - p.lore) / y.l)) : '∞';
      rb.classList.remove('need');
      rb.innerHTML = 'Researching <b class="l">' + LR.TECHS[p.research].name + '</b> · ' + turns + 't<span class="bar" style="width:' + pct(Math.min(1, p.lore / cost)) + '"></span>';
    } else if (LR.availableTechs(g, UI.me).length) {
      rb.classList.add('need'); rb.innerHTML = 'Choose research ▸ <span class="dim">(' + p.lore + ' lore banked)</span>';
    } else { rb.classList.remove('need'); rb.innerHTML = 'All lore discovered'; }
    var n = nextThing();
    var nb = $('btnNext');
    nb.textContent = n.label; nb.disabled = UI.busy || g.cur !== UI.me || !!g.over;
    $('btnEnd').disabled = nb.disabled;
  }
  // the selected unit's standing multi-turn route, drawn when nothing is being hovered
  function selRoute() {
    var u = UI.sel && UI.sel.unit;
    return u && u.path && u.path.length ? [u.tile].concat(u.path) : null;
  }
  function pendingUnits() {
    var g = UI.g;
    return g.units.filter(function (u) { return u.owner === UI.me && !u.sleep && !u.path && u.skipT !== g.turn && ((u.mv > 0 && !u.acted) || (u.type === 'pioneer' && !LR.canFound(g, UI.me, u.tile))); });
  }
  function idleCities() { return LR.citiesOf(UI.g, UI.me).filter(function (c) { return !c.build; }); }
  function nextThing() {
    var g = UI.g, p = g.players[UI.me];
    if (!p.research && LR.availableTechs(g, UI.me).length) return { label: 'Choose research', kind: 'tech' };
    var ic = idleCities(); if (ic.length) return { label: 'City needs orders (' + ic.length + ')', kind: 'city', city: ic[0] };
    var pu = pendingUnits();
    if (pu.length) {
      // prefer the unit after the current selection so Next cycles
      var cur = UI.sel && UI.sel.unit, idx = cur ? pu.indexOf(cur) : -1;
      var nx = pu[(idx + 1) % pu.length];
      return { label: 'Next unit (' + pu.length + ')', kind: 'unit', unit: nx };
    }
    return { label: 'End turn ▸', kind: 'end' };
  }
  // noEnd: called after an order (fortify/skip/found) — jump to the next item but never end the turn by itself.
  UI.next = function (noEnd) {
    if (UI.busy || UI.g.cur !== UI.me || UI.g.over) return;
    var n = nextThing();
    if (noEnd === true && n.kind !== 'unit' && n.kind !== 'city') { UI.refresh(); return; }
    if (n.kind === 'tech') UI.openTech();
    else if (n.kind === 'city') { UI.select({ city: n.city }); Rn.centerOn(UI.g, n.city.tile); }
    else if (n.kind === 'unit') { UI.select({ unit: n.unit }); Rn.centerOn(UI.g, n.unit.tile); }
    else UI.endTurn(true);
    UI.refresh();
  };
  UI.endTurn = function (checked) {
    var g = UI.g; if (UI.busy || g.cur !== UI.me || g.over) return;
    if (!checked) {
      var pu = pendingUnits().length, ic = idleCities().length, nr = !g.players[UI.me].research && LR.availableTechs(g, UI.me).length;
      if (pu || ic || nr) {
        var bits = [];
        if (pu) bits.push(pu + ' unit' + (pu > 1 ? 's' : '') + ' can still act');
        if (ic) bits.push(ic + ' cit' + (ic > 1 ? 'ies have' : 'y has') + ' nothing to build');
        if (nr) bits.push('no research is chosen');
        UI.confirm('End turn?', '<p>' + bits.join(', ') + '.</p>', 'End turn', function () { UI.endTurn(true); });
        return;
      }
    }
    UI.sel = null; UI.path = null;
    g.recent = [];
    LR.endTurn(g);
    UI.runAI();
  };
  UI.runAI = function () {
    var g = UI.g;
    UI.busy = true; UI.hover = -1; $('tip').classList.add('hidden'); $('aiBusy').classList.remove('hidden'); UI.refresh();
    setTimeout(function () {
      var guard = 0;
      while (!g.over && !g.players[g.cur].human && guard++ < 20) {
        try { LR.AI.play(g, g.cur); } catch (e) { console.error(e); }
        if (!g.over) LR.endTurn(g);
      }
      UI.busy = false; $('aiBusy').classList.add('hidden');
      LR.refreshVis(g, UI.me);
      UI.refresh(); UI.flushToasts();
      if (g.over) { UI.gameOver(); return; }
      UI.save();
      // nudge the player: open the tech tree when research finished
      if (!g.players[UI.me].research && LR.availableTechs(g, UI.me).length) setTimeout(UI.openTech, 250);
    }, 30);
  };

  // ---------------- selection ----------------
  UI.select = function (s) { UI.sel = s; UI.path = null; UI.refresh(); };
  function unitCard(u) {
    var g = UI.g, d = U[u.type], p = g.players[u.owner], mine = u.owner === UI.me;
    var h = '<div class="sel-head"><span class="sel-name">' + d.name + (u.vet ? ' <span class="warn">★</span>' : '') + '</span>' +
      '<span class="sel-owner" style="color:' + p.color + '">' + esc(p.name) + '</span></div>';
    h += '<div class="bar"><i style="width:' + u.hp + '%"></i></div>';
    h += '<div class="kv"><span>HP <b>' + u.hp + '</b></span>';
    if (d.cls !== 'civil') h += '<span>Str <b>' + d.str + '</b></span>';
    if (d.rs) h += '<span>Ranged <b>' + d.rs + '</b> · range ' + d.range + '</span>';
    h += '<span>Move <b>' + (mine ? u.mv + '/' : '') + d.mv + '</b></span></div>';
    h += '<div class="dim small">' + esc(d.desc) + (u.fort ? ' <span class="sys">Fortified (+25% defence).</span>' : '') + '</div>';
    if (mine && g.cur === UI.me) {
      h += '<div class="btnrow">';
      if (u.type === 'pioneer') {
        var why = LR.canFound(g, UI.me, u.tile);
        h += '<button id="aFound" class="primary"' + (why ? ' disabled title="' + esc(why) + '"' : '') + '>Found city <span class="key">B</span></button>';
      }
      if (LR.isMil(u)) h += '<button id="aFort">Fortify <span class="key">F</span></button>';
      h += '<button id="aSkip">' + (u.path ? 'Cancel route' : 'Skip turn') + ' <span class="key">S</span></button>';
      h += '<button id="aDisband" class="danger" title="Remove this unit">Disband</button></div>';
      if (u.type === 'pioneer') {
        var why2 = LR.canFound(g, UI.me, u.tile);
        h += '<div class="hint">' + (why2 ? esc(why2) + ' ' : 'You can found a city here (B). ') + 'Yellow ★ marks the best nearby sites; click one to walk there.</div>';
      } else if (LR.isMil(u)) {
        h += '<div class="hint">Bright hexes: move. Red rings: attack (hover for the forecast). Click a far hex to set a route.</div>';
      }
    }
    return h;
  }
  function cityCard(c) {
    var g = UI.g, p = g.players[c.owner], mine = c.owner === UI.me;
    var h = '<div class="sel-head"><span class="sel-name">' + esc(c.name) + (c.capital ? ' <span class="dim small">capital</span>' : '') + '</span>' +
      '<span class="sel-owner" style="color:' + p.color + '">' + esc(p.name) + '</span></div>';
    var maxHP = LR.maxHP(c);
    h += '<div class="kv"><span>Pop <b>' + c.pop + '</b></span><span>HP <b>' + c.hp + '/' + maxHP + '</b></span><span title="Defence strength (pop, walls, lore, garrison)">Str <b>' + LR.cityStrength(g, c).toFixed(1) + '</b></span></div>';
    if (!mine) {
      var bl = Object.keys(c.buildings).map(function (k) { return (LR.BUILDINGS[k] || LR.WONDERS[k] || {}).name; }).filter(Boolean);
      if (bl.length) h += '<div class="dim small">Buildings: ' + esc(bl.join(', ')) + '</div>';
      if (g.spire[c.owner] === c.id) h += '<div class="spire-alert">Raising the Lumen Spire: ' + pct(c.prod / LR.WONDERS.spire.cost) + '</div>';
      return h;
    }
    var y = LR.cityYield(g, c);
    h += '<div class="kv"><span class="f">Food ' + y.food + ' (' + (y.net >= 0 ? '+' : '') + y.net + ')</span><span class="i">Ind ' + y.ind + '</span><span class="l">Lore ' + y.lore + '</span></div>';
    h += '<div class="bar f"><i style="width:' + pct(Math.max(0, Math.min(1, c.food / y.need))) + '"></i></div>';
    h += '<div class="dim small">' + (y.net > 0 ? 'Grows in ' + y.growIn + ' turn' + (y.growIn > 1 ? 's' : '') : y.net < 0 ? '<span class="bad">Starving! Shrinks in ' + (-y.growIn) + '</span>' : 'Not growing') +
      (c.pop < 3 ? ' · borders widen at pop 3' : '') + '</div>';
    h += '<h4>Focus</h4><div class="focus">' + Object.keys(LR.FOCI).map(function (k) {
      return '<button data-focus="' + k + '" class="' + (c.focus === k ? 'on' : '') + '" title="Citizens favour ' + LR.FOCI[k].name.toLowerCase() + ' tiles">' + LR.FOCI[k].name + '</button>';
    }).join('') + '</div>';
    h += '<h4>Production</h4>';
    if (c.build) {
      var cost = LR.buildCost(g, c, c.build), turns = Math.max(1, Math.ceil((cost - c.prod) / Math.max(1, y.ind)));
      h += '<div class="small"><b class="warn">' + esc(LR.buildName(c.build)) + '</b> · ' + Math.min(c.prod, cost) + '/' + cost + ' · ' + turns + ' turn' + (turns > 1 ? 's' : '') + '</div>';
      h += '<div class="bar i"><i style="width:' + pct(Math.min(1, c.prod / cost)) + '"></i></div>';
    } else h += '<div class="small warn">Choose something to build' + (c.prod ? ' (' + c.prod + ' industry banked)' : '') + '.</div>';
    h += '<div class="build-list">' + LR.buildOptions(g, c).map(function (o) {
      var cur = c.build && c.build.kind === o.kind && c.build.key === o.key;
      var cat = o.kind === 'unit' ? (U[o.key].cls === 'civil' ? 'civil' : U[o.key].cls) : o.kind === 'bld' ? 'building' : 'wonder';
      var tip = o.desc + (o.kind === 'unit' && U[o.key].cls !== 'civil' ? ' (Str ' + U[o.key].str + (U[o.key].rs ? ', ranged ' + U[o.key].rs : '') + ', move ' + U[o.key].mv + ')' : '') + (o.blocked ? ' — ' + o.blocked : '');
      return '<div class="bopt' + (cur ? ' cur' : '') + (o.blocked ? ' blocked' : '') + (o.kind === 'won' ? ' won' : '') + '" data-kind="' + o.kind + '" data-key="' + o.key + '" title="' + esc(tip) + '">' +
        '<span class="nm">' + esc(o.name) + '<span class="cat">' + cat + '</span></span><span class="cs">' + o.cost + '</span><span class="tn">' + (o.blocked ? '—' : o.turns + 't') + '</span></div>';
    }).join('') + '</div>';
    var bl2 = Object.keys(c.buildings).map(function (k) { return (LR.BUILDINGS[k] || LR.WONDERS[k] || {}).name; }).filter(Boolean);
    if (bl2.length) h += '<div class="dim small" style="margin-top:6px">Built: ' + esc(bl2.join(', ')) + '</div>';
    return h;
  }
  function empireCard() {
    var g = UI.g, cs = LR.citiesOf(g, UI.me);
    var h = '<h3 style="margin:2px 0 6px">Your cities</h3><div class="citylist">' + cs.map(function (c) {
      var y = LR.cityYield(g, c);
      return '<div class="cl" data-city="' + c.id + '"><span>' + esc(c.name) + ' <span class="dim">' + c.pop + '</span></span><span class="small">' +
        (c.build ? esc(LR.buildName(c.build)) : '<span class="warn">idle</span>') + ' <span class="i">' + y.ind + '</span></span></div>';
    }).join('') + '</div>';
    h += '<div class="hint">Click a unit or city to give orders. <b>Space</b> jumps to whatever needs attention next.</div>';
    return h;
  }
  function renderSel() {
    var el = $('selCard'), s = UI.sel, g = UI.g;
    if (!s) el.innerHTML = empireCard();
    else if (s.unit) el.innerHTML = unitCard(s.unit);
    else if (s.city) el.innerHTML = cityCard(s.city);
    else if (s.tile != null) el.innerHTML = tileInfo(s.tile, true);
    // wire buttons
    var b;
    if ((b = $('aFound'))) b.onclick = UI.found;
    if ((b = $('aFort'))) b.onclick = UI.fortify;
    if ((b = $('aSkip'))) b.onclick = UI.skip;
    if ((b = $('aDisband'))) b.onclick = function () { var u = UI.sel.unit; UI.confirm('Disband unit?', '<p>Remove this ' + U[u.type].name + ' permanently?</p>', 'Disband', function () { LR.removeUnit(g, u); LR.refreshVis(g, UI.me); UI.sel = null; UI.refresh(); UI.save(); }); };
    el.querySelectorAll('[data-focus]').forEach(function (x) { x.onclick = function () { s.city.focus = x.getAttribute('data-focus'); UI.refresh(); UI.save(); }; });
    el.querySelectorAll('.bopt').forEach(function (x) {
      x.onclick = function () {
        if (x.classList.contains('blocked') && x.getAttribute('data-key') !== 'pioneer') return;
        LR.setBuild(g, s.city, x.getAttribute('data-kind'), x.getAttribute('data-key'));
        UI.refresh(); UI.save();
      };
    });
    el.querySelectorAll('[data-city]').forEach(function (x) {
      x.onclick = function () { var c = LR.cityById(g, +x.getAttribute('data-city')); UI.select({ city: c }); Rn.centerOn(g, c.tile); };
    });
  }
  function renderRivals() {
    var g = UI.g, me = UI.me, myPow = Math.max(1, LR.power(g, me)), h = '<h3 style="margin:2px 0 6px">Rival houses</h3>';
    var alerts = '';
    g.players.forEach(function (p) {
      if (p.id === me) return;
      var known = Object.keys(g.players[me].ai.seenCities || {}).some(function (id) { var c = LR.cityById(g, +id); return c && c.owner === p.id; });
      var ratio = LR.power(g, p.id) / myPow;
      var mil = ratio < 0.7 ? '<span class="good">weaker</span>' : ratio < 1.3 ? '<span class="sys">even</span>' : ratio < 2 ? '<span class="warn">stronger</span>' : '<span class="bad">far stronger</span>';
      var host = p.ai.war === me ? ' <span class="bad" title="Their armies are marching on you">⚔ hostile</span>' : '';
      h += '<div class="rival' + (p.alive ? '' : ' dead') + '" title="' + esc(p.leader) + ' · score ' + LR.score(g, p.id).total + (known ? '' : ' · lands not yet found') + '">' +
        '<span class="sw" style="background:' + p.color + ';color:' + p.color + '"></span><span><span class="rn" style="color:' + p.color + '">' + esc(p.name) + '</span>' + host +
        '<br><span class="dim">' + LR.citiesOf(g, p.id).length + ' cities · army ' + mil + '</span></span><span class="dim">' + LR.score(g, p.id).total + '</span></div>';
      if (g.spire[p.id] != null) {
        var sc = LR.cityById(g, g.spire[p.id]);
        if (sc) alerts += '<div class="spire-alert" data-tile="' + sc.tile + '">⚠ ' + esc(p.name) + ' Spire in ' + esc(sc.name) + ': ' + pct(Math.min(1, sc.prod / LR.WONDERS.spire.cost)) + ' — stop it!</div>';
      }
    });
    var mine = g.spire[me] != null ? LR.cityById(g, g.spire[me]) : null;
    if (mine) alerts += '<div class="spire-alert">Your Spire in ' + esc(mine.name) + ': ' + pct(Math.min(1, mine.prod / LR.WONDERS.spire.cost)) + '</div>';
    h += alerts + '<div class="dim small" style="margin-top:4px">You: ' + LR.score(g, me).total + ' pts · ' + (g.turnLimit - g.turn) + ' turns left</div>';
    $('rivals').innerHTML = h;
    $('rivals').querySelectorAll('[data-tile]').forEach(function (x) { x.style.cursor = 'pointer'; x.onclick = function () { Rn.centerOn(g, +x.getAttribute('data-tile')); UI.dirty = true; }; });
  }
  function relevant(e) {
    var g = UI.g;
    if (e.pid === UI.me || e.pid === null) return true;
    if (e.pid === -2 && e.tile >= 0) return !!LR.vis(g, UI.me)[e.tile];
    return false;
  }
  function renderLog() {
    var g = UI.g, rows = g.log.filter(relevant).slice(-60).reverse();
    $('log').innerHTML = rows.map(function (e) { return '<div class="' + (e.kind === 'alert' ? 'warn' : e.kind) + '" data-tile="' + e.tile + '"><span class="dim">' + e.turn + '</span> ' + esc(e.msg) + '</div>'; }).join('');
    $('log').querySelectorAll('[data-tile]').forEach(function (x) { var t = +x.getAttribute('data-tile'); if (t >= 0) x.onclick = function () { Rn.centerOn(g, t); UI.dirty = true; }; });
  }
  UI.flushToasts = function () {
    var g = UI.g, fresh = g.log.filter(function (e) { return e.seq > UI.lastSeq && relevant(e); });
    UI.lastSeq = g.logSeq;
    fresh.slice(-4).forEach(function (e) { toast(e.msg, e.kind === 'info' ? '' : e.kind, e.tile); });
  };
  function toast(msg, kind, tile) {
    var box = $('toasts'), el = document.createElement('div');
    el.className = 'toast ' + (kind || ''); el.textContent = msg;
    if (tile >= 0) el.onclick = function () { Rn.centerOn(UI.g, tile); UI.dirty = true; };
    box.appendChild(el);
    while (box.children.length > 4) box.removeChild(box.firstChild);
    setTimeout(function () { el.classList.add('fade'); }, kind === 'alert' ? 9000 : 6000);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, kind === 'alert' ? 9700 : 6700);
  }
  UI.toast = toast;

  // ---------------- orders ----------------
  UI.found = function () {
    var g = UI.g, u = UI.sel && UI.sel.unit; if (!u || u.type !== 'pioneer') return;
    var why = LR.canFound(g, UI.me, u.tile); if (why) { toast(why, 'warn'); return; }
    LR.removeUnit(g, u);
    var c = LR.foundCityAt(g, UI.me, u.tile, false);
    LR.log(g, UI.me, 'You founded ' + c.name + '.', 'good', c.tile);
    LR.refreshVis(g, UI.me);
    UI.select({ city: c }); UI.flushToasts(); UI.save();
  };
  UI.fortify = function () { var u = UI.sel && UI.sel.unit; if (!u || !LR.isMil(u)) return; u.sleep = true; u.fort = !u.moved; u.path = null; UI.sel = null; UI.refresh(); UI.next(true); };
  UI.skip = function () { var u = UI.sel && UI.sel.unit; if (!u) return; if (u.path) { u.path = null; UI.refresh(); return; } u.skipT = UI.g.turn; UI.sel = null; UI.refresh(); UI.next(true); };

  function clickTile(i) {
    var g = UI.g; if (i < 0) return;
    var mineTurn = g.cur === UI.me && !UI.busy && !g.over;
    var sel = UI.sel, u = sel && sel.unit;
    var unitHere = LR.unitAt(g, i), cityHere = LR.cityAt(g, i), vis = LR.vis(g, UI.me);
    if (u && u.owner === UI.me && mineTurn) {
      if (UI.targets.indexOf(i) >= 0) {
        var res = LR.attack(g, u, i);
        LR.refreshVis(g, UI.me);
        if (res.captured) toast('You captured ' + cityHere.name + '!', 'good', i);
        UI.flushToasts();
        if (g.over) { UI.refresh(); UI.gameOver(); return; }
        if (g.units.indexOf(u) < 0) UI.sel = null;
        UI.refresh(); UI.save(); return;
      }
      if (UI.reach && UI.reach[i] && UI.reach[i].stop && i !== u.tile) {
        LR.moveUnit(g, u, i, UI.reach); u.path = null;
        UI.flushToasts(); UI.refresh(); UI.save(); return;
      }
      if (i !== u.tile && !(unitHere && unitHere.owner === UI.me) && g.players[UI.me].explored[i] && LR.passable(g, i)) {
        if (LR.setGoto(g, u, i)) { UI.flushToasts(); UI.refresh(); UI.save(); return; }
      }
    }
    // selection
    if (unitHere && vis[i] && unitHere.owner === UI.me) {
      if (sel && sel.unit === unitHere && cityHere) UI.select({ city: cityHere });
      else UI.select({ unit: unitHere });
    } else if (cityHere && g.players[UI.me].explored[i]) UI.select({ city: cityHere });
    else if (unitHere && vis[i]) UI.select({ unit: unitHere });
    else UI.select(g.players[UI.me].explored[i] ? { tile: i } : null);
  }

  // ---------------- tooltips ----------------
  function tileInfo(i, card) {
    var g = UI.g, p = g.players[UI.me];
    if (!p.explored[i]) return '<div class="dim">Unexplored darkness.</div>';
    var t = LR.TERRAIN[g.map.t[i]], y = LR.tileYield(g, i), sp = g.map.sp[i];
    var h = '<div class="t-head">' + t.name + (sp ? ' · ' + LR.SPECIALS[sp].name : '') + '</div>';
    h += '<div>' + yieldStr(y) + '</div>';
    var notes = [];
    if (!t.mv) notes.push('Impassable');
    else if (t.mv > 1) notes.push('Costs ' + t.mv + ' moves');
    if (t.def) notes.push('Defence +' + Math.round(t.def * 100) + '% (not mounted)');
    if (g.map.ruin[i]) notes.push('<span class="warn">Ruins: step here for a reward</span>');
    var own = g.owner[i] >= 0 ? LR.cityById(g, g.owner[i]) : null;
    if (own) notes.push('Land of <span style="color:' + g.players[own.owner].color + '">' + esc(own.name) + '</span>');
    if (notes.length) h += '<div class="dim">' + notes.join(' · ') + '</div>';
    var c = LR.cityAt(g, i), u = LR.vis(g, UI.me)[i] ? LR.unitAt(g, i) : null;
    if (c && !card) h += '<div><span style="color:' + g.players[c.owner].color + '">' + esc(c.name) + '</span> · pop ' + c.pop + ' · HP ' + c.hp + '/' + LR.maxHP(c) + ' · str ' + LR.cityStrength(g, c).toFixed(1) + '</div>';
    if (u && !card) h += '<div><span style="color:' + g.players[u.owner].color + '">' + esc(g.players[u.owner].name) + '</span> ' + U[u.type].name + (u.vet ? ' ★' : '') + ' · HP ' + u.hp + (U[u.type].cls !== 'civil' ? ' · str ' + U[u.type].str + (U[u.type].rs ? '/' + U[u.type].rs : '') : '') + '</div>';
    if (card && p.explored[i] && LR.passable(g, i)) {
      var why = LR.canFound(g, UI.me, i);
      h += '<div class="dim small">' + (why ? esc(why) : 'A city could be founded here.') + '</div>';
    }
    return h;
  }
  function forecast(u, i) {
    var g = UI.g, pv = LR.preview(g, u, i), c = LR.cityAt(g, i), d = LR.unitAt(g, i);
    var tname = c && c.owner !== u.owner ? c.name : (d ? g.players[d.owner].name + ' ' + U[d.type].name : '');
    var h = '<div class="t-head">' + (U[u.type].rs ? 'Shoot' : 'Attack') + ' ▸ ' + esc(tname) + '</div>';
    if (pv.civil) return h + '<div class="good">Defenceless — it will be destroyed.</div>';
    h += '<div class="odds"><span>You deal</span><span><b>' + pv.dealMin + '–' + pv.dealMax + '</b> of ' + (c ? c.hp : d.hp) + ' HP</span>';
    if (c && !pv.ranged) h += '<span>Capture</span><span class="pct ' + (pv.capture > 0.5 ? 'good' : pv.capture > 0 ? 'warn' : 'dim') + '">' + pct(pv.capture) + '</span>';
    else if (c) h += '<span>Capture</span><span class="dim">ranged can\'t capture</span>';
    else h += '<span>Kill</span><span class="pct ' + (pv.kill > 0.5 ? 'good' : pv.kill > 0 ? 'warn' : 'dim') + '">' + pct(pv.kill) + '</span>';
    h += '<span>You take</span><span><b>' + pv.takeMin + '–' + pv.takeMax + '</b> of ' + u.hp + ' HP</span>';
    h += '<span>Lose unit</span><span class="pct ' + (pv.die > 0.3 ? 'bad' : pv.die > 0 ? 'warn' : 'good') + '">' + pct(pv.die) + '</span></div>';
    h += '<div class="dim">Strength ' + pv.A.toFixed(1) + ' vs ' + pv.D.toFixed(1) + (pv.notes.length ? ' · ' + esc(pv.notes.join(', ')) : '') + '</div>';
    if (pv.ranged) h += '<div class="dim">Ranged: no return fire.</div>';
    return h;
  }
  function updateTip(mx, my) {
    var tip = $('tip'), g = UI.g, i = UI.hover;
    if (i < 0 || UI.dragging) { tip.classList.add('hidden'); return; }
    var u = UI.sel && UI.sel.unit, html, attack = false;
    UI.path = null; UI.pathFar = false;
    if (u && u.owner === UI.me && g.cur === UI.me && UI.targets.indexOf(i) >= 0) { html = forecast(u, i); attack = true; }
    else {
      html = tileInfo(i);
      if (u && u.owner === UI.me && g.cur === UI.me && i !== u.tile) {
        if (UI.reach && UI.reach[i] && UI.reach[i].stop) {
          UI.path = LR.pathFromReach(UI.reach, i);
          html += '<div class="sys">Move here' + (UI.reach[i].rem > 0 ? ' (' + UI.reach[i].rem + ' move left)' : '') + '</div>';
        } else if (g.players[UI.me].explored[i] && LR.passable(g, i) && !LR.unitAt(g, i)) {
          var path = LR.findPath(g, u, i, { vis: LR.vis(g, UI.me), limit: 1500 });
          if (path) {
            UI.path = path; UI.pathFar = true;
            var cost = 0; for (var k = 1; k < path.length; k++) cost += LR.TERRAIN[g.map.t[path[k]]].mv;
            html += '<div class="warn">Route: about ' + Math.max(1, Math.ceil(cost / U[u.type].mv)) + ' turns (click to set)</div>';
          }
        }
      }
      if (u && u.type === 'pioneer' && u.owner === UI.me && i === u.tile) {
        var why = LR.canFound(g, UI.me, i); html += '<div class="' + (why ? 'bad' : 'good') + '">' + (why || 'Press B to found a city here') + '</div>';
      }
    }
    tip.innerHTML = html; tip.classList.toggle('attack', attack); tip.classList.remove('hidden');
    var size = Rn.size(), tw = tip.offsetWidth, th = tip.offsetHeight;
    tip.style.left = Math.min(size.w - tw - 6, mx + 16) + 'px';
    tip.style.top = Math.min(size.h - th - 6, my + 16) + 'px';
    UI.dirty = true;
  }

  // ---------------- tech overlay ----------------
  UI.openTech = function () {
    var g = UI.g, p = g.players[UI.me], lore = empireYield().l;
    var tree = $('techTree'), colW = 186, rowH = 88;
    var h = '<svg></svg>';
    ['Tier I', 'Tier II', 'Tier III', 'Tier IV', 'Final'].forEach(function (n, k) { h += '<div class="tier-label" style="left:' + (k * colW) + 'px">' + n + '</div>'; });
    LR.TECH_ORDER.forEach(function (k) {
      var t = LR.TECHS[k], known = !!p.techs[k], avail = LR.canResearch(g, UI.me, k), cur = p.research === k;
      var cost = LR.techCost(g, UI.me, k), turns = lore > 0 ? Math.max(1, Math.ceil((cost - (cur ? p.lore : Math.min(p.lore, cost))) / lore)) : '∞';
      var cls = 'tech ' + (known ? 'known' : cur ? 'cur avail' : avail ? 'avail' : 'locked') + (k === 'radiance' ? ' final' : '');
      h += '<div class="' + cls + '" data-tech="' + k + '" style="left:' + ((t.tier - 1) * colW) + 'px;top:' + (18 + t.row * rowH) + 'px">' +
        '<span class="tcost">' + (known ? '✓' : cost + (avail || cur ? ' · ' + turns + 't' : '')) + '</span><div class="tname">' + t.name + '</div>' +
        '<div class="tunl">' + esc(LR.unlocksOf(k).join(', ')) + '</div></div>';
    });
    tree.innerHTML = h;
    // prerequisite lines
    var svg = tree.querySelector('svg'), lines = '';
    LR.TECH_ORDER.forEach(function (k) {
      var t = LR.TECHS[k];
      t.req.forEach(function (r) {
        var a = LR.TECHS[r], x1 = (a.tier - 1) * colW + 158, y1 = 18 + a.row * rowH + 24, x2 = (t.tier - 1) * colW, y2 = 18 + t.row * rowH + 24;
        var col = p.techs[r] ? 'rgba(0,255,102,0.55)' : 'rgba(122,154,138,0.35)';
        lines += '<path d="M' + x1 + ' ' + y1 + ' C' + (x1 + 16) + ' ' + y1 + ',' + (x2 - 16) + ' ' + y2 + ',' + x2 + ' ' + y2 + '" stroke="' + col + '" fill="none" stroke-width="2"/>';
      });
    });
    svg.innerHTML = lines;
    $('techHint').innerHTML = 'Lore <b class="l">+' + lore + '</b>/turn · ' + p.lore + ' banked. Click a cyan tech to research it. Costs rise 6% per city beyond the first. <span class="warn">Radiance</span> unlocks the Lumen Spire (Beacon victory).';
    tree.querySelectorAll('.tech.avail').forEach(function (el) {
      el.onclick = function () {
        if (g.cur !== UI.me) return;
        p.research = el.getAttribute('data-tech');
        // research completes instantly if banked lore already covers it
        $('techOverlay').classList.add('hidden'); UI.refresh(); UI.save();
      };
    });
    $('techOverlay').classList.remove('hidden');
  };

  // ---------------- help ----------------
  UI.openHelp = function () {
    var urows = LR.UNIT_ORDER.map(function (k) { var d = U[k]; return '<tr><td>' + d.name + '</td><td>' + (d.cls === 'civil' ? '—' : d.str) + '</td><td>' + (d.rs ? d.rs + ' (r' + d.range + ')' : '') + '</td><td>' + d.mv + '</td><td>' + d.cost + '</td><td class="dim">' + esc(d.desc) + '</td></tr>'; }).join('');
    $('helpBody').innerHTML =
      '<div class="help-cols"><div>' +
      '<h4>Goal</h4><p>Win by <b class="good">Conquest</b> (hold every rival capital), <b class="warn">Beacon</b> (research Radiance and finish the Lumen Spire), or <b class="sys">Score</b> (highest score when the turn limit is reached). You lose if all your cities fall.</p>' +
      '<h4>Each turn</h4><p>Press <b>Space</b> (or the big button) and the game walks you through what needs orders: research, idle cities, then units. Units with orders left show a white dot.</p>' +
      '<h4>Cities</h4><p>Pioneers found cities (2 empty hexes apart). Each citizen works one hex, chosen by the city\'s <b>focus</b>. Borders widen at population 3. Cities fire on an adjacent-ish enemy (range 2) at the end of your turn and heal when left alone.</p>' +
      '<h4>Combat</h4><p>Hover an enemy with a unit selected for the exact forecast. Ranged units take no return fire. A melee attack that drops a city to 0 HP captures it. Counters: <b>Spear/Pike</b> beat mounted · <b>Mounted</b> beat ranged and siege · <b>Catapults</b> crush cities. Forest +25%, hills +50% defence (not for mounted). Units that stay still fortify (+25%) and heal.</p>' +
      '<h4>Keys</h4><p><b>Space</b> next · <b>Shift+Enter</b> end turn · <b>B</b> found city · <b>F</b> fortify (waits until enemies come near) · <b>S</b> skip this turn · <b>T</b> tech · <b>H</b> help · <b>Esc</b> deselect · <b>WASD</b>/arrows pan · wheel zoom.</p>' +
      '</div><div>' +
      '<h4>Units</h4><table><tr><th>Unit</th><th>Str</th><th>Ranged</th><th>Mv</th><th>Cost</th><th></th></tr>' + urows + '</table>' +
      '<h4>Score</h4><p>3/pop · 6/city · 4/tech · 12/wonder · 1 per 3 hexes of land · 2/kill.</p>' +
      '<h4>Saving</h4><p>The game saves in this browser at the start of every turn and after your actions. Resume from the title screen.</p>' +
      '</div></div>';
    $('helpOverlay').classList.remove('hidden');
  };

  // ---------------- game over ----------------
  UI.gameOver = function () {
    var g = UI.g, o = g.over; if (!o) return;
    var won = o.winner === UI.me, rec = UI.records(), unlocks = [];
    if (!g.recorded) {
      g.recorded = true;
      rec.played++;
      if (won) {
        rec.wins[o.type] = (rec.wins[o.type] || 0) + 1;
        rec.byDiff[g.diff] = (rec.byDiff[g.diff] || 0) + 1;
        if (!rec.fastest || o.turn < rec.fastest.turn) rec.fastest = { turn: o.turn, type: o.type, diff: g.diff };
        var bk = { conquest: 'forge', beacon: 'quill', score: 'horn' }[o.type];
        if (bk && !rec.banners[bk]) { rec.banners[bk] = 1; unlocks.push(LR.BANNERS[bk].name + ': ' + LR.BANNERS[bk].desc); }
        if ((g.diff === 'warlord' || g.diff === 'sovereign') && !rec.sovereign) { rec.sovereign = true; unlocks.push('Sovereign difficulty'); }
      } else rec.losses++;
      if (!rec.banners.plough) { rec.banners.plough = 1; unlocks.push(LR.BANNERS.plough.name + ': ' + LR.BANNERS.plough.desc); }
      var my = LR.score(g, UI.me).total; if (my > rec.best) rec.best = my;
      rec.kills += g.players[UI.me].kills;
      UI.saveRecords(rec);
      UI.clearSave();
    }
    var wname = o.winner >= 0 ? g.players[o.winner].name : 'Nobody';
    var how = { conquest: 'by Conquest', beacon: 'by raising the Lumen Spire', score: 'on Score at the end of the age' }[o.type];
    var h = '<h2 class="' + (won ? 'good' : 'bad') + '">' + (won ? 'Victory' : 'Defeat') + '</h2>';
    h += '<p>' + (won ? 'Your light endures. You won ' + how + ' on turn ' + o.turn + '.' : esc(wname) + ' won ' + how + ' on turn ' + o.turn + '.') + '</p>';
    h += '<div class="dim small">Points by category</div><table class="score-table"><tr><th>House</th><th>Pop</th><th>Cities</th><th>Lore</th><th>Wonders</th><th>Land</th><th>Kills</th><th>Score</th></tr>' +
      g.players.map(function (p) { var s = LR.score(g, p.id); return '<tr style="color:' + p.color + '"><td>' + esc(p.name) + (p.alive ? '' : ' ✝') + '</td><td>' + s.pop + '</td><td>' + s.cities + '</td><td>' + s.techs + '</td><td>' + s.wonders + '</td><td>' + s.land + '</td><td>' + s.kills + '</td><td><b>' + s.total + '</b></td></tr>'; }).join('') + '</table>';
    unlocks.forEach(function (u) { h += '<div class="unlock">Unlocked · ' + esc(u) + '</div>'; });
    h += '<div class="dim small">Seed ' + g.seed + ' · ' + LR.SIZES[g.size].name + ' · ' + LR.DIFFS[g.diff].name + '</div>';
    h += '<div class="btnrow"><button id="goTitle" class="primary">New game</button><button id="goMap">View the map</button></div>';
    $('modalCard').innerHTML = h; $('modal').classList.remove('hidden');
    $('goTitle').onclick = function () { $('modal').classList.add('hidden'); LR.Main.showTitle(); };
    $('goMap').onclick = function () { $('modal').classList.add('hidden'); LR.revealAll(g, UI.me); UI.refresh(); };
  };

  // ---------------- input wiring ----------------
  UI.bind = function () {
    var cv = $('map'), down = null;
    cv.addEventListener('mousedown', function (e) { if (e.button === 0) down = { x: e.clientX, y: e.clientY, cx: Rn.cam.x, cy: Rn.cam.y, moved: false }; });
    window.addEventListener('mousemove', function (e) {
      if (!UI.g) return;
      var r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      if (down) {
        var dx = e.clientX - down.x, dy = e.clientY - down.y;
        if (down.moved || Math.abs(dx) + Math.abs(dy) > 6) {
          down.moved = true; UI.dragging = true;
          Rn.cam.x = down.cx - dx; Rn.cam.y = down.cy - dy; Rn.clamp(UI.g); UI.dirty = true;
          $('tip').classList.add('hidden'); return;
        }
      }
      if (e.target !== cv) { if (UI.hover !== -1) { UI.hover = -1; UI.path = null; $('tip').classList.add('hidden'); UI.dirty = true; } return; }
      var i = Rn.pick(UI.g, mx, my);
      if (i !== UI.hover) { UI.hover = i; UI.dirty = true; }
      updateTip(mx, my);
    });
    window.addEventListener('mouseup', function (e) {
      if (!down) return;
      var wasDrag = down.moved; down = null; UI.dragging = false;
      if (wasDrag || e.target !== cv) return;
      var r = cv.getBoundingClientRect();
      clickTile(Rn.pick(UI.g, e.clientX - r.left, e.clientY - r.top));
      updateTip(e.clientX - r.left, e.clientY - r.top);
    });
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); UI.select(null); });
    cv.addEventListener('wheel', function (e) {
      e.preventDefault(); var r = cv.getBoundingClientRect();
      Rn.zoom(UI.g, e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - r.left, e.clientY - r.top); UI.dirty = true;
    }, { passive: false });
    window.addEventListener('resize', function () { if (UI.g) { Rn.resize(); Rn.clamp(UI.g); UI.dirty = true; } });
    if (window.ResizeObserver) new ResizeObserver(function () { if (UI.g) { Rn.resize(); Rn.clamp(UI.g); UI.dirty = true; } }).observe($('mapWrap'));
    window.addEventListener('keydown', function (e) {
      if (!UI.g || $('game').classList.contains('hidden')) return;
      if (e.target.tagName === 'INPUT') return;
      var overlayOpen = !$('techOverlay').classList.contains('hidden') || !$('helpOverlay').classList.contains('hidden') || !$('dialog').classList.contains('hidden') || !$('modal').classList.contains('hidden');
      if (e.key === 'Escape') {
        if (!$('dialog').classList.contains('hidden')) $('dialog').classList.add('hidden');
        else if (overlayOpen) { $('techOverlay').classList.add('hidden'); $('helpOverlay').classList.add('hidden'); }
        else UI.select(null);
        return;
      }
      if (overlayOpen) { if (e.key === 'Enter' && !$('dialog').classList.contains('hidden')) { e.preventDefault(); $('dialogOk').click(); } return; }
      var k = e.key.toLowerCase(), pan = 60;
      if (k === ' ' || (k === 'enter' && !e.shiftKey)) { e.preventDefault(); UI.next(); }
      else if (k === 'enter' && e.shiftKey) { e.preventDefault(); UI.endTurn(false); }
      else if (k === 'b') UI.found();
      else if (k === 'f') UI.fortify();
      else if (k === 's' && UI.sel && UI.sel.unit) UI.skip();
      else if (k === 't') UI.openTech();
      else if (k === 'h' || k === '?') UI.openHelp();
      else if (k === 'arrowleft' || k === 'a') { Rn.cam.x -= pan; }
      else if (k === 'arrowright' || k === 'd') { Rn.cam.x += pan; }
      else if (k === 'arrowup' || k === 'w') { Rn.cam.y -= pan; }
      else if (k === 'arrowdown' || (k === 's')) { Rn.cam.y += pan; }
      else return;
      Rn.clamp(UI.g); UI.dirty = true;
    });
    $('btnNext').onclick = UI.next;
    $('btnEnd').onclick = function () { UI.endTurn(false); };
    $('researchBtn').onclick = UI.openTech;
    $('btnTech').onclick = UI.openTech;
    $('btnHelp').onclick = UI.openHelp;
    $('btnHelp2').onclick = function () { UI.openHelp(); };
    $('techClose').onclick = function () { $('techOverlay').classList.add('hidden'); };
    $('helpClose').onclick = function () { $('helpOverlay').classList.add('hidden'); };
    $('techOverlay').onclick = function (e) { if (e.target === $('techOverlay')) $('techOverlay').classList.add('hidden'); };
    $('helpOverlay').onclick = function (e) { if (e.target === $('helpOverlay')) $('helpOverlay').classList.add('hidden'); };
    $('btnMenu').onclick = function () {
      UI.confirm('Menu', '<p>Your game is saved every turn. Return to the title screen? You can resume from there.</p><p class="dim small">Seed ' + UI.g.seed + ' · ' + LR.SIZES[UI.g.size].name + ' · ' + LR.DIFFS[UI.g.diff].name + '</p>',
        'Title screen', function () { UI.save(); LR.Main.showTitle(); }, 'Keep playing');
    };
  };
})();

// Deep Static — keyboard play. Arrow keys move a focus ring over anything clickable (spatially), Enter/Space
// clicks it, and each screen has number-key and letter shortcuts. The ring only shows once a key is pressed;
// moving the mouse hides it again. Focus is remembered by an element's identity, so it survives re-renders.
const Keys = {
  on: false, cur: null, ret: null, lastFoe: null, lastRect: null, scopeKey: '',
  SEL: 'button, [data-hand], .foe, #pstat, [data-script], [data-node], [data-runner], [data-rwcard], [data-bossmod], [data-buy], [data-repair], [data-choice], [data-pick], .ogrid .card, .modchip',

  dialogOpen() { return !$('#dialog').classList.contains('hidden'); },
  overlayOpen() { return !$('#overlay').classList.contains('hidden'); },
  targeting() { return !!(UI.sel && S.run && S.run.screen === 'combat'); },
  screen() { return Keys.dialogOpen() ? 'dialog' : Keys.overlayOpen() ? 'overlay' : UI.toTitle || !S.run ? (S.last && UI.showLast && !UI.toTitle ? 'over' : 'title') : S.run.screen; },

  items() {
    const roots = Keys.dialogOpen() ? [$('#dialog')] : Keys.overlayOpen() ? [$('#overlay')] : [$('#hud'), $('#screen')];
    let els = roots.flatMap(r => [...r.querySelectorAll(Keys.SEL)]).filter(el =>
      !el.disabled && el.getClientRects().length && !el.closest('.hidden, .sold, .locked, .taken') &&
      !el.matches('.foe.dead, .choice.no') && !(el.matches('.modchip') && el.closest('#screen')));
    if (Keys.targeting()) els = els.filter(el => el.matches('.foe.targetable'));
    return els;
  },
  id(el) {
    for (const a of ['hand', 'uid', 'script', 'node', 'runner', 'threat', 'rw', 'rwcard', 'bossmod', 'buy', 'repair', 'choice', 'pick', 'pile', 'act'])
      if (el.dataset[a] !== undefined) return a + '=' + el.dataset[a];
    if (el.id) return '#' + el.id;
    const all = [...document.querySelectorAll(Keys.SEL)];
    return 'i' + all.indexOf(el);
  },
  // Where focus goes when nothing is focused yet on this screen.
  DEFAULT: {
    combat: '[data-hand]:not(.off), [data-hand], .endturn', map: '[data-node]', event: '[data-choice], [data-act="leaveevent"]',
    repair: '[data-repair]', reward: '.cardrow .card, [data-bossmod], [data-rw], .primary', market: '[data-buy]',
    title: '.primary', over: '.primary', overlay: '[data-pick], .ogrid .card, button', dialog: '#mClose, #dlgYes',
  },
  resolve(items) {
    const find = id => id && items.find(el => Keys.id(el) === id);
    let el = find(Keys.cur);
    if (!el && Keys.targeting()) el = find(Keys.lastFoe) || items[0];
    if (!el && Keys.ret) { el = find(Keys.ret); Keys.ret = null; }
    if (!el && Keys.lastRect && Keys.cur) el = Keys.nearest(items, Keys.lastRect);
    if (!el) {
      const scr = Keys.screen();
      // A danger dialog (wipe, abandon) starts on Cancel, so Enter can't destroy anything by accident.
      const sel = scr === 'dialog' && $('#dialog .dcard.danger') ? '#dlgNo' : Keys.DEFAULT[scr];
      if (sel) for (const s of sel.split(', ')) { el = items.find(e => e.matches(s)); if (el) break; }
      el = el || items[0];
    }
    return el || null;
  },
  nearest(items, r) {
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let best = null, bd = Infinity;
    for (const el of items) { const q = el.getBoundingClientRect(), d = Math.hypot(q.left + q.width / 2 - cx, q.top + q.height / 2 - cy); if (d < bd) { bd = d; best = el; } }
    return best;
  },

  paint() {
    $$('.kfocus').forEach(e => e.classList.remove('kfocus'));
    const tip = $('#tip');
    if (!Keys.on) return;
    if (Keys.screen() !== Keys.scopeKey) { Keys.scopeKey = Keys.screen(); Keys.cur = null; }
    const items = Keys.items(), el = Keys.resolve(items);
    if (!el) { tip.classList.add('hidden'); return; }
    Keys.cur = Keys.id(el); Keys.lastRect = el.getBoundingClientRect();
    el.classList.add('kfocus');
    // Aim cards at the focused foe so the damage preview matches.
    if (Keys.targeting() && el.matches('.foe')) {
      Keys.lastFoe = Keys.cur;
      if (UI.hoverFoe !== el.dataset.uid) { UI.hoverFoe = el.dataset.uid; UI.renderCombat(); Keys.label(); return Keys.paint(); }
    }
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const text = Keys.tipFor(el);
    if (!text) { tip.classList.add('hidden'); return; }
    tip.textContent = text; tip.classList.remove('hidden');
    const r = el.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight;
    if (el.matches('.foe')) {
      // Beside the whole enemy row, so it covers neither another enemy nor Overclock / End turn below.
      const foes = $$('#screen .foe').map(f => f.getBoundingClientRect()).filter(q => q.width);
      const L = Math.min(...foes.map(q => q.left)), R = Math.max(...foes.map(q => q.right)), T = Math.min(...foes.map(q => q.top));
      const w = tip.offsetWidth;
      if (R + 12 + w < W) tip.style.left = (R + 12) + 'px';
      else if (L - 12 - w > 0) tip.style.left = (L - 12 - w) + 'px';
      else { tip.style.left = Math.max(8, Math.min(r.left, W - w - 8)) + 'px'; tip.style.top = (r.bottom + 8) + 'px'; return; }
      // Keep it above the player zone (piles, Overclock) where there's room, but below the HUD.
      const pz = $('#screen .pzone'), hud = $('#hud');
      const floor = pz ? pz.getBoundingClientRect().top - 6 : H - 8, ceil = hud && hud.getClientRects().length ? hud.getBoundingClientRect().bottom + 4 : 8;
      tip.style.top = Math.max(ceil, Math.min(T, floor - tip.offsetHeight)) + 'px';
      return;
    }
    const x = Math.max(8, Math.min(r.left, W - tip.offsetWidth - 8));
    const below = r.bottom + 8 + tip.offsetHeight < H;
    tip.style.left = x + 'px'; tip.style.top = (below ? r.bottom + 8 : Math.max(8, r.top - tip.offsetHeight - 8)) + 'px';
  },
  // Foes and the player panel gather every tooltip inside them, since you can't hover the small chips.
  tipFor(el) {
    if (el.matches('.foe')) return el.dataset.tip || '';
    if (el.matches('#pstat')) return [el.dataset.tip, ...[...el.querySelectorAll('[data-tip]')].map(e => e.dataset.tip)].filter(Boolean).join('\n');
    return el.dataset.tip || '';
  },

  move(dir) {
    const items = Keys.items(); if (!items.length) return;
    const cur = Keys.resolve(items);
    if (!cur || Keys.cur !== Keys.id(cur)) return Keys.focus(cur);
    if (dir === 'next' || dir === 'prev') {
      const i = items.indexOf(cur), n = items.length;
      return Keys.focus(items[(i + (dir === 'next' ? 1 : n - 1)) % n]);
    }
    const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best = null, bs = Infinity;
    for (const el of items) {
      if (el === cur) continue;
      const b = el.getBoundingClientRect(), dx = b.left + b.width / 2 - ax, dy = b.top + b.height / 2 - ay;
      const along = { left: -dx, right: dx, up: -dy, down: dy }[dir], across = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
      if (along <= 4) continue;
      const s = along + across * 2.5;
      if (s < bs) { bs = s; best = el; }
    }
    if (best) Keys.focus(best);
  },
  focus(el) { if (!el) return; Keys.cur = Keys.id(el); Keys.paint(); },
  click(el) {
    if (!el) return;
    if (el.matches('[data-hand], [data-script]')) Keys.ret = Keys.id(el);
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    setTimeout(Keys.paint, 0);
  },
  clickSel(sel) { const el = document.querySelector(sel); if (el && !el.disabled) { Keys.cur = Keys.id(el); Keys.click(el); return true; } return false; },
  // The nth item of the screen's main choice list (1-based), for number keys.
  nth(n) {
    const scr = Keys.screen(), items = Keys.items();
    let list = [];
    if (scr === 'map') list = items.filter(e => e.matches('[data-node]')).sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
    else if (scr === 'event') list = items.filter(e => e.matches('[data-choice]'));
    else if (scr === 'repair') list = items.filter(e => e.matches('[data-repair]'));
    else if (scr === 'reward') { const row = $('#screen .cardrow'); list = row ? items.filter(e => row.contains(e)) : items.filter(e => e.matches('[data-bossmod]')); }
    else if (scr === 'overlay') list = items.filter(e => e.matches('[data-pick]'));
    else if (scr === 'title') list = items.filter(e => e.matches('[data-threat]'));
    const el = scr === 'title' ? list[n] : list[n - 1];   // Threat buttons start at 0.
    if (el) { Keys.cur = Keys.id(el); Keys.click(el); }
  },
  scroll(dy) {
    const box = Keys.overlayOpen() ? $('#overlay') : $('#mapbox');
    if (box) box.scrollBy({ top: dy * box.clientHeight * 0.8, behavior: 'smooth' }); else window.scrollBy({ top: dy * innerHeight * 0.8, behavior: 'smooth' });
  },

  onKey(ev) {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const k = ev.key, low = k.length === 1 ? k.toLowerCase() : k;
    const nav = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[k] || (k === 'Tab' ? (ev.shiftKey ? 'prev' : 'next') : null);
    const handled = () => { ev.preventDefault(); if (!Keys.on) { Keys.on = true; } };
    if (nav) { handled(); if (!Keys.on || !Keys.cur) { Keys.on = true; Keys.paint(); if (nav !== 'next' && nav !== 'prev') return; } return Keys.move(nav); }
    if (k === 'PageDown' || k === 'PageUp') { ev.preventDefault(); return Keys.scroll(k === 'PageDown' ? 1 : -1); }
    if (k === 'Enter' || k === ' ') {
      handled(); if (ev.repeat) return;
      const items = Keys.items(), el = Keys.resolve(items);
      // Outside dialogs, the first press only shows the ring, so a stray Enter never plays a card.
      if (!Keys.dialogOpen() && (!Keys.cur || !el || Keys.id(el) !== Keys.cur)) { Keys.paint(); return; }
      return Keys.click(el);
    }
    if (ev.repeat) return;

    // Dialogs: the built-in ask() and the run menu.
    if (Keys.dialogOpen()) {
      if (k === 'Escape') { handled(); if (UI._dlg) UI.closeDialog(false); else Keys.clickSel('#mClose'); setTimeout(Keys.paint, 0); }
      return;
    }
    if (Keys.overlayOpen()) {
      if (k === 'Escape') { handled(); if (!(UI.picker && UI.picker.mandatory)) UI.closeOverlay(true); Keys.paint(); }
      else if (/^[1-9]$/.test(k)) { handled(); Keys.nth(+k); }
      return;
    }

    const run = S.run, scr = Keys.screen();
    if (low === '?' || low === 'h') { handled(); return UI.howTo(); }
    if (scr === 'title') {
      if (/^[0-9]$/.test(k)) { handled(); Keys.nth(+k); }
      else if (low === 'n') { handled(); Keys.clickSel('[data-act="newrun"]'); }
      else if (low === 'c') { handled(); Keys.clickSel('[data-act="continue"]'); }
      else if (k === 'Escape' && UI.toTitle && run) { handled(); UI.onAct('continue'); }
      return;
    }
    if (!run) return;
    if (low === 'd') { handled(); return UI.onAct('deck'); }
    if (low === 'm') { handled(); return UI.menu(); }
    if (low === 'c') { handled(); return Keys.clickSel('[data-act="leavereward"], [data-act="leavemarket"], [data-act="leaveevent"], [data-act="totitle"]'); }

    if (scr === 'combat' && run.combat) {
      const c = run.combat;
      if (k === 'Escape') { handled(); if (UI.sel) { UI.sel = null; UI.hoverFoe = null; UI.render(); } else UI.menu(); return; }
      if (low === 'e') { handled(); return UI.endTurn(); }
      if (low === 'o') { handled(); return UI.onAct('overclock'); }
      if (low === 'z' || low === 'x' || low === 'v') { handled(); const slot = 'zxv'.indexOf(low); if (run.scripts[slot]) { Keys.ret = Keys.cur; UI.clickScript(slot); } return; }
      if (low === 'a') { handled(); return UI.openDeck(c.draw, 'Draw pile'); }
      if (low === 's') { handled(); return UI.openDeck(c.discard, 'Discard pile'); }
      if (/^[0-9]$/.test(k)) {
        handled();
        const n = k === '0' ? 10 : +k;
        if (UI.sel) { const foes = c.enemies.filter(e => e.alive); if (foes[n - 1]) UI.clickFoe(foes[n - 1].uid); }
        else { Keys.ret = 'hand=' + (n - 1); UI.clickCard(n - 1); }
        return Keys.paint();
      }
      return;
    }
    if (k === 'Escape') { handled(); return UI.menu(); }
    if (/^[1-9]$/.test(k)) { handled(); Keys.nth(+k); }
  },
};

// ---------- On-screen key labels ----------
// Badges are added after every render from the same rules the handlers use, so a label can't lie.
Keys.badge = (el, key, cls = '') => {
  if (!el) return;
  const k = document.createElement('kbd'); k.className = 'key ' + cls; k.textContent = key;
  if (cls.includes('pre')) el.prepend(k); else el.append(k);
};
Keys.label = () => {
  $$('kbd.key, .mkey').forEach(k => k.remove());
  const B = Keys.badge, q = s => document.querySelector(s);
  // Dialogs and overlays.
  if (Keys.dialogOpen()) {
    B(q('#dlgNo'), 'Esc'); B(q('#mClose'), 'Esc');
    if (!q('#dlgNo')) B(q('#dlgYes'), 'Enter');
    return;
  }
  B(q('[data-act="closeov"]'), 'Esc'); B(q('[data-act="cancelpick"]'), 'Esc');
  $$('#overlay [data-pick]').slice(0, 9).forEach((el, i) => B(el, i + 1, 'corner'));
  // HUD.
  B(q('#hud [data-act="deck"]'), 'D'); B(q('#hud [data-act="menu"]'), 'M');
  $$('#hud .script').forEach((el, i) => { if (el.dataset.script !== undefined) B(el, 'ZXV'[i], 'mini'); });
  // Title.
  B(q('[data-act="continue"]'), 'C'); B(q('[data-act="newrun"]'), 'N'); B(q('[data-act="howto"]'), 'H');
  // Continue / leave buttons.
  B(q('[data-act="leavereward"], [data-act="leavemarket"], [data-act="leaveevent"], [data-act="totitle"]'), 'C');
  // Combat.
  $$('#screen [data-hand]').slice(0, 9).forEach((el, i) => B(el, i + 1, 'under'));
  if (Keys.targeting()) $$('#screen .foe.targetable').slice(0, 9).forEach((el, i) => B(el, i + 1, 'corner big'));
  B(q('[data-act="overclock"]'), 'O'); B(q('[data-act="endturn"]'), 'E');
  B(q('[data-pile="draw"]'), 'A'); B(q('[data-pile="discard"]'), 'S');
  // Numbered choices.
  $$('#screen [data-choice]').forEach((el, i) => B(el.querySelector('b') || el, i + 1, 'pre'));
  $$('#screen [data-repair]').forEach((el, i) => B(el.querySelector('b') || el, i + 1, 'pre'));
  const row = q('#screen .cardrow');
  if (row) [...row.querySelectorAll('.card')].forEach((el, i) => B(el, i + 1, 'under'));
  else $$('#screen [data-bossmod]').forEach((el, i) => B(el, i + 1, 'corner'));
  // Map nodes (SVG): a small number tag above each reachable node, left to right.
  const nodes = $$('#screen [data-node]').sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
  nodes.slice(0, 9).forEach((g, i) => {
    const c = g.querySelector('circle.ring'), cx = +c.getAttribute('cx'), cy = +c.getAttribute('cy'), r = +c.getAttribute('r');
    const NS = 'http://www.w3.org/2000/svg', t = document.createElementNS(NS, 'g');
    t.setAttribute('class', 'mkey');
    t.innerHTML = `<rect x="${cx + r - 6}" y="${cy - r - 10}" width="16" height="16" rx="3" fill="#fff"/><text x="${cx + r + 2}" y="${cy - r + 2}" text-anchor="middle" font-size="12" font-weight="700" fill="#000">${i + 1}</text>`;
    g.append(t);
  });
};
for (const f of ['openDeck', 'openPicker']) { const o = UI[f]; UI[f] = function () { const r = o.apply(this, arguments); Keys.label(); Keys.paint(); return r; }; }
for (const f of ['ask', 'menu']) { const o = UI[f]; UI[f] = function () { const r = o.apply(this, arguments); Keys.label(); return r; }; }
{ const o = UI.closeOverlay; UI.closeOverlay = function () { const r = o.apply(this, arguments); Keys.label(); return r; }; }
{ const o = UI.closeDialog; UI.closeDialog = function () { const r = o.apply(this, arguments); Keys.label(); return r; }; }

document.addEventListener('keydown', ev => { Keys.onKey(ev); if (Keys.on) setTimeout(Keys.paint, 0); });
// Using the mouse hides the ring (a re-render under a still mouse fires no mousemove, so this only reacts to real moves).
document.addEventListener('mousemove', ev => { if (Keys.on && (Math.abs(ev.movementX) + Math.abs(ev.movementY) > 2)) { Keys.on = false; Keys.paint(); $('#tip').classList.add('hidden'); } });
{
  const _r = UI.render;
  UI.render = function () { const out = _r.apply(this, arguments); Keys.label(); Keys.paint(); return out; };
}

/* Lumen Reach — boot, title screen and new-game setup. */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var M = LR.Main = {};
  var opts = { size: 'medium', length: 'standard', diff: 'captain', banner: 'none' };
  try { var saved = JSON.parse(localStorage.getItem('lumenreach.opts.v1') || 'null'); if (saved) for (var k in saved) opts[k] = saved[k]; } catch (e) { /* ignore */ }

  function seg(el, items, cur, onPick) {
    el.innerHTML = '';
    items.forEach(function (it) {
      var b = document.createElement('button');
      b.textContent = it.label; b.title = it.title || '';
      if (it.key === cur) b.classList.add('on');
      if (it.locked) b.classList.add('locked');
      b.onclick = function () { onPick(it); };
      el.appendChild(b);
    });
  }
  function renderOptions() {
    var rec = LR.UI.records();
    if (opts.diff === 'sovereign' && !rec.sovereign) opts.diff = 'warlord';
    if (!rec.banners[opts.banner]) opts.banner = 'none';
    seg($('optSize'), Object.keys(LR.SIZES).map(function (k) { var s = LR.SIZES[k]; return { key: k, label: s.name + ' · ' + s.rivals + ' rival' + (s.rivals > 1 ? 's' : ''), title: s.W + '×' + s.H + ' hexes' }; }),
      opts.size, function (it) { opts.size = it.key; renderOptions(); });
    seg($('optLength'), Object.keys(LR.LENGTHS).map(function (k) { return { key: k, label: LR.LENGTHS[k].name + ' · ' + LR.LENGTHS[k].turns + ' turns' }; }),
      opts.length, function (it) { opts.length = it.key; renderOptions(); });
    seg($('optDiff'), LR.DIFF_ORDER.map(function (k) { return { key: k, label: LR.DIFFS[k].name, locked: k === 'sovereign' && !rec.sovereign }; }),
      opts.diff, function (it) { if (it.locked) { $('diffDesc').innerHTML = '<span class="warn">Locked.</span> ' + LR.DIFFS[it.key].desc; return; } opts.diff = it.key; renderOptions(); });
    $('diffDesc').textContent = LR.DIFFS[opts.diff].desc;
    seg($('optBanner'), LR.BANNER_ORDER.map(function (k) { return { key: k, label: LR.BANNERS[k].name.replace('Banner of the ', ''), locked: !rec.banners[k] }; }),
      opts.banner, function (it) {
        if (it.locked) { $('bannerDesc').innerHTML = '<span class="warn">Locked.</span> ' + LR.BANNERS[it.key].desc + ' Unlock: ' + LR.BANNERS[it.key].unlock; return; }
        opts.banner = it.key; renderOptions();
      });
    $('bannerDesc').textContent = LR.BANNERS[opts.banner].desc;
    // records
    var r = rec, rows = [
      ['Games finished', r.played], ['Victories', (r.wins.conquest + r.wins.beacon + r.wins.score) + ' <span class="dim">(conquest ' + r.wins.conquest + ' · beacon ' + r.wins.beacon + ' · score ' + r.wins.score + ')</span>'],
      ['Defeats', r.losses], ['Best score', r.best || '—'],
      ['Fastest win', r.fastest ? 'turn ' + r.fastest.turn + ' <span class="dim">(' + r.fastest.type + ', ' + LR.DIFFS[r.fastest.diff].name + ')</span>' : '—'],
      ['Units destroyed', r.kills],
      ['Wins by difficulty', LR.DIFF_ORDER.map(function (k) { return LR.DIFFS[k].name.charAt(0) + ':' + (r.byDiff[k] || 0); }).join(' ')],
      ['Banners', LR.BANNER_ORDER.filter(function (k) { return k !== 'none' && r.banners[k]; }).length + '/4 unlocked']
    ];
    $('records').innerHTML = rows.map(function (x) { return '<div class="rec-row"><span class="dim">' + x[0] + '</span><span>' + x[1] + '</span></div>'; }).join('');
    try { localStorage.setItem('lumenreach.opts.v1', JSON.stringify(opts)); } catch (e) { /* ignore */ }
  }

  M.showTitle = function () {
    $('game').classList.add('hidden'); $('title').classList.remove('hidden');
    ['techOverlay', 'helpOverlay', 'modal', 'dialog'].forEach(function (id) { $(id).classList.add('hidden'); });
    LR.UI.g = null;
    renderOptions();
    var sv = LR.UI.loadSave();
    if (sv && !sv.over) {
      var me = sv.players.filter(function (p) { return p.human; })[0];
      $('resumeCard').classList.remove('hidden');
      $('resumeInfo').innerHTML = 'Turn <b>' + sv.turn + '</b>/' + sv.turnLimit + ' · ' + LR.SIZES[sv.size].name + ' · ' + LR.DIFFS[sv.diff].name +
        (me ? ' · ' + LR.citiesOf(sv, me.id).length + ' cities · score ' + LR.score(sv, me.id).total : '');
      $('btnResume').onclick = function () { LR.UI.start(sv); };
      $('btnDiscard').onclick = function () {
        LR.UI.confirm('Abandon game?', '<p>Delete the saved game on turn ' + sv.turn + '? This cannot be undone.</p>', 'Abandon', function () { LR.UI.clearSave(); M.showTitle(); });
      };
    } else $('resumeCard').classList.add('hidden');
  };

  function startNew() {
    var seedTxt = $('optSeed').value.trim(), seed;
    if (seedTxt) seed = /^-?\d+$/.test(seedTxt) ? parseInt(seedTxt, 10) : LR.hashSeed(seedTxt);
    var go = function () {
      var g = LR.newGame({ seed: seed, size: opts.size, length: opts.length, diff: opts.diff, banner: opts.banner });
      LR.UI.start(g);
      LR.UI.toast('Found your second city with the Pioneer, then press Space to cycle orders.', 'sys');
    };
    if (LR.UI.loadSave()) LR.UI.confirm('Start a new game?', '<p>This replaces your saved game in progress.</p>', 'Start', go);
    else go();
  }

  M.boot = function () {
    LR.Render.init($('map'));
    LR.UI.bind();
    $('btnStart').onclick = startNew;
    M.showTitle();
  };
  M.boot();
})();

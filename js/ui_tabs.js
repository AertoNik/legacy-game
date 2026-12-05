/* LEGACY — UI tabs (Tasks, Empire, Society, Profile) and feature modals */
'use strict';
(function () {
  const UI = L.UI, U = L.util, D = L.D;
  const $ = UI.$, $$ = UI.$$;
  const S = () => L.S;
  const t = (k, p) => L.t(k, p);
  const tr = (o) => L.tr(o);
  const ic = (n, c, s) => L.icon(n, c, s);
  const money = (v, sh) => U.fmtMoney(v, sh);
  const sub = (k, def) => UI.state.sub[k] || def;

  /* =================== TASKS =================== */
  function taskRow(tk) {
    const done = L.Tasks.isDone(tk);
    const cat = D.TASK_CATS[tk.cat] || D.TASK_CATS.personal;
    const timer = S().tasks.timer;
    const running = timer && timer.taskId === tk.id;
    const dots = '<span class="diff d' + tk.diff + '">' + '<i></i>'.repeat(tk.diff) + '</span>';
    return '<div class="task' + (done ? ' done' : '') + (tk.comeback ? ' comeback' : '') + (UI.state.hlStat && tk.stat === UI.state.hlStat && !done ? ' hl' : '') + '">' +
      '<span class="t-ic" style="--c:' + cat.color + '">' + ic(cat.icon, '', 20) + '</span>' +
      '<div class="t-b"><div class="t-n">' + U.esc(L.Tasks.title(tk)) + (tk.period === 'weekly' ? ' <span class="badge wk">' + t('weekly') + '</span>' : '') + (tk.custom ? ' <span class="badge cu">' + t('custom') + '</span>' : '') + '</div>' +
      '<div class="t-m"><span class="gold">' + money(tk.reward) + '</span><span>' + ic(D.STATS[tk.stat].icon, '', 13) + ' ' + tr(D.STATS[tk.stat].name) + ' +' + (tk.diff >= 3 ? 2 : 1) + '</span>' + dots + (tk.min ? '<span>' + ic('timer', '', 13) + tk.min + t('minShort') + '</span>' : '') + '</div></div>' +
      '<div class="t-a">' + (done ? '<span class="done-badge">' + ic('check', '', 18) + '</span>' :
        ((tk.min && !running ? '<button class="icon-btn sm" data-act="timerStart" data-id="' + tk.id + '" title="' + t('focusTimer') + '">' + ic('timer', '', 18) + '</button>' : '') +
          '<button class="btn gold sm" data-act="taskDone" data-id="' + tk.id + '" data-stat="' + tk.stat + '" data-tut="task-done">' + t('done') + '</button>')) +
      (tk.custom ? '<button class="icon-btn sm ghost" data-act="taskDel" data-id="' + tk.id + '">' + ic('trash', '', 16) + '</button>' : '') + '</div></div>';
  }
  UI.tabs.tasks = function () {
    const s = S();
    const cap = L.Tasks.dailyCap(), earned = L.Tasks.earnedToday();
    const streak = L.Activity.streak();
    const f = sub('tasks', 'today');
    let html = '<div class="card hero-tasks"><div class="ht-l"><div class="streak">' + ic('fire', '', 26) + '<b>' + streak + '</b><small>' + t('streakDays') + '</small></div></div>' +
      '<div class="ht-r"><div class="row between"><small>' + t('todayEarned') + '</small><small><b>' + money(earned) + '</b> / ' + money(cap) + '</small></div>' + UI.bar(earned, cap, 'gold') +
      '<div class="row between mt6"><small>' + t('doneToday', { n: L.Tasks.countToday() }) + '</small><button class="link" data-act="restDay">' + ic('leaf', '', 14) + t('restDay') + '</button></div></div></div>';
    const ts = L.Tasks.timerState();
    if (ts) {
      const tk = L.Tasks.get(ts.taskId);
      html += '<div class="card timer-card' + (ts.done ? ' ready' : '') + '"><div class="tm-ring" style="--p:' + (Math.min(1, ts.elapsed / ts.dur) * 100).toFixed(1) + '"><span class="tm-time" data-timer>' + U.fmtTime(ts.left) + '</span></div>' +
        '<div class="tm-b"><small>' + t('focusTimer') + (ts.paused ? ' · ' + t('paused') : '') + '</small><b>' + U.esc(tk ? L.Tasks.title(tk) : '') + '</b><small class="muted">' + t('timerBonus') + '</small>' +
        '<div class="row gap mt6">' + (ts.done ? '<button class="btn gold sm" data-act="taskDone" data-id="' + ts.taskId + '" data-timer="1">' + t('claim') + ' +10%</button>' : '<button class="btn cream sm" data-act="timerPause">' + ic(ts.paused ? 'play' : 'pause', '', 16) + '</button>') +
        '<button class="btn ghost sm" data-act="timerCancel">' + t('cancel') + '</button></div></div></div>';
    }
    if (UI.state.hlStat && D.STATS[UI.state.hlStat]) {
      const k = UI.state.hlStat, b = UI.state.hlBiz && D.BUSINESS[UI.state.hlBiz];
      const need = b && b.req ? b.req[k] : null;
      html += '<div class="card hl-banner" style="--c:' + D.STATS[k].color + '">' + ic(D.STATS[k].icon, '', 18) + '<div><b>' + t('hlTitle', { stat: tr(D.STATS[k].name) }) + '</b><small>' + (b ? t('hlFor', { biz: tr(b.name), have: s.stats[k], need }) : '') + ' ' + t('rqLimit', { n: D.STAT_LIMITS.perStatDay }) + '</small></div><button class="icon-btn sm ghost" data-act="hlClear">' + ic('close', '', 16) + '</button></div>';
    }
    html += UI.seg('tasks', [['today', t('tToday')], ['week', t('tWeek')], ['custom', t('tCustom')], ['stats', t('tStats')], ['library', t('tLibrary')]], f);
    if (f === 'today') {
      const list = L.Tasks.list('all').filter((x) => x.period === 'daily');
      list.sort((a, b) => (L.Tasks.isDone(a) - L.Tasks.isDone(b)));
      html += list.length ? '<div class="tasks">' + list.map(taskRow).join('') + '</div>' : UI.empty(t('noTasks'), 'tasks');
    } else if (f === 'week') {
      const list = L.Tasks.list('weekly');
      html += '<p class="hint">' + t('weeklyHint') + '</p>' + (list.length ? '<div class="tasks">' + list.map(taskRow).join('') + '</div>' : UI.empty(t('noTasks'), 'calendar'));
    } else if (f === 'custom') {
      const list = L.Tasks.list('custom');
      html += '<div class="row between"><p class="hint">' + t('customHint', { n: D.LIMITS.customActive, d: D.LIMITS.customPerDay }) + '</p></div>' +
        '<button class="btn cream wide" data-act="taskNew">' + ic('plus', '', 18) + t('createTask') + '</button>' +
        (list.length ? '<div class="tasks">' + list.map(taskRow).join('') + '</div>' : UI.empty(t('noCustom'), 'edit'));
    } else if (f === 'library') {
      html += '<p class="hint">' + t('libraryHint') + '</p><div class="list">' + D.TASKS.filter((x) => !x.comeback).map((tk) => {
        const on = S().tasks.active.includes(tk.id); const cat = D.TASK_CATS[tk.cat];
        return '<div class="li"><span class="t-ic" style="--c:' + cat.color + '">' + ic(cat.icon, '', 18) + '</span><div class="li-b"><b>' + tr(tk.t) + '</b><small>' + tr(cat.name) + ' · ' + money(tk.reward) + ' · ' + (tk.period === 'weekly' ? t('weekly') : t('daily')) + '</small></div><button class="btn sm ' + (on ? 'ghost' : 'cream') + '" data-act="taskToggle" data-id="' + tk.id + '">' + (on ? t('remove') : t('add')) + '</button></div>';
      }).join('') + '</div>';
    } else html += statsView();
    html += '<p class="fine">' + ic('info', '', 14) + t('honestNote') + '</p>';
    return html;
  };
  function statsView() {
    const wk = L.Tasks.weekStats();
    const maxE = Math.max(1, ...wk.map((x) => x.earned));
    const days = t('weekdays').split(',');
    let html = '<div class="card"><div class="card-h">' + ic('chart', '', 18) + t('weekStats') + '</div><div class="bars">' + wk.map((x) => '<div class="bar-col' + (x.k === L.Clock.today() ? ' today' : '') + '"><span class="bv">' + (x.earned ? money(x.earned, true) : x.rest ? ic('leaf', '', 12) : '') + '</span><i style="height:' + Math.max(3, x.earned / maxE * 100) + '%"></i><small>' + days[x.day] + '</small><em>' + (x.count || '') + '</em></div>').join('') + '</div>' +
      '<div class="kv3"><div><small>' + t('weekEarned') + '</small><b>' + money(wk.reduce((a, x) => a + x.earned, 0)) + '</b></div><div><small>' + t('weekDone') + '</small><b>' + wk.reduce((a, x) => a + x.count, 0) + '</b></div><div><small>' + t('active30') + '</small><b>' + L.Activity.activeDays(30) + '/30</b></div></div></div>';
    // calendar heat 5 weeks
    const cells = []; const d = new Date(L.Clock.now()); d.setHours(12);
    const dow = (d.getDay() + 6) % 7; d.setDate(d.getDate() - 28 - dow);
    for (let i = 0; i < 35; i++) {
      const k = U.dayKey(d.getTime()); const a = S().activity.days[k]; const c = (S().tasks.daily[k] || {}).count || 0;
      const lvl = a === 'rest' ? 'r' : c >= 5 ? 4 : c >= 3 ? 3 : c >= 2 ? 2 : c >= 1 ? 1 : 0;
      cells.push('<i class="hc h' + lvl + (k === L.Clock.today() ? ' today' : '') + (d.getTime() > L.Clock.now() ? ' fut' : '') + '" title="' + k + ': ' + c + '"></i>');
      d.setDate(d.getDate() + 1);
    }
    html += '<div class="card"><div class="card-h">' + ic('calendar', '', 18) + t('calendar') + '</div><div class="heat-h">' + days.slice(1).concat(days[0]).map((x) => '<small>' + x + '</small>').join('') + '</div><div class="heat">' + cells.join('') + '</div><div class="legend"><small>' + t('less') + '</small><i class="hc h0"></i><i class="hc h1"></i><i class="hc h2"></i><i class="hc h3"></i><i class="hc h4"></i><small>' + t('more') + '</small><i class="hc hr"></i><small>' + t('restDayShort') + '</small></div></div>';
    if (L.Sub.has('plus')) {
      const byCat = {};
      S().tasks.history.forEach((h) => { byCat[h.cat] = (byCat[h.cat] || 0) + 1; });
      const tot = Math.max(1, S().tasks.history.length);
      html += '<div class="card"><div class="card-h">' + ic('sparkle', '', 18) + t('advAnalytics') + ' <span class="badge plus">Plus</span></div>' + Object.keys(byCat).sort((a, b) => byCat[b] - byCat[a]).map((k) => '<div class="row between"><small>' + tr(D.TASK_CATS[k].name) + '</small><small>' + Math.round(byCat[k] / tot * 100) + '%</small></div>' + UI.bar(byCat[k], tot, '')).join('') + '</div>';
    } else html += '<div class="card locked-card" data-act="openSub">' + ic('lock', '', 18) + t('advLocked') + '</div>';
    html += '<div class="card"><div class="card-h">' + ic('clock', '', 18) + t('history') + '</div>' + (S().tasks.history.length ? '<div class="list compact">' + S().tasks.history.slice(0, 20).map((h) => '<div class="li"><div class="li-b"><b>' + U.esc(h.title) + '</b><small>' + UI.timeAgo(h.ts) + '</small></div><span class="gold">+' + money(h.cash) + '</span></div>').join('') + '</div>' : UI.empty(t('noHistory'), 'clock')) + '</div>';
    return html;
  }
  UI.on('taskDone', (d) => {
    const r = L.Tasks.complete(d.id, !!d.timer);
    if (!r.ok) return UI.err(r.error);
    L.Audio.play('task');
    const notes = [];
    if (r.capped) notes.push(t('capReached'));
    if (r.statCapped) notes.push(t('statCapReached', { stat: tr(D.STATS[r.stat].name), n: D.STAT_LIMITS.perStatDay }));
    if (r.unlock) {
      const bn = tr(D.BUSINESS[r.unlock.type].name);
      notes.push(r.unlock.done && r.unlock.all ? '🔓 ' + t('unlockReady', { biz: bn }) : t('unlockProgress', { stat: tr(D.STATS[r.stat].name), have: r.unlock.have, need: r.unlock.need, biz: bn }));
    }
    UI.reward({ title: t('taskComplete'), sub: U.esc(r.title), cash: r.cash, xp: r.xp, prestige: r.prestige, stats: r.stats, icon: 'check', note: notes.join('<br>') });
    if (UI.state.hlStat && UI.state.hlBiz && L.Biz.reqCheck(UI.state.hlBiz).statsOk) { UI.state.hlStat = null; }
    UI.refresh();
  });
  UI.on('hlClear', () => { UI.state.hlStat = null; UI.state.hlBiz = null; UI.refresh(); });
  UI.on('taskToggle', (d) => { const r = L.Tasks.toggleActive(d.id); if (!r.ok) UI.err(r.error); L.Audio.play('click'); UI.refresh(); });
  UI.on('taskDel', (d) => UI.confirm(t('deleteTask'), t('deleteTaskQ'), t('delete'), () => { L.Tasks.removeCustom(d.id); UI.refresh(); }, true));
  UI.on('timerStart', (d) => { L.Tasks.startTimer(d.id); L.Audio.play('click'); UI.toast(t('timerStarted')); UI.refresh(); });
  UI.on('timerPause', () => { L.Tasks.pauseTimer(); UI.refresh(); });
  UI.on('timerCancel', () => { L.Tasks.cancelTimer(); UI.refresh(); });
  UI.on('restDay', () => { const r = L.Activity.restDay(); if (!r.ok) return UI.err(r.error); UI.toast(t('restDayOk'), 'good'); UI.refresh(); });
  UI.on('taskNew', () => {
    const st = { cat: 'personal', stat: 'dis', diff: 2, period: 'daily' };
    const m = UI.modal({ title: t('createTask'), icon: 'edit', sheet: true, render: () =>
      '<div class="form"><label>' + t('taskTitle') + '</label><input class="inp" id="ctTitle" maxlength="48" placeholder="' + t('taskTitlePh') + '" value="' + U.esc(st.title || '') + '">' +
      '<label>' + t('category') + '</label><div class="chips">' + Object.keys(D.TASK_CATS).map((k) => '<button class="chip' + (st.cat === k ? ' on' : '') + '" data-act="ctSet" data-f="cat" data-v="' + k + '">' + tr(D.TASK_CATS[k].name) + '</button>').join('') + '</div>' +
      '<label>' + t('statLabel') + '</label><div class="chips">' + Object.keys(D.STATS).map((k) => '<button class="chip' + (st.stat === k ? ' on' : '') + '" data-act="ctSet" data-f="stat" data-v="' + k + '">' + tr(D.STATS[k].name) + '</button>').join('') + '</div>' +
      '<label>' + t('difficulty') + '</label><div class="seg wide">' + [1, 2, 3].map((k) => '<button class="seg-b' + (st.diff === k ? ' on' : '') + '" data-act="ctSet" data-f="diff" data-v="' + k + '">' + tr(D.DIFF[k].name) + ' · ' + money(D.DIFF[k].custom * (st.period === 'weekly' ? 3 : 1)) + '</button>').join('') + '</div>' +
      '<label>' + t('period') + '</label><div class="seg wide"><button class="seg-b' + (st.period === 'daily' ? ' on' : '') + '" data-act="ctSet" data-f="period" data-v="daily">' + t('daily') + '</button><button class="seg-b' + (st.period === 'weekly' ? ' on' : '') + '" data-act="ctSet" data-f="period" data-v="weekly">' + t('weekly') + '</button></div>' +
      '<label>' + t('focusMinutes') + '</label><input class="inp" id="ctMin" type="number" min="0" max="180" value="' + (st.min || 0) + '">' +
      '<p class="hint">' + t('customRewardNote') + '</p><button class="btn gold wide" data-act="ctSave">' + t('create') + '</button></div>',
    after: (mm) => { const i = $('#ctTitle', mm.el); i.addEventListener('input', () => { st.title = i.value; }); const n = $('#ctMin', mm.el); n.addEventListener('input', () => { st.min = +n.value; }); } });
    m.st = st;
  });
  UI.on('ctSet', (d) => { const m = UI.top(); m.st[d.f] = d.f === 'diff' ? +d.v : d.v; L.Audio.play('click'); m.refresh(); });
  UI.on('ctSave', () => { const m = UI.top(); const r = L.Tasks.addCustom(m.st); if (!r.ok) return UI.err(r.error); m.close(); UI.state.sub.tasks = 'custom'; UI.toast(t('taskCreated'), 'good'); UI.refresh(); });

  /* =================== EMPIRE =================== */
  UI.tabs.empire = function () {
    const f = sub('empire', 'biz');
    let html = '<div class="card networth"><div><small>' + t('netWorth') + '</small><b>' + money(L.CharSys.netWorth()) + '</b></div><div><small>' + t('incomeH') + '</small><b>' + money(L.Biz.totalPerHour()) + '</b></div><div><small>' + t('companies') + '</small><b>' + L.Biz.mine().length + '/' + L.Biz.chain().length + (L.Biz.legacy().length ? ' <small>+' + L.Biz.legacy().length + '</small>' : '') + '</b></div></div>';
    html += UI.seg('empire', [['biz', t('eBiz')], ['stakes', t('eStakes')], ['prop', t('eProp')], ['report', t('eReport')]], f);
    if (f === 'biz') html += bizView();
    else if (f === 'prop') html += propView();
    else if (f === 'stakes') html += stakesView();
    else html += reportView();
    return html;
  };
  UI.tabsAfter.empire = function (page) {
    const cv = $('.res-preview', page);
    if (cv) { const r = cv.getBoundingClientRect(); cv.width = r.width * 2; cv.height = r.height * 2; L.World.residencePreview(cv, S().meta.previewTier != null ? S().meta.previewTier : L.Prop.tier(), S().char.country, S().property.car, 1); }
  };
  function bizView() { return UI.empire.bizView(); }
  // the management panel ('openBiz') lives in ui_empire.js (Alpha 3.0, adapted per specialization)
  function bizAct(fn, d, okKey, sound) {
    const r = fn(d.id);
    if (!r.ok) return UI.err(r.error);
    L.Audio.play(sound || 'upgrade'); UI.toast(t(okKey), 'good');
    if (UI.state.world) UI.state.world.burst(d.id, '#E8C77E');
    UI.refresh();
  }
  UI.on('bizUpgrade', (d) => bizAct((id) => L.Biz.upgrade(id), d, 'upgraded'));
  UI.on('bizHire', (d) => bizAct((id) => L.Biz.hire(id), d, 'hired', 'buy'));
  UI.on('bizManager', (d) => bizAct((id) => L.Biz.hireManager(id), d, 'managerHired', 'buy'));
  UI.on('listShare', (d) => {
    const b = L.Biz.get(d.id); const st = { pct: 10 };
    UI.modal({ title: t('listShare'), icon: 'market', cls: 'small', render: () => {
      const maxPct = b.share - D.BIZ_RULES.minOwnShare;
      st.pct = Math.min(st.pct, maxPct);
      const fair = Math.round(L.Biz.valuation(b) * st.pct / 100);
      if (!st.price || st.lastPct !== st.pct) { st.price = fair; st.lastPct = st.pct; }
      return '<label>' + t('sharePct') + '</label><div class="chips">' + [5, 10, 15, 20, 25, 30, 40, 49].filter((p) => p <= maxPct).map((p) => '<button class="chip' + (p === st.pct ? ' on' : '') + '" data-act="lsPct" data-v="' + p + '">' + p + '%</button>').join('') + '</div>' +
        '<p class="muted">' + t('fairValue') + ': <b>' + money(fair) + '</b></p><label>' + t('askPrice') + '</label><input class="inp" type="range" min="' + Math.round(fair * 0.6) + '" max="' + Math.round(fair * 1.4) + '" step="10" value="' + st.price + '" id="lsPrice"><div class="center big gold" id="lsPriceV">' + money(st.price) + '</div>' +
        '<p class="hint">' + t('listHint') + '</p><button class="btn gold wide" data-act="lsSave">' + t('publish') + '</button>';
    }, after: (m) => { const r = $('#lsPrice', m.el); r.addEventListener('input', () => { st.price = +r.value; $('#lsPriceV', m.el).textContent = money(st.price); }); } }).st = st;
    UI.top().bizId = d.id;
  });
  UI.on('lsPct', (d) => { const m = UI.top(); m.st.pct = +d.v; m.refresh(); });
  UI.on('lsSave', () => { const m = UI.top(); const r = L.Biz.listShare(m.bizId, m.st.pct, m.st.price); if (!r.ok) return UI.err(r.error); m.close(); UI.toast(t('listed'), 'good'); UI.refresh(); });

  function propView() {
    const s = S();
    const tierNow = s.meta.previewTier != null ? s.meta.previewTier : L.Prop.tier();
    const res = D.RESIDENCES[tierNow];
    let html = '<div class="card res-card"><canvas class="res-preview"></canvas><div class="res-cap"><b>' + tr(res.name) + '</b>' + (s.meta.previewTier != null ? '<span class="badge demo">' + t('preview') + '</span>' : '') + '<small>' + t('wealthLevel', { n: tierNow + 1 }) + '</small></div></div>';
    html += '<div class="sec-t">' + ic('home', '', 16) + t('residences') + '</div><div class="prop-list">' + D.RESIDENCES.map((r) => propItem(r, 'res')).join('') + '</div>';
    html += '<div class="sec-t">' + ic('car', '', 16) + t('cars') + '</div><div class="prop-list">' + D.CARS.map((r) => propItem(r, 'car')).join('') + '</div>';
    ['clothes', 'watch', 'interior'].forEach((g) => {
      html += '<div class="sec-t">' + ic(g === 'clothes' ? 'shirt' : g === 'watch' ? 'watch' : 'sofa', '', 16) + t('g_' + g) + '</div><div class="prop-list">' + D.ITEMS.filter((x) => x.group === g).map((r) => propItem(r, g)).join('') + '</div>';
    });
    return html;
  }
  function propItem(r, kind) {
    const owns = L.Prop.owns(r.id);
    const active = (kind === 'res' && S().property.residence === r.id) || (kind === 'car' && S().property.car === r.id);
    const lockLv = S().level < r.lvl && !S().meta.unlockAll;
    let action;
    if (owns) action = (kind === 'res' || kind === 'car') ? (active ? '<span class="badge on">' + t('active') + '</span>' : '<button class="btn cream sm" data-act="propUse" data-id="' + r.id + '">' + t('use') + '</button>') : '<span class="badge on">' + ic('check', '', 12) + t('owned') + '</span>';
    else if (lockLv) action = '<span class="lock-chip">' + ic('lock', '', 14) + r.lvl + '</span>';
    else action = '<button class="btn gold sm" data-act="propBuy" data-id="' + r.id + '">' + (r.price ? money(r.price, true) : t('free')) + '</button>';
    const sw = kind === 'car' ? '<span class="car-sw" style="--c:' + r.color + '">' + ic('car', '', 22) + '</span>' : kind === 'res' ? '<span class="car-sw t' + r.tier + '">' + ic('home', '', 22) + '</span>' : '<span class="car-sw g">' + ic(kind === 'clothes' ? 'shirt' : kind === 'watch' ? 'watch' : 'sofa', '', 22) + '</span>';
    return '<div class="prop' + (active ? ' active' : '') + (lockLv && !owns ? ' locked' : '') + '">' + sw + '<div class="li-b"><b>' + tr(r.name) + '</b><small>' + ic('laurel', '', 12) + '+' + r.prestige + (r.unlockOutfit ? ' · ' + t('unlocksOutfit') : '') + '</small></div>' + action + '</div>';
  }
  UI.on('propBuy', (d) => {
    const it = L.Prop.find(d.id);
    UI.confirm(t('buyTitle'), t('buyConfirm', { name: tr(it.name), price: money(it.price) }), t('buy'), () => {
      const r = L.Prop.buy(d.id); if (!r.ok) return UI.err(r.error, { n: it.lvl });
      L.Audio.play('buy'); S().meta.previewTier = null;
      UI.reward({ title: t('acquired'), sub: tr(it.name), icon: d.id.startsWith('car') ? 'car' : d.id.startsWith('res') ? 'home' : 'sparkle', prestige: it.prestige });
      UI.refresh();
    });
  });
  UI.on('propUse', (d) => { if (d.id.startsWith('res')) L.Prop.setResidence(d.id); else L.Prop.setCar(d.id); S().meta.previewTier = null; L.Audio.play('click'); UI.refresh(); });
  UI.on('openProperty', () => { UI.state.sub.empire = 'prop'; UI.showTab('empire'); });

  function stakesView() { return UI.empire.stakesView(); }
  UI.on('collectHold', (d) => { const a = L.Biz.collectHolding(d.id); if (a) { UI.coinBurst(6); UI.floatText('+' + money(a)); } UI.refresh(); });
  UI.on('unlist', (d) => { L.Biz.unlist(d.id); UI.refresh(); });

  function reportView() {
    const s = S(); const stage = L.Activity.stage();
    let html = '<div class="card"><div class="card-h">' + ic('clock', '', 18) + t('activityTitle') + '</div><p>' + t('stageDesc_' + stage, { d: s.meta.absenceDays }) + '</p>' +
      '<div class="eff-hist">' + (s.effHistory.length ? s.effHistory.slice(-14).map((e) => '<i style="height:' + Math.round(e.m * 100) + '%" title="' + e.d + ' ' + Math.round(e.m * 100) + '%"></i>').join('') : '') + '</div>' +
      '<div class="row gap mt6"><button class="btn ' + (s.vacation.active ? 'gold' : 'cream') + ' sm" data-act="vacation">' + ic('sun', '', 16) + (s.vacation.active ? t('endVacation') : t('startVacation')) + '</button><button class="btn ghost sm" data-act="restDay">' + ic('leaf', '', 16) + t('restDay') + '</button></div><p class="hint">' + t('activityHint') + '</p></div>';
    html += '<div class="card"><div class="card-h">' + ic('report', '', 18) + t('ledger') + '</div>' + (s.ledger.length ? '<div class="list compact">' + s.ledger.slice(0, 30).map((l) => '<div class="li"><div class="li-b"><b>' + t('lr_' + l.r.split(':')[0]) + '</b><small>' + UI.timeAgo(l.ts) + '</small></div><span class="' + (l.c >= 0 ? 'gold' : 'neg') + '">' + (l.c ? (l.c > 0 ? '+' : '') + money(l.c) : (l.p ? '+' + l.p + ' ' + t('prestigeShort') : '')) + '</span></div>').join('') + '</div>' : UI.empty(t('noHistory'), 'report')) + '</div>';
    html += '<p class="fine">' + ic('info', '', 14) + t('localNote') + '</p>';
    return html;
  }
  UI.on('vacation', () => { L.Activity.toggleVacation(); UI.refresh(); });
  UI.on('openActivity', () => { UI.state.sub.empire = 'report'; UI.showTab('empire'); });

  /* =================== SOCIETY =================== */
  UI.tabs.society = function () {
    const f = sub('society', 'rank');
    const inbox = L.Offers.list().length;
    let html = UI.seg('society', [['rank', t('sRank')], ['people', t('sPeople')], ['inbox', t('sInbox') + (inbox ? ' · ' + inbox : '')], ['orgs', t('sOrgs')], ['log', t('sLog')]], f);
    if (f === 'rank') {
      const kind = sub('rankKind', 'global'), scope = sub('rankScope', 'world');
      const rows = L.NPC.board(kind, scope === 'world' ? null : scope);
      html += '<div class="chips small">' + [['global', t('rkGlobal')], ['capital', t('rkCapital')], ['prestige', t('rkPrestige')], ['activity', t('rkActivity')]].map(([k, l]) => '<button class="chip' + (k === kind ? ' on' : '') + '" data-act="seg" data-seg="rankKind" data-v="' + k + '">' + l + '</button>').join('') + '</div>' +
        '<div class="chips small">' + [['world', t('scWorld')], ['country', t('scCountry')], ['spec', t('scSpec')]].map(([k, l]) => '<button class="chip' + (k === scope ? ' on' : '') + '" data-act="seg" data-seg="rankScope" data-v="' + k + '">' + l + '</button>').join('') + '</div>' +
        '<div class="board">' + rows.map((r, i) => '<div class="row-b' + (r.me ? ' me' : '') + '"' + (r.me ? '' : ' data-act="openNpc" data-id="' + r.id + '"') + '><span class="rk r' + (i + 1) + '">' + (i + 1) + '</span><img alt="" src="' + L.Char.avatar(r.app, 40, r.me ? '#163B32' : '#22344B') + '"><div class="rb-b"><b>' + U.esc(r.name) + (r.me ? ' <span class="badge you">' + t('you') + '</span>' : ' ' + UI.npcBadge()) + '</b><small>' + UI.flag(r.country) + tr(D.SPECS[r.spec].name) + ' · ' + t('lvlShort') + ' ' + r.level + '</small></div><span class="rb-v">' + (kind === 'capital' ? money(r.score, true) : kind === 'activity' ? r.score + t('daysShort') : U.fmtNum(r.score)) + '</span></div>').join('') + '</div>' +
        '<p class="fine">' + ic('info', '', 14) + t('npcNote') + '</p>';
    } else if (f === 'people') {
      const onlyC = sub('peopleFilter', 'all') === 'contacts';
      let list = L.NPC.all();
      if (onlyC) list = list.filter((n) => S().social.contacts.includes(n.id));
      html += '<div class="chips small"><button class="chip' + (!onlyC ? ' on' : '') + '" data-act="seg" data-seg="peopleFilter" data-v="all">' + t('all') + '</button><button class="chip' + (onlyC ? ' on' : '') + '" data-act="seg" data-seg="peopleFilter" data-v="contacts">' + t('contacts') + ' · ' + S().social.contacts.length + '</button></div>';
      html += list.length ? '<div class="people">' + list.map((n) => '<button class="person" data-act="openNpc" data-id="' + n.id + '"><div class="p-av"><img alt="" src="' + L.Char.avatar(n.app, 56) + '">' + UI.statusDot(n.status) + '</div><b>' + U.esc(n.name.split(' ')[0]) + '</b><small>' + UI.flag(n.country) + t('lvlShort') + ' ' + n.level + '</small><small class="arch" style="--c:' + D.ARCHETYPES[n.arch].color + '">' + tr(D.ARCHETYPES[n.arch].name) + '</small></button>').join('') + '</div>' : UI.empty(t('noContacts'), 'people');
    } else if (f === 'inbox') html += inboxView();
    else if (f === 'orgs') {
      html += '<p class="hint">' + t('orgsHint') + '</p><div class="list">' + D.ORGS.map((o) => {
        const joined = S().orgs.includes(o.id), ok = L.Orgs.eligible(o);
        return '<div class="org' + (joined ? ' joined' : '') + '" style="--c:' + o.color + '"><span class="org-crest">' + ic('crown', '', 22) + '</span><div class="li-b"><b>' + tr(o.name) + '</b><small>' + tr(o.desc) + '</small><small class="muted">' + t('requires') + ': ' + L.Orgs.reqText(o) + '</small></div>' +
          (joined ? '<button class="btn ghost sm" data-act="orgLeave" data-id="' + o.id + '">' + t('leave') + '</button>' : ok ? '<button class="btn gold sm" data-act="orgJoin" data-id="' + o.id + '">' + t('join') + '</button>' : '<span class="lock-chip">' + ic('lock', '', 14) + '</span>') + '</div>';
      }).join('') + '</div>';
    } else {
      const res = S().deals.results;
      html += '<div class="sec-t">' + t('negoHistory') + '</div>' + (res.length ? '<div class="list compact">' + res.slice(0, 15).map((r) => { const n = L.NPC.get(r.npcId); return '<div class="li"><span class="oc oc-' + r.outcome + '">' + t('oc_' + r.outcome) + '</span><div class="li-b"><b>' + U.esc(n ? n.name : '') + '</b><small>' + t('dk_' + r.kind) + (r.kind !== 'alliance' ? ' · ' + money(r.price) : '') + ' · ' + UI.timeAgo(r.ts) + '</small></div></div>'; }).join('') + '</div>' : UI.empty(t('noNegos'), 'cards'));
      html += '<div class="sec-t">' + t('interactions') + '</div>' + (S().social.interactions.length ? '<div class="list compact">' + S().social.interactions.slice(0, 25).map((x) => '<div class="li"><div class="li-b"><p>' + U.esc(x[L.lang()] || x.en) + '</p><small>' + UI.timeAgo(x.ts) + '</small></div></div>').join('') + '</div>' : UI.empty(t('noHistory'), 'chat'));
    }
    return html;
  };
  function inboxView() {
    const list = L.Offers.list();
    if (!list.length) return UI.empty(t('noOffers'), 'mail') + '<button class="btn cream wide" data-act="openAssistant">' + ic('butler', '', 18) + t('assistant') + '</button>';
    return '<div class="list">' + list.map((o) => {
      const n = L.NPC.get(o.npcId);
      const left = Math.max(0, Math.round((o.expires - L.Clock.now()) / 3600000));
      return '<div class="offer' + (o.status === 'pending' ? ' pending' : '') + '"><div class="of-h"><img alt="" src="' + L.Char.avatar(n.app, 40) + '"><div class="li-b"><b>' + U.esc(n.name) + '</b> ' + UI.npcBadge() + '<small>' + tr(D.ARCHETYPES[n.arch].name) + ' · ' + t('expiresIn', { h: left }) + (o.status === 'pending' ? ' · <span class="warn">' + (o.deferred ? t('deferredTerms') : t('needsApproval')) + '</span>' : '') + '</small></div><span class="risk r' + (o.risk > 60 ? 'h' : o.risk > 35 ? 'm' : 'l') + '">' + t('risk') + ' ' + o.risk + '</span></div>' +
        '<p>' + L.Offers.describe(o) + (o.fair && o.type !== 'contract' ? ' <span class="muted">(' + t('fairValue') + ' ' + money(o.fair) + ')</span>' : '') + '</p>' +
        '<div class="row gap"><button class="btn gold sm" data-act="offerAccept" data-id="' + o.id + '">' + t('accept') + '</button><button class="btn cream sm" data-act="offerNego" data-id="' + o.id + '">' + ic('cards', '', 16) + t('negotiate') + '</button><button class="btn ghost sm" data-act="offerReject" data-id="' + o.id + '">' + t('decline') + '</button></div></div>';
    }).join('') + '</div>';
  }
  UI.on('offerAccept', (d) => { const r = L.Offers.execute(d.id, null, 'player'); if (!r.ok) return UI.err(r.error); L.Audio.play('sign'); UI.toast(t('dealDone'), 'good'); UI.coinBurst(6); UI.refresh(); });
  UI.on('offerReject', (d) => { L.Offers.reject(d.id); UI.refresh(); });
  UI.on('offerNego', (d) => { const o = L.Offers.get(d.id); UI.closeAll(); L.NegoUI.brief(L.Nego.dealFromOffer(o)); });
  UI.on('orgJoin', (d) => { const r = L.Orgs.join(d.id); if (!r.ok) return UI.err(r.error); L.Audio.play('level'); UI.refresh(); });
  UI.on('orgLeave', (d) => UI.confirm(t('leave'), t('leaveOrgQ'), t('leave'), () => { L.Orgs.leave(d.id); UI.refresh(); }, true));

  /* NPC profile */
  UI.on('openNpc', (d) => {
    UI.modal({ title: t('profile'), icon: 'user', live: true, cls: 'npc-modal', render: () => {
      const n = L.NPC.get(d.id); const A = D.ARCHETYPES[n.arch];
      const st = L.NPC.state(n.id); const isC = S().social.contacts.includes(n.id);
      const ally = (S().alliances || []).includes(n.id);
      const cd = L.Nego.cooldown(n.id);
      const hist = S().social.interactions.filter((x) => x.npcId === n.id).slice(0, 6);
      return '<div class="np-top"><img alt="" src="' + L.Char.avatar(n.app, 110) + '"><div><h3>' + U.esc(n.name) + '</h3><div class="row gap wrap">' + UI.npcBadge() + '<span class="badge">' + UI.statusDot(n.status) + t('st_' + n.status) + '</span>' + (ally ? '<span class="badge on">' + t('ally') + '</span>' : '') + '</div>' +
        '<small>' + UI.flag(n.country) + tr(D.COUNTRIES[n.country].name) + ' · ' + tr(D.SPECS[n.spec].name) + '</small><small>' + t('lvlShort') + ' ' + n.level + ' · ' + L.CharSys.rank(n.prestige).name + '</small></div></div>' +
        '<p class="demo-note">' + t('npcDemoNote') + '</p>' +
        '<div class="grid3"><div><small>' + t('capital') + '</small><b>' + money(n.capital, true) + '</b></div><div><small>' + t('prestige') + '</small><b>' + U.fmtNum(n.prestige) + '</b></div><div><small>' + t('relation') + '</small><b>' + Math.round(st.rel || 0) + '</b></div></div>' +
        '<div class="card arch-card" style="--c:' + A.color + '"><div class="card-h">' + ic('eye', '', 16) + t('character') + ': <b>' + tr(A.name) + '</b></div><small>' + t('likes') + ': ' + tr(A.likes) + '</small><small>' + t('dislikes') + ': ' + tr(A.dislikes) + '</small><small class="muted">' + tr(n.trait) + '</small></div>' +
        '<div class="sec-t">' + t('companies') + '</div><div class="list">' + n.biz.map((b) => {
          const sold = L.NPC.soldShare(b.id); const mine = S().holdings.find((h) => h.bizId === b.id);
          return '<div class="li"><img class="thumb" alt="" src="' + L.World.thumb(b.type, b.level, n.country, 'owned', 56) + '"><div class="li-b"><b>' + U.esc(b.name) + '</b><small>' + tr(L.Biz.def(b.type).name) + ' · ' + t('lvlShort') + ' ' + b.level + ' · ' + money(b.valuation, true) + '</small><small class="muted">' + t('stakesSold', { n: sold }) + (mine ? ' · ' + t('yours', { n: mine.share }) : '') + '</small></div>' +
            (sold < D.BIZ_RULES.maxNpcStake ? '<button class="btn gold sm" data-act="negoStake" data-id="' + n.id + '" data-biz="' + b.id + '"' + (cd ? ' disabled' : '') + '>' + ic('cards', '', 16) + t('stake') + '</button>' : '<span class="lock-chip">' + t('noStake') + '</span>') + '</div>';
        }).join('') + '</div>' + (cd ? '<p class="hint warn">' + t('cooldown', { m: Math.ceil(cd / 60000) }) + '</p>' : '') +
        '<div class="row gap wrap mt6">' + (isC ? '<span class="badge on">' + ic('check', '', 12) + t('inContacts') + '</span>' : '<button class="btn cream sm" data-act="addContact" data-id="' + n.id + '">' + ic('userplus', '', 16) + t('addContact') + '</button>') +
        (!ally ? '<button class="btn cream sm" data-act="negoAlliance" data-id="' + n.id + '"' + (cd ? ' disabled' : '') + '>' + ic('handshake', '', 16) + t('proposeAlliance') + '</button>' : '') + '</div>' +
        (n.status === 'managed' || n.status === 'offline' ? '<p class="hint">' + ic('butler', '', 14) + t('npcManagerNote') + '</p>' : '') +
        '<div class="sec-t">' + t('interactions') + '</div>' + (hist.length ? '<div class="list compact">' + hist.map((x) => '<div class="li"><div class="li-b"><p>' + U.esc(x[L.lang()] || x.en) + '</p><small>' + UI.timeAgo(x.ts) + '</small></div></div>').join('') + '</div>' : '<p class="muted">' + t('noHistory') + '</p>');
    } });
  });
  UI.on('addContact', (d) => { const r = L.NPC.addContact(d.id); if (!r.ok) return UI.err(r.error); L.Audio.play('message'); UI.toast(t('contactAdded'), 'good'); UI.refresh(); });
  UI.on('negoStake', (d) => {
    const n = L.NPC.get(d.id); const b = n.biz.find((x) => x.id === d.biz);
    const room = D.BIZ_RULES.maxNpcStake - L.NPC.soldShare(b.id);
    const opts = [5, 10, 15, 20, 25].filter((p) => p <= room);
    if (!opts.length) return UI.err('stake_limit');
    UI.modal({ title: t('chooseStake'), icon: 'percent', cls: 'small', html: '<p class="muted">' + U.esc(b.name) + ' · ' + t('valuation') + ' ' + money(b.valuation) + '</p><div class="chips">' + opts.map((p) => '<button class="chip big" data-act="negoStakeGo" data-id="' + d.id + '" data-biz="' + d.biz + '" data-v="' + p + '">' + p + '%<small>≈' + money(b.valuation * p / 100, true) + '</small></button>').join('') + '</div>' });
  });
  UI.on('negoStakeGo', (d) => { UI.closeAll(); L.NegoUI.brief(L.Nego.dealBuyStake(d.id, d.biz, +d.v)); });
  UI.on('negoAlliance', (d) => { UI.closeAll(); L.NegoUI.brief(L.Nego.dealAlliance(d.id)); });
  UI.on('negoSell', (d) => {
    const b = L.Biz.get(d.id);
    const buyers = L.NPC.all().filter((n) => n.level >= 4 && !L.Nego.cooldown(n.id)).sort((a, c) => U.hash(a.id + b.id) % 7 - U.hash(c.id + b.id) % 7).slice(0, 4);
    UI.modal({ title: t('findBuyer'), icon: 'people', html: '<p class="muted">' + t('chooseBuyer') + '</p><div class="list">' + buyers.map((n) => '<div class="li"><img class="thumb r" alt="" src="' + L.Char.avatar(n.app, 44) + '"><div class="li-b"><b>' + U.esc(n.name) + '</b> ' + UI.npcBadge() + '<small>' + tr(D.ARCHETYPES[n.arch].name) + '</small></div><div class="chips">' + [5, 10].filter((p) => b.share - p >= D.BIZ_RULES.minOwnShare).map((p) => '<button class="chip" data-act="negoSellGo" data-id="' + n.id + '" data-biz="' + b.id + '" data-v="' + p + '">' + p + '%</button>').join('') + '</div></div>').join('') + '</div>' });
  });
  UI.on('negoSellGo', (d) => { UI.closeAll(); L.NegoUI.brief(L.Nego.dealSellStake(d.id, d.biz, +d.v)); });

  /* =================== PROFILE =================== */
  UI.tabs.profile = function () {
    const s = S(); const rk = L.CharSys.rank();
    const sp = L.CharSys.spec();
    let html = '<div class="card prof-hero"><div class="prof-stage"><canvas class="prof-cv"></canvas></div><div class="prof-info"><h2>' + U.esc(s.char.name) + '</h2><div class="rank-badge">' + ic('laurel', '', 16) + rk.name + '</div>' +
      '<small>' + UI.flag(s.char.country) + tr(D.COUNTRIES[s.char.country].name) + ' · ' + tr(sp.name) + '</small><small>' + t('level') + ' ' + s.level + ' · ' + U.fmtNum(s.xp) + ' XP</small>' +
      (rk.next ? '<div class="mt6"><small>' + t('nextRank', { name: tr(rk.next.name) }) + '</small>' + UI.bar(s.prestige - rk.cur.p, rk.next.p - rk.cur.p, 'gold') + '</div>' : '') +
      (() => { const sg = L.Biz.stage(); return '<button class="stage-pill" data-act="bizReq" data-id="' + (sg.next ? sg.next.biz : sg.cur.biz) + '">' + ic('target', '', 13) + '<span>' + t('stageLbl') + ' ' + (sg.idx + 1) + '/' + D.STAGES.length + ': <b>' + (sg.cur ? tr(sg.cur.name) : t('stage0')) + '</b>' + (sg.next ? ' · ' + t('stageNext', { biz: tr(D.BUSINESS[sg.next.biz].name) }) : '') + '</span></button>'; })() +
      '<div class="row gap wrap mt6"><button class="btn cream sm" data-act="editLook">' + ic('shirt', '', 16) + t('wardrobe') + '</button></div></div></div>';
    html += '<div class="sec-t">' + t('stats') + '</div><div class="stats">' + Object.keys(D.STATS).map((k) => { const st = D.STATS[k]; return '<div class="stat" style="--c:' + st.color + '"><span class="st-ic">' + ic(st.icon, '', 20) + '</span><div class="li-b"><div class="row between"><b>' + tr(st.name) + '</b><b class="st-v">' + s.stats[k] + '</b></div><small>' + tr(st.use) + '</small></div></div>'; }).join('') + '</div>';
    const unlocked = D.CARD_ORDER.filter((c) => L.CharSys.cardUnlocked(c)).length;
    html += '<div class="sec-t">' + t('cardCollection') + ' <small>' + unlocked + '/18</small></div><div class="mini-cards">' + D.CARD_ORDER.map((c) => L.NegoUI.miniCard(c)).join('') + '</div><button class="btn gold wide" data-act="openDeck">' + ic('cards', '', 18) + t('deckEditor') + '</button>';
    html += '<div class="menu">' +
      '<button class="menu-b" data-act="openSub">' + ic('crown', '', 20) + '<span>' + t('subscription') + '</span><em class="badge ' + s.sub + '">' + s.sub.toUpperCase() + '</em></button>' +
      '<button class="menu-b" data-act="openAssistant">' + ic('butler', '', 20) + '<span>' + t('assistant') + '</span></button>' +
      '<button class="menu-b" data-act="vacation">' + ic('sun', '', 20) + '<span>' + (s.vacation.active ? t('endVacation') : t('startVacation')) + '</span></button>' +
      '<button class="menu-b" data-act="openSettings">' + ic('gear', '', 20) + '<span>' + t('settings') + '</span></button>' +
      '<button class="menu-b" data-act="openDev">' + ic('wrench', '', 20) + '<span>' + t('devMode') + '</span></button>' +
      '<button class="menu-b" data-act="restartTut">' + ic('info', '', 20) + '<span>' + t('tutorial') + '</span></button>' +
      '<button class="menu-b" data-act="toStart">' + ic('exit', '', 20) + '<span>' + t('mainMenu') + '</span></button></div>';
    return html;
  };
  UI.tabsAfter.profile = function (page) {
    const cv = $('.prof-cv', page);
    if (cv) {
      UI.state.preview = { canvas: cv, getApp: () => S().char, small: true };
      let drag = null;
      cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: UI.state.previewYaw }; cv.setPointerCapture(e.pointerId); });
      cv.addEventListener('pointermove', (e) => { if (drag) UI.state.previewYaw = drag.y + (e.clientX - drag.x) * 0.012; });
      cv.addEventListener('pointerup', () => { drag = null; });
    }
  };
  UI.on('editLook', () => UI.beginCreation(true));
  UI.on('toStart', () => { L.SaveSystem.save(); UI.go('start'); });
  UI.on('restartTut', () => { L.Tutorial.restart(); });

  /* =================== Feature modals =================== */
  UI.on('openNegoHub', () => {
    L.Events.emit('negoHub');
    UI.modal({ title: t('negotiations'), icon: 'cards', live: true, render: () => {
      const offers = L.Offers.list();
      const npcs = L.NPC.all();
      const opp = npcs.filter((n) => !L.Nego.cooldown(n.id)).sort((a, b) => (b.status === 'online') - (a.status === 'online') || a.level - b.level).slice(0, 8);
      return '<p class="hint">' + t('negoHubHint') + '</p>' +
        '<div class="row gap"><button class="btn cream sm" data-act="openDeck">' + ic('cards', '', 16) + t('deckEditor') + '</button><button class="btn ghost sm" data-act="negoGuide">' + ic('info', '', 16) + t('howItWorks') + '</button></div>' +
        (offers.length ? '<div class="sec-t">' + t('incoming') + ' · ' + offers.length + '</div><button class="btn gold wide" data-act="goInbox">' + ic('mail', '', 18) + t('openInbox') + '</button>' : '') +
        '<div class="sec-t">' + t('opportunities') + '</div><div class="list">' + opp.map((n) => { const b = n.biz[0]; return '<div class="li"><div class="p-av sm"><img alt="" src="' + L.Char.avatar(n.app, 44) + '">' + UI.statusDot(n.status) + '</div><div class="li-b"><b>' + U.esc(n.name) + '</b> ' + UI.npcBadge() + '<small>' + U.esc(b.name) + ' · ' + tr(D.ARCHETYPES[n.arch].name) + (n.status === 'managed' ? ' · ' + t('st_managed') : '') + '</small></div><button class="btn gold sm" data-act="negoStake" data-id="' + n.id + '" data-biz="' + b.id + '" data-tut="nego-start">' + t('stake') + '</button></div>'; }).join('') + '</div>' +
        (S().businesses.length ? '<div class="sec-t">' + t('sellStakeTitle') + '</div><div class="chips">' + S().businesses.map((b) => '<button class="chip" data-act="negoSell" data-id="' + b.id + '">' + tr(L.Biz.def(b.type).name) + '</button>').join('') + '</div>' : '');
    } });
  });
  UI.on('goInbox', () => { UI.closeAll(); UI.state.sub.society = 'inbox'; UI.showTab('society'); });
  UI.on('negoGuide', () => {
    UI.modal({ title: t('howItWorks'), icon: 'info', html: '<div class="guide">' + t('negoGuideHtml') + '<div class="sec-t">' + t('combos') + '</div>' + D.COMBOS.map((c) => '<div class="combo"><b>' + tr(c.n) + '</b><small>' + c.seq.map((x) => tr(D.CARDS[x].n)).join(' → ') + '</small><small class="muted">' + tr(c.d) + '</small></div>').join('') + '<div class="sec-t">' + t('archetypes') + '</div>' + D.ARCH_ORDER.map((a) => '<div class="combo" style="--c:' + D.ARCHETYPES[a].color + '"><b>' + tr(D.ARCHETYPES[a].name) + '</b><small>' + t('likes') + ': ' + tr(D.ARCHETYPES[a].likes) + '</small><small class="muted">' + t('dislikes') + ': ' + tr(D.ARCHETYPES[a].dislikes) + '</small></div>').join('') + '</div>' });
  });

  UI.on('openMarket', () => {
    UI.modal({ title: t('market'), icon: 'market', live: true, render: () => {
      const f = sub('market', 'biz');
      let html = UI.seg('market', [['biz', t('mBiz')], ['stakes', t('mStakes')], ['mine', t('mMine')]], f);
      if (f === 'biz') html += bizView();
      else if (f === 'stakes') {
        const rows = [];
        L.NPC.all().forEach((n) => n.biz.forEach((b) => { if (L.NPC.soldShare(b.id) < D.BIZ_RULES.maxNpcStake) rows.push({ n, b }); }));
        rows.sort((a, c) => a.b.valuation - c.b.valuation);
        html += '<p class="hint">' + t('stakesHint') + '</p><div class="list">' + rows.slice(0, 24).map(({ n, b }) => '<div class="li"><img class="thumb" alt="" src="' + L.World.thumb(b.type, b.level, n.country, 'owned', 56) + '"><div class="li-b"><b>' + U.esc(b.name) + '</b><small>' + U.esc(n.name) + ' · ' + money(b.netH) + t('perHour') + ' · ' + money(b.valuation, true) + '</small></div><button class="btn gold sm" data-act="negoStake" data-id="' + n.id + '" data-biz="' + b.id + '"' + (L.Nego.cooldown(n.id) ? ' disabled' : '') + '>' + ic('cards', '', 14) + t('stake') + '</button></div>').join('') + '</div>';
      } else html += stakesView();
      return html;
    } });
  });

  /* Assistant */
  UI.on('openAssistant', () => {
    UI.modal({ title: t('assistant'), icon: 'butler', live: true, cls: 'assist', render: () => {
      const a = S().assistant;
      const pending = S().deals.offers.filter((o) => o.status === 'pending').length;
      return '<div class="as-top"><img alt="" src="' + L.Char.avatar(L.Char.MANAGER, 110, '#163B32') + '"><div><h3>' + t('managerName') + '</h3><small>' + t('managerRole') + '</small><p class="muted">' + t('managerIntro') + '</p></div></div>' +
        '<label>' + t('strategy') + '</label><div class="chips">' + Object.keys(L.Assistant.STRATS).map((k) => '<button class="chip' + (a.strategy === k ? ' on' : '') + '" data-act="asSet" data-f="strategy" data-v="' + k + '">' + tr(L.Assistant.STRATS[k].name) + '</button>').join('') + '</div>' +
        '<div class="slider"><label>' + t('maxDeal') + ' <b>' + money(a.maxDeal) + '</b></label><input type="range" min="500" max="100000" step="500" value="' + a.maxDeal + '" data-as="maxDeal"></div>' +
        '<div class="slider"><label>' + t('minSell') + ' <b>' + a.minSellPct + '%</b></label><input type="range" min="80" max="130" step="1" value="' + a.minSellPct + '" data-as="minSellPct"></div>' +
        '<div class="slider"><label>' + t('riskTol') + ' <b>' + a.risk + '</b></label><input type="range" min="0" max="100" step="5" value="' + a.risk + '" data-as="risk"></div>' +
        '<div class="slider"><label>' + t('bigThreshold') + ' <b>' + money(a.bigThreshold) + '</b></label><input type="range" min="500" max="50000" step="500" value="' + a.bigThreshold + '" data-as="bigThreshold"></div>' +
        '<label>' + t('allowedCats') + '</label><div class="toggles">' + ['buy', 'sell', 'contract', 'alliance'].map((k) => '<button class="tg' + (a.cats[k] ? ' on' : '') + '" data-act="asCat" data-v="' + k + '"><i></i>' + t('cat_' + k) + '</button>').join('') +
        '<button class="tg' + (a.allowCounter ? ' on' : '') + '" data-act="asFlag" data-v="allowCounter"><i></i>' + t('allowCounter') + '</button><button class="tg' + (a.confirmBig ? ' on' : '') + '" data-act="asFlag" data-v="confirmBig"><i></i>' + t('confirmBig') + '</button></div>' +
        '<button class="btn gold wide" data-act="asSim" data-tut="assist-sim">' + ic('clock', '', 18) + t('simAbsence') + '</button><p class="hint">' + t('simAbsenceHint') + '</p>' +
        (pending ? '<button class="btn cream wide" data-act="goInbox">' + ic('mail', '', 18) + t('pendingApprovals', { n: pending }) + '</button>' : '') +
        '<div class="sec-t">' + t('assistantLog') + '</div>' + (a.log.length ? '<div class="list compact">' + a.log.slice(0, 20).map((e) => '<div class="li log-' + e.outcome + '"><span class="oc oc-' + e.outcome + '">' + t('ao_' + e.outcome) + '</span><div class="li-b"><b>' + U.esc(e.desc ? (e.desc[L.lang()] || e.desc.en) : '') + '</b><small>' + U.esc(e[L.lang()] || e.en) + (e.counter ? ' · ' + t('counterAt', { price: money(e.counter) }) : '') + '</small><small class="muted">' + UI.timeAgo(e.ts) + '</small></div></div>').join('') + '</div>' : UI.empty(t('noLog'), 'butler'));
    }, after: (m) => {
      $$('input[data-as]', m.el).forEach((inp) => {
        inp.addEventListener('input', () => { S().assistant[inp.dataset.as] = +inp.value; const b = inp.previousElementSibling.querySelector('b'); const k = inp.dataset.as; b.textContent = (k === 'minSellPct') ? inp.value + '%' : k === 'risk' ? inp.value : money(+inp.value); });
        inp.addEventListener('change', () => L.SaveSystem.saveSoon());
      });
    } });
    L.Events.emit('assistantOpen');
  });
  UI.on('asSet', (d) => { S().assistant[d.f] = d.v; L.Audio.play('click'); L.SaveSystem.saveSoon(); UI.refreshModals(); });
  UI.on('asCat', (d) => { S().assistant.cats[d.v] = !S().assistant.cats[d.v]; L.Audio.play('click'); L.SaveSystem.saveSoon(); UI.refreshModals(); });
  UI.on('asFlag', (d) => { S().assistant[d.v] = !S().assistant[d.v]; L.Audio.play('click'); L.SaveSystem.saveSoon(); UI.refreshModals(); });
  UI.on('asSim', () => {
    const r = L.Assistant.simulateAbsence();
    if (!r.ok) return UI.err(r.error, { m: Math.ceil((r.wait || 0) / 60000) });
    L.Audio.play('message');
    const counts = {}; r.entries.forEach((e) => { counts[e.outcome] = (counts[e.outcome] || 0) + 1; });
    UI.modal({ title: t('absenceReport'), icon: 'report', cls: 'small', html: '<p>' + t('absenceReportIntro', { n: r.entries.length }) + '</p><div class="list compact">' + r.entries.map((e) => '<div class="li"><span class="oc oc-' + e.outcome + '">' + t('ao_' + e.outcome) + '</span><div class="li-b"><b>' + U.esc(e.desc[L.lang()]) + '</b><small>' + U.esc(e[L.lang()]) + '</small></div></div>').join('') + '</div><p class="hint">' + t('absenceReportNote') + '</p>' });
    L.Events.emit('absenceSim');
    UI.refresh();
  });

  /* Subscription */
  UI.on('openSub', () => {
    UI.modal({ title: t('subscription'), icon: 'crown', live: true, cls: 'subs', render: () => {
      const cur = S().sub;
      const tiers = [['free', '$0', 'subFree'], ['plus', '$6.99', 'subPlus'], ['premium', '$12.99', 'subPremium']];
      return '<p class="hint">' + t('subIntro') + '</p><div class="tiers">' + tiers.map(([k, p, key]) => '<div class="tier t-' + k + (cur === k ? ' on' : '') + '"><div class="tier-h"><b>' + k.toUpperCase() + '</b><span>' + p + (k !== 'free' ? '<small>' + t('perMonth') + '</small>' : '') + '</span></div><ul>' + t(key).split('|').map((x) => '<li>' + ic('check', '', 14) + x + '</li>').join('') + '</ul><button class="btn ' + (cur === k ? 'ghost' : 'gold') + ' sm wide" data-act="subSet" data-v="' + k + '"' + (cur === k ? ' disabled' : '') + '>' + (cur === k ? t('current') : t('testSwitch')) + '</button></div>').join('') + '</div><p class="fine">' + ic('info', '', 14) + t('noP2W') + '</p>';
    } });
  });
  UI.on('subSet', (d) => { L.Sub.set(d.v); L.Audio.play('buy'); UI.toast(t('subSwitched', { t: d.v.toUpperCase() }), 'good'); UI.refresh(); });

  /* Settings */
  UI.on('openSettings', () => {
    UI.modal({ title: t('settings'), icon: 'gear', live: true, render: () => {
      const st = S().settings;
      return '<label>' + t('language') + '</label><div class="seg wide"><button class="seg-b' + (st.lang === 'ru' ? ' on' : '') + '" data-act="setLang" data-v="ru">Русский</button><button class="seg-b' + (st.lang === 'en' ? ' on' : '') + '" data-act="setLang" data-v="en">English</button></div>' +
        '<label>' + t('graphics') + ' <small class="muted">' + (L.G3 && L.G3.ok ? '3D · ' + Math.round(L.G3.stats.fps || 0) + ' FPS' + (st.quality === 'auto' ? ' · auto: ' + L.G3.level : '') : Math.round(L.Perf.fps) + ' FPS' + (st.quality === 'auto' ? ' · auto: ' + L.Perf.autoLevel : '')) + '</small></label><div class="seg wide">' + ['low', 'medium', 'high', 'auto'].map((q) => '<button class="seg-b' + (st.quality === q ? ' on' : '') + '" data-act="setQuality" data-v="' + q + '">' + t('q_' + q) + '</button>').join('') + '</div>' +
        '<div class="slider"><label>' + t('sfxVolume') + ' <b>' + Math.round(st.volume * 100) + '%</b></label><input type="range" min="0" max="1" step="0.05" value="' + st.volume + '" data-set="volume"></div>' +
        '<div class="slider"><label>' + t('musicVolume') + ' <b>' + Math.round(st.music * 100) + '%</b></label><input type="range" min="0" max="1" step="0.05" value="' + st.music + '" data-set="music"></div>' +
        '<div class="toggles"><button class="tg' + (st.muted ? ' on' : '') + '" data-act="setMute"><i></i>' + t('muteAll') + '</button></div>' +
        '<div class="sec-t">' + t('data') + '</div><p class="hint">' + t('saveInfo', { v: L.SAVE_VERSION, mode: S().mode }) + '</p><button class="btn danger wide" data-act="resetProgress">' + ic('trash', '', 18) + t('resetProgress') + '</button>';
    }, after: (m) => {
      $$('input[data-set]', m.el).forEach((inp) => inp.addEventListener('input', () => {
        S().settings[inp.dataset.set] = +inp.value; L.setPref(inp.dataset.set, +inp.value); L.Audio.applySettings();
        inp.previousElementSibling.querySelector('b').textContent = Math.round(inp.value * 100) + '%';
      }));
    } });
  });
  UI.on('setLang', (d) => { L.setLang(d.v); UI.closeAll(); UI.go('game'); });
  UI.on('setQuality', (d) => { S().settings.quality = d.v; L.setPref('quality', d.v); if (L.G3 && L.G3.ok) L.G3.setQuality(d.v); if (UI.state.world) { UI.state.world.invalidate(); UI.state.world.resize(); } L.SaveSystem.saveSoon(); UI.refreshModals(); });
  UI.on('setMute', () => { S().settings.muted = !S().settings.muted; L.setPref('muted', S().settings.muted); L.Audio.applySettings(); UI.refreshModals(); });
  UI.on('resetProgress', () => UI.confirm(t('resetProgress'), t('resetQ'), t('resetConfirm'), () => UI.confirm(t('resetProgress'), t('resetQ2'), t('resetConfirm'), () => { L.SaveSystem.reset(S().mode); L.S = null; UI.closeAll(); UI.go('start'); }, true), true));

  /* Developer / Demo panel */
  UI.on('openDev', () => {
    UI.modal({ title: t('devMode'), icon: 'wrench', live: true, render: () => {
      const b = (act, icn, label, v) => '<button class="dev-b" data-act="' + act + '"' + (v != null ? ' data-v="' + v + '"' : '') + '>' + ic(icn, '', 18) + '<span>' + label + '</span></button>';
      return '<p class="hint">' + (S().mode === 'demo' ? t('devDemoNote') : t('devNormalNote')) + '</p><div class="dev-grid">' +
        b('devCash', 'coin', t('dv_cash')) + b('devLevel', 'up', t('dv_level')) + b('devStats', 'brain', t('dv_stats')) + b('devCards', 'cards', t('dv_cards')) +
        b('devSkip', 'clock', t('dv_skip1h'), 1) + b('devSkip', 'sun', t('dv_day'), 24) + b('devSkip', 'calendar', t('dv_week'), 168) + b('devOffers', 'mail', t('dv_offers')) +
        b('devNego', 'cards', t('dv_nego')) + b('asSim', 'butler', t('dv_assist')) + b('devTier', 'home', t('dv_tier')) + b('devCountry', 'globe', t('dv_country')) +
        b('openSub', 'crown', t('dv_sub')) + b('devAbsence', 'leaf', t('dv_absence')) + (L.G3 && L.G3.ok ? b('devDiag', 'chart', t('dv_diag') + (L.G3.diagOn ? ' ✓' : '')) : '') + b('devResetDemo', 'refresh', t('dv_reset')) + '</div>' +
        '<p class="fine">' + t('devTimeNote', { h: Math.round(S().meta.timeOffset / 3600000) }) + '</p>';
    } });
  });
  function devGuard() { return true; }
  UI.on('devCash', () => { if (!devGuard()) return; L.Tx.apply({ capital: 50000 }, { reason: 'dev' }); UI.coinBurst(10); UI.refresh(); });
  UI.on('devLevel', () => { L.Tx.apply({ xp: Math.max(1, L.Tx.xpForLevel(S().level + 1) - S().xp), prestige: 40 }, { reason: 'dev' }); UI.refresh(); });
  UI.on('devStats', () => { L.Tx.apply({ stats: { int: 2, dis: 2, end: 2, cha: 2, ent: 2, edu: 2 } }, { reason: 'dev' }); UI.toast('+2', 'good'); UI.refresh(); });
  UI.on('devCards', () => { S().meta.unlockAll = !S().meta.unlockAll; UI.toast(S().meta.unlockAll ? t('allUnlocked') : t('unlockOff'), 'good'); L.SaveSystem.saveSoon(); UI.refresh(); });
  UI.on('devSkip', (d) => { L.Game.skipTime(+d.v); UI.toast(t('skipped', { h: d.v }), 'good'); UI.refresh(); });
  UI.on('devOffers', () => { L.Offers.generate(3); UI.refresh(); });
  UI.on('devNego', () => { UI.closeAll(); const n = L.NPC.all().filter((x) => !L.Nego.cooldown(x.id)); const pick = n[Math.floor(Math.random() * n.length)]; const b = pick.biz[0]; L.NegoUI.brief(L.Nego.dealBuyStake(pick.id, b.id, 10)); });
  UI.on('devTier', () => { const cur = S().meta.previewTier != null ? S().meta.previewTier : L.Prop.tier(); S().meta.previewTier = (cur + 1) % 6; UI.toast(tr(D.RESIDENCES[S().meta.previewTier].name) + ' · ' + t('preview')); UI.refresh(); });
  UI.on('devCountry', () => { const ks = Object.keys(D.COUNTRIES); S().char.country = ks[(ks.indexOf(S().char.country) + 1) % 4]; if (UI.state.world) UI.state.world.invalidate(); UI.toast(tr(D.COUNTRIES[S().char.country].name)); L.SaveSystem.saveSoon(); UI.refresh(); });
  UI.on('devAbsence', () => { S().meta.lastActiveDay = U.dayKey(L.Clock.now() - 9 * 86400000); L.Activity.computeAbsence(); UI.toast(t('stage_' + L.Activity.stage()), 'good'); UI.refresh(); });
  UI.on('devDiag', () => { L.G3.toggleDiag(); UI.refreshModals(); });
  UI.on('devResetDemo', () => UI.confirm(t('dv_reset'), t('resetDemoQ'), t('resetConfirm'), () => { L.SaveSystem.reset('demo'); UI.closeAll(); L.Game.startDemo(true); }, true));
})();

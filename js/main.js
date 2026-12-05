/* LEGACY — Game bootstrap: new game, demo scenario, tick loop, render loop, tutorial */
'use strict';
(function () {
  const U = L.util, D = L.D, UI = L.UI;
  const S = () => L.S;

  /* ---------------- preferences / language ---------------- */
  L.prefs = function () { return Object.assign({ lang: 'ru', quality: 'auto', volume: 0.7, music: 0.35, muted: false }, L.SaveSystem.prefs()); };
  L.setPref = function (k, v) { const o = {}; o[k] = v; L.SaveSystem.setPrefs(o); if (S()) { S().settings[k] = v; L.SaveSystem.saveSoon(); } };
  L.lang = function () { return (S() && S().settings.lang) || L.prefs().lang || 'ru'; };
  L.setLang = function (l) { L.setPref('lang', l); document.documentElement.lang = l; };

  /* ---------------- Game controller ---------------- */
  L.Game = {
    afterLoad() {
      const s = S();
      s.settings = Object.assign(s.settings, L.prefs());
      L.Biz.accrueAll();
      const away = L.Activity.computeAbsence();
      L.Activity.recordEff();
      L.Offers.expire();
      L.Audio.applySettings();
      UI.state.tab = 'world'; UI.state.sub = {}; UI.state.selected = null;
      UI.go('game');
      setTimeout(() => {
        if (away >= 4) {
          s.meta.comebackUntil = L.Clock.now() + 2 * 86400000;
          UI.modal({ title: L.t('welcomeBack'), icon: 'sun', cls: 'small', html: '<p>' + L.t('welcomeBackText', { d: away, stage: L.t('stage_' + L.Activity.stage()) }) + '</p><p class="hint">' + L.t('welcomeBackHint') + '</p><button class="btn gold wide" data-act="modalClose">' + L.t('continue') + '</button>' });
        }
        if (UI.empire) UI.empire.migrationNotice();
        if (L.Tutorial) L.Tutorial.update();
      }, 500);
    },
    load(mode) {
      const s = L.SaveSystem.load(mode);
      if (!s) { UI.toast(L.t('e_load'), 'err'); return; }
      L.S = s;
      this.afterLoad();
    },
    startNew(app) {
      const s = L.GameState.create('normal');
      s.settings = Object.assign(s.settings, L.prefs());
      s.char = Object.assign(s.char, app);
      s.started = true;
      s.tasks.active = D.DEFAULT_TASKS.slice();
      L.S = s;
      L.CharSys.applySpecStart();
      s.meta.lastActiveDay = L.Clock.today();
      s.meta.lastAutoOffer = Date.now();
      L.notify('n_welcome', { name: s.char.name }, 'good');
      L.SaveSystem.save();
      UI.state.tab = 'world'; UI.state.sub = {};
      UI.go('game');
      setTimeout(() => L.Tutorial.start(), 600);
    },
    /** Investor Demo. opt: { spec, country } — re-creates the demo for that path/country pair (normal save untouched) */
    startDemo(fresh, opt) {
      if (!fresh && L.SaveSystem.has('demo')) { this.load('demo'); return; }
      opt = opt || {};
      const spec = D.PATHS[opt.spec] ? opt.spec : 'entrepreneur', country = D.COUNTRIES[opt.country] ? opt.country : 'it';
      const s = L.GameState.create('demo');
      s.settings = Object.assign(s.settings, L.prefs());
      L.S = s;
      s.started = true;
      Object.assign(s.char, { name: 'Alessandro', gender: 'm', skin: 1, hairColor: 1, hair: 0, outfit: 2, palette: 0, country, spec, eyes: 0, brows: 0, face: 0, beard: 1, glasses: false, acc1: true, acc2: true, mark: 1 });
      // Alpha 2.1: the demo founder wears the pack's reference look (M01 three-piece, pompadour, moustache, watch chain)
      if (L.Chars) Object.assign(s.char, L.Chars.migrate(s.char), { hairTone: 'orig', eyeHex: 'orig', acc: { chest: 'A17_male' } });
      // Alpha 3.0: tiers 1–3 of the path are owned (their requirements are met by these figures), tier 4 is the next goal
      const P = D.PATHS[spec], key = P.key;
      s.level = 10; s.xp = L.Tx.xpForLevel(10) + 120; s.capital = 68500; s.prestige = 420;
      s.stats = { int: 7, dis: 7, end: 6, cha: 7, ent: 7, edu: 7 };
      s.stats[key[0]] = 14; s.stats[key[1]] = 10; s.stats[key[2]] = Math.max(s.stats[key[2]], 8);
      s.tasks.active = D.DEFAULT_TASKS.concat(['t_meditate', 't_network', 'w_meet']);
      const e = L.Biz.emp(), t3 = D.BUSINESS[P.chain[2]];
      e.earned[P.res] = ((t3.ach && t3.ach.res) || 400) + 260; e.pts[P.res] = 180;
      if (spec === 'innovator') { e.techs = ['cloud', 'lab', 'ai']; e.pts.research = 240; }
      if (spec === 'politician') { e.polBudget = 4200; e.initCount = 1; }
      const now = L.Clock.now();
      const mk = (type, level, staff, mgr, storedH) => {
        const b = { id: type, type, level, staff, manager: mgr, lastCalc: now, stored: 0, share: 100, partners: [], rep: 55 + level * 6, hist: {}, bought: now - 20 * 86400000, invested: D.BUSINESS[type].cost };
        s.businesses.push(b);
        const st = L.Biz.stats(b); b.stored = Math.min(st.cap, st.own * storedH);
        for (let i = 1; i <= 6; i++) b.hist[U.dayKey(now - i * 86400000)] = Math.round((st.budget ? st.own * D.BIZ_RULES.polSalary : st.own) * (10 + (i * 7) % 6));
        return b;
      };
      mk(P.chain[0], 4, 3, true, 5); mk(P.chain[1], 3, 4, false, 6); mk(P.chain[2], 2, 4, false, 4);
      if (spec !== 'politician') { const b2 = s.businesses[1]; b2.partners.push({ npcId: 'npc7', share: 10 }); b2.share = 90; }
      s.property.owned = ['res0', 'res1', 'res2', 'car1', 'car2', 'cl1', 'wa1', 'in1'];
      s.property.residence = 'res2'; s.property.car = 'car2';
      s.social.contacts = ['npc0', 'npc3', 'npc5', 'npc15', 'npc7', 'npc11'];
      ['npc0', 'npc3', 'npc5'].forEach((id) => { L.NPC.state(id).rel = 25; });
      s.orgs = ['aurora'];
      s.deck = ['market_analysis', 'financial_argument', 'counter_offer', 'counter_offer', 'active_listening', 'common_ground', 'guarantees', 'respect', 'compromise', 'mutual_benefit', 'extra_investment', 'competence'];
      // two weeks of activity history
      for (let i = 1; i <= 16; i++) {
        const k = U.dayKey(now - i * 86400000);
        if (i % 6 === 5) { s.activity.days[k] = 'rest'; continue; }
        const c = 2 + (i * 3) % 4;
        s.activity.days[k] = c; s.tasks.daily[k] = { earned: 450 + c * 220, count: c };
        s.tasks.history.push({ ts: now - i * 86400000, id: 't_read20', title: L.t('demoHistTask'), cash: 450 + c * 220, xp: 60, stat: 'int', cat: 'reading' });
      }
      s.effHistory = Array.from({ length: 14 }, (_, i) => ({ d: U.dayKey(now - (13 - i) * 86400000), m: 1 }));
      s.meta.lastActiveDay = U.dayKey(now - 86400000);
      s.meta.tutorial.skipped = true; s.meta.tutorial.done = true;
      // cross-path cooperation: stakes in two other paths' enterprises shown in the city, and one agreement
      const shown = L.Biz.cityNpc().filter((x) => L.Biz.stakeable(x.b)).slice(0, 2);
      shown.forEach((x) => L.Biz.addHolding(x.n.id, x.b.id, 10, Math.round(x.b.valuation * 0.1), 1));
      const partner = L.NPC.all().find((n) => n.spec === (spec === 'politician' ? 'entrepreneur' : 'politician'));
      if (partner) { s.alliances = [partner.id]; if (!s.social.contacts.includes(partner.id)) s.social.contacts.push(partner.id); }
      L.Offers.generate(4);
      s.notifications = [];
      L.notify('n_demo', {}, 'good');
      L.SaveSystem.save();
      this.afterLoad();
    },
    skipTime(hours) {
      S().meta.timeOffset += hours * 3600000;
      L.Biz.accrueAll();
      if (hours >= 24) L.NPC.simulateDays(Math.floor(hours / 24));
      L.Activity.computeAbsence();
      L.Activity.recordEff();
      L.Offers.expire();
      L.Debts.process();
      if (hours >= 24) L.Offers.generate(Math.min(4, Math.max(1, Math.floor(hours / 24))));
      L.SaveSystem.save();
    },
    tick() {
      const s = S(); if (!s || !s.started) return;
      L.Biz.accrueAll();
      L.Debts.process();
      if (s.vacation.active && s.vacation.since && L.Clock.now() - s.vacation.since > 21 * 86400000) L.Activity.toggleVacation();
      // day rollover
      const today = L.Clock.today();
      if (s.meta.lastDay !== today) { s.meta.lastDay = today; L.Activity.computeAbsence(); L.Activity.recordEff(); L.Offers.expire(); }
      // passive incoming offers (real time): one every ~6h of play
      if (Date.now() - (s.meta.lastAutoOffer || 0) > 6 * 3600000 && s.businesses.length) { s.meta.lastAutoOffer = Date.now(); L.Offers.generate(1); }
      // timer live text
      const ts = L.Tasks.timerState();
      const el = document.querySelector('[data-timer]');
      if (ts && el) { el.textContent = U.fmtTime(ts.left); if (ts.done && !s.tasks.timer.notified) { s.tasks.timer.notified = true; L.Audio.play('level'); UI.toast(L.t('timerDone'), 'good'); UI.refresh(); } }
      if (UI.state.screen === 'game' && UI.state.tab === 'world') UI.renderHUD();
      if (UI.state.screen === 'game' && UI.state.world) UI.state.world.setModel(L.Biz.worldModel());
      L.SaveSystem.saveSoon();
    }
  };

  /* ---------------- Tutorial (non-blocking coach marks) ---------------- */
  const STEPS = [
    { key: 'tut1', target: null, manual: true },
    { key: 'tut2', target: '[data-tut="nav-tasks"]', alt: '[data-tut="task-done"][data-stat="dis"]', alt2: '[data-tut="task-done"]', ev: 'task' },
    { key: 'tut3', target: '[data-tut="capital"]', manual: true },
    { key: 'tut4', target: '[data-tut="buy-first"]', alt: '[data-tut="nav-empire"]', ev: 'biz:buy' },
    { key: 'tut5', target: '[data-tut="hire"]', alt: '[data-tut="manage-first"]', alt2: '[data-tut="nav-empire"]', ev: 'biz:improve' },
    { key: 'tut6', target: '[data-tut="nav-society"]', ev: 'tab:society' },
    { key: 'tut7', target: '[data-tut="nego-start"]', alt: '[data-tut="nego"]', alt2: '[data-tut="nav-world"]', ev: 'negoStart' },
    { key: 'tut8', target: '[data-tut="assist-sim"]', alt: '[data-tut="assistant"]', alt2: '[data-tut="nav-world"]', ev: 'absenceSim' }
  ];
  L.Tutorial = {
    active() { const tt = S() && S().meta.tutorial; return tt && !tt.done && !tt.skipped && S().mode === 'normal'; },
    start() { S().meta.tutorial = { step: 0, done: false, skipped: false }; this.update(); },
    restart() { const tt = S().meta.tutorial; tt.step = 0; tt.done = false; tt.skipped = false; if (S().mode === 'demo') UI.toast(L.t('tutDemo')); UI.showTab('world'); this.update(); },
    advance(evName) {
      if (!this.active()) return;
      const tt = S().meta.tutorial; const st = STEPS[tt.step];
      if (!st) return;
      if (evName && st.ev !== evName) return;
      if (tt.step === 1 && !S().ledgerKeys?.['tut:grant']) L.Tx.apply({ capital: 700 }, { reason: 'grant', key: 'tut:grant' });
      tt.step++;
      if (tt.step >= STEPS.length) { tt.done = true; L.Tx.apply({ capital: 500, xp: 80, prestige: 5 }, { reason: 'tutorial', key: 'tut:done' }); setTimeout(() => UI.reward({ title: L.t('tutDone'), cash: 500, xp: 80, prestige: 5, icon: 'trophy' }), 400); }
      L.SaveSystem.saveSoon();
      this.update();
    },
    skip() { S().meta.tutorial.skipped = true; L.SaveSystem.saveSoon(); this.update(); },
    update() {
      const host = document.getElementById('tut');
      if (!host) return;
      if (!this.active() || UI.state.screen !== 'game') { host.innerHTML = ''; host.classList.remove('on'); return; }
      const tt = S().meta.tutorial; const st = STEPS[tt.step];
      if (!st) { host.innerHTML = ''; return; }
      let target = null;
      if (!document.querySelector('#nego.on') && !document.querySelector('.modal-wrap.in .modal-b ' + (st.target || '#none'))) {
        target = document.querySelector(st.target || '#none');
        const navDone = target && target.classList.contains('nav-b') && target.classList.contains('on');
        if (!target || !isVisible(target) || navDone) { const a = st.alt ? document.querySelector(st.alt) : null; if (a && isVisible(a)) target = a; else if (!navDone) target = a; }
        if ((!target || !isVisible(target)) && st.alt2) target = document.querySelector(st.alt2);
      } else target = document.querySelector('.modal-wrap.in ' + st.target);
      if (target && !isVisible(target)) target = null;
      const negoOn = document.querySelector('#nego.on');
      if (negoOn && !(target && negoOn.contains(target))) { host.innerHTML = ''; return; }
      const topModal = Array.from(document.querySelectorAll('#modals .modal-wrap')).filter((m) => !m.classList.contains('closing')).pop();
      if (topModal && !(target && topModal.contains(target))) { host.innerHTML = ''; return; }
      const app = document.getElementById('app').getBoundingClientRect();
      let ring = '';
      if (target) {
        const r = target.getBoundingClientRect();
        ring = '<div class="tut-ring" style="left:' + (r.left - app.left - 6) + 'px;top:' + (r.top - app.top - 6) + 'px;width:' + (r.width + 12) + 'px;height:' + (r.height + 12) + 'px"></div>';
      }
      const top = target && target.getBoundingClientRect().top - app.top > app.height * 0.55;
      host.classList.add('on');
      host.innerHTML = ring + '<div class="tut-box' + (top ? ' top' : '') + '"><div class="tut-n">' + (tt.step + 1) + '/' + STEPS.length + '</div><p>' + L.t(st.key) + '</p><div class="row gap end"><button class="btn ghost sm" data-act="tutSkip">' + L.t('skip') + '</button>' + (st.manual ? '<button class="btn gold sm" data-act="tutNext">' + L.t('next') + '</button>' : '') + '</div></div>';
    }
  };
  function isVisible(el) { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight; }
  let tutScroll = 0;
  document.addEventListener('scroll', () => { if (tutScroll || !L.Tutorial.active()) return; tutScroll = requestAnimationFrame(() => { tutScroll = 0; L.Tutorial.update(); }); }, true);
  UI.on('tutNext', () => L.Tutorial.advance());
  UI.on('tutSkip', () => L.Tutorial.skip());
  L.Events.on('task', () => L.Tutorial.advance('task'));
  L.Events.on('biz', (e) => { if (e.action === 'buy') L.Tutorial.advance('biz:buy'); else L.Tutorial.advance('biz:improve'); });
  L.Events.on('tabOpen', (tab) => { if (tab === 'society') L.Tutorial.advance('tab:society'); });
  L.Events.on('negoStart', () => L.Tutorial.advance('negoStart'));
  L.Events.on('absenceSim', () => L.Tutorial.advance('absenceSim'));

  /* ---------------- global event reactions ---------------- */
  L.Events.on('state', () => { UI.refresh(); });
  L.Events.on('levelup', (lv) => {
    L.Audio.play('level');
    setTimeout(() => UI.modal({ title: L.t('levelUp'), icon: 'star', cls: 'small levelup', html: '<div class="lv-big">' + lv + '</div><p>' + L.t('levelUpText') + '</p><ul class="unl">' + unlocksAt(lv) + '</ul><button class="btn gold wide" data-act="modalClose">' + L.t('great') + '</button>' }), 900);
  });
  function unlocksAt(lv) {
    const out = [];
    L.Biz.chain().forEach((k) => {
      if (D.BUSINESS[k].lvl !== lv) return;
      const miss = L.Biz.reqCheck(k).stats.filter((r) => !r.ok);
      out.push(miss.length ? { lock: true, x: L.tr(D.BUSINESS[k].name) + ' <small>· ' + L.t('lvlStillNeed') + ' ' + miss.map((r) => L.tr(D.STATS[r.k].name) + ' ' + r.have + '/' + r.need).join(', ') + '</small>' } : L.tr(D.BUSINESS[k].name));
    });
    D.RESIDENCES.concat(D.CARS, D.ITEMS).forEach((x) => { if (x.lvl === lv) out.push(L.tr(x.name)); });
    out.push(L.t('dailyCapNow', { v: U.fmtMoney(L.Tasks.dailyCap()) }));
    return out.map((x) => x.lock ? '<li>' + L.icon('lock', '', 14) + x.x + '</li>' : '<li>' + L.icon('check', '', 14) + x + '</li>').join('');
  }
  L.Events.on('notify', () => { if (UI.state.screen === 'game') UI.renderHUD(); });
  L.Events.on('offers', () => L.Audio.play('message'));
  L.Events.on('quality', () => { if (UI.state.world) { UI.state.world.invalidate(); UI.state.world.resize(); } });

  /* ---------------- render loop ---------------- */
  let last = performance.now(), running = true;
  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    L.Perf.sample(dt);
    try {
      if (UI.state.screen === 'start' && UI.state.bgWorld) UI.state.bgWorld.render(dt);
      const negoOpen = !!L.NegoUI.s;
      if (negoOpen) L.NegoUI.render(dt);
      else if (UI.state.screen === 'game' && UI.state.tab === 'world' && UI.state.world && !document.querySelector('.modal-wrap.in:not(.sheet):not(.small)')) UI.state.world.render(dt);
      const pv = UI.state.preview;
      if (studio && (!pv || !pv.canvas || !pv.canvas.isConnected || pv.canvas !== studioCv)) { studio.destroy(); studio = null; studioCv = null; UI.state.studio = null; }
      if (pv && pv.canvas && pv.canvas.isConnected) drawPreview(pv, dt);
      if (L.G3.ok && L.Diag) L.Diag.tick();
    } catch (e) { console.error(e); }
    requestAnimationFrame(frame);
  }
  let pvT = 0, studio = null, studioCv = null;
  function drawPreview(pv, dt) {
    if (L.G3.ok) {
      if (!studio || studioCv !== pv.canvas) {
        if (studio) studio.destroy();
        studio = L.Studio.create(pv.canvas.parentElement, pv.canvas, pv.getApp, { small: !!pv.small, onError: pv.onError }); studioCv = pv.canvas; UI.state.studio = studio;
        const c2 = pv.canvas.getContext('2d'); c2.setTransform(1, 0, 0, 1, 0, 0); c2.clearRect(0, 0, pv.canvas.width, pv.canvas.height);
        pv.canvas.parentElement.classList.add('g3-host');
      }
      studio.render(dt);
      return;
    }
    pvT += dt;
    const cv = pv.canvas; const r = cv.getBoundingClientRect();
    if (!r.width) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
    const ctx = cv.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    const app = pv.getApp();
    const sc = Math.min(r.height / 235, r.width / 130) * dpr;
    UI.state.previewYaw += (pv.small ? 0 : 0);
    L.Char.draw(ctx, app, cv.width / 2, cv.height - 10 * dpr, sc, { yaw: UI.state.previewYaw, t: pvT, expr: Math.sin(pvT * 0.4) > 0.7 ? 'happy' : 'neutral', watch: S() && S().property ? L.Prop.watchColor() : null });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { running = false; L.Audio.suspend(); if (S()) L.SaveSystem.save(); }
    else { running = true; last = performance.now(); L.Audio.resume(); if (S() && S().started) L.Game.tick(); requestAnimationFrame(frame); }
  });
  window.addEventListener('beforeunload', () => { if (S()) L.SaveSystem.save(); });
  let rz;
  window.addEventListener('resize', () => {
    clearTimeout(rz);
    rz = setTimeout(() => { if (UI.state.world) UI.state.world.resize(); if (UI.state.bgWorld) UI.state.bgWorld.resize(); L.NegoUI.resize(); if (L.Tutorial) L.Tutorial.update(); }, 120);
  });

  /* ---------------- boot ---------------- */
  function boot() {
    document.documentElement.lang = L.prefs().lang;
    try { L.Studio.boot(); } catch (e) { console.error('[3D] init failed, using 2D', e); L.G3.ok = false; }
    UI.init();
    const unlock = () => { L.S = L.S || null; const p = L.prefs(); if (!L.S) { /* audio uses prefs until a game loads */ } L.Audio.unlock(); };
    window.addEventListener('pointerdown', unlock, { once: false, passive: true });
    window.addEventListener('keydown', unlock, { once: true });
    UI.go('start');
    requestAnimationFrame(frame);
    setInterval(() => { try { L.Game.tick(); } catch (e) { console.error(e); } }, 1000);
    setTimeout(() => { const l = document.getElementById('loader'); if (l) { l.classList.add('done'); setTimeout(() => l.remove(), 600); } }, 250);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

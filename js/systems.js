/* LEGACY — game systems: Character, Tasks, Economy/Business, Property, NPC/Social, Offers, Assistant, Orgs, Subscription, Activity */
'use strict';
(function () {
  const U = L.util, D = L.D;
  const S = () => L.S;
  const tr = (o) => (o && typeof o === 'object') ? (o[(L.S && L.S.settings.lang) || 'ru'] || o.en || '') : (o || '');
  L.tr = tr;

  function notify(key, params, kind) {
    const n = { id: U.uid('n'), ts: L.Clock.now(), ru: L.t(key, params, 'ru'), en: L.t(key, params, 'en'), kind: kind || 'info', read: false };
    S().notifications.unshift(n);
    if (S().notifications.length > 60) S().notifications.length = 60;
    L.Events.emit('notify', n);
    return n;
  }
  L.notify = notify;

  /* ================= CharacterSystem ================= */
  L.CharSys = {
    rank(p) {
      p = p == null ? S().prestige : p;
      let idx = 0;
      D.RANKS.forEach((r, i) => { if (p >= r.p) idx = i; });
      return { idx, name: tr(D.RANKS[idx].name), next: D.RANKS[idx + 1] || null, cur: D.RANKS[idx] };
    },
    spec() { return D.SPECS[S().char.spec] || D.SPECS.entrepreneur; },
    perk(name, def) { const p = this.spec().perks; return p[name] == null ? def : p[name]; },
    cardBonus(cat) {
      let m = (this.spec().perks.cardBonus || {})[cat] || 1;
      const op = L.Orgs.perk(cat); m *= 1 + op;
      return m;
    },
    cardUnlocked(id) {
      if (S().meta.unlockAll) return true;
      const c = D.CARDS[id]; if (!c) return false;
      if ((this.spec().startCards || []).includes(id)) return true;
      if (!c.unlock) return true;
      for (const k in c.unlock) {
        if (k === 'prestige') { if (S().prestige < c.unlock[k]) return false; }
        else if ((S().stats[k] || 0) < c.unlock[k]) return false;
      }
      return true;
    },
    unlockText(id) {
      const c = D.CARDS[id]; if (!c || !c.unlock) return '';
      return Object.keys(c.unlock).map((k) => (k === 'prestige' ? L.t('prestige') : tr(D.STATS[k].name)) + ' ' + c.unlock[k]).join(', ');
    },
    applySpecStart() {
      const sp = this.spec();
      Object.keys(sp.stats || {}).forEach((k) => { S().stats[k] += sp.stats[k]; });
      const deck = D.STARTER_DECK.slice();
      (sp.startCards || []).forEach((c, i) => { deck[deck.length - 1 - i] = c; });
      S().deck = deck;
    },
    netWorth() {
      let v = S().capital;
      S().businesses.forEach((b) => { v += L.Biz.valuation(b) * b.share / 100; });
      S().holdings.forEach((h) => { const nb = L.NPC.biz(h.bizId); if (nb) v += nb.valuation * h.share / 100; });
      return v;
    }
  };

  /* ================= Activity & absence ================= */
  L.Activity = {
    markActive() {
      const d = L.Clock.today();
      S().activity.days[d] = (S().activity.days[d] || 0) + 1;
      S().meta.lastActiveDay = d;
      if (S().meta.absenceDays > 3) notify('n_welcomeBack', {}, 'good');
      S().meta.absenceDays = 0; S().meta.conservation = false;
    },
    computeAbsence() {
      const today = L.Clock.today();
      let days = U.daysBetween(S().meta.lastActiveDay || today, today);
      if (S().vacation.active) days = 0;
      // planned rest days do not count as absence
      S().meta.absenceDays = Math.max(0, days);
      S().meta.conservation = days > 14;
      return days;
    },
    mult() {
      if (S().vacation.active) return 0.85;
      const d = S().meta.absenceDays || 0;
      if (d <= 3) return 1;
      if (d <= 7) return 1 - (d - 3) * 0.075;
      if (d <= 14) return 0.55;
      return 0.25;
    },
    stage() {
      if (S().vacation.active) return 'vacation';
      const d = S().meta.absenceDays || 0;
      return d <= 3 ? 'normal' : d <= 7 ? 'decline' : d <= 14 ? 'limited' : 'conserved';
    },
    restDay() {
      const today = L.Clock.today(), wk = L.Clock.week();
      const used = Object.keys(S().activity.days).filter((k) => S().activity.days[k] === 'rest' && U.weekKey(new Date(k + 'T12:00:00').getTime()) === wk).length;
      if (used >= 2) return { ok: false, error: 'rest_limit' };
      if (S().activity.days[today]) return { ok: false, error: 'rest_already' };
      S().activity.days[today] = 'rest'; S().meta.lastActiveDay = today; S().meta.absenceDays = 0;
      L.SaveSystem.saveSoon(); L.Events.emit('state');
      return { ok: true };
    },
    toggleVacation() {
      const v = S().vacation;
      if (v.active) { v.active = false; S().meta.lastActiveDay = L.Clock.today(); notify('n_vacationEnd'); }
      else { v.active = true; v.since = L.Clock.now(); notify('n_vacationStart'); }
      L.SaveSystem.saveSoon(); L.Events.emit('state');
    },
    streak() {
      const days = S().activity.days;
      let n = 0, d = new Date(L.Clock.now());
      if (!days[U.dayKey(d.getTime())]) d.setDate(d.getDate() - 1);
      while (days[U.dayKey(d.getTime())]) { n++; d.setDate(d.getDate() - 1); }
      return n;
    },
    activeDays(n) {
      let c = 0; const d = new Date(L.Clock.now());
      for (let i = 0; i < n; i++) { if (S().activity.days[U.dayKey(d.getTime())]) c++; d.setDate(d.getDate() - 1); }
      return c;
    },
    recordEff() {
      const day = L.Clock.today();
      const h = S().effHistory;
      if (!h.length || h[h.length - 1].d !== day) { h.push({ d: day, m: this.mult() }); if (h.length > 30) h.shift(); }
    }
  };

  /* ================= TaskSystem ================= */
  L.Tasks = {
    preset(id) { return D.TASKS.find((t) => t.id === id); },
    get(id) { return this.preset(id) || S().tasks.custom.find((t) => t.id === id); },
    title(t) { return t.custom ? t.title : tr(t.t); },
    list(filter) {
      const act = S().tasks.active.map((id) => this.preset(id)).filter(Boolean);
      const cust = S().tasks.custom.slice();
      let all = act.concat(cust);
      if (S().meta.absenceDays >= 4 || S().meta.comebackUntil > L.Clock.now()) all = D.TASKS.filter((t) => t.comeback).concat(all);
      if (filter === 'daily') return all.filter((t) => t.period === 'daily' && !t.custom);
      if (filter === 'weekly') return all.filter((t) => t.period === 'weekly');
      if (filter === 'custom') return cust;
      return all;
    },
    periodKey(t) { return t.period === 'weekly' ? L.Clock.week() : L.Clock.today(); },
    isDone(t) { return S().tasks.completions[t.id] === this.periodKey(t); },
    dailyCap() { const lm = D.LIMITS; return Math.min(lm.dailyCapMax, lm.dailyCapBase + lm.dailyCapPerLevel * (S().level - 1)); },
    earnedToday() { const d = S().tasks.daily[L.Clock.today()]; return d ? d.earned : 0; },
    countToday() { const d = S().tasks.daily[L.Clock.today()]; return d ? d.count : 0; },
    complete(id, viaTimer) {
      const t = this.get(id);
      if (!t) return { ok: false, error: 'not_found' };
      if (this.isDone(t)) return { ok: false, error: 'already' };
      const pk = this.periodKey(t);
      const diff = D.DIFF[t.diff] || D.DIFF[1];
      let cash = t.reward;
      if (viaTimer) cash = Math.round(cash * 1.1);
      let capped = false;
      if (t.period === 'daily') {
        const room = Math.max(0, this.dailyCap() - this.earnedToday());
        if (cash > room) { cash = room; capped = true; }
      }
      const xp = t.xp || (t.period === 'weekly' ? 100 : diff.xp);
      let prestige = (t.prestige || diff.prestige) * L.CharSys.perk('prestigeMult', 1) * (1 + L.Orgs.perk('prestige'));
      prestige = Math.round(prestige * 10) / 10;
      // stat growth: capped per stat and in total per calendar day (Alpha 2.0)
      const day0 = L.Clock.today();
      const sd = S().tasks.statDay = S().tasks.statDay && S().tasks.statDay.day === day0 ? S().tasks.statDay : { day: day0, total: 0 };
      const want = t.diff >= 3 ? 2 : 1, SL = D.STAT_LIMITS;
      const gain = Math.max(0, Math.min(want, SL.perStatDay - (sd[t.stat] || 0), SL.totalDay - sd.total));
      const stats = {}; if (gain) stats[t.stat] = gain;
      const statCapped = gain < want;
      const res = L.Tx.apply({ capital: cash, xp, prestige, stats }, { reason: 'task', key: 'task:' + t.id + ':' + pk });
      if (!res.ok) return res;
      if (gain) { sd[t.stat] = (sd[t.stat] || 0) + gain; sd.total += gain; }
      S().tasks.completions[t.id] = pk;
      const day = L.Clock.today();
      const dd = S().tasks.daily[day] || (S().tasks.daily[day] = { earned: 0, count: 0 });
      if (t.period === 'daily') dd.earned += cash;
      dd.count++;
      S().tasks.history.unshift({ ts: L.Clock.now(), id: t.id, title: this.title(t), cash, xp, stat: t.stat, cat: t.cat });
      if (S().tasks.history.length > 200) S().tasks.history.length = 200;
      L.Activity.markActive();
      if (S().tasks.timer && S().tasks.timer.taskId === id) S().tasks.timer = null;
      const unlock = gain ? L.Biz.nextUnlockFor(t.stat) : null;
      L.Events.emit('task', { id, cash, xp, prestige, stats, capped, leveled: res.leveled });
      L.SaveSystem.saveSoon();
      return { ok: true, cash, xp, prestige, stats, capped, statCapped, stat: t.stat, unlock, leveled: res.leveled, title: this.title(t) };
    },
    toggleActive(id) {
      const a = S().tasks.active; const i = a.indexOf(id);
      if (i >= 0) a.splice(i, 1); else if (a.length < 16) a.push(id); else return { ok: false, error: 'too_many' };
      L.SaveSystem.saveSoon(); L.Events.emit('state'); return { ok: true };
    },
    addCustom(o) {
      const lm = D.LIMITS;
      if (S().tasks.custom.length >= lm.customActive) return { ok: false, error: 'custom_limit' };
      const today = L.Clock.today();
      const made = S().tasks.customCreatedToday[today] || 0;
      if (made >= lm.customPerDay) return { ok: false, error: 'custom_day_limit' };
      const title = String(o.title || '').trim().slice(0, 48);
      if (title.length < 3) return { ok: false, error: 'custom_title' };
      const diff = U.clamp(o.diff | 0, 1, 3);
      const period = o.period === 'weekly' ? 'weekly' : 'daily';
      const reward = D.DIFF[diff].custom * (period === 'weekly' ? 3 : 1); // fixed table: no arbitrary rewards
      const t = { id: U.uid('c'), custom: true, title, cat: D.TASK_CATS[o.cat] ? o.cat : 'personal', stat: D.STATS[o.stat] ? o.stat : 'dis', diff, period, reward, min: U.clamp(o.min | 0, 0, 180), xp: period === 'weekly' ? D.DIFF[diff].xp * 3 : D.DIFF[diff].xp };
      S().tasks.custom.push(t);
      S().tasks.customCreatedToday = {}; S().tasks.customCreatedToday[today] = made + 1;
      L.SaveSystem.saveSoon(); L.Events.emit('state');
      return { ok: true, task: t };
    },
    removeCustom(id) { S().tasks.custom = S().tasks.custom.filter((t) => t.id !== id); L.SaveSystem.saveSoon(); L.Events.emit('state'); },
    startTimer(id) {
      const t = this.get(id); if (!t) return;
      const min = t.min || 25;
      S().tasks.timer = { taskId: id, start: L.Clock.now(), dur: min * 60, paused: null };
      L.SaveSystem.save(); L.Events.emit('timer');
    },
    timerState() {
      const tm = S().tasks.timer; if (!tm) return null;
      const now = tm.paused || L.Clock.now();
      const el = (now - tm.start) / 1000;
      return { taskId: tm.taskId, elapsed: el, dur: tm.dur, left: Math.max(0, tm.dur - el), done: el >= tm.dur, paused: !!tm.paused };
    },
    pauseTimer() {
      const tm = S().tasks.timer; if (!tm) return;
      if (tm.paused) { tm.start += L.Clock.now() - tm.paused; tm.paused = null; } else tm.paused = L.Clock.now();
      L.SaveSystem.save(); L.Events.emit('timer');
    },
    cancelTimer() { S().tasks.timer = null; L.SaveSystem.save(); L.Events.emit('timer'); },
    weekStats() {
      const out = []; const d = new Date(L.Clock.now());
      d.setDate(d.getDate() - 6);
      for (let i = 0; i < 7; i++) {
        const k = U.dayKey(d.getTime()); const x = S().tasks.daily[k] || { earned: 0, count: 0 };
        out.push({ k, day: d.getDay(), earned: x.earned, count: x.count, rest: S().activity.days[k] === 'rest' });
        d.setDate(d.getDate() + 1);
      }
      return out;
    }
  };

  /* ================= Organizations ================= */
  L.Orgs = {
    perk(name) { let v = 0; (S() ? S().orgs : []).forEach((id) => { const o = D.ORGS.find((x) => x.id === id); if (o && o.perk[name]) v += o.perk[name]; }); return v; },
    eligible(o) {
      const r = o.req, s = S();
      if (r.specOr && s.char.spec === r.specOr) return true;
      if (r.prestige && s.prestige < r.prestige) return false;
      if (r.capital && s.capital < r.capital) return false;
      if (r.cha && s.stats.cha < r.cha) return false;
      if (r.edu && s.stats.edu < r.edu) return false;
      return true;
    },
    reqText(o) {
      const r = o.req, parts = [];
      if (r.specOr) parts.push(tr(D.SPECS[r.specOr].name) + ' ' + L.t('or'));
      if (r.prestige) parts.push(L.t('prestige') + ' ' + r.prestige);
      if (r.capital) parts.push(L.t('capital') + ' ' + U.fmtMoney(r.capital, true));
      if (r.cha) parts.push(tr(D.STATS.cha.name) + ' ' + r.cha);
      if (r.edu) parts.push(tr(D.STATS.edu.name) + ' ' + r.edu);
      return parts.join(' ');
    },
    join(id) {
      const o = D.ORGS.find((x) => x.id === id); if (!o) return { ok: false };
      if (S().orgs.includes(id)) return { ok: false, error: 'already' };
      if (S().orgs.length >= 3) return { ok: false, error: 'org_limit' };
      if (!this.eligible(o)) return { ok: false, error: 'req' };
      S().orgs.push(id);
      L.Tx.apply({ prestige: 10, xp: 40 }, { reason: 'org', key: 'org:' + id });
      notify('n_orgJoined', { name: tr(o.name) }, 'good');
      return { ok: true };
    },
    leave(id) { S().orgs = S().orgs.filter((x) => x !== id); L.SaveSystem.saveSoon(); L.Events.emit('state'); }
  };

  /* ================= Business / Economy (Alpha 3.0: five specialization paths in one economy) ================= */
  const R = D.BIZ_RULES;
  const resOf = (d) => (d && d.spec && D.PATHS[d.spec] ? D.PATHS[d.spec].res : null);
  L.Biz = {
    def(type) { return D.BUSINESS[type] || D.LEGACY_BIZ[type]; },
    get(id) { return S().businesses.find((b) => b.id === id); },
    owned(type) { return S().businesses.find((b) => b.type === type); },
    /** the player's specialization (falls back to entrepreneur for unknown values) */
    spec() { const s = S(); return s && D.PATHS[s.char.spec] ? s.char.spec : 'entrepreneur'; },
    path(spec) { return D.PATHS[spec || this.spec()]; },
    chain(spec) { return this.path(spec).chain; },
    isLegacy(b) { const d = this.def(b.type); return !!(d && d.legacy); },
    mine() { return S().businesses.filter((b) => !this.isLegacy(b)); },
    legacy() { return S().businesses.filter((b) => this.isLegacy(b)); },
    /** empire state: profile resources (current + earned for life), organization budget, technologies, initiatives */
    emp() {
      const s = S();
      if (!s.empire) s.empire = { pts: {}, earned: {}, polBudget: 0, techs: [], inits: {}, initCount: 0, favours: {}, log: [] };
      const e = s.empire;
      Object.keys(D.RES).forEach((k) => { if (!(e.pts[k] >= 0)) e.pts[k] = 0; if (!(e.earned[k] >= 0)) e.earned[k] = 0; });
      return e;
    },
    unlocked(type) {
      const d = this.def(type);
      if (!d || d.legacy || d.spec !== this.spec()) return false;
      return S().level >= d.lvl || !!S().meta.unlockAll;
    },
    /* ---------- cross-specialization synergies ---------- */
    /** distinct other paths with a stake (≥5%) → [{spec, share, k (0..1)}]; politicians count diplomatic agreements instead */
    stakeSpecs() {
      const me = this.spec(), by = {};
      S().holdings.forEach((h) => { const nb = L.NPC.biz(h.bizId); if (!nb) return; const d = this.def(nb.type); if (!d || d.spec === me) return; by[d.spec] = (by[d.spec] || 0) + h.share; });
      return Object.keys(by).filter((k) => by[k] >= 5).map((k) => ({ spec: k, share: by[k], k: Math.min(1, by[k] / 15) }));
    },
    synergy() {
      const me = this.spec(), out = this.stakeSpecs().map((x) => Object.assign({ via: 'stake' }, x, D.SYNERGY[x.spec]));
      if (me !== 'politician') {
        const pol = (S().alliances || []).map((id) => L.NPC.get(id)).filter((n) => n && n.spec === 'politician');
        if (pol.length) out.push(Object.assign({ spec: 'politician', via: 'agreement', share: 0, k: Math.min(1, pol.length / 1) }, D.SYNERGY.politician));
      }
      return out;
    },
    /** all bonuses that are not per-enterprise: synergies + technologies */
    mods() {
      const m = { inc: 0, eff: 0, exp: 0, pts: 0, upg: 0, div: 0 };
      this.synergy().forEach((x) => { m[x.fx] += x.v * x.k; });
      const e = this.emp();
      e.techs.forEach((id) => { const tc = D.TECHS.find((x) => x.id === id); if (tc) Object.keys(tc.fx).forEach((k) => { m[k] += tc.fx[k]; }); });
      return m;
    },
    /** path-specific multiplier on an enterprise's income (the core of each specialization's distinct economy) */
    pathMult(d) {
      const e = this.emp();
      if (d.spec === 'entrepreneur') return 1 + Math.min(0.20, Math.floor(e.earned.clients / 150) * 0.01);
      if (d.spec === 'syndicate') return 1 + 0.06 * Math.max(0, this.mine().filter((b) => this.def(b.type).spec === 'syndicate').length - 1);
      if (d.spec === 'financier') return 1 + Math.min(0.24, 0.04 * S().holdings.length);
      if (d.spec === 'politician') return 1 + Math.min(0.20, Math.floor(e.earned.support / 120) * 0.01);
      return 1;
    },
    stats(b) {
      const d = this.def(b.type), s = S();
      const C = D.COUNTRIES[s.char.country] || D.COUNTRIES.it;
      const lv = b.level, md = d.legacy ? { inc: 0, eff: 0, exp: 0, pts: 0 } : this.mods();
      let mult = (C.mods[d.cat] || 1) * L.CharSys.perk('incomeMult', 1);
      if (d.cat === 'tech' || d.cat === 'finance') mult *= L.CharSys.perk('techMult', 1);
      mult *= 1 + Math.min(0.2, s.stats.ent * 0.01);
      mult *= 1 + L.Orgs.perk('income') + Math.min(3, (s.alliances || []).length) * 0.02;
      if (!d.legacy) mult *= this.pathMult(d) * (1 + md.inc);
      const staffMax = d.staff + (lv - 1);
      const effBase = 0.78 + 0.035 * b.staff + (b.manager ? 0.05 : 0) + L.CharSys.perk('effBonus', 0) + L.Orgs.perk('eff') + md.eff;
      const act = L.Activity.mult();
      const eff = U.clamp(effBase, 0.5, 1.15) * act;
      const income = d.inc * (1 + 0.35 * (lv - 1)) * (1 + b.staff * R.staffIncome) * mult * eff;
      const expense = (d.exp * (1 + 0.25 * (lv - 1)) + b.staff * d.inc * R.staffWage) * Math.max(0.6, 1 - md.exp);
      const net = Math.max(0, income - expense);
      const own = net * b.share / 100;
      const capH = b.manager ? R.managerStoreHours : R.storeHours;
      const res = resOf(d);
      const pts = res ? d.pts * (1 + 0.3 * (lv - 1)) * (1 + 0.05 * b.staff) * eff * (1 + md.pts) : 0;
      return { income, expense, net, own, eff, effBase, act, staffMax, capH, cap: own * capH, rep: b.rep || 50, res, pts, budget: !!d.budget };
    },
    valuation(b) {
      const d = this.def(b.type), st = this.stats(b);
      return Math.round(d.cost * (1 + 0.45 * (b.level - 1)) + b.staff * d.cost * 0.03 + st.net * 30 * (st.act > 0 ? 1 / Math.max(0.5, st.act) : 1));
    },
    buyCost(type) { return this.def(type).cost; },
    /** where the money for an enterprise comes from: political organizations (P02–P04 purchases and all their running
        costs) are paid from the organizations' budget, everything else from personal capital */
    payFrom(d, action) { return d.budget && (action !== 'buy' || d.tier > 1) ? 'budget' : 'capital'; },
    funds(src) { return src === 'budget' ? Math.floor(this.emp().polBudget) : Math.floor(S().capital); },
    pay(src, cost, delta, opts) {
      if (src === 'budget') {
        const e = this.emp();
        if (e.polBudget < cost) return { ok: false, error: 'budget' };
        const r = L.Tx.apply(delta, opts); if (!r.ok) return r;
        e.polBudget -= cost; this.log('budget_spend', -cost, opts.reason);
        return r;
      }
      return L.Tx.apply(Object.assign({ capital: -cost }, delta), opts);
    },
    /** achievements needed besides capital, level and stats → [{k, have, need, ok}] */
    achCheck(type) {
      const d = this.def(type), s = S(), e = this.emp(), out = [];
      if (!d || d.legacy) return out;
      const ch = this.chain(d.spec), i = ch.indexOf(type), a = d.ach || {};
      if (i > 0) { const pb = this.owned(ch[i - 1]); out.push({ k: 'prev', biz: ch[i - 1], have: pb ? pb.level : 0, need: a.prev || 1 }); }
      if (a.res) out.push({ k: 'res', res: resOf(d), have: Math.floor(e.earned[resOf(d)] || 0), need: a.res });
      if (a.staff) out.push({ k: 'staff', have: this.mine().reduce((x, b) => x + b.staff, 0), need: a.staff });
      if (a.contacts) out.push({ k: 'contacts', have: s.social.contacts.length, need: a.contacts });
      if (a.alliances) out.push({ k: 'alliances', have: (s.alliances || []).length, need: a.alliances });
      if (a.stakes) out.push({ k: 'stakes', have: this.stakeSpecs().length, need: a.stakes });
      if (a.techs) out.push({ k: 'techs', have: e.techs.length, need: a.techs });
      if (a.inits) out.push({ k: 'inits', have: e.initCount, need: a.inits });
      if (a.prestige) out.push({ k: 'prestige', have: Math.floor(s.prestige), need: a.prestige });
      out.forEach((x) => { x.ok = x.have >= x.need; });
      return out;
    },
    /**
     * capital (or organization budget) + level + personal stats + achievements + own path.
     * → { ok, spec, level:{have,need,ok}, cap:{have,need,ok,src}, stats:[…], missing:[stat keys], ach:[…], achOk, statsOk }
     */
    reqCheck(type) {
      const d = this.def(type), s = S();
      const dev = !!s.meta.unlockAll;
      const src = this.payFrom(d, 'buy');
      const spec = { ok: !d.legacy && d.spec === this.spec() };
      const level = { have: s.level, need: d.lvl, ok: dev || s.level >= d.lvl };
      const cap = { have: this.funds(src), need: d.cost, ok: this.funds(src) >= d.cost, src };
      const stats = Object.keys(d.req || {}).map((k) => ({ k, have: s.stats[k] || 0, need: d.req[k], ok: dev || (s.stats[k] || 0) >= d.req[k] }));
      const missing = stats.filter((x) => !x.ok).map((x) => x.k);
      const ach = this.achCheck(type); if (dev) ach.forEach((x) => { if (x.k !== 'prev') x.ok = true; });
      const achOk = ach.every((x) => x.ok);
      return { ok: spec.ok && level.ok && cap.ok && !missing.length && achOk, spec, level, cap, stats, missing, statsOk: !missing.length, ach, achOk };
    },
    /** tasks that raise a stat, not yet done this period (active first) — for "how to get there" hints */
    suggestTasks(stat, n) {
      const act = S().tasks.active;
      const pool = L.Tasks.list('all').concat(D.TASKS.filter((x) => !x.comeback && !act.includes(x.id)));
      const seen = {};
      return pool.filter((tk) => tk.stat === stat && !L.Tasks.isDone(tk) && !seen[tk.id] && (seen[tk.id] = true))
        .sort((a, b) => (act.includes(b.id) - act.includes(a.id)) || (b.diff - a.diff)).slice(0, n || 3);
    },
    /** the closest enterprise of the player's path (not owned) whose requirements involve `stat` — feedback after a task */
    nextUnlockFor(stat) {
      const list = this.chain().filter((k) => !this.owned(k) && this.def(k).req && this.def(k).req[stat] != null);
      for (const k of list) { const need = this.def(k).req[stat]; const have = S().stats[stat] || 0; if (have <= need) return { type: k, have, need, done: have >= need, all: this.reqCheck(k).statsOk }; }
      return null;
    },
    /** progression stage = highest owned tier of the player's path */
    stage() {
      const ch = this.chain(); let i = -1;
      ch.forEach((t, j) => { if (this.owned(t)) i = j; });
      const mk = (j) => (j < 0 || j >= ch.length ? null : Object.assign({ biz: ch[j] }, D.STAGES[j]));
      return { idx: i, cur: mk(i), next: mk(i + 1) };
    },
    /** the next economic goal: the next enterprise of the path, or the next upgrade when the chain is complete */
    nextGoal() {
      const k = this.chain().find((x) => !this.owned(x));
      return k ? { type: k, req: this.reqCheck(k) } : null;
    },
    buy(type) {
      if (this.owned(type)) return { ok: false, error: 'already' };
      const d = this.def(type);
      if (!d || d.legacy || d.spec !== this.spec()) return { ok: false, error: 'spec' };
      if (!this.unlocked(type)) return { ok: false, error: 'level' };
      const rq = this.reqCheck(type);
      if (!rq.statsOk) return { ok: false, error: 'stats' };
      if (!rq.achOk) return { ok: false, error: 'ach' };
      const src = this.payFrom(d, 'buy');
      const r = this.pay(src, d.cost, { xp: 30 + Math.round(d.cost / 400), prestige: Math.round(3 + d.cost / 2500) }, { reason: 'buy:' + type, key: 'biz:buy:' + type });
      if (!r.ok) return r;
      const now = L.Clock.now();
      S().businesses.push({ id: type, type, level: 1, staff: 1, manager: false, lastCalc: now, stored: 0, share: 100, partners: [], rep: 50, hist: {}, bought: now, invested: d.cost });
      L.Events.emit('biz', { type, action: 'buy' });
      notify('n_bizBought', { name: tr(d.name) }, 'good');
      return { ok: true };
    },
    upgradeCost(b) {
      const d = this.def(b.type);
      const disc = L.CharSys.perk('upgradeDisc', 0) + Math.min(0.15, S().stats.edu * 0.01) + this.mods().upg;
      return Math.round(d.cost * 0.55 * Math.pow(1.65, b.level - 1) * (1 - Math.min(0.4, disc)));
    },
    /** what the next level needs besides money: path resource earned grows with the level (no price-only grind) */
    upgradeNeed(b) {
      const d = this.def(b.type), res = resOf(d);
      if (!res) return null;
      const need = Math.round(d.pts * 6 * Math.pow(b.level, 1.6));
      return { res, need, have: Math.floor(this.emp().earned[res] || 0), ok: (this.emp().earned[res] || 0) >= need || !!S().meta.unlockAll };
    },
    upgrade(id) {
      const b = this.get(id); if (!b) return { ok: false };
      if (this.isLegacy(b)) return { ok: false, error: 'legacy' };
      if (b.level >= R.maxLevel) return { ok: false, error: 'max' };
      const un = this.upgradeNeed(b); if (un && !un.ok) return { ok: false, error: 'res' };
      this.accrue(b);
      const cost = this.upgradeCost(b);
      const r = this.pay(this.payFrom(this.def(b.type), 'upgrade'), cost, { xp: 25 + b.level * 10, prestige: 2 + b.level }, { reason: 'upgrade:' + id });
      if (!r.ok) return r;
      b.level++; b.invested = (b.invested || 0) + cost; b.rep = Math.min(100, (b.rep || 50) + 5);
      L.Events.emit('biz', { type: b.type, action: 'upgrade' });
      return { ok: true, level: b.level };
    },
    hireCost(b) { return Math.round(this.def(b.type).cost * 0.06 * (b.staff + 1)); },
    hire(id) {
      const b = this.get(id); if (!b) return { ok: false };
      const st = this.stats(b);
      if (b.staff >= st.staffMax) return { ok: false, error: 'staff_max' };
      this.accrue(b);
      const r = this.pay(this.payFrom(this.def(b.type), 'hire'), this.hireCost(b), { xp: 8 }, { reason: 'hire:' + id });
      if (!r.ok) return r;
      b.staff++;
      L.Events.emit('biz', { type: b.type, action: 'hire' });
      return { ok: true };
    },
    managerCost(b) { return Math.round(this.def(b.type).cost * 0.25); },
    hireManager(id) {
      const b = this.get(id); if (!b || b.manager) return { ok: false };
      this.accrue(b);
      const r = this.pay(this.payFrom(this.def(b.type), 'manager'), this.managerCost(b), { xp: 15 }, { reason: 'manager:' + id });
      if (!r.ok) return r;
      b.manager = true; L.Events.emit('biz', { type: b.type, action: 'manager' });
      return { ok: true };
    },
    /** income of political organizations goes to their budget; the character gets only the official salary */
    payout(b, amt, reason, silent) {
      const d = this.def(b.type);
      if (d.budget) {
        const sal = Math.floor(amt * R.polSalary), e = this.emp();
        e.polBudget += amt - sal; this.log('budget_in', amt - sal, b.id);
        if (sal > 0) L.Tx.apply({ capital: sal, xp: Math.max(1, Math.round(amt / 120)) }, { reason: 'salary:' + b.id, silent });
        else L.Events.emit('state');
        return sal;
      }
      L.Tx.apply({ capital: amt, xp: silent ? 0 : Math.max(1, Math.round(amt / 120)) }, { reason: reason + b.id, silent });
      return amt;
    },
    log(kind, amt, ref) { const e = this.emp(); e.log.unshift({ ts: L.Clock.now(), kind, amt: Math.round(amt), ref: ref || '' }); if (e.log.length > 60) e.log.length = 60; },
    accrue(b, now) {
      now = now || L.Clock.now();
      const dtH = Math.max(0, (now - (b.lastCalc || now)) / 3600000);
      b.lastCalc = now;
      if (!dtH) return;
      const st = this.stats(b);
      // the profile resource is produced while the enterprise works (its storage is not full)
      if (st.res && st.pts > 0) {
        const workH = st.own > 0 ? Math.min(dtH, Math.max(0, (st.cap - (b.stored || 0)) / st.own)) : Math.min(dtH, st.capH);
        const e = this.emp(), add = st.pts * workH;
        e.pts[st.res] += add; e.earned[st.res] += add;
      }
      b.stored = Math.min(st.cap, (b.stored || 0) + st.own * dtH);
      if (b.manager && b.stored >= st.cap * 0.5 && b.stored >= 1) {
        const fee = b.stored * R.managerFee, amt = Math.floor(b.stored - fee);
        if (amt > 0) { this.payout(b, amt, 'auto:', true); this.logHist(b, amt); b.stored = 0; }
      }
    },
    accrueAll() { const now = L.Clock.now(); S().businesses.forEach((b) => this.accrue(b, now)); this.accrueHoldings(now); },
    logHist(b, amt) { const k = L.Clock.today(); b.hist = b.hist || {}; b.hist[k] = Math.round((b.hist[k] || 0) + amt); const ks = Object.keys(b.hist).sort(); while (ks.length > 14) delete b.hist[ks.shift()]; },
    collect(id) {
      const b = this.get(id); if (!b) return 0;
      this.accrue(b);
      const amt = Math.floor(b.stored);
      if (amt < 1) return 0;
      b.stored -= amt;
      this.payout(b, amt, 'collect:');
      this.logHist(b, amt);
      L.Events.emit('collect', { id, amt });
      return amt;
    },
    collectAll() {
      let sum = 0;
      S().businesses.forEach((b) => { sum += this.collect(b.id); });
      S().holdings.forEach((h) => { sum += this.collectHolding(h.id); });
      return sum;
    },
    readyMap() {
      const m = {};
      S().businesses.forEach((b) => { const st = this.stats(b); if (b.stored >= Math.max(5, st.cap * 0.08)) m[b.id] = Math.min(1, b.stored / Math.max(1, st.cap)); });
      return m;
    },
    totalPerHour() {
      let s = 0; S().businesses.forEach((b) => { const st = this.stats(b); s += st.budget ? st.own * R.polSalary : st.own; });
      S().holdings.forEach((h) => { s += this.holdingRate(h); });
      return s;
    },
    /* --- stakes in NPC enterprises (co-ownership, profit distribution) --- */
    holdingRate(h) {
      const nb = L.NPC.biz(h.bizId); if (!nb) return 0;
      const d = this.def(nb.type), e = this.emp();
      let m = (h.boost || 1) * L.CharSys.perk('dividendMult', 1) * (1 + L.Orgs.perk('dividend')) * (1 + this.mods().div);
      if (this.spec() === 'financier') m *= 1 + Math.min(0.25, Math.floor(e.earned.rating / 100) * 0.01) + 0.05 * this.mine().filter((b) => this.def(b.type).spec === 'financier').length;
      if (d && this.initActive(d.spec)) m *= 1.15;
      return nb.netH * h.share / 100 * m;
    },
    accrueHoldings(now) {
      S().holdings.forEach((h) => {
        const dtH = Math.max(0, (now - (h.lastCalc || now)) / 3600000); h.lastCalc = now;
        h.stored = Math.min(this.holdingRate(h) * 12, (h.stored || 0) + this.holdingRate(h) * dtH);
      });
    },
    collectHolding(id) {
      const h = S().holdings.find((x) => x.id === id); if (!h) return 0;
      const amt = Math.floor(h.stored || 0); if (amt < 1) return 0;
      h.stored -= amt; L.Tx.apply({ capital: amt }, { reason: 'dividend:' + h.bizId }); return amt;
    },
    /** stakes are possible in commercial enterprises; political organizations cooperate through agreements instead */
    stakeable(nb) { const d = nb && this.def(nb.type); return !!(d && !d.budget); },
    addHolding(npcId, bizId, share, cost, boost) {
      const nb = L.NPC.biz(bizId);
      if (nb && !this.stakeable(nb)) return { ok: false, error: 'civic' };
      const ex = S().holdings.find((h) => h.bizId === bizId);
      const sold = L.NPC.soldShare(bizId);
      if (sold + share > R.maxNpcStake) return { ok: false, error: 'stake_limit' };
      if (ex) { ex.share += share; ex.cost += cost; ex.boost = Math.max(ex.boost || 1, boost || 1); }
      else S().holdings.push({ id: U.uid('h'), npcId, bizId, share, cost, boost: boost || 1, lastCalc: L.Clock.now(), stored: 0 });
      L.NPC.addSold(bizId, share);
      return { ok: true };
    },
    /* --- selling own share (not for political organizations or legacy assets) --- */
    sellShare(id, pct, price, npcId) {
      const b = this.get(id); if (!b) return { ok: false };
      if (this.def(b.type).budget) return { ok: false, error: 'civic' };
      pct = Math.round(pct);
      if (pct <= 0 || b.share - pct < R.minOwnShare) return { ok: false, error: 'min_share' };
      this.accrue(b);
      b.share -= pct;
      const p = b.partners.find((x) => x.npcId === npcId);
      if (p) p.share += pct; else b.partners.push({ npcId, share: pct });
      L.Tx.apply({ capital: Math.round(price), prestige: 1 }, { reason: 'sellshare:' + id });
      S().listings = S().listings.filter((l) => !(l.bizId === id && l.pct > b.share - R.minOwnShare));
      return { ok: true };
    },
    listShare(id, pct, price) {
      const b = this.get(id); if (!b) return { ok: false };
      if (this.def(b.type).budget) return { ok: false, error: 'civic' };
      if (b.share - pct < R.minOwnShare || pct < 5) return { ok: false, error: 'min_share' };
      const fair = this.valuation(b) * pct / 100;
      if (price < fair * 0.6 || price > fair * 1.4) return { ok: false, error: 'price_range' };
      S().listings = S().listings.filter((l) => l.bizId !== id);
      S().listings.push({ id: U.uid('l'), bizId: id, pct, price: Math.round(price), fair: Math.round(fair), ts: L.Clock.now() });
      L.SaveSystem.saveSoon(); L.Events.emit('state');
      return { ok: true };
    },
    unlist(lid) { S().listings = S().listings.filter((l) => l.id !== lid); L.SaveSystem.saveSoon(); L.Events.emit('state'); },
    /* --- legacy assets (Alpha 2.x enterprises of old saves): keep earning, can be sold to the city at full valuation --- */
    sellLegacy(id) {
      const b = this.get(id); if (!b || !this.isLegacy(b)) return { ok: false };
      this.collect(id);
      const v = Math.round(this.valuation(b) * b.share / 100);
      const r = L.Tx.apply({ capital: v, xp: 10 }, { reason: 'legacy_sale:' + id, key: 'legacy_sale:' + id + ':' + b.bought });
      if (!r.ok) return r;
      S().businesses = S().businesses.filter((x) => x !== b);
      S().listings = S().listings.filter((l) => l.bizId !== id);
      L.Events.emit('biz', { type: b.type, action: 'sell' });
      return { ok: true, amount: v };
    },
    /* --- politician: organization budget, public initiatives, diplomatic agreements --- */
    contribute(amt) {
      amt = Math.floor(amt);
      if (!(amt > 0)) return { ok: false };
      const r = L.Tx.apply({ capital: -amt }, { reason: 'budget_contrib' }); if (!r.ok) return r;
      this.emp().polBudget += amt; this.log('budget_contrib', amt);
      return { ok: true };
    },
    initActive(spec) { const e = this.emp(), now = L.Clock.now(); return D.INITIATIVES.some((x) => x.target === spec && (e.inits[x.id] || 0) > now); },
    canInit(id) {
      const it = D.INITIATIVES.find((x) => x.id === id), e = this.emp();
      if (!it) return { ok: false };
      if (this.spec() !== 'politician' || !this.mine().some((b) => this.def(b.type).spec === 'politician')) return { ok: false, error: 'need_org' };
      if ((e.inits[id] || 0) > L.Clock.now()) return { ok: false, error: 'active' };
      if (e.polBudget < it.cost) return { ok: false, error: 'budget' };
      return { ok: true };
    },
    launchInit(id) {
      const c = this.canInit(id); if (!c.ok) return c;
      const it = D.INITIATIVES.find((x) => x.id === id), e = this.emp();
      const r = this.pay('budget', it.cost, { xp: 20, prestige: it.prestige }, { reason: 'init:' + id }); if (!r.ok) return r;
      e.inits[id] = L.Clock.now() + it.hours * 3600000; e.initCount++;
      e.pts.support += it.res; e.earned.support += it.res;
      L.NPC.all().filter((n) => n.spec === it.target).forEach((n) => L.NPC.rel(n.id, it.rel));
      L.Events.emit('biz', { type: 'init', action: id });
      return { ok: true };
    },
    allianceMax() { return this.spec() === 'politician' ? 5 : 3; },
    /* --- syndicate: favour (spend influence → relationship with an NPC, once a day per person) --- */
    favour(npcId) {
      const e = this.emp(), day = L.Clock.today();
      if (this.spec() !== 'syndicate') return { ok: false, error: 'spec' };
      if (e.favours[npcId] === day) return { ok: false, error: 'today' };
      if (e.pts.influence < R.favourCost) return { ok: false, error: 'res' };
      e.pts.influence -= R.favourCost; e.favours[npcId] = day;
      L.NPC.rel(npcId, R.favourRel); L.NPC.log(npcId, 'log_favour');
      L.Events.emit('state'); L.SaveSystem.saveSoon();
      return { ok: true };
    },
    /* --- innovator: technologies --- */
    canTech(id) {
      const tc = D.TECHS.find((x) => x.id === id), e = this.emp();
      if (!tc) return { ok: false };
      if (e.techs.includes(id)) return { ok: false, error: 'have' };
      if (tc.need && !this.owned(tc.need)) return { ok: false, error: 'need', need: tc.need };
      if (e.pts.research < tc.cost) return { ok: false, error: 'res' };
      return { ok: true };
    },
    research(id) {
      const c = this.canTech(id); if (!c.ok) return c;
      const tc = D.TECHS.find((x) => x.id === id), e = this.emp();
      e.pts.research -= tc.cost; e.techs.push(id);
      L.Tx.apply({ xp: 25, prestige: 3 }, { reason: 'tech:' + id, key: 'tech:' + id });
      L.Events.emit('biz', { type: 'tech', action: id });
      return { ok: true };
    },
    /* --- city model for the 3D/2D renderers: four plots of the player's path + five enterprises of other paths --- */
    cityNpc() {
      const me = this.spec(), all = [];
      L.NPC.all().forEach((n) => n.biz.forEach((b) => { const d = this.def(b.type); if (d && d.spec !== me && d.tier <= 3 && L.World.fits2(b.type)) all.push({ n, b, d }); }));
      const held = new Set(S().holdings.map((h) => h.bizId));
      const score = (x) => (held.has(x.b.id) ? 1e7 : 0) + x.d.tier * 1e5 + x.b.valuation / 10;
      const pick = [];
      D.PATH_ORDER.filter((k) => k !== me).forEach((k) => { const c = all.filter((x) => x.d.spec === k).sort((a, b) => score(b) - score(a))[0]; if (c) pick.push(c); });
      const rest = all.filter((x) => !pick.includes(x)).sort((a, b) => score(b) - score(a));
      while (pick.length < 5 && rest.length) { const c = rest.shift(); if (!pick.some((p) => p.b.type === c.b.type)) pick.push(c); }
      return pick.slice(0, 5);
    },
    worldModel() {
      const s = S();
      const res = D.RESIDENCES.find((r) => r.id === s.property.residence) || D.RESIDENCES[0];
      const slots = {};
      this.chain().forEach((t, i) => {
        const b = this.owned(t), rq = b ? null : this.reqCheck(t);
        const prevOk = i === 0 || !!this.owned(this.chain()[i - 1]);
        slots['p' + (i + 1)] = b ? { type: t, state: 'owned', level: b.level } : { type: t, state: prevOk && this.unlocked(t) ? 'lot' : 'locked', ok: !!(rq && rq.ok) };
      });
      this.cityNpc().forEach((x, i) => { const h = s.holdings.find((q) => q.bizId === x.b.id); slots['n' + (i + 1)] = { type: x.b.type, state: 'npc', level: x.b.level, bizId: x.b.id, owner: x.n.id, stake: h ? h.share : 0 }; });
      return { country: s.char.country, spec: this.spec(), residence: s.meta.previewTier != null ? s.meta.previewTier : res.tier, car: s.property.car, slots, ready: this.readyMap() };
    }
  };

  /* ================= Property ================= */
  L.Prop = {
    all() { return { res: D.RESIDENCES, cars: D.CARS, items: D.ITEMS }; },
    find(id) { return D.RESIDENCES.find((x) => x.id === id) || D.CARS.find((x) => x.id === id) || D.ITEMS.find((x) => x.id === id); },
    owns(id) { return S().property.owned.includes(id); },
    canBuy(id) {
      const it = this.find(id); if (!it) return { ok: false };
      if (this.owns(id)) return { ok: false, error: 'already' };
      if (S().level < it.lvl && !S().meta.unlockAll) return { ok: false, error: 'level', lvl: it.lvl };
      if (S().capital < it.price) return { ok: false, error: 'funds' };
      return { ok: true };
    },
    buy(id) {
      const it = this.find(id); const c = this.canBuy(id); if (!c.ok) return c;
      let pr = it.prestige * (1 + L.Orgs.perk('prestige'));
      if (S().char.country === 'fr' && it.group === 'clothes') pr *= 1.2;
      const r = L.Tx.apply({ capital: -it.price, prestige: Math.round(pr), xp: 20 + Math.round(it.price / 800) }, { reason: 'prop:' + id, key: 'prop:' + id });
      if (!r.ok) return r;
      S().property.owned.push(id);
      if (id.startsWith('res')) S().property.residence = id;
      if (id.startsWith('car')) S().property.car = id;
      L.Events.emit('prop', { id });
      notify('n_propBought', { name: tr(it.name) }, 'good');
      return { ok: true };
    },
    setResidence(id) { if (this.owns(id)) { S().property.residence = id; L.Events.emit('prop', { id }); L.SaveSystem.saveSoon(); } },
    setCar(id) { if (id === null || this.owns(id)) { S().property.car = id; L.Events.emit('prop', { id }); L.SaveSystem.saveSoon(); } },
    watchColor() { const o = S().property.owned; return o.includes('wa3') ? '#E8D3A0' : o.includes('wa2') ? '#C5A36A' : o.includes('wa1') ? '#B8BEC4' : null; },
    outfitUnlocked(idx, gender) {
      const o = L.Char.OUTFITS[gender][idx]; if (!o) return false;
      if (o.premium) return L.Sub.has('premium');
      if (o.lock) return this.owns(o.lock);
      return true;
    },
    tier() { const r = D.RESIDENCES.find((x) => x.id === S().property.residence); return r ? r.tier : 0; }
  };

  /* ================= NPC & Social ================= */
  L.NPC = (function () {
    let roster = null;
    function build() {
      roster = D.NPCS.map((row, i) => {
        const [name, gender, country, spec, arch] = row;
        const seed = U.hash(name);
        const r = U.mulberry(seed);
        const tierRoll = i % 6;
        const level = tierRoll < 2 ? 2 + Math.floor(r() * 5) : tierRoll < 5 ? 8 + Math.floor(r() * 12) : 22 + Math.floor(r() * 18);
        const prestige = Math.round(Math.pow(level, 1.75) * (6 + r() * 4));
        const capital = Math.round(Math.pow(level, 2.1) * (500 + r() * 600) / 10) * 10;
        // Alpha 3.0: an NPC runs enterprises of its own specialization path (highest tier by its level, then the tiers below)
        const path = D.PATHS[spec] || D.PATHS.entrepreneur;
        const maxTier = level < 6 ? 1 : level < 14 ? 2 : level < 24 ? 3 : 4;
        const nBiz = Math.min(maxTier, 1 + Math.floor(level / 12), 3);
        const biz = [];
        for (let k = 0; k < nBiz; k++) {
          const type = path.chain[maxTier - 1 - k];
          const d = D.BUSINESS[type];
          const bl = U.clamp(1 + Math.floor(r() * Math.min(5, level / 5 + 1)), 1, 5);
          const netH = Math.round((d.inc * (1 + 0.35 * (bl - 1)) * 1.1 - d.exp * (1 + 0.25 * (bl - 1))) * (0.85 + r() * 0.3));
          const valuation = Math.round(d.cost * (1 + 0.45 * (bl - 1)) * (0.95 + r() * 0.2) + netH * 30);
          const names = D.NPC_BIZ_NAMES[type];
          biz.push({ id: 'nb_' + i + '_' + type, owner: 'npc' + i, type, level: bl, netH: Math.max(5, netH), valuation, name: names[(seed + k) % names.length] });
        }
        let app = L.Char.generate(seed, gender, level);
        if (L.Chars) app = L.Chars.dressNpc(app, { seed, spec, country, level });   // Alpha 2.1: catalog outfit by specialization / country, deterministic
        const interest = Object.keys(D.INTERESTS)[seed % 5];
        return { id: 'npc' + i, name, gender, country, spec, arch, level, prestige, capital, biz, app, interest, reliability: 45 + Math.floor(r() * 50), trait: D.NPC_TRAITS[seed % D.NPC_TRAITS.length], seed, activity: Math.round(8 + r() * 22) };
      });
    }
    return {
      all() { if (!roster) build(); return roster.map((n) => this.withState(n)); },
      get(id) { if (!roster) build(); const n = roster.find((x) => x.id === id); return n ? this.withState(n) : null; },
      withState(n) {
        const st = (S() && S().social.npc[n.id]) || {};
        const days = st.days || 0;
        return Object.assign({}, n, { rel: st.rel || 0, capital: Math.round(n.capital * (1 + days * 0.01)), prestige: Math.round(n.prestige + days * n.level * 0.08), status: this.status(n) });
      },
      state(id) { const s = S().social.npc; return s[id] || (s[id] = { rel: 0, sold: {}, days: 0 }); },
      /** roster entry without per-save state (used by the save migration before the state is live) */
      raw(id) { if (!roster) build(); return roster.find((x) => x.id === id) || null; },
      biz(bizId) { if (!roster) build(); for (const n of roster) { const b = n.biz.find((x) => x.id === bizId); if (b) return b; } return null; },
      ownerOfType(type) { if (!roster) build(); return roster.find((n) => n.biz.some((b) => b.type === type)); },
      soldShare(bizId) { const b = this.biz(bizId); if (!b) return 0; const st = this.state(b.owner); return (st.sold && st.sold[bizId]) || 0; },
      addSold(bizId, pct) { const b = this.biz(bizId); const st = this.state(b.owner); st.sold = st.sold || {}; st.sold[bizId] = (st.sold[bizId] || 0) + pct; },
      status(n) {
        const slot = Math.floor(L.Clock.now() / (1000 * 60 * 20)); // changes every 20 min
        const r = U.mulberry(n.seed + slot)();
        if (r < 0.38) return 'online';
        if (r < 0.52) return 'nego';
        if (n.level >= 10 && r < 0.8) return 'managed';
        return 'offline';
      },
      rel(id, d) { const st = this.state(id); st.rel = U.clamp((st.rel || 0) + d, -100, 100); return st.rel; },
      log(id, key, params) {
        const n = this.get(id);
        S().social.interactions.unshift({ ts: L.Clock.now(), npcId: id, ru: L.t(key, Object.assign({ name: n ? n.name : '' }, params), 'ru'), en: L.t(key, Object.assign({ name: n ? n.name : '' }, params), 'en') });
        if (S().social.interactions.length > 120) S().social.interactions.length = 120;
      },
      addContact(id) {
        if (S().social.contacts.includes(id)) return { ok: false, error: 'already' };
        S().social.contacts.push(id); this.rel(id, 5); this.log(id, 'log_contact');
        L.Tx.apply({ xp: 5 }, { reason: 'contact', key: 'contact:' + id });
        return { ok: true };
      },
      simulateDays(n) {
        if (!roster) build();
        roster.forEach((x) => { const st = this.state(x.id); st.days = (st.days || 0) + n; });
      },
      board(kind, filter) {
        const s = S();
        const me = { id: 'me', name: s.char.name || 'You', me: true, country: s.char.country, spec: s.char.spec, level: s.level, prestige: s.prestige, capital: Math.round(L.CharSys.netWorth()), activity: L.Activity.activeDays(30), app: s.char };
        let rows = this.all().map((n) => ({ id: n.id, name: n.name, country: n.country, spec: n.spec, level: n.level, prestige: n.prestige, capital: n.capital + n.biz.reduce((a, b) => a + b.valuation, 0), activity: n.activity, app: n.app, status: n.status }));
        rows.push(me);
        if (filter === 'country') rows = rows.filter((r) => r.country === s.char.country);
        if (filter === 'spec') rows = rows.filter((r) => r.spec === s.char.spec);
        const score = (r) => kind === 'capital' ? r.capital : kind === 'prestige' ? r.prestige : kind === 'activity' ? r.activity : Math.round(r.prestige * 10 + r.capital / 100 + r.level * 50);
        rows.forEach((r) => { r.score = score(r); });
        rows.sort((a, b) => b.score - a.score);
        return rows;
      }
    };
  })();

  /* ================= Offers (incoming deals) ================= */
  L.Offers = {
    list() { return S().deals.offers.filter((o) => o.status === 'new' || o.status === 'pending'); },
    get(id) { return S().deals.offers.find((o) => o.id === id); },
    generate(n, opts) {
      opts = opts || {};
      const r = Math.random;
      const npcs = L.NPC.all();
      const made = [];
      const allied = S().alliances || [];
      const busy = new Set(S().deals.offers.filter((x) => x.status === 'new' || x.status === 'pending').map((x) => x.npcId));
      const canAlly = (id) => allied.length < L.Biz.allianceMax() && !allied.includes(id);
      for (let i = 0; i < n; i++) {
        const pool = npcs.filter((x) => !busy.has(x.id));
        if (!pool.length) break;
        const npc = pool[Math.floor(r() * pool.length)];
        busy.add(npc.id);
        const types = [];
        const sellable = S().businesses.filter((b) => !L.Biz.def(b.type).budget);
        if (sellable.length) types.push('buy_from_player', 'contract', 'contract');
        if (S().listings.length) types.push('buy_listing', 'buy_listing');
        types.push('sell_to_player');
        if (canAlly(npc.id)) types.push('alliance');
        let type = opts.type || types[Math.floor(r() * types.length)];
        let o = { id: U.uid('o'), npcId: npc.id, ts: L.Clock.now(), expires: L.Clock.now() + 48 * 3600000, status: 'new', type };
        if (type === 'buy_from_player' || type === 'buy_listing') {
          let b, pct;
          if (type === 'buy_listing' && S().listings.length) { const l = S().listings[Math.floor(r() * S().listings.length)]; b = L.Biz.get(l.bizId); pct = l.pct; o.listing = l.id; }
          else { b = sellable[Math.floor(r() * sellable.length)]; pct = [5, 10, 15][Math.floor(r() * 3)]; }
          if (!b || b.share - pct < R.minOwnShare) { type = 'contract'; o.type = 'contract'; }
          else {
            o.bizId = b.id; o.share = pct;
            o.fair = Math.round(L.Biz.valuation(b) * pct / 100);
            o.price = Math.round(o.fair * (0.82 + r() * 0.3) / 10) * 10;
            o.type = 'buy_from_player';
          }
        }
        if (o.type === 'sell_to_player') {
          const sb = npc.biz.filter((x) => L.Biz.stakeable(x)), nb = sb[Math.floor(r() * sb.length)];
          const pct = [5, 10, 15, 20][Math.floor(r() * 4)];
          if (!nb || L.NPC.soldShare(nb.id) + pct > R.maxNpcStake) { o.type = 'alliance'; }
          else { o.bizId = nb.id; o.share = pct; o.fair = Math.round(nb.valuation * pct / 100); o.price = Math.round(o.fair * (0.9 + r() * 0.32) / 10) * 10; }
        }
        if (o.type === 'contract') {
          const b = sellable[Math.floor(r() * sellable.length)];
          if (!b) { o.type = 'alliance'; }
          else { const st = L.Biz.stats(b); o.bizId = b.id; o.price = Math.round(Math.max(150, st.net * (6 + r() * 10)) / 10) * 10; o.fair = o.price; }
        }
        if (o.type === 'alliance' && !canAlly(npc.id)) { if (sellable.length) { const b = sellable[0]; const st = L.Biz.stats(b); o.type = 'contract'; o.bizId = b.id; o.price = Math.round(Math.max(150, st.net * 8) / 10) * 10; o.fair = o.price; } else continue; }
        if (o.type === 'alliance') { o.price = 0; o.fair = 0; }
        o.risk = U.clamp(Math.round(100 - npc.reliability + (o.share || 0) * 0.6 + (r() * 10 - 5)), 5, 95);
        S().deals.offers.unshift(o); made.push(o);
      }
      S().deals.offers = S().deals.offers.slice(0, 40);
      if (made.length) { notify('n_offers', { n: made.length }, 'mail'); L.Events.emit('offers', made); }
      L.SaveSystem.saveSoon();
      return made;
    },
    describe(o) {
      const npc = L.NPC.get(o.npcId);
      const nm = npc ? npc.name : '?';
      if (o.type === 'buy_from_player') { const b = L.Biz.get(o.bizId); return L.t('of_buy', { name: nm, pct: o.share, biz: b ? tr(L.Biz.def(b.type).name) : '', price: U.fmtMoney(o.price) }); }
      if (o.type === 'sell_to_player') { const nb = L.NPC.biz(o.bizId); return L.t('of_sell', { name: nm, pct: o.share, biz: nb ? nb.name : '', price: U.fmtMoney(o.price) }); }
      if (o.type === 'contract') { const b = L.Biz.get(o.bizId); return L.t('of_contract', { name: nm, biz: b ? tr(L.Biz.def(b.type).name) : '', price: U.fmtMoney(o.price) }); }
      return L.t('of_alliance', { name: nm });
    },
    execute(id, price, via) {
      const o = this.get(id); if (!o || (o.status !== 'new' && o.status !== 'pending')) return { ok: false, error: 'gone' };
      if (S().deals.done['offer:' + id]) return { ok: false, error: 'duplicate' };
      price = price == null ? o.price : price;
      let res = { ok: true };
      if (o.type === 'buy_from_player') res = L.Biz.sellShare(o.bizId, o.share, price, o.npcId);
      else if (o.type === 'sell_to_player') {
        if (S().capital < price) return { ok: false, error: 'funds' };
        const h = L.Biz.addHolding(o.npcId, o.bizId, o.share, price, 1);
        if (!h.ok) return h;
        L.Tx.apply({ capital: -price, xp: 20, prestige: 2 }, { reason: 'stake:' + o.bizId });
      } else if (o.type === 'contract') {
        L.Tx.apply({ capital: price, xp: 15, prestige: 2 }, { reason: 'contract' });
        const b = L.Biz.get(o.bizId); if (b) b.rep = Math.min(100, (b.rep || 50) + 3);
      } else if (o.type === 'alliance') {
        S().alliances = S().alliances || [];
        const fresh = S().alliances.length < L.Biz.allianceMax() && !S().alliances.includes(o.npcId);
        if (fresh) S().alliances.push(o.npcId);
        if (!S().social.contacts.includes(o.npcId)) S().social.contacts.push(o.npcId);
        if (fresh) L.Tx.apply({ prestige: 6, xp: 30 }, { reason: 'alliance', key: 'alliance:' + o.npcId });
      }
      if (!res.ok) return res;
      o.status = 'done'; o.final = price; o.via = via || 'player';
      S().deals.done['offer:' + id] = true;
      L.NPC.rel(o.npcId, 8);
      L.NPC.log(o.npcId, 'log_deal', { what: this.describe(o) });
      L.Events.emit('state'); L.SaveSystem.saveSoon();
      return { ok: true };
    },
    reject(id, via) {
      const o = this.get(id); if (!o) return;
      o.status = 'rejected'; o.via = via || 'player';
      L.NPC.rel(o.npcId, -2);
      L.SaveSystem.saveSoon(); L.Events.emit('state');
    },
    expire() {
      const now = L.Clock.now();
      S().deals.offers.forEach((o) => { if ((o.status === 'new' || o.status === 'pending') && o.expires < now) o.status = 'expired'; });
    }
  };

  /* ================= AssistantSystem (rule-based manager) ================= */
  L.Assistant = {
    STRATS: {
      conservative: { buy: 0.95, sell: 1.06, risk: -15, alliance: true, contract: true, name: { ru: 'Консервативная', en: 'Conservative' } },
      balanced: { buy: 1.0, sell: 1.0, risk: 0, alliance: true, contract: true, name: { ru: 'Сбалансированная', en: 'Balanced' } },
      ambitious: { buy: 1.08, sell: 1.1, risk: 15, alliance: true, contract: true, name: { ru: 'Амбициозная', en: 'Ambitious' } },
      profit: { buy: 0.92, sell: 0.98, risk: 5, alliance: false, contract: true, name: { ru: 'На прибыль', en: 'Profit-first' } },
      longterm: { buy: 1.03, sell: 1.2, risk: -5, alliance: true, contract: true, name: { ru: 'Долгосрочная', en: 'Long-term' } }
    },
    cfg() { return S().assistant; },
    evaluate(o) {
      const c = this.cfg(), s = this.STRATS[c.strategy] || this.STRATS.balanced;
      const npc = L.NPC.get(o.npcId);
      const riskTol = U.clamp(c.risk + s.risk, 0, 100);
      const cat = o.type === 'buy_from_player' ? 'sell' : o.type === 'sell_to_player' ? 'buy' : o.type;
      const res = (action, key, extra) => Object.assign({ action, key, params: { name: npc ? npc.name : '', risk: o.risk, tol: riskTol } }, extra || {});
      if (!c.cats[cat]) return res('escalate', 'as_cat');
      if (o.risk > riskTol + 15) return res('reject', 'as_risk');
      if (o.type === 'alliance') return s.alliance ? (o.risk > riskTol ? res('escalate', 'as_riskEsc') : res('accept', 'as_alliance')) : res('reject', 'as_noAlliance');
      if (o.type === 'contract') return o.risk > riskTol ? res('escalate', 'as_riskEsc') : res('accept', 'as_contract');
      if (o.type === 'sell_to_player') {
        if (o.price > c.maxDeal) return res('escalate', 'as_overMax', { params: { max: U.fmtMoney(c.maxDeal) } });
        if (c.confirmBig && o.price > c.bigThreshold) return res('escalate', 'as_big');
        if (S().capital < o.price) return res('reject', 'as_funds');
        const lim = o.fair * s.buy;
        if (o.price <= lim) return o.risk > riskTol ? res('escalate', 'as_riskEsc') : res('accept', 'as_goodBuy');
        if (c.allowCounter && o.price <= lim * 1.15) return res('counter', 'as_counterBuy', { counter: Math.round(lim / 10) * 10 });
        return res('reject', 'as_expensive');
      }
      if (o.type === 'buy_from_player') {
        const minPrice = o.fair * Math.max(c.minSellPct / 100, s.sell);
        if (c.confirmBig && o.price > c.bigThreshold) return res('escalate', 'as_big');
        if (o.price >= minPrice) return res('accept', 'as_goodSell');
        if (c.allowCounter && o.price >= minPrice * 0.88) return res('counter', 'as_counterSell', { counter: Math.round(minPrice / 10) * 10 });
        return res('reject', 'as_cheap');
      }
      return res('escalate', 'as_unknown');
    },
    act(o) {
      const ev = this.evaluate(o);
      const npc = L.NPC.get(o.npcId);
      let outcome = ev.action;
      if (ev.action === 'accept') { const r = L.Offers.execute(o.id, o.price, 'assistant'); if (!r.ok) { outcome = 'escalate'; ev.key = 'as_failed'; o.status = 'pending'; } }
      else if (ev.action === 'reject') L.Offers.reject(o.id, 'assistant');
      else if (ev.action === 'escalate') o.status = 'pending';
      else if (ev.action === 'counter') {
        // NPC responds deterministically to the counter based on archetype flexibility
        const A = D.ARCHETYPES[npc.arch];
        const gap = Math.abs(ev.counter - o.price) / Math.max(1, o.fair);
        const willing = gap <= 0.06 + A.concede * 0.4 + (L.NPC.state(o.npcId).rel || 0) / 500;
        if (willing) { const r = L.Offers.execute(o.id, ev.counter, 'assistant'); outcome = r.ok ? 'counter_ok' : 'escalate'; if (!r.ok) o.status = 'pending'; }
        else { L.Offers.reject(o.id, 'assistant'); outcome = 'counter_no'; }
      }
      const entry = { ts: L.Clock.now(), offerId: o.id, desc: { ru: L.Offers.describeLang(o, 'ru'), en: L.Offers.describeLang(o, 'en') }, outcome, ru: L.t(ev.key, ev.params, 'ru'), en: L.t(ev.key, ev.params, 'en'), counter: ev.counter };
      S().assistant.log.unshift(entry);
      if (S().assistant.log.length > 80) S().assistant.log.length = 80;
      return entry;
    },
    simulateAbsence() {
      const demo = S().mode === 'demo';
      const last = S().meta.lastAbsenceSim || 0;
      if (!demo && L.Clock.now() - last < 4 * 3600000) return { ok: false, error: 'absence_cooldown', wait: 4 * 3600000 - (L.Clock.now() - last) };
      S().meta.lastAbsenceSim = L.Clock.now();
      if (demo) { S().meta.timeOffset += 8 * 3600000; L.Biz.accrueAll(); }
      const offers = L.Offers.generate(demo ? 5 : 3);
      const entries = offers.map((o) => this.act(o));
      L.SaveSystem.saveSoon(); L.Events.emit('state');
      return { ok: true, entries };
    }
  };
  L.Offers.describeLang = function (o, lang) {
    const prev = S().settings.lang; S().settings.lang = lang;
    const s = this.describe(o); S().settings.lang = prev; return s;
  };

  /* ================= SubscriptionSystem (demo only, no payments) ================= */
  L.Sub = {
    TIERS: ['free', 'plus', 'premium'],
    has(tier) { const i = this.TIERS.indexOf(S().sub), j = this.TIERS.indexOf(tier); return i >= j; },
    set(tier) { if (this.TIERS.includes(tier)) { S().sub = tier; L.SaveSystem.saveSoon(); L.Events.emit('state'); } }
  };

  /* ================= Debts from staged payments ================= */
  L.Debts = {
    process() {
      const s = S(); s.debts = s.debts || [];
      const now = L.Clock.now();
      s.debts.forEach((d) => {
        if (d.due > now || d.left <= 0) return;
        const pay = Math.min(d.left, Math.floor(s.capital));
        if (pay > 0) { L.Tx.apply({ capital: -pay }, { reason: 'installment', silent: true }); d.left -= pay; }
        if (d.left <= 0) notify('n_debtPaid', { amt: U.fmtMoney(d.amount) });
      });
      s.debts = s.debts.filter((d) => d.left > 0);
    },
    total() { return (S().debts || []).reduce((a, d) => a + d.left, 0); }
  };

  /* ================= Perf (auto quality) ================= */
  L.Perf = {
    autoLevel: 'high', frames: 0, acc: 0, fps: 60,
    sample(dt) {
      this.frames++; this.acc += dt;
      if (this.acc >= 2) {
        this.fps = this.frames / this.acc; this.frames = 0; this.acc = 0;
        const prev = this.autoLevel;
        if (this.fps < 28 && this.autoLevel === 'high') this.autoLevel = 'medium';
        else if (this.fps < 24 && this.autoLevel === 'medium') this.autoLevel = 'low';
        else if (this.fps > 56 && this.autoLevel === 'low') this.autoLevel = 'medium';
        if (prev !== this.autoLevel) L.Events.emit('quality');
      }
    }
  };
})();

/* LEGACY — Alpha 3.0 empire UI: the player's specialization path (4 Codex enterprises), path-specific actions
   (organization budget & initiatives, technologies, favours), adapted management panel, cross-path stakes and
   synergies, legacy 2.x assets, the v6 migration notice and the Investor Demo path/country switcher. */
'use strict';
(function () {
  const U = L.util, D = L.D, UI = L.UI;
  const t = (k, p) => L.t(k, p), tr = (o) => L.tr(o), ic = (n, c, s) => L.icon(n, c, s);
  const money = (v, short) => U.fmtMoney(v, short);
  const S = () => L.S;
  const E = UI.empire = {};
  const preview = (id) => (L.Bld ? L.Bld.preview(id) : L.World.thumb(id, 1, S().char.country, 'owned', 84));
  const resName = (r) => tr(D.RES[r].name);
  const specName = (k) => tr(D.SPECS[k].name);
  const n0 = (v) => U.fmtNum(Math.floor(v));
  const stars = (lv) => '<div class="stars">' + '★'.repeat(lv) + '<span>' + '★'.repeat(5 - lv) + '</span></div>';

  function achLabel(x) {
    if (x.k === 'prev') return t('ach_prev', { biz: tr(L.Biz.def(x.biz).name) });
    if (x.k === 'res') return t('ach_res', { res: resName(x.res) });
    return t('ach_' + x.k);
  }
  E.achLabel = achLabel;
  function chips(rq) {
    const c = (ok, inner, col) => '<span class="rq-chip ' + (ok ? 'ok' : 'no') + '"' + (col ? ' style="--c:' + col + '"' : '') + '>' + inner + '</span>';
    return c(rq.level.ok, t('lvlShort') + ' ' + rq.level.have + '/' + rq.level.need) +
      rq.stats.map((x) => c(x.ok, ic(D.STATS[x.k].icon, '', 11) + x.have + '/' + x.need, D.STATS[x.k].color)).join('') +
      rq.ach.map((x) => c(x.ok, ic(x.k === 'prev' ? 'up' : x.k === 'res' ? D.RES[x.res].icon : 'target', '', 11) + n0(x.have) + '/' + n0(x.need))).join('');
  }

  /* ---------------- path header ---------------- */
  E.header = function () {
    const spec = L.Biz.spec(), P = L.Biz.path(), e = L.Biz.emp(), sp = D.SPECS[spec];
    const rate = L.Biz.mine().reduce((a, b) => { const st = L.Biz.stats(b); return a + (st.res === P.res ? st.pts : 0); }, 0);
    let bonus = '';
    const ownSpec = L.Biz.mine().filter((b) => L.Biz.def(b.type).spec === spec);
    if (ownSpec.length) {
      const pm = Math.round((L.Biz.pathMult(L.Biz.def(ownSpec[0].type)) - 1) * 100);
      const fp = Math.min(25, Math.floor(e.earned.rating / 100)) + 5 * ownSpec.length;
      if (spec === 'entrepreneur' && pm > 0) bonus = t('clientsBonus', { p: pm });
      else if (spec === 'syndicate' && pm > 0) bonus = t('networkBonus', { p: pm });
      else if (spec === 'financier' && fp > 0) bonus = t('ratingBonus', { p: fp });
      else if (spec === 'politician' && pm > 0) bonus = t('supportBonus', { p: pm });
    }
    return '<div class="card path-head" style="--pc:' + sp.color + '"><div class="ph-top">' + ic(sp.icon, '', 26) + '<div><small>' + t('pathTitle') + '</small><b>' + specName(spec) + '</b><em>' + tr(P.focus) + '</em></div></div>' +
      '<div class="ph-res"><div>' + ic(D.RES[P.res].icon, '', 16) + '<span>' + resName(P.res) + '</span><b>' + n0(e.pts[P.res]) + '</b><small>' + n0(e.earned[P.res]) + ' ' + t('resEarned') + (rate ? ' · +' + rate.toFixed(1) + '/' + t('perHourShort') : '') + '</small></div>' +
      (spec === 'politician' ? '<div>' + ic('podium', '', 16) + '<span>' + t('rqBudget') + '</span><b>' + money(e.polBudget) + '</b><small>' + t('payBudget') + '</small></div>' : '') + '</div>' +
      (bonus ? '<p class="ph-bonus">' + ic('sparkle', '', 13) + t('pathBonus') + ': ' + bonus + '</p>' : '') +
      '<p class="hint">' + tr(D.RES[P.res].use) + '</p></div>';
  };

  /* ---------------- chain of the path (direct management) ---------------- */
  E.bizView = function () {
    const ch = L.Biz.chain();
    let html = E.header() + '<div class="sec-t">' + ic('empire', '', 16) + t('directMgmt') + '</div><div class="chain">';
    const goal = L.Biz.nextGoal();
    ch.forEach((k, i) => {
      const d = L.Biz.def(k), b = L.Biz.owned(k);
      if (b) {
        const st = L.Biz.stats(b);
        html += '<div class="biz owned"><div class="biz-img"><img alt="" src="' + preview(k) + '"><span class="tier-tag">' + t('tierTag', { n: i + 1 }) + '</span></div><div class="biz-b"><div class="biz-n">' + tr(d.name) + '</div>' + stars(b.level) +
          '<div class="biz-m"><span>' + money(st.budget ? st.own * D.BIZ_RULES.polSalary : st.own) + t('perHour') + '</span><span>' + ic('staff', '', 13) + b.staff + '/' + st.staffMax + '</span>' + (st.res ? '<span>' + ic(D.RES[st.res].icon, '', 12) + '+' + st.pts.toFixed(1) + '/' + t('perHourShort') + '</span>' : '') + (b.manager ? '<span class="badge mg">' + t('managerShort') + '</span>' : '') + '</div>' + UI.bar(b.stored || 0, st.cap, 'gold') + '</div>' +
          '<div class="biz-a"><button class="btn gold sm" data-act="collect" data-id="' + b.id + '">' + money(b.stored || 0, true) + '</button><button class="btn cream sm" data-act="openBiz" data-id="' + b.id + '"' + (i === 0 ? ' data-tut="manage-first"' : '') + '>' + t('manage') + '</button></div></div>';
      } else {
        const rq = L.Biz.reqCheck(k), prevOk = i === 0 || !!L.Biz.owned(ch[i - 1]);
        const state = rq.ok ? 'avail' : prevOk && rq.level.ok ? 'next' : 'locked';
        const mod = D.COUNTRIES[S().char.country].mods[d.cat];
        html += '<div class="biz ' + (rq.ok ? 'avail' : 'locked') + (goal && goal.type === k ? ' goal' : '') + '"><div class="biz-img"><img alt="" src="' + preview(k) + '"><span class="tier-tag">' + t('tierTag', { n: i + 1 }) + '</span></div><div class="biz-b"><div class="biz-n">' + tr(d.name) +
          (mod ? ' <span class="badge cty">+' + Math.round((mod - 1) * 100) + '%</span>' : '') + '</div><div class="biz-m"><span class="st-' + state + '">' + t(state === 'avail' ? 'stAvail' : state === 'next' ? 'stNext' : 'stLocked') + '</span><span>≈' + money((d.inc - d.exp) * 0.85) + t('perHour') + '</span><span>' + ic('staff', '', 13) + d.staff + '</span></div>' +
          '<div class="biz-m rq-chips">' + chips(rq) + '</div></div>' +
          '<div class="biz-a">' + (rq.ok ? '<button class="btn gold sm" data-act="buyBiz" data-id="' + k + '"' + (i === 0 ? ' data-tut="buy-first"' : '') + '>' + money(d.cost, true) + '</button>'
            : '<button class="btn cream sm" data-act="bizReq" data-id="' + k + '"' + (i === 0 ? ' data-tut="buy-first"' : '') + '>' + ic('lock', '', 13) + money(d.cost, true) + '</button>') + '</div></div>';
      }
    });
    html += '</div>' + E.pathActions() + E.legacyView();
    return html;
  };

  /* ---------------- specialization-specific actions ---------------- */
  E.pathActions = function () {
    const spec = L.Biz.spec(), e = L.Biz.emp(), now = L.Clock.now();
    if (spec === 'politician') {
      const al = (S().alliances || []).map((id) => L.NPC.get(id)).filter(Boolean);
      return '<div class="card"><div class="card-h">' + ic('podium', '', 18) + t('budgetTitle') + '<b class="gold ml">' + money(e.polBudget) + '</b></div><p class="hint">' + t('budgetNote', { p: Math.round(D.BIZ_RULES.polSalary * 100) }) + '</p>' +
        '<div class="row gap">' + [500, 2000, 10000].map((v) => '<button class="btn cream sm" data-act="polContrib" data-v="' + v + '"' + (S().capital < v ? ' disabled' : '') + '>' + t('contribute', { v: money(v, true) }) + '</button>').join('') + '</div></div>' +
        '<div class="card"><div class="card-h">' + ic('flag', '', 18) + t('initiatives') + '</div><p class="hint">' + t('initNote', { h: 24, rel: 6, res: '60–120' }) + '</p><div class="list compact">' + D.INITIATIVES.map((it) => {
          const left = (e.inits[it.id] || 0) - now, c = L.Biz.canInit(it.id);
          return '<div class="li"><div class="li-b"><b>' + tr(it.name) + '</b><small>' + t('initFor', { spec: specName(it.target) }) + ' · ' + money(it.cost) + '</small></div>' + (left > 0 ? '<span class="badge on">' + t('initActiveUntil', { h: Math.ceil(left / 3600000) }) + '</span>' : '<button class="btn gold sm" data-act="polInit" data-id="' + it.id + '"' + (c.ok ? '' : ' disabled') + '>' + t('launch') + '</button>') + '</div>';
        }).join('') + '</div></div>' +
        '<div class="card"><div class="card-h">' + ic('handshake', '', 18) + t('agreements') + ' <b class="ml">' + al.length + '/' + L.Biz.allianceMax() + '</b></div><p class="hint">' + t('agreementsNote', { n: L.Biz.allianceMax() }) + '</p>' +
        (al.length ? '<div class="chips">' + al.map((n) => '<span class="chip on">' + U.esc(n.name) + ' · ' + specName(n.spec) + '</span>').join('') + '</div>' : '') + '<button class="btn cream wide mt6" data-act="openNegoHub">' + ic('cards', '', 16) + t('negotiate') + '</button></div>';
    }
    if (spec === 'innovator') {
      return '<div class="card"><div class="card-h">' + ic('bulb', '', 18) + t('techTitle') + '<b class="ml">' + n0(e.pts.research) + ' ' + ic('bulb', '', 12) + '</b></div><div class="list compact">' + D.TECHS.map((tc) => {
        const have = e.techs.includes(tc.id), c = L.Biz.canTech(tc.id);
        return '<div class="li' + (have ? ' done' : '') + '"><div class="li-b"><b>' + tr(tc.name) + '</b><small>' + tr(tc.desc) + '</small></div>' + (have ? '<span class="badge on">' + ic('check', '', 12) + '</span>' : '<button class="btn ' + (c.ok ? 'gold' : 'cream') + ' sm" data-act="innoTech" data-id="' + tc.id + '"' + (c.ok ? '' : ' disabled') + '>' + n0(tc.cost) + ' ' + ic('bulb', '', 12) + '</button>') + '</div>';
      }).join('') + '</div></div>';
    }
    if (spec === 'syndicate') {
      const day = L.Clock.today(), cs = S().social.contacts.map((id) => L.NPC.get(id)).filter(Boolean).slice(0, 8);
      return '<div class="card"><div class="card-h">' + ic('rose', '', 18) + t('favourTitle') + '<b class="ml">' + n0(e.pts.influence) + ' ' + ic('rose', '', 12) + '</b></div><p class="hint">' + t('favourNote', { c: D.BIZ_RULES.favourCost, r: D.BIZ_RULES.favourRel }) + '</p>' +
        (cs.length ? '<div class="list compact">' + cs.map((n) => '<div class="li"><img class="thumb r" alt="" src="' + L.Char.avatar(n.app, 40) + '"><div class="li-b"><b>' + U.esc(n.name) + '</b><small>' + specName(n.spec) + ' · ' + t('relation') + ' ' + n.rel + '</small></div><button class="btn cream sm" data-act="synFavour" data-id="' + n.id + '"' + (e.favours[n.id] === day || e.pts.influence < D.BIZ_RULES.favourCost ? ' disabled' : '') + '>' + D.BIZ_RULES.favourCost + ' ' + ic('rose', '', 12) + '</button></div>').join('') + '</div>' : UI.empty(t('noContacts'), 'people')) + '</div>';
    }
    if (spec === 'financier') {
      const hs = S().holdings || [], paths = new Set(hs.map((h) => { const nb = L.NPC.biz(h.bizId), d = nb && L.Biz.def(nb.type); return d ? d.spec : null; }).filter(Boolean));
      return '<div class="card"><div class="card-h">' + ic('chart', '', 18) + t('investStakes') + '<b class="ml">' + hs.length + '</b></div><p class="hint">' + t('finStakesNote', { n: hs.length, p: paths.size }) + '</p><button class="btn cream wide" data-act="openMarket">' + ic('market', '', 16) + t('findStakes') + '</button></div>';
    }
    return '';
  };
  E.legacyView = function () {
    const lg = L.Biz.legacy(); if (!lg.length) return '';
    return '<div class="sec-t">' + ic('scroll', '', 16) + t('legacyTitle') + '</div><p class="hint">' + t('legacyNote') + '</p><div class="biz-list">' + lg.map((b) => {
      const st = L.Biz.stats(b), d = L.Biz.def(b.type), v = Math.round(L.Biz.valuation(b) * b.share / 100);
      return '<div class="biz legacy"><div class="biz-b"><div class="biz-n">' + tr(d.name) + '</div>' + stars(b.level) + '<div class="biz-m"><span>' + money(st.own) + t('perHour') + '</span><span>' + b.share + '%</span></div>' + UI.bar(b.stored || 0, st.cap, 'gold') + '</div>' +
        '<div class="biz-a"><button class="btn gold sm" data-act="collect" data-id="' + b.id + '">' + money(b.stored || 0, true) + '</button><button class="btn cream sm" data-act="sellLegacy" data-id="' + b.id + '">' + t('sellToCity', { v: money(v, true) }) + '</button></div></div>';
    }).join('') + '</div>';
  };

  /* ---------------- stakes in other paths + synergies ---------------- */
  E.stakesView = function () {
    const s = S(), me = L.Biz.spec(), syn = L.Biz.synergy();
    let html = '<div class="card"><div class="card-h">' + ic('link', '', 18) + t('synergyTitle') + '</div><p class="hint">' + t('synergyNote') + '</p><div class="syn-grid">' + D.PATH_ORDER.map((k) => {
      const x = syn.find((q) => q.spec === k), own = k === me, sy = D.SYNERGY[k];
      return '<div class="syn' + (x ? ' on' : '') + (own ? ' own' : '') + '" style="--pc:' + D.SPECS[k].color + '">' + ic(D.SPECS[k].icon, '', 16) + '<b>' + specName(k) + '</b><small>' + tr(sy.name) + ': ' + tr(sy.desc) + '</small><em>' + (own ? t('ownPath') : x ? (x.via === 'agreement' ? t('synergyAgreement') : x.share + '%') + ' · ' + Math.round(x.k * 100) + '%' : t('synergyOff')) + '</em></div>';
    }).join('') + '</div></div>';
    html += '<div class="sec-t">' + t('yourStakes') + '</div>';
    html += s.holdings.length ? '<div class="list">' + s.holdings.map((h) => {
      const nb = L.NPC.biz(h.bizId), n = L.NPC.get(h.npcId); if (!nb || !n) return '';
      const d = L.Biz.def(nb.type);
      return '<div class="li"><img class="thumb" alt="" src="' + preview(nb.type) + '"><div class="li-b"><b>' + U.esc(nb.name) + '</b><small>' + tr(d.name) + ' · ' + specName(d.spec) + '</small><small>' + h.share + '% · ' + U.esc(n.name) + ' · ' + money(L.Biz.holdingRate(h)) + t('perHour') + '</small></div><button class="btn gold sm" data-act="collectHold" data-id="' + h.id + '">' + money(h.stored || 0, true) + '</button></div>';
    }).join('') + '</div>' : UI.empty(t('noStakes'), 'percent');
    html += '<button class="btn cream wide" data-act="openMarket">' + ic('market', '', 18) + t('findStakes') + '</button>';
    html += '<div class="sec-t">' + t('yourListings') + '</div>' + (s.listings.length ? '<div class="list">' + s.listings.map((l) => { const b = L.Biz.get(l.bizId); if (!b) return ''; return '<div class="li"><div class="li-b"><b>' + tr(L.Biz.def(b.type).name) + ' · ' + l.pct + '%</b><small>' + t('askPrice') + ' ' + money(l.price) + ' · ' + t('fairValue') + ' ' + money(l.fair) + '</small></div><button class="btn ghost sm" data-act="unlist" data-id="' + l.id + '">' + t('remove') + '</button></div>'; }).join('') + '</div>' : UI.empty(t('noListings'), 'market'));
    const debts = s.debts || [];
    if (debts.length) html += '<div class="sec-t">' + t('installments') + '</div><div class="list">' + debts.map((x) => '<div class="li"><div class="li-b"><b>' + money(x.left) + '</b><small>' + t('dueIn', { h: Math.max(0, Math.ceil((x.due - L.Clock.now()) / 3600000)) }) + '</small></div></div>').join('') + '</div>';
    return html;
  };

  /* ---------------- management panel adapted to the path ---------------- */
  UI.on('openBiz', (d) => {
    const b0 = L.Biz.get(d.id); if (!b0) return;
    UI.modal({ title: tr(L.Biz.def(b0.type).name), icon: 'empire', live: true, cls: 'biz-modal', render: () => {
      const b = L.Biz.get(d.id); if (!b) return '';
      L.Biz.accrue(b);
      const st = L.Biz.stats(b), def = L.Biz.def(b.type), legacy = !!def.legacy;
      const src = legacy ? 'capital' : L.Biz.payFrom(def, 'upgrade'), srcTxt = src === 'budget' ? t('payBudget') : t('payCapital');
      const hist = []; const dd = new Date(L.Clock.now()); dd.setDate(dd.getDate() - 6);
      for (let i = 0; i < 7; i++) { const k = U.dayKey(dd.getTime()); hist.push({ k, v: (b.hist || {})[k] || 0, day: dd.getDay() }); dd.setDate(dd.getDate() + 1); }
      const mx = Math.max(1, ...hist.map((h) => h.v)), days = t('weekdays').split(',');
      const maxed = b.level >= D.BIZ_RULES.maxLevel, un = legacy ? null : L.Biz.upgradeNeed(b);
      const canShare = !def.budget;
      return '<div class="bm-top"><img alt="" src="' + (legacy ? L.World.thumb('home', 1, S().char.country, 'home', 140) : preview(b.type)) + '"><div>' + stars(b.level).replace('stars', 'stars big') +
        '<div class="muted">' + (legacy ? t('legacyTitle') : t('tierN', { n: def.tier }) + ' · ' + specName(def.spec)) + '</div><div class="muted">' + t('lvlShort') + ' ' + b.level + ' / 5 · ' + t('reputation') + ' ' + Math.round(st.rep) + '</div><div class="muted">' + t('valuation') + ': <b>' + money(L.Biz.valuation(b)) + '</b></div></div></div>' +
        '<div class="grid4"><div><small>' + t('revenue') + '</small><b>' + money(st.income) + '</b><em>' + t('perHourShort') + '</em></div><div><small>' + t('expenses') + '</small><b>' + money(st.expense) + '</b><em>' + t('perHourShort') + '</em></div><div><small>' + t('netProfit') + '</small><b class="gold">' + money(st.net) + '</b><em>' + (st.budget ? t('rqBudget') : t('perHourShort')) + '</em></div><div><small>' + t('yourShare') + '</small><b>' + b.share + '%</b><em>' + money(st.budget ? st.own * D.BIZ_RULES.polSalary : st.own) + '</em></div>' +
        '<div><small>' + t('staff') + '</small><b>' + b.staff + '/' + st.staffMax + '</b></div><div><small>' + t('efficiency') + '</small><b>' + Math.round(st.eff * 100) + '%</b>' + (st.act < 1 ? '<em class="warn">' + t('absenceEff', { p: Math.round(st.act * 100) }) + '</em>' : '') + '</div><div><small>' + t('stored') + '</small><b>' + money(b.stored || 0) + '</b><em>' + t('capH', { h: st.capH }) + '</em></div>' +
        (st.res ? '<div><small>' + t('resProd') + '</small><b>+' + st.pts.toFixed(1) + '</b><em>' + resName(st.res) + '/' + t('perHourShort') + '</em></div>' : '<div><small>' + t('manager') + '</small><b>' + (b.manager ? t('yes') : t('no')) + '</b></div>') + '</div>' +
        (un && !maxed ? '<p class="hint ' + (un.ok ? '' : 'warn') + '">' + ic(un.ok ? 'check' : 'lock', '', 13) + t('upgNeed', { lv: b.level + 1, res: resName(un.res), have: n0(un.have), need: n0(un.need) }) + '</p>' : '') +
        '<div class="actions-grid">' +
        '<button class="act-b" data-act="bizUpgrade" data-id="' + b.id + '"' + (maxed || legacy || (un && !un.ok) ? ' disabled' : '') + ' data-tut="upgrade">' + ic('up', '', 22) + '<b>' + t('upgrade') + '</b><small>' + (maxed ? t('maxLevel') : legacy ? '—' : money(L.Biz.upgradeCost(b))) + '</small></button>' +
        '<button class="act-b" data-act="bizHire" data-id="' + b.id + '"' + (b.staff >= st.staffMax ? ' disabled' : '') + ' data-tut="hire">' + ic('userplus', '', 22) + '<b>' + t('hire') + '</b><small>' + (b.staff >= st.staffMax ? t('full') : money(L.Biz.hireCost(b))) + '</small></button>' +
        '<button class="act-b" data-act="bizManager" data-id="' + b.id + '"' + (b.manager ? ' disabled' : '') + '>' + ic('butler', '', 22) + '<b>' + t('hireManager') + '</b><small>' + (b.manager ? t('active') : money(L.Biz.managerCost(b))) + '</small></button>' +
        '<button class="act-b" data-act="collect" data-id="' + b.id + '">' + ic('coins', '', 22) + '<b>' + t('collect') + '</b><small>' + money(b.stored || 0) + '</small></button>' +
        '</div><p class="hint">' + t('managerHint') + (legacy ? '' : ' · ' + srcTxt) + '</p>' +
        (st.budget ? '<p class="hint">' + t('budgetNote', { p: Math.round(D.BIZ_RULES.polSalary * 100) }) + '</p>' : '') +
        '<div class="card"><div class="card-h">' + ic('report', '', 18) + t('finReport') + '</div><div class="bars sm">' + hist.map((h) => '<div class="bar-col"><span class="bv">' + (h.v ? money(h.v, true) : '') + '</span><i style="height:' + Math.max(3, h.v / mx * 100) + '%"></i><small>' + days[h.day] + '</small></div>').join('') + '</div><small class="muted">' + t('reportHint') + '</small></div>' +
        (canShare ? '<div class="card"><div class="card-h">' + ic('percent', '', 18) + t('ownership') + '</div>' +
        '<div class="own-bar"><i style="width:' + b.share + '%"></i>' + (b.partners || []).map((p) => '<em style="width:' + p.share + '%"></em>').join('') + '</div>' +
        '<div class="list compact"><div class="li"><div class="li-b"><b>' + U.esc(S().char.name) + '</b></div><b>' + b.share + '%</b></div>' + (b.partners || []).map((p) => { const n = L.NPC.get(p.npcId); return '<div class="li"><div class="li-b"><b>' + U.esc(n ? n.name : '?') + '</b> ' + UI.npcBadge() + (n ? ' <small>' + specName(n.spec) + '</small>' : '') + '</div><b>' + p.share + '%</b></div>'; }).join('') + '</div>' +
        '<div class="row gap mt6"><button class="btn cream sm" data-act="listShare" data-id="' + b.id + '"' + (b.share - 5 < D.BIZ_RULES.minOwnShare ? ' disabled' : '') + '>' + ic('market', '', 16) + t('listShare') + '</button><button class="btn ghost sm" data-act="negoSell" data-id="' + b.id + '"' + (b.share - 5 < D.BIZ_RULES.minOwnShare ? ' disabled' : '') + '>' + ic('cards', '', 16) + t('findBuyer') + '</button></div><p class="hint">' + t('minShareNote', { n: D.BIZ_RULES.minOwnShare }) + '</p></div>' : '') +
        (legacy ? '<button class="btn cream wide" data-act="sellLegacy" data-id="' + b.id + '">' + t('sellToCity', { v: money(Math.round(L.Biz.valuation(b) * b.share / 100)) }) + '</button>' : '');
    } });
  });

  /* ---------------- actions ---------------- */
  function done(r, okText, sound) { if (!r.ok) return UI.err(r.error, r); L.Audio.play(sound || 'upgrade'); if (okText) UI.toast(okText, 'good'); L.SaveSystem.saveSoon(); UI.refresh(); }
  UI.on('polContrib', (d) => done(L.Biz.contribute(+d.v), money(+d.v), 'buy'));
  UI.on('polInit', (d) => done(L.Biz.launchInit(d.id), t('launched')));
  UI.on('innoTech', (d) => done(L.Biz.research(d.id), t('researched')));
  UI.on('synFavour', (d) => done(L.Biz.favour(d.id), t('favourDone'), 'click'));
  UI.on('sellLegacy', (d) => {
    const b = L.Biz.get(d.id); if (!b) return;
    const v = Math.round(L.Biz.valuation(b) * b.share / 100);
    UI.confirm(t('legacyTitle'), t('sellLegacyQ', { name: tr(L.Biz.def(b.type).name), v: money(v) }), t('sellBtn'), () => { const r = L.Biz.sellLegacy(d.id); if (!r.ok) return UI.err(r.error); UI.closeAll(); L.Audio.play('buy'); UI.toast(t('soldToCity', { v: money(r.amount) }), 'good'); UI.refresh(); });
  });

  /* ---------------- requirements block (capital/budget + level + stats + achievements) ---------------- */
  UI.reqBlock = function (type, compact) {
    const rq = L.Biz.reqCheck(type), SHORT = (k) => tr(D.STATS[k].name);
    const row = (ok, label, have, need) => '<div class="rq-r ' + (ok ? 'ok' : 'no') + '">' + ic(ok ? 'check' : 'lock', '', 14) + '<span>' + label + '</span><b>' + have + ' / ' + need + '</b></div>';
    if (!rq.spec.ok) return '<p class="hint">' + t('rqSpecOnly') + '</p>';
    let h = '<div class="rq">' + row(rq.cap.ok, rq.cap.src === 'budget' ? t('rqBudget') : t('capital'), money(rq.cap.have), money(rq.cap.need)) + row(rq.level.ok, t('level'), rq.level.have, rq.level.need) +
      rq.stats.map((x) => row(x.ok, SHORT(x.k), x.have, x.need)).join('') + rq.ach.map((x) => row(x.ok, achLabel(x), n0(x.have), n0(x.need))).join('') + '</div>';
    if (!compact && rq.missing.length) {
      h += '<div class="rq-how"><small>' + t('rqHow') + '</small>' + rq.missing.map((k) => {
        const tks = L.Biz.suggestTasks(k, 2);
        return '<div class="rq-s"><span class="rq-stat" style="--c:' + D.STATS[k].color + '">' + ic(D.STATS[k].icon, '', 13) + SHORT(k) + '</span>' +
          (tks.length ? tks.map((tk) => '<em>' + U.esc(L.Tasks.title(tk)) + ' (+' + (tk.diff >= 3 ? 2 : 1) + ')</em>').join('') : '<em>' + t('rqCustom') + '</em>') +
          '<button class="btn cream sm" data-act="goStatTasks" data-v="' + k + '" data-biz="' + type + '">' + t('rqToTasks') + ic('next', '', 14) + '</button></div>';
      }).join('') + '<small class="muted">' + t('rqLimit', { n: D.STAT_LIMITS.perStatDay }) + '</small></div>';
    } else if (!compact && !rq.cap.ok && rq.statsOk && rq.achOk) h += '<p class="hint">' + t('rqMoney', { sum: money(rq.cap.need - rq.cap.have) }) + '</p>';
    return h;
  };
  UI.on('bizReq', (d) => {
    const def = L.Biz.def(d.id); if (!def) return;
    UI.modal({ title: tr(def.name), icon: 'empire', sheet: true, live: true, render: () => {
      const rq = L.Biz.reqCheck(d.id);
      return '<div class="bm-top"><img alt="" src="' + preview(d.id) + '"><div><div class="muted">' + t('tierN', { n: def.tier }) + ' · ' + specName(def.spec) + '</div><div class="muted">≈' + money((def.inc - def.exp) * 0.85) + t('perHour') + ' · ' + ic('staff', '', 12) + def.staff + '</div></div></div>' +
        '<p class="hint">' + t('rqIntro') + '</p>' + UI.reqBlock(d.id) +
        (rq.ok ? '<button class="btn gold wide" data-act="buyBiz" data-id="' + d.id + '">' + ic('coin', '', 18) + t('buyFor', { price: money(def.cost) }) + (rq.cap.src === 'budget' ? ' · ' + t('payBudget') : '') + '</button>' : '');
    } });
  });
  UI.on('buyBiz', (d) => {
    const def = L.Biz.def(d.id), rq = L.Biz.reqCheck(d.id);
    if (!rq.spec.ok || !rq.statsOk || !rq.achOk || !L.Biz.unlocked(d.id)) { UI.closeAll(); return UI.act('bizReq', { id: d.id }); }
    UI.confirm(t('buyTitle'), t('buyConfirm', { name: tr(def.name), price: money(def.cost) }) + (rq.cap.src === 'budget' ? ' (' + t('payBudget') + ')' : ''), t('buy'), () => {
      const r = L.Biz.buy(d.id);
      if (!r.ok) return UI.err(r.error);
      L.Audio.play('buy');
      UI.state.world && UI.state.world.burst(d.id, '#E8C77E');
      UI.reward({ title: t('bizAcquired'), sub: tr(def.name), icon: 'empire', xp: 30 + Math.round(def.cost / 400), prestige: Math.round(3 + def.cost / 2500) });
      UI.state.selected = null; if (UI.state.world) { UI.state.world.setModel(L.Biz.worldModel()); UI.state.world.focus(d.id); }
      UI.closeAll(); UI.refresh();
    });
  });

  /* ---------------- city selection card ---------------- */
  E.selectionCard = function (o) {
    const s = S();
    if (o.state === 'npc' && o.npcBiz) {
      const nb = L.NPC.biz(o.npcBiz), n = nb && L.NPC.get(nb.owner); if (!nb || !n) return '';
      const d = L.Biz.def(nb.type), h = s.holdings.find((x) => x.bizId === nb.id), free = D.BIZ_RULES.maxNpcStake - L.NPC.soldShare(nb.id);
      const cd = L.Nego.cooldown && L.Nego.cooldown(n.id), ally = (s.alliances || []).includes(n.id);
      return '<div class="sc-t">' + U.esc(nb.name) + ' <span class="lvl">' + t('lvlShort') + ' ' + nb.level + '</span></div><div class="muted sc-sub">' + tr(d.name) + ' · ' + t('tierN', { n: d.tier }) + ' · ' + specName(d.spec) + '</div>' +
        '<div class="sc-owner"><img alt="" src="' + L.Char.avatar(n.app, 40) + '"><div><b>' + U.esc(n.name) + '</b> ' + UI.npcBadge() + '<small>' + tr(D.ARCHETYPES[n.arch].name) + ' · ' + t('lvlShort') + ' ' + n.level + '</small></div></div>' +
        '<div class="kv3"><div><small>' + t('netProfit') + '</small><b>' + money(nb.netH) + t('perHour') + '</b></div><div><small>' + t('valuation') + '</small><b>' + money(nb.valuation, true) + '</b></div><div><small>' + (h ? t('yourShare') : t('synergyTitle').split(' ')[0]) + '</small><b>' + (h ? h.share + '%' : tr(D.SYNERGY[d.spec].name)) + '</b></div></div>' +
        (L.Biz.stakeable(nb) ? '<small class="muted">' + t('stakeFree', { p: Math.max(0, free) }) + ' · ' + tr(D.SYNERGY[d.spec].desc) + '</small>' : '<small class="muted">' + t('e_civic') + '</small>') +
        '<div class="row gap mt6"><button class="btn cream" data-act="openNpc" data-id="' + n.id + '">' + t('profile') + '</button>' +
        (L.Biz.stakeable(nb) ? '<button class="btn gold" data-act="negoStake" data-id="' + n.id + '" data-biz="' + nb.id + '"' + (cd || free < 5 ? ' disabled' : '') + '>' + ic('cards', '', 18) + t('buyStake') + '</button>'
          : '<button class="btn gold" data-act="negoAlliance" data-id="' + n.id + '"' + (cd || ally ? ' disabled' : '') + '>' + ic('handshake', '', 18) + t('proposeAgreement') + '</button>') + '</div>';
    }
    const d = L.Biz.def(o.kind); if (!d) return null;
    const b = L.Biz.owned(o.kind);
    if (b) {
      const st = L.Biz.stats(b);
      return '<div class="sc-t">' + tr(d.name) + ' <span class="lvl">' + t('lvlShort') + ' ' + b.level + '</span></div><div class="muted sc-sub">' + t('tierN', { n: d.tier }) + ' · ' + specName(d.spec) + '</div>' +
        '<div class="kv3"><div><small>' + (st.budget ? t('rqBudget') : t('profitH')) + '</small><b>' + money(st.own) + '</b></div><div><small>' + t('stored') + '</small><b>' + money(b.stored || 0) + '</b></div><div><small>' + (st.res ? resName(st.res) : t('efficiency')) + '</small><b>' + (st.res ? '+' + st.pts.toFixed(1) + '/' + t('perHourShort') : Math.round(st.eff * 100) + '%') + '</b></div></div>' +
        UI.bar(b.stored || 0, st.cap, 'gold') +
        '<div class="row gap"><button class="btn gold" data-act="collect" data-id="' + b.id + '">' + ic('coins', '', 18) + t('collect') + '</button><button class="btn cream" data-act="openBiz" data-id="' + b.id + '" data-tut="manage-first">' + t('manage') + '</button></div>';
    }
    const rq = L.Biz.reqCheck(o.kind);
    return '<div class="sc-t">' + tr(d.name) + ' <small class="muted">≈' + money((d.inc - d.exp) * 0.85) + t('perHour') + '</small></div><div class="muted sc-sub">' + t('tierN', { n: d.tier }) + ' · ' + specName(d.spec) + '</div>' + UI.reqBlock(o.kind, true) +
      (rq.ok ? '<button class="btn gold wide" data-act="buyBiz" data-id="' + o.kind + '" data-tut="buy-' + (d.tier === 1 ? 'first' : o.kind) + '">' + ic('coin', '', 18) + t('buyFor', { price: money(d.cost) }) + '</button>'
        : '<button class="btn cream wide" data-act="bizReq" data-id="' + o.kind + '" data-tut="buy-' + (d.tier === 1 ? 'first' : o.kind) + '">' + ic('target', '', 16) + t('rqWhat') + '</button>');
  };

  /** swap <img data-shot="ID|country"> to a 3D render of that building with the country preset (when WebGL works) */
  E.shots = function (root) {
    if (!L.City3D || !L.City3D.bldShot || !L.G3 || !L.G3.ok) return;
    (root || document).querySelectorAll('img[data-shot]').forEach((img) => {
      const [id, c] = img.dataset.shot.split('|');
      L.City3D.bldShot(id, c, 110).then((url) => { if (url && img.isConnected) img.src = url; }).catch(() => {});
    });
  };

  /* ---------------- one-time notice after the v6 migration ---------------- */
  E.migrationNotice = function () {
    const s = S(), r = s && s.meta.v6;
    if (!r || s.meta.v6Shown) return;
    s.meta.v6Shown = true; L.SaveSystem.saveSoon();
    if (!r.converted.length && !r.legacy.length && !r.moved && !r.refunded) return;
    const nm = (k) => tr((D.LEGACY_BIZ[k] || {}).name || { ru: k, en: k });
    const items = [];
    if (r.converted.length) items.push(t('v6Conv', { list: r.converted.map(([a, b]) => nm(a) + ' → ' + tr(D.BUSINESS[b].name)).join(', ') }));
    if (r.legacy.length) items.push(t('v6Legacy', { list: r.legacy.map(nm).join(', ') }));
    if (r.moved) items.push(t('v6Moved', { n: r.moved }));
    if (r.refunded) items.push(t('v6Refund', { n: r.refunded }));
    items.push(t('v6Keep'));
    UI.modal({ title: t('v6Title'), icon: 'sparkle', cls: 'small', html: '<ul class="unl">' + items.map((x) => '<li>' + ic('check', '', 14) + x + '</li>').join('') + '</ul><button class="btn gold wide" data-act="modalClose">' + t('great') + '</button>' });
  };

  /* ---------------- Investor Demo: quick switch of path × country ---------------- */
  UI.on('demoSwitch', () => {
    const cur = S();
    UI.modal({ title: t('demoSwitch'), icon: 'sparkle', cls: 'small', html: '<p class="hint">' + t('demoSwitchNote') + '</p><div class="sec-t">' + t('demoShort') + '</div><div class="chips">' + D.PATH_ORDER.map((k) => '<button class="chip' + (cur.char.spec === k ? ' on' : '') + '" data-act="demoPick" data-spec="' + k + '" data-country="' + cur.char.country + '">' + ic(D.SPECS[k].icon, '', 14) + specName(k) + '</button>').join('') + '</div>' +
      '<div class="sec-t">' + t('countryStyle') + '</div><div class="chips">' + Object.keys(D.COUNTRIES).map((c) => '<button class="chip' + (cur.char.country === c ? ' on' : '') + '" data-act="demoPick" data-spec="' + cur.char.spec + '" data-country="' + c + '">' + UI.flag(c) + ' ' + tr(D.COUNTRIES[c].name) + '</button>').join('') + '</div>' +
      '<p class="hint">' + tr(D.COUNTRY_VISUALS[cur.char.country].label) + '</p>' });
  });
  UI.on('demoPick', (d) => { if (S().mode !== 'demo') return; UI.closeAll(); L.Game.startDemo(true, { spec: d.spec, country: d.country }); });
})();

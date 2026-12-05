/* LEGACY — Negotiation UI: briefing, card table, results, deck editor */
'use strict';
L.NegoUI = (function () {
  const UI = L.UI, U = L.util, D = L.D, N = L.Nego;
  const $ = UI.$, $$ = UI.$$;
  const S = () => L.S;
  const t = (k, p) => L.t(k, p);
  const tr = (o) => L.tr(o);
  const ic = (n, c, s) => L.icon(n, c, s);
  const money = (v, sh) => U.fmtMoney(v, sh);
  const NU = { s: null, scene: null, sel: -1 };

  NU.miniCard = function (id) {
    const c = D.CARDS[id], cat = D.CARD_CATS[c.cat];
    const un = L.CharSys.cardUnlocked(id);
    return '<div class="mcard' + (un ? '' : ' locked') + '" style="--cc:' + cat.color + ';--cd:' + cat.dark + '" title="' + U.esc(tr(c.n) + ' — ' + tr(c.d)) + '"><span class="mc-cost">' + c.cost + '</span>' + ic(un ? c.icon : 'lock', '', 18) + '<small>' + tr(c.n) + '</small>' + (un ? '' : '<em>' + L.CharSys.unlockText(id) + '</em>') + '</div>';
  };
  function bigCard(id, extra) {
    const c = D.CARDS[id], cat = D.CARD_CATS[c.cat];
    return '<div class="ncard' + (extra || '') + '" style="--cc:' + cat.color + ';--cd:' + cat.dark + '"><span class="nc-cost">' + c.cost + '</span><span class="nc-cat">' + ic(cat.icon, '', 11) + '</span><div class="nc-em">' + ic(c.icon, '', 26) + '</div><div class="nc-n">' + tr(c.n) + '</div></div>';
  }

  /* ---------------- briefing ---------------- */
  NU.brief = function (deal) {
    const npc = L.NPC.get(deal.npcId);
    if (L.Nego.cooldown(npc.id)) return UI.err('cooldownShort');
    const A = D.ARCHETYPES[npc.arch];
    const managed = npc.status === 'managed' || npc.status === 'offline';
    const goal = deal.kind === 'buy' ? t('goalBuy', { pct: deal.share, biz: bizName(deal) }) : deal.kind === 'sell' ? t('goalSell', { pct: deal.share, biz: bizName(deal) }) : t('goalAlliance');
    const st = { loc: D.LOCATIONS[U.hash(npc.id + deal.kind) % D.LOCATIONS.length].id };
    const m = UI.modal({ title: t('briefing'), icon: 'cards', cls: 'brief', render: () =>
      '<div class="br-vs"><div class="br-p"><img alt="" src="' + L.Char.avatar(S().char, 80, '#163B32') + '"><b>' + U.esc(S().char.name) + '</b></div><span class="vs">VS</span><div class="br-p"><img alt="" src="' + L.Char.avatar(npc.app, 80) + '"><b>' + U.esc(npc.name) + '</b>' + UI.npcBadge() + '</div></div>' +
      '<div class="br-goal">' + ic('target', '', 18) + goal + '</div>' +
      (managed ? '<p class="hint">' + ic('butler', '', 14) + t('vsManager') + '</p>' : '') +
      '<div class="card arch-card" style="--c:' + A.color + '"><div class="card-h">' + ic('eye', '', 16) + t('character') + ': <b>' + tr(A.name) + '</b></div><small>' + t('likes') + ': ' + tr(A.likes) + '</small><small>' + t('dislikes') + ': ' + tr(A.dislikes) + '</small><small class="muted">' + t('hiddenInterest') + '</small></div>' +
      (deal.kind !== 'alliance' ? '<div class="grid3"><div><small>' + t('theirAsk') + '</small><b>' + money(deal.startAsk || (deal.kind === 'buy' ? deal.fair * A.ask : deal.fair * (2 - A.ask))) + '</b></div><div><small>' + t('estimate') + '</small><b>' + (L.CharSys.perk('revealFloor', false) ? money(deal.fair) : '?') + '</b></div><div><small>' + t('yourCapital') + '</small><b>' + money(S().capital, true) + '</b></div></div>' : '<p class="muted">' + t('allianceBrief') + '</p>') +
      '<label>' + t('location') + '</label><div class="chips">' + D.LOCATIONS.map((l) => '<button class="chip' + (st.loc === l.id ? ' on' : '') + '" data-act="brLoc" data-v="' + l.id + '">' + tr(l.name) + '</button>').join('') + '</div>' +
      '<div class="row between"><label>' + t('yourDeck') + '</label><button class="link" data-act="openDeck">' + ic('edit', '', 14) + t('deckEditor') + '</button></div><div class="mini-cards row1">' + (S().deck || []).map((c) => NU.miniCard(c)).join('') + '</div>' +
      '<button class="btn gold xl wide" data-act="negoBegin">' + ic('handshake', '', 20) + t('beginNego') + '</button>' });
    m.deal = deal; m.st = st;
  };
  function bizName(deal) {
    if (deal.kind === 'buy') { const b = L.NPC.biz(deal.bizId); return b ? b.name : ''; }
    const b = L.Biz.get(deal.bizId); return b ? tr(L.Biz.def(b.type).name) : '';
  }
  UI.on('brLoc', (d) => { const m = UI.top(); if (!m || !m.st) return; m.st.loc = d.v; L.Audio.play('click'); m.refresh(); });
  UI.on('negoBegin', () => {
    const m = UI.top(); if (!m || !m.deal || NU.s) return; // ignore double taps
    const deal = m.deal, loc = m.st.loc;
    UI.closeAll();
    NU.open(N.create(deal, { location: loc }));
    L.Events.emit('negoStart');
  });

  /* ---------------- table screen ---------------- */
  NU.open = function (s) {
    NU.s = s; NU.sel = -1;
    const host = $('#nego');
    host.innerHTML = '<div class="nego in-anim"><div class="ng-head"><button class="icon-btn" data-act="ngExit" aria-label="exit">' + ic('exit') + '</button><div class="ng-title"></div><div class="ng-round"></div></div>' +
      '<div class="ng-scene"><canvas></canvas><div class="ng-bubble"></div><div class="ng-tags"></div></div>' +
      '<div class="ng-body"><div class="ng-meters"></div><div class="ng-deal"></div><div class="ng-detail"></div></div>' +
      '<div class="ng-hand"></div><div class="ng-foot"></div></div>';
    host.classList.add('on');
    if (L.Tutorial) L.Tutorial.update();
    const cv = $('.ng-scene canvas', host);
    NU.scene = null;
    if (L.G3 && L.G3.ok && L.Room3D) { try { NU.scene = L.Room3D.create(cv, s); } catch (e) { console.error(e); NU.scene = null; } }
    if (!NU.scene) NU.scene = N.Scene(cv);
    NU.scene.session = s;
    NU.scene.resize();
    render();
    L.Audio.play('open');
  };
  NU.close = function () {
    if (NU.scene && NU.scene.destroy) NU.scene.destroy();
    const host = $('#nego'); host.classList.remove('on'); host.innerHTML = ''; if (L.Tutorial) setTimeout(() => L.Tutorial.update(), 50);
    NU.s = null; NU.scene = null;
    UI.refresh();
  };
  NU.render = function (dt) { if (NU.scene) NU.scene.render(dt); };
  NU.resize = function () { if (NU.scene) NU.scene.resize(); };

  function fmtD(v, key, invert) {
    if (!v) return '';
    const good = invert ? v < 0 : v > 0;
    const exact = S().stats.int >= 3;
    const txt = exact ? (v > 0 ? '+' : '') + (Math.round(v * 10) / 10) : (v > 0 ? (Math.abs(v) > 10 ? '↑↑' : '↑') : (Math.abs(v) > 10 ? '↓↓' : '↓'));
    return '<span class="fx ' + (good ? 'good' : 'bad') + '">' + txt + ' ' + t(key) + '</span>';
  }
  function meter(label, v, cls, marker, hint) {
    return '<div class="meter ' + cls + '"><div class="row between"><small>' + label + '</small><b>' + Math.round(v) + '</b></div><div class="mbar"><i style="width:' + U.clamp(v, 0, 100) + '%"></i>' + (marker != null ? '<em style="left:' + marker + '%" title="' + U.esc(hint || '') + '"></em>' : '') + '</div></div>';
  }
  function render() {
    const s = NU.s; if (!s) return;
    const host = $('#nego');
    if (s.status === 'agreed') return renderConfirm();
    if (s.status !== 'active') return renderResults();
    const oldCf = $('.ng-confirm', host); if (oldCf) oldCf.remove();
    $('.ng-body', host).classList.remove('confirming');
    const kind = s.deal.kind;
    $('.ng-title', host).innerHTML = '<b>' + U.esc(s.npc.name) + '</b><small>' + (kind === 'buy' ? t('goalBuyShort', { pct: s.deal.share }) : kind === 'sell' ? t('goalSellShort', { pct: s.deal.share }) : t('goalAllianceShort')) + ' · ' + tr(D.LOCATIONS.find((l) => l.id === s.location).name) + '</small>';
    $('.ng-round', host).innerHTML = '<small>' + t('round') + '</small><b>' + Math.min(s.round, s.maxRounds) + '/' + s.maxRounds + '</b>';
    $('.ng-bubble', host).innerHTML = '<p>' + U.esc(s.speech) + '</p>';
    $('.ng-bubble', host).classList.remove('pop'); void $('.ng-bubble', host).offsetWidth; $('.ng-bubble', host).classList.add('pop');
    const A = s.A;
    const I = D.INTERESTS[s.interest];
    $('.ng-tags', host).innerHTML = '<span class="tag" style="--c:' + A.color + '">' + tr(A.name) + (s.managerMode ? ' · ' + t('managerShort') : '') + '</span>' + (s.revealed.interest ? '<span class="tag gold">' + ic('eye', '', 12) + tr(I.name) + '</span>' : '<span class="tag dim">' + ic('eye', '', 12) + '?</span>');
    $('.ng-meters', host).innerHTML = meter(t('trust'), s.trust, 'm-trust', A.reqTrust, t('needTrust')) + meter(t('tension'), s.tension, 'm-tension', 100) + meter(t('risk'), s.risk, 'm-risk', A.maxRisk, t('maxRisk')) + meter(t('appeal'), N.appeal(s), 'm-appeal');
    // deal panel
    let dp = '';
    if (kind !== 'alliance') {
      const b = N.priceBounds(s);
      const lim = N.limit(s);
      dp += '<div class="dl-row"><div class="dl-c"><small>' + t('theirPrice') + '</small><b>' + money(s.ask) + '</b></div><div class="dl-c mine"><small>' + t('yourOffer') + '</small><b id="ngOfferV">' + money(s.offer) + '</b></div>' +
        '<div class="dl-c"><small>' + t('justification') + '</small><b>' + Math.round(s.just) + '</b></div><div class="dl-c"><small>' + t('value') + '</small><b>+' + Math.round(s.value) + '%</b></div></div>' +
        '<div class="dl-slider"><button class="icon-btn sm" data-act="ngStep" data-v="-1">−</button><input type="range" id="ngOffer" min="' + b.min + '" max="' + b.max + '" step="10" value="' + U.clamp(s.offer, b.min, b.max) + '"><button class="icon-btn sm" data-act="ngStep" data-v="1">+</button>' +
        '<button class="btn gold sm" data-act="ngPropose"' + (s.ap < 1 ? ' disabled' : '') + '>' + t('propose') + ' <span class="apc">1</span></button></div>';
      const chips = [];
      if (s.revealed.fair) chips.push('<span class="info-chip">' + ic('chart', '', 12) + t('fairValue') + ' ' + money(s.deal.fair) + '</span>');
      if (s.revealed.floor) chips.push('<span class="info-chip gold">' + ic('scale', '', 12) + (kind === 'buy' ? t('theirMin') : t('theirMax')) + ' ≈' + money(Math.round(lim / 50) * 50) + '</span>');
      s.conds.forEach((c) => chips.push('<span class="cond">' + ic('check', '', 12) + tr(D.CONDITIONS[c]) + '</span>'));
      if (chips.length) dp += '<div class="dl-chips">' + chips.join('') + '</div>';
      if (s.counter) dp += '<div class="counter-box">' + ic('swap', '', 16) + t('theyCounter', { price: money(s.counter) }) + '<button class="btn gold sm" data-act="ngAcceptCounter">' + t('accept') + '</button></div>';
    } else {
      dp += '<div class="dl-row"><div class="dl-c"><small>' + t('value') + '</small><b>' + Math.round(s.value) + ' / 8</b></div><div class="dl-c"><small>' + t('needTrust') + '</small><b>' + (A.reqTrust + 10 - L.CharSys.perk('allianceBonus', 0)) + '</b></div><button class="btn gold sm" data-act="ngPropose"' + (s.ap < 1 ? ' disabled' : '') + '>' + t('proposeAlliance') + ' <span class="apc">1</span></button></div>';
      if (s.conds.length) dp += '<div class="dl-chips">' + s.conds.map((c) => '<span class="cond">' + ic('check', '', 12) + tr(D.CONDITIONS[c]) + '</span>').join('') + '</div>';
    }
    $('.ng-deal', host).innerHTML = dp;
    const inp = $('#ngOffer', host);
    if (inp) inp.addEventListener('input', () => { N.setOffer(s, +inp.value); $('#ngOfferV', host).textContent = money(s.offer); $('.m-appeal b', host).textContent = N.appeal(s); $('.m-appeal i', host).style.width = N.appeal(s) + '%'; });
    // detail
    const det = $('.ng-detail', host);
    if (NU.sel >= 0 && s.hand[NU.sel]) {
      const id = s.hand[NU.sel], c = D.CARDS[id];
      const r = N.calc(s, id, true); const can = N.canPlay(s, id);
      const d = r.d;
      const fx = [fmtD(d.trust, 'trust'), fmtD(d.tension, 'tension', true), fmtD(d.risk, 'risk', true), fmtD(d.just, 'justification'), fmtD(d.value, 'value'),
        d.ask ? '<span class="fx good">' + t('theirPrice') + ' ' + (d.ask > 0 ? '+' : '') + money(d.ask) + '</span>' : '', d.offer ? '<span class="fx bad">' + t('yourOffer') + ' ' + (d.offer > 0 ? '+' : '') + money(d.offer) + '</span>' : ''].join('');
      const notes = r.notes.map((n) => '<span class="note ' + (n.good ? 'good' : 'bad') + '">' + t(n.k, n.p) + '</span>').join('');
      det.innerHTML = '<div class="det"><div class="det-h"><b>' + tr(c.n) + '</b><span class="badge" style="background:' + D.CARD_CATS[c.cat].color + '">' + tr(D.CARD_CATS[c.cat].name) + '</span></div><p>' + tr(c.d) + '</p><div class="fxs">' + (fx || '<span class="muted">—</span>') + '</div>' + (notes ? '<div class="fxs">' + notes + '</div>' : '') +
        (S().stats.int < 3 ? '<small class="muted">' + t('previewHint') + '</small>' : '') +
        '<button class="btn gold wide" data-act="ngPlay"' + (can.ok ? '' : ' disabled') + '>' + (can.ok ? t('playCard') + ' · ' + c.cost + ' ' + t('apShort') : t('cant_' + can.why)) + '</button></div>';
    } else {
      const last = s.log.slice(-3).reverse();
      det.innerHTML = '<div class="ng-log">' + last.map((l) => '<p class="lg-' + l.who + '">' + (l.who === 'me' ? '<b>' + t('you') + ':</b> ' : '<b>' + U.esc(s.npc.name.split(' ')[0]) + ':</b> ') + U.esc(l.text) + '</p>').join('') + '</div><small class="muted">' + t('tapCard') + '</small>';
    }
    // hand
    $('.ng-hand', host).innerHTML = s.hand.map((id, i) => {
      const can = N.canPlay(s, id);
      return '<button class="hand-c' + (NU.sel === i ? ' sel' : '') + (can.ok ? '' : ' dim') + '" data-act="ngSel" data-v="' + i + '" style="--i:' + i + ';--n:' + s.hand.length + '">' + bigCard(id) + '</button>';
    }).join('');
    // foot
    const pips = Array.from({ length: Math.max(s.apMax, s.ap) }, (_, i) => '<i class="' + (i < s.ap ? 'on' : '') + '"></i>').join('');
    $('.ng-foot', host).innerHTML = '<div class="ap"><small>' + t('apShort') + '</small><div class="pips">' + pips + '</div></div><div class="deckinfo">' + ic('cards', '', 14) + s.draw.length + ' · ' + t('discard') + ' ' + s.discard.length + '</div>' +
      (S().stats.dis >= 8 && !s.redrawn ? '<button class="btn ghost sm" data-act="ngRedraw">' + ic('refresh', '', 14) + '</button>' : '') +
      '<button class="btn cream" data-act="ngEndRound">' + t('endRound') + ic('next', '', 16) + '</button>';
  }
  UI.on('ngSel', (d) => { const i = +d.v; NU.sel = NU.sel === i ? -1 : i; L.Audio.play('click'); render(); const pb = NU.sel >= 0 && document.querySelector('#nego .ng-detail [data-act="ngPlay"]'); if (pb) pb.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
  UI.on('ngPlay', () => {
    const s = NU.s; if (!s || NU.sel < 0) return;
    const r = N.play(s, NU.sel);
    if (!r.ok) return UI.err('card_' + (r.why || 'no'));
    L.Audio.play('card');
    if (r.r.combo) { L.Audio.play('level'); UI.toast(t('comboDone', { name: tr(r.r.combo.n) }), 'good'); }
    if (r.reveal && r.reveal.length) UI.toast(t('revealed_' + r.reveal[0]), 'good');
    if (NU.scene) { NU.scene.lean = 1; setTimeout(() => { if (NU.scene) NU.scene.npcLean = 1; }, 350); }
    NU.sel = -1; render();
    flyText(r.sc, r.r && r.r.notes);
  });
  function flyText(sc, notes) {
    const host = $('.ng-scene'); if (!host) return;
    const el = document.createElement('div'); el.className = 'ng-fly ' + (sc >= 0 ? 'good' : 'bad'); el.textContent = sc >= 0 ? '+' : '−';
    host.appendChild(el); setTimeout(() => el.remove(), 900);
    // why the other side reacted this way (first analysis note), readable for ~2.5 s
    const n = (notes || [])[0];
    if (n) {
      const w = document.createElement('div'); w.className = 'ng-why ' + (n.good ? 'good' : 'bad');
      w.textContent = (n.good ? '▲ ' : '▼ ') + t(n.k, n.p);
      host.appendChild(w); setTimeout(() => w.remove(), 2600);
    }
  }
  UI.on('ngStep', (d) => { const s = NU.s; N.setOffer(s, s.offer + (+d.v) * Math.max(10, Math.round(s.deal.fair * 0.02 / 10) * 10)); render(); });
  UI.on('ngPropose', () => {
    const s = NU.s; const r = N.propose(s);
    if (!r.ok) return UI.err('card_' + (r.why || 'no'));
    L.Audio.play(r.counter ? 'message' : r.rejected ? 'error' : 'click');
    if (NU.scene) NU.scene.npcLean = 1;
    render();
  });
  UI.on('ngAcceptCounter', () => { const s = NU.s; const r = N.acceptCounter(s); if (!r.ok) return UI.err(r.why || 'funds'); render(); });
  UI.on('ngEndRound', () => { const s = NU.s; N.endRound(s); NU.sel = -1; L.Audio.play('tab'); render(); });
  UI.on('ngRedraw', () => { const r = N.redraw(NU.s); if (!r.ok) return UI.err('card_no'); render(); });
  UI.on('ngExit', () => {
    const s = NU.s;
    if (s && (s.status === 'active' || s.status === 'agreed')) UI.confirm(t('walkAway'), t('walkAwayQ'), t('walkAway'), () => { N.walkAway(s); render(); }, true);
    else NU.close();
  });

  /* ---------------- confirmation before signing ---------------- */
  function renderConfirm() {
    const s = NU.s, host = $('#nego');
    const tm = N.terms(s);
    $('.ng-bubble', host).innerHTML = '<p>' + U.esc(s.speech) + '</p>';
    $('.ng-hand', host).innerHTML = ''; $('.ng-foot', host).innerHTML = '';
    const biz = bizName(s.deal);
    const row = (k, v, cls) => '<div class="cf-r' + (cls ? ' ' + cls : '') + '"><span>' + k + '</span><b>' + v + '</b></div>';
    let what = '';
    if (tm.kind === 'buy') what = t('cf_buy', { pct: tm.share, biz });
    else if (tm.kind === 'sell') what = tm.contract ? t('cf_contract', { biz }) : t('cf_sell', { pct: tm.share, biz });
    else what = t('cf_alliance', { name: s.npc.name });
    let rows = '';
    if (tm.kind !== 'alliance') rows += row(t('cf_price'), money(tm.price));
    if (tm.staged) rows += row(t('cf_staged', { debt: money(tm.debt) }), '');
    if (tm.invest) rows += row(t('cf_invest', { sum: money(tm.extra) }), '');
    const conds = s.conds.length ? '<div class="dl-chips">' + s.conds.map((c) => '<span class="cond">' + ic('check', '', 12) + tr(D.CONDITIONS[c]) + '</span>').join('') + '</div>' : '';
    let money2 = '';
    if (tm.pay + tm.extra > 0) money2 += row(t('cf_payNow'), '−' + money(tm.pay + tm.extra), 'neg');
    if (tm.receive > 0) money2 += row(t('cf_receive'), '+' + money(tm.receive), 'pos');
    money2 += row(t('cf_capital'), money(tm.capBefore) + ' → ' + money(tm.capAfter));
    if (tm.incomeH) money2 += row(t('cf_income'), (tm.incomeH > 0 ? '+' : '−') + money(Math.abs(Math.round(tm.incomeH))) + t('perHour'), tm.incomeH > 0 ? 'pos' : 'neg');
    money2 += row(t('cf_rewards'), '+' + tm.xp + ' XP · +' + tm.prestige + ' ' + t('prestigeShort'));
    const err = tm.ok ? '' : '<p class="cf-err">' + ic('info', '', 14) + t('cf_err_' + tm.error, { need: money(tm.pay + tm.extra) }) + '</p>';
    const body = $('.ng-body', host); body.classList.add('confirming');
    const prev = $('.ng-confirm', body); if (prev) prev.remove();
    const box = document.createElement('div'); box.className = 'ng-confirm'; body.appendChild(box);
    box.innerHTML = '<div class="cf-h">' + ic('handshake', '', 18) + '<b>' + t('cf_title') + '</b><span class="tag">' + t('oc_' + s.pending.outcome) + '</span></div>' +
      '<p class="cf-what">' + what + '</p>' + rows + conds + '<div class="cf-money">' + money2 + '</div>' + err +
      '<p class="fine">' + t('cf_note') + '</p>' +
      '<div class="cf-btns"><button class="btn ghost" data-act="ngReconsider">' + t('cf_back') + '</button><button class="btn gold" data-act="ngConfirm"' + (tm.ok ? '' : ' disabled') + '>' + ic('edit', '', 16) + t('cf_sign') + '</button></div>';
  }
  UI.on('ngConfirm', (d, el) => {
    const s = NU.s; if (!s || s.status !== 'agreed') return;
    if (el) el.disabled = true;               // one tap = one execution (N.confirm also guards)
    const r = N.confirm(s);
    if (!r.ok) return;
    render();
  });
  UI.on('ngReconsider', () => { const s = NU.s; if (!s) return; N.reconsider(s); L.Audio.play('click'); render(); });

  /* ---------------- results ---------------- */
  function renderResults() {
    const s = NU.s; const host = $('#nego');
    if ($('.ng-results', host)) return;
    const sum = N.summary(s);
    const good = s.outcome === 'success' || s.outcome === 'compromise';
    L.Audio.play(good ? 'deal' : s.outcome === 'deferred' ? 'message' : 'fail');
    if (good) setTimeout(() => L.Audio.play('sign'), 900);
    const item = (a) => { const c = D.CARDS[a.id]; const name = c ? tr(c.n) : t('yourProposal'); return '<div class="an-i"><b>' + name + '</b><small>' + (a.notes.length ? a.notes.map((n) => t(n.k, n.p)).join(' · ') : t('an_plain', { r: a.round })) + '</small></div>'; };
    const terms = s.deal.kind === 'alliance' ? t('termsAlliance') : (s.deal.kind === 'buy' ? t('termsBuy', { pct: s.deal.share, price: money(s.offer) }) : t('termsSell', { pct: s.deal.share, price: money(s.offer) })) + (s.conds.length ? ' · ' + s.conds.map((c) => tr(D.CONDITIONS[c])).join(', ') : '');
    const el = document.createElement('div');
    el.className = 'ng-results';
    el.innerHTML = '<div class="res-card oc-' + s.outcome + '"><div class="res-badge">' + ic(good ? 'handshake' : s.outcome === 'deferred' ? 'clock' : 'close', '', 34) + '</div><h2>' + t('oc_' + s.outcome) + '</h2>' +
      (good ? '<p class="terms">' + terms + '</p>' : '') +
      '<p class="why">' + t(s.why, { name: s.npc.name, price: money(s.counter || s.offer) }) + '</p>' +
      (s.deal.kind !== 'alliance' ? '<div class="grid3"><div><small>' + t('fairValue') + '</small><b>' + money(s.deal.fair) + '</b></div><div><small>' + t('yourOffer') + '</small><b>' + money(s.offer) + '</b></div><div><small>' + t('rounds') + '</small><b>' + Math.min(s.round, s.maxRounds) + '</b></div></div>' : '') +
      '<div class="grid3"><div><small>' + t('trust') + '</small><b>' + Math.round(s.trust) + '</b></div><div><small>' + t('tension') + '</small><b>' + Math.round(s.tension) + '</b></div><div><small>' + t('risk') + '</small><b>' + Math.round(s.risk) + '</b></div></div>' +
      '<div class="an"><div class="an-col good"><div class="an-h">' + ic('up', '', 16) + t('helped') + '</div>' + (sum.helped.length ? sum.helped.map(item).join('') : '<small class="muted">—</small>') + '</div>' +
      '<div class="an-col bad"><div class="an-h">' + ic('info', '', 16) + t('hurt') + '</div>' + (sum.hurt.length ? sum.hurt.map(item).join('') : '<small class="muted">—</small>') + '</div></div>' +
      (sum.combos.length ? '<p class="combos">' + ic('sparkle', '', 16) + t('combosUsed') + ': ' + sum.combos.map((c) => tr(D.COMBOS.find((x) => x.id === c).n)).join(', ') + '</p>' : '') +
      '<p class="hint">' + t('interestWas', { i: tr(D.INTERESTS[s.interest].name) }) + '</p>' +
      (s.outcome === 'deferred' ? '<p class="hint">' + t('deferredHint') + '</p>' : '') +
      '<button class="btn gold xl wide" data-act="ngClose">' + t('continue') + '</button></div>';
    $('.ng-body', host).innerHTML = ''; $('.ng-hand', host).innerHTML = ''; $('.ng-foot', host).innerHTML = '';
    $('.ng-bubble', host).innerHTML = '<p>' + U.esc(t(good ? 'sp_accept' : s.outcome === 'deferred' ? 'sp_final' : s.why === 'ex_walkout' ? 'sp_walkout' : s.outcome === 'exit' ? 'sp_exit' : 'sp_reject')) + '</p>';
    host.querySelector('.nego').appendChild(el);
    requestAnimationFrame(() => el.classList.add('in'));
    if (good) UI.coinBurst(6);
  }
  UI.on('ngClose', () => NU.close());

  /* ---------------- deck editor ---------------- */
  UI.on('openDeck', () => {
    const st = { deck: (S().deck || D.STARTER_DECK).slice() };
    const m = UI.modal({ title: t('deckEditor'), icon: 'cards', cls: 'deck-modal', render: () => {
      const counts = {}; st.deck.forEach((c) => { counts[c] = (counts[c] || 0) + 1; });
      return '<p class="hint">' + t('deckHint') + '</p><div class="row between"><b>' + t('yourDeck') + ' ' + st.deck.length + '/12</b><div class="row gap"><button class="btn ghost sm" data-act="deckAuto">' + t('autoFill') + '</button><button class="btn gold sm" data-act="deckSave"' + (st.deck.length !== 12 ? ' disabled' : '') + '>' + t('save') + '</button></div></div>' +
        '<div class="deck-slots">' + Array.from({ length: 12 }, (_, i) => st.deck[i] ? '<button class="slot full" data-act="deckRm" data-v="' + i + '">' + NU.miniCard(st.deck[i]) + '</button>' : '<span class="slot"></span>').join('') + '</div>' +
        '<div class="sec-t">' + t('collection') + '</div>' + Object.keys(D.CARD_CATS).map((cat) => '<div class="deck-cat"><small style="color:' + D.CARD_CATS[cat].color + '">' + tr(D.CARD_CATS[cat].name) + '</small><div class="coll">' + D.CARD_ORDER.filter((c) => D.CARDS[c].cat === cat).map((c) => {
          const un = L.CharSys.cardUnlocked(c);
          return '<button class="coll-c' + (un ? '' : ' locked') + '" data-act="deckAdd" data-v="' + c + '"' + (un ? '' : ' disabled') + '>' + NU.miniCard(c) + '<span class="cnt">' + (counts[c] || 0) + '/2</span><small class="cdesc">' + tr(D.CARDS[c].d) + '</small></button>';
        }).join('') + '</div></div>').join('');
    } });
    m.st = st;
  });
  UI.on('deckAdd', (d) => { const m = UI.top(); const st = m.st; if (st.deck.length >= 12) return UI.err('deck_full'); if (st.deck.filter((c) => c === d.v).length >= 2) return UI.err('deck_copies'); st.deck.push(d.v); L.Audio.play('card'); m.refresh(); });
  UI.on('deckRm', (d) => { const m = UI.top(); m.st.deck.splice(+d.v, 1); L.Audio.play('click'); m.refresh(); });
  UI.on('deckAuto', () => {
    const m = UI.top(); const st = m.st;
    const pool = D.CARD_ORDER.filter((c) => L.CharSys.cardUnlocked(c));
    let i = 0;
    while (st.deck.length < 12 && i < 60) { const c = pool[i % pool.length]; if (st.deck.filter((x) => x === c).length < 2) st.deck.push(c); i++; }
    m.refresh();
  });
  UI.on('deckSave', () => { const m = UI.top(); if (m.st.deck.length !== 12) return UI.err('deck_size'); S().deck = m.st.deck.slice(); L.SaveSystem.saveSoon(); UI.toast(t('deckSaved'), 'good'); m.close(); UI.refresh(); });

  return NU;
})();

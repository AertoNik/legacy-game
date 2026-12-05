/* LEGACY — NegotiationSystem + CardSystem + negotiation scene renderer */
'use strict';
L.Nego = (function () {
  const U = L.util, D = L.D;
  const N = {};
  const ARCH_IDX = { pragmatic: 0, conservative: 1, ambitious: 2, status: 3, distrustful: 4 };
  const S = () => L.S;

  /* ---------------- deal factory ---------------- */
  N.dealBuyStake = function (npcId, bizId, share) {
    const nb = L.NPC.biz(bizId);
    return { id: 'nego:' + U.uid('d'), kind: 'buy', npcId, bizId, share, fair: Math.round(nb.valuation * share / 100) };
  };
  N.dealSellStake = function (npcId, bizId, share) {
    const b = L.Biz.get(bizId);
    return { id: 'nego:' + U.uid('d'), kind: 'sell', npcId, bizId, share, fair: Math.round(L.Biz.valuation(b) * share / 100) };
  };
  N.dealAlliance = function (npcId) { return { id: 'nego:' + U.uid('d'), kind: 'alliance', npcId, fair: 0 }; };
  N.dealFromOffer = function (o) {
    const kind = o.type === 'sell_to_player' ? 'buy' : o.type === 'alliance' ? 'alliance' : 'sell';
    return { id: 'nego:offer:' + o.id, kind, npcId: o.npcId, bizId: o.bizId, share: o.share, fair: o.fair || o.price, offerId: o.id, offerType: o.type, startAsk: o.price };
  };
  N.cooldown = function (npcId) {
    const st = L.NPC.state(npcId);
    if (S().mode === 'demo') return 0;
    return Math.max(0, (st.cool || 0) - L.Clock.now());
  };

  /* ---------------- session ---------------- */
  N.create = function (deal, opts) {
    opts = opts || {};
    const npc = L.NPC.get(deal.npcId);
    const managerMode = !!opts.manager || npc.status === 'managed';
    const archId = npc.arch;
    const A = D.ARCHETYPES[archId];
    const st = S().stats;
    const rel = L.NPC.state(npc.id).rel || 0;
    const F = Math.max(1, deal.fair);
    const s = {
      deal, npc, archId, A, managerMode, interest: npc.interest,
      location: opts.location || D.LOCATIONS[U.hash(npc.id + deal.kind) % D.LOCATIONS.length].id,
      round: 1, maxRounds: 5 + (st.end >= 6 ? 1 : 0), ap: 4, apMax: 4,   // Alpha 2.0: 5 rounds, 6 with Endurance 6+
      trust: U.clamp(A.startTrust + st.cha * 1.5 + rel * 0.25 + (managerMode ? 8 : 0), 0, 80),
      tension: managerMode ? 12 : 20, risk: deal.kind === 'alliance' ? 45 : 52, just: 0, value: 0,
      revealed: { fair: false, floor: L.CharSys.perk('revealFloor', false), interest: false },
      conds: [], played: [], uses: {}, combos: {}, boostNext: null, roundPlays: [],
      log: [], analysis: [], counter: null, status: 'active', outcome: null, mood: 'neutral', speech: '', redrawn: false,
      startTs: L.Clock.now(), proposals: 0
    };
    if (deal.kind === 'buy') { s.floor0 = F * A.floor; s.ask = Math.round(deal.startAsk || F * A.ask); s.offer = Math.round(F * 0.8); }
    else if (deal.kind === 'sell') { s.ceil0 = F * (2 - A.floor); s.ask = Math.round(deal.startAsk || F * (2 - A.ask)); s.offer = Math.round(F * 1.15); }
    else { s.ask = 0; s.offer = 0; }
    if (managerMode) { s.A = Object.assign({}, A, { concede: A.concede * 0.7, reqTrust: Math.max(20, A.reqTrust - 10) }); }
    // deck
    const deck = (S().deck && S().deck.length ? S().deck : D.STARTER_DECK).filter((id) => L.CharSys.cardUnlocked(id));
    while (deck.length < 12) deck.push(D.STARTER_DECK[deck.length % D.STARTER_DECK.length]);
    s.draw = U.shuffle(deck.slice(0, 12));
    s.hand = []; s.discard = [];
    drawTo(s, 5);
    s.speech = L.t('sp_greet_' + archId, { name: S().char.name });
    if (managerMode) s.speech = L.t('sp_manager', { name: npc.name });
    pushLog(s, 'npc', s.speech);
    return s;
  };
  function drawTo(s, n) {
    while (s.hand.length < n) {
      if (!s.draw.length) { if (!s.discard.length) break; s.draw = U.shuffle(s.discard); s.discard = []; }
      s.hand.push(s.draw.pop());
    }
  }
  function pushLog(s, who, text, kind) { s.log.push({ who, text, kind: kind || '' }); if (s.log.length > 60) s.log.shift(); }

  /* ---------------- valuation from NPC side ---------------- */
  N.effFloor = function (s) {
    const F = s.deal.fair;
    const v = Math.min(0.15, s.value / 100) + (s.conds.includes('alliance') ? 0.03 : 0);
    return Math.round(Math.max(F * 0.72, s.floor0 * (1 - 0.15 * s.just / 100) - F * v));
  };
  N.effCeil = function (s) {
    const F = s.deal.fair;
    const v = Math.min(0.15, s.value / 100) + (s.conds.includes('alliance') ? 0.03 : 0);
    return Math.round(Math.min(F * 1.3, s.ceil0 * (1 + 0.15 * s.just / 100) + F * v));
  };
  N.limit = function (s) { return s.deal.kind === 'buy' ? N.effFloor(s) : N.effCeil(s); };
  N.appeal = function (s) {
    const A = s.A;
    if (s.deal.kind === 'alliance') return U.clamp(Math.round(30 + s.value * 3 + (s.trust - A.reqTrust) * 0.8 - Math.max(0, s.risk - A.maxRisk)), 0, 100);
    const F = s.deal.fair, lim = N.limit(s);
    const gap = s.deal.kind === 'buy' ? (s.offer - lim) / F : (lim - s.offer) / F;
    return U.clamp(Math.round(55 + gap * 260 + (s.trust - A.reqTrust) * 0.3 - Math.max(0, s.risk - A.maxRisk) * 0.8), 0, 100);
  };
  N.priceBounds = function (s) {
    const F = s.deal.fair;
    if (s.deal.kind === 'buy') {
      const staged = s.conds.includes('staged');
      const invest = s.conds.includes('invest') ? 1.1 : 1;
      const maxCash = Math.floor(S().capital / ((staged ? 0.6 * 1.03 : 1) * invest));
      return { min: Math.round(F * 0.5), max: Math.max(Math.round(F * 0.5), Math.min(Math.round(F * 1.6), maxCash)) };
    }
    return { min: Math.round(F * 0.6), max: Math.round(F * 1.6) };
  };

  /* ---------------- card effect calculation ---------------- */
  N.cardDef = (id) => D.CARDS[id];
  N.canPlay = function (s, id) {
    const c = D.CARDS[id];
    if (s.status !== 'active') return { ok: false, why: 'ended' };
    if (s.ap < c.cost) return { ok: false, why: 'ap' };
    if (c.reqTrust && s.trust < c.reqTrust) return { ok: false, why: 'trust' };
    if (id === 'staged_payment' && s.deal.kind !== 'buy') return { ok: false, why: 'kind' };
    if ((id === 'counter_offer' || id === 'compromise' || id === 'hard_stance') && s.deal.kind === 'alliance') return { ok: false, why: 'kind' };
    if (c.cond && s.conds.includes(c.cond) && id !== 'guarantees') return { ok: false, why: 'dup' };
    return { ok: true };
  };
  /** Pure calculation of a card's effect. display=true hides unrevealed hidden-interest modifiers. */
  N.calc = function (s, id, display) {
    const c = D.CARDS[id];
    const A = s.A, st = S().stats;
    const ai = ARCH_IDX[s.archId];
    const aff = c.aff[ai];
    const notes = [];
    let m = L.CharSys.cardBonus(c.cat);
    const d = { trust: 0, tension: 0, risk: 0, just: 0, value: 0, ask: 0, offer: 0 };
    Object.keys(c.eff).forEach((k) => { d[k] = c.eff[k]; });
    // affinity with archetype
    const affM = 1 + aff * 0.6;
    if (aff >= 0.5) notes.push({ k: 'an_like', good: true });
    if (aff <= -0.3) { notes.push({ k: 'an_dislike', good: false }); d.tension += -aff * 8; }
    // hidden interest
    const I = D.INTERESTS[s.interest];
    let intM = 1;
    if (I && (!display || s.revealed.interest)) {
      if (I.boost.includes(id)) { intM = 1.5; notes.push({ k: 'an_interest', good: true }); }
      if (I.dislike.includes(id)) { intM = 0.5; d.tension += 6; notes.push({ k: 'an_interestBad', good: false }); }
    }
    // repetition decay
    const uses = s.uses[id] || 0;
    const repM = Math.pow(0.65, uses);
    if (uses) notes.push({ k: 'an_repeat', good: false, p: { n: Math.round((1 - repM) * 100) } });
    // active listening boost
    let lisM = 1;
    if (s.boostNext && s.boostNext === c.cat) { lisM = 1.5; notes.push({ k: 'an_listen', good: true }); }
    // specials
    if (id === 'financial_argument' && !s.revealed.fair) { d.just *= 0.5; notes.push({ k: 'an_nodata', good: false }); }
    if (id === 'common_ground' && s.revealed.interest) { d.trust *= 1.5; d.value *= 2; }
    if (id === 'staged_payment' && s.conds.includes('guarantees')) d.risk = -4;
    if (id === 'reputation') {
      const ratio = U.clamp(S().prestige / Math.max(10, s.npc.prestige), 0, 2);
      d.trust += 3 + 5 * ratio; d.just += 4 + 6 * ratio;
      if (s.archId === 'distrustful' && s.trust < 35) { d.trust = -6; notes.push({ k: 'an_showoff', good: false }); }
    }
    if (id === 'competence') d.just += Math.min(22, 4 + (st.int + st.edu) * 1.1);
    // combos (order-dependent, once per negotiation)
    let combo = null;
    const last2 = s.played.slice(-2);
    D.COMBOS.forEach((cb) => {
      if (s.combos[cb.id]) return;
      if (cb.seq[2] === id && last2[0] === cb.seq[0] && last2[1] === cb.seq[1]) combo = cb;
    });
    let counterM = 1;
    if (combo) {
      notes.push({ k: 'an_combo', good: true, p: { name: L.tr(combo.n) } });
      if (combo.id === 'rational') { counterM = 1.6; d.just += 10; }
      if (combo.id === 'trust') { d.tension -= 15; d.risk -= 12; d.trust += 6; }
      if (combo.id === 'longterm') { d.value += 10; }
      if (combo.id === 'reputation') {
        if (S().prestige >= s.npc.prestige * 0.5) { counterM = 1.8; d.trust += 6; }
        else { counterM = 0.6; d.trust -= 10; notes.push({ k: 'an_bluff', good: false }); }
      }
    }
    // pressure: consecutive influence cards
    const prev = s.played[s.played.length - 1];
    if (c.cat === 'influence' && prev && D.CARDS[prev].cat === 'influence' && id !== 'competence') { d.tension += 6; notes.push({ k: 'an_pressure', good: false }); }
    if (id === 'hard_stance' && s.roundPlays.some((p) => ['guarantees', 'respect', 'partnership', 'long_term', 'compromise'].includes(p))) { d.trust -= 8; notes.push({ k: 'an_contradict', good: false }); }
    if (id === 'hard_stance' && s.tension > 60) { d.tension += 8; d.just *= 0.5; notes.push({ k: 'an_overheat', good: false }); }
    // apply multipliers: positive effects scale; negatives remain
    const pos = m * affM * intM * repM * lisM;
    const scaleGood = (v, goodIfPositive) => ((goodIfPositive ? v > 0 : v < 0) ? v * pos : v);
    d.trust = scaleGood(d.trust, true);
    d.just = scaleGood(d.just, true);
    d.value = scaleGood(d.value, true);
    d.risk = scaleGood(d.risk, false);
    if (d.tension < 0) d.tension *= pos;
    // tension modifiers
    if (d.tension > 0) {
      d.tension *= A.tensionSens * (1 - Math.min(0.3, st.end * 0.03));
      if (id === 'hard_stance') d.tension *= L.CharSys.perk('hardTension', 1) * (1 - L.Orgs.perk('influence') * 2);
    }
    if (s.managerMode && d.trust > 0) d.trust *= 0.6;
    // price movements
    if (s.deal.kind !== 'alliance') {
      const lim = N.limit(s);
      if (id === 'compromise') d.offer = Math.round((s.ask - s.offer) * 0.3);
      if (id === 'counter_offer') {
        const pct = U.clamp((0.08 + s.just / 100 * 0.35) * counterM * (1 + aff * 0.3) * repM, 0, 0.6);
        let mv = (s.offer - s.ask) * pct; // moves ask toward offer
        // never beyond NPC limit
        if (s.deal.kind === 'buy') mv = Math.max(mv, Math.min(0, lim - s.ask)); else mv = Math.min(mv, Math.max(0, lim - s.ask));
        d.ask = Math.round(mv);
      }
      if (id === 'hard_stance') {
        let mv = (s.offer - s.ask) * 0.12 * (s.tension > 60 ? 0.4 : 1);
        if (s.deal.kind === 'buy') mv = Math.max(mv, Math.min(0, lim - s.ask)); else mv = Math.min(mv, Math.max(0, lim - s.ask));
        d.ask = Math.round(mv);
      }
    }
    ['trust', 'tension', 'risk', 'just', 'value'].forEach((k) => { d[k] = Math.round(d[k] * 10) / 10; });
    return { d, notes, combo, reveal: c.reveal, cond: c.cond || (combo && combo.id === 'longterm' ? 'alliance' : null), extraCond: combo && combo.id === 'longterm' ? 'alliance' : null };
  };
  function score(d, s) {
    const F = Math.max(1, s.deal.fair);
    const priceGain = s.deal.kind === 'buy' ? (-d.ask) / F * 100 : d.ask / F * 100;
    return d.trust + d.just * 0.6 + d.value * 1.3 - d.tension * 0.6 - d.risk * 0.5 + priceGain * 0.8 - (d.offer ? Math.abs(d.offer) / F * 40 : 0);
  }

  N.play = function (s, handIdx) {
    const id = s.hand[handIdx];
    if (!id) return { ok: false };
    const can = N.canPlay(s, id);
    if (!can.ok) return can;
    const c = D.CARDS[id];
    const r = N.calc(s, id, false);
    const d = r.d;
    s.ap -= c.cost;
    s.trust = U.clamp(s.trust + d.trust, 0, 100);
    s.tension = U.clamp(s.tension + d.tension, 0, 100);
    s.risk = U.clamp(s.risk + d.risk, 0, 100);
    s.just = U.clamp(s.just + d.just, 0, 100);
    s.value = U.clamp(s.value + d.value, 0, 40);
    if (d.ask) s.ask = Math.round(s.ask + d.ask);
    if (d.offer) s.offer = Math.round(s.offer + d.offer);
    const newReveal = [];
    if (r.reveal && !s.revealed[r.reveal]) { s.revealed[r.reveal] = true; newReveal.push(r.reveal); }
    if (r.cond && !s.conds.includes(r.cond)) s.conds.push(r.cond);
    if (r.extraCond && !s.conds.includes(r.extraCond)) s.conds.push(r.extraCond);
    if (r.combo) s.combos[r.combo.id] = true;
    s.boostNext = c.boostNext || null;
    s.uses[id] = (s.uses[id] || 0) + 1;
    s.played.push(id); s.roundPlays.push(id);
    s.hand.splice(handIdx, 1); s.discard.push(id);
    s.counter = null;
    const sc = score(d, s);
    s.analysis.push({ id, sc, notes: r.notes, d, combo: r.combo ? r.combo.id : null, round: s.round });
    s.mood = sc > 7 ? 'happy' : sc < -1 ? 'annoyed' : 'think';
    let line;
    if (r.combo) line = L.t('sp_combo');
    else if (r.notes.some((n) => n.k === 'an_contradict')) line = L.t('sp_contradict');
    else if (r.notes.some((n) => n.k === 'an_pressure' || n.k === 'an_overheat')) line = L.t('sp_pressure');
    else if (r.notes.some((n) => n.k === 'an_showoff' || n.k === 'an_bluff')) line = L.t('sp_showoff');
    else if (newReveal.includes('interest')) line = L.t('sp_interest', { interest: L.tr(D.INTERESTS[s.interest].name).toLowerCase() });
    else if (sc > 7) line = L.t('sp_like_' + (U.hash(id + s.round) % 3));
    else if (sc < -1) line = L.t('sp_dislike_' + (U.hash(id + s.round) % 2));
    else line = L.t('sp_neutral_' + (U.hash(id + s.round) % 3));
    s.speech = line;
    pushLog(s, 'me', L.tr(c.n), 'card');
    pushLog(s, 'npc', line);
    if (s.tension >= 100) finish(s, 'fail', 'ex_walkout');
    return { ok: true, r, sc, reveal: newReveal };
  };

  N.redraw = function (s) {
    if (S().stats.dis < 8 || s.redrawn || s.ap < 1) return { ok: false };
    s.ap -= 1; s.redrawn = true;
    s.discard.push(...s.hand); s.hand = []; drawTo(s, 5);
    return { ok: true };
  };

  N.setOffer = function (s, v) {
    const b = N.priceBounds(s);
    s.offer = Math.round(U.clamp(v, b.min, b.max));
  };

  /* ---------------- proposals & NPC decisions ---------------- */
  N.propose = function (s) {
    if (s.status !== 'active') return { ok: false };
    if (s.ap < 1) return { ok: false, why: 'ap' };
    s.ap -= 1; s.proposals++;
    s.tension = U.clamp(s.tension + 3 * s.A.tensionSens, 0, 100);
    const A = s.A, F = Math.max(1, s.deal.fair);
    const kind = s.deal.kind;
    pushLog(s, 'me', kind === 'alliance' ? L.t('ng_proposeAlliance') : L.t('ng_proposeAt', { price: U.fmtMoney(s.offer) }), 'offer');
    if (kind === 'alliance') {
      const need = A.reqTrust + 10 - L.CharSys.perk('allianceBonus', 0);
      if (s.risk > A.maxRisk) return npcSay(s, 'sp_risk', 'annoyed', { tension: 5 });
      if (s.trust < need) return npcSay(s, 'sp_trustLow', 'think', { tension: 4 });
      if (s.value < 8) return npcSay(s, 'sp_allianceValue', 'think', { tension: 3 });
      return agree(s, 'success', 'ex_success_alliance');
    }
    const lim = N.limit(s);
    const p = s.offer;
    const meetsAsk = kind === 'buy' ? p >= s.ask : p <= s.ask;
    const priceOK = kind === 'buy' ? p >= lim : p <= lim;
    const riskOK = s.risk <= A.maxRisk;
    const trustOK = s.trust >= A.reqTrust;
    if (meetsAsk && riskOK && (s.archId === 'pragmatic' || s.trust >= A.reqTrust * 0.6)) return agree(s, verdictOutcome(s, p), 'ex_ask');
    if (priceOK) {
      if (!riskOK) return npcSay(s, 'sp_risk', 'think', { tension: 6 });
      if (!trustOK) return npcSay(s, 'sp_trustLow', 'think', { tension: 4 });
      return agree(s, verdictOutcome(s, p), 'ex_success');
    }
    const gap = Math.abs(p - lim) / F;
    if (gap <= 0.1 && s.tension < 85) {
      const counter = Math.round(kind === 'buy' ? lim + (s.ask - lim) * 0.35 : lim - (lim - s.ask) * 0.35);
      s.counter = counter;
      s.ask = kind === 'buy' ? Math.min(s.ask, counter) : Math.max(s.ask, counter);
      s.mood = 'think';
      s.speech = L.t('sp_counter', { price: U.fmtMoney(counter) });
      pushLog(s, 'npc', s.speech, 'counter');
      return { ok: true, counter };
    }
    const tUp = (8 + gap * 40) * A.tensionSens * (1 - Math.min(0.3, S().stats.end * 0.03));
    s.tension = U.clamp(s.tension + tUp, 0, 100);
    s.trust = U.clamp(s.trust - (gap > 0.25 ? 10 : 3), 0, 100);
    s.analysis.push({ id: '_offer', sc: -tUp, notes: [{ k: gap > 0.25 ? 'an_insult' : 'an_lowball', good: false }], d: { tension: tUp }, round: s.round });
    s.mood = 'annoyed';
    s.speech = L.t(gap > 0.25 ? 'sp_insult' : 'sp_priceFar');
    pushLog(s, 'npc', s.speech);
    if (s.tension >= 100) finish(s, 'fail', 'ex_walkout');
    return { ok: true, rejected: true };
  };
  function npcSay(s, key, mood, d) {
    if (d && d.tension) s.tension = U.clamp(s.tension + d.tension, 0, 100);
    s.mood = mood; s.speech = L.t(key); pushLog(s, 'npc', s.speech);
    if (s.tension >= 100) finish(s, 'fail', 'ex_walkout');
    return { ok: true, blocked: key };
  }
  function verdictOutcome(s, p) {
    const F = s.deal.fair;
    return (s.deal.kind === 'buy' ? p <= F : p >= F) ? 'success' : 'compromise';
  }
  N.acceptCounter = function (s) {
    if (!s.counter || s.status !== 'active') return { ok: false };
    if (s.deal.kind === 'buy') {
      const b = N.priceBounds(s);
      if (s.counter > b.max) { s.speech = L.t('ng_noFunds'); return { ok: false, why: 'funds' }; }
    }
    s.offer = s.counter;
    return agree(s, verdictOutcome(s, s.counter) === 'success' ? 'success' : 'compromise', 'ex_counter');
  };
  N.walkAway = function (s) { if (s.status === 'active' || s.status === 'agreed') { s.pending = null; finish(s, 'exit', 'ex_exit'); } };

  /* ---------------- agreement → confirmation → signing ----------------
     The other side agreeing does not move any money: the player first sees the final terms and the exact amounts
     (N.terms), then signs (N.confirm) or goes back to the table (N.reconsider). Execution happens once. */
  function agree(s, outcome, why) {
    s.status = 'agreed'; s.pending = { outcome, why };
    s.mood = 'happy'; s.speech = L.t('sp_agreeTerms'); pushLog(s, 'npc', s.speech, 'agree');
    return { ok: true, agreed: true };
  }
  N.terms = function (s) {
    const deal = s.deal, price = Math.round(s.offer), staged = s.conds.includes('staged'), invest = s.conds.includes('invest');
    const st = S();
    const t = { kind: deal.kind, price, share: deal.share, staged, invest, pay: 0, receive: 0, debt: 0, extra: 0, total: price, incomeH: 0, xp: 0, prestige: 0, ok: true, error: null, capBefore: Math.round(st.capital) };
    const o = deal.offerId ? L.Offers.get(deal.offerId) : null;
    if (deal.offerId && !o) { t.ok = false; t.error = 'gone'; }
    if (deal.kind === 'buy') {
      t.total = Math.round(price * (staged ? 1.03 : 1)); t.pay = staged ? Math.round(t.total * 0.6) : t.total; t.debt = t.total - t.pay;
      t.extra = invest ? Math.round(price * 0.1) : 0; t.xp = 40; t.prestige = 4;
      const nb = L.NPC.biz(deal.bizId);
      if (nb) t.incomeH = nb.netH * deal.share / 100 * (invest ? 1.1 : 1) * L.CharSys.perk('dividendMult', 1) * (1 + L.Orgs.perk('dividend'));
      if (L.NPC.soldShare(deal.bizId) + deal.share > L.D.BIZ_RULES.maxNpcStake) { t.ok = false; t.error = 'stake_limit'; }
      if (nb && !L.Biz.stakeable(nb)) { t.ok = false; t.error = 'civic'; }
      if (st.capital < t.pay + t.extra) { t.ok = false; t.error = 'funds'; }
    } else if (deal.kind === 'sell') {
      const contract = o && o.type === 'contract';
      t.contract = contract;
      t.receive = price; t.extra = invest ? Math.round(price * 0.1) : 0; t.xp = contract ? 15 : 40; t.prestige = contract ? 2 : 3;
      const b = L.Biz.get(deal.bizId);
      if (b && !contract) {
        t.incomeH = -L.Biz.stats(b).net * deal.share / 100;
        if (b.share - deal.share < L.D.BIZ_RULES.minOwnShare) { t.ok = false; t.error = 'min_share'; }
      }
      if (invest && st.capital + price < t.extra) { t.ok = false; t.error = 'funds'; }
    } else {
      t.xp = 50; t.prestige = 8;
      const al = st.alliances || [];
      if (al.length >= L.Biz.allianceMax() && !al.includes(deal.npcId)) { t.ok = false; t.error = 'alliance_limit'; }
    }
    t.capAfter = Math.round(t.capBefore - t.pay - t.extra + t.receive);
    return t;
  };
  N.confirm = function (s) {
    if (s.status !== 'agreed' || !s.pending) return { ok: false, why: 'state' };   // second tap / stale button
    const p = s.pending; s.pending = null;
    return finish(s, p.outcome, p.why);
  };
  N.reconsider = function (s) {
    if (s.status !== 'agreed') return { ok: false };
    s.status = 'active'; s.pending = null;
    s.tension = U.clamp(s.tension + 4 * s.A.tensionSens, 0, 100);
    s.mood = 'think'; s.speech = L.t('sp_reconsider'); pushLog(s, 'npc', s.speech);
    return { ok: true };
  };

  N.endRound = function (s) {
    if (s.status !== 'active') return;
    const A = s.A;
    // NPC turn
    const lim = s.deal.kind === 'alliance' ? 0 : N.limit(s);
    if (s.deal.kind !== 'alliance') {
      if (s.tension < 60) {
        const rate = A.concede * (0.4 + s.trust / 100);
        s.ask = Math.round(s.ask + (lim - s.ask) * rate);
      } else {
        s.ask = Math.round(s.ask + (s.deal.kind === 'buy' ? 1 : -1) * s.deal.fair * 0.02);
      }
    }
    s.tension = U.clamp(s.tension + (s.trust >= 50 ? -6 : 2), 0, 100);
    s.round++;
    s.roundPlays = [];
    // statement
    let key;
    if (s.tension >= 75) key = 'sp_r_tense';
    else if (s.risk > A.maxRisk) key = 'sp_r_risk';
    else if (s.trust < A.reqTrust) key = 'sp_r_trust';
    else if (s.deal.kind !== 'alliance' && Math.abs(s.offer - lim) / Math.max(1, s.deal.fair) > 0.12) key = 'sp_r_price';
    else key = 'sp_r_good';
    s.speech = L.t(key, { price: U.fmtMoney(s.ask) });
    s.mood = key === 'sp_r_good' ? 'happy' : key === 'sp_r_tense' ? 'annoyed' : 'think';
    pushLog(s, 'npc', s.speech, 'round');
    if (s.round > s.maxRounds) {
      // final decision
      if (s.counter) return finish(s, 'deferred', 'ex_deferred');
      const F = Math.max(1, s.deal.fair);
      const close = s.deal.kind === 'alliance' ? s.trust >= A.reqTrust : Math.abs(s.offer - lim) / F < 0.08;
      if (close && s.trust >= A.reqTrust * 0.8 && s.risk <= A.maxRisk + 10) { s.counter = s.deal.kind === 'alliance' ? 0 : Math.round(lim); return finish(s, 'deferred', 'ex_deferred'); }
      const why = s.risk > A.maxRisk ? 'ex_fail_risk' : s.trust < A.reqTrust ? 'ex_fail_trust' : 'ex_fail_price';
      return finish(s, 'fail', why);
    }
    const carry = S().stats.dis >= 4 ? Math.min(1, s.ap) : 0;
    s.ap = s.apMax + carry;
    drawTo(s, 5);
    if (s.tension >= 100) finish(s, 'fail', 'ex_walkout');
  };

  /* ---------------- finishing & execution ---------------- */
  function finish(s, outcome, why) {
    s.status = 'done'; s.outcome = outcome; s.why = why;
    s.mood = outcome === 'success' || outcome === 'compromise' ? 'happy' : outcome === 'fail' ? 'annoyed' : 'think';
    if (outcome === 'success' || outcome === 'compromise') {
      const r = execute(s);
      if (!r.ok) { s.outcome = 'fail'; s.why = 'ex_exec_' + (r.error || 'err'); s.mood = 'think'; }
    }
    const npcId = s.npc.id;
    if (s.outcome === 'fail') { L.NPC.rel(npcId, s.why === 'ex_walkout' ? -10 : -4); L.NPC.state(npcId).cool = L.Clock.now() + 2 * 3600000; }
    if (s.outcome === 'deferred') {
      L.NPC.rel(npcId, 2);
      // keep final terms as a pending offer the player can accept later
      const o = { id: U.uid('o'), npcId, ts: L.Clock.now(), expires: L.Clock.now() + 24 * 3600000, status: 'pending', deferred: true, risk: Math.round(s.risk) };
      if (s.deal.kind === 'buy') Object.assign(o, { type: 'sell_to_player', bizId: s.deal.bizId, share: s.deal.share, price: s.counter, fair: s.deal.fair });
      else if (s.deal.kind === 'sell') Object.assign(o, { type: s.deal.offerType === 'contract' ? 'contract' : 'buy_from_player', bizId: s.deal.bizId, share: s.deal.share, price: s.counter, fair: s.deal.fair });
      else Object.assign(o, { type: 'alliance', price: 0, fair: 0 });
      if (s.deal.offerId) { const old = L.Offers.get(s.deal.offerId); if (old) old.status = 'replaced'; }
      S().deals.offers.unshift(o);
    }
    if (s.outcome === 'exit') L.NPC.rel(npcId, -1);
    L.NPC.log(npcId, 'log_nego_' + s.outcome, { kind: L.t('dk_' + s.deal.kind) });
    S().deals.results.unshift({ id: s.deal.id, ts: L.Clock.now(), npcId, kind: s.deal.kind, outcome: s.outcome, price: s.offer, fair: s.deal.fair, rounds: Math.min(s.round, s.maxRounds), share: s.deal.share });
    if (S().deals.results.length > 50) S().deals.results.length = 50;
    S().stats_negos = (S().stats_negos || 0) + 1;
    L.Events.emit('nego', { outcome: s.outcome });
    L.SaveSystem.saveSoon();
    return { ok: true, outcome: s.outcome };
  }
  function execute(s) {
    if (s.executed || S().deals.done[s.deal.id]) return { ok: false, error: 'duplicate' };
    const deal = s.deal, price = Math.round(s.offer);
    const staged = s.conds.includes('staged'), invest = s.conds.includes('invest');
    if (deal.offerId) {
      // negotiated version of an incoming offer
      const o = L.Offers.get(deal.offerId);
      if (!o) return { ok: false, error: 'gone' };
      if (deal.kind === 'buy') {
        const total = Math.round(price * (staged ? 1.03 : 1)), upfront = staged ? Math.round(total * 0.6) : total, extra = invest ? Math.round(price * 0.1) : 0;
        if (S().capital < upfront + extra) return { ok: false, error: 'funds' };
        const h = L.Biz.addHolding(o.npcId, o.bizId, o.share, total + extra, invest ? 1.1 : 1);
        if (!h.ok) return h;
        L.Tx.apply({ capital: -(upfront + extra), xp: 40, prestige: 4 }, { reason: 'nego:buy', key: deal.id });
        if (staged) addDebt(total - upfront, 'stake');
        o.status = 'done'; o.final = price; o.via = 'nego'; S().deals.done['offer:' + o.id] = true;
      } else {
        if (invest && S().capital < Math.round(price * 0.1)) return { ok: false, error: 'funds' };
        const r = L.Offers.execute(o.id, price, 'nego');
        if (!r.ok) return r;
        if (invest) investBack(deal.bizId, price);
      }
    } else if (deal.kind === 'buy') {
      const total = Math.round(price * (staged ? 1.03 : 1)), upfront = staged ? Math.round(total * 0.6) : total, extra = invest ? Math.round(price * 0.1) : 0;
      if (S().capital < upfront + extra) return { ok: false, error: 'funds' };
      const h = L.Biz.addHolding(deal.npcId, deal.bizId, deal.share, total + extra, invest ? 1.1 : 1);
      if (!h.ok) return h;
      L.Tx.apply({ capital: -(upfront + extra), xp: 40, prestige: 4 }, { reason: 'nego:buy', key: deal.id });
      if (staged) addDebt(total - upfront, 'stake');
    } else if (deal.kind === 'sell') {
      if (invest && S().capital + price < Math.round(price * 0.1)) return { ok: false, error: 'funds' };
      const r = L.Biz.sellShare(deal.bizId, deal.share, price, deal.npcId);
      if (!r.ok) return r;
      L.Tx.apply({ xp: 40, prestige: 3 }, { reason: 'nego:sell', key: deal.id });
      if (invest) investBack(deal.bizId, price);
    } else if (deal.kind === 'alliance') {
      S().alliances = S().alliances || [];
      if (S().alliances.length >= L.Biz.allianceMax() && !S().alliances.includes(deal.npcId)) return { ok: false, error: 'alliance_limit' };
      if (!S().alliances.includes(deal.npcId)) S().alliances.push(deal.npcId);
      if (!S().social.contacts.includes(deal.npcId)) S().social.contacts.push(deal.npcId);
      L.Tx.apply({ xp: 50, prestige: 8 }, { reason: 'nego:alliance', key: deal.id });
    }
    s.executed = true;
    S().deals.done[deal.id] = true;
    L.NPC.rel(s.npc.id, s.conds.includes('alliance') ? 18 : 10);
    return { ok: true };
  }
  function addDebt(amount, label) { S().debts = S().debts || []; S().debts.push({ amount, left: amount, due: L.Clock.now() + 24 * 3600000, label }); }
  function investBack(bizId, price) { const b = L.Biz.get(bizId); if (!b) return; L.Tx.apply({ capital: -Math.round(price * 0.1) }, { reason: 'invest:' + bizId }); b.rep = Math.min(100, (b.rep || 50) + 6); }

  N.summary = function (s) {
    const helped = s.analysis.filter((a) => a.sc > 2).sort((a, b) => b.sc - a.sc).slice(0, 4);
    const hurt = s.analysis.filter((a) => a.sc < 0 || a.notes.some((n) => !n.good)).sort((a, b) => a.sc - b.sc).slice(0, 4);
    return { helped, hurt, combos: Object.keys(s.combos) };
  };

  /* ---------------- scene renderer ---------------- */
  N.Scene = function (canvas) {
    const ctx = canvas.getContext('2d');
    const self = { t: 0, lean: 0, npcLean: 0, session: null };
    self.resize = function () {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, (L.S.settings.quality === 'low') ? 1 : 2);
      canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
      self.dpr = dpr; self.W = r.width; self.H = r.height;
    };
    self.render = function (dt) {
      const s = self.session; if (!s) return;
      dt = isFinite(dt) ? Math.min(dt, 0.1) : 0;
      self.t = isFinite(self.t) ? self.t + dt : 0; const t = self.t;
      self.lean = Math.max(0, self.lean - dt * 2.2);
      self.npcLean = Math.max(0, self.npcLean - dt * 2.2);
      const W = self.W, H = self.H, d = self.dpr;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      drawBackdrop(ctx, s.location, W, H, t);
      const sc = Math.min(H / 330, W / 380) * 1.15;
      const tableY = H * 0.78;
      // characters (behind table)
      const me = Object.assign({}, S().char);
      L.Char.draw(ctx, me, W * 0.24, tableY + 92 * sc, sc, { yaw: 0.62, t, pose: 'table', expr: s.outcome === 'success' || s.outcome === 'compromise' ? 'happy' : 'neutral', lean: Math.sin(self.lean * Math.PI) * 1.3, watch: L.Prop.watchColor(), blinkSeed: 0.7 });
      L.Char.draw(ctx, s.npc.app, W * 0.76, tableY + 92 * sc, sc, { yaw: -0.62, t: t + 3, pose: 'table', expr: s.mood, lean: -Math.sin(self.npcLean * Math.PI) * 1.3, blinkSeed: 2.1 });
      drawTable(ctx, s, W, H, tableY, t, sc);
    };
    return self;
  };
  function drawBackdrop(ctx, loc, W, H, t) {
    let g;
    if (loc === 'terrace') {
      g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#E9B77E'); g.addColorStop(0.45, '#F3D8A9'); g.addColorStop(0.62, '#7FA9B6'); g.addColorStop(1, '#41707F');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      const sx = W * 0.62, sy = H * 0.5;
      const sg = ctx.createRadialGradient(sx, sy, 2, sx, sy, H * 0.35); sg.addColorStop(0, 'rgba(255,236,190,0.95)'); sg.addColorStop(1, 'rgba(255,236,190,0)');
      ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#FFF0C8'; ctx.beginPath(); ctx.arc(sx, sy, H * 0.06, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = 'rgba(255,240,200,0.5)'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 6; i++) { const y = H * 0.53 + i * 7; const w = 30 - i * 3 + Math.sin(t * 2 + i) * 4; ctx.beginPath(); ctx.moveTo(sx - w, y); ctx.lineTo(sx + w, y); ctx.stroke(); }
      // distant coast
      ctx.fillStyle = '#7E8F86'; ctx.beginPath(); ctx.moveTo(0, H * 0.5); ctx.quadraticCurveTo(W * 0.15, H * 0.43, W * 0.32, H * 0.5); ctx.closePath(); ctx.fill();
      // balustrade
      ctx.fillStyle = '#EFE5D2'; ctx.fillRect(0, H * 0.6, W, 8);
      for (let x = 6; x < W; x += 18) { ctx.fillStyle = '#E3D6BE'; ctx.beginPath(); ctx.ellipse(x, H * 0.66, 4, 9, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#D9CBB0'; ctx.fillRect(0, H * 0.7, W, H * 0.3);
      // string lights
      ctx.strokeStyle = 'rgba(40,30,20,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, H * 0.08); ctx.quadraticCurveTo(W / 2, H * 0.22, W, H * 0.08); ctx.stroke();
      for (let i = 0; i <= 14; i++) { const u = i / 14; const x = u * W, y = H * 0.08 + Math.sin(u * Math.PI) * H * 0.07; const gl = ctx.createRadialGradient(x, y, 0, x, y, 8); gl.addColorStop(0, 'rgba(255,226,160,0.9)'); gl.addColorStop(1, 'rgba(255,226,160,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill(); }
      L.World.tree(ctx, W * 0.06, H * 0.62, 'cypress', 1.4, t); L.World.tree(ctx, W * 0.95, H * 0.62, 'cypress', 1.5, t);
      return;
    }
    if (loc === 'club') {
      g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1C3A31'); g.addColorStop(1, '#0F241E');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // bookshelves
      for (let sx = 0; sx < W; sx += W / 3) {
        ctx.fillStyle = '#4A2F22'; ctx.fillRect(sx + 8, H * 0.05, W / 3 - 16, H * 0.6);
        for (let r = 0; r < 4; r++) {
          const y = H * 0.07 + r * H * 0.145;
          ctx.fillStyle = '#2E1C14'; ctx.fillRect(sx + 12, y, W / 3 - 24, H * 0.12);
          let x = sx + 14; let k = 0;
          while (x < sx + W / 3 - 18) { const bw = 4 + ((k * 7 + r * 3) % 5); const bh = H * 0.1 - ((k * 5) % 4) * 2; ctx.fillStyle = ['#702F3C', '#22344B', '#C5A36A', '#163B32', '#795640', '#E9DCC3'][(k + r) % 6]; ctx.fillRect(x, y + H * 0.12 - bh, bw, bh); x += bw + 1; k++; }
        }
      }
      // fireplace glow
      const fg = ctx.createRadialGradient(W / 2, H * 0.7, 5, W / 2, H * 0.7, W * 0.5); fg.addColorStop(0, 'rgba(255,170,90,' + (0.28 + Math.sin(t * 6) * 0.03) + ')'); fg.addColorStop(1, 'rgba(255,170,90,0)');
      ctx.fillStyle = fg; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#2A1A12'; ctx.fillRect(0, H * 0.68, W, H * 0.32);
      lampShade(ctx, W * 0.12, H * 0.18, t); lampShade(ctx, W * 0.88, H * 0.18, t);
      return;
    }
    if (loc === 'office') {
      g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2A3D55'); g.addColorStop(1, '#1A2738');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // window with skyline
      const wx = W * 0.2, ww = W * 0.6, wy = H * 0.06, wh = H * 0.55;
      const sky = ctx.createLinearGradient(0, wy, 0, wy + wh); sky.addColorStop(0, '#F0C890'); sky.addColorStop(1, '#C98F6A');
      ctx.fillStyle = sky; ctx.fillRect(wx, wy, ww, wh);
      for (let i = 0; i < 12; i++) { const bx = wx + i * ww / 12; const bh = wh * (0.25 + ((i * 37) % 50) / 100); ctx.fillStyle = i % 2 ? '#6A5A6A' : '#7D6B72'; ctx.fillRect(bx, wy + wh - bh, ww / 12 - 2, bh); ctx.fillStyle = 'rgba(255,230,170,0.5)'; for (let y = wy + wh - bh + 6; y < wy + wh - 4; y += 8) ctx.fillRect(bx + 3, y, 3, 3); }
      ctx.strokeStyle = '#11192A'; ctx.lineWidth = 6; ctx.strokeRect(wx, wy, ww, wh); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh); ctx.stroke();
      ctx.fillStyle = '#C5A36A'; ctx.fillRect(W * 0.03, H * 0.15, W * 0.12, H * 0.18); ctx.fillStyle = '#702F3C'; ctx.fillRect(W * 0.04, H * 0.165, W * 0.1, H * 0.15);
      ctx.fillStyle = '#14202E'; ctx.fillRect(0, H * 0.68, W, H * 0.32);
      return;
    }
    // restaurant
    g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#F1E2C6'); g.addColorStop(1, '#D9C3A0');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // arched windows
    [0.22, 0.78].forEach((u) => {
      const x = W * u, y = H * 0.1, w = W * 0.2, h = H * 0.5;
      const sky = ctx.createLinearGradient(0, y, 0, y + h); sky.addColorStop(0, '#E9A66E'); sky.addColorStop(1, '#F6D9A4');
      ctx.fillStyle = sky; ctx.beginPath(); ctx.moveTo(x - w / 2, y + h); ctx.lineTo(x - w / 2, y + w / 2); ctx.arc(x, y + w / 2, w / 2, Math.PI, 0); ctx.lineTo(x + w / 2, y + h); ctx.closePath(); ctx.fill();
      ctx.save(); ctx.clip(); L.World.tree(ctx, x - w * 0.2, y + h, 'cypress', 1.6, t); L.World.tree(ctx, x + w * 0.25, y + h + 4, 'cypress', 1.2, t); ctx.restore();
      ctx.strokeStyle = '#F7EFE0'; ctx.lineWidth = 5; ctx.stroke();
      ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + h); ctx.moveTo(x - w / 2, y + h * 0.55); ctx.lineTo(x + w / 2, y + h * 0.55); ctx.stroke();
    });
    ctx.fillStyle = '#702F3C'; ctx.fillRect(0, H * 0.62, W, H * 0.38);
    ctx.fillStyle = '#C5A36A'; ctx.fillRect(0, H * 0.62, W, 3);
    // pendant lamps
    [0.5].forEach((u) => lampShade(ctx, W * u, H * 0.12, t));
  }
  function lampShade(ctx, x, y, t) {
    ctx.strokeStyle = '#2A2A2A'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, y); ctx.stroke();
    const gl = ctx.createRadialGradient(x, y + 10, 2, x, y + 10, 70); gl.addColorStop(0, 'rgba(255,220,150,' + (0.45 + Math.sin(t * 2) * 0.02) + ')'); gl.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y + 10, 70, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#163B32'; ctx.beginPath(); ctx.moveTo(x - 14, y + 12); ctx.lineTo(x - 6, y); ctx.lineTo(x + 6, y); ctx.lineTo(x + 14, y + 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#FFE6B0'; ctx.beginPath(); ctx.ellipse(x, y + 12, 12, 3, 0, 0, Math.PI * 2); ctx.fill();
  }
  function drawTable(ctx, s, W, H, ty, t, sc) {
    const wood = s.location === 'restaurant' ? '#F7F1E6' : s.location === 'club' ? '#5A3A26' : s.location === 'office' ? '#3A2A20' : '#EFE5D2';
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(W / 2, ty + 8, W * 0.48, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(W * 0.04, ty + 2); ctx.lineTo(W * 0.96, ty + 2); ctx.lineTo(W * 1.02, H); ctx.lineTo(-W * 0.02, H); ctx.closePath();
    const g = ctx.createLinearGradient(0, ty, 0, H); g.addColorStop(0, U.shade(wood, 0.05)); g.addColorStop(1, U.shade(wood, -0.15));
    ctx.fillStyle = g; ctx.fill();
    ctx.fillStyle = U.shade(wood, 0.15); ctx.fillRect(W * 0.04, ty, W * 0.92, 4);
    if (s.location === 'restaurant') { ctx.fillStyle = 'rgba(112,47,60,0.85)'; ctx.fillRect(W * 0.38, ty + 2, W * 0.24, H - ty); }
    // cups
    const cup = (x, y, k) => {
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(x + 3, y + 3, 16 * k, 5 * k, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.ellipse(x, y, 15 * k, 5 * k, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#F8F4EC'; ctx.beginPath(); ctx.moveTo(x - 8 * k, y - 12 * k); ctx.lineTo(x + 8 * k, y - 12 * k); ctx.lineTo(x + 6 * k, y - 1 * k); ctx.lineTo(x - 6 * k, y - 1 * k); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5A3424'; ctx.beginPath(); ctx.ellipse(x, y - 12 * k, 8 * k, 2.4 * k, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#F8F4EC'; ctx.lineWidth = 2 * k; ctx.beginPath(); ctx.arc(x + 9 * k, y - 7 * k, 3 * k, -1.2, 1.2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 2; i++) { ctx.beginPath(); const ox = x - 2 + i * 4; ctx.moveTo(ox, y - 15 * k); ctx.bezierCurveTo(ox + Math.sin(t * 2 + i) * 4, y - 22 * k, ox - Math.sin(t * 2 + i) * 4, y - 26 * k, ox + Math.sin(t * 1.5) * 2, y - 32 * k); ctx.stroke(); }
    };
    const k = sc * 0.9;
    cup(W * 0.3, ty + 22 * k, k); cup(W * 0.7, ty + 22 * k, k);
    // documents & contract
    const dx = W / 2, dy = ty + 34 * k;
    const signed = s.outcome === 'success' || s.outcome === 'compromise';
    ctx.save(); ctx.translate(dx, dy); ctx.rotate(-0.06);
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(-34 * k + 3, -16 * k + 3, 68 * k, 40 * k);
    ctx.fillStyle = '#22344B'; ctx.fillRect(-38 * k, -14 * k, 70 * k, 42 * k);
    ctx.fillStyle = '#FBF8F1'; ctx.fillRect(-32 * k, -18 * k, 64 * k, 40 * k);
    ctx.fillStyle = 'rgba(30,30,30,0.35)'; for (let i = 0; i < 5; i++) ctx.fillRect(-26 * k, (-12 + i * 6) * k, (40 + (i % 2) * 10) * k, 1.4 * k);
    ctx.fillStyle = '#C5A36A'; ctx.beginPath(); ctx.arc(20 * k, 14 * k, 5 * k, 0, Math.PI * 2); ctx.fill();
    if (signed) { ctx.strokeStyle = '#1F3A6A'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-24 * k, 14 * k); ctx.bezierCurveTo(-18 * k, 6 * k, -12 * k, 20 * k, -4 * k, 12 * k); ctx.bezierCurveTo(0, 8 * k, 4 * k, 16 * k, 8 * k, 12 * k); ctx.stroke(); }
    ctx.restore();
    // pen
    ctx.strokeStyle = '#171C22'; ctx.lineWidth = 3 * k; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(dx + 40 * k, dy + 18 * k); ctx.lineTo(dx + 62 * k, dy + 4 * k); ctx.stroke();
    ctx.strokeStyle = '#C5A36A'; ctx.lineWidth = 3 * k; ctx.beginPath(); ctx.moveTo(dx + 58 * k, dy + 6.5 * k); ctx.lineTo(dx + 62 * k, dy + 4 * k); ctx.stroke();
    // candle / glass
    if (s.location === 'restaurant' || s.location === 'terrace') {
      const cx = W * 0.5, cy = ty + 8 * k;
      ctx.fillStyle = '#F6F0E2'; ctx.fillRect(cx - 3 * k, cy - 18 * k, 6 * k, 16 * k);
      const fl = ctx.createRadialGradient(cx, cy - 22 * k, 0, cx, cy - 22 * k, 24 * k); fl.addColorStop(0, 'rgba(255,210,130,0.6)'); fl.addColorStop(1, 'rgba(255,210,130,0)');
      ctx.fillStyle = fl; ctx.beginPath(); ctx.arc(cx, cy - 22 * k, 24 * k, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFD27A'; ctx.beginPath(); ctx.ellipse(cx + Math.sin(t * 9) * 0.6, cy - 22 * k, 2.2 * k, 4.5 * k, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  return N;
})();

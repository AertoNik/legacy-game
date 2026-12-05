/* LEGACY Alpha 1.0 — core: utilities, events, clock, state, transactions, save system */
'use strict';
window.L = window.L || {};

/* ---------------- Utilities ---------------- */
L.util = (function () {
  const U = {};
  U.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.uid = (p = 'id') => p + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  U.mulberry = function (seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  U.hash = function (str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };
  U.pick = (arr, r = Math.random) => arr[Math.floor(r() * arr.length)];
  U.fmtMoney = function (v, short) {
    v = Math.round(v);
    const neg = v < 0; v = Math.abs(v);
    let s;
    if (short && v >= 1e6) s = (v / 1e6).toFixed(v >= 1e7 ? 1 : 2).replace(/\.?0+$/, '') + 'M';
    else if (short && v >= 1e4) s = (v / 1e3).toFixed(v >= 1e5 ? 0 : 1).replace(/\.0$/, '') + 'K';
    else s = v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return (neg ? '−$' : '$') + s;
  };
  U.fmtNum = (v) => Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  U.pad = (n) => (n < 10 ? '0' : '') + n;
  U.fmtTime = function (sec) {
    sec = Math.max(0, Math.floor(sec));
    const m = Math.floor(sec / 60), s = sec % 60;
    if (m >= 60) return Math.floor(m / 60) + ':' + U.pad(m % 60) + ':' + U.pad(s);
    return U.pad(m) + ':' + U.pad(s);
  };
  U.dayKey = function (ts) {
    const d = new Date(ts);
    return d.getFullYear() + '-' + U.pad(d.getMonth() + 1) + '-' + U.pad(d.getDate());
  };
  U.weekKey = function (ts) {
    const d = new Date(ts); d.setHours(0, 0, 0, 0);
    const day = (d.getDay() + 6) % 7; // Monday = 0
    d.setDate(d.getDate() - day);
    return 'W' + U.dayKey(d.getTime());
  };
  U.daysBetween = function (k1, k2) {
    const a = new Date(k1 + 'T00:00:00'), b = new Date(k2 + 'T00:00:00');
    return Math.round((b - a) / 86400000);
  };
  U.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  U.shuffle = function (arr, r = Math.random) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  U.deepClone = (o) => JSON.parse(JSON.stringify(o));
  U.shade = function (hex, amt) { // amt -1..1
    let c = hex.replace('#', '');
    if (c.length === 3) c = c.split('').map((x) => x + x).join('');
    let r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
    if (amt < 0) { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
    else { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
    return '#' + [r, g, b].map((x) => U.clamp(Math.round(x), 0, 255).toString(16).padStart(2, '0')).join('');
  };
  U.mix = function (h1, h2, t) {
    const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const a = p(h1), b = p(h2);
    return '#' + a.map((x, i) => Math.round(x + (b[i] - x) * t).toString(16).padStart(2, '0')).join('');
  };
  U.rgba = function (hex, a) {
    const c = hex.replace('#', '');
    return 'rgba(' + parseInt(c.slice(0, 2), 16) + ',' + parseInt(c.slice(2, 4), 16) + ',' + parseInt(c.slice(4, 6), 16) + ',' + a + ')';
  };
  return U;
})();

/* ---------------- Event bus ---------------- */
L.Events = (function () {
  const map = {};
  return {
    on(ev, fn) { (map[ev] = map[ev] || []).push(fn); return () => this.off(ev, fn); },
    off(ev, fn) { if (map[ev]) map[ev] = map[ev].filter((f) => f !== fn); },
    emit(ev, data) { (map[ev] || []).slice().forEach((f) => { try { f(data); } catch (e) { console.warn('[event]', ev, e); } }); }
  };
})();

/* ---------------- Clock (supports dev time skip) ---------------- */
L.Clock = {
  now() { return Date.now() + ((L.S && L.S.meta && L.S.meta.timeOffset) || 0); },
  today() { return L.util.dayKey(L.Clock.now()); },
  week() { return L.util.weekKey(L.Clock.now()); }
};

/* ---------------- GameState ---------------- */
L.SAVE_VERSION = 6;  // v6 (Alpha 3.0): 20 Codex enterprises in five specialization paths + empire state; v5 (Alpha 2.1): appearance as catalog IDs
L.GameState = {
  create(mode) {
    const now = Date.now();
    return {
      v: L.SAVE_VERSION,
      mode: mode || 'normal',
      created: now,
      started: false,
      meta: { timeOffset: 0, lastTick: now, lastActiveDay: L.util.dayKey(now), tutorial: { step: 0, done: false, skipped: false }, absenceDays: 0, conservation: false },
      char: { name: '', gender: 'm', skin: 1, hairColor: 1, hair: 0, outfit: 0, palette: 0, look: 0, country: 'it', spec: 'entrepreneur', eyes: 0, brows: null, face: 0, beard: 0, glasses: false, acc1: true, acc2: true, mark: 0 },
      capital: 600, prestige: 0, xp: 0, level: 1,
      stats: { int: 1, dis: 1, end: 1, cha: 1, ent: 1, edu: 1 },
      tasks: { active: [], custom: [], completions: {}, history: [], daily: {}, timer: null, customCreatedToday: {} },
      businesses: [],
      holdings: [],
      listings: [],
      empire: { pts: {}, earned: {}, polBudget: 0, techs: [], inits: {}, initCount: 0, favours: {}, log: [] },
      property: { owned: ['res0'], residence: 'res0', car: null, items: [] },
      social: { contacts: [], interactions: [], npc: {} },
      deals: { done: {}, results: [], offers: [], pending: [] },
      deck: [],
      assistant: { strategy: 'balanced', maxDeal: 5000, minSellPct: 95, risk: 40, cats: { buy: true, sell: false, contract: true, alliance: true }, allowCounter: true, confirmBig: true, bigThreshold: 3000, log: [] },
      orgs: [],
      sub: 'free',
      vacation: { active: false, since: null, usedDays: 0 },
      activity: { days: {} },
      effHistory: [],
      ledger: [],
      notifications: [],
      settings: { lang: 'ru', quality: 'auto', volume: 0.7, music: 0.35, muted: false }
    };
  }
};

/* ---------------- Save migration to Alpha 3.0 (v6) ----------------
   * own Alpha 2.x enterprises: the same kind of venue of the player's path is converted in place (entrepreneur:
     cafe→E01, restaurant→E02, hotel→E03, level/staff/manager/share/partners/stored income kept); every other one stays
     a "legacy asset" — it keeps earning with its 2.x figures and can be sold to the city at full valuation;
   * stakes in NPC enterprises: the NPC roster now runs path enterprises, so each stake moves to the same owner's
     enterprise (share and paid cost kept, stake limits respected); a stake that cannot move is refunded at its cost;
   * listings / incoming offers that point to renamed enterprises are updated, offers for vanished ones expire.
   The report is kept in meta.v6 and shown once after loading. */
L.Migrate = {
  v6(out) {
    const D = L.D, spec = D.PATHS[out.char.spec] ? out.char.spec : 'entrepreneur';
    const map = D.LEGACY_MAP[spec] || {}, idMap = {};
    const rep = { converted: [], legacy: [], moved: 0, refunded: 0, expired: 0 };
    out.businesses.forEach((b) => {
      if (D.BUSINESS[b.type] || !D.LEGACY_BIZ[b.type]) return;
      const to = map[b.type];
      if (to && !out.businesses.some((x) => x.type === to)) { idMap[b.id] = to; rep.converted.push([b.type, to]); b.type = to; b.id = to; }
      else rep.legacy.push(b.type);
    });
    (out.listings || []).forEach((l) => { if (idMap[l.bizId]) l.bizId = idMap[l.bizId]; });
    const offers = (out.deals && out.deals.offers) || [];
    offers.forEach((o) => { if (o.bizId && idMap[o.bizId]) o.bizId = idMap[o.bizId]; });
    const live = (o) => o.status === 'new' || o.status === 'pending';
    if (L.NPC && L.NPC.raw) {
      offers.forEach((o) => { if (live(o) && o.type === 'sell_to_player' && !L.NPC.biz(o.bizId)) { o.status = 'expired'; rep.expired++; } });
      const keep = [], npcState = (out.social && out.social.npc) || {};
      (out.holdings || []).forEach((h) => {
        if (L.NPC.biz(h.bizId)) { keep.push(h); return; }
        const n = L.NPC.raw(h.npcId), nb = n && n.biz.find((x) => L.Biz.stakeable(x));
        const st = npcState[h.npcId] || (npcState[h.npcId] = { rel: 0, sold: {}, days: 0 });
        st.sold = st.sold || {};
        const old = st.sold[h.bizId] || 0; delete st.sold[h.bizId];
        if (!nb) { out.capital += Math.round(h.cost || 0); rep.refunded++; return; }
        const room = D.BIZ_RULES.maxNpcStake - (st.sold[nb.id] || 0), take = Math.min(h.share, room);
        if (take < h.share) out.capital += Math.round((h.cost || 0) * (h.share - take) / h.share);
        if (take <= 0) { rep.refunded++; return; }
        const ex = keep.find((x) => x.bizId === nb.id);
        if (ex) { ex.share += take; ex.cost += Math.round((h.cost || 0) * take / h.share); }
        else { h.cost = Math.round((h.cost || 0) * take / h.share); h.share = take; h.bizId = nb.id; keep.push(h); }
        st.sold[nb.id] = (st.sold[nb.id] || 0) + take; void old;
        rep.moved++;
      });
      out.holdings = keep;
    }
    out.meta.v6 = rep;
    return rep;
  }
};

/* ---------------- Transactions: the only path for balance/asset changes ---------------- */
L.Tx = {
  /**
   * delta: { capital, prestige, xp, stats:{int:1} }
   * opts: { reason, key (unique id to prevent double application), silent }
   * returns { ok, error }
   */
  apply(delta, opts) {
    const S = L.S; opts = opts || {};
    if (opts.key) {
      S.ledgerKeys = S.ledgerKeys || {};
      if (S.ledgerKeys[opts.key]) return { ok: false, error: 'duplicate' };
    }
    const dc = Math.round(delta.capital || 0);
    if (!isFinite(dc)) return { ok: false, error: 'invalid' };
    if (S.capital + dc < 0) return { ok: false, error: 'funds' };
    S.capital += dc;
    if (delta.prestige) S.prestige = Math.max(0, Math.round((S.prestige + delta.prestige) * 10) / 10);
    let leveled = 0;
    if (delta.xp) {
      S.xp += Math.round(delta.xp);
      while (S.xp >= L.Tx.xpForLevel(S.level + 1)) { S.level++; leveled++; }
    }
    if (delta.stats) for (const k in delta.stats) if (S.stats[k] != null) S.stats[k] = Math.max(0, S.stats[k] + delta.stats[k]);
    if (opts.key) S.ledgerKeys[opts.key] = 1;
    S.ledger.unshift({ ts: L.Clock.now(), c: dc, p: delta.prestige || 0, r: opts.reason || '' });
    if (S.ledger.length > 250) S.ledger.length = 250;
    L.Events.emit('state', { delta, opts });
    if (leveled) L.Events.emit('levelup', S.level);
    if (dc && !opts.silent) L.Events.emit('capital', dc);
    L.SaveSystem.saveSoon();
    return { ok: true, leveled };
  },
  xpForLevel(lv) { return lv <= 1 ? 0 : Math.round(120 * Math.pow(lv - 1, 1.55)); },
  canAfford(v) { return L.S.capital >= v; }
};

/* ---------------- Save system ---------------- */
L.SaveSystem = {
  KEYS: { normal: 'legacy_alpha_save', demo: 'legacy_alpha_demo' },
  PREFS: 'legacy_alpha_prefs',
  _t: null,
  has(mode) {
    let raw = null;
    try { raw = localStorage.getItem(this.KEYS[mode]); if (!raw) return false; const o = JSON.parse(raw); return !!(o && o.started); } catch (e) {
      // unreadable save: keep a copy under a backup key, free the slot and let the UI tell the player
      try { if (raw) { localStorage.setItem(this.KEYS[mode] + '_corrupt_' + Date.now(), raw); localStorage.removeItem(this.KEYS[mode]); } } catch (_) { /* storage full or blocked */ }
      this.corrupted = mode;
      return false;
    }
  },
  load(mode) {
    try {
      const raw = localStorage.getItem(this.KEYS[mode]);
      if (!raw) return null;
      const data = JSON.parse(raw);
      return this.validate(data, mode);
    } catch (e) {
      console.warn('Save corrupted, backing up', e);
      try { localStorage.setItem(this.KEYS[mode] + '_corrupt_' + Date.now(), localStorage.getItem(this.KEYS[mode])); } catch (_) { /* ignore */ }
      return null;
    }
  },
  validate(data, mode) {
    if (!data || typeof data !== 'object') return null;
    const base = L.GameState.create(mode);
    // shallow+1 merge to fill missing fields after version changes
    const out = Object.assign({}, base, data);
    for (const k of ['meta', 'char', 'stats', 'tasks', 'property', 'social', 'deals', 'assistant', 'vacation', 'activity', 'settings', 'empire']) {
      out[k] = Object.assign({}, base[k], data[k] || {});
    }
    out.meta.tutorial = Object.assign({}, base.meta.tutorial, (data.meta || {}).tutorial || {});
    out.assistant.cats = Object.assign({}, base.assistant.cats, (data.assistant || {}).cats || {});
    if (!Array.isArray(out.businesses)) out.businesses = [];
    if (!Array.isArray(out.holdings)) out.holdings = [];
    if (!Array.isArray(out.deck)) out.deck = [];
    if (!isFinite(out.capital) || out.capital < 0) out.capital = 0;
    if (!isFinite(out.prestige) || out.prestige < 0) out.prestige = 0;
    out.businesses.forEach((b) => { b.share = L.util.clamp(b.share == null ? 100 : b.share, 0, 100); b.level = L.util.clamp(b.level || 1, 1, 5); });
    out.holdings = out.holdings.filter((h) => h && h.share > 0 && h.share <= 100);
    // v3 → v4: appearance fields are filled by the merge above; brows follow gender when never chosen
    if ((data.v | 0) < 4) { out.meta.migratedFrom = data.v | 0; if (out.char.brows == null) out.char.brows = out.char.gender === 'f' ? 2 : 0; }
    // v4 → v5: catalog IDs are derived from the old index fields (same outfit / hair / accessories where the pack has them);
    // progress, name, country and specialization are untouched. Without the character module the IDs are filled on first render.
    if ((data.v | 0) < 5) {
      if (out.meta.migratedFrom == null) out.meta.migratedFrom = data.v | 0;
      if (L.Chars && out.char.av !== 2) { try { out.char = L.Chars.migrate(out.char); } catch (e) { console.warn('appearance migration skipped', e); } }
    }
    // v5 → v6 (Alpha 3.0): enterprises become the 20 Codex buildings of the five paths; nothing is deleted without compensation
    if ((data.v | 0) < 6 && L.Migrate) {
      if (out.meta.migratedFrom == null) out.meta.migratedFrom = data.v | 0;
      try { L.Migrate.v6(out); } catch (e) { console.warn('v6 migration incomplete', e); }
    }
    if (out.char && out.char._dropped) delete out.char._dropped;
    out.v = L.SAVE_VERSION;
    out.mode = mode;
    return out;
  },
  save() {
    if (!L.S || !L.S.started) return;
    try {
      L.S.meta.savedAt = Date.now();
      localStorage.setItem(this.KEYS[L.S.mode], JSON.stringify(L.S));
    } catch (e) { console.warn('save failed', e); }
  },
  saveSoon() {
    clearTimeout(this._t);
    this._t = setTimeout(() => this.save(), 300);
  },
  reset(mode) { localStorage.removeItem(this.KEYS[mode]); },
  prefs() {
    try { return JSON.parse(localStorage.getItem(this.PREFS)) || {}; } catch (e) { return {}; }
  },
  setPrefs(p) { try { localStorage.setItem(this.PREFS, JSON.stringify(Object.assign(this.prefs(), p))); } catch (e) { /* ignore */ } }
};

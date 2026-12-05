/* LEGACY — UIManager core: screens, HUD, modals, toasts, rewards, start & creation flow, world tab */
'use strict';
L.UI = (function () {
  const U = L.util, D = L.D;
  const UI = {};
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  UI.$ = $; UI.$$ = $$;
  const S = () => L.S;
  const t = (k, p) => L.t(k, p);
  const tr = (o) => L.tr(o);
  const ic = (n, c, s) => L.icon(n, c, s);
  const money = (v, sh) => U.fmtMoney(v, sh);
  UI.money = money; UI.ic = ic;

  UI.state = { screen: null, tab: 'world', sub: {}, creation: null, world: null, previewYaw: 0.35, selected: null };
  const acts = {};
  UI.acts = acts;
  UI.on = function (name, fn) { acts[name] = fn; };
  /** run an action handler directly (same as tapping a [data-act] element) */
  UI.act = function (name, data) { const fn = acts[name]; if (fn) fn(data || {}, null); };

  /* ---------------- generic helpers ---------------- */
  UI.flag = function (c) { return '<span class="flag flag-' + c + '" title="' + U.esc(tr(D.COUNTRIES[c].name)) + '"></span>'; };
  UI.npcBadge = function () { return '<span class="badge npc">NPC</span>'; };
  UI.statusDot = function (st) { return '<span class="sdot s-' + st + '" title="' + U.esc(t('st_' + st)) + '"></span>'; };
  UI.bar = function (v, max, cls) { const p = U.clamp(max ? v / max : 0, 0, 1) * 100; return '<div class="bar ' + (cls || '') + '"><i style="width:' + p.toFixed(1) + '%"></i></div>'; };
  UI.seg = function (name, items, cur) {
    return '<div class="seg" role="tablist">' + items.map(([id, label]) => '<button class="seg-b' + (id === cur ? ' on' : '') + '" data-act="seg" data-seg="' + name + '" data-v="' + id + '">' + label + '</button>').join('') + '</div>';
  };
  UI.on('seg', (d) => { UI.state.sub[d.seg] = d.v; L.Audio.play('click'); UI.refresh(); });
  UI.empty = function (txt, icon) { return '<div class="empty">' + ic(icon || 'info', '', 28) + '<p>' + txt + '</p></div>'; };
  UI.rankName = () => L.CharSys.rank().name;

  /* ---------------- toasts ---------------- */
  UI.toast = function (msg, kind) {
    const host = $('#toasts');
    const el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.innerHTML = (kind === 'err' ? ic('info', '', 18) : kind === 'good' ? ic('check', '', 18) : ic('sparkle', '', 18)) + '<span>' + msg + '</span>';
    host.appendChild(el);
    requestAnimationFrame(() => el.classList.add('in'));
    setTimeout(() => { el.classList.remove('in'); setTimeout(() => el.remove(), 350); }, 2600);
    if (host.children.length > 3) host.firstChild.remove();
  };
  UI.err = function (code, extra) { L.Audio.play('error'); UI.toast(t('e_' + code, extra) || code, 'err'); };

  /* ---------------- modals ---------------- */
  let modalStack = [];
  UI.modal = function (o) {
    const host = $('#modals');
    const el = document.createElement('div');
    el.className = 'modal-wrap ' + (o.sheet ? 'sheet ' : '') + (o.cls || '');
    el.innerHTML = '<div class="modal-bg" data-act="modalClose"></div><div class="modal" role="dialog" aria-modal="true">' +
      '<div class="modal-h">' + (o.icon ? '<span class="mi">' + ic(o.icon, '', 20) + '</span>' : '') + '<h3>' + (o.title || '') + '</h3><button class="icon-btn" data-act="modalClose" aria-label="close">' + ic('close') + '</button></div>' +
      '<div class="modal-b"></div></div>';
    host.appendChild(el);
    const m = { el, o, body: $('.modal-b', el) };
    m.set = function (html) { const st = m.body.scrollTop; m.body.innerHTML = html; m.body.scrollTop = st; if (o.after) o.after(m); };
    m.close = function () { if (m.closed) return; m.closed = true; el.classList.remove('in'); modalStack = modalStack.filter((x) => x !== m); setTimeout(() => { el.remove(); if (L.Tutorial) L.Tutorial.update(); }, 260); if (o.onClose) o.onClose(); L.Audio.play('close'); };
    m.refresh = function () { if (o.render) m.set(o.render(m)); };
    if (o.render) m.set(o.render(m)); else m.set(o.html || '');
    modalStack.push(m);
    requestAnimationFrame(() => { el.classList.add('in'); if (L.Tutorial) setTimeout(() => L.Tutorial.update(), 320); });
    L.Audio.play('open');
    return m;
  };
  UI.top = () => modalStack[modalStack.length - 1];
  UI.closeAll = () => modalStack.slice().forEach((m) => m.close());
  UI.on('modalClose', (d, el) => { const w = el.closest('.modal-wrap'); const m = modalStack.find((x) => x.el === w); if (m) m.close(); });
  UI.refreshModals = function () { modalStack.forEach((m) => { if (m.o.live) m.refresh(); }); };
  UI.confirm = function (title, text, okLabel, fn, danger) {
    const m = UI.modal({ title, cls: 'small', html: '<p class="muted">' + text + '</p><div class="row end gap"><button class="btn ghost" data-act="modalClose">' + t('cancel') + '</button><button class="btn ' + (danger ? 'danger' : 'gold') + '" data-act="confirmOk">' + okLabel + '</button></div>' });
    m.ok = fn;
    return m;
  };
  UI.on('confirmOk', (d, el) => { const m = UI.top(); if (m && m.ok) { const fn = m.ok; m.close(); fn(); } });

  /* ---------------- reward popup ---------------- */
  UI.reward = function (r) {
    const host = $('#fx');
    const el = document.createElement('div');
    el.className = 'reward';
    const stats = Object.keys(r.stats || {}).map((k) => '<span class="rw-chip" style="--c:' + D.STATS[k].color + '">' + ic(D.STATS[k].icon, '', 16) + ' +' + r.stats[k] + ' ' + tr(D.STATS[k].name) + '</span>').join('');
    el.innerHTML = '<div class="rw-card"><div class="rw-rays"></div><div class="rw-ic">' + ic(r.icon || 'check', '', 34) + '</div><div class="rw-t">' + (r.title || t('reward')) + '</div>' +
      (r.sub ? '<div class="rw-s">' + r.sub + '</div>' : '') +
      '<div class="rw-row">' + (r.cash ? '<span class="rw-big gold">' + ic('coin', '', 22) + ' <b data-count="' + r.cash + '">+$0</b></span>' : '') +
      (r.xp ? '<span class="rw-chip xp">' + ic('star', '', 16) + ' +' + r.xp + ' XP</span>' : '') +
      (r.prestige ? '<span class="rw-chip pr">' + ic('laurel', '', 16) + ' +' + r.prestige + '</span>' : '') + '</div>' +
      (stats ? '<div class="rw-row">' + stats + '</div>' : '') + (r.note ? '<div class="rw-note">' + r.note + '</div>' : '') + '</div>';
    host.appendChild(el);
    requestAnimationFrame(() => el.classList.add('in'));
    const b = $('[data-count]', el);
    if (b) { const target = +b.dataset.count; const t0 = performance.now(); const step = (now) => { const k = Math.min(1, (now - t0) / 700); b.textContent = '+' + money(target * (1 - Math.pow(1 - k, 3))).replace('$', '$'); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }
    UI.coinBurst(r.cash ? 14 : 6);
    const close = () => { el.classList.remove('in'); setTimeout(() => el.remove(), 300); };
    el.addEventListener('click', close);
    setTimeout(close, 2300);
  };
  UI.coinBurst = function (n) {
    const q = (L.S && L.S.settings.quality) || 'auto';
    if (q === 'low') n = Math.min(n, 5);
    const host = $('#fx'); const target = $('.hud .cap');
    const tr0 = target ? target.getBoundingClientRect() : { left: 40, top: 20, width: 10, height: 10 };
    const app = $('#app').getBoundingClientRect();
    for (let i = 0; i < n; i++) {
      const c = document.createElement('div'); c.className = 'coin-fx';
      const sx = app.left + app.width / 2 + (Math.random() - 0.5) * 80, sy = app.top + app.height * 0.45 + (Math.random() - 0.5) * 40;
      c.style.left = (sx - app.left) + 'px'; c.style.top = (sy - app.top) + 'px';
      host.appendChild(c);
      const dx = tr0.left + tr0.width / 2 - sx, dy = tr0.top + tr0.height / 2 - sy;
      setTimeout(() => { c.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(.5)'; c.style.opacity = '0.2'; }, 30 + i * 35);
      setTimeout(() => c.remove(), 900 + i * 35);
    }
    if (n) setTimeout(() => { const cap = $('.hud .cap'); if (cap) { cap.classList.remove('pop'); void cap.offsetWidth; cap.classList.add('pop'); } L.Audio.play('coin'); }, 650);
  };

  /* ---------------- screen switching ---------------- */
  UI.go = function (name) {
    const stage = $('#stage');
    const prev = stage.firstElementChild;
    const el = document.createElement('div');
    el.className = 'screen scr-' + name;
    UI.state.screen = name;
    // new screen goes first in DOM so global queries resolve to it while the old one fades out on top
    if (prev) { stage.insertBefore(el, prev); prev.classList.add('out'); prev.style.pointerEvents = 'none'; } else stage.appendChild(el);
    (UI.screens[name])(el);
    requestAnimationFrame(() => el.classList.add('in'));
    if (prev) setTimeout(() => { if (prev._cleanup) prev._cleanup(); prev.remove(); }, 380);
    L.Audio.play('tab');
  };
  UI.screens = {};

  /* ---------------- START screen ---------------- */
  UI.screens.start = function (el) {
    const hasSave = L.SaveSystem.has('normal'), hasDemo = L.SaveSystem.has('demo');
    if (L.SaveSystem.corrupted) { const m = L.SaveSystem.corrupted; L.SaveSystem.corrupted = null; setTimeout(() => UI.toast(t('saveCorrupt'), m === 'demo' ? 'info' : 'err'), 600); }
    el.innerHTML = '<canvas class="bg-world"></canvas><div class="start-shade"></div>' +
      '<div class="start-top"><button class="pill" data-act="lang">' + ic('globe', '', 16) + ' ' + (L.lang() === 'ru' ? 'RU' : 'EN') + '</button><button class="pill" data-act="muteToggle">' + ic(L.prefs().muted ? 'mute' : 'volume', '', 16) + '</button></div>' +
      '<div class="start-c"><div class="logo"><div class="logo-crest">' + crestSVG() + '</div><h1>LEGACY</h1><div class="logo-line"></div><p class="slogan">Build Yourself. Build Your Empire.</p></div>' +
      '<div class="start-btns">' +
      (hasSave ? '<button class="btn gold xl" data-act="continue">' + ic('play', '', 20) + t('continue') + '</button>' : '') +
      '<button class="btn ' + (hasSave ? 'cream' : 'gold') + ' xl" data-act="newJourney">' + ic('flag', '', 20) + t('newJourney') + '</button>' +
      '<button class="btn glass xl" data-act="investorDemo">' + ic('sparkle', '', 20) + t('investorDemo') + (hasDemo ? ' <small>· ' + t('continueShort') + '</small>' : '') + '</button>' +
      '</div><p class="start-note">' + t('startNote') + '</p></div><div class="ver">Alpha 3.0</div>';
    // backdrop world
    const tmpState = L.S;
    if (!L.S) L.S = L.GameState.create('normal');
    const w = L.World.create($('.bg-world', el), { interactive: false, autoPan: true });
    const minute = Math.floor(Date.now() / 60000);
    w.setModel(L.World.sampleModel(L.D.PATH_ORDER[minute % 5], ['it', 'fr', 'uk', 'us'][minute % 4], 3, { residence: 4, car: 'car3' }));
    w.cam.z = w.fitZ * 1.7;
    if (!tmpState) L.S = null;
    UI.state.bgWorld = w;
    el._cleanup = () => { w.destroy(); if (UI.state.bgWorld === w) UI.state.bgWorld = null; };
  };
  function crestSVG() {
    return '<svg viewBox="0 0 64 64" width="64" height="64"><defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E9CE94"/><stop offset="1" stop-color="#A9844A"/></linearGradient></defs>' +
      '<path d="M32 4l22 8v18c0 14-10 24-22 30C20 54 10 44 10 30V12z" fill="#163B32" stroke="url(#cg)" stroke-width="3"/>' +
      '<path d="M20 40V22l6 8 6-10 6 10 6-8v18z" fill="url(#cg)"/><rect x="20" y="42" width="24" height="3.5" rx="1.5" fill="url(#cg)"/></svg>';
  }
  UI.on('lang', () => { L.setLang(L.lang() === 'ru' ? 'en' : 'ru'); UI.go(UI.state.screen === 'start' ? 'start' : UI.state.screen); });
  UI.on('muteToggle', () => { const p = L.prefs(); L.setPref('muted', !p.muted); L.Audio.unlock(); L.Audio.applySettings(); UI.go('start'); });
  UI.on('continue', () => { L.Game.load('normal'); });
  UI.on('newJourney', () => {
    if (L.SaveSystem.has('normal')) UI.confirm(t('newJourney'), t('overwriteWarn'), t('startOver'), () => UI.beginCreation(), true);
    else UI.beginCreation();
  });
  UI.on('investorDemo', () => { L.Game.startDemo(); });

  /* ---------------- CHARACTER CREATION / APPEARANCE EDITOR ----------------
     Alpha 2.1: the Codex character library (L.Chars). Every option is a real catalog item or a real material colour;
     all looks are free and purely cosmetic. The index fields of Alpha 2.0 are kept in sync for the fallback renderers. */
  const CH = () => L.Chars;
  const STARTS = [
    { k: 'look_oldmoney', m: { outfitId: 'M01', hairId: 'MH01', faceId: 'MF01', acc: { chest: 'A17_male' } }, f: { outfitId: 'F01', hairId: 'FH01', faceId: null, acc: { ears: 'A14_female', chest: 'A17_female' } } },
    { k: 'look_founder', m: { outfitId: 'M09', hairId: 'MH04', faceId: null, acc: { wrist: 'A04_male' } }, f: { outfitId: 'F09', hairId: 'FH05', faceId: null, acc: { wrist: 'A04_female', ears: 'A15_female' } } },
    { k: 'look_med', m: { outfitId: 'M07', hairId: 'MH05', faceId: null, acc: { eyes: 'A11_male', wrist: 'A01_male' } }, f: { outfitId: 'F07', hairId: 'FH04', faceId: null, acc: { eyes: 'A11_female', neck: 'A20_female' } } },
    { k: 'look_city', m: { outfitId: 'M08', hairId: 'MH02', faceId: null, acc: { wrist: 'A03_male', eyes: 'A09_male' } }, f: { outfitId: 'F08', hairId: 'FH02', faceId: null, acc: { wrist: 'A03_female', ears: 'A15_female' } } },
    { k: 'look_gala', m: { outfitId: 'M10', hairId: 'MH02', faceId: 'MF01', acc: { wrist: 'A03_male', finger: 'A12_male' } }, f: { outfitId: 'F10', hairId: 'FH06', faceId: null, acc: { ears: 'A14_female', neck: 'A16_female' } } }
  ];
  const SLOTS = ['wrist', 'eyes', 'finger', 'ears', 'neck', 'chest', 'head'];
  function fresh(base) {
    const C = CH();
    const a = C ? C.migrate({ name: base.name || '', gender: base.gender || 'm', skin: base.skin == null ? 1 : base.skin, country: base.country || 'it', spec: base.spec || 'entrepreneur' }) : Object.assign({}, base);
    return a;
  }
  function syncLegacy(a) { const C = CH(); if (C) Object.assign(a, C.legacy(a)); return a; }
  UI.beginCreation = function (editMode) {
    const C = CH();
    let base;
    if (editMode) base = C ? C.norm(S().char) : Object.assign({}, S().char);
    else base = fresh({ name: '', gender: 'm', skin: 1, country: 'it', spec: 'entrepreneur' });
    delete base._dropped;
    syncLegacy(base);
    UI.state.creation = { app: base, orig: JSON.stringify(base), edit: !!editMode, tab: 'char', filter: 'all' };
    UI.state.previewZoom = 0;
    if (!editMode) { L.S = L.GameState.create('normal'); L.S.settings = Object.assign(L.S.settings, L.prefs()); }
    UI.go('create');
  };
  UI.screens.create = function (el) {
    const cr = UI.state.creation;
    el.innerHTML = '<div class="cr-head"><button class="icon-btn" data-act="crBack" aria-label="' + t('cancel') + '">' + ic('back') + '</button><div><div class="step">' + (cr.edit ? t('wardrobe') : t('step', { n: 1, m: 3 })) + '</div><h2>' + (cr.edit ? t('appearance') : t('createHero')) + '</h2></div></div>' +
      '<div class="cr-stage"><canvas class="cr-canvas"></canvas>' +
      '<div class="cr-tools"><div class="cr-poses">' + [['idle', 'poseIdle'], ['greet', 'poseGreet'], ['walk', 'poseWalk']].map(([v, k]) => '<button class="cr-tool' + (v === (cr.pose || 'idle') ? ' on' : '') + '" data-act="crPose" data-v="' + v + '">' + t(k) + '</button>').join('') + '</div>' +
      '<button class="cr-tool" data-act="crZoom">' + ic('eye', '', 14) + '<span>' + (UI.state.previewZoom ? t('zoomBody') : t('zoomFace')) + '</span></button></div>' +
      '<div class="cr-rot"><button class="icon-btn" data-act="yaw" data-v="-0.6" aria-label="⟲">' + ic('back') + '</button><span>' + ic('rotate', '', 16) + ' ' + t('dragRotate') + '</span><button class="icon-btn" data-act="yaw" data-v="0.6" aria-label="⟳">' + ic('next') + '</button></div><div class="cr-plinth"></div></div>' +
      '<div class="cr-panel"></div>';
    renderCreationPanel();
    const cv = $('.cr-canvas', el);
    let drag = null, pinch = null;
    const pts = new Map();
    cv.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, e.clientY); drag = { x: e.clientX, y: UI.state.previewYaw }; cv.setPointerCapture(e.pointerId); if (pts.size === 2) { const v = [...pts.values()]; pinch = { d: Math.abs(v[0] - v[1]), z: UI.state.previewZoom || 0 }; } });
    cv.addEventListener('pointermove', (e) => {
      if (pts.has(e.pointerId)) pts.set(e.pointerId, e.clientY);
      if (pinch && pts.size === 2) { const v = [...pts.values()]; UI.state.previewZoom = U.clamp(pinch.z + (Math.abs(v[0] - v[1]) - pinch.d) / 160, 0, 1); return; }
      if (drag) UI.state.previewYaw = drag.y + (e.clientX - drag.x) * 0.012;
    });
    const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) drag = null; };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', (e) => { e.preventDefault(); UI.state.previewZoom = U.clamp((UI.state.previewZoom || 0) - e.deltaY / 600, 0, 1); }, { passive: false });
    const pv = UI.state.preview = { canvas: cv, getApp: () => UI.state.creation.app, onError: () => UI.toast(t('itemLoadFail'), 'err') };
    el._cleanup = () => { if (UI.state.preview === pv) UI.state.preview = null; };
  };
  function sw(act, field, list, cur, label, extra) {
    return '<div class="cr-sec"><label>' + label + '</label><div class="swatches">' + list.map((c) => '<button class="sw' + (c.v === cur ? ' on' : '') + '" style="--c:' + c.hex + '" data-act="' + act + '" data-f="' + field + '" data-v="' + c.v + '" aria-label="' + U.esc(c.title || c.v) + '" title="' + U.esc(c.title || '') + '"></button>').join('') + (extra || '') + '</div></div>';
  }
  function card(kind, item, on, opt) {
    opt = opt || {};
    const C = CH();
    const dis = opt.block ? ' off' : '';
    return '<button class="wcard' + (on ? ' on' : '') + dis + '" data-act="crPick" data-k="' + kind + '" data-v="' + U.esc(item ? item.id : '') + '"' + (opt.block ? ' data-why="' + U.esc(opt.block) + '"' : '') + '>' +
      (item ? '<img loading="lazy" decoding="async" alt="" src="' + C.thumb(item) + '">' : '<i class="wc-none">' + ic('close', '', 22) + '</i>') +
      '<b>' + U.esc(item ? C.name(item) : t('accNone')) + '</b>' + (opt.badge ? '<em>' + opt.badge + '</em>' : '') + '</button>';
  }
  function renderCreationPanel() {
    const cr = UI.state.creation, a = cr.app, C = CH();
    const p = $('.cr-panel'); if (!p) return;
    const keepScroll = p.scrollTop;
    const f = a.gender === 'f';
    const tabs = ['char', 'face', 'hair', 'wear', 'acc'];
    if (!tabs.includes(cr.tab)) cr.tab = 'char';
    const tabName = { char: t('crTabChar'), face: t('crTabFace'), hair: t('crTabHair'), wear: t('crTabWear'), acc: t('crTabAcc2') };
    const catOk = C && C.manifest();
    let body = '';
    if (cr.tab === 'char') {
      const skins = []; for (let i = 0; i < (C ? C.SKIN_COUNT : 6); i++) skins.push({ v: String(i), hex: C ? C.skinHex(a.gender, i) : L.Char.SKINS[i] });
      body =
        '<div class="cr-sec"><label>' + t('gender') + '</label><div class="seg wide"><button class="seg-b' + (!f ? ' on' : '') + '" data-act="crSet" data-f="gender" data-v="m">' + t('male') + '</button><button class="seg-b' + (f ? ' on' : '') + '" data-act="crSet" data-f="gender" data-v="f">' + t('female') + '</button></div></div>' +
        (cr.edit ? '' : '<div class="cr-sec"><label>' + t('name') + '</label><input class="inp" id="crName" maxlength="20" placeholder="' + t('namePh') + '" value="' + U.esc(a.name) + '"></div>') +
        '<div class="cr-sec"><label>' + t('readyLooks') + '</label><div class="chips">' + STARTS.map((s, i) => '<button class="chip" data-act="crStart" data-v="' + i + '">' + t(s.k) + '</button>').join('') + '</div></div>' +
        sw('crSet', 'skin', skins, String(a.skin), t('skin'));
    } else if (cr.tab === 'face') {
      const eyes = (C ? C.EYES : []).map((e) => ({ v: e, hex: e === 'orig' ? C.EYE_ORIG_HEX : e }));
      body = sw('crSet', 'eyeHex', eyes, a.eyeHex, t('eyeColor')) +
        (!f && catOk ? '<div class="cr-sec"><label>' + t('moustache') + '</label><div class="chips"><button class="chip' + (!a.faceId ? ' on' : '') + '" data-act="crSet" data-f="faceId" data-v="">' + t('noMoustache') + '</button>' +
          C.items('m', 'face').map((it) => '<button class="chip' + (a.faceId === it.id ? ' on' : '') + '" data-act="crSet" data-f="faceId" data-v="' + it.id + '">' + U.esc(C.name(it)) + '</button>').join('') + '</div></div>' : '') +
        '<p class="hint">' + t('browsFollow') + '</p><p class="hint">' + t('faceSculpt') + '</p>';
    } else if (cr.tab === 'hair') {
      const tones = (C ? C.HAIR_TONES : []).map((k) => ({ v: k, hex: C.hairHex(k), title: k === 'orig' ? t('toneOrig') : k }));
      body = (catOk ? '<div class="cr-sec"><label>' + t('hairstyle') + '</label><div class="wgrid">' + C.items(a.gender, 'hair').map((it) => card('hair', it, a.hairId === it.id)).join('') + '</div></div>' : '') +
        sw('crSet', 'hairTone', tones, a.hairTone, t('hairColor'));
    } else if (cr.tab === 'wear') {
      if (!catOk) body = '<p class="hint">' + t('charLoading') + '</p>';
      else {
        const sugg = C.suggested(a);
        const outfits = C.items(a.gender, 'outfits').filter((o) => C.matches(o, cr.filter, a));
        const gar = C.garmentsFor(a);
        const groups = C.groupsFor(a);
        body =
          '<div class="cr-sec"><label>' + t('outfits') + '</label><div class="chips small fscroll">' + C.FILTERS.map((k) => '<button class="chip' + (cr.filter === k ? ' on' : '') + '" data-act="crFilter" data-v="' + k + '">' + t('f_' + k) + '</button>').join('') + '</div>' +
          (outfits.length ? '<div class="wgrid big">' + outfits.map((o) => card('outfit', o, a.outfitId === o.id, { badge: sugg.includes(o.id) ? t('recommended') : '' })).join('') + '</div>' : '<p class="hint">' + t('noOutfitsFilter') + '</p>') + '</div>' +
          '<div class="cr-sec"><label>' + t('suitPalette') + '</label><div class="seg"><button class="seg-b' + (a.preset !== 'alternate' ? ' on' : '') + '" data-act="crSet" data-f="preset" data-v="original">' + t('palOriginal') + '</button><button class="seg-b' + (a.preset === 'alternate' ? ' on' : '') + '" data-act="crSet" data-f="preset" data-v="alternate">' + t('palAlternate') + '</button></div></div>' +
          (gar.length ? '<div class="cr-sec"><label>' + t('garmentsMix') + '</label><div class="chips"><button class="chip' + (!a.garments.lower ? ' on' : '') + '" data-act="crPick" data-k="garment" data-v="">' + t('garmentFromSet') + '</button>' + gar.map((g) => '<button class="chip' + (a.garments[(g.slots || [])[0]] === g.id ? ' on' : '') + '" data-act="crPick" data-k="garment" data-v="' + g.id + '">' + U.esc(C.name(g)) + '</button>').join('') + '</div><p class="hint">' + t('garmentNote') + '</p></div>' : '') +
          '<div class="cr-sec"><label>' + t('shoes') + '</label><div class="wgrid">' + C.items(a.gender, 'shoes').map((s) => card('shoes', s, a.shoes === s.id)).join('') + '</div></div>' +
          (groups.length ? '<div class="cr-sec"><label>' + t('colorsTitle') + '</label>' + groups.map((g) => '<div class="cgrp"><small>' + t('grp_' + g) + '</small><div class="swatches sm"><button class="sw none' + (!a.colors[g] ? ' on' : '') + '" data-act="crColor" data-g="' + g + '" data-v="" title="' + t('colorReset') + '" aria-label="' + t('colorReset') + '"></button>' + C.GROUPS[g].sw.map((hx) => '<button class="sw' + (a.colors[g] === hx ? ' on' : '') + '" style="--c:' + hx + '" data-act="crColor" data-g="' + g + '" data-v="' + hx + '" aria-label="' + hx + '"></button>').join('') + '</div></div>').join('') + '</div>' : '') +
          '<p class="hint cr-free">' + t('allFree') + '</p>';
      }
    } else {
      if (!catOk) body = '<p class="hint">' + t('charLoading') + '</p>';
      else body = SLOTS.map((slot) => {
        const items = C.items(a.gender, 'acc').filter((x) => x.accessorySlot === slot);
        if (!items.length) return '';
        return '<div class="cr-sec"><label>' + t('slot_' + slot) + '</label><div class="wgrid">' + card('acc:' + slot, null, !a.acc[slot]) + items.map((it) => {
          const b = C.accBlock(it, a);
          const why = b ? t(b.code === 'outfit' ? 'accNeedOutfit' : 'accNeedHair', { ids: b.ids.map((id) => { const x = C.get(id); return x ? C.name(x) : id; }).join(', ') }) : '';
          return card('acc:' + slot, it, a.acc[slot] === it.id, { block: why });
        }).join('') + '</div></div>';
      }).join('');
    }
    const dirty = JSON.stringify(a) !== cr.orig;
    p.innerHTML =
      '<div class="seg cr-tabs">' + tabs.map((k) => '<button class="seg-b' + (cr.tab === k ? ' on' : '') + '" data-act="crTab" data-v="' + k + '">' + tabName[k] + '</button>').join('') + '</div>' +
      body +
      '<p class="hint cr-free">' + t('lookFree') + '</p>' +
      '<div class="cr-foot row gap"><button class="btn ghost" data-act="crReset">' + ic('refresh', '', 16) + t('resetLook') + '</button>' +
      (cr.edit ? '<button class="btn ghost" data-act="crBack">' + t('cancel') + '</button>' : '') +
      '<button class="btn gold xl grow" data-act="crNext"' + (cr.edit && !dirty ? ' data-clean="1"' : '') + '>' + (cr.edit ? t('save') : t('next')) + ic('next', '', 18) + '</button></div>';
    const n = $('#crName'); if (n) n.addEventListener('input', () => { a.name = n.value; });
    p.scrollTop = keepScroll;
  }
  /** apply a change, re-validate against the catalog, tell the player what had to come off */
  function commit(a, note) {
    const C = CH();
    const before = Object.assign({}, a.acc), gb = Object.assign({}, a.garments);
    const n2 = C ? C.norm(a) : a;
    const cr = UI.state.creation;
    if (C && n2._dropped && n2._dropped.length) {
      n2._dropped.forEach((id) => { const it = C.get(id); UI.toast(t('removedItem', { item: it ? C.name(it) : id }), 'warn'); });
    }
    delete n2._dropped;
    void before; void gb;
    syncLegacy(n2);
    cr.app = n2;
    L.Audio.play('click');
    if (note && UI.state.studio && UI.state.studio.play) UI.state.studio.play(note);
    renderCreationPanel();
  }
  UI.on('crTab', (d) => { UI.state.creation.tab = d.v; L.Audio.play('click'); renderCreationPanel(); const p = $('.cr-panel'); if (p) p.scrollTop = 0; });
  UI.on('crFilter', (d) => { UI.state.creation.filter = d.v; L.Audio.play('click'); renderCreationPanel(); });
  UI.on('yaw', (d) => { UI.state.previewYaw += +d.v; });
  UI.on('crZoom', () => { UI.state.previewZoom = UI.state.previewZoom > 0.5 ? 0 : 1; L.Audio.play('click'); const b = $('[data-act="crZoom"] span'); if (b) b.textContent = UI.state.previewZoom ? t('zoomBody') : t('zoomFace'); });
  UI.on('crPose', (d) => {
    UI.state.creation.pose = d.v; L.Audio.play('click');
    $$('.cr-poses .cr-tool').forEach((b) => b.classList.toggle('on', b.dataset.v === d.v));
    if (UI.state.studio && UI.state.studio.play) UI.state.studio.play(d.v);
    if (d.v === 'greet') setTimeout(() => { const cr = UI.state.creation; if (cr && cr.pose === 'greet') { cr.pose = 'idle'; $$('.cr-poses .cr-tool').forEach((b) => b.classList.toggle('on', b.dataset.v === 'idle')); } }, 2200);
  });
  UI.on('crSet', (d) => {
    const C = CH();
    const a = Object.assign({}, UI.state.creation.app);
    if (d.f === 'gender') {
      if (a.gender === d.v) return;
      const keep = { name: a.name, country: a.country, spec: a.spec, skin: a.skin, eyeHex: a.eyeHex, hairTone: a.hairTone };
      const nx = fresh({ name: a.name, gender: d.v, skin: a.skin, country: a.country, spec: a.spec });
      Object.assign(nx, keep);
      return commit(nx, 'greet');
    }
    if (d.f === 'skin') a.skin = +d.v;
    else if (d.f === 'faceId') a.faceId = d.v || null;
    else a[d.f] = d.v;
    void C;
    commit(a);
  });
  UI.on('crStart', (d) => {
    const a = Object.assign({}, UI.state.creation.app);
    const s = STARTS[+d.v]; if (!s) return;
    const lk = s[a.gender === 'f' ? 'f' : 'm'];
    const C = CH();
    Object.assign(a, { outfitId: lk.outfitId, hairId: lk.hairId, faceId: lk.faceId, acc: Object.assign({}, lk.acc), preset: 'original', garments: {}, colors: {} });
    a.shoes = C && C.get(lk.outfitId) ? C.get(lk.outfitId).footwear : 'SH_' + lk.outfitId;
    a.look = +d.v;
    commit(a, 'greet');
  });
  UI.on('crPick', (d, el) => {
    if (el && el.dataset.why) { UI.toast(el.dataset.why, 'err'); L.Audio.play('error'); return; }
    const C = CH(); if (!C) return;
    const a = Object.assign({}, UI.state.creation.app, { acc: Object.assign({}, UI.state.creation.app.acc), garments: Object.assign({}, UI.state.creation.app.garments) });
    if (d.k === 'outfit') { if (a.outfitId === d.v) return; a.outfitId = d.v; a.shoes = C.get(d.v).footwear; a.garments = {}; }
    else if (d.k === 'hair') a.hairId = d.v;
    else if (d.k === 'shoes') a.shoes = d.v;
    else if (d.k === 'garment') { if (!d.v) a.garments = {}; else { const g = C.get(d.v); a.garments = {}; a.garments[(g.slots || ['lower'])[0]] = g.id; } }
    else if (d.k.indexOf('acc:') === 0) { const slot = d.k.slice(4); if (!d.v || a.acc[slot] === d.v) delete a.acc[slot]; else a.acc[slot] = d.v; }
    commit(a);
  });
  UI.on('crColor', (d) => {
    const a = Object.assign({}, UI.state.creation.app, { colors: Object.assign({}, UI.state.creation.app.colors) });
    if (d.v) a.colors[d.g] = d.v; else delete a.colors[d.g];
    commit(a);
  });
  UI.on('crReset', () => {
    const cr = UI.state.creation, a = cr.app;
    const nx = fresh({ name: a.name, gender: a.gender, skin: 1, country: a.country, spec: a.spec });
    commit(nx, 'greet');
  });
  UI.on('crBack', () => { if (UI.state.creation.edit) UI.go('game'); else UI.go('start'); });
  UI.on('crNext', () => {
    const cr = UI.state.creation;
    const app = syncLegacy(Object.assign({}, cr.app));
    delete app._dropped;
    if (cr.edit) { Object.assign(S().char, app); L.SaveSystem.save(); UI.toast(t('saved'), 'good'); UI.go('game'); return; }
    const nm = (app.name || '').trim();
    if (nm.length < 2) { UI.err('name'); const n = $('#crName'); if (n) n.focus(); else { cr.tab = 'char'; renderCreationPanel(); setTimeout(() => { const n2 = $('#crName'); if (n2) n2.focus(); }, 50); } return; }
    app.name = nm.slice(0, 20);
    cr.app = app;
    UI.go('country');
  });

  /* ---------------- COUNTRY ---------------- */
  UI.screens.country = function (el) {
    const cr = UI.state.creation;
    el.innerHTML = '<div class="cr-head"><button class="icon-btn" data-act="goCreate">' + ic('back') + '</button><div><div class="step">' + t('step', { n: 2, m: 3 }) + '</div><h2>' + t('chooseCountry') + '</h2></div></div>' +
      '<div class="pick-list">' + Object.keys(D.COUNTRIES).map((k) => {
        const c = D.COUNTRIES[k];
        return '<button class="pick' + (cr.app.country === k ? ' on' : '') + '" data-act="pickCountry" data-v="' + k + '"><img class="pick-img" alt="" src="' + L.World.thumb('E02', 1, k, 'owned', 110) + '" data-shot="E02|' + k + '"><div class="pick-t"><div class="pick-n">' + UI.flag(k) + ' ' + tr(c.name) + '</div><div class="pick-city">' + tr(c.city) + '</div><p>' + tr(c.desc) + '</p></div></button>';
      }).join('') + '</div><div class="cr-foot fixed"><button class="btn gold xl" data-act="goSpec">' + t('next') + ic('next', '', 18) + '</button></div>';
    UI.empire.shots(el);
  };
  UI.on('goCreate', () => UI.go('create'));
  UI.on('pickCountry', (d) => { UI.state.creation.app.country = d.v; L.Audio.play('click'); $$('.pick').forEach((b) => b.classList.toggle('on', b.dataset.v === d.v)); });
  UI.on('goSpec', () => UI.go('spec'));

  /* ---------------- SPECIALIZATION ---------------- */
  UI.screens.spec = function (el) {
    const cr = UI.state.creation;
    el.innerHTML = '<div class="cr-head"><button class="icon-btn" data-act="goCountry">' + ic('back') + '</button><div><div class="step">' + t('step', { n: 3, m: 3 }) + '</div><h2>' + t('chooseSpec') + '</h2></div></div>' +
      '<div class="pick-list">' + Object.keys(D.SPECS).map((k) => {
        const s = D.SPECS[k];
        const st = Object.keys(s.stats).map((x) => '+' + s.stats[x] + ' ' + tr(D.STATS[x].name)).join(', ');
        const P = D.PATHS[k];
        const path = P ? '<div class="pick-meta"><b>' + t('pathTitle') + ':</b> ' + tr(P.focus) + ' · ' + t('keyStats') + ': ' + P.key.map((x) => tr(D.STATS[x].name)).join(', ') + '</div>' +
          '<div class="spec-chain">' + P.chain.map((id) => '<img alt="' + U.esc(tr(D.BUSINESS[id].name)) + '" title="' + U.esc(tr(D.BUSINESS[id].name)) + '" src="' + L.Bld.preview(id) + '">').join('') + '</div>' : '';
        return '<button class="pick spec' + (cr.app.spec === k ? ' on' : '') + '" data-act="pickSpec" data-v="' + k + '" style="--sc:' + s.color + '"><div class="spec-ic">' + ic(s.icon, '', 30) + '</div><div class="pick-t"><div class="pick-n">' + tr(s.name) + '</div><p>' + tr(s.desc) + '</p><div class="pick-meta">' + st + ' · ' + t('startCard') + ': ' + s.startCards.map((c) => tr(D.CARDS[c].n)).join(', ') + '</div>' + path + '</div></button>';
      }).join('') + '</div><p class="hint pad">' + t('specNote') + '</p><div class="cr-foot fixed"><button class="btn gold xl" data-act="finishCreation">' + t('beginPath') + ic('flag', '', 18) + '</button></div>';
  };
  UI.on('goCountry', () => UI.go('country'));
  UI.on('pickSpec', (d) => { UI.state.creation.app.spec = d.v; L.Audio.play('click'); $$('.pick').forEach((b) => b.classList.toggle('on', b.dataset.v === d.v)); });
  UI.on('finishCreation', () => L.Game.startNew(UI.state.creation.app));

  /* ---------------- GAME shell ---------------- */
  const TABS = [['world', 'city'], ['tasks', 'tasks'], ['empire', 'empire'], ['society', 'people'], ['profile', 'user']];
  UI.screens.game = function (el) {
    el.innerHTML = '<header class="hud"></header><main class="tabs"><section class="tab tab-world"><canvas class="world-cv"></canvas><div class="world-ui"></div></section><section class="tab tab-page"></section></main>' +
      '<nav class="nav">' + TABS.map(([id, icn]) => '<button class="nav-b" data-act="tab" data-v="' + id + '" data-tut="nav-' + id + '">' + ic(icn, '', 24) + '<span>' + t('tab_' + id) + '</span><i class="nav-dot"></i></button>').join('') + '</nav>';
    const w = L.World.create($('.world-cv', el), { interactive: true });
    UI.state.world = w;
    w.onSelect = (o) => { UI.state.selected = o; if (o) L.Audio.play('click'); renderWorldUI(); if (L.Tutorial) { L.Tutorial.update(); setTimeout(() => L.Tutorial.update(), 320); } };
    w.onCollect = (id) => { const amt = L.Biz.collect(id); if (amt) { w.burst(id); UI.coinBurst(8); UI.floatText('+' + money(amt)); } };
    w.setModel(L.Biz.worldModel());
    el._cleanup = () => { w.destroy(); if (UI.state.world === w) UI.state.world = null; };
    UI.showTab(UI.state.tab || 'world', true);
  };
  UI.on('tab', (d) => { UI.showTab(d.v); });
  UI.showTab = function (tab, silent) {
    UI.state.tab = tab;
    const g = $('.scr-game'); if (!g) return;
    $$('.nav-b', g).forEach((b) => b.classList.toggle('on', b.dataset.v === tab));
    $('.tab-world', g).classList.toggle('on', tab === 'world');
    const page = $('.tab-page', g);
    page.classList.toggle('on', tab !== 'world');
    if (!silent) L.Audio.play('tab');
    if (tab === 'world') { UI.state.world && UI.state.world.resize(); }
    page.scrollTop = 0;
    UI.refresh(true);
    L.Events.emit('tabOpen', tab);
  };
  UI.refresh = function (now) {
    if (UI._rq && !now) return;
    UI._rq = true;
    const run = () => {
      UI._rq = false;
      if (UI.state.screen !== 'game' || !S()) return;
      renderHUD();
      const tab = UI.state.tab;
      if (tab === 'world') { if (UI.state.world) UI.state.world.setModel(L.Biz.worldModel()); renderWorldUI(); }
      else {
        const page = $('.tab-page'); if (!page) return;
        const st = page.scrollTop;
        page.innerHTML = '<div class="page page-' + tab + '">' + (UI.tabs[tab] ? UI.tabs[tab]() : '') + '</div>';
        page.scrollTop = st;
        if (UI.tabsAfter[tab]) UI.tabsAfter[tab](page);
      }
      UI.refreshModals();
      if (L.Tutorial) L.Tutorial.update();
    };
    if (now) run(); else requestAnimationFrame(run);
  };
  UI.tabs = {}; UI.tabsAfter = {};

  /* ---------------- HUD ---------------- */
  function renderHUD() {
    const h = $('.hud'); if (!h) return;
    const s = S();
    const cur = L.Tx.xpForLevel(s.level), nxt = L.Tx.xpForLevel(s.level + 1);
    const unread = s.notifications.filter((n) => !n.read).length;
    h.innerHTML = '<button class="hud-av" data-act="tab" data-v="profile"><img alt="" src="' + L.Char.avatar(s.char, 64, '#163B32') + '"><span class="lv">' + s.level + '</span></button>' +
      '<div class="hud-id"><div class="hud-n">' + U.esc(s.char.name) + (s.mode === 'demo' ? ' <span class="badge demo">DEMO</span>' : '') + '</div><div class="hud-r">' + UI.rankName() + '</div>' + UI.bar(s.xp - cur, nxt - cur, 'xp') + '</div>' +
      '<div class="hud-res"><div class="res cap" data-tut="capital">' + ic('coin', '', 18) + '<b>' + money(s.capital, true) + '</b></div><div class="res pres">' + ic('laurel', '', 18) + '<b>' + U.fmtNum(s.prestige) + '</b></div></div>' +
      '<button class="icon-btn bell" data-act="openNotifs" aria-label="notifications">' + ic('bell') + (unread ? '<i class="dot">' + Math.min(9, unread) + '</i>' : '') + '</button>';
    const inbox = L.Offers.list().length;
    const sb = $('.nav-b[data-v="society"] .nav-dot'); if (sb) sb.classList.toggle('on', inbox > 0);
    const tb = $('.nav-b[data-v="tasks"] .nav-dot'); if (tb) tb.classList.toggle('on', L.Tasks.list('all').some((x) => !L.Tasks.isDone(x) && x.period === 'daily') && L.Tasks.countToday() === 0);
  }
  UI.renderHUD = renderHUD;
  UI.floatText = function (txt) {
    const host = $('#fx'); const el = document.createElement('div'); el.className = 'float-t'; el.textContent = txt; host.appendChild(el);
    setTimeout(() => el.remove(), 1400);
  };

  /* ---------------- WORLD tab overlay UI ---------------- */
  function renderWorldUI() {
    const host = $('.world-ui'); if (!host) return;
    const s = S();
    const C = D.COUNTRIES[s.char.country];
    const stored = s.businesses.reduce((a, b) => a + (b.stored || 0), 0) + s.holdings.reduce((a, h) => a + (h.stored || 0), 0);
    const stage = L.Activity.stage();
    const inbox = L.Offers.list().length;
    let html = '<div class="w-top"><div class="w-col"><div class="w-city">' + UI.flag(s.char.country) + '<div><b>' + tr(C.city) + '</b><small>' + money(L.Biz.totalPerHour()) + t('perHour') + '</small></div></div>' + goalChip() + '</div>' +
      (stage !== 'normal' ? '<button class="w-stage st-' + stage + '" data-act="openActivity">' + ic(stage === 'vacation' ? 'sun' : 'clock', '', 16) + t('stage_' + stage) + '</button>' : '') + '</div>' +
      '<div class="w-side">' +
      '<button class="fab" data-act="openNegoHub" data-tut="nego">' + ic('cards', '', 22) + '<span>' + t('fabNego') + '</span>' + (inbox ? '<i class="dot">' + inbox + '</i>' : '') + '</button>' +
      '<button class="fab" data-act="openMarket">' + ic('market', '', 22) + '<span>' + t('market') + '</span></button>' +
      '<button class="fab" data-act="openAssistant" data-tut="assistant">' + ic('butler', '', 22) + '<span>' + t('fabAsst') + '</span></button>' +
      (s.mode === 'demo' ? '<button class="fab demo-sw" data-act="demoSwitch">' + ic('swap', '', 22) + '<span>' + t('demoShort') + '</span></button>' : '') +
      '</div>' +
      '<div class="w-zoom"><button class="icon-btn" data-act="zoom" data-v="1.2">' + ic('plus') + '</button><button class="icon-btn" data-act="zoom" data-v="0.83"><svg class="ic" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 12h14"/></svg></button></div>' +
      (stored >= Math.max(5, L.Biz.totalPerHour() * 0.25) ? '<button class="collect-all" data-act="collectAll">' + ic('coins', '', 20) + t('collect') + ' <b>' + money(stored) + '</b></button>' : '');
    const o = UI.state.selected;
    if (o) html += selectionCard(o);
    host.innerHTML = html;
  }
  UI.renderWorldUI = renderWorldUI;
  function goalChip() {
    const g = L.Biz.nextGoal(); if (!g) return '';
    const rq = g.req, miss = rq.stats.filter((x) => !x.ok)[0], ach = rq.ach.filter((x) => !x.ok)[0];
    const txt = rq.ok ? t('goalReady') : !rq.level.ok ? t('lvlShort') + ' ' + rq.level.have + '/' + rq.level.need : miss ? SHORT(miss.k) + ' ' + miss.have + '/' + miss.need
      : ach ? UI.empire.achLabel(ach) + ' ' + U.fmtNum(Math.floor(ach.have)) + '/' + U.fmtNum(ach.need) : money(rq.cap.have, true) + '/' + money(rq.cap.need, true);
    return '<button class="w-goal' + (rq.ok ? ' ready' : '') + '" data-act="bizReq" data-id="' + g.type + '">' + ic('target', '', 14) + '<span><small>' + t('nextGoal') + '</small><b>' + tr(D.BUSINESS[g.type].name) + '</b><i>' + txt + '</i></span></button>';
  }

  function selectionCard(o) {
    const s = S();
    let body = '';
    if (o.kind === 'home') {
      const r = D.RESIDENCES.find((x) => x.id === s.property.residence);
      body = '<div class="sc-t">' + ic('home', '', 18) + tr(r.name) + '</div><p class="muted">' + t('homeDesc') + '</p><div class="row gap"><button class="btn gold" data-act="openProperty">' + t('property') + '</button></div>';
    } else if (L.Biz.def(o.kind) && o.state !== 'decor') {
      body = UI.empire.selectionCard(o) || '';
    } else {
      body = '<div class="sc-t">' + t('kind_' + o.kind) + '</div><p class="muted">' + t('decorDesc') + '</p>';
    }
    return '<div class="sel-card"><button class="icon-btn sc-x" data-act="deselect">' + ic('close', '', 18) + '</button>' + body + '</div>';
  }
  UI.on('deselect', () => { UI.state.selected = null; if (UI.state.world) UI.state.world.selected = null; renderWorldUI(); });
  UI.on('zoom', (d) => { UI.state.world && UI.state.world.zoomBy(+d.v); });
  UI.on('collect', (d) => { const amt = L.Biz.collect(d.id); if (amt) { UI.state.world && UI.state.world.burst(d.id); UI.coinBurst(8); UI.floatText('+' + money(amt)); } else UI.toast(t('nothingToCollect')); UI.refresh(); });
  UI.on('collectAll', () => { const amt = L.Biz.collectAll(); if (amt) { S().businesses.forEach((b) => UI.state.world && UI.state.world.burst(b.id)); UI.coinBurst(14); UI.floatText('+' + money(amt)); } UI.refresh(); });
  /* ---------------- Alpha 2.0: capital + growth requirements ---------------- */
  const SHORT = (k) => tr(D.STATS[k].name);
  // UI.reqBlock / 'bizReq' / 'buyBiz': Alpha 3.0 versions in ui_empire.js
  UI.on('goStatTasks', (d) => {
    UI.closeAll();
    UI.state.hlStat = d.v; UI.state.hlBiz = d.biz || null; UI.state.sub.tasks = 'today';
    // make sure at least one task for this stat is on the daily list
    const tks = L.Biz.suggestTasks(d.v, 1);
    if (tks[0] && !tks[0].custom && !S().tasks.active.includes(tks[0].id)) L.Tasks.toggleActive(tks[0].id);
    UI.showTab('tasks');
    setTimeout(() => { const el = $('.task.hl'); if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 120);
  });
  /* ---------------- notifications ---------------- */
  UI.on('openNotifs', () => {
    const m = UI.modal({ title: t('notifications'), icon: 'bell', sheet: true, live: true, render: () => {
      const list = S().notifications;
      if (!list.length) return UI.empty(t('noNotifs'), 'bell');
      return '<div class="list">' + list.map((n) => '<div class="li notif' + (n.read ? '' : ' unread') + '"><span class="li-ic k-' + n.kind + '">' + ic(n.kind === 'mail' ? 'mail' : n.kind === 'good' ? 'sparkle' : 'info', '', 18) + '</span><div class="li-b"><p>' + U.esc(n[L.lang()] || n.en) + '</p><small>' + timeAgo(n.ts) + '</small></div></div>').join('') + '</div>' +
        '<div class="row end"><button class="btn ghost sm" data-act="clearNotifs">' + t('clear') + '</button></div>';
    } });
    S().notifications.forEach((n) => { n.read = true; });
    L.SaveSystem.saveSoon(); renderHUD();
    void m;
  });
  UI.on('clearNotifs', () => { S().notifications = []; L.SaveSystem.saveSoon(); UI.refreshModals(); renderHUD(); });
  function timeAgo(ts) {
    const s = Math.max(0, (L.Clock.now() - ts) / 1000);
    if (s < 60) return t('justNow');
    if (s < 3600) return t('minAgo', { n: Math.floor(s / 60) });
    if (s < 86400) return t('hAgo', { n: Math.floor(s / 3600) });
    return t('dAgo', { n: Math.floor(s / 86400) });
  }
  UI.timeAgo = timeAgo;

  /* ---------------- dispatcher ---------------- */
  UI.init = function () {
    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-act]');
      if (!el || el.disabled) return;
      const fn = acts[el.dataset.act];
      if (fn) { e.preventDefault(); try { fn(el.dataset, el, e); } catch (err) { console.error('[act]', el.dataset.act, err); } }
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { const m = UI.top(); if (m) m.close(); } });
  };
  return UI;
})();

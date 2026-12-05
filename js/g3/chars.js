/* LEGACY — character system (Alpha 2.1 "Character Integration").
   One system for every full-size character in the game: the Codex models "Gentleman Tall" (male) and "Aristocrat" (female)
   from assets/characters/ with their wardrobe library, dressed through the pack's own customization module
   (js/g3/codex/customization.mjs, unmodified copy) and loaded by L.GLB (r159 GLTFLoader semantics, one THREE instance).

   Layers:  catalog (asset_manifest.json -> outfits / footwear / hair / garments / accessories, filters, previews)
            appearance model (stable IDs, v4 -> v5 migration, deterministic NPC looks, legacy mapping for the fallbacks)
            instances (independent skeleton, materials, mixer; immutable geometry/textures shared; latest request wins)
   Animation: L.CharAnim (js/g3/charanim.js). Portraits: L.Chars.portrait(). Fallback when anything fails: L.Avatar (SDF)
   or the 2D renderer — the game never depends on this module. */
'use strict';
L.Chars = (function () {
  const C = { ok: false, failed: false, error: null, stats: { created: 0, live: 0, applyMs: [], lastApplyMs: 0 } };
  const BASE = 'assets/characters/';
  const GK = { m: 'male', f: 'female' };
  const COUNTRY = { it: 'Italy', fr: 'France', uk: 'United Kingdom', us: 'United States' };
  const SPEC = { entrepreneur: ['Entrepreneur'], politician: ['Politician', 'Diplomat'], syndicate: ['Mafioso'], financier: ['Financier'], innovator: ['Innovator'] };
  let T = null, man = null, lib = null, bootP = null;
  const byId = new Map();
  const cat = { m: null, f: null };

  /* ======================= catalog ======================= */
  // UI filter tags derived from the catalog's own `look` and `tier` fields (a new look value simply shows under "All")
  const LOOK_TAGS = {
    classic: ['classic'], tweed: ['classic'], tweed_skirt: ['classic'], double: ['classic', 'business'], double_skirt: ['classic', 'business'],
    coat: ['classic'], coat_skirt: ['classic'], notch: ['business'], closed: ['business'], stripe: ['business'], scarf: ['business'],
    modern: ['business', 'casual'], polo: ['casual'], blouse: ['casual'], tux: ['evening'], gown: ['evening']
  };
  C.FILTERS = ['all', 'country', 'spec', 'classic', 'business', 'casual', 'premium', 'evening'];
  function validate(m) {
    if (!m || !Array.isArray(m.assets) || !m.assets.length) throw new Error('catalog: no assets');
    ['male', 'female'].forEach((g) => {
      const b = m.assets.find((a) => a.id === g);
      if (!b || b.category !== 'Base' || !b.glb || !b.masks) throw new Error('catalog: base model ' + g + ' missing');
    });
    m.assets.forEach((a) => {
      if (!a.id || !a.category || !a.glb || !Array.isArray(a.baseModels)) throw new Error('catalog: bad record ' + (a.id || '?'));
      if (a.category === 'Full Outfit' && !m.assets.some((x) => x.id === a.footwear)) throw new Error('catalog: ' + a.id + ' footwear missing');
    });
  }
  function index(m) {
    byId.clear();
    m.assets.forEach((a) => byId.set(a.id, a));
    ['m', 'f'].forEach((g) => {
      const mine = m.assets.filter((a) => a.baseModels.includes(GK[g]) && a.category !== 'Demo');
      cat[g] = {
        base: byId.get(GK[g]),
        outfits: mine.filter((a) => a.category === 'Full Outfit'),
        shoes: mine.filter((a) => a.category === 'Footwear'),
        hair: mine.filter((a) => a.category === 'Hairstyle'),
        face: mine.filter((a) => a.category === 'Facial Accessories'),
        garments: mine.filter((a) => a.componentOf),
        acc: mine.filter((a) => a.accessorySlot)
      };
    });
  }
  C.get = (id) => byId.get(id) || null;
  C.items = (g, kind) => (cat[g === 'f' ? 'f' : 'm'] || {})[kind] || [];
  C.thumb = (item) => item && item.preview ? BASE + 'thumbs/' + item.preview.replace(/^previews\//, '').replace(/\.png$/i, '.jpg') : '';
  C.name = (item) => item ? (L.lang && L.lang() === 'en' ? item.name : (item.nameRu || item.name)) : '';
  C.tags = function (item) {
    const t = (item.tags || LOOK_TAGS[item.look] || []).slice();
    if (item.tier === 'Elite' || item.tier === 'Prestige') t.push('premium');
    return t;
  };
  C.matches = function (item, filter, app) {
    if (!filter || filter === 'all') return true;
    if (filter === 'country') return (item.countries || []).includes(COUNTRY[app.country]);
    if (filter === 'spec') return (item.specialties || []).some((s) => (SPEC[app.spec] || []).includes(s));
    return C.tags(item).includes(filter);
  };
  /** outfits that fit the hero's country or specialization (start suggestions; never a restriction) */
  C.suggested = function (app) {
    return C.items(app.gender, 'outfits').filter((o) => C.matches(o, 'spec', app) || C.matches(o, 'country', app)).map((o) => o.id);
  };
  /** null when the accessory can be worn with the look, otherwise a reason (stable codes for the UI) */
  C.accBlock = function (item, app) {
    if (item.allowedOutfits && item.allowedOutfits.length && !item.allowedOutfits.includes(app.outfitId)) return { code: 'outfit', ids: item.allowedOutfits };
    if (item.allowedHair && item.allowedHair.length && !item.allowedHair.includes(app.hairId)) return { code: 'hair', ids: item.allowedHair };
    return null;
  };
  /** garments of other outfits that the catalog certifies for the current outfit (compatibleOutfits) */
  C.garmentsFor = function (app) {
    return C.items(app.gender, 'garments').filter((g) => g.componentOf !== app.outfitId && (g.compatibleOutfits || []).includes(app.outfitId));
  };

  /* ======================= colours ======================= */
  // skin: index 1 is the model's own tint; the others scale it in linear space so the painted face details keep their look
  const SKIN_MUL = [[1.04, 1.16, 1.3], [1, 1, 1], [0.8, 0.72, 0.64], [0.6, 0.5, 0.42], [0.37, 0.29, 0.24], [0.2, 0.155, 0.13]];
  const SKIN_ORIG = { m: [0.8631572127342224, 0.40724021196365356, 0.22322796285152435], f: [0.8962693810462952, 0.41788506507873535, 0.24228112399578094] };
  C.SKIN_COUNT = SKIN_MUL.length;
  C.skinHex = function (g, i) {
    T = T || window.THREE;
    const o = SKIN_ORIG[g === 'f' ? 'f' : 'm'], k = SKIN_MUL[i] || SKIN_MUL[1];
    return '#' + new T.Color().setRGB(Math.min(1, o[0] * k[0]), Math.min(1, o[1] * k[1]), Math.min(1, o[2] * k[2]), T.LinearSRGBColorSpace).getHexString();
  };
  C.EYES = ['orig', '#3B2A20', '#7A5A2E', '#4F6B3A', '#4A6B8C', '#6E7F86'];
  C.EYE_ORIG_HEX = '#664437';
  C.HAIR_TONES = ['orig', 'black', 'dark_brown', 'chestnut', 'light_brown', 'ash_brown', 'blond', 'auburn', 'gray'];
  C.hairHex = function (tone) { return tone === 'orig' ? '#4A3538' : ((man && man.assets && hairPresets()[tone]) || '#4D3433'); };
  let _hp = null;
  function hairPresets() {
    if (_hp) return _hp;
    const h = man && man.assets.find((a) => a.category === 'Hairstyle');
    _hp = {};
    if (h) Object.keys(h.presets).forEach((k) => { const v = h.presets[k]; const key = Object.keys(v)[0]; if (key) _hp[k] = v[key]; });
    return _hp;
  }
  // garment colour groups: material names of the catalog grouped by role; values are chosen from curated palettes
  C.GROUPS = {
    jacket: { re: /Outer|Facing|Vest/, sw: ['#22344B', '#2B3038', '#4A1F2A', '#1E4D40', '#795640', '#5A5F4A', '#171C22', '#E8DCC4'] },
    shirt: { re: /Shirt|Collar|Cuff/, sw: ['#F4EFE6', '#E3DBCF', '#DCE3EA', '#E8D9D2', '#C9B48A', '#2B2B33'] },
    lower: { re: /Trouser|Skirt|Lower/, sw: ['#22344B', '#2B3038', '#33292B', '#3B2A22', '#E9DCC3', '#171C22', '#4A1F2A', '#1E4D40'] },
    accent: { re: /Tie|Accent/, sw: ['#702F3C', '#A3262E', '#C5A36A', '#22344B', '#1E4D40', '#2B2B33'] },
    shoes: { re: /_Leather$/, sw: ['#1F1A17', '#3A2418', '#6A4330', '#8A5A3A', '#2E2A2A', '#E8DCC4'] },
    silk: { re: /WineSilk/, sw: ['#702F3C', '#A3262E', '#22344B', '#1E4D40', '#C5A36A', '#E8DCC4'] }
  };
  /** colour groups that have at least one material in the worn items */
  C.groupsFor = function (app) {
    const ids = wornIds(app);
    return Object.keys(C.GROUPS).filter((g) => ids.some((id) => { const it = byId.get(id); return it && (it.materials || []).some((m) => C.GROUPS[g].re.test(m)); }));
  };

  /* ======================= appearance model ======================= */
  // v4 (Alpha 2.0) index fields -> v5 stable catalog IDs
  const OLD = {
    hair: { m: ['MH01', 'MH02', 'MH05', 'MH04'], f: ['FH04', 'FH02', 'FH03', 'FH05'] },
    tone: ['black', 'dark_brown', 'chestnut', 'light_brown', 'blond', 'gray', 'auburn'],
    outfit: { m: ['M07', 'M02', 'M01', 'M03', 'M06', 'M10', 'M04'], f: ['F01', 'F02', 'F07', 'F09', 'F06', 'F10', 'F04'] },
    eyes: { '#3B2A20': 'orig', '#5A3B24': '#7A5A2E', '#2B2B33': '#3B2A20', '#6B4A2A': '#7A5A2E' }
  };
  const SHOE = (o) => 'SH_' + o;
  C.DEFAULT = {
    m: { outfitId: 'M01', preset: 'original', shoes: 'SH_M01', hairId: 'MH01', hairTone: 'orig', faceId: 'MF01', acc: { chest: 'A17_male' } },
    f: { outfitId: 'F01', preset: 'original', shoes: 'SH_F01', hairId: 'FH01', hairTone: 'orig', faceId: null, acc: { ears: 'A14_female', chest: 'A17_female' } }
  };
  function gsuf(g) { return g === 'f' ? '_female' : '_male'; }
  /** v4 -> v5: fills the catalog fields from the old index fields; keeps every other field (name, country, progress) */
  C.migrate = function (app) {
    const a = Object.assign({}, app || {});
    a.gender = a.gender === 'f' ? 'f' : 'm';
    const g = a.gender;
    if (a.av === 2 && a.outfitId) return a;
    const D = C.DEFAULT[g];
    if (a.outfit == null && a.hair == null) {          // brand-new look: the pack's reference defaults
      Object.assign(a, { outfitId: D.outfitId, preset: 'original', shoes: D.shoes, hairId: D.hairId, hairTone: 'orig', faceId: D.faceId, eyeHex: 'orig', acc: Object.assign({}, D.acc), garments: {}, colors: {}, av: 2 });
      a.skin = a.skin == null ? 1 : Math.max(0, Math.min(C.SKIN_COUNT - 1, a.skin | 0));
      return a;
    }
    const oi = (a.outfit | 0), hi = (a.hair | 0);
    a.outfitId = OLD.outfit[g][oi] || D.outfitId;
    a.preset = (a.palette | 0) ? 'alternate' : 'original';
    a.shoes = SHOE(a.outfitId);
    a.hairId = OLD.hair[g][hi] || D.hairId;
    a.hairTone = a.hairColor == null ? 'orig' : (OLD.tone[a.hairColor | 0] || 'dark_brown');
    a.faceId = g === 'm' && a.beard && a.beard !== 0 ? 'MF01' : null;
    const ev = typeof a.eyes === 'string' ? a.eyes : null;
    a.eyeHex = ev ? (OLD.eyes[ev] || (C.EYES.includes(ev) ? ev : 'orig')) : 'orig';
    a.skin = Math.max(0, Math.min(C.SKIN_COUNT - 1, a.skin | 0));
    const acc = {};
    if (a.glasses) acc.eyes = 'A08' + gsuf(g);
    if (g === 'm') {
      if (a.acc2 !== false && a.outfitId === 'M01') acc.chest = 'A17_male';
      else if (a.acc1 !== false && ['M01', 'M02', 'M04'].includes(a.outfitId)) acc.chest = 'A19_male';
    } else {
      if (a.acc1 !== false) acc.ears = 'A14_female';
      if (a.acc2 !== false && a.outfitId === 'F01') acc.chest = 'A17_female';
    }
    a.acc = acc;
    a.garments = {};
    a.colors = {};
    a.av = 2;
    return a;
  };
  /** complete + consistent appearance: unknown IDs fall back to the defaults, conflicts are removed (reported in a._dropped) */
  C.norm = function (app) {
    let a = C.migrate(app);
    a = Object.assign({}, a, { acc: Object.assign({}, a.acc || {}), garments: Object.assign({}, a.garments || {}), colors: Object.assign({}, a.colors || {}) });
    const g = a.gender, D = C.DEFAULT[g];
    a.skin = Math.max(0, Math.min(C.SKIN_COUNT - 1, a.skin == null ? 1 : a.skin | 0));
    if (!C.EYES.includes(a.eyeHex)) a.eyeHex = 'orig';
    if (!C.HAIR_TONES.includes(a.hairTone)) a.hairTone = 'orig';
    if (a.preset !== 'alternate') a.preset = 'original';
    if (!man) return a;                       // catalog not loaded yet: validated again when it is
    const dropped = [];
    const ok = (id, cat2) => { const it = byId.get(id); return it && it.baseModels.includes(GK[g]) && (!cat2 || it.category === cat2); };
    if (!ok(a.outfitId, 'Full Outfit')) a.outfitId = D.outfitId;
    if (!ok(a.shoes, 'Footwear')) a.shoes = byId.get(a.outfitId).footwear;
    if (!ok(a.hairId, 'Hairstyle')) a.hairId = D.hairId;
    if (a.faceId && !ok(a.faceId, 'Facial Accessories')) a.faceId = null;
    Object.keys(a.garments).forEach((s) => {
      const it = byId.get(a.garments[s]);
      if (!a.garments[s] || !it || !ok(it.id) || !(it.compatibleOutfits || []).includes(a.outfitId) || it.componentOf === a.outfitId || (it.slots || [])[0] !== s) { if (a.garments[s]) dropped.push(a.garments[s]); delete a.garments[s]; }
    });
    Object.keys(a.acc).forEach((s) => {
      const it = byId.get(a.acc[s]);
      if (!a.acc[s] || !it || !ok(it.id) || it.accessorySlot !== s || C.accBlock(it, a)) { if (a.acc[s]) dropped.push(a.acc[s]); delete a.acc[s]; }
    });
    Object.keys(a.colors).forEach((k) => { if (!C.GROUPS[k] || !/^#[0-9a-fA-F]{6}$/.test(a.colors[k])) delete a.colors[k]; });
    if (dropped.length) a._dropped = dropped; else delete a._dropped;
    return a;
  };
  /** v5 -> the index fields the 2D / SDF fallback renderers understand (kept in the save next to the IDs) */
  C.legacy = function (app) {
    const g = app.gender === 'f' ? 'f' : 'm';
    const out = {};
    const hi = OLD.hair[g].indexOf(app.hairId); out.hair = hi >= 0 ? hi : ({ MH03: 1, MH06: 1, FH01: 0, FH06: 0 }[app.hairId] || 0);
    const ti = OLD.tone.indexOf(app.hairTone); out.hairColor = ti >= 0 ? ti : (app.hairTone === 'ash_brown' ? 3 : 1);
    const oi = OLD.outfit[g].indexOf(app.outfitId); out.outfit = oi >= 0 ? oi : ({ M05: 1, M08: 1, M09: 0, F03: 0, F05: 1, F08: 1 }[app.outfitId] || 0);
    out.palette = app.preset === 'alternate' ? 2 : 0;
    out.beard = app.faceId ? 1 : 0;
    out.glasses = !!(app.acc && app.acc.eyes);
    out.acc1 = !!(app.acc && (g === 'f' ? app.acc.ears : app.acc.chest === 'A19_male'));
    out.acc2 = !!(app.acc && /^A17/.test(app.acc.chest || ''));
    out.eyes = app.eyeHex && app.eyeHex !== 'orig' ? app.eyeHex : '#3B2A20';
    return out;
  };
  function wornIds(a) {
    const ids = [a.outfitId, a.shoes, a.hairId];
    if (a.faceId) ids.push(a.faceId);
    Object.keys(a.garments || {}).forEach((s) => ids.push(a.garments[s]));
    Object.keys(a.acc || {}).forEach((s) => ids.push(a.acc[s]));
    return ids.filter(Boolean);
  }
  C.wornIds = wornIds;
  C.key = function (a) { return JSON.stringify([a.gender, a.skin, a.eyeHex, a.hairId, a.hairTone, a.faceId, a.outfitId, a.preset, a.shoes, a.garments, a.acc, a.colors]); };

  /* ---------------- deterministic NPC looks (from the roster's own parameters, never random per session) ---------------- */
  const NPC_OUTFITS = {
    syndicate: { m: ['M03', 'M03', 'M10', 'M04'], f: ['F03', 'F03', 'F10', 'F04'] },
    entrepreneur: { m: ['M02', 'M04', 'M06', 'M09', 'M01'], f: ['F02', 'F04', 'F06', 'F09', 'F01'] },
    politician: { m: ['M05', 'M05', 'M04', 'M01'], f: ['F05', 'F05', 'F04', 'F01'] },
    financier: { m: ['M08', 'M08', 'M05', 'M02'], f: ['F08', 'F08', 'F02', 'F05'] },
    innovator: { m: ['M09', 'M09', 'M07', 'M02'], f: ['F09', 'F09', 'F07', 'F02'] }
  };
  const NPC_COUNTRY = { it: { m: ['M02', 'M03', 'M07'], f: ['F02', 'F03', 'F07'] }, fr: { m: ['M06', 'M07'], f: ['F06', 'F07'] }, uk: { m: ['M04', 'M05'], f: ['F04', 'F05'] }, us: { m: ['M08', 'M09'], f: ['F08', 'F09'] } };
  /** adds catalog IDs to a generated NPC appearance; same inputs -> same look on every load */
  C.dressNpc = function (app, p) {
    const a = C.migrate(Object.assign({}, app, { av: 0 }));
    const g = a.gender, r = L.util.mulberry((p.seed | 0) + 7919);
    const pool = (NPC_OUTFITS[p.spec] || NPC_OUTFITS.entrepreneur)[g].concat((NPC_COUNTRY[p.country] || NPC_COUNTRY.it)[g]);
    let outfit = pool[Math.floor(r() * pool.length)];
    if ((p.level | 0) >= 26 && r() < 0.35) outfit = g === 'm' ? 'M10' : 'F10';
    a.outfitId = outfit; a.shoes = SHOE(outfit);
    a.preset = r() < 0.4 ? 'alternate' : 'original';
    const hairs = g === 'm' ? ['MH01', 'MH02', 'MH03', 'MH04', 'MH05', 'MH06'] : ['FH01', 'FH02', 'FH03', 'FH04', 'FH05', 'FH06'];
    a.hairId = (p.level | 0) >= 30 && g === 'm' && r() < 0.6 ? 'MH06' : hairs[Math.floor(r() * hairs.length)];
    const tones = ['black', 'dark_brown', 'dark_brown', 'chestnut', 'light_brown', 'ash_brown', 'blond', 'auburn'];
    a.hairTone = (p.level | 0) >= 30 && r() < 0.55 ? 'gray' : tones[Math.floor(r() * tones.length)];
    const s = gsuf(g), acc = {};
    if (r() < 0.6) acc.wrist = ['A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07'][Math.floor(r() * 7)] + s;
    if (app.glasses) acc.eyes = ['A08', 'A09', 'A10'][Math.floor(r() * 3)] + s;
    if (g === 'f' && r() < 0.6) acc.ears = (r() < 0.5 ? 'A14' : 'A15') + s;
    if (g === 'f' && r() < 0.2) acc.neck = 'A16' + s;
    if (r() < 0.2) acc.finger = (r() < 0.5 ? 'A12' : 'A13') + s;
    const square = g === 'm' ? ['M01', 'M02', 'M04'] : ['F01', 'F02'], scarf = g === 'm' ? ['M02', 'M07', 'M09'] : ['F05', 'F06', 'F07'];
    if (square.includes(outfit) && r() < 0.6) acc.chest = 'A19' + s;
    else if ((outfit === 'M01' || outfit === 'F01') && r() < 0.6) acc.chest = 'A17' + s;
    if (!acc.neck && scarf.includes(outfit) && r() < 0.35) acc.neck = 'A20' + s;
    a.acc = acc;
    a.av = 2;
    return Object.assign(a, C.legacy(a));     // index fields follow, so the 2D fallback portrait shows the same outfit family
  };

  /* ======================= library boot (lazy: first character request) ======================= */
  C.boot = function () {
    if (bootP) return bootP;
    T = window.THREE;
    if (!T || !L.GLB) { bootP = Promise.reject(new Error('THREE/GLB unavailable')); bootP.catch(() => {}); return bootP; }
    const base = new URL(BASE, document.baseURI);
    const t0 = performance.now();
    bootP = Promise.all([
      fetch(new URL('asset_manifest.json', base).href).then((r) => { if (!r.ok) throw new Error('catalog HTTP ' + r.status); return r.json(); }),
      import(new URL('js/g3/codex/customization.mjs', document.baseURI).href)
    ]).then(([manifest, mod]) => {
      validate(manifest);
      if (L.Face && !/[?&]noface\b/.test(location.search)) faceKitOn(manifest);
      if (!/[?&]nofix\b/.test(location.search)) outfitFixOn(manifest);
      man = manifest; _hp = null; index(manifest);
      lib = mod.createLegacyLibrary({ THREE: T, gltfLoader: L.GLB.loader, manifest, baseURL: base });
      C.ok = true; C.stats.bootMs = Math.round(performance.now() - t0);
      return lib;
    }).catch((e) => {
      C.failed = true; C.error = e;
      console.error('[Chars] character library unavailable, using the fallback renderer:', e);
      throw e;
    });
    bootP.catch(() => {});
    return bootP;
  };
  C.manifest = () => man;
  /* Alpha 2.2 face kit: derived copies of the two base models with eyelids, mouth opening and morph targets
     (dev/facekit/facekit.py). The catalog file stays a byte copy of the pack; only the in-memory record points at the
     derived file. If it cannot be loaded, the original Codex model is used (no facial animation, nothing else lost). */
  const FACE_GLB = { male: 'runtime_face/male/Gentleman_Tall_face.glb', female: 'runtime_face/female/Aristocrat_face.glb' };
  C.faceKit = false;
  function faceKitOn(manifest) {
    manifest.assets.forEach((a) => { if (a.category === 'Base' && FACE_GLB[a.id]) { a.glbOriginal = a.glb; a.glb = FACE_GLB[a.id]; } });
    C.faceKit = true;
  }
  function faceKitOff(err) {
    if (!C.faceKit || !man) return false;
    man.assets.forEach((a) => { if (a.category === 'Base' && a.glbOriginal) { a.glb = a.glbOriginal; delete a.glbOriginal; } });
    C.faceKit = false;
    console.warn('[Chars] face models unavailable, using the original Codex models without facial animation:', err && err.message);
    return true;
  }
  /* Alpha 2.2 clothing fix: derived copies of the skirt outfits whose skirts were bound rigidly to the hips (the tights
     came through the skirt when seated or walking; skin weights transferred from the body's tights by
     dev/facekit/skirtfix.py) and of the jackets the shirt showed through (dev/facekit/shirtfix.py). Same rules as the face kit: catalog untouched, original used if the copy cannot be loaded. */
  const OUTFIT_FIX = { F01: 'runtime_fix/female/outfits/f01.glb', F03: 'runtime_fix/female/outfits/f03.glb', F04: 'runtime_fix/female/outfits/f04.glb', F06: 'runtime_fix/female/outfits/f06.glb' };
  // jackets whose shirt came out through the back (dev/facekit/shirtfix.py)
  ['M02', 'M03', 'M04', 'M05', 'M06', 'M08', 'M09', 'M10'].forEach((id) => { OUTFIT_FIX[id] = 'runtime_fix/male/outfits/' + id.toLowerCase() + '.glb'; });
  C.outfitFix = false;
  function outfitFixOn(manifest) {
    manifest.assets.forEach((a) => { if (OUTFIT_FIX[a.id] && !a.glbOriginal) { a.glbOriginal = a.glb; a.glb = OUTFIT_FIX[a.id]; } });
    C.outfitFix = true;
  }
  function outfitFixOff(err) {
    if (!C.outfitFix || !man) return false;
    man.assets.forEach((a) => { if (OUTFIT_FIX[a.id] && a.glbOriginal) { a.glb = a.glbOriginal; delete a.glbOriginal; } });
    C.outfitFix = false;
    console.warn('[Chars] fixed outfit files unavailable, using the original Codex outfits:', err && err.message);
    return true;
  }
  /** preload the base GLB of a gender (start screen warm-up); nothing else is fetched in advance */
  C.warm = function (g) { return C.boot().then(() => L.GLB.loader.loadAsync(new URL(BASE + cat[g === 'f' ? 'f' : 'm'].base.glb, document.baseURI).href)).catch(() => null); };

  /* ======================= instances ======================= */
  function Inst(app, opts) {
    T = T || window.THREE;
    this.opts = opts || {};
    this.group = new T.Group(); this.group.name = 'LEGACY_Character';
    this.holder = new T.Group(); this.group.add(this.holder);
    this.holder.scale.setScalar(this.opts.scale || 1);
    this.api = null; this.gender = null; this.anim = null;
    this.app = null; this.want = null; this.busy = false; this.key = ''; this.itemsKey = ''; this.colorKeys = '';
    this.error = null; this.disposed = false; this.loading = true;
    this.listeners = [];
    this.ready = new Promise((res, rej) => { this._res = res; this._rej = rej; });
    this.ready.catch(() => {});
    this.pending = { sit: null, look: null, seat: null, gest: [] };
    C.stats.created++; C.stats.live++; LIVE.add(this);
    this.set(app);
  }
  Inst.prototype.on = function (fn) { this.listeners.push(fn); };
  Inst.prototype.emit = function (ev, data) { this.listeners.forEach((f) => { try { f(ev, data); } catch (e) { console.error(e); } }); };
  /** request a look; while one is being applied only the newest request is kept (rapid clicks: the last choice wins) */
  Inst.prototype.set = function (app) {
    if (this.disposed) return;
    this.want = C.norm(app);
    this.pump();
  };
  Inst.prototype.pump = function () {
    if (this.busy || this.disposed || !this.want) return;
    const target = this.want;
    const k = C.key(target);
    if (k === this.key || k === this.failedKey) return;
    this.busy = true; this.loading = true;
    this.emit('loading', true);
    const t0 = performance.now();
    let tk = k;
    C.boot().then(() => {
      if (this.disposed) return;
      const t2 = C.norm(target);                 // validated against the loaded catalog
      tk = C.key(t2);
      if (this.want === target) this.want = t2;
      if (tk === this.key) return;
      return this.apply(t2);
    }).then(() => {
      const ms = performance.now() - t0;
      C.stats.lastApplyMs = Math.round(ms); C.stats.applyMs.push(Math.round(ms)); if (C.stats.applyMs.length > 40) C.stats.applyMs.shift();
      this.busy = false; this.error = null; this.failedKey = null;
      if (this.disposed) return;
      this.key = C.key(this.app);
      this.loading = false; this.emit('loading', false); this.emit('applied', this.app);
      this._res(this);
      if (this.want && C.key(this.want) !== this.key) this.pump();
    }).catch((e) => {
      this.busy = false; this.error = e; this.failedKey = tk;
      console.error('[Chars] could not apply look; previous valid look kept:', e);
      this.loading = false; this.emit('loading', false); this.emit('error', e);
      if (this.disposed) return;
      if (!this.api) { this._rej(e); return; }      // nothing valid to show yet: the caller switches to the fallback
      if (this.want && C.key(this.want) !== tk && C.key(this.want) !== this.key) this.pump();
    });
  };
  Inst.prototype.apply = async function (a) {
    const g = a.gender;
    let api = this.api, fresh = false;
    if (!api || this.gender !== g) {
      api = await lib.createCharacter(GK[g], {}).catch((e) => { if (faceKitOff(e)) return lib.createCharacter(GK[g], {}); throw e; });
      fresh = true;
    }
    try {
      const snap = snapshotOf(a);
      const itemsKey = JSON.stringify([snap.entries, snap.preset, snap.garmentPresets]);
      const colorKeys = snap.colors.map((c) => c.assetId + '/' + c.materialName).join('|');
      if (fresh || itemsKey !== this.itemsKey || colorKeys !== this.colorKeys) await api.restore(snap).catch((e) => { if (outfitFixOff(e)) return api.restore(snap); throw e; });
      else for (const c of snap.colors) await api.setColor(c.assetId, c.materialName, c.color);
      paintBase(api.root, a);
      this.itemsKey = itemsKey; this.colorKeys = colorKeys;
    } catch (e) {
      if (fresh) api.dispose();
      throw e;
    }
    if (this.disposed) { if (fresh) api.dispose(); return; }
    if (fresh) {
      const old = this.api, oldAnim = this.anim;
      this.api = api; this.gender = g;
      api.root.traverse((o) => { if (o.isMesh) { o.castShadow = !this.opts.noShadow; o.receiveShadow = true; } });
      this.anim = L.CharAnim.attach(api, g, oldAnim);
      const oldFace = this.face;
      this.face = L.Face ? L.Face.attach(api.root) : null;
      if (this.face && oldFace) { this.face.base = oldFace.base; this.face.set(oldFace.expr, oldFace.hold); }
      this.holder.add(api.root);
      if (old) { old.dispose(); }
      if (oldAnim) oldAnim.dispose();
      this.flushPending();
    } else {
      // newly worn pieces need the same shadow flags
      api.root.traverse((o) => { if (o.isMesh && !o.userData._sf) { o.castShadow = !this.opts.noShadow; o.receiveShadow = true; o.userData._sf = 1; } });
    }
    this.app = a;
  };
  function snapshotOf(a) {
    const entries = { outfit: a.outfitId, footwear: a.shoes, hair: a.hairId };
    if (a.faceId) entries.face = a.faceId;
    const garmentPresets = {};
    Object.keys(a.garments || {}).forEach((s) => { entries['garment:' + s] = a.garments[s]; garmentPresets['garment:' + s] = a.preset; });
    Object.keys(a.acc || {}).forEach((s) => { entries['accessory:' + s] = a.acc[s]; });
    const colors = [];
    const hair = byId.get(a.hairId);
    if (a.hairTone !== 'orig' && hair) {
      const mat = (hair.materials || []).find((m) => /HairTint$/.test(m));
      if (mat) colors.push({ assetId: hair.id, materialName: mat, color: C.hairHex(a.hairTone) });
      if (a.faceId) colors.push({ assetId: a.faceId, materialName: 'BrowsAndMoustache', color: browHex(a.hairTone) });
    }
    const ids = wornIds(a);
    Object.keys(a.colors || {}).forEach((grp) => {
      const G2 = C.GROUPS[grp]; if (!G2) return;
      ids.forEach((id) => { const it = byId.get(id); (it && it.materials || []).forEach((m) => { if (G2.re.test(m)) colors.push({ assetId: id, materialName: m, color: a.colors[grp] }); }); });
    });
    return { entries, preset: a.preset, garmentPresets, colors };
  }
  C.snapshotOf = snapshotOf;
  function browHex(tone) {
    T = T || window.THREE;
    const c = new T.Color(C.hairHex(tone)); c.multiplyScalar(tone === 'gray' ? 0.75 : 0.55);
    return '#' + c.getHexString();
  }
  /** base-body materials (cloned per instance by the pack's cloneCharacter): skin tone, iris, brows follow the hair */
  function paintBase(root, a) {
    const k = SKIN_MUL[a.skin] || SKIN_MUL[1];
    (function walk(o) {
      if (/^LEGACY_/.test(o.name)) return;               // worn items (also rigid ones under bones) are coloured by the pack module
      if (o.isMesh) [].concat(o.material).forEach((m) => {
        if (!m || !m.color) return;
        if (!m.userData.orig) m.userData.orig = m.color.toArray();
        const o0 = m.userData.orig;
        if (m.name === 'SkinTint' || m.name === 'SkinFace') m.color.setRGB(Math.min(1, o0[0] * k[0]), Math.min(1, o0[1] * k[1]), Math.min(1, o0[2] * k[2]));
        else if (m.name === 'IrisBrown') { if (a.eyeHex === 'orig') m.color.fromArray(o0); else m.color.set(a.eyeHex); }
        else if (m.name === 'Brows' || m.name === 'BrowsAndMoustache') { if (a.hairTone === 'orig') m.color.fromArray(o0); else m.color.set(browHex(a.hairTone)); }
      });
      o.children.forEach(walk);
    })(root);
  }
  Inst.prototype.flushPending = function () {
    const p = this.pending, an = this.anim; if (!an) return;
    if (p.seat) an.setSeat(p.seat);
    if (p.sit !== null) an.setSit(p.sit.on, p.sit.instant);
    if (p.look) an.lookAt(p.look);
    p.gest.forEach((n) => an.play(n)); p.gest = [];
  };
  /* animation API (also accepted before the model is loaded; applied once it is) */
  Inst.prototype.update = function (dt) { if (this.anim) this.anim.update(dt); if (this.face) this.face.update(dt); };
  /* gestures carry their facial part (the room can still set a specific expression on top) */
  const GEST_FACE = { speak: [null, 2.0], greet: ['smile', 2.2, 1.0], yes: ['agree', 1.8], no: ['disagree', 1.8], think: ['thinking', 2.8], sign: ['calm', 2.6], shake: ['smile', 2.8, 0.6] };
  Inst.prototype.play = function (name) {
    if (this.anim) this.anim.play(name); else this.pending.gest.push(name);
    const f = this.face, gf = GEST_FACE[name];
    if (f && gf) { if (gf[0]) f.set(gf[0], gf[1]); if (name === 'speak') f.talk(gf[1]); else if (gf[2]) f.talk(gf[2]); }
  };
  Inst.prototype.setSit = function (on) { this.pending.sit = { on: !!on, instant: false }; if (this.anim) this.anim.setSit(!!on); };
  Inst.prototype.pose = function (sit) { this.pending.sit = { on: !!sit, instant: true }; if (this.anim) this.anim.setSit(!!sit, true); };
  Inst.prototype.setSeat = function (s) { this.pending.seat = s; if (this.anim) this.anim.setSeat(s); };
  Inst.prototype.lookAt = function (v3) { this.pending.look = v3; if (this.anim) this.anim.lookAt(v3); };
  Inst.prototype.walk = function (on) { if (this.anim) this.anim.walk(on); };
  /** facial expression (L.Face.EXPR names); `hold` seconds, then back to the mood. No-op on models without morph targets */
  Inst.prototype.setExpr = function (name, hold) { if (this.face) this.face.set(name, hold); };
  Inst.prototype.setMood = function (name) { if (this.face) this.face.mood(name); };
  Inst.prototype.talk = function (sec) { if (this.face) this.face.talk(sec); };
  Object.defineProperty(Inst.prototype, 'gest', { get() { return this.anim ? this.anim.busy() : false; } });
  Inst.prototype.state = function () { return this.anim ? this.anim.state : 'loading'; };
  Inst.prototype.height = function () { return this.anim ? this.anim.height : (this.want && this.want.gender === 'f' ? 1.65 : 1.84); };
  Inst.prototype.headY = function () { return this.anim ? this.anim.headY : 1.38; };
  Inst.prototype.info = function () {
    let tris = 0, prims = 0;
    if (this.api) this.api.root.traverse((o) => { if (o.isMesh && o.visible && isVisible(o)) { prims++; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
    return { tris: Math.round(tris), prims };
  };
  function isVisible(o) { while (o) { if (!o.visible) return false; o = o.parent; } return true; }
  Inst.prototype.dispose = function () {
    if (this.disposed) return;
    this.disposed = true; C.stats.live--; LIVE.delete(this);
    if (this.anim) this.anim.dispose();
    if (this.api) this.api.dispose();
    this.group.removeFromParent();
    this.anim = null; this.api = null; this.face = null; this.listeners = [];
  };
  C.create = function (app, opts) { return new Inst(app, opts); };
  // quality profile switch (shadows on/off): the models' own materials recompile with the engine's materials
  const LIVE = new Set();
  if (L.Events) L.Events.on('g3quality', () => LIVE.forEach((i) => { if (i.api) i.api.root.traverse((o) => { if (o.isMesh) [].concat(o.material).forEach((m) => { if (m) m.needsUpdate = true; }); }); }));
  C.Inst = Inst;

  /* ======================= portraits (HUD, contacts, ratings, negotiation cards) ======================= */
  // one hidden instance re-dressed per request; results cached as data URLs, re-rendered when the look changes
  let P = null;
  const pCache = new Map(), pQueue = [], pPending = new Map();
  let pBusy = false;
  function rig() {
    if (P) return P;
    const G = L.G3;
    const scene = new T.Scene(); G.useEnv(scene);
    G.lights(scene, { key: 2.4, keyPos: [1.6, 2.6, 2.8], hemi: 0.8, rim: 1.6, rimPos: [-1.5, 2, -2], shadowBox: 0.8 });
    const cam = new T.PerspectiveCamera(20, 1, 0.1, 10);
    P = { scene, cam, inst: null };
    return P;
  }
  C.portraitKey = function (app, size, bg) { return C.key(C.norm(app)) + '|' + size + '|' + (bg || ''); };
  C.portrait = function (app, size, bg, onReady) {
    const G = L.G3;
    if (!G || !G.ok || G.lost || C.failed) return null;
    const key = C.portraitKey(app, size, bg);
    if (pCache.has(key)) { const u = pCache.get(key); pCache.delete(key); pCache.set(key, u); return u; }
    if (!pPending.has(key)) { pPending.set(key, []); pQueue.push({ key, app: C.norm(app), size, bg }); setTimeout(pump, 40); }
    if (onReady) pPending.get(key).push(onReady);
    return null;
  };
  function pump() {
    if (pBusy || !pQueue.length) return;
    pBusy = true;
    const job = pQueue.shift();
    const done = (url) => {
      const cbs = pPending.get(job.key) || []; pPending.delete(job.key);
      if (url) { pCache.set(job.key, url); if (pCache.size > 160) pCache.delete(pCache.keys().next().value); cbs.forEach((f) => { try { f(url); } catch (e) { console.error(e); } }); }
      pBusy = false; setTimeout(pump, 30);
    };
    C.boot().then(() => {
      const R = rig();
      if (!R.inst) { R.inst = new Inst(job.app, { noShadow: false }); R.scene.add(R.inst.group); }
      else R.inst.set(job.app);
      return waitApplied(R.inst, job.app).then(() => render(R, job));
    }).then(done, (e) => { console.warn('[Chars] portrait failed', e); done(null); });
  }
  function waitApplied(inst, app) {
    const k = C.key(C.norm(app));
    if (inst.key === k && !inst.busy) return Promise.resolve();
    return new Promise((res, rej) => {
      const f = (ev) => {
        if (ev === 'applied' && inst.key === k) { inst.listeners = inst.listeners.filter((x) => x !== f); res(); }
        else if (ev === 'error') { inst.listeners = inst.listeners.filter((x) => x !== f); rej(inst.error); }
      };
      inst.on(f);
    });
  }
  function render(R, job) {
    const G = L.G3, inst = R.inst;
    if (!inst.anim) return null;
    inst.anim.portraitPose();
    inst.group.rotation.y = -0.32;
    inst.group.updateMatrixWorld(true);
    // head-and-shoulders: from the upper chest to above the hair (a hat adds its crown), whatever the body height
    const hy = inst.headY();
    const top = meshTop(inst.group, inst.height() + 0.08) + 0.025, bot = hy - 0.2;
    const cy = (top + bot) / 2, dist = ((top - bot) / 2) / Math.tan((R.cam.fov * Math.PI / 180) / 2) * 1.03;
    R.cam.aspect = 1; R.cam.position.set(dist * 0.1, cy + 0.03, dist); R.cam.lookAt(0.01, cy, 0); R.cam.updateProjectionMatrix();
    const px = Math.min(512, Math.round(job.size * 2));
    const cv = G.snapshot(R.scene, R.cam, px, px, [0, 0]);
    if (!cv) return null;
    const out = document.createElement('canvas'); out.width = out.height = px;
    const g = out.getContext('2d');
    const b = job.bg || '#22344B';
    const gr = g.createLinearGradient(0, 0, 0, px); gr.addColorStop(0, L.util.shade(b, 0.28)); gr.addColorStop(1, L.util.shade(b, -0.28));
    g.fillStyle = gr; g.fillRect(0, 0, px, px);
    const rg = g.createRadialGradient(px * 0.5, px * 0.42, 0, px * 0.5, px * 0.42, px * 0.6); rg.addColorStop(0, 'rgba(255,240,215,0.22)'); rg.addColorStop(1, 'rgba(255,240,215,0)');
    g.fillStyle = rg; g.fillRect(0, 0, px, px);
    g.drawImage(cv, 0, 0);
    return out.toDataURL('image/jpeg', 0.9);       // opaque background: JPEG is ~5× lighter than PNG in the cache
  }
  /** highest point of the visible, posed meshes (hair, hat…): skinned meshes are measured with their current bone pose */
  const _bx = { b: null };
  function meshTop(root, fallback) {
    const b = _bx.b || (_bx.b = new T.Box3());
    let top = -Infinity;
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!o.isMesh || !isVisible(o)) return;
      if (o.isSkinnedMesh) { o.computeBoundingBox(); b.copy(o.boundingBox); }
      else { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); b.copy(o.geometry.boundingBox); }
      b.applyMatrix4(o.matrixWorld);
      if (isFinite(b.max.y)) top = Math.max(top, b.max.y);
    });
    return isFinite(top) && top > 0.5 ? top : fallback;
  }
  C.clearPortraits = function () { pCache.clear(); };
  C.portraitStats = () => ({ cached: pCache.size, queued: pQueue.length });
  return C;
})();

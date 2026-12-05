/* LEGACY — Codex building pack 01 in the 3D city (Alpha 3.0).
   * The 20 runtime GLBs (copied byte-for-byte to assets/buildings/ by dev/sync_buildings.py) are loaded lazily, one per
     building id, only when a plot of the current city needs it; the parse is cached by L.GLB and the template here.
   * Instances share the template geometry and textures (userData.shared → never disposed with a plot).
   * Country Visual Presets (L.D.COUNTRY_VISUALS) are applied in code: per (building, country) material clones with a
     mixed base-colour factor (textured walls/stone/brick keep their texture), a recoloured copy of the
     *_Architectural_Finish vertex colours (light trims / dark frames / painted accents / green accents) and a few small
     props at the lot front. The GLB files are never modified. Variants are created on demand and cached.
   * Scale: 1 m = SCALE city units (one city cell = 10 m, a storey ≈ the procedural FL); pivot = ground centre (Codex manifest), front = +Z.
   * Interior-ready: every instance carries userData.portal (front door point, world units) and L.Bld.enter(id) looks
     the id up in L.Bld.INTERIORS — empty in Alpha 3.0 (no interiors yet), a later stage registers scene loaders there. */
'use strict';
L.Bld = (function () {
  const G = L.G3;
  const B = { SCALE: 0.1, ROOT: 'assets/buildings/', INTERIORS: {}, stats: { templates: 0, failed: 0, ms: 0, variants: 0, instances: 0 } };
  let T = null, manP = null, man = null;

  B.manifest = function () {
    if (!manP) {
      manP = fetch(B.ROOT + 'asset_manifest.json').then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then((j) => { man = {}; j.assets.forEach((a) => { man[a.id] = a; }); return man; })
        .catch((e) => { manP = null; throw e; });
    }
    return manP;
  };
  B.entry = (id) => (man && man[id]) || null;
  /** 320 px copy of the Codex three-quarter preview (UI cards, 2D fallback) */
  B.preview = (id) => B.ROOT + 'previews/' + id + '.jpg';
  B.enter = function (id) { const f = B.INTERIORS[id]; return f ? f(id) : false; };

  /* ---------------- templates (one per building id) ---------------- */
  const KIND = [['_Architectural_Finish', 'finish'], ['_Brass', 'brass'], ['_Brick', 'brick'], ['_Glazing', 'glass'], ['_Soft_Light', 'light'], ['_Stone', 'stone'], ['_Wall', 'wall']];
  const kindOf = (name) => { for (const [s, k] of KIND) if (name && name.indexOf(s) >= 0) return k; return 'other'; };
  const tpl = new Map();
  function template(id) {
    if (tpl.has(id)) return tpl.get(id);
    T = T || window.THREE;
    const t0 = performance.now();
    const p = B.manifest().then((m) => {
      const a = m[id]; if (!a) throw new Error('[Bld] unknown building ' + id);
      return L.GLB.loader.loadAsync(B.ROOT + a.path_to_glb);
    }).then((res) => {
      const parts = [];
      res.scene.updateMatrixWorld(true);
      res.scene.traverse((o) => {
        if (!o.isMesh) return;
        o.geometry.userData.shared = true;
        const mat = o.material;
        if (mat.map) mat.map.userData.shared = true;
        if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
        parts.push({ name: o.name, kind: kindOf(mat.name), geo: o.geometry, mat, avg: avgColor(o.geometry) });
      });
      const box = new T.Box3().setFromObject(res.scene);
      B.stats.templates++; B.stats.ms += performance.now() - t0;
      return { id, parts, box, size: box.getSize(new T.Vector3()) };
    });
    p.catch((e) => { tpl.delete(id); B.stats.failed++; console.warn('[Bld]', id, e && e.message); });
    tpl.set(id, p);
    return p;
  }
  B.template = template;
  B.ready = (id) => tplDone.has(id);
  const tplDone = new Set();
  function avgColor(geo) {
    const c = geo.attributes.color; if (!c) return null;
    let r = 0, g = 0, b = 0; const n = c.count, st = Math.max(1, Math.floor(n / 400)); let k = 0;
    for (let i = 0; i < n; i += st) { r += c.getX(i); g += c.getY(i); b += c.getZ(i); k++; }
    return [r / k, g / k, b / k];
  }

  /* ---------------- Country Visual Presets ---------------- */
  const _c = T && new T.Color();
  const lin = (css) => new (window.THREE.Color)(css);              // css (sRGB) → linear working colour
  /** Textured wall/stone/brick materials: the Codex detail maps are near-neutral (measured ≈ 97 % grey) and the hue lives in
      material.color, so the preset works as a soft colour filter on that factor: hue identity stays (a violet club turns plum,
      not beige), while the lightness moves only a little towards the preset (geometric, k × 0.2). */
  const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  function tint(mat, target, k) {
    if (!target || !(k > 0)) return;
    const t = lin(target), lt = Math.max(1e-3, lum(t)), o = mat.color, lo = lum(o), w = k * 0.6;
    o.setRGB(o.r * (1 + (t.r / lt - 1) * w), o.g * (1 + (t.g / lt - 1) * w), o.b * (1 + (t.b / lt - 1) * w));
    const lm = lum(o), want = lo * Math.pow(lt / Math.max(1e-3, lo), k * 0.2);
    if (lm > 1e-4) o.multiplyScalar(want / lm);
  }
  /** colour factor that turns the (uniform) vertex colour `avg` into `target`, mixed by k */
  function retint(mat, avg, target, k) {
    if (!avg || !target) return;
    const t = lin(target);
    const f = [t.r / Math.max(0.02, avg[0]), t.g / Math.max(0.02, avg[1]), t.b / Math.max(0.02, avg[2])].map((v) => Math.max(0.4, Math.min(1.8, v)));
    mat.color.setRGB(1 + (f[0] - 1) * k, 1 + (f[1] - 1) * k, 1 + (f[2] - 1) * k);
  }
  /** vertex-colour groups of *_Architectural_Finish → preset groups; lightness keeps most of the original shading */
  function recolor(geo, P) {
    const src = geo.attributes.color;
    const out = new Float32Array(src.count * src.itemSize);
    const C = window.THREE.Color, SRGB = window.THREE.SRGBColorSpace;
    const c = new C(), o = new C(), hsl = { h: 0, s: 0, l: 0 }, th = { h: 0, s: 0, l: 0 };
    const tg = {}; ['light', 'dark', 'accent', 'accent2'].forEach((g) => { if (P[g]) { const x = new C(P[g][0]); const h = { h: 0, s: 0, l: 0 }; x.getHSL(h, SRGB); tg[g] = { h, k: P[g][1] }; } });
    const memo = new Map(), nor = geo.attributes.normal, pos = geo.attributes.position;
    const roofY = (geo.boundingBox || (geo.computeBoundingBox(), geo.boundingBox)).max.y * 0.45;
    for (let i = 0; i < src.count; i++) {
      const r = src.getX(i), g = src.getY(i), b = src.getZ(i);
      const roof = nor && pos && nor.getY(i) > 0.55 && pos.getY(i) > roofY ? 1 : 0;   // roof surfaces: half strength
      const key = (((r * 255) | 0) * 65536 + ((g * 255) | 0) * 256 + ((b * 255) | 0)) * 2 + roof;
      let v = memo.get(key);
      if (!v) {
        c.setRGB(r, g, b); c.getHSL(hsl, SRGB);
        let grp = null;
        if (hsl.l >= 0.6) grp = 'light';
        else if (hsl.s < 0.12) grp = null;                                   // neutral greys (stone, metal) stay
        else if (hsl.h >= 70 / 360 && hsl.h <= 200 / 360) grp = 'accent2';   // green shutters, planters, frames
        else if (hsl.l < 0.36) grp = 'dark';
        else grp = 'accent';
        if (grp && tg[grp]) {
          const t = tg[grp];
          o.setHSL(t.h.h, t.h.s, hsl.l + (t.h.l - hsl.l) * 0.45, SRGB);
          // identity hues (blue bank panels, teal tech glass frames) move little when the preset hue is far away
          let hd = Math.abs(hsl.h - t.h.h); if (hd > 0.5) hd = 1 - hd;
          const hue = hsl.s < 0.12 ? 1 : Math.max(0.25, Math.min(1, 1 - (hd - 1 / 6) * 3));
          c.lerp(o, t.k * Math.max(0, 1 - 1.5 * hsl.s) * hue * (roof ? 0.5 : 1));
        }
        v = [c.r, c.g, c.b]; memo.set(key, v);
      }
      const j = i * src.itemSize; out[j] = v[0]; out[j + 1] = v[1]; out[j + 2] = v[2]; if (src.itemSize === 4) out[j + 3] = 1;
    }
    const g2 = new window.THREE.BufferGeometry();
    Object.keys(geo.attributes).forEach((k) => { g2.setAttribute(k, k === 'color' ? new window.THREE.BufferAttribute(out, src.itemSize) : geo.attributes[k]); });
    g2.setIndex(geo.index); geo.groups.forEach((x) => g2.addGroup(x.start, x.count, x.materialIndex));
    g2.boundingBox = geo.boundingBox; g2.boundingSphere = geo.boundingSphere;
    g2.userData.shared = true;
    return g2;
  }
  const variants = new Map();
  function variant(t, country) {
    const key = t.id + '|' + country;
    if (variants.has(key)) return variants.get(key);
    const P = (L.D.COUNTRY_VISUALS || {})[country] || null;
    const v = { mats: {}, geos: {} };
    t.parts.forEach((p) => {
      const m = p.mat.clone(); m.userData.shared = true;
      if (P) {
        if (p.kind === 'wall' && P.wall) tint(m, P.wall[0], P.wall[1]);
        else if (p.kind === 'stone' && P.stone) tint(m, P.stone[0], P.stone[1]);
        else if (p.kind === 'brick' && P.brick) tint(m, P.brick[0], P.brick[1]);
        else if (p.kind === 'brass') retint(m, p.avg, P.brass, 0.55);
        else if (p.kind === 'glass') retint(m, p.avg, P.glass, 0.5);
        else if (p.kind === 'finish' && p.geo.attributes.color) v.geos[p.name] = recolor(p.geo, P);
      }
      v.mats[p.name] = m;
    });
    v.decor = P && P.decor ? decor(P.decor, t.box, t.id) : null;
    variants.set(key, v); B.stats.variants++;
    return v;
  }

  /* ---------------- small national props at the lot front (metres, building space) ---------------- */
  const MP = { pot: [0.8, 0, 5], plant: [0.92, 0, 0], metal: [0.35, 0.85, 0], dark: [0.6, 0, 0], stone: [0.85, 0, 5], glow: [0.5, 0, 0] };
  function decor(style, box, id) {
    const K = new G.Builder();
    const fz = box.max.z - 0.75, ax = Math.max(1.2, box.max.x - 0.9);
    const spots = [[-ax, fz], [ax, fz]];
    const hash = L.util.hash(id + style);
    spots.forEach(([x, z], i) => {
      const alt = (hash + i) % 2;
      if (style === 'it') {
        if (alt) { // terracotta pot with geraniums
          K.add(G.geo.cyl(14), G.M(x, 0.25, z, 0, 0, 0, 0.62, 0.5, 0.62), '#B65A3C', MP.pot);
          for (let k = 0; k < 9; k++) { const a = k * 2.3, rr = 0.08 + (k % 3) * 0.08; K.add(G.geo.sph(8), G.M(x + Math.cos(a) * rr, 0.6 + (k % 2) * 0.08, z + Math.sin(a) * rr, 0, 0, 0, 0.2, 0.17, 0.2), k % 3 ? '#C23B32' : '#3F6B35', MP.plant); }
        } else {   // potted olive tree
          K.add(G.geo.cyl(14), G.M(x, 0.22, z, 0, 0, 0, 0.58, 0.44, 0.58), '#C77A4E', MP.pot);
          K.add(G.geo.cyl(6), G.M(x, 0.85, z, 0, 0, 0.08, 0.07, 0.9, 0.07), '#6B5440', MP.dark);
          K.add(G.geo.sph(10), G.M(x, 1.5, z, 0, 0, 0, 0.95, 0.7, 0.95), '#7D8C5A', MP.plant);
        }
      } else if (style === 'fr') { // clipped boxwood cone in a grey-blue planter
        K.box(x, 0, z, 0.62, 0.48, 0.62, '#4A5568', MP.pot);
        K.add(G.geo.cone(12), G.M(x, 1.05, z, 0, 0, 0, 0.62, 1.15, 0.62), '#4F6B3A', MP.plant);
        K.add(G.geo.sph(6), G.M(x, 0.5, z + 0.32, 0, 0, 0, 0.06, 0.06, 0.06), '#C9B98C', MP.metal);
      } else if (style === 'uk') {
        if (alt) { // black heritage lantern post
          K.add(G.geo.cyl(10), G.M(x, 0.08, z, 0, 0, 0, 0.32, 0.16, 0.32), '#1B1F22', MP.metal);
          K.add(G.geo.cyl(8), G.M(x, 1.35, z, 0, 0, 0, 0.09, 2.5, 0.09), '#1B1F22', MP.metal);
          K.box(x, 2.55, z, 0.34, 0.42, 0.34, '#F3D9A0', MP.glow);
          K.add(G.geo.cone(4), G.M(x, 3.08, z, 0, Math.PI / 4, 0, 0.52, 0.22, 0.52), '#1B1F22', MP.metal);
        } else {   // dark green planter box with white and burgundy flowers
          K.box(x, 0, z, 1.1, 0.45, 0.5, '#24473A', MP.dark);
          for (let k = 0; k < 7; k++) K.add(G.geo.sph(8), G.M(x - 0.42 + k * 0.14, 0.55, z + ((k % 2) - 0.5) * 0.14, 0, 0, 0, 0.2, 0.17, 0.2), k % 2 ? '#E8E1D2' : '#6A2733', MP.plant);
        }
      } else if (style === 'us') {
        if (alt) { // graphite concrete planter with a shrub
          K.box(x, 0, z, 1.0, 0.5, 0.6, '#4B5058', MP.stone);
          K.add(G.geo.sph(10), G.M(x, 0.75, z, 0, 0, 0, 0.9, 0.55, 0.5), '#5E7F45', MP.plant);
        } else {   // brushed-steel bollards
          for (let k = -1; k <= 1; k++) K.add(G.geo.cyl(10), G.M(x + k * 0.45, 0.4, z + 0.1, 0, 0, 0, 0.18, 0.8, 0.18), '#B9BCC0', MP.metal);
        }
      }
    });
    if (!K.vc) return null;
    const g = K.build(); g.userData.shared = true;
    // 35% larger so they read at city zoom, each prop scaled around its own spot on the ground
    const P2 = g.attributes.position;
    for (let i = 0; i < P2.count; i++) { const x = P2.getX(i), sx = x < 0 ? -ax : ax; P2.setXYZ(i, sx + (x - sx) * 1.35, P2.getY(i) * 1.35, fz + (P2.getZ(i) - fz) * 1.35); }
    g.computeBoundingSphere();
    return g;
  }

  /* ---------------- instances ---------------- */
  function build(t, country) {
    const v = variant(t, country);
    const g = new T.Group();
    t.parts.forEach((p) => {
      const m = new T.Mesh(v.geos[p.name] || p.geo, v.mats[p.name]);
      m.name = p.name; m.castShadow = true; m.receiveShadow = true;
      g.add(m);
    });
    if (v.decor) { const d = new T.Mesh(v.decor, G.mat.std); d.castShadow = true; d.receiveShadow = true; d.name = 'country_decor'; g.add(d); }
    g.scale.setScalar(B.SCALE);
    B.stats.instances++;
    return g;
  }
  /**
   * Promise<{ group, size:{x,y,z} (city units), portal:[x,y,z] (local) }>. The group sits on the ground at its pivot.
   * rot: rotation around Y (0 → front faces +Z).
   */
  B.make = function (id, country, rot) {
    T = T || window.THREE;
    return template(id).then((t) => {
      tplDone.add(id);
      const holder = new T.Group();
      const g = build(t, country);
      holder.add(g);
      // soft contact shadow under the lot base (helps the Low profile, where real shadows are off)
      if (G.mat.blob && G.mat.blob.map) G.mat.blob.map.userData.shared = true;   // the shared blob texture must survive plot disposal
      const bl = G.blob(t.size.x * B.SCALE * 1.18, t.size.z * B.SCALE * 1.18, 0.32); bl.position.y = 0.002; holder.add(bl);
      holder.rotation.y = rot || 0;
      const s = { x: t.size.x * B.SCALE, y: t.size.y * B.SCALE, z: t.size.z * B.SCALE };
      holder.userData.bld = { id, country, size: s, portal: [0, 0, t.box.max.z * B.SCALE] };
      return holder;
    });
  };
  /** preload templates (no rendering): used by the demo switcher */
  B.preload = (ids) => Promise.all(ids.map((id) => template(id).then(() => tplDone.add(id)).catch(() => null)));
  B.info = () => ({ templates: tpl.size, variants: variants.size, stats: B.stats, glbBytes: L.GLB.stats.bytes });
  void _c;
  return B;
})();

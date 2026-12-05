/* LEGACY — 3D city: real-time WebGL diorama (orthographic isometric camera) that keeps the WorldRenderer interface
   (setModel, render, resize, focus, zoomBy, burst, invalidate, destroy, onSelect, onCollect) so game logic is untouched.
   Buildings are generated procedurally from parts (walls, cornices, windows, shutters, balconies, roofs, awnings…)
   and merged into one vertex-coloured mesh per building. */
'use strict';
L.City3D = (function () {
  const G = L.G3, U = L.util, W2 = L.World;
  const C3 = {};
  let T = window.THREE || null;
  const N = 12, OFF = 6;
  const PLOTS = W2.PLOTS;
  const DECOR = W2.DECOR;   // shared with the 2D renderer (Alpha 3.0 layout)
  const TREES = [[0, 4], [0, 5], [0, 7], [1, 11], [2, 11], [0, 11], [4, 11], [5, 11], [6, 11], [7, 11], [7, 10], [9, 11], [10, 11], [11, 11], [11, 9], [11, 10], [11, 0], [10, 0], [9, 0], [8.5, 0.2], [5, 0], [11, 5], [11, 7], [0, 9], [0, 10], [4, 10]];
  const PARK_TREES = [[4.4, 5.1], [7.3, 6.6], [5.3, 7.5], [6.8, 4.4], [4.3, 7.0], [7.6, 5.3]];
  const LAMPS = [[3.15, 2.2], [3.15, 6.2], [3.15, 10.2], [7.8, 3.15], [11, 3.15], [8.15, 6.2], [8.15, 10.2], [1.5, 7.85], [5.5, 7.85], [10.5, 7.85], [5.5, 3.15], [1, 3.15]];
  const ROADS = [3, 8];
  const isRoad = (x, y) => ROADS.includes(x) || ROADS.includes(y);
  const FL = 0.3; // floor height

  const MP = {
    wall: [0.9, 0, 0], stone: [0.85, 0, 5], trim: [0.65, 0, 0], tile: [0.72, 0, 4], slate: [0.55, 0.1, 4], zinc: [0.42, 0.45, 0],
    wood: [0.62, 0, 6], metal: [0.35, 0.85, 0], gold: [0.28, 1, 0], fabric: [0.85, 0, 8], plant: [0.92, 0, 0], asphalt: [0.95, 0, 0],
    grass: [1, 0, 0], paving: [0.9, 0, 5], dark: [0.6, 0, 0], paint: [0.3, 0.2, 0], chrome: [0.15, 1, 0], glow: [0.5, 0, 0]
  };

  /* ---------------- facade helper ---------------- */
  function Face(cx, cz, nx, nz, len) { this.cx = cx; this.cz = cz; this.nx = nx; this.nz = nz; this.len = len; this.ry = Math.atan2(nx, nz); this.tx = Math.cos(this.ry); this.tz = -Math.sin(this.ry); }
  Face.prototype.box = function (B, u, y, w, h, d, out, color, mp, geo) {
    const x = this.cx + this.tx * u + this.nx * (out + d / 2), z = this.cz + this.tz * u + this.nz * (out + d / 2);
    B.add(geo || G.geo.box(), G.M(x, y + h / 2, z, 0, this.ry, 0, w, h, d), color, mp);
  };
  function faces(x, z, w, d) {
    return { front: new Face(x, z + d / 2, 0, 1, w), right: new Face(x + w / 2, z, 1, 0, d), back: new Face(x, z - d / 2, 0, -1, w), left: new Face(x - w / 2, z, -1, 0, d) };
  }
  function windowAt(K, f, u, y, w, h, st) {
    const B = K.B;
    f.box(B, u, y - 0.016, w + 0.05, 0.02, 0.04, 0, st.trim, MP.trim);
    f.box(B, u, y, w + 0.032, h + 0.03, 0.012, 0, st.frame || st.trim, MP.trim);
    f.box(K.Gl, u, y + 0.015, w, h, 0.008, 0.008);
    f.box(B, u, y + 0.015, 0.007, h, 0.006, 0.016, st.frame || st.trim, MP.trim);
    if (h > 0.12) f.box(B, u, y + 0.015 + h * 0.62, w, 0.007, 0.006, 0.016, st.frame || st.trim, MP.trim);
    if (st.shutters) { f.box(B, u - w / 2 - 0.032, y + 0.005, 0.046, h + 0.02, 0.012, 0.004, st.shutter, MP.wood); f.box(B, u + w / 2 + 0.032, y + 0.005, 0.046, h + 0.02, 0.012, 0.004, st.shutter, MP.wood); }
    if (st.key) f.box(B, u, y + h + 0.03, 0.034, 0.04, 0.02, 0, st.trim, MP.trim);
  }
  function balcony(K, f, u, y, w, st) {
    f.box(K.B, u, y, w, 0.022, 0.1, 0, st.trim, MP.stone);
    f.box(K.B, u, y + 0.1, w, 0.012, 0.012, 0.09, st.rail || '#2B2F33', MP.metal);
    for (let i = 0; i <= 6; i++) f.box(K.B, u - w / 2 + 0.01 + i * (w - 0.02) / 6, y + 0.022, 0.008, 0.08, 0.008, 0.088, st.rail || '#2B2F33', MP.metal);
    if (st.flowers) for (let i = 0; i < 3; i++) f.box(K.B, u - w / 3 + i * w / 3, y + 0.025, 0.05, 0.03, 0.03, 0.06, ['#C0553A', '#D8A13A', '#8E3D4B'][i], MP.plant);
  }
  function awning(K, f, u, y, w, col, col2) {
    const n = Math.max(3, Math.round(w / 0.06));
    for (let i = 0; i < n; i++) {
      const uu = u - w / 2 + (i + 0.5) * w / n;
      const x = f.cx + f.tx * uu + f.nx * 0.09, z = f.cz + f.tz * uu + f.nz * 0.09;
      K.B.add(G.geo.box(), G.M(x, y, z, 0.55 * (f.nz || 0), f.ry, -0.55 * (f.nx || 0), w / n, 0.012, 0.2), i % 2 ? col : col2, MP.fabric);
    }
    // valance
    f.box(K.B, u, y - 0.075, w, 0.035, 0.006, 0.17, col, MP.fabric);
  }
  function door(K, f, u, w, h, st) {
    f.box(K.B, u, 0, w + 0.05, h + 0.04, 0.02, 0, st.trim, MP.stone);
    f.box(K.B, u, 0, w, h, 0.012, 0.012, st.door || '#3A2418', MP.wood);
    f.box(K.Gl, u, h * 0.5, w * 0.7, h * 0.4, 0.004, 0.026);
    f.box(K.B, u + w * 0.32, h * 0.45, 0.012, 0.012, 0.012, 0.026, '#C9A24E', MP.gold);
  }
  function sign(K, f, u, y, w, col, gold) {
    f.box(K.B, u, y, w, 0.065, 0.016, 0, col, MP.paint);
    f.box(K.B, u, y + 0.012, w * 0.7, 0.04, 0.006, 0.016, gold || '#C9A24E', MP.gold);
  }
  function planter(K, x, z, col) {
    K.B.box(x, 0, z, 0.08, 0.06, 0.08, '#7D6B58', MP.stone);
    K.B.add(G.geo.sph(8), G.M(x, 0.11, z, 0, 0, 0, 0.1, 0.11, 0.1), col || '#4F7A3A', MP.plant);
  }
  function umbrella(K, x, z, col) {
    K.B.add(G.geo.cyl(6), G.M(x, 0.11, z, 0, 0, 0, 0.012, 0.22, 0.012), '#D8D0C0', MP.metal);
    K.B.add(G.geo.cone(10), G.M(x, 0.25, z, 0, 0, 0, 0.26, 0.07, 0.26), col, MP.fabric);
    K.B.add(G.geo.cyl(8), G.M(x, 0.06, z, 0, 0, 0, 0.1, 0.012, 0.1), '#F1E7D5', MP.wood);
    [[0.07, 0], [-0.07, 0], [0, 0.07], [0, -0.07]].forEach(([dx, dz]) => K.B.box(x + dx, 0, z + dz, 0.03, 0.045, 0.03, '#5A3A2A', MP.wood));
  }

  /* ---------------- roofs by country ---------------- */
  function roof(K, x, z, w, d, y, C, opt) {
    opt = opt || {};
    const rt = opt.type || C.roofType, rc = opt.color || C.roof;
    K.B.box(x, y, z, w + 0.05, 0.035, d + 0.05, C.trim, MP.trim);
    y += 0.035;
    if (rt === 'terra') {
      K.B.add(G.geo.hip(0.3), G.M(x, y, z, 0, 0, 0, w + 0.1, Math.min(w, d) * 0.3, d + 0.1), rc, MP.tile, [0.85, 1.05, 0, 1]);
      return y + Math.min(w, d) * 0.3;
    }
    if (rt === 'mansard') {
      const h = 0.26;
      K.B.add(G.geo.hip(0.72), G.M(x, y, z, 0, 0, 0, w + 0.02, h, d + 0.02), rc, MP.zinc, [0.85, 1.05, 0, 1]);
      K.B.add(G.geo.hip(0.5), G.M(x, y + h, z, 0, 0, 0, w * 0.72, 0.07, d * 0.72), G.mul(rc, 0.85), MP.zinc);
      // dormers on visible sides
      const nd = Math.max(1, Math.round(w / 0.45));
      for (let i = 0; i < nd; i++) {
        const u = -w / 2 + (i + 0.5) * w / nd;
        K.B.box(x + u, y + 0.04, z + d / 2 - 0.02, 0.1, 0.13, 0.08, C.trim, MP.trim);
        K.Gl.box(x + u, y + 0.06, z + d / 2 + 0.021, 0.06, 0.08, 0.004);
        K.B.add(G.geo.gable(), G.M(x + u, y + 0.17, z + d / 2 - 0.02, 0, Math.PI / 2, 0, 0.1, 0.05, 0.12), rc, MP.zinc);
      }
      return y + h + 0.07;
    }
    if (rt === 'slate') {
      const h = Math.min(w, d) * 0.42;
      K.B.add(G.geo.gable(), G.M(x, y, z, 0, 0, 0, w + 0.08, h, d + 0.08), rc, MP.slate, [0.85, 1.05, 0, 1]);
      [[-1], [1]].forEach(([s]) => { K.B.box(x + s * (w / 2 - 0.08), y, z - d * 0.15, 0.09, h + 0.12, 0.08, '#8E4636', MP.stone); K.B.box(x + s * (w / 2 - 0.08), y + h + 0.12, z - d * 0.15, 0.11, 0.025, 0.1, '#6E3628', MP.stone); });
      return y + h;
    }
    // flat roof: parapet + rooftop units
    K.B.box(x, y, z + d / 2 - 0.02, w, 0.06, 0.04, C.trim, MP.trim); K.B.box(x, y, z - d / 2 + 0.02, w, 0.06, 0.04, C.trim, MP.trim);
    K.B.box(x + w / 2 - 0.02, y, z, 0.04, 0.06, d, C.trim, MP.trim); K.B.box(x - w / 2 + 0.02, y, z, 0.04, 0.06, d, C.trim, MP.trim);
    if (!opt.clean) { K.B.box(x - w * 0.15, y, z - d * 0.15, w * 0.25, 0.08, d * 0.2, '#9A9EA3', MP.metal); if (w > 1) K.B.add(G.geo.cyl(10), G.M(x + w * 0.25, y + 0.14, z - d * 0.2, 0, 0, 0, 0.16, 0.2, 0.16), '#8A5A3A', MP.wood); }
    return y + 0.06;
  }

  /** classic city block: ground floor + upper floors with windows; returns top y (under the roof) */
  function block(K, x, z, w, d, floors, C, st) {
    const wall = st.wall, y0 = 0.05;
    K.B.box(x, 0, z, w + 0.04, y0, d + 0.04, '#9C9182', MP.stone);
    const gh = st.groundH || 0.36, H = gh + (floors - 1) * FL;
    K.B.box(x, y0, z, w, gh, d, st.base || G.mul(wall, 0.92), st.rustic ? MP.stone : MP.wall, 0, [0.8, 1]);
    K.B.box(x, y0 + gh, z, w, H - gh, d, wall, MP.wall, 0, [0.9, 1.05]);
    K.B.box(x, y0 + gh - 0.02, z, w + 0.04, 0.03, d + 0.04, C.trim, MP.trim);
    if (floors > 2) K.B.box(x, y0 + H - FL * 0.15, z, w + 0.03, 0.025, d + 0.03, C.trim, MP.trim);
    const F = faces(x, z, w, d);
    const wst = { trim: C.trim, shutter: C.shutter, shutters: st.shutters != null ? st.shutters : (C.roofType === 'terra' || C.roofType === 'mansard'), key: C.roofType !== 'flat', frame: st.frame };
    [F.front, F.right].forEach((f, fi) => {
      const n = Math.max(1, Math.floor(f.len / (st.winGap || 0.26)));
      for (let fl = 1; fl < floors; fl++) {
        const y = y0 + gh + (fl - 1) * FL + 0.07;
        for (let i = 0; i < n; i++) {
          const u = -f.len / 2 + (i + 0.5) * f.len / n;
          windowAt(K, f, u, y, st.winW || 0.1, st.winH || 0.15, wst);
        }
        if (st.balcony && fl >= 1 && (fl % 2 === 1 || st.balcony === 'all') && fi === 0) balcony(K, f, 0, y - 0.03, Math.min(f.len * 0.6, 0.5), { trim: C.trim, flowers: C.roofType === 'terra' });
      }
    });
    // simple windows on the back sides (visible only when rotating)
    [F.back, F.left].forEach((f) => { for (let fl = 1; fl < floors; fl++) { const n = Math.max(1, Math.floor(f.len / 0.3)); for (let i = 0; i < n; i++) f.box(K.Gl, -f.len / 2 + (i + 0.5) * f.len / n, y0 + gh + (fl - 1) * FL + 0.07, 0.1, 0.15, 0.006, 0.002); } });
    return { top: y0 + H, F, gh, y0 };
  }

  /* ---------------- buildings ---------------- */
  function carMesh(B, Gl, x, z, ry, color, kind, s) {
    s = s || 1;
    const M = (dx, dy, dz, w, h, d, c, mp, geo) => {
      const cs = Math.cos(ry), sn = Math.sin(ry);
      B.add(geo || G.geo.box(), G.M(x + (dx * cs + dz * sn) * s, dy * s, z + (-dx * sn + dz * cs) * s, 0, ry, 0, w * s, h * s, d * s), c, mp);
    };
    const low = kind === 'sport' || kind === 'roadster';
    M(0, 0.05, 0, 0.17, 0.06, 0.36, color, MP.paint);
    M(0, 0.04, 0.17, 0.16, 0.05, 0.04, color, MP.paint);
    if (kind !== 'roadster') M(0, 0.11, -0.02, 0.15, low ? 0.045 : 0.06, low ? 0.17 : 0.2, color, MP.paint);
    const cs = Math.cos(ry), sn = Math.sin(ry);
    if (kind !== 'roadster') Gl.add(G.geo.box(), G.M(x + (0 * cs + -0.02 * sn) * s, (low ? 0.128 : 0.137) * s, z + (-0 * sn + -0.02 * cs) * s, 0, ry, 0, 0.152 * s, (low ? 0.03 : 0.04) * s, (low ? 0.15 : 0.18) * s));
    else M(0, 0.085, -0.04, 0.14, 0.02, 0.08, '#3A2418', MP.wood);
    [[-0.085, 0.11], [0.085, 0.11], [-0.085, -0.11], [0.085, -0.11]].forEach(([dx, dz]) => {
      const cxx = x + (dx * cs + dz * sn) * s, czz = z + (-dx * sn + dz * cs) * s;
      B.add(G.geo.cyl(10), G.M(cxx, 0.035 * s, czz, 0, ry, Math.PI / 2, 0.07 * s, 0.03 * s, 0.07 * s), '#1B1B1D', MP.dark);
      B.add(G.geo.cyl(8), G.M(cxx + Math.sign(dx) * 0.012 * s * cs, 0.035 * s, czz - Math.sign(dx) * 0.012 * s * sn, 0, ry, Math.PI / 2, 0.04 * s, 0.008 * s, 0.04 * s), '#C9C9C9', MP.chrome);
    });
    M(0, 0.05, 0.19, 0.12, 0.012, 0.008, '#E8E3D6', MP.chrome);
  }

  /** builds one plot/decor object into {B, Gl} builders in local coordinates centred on the footprint */
  function buildObject(K, o, C) {
    const lv = o.level || 1;
    const w = o.w - 0.16, d = o.h - 0.16;
    const walls = C.walls, accent = C.accent;
    const pick = (i) => walls[i % walls.length];
    const kind = o.kind;
    if (o.state === 'lot' || o.state === 'locked') {
      K.B.box(0, 0, 0, w, 0.03, d, o.state === 'locked' ? '#A49A88' : '#B9AE97', MP.paving);
      const fc = o.state === 'locked' ? '#6B5B48' : '#E8DDC8';
      [[0, d / 2, w, 0.02], [0, -d / 2, w, 0.02], [w / 2, 0, 0.02, d], [-w / 2, 0, 0.02, d]].forEach(([fx, fz, fw, fd]) => K.B.box(fx, 0.03, fz, fw, o.state === 'locked' ? 0.12 : 0.05, fd, fc, MP.wood));
      if (o.state === 'locked') {
        for (let i = 0; i < 5; i++) K.B.box(-w / 2 + 0.1 + i * (w - 0.2) / 4, 0.15, d / 2 + 0.012, 0.06, 0.03, 0.01, i % 2 ? '#C9A24E' : '#2A3440', MP.paint);
        K.B.box(w * 0.25, 0.03, -d * 0.2, 0.18, 0.1, 0.12, '#8A7D6A', MP.stone); K.B.box(-w * 0.2, 0.03, -d * 0.1, 0.12, 0.06, 0.2, '#9A8C78', MP.wood);
      } else {
        K.B.box(w * 0.3, 0.03, d * 0.3, 0.014, 0.22, 0.014, '#5A3A2A', MP.wood);
        K.B.box(w * 0.3, 0.2, d * 0.3 + 0.01, 0.16, 0.1, 0.012, '#163B32', MP.paint);
        K.B.box(w * 0.3, 0.22, d * 0.3 + 0.018, 0.12, 0.05, 0.004, '#C9A24E', MP.gold);
        for (let i = 0; i < 4; i++) K.B.add(G.geo.sph(6), G.M(-w * 0.3 + (i % 2) * 0.25, 0.06, -d * 0.25 + (i >> 1) * 0.3, 0, 0, 0, 0.12, 0.08, 0.12), '#5F8A45', MP.plant);
      }
      return 0.3;
    }
    let top = 0;
    switch (kind) {
      case 'cafe': case 'cafenpc': {
        const fl = kind === 'cafe' ? 2 + (lv >= 3 ? 1 : 0) + (lv >= 5 ? 1 : 0) : 3;
        const b = block(K, 0, 0, w, d, fl, C, { wall: pick(1), balcony: lv >= 2 });
        door(K, b.F.front, -w * 0.25, 0.12, 0.24, { trim: C.trim });
        b.F.front.box(K.Gl, w * 0.15, 0.1, w * 0.38, 0.2, 0.008, 0.004);
        b.F.right.box(K.Gl, 0, 0.1, d * 0.6, 0.2, 0.008, 0.004);
        awning(K, b.F.front, w * 0.08, 0.36, w * 0.92, accent, '#F1E7D5'); awning(K, b.F.right, 0, 0.36, d * 0.9, accent, '#F1E7D5');
        sign(K, b.F.front, w * 0.1, 0.43, w * 0.5, '#163B32');
        if (lv >= 2 || kind === 'cafenpc') { umbrella(K, -w * 0.15, d / 2 + 0.22, '#F1E7D5'); }
        if (lv >= 4) { planter(K, w / 2 - 0.05, d / 2 + 0.1); planter(K, -w / 2 + 0.05, d / 2 + 0.1); }
        top = roof(K, 0, 0, w, d, b.top, C);
        break;
      }
      case 'shop': case 'shopnpc': {
        const fl = kind === 'shop' ? 2 + Math.floor((lv - 1) / 2) : 3;
        const b = block(K, 0, 0, w, d, fl, C, { wall: pick(2) });
        b.F.front.box(K.Gl, 0, 0.09, w * 0.8, 0.22, 0.008, 0.004); b.F.right.box(K.Gl, -d * 0.1, 0.09, d * 0.55, 0.22, 0.008, 0.004);
        door(K, b.F.right, d * 0.3, 0.11, 0.24, { trim: C.trim });
        awning(K, b.F.front, 0, 0.37, w * 0.95, kind === 'shop' ? '#22344B' : '#702F3C', '#E9DCC3');
        sign(K, b.F.front, 0, 0.44, w * 0.6, '#22344B');
        for (let i = 0; i < 3; i++) b.F.front.box(K.B, -w * 0.25 + i * w * 0.25, 0.09, 0.05, 0.07, 0.04, 0.02, ['#C0553A', '#D8A13A', '#E9DCC3'][i], MP.fabric);
        if (lv >= 3) planter(K, w / 2 - 0.04, d / 2 + 0.09);
        top = roof(K, 0, 0, w, d, b.top, C);
        break;
      }
      case 'restaurant': {
        const fl = 2 + (lv >= 3 ? 1 : 0);
        const b = block(K, -0.15, -0.15, w - 0.3, d - 0.3, fl, C, { wall: pick(3), balcony: 'all', groundH: 0.4 });
        for (let i = 0; i < 3; i++) b.F.front.box(K.Gl, -0.42 + i * 0.42, 0.08, 0.2, 0.26, 0.008, 0.004, null, null, G.geo.arch());
        for (let i = 0; i < 3; i++) b.F.right.box(K.Gl, -0.42 + i * 0.42, 0.08, 0.2, 0.26, 0.008, 0.004, null, null, G.geo.arch());
        door(K, b.F.front, 0.0, 0.16, 0.28, { trim: C.trim, door: '#4A2A1E' });
        sign(K, b.F.front, 0, 0.47, 0.7, '#702F3C');
        // terrace with umbrellas
        K.B.box(0.45, 0, 0.45, 0.5, 0.04, 0.5, '#C9B48F', MP.wood);
        K.B.box(0.0, 0, 0.82, w, 0.04, 0.12, '#C9B48F', MP.wood);
        const n = 1 + Math.min(3, lv);
        [[0.45, 0.55], [0.75, 0.25], [0.25, 0.82], [0.72, 0.8]].slice(0, n).forEach(([ux, uz], i) => umbrella(K, ux, uz, i % 2 ? accent : '#F1E7D5'));
        K.B.box(0, 0.04, d / 2 - 0.005, w, 0.08, 0.02, '#4F7A3A', MP.plant);
        top = roof(K, -0.15, -0.15, w - 0.3, d - 0.3, b.top, C);
        break;
      }
      case 'boutique': {
        const fl = 2 + (lv >= 2 ? 1 : 0) + (lv >= 4 ? 1 : 0);
        const b = block(K, 0, 0, w, d, fl, C, { wall: '#EFE6D6', groundH: 0.4, base: '#1E4D40' });
        b.F.front.box(K.Gl, -w * 0.18, 0.08, w * 0.42, 0.26, 0.008, 0.004); b.F.right.box(K.Gl, 0, 0.08, d * 0.6, 0.26, 0.008, 0.004);
        door(K, b.F.front, w * 0.27, 0.12, 0.28, { trim: '#C9A24E', door: '#163B32' });
        b.F.front.box(K.B, 0, 0.36, w, 0.06, 0.12, 0.0, '#163B32', MP.fabric); b.F.front.box(K.B, 0, 0.355, w, 0.012, 0.002, 0.12, '#C9A24E', MP.gold);
        b.F.right.box(K.B, 0, 0.36, d, 0.06, 0.12, 0.0, '#163B32', MP.fabric);
        planter(K, -w / 2 + 0.05, d / 2 + 0.08, '#3E6B35'); planter(K, w / 2 - 0.05, d / 2 + 0.08, '#3E6B35');
        top = roof(K, 0, 0, w, d, b.top, C);
        if (lv >= 5) K.B.box(0, top, 0, 0.02, 0.18, 0.02, '#C9A24E', MP.gold);
        break;
      }
      case 'agency': {
        const fl = 3 + lv;
        const H = 0.36 + (fl - 1) * FL;
        K.B.box(0, 0, 0, w, 0.05, d, '#9C9182', MP.stone);
        K.B.box(0, 0.05, 0, w - 0.06, H, d - 0.06, '#D7D2C8', MP.wall);
        const F = faces(0, 0, w - 0.06, d - 0.06);
        [F.front, F.right].forEach((f) => {
          f.box(K.Gl, 0, 0.12, f.len * 0.9, H - 0.12, 0.008, 0.002);
          for (let i = 0; i <= 5; i++) f.box(K.B, -f.len * 0.45 + i * f.len * 0.18, 0.12, 0.018, H - 0.12, 0.02, 0.006, '#E9E4DA', MP.trim);
          for (let fl2 = 1; fl2 < fl; fl2++) f.box(K.B, 0, 0.05 + 0.36 + (fl2 - 1) * FL, f.len * 0.92, 0.02, 0.025, 0.006, '#E9E4DA', MP.trim);
        });
        F.front.box(K.B, 0, 0.05, 0.3, 0.26, 0.06, 0.03, '#2B3038', MP.metal);
        F.front.box(K.Gl, 0, 0.06, 0.24, 0.22, 0.006, 0.09);
        sign(K, F.front, 0, H - 0.02, w * 0.5, '#22344B', '#E9E4DA');
        top = roof(K, 0, 0, w - 0.06, d - 0.06, 0.05 + H, C, { type: 'flat' });
        break;
      }
      case 'autosalon': {
        K.B.box(0, 0, 0, w, 0.04, d, '#BDB6AA', MP.paving);
        K.B.box(-0.2, 0.04, -0.2, w - 0.5, 0.5, d - 0.5, '#E8E4DC', MP.wall);
        const F = faces(-0.2, -0.2, w - 0.5, d - 0.5);
        [F.front, F.right].forEach((f) => { f.box(K.Gl, 0, 0.06, f.len * 0.92, 0.36, 0.008, 0.002); for (let i = 0; i <= 4; i++) f.box(K.B, -f.len * 0.46 + i * f.len * 0.23, 0.04, 0.02, 0.42, 0.02, 0.004, '#2B3038', MP.metal); });
        F.front.box(K.B, 0, 0.46, F.front.len, 0.08, 0.03, 0, '#2B3038', MP.metal); F.front.box(K.B, 0, 0.48, F.front.len * 0.5, 0.04, 0.006, 0.03, '#C9A24E', MP.gold);
        top = roof(K, -0.2, -0.2, w - 0.5, d - 0.5, 0.54, C, { type: 'flat', clean: true });
        const cars = ['#702F3C', '#22344B', '#C5A36A', '#163B32'];
        for (let i = 0; i < Math.min(4, lv + 1); i++) carMesh(K.B, K.Gl, -0.55 + (i % 2) * 0.9 + (i > 1 ? 0.3 : 0), i < 2 ? 0.62 : 0.15 + (i - 2) * 0.4, i < 2 ? 0.7 : -0.9, cars[i], ['gt', 'sport', 'classic', 'roadster'][i], 1.6);
        K.B.box(0.75, 0.04, -0.6, 0.05, 0.7, 0.05, '#2B3038', MP.metal); K.B.box(0.75, 0.62, -0.6, 0.2, 0.14, 0.04, '#22344B', MP.paint);
        break;
      }
      case 'hotel': case 'hotelnpc': {
        const fl = kind === 'hotel' ? 4 + lv : 6;
        const b = block(K, -0.08, -0.08, w - 0.25, d - 0.25, fl, C, { wall: kind === 'hotel' ? '#EFE3CC' : pick(4), balcony: 'all', groundH: 0.42, rustic: true, winGap: 0.24 });
        door(K, b.F.front, 0, 0.2, 0.3, { trim: '#C9A24E', door: '#2B1D14' });
        b.F.front.box(K.B, 0, 0.36, 0.42, 0.03, 0.34, 0, '#163B32', MP.fabric);
        [[-0.19], [0.19]].forEach(([u]) => b.F.front.box(K.B, u, 0, 0.018, 0.36, 0.018, 0.3, '#C9A24E', MP.gold));
        sign(K, b.F.front, 0, b.top - 0.12, 0.5, '#163B32');
        top = roof(K, -0.08, -0.08, w - 0.25, d - 0.25, b.top, C);
        if (kind === 'hotel' && lv >= 3) [[-0.3], [0.3]].forEach(([u]) => { K.B.box(u, top - 0.05, 0.6, 0.012, 0.3, 0.012, '#D8D0C0', MP.metal); K.B.box(u + 0.06, top + 0.15, 0.6, 0.1, 0.07, 0.005, i18nFlag(C), MP.fabric); });
        planter(K, 0.62, 0.62); planter(K, -0.62, 0.62);
        break;
      }
      case 'invest': {
        const stages = 2 + Math.ceil(lv / 2);
        let y = 0.05, sw = w - 0.2, sd = d - 0.2;
        K.B.box(0, 0, 0, w, 0.05, d, '#9C9182', MP.stone);
        for (let s = 0; s < stages; s++) {
          const h = (s === 0 ? 0.9 : 0.75) + lv * 0.08;
          K.B.box(0, y, 0, sw, h, sd, s === 0 ? '#CFC8BB' : '#BFC6CC', MP.stone);
          const F = faces(0, 0, sw, sd);
          [F.front, F.right].forEach((f) => { const n = Math.floor(f.len / 0.12); for (let i = 0; i < n; i++) f.box(K.Gl, -f.len / 2 + (i + 0.5) * f.len / n, y + 0.06, 0.07, h - 0.12, 0.006, 0.002); });
          K.B.box(0, y + h, 0, sw + 0.04, 0.03, sd + 0.04, '#E9E4DA', MP.trim);
          y += h + 0.03; sw *= 0.78; sd *= 0.78;
        }
        K.B.add(G.geo.hip(0.1), G.M(0, y, 0, 0, 0, 0, sw, 0.3, sd), '#C9A24E', MP.gold);
        K.B.box(0, y + 0.3, 0, 0.015, 0.25, 0.015, '#C9A24E', MP.gold);
        top = y + 0.55;
        const F0 = faces(0, 0, w - 0.2, d - 0.2);
        F0.front.box(K.B, 0, 0.05, 0.36, 0.3, 0.1, 0, '#2B3038', MP.metal); F0.front.box(K.Gl, 0, 0.06, 0.3, 0.24, 0.006, 0.1);
        break;
      }
      case 'home': top = residence(K, o, C, w, d); break;
      case 'apartments': {
        const b = block(K, 0, 0, w - 0.1, d - 0.1, 5, C, { wall: pick(0), balcony: 'all' });
        door(K, b.F.front, 0, 0.16, 0.26, { trim: C.trim });
        top = roof(K, 0, 0, w - 0.1, d - 0.1, b.top, C); break;
      }
      case 'townhouse': {
        const seed = (o.gx * 7 + o.gy * 3) | 0;
        const b = block(K, 0, 0, w, d, 3 + (seed % 2), C, { wall: pick(seed) });
        door(K, b.F.front, (seed % 3 - 1) * 0.15, 0.11, 0.24, { trim: C.trim, door: seed % 2 ? '#163B32' : '#702F3C' });
        top = roof(K, 0, 0, w, d, b.top, C); break;
      }
      case 'bank': {
        const b = block(K, 0, 0, w - 0.1, d - 0.1, 3, C, { wall: '#E6DFD1', groundH: 0.5, rustic: true, shutters: false });
        for (let i = 0; i < 6; i++) { b.F.front.box(K.B, -0.6 + i * 0.24, 0.05, 0.06, 0.5, 0.06, 0.06, '#F2ECE0', MP.stone, G.geo.cyl(10)); }
        b.F.front.box(K.B, 0, 0.55, 1.5, 0.05, 0.16, 0.0, '#F2ECE0', MP.stone);
        K.B.add(G.geo.gable(), G.M(0, 0.6, d / 2 - 0.04, 0, 0, 0, 1.5, 0.22, 0.2), '#F2ECE0', MP.stone);
        door(K, b.F.front, 0, 0.2, 0.32, { trim: '#C9A24E', door: '#2B1D14' });
        top = roof(K, 0, 0, w - 0.1, d - 0.1, b.top, C, { type: C.roofType === 'terra' ? 'terra' : 'flat', clean: true }); break;
      }
      case 'office': {
        const H = 0.36 + 6 * FL;
        K.B.box(0, 0, 0, w, 0.05, d, '#9C9182', MP.stone);
        K.B.box(0, 0.05, 0, w - 0.06, H, d - 0.06, '#9FB3C4', MP.stone);
        const F = faces(0, 0, w - 0.06, d - 0.06);
        [F.front, F.right].forEach((f) => { for (let fl = 0; fl < 7; fl++) f.box(K.Gl, 0, 0.12 + fl * FL, f.len * 0.86, FL * 0.62, 0.006, 0.002); });
        top = roof(K, 0, 0, w - 0.06, d - 0.06, 0.05 + H, C, { type: 'flat' }); break;
      }
      case 'clocktower': {
        K.B.box(0, 0, 0, w * 0.7, 0.05, d * 0.7, '#9C9182', MP.stone);
        K.B.box(0, 0.05, 0, w * 0.55, 2.4, d * 0.55, '#D9CDB5', MP.stone, 0, [0.85, 1.05]);
        K.B.box(0, 2.45, 0, w * 0.62, 0.05, d * 0.62, C.trim, MP.trim);
        const F = faces(0, 0, w * 0.55, d * 0.55);
        [F.front, F.right].forEach((f) => { f.box(K.B, 0, 2.03, 0.3, 0.3, 0.02, 0, '#C9A24E', MP.gold); f.box(K.B, 0, 2.05, 0.26, 0.26, 0.012, 0.012, '#F4EFE3', MP.trim); f.box(K.B, 0, 2.18, 0.012, 0.09, 0.006, 0.024, '#1B1B1D', MP.metal); f.box(K.B, 0.03, 2.175, 0.07, 0.012, 0.006, 0.024, '#1B1B1D', MP.metal); for (let i = 0; i < 4; i++) f.box(K.Gl, 0, 0.3 + i * 0.4, 0.08, 0.2, 0.006, 0.002); });
        K.B.add(G.geo.hip(0.05), G.M(0, 2.5, 0, 0, 0, 0, w * 0.6, 0.6, d * 0.6), C.roof, MP.tile);
        top = 3.1; break;
      }
      case 'mansion': default: {
        const b = block(K, 0, -0.1, w - 0.3, d - 0.5, 3, C, { wall: '#EDE3D0', balcony: true });
        door(K, b.F.front, 0, 0.18, 0.28, { trim: C.trim });
        top = roof(K, 0, -0.1, w - 0.3, d - 0.5, b.top, C);
        K.B.box(0, 0, d / 2 - 0.1, w, 0.04, 0.2, '#C8BEA9', MP.paving);
        planter(K, -0.5, 0.75); planter(K, 0.5, 0.75);
      }
    }
    return top;
  }
  function i18nFlag(C) { return C.accent || '#702F3C'; }

  function residence(K, o, C, w, d) {
    const tier = o.tier | 0;
    let top = 0;
    K.B.box(0, 0, 0, w + 0.1, 0.03, d + 0.1, '#7FA05A', MP.grass);
    if (tier <= 1) {
      const b = block(K, -0.25, -0.25, 1.1, 1.1, tier === 0 ? 4 : 5, C, { wall: tier === 0 ? C.walls[2] : C.walls[3], balcony: tier ? 'all' : true });
      door(K, b.F.front, 0, 0.15, 0.26, { trim: C.trim });
      top = roof(K, -0.25, -0.25, 1.1, 1.1, b.top, C);
      planter(K, 0.5, 0.6); if (tier) { planter(K, -0.6, 0.6); umbrella(K, 0.55, 0.15, '#F1E7D5'); }
    } else if (tier === 2) {
      K.B.box(-0.2, 0, -0.2, 1.2, 0.05, 1.2, '#9C9182', MP.stone);
      const H = 7 * FL + 0.36;
      K.B.box(-0.2, 0.05, -0.2, 1.1, H, 1.1, '#E4DCCB', MP.wall, 0, [0.88, 1.05]);
      const F = faces(-0.2, -0.2, 1.1, 1.1);
      [F.front, F.right].forEach((f) => { for (let fl = 0; fl < 7; fl++) { f.box(K.Gl, 0, 0.14 + fl * FL, f.len * 0.82, FL * 0.6, 0.006, 0.002); f.box(K.B, 0, 0.1 + fl * FL, f.len, 0.02, 0.07, 0, '#F2ECE0', MP.trim); } });
      K.B.box(-0.2, 0.05 + H, -0.2, 1.16, 0.03, 1.16, '#F2ECE0', MP.trim);
      K.Gl.box(-0.32, 0.08 + H, -0.32, 0.7, 0.26, 0.7);
      K.B.box(-0.32, 0.34 + H, -0.32, 0.76, 0.03, 0.76, '#2B3038', MP.metal);
      for (let i = 0; i < 5; i++) K.B.box(0.33, 0.08 + H, -0.75 + i * 0.27, 0.01, 0.1, 0.01, '#2B3038', MP.metal);
      umbrella(K, 0.2, 0.15 + 0, '#F1E7D5');
      top = 0.4 + H;
    } else if (tier === 3) {
      const b = block(K, -0.15, -0.25, 1.2, 0.9, 2, C, { wall: '#EFE3CC', groundH: 0.38 });
      door(K, b.F.front, -0.1, 0.15, 0.27, { trim: C.trim, door: '#163B32' });
      top = roof(K, -0.15, -0.25, 1.2, 0.9, b.top, C, { type: C.roofType === 'flat' ? 'slate' : C.roofType });
      for (let i = 0; i < 9; i++) K.B.box(-0.85 + i * 0.21, 0.03, 0.88, 0.02, 0.1, 0.02, '#F4EFE3', MP.wood);
      K.B.box(0, 0.11, 0.88, 1.75, 0.015, 0.012, '#F4EFE3', MP.wood);
      [[-0.75, 0.5], [0.72, 0.55], [0.75, -0.6]].forEach(([x, z]) => { K.B.add(G.geo.sph(8), G.M(x, 0.14, z, 0, 0, 0, 0.22, 0.24, 0.22), '#4F7A3A', MP.plant); K.B.box(x, 0, z, 0.03, 0.06, 0.03, '#5A3A2A', MP.wood); });
    } else if (tier === 4) {
      const b = block(K, 0, -0.2, 1.4, 0.9, 3, C, { wall: '#F2EADA', groundH: 0.42, rustic: true, balcony: true });
      [-0.45, -0.15, 0.15, 0.45].forEach((u) => b.F.front.box(K.B, u * 0.6, 0.05, 0.045, 0.46, 0.045, 0.1, '#FBF7EE', MP.stone, G.geo.cyl(10)));
      b.F.front.box(K.B, 0, 0.5, 0.65, 0.05, 0.16, 0, '#FBF7EE', MP.stone);
      K.B.add(G.geo.gable(), G.M(0, 0.55, 0.25 + 0.06, 0, 0, 0, 0.65, 0.16, 0.16), '#FBF7EE', MP.stone);
      door(K, b.F.front, 0, 0.16, 0.3, { trim: '#C9A24E', door: '#2B1D14' });
      top = roof(K, 0, -0.2, 1.4, 0.9, b.top, C, { type: C.roofType === 'flat' ? 'terra' : C.roofType });
      [[-0.85, 0.6], [0.85, 0.6]].forEach(([x, z]) => K.B.add(G.geo.cone(10), G.M(x, 0.03, z, 0, 0, 0, 0.14, 0.4, 0.14), '#3E6B35', MP.plant));
      K.B.add(G.geo.cyl(16), G.M(0, 0.03, 0.62, 0, 0, 0, 0.36, 0.06, 0.24), '#D9CFBD', MP.stone);
      K.Water.add(G.geo.cyl(16), G.M(0, 0.065, 0.62, 0, 0, 0, 0.3, 0.01, 0.19));
    } else {
      // elite villa: modern volumes, pool, palms
      K.B.box(0, 0, 0, w + 0.1, 0.05, d + 0.1, '#E4DCCB', MP.paving);
      K.B.box(-0.3, 0.05, -0.35, 1.1, 0.42, 0.8, '#F4F0E6', MP.wall);
      K.B.box(-0.1, 0.47, -0.45, 0.9, 0.36, 0.6, '#F4F0E6', MP.wall);
      K.B.box(-0.1, 0.83, -0.45, 1.0, 0.03, 0.7, '#3B3A36', MP.wood);
      K.B.box(-0.3, 0.47, -0.35, 1.2, 0.025, 0.9, '#3B3A36', MP.wood);
      const F = faces(-0.3, -0.35, 1.1, 0.8);
      F.front.box(K.Gl, 0, 0.08, 0.9, 0.34, 0.006, 0.002); F.right.box(K.Gl, 0, 0.08, 0.6, 0.34, 0.006, 0.002);
      const F2 = faces(-0.1, -0.45, 0.9, 0.6); F2.front.box(K.Gl, 0, 0.5, 0.7, 0.3, 0.006, 0.002); F2.right.box(K.Gl, 0, 0.5, 0.45, 0.3, 0.006, 0.002);
      K.B.box(0.35, 0.05, 0.55, 0.9, 0.02, 0.5, '#E9E4DA', MP.stone);
      K.Water.box(0.35, 0.06, 0.55, 0.8, 0.02, 0.4);
      [[-0.75, 0.6], [0.88, -0.2]].forEach(([x, z]) => { K.B.add(G.geo.cyl(6), G.M(x, 0.3, z, 0.1, 0, 0.08, 0.03, 0.6, 0.03), '#8A6A4A', MP.wood); for (let i = 0; i < 6; i++) K.B.add(G.geo.sph(6), G.M(x + Math.cos(i) * 0.12, 0.6, z + Math.sin(i) * 0.12, 0, i, 0.5, 0.22, 0.03, 0.07), '#4F7A3A', MP.plant); });
      top = 0.9;
    }
    if (o.car) {
      const c = (L.D.CARS || []).find((x) => x.id === o.car);
      if (c) carMesh(K.B, K.Gl, 0.62, 0.82, Math.PI / 2, c.color, c.kind === 'roadster' ? 'roadster' : c.kind, 1.5);
    }
    return top;
  }

  function newK() { return { B: new G.Builder(), Gl: new G.Builder(), Water: new G.Builder() }; }
  function kToGroup(K) {
    const g = new T.Group();
    if (K.B.vc) { const m = K.B.mesh(G.mat.std); g.add(m); }
    if (K.Gl.vc) { const m = new T.Mesh(K.Gl.build(), G.mat.glass); m.receiveShadow = true; g.add(m); }
    if (K.Water.vc) { const m = new T.Mesh(K.Water.build(), G.mat.water); g.add(m); }
    return g;
  }

  /* ---------------- trees / lamps (instanced) ---------------- */
  const treeGeo = {};
  function treeGeometry(type) {
    if (treeGeo[type]) return treeGeo[type];
    const B = new G.Builder();
    if (type === 'cypress') {
      B.add(G.geo.cyl(6), G.M(0, 0.06, 0, 0, 0, 0, 0.04, 0.12, 0.04), '#5A4030', MP.wood);
      B.add(G.geo.sph(10), G.M(0, 0.42, 0, 0, 0, 0, 0.2, 0.75, 0.2), '#3E5E34', MP.plant, [0.7, 1.1, -0.5, 0.5]);
    } else {
      const cc = type === 'maple' ? '#6E8A3E' : type === 'plane' ? '#5F8A45' : '#4E7A3B';
      B.add(G.geo.cyl(6), G.M(0, 0.12, 0, 0, 0, 0, 0.05, 0.24, 0.05), '#5A4030', MP.wood);
      [[0, 0.38, 0, 0.36], [0.1, 0.32, 0.06, 0.26], [-0.09, 0.33, -0.05, 0.27], [0.02, 0.48, -0.04, 0.24]].forEach(([x, y, z, r]) => B.add(G.geo.sph(10), G.M(x, y, z, 0, 0, 0, r, r * 0.92, r), cc, MP.plant, [0.62, 1.12, -0.5, 0.5]));
    }
    const g = B.build(); g.userData.shared = true;
    return (treeGeo[type] = g);
  }
  let lampGeo = null;
  function lampGeometry() {
    if (lampGeo) return lampGeo;
    const B = new G.Builder();
    B.add(G.geo.cyl(8), G.M(0, 0.02, 0, 0, 0, 0, 0.05, 0.04, 0.05), '#2B2F33', MP.metal);
    B.add(G.geo.cyl(6), G.M(0, 0.2, 0, 0, 0, 0, 0.018, 0.36, 0.018), '#2B2F33', MP.metal);
    B.add(G.geo.box(), G.M(0, 0.42, 0, 0, Math.PI / 4, 0, 0.05, 0.07, 0.05), '#F3DFAE', [0.4, 0, 0]);
    B.add(G.geo.cone(4), G.M(0, 0.475, 0, 0, Math.PI / 4, 0, 0.08, 0.04, 0.08), '#2B2F33', MP.metal);
    lampGeo = B.build(); lampGeo.userData.shared = true;
    return lampGeo;
  }

  /* ---------------- ground + static décor (one merged mesh per country) ---------------- */
  const PLOT_CELLS = new Set();
  Object.keys(PLOTS).forEach((id) => { if (id === 'home') return; const p = PLOTS[id]; for (let i = 0; i < p.w; i++) for (let j = 0; j < p.h; j++) PLOT_CELLS.add((p.gx + i) + ',' + (p.gy + j)); });
  function buildGround(C) {
    const K = newK();
    const r = U.mulberry(11);
    for (let gx = 0; gx < N; gx++) for (let gy = 0; gy < N; gy++) {
      const x = gx + 0.5 - OFF, z = gy + 0.5 - OFF;
      const road = isRoad(gx, gy), plaza = gx >= 4 && gx <= 7 && gy >= 4 && gy <= 7;
      if (road) {
        K.B.box(x, -0.04, z, 1, 0.04, 1, '#4A4C50', MP.asphalt);
        const hor = ROADS.includes(gy), ver = ROADS.includes(gx);
        if (hor && !ver) for (let i = 0; i < 2; i++) K.B.box(x - 0.25 + i * 0.5, 0.001, z, 0.22, 0.004, 0.03, '#E9E2CF', MP.paint);
        if (ver && !hor) for (let i = 0; i < 2; i++) K.B.box(x, 0.001, z - 0.25 + i * 0.5, 0.03, 0.004, 0.22, '#E9E2CF', MP.paint);
        if (hor && ver) { for (let i = 0; i < 5; i++) { K.B.box(x - 0.36 + i * 0.18, 0.001, z - 0.42, 0.08, 0.004, 0.12, '#E9E2CF', MP.paint); K.B.box(x - 0.42, 0.001, z - 0.36 + i * 0.18, 0.12, 0.004, 0.08, '#E9E2CF', MP.paint); } }
      } else if (plaza) {
        K.B.box(x, -0.04, z, 1, 0.05, 1, G.mix(C.plaza, '#ffffff', r() * 0.06), MP.paving);
      } else {
        K.B.box(x, -0.04, z, 1, 0.045, 1, G.mix(C.ground, C.ground2, r()), MP.grass);
        // sidewalk curb next to roads
        if (!PLOT_CELLS.has(gx + ',' + gy)) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dz]) => { if (isRoad(gx + dx, gy + dz) && gx + dx >= 0 && gx + dx < N && gy + dz >= 0 && gy + dz < N) K.B.box(x + dx * 0.44, -0.04, z + dz * 0.44, dx ? 0.12 : 1, 0.065, dz ? 0.12 : 1, '#CFC6B4', MP.paving); });
      }
    }
    // island edge + quay
    K.B.box(0, -0.42, 0, N + 0.3, 0.38, N + 0.3, '#B5A68C', MP.stone);
    K.B.box(0, -0.06, 0, N + 0.36, 0.04, N + 0.36, '#D9CFBD', MP.stone);
    // fountain
    K.B.add(G.geo.cyl(28), G.M(0, 0.04, 0, 0, 0, 0, 0.9, 0.09, 0.9), '#D9CFBD', MP.stone);
    K.Water.add(G.geo.cyl(28), G.M(0, 0.085, 0, 0, 0, 0, 0.78, 0.012, 0.78));
    K.B.add(G.geo.cyl(12), G.M(0, 0.24, 0, 0, 0, 0, 0.1, 0.4, 0.1), '#E3DACA', MP.stone);
    K.B.add(G.geo.cyl(20), G.M(0, 0.42, 0, 0, 0, 0, 0.36, 0.04, 0.36), '#D9CFBD', MP.stone);
    K.B.add(G.geo.sph(10), G.M(0, 0.5, 0, 0, 0, 0, 0.09, 0.12, 0.09), '#E3DACA', MP.stone);
    // flower beds + benches in the park
    [[4.6, 4.6], [7.4, 4.6], [4.6, 7.4], [7.4, 7.4]].forEach(([fx, fy]) => {
      const x = fx - OFF, z = fy - OFF;
      K.B.add(G.geo.cyl(16), G.M(x, 0.01, z, 0, 0, 0, 0.42, 0.04, 0.42), '#6E8F4B', MP.plant);
      for (let i = 0; i < 12; i++) { const a = i * 2.4, rr = 0.06 + (i % 4) * 0.035; K.B.add(G.geo.sph(6), G.M(x + Math.cos(a) * rr, 0.055, z + Math.sin(a) * rr, 0, 0, 0, 0.045, 0.04, 0.045), ['#C0553A', '#F1E7D5', '#D8A13A', '#8E3D4B'][i % 4], MP.plant); }
    });
    [[5.0, 6.6, 0], [6.6, 5.0, Math.PI / 2], [6.9, 6.9, Math.PI / 4]].forEach(([bx, by, ry]) => {
      const x = bx - OFF, z = by - OFF;
      K.B.add(G.geo.box(), G.M(x, 0.07, z, 0, ry, 0, 0.32, 0.02, 0.1), '#8A5A3A', MP.wood);
      K.B.add(G.geo.box(), G.M(x - Math.sin(ry) * 0.05, 0.12, z - Math.cos(ry) * 0.05, -0.2, ry, 0, 0.32, 0.08, 0.015), '#8A5A3A', MP.wood);
      [-0.13, 0.13].forEach((u) => K.B.add(G.geo.box(), G.M(x + Math.cos(ry) * u, 0.035, z - Math.sin(ry) * u, 0, ry, 0, 0.02, 0.07, 0.08), '#2B2F33', MP.metal));
    });
    return K;
  }

  /* ---------------- objects list (same as the 2D renderer) ---------------- */
  function objectsFor(m) {
    const objs = W2.slotObjects(m);
    DECOR.forEach((d) => objs.push(Object.assign({ state: 'decor' }, d)));
    return objs;
  }
  const okey = (o, c) => [o.kind, o.state, o.level, o.tier, o.car, o.stake ? 1 : 0, c].join('|');
  const isCodex = (o) => !!(L.D.BUSINESS[o.kind] && (o.state === 'owned' || o.state === 'npc') && L.Bld);

  /* ======================= instance ======================= */
  C3.create = function (canvas, options) {
    T = T || window.THREE;
    const opt = Object.assign({ interactive: true, autoPan: false }, options || {});
    const host = canvas.parentElement;
    const octx = canvas.getContext('2d');
    const scene = new T.Scene(); G.useEnv(scene);
    scene.background = null;
    const sun = G.lights(scene, { key: 3.0, keyPos: [6, 10, 4], keyColor: 0xfff0d8, hemi: 1.0, sky: 0xe9eef2, ground: 0x6b5a45, rim: 0.6, rimPos: [-6, 5, -6], shadowBox: 9.5, far: 40, bias: -0.0006, normalBias: 0.03 });
    const cam = new T.OrthographicCamera(-5, 5, 5, -5, 0.1, 100);
    const self = { canvas, cam: { tx: 0, tz: 0.6, yaw: Math.PI / 4, view: 10 }, selected: null, objects: [], bubbles: [], tags: [], t: 0, onSelect: null, onCollect: null, destroyed: false, model: null, key: '', W: 0, H: 0 };
    const view = { host, before: canvas, scene, camera: cam, clear: [0x000000, 0], update: null };
    const root = new T.Group(); scene.add(root);
    // water + sky
    const water = new T.Mesh(new T.PlaneGeometry(90, 90), G.mat.water); water.rotation.x = -Math.PI / 2; water.position.y = -0.3; scene.add(water);
    const groups = new Map(); let staticGroup = null, trees = null, lamps = null, country = null;
    const picks = [];
    // selection marker
    const ringMat = new T.MeshBasicMaterial({ color: 0xE8C77E, transparent: true, opacity: 0.85, toneMapped: false });
    const ring = new T.Mesh(new T.RingGeometry(0.48, 0.56, 48), ringMat); ring.rotation.x = -Math.PI / 2; ring.visible = false; scene.add(ring);
    const arrow = new T.Mesh(new T.ConeGeometry(0.16, 0.32, 4), new T.MeshStandardMaterial({ color: 0xD9B25E, emissive: 0x6b4a12, metalness: 0.6, roughness: 0.3 })); arrow.rotation.x = Math.PI; arrow.visible = false; scene.add(arrow);
    // outline of the selected building (thin gold edges, slightly larger than its footprint)
    // (mesh edges, not GL lines: lines are 1 device pixel wide and vanish on high-DPI screens)
    const selMat = new T.MeshBasicMaterial({ color: 0xF4D58C, transparent: true, opacity: 0.95, toneMapped: false, depthWrite: false });
    const selBox = new T.Mesh(new T.BufferGeometry(), selMat); selBox.visible = false; selBox.renderOrder = 5; selBox.castShadow = false; scene.add(selBox);
    const selV = new T.Vector3(); let selKey = '';
    function outlineGeo(sx, sy, sz, th) {
      const B = new G.Builder(), hx = sx / 2, hz = sz / 2;
      [-1, 1].forEach((a) => [-1, 1].forEach((b) => { B.box(a * hx, 0, b * hz, th, sy, th, '#ffffff'); }));
      [0, sy - th].forEach((y) => { [-1, 1].forEach((b) => { B.box(0, y, b * hz, sx + th, th, th, '#ffffff'); B.box(b * hx, y, 0, th, th, sz + th, '#ffffff'); }); });
      return B.build();
    }
    self._marker = { ring, arrow, selBox };
    // coins (burst)
    const coinGeo = new T.CylinderGeometry(0.05, 0.05, 0.012, 14);
    const coins = new T.InstancedMesh(coinGeo, new T.MeshStandardMaterial({ color: 0xE0B85A, metalness: 1, roughness: 0.25 }), 40);
    coins.count = 0; coins.frustumCulled = false; scene.add(coins);
    const parts = [];
    // traffic
    let cars = [], peds = null, pedHeads = null, pedData = [];
    const clouds = [];
    for (let i = 0; i < 3; i++) { const c = G.blob(4, 2.4, 0.13); c.position.y = 0.02; scene.add(c); clouds.push(c); }

    function buildStatic(C) {
      if (staticGroup) { root.remove(staticGroup); G.dispose(staticGroup); }
      const K = buildGround(C);
      DECOR.forEach((d) => {
        const K2 = newK(); const top = buildObject(K2, Object.assign({ state: 'decor' }, d), C);
        const x = d.gx + d.w / 2 - OFF, z = d.gy + d.h / 2 - OFF;
        mergeInto(K, K2, x, z);
        picks.push({ id: d.id, box: new T.Box3(new T.Vector3(x - d.w / 2 + 0.1, 0, z - d.h / 2 + 0.1), new T.Vector3(x + d.w / 2 - 0.1, Math.max(0.5, top), z + d.h / 2 - 0.1)), top });
      });
      staticGroup = kToGroup(K);
      staticGroup.children.forEach((m) => { m.receiveShadow = true; });
      root.add(staticGroup);
      // trees
      if (trees) { scene.remove(trees); trees.children.forEach((c) => c.dispose()); }
      const pr = G.prof();
      const all = TREES.map(([x, y]) => [x + 0.5, y + 0.5, C.tree, 1]).concat(PARK_TREES.map(([x, y]) => [x, y, C.tree === 'cypress' ? 'round' : C.tree, 0.85]));
      const list = all.filter((_, i) => i % 10 < pr.trees * 10 || i >= TREES.length);
      const byType = {};
      list.forEach((t) => { (byType[t[2]] = byType[t[2]] || []).push(t); });
      trees = new T.Group();
      const rnd = U.mulberry(5), dm = new T.Object3D(), cc = new T.Color();
      Object.keys(byType).forEach((ty) => {
        const arr = byType[ty];
        const im = new T.InstancedMesh(treeGeometry(ty), G.mat.std, arr.length);
        arr.forEach(([x, y, , s], i) => { dm.position.set(x - OFF, 0, y - OFF); dm.rotation.y = rnd() * 6; const k = s * (0.85 + rnd() * 0.35); dm.scale.set(k, k * (0.9 + rnd() * 0.25), k); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); cc.setRGB(0.9 + rnd() * 0.2, 0.9 + rnd() * 0.2, 0.85 + rnd() * 0.2); im.setColorAt(i, cc); });
        im.castShadow = true; im.receiveShadow = true;
        trees.add(im);
      });
      scene.add(trees);
      if (lamps) { scene.remove(lamps); lamps.dispose(); }
      lamps = new T.InstancedMesh(lampGeometry(), G.mat.std, LAMPS.length);
      LAMPS.forEach(([x, y], i) => { dm.position.set(x - OFF, 0, y - OFF); dm.rotation.set(0, 0, 0); dm.scale.set(1, 1, 1); dm.updateMatrix(); lamps.setMatrixAt(i, dm.matrix); });
      lamps.castShadow = true; scene.add(lamps);
      spawnTraffic(C);
    }
    function mergeInto(K, K2, x, z) {
      const M = new T.Matrix4().makeTranslation(x, 0, z);
      ['B', 'Gl', 'Water'].forEach((k) => {
        const s = K2[k]; if (!s.vc) return;
        const g = s.build();
        const base = K[k].vc, pos = g.attributes.position, nor = g.attributes.normal, col = g.attributes.color, mp = g.attributes.matp, idx = g.index.array;
        for (let i = 0; i < pos.count; i++) { K[k].p.push(pos.getX(i) + x, pos.getY(i), pos.getZ(i) + z); K[k].n.push(nor.getX(i), nor.getY(i), nor.getZ(i)); K[k].c.push(col.getX(i), col.getY(i), col.getZ(i)); K[k].m.push(mp.getX(i), mp.getY(i), mp.getZ(i)); }
        for (let i = 0; i < idx.length; i++) K[k].i.push(base + idx[i]);
        K[k].vc += pos.count; g.dispose();
      });
      void M;
    }
    function spawnTraffic(C) {
      cars.forEach((c) => { scene.remove(c.mesh); G.dispose(c.mesh); });
      cars = [];
      const pr = G.prof(), r = U.mulberry(7);
      const cols = ['#702F3C', '#22344B', '#F1E7D5', '#163B32', '#C5A36A', '#795640', '#5B6B7A', '#B5603E'];
      for (let i = 0; i < pr.cars; i++) {
        const K = newK(); carMesh(K.B, K.Gl, 0, 0, 0, cols[i % cols.length], ['classic', 'gt', 'sport', 'classic'][i % 4], 1.45);
        const mesh = kToGroup(K); mesh.children.forEach((m) => { m.castShadow = false; });
        const sh = G.blob(0.42, 0.62, 0.5); sh.position.y = 0.004; mesh.add(sh);
        scene.add(mesh);
        cars.push({ mesh, horiz: i % 2 === 0, road: ROADS[Math.floor(r() * 2)], dir: r() < 0.5 ? 1 : -1, pos: r() * N, speed: 0.55 + r() * 0.35 });
      }
      if (peds) { scene.remove(peds); scene.remove(pedHeads); peds.dispose(); pedHeads.dispose(); }
      const n = pr.peds;
      const bodyG = new G.Builder(); bodyG.add(G.geo.cyl(8), G.M(0, 0.07, 0, 0, 0, 0, 0.06, 0.1, 0.045), '#ffffff', MP.fabric); bodyG.add(G.geo.cyl(6), G.M(0, 0.02, 0, 0, 0, 0, 0.045, 0.04, 0.035), '#2B2F33', MP.fabric);
      const headG = new G.Builder(); headG.add(G.geo.sph(8), G.M(0, 0.15, 0, 0, 0, 0, 0.055, 0.06, 0.055), '#ffffff', [0.6, 0, 3]);
      peds = new T.InstancedMesh(bodyG.build(), G.mat.std, n); pedHeads = new T.InstancedMesh(headG.build(), G.mat.std, n);
      pedData = [];
      const cc = new T.Color();
      for (let i = 0; i < n; i++) {
        pedData.push({ horiz: r() < 0.5, road: ROADS[Math.floor(r() * 2)], side: r() < 0.5 ? 0.08 : 0.92, dir: r() < 0.5 ? 1 : -1, pos: r() * N, speed: 0.12 + r() * 0.08 });
        cc.set(cols[(i * 3) % cols.length]); peds.setColorAt(i, cc); cc.set(L.Char.SKINS[i % 6]); pedHeads.setColorAt(i, cc);
      }
      peds.frustumCulled = pedHeads.frustumCulled = false;
      scene.add(peds); scene.add(pedHeads);
    }
    // ground frame that marks your own enterprises (gold) and NPC enterprises you hold a stake in (teal)
    const frameMats = { owned: new T.MeshBasicMaterial({ color: 0xE8C77E, toneMapped: false }), stake: new T.MeshBasicMaterial({ color: 0x7FB8C8, toneMapped: false }) };
    const frameGeos = {};
    function frame(w, h, kind) {
      const key = w + 'x' + h;
      if (!frameGeos[key]) {
        const B = new G.Builder(), th = 0.05, hw = w / 2 - 0.05, hh = h / 2 - 0.05;
        B.box(0, 0, -hh, w - 0.1, 0.012, th, '#ffffff'); B.box(0, 0, hh, w - 0.1, 0.012, th, '#ffffff');
        B.box(-hw, 0, 0, th, 0.012, h - 0.1, '#ffffff'); B.box(hw, 0, 0, th, 0.012, h - 0.1, '#ffffff');
        frameGeos[key] = B.build(); frameGeos[key].userData.shared = true;
      }
      const m = new T.Mesh(frameGeos[key], frameMats[kind]); m.position.y = 0.004; m.userData.frame = kind;
      return m;
    }
    function buildPlot(o, C) {
      const k = okey(o, self.model.country);
      const prev = groups.get(o.id);
      if (prev && prev.key === k) return prev;
      if (prev) { root.remove(prev.g); G.dispose(prev.g); }
      const codex = isCodex(o);
      const K = newK();
      const top = codex ? 0.35 : buildObject(K, o, C);
      const g = kToGroup(K);
      g.position.set(o.gx + o.w / 2 - OFF, 0, o.gy + o.h / 2 - OFF);
      if (o.state === 'owned' || (o.state === 'npc' && o.stake)) g.add(frame(o.w, o.h, o.state === 'owned' ? 'owned' : 'stake'));
      root.add(g);
      const rec = { key: k, g, top: Math.max(0.35, top), o };
      groups.set(o.id, rec);
      if (codex) {
        // Codex GLB: loaded lazily (cached per building id, variant per country); until then the plot shows the frame only
        rec.loading = true;
        L.Bld.make(o.kind, self.model.country, (o.rot || 0) * Math.PI / 180).then((bg) => {
          rec.loading = false;
          if (self.destroyed || groups.get(o.id) !== rec) { G.dispose(bg); return; }
          bg.position.y = 0.006;
          g.add(bg); rec.bld = bg;
          rec.top = Math.max(0.35, bg.userData.bld.size.y);
          view.shadowDirty = true; G.shadowDirty = true;
        }).catch((e) => {
          rec.loading = false; rec.failed = true;
          if (self.destroyed || groups.get(o.id) !== rec) return;
          console.warn('[City3D] building', o.kind, 'not loaded — plot shown as a lot', e && e.message);
          const K2 = newK(); buildObject(K2, Object.assign({}, o, { state: 'lot' }), C); g.add(kToGroup(K2));
        });
      }
      G.shadowDirty = true;
      return rec;
    }
    self.loading = () => { let n = 0; groups.forEach((r) => { if (r.loading) n++; }); return n; };
    self.plotInfo = () => Array.from(groups.values()).filter((r) => r.bld).map((r) => ({ id: r.o.id, kind: r.o.kind, slot: r.o.slot, size: r.bld.userData.bld.size, w: r.o.w, h: r.o.h, rot: r.o.rot }));

    self.setModel = function (m) {
      const key = JSON.stringify(m);
      if (key === self.key) return;
      self.key = key; self.model = m;
      const C = L.D.COUNTRIES[m.country] || L.D.COUNTRIES.it;
      if (country !== m.country) {
        country = m.country;
        picks.length = 0;
        groups.forEach((r) => { root.remove(r.g); G.dispose(r.g); }); groups.clear();
        buildStatic(C);
      }
      self.objects = objectsFor(m);
      self.objects.forEach((o) => { if (o.state !== 'decor') buildPlot(o, C); });
      view.shadowDirty = true;
    };

    /* ---------------- camera ---------------- */
    function fitView() {
      const asp = (self.W || 1) / (self.H || 1);
      return asp < 0.8 ? 10.5 : 17;
    }
    function clampCam() {
      const c = self.cam;
      c.view = U.clamp(c.view, 4.2, 22);
      c.tx = U.clamp(c.tx, -6.2, 6.2); c.tz = U.clamp(c.tz, -6.2, 6.2);
      c.yaw = U.clamp(c.yaw, Math.PI / 4 - 0.5, Math.PI / 4 + 0.5);
    }
    function applyCam() {
      const c = self.cam, asp = (self.W || 1) / (self.H || 1);
      const hw = c.view / 2, hh = hw / asp;
      cam.left = -hw; cam.right = hw; cam.top = hh; cam.bottom = -hh;
      const el = 0.6, dist = 30;
      cam.position.set(c.tx + Math.sin(c.yaw) * Math.cos(el) * dist, Math.sin(el) * dist, c.tz + Math.cos(c.yaw) * Math.cos(el) * dist);
      cam.lookAt(c.tx, 0, c.tz);
      cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    }
    self.resize = function () {
      self.W = host.clientWidth; self.H = host.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(self.W * dpr); canvas.height = Math.round(self.H * dpr); self.dpr = dpr;
      if (!self._userZoom) self.cam.view = fitView();
      clampCam();
    };
    const _v = new T.Vector3();
    function toScreen(x, y, z) { _v.set(x, y, z).project(cam); return { x: (_v.x * 0.5 + 0.5) * self.W, y: (-_v.y * 0.5 + 0.5) * self.H }; }
    self.toScreen = toScreen;
    function groundAt(sx, sy) {
      const ndc = new T.Vector3((sx / self.W) * 2 - 1, -(sy / self.H) * 2 + 1, -1).unproject(cam);
      const dir = new T.Vector3(); cam.getWorldDirection(dir);
      const t = -ndc.y / dir.y; return { x: ndc.x + dir.x * t, z: ndc.z + dir.z * t };
    }

    /* ---------------- input ---------------- */
    const pointers = new Map(); let dragStart = null, moved = false, pinch0 = null;
    function onDown(e) {
      if (!opt.interactive) return;
      canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) { dragStart = { x: e.clientX, y: e.clientY, tx: self.cam.tx, tz: self.cam.tz, yaw: self.cam.yaw, rot: e.button === 2 || e.shiftKey }; moved = false; }
      if (pointers.size === 2) { const p = Array.from(pointers.values()); pinch0 = { d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), a: Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x), view: self.cam.view, yaw: self.cam.yaw }; }
    }
    function onMove(e) {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2 && pinch0) {
        const p = Array.from(pointers.values());
        const d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), a = Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x);
        self.cam.view = pinch0.view * pinch0.d / Math.max(10, d); self._userZoom = true;
        self.cam.yaw = pinch0.yaw - (a - pinch0.a) * 0.8;
        clampCam(); moved = true; return;
      }
      if (dragStart) {
        const dx = e.clientX - dragStart.x, dy = e.clientY - dragStart.y;
        if (Math.abs(dx) + Math.abs(dy) > 6) moved = true;
        if (!moved) return;
        if (dragStart.rot) { self.cam.yaw = dragStart.yaw - dx * 0.006; clampCam(); return; }
        const k = self.cam.view / (self.W || 1);
        const cy = Math.cos(self.cam.yaw), sy = Math.sin(self.cam.yaw);
        // screen right = (cos yaw, 0, -sin yaw); screen down ≈ ground forward (sin yaw, 0, cos yaw) / sin(el)
        const fx = -dx * k, fy = -dy * k / Math.sin(0.6);
        self.cam.tx = dragStart.tx + fx * cy + fy * sy; self.cam.tz = dragStart.tz - fx * sy + fy * cy;
        clampCam();
      }
    }
    function onUp(e) {
      const had = pointers.has(e.pointerId);
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch0 = null;
      if (had && pointers.size === 0) { if (!moved && dragStart) tap(e); dragStart = null; }
    }
    function onWheel(e) {
      if (!opt.interactive) return;
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      const before = groundAt(e.clientX - r.left, e.clientY - r.top);
      self.cam.view *= Math.exp(e.deltaY * 0.0015); self._userZoom = true; clampCam(); applyCam();
      const after = groundAt(e.clientX - r.left, e.clientY - r.top);
      self.cam.tx += before.x - after.x; self.cam.tz += before.z - after.z; clampCam();
    }
    function onCtx(e) { if (opt.interactive) e.preventDefault(); }
    const ray = new T.Raycaster();
    function tap(e) {
      const r = canvas.getBoundingClientRect();
      const sx = e.clientX - r.left, sy = e.clientY - r.top;
      for (const b of self.bubbles) if (Math.hypot(sx - b.sx, sy - b.sy) < 24) { self.onCollect && self.onCollect(b.id); return; }
      for (const g of self.tags) if (Math.abs(sx - g.sx) < g.w / 2 + 6 && sy > g.sy - 16 && sy < g.sy + 18) { const o = self.objects.find((x) => x.id === g.id); if (o) { select(o); return; } }
      ray.setFromCamera(new T.Vector2((sx / self.W) * 2 - 1, -(sy / self.H) * 2 + 1), cam);
      let best = null, bd = Infinity; const hit = new T.Vector3();
      self.objects.forEach((o) => {
        const b = boxOf(o); if (!b) return;
        if (ray.ray.intersectBox(b, hit)) { const d = hit.distanceTo(ray.ray.origin); if (d < bd) { bd = d; best = o; } }
      });
      if (best) { select(best); return; }
      self.selected = null; self.onSelect && self.onSelect(null);
    }
    function boxOf(o) {
      const g = groups.get(o.id);
      if (g) { const x = o.gx + o.w / 2 - OFF, z = o.gy + o.h / 2 - OFF; return new T.Box3(new T.Vector3(x - o.w / 2 + 0.08, 0, z - o.h / 2 + 0.08), new T.Vector3(x + o.w / 2 - 0.08, g.top, z + o.h / 2 - 0.08)); }
      const p = picks.find((q) => q.id === o.id); return p ? p.box : null;
    }
    function topOf(o) { const g = groups.get(o.id); if (g) return g.top; const p = picks.find((q) => q.id === o.id); return p ? p.top : 0.6; }
    function select(o) { self.selected = o.id; self.selT = self.t; self.onSelect && self.onSelect(o); }
    canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('wheel', onWheel, { passive: false }); canvas.addEventListener('contextmenu', onCtx);

    self.focus = function (id) {
      const o = self.objects.find((x) => x.id === id); if (!o) return;
      self._focus = { x: o.gx + o.w / 2 - OFF, z: o.gy + o.h / 2 - OFF };
      self.selected = id; self.selT = self.t;
    };
    self.zoomBy = function (f) { self.cam.view /= f; self._userZoom = true; clampCam(); };

    /* ---------------- per-frame ---------------- */
    view.update = function (dt) {
      const t = self.t;
      if (opt.autoPan) { self.cam.tx = Math.sin(t * 0.05) * 2.2; self.cam.tz = 0.6 + Math.sin(t * 0.035) * 1.2; self.cam.yaw = Math.PI / 4 + Math.sin(t * 0.04) * 0.18; }
      if (self._focus) { self.cam.tx += (self._focus.x - self.cam.tx) * Math.min(1, dt * 4); self.cam.tz += (self._focus.z - self.cam.tz) * Math.min(1, dt * 4); if (Math.hypot(self._focus.x - self.cam.tx, self._focus.z - self.cam.tz) < 0.02) self._focus = null; clampCam(); }
      applyCam();
      // traffic
      const dm = new T.Object3D();
      cars.forEach((c) => {
        c.pos += c.dir * c.speed * dt; if (c.pos > N + 0.5) c.pos = -0.5; if (c.pos < -0.5) c.pos = N + 0.5;
        const lane = c.dir > 0 ? 0.72 : 0.28;
        const gx = c.horiz ? c.pos : c.road + lane, gy = c.horiz ? c.road + (1 - lane) : c.pos;
        c.mesh.position.set(gx - OFF, 0, gy - OFF);
        c.mesh.rotation.y = c.horiz ? (c.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (c.dir > 0 ? 0 : Math.PI);
      });
      pedData.forEach((p, i) => {
        p.pos += p.dir * p.speed * dt; if (p.pos > N) p.pos = 0; if (p.pos < 0) p.pos = N;
        const gx = p.horiz ? p.pos : p.road + p.side, gy = p.horiz ? p.road + p.side : p.pos;
        const bob = Math.abs(Math.sin(t * 8 + i)) * 0.012;
        dm.position.set(gx - OFF, bob, gy - OFF); dm.rotation.set(0, p.horiz ? (p.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (p.dir > 0 ? 0 : Math.PI), 0); dm.scale.set(1.3, 1.3, 1.3); dm.updateMatrix();
        peds.setMatrixAt(i, dm.matrix); pedHeads.setMatrixAt(i, dm.matrix);
      });
      if (peds) { peds.instanceMatrix.needsUpdate = true; pedHeads.instanceMatrix.needsUpdate = true; }
      clouds.forEach((c, i) => { c.position.x = ((t * 0.12 + i * 6) % 18) - 9; c.position.z = -4 + i * 4 + Math.sin(t * 0.05 + i) * 0.6; c.visible = G.level !== 'low'; });
      // selection marker
      const so = self.selected && self.objects.find((x) => x.id === self.selected);
      if (so) {
        const x = so.gx + so.w / 2 - OFF, z = so.gy + so.h / 2 - OFF, s = Math.max(so.w, so.h);
        ring.visible = arrow.visible = true; ring.position.set(x, 0.075, z); ring.scale.setScalar(s * (1 + Math.sin(t * 5) * 0.03)); ringMat.opacity = 0.6 + Math.sin(t * 5) * 0.3;
        const top = topOf(so);
        arrow.position.set(x, top + 0.45 + Math.sin(t * 4) * 0.08, z); arrow.rotation.y = t * 1.5;
        const b = boxOf(so);
        if (b) {
          b.getSize(selV);
          const sx = selV.x + 0.1, sy = selV.y + 0.06, sz = selV.z + 0.1, key = so.id + ':' + sx.toFixed(2) + ':' + sy.toFixed(2);
          if (key !== selKey) { selKey = key; selBox.geometry.dispose(); selBox.geometry = outlineGeo(sx, sy, sz, 0.06); }
          selBox.position.set(x, 0, z); selBox.visible = true; selMat.opacity = 0.7 + Math.sin(t * 5) * 0.25;
        }
      } else ring.visible = arrow.visible = selBox.visible = false;
      // coins
      let n = 0; const dm2 = new T.Object3D();
      for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; } p.vy -= 6 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += dt * 8; }
      parts.forEach((p) => { if (n >= 40) return; dm2.position.set(p.x, p.y, p.z); dm2.rotation.set(p.r, p.r * 0.7, 0); dm2.scale.setScalar(Math.min(1, p.life * 2)); dm2.updateMatrix(); coins.setMatrixAt(n++, dm2.matrix); });
      coins.count = n; coins.instanceMatrix.needsUpdate = true;
    };

    self.render = function (dt) {
      if (self.destroyed || !self.model) return;
      const cw = host.clientWidth, ch = host.clientHeight;
      if (cw < 8 || ch < 8) return;
      if (Math.abs(cw - self.W) > 1 || Math.abs(ch - self.H) > 1) self.resize();
      self.t += dt;
      G.draw(view, dt);
      drawOverlay();
    };
    function drawOverlay() {
      const ctx = octx, d = self.dpr || 1, t = self.t;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(d, 0, 0, d, 0, 0);
      self.bubbles = []; self.tags = [];
      if (!opt.interactive) return;
      self.objects.forEach((o) => {
        if (o.state !== 'lot' || !L.D.BUSINESS[o.kind]) return;
        const s = toScreen(o.gx + o.w / 2 - OFF, 0.75 + Math.sin(t * 2.2 + o.gx * 1.7) * 0.03, o.gy + o.h / 2 - OFF);
        const label = U.fmtMoney(L.D.BUSINESS[o.kind].cost, true);
        ctx.font = 'bold 12px -apple-system, Segoe UI, Roboto, sans-serif';
        const w = ctx.measureText(label).width + 30;
        self.tags.push({ id: o.id, sx: s.x, sy: s.y, w });
        const req = L.Biz.reqCheck ? L.Biz.reqCheck(o.kind) : null;
        const afford = req ? req.ok : !!(L.S && L.S.capital >= L.D.BUSINESS[o.kind].cost);
        ctx.beginPath(); ctx.moveTo(s.x - 5, s.y + 10); ctx.lineTo(s.x, s.y + 17); ctx.lineTo(s.x + 5, s.y + 10); ctx.closePath();
        ctx.fillStyle = afford ? '#B8955A' : '#2A3440'; ctx.fill();
        const x0 = s.x - w / 2, y0 = s.y - 11;
        ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x0, y0, w, 22, 11); else ctx.rect(x0, y0, w, 22);
        const g = ctx.createLinearGradient(0, y0, 0, y0 + 22);
        if (afford) { g.addColorStop(0, '#F3DFAE'); g.addColorStop(1, '#C9A564'); } else { g.addColorStop(0, '#3A4654'); g.addColorStop(1, '#232C36'); }
        ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = afford ? '#7D5F2E' : 'rgba(197,163,106,0.7)'; ctx.stroke();
        ctx.beginPath(); ctx.arc(x0 + 12, s.y, 7, 0, Math.PI * 2); ctx.fillStyle = afford ? '#163B32' : '#C5A36A'; ctx.fill();
        ctx.fillStyle = afford ? '#F1E7D5' : '#171C22'; ctx.font = 'bold 10px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(req && !req.ok ? '★' : '$', x0 + 12, s.y + 0.5);
        ctx.fillStyle = afford ? '#2A1F10' : '#F1E7D5'; ctx.font = 'bold 12px -apple-system, Segoe UI, Roboto, sans-serif'; ctx.textAlign = 'left'; ctx.fillText(label, x0 + 22, s.y + 0.5);
      });
      if (self.model && self.model.ready) {
        Object.keys(self.model.ready).forEach((id) => {
          const o = self.objects.find((x) => x.id === id); if (!o) return;
          const s = toScreen(o.gx + o.w / 2 - OFF, topOf(o) + 0.2 + Math.sin(t * 3 + o.gx) * 0.03, o.gy + o.h / 2 - OFF);
          self.bubbles.push({ id, sx: s.x, sy: s.y });
          const full = self.model.ready[id] >= 1;
          ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(s.x, s.y + 17, 9, 3, 0, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(s.x, s.y, 15, 0, Math.PI * 2); ctx.fillStyle = full ? '#C5A36A' : '#F1E7D5'; ctx.fill();
          ctx.lineWidth = 2.5; ctx.strokeStyle = '#171C22'; ctx.stroke();
          ctx.beginPath(); ctx.arc(s.x, s.y, 15, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, self.model.ready[id])); ctx.strokeStyle = '#163B32'; ctx.lineWidth = 3; ctx.stroke();
          ctx.fillStyle = '#171C22'; ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('$', s.x, s.y + 1);
        });
      }
    }
    self.burst = function (id) {
      const o = self.objects.find((x) => x.id === id); if (!o) return;
      const x = o.gx + o.w / 2 - OFF, z = o.gy + o.h / 2 - OFF, y = topOf(o);
      const n = G.level === 'low' ? 10 : 22;
      for (let i = 0; i < n; i++) parts.push({ x, y, z, vx: (Math.random() - 0.5) * 2, vy: 2 + Math.random() * 2, vz: (Math.random() - 0.5) * 2, life: 0.8 + Math.random() * 0.5, r: Math.random() * 6 });
    };
    self.invalidate = function () { const m = self.model; country = null; self.key = ''; if (m) self.setModel(m); };
    self.destroy = function () {
      self.destroyed = true;
      canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp); canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('wheel', onWheel); canvas.removeEventListener('contextmenu', onCtx);
      G.release(host);
      cars.forEach((c) => G.dispose(c.mesh));
      G.dispose(scene);
      // plot frames are shared between this city's plots only: free them with the city
      Object.keys(frameGeos).forEach((k) => { frameGeos[k].dispose(); delete frameGeos[k]; });
      frameMats.owned.dispose(); frameMats.stake.dispose();
    };
    self.objectsList = () => self.objects;
    self.resize();
    return self;
  };

  /* ---------------- thumbnails & residence preview (3D snapshots) ---------------- */
  let thumbRig = null;
  function rig() {
    if (thumbRig) return thumbRig;
    T = T || window.THREE;
    const scene = new T.Scene(); G.useEnv(scene);
    G.lights(scene, { key: 2.8, keyPos: [4, 7, 5], hemi: 1.0, sky: 0xe9eef2, ground: 0x6b5a45, rim: 0.8, shadowBox: 2.5 });
    const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
    const holder = new T.Group(); scene.add(holder);
    return (thumbRig = { scene, cam, holder });
  }
  function snapObject(o, country, w, h, base) {
    const R = rig(); const C = L.D.COUNTRIES[country] || L.D.COUNTRIES.it;
    const K = newK();
    if (base) K.B.box(0, -0.06, 0, o.w + 0.25, 0.06, o.h + 0.25, C.ground, MP.grass);
    const top = buildObject(K, o, C);
    const g = kToGroup(K);
    R.holder.add(g);
    const box = new T.Box3().setFromObject(g);
    const sz = box.getSize(new T.Vector3()), ctr = box.getCenter(new T.Vector3());
    const yaw = Math.PI / 4, el = 0.55, dist = 20;
    R.cam.position.set(ctr.x + Math.sin(yaw) * Math.cos(el) * dist, ctr.y + Math.sin(el) * dist, ctr.z + Math.cos(yaw) * Math.cos(el) * dist);
    R.cam.lookAt(ctr);
    const span = Math.max(sz.x, sz.z) * 0.78 + sz.y * 0.35, asp = w / h;
    const hh = Math.max(span * 0.62, (sz.y * 0.55 + Math.max(sz.x, sz.z) * 0.3)) * 1.05;
    R.cam.left = -hh * asp; R.cam.right = hh * asp; R.cam.top = hh; R.cam.bottom = -hh; R.cam.updateProjectionMatrix();
    const cv = G.snapshot(R.scene, R.cam, w, h, [0, 0]);
    R.holder.remove(g); G.dispose(g);
    void top;
    return cv;
  }
  /** Codex building with a country's visual preset, rendered once (UI cards / country picker) → Promise<dataURL> */
  const shots = new Map();
  C3.bldShot = function (id, country, size) {
    const key = id + '|' + country + '|' + size;
    if (shots.has(key)) return shots.get(key);
    const p = L.Bld.make(id, country, 0).then((g) => {
      const R = rig();
      R.holder.add(g); g.updateMatrixWorld(true);
      const box = new T.Box3().setFromObject(g.children[0]);
      const sz = box.getSize(new T.Vector3()), ctr = box.getCenter(new T.Vector3());
      const yaw = Math.PI / 4, el = 0.55, dist = 20;
      R.cam.position.set(ctr.x + Math.sin(yaw) * Math.cos(el) * dist, ctr.y + Math.sin(el) * dist, ctr.z + Math.cos(yaw) * Math.cos(el) * dist);
      R.cam.lookAt(ctr);
      const hh = Math.max(sz.x, sz.z) * 0.62 + sz.y * 0.12;
      R.cam.left = -hh; R.cam.right = hh; R.cam.top = hh; R.cam.bottom = -hh; R.cam.updateProjectionMatrix();
      const px = Math.round(size * 2);
      const cv = G.snapshot(R.scene, R.cam, px, px, [0, 0]);
      R.holder.remove(g); G.dispose(g);
      return cv ? cv.toDataURL('image/png') : null;
    });
    p.catch(() => shots.delete(key));
    shots.set(key, p);
    return p;
  };
  const thumbs = new Map();
  C3.thumb = function (kind, level, country, state, size) {
    if (L.D.BUSINESS[kind] && L.Bld) return L.Bld.preview(kind);
    const key = [kind, level, country, state, size].join('|');
    if (thumbs.has(key)) return thumbs.get(key);
    const p = PLOTS[kind] || (DECOR.find((d) => d.kind === kind)) || { w: 1, h: 1 };
    const o = { id: kind, kind, gx: 0, gy: 0, w: p.w, h: p.h, level: level || 1, state: state === 'owned' ? 'owned' : state || 'owned' };
    const px = Math.round(size * 2);
    const cv = snapObject(o, country, px, px, true);
    if (!cv) return null;
    const url = cv.toDataURL('image/png');
    thumbs.set(key, url);
    if (thumbs.size > 120) thumbs.delete(thumbs.keys().next().value);
    return url;
  };
  C3.residencePreview = function (canvas, tier, country, carId) {
    const w = canvas.width, h = canvas.height;
    const ctx = canvas.getContext('2d');
    const bg = ctx.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#E9D9B8'); bg.addColorStop(1, '#9DB49A');
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    const cv = snapObject({ id: 'home', kind: 'home', gx: 0, gy: 0, w: 2, h: 2, tier, car: carId, state: 'home' }, country, Math.round(w), Math.round(h), true);
    if (cv) ctx.drawImage(cv, 0, 0);
  };

  /* ---------------- install over the 2D renderer when WebGL is available ---------------- */
  C3.install = function () {
    if (!G.ok || C3.installed) return;
    C3.installed = true;
    const create2D = W2.create, thumb2D = W2.thumb, res2D = W2.residencePreview;
    W2.create2D = create2D;
    W2.create = (canvas, o) => { try { return C3.create(canvas, o); } catch (e) { console.error('[City3D] falling back to 2D', e); return create2D(canvas, o); } };
    W2.thumb = (kind, level, country, state, size) => {
      if (L.D.BUSINESS[kind]) return thumb2D(kind, level, country, state, size);
      const key = [kind, level, country, state, size].join('|');
      if (thumbs.has(key)) return thumbs.get(key);
      const fb = thumb2D(kind, level, country, state, size);
      L.G3.lazy(fb, () => C3.thumb(kind, level, country, state, size));
      return fb;
    };
    W2.residencePreview = (canvas, tier, country, carId, t) => { try { C3.residencePreview(canvas, tier, country, carId); } catch (e) { console.error(e); res2D(canvas, tier, country, carId, t); } };
  };
  return C3;
})();

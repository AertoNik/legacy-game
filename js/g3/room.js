/* LEGACY — 3D negotiation room.
   Two seated, animated characters at a round table in one of four locations (restaurant, private club, hotel terrace,
   executive office). Same interface as the 2D scene (session, lean, npcLean, resize, render) so ui_nego.js can use either.
   Room geometry is procedural (merged vertex-colored meshes). Alpha 2.1: the people are the Codex character models
   (L.Chars, seated through L.CharAnim); the Alpha 2.0 SDF characters remain only as an emergency fallback. */
'use strict';
L.Room3D = (function () {
  const G = L.G3, A = L.Avatar;
  let T = window.THREE || null;
  const R3 = {};

  // seating: both guests sit behind the table, turned toward each other and slightly toward the camera
  const SEAT_R = 0.52, SEAT_A = 0.44;             // distance from table centre, angle (rad) toward the camera
  const TABLE_R = 0.32, TABLE_H = 0.375;
  const MP = {
    wood: [0.45, 0, 6], woodDark: [0.38, 0, 6], lacquer: [0.22, 0, 6], leather: [0.42, 0, 9], fabric: [0.85, 0, 8],
    plaster: [0.92, 0, 0], stone: [0.8, 0, 5], brass: [0.3, 1, 0], gold: [0.25, 1, 0], paper: [0.75, 0, 0],
    china: [0.18, 0, 0], glass: [0.06, 0.2, 0], matte: [0.7, 0, 0], books: [0.7, 0, 0], tile: [0.6, 0, 5], velvet: [0.9, 0, 2]
  };
  const LOOK = {
    club: { wall: '#1F3A2F', wains: '#4A2E1E', floor: '#5B3A26', rug: '#5E1F2A', rugB: '#C5A36A', table: '#3E2618', inlay: '#1E4D40', chair: '#5A2A22', bg: 0x14231c, key: 0xffe2b8 },
    restaurant: { wall: '#E9DCC6', wains: '#5A3A28', floor: '#7A4A32', rug: '#3C2A22', rugB: '#C5A36A', table: '#5B3A26', inlay: '#F4EEE3', chair: '#3E2A22', bg: 0x2a1d16, key: 0xffd9a8 },
    terrace: { wall: '#E8DDCB', wains: '#D8CBB4', floor: '#C98F6A', rug: '#2C4A63', rugB: '#E8DDCB', table: '#E6DCCB', inlay: '#E6DCCB', chair: '#3A5A70', bg: 0x9cc0cf, key: 0xffcf9a },
    office: { wall: '#22344B', wains: '#3B2A22', floor: '#4A3426', rug: '#2B3038', rugB: '#C5A36A', table: '#3B2418', inlay: '#2B3A2F', chair: '#2B1E19', bg: 0x101824, key: 0xfff0dc }
  };
  const rnd = (seed) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };

  /* ---------------- furniture ---------------- */
  function chair(B, x, z, ry, C) {
    const m = (lx, ly, lz) => { const c = Math.cos(ry), s = Math.sin(ry); return [x + lx * c + lz * s, ly, z - lx * s + lz * c]; };
    const put = (geo, lx, ly, lz, sx, sy, sz, color, mp, rx) => { const p = m(lx, ly, lz); B.add(geo, G.M(p[0], p[1], p[2], rx || 0, ry, 0, sx, sy, sz), color, mp); };
    const frame = G.mul(C.table, 0.9);
    // legs
    [[-0.15, 0.13], [0.15, 0.13], [-0.15, -0.13], [0.15, -0.13]].forEach(([lx, lz]) => put(G.geo.cyl(8), lx, 0.1, lz, 0.026, 0.2, 0.026, frame, MP.lacquer));
    // seat frame + cushion
    put(G.geo.box(), 0, 0.205, 0, 0.36, 0.03, 0.33, frame, MP.lacquer);
    put(G.geo.sph(16), 0, 0.232, 0.01, 0.35, 0.05, 0.32, C.chair, MP.leather);
    // back: frame posts + upholstered panel + top rail
    [-0.165, 0.165].forEach((lx) => put(G.geo.cyl(8), lx, 0.42, -0.15, 0.03, 0.42, 0.03, frame, MP.lacquer));
    put(G.geo.box(), 0, 0.44, -0.158, 0.3, 0.3, 0.035, C.chair, MP.leather);
    put(G.geo.cyl(12), 0, 0.615, -0.152, 0.03, 0.36, 0.03, frame, MP.lacquer, 0);
    const p = m(0, 0.615, -0.152); B.add(G.geo.cyl(12), G.M(p[0], p[1], p[2], 0, ry, Math.PI / 2, 0.036, 0.37, 0.036), frame, MP.lacquer);
  }
  function table(B, C, loc) {
    // pedestal + feet
    B.add(G.geo.cyl(20), G.M(0, 0.18, 0, 0, 0, 0, 0.07, 0.32, 0.07), G.mul(C.table, 0.85), MP.lacquer);
    B.add(G.geo.cyl(20), G.M(0, 0.33, 0, 0, 0, 0, 0.11, 0.04, 0.11), G.mul(C.table, 0.85), MP.lacquer);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; B.add(G.geo.box(), G.M(Math.cos(a) * 0.1, 0.025, Math.sin(a) * 0.1, 0, -a, 0, 0.24, 0.04, 0.05), G.mul(C.table, 0.8), MP.lacquer); }
    if (loc === 'restaurant') {
      // white linen cloth with a soft drape
      B.add(new T.CylinderGeometry(TABLE_R + 0.01, TABLE_R + 0.075, 0.13, 40, 1, true), G.M(0, TABLE_H - 0.07, 0), '#F2ECE1', MP.fabric);
      B.add(new T.CylinderGeometry(TABLE_R + 0.012, TABLE_R + 0.012, 0.012, 40), G.M(0, TABLE_H - 0.004, 0), '#F4EFE6', MP.fabric);
      return;
    }
    B.add(new T.CylinderGeometry(TABLE_R, TABLE_R - 0.01, 0.032, 48), G.M(0, TABLE_H - 0.016, 0), C.table, MP.wood);
    if (loc === 'terrace') { B.add(new T.CylinderGeometry(TABLE_R - 0.02, TABLE_R - 0.02, 0.004, 48), G.M(0, TABLE_H + 0.001, 0), '#EFE7D8', MP.stone); return; }
    B.add(new T.CylinderGeometry(TABLE_R - 0.045, TABLE_R - 0.045, 0.004, 48), G.M(0, TABLE_H + 0.001, 0), C.inlay, MP.leather);
    B.add(new T.TorusGeometry(TABLE_R - 0.045, 0.0035, 6, 64), G.M(0, TABLE_H + 0.002, 0, Math.PI / 2, 0, 0), '#C9A24E', MP.gold);
  }
  function tableProps(B, loc) {
    const y = TABLE_H + 0.004;
    // contract: a few sheets and a fountain pen in the middle
    B.add(G.geo.box(), G.M(0.0, y + 0.002, 0.04, 0, 0.18, 0, 0.13, 0.004, 0.17), '#F6F1E6', MP.paper);
    B.add(G.geo.box(), G.M(0.006, y + 0.005, 0.046, 0, 0.1, 0, 0.13, 0.003, 0.17), '#FBF8F1', MP.paper);
    for (let i = 0; i < 5; i++) B.add(G.geo.box(), G.M(0.004 - 0.02 + i * 0.002, y + 0.007, 0.0 + i * 0.022, 0, 0.1, 0, 0.08 - (i % 2) * 0.02, 0.0005, 0.004), '#6F6A62', MP.paper);
    B.add(G.geo.cyl(10), G.M(0.07, y + 0.01, 0.07, 0, 0.5, Math.PI / 2, 0.009, 0.12, 0.009), '#17181B', MP.lacquer);
    B.add(G.geo.cyl(10), G.M(0.07 + Math.cos(0.5) * 0.045, y + 0.01, 0.07 - Math.sin(0.5) * 0.045, 0, 0.5, Math.PI / 2, 0.0095, 0.028, 0.0095), '#C9A24E', MP.gold);
    // drinks in front of each guest
    [[-1, 0], [1, 0]].forEach(([s]) => {
      const x = s * 0.17, z = -0.03;
      if (loc === 'club') {
        B.add(new T.CylinderGeometry(0.026, 0.023, 0.05, 16, 1, true), G.M(x, y + 0.025, z), '#D9E4E6', MP.glass);
        B.add(new T.CylinderGeometry(0.022, 0.022, 0.022, 16), G.M(x, y + 0.012, z), '#A8641E', MP.glass);
      } else if (loc === 'restaurant') {
        B.add(new T.CylinderGeometry(0.003, 0.003, 0.06, 8), G.M(x, y + 0.03, z), '#E6EEF0', MP.glass);
        B.add(new T.CylinderGeometry(0.022, 0.002, 0.04, 16, 1, true), G.M(x, y + 0.08, z), '#E6EEF0', MP.glass);
        B.add(new T.CylinderGeometry(0.019, 0.006, 0.02, 16), G.M(x, y + 0.072, z), '#6B1424', MP.glass);
        B.add(new T.CylinderGeometry(0.026, 0.026, 0.003, 16), G.M(x, y + 0.001, z), '#E6EEF0', MP.glass);
      } else {
        B.add(new T.CylinderGeometry(0.045, 0.045, 0.004, 20), G.M(x, y + 0.002, z), '#F7F3EA', MP.china);
        B.add(new T.CylinderGeometry(0.022, 0.017, 0.032, 16), G.M(x, y + 0.02, z), '#F7F3EA', MP.china);
        B.add(new T.CylinderGeometry(0.019, 0.019, 0.003, 16), G.M(x, y + 0.035, z), '#3A2216', MP.china);
        B.add(new T.TorusGeometry(0.009, 0.003, 5, 10), G.M(x + s * 0.025, y + 0.02, z), '#F7F3EA', MP.china);
      }
    });
    // each guest's own folder in front of them, where the hand rests to sign (Alpha 2.2)
    [-1, 1].forEach((s) => {
      const ax = s * Math.cos(SEAT_A), az = -Math.sin(SEAT_A), rr = 0.27, ry = Math.atan2(ax, az) + Math.PI;
      const fx = ax * rr, fz = az * rr;
      B.add(G.geo.box(), G.M(fx, y + 0.003, fz, 0, ry, 0, 0.11, 0.006, 0.085), loc === 'terrace' ? '#3A5A70' : '#4A2A1E', MP.leather);
      B.add(G.geo.box(), G.M(fx, y + 0.0068, fz, 0, ry + 0.06, 0, 0.085, 0.0016, 0.07), '#F8F4EA', MP.paper);
      if (loc === 'restaurant') {
        // charger plate and silver between the guest and the centre
        const px = ax * 0.165, pz = az * 0.165;
        B.add(G.geo.cyl(24), G.M(px, y + 0.003, pz, 0, 0, 0, 0.055, 0.006, 0.055), '#F7F3EA', MP.china);
        B.add(new T.TorusGeometry(0.05, 0.003, 4, 32), G.M(px, y + 0.007, pz, Math.PI / 2, 0, 0), '#C9A24E', MP.gold);
        const tx = Math.cos(ry), tz = -Math.sin(ry);
        [-1, 1].forEach((k) => B.add(G.geo.box(), G.M(px + tx * k * 0.068, y + 0.003, pz + tz * k * 0.068, 0, ry, 0, 0.006, 0.003, 0.07), '#C9CCD0', [0.25, 1, 0]));
      }
    });
    if (loc === 'restaurant') {
      // candle + small vase
      B.add(G.geo.cyl(12), G.M(-0.06, y + 0.04, -0.13, 0, 0, 0, 0.022, 0.08, 0.022), '#F4EEDF', MP.matte);
      B.add(G.geo.cyl(12), G.M(0.07, y + 0.035, -0.14, 0, 0, 0, 0.03, 0.07, 0.03), '#3E6B5A', MP.china);
      B.add(G.geo.sph(10), G.M(0.07, y + 0.09, -0.14, 0, 0, 0, 0.06, 0.05, 0.06), '#C23A3A', MP.fabric);
    }
    if (loc === 'club' || loc === 'office') {
      // banker's lamp at the back of the table
      B.add(G.geo.box(), G.M(0, y + 0.006, -0.2, 0, 0, 0, 0.09, 0.012, 0.05), '#C9A24E', MP.brass);
      B.add(G.geo.cyl(8), G.M(0, y + 0.07, -0.2, 0, 0, 0, 0.008, 0.13, 0.008), '#C9A24E', MP.brass);
    }
  }
  /* ---------------- room shells ---------------- */
  function wallPanels(B, z, x0, x1, h, color, mp) {
    // raised panels on a wainscot
    const n = Math.round((x1 - x0) / 0.42);
    const w = (x1 - x0) / n;
    for (let i = 0; i < n; i++) {
      const cx = x0 + w * (i + 0.5);
      B.add(G.geo.box(), G.M(cx, h * 0.5, z + 0.012, 0, 0, 0, w - 0.08, h - 0.16, 0.018), G.mul(color, 1.06), mp);
      B.add(G.geo.box(), G.M(cx, h * 0.5, z + 0.022, 0, 0, 0, w - 0.14, h - 0.24, 0.01), G.mul(color, 0.94), mp);
    }
    B.add(G.geo.box(), G.M((x0 + x1) / 2, h + 0.015, z + 0.02, 0, 0, 0, x1 - x0, 0.03, 0.04), G.mul(color, 1.12), mp);
    B.add(G.geo.box(), G.M((x0 + x1) / 2, 0.04, z + 0.015, 0, 0, 0, x1 - x0, 0.08, 0.03), G.mul(color, 0.8), mp);
  }
  function bookshelf(B, x, z, w, h, wood, seed) {
    const r = rnd(seed);
    B.add(G.geo.box(), G.M(x, h / 2, z, 0, 0, 0, w, h, 0.3), G.mul(wood, 0.75), MP.wood);
    const shelves = 5, sh = (h - 0.12) / shelves;
    const spines = ['#5E1F2A', '#1E4D40', '#2C4A73', '#8A6A4A', '#C5A36A', '#3B2A22', '#702F3C', '#2B3038', '#E8DCC4'];
    for (let i = 0; i < shelves; i++) {
      const y0 = 0.08 + i * sh;
      B.add(G.geo.box(), G.M(x, y0, z + 0.03, 0, 0, 0, w - 0.04, 0.02, 0.26), G.mul(wood, 1.1), MP.wood);
      let bx = x - w / 2 + 0.05;
      while (bx < x + w / 2 - 0.07) {
        const bw = 0.025 + r() * 0.03, bh = sh * (0.6 + r() * 0.3);
        if (r() < 0.12) { bx += 0.05; continue; }
        B.add(G.geo.box(), G.M(bx + bw / 2, y0 + 0.01 + bh / 2, z + 0.06, 0, 0, r() < 0.08 ? 0.25 : 0, bw, bh, 0.17), spines[(r() * spines.length) | 0], MP.books);
        bx += bw + 0.003;
      }
    }
    B.add(G.geo.box(), G.M(x, h + 0.02, z + 0.02, 0, 0, 0, w + 0.06, 0.05, 0.34), G.mul(wood, 1.05), MP.wood);
  }
  function frameArt(B, x, y, z, w, h, art) {
    B.add(G.geo.box(), G.M(x, y, z, 0, 0, 0, w + 0.08, h + 0.08, 0.03), '#B8913F', MP.gold);
    B.add(G.geo.box(), G.M(x, y, z + 0.012, 0, 0, 0, w, h, 0.02), art[0], MP.matte);
    // a simple painted landscape: sky, hills, sea band
    B.add(G.geo.box(), G.M(x, y - h * 0.22, z + 0.024, 0, 0, 0, w, h * 0.3, 0.004), art[1], MP.matte);
    B.add(G.geo.sph(12), G.M(x - w * 0.18, y - h * 0.05, z + 0.024, 0, 0, 0, w * 0.6, h * 0.35, 0.004), art[2], MP.matte);
    B.add(G.geo.sph(12), G.M(x + w * 0.22, y - h * 0.1, z + 0.026, 0, 0, 0, w * 0.5, h * 0.25, 0.004), G.mul(art[2], 0.8), MP.matte);
  }
  function plant(B, x, z, s, potC) {
    B.add(new T.CylinderGeometry(0.11 * s, 0.08 * s, 0.22 * s, 16), G.M(x, 0.11 * s, z), potC || '#B5603E', MP.stone);
    const r = rnd(Math.round(x * 100 + z * 10) + 7);
    for (let i = 0; i < 9; i++) {
      const a = r() * Math.PI * 2, h = 0.35 + r() * 0.3;
      B.add(G.geo.sph(10), G.M(x + Math.cos(a) * 0.08 * s, (0.3 + h) * s, z + Math.sin(a) * 0.08 * s, 0, 0, 0, 0.2 * s, 0.18 * s, 0.2 * s), i % 3 ? '#3F6B3A' : '#4F7E45', [0.8, 0, 0]);
    }
    B.add(G.geo.cyl(6), G.M(x, 0.3 * s, z, 0, 0, 0, 0.02 * s, 0.25 * s, 0.02 * s), '#5B3A26', MP.wood);
  }
  function lemonTree(B, x, z) {
    B.add(new T.CylinderGeometry(0.15, 0.11, 0.26, 16), G.M(x, 0.13, z), '#B5603E', MP.stone);
    B.add(G.geo.cyl(6), G.M(x, 0.5, z, 0, 0, 0, 0.03, 0.5, 0.03), '#6A4A32', MP.wood);
    const r = rnd(Math.round(x * 31 + 5));
    for (let i = 0; i < 10; i++) {
      const a = r() * Math.PI * 2, d = r() * 0.16;
      B.add(G.geo.sph(10), G.M(x + Math.cos(a) * d, 0.86 + r() * 0.2, z + Math.sin(a) * d, 0, 0, 0, 0.2, 0.17, 0.2), i % 2 ? '#3F6B3A' : '#557F44', [0.8, 0, 0]);
    }
    for (let i = 0; i < 6; i++) { const a = r() * Math.PI * 2; B.add(G.geo.sph(8), G.M(x + Math.cos(a) * 0.15, 0.82 + r() * 0.2, z + Math.sin(a) * 0.15, 0, 0, 0, 0.04, 0.045, 0.04), '#E8C23A', [0.5, 0, 0]); }
  }
  function sconce(B, E, x, y, z) {
    B.add(G.geo.box(), G.M(x, y - 0.05, z + 0.01, 0, 0, 0, 0.05, 0.1, 0.02), '#C9A24E', MP.brass);
    B.add(G.geo.cyl(6), G.M(x, y, z + 0.05, Math.PI / 2, 0, 0, 0.012, 0.08, 0.012), '#C9A24E', MP.brass);
    E.add(new T.CylinderGeometry(0.035, 0.055, 0.07, 14, 1, true), G.M(x, y + 0.04, z + 0.09), '#FFE2B0', [1, 0, 0]);
  }

  /* Alpha 2.2 decor (merged into the same builders: no extra draw calls) */
  function cornice(B, z, y, x0, x1, color) {
    // crown moulding: three stepped profiles with a thin gilt line
    B.add(G.geo.box(), G.M((x0 + x1) / 2, y, z + 0.03, 0, 0, 0, x1 - x0, 0.06, 0.06), G.mul(color, 1.1), MP.wood);
    B.add(G.geo.box(), G.M((x0 + x1) / 2, y - 0.05, z + 0.02, 0, 0, 0, x1 - x0, 0.04, 0.04), color, MP.wood);
    B.add(G.geo.box(), G.M((x0 + x1) / 2, y - 0.075, z + 0.025, 0, 0, 0, x1 - x0, 0.008, 0.012), '#C9A24E', MP.gold);
  }
  function curtain(B, x, z, w, h, color, seed) {
    // heavy drape: vertical folds (flattened cylinders) gathered by a tie-back, brass rod and finials above
    const r = rnd(seed), n = Math.max(3, Math.round(w / 0.07)), y0 = 1.95;
    B.add(G.geo.box(), G.M(x, y0 - h / 2, z + 0.05, 0, 0, 0, w, h, 0.01), G.mul(color, 0.8), MP.velvet);
    for (let i = 0; i < n; i++) {
      const fx = x - w / 2 + (i + 0.5) * w / n, d = 0.035 + r() * 0.015;
      B.add(G.geo.cyl(10), G.M(fx, y0 - h / 2, z + 0.06 + (i % 2) * 0.014, 0, 0, 0, w / n * 1.3, h, d), G.mul(color, 0.95 + r() * 0.1), MP.velvet);
    }
    B.add(G.geo.box(), G.M(x, y0 - h * 0.55, z + 0.1, 0, 0, 0, w * 0.75, 0.035, 0.05), '#C9A24E', MP.gold);   // tie-back
    B.add(G.geo.cyl(8), G.M(x, y0 + 0.03, z + 0.07, 0, 0, Math.PI / 2, 0.012, w + 0.14, 0.012), '#C9A24E', MP.brass);
    [-1, 1].forEach((sd) => B.add(G.geo.sph(8), G.M(x + sd * (w / 2 + 0.07), y0 + 0.03, z + 0.07, 0, 0, 0, 0.03, 0.03, 0.03), '#C9A24E', MP.brass));
  }
  function floorLamp(B, E, x, z) {
    B.add(G.geo.cyl(12), G.M(x, 0.015, z, 0, 0, 0, 0.12, 0.03, 0.12), '#C9A24E', MP.brass);
    B.add(G.geo.cyl(8), G.M(x, 0.62, z, 0, 0, 0, 0.012, 1.2, 0.012), '#C9A24E', MP.brass);
    E.add(new T.CylinderGeometry(0.09, 0.14, 0.17, 18, 1, true), G.M(x, 1.25, z), '#F6D9A6', [1, 0, 0]);
  }
  function sideTable(B, x, z, wood, loc) {
    B.add(G.geo.cyl(16), G.M(x, 0.27, z, 0, 0, 0, 0.18, 0.02, 0.18), wood, MP.lacquer);
    B.add(G.geo.cyl(8), G.M(x, 0.13, z, 0, 0, 0, 0.025, 0.26, 0.025), wood, MP.lacquer);
    B.add(G.geo.cyl(12), G.M(x, 0.01, z, 0, 0, 0, 0.1, 0.02, 0.1), wood, MP.lacquer);
    // crystal decanter and a tumbler on a silver tray
    B.add(G.geo.cyl(16), G.M(x, 0.285, z, 0, 0, 0, 0.13, 0.008, 0.13), '#B9BCC0', [0.25, 1, 0]);
    B.add(G.geo.sph(14), G.M(x - 0.025, 0.33, z, 0, 0, 0, 0.065, 0.075, 0.065), '#D9E4E6', MP.glass);
    B.add(G.geo.sph(12), G.M(x - 0.025, 0.315, z, 0, 0, 0, 0.055, 0.045, 0.055), '#A8641E', MP.glass);
    B.add(G.geo.cyl(10), G.M(x - 0.025, 0.39, z, 0, 0, 0, 0.012, 0.05, 0.012), '#D9E4E6', MP.glass);
    B.add(G.geo.sph(8), G.M(x - 0.025, 0.42, z, 0, 0, 0, 0.022, 0.022, 0.022), '#D9E4E6', MP.glass);
    B.add(new T.CylinderGeometry(0.022, 0.019, 0.04, 14, 1, true), G.M(x + 0.04, 0.31, z + 0.02), '#D9E4E6', MP.glass);
    void loc;
  }
  function sailboat(B, x, z, s, c) {
    B.add(G.geo.box(), G.M(x, -0.6 + 0.04 * s, z, 0, 0, 0, 0.5 * s, 0.08 * s, 0.14 * s), '#F2EEE6', [0.7, 0, 0]);
    B.add(new T.ConeGeometry(0.2 * s, 0.75 * s, 3), G.M(x + 0.03 * s, -0.6 + 0.5 * s, z, 0, 0.4, 0, 1, 1, 0.12), c || '#FBF7EE', [0.9, 0, 0]);
  }
  function flowerBox(B, x, y, z, w) {
    B.add(G.geo.box(), G.M(x, y + 0.04, z, 0, 0, 0, w, 0.08, 0.12), '#B5603E', MP.stone);
    const r = rnd(Math.round(x * 97 + 13));
    for (let i = 0; i < Math.round(w / 0.05); i++) {
      const fx = x - w / 2 + 0.03 + r() * (w - 0.06);
      B.add(G.geo.sph(8), G.M(fx, y + 0.1 + r() * 0.03, z + (r() - 0.5) * 0.06, 0, 0, 0, 0.05, 0.045, 0.05), i % 4 ? '#4F7E45' : '#3F6B3A', [0.8, 0, 0]);
      if (r() < 0.6) B.add(G.geo.sph(6), G.M(fx + 0.01, y + 0.13 + r() * 0.03, z + (r() - 0.5) * 0.05, 0, 0, 0, 0.018, 0.018, 0.018), ['#8E6BB3', '#C7506B', '#F2EEE6'][(r() * 3) | 0], [0.7, 0, 0]);
    }
  }
  function framedPortrait(B, x, y, z, w, h, bg, coat) {
    // an oil portrait: gilt frame, dark ground, a dark coat and a pale face (just enough to read as a painting)
    B.add(G.geo.box(), G.M(x, y, z, 0, 0, 0, w + 0.09, h + 0.09, 0.035), '#B8913F', MP.gold);
    B.add(G.geo.box(), G.M(x, y, z + 0.014, 0, 0, 0, w, h, 0.02), bg, MP.matte);
    B.add(G.geo.sph(12), G.M(x, y - h * 0.32, z + 0.026, 0, 0, 0, w * 0.75, h * 0.42, 0.004), coat, MP.matte);
    B.add(G.geo.sph(12), G.M(x, y + h * 0.1, z + 0.028, 0, 0, 0, w * 0.26, h * 0.3, 0.004), '#D8B89A', MP.matte);
  }
  function buildShell(loc, C, scene) {
    const B = new G.Builder(), E = new G.Builder(); // E: emissive bits (lamp shades, windows)
    const back = -1.25;
    // floor
    if (loc === 'terrace') {
      for (let i = -6; i < 6; i++) for (let j = -4; j < 4; j++) B.add(G.geo.box(), G.M(i * 0.36 + 0.18, -0.01, j * 0.36 + 0.18, 0, 0, 0, 0.35, 0.02, 0.35), ((i + j) & 1) ? '#C98F6A' : '#BF8460', MP.tile);
    } else {
      B.add(G.geo.box(), G.M(0, -0.02, 0, 0, 0, 0, 5, 0.04, 4), C.floor, [0.4, 0, 6]);
    }
    // rug
    if (loc !== 'terrace') {
      B.add(new T.CylinderGeometry(0.95, 0.95, 0.012, 56), G.M(0, 0.006, 0.02), C.rug, MP.velvet);
      B.add(new T.TorusGeometry(0.88, 0.012, 4, 64), G.M(0, 0.012, 0.02, Math.PI / 2, 0, 0, 1, 1, 0.4), C.rugB, MP.fabric);
    }
    if (loc === 'club') {
      B.add(G.geo.box(), G.M(0, 1.25, back, 0, 0, 0, 5, 2.5, 0.04), C.wall, MP.velvet);
      wallPanels(B, back + 0.02, -2.5, 2.5, 0.78, C.wains, MP.wood);
      bookshelf(B, -1.15, back + 0.17, 0.78, 1.7, '#4A2E1E', 11);
      bookshelf(B, 1.15, back + 0.17, 0.78, 1.7, '#4A2E1E', 29);
      frameArt(B, 0, 1.3, back + 0.03, 0.62, 0.42, ['#C9B48A', '#2C4A63', '#4F6B3A']);
      sconce(B, E, -0.55, 1.18, back + 0.02); sconce(B, E, 0.55, 1.18, back + 0.02);
      cornice(B, back, 2.12, -2.5, 2.5, '#4A2E1E');
      B.add(G.geo.box(), G.M(0, 0.8, back + 0.042, 0, 0, 0, 5, 0.008, 0.012), '#C9A24E', MP.gold);     // gilt chair rail
      floorLamp(B, E, -1.68, -0.62);
      sideTable(B, 1.25, -0.2, '#3E2618', loc);
      // side wall (left) for depth
      B.add(G.geo.box(), G.M(-2.1, 1.25, 0, 0, 0, 0, 0.04, 2.5, 3), G.mul(C.wall, 0.8), MP.velvet);
      // leather armchair silhouette at the back right
      B.add(G.geo.sph(14), G.M(1.55, 0.25, -0.55, 0, -0.5, 0, 0.55, 0.32, 0.5), '#5A2A22', MP.leather);
      B.add(G.geo.sph(14), G.M(1.62, 0.5, -0.72, 0, -0.5, 0, 0.55, 0.55, 0.2), '#5A2A22', MP.leather);
    } else if (loc === 'restaurant') {
      B.add(G.geo.box(), G.M(0, 1.25, back, 0, 0, 0, 5, 2.5, 0.04), C.wall, MP.plaster);
      B.add(G.geo.box(), G.M(0, 0.4, back + 0.02, 0, 0, 0, 5, 0.8, 0.03), C.wains, MP.plaster);
      B.add(G.geo.box(), G.M(0, 0.81, back + 0.04, 0, 0, 0, 5, 0.03, 0.05), '#EFE5D3', MP.plaster);
      cornice(B, back, 2.14, -2.5, 2.5, '#EFE5D3');
      [-1.0, 1.0].forEach((x, i) => { curtain(B, x - 0.5, back, 0.22, 1.55, '#6B1F2A', 5 + i); curtain(B, x + 0.5, back, 0.22, 1.55, '#6B1F2A', 9 + i); });
      // arched windows with warm evening light
      [-1.0, 1.0].forEach((x) => {
        B.add(G.geo.arch(), G.M(x, 1.25, back + 0.03, 0, 0, 0, 0.74, 1.12, 0.06), '#EFE5D3', MP.plaster);
        E.add(G.geo.arch(), G.M(x, 1.25, back + 0.06, 0, 0, 0, 0.62, 1.0, 0.02), '#F2B76A', [1, 0, 0]);
        B.add(G.geo.box(), G.M(x, 1.25, back + 0.075, 0, 0, 0, 0.025, 1.0, 0.02), '#3B2A22', MP.wood);
        B.add(G.geo.box(), G.M(x, 1.25, back + 0.075, 0, 0, 0, 0.62, 0.025, 0.02), '#3B2A22', MP.wood);
        B.add(G.geo.box(), G.M(x, 0.72, back + 0.1, 0, 0, 0, 0.8, 0.04, 0.14), '#EFE5D3', MP.stone);
      });
      // wine wall in the centre
      B.add(G.geo.box(), G.M(0, 1.15, back + 0.08, 0, 0, 0, 0.7, 0.9, 0.14), '#4A2E1E', MP.wood);
      for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) B.add(G.geo.cyl(8), G.M(-0.24 + i * 0.12, 0.8 + j * 0.2 + 0.06, back + 0.15, Math.PI / 2, 0, 0, 0.045, 0.12, 0.045), (i + j) % 3 ? '#2E4A2E' : '#4A1424', MP.glass);
      // pendant lamp above the table
      B.add(G.geo.cyl(6), G.M(0, 1.6, -0.05, 0, 0, 0, 0.006, 0.6, 0.006), '#1F1A17', MP.matte);
      E.add(new T.CylinderGeometry(0.07, 0.16, 0.12, 20, 1, true), G.M(0, 1.26, -0.05), '#F7D7A0', [1, 0, 0]);
      plant(B, -1.7, -0.6, 1.4, '#8A5A3A'); plant(B, 1.75, -0.5, 1.2, '#8A5A3A');
    } else if (loc === 'terrace') {
      // stone balustrade, sea and islands beyond
      const bz = -1.0;
      B.add(G.geo.box(), G.M(0, 0.06, bz, 0, 0, 0, 6, 0.12, 0.22), '#E8DDCB', MP.stone);
      B.add(G.geo.box(), G.M(0, 0.6, bz, 0, 0, 0, 6, 0.07, 0.24), '#EFE6D6', MP.stone);
      for (let i = -14; i <= 14; i++) {
        const x = i * 0.2;
        B.add(new T.CylinderGeometry(0.035, 0.05, 0.22, 10), G.M(x, 0.24, bz), '#E8DDCB', MP.stone);
        B.add(new T.CylinderGeometry(0.05, 0.03, 0.22, 10), G.M(x, 0.45, bz), '#E8DDCB', MP.stone);
      }
      [-1.6, 1.6].forEach((x) => B.add(G.geo.box(), G.M(x, 0.33, bz, 0, 0, 0, 0.2, 0.62, 0.26), '#EFE6D6', MP.stone));
      lemonTree(B, -1.35, -0.55); lemonTree(B, 1.4, -0.6);
      [-1.0, -0.4, 0.4, 1.0].forEach((x) => flowerBox(B, x, 0.635, bz, 0.42));
      const sea = new T.Mesh(new T.PlaneGeometry(80, 40), G.mat.water); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.6, -21); scene.add(sea);
      const isl = new G.Builder();
      [[-6, -14, 3.2, 0.9], [4, -18, 4.5, 1.4], [11, -12, 2.2, 0.6]].forEach(([x, z, w, h]) => isl.add(G.geo.hemi(16), G.M(x, -0.6, z, 0, 0, 0, w, h * 2, w * 0.5), '#8EA3A6', [0.95, 0, 0]));
      sailboat(isl, -3.2, -9, 1.0); sailboat(isl, 2.4, -12, 0.8, '#F4E6D0'); sailboat(isl, 6.5, -7.5, 0.7);
      const im = isl.mesh(); im.castShadow = im.receiveShadow = false; scene.add(im);
      scene.background = G.canvasTex(4, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#6E9DB8'); gr.addColorStop(0.45, '#E9C79E'); gr.addColorStop(0.6, '#F4D7AE'); gr.addColorStop(1, '#F4D7AE'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    } else { // office
      B.add(G.geo.box(), G.M(0, 1.25, back, 0, 0, 0, 5, 2.5, 0.04), C.wall, MP.wood);
      wallPanels(B, back + 0.02, -2.5, 2.5, 0.85, '#2B3E57', MP.wood);
      // large window with a dusk skyline
      B.add(G.geo.box(), G.M(0, 1.38, back + 0.03, 0, 0, 0, 1.5, 0.95, 0.05), '#3B2A22', MP.wood);
      E.add(G.geo.box(), G.M(0, 1.38, back + 0.05, 0, 0, 0, 1.4, 0.86, 0.01), '#E4A86E', [1, 0, 0]);
      const r = rnd(3);
      for (let i = 0; i < 12; i++) {
        const w = 0.07 + r() * 0.08, h = 0.12 + r() * 0.4, x = -0.66 + i * 0.12;
        B.add(G.geo.box(), G.M(x, 0.95 + h / 2, back + 0.058, 0, 0, 0, w, h, 0.004), '#2A2F3F', MP.matte);
        for (let k = 0; k < 4; k++) if (r() < 0.5) E.add(G.geo.box(), G.M(x + (r() - 0.5) * w * 0.6, 0.97 + r() * h * 0.9, back + 0.061, 0, 0, 0, 0.008, 0.012, 0.002), '#FFD58A', [1, 0, 0]);
      }
      for (let i = 1; i < 4; i++) B.add(G.geo.box(), G.M(-0.7 + i * 0.35, 1.38, back + 0.065, 0, 0, 0, 0.025, 0.86, 0.02), '#3B2A22', MP.wood);
      B.add(G.geo.box(), G.M(0, 1.38, back + 0.065, 0, 0, 0, 1.4, 0.025, 0.02), '#3B2A22', MP.wood);
      curtain(B, -0.92, back, 0.24, 1.25, '#1F2C40', 21); curtain(B, 0.92, back, 0.24, 1.25, '#1F2C40', 23);
      cornice(B, back, 2.14, -2.5, 2.5, '#2B3E57');
      framedPortrait(B, 1.55, 1.42, back + 0.03, 0.42, 0.54, '#2A2420', '#1B1B22');
      bookshelf(B, -1.4, back + 0.17, 0.7, 1.8, '#3B2418', 47);
      // globe on a stand
      B.add(G.geo.cyl(10), G.M(1.25, 0.25, -0.75, 0, 0, 0, 0.03, 0.5, 0.03), '#3B2418', MP.lacquer);
      B.add(G.geo.sph(24), G.M(1.25, 0.62, -0.75, 0.4, 0, 0.3, 0.3, 0.3, 0.3), '#C9B48A', [0.4, 0, 0]);
      B.add(new T.TorusGeometry(0.165, 0.006, 6, 40), G.M(1.25, 0.62, -0.75, 0, 0.3, 0.4), '#C9A24E', MP.brass);
      plant(B, 1.75, -0.95, 1.3, '#2B3038');
    }
    const mesh = B.mesh(); scene.add(mesh);
    let em = null;
    if (E.vc) { em = new T.Mesh(E.build(), new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false })); scene.add(em); }
    return { mesh, em };
  }

  /* ---------------- room ---------------- */
  R3.create = function (canvas, session) {
    T = T || window.THREE;
    const host = canvas.parentElement;
    const loc = LOOK[session.location] ? session.location : 'club';
    const C = LOOK[loc];
    const scene = new T.Scene(); G.useEnv(scene);
    scene.background = new T.Color(C.bg);
    const warm = loc === 'terrace' ? 0xffc890 : C.key;
    const lt = G.lights(scene, {
      key: loc === 'terrace' ? 2.5 : 2.2, keyPos: loc === 'terrace' ? [2.2, 2.4, 1.6] : [1.4, 2.8, 2.2], keyColor: warm,
      hemi: loc === 'terrace' ? 1.0 : 0.6, sky: loc === 'terrace' ? 0xdfe9f2 : 0xf1e6d4, ground: 0x3a2c22,
      rim: loc === 'terrace' ? 1.4 : 1.6, rimPos: [-1.8, 2.2, -2.2], rimColor: loc === 'terrace' ? 0xffd2a0 : 0xcfdcff,
      shadowBox: 1.3, bias: -0.0005, normalBias: 0.015
    });
    void lt;
    if (loc !== 'terrace') {
      // warm practical light from the lamp / pendant / sconces (no shadows: cheap)
      const pl = new T.PointLight(0xffc98a, loc === 'restaurant' ? 1.6 : 1.1, 3.2, 1.6);
      pl.position.set(0, loc === 'restaurant' ? 1.15 : 0.62, loc === 'restaurant' ? -0.05 : -0.2); scene.add(pl);
    }
    // soft frontal fill for the faces (no shadows: no extra shadow pass), warm in the evening rooms
    const fill = new T.DirectionalLight(loc === 'terrace' ? 0xfff4e8 : 0xffeedd, loc === 'terrace' ? 0.3 : 0.42);
    fill.position.set(0.3, 1.1, 3); scene.add(fill);
    buildShell(loc, C, scene);
    const B = new G.Builder();
    table(B, C, loc); tableProps(B, loc);
    const seats = [
      { x: -SEAT_R * Math.cos(SEAT_A), z: -SEAT_R * Math.sin(SEAT_A), ry: Math.atan2(Math.cos(SEAT_A), Math.sin(SEAT_A)) },
      { x: SEAT_R * Math.cos(SEAT_A), z: -SEAT_R * Math.sin(SEAT_A), ry: -Math.atan2(Math.cos(SEAT_A), Math.sin(SEAT_A)) }
    ];
    // chairs are separate meshes: they slide back when someone stands up
    seats.forEach((s) => { const cb = new G.Builder(); chair(cb, 0, 0, 0, C); const cm = cb.mesh(); cm.position.set(s.x, 0, s.z); cm.rotation.y = s.ry; scene.add(cm); s.chair = cm; });
    const furn = B.mesh(); scene.add(furn);
    if (loc === 'club' || loc === 'office') {
      // green glass banker's lamp shade: half cylinder lying along X, open side down
      const shade = new T.Mesh(new T.CylinderGeometry(0.045, 0.045, 0.15, 24, 1, true, 0, Math.PI), new T.MeshStandardMaterial({ color: 0x1E6B4A, roughness: 0.15, metalness: 0.2, emissive: 0x1E6B4A, emissiveIntensity: 0.4, side: T.DoubleSide }));
      shade.rotation.z = Math.PI / 2; shade.position.set(0, TABLE_H + 0.135, -0.2); scene.add(shade);
    }
    const cam = new T.PerspectiveCamera(30, 1.6, 0.05, 60);
    const self = { session, lean: 0, npcLean: 0, t: 0, destroyed: false, me: null, npc: null, ready: false, mode: 'none' };
    const view = { host, before: canvas, scene, camera: cam, dynamicShadows: true, clear: [0, 1] };
    const spin = document.createElement('div'); spin.className = 'g3-busy on'; spin.innerHTML = '<i></i><span>' + (L.t ? L.t('charLoading') : 'Loading…') + '</span>';
    host.appendChild(spin);
    host.classList.add('g3-host');
    const ctx2 = canvas.getContext('2d'); ctx2.clearRect(0, 0, canvas.width, canvas.height);

    const meApp = Object.assign({}, L.S.char), npcApp = session.npc.app;
    // Alpha 2.1: the Codex models at real-world proportions against this furniture (seat 0.257 ≈ 45 cm, table 0.375 ≈ 75 cm → ×0.56)
    const CS = 0.56, SEAT_Y = 0.257, BACK = 0.02;
    const seatCfg = { seatY: SEAT_Y, tableY: TABLE_H, tableDist: SEAT_R - TABLE_R - BACK, scale: CS };
    const V3 = T.Vector3;
    const ease = (x) => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
    const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
    // seated position: the hips pushed slightly back into the chair; facing direction of each seat
    seats.forEach((s) => {
      s.fwd = new V3(Math.sin(s.ry), 0, Math.cos(s.ry));
      s.sitP = new V3(s.x - s.fwd.x * BACK, 0, s.z - s.fwd.z * BACK);
    });
    const actors = [{ inst: null, seat: seats[0], q: [], cur: null, look: new V3() }, { inst: null, seat: seats[1], q: [], cur: null, look: new V3() }];
    const headOf = (inst, s) => new V3(s.x, inst && inst.anim ? (inst.headY() - inst.anim.drop) * CS + 0.02 : 0.62, s.z);
    function ready() {
      self.ready = true; spin.classList.remove('on');
      setTimeout(() => spin.remove(), 400);
    }
    function startSdf() {               // emergency fallback: the Alpha 2.0 SDF characters
      if (self.destroyed || !A) { spin.classList.remove('on'); return; }
      self.mode = 'sdf';
      const headY = 0.76;
      const seatSdf = (inst, s) => { inst.group.position.set(s.x, 0, s.z); inst.group.rotation.y = s.ry; inst.pose(1); inst.setSit(true); scene.add(inst.group); };
      A.prepare(meApp, () => A.prepare(npcApp, () => {
        if (self.destroyed) return;
        self.me = A.create(meApp, { lod: 'medium' }); self.npc = A.create(npcApp, { lod: 'medium' });
        seatSdf(self.me, seats[0]); seatSdf(self.npc, seats[1]);
        self.me.lookAt(new V3(seats[1].x, headY, seats[1].z));
        self.npc.lookAt(new V3(seats[0].x, headY, seats[0].z));
        ready();
      }, 'medium'), 'medium');
    }
    function startChars() {
      self.mode = 'glb';
      const me = self.me = L.Chars.create(meApp, { scale: CS }), npc = self.npc = L.Chars.create(npcApp, { scale: CS });
      actors[0].inst = me; actors[1].inst = npc;
      [[me, seats[0]], [npc, seats[1]]].forEach(([inst, s]) => {
        inst.group.position.copy(s.sitP); inst.group.rotation.y = s.ry;
        inst.setSeat(seatCfg); inst.pose(1); scene.add(inst.group);
      });
      Promise.all([me.ready, npc.ready]).then(() => {
        if (self.destroyed) return;
        me.lookAt(headOf(npc, seats[1])); npc.lookAt(headOf(me, seats[0]));
        ready();
        // opening: the host greets first, the player answers
        later(0.5, () => self.npc && self.npc.play('greet'));
        later(1.3, () => self.me && self.me.play('greet'));
      }).catch((e) => {
        if (self.destroyed) return;
        console.warn('[Room3D] character models unavailable, SDF fallback', e);
        [me, npc].forEach((i) => { scene.remove(i.group); i.dispose(); });
        self.me = self.npc = null; actors[0].inst = actors[1].inst = null;
        startSdf();
      });
    }
    if (L.Chars && !L.Chars.failed) startChars(); else startSdf();

    /* ---- choreography (visual only; nothing here touches the negotiation) ----
       stand up: the chair is pushed back while the body rises over planted feet; walk: procedural steps to a spot behind
       the table; handshake: both right palms meet at one shared contact point, a short pump, release, a small bow. */
    const D_GROUP = 0.1, D_CHAIR = 0.24, WALK_V = 0.3, WALK_A = 0.9;
    const yawTo = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
    function runActors(dt) {
      for (let i = 0; i < 2; i++) {
        const a = actors[i];
        if (!a.inst || !a.inst.anim) continue;
        if (!a.cur && a.q.length) { a.cur = a.q.shift(); a.cur.t = 0; if (a.cur.start) a.cur.start(a); }
        if (a.cur) { a.cur.t += dt; if (a.cur.update(a, dt)) a.cur = null; }
      }
    }
    function standUp() {
      return {
        start(a) { a.inst.setSit(false); a.g0 = a.inst.group.position.clone(); a.c0 = a.seat.chair.position.clone(); a.rebased = false; a.standing = true; },
        update(a) {
          const t = this.t, f = a.seat.fwd, an = a.inst.anim;
          const e1 = ease(t / 0.55), e2 = ease((t - 0.25) / 0.85);
          a.inst.group.position.copy(a.g0).addScaledVector(f, -D_GROUP * e1);
          a.seat.chair.position.copy(a.c0).addScaledVector(f, -(D_GROUP * e1 + (D_CHAIR - D_GROUP) * e2));
          if (an.sitK <= 0 && !a.rebased) { const F = an.rebase(); a.g0.addScaledVector(f, F * CS); a.inst.group.position.addScaledVector(f, F * CS); a.rebased = true; }
          return a.rebased && t > 1.15;
        }
      };
    }
    function wait(sec) { return { update() { return this.t >= sec; } }; }
    function call(fn) { return { update(a) { fn(a); return true; } }; }
    /** walk through `pts` (world XZ), then turn to `faceYaw`; `keep`: short step keeping the face toward `faceYaw` (a step back) */
    function walkTo(pts, faceYaw, keep) {
      return {
        start(a) { this.pts = typeof pts === 'function' ? pts(a) : pts; this.i = 0; this.v = 0; a.inst.anim.locomote(true); a.arrived = false; },
        update(a, dt) {
          const g = a.inst.group, p = g.position, pts = this.pts;
          let rem = 0;
          for (let k = this.i; k < pts.length; k++) rem += k === this.i ? Math.hypot(pts[k].x - p.x, pts[k].z - p.z) : Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z);
          const vt = Math.min(WALK_V, Math.sqrt(2 * WALK_A * Math.max(0, rem - 0.005)));
          this.v += clamp(vt - this.v, -WALK_A * dt * 1.5, WALK_A * dt);
          let step = this.v * dt;
          let heading = g.rotation.y;
          while (step > 0 && this.i < pts.length) {
            const tx = pts[this.i].x - p.x, tz = pts[this.i].z - p.z, d = Math.hypot(tx, tz);
            if (d > 1e-4) heading = Math.atan2(tx, tz);
            if (d <= step) { p.x = pts[this.i].x; p.z = pts[this.i].z; step -= d; this.i++; }
            else { p.x += tx / d * step; p.z += tz / d * step; step = 0; }
          }
          const moving = this.i < pts.length && rem > 0.01;
          const want = moving && !keep ? heading : faceYaw;
          g.rotation.y += clamp(yawTo(g.rotation.y, want), -2.6 * dt, 2.6 * dt) * (moving ? 1 : 0.9);
          if (!moving && Math.abs(yawTo(g.rotation.y, faceYaw)) < 0.03) { g.rotation.y = faceYaw; a.inst.anim.locomote(false); a.arrived = true; return true; }
          return false;
        }
      };
    }
    // handshake geometry from both rigs: contact height both arms reach comfortably, right shoulders face each other
    function meetingPlan() {
      const r = actors.map((a) => {
        const an = a.inst.anim, L2 = (an.upperLen + an.foreLen) * CS, sy = an.shoulderY * CS, sx = an.shoulderX * CS;
        return { L2, sy, sx, ideal: sy - 0.5 * L2, palm: an.palmOff * CS, torso: (an.shoulderY - an.hipY) * CS };
      });
      const yc = (r[0].ideal + r[1].ideal) / 2, zc = -0.55;
      // a nearly straight arm (stylised short arms: a bent one brings the big heads together), plus the small lean into it
      const reachOf = (q) => Math.sqrt(Math.max(0.0004, Math.pow(0.93 * q.L2, 2) - Math.pow(q.sy - yc, 2))) + q.palm * 0.8 + 0.07 * q.torso;
      // actor 0 stands on the left facing +X (its right hand toward the camera side), actor 1 on the right facing -X
      const P0 = new V3(-reachOf(r[0]), 0, zc - r[0].sx), P1 = new V3(reachOf(r[1]), 0, zc + r[1].sx);
      return { C: new V3(0, yc, zc), P: [P0, P1], yaw: [Math.PI / 2, -Math.PI / 2] };
    }
    function pathFor(a, goal) {
      // out from the chair toward the table's back corner, then to the meeting spot (keeps clear of chair and table)
      const p = a.inst.group.position, mid = new V3((p.x + goal.x) / 2, 0, (p.z + goal.z) / 2);
      const r = Math.hypot(mid.x, mid.z), need = TABLE_R + 0.13;
      if (r < need) mid.multiplyScalar(need / Math.max(0.01, r));
      return [mid, goal];
    }
    let hs = null;                       // shared handshake state
    function startHandshake(plan) {
      hs = { t: 0, plan, P: new V3(), done: false };
    }
    function runHandshake(dt) {
      if (!hs || hs.done) return;
      hs.t += dt;
      const t = hs.t, C = hs.plan.C;
      // reach (0 → 0.55 s), contact and a short pump (0.75 → 1.85 s), hold, release (2.25 s), bow (2.5 s)
      const env = ease((t - 0.75) / 0.15) * ease((1.85 - t) / 0.2);
      hs.P.copy(C); hs.P.y += Math.sin((t - 0.75) * Math.PI * 2 * 2.1) * 0.012 * env;
      for (let i = 0; i < 2; i++) {             // every frame: plain loop, no closures
        const a = actors[i], other = actors[1 - i];
        if (t < 2.25) a.inst.anim.reach(hs.P, _dir.subVectors(other.inst.group.position, a.inst.group.position).normalize());
        else a.inst.anim.reach(null);
      }
      // after letting go each takes a small step back (the heads would meet in the bow otherwise), then a small bow
      if (t >= 2.35 && !hs.back) {
        hs.back = true;
        actors.forEach((a, i) => {
          const g = a.inst.group, o = actors[1 - i].inst.group.position;
          const d = _dir.subVectors(g.position, o); d.y = 0; d.normalize();
          a.q.push(walkTo([g.position.clone().addScaledVector(d, 0.085)], g.rotation.y, true));
        });
      }
      if (t >= 3.2 && !hs.bowed) { hs.bowed = true; actors.forEach((a) => { a.inst.play('bow'); a.inst.setExpr('smile', 3.5); }); }
      if (t > 5) hs.done = true;
    }
    const _dir = new V3();
    function successChoreo() {
      if (self.mode !== 'glb' || !self.me || !self.npc) return;
      const plan = meetingPlan();
      actors.forEach((a, i) => {
        a.q.push(wait(i ? 4.25 : 4.0), standUp(), walkTo((b) => pathFor(b, plan.P[i]), plan.yaw[i]));
      });
      st.meetPlan = plan;
    }
    function standOnly(i) { const a = actors[i]; if (self.mode === 'glb' && a.inst && !a.standing) a.q.push(standUp()); }

    // ---- reactions: read-only view of the session (analysis, log, status). Nothing here feeds back into the negotiation. ----
    const st = { lastEntry: session.log[session.log.length - 1] || null, anLen: session.analysis.length, status: session.status, signT: 0, camFocus: 0, meetPlan: null };
    const timers = [];
    function later(t, fn) { timers.push({ t, fn }); }
    function cardCat(a) { const c = a && L.D.CARDS && L.D.CARDS[a.id]; return c ? c.cat : null; }
    /** the counterpart's reaction to a played card: its category and how well it landed (short, never blocking) */
    function npcReact(a) {
      const n = self.npc;
      if (!n || !a) return;
      const cat = cardCat(a);
      if (a.sc < -1) { n.play('displeased'); n.setExpr('displeased', 2.6); }           // restrained displeasure
      else if (a.sc >= 5) { n.play('yes'); n.setExpr('interest', 2.6); }               // an interesting move: slight smile, interest
      else if (cat === 'analytic') { n.play('think'); n.setExpr('thinking', 2.8); }    // weighs the numbers
      else if (cat === 'diplomatic') { n.play('yes'); n.setExpr('calm', 2.2); }        // calm nod
      else if (a.sc < 1) { n.play('think'); n.setExpr('distrust', 2.4); }
      else { n.play('think'); n.setExpr('thinking', 2.4); }
    }
    function moodGesture() {
      const s = self.session, n = self.npc; if (!n) return;
      if (s.mood === 'happy') { n.play('yes'); n.setExpr('interest', 2.5); }
      else if (s.mood === 'annoyed') { n.play('displeased'); n.setExpr('displeased', 2.8); }
      else if (s.mood === 'think') { n.play('think'); n.setExpr('thinking', 2.4); }
    }
    function follow(dt) {
      const s = self.session;
      for (let i = timers.length - 1; i >= 0; i--) { timers[i].t -= dt; if (timers[i].t <= 0) { const f = timers[i].fn; timers.splice(i, 1); try { f(); } catch (e) { console.error(e); } } }
      self.lean = 0; self.npcLean = 0;          // the UI's 2D-era cues: everything is derived from the session below
      const anNew = s.analysis.length !== st.anLen ? s.analysis[s.analysis.length - 1] : null;
      st.anLen = s.analysis.length;
      const last = s.log[s.log.length - 1] || null;
      if (last !== st.lastEntry) {                 // (the log is capped, so new entries are found by identity, not by length)
        const from = s.log.lastIndexOf(st.lastEntry) + 1, fresh = s.log.slice(from);
        st.lastEntry = last;
        const meOffer = fresh.some((e) => e.who === 'me' && e.kind === 'offer');
        if (anNew && anNew.id !== '_offer') {                 // a card: the player explains, the counterpart reacts to it
          if (self.me) self.me.play('speak');
          const a = anNew; later(0.6, () => npcReact(a));
        } else if (anNew) {                                    // rejected offer: an insult shows more than a lowball
          const insult = anNew.notes && anNew.notes.some((nt) => nt.k === 'an_insult');
          later(0.6, () => { if (self.npc) { self.npc.play(insult ? 'displeased' : 'no'); self.npc.setExpr(insult ? 'displeased' : 'distrust', 2.6); } });
        } else if (last && last.who === 'npc' && last.kind === 'counter') {
          // counter-offer: talks it through with business gestures
          if (self.npc) later(0.4, () => { if (self.npc) { self.npc.play('speak'); self.npc.setExpr('calm', 2.4); } });
          if (self.me) later(0.5, () => self.me && self.me.setExpr('thinking', 2.2));
        } else if (last && last.who === 'npc' && last.kind !== 'agree') {
          later(meOffer ? 0.5 : 0, moodGesture);
        } else if (last && last.who === 'me' && self.me) self.me.play('speak');
        if (meOffer && self.me && !(anNew && anNew.id !== '_offer')) self.me.play('speak');   // the player names the price
      }
      if (s.status !== st.status) {
        st.status = s.status;
        if (s.status === 'agreed' && self.npc) { self.npc.play('yes'); self.npc.setExpr('smile', 4); if (self.me) self.me.setExpr('smile', 3); }
        if (s.status === 'done') {
          const good = s.outcome === 'success' || s.outcome === 'compromise';
          if (good) {
            st.signT = 0.01;
            if (self.me) { self.me.play('sign'); self.me.setMood('calm'); }
            if (self.npc) self.npc.setMood('calm');
            successChoreo();
          } else if (s.outcome === 'fail') {
            if (self.npc) { self.npc.play('displeased'); self.npc.setExpr('displeased', 5); self.npc.setMood('distrust'); }
            if (self.me) self.me.setExpr('thinking', 3);
            if (s.why === 'ex_walkout') later(1.1, () => standOnly(1));
          } else if (s.outcome === 'exit') {
            standOnly(0);
            if (self.npc) { self.npc.setExpr('distrust', 3); }
          } else if (s.outcome === 'deferred' && self.npc) { self.npc.play('think'); self.npc.setExpr('thinking', 3); }
        }
      }
      if (st.signT > 0) {
        st.signT += dt;
        if (st.signT > 1.4 && st.signT - dt <= 1.4 && self.npc) self.npc.play('sign');
      }
      if (self.mode !== 'glb') return;
      runActors(dt);
      // both at the meeting spot: the handshake
      if (st.meetPlan && !hs && actors[0].arrived && actors[1].arrived) startHandshake(st.meetPlan);
      runHandshake(dt);
      // eyes on the partner, live (the spot changes while they stand and walk)
      for (let i = 0; i < 2; i++) {
        const a = actors[i], o = actors[1 - i];
        if (!a.inst || !a.inst.anim || !o.inst || !o.inst.anim) continue;
        const hb = o.inst.anim.B[o.inst.anim.n('Head')];
        if (hb) { hb.getWorldPosition(a.look); a.look.y += 0.05; a.inst.anim.look = a.look; }
      }
      // gentle camera move toward the handshake once they stand
      const want = st.meetPlan && (actors[0].standing || actors[1].standing) ? 1 : 0;
      st.camFocus += (want - st.camFocus) * (1 - Math.exp(-dt / 1.4));
    }

    view.update = function (dt, w, h) {
      self.t += dt;
      follow(dt);
      if (self.me) self.me.update(dt);
      if (self.npc) self.npc.update(dt);
      // frame both guests and the table; portrait screens get a little more height
      cam.aspect = w / h;
      const tanV = Math.tan((cam.fov * Math.PI / 180) / 2);
      const needW = 1.85, needH = 1.06;
      let d = Math.max((needH / 2) / tanV, (needW / 2) / (tanV * cam.aspect));
      // a short settling move on entry (2.4 s) and a slow push toward the handshake at the end
      const intro = 1 + 0.07 * (1 - ease(self.t / 2.4));
      const f = st.camFocus;
      d *= intro * (1 - 0.1 * f);
      const sway = Math.sin(self.t * 0.25) * 0.04 * (1 - f);
      cam.position.set(sway, 0.7 + d * 0.12, d - 0.14 - 0.12 * f);
      cam.lookAt(0, 0.66 - 0.06 * f, -0.14 - 0.24 * f);
      cam.updateProjectionMatrix();
    };
    self.resize = function () { /* the engine sizes the shared canvas to the host every frame */ };
    self.render = function (dt) { if (!self.destroyed) G.draw(view, isFinite(dt) ? Math.min(dt, 0.1) : 0); };
    self.destroy = function () {
      self.destroyed = true;
      G.release(host);
      if (spin.parentNode) spin.remove();
      if (self.me) self.me.dispose();
      if (self.npc) self.npc.dispose();
      if (scene.background && scene.background.isTexture) scene.background.dispose();
      G.dispose(scene);
    };
    return self;
  };
  return R3;
})();

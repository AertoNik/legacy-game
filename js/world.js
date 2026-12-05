/* LEGACY — WorldRenderer: procedural isometric 2.5D city diorama on Canvas 2D */
'use strict';
L.World = (function () {
  const U = L.util;
  const HW = 48, HH = 24, FH = 22; // half tile width/height, floor height (world units)
  const N = 12;
  const W = {};

  function P(gx, gy, z) { return { x: (gx - gy) * HW, y: (gx + gy) * HH - (z || 0) }; }
  W.P = P;

  /* ---------------- City layout ---------------- */
  const ROADS = [3, 8];
  function isRoad(x, y) { return ROADS.includes(x) || ROADS.includes(y); }
  /* Alpha 3.0 city layout (cells; roads at 3 and 8; the camera looks from +x+z, so fronts face +z or +x):
     p1–p4 = the four enterprises of the player's specialization path (tier 1…4), n1–n5 = enterprises of NPCs from the
     other paths (tier ≤ 3 whose Codex footprint fits 2×2 at L.Bld.SCALE), home = residence. rot: 0 → front +Z, 90 → front +X (towards the road). */
  const SLOTS = {
    home: { gx: 5, gy: 9, w: 2, h: 2 },
    p1: { gx: 9, gy: 6, w: 2, h: 2, rot: 0 }, p2: { gx: 1, gy: 4, w: 2, h: 2, rot: 90 },
    p3: { gx: 9, gy: 1, w: 3, h: 2, rot: 0 }, p4: { gx: 0, gy: 0, w: 3, h: 3, rot: 0 },
    n1: { gx: 4, gy: 1, w: 2, h: 2, rot: 0 }, n2: { gx: 6, gy: 1, w: 2, h: 2, rot: 0 }, n3: { gx: 1, gy: 6, w: 2, h: 2, rot: 90 },
    n4: { gx: 9, gy: 4, w: 2, h: 2, rot: 0 }, n5: { gx: 1, gy: 9, w: 2, h: 2, rot: 90 }
  };
  const PLOTS = SLOTS;
  W.SLOTS = SLOTS; W.PLOTS = SLOTS;
  // generic city fabric (not enterprises): kept from Alpha 2.x where it does not overlap the Codex plots
  const DECOR = [
    { id: 'd_office', kind: 'office', gx: 4, gy: 0, w: 1, h: 1 }, { id: 'd_office2', kind: 'office', gx: 6, gy: 0, w: 1, h: 1 },
    { id: 'd_tower', kind: 'clocktower', gx: 7, gy: 0, w: 1, h: 1 }, { id: 'd_town7', kind: 'townhouse', gx: 11, gy: 4, w: 1, h: 1 },
    { id: 'd_town4', kind: 'townhouse', gx: 11, gy: 6, w: 1, h: 1 }, { id: 'd_town6', kind: 'townhouse', gx: 0, gy: 6, w: 1, h: 1 },
    { id: 'd_rest2', kind: 'shopnpc', gx: 4, gy: 9, w: 1, h: 1 }, { id: 'd_mansion', kind: 'mansion', gx: 9, gy: 9, w: 2, h: 2 },
    { id: 'd_bout2', kind: 'shopnpc', gx: 7, gy: 9, w: 1, h: 1 }
  ];
  W.DECOR = DECOR;
  /** does a Codex building fit a 2×2 NPC plot at the 3D scale? */
  W.fits2 = (type) => { const f = L.D.BUSINESS[type] && L.D.BUSINESS[type].fp; return !f || Math.max(f[0], f[1]) * ((L.Bld && L.Bld.SCALE) || 0.1) <= 2.02; };
  /** a static model for showcases (start screen, country picker): `owned` first tiers of `spec` owned + NPC plots */
  W.sampleModel = function (spec, country, owned, extra) {
    const D = L.D, P = D.PATHS[spec] || D.PATHS.entrepreneur, slots = {};
    P.chain.forEach((t, i) => { slots['p' + (i + 1)] = i < owned ? { type: t, state: 'owned', level: Math.min(5, 2 + i) } : { type: t, state: i === owned ? 'lot' : 'locked' }; });
    const others = D.PATH_ORDER.filter((k) => k !== (D.PATHS[spec] ? spec : 'entrepreneur'));
    [3, 2, 2, 1, 1].forEach((tier, i) => { const k = others[i % others.length]; let tt = tier; while (tt > 1 && !W.fits2(D.PATHS[k].chain[tt - 1])) tt--; slots['n' + (i + 1)] = { type: D.PATHS[k].chain[tt - 1], state: 'npc', level: 2 }; });
    return Object.assign({ country, spec, residence: 4, car: 'car3', slots, ready: {} }, extra || {});
  };
  /** model (L.Biz.worldModel) → plot objects shared by the 2D and 3D renderers.
      Player plots use the enterprise id as object id (collect bubbles, management panel); NPC plots use the slot id. */
  W.slotObjects = function (m) {
    const out = [];
    Object.keys(SLOTS).forEach((sid) => {
      const p = SLOTS[sid];
      if (sid === 'home') { out.push({ id: 'home', kind: 'home', gx: p.gx, gy: p.gy, w: p.w, h: p.h, tier: m.residence, car: m.car, state: 'home' }); return; }
      const sl = (m.slots || {})[sid]; if (!sl) return;
      out.push({ id: sl.state === 'npc' ? sid : sl.type, slot: sid, kind: sl.type, gx: p.gx, gy: p.gy, w: p.w, h: p.h, rot: p.rot || 0, state: sl.state, level: sl.level || 1, npcBiz: sl.bizId || null, owner: sl.owner || null, stake: sl.stake || 0, ok: !!sl.ok });
    });
    return out;
  };
  const TREES = [[0, 4], [0, 5], [0, 7], [1, 11], [2, 11], [0, 11], [4, 11], [5, 11], [6, 11], [7, 11], [7, 10], [9, 11], [10, 11], [11, 11], [11, 9], [11, 10], [11, 0], [10, 0], [9, 0], [8.5, 0.2], [5, 0], [11, 5], [11, 7], [0, 9], [0, 10], [4, 10]];
  const LAMPS = [[3.15, 2.2], [3.15, 6.2], [3.15, 10.2], [7.8, 3.15], [11, 3.15], [8.15, 6.2], [8.15, 10.2], [1.5, 7.85], [5.5, 7.85], [10.5, 7.85], [5.5, 3.15], [1, 3.15]];

  /* ---------------- low-level painters ---------------- */
  function poly(ctx, pts) { ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); ctx.closePath(); }
  function fill(ctx, pts, col, stroke, lw) { poly(ctx, pts); ctx.fillStyle = col; ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); } }
  function lerpP(a, b, u) { return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }; }
  function up(p, z) { return { x: p.x, y: p.y - z }; }
  function faceQuad(A, B, u0, u1, z0, z1) {
    const a = lerpP(A, B, u0), b = lerpP(A, B, u1);
    return [up(a, z0), up(b, z0), up(b, z1), up(a, z1)];
  }

  /** Box with tile coords (x0,y0)-(x1,y1), base z, height h. Returns face geometry. */
  function box(ctx, x0, y0, x1, y1, z, h, col, opts) {
    opts = opts || {};
    const L1 = P(x0, y1, z), B1 = P(x1, y1, z), R1 = P(x1, y0, z), T1 = P(x0, y0, z);
    const top = [up(T1, h), up(R1, h), up(B1, h), up(L1, h)];
    const left = [L1, B1, up(B1, h), up(L1, h)];
    const right = [B1, R1, up(R1, h), up(B1, h)];
    const lc = opts.leftCol || col, rc = opts.rightCol || U.shade(col, -0.2);
    const edge = opts.edge || U.shade(col, -0.45);
    if (opts.grad !== false) {
      let g = ctx.createLinearGradient(0, L1.y - h, 0, L1.y);
      g.addColorStop(0, U.shade(lc, 0.06)); g.addColorStop(1, U.shade(lc, -0.1));
      fill(ctx, left, g);
      g = ctx.createLinearGradient(0, R1.y - h, 0, B1.y);
      g.addColorStop(0, U.shade(rc, 0.02)); g.addColorStop(1, U.shade(rc, -0.14));
      fill(ctx, right, g);
    } else { fill(ctx, left, lc); fill(ctx, right, rc); }
    if (!opts.noTop) fill(ctx, top, opts.topCol || U.shade(col, 0.14));
    ctx.strokeStyle = U.rgba(edge, 0.55); ctx.lineWidth = 1;
    poly(ctx, [L1, B1, R1, up(R1, h), up(T1, h), up(L1, h)]); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(B1.x, B1.y); ctx.lineTo(B1.x, B1.y - h); ctx.strokeStyle = U.rgba('#ffffff', 0.18); ctx.stroke();
    return { L: L1, B: B1, R: R1, T: T1, h: h, z: z, top: top };
  }

  function windowsOn(ctx, A, B, floors, opts) {
    // A->B ground edge of face (already at base z), draw windows per floor
    const n = opts.cols || 2, z0 = opts.z0 || 0;
    const fh = opts.fh || FH;
    for (let f = opts.startFloor || 0; f < floors; f++) {
      for (let i = 0; i < n; i++) {
        const uw = (1 - (opts.margin || 0.18) * 2) / n;
        const u0 = (opts.margin || 0.18) + i * uw + uw * 0.18, u1 = u0 + uw * 0.64;
        const zb = z0 + f * fh + fh * 0.28, zt = z0 + f * fh + fh * (opts.tall ? 0.9 : 0.8);
        const q = faceQuad(A, B, u0, u1, zb, zt);
        if (opts.arch) {
          const m = lerpP(q[3], q[2], 0.5);
          ctx.beginPath(); ctx.moveTo(q[0].x, q[0].y); ctx.lineTo(q[1].x, q[1].y); ctx.lineTo(q[2].x, q[2].y);
          ctx.quadraticCurveTo(m.x, m.y - 6, q[3].x, q[3].y); ctx.closePath();
        } else poly(ctx, q);
        const g = ctx.createLinearGradient(q[3].x, q[3].y, q[1].x, q[1].y);
        g.addColorStop(0, opts.glass2 || '#5E8299'); g.addColorStop(1, opts.glass || '#2A4253');
        ctx.fillStyle = g; ctx.fill();
        ctx.strokeStyle = opts.frame || '#F4EDE0'; ctx.lineWidth = 1.2; ctx.stroke();
        // reflection
        ctx.beginPath(); ctx.moveTo(lerpP(q[3], q[2], 0.15).x, lerpP(q[3], q[2], 0.15).y + 1); ctx.lineTo(lerpP(q[0], q[1], 0.45).x, lerpP(q[0], q[1], 0.45).y - 1);
        ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.4; ctx.stroke();
        if (opts.shutter) {
          const sw = (u1 - u0) * 0.42;
          [faceQuad(A, B, u0 - sw, u0, zb, zt), faceQuad(A, B, u1, u1 + sw, zb, zt)].forEach((s) => fill(ctx, s, opts.shutter, U.shade(opts.shutter, -0.4), 0.6));
        }
        if (opts.sill) { const s = faceQuad(A, B, u0 - 0.02, u1 + 0.02, zb - 2, zb); fill(ctx, s, opts.frame || '#F4EDE0'); }
        if (opts.balcony && f > 0) {
          const b = faceQuad(A, B, u0 - 0.04, u1 + 0.04, zb - 2, zb + 5);
          ctx.strokeStyle = opts.balcony; ctx.lineWidth = 1.3; poly(ctx, b); ctx.stroke();
          for (let k = 1; k < 5; k++) { const p0 = lerpP(b[0], b[1], k / 5), p1 = lerpP(b[3], b[2], k / 5); ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke(); }
          if (opts.plants) { ctx.fillStyle = '#4C7A45'; const pp = lerpP(b[3], b[2], 0.2); ctx.beginPath(); ctx.arc(pp.x, pp.y - 1, 2.5, 0, Math.PI * 2); ctx.fill(); }
        }
      }
    }
  }
  function cornice(ctx, g, col) {
    // thin band at top of walls
    const z = g.h - 3;
    fill(ctx, faceQuad(g.L, g.B, -0.01, 1.01, z, g.h + 1), col);
    fill(ctx, faceQuad(g.B, g.R, -0.01, 1.01, z, g.h + 1), U.shade(col, -0.15));
  }
  function band(ctx, g, z0, z1, col) {
    fill(ctx, faceQuad(g.L, g.B, 0, 1, z0, z1), col);
    fill(ctx, faceQuad(g.B, g.R, 0, 1, z0, z1), U.shade(col, -0.15));
  }

  function roof(ctx, type, x0, y0, x1, y1, z, col, wall, opts) {
    opts = opts || {};
    const e = 0.06;
    const a0 = x0 - e, b0 = y0 - e, a1 = x1 + e, b1 = y1 + e;
    const rh = opts.rh || (type === 'mansard' ? 16 : type === 'flat' ? 0 : 20);
    if (type === 'flat') {
      const g = box(ctx, x0, y0, x1, y1, z, 4, U.shade(wall, -0.05), { topCol: U.shade(col, 0.05) });
      const inn = 0.1;
      fill(ctx, [P(x0 + inn, y0 + inn, z + 4), P(x1 - inn, y0 + inn, z + 4), P(x1 - inn, y1 - inn, z + 4), P(x0 + inn, y1 - inn, z + 4)], U.shade(col, -0.08));
      if (!opts.clean) {
        box(ctx, x0 + (x1 - x0) * 0.55, y0 + (y1 - y0) * 0.2, x0 + (x1 - x0) * 0.8, y0 + (y1 - y0) * 0.45, z + 4, 7, '#9AA1A8');
        if ((x1 - x0) > 1.2) box(ctx, x0 + 0.2, y0 + 0.25, x0 + 0.45, y0 + 0.5, z + 4, 10, '#8B6E55');
      }
      return g;
    }
    if (type === 'mansard') {
      const i = Math.min(0.2, (x1 - x0) * 0.18);
      const T = [P(a0, b0, z), P(a1, b0, z), P(a1, b1, z), P(a0, b1, z)];
      const Tt = [P(x0 + i, y0 + i, z + rh), P(x1 - i, y0 + i, z + rh), P(x1 - i, y1 - i, z + rh), P(x0 + i, y1 - i, z + rh)];
      fill(ctx, [T[0], T[1], Tt[1], Tt[0]], U.shade(col, -0.15));
      fill(ctx, [T[0], T[3], Tt[3], Tt[0]], U.shade(col, -0.05));
      fill(ctx, [T[3], T[2], Tt[2], Tt[3]], col, U.shade(col, -0.4));
      fill(ctx, [T[2], T[1], Tt[1], Tt[2]], U.shade(col, -0.2), U.shade(col, -0.4));
      fill(ctx, Tt, U.shade(col, 0.12));
      // dormers on front slope
      const nd = Math.max(1, Math.round((x1 - x0) * 1.6));
      for (let k = 0; k < nd; k++) {
        const u = (k + 0.5) / nd;
        const gp = lerpP(T[3], T[2], u), tp = lerpP(Tt[3], Tt[2], u);
        const c = lerpP(gp, tp, 0.45);
        ctx.fillStyle = '#F2ECE0'; ctx.beginPath(); ctx.moveTo(c.x - 5, c.y + 5); ctx.lineTo(c.x - 5, c.y - 3); ctx.lineTo(c.x, c.y - 7); ctx.lineTo(c.x + 5, c.y - 1); ctx.lineTo(c.x + 5, c.y + 7); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#34495A'; ctx.fillRect(c.x - 2.8, c.y - 2, 5.6, 6);
      }
      // gold/zinc ridge trim
      ctx.strokeStyle = U.rgba('#ffffff', 0.25); ctx.lineWidth = 1; poly(ctx, Tt); ctx.stroke();
      return;
    }
    // pitched roofs
    const along = (x1 - x0) >= (y1 - y0);
    const cy = (b0 + b1) / 2, cx = (a0 + a1) / 2;
    const r = along ? (b1 - b0) / 2 : (a1 - a0) / 2;
    const hip = type === 'terra';
    let R1, R2;
    if (along) { R1 = P(a0 + (hip ? r : 0), cy, z + rh); R2 = P(a1 - (hip ? r : 0), cy, z + rh); }
    else { R1 = P(cx, b0 + (hip ? r : 0), z + rh); R2 = P(cx, b1 - (hip ? r : 0), z + rh); }
    const E = { tl: P(a0, b0, z), tr: P(a1, b0, z), br: P(a1, b1, z), bl: P(a0, b1, z) };
    const dark = U.shade(col, -0.25), mid = col, lit = U.shade(col, 0.1);
    if (along) {
      fill(ctx, [E.tl, E.tr, R2, R1], dark);
      if (hip) fill(ctx, [E.tl, E.bl, R1], U.shade(col, -0.1)); else fill(ctx, [E.tl, E.bl, R1], wall);
      fill(ctx, [E.bl, E.br, R2, R1], lit, U.shade(col, -0.45), 1);
      if (hip) fill(ctx, [E.br, E.tr, R2], U.shade(col, -0.18), U.shade(col, -0.45), 1);
      else { fill(ctx, [E.br, E.tr, R2], U.shade(wall, -0.18), U.shade(wall, -0.45), 1); }
      tileLines(ctx, E.bl, E.br, R1, R2, U.shade(col, -0.3));
    } else {
      fill(ctx, [E.tl, E.bl, R2, R1], dark);
      if (hip) fill(ctx, [E.tl, E.tr, R1], U.shade(col, -0.25)); else fill(ctx, [E.tl, E.tr, R1], U.shade(wall, -0.2));
      fill(ctx, [E.tr, E.br, R2, R1], U.shade(col, -0.12), U.shade(col, -0.45), 1);
      if (hip) fill(ctx, [E.bl, E.br, R2], lit, U.shade(col, -0.45), 1);
      else fill(ctx, [E.bl, E.br, R2], wall, U.shade(wall, -0.45), 1);
      tileLines(ctx, E.br, E.tr, R2, R1, U.shade(col, -0.35));
    }
    ctx.strokeStyle = U.shade(col, -0.45); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(R1.x, R1.y); ctx.lineTo(R2.x, R2.y); ctx.stroke();
    if (opts.chimney) {
      const cxp = along ? x0 + (x1 - x0) * 0.75 : x0 + 0.2, cyp = along ? y0 + 0.15 : y0 + (y1 - y0) * 0.7;
      box(ctx, cxp, cyp, cxp + 0.14, cyp + 0.14, z + rh * 0.4, rh * 0.85, '#8C5A48');
    }
  }
  function tileLines(ctx, A, B, C, D, col) {
    ctx.strokeStyle = U.rgba(col, 0.55); ctx.lineWidth = 0.8;
    for (let k = 1; k < 5; k++) {
      const p = lerpP(A, C, k / 5), q = lerpP(B, D, k / 5);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
    }
  }
  function awning(ctx, A, B, z, depth, col, col2, u0, u1) {
    u0 = u0 == null ? 0.08 : u0; u1 = u1 == null ? 0.92 : u1;
    const a = up(lerpP(A, B, u0), z), b = up(lerpP(A, B, u1), z);
    // direction outward from face: perpendicular in iso: for left face (+y) outward = (−HW, +HH) * depth
    const dx = (B.x - A.x), dy = (B.y - A.y);
    const len = Math.hypot(dx, dy);
    let ox, oy;
    if (dy > 0) { ox = -HW * depth; oy = HH * depth; } else { ox = HW * depth; oy = HH * depth; }
    void len;
    const a2 = { x: a.x + ox, y: a.y + oy + 6 }, b2 = { x: b.x + ox, y: b.y + oy + 6 };
    const n = 6;
    for (let i = 0; i < n; i++) {
      const p0 = lerpP(a, b, i / n), p1 = lerpP(a, b, (i + 1) / n), q0 = lerpP(a2, b2, i / n), q1 = lerpP(a2, b2, (i + 1) / n);
      fill(ctx, [p0, p1, q1, q0], i % 2 ? col2 : col);
    }
    // valance
    for (let i = 0; i < n; i++) {
      const q0 = lerpP(a2, b2, i / n), q1 = lerpP(a2, b2, (i + 1) / n);
      fill(ctx, [q0, q1, { x: q1.x, y: q1.y + 3 }, { x: (q0.x + q1.x) / 2, y: (q0.y + q1.y) / 2 + 5 }, { x: q0.x, y: q0.y + 3 }], i % 2 ? U.shade(col2, -0.1) : U.shade(col, -0.1));
    }
  }
  function door(ctx, A, B, u, w, h, col) {
    const q = faceQuad(A, B, u - w / 2, u + w / 2, 0, h);
    fill(ctx, q, col, U.shade(col, -0.5), 1);
    const k = lerpP(q[0], q[1], 0.75); ctx.fillStyle = '#E8C97A'; ctx.beginPath(); ctx.arc(k.x, k.y - h * 0.45, 1.2, 0, Math.PI * 2); ctx.fill();
  }
  function shopfront(ctx, A, B, h, glass, frame, u0, u1) {
    const q = faceQuad(A, B, u0 || 0.1, u1 || 0.9, 3, h);
    const g = ctx.createLinearGradient(q[3].x, q[3].y, q[1].x, q[1].y);
    g.addColorStop(0, '#E9D9B5'); g.addColorStop(0.4, glass || '#5C7E8E'); g.addColorStop(1, U.shade(glass || '#5C7E8E', -0.3));
    fill(ctx, q, g, frame || '#2A2A2A', 1.5);
    // mullions
    ctx.strokeStyle = frame || '#2A2A2A'; ctx.lineWidth = 1;
    for (let k = 1; k < 3; k++) { const p = lerpP(q[0], q[1], k / 3), r = lerpP(q[3], q[2], k / 3); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(r.x, r.y); ctx.stroke(); }
    // warm interior glow
    const c = lerpP(lerpP(q[0], q[2], 0.5), q[1], 0.1);
    const rg = ctx.createRadialGradient(c.x, c.y, 1, c.x, c.y, 14);
    rg.addColorStop(0, 'rgba(255,214,150,0.45)'); rg.addColorStop(1, 'rgba(255,214,150,0)');
    ctx.fillStyle = rg; poly(ctx, q); ctx.fill();
  }
  function sign(ctx, A, B, z, col, glyph) {
    const q = faceQuad(A, B, 0.25, 0.75, z, z + 8);
    fill(ctx, q, col, U.shade(col, -0.5), 1);
    const c = lerpP(lerpP(q[0], q[2], 0.5), lerpP(q[1], q[3], 0.5), 0.5);
    ctx.fillStyle = glyph || '#F1E7D5';
    ctx.beginPath(); ctx.arc(c.x, c.y, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(c.x - 9, c.y - 0.6, 5, 1.2); ctx.fillRect(c.x + 4, c.y - 0.6, 5, 1.2);
  }
  function flag(ctx, p, h, col, t) {
    ctx.strokeStyle = '#3A3A3A'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - h); ctx.stroke();
    const w = Math.sin((t || 0) * 3) * 2;
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(p.x, p.y - h); ctx.quadraticCurveTo(p.x + 7, p.y - h + 1 + w, p.x + 14, p.y - h + 3); ctx.lineTo(p.x + 13, p.y - h + 10); ctx.quadraticCurveTo(p.x + 7, p.y - h + 8 + w, p.x, p.y - h + 9); ctx.closePath(); ctx.fill();
  }
  function columns(ctx, A, B, n, h, col) {
    for (let i = 0; i < n; i++) {
      const u = 0.12 + (i / (n - 1)) * 0.76;
      const p = lerpP(A, B, u);
      const g = ctx.createLinearGradient(p.x - 3, 0, p.x + 3, 0);
      g.addColorStop(0, U.shade(col, 0.15)); g.addColorStop(1, U.shade(col, -0.2));
      ctx.fillStyle = g; ctx.fillRect(p.x - 2.6, p.y - h, 5.2, h);
      ctx.fillStyle = U.shade(col, -0.1); ctx.fillRect(p.x - 3.6, p.y - h, 7.2, 2.5); ctx.fillRect(p.x - 3.6, p.y - 2.5, 7.2, 2.5);
    }
  }
  function tree(ctx, x, y, kind, s, t) {
    s = s || 1;
    const sway = Math.sin((t || 0) * 1.2 + x * 0.05) * 0.8;
    ctx.fillStyle = 'rgba(20,30,20,0.22)'; ctx.beginPath(); ctx.ellipse(x + 4, y + 2, 13 * s, 6 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6B4A33'; ctx.fillRect(x - 1.8 * s, y - 12 * s, 3.6 * s, 12 * s);
    if (kind === 'cypress') {
      const g = ctx.createLinearGradient(x - 8 * s, 0, x + 8 * s, 0);
      g.addColorStop(0, '#4E7A47'); g.addColorStop(1, '#23432A');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x + sway, y - 52 * s);
      ctx.bezierCurveTo(x + 9 * s, y - 38 * s, x + 9 * s, y - 16 * s, x, y - 8 * s);
      ctx.bezierCurveTo(x - 9 * s, y - 16 * s, x - 9 * s, y - 38 * s, x + sway, y - 52 * s); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 3 * s, y - 40 * s); ctx.quadraticCurveTo(x - 5 * s, y - 28 * s, x - 3 * s, y - 16 * s); ctx.stroke();
      return;
    }
    const cols = { plane: ['#7FA35A', '#4C7340'], oak: ['#6E9A55', '#3E6338'], maple: ['#C08A45', '#8F5A2E'], round: ['#7FA35A', '#4C7340'] }[kind] || ['#7FA35A', '#4C7340'];
    const blobs = [[0, -26, 12], [-7, -20, 9], [7, -19, 9], [0, -16, 9]];
    blobs.forEach(([bx, by, r], i) => {
      const cx = x + bx * s + sway * (i === 0 ? 1 : 0.5), cy = y + by * s;
      const g = ctx.createRadialGradient(cx - r * 0.4 * s, cy - r * 0.5 * s, 1, cx, cy, r * s * 1.1);
      g.addColorStop(0, U.shade(cols[0], 0.18)); g.addColorStop(0.6, cols[0]); g.addColorStop(1, cols[1]);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r * s, 0, Math.PI * 2); ctx.fill();
    });
  }
  W.tree = tree;
  function lamp(ctx, x, y, t) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(x + 2, y + 1, 4, 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2B2F33'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 24); ctx.quadraticCurveTo(x, y - 27, x + 3, y - 27); ctx.stroke();
    const fl = 0.8 + Math.sin((t || 0) * 3 + x) * 0.05;
    const g = ctx.createRadialGradient(x + 3, y - 25, 0.5, x + 3, y - 25, 12);
    g.addColorStop(0, 'rgba(255,224,160,' + 0.55 * fl + ')'); g.addColorStop(1, 'rgba(255,224,160,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x + 3, y - 25, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFE9B8'; ctx.beginPath(); ctx.arc(x + 3, y - 25, 2, 0, Math.PI * 2); ctx.fill();
  }
  function bench(ctx, x, y) {
    ctx.fillStyle = '#6B4A33'; ctx.fillRect(x - 6, y - 4, 12, 2.5); ctx.fillRect(x - 6, y - 8, 12, 2);
    ctx.fillStyle = '#2B2F33'; ctx.fillRect(x - 5, y - 2, 1.2, 3); ctx.fillRect(x + 4, y - 2, 1.2, 3);
  }
  function umbrellaTable(ctx, x, y, col) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(x + 2, y + 1, 7, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#F1E7D5'; ctx.beginPath(); ctx.ellipse(x, y - 5, 4, 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#555'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x, y - 18); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - 10, y - 15); ctx.quadraticCurveTo(x, y - 24, x + 10, y - 15); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.moveTo(x - 10, y - 15); ctx.quadraticCurveTo(x - 4, y - 22, x, y - 21); ctx.lineTo(x - 2, y - 15); ctx.closePath(); ctx.fill();
  }

  /* ---------------- cars ---------------- */
  function car(ctx, gx, gy, dir, col, kind) {
    // dir: 'x' or 'y' (+/-)
    const along = dir[1] === 'x';
    const lw = along ? 0.42 : 0.2, lh = along ? 0.2 : 0.42;
    const x0 = gx - lw / 2, y0 = gy - lh / 2;
    const c = P(gx, gy);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(c.x + 2, c.y + 2, 15, 7, 0, 0, Math.PI * 2); ctx.fill();
    const low = kind === 'sport' || kind === 'roadster';
    box(ctx, x0, y0, x0 + lw, y0 + lh, 2, low ? 5 : 6, col, { grad: false });
    const cw = along ? lw * 0.5 : lw * 0.9, ch = along ? lh * 0.9 : lh * 0.5;
    const cx0 = gx - cw / 2 + (along ? (dir[0] === '+' ? -0.03 : 0.03) : 0), cy0 = gy - ch / 2 + (!along ? (dir[0] === '+' ? -0.03 : 0.03) : 0);
    if (kind !== 'roadster') box(ctx, cx0, cy0, cx0 + cw, cy0 + ch, low ? 7 : 8, low ? 4 : 5, '#2E3E4C', { topCol: U.shade(col, 0.1), leftCol: '#3E5566', rightCol: '#2A3946' });
    // wheels hint
    ctx.fillStyle = '#151515';
    const w1 = P(x0 + (along ? 0.08 : 0), y0 + lh, 1), w2 = P(x0 + (along ? lw - 0.08 : 0), y0 + (along ? lh : lh - 0.08), 1);
    ctx.beginPath(); ctx.ellipse(w1.x, w1.y, 2.6, 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(w2.x, w2.y, 2.6, 2, 0, 0, Math.PI * 2); ctx.fill();
  }
  W.car = car;

  /* ---------------- building specs ---------------- */
  function wallFor(country, seed) {
    const c = L.D.COUNTRIES[country] || L.D.COUNTRIES.it;
    return c.walls[seed % c.walls.length];
  }

  /* 2D fallback for the Codex buildings (no WebGL): the Codex preview image as a card standing on the lot */
  const codexImgs = {}; W._live2d = new Set();
  function codexImg(id) {
    let im = codexImgs[id];
    if (!im) { im = codexImgs[id] = new Image(); im.onload = () => W._live2d.forEach((r) => r.sprites && r.sprites.clear()); im.src = 'assets/buildings/previews/' + id + '.jpg'; }
    return im.complete && im.naturalWidth ? im : null;
  }
  function paintCodex(ctx, o, x0, y0, x1, y1) {
    const a = P(x0, y1), b = P(x1, y1), c = P(x1, y0);
    const S2 = Math.min(150, (o.w + o.h) * HW * 0.82), cx = (a.x + c.x) / 2, base = b.y - 6;
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(cx, base, S2 * 0.48, S2 * 0.12, 0, 0, Math.PI * 2); ctx.fill();
    const im = codexImg(o.kind), X = cx - S2 / 2, Y = base - S2;
    ctx.save(); roundRect(ctx, X, Y, S2, S2, 10); ctx.clip();
    if (im) ctx.drawImage(im, X, Y, S2, S2); else { ctx.fillStyle = '#2A2630'; ctx.fillRect(X, Y, S2, S2); }
    ctx.restore();
    ctx.lineWidth = o.state === 'owned' ? 3 : 1.5; ctx.strokeStyle = o.state === 'owned' ? '#E8C77E' : o.stake ? '#7FB8C8' : 'rgba(255,255,255,0.6)';
    roundRect(ctx, X, Y, S2, S2, 10); ctx.stroke();
  }

  /** Paint a building (world coords). kind: business type | decor kind | 'home'. */
  function paintBuilding(ctx, o, country, t) {
    const C = L.D.COUNTRIES[country] || L.D.COUNTRIES.it;
    const seed = U.hash(o.id || o.kind);
    const wall = wallFor(country, seed);
    const x0 = o.gx, y0 = o.gy, x1 = o.gx + o.w, y1 = o.gy + o.h;
    const lvl = o.level || 1;
    const rt = C.roofType;
    const winOpt = { frame: C.trim, shutter: country === 'it' ? C.shutter : null, sill: true };
    const inset = (a, b, c, d) => [x0 + a, y0 + b, x1 - c, y1 - d];

    // lot paving
    fill(ctx, [P(x0 + 0.04, y0 + 0.04), P(x1 - 0.04, y0 + 0.04), P(x1 - 0.04, y1 - 0.04), P(x0 + 0.04, y1 - 0.04)], U.shade(C.plaza, -0.04));

    if (o.state === 'lot' || o.state === 'locked') {
      // construction lot with sign
      fill(ctx, [P(x0 + 0.15, y0 + 0.15), P(x1 - 0.15, y0 + 0.15), P(x1 - 0.15, y1 - 0.15), P(x0 + 0.15, y1 - 0.15)], '#B89B76');
      ctx.strokeStyle = 'rgba(80,60,40,0.25)'; ctx.lineWidth = 1;
      for (let k = 1; k < 6; k++) { const a = P(x0 + 0.15 + (x1 - x0 - 0.3) * k / 6, y0 + 0.15), b = P(x0 + 0.15 + (x1 - x0 - 0.3) * k / 6, y1 - 0.15); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
      // fence posts
      ctx.strokeStyle = '#E9E0CE'; ctx.lineWidth = 1.4;
      const corners = [P(x0 + 0.1, y1 - 0.1), P(x1 - 0.1, y1 - 0.1), P(x1 - 0.1, y0 + 0.1)];
      ctx.beginPath(); ctx.moveTo(corners[0].x, corners[0].y - 6); ctx.lineTo(corners[1].x, corners[1].y - 6); ctx.lineTo(corners[2].x, corners[2].y - 6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(corners[0].x, corners[0].y - 3); ctx.lineTo(corners[1].x, corners[1].y - 3); ctx.lineTo(corners[2].x, corners[2].y - 3); ctx.stroke();
      // ghost outline of future building
      const gh = (o.w > 1 ? 60 : 44);
      ctx.setLineDash([3, 3]); ctx.strokeStyle = o.state === 'lot' ? 'rgba(197,163,106,0.9)' : 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.2;
      const a = P(x0 + 0.25, y1 - 0.25), b = P(x1 - 0.25, y1 - 0.25), c = P(x1 - 0.25, y0 + 0.25), d = P(x0 + 0.25, y0 + 0.25);
      poly(ctx, [a, b, c, up(c, gh), up(d, gh), up(a, gh)]); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x, b.y - gh); ctx.lineTo(up(c, gh).x, up(c, gh).y); ctx.moveTo(b.x, b.y - gh); ctx.lineTo(up(a, gh).x, up(a, gh).y); ctx.stroke();
      ctx.setLineDash([]);
      // signboard
      const sp = P((x0 + x1) / 2, y1 - 0.12);
      ctx.fillStyle = '#5A4330'; ctx.fillRect(sp.x - 1, sp.y - 22, 2, 22);
      ctx.fillStyle = o.state === 'lot' ? '#163B32' : '#4B4F55';
      roundRect(ctx, sp.x - 15, sp.y - 34, 30, 15, 3); ctx.fill();
      ctx.strokeStyle = '#C5A36A'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = '#E9D3A2'; ctx.font = 'bold 10px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(o.state === 'lot' ? '$' : '•••', sp.x, sp.y - 26.5);
      return;
    }

    if (L.D.BUSINESS[o.kind]) { paintCodex(ctx, o, x0, y0, x1, y1); return; }
    const k = o.kind;
    let g;
    switch (k) {
      case 'cafe': case 'cafenpc': {
        const floors = k === 'cafenpc' ? 3 : 2 + Math.floor((lvl - 1) / 2);
        const [a, b, c, d] = inset(0.16, 0.16, 0.16, 0.16);
        g = box(ctx, a, b, c, d, 0, floors * FH + 4, wall);
        shopfront(ctx, g.L, g.B, FH - 2, '#5C7E8E', '#2B2F33');
        door(ctx, g.B, g.R, 0.3, 0.22, FH - 4, '#3F2C22');
        windowsOn(ctx, g.L, g.B, floors, Object.assign({ startFloor: 1, cols: 2 }, winOpt));
        windowsOn(ctx, g.B, g.R, floors, Object.assign({ startFloor: 1, cols: 2 }, winOpt));
        cornice(ctx, g, C.trim);
        awning(ctx, g.L, g.B, FH - 1, 0.18, '#163B32', '#F1E7D5');
        sign(ctx, g.B, g.R, FH + 2, o.signCol || '#702F3C');
        roof(ctx, rt, a, b, c, d, g.h, C.roof, wall, { chimney: true });
        if (lvl >= 2 || k === 'cafenpc') { const p = P(x0 + 0.5, y1 - 0.05); umbrellaTable(ctx, p.x - 16, p.y - 2, '#F1E7D5'); umbrellaTable(ctx, p.x + 4, p.y + 2, '#702F3C'); }
        break;
      }
      case 'shop': case 'shopnpc': {
        const floors = k === 'shopnpc' ? 3 : 2 + Math.floor((lvl - 1) / 2);
        const [a, b, c, d] = inset(0.15, 0.15, 0.15, 0.15);
        g = box(ctx, a, b, c, d, 0, floors * FH + 4, wall);
        shopfront(ctx, g.L, g.B, FH - 2, '#6A8A7A', '#2F2A26');
        shopfront(ctx, g.B, g.R, FH - 2, '#6A8A7A', '#2F2A26', 0.15, 0.6);
        windowsOn(ctx, g.L, g.B, floors, Object.assign({ startFloor: 1, cols: 2, balcony: '#2B2F33' }, winOpt));
        windowsOn(ctx, g.B, g.R, floors, Object.assign({ startFloor: 1, cols: 2 }, winOpt));
        cornice(ctx, g, C.trim);
        awning(ctx, g.B, g.R, FH - 1, 0.16, o.awn || '#2F6B57', '#F1E7D5', 0.08, 0.7);
        roof(ctx, rt, a, b, c, d, g.h, C.roof, wall);
        // produce crates
        const p = P(x0 + 0.62, y1 - 0.05);
        ['#C0553A', '#D8A13A', '#6E9A45'].forEach((col, i) => { ctx.fillStyle = '#8B6A48'; ctx.fillRect(p.x - 14 + i * 9, p.y - 7, 8, 5); ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(p.x - 10 + i * 9, p.y - 8, 3.6, 1.8, 0, 0, Math.PI * 2); ctx.fill(); });
        break;
      }
      case 'restaurant': {
        const floors = 2 + Math.floor((lvl - 1) / 2);
        const [a, b, c, d] = inset(0.18, 0.18, 0.18, 0.3);
        g = box(ctx, a, b, c, d, 0, floors * FH + 6, wall);
        band(ctx, g, 0, FH, U.shade(wall, -0.15));
        windowsOn(ctx, g.L, g.B, 1, { cols: 4, arch: true, frame: '#F4EDE0', glass: '#4A3A2A', glass2: '#E7B878', tall: true });
        windowsOn(ctx, g.L, g.B, floors, Object.assign({ startFloor: 1, cols: 4, balcony: '#2B2F33', plants: true }, winOpt));
        windowsOn(ctx, g.B, g.R, floors, Object.assign({ cols: 3, arch: true }, winOpt));
        door(ctx, g.B, g.R, 0.5, 0.14, FH - 3, '#4A2E22');
        cornice(ctx, g, C.trim);
        awning(ctx, g.L, g.B, FH, 0.2, '#702F3C', '#F1E7D5', 0.06, 0.94);
        roof(ctx, rt, a, b, c, d, g.h, C.roof, wall, { chimney: true });
        if (lvl >= 3) { // terrace with string lights
          const p1 = P(x0 + 0.2, y1 - 0.08), p2 = P(x1 - 0.25, y1 - 0.08);
          [0.15, 0.45, 0.75].forEach((u) => { const p = lerpP(p1, p2, u); umbrellaTable(ctx, p.x, p.y, u === 0.45 ? '#F1E7D5' : '#702F3C'); });
          ctx.strokeStyle = 'rgba(40,30,20,0.6)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(p1.x, p1.y - 26); ctx.quadraticCurveTo((p1.x + p2.x) / 2, (p1.y + p2.y) / 2 - 18, p2.x, p2.y - 26); ctx.stroke();
          for (let i = 0; i <= 10; i++) { const u = i / 10; const px = U.lerp(p1.x, p2.x, u), py = U.lerp(p1.y - 26, p2.y - 26, u) + Math.sin(u * Math.PI) * 8; ctx.fillStyle = '#FFE3A0'; ctx.beginPath(); ctx.arc(px, py, 1.3, 0, Math.PI * 2); ctx.fill(); }
        } else { const p = P(x0 + 1, y1 - 0.08); umbrellaTable(ctx, p.x, p.y, '#702F3C'); }
        break;
      }
      case 'boutique': {
        const floors = 3 + Math.floor((lvl - 1) / 2);
        const [a, b, c, d] = inset(0.14, 0.14, 0.14, 0.14);
        const fac = country === 'uk' ? '#22344B' : U.mix(wall, '#22344B', 0.15);
        g = box(ctx, a, b, c, d, 0, floors * FH + 6, fac);
        band(ctx, g, 0, FH, '#22344B');
        shopfront(ctx, g.L, g.B, FH - 2, '#D8C49A', '#C5A36A');
        shopfront(ctx, g.B, g.R, FH - 2, '#D8C49A', '#C5A36A', 0.12, 0.62);
        windowsOn(ctx, g.L, g.B, floors, Object.assign({ startFloor: 1, cols: 2, tall: true, balcony: '#C5A36A' }, winOpt));
        windowsOn(ctx, g.B, g.R, floors, Object.assign({ startFloor: 1, cols: 2, tall: true }, winOpt));
        band(ctx, g, FH - 3, FH, '#C5A36A');
        cornice(ctx, g, '#C5A36A');
        roof(ctx, rt === 'terra' ? 'mansard' : rt, a, b, c, d, g.h, country === 'it' ? '#4E5A66' : C.roof, fac);
        break;
      }
      case 'agency': {
        const floors = 4 + (lvl - 1);
        const [a, b, c, d] = inset(0.3, 0.3, 0.3, 0.3);
        g = box(ctx, a, b, c, d, 0, floors * FH, '#D9DEE2', { leftCol: '#CFD6DC', rightCol: '#AEB8C1' });
        for (let f = 0; f < floors; f++) {
          [[g.L, g.B], [g.B, g.R]].forEach(([A, B], i) => {
            const q = faceQuad(A, B, 0.04, 0.96, f * FH + 4, f * FH + FH - 3);
            const gr = ctx.createLinearGradient(q[3].x, q[3].y, q[1].x, q[1].y);
            gr.addColorStop(0, i ? '#6E97A8' : '#8DB4C4'); gr.addColorStop(1, i ? '#2E5566' : '#3E6F82');
            fill(ctx, q, gr);
          });
        }
        cornice(ctx, g, '#3E7C8C');
        roof(ctx, 'flat', a, b, c, d, g.h, '#7B858E', '#BFC7CE');
        // logo cube
        const top = P((a + c) / 2, (b + d) / 2, g.h + 4);
        ctx.fillStyle = '#3E7C8C'; ctx.beginPath(); ctx.arc(top.x, top.y - 8, 6, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#F1E7D5'; ctx.beginPath(); ctx.arc(top.x, top.y - 8, 2.5, 0, Math.PI * 2); ctx.fill();
        door(ctx, g.L, g.B, 0.5, 0.12, FH - 4, '#2A3A44');
        break;
      }
      case 'autosalon': {
        const [a, b, c, d] = inset(0.25, 0.15, 0.15, 0.55);
        const floors = lvl >= 3 ? 2 : 1;
        g = box(ctx, a, b, c, d, 0, floors * FH + 10, '#2A2F36', { leftCol: '#353B43', rightCol: '#22272D' });
        [[g.L, g.B], [g.B, g.R]].forEach(([A, B]) => { const q = faceQuad(A, B, 0.05, 0.95, 3, floors * FH + 4); const gr = ctx.createLinearGradient(q[3].x, q[3].y, q[1].x, q[1].y); gr.addColorStop(0, '#E5E1D6'); gr.addColorStop(1, '#7E95A6'); fill(ctx, q, gr, '#C5A36A', 1.2); });
        cornice(ctx, g, '#C5A36A');
        roof(ctx, 'flat', a, b, c, d, g.h, '#3A3F46', '#2A2F36', { clean: true });
        // display cars on forecourt
        car(ctx, x0 + 0.55, y1 - 0.25, '+x', '#702F3C', 'gt'); car(ctx, x0 + 1.35, y1 - 0.25, '+x', '#C5A36A', 'sport');
        if (lvl >= 2) car(ctx, x1 - 0.22, y0 + 0.9, '+y', '#163B32', 'classic');
        flag(ctx, P(x0 + 0.1, y1 - 0.1), 34, '#C5A36A', t); flag(ctx, P(x1 - 0.1, y1 - 0.1), 34, '#702F3C', t);
        break;
      }
      case 'hotel': case 'hotelnpc': {
        const floors = k === 'hotelnpc' ? 7 : 5 + lvl;
        const [a, b, c, d] = inset(0.2, 0.2, 0.2, 0.2);
        const wl = k === 'hotelnpc' ? U.shade(wall, 0.05) : '#F1E3C8';
        g = box(ctx, a, b, c, d, 0, floors * FH + 6, wl);
        band(ctx, g, 0, FH, U.shade(wl, -0.12));
        windowsOn(ctx, g.L, g.B, floors, Object.assign({ startFloor: 1, cols: 5, balcony: '#3A3A3A', plants: true, tall: true }, winOpt, { shutter: null }));
        windowsOn(ctx, g.B, g.R, floors, Object.assign({ startFloor: 1, cols: 4, tall: true }, winOpt, { shutter: null }));
        windowsOn(ctx, g.L, g.B, 1, { cols: 5, arch: true, glass: '#4A3A2A', glass2: '#E7B878' });
        cornice(ctx, g, '#C5A36A'); band(ctx, g, FH - 2, FH + 1, '#C5A36A');
        // canopy
        awning(ctx, g.L, g.B, FH - 2, 0.25, '#702F3C', '#5A2530', 0.38, 0.62);
        roof(ctx, rt === 'terra' ? 'terra' : rt === 'mansard' ? 'mansard' : 'flat', a, b, c, d, g.h, C.roof, wl);
        flag(ctx, P(x0 + 0.5, y1 - 0.12), 40, '#163B32', t); flag(ctx, P(x0 + 1.5, y1 - 0.12), 40, '#702F3C', t);
        break;
      }
      case 'invest': case 'bank': {
        if (k === 'bank') {
          const [a, b, c, d] = inset(0.18, 0.18, 0.18, 0.18);
          g = box(ctx, a, b, c, d, 0, 3 * FH + 8, '#E8DFCE');
          band(ctx, g, 0, 8, '#CFC4AF');
          windowsOn(ctx, g.L, g.B, 3, { cols: 4, frame: '#F6F1E6', tall: true, margin: 0.12, z0: 8 });
          windowsOn(ctx, g.B, g.R, 3, { cols: 4, frame: '#F6F1E6', tall: true, margin: 0.12, z0: 8 });
          columns(ctx, g.L, g.B, 6, 3 * FH, '#F3ECDD');
          // pediment
          const pa = up(lerpP(g.L, g.B, 0.08), g.h), pb = up(lerpP(g.L, g.B, 0.92), g.h), pm = lerpP(pa, pb, 0.5);
          fill(ctx, [pa, pb, { x: pm.x, y: pm.y - 16 }], '#F1E9DA', '#B8AC95', 1);
          roof(ctx, 'flat', a, b, c, d, g.h, '#9A9384', '#E8DFCE', { clean: true });
          break;
        }
        const floors = 7 + lvl * 1.4 | 0;
        const [a, b, c, d] = inset(0.3, 0.3, 0.3, 0.3);
        g = box(ctx, a, b, c, d, 0, 2 * FH, '#D9CDB6');
        columns(ctx, g.L, g.B, 5, 2 * FH, '#EFE6D4');
        const i2 = 0.12;
        const g2 = box(ctx, a + i2, b + i2, c - i2, d - i2, 2 * FH, (floors - 2) * FH, '#2D3E4E', { leftCol: '#3A5064', rightCol: '#24323F' });
        for (let f = 0; f < floors - 2; f++) {
          [[g2.L, g2.B], [g2.B, g2.R]].forEach(([A, B], i) => {
            for (let col = 0; col < 4; col++) {
              const q = faceQuad(A, B, 0.06 + col * 0.235, 0.06 + col * 0.235 + 0.18, 2 * FH + f * FH + 4, 2 * FH + f * FH + FH - 4);
              fill(ctx, q, i ? '#5B7F96' : '#7FA3B8');
            }
          });
        }
        g = g2; g.h = 2 * FH + (floors - 2) * FH;
        cornice(ctx, { L: P(a + i2, d - i2, 0), B: P(c - i2, d - i2, 0), R: P(c - i2, b + i2, 0), h: g.h }, '#C5A36A');
        roof(ctx, 'flat', a + i2, b + i2, c - i2, d - i2, g.h, '#3A4652', '#2D3E4E', { clean: true });
        if (lvl >= 4) { const top = P((a + c) / 2, (b + d) / 2, g.h + 4); ctx.fillStyle = '#C5A36A'; ctx.beginPath(); ctx.moveTo(top.x, top.y - 26); ctx.lineTo(top.x + 8, top.y - 4); ctx.lineTo(top.x - 8, top.y - 4); ctx.closePath(); ctx.fill(); }
        break;
      }
      case 'apartments': case 'townhouse': {
        const floors = k === 'apartments' ? 4 : 3 + (seed % 2);
        const [a, b, c, d] = k === 'apartments' ? inset(0.15, 0.15, 0.15, 0.15) : inset(0.12, 0.12, 0.12, 0.12);
        g = box(ctx, a, b, c, d, 0, floors * FH + 4, wall);
        windowsOn(ctx, g.L, g.B, floors, Object.assign({ cols: k === 'apartments' ? 4 : 2, balcony: seed % 3 === 0 ? '#2B2F33' : null, plants: true }, winOpt));
        windowsOn(ctx, g.B, g.R, floors, Object.assign({ cols: k === 'apartments' ? 4 : 2 }, winOpt));
        door(ctx, g.L, g.B, 0.5, 0.14, FH - 4, C.shutter);
        cornice(ctx, g, C.trim);
        roof(ctx, rt, a, b, c, d, g.h, C.roof, wall, { chimney: seed % 2 === 0 });
        break;
      }
      case 'office': {
        const floors = 8 + (seed % 4);
        const [a, b, c, d] = inset(0.2, 0.2, 0.2, 0.2);
        g = box(ctx, a, b, c, d, 0, floors * FH, '#B9C3CB', { leftCol: '#C3CDD5', rightCol: '#98A5B0' });
        for (let f = 0; f < floors; f++) [[g.L, g.B], [g.B, g.R]].forEach(([A, B], i) => fill(ctx, faceQuad(A, B, 0.06, 0.94, f * FH + 5, f * FH + FH - 3), i ? '#4F6E83' : '#6D8EA3'));
        roof(ctx, 'flat', a, b, c, d, g.h, '#6C7680', '#B9C3CB');
        break;
      }
      case 'clocktower': {
        const [a, b, c, d] = inset(0.28, 0.28, 0.28, 0.28);
        g = box(ctx, a, b, c, d, 0, 8 * FH, country === 'uk' ? '#B9A27E' : wall);
        windowsOn(ctx, g.L, g.B, 6, Object.assign({ cols: 1 }, winOpt, { shutter: null }));
        const cl = up(lerpP(g.L, g.B, 0.5), 7 * FH);
        ctx.fillStyle = '#F6F0E2'; ctx.beginPath(); ctx.ellipse(cl.x, cl.y, 7, 8, -0.45, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#C5A36A'; ctx.lineWidth = 1.4; ctx.stroke();
        const now = new Date(); const hA = ((now.getHours() % 12) / 12 + now.getMinutes() / 720) * Math.PI * 2, mA = now.getMinutes() / 60 * Math.PI * 2;
        ctx.strokeStyle = '#222'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(cl.x, cl.y); ctx.lineTo(cl.x + Math.sin(hA) * 3.5, cl.y - Math.cos(hA) * 4); ctx.moveTo(cl.x, cl.y); ctx.lineTo(cl.x + Math.sin(mA) * 5, cl.y - Math.cos(mA) * 6); ctx.stroke();
        roof(ctx, 'terra', a, b, c, d, g.h, country === 'it' ? C.roof : '#4B5560', wall, { rh: 30 });
        break;
      }
      case 'mansion': {
        const [a, b, c, d] = inset(0.2, 0.25, 0.2, 0.45);
        g = box(ctx, a, b, c, d, 0, 2 * FH + 6, '#EFE6D3');
        windowsOn(ctx, g.L, g.B, 2, Object.assign({ cols: 5, tall: true }, winOpt));
        windowsOn(ctx, g.B, g.R, 2, Object.assign({ cols: 3, tall: true }, winOpt));
        columns(ctx, lerpP(g.L, g.B, 0.35), lerpP(g.L, g.B, 0.65), 4, 2 * FH, '#FBF6EA');
        cornice(ctx, g, '#E0D4BC');
        roof(ctx, rt === 'flat' ? 'slate' : rt, a, b, c, d, g.h, C.roof, '#EFE6D3', { chimney: true });
        hedgeRow(ctx, x0 + 0.15, y1 - 0.15, x1 - 0.15, y1 - 0.15);
        break;
      }
      case 'home': paintResidence(ctx, o, country, t); return;
      default: g = box(ctx, x0 + 0.2, y0 + 0.2, x1 - 0.2, y1 - 0.2, 0, 40, wall);
    }
    // owner pennant & level stars on top of owned businesses
    if (o.state === 'owned' && g) {
      const top = up(P(x0 + 0.2, y1 - 0.2), 0);
      flag(ctx, { x: top.x, y: top.y }, 26, '#C5A36A', t);
    }
  }
  function hedgeRow(ctx, xa, ya, xb, yb) {
    const a = P(xa, ya), b = P(xb, yb);
    for (let i = 0; i <= 8; i++) { const p = lerpP(a, b, i / 8); const g = ctx.createRadialGradient(p.x - 2, p.y - 6, 1, p.x, p.y - 4, 6); g.addColorStop(0, '#6F9A57'); g.addColorStop(1, '#3E6338'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y - 4, 5.5, 0, Math.PI * 2); ctx.fill(); }
  }
  function pool(ctx, xa, ya, xb, yb, t) {
    fill(ctx, [P(xa - 0.05, ya - 0.05), P(xb + 0.05, ya - 0.05), P(xb + 0.05, yb + 0.05), P(xa - 0.05, yb + 0.05)], '#F2EBDD');
    const pts = [P(xa, ya), P(xb, ya), P(xb, yb), P(xa, yb)];
    const g = ctx.createLinearGradient(pts[0].x, pts[0].y, pts[2].x, pts[2].y);
    g.addColorStop(0, '#7FD0D8'); g.addColorStop(1, '#2E8FA3');
    fill(ctx, pts, g);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) { const u = ((t || 0) * 0.15 + i / 3) % 1; const p = lerpP(pts[3], pts[2], u), q = lerpP(pts[0], pts[1], u); ctx.beginPath(); ctx.moveTo(lerpP(p, q, 0.3).x, lerpP(p, q, 0.3).y); ctx.lineTo(lerpP(p, q, 0.5).x, lerpP(p, q, 0.5).y); ctx.stroke(); }
  }

  function paintResidence(ctx, o, country, t) {
    const C = L.D.COUNTRIES[country] || L.D.COUNTRIES.it;
    const x0 = o.gx, y0 = o.gy, x1 = x0 + 2, y1 = y0 + 2;
    const tier = o.tier || 0;
    const rt = C.roofType;
    const wall = C.walls[1];
    const winOpt = { frame: C.trim, shutter: country === 'it' ? C.shutter : null, sill: true };
    // garden ground
    const lawn = [P(x0 + 0.08, y0 + 0.08), P(x1 - 0.08, y0 + 0.08), P(x1 - 0.08, y1 - 0.08), P(x0 + 0.08, y1 - 0.08)];
    fill(ctx, lawn, tier >= 3 ? '#86A85E' : U.shade(C.plaza, -0.04));
    let g;
    if (tier === 0) {
      g = box(ctx, x0 + 0.55, y0 + 0.5, x1 - 0.55, y1 - 0.6, 0, 3 * FH + 4, C.walls[0]);
      windowsOn(ctx, g.L, g.B, 3, Object.assign({ cols: 2, balcony: '#2B2F33' }, winOpt));
      windowsOn(ctx, g.B, g.R, 3, Object.assign({ cols: 2 }, winOpt));
      door(ctx, g.L, g.B, 0.5, 0.2, FH - 4, '#4A3426');
      cornice(ctx, g, C.trim);
      roof(ctx, rt, x0 + 0.55, y0 + 0.5, x1 - 0.55, y1 - 0.6, g.h, C.roof, C.walls[0]);
      tree(ctx, P(x0 + 0.35, y1 - 0.3).x, P(x0 + 0.35, y1 - 0.3).y, C.tree, 0.7, t);
    } else if (tier === 1) {
      g = box(ctx, x0 + 0.35, y0 + 0.35, x1 - 0.35, y1 - 0.5, 0, 4 * FH + 6, wall);
      windowsOn(ctx, g.L, g.B, 4, Object.assign({ cols: 3, balcony: '#2B2F33', plants: true, tall: true }, winOpt));
      windowsOn(ctx, g.B, g.R, 4, Object.assign({ cols: 3, tall: true }, winOpt));
      door(ctx, g.L, g.B, 0.5, 0.14, FH - 3, '#163B32');
      band(ctx, g, FH - 2, FH, C.trim); cornice(ctx, g, C.trim);
      roof(ctx, rt, x0 + 0.35, y0 + 0.35, x1 - 0.35, y1 - 0.5, g.h, C.roof, wall, { chimney: true });
      hedgeRow(ctx, x0 + 0.2, y1 - 0.2, x1 - 0.3, y1 - 0.2);
    } else if (tier === 2) {
      const a = x0 + 0.45, b = y0 + 0.4, c = x1 - 0.45, d = y1 - 0.55;
      g = box(ctx, a, b, c, d, 0, 8 * FH, '#E4DCCB', { leftCol: '#E9E1D0', rightCol: '#C9BFAa'.slice(0, 7) });
      windowsOn(ctx, g.L, g.B, 8, { cols: 3, frame: '#F6F1E6', balcony: '#3A3A3A', tall: true });
      windowsOn(ctx, g.B, g.R, 8, { cols: 3, frame: '#F6F1E6', tall: true });
      door(ctx, g.L, g.B, 0.5, 0.16, FH - 3, '#22344B');
      // glass penthouse
      const p = box(ctx, a + 0.08, b + 0.08, c - 0.2, d - 0.08, g.h, FH + 4, '#9CC3CF', { leftCol: '#A9CED9', rightCol: '#7BA6B5', topCol: '#3A4652' });
      void p;
      pool(ctx, c - 0.18, b + 0.1, c - 0.02, d - 0.1 > b + 0.5 ? b + 0.6 : d - 0.1, t);
      ctx.save(); ctx.translate(0, -g.h); pool(ctx, c - 0.17, b + 0.12, c - 0.04, b + 0.6, t); ctx.restore();
      cornice(ctx, g, '#C5A36A');
      hedgeRow(ctx, x0 + 0.2, y1 - 0.2, x1 - 0.2, y1 - 0.2);
    } else if (tier === 3) {
      // country house: main + wing, garden, fence
      g = box(ctx, x0 + 0.25, y0 + 0.3, x1 - 0.6, y1 - 0.75, 0, 2 * FH + 4, '#F0E4CC');
      windowsOn(ctx, g.L, g.B, 2, Object.assign({ cols: 3 }, winOpt));
      windowsOn(ctx, g.B, g.R, 2, Object.assign({ cols: 2 }, winOpt));
      door(ctx, g.L, g.B, 0.5, 0.14, FH - 3, '#6B4A33');
      roof(ctx, rt === 'flat' ? 'slate' : rt, x0 + 0.25, y0 + 0.3, x1 - 0.6, y1 - 0.75, g.h, C.roof, '#F0E4CC', { chimney: true });
      const w2 = box(ctx, x1 - 0.6, y0 + 0.45, x1 - 0.2, y1 - 0.95, 0, FH + 4, '#E8D9BC');
      windowsOn(ctx, w2.B, w2.R, 1, Object.assign({ cols: 2 }, winOpt));
      roof(ctx, rt === 'flat' ? 'slate' : rt, x1 - 0.6, y0 + 0.45, x1 - 0.2, y1 - 0.95, w2.h, C.roof, '#E8D9BC');
      // fence
      ctx.strokeStyle = '#F4EFE6'; ctx.lineWidth = 1.3;
      const f1 = P(x0 + 0.1, y1 - 0.1), f2 = P(x1 - 0.1, y1 - 0.1), f3 = P(x1 - 0.1, y0 + 0.1);
      [5, 2].forEach((h) => { ctx.beginPath(); ctx.moveTo(f1.x, f1.y - h); ctx.lineTo(f2.x, f2.y - h); ctx.lineTo(f3.x, f3.y - h); ctx.stroke(); });
      for (let i = 0; i <= 12; i++) { const p = lerpP(f1, f2, i / 12); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 7); ctx.stroke(); }
      tree(ctx, P(x0 + 0.3, y1 - 0.35).x, P(x0 + 0.3, y1 - 0.35).y, C.tree, 0.8, t);
      tree(ctx, P(x1 - 0.3, y0 + 0.3).x, P(x1 - 0.3, y0 + 0.3).y, C.tree, 0.8, t);
    } else if (tier === 4) {
      // mansion with wings, portico, fountain
      const wl = '#F2EADB';
      box(ctx, x0 + 0.12, y0 + 0.2, x0 + 0.55, y1 - 0.7, 0, 2 * FH, wl);
      roof(ctx, rt === 'flat' ? 'slate' : rt, x0 + 0.12, y0 + 0.2, x0 + 0.55, y1 - 0.7, 2 * FH, C.roof, wl);
      g = box(ctx, x0 + 0.55, y0 + 0.15, x1 - 0.55, y1 - 0.65, 0, 3 * FH + 6, wl);
      windowsOn(ctx, g.L, g.B, 3, Object.assign({ cols: 3, tall: true, balcony: '#C5A36A' }, winOpt));
      windowsOn(ctx, g.B, g.R, 3, Object.assign({ cols: 3, tall: true }, winOpt));
      columns(ctx, lerpP(g.L, g.B, 0.2), lerpP(g.L, g.B, 0.8), 4, 2 * FH, '#FFFFFF');
      const pa = up(lerpP(g.L, g.B, 0.18), 2 * FH + 2), pb = up(lerpP(g.L, g.B, 0.82), 2 * FH + 2), pm = lerpP(pa, pb, 0.5);
      fill(ctx, [pa, pb, { x: pm.x, y: pm.y - 12 }], '#FBF6EA', '#C9BC9F', 1);
      cornice(ctx, g, '#C5A36A');
      roof(ctx, rt === 'flat' ? 'slate' : rt, x0 + 0.55, y0 + 0.15, x1 - 0.55, y1 - 0.65, g.h, C.roof, wl, { chimney: true });
      const w2 = box(ctx, x1 - 0.55, y0 + 0.2, x1 - 0.12, y1 - 0.7, 0, 2 * FH, wl);
      windowsOn(ctx, w2.L, w2.B, 2, Object.assign({ cols: 2, tall: true }, winOpt));
      windowsOn(ctx, w2.B, w2.R, 2, Object.assign({ cols: 2, tall: true }, winOpt));
      roof(ctx, rt === 'flat' ? 'slate' : rt, x1 - 0.55, y0 + 0.2, x1 - 0.12, y1 - 0.7, 2 * FH, C.roof, wl);
      // fountain
      const fc = P(x0 + 1, y1 - 0.32);
      ctx.fillStyle = '#E8E0D0'; ctx.beginPath(); ctx.ellipse(fc.x, fc.y, 16, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5FB3C4'; ctx.beginPath(); ctx.ellipse(fc.x, fc.y - 1, 13, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#E8E0D0'; ctx.fillRect(fc.x - 1.5, fc.y - 12, 3, 11);
      hedgeRow(ctx, x0 + 0.15, y1 - 0.12, x0 + 0.7, y1 - 0.12); hedgeRow(ctx, x1 - 0.7, y1 - 0.12, x1 - 0.15, y1 - 0.12);
    } else {
      // elite villa: stepped terraces, pergola, pool, cypress
      const wl = '#F6EFE2';
      g = box(ctx, x0 + 0.15, y0 + 0.15, x1 - 0.35, y1 - 0.85, 0, 2 * FH + 4, wl);
      windowsOn(ctx, g.L, g.B, 2, { cols: 4, frame: '#FFFFFF', tall: true, glass: '#3A5A6A', glass2: '#9CC6D4', margin: 0.06 });
      windowsOn(ctx, g.B, g.R, 2, { cols: 2, frame: '#FFFFFF', tall: true, glass: '#3A5A6A', glass2: '#9CC6D4' });
      roof(ctx, 'flat', x0 + 0.15, y0 + 0.15, x1 - 0.35, y1 - 0.85, g.h, '#D8CFBF', wl, { clean: true });
      const g2 = box(ctx, x0 + 0.15, y0 + 0.15, x0 + 0.95, y1 - 1.05, g.h + 4, FH + 4, wl);
      windowsOn(ctx, g2.L, g2.B, 1, { cols: 3, frame: '#FFFFFF', tall: true, glass: '#3A5A6A', glass2: '#9CC6D4', z0: 0 });
      roof(ctx, rt === 'terra' ? 'terra' : 'flat', x0 + 0.15, y0 + 0.15, x0 + 0.95, y1 - 1.05, g2.z + g2.h, C.roof, wl, { clean: true });
      // pergola on lower terrace
      ctx.strokeStyle = '#8B6A48'; ctx.lineWidth = 1.6;
      const pg = [P(x0 + 1.05, y0 + 0.2, g.h + 18), P(x1 - 0.4, y0 + 0.2, g.h + 18), P(x1 - 0.4, y0 + 0.9, g.h + 18), P(x0 + 1.05, y0 + 0.9, g.h + 18)];
      poly(ctx, pg); ctx.stroke();
      pg.forEach((p) => { ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y + 18); ctx.stroke(); });
      for (let i = 1; i < 5; i++) { const a = lerpP(pg[0], pg[3], i / 5), b = lerpP(pg[1], pg[2], i / 5); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
      ctx.fillStyle = 'rgba(110,150,80,0.6)'; ctx.beginPath(); ctx.ellipse(pg[1].x - 6, pg[1].y + 2, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
      pool(ctx, x0 + 0.3, y1 - 0.75, x1 - 0.45, y1 - 0.35, t);
      // loungers
      [0.35, 0.6].forEach((u) => { const p = lerpP(P(x0 + 0.3, y1 - 0.2), P(x1 - 0.45, y1 - 0.2), u); ctx.fillStyle = '#FFFFFF'; ctx.fillRect(p.x - 6, p.y - 3, 12, 3); ctx.fillStyle = '#C5A36A'; ctx.fillRect(p.x - 6, p.y - 6, 4, 3); });
      tree(ctx, P(x1 - 0.18, y1 - 0.25).x, P(x1 - 0.18, y1 - 0.25).y, 'cypress', 0.9, t);
      tree(ctx, P(x1 - 0.18, y0 + 0.4).x, P(x1 - 0.18, y0 + 0.4).y, 'cypress', 1.0, t);
      tree(ctx, P(x1 - 0.18, y0 + 1.1).x, P(x1 - 0.18, y0 + 1.1).y, 'cypress', 0.85, t);
    }
    // golden home marker
    const m = P(x0 + 0.1, y1 - 0.1);
    flag(ctx, m, 30, '#702F3C', t);
    if (o.car) {
      const cd = L.D.CARS.find((c) => c.id === o.car);
      if (cd) car(ctx, x1 - 0.25, y1 - 0.35, '+y', cd.color, cd.kind);
    }
  }
  W.paintResidence = paintResidence;

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  /* ---------------- Ground ---------------- */
  function paintGround(ctx, country) {
    const C = L.D.COUNTRIES[country] || L.D.COUNTRIES.it;
    // diorama slab sides
    const th = 34;
    const Lp = P(0, N), Bp = P(N, N), Rp = P(N, 0);
    fill(ctx, [Lp, Bp, { x: Bp.x, y: Bp.y + th }, { x: Lp.x, y: Lp.y + th }], '#7A5A40');
    fill(ctx, [Bp, Rp, { x: Rp.x, y: Rp.y + th }, { x: Bp.x, y: Bp.y + th }], '#5E432F');
    // stone layer stripes
    ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 1;
    [12, 22].forEach((d) => { ctx.beginPath(); ctx.moveTo(Lp.x, Lp.y + d); ctx.lineTo(Bp.x, Bp.y + d); ctx.lineTo(Rp.x, Rp.y + d); ctx.stroke(); });
    fill(ctx, [Lp, Bp, { x: Bp.x, y: Bp.y + 5 }, { x: Lp.x, y: Lp.y + 5 }], '#6E9152');
    fill(ctx, [Bp, Rp, { x: Rp.x, y: Rp.y + 5 }, { x: Bp.x, y: Bp.y + 5 }], '#5A7A44');
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const pts = [P(x, y), P(x + 1, y), P(x + 1, y + 1), P(x, y + 1)];
      if (isRoad(x, y)) {
        fill(ctx, pts, '#5C6168');
      } else if (x >= 4 && x <= 7 && y >= 4 && y <= 7) {
        fill(ctx, pts, ((x + y) % 2) ? '#8FB067' : '#89AA61');
      } else {
        fill(ctx, pts, ((x * 7 + y * 3) % 5 === 0) ? C.ground2 : C.ground);
      }
    }
    // sidewalks along roads
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (!isRoad(x, y)) continue;
      const sw = 0.12;
      const hRoad = ROADS.includes(y), vRoad = ROADS.includes(x);
      if (hRoad && !vRoad) {
        fill(ctx, [P(x, y), P(x + 1, y), P(x + 1, y + sw), P(x, y + sw)], C.plaza);
        fill(ctx, [P(x, y + 1 - sw), P(x + 1, y + 1 - sw), P(x + 1, y + 1), P(x, y + 1)], U.shade(C.plaza, -0.05));
        // dashed center line
        const a = P(x + 0.2, y + 0.5), b = P(x + 0.6, y + 0.5);
        ctx.strokeStyle = 'rgba(241,231,213,0.75)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      } else if (vRoad && !hRoad) {
        fill(ctx, [P(x, y), P(x + sw, y), P(x + sw, y + 1), P(x, y + 1)], C.plaza);
        fill(ctx, [P(x + 1 - sw, y), P(x + 1, y), P(x + 1, y + 1), P(x + 1 - sw, y + 1)], U.shade(C.plaza, -0.05));
        const a = P(x + 0.5, y + 0.2), b = P(x + 0.5, y + 0.6);
        ctx.strokeStyle = 'rgba(241,231,213,0.75)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      } else {
        // crossing: zebra
        ctx.fillStyle = 'rgba(241,231,213,0.55)';
        for (let i = 0; i < 4; i++) { const p0 = P(x + 0.15 + i * 0.2, y + 0.02), p1 = P(x + 0.25 + i * 0.2, y + 0.02), p2 = P(x + 0.25 + i * 0.2, y + 0.16), p3 = P(x + 0.15 + i * 0.2, y + 0.16); fill(ctx, [p0, p1, p2, p3], 'rgba(241,231,213,0.55)'); }
      }
    }
    // park paths & plaza
    const pc = C.plaza;
    fill(ctx, [P(4, 5.75), P(8, 5.75), P(8, 6.25), P(4, 6.25)], pc);
    fill(ctx, [P(5.75, 4), P(6.25, 4), P(6.25, 8), P(5.75, 8)], pc);
    const pl = P(6, 6);
    ctx.fillStyle = pc; ctx.beginPath(); ctx.ellipse(pl.x, pl.y, 64, 32, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = U.shade(pc, -0.12); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(pl.x, pl.y, 64, 32, 0, 0, Math.PI * 2); ctx.stroke();
    // flower beds
    [[4.6, 4.6], [7.4, 4.6], [4.6, 7.4], [7.4, 7.4]].forEach(([fx, fy]) => {
      const c = P(fx, fy);
      ctx.fillStyle = '#6E8F4B'; ctx.beginPath(); ctx.ellipse(c.x, c.y, 20, 10, 0, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 14; i++) { const a = i * 2.4; ctx.fillStyle = ['#C0553A', '#F1E7D5', '#D8A13A', '#8E3D4B'][i % 4]; ctx.beginPath(); ctx.arc(c.x + Math.cos(a) * 13 * ((i % 3) / 3 + 0.3), c.y + Math.sin(a) * 6 * ((i % 3) / 3 + 0.3), 1.6, 0, Math.PI * 2); ctx.fill(); }
    });
  }

  /* ---------------- Instance ---------------- */
  W.create = function (canvas, options) {
    const opt = Object.assign({ interactive: true, autoPan: false }, options || {});
    const ctx = canvas.getContext('2d');
    const self = { canvas, cam: { x: 0, y: 300, z: 1 }, selected: null, objects: [], bubbles: [], sprites: new Map(), groundCache: null, key: '', cars: [], peds: [], particles: [], t: 0, dpr: 1, W: 0, H: 0, onSelect: null, onCollect: null, fitZ: 1, destroyed: false };

    function quality() { const q = (L.S && L.S.settings && L.S.settings.quality) || 'auto'; return q === 'auto' ? (L.Perf && L.Perf.autoLevel) || 'high' : q; }
    function rsFor() { const q = quality(); const base = q === 'low' ? 1 : q === 'medium' ? 1.5 : 2; return Math.min(base, Math.max(0.75, self.cam.z * self.dpr)); }

    self.resize = function () {
      if (canvas.clientWidth < 8 || canvas.clientHeight < 8) { self._needResize = true; return; }
      self._needResize = false;
      const r = canvas.getBoundingClientRect();
      const q = quality();
      const maxDpr = q === 'low' ? 1 : q === 'medium' ? 1.5 : 2;
      self.dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      self.W = Math.max(1, canvas.clientWidth || r.width); self.H = Math.max(1, canvas.clientHeight || r.height);
      canvas.width = Math.round(self.W * self.dpr); canvas.height = Math.round(self.H * self.dpr);
      const fit = Math.min(self.W / 1000, self.H / 640);
      self.fitZ = fit;
      if (!self._inited) { self.cam.x = 0; self.cam.y = P(6, 6).y + 10; self._inited = true; }
      if (!self._userZoom) self.cam.z = fit * (self.W < 600 ? 1.55 : 1.05);
      clampCam();
    };
    function clampCam() {
      self.cam.z = U.clamp(self.cam.z, self.fitZ * 0.9, self.fitZ * 4.2);
      self.cam.x = U.clamp(self.cam.x, -560, 560);
      self.cam.y = U.clamp(self.cam.y, 60, 560);
    }
    self.toScreen = (wx, wy) => ({ x: (wx - self.cam.x) * self.cam.z + self.W / 2, y: (wy - self.cam.y) * self.cam.z + self.H / 2 });
    self.toWorld = (sx, sy) => ({ x: (sx - self.W / 2) / self.cam.z + self.cam.x, y: (sy - self.H / 2) / self.cam.z + self.cam.y });

    /* model → objects */
    self.setModel = function (m) {
      const key = JSON.stringify(m);
      if (key === self.key) return;
      const countryChanged = !self.model || self.model.country !== m.country;
      self.key = key; self.model = m;
      if (countryChanged) { self.groundCache = null; self.sprites.clear(); }
      const objs = [];
      W.slotObjects(m).forEach((o) => { o.H = o.kind === 'home' ? [70, 100, 200, 80, 100, 90][m.residence] || 90 : o.state === 'owned' || o.state === 'npc' ? 40 + (L.D.BUSINESS[o.kind] ? L.D.BUSINESS[o.kind].tier * 22 : 0) : 70; objs.push(o); });
      DECOR.forEach((d) => objs.push(Object.assign({ state: 'decor', H: estH(d.kind, 1) }, d)));
      TREES.forEach(([x, y], i) => objs.push({ id: 'tree' + i, kind: 'tree', gx: x, gy: y, w: 1, h: 1, state: 'deco' }));
      [[4.4, 5.1], [7.3, 6.6], [5.3, 7.5], [6.8, 4.4], [4.3, 7.0], [7.6, 5.3]].forEach(([x, y], i) => objs.push({ id: 'ptree' + i, kind: 'tree', gx: x - 0.5, gy: y - 0.5, w: 1, h: 1, state: 'deco', park: true }));
      LAMPS.forEach(([x, y], i) => objs.push({ id: 'lamp' + i, kind: 'lamp', gx: x - 0.5, gy: y - 0.5, w: 1, h: 1, state: 'deco' }));
      objs.push({ id: 'fountain', kind: 'fountain', gx: 5.5, gy: 5.5, w: 1, h: 1, state: 'deco' });
      [[5.0, 6.6], [6.6, 5.0], [6.9, 6.9]].forEach(([x, y], i) => objs.push({ id: 'bench' + i, kind: 'bench', gx: x - 0.5, gy: y - 0.5, w: 1, h: 1, state: 'deco' }));
      objs.forEach((o) => { o.depth = (o.gx + o.w / 2) + (o.gy + o.h / 2) + (o.kind === 'tree' || o.kind === 'lamp' ? 0.01 : 0); });
      self.objects = objs;
      // drop sprites whose state changed
      for (const k of Array.from(self.sprites.keys())) if (!objs.some((o) => spriteKey(o) === k.split('@')[0])) self.sprites.delete(k);
    };
    function estH(kind, lvl) {
      const m = { cafe: 2 + (lvl - 1) / 2, shop: 2 + (lvl - 1) / 2, restaurant: 3, boutique: 4, agency: 4 + lvl, autosalon: 3, hotel: 6 + lvl, invest: 9 + lvl * 1.4, bank: 4, office: 12, clocktower: 10, apartments: 5, townhouse: 4.5, mansion: 3.5, hotelnpc: 8, cafenpc: 3.5, shopnpc: 3.5 };
      return ((m[kind] || 3) + 1) * FH + 30;
    }
    function spriteKey(o) { return [o.id, o.kind, o.state, o.level, o.tier, o.car, self.model && self.model.country].join('|'); }

    function getSprite(o, rs) {
      const key = spriteKey(o) + '@' + rs;
      let s = self.sprites.get(key);
      if (s) return s;
      const pad = 24;
      const left = P(o.gx, o.gy + o.h).x - pad, right = P(o.gx + o.w, o.gy).x + pad;
      const top = P(o.gx, o.gy).y - (o.H || 120) - 40, bottom = P(o.gx + o.w, o.gy + o.h).y + pad;
      const cv = document.createElement('canvas');
      cv.width = Math.ceil((right - left) * rs); cv.height = Math.ceil((bottom - top) * rs);
      const c = cv.getContext('2d');
      c.setTransform(rs, 0, 0, rs, -left * rs, -top * rs);
      try { paintBuilding(c, o, self.model.country, 1.2); } catch (e) { console.warn('paint', o.kind, e); }
      s = { cv, x: left, y: top, w: right - left, h: bottom - top };
      self.sprites.set(key, s);
      return s;
    }
    function ground(rs) {
      if (self.groundCache && self.groundCache.rs === rs) return self.groundCache;
      const left = -N * HW - 10, right = N * HW + 10, top = -10, bottom = N * HH * 2 + 50;
      const cv = document.createElement('canvas');
      cv.width = Math.ceil((right - left) * rs); cv.height = Math.ceil((bottom - top) * rs);
      const c = cv.getContext('2d');
      c.setTransform(rs, 0, 0, rs, -left * rs, -top * rs);
      paintGround(c, self.model.country);
      self.groundCache = { cv, x: left, y: top, w: right - left, h: bottom - top, rs };
      return self.groundCache;
    }

    /* traffic */
    function spawnTraffic() {
      const r = U.mulberry(7);
      const cols = ['#702F3C', '#22344B', '#F1E7D5', '#163B32', '#C5A36A', '#795640', '#5B6B7A', '#B5603E'];
      self.cars = [];
      const nCars = quality() === 'low' ? 5 : quality() === 'medium' ? 8 : 12;
      for (let i = 0; i < nCars; i++) {
        const horiz = i % 2 === 0;
        const road = ROADS[Math.floor(r() * 2)];
        const dir = r() < 0.5 ? 1 : -1;
        self.cars.push({ horiz, road, dir, pos: r() * N, speed: 0.55 + r() * 0.35, col: cols[i % cols.length], kind: ['classic', 'gt', 'sport', 'classic'][i % 4] });
      }
      self.peds = [];
      const nP = quality() === 'low' ? 4 : 10;
      for (let i = 0; i < nP; i++) {
        const horiz = r() < 0.5; const road = ROADS[Math.floor(r() * 2)];
        self.peds.push({ horiz, road, side: r() < 0.5 ? 0.06 : 0.94, dir: r() < 0.5 ? 1 : -1, pos: r() * N, speed: 0.12 + r() * 0.08, col: cols[(i * 3) % cols.length], skin: L.Char.SKINS[i % 6] });
      }
    }

    /* input */
    const pointers = new Map(); let dragStart = null, moved = false, pinch0 = null;
    function onDown(e) {
      if (!opt.interactive) return;
      canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) { dragStart = { x: e.clientX, y: e.clientY, cx: self.cam.x, cy: self.cam.y }; moved = false; }
      if (pointers.size === 2) { const p = Array.from(pointers.values()); pinch0 = { d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), z: self.cam.z }; }
    }
    function onMove(e) {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2 && pinch0) {
        const p = Array.from(pointers.values());
        const d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
        self.cam.z = pinch0.z * d / Math.max(10, pinch0.d); self._userZoom = true; clampCam(); moved = true; return;
      }
      if (dragStart) {
        const dx = e.clientX - dragStart.x, dy = e.clientY - dragStart.y;
        if (Math.abs(dx) + Math.abs(dy) > 6) moved = true;
        if (moved) { self.cam.x = dragStart.cx - dx / self.cam.z; self.cam.y = dragStart.cy - dy / self.cam.z; clampCam(); }
      }
    }
    function onUp(e) {
      const had = pointers.has(e.pointerId);
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch0 = null;
      if (had && pointers.size === 0) {
        if (!moved && dragStart) tap(e);
        dragStart = null;
      }
    }
    function onWheel(e) {
      if (!opt.interactive) return;
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      const before = self.toWorld(e.clientX - r.left, e.clientY - r.top);
      self.cam.z *= Math.exp(-e.deltaY * 0.0015); self._userZoom = true; clampCam();
      const after = self.toWorld(e.clientX - r.left, e.clientY - r.top);
      self.cam.x += before.x - after.x; self.cam.y += before.y - after.y; clampCam();
    }
    function tap(e) {
      const r = canvas.getBoundingClientRect();
      const sx = e.clientX - r.left, sy = e.clientY - r.top;
      // bubbles first
      for (const b of self.bubbles) { if (Math.hypot(sx - b.sx, sy - b.sy) < 22) { self.onCollect && self.onCollect(b.id); return; } }
      for (const g of (self.tags || [])) { if (Math.abs(sx - g.sx) < g.w / 2 + 6 && sy > g.sy - 16 && sy < g.sy + 18) { const o = self.objects.find((x) => x.id === g.id); if (o) { self.selected = o.id; self.selT = self.t; self.onSelect && self.onSelect(o); return; } } }
      const w = self.toWorld(sx, sy);
      const sorted = self.objects.filter((o) => o.state !== 'deco').sort((a, b) => b.depth - a.depth);
      for (const o of sorted) {
        const L1 = P(o.gx, o.gy + o.h), B1 = P(o.gx + o.w, o.gy + o.h), R1 = P(o.gx + o.w, o.gy), T1 = P(o.gx, o.gy);
        const h = Math.max(30, (o.H || 80) - 40);
        const hex = [L1, B1, R1, up(R1, h), up(T1, h), up(L1, h)];
        if (pip(w, hex)) { self.selected = o.id; self.selT = self.t; self.onSelect && self.onSelect(o); return; }
      }
      self.selected = null; self.onSelect && self.onSelect(null);
    }
    function pip(p, pts) {
      let c = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        if (((pts[i].y > p.y) !== (pts[j].y > p.y)) && (p.x < (pts[j].x - pts[i].x) * (p.y - pts[i].y) / (pts[j].y - pts[i].y) + pts[i].x)) c = !c;
      }
      return c;
    }
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    self.focus = function (id) {
      const o = self.objects.find((x) => x.id === id); if (!o) return;
      const c = P(o.gx + o.w / 2, o.gy + o.h / 2);
      self._focus = { x: c.x, y: c.y - 40 };
      self.selected = id; self.selT = self.t;
    };
    self.zoomBy = function (f) { self.cam.z *= f; self._userZoom = true; clampCam(); };

    /* render */
    self.render = function (dt) {
      const cw = canvas.clientWidth, chh = canvas.clientHeight;
      if (cw >= 8 && chh >= 8 && (self._needResize || Math.abs(cw - self.W) > 1 || Math.abs(chh - self.H) > 1)) self.resize();
      if (self._needResize) return;
      if (self.destroyed || !self.model) return;
      self.t += dt;
      const t = self.t;
      if (opt.autoPan) { self.cam.x = Math.sin(t * 0.05) * 160; self.cam.y = P(6, 6).y + Math.sin(t * 0.035) * 40; }
      if (self._focus) { self.cam.x += (self._focus.x - self.cam.x) * Math.min(1, dt * 4); self.cam.y += (self._focus.y - self.cam.y) * Math.min(1, dt * 4); if (Math.abs(self._focus.x - self.cam.x) < 1) self._focus = null; clampCam(); }
      if (!self.cars.length) spawnTraffic();
      const rs = rsFor() >= 1.75 ? 2 : rsFor() >= 1.25 ? 1.5 : 1;
      const z = self.cam.z, d = self.dpr;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      // backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, canvas.height);
      bg.addColorStop(0, '#D9C9A8'); bg.addColorStop(0.5, '#B9C7B5'); bg.addColorStop(1, '#5F7F86');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(z * d, 0, 0, z * d, (self.W / 2 - self.cam.x * z) * d, (self.H / 2 - self.cam.y * z) * d);
      // water ring
      const mid = P(6, 6);
      const wg = ctx.createRadialGradient(mid.x, mid.y + 40, 200, mid.x, mid.y + 40, 900);
      wg.addColorStop(0, 'rgba(90,140,150,0.0)'); wg.addColorStop(1, 'rgba(60,100,115,0.35)');
      ctx.fillStyle = wg; ctx.fillRect(-1400, -800, 2800, 2400);
      const gc = ground(rs);
      ctx.drawImage(gc.cv, gc.x, gc.y, gc.w, gc.h);

      // update dynamics
      self.cars.forEach((c) => { c.pos += c.dir * c.speed * dt; if (c.pos > N + 0.5) c.pos = -0.5; if (c.pos < -0.5) c.pos = N + 0.5; });
      self.peds.forEach((p) => { p.pos += p.dir * p.speed * dt; if (p.pos > N) p.pos = 0; if (p.pos < 0) p.pos = N; });

      // build draw list
      const list = self.objects.map((o) => ({ d: o.depth, o }));
      self.cars.forEach((c) => {
        const lane = c.dir > 0 ? 0.68 : 0.32;
        const gx = c.horiz ? c.pos : c.road + lane, gy = c.horiz ? c.road + (1 - lane) : c.pos;
        list.push({ d: gx + gy + 0.05, car: c, gx, gy });
      });
      self.peds.forEach((p) => {
        const gx = p.horiz ? p.pos : p.road + p.side, gy = p.horiz ? p.road + p.side : p.pos;
        list.push({ d: gx + gy, ped: p, gx, gy });
      });
      list.sort((a, b) => a.d - b.d);
      const C = L.D.COUNTRIES[self.model.country] || L.D.COUNTRIES.it;
      // viewport culling bounds
      const v0 = self.toWorld(-40, -60), v1 = self.toWorld(self.W + 40, self.H + 200);
      for (const it of list) {
        if (it.car) { const c = it.car; car(ctx, it.gx, it.gy, (c.dir > 0 ? '+' : '-') + (c.horiz ? 'x' : 'y'), c.col, c.kind); continue; }
        if (it.ped) { drawPed(ctx, it.gx, it.gy, it.ped, t); continue; }
        const o = it.o;
        const c = P(o.gx + o.w / 2, o.gy + o.h / 2);
        if (c.x < v0.x - 150 || c.x > v1.x + 150 || c.y < v0.y - 50 || c.y > v1.y + 300) continue;
        if (o.kind === 'tree') { const p = P(o.gx + 0.5, o.gy + 0.5); tree(ctx, p.x, p.y, o.park ? (C.tree === 'cypress' ? 'round' : C.tree) : C.tree, o.park ? 0.85 : 1, t); continue; }
        if (o.kind === 'lamp') { const p = P(o.gx + 0.5, o.gy + 0.5); lamp(ctx, p.x, p.y, t); continue; }
        if (o.kind === 'bench') { const p = P(o.gx + 0.5, o.gy + 0.5); bench(ctx, p.x, p.y); continue; }
        if (o.kind === 'fountain') { drawFountain(ctx, P(6, 6), t); continue; }
        const s = getSprite(o, rs);
        ctx.drawImage(s.cv, s.x, s.y, s.w, s.h);
        if (self.selected === o.id) drawSelection(ctx, o, t);
      }
      // clouds (soft shadows)
      if (quality() !== 'low') {
        for (let i = 0; i < 3; i++) {
          const cx = ((t * 8 + i * 420) % 1600) - 800, cy = 120 + i * 160;
          const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, 180);
          g.addColorStop(0, 'rgba(20,30,40,0.10)'); g.addColorStop(1, 'rgba(20,30,40,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy, 200, 90, 0, 0, Math.PI * 2); ctx.fill();
        }
      }
      // particles
      self.particles = self.particles.filter((p) => (p.life -= dt) > 0);
      self.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; ctx.globalAlpha = Math.min(1, p.life * 2); ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); });
      ctx.globalAlpha = 1;

      // income bubbles (screen-space for crispness)
      ctx.setTransform(d, 0, 0, d, 0, 0);
      self.bubbles = []; self.tags = [];
      if (opt.interactive) {
        // floating "for sale" price tags above buyable lots
        self.objects.forEach((o) => {
          if (o.state !== 'lot' || !L.D.BUSINESS[o.kind]) return;
          const p = P(o.gx + o.w / 2, o.gy + o.h / 2, 34);
          const s = self.toScreen(p.x, p.y + Math.sin(t * 2.2 + o.gx * 1.7) * 2.5);
          const label = U.fmtMoney(L.D.BUSINESS[o.kind].cost, true);
          ctx.font = 'bold 12px -apple-system, Segoe UI, Roboto, sans-serif';
          const w = ctx.measureText(label).width + 30;
          self.tags.push({ id: o.id, sx: s.x, sy: s.y, w });
          const afford = L.S && L.S.capital >= L.D.BUSINESS[o.kind].cost;
          ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(s.x, s.y + 22, 8, 3, 0, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.moveTo(s.x - 5, s.y + 10); ctx.lineTo(s.x, s.y + 17); ctx.lineTo(s.x + 5, s.y + 10); ctx.closePath();
          ctx.fillStyle = afford ? '#B8955A' : '#2A3440'; ctx.fill();
          const x0 = s.x - w / 2, y0 = s.y - 11;
          ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x0, y0, w, 22, 11); else ctx.rect(x0, y0, w, 22);
          const g = ctx.createLinearGradient(0, y0, 0, y0 + 22);
          if (afford) { g.addColorStop(0, '#F3DFAE'); g.addColorStop(1, '#C9A564'); } else { g.addColorStop(0, '#3A4654'); g.addColorStop(1, '#232C36'); }
          ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = afford ? '#7D5F2E' : 'rgba(197,163,106,0.7)'; ctx.stroke();
          ctx.beginPath(); ctx.arc(x0 + 12, s.y, 7, 0, Math.PI * 2); ctx.fillStyle = afford ? '#163B32' : '#C5A36A'; ctx.fill();
          ctx.fillStyle = afford ? '#F1E7D5' : '#171C22'; ctx.font = 'bold 10px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('$', x0 + 12, s.y + 0.5);
          ctx.fillStyle = afford ? '#2A1F10' : '#F1E7D5'; ctx.font = 'bold 12px -apple-system, Segoe UI, Roboto, sans-serif'; ctx.textAlign = 'left'; ctx.fillText(label, x0 + 22, s.y + 0.5);
        });
      }
      if (self.model.ready && opt.interactive) {
        Object.keys(self.model.ready).forEach((id) => {
          const o = self.objects.find((x) => x.id === id); if (!o) return;
          const p = P(o.gx + o.w / 2, o.gy + o.h / 2, (o.H || 80) - 10);
          const s = self.toScreen(p.x, p.y + Math.sin(t * 3 + o.gx) * 3);
          self.bubbles.push({ id, sx: s.x, sy: s.y });
          const full = self.model.ready[id] >= 1;
          ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(s.x, s.y + 16, 9, 3, 0, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(s.x, s.y, 15, 0, Math.PI * 2);
          ctx.fillStyle = full ? '#C5A36A' : '#F1E7D5'; ctx.fill();
          ctx.lineWidth = 2.5; ctx.strokeStyle = '#171C22'; ctx.stroke();
          ctx.beginPath(); ctx.arc(s.x, s.y, 15, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, self.model.ready[id])); ctx.strokeStyle = '#163B32'; ctx.lineWidth = 3; ctx.stroke();
          ctx.fillStyle = '#171C22'; ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('$', s.x, s.y + 1);
        });
      }
    };
    function drawPed(ctx, gx, gy, p, t) {
      const c = P(gx, gy);
      const bob = Math.abs(Math.sin(t * 8 + p.pos * 5)) * 1.5;
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(c.x, c.y, 3.5, 1.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2B2F33'; ctx.fillRect(c.x - 2, c.y - 5, 1.6, 5); ctx.fillRect(c.x + 0.4, c.y - 5, 1.6, 5);
      ctx.fillStyle = p.col; ctx.beginPath(); ctx.ellipse(c.x, c.y - 8 - bob, 3, 4.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = p.skin; ctx.beginPath(); ctx.arc(c.x, c.y - 14 - bob, 2.4, 0, Math.PI * 2); ctx.fill();
    }
    function drawFountain(ctx, c, t) {
      ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.beginPath(); ctx.ellipse(c.x + 3, c.y + 3, 34, 16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#D9CFBD'; ctx.beginPath(); ctx.ellipse(c.x, c.y, 32, 16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#BFB39C'; ctx.beginPath(); ctx.ellipse(c.x, c.y + 3, 32, 16, 0, 0, Math.PI); ctx.fill();
      const wg = ctx.createLinearGradient(c.x - 28, c.y, c.x + 28, c.y);
      wg.addColorStop(0, '#7FCAD6'); wg.addColorStop(1, '#3E9AAE');
      ctx.fillStyle = wg; ctx.beginPath(); ctx.ellipse(c.x, c.y - 1, 27, 12.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1;
      for (let i = 0; i < 2; i++) { const r = ((t * 0.6 + i * 0.5) % 1); ctx.globalAlpha = 1 - r; ctx.beginPath(); ctx.ellipse(c.x, c.y - 1, 6 + r * 20, 3 + r * 9, 0, 0, Math.PI * 2); ctx.stroke(); }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#E3DACA'; ctx.fillRect(c.x - 3, c.y - 22, 6, 21);
      ctx.fillStyle = '#D9CFBD'; ctx.beginPath(); ctx.ellipse(c.x, c.y - 22, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
      const q = quality();
      const nj = q === 'low' ? 6 : 16;
      for (let i = 0; i < nj; i++) {
        const ph = (t * 1.4 + i / nj) % 1; const ang = i / nj * Math.PI * 2;
        const x = c.x + Math.cos(ang) * ph * 14, y = c.y - 24 - Math.sin(ph * Math.PI) * 14 + ph * 18 + Math.sin(ang) * ph * 6;
        ctx.fillStyle = 'rgba(220,245,250,' + (0.9 - ph * 0.6) + ')'; ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill();
      }
    }
    function drawSelection(ctx, o, t) {
      const pulse = 0.6 + Math.sin(t * 5) * 0.4;
      const pts = [P(o.gx, o.gy), P(o.gx + o.w, o.gy), P(o.gx + o.w, o.gy + o.h), P(o.gx, o.gy + o.h)];
      ctx.save();
      ctx.shadowColor = 'rgba(197,163,106,0.9)'; ctx.shadowBlur = 12;
      poly(ctx, pts); ctx.strokeStyle = U.rgba('#E8C77E', 0.5 + pulse * 0.5); ctx.lineWidth = 3; ctx.stroke();
      ctx.restore();
      ctx.fillStyle = U.rgba('#C5A36A', 0.12 * pulse); poly(ctx, pts); ctx.fill();
      // arrow marker
      const top = P(o.gx + o.w / 2, o.gy + o.h / 2, (o.H || 80) + 6 + Math.sin(t * 4) * 4);
      ctx.fillStyle = '#C5A36A'; ctx.strokeStyle = '#171C22'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(top.x - 7, top.y - 10); ctx.lineTo(top.x + 7, top.y - 10); ctx.lineTo(top.x, top.y); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    self.burst = function (id, color) {
      const o = self.objects.find((x) => x.id === id); if (!o) return;
      const p = P(o.gx + o.w / 2, o.gy + o.h / 2, (o.H || 80) - 20);
      const n = quality() === 'low' ? 8 : 22;
      for (let i = 0; i < n; i++) self.particles.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 140, vy: -60 - Math.random() * 120, r: 1.5 + Math.random() * 2.5, life: 0.8 + Math.random() * 0.6, c: color || (i % 3 ? '#E8C77E' : '#F1E7D5') });
    };
    self.invalidate = function () { self.sprites.clear(); self.groundCache = null; self.cars = []; };
    W._live2d.add(self);
    self.destroy = function () {
      W._live2d.delete(self);
      self.destroyed = true;
      canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp); canvas.removeEventListener('pointercancel', onUp); canvas.removeEventListener('wheel', onWheel);
      self.sprites.clear(); self.groundCache = null;
    };
    self.resize();
    return self;
  };

  /* ---------------- Standalone previews ---------------- */
  const thumbCache = new Map();
  W.thumb = function (kind, level, country, state, size) {
    if (L.D.BUSINESS[kind]) return 'assets/buildings/previews/' + kind + '.jpg';
    size = size || 120;
    const key = [kind, level, country, state, size].join('|');
    if (thumbCache.has(key)) return thumbCache.get(key);
    const p = PLOTS[kind] || { w: 1, h: 1 };
    const o = { id: kind, kind, gx: 0, gy: 0, w: p.w, h: p.h, level: level || 1, state: state || 'owned' };
    // render at a fixed scale on a scratch canvas, then crop to the drawn bounds so every building fills the tile
    const RS = 2, SW = 820, SH = 1200;
    const sc0 = document.createElement('canvas'); sc0.width = SW; sc0.height = SH;
    const c0 = sc0.getContext('2d');
    const bottom = P(o.w, o.h).y;
    c0.setTransform(RS, 0, 0, RS, SW / 2 - P(o.w / 2, o.h / 2).x * RS, SH - 30 - bottom * RS);
    fill(c0, [P(-0.1, -0.1), P(o.w + 0.1, -0.1), P(o.w + 0.1, o.h + 0.1), P(-0.1, o.h + 0.1)], '#7F9D5F');
    try { paintBuilding(c0, o, country, 1); } catch (e) { console.warn(e); }
    let x0 = SW, y0 = SH, x1 = 0, y1 = 0;
    try {
      const data = c0.getImageData(0, 0, SW, SH).data;
      for (let y = 0; y < SH; y += 3) for (let x = 0; x < SW; x += 3) if (data[(y * SW + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    } catch (e) { x0 = 0; y0 = 0; x1 = SW; y1 = SH; }
    if (x1 <= x0) { x0 = 0; y0 = 0; x1 = SW; y1 = SH; }
    const cv = document.createElement('canvas'); cv.width = size * 2; cv.height = size * 2;
    const c = cv.getContext('2d');
    const bw = x1 - x0 + 4, bh = y1 - y0 + 4, pad = size * 0.16;
    const sc = Math.min((size * 2 - pad * 2) / bw, (size * 2 - pad * 2) / bh, 1.4);
    const dw = bw * sc, dh = bh * sc;
    c.imageSmoothingQuality = 'high';
    c.drawImage(sc0, x0 - 2, y0 - 2, bw, bh, (size * 2 - dw) / 2, size * 2 - pad * 0.7 - dh, dw, dh);
    const url = cv.toDataURL();
    thumbCache.set(key, url);
    return url;
  };
  W.residencePreview = function (canvas, tier, country, carId, t) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#E9D9B8'); bg.addColorStop(1, '#9DB49A');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    // draw the diorama on a scratch canvas, crop to its bounds, then fit it into the preview
    const RS = 2, SW = 900, SH = 1100;
    const sc0 = document.createElement('canvas'); sc0.width = SW; sc0.height = SH;
    const c = sc0.getContext('2d');
    c.setTransform(RS, 0, 0, RS, SW / 2 - P(1, 1).x * RS, SH - 40 - P(2.3, 2.3).y * RS);
    fill(c, [P(-0.3, -0.3), P(2.3, -0.3), P(2.3, 2.3), P(-0.3, 2.3)], '#86A85E');
    fill(c, [P(-0.3, 2.3), P(2.3, 2.3), { x: P(2.3, 2.3).x, y: P(2.3, 2.3).y + 12 }, { x: P(-0.3, 2.3).x, y: P(-0.3, 2.3).y + 12 }], '#7A5A40');
    fill(c, [P(2.3, 2.3), P(2.3, -0.3), { x: P(2.3, -0.3).x, y: P(2.3, -0.3).y + 12 }, { x: P(2.3, 2.3).x, y: P(2.3, 2.3).y + 12 }], '#5E432F');
    paintResidence(c, { gx: 0, gy: 0, tier, car: carId }, country, t || 0);
    let x0 = SW, y0 = SH, x1 = 0, y1 = 0;
    try {
      const data = c.getImageData(0, 0, SW, SH).data;
      for (let y = 0; y < SH; y += 3) for (let x = 0; x < SW; x += 3) if (data[(y * SW + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    } catch (e) { x0 = 0; y0 = 0; x1 = SW; y1 = SH; }
    if (x1 <= x0) { x0 = 0; y0 = 0; x1 = SW; y1 = SH; }
    const bw = x1 - x0 + 4, bh = y1 - y0 + 4;
    const fit = Math.min((w * 0.62) / bw, (h * 0.86) / bh, 1.3);
    const dw = bw * fit, dh = bh * fit;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.beginPath(); ctx.ellipse(w * 0.6, h * 0.94, dw * 0.45, h * 0.035, 0, 0, Math.PI * 2); ctx.fill();
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sc0, x0 - 2, y0 - 2, bw, bh, w * 0.6 - dw / 2, h * 0.95 - dh, dw, dh);
  };
  W.paintBuilding = paintBuilding;
  return W;
})();

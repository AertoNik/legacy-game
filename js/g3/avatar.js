/* LEGACY — 3D characters. Two base bodies (male / female) sculpted as continuous signed-distance surfaces
   (head, body with clothing, hair), meshed with Surface Nets, auto-skinned to a 21-bone skeleton and animated procedurally.
   This is procedural modelling guided by the reference sheets, not an automatic image-to-3D conversion. */
'use strict';
L.Avatar = (function () {
  const A = {};
  const S = L.SDF, G = L.G3;
  let T = window.THREE || null;
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  /* ======================= appearance data ======================= */
  A.EYES = ['#3B2A20', '#5A3B24', '#4A6B8C', '#4F6B3A', '#6E7F86', '#2B2B33'];
  A.BROWS = [{ ru: 'Строгие', en: 'Stern' }, { ru: 'Прямые', en: 'Straight' }, { ru: 'Дугой', en: 'Arched' }];
  A.FACES = [{ ru: 'Классическое', en: 'Classic' }, { ru: 'Мягкое', en: 'Soft' }, { ru: 'Резкое', en: 'Sharp' }];
  A.BEARDS = [{ ru: 'Нет', en: 'None' }, { ru: 'Усы', en: 'Moustache' }, { ru: 'Щетина', en: 'Stubble' }, { ru: 'Борода', en: 'Beard' }];
  /** fills defaults for fields added in Alpha 2.0; never touches progress */
  A.normalize = function (app) {
    const a = Object.assign({}, app || {});
    a.gender = a.gender === 'f' ? 'f' : 'm';
    if (a.beard === true) a.beard = 1; else if (!a.beard || a.gender === 'f') a.beard = 0;
    if (typeof a.eyes !== 'string') a.eyes = A.EYES[(a.eyes | 0) % A.EYES.length];
    if (a.brows == null) a.brows = a.gender === 'f' ? 2 : 0;
    if (a.face == null) a.face = 0;
    if (a.acc1 == null) a.acc1 = true;   // m: pocket square, f: pearl earrings
    if (a.acc2 == null) a.acc2 = true;   // watch chain
    if (a.mark == null) a.mark = 0;      // m: cheek scar, f: beauty mark
    a.skin = a.skin | 0; a.hairColor = a.hairColor | 0; a.hair = a.hair | 0; a.outfit = a.outfit | 0; a.palette = a.palette | 0;
    return a;
  };

  /* ======================= skeleton ======================= */
  const BONES = ['root', 'hips', 'spine', 'chest', 'neck', 'head', 'clav.L', 'upperArm.L', 'foreArm.L', 'hand.L', 'clav.R', 'upperArm.R', 'foreArm.R', 'hand.R', 'upLeg.L', 'lowLeg.L', 'foot.L', 'upLeg.R', 'lowLeg.R', 'foot.R'];
  const PARENT = { hips: 'root', spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck' };
  ['L', 'R'].forEach((k) => { PARENT['clav.' + k] = 'chest'; PARENT['upperArm.' + k] = 'clav.' + k; PARENT['foreArm.' + k] = 'upperArm.' + k; PARENT['hand.' + k] = 'foreArm.' + k; PARENT['upLeg.' + k] = 'hips'; PARENT['lowLeg.' + k] = 'upLeg.' + k; PARENT['foot.' + k] = 'lowLeg.' + k; });
  const CHILDREN = {}; BONES.forEach((b) => { CHILDREN[b] = []; }); BONES.forEach((b) => { if (PARENT[b]) CHILDREN[PARENT[b]].push(b); });
  const SEGCHILD = { root: 'hips', hips: 'spine', spine: 'chest', chest: 'neck', neck: 'head' };
  ['L', 'R'].forEach((k) => { SEGCHILD['clav.' + k] = 'upperArm.' + k; SEGCHILD['upperArm.' + k] = 'foreArm.' + k; SEGCHILD['foreArm.' + k] = 'hand.' + k; SEGCHILD['upLeg.' + k] = 'lowLeg.' + k; SEGCHILD['lowLeg.' + k] = 'foot.' + k; });
  const JCACHE = {};
  function joints(g) {
    if (JCACHE[g]) return JCACHE[g];
    const f = g === 'f';
    const J = { root: [0, 0, 0], hips: [0, 0.45, 0], spine: [0, 0.53, 0], chest: [0, 0.63, 0], neck: [0, 0.745, -0.005], head: [0, 0.80, -0.005] };
    [[1, 'L'], [-1, 'R']].forEach(([s, k]) => {
      J['clav.' + k] = [s * 0.055, 0.712, 0];
      J['upperArm.' + k] = [s * (f ? 0.158 : 0.19), 0.70, 0];
      J['foreArm.' + k] = [s * (f ? 0.198 : 0.238), f ? 0.56 : 0.553, 0];
      J['hand.' + k] = [s * (f ? 0.214 : 0.258), f ? 0.43 : 0.418, 0.01];
      J['upLeg.' + k] = [s * (f ? 0.074 : 0.085), 0.43, 0];
      J['lowLeg.' + k] = [s * (f ? 0.074 : 0.088), 0.25, 0.006];
      J['foot.' + k] = [s * (f ? 0.074 : 0.088), 0.075, 0];
    });
    const TL = {};
    BONES.forEach((b) => {
      if (SEGCHILD[b]) TL[b] = J[SEGCHILD[b]];
      else if (b === 'head') TL[b] = [0, 1.1, 0];
      else if (b.startsWith('hand')) { const s = b.endsWith('L') ? 1 : -1; TL[b] = [J[b][0] + s * 0.006, J[b][1] - 0.085, J[b][2] + 0.004]; }
      else if (b.startsWith('foot')) TL[b] = [J[b][0], 0.03, 0.11];
    });
    J._tail = TL;
    return (JCACHE[g] = J);
  }
  function segDist(p, a, b) {
    const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
    const px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2];
    const l2 = bx * bx + by * by + bz * bz || 1e-9;
    const t = clamp((px * bx + py * by + pz * bz) / l2, 0, 1);
    const dx = px - bx * t, dy = py - by * t, dz = pz - bz * t;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  /* ======================= sculpt helpers ======================= */
  const tg = (r, b) => ({ r, b });
  /** chain of round cones through points with radii (hair clumps, strands) */
  function strand(m, pts, rads, k, tag) {
    for (let i = 0; i < pts.length - 1; i++) m.add(S.cone(pts[i], pts[i + 1], rads[i], rads[i + 1]), k, tag);
  }
  function sub3(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  /** find z of the surface at (x, y) marching from the front; returns null if missed */
  function surfZ(fn, x, y, z0, z1) {
    let z = z0 == null ? 0.3 : z0; const zEnd = z1 == null ? -0.2 : z1;
    let prev = fn(x, y, z);
    for (; z > zEnd; z -= 0.003) {
      const d = fn(x, y, z - 0.003);
      if (d < 0 && prev >= 0) { let a = z, b = z - 0.003; for (let i = 0; i < 12; i++) { const c = (a + b) / 2; if (fn(x, y, c) < 0) b = c; else a = c; } return (a + b) / 2; }
      prev = d;
    }
    return null;
  }
  function surfNormal(fn, x, y, z) {
    const e = 0.002;
    const gx = fn(x + e, y, z) - fn(x - e, y, z), gy = fn(x, y + e, z) - fn(x, y - e, z), gz = fn(x, y, z + e) - fn(x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1; return [gx / l, gy / l, gz / l];
  }
  /** project a point onto the surface along the gradient, then lift by `lift` */
  function onSurf(fn, p, lift) {
    let [x, y, z] = p;
    for (let i = 0; i < 6; i++) { const d = fn(x, y, z), n = surfNormal(fn, x, y, z); x -= n[0] * d; y -= n[1] * d; z -= n[2] * d; }
    const n = surfNormal(fn, x, y, z);
    return [x + n[0] * lift, y + n[1] * lift, z + n[2] * lift];
  }

  /* ======================= HEAD ======================= */
  function headModel(g, face) {
    const m = S.model(), f = g === 'f';
    const soft = face === 1, sharp = face === 2;
    const SK = tg('skin', 'head');
    // cranium
    m.add(S.roundBox(0, 1.05, -0.012, f ? 0.144 : 0.152, f ? 0.152 : 0.158, f ? 0.146 : 0.152, f ? 0.128 : 0.122), 0, SK);
    // lower face / jaw mass
    const jw = f ? (sharp ? 0.112 : soft ? 0.128 : 0.12) : (sharp ? 0.126 : soft ? 0.146 : 0.138);
    m.add(S.roundBox(0, f ? 0.948 : 0.942, 0.018, jw, f ? 0.075 : 0.082, f ? 0.116 : 0.124, f ? (sharp ? 0.055 : 0.07) : (sharp ? 0.05 : soft ? 0.08 : 0.068)), 0.07, SK);
    // cheeks (full, rounded per reference)
    const cy = f ? 0.952 : 0.938, cr = soft ? 1.12 : sharp ? 0.85 : 1;
    [-1, 1].forEach((s) => m.add(S.ellipsoid(s * (f ? 0.078 : 0.086), cy, f ? 0.072 : 0.075, 0.064 * cr, 0.054 * cr, 0.058), 0.05, SK));
    if (sharp) [-1, 1].forEach((s) => m.add(S.ellipsoid(s * 0.1, 0.985, 0.075, 0.04, 0.022, 0.04), 0.03, SK));
    // chin
    m.add(S.ellipsoid(0, f ? 0.882 : 0.876, f ? 0.074 : 0.078, f ? 0.044 : 0.056, f ? 0.028 : 0.032, f ? 0.044 : 0.05), 0.05, SK);
    // brow ridge
    m.add(S.cone([-0.09, f ? 1.062 : 1.058, f ? 0.114 : 0.12], [0.09, f ? 1.062 : 1.058, f ? 0.114 : 0.12], f ? 0.02 : 0.026), 0.05, SK);
    // nose: bridge, tip, wings
    if (f) {
      m.add(S.cone([0, 1.03, 0.128], [0, 0.976, 0.16], 0.013, 0.016), 0.025, SK);
      m.add(S.ellipsoid(0, 0.965, 0.164, 0.022, 0.021, 0.021), 0.016, SK);
      [-1, 1].forEach((s) => m.add(S.ellipsoid(s * 0.019, 0.958, 0.15, 0.013, 0.012, 0.013), 0.012, SK));
    } else {
      m.add(S.cone([0, 1.035, 0.132], [0, 0.975, 0.172], 0.017, 0.023), 0.025, SK);
      m.add(S.ellipsoid(0, 0.958, 0.176, 0.031, 0.029, 0.029), 0.02, SK);
      [-1, 1].forEach((s) => m.add(S.ellipsoid(s * 0.027, 0.95, 0.16, 0.019, 0.016, 0.017), 0.014, SK));
    }
    // ears
    [-1, 1].forEach((s) => {
      m.add(S.ellipsoid(s * (f ? 0.152 : 0.16), 0.985, -0.012, f ? 0.02 : 0.024, f ? 0.048 : 0.058, f ? 0.036 : 0.044, [0, s * 0.38, s * 0.08]), 0.018, tg('skin', 'head'));
    });
    // lips (female sculpted, male subtle)
    if (f) {
      m.add(S.ellipsoid(0, 0.911, 0.119, 0.025, 0.0085, 0.012, [-0.25, 0, 0]), 0.006, tg('lips', 'head'));
      m.add(S.ellipsoid(0, 0.898, 0.117, 0.022, 0.0095, 0.012, [0.2, 0, 0]), 0.006, tg('lips', 'head'));
    } else {
      m.add(S.ellipsoid(0, 0.897, 0.126, 0.024, 0.008, 0.01), 0.01, tg('lips', 'head'));
    }
    // neck (goes down inside the collar so head turns never show a seam)
    m.add(S.cone([0, 0.70, -0.018], [0, 0.93, -0.02], f ? 0.05 : 0.06), 0.05, SK);
    // eye sockets, nostrils, ear bowls
    const ey = f ? 1.0 : 0.998, ex = f ? 0.062 : 0.064;
    [-1, 1].forEach((s) => m.sub(S.ellipsoid(s * ex, ey, f ? 0.142 : 0.146, f ? 0.044 : 0.046, f ? 0.036 : 0.035, 0.03), 0.022));
    [-1, 1].forEach((s) => m.sub(S.sphere(s * (f ? 0.01 : 0.014), f ? 0.952 : 0.942, f ? 0.162 : 0.176, f ? 0.005 : 0.0075), 0.006));
    [-1, 1].forEach((s) => m.sub(S.ellipsoid(s * (f ? 0.166 : 0.176), 0.983, -0.004, 0.011, f ? 0.028 : 0.034, f ? 0.02 : 0.025, [0, s * 0.38, 0]), 0.008));
    // mouth corners
    [-1, 1].forEach((s) => m.sub(S.sphere(s * (f ? 0.031 : 0.034), f ? 0.905 : 0.902, f ? 0.135 : 0.14, 0.006), 0.012));
    m._eye = { x: ex, y: ey, z: f ? 0.112 : 0.115, rx: f ? 0.034 : 0.035, ry: f ? 0.04 : 0.039, rz: 0.026 };
    return m;
  }

  /* ======================= HAIR ======================= */
  function hairCap(m, g, inflate, front) {
    const f = g === 'f';
    const H = tg('hair', 'head');
    m.add(S.roundBox(0, 1.052, -0.014, (f ? 0.144 : 0.152) + inflate, (f ? 0.152 : 0.158) + inflate, (f ? 0.146 : 0.152) + inflate, (f ? 0.128 : 0.122) + inflate * 0.9), 0, H);
    m.inter(S.plane(0, f ? 0.86 : 0.9, 0, 0, -1, 0), 0.02);
    // face opening and ears
    m.sub(S.ellipsoid(0, 0.93, 0.13, 0.172, front || 0.18, 0.16), 0.045);
    [-1, 1].forEach((s) => m.sub(S.ellipsoid(s * 0.175, 0.965, 0.0, 0.06, f ? 0.06 : 0.075, f ? 0.06 : 0.072), 0.025));
    return H;
  }
  function hairModel(g, style) {
    const m = S.model(), f = g === 'f';
    const H = tg('hair', 'head');
    if (!f && style === 0) {
      // pompadour: big clumps rising from the hairline, rolling up and back (reference)
      hairCap(m, g, 0.014, 0.18);
      const xs = [-0.11, -0.055, 0.0, 0.055, 0.105];
      xs.forEach((x, i) => {
        const lift = 1 - Math.abs(x + 0.01) * 2.6, fw = i === 1 || i === 2 ? 0.012 : 0;
        strand(m, [[x * 0.92, 1.1, 0.128], [x * 1.04, 1.17 + 0.018 * lift, 0.162 + fw], [x * 1.04, 1.222 + 0.02 * lift, 0.09], [x * 0.94, 1.228 + 0.01 * lift, -0.035], [x * 0.8, 1.17, -0.15]], [0.026, 0.046, 0.05, 0.047, 0.034], 0.008, H);
      });
      // short sides swept back above the ears
      [-1, 1].forEach((s) => strand(m, [[s * 0.138, 1.12, 0.095], [s * 0.15, 1.12, 0.0], [s * 0.135, 1.09, -0.1]], [0.022, 0.03, 0.028], 0.02, H));
    } else if (!f && style === 1) {
      // slick back
      hairCap(m, g, 0.014, 0.178);
      [-0.1, -0.05, 0, 0.05, 0.1].forEach((x) => strand(m, [[x * 0.95, 1.12, 0.135], [x, 1.215, 0.11], [x, 1.235, 0.0], [x * 0.95, 1.2, -0.12], [x * 0.9, 1.1, -0.17]], [0.025, 0.04, 0.042, 0.04, 0.03], 0.012, H));
      [-0.075, -0.025, 0.025, 0.075].forEach((x) => { m.sub(S.cone([x, 1.21, 0.13], [x, 1.245, 0.0], 0.006), 0.01); m.sub(S.cone([x, 1.245, 0.0], [x * 0.95, 1.205, -0.13], 0.006), 0.01); });
    } else if (!f && style === 2) {
      // curls
      hairCap(m, g, 0.022, 0.172);
      const n = 70;
      for (let i = 0; i < n; i++) {
        const yv = 1 - (i + 0.5) / n * 1.1, r = Math.sqrt(Math.max(0, 1 - yv * yv)), th = i * 2.39996;
        const x = Math.cos(th) * r, z = Math.sin(th) * r, y = yv;
        const px = x * 0.17, py = 1.05 + y * 0.17, pz = z * 0.17 - 0.014;
        if (py < 0.98 || (pz > 0.08 && py < 1.12)) continue;
        m.add(S.sphere(px * 1.02, py + 0.01, pz, 0.034 + (i % 3) * 0.004), 0.008, H);
      }
    } else if (!f && style === 3) {
      // crop
      hairCap(m, g, 0.011, 0.18);
      [-0.08, -0.03, 0.02, 0.07].forEach((x) => m.add(S.ellipsoid(x, 1.13, 0.12, 0.03, 0.02, 0.02), 0.012, H));
    } else if (f && style === 0) {
      // long waves
      hairCap(m, g, 0.02, 0.17);
      m.add(S.roundBox(0, 0.92, -0.1, 0.15, 0.2, 0.06, 0.06), 0.06, H);
      [-1, 1].forEach((s) => {
        for (let i = 0; i < 3; i++) strand(m, [[s * (0.1 + i * 0.03), 1.14, 0.09 - i * 0.05], [s * (0.165 + i * 0.01), 1.0, 0.04 - i * 0.05], [s * (0.15 + i * 0.015), 0.86, 0.0 - i * 0.04], [s * (0.165 + i * 0.01), 0.74, -0.03 - i * 0.03]], [0.035, 0.04, 0.036, 0.03], 0.015, H);
      });
      [-0.1, -0.05, 0, 0.05, 0.1].forEach((x) => strand(m, [[x, 1.0, -0.15], [x * 1.1, 0.86, -0.16], [x * 1.05, 0.74, -0.13]], [0.045, 0.042, 0.035], 0.02, H));
      strand(m, [[-0.11, 1.135, 0.14], [0.0, 1.18, 0.15], [0.09, 1.17, 0.12], [0.15, 1.08, 0.08]], [0.03, 0.04, 0.035, 0.03], 0.02, H);
    } else if (f && style === 1) {
      // bob
      hairCap(m, g, 0.022, 0.165);
      [-1, 1].forEach((s) => m.add(S.ellipsoid(s * 0.13, 0.97, 0.0, 0.07, 0.12, 0.14), 0.05, H));
      m.add(S.ellipsoid(0, 0.98, -0.08, 0.16, 0.13, 0.1), 0.05, H);
      m.inter(S.plane(0, 0.875, 0, 0, -1, 0), 0.015);
      m.sub(S.ellipsoid(0, 0.93, 0.2, 0.13, 0.15, 0.12), 0.03);
      strand(m, [[-0.13, 1.13, 0.12], [-0.02, 1.17, 0.155], [0.1, 1.16, 0.13]], [0.03, 0.04, 0.035], 0.02, H);
    } else if (f && style === 2) {
      // chignon: voluminous waves swept from a side part, bun at the back (reference)
      hairCap(m, g, 0.016, 0.168);
      const SW = [
        [[[-0.045, 1.205, 0.118], [0.04, 1.17, 0.158], [0.12, 1.122, 0.128], [0.166, 1.045, 0.058], [0.158, 0.985, -0.02]], [0.03, 0.043, 0.046, 0.04, 0.03]],
        [[[-0.04, 1.238, 0.06], [0.05, 1.228, 0.104], [0.132, 1.182, 0.072], [0.178, 1.095, 0.0], [0.15, 1.06, -0.1]], [0.034, 0.046, 0.046, 0.04, 0.034]],
        [[[-0.05, 1.2, 0.12], [-0.118, 1.152, 0.112], [-0.164, 1.065, 0.062], [-0.162, 0.99, -0.015]], [0.03, 0.042, 0.04, 0.03]],
        [[[-0.06, 1.238, 0.052], [-0.14, 1.192, 0.022], [-0.176, 1.1, -0.06], [-0.12, 1.07, -0.16]], [0.034, 0.044, 0.042, 0.034]],
        [[[0.02, 1.25, -0.02], [0.1, 1.2, -0.1], [0.05, 1.12, -0.18]], [0.04, 0.045, 0.036]],
        [[[-0.03, 1.25, -0.02], [-0.1, 1.2, -0.1], [-0.05, 1.12, -0.18]], [0.04, 0.045, 0.036]]
      ];
      SW.forEach(([pts, rr]) => strand(m, pts, rr, 0.009, H));
      m.add(S.torus(0, 1.085, -0.19, 0.042, 0.03, [1.2, 0, 0]), 0.012, H);
      m.add(S.sphere(0, 1.09, -0.205, 0.042), 0.012, H);
    } else {
      // ponytail
      hairCap(m, g, 0.014, 0.17);
      strand(m, [[0, 1.14, -0.16], [0, 1.08, -0.21], [0, 0.95, -0.22], [0, 0.83, -0.2]], [0.04, 0.05, 0.042, 0.025], 0.02, H);
      m.add(S.torus(0, 1.12, -0.165, 0.028, 0.012, [1.1, 0, 0]), 0.01, tg('tie', 'head'));
      strand(m, [[-0.12, 1.13, 0.13], [0, 1.175, 0.15], [0.12, 1.14, 0.12]], [0.025, 0.035, 0.025], 0.02, H);
    }
    return m;
  }

  /* ======================= BODY + CLOTHES ======================= */
  /** outfit → shape spec (geometry-relevant only; colors applied later) */
  function shapeOf(app) {
    const o = L.Char.outfitOf(app);
    const g = app.gender === 'f' ? 'f' : 'm';
    const t = o.type;
    const sp = { g, t, long: !!o.long, key: g + ':' + t + (o.long ? 'L' : '') };
    sp.rolled = t === 'vest' || t === 'shirt';
    sp.jacket = ['suit', 'double', 'tux', 'coat', 'jacket'].includes(t);
    sp.skirt = g === 'f' && (t === 'vest' || t === 'dress');
    sp.tie = (t === 'vest' || t === 'suit' || t === 'double' || t === 'coat') && !(g === 'f' && t !== 'vest');
    return sp;
  }
  function bodyModel(sp) {
    const m = S.model(), f = sp.g === 'f', J = joints(sp.g);
    const LR = [[1, 'L'], [-1, 'R']];
    // ---- legs / shoes
    LR.forEach(([s, k]) => {
      const up = J['upLeg.' + k], kn = J['lowLeg.' + k], an = J['foot.' + k];
      const trousers = !f || sp.t === 'jacket' || sp.t === 'coat';
      const rT = trousers ? (f ? 0.064 : 0.074) : 0.056, rK = trousers ? (f ? 0.056 : 0.066) : 0.043, rA = trousers ? (f ? 0.05 : 0.06) : 0.031;
      m.add(S.cone([up[0], up[1] + 0.02, up[2]], kn, rT, rK), 0.03, tg('leg', 'upLeg.' + k));
      m.add(S.cone(kn, [an[0], an[1] + (trousers ? 0.0 : 0.01), an[2]], rK, rA), 0.03, tg('leg', 'lowLeg.' + k));
      if (f) {
        m.add(S.roundBox(s * 0.076, 0.03, 0.035, 0.036, 0.028, 0.075, 0.026), 0.02, tg('shoe', 'foot.' + k));
        m.add(S.ellipsoid(s * 0.076, 0.03, 0.09, 0.036, 0.028, 0.035), 0.02, tg('shoe', 'foot.' + k));
        m.add(S.roundBox(s * 0.076, 0.022, -0.03, 0.02, 0.022, 0.016, 0.006), 0.01, tg('heel', 'foot.' + k));
        m.add(S.ellipsoid(an[0], 0.065, -0.005, 0.034, 0.03, 0.036), 0.02, tg('leg', 'foot.' + k));
      } else {
        m.add(S.roundBox(s * 0.088, 0.038, 0.03, 0.05, 0.038, 0.088, 0.034), 0.025, tg('shoe', 'foot.' + k));
        m.add(S.ellipsoid(s * 0.088, 0.04, 0.085, 0.05, 0.04, 0.05), 0.02, tg('shoe', 'foot.' + k));
      }
    });
    // ---- pelvis / torso / chest / shoulders
    m.add(S.ellipsoid(0, 0.45, 0, f ? 0.142 : 0.165, f ? 0.088 : 0.09, f ? 0.104 : 0.112), 0.05, tg('pelvis', 'hips'));
    m.add(S.roundBox(0, f ? 0.565 : 0.57, 0, f ? 0.108 : 0.155, f ? 0.1 : 0.12, f ? 0.08 : 0.102, f ? 0.07 : 0.085), f ? 0.035 : 0.06, tg('torso', 'spine'));
    m.add(S.ellipsoid(0, 0.655, 0.01, f ? 0.138 : 0.172, f ? 0.088 : 0.098, f ? 0.098 : 0.118), f ? 0.035 : 0.06, tg('chest', 'chest'));
    if (f) [-1, 1].forEach((s) => m.add(S.ellipsoid(s * 0.05, 0.638, 0.052, 0.054, 0.048, 0.05), 0.045, tg('chest', 'chest')));
    m.add(S.ellipsoid(0, 0.735, -0.012, f ? 0.085 : 0.1, 0.035, f ? 0.06 : 0.07), 0.05, tg('chest', 'chest'));
    LR.forEach(([s, k]) => m.add(S.ellipsoid(s * (f ? 0.122 : 0.148), 0.703, -0.004, f ? 0.06 : 0.072, f ? 0.048 : 0.056, f ? 0.06 : 0.072), 0.05, tg('shoulder', 'clav.' + k)));
    // jacket / coat shoulders are a touch squarer
    if (sp.jacket) LR.forEach(([s, k]) => m.add(S.ellipsoid(s * (f ? 0.13 : 0.158), 0.712, -0.004, f ? 0.056 : 0.066, 0.045, f ? 0.06 : 0.07), 0.04, tg('shoulder', 'clav.' + k)));
    // ---- collar
    const dress = sp.t === 'dress';
    if (sp.t === 'coat') m.add(S.torus(0, 0.762, -0.006, f ? 0.07 : 0.078, 0.02, [-0.32, 0, 0]), 0.02, tg('lapel', 'chest'));
    // ---- arms
    LR.forEach(([s, k]) => {
      const ua = J['upperArm.' + k], fa = J['foreArm.' + k], hd = J['hand.' + k];
      const sleeve = !sp.rolled && !dress;
      const rU = f ? 0.042 : 0.05, rE = f ? 0.037 : 0.046;
      m.add(S.cone([ua[0] - s * 0.01, ua[1] + 0.01, ua[2]], fa, rU + (sleeve ? 0.004 : 0), rE + (sleeve ? 0.003 : 0)), 0.03, tg('uarm', 'upperArm.' + k));
      const dir = sub3(fa, ua), dl = Math.hypot(dir[0], dir[1], dir[2]);
      const wr = [hd[0] - s * 0.002, hd[1] + 0.012, hd[2]];
      if (sp.rolled) {
        const c = [ua[0] + dir[0] * 0.86, ua[1] + dir[1] * 0.86, ua[2] + dir[2] * 0.86];
        m.add(S.torus(c[0], c[1], c[2], rE * 0.92, f ? 0.014 : 0.017, [0, 0, Math.asin(clamp(dir[0] / dl, -1, 1)) * -1 * -1]), 0.012, tg('cuff', 'upperArm.' + k));
        m.add(S.cone(fa, wr, f ? 0.031 : 0.037, f ? 0.024 : 0.03), 0.03, tg('farm', 'foreArm.' + k));
      } else if (dress) {
        m.add(S.cone(fa, wr, f ? 0.031 : 0.037, f ? 0.024 : 0.03), 0.03, tg('farm', 'foreArm.' + k));
      } else {
        m.add(S.cone(fa, [wr[0], wr[1] + 0.008, wr[2]], f ? 0.04 : 0.046, f ? 0.034 : 0.041), 0.03, tg('farm', 'foreArm.' + k));
        const d2 = sub3(wr, fa), l2 = Math.hypot(d2[0], d2[1], d2[2]);
        m.add(S.torus(wr[0], wr[1] + 0.004, wr[2], f ? 0.026 : 0.031, 0.008, [0, 0, Math.asin(clamp(d2[0] / l2, -1, 1))]), 0.006, tg('cuff', 'foreArm.' + k));
      }
      // mitten hand with a thumb (reference style)
      m.add(S.ellipsoid(hd[0] + s * 0.006, hd[1] - 0.05, hd[2] + 0.004, f ? 0.021 : 0.026, f ? 0.045 : 0.052, f ? 0.032 : 0.038, [0, 0, s * 0.1]), 0.022, tg('hand', 'hand.' + k));
      m.add(S.cone([hd[0] - s * 0.008, hd[1] - 0.022, hd[2] + (f ? 0.024 : 0.03)], [hd[0] - s * 0.012, hd[1] - 0.05, hd[2] + (f ? 0.036 : 0.046)], f ? 0.011 : 0.014, f ? 0.009 : 0.012), 0.012, tg('hand', 'hand.' + k));
    });
    // ---- garment-specific volumes
    const T2 = sp.t;
    if (T2 === 'tux') {
      [-1, 1].forEach((s) => m.add(S.ellipsoid(s * 0.022, 0.742, 0.085, 0.022, 0.013, 0.009, [0, 0, s * 0.15]), 0.006, tg('tie', 'chest')));
      m.add(S.sphere(0, 0.742, 0.09, 0.009), 0.004, tg('tie', 'chest'));
    }
    if (sp.jacket) {
      [-1, 1].forEach((s) => m.add(S.cone([s * (f ? 0.055 : 0.064), 0.742, f ? 0.072 : 0.082], [s * 0.016, f ? 0.56 : 0.535, f ? 0.1 : 0.118], 0.011, 0.009), 0.012, tg('lapel', 'chest')));
      const coat = T2 === 'coat';
      const bottom = coat ? 0.2 : (f ? 0.38 : 0.345);
      const top = 0.47, cyv = (top + bottom) / 2, hy = (top - bottom) / 2;
      m.add(S.roundBox(0, cyv, 0.0, f ? 0.165 : 0.172, hy, f ? 0.115 : 0.12, 0.06), 0.06, tg('jskirt', 'hips'));
      if (coat) m.add(S.roundBox(0, 0.3, 0.0, 0.18, 0.1, 0.125, 0.07), 0.05, tg('jskirt', 'hips'));
    }
    if (T2 === 'vest' || (T2 === 'shirt' && !f)) {
      // back strap with buckle (vest) / belt (shirt)
      if (T2 === 'vest') {
        m.add(S.roundBox(0, 0.53, -(f ? 0.088 : 0.103), f ? 0.06 : 0.075, 0.011, 0.006, 0.004), 0.004, tg('strap', 'spine'));
        m.add(S.roundBox(0, 0.53, -(f ? 0.094 : 0.109), 0.014, 0.015, 0.005, 0.003), 0.002, tg('buckle', 'spine'));
      }
    }
    if (sp.skirt) {
      if (T2 === 'dress' && sp.long) {
        m.add(S.roundBox(0, 0.42, 0, 0.16, 0.07, 0.115, 0.075), 0.06, tg('skirt', 'hips'));
        m.add(S.roundBox(0, 0.2, 0.005, 0.17, 0.17, 0.13, 0.09), 0.08, tg('skirt', 'hips'));
      } else if (T2 === 'dress') {
        m.add(S.roundBox(0, 0.42, 0, 0.16, 0.07, 0.115, 0.075), 0.06, tg('skirt', 'hips'));
        m.add(S.roundBox(0, 0.3, 0.005, 0.158, 0.075, 0.118, 0.075), 0.07, tg('skirt', 'hips'));
      } else {
        m.add(S.roundBox(0, 0.415, 0, 0.146, 0.072, 0.106, 0.07), 0.05, tg('skirt', 'hips'));
        m.add(S.roundBox(0, 0.29, 0.004, 0.118, 0.075, 0.09, 0.065), 0.06, tg('skirt', 'hips'));
        m.sub(S.roundBox(0, 0.235, -0.1, 0.007, 0.04, 0.03, 0.003), 0.004);
      }
    }
    return m;
  }
  const VEST = { vY: 0.6, slope: 0.42, armM: 0.13, armF: 0.106 };
  function vestHem(x, z) {
    const ax = Math.abs(x);
    if (z < 0.02) return 0.482;
    if (ax > 0.085) return 0.478;
    if (ax > 0.028) return lerp(0.452, 0.478, (ax - 0.028) / 0.057);
    return lerp(0.47, 0.452, ax / 0.028);
  }
  /** maps a sculpt tag + position to a color region */
  function regionOf(sp, tag, x, y, z) {
    const r = tag ? tag.r : 'torso', f = sp.g === 'f', T2 = sp.t, ax = Math.abs(x);
    switch (r) {
      case 'shoe': return y < 0.01 ? 9 : 4;
      case 'heel': return 9;
      case 'leg': return (!f || T2 === 'jacket' || T2 === 'coat') ? 3 : 8;
      case 'hand': return 0;
      case 'tie': return 5;
      case 'strap': return 7;
      case 'buckle': return 10;
      case 'collar': return T2 === 'dress' ? 1 : 2;
      case 'lapel': return T2 === 'tux' ? 11 : 1;
      case 'jskirt': return 1;
      case 'skirt': return T2 === 'dress' ? 1 : 3;
      case 'cuff': return 2;
      case 'uarm': if (T2 === 'dress') return y > 0.64 ? 1 : 0; return sp.rolled ? 2 : 1;
      case 'farm': return sp.rolled || T2 === 'dress' ? 0 : 1;
    }
    // torso family: pelvis, torso, chest, shoulder
    if (T2 === 'dress') return (y > 0.69 && z > 0.02 && ax < (y - 0.69) * 1.1 + 0.035) ? 0 : 1;
    if (T2 === 'shirt') {
      if (y > 0.67 && z > 0.02 && ax < (y - 0.67) * 0.55) return 0;           // open collar
      if (y < 0.488 && y > 0.462) return (z > 0.06 && ax < 0.014) ? 10 : 7; // belt
      return y < 0.475 ? 3 : 2;
    }
    if (T2 === 'vest') {
      if (z > 0.02 && y > VEST.vY && ax < (y - VEST.vY) * VEST.slope) return 2;
      if (ax > (f ? VEST.armF : VEST.armM) && y > 0.6) return 2;
      if (y < vestHem(x, z)) return 3;
      return 1;
    }
    // jackets / coats
    const vY = f ? 0.56 : 0.535;
    if (z > 0.02 && y > vY && ax < (y - vY) * (f ? 0.34 : 0.3)) return (T2 === 'jacket' && f) ? 2 : 2;
    return 1;
  }

  /* ======================= mesh building + caches ======================= */
  const RES = { low: { head: 0.0178, body: 0.0248, hair: 0.0194 }, medium: { head: 0.0115, body: 0.0155, hair: 0.012 }, high: { head: 0.0096, body: 0.0128, hair: 0.0098 } };
  const HEAD_DROP = 0.035;
  const cache = new Map();
  // level-of-detail cap: small on-screen characters (negotiation room, portraits) never use the densest mesh
  const LOD_ORDER = { low: 0, medium: 1, high: 2 };
  let lodCap = null;
  function res() { let lv = (G.ok && G.prof().char) || 'medium'; if (lodCap && LOD_ORDER[lv] > LOD_ORDER[lodCap]) lv = lodCap; return RES[lv]; }
  function withLod(cap, fn) { const prev = lodCap; lodCap = cap || null; try { return fn(); } finally { lodCap = prev; } }
  function aoOf(fn, P, N, n, k) {
    const ao = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2];
      let occ = 0, w = 1;
      for (let s = 1; s <= 4; s++) { const h = 0.0075 * s; occ += Math.max(0, h - fn(x + nx * h, y + ny * h, z + nz * h)) * w; w *= 0.6; }
      ao[i] = clamp(1 - occ * (k || 10), 0, 1);
    }
    return ao;
  }
  function meshModel(model, bmin, bmax, h, aoK) {
    const fn = (x, y, z) => model.eval(x, y, z);
    const m = S.mesh(fn, bmin, bmax, h);
    const n = m.vcount, tags = new Array(n);
    for (let i = 0; i < n; i++) tags[i] = model.tagAt(m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]);
    m.tags = tags;
    m.ao = aoOf(fn, m.pos, m.nrm, n, aoK);
    m.fn = fn;
    return m;
  }
  function getHead(g, face) {
    const r = res(), key = 'h:' + g + face + ':' + r.head;
    if (cache.has(key)) return cache.get(key);
    const model = headModel(g, face);
    const d = meshModel(model, [-0.21, 0.7, -0.2], [0.21, 1.22, 0.22], r.head, 11);
    d.eye = model._eye; d.model = model;
    d.reg = new Uint8Array(d.vcount);
    d.reg.fill(0);
    cache.set(key, d); return d;
  }
  function getHair(g, style) {
    const r = res(), key = 'r:' + g + style + ':' + r.hair;
    if (cache.has(key)) return cache.get(key);
    const model = hairModel(g, style);
    const d = meshModel(model, [-0.24, 0.68, -0.3], [0.24, 1.36, 0.25], r.hair, 14);
    d.reg = new Uint8Array(d.vcount);
    for (let i = 0; i < d.vcount; i++) d.reg[i] = d.tags[i] && d.tags[i].r === 'tie' ? 5 : 14;
    cache.set(key, d); return d;
  }
  function getBody(sp) {
    const r = res(), key = 'b:' + sp.key + ':' + r.body;
    if (cache.has(key)) return cache.get(key);
    const model = bodyModel(sp);
    const d = meshModel(model, [-0.34, -0.01, -0.2], [0.34, 0.82, 0.21], r.body, 9);
    const n = d.vcount, J = joints(sp.g);
    d.reg = new Uint8Array(n);
    d.si = new Uint16Array(n * 4); d.sw = new Float32Array(n * 4);
    const p = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      p[0] = d.pos[i * 3]; p[1] = d.pos[i * 3 + 1]; p[2] = d.pos[i * 3 + 2];
      const tag = d.tags[i];
      d.reg[i] = regionOf(sp, tag, p[0], p[1], p[2]);
      const pb = (tag && tag.b) || 'spine';
      const cands = [pb].concat(PARENT[pb] && PARENT[pb] !== 'root' ? [PARENT[pb]] : [], CHILDREN[pb]);
      const ds = cands.map((b) => segDist(p, J[b], J._tail[b]) - (b === pb ? 0.012 : 0));
      const dmin = Math.min.apply(null, ds);
      let ws = cands.map((b, j) => { const w = Math.max(0, 1 - (ds[j] - dmin) / 0.045); return [BONES.indexOf(b), w * w]; }).filter((x) => x[1] > 0.001);
      ws.sort((a, b) => b[1] - a[1]); ws = ws.slice(0, 4);
      const tot = ws.reduce((a, x) => a + x[1], 0) || 1;
      for (let j = 0; j < 4; j++) { const w = ws[j]; d.si[i * 4 + j] = w ? w[0] : 0; d.sw[i * 4 + j] = w ? w[1] / tot : 0; }
    }
    d.sp = sp;
    cache.set(key, d); return d;
  }
  A.cacheSize = () => cache.size;

  /* ======================= colors / materials per region ======================= */
  // region: 0 skin, 1 main garment, 2 shirt, 3 trousers/skirt, 4 shoes, 5 tie/accent, 6 lips, 7 leather, 8 tights, 9 sole, 10 gold, 11 satin lapel, 14 hair
  function palette(app) {
    const o = L.Char.outfitOf(app);
    const f = app.gender === 'f';
    const skin = L.Char.SKINS[app.skin] || L.Char.SKINS[1];
    const hair = L.Char.HAIR_COLORS[app.hairColor] || L.Char.HAIR_COLORS[1];
    const lips = f ? '#A3343C' : G.mix(skin, '#8a4a3c', 0.35);
    const pin = o.type === 'vest' || o.pin;
    const C = {
      0: [G.lin(skin), [0.52, 0, 3]],
      1: [G.lin(o.main), [o.velvet ? 0.9 : 0.78, 0, o.velvet ? 2 : pin ? 1 : 8]],
      2: [G.lin(o.shirt), [0.62, 0, 8]],
      3: [G.lin(o.pants), [0.8, 0, 8]],
      4: [G.lin(o.shoes), [0.28, 0, 9]],
      5: [G.lin(o.tie || o.acc), [0.42, 0, 8]],
      6: [G.lin(lips), [0.36, 0, 3]],
      7: [G.mix(o.shoes, '#3a2418', 0.5), [0.42, 0, 9]],
      8: [G.lin(f ? '#2A2329' : o.pants), [0.5, 0, 2]],
      9: [G.lin('#17120F'), [0.85, 0, 0]],
      10: [G.lin('#C9A24E'), [0.28, 1, 0]],
      11: [G.mul(o.acc === '#171C22' ? '#171C22' : o.main, 0.8), [0.35, 0, 8]],
      14: [G.lin(hair), [0.48, 0, 7]]
    };
    return { C, o, skin, hair };
  }
  function colorize(d, pal, opts) {
    const n = d.vcount, col = new Float32Array(n * 3), mp = new Float32Array(n * 3);
    const stubble = opts && opts.stubble, hairLin = G.lin(pal.hair), lips = opts && opts.lips, lipC = pal.C[6][0];
    for (let i = 0; i < n; i++) {
      const r = d.reg[i]; const e = pal.C[r] || pal.C[1];
      let c0 = e[0][0], c1 = e[0][1], c2 = e[0][2];
      if (lips && r === 0) {
        const x = d.pos[i * 3], y = d.pos[i * 3 + 1], z = d.pos[i * 3 + 2];
        if (z > 0.08 && Math.abs(y - lips.y) < 0.03) {
          const up = y > lips.y, hh = up ? 0.0115 - 0.0035 * Math.exp(-(x * x) / 0.00005) : 0.0125;
          const e = (x / lips.w) * (x / lips.w) + ((y - lips.y) / hh) * ((y - lips.y) / hh);
          const w = (1 - sm(0.65, 1.0, e)) * lips.k;
          c0 = lerp(c0, lipC[0], w); c1 = lerp(c1, lipC[1], w); c2 = lerp(c2, lipC[2], w);
        }
      }
      if (stubble && r === 0) {
        const x = d.pos[i * 3], y = d.pos[i * 3 + 1], z = d.pos[i * 3 + 2];
        const w = sm(0.975, 0.94, y + Math.abs(x) * 0.25) * sm(-0.04, 0.03, z) * sm(0.8, 0.86, y) * 0.45;
        c0 = lerp(c0, hairLin[0], w); c1 = lerp(c1, hairLin[1], w); c2 = lerp(c2, hairLin[2], w);
      }
      const ao = d.ao[i], k = r === 14 ? 0.35 + 0.65 * ao : r === 0 || r === 6 ? 0.55 + 0.45 * ao : 0.42 + 0.58 * ao;
      // warm the occlusion on skin (subsurface feel)
      if (r === 0 || r === 6) { col[i * 3] = c0 * (0.15 + 0.85 * k); col[i * 3 + 1] = c1 * k * k; col[i * 3 + 2] = c2 * k * k; }
      else { col[i * 3] = c0 * k; col[i * 3 + 1] = c1 * k; col[i * 3 + 2] = c2 * k; }
      mp[i * 3] = e[1][0]; mp[i * 3 + 1] = e[1][1]; mp[i * 3 + 2] = e[1][2];
    }
    return { col, mp };
  }
  function attrsOf(d) {
    if (d.attrs) return d.attrs;
    d.attrs = { position: new T.BufferAttribute(d.pos, 3), normal: new T.BufferAttribute(d.nrm, 3), index: new T.BufferAttribute(d.idx, 1) };
    if (d.si) { d.attrs.skinIndex = new T.Uint16BufferAttribute(d.si, 4); d.attrs.skinWeight = new T.BufferAttribute(d.sw, 4); }
    const g = new T.BufferGeometry(); g.setAttribute('position', d.attrs.position); g.computeBoundingSphere(); d.bs = g.boundingSphere;
    return d.attrs;
  }
  function geoFrom(d, pal, opts) {
    const a = attrsOf(d), g = new T.BufferGeometry();
    g.setAttribute('position', a.position); g.setAttribute('normal', a.normal); g.setIndex(a.index);
    if (a.skinIndex) { g.setAttribute('skinIndex', a.skinIndex); g.setAttribute('skinWeight', a.skinWeight); }
    const c = colorize(d, pal, opts);
    g.setAttribute('color', new T.BufferAttribute(c.col, 3)); g.setAttribute('matp', new T.BufferAttribute(c.mp, 3));
    g.boundingSphere = d.bs.clone();
    return g;
  }

  /* ======================= eyes / face details ======================= */
  const irisMats = new Map();
  function irisMat(col) {
    if (irisMats.has(col)) return irisMats.get(col);
    const tex = G.canvasTex(128, 128, (g, w) => {
      g.fillStyle = '#F3EFE7'; g.fillRect(0, 0, w, w);
      const c = w / 2, R = w * 0.42;
      const gr = g.createRadialGradient(c, c, R * 0.25, c, c, R);
      gr.addColorStop(0, L.util.shade(col, 0.25)); gr.addColorStop(0.7, col); gr.addColorStop(1, L.util.shade(col, -0.45));
      g.fillStyle = gr; g.beginPath(); g.arc(c, c, R, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1;
      for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; g.beginPath(); g.moveTo(c + Math.cos(a) * R * 0.45, c + Math.sin(a) * R * 0.45); g.lineTo(c + Math.cos(a) * R * 0.9, c + Math.sin(a) * R * 0.9); g.stroke(); }
      g.fillStyle = '#0B0908'; g.beginPath(); g.arc(c, c, R * 0.42, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(c + R * 0.32, c - R * 0.34, R * 0.13, 0, Math.PI * 2); g.fill();
    });
    const m = new T.MeshStandardMaterial({ map: tex, roughness: 0.12, metalness: 0, envMapIntensity: 1.2 });
    m.userData.shared = true; tex.userData.shared = true;
    irisMats.set(col, m);
    return m;
  }
  let eyeGeo = null;
  function eyeGeometry() {
    if (eyeGeo) return eyeGeo;
    const g = new T.SphereGeometry(1, 24, 16);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (z > 0) uv.setXY(i, 0.5 + x * 0.5, 0.5 + y * 0.5); else uv.setXY(i, 0.03, 0.5);
    }
    g.userData.shared = true;
    return (eyeGeo = g);
  }
  /** upper lid shell + lash line, in eye-local space (pivot = eye centre) */
  function lidGeometry(e, skin, f, lashCol, s) {
    const B = new G.Builder();
    const hemi = new T.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    B.add(hemi, G.M(0, 0, 0, 0, 0, 0, e.rx * 1.12, e.ry * 1.1, e.rz * 1.25), skin, [0.5, 0, 3]);
    const pts = [];
    for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; pts.push([s * Math.cos(a) * e.rx * 1.12, 0.0, Math.sin(a) * e.rz * 1.25 + 0.001]); }
    if (f) { pts[0] = [s * e.rx * 1.25, 0.008, e.rz * 0.6]; pts.unshift([s * e.rx * 1.42, 0.02, e.rz * 0.3]); }
    const lash = G.loft(pts, (t) => (f ? 0.0045 : 0.0032) * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.05)) + 0.0012, { seg: 6, steps: 24, flat: 0.7, out: [0, 1, 0] });
    B.add(lash, new T.Matrix4(), lashCol, [0.6, 0, 0]);
    hemi.dispose(); lash.dispose();
    return B.build();
  }

  /* ======================= instance ======================= */
  function Inst(app, opts) {
    T = T || window.THREE;
    this.opts = opts || {};
    this.group = new T.Group();
    this.group.name = 'avatar';
    this.t = Math.random() * 10;
    this.gaze = { yaw: 0, pitch: 0, ty: 0, tp: 0, next: 1 };
    this.blink = { t: 0, next: 2 + Math.random() * 2 };
    this.sit = 0; this.sitTarget = 0;
    this.gest = null; this.expr = 'neutral'; this.exprT = 0;
    this.look = null;
    this.set(app);
  }
  Inst.prototype.set = function (app) { return withLod(this.opts.lod, () => this._set(app)); };
  Inst.prototype._set = function (app) {
    app = A.normalize(app);
    const sp = shapeOf(app);
    const key = JSON.stringify(app);
    if (key === this.key) return;
    const prev = this.app;
    this.app = app; this.key = key;
    const pal = palette(app);
    const needRig = !this.rig || this.rig.g !== app.gender;
    if (needRig) this.buildRig(app.gender);
    const R = this.rig;
    // body
    const bd = getBody(sp);
    if (R.body) { R.root.remove(R.body); R.body.geometry.dispose(); }
    const bg = geoFrom(bd, pal);
    R.body = new T.SkinnedMesh(bg, G.mat.std);
    R.body.castShadow = true; R.body.receiveShadow = true; R.body.frustumCulled = false;
    R.root.add(R.body);
    R.body.bind(R.skeleton, new T.Matrix4());
    // head
    const hd = getHead(app.gender, app.face);
    R.headData = hd;
    this.swap(R.headGroup, 'head', geoFrom(hd, pal, { stubble: app.beard === 2 || app.beard === 3, lips: app.gender === 'f' ? { y: 0.905, w: 0.027, k: 1 } : { y: 0.899, w: 0.026, k: 0.45 } }));
    // hair
    const hr = getHair(app.gender, app.hair);
    this.swap(R.headGroup, 'hair', geoFrom(hr, pal));
    // eyes + lids
    this.buildEyes(hd, pal, app);
    this.buildFace(hd, pal, app);
    this.buildAcc(bd, pal, app, sp);
    this.sp = sp;
    if (!prev || prev.gender !== app.gender) this.pose(0);
  };
  Inst.prototype.swap = function (parent, name, geo, mat) {
    const R = this.rig; const old = R[name];
    if (old) { parent.remove(old); if (!old.geometry.userData.shared) old.geometry.dispose(); }
    if (!geo) { R[name] = null; return null; }
    const m = new T.Mesh(geo, mat || G.mat.std);
    m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.name = name;
    parent.add(m); R[name] = m;
    return m;
  };
  Inst.prototype.buildRig = function (g) {
    if (this.rig) { this.group.remove(this.rig.root); G.dispose(this.rig.root); }
    const J = joints(g), bones = {};
    const list = BONES.map((b) => { const bo = new T.Bone(); bo.name = b; bones[b] = bo; return bo; });
    BONES.forEach((b) => {
      const p = J[b], pp = PARENT[b] ? J[PARENT[b]] : [0, 0, 0];
      bones[b].position.set(p[0] - pp[0], p[1] - pp[1], p[2] - pp[2]);
      if (PARENT[b]) bones[PARENT[b]].add(bones[b]);
    });
    const root = new T.Group(); root.name = 'rig';
    root.add(bones.root);
    root.updateMatrixWorld(true);
    const skeleton = new T.Skeleton(list);
    const headGroup = new T.Group(); headGroup.position.set(-J.head[0], -J.head[1] - HEAD_DROP, -J.head[2]); bones.head.add(headGroup);
    const spineGroup = new T.Group(); spineGroup.position.set(-J.spine[0], -J.spine[1], -J.spine[2]); bones.spine.add(spineGroup);
    const chestGroup = new T.Group(); chestGroup.position.set(-J.chest[0], -J.chest[1], -J.chest[2]); bones.chest.add(chestGroup);
    const shadow = G.blob(0.62, 0.42); shadow.position.y = 0.002; root.add(shadow);
    this.group.add(root);
    this.rig = { g, J, bones, root, skeleton, headGroup, spineGroup, chestGroup, shadow };
  };
  Inst.prototype.buildEyes = function (hd, pal, app) {
    const R = this.rig, e = hd.eye, f = app.gender === 'f';
    ['eyeL', 'eyeR'].forEach((nm, i) => {
      const s = i === 0 ? 1 : -1;
      if (!R[nm]) {
        const piv = new T.Group(); piv.position.set(s * e.x, e.y, e.z);
        const ball = new T.Mesh(eyeGeometry(), irisMat(app.eyes)); ball.scale.set(e.rx, e.ry, e.rz);
        const lidP = new T.Group();
        piv.add(ball); piv.add(lidP);
        R.headGroup.add(piv);
        R[nm] = { piv, ball, lidP, lid: null };
      }
      const E = R[nm];
      E.piv.position.set(s * e.x, e.y, e.z);
      E.ball.scale.set(e.rx, e.ry, e.rz);
      E.ball.material = irisMat(app.eyes);
      if (E.lid) { E.lidP.remove(E.lid); E.lid.geometry.dispose(); }
      const lg = lidGeometry(e, G.mul(pal.skin, 0.92), f, f ? '#15100E' : G.mul(pal.hair, 0.6), s);
      E.lid = new T.Mesh(lg, G.mat.std); E.lid.castShadow = false;
      E.lidP.add(E.lid);
      E.piv.rotation.z = s * (f ? 0.06 : -0.05);
    });
  };
  Inst.prototype.buildFace = function (hd, pal, app) {
    const R = this.rig, f = app.gender === 'f', fn = hd.fn;
    const browCol = G.mul(pal.hair, 0.8), dark = f ? '#5E1B22' : G.mix(pal.skin, '#2a120e', 0.65);
    // brows: [inner, mid, outer] heights per style
    const shapes = { 0: [[0.024, 1.04], [0.065, 1.058], [0.112, 1.075]], 1: [[0.026, 1.05], [0.068, 1.056], [0.11, 1.055]], 2: [[0.026, 1.047], [0.07, 1.07], [0.112, 1.058]] };
    const bs = shapes[app.brows] || shapes[0];
    const thick = f ? 0.0085 : 0.0135;
    ['browL', 'browR'].forEach((nm, i) => {
      const s = i === 0 ? 1 : -1;
      const pts = bs.map(([x, y]) => onSurf(fn, [s * x, y + (f ? 0.004 : 0), 0.16], thick * 0.35));
      const B = new G.Builder();
      const geo = G.loft(pts, (t) => thick * (t < 0.15 ? 0.75 + t * 1.6 : 1 - Math.pow(Math.max(0, (t - 0.45) / 0.55), 1.5) * 0.8), { seg: 7, steps: 16, flat: 0.55, out: [0, 0.2, 1] });
      B.add(geo, new T.Matrix4(), browCol, [0.7, 0, 7]); geo.dispose();
      const g = B.build();
      // pivot at the brow centre so expressions can raise/tilt it
      const c = pts[1]; g.translate(-c[0], -c[1], -c[2]);
      const m = this.swap(R.headGroup, nm, g); m.position.set(c[0], c[1], c[2]); m.castShadow = false;
      m.userData.base = c;
    });
    // mouths: neutral / smile / frown (swapped by expression)
    const my = f ? 0.905 : 0.9, mw = f ? 0.028 : 0.03;
    const mk = (curve) => {
      const pts = [-1, -0.5, 0, 0.5, 1].map((u) => onSurf(fn, [u * mw, my + curve(u), 0.16], 0.0015));
      const geo = G.loft(pts, (t) => (f ? 0.0032 : 0.0028) * (0.55 + 0.45 * Math.sin(Math.PI * t)), { seg: 6, steps: 14, flat: 0.6 });
      const B = new G.Builder(); B.add(geo, new T.Matrix4(), dark, [0.85, 0, 0]); geo.dispose(); return B.build();
    };
    this.swap(R.headGroup, 'mouthN', mk((u) => -0.002 * (1 - u * u)));
    this.swap(R.headGroup, 'mouthS', mk((u) => 0.008 * u * u - 0.004));
    this.swap(R.headGroup, 'mouthF', mk((u) => -0.006 * u * u + 0.001));
    ['mouthN', 'mouthS', 'mouthF'].forEach((k) => { R[k].castShadow = false; });
    R.mouthS.visible = false; R.mouthF.visible = false;
    // details merged into one mesh: moustache / beard, glasses, earrings, scar / mole
    const B = new G.Builder();
    const hairC = pal.hair;
    if (!f && (app.beard === 1 || app.beard === 3)) {
      [-1, 1].forEach((s) => {
        const pts = [[-0.006, 0.928], [0.028, 0.925], [0.058, 0.912], [0.075, 0.918], [0.082, 0.934]].map(([x, y]) => onSurf(fn, [s * x, y, 0.17], 0.004));
        const geo = G.loft(pts, (t) => 0.0125 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.9)), 0.7) + 0.0015, { seg: 8, steps: 18, flat: 0.62, out: [0, 0, 1] });
        B.add(geo, new T.Matrix4(), G.mul(hairC, 0.95), [0.55, 0, 7]); geo.dispose();
      });
    }
    if (!f && app.beard === 3) {
      const bm = S.model();
      bm.add(S.roundBox(0, 0.915, 0.035, 0.146, 0.07, 0.112, 0.07), 0, tg('hair', 'head'));
      bm.add(S.ellipsoid(0, 0.868, 0.084, 0.064, 0.04, 0.058), 0.04, tg('hair', 'head'));
      bm.inter(S.plane(0, 0.955, 0, 0, 1, 0), 0.02);
      bm.inter(S.plane(0, 0, -0.02, 0, 0, -1), 0.03);
      bm.sub(S.ellipsoid(0, 0.9, 0.15, 0.035, 0.018, 0.04), 0.01);
      const dd = meshModel(bm, [-0.2, 0.8, -0.1], [0.2, 1.0, 0.2], res().hair * 1.1, 12);
      dd.reg = new Uint8Array(dd.vcount).fill(14);
      const geo = geoFrom(dd, pal);
      B.add(geo, new T.Matrix4(), null, null);
      // keep its own colors: copy from geo
      const off = B.c.length - dd.vcount * 3, cc = geo.attributes.color.array, mm = geo.attributes.matp.array;
      for (let i = 0; i < dd.vcount * 3; i++) { B.c[off + i] = cc[i]; B.m[off + i] = mm[i]; }
      geo.dispose();
    }
    if (app.glasses) {
      const e = hd.eye, gold = f ? '#C9A24E' : '#2A2420';
      [-1, 1].forEach((s) => {
        const ring = new T.TorusGeometry(0.043, 0.0042, 6, 28);
        B.add(ring, G.M(s * e.x, e.y + 0.002, e.z + e.rz + 0.022, 0, s * 0.12, 0, 1, 0.9, 1), gold, [0.3, f ? 1 : 0.2, 0]);
        ring.dispose();
        const arm = G.loft([[s * (e.x + 0.042), e.y + 0.006, e.z + e.rz + 0.018], [s * 0.15, e.y + 0.012, 0.05], [s * 0.158, e.y, -0.03]], 0.0035, { seg: 5, steps: 10 });
        B.add(arm, new T.Matrix4(), gold, [0.3, f ? 1 : 0.2, 0]); arm.dispose();
      });
      const br = G.loft([[-0.022, e.y + 0.008, e.z + e.rz + 0.026], [0, e.y + 0.014, e.z + e.rz + 0.03], [0.022, e.y + 0.008, e.z + e.rz + 0.026]], 0.0035, { seg: 5, steps: 8 });
      B.add(br, new T.Matrix4(), gold, [0.3, f ? 1 : 0.2, 0]); br.dispose();
    }
    if (f && app.acc1) {
      [-1, 1].forEach((s) => {
        const sp = new T.SphereGeometry(0.0115, 12, 8);
        B.add(sp, G.M(s * 0.158, 0.918, 0.0), '#EEE8DC', [0.18, 0, 0]); sp.dispose();
        const lk = new T.SphereGeometry(0.004, 6, 4); B.add(lk, G.M(s * 0.158, 0.933, 0.0), '#C9A24E', [0.3, 1, 0]); lk.dispose();
      });
    }
    if (app.mark) {
      if (f) {
        const p = onSurf(fn, [0.072, 0.93, 0.16], 0.001);
        const sp = new T.SphereGeometry(0.0045, 8, 6); B.add(sp, G.M(p[0], p[1], p[2], 0, 0, 0, 1, 1, 0.5), '#3A2018', [0.6, 0, 0]); sp.dispose();
      } else {
        const scar = G.mul(pal.skin, 0.78);
        [[[-0.1, 0.955], [-0.072, 0.925]], [[-0.1, 0.928], [-0.074, 0.952]]].forEach((seg) => {
          const pts = [seg[0], [(seg[0][0] + seg[1][0]) / 2, (seg[0][1] + seg[1][1]) / 2], seg[1]].map(([x, y]) => onSurf(fn, [x, y, 0.16], 0.0008));
          const geo = G.loft(pts, (t) => 0.0026 * Math.sin(Math.PI * t) + 0.0006, { seg: 5, steps: 8, flat: 0.4 });
          B.add(geo, new T.Matrix4(), scar, [0.4, 0, 0]); geo.dispose();
        });
      }
    }
    this.swap(R.headGroup, 'detail', B.vc ? B.build() : null);
  };
  /** fabric strip that follows the body surface (ties, trims); pts on surface, nrms outward, half-widths */
  function ribbon(pts, nrms, widths, thick) {
    const P = [], I = [], n = pts.length;
    for (let i = 0; i < n; i++) {
      const p = pts[i], nn = nrms[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      const tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2];
      let sx = ty * nn[2] - tz * nn[1], sy = tz * nn[0] - tx * nn[2], sz = tx * nn[1] - ty * nn[0];
      const l = Math.hypot(sx, sy, sz) || 1; sx /= l; sy /= l; sz /= l;
      const w = widths[i], th = thick * 0.5;
      [[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(([ws, ts]) => P.push(p[0] + sx * w * ws + nn[0] * th * ts, p[1] + sy * w * ws + nn[1] * th * ts, p[2] + sz * w * ws + nn[2] * th * ts));
    }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < 4; k++) {
      const a = i * 4 + k, b = i * 4 + (k + 1) % 4, c = (i + 1) * 4 + k, d = (i + 1) * 4 + (k + 1) % 4;
      I.push(a, b, c, b, d, c);
    }
    const e = (n - 1) * 4; I.push(0, 3, 1, 1, 3, 2, e, e + 1, e + 3, e + 1, e + 2, e + 3);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    return g;
  }
  Inst.prototype.buildAcc = function (bd, pal, app, sp) {
    const R = this.rig, fn = bd.fn, f = app.gender === 'f', J = R.J;
    const B = new G.Builder(), BC = new G.Builder();   // spine-attached, chest-attached
    const T2 = sp.t;
    const at = (x, y, lift) => { const z = surfZ(fn, x, y, 0.26, -0.05); if (z == null) return null; const n = surfNormal(fn, x, y, z); return { p: [x + n[0] * lift, y + n[1] * lift, z + n[2] * lift], n }; };
    const btn = (x, y, col, rough, metal) => {
      const s0 = at(x, y, 0.003); if (!s0) return null;
      const g = new T.SphereGeometry(f ? 0.0085 : 0.0095, 10, 6);
      const m = new T.Matrix4().lookAt(new T.Vector3(0, 0, 0), new T.Vector3(s0.n[0], s0.n[1], s0.n[2]), new T.Vector3(0, 1, 0));
      m.premultiply(new T.Matrix4().makeTranslation(s0.p[0], s0.p[1], s0.p[2]));
      m.multiply(new T.Matrix4().makeScale(1, 1, 0.45));
      B.add(g, m, col, [rough, metal, 0]); g.dispose();
      return s0.p;
    };
    const trim = (B2, pts2, col, r, closed) => {
      const pts = pts2.map((q) => onSurf(fn, q, r * 0.55));
      const geo = G.loft(pts, r, { seg: 6, steps: Math.max(8, pts.length * 3), flat: 0.55, closed: !!closed, out: [0, 0, 1] });
      B2.add(geo, new T.Matrix4(), col, [0.7, 0, 8]); geo.dispose();
    };
    const gold = '#C9A24E', edge = G.mul(pal.o.main, 0.72);
    // ---- shirt collar: smooth band + two pointed tips ----
    if (T2 !== 'dress') {
      const ring = [], R0 = f ? 0.056 : 0.064, Rz = f ? 0.052 : 0.06;
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, x = Math.sin(a) * R0, z = Math.cos(a) * Rz - 0.008; ring.push([x, 0.772 - Math.cos(a) * 0.014, z]); }
      const geo = G.loft(ring, 0.0055, { seg: 8, steps: 48, flat: 2.3, closed: true, out: [0, 1, 0] });
      BC.add(geo, new T.Matrix4(), pal.o.shirt, [0.6, 0, 8]); geo.dispose();
      [-1, 1].forEach((s) => {
        const tip = at(s * 0.03, 0.742, 0.004); if (!tip) return;
        const sh = new T.Shape(); sh.moveTo(-0.022, 0.018); sh.lineTo(0.02, 0.02); sh.quadraticCurveTo(0.006, 0.0, -0.012, -0.026); sh.quadraticCurveTo(-0.022, -0.004, -0.022, 0.018);
        const eg = new T.ExtrudeGeometry(sh, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 2, curveSegments: 6 });
        eg.translate(0, 0, -0.002); if (s < 0) { eg.scale(-1, 1, 1); const ix = eg.index; if (ix) { for (let q = 0; q < ix.count; q += 3) { const t0 = ix.getX(q); ix.setX(q, ix.getX(q + 1)); ix.setX(q + 1, t0); } } else { const pa = eg.attributes.position; for (let q = 0; q < pa.count; q += 3) { for (let c = 0; c < 3; c++) { const t0 = pa.getComponent(q, c); pa.setComponent(q, c, pa.getComponent(q + 1, c)); pa.setComponent(q + 1, c, t0); } } eg.computeVertexNormals(); } }
        const mm = new T.Matrix4().lookAt(new T.Vector3(0, 0, 0), new T.Vector3(-tip.n[0], -tip.n[1], -tip.n[2]), new T.Vector3(0, 1, 0));
        mm.premultiply(new T.Matrix4().makeTranslation(tip.p[0], tip.p[1], tip.p[2]));
        BC.add(eg, mm, pal.o.shirt, [0.6, 0, 8]); eg.dispose();
      });
    }
    // ---- tie (ribbon following the shirt) ----
    if (sp.tie) {
      const yTop = 0.728, yBot = sp.jacket ? 0.53 : VEST.vY + 0.004, steps = 9;
      const pts = [], nrm = [], ws = [];
      for (let i = 0; i <= steps; i++) {
        const y = lerp(yTop, yBot, i / steps), s0 = at(0, y, 0.004); if (!s0) continue;
        pts.push(s0.p); nrm.push(s0.n); ws.push(lerp(f ? 0.01 : 0.012, f ? 0.017 : 0.021, i / steps));
      }
      if (pts.length > 2) {
        const lp = pts[pts.length - 1], ln = nrm[nrm.length - 1];
        pts.push([lp[0], lp[1] - 0.016, lp[2] + 0.002]); nrm.push(ln); ws.push(0.002);
        const geo = ribbon(pts, nrm, ws, 0.005); BC.add(geo, new T.Matrix4(), pal.o.tie || pal.o.acc, [0.42, 0, 8]); geo.dispose();
        const k = at(0, 0.738, 0.007);
        if (k) { const kn = new T.SphereGeometry(1, 12, 8); BC.add(kn, G.M(k.p[0], k.p[1], k.p[2], -0.3, 0, 0, f ? 0.014 : 0.017, f ? 0.014 : 0.016, 0.011), pal.o.tie || pal.o.acc, [0.42, 0, 8]); kn.dispose(); }
      }
    }
    // ---- garment edges: trims hide colour stair-steps and read as real seams ----
    if (T2 === 'vest') {
      [-1, 1].forEach((s) => {
        const pts = []; for (let i = 0; i <= 6; i++) { const y = lerp(0.745, VEST.vY, i / 6); pts.push([s * (y - VEST.vY) * VEST.slope, y, 0.2]); }
        trim(BC, pts, edge, 0.0045);
        const ax = f ? VEST.armF : VEST.armM, loop = [];
        for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2; loop.push([s * (ax + 0.004), 0.68 + Math.cos(a) * 0.075, Math.sin(a) * 0.09]); }
        trim(BC, loop.slice(0, 10), edge, 0.0045, true);
      });
      const hem = [];
      for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, x = Math.sin(a) * (f ? 0.13 : 0.15), z = Math.cos(a) * (f ? 0.09 : 0.1); hem.push([x, vestHem(x, z), z]); }
      trim(B, hem, edge, 0.0045, true);
      // welt pockets
      [-1, 1].forEach((s) => { const w = at(s * 0.088, 0.512, 0.002); if (w) { const bx = new T.BoxGeometry(0.044, 0.006, 0.006); B.add(bx, G.M(w.p[0], w.p[1], w.p[2], 0, s * 0.35, 0), edge, [0.7, 0, 0]); bx.dispose(); } });
    } else if (sp.jacket) {
      const yb = T2 === 'coat' ? 0.205 : (f ? 0.385 : 0.35), hem = [];
      for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; hem.push([Math.sin(a) * 0.15, yb, Math.cos(a) * 0.1]); }
      trim(B, hem, edge, 0.005, true);
      [-1, 1].forEach((s) => { const w = at(s * 0.1, 0.43, 0.002); if (w) { const bx = new T.BoxGeometry(0.056, 0.012, 0.008); B.add(bx, G.M(w.p[0], w.p[1], w.p[2], 0, s * 0.4, 0), edge, [0.75, 0, 0]); bx.dispose(); } });
    }
    // ---- buttons + watch chain ----
    let chainFrom = null;
    if (T2 === 'vest') {
      const ys = f ? [0.57, 0.54, 0.51] : [0.572, 0.542, 0.512, 0.482];
      ys.forEach((y, i) => { const p = btn(0, y, gold, 0.3, 1); if (i === 1) chainFrom = p; });
    } else if (T2 === 'suit' || T2 === 'tux' || T2 === 'jacket') {
      (T2 === 'tux' ? [0.5] : [0.505, 0.455]).forEach((y) => btn(0.012, y, G.mul(pal.o.main, 0.5), 0.35, 0));
    } else if (T2 === 'double') {
      [0.53, 0.49, 0.45].forEach((y) => [-0.045, 0.045].forEach((x) => btn(x, y, gold, 0.3, 1)));
    } else if (T2 === 'coat') {
      [0.5, 0.42, 0.34].forEach((y) => btn(0.02, y, G.mul(pal.o.main, 0.45), 0.4, 0));
    }
    if (app.acc2 && chainFrom) {
      const pts = [[0.004, chainFrom[1]], [0.04, chainFrom[1] - 0.024], [0.078, chainFrom[1] - 0.02], [0.1, chainFrom[1] + 0.004]].map(([x, y]) => onSurf(fn, [x, y, 0.15], 0.004));
      const geo = G.loft(pts, 0.0028, { seg: 5, steps: 20 });
      B.add(geo, new T.Matrix4(), gold, [0.25, 1, 0]); geo.dispose();
    }
    // ---- pocket square (left chest) ----
    if (!f && app.acc1 && T2 !== 'shirt' && T2 !== 'coat') {
      const w = at(0.092, 0.628, 0);
      if (w) {
        const red = pal.o.tie && pal.o.tie !== pal.o.main ? pal.o.tie : '#A3262E';
        [[-0.012, 0.005, 0.012], [0.004, 0.011, 0.013], [0.016, 0.003, 0.01]].forEach(([dx, dy, r]) => {
          const g = new T.SphereGeometry(r, 10, 6);
          B.add(g, G.M(w.p[0] + dx, w.p[1] + dy, w.p[2] - 0.003, 0.3, 0, dx * 10, 1, 1.15, 0.55), red, [0.5, 0, 8]); g.dispose();
        });
        const welt = new T.BoxGeometry(0.05, 0.006, 0.006);
        B.add(welt, G.M(w.p[0], w.p[1] - 0.009, w.p[2] + 0.002, -0.2, 0, 0), edge, [0.7, 0, 0]); welt.dispose();
      }
    }
    // chest-attached pieces are built in model space; convert spine/chest offsets via their groups
    this.swap(R.spineGroup, 'acc', B.vc ? B.build() : null);
    this.swap(R.chestGroup, 'accC', BC.vc ? BC.build() : null);
  };

  /* ---------------- animation ---------------- */
  const ease = (x) => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  const bell = (t, a, b) => (t <= a || t >= b) ? 0 : Math.sin(Math.PI * (t - a) / (b - a));
  Inst.prototype.play = function (name) {
    const dur = { yes: 1.3, no: 1.4, explain: 2.0, sign: 2.2, think: 2.2, happy: 1.6, shake: 1.6, wave: 1.6, idle: 0 }[name] || 1.4;
    this.gest = { name, t: 0, dur };
    if (name === 'yes' || name === 'happy' || name === 'shake') this.setExpr('smile', 2.4);
    if (name === 'no') this.setExpr('frown', 2.2);
  };
  Inst.prototype.setExpr = function (e, dur) { this.expr = e; this.exprT = dur || 2; };
  Inst.prototype.setSit = function (on) { this.sitTarget = on ? 1 : 0; };
  /** instant pose (no blending): sit 0/1 */
  Inst.prototype.pose = function (sit) { this.sit = this.sitTarget = sit || 0; this.update(0); };
  Inst.prototype.lookAt = function (v3) { this.look = v3 || null; };
  Inst.prototype.update = function (dt) {
    const R = this.rig; if (!R) return;
    this.t += dt; const t = this.t, B = R.bones;
    this.sit += (this.sitTarget - this.sit) * Math.min(1, dt * 5);
    const k = this.sit;
    // gesture timeline
    let gs = null;
    if (this.gest) { this.gest.t += dt; if (this.gest.t > this.gest.dur) this.gest = null; else gs = this.gest; }
    const gt = gs ? gs.t / gs.dur : 0, gn = gs ? gs.name : '';
    // expressions
    if (this.exprT > 0) { this.exprT -= dt; if (this.exprT <= 0) this.expr = 'neutral'; }
    R.mouthN.visible = this.expr === 'neutral'; R.mouthS.visible = this.expr === 'smile'; R.mouthF.visible = this.expr === 'frown';
    const br = Math.sin(t * 1.6);
    // reset
    BONES.forEach((b) => B[b].rotation.set(0, 0, 0));
    B.root.position.y = -0.155 * k;
    // breathing + sway
    B.chest.rotation.x = br * 0.012;
    B.spine.rotation.z = Math.sin(t * 0.45) * 0.012 * (1 - k);
    B.hips.rotation.z = Math.sin(t * 0.45 + 1) * 0.01 * (1 - k);
    B['clav.L'].rotation.z = br * 0.012; B['clav.R'].rotation.z = -br * 0.012;
    // arms: relaxed at the sides or resting forward on a table
    const sway = Math.sin(t * 0.9) * 0.02;
    B['upperArm.L'].rotation.set(-0.42 * k + sway * (1 - k), 0, -0.04 * (1 - k) + 0.12 * k);
    B['upperArm.R'].rotation.set(-0.42 * k - sway * (1 - k), 0, 0.04 * (1 - k) - 0.12 * k);
    B['foreArm.L'].rotation.set(-1.05 * k - 0.08 * (1 - k), 0, 0);
    B['foreArm.R'].rotation.set(-1.05 * k - 0.08 * (1 - k), 0, 0);
    B['hand.L'].rotation.set(0.15 * k, -0.4 * k, 0); B['hand.R'].rotation.set(0.15 * k, 0.4 * k, 0);
    // legs (sitting)
    B['upLeg.L'].rotation.set(-1.52 * k, 0, 0.04 * k); B['upLeg.R'].rotation.set(-1.52 * k, 0, -0.04 * k);
    B['lowLeg.L'].rotation.x = 1.5 * k; B['lowLeg.R'].rotation.x = 1.5 * k;
    B.spine.rotation.x += 0.04 * k;
    // head: look target or idle wandering gaze
    const gz = this.gaze;
    gz.next -= dt;
    if (gz.next <= 0) { gz.ty = (Math.random() - 0.5) * 0.6; gz.tp = (Math.random() - 0.5) * 0.16; gz.next = 2 + Math.random() * 3; }
    let ty = gz.ty, tp = gz.tp;
    if (this.look) {
      const hw = new T.Vector3(); B.head.getWorldPosition(hw);
      const lp = this.look.clone(); this.group.worldToLocal(lp); const hl = hw.clone(); this.group.worldToLocal(hl);
      ty = Math.atan2(lp.x - hl.x, lp.z - hl.z) * 0.8 + gz.ty * 0.2; tp = -Math.atan2(lp.y - hl.y - 0.15, Math.hypot(lp.x - hl.x, lp.z - hl.z)) * 0.6;
      ty = clamp(ty, -0.7, 0.7); tp = clamp(tp, -0.3, 0.3);
    }
    gz.yaw += (ty - gz.yaw) * Math.min(1, dt * 3); gz.pitch += (tp - gz.pitch) * Math.min(1, dt * 3);
    B.head.rotation.y = gz.yaw * 0.7; B.neck.rotation.y = gz.yaw * 0.3;
    B.head.rotation.x = gz.pitch;
    // eyes follow gaze a little ahead of the head
    const ey = clamp((ty - gz.yaw) * 0.9, -0.35, 0.35), ep = clamp((tp - gz.pitch) * 0.8, -0.2, 0.2);
    // gestures
    if (gn === 'yes') { B.head.rotation.x += Math.sin(gt * Math.PI * 4) * 0.16 * (1 - gt); }
    else if (gn === 'no') { B.head.rotation.y += Math.sin(gt * Math.PI * 4) * 0.22 * (1 - gt); B.spine.rotation.x -= 0.06 * bell(gt, 0, 1); }
    else if (gn === 'explain') {
      const w = ease(bell(gt, 0, 1)); const osc = Math.sin(gt * Math.PI * 6) * 0.08 * w;
      B['upperArm.R'].rotation.x += -0.75 * w * (1 - k * 0.4); B['upperArm.R'].rotation.z += 0.1 * w;
      B['foreArm.R'].rotation.x += (-0.9 + osc) * w * (1 - k * 0.5); B['hand.R'].rotation.z += 0.4 * w;
      B.head.rotation.x += Math.sin(gt * Math.PI * 3) * 0.04;
    } else if (gn === 'think') {
      const w = ease(bell(gt, 0, 1));
      B['upperArm.R'].rotation.x += -0.95 * w; B['upperArm.R'].rotation.z += 0.32 * w; B['foreArm.R'].rotation.x += -1.55 * w; B['foreArm.R'].rotation.y += -0.3 * w;
      B.head.rotation.x += 0.08 * w; B.head.rotation.z += 0.06 * w;
    } else if (gn === 'sign') {
      const w = ease(bell(gt, 0, 1));
      B['upperArm.R'].rotation.x += -0.12 * w; B['foreArm.R'].rotation.x += -0.2 * w + Math.sin(gt * Math.PI * 10) * 0.05 * w; B['foreArm.R'].rotation.y += Math.cos(gt * Math.PI * 10) * 0.08 * w;
      B.head.rotation.x += 0.3 * w;
    } else if (gn === 'happy' || gn === 'wave') {
      const w = ease(bell(gt, 0, 1));
      B['upperArm.R'].rotation.z += 0.9 * w * (gn === 'wave' ? 1.6 : 1); B['foreArm.R'].rotation.z += (gn === 'wave' ? 1.2 + Math.sin(gt * Math.PI * 8) * 0.3 : 0.4) * w;
      if (gn === 'happy') { B['upperArm.L'].rotation.z -= 0.9 * w; B['foreArm.L'].rotation.z -= 0.4 * w; }
    } else if (gn === 'shake') {
      const w = ease(bell(gt, 0, 1));
      B['upperArm.R'].rotation.x += -0.85 * w; B['foreArm.R'].rotation.x += -0.35 * w + Math.sin(gt * Math.PI * 6) * 0.06 * w;
    }
    // brows follow the expression
    const lift = this.expr === 'smile' ? 0.004 : this.expr === 'frown' ? -0.003 : 0, tilt = this.expr === 'frown' ? 0.14 : this.expr === 'smile' ? -0.05 : 0;
    [['browL', 1], ['browR', -1]].forEach(([nm, s]) => { const m = R[nm]; if (!m) return; const b = m.userData.base; m.position.set(b[0], b[1] + lift, b[2]); m.rotation.z = s * tilt; });
    // blink
    const bl = this.blink; bl.next -= dt;
    if (bl.next <= 0) { bl.t = 0.16; bl.next = 2.2 + Math.random() * 3.5; }
    let close = 0; if (bl.t > 0) { bl.t -= dt; close = Math.sin(Math.PI * clamp(1 - bl.t / 0.16, 0, 1)); }
    const f = this.app.gender === 'f';
    const open = (f ? -0.28 : -0.05) - (this.expr === 'smile' ? -0.12 : 0) + ep * 0.6;
    ['eyeL', 'eyeR'].forEach((nm) => { const E = R[nm]; E.lidP.rotation.x = lerp(open, 1.65, close); E.ball.rotation.y = ey; E.ball.rotation.x = -ep; });
    // fade contact shadow when sitting (the chair carries its own)
    R.shadow.visible = k < 0.5;
  };
  Inst.prototype.dispose = function () { if (this.rig) G.dispose(this.rig.root); this.group.clear(); this.rig = null; };

  A.create = function (app, opts) { if (!G.ok) return null; return new Inst(app, opts); };
  /** shape pieces that a given appearance needs and are not built yet (for progressive loading) */
  A.missing = function (app, lod) {
    return withLod(lod, () => {
      app = A.normalize(app); const r = res(); const sp = shapeOf(app);
      const out = [];
      if (!cache.has('h:' + app.gender + app.face + ':' + r.head)) out.push(() => withLod(lod, () => getHead(app.gender, app.face)));
      if (!cache.has('b:' + sp.key + ':' + r.body)) out.push(() => withLod(lod, () => getBody(sp)));
      if (!cache.has('r:' + app.gender + app.hair + ':' + r.hair)) out.push(() => withLod(lod, () => getHair(app.gender, app.hair)));
      return out;
    });
  };
  /** build missing pieces one per macrotask so the UI stays responsive, then call cb */
  A.prepare = function (app, cb, lod) {
    if (!G.ok) return;
    const jobs = A.missing(app, lod);
    if (!jobs.length) { cb && cb(); return; }
    const step = () => { const j = jobs.shift(); try { j(); } catch (e) { console.error(e); } if (jobs.length) setTimeout(step, 0); else cb && cb(); };
    setTimeout(step, 0);
  };

  /* ======================= portraits (HUD, contacts, negotiation cards) ======================= */
  let P = null;
  function portraitRig() {
    if (P) return P;
    T = T || window.THREE;
    const scene = new T.Scene(); G.useEnv(scene);
    G.lights(scene, { key: 2.4, keyPos: [1.6, 2.6, 2.8], hemi: 0.8, rim: 1.6, rimPos: [-1.5, 2, -2], shadowBox: 0.8 });
    const cam = new T.PerspectiveCamera(22, 1, 0.1, 10);
    P = { scene, cam, inst: null };
    return P;
  }
  const pCache = new Map(), pQueue = [], pPending = new Set();
  let pBusy = false, pRefresh = 0;
  function pKey(app, size, bg) { const a = A.normalize(app); return JSON.stringify([a, size, bg || '']); }
  function renderPortrait(app, size, bg) {
    const R = portraitRig();
    app = A.normalize(app);
    if (!R.inst) { R.inst = new Inst(app, { lod: 'medium' }); R.scene.add(R.inst.group); } else R.inst.set(app);
    const inst = R.inst;
    inst.gest = null; inst.expr = 'smile'; inst.exprT = 99; inst.blink.t = 0; inst.blink.next = 99;
    inst.gaze.yaw = inst.gaze.ty = 0.12; inst.gaze.pitch = inst.gaze.tp = 0.02; inst.gaze.next = 99; inst.look = null;
    inst.sit = inst.sitTarget = 0; inst.t = 1.2; inst.update(0);
    inst.group.rotation.y = -0.28;
    R.cam.aspect = 1; R.cam.position.set(0.12, 1.02, 1.55); R.cam.lookAt(0, 0.97, 0); R.cam.updateProjectionMatrix();
    const px = Math.min(512, Math.round(size * 2));
    const cv = G.snapshot(R.scene, R.cam, px, px, [0, 0]);
    if (!cv) return null;
    const out = document.createElement('canvas'); out.width = out.height = px;
    const g = out.getContext('2d');
    const b = bg || '#22344B';
    const gr = g.createLinearGradient(0, 0, 0, px); gr.addColorStop(0, L.util.shade(b, 0.28)); gr.addColorStop(1, L.util.shade(b, -0.28));
    g.fillStyle = gr; g.fillRect(0, 0, px, px);
    const rg = g.createRadialGradient(px * 0.5, px * 0.42, 0, px * 0.5, px * 0.42, px * 0.6); rg.addColorStop(0, 'rgba(255,240,215,0.22)'); rg.addColorStop(1, 'rgba(255,240,215,0)');
    g.fillStyle = rg; g.fillRect(0, 0, px, px);
    g.drawImage(cv, 0, 0);
    return out.toDataURL('image/png');
  }
  function pump() {
    if (pBusy || !pQueue.length) return;
    pBusy = true;
    const job = pQueue.shift();
    A.prepare(job.app, () => {
      try {
        const url = renderPortrait(job.app, job.size, job.bg);
        if (url) {
          pCache.set(job.key, url); if (pCache.size > 160) pCache.delete(pCache.keys().next().value);
          const fbs = pFb.get(job.key); if (fbs) { fbs.forEach((fb) => G.swapImg(fb, url)); pFb.delete(job.key); }
        }
      } catch (e) { console.error(e); }
      pPending.delete(job.key); pBusy = false;
      void pRefresh;
      setTimeout(pump, 16);
    }, 'medium');
  }
  /** returns a cached 3D portrait data URL, or null (and queues it) */
  const pFb = new Map();
  A.portrait = function (app, size, bg, fb) {
    if (!G.ok || G.lost) return null;
    const key = pKey(app, size, bg);
    if (pCache.has(key)) return pCache.get(key);
    if (fb) { if (!pFb.has(key)) pFb.set(key, new Set()); pFb.get(key).add(fb); }
    if (!pPending.has(key)) { pPending.add(key); pQueue.push({ key, app: A.normalize(app), size, bg }); setTimeout(pump, 30); }
    return null;
  };
  A.portraitKey = pKey;
  A.clearPortraits = function () { pCache.clear(); };
  return A;
})();

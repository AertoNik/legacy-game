/* LEGACY — SDF sculpting kit: signed-distance primitives, smooth blending and a narrow-band Surface Nets mesher.
   Characters are "sculpted" as one continuous implicit surface (no visible primitive seams), then meshed into real geometry. */
'use strict';
L.SDF = (function () {
  const S = {};
  const sqrt = Math.sqrt, abs = Math.abs, max = Math.max, min = Math.min, cos = Math.cos, sin = Math.sin;

  S.smin = function (a, b, k) { if (!(k > 0)) return a < b ? a : b; const h = max(k - abs(a - b), 0) / k; return (a < b ? a : b) - h * h * k * 0.25; };
  S.smax = function (a, b, k) { return -S.smin(-a, -b, k); };

  /** rotation matrix (row-major) from euler [x,y,z] (applied X then Y then Z); used as world = M * local */
  function rotm(e) {
    const cx = cos(e[0] || 0), sx = sin(e[0] || 0), cy = cos(e[1] || 0), sy = sin(e[1] || 0), cz = cos(e[2] || 0), sz = sin(e[2] || 0);
    // M = Rz * Ry * Rx
    return [
      cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx,
      sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx,
      -sy, cy * sx, cy * cx
    ];
  }
  S.rotm = rotm;

  /** attach a bounding sphere [cx,cy,cz,R] so model evaluation can skip far primitives exactly */
  const B = (f, cx, cy, cz, R) => { f.b = [cx, cy, cz, R]; return f; };
  S.bound = B;
  S.sphere = (cx, cy, cz, r) => B((x, y, z) => { const dx = x - cx, dy = y - cy, dz = z - cz; return sqrt(dx * dx + dy * dy + dz * dz) - r; }, cx, cy, cz, r);

  S.ellipsoid = (cx, cy, cz, rx, ry, rz, rot) => {
    const R = rot ? rotm(rot) : null;
    const irx = 1 / rx, iry = 1 / ry, irz = 1 / rz, irx2 = irx * irx, iry2 = iry * iry, irz2 = irz * irz, mr = min(rx, ry, rz);
    return B((x, y, z) => {
      let px = x - cx, py = y - cy, pz = z - cz;
      if (R) { const a = R[0] * px + R[3] * py + R[6] * pz, b = R[1] * px + R[4] * py + R[7] * pz, c = R[2] * px + R[5] * py + R[8] * pz; px = a; py = b; pz = c; }
      const k0 = sqrt(px * px * irx2 + py * py * iry2 + pz * pz * irz2);
      const k1 = sqrt(px * px * irx2 * irx2 + py * py * iry2 * iry2 + pz * pz * irz2 * irz2);
      return k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -mr;
    }, cx, cy, cz, max(rx, ry, rz));
  };

  S.roundBox = (cx, cy, cz, hx, hy, hz, r, rot) => {
    const R = rot ? rotm(rot) : null;
    return B((x, y, z) => {
      let px = x - cx, py = y - cy, pz = z - cz;
      if (R) { const a = R[0] * px + R[3] * py + R[6] * pz, b = R[1] * px + R[4] * py + R[7] * pz, c = R[2] * px + R[5] * py + R[8] * pz; px = a; py = b; pz = c; }
      const qx = abs(px) - hx + r, qy = abs(py) - hy + r, qz = abs(pz) - hz + r;
      const ox = max(qx, 0), oy = max(qy, 0), oz = max(qz, 0);
      return sqrt(ox * ox + oy * oy + oz * oz) + min(max(qx, qy, qz), 0) - r;
    }, cx, cy, cz, sqrt(hx * hx + hy * hy + hz * hz));
  };

  /** iq's round cone between points a and b with radii r1, r2 (capsule when r1 === r2) */
  S.cone = (a, b, r1, r2) => {
    if (r2 == null) r2 = r1;
    const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
    const l2 = bax * bax + bay * bay + baz * baz || 1e-9, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
    const srr = rr > 0 ? 1 : rr < 0 ? -1 : 0;
    return B((x, y, z) => {
      const pax = x - a[0], pay = y - a[1], paz = z - a[2];
      const yy = pax * bax + pay * bay + paz * baz, zz = yy - l2;
      const qx = pax * l2 - bax * yy, qy = pay * l2 - bay * yy, qz = paz * l2 - baz * yy;
      const x2 = qx * qx + qy * qy + qz * qz, y2 = yy * yy * l2, z2 = zz * zz * l2;
      const k = srr * rr * rr * x2;
      if ((zz > 0 ? 1 : zz < 0 ? -1 : 0) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
      if ((yy > 0 ? 1 : yy < 0 ? -1 : 0) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
      return (sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1;
    }, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, sqrt(l2) / 2 + max(r1, r2));
  };

  /** torus around local Y axis */
  S.torus = (cx, cy, cz, R0, r, rot) => {
    const M = rot ? rotm(rot) : null;
    return B((x, y, z) => {
      let px = x - cx, py = y - cy, pz = z - cz;
      if (M) { const a = M[0] * px + M[3] * py + M[6] * pz, b = M[1] * px + M[4] * py + M[7] * pz, c = M[2] * px + M[5] * py + M[8] * pz; px = a; py = b; pz = c; }
      const q = sqrt(px * px + pz * pz) - R0;
      return sqrt(q * q + py * py) - r;
    }, cx, cy, cz, R0 + r);
  };

  /** anisotropic scale of any field around a pivot (approximate distance, fine for meshing) */
  S.scaled = (f, cx, cy, cz, sx, sy, sz) => {
    const m = min(sx, sy, sz);
    const g = (x, y, z) => f(cx + (x - cx) / sx, cy + (y - cy) / sy, cz + (z - cz) / sz) * m;
    return g;
  };
  /** half-space: negative where dot(n, p - p0) > 0 ... i.e. keeps the side the normal points away from */
  S.plane = (px, py, pz, nx, ny, nz) => { const l = sqrt(nx * nx + ny * ny + nz * nz); nx /= l; ny /= l; nz /= l; return (x, y, z) => (x - px) * nx + (y - py) * ny + (z - pz) * nz; };

  /** A model is an ordered list of operations: {f, op: 'u' (smooth union) | 's' (smooth subtract) | 'i' (smooth intersect), k, tag} */
  S.model = function () {
    const ops = [];
    const m = {
      ops,
      add(f, k, tag) { ops.push({ f, op: 'u', k: k || 0, tag: tag || null }); return m; },
      sub(f, k, tag) { ops.push({ f, op: 's', k: k || 0, tag: tag || null }); return m; },
      inter(f, k) { ops.push({ f, op: 'i', k: k || 0, tag: null }); return m; },
      eval(x, y, z) {
        let d = 1e9;
        for (let i = 0; i < ops.length; i++) {
          const o = ops[i], b = o.f.b;
          if (b && o.op !== 'i') {
            const dx = x - b[0], dy = y - b[1], dz = z - b[2], dd = dx * dx + dy * dy + dz * dz;
            const t = (o.op === 'u' ? d + o.k : o.k - d) + b[3];
            if (t <= 0 || dd >= t * t) continue;
          }
          const v = o.f(x, y, z);
          if (o.op === 'u') d = o.k ? S.smin(d, v, o.k) : (v < d ? v : d);
          else if (o.op === 's') d = o.k ? S.smax(d, -v, o.k) : (-v > d ? -v : d);
          else d = o.k ? S.smax(d, v, o.k) : (v > d ? v : d);
        }
        return d;
      },
      /** tag of the additive primitive whose surface is nearest to the point */
      tagAt(x, y, z) {
        let best = Infinity, tag = null;
        for (let i = 0; i < ops.length; i++) {
          const o = ops[i]; if (o.op !== 'u' || !o.tag) continue;
          const v = abs(o.f(x, y, z));
          if (v < best) { best = v; tag = o.tag; }
        }
        return tag;
      }
    };
    return m;
  };

  /**
   * Narrow-band Surface Nets. fn(x,y,z) -> signed distance (negative inside).
   * Returns { pos: Float32Array, nrm: Float32Array, idx: Uint32Array, vcount }.
   */
  S.mesh = function (fn, bmin, bmax, h) {
    const nx = Math.ceil((bmax[0] - bmin[0]) / h) + 2, ny = Math.ceil((bmax[1] - bmin[1]) / h) + 2, nz = Math.ceil((bmax[2] - bmin[2]) / h) + 2;
    const ox = bmin[0] - h * 0.5, oy = bmin[1] - h * 0.5, oz = bmin[2] - h * 0.5;
    const F = new Float32Array(nx * ny * nz);
    // coarse pass: sample every C-th node, then evaluate the exact field only near the surface
    const C = 4;
    const cx = Math.ceil((nx - 1) / C) + 1, cy = Math.ceil((ny - 1) / C) + 1, cz = Math.ceil((nz - 1) / C) + 1;
    const CF = new Float32Array(cx * cy * cz);
    for (let k = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) {
      CF[i + cx * (j + cy * k)] = fn(ox + min(i * C, nx - 1) * h, oy + min(j * C, ny - 1) * h, oz + min(k * C, nz - 1) * h);
    }
    const band = C * h * 1.9 + h;
    for (let k = 0; k < nz; k++) {
      const ck = min(cz - 1, Math.round(k / C)), z = oz + k * h;
      for (let j = 0; j < ny; j++) {
        const cj = min(cy - 1, Math.round(j / C)), y = oy + j * h;
        for (let i = 0; i < nx; i++) {
          const ci = min(cx - 1, Math.round(i / C));
          const dc = CF[ci + cx * (cj + cy * ck)];
          F[i + nx * (j + ny * k)] = abs(dc) > band ? dc : fn(ox + i * h, y, z);
        }
      }
    }
    // vertices: one per sign-changing cell, at the average of edge crossings
    const sx = 1, sy = nx, sz = nx * ny;
    const cellIdx = new Int32Array(nx * ny * nz).fill(-1);
    const P = [];
    const corner = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
    const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    const v = new Float32Array(8);
    let vc = 0;
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const base = i + nx * (j + ny * k);
      let mask = 0;
      for (let c = 0; c < 8; c++) { const cc = corner[c]; const val = F[base + cc[0] * sx + cc[1] * sy + cc[2] * sz]; v[c] = val; if (val < 0) mask |= 1 << c; }
      if (mask === 0 || mask === 255) continue;
      let ax = 0, ay = 0, az = 0, n = 0;
      for (let e = 0; e < 12; e++) {
        const a = edges[e][0], b = edges[e][1];
        if ((v[a] < 0) === (v[b] < 0)) continue;
        const tt = v[a] / (v[a] - v[b]);
        const A = corner[a], B = corner[b];
        ax += A[0] + (B[0] - A[0]) * tt; ay += A[1] + (B[1] - A[1]) * tt; az += A[2] + (B[2] - A[2]) * tt; n++;
      }
      P.push(ox + (i + ax / n) * h, oy + (j + ay / n) * h, oz + (k + az / n) * h);
      cellIdx[base] = vc++;
    }
    // faces: for every grid edge with a sign change, connect the 4 surrounding cells
    const I = [];
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const base = i + nx * (j + ny * k);
      const inside = F[base] < 0;
      // x edge
      if (inside !== (F[base + sx] < 0)) quad(base, base - sy, base - sy - sz, base - sz, inside);
      if (inside !== (F[base + sy] < 0)) quad(base, base - sz, base - sx - sz, base - sx, inside);
      if (inside !== (F[base + sz] < 0)) quad(base, base - sx, base - sx - sy, base - sy, inside);
    }
    function quad(a, b, c, d, flip) {
      const A = cellIdx[a], B = cellIdx[b], Cc = cellIdx[c], D = cellIdx[d];
      if (A < 0 || B < 0 || Cc < 0 || D < 0) return;
      if (flip) I.push(A, B, Cc, A, Cc, D); else I.push(A, Cc, B, A, D, Cc);
    }
    // project to the surface and take normals from the field gradient (smooth shading without seams)
    const pos = new Float32Array(P), nrm = new Float32Array(P.length), e = h * 0.5;
    for (let q = 0; q < vc; q++) {
      let x = pos[q * 3], y = pos[q * 3 + 1], z = pos[q * 3 + 2];
      for (let it = 0; it < 2; it++) {
        const gx = fn(x + e, y, z) - fn(x - e, y, z), gy = fn(x, y + e, z) - fn(x, y - e, z), gz = fn(x, y, z + e) - fn(x, y, z - e);
        const gl = sqrt(gx * gx + gy * gy + gz * gz) || 1;
        const nxv = gx / gl, nyv = gy / gl, nzv = gz / gl;
        if (it === 1) { nrm[q * 3] = nxv; nrm[q * 3 + 1] = nyv; nrm[q * 3 + 2] = nzv; break; }
        const d = fn(x, y, z), step = max(-h * 0.6, min(h * 0.6, d));
        x -= nxv * step; y -= nyv * step; z -= nzv * step;
      }
      pos[q * 3] = x; pos[q * 3 + 1] = y; pos[q * 3 + 2] = z;
    }
    return { pos, nrm, idx: vc > 65535 ? new Uint32Array(I) : new Uint16Array(I), vcount: vc };
  };

  /** quick normal-aware Laplacian relax to soften stair-stepping on thin features (keeps volume roughly) */
  S.relax = function (m, iters, amt) {
    const n = m.vcount, nb = new Array(n);
    for (let i = 0; i < n; i++) nb[i] = [];
    const I = m.idx;
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t], b = I[t + 1], c = I[t + 2];
      nb[a].push(b, c); nb[b].push(a, c); nb[c].push(a, b);
    }
    const p = m.pos, tmp = new Float32Array(p.length);
    for (let it = 0; it < (iters || 1); it++) {
      for (let i = 0; i < n; i++) {
        const L = nb[i]; if (!L.length) { tmp[i * 3] = p[i * 3]; tmp[i * 3 + 1] = p[i * 3 + 1]; tmp[i * 3 + 2] = p[i * 3 + 2]; continue; }
        let x = 0, y = 0, z = 0; for (let k = 0; k < L.length; k++) { x += p[L[k] * 3]; y += p[L[k] * 3 + 1]; z += p[L[k] * 3 + 2]; }
        x /= L.length; y /= L.length; z /= L.length;
        tmp[i * 3] = p[i * 3] + (x - p[i * 3]) * amt; tmp[i * 3 + 1] = p[i * 3 + 1] + (y - p[i * 3 + 1]) * amt; tmp[i * 3 + 2] = p[i * 3 + 2] + (z - p[i * 3 + 2]) * amt;
      }
      p.set(tmp);
    }
  };
  return S;
})();

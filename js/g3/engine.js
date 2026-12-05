/* LEGACY — 3D engine: one shared WebGL renderer (Three.js r159), quality profiles with auto-hysteresis,
   PBR materials with per-vertex material parameters, geometry builder, loft tubes, snapshots, diagnostics.
   Game logic never depends on this module: if WebGL is unavailable, L.G3.ok stays false and the 2D renderers are used. */
'use strict';
L.G3 = (function () {
  const G = { ok: false, lost: false, epoch: 0, level: 'medium', stats: { fps: 0, ms: 0, tris: 0, calls: 0, geos: 0, tex: 0, level: 'medium', w: 0, h: 0 } };
  let T = window.THREE, renderer, canvas, envTex = null;
  const scenes = new Set();
  const tick = { frames: 0, acc: 0, low: 0, high: 0, cool: 0, downs: 0 };

  G.PROFILES = {
    low: { dpr: 1, shadows: false, shadowSize: 512, char: 'low', peds: 5, cars: 3, trees: 0.55, sway: false },
    medium: { dpr: 1.5, shadows: true, shadowSize: 1024, char: 'medium', peds: 9, cars: 6, trees: 0.85, sway: true },
    high: { dpr: 2, shadows: true, shadowSize: 2048, char: 'high', peds: 14, cars: 9, trees: 1, sway: true }
  };
  G.prof = () => G.PROFILES[G.level] || G.PROFILES.medium;
  function setting() { return (L.S && L.S.settings && L.S.settings.quality) || (L.prefs ? L.prefs().quality : 'auto') || 'auto'; }

  /* ---------------- init / fallback ---------------- */
  G.init = function () {
    if (G._tried) return G.ok;
    G._tried = true;
    T = window.THREE;
    if (!T || /[?&]no3d\b/.test(location.search)) return false;
    try {
      canvas = document.createElement('canvas');
      canvas.className = 'g3-canvas';
      canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:block;touch-action:none;outline:none';
      const q = setting();
      renderer = new T.WebGLRenderer({ canvas, antialias: q !== 'low', alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: false, stencil: false });
      if (!renderer.getContext()) throw new Error('no context');
      renderer.setPixelRatio(1);
      renderer.outputColorSpace = T.SRGBColorSpace;
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFSoftShadowMap;
      renderer.shadowMap.autoUpdate = false;
      renderer.info.autoReset = true;
      G.renderer = renderer; G.canvas = canvas;
      G.isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (window.matchMedia && matchMedia('(pointer:coarse)').matches);
      G.level = q === 'auto' ? (G.isMobile ? 'medium' : 'high') : q;
      buildMaterials();
      buildEnv();
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); G.lost = true; console.warn('[G3] WebGL context lost'); if (L.UI && L.UI.toast) L.UI.toast(L.t ? L.t('glLost') : 'Graphics restarting…'); }, false);
      canvas.addEventListener('webglcontextrestored', () => { G.lost = false; G.epoch++; buildEnv(); scenes.forEach((s) => { s.environment = envTex; }); G.shadowDirty = true; console.info('[G3] WebGL context restored'); }, false);
      G.ok = true;
      applyLevel();
    } catch (e) {
      console.warn('[G3] WebGL unavailable, using 2D fallback:', e && e.message);
      G.ok = false;
    }
    return G.ok;
  };

  /* ---------------- quality ---------------- */
  function applyLevel() {
    const p = G.prof();
    G.stats.level = G.level;
    renderer.shadowMap.enabled = p.shadows;
    G.shadowDirty = true;
    G.mats.forEach((m) => { m.needsUpdate = true; });
    scenes.forEach((s) => s.traverse((o) => { if (o.isDirectionalLight && o.castShadow && o.shadow.mapSize.x !== p.shadowSize) { o.shadow.mapSize.set(p.shadowSize, p.shadowSize); if (o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; } } }));
    if (L.Events) L.Events.emit('g3quality', G.level);
  }
  /** called when the player changes the graphics setting */
  G.setQuality = function (q) {
    if (!G.ok) return;
    const lv = q === 'auto' ? G.level : q;
    tick.low = tick.high = 0; tick.cool = 4; tick.downs = 0;
    if (lv !== G.level) { G.level = lv; applyLevel(); }
  };
  /** auto mode: step down after 2 slow windows (2 s each), step up only after 5 fast windows; after two downgrades it stays put */
  function autoTune() {
    // wall-clock based (the game loop clamps dt, which would hide real frame rate)
    const now = performance.now();
    if (!tick.t0) { tick.t0 = now; tick.frames = 0; return; }
    tick.frames++;
    const span = (now - tick.t0) / 1000;
    if (span < 2) return;
    const fps = tick.frames / span; tick.frames = 0; tick.t0 = now;
    G.stats.fps = fps;
    if (setting() !== 'auto') return;
    // < 8 fps means the page is throttled (background pane / unfocused window), not a slow GPU: don't judge quality on it
    if (fps < 8 || document.hidden) { tick.low = tick.high = 0; return; }
    if (tick.cool > 0) { tick.cool--; return; }
    const order = ['low', 'medium', 'high'], i = order.indexOf(G.level);
    if (fps < 40) { tick.low++; tick.high = 0; } else if (fps > 56) { tick.high++; tick.low = 0; } else { tick.low = 0; tick.high = 0; }
    if (tick.low >= 2 && i > 0) { G.level = order[i - 1]; tick.low = 0; tick.cool = 3; tick.downs++; applyLevel(); }
    else if (tick.high >= 5 && i < 2 && tick.downs < 2 && !(G.isMobile && i >= 1)) { G.level = order[i + 1]; tick.high = 0; tick.cool = 3; applyLevel(); }
  }

  /* ---------------- environment (procedural studio/sky for reflections) ---------------- */
  function buildEnv() {
    const pm = new T.PMREMGenerator(renderer);
    const sc = new T.Scene();
    const sky = new T.SphereGeometry(20, 32, 16);
    const col = [], pos = sky.attributes.position;
    const top = new T.Color(0.95, 0.97, 1.0), hor = new T.Color(0.85, 0.80, 0.70), gnd = new T.Color(0.22, 0.20, 0.17), c = new T.Color();
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 20;
      if (y > 0) c.copy(hor).lerp(top, Math.pow(y, 0.6)); else c.copy(hor).lerp(gnd, Math.min(1, -y * 3));
      col.push(c.r, c.g, c.b);
    }
    sky.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    sc.add(new T.Mesh(sky, new T.MeshBasicMaterial({ side: T.BackSide, vertexColors: true })));
    const panel = (x, y, z, w, h, k, tint) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(tint || 0xffffff).multiplyScalar(k), side: T.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); sc.add(m);
    };
    panel(6, 12, 8, 10, 6, 6, 0xfff1dc);   // warm key softbox
    panel(-12, 5, 4, 6, 8, 2.2, 0xdbe8ff); // cool fill
    panel(-4, 6, -12, 10, 3, 3, 0xffffff);  // rim strip
    const rt = pm.fromScene(sc, 0.035);
    sky.dispose(); pm.dispose();
    if (envTex) envTex.dispose();
    envTex = rt.texture;
    G.env = envTex;
  }
  G.useEnv = function (scene, intensity) { scene.environment = envTex; scenes.add(scene); scene.userData.envI = intensity; return scene; };
  G.forget = function (scene) { scenes.delete(scene); };

  /* ---------------- materials with per-vertex PBR parameters (roughness, metalness, pattern) ---------------- */
  // pattern codes: 1 pinstripe fabric, 2 velvet sheen, 3 skin, 4 roof tiles, 5 stone courses, 6 wood planks, 7 hair, 8 fine fabric, 9 leather, 10 window glass grid
  const GLSL_COLOR = `
    float rAdd = 0.0;
    int lgP = int(vMatp.z + 0.5);
    if (lgP == 1) {
      float u = mix(vOPos.x, vOPos.z, step(0.72, abs(vONrm.x))) * 66.0;
      float f = abs(fract(u) - 0.5);
      float w = fwidth(u);
      float line = (1.0 - smoothstep(0.035, 0.035 + w * 1.2 + 0.015, 0.5 - f)) * clamp(1.3 - w * 2.5, 0.0, 1.0);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.7 + 0.03, line * 0.45);
    } else if (lgP == 4) {
      float row = vOPos.y * 16.0;
      float r = fract(row);
      float col2 = fract((vOPos.x + vOPos.z) * 9.0 + floor(row) * 0.5);
      diffuseColor.rgb *= 0.78 + 0.22 * smoothstep(0.0, 0.35, r);
      diffuseColor.rgb *= 0.93 + 0.07 * smoothstep(0.0, 0.08, col2) * smoothstep(1.0, 0.92, col2);
      rAdd = 0.05 * (1.0 - r);
    } else if (lgP == 5) {
      float row = vOPos.y * 7.5;
      float rr = fract(row);
      float cc = fract((vOPos.x + vOPos.z) * 3.2 + floor(row) * 0.5);
      float mortar = max(1.0 - smoothstep(0.0, 0.06, rr), (1.0 - smoothstep(0.0, 0.03, cc)) * 0.8);
      float n = fract(sin(dot(floor(vec2((vOPos.x + vOPos.z) * 3.2 + floor(row) * 0.5, row)), vec2(12.9898, 78.233))) * 43758.5453);
      diffuseColor.rgb *= (0.93 + 0.1 * n) * (1.0 - mortar * 0.28);
    } else if (lgP == 6) {
      float pl = (vOPos.x + vOPos.z) * 11.0;
      float pf = fract(pl);
      float n = fract(sin(floor(pl) * 91.7) * 4375.85);
      diffuseColor.rgb *= (0.9 + 0.14 * n) * (0.86 + 0.14 * smoothstep(0.0, 0.07, pf));
      diffuseColor.rgb *= 0.96 + 0.04 * sin(vOPos.y * 180.0 + n * 6.0);
    } else if (lgP == 7) {
      float s = sin(vOPos.y * 520.0 + sin(vOPos.x * 90.0) * 3.0) * sin(vOPos.x * 260.0 + vOPos.z * 200.0);
      diffuseColor.rgb *= 0.97 + 0.06 * s;
    } else if (lgP == 8 || lgP == 2) {
      float g = sin(vOPos.x * 900.0) * sin(vOPos.y * 900.0 + vOPos.z * 700.0);
      diffuseColor.rgb *= 0.97 + 0.03 * g;
    } else if (lgP == 10) {
      vec2 g2 = vec2(fract((vOPos.x + vOPos.z) * 7.0), fract(vOPos.y * 5.0));
      float fr = 1.0 - smoothstep(0.0, 0.06, min(min(g2.x, 1.0 - g2.x), min(g2.y, 1.0 - g2.y)));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.85, 0.82, 0.74), fr * 0.85);
      rAdd = fr * 0.5;
    }`;
  const GLSL_EMISSIVE = `
    if (lgP == 2 || lgP == 3 || lgP == 9 || lgP == 7) {
      float ndv = clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
      float fr = pow(1.0 - ndv, lgP == 3 ? 2.6 : 2.0);
      if (lgP == 2) totalEmissiveRadiance += diffuseColor.rgb * fr * 1.1;
      else if (lgP == 3) totalEmissiveRadiance += diffuseColor.rgb * (vec3(0.16, 0.05, 0.035) + fr * vec3(0.30, 0.16, 0.12));
      else if (lgP == 9) totalEmissiveRadiance += diffuseColor.rgb * fr * 0.25;
      else totalEmissiveRadiance += diffuseColor.rgb * fr * 0.35;
    }`;
  G.mats = [];
  function patch(m) {
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 matp;\nvarying vec3 vMatp;\nvarying vec3 vOPos;\nvarying vec3 vONrm;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMatp = matp;\nvOPos = position;\nvONrm = normal;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vMatp;\nvarying vec3 vOPos;\nvarying vec3 vONrm;')
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + GLSL_COLOR)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(vMatp.x + rAdd, 0.04, 1.0);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vMatp.y;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + GLSL_EMISSIVE);
    };
    m.customProgramCacheKey = () => 'lg-matp-1';
    m.extensions = { derivatives: true };
    G.mats.push(m);
    return m;
  }
  function buildMaterials() {
    G.mat = {
      std: patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0 })),
      stdSkinned: patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0 })),
      stdDS: patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0, side: T.DoubleSide })),
      glass: new T.MeshStandardMaterial({ color: 0x24353f, roughness: 0.08, metalness: 0.85, envMapIntensity: 1.4 }),
      glassWarm: new T.MeshStandardMaterial({ color: 0x3a3226, roughness: 0.12, metalness: 0.6, emissive: 0x6b4a22, emissiveIntensity: 0.35 }),
      water: new T.MeshStandardMaterial({ color: 0x2e6c78, roughness: 0.06, metalness: 0.3, envMapIntensity: 1.2 }),
      shadow: null
    };
    G.mats.push(G.mat.glass, G.mat.glassWarm, G.mat.water);
    // soft contact-shadow blob (radial gradient)
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace;
    G.mat.blob = new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, toneMapped: false });
  }
  G.blob = function (w, d, opacity) {
    const m = new T.Mesh(new T.PlaneGeometry(w, d || w), opacity != null ? G.mat.blob.clone() : G.mat.blob);
    if (opacity != null) m.material.opacity = opacity;
    m.rotation.x = -Math.PI / 2; m.renderOrder = -1;
    return m;
  };

  /* ---------------- colors ---------------- */
  const _c = { };
  /** returns linear-space [r,g,b] for a css color (cached) */
  G.lin = function (css) {
    if (Array.isArray(css)) return css;
    let v = _c[css]; if (v) return v;
    const c = new T.Color(css); v = _c[css] = [c.r, c.g, c.b];
    return v;
  };
  G.mix = function (a, b, t) { a = G.lin(a); b = G.lin(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
  G.mul = function (a, k) { a = G.lin(a); return [a[0] * k, a[1] * k, a[2] * k]; };

  /* ---------------- geometry builder: merges many primitives into one vertex-colored mesh ---------------- */
  const _v = () => new T.Vector3();
  const GEO = {};
  G.geo = {
    box: () => GEO.box || (GEO.box = new T.BoxGeometry(1, 1, 1)),
    cyl: (n) => GEO['c' + n] || (GEO['c' + n] = new T.CylinderGeometry(0.5, 0.5, 1, n || 12, 1)),
    cone: (n) => GEO['k' + n] || (GEO['k' + n] = new T.ConeGeometry(0.5, 1, n || 12, 1)),
    sph: (n) => GEO['s' + n] || (GEO['s' + n] = new T.SphereGeometry(0.5, n || 12, Math.max(6, (n || 12) >> 1))),
    hemi: (n) => GEO['h' + n] || (GEO['h' + n] = new T.SphereGeometry(0.5, n || 12, Math.max(4, (n || 12) >> 2), 0, Math.PI * 2, 0, Math.PI / 2)),
    /** gable prism: ridge along X, unit size, base at y=0 */
    gable: () => {
      if (GEO.gable) return GEO.gable;
      const g = new T.BufferGeometry();
      const p = [
        -0.5, 0, 0.5, 0.5, 0, 0.5, 0.5, 1, 0, -0.5, 0, 0.5, 0.5, 1, 0, -0.5, 1, 0,   // front slope
        0.5, 0, -0.5, -0.5, 0, -0.5, -0.5, 1, 0, 0.5, 0, -0.5, -0.5, 1, 0, 0.5, 1, 0, // back slope
        -0.5, 0, -0.5, -0.5, 0, 0.5, -0.5, 1, 0, 0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 1, 0 // gables
      ];
      g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals();
      return (GEO.gable = g);
    },
    /** hip roof / pyramid frustum: base 1x1 at y=0, top inset t at y=1 */
    hip: (t) => {
      const key = 'hip' + t; if (GEO[key]) return GEO[key];
      const a = 0.5, b = 0.5 * t;
      const P = [[-a, 0, a], [a, 0, a], [a, 0, -a], [-a, 0, -a], [-b, 1, b], [b, 1, b], [b, 1, -b], [-b, 1, -b]];
      const idx = [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]];
      const pos = [];
      idx.forEach((q) => { const A = P[q[0]], B2 = P[q[1]], C = P[q[2]], D = P[q[3]]; pos.push(...A, ...B2, ...C, ...A, ...C, ...D); });
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
      return (GEO[key] = g);
    },
    /** arch-topped panel (window/door) in XY plane, width 1, height 1, depth 1 */
    arch: () => {
      if (GEO.arch) return GEO.arch;
      const s = new T.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0.5, 0.62); s.absarc(0, 0.62, 0.5, 0, Math.PI, false); s.lineTo(-0.5, 0);
      const g = new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 10 }); g.translate(0, 0, -0.5); g.scale(1, 1 / 1.12, 1); g.translate(0, -0.5, 0);
      return (GEO.arch = g);
    }
  };
  const _q = T && new T.Quaternion(), _e = T && new T.Euler(), _s = T && new T.Vector3(), _p = T && new T.Vector3();
  /** matrix from position, euler rotation, scale */
  G.M = function (x, y, z, rx, ry, rz, sx, sy, sz) {
    _e.set(rx || 0, ry || 0, rz || 0); _q.setFromEuler(_e);
    _s.set(sx == null ? 1 : sx, sy == null ? (sx == null ? 1 : sx) : sy, sz == null ? (sx == null ? 1 : sx) : sz);
    _p.set(x || 0, y || 0, z || 0);
    return new T.Matrix4().compose(_p, _q, _s);
  };
  G.Builder = function () { this.p = []; this.n = []; this.c = []; this.m = []; this.i = []; this.vc = 0; };
  const nm = T && new T.Matrix3(), tv = T && new T.Vector3(), tn = T && new T.Vector3();
  /**
   * add(geometry, matrix, color, matp, grad) — color css or linear array; matp [rough, metal, pattern];
   * grad: [bottomMul, topMul, y0, y1] darkens/brightens by local Y (cheap ambient occlusion).
   */
  G.Builder.prototype.add = function (geo, M, color, matp, grad) {
    const pos = geo.attributes.position, nor = geo.attributes.normal, base = this.vc;
    const col = G.lin(color || '#ffffff'), mp = matp || [0.7, 0, 0];
    nm.getNormalMatrix(M);
    let gy0 = 0, gy1 = 1;
    if (grad) { gy0 = grad[2] != null ? grad[2] : -0.5; gy1 = grad[3] != null ? grad[3] : 0.5; }
    for (let i = 0; i < pos.count; i++) {
      tv.fromBufferAttribute(pos, i);
      let k = 1;
      if (grad) { const t = Math.max(0, Math.min(1, (tv.y - gy0) / (gy1 - gy0))); k = grad[0] + (grad[1] - grad[0]) * t; }
      tv.applyMatrix4(M);
      this.p.push(tv.x, tv.y, tv.z);
      if (nor) { tn.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); this.n.push(tn.x, tn.y, tn.z); } else this.n.push(0, 1, 0);
      this.c.push(col[0] * k, col[1] * k, col[2] * k);
      this.m.push(mp[0], mp[1], mp[2]);
    }
    if (geo.index) { const I = geo.index.array; for (let i = 0; i < I.length; i++) this.i.push(base + I[i]); }
    else for (let i = 0; i < pos.count; i++) this.i.push(base + i);
    this.vc += pos.count;
    return this;
  };
  G.Builder.prototype.box = function (x, y, z, w, h, d, color, matp, ry, grad) { return this.add(G.geo.box(), G.M(x, y + h / 2, z, 0, ry || 0, 0, w, h, d), color, matp, grad); };
  G.Builder.prototype.build = function () {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute('matp', new T.Float32BufferAttribute(this.m, 3));
    g.setIndex(this.vc > 65535 ? new T.Uint32BufferAttribute(this.i, 1) : new T.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere();
    return g;
  };
  G.Builder.prototype.mesh = function (mat) { const m = new T.Mesh(this.build(), mat || G.mat.std); m.castShadow = true; m.receiveShadow = true; return m; };

  /* ---------------- loft: tapered tube along a smooth curve (brows, mustache, chains, lashes, piping) ---------------- */
  /** pts: [[x,y,z]...]; rad(t) → width radius; opt: { seg, steps, flat (depth/width), out: [x,y,z] preferred depth direction } */
  G.loft = function (pts, rad, opt) {
    opt = opt || {};
    const curve = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(p[0], p[1], p[2])), !!opt.closed, 'centripetal');
    const steps = opt.steps || 24, seg = opt.seg || 8, flat = opt.flat == null ? 1 : opt.flat;
    const out = new T.Vector3().fromArray(opt.out || [0, 0, 1]).normalize();
    const P = [], N = [], I = [];
    const t0 = _v(), side = _v(), dep = _v(), c = _v();
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      curve.getPointAt(t, c); curve.getTangentAt(t, t0);
      dep.copy(out).addScaledVector(t0, -out.dot(t0));
      if (dep.lengthSq() < 1e-6) dep.set(0, 1, 0).addScaledVector(t0, -t0.y);
      dep.normalize(); side.crossVectors(t0, dep).normalize();
      const r = typeof rad === 'function' ? rad(t) : rad;
      for (let k = 0; k < seg; k++) {
        const a = (k / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        P.push(c.x + side.x * ca * r + dep.x * sa * r * flat, c.y + side.y * ca * r + dep.y * sa * r * flat, c.z + side.z * ca * r + dep.z * sa * r * flat);
        // ellipse normal
        const nx = side.x * ca / 1 + dep.x * sa / Math.max(0.05, flat), ny = side.y * ca + dep.y * sa / Math.max(0.05, flat), nz = side.z * ca + dep.z * sa / Math.max(0.05, flat);
        const l = Math.hypot(nx, ny, nz) || 1; N.push(nx / l, ny / l, nz / l);
      }
    }
    for (let s = 0; s < steps; s++) for (let k = 0; k < seg; k++) {
      const a = s * seg + k, b = s * seg + (k + 1) % seg, c2 = (s + 1) * seg + k, d = (s + 1) * seg + (k + 1) % seg;
      I.push(a, c2, b, b, c2, d);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    g.setIndex(I);
    return g;
  };

  /* ---------------- canvas textures ---------------- */
  G.canvasTex = function (w, h, draw, srgb) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c);
    if (srgb !== false) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };

  /* ---------------- standard lighting rig ---------------- */
  /** key directional + hemisphere fill + rim; returns {key, hemi, rim} */
  G.lights = function (scene, o) {
    o = o || {};
    const hemi = new T.HemisphereLight(o.sky || 0xf3efe6, o.ground || 0x4a3f33, o.hemi == null ? 0.9 : o.hemi);
    scene.add(hemi);
    const key = new T.DirectionalLight(o.keyColor || 0xfff1dc, o.key == null ? 2.6 : o.key);
    key.position.fromArray(o.keyPos || [3, 6, 4]);
    key.castShadow = true;
    const p = G.prof();
    key.shadow.mapSize.set(p.shadowSize, p.shadowSize);
    key.shadow.bias = o.bias == null ? -0.0004 : o.bias;
    key.shadow.normalBias = o.normalBias == null ? 0.02 : o.normalBias;
    const s = o.shadowBox || 2;
    Object.assign(key.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 0.1, far: o.far || 30 });
    key.shadow.camera.updateProjectionMatrix();
    scene.add(key); scene.add(key.target);
    let rim = null;
    if (o.rim !== 0) { rim = new T.DirectionalLight(o.rimColor || 0xcfe0ff, o.rim == null ? 1.4 : o.rim); rim.position.fromArray(o.rimPos || [-3, 4, -4]); scene.add(rim); }
    return { key, hemi, rim };
  };

  /* ---------------- views & drawing ---------------- */
  /** view: { host (element), scene, camera, update(dt,w,h), dynamicShadows, clear:[hex, alpha], dprScale } */
  G.draw = function (view, dt) {
    if (!G.ok || G.lost || !view || !view.scene) return false;
    const host = view.host;
    if (!host || !host.isConnected) return false;
    const cw = host.clientWidth, ch = host.clientHeight;
    if (!cw || !ch) return false;
    if (canvas.parentNode !== host || (view.before && canvas.nextSibling !== view.before)) { if (view.before && view.before.parentNode === host) host.insertBefore(canvas, view.before); else host.appendChild(canvas); }
    // keep the engine in step with the saved setting (game load, settings screen)
    const q = setting();
    if (q !== G._q) { G._q = q; if (q !== 'auto' && q !== G.level) { G.level = q; applyLevel(); } }
    const p = G.prof();
    const dpr = Math.min(window.devicePixelRatio || 1, p.dpr) * (view.dprScale || 1);
    const W = Math.max(1, Math.round(cw * dpr)), H = Math.max(1, Math.round(ch * dpr));
    if (canvas.width !== W || canvas.height !== H) renderer.setSize(W, H, false);
    view.w = cw; view.h = ch; view.dpr = dpr;
    const t0 = performance.now();
    if (view.update) view.update(dt || 0, cw, ch);
    renderShadows(view);
    const cl = view.clear || [0x000000, 0];
    renderer.setClearColor(cl[0], cl[1]);
    renderer.render(view.scene, view.camera);
    G.lastView = view;
    const st = G.stats;
    st.ms = st.ms * 0.9 + (performance.now() - t0) * 0.1;
    st.tris = renderer.info.render.triangles; st.calls = renderer.info.render.calls;
    st.geos = renderer.info.memory.geometries; st.tex = renderer.info.memory.textures;
    st.w = W; st.h = H;
    const now = performance.now();
    if (dt && G._lastNow) { const iv = now - G._lastNow; if (iv < 1000) st.frameMs = st.frameMs ? st.frameMs * 0.9 + iv * 0.1 : iv; }
    if (dt) G._lastNow = now;
    if (dt) autoTune(dt);
    return true;
  };
  function renderShadows(view) {
    if (!renderer.shadowMap.enabled) return;
    if (view.dynamicShadows || view.shadowDirty || G.shadowDirty || view !== G._shadowView) {
      renderer.shadowMap.needsUpdate = true;
      view.shadowDirty = false; G.shadowDirty = false; G._shadowView = view;
    }
  }
  /** re-render the last drawn view (after a snapshot resized the shared canvas) */
  G.redraw = function () { const v = G.lastView; if (v && v.host && v.host.isConnected && canvas.parentNode === v.host) G.draw(v, 0); };
  /** detach the shared canvas from a host (when its screen is destroyed) */
  G.release = function (host) { if (canvas && canvas.parentNode && (!host || canvas.parentNode === host)) canvas.parentNode.removeChild(canvas); if (G.lastView && G.lastView.host === host) G.lastView = null; };

  /** render a scene into a new 2D canvas of the given size (portraits, thumbnails) */
  G.snapshot = function (scene, camera, w, h, clear) {
    if (!G.ok || G.lost) return null;
    const pw = canvas.width, ph = canvas.height;
    renderer.setSize(w, h, false);
    renderer.setClearColor(clear ? clear[0] : 0, clear ? clear[1] : 0);
    if (renderer.shadowMap.enabled) { renderer.shadowMap.needsUpdate = true; G._shadowView = null; }
    renderer.render(scene, camera);
    const out = document.createElement('canvas'); out.width = w; out.height = h;
    out.getContext('2d').drawImage(canvas, 0, 0);
    renderer.setSize(pw || 1, ph || 1, false);
    G.redraw();
    return out;
  };

  /* ---------------- lazy image upgrades: show the 2D fallback now, swap in the 3D render when ready ---------------- */
  const lazyQ = [], lazyMap = new Map(), lazyPending = new Set();
  let lazyT = 0;
  G.swapImg = function (from, to) {
    if (!from || !to) return;
    lazyMap.set(from, to);
    const imgs = document.getElementsByTagName('img');
    for (let i = 0; i < imgs.length; i++) if (imgs[i].getAttribute('src') === from) imgs[i].setAttribute('src', to);
  };
  G.upgraded = (from) => lazyMap.get(from) || null;
  G.lazy = function (fb, fn) {
    if (!G.ok || lazyMap.has(fb) || lazyPending.has(fb)) return;
    lazyPending.add(fb); lazyQ.push({ fb, fn });
    if (!lazyT) lazyT = setTimeout(runLazy, 60);
  };
  function runLazy() {
    lazyT = 0;
    const t0 = performance.now();
    while (lazyQ.length && performance.now() - t0 < 14) {
      const j = lazyQ.shift();
      try { const u = j.fn(); if (u) G.swapImg(j.fb, u); } catch (e) { console.error(e); }
      lazyPending.delete(j.fb);
    }
    if (lazyQ.length) lazyT = setTimeout(runLazy, 30);
  }

  /* ---------------- disposal ---------------- */
  G.dispose = function (root, keepShared) {
    if (!root) return;
    root.traverse((o) => {
      // a light's shadow map is a render target of its own (one texture per closed room/studio otherwise stayed on the GPU)
      if (o.isLight && o.shadow && o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; }
      if (o.geometry && !o.geometry.userData.shared && !(keepShared && keepShared.has(o.geometry))) o.geometry.dispose();
      if (o.material && !G.mats.includes(o.material) && o.material !== G.mat.blob) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach((m) => { if (m.userData && m.userData.shared) return; if (m.map && !m.map.userData.shared) m.map.dispose(); m.dispose(); });
      }
    });
    if (root.isScene) G.forget(root);
  };

  /* ---------------- dev diagnostics overlay (Investor Demo / developer mode) ---------------- */
  G.diag = function () {
    const s = G.stats;
    const lines = [
      'FPS ' + Math.round(s.fps || 0) + ' · кадр ' + (s.frameMs ? s.frameMs.toFixed(1) : '—') + ' ms · CPU отрисовки ' + s.ms.toFixed(1) + ' ms',
      'Треугольники ' + (s.tris || 0).toLocaleString('ru-RU') + ' · Draw calls ' + (s.calls || 0),
      'Геометрии ' + s.geos + ' · Текстуры ' + s.tex,
      'Профиль ' + G.level.toUpperCase() + ' · ' + s.w + '×' + s.h + (G.prof().shadows ? ' · тени' : '')
    ];
    if (s.fps && s.fps < 8) lines.push('⚠ страница в фоне / троттлинг — FPS не показателен');
    if (setting() === 'auto') lines.push('Авто-качество: ' + (tick.downs ? 'понижено ×' + tick.downs : 'стабильно'));
    // memory: only what the browser itself reports (Chromium), never an estimate
    if (performance.memory && performance.memory.usedJSHeapSize) lines.push('JS heap ' + Math.round(performance.memory.usedJSHeapSize / 1048576) + ' МБ (данные браузера)');
    else lines.push('Память: браузер не предоставляет данные');
    return lines;
  };
  /** small fixed overlay with G.diag(); toggled from the Demo / Developer panel */
  G.diagOn = false;
  let diagEl = null, diagT = 0;
  G.toggleDiag = function (on) {
    G.diagOn = on == null ? !G.diagOn : !!on;
    if (!G.diagOn && diagEl) { diagEl.remove(); diagEl = null; }
    try { localStorage.setItem('legacy_alpha_diag', G.diagOn ? '1' : '0'); } catch (e) { /* ignore */ }
  };
  try { G.diagOn = localStorage.getItem('legacy_alpha_diag') === '1'; } catch (e) { /* ignore */ }
  L.Diag = {
    tick() {
      if (!G.diagOn) return;
      const now = performance.now(); if (now - diagT < 500) return; diagT = now;
      if (!diagEl || !diagEl.isConnected) { diagEl = document.createElement('div'); diagEl.className = 'g3-diag'; (document.getElementById('app') || document.body).appendChild(diagEl); }
      diagEl.textContent = G.diag().join('\n');
    }
  };

  return G;
})();

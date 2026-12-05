/* LEGACY — 3D character studio (creation / appearance editor / profile) + integration of the 3D layer into the UI.
   Alpha 2.1: shows the Codex character models through L.Chars. If the character library cannot load (missing files,
   no module support), the Alpha 2.0 SDF avatar is used as an emergency fallback; without WebGL the 2D renderer stays. */
'use strict';
L.Studio = (function () {
  const G = L.G3, A = L.Avatar;
  const St = {};
  let T = window.THREE || null;

  /** studio view inside `host`; GL canvas goes under `before` (the transparent input canvas) */
  St.create = function (host, before, getApp, opts) {
    T = T || window.THREE;
    opts = opts || {};
    const scene = new T.Scene(); G.useEnv(scene);
    G.lights(scene, { key: 2.6, keyPos: [1.6, 3.4, 2.8], keyColor: 0xfff0dc, hemi: 0.75, sky: 0xf4efe6, ground: 0x3d3328, rim: 2.0, rimPos: [-2, 2.6, -2.2], rimColor: 0xd6e4ff, shadowBox: 1.1, bias: -0.0004, normalBias: 0.012 });
    const fill = new T.DirectionalLight(0xe8eefc, 0.6); fill.position.set(-2.5, 1.4, 2); scene.add(fill);
    // platform: dark wood disc with a brass rim + a soft contact shadow under the feet
    const B = new G.Builder();
    B.add(new T.CylinderGeometry(0.62, 0.64, 0.06, 64), G.M(0, -0.03, 0), '#3A2A20', [0.45, 0, 6]);
    B.add(new T.TorusGeometry(0.625, 0.009, 8, 96), G.M(0, -0.001, 0, Math.PI / 2, 0, 0), '#C9A24E', [0.28, 1, 0]);
    B.add(new T.CylinderGeometry(0.54, 0.54, 0.004, 64), G.M(0, 0.001, 0), '#2A1E17', [0.3, 0, 6]);
    const plat = B.mesh(); plat.castShadow = false; plat.receiveShadow = true; scene.add(plat);
    const blobTex = G.canvasTex(128, 128, (g, w, h) => { const rg = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); rg.addColorStop(0, 'rgba(0,0,0,0.55)'); rg.addColorStop(0.55, 'rgba(0,0,0,0.22)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(0, 0, w, h); });
    const blob = new T.Mesh(new T.PlaneGeometry(0.62, 0.62), new T.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2; blob.position.y = 0.0045; scene.add(blob);
    const cam = new T.PerspectiveCamera(opts.small ? 26 : 24, 1, 0.05, 20);
    const self = { host, scene, inst: null, sdf: null, key: '', yaw: 0.35, destroyed: false, zoom: 0, h: 1.84, headY: 1.38, mode: 'chars', pose: 'idle' };
    const view = { host, before, scene, camera: cam, dynamicShadows: true, clear: [0, 0] };
    const spin = document.createElement('div'); spin.className = 'g3-busy'; spin.innerHTML = '<i></i><span>' + (L.t ? L.t('charLoading') : 'Loading…') + '</span>';
    host.appendChild(spin);
    const chip = document.createElement('div'); chip.className = 'g3-load'; host.appendChild(chip);
    let firstShown = false;
    function sdfFallback() {
      if (self.destroyed || self.sdf || !A) return;
      self.mode = 'sdf';
      const app = A.normalize(getApp());
      A.prepare(app, () => {
        if (self.destroyed) return;
        self.sdf = A.create(app); scene.add(self.sdf.group); self.sdf.play('wave'); self.h = 1.4; self.headY = 1.0;
        spin.classList.remove('on');
      });
    }
    function start() {
      if (!L.Chars || L.Chars.failed) { sdfFallback(); return; }
      spin.classList.add('on');
      const inst = self.inst = L.Chars.create(getApp(), {});
      scene.add(inst.group);
      inst.on((ev, data) => {
        if (ev === 'loading') chip.classList.toggle('on', !!data && firstShown);
        if (ev === 'applied') {
          spin.classList.remove('on');
          if (!firstShown) { firstShown = true; inst.play('greet'); }
          if (opts.onApplied) opts.onApplied(data);
        }
        if (ev === 'error' && firstShown && opts.onError) opts.onError(data);
      });
      inst.ready.catch(() => {
        if (self.destroyed) return;
        if (self.inst) { self.inst.dispose(); self.inst = null; }
        if (opts.onError) opts.onError(new Error('fallback'));
        sdfFallback();
      });
    }
    start();
    function want() {
      const app = getApp();
      if (self.inst) { self.inst.set(app); return; }
      if (self.sdf) {
        const a = A.normalize(app), k = JSON.stringify(a);
        if (k !== self.key && !self.building) { self.building = true; A.prepare(a, () => { self.building = false; if (self.destroyed || !self.sdf) return; self.sdf.set(a); self.key = k; }); }
      }
    }
    view.update = function (dt, w, h) {
      want();
      const S = (L.UI && L.UI.state) || {};
      const target = S.previewYaw != null ? S.previewYaw : 0.35;
      self.yaw += (target - self.yaw) * Math.min(1, dt * 8);
      const zt = S.previewZoom != null ? S.previewZoom : 0;
      self.zoom += (zt - self.zoom) * Math.min(1, dt * 6);
      const ch = self.inst && self.inst.anim ? self.inst : null;
      if (ch) { self.h += (ch.height() - self.h) * Math.min(1, dt * 5); self.headY += (ch.headY() - self.headY) * Math.min(1, dt * 5); }
      const g = ch ? ch.group : self.sdf ? self.sdf.group : null;
      if (g) g.rotation.y = self.yaw;
      if (ch) ch.update(dt); else if (self.sdf) self.sdf.update(dt);
      cam.aspect = w / h;
      // full body: feet on the plinth (NDC yb), head below the screen title (NDC yt); zoom: head-and-shoulders close-up
      const tan = Math.tan((cam.fov * Math.PI / 180) / 2);
      // narrow phone stages: a little more headroom, the pose buttons sit in the top-right corner
      const yb = opts.small ? -0.84 : -0.86, yt = opts.small ? 0.8 : (w / h < 1.5 ? 0.52 : 0.68);
      const nar = Math.max(1, (opts.small ? 0.5 : 0.62) / cam.aspect);
      const dFull = self.h / ((yt - yb) * tan) * nar, cyFull = -yb * dFull * tan / nar;
      const dFace = (0.66 / 2) / tan * Math.max(1, 0.75 / cam.aspect), cyFace = self.headY + 0.1;
      const z = self.zoom, d = dFull + (dFace - dFull) * z, cy = cyFull + (cyFace - cyFull) * z;
      cam.position.set(0, cy, d); cam.lookAt(0, cy, 0);
      cam.updateProjectionMatrix();
    };
    self.render = function (dt) { if (!self.destroyed) G.draw(view, dt); };
    self.play = function (gname) {
      const i = self.inst || self.sdf; if (!i) return;
      if (gname === 'walk') { if (self.inst) self.inst.walk(true); return; }
      if (self.inst) self.inst.walk(false);
      if (gname !== 'idle') i.play(gname);
    };
    self.stats = () => (self.inst ? Object.assign({ mode: 'glb', state: self.inst.state() }, self.inst.info()) : { mode: self.sdf ? 'sdf' : 'none' });
    self.destroy = function () {
      self.destroyed = true;
      G.release(host);
      if (spin.parentNode) spin.parentNode.removeChild(spin);
      if (chip.parentNode) chip.parentNode.removeChild(chip);
      if (self.inst) self.inst.dispose();
      if (self.sdf) self.sdf.dispose();
      blobTex.dispose();
      G.dispose(scene);
    };
    return self;
  };

  /* ======================= integration ======================= */
  St.boot = function () {
    if (!G.init()) { document.documentElement.classList.add('no3d'); return; }
    document.documentElement.classList.add('has3d');
    L.City3D.install();
    // portraits: rendered from the character models when ready, 2D drawing meanwhile (swapped in place, no re-render)
    const av2D = L.Char.avatar;
    L.Char.avatar2D = av2D;
    L.Char.avatar = function (app, size, bg) {
      if (L.Chars && !L.Chars.failed) {
        const u = L.Chars.portrait(app, size, bg);
        if (u) return u;
        const fb = av2D(app, size, bg);
        L.Chars.portrait(app, size, bg, (url) => G.swapImg(fb, url));
        return fb;
      }
      if (A) {   // emergency fallback: Alpha 2.0 SDF portraits
        const u = A.portrait(app, size, bg, null);
        if (u) return u;
        const fb = av2D(app, size, bg);
        const up = G.upgraded(fb); if (up) return up;
        A.portrait(app, size, bg, fb);
        return fb;
      }
      return av2D(app, size, bg);
    };
    // only the catalog + the customization module are fetched in advance (a few KB); models load when first needed
    setTimeout(() => { if (L.Chars) L.Chars.boot().catch(() => {}); }, 400);
    L.Events.on('g3quality', () => { if (L.UI && L.UI.state && L.UI.state.world) L.UI.state.world.invalidate(); });
  };
  return St;
})();

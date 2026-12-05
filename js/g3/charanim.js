/* LEGACY — animation controller for the Codex characters (Alpha 2.2).
   Base layer: THREE.AnimationMixer with the clips shipped in the base GLBs — Idle (both), Greeting (both), Step (Aristocrat;
   for Gentleman the same clip is retargeted bone-by-bone through the rest-pose deltas, position/scale tracks dropped so
   his own proportions stay). Crossfades between them (exponential, ~0.15 s).
   Procedural layer on top, in character space, computed per rig from its own rest pose (male and female differ):
   - sitting down / standing up as one eased motion: the pelvis travels back-and-down onto the seat (or forward-and-up over
     the feet) while the feet stay planted on the floor (2-bone IK legs, flat feet), the torso hinges forward at the hips
     to keep the balance and the head stays on the partner;
   - seated pose: knees ~90°, hands resting on the table (2-bone IK arms with forearm twist, wrist and relaxed fingers),
     breathing and slow posture shifts;
   - gestures with ease in/out (keyframed hand paths, not constant rotations): speaking (alternating open-palm beats),
     thinking (hand to chin), agreement (nod, open hands), disagreement (head shake, raised palm), restrained displeasure
     (lean back, palm-down tap, tense shoulders), signing (writing hand + holding hand), bow (end of meeting);
   - standing handshake: the right hand is driven to an external world-space palm point (reach()), palm vertical,
     fingers and thumb closed around the partner's hand, torso leaning in; the director moves the shared point.
   Each frame every bone starts from the clip pose (no accumulated rotations); scratch vectors are reused (no per-frame
   allocation). Facial animation lives in L.Face (js/g3/face.js). */
'use strict';
L.CharAnim = (function () {
  const CA = {};
  let T = null;
  let V, Q;
  const _v = [], _q = [];
  let _m0, _m1;
  const smooth = (x) => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  const smoother = (x) => x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (x * 6 - 15) + 10);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const ALIAS = { explain: 'speak', speaking: 'speak', thinking: 'think', positive: 'yes', negative: 'no', signing: 'sign', handshake: 'shake', greeting: 'greet', wave: 'greet', happy: 'greet', displeasure: 'displeased', annoyed: 'displeased', end: 'bow' };
  const DUR = { speak: 2.4, think: 2.8, yes: 1.5, no: 1.6, displeased: 2.0, sign: 2.6, shake: 2.6, bow: 1.5 };
  const STATE = { speak: 'Speaking', think: 'Thinking', yes: 'Positive', no: 'Negative', displeased: 'Displeased', sign: 'Signing', shake: 'Handshake', bow: 'Bow' };

  function init() {
    if (T) return;
    T = window.THREE; V = T.Vector3; Q = T.Quaternion;
    for (let i = 0; i < 64; i++) { _v.push(new V()); _q.push(new Q()); }
    _m0 = new T.Matrix4(); _m1 = new T.Matrix4();
  }

  function Ctl(api, gender, prev) {
    init();
    this.api = api; this.root = api.root; this.gender = gender;
    const S = (n) => T.PropertyBinding.sanitizeNodeName(n);
    this.B = {}; this.R = {};
    const root = this.root;
    root.updateMatrixWorld(true);
    const inv = new T.Matrix4().copy(root.matrixWorld).invert(), m = new T.Matrix4(), sc = new V();
    root.traverse((o) => {
      if (!o.isBone) return;
      m.multiplyMatrices(inv, o.matrixWorld);
      const P = new V(), W = new Q(); m.decompose(P, W, sc);
      this.B[o.name] = o; this.R[o.name] = { q: o.quaternion.clone(), W, P };
    });
    const need = ['Root', 'Hips', 'Spine', 'Chest', 'Neck', 'Head', 'UpperArm.L', 'Forearm.L', 'Hand.L', 'UpperArm.R', 'Forearm.R', 'Hand.R', 'Thigh.L', 'Shin.L', 'Foot.L', 'Thigh.R', 'Shin.R', 'Foot.R'].map(S);
    this.missing = need.filter((n) => !this.B[n]);
    this.bl = Object.keys(this.B).map((k) => this.B[k]); this.cq = this.bl.map((b) => this.R[b.name].q.clone());
    this.procOk = !this.missing.length;
    if (!this.procOk) console.warn('[CharAnim] missing bones, procedural layer off:', this.missing);
    this.n = (x) => S(x);
    const R = this.R, n = this.n;
    // measurements of this rig (character space, metres)
    const P = (b) => R[n(b)] ? R[n(b)].P : new V();
    this.hipY = P('Thigh.L').y; this.ankleY = P('Foot.L').y; this.headY = P('Head').y;
    this.thighLen = P('Shin.L').distanceTo(P('Thigh.L')); this.shinLen = P('Foot.L').distanceTo(P('Shin.L'));
    this.upperLen = P('Forearm.L').distanceTo(P('UpperArm.L')); this.foreLen = P('Hand.L').distanceTo(P('Forearm.L'));
    this.shoulderX = Math.abs(P('UpperArm.L').x); this.shoulderY = P('UpperArm.L').y;
    this.palmOff = R[n('Middle1.L')] ? P('Middle1.L').distanceTo(P('Hand.L')) * 0.55 : 0.04;
    this.footZ0 = (P('Foot.L').z + P('Foot.R').z) / 2;
    this.footF = (P('Thigh.L').z) + this.thighLen * 0.9 + 0.05;          // seated: feet in front of the hips (knees ~90°)
    this.F = this.footF - this.footZ0;                                   // standing up moves the body this far forward, over the feet
    let top = 0;
    root.traverse((o) => { if (o.isMesh && o.geometry.boundingBox && !/^LEGACY_/.test((o.parent && o.parent.name) || '')) top = Math.max(top, o.geometry.boundingBox.max.y); });
    this.height = top || this.headY + 0.42;
    this.thighR = gender === 'f' ? 0.075 : 0.085;
    // mixer
    this.mixer = new T.AnimationMixer(root);
    this.acts = {};
    const clip = (nm) => api.animations.find((c) => c.name === nm);
    ['Idle', 'Greeting', 'Step'].forEach((nm) => { const c = clip(nm); if (c) this.acts[nm] = this.mixer.clipAction(c); });
    this.w = { Idle: 1, Greeting: 0, Step: 0 };
    if (this.acts.Idle) { this.acts.Idle.play(); this.acts.Idle.time = Math.random() * 1.5; }
    if (this.acts.Greeting) { const g = this.acts.Greeting; g.setLoop(T.LoopOnce, 1); g.clampWhenFinished = true; }
    if (this.acts.Step) this.acts.Step.setLoop(T.LoopRepeat, Infinity);
    // state
    this.t = Math.random() * 20; this.sitK = 0; this.sitTarget = 0; this.standZ = this.F;
    this.greetOn = false; this.walkOn = false; this.g = null;
    this.look = null; this.gaze = { yaw: 0, pitch: 0, ty: 0, tp: 0, next: 1 };
    this.seat = null; this.drop = 0; this.sw = 0; this.state = 'StandingIdle';
    this.shift = { v: 0, tv: 0, next: 4 };                                  // slow seated posture shifts
    this.rch = { on: false, w: 0, p: new V(), dir: new V(0, 0, 1) };         // external right-hand target (handshake)
    this.stepSpeed = 0;
    // procedural locomotion (the pack's Step clip is a step in place: fine as a preview, it cannot carry the body)
    this.loco = { on: false, w: 0, phase: 0, have: false, init: false, prev: new V(), vel: new V(), left: 0,
      feet: [0, 1].map(() => ({ p: new V(), from: new V(), to: new V(), cur: new V(), swing: false, ph: 0 })) };
    if (prev) {
      this.sitK = prev.sitK; this.sitTarget = prev.sitTarget; this.look = prev.look; this.standZ = prev.standZ === 0 ? 0 : this.F;
      if (prev.seatRaw) this.setSeat(prev.seatRaw);
      if (prev.walkOn) this.walk(true);
      if (prev.rch && prev.rch.on) { this.rch.on = true; this.rch.p.copy(prev.rch.p); this.rch.dir.copy(prev.rch.dir); }
    }
    this.update(0);
  }
  const C = Ctl.prototype;

  /* ---------------- public API ---------------- */
  C.setSit = function (on, instant) {
    if (!instant && (on ? 1 : 0) !== this.sitTarget) this.greetOn = false;   // a wave does not blend into getting up / down
    this.sitTarget = on ? 1 : 0;
    if (instant) this.sitK = this.sitTarget;
    if (on) this.walk(false);
  };
  /** seat geometry in world units: seat surface height, table top height, horizontal distance hip -> table edge, scale of the character */
  C.setSeat = function (s) {
    this.seatRaw = s;
    const k = s.scale || 1;
    this.seat = { seatY: s.seatY / k, tableY: s.tableY != null ? s.tableY / k : null, tableZ: s.tableDist != null ? s.tableDist / k : null };
    this.drop = Math.max(0, this.hipY - (this.seat.seatY + this.thighR));
  };
  C.lookAt = function (v3) { this.look = v3 ? v3.clone() : null; };
  C.walk = function (on) {
    this.walkOn = !!on;
    if (on) this.greetOn = false;          // a wave does not blend into the step cycle
    if (on && !this.acts.Step && !this.stepP) {
      this.stepP = CA.stepClip(this).then((clip) => { if (clip && this.mixer) { this.acts.Step = this.mixer.clipAction(clip); this.acts.Step.setLoop(T.LoopRepeat, Infinity); } }).catch((e) => console.warn('[CharAnim] no step clip', e));
    }
  };
  C.play = function (name) {
    name = ALIAS[name] || name;
    if (name === 'greet') {
      const g = this.acts.Greeting; if (!g) return;
      g.reset(); g.play(); this.greetOn = true;
      return;
    }
    if (name === 'stand') { this.setSit(false); return; }
    if (!DUR[name]) return;
    this.g = { name, t: 0, dur: DUR[name] };
  };
  /** standing handshake: drive the right palm to a world point (null releases it, eased) */
  C.reach = function (p, dir) {
    if (!p) { this.rch.on = false; return; }
    this.rch.on = true; this.rch.p.copy(p);
    if (dir) this.rch.dir.copy(dir);
  };
  /** walking driven by the director: it moves/turns the group, the feet step and stay planted on the floor in world space */
  C.locomote = function (on) {
    const lo = this.loco;
    if (on && !lo.on) { lo.have = false; if (lo.w < 0.01) lo.init = false; }
    if (!on && lo.on) lo.left = 2;                   // finish with both feet under the body
    lo.on = !!on;
    if (on) this.greetOn = false;
  };
  C.walking = function () { return this.loco.w > 0.01; };
  /** after standing up the body stands `F` ahead of the group origin: the director moves the group there and calls this */
  C.rebase = function () { if (this.sitK > 0 || this.standZ === 0) return 0; this.standZ = 0; return this.F; };
  C.busy = function () { return !!this.g || this.greetOn || (this.sitK > 0 && this.sitK < 1) || this.rch.w > 0.01; };
  C.dispose = function () {
    if (!this.mixer) return;
    this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.root);
    this.mixer = null;
  };
  /** a fixed, calm standing pose for portraits (no wandering gaze) */
  C.portraitPose = function () {
    this.sitK = this.sitTarget = 0; this.g = null; this.greetOn = false; this.walkOn = false; this.rch.on = false; this.rch.w = 0;
    this.w = { Idle: 1, Greeting: 0, Step: 0 };
    Object.keys(this.acts).forEach((k) => { const a = this.acts[k]; a.enabled = true; a.setEffectiveWeight(k === 'Idle' ? 1 : 0); });
    if (this.acts.Idle) { this.acts.Idle.play(); this.acts.Idle.time = 0.45; }
    this.look = null; this.gaze = { yaw: 0.1, pitch: -0.02, ty: 0.1, tp: -0.02, next: 1e9 };
    this.clipPose(0);
    this.procedural(0, 0);
  };
  /** walking speed of the step clip (character units / s), measured once from the clip itself: velocity of the planted foot */
  C.measureStep = function () {
    if (this.stepSpeed || !this.acts.Step) return this.stepSpeed;
    const clip = this.acts.Step.getClip(), mx = new T.AnimationMixer(this.root), a = mx.clipAction(clip);
    a.play();
    const saved = this.bl.map((b) => [b.position.clone(), b.quaternion.clone(), b.scale.clone()]);
    const N = 60, D = clip.duration, fl = this.B[this.n('Foot.L')], fr = this.B[this.n('Foot.R')];
    const pts = [];
    for (let i = 0; i <= N; i++) {
      mx.setTime(D * i / N);
      pts.push([this.pos(fl, new V()), this.pos(fr, new V())]);
    }
    let sum = 0, cnt = 0;
    for (let i = 0; i < N; i++) for (let k = 0; k < 2; k++) {
      if (pts[i][k].y > pts[i][1 - k].y) continue;               // the lower foot carries the body
      sum += -(pts[i + 1][k].z - pts[i][k].z) / (D / N); cnt++;
    }
    mx.stopAllAction(); mx.uncacheRoot(this.root);
    this.bl.forEach((b, i) => { b.position.copy(saved[i][0]); b.quaternion.copy(saved[i][1]); b.scale.copy(saved[i][2]); });
    this.stepSpeed = cnt ? clamp(sum / cnt, 0.08, 2) : 0.4;
    this.stepDur = D;
    return this.stepSpeed;
  };

  /* ---------------- frame update ---------------- */
  C.update = function (dt) {
    if (!this.mixer) return;
    dt = Math.min(dt || 0, 0.1);
    this.t += dt;
    // sitting down 1.35 s, standing up 1.15 s (the motion curves below give the ease in / out)
    const dur = this.sitTarget > this.sitK ? 1.35 : 1.15, sp = dt / dur;
    this.sitK += clamp(this.sitTarget - this.sitK, -sp, sp);
    const sw = smooth(this.sitK);
    // gesture timeline
    if (this.g) { this.g.t += dt; if (this.g.t >= this.g.dur) this.g = null; }
    const gr = this.acts.Greeting;
    if (this.greetOn && gr && gr.time >= gr.getClip().duration - 0.45) this.greetOn = false;
    // external reach weight (ease in 0.35 s, out 0.45 s)
    const r = this.rch, rt = r.on ? 1 : 0;
    r.w += (rt - r.w) * (dt > 0 ? 1 - Math.exp(-dt / (r.on ? 0.16 : 0.2)) : 1);
    if (!r.on && r.w < 0.002) r.w = 0;
    // clip weights (crossfades)
    // (runs every frame for every visible character: no objects, arrays or closures are created here)
    const wG = this.greetOn ? 1 : 0, wS = this.walkOn && this.acts.Step && this.sitK < 0.01 ? 1 : 0;
    const f = dt > 0 ? 1 - Math.exp(-dt / 0.12) : 1, w = this.w;
    w.Greeting += (wG - w.Greeting) * f; if (w.Greeting < 0.002 && !wG) w.Greeting = 0;
    w.Step += (wS - w.Step) * f; if (w.Step < 0.002 && !wS) w.Step = 0;
    this.w.Idle = Math.max(0, 1 - this.w.Greeting - this.w.Step);
    for (const k in this.acts) {
      const a = this.acts[k], w = this.w[k] || 0;
      if (w > 0 && !a.isRunning() && !(k === 'Greeting' && a.time > 0)) a.play();
      a.enabled = true; a.setEffectiveWeight(w);
    }
    if (this.acts.Step && this.w.Step === 0 && this.acts.Step.isRunning() && !this.walkOn) this.acts.Step.stop();
    // every bone starts the frame from last frame's clip pose: bones without tracks keep their rest pose (no accumulation),
    // bones whose track value did not change still have it (THREE's PropertyMixer skips unchanged writes)
    this.clipPose(dt);
    this.procedural(dt, sw);
    this.state = this.sitK > 0 && this.sitK < 1 ? (this.sitTarget ? 'SittingDown' : 'StandingUp')
      : r.w > 0.5 ? 'Handshake'
      : this.greetOn ? 'Greeting'
      : this.g ? STATE[this.g.name]
      : sw > 0.5 ? 'SeatedIdle' : this.loco.w > 0.5 || this.w.Step > 0.5 ? 'Walking' : 'StandingIdle';
  };

  C.clipPose = function (dt) {
    const bl = this.bl, cq = this.cq;
    for (let i = 0; i < bl.length; i++) bl[i].quaternion.copy(cq[i]);
    this.mixer.update(dt || 0);
    for (let i = 0; i < bl.length; i++) cq[i].copy(bl[i].quaternion);
  };
  /* ---------------- helpers (character space = the pack root, before its seated offset) ---------------- */
  C.wq = function (o, out) { out.identity(); while (o && o !== this.root) { out.premultiply(o.quaternion); o = o.parent; } return out; };
  C.pos = function (o, out) { o.updateWorldMatrix(true, false); out.setFromMatrixPosition(o.matrixWorld); return this.root.worldToLocal(out); };
  /** rotate a bone by `rot` expressed in character space (keeps whatever the mixer set) */
  C.addRot = function (b, rot) {
    if (!b) return;
    const wp = this.wq(b.parent, _q[60]);
    const r = _q[61].copy(wp).invert().multiply(rot).multiply(wp);
    b.quaternion.premultiply(r);
  };
  /** blend a bone toward an absolute character-space orientation */
  C.setWorld = function (b, wt, w) {
    const wp = this.wq(b.parent, _q[62]);
    const local = _q[63].copy(wp).invert().multiply(wt);
    if (w >= 0.999) b.quaternion.copy(local); else b.quaternion.slerp(local, w);
  };
  function ik(S, H, a, b, pole, outE, outH) {
    const d = _v[58].subVectors(H, S); let L = d.length();
    const dir = d.normalize();
    L = clamp(L, Math.abs(a - b) + 1e-3, a + b - 1e-3);
    const x = (a * a - b * b + L * L) / (2 * L), h = Math.sqrt(Math.max(0, a * a - x * x));
    const pp = _v[59].copy(pole).addScaledVector(dir, -pole.dot(dir));
    if (pp.lengthSq() < 1e-8) pp.set(0, -1, 0);
    pp.normalize();
    outE.copy(S).addScaledVector(dir, x).addScaledVector(pp, h);
    outH.copy(S).addScaledVector(dir, L);
  }
  /** rotation taking the frame (a0, h0) to (a1, h1) — no allocation */
  function frame(a0, h0, a1, h1, out) {
    const c0 = _v[50].crossVectors(a0, h0).normalize(), c1 = _v[51].crossVectors(a1, h1).normalize();
    const hh0 = _v[52].crossVectors(c0, a0), hh1 = _v[53].crossVectors(c1, a1);
    _m0.makeBasis(a0, hh0, c0); _m1.makeBasis(a1, hh1, c1);
    return out.setFromRotationMatrix(_m1.multiply(_m0.transpose()));
  }
  const axisQ = (ax, ang, out) => out.setFromAxisAngle(ax, ang);

  /* ---------------- procedural layer ---------------- */
  /** pelvis path of the sit/stand motion: z (back toward the seat) leads, y (down onto it) follows */
  const EZ = (k) => smoother(clamp(k / 0.82, 0, 1)), EY = (k) => smoother(clamp((k - 0.12) / 0.88, 0, 1));
  C.procedural = function (dt, sw) {
    if (!this.procOk) return;
    const B = this.B, n = this.n;
    const g = this.g, gt = g ? g.t : 0, gd = g ? g.dur : 1;
    const env = g ? smooth(gt / 0.32) * smooth((gd - gt) / 0.45) : 0;
    const gname = g ? g.name : '';
    const k = clamp(this.sitK, 0, 1);
    this.sw = sw;
    // root motion of the sit/stand: feet stay where they are, the body travels between the seat and the standing spot
    const ey = EY(k), ez = EZ(k);
    this.rootY = -this.drop * ey; this.rootZ = this.standZ * (1 - ez);
    this.root.position.set(0, this.rootY, this.rootZ);
    const X = _v[0].set(1, 0, 0), Y = _v[1].set(0, 1, 0);
    // posture: the torso hinges at the hips during the transition (balance over the feet), sits upright, leans into gestures
    const trans = k > 0 && k < 1 ? Math.pow(Math.sin(Math.PI * k), 1.3) : 0;
    const sh = this.shift;
    if (sw > 0.5) { sh.next -= dt; if (sh.next <= 0) { sh.tv = -0.02 + Math.random() * 0.06; sh.next = 5 + Math.random() * 6; } } else sh.tv = 0;
    sh.v += (sh.tv - sh.v) * (dt > 0 ? 1 - Math.exp(-dt / 1.6) : 1);
    const breath = Math.sin(this.t * Math.PI * 2 * 0.22);
    let hinge = trans * 0.5, lean = sw * (0.06 + sh.v);
    if (gname === 'sign') lean += 0.14 * env;
    else if (gname === 'speak') lean += 0.05 * env;
    else if (gname === 'no') lean -= 0.06 * env;
    else if (gname === 'displeased') lean -= 0.09 * env;
    else if (gname === 'think') lean += 0.03 * env;
    else if (gname === 'bow') hinge += 0.2 * env;
    const rw = this.rch.w;
    if (rw > 0) lean += 0.07 * rw;
    if (sw > 0.001 || hinge > 0) this.addRot(B[n('Hips')], axisQ(X, hinge - 0.07 * sw, _q[0]));
    this.addRot(B[n('Spine')], axisQ(X, lean * 0.45 + trans * 0.08 + breath * 0.006 * sw, _q[0]));
    this.addRot(B[n('Chest')], axisQ(X, lean * 0.55 + trans * 0.06 + breath * 0.01 * sw, _q[0]));
    if (rw > 0) this.addRot(B[n('Chest')], axisQ(Y, 0.09 * rw, _q[0]));          // the right shoulder comes forward
    // shoulders: breathing, tension in displeasure
    const tense = gname === 'displeased' ? 0.05 * env : 0;
    const clv = breath * 0.008 * sw + tense;
    if (clv) { const Zz = _v[2].set(0, 0, 1); this.addRot(B[n('Clavicle.L')], axisQ(Zz, clv, _q[0])); this.addRot(B[n('Clavicle.R')], axisQ(Zz, -clv, _q[0])); }
    // head: look target or idle gaze, gesture motions; it keeps level while the torso hinges
    this.headLook(dt, gname, gt, gd, env, hinge + lean * 0.8 + trans * 0.14);
    if (k > 0.0005) this.legs(k, ey, ez);
    else if (this.loco.on || this.loco.w > 0) this.locomotion(dt);
    this.arms(sw, k, gname, gt, env);
  };
  C.headLook = function (dt, gname, gt, gd, env, bodyPitch) {
    const B = this.B, R = this.R, n = this.n, gz = this.gaze;
    gz.next -= dt;
    if (gz.next <= 0) { gz.ty = (Math.random() - 0.5) * 0.5; gz.tp = (Math.random() - 0.5) * 0.12; gz.next = 2.2 + Math.random() * 3; }
    let ty = gz.ty, tp = gz.tp;
    if (this.look) {
      const tl = _v[3].copy(this.look); this.root.worldToLocal(tl);
      const hp = R[n('Head')].P;
      ty = clamp(Math.atan2(tl.x - hp.x, tl.z - hp.z), -0.75, 0.75) * 0.85 + gz.ty * 0.15;
      tp = clamp(Math.atan2(hp.y + 0.12 - tl.y, Math.hypot(tl.x - hp.x, tl.z - hp.z)), -0.3, 0.35);
    }
    const k = dt > 0 ? 1 - Math.exp(-dt / 0.28) : 1;
    gz.yaw += (ty - gz.yaw) * k; gz.pitch += (tp - gz.pitch) * k;
    let yaw = gz.yaw, pitch = gz.pitch - bodyPitch * 0.7, roll = 0;
    const p = gt / gd;
    if (gname === 'yes') pitch += Math.sin(p * Math.PI * 4) * 0.15 * (1 - p) * env;
    else if (gname === 'no') yaw += Math.sin(p * Math.PI * 4) * 0.2 * (1 - p * 0.6) * env;
    else if (gname === 'displeased') { pitch += 0.06 * env; yaw -= 0.16 * env; roll -= 0.05 * env; }
    else if (gname === 'think') { pitch += 0.05 * env; roll += 0.09 * env; yaw -= 0.12 * env; }
    else if (gname === 'sign') pitch += 0.42 * env;
    else if (gname === 'bow') pitch += 0.22 * env;
    else if (gname === 'speak') pitch += Math.sin(gt * Math.PI * 2.6) * 0.03 * env;
    if (this.rch.w > 0) pitch += 0.06 * this.rch.w;
    const Y = _v[1].set(0, 1, 0), X = _v[0].set(1, 0, 0), Zz = _v[2].set(0, 0, 1);
    this.addRot(B[n('Neck')], _q[1].setFromAxisAngle(Y, yaw * 0.35).multiply(_q[2].setFromAxisAngle(X, pitch * 0.35)));
    this.addRot(B[n('Head')], _q[1].setFromAxisAngle(Y, yaw * 0.65).multiply(_q[2].setFromAxisAngle(X, pitch * 0.65)).multiply(_q[3].setFromAxisAngle(Zz, roll)));
  };
  /** planted feet: the floor is fixed in the group's space, the body moves above it */
  C.legs = function (k, ey, ez) {
    const B = this.B, R = this.R, n = this.n;
    const wl = smooth(k / 0.06);                     // a short blend at the very start of the motion only
    const floorY = this.drop * ey;                   // character space: the root is lowered by drop*ey
    // character space: feet under the body when standing, `F` ahead when seated; with standZ = F the group-space foot
    // position (footF) never changes, i.e. the feet are planted while the root travels
    const footZ = this.footZ0 + this.F * ez;
    const spreadK = smooth(k);
    for (let i = 0; i < 2; i++) {
      const sd = i ? 'R' : 'L', s = i ? -1 : 1;
      const th = B[n('Thigh.' + sd)], sh = B[n('Shin.' + sd)], ft = B[n('Foot.' + sd)];
      const S = this.pos(th, _v[4]);
      const a = this.thighLen, b = this.shinLen;
      const spread = 1 + ((this.gender === 'f' ? 1.0 : 1.3) - 1) * spreadK;
      const fx = R[ft.name].P.x * (1 - spreadK) + S.x * spread * spreadK;
      const A = _v[5].set(fx, this.ankleY + floorY, footZ);
      const pole = _v[6].set(s * 0.12 * spreadK, 0.7, 1).normalize();
      const E = _v[7], H = _v[8];
      ik(S, A, a, b, pole, E, H);
      const dTh = _v[9].subVectors(E, S).normalize(), dSh = _v[10].subVectors(H, E).normalize();
      const r0 = _v[11].subVectors(R[n('Shin.' + sd)].P, R[n('Thigh.' + sd)].P).normalize();
      const r1 = _v[12].subVectors(R[n('Foot.' + sd)].P, R[n('Shin.' + sd)].P).normalize();
      this.setWorld(th, _q[4].setFromUnitVectors(r0, dTh).multiply(R[th.name].W), wl);
      this.setWorld(sh, _q[5].setFromUnitVectors(r1, dSh).multiply(R[sh.name].W), wl);
      this.setWorld(ft, R[ft.name].W, wl);           // feet flat on the floor
    }
  };
  /* ---------------- procedural walk: world-planted feet, swing arcs, pelvis bob/sway, counter-rotation, arm swing ------- */
  C.locomotion = function (dt) {
    const lo = this.loco, holder = this.root.parent;
    if (!holder) return;
    const B = this.B, R = this.R, n = this.n;
    holder.updateWorldMatrix(true, false);
    const hp = _v[44].setFromMatrixPosition(holder.matrixWorld);
    const sc = holder.matrixWorld.getMaxScaleOnAxis() || 1;
    if (!lo.have) { lo.prev.copy(hp); lo.vel.set(0, 0, 0); lo.have = true; }
    if (dt > 0) { lo.vel.subVectors(hp, lo.prev).divideScalar(dt); lo.vel.y = 0; }
    lo.prev.copy(hp);
    const anySwing = lo.feet[0].swing || lo.feet[1].swing;
    const active = lo.on || lo.left > 0 || anySwing;
    lo.w += ((active ? 1 : 0) - lo.w) * (dt > 0 ? 1 - Math.exp(-dt / (active ? 0.12 : 0.18)) : 1);
    if (!active && lo.w < 0.003) { lo.w = 0; lo.init = false; return; }
    const hq = holder.getWorldQuaternion(_q[30]);
    const neutral = (i, out) => out.set(R[n(i ? 'Foot.R' : 'Foot.L')].P.x * 1.05, 0, this.footZ0).multiplyScalar(sc).applyQuaternion(hq).add(hp);
    if (!lo.init) {                                   // plant both feet where they are now
      for (let i = 0; i < 2; i++) { const f = lo.feet[i]; neutral(i, f.p); f.cur.copy(f.p); f.swing = false; }
      lo.phase = 0; lo.init = true;
    }
    const cad = 1.75, Tc = 2 / cad, duty = 0.6;       // steps per second; a cycle = two steps
    if (active && dt > 0) lo.phase += dt / Tc;
    const lift = 0.055 * sc;
    for (let i = 0; i < 2; i++) {
      const f = lo.feet[i];
      const ph = ((lo.phase + 0.5 * i) % 1 + 1) % 1;
      const inSwing = ph >= duty;
      if (inSwing && !f.swing && active && (lo.on || lo.left > 0)) {
        f.swing = true; f.from.copy(f.p);
        neutral(i, f.to);
        if (lo.on) f.to.addScaledVector(lo.vel, Tc * (1 - duty) + Tc * duty * 0.5);
        else lo.left--;
      }
      if (f.swing && (!inSwing || ph < f.ph)) { f.swing = false; f.p.copy(f.to); }
      f.ph = ph;
      if (f.swing) {
        const u = clamp((ph - duty) / (1 - duty), 0, 1);
        f.cur.lerpVectors(f.from, f.to, smooth(u)); f.cur.y = hp.y + lift * Math.sin(Math.PI * u);
      } else f.cur.copy(f.p);
    }
    const w = lo.w, cyc = lo.phase * Math.PI * 2;
    // pelvis: lowest at double support, a little side sway over the carrying foot
    this.root.position.y += -0.012 * Math.cos(cyc * 2) * w - 0.006 * w;
    this.root.position.x += 0.009 * Math.sin(cyc) * w;
    const Y = _v[1].set(0, 1, 0), X = _v[0].set(1, 0, 0);
    this.addRot(B[n('Hips')], axisQ(Y, 0.07 * Math.sin(cyc) * w, _q[0]));
    this.addRot(B[n('Chest')], axisQ(Y, -0.09 * Math.sin(cyc) * w, _q[0]));
    this.addRot(B[n('Spine')], axisQ(X, 0.035 * w, _q[0]));
    // arms swing opposite to the legs
    const sw2 = 0.22 * Math.sin(cyc + 0.25) * w;
    this.addRot(B[n('UpperArm.L')], axisQ(X, sw2, _q[0]));
    this.addRot(B[n('UpperArm.R')], axisQ(X, -sw2, _q[0]));
    this.addRot(B[n('Forearm.L')], axisQ(X, -0.12 * w - Math.max(0, -sw2) * 0.5, _q[0]));
    this.addRot(B[n('Forearm.R')], axisQ(X, -0.12 * w - Math.max(0, sw2) * 0.5, _q[0]));
    // legs to the planted / swinging feet
    for (let i = 0; i < 2; i++) {
      const sd = i ? 'R' : 'L', f = lo.feet[i];
      const th = B[n('Thigh.' + sd)], sh = B[n('Shin.' + sd)], ft = B[n('Foot.' + sd)];
      const S = this.pos(th, _v[4]);
      const A = _v[5].copy(f.cur); A.y += this.ankleY * sc; this.root.worldToLocal(A);
      const pole = _v[6].set(0, 0.15, 1).normalize();
      const E = _v[7], H = _v[8];
      ik(S, A, this.thighLen, this.shinLen, pole, E, H);
      const dTh = _v[9].subVectors(E, S).normalize(), dSh = _v[10].subVectors(H, E).normalize();
      const r0 = _v[11].subVectors(R[n('Shin.' + sd)].P, R[n('Thigh.' + sd)].P).normalize();
      const r1 = _v[12].subVectors(R[n('Foot.' + sd)].P, R[n('Shin.' + sd)].P).normalize();
      this.setWorld(th, _q[4].setFromUnitVectors(r0, dTh).multiply(R[th.name].W), w);
      this.setWorld(sh, _q[5].setFromUnitVectors(r1, dSh).multiply(R[sh.name].W), w);
      // flat foot, heel rising before the toe-off and the toe lifting through the swing
      const ph = f.ph, pitch = f.swing ? 0.18 * Math.sin(Math.PI * clamp((ph - duty) / (1 - duty), 0, 1)) : ph > duty - 0.12 ? -0.25 * smooth((ph - (duty - 0.12)) / 0.12) : 0;
      this.setWorld(ft, _q[6].setFromAxisAngle(X, pitch).multiply(R[ft.name].W), w);
    }
  };
  /** hand target for one side (character space) + palm direction, wrist straightness, finger curl, thumb */
  C.handTarget = function (sd, S, gname, gt, env, out, o) {
    const s = sd === 'L' ? 1 : -1;
    const L2 = this.upperLen + this.foreLen;
    const st = this.seat || {};
    // seat/table heights are given in world units (lowered body); in character space the table is `drop` higher
    const tY = (st.tableY != null ? st.tableY : this.hipY - this.drop + 0.2) + this.drop * this.sw;
    const tZ = st.tableZ != null ? st.tableZ : 0.28;
    out.set(s * this.shoulderX * 0.62, tY + 0.035, tZ + 0.06);
    o.nd.set(-s * 0.45, -1, 0.1).normalize(); o.wrist = 0.25; o.curl = 0.32; o.thumb = 0.2;
    if (!env) return o;
    const G = _v[14], gnd = _v[16];
    let wrist = 0.25, curl = 0.32, thumb = 0.2;
    const p = gt / (this.g ? this.g.dur : 1);
    if (gname === 'speak') {
      // alternating beats: the right hand leads, the left answers more quietly; palms up and open
      const main = sd === 'R', ph = gt * (main ? 1.25 : 1.05) + (main ? 0 : 0.45);
      const beat = 0.5 - 0.5 * Math.cos(Math.PI * 2 * ph), amp = main ? 1 : 0.55;
      G.copy(S).add(_v[15].set(-s * (0.12 + 0.08 * beat), -0.36 + 0.1 * beat * amp, 0.62 + 0.06 * beat).multiplyScalar(L2));
      G.y = Math.max(G.y, tY + 0.05);
      gnd.set(-s * 0.55, 0.75, 0.2).normalize(); wrist = 0.7; curl = 0.12; thumb = 0.05;
      if (!main) { out.lerp(G, 0.5 * env); o.nd.lerp(gnd, 0.5 * env).normalize(); o.wrist = 0.25 + 0.2 * env; o.curl = 0.32 - 0.1 * env; return o; }
    } else if (sd === 'R' && gname === 'think') {
      const hp = this.pos(this.B[this.n('Head')], _v[17]);       // where the (leaning) head is now
      G.set(hp.x - s * 0.01, hp.y + 0.02, hp.z + 0.16 * (this.height / 1.84));
      gnd.set(-s * 0.6, -0.2, -0.75).normalize(); wrist = 0.9; curl = 0.8; thumb = 0.5;
    } else if (gname === 'sign') {
      if (sd === 'R') {
        G.set(-s * 0.05, tY + 0.03, tZ + 0.12); const w8 = smooth((p - 0.15) / 0.1) * smooth((0.85 - p) / 0.1);
        G.x += Math.sin(gt * Math.PI * 7) * 0.02 * w8; G.z += Math.cos(gt * Math.PI * 7) * 0.012 * w8; G.y += 0.012 * (1 - w8);
        gnd.set(0, -1, 0); wrist = 0.3; curl = 0.65; thumb = 0.6;
      } else {                                      // the other hand holds the sheet flat
        G.set(s * 0.06, tY + 0.028, tZ + 0.1);
        gnd.set(-s * 0.2, -1, 0).normalize(); wrist = 0.15; curl = 0.08; thumb = 0.1;
      }
    } else if (sd === 'R' && gname === 'shake') {     // seated fallback (the room uses the standing reach)
      const dir = _v[15];
      if (this.look) { dir.copy(this.look); this.root.worldToLocal(dir); dir.sub(S); } else dir.set(0, 0, 1);
      dir.y = 0; dir.normalize(); dir.y = -0.12; dir.normalize();
      G.copy(S).addScaledVector(dir, L2 * 0.95);
      gnd.crossVectors(_v[17].set(0, 1, 0), dir).normalize().multiplyScalar(-s); wrist = 1; curl = 0.55; thumb = 0.5;
    } else if (sd === 'R' && gname === 'no') {
      const lift = smooth(p / 0.25);
      G.copy(S).add(_v[15].set(-s * 0.08, -0.32 - 0.1 * (1 - lift), 0.62).multiplyScalar(L2));
      gnd.set(-s * 0.2, 0.1, 1).normalize(); wrist = 0.6; curl = 0.08; thumb = 0.05;
    } else if (sd === 'R' && gname === 'displeased') {   // palm-down tap on the table
      const tap = p > 0.3 && p < 0.55 ? Math.sin((p - 0.3) / 0.25 * Math.PI) : 0;
      G.copy(out); G.x -= s * 0.02; G.z += 0.03; G.y += 0.012 + 0.03 * tap;
      gnd.set(0, -1, 0.05).normalize(); wrist = 0.1; curl = 0.05; thumb = 0.15;
    } else if (gname === 'yes') {
      G.copy(out); G.x += s * 0.04; G.y += 0.02;
      gnd.set(-s * 0.7, 0.7, 0).normalize(); wrist = 0.5; curl = 0.2; thumb = 0.1;
    } else return o;
    out.lerp(G, env);
    o.nd.lerp(gnd, env).normalize();
    o.wrist = 0.25 + (wrist - 0.25) * env; o.curl = 0.32 + (curl - 0.32) * env; o.thumb = 0.2 + (thumb - 0.2) * env;
    return o;
  };
  const HO = { nd: null, wrist: 0, curl: 0, thumb: 0 };
  C.arms = function (sw, k, gname, gt, env) {
    if (!HO.nd) HO.nd = new V();
    const greetW = this.w.Greeting || 0;
    // resting on the table only once the body is (nearly) down; hands leave the table first when getting up
    const wa = smooth((k - 0.55) / 0.45);
    for (let i = 0; i < 2; i++) {
      const sd = i ? 'R' : 'L';
      let w = wa * (sd === 'L' ? 1 - greetW : 1);
      const reachW = sd === 'R' ? this.rch.w : 0;
      if (w < 0.001 && reachW < 0.001) continue;
      const S = this.pos(this.B[this.n('UpperArm.' + sd)], _v[20]);
      const tgt = _v[21];
      if (reachW > 0.001) {
        this.reachTarget(S, tgt, HO);
        if (w > 0.001) { /* seated reach: blend from the table pose */ }
        w = Math.max(w, reachW);
      } else this.handTarget(sd, S, gname, gt, env, tgt, HO);
      this.armIK(sd, S, tgt, HO, w);
    }
  };
  /** standing handshake: palm centre at the shared contact point, palm vertical facing the partner's palm */
  C.reachTarget = function (S, out, o) {
    const p = _v[22].copy(this.rch.p); this.root.worldToLocal(p);
    const d = _v[23].subVectors(p, S); d.y = 0;
    if (d.lengthSq() < 1e-8) d.set(0, 0, 1);
    d.normalize();
    o.nd.crossVectors(_v[24].set(0, 1, 0), d).normalize();          // right hand: palm faces the body's left (+X side)
    o.nd.y = 0; o.nd.normalize();
    const hd = _v[25].copy(d); hd.y = -0.18; hd.normalize();        // hand points at the partner, slightly down
    out.copy(p).addScaledVector(hd, -this.palmOff).addScaledVector(o.nd, -0.012);
    o.wrist = 1; o.curl = 0.62 * this.rch.w + 0.32 * (1 - this.rch.w); o.thumb = 0.55;
    return out;
  };
  /** 2-bone arm IK with forearm twist, wrist and finger curl (no allocation) */
  C.armIK = function (sd, S, tgt, o, w) {
    const B = this.B, R = this.R, n = this.n;
    const s = sd === 'L' ? 1 : -1;
    const ua = B[n('UpperArm.' + sd)], fa = B[n('Forearm.' + sd)], hd = B[n('Hand.' + sd)];
    const rUa = R[ua.name], rFa = R[fa.name], rHd = R[hd.name];
    const pole = _v[26].set(s * 0.55, -0.55, -0.6).normalize();
    const E = _v[27], H = _v[28];
    ik(S, tgt, this.upperLen, this.foreLen, pole, E, H);
    const a1 = _v[29].subVectors(E, S).normalize(), f = _v[30].subVectors(H, E).normalize();
    const a0 = _v[31].subVectors(rFa.P, rUa.P).normalize();
    const h0 = _v[32].crossVectors(a0, _v[33].set(0, 0, 1)).normalize();
    const h1 = _v[34].crossVectors(a1, f);
    if (h1.lengthSq() < 1e-6) h1.crossVectors(a1, pole);
    h1.normalize();
    const Rf0 = frame(a0, h0, a1, h1, _q[10]);
    const flex = Math.acos(clamp(a1.dot(f), -1, 1));
    const Qa = _q[11].setFromAxisAngle(h1, flex).multiply(Rf0);
    // forearm twist so the palm faces the wanted way (split between forearm and hand)
    const nrm = _v[35].set(0, -1, 0).applyQuaternion(Qa);
    nrm.addScaledVector(f, -nrm.dot(f));
    const ndp = _v[36].copy(o.nd).addScaledVector(f, -o.nd.dot(f));
    let psi = 0;
    if (nrm.lengthSq() > 1e-6 && ndp.lengthSq() > 1e-6) psi = clamp(Math.atan2(f.dot(_v[37].crossVectors(nrm, ndp)), nrm.dot(ndp)), -1.7, 1.7);
    const tw = _q[12].setFromAxisAngle(f, psi), twHalf = _q[13].setFromAxisAngle(f, psi * 0.5);
    // wrist: flat on the table, or continuing the forearm for gestures
    const hdir = _v[38].set(f.x, f.y * 0.15 - 0.04, f.z).normalize().lerp(f, o.wrist).normalize();
    const wr = _q[14].setFromUnitVectors(f, hdir);
    this.setWorld(ua, _q[15].copy(Rf0).multiply(rUa.W), w);
    this.setWorld(fa, _q[15].copy(twHalf).multiply(Qa).multiply(rFa.W), w);
    this.setWorld(hd, _q[15].copy(wr).multiply(tw).multiply(Qa).multiply(rHd.W), w);
    this.fingers(sd, o.curl * w, o.thumb * w);
  };
  /** finger curl toward the palm (two phalanges each) and thumb closing over it */
  C.fingers = function (sd, curl, thumb) {
    if (curl < 0.01 && thumb < 0.01) return;
    const B = this.B, R = this.R, n = this.n, s = sd === 'L' ? 1 : -1;
    const hd = B[n('Hand.' + sd)], rHd = R[hd.name];
    const qh = this.wq(hd, _q[16]).multiply(_q[17].copy(rHd.W).invert());
    const m1 = R[n('Middle1.' + sd)];
    const fd = _v[40].subVectors(m1 ? m1.P : rHd.P, rHd.P);
    if (fd.lengthSq() < 1e-8) fd.set(s, 0, 0);
    fd.normalize().applyQuaternion(qh);
    const pn = _v[41].set(0, -1, 0).applyQuaternion(qh);
    const ax = _v[42].crossVectors(fd, pn).normalize();
    if (curl >= 0.01) {
      const q1 = _q[18].setFromAxisAngle(ax, curl), q2 = _q[19].setFromAxisAngle(ax, curl * 0.9);
      const F4 = ['Index', 'Middle', 'Ring', 'Pinky'];
      for (let i = 0; i < 4; i++) {
        this.addRot(B[n(F4[i] + '1.' + sd)], q1);
        this.addRot(B[n(F4[i] + '2.' + sd)], q2);
      }
    }
    if (thumb >= 0.01) {
      // the thumb folds toward the palm centre: about the hand's long axis, then its tip bends
      this.addRot(B[n('Thumb1.' + sd)], _q[18].setFromAxisAngle(fd, -s * thumb * 0.45));
      this.addRot(B[n('Thumb2.' + sd)], _q[19].setFromAxisAngle(ax, thumb * 0.5));
    }
  };

  /* ---------------- step clip for the Gentleman: Aristocrat's Step through rest-pose deltas ---------------- */
  CA.stepClip = function (ctl) {
    init();
    const own = ctl.api.animations.find((c) => c.name === 'Step');
    if (own) return Promise.resolve(own);
    const rec = L.Chars.get('female');
    if (!rec) return Promise.resolve(null);
    return L.GLB.loader.loadAsync(new URL('assets/characters/' + rec.glb, document.baseURI).href).then((gl) => {
      const src = gl.animations.find((c) => c.name === 'Step');
      if (!src) return null;
      const restF = {};
      gl.scene.traverse((o) => { if (o.isBone) restF[o.name] = o.quaternion.clone(); });
      const tracks = [];
      src.tracks.forEach((tr) => {
        const dot = tr.name.lastIndexOf('.');
        const node = tr.name.slice(0, dot), prop = tr.name.slice(dot + 1);
        if (prop !== 'quaternion' || !restF[node] || !ctl.R[node]) return;   // positions/scales stay the Gentleman's own
        const d = new Q().copy(ctl.R[node].q).multiply(restF[node].clone().invert());
        const vals = new Float32Array(tr.values.length), q = new Q();
        for (let i = 0; i < vals.length; i += 4) { q.fromArray(tr.values, i); q.premultiply(d); q.toArray(vals, i); }
        tracks.push(new T.QuaternionKeyframeTrack(tr.name, tr.times, vals, tr.getInterpolation()));
      });
      return new T.AnimationClip('Step', src.duration, tracks);
    });
  };

  CA.attach = function (api, gender, prev) { return new Ctl(api, gender, prev); };
  return CA;
})();

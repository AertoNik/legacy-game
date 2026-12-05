/* LEGACY — facial animation (Alpha 2.2).
   Drives the morph targets of the derived face models (assets/characters/runtime_face/*, built from the Codex base GLBs
   by dev/facekit/facekit.py; the pack originals are untouched):
     BlinkLeft / BlinkRight (+ _33 / _66 in-between keys: the lid follows the eyeball instead of cutting through it),
     BrowUp, BrowDown, Frown, Skeptical, Smile, MouthOpen.
   Layers: blink (irregular intervals, sometimes double) + expression (smoothed fade in/out, optional hold) + talking
   (small syllable-rate mouth movement with pauses) + micro brow movements. If a model has no morph targets the face is
   simply left as it is (nothing is faked by scaling). Costs: a few number writes per visible character per frame. */
'use strict';
L.Face = (function () {
  const CH = ['smile', 'frown', 'browUp', 'browDown', 'skeptical', 'mouth', 'lidL', 'lidR'];
  /* expression presets (channel targets 0..1); restrained, adult values */
  const EXPR = {
    neutral: {},
    smile: { smile: 0.55, browUp: 0.1 },                          // slight, polite smile
    interest: { smile: 0.32, browUp: 0.38 },                      // interesting offer
    displeased: { frown: 0.5, browDown: 0.32, lidL: 0.1, lidR: 0.1 },   // restrained displeasure
    surprise: { browUp: 0.85, mouth: 0.2 },
    thinking: { browDown: 0.2, skeptical: 0.22, frown: 0.06, lidL: 0.14, lidR: 0.2 },
    distrust: { skeptical: 0.62, frown: 0.14, lidL: 0.08, lidR: 0.3 },
    agree: { smile: 0.42, browUp: 0.16 },
    disagree: { frown: 0.32, browDown: 0.24, skeptical: 0.12 },
    calm: { smile: 0.18 }
  };
  /* names the rest of the game uses for the same looks */
  const ALIAS = { frown: 'displeased', annoyed: 'displeased', displeasure: 'displeased', happy: 'smile', think: 'thinking', skeptic: 'distrust', yes: 'agree', no: 'disagree' };
  const ZERO = {}; CH.forEach((c) => { ZERO[c] = 0; });

  function Face(root) {
    this.slots = {};
    root.traverse((o) => {
      if (!o.morphTargetDictionary || !o.morphTargetInfluences) return;
      for (const k in o.morphTargetDictionary) (this.slots[k] = this.slots[k] || []).push(o.morphTargetInfluences, o.morphTargetDictionary[k]);
    });
    this.ok = !!(this.slots.BlinkLeft && this.slots.BlinkRight && this.slots.Smile);
    this.cur = Object.assign({}, ZERO); this.tg = Object.assign({}, ZERO);
    this.expr = 'neutral'; this.hold = 0; this.base = 'neutral';
    this.t = Math.random() * 10;
    this.nextBlink = 0.8 + Math.random() * 2.2; this.blinkT = -1; this.blinkDur = 0.18; this.double = false;
    this.talkLeft = 0; this.talkEnv = 0; this.pause = 0;
    this.microT = 1.5 + Math.random() * 2; this.micro = 0; this.microV = 0;
  }
  Face.EXPR = EXPR; Face.ALIAS = ALIAS;
  const P = Face.prototype;
  /** expression by name; `hold` seconds, then back to the base mood (no hold = stays) */
  P.set = function (name, hold) {
    if (ALIAS[name]) name = ALIAS[name];
    if (!EXPR[name]) name = 'neutral';
    this.expr = name; this.hold = hold > 0 ? hold : 0;
    const e = EXPR[name];
    CH.forEach((c) => { this.tg[c] = e[c] || 0; });
    if (name === 'surprise' && this.blinkT < 0) this.nextBlink = Math.min(this.nextBlink, 0.25);   // a blink often follows surprise
  };
  /** mood the face returns to after a held expression */
  P.mood = function (name) { if (ALIAS[name]) name = ALIAS[name]; this.base = EXPR[name] ? name : 'neutral'; if (!this.hold) this.set(this.base); };
  /** speaking: small mouth movement for `sec` seconds */
  P.talk = function (sec) { this.talkLeft = Math.max(this.talkLeft, sec || 1.6); this.pause = 0; };
  P.stopTalk = function () { this.talkLeft = 0; };
  P.reset = function () { this.set('neutral'); this.base = 'neutral'; this.talkLeft = 0; Object.assign(this.cur, ZERO); };

  function ease(x) { return x * x * (3 - 2 * x); }
  P.update = function (dt) {
    if (!this.ok) return;
    dt = Math.min(dt, 0.1);
    this.t += dt;
    if (this.hold > 0) { this.hold -= dt; if (this.hold <= 0) { this.hold = 0; this.set(this.base); } }
    // smoothed fade toward the targets (faster in than out: expressions appear, then relax)
    const cur = this.cur, tg = this.tg;
    for (let i = 0; i < CH.length; i++) {
      const c = CH[i], d = tg[c] - cur[c];
      const tau = d > 0 ? 0.16 : 0.32;
      cur[c] += d * (1 - Math.exp(-dt / tau));
    }
    // blink: irregular 1.8..6 s, ~180 ms, quick close / slower open, sometimes double
    let blink = 0;
    if (this.blinkT < 0) {
      this.nextBlink -= dt;
      if (this.nextBlink <= 0) { this.blinkT = 0; this.blinkDur = 0.15 + Math.random() * 0.07; }
    }
    if (this.blinkT >= 0) {
      this.blinkT += dt;
      const k = this.blinkT / this.blinkDur;
      blink = k < 0.38 ? ease(k / 0.38) : k < 0.5 ? 1 : 1 - ease(Math.min(1, (k - 0.5) / 0.5));
      if (k >= 1) {
        this.blinkT = -1; blink = 0;
        if (!this.double && Math.random() < 0.14) { this.double = true; this.nextBlink = 0.09; }
        else { this.double = false; const r = Math.random(); this.nextBlink = r < 0.2 ? 1.2 + Math.random() : 2.4 + Math.random() * 3.6; }
      }
    }
    // talking: syllable-rate opening with short pauses between phrases
    let mouth = cur.mouth;
    const talking = this.talkLeft > 0;
    if (talking) this.talkLeft -= dt;
    this.talkEnv += ((talking ? 1 : 0) - this.talkEnv) * (1 - Math.exp(-dt / 0.09));
    if (this.talkEnv > 0.01) {
      if (this.pause > 0) this.pause -= dt;
      else if (Math.random() < dt * 0.6) this.pause = 0.18 + Math.random() * 0.25;
      const t = this.t;
      const syl = Math.max(0, Math.sin(t * 2 * Math.PI * 4.1) * 0.6 + Math.sin(t * 2 * Math.PI * 6.7 + 1.3) * 0.25 + 0.2);
      const open = (this.pause > 0 ? 0.04 : 0.1 + 0.42 * syl) * this.talkEnv;
      mouth = Math.max(mouth, open);
    }
    // micro brow movement: emphasis while talking, rare small moves otherwise
    this.microT -= dt;
    if (this.microT <= 0) {
      this.microV = this.talkEnv > 0.5 ? 0.16 + Math.random() * 0.14 : 0.05 + Math.random() * 0.06;
      this.micro = 0; this.microT = this.talkEnv > 0.5 ? 1.2 + Math.random() * 1.8 : 3.5 + Math.random() * 5;
    }
    this.micro = Math.min(this.micro + dt, 1);
    const mp = this.micro < 0.45 ? Math.sin(Math.PI * this.micro / 0.45) * this.microV : 0;
    const lidL = Math.max(cur.lidL, blink), lidR = Math.max(cur.lidR, blink);
    this.write('Smile', cur.smile);
    this.write('Frown', cur.frown);
    this.write('BrowUp', Math.min(1, cur.browUp + mp));
    this.write('BrowDown', cur.browDown);
    this.write('Skeptical', cur.skeptical);
    this.write('MouthOpen', mouth);
    this.lid('Left', lidL); this.lid('Right', lidR);
  };
  /** lid closure 0..1 -> the three in-between keys (piecewise linear along the eyeball) */
  P.lid = function (side, c) {
    c = Math.max(0, Math.min(1, c));
    let a = 0, b = 0, f = 0;
    if (c <= 1 / 3) a = c * 3;
    else if (c <= 2 / 3) { const t = c * 3 - 1; a = 1 - t; b = t; }
    else { const t = c * 3 - 2; b = 1 - t; f = t; }
    this.write('Blink' + side + '_33', a); this.write('Blink' + side + '_66', b); this.write('Blink' + side, f);
  };
  P.write = function (key, v) {
    const s = this.slots[key]; if (!s) return;
    for (let i = 0; i < s.length; i += 2) s[i][s[i + 1]] = v;
  };
  /** current values (tests / report) */
  P.values = function () {
    const out = {};
    for (const k in this.slots) out[k] = +this.slots[k][0][this.slots[k][1]].toFixed(3);
    return out;
  };
  Face.attach = function (root) { const f = new Face(root); return f.ok ? f : null; };
  return Face;
})();

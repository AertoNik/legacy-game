/* LEGACY — AudioSystem: soft procedural SFX + generative ambient music via Web Audio API */
'use strict';
L.Audio = (function () {
  let ctx = null, master = null, sfxBus = null, musicBus = null, verb = null;
  let musicOn = false, musicTimer = null, chordIdx = 0;
  const A = {};

  function settings() { return (L.S && L.S.settings) || (L.prefs ? L.prefs() : { volume: 0.7, music: 0.35, muted: false }); }

  A.unlock = function () {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.connect(ctx.destination);
    sfxBus = ctx.createGain(); musicBus = ctx.createGain();
    // simple feedback-delay "room" for warmth
    verb = ctx.createDelay(); verb.delayTime.value = 0.18;
    const fb = ctx.createGain(); fb.gain.value = 0.28;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    verb.connect(lp); lp.connect(fb); fb.connect(verb);
    const wet = ctx.createGain(); wet.gain.value = 0.22; lp.connect(wet); wet.connect(master);
    sfxBus.connect(master); sfxBus.connect(verb);
    musicBus.connect(master); musicBus.connect(verb);
    A.applySettings();
    if (settings().music > 0 && !settings().muted) A.startMusic();
  };

  A.applySettings = function () {
    if (!ctx) return;
    const s = settings();
    master.gain.setTargetAtTime(s.muted ? 0 : 1, ctx.currentTime, 0.05);
    sfxBus.gain.setTargetAtTime(s.volume * 0.55, ctx.currentTime, 0.05);
    musicBus.gain.setTargetAtTime(s.music * 0.22, ctx.currentTime, 0.3);
    if (s.music > 0 && !s.muted) A.startMusic(); else A.stopMusic();
  };

  function tone(freq, dur, opts) {
    if (!ctx) return;
    opts = opts || {};
    const t = ctx.currentTime + (opts.delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = opts.type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (opts.slide) o.frequency.exponentialRampToValueAtTime(opts.slide, t + dur);
    const vol = opts.vol == null ? 0.3 : opts.vol;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + (opts.attack || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (opts.filter) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = opts.filter; o.connect(f); node = f; }
    node.connect(g); g.connect(opts.bus || sfxBus);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function bell(freq, dur, vol, delay) {
    tone(freq, dur, { vol: vol, delay: delay, type: 'sine' });
    tone(freq * 2.01, dur * 0.6, { vol: vol * 0.35, delay: delay, type: 'sine' });
    tone(freq * 3.02, dur * 0.3, { vol: vol * 0.12, delay: delay, type: 'sine' });
  }
  function noise(dur, opts) {
    if (!ctx) return;
    opts = opts || {};
    const t = ctx.currentTime + (opts.delay || 0);
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = opts.ftype || 'bandpass'; f.frequency.setValueAtTime(opts.freq || 1200, t);
    if (opts.sweep) f.frequency.exponentialRampToValueAtTime(opts.sweep, t + dur);
    f.Q.value = opts.q || 0.8;
    const g = ctx.createGain(); g.gain.setValueAtTime(opts.vol || 0.15, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(sfxBus);
    src.start(t);
  }

  const N = (n) => 440 * Math.pow(2, (n - 69) / 12);
  A.play = function (name) {
    if (!ctx || settings().muted) return;
    switch (name) {
      case 'click': tone(N(84), 0.07, { vol: 0.12, type: 'triangle', filter: 3000 }); break;
      case 'tab': noise(0.18, { freq: 600, sweep: 2400, vol: 0.06 }); tone(N(76), 0.12, { vol: 0.06, type: 'sine' }); break;
      case 'open': noise(0.22, { freq: 400, sweep: 1600, vol: 0.05 }); break;
      case 'close': noise(0.18, { freq: 1800, sweep: 500, vol: 0.04 }); break;
      case 'task': [72, 76, 79, 84].forEach((n, i) => bell(N(n), 0.5, 0.12, i * 0.07)); break;
      case 'coin': bell(N(91), 0.35, 0.1, 0); bell(N(96), 0.45, 0.09, 0.06); break;
      case 'level': [60, 64, 67, 72, 76].forEach((n, i) => tone(N(n), 1.4, { vol: 0.08, type: 'triangle', delay: i * 0.05, filter: 2400 })); bell(N(84), 1.2, 0.1, 0.3); break;
      case 'buy': bell(N(79), 0.4, 0.12, 0); bell(N(86), 0.5, 0.1, 0.08); noise(0.1, { freq: 5000, vol: 0.04, delay: 0.02 }); break;
      case 'upgrade': tone(N(60), 0.5, { vol: 0.1, type: 'triangle', slide: N(72), filter: 2000 }); bell(N(84), 0.6, 0.1, 0.35); break;
      case 'card': noise(0.12, { freq: 2500, sweep: 900, vol: 0.09 }); tone(N(55), 0.15, { vol: 0.12, type: 'sine', delay: 0.06 }); break;
      case 'deal': [[60, 64, 67], [65, 69, 72], [67, 71, 74, 79]].forEach((ch, i) => ch.forEach((n) => tone(N(n), 0.9, { vol: 0.06, type: 'triangle', delay: i * 0.28, filter: 2600 }))); bell(N(91), 1, 0.08, 0.85); break;
      case 'fail': tone(N(57), 0.6, { vol: 0.08, type: 'triangle', slide: N(52), filter: 1200 }); tone(N(53), 0.7, { vol: 0.06, type: 'sine', delay: 0.15 }); break;
      case 'message': bell(N(81), 0.3, 0.09, 0); bell(N(88), 0.35, 0.08, 0.1); break;
      case 'sign': noise(0.35, { freq: 3200, sweep: 1800, vol: 0.05, q: 2 }); tone(N(48), 0.3, { vol: 0.12, delay: 0.38 }); break;
      case 'error': tone(N(62), 0.15, { vol: 0.07, type: 'triangle', filter: 1400 }); tone(N(58), 0.2, { vol: 0.07, type: 'triangle', delay: 0.1, filter: 1400 }); break;
      case 'tick': tone(N(96), 0.03, { vol: 0.04, type: 'sine' }); break;
      default: break;
    }
  };

  /* --- Generative ambient: warm pad chords + sparse piano-like notes --- */
  const CHORDS = [[50, 57, 62, 66], [47, 54, 59, 62], [43, 50, 55, 59], [45, 52, 57, 61]]; // Dmaj7-ish progression
  const SCALE = [62, 64, 66, 69, 71, 74, 76, 78];
  function musicStep() {
    if (!ctx || !musicOn) return;
    const ch = CHORDS[chordIdx % CHORDS.length]; chordIdx++;
    ch.forEach((n, i) => tone(N(n), 7.5, { vol: 0.05, type: i % 2 ? 'sine' : 'triangle', attack: 1.6, filter: 900, bus: musicBus }));
    for (let k = 0; k < 3; k++) {
      if (Math.random() < 0.7) {
        const n = SCALE[Math.floor(Math.random() * SCALE.length)];
        const d = 0.8 + k * 2 + Math.random() * 1.2;
        tone(N(n), 2.2, { vol: 0.045, type: 'sine', delay: d, filter: 2200, bus: musicBus });
        tone(N(n + 12), 1.0, { vol: 0.012, type: 'sine', delay: d, bus: musicBus });
      }
    }
    musicTimer = setTimeout(musicStep, 7000);
  }
  A.startMusic = function () { if (!ctx || musicOn) return; musicOn = true; musicStep(); };
  A.stopMusic = function () { musicOn = false; clearTimeout(musicTimer); };
  A.suspend = function () { if (ctx && ctx.state === 'running') ctx.suspend(); };
  A.resume = function () { if (ctx && ctx.state === 'suspended') ctx.resume(); };
  return A;
})();

/* =====================================================================
   JUICE AUDIO + RUMBLE  - sound and controller vibration
   ---------------------------------------------------------------------
   All sounds are made from scratch in code (no sound files), using the
   browser's Web Audio. A hit is three layers played together:
     crack  - very short bright noise  (the "contact")
     thump  - low falling tone          (the "weight")
     crunch - short muffled noise       (the "body")
   Each hit nudges the pitch a little so repeated hits don't sound
   like a machine gun of the same sample.

   Browsers only allow sound after the player clicks, taps or presses a
   key, so JuiceAudio.unlock() is called on the first input.
   ===================================================================== */
var JuiceAudio = (function () {
  var A = { ctx: null, master: null, muted: false };
  var noiseBuf = null;

  A.unlock = function () {
    if (!A.ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      A.ctx = new AC();
      var comp = A.ctx.createDynamicsCompressor();
      comp.threshold.value = -10; comp.ratio.value = 4;
      A.master = A.ctx.createGain();
      A.master.gain.value = 0.9;
      A.master.connect(comp); comp.connect(A.ctx.destination);
      noiseBuf = A.ctx.createBuffer(1, A.ctx.sampleRate, A.ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (A.ctx.state === 'suspended') A.ctx.resume();
  };

  function ready() { return A.ctx && A.ctx.state === 'running' && !A.muted; }

  function noise(t, dur) {
    var s = A.ctx.createBufferSource();
    s.buffer = noiseBuf;
    s.start(t, Math.random() * 0.5, dur + 0.05);
    return s;
  }
  function env(t, peak, attack, release) {
    var g = A.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + release);
    return g;
  }

  A.whoosh = function (volume, pitch) {
    if (!ready()) return;
    var t = A.ctx.currentTime;
    var src = noise(t, 0.2);
    var bp = A.ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(500 * pitch, t);
    bp.frequency.exponentialRampToValueAtTime(3200 * pitch, t + 0.07);
    bp.frequency.exponentialRampToValueAtTime(900 * pitch, t + 0.17);
    var g = env(t, volume, 0.025, 0.15);
    src.connect(bp); bp.connect(g); g.connect(A.master);
  };

  A.impact = function (volume, pitch) {
    if (!ready()) return;
    var t = A.ctx.currentTime;
    // crack
    var c = noise(t, 0.05), hp = A.ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 2500 * pitch;
    var cg = env(t, volume * 0.9, 0.001, 0.04);
    c.connect(hp); hp.connect(cg); cg.connect(A.master);
    // thump
    var o = A.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(190 * pitch, t);
    o.frequency.exponentialRampToValueAtTime(48 * pitch, t + 0.13);
    var og = env(t, volume * 1.1, 0.002, 0.17);
    o.connect(og); og.connect(A.master);
    o.start(t); o.stop(t + 0.25);
    // crunch (slightly driven for grit)
    var n = noise(t, 0.12), lp = A.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 1400 * pitch;
    var shaper = A.ctx.createWaveShaper();
    var curve = new Float32Array(256);
    for (var i = 0; i < 256; i++) { var x = i / 128 - 1; curve[i] = Math.tanh(x * 3); }
    shaper.curve = curve;
    var ng = env(t, volume * 0.7, 0.002, 0.09);
    n.connect(lp); lp.connect(shaper); shaper.connect(ng); ng.connect(A.master);
  };

  // Kill: a deep boom plus a crumbly tail, played on top of the impact.
  A.death = function (volume) {
    if (!ready()) return;
    var t = A.ctx.currentTime;
    var o = A.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(32, t + 0.5);
    var og = env(t, volume * 1.2, 0.004, 0.55);
    o.connect(og); og.connect(A.master);
    o.start(t); o.stop(t + 0.7);
    // crumble: a few short filtered noise bursts
    for (var i = 0; i < 6; i++) {
      var tt = t + 0.04 + i * (0.035 + Math.random() * 0.03);
      var n = noise(tt, 0.06), bp = A.ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.Q.value = 2; bp.frequency.value = 500 + Math.random() * 900;
      var g = env(tt, volume * 0.5 * (1 - i / 7), 0.002, 0.05);
      n.connect(bp); bp.connect(g); g.connect(A.master);
    }
  };

  // Player hurt: a harsh falling buzz and a dull smack. Deliberately unlike
  // the hit sound, so you can tell "I got hit" from "I hit something" by ear.
  A.hurt = function (volume) {
    if (!ready()) return;
    var t = A.ctx.currentTime;
    var o = A.ctx.createOscillator(), lp = A.ctx.createBiquadFilter();
    o.type = 'square';
    o.frequency.setValueAtTime(520, t);
    o.frequency.exponentialRampToValueAtTime(140, t + 0.22);
    lp.type = 'lowpass'; lp.frequency.value = 1800;
    var og = env(t, volume * 0.45, 0.004, 0.24);
    o.connect(lp); lp.connect(og); og.connect(A.master);
    o.start(t); o.stop(t + 0.3);
    var o2 = A.ctx.createOscillator();              // second voice slightly off for a sour edge
    o2.type = 'sawtooth';
    o2.frequency.setValueAtTime(545, t);
    o2.frequency.exponentialRampToValueAtTime(150, t + 0.22);
    var o2g = env(t, volume * 0.18, 0.004, 0.22);
    o2.connect(lp); lp.connect(o2g); o2g.connect(A.master);
    o2.start(t); o2.stop(t + 0.3);
    var n = noise(t, 0.08), bp = A.ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 0.8;
    var ng = env(t, volume * 0.8, 0.001, 0.07);
    n.connect(bp); bp.connect(ng); ng.connect(A.master);
  };

  // ---- rumble (gamepad only) -------------------------------------------
  A.rumble = function (weak, strong, seconds) {
    if (!window.JuiceInput || JuiceInput.lastDevice !== 'gamepad') return;
    var pads = navigator.getGamepads ? navigator.getGamepads() : [];
    var pad = pads[JuiceInput.padIndex];
    if (!pad || !pad.vibrationActuator) return;
    try {
      pad.vibrationActuator.playEffect('dual-rumble', {
        duration: Math.round(seconds * 1000),
        weakMagnitude: Math.min(1, weak), strongMagnitude: Math.min(1, strong)
      });
    } catch (e) { /* some browsers don't support it; ignore */ }
  };

  // ---- listen to Juice events -------------------------------------------
  function vary(base, v) { return base * (1 + (Math.random() * 2 - 1) * v); }

  Juice.listen({
    event: function (type, d) {
      var p = Juice.presets[d.preset], a;
      if (!p) return;
      if (type === 'swing' && (a = Juice.amount(p, 'whoosh')) > 0) {
        A.whoosh(p.whoosh.volume * a, vary(p.whoosh.pitch, 0.06));
      }
      if (type === 'hit') {
        if ((a = Juice.amount(p, 'sound')) > 0) A.impact(p.sound.volume * a, vary(p.sound.pitch, p.sound.pitchVariation));
        if ((a = Juice.amount(p, 'deathSound')) > 0) A.death(p.deathSound.volume * a);
        if ((a = Juice.amount(p, 'hurtSound')) > 0) A.hurt(p.hurtSound.volume * a);
        if ((a = Juice.amount(p, 'rumble')) > 0) A.rumble(p.rumble.weak * a, p.rumble.strong * a, p.rumble.time);
      }
    }
  });

  return A;
})();

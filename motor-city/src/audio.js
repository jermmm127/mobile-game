'use strict';
// Synthesised sound effects (no audio files needed).
(function () {
  const A = (MC.audio = {});
  let ctx = null, master, noiseBuf, engOsc, engGain, engFilter;
  A.volume = 0.7;
  A.unlock = function () {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = ctx.createGain(); master.gain.value = A.volume; master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  };
  function vol(x, z, base) {
    const p = MC.player;
    const d = Math.hypot(x - p.x, z - p.z);
    return base / (1 + d * d * 0.004);
  }
  function noise(dur, freq, q, gain, type, attack) {
    if (!ctx || gain < 0.005) return;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = freq; f.Q.value = q || 0.7;
    const g = ctx.createGain(); const t = ctx.currentTime;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + (attack || 0.003)); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
  }
  function tone(f0, f1, dur, gain, type) {
    if (!ctx || gain < 0.005) return;
    const o = ctx.createOscillator(); o.type = type || 'sine';
    const g = ctx.createGain(); const t = ctx.currentTime;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  const GUN = {
    pistol: [0.18, 2600, 0.9, 160, 55], smg: [0.12, 3200, 0.6, 180, 60], rifle: [0.2, 2200, 1, 140, 50],
    shotgun: [0.4, 1500, 1.4, 110, 40], sniper: [0.7, 1800, 1.6, 90, 35], rpg: [0.6, 900, 1.2, 80, 30],
  };
  A.gun = function (kind, x, z, own) {
    const g = GUN[kind] || GUN.pistol, v = own ? 1 : vol(x, z, 0.9);
    noise(g[0], g[1], 0.8, 0.55 * g[2] * v);
    tone(g[3], g[4], g[0] * 0.8, 0.5 * v * g[2], 'triangle');
    // your own shots get weight: sharp crack, chest thump and a short street echo
    if (own) {
      noise(0.03, 6000, 0.7, 0.35 * g[2], 'highpass');
      tone(120, 38, 0.2, 0.55 * g[2], 'sine');
      setTimeout(() => noise(0.45, 900, 0.5, 0.12 * g[2]), 70);
    }
  };
  A.tink = function () { tone(3400 + Math.random() * 900, 2600, 0.05, 0.05, 'triangle'); setTimeout(() => tone(3000 + Math.random() * 600, 2400, 0.04, 0.03, 'triangle'), 90); };
  A.explosion = function (x, z) {
    const v = vol(x, z, 1.4);
    noise(1.6, 600, 0.5, 0.9 * v); noise(0.5, 3000, 0.5, 0.3 * v); tone(80, 25, 1.2, 0.8 * v);
  };
  A.splat = function (x, z, big) { const v = vol(x, z, big ? 0.9 : 0.5); noise(0.18, 700, 2, 0.5 * v, 'bandpass'); tone(160, 60, 0.12, 0.2 * v); };
  A.punch = function (x, z, blade) { const v = vol(x, z, 0.7); if (blade) { noise(0.15, 4000, 1, 0.3 * v, 'highpass'); } noise(0.12, 500, 1, 0.5 * v); };
  A.crash = function (x, z, imp) { const v = vol(x, z, Math.min(1, imp / 15)); noise(0.45, 1200, 0.6, 0.7 * v); noise(0.3, 5000, 1, 0.2 * v, 'highpass'); };
  A.scream = function (x, z) {
    if (!ctx) return; const v = vol(x, z, 0.35); if (v < 0.01) return;
    const o = ctx.createOscillator(); o.type = 'sawtooth'; const g = ctx.createGain(); const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 3;
    const t = ctx.currentTime, base = 500 + Math.random() * 400;
    o.frequency.setValueAtTime(base, t); o.frequency.linearRampToValueAtTime(base * 1.6, t + 0.15); o.frequency.linearRampToValueAtTime(base * 0.8, t + 0.7);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
    o.connect(f); f.connect(g); g.connect(master); o.start(t); o.stop(t + 0.85);
  };
  A.horn = function (x, z) { const v = vol(x, z, 0.25); tone(400, 390, 0.35, v, 'square'); tone(500, 490, 0.35, v * 0.7, 'square'); };
  A.click = function () { tone(1200, 800, 0.04, 0.15, 'square'); };
  A.reload = function () { noise(0.06, 3000, 3, 0.25, 'bandpass'); setTimeout(() => noise(0.08, 2000, 3, 0.3, 'bandpass'), 350); };
  A.cash = function () { tone(1300, 1300, 0.08, 0.2, 'square'); setTimeout(() => tone(1700, 1700, 0.12, 0.2, 'square'), 80); };
  A.siren = function (on) {
    if (!ctx) return;
    if (on && !A.sirenOsc) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; const g = ctx.createGain(); g.gain.value = 0.0;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.8; const lg = ctx.createGain(); lg.gain.value = 250;
      lfo.connect(lg); lg.connect(o.frequency); o.frequency.value = 850;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1800;
      o.connect(f); f.connect(g); g.connect(master); o.start(); lfo.start();
      A.sirenOsc = { o, g, lfo };
    }
    if (A.sirenOsc) A.sirenOsc.g.gain.value = on ? 0.05 : 0;
  };
  A.engine = function (on) {
    if (!ctx) return;
    if (on && !engOsc) {
      engOsc = ctx.createOscillator(); engOsc.type = 'sawtooth'; engOsc.frequency.value = 50;
      engFilter = ctx.createBiquadFilter(); engFilter.type = 'lowpass'; engFilter.frequency.value = 400;
      engGain = ctx.createGain(); engGain.gain.value = 0;
      engOsc.connect(engFilter); engFilter.connect(engGain); engGain.connect(master); engOsc.start();
    }
    if (engGain) engGain.gain.value = on ? 0.09 : 0;
  };
  A.engineSpeed = function (s, thr) {
    if (!engOsc) return;
    engOsc.frequency.value = 45 + s * 130 + (thr > 0 ? 12 : 0);
    engFilter.frequency.value = 300 + s * 900 + (thr > 0 ? 300 : 0);
  };
  A.ctx = () => ctx; A.out = () => master; A.noiseBuf = () => noiseBuf;
  A.skid = function (slip) { noise(0.25, 1800 + Math.min(slip, 12) * 120, 4, 0.08, 'bandpass'); };
  A.shutter = function () { noise(0.05, 5000, 1, 0.3, 'highpass'); setTimeout(() => noise(0.04, 3000, 1, 0.2, 'highpass'), 70); };
  A.ping = function () { tone(880, 880, 0.08, 0.12, 'sine'); setTimeout(() => tone(1320, 1320, 0.12, 0.1, 'sine'), 90); };
  A.setVolume = function (v) { A.volume = v; if (master) master.gain.value = v; };
})();

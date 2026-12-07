'use strict';
// In-car radio: four procedurally generated stations (no audio files), DJ chatter subtitles, song titles.
(function () {
  const U = MC.U;
  const R = (MC.radio = { on: true, station: 0, playing: false });
  const STATIONS = [
    { id: 'hiphop', name: 'WMCR 313', genre: 'Hip-Hop', bpm: 88, swing: 0.12, dj: 'DJ Big Rell' },
    { id: 'techno', name: 'Techno City 128', genre: 'Detroit Techno', bpm: 128, swing: 0, dj: 'Underground Resistance Radio' },
    { id: 'soul', name: 'Motown Gold', genre: 'Soul & Funk', bpm: 104, swing: 0.18, dj: 'Smooth Sheila' },
    { id: 'lofi', name: 'Belle Isle Lo-Fi', genre: 'Chill Beats', bpm: 74, swing: 0.22, dj: 'no one, just vibes' },
  ];
  R.STATIONS = STATIONS;
  const TITLES = {
    hiphop: [['Eight Mile Prayer', 'Lil Coney'], ['Woodward Nights', 'D-Block Saint'], ['Rust & Gold', 'Queen Motor'], ['Gratiot Shuffle', 'Rell x Tay'], ['Belle Isle Bounce', 'Northend Kev'], ['Coney Island Dreams', 'Lil Coney']],
    techno: [['Assembly Line', 'Model 500 Hz'], ['Fisher Building', 'The Engineers'], ['Packard Plant (Night Mix)', 'Cybotron Jr'], ['People Mover', 'Hi-Tech Soul'], ['Strobe on Michigan Ave', 'RenCen Ritual']],
    soul: [['Baby, Drive Me Home', 'The Velvetones'], ['Hitsville Heartbreak', 'Lorraine & The Supremes Jr'], ['Riverfront Love', 'Marvin Gaines'], ['Can\'t Stop This Motor', 'The Four Pistons'], ['Saturday at Eastern Market', 'Sister Dolores']],
    lofi: [['rain on cass ave', 'sleepy coney'], ['3am riverwalk', 'kindabroke'], ['snow day in midtown', 'lowkey lions'], ['bus 53', 'quiet woodward']],
  };
  const DJ = {
    hiphop: ['WMCR 313 — the Motor City\'s number one for hip-hop.', 'Shout out to everybody stuck on the Lodge right now.', 'If you hear sirens, that ain\'t the beat. Drive safe out there.', 'Eastside, Westside — we all on the same frequency.'],
    techno: ['Techno City. Born in Detroit, played worldwide.', 'Keep it moving. Keep it mechanical.', 'This is the sound of the assembly line at 3 a.m.'],
    soul: ['You\'re listening to Motown Gold, sugar.', 'These songs were made right here, a few blocks from where you\'re driving.', 'Turn it up, roll the windows down, and call your mama.'],
    lofi: ['…', 'stay cozy, detroit.', 'beats to steal cars to.'],
  };
  let ctx = null, out = null, bus = null, filt = null, nextT = 0, step = 0, song = null, songBars = 0, djT = 0, lastSt = -1;
  R.init = function () { try { const d = JSON.parse(localStorage.getItem('motorcity.radio') || 'null'); if (d) { R.station = d.station | 0; R.on = d.on !== false; } } catch (e) { /* ignore */ } };
  function save() { try { localStorage.setItem('motorcity.radio', JSON.stringify({ station: R.station, on: R.on })); } catch (e) { /* ignore */ } }
  function ensure() {
    if (ctx) return true;
    ctx = MC.audio.ctx && MC.audio.ctx(); out = MC.audio.out && MC.audio.out();
    if (!ctx || !out) return false;
    bus = ctx.createGain(); bus.gain.value = 0;
    filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 9000;
    bus.connect(filt); filt.connect(out);
    return true;
  }
  const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
  function newSong(st) {
    const s = STATIONS[st];
    const key = 40 + Math.floor(Math.random() * 8);
    const minor = s.id !== 'soul' || Math.random() < 0.3;
    const progs = minor ? [[0, -4, -2, -5], [0, 3, -2, -4], [0, -2, -4, -5], [0, 5, 3, -2]] : [[0, 5, 7, 5], [0, -3, 5, 7], [0, 4, 5, 7]];
    const t = U.pick(TITLES[s.id]);
    song = { st, key, minor, prog: U.pick(progs), seed: Math.random() * 1000, title: t[0], artist: t[1], density: U.rand(0.5, 1) };
    songBars = 0;
    if (MC.player && MC.player.inCar) MC.hud.toast(`📻 ${s.name} — "${song.title}" · ${song.artist}`, 2600);
  }
  // ---- instruments
  function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function osc(type, f, t, dur, peak, dest, detune) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (detune) o.detune.value = detune; env(g, t, 0.005, peak, dur); o.connect(g); g.connect(dest || bus); o.start(t); o.stop(t + dur + 0.05); return o; }
  function kick(t, p) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); env(g, t, 0.002, 0.9 * p, 0.28); o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.35); }
  function noiseHit(t, freq, q, dur, peak, type) { const src = ctx.createBufferSource(); src.buffer = MC.audio.noiseBuf(); const f = ctx.createBiquadFilter(); f.type = type || 'highpass'; f.frequency.value = freq; f.Q.value = q; const g = ctx.createGain(); env(g, t, 0.002, peak, dur); src.connect(f); f.connect(g); g.connect(bus); src.start(t, Math.random() * 0.8); src.stop(t + dur + 0.05); }
  function snare(t, p) { noiseHit(t, 1800, 0.8, 0.16, 0.45 * p, 'bandpass'); osc('triangle', 190, t, 0.08, 0.25 * p); }
  function clap(t, p) { for (let k = 0; k < 3; k++) noiseHit(t + k * 0.012, 1400, 1.2, 0.09, 0.35 * p, 'bandpass'); }
  function hat(t, p, open) { noiseHit(t, 8000, 0.6, open ? 0.18 : 0.04, 0.16 * p); }
  function bass(t, n, dur, type, p, cut) {
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(NOTE(n), t);
    f.type = 'lowpass'; f.frequency.setValueAtTime(cut || 600, t); f.Q.value = type === 'sawtooth' ? 9 : 1;
    if (type === 'sawtooth') f.frequency.exponentialRampToValueAtTime(Math.max(120, (cut || 600) * 0.25), t + dur);
    env(g, t, 0.006, 0.45 * p, dur); o.connect(f); f.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.05);
  }
  function chord(t, root, minor, dur, type, p) { const iv = minor ? [0, 3, 7, 10] : [0, 4, 7, 11]; for (const i of iv) osc(type, NOTE(root + i), t, dur, 0.06 * p, null, U.rand(-6, 6)); }
  // ---- sequencer: 16 steps per bar
  function schedule(t, st, k) {
    const s = STATIONS[st], sg = song;
    const bar = Math.floor(k / 16), i = k % 16, beat = i % 4 === 0;
    const root = sg.key + sg.prog[bar % 4];
    const rnd = (n) => { const x = Math.sin(sg.seed + n * 12.9898) * 43758.5453; return x - Math.floor(x); };
    const p = 1;
    if (s.id === 'hiphop') {
      if (i === 0 || i === 10 || (i === 7 && rnd(bar) > 0.5)) kick(t, p);
      if (i === 4 || i === 12) snare(t, p);
      if (i % 2 === 0) hat(t, 0.8, false);
      if (i === 0 || i === 10) bass(t, root - 12, 0.38, 'sine', 1.1, 300);
      if (i === 0 && bar % 2 === 0) chord(t, root + 12, sg.minor, 1.6, 'triangle', 1);
      if (rnd(k) > 0.86 && i % 2 === 0) osc('sine', NOTE(root + 24 + [0, 3, 7, 10, 12][Math.floor(rnd(k + 3) * 5)]), t, 0.25, 0.05);
    } else if (s.id === 'techno') {
      if (beat) kick(t, p);
      if (i === 4 || i === 12) clap(t, 0.8);
      if (i % 4 === 2) hat(t, 1, true); else if (i % 2 === 1) hat(t, 0.5, false);
      const acid = [0, 0, 12, 0, 3, 0, 15, 7, 0, 10, 0, 12, 3, 0, 7, 5];
      if (rnd(i + bar * 0.0) > 0.25 || i % 2 === 0) bass(t, root - 12 + acid[i], 0.12, 'sawtooth', 0.8, 800 + Math.sin(bar * 0.4) * 500 + 600);
      if (i === 0 && bar % 4 === 0) chord(t, root + 12, true, 3, 'sawtooth', 0.5);
    } else if (s.id === 'soul') {
      if (i === 0 || i === 8 || (i === 6 && rnd(bar) > 0.4)) kick(t, 0.8);
      if (i === 4 || i === 12) snare(t, 0.9);
      if (i % 2 === 0) noiseHit(t, 6000, 1, 0.06, 0.12);
      const walk = [0, 4, 7, 9, 12, 9, 7, 4];
      if (i % 2 === 0) bass(t, root - 12 + walk[(i / 2) % 8] * (sg.minor ? 0.75 : 1) | 0, 0.2, 'triangle', 1, 700);
      if (i === 0 || i === 8) chord(t, root + 12, sg.minor, 0.7, 'square', 0.6);
    } else {
      if (i === 0 || i === 9) kick(t, 0.6);
      if (i === 4 || i === 12) noiseHit(t, 2500, 0.5, 0.2, 0.18, 'bandpass');
      if (i % 4 === 2) hat(t, 0.5, false);
      if (i === 0) { chord(t, root + 12, sg.minor, 2.4, 'sine', 1.3); bass(t, root - 12, 1.6, 'sine', 0.8, 250); }
      if (rnd(k) > 0.8) osc('triangle', NOTE(root + 24 + [0, 3, 7, 10, 14][Math.floor(rnd(k + 1) * 5)]), t, 0.5, 0.04);
    }
  }
  R.next = function (dir) {
    if (!R.on) { R.on = true; R.station = 0; }
    else { R.station += dir || 1; if (R.station >= STATIONS.length) { R.on = false; R.station = 0; } else if (R.station < 0) R.station = STATIONS.length - 1; }
    save(); lastSt = -1;
    MC.hud.toast(R.on ? `📻 ${STATIONS[R.station].name} · ${STATIONS[R.station].genre}` : '📻 Radio off', 1400);
  };
  R.set = function (k) { if (k < 0) R.on = false; else { R.on = true; R.station = k; } save(); lastSt = -1; };
  R.nowPlaying = () => (R.on && song ? { station: STATIONS[R.station], title: song.title, artist: song.artist } : null);
  R.update = function (dt) {
    const I = MC.input;
    if (I.consume('Period')) R.next(1);
    if (I.consume('Comma')) R.next(-1);
    const pl = MC.player;
    const want = R.on && pl.inCar && !pl.dead && !(MC.story && MC.story.cutscene);
    if (!want) { if (bus && R.playing) { bus.gain.setTargetAtTime(0, ctx.currentTime, 0.2); R.playing = false; } return; }
    if (!ensure()) return;
    if (!R.playing) { R.playing = true; nextT = ctx.currentTime + 0.1; bus.gain.setTargetAtTime(0.42 * (MC.game.settings.music !== undefined ? MC.game.settings.music : 1), ctx.currentTime, 0.4); if (!song || lastSt !== R.station) newSong(R.station); }
    if (lastSt !== R.station) { lastSt = R.station; newSong(R.station); step = 0; nextT = ctx.currentTime + 0.05; }
    const st = STATIONS[R.station], spb = 60 / st.bpm / 4;
    while (nextT < ctx.currentTime + 0.25) {
      const sw = step % 2 === 1 ? spb * st.swing : 0;
      schedule(nextT + sw, R.station, step);
      step++; nextT += spb;
      if (step % 16 === 0) { songBars++; if (songBars >= 40) { step = 0; newSong(R.station); djT = 0.1; } }
    }
    // muffle when the car's a wreck / the player is hurt
    filt.frequency.setTargetAtTime(pl.inCar.hp < pl.inCar.maxHp * 0.3 ? 1400 : 9000, ctx.currentTime, 0.3);
    djT -= dt;
    if (djT <= 0) { djT = U.rand(70, 130); if (Math.random() < 0.7) MC.dialog.subtitle(st.dj, U.pick(DJ[st.id]), 3.5); }
  };
})();

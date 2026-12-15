'use strict';
// Smooth jointed humanoids (shoulder/elbow, hip/knee), faces, hair styles, two body builds,
// walk / aim / hands-up animation, ragdoll-lite death and limb dismemberment. Detailed gun models.
(function () {
  const U = MC.U, Merge = U.Merge;
  const SKIN = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0x6b4226, 0x4a2c17, 0xffdbac, 0xd9a07a, 0xb07a52, 0x5c3a21];
  const SHIRT = [0xe63946, 0x1d7cf2, 0x2ec27e, 0xf5f5f5, 0x1f1f24, 0x9b5de5, 0xff7b25, 0x8d99ae, 0x00b4a6, 0xffc43d, 0x355070, 0xff5d8f, 0x6a994e, 0x3a86ff, 0xeae2b7, 0x264653];
  const PANTS = [0x2b3a55, 0x1b2631, 0x5d4037, 0x3d4a56, 0x2d3fa8, 0x18181b, 0x8a6a4a, 0x4e5b31, 0xc9b38a, 0x3b5b8a, 0x6b7a8f];
  const HAIR = [0x0f0f10, 0x2b1a10, 0x4a2c17, 0x8a5a2a, 0xd9b26a, 0x8a8a8a, 0xa8321e, 0x1a1410];
  const EYES = [0x3a2414, 0x2a1a0e, 0x4a6a3a, 0x3a5a8a, 0x5a4020, 0x222222];
  const HAIRSTYLES = ['short', 'fade', 'fade', 'waves', 'afro', 'long', 'bald', 'braids', 'bun', 'dreads', 'curly', 'buzz'];
  const TOPS = ['tee', 'tee', 'tee', 'polo', 'hoodie', 'button', 'tank', 'tracksuit', 'jacket', 'jacket', 'puffer'];
  MC.CHAR_OPTS = { SKIN, SHIRT, PANTS, HAIR, HAIRSTYLES: ['short', 'fade', 'waves', 'afro', 'long', 'bald', 'braids', 'bun', 'dreads', 'curly', 'buzz', 'ponytail'], TOPS: ['tee', 'polo', 'hoodie', 'button', 'tank', 'tracksuit', 'jacket', 'puffer', 'suit'] };
  let mat, gunMat;

  const sockets = {
    torso: [0, 0.95, 0], head: [0, 1.58, 0], armL: [0.235, 1.5, 0], armR: [-0.235, 1.5, 0], legL: [0.1, 0.95, 0], legR: [-0.1, 0.95, 0],
  };
  const D = (c, f) => U.mul(c, f);

  function buildTorso(o) {
    const g = new Merge();
    const f = o.female, top = o.top, st = o.topStyle;
    const sh = f ? 0.168 : 0.2;
    const bulk = st === 'puffer' ? 0.03 : st === 'hoodie' ? 0.012 : 0;
    // anatomical lathe profile: [radius, height]
    const prof = (f
      ? [[0.001, -0.02], [0.152, 0.0], [0.162, 0.07], [0.13, 0.19], [0.128, 0.26], [0.142, 0.35], [0.155, 0.44], [sh, 0.55], [0.128, 0.63], [0.05, 0.67]]
      : [[0.001, -0.02], [0.146, 0.0], [0.15, 0.1], [0.146, 0.2], [0.152, 0.3], [0.168, 0.4], [0.186, 0.49], [sh, 0.565], [0.135, 0.645], [0.05, 0.68]]).map((p) => [p[0] + (p[1] > 0.05 ? bulk : 0), p[1]]);
    const torsoCol = st === 'tank' ? top : top;
    g.lathe(prof, torsoCol, 1.22, 0.74, 0, 0, 0, 20);
    if (st === 'tank') { // bare shoulders + straps
      g.sphere(0.11, 0.05, 0.08, o.skin, 0.11, 0.6, 0); g.sphere(0.11, 0.05, 0.08, o.skin, -0.11, 0.6, 0);
      g.sphere(0.09, 0.06, 0.07, o.skin, 0, 0.62, 0.02);
    }
    // pelvis / pants, belt, buckle, back pockets, fly
    g.sphere(0.168, 0.115, 0.118, o.pants, 0, 0.02, 0);
    g.cyl(0.15, 0.152, 0.055, o.belt || 0x1a1a1a, 0, 0.095, 0, 0, 0, 0, 18);
    g.box(0.045, 0.035, 0.012, 0xb8a050, 0, 0.095, 0.113);
    g.box(0.008, 0.08, 0.01, D(o.pants, 0.75), 0, 0.03, 0.112);
    for (const s of [-1, 1]) g.box(0.08, 0.075, 0.01, D(o.pants, 0.85), s * 0.075, 0.02, -0.114);
    // print / chest detail
    if (st === 'tee' && o.print) { if (o.female) g.box(0.1, 0.06, 0.01, o.print, 0, 0.33, 0.118); else g.box(0.13, 0.11, 0.01, o.print, 0, 0.42, 0.122); }
    if (st === 'tee' || st === 'tank') g.add(new THREE.TorusGeometry(0.07, 0.01, 6, 16), D(top, 0.82), U.mat4(0, 0.655, 0.0, Math.PI / 2 - 0.2, 0, 0, 1.25, 1, 0.9));
    if (st === 'polo') {
      for (const s of [-1, 1]) g.box(0.07, 0.012, 0.06, D(top, 0.9), s * 0.045, 0.665, 0.07, -0.5, s * 0.5, s * 0.3);
      g.box(0.03, 0.1, 0.008, D(top, 0.88), 0, 0.6, 0.118);
      for (let k = 0; k < 2; k++) g.sphere(0.006, 0.006, 0.004, 0xeeeeee, 0, 0.62 - k * 0.04, 0.123);
    }
    if (st === 'button' || st === 'suit') {
      const sc = st === 'suit' ? 0xf2f2f2 : top;
      g.box(0.02, 0.5, 0.008, D(sc, 0.92), 0, 0.33, 0.13);
      for (let k = 0; k < 5; k++) g.sphere(0.006, 0.006, 0.004, 0xeeeeee, 0, 0.58 - k * 0.11, 0.134);
      for (const s of [-1, 1]) g.box(0.06, 0.012, 0.05, sc, s * 0.04, 0.665, 0.07, -0.6, s * 0.6, s * 0.35);
      if (!o.jacket) g.box(0.07, 0.012, 0.09, D(top, 0.9), 0.08, 0.5, 0.11, 0, 0, 0);
    }
    if (st === 'suit') { g.box(0.035, 0.32, 0.01, o.tie || 0x8a1a2a, 0, 0.47, 0.14, 0.08, 0, 0); g.box(0.04, 0.035, 0.015, o.tie || 0x8a1a2a, 0, 0.63, 0.13); }
    if (st === 'tracksuit') {
      for (const s of [-1, 1]) g.box(0.012, 0.5, 0.03, 0xf2f2f2, s * 0.18, 0.33, 0);
      g.box(0.008, 0.5, 0.008, 0xd0d0d0, 0, 0.35, 0.128);
      g.add(new THREE.TorusGeometry(0.075, 0.018, 6, 16), top, U.mat4(0, 0.655, 0, Math.PI / 2 - 0.2, 0, 0, 1.2, 1, 0.9));
    }
    if (st === 'hoodie') {
      g.sphere(0.13, 0.09, 0.08, D(top, 0.92), 0, 0.64, -0.1);               // hood behind neck
      g.box(0.2, 0.11, 0.02, D(top, 0.9), 0, 0.2, 0.122);                  // kangaroo pocket
      for (const s of [-1, 1]) g.cyl(0.004, 0.004, 0.13, 0xeeeeee, s * 0.035, 0.56, 0.13, 0.1, 0, 0, 5);
    }
    if (st === 'puffer') for (let k = 0; k < 4; k++) g.lathe([[0.168 + bulk, 0], [0.18 + bulk, 0.04], [0.168 + bulk, 0.08]].map((p) => [p[0] + (k === 2 ? 0.01 : 0), p[1]]), D(top, 0.88), 1.22, 0.74, 0, 0.15 + k * 0.11, 0, 18);
    if (o.jacket) {
      // open jacket over shirt: panels, lapels, zipper edges, collar
      g.lathe(prof.map((p) => [p[0] + 0.014, p[1]]).slice(1, 9), o.jacket, 1.22, 0.76, 0, 0.0, -0.004, 20);
      g.box(0.1, 0.44, 0.022, top, 0, 0.36, 0.116);
      for (const s of [-1, 1]) { g.box(0.006, 0.44, 0.012, D(o.jacket, 0.7), s * 0.052, 0.36, 0.13); g.box(0.07, 0.16, 0.012, D(o.jacket, 0.88), s * 0.07, 0.56, 0.12, 0, 0, s * -0.35); }
      g.add(new THREE.TorusGeometry(0.085, 0.022, 6, 16, Math.PI * 1.3), o.jacket, U.mat4(0, 0.66, -0.01, Math.PI / 2 - 0.15, 0, Math.PI * 1.35, 1.2, 1, 0.9));
      for (const s of [-1, 1]) g.box(0.07, 0.012, 0.05, D(o.jacket, 0.8), s * 0.09, 0.2, 0.13);
    }
    if (o.chain) { g.add(new THREE.TorusGeometry(0.075, 0.006, 5, 20), 0xe8c050, U.mat4(0, 0.6, 0.05, Math.PI / 2 - 0.55, 0, 0, 1.1, 1.3, 1)); g.cyl(0.02, 0.02, 0.008, 0xe8c050, 0, 0.53, 0.138, Math.PI / 2, 0, 0, 10); }
    if (o.backpack) { g.box(0.27, 0.34, 0.13, o.backpack, 0, 0.36, -0.2); g.box(0.2, 0.12, 0.04, D(o.backpack, 0.8), 0, 0.28, -0.27); for (const s of [-1, 1]) g.box(0.03, 0.4, 0.02, 0x222222, s * 0.1, 0.42, 0.06, 0.15, 0, 0); }
    if (o.cop) {
      g.box(0.06, 0.07, 0.015, 0xd4af37, 0.08, 0.45, 0.124);
      for (const s of [-1, 1]) { g.box(0.08, 0.07, 0.014, D(top, 0.85), s * 0.085, 0.4, 0.122); g.box(0.008, 0.07, 0.006, D(top, 0.7), s * 0.085, 0.4, 0.13); }
      g.box(0.3, 0.05, 0.2, 0x111111, 0, 0.1, 0);
      g.box(0.05, 0.13, 0.06, 0x111111, -0.17, 0.05, 0.03); g.box(0.04, 0.08, 0.04, 0x1a1a1a, 0.17, 0.06, 0.04);
      g.box(0.04, 0.07, 0.03, 0x111111, -0.1, 0.56, 0.1); g.cyl(0.004, 0.004, 0.06, 0x111111, -0.1, 0.61, 0.1, 0, 0, 0, 4);
      g.box(0.11, 0.06, 0.012, 0x0c1424, -0.07, 0.47, 0.11);
    }
    if (o.vest) { g.lathe([[0.16, 0.16], [0.175, 0.3], [0.195, 0.46], [0.185, 0.57]], o.vest, 1.24, 0.8, 0, 0, 0, 16); g.box(0.2, 0.06, 0.01, 0xeeeeee, 0, 0.47, 0.15); }
    if (f) { const bc = o.jacket ? o.jacket : st === 'puffer' ? D(top, 0.9) : top, bz = o.jacket ? 0.085 : 0.075; g.sphere(0.064, 0.058, 0.052, bc, 0.062, 0.42, bz); g.sphere(0.064, 0.058, 0.052, bc, -0.062, 0.42, bz); }
    return g;
  }
  function buildHead(o) {
    const g = new Merge();
    const s = o.skin, hair = o.hair, sd = D(s, 0.88), lip = o.female ? 0xa83a4a : D(s, 0.7);
    g.cyl(0.052, 0.058, 0.13, s, 0, 0.04, -0.005, 0, 0, 0, 14);               // neck
    g.box(0.03, 0.04, 0.02, sd, 0, 0.075, 0.035, 0.2, 0, 0);                  // adam's apple / throat shadow
    g.sphereHi(0.102, 0.122, 0.112, s, 0, 0.205, 0.0);                        // cranium
    g.sphereHi(0.084, 0.072, 0.088, s, 0, 0.14, 0.024);                       // jaw
    g.sphere(0.04, 0.03, 0.03, s, 0, 0.11, 0.07);                             // chin
    for (const x of [-1, 1]) g.sphere(0.03, 0.025, 0.025, s, x * 0.055, 0.17, 0.075); // cheekbones
    // nose: bridge, tip, nostrils
    g.box(0.022, 0.05, 0.03, s, 0, 0.19, 0.103, -0.3, 0, 0);
    g.sphere(0.02, 0.017, 0.018, s, 0, 0.168, 0.118);
    for (const x of [-1, 1]) g.sphere(0.011, 0.009, 0.01, sd, x * 0.014, 0.162, 0.113);
    // ears with inner shading
    for (const x of [-1, 1]) { g.sphere(0.018, 0.033, 0.014, s, x * 0.102, 0.19, -0.002); g.sphere(0.009, 0.018, 0.006, D(s, 0.75), x * 0.108, 0.19, 0.002); }
    // eyes: socket shading, white, iris, pupil, glint, lids
    const eye = o.eyes || 0x3a2414;
    for (const x of [-1, 1]) {
      g.sphere(0.024, 0.016, 0.01, sd, x * 0.038, 0.218, 0.096);
      g.sphere(0.016, 0.011, 0.008, 0xf4f1ea, x * 0.038, 0.217, 0.101);
      g.sphere(0.0085, 0.0085, 0.006, eye, x * 0.038, 0.217, 0.106);
      g.sphere(0.0042, 0.0042, 0.004, 0x050505, x * 0.038, 0.217, 0.1095);
      g.sphere(0.0018, 0.0018, 0.002, 0xffffff, x * 0.036, 0.219, 0.1115);
      g.box(0.036, 0.006, 0.012, D(s, 0.82), x * 0.038, 0.226, 0.104, -0.25, 0, 0);
      g.box(0.042, 0.009, 0.012, D(hair, 1.1), x * 0.04, 0.242, 0.109, 0, 0, x * -0.12);
    }
    // lips + mouth line
    g.sphere(0.024, 0.007, 0.01, lip, 0, 0.133, 0.106);
    g.sphere(0.022, 0.008, 0.01, D(lip, 1.08), 0, 0.124, 0.104);
    g.box(0.04, 0.002, 0.004, D(lip, 0.5), 0, 0.129, 0.112);
    // facial hair
    const fh = o.facial || (o.beard ? 'beard' : null);
    if (fh === 'beard') { g.sphere(0.088, 0.064, 0.092, D(hair, 1), 0, 0.125, 0.032); g.box(0.05, 0.012, 0.012, hair, 0, 0.142, 0.108); }
    if (fh === 'stubble') g.sphere(0.087, 0.066, 0.091, D(s, 0.72), 0, 0.132, 0.026);
    if (fh === 'goatee') { g.sphere(0.03, 0.03, 0.02, hair, 0, 0.108, 0.088); g.box(0.05, 0.012, 0.012, hair, 0, 0.142, 0.108); }
    if (fh === 'mustache') g.box(0.055, 0.014, 0.014, hair, 0, 0.142, 0.108);
    const st = o.cop ? 'copcap' : o.hat || o.hairStyle;
    const capOf = (r, col, yo, sc) => {
      const geo = new THREE.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
      g.add(geo, col, U.mat4(0, 0.2 + (yo || 0), -0.004, -0.5, 0, 0, sc || 1, 1.05, 1.05)); geo.dispose();
    };
    const hs = o.hairStyle;
    const hairUnderHat = () => { if (hs !== 'bald' && hs !== 'buzz') for (const x of [-1, 1]) g.box(0.02, 0.05, 0.08, hair, x * 0.098, 0.2, -0.02); if (hs === 'long' || hs === 'braids' || hs === 'dreads' || hs === 'ponytail') g.box(0.2, 0.2, 0.05, hair, 0, 0.12, -0.09); };
    switch (st) {
      case 'short': capOf(0.117, hair); break;
      case 'buzz': capOf(0.108, D(hair, 1.2), 0.004); break;
      case 'fade': capOf(0.114, hair, 0.012); capOf(0.107, D(s, 0.7), -0.012); break;
      case 'waves': capOf(0.115, hair, 0.008); for (let k = 0; k < 4; k++) g.add(new THREE.TorusGeometry(0.06 - k * 0.012, 0.004, 4, 16), D(hair, 1.4), U.mat4(0, 0.31 - k * 0.002, 0, Math.PI / 2 - 0.2, 0, 0, 1, 1, 1)); break;
      case 'afro': g.sphere(0.165, 0.145, 0.165, hair, 0, 0.27, -0.02); break;
      case 'curly': capOf(0.116, hair); for (let k = 0; k < 14; k++) { const a = k * 2.4, r = 0.02 + (k % 5) * 0.015; g.sphere(0.032, 0.03, 0.032, D(hair, 0.9 + (k % 3) * 0.1), Math.cos(a) * r, 0.31 + (k % 2) * 0.01, Math.sin(a) * r - 0.01); } break;
      case 'long': capOf(0.12, hair); g.box(0.22, 0.27, 0.06, hair, 0, 0.1, -0.08); for (const x of [-1, 1]) g.box(0.04, 0.22, 0.08, hair, x * 0.1, 0.12, 0.0); break;
      case 'ponytail': capOf(0.118, hair); g.sphere(0.03, 0.03, 0.03, hair, 0, 0.26, -0.11); g.cyl(0.03, 0.012, 0.22, hair, 0, 0.13, -0.15, 0.25, 0, 0, 8); break;
      case 'braids': capOf(0.118, hair); for (let k = -3; k <= 3; k++) { g.box(0.008, 0.008, 0.22, D(hair, 0.7), k * 0.028, 0.31 - Math.abs(k) * 0.01, 0.0, 0, 0, 0); g.cyl(0.013, 0.01, 0.24, hair, k * 0.03, 0.08, -0.1); } break;
      case 'dreads': capOf(0.12, hair); for (let k = 0; k < 13; k++) { const a = Math.PI * 0.15 + (k / 12) * Math.PI * 0.7; g.cyl(0.016, 0.013, 0.22, hair, Math.cos(a) * 0.11, 0.12, -Math.sin(a) * 0.08 - 0.02, 0.15 * Math.sin(a), 0, 0.3 * Math.cos(a), 6); } break;
      case 'bun': capOf(0.118, hair); g.sphere(0.056, 0.056, 0.056, hair, 0, 0.31, -0.07); break;
      case 'lineup': // tight fade with a crisp hairline
        capOf(0.114, hair, 0.014); capOf(0.108, D(s, 0.72), -0.01);
        g.box(0.13, 0.008, 0.02, D(hair, 0.8), 0, 0.272, 0.094, -0.35, 0, 0);
        for (const x of [-1, 1]) g.box(0.006, 0.05, 0.03, hair, x * 0.098, 0.235, 0.05, 0, 0, 0);
        break;
      case 'highpony': { // braided high ponytail
        capOf(0.119, hair);
        for (let k = -3; k <= 3; k++) g.box(0.007, 0.007, 0.19, D(hair, 0.7), k * 0.026, 0.3 - Math.abs(k) * 0.012, -0.01, 0.45, 0, 0);
        g.sphere(0.04, 0.035, 0.04, hair, 0, 0.32, -0.07);
        g.cyl(0.012, 0.012, 0.03, o.hairTie || 0xe8c050, 0, 0.32, -0.1, 1.2, 0, 0, 8);
        for (let k = 0; k < 7; k++) { const a = (k - 3) * 0.06; g.cyl(0.013, 0.009, 0.36, D(hair, 0.85 + (k % 3) * 0.08), Math.sin(a) * 0.05, 0.16, -0.15 - Math.cos(a) * 0.01, 0.28, 0, a, 6); }
        break;
      }
      case 'cap': case 'capback': {
        hairUnderHat();
        const c = o.capCol || 0x222222;
        capOf(0.122, c);
        g.box(0.2, 0.014, 0.11, D(c, 0.85), 0, 0.262, st === 'capback' ? -0.125 : 0.12, st === 'capback' ? 0.12 : -0.12, 0, 0);
        g.sphere(0.012, 0.008, 0.012, c, 0, 0.325, 0);
        if (o.capLogo) g.box(0.05, 0.035, 0.008, o.capLogo, 0, 0.3, 0.108, -0.4, 0, 0);
        break;
      }
      case 'beanie': { hairUnderHat(); const c = o.capCol || 0x2a2a2e; capOf(0.125, c, 0.01, 1.02); g.cyl(0.123, 0.126, 0.04, D(c, 0.85), 0, 0.235, 0, -0.18, 0, 0, 18); break; }
      case 'bucket': { hairUnderHat(); const c = o.capCol || 0xd8cfb8; capOf(0.122, c, 0.01); g.cyl(0.17, 0.13, 0.04, c, 0, 0.24, 0.0, -0.15, 0, 0, 18); break; }
      case 'copcap':
        g.cyl(0.125, 0.135, 0.08, 0x14203a, 0, 0.3, 0, 0, 0, 0, 18);
        g.box(0.2, 0.012, 0.09, 0x080808, 0, 0.268, 0.12, -0.15, 0, 0);
        g.box(0.03, 0.03, 0.01, 0xd4af37, 0, 0.3, 0.13);
        break;
      default: break;
    }
    if (o.glasses) {
      const gc = o.glasses === 'shades' ? 0x0a0a0a : 0x222222;
      for (const x of [-1, 1]) { g.box(0.034, 0.022, 0.006, o.glasses === 'shades' ? 0x101418 : 0xbcd6e0, x * 0.038, 0.217, 0.116); g.box(0.004, 0.004, 0.09, gc, x * 0.088, 0.222, 0.07); }
      g.box(0.02, 0.004, 0.006, gc, 0, 0.222, 0.117);
    }
    if (o.earring) g.sphere(0.006, 0.006, 0.006, 0xe8c050, 0.105, 0.165, 0.004);
    if (o.stud) for (const x of [-1, 1]) g.sphere(0.006, 0.006, 0.006, 0xf4f8ff, x * 0.106, 0.168, 0.004);
    if (o.hoops) for (const x of [-1, 1]) g.add(new THREE.TorusGeometry(0.026, 0.0035, 5, 16), o.hoops, U.mat4(x * 0.108, 0.14, 0.0, 0, Math.PI / 2, 0));
    if (o.female) for (const x of [-1, 1]) g.box(0.034, 0.005, 0.008, 0x0a0a0a, x * 0.04, 0.228, 0.108, -0.3, 0, x * -0.15); // lashes
    if (o.bandana) { g.cyl(0.112, 0.112, 0.05, o.bandana, 0, 0.26, 0.0, -0.2, 0, 0, 18); g.box(0.03, 0.06, 0.02, o.bandana, 0, 0.24, -0.12, 0.4, 0, 0); }
    return g;
  }
  function shortSleeve(st) { return st === 'tee' || st === 'polo' || st === 'tank'; }
  // capsule-ish limb segment: rounded at both ends so joints read as one smooth limb (no ball joints)
  function limb(g, col, rTop, rMid, rBot, len, capTop, capBot, sx, sz, seg) {
    const ct = capTop === undefined ? rTop * 0.9 : capTop, cb = capBot === undefined ? rBot * 0.9 : capBot;
    const prof = [[0.001, ct], [rTop * 0.55, ct * 0.85], [rTop * 0.88, ct * 0.45], [rTop, 0], [rMid, -len * 0.38], [rBot, -len], [rBot * 0.85, -len - cb * 0.45], [rBot * 0.5, -len - cb * 0.85], [0.001, -len - cb]];
    g.lathe(prof, col, sx || 1, sz || 1, 0, 0, 0, seg || 14);
  }
  function buildUpperArm(o) {
    const g = new Merge();
    const st = o.topStyle, sl = o.jacket || o.top;
    const bulk = st === 'puffer' && !o.jacket ? 0.018 : o.jacket ? 0.006 : 0;
    const f = o.female ? 0.86 : 1, mus = o.female ? 1 : 1 + (o.muscle || 0) * 0.15;
    const bare = shortSleeve(st) && !o.jacket;
    // the arm itself (skin where exposed), deltoid folded into the rounded top
    limb(g, bare ? o.skin : sl, 0.058 * f * mus + bulk, 0.052 * f * mus + bulk, 0.043 * f + bulk, 0.28, 0.05, 0.04, 1, 1.06);
    if (bare && st !== 'tank') {
      limb(g, sl, 0.064 * f * mus, 0.06 * f * mus, 0.056 * f * mus, 0.13, 0.055, 0.0, 1.05, 1.1);
      g.cyl(0.058 * f * mus, 0.058 * f * mus, 0.012, D(sl, 0.8), 0, -0.13, 0, 0, 0, 0, 14);
    }
    if (st === 'tracksuit' && !o.jacket) g.box(0.01, 0.3, 0.02, 0xf2f2f2, 0.056 * f, -0.14, 0);
    if (o.jacket && !o.female) g.box(0.008, 0.26, 0.012, D(sl, 0.75), 0.052, -0.14, 0); // seam
    return g;
  }
  function buildForearm(o) {
    const g = new Merge();
    const st = o.topStyle, f = o.female ? 0.86 : 1;
    const long = !shortSleeve(st) || o.jacket || o.cop;
    const sc = o.jacket || o.top, skin = o.skin, hand = o.gloves || skin;
    const bulk = st === 'puffer' && !o.jacket ? 0.014 : o.jacket ? 0.005 : 0;
    limb(g, long ? sc : skin, 0.045 * f + bulk, 0.042 * f + bulk, 0.031 * f + bulk, 0.235, 0.045, 0.02, 1.05, 0.95);
    if (long) { g.cyl(0.04 * f + bulk, 0.038 * f + bulk, 0.03, D(sc, 0.82), 0, -0.225, 0, 0, 0, 0, 14); g.cyl(0.028 * f, 0.027 * f, 0.035, skin, 0, -0.25, 0, 0, 0, 0, 10); }
    if (o.watch) { g.cyl(0.034 * f, 0.034 * f, 0.022, 0x1e1e1e, 0, -0.232, 0, 0, 0, 0, 12); g.box(0.026, 0.024, 0.012, o.watchCol || 0xc8c8c8, 0, -0.232, 0.033 * f); }
    if (o.bracelet) g.add(new THREE.TorusGeometry(0.032 * f, 0.005, 5, 14), o.bracelet, U.mat4(0, -0.215, 0, Math.PI / 2, 0, 0));
    // hand: palm, knuckle ridge, four gently curled fingers, thumb, nails for women
    const hw = o.female ? 0.9 : 1;
    g.sphere(0.036 * hw, 0.044 * hw, 0.019 * hw, hand, 0, -0.29, 0.004);
    g.sphere(0.035 * hw, 0.011, 0.017, D(hand, 0.96), 0, -0.326, 0.01);
    for (let k = 0; k < 4; k++) {
      const x = (-0.022 + k * 0.0147) * hw, len = (k === 0 ? 0.04 : k === 3 ? 0.044 : 0.052) * hw;
      g.cyl(0.0082 * hw, 0.007 * hw, len * 0.55, hand, x, -0.338, 0.014, -0.25, 0, 0, 5);
      g.cyl(0.007 * hw, 0.0062 * hw, len * 0.5, hand, x, -0.362, 0.024, -0.75, 0, 0, 5);
      if (o.nails) g.box(0.009, 0.003, 0.009, o.nails, x, -0.37, 0.032, -0.9, 0, 0);
    }
    g.cyl(0.0095 * hw, 0.008 * hw, 0.042 * hw, hand, 0.03 * hw, -0.297, 0.02, -0.45, 0, 0.65, 5);
    return g;
  }
  function buildThigh(o) {
    const g = new Merge();
    const legCol = o.shorts ? o.skin : o.pants, f = o.female;
    const r0 = f ? 0.094 : 0.088, r1 = f ? 0.078 : 0.078, r2 = f ? 0.06 : 0.064;
    limb(g, legCol, r0, r1, r2, 0.43, 0.06, 0.055, 1, 1.05, 16);
    if (o.shorts) { limb(g, o.pants, r0 + 0.008, r1 + 0.012, r1 + 0.008, 0.24, 0.06, 0.0, 1, 1.05, 16); g.cyl(r1 + 0.008, r1 + 0.008, 0.012, D(o.pants, 0.8), 0, -0.24, 0, 0, 0, 0, 16); }
    else {
      g.box(0.006, 0.4, 0.012, D(o.pants, 0.78), r1 + 0.004, -0.2, 0);
      if (o.cargo) g.box(0.03, 0.1, 0.08, D(o.pants, 0.9), r1 + 0.01, -0.24, 0);
      if (o.ripped) g.box(0.05, 0.03, 0.01, o.skin, 0.01, -0.36, r2 + 0.004);
    }
    return g;
  }
  function buildShin(o) {
    const g = new Merge();
    const legCol = o.shorts ? o.skin : o.pants, f = o.female;
    limb(g, legCol, f ? 0.058 : 0.062, f ? 0.054 : 0.058, f ? 0.036 : 0.042, 0.4, 0.055, 0.03, 1, 1.06, 14);
    if (!o.shorts) g.cyl(0.05, 0.054, 0.05, D(o.pants, 0.85), 0, -0.4, 0, 0, 0, 0, 14); // hem
    if (o.socks && o.shorts) g.cyl(0.042, 0.044, 0.08, o.socks, 0, -0.39, 0, 0, 0, 0, 12);
    return g;
  }
  // shoe on its own ankle pivot so the foot can stay flat on the ground during the walk cycle
  function buildFoot(o) {
    const g = new Merge();
    const sh = o.shoes, sole = o.sole || 0xeeeeee;
    const boots = o.shoeStyle === 'boots', dress = o.shoeStyle === 'dress', heels = o.shoeStyle === 'heels';
    const fs = o.female ? 0.9 : 1;
    if (boots) g.cyl(0.056, 0.058, 0.12, sh, 0, 0.02, 0, 0, 0, 0, 14);
    g.sphere(0.056 * fs, boots ? 0.066 : 0.048, 0.118 * fs, sh, 0, -0.02, 0.045 * fs);
    g.sphere(0.052 * fs, 0.038, 0.058 * fs, D(sh, 0.94), 0, -0.032, 0.122 * fs);
    if (!dress && !boots && !heels) {
      for (let k = 0; k < 4; k++) g.box(0.046 * fs, 0.006, 0.012, 0xf4f4f4, 0, 0.012 - k * 0.006, 0.03 + k * 0.022, -0.5, 0, 0);
      for (const s of [-1, 1]) g.box(0.006, 0.02, 0.1 * fs, o.stripe || D(sh, 0.6), s * 0.055 * fs, -0.025, 0.05, 0, 0, 0);
      g.box(0.03, 0.05, 0.015, D(sh, 0.8), 0, 0.01, -0.075 * fs, 0.2, 0, 0);
    }
    if (heels) { g.box(0.02, 0.06, 0.02, sh, 0, -0.04, -0.06); }
    g.box(0.104 * fs, dress || heels ? 0.016 : 0.03, 0.25 * fs, dress || heels ? 0x111111 : sole, 0, -0.06, 0.045 * fs);
    g.sphere(0.052 * fs, 0.016, 0.06 * fs, dress || heels ? 0x111111 : sole, 0, -0.06, 0.16 * fs);
    return g;
  }

  // ------------------------------------------------------------------ ragdoll
  // Position-based-dynamics ragdoll: 15 points (pelvis, chest, head, shoulders/elbows/hands, hips/knees/ankles)
  // joined by distance constraints, colliding with the ground and walls, then mapped back onto the
  // character's joint hierarchy every frame. Bodies fall, slump against walls, react to further shots and sleep.
  const RP = { pelvis: 0, chest: 1, head: 2, shL: 3, elL: 4, hdL: 5, shR: 6, elR: 7, hdR: 8, hipL: 9, knL: 10, ftL: 11, hipR: 12, knR: 13, ftR: 14 };
  const RPART = { head: [2], torso: [0, 1], armL: [4, 5], armR: [7, 8], legL: [10, 11], legR: [13, 14] };
  const RLINKS = [[0, 1, 1], [1, 2, 1], [1, 3, 1], [1, 6, 1], [3, 6, 1], [0, 3, 1], [0, 6, 1], [2, 3, 0.6], [2, 6, 0.6], [3, 4, 1], [4, 5, 1], [6, 7, 1], [7, 8, 1],
    [0, 9, 1], [0, 12, 1], [9, 12, 1], [1, 9, 1], [1, 12, 1], [3, 9, 0.5], [6, 12, 0.5], [9, 10, 1], [10, 11, 1], [12, 13, 1], [13, 14, 1]];
  const RRAD = [0.12, 0.13, 0.11, 0.07, 0.05, 0.05, 0.07, 0.05, 0.05, 0.08, 0.06, 0.06, 0.08, 0.06, 0.06];
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _qi = new THREE.Quaternion(), _qu = new THREE.Quaternion();
  const DOWN = new THREE.Vector3(0, -1, 0), UP = new THREE.Vector3(0, 1, 0);
  // critically damped rotation spring (per object + axis velocity kept in userData)
  function spring(o, ax, target, dt, w) {
    const u = o.userData, key = '_v' + ax;
    let v = u[key] || 0, x = o.rotation[ax];
    const n = dt > 0.017 ? Math.ceil(dt / 0.017) : 1, h = dt / n;
    for (let i = 0; i < n; i++) { v += (w * w * (target - x) - 2 * w * v) * h; x += v * h; }
    o.rotation[ax] = x; u[key] = v;
  }
  class Ragdoll {
    constructor(ch) {
      this.ch = ch;
      const p = ch.parts, G = ch.group;
      G.updateMatrixWorld(true);
      const wp = (o, x, y, z) => o.localToWorld(new THREE.Vector3(x, y, z));
      const gone = (n) => p[n].parent !== G;
      const pts = [];
      pts[0] = wp(p.torso, 0, 0, 0); pts[1] = wp(p.torso, 0, 0.5, 0);
      pts[2] = gone('head') ? wp(G, 0, 1.75, 0) : wp(p.head, 0, 0.2, 0);
      for (const [s, base] of [['L', 3], ['R', 6]]) {
        const a = p['arm' + s];
        if (gone('arm' + s)) { const sx = s === 'L' ? 0.235 : -0.235; pts[base] = wp(G, sx, 1.5, 0); pts[base + 1] = wp(G, sx, 1.2, 0); pts[base + 2] = wp(G, sx, 0.9, 0); }
        else { pts[base] = wp(a, 0, 0, 0); pts[base + 1] = wp(a.userData.lower, 0, 0, 0); pts[base + 2] = wp(a.userData.lower, 0, -0.3, 0); }
      }
      for (const [s, base] of [['L', 9], ['R', 12]]) {
        const l = p['leg' + s];
        if (gone('leg' + s)) { const sx = s === 'L' ? 0.1 : -0.1; pts[base] = wp(G, sx, 0.95, 0); pts[base + 1] = wp(G, sx, 0.5, 0); pts[base + 2] = wp(G, sx, 0.07, 0); }
        else { pts[base] = wp(l, 0, 0, 0); pts[base + 1] = wp(l.userData.lower, 0, 0, 0); pts[base + 2] = l.userData.foot ? wp(l.userData.foot, 0, 0, 0) : wp(l.userData.lower, 0, -0.43, 0); }
      }
      this.p = pts; this.v = pts.map(() => new THREE.Vector3()); this.o = pts.map((q) => q.clone());
      this.links = RLINKS.map(([a, b, k]) => ({ a, b, k, len: pts[a].distanceTo(pts[b]) }));
      // limit how far limbs fold: hand-shoulder and foot-hip can't collapse to zero
      for (const [a, b, f] of [[3, 5, 0.38], [6, 8, 0.38], [9, 11, 0.5], [12, 14, 0.5]]) this.links.push({ a, b, k: 1, len: pts[a].distanceTo(pts[b]), min: f });
      this.fwd = new THREE.Vector3(Math.sin(G.rotation.y), 0, Math.cos(G.rotation.y));
      this.still = 0; this.sleep = false; this.splatT = 0; this.age = 0;
      this.pose();
    }
    alive(i) {
      const p = this.ch.parts, G = this.ch.group;
      if (i === 2) return p.head.parent === G;
      if (i === 4 || i === 5) return p.armL.parent === G;
      if (i === 7 || i === 8) return p.armR.parent === G;
      if (i === 10 || i === 11) return p.legL.parent === G;
      if (i === 13 || i === 14) return p.legR.parent === G;
      return true;
    }
    push(dx, dy, dz, part, point, f) {
      this.sleep = false; this.still = 0;
      const hit = (part && RPART[part]) || [1];
      for (let i = 0; i < 15; i++) this.v[i].x += dx * 0.45, this.v[i].y += dy * 0.45, this.v[i].z += dz * 0.45;
      for (const i of hit) { this.v[i].x += dx * 1.7; this.v[i].y += dy * 1.2 + 0.4; this.v[i].z += dz * 1.7; }
      // bullets knock the legs out: the body folds around the hit instead of tipping like a plank
      if (part === 'head' || part === 'torso') for (const i of [10, 13]) { this.v[i].x -= dx * 0.4; this.v[i].z -= dz * 0.4; }
      void point; void f;
    }
    launch(vx, vy, vz) {
      this.sleep = false; this.still = 0;
      for (let i = 0; i < 15; i++) { const up = i === 2 || i === 1 ? 1.35 : i >= 9 ? 0.7 : 1; this.v[i].x += vx; this.v[i].y += vy * up; this.v[i].z += vz; }
    }
    step(dt) {
      if (this.sleep) return;
      this.age += dt;
      this.splatT -= dt;
      const n = dt > 0.025 ? 3 : 2, h = dt / n, P = this.p, V = this.v, O = this.o;
      const live = []; for (let i = 0; i < 15; i++) live.push(this.alive(i));
      let moved = 0;
      for (let s = 0; s < n; s++) {
        for (let i = 0; i < 15; i++) {
          if (!live[i]) continue;
          V[i].y -= 18 * h;
          O[i].copy(P[i]);
          P[i].addScaledVector(V[i], h);
        }
        for (let it = 0; it < 6; it++) {
          for (const L of this.links) {
            if (!live[L.a] || !live[L.b]) continue;
            const a = P[L.a], b = P[L.b];
            _a.subVectors(b, a); const d = _a.length() || 1e-4;
            const target = L.min ? Math.max(d, L.len * L.min) : L.len;
            if (L.min && d >= L.len * L.min) continue;
            const diff = ((d - target) / d) * 0.5 * L.k;
            a.addScaledVector(_a, diff); b.addScaledVector(_a, -diff);
          }
          // knees bend forward, elbows bend back (keeps limbs from hyperextending the wrong way)
          this.hinge(P, 9, 10, 11, 1, live); this.hinge(P, 12, 13, 14, 1, live);
          this.hinge(P, 3, 4, 5, -1, live); this.hinge(P, 6, 7, 8, -1, live);
        }
        for (let i = 0; i < 15; i++) {
          if (!live[i]) continue;
          const q = P[i], r = RRAD[i];
          const gy = MC.gore.groundY(q.x, q.z) - 0.03 + r * 0.7;
          let ground = false;
          if (q.y < gy) {
            if (i <= 1 && V[i].y < -6 && this.splatT <= 0) { this.splatT = 0.4; MC.gore.decal(q.x, q.z, 1.3); MC.gore.burst(q.x, gy + 0.2, q.z, 0, 1, 0, 22, 4, 1.4, 0); MC.audio && MC.audio.punch && MC.audio.punch(q.x, q.z, false); }
            q.y = gy; ground = true;
          }
          const w = MC.map.pushOut(q.x, q.z, r, q.y - 0.05, q.y + 0.05);
          if (w.hit) { if (i <= 2 && this.splatT <= 0 && Math.hypot(V[i].x, V[i].z) > 5) { this.splatT = 0.4; MC.gore.wallDecal(w.x - w.nx * r, q.y, w.z - w.nz * r, w.nx, w.nz, 1.1); } q.x = w.x; q.z = w.z; }
          // velocity from the corrected positions; friction on the ground
          V[i].subVectors(q, O[i]).multiplyScalar(1 / h);
          if (ground) { V[i].x *= 0.82; V[i].z *= 0.82; if (V[i].y < 0) V[i].y *= -0.15; }
          else V[i].multiplyScalar(0.995);
          moved = Math.max(moved, Math.abs(V[i].x) + Math.abs(V[i].y) + Math.abs(V[i].z));
        }
      }
      if (moved < 0.12 && this.age > 0.8) { this.still += dt; if (this.still > 0.7) this.sleep = true; } else this.still = 0;
    }
    hinge(P, a, b, c, dir, live) {
      if (!live[a] || !live[b] || !live[c]) return;
      // body forward from the torso frame
      _a.subVectors(P[1], P[0]).normalize(); _b.subVectors(P[3], P[6]);
      _c.crossVectors(_b, _a).normalize();   // forward = side x up
      const mx = (P[a].x + P[c].x) / 2, my = (P[a].y + P[c].y) / 2, mz = (P[a].z + P[c].z) / 2;
      const d = (P[b].x - mx) * _c.x + (P[b].y - my) * _c.y + (P[b].z - mz) * _c.z;
      if (d * dir < 0) { const f = -d * 0.5; P[b].x += _c.x * f; P[b].y += _c.y * f; P[b].z += _c.z * f; }
    }
    pose() {
      const ch = this.ch, G = ch.group, p = ch.parts, P = this.p;
      const up = _a.subVectors(P[1], P[0]); if (up.lengthSq() < 1e-6) return; up.normalize();
      const side = _b.subVectors(P[3], P[6]);
      if (side.lengthSq() < 1e-4) side.subVectors(P[9], P[12]);
      side.addScaledVector(up, -side.dot(up)).normalize();
      const fw = _c.crossVectors(side, up).normalize();
      _m.makeBasis(side, up, fw);
      _q.setFromRotationMatrix(_m);
      G.quaternion.copy(_q);
      const s = ch.scale || 1;
      G.position.set(0, -0.95 * s, 0).applyQuaternion(_q).add(P[0]);
      G.updateMatrixWorld(true);
      _qi.copy(_q).invert();
      p.torso.position.set(0, 0.95, 0); p.torso.rotation.set(0, 0, 0); p.torso.scale.set(1, 1, 1);
      const dirTo = (from, to, rest, parentInv, out) => {
        const d = new THREE.Vector3().subVectors(to, from);
        if (d.lengthSq() < 1e-8) return out;
        d.normalize().applyQuaternion(_qi);
        if (parentInv) d.applyQuaternion(parentInv);
        return out.setFromUnitVectors(rest, d);
      };
      const neck = G.localToWorld(new THREE.Vector3(0, 1.58, 0));
      if (p.head.parent === G) { p.head.position.set(0, 1.58, 0); dirTo(neck, P[2], UP, null, p.head.quaternion); }
      const limb = (n, sock, i0, i1, i2, footDown) => {
        const o = p[n]; if (o.parent !== G) return;
        o.position.set(sock[0], sock[1], sock[2]);
        const root = G.localToWorld(new THREE.Vector3(sock[0], sock[1], sock[2]));
        dirTo(root, P[i1], DOWN, null, o.quaternion);
        _qu.copy(o.quaternion).invert();
        dirTo(P[i1], P[i2], DOWN, _qu, o.userData.lower.quaternion);
        if (footDown && o.userData.foot) o.userData.foot.rotation.set(0.6, 0, 0);
        void i0;
      };
      limb('armL', [0.235, 1.5, 0], 3, 4, 5); limb('armR', [-0.235, 1.5, 0], 6, 7, 8);
      limb('legL', [0.1, 0.95, 0], 9, 10, 11, true); limb('legR', [-0.1, 0.95, 0], 12, 13, 14, true);
    }
  }
  MC.Ragdoll = Ragdoll;

  class Char {
    constructor(o) {
      o = Object.assign({}, o || {});
      if (!mat) mat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 12, specular: 0x1c1c1c });
      MC.charMat = mat;
      Char.applyDefaults(o);
      this.opts = o;
      this.group = new THREE.Group();
      this.group.rotation.order = 'YXZ';
      this.parts = {};
      this.hp = o.hp || 100;
      this.partHP = { head: 45, armL: 40, armR: 40, legL: 55, legR: 55, torso: 220 };
      this.dead = false; this.phase = Math.random() * 6;
      const s = o.scale || (o.female ? 0.92 + Math.random() * 0.08 : 0.97 + Math.random() * 0.1);
      this.group.scale.setScalar(s);
      this.scale = s;
      const mk = (name, merge, parent, pos) => {
        const pivot = new THREE.Object3D();
        pivot.position.set(pos[0], pos[1], pos[2]);
        const mesh = new THREE.Mesh(merge.geometry(), mat);
        mesh.userData.part = name; mesh.userData.char = this;
        mesh.castShadow = true;
        pivot.add(mesh);
        pivot.userData.mesh = mesh;
        parent.add(pivot);
        return pivot;
      };
      const add = (name, merge) => {
        const p = mk(name, merge, this.group, sockets[name]);
        p.userData.socket = new THREE.Vector3(...sockets[name]);
        this.parts[name] = p;
        return p;
      };
      add('torso', buildTorso(o));
      add('head', buildHead(o));
      for (const side of ['L', 'R']) {
        const a = add('arm' + side, buildUpperArm(o));
        a.userData.lower = mk('arm' + side, buildForearm(o), a, [0, -0.3, 0]);
        const l = add('leg' + side, buildThigh(o));
        l.userData.lower = mk('leg' + side, buildShin(o), l, [0, -0.45, 0]);
        l.userData.foot = mk('leg' + side, buildFoot(o), l.userData.lower, [0, -0.43, 0]);
      }
      if (!Char.shadowGeo) {
        Char.shadowGeo = new THREE.CircleGeometry(0.42, 14); Char.shadowGeo.rotateX(-Math.PI / 2);
        Char.shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false });
      }
      this.shadow = new THREE.Mesh(Char.shadowGeo, Char.shadowMat);
      this.shadow.position.y = 0.03;
      this.group.add(this.shadow);
      this.weaponMesh = null;
    }
    setWeapon(mesh) {
      if (this.weaponMesh && this.weaponMesh.parent) this.weaponMesh.parent.remove(this.weaponMesh);
      this.weaponMesh = mesh;
      const fa = this.parts.armR.userData.lower;
      if (mesh && this.parts.armR.parent === this.group) {
        mesh.position.set(0, -0.31, 0.02);
        mesh.rotation.set(Math.PI / 2, 0, 0);
        fa.add(mesh);
      }
    }
    // aim: 0 none, 1 pistol, 2 rifle, 3 hands up, 4 phone, 5 sitting (driving / fishing), 6 selfie
    // Optional per-frame hints set by the owner: this.airborne, this.moveRel (move dir relative to facing).
    animate(dt, speed, aim, pitch) {
      if (this.dead) return;
      const p = this.parts, G = this.group;
      dt = Math.min(dt, 0.05);
      this.t = (this.t || Math.random() * 10) + dt;
      const moving = speed > 0.15;
      // run blend and stride amplitude; phase speed matched to ground speed so feet plant instead of sliding
      const rb = U.clamp((speed - 2.4) / 3.6, 0, 1);
      this.rb = (this.rb || 0) + (rb - (this.rb || 0)) * Math.min(1, dt * 6);
      const r = this.rb, slow = U.clamp(speed / 1.3, 0, 1);
      const amp = (0.4 + r * 0.42) * slow;
      if (moving) this.phase += (speed * Math.PI * 2) / (3.5 * Math.max(0.22, Math.sin(Math.max(0.3, 0.4 + r * 0.42))) * (this.scale || 1)) * dt;
      this.moveAmt = (this.moveAmt || 0) + ((moving ? 1 : 0) - (this.moveAmt || 0)) * Math.min(1, dt * 8);
      const mv = this.moveAmt;
      this.crouch = (this.crouch || 0) + (((this.crouchTarget || 0) - (this.crouch || 0)) * Math.min(1, dt * 10));
      const cr = this.crouch;
      const sn = Math.sin(this.phase), cs = Math.cos(this.phase);
      // joints follow their targets on critically damped springs: no snapping, smooth starts and stops
      const L = (o, ax, v) => spring(o, ax, v, dt, this.stiff || 26);
      const att = (n) => p[n].parent === G;
      const fem = this.opts.female;
      // landing squash + airborne tuck
      const air = !!this.airborne;
      if (this.wasAir && !air) this.land = 0.28;
      this.wasAir = air;
      if (this.land > 0) this.land -= dt;
      const land = this.land > 0 ? Math.sin((this.land / 0.28) * Math.PI) * 0.5 : 0;
      // hit flinch (decays)
      const fl = this.fl;
      let flT = 0;
      if (fl) { fl.t -= dt; flT = fl.t > 0 ? Math.sin((1 - fl.t / fl.d) * Math.PI) * fl.f : 0; if (fl.t <= 0) this.fl = null; }
      if (this.kick) this.kick = Math.max(0, this.kick - dt * 9);
      if (this.downed) { this.downedPose(dt, speed, aim, pitch, flT); return; }
      // wounds (set by the owner): limp on a hurt leg, hunch over a gut shot, hurt arm hangs
      const inj = this.injury || {}, gut = inj.gut || 0;
      const limpL = inj.legL || 0, limpR = inj.legR || 0;
      // idle: breathing, weight shift onto one hip, occasional glance
      const idle = !moving && !aim && !air;
      const breathe = Math.sin(this.t * 1.7) * 0.012;
      const shift = idle ? Math.sin(this.t * 0.45) * 0.045 : 0;
      if (idle && (this.glanceT = (this.glanceT || 0) - dt) < 0) { this.glanceT = U.rand(2.5, 6); this.glance = Math.random() < 0.55 ? U.rand(-0.7, 0.7) : 0; }
      const sit = aim === 5;
      // strafing: swing the legs along the actual move direction (sideways steps when aiming)
      const rel = this.moveRel || 0, fwdK = Math.cos(rel), sideK = Math.sin(rel);
      const crouchHip = sit ? -1.45 : -1.1 * cr - land * 0.6, crouchKnee = sit ? 1.45 : 1.85 * cr + land * 1.1;
      const stanceK = (0.06 + r * 0.22) * mv;
      const swingK = (0.75 + r * 0.85) * slow;
      const leg = (n, side) => {
        if (!att(n)) return;
        const ph = side * sn, vel = side * cs;            // +ph: this leg forward
        let hipX = -amp * ph * fwdK * mv, hipZ = side * 0.0 + amp * ph * sideK * 0.55 * mv * (side > 0 ? 1 : 1);
        let knee = (Math.max(0, vel) * swingK + stanceK) * mv;   // knee bends while the leg swings forward
        const hurt = n === 'legL' ? limpL : limpR;
        if (hurt && moving) { hipX *= 1 - hurt * 0.55; knee *= 1 - hurt * 0.7; }
        if (fl && fl.leg === n) { knee += flT * 1.3; hipX -= flT * 0.35; }
        if (air) { hipX = side > 0 ? -0.65 : -0.15; knee = side > 0 ? 1.1 : 0.55; }
        if (idle) { hipX = 0; knee = 0.03 + Math.max(0, side * shift) * 0.5; hipZ = shift * 0.4 + side * 0.035; }
        else if (!moving && aim && !sit) hipZ = side * 0.07;
        L(p[n], 'x', hipX + crouchHip); L(p[n], 'z', hipZ + (fem && idle ? side * 0.01 : 0));
        L(p[n].userData.lower, 'x', knee + crouchKnee);
        const ft = p[n].userData.foot;
        if (ft) {
          // keep the sole roughly level; toe-off when the leg trails, toes up when reaching forward
          const total = p[n].rotation.x + p[n].userData.lower.rotation.x;
          let fx = -total * (sit ? 0.5 : 0.92);
          if (moving && !air) fx += Math.max(0, -ph) * 0.35 * mv - Math.max(0, vel) * 0.12;
          if (air) fx = 0.35;
          L(ft, 'x', fx);
        }
      };
      leg('legL', 1); leg('legR', -1);
      const pt = pitch || 0;
      const arm = (n, x, y, z, elbow) => { if (!att(n)) return; L(p[n], 'x', x); L(p[n], 'y', y); L(p[n], 'z', z); L(p[n].userData.lower, 'x', elbow); };
      if (aim === 3) {
        arm('armL', -2.75, 0, -0.38, -0.55); arm('armR', -2.75, 0, 0.38, -0.55);
      } else if (aim === 2) {
        arm('armR', -Math.PI / 2 - pt + 0.12, 0.08, 0.05, -0.32);
        arm('armL', -Math.PI / 2 - pt + 0.32, -0.62, 0, -0.42);
      } else if (aim === 1) {
        arm('armR', -Math.PI / 2 - pt, 0.12, 0, -0.04);
        arm('armL', -Math.PI / 2 - pt + 0.12, -0.52, 0, -0.38);
      } else if (aim === 4) {
        arm('armR', -0.9, 0.35, 0.1, -1.6); arm('armL', -sn * amp * 0.6 * mv, 0, -0.08, -0.15);
      } else if (aim === 6) {
        arm('armR', -1.2, 0, 0.5, -0.1); arm('armL', -sn * amp * 0.6 * mv, 0, -0.12, -0.2);
      } else if (aim === 5) {
        arm('armR', -0.9, 0.1, 0.1, -0.6); arm('armL', -0.9, -0.1, -0.1, -0.6);
      } else if (air) {
        arm('armL', -0.9, 0, -0.45, -0.7); arm('armR', -0.5, 0, 0.45, -0.9);
      } else {
        // arms swing opposite to the legs; elbows pump when running
        const aa = (0.32 + r * 0.6) * slow * mv;
        const sway = idle ? Math.sin(this.t * 1.7) * 0.03 : 0;
        const elb = -0.18 - r * 1.25 - (moving ? 0.1 : 0);
        const out = (fem ? 0.06 : 0.1) + r * 0.06;
        arm('armL', sn * aa * 1.0 + sway + (fwdK < 0 ? 0 : 0), 0, -out - shift * 0.3, elb - Math.max(0, -sn) * r * 0.35);
        arm('armR', -sn * aa * 1.0 - sway, 0, out - shift * 0.3, elb - Math.max(0, sn) * r * 0.35);
      }
      // wounded: free hand presses on the gut wound, a shot arm hangs
      if (gut > 0.05 && aim !== 2 && aim !== 3 && aim !== 5) arm('armL', -0.32, -1.25, 0.14, -1.85);
      for (const n of ['armL', 'armR']) if ((inj[n] || 0) > 0.3 && !(n === 'armR' && aim) && !(n === 'armL' && gut > 0.05)) arm(n, 0.08 + Math.sin(this.t * 2) * 0.03, 0, n === 'armL' ? -0.04 : 0.04, -0.12);
      if (this.kick && (aim === 1 || aim === 2)) { if (att('armR')) p.armR.rotation.x -= this.kick * 0.55; if (att('armL')) p.armL.rotation.x -= this.kick * 0.45; }
      if (fl && fl.arm && att(fl.arm)) p[fl.arm].rotation.z += (fl.arm === 'armL' ? 1 : -1) * flT * 0.9;
      // torso: lean into runs, counter-twist against the legs, lean into turns, flinch from hits
      const yaw = G.rotation.y, dyaw = U.angDiff(this.lastYaw === undefined ? yaw : this.lastYaw, yaw);
      this.lastYaw = yaw;
      this.turnLean = (this.turnLean || 0) + (U.clamp(-dyaw / Math.max(dt, 1e-3) * speed * 0.012, -0.22, 0.22) - (this.turnLean || 0)) * Math.min(1, dt * 6);
      // limp: the body dips and tilts over the bad leg while it carries weight
      const limpSide = limpL > limpR ? 1 : -1, limpAmt = Math.max(limpL, limpR) * mv;
      const onBad = Math.max(0, -limpSide * sn);
      const lean = (moving ? 0.03 + r * 0.2 : 0) * fwdK + cr * 0.35 + land * 0.25 - flT * (fl && fl.back ? 0.32 : -0.2) + gut * 0.3 + limpAmt * onBad * 0.12;
      const twist = moving && !aim ? -sn * (0.07 + r * 0.08) * mv : aim === 2 ? 0.22 : 0;
      const tilt = shift * 0.3 + this.turnLean + (fl ? flT * fl.side * 0.25 : 0) + (fem && moving ? sn * 0.03 * (1 - r) : 0) + limpSide * limpAmt * onBad * 0.16;
      const tq = this._tq || (this._tq = new THREE.Euler(0, 0, 0, 'YXZ'));
      if (att('torso')) {
        L(p.torso, 'x', lean); L(p.torso, 'y', twist); L(p.torso, 'z', tilt);
        p.torso.scale.set(1 + breathe * 0.6, 1, 1 + breathe);
      }
      // pelvis height: highest at mid-stance when walking, mid-flight when running
      const bobA = (0.018 + r * 0.035) * mv;
      const bob = bobA * Math.cos(this.phase * 2) * (1 - 2 * r) + (moving ? 0 : breathe * 0.3);
      const drop = sit ? 0.42 : cr * 0.42 + land * 0.12 + (moving ? 0.012 * mv : 0) + r * 0.03 + limpAmt * onBad * 0.07 + gut * 0.03 + (fl && fl.leg ? flT * 0.1 : 0);
      const sway = moving ? sn * (fem ? 0.022 : 0.012) * (1 - r) * mv : shift * 0.4;
      const ty = 0.95 + bob - drop;
      p.torso.position.set(sway, ty, 0);
      // shoulders and neck ride on the torso's rotation so lean / twist carry the arms and head
      tq.set(p.torso.rotation.x, p.torso.rotation.y, p.torso.rotation.z, 'YXZ');
      const v = this._tv || (this._tv = new THREE.Vector3());
      const put = (o, sx, sy, sz) => { v.set(sx, sy - 0.95, sz).applyEuler(tq); o.position.set(sway + v.x, ty + v.y, v.z); };
      if (att('armL')) put(p.armL, 0.235, 1.5, 0);
      if (att('armR')) put(p.armR, -0.235, 1.5, 0);
      if (att('head')) {
        put(p.head, 0, 1.58, 0);
        const hx = aim && aim < 3 ? -pt * 0.5 : aim === 4 ? 0.35 : aim === 6 ? -0.08 : -lean * 0.65;
        L(p.head, 'x', hx - (fl && fl.head ? flT * 0.6 : 0));
        L(p.head, 'y', idle ? this.glance || 0 : -twist * 0.8);
        L(p.head, 'z', -tilt * 0.5);
      }
      for (const n of ['legL', 'legR']) if (att(n)) { p[n].position.y = 0.95 - drop + bob * 0.2; p[n].position.x = (n === 'legL' ? 0.1 : -0.1) + sway; p[n].position.z = sit ? 0.05 : 0; }
    }
    // wounded on the ground: sitting propped on one arm, legs out, the other hand on the wound;
    // scoots backwards when moving and can still raise a pistol (aim 1)
    downedPose(dt, speed, aim, pitch, flT) {
      const p = this.parts, G = this.group;
      const att = (n) => p[n].parent === G;
      const L = (o, ax, v) => spring(o, ax, v, dt, 11);
      const inj = this.injury || {};
      const moving = speed > 0.05;
      if (moving) this.phase += dt * 5.5;
      const sn = Math.sin(this.phase), w = Math.sin(this.t * 2.6) * 0.06 + Math.sin(this.t * 6.1) * 0.02;
      for (const [n, side] of [['legL', 1], ['legR', -1]]) {
        if (!att(n)) continue;
        const bad = (inj[n] || 0) > 0.3;
        const push = moving && !bad ? Math.max(0, side * sn) : 0;
        L(p[n], 'x', -1.4 + push * 0.35 + (bad ? 0.1 : 0)); L(p[n], 'z', side * (0.12 + (bad ? 0.05 : 0)));
        L(p[n].userData.lower, 'x', (bad ? 0.1 : 0.35) + push * 1.1);
        if (p[n].userData.foot) L(p[n].userData.foot, 'x', bad ? 0.5 : 0.1);
        p[n].position.set(side * 0.1, 0.24, 0.05);
      }
      const lean = -0.42 + w * 0.4 - (flT || 0) * 0.3, tilt = w * 0.6 + (inj.legL ? -0.08 : inj.legR ? 0.08 : 0);
      if (att('torso')) { L(p.torso, 'x', lean); L(p.torso, 'y', 0); L(p.torso, 'z', tilt); }
      const ty = 0.24;
      p.torso.position.set(0, ty, 0);
      const tq = this._tq || (this._tq = new THREE.Euler(0, 0, 0, 'YXZ'));
      tq.set(p.torso.rotation.x, p.torso.rotation.y, p.torso.rotation.z, 'YXZ');
      const v = this._tv || (this._tv = new THREE.Vector3());
      const put = (o, sx, sy, sz) => { v.set(sx, sy - 0.95, sz).applyEuler(tq); o.position.set(v.x, ty + v.y, v.z); };
      const arm = (n, x, y, z, e) => { if (!att(n)) return; L(p[n], 'x', x); L(p[n], 'y', y); L(p[n], 'z', z); L(p[n].userData.lower, 'x', e); };
      if (att('armL')) put(p.armL, 0.235, 1.5, 0);
      if (att('armR')) put(p.armR, -0.235, 1.5, 0);
      // support arm behind, planted on the ground
      arm('armL', 0.75 + (moving ? sn * 0.25 : 0), 0, -0.35, -0.15);
      if (aim === 1 || aim === 2) arm('armR', -Math.PI / 2 - (pitch || 0) - lean, 0.12, 0, -0.05);
      else arm('armR', -0.55 + w, 1.2, -0.12, -1.8);            // hand pressed on the wound
      if (this.kick && att('armR')) p.armR.rotation.x -= this.kick * 0.5;
      if (att('head')) { put(p.head, 0, 1.58, 0); L(p.head, 'x', -lean * 0.8 - 0.1 + w); L(p.head, 'y', Math.sin(this.t * 0.9) * 0.3); L(p.head, 'z', -tilt * 0.4); }
    }
    // short procedural recoil from being hit (alive). part: which part was hit; dx,dz: shot direction
    flinch(part, dx, dz, force) {
      if (this.dead) return;
      const h = this.group.rotation.y, fx = Math.sin(h), fz = Math.cos(h);
      const back = dx * fx + dz * fz > 0;      // shot from the front pushes the chest back
      const side = dx * Math.cos(h) - dz * Math.sin(h) > 0 ? 1 : -1;
      const d = U.clamp(0.28 + (force || 20) / 300, 0.28, 0.55);
      this.fl = { t: d, d, f: U.clamp(0.6 + (force || 20) / 60, 0.6, 1.7), back, side, head: part === 'head', arm: part === 'armL' || part === 'armR' ? part : null, leg: part === 'legL' || part === 'legR' ? part : null };
    }
    // ----- death -----
    die(dirX, dirZ, force, part, point) {
      if (this.dead) return;
      this.dead = true;
      this.shadow.visible = false;
      this.poolTimer = 0.6;
      this.deadT = 0;
      if (this.parts.torso.parent !== this.group) return;
      this.rag = new Ragdoll(this);
      const f = force === undefined ? 2 : force;
      this.rag.push(dirX * f * 0.35, Math.min(1.5, f * 0.08), dirZ * f * 0.35, part, point, f);
    }
    launch(vx, vy, vz) {
      if (this.rag && !this.torsoGone) { this.rag.launch(vx, vy, vz); return; }
      this.air = { vx, vy, vz, spin: U.rand(4, 9) * (Math.random() < 0.5 ? -1 : 1) };
    }
    // a bullet or blow hitting a corpse
    shove(dx, dy, dz, part, point, f) { if (this.rag) this.rag.push(dx, dy, dz, part, point, f || 8); }
    updateDead(dt, groundY) {
      const g = this.group;
      this.deadT = (this.deadT || 0) + dt;
      if (this.rag && !this.torsoGone && this.parts.torso.parent === g) {
        this.rag.step(Math.min(dt, 0.05));
        this.rag.pose();
      } else if (this.air) {
        const a = this.air;
        a.vy -= 18 * dt;
        g.position.x += a.vx * dt; g.position.y += a.vy * dt; g.position.z += a.vz * dt;
        g.rotation.x += a.spin * dt;
        if (g.position.y <= groundY && a.vy < 0) { g.position.y = groundY; this.air = null; }
      }
      if (this.poolTimer > 0) {
        this.poolTimer -= dt;
        if (this.poolTimer <= 0 && this.parts.torso.parent === g) { const tp = new THREE.Vector3(); this.parts.torso.localToWorld(tp.set(0, 0.25, 0)); MC.gore.decal(tp.x, tp.z, U.rand(1.6, 2.6), true); }
      }
      this.shadow.visible = false;
    }
    // ----- dismemberment -----
    detach(name, vx, vy, vz, explodeIt) {
      const p = this.parts[name];
      if (!p || p.parent !== this.group) return false;
      const G = MC.gore;
      p.updateWorldMatrix(true, true);
      const wp = new THREE.Vector3(), wq = new THREE.Quaternion(), ws = new THREE.Vector3();
      p.matrixWorld.decompose(wp, wq, ws);
      this.group.remove(p);
      if (MC.game && MC.game.stats) MC.game.stats.limbs++;
      const stump = new THREE.Mesh(G.stumpGeo, G.stumpMat);
      stump.position.copy(p.userData.socket);
      stump.scale.setScalar(name === 'torso' ? 2 : 0.8);
      const bone = new THREE.Mesh(G.boneGeo, G.boneMat);
      bone.position.y = name === 'head' ? 0.05 : -0.04; stump.add(bone);
      this.group.add(stump);
      // ragged end on the severed part too
      const end = new THREE.Mesh(G.stumpGeo, G.stumpMat); end.scale.setScalar(0.75); end.userData.sharedGeo = true;
      const bone2 = new THREE.Mesh(G.boneGeo, G.boneMat); bone2.position.y = 0.05; bone2.userData.sharedGeo = true; end.add(bone2);
      p.add(end);
      const socket = p.userData.socket.clone();
      const grp = this.group;
      G.emitter((out) => (grp.parent ? grp.localToWorld(out.copy(socket)) : null), 0, name === 'head' ? 1 : 0.5, 0, 3.5, 70);
      G.burst(wp.x, wp.y, wp.z, vx * 0.1, 0.6, vz * 0.1, 55, 5.5, 1.5, 0);
      G.chunks(wp.x, wp.y, wp.z, 3, 3, vx * 0.04, vz * 0.04);
      if (name === 'armR') this.weaponMesh = null;
      if (explodeIt) {
        G.chunks(wp.x, wp.y, wp.z, name === 'head' ? 20 : 16, 7, vx * 0.05, vz * 0.05);
        G.burst(wp.x, wp.y, wp.z, vx * 0.05, 0.5, vz * 0.05, 140, 8, 2.4, 0);
        G.mist(wp.x, wp.y, wp.z);
        const wc = MC.map.rayCols(wp.x, wp.y, wp.z, vx / (Math.hypot(vx, vz) || 1), 0, vz / (Math.hypot(vx, vz) || 1), 4);
        if (wc) G.wallDecal(wp.x + (vx / (Math.hypot(vx, vz) || 1)) * wc.t, wp.y, wp.z + (vz / (Math.hypot(vx, vz) || 1)) * wc.t, wc.nx, wc.nz, 1.8);
        G.decal(wp.x + vx * 0.1, wp.z + vz * 0.1, 1.6);
        p.traverse((o) => o.geometry && o.geometry.dispose());
        if (name === 'torso') this.torsoGone = true;
        return true;
      }
      p.position.copy(wp); p.quaternion.copy(wq); p.scale.copy(ws);
      MC.scene.add(p);
      G.addGib(p, vx, vy, vz, U.rand(-10, 10), U.rand(-10, 10), U.rand(-10, 10), 1.2);
      return true;
    }
    explodeAll(dirX, dirZ, force) {
      const f = force || 10;
      for (const n of ['head', 'armL', 'armR', 'legL', 'legR']) this.detach(n, dirX * f * U.rand(0.5, 1.2) + U.rand(-5, 5), U.rand(5, 12), dirZ * f * U.rand(0.5, 1.2) + U.rand(-5, 5), Math.random() < 0.35);
      const tp = new THREE.Vector3(); this.parts.torso.getWorldPosition(tp);
      MC.gore.chunks(tp.x, tp.y + 0.3, tp.z, 22, 9, dirX, dirZ);
      MC.gore.burst(tp.x, tp.y + 0.3, tp.z, 0, 1, 0, 160, 9, 2.5, 0);
      MC.gore.decal(tp.x, tp.z, 3.5);
      this.detach('torso', dirX * f * 0.6 + U.rand(-3, 3), U.rand(4, 8), dirZ * f * 0.6 + U.rand(-3, 3), Math.random() < 0.5);
      this.torsoGone = true;
    }
    wound(part, point, force) {
      const p = this.parts[part];
      if (!p || p.parent !== this.group || (this.wounds || 0) > 14) return;
      this.wounds = (this.wounds || 0) + 1;
      const G = MC.gore;
      const w = new THREE.Mesh(G.woundGeo, G.woundMat);
      w.userData.sharedGeo = true;
      const lp = p.worldToLocal(point.clone());
      w.position.copy(lp);
      w.scale.set(1, 1, 0.5).multiplyScalar(U.clamp(0.03 + force / 2500, 0.03, 0.08));
      p.add(w);
      if (force > 20) G.emitter((out) => (w.parent && this.group.parent ? w.getWorldPosition(out) : null), 0, -0.3, 0, 1.2 + force / 80, 18);
    }
    hasPart(n) { const p = this.parts[n]; return p && p.parent === this.group; }
    dispose() {
      if (this.group.parent) this.group.parent.remove(this.group);
      this.group.traverse((o) => { if (o.geometry && o.geometry !== Char.shadowGeo && o.geometry !== MC.gore.stumpGeo && !o.userData.sharedGeo) o.geometry.dispose(); });
    }
  }
  Char.applyDefaults = function (o) {
    o.female = o.female !== undefined ? o.female : (!o.cop && Math.random() < 0.42);
    o.skin = o.skin || U.pick(SKIN);
    o.top = o.shirt || o.top || U.pick(SHIRT);
    o.pants = o.pants || U.pick(PANTS);
    o.hair = o.hair || U.pick(HAIR);
    o.eyes = o.eyes || U.pick(EYES);
    o.shoes = o.shoes || U.pick([0x111111, 0x3a2a1a, 0xf2f2f2, 0xf2f2f2, 0x8a1a1a, 0x2a4a8a, 0x6b6b6b]);
    if (!o.stripe) o.stripe = U.pick([0x111111, 0xe63946, 0x1d7cf2, 0xffc43d, 0xf2f2f2]);
    o.hairStyle = o.hairStyle || (o.bald ? 'bald' : o.female ? U.pick(['long', 'long', 'bun', 'braids', 'afro', 'ponytail', 'curly', 'short']) : U.pick(HAIRSTYLES));
    if (o.beard === undefined && o.facial === undefined) { o.facial = !o.female && Math.random() < 0.45 ? U.pick(['beard', 'stubble', 'goatee', 'mustache', 'stubble']) : null; }
    if (!o.topStyle) {
      if (o.cop) o.topStyle = 'button';
      else { o.topStyle = U.pick(TOPS); if (o.topStyle === 'jacket') { o.topStyle = U.pick(['tee', 'button', 'hoodie']); if (o.jacket === undefined) o.jacket = U.pick([0x2a2a2e, 0x4a3020, 0x1d3557, 0x6b705c, 0x9a1f2f, 0x3a3a3a]); } }
    }
    if (o.jacket === undefined) o.jacket = null;
    if (o.topStyle === 'tee' && o.print === undefined && Math.random() < 0.45) o.print = U.pick([0xffffff, 0x111111, 0xe63946, 0xffc43d, 0x4cc9f0]);
    if (!o.cop && o.shorts === undefined) o.shorts = o.topStyle !== 'suit' && Math.random() < 0.14;
    if (!o.cop && !o.hat && o.hat !== null && Math.random() < 0.16) { o.hat = U.pick(['cap', 'cap', 'capback', 'beanie', 'bucket']); o.capCol = U.pick([0x111111, 0xc1121f, 0x1d3557, 0xf2f2f2, 0x2a9d8f, 0xd4a017]); }
    if (o.glasses === undefined) o.glasses = Math.random() < 0.12 ? U.pick(['shades', 'shades', 'clear']) : null;
    if (o.chain === undefined) o.chain = !o.cop && Math.random() < 0.12;
    if (o.watch === undefined) o.watch = Math.random() < 0.3;
    if (o.earring === undefined) o.earring = Math.random() < 0.12;
    if (o.shoeStyle === undefined) o.shoeStyle = o.topStyle === 'suit' || o.cop ? 'dress' : Math.random() < 0.12 ? 'boots' : 'sneaker';
    if (o.backpack === undefined) o.backpack = !o.cop && Math.random() < 0.08 ? U.pick([0x222222, 0x1d3557, 0x9a1f2f, 0x4e5b31]) : null;
    if (o.topStyle === 'suit' && !o.jacket) o.jacket = U.pick([0x1b1b20, 0x2b3a55, 0x3a3a3a]);
    return o;
  };
  MC.Char = Char;

  // ray vs character part meshes (bounding boxes per mesh). returns {t, part, point} or null
  const ray = new THREE.Ray(), inv = new THREE.Matrix4(), hitP = new THREE.Vector3(), box = new THREE.Box3();
  MC.rayChar = function (ch, origin, dir, maxT) {
    let best = null;
    ch.group.updateMatrixWorld();
    for (const name in ch.parts) {
      const p = ch.parts[name];
      if (p.parent !== ch.group) continue;
      p.traverse((mesh) => {
        if (!mesh.isMesh || !mesh.userData.part) return;
        inv.copy(mesh.matrixWorld).invert();
        ray.origin.copy(origin); ray.direction.copy(dir);
        ray.applyMatrix4(inv);
        box.copy(mesh.geometry.boundingBox).expandByScalar(0.015);
        if (ray.intersectBox(box, hitP)) {
          hitP.applyMatrix4(mesh.matrixWorld);
          const t = hitP.distanceTo(origin);
          if (t < maxT && (!best || t < best.t)) best = { t, part: name, point: hitP.clone() };
        }
      });
    }
    return best;
  };

  // ------------------------------------------------------------------ guns
  const gunCache = {};
  MC.makeGunMesh = function (kind) {
    if (!gunMat) gunMat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: 0x666666 });
    if (!gunCache[kind]) {
      const g = new Merge();
      const blk = 0x1b1c1f, dk = 0x2c2e33, st = 0x55585e, wood = 0x7a4a26, wood2 = 0x5e381c, od = 0x3d4a2a;
      const R = Math.PI / 2;
      // side-profile pieces: points are (z, y) in metres, extruded across the gun's width with soft bevels
      const prof = (pts, w, col, x, holes, bev) => {
        const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < pts.length; k++) sh.lineTo(pts[k][0], pts[k][1]);
        if (holes) for (const hp of holes) { const h = new THREE.Path(); h.moveTo(hp[0][0], hp[0][1]); for (let k = 1; k < hp.length; k++) h.lineTo(hp[k][0], hp[k][1]); sh.holes.push(h); }
        const b = bev === undefined ? Math.min(0.004, w * 0.18) : bev;
        const geo = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.002, w - b * 2), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 4 });
        g.add(geo, col, U.mat4((x || 0) + w / 2 - b, 0, 0, 0, -R, 0)); geo.dispose();
      };
      const curve = (z0, y0, z1, y1, zc, yc, n) => { const o = []; for (let k = 0; k <= n; k++) { const t = k / n, a = (1 - t) * (1 - t), b2 = 2 * (1 - t) * t, c = t * t; o.push([a * z0 + b2 * zc + c * z1, a * y0 + b2 * yc + c * y1]); } return o; };
      const guard = (z0, z1, y0, y1, w, col) => prof([[z0, y0], [z1, y0], [z1 - 0.008, y1], [z0 + 0.004, y1 + 0.004]], w, col, 0, [[[z0 + 0.007, y0 - 0.006], [z1 - 0.01, y0 - 0.006], [z1 - 0.014, y1 + 0.007], [z0 + 0.009, y1 + 0.009]]], 0.0015);
      const rail = (z0, z1, y, w) => { g.box(w, 0.008, z1 - z0, blk, 0, y, (z0 + z1) / 2); for (let z = z0 + 0.008; z < z1; z += 0.016) g.box(w + 0.004, 0.006, 0.007, blk, 0, y + 0.006, z); };
      switch (kind) {
        case 'pistol': // polymer striker pistol
          prof([[-0.052, 0.01], [0.14, 0.01], [0.15, 0.02], [0.146, 0.046], [-0.044, 0.046], [-0.052, 0.036]], 0.03, dk, 0);                  // slide
          for (let k = 0; k < 6; k++) g.box(0.032, 0.026, 0.0035, blk, 0, 0.03, -0.04 + k * 0.008);                                           // rear serrations
          g.box(0.031, 0.012, 0.03, 0x15161a, 0, 0.036, 0.075);                                                                                 // ejection port
          prof([[-0.048, -0.014], [0.134, -0.014], [0.134, 0.011], [-0.048, 0.011]], 0.027, blk, 0);                                           // frame
          rail(0.075, 0.125, -0.02, 0.024);
          prof([[-0.046, -0.012], [0.002, -0.012], [-0.012, -0.06], [-0.018, -0.118], [-0.064, -0.122], [-0.066, -0.104], [-0.056, -0.05], [-0.052, -0.02]], 0.03, blk, 0);  // grip
          prof([[-0.012, -0.04], [-0.018, -0.114], [-0.058, -0.116], [-0.054, -0.05]], 0.032, 0x26272b, 0, null, 0.001);                     // stippled panel
          guard(0.0, 0.07, -0.014, -0.05, 0.012, blk);
          g.box(0.006, 0.026, 0.008, st, 0, -0.028, 0.027, -0.25, 0, 0);                                                                      // trigger
          g.cyl(0.0075, 0.0075, 0.012, 0x050505, 0, 0.03, 0.148, R, 0, 0, 10);                                                                // bore
          g.box(0.008, 0.009, 0.007, blk, 0, 0.051, 0.136); g.box(0.022, 0.009, 0.008, blk, 0, 0.051, -0.036);                               // sights
          g.sphere(0.0018, 0.0018, 0.0018, 0xffffff, 0, 0.056, 0.136);
          g.box(0.028, 0.012, 0.03, 0x2a2b30, 0, -0.123, -0.042);                                                                             // mag base
          break;
        case 'revolver':
          g.cyl(0.012, 0.012, 0.19, st, 0, 0.034, 0.145, R, 0, 0, 14);                                                                         // barrel
          prof([[0.05, 0.04], [0.24, 0.04], [0.24, 0.052], [0.05, 0.052]], 0.016, st, 0);                                                      // vent rib
          prof([[0.05, 0.026], [0.235, 0.026], [0.235, 0.008], [0.08, 0.004], [0.05, 0.008]], 0.018, st, 0);                                    // ejector lug
          g.cyl(0.031, 0.031, 0.052, 0x6a6d73, 0, 0.022, 0.024, R, 0, 0, 16);                                                                 // cylinder
          for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; g.cyl(0.006, 0.006, 0.053, 0x3a3c40, Math.cos(a) * 0.031, 0.022 + Math.sin(a) * 0.031, 0.024, R, 0, 0, 6); }
          prof([[-0.06, 0.05], [0.055, 0.05], [0.055, -0.006], [0.02, -0.012], [-0.03, -0.02], [-0.06, 0.0]], 0.026, st, 0, [[[-0.004, 0.046], [0.052, 0.046], [0.052, 0.0], [-0.004, -0.004]]]);  // frame w/ cylinder window
          prof([[-0.045, 0.006], [-0.012, -0.012], [-0.03, -0.06], [-0.05, -0.115], [-0.088, -0.112], [-0.09, -0.09], [-0.074, -0.03], [-0.066, 0.004]], 0.03, wood, 0);  // grip
          for (let k = 0; k < 4; k++) g.box(0.032, 0.002, 0.02, wood2, 0, -0.03 - k * 0.02, -0.05 - k * 0.006, 0.35, 0, 0);
          guard(-0.015, 0.035, -0.01, -0.045, 0.01, st);
          g.box(0.005, 0.022, 0.006, st, 0, -0.024, 0.012, -0.3, 0, 0);
          prof([[-0.07, 0.045], [-0.058, 0.07], [-0.05, 0.066], [-0.054, 0.045]], 0.008, st, 0);                                               // hammer
          g.box(0.005, 0.014, 0.008, st, 0, 0.058, 0.232);
          break;
        case 'taser':
          g.box(0.034, 0.05, 0.14, 0xffd60a, 0, 0.02, 0.04); g.box(0.036, 0.03, 0.04, 0x111111, 0, 0.03, 0.12);
          g.box(0.03, 0.1, 0.04, 0x111111, 0, -0.05, -0.01, 0.2, 0, 0); g.box(0.006, 0.03, 0.03, 0x111111, 0, -0.01, 0.04);
          break;
        case 'bat':
          g.cyl(0.018, 0.02, 0.06, 0x111111, 0, 0, 0.0, R, 0, 0, 10);
          g.cyl(0.016, 0.045, 0.62, 0xc89a5a, 0, 0, 0.34, R, 0, 0, 12);
          g.sphere(0.045, 0.045, 0.03, 0xc89a5a, 0, 0, 0.65);
          g.cyl(0.024, 0.024, 0.012, 0x111111, 0, 0, -0.035, R, 0, 0, 10);
          break;
        case 'carbine': // AR-style carbine
          prof([[-0.14, -0.012], [0.16, -0.012], [0.16, 0.034], [-0.14, 0.034]], 0.044, 0x2a2c30, 0);                                         // lower+upper
          prof([[-0.12, 0.034], [0.15, 0.034], [0.15, 0.044], [-0.12, 0.044]], 0.03, blk, 0);
          rail(-0.11, 0.42, 0.046, 0.022);
          g.cyl(0.026, 0.026, 0.26, 0x2a2c30, 0, 0.012, 0.29, R, 0, 0, 12);                                                                    // handguard
          for (let k = 0; k < 7; k++) g.box(0.054, 0.008, 0.016, blk, 0, 0.012, 0.18 + k * 0.035);
          g.cyl(0.01, 0.01, 0.2, blk, 0, 0.012, 0.52, R, 0, 0, 10); g.cyl(0.016, 0.016, 0.05, blk, 0, 0.012, 0.63, R, 0, 0, 8);               // barrel + brake
          for (let k = 0; k < 3; k++) g.box(0.034, 0.004, 0.006, 0x050505, 0, 0.012, 0.615 + k * 0.012);
          prof([[0.4, 0.04], [0.42, 0.04], [0.43, 0.09], [0.412, 0.09]], 0.012, blk, 0);                                                      // front sight post
          prof([[0.03, -0.012], [0.09, -0.012], [0.1, -0.08], [0.11, -0.16], [0.06, -0.165], [0.05, -0.085], [0.035, -0.012]], 0.03, blk, 0); // curved mag
          prof([[-0.06, -0.012], [-0.02, -0.012], [-0.04, -0.06], [-0.05, -0.1], [-0.085, -0.1], [-0.08, -0.06]], 0.03, blk, 0);             // grip
          guard(-0.02, 0.03, -0.012, -0.042, 0.012, blk);
          g.cyl(0.016, 0.016, 0.2, blk, 0, 0.012, -0.22, R, 0, 0, 10);                                                                         // buffer tube
          prof([[-0.36, -0.06], [-0.22, -0.02], [-0.2, 0.03], [-0.36, 0.034]], 0.04, 0x2a2c30, 0);                                             // stock
          g.box(0.034, 0.04, 0.06, 0x111111, 0, 0.078, 0.08); g.cyl(0.018, 0.018, 0.008, 0x0a3a2a, 0, 0.08, 0.112, R, 0, 0, 10);              // optic
          g.box(0.004, 0.004, 0.003, 0xff2020, 0, 0.08, 0.05);
          break;
        case 'smg': // compact 9mm SMG
          prof([[-0.1, -0.01], [0.17, -0.01], [0.18, 0.0], [0.18, 0.04], [-0.1, 0.044]], 0.042, dk, 0);                                       // receiver
          g.cyl(0.022, 0.022, 0.14, blk, 0, 0.016, 0.25, R, 0, 0, 12);                                                                         // suppressor
          g.cyl(0.023, 0.023, 0.01, st, 0, 0.016, 0.322, R, 0, 0, 12);
          prof([[0.06, -0.01], [0.1, -0.01], [0.115, -0.1], [0.14, -0.17], [0.1, -0.18], [0.075, -0.1]], 0.026, blk, 0);                     // curved mag
          prof([[-0.04, -0.01], [0.0, -0.01], [-0.02, -0.055], [-0.025, -0.095], [-0.06, -0.098], [-0.058, -0.05]], 0.03, blk, 0);           // grip
          guard(0.0, 0.05, -0.01, -0.04, 0.012, blk);
          prof([[0.11, -0.01], [0.16, -0.01], [0.158, -0.05], [0.13, -0.055]], 0.034, blk, 0);                                                // fore grip stub
          g.box(0.006, 0.006, 0.2, st, 0.018, 0.02, -0.19); g.box(0.006, 0.006, 0.2, st, -0.018, 0.02, -0.19);                             // stock struts
          prof([[-0.3, -0.02], [-0.28, -0.02], [-0.28, 0.05], [-0.3, 0.05]], 0.05, blk, 0);
          rail(-0.06, 0.12, 0.046, 0.02);
          break;
        case 'shotgun': // pump action
          g.cyl(0.017, 0.017, 0.6, st, 0, 0.022, 0.34, R, 0, 0, 14);                                                                           // barrel
          g.cyl(0.015, 0.015, 0.48, dk, 0, -0.012, 0.3, R, 0, 0, 12);                                                                          // mag tube
          g.cyl(0.0185, 0.0185, 0.004, 0x050505, 0, 0.022, 0.641, R, 0, 0, 12);
          prof([[0.22, -0.036], [0.37, -0.036], [0.38, -0.022], [0.38, 0.012], [0.22, 0.012], [0.21, -0.022]], 0.05, wood, 0);              // pump
          for (let k = 0; k < 6; k++) g.box(0.052, 0.004, 0.006, wood2, 0, -0.03, 0.24 + k * 0.024);
          prof([[-0.08, -0.03], [0.1, -0.03], [0.1, 0.044], [-0.06, 0.044], [-0.08, 0.03]], 0.046, dk, 0);                                  // receiver
          g.box(0.047, 0.016, 0.05, 0x111111, 0, 0.012, 0.03);                                                                                 // ejection port
          guard(-0.02, 0.045, -0.03, -0.062, 0.012, dk);
          prof(curve(-0.08, -0.02, -0.4, -0.08, -0.15, -0.1, 6).concat([[-0.4, 0.01], [-0.3, 0.02], [-0.08, 0.035]]), 0.042, wood, 0);    // stock w/ grip curve
          g.box(0.044, 0.094, 0.018, 0x111111, 0, -0.035, -0.405, -0.1, 0, 0);                                                                // recoil pad
          g.sphere(0.004, 0.004, 0.004, 0xd8d8d8, 0, 0.042, 0.635);                                                                            // bead
          break;
        case 'rifle': // AK pattern
          prof([[-0.12, -0.02], [0.16, -0.02], [0.16, 0.03], [-0.1, 0.04], [-0.12, 0.03]], 0.046, dk, 0);                                     // receiver
          prof(curve(-0.1, 0.04, 0.16, 0.03, 0.03, 0.06, 6).concat([[0.16, 0.026], [-0.1, 0.034]]), 0.044, st, 0);                         // dust cover
          prof([[0.16, -0.022], [0.36, -0.016], [0.37, 0.0], [0.37, 0.03], [0.16, 0.03]], 0.05, wood, 0);                                    // lower handguard
          prof([[0.17, 0.035], [0.34, 0.035], [0.34, 0.055], [0.17, 0.052]], 0.034, wood2, 0);                                                // upper handguard / gas tube
          g.cyl(0.011, 0.011, 0.26, blk, 0, 0.012, 0.5, R, 0, 0, 10);
          prof([[0.58, 0.0], [0.62, 0.0], [0.62, 0.025], [0.6, 0.06], [0.592, 0.06], [0.592, 0.02], [0.58, 0.02]], 0.014, blk, 0);           // front sight block
          g.cyl(0.016, 0.014, 0.05, blk, 0, 0.012, 0.65, R, 0, 0, 10);                                                                         // muzzle
          prof(curve(0.05, -0.02, 0.15, -0.2, 0.06, -0.13, 8).concat(curve(0.19, -0.19, 0.1, -0.02, 0.11, -0.11, 8)), 0.03, 0x3a2416, 0);  // banana mag
          prof([[-0.05, -0.02], [-0.015, -0.02], [-0.035, -0.07], [-0.045, -0.11], [-0.08, -0.108], [-0.07, -0.06]], 0.032, wood2, 0);      // grip
          guard(-0.015, 0.04, -0.02, -0.05, 0.012, blk);
          prof([[-0.12, -0.02], [-0.12, 0.03], [-0.4, 0.0], [-0.42, -0.02], [-0.42, -0.09], [-0.4, -0.1]], 0.042, wood, 0);                // stock
          g.box(0.044, 0.1, 0.014, 0x1a1a1a, 0, -0.05, -0.425, 0, 0, 0);
          prof([[0.0, 0.04], [0.06, 0.04], [0.06, 0.058], [0.0, 0.05]], 0.02, blk, 0);                                                       // rear sight
          break;
        case 'sniper':
          g.cyl(0.014, 0.011, 0.6, dk, 0, 0.0, 0.6, R, 0, 0, 10);
          g.cyl(0.022, 0.022, 0.05, blk, 0, 0.0, 0.9, R, 0, 0, 10);        // muzzle brake
          g.box(0.06, 0.07, 0.42, 0x4a5a3a, 0, -0.01, 0.14);               // chassis
          g.box(0.05, 0.06, 0.18, dk, 0, 0.02, 0.0);
          g.cyl(0.024, 0.024, 0.3, blk, 0, 0.085, 0.06, R, 0, 0, 12);      // scope
          g.cyl(0.033, 0.024, 0.07, blk, 0, 0.085, 0.24, R, 0, 0, 12);
          g.cyl(0.024, 0.03, 0.06, blk, 0, 0.085, -0.11, R, 0, 0, 12);
          g.box(0.012, 0.04, 0.012, blk, 0, 0.055, 0.12); g.box(0.012, 0.04, 0.012, blk, 0, 0.055, -0.0);
          g.cyl(0.006, 0.006, 0.05, st, 0.04, 0.03, -0.02, 0, 0, R, 6); g.sphere(0.012, 0.012, 0.012, st, 0.065, 0.03, -0.02);
          prof([[-0.06, -0.04], [-0.02, -0.04], [-0.05, -0.12], [-0.09, -0.13], [-0.1, -0.06]], 0.04, 0x4a5a3a, 0);
          prof([[-0.1, -0.06], [-0.1, 0.03], [-0.44, 0.04], [-0.45, -0.1], [-0.3, -0.06], [-0.2, -0.1], [-0.13, -0.1]], 0.048, 0x4a5a3a, 0);
          g.box(0.044, 0.04, 0.12, 0x3a4a2a, 0, 0.03, -0.27);
          g.cyl(0.006, 0.006, 0.2, blk, 0.02, -0.11, 0.4, 0.4, 0, 0, 6); g.cyl(0.006, 0.006, 0.2, blk, -0.02, -0.11, 0.4, 0.4, 0, 0, 6);
          break;
        case 'rpg':
          g.cyl(0.05, 0.05, 1.0, od, 0, 0.0, 0.05, R, 0, 0, 12);
          g.cyl(0.065, 0.05, 0.18, 0x2a3320, 0, 0.0, -0.5, R, 0, 0, 12);
          g.cyl(0.03, 0.05, 0.12, 0x5a6a3a, 0, 0.0, 0.62, R, 0, 0, 12);
          g.sphere(0.06, 0.06, 0.1, 0x5a6a3a, 0, 0.0, 0.75);
          g.cyl(0.0, 0.035, 0.12, 0x5a6a3a, 0, 0.0, 0.88, R, 0, 0, 10);
          g.box(0.03, 0.12, 0.04, blk, 0, -0.1, 0.1, 0.2, 0, 0); g.box(0.03, 0.1, 0.04, blk, 0, -0.09, -0.12, 0.2, 0, 0);
          g.box(0.02, 0.06, 0.04, blk, 0.05, 0.06, 0.15);
          break;
        case 'machete': {
          g.cyl(0.018, 0.016, 0.14, 0x2a1a10, 0, 0, 0.05, R, 0, 0, 8);
          g.box(0.05, 0.014, 0.014, 0x4a4a4a, 0, 0, 0.125);
          const sh = new THREE.Shape();
          sh.moveTo(0, -0.02); sh.lineTo(0.5, -0.03); sh.quadraticCurveTo(0.6, 0.0, 0.55, 0.05); sh.lineTo(0, 0.025); sh.lineTo(0, -0.02);
          const eg = new THREE.ExtrudeGeometry(sh, { depth: 0.004, bevelEnabled: false });
          g.add(eg, 0xc9ced4, U.mat4(0, 0, 0.13, 0, -R, 0)); eg.dispose();
          break;
        }
        case 'grenade':
          g.sphere(0.042, 0.052, 0.042, od, 0, 0, 0);
          g.box(0.02, 0.06, 0.012, st, 0.03, 0.03, 0);
          g.cyl(0.014, 0.014, 0.02, st, 0, 0.055, 0);
          g.add(new THREE.TorusGeometry(0.014, 0.003, 6, 12), 0xd0d0d0, U.mat4(-0.02, 0.06, 0, 0, R, 0));
          break;
        default: return null;
      }
      gunCache[kind] = g.geometry();
    }
    const m = new THREE.Mesh(gunCache[kind], gunMat);
    m.userData.sharedGeo = true;
    m.castShadow = true;
    return m;
  };
})();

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
    if (st === 'tee' && o.print) g.box(0.13, 0.11, 0.01, o.print, 0, 0.42, 0.122);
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
    if (f) { g.sphere(0.072, 0.066, 0.062, o.jacket ? top : top, 0.066, 0.42, 0.075); g.sphere(0.072, 0.066, 0.062, top, -0.066, 0.42, 0.075); }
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
      g.box(0.042, 0.009, 0.012, D(hair, 1.1), x * 0.04, 0.244, 0.104, 0, 0, x * -0.12);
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
      g.add(geo, col, U.mat4(0, 0.2 + (yo || 0), 0, -0.25, 0, 0, sc || 1, 1.05, 1.05)); geo.dispose();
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
    if (o.bandana) { g.cyl(0.112, 0.112, 0.05, o.bandana, 0, 0.26, 0.0, -0.2, 0, 0, 18); g.box(0.03, 0.06, 0.02, o.bandana, 0, 0.24, -0.12, 0.4, 0, 0); }
    return g;
  }
  function shortSleeve(st) { return st === 'tee' || st === 'polo' || st === 'tank'; }
  function buildUpperArm(o) {
    const g = new Merge();
    const st = o.topStyle, sl = o.jacket || o.top;
    const bulk = st === 'puffer' && !o.jacket ? 0.018 : 0;
    g.sphere(0.07 + bulk, 0.072 + bulk, 0.07 + bulk, st === 'tank' && !o.jacket ? o.skin : sl, 0, -0.01, 0);
    if (shortSleeve(st) && !o.jacket) {
      if (st !== 'tank') { g.cyl(0.064, 0.06, 0.15, sl, 0, -0.07, 0, 0, 0, 0, 14); g.cyl(0.062, 0.062, 0.015, D(sl, 0.82), 0, -0.145, 0, 0, 0, 0, 14); }
      g.cyl(0.054, 0.046, 0.3, o.skin, 0, -0.15, 0, 0, 0, 0, 14);
    } else {
      g.cyl(0.06 + bulk, 0.05 + bulk, 0.3, sl, 0, -0.15, 0, 0, 0, 0, 14);
      if (st === 'tracksuit' && !o.jacket) g.box(0.01, 0.3, 0.02, 0xf2f2f2, 0.058, -0.15, 0);
    }
    return g;
  }
  function buildForearm(o) {
    const g = new Merge();
    const st = o.topStyle;
    const long = !shortSleeve(st) || o.jacket || o.cop;
    const sc = o.jacket || o.top, skin = o.skin, hand = o.gloves || skin;
    const bulk = st === 'puffer' && !o.jacket ? 0.014 : 0;
    g.sphere(0.047 + bulk, 0.047 + bulk, 0.047 + bulk, long ? sc : skin, 0, 0, 0);
    g.cyl(0.046 + bulk, 0.037 + bulk, 0.25, long ? sc : skin, 0, -0.125, 0, 0, 0, 0, 14);
    if (long) { g.cyl(0.042 + bulk, 0.042 + bulk, 0.035, D(sc, 0.85), 0, -0.235, 0, 0, 0, 0, 14); g.cyl(0.032, 0.03, 0.03, skin, 0, -0.26, 0, 0, 0, 0, 12); }
    if (o.watch && !long) { g.cyl(0.038, 0.038, 0.022, 0x222222, 0, -0.235, 0, 0, 0, 0, 12); g.box(0.03, 0.026, 0.012, 0xc0c0c0, 0, -0.235, 0.036); }
    // hand: palm, knuckles, four fingers (slightly curled), thumb
    g.sphere(0.038, 0.046, 0.02, hand, 0, -0.295, 0.004);
    for (let k = 0; k < 4; k++) {
      const x = -0.024 + k * 0.016, len = k === 0 || k === 3 ? 0.045 : 0.055;
      g.sphere(0.009, 0.009, 0.009, D(hand, 0.95), x, -0.336, 0.008);
      g.cyl(0.0085, 0.0075, len, hand, x, -0.336 - len / 2 + 0.004, 0.016, -0.35, 0, 0, 6);
    }
    g.cyl(0.01, 0.008, 0.045, hand, 0.032, -0.3, 0.02, -0.4, 0, 0.7, 6);
    return g;
  }
  function buildThigh(o) {
    const g = new Merge();
    const legCol = o.shorts ? o.skin : o.pants;
    g.sphere(0.09, 0.082, 0.092, o.pants, 0, -0.02, 0);
    g.lathe([[0.001, 0.0], [0.086, 0.0], [0.088, -0.12], [0.078, -0.3], [0.066, -0.45], [0.001, -0.45]], legCol, 1, 1.05, 0, 0, 0, 16);
    if (o.shorts) { g.cyl(0.095, 0.085, 0.25, o.pants, 0, -0.11, 0, 0, 0, 0, 16); g.cyl(0.087, 0.087, 0.012, D(o.pants, 0.8), 0, -0.235, 0, 0, 0, 0, 16); }
    else { g.box(0.006, 0.42, 0.012, D(o.pants, 0.78), 0.085, -0.22, 0); if (o.cargo) g.box(0.03, 0.1, 0.08, D(o.pants, 0.9), 0.09, -0.24, 0); }
    return g;
  }
  function buildShin(o) {
    const g = new Merge();
    const legCol = o.shorts ? o.skin : o.pants, sh = o.shoes, sole = o.sole || 0xeeeeee;
    g.sphere(0.066, 0.066, 0.066, legCol, 0, 0, 0);
    g.lathe([[0.001, 0.0], [0.064, 0.0], [0.066, -0.1], [0.056, -0.25], [0.044, -0.41], [0.001, -0.41]], legCol, 1, 1.05, 0, 0, 0, 16);
    if (!o.shorts) g.cyl(0.052, 0.056, 0.04, D(o.pants, 0.85), 0, -0.39, 0, 0, 0, 0, 14);
    const boots = o.shoeStyle === 'boots', dress = o.shoeStyle === 'dress';
    // shoe: rounded upper, toe cap, laces, heel tab, side stripe, chunky sole
    g.sphere(0.058, boots ? 0.07 : 0.05, 0.12, sh, 0, -0.45, 0.04);
    g.sphere(0.054, 0.04, 0.06, D(sh, 0.92), 0, -0.462, 0.12);
    if (boots) g.cyl(0.058, 0.06, 0.12, sh, 0, -0.41, 0, 0, 0, 0, 14);
    if (!dress && !boots) {
      for (let k = 0; k < 4; k++) g.box(0.05, 0.006, 0.012, 0xf4f4f4, 0, -0.415 - k * 0.006, 0.03 + k * 0.022, -0.5, 0, 0);
      for (const s of [-1, 1]) g.box(0.006, 0.02, 0.1, o.stripe || D(sh, 0.6), s * 0.057, -0.455, 0.05, 0, 0, 0);
      g.box(0.03, 0.05, 0.015, D(sh, 0.8), 0, -0.42, -0.08, 0.2, 0, 0);
    }
    g.box(0.11, dress ? 0.016 : 0.03, 0.26, dress ? 0x111111 : sole, 0, -0.49, 0.045);
    g.sphere(0.055, 0.016, 0.06, dress ? 0x111111 : sole, 0, -0.49, 0.16);
    return g;
  }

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
    // aim: 0 none, 1 pistol, 2 rifle, 3 hands up, 4 phone/selfie, 5 sitting (driving / fishing)
    animate(dt, speed, aim, pitch) {
      if (this.dead) return;
      const p = this.parts, G = this.group;
      const moving = speed > 0.2;
      const run = speed > 4.5;
      this.phase += dt * (moving ? 2.4 + speed * 1.1 : 0);
      this.t = (this.t || Math.random() * 10) + dt;
      this.crouch = (this.crouch || 0) + (((this.crouchTarget || 0) - (this.crouch || 0)) * Math.min(1, dt * 10));
      const cr = this.crouch;
      const amp = moving ? Math.min(0.95, 0.3 + speed * 0.09) * (1 - cr * 0.4) : 0;
      const sn = Math.sin(this.phase), sw = sn * amp;
      const k = Math.min(1, dt * 14);
      const L = (o, ax, v) => { o.rotation[ax] += (v - o.rotation[ax]) * k; };
      const att = (n) => p[n].parent === G;
      // idle: breathing, weight shift, occasional glance
      const idle = !moving && !aim;
      const breathe = Math.sin(this.t * 1.7) * 0.012;
      const shift = idle ? Math.sin(this.t * 0.45) * 0.05 : 0;
      if (idle && (this.glanceT = (this.glanceT || 0) - dt) < 0) { this.glanceT = U.rand(2.5, 6); this.glance = Math.random() < 0.55 ? U.rand(-0.7, 0.7) : 0; }
      const sit = aim === 5;
      const crouchHip = sit ? -1.45 : -1.15 * cr, crouchKnee = sit ? 1.45 : 1.9 * cr;
      if (att('legL')) { L(p.legL, 'x', sw + crouchHip); L(p.legL, 'z', shift * 0.5); L(p.legL.userData.lower, 'x', (moving ? Math.max(0, -sn) * amp * 1.3 + 0.05 : 0.02 + Math.max(0, shift) * 0.4) + crouchKnee); }
      if (att('legR')) { L(p.legR, 'x', -sw + crouchHip); L(p.legR, 'z', shift * 0.5); L(p.legR.userData.lower, 'x', (moving ? Math.max(0, sn) * amp * 1.3 + 0.05 : 0.02 + Math.max(0, -shift) * 0.4) + crouchKnee); }
      const pt = pitch || 0;
      const arm = (n, x, y, z, elbow) => { if (!att(n)) return; L(p[n], 'x', x); L(p[n], 'y', y); L(p[n], 'z', z); L(p[n].userData.lower, 'x', elbow); };
      if (aim === 3) {
        arm('armL', -2.7, 0, -0.35, -0.5); arm('armR', -2.7, 0, 0.35, -0.5);
      } else if (aim === 2) {
        arm('armR', -Math.PI / 2 - pt + 0.05, 0.05, 0, -0.1);
        arm('armL', -Math.PI / 2 - pt + 0.35, -0.55, 0, -0.55);
      } else if (aim === 1) {
        arm('armR', -Math.PI / 2 - pt, 0.08, 0, 0);
        arm('armL', -Math.PI / 2 - pt + 0.15, -0.5, 0, -0.35);
      } else if (aim === 4) {
        arm('armR', -0.9, 0.35, 0.1, -1.6); arm('armL', -sw * 0.6, 0, -0.08, -0.15);
      } else if (aim === 6) { // selfie: phone arm stretched out toward the camera
        arm('armR', -1.2, 0, 0.5, -0.1); arm('armL', -sw * 0.6, 0, -0.12, -0.2);
      } else if (aim === 5) {
        arm('armR', -0.9, 0.1, 0.1, -0.6); arm('armL', -0.9, -0.1, -0.1, -0.6);
      } else {
        const sway = idle ? Math.sin(this.t * 1.7) * 0.03 : 0;
        arm('armL', -sw * 0.9 + sway, 0, -0.1 - shift * 0.3, moving ? -0.25 - (run ? 0.9 : 0) : -0.12);
        arm('armR', sw * 0.9 - sway, 0, 0.1 - shift * 0.3, moving ? -0.25 - (run ? 0.9 : 0) : -0.12);
      }
      if (att('torso')) {
        p.torso.rotation.x = (moving ? Math.min(0.22, speed * 0.028) : 0) + cr * 0.35;
        p.torso.rotation.y = moving && !aim ? sn * 0.08 : 0;
        p.torso.rotation.z = shift * 0.3;
        p.torso.scale.set(1 + breathe * 0.6, 1, 1 + breathe);
      }
      if (att('head')) {
        p.head.rotation.x = aim && aim < 3 ? -pt * 0.5 : aim === 4 ? 0.35 : aim === 6 ? -0.08 : 0;
        L(p.head, 'y', idle ? this.glance || 0 : 0);
      }
      const bob = moving ? Math.abs(Math.cos(this.phase)) * 0.045 * Math.min(1, speed / 3) : breathe * 0.3;
      const drop = sit ? 0.42 : cr * 0.42;
      p.torso.position.y = 0.95 + bob - drop;
      p.torso.position.x = shift * 0.4;
      if (att('head')) { p.head.position.y = 1.58 + bob - drop - cr * 0.06; p.head.position.z = cr * 0.2; p.head.position.x = shift * 0.4; }
      for (const n of ['armL', 'armR']) if (att(n)) { p[n].position.y = 1.5 + bob - drop - cr * 0.04; p[n].position.z = cr * 0.17; }
      for (const n of ['legL', 'legR']) if (att(n)) { p[n].position.y = 0.95 - drop; p[n].position.z = sit ? 0.05 : 0; }
    }
    // ----- death -----
    die(dirX, dirZ, force) {
      if (this.dead) return;
      this.dead = true;
      const h = this.group.rotation.y;
      const forward = dirX * Math.sin(h) + dirZ * Math.cos(h) > 0;
      this.fallTarget = forward ? Math.PI / 2 : -Math.PI / 2;
      this.fallT = 0;
      this.slideX = dirX * (force || 2); this.slideZ = dirZ * (force || 2);
      const p = this.parts, G = this.group;
      const set = (n, x, z, e) => { if (p[n].parent === G) { p[n].rotation.set(x, 0, z); p[n].userData.lower.rotation.x = e; } };
      set('armL', U.rand(-0.8, 0.6), -U.rand(0.4, 1.7), -U.rand(0, 1.2));
      set('armR', U.rand(-0.8, 0.6), U.rand(0.4, 1.7), -U.rand(0, 1.2));
      set('legL', U.rand(-0.4, 0.3), -U.rand(0, 0.35), U.rand(0, 0.9));
      set('legR', U.rand(-0.4, 0.3), U.rand(0, 0.35), U.rand(0, 0.9));
      if (p.head.parent === G) p.head.rotation.set(0, U.rand(-1, 1), 0);
      this.poolTimer = 0.5;
    }
    launch(vx, vy, vz) { this.air = { vx, vy, vz, spin: U.rand(4, 9) * (Math.random() < 0.5 ? -1 : 1) }; }
    updateDead(dt, groundY) {
      const g = this.group;
      if (this.air) {
        const a = this.air;
        a.vy -= 18 * dt;
        g.position.x += a.vx * dt; g.position.y += a.vy * dt; g.position.z += a.vz * dt;
        g.rotation.x += a.spin * dt;
        const r = MC.map.pushOut(g.position.x, g.position.z, 0.4, g.position.y, g.position.y + 0.5);
        if (r.hit) { const vn = a.vx * r.nx + a.vz * r.nz; if (vn < 0) { a.vx -= 1.5 * vn * r.nx; a.vz -= 1.5 * vn * r.nz; if (vn < -5) MC.gore.wallDecal(r.x - r.nx * 0.4, g.position.y + 0.6, r.z - r.nz * 0.4, r.nx, r.nz, 1.2); } g.position.x = r.x; g.position.z = r.z; }
        if (g.position.y <= groundY && a.vy < 0) {
          g.position.y = groundY;
          if (a.vy < -6) { MC.gore.decal(g.position.x, g.position.z, 1.4); MC.gore.burst(g.position.x, groundY + 0.3, g.position.z, 0, 1, 0, 25, 4, 1.4, 0); }
          this.air = null;
          this.fallTarget = Math.round(g.rotation.x / Math.PI) % 2 === 0 ? -Math.PI / 2 : Math.PI / 2;
          g.rotation.x = U.lerp(g.rotation.x, this.fallTarget, 0.5);
          this.fallT = 0.5;
          this.slideX = a.vx * 0.3; this.slideZ = a.vz * 0.3;
        }
        return;
      }
      if (this.fallT < 1) {
        this.fallT = Math.min(1, this.fallT + dt * 2.6);
        g.rotation.x = U.lerp(g.rotation.x, this.fallTarget, this.fallT * this.fallT);
      }
      g.position.x += this.slideX * dt; g.position.z += this.slideZ * dt;
      this.slideX *= Math.max(0, 1 - dt * 4); this.slideZ *= Math.max(0, 1 - dt * 4);
      const r = MC.map.pushOut(g.position.x, g.position.z, 0.3, g.position.y, g.position.y + 0.4);
      g.position.x = r.x; g.position.z = r.z;
      g.position.y = U.lerp(g.position.y, groundY + 0.11 * this.scale, Math.min(1, dt * 10));
      if (this.poolTimer > 0) {
        this.poolTimer -= dt;
        if (this.poolTimer <= 0) { const tp = new THREE.Vector3(); this.parts.torso.getWorldPosition(tp); MC.gore.decal(tp.x, tp.z, U.rand(1.6, 2.6), true); }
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
    if (!gunMat) gunMat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 50, specular: 0x444444 });
    if (!gunCache[kind]) {
      const g = new Merge();
      const blk = 0x1b1c1f, dk = 0x2c2e33, st = 0x55585e, wood = 0x7a4a26, wood2 = 0x5e381c, od = 0x3d4a2a;
      const R = Math.PI / 2;
      switch (kind) {
        case 'pistol':
          g.box(0.034, 0.036, 0.19, dk, 0, 0.025, 0.05);                 // slide
          for (let k = 0; k < 5; k++) g.box(0.036, 0.03, 0.004, blk, 0, 0.025, -0.02 + k * 0.01);
          g.box(0.03, 0.025, 0.17, blk, 0, -0.005, 0.045);              // frame
          g.box(0.03, 0.105, 0.045, blk, 0, -0.06, -0.015, 0.22, 0, 0);  // grip
          g.box(0.032, 0.09, 0.04, 0x3a3020, 0, -0.06, -0.015, 0.22, 0, 0);
          g.box(0.006, 0.03, 0.04, blk, 0, -0.03, 0.04);               // trigger guard
          g.cyl(0.008, 0.008, 0.02, blk, 0, 0.025, 0.15, R, 0, 0, 8);
          g.box(0.006, 0.008, 0.008, blk, 0, 0.047, 0.13); g.box(0.012, 0.008, 0.008, blk, 0, 0.047, -0.03);
          g.box(0.012, 0.012, 0.03, st, 0.012, 0.03, 0.06); g.box(0.022, 0.008, 0.06, blk, 0, -0.022, 0.09); g.box(0.008, 0.012, 0.02, st, 0, -0.01, -0.035);
          break;
        case 'revolver':
          g.cyl(0.011, 0.011, 0.2, st, 0, 0.03, 0.14, R, 0, 0, 10);             // barrel
          g.box(0.016, 0.012, 0.2, st, 0, 0.044, 0.14);                          // rib
          g.cyl(0.03, 0.03, 0.05, st, 0, 0.02, 0.025, R, 0, 0, 12);             // cylinder
          for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; g.cyl(0.006, 0.006, 0.052, 0x111111, Math.cos(a) * 0.018, 0.02 + Math.sin(a) * 0.018, 0.025, R, 0, 0, 5); }
          g.box(0.026, 0.05, 0.07, st, 0, 0.012, -0.02);                         // frame
          g.box(0.028, 0.1, 0.04, wood, 0, -0.05, -0.05, 0.3, 0, 0);             // grip
          g.box(0.006, 0.03, 0.03, st, 0, -0.012, 0.03); g.box(0.008, 0.012, 0.014, st, 0, 0.05, -0.05); g.box(0.005, 0.012, 0.006, st, 0, 0.055, 0.235);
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
        case 'carbine':
          g.box(0.042, 0.065, 0.26, 0x2a2c30, 0, 0.0, 0.03);                     // receiver
          g.box(0.012, 0.012, 0.36, blk, 0, 0.042, 0.12);                        // top rail
          for (let k = 0; k < 12; k++) g.box(0.02, 0.006, 0.006, blk, 0, 0.05, -0.04 + k * 0.03);
          g.box(0.05, 0.055, 0.2, 0x2a2c30, 0, 0.0, 0.26);                       // handguard
          for (let k = 0; k < 4; k++) g.box(0.052, 0.012, 0.025, blk, 0, 0.0, 0.18 + k * 0.05);
          g.cyl(0.011, 0.011, 0.18, blk, 0, 0.0, 0.44, R, 0, 0, 8); g.cyl(0.018, 0.016, 0.05, blk, 0, 0, 0.55, R, 0, 0, 8);
          g.box(0.03, 0.13, 0.05, blk, 0, -0.1, 0.07, 0.12, 0, 0);               // straight mag
          g.box(0.032, 0.09, 0.04, blk, 0, -0.07, -0.07, 0.3, 0, 0);             // grip
          g.box(0.03, 0.03, 0.06, 0x111111, 0, 0.075, 0.08); g.box(0.034, 0.034, 0.008, 0x3a1010, 0, 0.075, 0.112);  // red dot
          g.box(0.012, 0.03, 0.22, blk, 0, -0.005, -0.2); g.box(0.04, 0.08, 0.1, 0x2a2c30, 0, -0.02, -0.3);  // stock
          break;
        case 'smg':
          g.box(0.045, 0.06, 0.26, dk, 0, 0.0, 0.06);
          g.cyl(0.012, 0.012, 0.14, blk, 0, 0.01, 0.25, R, 0, 0, 8);
          g.cyl(0.02, 0.02, 0.08, blk, 0, 0.01, 0.22, R, 0, 0, 10);
          g.box(0.032, 0.17, 0.035, blk, 0, -0.11, 0.1, 0.12, 0, 0);
          g.box(0.032, 0.09, 0.04, blk, 0, -0.07, -0.03, 0.25, 0, 0);
          g.box(0.008, 0.008, 0.18, st, 0.02, 0.0, -0.15); g.box(0.008, 0.008, 0.18, st, -0.02, 0.0, -0.15);
          g.box(0.05, 0.05, 0.012, st, 0, -0.01, -0.24);
          g.box(0.01, 0.02, 0.01, blk, 0, 0.04, 0.17);
          break;
        case 'shotgun':
          g.cyl(0.016, 0.016, 0.62, st, 0, 0.02, 0.33, R, 0, 0, 10);       // barrel
          g.cyl(0.014, 0.014, 0.5, dk, 0, -0.015, 0.29, R, 0, 0, 10);      // mag tube
          g.box(0.048, 0.045, 0.13, wood, 0, -0.012, 0.3);                 // pump
          for (let k = 0; k < 4; k++) g.box(0.05, 0.004, 0.11, wood2, 0, -0.035 + 0.0, 0.25 + k * 0.03);
          g.box(0.046, 0.07, 0.17, dk, 0, 0.005, 0.0);                     // receiver
          g.box(0.036, 0.11, 0.05, wood, 0, -0.07, -0.09, 0.35, 0, 0);     // grip
          g.box(0.042, 0.08, 0.27, wood, 0, -0.04, -0.24, -0.1, 0, 0);     // stock
          g.box(0.044, 0.09, 0.02, 0x111111, 0, -0.06, -0.37, -0.1, 0, 0);
          g.box(0.006, 0.006, 0.006, 0xd0d0d0, 0, 0.04, 0.63);
          break;
        case 'rifle':
          g.box(0.046, 0.07, 0.3, dk, 0, 0.0, 0.03);                       // receiver
          g.box(0.044, 0.02, 0.24, blk, 0, 0.042, 0.03);
          g.box(0.05, 0.06, 0.2, wood, 0, -0.005, 0.28);                   // handguard
          g.cyl(0.012, 0.012, 0.3, blk, 0, 0.0, 0.52, R, 0, 0, 8);         // barrel
          g.cyl(0.009, 0.009, 0.22, blk, 0, 0.03, 0.34, R, 0, 0, 8);       // gas tube
          g.box(0.006, 0.05, 0.012, blk, 0, 0.035, 0.6);                   // front sight
          g.box(0.032, 0.11, 0.05, blk, 0, -0.1, 0.11, 0.35, 0, 0);        // curved mag
          g.box(0.032, 0.09, 0.05, blk, 0, -0.19, 0.15, 0.7, 0, 0);
          g.box(0.034, 0.1, 0.045, wood2, 0, -0.08, -0.06, 0.3, 0, 0);     // grip
          g.box(0.044, 0.085, 0.27, wood, 0, -0.03, -0.25, -0.12, 0, 0);   // stock
          g.box(0.046, 0.095, 0.02, 0x111111, 0, -0.05, -0.385, -0.12, 0, 0);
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
          g.box(0.04, 0.1, 0.05, 0x4a5a3a, 0, -0.08, -0.08, 0.3, 0, 0);
          g.box(0.05, 0.1, 0.3, 0x4a5a3a, 0, -0.04, -0.28, -0.08, 0, 0);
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

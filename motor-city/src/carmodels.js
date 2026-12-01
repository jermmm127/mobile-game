'use strict';
// Vehicle catalog (fictional makes styled after real-world cars) and the model builder.
// Bodies are extruded side profiles (lower body + narrower cabin), with glass panels, lights, trim and spinning wheels.
(function () {
  const U = MC.U, Merge = U.Merge;
  // stats: maxV m/s, acc m/s², grip (lateral), steer (rad), brake m/s², hp, value $, rarity weight
  const CARS = (MC.CARS = {
    pivot: { name: 'Pivot Compact', cls: 'Compact', style: 'hatch', L: 4.25, W: 1.78, H: 1.45, belt: 0.92, hood: 0.95, ws: 0.75, roof: 1.25, rw: 0.55, deck: 0.98, wr: 0.32, maxV: 38, acc: 9.5, grip: 7.6, steer: 0.68, brake: 24, hp: 120, value: 9000, rarity: 10, cols: [0xd62828, 0x1d4ed8, 0xf1f1f1, 0x6c757d, 0x2a9d8f, 0xffb703] },
    meridian: { name: 'Meridian Sedan', cls: 'Sedan', style: 'sedan', L: 4.85, W: 1.85, H: 1.45, belt: 0.95, hood: 1.25, ws: 0.8, roof: 1.25, rw: 0.65, deck: 1.0, wr: 0.34, maxV: 41, acc: 9.5, grip: 7.4, steer: 0.62, brake: 25, hp: 130, value: 15000, rarity: 12, cols: [0x1a1a1a, 0xe9ecef, 0x7f8c8d, 0x8a1c1c, 0x1d3557, 0x0f7b5f] },
    marquis: { name: 'Marquis', cls: 'Full-size', style: 'sedan', L: 5.35, W: 1.95, H: 1.46, belt: 0.96, hood: 1.55, ws: 0.7, roof: 1.45, rw: 0.55, deck: 1.0, wr: 0.34, maxV: 40, acc: 8.5, grip: 6.4, steer: 0.58, brake: 22, hp: 160, value: 7000, rarity: 7, cols: [0x2b2d42, 0x8d99ae, 0x5c1a1a, 0xe9e2d0, 0x283d3b] },
    taxi: { name: 'Marquis Cab', cls: 'Taxi', style: 'sedan', L: 5.35, W: 1.95, H: 1.46, belt: 0.96, hood: 1.55, ws: 0.7, roof: 1.45, rw: 0.55, deck: 1.0, wr: 0.34, maxV: 40, acc: 8.5, grip: 6.5, steer: 0.58, brake: 22, hp: 160, value: 6000, rarity: 4, cols: [0xf5c518], taxi: true },
    police: { name: 'Interceptor', cls: 'Police', style: 'sedan', L: 5.1, W: 1.95, H: 1.45, belt: 0.98, hood: 1.5, ws: 0.75, roof: 1.25, rw: 0.6, deck: 1.02, wr: 0.36, maxV: 50, acc: 12, grip: 8.4, steer: 0.62, brake: 28, hp: 170, value: 0, rarity: 0, cols: [0x14213d], police: true },
    brute: { name: 'Brute SRT', cls: 'Muscle', style: 'sedan', L: 5.1, W: 1.97, H: 1.42, belt: 0.98, hood: 1.6, ws: 0.75, roof: 1.2, rw: 0.6, deck: 1.02, wr: 0.37, maxV: 54, acc: 14, grip: 7.2, steer: 0.6, brake: 27, hp: 160, value: 42000, rarity: 2.5, cols: [0x8b0000, 0x111111, 0xff6d00, 0x2b9348, 0x4361ee, 0xe9ecef], scoop: true },
    stallion: { name: 'Stallion GT', cls: 'Muscle', style: 'fastback', L: 4.8, W: 1.95, H: 1.33, belt: 0.92, hood: 1.65, ws: 0.8, roof: 0.8, rw: 1.1, deck: 0.98, wr: 0.36, maxV: 57, acc: 15.5, grip: 7.6, steer: 0.62, brake: 28, hp: 140, value: 48000, rarity: 2, cols: [0x0077b6, 0xd00000, 0xffba08, 0x111111, 0xf1f1f1], stripes: true, scoop: true, spoiler: 'lip' },
    sting: { name: 'Sting Z06', cls: 'Sports', style: 'sports', L: 4.6, W: 1.97, H: 1.22, belt: 0.82, hood: 1.75, ws: 0.85, roof: 0.75, rw: 0.95, deck: 0.92, wr: 0.35, maxV: 67, acc: 18.5, grip: 9.6, steer: 0.6, brake: 32, hp: 125, value: 90000, rarity: 0.8, cols: [0xffd60a, 0xd00000, 0xf1f1f1, 0x1d3557, 0x111111], spoiler: 'wing' },
    kaze: { name: 'Kaze GT-R', cls: 'Sports', style: 'coupe', L: 4.7, W: 1.9, H: 1.36, belt: 0.9, hood: 1.5, ws: 0.8, roof: 1.0, rw: 0.85, deck: 1.0, wr: 0.35, maxV: 64, acc: 19, grip: 10, steer: 0.62, brake: 33, hp: 135, value: 110000, rarity: 0.6, cols: [0xadb5bd, 0x111111, 0xf1f1f1, 0x3a0ca3, 0xff5400], spoiler: 'wing' },
    haulmaster: { name: 'Haulmaster F-15', cls: 'Pickup', style: 'pickup', L: 5.6, W: 2.05, H: 1.92, belt: 1.15, hood: 1.5, ws: 0.6, roof: 1.45, rw: 0, deck: 1.15, wr: 0.42, maxV: 42, acc: 10, grip: 6.8, steer: 0.58, brake: 24, hp: 190, value: 30000, rarity: 9, cols: [0x6a040f, 0x003566, 0xf1f1f1, 0x343a40, 0x588157, 0xb08968] },
    regent: { name: 'Regent XL', cls: 'Luxury SUV', style: 'suv', L: 5.3, W: 2.05, H: 1.95, belt: 1.15, hood: 1.35, ws: 0.6, roof: 2.6, rw: 0.15, deck: 1.75, wr: 0.42, maxV: 44, acc: 10.5, grip: 6.6, steer: 0.58, brake: 25, hp: 200, value: 72000, rarity: 2, cols: [0x0b0b0b, 0xf8f9fa, 0x495057, 0x370617], chrome: true },
    trailcat: { name: 'Trailcat 4x4', cls: 'Off-road', style: 'boxy', L: 4.3, W: 1.9, H: 1.9, belt: 1.12, hood: 1.15, ws: 0.2, roof: 2.4, rw: 0.05, deck: 1.8, wr: 0.43, maxV: 36, acc: 9, grip: 6.2, steer: 0.64, brake: 23, hp: 180, value: 28000, rarity: 4, cols: [0x386641, 0xbc4749, 0xfca311, 0x14213d, 0xf1f1f1] },
    cargo: { name: 'Cargo Van', cls: 'Van', style: 'van', L: 5.5, W: 2.0, H: 2.4, belt: 1.15, hood: 0.9, ws: 0.65, roof: 3.6, rw: 0.05, deck: 2.25, wr: 0.38, maxV: 34, acc: 7, grip: 6, steer: 0.58, brake: 21, hp: 200, value: 20000, rarity: 5, cols: [0xf8f9fa, 0x343a40, 0x1d3557, 0xe63946] },
    bus: { name: 'Metro Bus', cls: 'Bus', style: 'bus', L: 11, W: 2.55, H: 3.1, belt: 1.2, hood: 0.3, ws: 0.2, roof: 10.2, rw: 0.1, deck: 3.0, wr: 0.5, maxV: 24, acc: 4.5, grip: 5.5, steer: 0.55, brake: 18, hp: 300, value: 15000, rarity: 1.2, cols: [0x2a7a3a] },
    ronin: { name: 'Ronin 1000R', cls: 'Sportbike', style: 'bike', bikeStyle: 'sport', L: 2.1, W: 0.75, H: 1.1, wr: 0.32, maxV: 70, acc: 21, grip: 9, steer: 0.55, brake: 30, hp: 70, value: 18000, rarity: 1.6, cols: [0x0077b6, 0xd00000, 0x111111, 0x80b918, 0xff7b00], bike: true },
    roadhog: { name: 'Roadhog Cruiser', cls: 'Cruiser', style: 'bike', bikeStyle: 'cruiser', L: 2.4, W: 0.9, H: 1.1, wr: 0.34, maxV: 50, acc: 12, grip: 7.6, steer: 0.5, brake: 24, hp: 90, value: 24000, rarity: 1.2, cols: [0x111111, 0x6a040f, 0x003566, 0xe9ecef], bike: true },
    scrambler: { name: 'Scrambler 250', cls: 'Dirt bike', style: 'bike', bikeStyle: 'dirt', L: 2.05, W: 0.8, H: 1.15, wr: 0.36, maxV: 40, acc: 13, grip: 7, steer: 0.6, brake: 22, hp: 60, value: 6000, rarity: 1.5, cols: [0xff7b00, 0xd00000, 0x80b918, 0x0077b6], bike: true },
  });
  MC.TRAFFIC_TYPES = Object.keys(CARS).filter((k) => CARS[k].rarity > 0 && k !== 'police');
  MC.pickCarType = function (opts) {
    opts = opts || {};
    let list = MC.TRAFFIC_TYPES;
    if (opts.noBus) list = list.filter((k) => k !== 'bus');
    const tot = list.reduce((a, k) => a + CARS[k].rarity, 0);
    let r = Math.random() * tot;
    for (const k of list) { r -= CARS[k].rarity; if (r <= 0) return k; }
    return list[0];
  };
  // stat bars 0..1 for the HUD
  MC.carStats = function (T) {
    return { Speed: T.maxV / 70, Accel: T.acc / 21, Handling: (T.grip / 10) * 0.7 + (T.steer / 0.68) * 0.3, Braking: T.brake / 33 };
  };

  let carMat, lightMat, chromeCol = 0xc8ccd0;
  const wheelCache = {};
  function wheelGeo(r, w, bike) {
    const key = r + '_' + w + (bike ? 'b' : '');
    if (wheelCache[key]) return wheelCache[key];
    const m = new Merge();
    const R = Math.PI / 2;
    m.cyl(r, r, w, 0x161616, 0, 0, 0, 0, 0, R, 16);
    m.cyl(r * 0.62, r * 0.62, w + 0.012, bike ? 0x333333 : chromeCol, 0, 0, 0, 0, 0, R, 14);
    m.cyl(r * 0.2, r * 0.2, w + 0.03, 0x555555, 0, 0, 0, 0, 0, R, 8);
    if (!bike) for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; m.box(w + 0.02, r * 0.4, r * 0.09, 0x9aa0a6, 0, Math.sin(a) * r * 0.36, Math.cos(a) * r * 0.36, a, 0, 0); }
    else for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI; m.box(0.012, r * 1.2, 0.012, 0xb0b0b0, 0, 0, 0, a, 0, 0); }
    return (wheelCache[key] = m.geometry());
  }
  // quad helper with guaranteed outward normal
  function panel(m, a, b, c, d, col, out) {
    const g = new THREE.BufferGeometry();
    let pts = [a, b, c, a, c, d];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    if (out && n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) pts = [a, c, b, a, d, c];
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
    g.computeVertexNormals();
    m.add(g, col);
    g.dispose();
  }
  function extrude(m, pts, width, col, x0, bevel) {
    const sh = new THREE.Shape();
    sh.moveTo(pts[0][0], pts[0][1]);
    for (let k = 1; k < pts.length; k++) sh.lineTo(pts[k][0], pts[k][1]);
    const b = bevel === undefined ? 0.05 : bevel;
    const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.01, width - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 2 });
    m.add(g, col, U.mat4(x0 + width / 2 - b, 0, 0, 0, -Math.PI / 2, 0));
    g.dispose();
  }

  // ------------------------------------------------------------------ cars
  function buildCarBody(T, color, m, lm) {
    const { L, W, H, belt, hood, ws, roof, rw, deck } = T;
    const zf = L / 2, zr = -L / 2, cl = T.style === 'bus' ? 0.45 : 0.3;
    const glass = 0x1b2633, dark = 0x1b1b1d, trim = T.chrome ? chromeCol : 0x2a2a2c;
    const nose = T.style === 'sports' ? 0.25 : T.style === 'fastback' || T.style === 'coupe' ? 0.14 : T.style === 'boxy' || T.style === 'van' || T.style === 'bus' ? 0.0 : 0.08;
    const zw = zf - hood, zroof0 = zw - ws, zroof1 = zroof0 - roof, zrear = zroof1 - rw;
    const lowerCol = T.police ? 0xf2f2f2 : color;
    // lower body profile (z, y)
    const lower = [[zr + 0.12, cl], [zf - 0.12, cl], [zf, cl + 0.16], [zf, belt - nose - 0.1], [zf - 0.2, belt - nose], [zw, belt]];
    if (T.style === 'pickup') lower.push([zroof1, belt], [zroof1 - 0.02, deck], [zr + 0.05, deck], [zr, deck - 0.12], [zr, cl + 0.16]);
    else lower.push([zrear, deck], [zr + 0.15, deck - 0.03], [zr, deck - 0.15], [zr, cl + 0.16]);
    extrude(m, lower, W, lowerCol, -W / 2, T.style === 'bus' ? 0.04 : 0.07);
    // cabin
    const cw = W - (T.style === 'van' || T.style === 'bus' || T.style === 'boxy' ? 0.06 : 0.2);
    const cabin = T.style === 'pickup'
      ? [[zw, belt - 0.02], [zroof0, H], [zroof1, H], [zroof1, belt - 0.02]]
      : [[zw, belt - 0.02], [zroof0, H], [zroof1, H], [zrear, deck - 0.02]];
    extrude(m, cabin, cw, T.police ? 0xf2f2f2 : color, -cw / 2, 0.05);
    // glass: windshield, rear window, side windows
    const gx = cw / 2 - 0.08, sx = cw / 2 + 0.012;
    const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const wsA = lerp([zw, belt], [zroof0, H], 0.08), wsB = lerp([zw, belt], [zroof0, H], 0.92);
    const nW = [0, ws, H - belt]; // outward-ish
    panel(m, [-gx, wsA[1] + 0.01, wsA[0] + 0.01], [gx, wsA[1] + 0.01, wsA[0] + 0.01], [gx, wsB[1] + 0.01, wsB[0] + 0.01], [-gx, wsB[1] + 0.01, wsB[0] + 0.01], glass, nW);
    const rear0 = T.style === 'pickup' ? [zroof1, belt + 0.1] : [zrear, deck];
    const rearTop = [zroof1, H];
    const rA = lerp(rear0, rearTop, 0.1), rB = lerp(rear0, rearTop, 0.9);
    panel(m, [-gx, rA[1], rA[0] - 0.012], [gx, rA[1], rA[0] - 0.012], [gx, rB[1], rB[0] - 0.012], [-gx, rB[1], rB[0] - 0.012], glass, [0, 0.3, -1]);
    for (const s of [-1, 1]) {
      const x = s * sx, out = [s, 0, 0];
      const b0 = belt + 0.06, t0 = H - 0.07;
      const fz0 = lerp([zw, belt], [zroof0, H], 0.15)[0], fz1 = zroof0 - 0.05;
      const bz = T.style === 'van' || T.style === 'bus' ? zroof0 - 1.1 : (zroof0 + zroof1) / 2;
      const rz1 = T.style === 'pickup' ? zroof1 + 0.08 : zroof1 + 0.05, rz0 = T.style === 'pickup' ? zroof1 + 0.08 : lerp([zrear, deck], [zroof1, H], 0.2)[0];
      panel(m, [x, b0, fz0], [x, t0, fz1], [x, t0, bz + 0.06], [x, b0, bz + 0.06], glass, out);
      if (T.style === 'bus') panel(m, [x, 1.5, bz - 0.06], [x, 2.6, bz - 0.06], [x, 2.6, zr + 0.6], [x, 1.5, zr + 0.6], glass, out);
      else if (T.style !== 'van') panel(m, [x, b0, bz - 0.06], [x, t0, bz - 0.06], [x, t0, rz1], [x, b0, Math.max(rz0, rz1)], glass, out);
      // door seams + handles + mirror
      const lx = s * (W / 2 + 0.004);
      m.box(0.006, belt - cl - 0.15, 0.015, dark, lx, (belt + cl) / 2 + 0.05, zroof0 + 0.02);
      if (T.style !== 'fastback' && T.style !== 'sports' && T.style !== 'coupe') m.box(0.006, belt - cl - 0.15, 0.015, dark, lx, (belt + cl) / 2 + 0.05, bz);
      m.box(0.02, 0.03, 0.12, trim, lx, belt - 0.12, zroof0 - 0.25);
      m.box(0.12, 0.08, 0.14, T.police ? 0x111111 : color, s * (W / 2 + 0.05), belt + 0.08, zw - 0.1);
      // side skirt
      m.box(0.02, 0.08, L - 1.6, dark, lx, cl + 0.05, 0);
    }
    // front: grille, bumper, plate, headlights
    const fy = belt - nose - 0.25;
    m.box(W * (T.style === 'pickup' || T.style === 'suv' ? 0.62 : 0.45), T.style === 'pickup' || T.style === 'suv' ? 0.36 : 0.16, 0.04, T.chrome ? chromeCol : dark, 0, fy, zf + 0.005);
    if (T.style === 'pickup' || T.chrome) for (let k = 0; k < 4; k++) m.box(W * 0.6, 0.02, 0.05, chromeCol, 0, fy - 0.14 + k * 0.09, zf + 0.01);
    m.box(W + 0.02, 0.18, 0.12, T.style === 'pickup' || T.style === 'boxy' ? chromeCol : dark, 0, cl + 0.1, zf - 0.02);
    m.box(W + 0.02, 0.18, 0.12, dark, 0, cl + 0.1, zr + 0.02);
    m.box(0.32, 0.12, 0.02, 0xf0f0e0, 0, cl + 0.24, zr - 0.04);
    const hlY = belt - nose - 0.1;
    for (const s of [-1, 1]) {
      lm.box(T.style === 'boxy' ? 0.2 : 0.34, T.style === 'boxy' ? 0.2 : 0.1, 0.05, 0xfff7e0, s * (W / 2 - (T.style === 'boxy' ? 0.3 : 0.27)), hlY, zf - 0.01);
      lm.box(0.3, 0.1, 0.05, 0xd00a0a, s * (W / 2 - 0.25), deck - 0.15, zr + 0.01);
    }
    if (T.style === 'sedan' || T.style === 'fastback') lm.box(W * 0.5, 0.03, 0.04, 0xd00a0a, 0, deck - 0.1, zr + 0.015);
    // extras
    if (T.scoop) m.box(0.5, 0.08, 0.6, dark, 0, belt - nose * 0.4 + 0.02, zf - hood * 0.5);
    if (T.stripes) { const h0 = belt - nose, h1 = belt; for (const o of [-0.16, 0.16]) panel(m, [o - 0.08, h0 + 0.012, zf - 0.2], [o + 0.08, h0 + 0.012, zf - 0.2], [o + 0.08, h1 + 0.012, zw], [o - 0.08, h1 + 0.012, zw], 0xf8f9fa, [0, 1, 0]); }
    if (T.spoiler === 'wing') { m.box(W * 0.85, 0.04, 0.3, dark, 0, deck + 0.28, zr + 0.25); for (const s of [-1, 1]) m.box(0.04, 0.26, 0.12, dark, s * W * 0.3, deck + 0.13, zr + 0.25); }
    if (T.spoiler === 'lip') m.box(W * 0.8, 0.05, 0.15, dark, 0, deck + 0.02, zr + 0.12);
    if (T.style === 'pickup') { m.box(W - 0.24, 0.02, -zroof1 + zr - 0.15 < 0 ? zroof1 - zr - 0.25 : 0.1, 0x222222, 0, deck + 0.005, (zroof1 + zr) / 2); m.box(W - 0.2, 0.32, 0.06, color, 0, deck - 0.16 + 0.0, zr + 0.07); }
    if (T.style === 'boxy') { m.cyl(0.4, 0.4, 0.22, 0x161616, 0, 1.15, zr - 0.15, Math.PI / 2, 0, 0, 14); for (const s of [-1, 1]) m.box(0.05, 0.05, roof * 0.8, dark, s * (cw / 2 - 0.1), H + 0.06, (zroof0 + zroof1) / 2); m.box(0.18, 0.18, 0.05, dark, 0, belt - 0.3, zf + 0.02); }
    if (T.style === 'suv' || T.style === 'van') for (const s of [-1, 1]) m.box(0.05, 0.05, roof * 0.7, T.chrome ? chromeCol : dark, s * (cw / 2 - 0.12), H + 0.05, (zroof0 + zroof1) / 2);
    if (T.taxi) { m.box(0.7, 0.24, 0.26, 0xffffff, 0, H + 0.12, (zroof0 + zroof1) / 2); lm.box(0.62, 0.14, 0.28, 0xffe066, 0, H + 0.12, (zroof0 + zroof1) / 2); for (const s of [-1, 1]) m.box(0.01, 0.12, L * 0.85, 0x111111, s * (W / 2 + 0.01), belt - 0.25, 0); }
    if (T.police) { for (const s of [-1, 1]) m.box(0.01, belt - cl - 0.25, 1.9, 0x14213d, s * (W / 2 + 0.008), (belt + cl) / 2 + 0.05, (zroof0 + zroof1) / 2); m.box(W * 0.7, 0.35, 0.08, 0x111111, 0, cl + 0.35, zf + 0.1); }
    if (T.style === 'bus') { for (const s of [-1, 1]) m.box(0.01, 0.25, L - 1, 0xf2f2f2, s * (W / 2 + 0.01), 1.2, 0); lm.box(1.6, 0.25, 0.04, 0xffb000, 0, H - 0.25, zf + 0.01); }
    // exhausts
    m.cyl(0.04, 0.04, 0.18, 0x777777, W / 2 - 0.35, cl + 0.05, zr - 0.04, Math.PI / 2, 0, 0, 8);
    if (T.cls === 'Muscle' || T.cls === 'Sports') m.cyl(0.045, 0.045, 0.18, 0x777777, -W / 2 + 0.35, cl + 0.05, zr - 0.04, Math.PI / 2, 0, 0, 8);
    return { cl };
  }

  // ------------------------------------------------------------------ motorcycles
  function buildBikeBody(T, color, m, lm) {
    const dark = 0x1b1b1d, chrome = chromeCol, st = T.bikeStyle;
    const r = T.wr, wz = T.L / 2 - r - 0.02;
    // frame + engine
    m.box(0.22, 0.32, 0.5, 0x2a2a2c, 0, r + 0.12, 0.0);
    m.cyl(0.07, 0.07, 0.3, chrome, 0.12, r + 0.12, 0.05, 0, 0, Math.PI / 2, 10);
    m.box(0.06, 0.06, 1.0, st === 'cruiser' ? chrome : 0x333333, 0, r + 0.36, 0.0, -0.1, 0, 0);
    // fork + handlebar
    const fz = wz - 0.12;
    for (const s of [-1, 1]) m.cyl(0.025, 0.025, 0.75, chrome, s * 0.08, r + 0.32, fz, -0.35, 0, 0, 8);
    m.cyl(0.018, 0.018, st === 'cruiser' ? 0.85 : 0.65, dark, 0, r + 0.72, fz - 0.15, 0, 0, Math.PI / 2, 8);
    if (st === 'cruiser') for (const s of [-1, 1]) m.cyl(0.018, 0.018, 0.2, dark, s * 0.4, r + 0.8, fz - 0.15, 0, 0, 0, 6);
    // tank + seat + tail
    m.sphere(0.17, 0.12, 0.26, color, 0, r + 0.52, 0.18);
    m.box(0.24, 0.07, 0.5, 0x161616, 0, r + 0.47, -0.25);
    if (st === 'sport') {
      const fair = new Merge(); void fair;
      m.box(0.42, 0.38, 0.4, color, 0, r + 0.5, fz - 0.05, -0.5, 0, 0);
      m.box(0.32, 0.2, 0.05, 0x1b2633, 0, r + 0.75, fz - 0.12, -0.9, 0, 0);
      m.box(0.26, 0.12, 0.55, color, 0, r + 0.52, -0.6, 0.25, 0, 0);
      for (const s of [-1, 1]) m.box(0.03, 0.3, 0.55, color, s * 0.18, r + 0.25, 0.05);
    } else if (st === 'cruiser') {
      m.box(0.3, 0.06, 0.6, color, 0, r + 0.38, -0.65, 0.05, 0, 0);
      m.box(0.38, 0.06, 0.4, color, 0, r + 0.5, wz, 0.3, 0, 0);
      for (const s of [-1, 1]) m.box(0.16, 0.28, 0.42, 0x3a2414, s * 0.3, r + 0.2, -0.55);
      m.box(0.05, 0.25, 0.05, dark, 0, r + 0.55, -0.48);
    } else {
      m.box(0.26, 0.05, 0.55, color, 0, r + 0.5, -0.5, 0.2, 0, 0);
      m.box(0.24, 0.04, 0.35, color, 0, r + 0.42, wz + 0.05, 0.1, 0, 0);
      m.box(0.2, 0.2, 0.04, 0xf2f2f2, 0, r + 0.55, fz + 0.05, -0.3, 0, 0);
    }
    // exhaust
    m.cyl(0.045, 0.04, 0.7, chrome, 0.16, r + (st === 'sport' ? 0.35 : 0.08), -0.45, Math.PI / 2 - (st === 'sport' ? 0.35 : 0.05), 0, 0, 10);
    lm.box(0.14, 0.1, 0.06, 0xfff7e0, 0, r + (st === 'sport' ? 0.55 : 0.62), fz + 0.12);
    lm.box(0.12, 0.05, 0.04, 0xd00a0a, 0, r + 0.5, -T.L / 2 + 0.12);
    return { wz };
  }

  MC.buildCar = function (type, color) {
    const T = CARS[type];
    if (!carMat) { carMat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 80, specular: 0x666666 }); lightMat = new THREE.MeshBasicMaterial({ vertexColors: true }); MC.carMat = carMat; }
    const m = new Merge(), lm = new Merge();
    const group = new THREE.Group();
    const wheels = [];
    let bar = null;
    if (T.bike) {
      const { wz } = buildBikeBody(T, color, m, lm);
      for (const [z, front] of [[wz, true], [-wz, false]]) {
        const w = new THREE.Mesh(wheelGeo(T.wr, 0.13, true), carMat);
        w.position.set(0, T.wr, z); w.rotation.order = 'YXZ'; w.castShadow = true;
        group.add(w); wheels.push({ m: w, front });
      }
    } else {
      buildCarBody(T, color, m, lm);
      const wz = T.style === 'bus' ? T.L / 2 - 1.6 : T.L / 2 - T.wr - 0.42;
      const wzr = T.style === 'bus' ? -T.L / 2 + 2.2 : -(T.L / 2 - T.wr - 0.45);
      for (const s of [-1, 1]) for (const [z, front] of [[wz, true], [wzr, false]]) {
        const w = new THREE.Mesh(wheelGeo(T.wr, 0.26), carMat);
        w.position.set(s * (T.W / 2 - 0.15), T.wr, z); w.rotation.order = 'YXZ'; w.castShadow = true;
        group.add(w); wheels.push({ m: w, front });
      }
    }
    const body = new THREE.Mesh(m.geometry(), carMat);
    body.castShadow = true;
    group.add(body);
    if (lm.v) group.add(new THREE.Mesh(lm.geometry(), lightMat));
    if (T.police) {
      const rG = new Merge(), bG = new Merge();
      rG.box(0.6, 0.12, 0.28, 0xffffff, -0.35, T.H + 0.07, -0.2);
      bG.box(0.6, 0.12, 0.28, 0xffffff, 0.35, T.H + 0.07, -0.2);
      const rm = new THREE.Mesh(rG.geometry(), new THREE.MeshBasicMaterial({ color: 0x550000 }));
      const bm = new THREE.Mesh(bG.geometry(), new THREE.MeshBasicMaterial({ color: 0x000055 }));
      group.add(rm, bm);
      bar = { r: rm, b: bm };
    }
    if (!MC.carShadowGeo) { MC.carShadowGeo = new THREE.PlaneGeometry(1, 1); MC.carShadowGeo.rotateX(-Math.PI / 2); MC.carShadowMat = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.35, depthWrite: false }); }
    const sh = new THREE.Mesh(MC.carShadowGeo, MC.carShadowMat);
    sh.scale.set(T.W + 0.3, 1, T.L + 0.2); sh.position.y = 0.03;
    group.add(sh);
    return { group, body, bar, wheels };
  };
  MC.isSharedGeo = (g) => g === MC.carShadowGeo || Object.values(wheelCache).includes(g);
})();

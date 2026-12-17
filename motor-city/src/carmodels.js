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
    voltaire: { name: 'Voltaire EV', cls: 'Electric', style: 'fastback', L: 4.95, W: 1.95, H: 1.42, belt: 0.94, hood: 1.15, ws: 1.0, roof: 1.2, rw: 0.95, deck: 1.0, wr: 0.36, maxV: 58, acc: 21, grip: 8.8, steer: 0.62, brake: 30, hp: 140, value: 65000, rarity: 1.6, cols: [0xf1f1f1, 0x111111, 0xb00020, 0x1d4ed8, 0x8d99ae], ev: true, led: true },
    spectre: { name: 'Spectre Roadster', cls: 'Convertible', style: 'convertible', L: 4.4, W: 1.9, H: 1.25, belt: 0.86, hood: 1.6, ws: 0.6, roof: 1.0, rw: 0.6, deck: 0.95, wr: 0.34, maxV: 60, acc: 16, grip: 9.2, steer: 0.64, brake: 30, hp: 120, value: 70000, rarity: 0.9, cols: [0xd00000, 0x0b3d91, 0xf1f1f1, 0x2b9348, 0xffb703], led: true },
    monarch: { name: 'Monarch Lowrider', cls: 'Classic', style: 'sedan', L: 5.5, W: 2.0, H: 1.38, belt: 0.9, hood: 1.7, ws: 0.65, roof: 1.3, rw: 0.55, deck: 0.92, wr: 0.33, maxV: 39, acc: 8, grip: 6.2, steer: 0.58, brake: 21, hp: 160, value: 38000, rarity: 1.2, cols: [0x6a0dad, 0x0f7b5f, 0xc1121f, 0x00b4d8, 0xffd60a], chrome: true, whitewall: true },
    vaultline: { name: 'Vaultline Armored', cls: 'Armored', style: 'van', L: 6.2, W: 2.3, H: 2.6, belt: 1.25, hood: 1.1, ws: 0.5, roof: 4.2, rw: 0.05, deck: 2.45, wr: 0.48, maxV: 30, acc: 6, grip: 6, steer: 0.52, brake: 20, hp: 600, value: 45000, rarity: 0, cols: [0x5a6a5a], armored: true },
    ronin: { name: 'Ronin 1000R', cls: 'Sportbike', style: 'bike', bikeStyle: 'sport', L: 2.1, W: 0.75, H: 1.1, wr: 0.32, maxV: 70, acc: 21, grip: 9, steer: 0.55, brake: 30, hp: 70, value: 18000, rarity: 1.6, cols: [0x0077b6, 0xd00000, 0x111111, 0x80b918, 0xff7b00], bike: true },
    roadhog: { name: 'Roadhog Cruiser', cls: 'Cruiser', style: 'bike', bikeStyle: 'cruiser', L: 2.4, W: 0.9, H: 1.1, wr: 0.34, maxV: 50, acc: 12, grip: 7.6, steer: 0.5, brake: 24, hp: 90, value: 24000, rarity: 1.2, cols: [0x111111, 0x6a040f, 0x003566, 0xe9ecef], bike: true },
    scrambler: { name: 'Scrambler 250', cls: 'Dirt bike', style: 'bike', bikeStyle: 'dirt', L: 2.05, W: 0.8, H: 1.15, wr: 0.36, maxV: 40, acc: 13, grip: 7, steer: 0.6, brake: 22, hp: 60, value: 6000, rarity: 1.5, cols: [0xff7b00, 0xd00000, 0x80b918, 0x0077b6], bike: true },
  });
  MC.TRAFFIC_TYPES = Object.keys(CARS).filter((k) => CARS[k].rarity > 0 && k !== 'police');
  for (const k in CARS) CARS[k].id = k;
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


  // ------------------------------------------------------------------ materials (paint with sky reflections, tinted glass)
  let carMat, trimMat, lightMat, glowTex, envMap, carPBR = false, chromeCol = 0xd0d4d8;
  const glassMats = [];
  function makeEnv() {
    const S = 64, faces = [];
    for (let f = 0; f < 6; f++) {
      const c = U.canvas(S, S), x = c.getContext('2d');
      if (f === 2) { x.fillStyle = '#9cc8f0'; x.fillRect(0, 0, S, S); }
      else if (f === 3) { x.fillStyle = '#2a2a2e'; x.fillRect(0, 0, S, S); }
      else {
        const g = x.createLinearGradient(0, 0, 0, S);
        g.addColorStop(0, '#7fb2e8'); g.addColorStop(0.45, '#dfeaf5'); g.addColorStop(0.5, '#f4efe6'); g.addColorStop(0.52, '#4a4a50'); g.addColorStop(1, '#202024');
        x.fillStyle = g; x.fillRect(0, 0, S, S);
        x.fillStyle = 'rgba(40,44,54,0.75)';
        for (let k = 0; k < 9; k++) { const w = 3 + ((k * 7 + f * 3) % 6), h = 4 + ((k * 13 + f * 5) % 14); x.fillRect((k * 7.3 + f * 11) % S, S * 0.5 - h, w, h); }
      }
      faces.push(c);
    }
    const t = new THREE.CubeTexture(faces);
    t.needsUpdate = true;
    return t;
  }
  function mats() {
    if (carMat) return;
    envMap = makeEnv();
    lightMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    if (!U.lowDetail) {
      // clear-coated paint + glossy glass lit by the sky environment (scene.environment)
      carPBR = true;
      carMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.45, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.25 });
      trimMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.6, envMapIntensity: 1.0 });
      for (const op of [0.5, 0.78, 0.94]) glassMats.push(new THREE.MeshStandardMaterial({ color: 0x8fa2b4, roughness: 0.04, metalness: 0.9, envMapIntensity: 1.6, transparent: true, opacity: op, depthWrite: false }));
    } else {
      carMat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 95, specular: 0x8a8a8a, envMap, reflectivity: 0.24, combine: THREE.MixOperation });
      trimMat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 40, specular: 0x444444 });
      for (const op of [0.5, 0.78, 0.94]) glassMats.push(new THREE.MeshPhongMaterial({ color: 0x9fb2c4, shininess: 140, specular: 0xffffff, envMap, reflectivity: 0.55, combine: THREE.MixOperation, transparent: true, opacity: op, depthWrite: false }));
    }
    MC.carMat = carMat; MC.carTrimMat = trimMat;
    const c = U.canvas(64, 64), x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    glowTex = U.tex(c);
  }
  // dim reflections at night (called from the day/night cycle)
  MC.carNight = function (n) { if (!carMat || carPBR) return; carMat.reflectivity = 0.24 * (1 - n * 0.75); for (const g of glassMats) g.reflectivity = 0.55 * (1 - n * 0.7); };

  // ------------------------------------------------------------------ wheels
  const wheelCache = {};
  const RIMS = ['five', 'multi', 'mesh', 'steel', 'split'];
  function wheelGeo(r, w, o) {
    const key = [r, w, o.bike ? 'b' : '', o.rim, o.rimCol, o.whitewall ? 'w' : '', o.caliper || 0].join('_');
    if (wheelCache[key]) return wheelCache[key];
    const m = new Merge();
    const R = Math.PI / 2, rc = o.rimCol || chromeCol, rr = r * (o.bike ? 0.78 : 0.66);
    // tire (rounded cross-section, revolved), axis along X
    const prof = [[rr, -w / 2], [r * 0.94, -w / 2], [r, -w * 0.32], [r, w * 0.32], [r * 0.94, w / 2], [rr, w / 2]].map((p) => new THREE.Vector2(p[0], p[1]));
    const tg = new THREE.LatheGeometry(prof, U.lowDetail ? 14 : 22);
    m.add(tg, 0x141414, U.mat4(0, 0, 0, 0, 0, R)); tg.dispose();
    if (o.whitewall) for (const s of [-1, 1]) m.cyl(r * 0.86, r * 0.86, 0.006, 0xf2f2f2, s * (w / 2 + 0.002), 0, 0, 0, 0, R, 22);
    // barrel + brake disc + caliper
    m.cyl(rr * 0.98, rr * 0.98, w * 0.9, 0x2a2a2a, 0, 0, 0, 0, 0, R, 18);
    if (!o.bike) m.cyl(rr * 0.78, rr * 0.78, w * 0.3, 0x6a6a6a, 0, 0, 0, 0, 0, R, 18);
    if (o.caliper) m.box(w * 0.4, rr * 0.5, rr * 0.35, o.caliper, 0, rr * 0.55, 0);
    for (const s of [-1, 1]) {
      const fx = s * (w / 2 - 0.01);
      m.cyl(rr, rr * 0.96, 0.02, rc, fx, 0, 0, 0, 0, R, 22);          // rim lip
      m.cyl(rr * 0.2, rr * 0.2, 0.04, U.mul(rc, 0.7), fx, 0, 0, 0, 0, R, 10); // hub
      if (o.bike) { for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI; m.box(0.008, rr * 1.9, 0.008, 0xb0b0b0, fx * 0.5, 0, 0, a, 0, 0); } continue; }
      const style = o.rim || 'five';
      if (style === 'steel') { m.cyl(rr * 0.85, rr * 0.85, 0.03, 0x9aa0a6, fx, 0, 0, 0, 0, R, 18); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; m.cyl(rr * 0.07, rr * 0.07, 0.035, 0x333333, fx, Math.sin(a) * rr * 0.5, Math.cos(a) * rr * 0.5, 0, 0, R, 6); } }
      else {
        const n = style === 'multi' ? 10 : style === 'mesh' ? 14 : style === 'split' ? 6 : 5;
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2;
          if (style === 'split') for (const da of [-0.1, 0.1]) m.box(0.03, rr * 0.82, rr * 0.07, rc, fx, Math.sin(a + da) * rr * 0.48, Math.cos(a + da) * rr * 0.48, a + da, 0, 0);
          else m.box(0.03, rr * 0.82, rr * (style === 'five' ? 0.2 : style === 'mesh' ? 0.05 : 0.1), rc, fx, Math.sin(a) * rr * 0.48, Math.cos(a) * rr * 0.48, a + (style === 'mesh' ? 0.5 : 0), 0, 0);
        }
        if (style === 'mesh') for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; m.box(0.03, rr * 0.82, rr * 0.05, rc, fx, Math.sin(a) * rr * 0.48, Math.cos(a) * rr * 0.48, a - 0.5, 0, 0); }
        for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + 0.3; m.cyl(0.012, 0.012, 0.045, 0x222222, fx, Math.sin(a) * rr * 0.13, Math.cos(a) * rr * 0.13, 0, 0, R, 5); }
      }
    }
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
  // double-sided pane (glass seen from inside and out)
  function pane(m, a, b, c, d) { panel(m, a, b, c, d, 0xffffff, null); panel(m, a, d, c, b, 0xffffff, null); }
  function extrude(m, pts, width, col, x0, bevel, segs) {
    const sh = new THREE.Shape();
    sh.moveTo(pts[0][0], pts[0][1]);
    for (let k = 1; k < pts.length; k++) sh.lineTo(pts[k][0], pts[k][1]);
    const b = bevel === undefined ? 0.05 : bevel;
    const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.01, width - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: segs || 3, curveSegments: 6 });
    m.add(g, col, U.mat4(x0 + width - b, 0, 0, 0, -Math.PI / 2, 0));
    g.dispose();
  }
  // a box strut between two (z,y) points at a given x
  function strut(m, x, a, b, w, d, col) {
    const dz = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dz, dy);
    m.box(w, len, d, col, x, (a[1] + b[1]) / 2, (a[0] + b[0]) / 2, Math.atan2(dz, dy), 0, 0);
  }

  // ------------------------------------------------------------------ cars
  function buildCarBody(T, color, m, lm, gm, im) {
    const { L, W, H, belt, hood, ws, roof, rw, deck } = T;
    const zf = L / 2, zr = -L / 2, cl = T.style === 'bus' ? 0.45 : 0.3;
    const dark = 0x161618, trim = T.chrome ? chromeCol : 0x1e1e20;
    const st = T.style;
    const nose = st === 'sports' ? 0.1 : st === 'fastback' || st === 'coupe' || st === 'convertible' ? 0.14 : st === 'boxy' || st === 'van' || st === 'bus' ? 0.0 : 0.08;
    const zw = zf - hood, zroof0 = zw - ws, zroof1 = zroof0 - roof, zrear = zroof1 - rw;
    const lowerCol = T.police ? 0xf2f2f2 : color;
    const hollow = !(st === 'van' || st === 'bus');
    const cw = W - (st === 'van' || st === 'bus' || st === 'boxy' ? 0.06 : 0.2);
    const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    // lower body profile (z, y) with wheel arch cut-outs approximated by arches added below
    const lower = [[zr + 0.12, cl], [zf - 0.12, cl], [zf, cl + 0.16], [zf, belt - nose - 0.1], [zf - 0.2, belt - nose], [zw, belt]];
    if (st === 'pickup') lower.push([zroof1, belt], [zroof1 - 0.02, deck], [zr + 0.05, deck], [zr, deck - 0.12], [zr, cl + 0.16]);
    else if (st === 'convertible') lower.push([zroof1 - 0.2, belt], [zrear, deck], [zr + 0.15, deck - 0.03], [zr, deck - 0.15], [zr, cl + 0.16]);
    else lower.push([zrear, deck], [zr + 0.15, deck - 0.03], [zr, deck - 0.15], [zr, cl + 0.16]);
    extrude(m, lower, W, lowerCol, -W / 2, st === 'bus' ? 0.04 : 0.08, 3);
    const top = lower.filter((p) => p[1] > cl + 0.2).sort((p, q) => p[0] - q[0]);
    const bodyH = (z) => {
      if (z <= top[0][0]) return top[0][1];
      for (let k = 1; k < top.length; k++) if (z <= top[k][0]) { const a = top[k - 1], b = top[k], t = (z - a[0]) / Math.max(1e-3, b[0] - a[0]); return Math.max(a[1], b[1]) > 5 ? 9 : a[1] + (b[1] - a[1]) * t; }
      return top[top.length - 1][1];
    };
    // character line along the flank + wheel arch flares
    const wzF = st === 'bus' ? L / 2 - 1.6 : L / 2 - T.wr - 0.42, wzR = st === 'bus' ? -L / 2 + 2.2 : -(L / 2 - T.wr - 0.45);
    for (const s of [-1, 1]) {
      m.box(0.012, 0.025, L - 0.9, U.mul(lowerCol, 0.82), s * (W / 2 + 0.006), belt - 0.18, 0.05);
      for (const z of [wzF, wzR]) {
        if (bodyH(z) < 2 * T.wr + 0.14) continue;
        const tg = new THREE.TorusGeometry(T.wr + 0.06, 0.045, 6, 16, Math.PI);
        // squash the flare so it never pokes above a low hood / deck
        const fy = U.clamp((bodyH(z) - 0.06 - T.wr) / (T.wr + 0.06), 0.35, 1);
        m.add(tg, T.style === 'boxy' || T.cls === 'Pickup' ? 0x1a1a1a : U.mul(lowerCol, 0.6), U.mat4(s * (W / 2 - 0.01), T.wr, z, 0, Math.PI / 2, 0, 1, fy, 1)); tg.dispose();
        m.box(0.03, 0.02, 0.02, 0x0a0a0a, s * (W / 2), T.wr, z); // arch shadow anchor
      }
    }
    // inner wheel-well darkness so tyres read as recessed
    for (const s of [-1, 1]) for (const z of [wzF, wzR]) { if (bodyH(z) < 2 * T.wr + 0.14) continue; const wr2 = Math.min(T.wr + 0.04, bodyH(z) - T.wr - 0.05); m.cyl(wr2, wr2, 0.02, 0x080808, s * (W / 2 - 0.3), T.wr, z, 0, 0, Math.PI / 2, 14); }

    const out = { cl, zw, zroof0, zroof1, zrear, cw, hollow };
    if (!hollow) {
      // solid cabin (vans, buses) with dark glass
      const cabin = [[zw, belt - 0.02], [zroof0, H], [zroof1, H], [zrear, deck - 0.02]];
      extrude(m, cabin, cw, T.police ? 0xf2f2f2 : color, -cw / 2, 0.05);
      const glass = 0x1b2633, gx = cw / 2 - 0.08, sx = cw / 2 + 0.012;
      const wsA = lerp([zw, belt], [zroof0, H], 0.08), wsB = lerp([zw, belt], [zroof0, H], 0.92);
      panel(m, [-gx, wsA[1] + 0.01, wsA[0] + 0.01], [gx, wsA[1] + 0.01, wsA[0] + 0.01], [gx, wsB[1] + 0.01, wsB[0] + 0.01], [-gx, wsB[1] + 0.01, wsB[0] + 0.01], glass, [0, ws, H - belt]);
      for (const s of [-1, 1]) {
        const x = s * sx, o = [s, 0, 0], b0 = belt + 0.06, t0 = H - 0.07;
        const fz0 = lerp([zw, belt], [zroof0, H], 0.15)[0], fz1 = zroof0 - 0.05, bz = zroof0 - 1.1;
        panel(m, [x, b0, fz0], [x, t0, fz1], [x, t0, bz + 0.06], [x, b0, bz + 0.06], glass, o);
        if (st === 'bus') panel(m, [x, 1.5, bz - 0.06], [x, 2.6, bz - 0.06], [x, 2.6, zr + 0.6], [x, 1.5, zr + 0.6], glass, o);
        if (T.armored) { for (let k = 0; k < 7; k++) m.cyl(0.03, 0.03, 0.02, 0x3a4a3a, x, 1.4 + (k % 2) * 0.6, zroof0 - 1.5 - k * 0.5, 0, 0, Math.PI / 2, 6); m.box(0.01, 0.4, 1.4, 0xd4a017, s * (W / 2 + 0.01), 1.7, -0.8); }
      }
      out.seat = { x: 0.42, z: zroof0 - 0.45, top: H - 0.1 };
    } else {
      // hollow cabin: roof, pillars, frames, tinted glass and an interior
      const conv = st === 'convertible';
      const A = [zw, belt], B = conv ? lerp([zw, belt], [zroof0, H], 0.55) : [zroof0, H], Cc = [zroof1, H];
      const Dp = st === 'pickup' ? [zroof1, belt] : [zrear, deck];
      const bz = st === 'coupe' || st === 'sports' || st === 'fastback' || conv ? zroof0 - roof * 0.62 : (zroof0 + zroof1) / 2;
      const px = cw / 2 - 0.045, bodyC = T.police ? 0xf2f2f2 : color;
      const frameC = T.chrome ? chromeCol : 0x101012;
      if (!conv) {
        extrude(m, [[zroof0 - 0.02, H - 0.07], [zroof0 + 0.08, H], [zroof1 - 0.08, H], [zroof1 + 0.02, H - 0.07]], cw, T.police ? 0xf2f2f2 : (T.cls === 'Sports' || T.ev) ? 0x111111 : bodyC, -cw / 2, 0.03, 2);
        if (T.cls === 'Luxury SUV' || T.ev) pane(gm, [-cw / 2 + 0.25, H + 0.004, zroof0 - 0.15], [cw / 2 - 0.25, H + 0.004, zroof0 - 0.15], [cw / 2 - 0.25, H + 0.004, zroof0 - roof * 0.6], [-cw / 2 + 0.25, H + 0.004, zroof0 - roof * 0.6]);
      }
      for (const s of [-1, 1]) {
        const x = s * px;
        strut(m, x, [A[0], A[1] - 0.02], [B[0], B[1]], 0.08, 0.09, conv ? frameC : bodyC);   // A pillar
        if (!conv) {
          strut(m, x, [bz, belt], [bz, H - 0.02], 0.07, 0.11, frameC);                       // B pillar
          strut(m, x, [Cc[0] + 0.02, H - 0.03], [Dp[0], Dp[1]], 0.09, st === 'sedan' || st === 'suv' || st === 'boxy' ? 0.2 : 0.14, bodyC); // C pillar
          strut(m, x, [B[0], H - 0.03], [Cc[0], H - 0.03], 0.06, 0.05, bodyC);               // roof rail
          // window trim
          strut(m, s * (px + 0.03), [A[0], belt + 0.015], [Dp[0] + (st === 'pickup' ? 0 : 0.1), belt + 0.015], 0.02, 0.03, T.chrome ? chromeCol : 0x111111);
        }
        // side glass
        const gxs = s * (px + 0.005);
        const aB = lerp(A, B, 0.06);
        pane(gm, [gxs, belt + 0.02, aB[0]], [gxs, B[1] - 0.04, B[0] - 0.02], [gxs, conv ? B[1] - 0.04 : H - 0.04, conv ? B[0] - 0.02 : bz + 0.04], [gxs, belt + 0.02, bz + 0.04]);
        if (!conv) {
          const rz1 = st === 'pickup' ? Cc[0] + 0.06 : lerp(Dp, Cc, 0.25)[0];
          pane(gm, [gxs, belt + 0.02, bz - 0.04], [gxs, H - 0.04, bz - 0.04], [gxs, H - 0.04, Cc[0] - 0.02], [gxs, st === 'pickup' ? belt + 0.02 : lerp(Dp, Cc, 0.25)[1], rz1]);
        }
        // mirror on a stalk
        m.box(0.12, 0.025, 0.04, dark, s * (W / 2 + 0.0), belt + 0.06, zw - 0.12);
        m.box(0.1, 0.09, 0.13, T.police ? 0x111111 : bodyC, s * (W / 2 + 0.08), belt + 0.1, zw - 0.14);
        m.box(0.004, 0.07, 0.1, 0x8aa0b4, s * (W / 2 + 0.035), belt + 0.1, zw - 0.18);
      }
      // windshield + rear glass
      const wA = lerp(A, B, 0.04), wB = lerp(A, B, 0.97);
      pane(gm, [-px, wA[1], wA[0]], [px, wA[1], wA[0]], [px, wB[1], wB[0]], [-px, wB[1], wB[0]]);
      if (conv) { strut(m, 0, [B[0], B[1]], [B[0] - 0.01, B[1]], cw - 0.04, 0.06, frameC); }
      else if (st === 'pickup') pane(gm, [-px, belt + 0.06, Cc[0] + 0.03], [px, belt + 0.06, Cc[0] + 0.03], [px, H - 0.06, Cc[0] + 0.03], [-px, H - 0.06, Cc[0] + 0.03]);
      else { const rA = lerp(Dp, Cc, 0.05), rB = lerp(Dp, Cc, 0.95); pane(gm, [-px + 0.08, rA[1], rA[0]], [px - 0.08, rA[1], rA[0]], [px - 0.08, rB[1], rB[0]], [-px + 0.08, rB[1], rB[0]]); }
      // wipers
      for (const xo of [-0.35, 0.25]) m.box(0.5, 0.012, 0.02, 0x0a0a0a, xo, wA[1] + 0.02, wA[0] - 0.02, 0, 0, 0.12);
      // interior: tub, dash, wheel, seats, console
      const inC = 0x262629, seatC = T.cls === 'Luxury SUV' || T.cls === 'Sports' || T.ev ? 0x6a3a22 : T.police ? 0x1a1a1a : 0x2e2e33;
      im.box(cw - 0.12, 0.012, Math.abs(zw - (conv ? zroof1 : Dp[0])) - 0.1, inC, 0, belt + 0.006, (zw + (conv ? zroof1 : Dp[0])) / 2);
      im.box(cw - 0.14, 0.16, 0.4, 0x1c1c1f, 0, belt + 0.08, zw - 0.18);
      lm.box(0.22, 0.06, 0.01, T.ev ? 0x5ad1ff : 0x9ad0ff, 0.36, belt + 0.15, zw - 0.385);
      if (T.ev) lm.box(0.3, 0.18, 0.01, 0x3a8ad1, 0, belt + 0.2, zw - 0.33, -0.3, 0, 0);
      const swg = new THREE.TorusGeometry(0.16, 0.022, 6, 16);
      im.add(swg, 0x111111, U.mat4(0.36, belt + 0.24, zw - 0.52, -0.95, 0, 0)); swg.dispose();
      im.cyl(0.025, 0.025, 0.25, 0x111111, 0.36, belt + 0.17, zw - 0.42, -0.95 + Math.PI / 2 + 0.6, 0, 0, 6);
      im.box(0.18, 0.12, Math.min(1.0, roof * 0.7), 0x1c1c1f, 0, belt + 0.06, zroof0 - 0.4);
      // seats stand on the floor (not the beltline) and are squashed to fit under low roofs
      const sBase = cl + 0.15, sk = U.clamp((H - 0.1 - sBase) / 0.9, 0.55, 1);
      const seat = (x, z, wdt) => {
        im.box(wdt, 0.12, 0.45, U.mul(seatC, 0.9), x, sBase + 0.2 * sk, z + 0.24);
        im.box(wdt, 0.6 * sk, 0.11, seatC, x, sBase + 0.56 * sk, z, -0.18, 0, 0);
        im.box(wdt * 0.55, 0.15 * sk, 0.1, seatC, x, sBase + 0.86 * sk, z - 0.08, -0.12, 0, 0);
      };
      const fz = zroof0 - (conv ? 0.15 : 0.62);
      seat(0.36, fz, 0.44); seat(-0.36, fz, 0.44);
      if (!conv && roof > 1.15 && st !== 'pickup') seat(0, fz - 0.9, cw - 0.3);
      if (conv) for (const s of [-1, 1]) m.sphere(0.24, 0.18, 0.5, bodyC, s * 0.36, deck - 0.02, fz - 0.55);
      out.seat = { x: 0.36, z: fz + 0.18, top: conv ? belt + 0.92 : H - 0.06 };
    }
    // ---- front: grille, bumper, lip, plate, headlights / DRLs, fog lights
    const fy = belt - nose - 0.25;
    const big = st === 'pickup' || st === 'suv' || st === 'van' || T.armored;
    m.box(W * (big ? 0.62 : 0.45), big ? 0.36 : 0.16, 0.04, T.chrome ? chromeCol : 0x0e0e10, 0, fy, zf + 0.005);
    if (big || T.chrome) for (let k = 0; k < 4; k++) m.box(W * 0.6, 0.02, 0.05, chromeCol, 0, fy - 0.14 + k * 0.09, zf + 0.01);
    else for (let k = 0; k < 3; k++) m.box(W * 0.43, 0.012, 0.045, 0x2a2a2c, 0, fy - 0.05 + k * 0.05, zf + 0.01);
    m.box(W + 0.02, 0.2, 0.14, big || st === 'boxy' ? 0x2a2a2c : U.mul(lowerCol, 0.92), 0, cl + 0.1, zf - 0.03);
    m.box(W * 0.85, 0.035, 0.08, 0x0e0e10, 0, cl + 0.01, zf + 0.02);                 // lip splitter
    m.box(W + 0.02, 0.2, 0.14, U.mul(lowerCol, 0.92), 0, cl + 0.1, zr + 0.03);
    m.box(W * 0.6, 0.06, 0.1, 0x0e0e10, 0, cl + 0.02, zr - 0.02);                    // diffuser
    for (let k = -2; k <= 2; k++) m.box(0.01, 0.06, 0.08, 0x1a1a1a, k * 0.18, cl + 0.05, zr - 0.04);
    for (const z of [zr - 0.045, zf + 0.04]) { m.box(0.34, 0.12, 0.012, 0xf4f4ee, 0, cl + 0.24, z); m.box(0.34, 0.025, 0.014, 0x1d4ed8, 0, cl + 0.29, z); }
    const hlY = belt - nose - 0.1;
    for (const s of [-1, 1]) {
      const hx = s * (W / 2 - (st === 'boxy' ? 0.3 : 0.27));
      if (st === 'boxy') { m.cyl(0.12, 0.12, 0.04, chromeCol, hx, hlY, zf + 0.0, Math.PI / 2, 0, 0, 14); lm.cyl(0.1, 0.1, 0.05, 0xfff7e0, hx, hlY, zf + 0.005, Math.PI / 2, 0, 0, 14); }
      else {
        m.box(0.38, 0.13, 0.04, 0x202024, hx, hlY, zf + 0.0);
        lm.box(0.16, 0.08, 0.05, 0xfffaf0, hx - s * 0.08, hlY, zf + 0.012);
        lm.box(0.1, 0.07, 0.05, 0xf0f6ff, hx + s * 0.08, hlY, zf + 0.012);
        if (T.led || T.cls === 'Sports' || T.cls === 'Luxury SUV') lm.box(0.34, 0.018, 0.05, 0xe8f4ff, hx, hlY - 0.065, zf + 0.012);
      }
      lm.box(0.08, 0.05, 0.03, 0xfff0c0, s * (W / 2 - 0.25), cl + 0.12, zf + 0.04);  // fog
      // taillights
      m.box(0.34, 0.13, 0.04, 0x1a0505, s * (W / 2 - 0.25), deck - 0.15, zr + 0.0);
      lm.box(0.3, 0.09, 0.05, 0xd00a0a, s * (W / 2 - 0.25), deck - 0.15, zr - 0.012);
      lm.box(0.08, 0.05, 0.05, 0xf4f4f4, s * (W / 2 - 0.45), deck - 0.2, zr - 0.012);
      // door handles (flush)
      m.box(0.012, 0.025, 0.13, T.chrome ? chromeCol : 0x111111, s * (W / 2 + 0.006), belt - 0.1, zroof0 - 0.3);
      if (st === 'sedan' || st === 'suv' || st === 'boxy' || st === 'hatch') m.box(0.012, 0.025, 0.13, T.chrome ? chromeCol : 0x111111, s * (W / 2 + 0.006), belt - 0.1, (zroof0 + zroof1) / 2 - 0.25);
      // door seams
      m.box(0.006, belt - cl - 0.15, 0.012, 0x0a0a0a, s * (W / 2 + 0.004), (belt + cl) / 2 + 0.05, zroof0 + 0.02);
      if (st === 'sedan' || st === 'suv' || st === 'hatch' || st === 'boxy') m.box(0.006, belt - cl - 0.15, 0.012, 0x0a0a0a, s * (W / 2 + 0.004), (belt + cl) / 2 + 0.05, (zroof0 + zroof1) / 2);
      m.box(0.02, 0.07, L - 1.6, 0x111111, s * (W / 2 + 0.004), cl + 0.05, 0);       // side skirt
    }
    if (T.led || T.ev || st === 'fastback') lm.box(W * 0.62, 0.025, 0.04, 0xd00a0a, 0, deck - 0.1, zr - 0.01);
    if (T.chrome) m.box(W - 0.1, 0.03, 0.03, chromeCol, 0, belt - 0.05, zr + 0.02);
    // ---- extras
    if (T.scoop) { m.box(0.5, 0.08, 0.6, 0x111111, 0, belt - nose * 0.4 + 0.02, zf - hood * 0.5); m.box(0.4, 0.05, 0.02, 0x050505, 0, belt - nose * 0.4 + 0.04, zf - hood * 0.5 + 0.3); }
    if (T.stripes) { const h0 = belt - nose, h1 = belt; for (const o of [-0.16, 0.16]) panel(m, [o - 0.08, h0 + 0.012, zf - 0.2], [o + 0.08, h0 + 0.012, zf - 0.2], [o + 0.08, h1 + 0.012, zw], [o - 0.08, h1 + 0.012, zw], 0xf8f9fa, [0, 1, 0]); }
    if (T.spoiler === 'wing') { m.box(W * 0.85, 0.04, 0.3, 0x111111, 0, deck + 0.28, zr + 0.25); for (const s of [-1, 1]) { m.box(0.04, 0.26, 0.12, 0x111111, s * W * 0.3, deck + 0.13, zr + 0.25); m.box(0.02, 0.12, 0.34, 0x111111, s * W * 0.425, deck + 0.3, zr + 0.25); } }
    if (T.spoiler === 'lip') m.box(W * 0.8, 0.05, 0.15, 0x111111, 0, deck + 0.02, zr + 0.12);
    if (st === 'pickup') { m.box(W - 0.24, 0.02, Math.max(0.1, zroof1 - zr - 0.25), 0x222222, 0, deck - 0.3, (zroof1 + zr) / 2); m.box(W - 0.2, 0.32, 0.06, color, 0, deck - 0.16, zr + 0.07); for (const s of [-1, 1]) m.box(0.08, 0.06, zroof1 - zr - 0.1, U.mul(color, 0.9), s * (W / 2 - 0.04), deck + 0.02, (zroof1 + zr) / 2); }
    if (st === 'boxy') { m.cyl(0.4, 0.4, 0.22, 0x161616, 0, 1.15, zr - 0.15, Math.PI / 2, 0, 0, 16); for (const s of [-1, 1]) m.box(0.05, 0.05, roof * 0.8, 0x111111, s * (cw / 2 - 0.1), H + 0.06, (zroof0 + zroof1) / 2); m.box(W * 0.9, 0.08, 0.1, 0x222222, 0, cl + 0.25, zf + 0.08); }
    if (st === 'suv' || st === 'van') for (const s of [-1, 1]) m.box(0.05, 0.05, roof * 0.7, T.chrome ? chromeCol : 0x111111, s * (cw / 2 - 0.12), H + 0.05, (zroof0 + zroof1) / 2);
    if (T.taxi) { m.box(0.7, 0.24, 0.26, 0xffffff, 0, H + 0.12, (zroof0 + zroof1) / 2); lm.box(0.62, 0.14, 0.28, 0xffe066, 0, H + 0.12, (zroof0 + zroof1) / 2); for (const s of [-1, 1]) for (let k = 0; k < 10; k++) m.box(0.012, 0.06, 0.12, k % 2 ? 0x111111 : 0xf2f2f2, s * (W / 2 + 0.012), belt - 0.25, -0.6 + k * 0.12); }
    if (T.police) { for (const s of [-1, 1]) { m.box(0.012, belt - cl - 0.25, 1.9, 0x14213d, s * (W / 2 + 0.008), (belt + cl) / 2 + 0.05, (zroof0 + zroof1) / 2); m.box(0.014, 0.08, 1.2, 0xd4a017, s * (W / 2 + 0.01), belt - 0.15, (zroof0 + zroof1) / 2); } m.box(W * 0.7, 0.35, 0.08, 0x111111, 0, cl + 0.35, zf + 0.1); for (let k = -2; k <= 2; k++) m.box(0.04, 0.35, 0.1, 0x222222, k * 0.25, cl + 0.35, zf + 0.12); }
    if (st === 'bus') { for (const s of [-1, 1]) m.box(0.01, 0.25, L - 1, 0xf2f2f2, s * (W / 2 + 0.01), 1.2, 0); lm.box(1.6, 0.25, 0.04, 0xffb000, 0, H - 0.25, zf + 0.01); }
    if (!T.ev) {
      m.cyl(0.045, 0.04, 0.2, 0x8a8a8a, W / 2 - 0.35, cl + 0.05, zr - 0.04, Math.PI / 2, 0, 0, 10);
      if (T.cls === 'Muscle' || T.cls === 'Sports' || T.cls === 'Convertible') m.cyl(0.045, 0.04, 0.2, 0x8a8a8a, -W / 2 + 0.35, cl + 0.05, zr - 0.04, Math.PI / 2, 0, 0, 10);
    }
    if (!T.police && !T.taxi && st !== 'bus') m.cyl(0.004, 0.003, 0.4, 0x111111, -cw / 2 + 0.2, (hollow ? H : H) + 0.18, zroof1 + 0.1, -0.2, 0, 0, 4);
    return out;
  }

  // ------------------------------------------------------------------ motorcycles
  function buildBikeBody(T, color, m, lm) {
    const dark = 0x1b1b1d, chrome = chromeCol, st = T.bikeStyle;
    const r = T.wr, wz = T.L / 2 - r - 0.02;
    // frame, engine block with cylinders + fins, swingarm
    m.box(0.22, 0.3, 0.46, 0x2a2a2c, 0, r + 0.12, 0.0);
    for (let k = 0; k < 4; k++) m.box(0.26, 0.012, 0.3, 0x55585e, 0, r + 0.02 + k * 0.07, 0.02);
    m.cyl(0.07, 0.07, 0.3, chrome, 0.12, r + 0.12, 0.05, 0, 0, Math.PI / 2, 12);
    m.box(0.06, 0.06, 1.0, st === 'cruiser' ? chrome : 0x333333, 0, r + 0.36, 0.0, -0.1, 0, 0);
    for (const s of [-1, 1]) m.box(0.03, 0.05, 0.6, 0x333333, s * 0.08, r + 0.03, -wz * 0.5, 0.05, 0, 0);
    m.cyl(0.03, 0.03, 0.25, 0x8a2020, 0.06, r + 0.25, -0.35, 0.6, 0, 0, 8); // rear shock
    // fork + handlebar + gauges + mirrors
    const fz = wz - 0.12;
    for (const s of [-1, 1]) m.cyl(0.025, 0.022, 0.75, chrome, s * 0.08, r + 0.32, fz, -0.35, 0, 0, 10);
    m.cyl(0.018, 0.018, st === 'cruiser' ? 0.85 : 0.65, dark, 0, r + 0.72, fz - 0.15, 0, 0, Math.PI / 2, 8);
    for (const s of [-1, 1]) { m.cyl(0.022, 0.022, 0.1, 0x111111, s * (st === 'cruiser' ? 0.38 : 0.28), r + 0.72, fz - 0.15, 0, 0, Math.PI / 2, 8); m.cyl(0.006, 0.006, 0.18, dark, s * 0.2, r + 0.82, fz - 0.15, 0, 0, s * 0.3, 4); m.box(0.07, 0.04, 0.01, 0x8aa0b4, s * 0.24, r + 0.91, fz - 0.15); }
    m.cyl(0.04, 0.04, 0.03, 0x111111, 0, r + 0.78, fz - 0.08, -1.0, 0, 0, 10);
    if (st === 'cruiser') for (const s of [-1, 1]) m.cyl(0.018, 0.018, 0.2, dark, s * 0.4, r + 0.8, fz - 0.15, 0, 0, 0, 6);
    // tank + seat + tail
    m.sphere(0.17, 0.12, 0.26, color, 0, r + 0.52, 0.18);
    m.box(0.02, 0.06, 0.12, 0xf2f2f2, 0.17, r + 0.52, 0.18);
    m.box(0.02, 0.06, 0.12, 0xf2f2f2, -0.17, r + 0.52, 0.18);
    m.box(0.24, 0.07, 0.5, 0x161616, 0, r + 0.47, -0.25);
    if (st === 'sport') {
      m.box(0.42, 0.38, 0.4, color, 0, r + 0.5, fz - 0.05, -0.5, 0, 0);
      m.box(0.32, 0.2, 0.05, 0x1b2633, 0, r + 0.75, fz - 0.12, -0.9, 0, 0);
      m.box(0.26, 0.12, 0.55, color, 0, r + 0.52, -0.6, 0.25, 0, 0);
      for (const s of [-1, 1]) { m.box(0.03, 0.3, 0.55, color, s * 0.18, r + 0.25, 0.05); m.box(0.032, 0.05, 0.4, 0x111111, s * 0.18, r + 0.2, 0.05); }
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
    m.cyl(0.045, 0.04, 0.7, chrome, 0.16, r + (st === 'sport' ? 0.35 : 0.08), -0.45, Math.PI / 2 - (st === 'sport' ? 0.35 : 0.05), 0, 0, 12);
    lm.box(0.14, 0.1, 0.06, 0xfff7e0, 0, r + (st === 'sport' ? 0.55 : 0.62), fz + 0.12);
    lm.box(0.12, 0.05, 0.04, 0xd00a0a, 0, r + 0.5, -T.L / 2 + 0.12);
    return { wz };
  }

  // ------------------------------------------------------------------ seated driver dummies (one merged mesh per car)
  const dummyCache = [];
  function driverDummy() {
    if (dummyCache.length < 8) {
      const ch = new MC.Char({ hat: Math.random() < 0.3 ? 'cap' : null });
      for (let k = 0; k < 40; k++) ch.animate(0.05, 0, 5, 0);
      ch.group.updateMatrixWorld(true);
      const P = [], N = [], Cc = [], I = [];
      let base = 0;
      const nm = new THREE.Matrix3();
      ch.group.traverse((o) => {
        if (!o.isMesh || !o.userData.part || o.userData.part.startsWith('leg')) return;
        const g = o.geometry, pos = g.attributes.position, nor = g.attributes.normal, col = g.attributes.color;
        const mw = o.matrixWorld; nm.getNormalMatrix(mw);
        const v = new THREE.Vector3();
        for (let k = 0; k < pos.count; k++) {
          v.set(pos.getX(k), pos.getY(k), pos.getZ(k)).applyMatrix4(mw); P.push(v.x, v.y, v.z);
          v.set(nor.getX(k), nor.getY(k), nor.getZ(k)).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z);
          Cc.push(col.getX(k), col.getY(k), col.getZ(k));
        }
        for (let k = 0; k < g.index.count; k++) I.push(base + g.index.getX(k));
        base += pos.count;
      });
      ch.dispose();
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3));
      geo.setIndex(I); geo.computeBoundingSphere();
      dummyCache.push(geo);
      return geo;
    }
    return U.pick(dummyCache);
  }
  MC.seatChar = function (ch, seat) {
    // pose a (sitting) character so its head clears the roof; returns scale used
    const s = U.clamp((seat.top - 0.12) / 1.5, 0.78, 1.0);
    return { y: seat.top - 0.06 - 1.48 * s, s };
  };

  // ------------------------------------------------------------------ build
  MC.buildCar = function (type, color, mods) {
    const T = CARS[type];
    mods = mods || {};
    mats();
    const m = new Merge(), lm = new Merge(), gm = new Merge(), im = new Merge();
    const group = new THREE.Group();
    const wheels = [];
    let bar = null, seat = null, glass = null, driverMesh = null;
    if (T.bike) {
      const { wz } = buildBikeBody(T, color, m, lm);
      for (const [z, front] of [[wz, true], [-wz, false]]) {
        const w = new THREE.Mesh(wheelGeo(T.wr, 0.13, { bike: true }), trimMat);
        w.position.set(0, T.wr, z); w.rotation.order = 'YXZ'; w.castShadow = true;
        group.add(w); wheels.push({ m: w, front });
      }
    } else {
      const info = buildCarBody(T, color, m, lm, gm, im);
      seat = info.seat;
      const wz = T.style === 'bus' ? T.L / 2 - 1.6 : T.L / 2 - T.wr - 0.42;
      const wzr = T.style === 'bus' ? -T.L / 2 + 2.2 : -(T.L / 2 - T.wr - 0.45);
      const rim = mods.rim || T.rim || (T.cls === 'Sports' ? 'split' : T.cls === 'Muscle' ? 'five' : T.cls === 'Luxury SUV' || T.ev ? 'multi' : T.cls === 'Van' || T.cls === 'Bus' || T.cls === 'Taxi' || T.police || T.armored ? 'steel' : T.chrome ? 'mesh' : RIMS[(T.name.length) % 3]);
      const wo = { rim, rimCol: mods.rimCol || (T.cls === 'Sports' ? 0x2a2a2e : null), whitewall: T.whitewall, caliper: T.cls === 'Sports' || T.cls === 'Muscle' || mods.caliper ? (mods.caliper || 0xd00a0a) : 0 };
      for (const s of [-1, 1]) for (const [z, front] of [[wz, true], [wzr, false]]) {
        const w = new THREE.Mesh(wheelGeo(T.wr, 0.26, wo), trimMat);
        w.position.set(s * (T.W / 2 - 0.15), T.wr, z); w.rotation.order = 'YXZ'; w.castShadow = true;
        group.add(w); wheels.push({ m: w, front });
      }
      if (gm.v) { glass = new THREE.Mesh(gm.geometry(), glassMats[U.clamp(mods.tint || (T.police ? 1 : 0), 0, 2)]); glass.renderOrder = 2; group.add(glass); }
      if (im.v) group.add(new THREE.Mesh(im.geometry(), trimMat));
      if (seat && info.hollow) {
        driverMesh = new THREE.Mesh(driverDummy(), MC.charMat || trimMat);
        const sc = MC.seatChar(null, seat);
        driverMesh.scale.setScalar(sc.s); driverMesh.position.set(seat.x, sc.y, seat.z);
        driverMesh.visible = false;
        group.add(driverMesh);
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
      rG.box(1.4, 0.04, 0.32, 0x222222, 0, T.H + 0.005, -0.2);
      const rm = new THREE.Mesh(rG.geometry(), new THREE.MeshBasicMaterial({ color: 0x550000 }));
      const bm = new THREE.Mesh(bG.geometry(), new THREE.MeshBasicMaterial({ color: 0x000055 }));
      group.add(rm, bm);
      bar = { r: rm, b: bm };
    }
    if (!MC.carShadowGeo) { MC.carShadowGeo = new THREE.PlaneGeometry(1, 1); MC.carShadowGeo.rotateX(-Math.PI / 2); MC.carShadowMat = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.38, depthWrite: false, map: glowTex }); }
    const sh = new THREE.Mesh(MC.carShadowGeo, MC.carShadowMat);
    sh.scale.set(T.W + 0.9, 1, T.L + 0.9); sh.position.y = 0.03;
    group.add(sh);
    let glow = null;
    if (mods.glow) {
      glow = new THREE.Mesh(MC.carShadowGeo, new THREE.MeshBasicMaterial({ color: mods.glow, map: glowTex, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.scale.set(T.W + 1.6, 1, T.L + 1.2); glow.position.y = 0.045; group.add(glow);
    }
    return { group, body, bar, wheels, seat, glass, driverMesh, glow };
  };
  MC.isSharedGeo = (g) => g === MC.carShadowGeo || Object.values(wheelCache).includes(g) || dummyCache.includes(g);
  MC.RIMS = RIMS;
})();

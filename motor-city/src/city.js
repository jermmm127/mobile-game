'use strict';
// Procedural Detroit-inspired city: roads, blocks, buildings (exterior + interior), landmarks.
(function () {
  const U = MC.U, M = MC.map, Geo = U.Geo;
  const C = (MC.city = { chunks: [], shops: [], interactions: [], interiors: [], parking: [], robSites: [], cams: [], pumps: [], lamps: [], gangSpots: [], autoBays: [] });

  let mats;
  function makeMaterials() {
    const brick = U.facadeTextures('brick'), tower = U.facadeTextures('tower'), ruin = U.facadeTextures('ruin');
    const signTex = U.signTexture();
    const pbr = !U.lowDetail;
    C.pbr = pbr;
    let fm, L;
    if (pbr) {
      // physically based: glass towers reflect the sky, brick stays matte
      const S = (o) => new THREE.MeshStandardMaterial(o);
      fm = (t, rough, metal, env) => S({ map: t.map, emissiveMap: t.emis, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true, roughnessMap: t.rough, roughness: rough, metalness: metal, envMapIntensity: env });
      L = (o, rough, metal, env) => S(Object.assign(o, { roughness: rough, metalness: metal || 0, envMapIntensity: env || 0.4 }));
      mats = C.mats = {
        plain: L({ vertexColors: true }, 0.78, 0.04, 0.5),
        brick: fm(brick, 1.0, 0.0, 0.55), tower: fm(tower, 1.0, 0.55, 1.15), ruin: fm(ruin, 1.0, 0.0, 0.35),
        sign: L({ map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.35 }, 0.5, 0, 0.3),
        mural: L({ map: U.muralTexture() }, 0.85, 0, 0.4),
        glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
        road: L({ map: U.roadTexture() }, 0.72, 0, 0.55),
        inter: L({ map: U.interTexture() }, 0.72, 0, 0.55),
        walk: L({ map: U.concreteTexture(), vertexColors: true }, 0.86, 0, 0.45),
        water: L({ color: 0x1d4258, transparent: true, opacity: 0.94 }, 0.08, 0.2, 1.4),
        glass: L({ vertexColors: true }, 0.06, 0.85, 1.3),
      };
      return mats;
    }
    fm = (t) => new THREE.MeshLambertMaterial({ map: t.map, emissiveMap: t.emis, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true });
    mats = C.mats = {
      plain: new THREE.MeshLambertMaterial({ vertexColors: true }),
      brick: fm(brick), tower: fm(tower), ruin: fm(ruin),
      sign: new THREE.MeshLambertMaterial({ map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.35 }),
      mural: new THREE.MeshLambertMaterial({ map: U.muralTexture() }),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
      road: new THREE.MeshLambertMaterial({ map: U.roadTexture() }),
      inter: new THREE.MeshLambertMaterial({ map: U.interTexture() }),
      walk: new THREE.MeshLambertMaterial({ map: U.concreteTexture(), vertexColors: true }),
      water: new THREE.MeshPhongMaterial({ color: 0x1d4258, specular: 0x9fc4dd, shininess: 60, transparent: true, opacity: 0.94 }),
      glass: new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: 0x666666 }),
    };
    return mats;
  }

  // ------------------------------------------------------------------ chunk
  function newChunk(i, j) {
    return {
      i, j, cx: M.X(i) + M.P / 2, cz: M.Z(j) + M.P / 2,
      plain: new Geo(false), brick: new Geo(true), tower: new Geo(true), ruin: new Geo(true), sign: new Geo(true), mural: new Geo(true),
      glow: new Geo(false), glass: new Geo(false), walk: new Geo(true), iplain: new Geo(false), iglow: new Geo(false),
      ext: [], int: [],
    };
  }
  function finishChunk(ch, scene) {
    const add = (g, mat, list) => {
      if (g.empty) return;
      const m = g.mesh(mat, true);
      scene.add(m);
      list.push(m);
    };
    add(ch.plain, mats.plain, ch.ext); add(ch.brick, mats.brick, ch.ext); add(ch.tower, mats.tower, ch.ext);
    add(ch.ruin, mats.ruin, ch.ext); add(ch.sign, mats.sign, ch.ext); add(ch.glow, mats.glow, ch.ext);
    add(ch.walk, mats.walk, ch.ext); add(ch.mural, mats.mural, ch.ext); add(ch.glass, mats.glass, ch.ext);
    add(ch.iplain, mats.plain, ch.int); add(ch.iglow, mats.glow, ch.int);
    ['plain', 'brick', 'tower', 'ruin', 'sign', 'mural', 'glow', 'glass', 'walk', 'iplain', 'iglow'].forEach((k) => (ch[k] = null));
    C.chunks.push(ch);
  }

  // ------------------------------------------------------------------ palettes
  const BRICK = [0xc0583a, 0xa84a32, 0xd27a4f, 0x8e3b2c, 0xe0b27a, 0xb39a78, 0x2f7a74, 0xd9c8a8, 0xc94f5c, 0x3e6fa8, 0xe8a23a];
  const TOWER = [0xffffff, 0xdfe8f0, 0xcfdde8, 0xe8e0d0, 0xd0d8e0];
  const SIDING = [0xf2e6c9, 0x9cc9e6, 0xf4d35e, 0x9ed8b4, 0xf7b2a4, 0xc5b3e6, 0xffffff, 0x7fb3d5, 0xe9c46a, 0xf28482, 0xb5d99c];
  const FLOORS = { compound: 0x5c5850, pawn: 0x8a6a4a, bank: 0xe6e0d4, stash: 0x5a4a3a, store: 0xcfcac0, diner: 0xe8e2d0, bar: 0x4a3426, gunshop: 0x6b6158, lobby: 0xd8d4cc, house: 0x8a6440, warehouse: 0x77756f, police: 0x9a9a94, hospital: 0xdfe3e0, station: 0xb8ad98, museum: 0xcfc5b0, casino: 0x5a1830 };

  // ------------------------------------------------------------------ interior frame mapper
  function frame(b) {
    const { x0, z0, x1, z1, door } = b;
    let W, D, map;
    if (door === 's') { W = x1 - x0; D = z1 - z0; map = (u, w) => [x0 + u, z1 - w]; }
    else if (door === 'n') { W = x1 - x0; D = z1 - z0; map = (u, w) => [x1 - u, z0 + w]; }
    else if (door === 'e') { W = z1 - z0; D = x1 - x0; map = (u, w) => [x1 - w, z1 - u]; }
    else { W = z1 - z0; D = x1 - x0; map = (u, w) => [x0 + w, z0 + u]; }
    const rect = (u0, w0, u1, w1) => {
      const a = map(u0, w0), c = map(u1, w1);
      return [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[0], c[0]), Math.max(a[1], c[1])];
    };
    return { W, D, map, rect, door };
  }
  const OUT = { s: [0, 1], n: [0, -1], e: [1, 0], w: [-1, 0] };

  // interior helper bound to a chunk + building
  function interiorKit(ch, F) {
    return {
      F,
      box(u0, w0, u1, w1, y0, y1, col, collide, skip) {
        const r = F.rect(u0, w0, u1, w1);
        ch.iplain.box(r[0], y0, r[1], r[2], y1, r[3], col, skip);
        if (collide) M.addCol(r[0], r[1], r[2], r[3], y0, y1);
      },
      glow(u0, w0, u1, w1, y0, y1, col, skip) {
        const r = F.rect(u0, w0, u1, w1);
        ch.iglow.box(r[0], y0, r[1], r[2], y1, r[3], col, skip === undefined ? 0 : skip);
      },
      pos(u, w) { return F.map(u, w); },
      // heading facing towards the door (w decreasing)
      faceDoor() { const o = OUT[F.door]; return Math.atan2(o[0], o[1]); },
    };
  }

  // ------------------------------------------------------------------ interiors
  const R = Math.random;
  const pk = U.pick;
  // ---------------- robbery sites, CCTV cameras, back rooms ----------------
  function newSite(K, kind, b, payout) {
    const r = K.F.rect(0, 0, K.F.W, K.F.D);
    const s = { id: C.robSites.length, kind, name: (b && b.name) || kind, x0: r[0], z0: r[1], x1: r[2], z1: r[3], cams: [], gh: (b && b.gh) || 4.2, payout: payout || [200, 650], robbedUntil: 0, safeUntil: 0 };
    C.robSites.push(s);
    return s;
  }
  function addCam(K, site, u, w, y) {
    const [x, z] = K.pos(u, w), [cx, cz] = K.pos(K.F.W / 2, K.F.D / 2);
    const cam = { x, y, z, h: Math.atan2(cx - x, cz - z), site, ok: true };
    C.cams.push(cam); site.cams.push(cam);
  }
  function backRoom(K, W, D, b, site) {
    const gh = (b && b.gh) || 4.2, top = gh - 0.3;
    if (W < 9 || D < 10) {
      // tiny shop: recorder lives under the counter
      K.box(W - 1.6, 3.0, W - 0.6, 3.6, 1.1, 1.3, 0x111111, false);
      K.glow(W - 1.55, 2.98, W - 1.25, 3.0, 1.15, 1.2, 0x30ff60);
      site.dvr = K.pos(W - 1.6, 3.9); site.dvrHit = K.pos(W - 1.1, 3.3); site.dvrY = 1.2;
      C.interactions.push({ x: site.dvr[0], z: site.dvr[1], kind: 'dvr', site, label: 'Wipe CCTV footage (hold)' });
      return null;
    }
    const bw = Math.min(6, W * 0.42), bd = Math.min(4.6, D * 0.36), t = 0.12, wc = 0xd8d2c4;
    const du0 = W - bw + 0.5, du1 = du0 + 1.15;
    K.box(W - bw, D - bd - t, du0, D - bd + t, 0.15, top, wc, true);
    K.box(du1, D - bd - t, W - 0.3, D - bd + t, 0.15, top, wc, true);
    K.box(du0, D - bd - t, du1, D - bd + t, 2.35, top, wc, false);
    M.addCol(...K.F.rect(du0, D - bd - t, du1, D - bd + t), 2.35, gh);
    K.box(W - bw - t, D - bd, W - bw + t, D - 0.3, 0.15, top, wc, true);
    K.glow(du0 + 0.15, D - bd - t - 0.03, du1 - 0.15, D - bd - t, 2.4, 2.6, 0xc02020);
    // safe
    K.box(W - 1.35, D - 1.35, W - 0.35, D - 0.35, 0.15, 1.25, 0x34383e, true);
    K.box(W - 1.0, D - 1.38, W - 0.7, D - 1.35, 0.55, 0.85, 0xc0c0c0, false);
    // security desk with CCTV monitors + recorder
    K.box(W - bw + 0.3, D - 1.0, W - bw + 2.8, D - 0.35, 0.15, 0.8, 0x5a4a3a, true);
    K.box(W - bw + 0.4, D - 0.95, W - bw + 1.2, D - 0.5, 0.8, 0.95, 0x111111, false);
    K.glow(W - bw + 0.45, D - 0.97, W - bw + 0.6, D - 0.95, 0.85, 0.9, 0x30ff60);
    for (let k = 0; k < 3; k++) {
      const u = W - bw + 1.25 + k * 0.5;
      K.box(u, D - 0.75, u + 0.46, D - 0.6, 0.95, 1.35, 0x1a1a1a, false);
      K.glow(u + 0.03, D - 0.77, u + 0.43, D - 0.75, 0.99, 1.31, pk([0x6a8aa0, 0x7a9a8a, 0x8a8aa0]));
    }
    K.box(W - bw + 1.0, D - 1.9, W - bw + 1.6, D - 1.3, 0.15, 0.5, 0x222222, false);
    site.safe = K.pos(W - 0.85, D - 1.95); site.safeHit = K.pos(W - 0.85, D - 0.85);
    site.dvr = K.pos(W - bw + 1.5, D - 1.7); site.dvrHit = K.pos(W - bw + 0.8, D - 0.7); site.dvrY = 0.9;
    C.interactions.push({ x: site.safe[0], z: site.safe[1], kind: 'safe', site, label: 'Crack the safe (hold)' });
    C.interactions.push({ x: site.dvr[0], z: site.dvr[1], kind: 'dvr', site, label: 'Wipe CCTV footage (hold)' });
    const rr = K.F.rect(W - bw, D - bd, W, D);
    C.interiors.push({ x0: rr[0], z0: rr[1], x1: rr[2], z1: rr[3], name: 'Back room', h: gh });
    return { bw, bd };
  }
  const INTERIORS = {
    store(K, W, D, b) {
      const wood = 0x7a5232;
      const site = newSite(K, (b && b.robKind) || 'store', b, b && b.robKind === 'gas' ? [150, 500] : [200, 700]);
      const br = backRoom(K, W, D, b, site);
      const bw = br ? br.bw : 0, bd = br ? br.bd : 0;
      addCam(K, site, 0.45, 0.45, ((b && b.gh) || 4.2) - 0.55);
      if (W > 7) addCam(K, site, W - 0.45, D - bd - 0.6, ((b && b.gh) || 4.2) - 0.55);
      K.box(W - 5, 1.8, W - 1, 2.6, 0.15, 1.1, wood, true);
      K.box(W - 3.6, 2.0, W - 3.0, 2.4, 1.1, 1.45, 0x222222, false);
      K.box(W - 5, 1.8, W - 4.2, 5.5, 0.15, 1.1, wood, true);
      const [sx, sz] = K.pos(W - 2.6, 3.8);
      C.shops.push({ x: sx, z: sz, h: K.faceDoor(), role: 'clerk', site, armed: R() < 0.2 ? 'shotgun' : null });
      const [ix, iz] = K.pos(W - 3, 1.2);
      C.interactions.push({ x: ix, z: iz, kind: 'snack', site, label: 'Talk to the clerk' });
      site.register = K.pos(W - 3.3, 2.2);
      const SE = Math.min(W - 6.5, 16);
      for (let w = 5; w < Math.min(D - 3 - bd, 20); w += 3.2) {
        K.box(1.5, w, SE, w + 1, 0.15, 1.7, 0x9a9a9a, true);
        for (let y = 0.5; y < 1.7; y += 0.55) {
          let u = 1.6;
          while (u < SE - 0.1) {
            const len = 1.0 + R() * 1.8;
            const u2 = Math.min(SE - 0.1, u + len);
            K.box(u, w - 0.06, u2, w + 1.06, y, y + 0.3, pk([0xd63c3c, 0x3c7bd6, 0xf0c22c, 0x3cb371, 0xf08a2c, 0xeeeeee, 0x8a2be2]), false, 11);
            u = u2 + 0.08;
          }
        }
      }
      const fe = W - 0.6 - (bw ? bw + 0.2 : 0);
      if (fe > 2) {
        K.box(0.6, D - 1.2, fe, D - 0.35, 0.15, 2.3, 0xdddddd, true);
        for (let u = 1; u < fe - 1.2; u += 1.6) K.glow(u, D - 1.25, u + 1.4, D - 1.2, 0.4, 2.1, pk([0xd7f0ff, 0xc8ffe0, 0xfff1c8]));
      }
    },
    pawn(K, W, D, b) {
      const site = newSite(K, 'pawn', b, [450, 1400]);
      const br = backRoom(K, W, D, b, site);
      const bd = br ? br.bd : 0;
      addCam(K, site, 0.45, 0.45, 3.65); addCam(K, site, W - 0.45, 0.45, 3.65);
      // L-shaped glass display counters with jewelry
      K.box(1.5, 3.2, W - 1.5, 4.0, 0.15, 1.0, 0x2a2a30, true);
      K.box(1.5, 3.15, W - 1.5, 4.05, 1.0, 1.05, 0xa8d8e8, false);
      for (let u = 1.8; u < W - 1.8; u += 0.45) K.glow(u, 3.4, u + 0.12, 3.6, 0.95, 1.0, pk([0xffd700, 0xe0e0e0, 0xff4060, 0x40c0ff]));
      // wall of stuff: guitars, TVs, tools, guns
      for (let u = 1; u < W - 1; u += 1.4) {
        K.box(0.32, 5 + (u % 3), 0.42, 5.3 + (u % 3), 1.0, 2.2, 0x6a3a1a, false);
      }
      for (let w = 5; w < D - 2 - bd; w += 1.8) {
        K.box(0.35, w, 0.6, w + 1.2, 1.4, 2.2, 0x1a1a1a, false);
        K.glow(0.62, w + 0.1, 0.64, w + 1.1, 1.5, 2.1, 0x405070);
      }
      for (let k = 0; k < 4; k++) { const u = 2 + k * 2.2; if (u > W - 3) break; K.box(u, D - bd - 2.2, u + 1.2, D - bd - 1.4, 0.15, 0.9, pk([0x8a6a3a, 0x3a3a3a, 0x7a2a2a]), true); }
      const [sx, sz] = K.pos(W / 2, 5);
      C.shops.push({ x: sx, z: sz, h: K.faceDoor(), role: 'pawnbroker', site, armed: 'shotgun' });
      const [ix, iz] = K.pos(W / 2, 2.4);
      C.interactions.push({ x: ix, z: iz, kind: 'pawn', site, label: 'Talk to the pawnbroker' });
      site.register = K.pos(W / 2 + 1, 3.0);
    },
    bank(K, W, D, b) {
      const gh = b.gh || 7;
      const site = newSite(K, 'bank', b, [1500, 3500]);
      const cw = Math.min(14, D * 0.42);
      K.box(3, cw, W - 5.5, cw + 0.9, 0.15, 1.15, 0x5a3a22, true);
      K.box(W - 3.8, cw, W - 0.3, cw + 0.9, 0.15, 1.15, 0x5a3a22, true);
      K.box(3, cw - 0.05, W - 5.5, cw + 0.95, 1.15, 1.22, 0xece6d8, false);
      for (let u = 3; u < W - 5.5; u += 4) { K.box(u, cw + 0.42, u + 0.07, cw + 0.48, 1.22, 2.7, 0xb0b8c0, false); K.box(u, cw + 0.4, u + 3.9, cw + 0.5, 2.6, 2.7, 0xb0b8c0, false); }
      for (let u = 5; u < W - 6; u += 6) { const [x, z] = K.pos(u, cw + 1.7); C.shops.push({ x, z, h: K.faceDoor(), role: 'teller', site }); }
      { const [x, z] = K.pos(2.2, 2.5); C.shops.push({ x, z, h: K.faceDoor() + Math.PI, role: 'guard', site, armed: 'pistol', cop: true }); }
      { const [x, z] = K.pos(W - 2.2, cw - 2); C.shops.push({ x, z, h: K.faceDoor() - Math.PI / 2, role: 'guard', site, armed: 'smg', cop: true }); }
      for (let k = 1; k <= 3; k++) { const u = (W * k) / 4; K.box(u - 0.6, cw * 0.5 - 0.6, u + 0.6, cw * 0.5 + 0.6, 0.15, gh - 0.3, 0xefe9dc, true); }
      for (let u = 4; u < W - 6; u += 9) { K.box(u, 2.2, u + 3, 2.8, 0.15, 0.55, 0x3a2a1a, true); K.box(u + 3.6, 2.4, u + 4.4, 3.2, 0.15, 0.6, 0x6b4a2a, true); K.box(u + 3.7, 2.5, u + 4.3, 3.1, 0.6, 1.8, 0x2f7a35, false); }
      for (let u = 6; u < W - 7; u += 1.8) K.box(u, cw - 2.6, u + 0.08, cw - 2.52, 0.15, 1.0, 0xc8a040, false);
      K.box(6, cw - 2.6, W - 7, cw - 2.56, 0.95, 1.0, 0x8a1a2a, false);
      // vault room
      const vx0 = W / 2 - 7, vx1 = W / 2 + 7, vz0 = D - 11, top = gh - 0.3, wc = 0x9a9a94;
      K.box(vx0, vz0 - 0.4, W / 2 - 1.7, vz0 + 0.4, 0.15, top, wc, true);
      K.box(W / 2 + 1.7, vz0 - 0.4, vx1, vz0 + 0.4, 0.15, top, wc, true);
      K.box(W / 2 - 1.7, vz0 - 0.4, W / 2 + 1.7, vz0 + 0.4, 3.2, top, wc, false);
      M.addCol(...K.F.rect(W / 2 - 1.7, vz0 - 0.4, W / 2 + 1.7, vz0 + 0.4), 3.2, gh);
      K.box(vx0 - 0.4, vz0, vx0, D - 0.3, 0.15, top, wc, true);
      K.box(vx1, vz0, vx1 + 0.4, D - 0.3, 0.15, top, wc, true);
      // open round vault door, swung against the wall
      K.box(W / 2 + 1.8, vz0 - 3.3, W / 2 + 2.6, vz0 - 0.4, 0.3, 3.2, 0x8a8e94, true);
      K.box(W / 2 + 1.7, vz0 - 2.3, W / 2 + 1.8, vz0 - 1.4, 1.3, 2.2, 0xd0d0d0, false);
      for (let u = vx0 + 0.4; u < vx1 - 0.4; u += 0.5) for (let y = 0.4; y < 3; y += 0.4) K.box(u, D - 0.6, u + 0.46, D - 0.3, y, y + 0.36, (u * 7 + y * 3) % 2 < 1 ? 0xb8a878 : 0xa89868, false);
      for (let k = 0; k < 4; k++) { const u = vx0 + 2 + k * 2.8; K.box(u, D - 5, u + 1.4, D - 4.2, 0.15, 0.8, 0x444444, true); for (let y = 0.8; y < 1.5; y += 0.14) K.box(u + 0.1, D - 4.9, u + 1.3, D - 4.3, y, y + 0.12, 0x3c9a4c, false); }
      const [vx, vz] = K.pos(W / 2, D - 6.5);
      C.interactions.push({ x: vx, z: vz, kind: 'vault', site, label: 'Drill the vault (hold)' });
      site.vault = [vx, vz];
      { const rr = K.F.rect(vx0, vz0, vx1, D); C.interiors.push({ x0: rr[0], z0: rr[1], x1: rr[2], z1: rr[3], name: 'Bank Vault', h: gh }); }
      // security office (back left)
      K.box(0.3, D - 8.2, 5.8, D - 7.9, 0.15, top, 0xd8d2c4, true);
      K.box(7.0, D - 8.2, 9.2, D - 7.9, 0.15, top, 0xd8d2c4, true);
      K.box(5.8, D - 8.2, 7.0, D - 7.9, 2.4, top, 0xd8d2c4, false);
      K.box(9.0, D - 8.2, 9.3, D - 0.3, 0.15, top, 0xd8d2c4, true);
      K.box(0.8, D - 1.1, 6.5, D - 0.4, 0.15, 0.8, 0x4a4a4a, true);
      for (let k = 0; k < 6; k++) { const u = 1 + k * 0.9; K.box(u, D - 0.75, u + 0.85, D - 0.55, 0.9, 1.5, 0x111111, false); K.glow(u + 0.04, D - 0.77, u + 0.81, D - 0.75, 0.95, 1.45, pk([0x6a8aa0, 0x7a9a8a, 0x8a8aa0])); }
      site.dvr = K.pos(3.5, D - 1.8); site.dvrHit = K.pos(3.5, D - 0.7); site.dvrY = 1.1;
      C.interactions.push({ x: site.dvr[0], z: site.dvr[1], kind: 'dvr', site, label: 'Wipe CCTV footage (hold)' });
      { const rr = K.F.rect(0, D - 8, 9.2, D); C.interiors.push({ x0: rr[0], z0: rr[1], x1: rr[2], z1: rr[3], name: 'Security Office', h: gh }); }
      for (const [u, w] of [[0.5, 0.5], [W - 0.5, 0.5], [0.5, cw - 0.5], [W - 0.5, cw + 2], [W / 2, vz0 - 0.6]]) addCam(K, site, u, w, gh - 0.8);
      const [ix, iz] = K.pos(W / 2 - 3, cw - 0.9);
      C.interactions.push({ x: ix, z: iz, kind: 'bank', site, label: 'Talk to the teller' });
      site.register = K.pos(W / 2 - 3, cw - 0.6);
    },
    stash(K, W, D, b) {
      const site = newSite(K, 'stash', b, [700, 2200]);
      site.gang = b.gang;
      K.box(0.4, 1.4, 1.3, 4.4, 0.18, 0.85, 0x3a2a2a, true);
      K.box(2.2, 2.0, 4.2, 3.4, 0.18, 0.75, 0x6b4a2a, true);
      for (let k = 0; k < 6; k++) K.box(2.4 + (k % 3) * 0.55, 2.2 + Math.floor(k / 3) * 0.5, 2.85 + (k % 3) * 0.55, 2.55 + Math.floor(k / 3) * 0.5, 0.75, 0.88, 0xf2f2f2, false);
      for (let k = 0; k < 4; k++) K.box(3.2 + k * 0.2, 3.0, 3.38 + k * 0.2, 3.3, 0.75, 0.82 + k * 0.03, 0x3c9a4c, false);
      K.box(W - 1.0, 1.6, W - 0.4, 4.0, 0.18, 0.7, 0x1a1a1a, true);
      K.glow(W - 1.05, 1.8, W - 1.0, 3.8, 0.8, 1.6, 0x5070c0);
      const wy = D * 0.55;
      K.box(0.2, wy - 0.15, W * 0.55, wy + 0.15, 0.18, 2.9, 0x8a7a68, true);
      K.box(W * 0.55 + 1.1, wy - 0.15, W - 0.2, wy + 0.15, 0.18, 2.9, 0x8a7a68, true);
      for (let k = 0; k < 5; k++) K.box(0.5 + k * 0.7, D - 1.2, 1.1 + k * 0.7, D - 0.5, 0.18, 0.7 + (k % 2) * 0.5, 0x7a5a3a, true);
      K.box(W - 1.4, D - 1.4, W - 0.4, D - 0.4, 0.18, 1.1, 0x34383e, true);
      site.safe = K.pos(W - 0.9, D - 2.1); site.safeHit = K.pos(W - 0.9, D - 0.9);
      C.interactions.push({ x: site.safe[0], z: site.safe[1], kind: 'stash', site, label: 'Grab the gang stash (hold)' });
    },
    compound(K, W, D, b) {
      const site = newSite(K, 'compound', b, [1500, 4000]);
      site.gang = b.gang;
      for (let k = 0; k < 3; k++) {
        const u = 3 + k * ((W - 6) / 3), w = D * 0.45;
        K.box(u, w, u + 3, w + 1.4, 0.15, 0.85, 0x6b4a2a, true);
        for (let q = 0; q < 10; q++) K.box(u + 0.2 + (q % 5) * 0.52, w + 0.2 + Math.floor(q / 5) * 0.55, u + 0.62 + (q % 5) * 0.52, w + 0.6 + Math.floor(q / 5) * 0.55, 0.85, 0.98, q % 3 ? 0xf4f4f4 : 0x3c9a4c, false);
        K.box(u + 1.2, w + 0.5, u + 1.6, w + 0.9, 0.98, 1.05, 0xb0b0b0, false);
        const [ix, iz] = K.pos(u + 1.5, w - 0.7);
        C.interactions.push({ x: ix, z: iz, kind: 'drugs', site, label: 'Bag up the product (hold)' });
      }
      for (let u = 2; u < W - 2; u += 3) K.box(u, D - 1.2, u + 2, D - 0.4, 0.15, 1.3 + (u % 2), 0x4a5a3a, true);
      K.box(1, 2, 3.5, 3.2, 0.15, 0.8, 0x3a2a2a, true);
      K.box(W - 3.5, 2, W - 1, 3.2, 0.15, 0.8, 0x3a2a2a, true);
      K.glow(W / 2 - 1, 0.6, W / 2 + 1, 0.65, 2.8, 3.4, 0xff2050);
      site.safe = K.pos(W / 2, D * 0.45 - 0.7);
    },
    diner(K, W, D) {
      for (let u = 0.3; u < W - 0.3; u += 2) for (let w = 0.3; w < D - 0.3; w += 2)
        K.box(u, w, Math.min(u + 2, W - 0.3), Math.min(w + 2, D - 0.3), 0.15, 0.17, ((u + w) / 2) % 2 < 1 ? 0xf0f0f0 : 0x222222, false, 59);
      K.box(W - 2.2, 3, W - 1.2, D - 2.5, 0.15, 1.05, 0xc0c4c8, true);
      K.box(W - 2.3, 3, W - 1.1, D - 2.5, 1.05, 1.12, 0xb03030, false);
      K.box(W - 0.9, 3, W - 0.3, D - 1, 0.15, 2.2, 0xa8a8a8, true);
      for (let w = 3.5; w < D - 3; w += 1.4) K.box(W - 3.0, w, W - 2.55, w + 0.45, 0.15, 0.75, 0xb03030, false);
      for (let w = 3; w < D - 2.5; w += 2.8) {
        K.box(0.3, w, 2.6, w + 0.55, 0.15, 1.2, 0xa02525, true);
        K.box(0.6, w + 0.8, 2.2, w + 1.6, 0.15, 0.8, 0xdddddd, true);
        K.box(0.3, w + 1.85, 2.6, w + 2.4, 0.15, 1.2, 0xa02525, true);
      }
      const [sx, sz] = K.pos(W - 0.7, D / 2);
      C.shops.push({ x: sx, z: sz, h: K.faceDoor() + Math.PI / 2, role: 'cook' });
      const [ix, iz] = K.pos(W - 3.4, D / 2);
      C.interactions.push({ x: ix, z: iz, kind: 'food', label: 'Order a coney dog (+40 HP) — $20' });
    },
    bar(K, W, D) {
      K.box(1, D - 4, W - 1, D - 3.2, 0.15, 1.1, 0x4a2a18, true);
      K.box(1, D - 4.1, W - 1, D - 3.1, 1.1, 1.18, 0x2a160c, false);
      K.box(1, D - 0.9, W - 1, D - 0.35, 0.15, 2.6, 0x3a2414, true);
      for (let y of [1.2, 1.8]) for (let u = 1.2; u < W - 1.2; u += 0.32)
        K.glow(u, D - 0.95, u + 0.14, D - 0.85, y, y + 0.32, pk([0x3a8a3a, 0x8a5a1a, 0xc0c0c0, 0x5a1a1a, 0xd0a040]));
      for (let u = 1.5; u < W - 1.5; u += 1.3) K.box(u, D - 5.0, u + 0.45, D - 4.55, 0.15, 0.8, 0x111111, false);
      if (W > 9 && D > 10) {
        K.box(W / 2 - 1.3, 3, W / 2 + 1.3, 4.5, 0.15, 0.9, 0x1d6b33, true);
        K.box(W / 2 - 1.45, 2.85, W / 2 + 1.45, 4.65, 0.75, 0.86, 0x3a2414, false);
      }
      for (let u = 1.2; u < W - 2; u += 3.5) {
        K.box(u, 1.2, u + 1, 2.2, 0.15, 0.8, 0x3a2414, true);
      }
      const [sx, sz] = K.pos(W / 2, D - 2.2);
      C.shops.push({ x: sx, z: sz, h: K.faceDoor(), role: 'bartender' });
      const [ix, iz] = K.pos(W / 2, D - 4.8);
      C.interactions.push({ x: ix, z: iz, kind: 'drink', label: 'Buy a drink (+15 HP) — $10' });
    },
    clothes(K, W, D) {
      // racks of clothes, mannequins, a mirror and a counter
      for (let u = 1.2; u < W - 1.5; u += 2.6) for (let w = 3.2; w < D - 3; w += 3.2) {
        K.box(u, w, u + 1.8, w + 0.08, 1.55, 1.6, 0xc0c0c0, false);
        for (let k = 0; k < 6; k++) K.box(u + 0.1 + k * 0.28, w - 0.25, u + 0.3 + k * 0.28, w + 0.33, 0.7, 1.5, pk([0xc1121f, 0x1d4ed8, 0x111111, 0xf2f2f2, 0x4e5b31, 0xf4a261, 0x9a1f2f]), false);
        K.box(u + 0.05, w - 0.05, u + 0.12, w + 0.13, 0.15, 1.6, 0x888888, true);
      }
      K.box(0.35, 1.5, 0.45, D - 2, 0.6, 2.5, 0xbfd8e8, false);
      for (const u of [1.4, W - 1.4]) { K.box(u - 0.25, 1.1, u + 0.25, 1.5, 0.15, 1.75, 0xf2f2f2, true); K.box(u - 0.14, 1.16, u + 0.14, 1.44, 1.75, 2.0, 0xe0c8a8, false); }
      K.box(W - 3.2, D - 2.2, W - 0.6, D - 1.4, 0.15, 1.05, 0x1a1a1a, true);
      const [sx, sz] = K.pos(W - 1.9, D - 0.8);
      C.shops.push({ x: sx, z: sz, h: K.faceDoor(), role: 'clerk' });
      const [ix, iz] = K.pos(W / 2, 2.0);
      C.interactions.push({ x: ix, z: iz, kind: 'clothes', label: 'Shop for clothes' });
    },
    barber(K, W, D) {
      for (let u = 0.3; u < W - 0.3; u += 1.5) for (let w = 0.3; w < D - 0.3; w += 1.5)
        K.box(u, w, Math.min(u + 1.5, W - 0.3), Math.min(w + 1.5, D - 0.3), 0.15, 0.17, ((u + w) / 1.5) % 2 < 1 ? 0xf0f0f0 : 0x111111, false, 59);
      for (let u = 1.6; u < W - 1.2; u += 2.4) {
        K.box(u - 0.4, D - 2.2, u + 0.4, D - 1.4, 0.15, 0.95, 0x8a1c1c, true);
        K.box(u - 0.4, D - 1.5, u + 0.4, D - 1.35, 0.95, 1.6, 0x8a1c1c, false);
        K.glow(u - 0.6, D - 0.45, u + 0.6, D - 0.35, 1.1, 2.3, 0xcfe8f5);
      }
      K.box(0.3, 2, 0.9, D - 4, 0.15, 0.6, 0x3a2414, true);
      const [sx, sz] = K.pos(W / 2, D - 2.8);
      C.shops.push({ x: sx, z: sz, h: K.faceDoor(), role: 'barber' });
      const [ix, iz] = K.pos(W / 2, 2.2);
      C.interactions.push({ x: ix, z: iz, kind: 'barber', label: 'Get a haircut' });
    },
    gym(K, W, D) {
      for (let u = 0.3; u < W - 0.3; u += 2) for (let w = 0.3; w < D - 0.3; w += 2)
        K.box(u, w, Math.min(u + 2, W - 0.3), Math.min(w + 2, D - 0.3), 0.15, 0.18, 0x222226, false, 59);
      // bench presses, squat racks, dumbbell rack, mirror wall
      for (let u = 1.5; u < W - 2; u += 3) {
        K.box(u, D - 4, u + 0.5, D - 2.2, 0.15, 0.55, 0x111111, true);
        K.box(u - 0.6, D - 2.4, u + 1.1, D - 2.35, 1.0, 1.05, 0x9a9a9a, false);
        K.box(u - 0.75, D - 2.5, u - 0.6, D - 2.25, 0.8, 1.25, 0x1a1a1a, false); K.box(u + 1.1, D - 2.5, u + 1.25, D - 2.25, 0.8, 1.25, 0x1a1a1a, false);
      }
      K.box(0.4, 3, 1.0, D - 3, 0.15, 0.9, 0x3a3a40, true);
      for (let w = 3.2; w < D - 3.2; w += 0.5) K.box(0.45, w, 0.95, w + 0.3, 0.9, 1.15, 0x111111, false);
      K.box(W - 0.45, 1.5, W - 0.35, D - 1.5, 0.4, 2.6, 0xbfd8e8, false);
      const [sx, sz] = K.pos(W / 2 + 1, 2.4);
      C.shops.push({ x: sx, z: sz, h: K.faceDoor(), role: 'trainer' });
      const [ix, iz] = K.pos(W / 2, D - 4.6);
      C.interactions.push({ x: ix, z: iz, kind: 'gym', label: 'Work out' });
    },
    gunshop(K, W, D) {
      K.box(1.5, 3, W - 1.5, 3.8, 0.15, 1.0, 0x30343a, true);
      K.box(1.5, 3, W - 1.5, 3.8, 1.0, 1.05, 0x9ad0e0, false);
      K.box(1.5, 3.8, 2.3, D - 3, 0.15, 1.0, 0x30343a, true);
      K.box(W - 2.3, 3.8, W - 1.5, D - 3, 0.15, 1.0, 0x30343a, true);
      K.box(0.4, D - 0.7, W - 0.4, D - 0.35, 0.15, 3.2, 0x5a4a3a, true);
      for (let y of [1.2, 1.9, 2.6]) for (let u = 1; u < W - 1.5; u += 1.6) {
        K.box(u, D - 0.8, u + 1.2, D - 0.7, y, y + 0.12, 0x1a1a1a, false);
        K.box(u + 0.2, D - 0.8, u + 0.45, D - 0.7, y - 0.2, y, 0x1a1a1a, false);
      }
      for (let w = 5; w < D - 2; w += 2) {
        K.box(0.35, w, 0.45, w + 1.2, 1.4, 2.4, 0xf2f2f2, false);
        K.box(0.33, w + 0.35, 0.47, w + 0.85, 1.65, 2.15, 0xc02020, false);
      }
      const [sx, sz] = K.pos(W / 2, 5);
      C.shops.push({ x: sx, z: sz, h: K.faceDoor(), role: 'gunclerk', armed: true });
      const [ix, iz] = K.pos(W / 2 - 1.5, 2.3);
      C.interactions.push({ x: ix, z: iz, kind: 'ammo', label: 'Buy ammo refill — $150' });
      const [ax, az] = K.pos(W / 2 + 1.5, 2.3);
      C.interactions.push({ x: ax, z: az, kind: 'armor', label: 'Buy body armor — $250' });
    },
    lobby(K, W, D) {
      K.box(W / 2 - 3, D / 2 - 1, W / 2 + 3, D / 2, 0.15, 1.15, 0x2c2c2c, true);
      K.box(W / 2 - 3.1, D / 2 - 1.1, W / 2 + 3.1, D / 2 + 0.1, 1.15, 1.22, 0xe8e2d4, false);
      for (let u = 2; u < W - 3; u += 3.2) {
        K.box(u, D - 0.42, u + 1.6, D - 0.3, 0.15, 2.8, 0xb7bcc2, false);
        K.box(u + 0.78, D - 0.44, u + 0.82, D - 0.3, 0.15, 2.8, 0x55585c, false);
        K.glow(u + 0.6, D - 0.45, u + 1.0, D - 0.43, 3.0, 3.2, 0xffb040);
      }
      for (const u of [1.2, W - 2.2]) {
        K.box(u, 1.2, u + 1, 2.2, 0.15, 0.7, 0x6b4a2a, true);
        K.box(u + 0.15, 1.35, u + 0.85, 2.05, 0.7, 2.0, 0x2f7a35, false);
      }
      K.box(1.2, D / 2 + 2, 2.2, D / 2 + 5, 0.15, 0.8, 0x2c3e50, true);
      K.box(W - 2.2, D / 2 + 2, W - 1.2, D / 2 + 5, 0.15, 0.8, 0x2c3e50, true);
      if (W > 18) for (let u = W / 4; u < W - 2; u += W / 4) {
        K.box(u - 0.4, 6, u + 0.4, 6.8, 0.15, 4.2, 0xe9e4da, true);
      }
      const [sx, sz] = K.pos(W / 2, D / 2 + 0.8);
      C.shops.push({ x: sx, z: sz, h: K.faceDoor(), role: 'receptionist' });
    },
    house(K, W, D) {
      const wall = 0xe5dccb, t = 0.15;
      const wy = D * 0.55;
      K.box(0.2, wy - t, W * 0.3, wy + t, 0.15, 2.9, wall, true);
      K.box(W * 0.3 + 1.1, wy - t, W * 0.7, wy + t, 0.15, 2.9, wall, true);
      K.box(W * 0.7 + 1.1, wy - t, W - 0.2, wy + t, 0.15, 2.9, wall, true);
      K.box(W * 0.5 - t, wy, W * 0.5 + t, D - 0.2, 0.15, 2.9, wall, true);
      // living room
      K.box(0.5, 1.5, 1.4, 4.2, 0.15, 0.85, pk([0x6d3b2a, 0x34495e, 0x5d6d3a, 0x7a2a2a]), true);
      K.box(2.4, 2.2, 3.6, 3.6, 0.15, 0.5, 0x6b4a2a, true);
      K.box(W - 1.0, 1.8, W - 0.4, 4.0, 0.15, 0.7, 0x2a2a2a, true);
      K.glow(W - 1.05, 2.0, W - 1.0, 3.8, 0.9, 1.7, 0x6688cc);
      K.box(2.0, 1.4, 4.4, 4.4, 0.15, 0.16, pk([0x8a3a3a, 0x3a5a8a, 0x8a7a3a]), false);
      // kitchen (back left)
      K.box(0.2, D - 0.8, W * 0.5 - 0.3, D - 0.2, 0.15, 0.95, 0xe0e0e0, true);
      K.box(0.2, D - 0.8, W * 0.5 - 0.3, D - 0.2, 0.95, 1.0, 0x4a4a4a, false);
      K.box(0.2, wy + 0.4, 0.8, wy + 1.2, 0.15, 1.9, 0xf2f2f2, true);
      K.box(1.4, wy + 1.5, 2.8, wy + 2.5, 0.15, 0.78, 0x8a6a4a, true);
      // bedroom (back right)
      K.box(W * 0.5 + 0.6, D - 2.4, W - 0.4, D - 0.3, 0.15, 0.6, pk([0xe8e8f0, 0xc0d0e8, 0xe8c8c8]), true);
      K.box(W * 0.5 + 0.6, D - 0.5, W - 0.4, D - 0.3, 0.6, 1.2, 0x5a3a2a, false);
      K.box(W - 0.9, wy + 0.5, W - 0.3, wy + 1.8, 0.15, 1.1, 0x6b4a2a, true);
      if (R() < 0.5) C.shops.push({ x: K.pos(W / 2, 2.5)[0], z: K.pos(W / 2, 2.5)[1], h: K.faceDoor(), role: 'resident' });
    },
    warehouse(K, W, D) {
      for (let k = 0; k < Math.floor((W * D) / 40); k++) {
        const u = 1.5 + R() * (W - 4), w = 3 + R() * (D - 5), s = 1.2 + R() * 0.8, h = 1 + Math.floor(R() * 3) * 1.1;
        K.box(u, w, u + s, w + s, 0.15, 0.15 + h, pk([0x9a7a4a, 0x8a6a3a, 0x7a8a9a, 0x4a6a4a]), true);
      }
      for (let w = 4; w < D - 3; w += 6) {
        K.box(0.4, w, 1.4, w + 4, 0.15, 3.5, 0x3a5a8a, true);
      }
      const [ix, iz] = K.pos(W / 2, D - 2);
      C.interactions.push({ x: ix, z: iz, kind: 'stash', label: 'Search crates' });
    },
    police(K, W, D) {
      K.box(W / 2 - 3, 3, W / 2 + 3, 3.8, 0.15, 1.2, 0x2c3e50, true);
      for (let u = 1.5; u < W - 3; u += 4) for (let w = 6; w < D - 7; w += 4) {
        K.box(u, w, u + 1.6, w + 0.8, 0.15, 0.78, 0x6b5a4a, true);
        K.glow(u + 0.5, w + 0.2, u + 1.1, w + 0.3, 0.78, 1.15, 0x99bbdd);
      }
      for (let u = 0.5; u < W - 0.5; u += 0.3) K.box(u, D - 4, u + 0.05, D - 3.95, 0.15, 3.0, 0x333333, false);
      M.addCol(...K.F.rect(0.4, D - 4.05, W - 0.4, D - 3.9), 0, 4);
      for (let u = 4; u < W - 1; u += 4) K.box(u, D - 3.9, u + 0.15, D - 0.3, 0.15, 3.0, 0x888888, true);
      const [sx, sz] = K.pos(W / 2, 4.6);
      C.shops.push({ x: sx, z: sz, h: K.faceDoor(), role: 'deskcop', cop: true });
    },
    hospital(K, W, D) {
      K.box(W / 2 - 3, 3, W / 2 + 3, 3.8, 0.15, 1.1, 0xf0f0f0, true);
      K.glow(W / 2 - 2.9, 2.95, W / 2 + 2.9, 3.0, 0.5, 0.8, 0x40c0ff);
      for (let u = 1; u < W - 2.5; u += 3) for (const w of [D - 2.6, 7]) {
        if (w > D - 3 && w === 7) continue;
        K.box(u, w, u + 1, w + 2.1, 0.15, 0.75, 0xffffff, true);
        K.box(u, w + 2.0, u + 1, w + 2.1, 0.75, 1.3, 0x9a9aa0, false);
        K.box(u + 1.2, w - 0.2, u + 1.25, w + 2.3, 0.4, 2.4, 0x7ab0c8, false);
      }
      const [ix, iz] = K.pos(W / 2, 2.4);
      C.interactions.push({ x: ix, z: iz, kind: 'heal', label: 'Get patched up (full HP) — $100' });
      const [sx, sz] = K.pos(W / 2, 4.6);
      C.shops.push({ x: sx, z: sz, h: K.faceDoor(), role: 'nurse' });
    },
    station(K, W, D) {
      for (let u = 6; u < W - 4; u += 8) for (const w of [D * 0.3, D * 0.7]) K.box(u - 0.8, w - 0.8, u + 0.8, w + 0.8, 0.15, 14, 0xcfc4ad, true);
      for (let u = 4; u < W - 6; u += 6) for (let w = 6; w < D - 6; w += 5) K.box(u, w, u + 3.5, w + 0.6, 0.15, 0.6, 0x5a3a20, true);
      K.box(2, D - 2.5, W - 2, D - 1.5, 0.15, 1.2, 0x5a3a20, true);
      for (let k = 0; k < 25; k++) { const u = 2 + R() * (W - 4), w = 2 + R() * (D - 4); K.box(u, w, u + 0.6 + R(), w + 0.4 + R(), 0.15, 0.3, 0x8a8478, false); }
    },
    museum(K, W, D) {
      for (let u = 4; u < W - 3; u += 5) for (let w = 5; w < D - 3; w += 5) {
        K.box(u, w, u + 1.2, w + 1.2, 0.15, 1.1, 0xf4f0e8, true);
        const h = 0.6 + R();
        K.box(u + 0.3, w + 0.3, u + 0.9, w + 0.9, 1.1, 1.1 + h, pk([0xb08d57, 0x5a5a5a, 0xe0d8c8, 0x7a4a2a]), false);
      }
      for (let u = 2; u < W - 3; u += 4.5) {
        K.box(u, D - 0.45, u + 2.6, D - 0.35, 1.3, 3.0, 0x6b4a1a, false);
        K.box(u + 0.15, D - 0.5, u + 2.45, D - 0.44, 1.45, 2.85, pk([0x2a4a7a, 0x8a3a2a, 0xd0a040, 0x3a6a3a, 0x7a3a7a]), false);
      }
      const [sx, sz] = K.pos(W / 2, 3.5);
      C.shops.push({ x: sx, z: sz, h: K.faceDoor(), role: 'guard', cop: true });
    },
    casino(K, W, D) {
      for (let u = 1.5; u < W - 2; u += 2.5) for (let w = 3; w < D * 0.45; w += 2.2) {
        K.box(u, w, u + 0.9, w + 0.7, 0.15, 1.6, 0x2a2a3a, true);
        K.glow(u + 0.1, w - 0.02, u + 0.8, w, 0.9, 1.4, pk([0xff3080, 0x30ff90, 0xffd030, 0x30c0ff]));
      }
      for (let u = 3; u < W - 4; u += 6) {
        K.box(u, D * 0.62, u + 3, D * 0.62 + 1.6, 0.15, 0.85, 0x1d6b33, true);
      }
      const [ix, iz] = K.pos(W / 2, D * 0.55);
      C.interactions.push({ x: ix, z: iz, kind: 'gamble', label: 'Play slots — $50' });
      const [sx, sz] = K.pos(4, D * 0.62 + 2.4);
      C.shops.push({ x: sx, z: sz, h: K.faceDoor(), role: 'dealer' });
    },
  };

  // ------------------------------------------------------------------ building shell
  // b: {x0,z0,x1,z1,gh,H,style,col,door,doorU,interior,sign,awning,name,fireEscape,roofStuff}
  function building(ch, b) {
    const { x0, z0, x1, z1 } = b;
    const gh = b.gh || 4.2, H = Math.max(b.H, gh + 0.4), t = 0.3;
    const style = b.style || 'brick';
    const fgeo = style === 'tower' ? ch.tower : style === 'ruin' ? ch.ruin : ch.brick;
    const col = b.col, trim = b.trim || U.mul(col, 0.7);
    const F = frame(b);
    const out = OUT[b.door];
    const doorU = b.doorU !== undefined ? b.doorU : F.W / 2;
    const dw = 1.9, dh = 2.8;
    const groundCol = style === 'tower' ? 0x40464c : U.mul(col, 0.85);

    // upper floors / roof
    if (H > gh + 0.5) {
      fgeo.box(x0, gh, z0, x1, H, z1, col, 8, 28);
      ch.plain.box(x0 - 0.25, H, z0 - 0.25, x1 + 0.25, H + 0.6, z1 + 0.25, trim);
      ch.plain.box(x0 - 0.12, gh - 0.1, z0 - 0.12, x1 + 0.12, gh + 0.35, z1 + 0.12, trim, 8);
    } else {
      ch.plain.box(x0 - 0.2, gh, z0 - 0.2, x1 + 0.2, gh + 0.5, z1 + 0.2, trim);
    }
    const roofY = H > gh + 0.5 ? H + 0.6 : gh + 0.5;
    roofDetail(ch, b, roofY);

    if (b.interior) {
      const K = interiorKit(ch, F);
      // floor + ceiling + lights
      ch.iplain.box(x0 + t, 0.15, z0 + t, x1 - t, 0.17, z1 - t, FLOORS[b.interior] || 0xbbbbbb);
      ch.iplain.box(x0 + t, gh - 0.3, z0 + t, x1 - t, gh - 0.1, z1 - t, 0xe8e6e0, 4);
      const ls = F.W * F.D > 500 ? 6 : 4;
      for (let u = 2; u < F.W - 1.5; u += ls) for (let w = 2; w < F.D - 1.5; w += ls)
        K.glow(u, w, u + 1.2, w + 0.5, gh - 0.34, gh - 0.3, 0xfff8e8, 55);
      // walls (3 solid + door wall split)
      const wallSeg = (u0, u1, y0, y1, c, collide) => {
        const r = F.rect(u0, 0, u1, t);
        ch.plain.box(r[0], y0, r[1], r[2], y1, r[3], c, 8);
        if (collide) M.addCol(r[0], r[1], r[2], r[3], y0, y1);
      };
      const side = (u0, w0, u1, w1) => {
        const r = F.rect(u0, w0, u1, w1);
        ch.plain.box(r[0], 0, r[1], r[2], gh, r[3], groundCol, 8);
        M.addCol(r[0], r[1], r[2], r[3], 0, gh);
      };
      side(0, F.D - t, F.W, F.D);
      side(0, t, t, F.D - t);
      side(F.W - t, t, F.W, F.D - t);
      wallSeg(0, doorU - dw / 2, 0, gh, groundCol, true);
      wallSeg(doorU + dw / 2, F.W, 0, gh, groundCol, true);
      wallSeg(doorU - dw / 2, doorU + dw / 2, dh, gh, groundCol, false);
      M.addCol(...F.rect(doorU - dw / 2, 0, doorU + dw / 2, t), dh, gh);
      // storefront windows
      if (b.storefront !== false) {
        for (const [a0, a1] of [[0.8, doorU - dw / 2 - 0.6], [doorU + dw / 2 + 0.6, F.W - 0.8]]) {
          if (a1 - a0 < 1) continue;
          const r = F.rect(a0, -0.05, a1, t + 0.05);
          if (b.night) ch.glow.box(r[0], 0.9, r[1], r[2], dh, r[3], 0xf2d49a, 4 | 8);
          else ch.glass.box(r[0], 0.9, r[1], r[2], dh, r[3], 0x34414c, 4 | 8);
          const rr = F.rect(a0 - 0.1, -0.08, a1 + 0.1, t + 0.08);
          ch.plain.box(rr[0], 0.75, rr[1], rr[2], 0.9, rr[3], 0xdddddd);
          // mullions + transom so the glass reads as real shop windows
          const n = Math.max(1, Math.round((a1 - a0) / 1.7));
          for (let k = 1; k < n; k++) { const u = a0 + ((a1 - a0) * k) / n, m = F.rect(u - 0.05, -0.09, u + 0.05, t + 0.09); ch.plain.box(m[0], 0.9, m[1], m[2], dh, m[3], 0x2a2a2a); }
          const tr = F.rect(a0, -0.09, a1, t + 0.09); ch.plain.box(tr[0], dh - 0.08, tr[1], tr[2], dh + 0.04, tr[3], 0x2a2a2a);
        }
      }
      // door frame
      const fr = (u0, u1, y0, y1) => { const r = F.rect(u0, -0.08, u1, t + 0.08); ch.plain.box(r[0], y0, r[1], r[2], y1, r[3], 0x222222); };
      fr(doorU - dw / 2 - 0.12, doorU - dw / 2, 0, dh + 0.12);
      fr(doorU + dw / 2, doorU + dw / 2 + 0.12, 0, dh + 0.12);
      fr(doorU - dw / 2 - 0.12, doorU + dw / 2 + 0.12, dh, dh + 0.12);
      INTERIORS[b.interior](K, F.W, F.D, b);
      const rr = F.rect(0, 0, F.W, F.D);
      C.interiors.push({ x0: rr[0], z0: rr[1], x1: rr[2], z1: rr[3], name: b.name || b.interior, h: gh });
    } else {
      ch.plain.box(x0, 0, z0, x1, gh, z1, groundCol);
      M.addCol(x0, z0, x1, z1, 0, Math.max(H, gh));
      // fake door + windows
      const r = F.rect(doorU - 0.9, -0.06, doorU + 0.9, 0);
      ch.plain.box(r[0], 0.15, r[1], r[2], 2.6, r[3], 0x3a2a20);
      for (const [a0, a1] of [[0.8, doorU - 1.6], [doorU + 1.6, F.W - 0.8]]) {
        if (a1 - a0 < 1) continue;
        const q = F.rect(a0, -0.05, a1, 0);
        ch.plain.box(q[0], 0.9, q[1], q[2], 2.8, q[3], 0x26323c);
      }
    }
    if (H > gh + 0.5) {
      M.addCol(x0, z0, x1, z1, gh, H + 1);
    }
    // awning + sign
    if (b.awning) {
      const r = F.rect(doorU - Math.min(4, F.W / 2 - 0.3), -1.4, doorU + Math.min(4, F.W / 2 - 0.3), 0);
      ch.plain.box(r[0], dh + 0.3, r[1], r[2], dh + 0.55, r[3], b.awning, 0);
    }
    if (b.sign !== undefined && b.sign >= 0) {
      const sw = Math.min(5, F.W - 1), sh = sw / 2;
      const y0 = dh + 0.7;
      const r = F.rect(doorU - sw / 2, -0.3, doorU + sw / 2, 0);
      ch.plain.box(r[0], y0, r[1], r[2], y0 + sh, r[3], 0x111111, 0);
      const uv = U.signUV(b.sign);
      const P = (u, y) => { const p = F.map(u, -0.32); return [p[0], y, p[1]]; };
      // front face, ordered CCW seen from outside
      ch.sign.quad(P(doorU + sw / 2 - 0.05, y0 + 0.05), P(doorU - sw / 2 + 0.05, y0 + 0.05), P(doorU - sw / 2 + 0.05, y0 + sh - 0.05), P(doorU + sw / 2 - 0.05, y0 + sh - 0.05), 0xffffff,
        [uv[0], uv[1], uv[2], uv[3], uv[4], uv[5], uv[6], uv[7]]);
      ensureFacing(ch.sign, out);
    }
    if (b.fireEscape && H > 9 && H < 40) fireEscape(ch, b, gh, H);
    if (H > gh + 3) facadeDetail(ch, b, F, gh, H, trim);
    if (H > gh + 3) pilasters(ch, b, gh, H, trim);
  }
  // make sure the most recent quad faces outward (flip if needed)
  function ensureFacing(g, out) {
    const n = g.n.length - 12;
    const nx = g.n[n], nz = g.n[n + 2];
    if (nx * out[0] + nz * out[1] < 0) {
      const i = g.i.length - 6;
      const a = g.i[i], b = g.i[i + 1], c = g.i[i + 2], d = g.i[i + 5];
      g.i[i] = a; g.i[i + 1] = c; g.i[i + 2] = b; g.i[i + 3] = a; g.i[i + 4] = d; g.i[i + 5] = c;
      for (let k = 0; k < 4; k++) { g.n[n + k * 3] *= -1; g.n[n + k * 3 + 2] *= -1; }
      // uv mirrored: swap u for left/right pairs
      const uv = g.uv, b0 = uv.length - 8;
      const sw = (p, q) => { const t0 = uv[p]; uv[p] = uv[q]; uv[q] = t0; };
      sw(b0, b0 + 2); sw(b0 + 6, b0 + 4);
    }
  }
  // extra facade detail on the street side: pilasters, window AC units, balconies, parapet
  function facadeDetail(ch, b, F, gh, H, trim) {
    const r = U.rng(Math.floor(b.x0 * 31 + b.z0 * 17));
    const tower = b.style === 'tower';
    const bay = 3.5, floors = Math.floor((H - gh) / 3.5);
    const P = (u0, w0, u1, w1, y0, y1, c, skip) => { const q = F.rect(u0, w0, u1, w1); ch.plain.box(q[0], y0, q[1], q[2], y1, q[3], c, skip); };
    if (!tower) {
      for (let u = 0; u <= F.W + 0.01; u += Math.max(5, F.W / Math.max(1, Math.round(F.W / 7)))) P(u - 0.22, -0.18, u + 0.22, 0, gh, H, trim);
      const balcony = r.chance(0.3) && floors <= 10;
      for (let f = 0; f < floors; f++) {
        const y = gh + f * 3.5;
        if (balcony && f > 0 && f % 1 === 0) {
          for (let u = 1.5; u + 2.6 < F.W - 1; u += 7) {
            P(u, -1.1, u + 2.6, 0, y, y + 0.15, 0x6b6b6b, 0);
            P(u, -1.12, u + 2.6, -1.06, y + 0.15, y + 1.05, 0x222222, 8);
            P(u - 0.03, -1.1, u + 0.03, 0, y + 0.15, y + 1.05, 0x222222, 8); P(u + 2.57, -1.1, u + 2.63, 0, y + 0.15, y + 1.05, 0x222222, 8);
          }
        }
        for (let u = bay / 2; u < F.W - 1; u += bay) {
          if (r() < 0.07) { P(u - 0.35, -0.45, u + 0.35, 0, y + 0.55, y + 1.05, 0xd8d8d0); P(u - 0.3, -0.46, u + 0.3, -0.44, y + 0.6, y + 1.0, 0x9a9a92, 8); }
          else if (r() < 0.04) P(u - 0.6, -0.05, u + 0.6, 0, y + 0.6, y + 2.6, r.pick([0x7a1f1f, 0x1f4a7a, 0x2a5a2a, 0xd4a017]), 0);
        }
      }
    } else {
      for (let f = 0; f < floors; f += 1) { const y = gh + f * 3.5 + 3.3; P(0, -0.12, F.W, 0, y, y + 0.2, 0xb8c4cc, 0); }
    }
    // parapet with coping
    const top = H + 0.6;
    P(0, 0, F.W, 0.3, top, top + 0.9, trim);
    P(0, F.D - 0.3, F.W, F.D, top, top + 0.9, trim);
  }
  function pilasters(ch, b, gh, H, trim) {
    if (b.style === 'tower') {
      // vertical fins on corners
      const { x0, z0, x1, z1 } = b, s = 0.5;
      [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].forEach(([x, z]) => ch.plain.box(x - s, gh, z - s, x + s, H + 0.6, z + s, trim));
    }
  }
  function fireEscape(ch, b, gh, H) {
    // on the side to the "left" of the door
    const F = frame(b);
    const metal = 0x26282a;
    const u0 = F.W * 0.2, u1 = Math.min(F.W * 0.2 + 6, F.W - 1);
    // place on side wall (u = 0 side) -> use w along depth
    const w0 = F.D * 0.3, w1 = Math.min(F.D * 0.3 + 5, F.D - 1);
    void u0; void u1;
    for (let y = gh + 2.5; y < H - 1; y += 3.5) {
      const r = F.rect(-1.2, w0, 0, w1);
      ch.plain.box(r[0], y, r[1], r[2], y + 0.08, r[3], metal, 0);
      const rr = F.rect(-1.25, w0, -1.15, w1);
      ch.plain.box(rr[0], y + 0.08, rr[1], rr[2], y + 1.0, rr[3], metal, 8);
      const st = F.rect(-1.0, w0 + 0.5, -0.3, w1 - 0.5);
      ch.plain.box(st[0], y - 1.7, st[1], st[2], y - 1.6, st[3], metal, 0);
    }
  }
  function roofDetail(ch, b, y) {
    const { x0, z0, x1, z1 } = b;
    const W = x1 - x0, D = z1 - z0;
    const rs = b.roofStuff;
    if (rs === 'none') return;
    const r = U.rng(Math.floor(x0 * 13 + z0 * 7));
    if (b.style !== 'tower' && W > 8 && D > 8 && r.chance(0.35) && (b.H || 0) > 9) {
      // Detroit-style wooden water tower
      const cx = x0 + W * r.range(0.25, 0.75), cz = z0 + D * r.range(0.25, 0.75);
      for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) ch.plain.box(cx + dx * 1.2 - 0.1, y, cz + dz * 1.2 - 0.1, cx + dx * 1.2 + 0.1, y + 3, cz + dz * 1.2 + 0.1, 0x2a2a2a);
      ch.plain.cyl(cx, cz, 1.7, y + 3, y + 6, 10, 0x7a5a3c);
      ch.plain.pyramid(cx - 1.8, cz - 1.8, cx + 1.8, cz + 1.8, y + 6, 1.2, 0x4a3a2c);
    }
    const n = Math.floor((W * D) / 260);
    for (let k = 0; k < Math.min(n, 5); k++) {
      const s = r.range(1.2, 2.6), px = x0 + 1 + r() * (W - s - 2), pz = z0 + 1 + r() * (D - s - 2);
      ch.plain.box(px, y, pz, px + s, y + r.range(0.8, 1.6), pz + s, r.pick([0x9a9a9a, 0x7d7d7d, 0xb0b0b0]));
    }
    if (b.style === 'tower' && (b.H || 0) > 60) {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      ch.plain.box(cx - 0.2, y, cz - 0.2, cx + 0.2, y + 14, cz + 0.2, 0xcccccc);
      ch.glow.box(cx - 0.35, y + 14, cz - 0.35, cx + 0.35, y + 14.7, cz + 0.35, 0xff2020);
    }
  }

  // ------------------------------------------------------------------ houses
  function house(ch, x0, z0, x1, z1, door, opts) {
    // footprint (x0..x1,z0..z1) of house body; door faces street side
    const abandoned = opts.abandoned, burned = opts.burned;
    let siding = abandoned ? U.mul(U.pick(SIDING), 0.6) : U.pick(SIDING);
    if (burned) siding = 0x2a2522;
    const roofC = burned ? 0x151515 : U.pick([0x3a3a3e, 0x5a3a2e, 0x2e3a4a, 0x4a4a44]);
    const gh = 3.0;
    const b = { x0, z0, x1, z1, door, gh, H: gh, col: siding };
    const F = frame(b);
    const enter = opts.enterable && !burned;
    const dU = F.W * (opts.doorFrac || 0.3);
    if (enter) {
      const K = interiorKit(ch, F), t = 0.2;
      ch.iplain.box(x0 + t, 0.15, z0 + t, x1 - t, 0.18, z1 - t, abandoned ? 0x5a4a3a : FLOORS.house);
      ch.iplain.box(x0 + t, gh - 0.1, z0 + t, x1 - t, gh, z1 - t, 0xe8e2d6, 4);
      K.glow(F.W / 2 - 0.4, F.D / 2 - 0.4, F.W / 2 + 0.4, F.D / 2 + 0.4, gh - 0.14, gh - 0.1, 0xfff0d0, 55);
      const side = (u0, w0, u1, w1, y0, y1, collide) => {
        const r = F.rect(u0, w0, u1, w1);
        ch.plain.box(r[0], y0, r[1], r[2], y1, r[3], siding, 8);
        if (collide) M.addCol(r[0], r[1], r[2], r[3], y0, y1);
      };
      side(0, F.D - t, F.W, F.D, 0, gh, true);
      side(0, t, t, F.D - t, 0, gh, true);
      side(F.W - t, t, F.W, F.D - t, 0, gh, true);
      side(0, 0, dU - 0.55, t, 0, gh, true);
      side(dU + 0.55, 0, F.W, t, 0, gh, true);
      side(dU - 0.55, 0, dU + 0.55, t, 2.25, gh, false);
      M.addCol(...F.rect(dU - 0.55, 0, dU + 0.55, t), 2.25, gh);
      if (opts.stash) INTERIORS.stash(K, F.W, F.D, { name: M.GANGS[opts.gang].name + ' stash house', gang: opts.gang });
      else if (!abandoned) INTERIORS.house(K, F.W, F.D);
      else {
        for (let k = 0; k < 10; k++) { const u = 0.5 + R() * (F.W - 1.5), w = 0.5 + R() * (F.D - 1.5); K.box(u, w, u + 0.3 + R(), w + 0.3 + R(), 0.3, 0.45, pk([0x5a4a3a, 0x3a3a3a, 0x6a6a5a]), false); }
      }
      const rr = F.rect(0, 0, F.W, F.D);
      C.interiors.push({ x0: rr[0], z0: rr[1], x1: rr[2], z1: rr[3], name: opts.dream ? 'The Lake House' : opts.stash ? M.GANGS[opts.gang].name + ' stash house' : abandoned ? 'Abandoned house' : 'House', h: gh });
    } else {
      ch.plain.box(x0, 0, z0, x1, gh, z1, siding);
      M.addCol(x0, z0, x1, z1, 0, gh + 3);
      const r = F.rect(dU - 0.5, -0.05, dU + 0.5, 0);
      ch.plain.box(r[0], 0.3, r[1], r[2], 2.3, r[3], abandoned ? 0x8a7a5a : U.pick([0x6a2a1a, 0x1a2a4a, 0x2a2a2a, 0xf0f0f0]));
    }
    // windows
    const winCol = abandoned ? 0x9a8058 : burned ? 0x080808 : 0x2a3a48;
    const frameCol = abandoned ? 0x7a6a4a : 0xf2f2f2;
    const win = (u, w0side) => {
      // w0side: 'front' (w=0), 'back' (w=D), 'left' (u=0), 'right' (u=W)
      let r, rf;
      if (w0side === 'front') { r = F.rect(u - 0.55, -0.07, u + 0.55, 0); rf = F.rect(u - 0.65, -0.04, u + 0.65, 0); }
      else if (w0side === 'back') { r = F.rect(u - 0.55, F.D, u + 0.55, F.D + 0.07); rf = F.rect(u - 0.65, F.D, u + 0.65, F.D + 0.04); }
      else if (w0side === 'left') { r = F.rect(-0.07, u - 0.55, 0, u + 0.55); rf = F.rect(-0.04, u - 0.65, 0, u + 0.65); }
      else { r = F.rect(F.W, u - 0.55, F.W + 0.07, u + 0.55); rf = F.rect(F.W, u - 0.65, F.W + 0.04, u + 0.65); }
      ch.plain.box(rf[0], 0.95, rf[1], rf[2], 2.35, rf[3], frameCol);
      ch.plain.box(r[0], 1.05, r[1], r[2], 2.25, r[3], winCol);
    };
    win(F.W * 0.72, 'front');
    if (F.W > 9) win(F.W * 0.9, 'front');
    win(F.W * 0.5, 'back');
    win(F.D * 0.3, 'left'); win(F.D * 0.72, 'left');
    win(F.D * 0.3, 'right'); win(F.D * 0.72, 'right');
    // porch
    const pr = F.rect(-0.2, -2.4, F.W * 0.62, 0);
    ch.plain.box(pr[0], 0, pr[1], pr[2], 0.3, pr[3], burned ? 0x2a2a2a : 0x9a8a78);
    if (!burned) {
      for (const u of [0, F.W * 0.6]) {
        const p = F.rect(u - 0.1, -2.35, u + 0.1, -2.15);
        ch.plain.box(p[0], 0.3, p[1], p[2], 2.7, p[3], 0xf0f0f0);
      }
      const pr2 = F.rect(-0.35, -2.6, F.W * 0.64, 0);
      ch.plain.box(pr2[0], 2.7, pr2[1], pr2[2], 2.85, pr2[3], roofC, 0);
    }
    // roof
    if (opts.flatRoof) ch.plain.box(x0 - 0.3, gh, z0 - 0.3, x1 + 0.3, gh + 0.3, z1 + 0.3, roofC);
    else {
      const alongX = door === 'n' || door === 's';
      const rh = 2.2 + (opts.big ? 0.8 : 0);
      ch.plain.box(x0 - 0.1, gh, z0 - 0.1, x1 + 0.1, gh + 0.15, z1 + 0.1, siding, 8);
      ch.plain.gable(x0 - 0.45, z0 - 0.45, x1 + 0.45, z1 + 0.45, gh + 0.15, rh, roofC, alongX, siding);
      if (!burned && R() < 0.6) {
        const cx = x0 + (x1 - x0) * 0.25, cz = z0 + (z1 - z0) * 0.6;
        ch.plain.box(cx - 0.4, gh, cz - 0.4, cx + 0.4, gh + rh + 1.0, cz + 0.4, 0x8a4a3a);
      }
    }
    if (abandoned) {
      // plywood on windows + junk
      const fr = F.rect(F.W * 0.72 - 0.6, -0.1, F.W * 0.72 + 0.6, -0.07);
      ch.plain.box(fr[0], 1.0, fr[1], fr[2], 2.3, fr[3], 0xb09060);
    }
  }

  function tree(g, x, z, s, kind) {
    s = s || 1;
    g.box(x - 0.18 * s, 0.15, z - 0.18 * s, x + 0.18 * s, 2.4 * s, z + 0.18 * s, 0x5a4030);
    const greens = kind === 'autumn' ? [0xb8642a, 0xc98a2a, 0x8a4a1a] : [0x3f6b2e, 0x4a7a34, 0x355e26, 0x5a8a3a];
    const c1 = U.pick(greens), c2 = U.pick(greens);
    g.box(x - 1.6 * s, 2.0 * s, z - 1.6 * s, x + 1.6 * s, 3.6 * s, z + 1.6 * s, c1, 0);
    g.box(x - 1.1 * s, 3.6 * s, z - 1.1 * s, x + 1.1 * s, 4.7 * s, z + 1.1 * s, c2);
    g.box(x - 1.9 * s, 2.5 * s, z - 0.9 * s, x + 1.9 * s, 3.3 * s, z + 0.9 * s, c2);
  }

  // ------------------------------------------------------------------ block generators
  function lotBounds(i, j) {
    const o = M.RW / 2 + M.SW;
    return { x0: M.X(i) + o, z0: M.Z(j) + o, x1: M.X(i + 1) - o, z1: M.Z(j + 1) - o };
  }
  const shopCount = {}, shopSeen = {};
  function shopPick(r, district) {
    const list = district === 'greektown' ? ['bar', 'diner', 'bar', 'store', 'diner', 'pawn', 'clothes', 'barber']
      : district === 'downtown' ? ['lobby', 'bar', 'diner', 'store', 'lobby', 'clothes', 'gym']
        : ['store', 'diner', 'bar', 'store', 'pawn', 'diner', 'store', 'bar', 'store', 'clothes', 'barber', 'gym'];
    // lifestyle shops are destinations, not filler: keep a handful spread over the city
    let t = r.pick(list);
    const cap = { clothes: 9, barber: 9, gym: 7 }[t];
    if (cap) { const n = (shopSeen[t] = (shopSeen[t] || 0) + 1); if ((shopCount[t] || 0) >= cap || n % 2) t = ['store', 'diner', 'bar', 'store'][n % 4]; else shopCount[t] = (shopCount[t] || 0) + 1; } // no extra RNG draws: the layout (and story spots) must stay identical
    return t;
  }
  function signFor(type, r) {
    switch (type) {
      case 'store': return r.pick([0, 0, 8, 12, 4, 0]);
      case 'pawn': return 5;
      case 'bank': return 16;
      case 'diner': return r.pick([1, 9, 15, 1]);
      case 'bar': return 2;
      case 'gunshop': return 3;
      case 'lobby': return r.chance(0.4) ? 6 : -1;
      case 'police': return 10;
      case 'hospital': return 11;
      case 'casino': return 13;
      case 'museum': return 14;
      case 'clothes': return 20;
      case 'barber': return 21;
      case 'gym': return 22;
      default: return -1;
    }
  }
  const NAMES = { pawn: 'Pawn Shop', bank: 'First Motor Bank', gas: 'Gas Station', stash: 'Stash house', store: 'Party Store', diner: 'Coney Island Diner', bar: 'Bar', gunshop: 'Motor City Arms', lobby: 'Office Lobby', police: 'Police HQ', hospital: 'Receiving Hospital', casino: 'Greektown Casino', museum: 'Art Institute', station: 'Central Station', warehouse: 'Warehouse', clothes: 'Threads (clothing)', barber: 'Barbershop', gym: 'Iron Gym' };
  function nameFor(type, sign) {
    if (sign >= 0 && type === 'store') return U.SIGNS[sign].charAt(0) + U.SIGNS[sign].slice(1).toLowerCase() + ' shop';
    return NAMES[type] || type;
  }

  // a commercial building fronting one side of a parcel
  function commercial(ch, r, x0, z0, x1, z1, door, opts) {
    const type = opts.type || null;
    const sign = type ? signFor(type, r) : -1;
    const floors = opts.floors;
    const H = 4.2 + floors * 3.5;
    building(ch, {
      x0, z0, x1, z1, door, gh: 4.2, H, style: opts.style || 'brick', col: opts.col || r.pick(BRICK),
      interior: type, sign, name: type ? nameFor(type, sign) : null,
      awning: type && r.chance(0.6) ? r.pick([0x7a1f1f, 0x1f4a7a, 0x2a5a2a, 0x222222, 0xa07a20]) : null,
      fireEscape: opts.style !== 'tower' && r.chance(0.5), storefront: opts.storefront,
    });
  }

  function sideOf(px, pz, L) {
    // nearest edge of lot L to a point -> door side
    const d = { w: px - L.x0, e: L.x1 - px, n: pz - L.z0, s: L.z1 - pz };
    let best = 'n';
    for (const k in d) if (d[k] < d[best]) best = k;
    return best;
  }

  function genDowntown(ch, i, j, r, dist) {
    const L = lotBounds(i, j);
    const hw = (L.x1 - L.x0) / 2, hd = (L.z1 - L.z0) / 2;
    for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) {
      const x0 = L.x0 + a * hw + (a ? 1.5 : 0), x1 = L.x0 + (a + 1) * hw - (a ? 0 : 1.5);
      const z0 = L.z0 + c * hd + (c ? 1.5 : 0), z1 = L.z0 + (c + 1) * hd - (c ? 0 : 1.5);
      const door = r.chance(0.5) ? (a ? 'e' : 'w') : (c ? 's' : 'n');
      const ins = r.range(0, 2);
      const tall = dist === 'downtown' ? r.range(6, 38) : dist === 'newcenter' ? r.range(4, 18) : r.range(2, 8);
      const style = dist === 'downtown' && r.chance(0.55) ? 'tower' : 'brick';
      const floors = Math.round(tall);
      const bx0 = x0 + (door === 'w' ? 0 : ins), bx1 = x1 - (door === 'e' ? 0 : ins), bz0 = z0 + (door === 'n' ? 0 : ins), bz1 = z1 - (door === 's' ? 0 : ins);
      commercial(ch, r, bx0, bz0, bx1, bz1, door, {
        type: shopPick(r, dist), floors, style, col: style === 'tower' ? r.pick(TOWER) : r.pick(BRICK),
      });
      // setback tier for tall buildings
      if (floors > 16) {
        const H = 4.2 + floors * 3.5, s = r.range(3, 6), h2 = r.range(10, 40);
        const g = style === 'tower' ? ch.tower : ch.brick;
        g.box(bx0 + s, H + 0.6, bz0 + s, bx1 - s, H + 0.6 + h2, bz1 - s, style === 'tower' ? r.pick(TOWER) : r.pick(BRICK), 8, 28);
        ch.plain.box(bx0 + s - 0.2, H + 0.6 + h2, bz0 + s - 0.2, bx1 - s + 0.2, H + 1.2 + h2, bz1 - s + 0.2, 0x8a8a8a);
        roofDetail(ch, { x0: bx0 + s, z0: bz0 + s, x1: bx1 - s, z1: bz1 - s, style, H: H + h2 }, H + 1.2 + h2);
      }
    }
    plaza(ch, L);
  }
  function plaza(ch, L) {
    ch.plain.box(L.x0, 0.15, L.z0, L.x1, 0.17, L.z1, 0x8d8a84, 0);
  }

  function genRowShops(ch, i, j, r, dist, skipNW) {
    const L = lotBounds(i, j);
    ch.plain.box(L.x0, 0.15, L.z0, L.x1, 0.17, L.z1, 0x6a6a66, 0);
    const depth = r.range(16, 22);
    // north and south rows
    for (const side of ['n', 's']) {
      let x = skipNW && side === 'n' ? L.x0 + 20 : L.x0;
      while (x < L.x1 - 8) {
        const w = Math.min(L.x1 - x, r.range(11, 20));
        if (L.x1 - x - w < 8) { /* absorb */ }
        const x1 = L.x1 - x - w < 8 ? L.x1 : x + w;
        const z0 = side === 'n' ? L.z0 : L.z1 - depth, z1 = side === 'n' ? L.z0 + depth : L.z1;
        const fl = r.int(1, dist === 'greektown' ? 4 : 3);
        commercial(ch, r, x + 0.1, z0, x1 - 0.1, z1, side, {
          type: r.chance(0.85) ? shopPick(r, dist) : null, floors: fl,
        });
        if (x === L.x0 && r.chance(0.8)) mural(ch, r, x + 0.08, z0 + 0.6, z1 - 0.6, 0.6, 4.2 + fl * 3.5 - 0.6, -1);
        if (x1 >= L.x1 - 0.01 && r.chance(0.8)) mural(ch, r, x1 - 0.08, z0 + 0.6, z1 - 0.6, 0.6, 4.2 + fl * 3.5 - 0.6, 1);
        if (dist === 'greektown') neon(ch, r, x + 1, x1 - 1, side === 'n' ? z0 - 0.4 : z1 + 0.4, 5.5 + r.range(0, 3));
        x = x1;
      }
    }
    // east and west short rows
    for (const side of ['w', 'e']) {
      const z0 = L.z0 + depth + 2, z1 = L.z1 - depth - 2;
      if (z1 - z0 < 10) continue;
      const x0 = side === 'w' ? L.x0 : L.x1 - depth * 0.9, x1 = side === 'w' ? L.x0 + depth * 0.9 : L.x1;
      commercial(ch, r, x0, z0, x1, z1, side, { type: r.chance(0.8) ? shopPick(r, dist) : null, floors: r.int(1, 3) });
    }
    // parked cars in middle lot
    for (let k = 0; k < 4; k++) C.parking.push({ x: (L.x0 + L.x1) / 2 + (k - 1.5) * 4, z: (L.z0 + L.z1) / 2, h: 0 });
    // dumpsters
    ch.plain.box((L.x0 + L.x1) / 2 - 1, 0.15, L.z0 + depth + 0.5, (L.x0 + L.x1) / 2 + 1, 1.5, L.z0 + depth + 1.8, 0x2a5a3a);
    M.addCol((L.x0 + L.x1) / 2 - 1, L.z0 + depth + 0.5, (L.x0 + L.x1) / 2 + 1, L.z0 + depth + 1.8, 0, 1.5);
  }

  function neon(ch, r, x0, x1, z, y) {
    const c = r.pick([0xff2a6d, 0x05d9e8, 0xffd319, 0x7b2cff, 0x00ff9f]);
    ch.glow.box(x0, y, z - 0.08, x1, y + 0.18, z + 0.08, c, 0);
  }

  function mural(ch, r, x, z0, z1, y0, y1, dir) {
    const uv = U.muralUV(r.int(0, 3));
    const xo = x + dir * 0.03;
    if (dir < 0) ch.mural._face([[xo, y0, z0], [xo, y0, z1], [xo, y1, z1], [xo, y1, z0]], -1, 0, 0, 0xffffff, uv);
    else ch.mural._face([[xo, y0, z1], [xo, y0, z0], [xo, y1, z0], [xo, y1, z1]], 1, 0, 0, 0xffffff, uv);
  }
  function flowers(g, x0, x1, z, r) {
    for (let x = x0; x < x1 - 0.3; x += 0.45) {
      g.box(x, 0.15, z - 0.25, x + 0.4, 0.3, z + 0.25, 0x5a3a20);
      g.box(x + 0.05, 0.3, z - 0.18, x + 0.35, 0.42 + r() * 0.15, z + 0.18, r.pick([0xff4d6d, 0xffd166, 0xc77dff, 0xff8fab, 0xffffff, 0xf77f00, 0x4cc9f0]));
    }
  }
  function genHouses(ch, i, j, r, dist, skipNW, skipSW) {
    const L = lotBounds(i, j);
    const sub = dist === 'suburbs';
    const grass = sub ? 0x6aa84f : 0x619a43;
    ch.plain.box(L.x0, 0.15, L.z0, L.x1, 0.17, L.z1, grass, 8);
    // alley
    const am = (L.z0 + L.z1) / 2;
    ch.plain.box(L.x0, 0.17, am - 1.5, L.x1, 0.19, am + 1.5, 0x6b675f, 0);
    const n = sub ? 4 : 5;
    const fw = (L.x1 - L.x0) / n;
    let cornerStore = !sub && !skipSW && r.chance(0.35);
    const gang = M.gangAt(i, j);
    let stashK = gang && r.chance(0.55) ? r.int(1, n - 2) : -1;
    if (gang) C.gangSpots.push({ x: L.x0 - 2, z: L.z0 - 2, gang });
    for (const side of ['n', 's']) {
      for (let k = 0; k < n; k++) {
        const lx0 = L.x0 + k * fw, lx1 = lx0 + fw;
        const front = side === 'n' ? L.z0 : L.z1;
        const dirz = side === 'n' ? 1 : -1;
        if (skipNW && k === 0 && side === 'n') continue;
        if (skipSW && k < 2 && side === 's') continue;
        if (cornerStore && k === 0 && side === 's') {
          cornerStore = false;
          const zA = front + dirz * 0.0, zB = front + dirz * 16;
          commercial(ch, r, lx0, Math.min(zA, zB), lx1 - 1, Math.max(zA, zB), side, { type: r.chance(0.08) ? 'gunshop' : 'store', floors: 0 });
          continue;
        }
        const roll = r();
        const vacant = !sub && roll < 0.1;
        const abandoned = !sub && !vacant && roll < 0.3;
        const burned = abandoned && r.chance(0.2);
        if (vacant) {
          // overgrown lot with junk
          for (let t = 0; t < 6; t++) {
            const px = lx0 + 1 + r() * (fw - 2), pz = front + dirz * (3 + r() * 14);
            ch.plain.box(px - 0.6, 0.15, pz - 0.6, px + 0.6, 0.5 + r() * 0.6, pz + 0.6, 0x4a6a2a);
          }
          if (r.chance(0.5)) tree(ch.plain, lx0 + fw / 2, front + dirz * 12, 0.9);
          continue;
        }
        const hw = sub ? r.range(10, 12.5) : r.range(7.5, 9.5), hd = sub ? r.range(10, 12) : r.range(9, 11);
        const setback = sub ? r.range(9, 12) : r.range(6, 8);
        const cx = lx0 + fw / 2 + r.range(-0.8, 0.8);
        const hz0 = side === 'n' ? front + setback : front - setback - hd;
        const hx0 = cx - hw / 2, hx1 = cx + hw / 2;
        const stash = side === 'n' && k === stashK;
        house(ch, hx0, hz0, hx1, hz0 + hd, side, {
          abandoned: abandoned && !stash, burned: burned && !stash, enterable: stash || r.chance(sub ? 0.35 : 0.4), big: sub, doorFrac: r.chance(0.5) ? 0.3 : 0.32, stash, gang,
        });
        if (stash) C.gangSpots.push({ x: cx, z: front + dirz * 3.5, gang, stash: true });
        else if (!abandoned && !burned && r.chance(0.7)) flowers(ch.plain, hx0 + hw * 0.66, hx1 - 0.2, side === 'n' ? hz0 - 0.5 : hz0 + hd + 0.5, r);
        // walkway + driveway
        const walkZ0 = Math.min(front, side === 'n' ? hz0 - 2.4 : hz0 + hd + 2.4), walkZ1 = Math.max(front, side === 'n' ? hz0 - 2.4 : hz0 + hd + 2.4);
        const wx = hx0 + hw * 0.3;
        ch.plain.box(wx - 0.6, 0.17, walkZ0, wx + 0.6, 0.19, walkZ1, 0xa8a49c, 0);
        const dx = hx1 + 0.6;
        if (dx + 3 < lx1) {
          ch.plain.box(dx, 0.17, Math.min(front, hz0), dx + 3, 0.19, Math.max(front, hz0 + hd), abandoned ? 0x6a665e : 0x9a968e, 0);
          if (!abandoned && r.chance(0.5)) C.parking.push({ x: dx + 1.5, z: side === 'n' ? front + 4 : front - 4, h: side === 'n' ? Math.PI : 0, driveway: true });
        }
        // fence at back
        const bz = side === 'n' ? am - 1.6 : am + 1.6;
        if (r.chance(0.7)) {
          ch.plain.box(lx0, 0.15, bz - 0.04, lx1, 1.2, bz + 0.04, 0x8a8a8a);
          M.addCol(lx0, bz - 0.05, lx1, bz + 0.05, 0, 1.2);
        }
        if (r.chance(sub ? 0.8 : 0.5)) {
          const tx = lx0 + r.range(1.5, fw - 1.5), tz = front + dirz * r.range(2, 4.5);
          tree(ch.plain, tx, tz, r.range(0.8, 1.2), r.chance(0.2) ? 'autumn' : null);
          M.addCol(tx - 0.25, tz - 0.25, tx + 0.25, tz + 0.25, 0, 3);
        }
        if (abandoned && r.chance(0.6)) {
          const px = lx0 + r.range(1, fw - 2), pz = front + dirz * r.range(2, 5);
          ch.plain.box(px, 0.15, pz, px + 1.4, 0.6, pz + 0.8, r.pick([0x5a5a5a, 0x3a2a1a, 0x7a6a5a]));
        }
      }
    }
  }

  function genMarket(ch, i, j, r) {
    const L = lotBounds(i, j);
    ch.plain.box(L.x0, 0.15, L.z0, L.x1, 0.17, L.z1, 0x77736a, 0);
    // two open sheds
    for (let s = 0; s < 2; s++) {
      const x0 = L.x0 + 6 + s * 36, x1 = x0 + 30, z0 = L.z0 + 10, z1 = L.z1 - 10;
      for (let z = z0; z <= z1; z += 6) for (const x of [x0, x1]) {
        ch.plain.box(x - 0.3, 0.15, z - 0.3, x + 0.3, 6, z + 0.3, 0x2a4a3a);
        M.addCol(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 0, 6);
      }
      ch.plain.box(x0 - 1, 6, z0 - 1, x1 + 1, 6.3, z1 + 1, 0x7a1f1f, 0);
      ch.plain.gable(x0 - 1, z0 - 1, x1 + 1, z1 + 1, 6.3, 3, 0x8a2a2a, false, 0x2a4a3a);
      // stalls with produce
      for (let z = z0 + 2; z < z1 - 2; z += 6) for (const x of [x0 + 3, x1 - 6]) {
        ch.plain.box(x, 0.15, z, x + 3, 0.9, z + 2, 0x7a5a3a);
        M.addCol(x, z, x + 3, z + 2, 0, 0.9);
        for (let k = 0; k < 4; k++) ch.plain.box(x + 0.15 + k * 0.7, 0.9, z + 0.3, x + 0.75 + k * 0.7, 1.15, z + 1.7, r.pick([0xd62828, 0xf77f00, 0x6a994e, 0xfcbf49, 0x7b2cbf]));
      }
      C.shops.push({ x: x0 + 4.5, z: z0 + 5, h: 0, role: 'vendor' });
    }
    // Eastern Market mural walls
    commercial(ch, r, L.x0, L.z0, L.x0 + 20, L.z0 + 8, 'n', { type: 'store', floors: 1 });
    commercial(ch, r, L.x1 - 20, L.z1 - 8, L.x1, L.z1, 's', { type: 'diner', floors: 1 });
  }

  function genWarehouses(ch, i, j, r) {
    const L = lotBounds(i, j);
    ch.plain.box(L.x0, 0.15, L.z0, L.x1, 0.17, L.z1, 0x6e6c66, 0);
    building(ch, { x0: L.x0, z0: L.z0, x1: L.x1, z1: L.z0 + 34, door: 'n', gh: 7, H: 7, style: 'brick', col: r.pick(BRICK), interior: 'warehouse', name: 'Warehouse', storefront: false, roofStuff: 'some' });
    commercial(ch, r, L.x0, L.z1 - 30, L.x0 + 38, L.z1, 's', { type: r.chance(0.5) ? 'bar' : null, floors: r.int(3, 6) });
    commercial(ch, r, L.x1 - 38, L.z1 - 30, L.x1, L.z1, 's', { type: null, floors: r.int(2, 5), style: 'ruin' });
    for (let k = 0; k < 6; k++) C.parking.push({ x: L.x0 + 10 + k * 5, z: L.z0 + 40, h: Math.PI / 2 });
  }

  // ------------------------------------------------------------------ landmarks
  function gasStation(ch, r, x0, z0, x1, z1) {
    // street on the south (z1) side
    ch.plain.box(x0, 0.15, z0, x1, 0.19, z1, 0x8c8a86, 0);
    const brand = r.pick([[0xd62828, 0xffffff], [0x1d4ed8, 0xffd60a], [0x15803d, 0xfacc15], [0xf97316, 0xffffff]]);
    // convenience store at the back
    building(ch, { x0: x0 + 1, z0, x1: x0 + 15, z1: z0 + 11, door: 's', gh: 4.2, H: 4.2, style: 'brick', col: 0xf2efe8, interior: 'store', robKind: 'gas', sign: 12, name: 'Gas Station Mart', awning: brand[0], roofStuff: 'none' });
    // canopy
    const cx0 = x0 + 3, cx1 = x1 - 1.5, cz0 = z1 - 12.5, cz1 = z1 - 2.5;
    ch.plain.box(cx0, 5.0, cz0, cx1, 5.7, cz1, brand[1], 0);
    ch.glow.box(cx0 - 0.02, 5.0, cz0 - 0.02, cx1 + 0.02, 5.25, cz1 + 0.02, brand[0], 8);
    for (let k = 0; k < 6; k++) ch.glow.box(cx0 + 1 + k * ((cx1 - cx0 - 2) / 5) - 0.6, 4.98, cz0 + 2, cx0 + 1 + k * ((cx1 - cx0 - 2) / 5) + 0.6, 5.0, cz1 - 2, 0xffffff, 1 | 2 | 4 | 16 | 32);
    for (const [px, pz] of [[cx0 + 1.5, cz0 + 1.5], [cx1 - 1.5, cz0 + 1.5], [cx0 + 1.5, cz1 - 1.5], [cx1 - 1.5, cz1 - 1.5]]) { ch.plain.box(px - 0.25, 0.15, pz - 0.25, px + 0.25, 5.0, pz + 0.25, 0xd8d8d8); M.addCol(px - 0.25, pz - 0.25, px + 0.25, pz + 0.25, 0, 5); }
    // pump islands
    const midZ = (cz0 + cz1) / 2;
    for (let k = 0; k < 2; k++) {
      const px = cx0 + (cx1 - cx0) * (0.3 + k * 0.4);
      ch.plain.box(px - 0.6, 0.15, midZ - 2.6, px + 0.6, 0.35, midZ + 2.6, 0xc8c8c8);
      for (const dz of [-1.3, 1.3]) {
        const pz = midZ + dz;
        ch.plain.box(px - 0.4, 0.35, pz - 0.45, px + 0.4, 1.9, pz + 0.45, brand[0]);
        ch.plain.box(px - 0.42, 1.9, pz - 0.47, px + 0.42, 2.1, pz + 0.47, brand[1]);
        ch.glow.box(px - 0.3, 1.25, pz - 0.47, px + 0.3, 1.65, pz - 0.45, 0x80ffb0, 4 | 8);
        ch.glow.box(px - 0.3, 1.25, pz + 0.45, px + 0.3, 1.65, pz + 0.47, 0x80ffb0, 4 | 8);
        M.addCol(px - 0.4, pz - 0.45, px + 0.4, pz + 0.45, 0, 2.1);
        C.pumps.push({ x: px, z: pz, alive: true });
      }
    }
    // price sign
    const sx = x1 - 1.2, sz = z1 - 1;
    ch.plain.box(sx - 0.15, 0.15, sz - 0.15, sx + 0.15, 7, sz + 0.15, 0x555555);
    ch.plain.box(sx - 1.4, 7, sz - 0.25, sx + 1.4, 9.4, sz + 0.25, brand[1]);
    ch.glow.box(sx - 1.2, 7.2, sz - 0.27, sx + 1.2, 7.9, sz + 0.27, 0xff3030, 4 | 8);
    ch.glow.box(sx - 1.2, 8.1, sz - 0.27, sx + 1.2, 8.8, sz + 0.27, brand[0], 4 | 8);
    M.addCol(sx - 0.15, sz - 0.15, sx + 0.15, sz + 0.15, 0, 7);
    // air pump + ice box
    ch.plain.box(x0 + 15.5, 0.19, z0 + 2, x0 + 17, 1.3, z0 + 3, 0x2a6ad8);
    M.addCol(x0 + 15.5, z0 + 2, x0 + 17, z0 + 3, 0, 1.3);
    for (let k = 0; k < 2; k++) C.parking.push({ x: x0 + 18 + k * 3.2, z: z0 + 5, h: Math.PI });
  }
  const LANDMARK = {
    rencen(ch, L, r) {
      // podium with lobby + five glass cylinders
      building(ch, { x0: L.x0 + 4, z0: L.z0 + 22, x1: L.x1 - 4, z1: L.z1, door: 's', gh: 6, H: 14, style: 'tower', col: 0xdfe8f0, interior: 'lobby', name: 'Renaissance Tower Lobby', sign: 6, roofStuff: 'none' });
      const cx = (L.x0 + L.x1) / 2, cz = L.z0 + 46;
      ch.tower.cyl(cx, cz, 13, 14.6, 225, 28, 0xd8e4ee, 28);
      ch.plain.cyl(cx, cz, 13.4, 225, 229, 28, 0x8a959e);
      ch.glow.cyl(cx, cz, 13.2, 214, 218, 28, 0xffffff, false);
      for (const [dx, dz] of [[-24, -14], [24, -14], [-24, 16], [24, 16]]) {
        ch.tower.cyl(cx + dx, cz + dz, 8, 14.6, 150, 20, 0xd0dce8, 28);
        ch.plain.cyl(cx + dx, cz + dz, 8.3, 150, 152, 20, 0x8a959e);
      }
      M.addCol(cx - 13, cz - 13, cx + 13, cz + 13, 14, 230);
      ch.plain.box(L.x0, 0.15, L.z0, L.x1, 0.17, L.z0 + 22, 0x8d8a84, 0);
    },
    stadium(ch, L) {
      const x0 = L.x0 + 2, x1 = L.x1 - 2, z0 = L.z0 + 2, z1 = L.z1 - 2;
      ch.plain.box(x0 + 12, 0.17, z0 + 12, x1 - 12, 0.2, z1 - 12, 0x3a8a3a, 0);
      for (let k = 0; k < 9; k++) ch.plain.box(x0 + 14 + k * 5.7, 0.2, z0 + 13, x0 + 14.3 + k * 5.7, 0.22, z1 - 13, 0xf0f0f0, 0);
      // stands: stepped, gaps in corners for entry
      const tiers = 6;
      for (let t = 0; t < tiers; t++) {
        const o = 12 - t * 1.8, y = 0.2 + t * 1.6, c = t % 2 ? 0x1f3a6a : 0x2a4a80;
        ch.plain.box(x0 + 10, y, z0 + o - 1.8, x1 - 10, y + 1.6, z0 + o, c);
        ch.plain.box(x0 + 10, y, z1 - o, x1 - 10, y + 1.6, z1 - o + 1.8, c);
        ch.plain.box(x0 + o - 1.8, y, z0 + 14, x0 + o, y + 1.6, z1 - 14, c);
        ch.plain.box(x1 - o, y, z0 + 14, x1 - o + 1.8, y + 1.6, z1 - 14, c);
      }
      M.addCol(x0 + 10, z0, x1 - 10, z0 + 12, 0, 12); M.addCol(x0 + 10, z1 - 12, x1 - 10, z1, 0, 12);
      M.addCol(x0, z0 + 14, x0 + 12, z1 - 14, 0, 12); M.addCol(x1 - 12, z0 + 14, x1, z1 - 14, 0, 12);
      // outer wall
      ch.brick.box(x0 + 10, 0, z0 - 0.5, x1 - 10, 12, z0, 0xb05a3a, 8, 28);
      ch.brick.box(x0 + 10, 0, z1, x1 - 10, 12, z1 + 0.5, 0xb05a3a, 8, 28);
      ch.brick.box(x0 - 0.5, 0, z0 + 14, x0, 12, z1 - 14, 0xb05a3a, 8, 28);
      ch.brick.box(x1, 0, z0 + 14, x1 + 0.5, 12, z1 - 14, 0xb05a3a, 8, 28);
      // light towers
      for (const [x, z] of [[x0 + 5, z0 + 5], [x1 - 5, z0 + 5], [x1 - 5, z1 - 5], [x0 + 5, z1 - 5]]) {
        ch.plain.box(x - 0.4, 0, z - 0.4, x + 0.4, 28, z + 0.4, 0x8a8a8a);
        ch.glow.box(x - 2.5, 28, z - 0.4, x + 2.5, 30, z + 0.4, 0xffffee, 0);
        M.addCol(x - 0.4, z - 0.4, x + 0.4, z + 0.4);
      }
      C.interiors.push({ x0: x0 + 12, z0: z0 + 12, x1: x1 - 12, z1: z1 - 12, name: 'Lions Field', h: 30 });
    },
    park(ch, L, r) {
      ch.plain.box(L.x0, 0.15, L.z0, L.x1, 0.17, L.z1, 0x5c8f3e, 0);
      const cx = (L.x0 + L.x1) / 2, cz = (L.z0 + L.z1) / 2;
      ch.plain.box(cx - 2, 0.17, L.z0, cx + 2, 0.19, L.z1, 0xb4ada0, 0);
      ch.plain.box(L.x0, 0.17, cz - 2, L.x1, 0.19, cz + 2, 0xb4ada0, 0);
      ch.plain.cyl(cx, cz, 7, 0.15, 0.8, 24, 0x9a9a94);
      ch.glow.cyl(cx, cz, 6.4, 0.8, 0.82, 24, 0x4aa8d8, true);
      ch.plain.cyl(cx, cz, 1.2, 0.8, 4.5, 10, 0x7a7a74);
      ch.plain.cyl(cx, cz, 2.6, 4.5, 4.9, 12, 0x7a7a74);
      M.addCol(cx - 6.5, cz - 6.5, cx + 6.5, cz + 6.5, 0, 0.8);
      for (let k = 0; k < 18; k++) {
        const x = L.x0 + 4 + r() * (L.x1 - L.x0 - 8), z = L.z0 + 4 + r() * (L.z1 - L.z0 - 8);
        if (Math.abs(x - cx) < 10 || Math.abs(z - cz) < 10) continue;
        tree(ch.plain, x, z, r.range(0.9, 1.3));
        M.addCol(x - 0.25, z - 0.25, x + 0.25, z + 0.25, 0, 3);
      }
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2, x = cx + Math.sin(a) * 11, z = cz + Math.cos(a) * 11;
        ch.plain.box(x - 1, 0.15, z - 0.3, x + 1, 0.6, z + 0.3, 0x5a3a20);
      }
    },
    plaza(ch, L, r) {
      ch.plain.box(L.x0, 0.15, L.z0, L.x1, 0.17, L.z1, 0x9a968c, 0);
      const cx = (L.x0 + L.x1) / 2, cz = (L.z0 + L.z1) / 2 + 10;
      // ring fountain
      ch.plain.cyl(cx, cz, 12, 0.15, 1.0, 32, 0x8a8a84);
      ch.glow.cyl(cx, cz, 11.5, 1.0, 1.02, 32, 0x4aa8d8, true);
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        ch.plain.box(cx + Math.sin(a) * 9 - 0.3, 1.0, cz + Math.cos(a) * 9 - 0.3, cx + Math.sin(a) * 9 + 0.3, 6, cz + Math.cos(a) * 9 + 0.3, 0xb8b8b8);
      }
      ch.plain.cyl(cx, cz, 9.5, 6, 7, 24, 0xc8c8c8);
      M.addCol(cx - 11.5, cz - 11.5, cx + 11.5, cz + 11.5, 0, 1);
      // giant fist monument on a pyramid frame
      const fx = cx - 26, fz = L.z1 - 10;
      const b = 0x5a4a3a;
      for (const [dx, dz] of [[-4, -4], [4, -4], [4, 4], [-4, 4]]) ch.plain.quad([fx + dx, 0.15, fz + dz], [fx + dx * 0.95, 0.15, fz + dz * 0.95], [fx, 12, fz], [fx, 12, fz], b);
      ch.plain.box(fx - 0.15, 4, fz - 0.15, fx + 0.15, 12, fz + 0.15, 0x333333);
      ch.plain.box(fx - 1.6, 3.2, fz - 3.0, fx + 1.6, 6.2, fz + 0.5, 0x6a4a2a);
      ch.plain.box(fx - 0.9, 3.6, fz + 0.5, fx + 0.9, 5.8, fz + 6.5, 0x6a4a2a);
      ch.plain.box(fx - 1.9, 3.5, fz - 2.5, fx - 1.4, 5.0, fz - 1.0, 0x6a4a2a);
      M.addCol(fx - 4, fz - 4, fx + 4, fz + 4, 0, 12);
      C.interiors.push({ x0: L.x0, z0: L.z0, x1: L.x1, z1: L.z1, name: 'Hart Plaza', h: 50, outdoor: true });
    },
    fisher(ch, L, r) {
      const x0 = L.x0 + 18, x1 = L.x1 - 18, z0 = L.z0 + 6, z1 = L.z1 - 30;
      building(ch, { x0: L.x0, z0: L.z1 - 26, x1: L.x1, z1: L.z1, door: 's', gh: 6, H: 6 + 10 * 3.5, style: 'brick', col: 0xd8c8a8, interior: 'lobby', name: 'Fisher Building Arcade', sign: 6 });
      ch.brick.box(x0, 0, z0, x1, 115, z1, 0xd8c8a8, 8, 28);
      M.addCol(x0, z0, x1, z1, 0, 115);
      ch.plain.box(x0 + 2, 115, z0 + 2, x1 - 2, 125, z1 - 2, 0xd8c8a8);
      ch.glow.pyramid(x0 + 2, z0 + 2, x1 - 2, z1 - 2, 125, 18, 0xd9a520);
    },
    station(ch, L, r) {
      building(ch, { x0: L.x0, z0: L.z1 - 34, x1: L.x1, z1: L.z1, door: 's', gh: 15, H: 18, style: 'ruin', col: 0xc8b898, interior: 'station', name: 'Central Station (abandoned)', storefront: false, roofStuff: 'none' });
      ch.ruin.box(L.x0 + 12, 0, L.z0 + 4, L.x1 - 12, 70, L.z1 - 36, 0xc8b898, 8, 28);
      ch.plain.box(L.x0 + 11.5, 70, L.z0 + 3.5, L.x1 - 11.5, 72, L.z1 - 35.5, 0x8a7a68);
      M.addCol(L.x0 + 12, L.z0 + 4, L.x1 - 12, L.z1 - 36, 0, 72);
      for (let k = 0; k < 6; k++) {
        const x = L.x0 + 6 + k * 13.5;
        ch.plain.box(x - 0.8, 0.15, L.z1 - 1, x + 0.8, 15, L.z1 + 0.4, 0xd8ccb0);
      }
    },
    museum(ch, L, r) {
      ch.plain.box(L.x0, 0.15, L.z0, L.x1, 0.17, L.z1, 0x5c8f3e, 0);
      building(ch, { x0: L.x0 + 6, z0: L.z0 + 14, x1: L.x1 - 6, z1: L.z1 - 18, door: 's', gh: 9, H: 9, style: 'brick', col: 0xece6da, interior: 'museum', name: 'Art Institute', sign: 14, storefront: false, roofStuff: 'none' });
      // colonnade
      for (let k = 0; k < 10; k++) {
        const x = L.x0 + 20 + k * 4.5;
        ch.plain.cyl(x, L.z1 - 15, 0.6, 0.15, 9, 10, 0xf2eee6);
        M.addCol(x - 0.6, L.z1 - 15.6, x + 0.6, L.z1 - 14.4, 0, 9);
      }
      ch.plain.box(L.x0 + 17, 9, L.z1 - 17, L.x1 - 17, 10.2, L.z1 - 13.5, 0xf2eee6);
      ch.plain.gable(L.x0 + 17, L.z1 - 17, L.x1 - 17, L.z1 - 13.5, 10.2, 2.5, 0xe4ded2, true);
      ch.plain.box(L.x0 + 17, 0.15, L.z1 - 13.5, L.x1 - 17, 0.6, L.z1 - 11, 0xe8e4dc);
      // thinker-like statue
      ch.plain.box(L.x0 + 14, 0.15, L.z1 - 8, L.x0 + 16, 2.2, L.z1 - 6, 0xd8d4cc);
      ch.plain.box(L.x0 + 14.4, 2.2, L.z1 - 7.6, L.x0 + 15.6, 4.2, L.z1 - 6.4, 0x2f3a33);
      M.addCol(L.x0 + 14, L.z1 - 8, L.x0 + 16, L.z1 - 6, 0, 4.2);
    },
    hospital(ch, L, r) {
      plaza(ch, L);
      building(ch, { x0: L.x0 + 8, z0: L.z1 - 30, x1: L.x1 - 8, z1: L.z1, door: 's', gh: 4.5, H: 4.5 + 12 * 3.5, style: 'tower', col: 0xf0f0f0, interior: 'hospital', name: 'Receiving Hospital', sign: 11 });
      building(ch, { x0: L.x0 + 8, z0: L.z0, x1: L.x1 - 8, z1: L.z0 + 30, door: 'n', gh: 4.2, H: 4.2 + 5 * 3.5, style: 'brick', col: 0xd8d0c0, interior: 'lobby', name: 'Medical Offices' });
      ch.glow.box(L.x0 + 8, 46, L.z1 + 0.05, L.x0 + 20, 49, L.z1 + 0.25, 0xff2020, 0);
    },
    police(ch, L, r) {
      plaza(ch, L);
      building(ch, { x0: L.x0 + 4, z0: L.z1 - 36, x1: L.x1 - 4, z1: L.z1, door: 's', gh: 4.5, H: 4.5 + 8 * 3.5, style: 'brick', col: 0xb8b0a0, interior: 'police', name: 'Police Headquarters', sign: 10 });
      for (let k = 0; k < 6; k++) C.parking.push({ x: L.x0 + 10 + k * 6, z: L.z0 + 14, h: 0, police: true });
      commercial(ch, r, L.x0, L.z0, L.x0 + 30, L.z0 + 25, 'n', { type: 'diner', floors: 2 });
    },
    gunshop(ch, L, r, dist) {
      if (dist === 'downtown' || dist === 'midtown' || dist === 'corktown') genRowShops(ch, L.i, L.j, r, dist, true);
      else genHouses(ch, L.i, L.j, r, dist, true);
      // guaranteed gun shop on the north-west corner
      const x0 = L.x0 + 0.5, z0 = L.z0 + 0.5;
      ch.plain.box(x0 - 0.5, 0.15, z0 - 0.5, x0 + 22, 0.2, z0 + 20, 0x77736a, 0);
      building(ch, { x0, z0, x1: x0 + 18, z1: z0 + 16, door: 'n', gh: 4.2, H: 4.2 + 3.5, style: 'brick', col: 0x5a5a62, interior: 'gunshop', sign: 3, name: 'Motor City Arms', awning: 0x222222 });
    },
    casino(ch, L, r) {
      plaza(ch, L);
      building(ch, { x0: L.x0 + 4, z0: L.z0 + 30, x1: L.x1 - 4, z1: L.z1, door: 's', gh: 6, H: 6 + 26 * 3.5, style: 'tower', col: 0xe8d8c8, interior: 'casino', name: 'Greektown Casino', sign: 13 });
      neon(ch, r, L.x0 + 4, L.x1 - 4, L.z1 + 0.4, 6.5);
      neon(ch, r, L.x0 + 4, L.x1 - 4, L.z1 + 0.4, 7.2);
      commercial(ch, r, L.x0, L.z0, L.x1, L.z0 + 24, 'n', { type: 'bar', floors: 3 });
    },
    warehouses(ch, L, r) { genWarehouses(ch, L.i, L.j, r); },
    bank(ch, L, r, dist) {
      plaza(ch, L);
      const x0 = L.x0 + 6, x1 = L.x1 - 6, z0 = L.z1 - 40, z1 = L.z1;
      building(ch, { x0, z0, x1, z1, door: 's', gh: 7, H: 7 + 6 * 3.5, style: 'brick', col: 0xeee6d6, interior: 'bank', sign: -1, name: 'First Motor Bank', storefront: false });
      // classical portico
      for (let k = 0; k < 8; k++) { const x = x0 + 8 + k * ((x1 - x0 - 16) / 7); ch.plain.cyl(x, z1 + 2.2, 0.55, 0.15, 7, 12, 0xf4efe4); M.addCol(x - 0.55, z1 + 1.65, x + 0.55, z1 + 2.75, 0, 7); }
      ch.plain.box(x0 + 6, 7, z1 - 0.2, x1 - 6, 8.2, z1 + 3.2, 0xf4efe4);
      ch.plain.gable(x0 + 6, z1 - 0.2, x1 - 6, z1 + 3.2, 8.2, 2.6, 0xe8e2d4, true);
      ch.plain.box(x0 + 6, 0.15, z1, x1 - 6, 0.45, z1 + 3.4, 0xe8e4dc);
      const uv = U.signUV(16);
      const bx = (x0 + x1) / 2;
      ch.plain.box(bx - 6.3, 8.2, z1 + 3.0, bx + 6.3, 11.4, z1 + 3.2, 0x1a1a1a);
      ch.sign._face([[bx - 6, 8.35, z1 + 3.25], [bx + 6, 8.35, z1 + 3.25], [bx + 6, 11.25, z1 + 3.25], [bx - 6, 11.25, z1 + 3.25]], 0, 0, 1, 0xffffff, uv);
      commercial(ch, r, L.x0, L.z0, L.x0 + 34, L.z0 + 26, 'n', { type: 'diner', floors: r.int(2, 6) });
      commercial(ch, r, L.x1 - 34, L.z0, L.x1, L.z0 + 26, 'n', { type: 'store', floors: r.int(2, 6) });
    },
    autoshop(ch, L, r, dist) {
      plaza(ch, L);
      const gx0 = L.x0 + 4, gx1 = L.x0 + 44, gz0 = L.z1 - 26, gz1 = L.z1 - 1, gh = 5.6, t = 0.3;
      const wall = 0x3d5a80, trim = 0xf77f00;
      ch.plain.box(gx0, 0.15, gz0, gx1, 0.18, gz1, 0x77736a, 0);
      const W2 = (a0, b0, a1, b1, y0, y1, c) => { ch.plain.box(a0, y0, b0, a1, y1, b1, c); M.addCol(a0, b0, a1, b1, y0, y1); };
      W2(gx0, gz0, gx1, gz0 + t, 0, gh, wall);
      W2(gx0, gz0, gx0 + t, gz1, 0, gh, wall);
      W2(gx1 - t, gz0, gx1, gz1, 0, gh, wall);
      const bays = [[gx0 + 3, gx0 + 11], [gx0 + 14, gx0 + 22]];
      let x = gx0;
      for (const [a, b] of bays) { if (a - x > 0.1) W2(x, gz1 - t, a, gz1, 0, gh, wall); ch.plain.box(a, 4.4, gz1 - t, b, gh, gz1, wall); M.addCol(a, gz1 - t, b, gz1, 4.4, gh); x = b; }
      W2(x, gz1 - t, gx1 - 6, gz1, 0, gh, wall);
      W2(gx1 - 4, gz1 - t, gx1, gz1, 0, gh, wall);
      ch.plain.box(gx1 - 6, 2.6, gz1 - t, gx1 - 4, gh, gz1, wall);
      W2(gx0 + 26, gz0, gx0 + 26 + t, gz1 - 6, 0, gh, 0xd8d2c4);
      ch.plain.box(gx0 - 0.3, gh, gz0 - 0.3, gx1 + 0.3, gh + 0.5, gz1 + 0.3, 0x2a2a2a);
      ch.plain.box(gx0, gh - 0.6, gz1, gx1, gh - 0.3, gz1 + 0.15, trim);
      for (const [a, b] of bays) {
        // lift + tools
        for (const s of [a + 0.6, b - 0.9]) { ch.plain.box(s, 0.18, gz0 + 6, s + 0.3, 3.2, gz0 + 6.3, 0xf2c200); M.addCol(s, gz0 + 6, s + 0.3, gz0 + 6.3, 0, 3.2); }
        ch.plain.box(a + 0.6, 2.9, gz0 + 6, b - 0.6, 3.1, gz0 + 6.3, 0xf2c200);
        for (let k = 0; k < 3; k++) ch.plain.box(a + 0.4 + k * 2.2, 0.18, gz0 + 0.4, a + 2.2 + k * 2.2, 1.1, gz0 + 1.0, k % 2 ? 0xc1121f : 0x1d3557);
        ch.plain.box(a - 0.1, 0.17, gz1 - 7, b + 0.1, 0.19, gz1 - 0.3, 0xf2f2f2, 0);
        C.autoBays.push({ x0: a, z0: gz0 + 1.5, x1: b, z1: gz1 + 3, name: 'Detroit Auto Body', first: a === bays[0][0] });
      }
      for (let k = 0; k < 4; k++) { const tx = gx0 + 23.5, tz = gz0 + 2 + k * 1.2; ch.plain.cyl(tx, tz, 0.4, 0.18, 0.9 + (k % 2) * 0.3, 10, 0x161616); }
      M.addCol(gx0 + 23, gz0 + 1.5, gx0 + 24, gz0 + 6.5, 0, 1.2);
      // office counter + mechanic
      ch.plain.box(gx0 + 28, 0.15, gz0 + 8, gx1 - 2, 1.1, gz0 + 9, 0x6b4a2a); M.addCol(gx0 + 28, gz0 + 8, gx1 - 2, gz0 + 9, 0, 1.1);
      C.shops.push({ x: gx0 + 9, z: gz0 + 3, h: 0, role: 'mechanic' });
      C.interiors.push({ x0: gx0, z0: gz0, x1: gx1, z1: gz1, name: 'Detroit Auto Body', h: gh });
      const uv = U.signUV(18), sx = gx0 + 12.5;
      ch.plain.box(sx - 5.2, gh + 0.5, gz1 - 0.1, sx + 5.2, gh + 3.2, gz1 + 0.1, 0x111111);
      ch.sign._face([[sx - 5, gh + 0.6, gz1 + 0.12], [sx + 5, gh + 0.6, gz1 + 0.12], [sx + 5, gh + 3.1, gz1 + 0.12], [sx - 5, gh + 3.1, gz1 + 0.12]], 0, 0, 1, 0xffffff, uv);
      for (let k = 0; k < 5; k++) C.parking.push({ x: L.x0 + 50 + k * 5, z: L.z1 - 12, h: 0 });
      commercial(ch, r, L.x0, L.z0, L.x1, L.z0 + 30, 'n', { type: r.pick(['store', 'diner', 'bar']), floors: r.int(1, 3) });
    },
    compound(ch, L, r, dist) {
      const gang = M.gangAt(L.i, L.j) || 'kings';
      ch.plain.box(L.x0, 0.15, L.z0, L.x1, 0.18, L.z1, 0x5a5a52, 8);
      // chain-link fence with a gate on the south side
      const fc = 0x8a8f94;
      const fence = (x0, z0, x1, z1) => { ch.plain.box(x0, 0.15, z0, x1, 2.4, z1, fc); M.addCol(x0, z0, x1, z1, 0, 2.4); };
      fence(L.x0 + 1, L.z0 + 1, L.x1 - 1, L.z0 + 1.1);
      fence(L.x0 + 1, L.z0 + 1, L.x0 + 1.1, L.z1 - 1);
      fence(L.x1 - 1.1, L.z0 + 1, L.x1 - 1, L.z1 - 1);
      fence(L.x0 + 1, L.z1 - 1.1, L.x0 + 34, L.z1 - 1);
      fence(L.x0 + 46, L.z1 - 1.1, L.x1 - 1, L.z1 - 1);
      for (let x = L.x0 + 1; x < L.x1; x += 4) ch.plain.box(x - 0.06, 0.15, L.z0 + 0.95, x + 0.06, 2.6, L.z0 + 1.15, 0x5a5a5a);
      building(ch, { x0: L.x0 + 8, z0: L.z0 + 6, x1: L.x1 - 8, z1: L.z0 + 34, door: 's', gh: 5, H: 5, style: 'ruin', col: 0x9a8a78, interior: 'compound', gang, name: M.GANGS[gang].name + ' compound', storefront: false, roofStuff: 'some' });
      mural(ch, r, L.x0 + 8 - 0.02, L.z0 + 8, L.z0 + 32, 0.5, 4.6, -1);
      // burnt cars, barrels, couches
      for (let k = 0; k < 3; k++) { const x = L.x0 + 10 + k * 18, z = L.z1 - 18; ch.plain.box(x, 0.15, z, x + 4.4, 1.3, z + 1.9, 0x2a2522); ch.plain.box(x + 1, 1.3, z + 0.2, x + 3.2, 1.9, z + 1.7, 0x1a1816); M.addCol(x, z, x + 4.4, z + 1.9, 0, 1.9); }
      for (let k = 0; k < 6; k++) { const x = L.x0 + 6 + k * 11, z = L.z0 + 42; ch.plain.cyl(x, z, 0.35, 0.15, 1.1, 10, 0x2a4a7a); }
      for (const [x, z] of [[L.x0 + 20, L.z0 + 46], [L.x1 - 22, L.z0 + 48], [L.x0 + 40, L.z1 - 8]]) C.gangSpots.push({ x, z, gang, stash: true });
    },
    gas(ch, L, r, dist) {
      genHouses(ch, L.i, L.j, r, dist, false, true);
      gasStation(ch, r, L.x0, L.z1 - 26, L.x0 + 2 * ((L.x1 - L.x0) / (dist === 'suburbs' ? 4 : 5)) - 0.5, L.z1);
    },
  };
  // the gunshop landmark may overlap houses on the NW corner: generator handles by clearing first house
  // (we simply shift houses: genHouses will place houses; overlapping first lot is acceptable visually? no -> skip)

  // ------------------------------------------------------------------ street furniture
  function streetFurniture(ch, i, j, r, dist) {
    const L = lotBounds(i, j);
    const o = M.SW / 2;
    const lampEvery = 25;
    // lamps along all four sidewalks (outer edge near curb)
    const curb = 0.6;
    const lamps = [];
    for (let x = L.x0 + 6; x < L.x1 - 3; x += lampEvery) { lamps.push([x, L.z0 - M.SW + curb, 1]); lamps.push([x, L.z1 + M.SW - curb, -1]); }
    for (let z = L.z0 + 6; z < L.z1 - 3; z += lampEvery) { lamps.push([L.x0 - M.SW + curb, z, 2]); lamps.push([L.x1 + M.SW - curb, z, -2]); }
    if (dist === 'downtown' || dist === 'midtown' || dist === 'newcenter' || dist === 'greektown' || dist === 'corktown') {
      for (let x = L.x0 + 18; x < L.x1 - 6; x += 25) for (const z of [L.z0 - M.SW + 0.9, L.z1 + M.SW - 0.9]) {
        ch.plain.box(x - 0.6, 0.15, z - 0.6, x + 0.6, 0.45, z + 0.6, 0x6a6a66);
        tree(ch.plain, x, z, r.range(0.75, 0.95), r.chance(0.15) ? 'autumn' : null);
        M.addCol(x - 0.6, z - 0.6, x + 0.6, z + 0.6, 0, 3);
      }
    }
    for (const [x, z, d] of lamps) {
      ch.plain.box(x - 0.09, 0.15, z - 0.09, x + 0.09, 7, z + 0.09, 0x3a3d40);
      const ax = Math.abs(d) === 2 ? -Math.sign(d) * 1.4 : 0, az = Math.abs(d) === 1 ? -Math.sign(d) * 1.4 : 0;
      ch.plain.box(Math.min(x, x + ax) - 0.06, 6.9, Math.min(z, z + az) - 0.06, Math.max(x, x + ax) + 0.06, 7.0, Math.max(z, z + az) + 0.06, 0x3a3d40);
      ch.glow.box(x + ax - 0.3, 6.75, z + az - 0.3, x + ax + 0.3, 6.9, z + az + 0.3, 0xfff0c0, 0);
      C.lamps.push(x + ax, 6.6, z + az);
      M.addCol(x - 0.12, z - 0.12, x + 0.12, z + 0.12, 0, 7);
    }
    // hydrant, trash can, bench, bus stop
    const sx = L.x0 - o, sz = L.z1 + o;
    ch.plain.box(sx - 0.15, 0.15, sz - 6.15, sx + 0.15, 0.9, sz - 5.85, 0xc0392b);
    if (dist !== 'suburbs' && r.chance(0.6)) {
      const bx = (L.x0 + L.x1) / 2 + r.range(-20, 20), bz = L.z1 + M.SW - 1.0;
      ch.plain.box(bx - 1.5, 0.15, bz - 0.25, bx + 1.5, 0.6, bz + 0.25, 0x2a5a8a);
      ch.plain.box(bx - 1.8, 0.15, bz + 0.6, bx - 1.7, 2.6, bz + 0.7, 0x888888);
      ch.plain.box(bx + 1.7, 0.15, bz + 0.6, bx + 1.8, 2.6, bz + 0.7, 0x888888);
      ch.plain.box(bx - 1.9, 2.6, bz - 0.4, bx + 1.9, 2.7, bz + 0.8, 0x2a5a8a);
      M.addCol(bx - 1.5, bz - 0.25, bx + 1.5, bz + 0.25, 0, 0.6);
    }
    if (r.chance(0.7)) {
      const tx = L.x1 + o - 1, tz = L.z0 - o + 3;
      ch.plain.cyl(tx, tz, 0.35, 0.15, 1.1, 8, 0x2a3a2a);
      M.addCol(tx - 0.35, tz - 0.35, tx + 0.35, tz + 0.35, 0, 1.1);
    }
    // traffic signal poles at the block's NW corner (one per intersection)
    const node = M.nodeAt(i, j);
    if (node.signal) signalPoles(ch, node);
    if (i === M.NX - 1) { const n2 = M.nodeAt(i + 1, j); if (n2.signal) signalPoles(ch, n2); }
    if (j === M.NZ - 1) { const n3 = M.nodeAt(i, j + 1); if (n3.signal) signalPoles(ch, n3); if (i === M.NX - 1) { const n4 = M.nodeAt(i + 1, j + 1); if (n4.signal) signalPoles(ch, n4); } }
  }
  const signalHeads = []; // {x,y,z, axis, face:[dx,dz]}
  function signalPoles(ch, n) {
    const h = M.RW / 2 + 0.8;
    // for each incoming approach, a head on the far-right corner facing the driver
    for (const L of n.inn) {
      // pole at near-right corner (right side of approach, before intersection)
      const px = n.x - L.dx * h + L.rx * h, pz = n.z - L.dz * h + L.rz * h;
      ch.plain.box(px - 0.1, 0.15, pz - 0.1, px + 0.1, 5.6, pz + 0.1, 0x2a2a2a);
      // arm over lane
      const ax = px - L.rx * 3.2, az = pz - L.rz * 3.2;
      ch.plain.box(Math.min(px, ax) - 0.06, 5.5, Math.min(pz, az) - 0.06, Math.max(px, ax) + 0.06, 5.6, Math.max(pz, az) + 0.06, 0x2a2a2a);
      ch.plain.box(ax - 0.25, 4.6, az - 0.25, ax + 0.25, 5.5, az + 0.25, 0x1a1a1a);
      signalHeads.push({ x: ax - L.dx * 0.27, y: 5.05, z: az - L.dz * 0.27, axis: L.axis, h: L.heading + Math.PI });
      M.addCol(px - 0.12, pz - 0.12, px + 0.12, pz + 0.12, 0, 5.6);
    }
  }

  // ------------------------------------------------------------------ roads + ground
  function roads(scene) {
    const g = new Geo(true), gi = new Geo(true), gw = new Geo(true);
    const hw = M.RW / 2;
    for (let j = 0; j <= M.NZ; j++) for (let i = 0; i <= M.NX; i++) {
      const x = M.X(i), z = M.Z(j);
      gi.hquad(x - hw, z - hw, x + hw, z + hw, 0.01, 0xffffff, [0, 0, 1, 0, 1, 1, 0, 1]);
      if (i < M.NX) {
        const xa = x + hw, xb = M.X(i + 1) - hw, len = xb - xa;
        // horizontal road: texture u across width -> along z ; v along x
        g._face([[xa, 0.01, z + hw], [xb, 0.01, z + hw], [xb, 0.01, z - hw], [xa, 0.01, z - hw]], 0, 1, 0, 0xffffff, [1, 0, 1, len / 12, 0, len / 12, 0, 0]);
      }
      if (j < M.NZ) {
        const za = z + hw, zb = M.Z(j + 1) - hw, len = zb - za;
        g._face([[x - hw, 0.01, zb], [x + hw, 0.01, zb], [x + hw, 0.01, za], [x - hw, 0.01, za]], 0, 1, 0, 0xffffff, [0, len / 12, 1, len / 12, 1, 0, 0, 0]);
      }
    }
    // sidewalks: ring around each block (raised)
    for (let j = 0; j < M.NZ; j++) for (let i = 0; i < M.NX; i++) {
      const x0 = M.X(i) + hw, x1 = M.X(i + 1) - hw, z0 = M.Z(j) + hw, z1 = M.Z(j + 1) - hw, s = M.SW;
      const c = 0xd0ccc4;
      gw.box(x0, 0, z0, x1, 0.15, z0 + s, c, 12, 4);
      gw.box(x0, 0, z1 - s, x1, 0.15, z1, c, 12, 4);
      gw.box(x0, 0, z0 + s, x0 + s, 0.15, z1 - s, c, 12, 4);
      gw.box(x1 - s, 0, z0 + s, x1, 0.15, z1 - s, c, 12, 4);
    }
    // fix sidewalk top uvs (box gives constant uv for top); re-emit tops with tiled uvs
    const walkTop = new Geo(true);
    for (let j = 0; j < M.NZ; j++) for (let i = 0; i < M.NX; i++) {
      const x0 = M.X(i) + hw, x1 = M.X(i + 1) - hw, z0 = M.Z(j) + hw, z1 = M.Z(j + 1) - hw, s = M.SW;
      const q = (a, b, c, d) => walkTop.hquad(a, b, c, d, 0.152, 0xd8d4cc, [a / 3, -d / 3, c / 3, -d / 3, c / 3, -b / 3, a / 3, -b / 3]);
      q(x0, z0, x1, z0 + s); q(x0, z1 - s, x1, z1); q(x0, z0 + s, x0 + s, z1 - s); q(x1 - s, z0 + s, x1, z1 - s);
    }
    [g.mesh(mats.road), gi.mesh(mats.inter), gw.mesh(mats.walk), walkTop.mesh(mats.walk)].forEach((m) => scene.add(m));
    // ground plane
    // sits well below the roads and is depth-pushed back so it can never z-fight with them on low-precision GPUs
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshLambertMaterial({ color: 0x4a5a3a, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 8 }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(M.W / 2, -0.12, M.H / 2);
    scene.add(ground);
    // edges: tree belts around the outside
    const belt = new Geo(false);
    const rr = U.rng(99);
    for (let k = 0; k < 160; k++) {
      const side = k % 3;
      let x, z;
      if (side === 0) { x = rr.range(-40, M.W + 40); z = rr.range(-40, -12); }
      else if (side === 1) { x = rr.range(-40, -12); z = rr.range(-40, M.H); }
      else { x = rr.range(M.W + 12, M.W + 40); z = rr.range(-40, M.H); }
      tree(belt, x, z, rr.range(1, 1.6));
    }
    // distant suburb silhouettes beyond the wall
    for (let k = 0; k < 90; k++) {
      const a = rr.range(0, Math.PI * 2), d = rr.range(900, 1300);
      const x = M.W / 2 + Math.sin(a) * d, z = M.H / 2 + Math.cos(a) * d;
      if (z > M.RIVER_Z) continue;
      const s = rr.range(8, 25), h = rr.range(6, 30);
      belt.box(x - s, 0, z - s, x + s, h, z + s, rr.pick([0x6a6a70, 0x7a7068, 0x5a6068]));
    }
    scene.add(belt.mesh(mats.plain));
  }

  function river(scene) {
    const g = new Geo(false);
    const z0 = M.H + M.RW / 2;
    // riverwalk
    g.box(-60, 0, z0, M.W + 60, 0.15, M.RIVER_Z, 0xb0aca4);
    g.box(-60, -3, M.RIVER_Z, M.W + 60, 0.15, M.RIVER_Z + 1, 0x8a8680);
    for (let x = -50; x < M.W + 50; x += 3) g.box(x, 0.15, M.RIVER_Z, x + 0.1, 1.1, M.RIVER_Z + 0.1, 0x2a2a2a);
    g.box(-60, 1.0, M.RIVER_Z, M.W + 60, 1.1, M.RIVER_Z + 0.12, 0x2a2a2a);
    for (let x = 20; x < M.W; x += 40) {
      tree(g, x, z0 + 12, 1);
      g.box(x + 10, 0.15, z0 + 14, x + 12, 0.6, z0 + 14.6, 0x5a3a20);
    }
    // far shore (Windsor-style skyline)
    const fz = M.RIVER_Z + 520;
    g.box(-800, -1, fz, M.W + 800, 1.5, fz + 300, 0x4a5a3a);
    const r = U.rng(5);
    for (let k = 0; k < 70; k++) {
      const x = r.range(-300, M.W + 300), w = r.range(15, 40), d = r.range(15, 40), h = r.range(10, k % 7 === 0 ? 110 : 45);
      g.box(x, 1.5, fz + 10 + r.range(0, 120), x + w, h, fz + 10 + d + r.range(0, 120), r.pick([0x8a8e94, 0x9a9488, 0x7a8088, 0xa0a4aa]));
    }
    // suspension bridge to the west
    const bx = -160;
    const deck = 0x5a6a74;
    g.box(bx - 8, 30, M.RIVER_Z - 400, bx + 8, 32, fz + 50, deck);
    for (const zt of [M.RIVER_Z + 90, fz - 90]) {
      for (const dx of [-7, 7]) g.box(bx + dx - 1.2, -2, zt - 1.2, bx + dx + 1.2, 110, zt + 1.2, deck);
      g.box(bx - 8, 100, zt - 1, bx + 8, 104, zt + 1, deck);
    }
    const cable = (za, zb, ya, yb, sag) => {
      const n = 24;
      for (let s = 0; s < n; s++) {
        const t0 = s / n, t1 = (s + 1) / n;
        const y0 = U.lerp(ya, yb, t0) - Math.sin(t0 * Math.PI) * sag, y1 = U.lerp(ya, yb, t1) - Math.sin(t1 * Math.PI) * sag;
        for (const dx of [-7, 7]) {
          g.box(bx + dx - 0.3, Math.min(y0, y1), U.lerp(za, zb, t0), bx + dx + 0.3, Math.max(y0, y1) + 0.6, U.lerp(za, zb, t1), 0x3a4a54);
          if (s % 2 === 0) g.box(bx + dx - 0.08, 32, U.lerp(za, zb, t0), bx + dx + 0.08, y0, U.lerp(za, zb, t0) + 0.16, 0x3a4a54);
        }
      }
    };
    cable(M.RIVER_Z + 90, fz - 90, 108, 108, 70);
    scene.add(g.mesh(mats.plain));
    const water = new THREE.Mesh(new THREE.PlaneGeometry(6000, 560), mats.water);
    water.rotation.x = -Math.PI / 2; water.position.set(M.W / 2, -1.2, M.RIVER_Z + 260);
    scene.add(water);
    C.water = water;
    M.addCol(-100, M.RIVER_Z, M.W + 100, M.RIVER_Z + 2, -5, 999);
  }

  // traffic light heads as instanced meshes (red / yellow / green)
  function signals(scene) {
    const n = signalHeads.length;
    const geo = new THREE.BoxGeometry(0.3, 0.22, 0.06);
    const mk = (c) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: c }), n); m.frustumCulled = false; scene.add(m); return m; };
    C.sig = { heads: signalHeads, r: mk(0xff2a1a), y: mk(0xffc21a), g: mk(0x2aff6a), last: '' };
  }
  const dummy = new THREE.Object3D();
  C.updateSignals = function (phase) {
    const key = phase.ns + phase.ew;
    if (!C.sig || C.sig.last === key) return;
    C.sig.last = key;
    const { heads, r, y, g } = C.sig;
    heads.forEach((hd, k) => {
      const st = phase[hd.axis];
      [['r', r, 0.27], ['y', y, 0], ['g', g, -0.27]].forEach(([s, mesh, off]) => {
        dummy.position.set(hd.x, hd.y + off, hd.z);
        dummy.rotation.set(0, hd.h, 0);
        const on = s === st;
        dummy.scale.setScalar(on ? 1 : 0.0001);
        dummy.updateMatrix();
        mesh.setMatrixAt(k, dummy.matrix);
      });
    });
    r.instanceMatrix.needsUpdate = y.instanceMatrix.needsUpdate = g.instanceMatrix.needsUpdate = true;
  };

  // ------------------------------------------------------------------ build all
  C.build = function (scene) {
    makeMaterials();
    roads(scene);
    river(scene);
    for (let j = 0; j < M.NZ; j++) for (let i = 0; i < M.NX; i++) {
      const ch = newChunk(i, j);
      const r = U.rng(i * 7919 + j * 104729 + 17);
      const dist = M.district(i, j);
      const sp = M.SPECIAL[i + ',' + j];
      const L = lotBounds(i, j);
      L.i = i; L.j = j;
      if (sp && LANDMARK[sp]) LANDMARK[sp](ch, L, r, dist);
      else if (dist === 'downtown' || dist === 'newcenter' || dist === 'midtown') genDowntown(ch, i, j, r, dist);
      else if (dist === 'greektown' || dist === 'corktown' || dist === 'mexicantown') genRowShops(ch, i, j, r, dist);
      else if (dist === 'market') genMarket(ch, i, j, r);
      else if (dist === 'rivertown') (r.chance(0.5) ? genWarehouses : genRowShops)(ch, i, j, r, dist);
      else genHouses(ch, i, j, r, dist);
      streetFurniture(ch, i, j, r, dist);
      finishChunk(ch, scene);
    }
    signals(scene);
  };

  // distance culling of chunk meshes
  C.cull = function (px, pz, far) {
    const f2 = (far + 75) ** 2, i2 = 150 ** 2;
    for (const ch of C.chunks) {
      const d2 = (ch.cx - px) ** 2 + (ch.cz - pz) ** 2;
      const ve = d2 < f2, vi = d2 < i2;
      for (const m of ch.ext) m.visible = ve;
      for (const m of ch.int) m.visible = vi;
    }
  };
  C.house = (ch, x0, z0, x1, z1, door, opts) => house(ch, x0, z0, x1, z1, door, opts);
  C.interiorAt = function (x, z) {
    for (const r of C.interiors) if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return r;
    return null;
  };
})();

'use strict';
// Smooth jointed humanoids (shoulder/elbow, hip/knee), faces, hair styles, two body builds,
// walk / aim / hands-up animation, ragdoll-lite death and limb dismemberment. Detailed gun models.
(function () {
  const U = MC.U, Merge = U.Merge;
  const SKIN = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0x6b4226, 0x4a2c17, 0xffdbac, 0xd9a07a];
  const SHIRT = [0xe63946, 0x1d7cf2, 0x2ec27e, 0xf5f5f5, 0x1f1f24, 0x9b5de5, 0xff7b25, 0x8d99ae, 0x00b4a6, 0xffc43d, 0x355070, 0xff5d8f, 0x6a994e, 0x3a86ff];
  const PANTS = [0x2b3a55, 0x1b2631, 0x5d4037, 0x3d4a56, 0x2d3fa8, 0x18181b, 0x8a6a4a, 0x4e5b31, 0xc9b38a];
  const HAIR = [0x0f0f10, 0x2b1a10, 0x4a2c17, 0x8a5a2a, 0xd9b26a, 0x8a8a8a, 0xa8321e];
  const HAIRSTYLES = ['short', 'short', 'fade', 'afro', 'long', 'bald', 'cap', 'braids', 'bun'];
  let mat, gunMat;

  const sockets = {
    torso: [0, 0.95, 0], head: [0, 1.58, 0], armL: [0.235, 1.5, 0], armR: [-0.235, 1.5, 0], legL: [0.1, 0.95, 0], legR: [-0.1, 0.95, 0],
  };

  function buildTorso(o) {
    const g = new Merge();
    const f = o.female;
    const sh = f ? 0.17 : 0.2;
    // lathe profile: [radius, height]
    const prof = f
      ? [[0.001, -0.02], [0.15, 0.0], [0.16, 0.08], [0.125, 0.2], [0.14, 0.34], [0.155, 0.44], [sh, 0.56], [0.12, 0.64], [0.05, 0.67]]
      : [[0.001, -0.02], [0.145, 0.0], [0.15, 0.1], [0.145, 0.22], [0.16, 0.36], [0.18, 0.48], [sh, 0.57], [0.13, 0.65], [0.05, 0.68]];
    g.lathe(prof, o.top, 1.22, 0.72, 0, 0, 0, 14);
    // pelvis / pants
    g.sphere(0.165, 0.11, 0.115, o.pants, 0, 0.02, 0);
    g.cyl(0.148, 0.15, 0.06, o.belt || 0x1a1a1a, 0, 0.1, 0, 0, 0, 0, 14);
    if (o.jacket) {
      // open jacket over shirt: two front panels + collar
      g.lathe(prof.map((p) => [p[0] + 0.012, p[1]]).slice(1, 8), o.jacket, 1.22, 0.74, 0, 0.0, -0.004, 14);
      g.box(0.09, 0.42, 0.02, o.top, 0, 0.36, 0.11);
      g.box(0.26, 0.05, 0.12, o.jacket, 0, 0.63, -0.01);
    }
    if (o.hoodie) g.sphere(0.12, 0.08, 0.07, o.top, 0, 0.62, -0.1);
    if (o.cop) {
      g.box(0.06, 0.07, 0.015, 0xd4af37, 0.08, 0.45, 0.112);
      g.box(0.3, 0.05, 0.2, 0x111111, 0, 0.1, 0);
      g.box(0.05, 0.12, 0.05, 0x111111, -0.17, 0.06, 0.03);
      g.box(0.11, 0.06, 0.012, 0x0c1424, -0.07, 0.47, 0.11);
    }
    if (o.vest) g.lathe([[0.155, 0.16], [0.17, 0.3], [0.19, 0.46], [0.18, 0.56]], o.vest, 1.24, 0.78, 0, 0, 0, 12);
    if (f) { g.sphere(0.07, 0.065, 0.06, o.top, 0.065, 0.42, 0.075); g.sphere(0.07, 0.065, 0.06, o.top, -0.065, 0.42, 0.075); }
    return g;
  }
  function buildHead(o) {
    const g = new Merge();
    const s = o.skin, hair = o.hair;
    g.cyl(0.05, 0.055, 0.12, s, 0, 0.04, 0, 0, 0, 0, 10);
    g.sphere(0.105, 0.125, 0.115, s, 0, 0.2, 0.005);           // cranium
    g.sphere(0.085, 0.07, 0.09, s, 0, 0.135, 0.025);            // jaw
    g.box(0.03, 0.05, 0.04, U.mul(s, 0.92), 0, 0.185, 0.115, -0.25, 0, 0); // nose
    g.sphere(0.02, 0.032, 0.015, U.mul(s, 0.9), 0.104, 0.19, 0);  // ears
    g.sphere(0.02, 0.032, 0.015, U.mul(s, 0.9), -0.104, 0.19, 0);
    g.sphere(0.016, 0.012, 0.008, 0xffffff, 0.038, 0.218, 0.101); // eyes
    g.sphere(0.016, 0.012, 0.008, 0xffffff, -0.038, 0.218, 0.101);
    g.sphere(0.008, 0.008, 0.006, 0x1a1208, 0.038, 0.218, 0.108);
    g.sphere(0.008, 0.008, 0.006, 0x1a1208, -0.038, 0.218, 0.108);
    g.box(0.04, 0.008, 0.01, hair, 0.04, 0.244, 0.104, 0, 0, -0.1);  // brows
    g.box(0.04, 0.008, 0.01, hair, -0.04, 0.244, 0.104, 0, 0, 0.1);
    g.box(0.045, 0.01, 0.01, o.female ? 0xb04050 : 0x7a3a34, 0, 0.128, 0.108); // mouth
    if (o.beard) g.sphere(0.09, 0.06, 0.09, hair, 0, 0.12, 0.035);
    const st = o.cop ? 'copcap' : o.hairStyle;
    const capOf = (r, col, yo) => {
      const geo = new THREE.SphereGeometry(r, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
      g.add(geo, col, U.mat4(0, 0.2 + (yo || 0), 0, -0.25, 0, 0, 1, 1.05, 1.05)); geo.dispose();
    };
    switch (st) {
      case 'short': capOf(0.118, hair); break;
      case 'fade': capOf(0.112, hair, 0.01); break;
      case 'afro': g.sphere(0.16, 0.14, 0.16, hair, 0, 0.27, -0.02); break;
      case 'long': capOf(0.12, hair); g.box(0.22, 0.26, 0.06, hair, 0, 0.1, -0.08); g.box(0.04, 0.2, 0.08, hair, 0.1, 0.12, 0.0); g.box(0.04, 0.2, 0.08, hair, -0.1, 0.12, 0.0); break;
      case 'braids': capOf(0.118, hair); for (let k = -2; k <= 2; k++) g.cyl(0.015, 0.012, 0.22, hair, k * 0.035, 0.08, -0.1); break;
      case 'bun': capOf(0.118, hair); g.sphere(0.055, 0.055, 0.055, hair, 0, 0.31, -0.07); break;
      case 'cap': capOf(0.12, o.capCol || 0x222222); g.box(0.2, 0.015, 0.1, o.capCol || 0x222222, 0, 0.265, 0.12, -0.12, 0, 0); break;
      case 'copcap':
        g.cyl(0.125, 0.135, 0.08, 0x14203a, 0, 0.3, 0, 0, 0, 0, 14);
        g.box(0.2, 0.012, 0.09, 0x080808, 0, 0.268, 0.12, -0.15, 0, 0);
        g.box(0.03, 0.03, 0.01, 0xd4af37, 0, 0.3, 0.13);
        break;
      default: break;
    }
    if (o.bandana) g.cyl(0.11, 0.11, 0.05, o.bandana, 0, 0.26, 0.0, -0.2, 0, 0, 14);
    return g;
  }
  function buildUpperArm(o) {
    const g = new Merge();
    const sl = o.jacket || o.top;
    g.sphere(0.068, 0.07, 0.068, sl, 0, -0.01, 0);
    g.cyl(0.058, 0.048, 0.3, o.sleeveless ? o.skin : sl, 0, -0.15, 0);
    return g;
  }
  function buildForearm(o) {
    const g = new Merge();
    const long = o.longSleeve || o.jacket || o.cop;
    g.sphere(0.046, 0.046, 0.046, long ? (o.jacket || o.top) : o.skin, 0, 0, 0);
    g.cyl(0.045, 0.036, 0.25, long ? (o.jacket || o.top) : o.skin, 0, -0.125, 0);
    if (long) g.cyl(0.04, 0.04, 0.03, o.jacket || o.top, 0, -0.24, 0);
    g.sphere(0.04, 0.06, 0.028, o.gloves || o.skin, 0, -0.3, 0.005);   // hand
    g.sphere(0.015, 0.03, 0.015, o.gloves || o.skin, 0.03, -0.285, 0.02, 0, 0, 0.5); // thumb
    return g;
  }
  function buildThigh(o) {
    const g = new Merge();
    g.sphere(0.088, 0.08, 0.09, o.pants, 0, -0.02, 0);
    g.cyl(0.085, 0.064, 0.45, o.shorts ? o.skin : o.pants, 0, -0.225, 0);
    if (o.shorts) g.cyl(0.09, 0.08, 0.24, o.pants, 0, -0.1, 0);
    return g;
  }
  function buildShin(o) {
    const g = new Merge();
    g.sphere(0.064, 0.064, 0.064, o.pants, 0, 0, 0);
    g.cyl(0.062, 0.046, 0.42, o.shorts ? o.skin : o.pants, 0, -0.21, 0);
    // shoe
    g.box(0.105, 0.075, 0.19, o.shoes, 0, -0.455, 0.035);
    g.sphere(0.055, 0.04, 0.07, o.shoes, 0, -0.455, 0.12);
    g.box(0.11, 0.02, 0.27, o.sole || 0xeeeeee, 0, -0.49, 0.05);
    return g;
  }

  class Char {
    constructor(o) {
      o = Object.assign({}, o || {});
      if (!mat) mat = new THREE.MeshLambertMaterial({ vertexColors: true });
      o.female = o.female !== undefined ? o.female : (!o.cop && Math.random() < 0.42);
      o.skin = o.skin || U.pick(SKIN);
      o.top = o.shirt || o.top || U.pick(SHIRT);
      o.pants = o.pants || U.pick(PANTS);
      o.hair = o.hair || U.pick(HAIR);
      o.shoes = o.shoes || U.pick([0x111111, 0x3a2a1a, 0xf2f2f2, 0x8a1a1a, 0x2a4a8a]);
      o.hairStyle = o.hairStyle || (o.bald ? 'bald' : o.female ? U.pick(['long', 'long', 'bun', 'braids', 'afro', 'short']) : U.pick(HAIRSTYLES));
      if (o.beard === undefined) o.beard = !o.female && Math.random() < 0.25;
      if (o.jacket === undefined && !o.cop && Math.random() < 0.3) o.jacket = U.pick([0x2a2a2e, 0x4a3020, 0x1d3557, 0x6b705c, 0x9a1f2f]);
      if (!o.jacket && !o.cop && o.longSleeve === undefined) { o.longSleeve = Math.random() < 0.3; o.hoodie = o.longSleeve && Math.random() < 0.5; }
      if (!o.cop && o.shorts === undefined) o.shorts = Math.random() < 0.12;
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
    // aim: 0 none, 1 pistol, 2 rifle, 3 hands up
    animate(dt, speed, aim, pitch) {
      if (this.dead) return;
      const p = this.parts, G = this.group;
      const moving = speed > 0.2;
      const run = speed > 4.5;
      this.phase += dt * (moving ? 2.4 + speed * 1.1 : 0);
      const amp = moving ? Math.min(0.95, 0.3 + speed * 0.09) : 0;
      const sn = Math.sin(this.phase), sw = sn * amp;
      const k = Math.min(1, dt * 14);
      const L = (o, ax, v) => { o.rotation[ax] += (v - o.rotation[ax]) * k; };
      const att = (n) => p[n].parent === G;
      if (att('legL')) { L(p.legL, 'x', sw); L(p.legL.userData.lower, 'x', moving ? Math.max(0, -sn) * amp * 1.3 + 0.05 : 0.02); }
      if (att('legR')) { L(p.legR, 'x', -sw); L(p.legR.userData.lower, 'x', moving ? Math.max(0, sn) * amp * 1.3 + 0.05 : 0.02); }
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
      } else {
        arm('armL', -sw * 0.9, 0, -0.08, moving ? -0.25 - (run ? 0.9 : 0) : -0.08);
        arm('armR', sw * 0.9, 0, 0.08, moving ? -0.25 - (run ? 0.9 : 0) : -0.08);
      }
      if (att('torso')) { p.torso.rotation.x = moving ? Math.min(0.22, speed * 0.028) : 0; p.torso.rotation.y = moving && !aim ? sn * 0.08 : 0; }
      if (att('head')) p.head.rotation.x = aim && aim !== 3 ? -pt * 0.5 : 0;
      const bob = moving ? Math.abs(Math.cos(this.phase)) * 0.045 * Math.min(1, speed / 3) : Math.sin(this.phase * 0.3 + performance.now() * 0.002) * 0.004;
      p.torso.position.y = 0.95 + bob;
      if (att('head')) { p.head.position.y = 1.58 + bob; p.head.position.z = 0; }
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

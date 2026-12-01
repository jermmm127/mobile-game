'use strict';
// Low-poly humanoids with walk/aim animation, ragdoll-lite death and limb dismemberment.
(function () {
  const U = MC.U, Geo = U.Geo;
  const SKIN = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0x5c3a1e, 0x3d2614, 0xffdbac];
  const SHIRT = [0xc0392b, 0x2980b9, 0x27ae60, 0xf1f1f1, 0x222222, 0x8e44ad, 0xd35400, 0x7f8c8d, 0x16a085, 0xf39c12, 0x34495e, 0x6d4c41, 0x1a237e];
  const PANTS = [0x2c3e50, 0x1b2631, 0x5d4037, 0x37474f, 0x283593, 0x212121, 0x795548, 0x4e5b31];
  const HAIR = [0x111111, 0x2b1a10, 0x4a2c17, 0x8a6a3a, 0xc9a35a, 0x777777, 0xaa3311];
  let mat;

  class Char {
    constructor(o) {
      o = o || {};
      if (!mat) mat = new THREE.MeshLambertMaterial({ vertexColors: true });
      const skin = o.skin || U.pick(SKIN), shirt = o.shirt || U.pick(SHIRT), pants = o.pants || U.pick(PANTS);
      const hair = o.hair || U.pick(HAIR), shoes = o.shoes || U.pick([0x111111, 0x3a2a1a, 0xeeeeee, 0x8a1a1a]);
      const cop = !!o.cop;
      this.group = new THREE.Group();
      this.group.rotation.order = 'YXZ';
      this.parts = {};
      this.hp = o.hp || 100;
      this.partHP = { head: 45, armL: 40, armR: 40, legL: 55, legR: 55, torso: 220 };
      this.dead = false; this.phase = Math.random() * 6; this.lean = 0;
      const s = o.scale || (0.92 + Math.random() * 0.16);
      this.group.scale.setScalar(s);
      this.scale = s;

      const torso = new Geo(false);
      torso.box(-0.24, 0, -0.13, 0.24, 0.65, 0.13, shirt);
      torso.box(-0.245, 0, -0.135, 0.245, 0.09, 0.135, pants);
      if (o.jacket) { torso.box(-0.25, 0.08, -0.14, -0.05, 0.66, 0.14, o.jacket); torso.box(0.05, 0.08, -0.14, 0.25, 0.66, 0.14, o.jacket); }
      if (cop) { torso.box(0.08, 0.45, 0.13, 0.16, 0.53, 0.145, 0xd4af37); torso.box(-0.25, 0.0, -0.14, 0.25, 0.1, 0.14, 0x111111); }
      const head = new Geo(false);
      head.box(-0.06, 0, -0.06, 0.06, 0.08, 0.06, skin);
      head.box(-0.13, 0.06, -0.13, 0.13, 0.36, 0.14, skin);
      head.box(-0.08, 0.2, 0.14, -0.03, 0.24, 0.15, 0x111111);
      head.box(0.03, 0.2, 0.14, 0.08, 0.24, 0.15, 0x111111);
      head.box(-0.04, 0.1, 0.14, 0.04, 0.12, 0.148, 0x6a2a2a);
      if (cop) {
        head.box(-0.15, 0.32, -0.15, 0.15, 0.43, 0.15, 0x1a2a4a);
        head.box(-0.15, 0.32, 0.15, 0.15, 0.35, 0.25, 0x111111);
      } else if (!o.bald) {
        head.box(-0.14, 0.3, -0.15, 0.14, 0.4, 0.13, hair);
        head.box(-0.14, 0.14, -0.15, 0.14, 0.3, -0.1, hair);
      }
      const arm = () => {
        const g = new Geo(false);
        g.box(-0.07, -0.33, -0.07, 0.07, 0.04, 0.07, o.jacket || shirt);
        g.box(-0.062, -0.6, -0.062, 0.062, -0.33, 0.062, o.longSleeve || cop || o.jacket ? o.jacket || shirt : skin);
        g.box(-0.056, -0.71, -0.05, 0.056, -0.6, 0.06, skin);
        return g;
      };
      const leg = () => {
        const g = new Geo(false);
        g.box(-0.095, -0.86, -0.1, 0.095, 0.02, 0.1, pants);
        g.box(-0.1, -0.95, -0.11, 0.1, -0.86, 0.18, shoes);
        return g;
      };
      const add = (name, geo, x, y, z) => {
        const pivot = new THREE.Object3D();
        pivot.position.set(x, y, z);
        const mesh = new THREE.Mesh(geo.geometry(), mat);
        mesh.userData.part = name; mesh.userData.char = this;
        pivot.add(mesh);
        pivot.userData.mesh = mesh;
        pivot.userData.socket = new THREE.Vector3(x, y, z);
        this.group.add(pivot);
        this.parts[name] = pivot;
      };
      add('torso', torso, 0, 0.95, 0);
      add('head', head, 0, 1.6, 0);
      add('armL', arm(), 0.31, 1.55, 0);
      add('armR', arm(), -0.31, 1.55, 0);
      add('legL', leg(), 0.12, 0.95, 0);
      add('legR', leg(), -0.12, 0.95, 0);
      // blob shadow
      if (!Char.shadowGeo) {
        Char.shadowGeo = new THREE.CircleGeometry(0.45, 12); Char.shadowGeo.rotateX(-Math.PI / 2);
        Char.shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false });
      }
      this.shadow = new THREE.Mesh(Char.shadowGeo, Char.shadowMat);
      this.shadow.position.y = 0.03;
      this.group.add(this.shadow);
      this.weaponMesh = null;
    }
    setWeapon(mesh) {
      if (this.weaponMesh && this.weaponMesh.parent) this.weaponMesh.parent.remove(this.weaponMesh);
      this.weaponMesh = mesh;
      if (mesh && this.parts.armR.parent === this.group) {
        mesh.position.set(0, -0.66, 0.02);
        mesh.rotation.set(Math.PI / 2, 0, 0);
        this.parts.armR.add(mesh);
      }
    }
    // speed m/s; aim: 0 none, 1 pistol, 2 rifle; pitch radians
    animate(dt, speed, aim, pitch) {
      if (this.dead) return;
      const p = this.parts;
      const moving = speed > 0.2;
      this.phase += dt * (moving ? 2.1 + speed * 1.15 : 0);
      const amp = moving ? Math.min(1.05, 0.35 + speed * 0.1) : 0;
      const sw = Math.sin(this.phase) * amp;
      const lerp = (o, v) => (o.rotation.x += (v - o.rotation.x) * Math.min(1, dt * 14));
      if (p.legL.parent === this.group) lerp(p.legL, sw);
      if (p.legR.parent === this.group) lerp(p.legR, -sw);
      const pt = pitch || 0;
      if (aim) {
        if (p.armR.parent === this.group) { lerp(p.armR, -Math.PI / 2 - pt); p.armR.rotation.z = 0; p.armR.rotation.y = 0; }
        if (p.armL.parent === this.group) {
          if (aim === 2) { lerp(p.armL, -Math.PI / 2 - pt + 0.15); p.armL.rotation.z = 0; p.armL.rotation.y = -0.75; }
          else { lerp(p.armL, -Math.PI / 2 - pt + 0.1); p.armL.rotation.y = -0.6; p.armL.rotation.z = 0; }
        }
      } else {
        if (p.armL.parent === this.group) { lerp(p.armL, -sw * 0.85); p.armL.rotation.y = 0; p.armL.rotation.z = -0.06; }
        if (p.armR.parent === this.group) { lerp(p.armR, sw * 0.85); p.armR.rotation.y = 0; p.armR.rotation.z = 0.06; }
      }
      if (p.torso.parent === this.group) p.torso.rotation.x = moving ? Math.min(0.25, speed * 0.03) : 0;
      if (p.head.parent === this.group) p.head.rotation.x = aim ? -pt * 0.5 : 0;
      // bob
      const bob = moving ? Math.abs(Math.cos(this.phase)) * 0.05 * Math.min(1, speed / 3) : 0;
      p.torso.position.y = 0.95 + bob;
    }
    // ----- death -----
    die(dirX, dirZ, force) {
      if (this.dead) return;
      this.dead = true;
      const h = this.group.rotation.y;
      const fx = Math.sin(h), fz = Math.cos(h);
      const forward = dirX * fx + dirZ * fz > 0; // shot from behind -> fall forward
      this.fallTarget = forward ? Math.PI / 2 : -Math.PI / 2;
      this.fallT = 0;
      this.slideX = dirX * (force || 2); this.slideZ = dirZ * (force || 2);
      const p = this.parts;
      if (p.armL.parent === this.group) p.armL.rotation.set(U.rand(-0.6, 0.6), 0, -U.rand(0.4, 1.6));
      if (p.armR.parent === this.group) p.armR.rotation.set(U.rand(-0.6, 0.6), 0, U.rand(0.4, 1.6));
      if (p.legL.parent === this.group) p.legL.rotation.set(U.rand(-0.3, 0.3), 0, -U.rand(0, 0.35));
      if (p.legR.parent === this.group) p.legR.rotation.set(U.rand(-0.3, 0.3), 0, U.rand(0, 0.35));
      if (p.head.parent === this.group) p.head.rotation.set(0, U.rand(-1, 1), 0);
      this.poolTimer = 0.5;
    }
    launch(vx, vy, vz) {
      this.air = { vx, vy, vz, spin: U.rand(4, 9) * (Math.random() < 0.5 ? -1 : 1) };
    }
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
        const e = this.fallT * this.fallT;
        g.rotation.x = U.lerp(g.rotation.x, this.fallTarget, e);
      }
      g.position.x += this.slideX * dt; g.position.z += this.slideZ * dt;
      this.slideX *= Math.max(0, 1 - dt * 4); this.slideZ *= Math.max(0, 1 - dt * 4);
      const r = MC.map.pushOut(g.position.x, g.position.z, 0.3, g.position.y, g.position.y + 0.4);
      g.position.x = r.x; g.position.z = r.z;
      g.position.y = U.lerp(g.position.y, groundY + 0.13 * this.scale, Math.min(1, dt * 10));
      if (this.poolTimer > 0) {
        this.poolTimer -= dt;
        if (this.poolTimer <= 0) {
          const tp = new THREE.Vector3(); this.parts.torso.getWorldPosition(tp);
          MC.gore.decal(tp.x, tp.z, U.rand(1.6, 2.6), true);
        }
      }
      this.shadow.visible = false;
    }
    // ----- dismemberment -----
    detach(name, vx, vy, vz, explodeIt) {
      const p = this.parts[name];
      if (!p || p.parent !== this.group) return false;
      const G = MC.gore;
      p.updateWorldMatrix(true, false);
      const wp = new THREE.Vector3(), wq = new THREE.Quaternion(), ws = new THREE.Vector3();
      p.matrixWorld.decompose(wp, wq, ws);
      this.group.remove(p);
      if (MC.game && MC.game.stats) MC.game.stats.limbs++;
      // stump
      const stump = new THREE.Mesh(G.stumpGeo, G.stumpMat);
      stump.position.copy(p.userData.socket);
      this.group.add(stump);
      const socket = p.userData.socket.clone();
      const grp = this.group;
      G.emitter((out) => (grp.parent ? grp.localToWorld(out.copy(socket)) : null), 0, name === 'head' ? 1 : 0.5, 0, 3.5, 70);
      G.burst(wp.x, wp.y, wp.z, vx * 0.1, 0.6, vz * 0.1, 40, 5, 1.4, 0);
      if (explodeIt) {
        G.chunks(wp.x, wp.y, wp.z, name === 'head' ? 14 : 10, 6, vx * 0.05, vz * 0.05);
        G.burst(wp.x, wp.y, wp.z, 0, 0.5, 0, 90, 7, 2.2, 0);
        G.wallSprayFrom && G.wallSprayFrom(wp, vx, vz);
        p.traverse((o) => o.geometry && o.geometry.dispose());
        if (name === 'torso') this.torsoGone = true;
        return true;
      }
      p.position.copy(wp); p.quaternion.copy(wq); p.scale.copy(ws);
      MC.scene.add(p);
      const spin = 10;
      G.addGib(p, vx, vy, vz, U.rand(-spin, spin), U.rand(-spin, spin), U.rand(-spin, spin), 1.2);
      if (name === 'armR' && this.weaponMesh) this.weaponMesh = null;
      return true;
    }
    explodeAll(dirX, dirZ, force) {
      const f = force || 10;
      for (const n of ['head', 'armL', 'armR', 'legL', 'legR']) {
        const ex = Math.random() < 0.35;
        this.detach(n, dirX * f * U.rand(0.5, 1.2) + U.rand(-5, 5), U.rand(5, 12), dirZ * f * U.rand(0.5, 1.2) + U.rand(-5, 5), ex);
      }
      const tp = new THREE.Vector3(); this.parts.torso.getWorldPosition(tp);
      MC.gore.chunks(tp.x, tp.y + 0.3, tp.z, 22, 9, dirX, dirZ);
      MC.gore.burst(tp.x, tp.y + 0.3, tp.z, 0, 1, 0, 160, 9, 2.5, 0);
      MC.gore.decal(tp.x, tp.z, 3.5);
      if (Math.random() < 0.5) this.detach('torso', dirX * f, U.rand(4, 9), dirZ * f, true);
      else { const p = this.parts.torso; this.detach('torso', dirX * f * 0.6 + U.rand(-3, 3), U.rand(4, 8), dirZ * f * 0.6 + U.rand(-3, 3), false); void p; }
      this.torsoGone = true;
    }
    hasPart(n) { const p = this.parts[n]; return p && p.parent === this.group; }
    dispose() {
      if (this.group.parent) this.group.parent.remove(this.group);
      this.group.traverse((o) => { if (o.geometry && o.geometry !== Char.shadowGeo && o.geometry !== MC.gore.stumpGeo) o.geometry.dispose(); });
    }
  }
  MC.Char = Char;

  // ray vs character part boxes. returns {t, part, point} or null
  const ray = new THREE.Ray(), inv = new THREE.Matrix4(), hitP = new THREE.Vector3(), box = new THREE.Box3();
  MC.rayChar = function (ch, origin, dir, maxT) {
    let best = null;
    for (const name in ch.parts) {
      const p = ch.parts[name];
      if (p.parent !== ch.group) continue;
      const mesh = p.userData.mesh;
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      inv.copy(mesh.matrixWorld).invert();
      ray.origin.copy(origin); ray.direction.copy(dir);
      ray.applyMatrix4(inv);
      box.copy(mesh.geometry.boundingBox);
      box.expandByScalar(0.02);
      if (ray.intersectBox(box, hitP)) {
        hitP.applyMatrix4(mesh.matrixWorld);
        const t = hitP.distanceTo(origin);
        if (t < maxT && (!best || t < best.t)) best = { t, part: name, point: hitP.clone() };
      }
    }
    return best;
  };

  // simple weapon meshes held by characters
  MC.makeGunMesh = function (kind) {
    const g = new Geo(false);
    const blk = 0x1c1c1e, gr = 0x3a3a3c, wood = 0x6b4a2a;
    switch (kind) {
      case 'pistol': g.box(-0.025, -0.03, -0.02, 0.025, 0.04, 0.2, blk); g.box(-0.022, -0.13, -0.01, 0.022, -0.02, 0.06, gr); break;
      case 'smg': g.box(-0.03, -0.04, -0.05, 0.03, 0.05, 0.32, blk); g.box(-0.02, -0.2, 0.08, 0.02, -0.03, 0.13, gr); g.box(-0.022, -0.12, -0.02, 0.022, -0.03, 0.04, gr); break;
      case 'shotgun': g.box(-0.03, -0.03, -0.25, 0.03, 0.05, 0.6, gr); g.box(-0.035, -0.06, 0.15, 0.035, 0.0, 0.45, wood); g.box(-0.035, -0.12, -0.35, 0.035, 0.03, -0.1, wood); break;
      case 'rifle': g.box(-0.03, -0.04, -0.3, 0.03, 0.06, 0.62, blk); g.box(-0.025, -0.22, 0.1, 0.025, -0.04, 0.17, gr); g.box(-0.03, -0.12, -0.38, 0.03, 0.04, -0.15, gr); g.box(-0.012, 0.06, 0.0, 0.012, 0.1, 0.2, blk); break;
      case 'sniper': g.box(-0.03, -0.04, -0.35, 0.03, 0.05, 0.9, 0x2e3b2a); g.box(-0.035, 0.05, -0.05, 0.035, 0.12, 0.25, blk); g.box(-0.035, -0.12, -0.42, 0.035, 0.03, -0.15, 0x2e3b2a); break;
      case 'rpg': g.box(-0.07, -0.07, -0.45, 0.07, 0.07, 0.6, 0x3d4a2a); g.box(-0.09, -0.09, 0.55, 0.09, 0.09, 0.8, 0x2a3320); g.box(-0.02, -0.18, 0.0, 0.02, -0.07, 0.08, blk); break;
      case 'machete': g.box(-0.02, -0.02, -0.02, 0.02, 0.03, 0.13, 0x2a1a10); g.box(-0.006, -0.01, 0.13, 0.006, 0.07, 0.7, 0xc8ccd0); break;
      case 'grenade': g.box(-0.05, -0.05, -0.05, 0.05, 0.06, 0.05, 0x3d4a2a); break;
      default: return null;
    }
    const m = new THREE.Mesh(g.geometry(), mat || (mat = new THREE.MeshLambertMaterial({ vertexColors: true })));
    return m;
  };
})();

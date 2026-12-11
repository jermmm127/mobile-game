'use strict';
// Blood particles, decals (ground + wall), bullet holes, gibs, gore chunks, stump spurts.
(function () {
  const U = MC.U, M = MC.map;
  const G = (MC.gore = {});
  const N = 3000;
  let scene, pts, ppos, pcol, P;
  let decals, wallDecals, holes;
  const gibs = [], emitters = [], chunks = [];
  const dummy = new THREE.Object3D();
  G.level = 1; // gore multiplier

  G.init = function (sc) {
    scene = sc;
    P = { x: new Float32Array(N), y: new Float32Array(N), z: new Float32Array(N), vx: new Float32Array(N), vy: new Float32Array(N), vz: new Float32Array(N), life: new Float32Array(N), kind: new Uint8Array(N), next: 0 };
    const geo = new THREE.BufferGeometry();
    ppos = new Float32Array(N * 3); pcol = new Float32Array(N * 3);
    for (let k = 0; k < N; k++) ppos[k * 3 + 1] = -1000;
    geo.setAttribute('position', new THREE.BufferAttribute(ppos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(pcol, 3));
    geo.attributes.position.setUsage(THREE.DynamicDrawUsage);
    geo.attributes.color.setUsage(THREE.DynamicDrawUsage);
    pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.11, vertexColors: true, map: U.dotTexture(), alphaTest: 0.5, sizeAttenuation: true }));
    pts.frustumCulled = false;
    scene.add(pts);

    const splat = U.splatTexture(false), hole = U.splatTexture(true);
    const flat = new THREE.PlaneGeometry(1, 1); flat.rotateX(-Math.PI / 2);
    const mk = (geo, tex, n, color, wet) => {
      const opts = { map: tex, color, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 };
      // wet blood catches the light
      const mat = wet ? new THREE.MeshPhongMaterial(Object.assign(opts, { shininess: 90, specular: 0x5a2020 })) : new THREE.MeshLambertMaterial(opts);
      const m = new THREE.InstancedMesh(geo, mat, n);
      m.frustumCulled = false;
      dummy.scale.setScalar(0.0001); dummy.updateMatrix();
      for (let k = 0; k < n; k++) m.setMatrixAt(k, dummy.matrix);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(m);
      return { mesh: m, n, next: 0, items: [] };
    };
    decals = mk(flat, splat, 700, 0xffffff, true);
    wallDecals = mk(new THREE.PlaneGeometry(1, 1), splat, 250, 0xffffff, true);
    holes = mk(new THREE.PlaneGeometry(1, 1), hole, 300, 0xffffff);
    G.meatGeo = new THREE.BoxGeometry(0.13, 0.11, 0.12);
    G.meatMats = [new THREE.MeshLambertMaterial({ color: 0x8a0c0c }), new THREE.MeshLambertMaterial({ color: 0x5a0606 }), new THREE.MeshLambertMaterial({ color: 0xd8c8b0 })];
    G.stumpGeo = new THREE.CylinderGeometry(0.075, 0.085, 0.07, 9);
    G.stumpMat = new THREE.MeshPhongMaterial({ color: 0x8a0a0a, shininess: 60, specular: 0x552222 });
    G.boneGeo = new THREE.CylinderGeometry(0.022, 0.026, 0.09, 7);
    G.boneMat = new THREE.MeshLambertMaterial({ color: 0xeee6d2 });
    G.woundGeo = new THREE.SphereGeometry(1, 8, 6);
    G.woundMat = new THREE.MeshPhongMaterial({ color: 0x5a0303, shininess: 80, specular: 0x441111 });
    G.organGeo = new THREE.SphereGeometry(0.08, 7, 5);
    G.meatMats.push(new THREE.MeshPhongMaterial({ color: 0xc0505a, shininess: 70, specular: 0x442222 }), new THREE.MeshPhongMaterial({ color: 0x9a1c2a, shininess: 70, specular: 0x442222 }));
    // soft blood-mist puffs (sprites that bloom and fade at the wound)
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0, 'rgba(150,6,6,0.95)'); gr.addColorStop(0.45, 'rgba(110,0,0,0.55)'); gr.addColorStop(1, 'rgba(80,0,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    for (let k = 0; k < 28; k++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
      sp.visible = false; scene.add(sp); puffs.push({ sp, t: 0, d: 1, s0: 0.1, s1: 0.6, vx: 0, vy: 0, vz: 0 });
    }
  };
  const puffs = []; let puffNext = 0;
  G.puff = function (x, y, z, s0, s1, dur, vx, vy, vz) {
    const p = puffs[puffNext]; puffNext = (puffNext + 1) % puffs.length;
    if (!p) return;
    p.sp.position.set(x, y, z); p.sp.visible = true; p.t = 0; p.d = dur || 0.4; p.s0 = s0; p.s1 = s1; p.vx = vx || 0; p.vy = vy || 0; p.vz = vz || 0;
    p.sp.material.rotation = Math.random() * 6.28;
  };
  // bullet hitting flesh: the exit wound throws a cone of blood along the shot, a little back-spatter
  // toward the shooter, a bloom of mist, and drips. dmg scales everything; head hits are messier.
  G.impact = function (p, dir, dmg, part) {
    const big = dmg >= 60, head = part === 'head', k = U.clamp(dmg / 30, 0.6, 3) * (head ? 1.6 : 1);
    G.burst(p.x, p.y, p.z, dir.x, dir.y + 0.12, dir.z, Math.round(14 * k), 4 + k * 1.6, 0.55, 0);
    G.burst(p.x, p.y, p.z, dir.x * 0.6, dir.y + 0.3, dir.z * 0.6, Math.round(8 * k), 2 + k, 1.1, 3);
    G.burst(p.x, p.y, p.z, -dir.x * 0.5, 0.35, -dir.z * 0.5, Math.round(5 * k), 2.2, 0.9, 0);
    G.puff(p.x + dir.x * 0.15, p.y, p.z + dir.z * 0.15, 0.08, (head ? 0.75 : 0.45) * Math.min(1.6, k), head ? 0.5 : 0.35, dir.x * 1.6, 0.3, dir.z * 1.6);
    if (big || head) G.puff(p.x + dir.x * 0.4, p.y + 0.05, p.z + dir.z * 0.4, 0.15, 0.9 * Math.min(1.6, k), 0.6, dir.x * 2.5, 0.2, dir.z * 2.5);
    if (Math.random() < 0.7) G.decal(p.x + dir.x * U.rand(0.4, 1.6), p.z + dir.z * U.rand(0.4, 1.6), U.rand(0.25, 0.6) * Math.min(1.8, k));
  };

  // kind: 0 blood, 1 dust, 2 spark, 3 dark blood
  G.burst = function (x, y, z, dx, dy, dz, n, speed, spread, kind) {
    kind = kind || 0;
    if (kind === 0) n = Math.round(n * G.level);
    for (let k = 0; k < n; k++) {
      const i = P.next; P.next = (P.next + 1) % N;
      const s = speed * (0.35 + Math.random() * 0.9);
      P.x[i] = x; P.y[i] = y; P.z[i] = z;
      P.vx[i] = (dx + (Math.random() - 0.5) * spread) * s;
      P.vy[i] = (dy + (Math.random() - 0.3) * spread) * s;
      P.vz[i] = (dz + (Math.random() - 0.5) * spread) * s;
      P.life[i] = kind === 2 ? 0.25 + Math.random() * 0.2 : 1.6 + Math.random();
      P.kind[i] = kind;
      const c = kind === 1 ? [0.55, 0.53, 0.5] : kind === 2 ? [1, 0.85, 0.4] : Math.random() < 0.5 ? [0.55, 0.02, 0.02] : [0.35, 0.0, 0.0];
      pcol[i * 3] = c[0]; pcol[i * 3 + 1] = c[1]; pcol[i * 3 + 2] = c[2];
    }
  };

  function placeDecal(pool, x, y, z, rotY, rotX, size, grow, nx, nz) {
    const i = pool.next; pool.next = (pool.next + 1) % pool.n;
    pool.items[i] = { x, y, z, rotY, rotX, size: grow ? size * 0.2 : size, target: size, grow: !!grow };
    writeDecal(pool, i);
    pool.mesh.instanceMatrix.needsUpdate = true;
  }
  function writeDecal(pool, i) {
    const d = pool.items[i];
    dummy.position.set(d.x, d.y, d.z);
    dummy.rotation.set(d.rotX || 0, d.rotY, 0, 'YXZ');
    dummy.scale.setScalar(d.size);
    dummy.updateMatrix();
    pool.mesh.setMatrixAt(i, dummy.matrix);
  }
  G.groundY = function (x, z) {
    const inside = MC.city && MC.city.interiorAt(x, z);
    return (inside ? 0.18 : M.groundH(x, z) > 0 ? 0.19 : 0.01) + 0.025;
  };
  G.decal = function (x, z, size, grow) {
    placeDecal(decals, x, G.groundY(x, z), z, Math.random() * Math.PI * 2, 0, size, grow);
  };
  G.wallDecal = function (x, y, z, nx, nz, size) {
    const rotY = Math.atan2(nx, nz);
    placeDecal(wallDecals, x + nx * 0.03, y, z + nz * 0.03, rotY, 0, size * (0.8 + Math.random() * 0.6));
    // drips
    G.burst(x + nx * 0.05, y, z + nz * 0.05, nx * 0.2, -0.5, nz * 0.2, 4, 1.2, 0.3, 0);
  };
  G.hole = function (x, y, z, nx, ny, nz) {
    if (Math.abs(ny) > 0.5) {
      placeDecal(holes, x, y + 0.02, z, Math.random() * 6, -Math.PI / 2, 0.16);
    } else {
      placeDecal(holes, x + nx * 0.02, y, z + nz * 0.02, Math.atan2(nx, nz), 0, 0.16);
    }
  };

  // ------------------------------------------------------------------ gibs
  G.addGib = function (obj, vx, vy, vz, avx, avy, avz, bleed, ttl) {
    gibs.push({ obj, vx, vy, vz, avx, avy, avz, bleed: bleed === undefined ? 1 : bleed, life: ttl || 90, rest: false, r: 0.12 });
    if (gibs.length > 70) removeGib(0);
  };
  function removeGib(k) {
    const g = gibs[k];
    if (g.obj.parent) g.obj.parent.remove(g.obj);
    if (!g.shared) g.obj.traverse((o) => { if (o.geometry && o.geometry !== G.meatGeo && !o.userData.sharedGeo) o.geometry.dispose(); });
    gibs.splice(k, 1);
  }
  G.chunks = function (x, y, z, n, force, dx, dz) {
    n = Math.round(n * G.level);
    for (let k = 0; k < n; k++) {
      const kind = k % 7 === 0 ? 'bone' : k % 4 === 1 ? 'organ' : 'meat';
      const m = kind === 'bone' ? new THREE.Mesh(G.boneGeo, G.boneMat) : kind === 'organ' ? new THREE.Mesh(G.organGeo, G.meatMats[3 + (k % 2)]) : new THREE.Mesh(G.meatGeo, G.meatMats[k % 2]);
      const s = 0.6 + Math.random() * 1.2;
      m.scale.set(s, s * (0.6 + Math.random()), s);
      if (kind === 'bone') m.scale.set(1.3, 2 + Math.random(), 1.3);
      m.position.set(x + (Math.random() - 0.5) * 0.3, y + (Math.random() - 0.5) * 0.3, z + (Math.random() - 0.5) * 0.3);
      scene.add(m);
      const f = force * (0.4 + Math.random());
      gibs.push({ obj: m, vx: (dx || 0) * f * 0.6 + (Math.random() - 0.5) * f, vy: Math.random() * f * 0.9 + 1, vz: (dz || 0) * f * 0.6 + (Math.random() - 0.5) * f, avx: Math.random() * 12, avy: Math.random() * 12, avz: Math.random() * 12, bleed: 0.4, life: 40, rest: false, r: 0.06, shared: true });
    }
    while (gibs.length > 130) removeGib(0);
  };
  // fine red mist (bigger, faster, short-lived)
  G.mist = function (x, y, z) {
    for (let k = 0; k < 40; k++) G.burst(x, y, z, (Math.random() - 0.5) * 2, Math.random() * 1.2, (Math.random() - 0.5) * 2, 1, 6, 0.4, 3);
  };
  G.emitter = function (getPos, dirX, dirY, dirZ, life, rate) {
    emitters.push({ getPos, dx: dirX, dy: dirY, dz: dirZ, life, rate: rate || 60, acc: 0 });
    if (emitters.length > 40) emitters.shift();
  };

  const tmpV = new THREE.Vector3();
  G.update = function (dt) {
    for (const p of puffs) {
      if (!p.sp.visible) continue;
      p.t += dt; const f = p.t / p.d;
      if (f >= 1) { p.sp.visible = false; continue; }
      const e = 1 - (1 - f) * (1 - f);
      p.sp.scale.setScalar(p.s0 + (p.s1 - p.s0) * e);
      p.sp.material.opacity = 0.85 * (1 - f);
      p.sp.position.x += p.vx * dt; p.sp.position.y += p.vy * dt - 0.3 * dt; p.sp.position.z += p.vz * dt;
      p.vx *= 0.9; p.vz *= 0.9;
    }
    // particles
    for (let i = 0; i < N; i++) {
      if (P.life[i] <= 0) continue;
      P.life[i] -= dt;
      P.vy[i] -= (P.kind[i] === 1 ? 6 : 16) * dt;
      P.x[i] += P.vx[i] * dt; P.y[i] += P.vy[i] * dt; P.z[i] += P.vz[i] * dt;
      const gy = G.groundY(P.x[i], P.z[i]) - 0.02;
      if (P.y[i] < gy) {
        if ((P.kind[i] === 0 || P.kind[i] === 3) && Math.random() < 0.13 * G.level) G.decal(P.x[i], P.z[i], 0.25 + Math.random() * 0.45);
        P.life[i] = 0;
      }
      if (P.life[i] <= 0) { ppos[i * 3 + 1] = -1000; continue; }
      ppos[i * 3] = P.x[i]; ppos[i * 3 + 1] = P.y[i]; ppos[i * 3 + 2] = P.z[i];
    }
    pts.geometry.attributes.position.needsUpdate = true;
    pts.geometry.attributes.color.needsUpdate = true;
    // growing pools
    let dirty = false;
    for (let i = 0; i < decals.items.length; i++) {
      const d = decals.items[i];
      if (d && d.grow && d.size < d.target) { d.size = Math.min(d.target, d.size + dt * 0.25); writeDecal(decals, i); dirty = true; }
    }
    if (dirty) decals.mesh.instanceMatrix.needsUpdate = true;
    // emitters
    for (let k = emitters.length - 1; k >= 0; k--) {
      const e = emitters[k];
      e.life -= dt;
      if (e.life <= 0) { emitters.splice(k, 1); continue; }
      e.acc += dt * e.rate * Math.min(1, e.life);
      const p = e.getPos(tmpV);
      if (!p) { emitters.splice(k, 1); continue; }
      while (e.acc > 1) {
        e.acc -= 1;
        G.burst(p.x, p.y, p.z, e.dx, e.dy, e.dz, 1, 2.6 + Math.random() * 1.5, 0.6, 0);
      }
    }
    // gibs
    for (let k = gibs.length - 1; k >= 0; k--) {
      const g = gibs[k];
      g.life -= dt;
      if (g.life <= 0) { removeGib(k); continue; }
      if (g.rest) continue;
      g.vy -= 18 * dt;
      const o = g.obj;
      o.position.x += g.vx * dt; o.position.y += g.vy * dt; o.position.z += g.vz * dt;
      o.rotation.x += g.avx * dt; o.rotation.y += g.avy * dt; o.rotation.z += g.avz * dt;
      // walls
      const r = M.pushOut(o.position.x, o.position.z, g.r, o.position.y - 0.1, o.position.y + 0.1);
      if (r.hit) {
        const vn = g.vx * r.nx + g.vz * r.nz;
        if (vn < 0) { g.vx -= 1.6 * vn * r.nx; g.vz -= 1.6 * vn * r.nz; if (Math.abs(vn) > 3 && g.bleed > 0.3) G.wallDecal(o.position.x - r.nx * g.r, o.position.y, o.position.z - r.nz * g.r, r.nx, r.nz, 0.5); }
        o.position.x = r.x; o.position.z = r.z;
      }
      const gy = G.groundY(o.position.x, o.position.z) + g.r * 0.6;
      if (o.position.y < gy) {
        o.position.y = gy;
        if (g.vy < -2.5 && g.bleed > 0) { G.decal(o.position.x, o.position.z, 0.4 + Math.random() * 0.5 * g.bleed); G.burst(o.position.x, gy, o.position.z, 0, 1, 0, 3, 2, 1, 0); }
        g.vy = -g.vy * 0.3;
        g.vx *= 0.6; g.vz *= 0.6; g.avx *= 0.6; g.avy *= 0.6; g.avz *= 0.6;
        if (Math.abs(g.vy) < 0.8 && Math.hypot(g.vx, g.vz) < 0.4) {
          g.rest = true;
          if (g.bleed > 0.5) G.decal(o.position.x, o.position.z, 0.9 * g.bleed, true);
        }
      } else if (g.bleed > 0 && Math.random() < dt * 25 * g.bleed) {
        G.burst(o.position.x, o.position.y, o.position.z, 0, -0.2, 0, 1, 0.8, 0.6, 0);
      }
    }
  };
  G.clearNear = function () { /* reserved */ };
})();

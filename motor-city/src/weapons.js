'use strict';
// Weapon definitions, hitscan shooting, melee, grenades, rockets, explosions, tracers and flashes.
(function () {
  const U = MC.U, M = MC.map;
  const W = (MC.weapons = {});
  W.ORDER = ['fists', 'bat', 'machete', 'pistol', 'revolver', 'taser', 'smg', 'shotgun', 'carbine', 'rifle', 'sniper', 'grenade', 'rpg'];
  W.DEFS = {
    fists: { name: 'Fists', icon: '✊', melee: true, damage: 14, rate: 0.42, range: 1.7, knock: 3, dismember: 0.2 },
    machete: { name: 'Machete', icon: '🔪', melee: true, damage: 60, rate: 0.55, range: 2.1, knock: 3, dismember: 3, mesh: 'machete' },
    bat: { name: 'Baseball Bat', icon: '🏏', melee: true, damage: 38, rate: 0.6, range: 2.0, knock: 6, dismember: 0.6, mesh: 'bat' },
    revolver: { name: 'Heavy Revolver', icon: '🔫', damage: 75, rate: 0.55, mag: 6, reserve: 48, spread: 0.008, range: 160, sound: 'shotgun', dismember: 1.7, knock: 5, mesh: 'revolver', aim: 1, npcDamage: 22, recoil: 0.07, owned: false },
    taser: { name: 'Taser', icon: '⚡', stun: true, damage: 0, rate: 1.1, mag: 1, reserve: 24, spread: 0.004, range: 13, sound: 'smg', mesh: 'taser', aim: 1, recoil: 0.01 },
    carbine: { name: 'Carbine Rifle', icon: '🔫', damage: 30, rate: 0.088, mag: 30, reserve: 270, spread: 0.013, range: 190, auto: true, sound: 'rifle', dismember: 1.3, mesh: 'carbine', aim: 2, npcDamage: 12, recoil: 0.014, owned: false },
    pistol: { name: 'Pistol', icon: '🔫', damage: 34, rate: 0.2, mag: 12, reserve: 144, spread: 0.01, range: 150, sound: 'pistol', dismember: 1, mesh: 'pistol', aim: 1, npcDamage: 14, recoil: 0.02 },
    smg: { name: 'SMG', icon: '🔫', damage: 21, rate: 0.072, mag: 32, reserve: 384, spread: 0.03, range: 110, auto: true, sound: 'smg', dismember: 1, mesh: 'smg', aim: 2, npcDamage: 8, recoil: 0.012 },
    shotgun: { name: 'Pump Shotgun', icon: '💥', damage: 17, pellets: 9, rate: 0.85, mag: 8, reserve: 72, spread: 0.065, range: 60, sound: 'shotgun', dismember: 2.4, gib: true, knock: 7, mesh: 'shotgun', aim: 2, npcDamage: 26, recoil: 0.07 },
    rifle: { name: 'Assault Rifle', icon: '🔫', damage: 33, rate: 0.105, mag: 30, reserve: 300, spread: 0.016, range: 200, auto: true, sound: 'rifle', dismember: 1.4, mesh: 'rifle', aim: 2, npcDamage: 12, recoil: 0.018 },
    sniper: { name: 'Sniper Rifle', icon: '🎯', damage: 180, rate: 1.25, mag: 5, reserve: 45, spread: 0.0005, range: 400, sound: 'sniper', dismember: 3, headPop: true, knock: 6, gib: true, zoom: true, mesh: 'sniper', aim: 2, recoil: 0.09 },
    grenade: { name: 'Grenades', icon: '💣', throwable: true, rate: 0.9, mag: 1, reserve: 12, mesh: 'grenade', aim: 0 },
    rpg: { name: 'Rocket Launcher', icon: '🚀', projectile: true, rate: 1.5, mag: 1, reserve: 14, sound: 'rpg', mesh: 'rpg', aim: 2, recoil: 0.1 },
  };

  let scene, lines, lpos, lcol, flashes = [], light, flashLight;
  const tracers = [];
  const NT = 80;
  const projectiles = [];
  let shake = 0;
  W.init = function (sc) {
    scene = sc;
    const geo = new THREE.BufferGeometry();
    lpos = new Float32Array(NT * 6); lcol = new Float32Array(NT * 6);
    geo.setAttribute('position', new THREE.BufferAttribute(lpos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(lcol, 3));
    lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    lines.frustumCulled = false;
    scene.add(lines);
    for (let k = 0; k < NT; k++) tracers.push({ life: 0 });
    const c = U.canvas(64, 64), x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,220,1)'); g.addColorStop(0.3, 'rgba(255,190,80,0.9)'); g.addColorStop(1, 'rgba(255,120,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    const fm = new THREE.SpriteMaterial({ map: U.tex(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    for (let k = 0; k < 8; k++) { const s = new THREE.Sprite(fm); s.visible = false; scene.add(s); flashes.push({ s, life: 0 }); }
    flashLight = new THREE.PointLight(0xffaa55, 0, 12, 2);
    scene.add(flashLight);
    light = new THREE.PointLight(0xff8833, 0, 40, 2);
    scene.add(light);
    W.explosionLight = light;
    W.grenadeGeo = new THREE.SphereGeometry(0.09, 8, 6);
    W.grenadeMat = new THREE.MeshLambertMaterial({ color: 0x3d4a2a });
    W.rocketGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.6, 8); W.rocketGeo.rotateX(Math.PI / 2);
    W.rocketMat = new THREE.MeshLambertMaterial({ color: 0x4a5a2a });
    W.scorchMat = null;
  };
  W.tracer = function (x0, y0, z0, x1, y1, z1, col) {
    const t = tracers.find((q) => q.life <= 0) || tracers[0];
    t.p = [x0, y0, z0, x1, y1, z1]; t.life = 0.08; t.max = 0.08; t.col = col || [1, 0.85, 0.5];
  };
  W.flash = function (x, y, z, big) {
    const f = flashes.find((q) => q.life <= 0) || flashes[0];
    f.s.position.set(x, y, z); f.s.scale.setScalar(big ? 1.4 : 0.55 + Math.random() * 0.3); f.s.visible = true; f.life = 0.05;
    flashLight.position.set(x, y, z); flashLight.intensity = 2.2; flashLight.userData.t = 0.06;
  };
  // ejected brass: tumbles out of the gun, bounces and rattles on the ground
  const casings = [];
  let casingGeo, shellGeo, brassMat, shellMat;
  W.casing = function (x, y, z, rx, rz, shell) {
    if (!casingGeo) {
      casingGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.04, 6); shellGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.07, 7);
      brassMat = new THREE.MeshLambertMaterial({ color: 0xd4a440, emissive: 0x2a1a00 }); shellMat = new THREE.MeshLambertMaterial({ color: 0xb01818 });
    }
    let c = casings.find((q) => q.life <= 0);
    if (!c) { if (casings.length >= 48) c = casings.reduce((a, b) => (a.life < b.life ? a : b)); else { c = { m: new THREE.Mesh(casingGeo, brassMat) }; c.m.userData.sharedGeo = true; scene.add(c.m); casings.push(c); } }
    c.m.geometry = shell ? shellGeo : casingGeo; c.m.material = shell ? shellMat : brassMat;
    c.m.visible = true; c.m.position.set(x - rx * 0.15, y + 0.05, z - rz * 0.15);
    const s = U.rand(2.2, 3.4);
    c.vx = -rx * s + U.rand(-0.4, 0.4); c.vy = U.rand(2.2, 3.4); c.vz = -rz * s + U.rand(-0.4, 0.4);
    c.sx = U.rand(-20, 20); c.sz = U.rand(-20, 20); c.life = 7; c.bounces = 0;
  };
  function updateCasings(dt) {
    for (const c of casings) {
      if (c.life <= 0) continue;
      c.life -= dt;
      if (c.life <= 0) { c.m.visible = false; continue; }
      if (c.bounces > 3) continue;
      const m = c.m, gy = MC.gore.groundY(m.position.x, m.position.z) - 0.01;
      c.vy -= 14 * dt; m.position.x += c.vx * dt; m.position.y += c.vy * dt; m.position.z += c.vz * dt;
      m.rotation.x += c.sx * dt; m.rotation.z += c.sz * dt;
      if (m.position.y < gy) {
        m.position.y = gy; c.vy = -c.vy * 0.35; c.vx *= 0.5; c.vz *= 0.5; c.sx *= 0.5; c.sz *= 0.5; c.bounces++;
        if (c.bounces === 1 && MC.audio && MC.audio.tink && Math.abs(m.position.x - MC.player.x) + Math.abs(m.position.z - MC.player.z) < 12) MC.audio.tink();
        if (c.bounces > 3) { m.rotation.set(0, Math.random() * 6, Math.PI / 2); m.position.y = gy + 0.01; }
      }
    }
  }
  W.shake = function (a) { shake = Math.min(1.2, shake + a); };
  W.getShake = function () { return shake; };

  W.update = function (dt) {
    for (let k = 0; k < NT; k++) {
      const t = tracers[k];
      if (t.life > 0) {
        t.life -= dt;
        const a = Math.max(0, t.life / t.max);
        for (let q = 0; q < 6; q++) lpos[k * 6 + q] = t.p[q];
        for (let q = 0; q < 2; q++) { lcol[k * 6 + q * 3] = t.col[0] * a; lcol[k * 6 + q * 3 + 1] = t.col[1] * a; lcol[k * 6 + q * 3 + 2] = t.col[2] * a * (q ? 1 : 0.5); }
      } else for (let q = 0; q < 6; q++) lcol[k * 6 + q] = 0;
    }
    lines.geometry.attributes.position.needsUpdate = true;
    lines.geometry.attributes.color.needsUpdate = true;
    for (const f of flashes) if (f.life > 0) { f.life -= dt; if (f.life <= 0) f.s.visible = false; }
    if (flashLight.userData.t > 0) { flashLight.userData.t -= dt; if (flashLight.userData.t <= 0) flashLight.intensity = 0; }
    if (light.intensity > 0) light.intensity = Math.max(0, light.intensity - dt * 30);
    shake = Math.max(0, shake - dt * 2.5);
    updateProjectiles(dt);
    updateCasings(dt);
  };

  // ------------------------------------------------------------------ ray casting against the world
  const _o = new THREE.Vector3(), _d = new THREE.Vector3(), ray = new THREE.Ray(), inv = new THREE.Matrix4(), box = new THREE.Box3(), hp = new THREE.Vector3();
  W.raycast = function (origin, dir, maxT, opts) {
    opts = opts || {};
    let best = { t: maxT, type: null };
    const wc = M.rayCols(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, maxT);
    if (wc && wc.t < best.t) best = { t: wc.t, type: 'wall', nx: wc.nx, ny: wc.ny, nz: wc.nz };
    if (dir.y < -1e-4) {
      const tg = (origin.y - 0.0) / -dir.y;
      if (tg < best.t) {
        const gx = origin.x + dir.x * tg, gz = origin.z + dir.z * tg, gh = M.groundH(gx, gz);
        const t2 = (origin.y - gh) / -dir.y;
        if (t2 < best.t) best = { t: t2, type: 'ground', nx: 0, ny: 1, nz: 0 };
      }
    }
    const t0 = opts.minT || 0;
    // characters
    for (const p of MC.peds.list) {
      if (p.inCar || p.removed || p === opts.ignore) continue;
      const cx = p.x - origin.x, cy = p.y + 1 - origin.y, cz = p.z - origin.z;
      const along = cx * dir.x + cy * dir.y + cz * dir.z;
      if (along < t0 - 1 || along > best.t + 1.5) continue;
      const px = cx - dir.x * along, py = cy - dir.y * along, pz = cz - dir.z * along;
      if (px * px + py * py + pz * pz > 2.0) continue;
      const h = MC.rayChar(p.char, origin, dir, best.t);
      if (h && h.t > t0 && h.t < best.t) best = { t: h.t, type: 'char', ped: p, part: h.part, point: h.point };
    }
    // cars
    for (const c of MC.veh.cars) {
      if (c === opts.ignoreCar) continue;
      const cx = c.x - origin.x, cz = c.z - origin.z;
      const along = cx * dir.x + cz * dir.z;
      if (along < t0 - 6 || along > best.t + 6) continue;
      c.group.updateMatrixWorld();
      inv.copy(c.group.matrixWorld).invert();
      ray.origin.copy(origin); ray.direction.copy(dir); ray.applyMatrix4(inv);
      box.min.set(-c.W / 2, 0.3, -c.L / 2); box.max.set(c.W / 2, c.T.H, c.L / 2);
      if (ray.intersectBox(box, hp)) {
        hp.applyMatrix4(c.group.matrixWorld);
        const t = hp.distanceTo(origin);
        if (t > t0 && t < best.t) best = { t, type: 'car', car: c };
      }
    }
    if (MC.rob && !opts.noProps) {
      const pr = MC.rob.rayProps(origin, dir, best.t);
      if (pr && pr.t > t0) best = { t: pr.t, type: 'prop', prop: pr.prop, nx: -dir.x, ny: -dir.y, nz: -dir.z };
    }
    best.point = best.point || new THREE.Vector3(origin.x + dir.x * best.t, origin.y + dir.y * best.t, origin.z + dir.z * best.t);
    return best;
  };

  // apply a bullet hit
  W.applyHit = function (hit, dir, def, attacker) {
    const p = hit.point;
    if (hit.type === 'char' && def.stun) {
      hit.ped.stun && hit.ped.stun(7);
      MC.gore.burst(p.x, p.y, p.z, 0, 0.6, 0, 10, 2, 0.6, 2);
      return 'flesh';
    }
    if (hit.type === 'char') {
      const ped = hit.ped;
      const big = def.damage >= 60;
      MC.gore.impact(p, dir, def.damage, hit.part);
      // spray onto the wall behind
      const wc = M.rayCols(p.x, p.y, p.z, dir.x, dir.y, dir.z, 4);
      if (wc) MC.gore.wallDecal(p.x + dir.x * wc.t, p.y + dir.y * wc.t, p.z + dir.z * wc.t, wc.nx, wc.nz, big ? 1.6 : 0.9);
      else if (Math.random() < 0.6) MC.gore.decal(p.x + dir.x * U.rand(0.5, 2), p.z + dir.z * U.rand(0.5, 2), U.rand(0.4, 0.9));
      ped.hurt(def.damage, hit.part, dir.x, dir.z, def, attacker, p.clone());
      MC.audio && MC.audio.splat(p.x, p.z);
      return 'flesh';
    }
    if (hit.type === 'car') {
      hit.car.damage(def.damage * 0.35);
      MC.gore.burst(p.x, p.y, p.z, -dir.x, 0.5, -dir.z, 6, 4, 1, 2);
      if (hit.car.driver && hit.car.mode === 'ai' && Math.random() < 0.5) { hit.car.leaveRails(); hit.car.mode = 'crashed'; hit.car.driver.bailT = 0.5; }
      return 'metal';
    }
    if (hit.type === 'prop') { MC.rob.hitProp(hit.prop, p); return 'metal'; }
    if (hit.type === 'wall' || hit.type === 'ground') {
      MC.gore.burst(p.x, p.y, p.z, hit.nx, hit.ny + 0.3, hit.nz, 5, 2.5, 1, 1);
      MC.gore.burst(p.x, p.y, p.z, hit.nx, hit.ny, hit.nz, 2, 5, 1, 2);
      MC.gore.hole(p.x, p.y, p.z, hit.nx, hit.ny, hit.nz);
      return 'wall';
    }
    return null;
  };

  // ------------------------------------------------------------------ player fire
  W.fire = function (pl, def, origin, dir, muzzle) {
    const pellets = def.pellets || 1;
    // tactical accuracy: aim down sights, stop, crouch and control your bursts
    const moving = pl.speed > 4 ? 1.9 : pl.speed > 1 ? 1.35 : 1;
    const spread = (def.spread || 0) * (pl.aiming ? 0.45 : 1) * (pl.lock ? 0.7 : 1) * moving * (pl.isPlayer && MC.life ? 1 - MC.life.stat('shooting') * 0.004 : 1) * (pl.crouch ? 0.7 : 1) * (1 + (pl.bloom || 0)) * (pl.inCar ? 1.6 : 1);
    const minT = pl.camToPlayer || 0;
    let hitFlesh = false;
    for (let k = 0; k < pellets; k++) {
      _d.copy(dir);
      _d.x += (Math.random() - 0.5) * 2 * spread; _d.y += (Math.random() - 0.5) * 2 * spread; _d.z += (Math.random() - 0.5) * 2 * spread;
      _d.normalize();
      const hit = W.raycast(origin, _d, def.range, { minT, ignoreCar: pl.inCar });
      // damage falls off past the weapon's effective range
      const eff = def.range * (def.pellets ? 0.25 : 0.4);
      const dd = hit.t > eff ? def.damage * U.lerp(1, def.pellets ? 0.25 : 0.55, U.clamp((hit.t - eff) / (def.range - eff), 0, 1)) : def.damage;
      const r = hit.type ? W.applyHit(hit, _d, dd === def.damage ? def : Object.assign({}, def, { damage: dd }), pl) : null;
      if (r === 'flesh') hitFlesh = true;
      if (k < 3 || Math.random() < 0.4) W.tracer(muzzle.x, muzzle.y, muzzle.z, hit.point.x, hit.point.y, hit.point.z);
    }
    W.flash(muzzle.x, muzzle.y, muzzle.z, def.pellets || def.damage >= 70);
    if (!def.melee && !def.stun) W.casing(muzzle.x, muzzle.y, muzzle.z, Math.cos(pl.h), -Math.sin(pl.h), !!def.pellets);
    MC.audio && MC.audio.gun(def.sound, pl.x, pl.z, true);
    MC.peds.alertAll(pl.x, pl.z, 45);
    MC.game.crime(0.15, pl.x, pl.z);
    if (MC.peds.list.some((q) => q.cop && !q.dead && !q.inCar && Math.hypot(q.x - pl.x, q.z - pl.z) < 45)) { MC.game.lethal = true; MC.game.crime(1, pl.x, pl.z, true); }
    W.shake(def.recoil * 3);
    return hitFlesh;
  };

  W.melee = function (pl, def) {
    const fx = Math.sin(pl.h), fz = Math.cos(pl.h);
    let hitAny = false;
    for (const p of MC.peds.list) {
      if (p.inCar || p.removed) continue;
      const dx = p.x - pl.x, dz = p.z - pl.z, d = Math.hypot(dx, dz);
      if (d > def.range + 0.4 || d < 0.01) continue;
      if ((dx * fx + dz * fz) / d < 0.45) continue;
      let part = 'torso';
      if (def.dismember > 1) part = U.pick(['head', 'armL', 'armR', 'legL', 'legR', 'torso', 'head']);
      else part = U.pick(['torso', 'torso', 'head']);
      const px = p.x, py = p.y + (part === 'head' ? 1.75 : part.startsWith('leg') ? 0.6 : 1.3), pz = p.z;
      MC.gore.burst(px, py, pz, fx, 0.4, fz, def.dismember > 1 ? 40 : 8, def.dismember > 1 ? 5 : 2.5, 1, 0);
      if (def.dismember > 1) {
        const wc = M.rayCols(px, py, pz, fx, 0, fz, 3);
        if (wc) MC.gore.wallDecal(px + fx * wc.t, py, pz + fz * wc.t, wc.nx, wc.nz, 1.0);
      }
      if (p.dead && def.dismember > 1 && p.char.hasPart(part)) p.char.detach(part, fx * 4, 2, fz * 4, false);
      else p.hurt(def.damage * (pl.isPlayer && MC.life ? 1 + MC.life.stat('strength') * 0.012 : 1), part, fx, fz, def, pl);
      if (!p.dead) { p.x += fx * 0.5; p.z += fz * 0.5; }
      hitAny = true;
      MC.audio && MC.audio.punch(p.x, p.z, def.dismember > 1);
    }
    if (hitAny) MC.game.crime(0.3, pl.x, pl.z);
    return hitAny;
  };

  // ------------------------------------------------------------------ explosions
  W.explosion = function (x, y, z, radius, dmg, srcCar) {
    light.position.set(x, y + 1, z); light.intensity = 14;
    for (let k = 0; k < 6; k++) W.flash(x + U.rand(-1, 1), y + U.rand(0, 1.5), z + U.rand(-1, 1), true);
    MC.gore.burst(x, y, z, 0, 1, 0, 70, 12, 2.2, 2);
    MC.gore.burst(x, y, z, 0, 1.4, 0, 50, 5, 1.6, 1);
    // scorch
    const sm = MC.gore;
    sm.decal(x, z, 0.001);
    MC.audio && MC.audio.explosion(x, z);
    const pl = MC.player;
    const dp = Math.hypot(pl.x - x, pl.z - z);
    W.shake(Math.max(0, 1.2 - dp / 40));
    for (const p of MC.peds.list) {
      if (p.removed) continue;
      const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 0.01;
      if (d > radius) continue;
      if (p.inCar) continue;
      const nx = dx / d, nz = dz / d;
      if (d < radius * 0.45) {
        if (!p.dead) p.kill(nx, nz, 10, 'torso', false, srcCar ? undefined : pl);
        if (!p.char.torsoGone) p.char.explodeAll(nx, nz, 14);
      } else {
        const f = 1 - d / radius;
        if (!p.dead) p.hurt(dmg * f, 'torso', nx, nz, { gib: true, dismember: 2, knock: 8 }, pl);
        for (const part of ['armL', 'armR', 'legL', 'legR', 'head']) if (Math.random() < f * 0.6) p.char.detach(part, nx * 10 * f + U.rand(-3, 3), U.rand(4, 10), nz * 10 * f + U.rand(-3, 3), Math.random() < 0.3);
        if (p.dead && !p.char.air) p.char.launch(nx * 12 * f, 6 + 6 * f, nz * 12 * f);
      }
    }
    for (const c of MC.veh.cars) {
      if (c === srcCar) continue;
      const dx = c.x - x, dz = c.z - z, d = Math.hypot(dx, dz) || 0.01;
      if (d > radius * 1.3) continue;
      const f = 1 - d / (radius * 1.3);
      c.damage(dmg * f * 1.2);
      if (c.mode === 'ai') { c.leaveRails(); c.mode = 'crashed'; if (c.driver) c.driver.bailT = 0.3; }
      c.vx += (dx / d) * 14 * f; c.vz += (dz / d) * 14 * f;
    }
    if (dp < radius * 1.2 && !pl.dead) {
      const f = 1 - dp / (radius * 1.2);
      pl.hurt(dmg * f * (pl.inCar ? 0.5 : 1), null, true);
      if (!pl.inCar) { pl.vy = 6 * f; pl.kx = ((pl.x - x) / (dp || 1)) * 10 * f; pl.kz = ((pl.z - z) / (dp || 1)) * 10 * f; }
    }
    MC.peds.alertAll(x, z, 70);
    MC.game.crime(srcCar ? 0.5 : 1.2, x, z);
  };

  // ------------------------------------------------------------------ grenades & rockets
  W.throwGrenade = function (x, y, z, dx, dy, dz, power) {
    const m = new THREE.Mesh(W.grenadeGeo, W.grenadeMat);
    m.position.set(x, y, z);
    scene.add(m);
    projectiles.push({ kind: 'grenade', m, vx: dx * power, vy: dy * power + 4, vz: dz * power, fuse: 2.4 });
  };
  W.fireRocket = function (x, y, z, dx, dy, dz, owner) {
    const m = new THREE.Mesh(W.rocketGeo, W.rocketMat);
    m.position.set(x, y, z);
    m.lookAt(x + dx, y + dy, z + dz);
    scene.add(m);
    projectiles.push({ kind: 'rocket', m, vx: dx * 48, vy: dy * 48, vz: dz * 48, fuse: 6, owner });
    MC.audio && MC.audio.gun('rpg', x, z, true);
  };
  function updateProjectiles(dt) {
    for (let k = projectiles.length - 1; k >= 0; k--) {
      const p = projectiles[k], m = p.m;
      p.fuse -= dt;
      let boom = p.fuse <= 0;
      if (p.kind === 'grenade') {
        p.vy -= 16 * dt;
        m.position.x += p.vx * dt; m.position.y += p.vy * dt; m.position.z += p.vz * dt;
        const r = M.pushOut(m.position.x, m.position.z, 0.1, m.position.y - 0.1, m.position.y + 0.1);
        if (r.hit) { const vn = p.vx * r.nx + p.vz * r.nz; if (vn < 0) { p.vx -= 1.6 * vn * r.nx; p.vz -= 1.6 * vn * r.nz; } m.position.x = r.x; m.position.z = r.z; }
        const gy = M.groundH(m.position.x, m.position.z) + 0.09;
        if (m.position.y < gy) { m.position.y = gy; p.vy = -p.vy * 0.35; p.vx *= 0.65; p.vz *= 0.65; }
      } else {
        const sx = m.position.x, sy = m.position.y, sz = m.position.z;
        const step = Math.hypot(p.vx, p.vy, p.vz) * dt;
        _o.set(sx, sy, sz); _d.set(p.vx, p.vy, p.vz).normalize();
        const hit = W.raycast(_o, _d, step + 0.3, { ignoreCar: p.owner && p.owner.inCar });
        if (hit.type) { m.position.copy(hit.point); boom = true; }
        else { m.position.x += p.vx * dt; m.position.y += p.vy * dt; m.position.z += p.vz * dt; }
        MC.gore.burst(sx, sy, sz, 0, 0.3, 0, 2, 0.8, 0.6, 1);
        MC.gore.burst(sx, sy, sz, -_d.x, -_d.y, -_d.z, 1, 3, 0.3, 2);
      }
      if (boom) {
        W.explosion(m.position.x, m.position.y, m.position.z, p.kind === 'rocket' ? 8 : 7, 180);
        scene.remove(m);
        projectiles.splice(k, 1);
      }
    }
  }
})();

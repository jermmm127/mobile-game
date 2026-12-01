'use strict';
// Cars: models, arcade physics, lane-following traffic AI with anti-gridlock, police chase driving.
(function () {
  const U = MC.U, M = MC.map, Geo = U.Geo;
  const V = (MC.veh = { cars: [] });

  const TYPES = {
    sedan: { L: 4.6, W: 1.9, H: 1.45, maxV: 40, acc: 10, cols: [0xc81d25, 0x1d4ed8, 0xe8e8e8, 0x1a1a1a, 0x7a7f87, 0x0f7b5f, 0xe9c46a, 0x7b2cbf, 0xff7b00, 0x48cae4] },
    suv: { L: 4.9, W: 2.0, H: 1.85, maxV: 35, acc: 8.5, cols: [0x111111, 0xeeeeee, 0x3a3a44, 0x5a2a1a, 0x1a2a4a] },
    pickup: { L: 5.4, W: 2.05, H: 1.85, maxV: 36, acc: 9, cols: [0x9a2a1a, 0x2a4a7a, 0xd0d0c8, 0x3a4a2a, 0x222222] },
    muscle: { L: 4.8, W: 1.95, H: 1.28, maxV: 52, acc: 15, cols: [0xd02020, 0xf0b000, 0x1a1a1a, 0x1a50c0, 0xff7a00] },
    taxi: { L: 4.7, W: 1.9, H: 1.5, maxV: 40, acc: 10, cols: [0xf2c200] },
    police: { L: 4.9, W: 1.95, H: 1.5, maxV: 50, acc: 13, cols: [0x14213d] },
    bus: { L: 11, W: 2.55, H: 3.1, maxV: 24, acc: 4.5, cols: [0x2a7a3a] },
  };
  V.TYPES = TYPES;
  let carMat, lightMat;

  function buildModel(type, color) {
    const T = TYPES[type];
    const g = new Geo(false), lg = new Geo(false);
    const { L, W, H } = T;
    const hw = W / 2, hl = L / 2;
    const glass = 0x1c2630, dark = 0x1a1a1a, chrome = 0xb8b8b8;
    const lower = type === 'police' ? 0xf2f2f2 : color;
    if (type === 'bus') {
      g.box(-hw, 0.45, -hl, hw, H, hl, color);
      g.box(-hw - 0.01, 1.4, -hl + 0.5, hw + 0.01, 2.5, hl - 1.5, glass);
      g.box(-hw + 0.1, 1.2, hl, hw - 0.1, 2.7, hl + 0.01, glass);
      g.box(-hw - 0.01, 0.45, -hl, hw + 0.01, 0.9, hl, 0xe8e8e8);
      g.box(hw - 0.02, 0.5, hl - 2.4, hw + 0.02, 2.6, hl - 1.4, 0x333333);
    } else {
      g.box(-hw, 0.32, -hl, hw, 0.95, hl, lower);
      if (type === 'police') { g.box(-hw - 0.005, 0.5, -hl * 0.45, hw + 0.005, 0.95, hl * 0.35, color); }
      if (type === 'taxi') { g.box(-hw - 0.005, 0.62, -hl, hw + 0.005, 0.72, hl, 0x111111); }
      g.box(-hw - 0.02, 0.28, hl - 0.25, hw + 0.02, 0.55, hl + 0.06, dark);
      g.box(-hw - 0.02, 0.28, -hl - 0.06, hw + 0.02, 0.55, -hl + 0.25, dark);
      g.box(-hw * 0.55, 0.62, hl, hw * 0.55, 0.8, hl + 0.02, chrome);
      if (type === 'pickup') {
        g.box(-hw + 0.08, 0.95, -0.2, hw - 0.08, H, hl * 0.42, color);
        g.box(-hw + 0.12, 1.02, hl * 0.42, hw - 0.12, H - 0.06, hl * 0.42 + 0.02, glass);
        g.box(-hw + 0.08 - 0.01, 1.05, -0.05, hw - 0.08 + 0.01, H - 0.08, hl * 0.4, glass);
        g.box(-hw, 0.95, -hl, -hw + 0.1, 1.35, -0.25, color); g.box(hw - 0.1, 0.95, -hl, hw, 1.35, -0.25, color);
        g.box(-hw, 0.95, -hl, hw, 1.35, -hl + 0.1, color);
        g.box(-hw + 0.1, 0.95, -hl + 0.1, hw - 0.1, 0.97, -0.25, 0x2a2a2a);
      } else {
        const c0 = type === 'muscle' ? -hl * 0.35 : -hl * 0.5, c1 = type === 'muscle' ? hl * 0.12 : hl * 0.25;
        g.box(-hw + 0.1, 0.95, c0, hw - 0.1, H, c1, type === 'police' ? 0xf2f2f2 : color);
        g.box(-hw + 0.09, 1.0, c0 + 0.15, hw - 0.09, H - 0.07, c1 - 0.15, glass);
        g.box(-hw + 0.15, 1.0, c1, hw - 0.15, H - 0.06, c1 + 0.03, glass);
        g.box(-hw + 0.15, 1.0, c0 - 0.03, hw - 0.15, H - 0.06, c0, glass);
        if (type === 'suv') g.box(-hw + 0.05, H, c0 + 0.2, hw - 0.05, H + 0.06, c1 - 0.2, dark);
        if (type === 'muscle') { g.box(-0.35, 0.95, hl * 0.3, 0.35, 1.08, hl * 0.85, dark); g.box(-hw + 0.1, 0.95, -hl, hw - 0.1, 1.15, -hl + 0.12, dark); }
        if (type === 'taxi') { g.box(-0.35, H, -0.3, 0.35, H + 0.22, 0.2, 0xffffff); }
      }
    }
    // wheels
    const wr = type === 'bus' ? 0.5 : 0.38, wz = type === 'bus' ? hl * 0.7 : hl * 0.66;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = sx * (hw - 0.12), z = sz * wz;
      g.box(x - 0.14, 0, z - wr, x + 0.14, wr * 2, z + wr, 0x151515);
      g.box(x + sx * 0.141 - 0.01, wr * 0.55, z - wr * 0.45, x + sx * 0.141 + 0.01, wr * 1.45, z + wr * 0.45, chrome);
    }
    // lights
    lg.box(-hw + 0.1, 0.62, hl + 0.01, -hw + 0.5, 0.82, hl + 0.06, 0xfff4d0);
    lg.box(hw - 0.5, 0.62, hl + 0.01, hw - 0.1, 0.82, hl + 0.06, 0xfff4d0);
    lg.box(-hw + 0.1, 0.65, -hl - 0.06, -hw + 0.45, 0.85, -hl - 0.01, 0xd01010);
    lg.box(hw - 0.45, 0.65, -hl - 0.06, hw - 0.1, 0.85, -hl - 0.01, 0xd01010);
    if (!carMat) { carMat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: 0x555555 }); lightMat = new THREE.MeshBasicMaterial({ vertexColors: true }); }
    const group = new THREE.Group();
    const body = new THREE.Mesh(g.geometry(), carMat);
    body.castShadow = true;
    group.add(body);
    group.add(new THREE.Mesh(lg.geometry(), lightMat));
    let bar = null;
    if (type === 'police') {
      const rG = new Geo(false), bG = new Geo(false);
      rG.box(-0.6, H, -0.15, -0.05, H + 0.14, 0.15, 0xffffff);
      bG.box(0.05, H, -0.15, 0.6, H + 0.14, 0.15, 0xffffff);
      const rm = new THREE.Mesh(rG.geometry(), new THREE.MeshBasicMaterial({ color: 0x550000 }));
      const bm = new THREE.Mesh(bG.geometry(), new THREE.MeshBasicMaterial({ color: 0x000055 }));
      group.add(rm, bm);
      bar = { r: rm, b: bm };
    }
    // shadow
    if (!V.shadowGeo) { V.shadowGeo = new THREE.PlaneGeometry(1, 1); V.shadowGeo.rotateX(-Math.PI / 2); V.shadowMat = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.35, depthWrite: false }); }
    const sh = new THREE.Mesh(V.shadowGeo, V.shadowMat);
    sh.scale.set(W + 0.3, 1, L + 0.3); sh.position.y = 0.03;
    group.add(sh);
    return { group, body, bar };
  }

  let carId = 0;
  class Car {
    constructor(type, opts) {
      opts = opts || {};
      this.id = ++carId;
      this.type = type;
      this.T = TYPES[type];
      this.L = this.T.L; this.W = this.T.W;
      this.color = opts.color || U.pick(this.T.cols);
      const m = buildModel(type, this.color);
      this.group = m.group; this.bar = m.bar;
      this.x = 0; this.z = 0; this.h = 0; this.y = 0;
      this.vx = 0; this.vz = 0; this.v = 0;
      this.mode = opts.mode || 'parked';
      this.hp = type === 'bus' ? 260 : 140;
      this.driver = null;
      this.lane = null; this.s = 0; this.next = null; this.turn = null;
      this.offset = 0; this.offT = 0; this.stuckT = 0; this.ghostT = 0; this.blockT = 0;
      this.cruise = U.rand(10, 14) * (type === 'bus' ? 0.75 : 1);
      this.steerVis = 0; this.siren = type === 'police';
      this.burnT = 0; this.wrecked = false; this.smokeT = 0;
      MC.scene.add(this.group);
      V.cars.push(this);
    }
    get speed() { return Math.hypot(this.vx, this.vz); }
    place(x, z, h) { this.x = x; this.z = z; this.h = h; this.sync(); }
    sync() {
      this.y = U.lerp(this.y, M.groundH(this.x, this.z), 0.3);
      this.group.position.set(this.x, this.y, this.z);
      this.group.rotation.y = this.h;
    }
    remove() {
      if (this.lane) this.lane.cars.delete(this);
      if (this.next) this.next.cars.delete(this);
      MC.scene.remove(this.group);
      this.group.traverse((o) => { if (o.geometry && o.geometry !== V.shadowGeo) o.geometry.dispose(); });
      const k = V.cars.indexOf(this);
      if (k >= 0) V.cars.splice(k, 1);
      this.removed = true;
    }
    // ---------------- AI lane following ----------------
    setLane(L, s) {
      if (this.lane) this.lane.cars.delete(this);
      this.lane = L; this.s = s; this.turn = null;
      L.cars.add(this);
      this.chooseNext();
      this.posFromLane();
      this.mode = 'ai';
    }
    chooseNext() {
      const opts = M.nextLanes(this.lane);
      const w = opts.map((o) => { const t = M.turnType(this.lane, o); return t === 'straight' ? 3 : 1; });
      let tot = w.reduce((a, b) => a + b, 0), r = Math.random() * tot, k = 0;
      while (r > w[k]) { r -= w[k]; k++; }
      this.next = opts[Math.min(k, opts.length - 1)];
    }
    posFromLane() {
      const L = this.lane;
      if (this.turn) {
        const p = M.curvePoint(this.turn, U.clamp(this.s / this.turn.len, 0, 1), tmpP);
        this.x = p.x; this.z = p.z; this.h = p.h;
      } else {
        this.x = L.sx + L.dx * this.s + L.rx * this.offset;
        this.z = L.sz + L.dz * this.s + L.rz * this.offset;
        this.h = L.heading + Math.atan2(-(this.offT - this.offset) * 0.0, 1);
      }
    }
    laneCrowded(N) {
      let n = 0;
      for (const c of N.cars) {
        if (c === this) continue;
        if (c.turn ? c.next === N : c.s < 11) return true;
        n++;
      }
      return n >= 9;
    }
    updateAI(dt, time, phase) {
      const L = this.lane;
      let target = this.turn ? (this.turn.type === 'right' ? 6 : this.turn.type === 'left' ? 7.5 : this.cruise) : this.cruise;
      let atLight = false;
      const ahead = this.turn ? 0 : L.len - this.s;
      if (!this.turn) {
        if (ahead < 25) target = Math.min(target, M.turnType(L, this.next) === 'straight' ? this.cruise : 8);
        const stopAt = (d) => { target = Math.min(target, Math.max(0, (d - 0.8) * 1.1)); atLight = true; };
        if (L.to.signal) {
          const st = phase[L.axis];
          if (st === 'r' || (st === 'y' && ahead > this.v * 1.1 + 2)) { if (ahead > -0.5) stopAt(ahead); }
        }
        if (!atLight && ahead < 14 && this.laneCrowded(this.next)) stopAt(ahead);
      }
      // obstacles ahead
      const fx = Math.sin(this.h), fz = Math.cos(this.h), rx = -fz, rz = fx;
      const look = 7 + this.v * 1.5;
      let block = null, bgap = 1e9;
      const near = MC.world.near(this.x, this.z, look + 4);
      for (let k = 0; k < near.length; k++) {
        const e = near[k];
        if (e === this || e.removed) continue;
        const ex = e.x, ez = e.z;
        const relx = ex - this.x, relz = ez - this.z;
        const fd = relx * fx + relz * fz;
        if (fd <= 0 || fd > look + 3) continue;
        const ld = Math.abs(relx * rx + relz * rz);
        let len, lat;
        if (e.isCar) {
          if (this.ghostT > 0 && !e.isPlayerCar) continue;
          lat = 1.0 + e.W / 2; len = this.L / 2 + e.L / 2;
          const dh = Math.cos(e.h - this.h);
          if (e.mode === 'ai' && dh < 0.2 && fd > 4) continue; // crossing / oncoming traffic
          if (this.turn && e.turn && dh < 0.5 && fd > 2.5) continue;
        } else {
          if (e.dead || e.inCar) continue;
          lat = 1.5; len = this.L / 2 + 0.4;
        }
        if (ld > lat) continue;
        const gap = fd - len;
        if (gap < bgap) { bgap = gap; block = e; }
      }
      if (block) {
        target = Math.min(target, Math.max(0, (bgap - 2.2) * 1.3));
        if (bgap < 0.6) this.v = Math.min(this.v, 0);
        if (!block.isCar && bgap < 6 && Math.random() < dt * 0.8) MC.audio && MC.audio.horn(this.x, this.z);
      }
      // overtake stationary obstacles (parked / crashed / player cars)
      const staticBlock = block && block.isCar && block.mode !== 'ai' && block.speed < 0.5 && bgap < 10;
      if (staticBlock && !this.turn) this.blockT += dt; else this.blockT = Math.max(0, this.blockT - dt * 0.5);
      if (this.blockT > 1.5 && !this.turn) this.offT = -M.LANE * 2;
      if ((!block || !staticBlock) && this.blockT < 0.2) this.offT = 0;
      if (this.turn || ahead < 10) this.offT = 0;
      this.offset += U.clamp(this.offT - this.offset, -2.5 * dt, 2.5 * dt);
      if (this.offT < 0 && this.offset < -2) target = Math.min(target, 7);
      // speed control
      if (this.v < target) this.v = Math.min(target, this.v + this.T.acc * 0.6 * dt);
      else this.v = Math.max(target, this.v - 16 * dt);
      if (this.v < 0) this.v = 0;
      // stuck handling
      if (this.v < 0.4 && !atLight) this.stuckT += dt; else if (this.v > 2) this.stuckT = 0;
      if (this.stuckT > 5 && this.ghostT <= 0) { this.ghostT = 3; this.stuckT = 2; }
      if (this.ghostT > 0) this.ghostT -= dt;
      // advance
      this.s += this.v * dt;
      if (!this.turn && this.s >= L.len) {
        this.s -= L.len;
        this.turn = M.curve(L, this.next);
        L.cars.delete(this);
        this.next.cars.add(this);
      }
      if (this.turn && this.s >= this.turn.len) {
        this.s -= this.turn.len;
        const N = this.next;
        this.turn = null;
        this.lane = N;
        this.chooseNext();
      }
      const ox = this.x, oz = this.z;
      this.posFromLane();
      if (this.turn && this.offset !== 0) { this.x += Math.cos(this.h) * -this.offset * 0; }
      this.vx = (this.x - ox) / Math.max(dt, 1e-4); this.vz = (this.z - oz) / Math.max(dt, 1e-4);
      if (Math.hypot(this.vx, this.vz) > 60) { this.vx = fx * this.v; this.vz = fz * this.v; }
      this.sync();
    }
    // ---------------- free physics (player / crashed / police chase) ----------------
    physics(dt, throttle, steer, handbrake) {
      const T = this.T;
      const fx = Math.sin(this.h), fz = Math.cos(this.h), rx = -fz, rz = fx;
      let vf = this.vx * fx + this.vz * fz, vl = this.vx * rx + this.vz * rz;
      const broken = this.hp <= 0;
      if (broken) throttle = 0;
      if (throttle > 0) { if (vf < -0.5) vf += 26 * throttle * dt; else if (vf < T.maxV) vf += T.acc * throttle * dt * (1 - vf / (T.maxV * 1.15)); }
      else if (throttle < 0) { if (vf > 0.5) vf += 26 * throttle * dt; else if (vf > -11) vf += T.acc * 0.7 * throttle * dt; }
      else vf -= Math.sign(vf) * Math.min(Math.abs(vf), 2.2 * dt);
      vf -= vf * 0.04 * dt;
      if (handbrake) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 9 * dt);
      const grip = handbrake ? 1.2 : 7.5;
      vl *= Math.exp(-grip * dt);
      this.steerVis += (steer - this.steerVis) * Math.min(1, dt * 8);
      const sa = this.steerVis * 0.62 * (1 - Math.min(0.65, Math.abs(vf) / 60));
      let yaw = (vf / 2.8) * Math.tan(sa);
      if (handbrake) yaw *= 1.45;
      this.h += yaw * dt;
      const nfx = Math.sin(this.h), nfz = Math.cos(this.h), nrx = -nfz, nrz = nfx;
      // keep part of lateral momentum when drifting (velocity doesn't fully rotate)
      this.vx = nfx * vf + nrx * vl + (handbrake ? (fx - nfx) * vf * 0.6 : 0);
      this.vz = nfz * vf + nrz * vl + (handbrake ? (fz - nfz) * vf * 0.6 : 0);
      this.v = vf;
      this.x += this.vx * dt; this.z += this.vz * dt;
      this.collideStatic();
      this.sync();
      this.group.rotation.z = U.clamp(-vl * 0.012, -0.08, 0.08);
    }
    collideStatic() {
      const fx = Math.sin(this.h), fz = Math.cos(this.h);
      const r = this.W / 2 + 0.05, off = this.L / 2 - r;
      for (const s of [off, 0, -off]) {
        const cx = this.x + fx * s, cz = this.z + fz * s;
        const res = M.pushOut(cx, cz, r, this.y + 0.3, this.y + 1.4);
        if (res.hit) {
          this.x += res.x - cx; this.z += res.z - cz;
          const vn = this.vx * res.nx + this.vz * res.nz;
          if (vn < 0) {
            this.vx -= 1.25 * vn * res.nx; this.vz -= 1.25 * vn * res.nz;
            if (vn < -5) this.damage(-vn * 1.3, res.x - res.nx * r, res.z - res.nz * r);
            if (vn < -3) { MC.gore.burst(res.x - res.nx * r, this.y + 0.7, res.z - res.nz * r, res.nx, 0.6, res.nz, 10, 6, 1, 2); MC.audio && MC.audio.crash(this.x, this.z, -vn); }
          }
        }
      }
    }
    damage(d, px, pz) {
      if (this.wrecked) return;
      this.hp -= d;
      if (this.hp <= 0 && !this.burning) { this.burning = true; this.burnT = 4 + Math.random() * 3; }
    }
    explode() {
      if (this.wrecked) return;
      this.wrecked = true; this.burning = false;
      this.group.children[0].material = V.burntMat || (V.burntMat = new THREE.MeshLambertMaterial({ color: 0x1a1816 }));
      MC.weapons.explosion(this.x, this.y + 1, this.z, 7, 160, this);
      this.vx += U.rand(-2, 2); this.vz += U.rand(-2, 2);
      if (this.driver && !this.driver.dead) { const d = this.driver; this.ejectDriver(); d.char.explodeAll(0, 0, 8); d.kill(0, 0, 0, null, true); }
      if (this.mode === 'ai') this.leaveRails();
      this.mode = 'wreck';
      this.smokeT = 60;
    }
    leaveRails() {
      if (this.lane) this.lane.cars.delete(this);
      if (this.next) this.next.cars.delete(this);
      this.lane = null; this.next = null; this.turn = null;
      if (this.mode === 'ai') this.mode = 'parked';
    }
    ejectDriver(toward) {
      const d = this.driver;
      if (!d) return null;
      this.driver = null;
      const fx = Math.sin(this.h), fz = Math.cos(this.h), rx = -fz, rz = fx;
      const side = toward === 'right' ? 1 : -1;
      d.exitCar(this.x - rx * side * (this.W / 2 + 0.7) * -1 + fx * 0.6, this.z - rz * side * (this.W / 2 + 0.7) * -1 + fz * 0.6);
      return d;
    }
    updateCommon(dt, time) {
      if (this.bar) {
        const on = this.siren && (this.mode === 'chase' || this.mode === 'police-stop' || this.sirenOn);
        const f = Math.floor(time * 6) % 2;
        this.bar.r.material.color.setHex(on && f ? 0xff1010 : 0x440000);
        this.bar.b.material.color.setHex(on && !f ? 0x1060ff : 0x000044);
      }
      if (this.burning) {
        this.burnT -= dt;
        if (Math.random() < dt * 30) MC.gore.burst(this.x + U.rand(-0.8, 0.8), this.y + 1.2, this.z + U.rand(-1, 1), 0, 1, 0, 1, 2.5, 0.5, 2);
        if (Math.random() < dt * 14) MC.gore.burst(this.x, this.y + 1.5, this.z, 0, 1.2, 0, 1, 2, 0.4, 1);
        if (this.burnT <= 0) this.explode();
      } else if (this.hp < 60 && !this.wrecked && Math.random() < dt * (70 - this.hp) * 0.2) {
        MC.gore.burst(this.x + Math.sin(this.h) * this.L * 0.4, this.y + 1.1, this.z + Math.cos(this.h) * this.L * 0.4, 0, 1, 0, 1, 1.6, 0.4, 1);
      }
      if (this.wrecked && this.smokeT > 0) {
        this.smokeT -= dt;
        if (Math.random() < dt * 8) MC.gore.burst(this.x, this.y + 1.4, this.z, 0, 1.2, 0, 1, 2, 0.3, 1);
      }
    }
  }
  const tmpP = { x: 0, z: 0, h: 0 };
  Car.prototype.isCar = true;
  V.Car = Car;

  // ---------------- car-car + car-ped collisions ----------------
  V.collidePairs = function (dt) {
    const cars = V.cars;
    for (let a = 0; a < cars.length; a++) {
      const A = cars[a];
      const near = MC.world.near(A.x, A.z, 8);
      for (let k = 0; k < near.length; k++) {
        const B = near[k];
        if (!B.isCar || B.id <= A.id || B.removed) continue;
        // circle approximations
        const ar = A.W / 2 + 0.05, br = B.W / 2 + 0.05;
        const afx = Math.sin(A.h), afz = Math.cos(A.h), bfx = Math.sin(B.h), bfz = Math.cos(B.h);
        const ao = A.L / 2 - ar, bo = B.L / 2 - br;
        let hit = false;
        for (const sa of [ao, 0, -ao]) for (const sb of [bo, 0, -bo]) {
          const ax = A.x + afx * sa, az = A.z + afz * sa, bx = B.x + bfx * sb, bz = B.z + bfz * sb;
          const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz), min = ar + br;
          if (d >= min || d < 1e-4) continue;
          const nx = dx / d, nz = dz / d, pen = min - d;
          const aw = A.mode === 'ai' ? 0.15 : 0.5, bw = B.mode === 'ai' ? 0.15 : 0.5;
          const tw = aw + bw;
          const aF = A.mode === 'ai' && B.mode === 'ai' ? 0 : aw / tw, bF = A.mode === 'ai' && B.mode === 'ai' ? 0 : bw / tw;
          A.x -= nx * pen * aF; A.z -= nz * pen * aF; B.x += nx * pen * bF; B.z += nz * pen * bF;
          const rv = (B.vx - A.vx) * nx + (B.vz - A.vz) * nz;
          if (rv < 0) {
            const imp = -rv;
            if (A.mode !== 'ai') { A.vx -= nx * imp * 0.6 * (bw / tw) * 2; A.vz -= nz * imp * 0.6 * (bw / tw) * 2; }
            if (B.mode !== 'ai') { B.vx += nx * imp * 0.6 * (aw / tw) * 2; B.vz += nz * imp * 0.6 * (aw / tw) * 2; }
            if (imp > 4) {
              A.damage(imp * 1.2); B.damage(imp * 1.2);
              MC.audio && MC.audio.crash(A.x, A.z, imp);
              MC.gore.burst((A.x + B.x) / 2, 0.8, (A.z + B.z) / 2, 0, 1, 0, 12, 5, 1.5, 2);
              for (const C of [A, B]) {
                if (C.mode === 'ai' && (A.isPlayerCar || B.isPlayerCar || imp > 8)) {
                  const other = C === A ? B : A;
                  C.leaveRails();
                  C.mode = 'crashed';
                  C.vx = other.vx * 0.4; C.vz = other.vz * 0.4;
                  if (C.driver) C.driver.bailT = U.rand(1, 3);
                  if (other.isPlayerCar || other.mode === 'chase') MC.game.crime(other.isPlayerCar ? 1 : 0, C.x, C.z);
                }
              }
            }
          }
          hit = true;
        }
        void hit;
      }
    }
  };

  // ---------------- traffic manager ----------------
  const types = ['sedan', 'sedan', 'sedan', 'suv', 'suv', 'pickup', 'muscle', 'taxi', 'sedan', 'pickup', 'bus'];
  V.spawnAICar = function (L, s, type) {
    const c = new Car(type || U.pick(types), { mode: 'ai' });
    c.setLane(L, s);
    c.v = c.cruise * 0.8;
    c.driver = MC.peds.spawnDriver(c);
    c.sync();
    return c;
  };
  function laneFree(L, s, gap) {
    for (const c of L.cars) if (!c.turn && Math.abs(c.s - s) < gap) return false;
    return true;
  }
  V.traffic = function (dt, px, pz, camFx, camFz, maxCars) {
    let ai = 0;
    for (let k = V.cars.length - 1; k >= 0; k--) {
      const c = V.cars[k];
      const d = Math.hypot(c.x - px, c.z - pz);
      if (c.isPlayerCar) continue;
      if (c.mode === 'ai') ai++;
      const far = c.mode === 'ai' ? 230 : c.parkedSpot ? 260 : 200;
      const stuckLong = c.mode === 'ai' && c.stuckT > 14 && d > 50;
      if (d > far || stuckLong) {
        if (c.driver) c.driver.despawn();
        if (c.parkedSpot) c.parkedSpot.car = null;
        c.remove();
      }
    }
    // spawn
    let tries = 6;
    while (ai < maxCars && tries-- > 0) {
      const L = M.lanes[Math.floor(Math.random() * M.lanes.length)];
      const s = U.rand(5, L.len - 10);
      const x = L.sx + L.dx * s, z = L.sz + L.dz * s;
      const d = Math.hypot(x - px, z - pz);
      if (d < 80 || d > 210) continue;
      const vis = ((x - px) * camFx + (z - pz) * camFz) / d;
      if (vis > 0.5 && d < 150) continue;
      if (!laneFree(L, s, 14)) continue;
      V.spawnAICar(L, s);
      ai++;
    }
    // parked cars near player
    for (const p of MC.city.parking) {
      const d = Math.hypot(p.x - px, p.z - pz);
      if (d < 140 && d > 45 && !p.car && !p.used) {
        const c = new Car(p.police ? 'police' : U.pick(['sedan', 'suv', 'pickup', 'muscle', 'sedan']), { mode: 'parked' });
        c.place(p.x, p.z, p.h);
        c.parkedSpot = p; p.car = c;
      }
    }
  };
})();

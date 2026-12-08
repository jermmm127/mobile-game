'use strict';
// Cars: models, arcade physics, lane-following traffic AI with anti-gridlock, police chase driving.
(function () {
  const U = MC.U, M = MC.map, Geo = U.Geo;
  const V = (MC.veh = { cars: [] });

  const TYPES = MC.CARS;
  V.TYPES = TYPES;

  let carId = 0;
  class Car {
    constructor(type, opts) {
      opts = opts || {};
      this.id = ++carId;
      this.type = type;
      this.T = TYPES[type];
      this.L = this.T.L; this.W = this.T.W;
      this.color = opts.color || U.pick(this.T.cols);
      this.mods = opts.mods || {};
      const m = MC.buildCar(type, this.color, this.mods);
      this.adopt(m);
      this.isBike = !!this.T.bike; this.tune = 1;
      this.x = 0; this.z = 0; this.h = 0; this.y = 0;
      this.vx = 0; this.vz = 0; this.v = 0;
      this.mode = opts.mode || 'parked';
      this.hp = this.T.hp; this.maxHp = this.T.hp;
      this.driver = null;
      this.lane = null; this.s = 0; this.next = null; this.turn = null;
      this.offset = 0; this.offT = 0; this.stuckT = 0; this.ghostT = 0; this.blockT = 0;
      this.cruise = U.rand(10, 14) * (type === 'bus' ? 0.75 : this.isBike ? 1.1 : 1);
      this.steerVis = 0; this.siren = type === 'police';
      this.burnT = 0; this.wrecked = false; this.smokeT = 0;
      MC.scene.add(this.group);
      V.cars.push(this);
    }
    adopt(m) { this.group = m.group; this.bar = m.bar; this.wheels = m.wheels; this.body = m.body; this.seat = m.seat; this.glass = m.glass; this.driverMesh = m.driverMesh; this.glowMesh = m.glow; }
    rebuildModel() {
      const keep = { x: this.x, z: this.z, h: this.h }, old = this.group;
      MC.scene.remove(old);
      old.traverse((o) => { if (o.geometry && !MC.isSharedGeo(o.geometry)) o.geometry.dispose(); if (o === this.glowMesh) o.material.dispose(); });
      this.adopt(MC.buildCar(this.type, this.color, this.mods));
      MC.scene.add(this.group); this.place(keep.x, keep.z, keep.h);
    }
    get speed() { return Math.hypot(this.vx, this.vz); }
    place(x, z, h) { this.x = x; this.z = z; this.h = h; this.sync(); }
    sync() {
      const gy = M.groundH(this.x, this.z);
      if (!this.onRamp && (this.vy || this.y > gy + 0.25)) {
        this.airborne = true;
      } else { this.y = U.lerp(this.y, gy, 0.3); this.airborne = false; }
      this.group.position.set(this.x, this.y, this.z);
      this.group.rotation.y = this.h;
    }
    airStep(dt) {
      // ballistic flight off stunt ramps
      if (!this.airborne && !this.vy) return;
      const gy = M.groundH(this.x, this.z);
      this.vy -= 19 * dt; this.y += this.vy * dt;
      this.group.rotation.x = U.lerp(this.group.rotation.x, U.clamp(-this.vy * 0.05, -0.5, 0.5), Math.min(1, dt * 4));
      if (this.y <= gy) {
        const imp = -this.vy;
        this.y = gy; this.vy = 0; this.airborne = false; this.group.rotation.x = 0;
        if (imp > 6) { MC.weapons.shake(Math.min(0.6, imp * 0.04)); MC.gore.burst(this.x, 0.2, this.z, 0, 0.6, 0, 14, 4, 1, 1); MC.audio && MC.audio.crash(this.x, this.z, imp * 0.6); if (imp > 13) this.damage((imp - 13) * 4); if (this.isBike && imp > 15) this.crashBike(imp); }
        if (this.onLand) { const f = this.onLand; this.onLand = null; f(this); }
      }
    }
    remove() {
      if (this.lane) this.lane.cars.delete(this);
      if (this.next) this.next.cars.delete(this);
      MC.scene.remove(this.group);
      this.group.traverse((o) => { if (o.geometry && !MC.isSharedGeo(o.geometry)) o.geometry.dispose(); });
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
        if (L.to.signal && !this.flee) {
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
      if (this.airborne && !this.onRamp) { this.x += this.vx * dt; this.z += this.vz * dt; this.airStep(dt); this.collideStatic(); this.group.position.set(this.x, this.y, this.z); this.group.rotation.y = this.h; return; }
      if (this.nitro && this.nitroOn && throttle > 0) { const f = Math.sin(this.h), g2 = Math.cos(this.h); this.vx += f * 16 * dt; this.vz += g2 * 16 * dt; }
      const fx = Math.sin(this.h), fz = Math.cos(this.h), rx = -fz, rz = fx;
      let vf = this.vx * fx + this.vz * fz, vl = this.vx * rx + this.vz * rz;
      const broken = this.hp <= 0;
      if (broken) throttle = 0;
      const boost = this.nitro && this.nitroOn && throttle > 0 ? 1.35 : 1;
      const skill = this.isPlayerCar && MC.life ? 1 + MC.life.stat('driving') * 0.0012 : 1;
      const maxV = T.maxV * this.tune * boost, acc = T.acc * this.tune;
      if (throttle > 0) { if (vf < -0.5) vf += T.brake * throttle * dt; else if (vf < maxV) vf += acc * throttle * dt * (1 - vf / (maxV * 1.15)); }
      else if (throttle < 0) { if (vf > 0.5) vf += T.brake * throttle * dt; else if (vf > -11) vf += acc * 0.6 * throttle * dt; }
      else vf -= Math.sign(vf) * Math.min(Math.abs(vf), 2.2 * dt);
      vf -= vf * 0.04 * dt;
      if (handbrake) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 9 * dt);
      const grip = handbrake ? (this.isBike ? 3 : 1.2) : T.grip * skill;
      if (this.isPlayerCar && (Math.abs(vl) > 3.2 || (handbrake && Math.abs(vf) > 8))) V.skid(this, dt, Math.abs(vl));
      vl *= Math.exp(-grip * dt);
      this.steerVis += (steer - this.steerVis) * Math.min(1, dt * 8);
      const sa = this.steerVis * T.steer * (1 - Math.min(0.62, Math.abs(vf) / 75));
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
      this.group.rotation.z = this.isBike ? U.clamp(-this.steerVis * Math.min(1, Math.abs(vf) / 14) * 0.5, -0.55, 0.55) : U.clamp(-vl * 0.012, -0.08, 0.08);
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
            if (this.isBike && vn < -8) this.crashBike(-vn);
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
      this.body.material = V.burntMat || (V.burntMat = new THREE.MeshLambertMaterial({ color: 0x1a1816 }));
      if (this.glass) this.glass.visible = false;
      if (this.driverMesh) this.driverMesh.visible = false;
      if (this.glowMesh) this.glowMesh.visible = false;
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
    crashBike(imp) {
      const fx = Math.sin(this.h), fz = Math.cos(this.h);
      if (this.isPlayerCar && MC.player.inCar === this) {
        const P = MC.player;
        P.exitCar(true);
        P.x = this.x + fx * 1.2; P.z = this.z + fz * 1.2;
        P.kx = this.vx * 0.7; P.kz = this.vz * 0.7; P.vy = 4;
        P.hurt(imp * 1.6);
        MC.hud.toast('Thrown off the bike!', 1200);
      } else if (this.driver) {
        const d = this.driver; this.ejectDriver();
        if (imp > 12) { d.kill(fx, fz, 4, 'torso', true); d.char.launch(this.vx * 0.7, 4, this.vz * 0.7); }
      }
      this.leaveRails(); this.mode = 'crashed';
      this.vx *= 0.4; this.vz *= 0.4;
    }
    updateCommon(dt, time) {
      // wheels: spin + steer
      const fwd = this.vx * Math.sin(this.h) + this.vz * Math.cos(this.h);
      if (this.mode === 'ai') { const dh = U.angDiff(this.lastH === undefined ? this.h : this.lastH, this.h); this.steerVis = U.clamp(dh / Math.max(dt, 1e-3) * 0.8, -1, 1); }
      this.lastH = this.h;
      for (const w of this.wheels) {
        w.m.rotation.x += (fwd / this.T.wr) * dt;
        if (w.front) w.m.rotation.y = this.steerVis * this.T.steer * 0.8;
      }
      if (this.driverMesh) this.driverMesh.visible = !this.wrecked && !this.isPlayerCar && !!(this.driver && this.driver.inCar === this) && Math.abs(this.x - MC.player.x) + Math.abs(this.z - MC.player.z) < (MC.U.lowDetail ? 55 : 90);
      if (this.seat && !this.isBike && this.isPlayerCar && MC.player.inCar === this && this.driverMesh) {
        const ch = MC.player.char, g = ch.group, sc = MC.seatChar(ch, this.seat);
        g.visible = true;
        const fx = Math.sin(this.h), fz = Math.cos(this.h), rx = -fz, rz = fx;
        g.position.set(this.x - rx * this.seat.x + fx * this.seat.z, this.y + sc.y, this.z - rz * this.seat.x + fz * this.seat.z);
        g.rotation.set(this.group.rotation.x, this.h, this.group.rotation.z, 'YXZ');
        g.scale.setScalar(sc.s * ch.scale);
        ch.animate(dt, 0, 5, 0);
        const p = ch.parts;
        if (p.armL.parent === g) { p.armL.rotation.z = -0.1 + this.steerVis * 0.25; p.armR.rotation.z = 0.1 + this.steerVis * 0.25; }
      }
      if (this.nitroOn && this.isPlayerCar && Math.random() < dt * 40) MC.gore.burst(this.x - Math.sin(this.h) * this.L / 2, this.y + 0.35, this.z - Math.cos(this.h) * this.L / 2, -Math.sin(this.h), 0.1, -Math.cos(this.h), 2, 3, 0.25, 2);
      // motorcycle rider
      if (this.isBike) {
        const rider = this.isPlayerCar && MC.player.inCar === this ? MC.player.char : this.driver && this.driver.inCar === this ? this.driver.char : null;
        if (rider && !rider.dead) {
          const g = rider.group;
          g.visible = true;
          g.position.set(this.x - Math.sin(this.h) * 0.25, this.y + 0.42, this.z - Math.cos(this.h) * 0.25);
          g.rotation.set(0, this.h, this.group.rotation.z, 'YXZ');
          const p = rider.parts, G = g;
          const set = (n, x, y, z, e) => { if (p[n].parent === G) { p[n].rotation.set(x, y, z); p[n].userData.lower.rotation.x = e; } };
          const sport = this.T.bikeStyle === 'sport';
          set('legL', -1.25, 0, -0.25, 1.35); set('legR', -1.25, 0, 0.25, 1.35);
          set('armL', -1.25 - (sport ? 0.2 : 0), 0, -0.25, -0.35); set('armR', -1.25 - (sport ? 0.2 : 0), 0, 0.25, -0.35);
          if (p.torso.parent === G) p.torso.rotation.set(sport ? 0.55 : 0.12, 0, 0);
          if (p.head.parent === G) { p.head.position.set(0, sport ? 1.42 : 1.56, sport ? 0.32 : 0.08); p.head.rotation.set(sport ? -0.4 : 0, 0, 0); }
        }
      }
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
  // skid marks (instanced dark quads on the road) + tyre smoke
  let skidMesh = null, skidK = 0;
  const SK = 400, skM = new THREE.Matrix4(), skQ = new THREE.Quaternion(), skE = new THREE.Euler(), skS = new THREE.Vector3(), skP = new THREE.Vector3();
  V.skid = function (c, dt, slip) {
    if (!skidMesh) {
      const g = new THREE.PlaneGeometry(0.28, 1); g.rotateX(-Math.PI / 2);
      skidMesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0x0a0a0a, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), SK);
      skidMesh.frustumCulled = false; skidMesh.count = 0; MC.scene.add(skidMesh);
    }
    c.skidAcc = (c.skidAcc || 0) + dt;
    if (c.skidAcc < 0.035) return;
    c.skidAcc = 0;
    const fx = Math.sin(c.h), fz = Math.cos(c.h), rx = -fz, rz = fx, sp = c.speed;
    for (const s of c.isBike ? [0] : [-1, 1]) {
      const x = c.x - fx * c.L * 0.32 + rx * s * (c.W / 2 - 0.2), z = c.z - fz * c.L * 0.32 + rz * s * (c.W / 2 - 0.2);
      skE.set(0, Math.atan2(c.vx, c.vz), 0); skQ.setFromEuler(skE); skS.set(1, 1, Math.max(0.5, sp * 0.04)); skP.set(x, c.y + 0.025 + (skidK % 7) * 0.0006, z);
      skM.compose(skP, skQ, skS); skidMesh.setMatrixAt(skidK % SK, skM); skidK++;
      if (Math.random() < 0.5) MC.gore.burst(x, 0.3, z, 0, 0.4, 0, 1, 1.4, 0.9, 1);
    }
    skidMesh.count = Math.min(SK, skidK); skidMesh.instanceMatrix.needsUpdate = true;
    if (Math.random() < 0.1) MC.audio && MC.audio.skid && MC.audio.skid(slip);
  };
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
  V.spawnAICar = function (L, s, type) {
    const c = new Car(type || MC.pickCarType(), { mode: 'ai' });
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
      if (c.isPlayerCar || c.owned || c.storyCar) continue;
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
        const c = new Car(p.police ? 'police' : MC.pickCarType({ noBus: true }), { mode: 'parked' });
        c.place(p.x, p.z, p.h);
        c.parkedSpot = p; p.car = c;
      }
    }
  };
})();

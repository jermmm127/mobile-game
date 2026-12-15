'use strict';
// Pedestrians, drivers, shopkeepers, gang members and cops.
(function () {
  const U = MC.U, M = MC.map;
  const PD = (MC.peds = { list: [] });
  const tmpV = new THREE.Vector3();

  class Ped {
    constructor(o) {
      o = o || {};
      this.role = o.role || 'walker';
      const cop = this.role === 'cop' || o.cop;
      const copts = cop ? { cop: true, shirt: 0x1a2a4a, pants: 0x14203a, longSleeve: true, shoes: 0x111111 } : {};
      this.gang = o.gang || (this.role === 'gang' ? U.pick(Object.keys(M.GANGS)) : null);
      if (this.role === 'gang') {
        const gc = M.GANGS[this.gang].color;
        Object.assign(copts, { female: false, shirt: U.chance(0.5) ? gc : 0x1a1a1a, pants: U.pick([0x1a1a1a, 0x2b3a55, 0x3d4a56]), jacket: U.chance(0.4) ? 0x1a1a1a : null, bandana: gc, hairStyle: U.pick(['fade', 'cap', 'braids', 'short']), capCol: gc });
      }
      if (this.role === 'guard') Object.assign(copts, { cop: true, shirt: 0x2a2a30, pants: 0x1a1a1a });
      if (this.role === 'addict') Object.assign(copts, { shirt: U.pick([0x6b6b5a, 0x5a4a3a, 0x4a4a52, 0x7a6a5a]), pants: U.pick([0x3a3a32, 0x4a3a2a]), jacket: U.chance(0.6) ? U.pick([0x3a3a2a, 0x2a2a2a, 0x5a4030]) : null, shoes: 0x2a2a2a, hairStyle: U.pick(['short', 'bald', 'long', 'cap']), capCol: 0x3a3a3a });
      if (this.role === 'teller' || this.role === 'receptionist') Object.assign(copts, { shirt: 0xf2f2f2, jacket: 0x1d3557 });
      if (this.role === 'nurse') Object.assign(copts, { shirt: 0x6ab0c8, pants: 0x6ab0c8 });
      if (o.charOpts) Object.assign(copts, o.charOpts);
      this.char = new MC.Char(copts);
      this.x = o.x || 0; this.z = o.z || 0; this.h = o.h || 0; this.y = M.groundH(this.x, this.z);
      this.speed = 0;
      this.walkSpeed = this.role === 'addict' ? U.rand(0.6, 0.9) : U.rand(1.15, 1.65);
      this.state = o.state || 'walk';
      this.home = o.home || null;
      this.cop = cop;
      this.armed = o.armed || (cop ? 'pistol' : this.role === 'gang' ? U.pick(['pistol', 'pistol', 'smg']) : U.chance(0.07) ? 'pistol' : null);
      this.brave = cop || this.role === 'gang' || U.chance(0.12);
      this.ox = U.rand(-1.1, 1.1); this.oz = U.rand(-1.1, 1.1);
      this.target = -1; this.prev = -1;
      this.fireT = U.rand(0.5, 1.5); this.stateT = 0; this.stuckT = 0; this.lastX = this.x; this.lastZ = this.z;
      this.inCar = null; this.bailT = 0; this.cash = U.randi(5, 80) + (this.role === 'gang' ? 120 : 0);
      this.aimT = 0;
      if (this.armed && (cop || this.role === 'gang')) this.char.setWeapon(MC.makeGunMesh(this.armed));
      MC.scene.add(this.char.group);
      this.sync();
      PD.list.push(this);
    }
    get dead() { return this.char.dead; }
    stun(t) { if (this.dead) return; this.stunT = t; this.char.group.rotation.x = 0; MC.audio && MC.audio.scream && Math.random() < 0.4 && MC.audio.scream(this.x, this.z); MC.dialog && MC.dialog.say(this, MC.U.pick(['AAAGH!', 'Ow ow ow!', 'Don\'t tase me bro!', 'Ahhh!']), 1.5); }
    sync() {
      const g = this.char.group;
      g.position.set(this.x, this.y, this.z);
      g.rotation.y = this.h;
    }
    despawn() {
      this.char.dispose();
      const k = PD.list.indexOf(this);
      if (k >= 0) PD.list.splice(k, 1);
      this.removed = true;
      if (this.shop) this.shop.ped = null;
    }
    exitCar(x, z) {
      this.inCar = null;
      this.x = x; this.z = z; this.y = M.groundH(x, z);
      this.char.group.visible = true;
      const r = M.pushOut(this.x, this.z, 0.35, this.y + 0.3, this.y + 1.8);
      this.x = r.x; this.z = r.z;
      const pl = MC.player;
      if (this.brave && !this.cop) { this.state = 'fight'; this.angry = true; }
      else if (!this.cop) this.panic(pl.x, pl.z, 12);
      this.sync();
    }
    panic(tx, tz, t) {
      if (this.dead || this.inCar || this.state === 'handsup') return;
      if (this.gang && this.crewHome) { MC.rob.onGangHurt(this.gang); return; }
      if (this.state !== 'flee' && this.state !== 'cower' && Math.random() < 0.25) MC.dialog.say(this, MC.dialog.line('scared'), 2);
      if (this.state === 'idle' && this.role !== 'resident' && !this.armed) { this.state = 'cower'; this.stateT = t || 8; return; }
      if (this.armed && this.brave) { this.state = 'fight'; return; }
      if (U.chance(0.18) && this.state !== 'flee') { this.state = 'cower'; this.stateT = U.rand(3, 7); return; }
      this.state = 'flee'; this.threatX = tx; this.threatZ = tz; this.stateT = t || U.rand(8, 14);
      if (Math.random() < 0.3) MC.audio && MC.audio.scream(this.x, this.z);
    }
    hurt(dmg, part, dx, dz, weapon, attacker, point) {
      if (this.removed) return;
      const c = this.char;
      if (this.inCar) return;
      const W = weapon || {};
      const mult = part === 'head' ? 4 : part === 'torso' ? 1.3 : 0.75;
      c.hp -= dmg * mult;
      // force-based dismemberment: light hits only wound; heavy close hits sever or burst the part
      const force = dmg * (W.dismember || 1);
      if (point) c.wound(part, point, force);
      if (!c.dead && c.hp > 0 && !W.melee && !W.stun) this.injure(dmg, part, dx, dz, W, attacker, force);
      if (c.dead) { c.shove(dx * U.clamp(force / 10, 1.5, 7), 0.6, dz * U.clamp(force / 10, 1.5, 7), part, point); }
      else if (part) c.flinch(part, dx, dz, force);
      let blowTorso = false;
      if (part && part !== 'torso' && c.hasPart(part)) {
        const head = part === 'head';
        if (!W.melee && force >= (head ? 150 : 170)) c.detach(part, dx * U.rand(4, 8), U.rand(2, 5), dz * U.rand(4, 8), true);
        else if (force >= (head ? 95 : 100)) c.detach(part, dx * U.rand(3, 6), U.rand(2, 4), dz * U.rand(3, 6), false);
        else c.partHP[part] -= dmg;
        if (head && !c.hasPart('head')) c.hp = -1;
        if ((part === 'legL' || part === 'legR') && !c.hasPart(part)) c.hp -= 40;
      } else if (part === 'torso') {
        if ((W.pellets && force >= 300) || force >= 600) blowTorso = true;
        else if (force >= 170) {
          const tp = new THREE.Vector3(); c.parts.torso.getWorldPosition(tp);
          MC.gore.chunks(tp.x, tp.y + 0.35, tp.z, 7, 5, dx, dz);
          if (Math.random() < 0.45) c.detach(U.pick(['armL', 'armR', 'legL', 'legR']), dx * 6, 3, dz * 6, false);
        }
      }
      if (blowTorso) { if (!c.dead) this.kill(dx, dz, 6, part, false, attacker); c.explodeAll(dx, dz, force / 25); return; }
      if (c.hp <= 0 && !c.dead) this.kill(dx, dz, (W.knock || 2) + U.clamp(force / 25, 0, 6), part, false, attacker, point);
      else if (!c.dead) {
        if (this.state === 'downed') { if (attacker === MC.player) this.angry = true; return; }
        if (attacker === MC.player) { this.angry = true; if (this.gang) MC.rob.onGangHurt(this.gang); if (this.cop) { MC.game.lethal = true; MC.game.crime(1.5, this.x, this.z, true); } }
        if (this.armed || (this.brave && !this.cop && attacker === MC.player && U.chance(0.4))) this.state = 'fight';
        else this.panic(attacker ? attacker.x : this.x, attacker ? attacker.z : this.z);
      }
    }
    // ---- wounds: where a bullet lands decides what happens to the body ----
    injure(dmg, part, dx, dz, W, attacker, force) {
      const c = this.char, inj = c.injury || (c.injury = {});
      this.lastAttacker = attacker;
      const k = U.clamp(dmg / 30, 0.4, 3);
      const say = (lines, p) => { if (Math.random() < (p || 0.6)) MC.dialog.say(this, U.pick(lines), 2); };
      const heavy = (W.knock || 2) >= 5 || force > 90;
      if (part === 'legL' || part === 'legR') {
        inj[part] = Math.min(1, (inj[part] || 0) + 0.45 * k);
        this.bleed = (this.bleed || 0) + 0.45 * k;
        say(['AAH! My leg!', 'I can\'t walk!', 'Fuck, my leg!', 'Aaagh!']);
        if (heavy || inj[part] >= 0.85 || ((inj.legL || 0) > 0.3 && (inj.legR || 0) > 0.3)) this.goDown(dx, dz);
      } else if (part === 'armL' || part === 'armR') {
        inj[part] = Math.min(1, (inj[part] || 0) + 0.5 * k);
        this.bleed = (this.bleed || 0) + 0.3 * k;
        say(['My arm!', 'Agh! Shit!', 'I\'m hit!']);
        if (part === 'armR' && this.armed && Math.random() < 0.45 + inj[part] * 0.4) this.dropGun();
      } else if (part === 'torso') {
        inj.gut = Math.min(1, (inj.gut || 0) + 0.4 * k);
        this.bleed = (this.bleed || 0) + 0.9 * k;
        say(['Ugh—', 'I\'m hit! I\'m hit!', 'Oh God...', 'AAGH!'], 0.5);
        if (heavy || c.hp < 45 && Math.random() < 0.65) this.goDown(dx, dz);
      } else if (part === 'head') { this.bleed = (this.bleed || 0) + 2.5; this.goDown(dx, dz); }
      // stagger: knocked back a step, can't shoot for a moment
      if (this.state !== 'downed') { const f = U.clamp(force / 30, 0.6, 3); this.stag = { t: 0.35, vx: dx * f, vz: dz * f }; this.fireT = Math.max(this.fireT, 0.55); }
      this.limpF = 1 - Math.max(inj.legL || 0, inj.legR || 0) * 0.6;
      if (this.home && this.state === 'idle') this.home = null;
    }
    goDown(dx, dz) {
      if (this.state === 'downed' || this.dead) return;
      this.state = 'downed'; this.char.downed = true; this.downT = 0; this.home = null; this.script = null;
      this.stag = { t: 0.25, vx: (dx || 0) * 1.5, vz: (dz || 0) * 1.5 };
      this.bleed = (this.bleed || 0) * 1.3 + 0.4;
      this.fireT = U.rand(1.5, 3);
      this.crawlT = U.rand(3, 7);
      // only hardened shooters keep fighting from the ground
      this.shootDown = this.armed && (this.cop || this.gang || this.role === 'guard') && Math.random() < 0.6;
      MC.gore.decal(this.x, this.z, U.rand(0.9, 1.5), true);
      MC.audio && MC.audio.scream && Math.random() < 0.6 && MC.audio.scream(this.x, this.z);
      MC.dialog.say(this, U.pick(['AAAH! Help me!', 'I\'m bleeding... I\'m bleeding!', 'Please! Please don\'t!', 'Somebody call 911!', 'Oh God, oh God...']), 2.5);
    }
    dropGun() {
      const c = this.char;
      if (c.weaponMesh) {
        const m = c.weaponMesh, wp = new THREE.Vector3(), q = new THREE.Quaternion();
        m.getWorldPosition(wp); m.getWorldQuaternion(q);
        c.setWeapon(null);
        const g = MC.makeGunMesh(this.armed);
        g.position.copy(wp); g.quaternion.copy(q); MC.scene.add(g);
        PD.loose.push({ m: g, vx: U.rand(-1, 1), vy: 1.5, vz: U.rand(-1, 1), t: 0, kind: this.armed, spin: U.rand(-8, 8) });
        if (PD.loose.length > 12) { const o = PD.loose.shift(); MC.scene.remove(o.m); }
      }
      this.armed = null; this.disarmed = true;
      if (this.state !== 'downed') { this.state = 'flee'; this.threatX = MC.player.x; this.threatZ = MC.player.z; this.stateT = 12; }
    }
    // blood loss: hp drains while bleeding, limbs slowly clot, a gut wound doesn't
    bleedOut(dt) {
      const c = this.char;
      if (!this.bleed || c.dead) return;
      const inj = c.injury || {};
      c.hp -= this.bleed * dt * (this.state === 'downed' ? 1.25 : 1) * (this.speed > 3 ? 1.4 : 1);
      if (!inj.gut && this.state !== 'downed') this.bleed = Math.max(0, this.bleed - dt * 0.06);
      this.dripT = (this.dripT || 0) - dt;
      if (this.dripT <= 0) {
        this.dripT = U.clamp(0.9 / this.bleed, 0.12, 1.2);
        const y = this.state === 'downed' ? this.y + 0.45 : this.y + (inj.gut ? 0.95 : 0.7);
        MC.gore.burst(this.x + U.rand(-0.1, 0.1), y, this.z + U.rand(-0.1, 0.1), 0, -0.2, 0, 1 + (this.bleed > 1.5 ? 1 : 0), 0.6, 0.3, Math.random() < 0.5 ? 0 : 3);
        if (this.state === 'downed' ? Math.random() < 0.25 : Math.hypot(this.x - (this.dripX || 0), this.z - (this.dripZ || 0)) > 0.7) {
          this.dripX = this.x; this.dripZ = this.z;
          MC.gore.decal(this.x + U.rand(-0.15, 0.15), this.z + U.rand(-0.15, 0.15), this.state === 'downed' ? U.rand(0.35, 0.7) : U.rand(0.12, 0.3) * Math.min(2, this.bleed));
        }
      }
      if (c.hp < 30 && this.state !== 'downed' && Math.random() < dt * 0.6) this.goDown(0, 0);
      if (c.hp <= 0) {
        this.bledOut = true;
        if (Math.random() < 0.5) MC.dialog.say(this, U.pick(['...mama...', 'I don\'t wanna die...', '...cold...', 'Tell my... ']), 2.5);
        this.kill(0, 0, 0.4, 'torso', false, this.lastAttacker || undefined);
      }
    }
    kill(dx, dz, force, part, silent, attacker, point) {
      if (this.char.dead) return;
      this.char.downed = false;
      this.char.die(dx, dz, force, part, point);
      if (!silent && attacker === MC.player && !this.bledOut) MC.game.killFx && MC.game.killFx(this, part, force);
      this.state = 'dead';
      this.deadT = 0;
      if (!silent && (attacker === MC.player || attacker === undefined)) MC.game.onKill(this);
      if (this.gang && attacker === MC.player) MC.rob.onGangHurt(this.gang);
      if (this.cash > 0 && !silent) MC.game.dropCash(this.x, this.z, this.cash);
      this.cash = 0;
      // witnesses panic
      for (const p of PD.list) if (p !== this && !p.dead && Math.hypot(p.x - this.x, p.z - this.z) < 30) p.panic(this.x, this.z);
    }
    // ---- movement helpers ----
    moveToward(tx, tz, spd, dt) {
      const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz);
      if (d < 0.05) { this.speed = 0; return d; }
      const th = Math.atan2(dx, dz);
      this.h += U.clamp(U.angDiff(this.h, th), -dt * 8, dt * 8);
      spd *= this.limpF || 1;
      const step = Math.min(d, spd * dt);
      this.x += Math.sin(this.h) * step; this.z += Math.cos(this.h) * step;
      this.speed = spd;
      return d;
    }
    collide() {
      const r = M.pushOut(this.x, this.z, 0.32, this.y + 0.35, this.y + 1.8);
      this.x = r.x; this.z = r.z;
      return r.hit;
    }
    pickNext() {
      const n = M.pnodes[this.target];
      let opts = n.n.filter((l) => l.id !== this.prev);
      if (!opts.length) opts = n.n;
      const l = U.pick(opts);
      this.prev = this.target;
      this.target = l.id;
      this.cross = l.cross;
    }
    update(dt, time, phase) {
      if (this.removed) return;
      const c = this.char;
      if (this.inCar) {
        const car = this.inCar;
        this.x = car.x; this.z = car.z;
        if (this.bailT > 0) {
          this.bailT -= dt;
          if (this.bailT <= 0 && car.speed < 2) car.ejectDriver();
        }
        return;
      }
      { const pl = MC.player, far = Math.abs(this.x - pl.x) + Math.abs(this.z - pl.z) > (MC.U.lowDetail ? 95 : 150); c.group.visible = !far; }
      if (c.dead) {
        this.y = MC.gore.groundY(this.x, this.z) - 0.02;
        c.updateDead(dt, this.y);
        this.x = c.group.position.x; this.z = c.group.position.z;
        this.deadT += dt;
        return;
      }
      this.bleedOut(dt);
      if (c.dead) return;
      if (this.stag && this.stag.t > 0) { this.stag.t -= dt; this.x += this.stag.vx * dt; this.z += this.stag.vz * dt; this.stag.vx *= 0.9; this.stag.vz *= 0.9; }
      if (this.state === 'downed') { this.downedUpdate(dt); return; }
      if (this.stunT > 0) {
        this.stunT -= dt;
        const g = c.group;
        g.rotation.x = U.lerp(g.rotation.x, this.stunT > 0.6 ? -Math.PI / 2 : 0, Math.min(1, dt * 6));
        if (this.stunT > 0.6 && Math.random() < dt * 8) MC.gore.burst(this.x, this.y + 0.3, this.z, 0, 0.5, 0, 1, 1.5, 0.4, 2);
        this.y = M.groundH(this.x, this.z) + (this.stunT > 0.6 ? 0.18 : 0);
        this.sync(); g.rotation.x = U.lerp(g.rotation.x, this.stunT > 0.6 ? -Math.PI / 2 : 0, 0.0);
        if (this.stunT <= 0) { g.rotation.x = 0; if (!this.cuffed) { this.state = this.brave ? 'fight' : 'flee'; this.panic && this.panic(MC.player.x, MC.player.z, 8); } }
        return;
      }
      if (this.script && this.script(dt, this) !== false) { this.sync(); c.animate(dt, this.speed, this.scriptAim || 0, 0); return; }
      this.y = U.lerp(this.y, MC.city.interiorAt(this.x, this.z) ? 0.17 : M.groundH(this.x, this.z), Math.min(1, dt * 12));
      const pl = MC.player;
      let aim = 0;
      this.speed = 0;
      switch (this.state) {
        case 'walk': {
          if (this.talkT > 0) { this.talkT -= dt; break; }
          if (this.target < 0) { this.target = M.nearestPNode(this.x, this.z); }
          const n = M.pnodes[this.target];
          const d = this.moveToward(n.x + this.ox, n.z + this.oz, this.walkSpeed, dt);
          if (d < 0.5) {
            this.pickNext();
            if (this.cross && phase[this.cross] !== 'g') { this.state = 'wait'; }
          }
          break;
        }
        case 'handsup': {
          aim = 3;
          this.h += U.angDiff(this.h, Math.atan2(pl.x - this.x, pl.z - this.z)) * Math.min(1, dt * 5);
          if (!MC.rob.active || (MC.rob.active.clerk !== this && this.role !== 'teller')) { this.handsT = (this.handsT || 0) + dt; if (this.handsT > 4) { this.state = 'cower'; this.stateT = 6; this.handsT = 0; } }
          break;
        }
        case 'wait': {
          if (!this.cross || phase[this.cross] === 'g') this.state = 'walk';
          break;
        }
        case 'flee': {
          this.stateT -= dt;
          const ax = this.x - this.threatX, az = this.z - this.threatZ, l = Math.hypot(ax, az) || 1;
          this.moveToward(this.x + (ax / l) * 5, this.z + (az / l) * 5, 5.6, dt);
          if (this.stateT <= 0) { this.state = 'walk'; this.target = M.nearestPNode(this.x, this.z); }
          break;
        }
        case 'cower': {
          this.stateT -= dt;
          aim = 3;
          if (this.stateT <= 0) { this.state = this.home ? 'idle' : 'flee'; this.stateT = 6; this.threatX = pl.x; this.threatZ = pl.z; }
          break;
        }
        case 'idle': {
          if (this.home) {
            const d = Math.hypot(this.home.x - this.x, this.home.z - this.z);
            if (d > 0.4) this.moveToward(this.home.x, this.home.z, 1.2, dt);
            else this.h += U.angDiff(this.h, this.home.h) * Math.min(1, dt * 4);
          }
          break;
        }
        case 'fight': {
          if (!this.shouted) { this.shouted = true; this.fireT = Math.max(this.fireT, this.cop ? 1.6 : 0.8); if (this.cop || this.role === 'guard') MC.dialog.say(this, MC.dialog.line(this.role === 'guard' ? 'guard' : 'cop'), 2.5); }
          const tx = pl.inCar ? pl.inCar.x : pl.x, tz = pl.inCar ? pl.inCar.z : pl.z;
          const d = Math.hypot(tx - this.x, tz - this.z);
          if (pl.dead) { this.state = this.home ? 'idle' : 'walk'; break; }
          if (this.cop && this.role === 'cop' && !MC.game.lethal) {
            // try to detain: walk up with weapon drawn, don't shoot
            const lc = this.los(tx, tz, d);
            const gx = lc || d < 25 ? tx : MC.game.knownX, gz = lc || d < 25 ? tz : MC.game.knownZ;
            if (Math.hypot(gx - this.x, gz - this.z) > 1.6) this.moveToward(gx, gz, d > 12 ? 5.2 : 3.2, dt);
            else this.h += U.angDiff(this.h, Math.atan2(tx - this.x, tz - this.z)) * Math.min(1, dt * 6);
            aim = 1;
            this.warnT2 = (this.warnT2 || 0) - dt;
            if (this.warnT2 <= 0 && d < 20) { this.warnT2 = U.rand(4, 7); MC.dialog.say(this, U.pick(['Police! Get on the ground!', 'Freeze! Hands where I can see them!', 'Stop right there!', 'Don\'t make this worse!']), 2.5); }
            break;
          }
          if (this.armed) {
            const los = this.los(tx, tz, d);
            if (d > 14 || !los) this.moveToward(tx, tz, this.cop ? 4.6 : 4.2, dt);
            else { this.h += U.clamp(U.angDiff(this.h, Math.atan2(tx - this.x, tz - this.z)), -dt * 6, dt * 6); }
            aim = this.armed === 'pistol' ? 1 : 2;
            this.fireT -= dt;
            if (this.fireT <= 0 && los && d < 40) {
              this.fireT = this.armed === 'smg' ? U.rand(0.14, 0.24) : this.cop ? U.rand(0.95, 1.8) : U.rand(0.6, 1.2);
              if (this.armed === 'smg' && Math.random() < 0.15) this.fireT = 1.2;
              this.shoot(tx, tz, d);
            }
          } else {
            // melee
            if (d > 1.2) this.moveToward(tx, tz, 4.8, dt);
            else {
              this.h += U.angDiff(this.h, Math.atan2(tx - this.x, tz - this.z)) * Math.min(1, dt * 8);
              this.fireT -= dt;
              if (this.fireT <= 0) {
                this.fireT = 0.8;
                c.parts.armR.rotation.x = -1.7;
                if (!pl.inCar) pl.hurt(U.rand(6, 11), this);
                MC.audio && MC.audio.punch(this.x, this.z);
              }
            }
            if (d > 45) { this.state = 'walk'; this.target = M.nearestPNode(this.x, this.z); }
          }
          if (!this.cop && d > 70) { this.state = 'walk'; this.target = M.nearestPNode(this.x, this.z); }
          break;
        }
      }
      // separation from player
      if (!pl.inCar) {
        const dx = this.x - pl.x, dz = this.z - pl.z, d = Math.hypot(dx, dz);
        if (d < 0.65 && d > 1e-3) {
          this.x = pl.x + (dx / d) * 0.65; this.z = pl.z + (dz / d) * 0.65;
          if (pl.speed > 3 && !this.home && (this.bumpT || 0) < MC.game.time) { this.bumpT = MC.game.time + 6; MC.dialog.say(this, MC.dialog.line('bump'), 2); }
        }
      }
      const hit = this.collide();
      // stuck detection
      this.stateT2 = (this.stateT2 || 0) + dt;
      if (this.stateT2 > 3) {
        const moved = Math.hypot(this.x - this.lastX, this.z - this.lastZ);
        if (moved < 0.6 && (this.state === 'walk' || this.state === 'flee')) {
          this.stuckN = (this.stuckN || 0) + 1;
          if (this.state === 'walk') { this.target = M.nearestPNode(this.x + U.rand(-30, 30), this.z + U.rand(-30, 30)); this.prev = -1; }
          else { this.threatX = this.x + U.rand(-5, 5); this.threatZ = this.z + U.rand(-5, 5); }
          if (this.stuckN > 3) this.wantRespawn = true;
        } else this.stuckN = 0;
        this.lastX = this.x; this.lastZ = this.z; this.stateT2 = 0;
      }
      void hit;
      this.sync();
      c.animate(dt, this.speed, aim, 0);
      if (this.role === 'addict' && c.parts.torso.parent === c.group) { c.parts.torso.rotation.x += 0.35; if (c.parts.head.parent === c.group) { c.parts.head.position.z = 0.16; c.parts.head.position.y -= 0.05; } }
    }
    downedUpdate(dt) {
      const c = this.char, pl = MC.player;
      this.downT += dt;
      this.y = U.lerp(this.y, MC.city.interiorAt(this.x, this.z) ? 0.17 : M.groundH(this.x, this.z), Math.min(1, dt * 12));
      const tx = pl.inCar ? pl.inCar.x : pl.x, tz = pl.inCar ? pl.inCar.z : pl.z, d = Math.hypot(tx - this.x, tz - this.z);
      let aim = 0;
      this.speed = 0;
      const face = Math.atan2(tx - this.x, tz - this.z);
      if (this.shootDown && this.armed && !pl.dead && d < 35) {
        // still dangerous: turns toward you and fires weak, slow shots from the ground
        this.h += U.clamp(U.angDiff(this.h, face), -dt * 2, dt * 2);
        aim = 1;
        this.fireT -= dt;
        if (this.fireT <= 0 && Math.abs(U.angDiff(this.h, face)) < 0.3 && this.los(tx, tz, d)) { this.fireT = U.rand(1.4, 2.8); this.shoot(tx, tz, d, 0.45); }
      } else if (this.crawlT > 0 && c.hp > 15) {
        // scoot backwards away from the shooter, leaving a smear
        this.crawlT -= dt;
        this.h += U.clamp(U.angDiff(this.h, face), -dt * 1.5, dt * 1.5);
        this.x -= Math.sin(this.h) * 0.35 * dt; this.z -= Math.cos(this.h) * 0.35 * dt;
        this.speed = 0.35;
        this.collide();
      } else this.h += U.clamp(U.angDiff(this.h, face), -dt, dt) * 0.3;
      this.moanT = (this.moanT || U.rand(3, 6)) - dt;
      if (this.moanT <= 0) { this.moanT = U.rand(4, 8); if (d < 30) MC.dialog.say(this, U.pick(['Help...', 'Somebody... please...', 'Ahh... it hurts...', 'Why\'d you do that, man...', 'I can\'t feel my legs...', '*groans*']), 2); }
      this.sync();
      c.animate(dt, this.speed, aim, 0);
    }
    los(tx, tz, d) {
      const dx = (tx - this.x) / d, dz = (tz - this.z) / d;
      const hit = M.rayCols(this.x, this.y + 1.5, this.z, dx, 0, dz, d - 0.5);
      return !hit;
    }
    shoot(tx, tz, d, accMul) {
      const pl = MC.player;
      const W = MC.weapons.DEFS[this.armed] || MC.weapons.DEFS.pistol;
      const mx = this.x + Math.sin(this.h) * 0.6, mz = this.z + Math.cos(this.h) * 0.6, my = this.y + 1.45;
      let acc = U.clamp(0.7 - d / 45, 0.08, 0.55) * (this.cop ? 0.72 : 1) * (accMul || 1);
      const inj = this.char.injury;
      if (inj) acc *= (1 - (inj.armR || 0) * 0.5) * (1 - Math.min(0.5, (this.bleed || 0) * 0.15));
      if (pl.speed > 3) acc *= 0.7;
      if (pl.inCar) acc *= 0.75;
      if (pl.crouch) acc *= 0.55;
      if (pl.rollT > 0) acc *= 0.3;
      let hit = Math.random() < acc;
      if (hit && pl.crouch && !pl.inCar) { const ddx = pl.x - this.x, ddz = pl.z - this.z, dd = Math.hypot(ddx, ddz) || 1; if (M.rayCols(this.x, this.y + 1.4, this.z, ddx / dd, (pl.y + 0.8 - this.y - 1.4) / dd, ddz / dd, dd - 0.6)) hit = false; }
      const ty = (pl.inCar ? 1.0 : pl.y + 1.2) + (hit ? 0 : U.rand(-0.8, 1.2));
      const ex = tx + (hit ? 0 : U.rand(-1.5, 1.5)), ez = tz + (hit ? 0 : U.rand(-1.5, 1.5));
      MC.weapons.tracer(mx, my, mz, ex, ty, ez);
      MC.weapons.flash(mx, my, mz);
      this.char.kick = 0.7;
      if (Math.abs(this.x - pl.x) + Math.abs(this.z - pl.z) < 40) MC.weapons.casing(mx, my, mz, Math.cos(this.h), -Math.sin(this.h), W.pellets ? 1 : 0);
      MC.audio && MC.audio.gun(W.sound || 'pistol', this.x, this.z);
      if (hit) {
        const dmg = (W.npcDamage || 10) * (this.cop ? 0.6 : 0.85);
        if (pl.inCar && pl.inCar.isBike) pl.hurt(dmg, this);
        else if (pl.inCar) { pl.inCar.damage(dmg * 0.8); if (Math.random() < 0.3) pl.hurt(dmg * 0.6, this); }
        else pl.hurt(dmg, this);
      }
    }
  }
  PD.Ped = Ped;
  PD.loose = [];
  // dropped guns: tumble to the ground, walk over one to take its ammo
  PD.updateLoose = function (dt) {
    const pl = MC.player;
    for (let i = PD.loose.length - 1; i >= 0; i--) {
      const o = PD.loose[i], m = o.m;
      o.t += dt;
      const gy = MC.gore.groundY(m.position.x, m.position.z) + 0.03;
      if (m.position.y > gy || o.vy > 0) {
        o.vy -= 14 * dt; m.position.x += o.vx * dt; m.position.y += o.vy * dt; m.position.z += o.vz * dt; m.rotation.z += o.spin * dt;
        if (m.position.y <= gy) { m.position.y = gy; if (Math.abs(o.vy) > 2) { o.vy *= -0.3; o.vx *= 0.5; o.vz *= 0.5; o.spin *= 0.4; MC.audio && MC.audio.click && MC.audio.click(); } else { o.vy = 0; o.vx = o.vz = 0; m.rotation.set(Math.PI / 2, m.rotation.y, 0); } }
      }
      if (!pl.inCar && !pl.dead && o.t > 0.6 && Math.hypot(m.position.x - pl.x, m.position.z - pl.z) < 1.1) {
        const inv = pl.inventory[o.kind], def = MC.weapons.DEFS[o.kind];
        if (inv && def) { const got = !inv.owned; inv.owned = true; inv.reserve += def.mag || 10; MC.hud.toast(got ? `Picked up ${def.name}` : `+${def.mag} ${def.name} ammo`, 1200); MC.audio && MC.audio.reload && MC.audio.reload(); }
        MC.scene.remove(m); PD.loose.splice(i, 1); continue;
      }
      if (o.t > 90) { MC.scene.remove(m); PD.loose.splice(i, 1); }
    }
  };

  PD.spawnDriver = function (car) {
    const p = new Ped({ role: car.type === 'police' ? 'cop' : 'driver', state: 'walk' });
    p.inCar = car;
    p.char.group.visible = false;
    p.x = car.x; p.z = car.z;
    return p;
  };

  // ------------------------------------------------------------------ manager
  PD.manage = function (dt, px, pz, camFx, camFz, maxPeds) {
    let walkers = 0, dead = 0;
    for (let k = PD.list.length - 1; k >= 0; k--) {
      const p = PD.list[k];
      if (p.inCar) { if (p.inCar.removed) p.despawn(); continue; }
      if (p.keep) continue;
      const d = Math.hypot(p.x - px, p.z - pz);
      if (p.dead) {
        dead++;
        if (d > 130 || (p.deadT > 120 && d > 30)) p.despawn();
        continue;
      }
      if (p.home) { if (d > (p.crewHome ? 150 : 110)) p.despawn(); continue; }
      if (p.role === 'cop' && MC.game.wanted > 0 && d < 260) continue;
      if (d > 170 || (p.wantRespawn && d > 35)) { p.despawn(); continue; }
      walkers++;
    }
    // trim corpses
    if (dead > 26) {
      const corpses = PD.list.filter((p) => p.dead).sort((a, b) => b.deadT - a.deadT);
      for (let k = 0; k < dead - 26; k++) corpses[k].despawn();
    }
    let tries = 5;
    while (walkers < maxPeds && tries-- > 0) {
      const id = Math.floor(Math.random() * M.pnodes.length);
      const n = M.pnodes[id];
      const d = Math.hypot(n.x - px, n.z - pz);
      if (d < 35 || d > 140) continue;
      const vis = ((n.x - px) * camFx + (n.z - pz) * camFz) / d;
      if (vis > 0.6 && d < 70) continue;
      const blk = M.blockAt(n.x, n.z);
      const dist = blk ? M.district(blk.i, blk.j) : '';
      const gangy = dist === 'eastside' || dist === 'westside';
      const druggy = gangy || dist === 'rivertown' || dist === 'corktown' || dist === 'mexicantown';
      const role = gangy && U.chance(0.1) ? 'gang' : druggy && U.chance(0.16) ? 'addict' : 'walker';
      const p = new Ped({ role, x: n.x + U.rand(-1, 1), z: n.z + U.rand(-1, 1) });
      p.target = id; p.pickNext();
      if (role === 'addict' && U.chance(0.06)) p.undercover = true;
      walkers++;
    }
    // shopkeepers / residents
    for (const s of MC.city.shops) {
      if (s.ped) continue;
      const d = Math.hypot(s.x - px, s.z - pz);
      if (d < 70 && (d > 8 || MC.city.interiorAt(px, pz))) {
        const p = new Ped({ role: s.role, state: 'idle', home: s, x: s.x, z: s.z, h: s.h, cop: s.cop, armed: s.armed || (s.cop ? 'pistol' : null) });
        if (s.armed) { p.brave = true; if (s.role === 'guard') p.char.setWeapon(MC.makeGunMesh(s.armed)); }
        p.site = s.site || null;
        p.shop = s; s.ped = p;
      }
    }
  };
  PD.alertAll = function (x, z, r) {
    for (const p of PD.list) if (!p.dead && !p.inCar && Math.hypot(p.x - x, p.z - z) < r) p.panic(x, z);
  };
  void tmpV;
})();

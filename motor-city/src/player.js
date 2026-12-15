'use strict';
// Player: third-person on-foot controller, vehicle driving, camera, weapons & inventory.
(function () {
  const U = MC.U, M = MC.map, I = MC.input;
  const P = (MC.player = {
    isPlayer: true, x: 0, y: 0.15, z: 0, h: 0, vy: 0, kx: 0, kz: 0, speed: 0,
    camYaw: 0, camPitch: -0.12, hp: 100, armor: 0, cash: 600, dead: false, inCar: null,
    weapon: 'pistol', fireT: 0, reloadT: 0, aiming: false, lastShot: -10, freeLookT: 0,
    inventory: null, items: { medkit: 3, vest: 1, snack: 2 }, camToPlayer: 0,
  });
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), camPos = new THREE.Vector3(), fwd = new THREE.Vector3();

  P.init = function (scene, camera) {
    P.camera = camera;
    P.inventory = {};
    for (const id of MC.weapons.ORDER) {
      const d = MC.weapons.DEFS[id];
      P.inventory[id] = { owned: d.owned !== false, mag: d.mag || 0, reserve: d.reserve || 0 };
    }
    P.spawnChar();
    const s = M.HOSPITAL_SPAWN;
    P.x = M.X(7) + 8; P.z = M.Z(11) + M.P / 2; P.y = 0.15; P.h = Math.PI; P.camYaw = Math.PI;
    void s;
  };
  // ------------------------------------------------------------------ crew: two playable leads you can switch between
  MC.CREW_BASE = {
    jerm: { female: false, skin: 0x8d5524, shirt: 0x2a2a30, top: 0x2a2a30, topStyle: 'hoodie', jacket: 0x8a1c1c, pants: 0x24324d, hair: 0x0f0f10, hairStyle: 'lineup', facial: 'beard', eyes: 0x2a1a0e, shoes: 0xf2f2f2, sole: 0xffffff, stripe: 0xc1121f, chain: true, watch: true, stud: true, earring: false, shoeStyle: 'sneaker', hat: null, glasses: null, shorts: false, backpack: null, muscle: 0.4, scale: 1.02 },
    laisha: { female: true, skin: 0x6b4226, shirt: 0x6a2c91, top: 0x6a2c91, topStyle: 'tee', print: 0xd4a017, jacket: null, pants: 0x18181b, hair: 0x120c08, hairStyle: 'highpony', facial: null, eyes: 0x3a2414, shoes: 0xf2f2f2, sole: 0xffffff, stripe: 0x9b5de5, hoops: 0xe8c050, nails: 0xff5d8f, bracelet: 0xe8c050, watch: false, chain: false, earring: false, shoeStyle: 'sneaker', hat: null, glasses: null, shorts: false, backpack: null, scale: 0.96 },
  };
  const CREW = (P.crew = { active: 'jerm', keys: ['jerm', 'laisha'], names: { jerm: 'Jerm', laisha: 'Laisha' }, full: { jerm: 'Jeremy "Jerm" Coleman', laisha: 'Ma\'laisha "Laisha" Price' }, st: {}, idle: null, swap: null, lock: null });
  const CREW_SAVE = 'motorcity.crew.v1';
  P.other = () => (CREW.active === 'jerm' ? 'laisha' : 'jerm');
  P.crewName = (k) => CREW.names[k || CREW.active];
  function freshInv() {
    const inv = {};
    for (const id of MC.weapons.ORDER) { const d = MC.weapons.DEFS[id]; inv[id] = { owned: d.owned !== false, mag: d.mag || 0, reserve: d.reserve || 0 }; }
    return inv;
  }
  P.crewSave = function () {
    try {
      CREW.st[CREW.active].weapon = P.weapon;
      const out = { active: CREW.active, st: {} };
      for (const k of CREW.keys) { const c = CREW.st[k]; out.st[k] = { weapon: c.weapon, inv: c.inventory, armor: k === CREW.active ? P.armor : c.armor }; }
      localStorage.setItem(CREW_SAVE, JSON.stringify(out));
    } catch (e) { /* ignore */ }
  };
  // called once the city, story places and life save are ready
  P.crewInit = function () {
    let sv = null; try { sv = JSON.parse(localStorage.getItem(CREW_SAVE) || 'null'); } catch (e) { /* ignore */ }
    const home = MC.story.place ? MC.story.place('laishaHome') : null;
    for (const k of CREW.keys) {
      const d = sv && sv.st && sv.st[k];
      const inv = freshInv();
      if (d && d.inv) for (const id in inv) if (d.inv[id]) Object.assign(inv[id], d.inv[id]);
      CREW.st[k] = { key: k, inventory: inv, weapon: (d && d.weapon) || 'pistol', hp: 100, armor: (d && d.armor) || 0, x: P.x, z: P.z, y: P.y, h: P.h };
    }
    // Jerm's carried-over guns from older saves live in P.inventory
    for (const id in P.inventory) if (P.inventory[id].owned && !(sv && sv.st)) Object.assign(CREW.st.jerm.inventory[id], P.inventory[id]);
    if (home) { const L2 = CREW.st.laisha; L2.x = home.x; L2.z = home.z; L2.y = M.groundH(home.x, home.z); L2.h = Math.PI; }
    const act = sv && CREW.keys.includes(sv.active) ? sv.active : 'jerm';
    CREW.active = act;
    if (act === 'laisha') { const L2 = CREW.st.laisha, J = CREW.st.jerm; J.x = P.x; J.z = P.z; J.y = P.y; J.h = P.h; P.x = L2.x; P.z = L2.z; P.y = L2.y; P.h = L2.h; P.camYaw = P.h; }
    P.inventory = CREW.st[act].inventory;
    P.weapon = P.inventory[CREW.st[act].weapon] && P.inventory[CREW.st[act].weapon].owned ? CREW.st[act].weapon : 'pistol';
    P.armor = CREW.st[act].armor;
    P.spawnChar();
    spawnIdle();
    MC.hud.crew && MC.hud.crew();
  };
  function spawnIdle() {
    if (CREW.idle) CREW.idle.dispose();
    const k = P.other(), st = CREW.st[k];
    const c = new MC.Char(Object.assign({}, MC.life.outfitFor(k)));
    c.group.position.set(st.x, st.y, st.z); c.group.rotation.y = st.h;
    c.crewKey = k;
    MC.scene.add(c.group);
    CREW.idle = c;
  }
  P.idleChar = () => CREW.idle;
  // move the inactive lead somewhere (missions stage them)
  P.placeOther = function (x, z, h, pose) {
    const k = P.other(), st = CREW.st[k];
    st.x = x; st.z = z; st.y = M.groundH(x, z); st.h = h || 0;
    if (CREW.idle) { CREW.idle.group.position.set(x, st.y, z); CREW.idle.group.rotation.y = st.h; CREW.idle.pose = pose || 0; }
  };
  P.canSwap = function (silent) {
    const why = (m) => { if (!silent) MC.hud.toast(m, 1400); return false; };
    if (CREW.swap) return false;
    if (P.dead) return why('Can\'t switch right now');
    if (CREW.lock) return why(CREW.lock);
    if (MC.story.swapLock && MC.story.swapLock()) return why(MC.story.swapLock());
    if (MC.story.captive && MC.story.captive() === P.other()) return why(`${CREW.names[P.other()]}'s been taken — go get her back`);
    if (MC.story.cutscene) return false;
    if (P.inCar) return why('Get out of the car to switch characters');
    if (P.busy || (MC.life && MC.life.busy && MC.life.busy() && !MC.story.duoActive())) return why('Finish what you\'re doing first');
    if (MC.story.soloActive && MC.story.soloActive()) return why('Finish this mission first');
    if (MC.game.stars > 0 && !MC.story.duoActive()) return why('Lose the cops before switching');
    return true;
  };
  P.swapTo = function (key, instant) {
    key = key || P.other();
    if (key === CREW.active || !P.canSwap()) return false;
    const from = { x: P.x, z: P.z }, st = CREW.st[key];
    const far = Math.hypot(st.x - P.x, st.z - P.z) > 40 && !instant;
    CREW.swap = { t: 0, key, from, to: { x: st.x, z: st.z }, dur: far ? 2.3 : 0.7, far, done: false, cam0: P.camera.position.clone() };
    P.aiming = false; P.crouch = false;
    MC.audio && MC.audio.click();
    document.body.classList.add('swapping');
    return true;
  };
  // story hands control to a lead right away (mission start / kidnapping)
  P.forceActive = function (key, announce) {
    if (key === CREW.active) return;
    if (CREW.swap) { CREW.swap = null; document.body.classList.remove('swapping', 'swapBlur'); }
    if (P.inCar) P.exitCar(true);
    finishSwap(key, !announce);
  };
  function finishSwap(key, quiet) {
    const old = CREW.active, ost = CREW.st[old];
    ost.x = P.x; ost.z = P.z; ost.y = P.y; ost.h = P.h; ost.hp = P.hp; ost.armor = P.armor; ost.weapon = P.weapon;
    const st = CREW.st[key];
    // the current body stays in the world as the idle character, the idle one becomes the player
    const prevChar = P.char, idle = CREW.idle;
    prevChar.setWeapon(null); prevChar.crouchTarget = 0; prevChar.airborne = false; prevChar.moveRel = 0;
    CREW.idle = prevChar; prevChar.crewKey = old; prevChar.pose = 0;
    P.char = idle;
    CREW.active = key;
    P.x = st.x; P.z = st.z; P.y = st.y; P.h = st.h; P.camYaw = st.h; P.camPitch = -0.12; P.hp = Math.max(40, st.hp); P.armor = st.armor;
    P.vy = 0; P.kx = 0; P.kz = 0; P.speed = 0;
    P.inventory = st.inventory;
    P.weapon = P.inventory[st.weapon] && P.inventory[st.weapon].owned ? st.weapon : 'pistol';
    P.equip(P.weapon, true);
    P.char.group.visible = true;
    if (!quiet) MC.hud.big(CREW.names[key].toUpperCase(), CREW.full[key], 1500);
    MC.hud.crew && MC.hud.crew();
    MC.story.event('swap', key);
    P.crewSave();
  }
  function swapUpdate(dt) {
    const sw = CREW.swap, cam = P.camera;
    sw.t += dt;
    const f = Math.min(1, sw.t / sw.dur);
    const ease = (x) => x * x * (3 - 2 * x);
    let cx, cy, cz, lx, ly, lz;
    if (sw.far) {
      // rise up from the old lead, fly across the city, drop down behind the new one
      const H = 70;
      if (f < 0.33) { const e = ease(f / 0.33); cx = U.lerp(sw.cam0.x, sw.from.x, e * 0.6); cz = U.lerp(sw.cam0.z, sw.from.z, e * 0.6); cy = U.lerp(sw.cam0.y, H, e); lx = sw.from.x; ly = 0; lz = sw.from.z + 0.01; }
      else if (f < 0.66) { const e = ease((f - 0.33) / 0.33); cx = U.lerp(sw.from.x, sw.to.x, e); cz = U.lerp(sw.from.z, sw.to.z, e); cy = H + Math.sin(e * Math.PI) * 25; lx = cx; ly = 0; lz = cz + 0.01; }
      else {
        if (!sw.done) { sw.done = true; finishSwap(sw.key); }
        const e = ease((f - 0.66) / 0.34), bx = P.x - Math.sin(P.h) * 3.9, bz = P.z - Math.cos(P.h) * 3.9;
        cx = U.lerp(sw.to.x, bx, e); cz = U.lerp(sw.to.z, bz, e); cy = U.lerp(H, P.y + 2.1, e); lx = P.x; ly = U.lerp(0, P.y + 1.5, e); lz = P.z;
      }
      cam.position.set(cx, cy, cz); cam.lookAt(lx, ly, lz);
      document.body.classList.toggle('swapBlur', f > 0.2 && f < 0.8);
    } else if (!sw.done && f > 0.45) { sw.done = true; finishSwap(sw.key); }
    if (f >= 1) { if (!sw.done) finishSwap(sw.key); CREW.swap = null; document.body.classList.remove('swapping', 'swapBlur'); }
    return sw.far;
  }
  function idleUpdate(dt) {
    const c = CREW.idle;
    if (!c) return;
    const far = Math.abs(c.group.position.x - P.x) + Math.abs(c.group.position.z - P.z) > 160;
    c.group.visible = !far && !(MC.story.cutscene && MC.story.castHas && MC.story.castHas(c.crewKey));
    if (c.group.visible) c.animate(dt, 0, c.pose || 0, 0);
  }
  P.spawnChar = function () {
    if (P.char) P.char.dispose();
    P.char = new MC.Char(Object.assign({}, MC.life && MC.life.outfitFor ? MC.life.outfitFor(CREW.active) : MC.CREW_BASE[CREW.active]));
    MC.scene.add(P.char.group);
    P.equip(P.weapon, true);
  };
  P.equip = function (id, silent) {
    if (!P.inventory[id] || !P.inventory[id].owned) return;
    P.weapon = id; P.reloadT = 0;
    const d = MC.weapons.DEFS[id];
    P.char.setWeapon(d.mesh ? MC.makeGunMesh(d.mesh) : null);
    if (!silent) MC.hud.toast(d.name, 900);
    MC.audio && MC.audio.click();
  };
  P.def = () => MC.weapons.DEFS[P.weapon];
  // touch aim assist: pull the crosshair toward the nearest threat inside a small cone
  P.aimAssist = function () {
    const f = P.camFwd; if (!f) return;
    let best = null, bs = 0.975;
    for (const q of MC.peds.list) {
      if (q.dead || q.inCar || q.removed) continue;
      const tx = q.x - P.camera.position.x, ty = q.y + 1.25 - P.camera.position.y, tz = q.z - P.camera.position.z, d = Math.hypot(tx, ty, tz);
      if (d > 50 || d < 1) continue;
      const dot = (tx * f.x + ty * f.y + tz * f.z) / d;
      const threat = q.state === 'fight' || q.cop || q.gang ? 0.01 : 0;
      if (dot + threat > bs && q.los(P.x, P.z, Math.hypot(q.x - P.x, q.z - P.z))) { bs = dot + threat; best = { q, tx, ty, tz, d }; }
    }
    if (!best) return;
    const yaw = Math.atan2(best.tx, best.tz), pitch = Math.asin(U.clamp(best.ty / best.d, -1, 1));
    P.camYaw += U.angDiff(P.camYaw, yaw) * 0.6;
    P.camPitch += (pitch - P.camPitch) * 0.6;
    const cp = Math.cos(P.camPitch); P.camFwd.set(Math.sin(P.camYaw) * cp, Math.sin(P.camPitch), Math.cos(P.camYaw) * cp);
  };

  P.hurt = function (dmg, attacker, explosive) {
    if (P.dead || MC.game.god) return;
    if (P.armor > 0) { const a = Math.min(P.armor, dmg * 0.65); P.armor -= a; dmg -= a; }
    P.hp -= dmg;
    MC.hud.damage(Math.min(1, dmg / 30));
    if (!P.inCar && attacker && attacker.x !== undefined) P.char.flinch(Math.random() < 0.2 ? 'head' : 'torso', P.x - attacker.x, P.z - attacker.z, dmg * 2);
    if (!P.inCar) MC.gore.burst(P.x, P.y + 1.3, P.z, 0, 0.5, 0, Math.ceil(dmg / 3), 3, 1.2, 0);
    if (attacker && attacker.x !== undefined) MC.hud.hitFrom(attacker.x, attacker.z);
    if (P.hp <= 0) P.die(explosive);
  };
  P.die = function (explosive) {
    P.dead = true; P.hp = 0; P.deadT = 0;
    if (P.inCar) P.exitCar(true);
    P.char.die(Math.sin(P.h), Math.cos(P.h), 1);
    if (explosive) P.char.explodeAll(0, 0, 8);
    MC.hud.dead(true);
    MC.audio && MC.audio.scream(P.x, P.z);
  };
  P.respawn = function () {
    const s = M.HOSPITAL_SPAWN;
    if (CREW.st[CREW.active]) CREW.st[CREW.active].hp = 100;
    P.dead = false; P.hp = 100; P.armor = 0; P.x = s.x; P.z = s.z; P.y = 0.15; P.vy = 0; P.h = 0; P.camYaw = 0;
    P.cash = Math.max(0, P.cash - 100);
    P.spawnChar();
    MC.game.clearWanted();
    MC.hud.dead(false);
    MC.hud.toast('Receiving Hospital  —  $100 medical bill', 2500);
  };

  // ------------------------------------------------------------------ cars
  P.nearestCar = function () {
    let best = null, bd = 1e9;
    for (const c of MC.veh.cars) {
      if (c.wrecked) continue;
      const d = Math.hypot(c.x - P.x, c.z - P.z) - c.L / 2;
      if (d < 2.2 && d < bd) { bd = d; best = c; }
    }
    return best;
  };
  P.enterCar = function (c) {
    if (c.driver) {
      const d = c.driver;
      c.ejectDriver();
      setTimeout(() => MC.dialog.say(d, MC.dialog.line('carjacked'), 2.5), 300);
      MC.audio && MC.audio.scream(d.x, d.z);
      MC.game.crime(c.type === 'police' ? 2 : 0.9, P.x, P.z);
      MC.game.stats.cars++;
    } else if (c.type === 'police') MC.game.crime(1.5, P.x, P.z);
    c.leaveRails();
    if (c.parkedSpot) { c.parkedSpot.car = null; c.parkedSpot = null; }
    c.mode = 'player'; c.isPlayerCar = true; c.sirenOn = false;
    if (!c.owned) c.stolen = true;
    MC.hud.carCard(c);
    MC.story.event('carEnter', c);
    P.inCar = c;
    P.char.group.visible = false;
    P.camYaw = c.h;
    MC.audio && MC.audio.engine(true);
  };
  P.exitCar = function (forced) {
    const c = P.inCar;
    if (!c) return;
    const sp = c.speed;
    const fx = Math.sin(c.h), fz = Math.cos(c.h), rx = -fz, rz = fx;
    let x = c.x - rx * (c.W / 2 + 0.6), z = c.z - rz * (c.W / 2 + 0.6);
    if (M.pointBlocked(x, 1, z)) { x = c.x + rx * (c.W / 2 + 0.6); z = c.z + rz * (c.W / 2 + 0.6); }
    P.x = x; P.z = z; P.h = c.h;
    c.mode = c.wrecked ? 'wreck' : 'parked'; c.isPlayerCar = false;
    P.inCar = null;
    P.char.group.visible = true;
    P.char.group.scale.setScalar(P.char.scale); P.char.group.rotation.set(0, P.h, 0);
    P.char.crouchTarget = 0;
    MC.audio && MC.audio.engine(false);
    if (!forced && sp > 9) { P.hurt(sp * 0.9); P.kx = c.vx * 0.5; P.kz = c.vz * 0.5; MC.hud.toast('Bailed out!', 900); }
  };

  // ------------------------------------------------------------------ update
  P.update = function (dt, time) {
    const cam = P.camera;
    // look
    const sens = (I.touch ? 0.0042 : 0.0024) * (P.aiming ? (P.weapon === 'sniper' ? 0.3 : 0.6) : 1) * (MC.game.settings.sens || 1);
    if (I.lookX || I.lookY) P.freeLookT = 1.6;
    P.camYaw -= I.lookX * sens;
    P.camPitch = U.clamp(P.camPitch - I.lookY * sens, -1.2, 1.0);
    P.lookMag = Math.abs(I.lookX) + Math.abs(I.lookY);
    I.lookX = 0; I.lookY = 0;
    P.freeLookT -= dt;
    if (MC.dialog.open) { I.lookX = 0; I.lookY = 0; }
    idleUpdate(dt);
    if (CREW.swap) {
      const flying = swapUpdate(dt);
      const g = P.char.group; g.position.set(P.x, P.y, P.z); g.rotation.y = P.h; P.char.airborne = false; P.char.animate(dt, 0, 0, 0);
      if (!flying) updateCamera(dt, 3.9);
      I.consume('Fire'); I.consume('KeyF'); I.consume('KeyE'); I.pressed.Space = false;
      return;
    }
    if (I.consume('KeyZ') || I.consume('Swap')) P.swapTo();
    if (P.busy && !P.dead) {
      // locked into an activity (fishing, hoops, gym…): life.js drives the pose
      const g = P.char.group; g.position.set(P.x, P.y, P.z); g.rotation.y = P.h;
      updateCamera(dt, 3.4);
      return;
    }
    if (P.dead) {
      P.deadT += dt;
      P.char.updateDead(dt, MC.gore.groundY(P.x, P.z) - 0.02);
      P.x = P.char.group.position.x; P.z = P.char.group.position.z;
      updateCamera(dt, 5);
      if (P.deadT > 4.5) P.respawn();
      return;
    }
    // weapon switching
    for (let k = 0; k < 9; k++) if (I.consume('Digit' + (k + 1))) P.equip(MC.weapons.ORDER[k]);
    if (I.wheelDelta && !MC.hud.wheelOpen) {
      const owned = MC.weapons.ORDER.filter((id) => P.inventory[id].owned);
      let k = owned.indexOf(P.weapon) + I.wheelDelta;
      k = (k + owned.length) % owned.length;
      P.equip(owned[k]);
      I.wheelDelta = 0;
    }
    I.wheelDelta = 0;
    if (I.consume('KeyH')) MC.hud.useItem('medkit');
    const wantAim = I.aim || I.aimToggle || (I.touch && I.fire && P.def().aim);
    P.aiming = !!wantAim && !P.def().melee && !MC.hud.wheelOpen;

    if (I.consume('KeyC') && !P.inCar) { P.crouch = !P.crouch; MC.hud.toast(P.crouch ? 'Crouched — harder to hit behind cover' : 'Standing', 700); }
    if (P.inCar) P.crouch = false;
    if (I.consume('KeyF')) {
      P.crouch = false;
      if (P.inCar) P.exitCar();
      else { const c = P.nearestCar(); if (c) P.enterCar(c); }
    }
    if (P.inCar) driveUpdate(dt, time);
    else { lockUpdate(dt); footUpdate(dt, time); }
    weaponUpdate(dt, time);
    if (I.consume('KeyE')) { if (MC.life && MC.life.use()) { /* handled */ } else if (!P.inCar) MC.game.interact(); else if (MC.svc.autoPrompt()) MC.svc.autoMenu(); }
  };

  function moveInput() {
    let mx = 0, my = 0;
    if (I.down('KeyW') || I.down('ArrowUp')) my += 1;
    if (I.down('KeyS') || I.down('ArrowDown')) my -= 1;
    if (I.down('KeyA') || I.down('ArrowLeft')) mx -= 1;
    if (I.down('KeyD') || I.down('ArrowRight')) mx += 1;
    if (I.joy.active) { mx = I.joy.x; my = -I.joy.y; }
    const l = Math.hypot(mx, my);
    if (l > 1) { mx /= l; my /= l; }
    return { mx, my, l: Math.min(1, l) };
  }

  function footUpdate(dt) {
    const { mx, my, l } = moveInput();
    const sprint = (I.down('ShiftLeft') || I.down('ShiftRight') || I.sprintToggle || (I.touch && l > 0.95)) && !P.aiming && !P.crouch && (!MC.life || MC.life.canSprint());
    let spd = (sprint ? 7.2 + (MC.life ? MC.life.stat('stamina') * 0.012 : 0) : 4.3) * (P.aiming ? 0.6 : 1) * (P.crouch ? 0.5 : 1) * l;
    // combat roll: jump while aiming (or C+jump) dives in the move direction
    if ((P.aiming || P.crouch) && I.pressed.Space && P.y <= M.groundH(P.x, P.z) + 0.05 && !(P.rollT > 0)) {
      I.pressed.Space = false; P.rollT = 0.55;
      const a = l > 0.1 ? Math.atan2(Math.sin(P.camYaw) * my - Math.cos(P.camYaw) * mx * -1 * -1, Math.cos(P.camYaw) * my + Math.sin(P.camYaw) * mx * -1 * -1) : P.h;
      const fx0 = Math.sin(P.camYaw), fz0 = Math.cos(P.camYaw), rx0 = -fz0, rz0 = fx0;
      const vx0 = fx0 * my + rx0 * mx, vz0 = fz0 * my + rz0 * mx;
      P.rollDir = l > 0.1 ? Math.atan2(vx0, vz0) : P.h; void a;
      MC.audio && MC.audio.punch(P.x, P.z, false);
    }
    if (P.rollT > 0) { P.rollT -= dt; P.kx = Math.sin(P.rollDir) * 7; P.kz = Math.cos(P.rollDir) * 7; spd *= 0.2; }
    const fx = Math.sin(P.camYaw), fz = Math.cos(P.camYaw), rx = -fz, rz = fx;
    let vx = (fx * my + rx * mx) * spd, vz = (fz * my + rz * mx) * spd;
    const facingAim = P.aiming || time() - P.lastShot < 0.6;
    if (facingAim) P.h += U.angDiff(P.h, P.camYaw) * Math.min(1, 0.6 + 0 * dt) ;
    else if (l > 0.1) P.h += U.clamp(U.angDiff(P.h, Math.atan2(vx, vz)), -dt * 12, dt * 12);
    // knockback
    vx += P.kx; vz += P.kz;
    P.kx *= Math.max(0, 1 - dt * 5); P.kz *= Math.max(0, 1 - dt * 5);
    P.x += vx * dt; P.z += vz * dt;
    // jump / gravity
    const inside = MC.city.interiorAt(P.x, P.z);
    const gy = inside && !inside.outdoor ? 0.17 : M.groundH(P.x, P.z);
    if (P.y <= gy + 0.02 && I.consume('Space')) P.vy = 5.6;
    I.pressed.Space = false;
    P.vy -= 16 * dt;
    P.y += P.vy * dt;
    if (P.y < gy) { P.y = U.lerp(P.y, gy, 0.5); if (P.y < gy - 0.2) P.y = gy; P.vy = 0; if (Math.abs(P.y - gy) < 0.01) P.y = gy; }
    // static collision
    const r = M.pushOut(P.x, P.z, 0.36, P.y + 0.35, P.y + 1.8);
    P.x = r.x; P.z = r.z;
    // cars as solid boxes + getting run over
    for (const c of MC.veh.cars) {
      const dx = P.x - c.x, dz = P.z - c.z;
      if (dx * dx + dz * dz > 64) continue;
      const cfx = Math.sin(c.h), cfz = Math.cos(c.h), crx = -cfz, crz = cfx;
      const lz = dx * cfx + dz * cfz, lx = dx * crx + dz * crz;
      const ex = c.W / 2 + 0.36, ez = c.L / 2 + 0.36;
      if (Math.abs(lx) < ex && Math.abs(lz) < ez && P.y < c.y + c.T.H) {
        const sp = c.speed;
        if (sp > 6 && !c.isPlayerCar) {
          P.hurt(sp * 2.2, c.driver || null);
          P.kx = c.vx * 0.9; P.kz = c.vz * 0.9; P.vy = 4;
          MC.gore.burst(P.x, P.y + 1, P.z, c.vx * 0.05, 0.8, c.vz * 0.05, 30, 5, 1, 0);
        }
        const px = ex - Math.abs(lx), pz = ez - Math.abs(lz);
        if (px < pz) { const s = Math.sign(lx) * px; P.x += crx * s; P.z += crz * s; }
        else { const s = Math.sign(lz) * pz; P.x += cfx * s; P.z += cfz * s; }
      }
    }
    P.speed = Math.hypot(vx, vz);
    const g = P.char.group;
    g.position.set(P.x, P.y, P.z);
    g.rotation.y = P.h;
    if (P.selfie) { P.h = P.camYaw + Math.PI; g.rotation.y = P.h; }
    const aimMode = P.selfie ? 6 : P.photo ? 0 : P.aiming || time() - P.lastShot < 1.5 ? P.def().aim || (P.def().melee ? 0 : 1) : 0;
    P.char.crouchTarget = P.crouch || P.rollT > 0 ? 1 : 0;
    P.char.airborne = P.y > gy + 0.25 && P.vy !== 0;
    P.char.moveRel = P.speed > 0.3 ? U.angDiff(P.h, Math.atan2(vx - P.kx, vz - P.kz)) : 0;
    P.char.animate(dt, P.speed, aimMode, P.camPitch);
    if (P.rollT > 0) { g.rotation.x = (1 - P.rollT / 0.55) * Math.PI * 2; g.rotation.y = P.rollDir; } else g.rotation.x = 0;
    if (P.char.weaponMesh) P.char.weaponMesh.visible = !P.photo;
    if (P.def().melee && P.meleeT > 0) { P.char.parts.armR.rotation.x = -1.6 + P.meleeT * 3; }
    updateCamera(dt, P.aiming ? (P.weapon === 'sniper' ? 1.2 : 2.1) : 3.9);
  }
  const time = () => MC.game.time;

  function driveUpdate(dt) {
    const c = P.inCar;
    let throttle = 0, steer = 0;
    if (I.down('KeyW') || I.down('ArrowUp')) throttle += 1;
    if (I.down('KeyS') || I.down('ArrowDown')) throttle -= 1;
    if (I.down('KeyA') || I.down('ArrowLeft')) steer += 1;
    if (I.down('KeyD') || I.down('ArrowRight')) steer -= 1;
    if (I.joy.active) { throttle = U.clamp(-I.joy.y * 1.4, -1, 1); steer = U.clamp(-I.joy.x * 1.3, -1, 1); }
    // simple touch pedals + steer arrows (eased so taps don't jerk the wheel)
    if (I.touch) {
      if (I.gas) throttle = 1; if (I.rev) throttle = I.gas ? 0 : -1;
      const ts = (I.steerL ? 1 : 0) - (I.steerR ? 1 : 0);
      if (ts || !I.joy.active) { P.tSteer = (P.tSteer || 0) + U.clamp(ts - (P.tSteer || 0), -dt * 4.5, dt * 4.5); if (ts || Math.abs(P.tSteer) > 0.01) steer = P.tSteer; }
    }
    const hb = I.down('Space');
    c.physics(dt, throttle, steer, hb);
    if (I.consume('KeyG') && c.type === 'police') { c.sirenOn = !c.sirenOn; }
    P.x = c.x; P.z = c.z; P.y = c.y; P.h = c.h;
    P.speed = c.speed;
    // run over pedestrians
    const sp = c.speed;
    if (sp > 2.5) for (const p of MC.peds.list) {
      if (p.inCar || p.removed) continue;
      const dx = p.x - c.x, dz = p.z - c.z;
      if (dx * dx + dz * dz > 16) continue;
      const cfx = Math.sin(c.h), cfz = Math.cos(c.h);
      const lz = dx * cfx + dz * cfz, lx = dx * -cfz + dz * cfx;
      if (Math.abs(lx) < c.W / 2 + 0.3 && Math.abs(lz) < c.L / 2 + 0.3) runOver(c, p, sp);
    }
    if (!P.camFreeT) P.camFreeT = 0;
    if (P.freeLookT <= 0) {
      const target = Math.abs(c.v) > 1 && c.v < -1 ? c.h + Math.PI : c.h;
      P.camYaw += U.angDiff(P.camYaw, target) * Math.min(1, dt * 3);
      P.camPitch += (-0.18 - P.camPitch) * Math.min(1, dt * 2);
    }
    updateCamera(dt, c.type === 'bus' ? 13 : c.isBike ? 4.8 : 7.2, true);
    MC.audio && MC.audio.engineSpeed(Math.abs(c.v) / c.T.maxV, throttle);
  }
  function runOver(c, p, sp) {
    const nx = c.vx / sp, nz = c.vz / sp;
    if (p.dead) {
      if (sp > 8 && !p.char.air) {
        p.char.launch(nx * sp * 0.4, 2, nz * sp * 0.4);
        if (Math.random() < 0.3) p.char.detach(U.pick(['armL', 'armR', 'legL', 'legR', 'head']), nx * sp * 0.6, 4, nz * sp * 0.6, Math.random() < 0.3);
        MC.gore.burst(p.x, 0.5, p.z, nx, 0.5, nz, 30, 5, 1.4, 0);
        MC.gore.decal(p.x, p.z, 1.5);
      }
      return;
    }
    if (sp < 5) { p.x += nx * 0.4; p.z += nz * 0.4; p.panic(c.x, c.z, 6); return; }
    p.kill(nx, nz, sp * 0.4, 'torso', false, P);
    p.char.launch(nx * sp * 0.85, 3 + sp * 0.32, nz * sp * 0.85);
    MC.gore.burst(p.x, 1, p.z, nx, 0.6, nz, 50 + sp * 2, 3 + sp * 0.3, 1.5, 0);
    MC.gore.decal(p.x, p.z, 1.6);
    if (sp > 14) {
      const n = Math.floor((sp - 12) / 5) + 1;
      for (let k = 0; k < n; k++) p.char.detach(U.pick(['armL', 'armR', 'legL', 'legR', 'head']), nx * sp * U.rand(0.6, 1.1) + U.rand(-3, 3), U.rand(3, 9), nz * sp * U.rand(0.6, 1.1) + U.rand(-3, 3), Math.random() < 0.25);
    }
    if (sp > 30) p.char.explodeAll(nx, nz, sp * 0.5);
    c.damage(sp * 0.15);
    MC.audio && MC.audio.splat(p.x, p.z, true);
    MC.weapons.shake(0.25);
  }

  function updateCamera(dt, dist, driving) {
    const cam = P.camera;
    if (P.selfie && !driving && !P.dead) {
      // phone held out in front: camera ~0.9 m ahead of the face, looking back at the player
      const fx = Math.sin(P.h), fz = Math.cos(P.h), up = 1.55 + U.clamp(P.camPitch, -0.5, 0.6) * 0.5;
      camPos.set(P.x + fx * 1.2 + Math.cos(P.h) * 0.3, P.y + up + 0.1, P.z + fz * 1.2 - Math.sin(P.h) * 0.3);
      cam.position.copy(camPos);
      tmp2.set(P.x - fx * 2.5, P.y + 1.45 - U.clamp(P.camPitch, -0.5, 0.6) * 0.6, P.z - fz * 2.5);
      cam.lookAt(tmp2);
      if (Math.abs(cam.fov - 72) > 0.1) { cam.fov = 72; cam.updateProjectionMatrix(); }
      fwd.set(-fx, 0, -fz); P.camFwd = fwd; P.camToPlayer = 0.9;
      return;
    }
    const yaw = P.camYaw, pitch = P.camPitch;
    fwd.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    const rx = -Math.cos(yaw), rz = Math.sin(yaw);
    // over-the-shoulder: slides right and tightens in smoothly when aiming
    P.shS = U.lerp(P.shS === undefined ? 0.5 : P.shS, driving ? 0 : P.aiming ? 0.72 : 0.48, Math.min(1, dt * 9));
    const shoulder = P.shS;
    const pivot = tmp.set(P.x, P.y + (driving ? 1.9 : 1.6 + (P.aiming ? 0.04 : 0)), P.z);
    if (!driving) { pivot.x += rx * shoulder; pivot.z += rz * shoulder; }
    P.camDist = U.lerp(P.camDist || dist, dist, Math.min(1, dt * 8));
    let d = P.camDist;
    // collision march
    const steps = Math.ceil(d / 0.2);
    for (let s = 1; s <= steps; s++) {
      const t = (s / steps) * d;
      const x = pivot.x - fwd.x * t, y = pivot.y - fwd.y * t, z = pivot.z - fwd.z * t;
      if (M.pointBlocked(x, y, z) || y < 0.25) { d = Math.max(0.3, t - 0.25); break; }
    }
    camPos.set(pivot.x - fwd.x * d, pivot.y - fwd.y * d + (driving ? 0.6 : 0.1), pivot.z - fwd.z * d);
    const sh = MC.weapons.getShake();
    if (sh > 0) { camPos.x += (Math.random() - 0.5) * sh * 0.3; camPos.y += (Math.random() - 0.5) * sh * 0.3; camPos.z += (Math.random() - 0.5) * sh * 0.3; }
    cam.position.copy(camPos);
    tmp2.copy(camPos).add(fwd);
    cam.lookAt(tmp2);
    const fov = P.aiming ? (P.weapon === 'sniper' ? 16 : 52) : driving ? 70 : 65;
    if (Math.abs(cam.fov - fov) > 0.1) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 12); cam.updateProjectionMatrix(); }
    P.camToPlayer = Math.max(0, d - 0.3);
    P.camFwd = fwd;
  }

  // ------------------------------------------------------------------ weapons
  const xh = document.getElementById('xhair');
  // ---- target lock (aim snaps onto the nearest person in front; move the stick/mouse hard to free-aim)
  function findLock() {
    const f = P.camFwd || fwd, cp = P.camera.position;
    let best = null, bs = 1e9;
    for (const q of MC.peds.list) {
      if (q.dead || q.inCar || q.removed || !q.char.group.visible) continue;
      const dx = q.x - P.x, dz = q.z - P.z, d = Math.hypot(dx, dz);
      if (d > 50 || d < 0.8) continue;
      const tx = q.x - cp.x, ty = q.y + 1.2 - cp.y, tz = q.z - cp.z, td = Math.hypot(tx, ty, tz);
      const dot = (tx * f.x + ty * f.y + tz * f.z) / td;
      if (dot < 0.86) continue;
      if (!q.los(P.x, P.z, d)) continue;
      const hostile = q.state === 'fight' || (q.state === 'downed' && q.shootDown) || q.storyEnemy;
      const score = (1 - dot) * 40 + d * 0.04 - (hostile ? 1.2 : 0) + (q.state === 'downed' ? 0.6 : 0);
      if (score < bs) { bs = score; best = q; }
    }
    return best;
  }
  function lockUpdate(dt) {
    const was = P._wasAim; P._wasAim = P.aiming;
    const def = P.def();
    if (!P.aiming || def.melee || def.zoom || def.throwable || MC.game.settings.lockon === 0) { P.lock = null; return; }
    if (!was) { P.lock = findLock(); P.lockBreak = 0; }
    const q = P.lock;
    if (!q) return;
    if (q.dead || q.removed || q.inCar || Math.hypot(q.x - P.x, q.z - P.z) > 60) { P.lock = null; return; }
    P.lockBreak = Math.max(0, (P.lockBreak || 0) + (P.lookMag || 0) - dt * 40);
    if (P.lockBreak > (I.touch ? 110 : 70)) { P.lock = null; return; }
    const cp = P.camera.position, ty = q.y + (q.state === 'downed' ? 0.6 : 1.28);
    const dx = q.x - cp.x, dy = ty - cp.y, dz = q.z - cp.z, d = Math.hypot(dx, dy, dz);
    const k = Math.min(1, dt * 12);
    P.camYaw += U.angDiff(P.camYaw, Math.atan2(dx, dz)) * k;
    P.camPitch += (Math.asin(U.clamp(dy / d, -1, 1)) - P.camPitch) * k;
  }
  function weaponUpdate(dt, t) {
    const def = P.def(), inv = P.inventory[P.weapon];
    P.fireT -= dt;
    if (P.recoilPend > 1e-4) {
      const f = Math.min(1, dt * 28), take = P.recoilPend * f, ty = (P.recoilYaw || 0) * f;
      P.recoilPend -= take; P.recoilYaw -= ty; P.camPitch += take; P.camYaw += ty; P.recoilDebt = (P.recoilDebt || 0) + take * 0.6;
    } else if (P.recoilDebt > 1e-4 && t - P.lastShot > 0.12) { const back = P.recoilDebt * Math.min(1, dt * 7); P.recoilDebt -= back; P.camPitch -= back; }
    P.bloom = Math.max(0, (P.bloom || 0) - dt * (P.aiming ? 3.2 : 2.2));
    // crosshair opens up with the real spread (moving, hip fire, bloom); turns red over a person
    if (xh && !def.melee) {
      const mv = P.speed > 4 ? 1.9 : P.speed > 1 ? 1.35 : 1;
      const sp = (def.spread || 0) * (P.aiming ? 0.45 : 1) * mv * (P.crouch ? 0.7 : 1) * (1 + P.bloom) * (P.lock ? 0.7 : 1);
      P.retT = (P.retT || 0) - dt;
      if (P.retT <= 0 && P.camFwd && !P.inCar) {
        P.retT = 0.08;
        const h = MC.weapons.raycast(P.camera.position, P.camFwd, def.range || 100, { minT: P.camToPlayer, noProps: true });
        const on = h.type === 'char' && !h.ped.dead;
        xh.classList.toggle('enemy', on);
        xh.classList.toggle('lock', !!P.lock);
      }
      const px = Math.round(22 + Math.min(120, sp * innerHeight / (2 * Math.tan(P.camera.fov * Math.PI / 360))) * 2);
      if (px !== xh._px) { xh._px = px; xh.style.width = xh.style.height = px + 'px'; }
    }
    if (P.meleeT > 0) P.meleeT -= dt;
    if (P.reloadT > 0) {
      P.reloadT -= dt;
      if (P.reloadT <= 0) {
        const need = def.mag - inv.mag, take = Math.min(need, inv.reserve);
        inv.mag += take; inv.reserve -= take;
      }
      return;
    }
    if (I.consume('KeyR') && def.mag && inv.mag < def.mag && inv.reserve > 0) { startReload(def); return; }
    if (MC.hud.wheelOpen || MC.hud.modalOpen() || MC.dialog.open) { I.pressed.Fire = false; return; }
    if (P.photo) { if (I.consume('Fire')) MC.phone.snapNow(); return; }
    const pressed = I.consume('Fire');
    const want = def.auto ? I.fire : pressed;
    if (!want || P.fireT > 0) return;
    if (P.inCar && !(P.weapon === 'pistol' || P.weapon === 'smg')) return;
    if (I.touch && !def.melee && MC.game.settings.assist !== 0) P.aimAssist();
    if (def.melee) {
      P.fireT = def.rate; P.meleeT = 0.25; P.lastShot = t;
      if (MC.weapons.melee(P, def) && MC.life) MC.life.onMelee();
      return;
    }
    if (def.mag && inv.mag <= 0) {
      if (inv.reserve > 0) startReload(def); else { MC.audio && MC.audio.click(); P.fireT = 0.3; MC.hud.toast('Out of ammo', 700); }
      return;
    }
    P.fireT = def.rate; P.lastShot = t;
    inv.mag--;
    const cam = P.camera;
    const origin = tmp.copy(cam.position);
    const dir = tmp2.copy(P.camFwd || fwd);
    const muzzle = new THREE.Vector3();
    if (P.char.weaponMesh && !P.inCar) { P.char.group.updateMatrixWorld(true); P.char.weaponMesh.localToWorld(muzzle.set(0, 0.02, def.mesh === 'sniper' ? 0.95 : 0.6)); }
    else muzzle.set(P.x + Math.sin(P.h) * 0.6, P.y + 1.4, P.z + Math.cos(P.h) * 0.6);
    if (def.throwable) {
      const aim = new THREE.Vector3(dir.x, Math.max(dir.y + 0.25, 0.1), dir.z).normalize();
      MC.weapons.throwGrenade(P.x + Math.sin(P.h) * 0.4, P.y + 1.7, P.z + Math.cos(P.h) * 0.4, aim.x, aim.y, aim.z, P.aiming ? 17 : 13);
      P.char.parts.armR.rotation.x = -2.6;
      if (inv.reserve > 0) { inv.reserve--; inv.mag = 1; }
      return;
    }
    if (def.projectile) {
      const hit = MC.weapons.raycast(origin, dir, 400, { minT: P.camToPlayer, ignoreCar: P.inCar });
      const d = new THREE.Vector3().subVectors(hit.point, muzzle).normalize();
      MC.weapons.fireRocket(muzzle.x, muzzle.y, muzzle.z, d.x, d.y, d.z, P);
      MC.weapons.flash(muzzle.x, muzzle.y, muzzle.z, true);
      MC.weapons.shake(0.3);
      if (inv.reserve > 0) { startReload(def); }
      return;
    }
    const flesh = MC.weapons.fire(P, def, origin, dir, muzzle);
    if (flesh) { MC.hud.hitmarker(); MC.life && MC.life.onHit(); }
    // recoil: kick climbs over a few frames, partly settles back; consecutive shots bloom the spread
    const rc = (def.recoil || 0) * (P.aiming ? 0.85 : 1.15) * (P.crouch ? 0.7 : 1);
    P.recoilPend = (P.recoilPend || 0) + rc * 1.35;
    P.recoilYaw = (P.recoilYaw || 0) + (Math.random() - 0.38) * rc * 0.8;
    P.bloom = Math.min(2, (P.bloom || 0) + rc * 9 + (def.pellets ? 0.4 : 0));
    P.char.kick = Math.min(1.3, (P.char.kick || 0) + 0.35 + rc * 8);
    if (!def.zoom) { cam.fov -= rc * 30 + 0.6; cam.updateProjectionMatrix(); }
    if (inv.mag <= 0 && inv.reserve > 0) startReload(def);
  }
  function startReload(def) {
    P.reloadT = def.zoom ? 2.2 : def.pellets ? 1.9 : def.projectile ? 2.0 : 1.4;
    MC.audio && MC.audio.reload();
  }
})();

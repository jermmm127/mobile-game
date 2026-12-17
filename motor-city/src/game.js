'use strict';
// Game state, wanted level + police, pickups, shops, day/night, world spatial grid, main loop.
(function () {
  const U = MC.U, M = MC.map;
  const G = (MC.game = {
    running: false, time: 0, tod: 13.5, heat: 0, stars: 0, wanted: 0, lostT: 0, pickups: [], prompt: '',
    stats: { kills: 0, cops: 0, cars: 0, limbs: 0 }, settings: { sens: 1, vol: 0.7, gore: 1.5, quality: 'auto', bright: 1, post: 1 }, god: false,
  });
  try { Object.assign(G.settings, JSON.parse(localStorage.getItem('motorcity.settings') || '{}')); } catch (e) { /* ignore */ }

  // ------------------------------------------------------------------ world spatial grid (dynamic entities)
  const W = (MC.world = {});
  const CS = 12, grid = new Map();
  const res = [];
  W.rebuild = function () {
    grid.clear();
    const add = (e) => {
      const k = Math.floor(e.x / CS) * 4096 + Math.floor(e.z / CS);
      let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(e);
    };
    for (const p of MC.peds.list) if (!p.inCar && !p.removed) add(p);
    for (const c of MC.veh.cars) add(c);
    if (!MC.player.inCar) add(MC.player);
  };
  W.near = function (x, z, r) {
    res.length = 0;
    for (let cx = Math.floor((x - r) / CS); cx <= Math.floor((x + r) / CS); cx++)
      for (let cz = Math.floor((z - r) / CS); cz <= Math.floor((z + r) / CS); cz++) {
        const a = grid.get(cx * 4096 + cz);
        if (a) for (let k = 0; k < a.length; k++) res.push(a[k]);
      }
    return res;
  };

  // ------------------------------------------------------------------ crime & wanted level
  const TH = [0, 1, 3.5, 7, 11, 17];
  G.crime = function (amount, x, z, force) {
    // only counts when someone can see it
    let witnesses = 0;
    for (const p of MC.peds.list) if (!p.dead && !p.inCar && Math.abs(p.x - x) < 40 && Math.abs(p.z - z) < 40) { witnesses++; if (witnesses > 1) break; }
    if (!force && !witnesses && G.stars === 0 && amount < 1) return;
    G.heat = Math.min(20, G.heat + amount);
    const before = G.stars;
    let s = 0; for (let k = 1; k <= 5; k++) if (G.heat >= TH[k]) s = k;
    if (s > G.stars) { G.stars = s; G.lostT = 0; }
    G.wanted = G.stars;
    if (G.stars > before && before === 0) MC.hud.toast('The cops are coming!', 1500);
  };
  G.clearWanted = function () {
    G.heat = 0; G.stars = 0; G.wanted = 0; G.lostT = 0; G.lethal = false; G.wantedCar = null; G.bustT = 0;
    for (const p of MC.peds.list) if (p.cop && p.state === 'fight') { p.state = 'walk'; p.target = -1; }
    for (const c of MC.veh.cars) if (c.mode === 'chase') c.mode = 'parked';
    MC.audio && MC.audio.siren(false);
  };
  // satisfying kill feedback: red kill marker, headshot callout, a split-second of hit-stop
  G.killFx = function (ped, part, force) {
    MC.hud.killmark && MC.hud.killmark(part === 'head');
    G.hitstop = Math.max(G.hitstop || 0, part === 'head' || force > 9 ? 0.16 : 0.07);
    MC.weapons.shake(part === 'head' ? 0.2 : 0.12);
  };
  G.onKill = function (ped) {
    G.stats.kills++;
    if (ped.cop) { G.stats.cops++; G.crime(2.5, ped.x, ped.z, true); G.lethal = true; }
    else G.crime(1, ped.x, ped.z);
  };
  G.dropCash = function (x, z, amount) {
    if (!G.cashGeo) {
      G.cashGeo = new THREE.BoxGeometry(0.35, 0.08, 0.18);
      G.cashMat = new THREE.MeshBasicMaterial({ color: 0x3fbf3f });
    }
    const m = new THREE.Mesh(G.cashGeo, G.cashMat);
    m.position.set(x + U.rand(-0.4, 0.4), M.groundH(x, z) + 0.3, z + U.rand(-0.4, 0.4));
    MC.scene.add(m);
    G.pickups.push({ x: m.position.x, z: m.position.z, m, kind: 'cash', amount, t: 0 });
    if (G.pickups.length > 40) { const p = G.pickups.shift(); MC.scene.remove(p.m); }
  };
  function updatePickups(dt) {
    const pl = MC.player;
    for (let k = G.pickups.length - 1; k >= 0; k--) {
      const p = G.pickups[k];
      p.t += dt;
      p.m.rotation.y += dt * 3;
      p.m.position.y = M.groundH(p.x, p.z) + 0.35 + Math.sin(p.t * 4) * 0.08;
      const d = Math.hypot(p.x - pl.x, p.z - pl.z);
      if (!pl.dead && d < (pl.inCar ? 2.5 : 1.3)) {
        if (p.kind === 'cash') { pl.cash += p.amount; MC.hud.toast('+$' + p.amount, 800); }
        if (p.kind === 'ammo') { const w = pl.inventory[p.weapon]; w.reserve += p.amount; MC.hud.toast(`+${p.amount} ${MC.weapons.DEFS[p.weapon].name} ammo`, 900); }
        MC.audio && MC.audio.cash();
        MC.scene.remove(p.m); G.pickups.splice(k, 1);
      } else if (p.t > 120 || d > 200) { MC.scene.remove(p.m); G.pickups.splice(k, 1); }
    }
  }

  // ------------------------------------------------------------------ police
  function copSeesPlayer(pl) {
    for (const p of MC.peds.list) {
      if (!p.cop || p.dead || p.inCar) continue;
      const d = Math.hypot(p.x - pl.x, p.z - pl.z);
      if (d < 42 && p.los(pl.x, pl.z, d)) return true;
    }
    for (const c of MC.veh.cars) if (c.mode === 'chase' && Math.hypot(c.x - pl.x, c.z - pl.z) < 45) return true;
    return false;
  }
  function police(dt) {
    const pl = MC.player;
    if (G.stars === 0) return;
    // losing the cops: they track the player, or the car they were last seen in
    const seen = copSeesPlayer(pl);
    if (seen) {
      G.lostT = 0; G.knownX = pl.x; G.knownZ = pl.z;
      G.wantedCar = pl.inCar || null;
    } else {
      const trackedCar = pl.inCar && pl.inCar === G.wantedCar;
      if (trackedCar) { G.knownX = pl.x; G.knownZ = pl.z; }
      G.lostT += dt * (trackedCar ? 0.6 : pl.inCar ? 2.2 : 1);
    }
    if (G.knownX === undefined) { G.knownX = pl.x; G.knownZ = pl.z; }
    if (G.stars >= 3) G.lethal = true;
    // aiming a gun at a cop makes them shoot
    if (!G.lethal && pl.aiming && pl.camFwd) {
      for (const p of MC.peds.list) {
        if (!p.cop || p.dead || p.inCar) continue;
        const dx = p.x - pl.x, dz = p.z - pl.z, d = Math.hypot(dx, dz);
        if (d < 22 && (dx * pl.camFwd.x + dz * pl.camFwd.z) / (d * Math.hypot(pl.camFwd.x, pl.camFwd.z)) > 0.96) { G.aimCopT = (G.aimCopT || 0) + dt; if (G.aimCopT > 1) { G.lethal = true; MC.dialog.say(p, 'He\'s got a gun! Open fire!', 2.5); } }
      }
    }
    updateArrest(dt, pl);
    if (G.lostT > 9 + G.stars * 2.5) {
      G.stars--; G.heat = G.stars ? TH[G.stars] : 0; G.wanted = G.stars; G.lostT = 0;
      if (!G.stars) { G.clearWanted(); MC.hud.toast('You lost the cops', 1600); return; }
    }
    // keep cops on foot engaged
    let foot = 0, cars = 0;
    for (const p of MC.peds.list) if (p.cop && !p.dead && !p.inCar && !p.home) { foot++; const d = Math.hypot(p.x - pl.x, p.z - pl.z); if (d < 120) p.state = 'fight'; }
    for (const c of MC.veh.cars) if (c.mode === 'chase') cars++;
    G.spawnT = (G.spawnT || 0) - dt;
    if (G.spawnT <= 0) {
      G.spawnT = 5 - G.stars * 0.4;
      if (cars < Math.min(4, G.stars - 1)) spawnCopCar(pl);
      else if (foot < G.stars + 1) spawnFootCop(pl);
    }
    MC.audio && MC.audio.siren(cars > 0);
    for (const c of MC.veh.cars) if (c.mode === 'chase') chase(c, dt, pl);
  }
  // arrests: stand still near a cop (no shooting, no aiming) and you get cuffed
  function updateArrest(dt, pl) {
    if (G.lethal || pl.dead) { G.bustT = 0; return; }
    let near = null;
    for (const p of MC.peds.list) if (p.cop && !p.dead && !p.inCar && p.role === 'cop' && Math.hypot(p.x - pl.x, p.z - pl.z) < (pl.inCar ? 3.6 : 2.6)) { near = p; break; }
    const still = pl.inCar ? pl.inCar.speed < 1 : pl.speed < 1.2;
    const calm = MC.game.time - pl.lastShot > 2 && !pl.aiming;
    if (near && still && calm) {
      G.bustT = (G.bustT || 0) + dt;
      MC.hud.progress(G.bustT / 3, pl.inCar ? 'Cop is pulling you out of the car…' : 'Getting arrested… (move to resist)');
      if (!near.saidCuff) { near.saidCuff = true; MC.dialog.say(near, U.pick(['Hands behind your back!', 'You\'re under arrest!', 'Don\'t move!']), 2.5); }
      if (G.bustT >= 3) bust();
    } else if (G.bustT > 0) {
      G.bustT = 0;
      if (near && !still && Math.random() < 0.5) MC.dialog.say(near, 'Stop resisting!', 1.8);
    }
  }
  function bust() {
    const pl = MC.player;
    G.bustT = 0;
    if (pl.inCar) pl.exitCar(true);
    const fee = Math.min(pl.cash, 250 + G.stars * 150);
    pl.cash -= fee;
    const lostDrugs = pl.items.drugs || 0;
    pl.items.drugs = 0;
    for (const id of ['smg', 'shotgun', 'rifle', 'sniper', 'rpg', 'grenade']) pl.inventory[id].reserve = Math.floor(pl.inventory[id].reserve * 0.5);
    G.clearWanted();
    for (const p of MC.peds.list.slice()) if (p.cop && !p.home && !p.inCar) p.despawn();
    pl.x = M.POLICE_SPAWN.x; pl.z = M.POLICE_SPAWN.z; pl.y = 0.15; pl.h = Math.PI; pl.camYaw = Math.PI;
    MC.hud.big('BUSTED', 'Bail $' + fee + (lostDrugs ? ' · ' + lostDrugs + ' bags confiscated' : '') + ' · half your ammo seized', 3200);
    G.stats.busted = (G.stats.busted || 0) + 1;
  }
  G.bust = bust;
  function spawnFootCop(pl) {
    for (let t = 0; t < 10; t++) {
      const n = M.pnodes[Math.floor(Math.random() * M.pnodes.length)];
      const d = Math.hypot(n.x - pl.x, n.z - pl.z);
      if (d < 55 || d > 95) continue;
      const p = new MC.peds.Ped({ role: 'cop', x: n.x, z: n.z, armed: G.stars >= 5 ? 'smg' : 'pistol' });
      if (G.stars >= 5) p.char.setWeapon(MC.makeGunMesh('smg'));
      p.state = 'fight';
      return;
    }
  }
  function spawnCopCar(pl) {
    for (let t = 0; t < 12; t++) {
      const L = M.lanes[Math.floor(Math.random() * M.lanes.length)];
      const x = L.sx + L.dx * 20, z = L.sz + L.dz * 20;
      const d = Math.hypot(x - pl.x, z - pl.z);
      if (d < 90 || d > 170) continue;
      const c = new MC.veh.Car('police', { mode: 'chase' });
      c.place(x, z, L.heading);
      c.driver = MC.peds.spawnDriver(c);
      c.wp = null; c.stuck = 0; c.rev = 0;
      return;
    }
  }
  function chase(c, dt, pl) {
    const tx = G.knownX, tz = G.knownZ;
    const d = Math.hypot(tx - c.x, tz - c.z);
    let gx, gz;
    if (d < 40) { gx = tx; gz = tz; }
    else {
      if (!c.wp || Math.hypot(c.wp.x - c.x, c.wp.z - c.z) < 12) {
        const cur = c.wp || M.nodeAt(U.clamp(Math.round(c.x / M.P), 0, M.NX), U.clamp(Math.round(c.z / M.P), 0, M.NZ));
        let best = cur, bd = 1e9;
        for (const L of cur.out) {
          if (c.prevWp && L.to === c.prevWp && cur.out.length > 1) continue;
          const dd = Math.hypot(L.to.x - tx, L.to.z - tz);
          if (dd < bd) { bd = dd; best = L.to; }
        }
        if (!c.wp) best = Math.hypot(cur.x - c.x, cur.z - c.z) > 15 ? cur : best;
        c.prevWp = c.wp; c.wp = best;
      }
      // aim for right lane
      const dx = c.wp.x - c.x, dz = c.wp.z - c.z, l = Math.hypot(dx, dz) || 1;
      gx = c.wp.x + (-dz / l) * 0 ; gz = c.wp.z + (dx / l) * 0;
    }
    let steer = U.clamp(U.angDiff(c.h, Math.atan2(gx - c.x, gz - c.z)) * 2.2, -1, 1);
    let throttle = Math.abs(steer) > 0.8 ? 0.45 : 1;
    const realD = Math.hypot((pl.inCar ? pl.inCar.x : pl.x) - c.x, (pl.inCar ? pl.inCar.z : pl.z) - c.z);
    if ((!pl.inCar && realD < 16) || (d < 12 && realD > 30)) { throttle = c.v > 1 ? -1 : 0; if (c.speed < 1.5) deployCops(c); }
    if (pl.inCar && pl.inCar.speed < 1 && realD < 9 && c.speed < 2) deployCops(c);
    if (c.rev > 0) { c.rev -= dt; throttle = -1; steer = -steer; }
    else if (c.speed < 1.2 && throttle > 0) { c.stuck += dt; if (c.stuck > 1.4) { c.rev = 1.1; c.stuck = 0; } }
    else c.stuck = 0;
    c.physics(dt, throttle, steer, false);
  }
  function deployCops(c) {
    if (c.mode !== 'chase') return;
    c.mode = 'police-stop';
    if (c.driver) { const d = c.driver; c.ejectDriver(); d.state = 'fight'; }
    const fx = Math.sin(c.h), fz = Math.cos(c.h), rx = -fz, rz = fx;
    const p = new MC.peds.Ped({ role: 'cop', x: c.x + rx * (c.W / 2 + 0.8), z: c.z + rz * (c.W / 2 + 0.8), armed: G.stars >= 4 ? 'shotgun' : 'pistol' });
    if (G.stars >= 4) p.char.setWeapon(MC.makeGunMesh('shotgun'));
    p.state = 'fight';
    void fx;
  }

  // ------------------------------------------------------------------ shops / interactions
  G.interact = function () {
    const pl = MC.player;
    const it = nearestInteraction(pl);
    if (!it) {
      // chat with a nearby pedestrian
      let best = null, bd = 2.2;
      for (const p of MC.peds.list) { if (p.dead || p.inCar || p.removed || p.state === 'fight') continue; const d = Math.hypot(p.x - pl.x, p.z - pl.z); if (d < bd) { bd = d; best = p; } }
      if (best && best.role === 'addict') { MC.svc.deal(best); return; }
      if (best) {
        MC.dialog.say(pl, U.pick(['Hey.', 'What\'s good?', 'Yo.', 'How you doin\'?']), 1.6);
        const line = best.gang ? MC.dialog.line('gangWarn') : best.home ? MC.dialog.line('greet') : MC.dialog.line('talk');
        setTimeout(() => MC.dialog.say(best, line, 3), 600);
        if (!best.home && !best.gang) { best.h = Math.atan2(pl.x - best.x, pl.z - best.z); best.talkT = 3; }
      }
      return;
    }
    if (MC.rob.isHold(it.kind)) return;
    if (MC.life && MC.life.interact(it)) return;
    if (it.site && (it.kind === 'snack' || it.kind === 'pawn' || it.kind === 'bank')) { MC.rob.talk(it); return; }
    const pay = (n) => { if (pl.cash < n) { MC.hud.toast('Not enough cash', 1000); return false; } pl.cash -= n; MC.audio && MC.audio.cash(); return true; };
    switch (it.kind) {
      case 'snack': if (pay(15)) { pl.hp = Math.min(100, pl.hp + 25); pl.items.snack++; MC.hud.toast('+25 HP, coney dog for later', 1200); } break;
      case 'food': if (pay(20)) { pl.hp = Math.min(100, pl.hp + 40); MC.hud.toast('+40 HP', 1000); } break;
      case 'drink': if (pay(10)) { pl.hp = Math.min(100, pl.hp + 15); MC.hud.toast('+15 HP', 1000); } break;
      case 'heal': if (pay(100)) { pl.hp = 100; pl.items.medkit++; MC.hud.toast('Fully healed (+1 medkit)', 1200); } break;
      case 'armor': if (pay(250)) { pl.armor = 100; pl.items.vest++; MC.hud.toast('Armor 100 (+1 spare vest)', 1200); } break;
      case 'ammo': if (pay(150)) { for (const id of MC.weapons.ORDER) { const d = MC.weapons.DEFS[id]; if (d.reserve) pl.inventory[id].reserve = Math.max(pl.inventory[id].reserve, d.reserve); } MC.hud.toast('All weapons restocked', 1200); } break;
      case 'gamble': if (pay(50)) { const r = Math.random(); const win = r < 0.04 ? 1000 : r < 0.2 ? 150 : r < 0.45 ? 60 : 0; pl.cash += win; MC.hud.toast(win ? `Winner! +$${win}` : 'No luck', 1200); } break;
      case 'stash': {
        if (it.cool && G.time < it.cool) { MC.hud.toast('Nothing left here', 900); break; }
        it.cool = G.time + 120;
        const cash = U.randi(40, 220); pl.cash += cash;
        const w = U.pick(['pistol', 'smg', 'shotgun', 'rifle', 'grenade']); pl.inventory[w].reserve += MC.weapons.DEFS[w].mag || 2;
        MC.hud.toast(`Found $${cash} + ${MC.weapons.DEFS[w].name} ammo`, 1500); MC.audio && MC.audio.cash();
        break;
      }
    }
  };
  function nearestInteraction(pl) {
    let best = null, bd = 1.9;
    for (const it of MC.city.interactions) {
      if (MC.rob.isHold(it.kind)) continue;
      const d = Math.hypot(it.x - pl.x, it.z - pl.z);
      if (d < bd) { bd = d; best = it; }
    }
    return best;
  }
  function updatePrompt() {
    const pl = MC.player;
    G.prompt = '';
    if (pl.dead) return;
    const t = MC.input.touch;
    if (MC.story.prompt) { G.prompt = (t ? 'USE' : 'E') + ' — ' + MC.story.prompt; return; }
    if (MC.life && MC.life.prompt) { G.prompt = (t ? 'USE' : 'E') + ' — ' + MC.life.prompt; return; }
    if (pl.busy) return;
    if (pl.inCar) { const ap = MC.svc.autoPrompt(); if (ap) { G.prompt = (t ? 'USE' : 'E') + ' — ' + ap; return; } if (pl.inCar.speed < 8) G.prompt = (t ? 'CAR' : 'F') + ' — exit vehicle'; return; }
    const h = MC.rob.nearestHold();
    if (h) { G.prompt = (t ? 'Hold USE' : 'Hold E') + ' — ' + h.label; return; }
    const it = nearestInteraction(pl);
    if (it) { G.prompt = (t ? 'USE' : 'E') + ' — ' + it.label; return; }
    if ((pl.items.drugs || 0) > 0) { for (const q of MC.peds.list) if (q.role === 'addict' && !q.dead && Math.hypot(q.x - pl.x, q.z - pl.z) < 2.2) { G.prompt = (t ? 'USE' : 'E') + ' — Sell to the buyer'; return; } }
    const c = pl.nearestCar();
    if (c) G.prompt = (t ? 'CAR' : 'F') + ' — ' + (c.owned ? 'get in your ' : c.driver ? 'carjack the ' : 'steal the ') + c.T.name;
  }

  // ------------------------------------------------------------------ day / night
  let sun, hemi, sky, fogC;
  const DAY = new THREE.Color(0x8ec5f2), DUSK = new THREE.Color(0xff9a5c), NIGHT = new THREE.Color(0x0b1430);
  const ZDAY = new THREE.Color(0x2f7fd8), ZDUSK = new THREE.Color(0x4a3a8a), ZNIGHT = new THREE.Color(0x02040c);
  let skyDome, clouds = [], halos, zen = new THREE.Color();
  function makeSky(scene) {
    const geo = new THREE.SphereGeometry(1, 24, 16);
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color(1, 0.9, 0.7) }, night: { value: 0 } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w * 0.99999; }',
      fragmentShader: 'uniform vec3 top; uniform vec3 hor; uniform vec3 sun; uniform vec3 sunCol; uniform float night; varying vec3 vP;' +
        'float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }' +
        'void main(){ float y = max(vP.y, 0.0); vec3 c = mix(hor, top, pow(y, 0.55));' +
        ' float s = max(dot(vP, normalize(sun)), 0.0); c += sunCol * (pow(s, 600.0) * 2.0 + pow(s, 12.0) * 0.35) * (1.0 - night * 0.8);' +
        ' if (vP.y > 0.05) { vec2 g = floor(vP.xz / (vP.y + 0.3) * 260.0); float st = step(0.997, h(g)); c += vec3(st) * night * 0.9; }' +
        ' if (vP.y < 0.0) c = hor; gl_FragColor = vec4(c, 1.0); }',
    });
    skyDome = new THREE.Mesh(geo, m);
    skyDome.scale.setScalar(1500); skyDome.renderOrder = -1; skyDome.frustumCulled = false;
    scene.add(skyDome);
    // soft clouds
    const c = U.canvas(256, 128), x = c.getContext('2d');
    for (let k = 0; k < 26; k++) { const gx = 40 + Math.random() * 176, gy = 50 + Math.random() * 40, r = 18 + Math.random() * 30; const gr = x.createRadialGradient(gx, gy, 0, gx, gy, r); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 256, 128); }
    const cm = new THREE.SpriteMaterial({ map: U.tex(c), transparent: true, depthWrite: false, fog: false });
    for (let k = 0; k < 18; k++) {
      const s = new THREE.Sprite(cm.clone());
      const a = Math.random() * Math.PI * 2, d = 500 + Math.random() * 600;
      s.userData = { a, d, y: 220 + Math.random() * 180, v: 0.004 + Math.random() * 0.006 };
      s.scale.set(380 + Math.random() * 300, 140 + Math.random() * 80, 1);
      s.userData.sx = s.scale.x; s.userData.sy = s.scale.y; s.renderOrder = -0.5;
      scene.add(s); clouds.push(s);
    }
    // street-lamp glow halos
    const L = MC.city.lamps;
    const hg = new THREE.BufferGeometry();
    hg.setAttribute('position', new THREE.Float32BufferAttribute(L, 3));
    const hc = U.canvas(64, 64), hx = hc.getContext('2d'); const rg = hx.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, 'rgba(255,230,170,0.9)'); rg.addColorStop(0.25, 'rgba(255,200,120,0.35)'); rg.addColorStop(1, 'rgba(255,180,80,0)');
    hx.fillStyle = rg; hx.fillRect(0, 0, 64, 64);
    halos = new THREE.Points(hg, new THREE.PointsMaterial({ size: 7, map: U.tex(hc), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, sizeAttenuation: true }));
    halos.frustumCulled = false;
    scene.add(halos);
  }
  G.isNight = () => (G.dayLight !== undefined ? G.dayLight < 0.3 : false);
  G.clockStr = function () {
    const h = Math.floor(G.tod), m = Math.floor((G.tod - h) * 60);
    const hh = ((h + 11) % 12) + 1;
    return `${hh}:${m < 10 ? '0' : ''}${m} ${h < 12 ? 'AM' : 'PM'}`;
  };
  function daylight(dt) {
    G.tod = (G.tod + dt / 30) % 24; // 1 game hour = 30 s
    const t = G.tod;
    const sunUp = Math.sin(((t - 6) / 12) * Math.PI); // 1 at noon, <0 at night
    const day = U.clamp(sunUp * 1.6 + 0.2, 0, 1);
    G.dayLight = day;
    if (G.renderer) G.renderer.toneMappingExposure = G.expBase * (1.0 + (1 - day) * 0.55);
    const dusk = U.clamp(1 - Math.abs(sunUp) * 4, 0, 1) * (sunUp > -0.3 ? 1 : 0);
    sky.copy(NIGHT).lerp(DAY, day).lerp(DUSK, dusk * 0.6);
    zen.copy(ZNIGHT).lerp(ZDAY, day).lerp(ZDUSK, dusk * 0.5);
    MC.scene.background = sky;
    MC.scene.fog.color.copy(sky);
    const br = G.settings.bright || 1;
    sun.intensity = (0.16 + day * 0.56) * br;
    if (day < 0.15) sun.color.setHSL(0.6, 0.35, 0.62); else sun.color.setHSL(0.09, 0.25 + dusk * 0.6, 0.62 + day * 0.28);
    hemi.intensity = (0.4 + day * 0.24) * br * (MC.city.pbr ? 0.8 : 1) + (br > 1 ? (br - 1) * 0.25 * (1 - day) : 0);
    hemi.color.setHSL(0.6, 0.5 - day * 0.05, 0.55 + day * 0.25);
    hemi.groundColor.setHSL(0.08, 0.35, 0.2 + day * 0.15);
    const ang = ((t - 6) / 12) * Math.PI;
    const sx = Math.cos(ang), sy = Math.max(0.15, Math.sin(ang)), sz = 0.35;
    sun.position.set(MC.player.x + sx * 120, sy * 160, MC.player.z + sz * 120);
    sun.target.position.set(MC.player.x, 0, MC.player.z);
    if (skyDome) {
      skyDome.position.copy(G.camera.position);
      const u = skyDome.material.uniforms;
      u.top.value.copy(zen); u.hor.value.copy(sky); u.sun.value.set(Math.cos(ang), Math.sin(ang), sz); u.night.value = 1 - day;
      u.sunCol.value.setHSL(0.08, 0.9, 0.55 + day * 0.3);
      if (MC.city.pbr) MC.post.envUpdate(MC.scene, zen, sky, u.sun.value, u.sunCol.value, day);
      // keep clouds well inside the far plane (they used to get sliced into hard triangles)
      const kf = Math.min(1, (G.camera.far * 0.8) / 1200);
      for (const c of clouds) {
        c.userData.a += c.userData.v * dt * 0.05;
        c.position.set(G.camera.position.x + Math.sin(c.userData.a) * c.userData.d * kf, c.userData.y * kf, G.camera.position.z + Math.cos(c.userData.a) * c.userData.d * kf);
        c.scale.set(c.userData.sx * kf, c.userData.sy * kf, 1);
        c.material.opacity = 0.25 + day * 0.65;
        c.material.color.copy(sky).lerp(new THREE.Color(1, 1, 1), 0.3 + day * 0.6);
      }
      halos.material.opacity = U.clamp((1 - day) * 1.3 - 0.2, 0, 1);
    }
    const night = 1 - day;
    const m = MC.city.mats;
    m.brick.emissiveIntensity = m.tower.emissiveIntensity = night * (MC.city.pbr ? 0.85 : 1.1);
    m.ruin.emissiveIntensity = 0;
    m.sign.emissiveIntensity = 0.35 + night * 0.9;
    m.glow.color.setScalar(0.45 + night * (MC.post.on ? 0.45 : 0.75));
    G.night = night;
    MC.carNight && MC.carNight(night);
  }

  // ------------------------------------------------------------------ init + loop
  let renderer, scene, camera, clock, last = 0;
  G.applyQuality = function () {
    const q = G.settings.quality === 'auto' ? (MC.input.touch ? 'low' : 'high') : G.settings.quality;
    G.q = q;
    G.far = q === 'low' ? 260 : q === 'med' ? 380 : 520;
    G.maxCars = q === 'low' ? 22 : q === 'med' ? 30 : 38;
    G.maxPeds = q === 'low' ? 28 : q === 'med' ? 40 : 55;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q === 'low' ? 1.25 : q === 'med' ? 1.5 : 2));
    const shadows = q !== 'low';
    renderer.shadowMap.enabled = shadows;
    if (sun) { sun.castShadow = shadows; sun.shadow.mapSize.set(q === 'high' ? 2048 : 1024, q === 'high' ? 2048 : 1024); }
    if (MC.city.chunks) for (const ch of MC.city.chunks) for (const m of ch.ext) m.receiveShadow = shadows;
    camera.far = G.far + 600; camera.updateProjectionMatrix();
    scene.fog.near = G.far * 0.35; scene.fog.far = G.far;
    if (MC.post) { if (!MC.post.mats) MC.post.init(renderer); MC.post.setLevel(q, G.settings.post !== 0); }
  };
  G.draw = function () {
    MC.post.render(scene, camera, G.night || 0, performance.now() / 1000, G.flash || 0);
  };
  G.init = function (onProgress) {
    const canvas = document.getElementById('game');
    { const q = G.settings.quality === 'auto' ? (MC.input.touch ? 'low' : 'high') : G.settings.quality; U.lowDetail = q === 'low'; }
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !MC.input.touch, powerPreference: 'high-performance' });
    renderer.setSize(window.innerWidth, window.innerHeight);
    // filmic tone mapping: richer highlights, deeper colors (exposure tweaked via ?exp= for testing)
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    G.expBase = +(new URLSearchParams(location.search).get('exp') || 1.08); renderer.toneMappingExposure = G.expBase;
    scene = MC.scene = new THREE.Scene();
    sky = new THREE.Color(0x9cc4e4);
    scene.background = sky;
    scene.fog = new THREE.Fog(sky, 150, 500);
    camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 1200);
    G.applyQuality();
    hemi = new THREE.HemisphereLight(0xcfe3ff, 0x4a4030, 0.75);
    scene.add(hemi);
    sun = new THREE.DirectionalLight(0xfff2dd, 0.9);
    sun.shadow.camera.left = -45; sun.shadow.camera.right = 45; sun.shadow.camera.top = 45; sun.shadow.camera.bottom = -45;
    sun.shadow.camera.near = 10; sun.shadow.camera.far = 400; sun.shadow.bias = -0.0008;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    scene.add(sun); scene.add(sun.target);
    MC.city.build(scene);
    if (MC.city.pbr) MC.post.envInit(renderer);
    MC.shelby.build(scene);
    makeSky(scene);
    MC.rob.init(scene);
    MC.dialog.init();
    MC.svc.init();
    G.applyQuality();
    MC.gore.init(scene);
    MC.gore.level = G.settings.gore;
    MC.weapons.init(scene);
    MC.player.init(scene, camera);
    MC.hud.init();
    MC.story.init(scene);
    MC.life.init(scene);
    MC.player.crewInit();
    MC.phone.init();
    MC.radio.init();
    MC.input.bindCanvas(canvas);
    // curbside parking along lanes
    const r = U.rng(4242);
    for (const L of M.lanes) {
      if (!r.chance(0.28)) continue;
      const s = r.range(12, L.len - 18);
      MC.city.parking.push({ x: L.sx + L.dx * s + L.rx * 2.0, z: L.sz + L.dz * s + L.rz * 2.0, h: L.heading });
    }
    const fit = () => {
      const vv = window.visualViewport;
      const w = Math.round(vv ? vv.width : window.innerWidth), h = Math.round(vv ? vv.height : window.innerHeight);
      if (w < 10 || h < 10) return;
      renderer.setSize(w, h, true);
      MC.post && MC.post.resize();
      camera.aspect = w / h; camera.updateProjectionMatrix();
      document.documentElement.style.setProperty('--vh', h + 'px');
      document.documentElement.style.setProperty('--vw', w + 'px');
      document.body.classList.toggle('portrait', h > w);
    };
    G.fit = fit;
    window.addEventListener('resize', fit);
    window.addEventListener('orientationchange', () => { setTimeout(fit, 120); setTimeout(fit, 500); });
    if (window.visualViewport) window.visualViewport.addEventListener('resize', fit);
    fit();
    // warm up traffic around the player
    const pl = MC.player;
    for (let k = 0; k < 30; k++) MC.veh.traffic(0, pl.x, pl.z, 0, 0, G.maxCars);
    for (let k = 0; k < 20; k++) {
      const n = M.pnodes[Math.floor(Math.random() * M.pnodes.length)];
      if (Math.hypot(n.x - pl.x, n.z - pl.z) < 120) { const p = new MC.peds.Ped({ x: n.x, z: n.z }); p.target = M.nearestPNode(n.x, n.z); }
    }
    for (let i = 0; i < M.lanes.length; i++) { /* lanes near player get early cars */ }
    nearSpawn(pl);
    clock = new THREE.Clock();
    G.renderer = renderer; G.camera = camera; G.scene = scene;
    daylight(0);
    G.draw();
  };
  function nearSpawn(pl) {
    // place AI cars on lanes close to the player at start (so the street isn't empty)
    let n = 0;
    for (const L of M.lanes) {
      const mx = (L.sx + L.ex) / 2, mz = (L.sz + L.ez) / 2;
      if (Math.hypot(mx - pl.x, mz - pl.z) > 160 || Math.random() < 0.4) continue;
      const s = U.rand(10, L.len - 10);
      let free = true; for (const c of L.cars) if (Math.abs(c.s - s) < 14) free = false;
      if (!free) continue;
      MC.veh.spawnAICar(L, s); n++;
      if (n > G.maxCars * 0.7) break;
    }
  }

  // title-screen flyover: slow orbit over downtown at golden hour while the menu is up
  let attractOn = false;
  G.attract = function () {
    attractOn = true;
    const keepTod = G.tod, kx = MC.player.x, kz = MC.player.z, t0 = performance.now();
    G.tod = 18.2;
    G._attractRestore = () => { G.tod = keepTod; MC.player.x = kx; MC.player.z = kz; MC.city.cull(kx, kz, G.far); };
    const cx = M.X(7), cz = M.Z(10) + 20;
    const step = (now) => {
      if (!attractOn) return;
      requestAnimationFrame(step);
      const t = (now - t0) / 1000, a = 0.6 + t * 0.035;
      camera.position.set(cx + Math.sin(a) * 190, 62 + Math.sin(t * 0.13) * 10, cz + Math.cos(a) * 190);
      camera.lookAt(cx + Math.sin(a + 1.4) * 40, 22, cz + Math.cos(a + 1.4) * 40);
      MC.player.x = camera.position.x; MC.player.z = camera.position.z;
      G.tod = 18.2; daylight(0);
      if ((t * 4 | 0) !== step.k) { step.k = t * 4 | 0; MC.city.cull(camera.position.x, camera.position.z, G.far); }
      G.draw();
    };
    requestAnimationFrame(step);
  };
  G.stopAttract = function () { if (attractOn) { attractOn = false; G._attractRestore && G._attractRestore(); } };
  G.start = function () {
    G.stopAttract();
    G.running = true;
    MC.story.begin();
    MC.audio.unlock();
    last = performance.now();
    requestAnimationFrame(loop);
  };
  let fpsAcc = 0, fpsN = 0, cullT = 0;
  const dt0 = () => 0.016;
  function loop(now) {
    requestAnimationFrame(loop);
    let dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    fpsAcc += dt; fpsN++;
    if (fpsAcc > 1) { G.fps = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; const el = document.getElementById('fps'); if (el) el.textContent = G.fps + ' fps'; }
    const I = MC.input;
    // menus
    if (I.consume('Escape') || I.consume('KeyP')) {
      if (MC.phone.isOpen()) MC.phone.toggle(false);
      else if (MC.life.mini) MC.life.endMini('Stopped');
      else if (MC.hud.wheelOpen) MC.hud.closeWheel(false);
      else if (MC.hud.modalOpen()) { MC.hud.toggleInv(false); MC.hud.toggleMap(false); MC.hud.pause(false); }
      else MC.hud.pause(true);
    }
    if (I.consume('Tab') || I.consume('KeyI')) { MC.hud.toggleMap(false); MC.hud.toggleInv(); }
    if (I.consume('KeyM')) { MC.hud.toggleInv(false); MC.hud.toggleMap(); }
    if (I.consume('KeyT') || I.consume('ArrowUp') && false) MC.phone.toggle();
    if (MC.phone.isOpen()) { I.lookX = I.lookY = 0; MC.phone.update(dt0(now)); G.draw(); return; }
    if (MC.hud.isPaused() || MC.hud.modalOpen()) { I.lookX = I.lookY = 0; G.draw(); return; }
    // weapon wheel (slow motion)
    const wheelKey = I.down('KeyQ') || I.wheelHeld;
    if (wheelKey && !MC.hud.wheelOpen) MC.hud.openWheel();
    if (MC.hud.wheelOpen) {
      if (!wheelKey && (!I.touch || I.wheelRelease)) MC.hud.closeWheel(true);
      else MC.hud.wheelInput();
      dt *= 0.25;
    }
    I.wheelRelease = false;
    if (MC.life.slowmo) dt *= MC.life.slowmo;
    if (G.hitstop > 0) { G.hitstop -= dt; dt *= 0.3; }
    G.time += dt;
    const pl = MC.player;
    const phase = M.signalPhase(G.time);
    MC.city.updateSignals(phase);
    W.rebuild();
    if (MC.story.cutscene) { I.lookX = I.lookY = 0; MC.story.updateCutscene(dt, camera); }
    else { MC.story.update(dt); pl.update(dt, G.time); MC.life.update(dt); }
    // cars
    for (let k = MC.veh.cars.length - 1; k >= 0; k--) {
      const c = MC.veh.cars[k];
      if (c.mode === 'ai') c.updateAI(dt, G.time, phase);
      else if (c.mode === 'parked' || c.mode === 'crashed' || c.mode === 'wreck' || c.mode === 'police-stop') {
        if (c.speed > 0.05) c.physics(dt, 0, 0, true); else { c.vx = c.vz = 0; }
      }
      c.updateCommon(dt, G.time);
    }
    MC.veh.collidePairs(dt);
    for (const p of MC.peds.list.slice()) p.update(dt, G.time, phase);
    police(dt);
    MC.gore.update(dt);
    if (sun.castShadow) { sun.shadow.camera.updateProjectionMatrix(); }
    MC.weapons.update(dt);
    updatePickups(dt);
    MC.rob.update(dt);
    MC.svc.update(dt, camera);
    MC.svc.update2(dt);
    MC.dialog.update(dt, camera);
    MC.radio.update(dt);
    MC.phone.update(dt);
    const cf = pl.camFwd || { x: 0, z: 1 };
    const fl = Math.hypot(cf.x, cf.z) || 1;
    MC.veh.traffic(dt, pl.x, pl.z, cf.x / fl, cf.z / fl, G.maxCars);
    MC.peds.manage(dt, pl.x, pl.z, cf.x / fl, cf.z / fl, G.maxPeds);
    MC.peds.updateLoose(dt);
    G.saveT = (G.saveT || 0) + dt; if (G.saveT > 20) { G.saveT = 0; MC.story.save(); }
    cullT -= dt;
    if (cullT <= 0) { cullT = 0.25; MC.city.cull(pl.x, pl.z, G.far); }
    daylight(dt);
    updatePrompt();
    MC.story.updateBeacon && MC.story.updateBeacon(G.time, camera);
    MC.hud.update(dt);
    const ob = document.getElementById('objective'); const ol = MC.story.missionLabel || ''; if (ob._t !== ol) { ob._t = ol; ob.textContent = ol; ob.style.display = ol ? 'block' : 'none'; }
    G.draw();
  }
})();

'use strict';
// Robberies (registers, safes, bank vault, gang stashes), CCTV cameras + footage, gas pumps, gang territories.
(function () {
  const U = MC.U, M = MC.map;
  const R = (MC.rob = { active: null, footage: [], hold: null, gangHot: {}, aimT: 0 });
  let camBody, camLed, scene;
  const dummy = new THREE.Object3D();
  const HOLD_KINDS = { safe: 7, vault: 16, stash: 5, dvr: 2.5, drugs: 4 };
  const HEAT = { store: 3, gas: 3, pawn: 4, bank: 7, stash: 0 };
  R.isHold = (k) => k in HOLD_KINDS;

  R.init = function (sc) {
    scene = sc;
    const cams = MC.city.cams, n = cams.length;
    const bg = new THREE.BoxGeometry(0.16, 0.14, 0.32); bg.translate(0, 0, 0.1);
    const lg = new THREE.BoxGeometry(0.05, 0.05, 0.02); lg.translate(0, 0.03, 0.27);
    camBody = new THREE.InstancedMesh(bg, new THREE.MeshLambertMaterial({ color: 0xe8e8e8 }), n);
    camLed = new THREE.InstancedMesh(lg, new THREE.MeshBasicMaterial({ color: 0xff2020 }), n);
    cams.forEach((c, k) => { setCam(k, c); });
    camBody.instanceMatrix.needsUpdate = camLed.instanceMatrix.needsUpdate = true;
    scene.add(camBody, camLed);
  };
  function setCam(k, c) {
    dummy.position.set(c.x, c.y, c.z);
    dummy.rotation.set(c.ok ? 0.45 : 1.3, c.h, c.ok ? 0 : 0.6, 'YXZ');
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    camBody.setMatrixAt(k, dummy.matrix);
    if (!c.ok) dummy.scale.setScalar(0.0001), dummy.updateMatrix();
    camLed.setMatrixAt(k, dummy.matrix);
  }

  // --------------------------------------------------------------- shootable props (cameras, recorders, pumps)
  const tmp = new THREE.Vector3();
  function raySphere(o, d, cx, cy, cz, r, maxT) {
    const ox = cx - o.x, oy = cy - o.y, oz = cz - o.z;
    const t = ox * d.x + oy * d.y + oz * d.z;
    if (t < 0 || t > maxT) return -1;
    const px = ox - d.x * t, py = oy - d.y * t, pz = oz - d.z * t;
    const d2 = px * px + py * py + pz * pz;
    if (d2 > r * r) return -1;
    return t - Math.sqrt(r * r - d2);
  }
  R.rayProps = function (o, d, maxT) {
    let best = null, bt = maxT;
    const near = (x, z) => Math.abs(x - o.x) < maxT + 2 && Math.abs(z - o.z) < maxT + 2;
    MC.city.cams.forEach((c, k) => {
      if (!c.ok || !near(c.x, c.z)) return;
      const t = raySphere(o, d, c.x, c.y, c.z, 0.24, bt);
      if (t > 0 && t < bt) { bt = t; best = { kind: 'cam', cam: c, k }; }
    });
    for (const s of MC.city.robSites) {
      if (!s.dvrHit || s.dvrDead || !near(s.dvrHit[0], s.dvrHit[1])) continue;
      const t = raySphere(o, d, s.dvrHit[0], s.dvrY + 0.2, s.dvrHit[1], 0.45, bt);
      if (t > 0 && t < bt) { bt = t; best = { kind: 'dvr', site: s }; }
    }
    for (const p of MC.city.pumps) {
      if (!p.alive || !near(p.x, p.z)) continue;
      const t = raySphere(o, d, p.x, 1.1, p.z, 0.55, bt);
      if (t > 0 && t < bt) { bt = t; best = { kind: 'pump', pump: p }; }
    }
    return best ? { t: bt, prop: best } : null;
  };
  R.hitProp = function (prop, point) {
    if (prop.kind === 'cam') {
      prop.cam.ok = false;
      setCam(prop.k, prop.cam);
      camBody.instanceMatrix.needsUpdate = camLed.instanceMatrix.needsUpdate = true;
      MC.gore.burst(point.x, point.y, point.z, 0, -0.5, 0, 14, 4, 1.4, 2);
      MC.hud.toast('Camera destroyed', 900);
    } else if (prop.kind === 'dvr') {
      wipe(prop.site, true);
      MC.gore.burst(point.x, point.y, point.z, 0, 0.5, 0, 25, 5, 1.5, 2);
    } else if (prop.kind === 'pump') {
      prop.pump.hp = (prop.pump.hp || 3) - 1;
      MC.gore.burst(point.x, point.y, point.z, 0, 0.5, 0, 8, 3, 1, 2);
      if (prop.pump.hp <= 0) pumpBoom(prop.pump);
    }
  };
  function pumpBoom(p) {
    if (!p.alive) return;
    p.alive = false;
    MC.weapons.explosion(p.x, 1, p.z, 9, 200);
    for (const q of MC.city.pumps) if (q.alive && Math.hypot(q.x - p.x, q.z - p.z) < 6) setTimeout(() => pumpBoom(q), 350 + Math.random() * 500);
  }

  // --------------------------------------------------------------- CCTV footage
  function inSite(s, x, z, pad) { pad = pad || 0; return x > s.x0 - pad && x < s.x1 + pad && z > s.z0 - pad && z < s.z1 + pad; }
  R.siteAt = function (x, z) { for (const s of MC.city.robSites) if (inSite(s, x, z)) return s; return null; };
  function record(site) {
    if (site.dvrDead || !site.cams.some((c) => c.ok)) return false;
    if (R.footage.some((f) => f.site === site)) return true;
    R.footage.push({ site, deadline: MC.game.time + (site.kind === 'bank' ? 60 : 75) });
    MC.hud.toast('📹 You\'re on camera! Wipe the footage in the back room.', 2600);
    return true;
  }
  function wipe(site, shot) {
    const had = R.footage.some((f) => f.site === site);
    R.footage = R.footage.filter((f) => f.site !== site);
    site.dvrDead = true;
    MC.story.event('wipe', site);
    MC.hud.toast(had ? 'Footage destroyed — no evidence left' : shot ? 'Recorder destroyed' : 'Recorder wiped', 1800);
    MC.audio && MC.audio.click();
  }

  // --------------------------------------------------------------- dialog-driven interactions
  const armed = () => { const d = MC.player.def(); return !d.melee && !d.throwable; };
  R.talk = function (it) {
    const pl = MC.player, s = it.site, clerk = s && clerkOf(s);
    const D = MC.dialog;
    if (!clerk || clerk.dead) {
      if (it.kind !== 'bank' && s && s.robbedUntil < MC.game.time) {
        D.ask({ speaker: s.name, text: 'Nobody\'s behind the counter.', choices: [{ text: 'Take what\'s in the register', fn: () => { payout(s, 0.6); } }, { text: 'Leave', fn: null }] });
      } else MC.hud.toast('Nobody here', 900);
      return;
    }
    D.say(clerk, D.line('greet'));
    const choices = [];
    const rob = { text: '<b style="color:#ff5c5c">Rob the place</b>' + (armed() ? '' : ' (need a gun out)'), fn: () => { if (armed()) R.start(s, clerk); else MC.hud.toast('Pull out a gun first (Q)', 1200); } };
    if (it.kind === 'snack') {
      choices.push({ text: 'Buy snacks — $15 (+25 HP)', fn: () => { if (pay(15)) { pl.hp = Math.min(100, pl.hp + 25); pl.items.snack++; D.say(clerk, 'Here you go. Have a good one!'); } } });
      choices.push(rob);
    } else if (it.kind === 'pawn') {
      const j = pl.items.jewelry || 0;
      choices.push({ text: j ? `Sell ${j} jewelry — $${j * 180}` : 'Sell jewelry (you have none)', fn: () => { if (!j) return D.say(clerk, 'Come back when you got something worth my time.'); pl.cash += j * 180; pl.items.jewelry = 0; MC.audio && MC.audio.cash(); D.say(clerk, 'Pleasure doing business. No questions asked.'); } });
      choices.push({ text: 'Buy 3 grenades — $200', fn: () => { if (pay(200)) { pl.inventory.grenade.reserve += 3; D.say(clerk, 'Didn\'t get those from me.'); } } });
      choices.push(rob);
    } else if (it.kind === 'bank') {
      choices.push({ text: 'Open an account', fn: () => D.say(clerk, 'We\'ll need two forms of ID and proof of address.') });
      choices.push(rob);
    }
    choices.push({ text: 'Leave', fn: () => D.say(clerk, 'Take care.') });
    D.ask({ speaker: s.name, text: clerkGreeting(s), choices });
  };
  function clerkGreeting(s) {
    if (s.kind === 'bank') return '"Welcome to First Motor Bank. How can I help you today?"';
    if (s.kind === 'pawn') return '"Buyin\' or sellin\'? I got the best prices on this side of 8 Mile."';
    if (s.kind === 'gas') return '"Pump number? Or you just want the snacks?"';
    return '"' + MC.dialog.line('greet') + '"';
  }
  function pay(n) { const pl = MC.player; if (pl.cash < n) { MC.hud.toast('Not enough cash', 900); return false; } pl.cash -= n; MC.audio && MC.audio.cash(); return true; }
  function clerkOf(site) {
    for (const p of MC.peds.list) if (p.site === site && !p.removed && (p.role !== 'guard')) return p;
    return null;
  }

  // --------------------------------------------------------------- register robbery
  R.start = function (site, clerk) {
    const G = MC.game, D = MC.dialog;
    if (R.active) return;
    if (site.robbedUntil > G.time) { D.say(clerk, 'I already got robbed today! Register\'s empty!'); return; }
    D.subtitle('You', D.line('playerRob'));
    D.say(MC.player, D.line('playerRob'), 2);
    if (clerk.armed && clerk.brave && site.kind !== 'bank' && Math.random() < 0.45) {
      D.say(clerk, D.line('clerkFight')); clerk.state = 'fight'; record(site); return;
    }
    clerk.state = 'handsup';
    setTimeout(() => D.say(clerk, D.line('clerkRobbed')), 500);
    R.active = { site, clerk, t: 0, dur: site.kind === 'bank' ? 9 : site.kind === 'pawn' ? 7 : 6, away: 0 };
    record(site);
    for (const p of MC.peds.list) {
      if (p.dead || p.removed) continue;
      if (p.site === site && p.role === 'guard') { p.state = 'fight'; D.say(p, D.line('guard')); }
      else if (p.site === site && p.role === 'teller') p.state = 'handsup';
      else if (inSite(site, p.x, p.z, 1) && p !== clerk && !p.home) p.panic(MC.player.x, MC.player.z);
    }
  };
  function payout(site, mult) {
    const pl = MC.player;
    const amt = Math.round(U.rand(site.payout[0], site.payout[1]) * (mult || 1));
    const at = site.register || [(site.x0 + site.x1) / 2, (site.z0 + site.z1) / 2];
    MC.game.dropCash(at[0], at[1], amt);
    if (site.kind === 'pawn') { pl.items.jewelry = (pl.items.jewelry || 0) + U.randi(2, 5); MC.hud.toast('Grabbed jewelry — sell it at another pawn shop', 2200); }
    site.robbedUntil = MC.game.time + 240;
    MC.story.event('rob', site);
    MC.game.stats.robberies = (MC.game.stats.robberies || 0) + 1;
    record(site);
  }
  function updateActive(dt) {
    const a = R.active, pl = MC.player, D = MC.dialog;
    if (!a) return;
    const s = a.site;
    if (a.clerk.dead || a.clerk.removed) {
      R.active = null; payout(s, 0.6); MC.hud.toast('The register is open — grab the cash', 1500); return;
    }
    if (!inSite(s, pl.x, pl.z, 2) || pl.dead || pl.inCar) {
      R.active = null; MC.hud.toast('Robbery abandoned', 1200);
      a.clerk.state = 'cower'; a.clerk.stateT = 6;
      return;
    }
    if (!armed()) a.away += dt; else a.away = Math.max(0, a.away - dt);
    if (a.away > 2) {
      R.active = null;
      D.say(a.clerk, D.line('clerkAlarm'), 3);
      MC.game.crime(HEAT[s.kind] || 3, pl.x, pl.z, true);
      a.clerk.state = a.clerk.armed ? 'fight' : 'cower'; a.clerk.stateT = 8;
      return;
    }
    a.t += dt;
    MC.hud.progress(a.t / a.dur, s.kind === 'bank' ? 'Tellers are filling the bag…' : 'Clerk is emptying the register…');
    if (a.t >= a.dur) {
      R.active = null;
      payout(s, 1);
      D.say(a.clerk, 'That\'s all of it! Please go!', 2.5);
      a.clerk.state = 'cower'; a.clerk.stateT = 20;
      MC.hud.big('ROBBED', `${s.name}`, 1800);
    }
  }

  // --------------------------------------------------------------- hold interactions (safe / vault / stash / recorder)
  R.nearestHold = function () {
    const pl = MC.player;
    let best = null, bd = 1.7;
    for (const it of MC.city.interactions) {
      if (!(it.kind in HOLD_KINDS)) continue;
      const d = Math.hypot(it.x - pl.x, it.z - pl.z);
      if (d < bd) { bd = d; best = it; }
    }
    return best;
  };
  function updateHold(dt) {
    const pl = MC.player, I = MC.input;
    const it = pl.inCar || pl.dead ? null : R.nearestHold();
    const holding = I.down('KeyE');
    if (!it || !holding) { if (R.hold && !holding) R.hold = null; return; }
    const s = it.site;
    if (it.kind === 'dvr' && s.dvrDead) { if (I.consume('KeyE')) MC.hud.toast('Recorder already destroyed', 900); return; }
    if (it.kind !== 'dvr' && s.safeUntil > MC.game.time) { if (I.consume('KeyE')) MC.hud.toast('Already cleaned out', 900); return; }
    if (!R.hold || R.hold.it !== it) {
      R.hold = { it, t: 0 };
      if (it.kind !== 'dvr') {
        record(s);
        if (it.kind === 'vault') for (const p of MC.peds.list) if (p.site === s && p.role === 'guard' && !p.dead) p.state = 'fight';
        if (it.kind === 'stash' || it.kind === 'drugs') R.gangHot[s.gang] = 150;
      }
    }
    R.hold.t += dt;
    const dur = HOLD_KINDS[it.kind];
    MC.hud.progress(R.hold.t / dur, it.kind === 'drugs' ? 'Bagging up product…' : it.kind === 'dvr' ? 'Wiping the footage…' : it.kind === 'vault' ? 'Drilling the vault…' : it.kind === 'stash' ? 'Bagging the stash…' : 'Cracking the safe…');
    if (R.hold.t >= dur) {
      R.hold = null;
      if (it.kind === 'dvr') { wipe(s, false); return; }
      s.safeUntil = MC.game.time + 300;
      if (it.kind === 'drugs') {
        const n = U.randi(10, 22); pl.items.drugs = (pl.items.drugs || 0) + n;
        MC.game.dropCash(it.x, it.z, U.randi(300, 900));
        MC.hud.toast(`+${n} bags of product — sell them to street buyers`, 2400);
        MC.story.event('stashTaken', s);
        return;
      }
      if (it.kind === 'stash') { pl.items.drugs = (pl.items.drugs || 0) + U.randi(3, 8); MC.story.event('stashTaken', s); }
      const at = s.safe || s.vault;
      const amt = it.kind === 'vault' ? U.randi(6000, 14000) : it.kind === 'stash' ? U.randi(s.payout[0], s.payout[1]) : U.randi(400, 1200);
      MC.game.dropCash(at[0], at[1], amt);
      if (it.kind === 'stash') { for (const w of ['pistol', 'smg', 'rifle']) pl.inventory[w].reserve += MC.weapons.DEFS[w].mag; MC.hud.toast('Stash grabbed + ammo. The gang wants you dead.', 2200); }
      if (it.kind === 'vault') {
        MC.hud.big('VAULT CRACKED', '$' + amt.toLocaleString(), 2200);
        MC.story.event('vault', s);
        // bank alarm goes off if any guard or teller is still alive to report it
        const witness = MC.peds.list.some((p) => p.site === s && !p.dead && (p.role === 'guard' || p.role === 'teller'));
        if (witness) { MC.game.crime(4, pl.x, pl.z, true); MC.hud.toast('Bank alarm triggered by staff!', 1800); }
      }
      MC.game.stats.robberies = (MC.game.stats.robberies || 0) + 1;
    }
  }

  // --------------------------------------------------------------- aiming at clerks starts a robbery
  function updateAimRob(dt) {
    const pl = MC.player;
    if (R.active || !pl.aiming || !armed() || pl.inCar) { R.aimT = 0; return; }
    const site = R.siteAt(pl.x, pl.z);
    if (!site) { R.aimT = 0; return; }
    const f = pl.camFwd;
    let target = null;
    for (const p of MC.peds.list) {
      if (p.site !== site || p.dead || p.removed || p.role === 'guard' || p.state === 'handsup') continue;
      const dx = p.x - pl.x, dz = p.z - pl.z, d = Math.hypot(dx, dz);
      if (d > 11) continue;
      if ((dx * f.x + dz * f.z) / (d * Math.hypot(f.x, f.z)) > 0.95) target = p;
    }
    if (!target) { R.aimT = 0; return; }
    R.aimT += dt;
    if (R.aimT > 0.5) { R.aimT = 0; const clerk = clerkOf(site) || target; R.start(site, clerk); }
  }

  // --------------------------------------------------------------- gangs
  let lastTurf = null;
  function updateGangs(dt) {
    const pl = MC.player, D = MC.dialog;
    for (const k in R.gangHot) if (R.gangHot[k] > 0) R.gangHot[k] -= dt;
    const turf = M.gangAtPos(pl.x, pl.z);
    if (turf !== lastTurf) {
      if (turf) MC.hud.toast(`Entering ${M.GANGS[turf].name} territory`, 2000);
      lastTurf = turf;
    }
    // spawn crews at their corners
    for (const sp of MC.city.gangSpots) {
      const d = Math.hypot(sp.x - pl.x, sp.z - pl.z);
      if (sp.crew && sp.crew.every((p) => p.removed || p.dead) && d > 140) sp.crew = null;
      if (sp.crew || d > 110 || d < 30) continue;
      const n = sp.stash ? U.randi(3, 4) : U.randi(2, 3);
      sp.crew = [];
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        const x = sp.x + Math.sin(a) * 1.4, z = sp.z + Math.cos(a) * 1.4;
        const p = new MC.peds.Ped({ role: 'gang', x, z, state: 'idle', home: { x, z, h: a + Math.PI }, gang: sp.gang, armed: U.pick(['pistol', 'pistol', 'smg']) });
        p.crewHome = true;
        sp.crew.push(p);
      }
    }
    // hostility + warnings
    for (const p of MC.peds.list) {
      if (!p.gang || p.dead || p.removed) continue;
      const d = Math.hypot(p.x - pl.x, p.z - pl.z);
      if (R.gangHot[p.gang] > 0 && d < 90 && !pl.dead) { if (p.state !== 'fight') { p.state = 'fight'; if (Math.random() < 0.3) D.say(p, D.line('gangFight')); } continue; }
      if (p.state === 'fight' && !(R.gangHot[p.gang] > 0) && !p.angry) { p.state = 'idle'; }
      if (d < 7 && !pl.inCar && !pl.dead) {
        const gun = armed();
        p.warnT = (p.warnT || 0) + dt * (gun ? 1.5 : 0.5) * (pl.aiming ? 3 : 1);
        if (p.warnT > 1 && !p.warned) { p.warned = true; D.say(p, D.line('gangWarn'), 3); }
        if (p.warnT > 6) { R.gangHot[p.gang] = 60; D.say(p, D.line('gangFight')); }
      } else if (p.warnT) p.warnT = Math.max(0, p.warnT - dt);
    }
  }
  R.onGangHurt = function (gang) { R.gangHot[gang] = Math.max(R.gangHot[gang] || 0, 60); };

  // --------------------------------------------------------------- per frame
  let blinkT = 0;
  R.update = function (dt) {
    updateAimRob(dt);
    updateActive(dt);
    updateHold(dt);
    updateGangs(dt);
    if (!R.active && !R.hold) MC.hud.progress(-1);
    // footage timers
    const G = MC.game, pl = MC.player;
    for (let k = R.footage.length - 1; k >= 0; k--) {
      const f = R.footage[k];
      const far = Math.hypot((f.site.x0 + f.site.x1) / 2 - pl.x, (f.site.z0 + f.site.z1) / 2 - pl.z) > 220;
      if (G.time > f.deadline || far) {
        R.footage.splice(k, 1);
        MC.hud.toast('🚨 Police reviewed the CCTV footage — you\'ve been identified!', 2600);
        G.crime(HEAT[f.site.kind] || 3, pl.x, pl.z, true);
      }
    }
    const f = R.footage[0];
    MC.hud.cctv(f ? `📹 CCTV at ${f.site.name}: wipe the recorder in the back room — ${Math.max(0, Math.ceil(f.deadline - G.time))}s` : '');
    blinkT += dt;
    if (camLed) camLed.material.color.setHex(Math.floor(blinkT * 1.5) % 2 ? 0xff2020 : 0x440000);
  };
})();

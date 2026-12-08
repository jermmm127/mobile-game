'use strict';
// Points of interest + navigation pop-ups, auto shops (repair / respray / register / sell / tune),
// stolen-car recognition, and street drug dealing.
(function () {
  const U = MC.U, M = MC.map;
  const S = (MC.svc = { pois: [] });
  S.ICONS = {
    store: { icon: '🛒', color: '#2a9d8f', label: 'Store (robbable)' },
    gas: { icon: '⛽', color: '#e85d04', label: 'Gas station (robbable)' },
    pawn: { icon: '💍', color: '#7b2cbf', label: 'Pawn shop (sell jewelry)' },
    bank: { icon: '🏦', color: '#d4a017', label: 'Bank (vault)' },
    gun: { icon: '🔫', color: '#c1121f', label: 'Gun shop (ammo, armor)' },
    hospital: { icon: '✚', color: '#1d7cf2', label: 'Hospital (heal)' },
    police: { icon: '★', color: '#14213d', label: 'Police HQ' },
    auto: { icon: '🔧', color: '#f77f00', label: 'Auto shop (repair, register, sell)' },
    compound: { icon: '☠', color: '#6a040f', label: 'Gang compound (drugs)' },
    stash: { icon: '💊', color: '#9d4edd', label: 'Gang stash house' },
    diner: { icon: '🍔', color: '#e76f51', label: 'Diner (food)' },
    casino: { icon: '🎰', color: '#b5179e', label: 'Casino' },
    owned: { icon: '🚗', color: '#38b000', label: 'Your registered car' },
    buyer: { icon: '💲', color: '#38b000', label: 'Drug buyer (when carrying)' },
  };

  S.init = function () {
    const C = MC.city, P = S.pois;
    const add = (x, z, kind, name) => P.push({ x, z, kind, name, major: !(kind === 'store' || kind === 'diner' || kind === 'stash' || kind === 'pawn'), ...S.ICONS[kind] });
    for (const s of C.robSites) {
      const cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2;
      if (s.kind === 'store' || s.kind === 'gas' || s.kind === 'pawn' || s.kind === 'bank') add(cx, cz, s.kind, s.name);
      else if (s.kind === 'compound') add(cx, cz, 'compound', s.name);
      else if (s.kind === 'stash') add(cx, cz, 'stash', s.name);
    }
    for (const it of C.interactions) {
      if (it.kind === 'ammo') add(it.x, it.z, 'gun', 'Motor City Arms');
      if (it.kind === 'heal') add(it.x, it.z, 'hospital', 'Receiving Hospital');
      if (it.kind === 'gamble') add(it.x, it.z, 'casino', 'Greektown Casino');
      if (it.kind === 'food') add(it.x, it.z, 'diner', 'Coney Island Diner');
    }
    for (const s of C.shops) if (s.role === 'deskcop') add(s.x, s.z, 'police', 'Police HQ');
    for (const b of C.autoBays) if (b.first) add((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, 'auto', b.name);
    S.layer = document.getElementById('navLayer');
    S.pop = document.getElementById('navPop');
  };

  // ------------------------------------------------------------------ navigation markers + pop-ups
  const markers = [], announced = new Map();
  let navT = 0, near = [];
  const v = new THREE.Vector3();
  function marker(k) {
    if (!markers[k]) { const el = document.createElement('div'); el.className = 'navMark'; S.layer.appendChild(el); markers[k] = el; }
    return markers[k];
  }
  const dirArrow = (dx, dz) => { const a = Math.atan2(dx, -dz); return ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8]; };
  S.update = function (dt, camera) {
    const pl = MC.player, G = MC.game;
    navT -= dt;
    if (navT <= 0) {
      navT = 0.3;
      const inside = MC.city.interiorAt(pl.x, pl.z);
      near = [];
      for (const p of S.pois) {
        if (MC.hud.mapHidden && MC.hud.mapHidden(p.kind)) continue;
        const d = Math.hypot(p.x - pl.x, p.z - pl.z);
        if (d < (p.major ? 75 : 32) && d > 6 && !(inside && p.x > inside.x0 && p.x < inside.x1 && p.z > inside.z0 && p.z < inside.z1)) near.push({ p, d });
      }
      if ((pl.items.drugs || 0) > 0) for (const q of MC.peds.list) if (q.role === 'addict' && !q.dead && !q.removed) { const d = Math.hypot(q.x - pl.x, q.z - pl.z); if (d < 40) near.push({ p: { x: q.x, z: q.z, ped: q, kind: 'buyer', name: 'Buyer', ...S.ICONS.buyer }, d }); }
      for (const c of MC.veh.cars) if (c.owned && !c.isPlayerCar) { const d = Math.hypot(c.x - pl.x, c.z - pl.z); if (d < 120 && d > 8) near.push({ p: { x: c.x, z: c.z, kind: 'owned', name: c.T.name, ...S.ICONS.owned }, d }); }
      near.sort((a, b) => a.d - b.d);
      near = near.slice(0, 4);
      if (G.waypoint) { const d = Math.hypot(G.waypoint.x - pl.x, G.waypoint.z - pl.z); if (d < 8) G.waypoint = null; else near.unshift({ p: { x: G.waypoint.x, z: G.waypoint.z, kind: 'wp', name: 'Waypoint', icon: '📍', color: '#ff3355' }, d }); }
      if (MC.life && MC.life.marker) { const mk = MC.life.marker; near.unshift({ p: { x: mk.x, z: mk.z, kind: 'wp', name: mk.label || 'Waypoint', icon: mk.icon, color: mk.color }, d: Math.hypot(mk.x - pl.x, mk.z - pl.z) }); }
      if (MC.story.marker) { const mk = MC.story.marker; near.unshift({ p: { x: mk.x, z: mk.z, kind: 'mission', name: mk.label || 'Mission', icon: '★', color: '#ffcc33' }, d: Math.hypot(mk.x - pl.x, mk.z - pl.z) }); }
      // pop-up for newly-close places
      for (const n of near) {
        if (n.p.kind === 'buyer' || n.p.kind === 'owned' || n.p.kind === 'wp' || n.p.kind === 'mission' || n.d > 45 || !n.p.major) continue;
        const last = announced.get(n.p);
        if (last && G.time - last < 90) continue;
        announced.set(n.p, G.time);
        showPop(`<b style="background:${n.p.color}">${n.p.icon}</b><span>${n.p.name}<small>${Math.round(n.d)}m ${dirArrow(n.p.x - pl.x, n.p.z - pl.z)} · nearby</small></span>`);
      }
    }
    const w = window.innerWidth, h = window.innerHeight;
    for (let k = 0; k < 6; k++) {
      const el = marker(k);
      if (k >= (MC.input.touch ? 4 : 5)) { el.style.display = 'none'; continue; }
      const n = near[k];
      if (!n || pl.dead) { el.style.display = 'none'; continue; }
      const p = n.p;
      if (p.ped) { p.x = p.ped.x; p.z = p.ped.z; }
      v.set(p.x, p.kind === 'buyer' ? 2.6 : 6, p.z).project(camera);
      const behind = v.z > 1;
      let sx = (v.x * 0.5 + 0.5) * w, sy = (-v.y * 0.5 + 0.5) * h;
      const off = behind || sx < 30 || sx > w - 30 || sy < 40 || sy > h - 40;
      if (off) {
        if (behind) { sx = w - sx; sy = h - 90; }
        // keep edge arrows out of the HUD: minimap, money/weapon block, touch buttons
        const touch = MC.input.touch;
        sx = U.clamp(sx, touch ? 150 : 60, w - (touch ? 90 : 60));
        sy = U.clamp(sy, touch ? 150 : 200, h - (touch ? 120 : 110));
        if (!touch && sx < 240 && sy > h - 240) sy = h - 240;
        if (touch && sx > w - 300 && sy > h - 210) sy = h - 210;
      }
      el.style.display = 'flex';
      el.classList.toggle('edge', off);
      el.classList.toggle('mini', !off && k >= 2 && p.kind !== 'mission' && p.kind !== 'wp');
      const d = Math.round(Math.hypot(p.x - pl.x, p.z - pl.z));
      const html = `<i style="background:${p.color}">${p.icon}</i><span>${p.name}<em>${d}m</em></span>`;
      if (el._h !== html) { el.innerHTML = html; el._h = html; }
      el.style.transform = `translate(${sx}px,${sy}px) translate(-50%,-100%)`;
    }
  };
  let popT = 0;
  function showPop(html) {
    const el = document.createElement('div'); el.className = 'pop'; el.innerHTML = html;
    S.pop.appendChild(el);
    while (S.pop.children.length > 2) S.pop.firstChild.remove();
    setTimeout(() => el.classList.add('out'), 3200);
    setTimeout(() => el.remove(), 3800);
    void popT;
  }
  S.showPop = showPop;

  // ------------------------------------------------------------------ auto shops
  S.bayAt = function (x, z) { for (const b of MC.city.autoBays) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) return b; return null; };
  S.autoPrompt = function () {
    const c = MC.player.inCar;
    if (!c || c.speed > 2 || !S.bayAt(c.x, c.z)) return null;
    return 'Auto shop menu';
  };
  S.autoMenu = function () {
    const pl = MC.player, c = pl.inCar, D = MC.dialog, G = MC.game;
    if (!c) return;
    const bay = S.bayAt(c.x, c.z);
    const T = c.T;
    const dmg = c.maxHp - c.hp;
    const repair = Math.max(40, Math.round(dmg * 4 + (c.burning ? 300 : 0)));
    const reg = Math.round(Math.max(500, T.value * 0.12));
    const sell = Math.round(T.value * 0.22 * Math.max(0.3, c.hp / c.maxHp) * (T.police ? 0 : 1));
    const tune = Math.round(Math.max(800, T.value * 0.08));
    const pay = (n) => { if (pl.cash < n) { MC.hud.toast('Not enough cash', 1000); return false; } pl.cash -= n; MC.audio && MC.audio.cash(); return true; };
    const ch = [];
    ch.push({ text: dmg > 1 || c.burning ? `Repair — $${repair}` : 'Repair (not damaged)', fn: () => { if (dmg <= 1 && !c.burning) return; if (pay(repair)) { c.hp = c.maxHp; c.burning = false; c.smokeT = 0; MC.hud.toast('Good as new', 1200); } } });
    ch.push({ text: G.stars > 0 ? 'Respray — $400 (lose the cops)' : 'Respray — $400', fn: () => {
      if (!pay(400)) return;
      const cols = T.cols.length > 1 ? T.cols.filter((x) => x !== c.color) : [0x111111, 0xf1f1f1, 0x8b0000, 0x1d3557];
      const nc = U.pick(cols); const old = c.group; const keep = { x: c.x, z: c.z, h: c.h };
      c.color = nc; c.rebuildModel();
      if (G.stars > 0) { G.clearWanted(); MC.hud.toast('New paint — the cops lost you', 1600); } else MC.hud.toast('Fresh paint job', 1200);
      if (G.wantedCar === c) G.wantedCar = null;
      c.stolenSeen = 0;
    } });
    if (!T.bike) ch.push({ text: 'Customize — rims, tint, neon, nitro', fn: () => setTimeout(() => MC.life.customize(c), 60) });
    if (!c.owned) ch.push({ text: T.police ? 'Register (can\'t register a police car)' : `Register this ${T.name} — $${reg.toLocaleString()}`, fn: () => { if (T.police) return; if (pay(reg)) { c.owned = true; c.stolen = false; MC.hud.big('REGISTERED', `${T.name} is now yours`, 2200); MC.story.event('register', c); } } });
    if (!c.owned && !T.police) ch.push({ text: `Sell to the chop shop — $${sell.toLocaleString()}`, fn: () => { pl.exitCar(true); pl.cash += sell; MC.audio && MC.audio.cash(); MC.hud.toast(`Sold for $${sell.toLocaleString()}`, 1500); if (c.driver) c.driver.despawn(); c.remove(); } });
    ch.push({ text: c.tune > 1.11 ? 'Engine tune (maxed out)' : `Engine tune +8% — $${tune.toLocaleString()}`, fn: () => { if (c.tune > 1.11) return; if (pay(tune)) { c.tune += 0.08; MC.hud.toast('Engine tuned', 1200); } } });
    ch.push({ text: 'Leave', fn: null });
    const stats = MC.carStats(T);
    const bars = Object.keys(stats).map((k) => `<span class="sbar"><b>${k}</b><i style="width:${Math.round(Math.min(1, stats[k]) * 100)}%"></i></span>`).join('');
    D.ask({ speaker: bay.name, text: `<div class="carhead">${T.name} <small>${T.cls} · worth ~$${T.value.toLocaleString()} · ${c.owned ? 'registered to you' : c.stolen ? '<span style="color:#ff5c5c">stolen</span>' : 'unregistered'}</small></div><div class="sbars">${bars}</div><div>Condition ${Math.round((c.hp / c.maxHp) * 100)}%</div>`, choices: ch });
  };

  // ------------------------------------------------------------------ stolen car recognition
  function stolenCheck(dt) {
    const pl = MC.player, G = MC.game, c = pl.inCar;
    if (!c || !c.stolen || G.stars > 0) return;
    let seen = false;
    for (const p of MC.peds.list) {
      if (!p.cop || p.dead) continue;
      const x = p.inCar ? p.inCar.x : p.x, z = p.inCar ? p.inCar.z : p.z;
      const d = Math.hypot(x - c.x, z - c.z);
      if (d < 26 && (p.inCar || p.los(c.x, c.z, d))) { seen = true; break; }
    }
    if (seen) {
      c.stolenSeen = (c.stolenSeen || 0) + dt;
      if (c.stolenSeen > 3.5) { c.stolenSeen = -60; G.crime(1, pl.x, pl.z, true); G.wantedCar = c; MC.hud.toast('🚨 A cop recognized the stolen car!', 2200); }
    }
  }

  // ------------------------------------------------------------------ drug dealing
  S.deal = function (ped) {
    const pl = MC.player, D = MC.dialog, G = MC.game;
    const have = pl.items.drugs || 0;
    if (!ped.price) ped.price = U.randi(35, 75);
    if (ped.boughtT && G.time - ped.boughtT < 120) { D.say(ped, 'I\'m good for now, man...', 2); return; }
    if (!have) { D.say(ped, U.pick(['You holdin\'? No? Then beat it.', 'Come back when you got somethin\'.']), 2.5); return; }
    D.say(ped, U.pick(['Yo... you holdin\'?', 'C\'mon man, I got cash.', 'What you got for me?']), 2.5);
    const sale = (n) => () => {
      const k = Math.min(n, pl.items.drugs || 0);
      if (!k) return;
      if (ped.undercover) {
        D.say(ped, 'Police! You\'re under arrest!', 3);
        ped.role = 'cop'; ped.cop = true; ped.armed = 'pistol'; ped.char.setWeapon(MC.makeGunMesh('pistol')); ped.state = 'fight';
        G.crime(1.2, pl.x, pl.z, true); MC.hud.toast('It was an undercover cop!', 2000);
        return;
      }
      pl.items.drugs -= k; pl.cash += k * ped.price; ped.boughtT = G.time;
      MC.story.event('sale', k);
      G.stats.deals = (G.stats.deals || 0) + 1;
      MC.audio && MC.audio.cash();
      D.say(ped, U.pick(['Good lookin\' out.', 'That\'s what I\'m talkin\' about.', 'Pleasure, man.']), 2);
      ped.state = 'walk'; ped.target = -1;
      for (const p of MC.peds.list) {
        if (!p.cop || p.dead) continue;
        const d = Math.hypot(p.x - pl.x, p.z - pl.z);
        if (d < 30 && (p.inCar || p.los(pl.x, pl.z, d))) { G.crime(1.5, pl.x, pl.z, true); MC.hud.toast('🚨 A cop saw the deal!', 2000); break; }
      }
    };
    const ch = [{ text: `Sell 1 bag — $${ped.price}`, fn: sale(1) }];
    if (have >= 5) ch.push({ text: `Sell 5 bags — $${ped.price * 5}`, fn: sale(5) });
    if (have >= 2) ch.push({ text: `Sell everything (${have}) — $${ped.price * have}`, fn: sale(have) });
    ch.push({ text: 'Walk away', fn: null });
    D.ask({ speaker: 'Street buyer', text: `"I'll give you $${ped.price} a bag." <small style="opacity:.7">You have ${have} bag${have === 1 ? '' : 's'}. Watch out for cops.</small>`, choices: ch });
  };

  S.update2 = function (dt) {
    stolenCheck(dt);
    const pl = MC.player;
    // buyers call out when you're carrying
    if ((pl.items.drugs || 0) > 0) for (const q of MC.peds.list) {
      if (q.role !== 'addict' || q.dead) continue;
      const d = Math.hypot(q.x - pl.x, q.z - pl.z);
      if (d < 7 && !(q.callT > MC.game.time)) { q.callT = MC.game.time + 15; MC.dialog.say(q, U.pick(['Psst... you got any?', 'Hey! Hey, you holdin\'?', 'Help a brother out?']), 2.5); }
    }
  };
})();

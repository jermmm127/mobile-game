'use strict';
// Life & activities: side jobs (taxi, food delivery, car exports, bounties), street races, stunt jumps,
// hidden collectibles, random street events, fishing, hoops, the gym, clothing + barber shops, properties,
// player stats (strength / stamina / driving / shooting), stamina, nitro and car customization.
(function () {
  const U = MC.U, M = MC.map;
  const L = (MC.life = {});
  const SAVE = 'motorcity.life.v1';
  const S = (L.state = {
    stats: { strength: 8, stamina: 10, driving: 12, shooting: 12 }, followers: 140, posts: [], props: {}, outfit: null,
    tags: [], jumps: [], races: {}, jobs: { taxi: 0, delivery: 0, exports: 0, bounties: 0, races: 0, fish: 0, events: 0 },
    earned: 0, exports: null, exportDay: -1, gymDay: -1, gymToday: 0, lastDay: 0, contacts: {},
  });
  L.load = function () { try { const d = JSON.parse(localStorage.getItem(SAVE) || 'null'); if (d) { Object.assign(S, d); S.stats = Object.assign({ strength: 8, stamina: 10, driving: 12, shooting: 12 }, d.stats); S.jobs = Object.assign({ taxi: 0, delivery: 0, exports: 0, bounties: 0, races: 0, fish: 0, events: 0 }, d.jobs); } } catch (e) { /* ignore */ } };
  L.save = function () { try { const c = Object.assign({}, S, { posts: S.posts.slice(-30).map((p) => Object.assign({}, p, { img: p.keepImg ? p.img : null })) }); localStorage.setItem(SAVE, JSON.stringify(c)); } catch (e) { /* storage full */ } };
  L.reset = function () { try { localStorage.removeItem(SAVE); } catch (e) { /* ignore */ } };
  L.stat = (k) => S.stats[k] || 0;
  const STAT_NAMES = { strength: 'Strength', stamina: 'Stamina', driving: 'Driving', shooting: 'Shooting' };
  L.bump = function (k, amt) {
    const before = Math.floor(S.stats[k] / 5);
    S.stats[k] = U.clamp((S.stats[k] || 0) + amt, 0, 100);
    if (Math.floor(S.stats[k] / 5) > before) MC.hud.toast(`${STAT_NAMES[k]} increased — ${Math.floor(S.stats[k])}/100`, 1600);
  };
  L.earn = function (n, why) { const pl = MC.player; pl.cash += n; S.earned += n; MC.audio && MC.audio.cash(); if (why) MC.hud.toast(`+$${n.toLocaleString()}  ${why}`, 1800); };
  const pay = (n) => { const pl = MC.player; if (pl.cash < n) { MC.hud.toast('Not enough cash', 1000); return false; } pl.cash -= n; MC.audio && MC.audio.cash(); return true; };
  L.pay = pay;
  const busy = () => !!(L.job || L.race || L.mini || (MC.story.busy && MC.story.busy()));
  L.busy = busy;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  function pnodeAt(from, min, max, filter) {
    for (let t = 0; t < 200; t++) {
      const n = M.pnodes[Math.floor(Math.random() * M.pnodes.length)];
      const d = Math.hypot(n.x - from.x, n.z - from.z);
      if (d >= min && d <= max && (!filter || filter(n))) return n;
    }
    return M.pnodes[Math.floor(Math.random() * M.pnodes.length)];
  }
  L.pnodeAt = pnodeAt;

  // ------------------------------------------------------------------ markers (beacon + ring, nav + GPS)
  let beacon = null, ring = null, cpRing = null;
  L.marker = null;
  function makeMarkers(scene) {
    beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 60, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x4cc9f0, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beacon.position.y = 30; beacon.visible = false; scene.add(beacon);
    ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.12, 6, 28), new THREE.MeshBasicMaterial({ color: 0x4cc9f0, transparent: true, opacity: 0.75 }));
    ring.rotation.x = -Math.PI / 2; ring.visible = false; scene.add(ring);
    cpRing = new THREE.Mesh(new THREE.TorusGeometry(5.5, 0.35, 8, 32), new THREE.MeshBasicMaterial({ color: 0xffcc33, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    cpRing.visible = false; scene.add(cpRing);
  }
  function setMarker(x, z, label, opts) {
    opts = opts || {};
    L.marker = { x, z, label, icon: opts.icon || '◆', color: opts.color || '#4cc9f0', small: opts.small, follow: opts.follow, temp: opts.temp, arrive: opts.arrive };
    const col = new THREE.Color(opts.color || '#4cc9f0');
    beacon.material.color.copy(col); ring.material.color.copy(col);
  }
  function clearMarker() { L.marker = null; }
  L.setMarker = setMarker; L.clearMarker = clearMarker;
  function updateMarkers(dt) {
    let mk = L.marker;
    if (mk && mk.follow) { const f = mk.follow; if (f.removed || f.wrecked || MC.player.inCar === f) { L.marker = mk = null; } else { mk.x = f.x; mk.z = f.z; } }
    if (mk && mk.temp !== undefined) { mk.temp -= dt; if (mk.temp <= 0) L.marker = mk = null; }
    if (mk && mk.arrive && Math.hypot(MC.player.x - mk.x, MC.player.z - mk.z) < 12) { MC.hud.toast('Arrived: ' + mk.label, 1200); L.marker = mk = null; }
    beacon.visible = ring.visible = !!mk && !L.race;
    if (mk) {
      beacon.position.set(mk.x, 30, mk.z); ring.position.set(mk.x, M.groundH(mk.x, mk.z) + 0.2 + Math.sin(MC.game.time * 3) * 0.1, mk.z);
      beacon.scale.set(mk.small ? 0.5 : 1, 1, mk.small ? 0.5 : 1); ring.scale.setScalar(mk.small ? 0.6 : 1);
    }
  }

  // ------------------------------------------------------------------ GPS route along the street grid
  L.route = null;
  let routeT = 0;
  function nodeNear(x, z) { return { i: U.clamp(Math.round(x / M.P), 0, M.NX), j: U.clamp(Math.round(z / M.P), 0, M.NZ) }; }
  function computeRoute(from, to) {
    const pts = [{ x: from.x, z: from.z }];
    const shelby = (p) => p.z < -45;
    let a = from, b = to;
    const sh = MC.shelby;
    if (shelby(a) && !shelby(b)) { pts.push({ x: sh.CX, z: Math.min(a.z, -60) }, { x: sh.CX, z: 0 }); a = { x: sh.CX, z: 0 }; }
    const toShelby = !shelby(a) && shelby(b);
    const end = toShelby ? { x: sh.CX, z: 0 } : b;
    if (!shelby(a) || !shelby(b)) {
      const na = nodeNear(a.x, a.z), nb = nodeNear(end.x, end.z);
      pts.push({ x: M.X(na.i), z: M.Z(na.j) });
      // walk along x first on the longer leg, then z (Manhattan, L-shaped with one bend)
      if (Math.abs(nb.i - na.i) >= Math.abs(nb.j - na.j)) pts.push({ x: M.X(nb.i), z: M.Z(na.j) });
      else pts.push({ x: M.X(na.i), z: M.Z(nb.j) });
      pts.push({ x: M.X(nb.i), z: M.Z(nb.j) });
    }
    if (toShelby) pts.push({ x: sh.CX, z: Math.max(b.z, sh.Z0 - 10) });
    pts.push({ x: b.x, z: b.z });
    return pts;
  }
  L.target = function () {
    if (L.race) { const r = L.race, cp = r.cps[Math.min(r.k, r.cps.length - 1)]; return { x: cp.x, z: cp.z, color: '#ffcc33' }; }
    if (L.marker) return { x: L.marker.x, z: L.marker.z, color: L.marker.color };
    if (MC.story.marker) return { x: MC.story.marker.x, z: MC.story.marker.z, color: '#ffcc33' };
    if (MC.game.waypoint) return { x: MC.game.waypoint.x, z: MC.game.waypoint.z, color: '#c77dff' };
    return null;
  };

  // ------------------------------------------------------------------ world props: ramps, courts, fishing, tags, property signs
  const RAMPS = [], TAGS = [], COURTS = [], FISH = [];
  let tagMeshes = [], propMat, tagGeo, tagMat, fishRod = null;
  function buildWorld(scene) {
    propMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const g = new U.Merge();
    const z0 = M.H + M.RW / 2;
    // stunt ramps: [x, z, heading, len, height]
    const defs = [
      [300, z0 + 5, Math.PI / 2, 7, 1.6], [560, z0 + 5, Math.PI / 2, 7, 1.8], [1100, z0 + 5, Math.PI / 2, 8, 2.0],
      [M.X(7), M.Z(4) - 8, Math.PI, 8, 2.0], [M.X(4) + 30, M.Z(14), Math.PI / 2, 8, 1.9], [M.X(2) + 70, M.Z(12), -Math.PI / 2, 7, 1.7],
      [MC.shelby.X0 + 150, -590, Math.PI / 2, 8, 2.2], [MC.shelby.X1 - 160, -735, -Math.PI / 2, 8, 2.4],
    ];
    defs.forEach((d, k) => {
      const [x, z, h, len, ht] = d, fx = Math.sin(h), fz = Math.cos(h);
      const gy = M.groundH(x, z), a = Math.atan2(ht, len), pl = Math.hypot(len, ht);
      const cx = x + fx * len / 2, cz = z + fz * len / 2;
      // ramp deck: box tilted about the right axis
      const m4 = new THREE.Matrix4().makeRotationY(h).multiply(new THREE.Matrix4().makeRotationX(-a));
      m4.setPosition(cx, gy + ht / 2, cz);
      const deck = new THREE.BoxGeometry(3.2, 0.12, pl);
      g.add(deck, k % 2 ? 0xd4a017 : 0xc1121f, m4); deck.dispose();
      for (let s = 0; s < 4; s++) { const t = (s + 1) / 5; g.box(3.0, ht * t, 0.12, 0x555555, x + fx * len * t, gy + ht * t / 2, z + fz * len * t, 0, h, 0); }
      for (const sd of [-1, 1]) for (let s = 0; s < 6; s++) g.box(0.06, 0.13, pl / 6 - 0.05, s % 2 ? 0x111111 : 0xffcc33, x + fx * (len * (s + 0.5) / 6) + Math.cos(h) * sd * 1.6, gy + ht * (s + 0.5) / 6 + 0.07, z + fz * (len * (s + 0.5) / 6) - Math.sin(h) * sd * 1.6, -a * Math.cos(h) * 0, h, 0);
      RAMPS.push({ id: k, x, z, h, fx, fz, len, ht, gy });
    });
    // basketball courts on the riverwalk
    for (const cx of [165, 845]) {
      const cz = z0 + 10, y = 0.16;
      g.box(22, 0.03, 14, 0x2a5d8f, cx, y, cz);
      g.box(8, 0.032, 5.6, 0xb5562b, cx - 7, y + 0.001, cz); g.box(8, 0.032, 5.6, 0xb5562b, cx + 7, y + 0.001, cz);
      for (const [w, d, ox, oz] of [[22, 0.08, 0, -7], [22, 0.08, 0, 7], [0.08, 14, -11, 0], [0.08, 14, 11, 0], [0.08, 14, 0, 0]]) g.box(w, 0.035, d, 0xf2f2f2, cx + ox, y + 0.002, cz + oz);
      const ct = new THREE.TorusGeometry(1.8, 0.04, 4, 24); g.add(ct, 0xf2f2f2, U.mat4(cx, y + 0.02, cz, Math.PI / 2, 0, 0)); ct.dispose();
      for (const s of [-1, 1]) {
        const hx = cx + s * 10.2;
        g.box(0.18, 3.2, 0.18, 0x333333, hx + s * 0.9, y + 1.6, cz);
        g.box(1.0, 0.14, 0.14, 0x333333, hx + s * 0.45, y + 3.15, cz);
        g.box(0.06, 1.05, 1.8, 0xf4f4f4, hx, y + 3.4, cz); g.box(0.07, 0.45, 0.6, 0xc1121f, hx - s * 0.01, y + 3.25, cz);
        const tr = new THREE.TorusGeometry(0.23, 0.02, 6, 16); g.add(tr, 0xff6a00, U.mat4(hx - s * 0.3, y + 3.05, cz, Math.PI / 2, 0, 0)); tr.dispose();
        for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; g.box(0.012, 0.4, 0.012, 0xffffff, hx - s * 0.3 + Math.cos(a) * 0.2, y + 2.85, cz + Math.sin(a) * 0.2, 0, 0, Math.cos(a) * 0.15); }
        M.addCol(hx + s * 0.8, cz - 0.15, hx + s * 1.0, cz + 0.15, 0, 3.2);
        COURTS.push({ hoopX: hx - s * 0.3, hoopY: y + 3.05, hoopZ: cz, ftX: hx - s * 4.6, ftZ: cz, side: s });
      }
    }
    // fishing spots along the rail, each with a bench + bait bucket
    for (const fx of [230, 640, 1000, 1250, 420]) {
      const fz = M.RIVER_Z - 0.9;
      g.box(1.6, 0.45, 0.5, 0x6b4a2a, fx, 0.37, fz - 1.4); g.box(1.6, 0.06, 0.12, 0x5a3a20, fx, 0.75, fz - 1.65);
      g.cyl(0.14, 0.12, 0.28, 0xf2f2f2, fx + 1.1, 0.29, fz - 0.4, 0, 0, 0, 10);
      g.box(0.5, 0.9, 0.05, 0x1d3557, fx - 1.4, 0.6, fz - 0.2); g.box(0.42, 0.3, 0.06, 0xf2f2f2, fx - 1.4, 0.85, fz - 0.2);
      FISH.push({ x: fx, z: fz });
      MC.city.interactions.push({ x: fx, z: fz - 0.2, kind: 'fish', label: 'Go fishing' });
    }
    COURTS.forEach((c, k) => { if (k % 2 === 0) MC.city.interactions.push({ x: c.ftX, z: c.ftZ, kind: 'hoops', court: c, label: 'Shoot hoops — $10 a game' }); });
    const mesh = new THREE.Mesh(g.geometry(), propMat);
    mesh.receiveShadow = true; mesh.castShadow = false;
    scene.add(mesh);
    // collectibles: glowing spray cans tucked around the city
    const r = U.rng(9091);
    tagGeo = new U.Merge();
    tagGeo.cyl(0.09, 0.09, 0.32, 0xff3cac, 0, 0.16, 0, 0, 0, 0, 12); tagGeo.cyl(0.07, 0.09, 0.06, 0xdddddd, 0, 0.35, 0, 0, 0, 0, 12); tagGeo.cyl(0.02, 0.02, 0.04, 0x111111, 0, 0.4, 0, 0, 0, 0, 6);
    tagGeo.box(0.185, 0.12, 0.01, 0xffffff, 0, 0.18, 0.09);
    tagGeo = tagGeo.geometry();
    tagMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    const gc = U.canvas(64, 64), gx = gc.getContext('2d'), gg = gx.createRadialGradient(32, 32, 2, 32, 32, 32);
    gg.addColorStop(0, 'rgba(255,255,255,1)'); gg.addColorStop(1, 'rgba(255,255,255,0)'); gx.fillStyle = gg; gx.fillRect(0, 0, 64, 64);
    const glowT = U.tex(gc);
    const halo = new THREE.SpriteMaterial({ color: 0xff3cac, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, map: glowT });
    let tries = 0;
    while (TAGS.length < 30 && tries++ < 2000) {
      const n = M.pnodes[Math.floor(r() * M.pnodes.length)];
      if (TAGS.some((t) => Math.hypot(t.x - n.x, t.z - n.z) < 110)) continue;
      const x = n.x + r.range(-2.5, 2.5), z = n.z + r.range(-2.5, 2.5);
      if (M.pointBlocked(x, 0.5, z)) continue;
      const id = TAGS.length;
      const m = new THREE.Mesh(tagGeo, tagMat);
      m.position.set(x, M.groundH(x, z) + 0.15, z);
      const sp = new THREE.Sprite(halo); sp.scale.setScalar(1.6); sp.position.y = 0.2; m.add(sp);
      m.visible = false; scene.add(m);
      TAGS.push({ id, x, z, m });
    }
    tagMeshes = TAGS.map((t) => t.m);
    void tagMeshes;
  }

  // ------------------------------------------------------------------ properties
  const PROPS = [
    { id: 'loft', name: 'Midtown Loft', match: /Office Lobby|lobby/i, district: 'midtown', price: 35000, income: 0, safe: true },
    { id: 'penthouse', name: 'Riverfront Penthouse', match: /Office Lobby|lobby/i, district: 'downtown', price: 120000, income: 0, safe: true, followers: 400 },
    { id: 'corkbar', name: 'Corktown Tavern', match: /^Bar$/, district: 'corktown', price: 45000, income: 900 },
    { id: 'club', name: 'The Velvet Room (nightclub)', match: /^Bar$/, district: 'greektown', price: 140000, income: 3200, followers: 900 },
    { id: 'coney', name: 'Eastern Market Coney', match: /Coney/i, district: 'market', price: 30000, income: 650 },
    { id: 'party', name: 'Westside Party Store', match: /shop|Party/i, district: 'westside', price: 25000, income: 500 },
    { id: 'chop', name: 'Rivertown Chop Shop', match: /Warehouse/i, district: 'rivertown', price: 90000, income: 2100 },
    { id: 'wash', name: 'Eastside Car Wash', match: /shop|Party|Coney/i, district: 'eastside', price: 60000, income: 1300 },
  ];
  L.PROPS = PROPS;
  function placeProps() {
    const used = new Set();
    for (const p of PROPS) {
      const cand = MC.city.interiors.filter((it) => {
        if (used.has(it) || !p.match.test(it.name || '')) return false;
        const b = M.blockAt((it.x0 + it.x1) / 2, (it.z0 + it.z1) / 2);
        return b && M.district(b.i, b.j) === p.district;
      });
      const it = cand[0] || MC.city.interiors.find((q) => !used.has(q) && p.match.test(q.name || ''));
      if (!it) continue;
      used.add(it);
      p.x = (it.x0 + it.x1) / 2; p.z = (it.z0 + it.z1) / 2;
      MC.city.interactions.push({ x: p.x, z: p.z, kind: 'property', prop: p, label: p.name + (S.props[p.id] ? '' : ' — for sale') });
    }
  }
  L.income = () => PROPS.reduce((a, p) => a + (S.props[p.id] ? p.income : 0), 0);
  L.sponsor = () => Math.floor(S.followers * 0.04);
  function newDay() {
    S.lastDay = (S.lastDay || 0) + 1;
    const inc = L.income(), sp = L.sponsor();
    if (inc + sp > 0) { MC.player.cash += inc + sp; S.earned += inc + sp; MC.hud.toast(`Daily deposit: +$${(inc + sp).toLocaleString()} (businesses $${inc.toLocaleString()}, sponsors $${sp.toLocaleString()})`, 3200); MC.phone && MC.phone.notify('Bank', `+$${(inc + sp).toLocaleString()} deposited`); }
    S.exportDay = -1;
    L.save();
  }
  function propertyMenu(p) {
    const own = S.props[p.id];
    const ch = [];
    if (!own) ch.push({ text: `Buy for $${p.price.toLocaleString()}`, fn: () => { if (pay(p.price)) { S.props[p.id] = { t: Date.now() }; if (p.followers) S.followers += p.followers; MC.hud.big('PROPERTY ACQUIRED', p.name, 2600); MC.phone && MC.phone.post('auto', `Just bought ${p.name}. Moves only. 🏙️`, 60 + Math.floor(p.price / 800)); L.save(); const it = MC.city.interactions.find((q) => q.prop === p); if (it) it.label = p.name; } } });
    if (own && p.safe) {
      ch.push({ text: 'Sleep until morning (heal + save)', fn: () => sleep() });
      ch.push({ text: 'Change outfit (wardrobe)', fn: () => clothesMenu(true) });
    }
    if (own && p.income) ch.push({ text: `Income: $${p.income.toLocaleString()} per day (auto-deposited at midnight)`, fn: () => {} });
    ch.push({ text: 'Leave', fn: () => {} });
    MC.dialog.ask({ speaker: p.name, text: own ? (p.safe ? 'Home sweet home.' : 'Your business is running smooth.') : `${p.safe ? 'Safehouse' : 'Business'} for sale.${p.income ? ` Makes about $${p.income.toLocaleString()} a day.` : ' Sleep, save and change clothes here.'}`, choices: ch });
  }
  function sleep() {
    const G = MC.game;
    if (G.stars > 0) { MC.hud.toast('Can\'t sleep with cops on your tail', 1400); return; }
    document.body.classList.add('fadeout');
    setTimeout(() => {
      const target = 8, cur = G.tod;
      if (cur > target) newDay();
      G.tod = target; MC.player.hp = 100;
      MC.story.save(); L.save();
      document.body.classList.remove('fadeout');
      MC.hud.big('GOOD MORNING', '8:00 AM — game saved', 2200);
    }, 900);
  }

  // ------------------------------------------------------------------ shops: clothing, barber, gym, gun store
  const COLORS = [['Black', 0x18181b], ['White', 0xf2f2f2], ['Red', 0xc1121f], ['Royal blue', 0x1d4ed8], ['Forest', 0x2d6a4f], ['Gold', 0xd4a017], ['Purple', 0x6a0dad], ['Grey', 0x6c757d], ['Navy', 0x1d3557], ['Pink', 0xff5d8f], ['Olive', 0x4e5b31], ['Tan', 0xc9b38a]];
  L.outfit = function () {
    return Object.assign({ female: false, skin: 0xc68642, shirt: 0xf2f2f2, topStyle: 'tee', print: 0x111111, pants: 0x2c3e66, hair: 0x111111, shoes: 0xf2f2f2, sole: 0xffffff, stripe: 0x111111, jacket: 0x4a2e1a, hairStyle: 'fade', facial: 'beard', eyes: 0x2a1a0e, hat: null, glasses: null, chain: false, watch: true, earring: false, shorts: false, shoeStyle: 'sneaker', backpack: null, scale: 1 }, S.outfit || {});
  };
  function setOutfit(patch) { S.outfit = Object.assign(L.outfit(), patch); MC.player.spawnChar(); L.save(); }
  function pickList(title, items, onPick, back) {
    // paged list of up to 6 choices
    let page = 0;
    const show = () => {
      const per = 6, list = items.slice(page * per, page * per + per).map((it) => ({ text: it[0], fn: () => onPick(it) }));
      if (items.length > per) list.push({ text: 'More…', fn: () => { page = (page + 1) % Math.ceil(items.length / per); setTimeout(show, 30); } });
      list.push({ text: 'Back', fn: () => back && setTimeout(back, 30) });
      MC.dialog.ask({ speaker: title, text: 'Pick one:', choices: list });
    };
    show();
  }
  function clothesMenu(free) {
    const price = (n) => (free ? 0 : n);
    const buy = (n, patch, msg) => { if (price(n) === 0 || pay(price(n))) { setOutfit(patch); MC.hud.toast(msg || 'Looking fresh', 1100); } setTimeout(() => clothesMenu(free), 40); };
    const o = L.outfit();
    MC.dialog.ask({
      speaker: free ? 'Wardrobe' : 'THREADS — Clothing', text: free ? 'Change it up.' : 'What are you shopping for today?',
      choices: [
        { text: 'Tops', fn: () => pickList('Tops', [['T-shirt — $40', 'tee', 40], ['Polo — $70', 'polo', 70], ['Hoodie — $90', 'hoodie', 90], ['Button-up — $110', 'button', 110], ['Tank top — $30', 'tank', 30], ['Tracksuit — $160', 'tracksuit', 160], ['Puffer jacket — $260', 'puffer', 260], ['Suit — $900', 'suit', 900]], (it) => pickList('Color', COLORS.map((c) => [c[0], c[1]]), (cc) => buy(it[2], { topStyle: it[1], shirt: cc[1], top: cc[1], jacket: it[1] === 'suit' ? (o.jacket || 0x1b1b20) : o.jacket }), () => clothesMenu(free)), () => clothesMenu(free)) },
        { text: 'Jackets', fn: () => pickList('Jackets — $180', [['No jacket', null], ['Brown leather', 0x4a2e1a], ['Black leather', 0x161616], ['Denim', 0x3b5b8a], ['Varsity red', 0x9a1f2f], ['Olive bomber', 0x4e5b31], ['Camel coat', 0xa0784a]], (it) => buy(it[1] ? 180 : 0, { jacket: it[1] }), () => clothesMenu(free)) },
        { text: 'Pants & shorts', fn: () => pickList('Pants — $60', [['Dark jeans', 0x2c3e66, false], ['Light jeans', 0x6b8fb8, false], ['Black jeans', 0x18181b, false], ['Khakis', 0xc9b38a, false], ['Joggers grey', 0x6c757d, false], ['Cargo olive', 0x4e5b31, false], ['Shorts denim', 0x3b5b8a, true], ['Shorts black', 0x18181b, true]], (it) => buy(60, { pants: it[1], shorts: it[2], cargo: /Cargo/.test(it[0]) }), () => clothesMenu(free)) },
        { text: 'Shoes', fn: () => pickList('Shoes', [['White sneakers — $120', 'sneaker', 0xf2f2f2, 0x111111, 120], ['Black sneakers — $120', 'sneaker', 0x111111, 0xf2f2f2, 120], ['Red high-tops — $180', 'sneaker', 0xc1121f, 0xf2f2f2, 180], ['Blue runners — $140', 'sneaker', 0x1d4ed8, 0xf2f2f2, 140], ['Work boots — $160', 'boots', 0x6b4a2a, 0x000000, 160], ['Dress shoes — $220', 'dress', 0x111111, 0x111111, 220]], (it) => buy(it[4], { shoeStyle: it[1], shoes: it[2], stripe: it[3], sole: it[1] === 'boots' ? 0x2a2a2a : 0xffffff }), () => clothesMenu(free)) },
        { text: 'Hats & glasses', fn: () => pickList('Accessories', [['No hat', 'hat', null], ['Baseball cap — $35', 'hat', 'cap', 35], ['Cap backwards — $35', 'hat', 'capback', 35], ['Beanie — $30', 'hat', 'beanie', 30], ['Bucket hat — $45', 'hat', 'bucket', 45], ['Sunglasses — $120', 'glasses', 'shades', 120], ['Clear glasses — $90', 'glasses', 'clear', 90], ['No glasses', 'glasses', null]], (it) => { if (it[1] === 'hat' && it[2]) pickList('Hat color', COLORS.map((c) => [c[0], c[1]]), (cc) => buy(it[3], { hat: it[2], capCol: cc[1] }), () => clothesMenu(free)); else buy(it[3] || 0, { [it[1]]: it[2] }); }, () => clothesMenu(free)) },
        { text: 'Jewelry', fn: () => pickList('Jewelry', [['Gold chain — $2,500', 'chain', true, 2500], ['Remove chain', 'chain', false, 0], ['Watch — $800', 'watch', true, 800], ['Gold earring — $400', 'earring', true, 400], ['Remove earring', 'earring', false, 0]], (it) => buy(it[3], { [it[1]]: it[2] }, it[2] ? 'Iced out' : 'Done'), () => clothesMenu(free)) },
        { text: 'Done', fn: () => {} },
      ],
    });
  }
  function barberMenu() {
    const buy = (n, patch) => { if (pay(n)) { setOutfit(patch); MC.hud.toast('Fresh cut', 1100); } setTimeout(barberMenu, 40); };
    MC.dialog.ask({
      speaker: 'Barber', text: 'Have a seat. What we doing today?',
      choices: [
        { text: 'Haircut — $35', fn: () => pickList('Hairstyle', [['Fade', 'fade'], ['Waves', 'waves'], ['Short', 'short'], ['Buzz cut', 'buzz'], ['Afro', 'afro'], ['Curly top', 'curly'], ['Braids', 'braids'], ['Dreads', 'dreads'], ['Long', 'long'], ['Ponytail', 'ponytail'], ['Bun', 'bun'], ['Bald', 'bald']], (it) => buy(35, { hairStyle: it[1] }), barberMenu) },
        { text: 'Hair color — $45', fn: () => pickList('Hair color', [['Black', 0x0f0f10], ['Dark brown', 0x2b1a10], ['Brown', 0x4a2c17], ['Dirty blonde', 0x8a5a2a], ['Blonde', 0xd9b26a], ['Grey', 0x8a8a8a], ['Ginger', 0xa8321e], ['Bleached', 0xeee3c0], ['Blue dye', 0x1d4ed8], ['Pink dye', 0xff5d8f]], (it) => buy(45, { hair: it[1] }), barberMenu) },
        { text: 'Facial hair — $20', fn: () => pickList('Facial hair', [['Full beard', 'beard'], ['Stubble', 'stubble'], ['Goatee', 'goatee'], ['Mustache', 'mustache'], ['Clean shaven', null]], (it) => buy(20, { facial: it[1], beard: false }), barberMenu) },
        { text: 'Done', fn: () => {} },
      ],
    });
  }
  function gunMenu() {
    const pl = MC.player, D = MC.weapons.DEFS;
    const own = (id) => pl.inventory[id].owned;
    const buyGun = (id, n) => { if (own(id)) { MC.hud.toast('You already own that', 900); return; } if (pay(n)) { pl.inventory[id].owned = true; pl.inventory[id].mag = D[id].mag; pl.inventory[id].reserve = D[id].reserve; pl.equip(id); MC.hud.big('NEW WEAPON', D[id].name, 1800); } };
    MC.dialog.ask({
      speaker: 'Motor City Arms', text: 'Looking for something specific?',
      choices: [
        { text: 'Restock all ammo — $150', fn: () => { if (pay(150)) { for (const id of MC.weapons.ORDER) { const d = D[id]; if (d.reserve) pl.inventory[id].reserve = Math.max(pl.inventory[id].reserve, d.reserve); } MC.hud.toast('All weapons restocked', 1200); } } },
        { text: own('revolver') ? 'Heavy Revolver (owned)' : 'Heavy Revolver — $1,200', fn: () => buyGun('revolver', 1200) },
        { text: own('carbine') ? 'Carbine Rifle (owned)' : 'Carbine Rifle — $3,500', fn: () => buyGun('carbine', 3500) },
        { text: 'Taser cartridges x10 — $100', fn: () => { if (pay(100)) { pl.inventory.taser.reserve += 10; MC.hud.toast('+10 taser cartridges', 1000); } } },
        { text: 'Leave', fn: () => {} },
      ],
    });
  }

  // ------------------------------------------------------------------ car customization (auto shops)
  L.customize = function (c) {
    const T = c.T, mods = c.mods;
    const apply = (n, patch, msg) => { if (pay(n)) { Object.assign(mods, patch); c.rebuildModel(); MC.hud.toast(msg, 1200); MC.audio && MC.audio.click(); } setTimeout(() => L.customize(c), 40); };
    MC.dialog.ask({
      speaker: 'Custom Shop — ' + T.name, text: c.owned ? 'Let\'s make it yours.' : 'Heads up: mods on an unregistered car are gone if you lose it.',
      choices: [
        { text: 'Rims — $600', fn: () => pickList('Rims', [['Five-spoke', 'five'], ['Multi-spoke', 'multi'], ['Mesh', 'mesh'], ['Split-spoke', 'split'], ['Steelies', 'steel']], (it) => apply(600, { rim: it[1] }, 'New rims'), () => L.customize(c)) },
        { text: 'Rim color — $300', fn: () => pickList('Rim color', [['Chrome', 0xd0d4d8], ['Gloss black', 0x1a1a1c], ['Gold', 0xd4a017], ['White', 0xf2f2f2], ['Gunmetal', 0x4a4e54], ['Red', 0xc1121f]], (it) => apply(300, { rimCol: it[1] }, 'Rims painted'), () => L.customize(c)) },
        { text: 'Window tint — $250', fn: () => pickList('Tint', [['Light', 0], ['Dark', 1], ['Limo', 2]], (it) => apply(250, { tint: it[1] }, 'Windows tinted'), () => L.customize(c)) },
        { text: 'Neon underglow — $800', fn: () => pickList('Neon', [['Off', null], ['Cyan', 0x00e5ff], ['Pink', 0xff2ec4], ['Green', 0x39ff14], ['Purple', 0x9d4edd], ['Red', 0xff1744], ['White', 0xffffff]], (it) => apply(it[1] ? 800 : 0, { glow: it[1] }, it[1] ? 'Neon installed' : 'Neon removed'), () => L.customize(c)) },
        { text: 'Brake calipers — $200', fn: () => pickList('Calipers', [['Red', 0xd00a0a], ['Yellow', 0xffc300], ['Blue', 0x1d4ed8], ['Green', 0x39b54a]], (it) => apply(200, { caliper: it[1] }, 'Calipers painted'), () => L.customize(c)) },
        { text: c.nitro ? 'Nitro (installed — hold Shift / NOS)' : 'Nitro kit — $3,000', fn: () => { if (c.nitro) { setTimeout(() => L.customize(c), 40); return; } if (pay(3000)) { c.nitro = true; mods.nitro = true; c.nitroFuel = 1; MC.hud.big('NITRO INSTALLED', 'Hold Shift (or NOS) while driving', 2200); } } },
        { text: 'Done', fn: () => {} },
      ],
    });
  };

  // ------------------------------------------------------------------ interactions dispatch (called from game.interact)
  L.interact = function (it) {
    if (!it) return false;
    switch (it.kind) {
      case 'clothes': clothesMenu(false); return true;
      case 'barber': barberMenu(); return true;
      case 'gym': startGym(); return true;
      case 'fish': startFishing(it); return true;
      case 'hoops': startHoops(it.court); return true;
      case 'property': propertyMenu(it.prop); return true;
      case 'ammo': gunMenu(); return true;
      default: return false;
    }
  };

  // ------------------------------------------------------------------ jobs
  L.job = null;
  const JOB_LINES = {
    taxiIn: ['Downtown, and step on it.', 'Take me home, please.', 'Can you get me there fast? I\'m late.', 'Nice ride. Let\'s go.', 'Don\'t take the long way, I know the city.'],
    taxiChat: ['Lions might actually do it this year.', 'This city is coming back, you can feel it.', 'My cousin used to drive a cab. Got robbed twice.', 'You ever been to Belle Isle at night? Beautiful.', 'Is that blood on the seat?', 'They should fix these potholes.', 'Coney or pizza? Debate of the century.'],
    taxiFast: ['Whoa! Slow down!', 'Are you TRYING to kill me?!', 'I want a refund!', 'Jesus! Watch the road!'],
    taxiOk: ['Thanks, keep the change.', 'Five stars, man.', 'Smooth ride. Appreciate you.'],
    taxiBad: ['Worst ride of my life.', 'I\'m reporting you.', 'Never again.'],
  };
  function jobHud(title, sub) { MC.hud.job(title, sub); }
  L.startJob = function (type) {
    const pl = MC.player;
    if (busy()) { MC.hud.toast('Finish what you\'re doing first', 1200); return false; }
    if (MC.game.stars > 0 && type !== 'bounty') { MC.hud.toast('Lose the cops first', 1200); return false; }
    if (type === 'taxi' && (!pl.inCar || pl.inCar.isBike || pl.inCar.T.style === 'convertible' && false)) { MC.hud.toast('Get in a car first (no bikes)', 1400); return false; }
    L.job = { type, stage: 'start', t: 0, chain: 0, earned: 0 };
    if (type === 'taxi') nextFare();
    if (type === 'delivery') nextDelivery();
    if (type === 'bounty') startBounty();
    if (type === 'exports') { L.job = null; MC.phone && MC.phone.open('exports'); return true; }
    MC.audio && MC.audio.click();
    return true;
  };
  L.endJob = function (msg) {
    const j = L.job;
    if (!j) return;
    if (j.ped && !j.ped.removed) { j.ped.keep = false; j.ped.script = null; if (j.ped.inCar && j.ped.inCar === (j.car || null)) dropPassenger(j); }
    if (j.guards) for (const g of j.guards) g.keep = false;
    L.job = null; clearMarker(); jobHud(null);
    if (msg) MC.hud.toast(msg, 2000);
  };
  // --- taxi
  function nextFare() {
    const pl = MC.player, j = L.job;
    const n = pnodeAt(pl, 60, 220);
    const p = new MC.peds.Ped({ x: n.x, z: n.z, role: 'walker' });
    p.keep = true; p.brave = false;
    p.script = (dt, me) => {
      if (j.stage === 'pickup') {
        const car = MC.player.inCar;
        me.h = Math.atan2(MC.player.x - me.x, MC.player.z - me.z);
        me.scriptAim = car && dist(car, me) < 30 ? 3 : 4;
        if (car && dist(car, me) < 8 && car.speed < 2.5) { j.stage = 'boarding'; }
        me.speed = 0;
        return true;
      }
      if (j.stage === 'boarding') {
        const car = MC.player.inCar;
        if (!car) { j.stage = 'pickup'; return true; }
        const d = dist(car, me);
        me.scriptAim = 0;
        if (d > 1.8) { me.moveToward(car.x, car.z, 2.6, dt); return true; }
        boardPassenger(j, me, car);
        return true;
      }
      return false;
    };
    j.ped = p; j.stage = 'pickup'; j.t = 0;
    setMarker(n.x, n.z, 'Passenger', { color: '#ffd60a', icon: '🙋' });
    jobHud('TAXI — RIDE313', 'Pick up the passenger waving at the yellow marker');
    MC.phone && MC.phone.notify('Ride313', 'New fare nearby. Go pick them up.');
  }
  function boardPassenger(j, p, car) {
    p.inCar = car; p.char.group.visible = car.seat && car.driverMesh ? true : false; p.script = null;
    j.car = car; j.stage = 'ride'; j.dmg0 = car.hp;
    const d = pnodeAt(MC.player, 260, 720);
    j.dest = { x: d.x, z: d.z };
    const km = dist(MC.player, d);
    j.limit = km / 8.5 + 18; j.t = 0; j.km = km;
    setMarker(d.x, d.z, 'Drop-off', { color: '#ffd60a', icon: '🏁' });
    MC.dialog.subtitle('Passenger', U.pick(JOB_LINES.taxiIn), 3);
    j.chatT = U.rand(10, 18); j.yellT = 0;
  }
  function dropPassenger(j) {
    const p = j.ped, car = j.car;
    if (!p || p.removed || !car) return;
    p.inCar = null;
    const fx = Math.sin(car.h), fz = Math.cos(car.h), rx = -fz, rz = fx;
    p.exitCar(car.x + rx * (car.W / 2 + 0.8), car.z + rz * (car.W / 2 + 0.8));
    p.char.group.scale.setScalar(p.char.scale); p.char.group.rotation.set(0, 0, 0);
    p.state = 'walk'; p.keep = false; p.angry = false; p.brave = false;
  }
  function seatPassenger(p, car, dt) {
    if (!car.seat || !car.driverMesh) return;
    const ch = p.char, g = ch.group, sc = MC.seatChar(ch, car.seat);
    const back = car.T.roof > 1.15 && car.T.style !== 'pickup' && car.T.style !== 'convertible';
    const sx = back ? -0.36 : -car.seat.x, sz = car.seat.z - (back ? 0.9 : 0);
    const fx = Math.sin(car.h), fz = Math.cos(car.h), rx = -fz, rz = fx;
    g.position.set(car.x - rx * sx + fx * sz, car.y + sc.y, car.z - rz * sx + fz * sz);
    g.rotation.set(0, car.h, 0, 'YXZ'); g.scale.setScalar(sc.s * ch.scale);
    ch.animate(dt, 0, 5, 0);
  }
  function updateTaxi(dt) {
    const j = L.job, pl = MC.player;
    if (!j.ped || j.ped.removed || j.ped.dead) { L.endJob('Passenger is gone — fare cancelled'); return; }
    if (j.stage === 'pickup' || j.stage === 'boarding') {
      j.t += dt;
      if (!pl.inCar) jobHud('TAXI — RIDE313', 'Get back in a car to pick up the fare');
      if (j.t > 150) L.endJob('The passenger found another ride');
      return;
    }
    if (j.stage === 'ride') {
      const car = j.car;
      j.t += dt;
      seatPassenger(j.ped, car, dt);
      const left = j.limit - j.t;
      jobHud('TAXI — RIDE313', `Drive to the drop-off · ${Math.max(0, Math.ceil(left))}s · ${Math.round(dist(pl, j.dest))} m`);
      if (car.wrecked || car.hp <= 0) { dropPassenger(j); L.endJob('You wrecked the cab. Fare lost.'); return; }
      if (pl.inCar !== car) { j.outT = (j.outT || 0) + dt; if (j.outT > 8) { dropPassenger(j); L.endJob('You abandoned your passenger'); } return; }
      j.outT = 0;
      j.chatT -= dt;
      if (j.chatT <= 0) { j.chatT = U.rand(14, 24); MC.dialog.subtitle('Passenger', U.pick(JOB_LINES.taxiChat), 3.2); }
      j.yellT -= dt;
      const hit = j.dmg0 - car.hp;
      if (hit > 12 && j.yellT <= 0) { j.yellT = 6; j.dmg0 = car.hp; j.rough = (j.rough || 0) + 1; MC.dialog.subtitle('Passenger', U.pick(JOB_LINES.taxiFast), 2.4); if (j.rough >= 5) { car.vx *= 0.3; car.vz *= 0.3; dropPassenger(j); j.ped.panic && j.ped.panic(car.x, car.z, 10); L.endJob('Your passenger bailed out!'); return; } }
      if (dist(pl, j.dest) < 9 && car.speed < 2.5) {
        const base = Math.round(18 + j.km * 0.11), tip = Math.round(Math.max(0, left) * 1.2 * Math.max(0, 1 - (j.rough || 0) * 0.3));
        dropPassenger(j);
        MC.dialog.subtitle('Passenger', U.pick(tip > 15 ? JOB_LINES.taxiOk : JOB_LINES.taxiBad), 2.5);
        L.earn(base + tip, `Fare $${base} + tip $${tip}`);
        S.jobs.taxi++; j.earned += base + tip; j.chain++;
        L.bump('driving', 0.6);
        if (j.chain % 5 === 0) { L.earn(250, `${j.chain} fares in a row bonus`); }
        j.ped = null; j.car = null;
        clearMarker();
        jobHud('TAXI — RIDE313', 'Looking for the next fare…');
        j.stage = 'wait'; j.t = 0;
      }
      return;
    }
    if (j.stage === 'wait') { j.t += dt; if (j.t > 3) nextFare(); }
  }
  // --- food delivery
  function nextDelivery() {
    const pl = MC.player, j = L.job;
    const kitchens = MC.city.interactions.filter((it) => it.kind === 'food');
    kitchens.sort((a, b) => dist(a, pl) - dist(b, pl));
    const k = kitchens[Math.min(kitchens.length - 1, Math.floor(Math.random() * 2))];
    if (!k) { L.endJob('No restaurants nearby'); return; }
    j.stage = 'pickup'; j.kitchen = k; j.t = 0;
    setMarker(k.x, k.z, 'Pick up order', { color: '#ff7b25', icon: '🥡', small: true });
    jobHud('DELIVERY — DASH313', 'Pick up the order at the diner counter');
  }
  function updateDelivery(dt) {
    const j = L.job, pl = MC.player;
    j.t += dt;
    if (j.stage === 'pickup') {
      if (dist(pl, j.kitchen) < 2.4 && !pl.inCar) {
        const homes = MC.city.interiors.filter((it) => /House|Lake House/.test(it.name || ''));
        let best = null;
        for (let t = 0; t < 60; t++) { const h = U.pick(homes); const d = Math.hypot((h.x0 + h.x1) / 2 - pl.x, (h.z0 + h.z1) / 2 - pl.z); if (d > 180 && d < 650) { best = h; break; } }
        best = best || U.pick(homes);
        const n = M.nearestPNode((best.x0 + best.x1) / 2, (best.z0 + best.z1) / 2);
        const p = M.pnodes[n];
        j.dest = { x: p.x, z: p.z }; j.km = dist(pl, p);
        j.limit = j.km / 7.5 + 30; j.t = 0; j.stage = 'deliver';
        setMarker(p.x, p.z, 'Customer', { color: '#ff7b25', icon: '🏠' });
        MC.hud.toast('Order picked up — keep it hot!', 1400);
        MC.audio && MC.audio.click();
      }
      if (j.t > 200) L.endJob('Order cancelled');
      else jobHud('DELIVERY — DASH313', 'Pick up the order at the diner counter');
      return;
    }
    if (j.stage === 'deliver') {
      const left = j.limit - j.t;
      jobHud('DELIVERY — DASH313', `Deliver the food · ${Math.max(0, Math.ceil(left))}s · ${Math.round(dist(pl, j.dest))} m`);
      if (dist(pl, j.dest) < 6 && (!pl.inCar || pl.inCar.speed < 3)) {
        const base = Math.round(30 + j.km * 0.07), tip = left > 0 ? Math.round(10 + left * 0.8) : 0;
        L.earn(base + tip, left > 0 ? `Delivery $${base} + tip $${tip}` : `Late delivery $${base}`);
        S.jobs.delivery++; j.chain++;
        if (j.chain % 5 === 0) L.earn(200, `${j.chain} deliveries streak`);
        clearMarker(); j.stage = 'wait'; j.t = 0;
        jobHud('DELIVERY — DASH313', 'Next order coming in…');
      }
      return;
    }
    if (j.stage === 'wait' && j.t > 2.5) nextDelivery();
  }
  // --- bounties
  const BOUNTY_NAMES = ['"Slim" Darnell Hayes', 'Marco "Fingers" Ruiz', 'Big Tony Kowal', 'Keisha "Ghost" Monroe', 'Rocco Lanza', 'Dwayne "D-Money" Price', 'Victor Petrov', 'Lil Nate'];
  function startBounty() {
    const pl = MC.player, j = L.job;
    const n = pnodeAt(pl, 280, 650, (q) => { const b = M.blockAt(q.x, q.z); return b && M.gangAt(b.i, b.j); });
    const gang = M.gangAtPos(n.x, n.z) || U.pick(Object.keys(M.GANGS));
    const tgt = new MC.peds.Ped({ role: 'gang', gang, x: n.x, z: n.z, armed: 'pistol', charOpts: { jacket: 0x111111, glasses: 'shades', chain: true } });
    tgt.keep = true; tgt.state = 'idle'; tgt.home = { x: n.x, z: n.z, h: 0 };
    j.ped = tgt; j.name = U.pick(BOUNTY_NAMES); j.reward = U.randi(15, 40) * 100; j.stage = 'hunt';
    j.guards = [];
    for (let k = 0; k < 2; k++) { const g = new MC.peds.Ped({ role: 'gang', gang, x: n.x + U.rand(-3, 3), z: n.z + U.rand(-3, 3) }); g.keep = true; g.state = 'idle'; g.home = { x: g.x, z: g.z, h: 0 }; j.guards.push(g); }
    setMarker(n.x + U.rand(-25, 25), n.z + U.rand(-25, 25), 'Bounty area', { color: '#ff3355', icon: '🎯' });
    jobHud('BOUNTY — ' + j.name, `Wanted dead or alive: $${j.reward.toLocaleString()} (alive pays double — use the taser)`);
    MC.phone && MC.phone.notify('Bail Bonds', `${j.name} skipped bail. $${j.reward.toLocaleString()} reward.`);
  }
  function updateBounty() {
    const j = L.job, pl = MC.player, t = j.ped;
    if (!t || t.removed) { L.endJob('The bounty slipped away'); return; }
    const d = dist(pl, t);
    if (d < 70 && j.stage === 'hunt') { setMarker(t.x, t.z, j.name, { color: '#ff3355', icon: '🎯', small: true }); j.stage = 'close'; }
    if (j.stage === 'close') { L.marker.x = t.x; L.marker.z = t.z; if (d < 25 && t.state === 'idle' && !t.stunT) { t.state = 'fight'; for (const g of j.guards) if (!g.dead) g.state = 'fight'; MC.dialog.say(t, 'Bounty hunter! Light him up!', 2.5); } }
    if (t.dead) { L.earn(j.reward, `Bounty: ${j.name} (dead)`); S.jobs.bounties++; MC.phone && MC.phone.news(`Wanted fugitive ${j.name} killed in shootout`); L.endJob(); return; }
    if (t.stunT > 0 && d < 2.6) { L.prompt = 'Cuff ' + j.name; L.onUse = () => { t.cuffed = true; t.stunT = 0.01; L.earn(j.reward * 2, `Bounty: ${j.name} (alive)`); S.jobs.bounties++; MC.phone && MC.phone.news(`Fugitive ${j.name} brought in alive by a local bounty hunter`); setTimeout(() => t.despawn && !t.removed && t.despawn(), 1500); L.endJob(); }; }
    jobHud('BOUNTY — ' + j.name, t.stunT > 0 ? 'Tased! Get close and press USE / E to cuff' : `Dead: $${j.reward.toLocaleString()} · Alive (taser + cuff): $${(j.reward * 2).toLocaleString()}`);
  }
  // --- car exports
  L.exportsList = function () {
    const day = S.lastDay || 0;
    if (!S.exports || S.exportDay !== day) {
      const pool = MC.TRAFFIC_TYPES.filter((k) => !MC.CARS[k].bike && k !== 'bus' && k !== 'taxi');
      const list = [];
      while (list.length < 3) { const k = U.pick(pool); if (!list.find((q) => q.type === k)) list.push({ type: k, price: Math.round(MC.CARS[k].value * 0.3 / 50) * 50 + 400, done: false }); }
      S.exports = list; S.exportDay = day;
    }
    return S.exports;
  };
  L.dock = { x: M.X(12) + 50, z: M.H + M.RW / 2 + 9 };
  function updateExports() {
    const pl = MC.player, c = pl.inCar;
    if (!c || busy() || !S.exports) return;
    const want = S.exports.find((q) => q.type === c.type && !q.done);
    if (!want) { if (L.exportHint) { L.exportHint = false; if (L.marker && L.marker.export) clearMarker(); } return; }
    if (!L.marker) { setMarker(L.dock.x, L.dock.z, 'Export dock', { color: '#38b000', icon: '🚢' }); L.marker.export = true; L.exportHint = true; MC.hud.toast(`${c.T.name} is on the export list — take it to the docks`, 2200); }
    if (dist(pl, L.dock) < 10 && c.speed < 3) {
      if (MC.game.stars > 0) { MC.hud.toast('Lose the cops before you export', 1200); return; }
      const amt = Math.round(want.price * U.clamp(c.hp / c.maxHp, 0.35, 1));
      want.done = true; S.jobs.exports++;
      pl.exitCar(true);
      c.storyCar = false; c.owned = false; c.remove();
      clearMarker(); L.exportHint = false;
      L.earn(amt, `Exported ${c.T.name}`);
      MC.hud.big('CAR EXPORTED', `$${amt.toLocaleString()}`, 2000);
      L.save();
    }
  }

  // ------------------------------------------------------------------ street races
  const RACES = [
    { id: 'jeff', name: 'Jefferson Sprint', entry: 500, laps: 1, nodes: [[1, 14], [6, 14], [6, 12], [11, 12], [11, 14], [13, 14]] },
    { id: 'dt', name: 'Downtown Circuit', entry: 1000, laps: 2, nodes: [[6, 9], [9, 9], [9, 12], [6, 12], [6, 9]] },
    { id: 'west', name: 'Westside Dash', entry: 750, laps: 1, nodes: [[1, 3], [1, 8], [4, 8], [4, 5], [3, 5], [3, 11], [0, 11]] },
    { id: 'eight', name: '8 Mile Drag', entry: 2000, laps: 1, nodes: [[0, 0], [14, 0]] },
    { id: 'east', name: 'Eastside Gauntlet', entry: 1500, laps: 1, nodes: [[10, 2], [13, 2], [13, 7], [10, 7], [10, 10], [12, 10], [12, 13]] },
  ];
  L.RACES = RACES;
  const startPos = (r) => { const a = r.nodes[0], b = r.nodes[1]; const dx = Math.sign(b[0] - a[0]), dz = Math.sign(b[1] - a[1]); return { x: M.X(a[0]) + dx * 16 + -dz * 3, z: M.Z(a[1]) + dz * 16 + dx * 3, h: Math.atan2(dx, dz), dx, dz }; };
  function startRace(r) {
    const pl = MC.player, c = pl.inCar;
    if (!c) return;
    if (MC.game.stars > 0) { MC.hud.toast('Lose the cops first', 1200); return; }
    if (!pay(r.entry)) return;
    const sp = startPos(r);
    const cps = [];
    for (let l = 0; l < r.laps; l++) for (let k = 1; k < r.nodes.length; k++) { if (l > 0 && k === 1 && r.nodes[0][0] === r.nodes[r.nodes.length - 1][0] && r.nodes[0][1] === r.nodes[r.nodes.length - 1][1]) { /* loop */ } cps.push({ x: M.X(r.nodes[k][0]), z: M.Z(r.nodes[k][1]) }); }
    if (r.laps > 1 && r.nodes[0][0] === r.nodes[r.nodes.length - 1][0]) { /* closed loop already ends at start */ }
    // clear traffic near the grid
    for (const o of MC.veh.cars.slice()) if (o !== c && !o.owned && !o.storyCar && Math.hypot(o.x - sp.x, o.z - sp.z) < 45) { if (o.driver) o.driver.despawn(); o.remove(); }
    c.place(sp.x, sp.z, sp.h); c.vx = c.vz = 0;
    const racers = [];
    const pool = ['stallion', 'sting', 'kaze', 'brute', 'voltaire', 'spectre', 'ronin'];
    for (let k = 0; k < 3; k++) {
      const type = U.pick(pool);
      const o = new MC.veh.Car(type, { mode: 'race' });
      const back = 8 * (k + 1), side = k % 2 ? 0 : -6;
      o.place(sp.x - sp.dx * back - sp.dz * side * -1 + (k === 0 ? 0 : 0), sp.z - sp.dz * back + sp.dx * side, sp.h);
      o.driver = MC.peds.spawnDriver(o); o.storyCar = true; o.k = 0; o.done = false; o.skill = U.rand(0.92, 1.04);
      racers.push(o);
    }
    L.race = { r, cps, k: 0, racers, t: -3.5, place: 0, pot: r.entry * 4, car: c };
    MC.hud.big(r.name.toUpperCase(), `${r.laps > 1 ? r.laps + ' laps · ' : ''}${cps.length} checkpoints · pot $${(r.entry * 4).toLocaleString()}`, 2600);
  }
  function raceProgress(k, x, z, cps) { const cp = cps[Math.min(k, cps.length - 1)]; return k * 100000 - Math.hypot(cp.x - x, cp.z - z); }
  function updateRace(dt) {
    const R = L.race, pl = MC.player;
    R.t += dt;
    const c = R.car;
    if (R.t < 0) {
      c.vx = c.vz = 0; for (const o of R.racers) o.vx = o.vz = 0;
      const n = Math.ceil(-R.t);
      if (n !== R.lastN) { R.lastN = n; MC.hud.big(n > 3 ? 'GET READY' : String(Math.min(3, n)), '', 700); MC.audio && MC.audio.click(); }
    } else if (!R.go) { R.go = true; MC.hud.big('GO!', '', 700); }
    const cp = R.cps[R.k];
    if (cp) {
      cpRing.visible = true; cpRing.position.set(cp.x, 3.5, cp.z);
      const nx = R.cps[R.k + 1] || cp; cpRing.rotation.y = Math.atan2(nx.x - cp.x, nx.z - cp.z) + Math.PI / 2;
      cpRing.scale.setScalar(1 + Math.sin(MC.game.time * 5) * 0.05);
      if (dist(pl, cp) < 13 && R.t > 0) { R.k++; MC.audio && MC.audio.click(); if (R.k >= R.cps.length) return finishRace(); }
    }
    // AI racers drive checkpoint to checkpoint
    if (R.t >= 0) for (const o of R.racers) {
      if (o.removed || o.wrecked || o.done) continue;
      const t = R.cps[o.k];
      const d = Math.hypot(t.x - o.x, t.z - o.z);
      if (d < 12) { o.k++; if (o.k >= R.cps.length) { o.done = true; R.place++; o.vx *= 0.5; o.vz *= 0.5; continue; } }
      const tt = R.cps[o.k];
      const want = Math.atan2(tt.x - o.x, tt.z - o.z), diff = U.angDiff(o.h, want);
      const sp = o.speed;
      const myP = raceProgress(o.k, o.x, o.z, R.cps), plP = raceProgress(R.k, pl.x, pl.z, R.cps);
      o.tune = U.clamp(o.skill + (plP - myP) * 0.0009, 0.82, 1.16);
      const brake = Math.abs(diff) > 0.45 && sp > 16 ? -1 : 1;
      o.physics(dt, brake, U.clamp(diff * 2.6, -1, 1), Math.abs(diff) > 1.0 && sp > 10);
      // unstick
      if (sp < 1.5) { o.stuck = (o.stuck || 0) + dt; if (o.stuck > 3) { o.place(o.x, o.z, want); o.vx = Math.sin(want) * 6; o.vz = Math.cos(want) * 6; o.stuck = 0; } } else o.stuck = 0;
    }
    // position
    const myP = raceProgress(R.k, pl.x, pl.z, R.cps);
    let pos = 1 + R.place;
    for (const o of R.racers) if (!o.done && !o.wrecked && raceProgress(o.k, o.x, o.z, R.cps) > myP) pos++;
    R.pos = pos;
    jobHud(R.r.name.toUpperCase(), `Position ${pos}/4 · Checkpoint ${Math.min(R.k + 1, R.cps.length)}/${R.cps.length} · ${Math.max(0, R.t).toFixed(1)}s`);
    if (!pl.inCar || pl.inCar !== c) { R.outT = (R.outT || 0) + dt; if (R.outT > 6) endRace('Disqualified — you left your car'); } else R.outT = 0;
    if (c.wrecked) endRace('Your car is wrecked — race over');
  }
  function finishRace() {
    const R = L.race, pos = 1 + R.place;
    const prize = pos === 1 ? R.pot : pos === 2 ? Math.round(R.pot * 0.35) : 0;
    const best = S.races[R.r.id];
    if (pos === 1 && (!best || R.t < best)) S.races[R.r.id] = +R.t.toFixed(1);
    if (pos === 1) { S.jobs.races++; MC.phone && MC.phone.post('auto', `Took 1st at the ${R.r.name}. ${R.t.toFixed(1)}s 🏁🔥`, 120); L.bump('driving', 3); }
    if (prize) L.earn(prize, pos === 1 ? 'Race winnings' : '2nd place cut');
    MC.hud.big(pos === 1 ? 'YOU WIN!' : `FINISHED ${pos}${['st', 'nd', 'rd', 'th'][Math.min(3, pos - 1)]}`, `${R.t.toFixed(1)}s${prize ? ' · +$' + prize.toLocaleString() : ''}`, 3000);
    endRace();
  }
  function endRace(msg) {
    const R = L.race;
    if (!R) return;
    for (const o of R.racers) { if (o.removed) continue; o.storyCar = false; if (!o.wrecked) { o.mode = 'parked'; } }
    L.race = null; cpRing.visible = false; jobHud(null);
    if (msg) MC.hud.big('RACE OVER', msg, 2400);
    L.save();
  }

  // ------------------------------------------------------------------ stunt jumps (ramp physics + slow-mo)
  function updateRamps(dt) {
    const pl = MC.player, c = pl.inCar;
    if (!c) return;
    for (const r of RAMPS) {
      const dx = c.x - r.x, dz = c.z - r.z;
      const along = dx * r.fx + dz * r.fz, lat = dx * r.fz - dz * r.fx;
      const onIt = along > -0.5 && along < r.len && Math.abs(lat) < 1.9;
      const vAlong = c.vx * r.fx + c.vz * r.fz;
      if (onIt && vAlong > 3 && !c.airborne) {
        c.onRamp = true;
        c.y = r.gy + U.clamp(along / r.len, 0, 1) * r.ht;
        c.group.position.y = c.y; c.group.rotation.x = -Math.atan2(r.ht, r.len) * Math.cos(U.angDiff(c.h, r.h));
        if (along > r.len - 0.6) {
          c.onRamp = false;
          if (vAlong > 13) {
            c.vy = Math.min(13, vAlong * 0.42); c.airborne = true;
            const t0 = MC.game.time, sx = c.x, sz = c.z;
            L.slowmo = 0.45;
            c.onLand = (car) => {
              L.slowmo = 0;
              const len = Math.hypot(car.x - sx, car.z - sz);
              if (!car.wrecked && pl.inCar === car && len > 14) {
                const first = !S.jumps.includes(r.id);
                if (first) { S.jumps.push(r.id); L.earn(500, `Stunt jump ${S.jumps.length}/${RAMPS.length}`); if (S.jumps.length === RAMPS.length) { L.earn(10000, 'All stunt jumps!'); } L.save(); }
                MC.hud.big(first ? 'UNIQUE STUNT!' : 'NICE JUMP', `${len.toFixed(1)} m · ${(MC.game.time - t0).toFixed(1)} s air`, 1800);
                L.bump('driving', 1);
                S.followers += first ? 25 : 3;
              }
            };
          } else c.y = r.gy;
        }
        return;
      }
    }
    if (c.onRamp) { c.onRamp = false; }
  }

  // ------------------------------------------------------------------ collectibles
  function updateTags(dt) {
    const pl = MC.player, t = MC.game.time;
    for (const g of TAGS) {
      if (S.tags.includes(g.id)) { g.m.visible = false; continue; }
      const d = Math.hypot(g.x - pl.x, g.z - pl.z);
      g.m.visible = d < 90;
      if (!g.m.visible) continue;
      g.m.rotation.y = t * 2; g.m.position.y = M.groundH(g.x, g.z) + 0.2 + Math.sin(t * 3 + g.id) * 0.08;
      if (d < 1.6 || (pl.inCar && d < 3)) {
        S.tags.push(g.id); g.m.visible = false;
        L.earn(250, `Spray can ${S.tags.length}/${TAGS.length}`);
        MC.hud.big('SPRAY CAN FOUND', `${S.tags.length} / ${TAGS.length}`, 1600);
        if (S.tags.length === TAGS.length) { L.earn(25000, 'All 30 spray cans!'); MC.phone && MC.phone.post('auto', 'Found every hidden spray can in the city. Ask me anything. 🎨', 500); }
        L.save();
      }
    }
  }
  L.tags = TAGS; L.ramps = RAMPS;

  // ------------------------------------------------------------------ minigames: fishing, hoops, gym
  L.mini = null;
  const FISH_TYPES = [['Yellow perch', 15, 30], ['Walleye', 45, 22], ['Smallmouth bass', 35, 22], ['Channel catfish', 30, 15], ['Muskie', 140, 5], ['Lake sturgeon', 320, 2], ['Old boot', 0, 4]];
  function startFishing(it) {
    const pl = MC.player;
    if (busy()) return;
    pl.busy = true; pl.x = it.x; pl.z = it.z - 0.5; pl.h = 0; pl.camYaw = Math.PI * 0.85;
    L.mini = { type: 'fish', stage: 'wait', t: U.rand(3, 8), prog: 0, ten: 0.2, pull: 0 };
    if (!fishRod) {
      const g = new U.Merge();
      g.cyl(0.012, 0.006, 2.2, 0x2a2a2a, 0, 0, 1.1, Math.PI / 2, 0, 0, 6); g.cyl(0.02, 0.02, 0.05, 0x888888, 0.03, -0.02, 0.15, 0, 0, Math.PI / 2, 8);
      g.cyl(0.002, 0.002, 2.6, 0xeeeeee, 0, -1.2, 2.2, 0.4, 0, 0, 3);
      fishRod = new THREE.Mesh(g.geometry(), propMat);
    }
    pl.char.setWeapon(fishRod);
    MC.hud.mini('FISHING', 'Wait for a bite…', null);
  }
  function startHoops(court) {
    const pl = MC.player;
    if (busy()) return;
    if (!pay(10)) return;
    pl.busy = true; pl.x = court.ftX; pl.z = court.ftZ; pl.h = Math.atan2(court.hoopX - pl.x, court.hoopZ - pl.z); pl.camYaw = pl.h;
    L.mini = { type: 'hoops', court, shots: 0, made: 0, streak: 0, m: 0, dir: 1, ball: null, cool: 0 };
    MC.hud.mini('HOOPS', 'Press USE / E when the marker is in the green — 10 shots', { m: 0, zone: 0.25 });
  }
  function startGym() {
    const pl = MC.player;
    if (busy()) return;
    const day = S.lastDay || 0;
    if (S.gymDay !== day) { S.gymDay = day; S.gymToday = 0; }
    if (S.gymToday >= 3) { MC.hud.toast('Your muscles need rest — come back tomorrow', 1600); return; }
    if (!pay(40)) return;
    pl.busy = true;
    L.mini = { type: 'gym', t: 10, reps: 0, last: 0 };
    MC.hud.mini('BENCH PRESS', 'Tap USE / E as fast as you can!', { m: 0, zone: 0 });
  }
  function endMini(msg) {
    const pl = MC.player;
    pl.busy = false;
    if (L.mini && L.mini.ball) MC.scene.remove(L.mini.ball);
    if (L.mini && L.mini.type === 'fish') pl.equip(pl.weapon, true);
    L.mini = null; MC.hud.mini(null);
    if (msg) MC.hud.toast(msg, 1800);
  }
  L.endMini = endMini;
  function updateMini(dt) {
    const I = MC.input, mi = L.mini, pl = MC.player;
    const press = I.consume('KeyE') || I.consume('Fire');
    const held = I.down('KeyE') || I.fire;
    if (I.consume('Escape') || I.consume('KeyF') || pl.dead || pl.hp < 30 && mi.type !== 'gym') { endMini('Stopped'); return; }
    if (mi.type === 'fish') {
      pl.char.animate(dt, 0, 5, 0);
      if (mi.stage === 'wait') { mi.t -= dt; if (mi.t <= 0) { mi.stage = 'bite'; mi.t = 1.1; MC.hud.mini('FISHING', '❗ BITE! Press USE / E now!', null); MC.audio && MC.audio.click(); } if (press) { mi.t = U.rand(3, 7); MC.hud.toast('Too early — recast', 800); } }
      else if (mi.stage === 'bite') { mi.t -= dt; if (press) { mi.stage = 'reel'; mi.fish = pickFish(); mi.prog = 0.05; mi.ten = 0.3; } else if (mi.t <= 0) { mi.stage = 'wait'; mi.t = U.rand(3, 7); MC.hud.mini('FISHING', 'It got away. Wait for another bite…', null); } }
      else if (mi.stage === 'reel') {
        mi.pull += dt * (1.5 + Math.random() * 3);
        const surge = (Math.sin(mi.pull) * 0.5 + 0.5) * (0.25 + mi.fish[2] * 0) + (mi.fish[1] > 100 ? 0.25 : 0);
        if (held) { mi.prog += dt * 0.16; mi.ten += dt * (0.32 + surge); } else { mi.prog -= dt * 0.05; mi.ten -= dt * 0.55; }
        mi.ten = U.clamp(mi.ten, 0, 1.05); mi.prog = U.clamp(mi.prog, 0, 1);
        MC.hud.mini('REEL IT IN', 'Hold USE / E to reel — let go when the line is red', { m: mi.prog, ten: mi.ten });
        if (mi.ten >= 1) { endMini('Snap! The line broke'); return; }
        if (mi.prog <= 0) { endMini('It shook the hook'); return; }
        if (mi.prog >= 1) {
          const f = mi.fish; S.jobs.fish++;
          if (f[1]) L.earn(f[1], `Caught a ${f[0]}`); else MC.hud.toast('You reeled in… an old boot', 1500);
          if (f[1] >= 140) { MC.hud.big('TROPHY CATCH', f[0], 2200); MC.phone && MC.phone.post('auto', `Pulled a ${f[0]} out of the Detroit River 🎣`, 80); }
          mi.stage = 'wait'; mi.t = U.rand(4, 9); MC.hud.mini('FISHING', 'Recast… wait for a bite (F to stop)', null);
        }
      }
      return;
    }
    if (mi.type === 'hoops') {
      pl.char.animate(dt, 0, 0, 0);
      mi.cool -= dt;
      const speed = 1.1 + mi.streak * 0.25, zone = Math.max(0.1, 0.26 - mi.streak * 0.03);
      mi.m += mi.dir * dt * speed; if (mi.m > 1) { mi.m = 1; mi.dir = -1; } if (mi.m < 0) { mi.m = 0; mi.dir = 1; }
      MC.hud.mini(`HOOPS  ${mi.made}/${mi.shots}`, 'Press USE / E in the green zone', { m: mi.m, zone });
      if (mi.ball) {
        const b = mi.ball, k = b.userData; k.t += dt * 1.4;
        const t = Math.min(1, k.t), c = mi.court;
        b.position.set(U.lerp(k.x0, c.hoopX + (k.miss ? k.mx : 0), t), U.lerp(k.y0, c.hoopY + 0.15, t) + Math.sin(t * Math.PI) * 2.2, U.lerp(k.z0, c.hoopZ + (k.miss ? k.mz : 0), t));
        if (k.t >= 1.35) { MC.scene.remove(b); mi.ball = null; if (mi.shots >= 10) { const prize = mi.made * 15 + (mi.made >= 8 ? 100 : 0); if (prize) L.earn(prize, `${mi.made}/10 from the line`); L.bump('stamina', mi.made * 0.2); endMini(mi.made >= 8 ? 'Splash brothers!' : 'Good run'); } }
        return;
      }
      if (press && mi.cool <= 0) {
        const make = Math.abs(mi.m - 0.5) < zone / 2;
        mi.shots++; if (make) { mi.made++; mi.streak++; } else mi.streak = 0;
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshLambertMaterial({ color: 0xe86a1a }));
        ball.userData = { t: 0, x0: pl.x, y0: pl.y + 2.0, z0: pl.z, miss: !make, mx: U.rand(-0.5, 0.5), mz: U.rand(-0.5, 0.5) };
        MC.scene.add(ball); mi.ball = ball; mi.cool = 0.3;
        pl.char.parts.armR.rotation.x = -2.8; pl.char.parts.armL.rotation.x = -2.8;
        setTimeout(() => MC.hud.toast(make ? (mi.streak > 2 ? `SWISH! ${mi.streak} in a row` : 'Bucket!') : 'Brick.', 700), 650);
      }
      return;
    }
    if (mi.type === 'gym') {
      mi.t -= dt;
      if (press) { mi.reps++; mi.last = 0.25; }
      mi.last -= dt;
      const p = pl.char.parts;
      pl.char.animate(dt, 0, 0, 0);
      if (p.armL.parent === pl.char.group) { const up = mi.last > 0 ? -2.9 : -1.6; p.armL.rotation.x = up; p.armR.rotation.x = up; p.armL.userData.lower.rotation.x = mi.last > 0 ? -0.1 : -1.4; p.armR.userData.lower.rotation.x = mi.last > 0 ? -0.1 : -1.4; }
      MC.hud.mini(`REPS: ${mi.reps}`, `${Math.ceil(mi.t)}s — keep tapping USE / E!`, { m: 1 - mi.t / 10, zone: 0 });
      if (mi.t <= 0) { const gain = Math.min(4, mi.reps * 0.08); L.bump('strength', gain); S.gymToday++; endMini(`${mi.reps} reps · Strength +${gain.toFixed(1)}`); }
    }
  }
  function pickFish() { const tot = FISH_TYPES.reduce((a, f) => a + f[2], 0); let r = Math.random() * tot; for (const f of FISH_TYPES) { r -= f[2]; if (r <= 0) return f; } return FISH_TYPES[0]; }

  // ------------------------------------------------------------------ random street events
  let eventT = 70;
  L.event = null;
  function updateEvents(dt) {
    const pl = MC.player;
    if (L.event) { runEvent(dt); return; }
    if (busy() || MC.game.stars > 0 || pl.z < -45) return;
    eventT -= dt;
    if (eventT > 0) return;
    eventT = U.rand(90, 160);
    const kinds = ['mugging', 'busker', 'armored', 'mugging', 'stranded'];
    const k = U.pick(kinds);
    if (k === 'mugging') startMugging();
    else if (k === 'busker') startBusker();
    else if (k === 'armored') startArmored();
    else startStranded();
  }
  function startMugging() {
    const pl = MC.player;
    const cf = pl.camFwd || { x: 0, z: 1 };
    const n = pnodeAt({ x: pl.x + cf.x * 45, z: pl.z + cf.z * 45 }, 0, 30);
    const victim = new MC.peds.Ped({ x: n.x, z: n.z, charOpts: { female: true } });
    const mug = new MC.peds.Ped({ x: n.x + 1.2, z: n.z + 0.6, charOpts: { topStyle: 'hoodie', shirt: 0x222222, hat: 'beanie', capCol: 0x111111 } });
    victim.keep = mug.keep = true;
    victim.script = (dt2, me) => { me.speed = 0; me.scriptAim = 3; me.h = Math.atan2(mug.x - me.x, mug.z - me.z); return !L.event || L.event.stage !== 'over'; };
    let fleeing = false;
    mug.script = (dt2, me) => {
      if (!fleeing && dist(me, MC.player) > 22) { me.h = Math.atan2(victim.x - me.x, victim.z - me.z); me.speed = 0; me.scriptAim = 0; return true; }
      if (!fleeing) { fleeing = true; MC.dialog.say(victim, 'HELP! He took my purse!', 3); MC.dialog.say(me, 'Back off!', 2); setMarker(me.x, me.z, 'Purse snatcher', { color: '#ff7b25', icon: '👜', small: true }); }
      me.scriptAim = 0;
      return false;
    };
    mug.state = 'flee'; mug.brave = false;
    L.event = { kind: 'mugging', victim, mug, t: 0, stage: 'on' };
  }
  function startBusker() {
    const pl = MC.player;
    const n = pnodeAt(pl, 25, 60);
    const b = new MC.peds.Ped({ x: n.x, z: n.z, charOpts: { hat: 'bucket', capCol: 0xd8cfb8, topStyle: 'button', shirt: 0xeae2b7 } });
    b.keep = true;
    b.script = (dt2, me) => { me.speed = 0; me.scriptAim = 4; me.h = Math.atan2(MC.player.x - me.x, MC.player.z - me.z); if (Math.random() < dt2 * 0.5) MC.dialog.say(me, U.pick(['♪ Motor City, burning bright ♫', '♫ Woodward nights… ♪', '♪ ♫ ♪', 'Spare a dollar for the music?']), 2.5); return true; };
    L.event = { kind: 'busker', ped: b, t: 0 };
  }
  function startArmored() {
    const pl = MC.player;
    let best = null;
    for (const L2 of M.lanes) { const d = Math.hypot(L2.sx - pl.x, L2.sz - pl.z); if (d > 90 && d < 160 && (!best || Math.random() < 0.1)) best = L2; }
    if (!best) return;
    const c = MC.veh.spawnAICar(best, 20, 'vaultline');
    c.storyCar = true; c.cruise = 10;
    setMarker(c.x, c.z, 'Armored truck', { color: '#38b000', icon: '💰', small: true });
    MC.phone && MC.phone.notify('Scanner', 'Vaultline armored truck spotted nearby. Loaded.');
    L.event = { kind: 'armored', car: c, t: 0 };
  }
  function startStranded() {
    const pl = MC.player;
    const n = pnodeAt(pl, 35, 70);
    const p = new MC.peds.Ped({ x: n.x, z: n.z });
    p.keep = true;
    p.script = (dt2, me) => { me.speed = 0; me.scriptAim = 3; me.h = Math.atan2(MC.player.x - me.x, MC.player.z - me.z); if (Math.random() < dt2 * 0.4) MC.dialog.say(me, U.pick(['Hey! Can you give me a ride?', 'My car died, please help!', 'I\'ll pay you, I need a lift!']), 2.5); return true; };
    L.event = { kind: 'stranded', ped: p, t: 0 };
  }
  function runEvent(dt) {
    const e = L.event, pl = MC.player;
    e.t += dt;
    const finish = (msg) => { for (const p of [e.victim, e.mug, e.ped]) if (p && !p.removed) { p.keep = false; p.script = null; } if (e.car && !e.car.removed) e.car.storyCar = false; if (L.marker && !L.job) clearMarker(); L.event = null; if (msg) MC.hud.toast(msg, 2000); };
    if (e.kind === 'mugging') {
      const m = e.mug;
      if (L.marker && !m.removed) { L.marker.x = m.x; L.marker.z = m.z; }
      if (m.removed || e.t > 75 || (dist(pl, m) > 160 && e.t > 10)) { finish('The purse snatcher got away'); return; }
      if ((m.dead || m.stunT > 0) && e.stage === 'on') {
        e.stage = 'over';
        clearMarker();
        MC.dialog.ask({ speaker: 'Stolen purse', text: 'You got the purse back. What now?', choices: [
          { text: 'Return it to her (+$150, good karma)', fn: () => { L.earn(150, 'Reward'); S.followers += 20; S.jobs.events++; MC.dialog.say(e.victim, 'Thank you so much!', 3); MC.phone && MC.phone.news('Local hero stops purse snatcher'); finish(); } },
          { text: 'Keep it ($' + (e.cash = U.randi(250, 520)) + ')', fn: () => { L.earn(e.cash, 'Kept the purse'); MC.game.crime(0.6, pl.x, pl.z); MC.dialog.say(e.victim, 'Are you serious?!', 3); finish(); } },
        ] });
      }
      return;
    }
    if (e.kind === 'busker') {
      const p = e.ped;
      if (p.removed || p.dead || e.t > 90 || dist(pl, p) > 120) { finish(); return; }
      if (dist(pl, p) < 2.4 && !pl.inCar) { L.prompt = 'Tip the street musician $20'; L.onUse = () => { if (pay(20)) { S.followers += 4; MC.dialog.say(p, 'God bless you!', 2.5); L.bump('stamina', 0.2); finish(); } }; }
      return;
    }
    if (e.kind === 'armored') {
      const c = e.car;
      if (c.removed || e.t > 120) { finish(); return; }
      if (L.marker) { L.marker.x = c.x; L.marker.z = c.z; }
      if (!e.open && (c.hp < c.maxHp * 0.55 || c.wrecked)) {
        e.open = true;
        if (c.mode === 'ai') c.leaveRails();
        c.mode = c.wrecked ? 'wreck' : 'crashed'; c.vx *= 0.3; c.vz *= 0.3;
        if (c.driver) { const d = c.driver; c.ejectDriver(); d.armed = 'shotgun'; d.char.setWeapon(MC.makeGunMesh('shotgun')); d.state = 'fight'; d.brave = true; }
        const bx = c.x - Math.sin(c.h) * (c.L / 2 + 0.8), bz = c.z - Math.cos(c.h) * (c.L / 2 + 0.8);
        for (let k = 0; k < 4; k++) MC.game.dropCash(bx + U.rand(-1, 1), bz + U.rand(-1, 1), U.randi(400, 900));
        MC.game.crime(4, c.x, c.z, true);
        MC.hud.big('TRUCK CRACKED', 'Grab the cash bags and run', 2000);
        clearMarker(); S.jobs.events++;
        setTimeout(() => finish(), 20000);
        e.t = -999;
      }
      return;
    }
    if (e.kind === 'stranded') {
      const p = e.ped;
      if (p.removed || p.dead || e.t > 120 || dist(pl, p) > 140) { finish(); return; }
      if (pl.inCar && !pl.inCar.isBike && dist(pl, p) < 9 && pl.inCar.speed < 2.5) {
        finish();
        if (!L.job) { L.job = { type: 'taxi', stage: 'boarding', t: 0, chain: 0, earned: 0, ped: p, single: true }; p.keep = true; p.script = null; boardPassenger(L.job, p, pl.inCar); L.job.limit *= 1.4; MC.dialog.subtitle('Stranger', 'Oh thank God. Here\'s the address.', 3); jobHud('GOOD SAMARITAN', 'Drive the stranger home'); }
      }
    }
  }

  // ------------------------------------------------------------------ stamina, nitro, stat growth
  L.stamina = 1;
  L.canSprint = () => L.stamina > 0.02 && !L.exhausted;
  let distAcc = 0, lastX = 0, lastZ = 0;
  function updateStats(dt) {
    const pl = MC.player;
    const moved = Math.hypot(pl.x - lastX, pl.z - lastZ); lastX = pl.x; lastZ = pl.z;
    if (moved > 20) return;
    if (!pl.inCar) {
      const sprinting = pl.speed > 6;
      if (sprinting) { L.stamina -= dt * 0.11 * (1 - L.stat('stamina') * 0.0065); distAcc += moved; if (distAcc > 60) { distAcc = 0; L.bump('stamina', 0.12); } }
      else L.stamina += dt * (pl.speed > 0.5 ? 0.12 : 0.24);
      L.stamina = U.clamp(L.stamina, 0, 1);
      if (L.stamina <= 0.02) L.exhausted = true; else if (L.stamina > 0.3) L.exhausted = false;
    } else {
      L.stamina = Math.min(1, L.stamina + dt * 0.2);
      const c = pl.inCar;
      if (c.speed > 8) { distAcc += moved; if (distAcc > 300) { distAcc = 0; L.bump('driving', 0.15); } }
      if (c.nitro) {
        if (c.nitroFuel === undefined) c.nitroFuel = 1;
        const want = MC.input.down('ShiftLeft') || MC.input.down('ShiftRight') || MC.input.nitroHeld;
        c.nitroOn = want && c.nitroFuel > 0.02 && c.speed > 3;
        if (c.nitroOn) { c.nitroFuel -= dt * 0.3; MC.weapons.shake(0.02); } else c.nitroFuel = Math.min(1, c.nitroFuel + dt * 0.07);
      }
    }
  }
  L.onHit = function () { L.bump('shooting', 0.05); };
  L.onMelee = function () { L.bump('strength', 0.04); };

  // ------------------------------------------------------------------ init + update
  L.init = function (scene) {
    L.load();
    makeMarkers(scene);
    buildWorld(scene);
    placeProps();
    // POIs for the map
    const SV = MC.svc;
    Object.assign(SV.ICONS, {
      clothes: { icon: '👕', color: '#ff5d8f', label: 'Clothing store' }, barber: { icon: '💈', color: '#4895ef', label: 'Barber shop' }, gym: { icon: '🏋', color: '#6a994e', label: 'Gym (strength)' },
      fish: { icon: '🎣', color: '#118ab2', label: 'Fishing spot' }, hoops: { icon: '🏀', color: '#e86a1a', label: 'Basketball court' }, property: { icon: '🏠', color: '#38b000', label: 'Property for sale / owned' },
      race: { icon: '🏁', color: '#f1f1f1', label: 'Street race (in a car)' }, jump: { icon: '⤴', color: '#ffcc33', label: 'Stunt jump' }, dock: { icon: '🚢', color: '#38b000', label: 'Export docks' },
    });
    const add = (x, z, kind, name, major) => SV.pois.push(Object.assign({ x, z, kind, name, major: major !== false }, SV.ICONS[kind]));
    for (const it of MC.city.interactions) {
      if (it.kind === 'clothes') add(it.x, it.z, 'clothes', 'THREADS');
      if (it.kind === 'barber') add(it.x, it.z, 'barber', 'Barber shop');
      if (it.kind === 'gym') add(it.x, it.z, 'gym', 'Iron Gym');
      if (it.kind === 'fish') add(it.x, it.z, 'fish', 'Fishing spot', false);
      if (it.kind === 'hoops') add(it.x, it.z, 'hoops', 'Riverwalk court');
      if (it.kind === 'property') add(it.x, it.z, 'property', it.prop.name);
    }
    for (const r of RACES) { const sp = startPos(r); r.x = sp.x; r.z = sp.z; add(sp.x, sp.z, 'race', r.name); }
    for (const r of RAMPS) add(r.x, r.z, 'jump', 'Stunt jump', false);
    add(L.dock.x, L.dock.z, 'dock', 'Export docks');
    L.lastTod = MC.game.tod;
  };
  L.prompt = null; L.onUse = null;
  L.use = function () { if (L.onUse) { const f = L.onUse; L.onUse = null; L.prompt = null; f(); return true; } return false; };
  L.update = function (dt) {
    const pl = MC.player, G = MC.game;
    L.prompt = null; L.onUse = null;
    if (G.tod < (L.lastTod || 0) - 12) newDay();
    L.lastTod = G.tod;
    if (L.mini) updateMini(dt);
    if (L.job) {
      if (L.job.type === 'taxi') updateTaxi(dt);
      else if (L.job.type === 'delivery') updateDelivery(dt);
      else if (L.job.type === 'bounty') updateBounty(dt);
    }
    if (L.race) updateRace(dt);
    else if (pl.inCar && !busy() && pl.inCar.speed < 3) {
      for (const r of RACES) if (Math.hypot(r.x - pl.x, r.z - pl.z) < 12) { L.prompt = `Start ${r.name} — entry $${r.entry.toLocaleString()}${S.races[r.id] ? ` (best ${S.races[r.id]}s)` : ''}`; L.onUse = () => startRace(r); break; }
    }
    updateExports();
    updateRamps(dt);
    updateTags(dt);
    updateEvents(dt);
    updateStats(dt);
    updateMarkers(dt);
    routeT -= dt;
    if (routeT <= 0) { routeT = 0.8; const t = L.target(); L.route = t ? computeRoute(pl, t) : null; if (L.route) L.route.color = t.color; }
    MC.hud.stamina(L.stamina, pl.inCar && pl.inCar.nitro ? pl.inCar.nitroFuel : null);
  };
})();

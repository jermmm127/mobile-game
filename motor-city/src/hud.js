'use strict';
// HUD: status bars, minimap, full map, weapon wheel, inventory, toasts, prompts, pause.
(function () {
  const U = MC.U, M = MC.map;
  const H = (MC.hud = { wheelOpen: false });
  const $ = (id) => document.getElementById(id);
  let mini, mctx, base, bigMap, wheelSel = -1, wheelVec = { x: 0, y: 0 }, invOpen = false, mapOpen = false, paused = false;
  const SCALE = 0.5; // px per metre on base map

  H.init = function () {
    mini = $('minimap'); mctx = mini.getContext('2d');
    buildBaseMap();
    buildWheel();
    $('invClose').onclick = () => H.toggleInv(false);
    $('mapClose').onclick = () => H.toggleMap(false);
    $('resume').onclick = () => H.pause(false);
    $('sens').oninput = (e) => { MC.game.settings.sens = +e.target.value; save(); };
    $('vol').oninput = (e) => { MC.audio.setVolume(+e.target.value); MC.game.settings.vol = +e.target.value; save(); };
    $('gore').onchange = (e) => { MC.gore.level = +e.target.value; MC.game.settings.gore = +e.target.value; save(); };
    $('quality').onchange = (e) => { MC.game.settings.quality = e.target.value; save(); MC.game.applyQuality(); };
    $('bright').oninput = (e) => { MC.game.settings.bright = +e.target.value; save(); };
    $('assist').onchange = (e) => { MC.game.settings.assist = +e.target.value; save(); };
    $('postfx').onchange = (e) => { MC.game.settings.post = +e.target.value; save(); MC.game.applyQuality(); };
    $('lockon').onchange = (e) => { MC.game.settings.lockon = +e.target.value; save(); };
    document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => {
      document.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('on', x === b));
      document.querySelectorAll('.tabPage').forEach((p) => p.classList.toggle('on', p.id === b.dataset.tab));
    }));
    const s = MC.game.settings;
    $('sens').value = s.sens; $('vol').value = s.vol; $('gore').value = s.gore; $('quality').value = s.quality; $('bright').value = s.bright || 1; $('assist').value = s.assist === 0 ? 0 : 1; $('lockon').value = s.lockon === 0 ? 0 : 1; $('postfx').value = s.post === 0 ? 0 : 1;
    $('bPause').addEventListener('click', () => H.pause(true));
  };
  function save() { try { localStorage.setItem('motorcity.settings', JSON.stringify(MC.game.settings)); } catch (e) { /* ignore */ } }

  function buildBaseMap() {
    const w = Math.ceil((M.W + 120) * SCALE), h = Math.ceil((M.RIVER_Z + 80) * SCALE);
    base = U.canvas(w, h);
    const x = base.getContext('2d');
    const o = 60;
    const tx = (v) => (v + o) * SCALE;
    x.fillStyle = '#2e3a2a'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#1d4258'; x.fillRect(0, tx(M.RIVER_Z), w, h);
    x.fillStyle = '#9a968c'; x.fillRect(0, tx(M.H + M.RW / 2), w, (M.RIVER_Z - M.H - M.RW / 2) * SCALE);
    x.fillStyle = '#3c3c40';
    for (let i = 0; i <= M.NX; i++) x.fillRect(tx(M.X(i) - M.RW / 2), tx(-M.RW / 2), M.RW * SCALE, (M.H + M.RW) * SCALE);
    for (let j = 0; j <= M.NZ; j++) x.fillRect(tx(-M.RW / 2), tx(M.Z(j) - M.RW / 2), (M.W + M.RW) * SCALE, M.RW * SCALE);
    for (let j = 0; j < M.NZ; j++) for (let i = 0; i < M.NX; i++) {
      const d = M.district(i, j);
      x.fillStyle = M.DISTRICTS[d].color;
      const a = M.RW / 2 + 2;
      x.fillRect(tx(M.X(i) + a), tx(M.Z(j) + a), (M.P - 2 * a) * SCALE, (M.P - 2 * a) * SCALE);
      const gang = M.gangAt(i, j);
      if (gang) {
        x.fillStyle = M.GANGS[gang].css; x.globalAlpha = 0.28;
        x.fillRect(tx(M.X(i) + a), tx(M.Z(j) + a), (M.P - 2 * a) * SCALE, (M.P - 2 * a) * SCALE);
        x.globalAlpha = 1;
      }
    }
    x.fillStyle = 'rgba(0,0,0,0.25)';
    for (const r of MC.city.interiors) if (!r.outdoor) x.fillRect(tx(r.x0), tx(r.z0), (r.x1 - r.x0) * SCALE, (r.z1 - r.z0) * SCALE);
    H.baseOff = o;
  }

  // ------------------------------------------------------------------ toasts & feedback
  let toastT = 0;
  H.toast = function (msg, ms) {
    const el = $('toast'); el.textContent = msg; el.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), ms || 1500);
  };
  let bigT = 0;
  H.big = function (msg, sub, ms) {
    const el = $('bigMsg'); el.innerHTML = msg + (sub ? `<small>${sub}</small>` : ''); el.classList.add('on');
    clearTimeout(bigT); bigT = setTimeout(() => el.classList.remove('on'), ms || 2500);
  };
  H.damage = function (a) {
    const el = $('dmg'); el.style.opacity = Math.min(0.9, parseFloat(el.style.opacity || 0) + a * 0.8);
  };
  H.hitFrom = function (x, z) {
    const p = MC.player;
    const ang = Math.atan2(x - p.x, z - p.z) - p.camYaw;
    const el = $('hitDir'); el.style.transform = `translate(-50%,-50%) rotate(${-ang + Math.PI}rad)`; el.style.opacity = 1;
  };
  // side-activity HUD: job banner, minigame panel, stamina / nitro gauges
  H.job = function (title, sub) {
    const el = $('jobHud');
    if (!title) { el.classList.remove('on'); el._k = ''; return; }
    const k = title + '|' + sub;
    if (el._k === k) return;
    el._k = k; el.innerHTML = `<b>${title}</b><span>${sub || ''}</span>`; el.classList.add('on');
  };
  H.mini = function (title, sub, bar) {
    const el = $('miniHud');
    if (!title) { el.classList.remove('on'); return; }
    el.classList.add('on');
    el.querySelector('b').textContent = title; el.querySelector('span').textContent = sub || '';
    const tr = el.querySelector('.mTrack');
    tr.style.display = bar ? 'block' : 'none';
    if (bar) {
      el.querySelector('.mFill').style.width = (bar.ten !== undefined || !bar.zone ? bar.m * 100 : 0) + '%';
      el.querySelector('.mZone').style.display = bar.zone ? 'block' : 'none';
      if (bar.zone) { const z = el.querySelector('.mZone'); z.style.left = (50 - bar.zone * 50) + '%'; z.style.width = bar.zone * 100 + '%'; }
      const pin = el.querySelector('.mPin'); pin.style.display = bar.zone ? 'block' : 'none'; pin.style.left = bar.m * 100 + '%';
      const ten = el.querySelector('.mTen'); ten.style.display = bar.ten !== undefined ? 'block' : 'none';
      if (bar.ten !== undefined) { ten.firstChild.style.width = bar.ten * 100 + '%'; ten.firstChild.style.background = bar.ten > 0.8 ? '#ff3b3b' : bar.ten > 0.55 ? '#ffb703' : '#3ddc84'; }
    }
  };
  let stamV = -1, nitV = -2;
  H.stamina = function (v, nitro) {
    const s = $('stamArc'), n = $('nitroBar');
    const sv = Math.round(v * 50) / 50;
    if (sv !== stamV) { stamV = sv; const C = 2 * Math.PI * 46 * 0.25; s.style.strokeDasharray = `${C * v} 999`; s.parentNode.style.opacity = v > 0.98 ? 0 : 1; s.classList.toggle('low', MC.life && MC.life.exhausted); }
    const nv = nitro === null ? -1 : Math.round(nitro * 50) / 50;
    if (nv !== nitV) { nitV = nv; n.style.display = nitro === null ? 'none' : 'block'; if (nitro !== null) n.firstChild.style.width = nitro * 100 + '%'; }
  };
  H.killmark = function (head) {
    const el = $('hitmark'); el.classList.remove('on', 'kill'); void el.offsetWidth; el.classList.add('on', 'kill');
    if (head) { const t = $('hsTag'); if (t) { t.classList.remove('on'); void t.offsetWidth; t.classList.add('on'); } }
  };
  H.hitmarker = function () { const el = $('hitmark'); el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); };
  H.dead = function (on) {
    $('deathScreen').classList.toggle('on', on);
  };
  H.modalOpen = () => invOpen || mapOpen || paused;
  // weapon silhouettes (74x30 box)
  H.WSVG = {
    fists: 'M30 8h14l4 3v10l-4 4H32l-4-3v-6l-3-2v-4z M34 8v6 M39 8v6 M44 9v6',
    machete: 'M4 16h14l2-2h2v6h-2l-2-2H4z M24 14h40c6 0 8 2 8 4-2 2-6 3-10 3H24z',
    pistol: 'M14 9h40v7H34l-2 3h-6l-3 8h-8l3-11h-4z M54 11h4v3h-4z',
    smg: 'M10 10h44v8H40l-2 2 2 9h-6l-2-9H24l-2 6h-6l2-8H10z M54 12h8v3h-8z M2 13h8v4H2z',
    shotgun: 'M2 16l14-5h52v4H34v3H22l-6 4-12 3z M38 18h20v3H38z',
    rifle: 'M2 17l16-6h12l2-2h30v3h8v3h-8v2H40l-2 3 3 8h-6l-3-8h-4l-2 6h-5l2-7H18z',
    sniper: 'M2 17l18-5h44v3h8v2H40l-2 4h-5l-1-3H22z M28 6h20v5H28z M34 11h3v2h-3z',
    grenade: 'M30 10a9 10 0 1 0 14 0z M33 6h8v4h-8z M41 6l7-3',
    rpg: 'M2 12h58l10-4v14l-10-4H2z M20 18h4v8h-4z M34 18h4v6h-4z',
    bat: 'M4 14h10l46-4c6 0 10 2 10 5s-4 5-10 5L14 18H4z',
    revolver: 'M16 9h42v5H40l-2 1v4H28l-4 9h-8l4-11h-6z M30 10a5 5 0 1 0 8 0z',
    taser: 'M16 10h34v8H34l-3 9h-8l3-9h-10z M50 12h6v4h-6z',
    carbine: 'M4 14h12l2-3h40v3h8v3h-8v1H40l-2 2 2 8h-5l-2-8h-5v6h-5v-7H18v3H4z M30 7h10v4H30z',
  };
  let cardT = 0;
  H.carCard = function (c) {
    const T = c.T, st = MC.carStats(T);
    const el = $('carCard');
    el.innerHTML = `<div class="ccName">${T.name}</div><div class="ccCls">${T.cls}${c.owned ? ' · <b style="color:#7CFC00">YOURS</b>' : c.stolen ? ' · <b style="color:#ff5c5c">STOLEN</b>' : ''} · $${T.value.toLocaleString()}</div>` +
      Object.keys(st).map((k) => `<div class="ccRow"><span>${k}</span><i><u style="width:${Math.round(Math.min(1, st[k]) * 100)}%"></u></i></div>`).join('');
    el.classList.add('on');
    clearTimeout(cardT); cardT = setTimeout(() => el.classList.remove('on'), 4500);
  };
  let progShown = false;
  H.progress = function (f, label) {
    const el = $('robBar');
    if (f < 0) { if (progShown) { el.classList.remove('on'); progShown = false; } return; }
    if (!progShown) { el.classList.add('on'); progShown = true; }
    el.querySelector('i').style.width = Math.min(100, f * 100) + '%';
    el.querySelector('span').textContent = label;
  };
  let lastCctv = null;
  H.cctv = function (t) {
    if (t === lastCctv) return;
    lastCctv = t;
    const el = $('cctv'); el.textContent = t; el.style.display = t ? 'block' : 'none';
  };

  // ------------------------------------------------------------------ weapon wheel
  function buildWheel() {
    const el = $('wheel');
    const ids = MC.weapons.ORDER, n = ids.length;
    ids.forEach((id, k) => {
      const a = (k / n) * Math.PI * 2 - Math.PI / 2;
      const d = document.createElement('div');
      d.className = 'wseg'; d.dataset.k = k;
      d.style.left = 50 + Math.cos(a) * 36 + '%'; d.style.top = 50 + Math.sin(a) * 36 + '%';
      d.innerHTML = `<b>${MC.weapons.DEFS[id].icon}</b><span>${MC.weapons.DEFS[id].name}</span><i></i>`;
      const pickIt = (e) => { e.preventDefault(); e.stopPropagation(); wheelSel = k; H.closeWheel(true); };
      d.addEventListener('mousedown', pickIt); d.addEventListener('touchstart', pickIt, { passive: false });
      el.appendChild(d);
    });
  }
  H.openWheel = function () {
    if (H.wheelOpen || MC.player.dead) return;
    H.wheelOpen = true; wheelVec = { x: 0, y: 0 };
    wheelSel = MC.weapons.ORDER.indexOf(MC.player.weapon);
    $('wheel').classList.add('on');
    refreshWheel();
  };
  function refreshWheel() {
    const segs = document.querySelectorAll('.wseg');
    segs.forEach((s) => {
      const k = +s.dataset.k, id = MC.weapons.ORDER[k], inv = MC.player.inventory[id], d = MC.weapons.DEFS[id];
      s.classList.toggle('sel', k === wheelSel);
      s.style.opacity = inv.owned ? 1 : 0.22;
      s.querySelector('i').textContent = d.melee ? '∞' : `${inv.mag} / ${inv.reserve}`;
    });
    const id = MC.weapons.ORDER[wheelSel];
    $('wheelName').textContent = id ? MC.weapons.DEFS[id].name : '';
  }
  H.closeWheel = function (apply) {
    if (!H.wheelOpen) return;
    H.wheelOpen = false;
    $('wheel').classList.remove('on');
    if (apply !== false && wheelSel >= 0) MC.player.equip(MC.weapons.ORDER[wheelSel]);
  };
  H.wheelInput = function () {
    const I = MC.input;
    wheelVec.x += I.lookX; wheelVec.y += I.lookY;
    I.lookX = 0; I.lookY = 0;
    const l = Math.hypot(wheelVec.x, wheelVec.y);
    if (l > 30) {
      if (l > 120) { wheelVec.x *= 120 / l; wheelVec.y *= 120 / l; }
      const n = MC.weapons.ORDER.length;
      let a = Math.atan2(wheelVec.y, wheelVec.x) + Math.PI / 2;
      if (a < 0) a += Math.PI * 2;
      wheelSel = Math.round((a / (Math.PI * 2)) * n) % n;
    }
    refreshWheel();
  };

  // ------------------------------------------------------------------ inventory
  H.toggleInv = function (on) {
    invOpen = on === undefined ? !invOpen : on;
    $('inventory').classList.toggle('on', invOpen);
    if (invOpen) { renderInv(); document.exitPointerLock && document.exitPointerLock(); }
  };
  function renderInv() {
    const p = MC.player;
    const wl = $('invWeapons'); wl.innerHTML = '';
    MC.weapons.ORDER.forEach((id, k) => {
      const d = MC.weapons.DEFS[id], inv = p.inventory[id];
      const el = document.createElement('div');
      const owned = inv.owned !== false;
      el.className = 'icell wcell' + (p.weapon === id ? ' sel' : '') + (owned ? '' : ' locked');
      const svg = H.WSVG[id] ? `<svg viewBox="0 0 74 30"><path d="${H.WSVG[id]}"/></svg>` : `<b>${d.icon}</b>`;
      const ammo = d.melee ? '<small>Melee</small>' : `<small><i>${inv.mag}</i> / ${inv.reserve}</small><div class="ammoBar"><div style="width:${d.mag ? Math.min(100, (inv.mag / d.mag) * 100) : 0}%"></div></div>`;
      el.innerHTML = `${svg}<span>${d.name}</span>${owned ? ammo : '<small class="lockTxt">🔒 Buy at Motor City Arms</small>'}<em>${k + 1}</em>`;
      el.onclick = () => { if (!owned) { H.toast('Buy it at a Motor City Arms gun store', 1300); return; } p.equip(id); renderInv(); };
      wl.appendChild(el);
    });
    const items = [
      ['medkit', '🩹', 'Medkit', '+60 health'], ['vest', '🦺', 'Body armor', '+100 armor'], ['snack', '🌭', 'Coney dog', '+25 health'], ['jewelry', '💍', 'Stolen jewelry', 'Sell at a pawn shop'],
    ];
    const il = $('invItems'); il.innerHTML = '';
    for (const [id, ic, name, desc] of items) {
      const el = document.createElement('div');
      el.className = 'icell item';
      el.innerHTML = `<b>${ic}</b><span>${name} ×${p.items[id] || 0}</span><small>${desc}</small><button>Use</button>`;
      el.querySelector('button').onclick = () => { H.useItem(id); renderInv(); };
      il.appendChild(el);
    }
    const g = MC.game;
    $('invStats').innerHTML = `<div>Cash <b>$${p.cash}</b></div><div>Health <b>${Math.ceil(p.hp)}</b></div><div>Armor <b>${Math.ceil(p.armor)}</b></div><div>Kills <b>${g.stats.kills}</b></div><div>Cops killed <b>${g.stats.cops}</b></div><div>Cars stolen <b>${g.stats.cars}</b></div><div>Limbs severed <b>${g.stats.limbs}</b></div><div>Robberies <b>${g.stats.robberies || 0}</b></div>`;
  }
  H.useItem = function (id) {
    const p = MC.player;
    if (!p.items[id]) { H.toast('None left', 800); return; }
    if (id === 'medkit') { if (p.hp >= 100) return H.toast('Already at full health', 900); p.hp = Math.min(100, p.hp + 60); }
    if (id === 'snack') { if (p.hp >= 100) return H.toast('Not hungry', 900); p.hp = Math.min(100, p.hp + 25); }
    if (id === 'jewelry') return H.toast('Sell jewelry at a pawn shop (P on the map)', 1500);
    if (id === 'vest') { if (p.armor >= 100) return H.toast('Armor already full', 900); p.armor = 100; }
    p.items[id]--;
    H.toast('Used ' + id, 900);
  };

  // ------------------------------------------------------------------ map
  // ------------------------------------------------------------------ zoomable map + legend
  const view = { z: 1, cx: M.W / 2, cz: M.RIVER_Z / 2 };
  let mapBound = false;
  H.toggleMap = function (on) {
    mapOpen = on === undefined ? !mapOpen : on;
    $('bigmap').classList.toggle('on', mapOpen);
    if (mapOpen) {
      const p = MC.player; view.cx = p.x; view.cz = p.z; view.z = Math.max(view.z, 2);
      bindMap(); buildLegend(); sizeMap(); drawBigMap();
      document.exitPointerLock && document.exitPointerLock();
    }
  };
  function sizeMap() {
    const c = $('bigmapCanvas'), r = c.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.max(10, r.width * dpr); c.height = Math.max(10, r.height * dpr);
  }
  function metrics() {
    const c = $('bigmapCanvas');
    const s0 = Math.min(c.width / (M.W + 120), c.height / (M.RIVER_Z + 80));
    const s = s0 * view.z;
    return { c, s, cw: c.width, ch: c.height, dpr: c.width / Math.max(1, c.clientWidth) };
  }
  const w2s = (m, x, z) => [(x - view.cx) * m.s + m.cw / 2, (z - view.cz) * m.s + m.ch / 2];
  function clampView() { view.cx = U.clamp(view.cx, -60, M.W + 60); view.cz = U.clamp(view.cz, -60, M.RIVER_Z + 40); }
  function zoomAt(px, py, f) {
    const m = metrics();
    const wx = view.cx + (px - m.cw / 2) / m.s, wz = view.cz + (py - m.ch / 2) / m.s;
    view.z = U.clamp(view.z * f, 1, 12);
    const m2 = metrics();
    view.cx = wx - (px - m2.cw / 2) / m2.s; view.cz = wz - (py - m2.ch / 2) / m2.s;
    clampView(); drawBigMap();
  }
  function pan(dx, dy) { const m = metrics(); view.cx -= (dx * m.dpr) / m.s; view.cz -= (dy * m.dpr) / m.s; clampView(); drawBigMap(); }
  function bindMap() {
    if (mapBound) return; mapBound = true;
    const c = $('bigmapCanvas');
    let drag = null, moved = 0, pinch = null;
    const local = (cx, cy) => { const r = c.getBoundingClientRect(), m = metrics(); return [(cx - r.left) * m.dpr, (cy - r.top) * m.dpr]; };
    const tap = (cx, cy) => {
      const [px, py] = local(cx, cy), m = metrics();
      const wx = view.cx + (px - m.cw / 2) / m.s, wz = view.cz + (py - m.ch / 2) / m.s;
      const G = MC.game;
      if (G.waypoint && Math.hypot(G.waypoint.x - wx, G.waypoint.z - wz) * m.s < 24 * m.dpr) G.waypoint = null;
      else G.waypoint = { x: wx, z: wz };
      drawBigMap();
    };
    c.addEventListener('wheel', (e) => { e.preventDefault(); const [px, py] = local(e.clientX, e.clientY); zoomAt(px, py, e.deltaY < 0 ? 1.25 : 0.8); }, { passive: false });
    c.addEventListener('mousedown', (e) => { drag = { x: e.clientX, y: e.clientY }; moved = 0; });
    window.addEventListener('mousemove', (e) => { if (!drag || !mapOpen) return; moved += Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y); pan(e.clientX - drag.x, e.clientY - drag.y); drag = { x: e.clientX, y: e.clientY }; });
    window.addEventListener('mouseup', (e) => { if (drag && moved < 6 && mapOpen && e.target === c) tap(e.clientX, e.clientY); drag = null; });
    c.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (e.touches.length === 1) { drag = { x: e.touches[0].clientX, y: e.touches[0].clientY }; moved = 0; pinch = null; }
      else if (e.touches.length === 2) { const [a, b2] = e.touches; pinch = Math.hypot(a.clientX - b2.clientX, a.clientY - b2.clientY); drag = null; }
    }, { passive: false });
    c.addEventListener('touchmove', (e) => {
      e.preventDefault();
      if (e.touches.length === 1 && drag) { const t = e.touches[0]; moved += Math.abs(t.clientX - drag.x) + Math.abs(t.clientY - drag.y); pan(t.clientX - drag.x, t.clientY - drag.y); drag = { x: t.clientX, y: t.clientY }; }
      else if (e.touches.length === 2 && pinch) {
        const [a, b2] = e.touches, d = Math.hypot(a.clientX - b2.clientX, a.clientY - b2.clientY);
        const [px, py] = local((a.clientX + b2.clientX) / 2, (a.clientY + b2.clientY) / 2);
        zoomAt(px, py, d / pinch); pinch = d;
      }
    }, { passive: false });
    c.addEventListener('touchend', (e) => { if (drag && moved < 8 && e.changedTouches[0]) tap(e.changedTouches[0].clientX, e.changedTouches[0].clientY); if (e.touches.length === 0) { drag = null; pinch = null; } });
    $('mapZoomIn').onclick = () => { const m = metrics(); zoomAt(m.cw / 2, m.ch / 2, 1.5); };
    $('mapZoomOut').onclick = () => { const m = metrics(); zoomAt(m.cw / 2, m.ch / 2, 0.66); };
    $('mapCenter').onclick = () => { view.cx = MC.player.x; view.cz = MC.player.z; drawBigMap(); };
    $('mapLegendBtn').onclick = () => { const l = $('mapLegend'), small = window.innerWidth < 900 || window.innerHeight < 520; l.classList.toggle(small ? 'open' : 'shut'); };
    window.addEventListener('resize', () => { if (mapOpen) { sizeMap(); drawBigMap(); } });
  }
  function buildLegend() {
    const el = $('mapLegend');
    if (el.dataset.built) return;
    el.dataset.built = 1;
    let h = '<div class="lgTitle">MAP KEY</div>';
    h += `<div class="lg"><b class="arrow">▲</b>You</div><div class="lg"><b style="background:#ff3355">📍</b>Your waypoint (tap the map)</div>`;
    h += '<div class="lgHint">Tap an icon type to show / hide it</div>';
    for (const k in MC.svc.ICONS) { const i = MC.svc.ICONS[k]; h += `<div class="lg tog${mapHide[k] ? ' off' : ''}" data-kind="${k}"><b style="background:${i.color}">${i.icon}</b>${i.label}</div>`; }
    h += `<div class="lg"><b style="background:#39f">●</b>Police (when wanted)</div><div class="lg"><b style="background:#f80">●</b>Hostile gang member</div><div class="lg"><b style="background:#3f3">●</b>Cash pickup</div>`;
    for (const k in M.GANGS) h += `<div class="lg"><b style="background:${M.GANGS[k].css};opacity:.75"></b>${M.GANGS[k].name} territory</div>`;
    h += '<div class="lgHint">Scroll / pinch to zoom · drag to pan · tap to set a waypoint</div>';
    el.innerHTML = h;
    el.onclick = (e) => {
      const row = e.target.closest('.lg.tog'); if (!row) return;
      const k = row.dataset.kind; mapHide[k] = !mapHide[k]; row.classList.toggle('off', !!mapHide[k]);
      try { localStorage.setItem('motorcity.mapHide', JSON.stringify(mapHide)); } catch (er) { /* ignore */ }
      drawBigMap();
    };
  }
  let mapHide = {};
  try { mapHide = JSON.parse(localStorage.getItem('motorcity.mapHide') || '{}') || {}; } catch (e) { /* ignore */ }
  H.mapHidden = (k) => !!mapHide[k];
  function iconAt(x, px, py, ic, r, label) {
    x.fillStyle = 'rgba(0,0,0,0.45)'; x.beginPath(); x.arc(px + 1, py + 2, r + 1.5, 0, 7); x.fill();
    x.fillStyle = ic.color; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
    x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineWidth = Math.max(1, r * 0.14); x.stroke();
    x.fillStyle = '#fff'; x.font = `${Math.round(r * 1.15)}px "Segoe UI Emoji", "Apple Color Emoji", Arial`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(ic.icon, px, py + r * 0.06);
    if (label) {
      x.font = `bold ${Math.round(r * 0.95)}px Rajdhani, Arial`; x.textBaseline = 'top';
      x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,0.85)'; x.strokeText(label, px, py + r + 3); x.fillText(label, px, py + r + 3);
    }
  }
  H.iconAt = iconAt;
  function drawBigMap() {
    const m = metrics(), x = m.c.getContext('2d');
    x.fillStyle = '#0d1418'; x.fillRect(0, 0, m.cw, m.ch);
    x.imageSmoothingEnabled = view.z < 4;
    const [bx, by] = w2s(m, -H.baseOff, -H.baseOff);
    x.drawImage(base, bx, by, (base.width / SCALE) * m.s, (base.height / SCALE) * m.s);
    const d = m.dpr;
    // district labels
    x.textAlign = 'center'; x.textBaseline = 'middle';
    if (view.z < 4) {
      const done = {};
      x.font = `900 ${Math.round(13 * d * Math.min(1.6, 0.7 + view.z * 0.3))}px Rajdhani, Arial`;
      for (let j = 0; j < M.NZ; j++) for (let i = 0; i < M.NX; i++) {
        const dd = M.district(i, j);
        if (done[dd]) continue; done[dd] = 1;
        let sx = 0, sz = 0, n = 0;
        for (let jj = 0; jj < M.NZ; jj++) for (let ii = 0; ii < M.NX; ii++) if (M.district(ii, jj) === dd) { sx += ii; sz += jj; n++; }
        const [px, py] = w2s(m, (sx / n + 0.5) * M.P, (sz / n + 0.5) * M.P);
        x.lineWidth = 4 * d; x.strokeStyle = 'rgba(0,0,0,0.7)'; x.strokeText(M.DISTRICTS[dd].name.toUpperCase(), px, py);
        x.fillStyle = '#fff'; x.fillText(M.DISTRICTS[dd].name.toUpperCase(), px, py);
      }
    }
    // street names when zoomed in
    if (view.z >= 2.5) {
      x.font = `bold ${Math.round(10 * d)}px Rajdhani, Arial`; x.fillStyle = '#e8e8e8';
      for (let i = 0; i <= M.NX; i++) for (let j = 0; j < M.NZ; j += 3) { const [px, py] = w2s(m, M.X(i), M.Z(j) + M.P / 2); if (px < -50 || px > m.cw + 50 || py < -50 || py > m.ch + 50) continue; x.save(); x.translate(px, py); x.rotate(-Math.PI / 2); x.fillText(M.vNames[i], 0, 0); x.restore(); }
      for (let j = 0; j <= M.NZ; j++) for (let i = 0; i < M.NX; i += 3) { const [px, py] = w2s(m, M.X(i) + M.P / 2, M.Z(j)); if (px < -50 || px > m.cw + 50 || py < -50 || py > m.ch + 50) continue; x.fillText(M.hNames[j], px, py); }
    }
    const [rx, ry] = w2s(m, M.W / 2, M.RIVER_Z + 50);
    x.font = `900 ${Math.round(14 * d)}px Rajdhani, Arial`; x.fillStyle = '#9fd3ff'; x.fillText('DETROIT RIVER', rx, ry);
    // icons
    const r = (view.z >= 3 ? 11 : view.z >= 1.8 ? 9 : 7) * d;
    for (const p of MC.svc.pois) {
      if (!p.major && view.z < 3.5) continue;
      if (mapHide[p.kind]) continue;
      const [px, py] = w2s(m, p.x, p.z);
      if (px < -20 || px > m.cw + 20 || py < -20 || py > m.ch + 20) continue;
      iconAt(x, px, py, p, r, view.z >= (p.major ? 3.5 : 7) ? p.name : null);
    }
    for (const c of MC.veh.cars) if (c.owned) { const [px, py] = w2s(m, c.x, c.z); iconAt(x, px, py, MC.svc.ICONS.owned, r, view.z >= 4 ? c.T.name : null); }
    const G = MC.game;
    if (G.waypoint) { const [px, py] = w2s(m, G.waypoint.x, G.waypoint.z); iconAt(x, px, py, { icon: '📍', color: '#ff3355' }, r * 1.2, 'Waypoint'); }
    if (MC.story && MC.story.marker) { const mk = MC.story.marker; const [px, py] = w2s(m, mk.x, mk.z); iconAt(x, px, py, { icon: '★', color: '#ffcc33' }, r * 1.3, mk.label || 'Mission'); }
    const rt = MC.life && MC.life.route;
    if (rt && rt.length > 1) { x.save(); x.lineJoin = 'round'; x.lineCap = 'round'; x.beginPath(); rt.forEach((q, k) => { const [a, b] = w2s(m, q.x, q.z); if (k) x.lineTo(a, b); else x.moveTo(a, b); }); x.strokeStyle = 'rgba(0,0,0,0.6)'; x.lineWidth = 7 * d; x.stroke(); x.strokeStyle = rt.color || '#c77dff'; x.lineWidth = 4 * d; x.stroke(); x.restore(); }
    if (MC.life && MC.life.marker) { const mk = MC.life.marker; const [px, py] = w2s(m, mk.x, mk.z); iconAt(x, px, py, { icon: mk.icon, color: mk.color }, r * 1.3, mk.label); }
    // player
    const p = MC.player, [px, py] = w2s(m, p.x, p.z);
    x.save(); x.translate(px, py); x.rotate(-p.camYaw + Math.PI);
    const a = 11 * d;
    x.fillStyle = '#ffd400'; x.strokeStyle = '#000'; x.lineWidth = 2 * d;
    x.beginPath(); x.moveTo(0, -a); x.lineTo(a * 0.7, a * 0.8); x.lineTo(0, a * 0.4); x.lineTo(-a * 0.7, a * 0.8); x.closePath(); x.fill(); x.stroke();
    x.restore();
    $('mapZoomLbl').textContent = view.z.toFixed(1) + '×';
  }

  H.pause = function (on) {
    paused = on;
    $('pause').classList.toggle('on', on);
    if (on) document.exitPointerLock && document.exitPointerLock();
  };
  H.isPaused = () => paused;

  // ------------------------------------------------------------------ per-frame
  let lastLoc = '', locT = 0;
  // two playable leads: chip (PC) + swap button (touch)
  const CREW_COL = { jerm: '#e04848', laisha: '#b07ae8' };
  H.crew = function () {
    const cr = MC.player.crew; if (!cr) return;
    const k = cr.active, o = MC.player.other();
    const chip = $('crewChip'), b = $('bSwap');
    if (chip) chip.innerHTML = `<i style="background:${CREW_COL[k]}">${cr.names[k][0]}</i>${cr.names[k]} <small>· Z → ${cr.names[o]}</small>`;
    if (b) { b.querySelector('.sw1').textContent = cr.names[o][0]; b.style.borderColor = CREW_COL[o]; }
  };
  let crewT = 0;
  function crewTick(dt) {
    crewT -= dt; if (crewT > 0) return; crewT = 0.5;
    const st = MC.story; if (!st || !st.otherHas) return;
    const want = st.otherHas() || (st._debug && st._debug.R.waitAs);
    $('bSwap') && $('bSwap').classList.toggle('pulse', !!want);
    $('crewChip') && $('crewChip').classList.toggle('pulse', !!want);
  }
  H.update = function (dt) {
    const p = MC.player, g = MC.game;
    crewTick(dt);
    $('hpBar').style.width = Math.max(0, p.hp) + '%';
    $('arBar').style.width = Math.max(0, p.armor) + '%';
    $('cash').textContent = '$' + p.cash.toLocaleString();
    const d = MC.weapons.DEFS[p.weapon], inv = p.inventory[p.weapon];
    $('wIcon').textContent = d.icon;
    if (H._lastW !== p.weapon) { H._lastW = p.weapon; $('wPath').setAttribute('d', H.WSVG[p.weapon] || ''); }
    const C2 = 2 * Math.PI * 46;
    const hpF = Math.max(0, p.hp) / 100, arF = Math.max(0, p.armor) / 100;
    $('hpArc').setAttribute('stroke-dasharray', `${C2 * 0.5 * hpF} ${C2}`);
    $('arArc').setAttribute('stroke-dasharray', `0 ${C2 * 0.5} ${C2 * 0.5 * arF} ${C2}`);
    $('hpArc').classList.toggle('low', p.hp < 30);
    const fr = $('fireRing');
    if (fr) {
      const frac = d.melee ? 1 : p.reloadT > 0 ? 1 - p.reloadT / 2 : inv.mag / (d.mag || 1);
      fr.setAttribute('stroke-dasharray', `${C2 * Math.max(0, Math.min(1, frac))} ${C2}`);
      fr.classList.toggle('reload', p.reloadT > 0);
      $('fireLbl').textContent = d.melee ? 'HIT' : p.reloadT > 0 ? 'RELOAD' : inv.mag + '';
    }
    $('wName').textContent = d.name;
    $('wAmmo').textContent = d.melee ? '' : p.reloadT > 0 ? 'RELOADING' : `${inv.mag} | ${inv.reserve}`;
    // stars
    const st = g.stars;
    let s = '';
    for (let k = 1; k <= 5; k++) s += `<span class="${k <= st ? 'on' : ''}${g.lostT > 2 && k <= st ? ' blink' : ''}">★</span>`;
    $('stars').innerHTML = s;
    // location
    const inside = MC.city.interiorAt(p.x, p.z);
    const loc = inside ? inside.name : M.districtAt(p.x, p.z);
    if (loc !== lastLoc) { lastLoc = loc; $('loc').textContent = loc; $('loc').classList.add('on'); locT = 3; }
    if (locT > 0) { locT -= dt; if (locT <= 0) $('loc').classList.remove('on'); }
    $('street').textContent = inside ? M.streetAt(p.x, p.z) : M.streetAt(p.x, p.z);
    $('clock').textContent = g.clockStr();
    // speed
    if (p.inCar) { $('speedo').style.display = 'block'; $('speedo').innerHTML = Math.round(Math.abs(p.inCar.v) * 2.237) + '<small>MPH</small>'; }
    else $('speedo').style.display = 'none';
    document.body.classList.toggle('driving', !!p.inCar);
    document.body.classList.toggle('scoped', p.aiming && p.weapon === 'sniper');
    $('xhair').style.display = p.inCar && !(p.weapon === 'pistol' || p.weapon === 'smg') ? 'none' : 'block';
    // damage fade
    const dmg = $('dmg'); const o = parseFloat(dmg.style.opacity || 0); if (o > 0) dmg.style.opacity = Math.max(p.hp < 30 ? 0.35 : 0, o - dt * 0.8);
    const hd = $('hitDir'); const ho = parseFloat(hd.style.opacity || 0); if (ho > 0) hd.style.opacity = Math.max(0, ho - dt * 1.5);
    // prompt
    $('prompt').textContent = g.prompt || '';
    $('prompt').style.display = g.prompt ? 'block' : 'none';
    drawMini();
  };

  function drawMini() {
    const p = MC.player, x = mctx, w = mini.width, h = mini.height;
    const range = p.inCar ? 1.35 : 1;
    x.save();
    x.clearRect(0, 0, w, h);
    x.beginPath(); x.arc(w / 2, h / 2, w / 2, 0, 7); x.clip();
    x.fillStyle = '#1d4258'; x.fillRect(0, 0, w, h);
    x.translate(w / 2, h / 2);
    x.rotate(p.camYaw + Math.PI);
    const z = 1.6 / range;
    x.scale(z, z);
    x.drawImage(base, -(p.x + H.baseOff) * SCALE, -(p.z + H.baseOff) * SCALE);
    // blips
    const blip = (bx, bz, col, r) => { x.fillStyle = col; x.beginPath(); x.arc((bx - p.x) * SCALE, (bz - p.z) * SCALE, r / z, 0, 7); x.fill(); };
    for (const pu of MC.game.pickups) blip(pu.x, pu.z, '#3f3', 2.5);
    const f = Math.floor(MC.game.time * 4) % 2;
    for (const q of MC.peds.list) if (q.cop && !q.dead && !q.inCar && MC.game.wanted > 0) blip(q.x, q.z, f ? '#f33' : '#39f', 3);
    for (const c of MC.veh.cars) if (c.type === 'police' && c.mode === 'chase') blip(c.x, c.z, f ? '#39f' : '#f33', 4);
    for (const q of MC.peds.list) if (q.state === 'fight' && !q.cop && !q.dead) blip(q.x, q.z, '#f80', 2.5);
    const rt = MC.life && MC.life.route;
    if (rt && rt.length > 1) {
      x.lineJoin = 'round'; x.lineCap = 'round';
      x.beginPath(); rt.forEach((q, k) => { const a = (q.x - p.x) * SCALE, b = (q.z - p.z) * SCALE; if (k) x.lineTo(a, b); else x.moveTo(a, b); });
      x.strokeStyle = 'rgba(0,0,0,0.55)'; x.lineWidth = 7 / z; x.stroke();
      x.strokeStyle = rt.color || '#c77dff'; x.lineWidth = 4 / z; x.stroke();
    }
    x.restore();
    // icons (drawn upright)
    const ang = p.camYaw + Math.PI, ca = Math.cos(ang), sa = Math.sin(ang);
    const toMini = (wx, wz) => { const dx = (wx - p.x) * SCALE * z, dy = (wz - p.z) * SCALE * z; return [w / 2 + dx * ca - dy * sa, h / 2 + dx * sa + dy * ca]; };
    const R2 = (w / 2 - 8) ** 2;
    for (const q of MC.svc.pois) {
      if (mapHide[q.kind]) continue;
      const lim = q.major ? 260 : 70;
      if (Math.abs(q.x - p.x) > lim || Math.abs(q.z - p.z) > lim) continue;
      const [mx, my] = toMini(q.x, q.z);
      if ((mx - w / 2) ** 2 + (my - h / 2) ** 2 > R2) continue;
      iconAt(x, mx, my, q, 7, null);
    }
    const pin = (wx, wz, ic) => {
      let [mx, my] = toMini(wx, wz);
      const dx = mx - w / 2, dy = my - h / 2, dl = Math.hypot(dx, dy), lim = w / 2 - 10;
      if (dl > lim) { mx = w / 2 + (dx / dl) * lim; my = h / 2 + (dy / dl) * lim; }
      iconAt(x, mx, my, ic, 8, null);
    };
    if (MC.game.waypoint) pin(MC.game.waypoint.x, MC.game.waypoint.z, { icon: '📍', color: '#ff3355' });
    if (MC.story && MC.story.marker) pin(MC.story.marker.x, MC.story.marker.z, { icon: '★', color: '#ffcc33' });
    if (MC.life && MC.life.marker) pin(MC.life.marker.x, MC.life.marker.z, { icon: MC.life.marker.icon, color: MC.life.marker.color });
    if (MC.life && MC.life.race) { const r = MC.life.race, cp = r.cps[Math.min(r.k, r.cps.length - 1)]; pin(cp.x, cp.z, { icon: '🏁', color: '#ffcc33' }); }
    for (const c of MC.veh.cars) if (c.owned && !c.isPlayerCar) pin(c.x, c.z, MC.svc.ICONS.owned);
    // player arrow
    x.save(); x.translate(w / 2, h / 2);
    x.rotate(-(p.h - p.camYaw));
    x.fillStyle = '#ffd400'; x.strokeStyle = '#000'; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(0, -8); x.lineTo(6, 7); x.lineTo(0, 3); x.lineTo(-6, 7); x.closePath(); x.fill(); x.stroke();
    x.restore();
    // north marker
    const na = p.camYaw + Math.PI;
    const nx = w / 2 + Math.sin(-na + Math.PI) * (w / 2 - 9), ny = h / 2 + Math.cos(-na + Math.PI) * (h / 2 - 9);
    x.fillStyle = '#fff'; x.font = 'bold 11px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('N', nx, ny);
  }
})();

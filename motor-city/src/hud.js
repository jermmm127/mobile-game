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
    const s = MC.game.settings;
    $('sens').value = s.sens; $('vol').value = s.vol; $('gore').value = s.gore; $('quality').value = s.quality;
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
    const icon = (ix, iz, ch, col) => {
      x.fillStyle = col; x.beginPath(); x.arc(tx(ix), tx(iz), 7, 0, 7); x.fill();
      x.fillStyle = '#fff'; x.font = 'bold 9px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, tx(ix), tx(iz) + 0.5);
    };
    for (const s of MC.city.robSites) {
      const cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2;
      if (s.kind === 'bank') icon(cx, cz, 'B', '#d4a017');
      else if (s.kind === 'gas') icon(cx, cz, '⛽', '#e85d04');
      else if (s.kind === 'pawn') icon(cx, cz, 'P', '#6a4c93');
    }
    for (const it of MC.city.interactions) {
      if (it.kind === 'ammo') icon(it.x, it.z, 'G', '#c0392b');
      if (it.kind === 'heal') icon(it.x, it.z, 'H', '#2980b9');
      if (it.kind === 'gamble') icon(it.x, it.z, '$', '#8e44ad');
    }
    for (const s of MC.city.shops) if (s.role === 'deskcop') icon(s.x, s.z, '★', '#1a3a8a');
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
  H.hitmarker = function () { const el = $('hitmark'); el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); };
  H.dead = function (on) {
    $('deathScreen').classList.toggle('on', on);
  };
  H.modalOpen = () => invOpen || mapOpen || paused;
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
      el.className = 'icell' + (p.weapon === id ? ' sel' : '');
      el.innerHTML = `<b>${d.icon}</b><span>${d.name}</span><small>${d.melee ? 'melee' : inv.mag + ' / ' + inv.reserve}</small><em>${k + 1}</em>`;
      el.onclick = () => { p.equip(id); renderInv(); };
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
  H.toggleMap = function (on) {
    mapOpen = on === undefined ? !mapOpen : on;
    $('bigmap').classList.toggle('on', mapOpen);
    if (mapOpen) { drawBigMap(); document.exitPointerLock && document.exitPointerLock(); }
  };
  function drawBigMap() {
    const c = $('bigmapCanvas');
    const r = c.getBoundingClientRect();
    c.width = r.width * (window.devicePixelRatio > 1 ? 1.5 : 1); c.height = r.height * (window.devicePixelRatio > 1 ? 1.5 : 1);
    const x = c.getContext('2d');
    const s = Math.min(c.width / base.width, c.height / base.height);
    const ox = (c.width - base.width * s) / 2, oy = (c.height - base.height * s) / 2;
    x.fillStyle = '#111'; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(base, ox, oy, base.width * s, base.height * s);
    const T = (v) => (v + H.baseOff) * SCALE * s;
    // district labels
    const done = {};
    x.font = `bold ${Math.max(9, 9 * s * 2)}px Arial`; x.textAlign = 'center';
    for (let j = 0; j < M.NZ; j++) for (let i = 0; i < M.NX; i++) {
      const d = M.district(i, j);
      if (done[d]) continue;
      // find centroid
      let sx = 0, sz = 0, n = 0;
      for (let jj = 0; jj < M.NZ; jj++) for (let ii = 0; ii < M.NX; ii++) if (M.district(ii, jj) === d) { sx += ii; sz += jj; n++; }
      done[d] = 1;
      const cx = ((sx / n) + 0.5) * M.P, cz = ((sz / n) + 0.5) * M.P;
      x.fillStyle = 'rgba(0,0,0,0.6)'; x.fillText(M.DISTRICTS[d].name.toUpperCase(), ox + T(cx) + 1, oy + T(cz) + 1);
      x.fillStyle = '#fff'; x.fillText(M.DISTRICTS[d].name.toUpperCase(), ox + T(cx), oy + T(cz));
    }
    let ly = 18;
    x.textAlign = 'left';
    for (const k in M.GANGS) { x.fillStyle = M.GANGS[k].css; x.fillRect(10, ly - 9, 12, 12); x.fillStyle = '#fff'; x.fillText(M.GANGS[k].name + ' turf', 28, ly + 1); ly += 18; }
    x.textAlign = 'center';
    x.fillStyle = '#9fd3ff'; x.fillText('DETROIT RIVER', ox + T(M.W / 2), oy + T(M.RIVER_Z + 50));
    x.font = `${Math.max(9, 10 * s * 2)}px Arial`; x.fillStyle = '#ddd';
    x.save(); x.translate(ox + T(M.X(7)) - 3, oy + T(M.H * 0.3)); x.rotate(-Math.PI / 2); x.fillText('WOODWARD AVE', 0, 0); x.restore();
    x.fillText('8 MILE RD', ox + T(M.W * 0.3), oy + T(0) - 4);
    x.fillText('JEFFERSON AVE', ox + T(M.W * 0.3), oy + T(M.H) - 4);
    const p = MC.player;
    x.save(); x.translate(ox + T(p.x), oy + T(p.z)); x.rotate(-p.camYaw + Math.PI);
    x.fillStyle = '#ffd400'; x.strokeStyle = '#000'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(0, -10); x.lineTo(7, 8); x.lineTo(0, 4); x.lineTo(-7, 8); x.closePath(); x.fill(); x.stroke();
    x.restore();
  }

  H.pause = function (on) {
    paused = on;
    $('pause').classList.toggle('on', on);
    if (on) document.exitPointerLock && document.exitPointerLock();
  };
  H.isPaused = () => paused;

  // ------------------------------------------------------------------ per-frame
  let lastLoc = '', locT = 0;
  H.update = function (dt) {
    const p = MC.player, g = MC.game;
    $('hpBar').style.width = Math.max(0, p.hp) + '%';
    $('arBar').style.width = Math.max(0, p.armor) + '%';
    $('cash').textContent = '$' + p.cash.toLocaleString();
    const d = MC.weapons.DEFS[p.weapon], inv = p.inventory[p.weapon];
    $('wIcon').textContent = d.icon;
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
    if (p.inCar) { $('speedo').style.display = 'block'; $('speedo').textContent = Math.round(Math.abs(p.inCar.v) * 2.237) + ' MPH'; }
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
    x.restore();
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

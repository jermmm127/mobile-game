'use strict';
// City layout: street grid, districts, road lane graph, sidewalk graph, colliders.
(function () {
  const U = MC.U;
  const M = (MC.map = {});
  M.P = 100; M.NX = 14; M.NZ = 14; M.RW = 12; M.SW = 4; M.LANE = 3; M.IH = 7; // intersection half size
  M.W = M.NX * M.P; M.H = M.NZ * M.P;
  M.X = (i) => i * M.P;
  M.Z = (j) => j * M.P;
  M.RIVER_Z = M.H + M.RW / 2 + 24; // seawall line
  M.BOUNDS = { x0: -45, x1: M.W + 45, z0: -45, z1: M.RIVER_Z };

  // Street names (west -> east, north -> south). Loosely follows Detroit's real grid.
  M.vNames = ['Livernois Ave', 'Dexter Ave', 'Linwood St', 'Rosa Parks Blvd', 'Trumbull Ave', 'Cass Ave', 'Second Ave',
    'Woodward Ave', 'John R St', 'Brush St', 'Beaubien St', 'St. Antoine St', 'Russell St', 'Chene St', 'Mt. Elliott St'];
  M.hNames = ['8 Mile Rd', '7 Mile Rd', 'McNichols Rd', 'Davison Ave', 'Clairmount Ave', 'W. Grand Blvd', 'Holbrook Ave',
    'Warren Ave', 'Mack Ave', 'MLK Jr Blvd', 'Montcalm St', 'Gratiot Ave', 'Michigan Ave', 'Larned St', 'Jefferson Ave'];

  M.DISTRICTS = {
    suburbs: { name: '8 Mile', color: '#4f6b3a' },
    newcenter: { name: 'New Center', color: '#7a6a55' },
    midtown: { name: 'Midtown', color: '#6d6170' },
    downtown: { name: 'Downtown', color: '#5d6773' },
    greektown: { name: 'Greektown', color: '#7b4f5c' },
    corktown: { name: 'Corktown', color: '#6f5243' },
    mexicantown: { name: 'Mexicantown', color: '#7d5a3a' },
    rivertown: { name: 'Rivertown', color: '#56606a' },
    market: { name: 'Eastern Market', color: '#7a4b3b' },
    westside: { name: 'West Side', color: '#4d6640' },
    eastside: { name: 'East Side', color: '#4a6242' },
  };
  M.district = function (i, j) {
    if (j <= 1) return 'suburbs';
    if (i >= 5 && i <= 8 && j >= 2 && j <= 4) return 'newcenter';
    if (i >= 10 && i <= 12 && j >= 7 && j <= 9) return 'market';
    if (i >= 5 && i <= 9 && j >= 5 && j <= 8) return 'midtown';
    if (i >= 5 && i <= 9 && j >= 9) return 'downtown';
    if (i >= 10 && i <= 11 && j >= 10 && j <= 12) return 'greektown';
    if (i >= 12 && j >= 10) return 'rivertown';
    if (i >= 10 && j >= 13) return 'rivertown';
    if (i >= 2 && i <= 4 && j >= 9) return 'corktown';
    if (i <= 1 && j >= 9) return 'mexicantown';
    if (i <= 4) return 'westside';
    return 'eastside';
  };
  // landmark / special blocks
  M.SPECIAL = {
    '9,13': 'rencen', '8,9': 'stadium', '7,11': 'park', '7,13': 'plaza', '6,3': 'fisher', '2,11': 'station',
    '7,6': 'museum', '6,8': 'hospital', '5,10': 'police', '3,11': 'gunshop', '11,4': 'gunshop', '9,6': 'gunshop',
    '6,12': 'casino', '1,1': 'gunshop', '12,13': 'warehouses',
    '8,11': 'bank', '8,6': 'bank', '7,3': 'bank',
    '4,9': 'autoshop', '11,6': 'autoshop', '2,3': 'autoshop', '12,1': 'autoshop',
    '11,5': 'compound', '1,5': 'compound', '0,12': 'compound',
    '3,6': 'gas', '10,3': 'gas', '4,1': 'gas', '12,6': 'gas', '1,7': 'gas', '13,2': 'gas', '9,1': 'gas',
  };
  // gang territories
  M.GANGS = {
    kings: { name: 'Eastside Kings', color: 0x9b30ff, css: '#9b30ff' },
    vipers: { name: 'Westside Vipers', color: 0x22c55e, css: '#22c55e' },
    locos: { name: 'Southwest Locos', color: 0xef233c, css: '#ef233c' },
  };
  M.gangAt = function (i, j) {
    const d = M.district(i, j);
    if (d === 'eastside' && j >= 2) return 'kings';
    if (d === 'westside' && j >= 3) return 'vipers';
    if (d === 'mexicantown' || (i === 2 && j >= 12)) return 'locos';
    return null;
  };
  M.gangAtPos = function (x, z) { const b = M.blockAt(x, z); return b ? M.gangAt(b.i, b.j) : null; };
  M.HOSPITAL_SPAWN = { x: M.X(6) + 50, z: M.Z(8) + M.P - M.RW / 2 - 2 };
  M.POLICE_SPAWN = { x: M.X(5) + 50, z: M.Z(10) + M.P - M.RW / 2 - 2 };

  M.isRoad = function (x, z) {
    if (x < -M.RW / 2 || x > M.W + M.RW / 2 || z < -M.RW / 2 || z > M.H + M.RW / 2) return false;
    const mx = ((x % M.P) + M.P) % M.P, mz = ((z % M.P) + M.P) % M.P;
    return mx < M.RW / 2 || mx > M.P - M.RW / 2 || mz < M.RW / 2 || mz > M.P - M.RW / 2;
  };
  M.groundH = function (x, z) { return M.isRoad(x, z) ? 0 : 0.15; };
  M.blockAt = function (x, z) {
    const i = Math.floor(x / M.P), j = Math.floor(z / M.P);
    if (i < 0 || j < 0 || i >= M.NX || j >= M.NZ) return null;
    return { i, j };
  };
  M.districtAt = function (x, z) {
    if (z < -45) return z < -400 ? 'Shelby Township' : 'M-53 North';
    if (z > M.H + M.RW / 2) return 'Riverwalk';
    const b = M.blockAt(U.clamp(x, 0, M.W - 1), U.clamp(z, 0, M.H - 1));
    return M.DISTRICTS[M.district(b.i, b.j)].name;
  };
  M.streetAt = function (x, z) {
    if (z < -45) return z < -400 ? 'Hidden Lake Dr' : 'Van Dyke Fwy';
    const ri = U.clamp(Math.round(x / M.P), 0, M.NX), rj = U.clamp(Math.round(z / M.P), 0, M.NZ);
    const dx = Math.abs(x - M.X(ri)), dz = Math.abs(z - M.Z(rj));
    return dx < dz ? M.vNames[ri] : M.hNames[rj];
  };

  // ---------------- colliders (static AABBs, spatial hash) ----------------
  const CS = 20;
  M.cols = [];
  M.colGrid = new Map();
  const key = (cx, cz) => cx * 4096 + cz;
  M.addCol = function (x0, z0, x1, z1, y0, y1, tag) {
    if (x1 < x0) [x0, x1] = [x1, x0];
    if (z1 < z0) [z0, z1] = [z1, z0];
    const c = { x0, z0, x1, z1, y0: y0 === undefined ? 0 : y0, y1: y1 === undefined ? 999 : y1, tag };
    M.cols.push(c);
    for (let cx = Math.floor(x0 / CS); cx <= Math.floor(x1 / CS); cx++)
      for (let cz = Math.floor(z0 / CS); cz <= Math.floor(z1 / CS); cz++) {
        const k = key(cx + 100, cz + 100);
        let a = M.colGrid.get(k);
        if (!a) M.colGrid.set(k, (a = []));
        a.push(c);
      }
    return c;
  };
  const qres = [], seen = new Set();
  M.queryCols = function (x0, z0, x1, z1) {
    qres.length = 0; seen.clear();
    for (let cx = Math.floor(x0 / CS); cx <= Math.floor(x1 / CS); cx++)
      for (let cz = Math.floor(z0 / CS); cz <= Math.floor(z1 / CS); cz++) {
        const a = M.colGrid.get(key(cx + 100, cz + 100));
        if (!a) continue;
        for (let k = 0; k < a.length; k++) if (!seen.has(a[k])) { seen.add(a[k]); qres.push(a[k]); }
      }
    return qres;
  };
  // push a circle out of colliders. returns {x,z,hit,nx,nz}
  const pres = { x: 0, z: 0, hit: false, nx: 0, nz: 0 };
  M.pushOut = function (x, z, r, y0, y1) {
    pres.hit = false; pres.nx = 0; pres.nz = 0;
    for (let iter = 0; iter < 2; iter++) {
      const cs = M.queryCols(x - r, z - r, x + r, z + r);
      for (let k = 0; k < cs.length; k++) {
        const c = cs[k];
        if (c.y1 <= y0 || c.y0 >= y1) continue;
        const px = U.clamp(x, c.x0, c.x1), pz = U.clamp(z, c.z0, c.z1);
        let dx = x - px, dz = z - pz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2), push = r - d;
          dx /= d; dz /= d;
          x += dx * push; z += dz * push;
          pres.nx += dx; pres.nz += dz;
        } else {
          // centre inside box: push along smallest axis
          const l = x - c.x0, rr = c.x1 - x, t = z - c.z0, b = c.z1 - z;
          const m = Math.min(l, rr, t, b);
          if (m === l) { x = c.x0 - r; pres.nx -= 1; }
          else if (m === rr) { x = c.x1 + r; pres.nx += 1; }
          else if (m === t) { z = c.z0 - r; pres.nz -= 1; }
          else { z = c.z1 + r; pres.nz += 1; }
        }
        pres.hit = true;
      }
    }
    // world bounds
    const B = M.BOUNDS;
    if (x < B.x0 + r) { x = B.x0 + r; pres.hit = true; pres.nx += 1; }
    if (x > B.x1 - r) { x = B.x1 - r; pres.hit = true; pres.nx -= 1; }
    if (z < B.z0 + r) { z = B.z0 + r; pres.hit = true; pres.nz += 1; }
    if (z > B.z1 - r) { z = B.z1 - r; pres.hit = true; pres.nz -= 1; }
    const l = Math.hypot(pres.nx, pres.nz) || 1;
    pres.nx /= l; pres.nz /= l;
    pres.x = x; pres.z = z;
    return pres;
  };
  M.pointBlocked = function (x, y, z) {
    const cs = M.queryCols(x, z, x, z);
    for (let k = 0; k < cs.length; k++) {
      const c = cs[k];
      if (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1 && y > c.y0 && y < c.y1) return true;
    }
    return false;
  };
  // ray vs static colliders. returns {t, nx,ny,nz} or null
  M.rayCols = function (ox, oy, oz, dx, dy, dz, maxT) {
    let best = maxT, bn = null;
    const step = CS;
    const steps = Math.ceil(maxT / step) + 1;
    const tested = new Set();
    for (let s = 0; s < steps; s++) {
      const t0 = s * step, t1 = Math.min(maxT, (s + 1) * step);
      if (t0 > best) break;
      const ax = ox + dx * t0, az = oz + dz * t0, bx = ox + dx * t1, bz = oz + dz * t1;
      const cs = M.queryCols(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz));
      for (let k = 0; k < cs.length; k++) {
        const c = cs[k];
        if (tested.has(c)) continue;
        tested.add(c);
        // slab test
        let tmin = 0, tmax = best, n = 0;
        const sl = [[ox, dx, c.x0, c.x1], [oy, dy, c.y0, c.y1], [oz, dz, c.z0, c.z1]];
        let ok = true;
        for (let a = 0; a < 3; a++) {
          const [o, d, lo, hi] = sl[a];
          if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) { ok = false; break; } continue; }
          let ta = (lo - o) / d, tb = (hi - o) / d, na = -(a + 1);
          if (ta > tb) { const tt = ta; ta = tb; tb = tt; na = a + 1; }
          if (ta > tmin) { tmin = ta; n = na; }
          if (tb < tmax) tmax = tb;
          if (tmin > tmax) { ok = false; break; }
        }
        if (ok && tmin > 0.001 && tmin < best) {
          best = tmin;
          const ax2 = Math.abs(n) - 1, sg = n < 0 ? -1 : 1;
          // n<0 means we entered through the "lo" face when direction positive
          const dirc = ax2 === 0 ? dx : ax2 === 1 ? dy : dz;
          const nn = [0, 0, 0]; nn[ax2] = dirc > 0 ? -1 : 1;
          void sg;
          bn = nn;
        }
      }
    }
    if (!bn) return null;
    return { t: best, nx: bn[0], ny: bn[1], nz: bn[2] };
  };

  // ---------------- road lane graph ----------------
  M.nodes = [];
  M.lanes = [];
  for (let j = 0; j <= M.NZ; j++)
    for (let i = 0; i <= M.NX; i++)
      M.nodes.push({ id: M.nodes.length, i, j, x: M.X(i), z: M.Z(j), out: [], inn: [] });
  M.nodeAt = (i, j) => (i < 0 || j < 0 || i > M.NX || j > M.NZ ? null : M.nodes[j * (M.NX + 1) + i]);
  function addLane(a, b) {
    const dx = Math.sign(b.x - a.x), dz = Math.sign(b.z - a.z);
    const rx = -dz, rz = dx; // right-hand side
    const L = {
      id: M.lanes.length, from: a, to: b, dx, dz, rx, rz,
      sx: a.x + dx * M.IH + rx * M.LANE, sz: a.z + dz * M.IH + rz * M.LANE,
      ex: b.x - dx * M.IH + rx * M.LANE, ez: b.z - dz * M.IH + rz * M.LANE,
      len: M.P - 2 * M.IH, axis: dx !== 0 ? 'ew' : 'ns', heading: Math.atan2(dx, dz), cars: new Set(),
    };
    M.lanes.push(L);
    a.out.push(L); b.inn.push(L);
  }
  for (let j = 0; j <= M.NZ; j++)
    for (let i = 0; i <= M.NX; i++) {
      const a = M.nodeAt(i, j), r = M.nodeAt(i + 1, j), d = M.nodeAt(i, j + 1);
      if (r) { addLane(a, r); addLane(r, a); }
      if (d) { addLane(a, d); addLane(d, a); }
    }
  M.nodes.forEach((n) => (n.signal = n.out.length >= 3));
  // next-lane options for a lane (excluding u-turn)
  M.nextLanes = function (L) {
    const opts = L.to.out.filter((o) => !(o.to === L.from));
    return opts.length ? opts : L.to.out;
  };
  M.turnType = function (L, O) {
    const cross = L.dx * O.dz - L.dz * O.dx;
    if (L.dx === O.dx && L.dz === O.dz) return 'straight';
    // x east, z south: cross>0 means right turn
    return cross > 0 ? 'right' : 'left';
  };
  const curveCache = new Map();
  M.curve = function (L, O) {
    const k = L.id * 10000 + O.id;
    let c = curveCache.get(k);
    if (c) return c;
    const p0 = [L.ex, L.ez], p2 = [O.sx, O.sz];
    let p1;
    if (L.dx === O.dx && L.dz === O.dz) p1 = [(p0[0] + p2[0]) / 2, (p0[1] + p2[1]) / 2];
    else if (L.dx === 0) p1 = [p0[0], p2[1]];
    else p1 = [p2[0], p0[1]];
    let len = 0, px = p0[0], pz = p0[1];
    for (let s = 1; s <= 10; s++) {
      const t = s / 10, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, cc = t * t;
      const x = a * p0[0] + b * p1[0] + cc * p2[0], z = a * p0[1] + b * p1[1] + cc * p2[1];
      len += Math.hypot(x - px, z - pz); px = x; pz = z;
    }
    c = { p0, p1, p2, len, type: M.turnType(L, O) };
    curveCache.set(k, c);
    return c;
  };
  M.curvePoint = function (c, t, out) {
    const a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, cc = t * t;
    out.x = a * c.p0[0] + b * c.p1[0] + cc * c.p2[0];
    out.z = a * c.p0[1] + b * c.p1[1] + cc * c.p2[1];
    const dx = 2 * (1 - t) * (c.p1[0] - c.p0[0]) + 2 * t * (c.p2[0] - c.p1[0]);
    const dz = 2 * (1 - t) * (c.p1[1] - c.p0[1]) + 2 * t * (c.p2[1] - c.p1[1]);
    out.h = Math.atan2(dx, dz);
    return out;
  };

  // ---------------- traffic signals (global synchronised phases) ----------------
  M.CYCLE = 22;
  M.signalPhase = function (time) {
    const t = time % M.CYCLE;
    if (t < 9) return { ns: 'g', ew: 'r' };
    if (t < 11) return { ns: 'y', ew: 'r' };
    if (t < 20) return { ns: 'r', ew: 'g' };
    return { ns: 'r', ew: 'y' };
  };

  // ---------------- sidewalk graph for pedestrians ----------------
  M.pnodes = [];
  const pIdx = (i, j, k) => (j * M.NX + i) * 4 + k; // k: 0 NW,1 NE,2 SE,3 SW
  const o = M.RW / 2 + M.SW / 2;
  for (let j = 0; j < M.NZ; j++)
    for (let i = 0; i < M.NX; i++) {
      const x0 = M.X(i) + o, x1 = M.X(i + 1) - o, z0 = M.Z(j) + o, z1 = M.Z(j + 1) - o;
      M.pnodes.push({ x: x0, z: z0, n: [] }, { x: x1, z: z0, n: [] }, { x: x1, z: z1, n: [] }, { x: x0, z: z1, n: [] });
    }
  function plink(a, b, cross) { M.pnodes[a].n.push({ id: b, cross }); M.pnodes[b].n.push({ id: a, cross }); }
  for (let j = 0; j < M.NZ; j++)
    for (let i = 0; i < M.NX; i++) {
      plink(pIdx(i, j, 0), pIdx(i, j, 1), null);
      plink(pIdx(i, j, 1), pIdx(i, j, 2), null);
      plink(pIdx(i, j, 2), pIdx(i, j, 3), null);
      plink(pIdx(i, j, 3), pIdx(i, j, 0), null);
      if (i + 1 < M.NX) { plink(pIdx(i, j, 1), pIdx(i + 1, j, 0), 'ew'); plink(pIdx(i, j, 2), pIdx(i + 1, j, 3), 'ew'); }
      if (j + 1 < M.NZ) { plink(pIdx(i, j, 3), pIdx(i, j + 1, 0), 'ns'); plink(pIdx(i, j, 2), pIdx(i, j + 1, 1), 'ns'); }
    }
  M.nearestPNode = function (x, z) {
    const i = U.clamp(Math.floor(x / M.P), 0, M.NX - 1), j = U.clamp(Math.floor(z / M.P), 0, M.NZ - 1);
    let best = -1, bd = 1e9;
    for (let k = 0; k < 4; k++) {
      const id = pIdx(i, j, k), n = M.pnodes[id], d = (n.x - x) ** 2 + (n.z - z) ** 2;
      if (d < bd) { bd = d; best = id; }
    }
    return best;
  };
})();

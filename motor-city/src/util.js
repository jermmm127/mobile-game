'use strict';
// Shared helpers: math, seeded RNG, geometry builder, procedural textures.
window.MC = window.MC || {};
(function () {
  const U = (MC.U = {});
  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.rand = (a, b) => a + Math.random() * (b - a);
  U.randi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  U.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  U.chance = (p) => Math.random() < p;
  U.angDiff = (a, b) => {
    let d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  };
  U.rng = function (seed) {
    let s = seed >>> 0;
    const f = () => {
      s |= 0; s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.range = (a, b) => a + f() * (b - a);
    f.int = (a, b) => Math.floor(a + f() * (b - a + 1));
    f.pick = (arr) => arr[Math.floor(f() * arr.length)];
    f.chance = (p) => f() < p;
    return f;
  };

  // ---------- colour cache ----------
  const cache = new Map();
  U.rgb = function (c) {
    if (Array.isArray(c)) return c;
    let v = cache.get(c);
    if (!v) {
      const col = new THREE.Color(c);
      v = [col.r, col.g, col.b];
      cache.set(c, v);
    }
    return v;
  };
  U.mix = function (a, b, t) {
    const A = U.rgb(a), B = U.rgb(b);
    return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t];
  };
  U.mul = function (a, f) {
    const A = U.rgb(a);
    return [Math.min(1, A[0] * f), Math.min(1, A[1] * f), Math.min(1, A[2] * f)];
  };

  // ---------- Geo: merges boxes / quads into a single BufferGeometry ----------
  // skip bitmask: 1=+x 2=-x 4=+y 8=-y 16=+z 32=-z
  class Geo {
    constructor(textured) {
      this.t = !!textured;
      this.p = []; this.n = []; this.c = []; this.uv = []; this.i = [];
      this.v = 0;
    }
    _face(pts, nx, ny, nz, col, uvs) {
      const c = U.rgb(col), b = this.v;
      for (let k = 0; k < 4; k++) {
        const p = pts[k];
        this.p.push(p[0], p[1], p[2]);
        this.n.push(nx, ny, nz);
        this.c.push(c[0], c[1], c[2]);
        if (this.t) this.uv.push(uvs ? uvs[k * 2] : 0.01, uvs ? uvs[k * 2 + 1] : 0.01);
      }
      this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
      this.v += 4;
    }
    box(x0, y0, z0, x1, y1, z1, col, skip, s) {
      if (skip === undefined) skip = 8;
      const t = this.t && s;
      const uvw = (w, h) => (t ? [0, 0, w / s, 0, w / s, h / s, 0, h / s] : null);
      const h = y1 - y0;
      if (!(skip & 1)) this._face([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], 1, 0, 0, col, uvw(z1 - z0, h));
      if (!(skip & 2)) this._face([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], -1, 0, 0, col, uvw(z1 - z0, h));
      if (!(skip & 16)) this._face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], 0, 0, 1, col, uvw(x1 - x0, h));
      if (!(skip & 32)) this._face([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], 0, 0, -1, col, uvw(x1 - x0, h));
      if (!(skip & 4)) this._face([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], 0, 1, 0, col, null);
      if (!(skip & 8)) this._face([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], 0, -1, 0, col, null);
    }
    // box given centre + size
    cbox(cx, cy, cz, sx, sy, sz, col, skip) {
      this.box(cx - sx / 2, cy - sy / 2, cz - sz / 2, cx + sx / 2, cy + sy / 2, cz + sz / 2, col, skip);
    }
    quad(a, b, c, d, col, uvs) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      this._face([a, b, c, d], nx / l, ny / l, nz / l, col, uvs);
    }
    tri(a, b, c, col) { this.quad(a, b, c, c, col); }
    // horizontal quad at height y
    hquad(x0, z0, x1, z1, y, col, uvs) {
      this._face([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], 0, 1, 0, col, uvs);
    }
    cyl(cx, cz, r, y0, y1, seg, col, s, cap) {
      const h = y1 - y0, circ = 2 * Math.PI * r;
      for (let k = 0; k < seg; k++) {
        const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2;
        const x0 = cx + Math.sin(a0) * r, z0 = cz + Math.cos(a0) * r;
        const x1 = cx + Math.sin(a1) * r, z1 = cz + Math.cos(a1) * r;
        const am = (a0 + a1) / 2;
        let uvs = null;
        if (this.t && s) {
          const u0 = ((k / seg) * circ) / s, u1 = (((k + 1) / seg) * circ) / s;
          uvs = [u0, 0, u1, 0, u1, h / s, u0, h / s];
        }
        this._face([[x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0]], Math.sin(am), 0, Math.cos(am), col, uvs);
        if (cap !== false) this._face([[cx, y1, cz], [x0, y1, z0], [x1, y1, z1], [cx, y1, cz]], 0, 1, 0, col, null);
      }
    }
    pyramid(x0, z0, x1, z1, y0, h, col) {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, top = [cx, y0 + h, cz];
      this.tri([x0, y0, z1], [x1, y0, z1], top, col);
      this.tri([x1, y0, z1], [x1, y0, z0], top, col);
      this.tri([x1, y0, z0], [x0, y0, z0], top, col);
      this.tri([x0, y0, z0], [x0, y0, z1], top, col);
    }
    // gable roof; ridge along x if alongX else along z
    gable(x0, z0, x1, z1, y0, h, col, alongX, endCol) {
      endCol = endCol || col;
      if (alongX) {
        const zc = (z0 + z1) / 2;
        this.quad([x0, y0, z1], [x1, y0, z1], [x1, y0 + h, zc], [x0, y0 + h, zc], col);
        this.quad([x1, y0, z0], [x0, y0, z0], [x0, y0 + h, zc], [x1, y0 + h, zc], col);
        this.tri([x0, y0, z0], [x0, y0, z1], [x0, y0 + h, zc], endCol);
        this.tri([x1, y0, z1], [x1, y0, z0], [x1, y0 + h, zc], endCol);
      } else {
        const xc = (x0 + x1) / 2;
        this.quad([x1, y0, z1], [x1, y0, z0], [xc, y0 + h, z0], [xc, y0 + h, z1], col);
        this.quad([x0, y0, z0], [x0, y0, z1], [xc, y0 + h, z1], [xc, y0 + h, z0], col);
        this.tri([x0, y0, z1], [x1, y0, z1], [xc, y0 + h, z1], endCol);
        this.tri([x1, y0, z0], [x0, y0, z0], [xc, y0 + h, z0], endCol);
      }
    }
    get empty() { return this.v === 0; }
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
      const n8 = new Int8Array(this.n.length), c8 = new Uint8Array(this.c.length);
      for (let k = 0; k < this.n.length; k++) n8[k] = Math.round(this.n[k] * 127);
      for (let k = 0; k < this.c.length; k++) c8[k] = Math.round(Math.min(1, this.c[k]) * 255);
      g.setAttribute('normal', new THREE.BufferAttribute(n8, 3, true));
      g.setAttribute('color', new THREE.BufferAttribute(c8, 3, true));
      if (this.t) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
      g.setIndex(this.i);
      g.computeBoundingSphere();
      g.computeBoundingBox();
      return g;
    }
    mesh(mat, freeAfterUpload) {
      const g = this.geometry();
      if (freeAfterUpload) for (const k in g.attributes) g.attributes[k].onUpload(function () { this.array = null; });
      if (freeAfterUpload && g.index) g.index.onUpload(function () { this.array = null; });
      const m = new THREE.Mesh(g, mat);
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      return m;
    }
  }
  U.Geo = Geo;

  // ---------- canvas textures ----------
  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  U.canvas = canvas;
  function tex(c, repeat) {
    const t = new THREE.CanvasTexture(c);
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }
  U.tex = tex;
  function noise(ctx, w, h, amt, alpha) {
    const img = ctx.getImageData(0, 0, w, h), d = img.data;
    for (let k = 0; k < d.length; k += 4) {
      const n = (Math.random() - 0.5) * amt;
      d[k] += n; d[k + 1] += n; d[k + 2] += n;
      if (alpha) d[k + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }

  // facade texture: 8x8 bays tile; returns {map, emis}
  U.facadeTextures = function (style) {
    const S = 512, B = 64;
    const c = canvas(S, S), e = canvas(S, S);
    const x = c.getContext('2d'), ex = e.getContext('2d');
    ex.fillStyle = '#000'; ex.fillRect(0, 0, S, S);
    const r = U.rng(style === 'tower' ? 7 : 3);
    // roughness map (green channel): glass panes glossy, walls matte
    const rc = canvas(S / 4, S / 4), rx = rc.getContext('2d');
    rx.fillStyle = style === 'tower' ? '#a8a8a8' : '#e0e0e0'; rx.fillRect(0, 0, S / 4, S / 4); rx.scale(0.25, 0.25);
    if (style === 'tower') {
      x.fillStyle = '#e8eef2'; x.fillRect(0, 0, S, S);
      for (let by = 0; by < 8; by++) for (let bx = 0; bx < 8; bx++) {
        const px = bx * B, py = by * B;
        const g = x.createLinearGradient(px, py, px + B, py + B);
        const tint = r.range(0, 30);
        g.addColorStop(0, `rgb(${120 + tint},${160 + tint},${185 + tint})`);
        g.addColorStop(0.5, `rgb(${55 + tint},${85 + tint},${110 + tint})`);
        g.addColorStop(1, `rgb(${70 + tint},${100 + tint},${125 + tint})`);
        x.fillStyle = g;
        x.fillRect(px + 4, py + 4, B - 6, B - 14);
        rx.fillStyle = '#161616'; rx.fillRect(px + 4, py + 4, B - 6, B - 14);
        x.fillStyle = '#9aa7b0';
        x.fillRect(px + 4, py + B - 10, B - 6, 8);
        if (r.chance(0.28)) {
          ex.fillStyle = r.chance(0.5) ? '#fff6d8' : '#cfe6ff';
          ex.fillRect(px + 6, py + 6, B - 10, B - 18);
        }
      }
    } else {
      x.fillStyle = '#f2ece6'; x.fillRect(0, 0, S, S);
      // brick courses
      x.strokeStyle = 'rgba(0,0,0,0.10)'; x.lineWidth = 1;
      for (let yy = 0; yy < S; yy += 6) {
        x.beginPath(); x.moveTo(0, yy); x.lineTo(S, yy); x.stroke();
        for (let xx = (yy / 6) % 2 ? 0 : 7; xx < S; xx += 14) {
          x.beginPath(); x.moveTo(xx, yy); x.lineTo(xx, yy + 6); x.stroke();
        }
      }
      noise(x, S, S, 22);
      for (let by = 0; by < 8; by++) for (let bx = 0; bx < 8; bx++) {
        const px = bx * B, py = by * B;
        // lintel + sill
        x.fillStyle = 'rgba(255,255,255,0.55)';
        x.fillRect(px + 14, py + 10, 36, 4);
        x.fillRect(px + 12, py + 52, 40, 4);
        const broken = style === 'ruin' && r.chance(0.45);
        const g = x.createLinearGradient(px, py + 14, px + 30, py + 52);
        if (broken) { g.addColorStop(0, '#111'); g.addColorStop(1, '#222'); }
        else { g.addColorStop(0, '#8fa6b8'); g.addColorStop(0.45, '#2b3946'); g.addColorStop(1, '#3a4a58'); }
        x.fillStyle = g;
        x.fillRect(px + 16, py + 14, 32, 38);
        if (!broken) { rx.fillStyle = '#262626'; rx.fillRect(px + 16, py + 14, 32, 38); }
        x.fillStyle = 'rgba(230,230,230,0.8)';
        x.fillRect(px + 31, py + 14, 2, 38);
        x.fillRect(px + 16, py + 30, 32, 2);
        if (!broken && r.chance(0.3)) {
          ex.fillStyle = r.chance(0.75) ? '#ffd890' : '#a9c8ff';
          ex.fillRect(px + 16, py + 14, 32, 38);
          ex.fillStyle = '#000';
          ex.fillRect(px + 31, py + 14, 2, 38);
          ex.fillRect(px + 16, py + 30, 32, 2);
        }
      }
    }
    return { map: tex(c, true), emis: tex(e, true), rough: tex(rc, true) };
  };

  U.roadTexture = function () {
    const c = canvas(128, 512), x = c.getContext('2d');
    x.fillStyle = '#3a3b3e'; x.fillRect(0, 0, 128, 512);
    noise(x, 128, 512, 26);
    x.strokeStyle = 'rgba(20,20,20,0.6)'; x.lineWidth = 1;
    for (let k = 0; k < 6; k++) {
      x.beginPath();
      let px = Math.random() * 128, py = Math.random() * 512;
      x.moveTo(px, py);
      for (let s = 0; s < 6; s++) { px += (Math.random() - 0.5) * 20; py += Math.random() * 30; x.lineTo(px, py); }
      x.stroke();
    }
    x.fillStyle = '#e2b437';
    x.fillRect(61, 0, 2, 512); x.fillRect(65, 0, 2, 512);
    x.fillStyle = '#d8d8d8';
    x.fillRect(6, 0, 2, 512); x.fillRect(120, 0, 2, 512);
    return tex(c, true);
  };
  U.interTexture = function () {
    const c = canvas(256, 256), x = c.getContext('2d');
    x.fillStyle = '#3a3b3e'; x.fillRect(0, 0, 256, 256);
    noise(x, 256, 256, 26);
    x.fillStyle = '#dcdcdc';
    for (let k = 0; k < 9; k++) {
      const o = 26 + k * 23;
      x.fillRect(o, 4, 12, 30); x.fillRect(o, 222, 12, 30);
      x.fillRect(4, o, 30, 12); x.fillRect(222, o, 30, 12);
    }
    return tex(c, false);
  };
  U.concreteTexture = function () {
    const c = canvas(128, 128), x = c.getContext('2d');
    x.fillStyle = '#b9b6b0'; x.fillRect(0, 0, 128, 128);
    noise(x, 128, 128, 18);
    x.strokeStyle = 'rgba(0,0,0,0.25)';
    x.strokeRect(0.5, 0.5, 127, 127);
    x.beginPath(); x.moveTo(64, 0); x.lineTo(64, 128); x.moveTo(0, 64); x.lineTo(128, 64); x.stroke();
    return tex(c, true);
  };
  U.SIGNS = ['LIQUOR', 'CONEY ISLAND', 'BAR', 'MOTOR CITY ARMS', 'PIZZA', 'PAWN', 'HOTEL', 'MARKET',
    'COFFEE', 'DINER', 'POLICE', 'HOSPITAL', 'GAS & GO', 'CASINO', 'MUSEUM', 'BBQ', 'FIRST MOTOR BANK', 'TATTOO', 'AUTO BODY', 'TACOS', 'THREADS', 'BARBER', 'IRON GYM', 'REALTY'];
  U.signTexture = function () {
    const c = canvas(1024, 768), x = c.getContext('2d');
    const cols = ['#ff4d6d', '#ffd166', '#06d6a0', '#ff8c42', '#ef476f', '#ffd166', '#c77dff', '#90e0ef',
      '#f4a261', '#4cc9f0', '#4895ef', '#ff5c5c', '#ffbe0b', '#f72585', '#e0e0e0', '#ff7b00', '#ffd700', '#ff4df0', '#ff9ecf', '#7bff6b', '#ff6ec7', '#7ae7ff', '#ff3b3b', '#9dff6b'];
    U.SIGNS.forEach((s, k) => {
      const px = (k % 4) * 256, py = Math.floor(k / 4) * 128;
      x.fillStyle = '#141018'; x.fillRect(px, py, 256, 128);
      x.strokeStyle = cols[k]; x.lineWidth = 5; x.strokeRect(px + 8, py + 8, 240, 112);
      x.fillStyle = cols[k];
      x.shadowColor = cols[k]; x.shadowBlur = 14;
      const fs = s.length > 10 ? 30 : s.length > 6 ? 40 : 54;
      x.font = `900 ${fs}px Arial Black, Arial, sans-serif`;
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(s, px + 128, py + 66, 228);
      x.shadowBlur = 0;
    });
    const t = tex(c, false);
    return t;
  };
  U.signUV = function (k) {
    const u0 = (k % 4) / 4, v1 = 1 - Math.floor(k / 4) / 6;
    const u1 = u0 + 0.25, v0 = v1 - 1 / 6;
    return [u0, v0, u1, v0, u1, v1, u0, v1];
  };
  // 2x2 atlas of colourful street murals
  U.muralTexture = function () {
    const S = 512, c = canvas(S * 2, S * 2), x = c.getContext('2d');
    const r = U.rng(313);
    const pals = [['#ff006e', '#fb5607', '#ffbe0b', '#3a86ff', '#8338ec'], ['#06d6a0', '#118ab2', '#ffd166', '#ef476f', '#073b4c'],
      ['#f72585', '#7209b7', '#4cc9f0', '#f8f9fa', '#3a0ca3'], ['#ffb703', '#fb8500', '#219ebc', '#023047', '#8ecae6']];
    const words = ['DETROIT', 'MOTOR CITY', '313', 'D-TOWN'];
    for (let k = 0; k < 4; k++) {
      const ox = (k % 2) * S, oy = Math.floor(k / 2) * S, p = pals[k];
      x.save(); x.beginPath(); x.rect(ox, oy, S, S); x.clip();
      const g = x.createLinearGradient(ox, oy, ox + S, oy + S); g.addColorStop(0, p[0]); g.addColorStop(1, p[3]);
      x.fillStyle = g; x.fillRect(ox, oy, S, S);
      for (let q = 0; q < 14; q++) {
        x.fillStyle = p[r.int(0, 4)]; x.globalAlpha = 0.85;
        x.beginPath();
        if (q % 3 === 0) x.arc(ox + r() * S, oy + r() * S, 30 + r() * 110, 0, 7);
        else { x.moveTo(ox + r() * S, oy + r() * S); for (let t = 0; t < 4; t++) x.lineTo(ox + r() * S, oy + r() * S); }
        x.fill();
      }
      x.globalAlpha = 1;
      x.font = '900 ' + (words[k].length > 6 ? 78 : 130) + 'px Arial Black, Arial';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.lineWidth = 12; x.strokeStyle = '#111'; x.strokeText(words[k], ox + S / 2, oy + S * 0.55);
      x.fillStyle = p[2] === '#f8f9fa' ? '#ffd60a' : '#ffffff'; x.fillText(words[k], ox + S / 2, oy + S * 0.55);
      x.restore();
    }
    return tex(c, false);
  };
  U.muralUV = function (k) {
    const u0 = (k % 2) / 2, v1 = 1 - Math.floor(k / 2) / 2;
    return [u0, v1 - 0.5, u0 + 0.5, v1 - 0.5, u0 + 0.5, v1, u0, v1];
  };
  U.splatTexture = function (dark) {
    const S = 128, c = canvas(S, S), x = c.getContext('2d');
    const col = dark ? '20,20,20' : '120,0,0';
    for (let k = 0; k < 18; k++) {
      const a = Math.random() * Math.PI * 2, d = Math.random() * 34;
      const r = 6 + Math.random() * (dark ? 6 : 20);
      x.fillStyle = `rgba(${col},${0.6 + Math.random() * 0.4})`;
      x.beginPath(); x.arc(64 + Math.cos(a) * d * (dark ? 0.2 : 1), 64 + Math.sin(a) * d * (dark ? 0.2 : 1), r, 0, 7); x.fill();
    }
    if (!dark) for (let k = 0; k < 30; k++) {
      const a = Math.random() * Math.PI * 2, d = 30 + Math.random() * 30;
      x.fillStyle = `rgba(${col},0.9)`;
      x.beginPath(); x.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 1 + Math.random() * 3, 0, 7); x.fill();
    }
    return tex(c, false);
  };
  U.dotTexture = function () {
    const c = canvas(32, 32), x = c.getContext('2d');
    const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.6, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 32, 32);
    return tex(c, false);
  };
})();

// ---------- Merge: combine THREE geometries (with per-part colour + transform) into one ----------
(function () {
  const U = MC.U;
  const o3 = new THREE.Object3D();
  U.mat4 = function (x, y, z, rx, ry, rz, sx, sy, sz) {
    o3.position.set(x || 0, y || 0, z || 0);
    o3.rotation.set(rx || 0, ry || 0, rz || 0);
    o3.scale.set(sx === undefined ? 1 : sx, sy === undefined ? (sx === undefined ? 1 : sx) : sy, sz === undefined ? (sx === undefined ? 1 : sx) : sz);
    o3.updateMatrix();
    return o3.matrix.clone();
  };
  class Merge {
    constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.v = 0; }
    add(geo, col, m) {
      const g = geo.index ? geo.clone() : geo.clone();
      if (m) g.applyMatrix4(m);
      const pos = g.attributes.position, nor = g.attributes.normal;
      const c = U.rgb(col), base = this.v;
      for (let k = 0; k < pos.count; k++) {
        this.p.push(pos.getX(k), pos.getY(k), pos.getZ(k));
        this.n.push(nor.getX(k), nor.getY(k), nor.getZ(k));
        this.c.push(c[0], c[1], c[2]);
      }
      if (g.index) for (let k = 0; k < g.index.count; k++) this.i.push(base + g.index.getX(k));
      else for (let k = 0; k < pos.count; k++) this.i.push(base + k);
      this.v += pos.count;
      g.dispose();
      return this;
    }
    // helpers ---------------------------------------------------------------
    box(w, h, d, col, x, y, z, rx, ry, rz) { return this.add(Merge.BOX, col, U.mat4(x, y, z, rx, ry, rz, w, h, d)); }
    // sphere detail scales with size: tiny bits (fingers, eyes, curls, bolts) don't need 280 triangles
    sphere(rx_, ry_, rz_, col, x, y, z, ax, ay, az) { const r = Math.max(Math.abs(rx_), Math.abs(ry_), Math.abs(rz_)); return this.add(r < 0.025 ? Merge.SPH_XS : r < 0.06 ? Merge.SPH_S : Merge.SPH, col, U.mat4(x, y, z, ax, ay, az, rx_, ry_, rz_)); }
    sphereHi(rx_, ry_, rz_, col, x, y, z, ax, ay, az) { return this.add(U.lowDetail ? Merge.SPH : Merge.SPH_HI, col, U.mat4(x, y, z, ax, ay, az, rx_, ry_, rz_)); }
    capsule(r, len, col, x, y, z, rx, ry, rz, seg) { this.cyl(r, r, len, col, x, y, z, rx, ry, rz, seg || 10); const m = U.mat4(x, y, z, rx, ry, rz, 1, 1, 1); const a = new THREE.Vector3(0, len / 2, 0).applyMatrix4(m), b = new THREE.Vector3(0, -len / 2, 0).applyMatrix4(m); this.sphere(r, r, r, col, a.x, a.y, a.z); return this.sphere(r, r, r, col, b.x, b.y, b.z); }
    // cylinder along Y from y0 to y1 (tapered r0 -> r1), at x,z; optional rotation
    cyl(r0, r1, len, col, x, y, z, rx, ry, rz, seg) {
      const rr = Math.max(Math.abs(r0), Math.abs(r1));
      let sg = seg || 10;
      if (rr < 0.025) sg = Math.min(sg, 5); else if (rr < 0.06) sg = Math.min(sg, 8);
      if (U.lowDetail) sg = Math.max(5, Math.round(sg * 0.7));
      const g = new THREE.CylinderGeometry(r1, r0, len, sg, 1);
      this.add(g, col, U.mat4(x, y, z, rx, ry, rz, 1, 1, 1));
      g.dispose();
      return this;
    }
    lathe(profile, col, sx, sz, x, y, z, seg) {
      const g = new THREE.LatheGeometry(profile.map((p) => new THREE.Vector2(p[0], p[1])), U.lowDetail ? Math.max(8, Math.round((seg || 14) * 0.65)) : seg || 14);
      this.add(g, col, U.mat4(x, y, z, 0, 0, 0, sx || 1, 1, sz || 1));
      g.dispose();
      return this;
    }
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
      g.setIndex(this.i);
      g.computeBoundingBox(); g.computeBoundingSphere();
      return g;
    }
  }
  Merge.BOX = new THREE.BoxGeometry(1, 1, 1);
  Merge.SPH = new THREE.SphereGeometry(1, 14, 10);
  Merge.SPH_S = new THREE.SphereGeometry(1, 9, 6);
  Merge.SPH_XS = new THREE.SphereGeometry(1, 6, 4);
  Merge.SPH_HI = new THREE.SphereGeometry(1, 22, 16);
  U.Merge = Merge;
  // GTA-style objective marker: soft light column that fades upward, ground ring, bobbing chevron.
  // Fades out when the camera gets close so it never floods the screen.
  let markerTex = null;
  function columnTex() {
    if (markerTex) return markerTex;
    const c = document.createElement('canvas'); c.width = 4; c.height = 128;
    const x = c.getContext('2d'), g = x.createLinearGradient(0, 128, 0, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.15, 'rgba(255,255,255,0.45)'); g.addColorStop(0.6, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 4, 128);
    markerTex = new THREE.CanvasTexture(c);
    return markerTex;
  }
  U.Marker = class {
    constructor(scene, color) {
      this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g);
      const add = (geo, opa) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: opa, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.userData.base = opa; this.g.add(m); return m; };
      this.col = add(new THREE.CylinderGeometry(1, 1, 7, 24, 1, true), 0.55); this.col.material.map = columnTex(); this.col.position.y = 3.5;
      const rg = new THREE.RingGeometry(0.86, 1, 40); rg.rotateX(-Math.PI / 2);
      this.ring = add(rg, 0.85); this.ring.position.y = 0.06;
      const dg = new THREE.CircleGeometry(0.86, 40); dg.rotateX(-Math.PI / 2);
      this.disc = add(dg, 0.16); this.disc.position.y = 0.05;
      const cg = new THREE.ConeGeometry(0.42, 0.75, 4); cg.rotateX(Math.PI);
      this.chev = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color, fog: false })); this.g.add(this.chev);
      this.r = 1;
    }
    setColor(c) { this.g.traverse((o) => { if (o.material) o.material.color.set(c); }); }
    show(x, y, z, r) { this.g.visible = true; this.g.position.set(x, y || 0, z); this.r = r || 1.6; this.col.scale.set(this.r, 1, this.r); this.ring.scale.setScalar(this.r); this.disc.scale.setScalar(this.r); }
    hide() { this.g.visible = false; }
    update(t, cam) {
      if (!this.g.visible) return;
      const p = this.g.position, d = Math.hypot(cam.position.x - p.x, cam.position.z - p.z);
      const near = Math.min(1, Math.max(0.08, (d - this.r * 0.7) / (this.r * 3 + 4)));
      this.col.material.opacity = this.col.userData.base * near;
      const pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
      this.ring.material.opacity = this.ring.userData.base * (0.65 + pulse * 0.35);
      this.ring.scale.setScalar(this.r * (1 + pulse * 0.04));
      this.chev.position.y = 2.6 + Math.sin(t * 2.4) * 0.25 + Math.min(4, d * 0.02);
      this.chev.rotation.y = t * 1.6;
      const cs = Math.min(3, 1 + d / 60); this.chev.scale.setScalar(cs);
    }
  };

})();

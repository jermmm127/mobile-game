'use strict';
// Shelby Township: a quiet northern suburb reached by driving north up Woodward past 8 Mile.
(function () {
  const U = MC.U, M = MC.map, Geo = U.Geo;
  const SH = (MC.shelby = {});
  // corridor along Woodward (x = 700) and the suburb box
  SH.CX = M.X(7); SH.Z0 = -440; SH.Z1 = -900; SH.X0 = 440; SH.X1 = 960;
  SH.inside = (x, z) => z < -45 && ((Math.abs(x - SH.CX) < 9 && z > SH.Z0 - 5) || (x > SH.X0 && x < SH.X1 && z < SH.Z0 && z > SH.Z1));

  SH.build = function (scene) {
    const mats = MC.city.mats;
    const g = new Geo(false), road = new Geo(true);
    const hw = M.RW / 2;
    const rq = (x0, z0, x1, z1, alongZ) => {
      const len = alongZ ? z1 - z0 : x1 - x0;
      if (alongZ) road._face([[x0, 0.01, z1], [x1, 0.01, z1], [x1, 0.01, z0], [x0, 0.01, z0]], 0, 1, 0, 0xffffff, [0, len / 12, 1, len / 12, 1, 0, 0, 0]);
      else road._face([[x0, 0.01, z0 + hw * 2], [x1, 0.01, z0 + hw * 2], [x1, 0.01, z0], [x0, 0.01, z0]], 0, 1, 0, 0xffffff, [1, 0, 1, len / 12, 0, len / 12, 0, 0]);
    };
    // M-53 style connector north from 8 Mile
    rq(SH.CX - hw, SH.Z1 + 40, SH.CX + hw, -hw, true);
    const streets = [-520, -660, -800];
    for (const z of streets) rq(SH.X0 + 30, z - hw, SH.X1 - 30, z + hw, false);
    // grass + sidewalks
    g.box(SH.X0, -0.01, SH.Z1, SH.X1, 0.0, SH.Z0, 0x6fb04f, 8);
    // welcome sign
    const sx = SH.CX + 12, sz = -140;
    g.box(sx - 3.5, 0, sz - 0.4, sx + 3.5, 0.6, sz + 0.4, 0x8a7a68);
    g.box(sx - 3.2, 0.6, sz - 0.2, sx + 3.2, 2.6, sz + 0.2, 0x1d3557);
    g.box(sx - 3.0, 0.8, sz + 0.2, sx + 3.0, 2.4, sz + 0.25, 0xf1f1f1);
    M.addCol(sx - 3.5, sz - 0.4, sx + 3.5, sz + 0.4, 0, 2.6);
    SH.signAt = { x: sx, z: sz };
    // tree-lined corridor + walls
    for (let z = -60; z > SH.Z0; z -= 18) for (const s of [-1, 1]) treeAt(g, SH.CX + s * 13, z + U.rand(-3, 3), U.rand(1, 1.4));
    M.addCol(-60, -46, SH.CX - 9, -44);
    M.addCol(SH.CX + 9, -46, M.W + 60, -44);
    M.addCol(SH.CX - 10, SH.Z0, SH.CX - 9, -45);
    M.addCol(SH.CX + 9, SH.Z0, SH.CX + 10, -45);
    M.addCol(SH.X0 - 1, SH.Z1, SH.X0, SH.Z0);
    M.addCol(SH.X1, SH.Z1, SH.X1 + 1, SH.Z0);
    M.addCol(SH.X0, SH.Z1 - 1, SH.X1, SH.Z1);
    M.addCol(SH.X0, SH.Z0, SH.CX - 9, SH.Z0 + 1);
    M.addCol(SH.CX + 9, SH.Z0, SH.X1, SH.Z0 + 1);
    M.BOUNDS.z0 = SH.Z1 - 5;
    // lake + golf green
    const lake = new THREE.Mesh(new THREE.CircleGeometry(60, 32), mats.water);
    lake.rotation.x = -Math.PI / 2; lake.position.set(SH.X1 - 110, -0.05, SH.Z1 + 75);
    scene.add(lake);
    M.addCol(SH.X1 - 160, SH.Z1 + 30, SH.X1 - 60, SH.Z1 + 120, -2, 0.1);
    g.box(SH.X0 + 20, 0.0, SH.Z1 + 20, SH.X0 + 160, 0.03, SH.Z1 + 110, 0x8ccf5a, 8);
    g.box(SH.X0 + 110, 0.03, SH.Z1 + 50, SH.X0 + 111, 2.4, SH.Z1 + 51, 0xffffff);
    g.box(SH.X0 + 111, 1.9, SH.Z1 + 50, SH.X0 + 112.2, 2.4, SH.Z1 + 50.1, 0xe63946);
    // houses: big lots along the three streets
    const ch = { plain: g, iplain: new Geo(false), iglow: new Geo(false), glow: new Geo(false), sign: new Geo(true) };
    SH.houses = [];
    for (const z of streets) for (let x = SH.X0 + 50; x < SH.X1 - 50; x += 38) {
      if (Math.abs(x - SH.CX) < 22) continue;
      for (const side of ['n', 's']) {
        const hz0 = side === 'n' ? z + hw + 12 : z - hw - 12 - 13;
        if (z === -800 && side === 'n') continue;
        MC.city.house(ch, x - 7, hz0, x + 7, hz0 + 13, side === 'n' ? 'n' : 's', { enterable: false, big: true, doorFrac: 0.3 });
        SH.houses.push({ x, z: hz0 + 6.5 });
        for (let t = 0; t < 2; t++) treeAt(g, x + U.rand(-15, 15), side === 'n' ? hz0 - 6 : hz0 + 19, U.rand(0.9, 1.2));
        g.box(x + 8.5, 0.0, side === 'n' ? z + hw : hz0 + 13, x + 12, 0.02, side === 'n' ? hz0 + 4 : z - hw, 0xc8c4bc, 8);
      }
    }
    // the dream house at the end of the street, on the lake
    const dx = SH.X1 - 110, dz = SH.Z1 + 160;
    MC.city.house(ch, dx - 10, dz - 8, dx + 10, dz + 8, 's', { enterable: true, big: true, doorFrac: 0.3, dream: true });
    g.box(dx - 13, 0.0, dz + 8, dx + 13, 0.02, dz + 30, 0x7fbf5f, 8);
    g.box(dx - 1.2, 0.0, dz + 10, dx + 1.2, 0.03, -800 - hw, 0xc8c4bc, 8);
    // pool
    g.box(dx - 6, 0.0, dz - 20, dx + 6, 0.06, dz - 11, 0xdedad0);
    ch.glow.box(dx - 5, 0.06, dz - 19, dx + 5, 0.07, dz - 12, 0x4cc9f0, 0);
    // for-sale sign
    g.box(dx + 6, 0.0, dz + 20, dx + 6.15, 1.6, dz + 20.15, 0xffffff);
    g.box(dx + 5.2, 1.0, dz + 20.15, dx + 7.0, 1.6, dz + 20.25, 0xc1121f);
    SH.dream = { x: dx, z: dz + 10, door: { x: dx - 4, z: dz + 9 }, sign: { x: dx + 6, z: dz + 21 } };
    [g, ch.iplain].forEach((q) => scene.add(q.mesh(mats.plain)));
    [ch.glow, ch.iglow].forEach((q) => { if (!q.empty) scene.add(q.mesh(mats.glow)); });
    scene.add(road.mesh(mats.road));
  };
  function treeAt(g, x, z, s) {
    g.box(x - 0.2 * s, 0, z - 0.2 * s, x + 0.2 * s, 2.6 * s, z + 0.2 * s, 0x5a4030);
    const c = U.pick([0x4a8a34, 0x3f7a2e, 0x5a9a3a, 0x2f6b2a]);
    g.box(x - 1.8 * s, 2.2 * s, z - 1.8 * s, x + 1.8 * s, 4.0 * s, z + 1.8 * s, c, 0);
    g.box(x - 1.2 * s, 4.0 * s, z - 1.2 * s, x + 1.2 * s, 5.2 * s, z + 1.2 * s, c);
    M.addCol(x - 0.25, z - 0.25, x + 0.25, z + 0.25, 0, 3);
  }
})();

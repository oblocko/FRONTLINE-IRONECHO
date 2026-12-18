// M05 Paris: the city beyond the playable street. The rue and the boulevard carry on past the map
// edges as lines of stone blocks under mansard roofs with their lamps; behind them a ring of
// Haussmann blocks of even height (zinc roofs, chimney stacks, a few lit attics), two church domes
// and a spire, a white basilica floodlit on the hill that closes the boulevard to the east, glass towers far to
// the west, and the iron lattice tower to the north above the rue with its beacon and its sparkle every
// couple of minutes. All of it ignores the rain fog and fades into a city haze instead.
import * as THREE from 'three';
import { Backdrop, windowTex, hazeMat } from '../Backdrop.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const HAZE = 0x2c2a33;

export class ParisBackdrop {
  constructor(game, { bounds, avoid = [] }) { this.game = game; this.B = bounds; this.avoid = avoid; }

  build() {
    const g = this.game;
    const kinds = {
      haus: { tex: windowTex('paris_haus', { wall: '#b8ac94', glass: '#1c1e24', lit: 0.34, cols: ['#f0c27a', '#f4d49a', '#e8b068', '#dfe6ee'], win: [0.3, 0.12, 0.4, 0.72], band: '#9a8e78' }), cellW: 3.2, cellH: 3.2 },
      haus2: { tex: windowTex('paris_haus2', { wall: '#a89c86', glass: '#1a1c22', lit: 0.26, cols: ['#f0c27a', '#e8b068', '#c8d8e8'], win: [0.32, 0.14, 0.36, 0.7], band: '#8a7e6a' }), cellW: 3.2, cellH: 3.2 },
      tower: { tex: windowTex('paris_tower', { wall: '#2a3038', glass: '#161c24', lit: 0.5, cols: ['#d8e8f4', '#c8dcec', '#f0e8d0'], win: [0.06, 0.18, 0.88, 0.62], rowCorr: true }), cellW: 3.4, cellH: 3.8 },
    };
    const bd = this.bd = new Backdrop(g, { haze: HAZE, layers: [0.18, 0.36, 0.55], kinds, low: 0.4, lowH: 30, seed: 11 });
    const B = this.B, r = () => bd.rnd();
    const blocked = (x, z, w, d) => (x + w / 2 > B.minX - 6 && x - w / 2 < B.maxX + 6 && z + d / 2 > B.minZ - 6 && z - d / 2 < B.maxZ + 6)
      || this.avoid.some((a) => x + w / 2 > a.minX && x - w / 2 < a.maxX && z + d / 2 > a.minZ && z - d / 2 < a.maxZ);
    const lamps = [];
    const H = () => 20.6 + (r() - 0.5) * 3;
    // 1) the rue carries on north and south: blocks both sides (x ±10..±28), a side street every ~110 m
    for (const dir of [-1, 1]) {
      let z = dir < 0 ? B.minZ - 1 : B.maxZ + 1;
      for (let i = 0; i < 12; i++) {
        const len = 26 + r() * 22, z0 = z, z1 = z + dir * len;
        for (const sd of [-1, 1]) { const x = sd * 19; bd.building(r() < 0.5 ? 'haus' : 'haus2', x, (z0 + z1) / 2, 18, len - 0.2, H(), i < 4 ? 0 : 1, { roof: 'mansard', roofColor: 0x3a4048 }); }
        for (let zz = z0; Math.abs(zz - z0) < len; zz += dir * 24) for (const sd of [-1, 1]) lamps.push(V(sd * 9.3, 4.6, zz));
        z = z1 + dir * (i % 3 === 2 ? 14 : 0.2);
      }
    }
    // 2) the boulevard carries on west (past x -112) and east (past x 60)
    for (const dir of [-1, 1]) {
      let x = dir < 0 ? B.minX - 1 : 61;
      for (let i = 0; i < 10; i++) {
        const len = 30 + r() * 25, x0 = x, x1 = x + dir * len, cx = (x0 + x1) / 2;
        for (const zc of [-78, -40]) if (!blocked(cx, zc, len, 24)) bd.building(r() < 0.5 ? 'haus' : 'haus2', cx, zc, len - 0.2, 24, H(), i < 4 ? 0 : 1, { roof: 'mansard', roofColor: 0x3a4048 });
        for (let xx = x0; Math.abs(xx - x0) < len; xx += dir * 26) for (const zz of [-65, -53]) lamps.push(V(xx, 4.6, zz));
        x = x1 + dir * (i % 3 === 2 ? 16 : 0.2);
      }
    }
    // 3) the ring of blocks: 70 m street grid, blocks of even height with mansards; nothing on the two avenues kept open above
    // each quadrant runs its own grid at its own angle, the way the arrondissements meet at odd angles
    const quads = [[1, -1, 0.0], [1, 1, 0.26], [-1, 1, -0.18], [-1, -1, 0.11]];
    for (const [qx, qz, th] of quads) {
      const c = Math.cos(th), sn = Math.sin(th);
      for (let u = -1400; u <= 1400; u += 68) for (let v = -1400; v <= 1400; v += 68) {
        const x = u * c + v * sn + (r() - 0.5) * 6, z = -u * sn + v * c + (r() - 0.5) * 6;
        if (Math.sign(x) !== qx || Math.sign(z) !== qz) continue;
        const d = Math.hypot(x, z), w = 50 + r() * 12, dd = 50 + r() * 12, R = Math.hypot(w, dd) / 2;
        if (d > 1350 || blocked(x, z, R * 2, R * 2)) continue;
        if (Math.abs(z) < 960 && Math.abs(x) < 30 + R) continue;                  // the rue's own blocks and its sightline
        if (Math.abs(x) < 820 && z - R < -26 && z + R > -92) continue;            // same for the boulevard
        if (Math.hypot(x + 75, z + 1050) < 150) continue;                         // the tower's park
        const layer = d < 400 ? 0 : d < 800 ? 1 : 2;
        bd.building(r() < 0.5 ? 'haus' : 'haus2', x, z, w, dd, r() < 0.08 ? 26 + r() * 6 : 18 + r() * 5, layer, { roof: 'mansard', roofColor: 0x343a42, yaw: th });
      }
    }
    // 4) the glass towers far to the west
    for (let i = 0; i < 14; i++) { const x = -1900 - r() * 260, z = -260 + (r() - 0.5) * 520; bd.building('tower', x, z, 30 + r() * 20, 30 + r() * 20, 110 + r() * 120, 2, { roof: 'flat' }); }
    // 5) domes and a spire
    const stone = bd.solid(0xb8b0a0, 1), dark = bd.solid(0x404850, 1), gold = bd.solid(0xb89a58, 1);
    for (const [x, z, R] of [[420, -560, 16], [-380, 420, 12]]) {
      bd.put(stone, new THREE.CylinderGeometry(R, R, 18, 24).translate(x, 34, z)); bd.put(stone, new THREE.BoxGeometry(R * 3, 26, R * 4).translate(x, 13, z));
      bd.put(dark, new THREE.SphereGeometry(R * 1.02, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, 43, z));
      bd.put(gold, new THREE.CylinderGeometry(0.8, 1.6, 10, 8).translate(x, 43 + R + 5, z));
    }
    bd.put(stone, new THREE.BoxGeometry(14, 40, 14).translate(260, 20, 520)); bd.put(dark, new THREE.ConeGeometry(8, 46, 8).translate(260, 63, 520));
    // 6) the hill closing the boulevard's view to the east, the white basilica floodlit on top
    bd.ridgeRing({ center: V(0, 0, 0), r: 1500, h0: 8, h1: 34, layer: 2, color: 0x1e1d24, from: 1.15, to: 1.95, seg: 40, seed: 3, wobble: 0.02 });
    const white = hazeMat({ color: 0xe8e2d4 }, 0.42, HAZE, 0.2, 60);
    const bx = 1480, bz = -59, by = 38;
    bd.put(bd.solid(0x1e1d24, 2), new THREE.SphereGeometry(1, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(170, 40, 280).translate(bx, 0, bz));
    bd.put(white, new THREE.BoxGeometry(46, 26, 60).translate(bx, by + 13, bz));
    for (const [dx, dz, R] of [[0, 0, 11], [-16, 16, 5], [16, 16, 5], [-16, -16, 5], [16, -16, 5]]) { bd.put(white, new THREE.CylinderGeometry(R, R, 12, 16).translate(bx + dx, by + 32, bz + dz)); bd.put(white, new THREE.SphereGeometry(R, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.5, 1).translate(bx + dx, by + 38, bz + dz)); }
    bd.put(white, new THREE.BoxGeometry(9, 50, 9).translate(bx + 27, by + 25, bz));
    // 7) the iron lattice tower to the north, its top half showing above the roofs down the rue
    this.ironTower(bd, -75, -1050);
    bd.lights(lamps, 0xffb46a, 2.4);
    bd.flush();
    // far ground under the ring (around the playable plane, clear of the underground sets)
    const gm = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 1 });
    for (const [a, b, c, d] of [[-3000, 3000, -3000, B.minZ], [-3000, 3000, B.maxZ, 3000], [-3000, B.minX, B.minZ, B.maxZ], [B.maxX, 3000, B.minZ, B.maxZ]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(b - a, d - c).rotateX(-Math.PI / 2), gm); m.position.set((a + b) / 2, -0.03, (c + d) / 2); bd.root.add(m);
    }
    const rd = new THREE.MeshStandardMaterial({ color: 0x24252a, roughness: 0.5, metalness: 0.1 });
    for (const [x0, x1, z0, z1] of [[-10, 10, -900, B.minZ], [-10, 10, B.maxZ, 900], [-900, B.minX, -66, -52], [B.maxX, 900, -66, -52]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), rd); m.position.set((x0 + x1) / 2, -0.01, (z0 + z1) / 2); bd.root.add(m); }
    this.root = bd.root;
  }

  ironTower(bd, x, z) {
    const iron = hazeMat({ color: 0x8a6a3a }, 0.3, HAZE, 0.2, 80), glowM = hazeMat({ color: 0xffc070 }, 0.25, HAZE, 0, 80);
    const leg = (y0, y1, s0, s1, t) => { for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const a = V(x + sx * s0, y0, z + sz * s0), b = V(x + sx * s1, y1, z + sz * s1), L = a.distanceTo(b), m = a.clone().add(b).multiplyScalar(0.5);
      const geo = new THREE.BoxGeometry(t, L, t); geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize())); geo.translate(m.x, m.y, m.z); bd.put(iron, geo); } };
    leg(0, 57, 62, 36, 9); leg(57, 115, 36, 18, 6); leg(115, 276, 18, 4, 4);
    for (const [y, s] of [[57, 40], [115, 21]]) bd.put(iron, new THREE.BoxGeometry(s * 2, 4, s * 2).translate(x, y, z));
    // arches between the legs at the base
    for (const [ax, az, ry] of [[0, 62, 0], [0, -62, 0], [62, 0, Math.PI / 2], [-62, 0, Math.PI / 2]]) bd.put(iron, new THREE.TorusGeometry(42, 2, 6, 20, Math.PI).rotateY(ry).translate(x + ax * 0.75, 12, z + az * 0.75));
    bd.put(iron, new THREE.BoxGeometry(8, 6, 8).translate(x, 278, z)); bd.put(iron, new THREE.CylinderGeometry(0.6, 1, 24, 6).translate(x, 293, z));
    bd.blink.push(V(x, 306, z));
    // the floodlit look: warm points along the legs; the sparkle set is white and only shows now and then
    const warm = [], sparkle = [];
    for (let i = 0; i <= 60; i++) { const t = i / 60, y = t * 276, s = t < 0.21 ? 62 - (62 - 36) * t / 0.21 : t < 0.42 ? 36 - 18 * (t - 0.21) / 0.21 : 18 - 14 * (t - 0.42) / 0.58;
      for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { warm.push(V(x + sx * s, y, z + sz * s)); if (i % 2) sparkle.push(V(x + sx * s * (0.6 + Math.random() * 0.5), y + Math.random() * 4, z + sz * s * (0.6 + Math.random() * 0.5))); } }
    bd.put(glowM, new THREE.BoxGeometry(3, 3, 3).translate(x, 285, z));
    bd.lights(warm, 0xffb050, 2.0);
    this.sparkle = bd.lights(sparkle, 0xffffff, 2.2); this.sparkle.material.transparent = true; this.sparkle.visible = false;
  }

  update(dt, t) {
    this.bd?.update(dt, t);
    // sparkle: 15 s out of every 120 s, points flickering
    if (this.sparkle) { const on = t % 120 < 15; this.sparkle.visible = on; if (on) this.sparkle.material.opacity = 0.4 + Math.random() * 0.6; }
  }
}

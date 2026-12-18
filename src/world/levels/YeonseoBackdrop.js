// M02 Yeonseo: the city past the fog line, on an overcast day. The avenue carries on north and south
// between commercial blocks (5-15 floors, a few office towers); behind them apartment complexes —
// rows of tall white slabs with their block numbers painted high on the end walls — and, around the
// whole city, layered mountain ridges the way they ring every Korean basin city. Everything ignores
// the street fog and fades into the overcast haze instead.
import * as THREE from 'three';
import { Backdrop, windowTex } from '../Backdrop.js';

const HAZE = 0x8c8a84;   // the street fog's colour, so the far city and the fogged near blocks meet

// end wall of an apartment slab: plain paint, the complex's emblem stripe and the block number
const numCache = new Map();
function slabEndTex(num) {
  if (numCache.has(num)) return numCache.get(num);
  const c = document.createElement('canvas'); c.width = 128; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#d8d6cf'; g.fillRect(0, 0, 128, 512);
  g.fillStyle = 'rgba(0,0,0,0.06)'; for (let i = 0; i < 60; i++) g.fillRect(Math.random() * 128, Math.random() * 512, 2, 20 + Math.random() * 60);
  g.fillStyle = '#5a7a9a'; g.fillRect(10, 40, 108, 8); g.fillRect(10, 54, 108, 3);
  g.fillStyle = '#4a5a6a'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.fillText(String(num), 64, 110);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; numCache.set(num, t); return t;
}

export class YeonseoBackdrop {
  constructor(game, { bounds, avoid = [] }) { this.game = game; this.B = bounds; this.avoid = avoid; }

  build() {
    const g = this.game;
    const kinds = {
      shop: { tex: windowTex('yeon_shop', { day: true, wall: '#9e9c96', glass: '#3c4652', glassTop: '#8c98a4', win: [0.06, 0.2, 0.88, 0.6], band: '#8a8880' }), cellW: 3.0, cellH: 3.4 },
      shop2: { tex: windowTex('yeon_shop2', { day: true, wall: '#ada290', glass: '#36404a', glassTop: '#909aa4', win: [0.2, 0.22, 0.6, 0.56], band: null }), cellW: 2.6, cellH: 3.2 },
      office: { tex: windowTex('yeon_office', { day: true, wall: '#5a6470', glass: '#2e3a46', glassTop: '#9aaab8', win: [0.04, 0.08, 0.92, 0.84], band: '#48505a' }), cellW: 3.4, cellH: 3.8 },
      apt: { tex: windowTex('yeon_apt', { day: true, wall: '#c6c4bc', glass: '#4a545e', glassTop: '#a4aeb8', win: [0.08, 0.3, 0.84, 0.52], band: '#b8b6ae' }), cellW: 3.6, cellH: 2.8 },
    };
    const bd = this.bd = new Backdrop(g, { haze: HAZE, layers: [0.56, 0.68, 0.8], kinds, low: 0.2, lowH: 40, seed: 23 });
    const B = this.B, r = () => bd.rnd();
    const hit = (x, z, w, d, m = 6) => (x + w / 2 > B.minX - m && x - w / 2 < B.maxX + m && z + d / 2 > B.minZ - m && z - d / 2 < B.maxZ + m)
      || this.avoid.some((a) => x + w / 2 > a.minX && x - w / 2 < a.maxX && z + d / 2 > a.minZ && z - d / 2 < a.maxZ);
    const placed = [];
    const free = (x, z, R) => !placed.some((p) => Math.hypot(p.x - x, p.z - z) < p.R + R);
    const put = (kind, x, z, w, d, h, layer, o = {}) => { placed.push({ x, z, R: Math.hypot(w, d) / 2 }); bd.building(kind, x, z, w, d, h, layer, o); };

    // 1) the avenue north and south of the map: blocks both sides behind a 4 m pavement (x ±16 ..)
    for (const dir of [-1, 1]) {
      let z = dir < 0 ? B.minZ - 2 : B.maxZ + 2;
      for (let i = 0; i < 22; i++) {
        const len = 18 + r() * 16, zc = z + dir * len / 2;
        for (const sd of [-1, 1]) {
          const depth = 20 + r() * 10, tall = r() < 0.18 ? 45 + r() * 40 : 14 + r() * 22;
          const kind = tall > 44 ? 'office' : r() < 0.5 ? 'shop' : 'shop2';
          put(kind, sd * (16 + depth / 2), zc, depth, len - 1.2, tall, Math.abs(zc) < 500 ? 0 : 1, { roof: 'flat' });
        }
        z += dir * (len + (i % 4 === 3 ? 22 : 0));   // a cross street every few blocks
      }
    }
    // 2) apartment complexes: groups of parallel slabs (15-25 floors) facing south, block numbers on the end walls
    const complexes = [[-420, -520, 0.0], [380, -620, 0.1], [-520, 260, -0.08], [460, 380, 0.05], [-260, 900, 0.0], [300, 980, -0.12],
      [-900, -200, 0.15], [880, -180, -0.1], [-760, 720, 0.0], [820, 820, 0.08], [-180, -1100, 0.05], [560, -1180, 0.0], [-1150, 380, 0], [1180, 300, 0.1]];
    let num = 101;
    const endMats = new Map();
    const ends = [];
    for (const [cx, cz, th] of complexes) {
      const d = Math.hypot(cx, cz), layer = d < 700 ? 1 : 2; const rows = 3 + Math.floor(r() * 2), cols = 2 + Math.floor(r() * 2);
      for (let a = 0; a < rows; a++) for (let b = 0; b < cols; b++) {
        const lx = (b - (cols - 1) / 2) * 78 + (a % 2) * 14, lz = (a - (rows - 1) / 2) * 62;
        const x = cx + lx * Math.cos(th) + lz * Math.sin(th), z = cz - lx * Math.sin(th) + lz * Math.cos(th);
        const L = 52 + r() * 14, D = 12, H = 2.8 * (15 + Math.floor(r() * 11));
        if (hit(x, z, L + 10, L + 10, 20) || !free(x, z, L / 2)) continue;
        put('apt', x, z, L, D, H, layer, { roof: 'flat', yaw: th });
        // the painted end walls: a plane 5 cm off each end
        for (const s of [-1, 1]) ends.push({ x: x + s * (L / 2 + 0.05) * Math.cos(th), z: z - s * (L / 2 + 0.05) * Math.sin(th), yaw: th + s * Math.PI / 2, H, n: num, layer });
        num++;
      }
    }
    for (const e of ends) {
      if (!endMats.has(e.n)) endMats.set(e.n, bd.texMat(slabEndTex(e.n), e.layer));
      const geo = new THREE.PlaneGeometry(12, e.H); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * Math.min(1, e.H / 48) + (1 - Math.min(1, e.H / 48)));
      geo.rotateY(e.yaw); geo.translate(e.x, e.H / 2, e.z); bd.put(endMats.get(e.n), geo);
    }
    // 3) the general city fabric between: low and mid-rise blocks on a loose grid, kept out of the play area
    for (let u = -1500; u <= 1500; u += 64) for (let v = -1500; v <= 1500; v += 64) {
      const x = u + (r() - 0.5) * 20, z = v + (r() - 0.5) * 20, d = Math.hypot(x, z); if (d > 1500) continue;
      const w = 20 + r() * 24, dd = 18 + r() * 22; if (hit(x, z, w, dd, 14) || !free(x, z, Math.hypot(w, dd) / 2 + 4)) continue;
      if (Math.abs(x) < 40 + w / 2) continue;   // the avenue's own sightline
      const tall = r() < 0.1 ? 40 + r() * 50 : 9 + r() * 20;
      put(tall > 40 ? 'office' : r() < 0.5 ? 'shop' : 'shop2', x, z, w, dd, tall, d < 600 ? 0 : d < 1100 ? 1 : 2, { roof: 'flat' });
    }
    // 4) the mountains: three layered ridgelines, nearest darkest green-grey, farthest near the haze
    bd.ridgeRing({ center: new THREE.Vector3(0, 0, 0), r: 1900, h0: 40, h1: 170, layer: 0.6, color: 0x48523e, seg: 180, seed: 2, wobble: 0.1 });
    bd.ridgeRing({ center: new THREE.Vector3(0, 0, 0), r: 2400, h0: 90, h1: 320, layer: 0.7, color: 0x55604c, seg: 180, seed: 5.5, wobble: 0.08 });
    bd.ridgeRing({ center: new THREE.Vector3(0, 0, 0), r: 2800, h0: 200, h1: 520, layer: 0.8, color: 0x6a7262, from: -1.2, to: 1.6, seg: 120, seed: 9, wobble: 0.05 });
    bd.flush();
    // far ground: the city floor outside the level's own pavement plane (±600)
    const gm = bd.solid(0x7a7870, 0.5);
    for (const [a, b, c, d] of [[-3000, 3000, -3000, -600], [-3000, 3000, 600, 3000], [-3000, -600, -600, 600], [600, 3000, -600, 600]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(b - a, d - c).rotateX(-Math.PI / 2), gm); m.position.set((a + b) / 2, -0.01, (c + d) / 2); bd.root.add(m);
    }
    this.root = bd.root;
  }
  update(dt, t) { this.bd?.update(dt, t); }
}

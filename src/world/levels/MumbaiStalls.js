// M06 Mumbai: market stalls by trade and the ground-floor shopfronts behind them.
//
// Every stall keeps the same footprint and collider (counter 2.6 x 0.9 toward the lane, display at the
// back) but is dressed for its trade: fruit pyramids on tilted trays, vegetables on sacks, saree stacks
// with hanging cloth, polished steel ware, a phone-accessory board under a tube light, a chai counter
// with a kettle (steam comes from the level), marigold garlands, open spice sacks, sweets in glass.
// Materials and geometries are shared so the static batcher folds the lot into a few draw calls.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
let sd = 3; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
export const reseedStalls = (n) => { sd = n; };

const cache = new Map();
function canvasTex(key, w, h, draw, srgb = true) {
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; cache.set(key, t); return t;
}
const grain = (g, W, H, n, a, dark = true) => { for (let i = 0; i < n; i++) { g.fillStyle = dark ? `rgba(0,0,0,${Math.random() * a})` : `rgba(255,255,255,${Math.random() * a})`; g.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 2, 1 + Math.random() * 2); } };

// plastic tarp: base colour, sun-faded streaks, creases, a darker hem; optional white stripes
const tarpTex = (col, stripes) => canvasTex(`mtarp${col}${stripes}`, 256, 256, (g, W, H) => {
  g.fillStyle = col; g.fillRect(0, 0, W, H);
  if (stripes) { g.fillStyle = 'rgba(240,236,226,0.85)'; for (let x = 0; x < W; x += 64) g.fillRect(x, 0, 30, H); }
  for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(255,255,240,${Math.random() * 0.06})`; g.fillRect(0, Math.random() * H, W, 4 + Math.random() * 20); }   // fading
  g.strokeStyle = 'rgba(0,0,0,0.16)'; g.lineWidth = 2; for (let i = 0; i < 9; i++) { g.beginPath(); const y = Math.random() * H; g.moveTo(0, y); g.bezierCurveTo(W * 0.3, y + 20 * (Math.random() - 0.5), W * 0.6, y + 30 * (Math.random() - 0.5), W, y + 10 * (Math.random() - 0.5)); g.stroke(); }
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, H - 12, W, 12); grain(g, W, H, 1500, 0.08);
});
// a saree / dupatta: field colour, woven border along both long edges, a motif grid, a heavier end panel (pallu)
const sareeTex = (field, border) => canvasTex(`msaree${field}${border}`, 128, 256, (g, W, H) => {
  g.fillStyle = field; g.fillRect(0, 0, W, H);
  g.fillStyle = border; g.fillRect(0, 0, 14, H); g.fillRect(W - 14, 0, 14, H); g.fillRect(0, H - 60, W, 60);
  g.fillStyle = 'rgba(255,220,120,0.55)'; g.fillRect(14, 0, 3, H); g.fillRect(W - 17, 0, 3, H); for (let x = 20; x < W - 20; x += 12) g.fillRect(x, H - 52, 6, 44);
  g.fillStyle = 'rgba(255,230,160,0.4)'; for (let y = 12; y < H - 70; y += 18) for (let x = 26 + (y % 36 ? 8 : 0); x < W - 24; x += 18) { g.beginPath(); g.arc(x, y, 2.4, 0, 6.3); g.fill(); }
  for (let y = 0; y < H; y += 3) { g.fillStyle = `rgba(0,0,0,${0.03 + Math.random() * 0.04})`; g.fillRect(0, y, W, 1); }
});
// the accessory board behind a phone stall: blister cards on hooks, each with a product shape and a printed band
const accTex = () => canvasTex('macc', 512, 256, (g, W, H) => {
  g.fillStyle = '#d8d4cc'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(0,0,0,0.12)'; for (let x = 0; x < W; x += 16) for (let y = 0; y < H; y += 16) g.fillRect(x + 7, y + 7, 3, 3);   // pegboard
  const cols = ['#d8261c', '#1a5ab8', '#111111', '#f0c020', '#1e9a5a', '#7a3ab8', '#e86a1a'];
  for (let r = 0; r < 4; r++) for (let q = 0; q < 9; q++) {
    const x = 8 + q * 56, y = 8 + r * 62, c = cols[(r * 3 + q * 5) % cols.length];
    g.fillStyle = '#555'; g.fillRect(x + 22, y - 4, 4, 8);   // hook
    g.fillStyle = '#f4f2ee'; g.fillRect(x, y + 2, 48, 54); g.fillStyle = c; g.fillRect(x, y + 2, 48, 12);   // card + brand band
    g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(x + 4, y + 5, 20, 3);
    const kind = (r + q) % 3; g.fillStyle = kind ? '#2a2a2a' : c;
    if (kind === 0) { g.fillRect(x + 14, y + 20, 20, 32); g.fillStyle = '#9ab'; g.fillRect(x + 16, y + 23, 16, 24); }    // phone case / screen guard
    else if (kind === 1) { g.beginPath(); g.arc(x + 24, y + 34, 12, 0, 6.3); g.lineWidth = 3; g.strokeStyle = '#2a2a2a'; g.stroke(); g.fillRect(x + 20, y + 44, 8, 8); }   // cable coil
    else { g.fillRect(x + 16, y + 22, 16, 18); g.fillRect(x + 22, y + 40, 4, 12); }   // charger
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x + 2, y + 16, 8, 38);   // blister shine
  }
  grain(g, W, H, 2000, 0.06);
});
// snack packets clipped on strings (namkeen / chips)
const packTex = () => canvasTex('mpack', 256, 256, (g, W, H) => {
  g.clearRect(0, 0, W, H); const cols = ['#e8b020', '#d8261c', '#2a7ad8', '#20a050', '#e86a1a', '#8a2ab8'];
  for (let r = 0; r < 4; r++) for (let q = 0; q < 6; q++) {
    const x = 4 + q * 42, y = r * 64 + 6, c = cols[(r + q * 2) % cols.length];
    g.fillStyle = c; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 36, y); g.lineTo(x + 34, y + 54); g.lineTo(x + 2, y + 54); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.ellipse(x + 18, y + 24, 12, 8, 0, 0, 6.3); g.fill(); g.fillStyle = c; g.fillRect(x + 10, y + 22, 16, 4);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x, y, 36, 4); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x + 3, y + 6, 4, 44);
  }
});

let S = null;   // shared materials + geometries
function shared() {
  if (S) return S;
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.7, ...o });
  S = {
    iron: std({ color: 0x1e1f1e, metalness: 0.5, roughness: 0.6 }), wood: std({ color: 0x6a4e36, roughness: 0.85 }), woodDark: std({ color: 0x3e2e22, roughness: 0.9 }),
    steel: std({ color: 0xd8dade, metalness: 1, roughness: 0.18 }), brass: std({ color: 0xc89a48, metalness: 1, roughness: 0.3 }),
    jute: std({ color: 0x9a8058, roughness: 1 }), cardboard: std({ color: 0xa88a5e, roughness: 0.95 }),
    glass: new THREE.MeshStandardMaterial({ color: 0xcfe0e0, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.28, depthWrite: false }),
    black: std({ color: 0x141414, roughness: 0.4 }),
    bulb: new THREE.MeshBasicMaterial({ color: 0xffd290, toneMapped: false }), tube: new THREE.MeshBasicMaterial({ color: 0xc4d2dc }),
    screen: new THREE.MeshBasicMaterial({ color: 0x8ab8e8 }),
    acc: std({ map: accTex(), roughness: 0.6 }), pack: std({ map: packTex(), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5 }),
    col: new Map(),
    sphere: new THREE.SphereGeometry(1, 8, 6), box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 12), cylLo: new THREE.CylinderGeometry(1, 1, 1, 8),
    cone: new THREE.ConeGeometry(1, 1, 10), capsule: new THREE.CapsuleGeometry(1, 6, 3, 6),
    bowl: new THREE.LatheGeometry([0, 0.3, 0.6, 0.85, 1].map((t, i) => new THREE.Vector2(0.35 + 0.65 * Math.sin(t * 1.3), t * 0.5)), 14),
    pot: new THREE.LatheGeometry([[0.5, 0], [0.85, 0.1], [1, 0.4], [0.95, 0.75], [0.7, 0.92], [0.74, 1]].map(([r, y]) => new THREE.Vector2(r, y)), 14),
    kettle: new THREE.LatheGeometry([[0.6, 0], [1, 0.15], [1, 0.6], [0.7, 0.9], [0.25, 1], [0.15, 1.08]].map(([r, y]) => new THREE.Vector2(r, y)), 14),
  };
  // marigold strand: a bumpy cylinder
  const gs = new THREE.CylinderGeometry(1, 1, 1, 7, 14, false); const p = gs.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); const k = 1 + 0.35 * Math.abs(Math.sin(y * 40)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } gs.computeVertexNormals(); S.strand = gs;
  // leafy mound: a flattened, lumpy hemisphere
  const lm = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2); const q = lm.attributes.position;
  for (let i = 0; i < q.count; i++) { const k = 1 + 0.16 * Math.sin(q.getX(i) * 13) * Math.cos(q.getZ(i) * 11); q.setXYZ(i, q.getX(i) * k, q.getY(i) * k, q.getZ(i) * k); } lm.computeVertexNormals(); S.mound = lm;
  return S;
}
const colMat = (hex, o = {}) => { const s = shared(); const key = `${hex}|${JSON.stringify(o)}`; if (!s.col.has(key)) s.col.set(key, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.6, ...o })); return s.col.get(key); };
const texMat = (tex, o = {}) => { const s = shared(); const key = `${tex.uuid}|${JSON.stringify(o)}`; if (!s.col.has(key)) s.col.set(key, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, ...o })); return s.col.get(key); };

// helpers that add a shared-geometry mesh to group g
const mk = (g, geo, mat, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz); m.castShadow = false; m.receiveShadow = true; g.add(m); return m; };
const bx = (g, mat, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => mk(g, shared().box, mat, x, y, z, sx, sy, sz, rx, ry, rz);
const ball = (g, mat, x, y, z, r) => mk(g, shared().sphere, mat, x, y, z, r, r, r);
const cy = (g, mat, x, y, z, r, h, lo = false) => mk(g, lo ? shared().cylLo : shared().cyl, mat, x, y, z, r, h, r);

// fruit pyramid on a tray tilted toward the buyer: rows of spheres, each layer in the hollows of the one below
function pyramid(g, mat, x, y, z, nx, nz, r, tilt = 0.28) {
  const half = (nz * r * 2 + 0.08) / 2, lift = half * Math.sin(tilt);
  const t = new THREE.Group(); t.position.set(x, y + 0.04 * Math.cos(tilt) + lift, z); t.rotation.x = tilt; g.add(t);
  if (lift > 0.01) bx(g, shared().woodDark, x, y + lift, z - half * Math.cos(tilt) + 0.05, nx * r * 2 + 0.04, lift * 2, 0.1);   // wedge under the back
  bx(t, shared().woodDark, 0, -0.02, 0, nx * r * 2 + 0.08, 0.04, nz * r * 2 + 0.08);
  for (let l = 0; l < 3; l++) { const ax = nx - l, az = nz - l; if (ax < 1 || az < 1) break;
    for (let i = 0; i < ax; i++) for (let j = 0; j < az; j++) ball(t, mat, (i - (ax - 1) / 2) * r * 2, r * (1 + l * 1.45), (j - (az - 1) / 2) * r * 2, r * (0.92 + ((i * 7 + j * 3) % 5) * 0.025)); }
}

const TARPS = [['#3d6f9e'], ['#4f86b8'], ['#c9652c'], ['#4d7d4f'], ['#7a2e2e'], ['#c9a53a'], ['#3d6f9e', true], ['#b83a2a', true], ['#5a5e66']];

// one stall. Local frame: +z faces the lane; counter at z 0.15..1.05, display at the back (z -1.1..-0.7)
export function stall(level, x, z, rotY, type, k) {
  const s = shared(), scene = level.game.renderer.scene, w = level.game.world;
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; scene.add(g);
  // frame + tarp (front edge 2.4-2.7 m, falling to the back)
  const hf = 2.45 + ((k * 37) % 10) * 0.03, hb = hf + 0.35;
  for (const [px, pz, h] of [[-1.3, -1.1, hb], [1.3, -1.1, hb], [-1.3, 1.1, hf], [1.3, 1.1, hf]]) cy(g, s.iron, px, h / 2, pz, 0.035, h, true);
  bx(g, s.iron, 0, hf - 0.05, 1.1, 2.64, 0.04, 0.04);   // front beam (things hang from it)
  bx(g, s.iron, 0, hb - 0.05, -1.1, 2.64, 0.04, 0.04);
  const [tc, st] = TARPS[(k * 5 + (type.length * 3)) % TARPS.length];
  const tarp = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.9, 1, 4), texMat(tarpTex(tc, st), { side: THREE.DoubleSide }));
  { const p = tarp.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const yy = p.getY(i); p.setZ(i, -0.06 * Math.cos(yy * 1.1)); } tarp.geometry.computeVertexNormals(); }
  tarp.rotation.x = -Math.PI / 2 + Math.atan2(hb - hf, 2.2); tarp.position.set(0, (hf + hb) / 2 + 0.03, 0.05); g.add(tarp);
  // counter: boards on trestles, a skirt of jute sacking in front
  bx(g, s.wood, 0, 0.86, 0.6, 2.6, 0.06, 0.92);
  bx(g, s.jute, 0, 0.42, 1.04, 2.56, 0.8, 0.02);
  for (const px of [-1.15, 1.15]) bx(g, s.woodDark, px, 0.42, 0.6, 0.08, 0.84, 0.8);
  // display at the back: two uprights, three shelves
  for (const px of [-1.22, 1.22]) bx(g, s.woodDark, px, 0.95, -0.9, 0.06, 1.9, 0.36);
  const shelves = { cloth: [], phone: [0.55], flower: [0.55, 1.05] }[type] ?? [0.55, 1.05, 1.55]; for (const y of shelves) bx(g, s.wood, 0, y, -0.9, 2.38, 0.03, 0.34);
  bx(g, s.woodDark, 0, 0.95, -1.07, 2.44, 1.9, 0.02);   // backboard
  const top = 0.89; let light = 'bulb';
  const C = (hex) => colMat(hex);
  switch (type) {
    case 'fruit': {
      const F = [[0xe8821e, 0.05], [0xb81e1e, 0.048], [0x8ab83a, 0.05], [0x7a1420, 0.055], [0xe8c83a, 0.045]];
      for (let i = 0; i < 3; i++) { const [c, r] = F[(k + i) % F.length]; pyramid(g, C(c), -0.82 + i * 0.82, top, 0.62, 4, 4, r); }
      for (const y of shelves) for (let i = 0; i < 4; i++) { bx(g, s.cardboard, -0.9 + i * 0.6, y + 0.1, -0.9, 0.5, 0.18, 0.3); mk(g, s.mound, C(F[(i + k + Math.round(y * 2)) % F.length][0]), -0.9 + i * 0.6, y + 0.19, -0.9, 0.22, 0.08, 0.13); }
      for (const px of [-0.8, 0.75]) for (let b = 0; b < 9; b++) { const a = b * 0.7; mk(g, s.capsule, C(0xd8c030), px + Math.cos(a) * 0.07, hf - 0.45 - (b % 3) * 0.12, 1.06 + Math.sin(a) * 0.07, 0.022, 0.022, 0.022, 0.4 * Math.sin(a), 0, 0.4 * Math.cos(a)); }
      for (const px of [-0.8, 0.75]) cy(g, s.iron, px, hf - 0.2, 1.08, 0.006, 0.3, true);
      break; }
    case 'veg': {
      const Vg = [0x3a7a2a, 0xc8281e, 0x6a3a5a, 0x8a6a3a, 0x4a8a3a, 0xe8d8b8];
      for (let i = 0; i < 4; i++) { const px = -0.96 + i * 0.64; cy(g, s.jute, px, top + 0.08, 0.6, 0.27, 0.16); const c = Vg[(k + i) % Vg.length];
        if (c === 0x3a7a2a || c === 0x4a8a3a) mk(g, s.mound, C(c), px, top + 0.16, 0.6, 0.26, 0.14, 0.26); else for (let j = 0; j < 14; j++) { const a = j * 2.4, rr = 0.05 + (j % 5) * 0.035; ball(g, C(c), px + Math.cos(a) * rr, top + 0.2 + (j < 5 ? 0.03 : 0), 0.6 + Math.sin(a) * rr, 0.042); } }
      for (const y of shelves.slice(0, 2)) for (let i = 0; i < 3; i++) { bx(g, colMat([0x2a5aa8, 0xc8281e, 0x2a8a4a][(i + k) % 3], { roughness: 0.5 }), -0.8 + i * 0.8, y + 0.13, -0.9, 0.6, 0.24, 0.32); mk(g, s.mound, C(Vg[(i * 2 + k) % Vg.length]), -0.8 + i * 0.8, y + 0.25, -0.9, 0.27, 0.07, 0.14); }
      // hanging balance
      cy(g, s.iron, 0, hf - 0.35, 1.05, 0.005, 0.6, true); bx(g, s.brass, 0, hf - 0.65, 1.05, 0.5, 0.02, 0.02); for (const px of [-0.24, 0.24]) { cy(g, s.iron, px, hf - 0.8, 1.05, 0.003, 0.3, true); mk(g, s.bowl, s.brass, px, hf - 0.95, 1.05, 0.12, 0.06, 0.12); }
      break; }
    case 'cloth': {
      const SC = [['#b81e3a', '#e8b020'], ['#1a6a5a', '#e8c060'], ['#e86a1a', '#7a1a3a'], ['#3a2a8a', '#d8a030'], ['#e8d8c0', '#b83a2a'], ['#d82a7a', '#3a7a3a'], ['#2a5ab8', '#f0e0c0']];
      for (let i = 0; i < 5; i++) { const px = -1.0 + i * 0.5; for (let l = 0; l < 7; l++) bx(g, texMat(sareeTex(...SC[(i * 3 + l + k) % SC.length])), px, top + 0.025 + l * 0.05, 0.6 + ((l % 2) - 0.5) * 0.02, 0.42, 0.05, 0.32); }
      // sarees hung in folds from a rod across the back, dupattas from the front beam
      bx(g, s.iron, 0, 2.25, -1.03, 2.6, 0.025, 0.025);
      for (let i = 0; i < 6; i++) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 1.45, 1, 1), texMat(sareeTex(...SC[(i + k * 2) % SC.length]), { side: THREE.DoubleSide })); pl.position.set(-1.05 + i * 0.42, 2.25 - 0.72, -1.0 + (i % 2) * 0.03); pl.rotation.y = (i % 2 ? 0.18 : -0.18); g.add(pl); }
      for (let i = 0; i < 3; i++) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.95), texMat(sareeTex(...SC[(i * 2 + k) % SC.length]), { side: THREE.DoubleSide })); pl.position.set(-0.9 + i * 0.9, hf - 0.52, 1.1); g.add(pl); }
      light = 'tube'; break; }
    case 'steel': {
      for (let i = 0; i < 4; i++) { const px = -0.95 + i * 0.63; for (let l = 0; l < 9; l++) cy(g, s.steel, px, top + 0.005 + l * 0.011, 0.5, 0.15 - (l === 8 ? 0.002 : 0), 0.01); }
      for (let i = 0; i < 3; i++) for (let l = 0; l < 3; l++) mk(g, s.bowl, s.steel, -0.7 + i * 0.7, top + l * 0.03, 0.88, 0.13 - l * 0.02, 0.1, 0.13 - l * 0.02);
      for (const y of shelves) for (let i = 0; i < 4; i++) { const big = (i + Math.round(y * 3)) % 2; mk(g, s.pot, big ? s.steel : s.brass, -0.9 + i * 0.6, y + 0.016, -0.9, big ? 0.16 : 0.12, big ? 0.24 : 0.18, big ? 0.16 : 0.12); }
      bx(g, s.iron, 0, hf - 0.15, 1.1, 2.6, 0.02, 0.02);
      for (let i = 0; i < 10; i++) { const px = -1.1 + i * 0.245; cy(g, s.steel, px, hf - 0.37, 1.1, 0.008, 0.4, true); mk(g, s.bowl, s.steel, px, hf - 0.57, 1.1, 0.045, 0.04, 0.045, Math.PI); }
      break; }
    case 'phone': {
      bx(g, s.black, 0, top + 0.01, 0.6, 2.5, 0.02, 0.82);   // display case: dark base, glass top
      bx(g, s.glass, 0, top + 0.2, 0.6, 2.5, 0.38, 0.84);
      for (let i = 0; i < 10; i++) { const px = -1.05 + i * 0.23; bx(g, s.black, px, top + 0.026, 0.55 + (i % 2) * 0.18, 0.08, 0.012, 0.16); if (i % 3 === 0) bx(g, s.screen, px, top + 0.033, 0.55 + (i % 2) * 0.18, 0.07, 0.002, 0.14); }
      const board = new THREE.Mesh(new THREE.PlaneGeometry(2.38, 1.2), s.acc); board.position.set(0, 1.32, -1.04); g.add(board);
      for (const y of shelves.slice(0, 1)) for (let i = 0; i < 6; i++) bx(g, colMat([0xf0f0f0, 0x2a2a2a, 0xd8261c][i % 3]), -1.0 + i * 0.4, y + 0.09, -0.9, 0.25, 0.16, 0.14);
      light = 'tube'; break; }
    case 'chai': {
      bx(g, s.black, -0.6, top + 0.1, 0.55, 0.5, 0.18, 0.4);   // two-ring stove
      mk(g, s.kettle, s.steel, -0.72, top + 0.2, 0.55, 0.13, 0.26, 0.13); mk(g, s.pot, colMat(0x6a5a4a, { metalness: 0.8, roughness: 0.45 }), -0.46, top + 0.2, 0.55, 0.13, 0.14, 0.13);
      for (let i = 0; i < 12; i++) cy(g, s.glass, 0.1 + (i % 6) * 0.09, top + 0.05, 0.45 + Math.floor(i / 6) * 0.1, 0.03, 0.09);
      for (let i = 0; i < 3; i++) { cy(g, s.glass, 0.75 + i * 0.2 - 0.2, top + 0.15, 0.85, 0.08, 0.28); cy(g, colMat([0xc89a58, 0xe8c87a, 0x8a5a3a][i]), 0.75 + i * 0.2 - 0.2, top + 0.11, 0.85, 0.07, 0.2); }
      for (const y of shelves.slice(0, 2)) for (let i = 0; i < 7; i++) bx(g, colMat([0xe8b020, 0xc8281e, 0x2a5aa8, 0xf0e8d0][(i + k) % 4]), -1.05 + i * 0.35, y + 0.07, -0.9, 0.28, 0.12, 0.18);
      g.updateMatrixWorld(true); level.steamAt?.(g.localToWorld(V(-0.72, top + 0.48, 0.55)));
      break; }
    case 'flower': {
      for (let i = 0; i < 4; i++) { const px = -0.96 + i * 0.64; cy(g, colMat(0x8a6a3a, { roughness: 1 }), px, top + 0.07, 0.6, 0.26, 0.14); mk(g, s.mound, C([0xf08a10, 0xe8c010, 0xb8141e, 0xf4f0e0][(i + k) % 4]), px, top + 0.14, 0.6, 0.25, 0.1, 0.25); }
      for (let i = 0; i < 16; i++) { const px = -1.2 + i * 0.16, L = 0.7 + ((i * 7) % 5) * 0.08; mk(g, s.strand, C(i % 3 ? 0xf08a10 : 0xe8c010), px, hf - 0.06 - L / 2, 1.1 - (i % 2) * 0.015, 0.03, L, 0.03); }
      bx(g, s.iron, 0, 2.08, -1.04, 2.6, 0.02, 0.02); for (let i = 0; i < 10; i++) { const px = -1.1 + i * 0.245; mk(g, s.strand, C(i % 2 ? 0xf4f0e0 : 0xb8141e), px, 1.84, -1.035, 0.025, 0.46, 0.025); }
      break; }
    case 'spice': {
      const SP = [0xa8200e, 0xe0a010, 0x6a3a1a, 0x5a7a2a, 0xc86a1a, 0xd8c8a0];
      for (let i = 0; i < 6; i++) { const px = -1.05 + (i % 3) * 0.75 + (i > 2 ? 0.38 : 0), pz = i > 2 ? 0.86 : 0.42;
        cy(g, s.jute, px, top + 0.15, pz, 0.16, 0.3); mk(g, s.cone, C(SP[(i + k) % SP.length]), px, top + 0.34, pz, 0.15, 0.12, 0.15); cy(g, s.jute, px, top + 0.3, pz, 0.172, 0.03); }
      for (const y of shelves) for (let i = 0; i < 8; i++) { const px = -1.05 + i * 0.3; cy(g, s.glass, px, y + 0.11, -0.9, 0.08, 0.2); cy(g, C(SP[(i + Math.round(y * 5)) % SP.length]), px, y + 0.08, -0.9, 0.07, 0.13); }
      break; }
    case 'sweets': {
      bx(g, s.glass, 0, top + 0.22, 0.6, 2.5, 0.42, 0.84); bx(g, s.black, 0, top + 0.015, 0.6, 2.5, 0.03, 0.82);
      const SW = [0xf0a020, 0xf4ecd8, 0xd86a8a, 0x8a5a2a, 0x7ab84a, 0xe8d050];
      for (let i = 0; i < 6; i++) { const px = -1.0 + i * 0.4; bx(g, s.steel, px, top + 0.04, 0.6, 0.36, 0.02, 0.6); for (let j = 0; j < 12; j++) bx(g, C(SW[(i + k) % SW.length]), px - 0.12 + (j % 4) * 0.08, top + 0.07, 0.42 + Math.floor(j / 4) * 0.16, 0.06, 0.04, 0.06); }
      for (const y of shelves.slice(1)) for (let i = 0; i < 6; i++) { cy(g, s.glass, -1.0 + i * 0.4, y + 0.14, -0.9, 0.1, 0.26); cy(g, C(SW[(i + 2) % SW.length]), -1.0 + i * 0.4, y + 0.1, -0.9, 0.09, 0.17); }
      const pk = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.7), s.pack); pk.position.set(0, hf - 0.42, 1.08); g.add(pk);
      light = 'tube'; break; }
  }
  // light: a bare bulb on a cord from the front beam, or a tube light fixed under it
  if (light === 'bulb') { for (const px of [-0.6, 0.6]) { cy(g, s.black, px, hf - 0.16, 1.1, 0.004, 0.24, true); ball(g, s.bulb, px, hf - 0.32, 1.1, 0.05); } }
  else { const t = bx(g, s.tube, 0, hf - 0.1, 1.08, 1.2, 0.03, 0.03); if (k % 7 === 3) { t.userData.dynamic = true; (level.flicker ||= []).push(t); } bx(g, s.iron, 0, hf - 0.075, 1.09, 1.26, 0.02, 0.05); }
  const wp = new THREE.Vector3(0, 0, 0.6).applyAxisAngle(V(0, 1, 0), rotY);
  w.addBoxCentered(V(x + wp.x, 0.5, z + wp.z), Math.abs(Math.sin(rotY)) > 0.5 ? V(0.9, 1, 2.6) : V(2.6, 1, 0.9), { surface: 'wood', cover: true });
  const lc = { fruit: 0xffc080, veg: 0xffc890, cloth: 0xe8f0ff, steel: 0xffd8a0, phone: 0xe8f4ff, chai: 0xffb070, flower: 0xffc070, spice: 0xffb880, sweets: 0xf0f4ff }[type] ?? 0xffc080;
  if (k % 2 === 0) level.anchors.push({ pos: V(x + wp.x * 1.8, 2.3, z + wp.z * 1.8), color: lc, power: 14, dist: 8 });
  return g;
}

// a wooden handcart parked between stalls, piled with fruit or coconuts
export function handcart(level, x, z, rotY, kind = 'coconut') {
  const s = shared(), scene = level.game.renderer.scene; const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; scene.add(g);
  bx(g, s.wood, 0, 0.72, 0, 1.0, 0.06, 1.9); for (const sx of [-0.5, 0.5]) bx(g, s.woodDark, sx, 0.82, 0, 0.05, 0.16, 1.9);
  for (const sx of [-0.56, 0.56]) { const wh = mk(g, s.cyl, s.woodDark, sx, 0.36, 0.1, 0.36, 0.06, 0.36, 0, 0, Math.PI / 2); wh.castShadow = true; }
  bx(g, s.woodDark, 0, 0.36, 0.1, 1.1, 0.05, 0.05);
  for (const sx of [-0.4, 0.4]) bx(g, s.woodDark, sx, 0.62, 1.2, 0.05, 0.05, 0.6, 0.4, 0, 0);   // handles
  bx(g, s.woodDark, 0, 0.36, -0.85, 0.06, 0.72, 0.06);   // prop leg
  if (kind === 'coconut') { const c = colMat(0x5a7a2a); for (let i = 0; i < 25; i++) ball(g, c, -0.36 + (i % 5) * 0.18, 0.84, -0.72 + Math.floor(i / 5) * 0.18 * 2, 0.09); for (let i = 0; i < 16; i++) ball(g, c, -0.27 + (i % 4) * 0.18, 0.97, -0.54 + Math.floor(i / 4) * 0.36, 0.09); }
  else pyramid(g, colMat(0xe8821e), 0, 0.76, 0, 5, 10, 0.05, 0);
  level.game.world.addBoxCentered(V(x, 0.5, z), Math.abs(Math.sin(rotY)) > 0.5 ? V(2.0, 1, 1.1) : V(1.1, 1, 2.0), { surface: 'wood', cover: true });
  return g;
}

// ground-floor shopfronts, 12 m x 2.9 m per tile (four 3 m bays): a painted board over each bay, then a rolling
// shutter, an open shop with lit shelves, a stair door, or a collapsible grille. Returns { map, emissive }.
const NAMES = ['GANESH PROVISION STORES', 'NEW INDIA HARDWARE', 'ANAND JEWELLERS', 'SAI KRUPA DAIRY', 'FRIENDS TAILORS', 'JAI AMBE KIRANA', 'STAR MOBILE CARE', 'ROYAL FOOTWEAR',
  'LAXMI VASTRA BHANDAR', 'HIND MEDICAL', 'NAAZ BEAUTY PARLOUR', 'SHREE HOTEL', 'BOMBAY OPTICIANS', 'KHAN PAN HOUSE', 'MODERN XEROX', 'SAHYADRI BOOK DEPOT', 'UNIQUE ELECTRICALS', 'NOOR BANGLE STORE',
  'PARAS PLASTICS', 'APNA BAZAAR', 'HAJI TRADERS', 'SURYA FANCY STORES', 'MAHALAXMI STEEL', 'VIJAY RADIO CENTRE'];
const BOARD = [['#f4d020', '#a01a10'], ['#c8261c', '#ffffff'], ['#1a3a8a', '#ffe060'], ['#ffffff', '#1a6a3a'], ['#1e1e1e', '#ffcf40'], ['#2a8a5a', '#ffffff'], ['#e86a1a', '#1a1a1a'], ['#f0f0e8', '#c8261c']];
export function shopfrontTex(v) {
  const kinds = []; const em = [];
  const map = canvasTex(`mshop${v}`, 1024, 256, (g, W, H) => {
    let r = 1000 + v * 77; const R = () => ((r = (r * 16807) % 2147483647) / 2147483647);
    g.fillStyle = '#5a554c'; g.fillRect(0, 0, W, H);
    for (let b = 0; b < 4; b++) {
      const x = b * 256, kind = ['shutter', 'open', 'open', 'shutter', 'stair', 'grille', 'open'][Math.floor(R() * 7)]; kinds.push(kind);
      // board
      const [bg, fg] = BOARD[Math.floor(R() * BOARD.length)]; const name = NAMES[Math.floor(R() * NAMES.length)]; const lit = R() < 0.6; em.push(lit);
      g.fillStyle = bg; g.fillRect(x + 4, 4, 248, 58); g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 3; g.strokeRect(x + 5, 5, 246, 56);
      g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = 30; g.font = `bold ${fs}px sans-serif`; while (g.measureText(name).width > 232 && fs > 12) { fs--; g.font = `bold ${fs}px sans-serif`; }
      g.fillText(name, x + 128, 28); g.font = '11px sans-serif'; g.fillText(['Prop. & Sons', 'Wholesale · Retail', 'Since 1978', 'All Kinds Available', 'Ph. 22 2345 67xx'][Math.floor(R() * 5)], x + 128, 52);
      g.fillStyle = 'rgba(60,40,20,0.25)'; for (let i = 0; i < 6; i++) g.fillRect(x + 4 + R() * 240, 4, 3 + R() * 6, 58);   // grime runs
      // opening
      const ox = x + 16, oy = 72, ow = 224, oh = H - oy;
      g.fillStyle = '#3a3630'; g.fillRect(x, 64, 256, H - 64); g.fillStyle = '#6a6458'; g.fillRect(x, 64, 12, H - 64); g.fillRect(x + 244, 64, 12, H - 64);   // piers
      if (kind === 'shutter') {
        const gr = g.createLinearGradient(0, oy, 0, H); gr.addColorStop(0, '#8a8c88'); gr.addColorStop(1, '#5a5c58'); g.fillStyle = gr; g.fillRect(ox, oy, ow, oh);
        for (let y = oy; y < H; y += 6) { g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(ox, y, ow, 2); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(ox, y + 2, ow, 1); }
        for (let i = 0; i < 8; i++) { g.fillStyle = `rgba(110,60,30,${0.1 + R() * 0.15})`; g.fillRect(ox + R() * ow, oy + R() * oh * 0.4, 4 + R() * 10, 30 + R() * 90); }
        if (R() < 0.5) { g.fillStyle = 'rgba(200,40,30,0.55)'; g.font = 'bold 18px sans-serif'; g.fillText(name.split(' ')[0], x + 128, oy + oh * 0.5); }
        g.fillStyle = '#2a2a2a'; g.fillRect(x + 120, H - 14, 16, 10);   // padlock
      } else if (kind === 'stair') {
        g.fillStyle = '#1a1816'; g.fillRect(ox + 60, oy, 104, oh); g.fillStyle = '#3a342c'; for (let i = 0; i < 6; i++) g.fillRect(ox + 66, H - 12 - i * 22, 92, 6);
        const rg = g.createRadialGradient(x + 128, oy + 16, 2, x + 128, oy + 16, 70); rg.addColorStop(0, 'rgba(255,210,140,0.6)'); rg.addColorStop(1, 'rgba(255,210,140,0)'); g.fillStyle = rg; g.fillRect(ox + 60, oy, 104, oh);
        g.fillStyle = '#5a5248'; g.fillRect(ox, oy, 60, oh); g.fillRect(ox + 164, oy, 60, oh);
      } else {
        // interior: warm back wall, shelves of goods drawn as bottles, boxes and bolts, a counter
        const gr = g.createLinearGradient(0, oy, 0, H); gr.addColorStop(0, '#f2d8a8'); gr.addColorStop(1, '#a8805a'); g.fillStyle = gr; g.fillRect(ox, oy, ow, oh);
        g.fillStyle = '#ffffff'; g.fillRect(ox + 40, oy + 4, 140, 5);   // tube light
        for (let s = 0; s < 3; s++) { const sy = oy + 30 + s * 42; g.fillStyle = '#6a4a30'; g.fillRect(ox + 4, sy + 30, ow - 8, 5);
          for (let i = 0; i < 18; i++) { const ix = ox + 8 + i * 12 + R() * 2; const c = ['#c8281e', '#2a5ab8', '#e8b020', '#2a8a4a', '#f0f0f0', '#7a3a8a', '#1a1a1a'][Math.floor(R() * 7)]; g.fillStyle = c;
            const t = R(); if (t < 0.4) { g.fillRect(ix, sy + 12, 8, 18); g.fillRect(ix + 2, sy + 8, 4, 4); } else if (t < 0.75) { g.fillRect(ix, sy + 16, 10, 14); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(ix + 1, sy + 20, 8, 3); } else { g.beginPath(); g.arc(ix + 5, sy + 24, 6, 0, 6.3); g.fill(); } } }
        g.fillStyle = '#4a3a2a'; g.fillRect(ox + 10, H - 40, ow - 20, 40); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(ox + 10, H - 40, ow - 20, 4);
        if (kind === 'grille') { g.strokeStyle = '#2a2a28'; g.lineWidth = 3; for (let d = -oh; d < ow; d += 18) { g.beginPath(); g.moveTo(ox + d, H); g.lineTo(ox + d + oh, oy); g.stroke(); g.beginPath(); g.moveTo(ox + d + oh, H); g.lineTo(ox + d, oy); g.stroke(); } }
      }
      g.fillStyle = '#4a463e'; g.fillRect(x, 62, 256, 10);   // lintel
    }
    grain(g, W, H, 6000, 0.12);
  });
  const emissive = canvasTex(`mshope${v}`, 1024, 256, (g, W, H) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    for (let b = 0; b < 4; b++) { const x = b * 256;
      if (em[b]) { g.fillStyle = '#9a9a9a'; g.fillRect(x + 4, 4, 248, 58); }
      if (kinds[b] === 'open' || kinds[b] === 'grille') { g.fillStyle = kinds[b] === 'grille' ? '#5a4a3a' : '#a08868'; g.fillRect(x + 16, 72, 224, H - 72); g.fillStyle = '#ffffff'; g.fillRect(x + 56, 76, 140, 5); }
      if (kinds[b] === 'stair') { g.fillStyle = '#4a3a2a'; g.fillRect(x + 76, 72, 104, 80); } }
  });
  return { map, emissive };
}

// Auto-rickshaw (generic three-wheeler, no make copied): green body tub, yellow canvas canopy on a black tube
// frame, single front wheel under a narrow cowl with the headlamp, handlebar and windscreen, driver's seat,
// rear bench, engine cover at the back. Local +Z = forward. ~2.65 m long, 1.3 m wide, 1.75 m tall.
const ricMats = {};
export function autoRickshaw(scene, x, z, rotY, { body = 0x2a6a3a } = {}) {
  const std = (k, o) => (ricMats[k] ||= new THREE.MeshStandardMaterial(o));
  const green = std('g' + body, { color: body, roughness: 0.45, metalness: 0.3 }), yellow = std('y', { color: 0xe2b422, roughness: 0.75 }),
    black = std('b', { color: 0x141414, roughness: 0.55, metalness: 0.4 }), tyre = std('t', { color: 0x161616, roughness: 0.9 }),
    chrome = std('c', { color: 0xb8bcc0, roughness: 0.3, metalness: 0.8 }), glass = std('gl', { color: 0x1a2228, roughness: 0.05, metalness: 0.5, transparent: true, opacity: 0.55 }),
    lamp = std('l', { color: 0xfff2d0, emissive: 0x6a5a30, roughness: 0.3 }), seat = std('s', { color: 0x2a1a14, roughness: 0.8 });
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY;
  const add = (geo, m, px, py, pz) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  const box = (w, h, d, m, px, py, pz) => add(new THREE.BoxGeometry(w, h, d), m, px, py, pz);
  // wheels: one in front, two at the back (8-inch, r 0.21)
  const wheel = (px, pz) => { const t = add(new THREE.CylinderGeometry(0.21, 0.21, 0.13, 14).rotateZ(Math.PI / 2), tyre, px, 0.21, pz); add(new THREE.CylinderGeometry(0.12, 0.12, 0.135, 10).rotateZ(Math.PI / 2), chrome, px, 0.21, pz); return t; };
  wheel(0, 0.98); wheel(-0.6, -0.78); wheel(0.6, -0.78);
  for (const sx of [-0.1, 0.1]) box(0.04, 0.42, 0.04, black, sx, 0.42, 0.98);   // front fork legs up into the cowl
  // floor pan and body tub
  box(1.2, 0.08, 1.96, black, 0, 0.36, -0.18);
  box(1.26, 0.42, 1.6, green, 0, 0.6, -0.4);                                    // passenger tub (lower sides)
  box(1.22, 0.5, 0.45, green, 0, 0.65, -1.05);                                  // engine cover at the back
  box(1.28, 0.06, 0.06, chrome, 0, 0.42, -1.29);                                // rear bumper bar
  // front cowl: narrow at the nose, rising to the dash; headlamp + mudguard over the front wheel
  const cowl = new THREE.CylinderGeometry(0.3, 0.42, 0.85, 12, 1, false, -Math.PI / 2, Math.PI); add(cowl, green, 0, 0.78, 0.78);   // rounded nose forward; the dash closes its flat back
  box(0.84, 0.55, 0.12, green, 0, 0.92, 0.74);                                  // dash panel (cowl back)
  add(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 12).rotateX(Math.PI / 2), lamp, 0, 1.06, 1.08);
  add(new THREE.CylinderGeometry(0.26, 0.26, 0.17, 12, 1, true, 0, Math.PI).rotateZ(Math.PI / 2), black, 0, 0.21, 0.98);   // mudguard over the top of the front wheel
  // handlebar, windscreen, wiper
  box(0.62, 0.03, 0.03, chrome, 0, 1.14, 0.56); box(0.03, 0.2, 0.03, chrome, 0, 1.05, 0.6);
  box(1.0, 0.62, 0.02, glass, 0, 1.44, 0.82); box(1.04, 0.04, 0.05, black, 0, 1.13, 0.82); box(1.04, 0.04, 0.05, black, 0, 1.76, 0.82);
  // seats
  box(0.5, 0.12, 0.42, seat, 0, 0.98, 0.18); box(0.5, 0.3, 0.08, seat, 0, 1.15, -0.04);        // driver
  box(1.12, 0.14, 0.5, seat, 0, 0.88, -0.75); box(1.12, 0.48, 0.1, seat, 0, 1.2, -1.02);       // rear bench + back
  // canopy frame posts and the canvas hood (yellow), slightly domed, with the rear panel down to the engine cover
  for (const [px, pz] of [[-0.6, 0.82], [0.6, 0.82], [-0.6, -1.15], [0.6, -1.15]]) box(0.04, 1.0, 0.04, black, px, 1.3, pz);
  box(1.26, 0.06, 2.08, yellow, 0, 1.8, -0.16); box(0.9, 0.05, 1.96, yellow, 0, 1.85, -0.16);   // canvas hood, a little domed
  box(1.22, 0.82, 0.03, yellow, 0, 1.39, -1.16);                                // rear canvas
  box(1.3, 0.05, 2.1, black, 0, 1.76, -0.16);                                   // canopy rim
  scene.add(g); return g;
}

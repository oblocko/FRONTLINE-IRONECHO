// Level: 가령산 (fictional), Gangwon-do — Mission 09 BROKEN SIGNAL. 2029-03-24, 16:20 → 18:50 KST, blizzard → clear night.
// Every place and name here is fictional.
//
// Two plates at ground level (the nav grid is 2.5D); only the current one is drawn (setArea):
//   mtn    the mountain. North is -z. The valley road in the south (z ≈ 250) where the squad's truck is stuck; the
//          ridge running north from the saddle (z ≈ 210, y ≈ 26) up to the summit (z ≈ -300, y 140) along the relay's
//          power-line poles; the knoll with the old trench (z ≈ -40); the summit compound (x -62..62, z -349..-251):
//          equipment shelter, 42 m lattice tower, generator shed, barracks, helipad, west gate; the access road up
//          the west flank; the north bowl down to the old mine adit (z ≈ -478); the gorge east of the ridge with
//          the evacuation road (국도 31호선) and the mine's east exit on a ledge of the east face (z ≈ -150).
//   mine   x 300..392, z -470..-330: 가령광업소 2갱 — portal drift, lamp room, haulage drift with a rockfall to
//          crawl through, the ventilation bypass, the big stope, the tool room, the incline to the east portal.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { pbr } from '../../render/TextureFactory.js';
import { Sky } from '../../render/Sky.js';
import { Weather } from '../../render/Effects.js';
import { settings } from '../../core/Settings.js';
import { signTexture } from '../CityProps.js';
import { buildTruck } from '../Props.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
let seedN = 91; const rnd = () => ((seedN = (seedN * 16807) % 2147483647) / 2147483647);
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, y) { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy; const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
const fbm = (x, y) => vnoise(x, y) * 0.55 + vnoise(x * 2.1, y * 2.1) * 0.3 + vnoise(x * 4.3, y * 4.3) * 0.15;
// lowest terrain under a round footprint of radius r (objects sit on it so no side hangs over a slope)
const lowUnder = (x, z, r) => { let m = terrainH(x, z); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; m = Math.min(m, terrainH(x + Math.cos(a) * r, z + Math.sin(a) * r)); } return m; };
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };

// ---- the mountain -------------------------------------------------------------------------------------------
export const ridgeX = (z) => 22 * Math.sin((z + 300) / 120);
export function spineH(z) {
  if (z > 210) return 26 - (z - 210) * 0.55;
  const t = Math.min(1, (210 - z) / 452);   // reaches the summit level at the south fence (z -242)
  return 26 + 114 * (t * 0.7 + 0.3 * t * t) + 6 * Math.exp(-(((z + 40) / 22) ** 2)) + 4 * Math.exp(-(((z - 110) / 18) ** 2));
}
// how far east of the spine the flat goes before the east face drops (the summit is broad)
const eastLip = (z) => 7 + 62 * smooth(-200, -268, z) * (1 - smooth(-345, -372, z));
export const gorgeX = (z) => ridgeX(z) + 98;
export const gorgeY = (z) => 14 - z * 0.012;
export const roadZ = (x) => 250 + 10 * Math.sin(x / 70);
export const evacX = (z) => gorgeX(z) - 7;

export const GR = {
  SUMMIT: 140,
  bounds: { minX: -280, maxX: 400, minZ: -500, maxZ: 300 },
  navBounds: { minX: -280, maxX: 400, minZ: -490, maxZ: 290 },
  truck: V(-12, 0, 0),                      // y / z set below from the road
  trail0: V(0, 0, 196),
  knoll: V(0, 0, -40),
  overlook: V(6, 0, -224),
  // the compound (summit, y 140)
  C: { x0: -62, x1: 62, z0: -349, z1: -251 },
  shelter: { x0: -26, x1: -8, z0: -327, z1: -313, h: 3.4 }, shelterDoor: V(-13, 140, -313),
  rackPos: V(-22.6, 140, -325.6), termPos: V(-19.5, 140, -321.2), logger: V(-24, 140, -325.6),
  battery: { x0: -14, x1: -8, z0: -327, z1: -320 },
  gen: { x0: -48, x1: -40, z0: -324, z1: -315 }, genPanel: V(-41.4, 140, -318.6), fuelValve: V(-36.6, 140, -322.6),
  tower: V(22, 140, -318), towerH: 42, plat1: 12, plat2: 30,
  ladder: { x0: 21.4, x1: 22.6, z0: -314.95, z1: -314.15 },
  feed: V(19.9, 152, -318),
  barracks: { x0: 24, x1: 38, z0: -283, z1: -275 },
  pad: V(-8, 140, -274),
  gate: { x: -62, z0: -300, z1: -291 }, mgNest: V(-52, 140, -306),
  southGate: { x0: -2, x1: 2, z: -251 }, breach: { x0: 5, x1: 8.5, z: -251 },
  northGate: { x0: 4, x1: 7, z: -349 },
  // the north bowl and the adit
  adit: V(26, 0, -478),
  // the east-face exit of the mine, high above the evacuation road
  exitLedge: V(0, 0, -150),
  // the mine plate
  M: { ox: 300, oz: -470 },
  accessPts: [[-520, -120], [-400, -170], [-300, -150], [-210, -205], [-262, -276], [-166, -302], [-104, -284], [-62, -295.5]],
};
const MINE = { x0: 290, x1: 400, z0: -480, z1: -318 };
const inMine = (x, z) => x > MINE.x0 && x < MINE.x1 && z > MINE.z0 && z < MINE.z1;

function rawH0(x, z) {
  const rx = ridgeX(z), S = spineH(z), d = x - rx, lip = eastLip(z);
  let ridge;
  if (d <= -3) { const a = -d - 3; const wg = z < -170 ? 0.3 : 0.42; ridge = S - 0.1 - a * wg - Math.max(0, a - 50) * 0.18; }
  else if (d < lip) ridge = S - Math.abs(d) * 0.03;
  else { const a = d - lip; ridge = S - 0.4 - a * 1.5 - Math.max(0, a - 14) * 0.45; }
  // the overlook: a rock knob at the end of the ridge, a few metres above the summit flat
  { const O = GR.overlook; const r2 = (x - O.x) ** 2 + (z - O.z) ** 2; ridge += 10 * Math.exp(-r2 / (2 * 8 * 8)); }
  // gorge (floor + the east wall)
  const gc = gorgeX(z), gy = gorgeY(z);
  const gorge = gy + Math.max(0, x - gc - 16) * 0.95 + (x < gc - 14 ? -200 : 0);
  // valleys: the road valley in the south, the west valley under the access road
  const rz = roadZ(x);
  const valley = 2 + Math.max(0, 150 - z) * 0.045 + Math.max(0, z - rz - 16) * 0.5 + Math.max(0, rz - 16 - z) * 0.06 * smooth(-30, 30, x - rx);
  let h = smax(smax(ridge, valley, 10), gorge, 6);
  if (x < gc - 14 && h < gy) h = gy;
  // the north bowl under the summit: a U-shaped hollow down to the headwall with the adit
  if (z < -330) {
    const bz = -345 - z;
    const bowl = GR.SUMMIT - Math.max(0, bz) * 0.56 + 0.0042 * (x - 22) ** 2 * smooth(0, 40, bz) + Math.max(0, -480 - z) * 1.6;
    h = h + (bowl - h) * smooth(-335, -362, z);
  }
  // a far ring of mountains so the horizon is never flat
  const r = Math.hypot(x - 20, z + 60);
  h = Math.max(h, (fbm(x / 260, z / 260) - 0.25) * 330 * smooth(380, 900, r));
  // surface noise: drifts, rock steps
  h += (fbm(x / 22, z / 22) - 0.5) * 2.2 + (fbm(x / 6, z / 6) - 0.5) * 0.5;
  return h;
}
// flats: the compound, the overlook, the exit ledge, the truck pull-off
function flatten(x, z, h) {
  const C = GR.C; const dx = Math.max(C.x0 - x, x - C.x1, 0), dz = Math.max(C.z0 - z, z - C.z1, 0); const dd = Math.hypot(dx, dz);
  h += (GR.SUMMIT - h) * (1 - smooth(0, 16, dd));
  const ex = ridgeX(GR.exitLedge.z) + 33, ez = GR.exitLedge.z; const ed = Math.hypot(x - ex, z - ez);
  if (ed < 22) h += (GR.exitY - h) * (1 - smooth(9, 14, ed));
  return h;
}
// the access road profile: sampled from the raw terrain, smoothed, ramped into the gate
let ROAD = null;
function buildRoadProfile() {
  const P = GR.accessPts; const pts = [];
  for (let i = 0; i < P.length - 1; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1]; const L = Math.hypot(bx - ax, bz - az); const n = Math.ceil(L / 4); for (let k = 0; k < n; k++) { const t = k / n; pts.push([ax + (bx - ax) * t, az + (bz - az) * t]); } }
  pts.push(P[P.length - 1]);
  let ys = pts.map(([x, z]) => flatten(x, z, rawH0(x, z)));
  for (let pass = 0; pass < 6; pass++) ys = ys.map((_, i) => { let s = 0, n = 0; for (let k = -7; k <= 7; k++) { const j = Math.max(0, Math.min(ys.length - 1, i + k)); s += ys[j]; n++; } return s / n; });
  const N = ys.length; for (let i = N - 20; i < N; i++) ys[i] += (GR.SUMMIT - ys[i]) * smooth(N - 20, N - 4, i);
  ROAD = pts.map(([x, z], i) => ({ x, z, y: ys[i] }));
}
function roadNear(x, z) {
  let best = 1e9, by = 0;
  for (let i = 0; i < ROAD.length - 1; i += 1) { const a = ROAD[i], b = ROAD[i + 1]; const vx = b.x - a.x, vz = b.z - a.z; const l2 = vx * vx + vz * vz; let t = ((x - a.x) * vx + (z - a.z) * vz) / l2; t = Math.max(0, Math.min(1, t)); const px = a.x + vx * t, pz = a.z + vz * t; const d = Math.hypot(x - px, z - pz); if (d < best) { best = d; by = a.y + (b.y - a.y) * t; } }
  return [best, by];
}
function rawH(x, z) {
  let h = flatten(x, z, rawH0(x, z));
  // the valley road
  const rz = roadZ(x); const vd = Math.abs(z - rz);
  if (vd < 16 && x < gorgeX(z)) { const ry = 2 + (fbm(x / 60, 3) - 0.5) * 2 + Math.max(0, x - 40) * 0.0; h += (ry - h) * (1 - smooth(5, 14, vd)); }
  // the evacuation road on the gorge floor
  const ed = Math.abs(x - evacX(z)); if (ed < 10) h += (gorgeY(z) + 0.4 - h) * (1 - smooth(4, 9, ed));
  // the access road
  if (x < -40 && x > -560 && z < -100 && z > -330) { const [d, ry] = roadNear(x, z); if (d < 14) h += (ry - h) * (1 - smooth(4.5, 13, d)); }
  return h;
}
// precomputed 2 m grid over the playable mountain (heightAt samples it); outside, the raw function
const G = { x0: -320, z0: -520, dx: 2, nx: 380, nz: 420, h: null };
function buildGrid() {
  GR.exitY = Math.max(gorgeY(GR.exitLedge.z) + 30, rawH0(ridgeX(GR.exitLedge.z) + 33, GR.exitLedge.z));
  buildRoadProfile();
  G.h = new Float32Array(G.nx * G.nz);
  for (let j = 0; j < G.nz; j++) for (let i = 0; i < G.nx; i++) G.h[j * G.nx + i] = rawH(G.x0 + i * G.dx, G.z0 + j * G.dx);
}
export function terrainH(x, z) {
  const fi = (x - G.x0) / G.dx, fj = (z - G.z0) / G.dx;
  if (!G.h || fi < 0 || fj < 0 || fi >= G.nx - 1 || fj >= G.nz - 1) return rawH(x, z);
  const i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j, k = j * G.nx + i;
  // the same two triangles per cell as the visible ground mesh (PlaneGeometry splits each quad on the (x0,z1)-(x1,z0)
  // diagonal), so anything placed at this height sits exactly on the drawn snow
  const a = G.h[k], b = G.h[k + 1], c = G.h[k + G.nx], d = G.h[k + G.nx + 1];
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
export function heightAt(x, z) { return inMine(x, z) ? 0 : terrainH(x, z); }

// ---- small helpers ---------------------------------------------------------------------------------------------
const cache = new Map();
function canvasTex(key, w, h, draw, srgb = true) {
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; cache.set(key, t); return t;
}
function boxM(w, h, d, um = 2, vm = 2) {
  const g = new THREE.BoxGeometry(w, h, d); const uv = g.attributes.uv; const spans = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * spans[f][0] / um, uv.getY(k) * spans[f][1] / vm); }
  return g;
}
const mergeTo = (list, mat, scene, { cast = true, recv = true, area = null } = {}) => { if (!list.length) return null; const m = new THREE.Mesh(mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g))), mat); m.castShadow = cast; m.receiveShadow = recv; if (area) m.userData.area = area; scene.add(m); return m; };
const rackTex = () => canvasTex('gr_rack', 128, 256, (g, W, H) => {
  g.fillStyle = '#2a2e2a'; g.fillRect(0, 0, W, H);
  for (let y = 8; y < H - 8; y += 14) { g.fillStyle = rnd() < 0.3 ? '#1a1c1a' : '#3c423c'; g.fillRect(8, y, W - 16, 12); g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(8, y, W - 16, 1); for (let k = 0; k < 4; k++) { g.fillStyle = '#111'; g.fillRect(14 + k * 26, y + 4, 10, 4); } }
  g.fillStyle = '#545a54'; g.fillRect(0, 0, 6, H); g.fillRect(W - 6, 0, 6, H);
});
const rackLed = () => canvasTex('gr_rackled', 128, 256, (g, W, H) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  for (let y = 12; y < H - 8; y += 14) { if (rnd() < 0.2) continue; for (let i = 0; i < 1 + rnd() * 3; i++) { g.fillStyle = rnd() < 0.6 ? '#40ff70' : rnd() < 0.5 ? '#ffb020' : '#ff3020'; g.fillRect(W - 30 + i * 6, y + 3, 3, 3); } }
});

// =================================================================================================================
export class GaryeongRelay {
  constructor(game) {
    this.game = game; this.anchors = []; this.area = null; this.areaMeshes = null; this.time = 0; this.power = false;
    this.wx = { fog: 0.02, snow: 1, wind: 0.5, dusk: 0, clear: 0, white: 0 }; this.wxT = { ...this.wx }; this.white = 0; this.whitePulse = 0;
  }

  async build() {
    const g = this.game, w = g.world; seedN = 91;
    buildGrid();
    GR.truck.z = roadZ(GR.truck.x) - 3.4; GR.truck.y = heightAt(GR.truck.x, GR.truck.z);
    w.bounds = { ...GR.bounds }; w.navBounds = { ...GR.navBounds }; w.ladders = [];
    w.setTerrain(heightAt, (x, z) => (inMine(x, z) ? 'dirt' : 'snow'));
    this.hf = heightAt;
    this.mats();
    this.atmosphere();
    this.terrain();
    this.vegetation();
    this.roads();
    this.ridge();
    this.compound();
    this.tower();
    this.bowl();
    this.exitLedge();
    this.mine();
    this.lightsInit();
    g.renderer.camera.far = 2400; g.renderer.camera.updateProjectionMatrix();
  }

  mats() {
    const M = this.M = {};
    M.snow = pbr('snowground', { color: 0xf2f4f8, key: 'gr_snow' }); M.snow.vertexColors = true;
    M.snowPlain = pbr('snowground', { color: 0xeef0f4, key: 'gr_snow2' });
    M.rock = pbr('rock', { color: 0xb4b0a8, key: 'gr_rock' });
    M.rockDark = pbr('rock', { color: 0x8c8882, key: 'gr_rockd' });
    M.conc = pbr('concrete', { color: 0xa8a8a2, key: 'gr_conc' });
    M.concDark = pbr('concrete', { color: 0x6a6a66, key: 'gr_concd' });
    M.asph = pbr('asphalt', { color: 0x6a6c70, key: 'gr_asph' });
    M.metal = pbr('metal', { color: 0x9a9ea2, key: 'gr_metal' });
    M.olive = pbr('paintedMetal', { color: 0x59604c, key: 'gr_olive' });
    M.grey = pbr('paintedMetal', { color: 0x8a8e8a, key: 'gr_grey' });
    M.corr = pbr('corrugated', { color: 0x7a8078, key: 'gr_corr' });
    M.wood = pbr('wood', { color: 0x6e5a44, key: 'gr_wood' });
    M.steel = new THREE.MeshStandardMaterial({ color: 0x3a3e40, metalness: 0.7, roughness: 0.45 });
    M.galv = new THREE.MeshStandardMaterial({ color: 0x9ea4a8, metalness: 0.75, roughness: 0.4 });
    M.white = new THREE.MeshStandardMaterial({ color: 0xdfe2e0, roughness: 0.6 });
    M.redWhite = new THREE.MeshStandardMaterial({ map: canvasTex('gr_rw', 16, 64, (g2, W, H) => { for (let i = 0; i < 8; i++) { g2.fillStyle = i % 2 ? '#d8d8d4' : '#c8381e'; g2.fillRect(0, i * H / 8, W, H / 8); } }), roughness: 0.6, metalness: 0.4 });
    M.panel = new THREE.MeshStandardMaterial({ map: canvasTex('gr_panel', 256, 256, (g2, W, H) => { g2.fillStyle = '#c8ccc6'; g2.fillRect(0, 0, W, H); for (let x = 0; x < W; x += 32) { g2.fillStyle = 'rgba(0,0,0,0.18)'; g2.fillRect(x, 0, 2, H); } for (let i = 0; i < 1600; i++) { g2.fillStyle = `rgba(80,70,50,${rnd() * 0.05})`; g2.fillRect(rnd() * W, rnd() * H, 2, 4 + rnd() * 14); } }), roughness: 0.65, metalness: 0.15 });
    M.floor = new THREE.MeshStandardMaterial({ color: 0x8a8c86, roughness: 0.8 });
    M.wall = new THREE.MeshStandardMaterial({ color: 0xc2c4bc, roughness: 0.9 });
    M.black = new THREE.MeshStandardMaterial({ color: 0x0d0e0e, roughness: 0.7 });
    M.rack = new THREE.MeshStandardMaterial({ map: rackTex(), emissive: 0xffffff, emissiveMap: rackLed(), emissiveIntensity: 0, roughness: 0.5, metalness: 0.4 });
    M.lamp = new THREE.MeshBasicMaterial({ color: 0x3a3428, toneMapped: false });            // floodlight lenses: dark until power
    M.window = new THREE.MeshStandardMaterial({ color: 0x1c2024, emissive: 0xffd8a0, emissiveIntensity: 0, roughness: 0.2 });
    M.red = new THREE.MeshBasicMaterial({ color: 0xff2a14, toneMapped: false });
    M.amber = new THREE.MeshBasicMaterial({ color: 0xffa020, toneMapped: false });
    M.green = new THREE.MeshBasicMaterial({ color: 0x40ff70, toneMapped: false });
    M.yellow = new THREE.MeshStandardMaterial({ color: 0xc8a020, roughness: 0.55, metalness: 0.3 });
    M.glass = new THREE.MeshStandardMaterial({ color: 0x9ab0b8, transparent: true, opacity: 0.25, roughness: 0.1, depthWrite: false }); M.glass.userData.noBatch = true;
    M.radome = new THREE.MeshStandardMaterial({ color: 0xd6d8d2, roughness: 0.55 });
    // the mine has its own materials (never merged with the mountain's)
    M.mRock = pbr('rock', { color: 0x5e5a54, key: 'gr_mrock' });
    M.mFloor = pbr('dirt', { color: 0x5a5248, key: 'gr_mfloor' });
    M.mWood = pbr('wood', { color: 0x5e4a36, key: 'gr_mwood' });
    M.mRust = pbr('paintedMetal', { color: 0x6a4a34, key: 'gr_mrust' });
    M.mSteel = new THREE.MeshStandardMaterial({ color: 0x4a4440, metalness: 0.6, roughness: 0.6 });
  }

  atmosphere() {
    const g = this.game, scene = g.renderer.scene;
    this.fogMtn = new THREE.FogExp2(0xc4c8ce, 0.02);
    this.fogMine = new THREE.FogExp2(0x050505, 0.07);
    scene.fog = this.fogMtn;
    scene.environment = g.renderer.envMap; scene.environmentIntensity = 0.35;
    this.sky = new Sky(scene, { zenith: 0x9aa2ac, horizon: 0xc8ccd2, stars: 0, sunDir: [-0.4, 0.15, -0.6], sunColor: 0xb0b4b8, sunSize: 0.9999 });
    this.hemi = new THREE.HemisphereLight(0xd8dee8, 0x8a8e94, 1.15); scene.add(this.hemi);
    const key = new THREE.DirectionalLight(0xdfe4ec, 0.55); const sh = settings.data.graphics.shadows;
    key.castShadow = sh !== 'off'; const size = { medium: 1024, high: 2048, ultra: 4096 }[sh] || 1024;
    key.shadow.mapSize.set(size, size); Object.assign(key.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 1, far: 320 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.04;
    scene.add(key); scene.add(key.target); g.sun = key; g.sunOffset = V(-60, 90, -50); this.key = key;
    g.renderer.renderer.toneMappingExposure = 1.05;
    g.effects.setSmokeLight(0.9);
    this.snow = new Weather(scene, 'snow', 1.3); this.snow.wind.set(4, 0, 1.5); this.snow.mat.size = 0.11;
    this.drift = new Weather(scene, 'snow', 0.5); this.drift.mat.opacity = 0.45; this.drift.mat.size = 0.2; this.drift.wind.set(9, 0, 3);   // ground blizzard
  }

  // ---------------- the ground ----------------
  terrain() {
    const scene = this.game.renderer.scene, M = this.M;
    const grid = (x0, x1, z0, z1, step, sink = 0) => {
      const nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step);
      const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz).rotateX(-Math.PI / 2); geo.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
      const p = geo.attributes.position, uv = geo.attributes.uv;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); let y = terrainH(x, z); if (sink && x > -160 && x < 260 && z > -500 && z < 290) y -= sink; p.setY(i, y); uv.setXY(i, x / 7, z / 7); }
      geo.computeVertexNormals();
      // steep faces show rock through the snow; wind-scoured crests are a little greyer
      const n = geo.attributes.normal; const col = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) { const ny = n.getY(i); const rock = 1 - smooth(0.55, 0.78, ny); const v = fbm(p.getX(i) / 9, p.getZ(i) / 9); const k = 1 - rock * (0.55 + v * 0.2); col[i * 3] = k * 0.98; col[i * 3 + 1] = k * 0.98; col[i * 3 + 2] = k; }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const m = new THREE.Mesh(geo, M.snow); m.receiveShadow = true; m.userData.area = 'mtn'; scene.add(m); return m;
    };
    grid(-160, 260, -500, 290, 2);                // the play area (on the height grid's own 2 m points)
    grid(-1500, 1500, -1500, 1300, 30, 2.5);      // the far country (sunk under the near grid)
    // rock outcrops on the east face and in the bowl walls
    const rocks = [];
    for (let i = 0; i < 160; i++) {
      const z = -330 + rnd() * 520; const x = ridgeX(z) + eastLip(z) + 4 + rnd() * 70;
      const r = 1.5 + rnd() * 4; const y = lowUnder(x, z, r * 0.9) + r * 0.15; const gg = new THREE.IcosahedronGeometry(r, 1); const p = gg.attributes.position;
      for (let k = 0; k < p.count; k++) { const s = 0.7 + hash(Math.round(p.getX(k) * 97 + p.getY(k) * 13), Math.round(p.getZ(k) * 71) + i) * 0.6; p.setXYZ(k, p.getX(k) * s, p.getY(k) * s * 0.8, p.getZ(k) * s * 0.7); }
      gg.translate(x, y, z); rocks.push(gg.toNonIndexed());
    }
    for (let i = 0; i < 60; i++) { const z = -470 + rnd() * 110; const side = rnd() < 0.5 ? -1 : 1; const x = 22 + side * (45 + rnd() * 50); const r = 1.2 + rnd() * 3; const y = lowUnder(x, z, r * 0.9) + r * 0.1; const gg = new THREE.IcosahedronGeometry(r, 1); gg.translate(x, y, z); rocks.push(gg.toNonIndexed()); }
    const rm = mergeTo(rocks.map((r) => { r.computeVertexNormals(); return r; }), M.rock, scene, { area: 'mtn' });
    // the river on the gorge floor: dark water between ice shelves
    const riv = []; for (let z = 300; z > -900; z -= 10) { const a = V(gorgeX(z) + 3, gorgeY(z) - 0.3, z), b = V(gorgeX(z - 10) + 3, gorgeY(z - 10) - 0.3, z - 10); const gg = new THREE.PlaneGeometry(9, 10.2).rotateX(-Math.PI / 2); gg.rotateY(-Math.atan2(b.x - a.x, b.z - a.z)); gg.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); riv.push(gg); }
    mergeTo(riv, new THREE.MeshStandardMaterial({ color: 0x1a2228, roughness: 0.15, metalness: 0.3 }), scene, { area: 'mtn', cast: false });
  }

  vegetation() {
    const g = this.game, scene = g.renderer.scene, w = g.world;
    // snow-loaded pines: a trunk and five tiers, the top of each tier white
    const tiers = []; for (let i = 0; i < 5; i++) { const c = new THREE.ConeGeometry(1.9 - i * 0.34, 2.3, 7, 1); c.translate(0, 2.0 + i * 1.25, 0); tiers.push(c.toNonIndexed()); }
    const crown = mergeGeometries(tiers); const cp = crown.attributes.position; const cc = new Float32Array(cp.count * 3);
    crown.computeVertexNormals(); const cn = crown.attributes.normal;
    for (let i = 0; i < cp.count; i++) { const k = Math.sin(i * 12.9898) * 0.16; cp.setX(i, cp.getX(i) * (1 + k)); cp.setZ(i, cp.getZ(i) * (1 - k)); const up = cn.getY(i) > 0.35 ? 1 : 0; const c = up ? [0.92, 0.94, 0.97] : [0.2, 0.27, 0.2]; cc.set(c, i * 3); }
    crown.setAttribute('color', new THREE.BufferAttribute(cc, 3)); crown.computeVertexNormals();
    const trunk = new THREE.CylinderGeometry(0.14, 0.22, 2.4, 6); trunk.translate(0, 1.2, 0);
    const pts = [];
    const tryTree = (x, z, collide) => { const y = lowUnder(x, z, 0.35) + 0.05; const d = x - ridgeX(z); if (z < -240 && z > -365 && x > -75 && x < 75) return; if (Math.abs(z - roadZ(x)) < 9 && x < gorgeX(z)) return; if (x < -40 && z < -95 && z > -335 && ROAD && roadNear(x, z)[0] < 9) return; if (Math.abs(x - evacX(z)) < 9) return; if (d > -5 && d < eastLip(z) + 2 && z < 200) return; pts.push({ x, y, z, s: 0.75 + rnd() * 0.7, collide }); };
    for (let i = 0; i < 1400; i++) { const z = -330 + rnd() * 600; const x = ridgeX(z) - 10 - rnd() * 170; if (fbm(x / 40, z / 40) < 0.42) continue; tryTree(x, z, x > -150 && z > -300); }
    for (let i = 0; i < 400; i++) { const x = -150 + rnd() * 260; const z = 205 + rnd() * 90; tryTree(x, z, z < 285); }
    for (let i = 0; i < 500; i++) { const z = -700 + rnd() * 1000; const x = gorgeX(z) + 18 + rnd() * 160; if (fbm(x / 50, z / 50) < 0.4) continue; tryTree(x, z, false); }
    const crownMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }); const trunkMat = pbr('wood', { color: 0x4a3c30, key: 'gr_trunk' });
    const ti = new THREE.InstancedMesh(trunk, trunkMat, pts.length), ci = new THREE.InstancedMesh(crown, crownMat, pts.length); const d = new THREE.Object3D();
    pts.forEach((p, i) => { d.position.set(p.x, p.y - 0.2, p.z); d.rotation.set(0, rnd() * 6.28, 0); d.scale.set(p.s, p.s * (0.9 + rnd() * 0.35), p.s); d.updateMatrix(); ti.setMatrixAt(i, d.matrix); ci.setMatrixAt(i, d.matrix); if (p.collide) w.addBoxCentered(V(p.x, p.y + 2, p.z), V(0.4 * p.s, 4, 0.4 * p.s), { surface: 'wood', walkable: false, cover: true }); });
    ti.castShadow = ci.castShadow = true; ti.receiveShadow = ci.receiveShadow = true; ti.userData.area = ci.userData.area = 'mtn'; scene.add(ti, ci);
    // boulders along the ridge (cover on the approach), half buried in snow
    const bl = []; const bpts = [];
    for (let i = 0; i < 90; i++) { const z = -230 + rnd() * 420; const d = -26 + rnd() * 30; const x = ridgeX(z) + d; if (Math.abs(d + 2) < 3.5) continue; const r = 0.6 + rnd() * 1.4; bpts.push([x, z, r]); }
    for (const [x, z, r] of [[GR.overlook.x - 3, GR.overlook.z + 2, 2.2], [GR.overlook.x + 2.5, GR.overlook.z + 3, 1.7], [GR.overlook.x - 6.5, GR.overlook.z + 4, 1.4], [GR.knoll.x + 4, GR.knoll.z - 3, 1.6], [GR.knoll.x - 5, GR.knoll.z + 1, 1.3], [GR.knoll.x - 1, GR.knoll.z + 6, 1.2]]) bpts.push([x, z, r]);
    for (const [x, z, r] of bpts) { const y = lowUnder(x, z, r * 0.9) - r * 0.03; const gg = new THREE.IcosahedronGeometry(r, 1); const p = gg.attributes.position; for (let k = 0; k < p.count; k++) { const s = 0.75 + hash(Math.round(p.getX(k) * 97 + p.getY(k) * 13), Math.round(p.getZ(k) * 71) + x) * 0.5; p.setXYZ(k, p.getX(k) * s, p.getY(k) * s * 0.75, p.getZ(k) * s); } gg.translate(x, y + r * 0.15, z); bl.push(gg.toNonIndexed()); if (r > 0.7) w.addBoxCentered(V(x, y + r * 0.45, z), V(r * 1.5, r * 1.1, r * 1.5), { surface: 'concrete', cover: true }); }
    mergeTo(bl.map((b) => { b.computeVertexNormals(); return b; }), this.M.rockDark, scene, { area: 'mtn' });
    const caps = [];
    for (const b of bl) { const p = b.attributes.position; const out = []; const A = V(0, 0, 0), B = V(0, 0, 0), Cc = V(0, 0, 0), n = V(0, 0, 0);
      for (let t = 0; t < p.count; t += 3) { A.fromBufferAttribute(p, t); B.fromBufferAttribute(p, t + 1); Cc.fromBufferAttribute(p, t + 2); n.subVectors(Cc, B).cross(V(0, 0, 0).subVectors(A, B)).normalize(); if (n.y < 0.5) continue; for (const q of [A, B, Cc]) out.push(q.x + n.x * 0.04, q.y + n.y * 0.04 + 0.01, q.z + n.z * 0.04); }
      if (out.length) { const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); const uv = []; for (let k = 0; k < out.length; k += 3) uv.push(out[k] / 2, out[k + 2] / 2); gg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); gg.computeVertexNormals(); caps.push(gg); } }
    mergeTo(caps, this.M.snowPlain, scene, { area: 'mtn' });
  }

  roads() {
    const g = this.game, scene = g.renderer.scene, M = this.M, props = g.props;
    const ribbon = (pts, wdt, mat, lift = 0.06) => {
      const pos = [], uv = [], idx = []; let s = 0;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; const tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1; const nx = -tz / l, nz = tx / l;
        if (i) s += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
        for (const k of [-1, 1]) { const x = pts[i].x + nx * k * wdt / 2, z = pts[i].z + nz * k * wdt / 2; pos.push(x, (pts[i].y ?? terrainH(x, z)) + lift, z); uv.push((k + 1) / 2 * wdt / 4, s / 4); }
      }
      for (let i = 0; i < pts.length - 1; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.userData.area = 'mtn'; scene.add(m); return m;
    };
    // snowy asphalt: tyre ruts darker
    const roadMat = new THREE.MeshStandardMaterial({ map: canvasTex('gr_road', 128, 256, (g2, W, H) => { g2.fillStyle = '#d8dce0'; g2.fillRect(0, 0, W, H); for (const x of [0.28, 0.72]) { const gr = g2.createLinearGradient(W * x - 14, 0, W * x + 14, 0); gr.addColorStop(0, 'rgba(90,94,100,0)'); gr.addColorStop(0.5, 'rgba(90,94,100,0.65)'); gr.addColorStop(1, 'rgba(90,94,100,0)'); g2.fillStyle = gr; g2.fillRect(W * x - 14, 0, 28, H); } for (let i = 0; i < 1500; i++) { g2.fillStyle = `rgba(255,255,255,${rnd() * 0.3})`; g2.fillRect(rnd() * W, rnd() * H, 2, 2); } }), roughness: 0.8 });
    const vr = []; for (let x = -520; x <= gorgeX(250) - 6; x += 6) { const z = roadZ(x); vr.push({ x, z }); }
    this.valleyRoad = vr; ribbon(vr, 6.5, roadMat);
    const er = []; for (let z = 330; z >= -900; z -= 8) er.push({ x: evacX(z), z, y: gorgeY(z) + 0.4 });
    this.evacRoad = er; ribbon(er, 7, roadMat, 0.05);
    ribbon(ROAD.map((p) => ({ x: p.x, z: p.z, y: p.y })), 5.5, roadMat, 0.08);
    // guard rail on the valley road's drop side, posts with snow poles (orange tips) along the ridge path start
    const rails = []; for (let x = -200; x < 60; x += 4) { const z = roadZ(x) + 4.2; const y = terrainH(x, z); rails.push(new THREE.BoxGeometry(0.1, 0.9, 0.1).translate(x, y + 0.45, z)); const z2 = roadZ(x + 4) + 4.2; const l = Math.hypot(4, z2 - z); const b = new THREE.BoxGeometry(l, 0.3, 0.04); b.rotateY(-Math.atan2(z2 - z, 4)); b.translate(x + 2, (y + terrainH(x + 4, z2)) / 2 + 0.72, (z + z2) / 2); rails.push(b); }
    mergeTo(rails, M.galv, scene, { area: 'mtn' });
    // the junction sign: evacuation route down the gorge
    props.sign(48, roadZ(48) - 4.6, '피난 경로', { sub: '← 국도 31호선 · 남쪽', rotY: 0, bg: '#1d5a2a', w: 2.2, h: 1.0, height: 1.7 });
    props.sign(-40, roadZ(-40) - 4.8, '가령산 무선중계소', { sub: '군사시설 · 관계자 외 출입금지', rotY: 0, bg: '#2a3a2a', w: 2.0, h: 0.9, height: 1.5 });
    // abandoned cars on the evacuation road (seen from the exit ledge) and the trickle of headlights still on it
    const lights = []; this.evacCars = [];
    const hl = canvasTex('gr_hl', 32, 32, (g2, W, H) => { const gr = g2.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,240,200,0.6)'); gr.addColorStop(1, 'rgba(255,240,200,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, W, H); });
    const mkCar = (red) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: hl, color: red ? 0xff3010 : 0xffe8c0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); sp.scale.set(red ? 1.2 : 2.2, red ? 1.2 : 2.2, 1); sp.userData.area = 'mtn'; sp.userData.dynamic = true; sp.visible = false; scene.add(sp); return sp; };
    for (let i = 0; i < 46; i++) this.evacCars.push({ s: i * 24 + rnd() * 10, a: mkCar(false), b: mkCar(true), v: 3 + rnd() * 2 });
    void lights;
  }

  ridge() {
    const g = this.game, scene = g.renderer.scene, M = this.M, props = g.props, w = g.world;
    // the power line to the relay: concrete poles along the west shoulder of the path, every ~36 m; one is down
    this.poles = []; const tops = [];
    for (let z = 200; z > -250; z -= 36) {
      const x = ridgeX(z) - 4.5; const y = lowUnder(x, z, 0.2) - 0.05; const down = z < 30 && z > -12;
      if (down) { const bx = x + 8.3, bz = z - 4.5; const a = V(x, y + 0.12, z), b = V(bx, terrainH(bx, bz) + 0.14, bz); const d = b.clone().sub(a); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, d.length(), 8), M.conc); pole.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize()); pole.position.copy(a).addScaledVector(d, 0.5); pole.castShadow = true; pole.userData.area = 'mtn'; scene.add(pole); tops.push(null); continue; }
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 10, 8), M.conc); pole.position.set(x, y + 5, z); pole.castShadow = true; pole.userData.area = 'mtn'; scene.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 0.12), M.steel); arm.position.set(x, y + 9.4, z); scene.add(arm);
      for (const s of [-0.7, 0.7]) { const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.22, 8), M.white); ins.position.set(x + s, y + 9.6, z); scene.add(ins); }
      w.addBoxCentered(V(x, y + 5, z), V(0.35, 10, 0.35), { surface: 'concrete', walkable: false, cover: false });
      tops.push(V(x, y + 9.6, z)); this.poles.push(V(x, y, z));
    }
    for (let i = 0; i < tops.length - 1; i++) if (tops[i] && tops[i + 1]) for (const s of [-0.7, 0.7]) props.wire(tops[i].clone().add(V(s, 0, 0)), tops[i + 1].clone().add(V(s, 0, 0)), 1.6);
    // snow poles (orange tips) along the path — missing on the stretch the wind scoured
    const stakes = [], tips = [];
    for (let z = 196; z > -248; z -= 18) { if (z < 60 && z > -80) continue; const x = ridgeX(z) + 2.6; const y = terrainH(x, z); stakes.push(new THREE.CylinderGeometry(0.025, 0.025, 1.6, 5).translate(x, y + 0.8, z)); tips.push(new THREE.CylinderGeometry(0.03, 0.03, 0.35, 5).translate(x, y + 1.775, z)); }
    mergeTo(stakes, M.white, scene, { area: 'mtn', cast: false }); mergeTo(tips, new THREE.MeshStandardMaterial({ color: 0xe06010, roughness: 0.5 }), scene, { area: 'mtn', cast: false });
    // the knoll: a collapsed trench and a concrete fighting position from the old line, filled with snow
    const K = GR.knoll; const ky = terrainH(K.x, K.z);
    const bunker = []; bunker.push(boxM(4.2, 1.2, 0.5).translate(K.x - 1.5, ky + 0.3, K.z + 3.6)); bunker.push(boxM(0.5, 1.2, 2.75).translate(K.x - 3.4, ky + 0.3, K.z + 1.975)); bunker.push(boxM(4.6, 0.35, 3.75).translate(K.x - 1.5, ky + 1.0, K.z + 2.075));
    mergeTo(bunker, M.concDark, scene, { area: 'mtn' });
    w.addBox(V(K.x - 3.6, ky - 0.3, K.z + 3.35), V(K.x + 0.6, ky + 0.9, K.z + 3.85), { surface: 'concrete', cover: true });
    w.addBox(V(K.x - 3.65, ky - 0.3, K.z + 0.6), V(K.x - 3.15, ky + 0.9, K.z + 3.8), { surface: 'concrete', cover: true });
    props.sign(K.x + 5, K.z + 7, '지뢰', { sub: '미확인 지뢰지대 · 진입 금지', rotY: Math.PI * 0.1, bg: '#c81e14', w: 1.2, h: 0.75, height: 0.9 });
    // the overlook: the boulders at the end of the ridge where the summit comes out of the cloud
    // the truck in the ditch: the squad's K-511 (stuck, nose down)
    const T = GR.truck; const tr = buildTruck({ model: true }); tr.position.set(T.x, T.y - 0.35, T.z); tr.rotation.set(0.05, Math.PI / 2 + 0.12, -0.09); tr.userData.dynamic = true; tr.userData.area = 'mtn'; scene.add(tr); this.truckObj = tr;
    w.addBox(V(T.x - 4.5, T.y - 1, T.z - 1.3), V(T.x + 4.5, T.y + 2.6, T.z + 1.3), { surface: 'metal', walkable: false, cover: true });
    // snow banked against the wheels
    const banks = []; for (const dx of [-3, -1.2, 2.6]) { const gg = new THREE.SphereGeometry(1.1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); gg.scale(1.2, 0.6, 0.9); gg.translate(T.x + dx, T.y - 0.1, T.z - 1.35); banks.push(gg); }
    this.snowBank = mergeTo(banks, M.snowPlain, scene, { area: 'mtn' }); this.snowBank.userData.dynamic = true;
    this.wheelDig = [V(T.x - 2.4, T.y, T.z - 1.9), V(T.x + 2.4, T.y, T.z - 1.9)];
    this.radioAt = V(T.x + 2.8, T.y + 1.6, T.z + 1.4);
  }

  // ---------------- the relay compound ----------------
  compound() {
    const g = this.game, scene = g.renderer.scene, M = this.M, props = g.props, w = g.world, C = GR.C, Y = GR.SUMMIT;
    // fence with the west gate (truck gate), the south maintenance gate (chained), a cut in the wire beside it, the north gate
    const SG = GR.southGate, BR = GR.breach, NG = GR.northGate, GT = GR.gate;
    props.fence(C.x0, C.z1, SG.x0, C.z1); props.fence(SG.x1, C.z1, BR.x0, C.z1); props.fence(BR.x1, C.z1, C.x1, C.z1);
    props.fence(C.x0, C.z0, NG.x0, C.z0); props.fence(NG.x1, C.z0, C.x1, C.z0);
    props.fence(C.x1, C.z0, C.x1, C.z1);
    props.fence(C.x0, C.z0, C.x0, GT.z0); props.fence(C.x0, GT.z1, C.x0, C.z1);
    // the south gate: chained shut; a pedestrian gate leaf in the north fence; the truck gate swung open (the enemy came in that way)
    const leaf = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0); const m = new THREE.Mesh(new THREE.PlaneGeometry(l, 2.2), props._fenceMat); m.position.set((x0 + x1) / 2, Y + 1.1, (z0 + z1) / 2); m.rotation.y = -Math.atan2(z1 - z0, x1 - x0); scene.add(m); const fr = new THREE.Mesh(new THREE.BoxGeometry(l, 0.06, 0.06), M.galv); fr.position.copy(m.position).setY(Y + 2.2); fr.rotation.y = m.rotation.y; scene.add(fr); return m; };
    leaf(SG.x0, C.z1, SG.x1, C.z1); this.southGateC = w.addBox(V(SG.x0, Y - 1, C.z1 - 0.1), V(SG.x1, Y + 3, C.z1 + 0.1), { walkable: false, cover: false }); this.southGateC.passBullets = true;
    const ng = leaf(NG.x0, C.z0, NG.x1, C.z0); ng.userData.dynamic = true; this.northLeaf = ng; this.northGateC = w.addBox(V(NG.x0, Y - 1, C.z0 - 0.1), V(NG.x1, Y + 3, C.z0 + 0.1), { walkable: false, cover: false }); this.northGateC.passBullets = true;
    leaf(GT.x - 0.2, GT.z0, GT.x - 4.4, GT.z0 - 2.4); leaf(GT.x - 0.2, GT.z1, GT.x - 4.4, GT.z1 + 2.4);
    // the cut wire at the breach: two flaps bent out
    for (const [a, b] of [[BR.x0, BR.x0 + 1.4], [BR.x1 - 1.4, BR.x1]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(b - a, 1.8), props._fenceMat); m.position.set((a + b) / 2, Y + 0.6, C.z1 + 0.5); m.rotation.set(-0.9, 0, 0); scene.add(m); }
    props.sign(-70, -287, '가령산 무선중계소', { sub: '제7보병사단 정보통신대대 · 관계자 외 출입금지', rotY: -Math.PI / 2, bg: '#26402a', w: 2.6, h: 1.1, height: 1.7 });
    // guard booth at the gate
    const bo = props.box(V(2.4, 2.6, 2.4), V(-55, Y + 1.3, -286.5), M.panel, { surface: 'metal' }); void bo;
    props.box(V(2.8, 0.15, 2.8), V(-55, Y + 2.68, -286.5), M.snowPlain, { collide: false });
    const bw = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), M.window); bw.position.set(-55, Y + 1.7, -285.28); scene.add(bw);
    // the MG nest the enemy dug at the gate, facing down the access road
    const N = GR.mgNest; props.sandbagWall(N.x - 1.6, N.z, 2.6, 3, 1, Y); props.sandbagWall(N.x - 0.3, N.z - 1.6, 2.4, 3, 0, Y); props.sandbagWall(N.x - 0.3, N.z + 1.6, 2.4, 3, 0, Y);
    // enemy positions: sandbags at the south fence (they expected us from the trail too) and by the shelter
    props.sandbagWall(-6, -258, 3.2, 3, 0, Y); props.sandbagWall(12, -262, 3, 3, 0, Y); props.sandbagWall(-30, -305, 3, 3, 1, Y);
    // ---- the equipment shelter: rack room (west), battery room (NE), office (SE); door in the south wall ----
    const S = GR.shelter, h = S.h; const wallT = 0.3;
    const wall = (x0, z0, x1, z1, hh = h, y0 = Y) => { const m = new THREE.Mesh(boxM(x1 - x0, hh, z1 - z0, 2, 2), M.conc); m.position.set((x0 + x1) / 2, y0 + hh / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; scene.add(m); w.addBox(V(x0, y0, z0), V(x1, y0 + hh, z1), { walkable: false, surface: 'concrete' }); };
    const dx = GR.shelterDoor.x;
    wall(S.x0, S.z0, S.x1, S.z0 + wallT); wall(S.x0, S.z0, S.x0 + wallT, S.z1); wall(S.x1 - wallT, S.z0, S.x1, S.z1);
    wall(S.x0, S.z1 - wallT, dx - 0.6, S.z1); wall(dx + 0.6, S.z1 - wallT, S.x1, S.z1); wall(dx - 0.6, S.z1 - wallT, dx + 0.6, S.z1, 1.1, Y + h - 1.1);
    // partition: rack room | battery + office (door gaps), battery | office
    const px = -14; wall(px, S.z0, px + 0.2, -324.4); wall(px, -323.2, px + 0.2, -318.6); wall(px, -317.4, px + 0.2, S.z1);
    wall(px, -320.1, -11.4, -319.9); wall(-10.2, -320.1, S.x1, -319.9);
    // roof + snow slab, floor
    const roof = new THREE.Mesh(boxM(S.x1 - S.x0 + 0.6, 0.3, S.z1 - S.z0 + 0.6), M.concDark); roof.position.set((S.x0 + S.x1) / 2, Y + h + 0.15, (S.z0 + S.z1) / 2); scene.add(roof);
    w.addBox(V(S.x0 - 0.3, Y + h, S.z0 - 0.3), V(S.x1 + 0.3, Y + h + 0.3, S.z1 + 0.3), { walkable: true, surface: 'concrete' });
    const rs = new THREE.Mesh(boxM(S.x1 - S.x0 + 0.4, 0.35, S.z1 - S.z0 + 0.4), M.snowPlain); rs.position.set((S.x0 + S.x1) / 2, Y + h + 0.46, (S.z0 + S.z1) / 2); scene.add(rs);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(S.x1 - S.x0, S.z1 - S.z0).rotateX(-Math.PI / 2), M.floor); fl.position.set((S.x0 + S.x1) / 2, Y + 0.03, (S.z0 + S.z1) / 2); scene.add(fl);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(S.x1 - S.x0, S.z1 - S.z0).rotateX(Math.PI / 2), M.wall); ceil.position.set((S.x0 + S.x1) / 2, Y + h - 0.02, (S.z0 + S.z1) / 2); scene.add(ceil);
    w.indoorZones.push({ min: V(S.x0, Y - 1, S.z0), max: V(S.x1, Y + h, S.z1) });
    // the door leaf (open, swung in) and the steel door frame
    const dl = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 0.06), M.olive); dl.position.set(dx - 0.55 + 0.05, Y + 1.1, S.z1 - 0.6); dl.rotation.y = 1.25; scene.add(dl);
    // racks along the north wall of the rack room
    this.rackMeshes = [];
    for (let i = 0; i < 5; i++) { const x = S.x0 + 1.0 + i * 0.95; const r = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.1, 0.8), [M.olive, M.olive, M.olive, M.olive, M.rack, M.olive]); r.position.set(x, Y + 1.05, S.z0 + 0.9); scene.add(r); }
    w.addBox(V(S.x0 + 0.5, Y, S.z0 + 0.4), V(S.x0 + 5.6, Y + 2.1, S.z0 + 1.4), { walkable: false, surface: 'metal' });
    // the line of radio shelves along the west wall
    for (let i = 0; i < 3; i++) { const z = S.z0 + 3 + i * 1.6; props.box(V(0.7, 1.2, 1.3), V(S.x0 + 0.75, Y + 0.6, z), M.grey, { surface: 'metal' }); props.radioSet(S.x0 + 0.75, Y + 1.2, z, Math.PI / 2); }
    // Lee Seo-yeon's logger: a grey hard case on top of rack 1, patched in with a yellow cable, a label
    const lg = GR.logger; const case_ = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 0.45), new THREE.MeshStandardMaterial({ color: 0x4a4e52, roughness: 0.55 })); case_.position.set(lg.x + 1.4, Y + 2.24, lg.z + 0.2); scene.add(case_);
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.1), new THREE.MeshBasicMaterial({ map: signTexture('수집기 03 · 이서연', '3/21 설치', '#e8e4d0', '#202020') })); lab.position.set(lg.x + 1.4, Y + 2.24, lg.z + 0.43); scene.add(lab);
    this.loggerLed = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.01), M.amber.clone()); this.loggerLed.position.set(lg.x + 1.62, Y + 2.3, lg.z + 0.43); this.loggerLed.userData.dynamic = true; scene.add(this.loggerLed);
    const cab = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(lg.x + 1.6, Y + 2.2, lg.z + 0.4), V(lg.x + 1.9, Y + 1.8, lg.z + 0.5), V(lg.x + 2.0, Y + 1.5, lg.z + 0.45)]), 8, 0.012, 4), M.yellow); scene.add(cab);
    // the NMS terminal on a desk, its screen a canvas the mission writes into
    const T = GR.termPos; props.box(V(1.6, 0.76, 0.8), V(T.x, Y + 0.38, T.z - 0.6), M.grey, { surface: 'metal' });
    this.termCanvas = document.createElement('canvas'); this.termCanvas.width = 512; this.termCanvas.height = 320; this.termTex = new THREE.CanvasTexture(this.termCanvas); this.termTex.colorSpace = THREE.SRGBColorSpace;
    this.termMat = new THREE.MeshBasicMaterial({ map: this.termTex, toneMapped: false, color: 0x000000 });
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.39), this.termMat); scr.position.set(T.x, Y + 1.15, T.z - 0.78); scr.rotation.x = -0.12; scene.add(scr);
    const bez = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.46, 0.05), M.black); bez.position.set(T.x, Y + 1.15, T.z - 0.82); bez.rotation.x = -0.12; scene.add(bez);
    this.drawTerm('off');
    // battery room: battery strings on racks, the operator's corner
    for (let i = 0; i < 2; i++) props.box(V(4.2, 0.9, 0.6), V(-11, Y + 0.45, -326 + i * 1.5), M.olive, { surface: 'metal' });
    // office: bunk, a desk with a kettle, a duty board
    props.box(V(0.9, 0.5, 2.0), V(-8.9, Y + 0.25, -317), M.olive, { surface: 'metal' });
    props.box(V(1.2, 0.76, 0.6), V(-12.5, Y + 0.38, -314.2), M.wood, { surface: 'wood' });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8), new THREE.MeshStandardMaterial({ map: signTexture('근무 현황', '3/24 · 중계소장 하사 구민석 외 2', '#f0f0e8', '#1a1a1a') })); board.position.set(S.x1 - wallT - 0.015, Y + 1.6, -317); board.rotation.y = -Math.PI / 2; scene.add(board);
    // windows (lit when the power comes back)
    for (const x of [-22, -18]) { const wn = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.7), M.window); wn.position.set(x, Y + 2.1, S.z1 + 0.01); scene.add(wn); }
    // interior lights (anchors that switch with the power)
    for (const [x, z] of [[-20, -320], [-11, -323], [-11, -316.5]]) { const f = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.06, 0.2), M.lamp); f.position.set(x, Y + h - 0.06, z); scene.add(f); this.anchors.push({ pos: V(x, Y + h - 0.4, z), color: 0xfff0d8, power: 0, on: 5, dist: 8, area: 'mtn', power2: true }); }
    // the cable bridge from the shelter to the tower
    const cb = []; cb.push(new THREE.BoxGeometry(GR.tower.x - 3.5 - S.x1, 0.08, 0.6).translate((S.x1 + GR.tower.x - 3.5) / 2, Y + 2.6, -317));
    for (let x = S.x1 + 2; x < GR.tower.x - 3; x += 4) cb.push(new THREE.BoxGeometry(0.1, 2.6, 0.1).translate(x, Y + 1.3, -317));
    mergeTo(cb, M.galv, scene, { area: 'mtn' }); for (let x = S.x1 + 2; x < GR.tower.x - 3; x += 4) w.addBox(V(x - 0.08, Y, -317.08), V(x + 0.08, Y + 2.6, -316.92), { walkable: false, cover: false });
    // ---- the generator shed (open front), the genset, the fuel tank ----
    const Gn = GR.gen;
    wall(Gn.x0, Gn.z0, Gn.x1, Gn.z0 + 0.25, 3); wall(Gn.x0, Gn.z0, Gn.x0 + 0.25, Gn.z1, 3); wall(Gn.x1 - 0.25, Gn.z0, Gn.x1, Gn.z1, 3);
    const gr = new THREE.Mesh(boxM(Gn.x1 - Gn.x0 + 0.6, 0.15, Gn.z1 - Gn.z0 + 0.8), M.corr); gr.position.set((Gn.x0 + Gn.x1) / 2, Y + 3.07, (Gn.z0 + Gn.z1) / 2); scene.add(gr);
    const gs = new THREE.Mesh(boxM(Gn.x1 - Gn.x0 + 0.6, 0.3, Gn.z1 - Gn.z0 + 0.8), M.snowPlain); gs.position.set((Gn.x0 + Gn.x1) / 2, Y + 3.3, (Gn.z0 + Gn.z1) / 2); scene.add(gs);
    w.addBox(V(Gn.x0, Y + 3, Gn.z0), V(Gn.x1, Y + 3.2, Gn.z1), { walkable: true });
    const gen = new THREE.Group(); gen.position.set((Gn.x0 + Gn.x1) / 2, Y, Gn.z0 + 3); gen.userData.dynamic = true; scene.add(gen); this.genset = gen;
    const body = new THREE.Mesh(boxM(4.2, 1.6, 1.4), M.olive); body.position.y = 0.95; gen.add(body);
    const skid = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.15, 1.6), M.steel); skid.position.y = 0.08; gen.add(skid);
    const rad = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.4, 1.3), M.black); rad.position.set(-2.15, 0.95, 0); gen.add(rad);
    const exh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 8), M.steel); exh.position.set(1.4, 2.2, -0.4); gen.add(exh);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5), new THREE.MeshStandardMaterial({ map: signTexture('발전기 2호', '60kW · 경유', '#e8e4c8', '#202020') })); plate.position.set(0.2, 1.3, 0.71); gen.add(plate);
    w.addBox(V(Gn.x0 + 1.5, Y, Gn.z0 + 2.2), V(Gn.x1 - 1.5, Y + 1.8, Gn.z0 + 3.8), { walkable: false, surface: 'metal' });
    this.exhaustAt = V(gen.position.x + 1.4, Y + 3.5, gen.position.z - 0.4);
    props.box(V(0.6, 1.4, 0.35), V(GR.genPanel.x, Y + 0.95, GR.genPanel.z - 0.25), M.grey, { surface: 'metal' });
    this.genLed = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.02), M.red.clone()); this.genLed.position.set(GR.genPanel.x - 0.12, Y + 1.45, GR.genPanel.z - 0.06); this.genLed.userData.dynamic = true; scene.add(this.genLed);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 4, 16).rotateZ(Math.PI / 2), M.white); tank.position.set(-34, Y + 1.3, -324); scene.add(tank);
    for (const sx of [-1.4, 1.4]) props.box(V(0.3, 0.5, 1.4), V(-34 + sx, Y + 0.25, -324), M.steel, { surface: 'metal', collide: false });
    w.addBox(V(-36, Y, -325), V(-32, Y + 2.2, -323), { walkable: false, surface: 'metal' });
    const tl = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.4), new THREE.MeshStandardMaterial({ map: signTexture('경유', '화기 엄금', '#e8e4c8', '#a01010') })); tl.position.set(-34, Y + 1.3, -323.08); scene.add(tl);
    const valve = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.03, 6, 14), new THREE.MeshStandardMaterial({ color: 0x8a1a14, roughness: 0.5 })); valve.position.set(GR.fuelValve.x, Y + 0.9, GR.fuelValve.z); valve.userData.dynamic = true; scene.add(valve); this.fuelWheel = valve;
    const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 4.2, 6).rotateZ(Math.PI / 2), M.steel); fp.position.set(-38.4, Y + 0.6, -322.6); scene.add(fp);
    // ---- barracks (prefab), a snowed-in utility truck, fuel drums, cable reels ----
    const B = GR.barracks;
    const bwall = (x0, z0, x1, z1) => { const m = new THREE.Mesh(boxM(x1 - x0, 2.8, z1 - z0, 2, 2.8), M.panel); m.position.set((x0 + x1) / 2, Y + 1.4, (z0 + z1) / 2); m.castShadow = true; scene.add(m); w.addBox(V(x0, Y, z0), V(x1, Y + 2.8, z1), { walkable: false, surface: 'metal' }); };
    bwall(B.x0, B.z0, B.x1, B.z0 + 0.15); bwall(B.x0, B.z1 - 0.15, B.x1, B.z1); bwall(B.x1 - 0.15, B.z0, B.x1, B.z1); bwall(B.x0, B.z0, B.x0 + 0.15, -280.2); bwall(B.x0, -278.6, B.x0 + 0.15, B.z1);
    const br = new THREE.Mesh(boxM(B.x1 - B.x0 + 0.8, 0.2, B.z1 - B.z0 + 1), M.corr); br.position.set((B.x0 + B.x1) / 2, Y + 2.9, (B.z0 + B.z1) / 2); scene.add(br);
    const bs = new THREE.Mesh(boxM(B.x1 - B.x0 + 0.6, 0.3, B.z1 - B.z0 + 0.8), M.snowPlain); bs.position.set((B.x0 + B.x1) / 2, Y + 3.1, (B.z0 + B.z1) / 2); scene.add(bs);
    w.addBox(V(B.x0, Y + 2.8, B.z0), V(B.x1, Y + 3.0, B.z1), { walkable: true });
    w.indoorZones.push({ min: V(B.x0, Y - 1, B.z0), max: V(B.x1, Y + 2.8, B.z1) });
    for (const x of [27, 31, 35]) { const wn = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.8), M.window); wn.position.set(x, Y + 1.6, B.z1 + 0.01); scene.add(wn); }
    for (let i = 0; i < 4; i++) props.box(V(0.9, 0.5, 2.0), V(26 + i * 3, Y + 0.25, B.z0 + 1.3), M.olive, { surface: 'metal' });
    this.anchors.push({ pos: V(31, Y + 2.4, -279), color: 0xfff0d8, power: 0, on: 10, dist: 9, area: 'mtn', power2: true });
    const ut = buildTruck({ canopy: false, model: false }); ut.position.set(44, Y, -292); ut.rotation.y = 0.3; ut.scale.setScalar(0.85); scene.add(ut);
    w.addBox(V(41, Y, -294.5), V(47, Y + 2.4, -289.5), { walkable: false, surface: 'metal', cover: true });
    for (const [sw, sh, sd, sy, sz] of [[2.24, 0.18, 1.84, 2.59, 2.55], [2.2, 0.12, 1.05, 1.86, 3.9], [2.2, 0.22, 4.5, 1.42, -1.3]]) { const us = new THREE.Mesh(boxM(sw, sh, sd), M.snowPlain); us.position.set(0, sy, sz); ut.add(us); }
    for (const [x, z] of [[-42, -310], [-41, -309], [-43.2, -309.4], [8, -330], [9.1, -330.6]]) props.barrel(x, z, { color: 0x3d4a3a });
    for (const [x, z] of [[14, -326], [-2, -332]]) { const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.7, 16).rotateX(Math.PI / 2), M.wood); reel.position.set(x, Y + 0.8, z); scene.add(reel); w.addBox(V(x - 0.8, Y, z - 0.4), V(x + 0.8, Y + 1.6, z + 0.4), { walkable: false, cover: true }); }
    // helipad: a faint H under the snow
    const pad = new THREE.Mesh(new THREE.CircleGeometry(8, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: canvasTex('gr_pad', 256, 256, (g2, W, H) => { g2.fillStyle = '#d8dce0'; g2.fillRect(0, 0, W, H); g2.strokeStyle = 'rgba(160,140,90,0.55)'; g2.lineWidth = 10; g2.beginPath(); g2.arc(W / 2, H / 2, W * 0.42, 0, 6.3); g2.stroke(); g2.fillStyle = 'rgba(150,140,110,0.45)'; g2.fillRect(W * 0.34, H * 0.28, 20, H * 0.44); g2.fillRect(W * 0.66 - 20, H * 0.28, 20, H * 0.44); g2.fillRect(W * 0.34, H * 0.47, W * 0.32, 16); }), roughness: 0.9 }));
    pad.position.set(GR.pad.x, Y + 0.05, GR.pad.z); scene.add(pad);
    // floodlights on poles at the corners (dark until the generator runs)
    this.floods = [];
    for (const [x, z] of [[-58, -255], [58, -255], [-58, -345], [58, -345], [-30, -296]]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 8, 8), M.galv); pole.position.set(x, Y + 4, z); scene.add(pole);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.4, 0.3), M.steel); head.position.set(x, Y + 8, z); scene.add(head);
      const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.3).rotateX(Math.PI / 2), M.lamp); lens.position.set(x, Y + 7.78, z); scene.add(lens);
      w.addBox(V(x - 0.13, Y, z - 0.13), V(x + 0.13, Y + 8, z + 0.13), { walkable: false, cover: false });
      this.anchors.push({ pos: V(x * 0.9, Y + 7, z + (z > -300 ? -3 : 3)), color: 0xfff0d0, power: 0, on: 70, dist: 34, area: 'mtn', power2: true });
      this.floods.push(this.glow(V(x, Y + 7.7, z), 0xfff0d0, 4));
    }
    for (const f of this.floods) this.hide(f);
    // snow drifted against the south faces
    const drifts = []; for (const [x, z, l] of [[-17, -312.2, 16], [31, -274.4, 14], [-44, -314, 8], [-20, -256, 18], [30, -258, 22]]) { const gg = new THREE.CylinderGeometry(0.8, 0.8, l, 10, 1, false, 0, Math.PI); gg.rotateZ(Math.PI / 2); gg.rotateX(Math.PI / 2); gg.scale(1, 0.7, 1); gg.translate(x, Y, z); drifts.push(gg); }
    mergeTo(drifts, M.snowPlain, scene, { area: 'mtn' });
  }
  glow(pos, color, size) {
    if (!this._glowTex) this._glowTex = canvasTex('gr_glow', 64, 64, (g2, W, H) => { const gr = g2.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, W, H); });
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._glowTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.7 }));
    sp.position.copy(pos); sp.scale.set(size, size, 1); sp.userData.area = this.areaOf(pos.x, pos.z); sp.userData.dynamic = true; this.game.renderer.scene.add(sp); return sp;
  }
  // the NMS terminal: off / boot / the log page
  drawTerm(mode) {
    const c = this.termCanvas, g = c.getContext('2d'), W = c.width, H = c.height;
    this.termMat.color.setHex(mode === 'off' ? 0x000000 : 0xffffff);
    g.fillStyle = '#04100a'; g.fillRect(0, 0, W, H);
    if (mode === 'off') { this.termTex.needsUpdate = true; return; }
    g.fillStyle = '#7dff9a'; g.font = 'bold 18px monospace'; g.fillText('가령 중계소 NMS  ·  운용 기록', 14, 28);
    g.fillStyle = '#3a8a4a'; g.fillRect(14, 36, W - 28, 2);
    const L = mode === 'boot' ? [['시스템 기동 중…', '#7dff9a']] : [
      ['03-24 13:58  정상 운용  송수신 1,214건', '#7dff9a'], ['03-24 14:07  주전원 차단 (외부)', '#ffd060'], ['03-24 14:09  발전기 2호 정지', '#ffd060'],
      ['03-24 14:09  축전지 잔량 0% · 전 장비 정지', '#ff7060'], ['            ── 기록 없음 ──', '#5a7a60'], ['03-24 16:51  발전기 2호 기동', '#7dff9a'], ['03-24 16:52  장비 재기동 · 링크 대기', '#7dff9a'],
      ['14:09 ~ 16:51 송수신 0건', '#ffffff']];
    g.font = '17px monospace'; L.forEach(([t, col], i) => { g.fillStyle = col; g.fillText(t, 14, 66 + i * 30); });
    this.termTex.needsUpdate = true;
  }

  // ---------------- the 42 m lattice tower ----------------
  tower() {
    const g = this.game, scene = g.renderer.scene, M = this.M, w = g.world, T = GR.tower, Y = GR.SUMMIT, H = GR.towerH;
    const grp = new THREE.Group(); grp.position.set(T.x, Y, T.z); grp.userData.dynamic = true; scene.add(grp); this.towerGrp = grp;
    const hw = (y) => 3.4 - (y / H) * 2.6;   // half width at height y
    const geos = [], red = [];
    const bar = (a, b, r = 0.07, list = geos) => { const d = b.clone().sub(a); const L = d.length(); const gg = new THREE.CylinderGeometry(r, r, L, 5); gg.translate(0, L / 2, 0); const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()); gg.applyQuaternion(q); gg.translate(a.x, a.y, a.z); list.push(gg); };
    const C4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (const [sx, sz] of C4) bar(V(sx * hw(0), 0, sz * hw(0)), V(sx * hw(H), H, sz * hw(H)), 0.12);
    for (let y = 0; y < H; y += 4) {
      const y2 = Math.min(H, y + 4);
      for (let i = 0; i < 4; i++) { const [ax, az] = C4[i], [bx, bz] = C4[(i + 1) % 4]; bar(V(ax * hw(y2), y2, az * hw(y2)), V(bx * hw(y2), y2, bz * hw(y2)), 0.05); bar(V(ax * hw(y), y, az * hw(y)), V(bx * hw(y2), y2, bz * hw(y2)), 0.04); bar(V(bx * hw(y), y, bz * hw(y)), V(ax * hw(y2), y2, az * hw(y2)), 0.04); }
    }
    // the cage ladder up the south face to the first platform, then on to the top
    const L = GR.ladder; const lx = (L.x0 + L.x1) / 2 - T.x, lz = (L.z0 + L.z1) / 2 - T.z;
    for (const s of [-0.35, 0.35]) bar(V(lx + s, 0, lz), V(lx + s, H - 2, lz - (H - 2) * 0.0), 0.025);
    for (let y = 0.3; y < GR.plat2; y += 0.3) bar(V(lx - 0.35, y, lz), V(lx + 0.35, y, lz), 0.015);
    for (let y = 2.4; y < GR.plat1; y += 1.2) { const ring = new THREE.TorusGeometry(0.45, 0.02, 4, 12, Math.PI); ring.rotateX(Math.PI / 2); ring.translate(lx, y, lz + 0.05); geos.push(ring); }
    mergeTo(geos, M.galv, grp);
    // platforms with railings at 12 m and 30 m
    for (const py of [GR.plat1, GR.plat2]) {
      const r = hw(py) + 1.1; const pl = new THREE.Mesh(new THREE.BoxGeometry(r * 2, 0.08, r * 2), new THREE.MeshStandardMaterial({ map: canvasTex('gr_grate', 64, 64, (g2, W, Hh) => { g2.fillStyle = '#3a3c3c'; g2.fillRect(0, 0, W, Hh); g2.fillStyle = '#111'; for (let y = 2; y < Hh; y += 8) for (let x = 2; x < W; x += 8) g2.fillRect(x, y, 5, 5); }), roughness: 0.6, metalness: 0.6 })); pl.position.y = py; grp.add(pl);
      const rail = []; for (const [sx, sz] of C4) { bar(V(sx * r, py, sz * r), V(sx * r, py + 1.1, sz * r), 0.03, rail); } for (let i = 0; i < 4; i++) { const [ax, az] = C4[i], [bx, bz] = C4[(i + 1) % 4]; for (const yy of [0.55, 1.1]) bar(V(ax * r, py + yy, az * r), V(bx * r, py + yy, bz * r), 0.025, rail); }
      mergeTo(rail, M.yellow, grp, { cast: false });
      // platform collider + railing colliders (gap over the ladder hatch)
      if (py === GR.plat1) {   // a hatch over the ladder
        const Lh = GR.ladder; const hx0 = Lh.x0 - 0.25, hx1 = Lh.x1 + 0.25, hz0 = Lh.z0 - 0.05;
        w.addBox(V(T.x - r, Y + py - 0.1, T.z - r), V(T.x + r, Y + py, hz0), { walkable: true, surface: 'metal' });
        w.addBox(V(T.x - r, Y + py - 0.1, hz0), V(hx0, Y + py, T.z + r), { walkable: true, surface: 'metal' });
        w.addBox(V(hx1, Y + py - 0.1, hz0), V(T.x + r, Y + py, T.z + r), { walkable: true, surface: 'metal' });
      } else w.addBox(V(T.x - r, Y + py - 0.1, T.z - r), V(T.x + r, Y + py, T.z + r), { walkable: true, surface: 'metal' });
      w.addBox(V(T.x - r - 0.1, Y + py, T.z + r - 0.05), V(T.x + r + 0.1, Y + py + 1.1, T.z + r + 0.1), { walkable: false, cover: false }).passBullets = true;
      w.addBox(V(T.x - r - 0.1, Y + py, T.z - r - 0.1), V(T.x + r + 0.1, Y + py + 1.1, T.z - r + 0.05), { walkable: false, cover: false }).passBullets = true;
      w.addBox(V(T.x - r - 0.1, Y + py, T.z - r), V(T.x - r + 0.05, Y + py + 1.1, T.z + r), { walkable: false, cover: false }).passBullets = true;
      w.addBox(V(T.x + r - 0.05, Y + py, T.z - r), V(T.x + r + 0.1, Y + py + 1.1, T.z + r), { walkable: false, cover: false }).passBullets = true;
    }
    // the ladder hatch: the ladder volume pierces the platforms (a hole is not modelled: the ladder lifts you through)
    w.ladders.push({ min: V(L.x0, 0, L.z0), max: V(L.x1, 0, L.z1), top: Y + GR.plat1 + 0.05 });
    // microwave drums: two on the first platform (the battalion link faces south-west, one turned away by the enemy), two higher
    this.dishes = [];
    const drum = (y, yaw, side, big = 1) => { const d = new THREE.Group(); d.position.set(side * (hw(y) + 0.1), y, 0.3); d.rotation.y = yaw; const c = new THREE.Mesh(new THREE.CylinderGeometry(0.75 * big, 0.75 * big, 0.5, 20).rotateX(Math.PI / 2), M.radome); c.position.z = 0.25; d.add(c); const back = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.3), M.steel); back.position.z = -0.1; d.add(back); grp.add(d); this.dishes.push(d); return d; };
    this.linkDish = drum(GR.plat1 + 0.9, Math.PI * 0.62, -1); this.linkDish.userData.dynamic = true;   // turned toward the north-east (wrong)
    drum(GR.plat1 + 0.9, -Math.PI * 0.25, 1); drum(GR.plat2 + 1.1, Math.PI * 0.85, -1, 1.2); drum(GR.plat2 + 1.1, -Math.PI * 0.5, 1, 1.2);
    // feed cable hanging loose from the link drum (the mission reconnects it)
    this.feedLoose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-hw(GR.plat1) - 0.1, GR.plat1 + 0.8, 0.1), V(-hw(GR.plat1) + 0.2, GR.plat1 + 0.3, -0.5), V(-hw(GR.plat1) + 0.6, GR.plat1 - 0.6, -0.8)]), 10, 0.03, 5), M.black); grp.add(this.feedLoose);
    // whips at the top, red obstruction lights at 30 m and the top
    const top = []; bar(V(0, H, 0), V(0, H + 6, 0), 0.05, top); bar(V(0.6, H, 0.2), V(0.6, H + 4, 0.2), 0.03, top); mergeTo(top, M.redWhite, grp, { cast: false });
    this.obst = [];
    for (const [x, y, z] of [[0, H + 6.1, 0], [hw(GR.plat2), GR.plat2 + 0.3, hw(GR.plat2)], [-hw(GR.plat2), GR.plat2 + 0.3, -hw(GR.plat2)]]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), M.red); l.position.set(x, y, z); grp.add(l); const gl = this.glow(V(T.x + x, Y + y, T.z + z), 0xff3010, 3.2); this.obst.push({ l, gl }); }
    // leg colliders
    for (const [sx, sz] of C4) w.addBox(V(T.x + sx * hw(0) - 0.25, Y, T.z + sz * hw(0) - 0.25), V(T.x + sx * hw(0) + 0.25, Y + 6, T.z + sz * hw(0) + 0.25), { walkable: false, surface: 'metal', cover: true });
    // concrete footings with snow
    for (const [sx, sz] of C4) { const f = new THREE.Mesh(boxM(1.1, 0.5, 1.1), M.conc); f.position.set(T.x + sx * hw(0), Y + 0.25, T.z + sz * hw(0)); scene.add(f); }
    this.towerColliders = w.colliders.filter((c) => c.min.x > T.x - 6 && c.max.x < T.x + 6 && c.min.z > T.z - 6 && c.max.z < T.z + 6 && c.max.y > Y + 1);
  }
  // the feed reconnected / the drum turned back to the battalion
  linkFixed() { this.hide(this.feedLoose); this.linkDish.rotation.y = Math.PI * 1.15; }
  // the tower falls (Jung's charges): it rotates about its north-east footing and is gone
  collapseTower(m) {
    const grp = this.towerGrp, w = this.game.world; for (const c of this.towerColliders) w.removeCollider(c); w.ladders = w.ladders.filter((l) => l.top < GR.SUMMIT + 1 || l.top > GR.SUMMIT + 50);
    const pivot = new THREE.Group(); pivot.position.set(GR.tower.x + 3.4, GR.SUMMIT, GR.tower.z - 3.4); pivot.userData.dynamic = true; this.game.renderer.scene.add(pivot);
    grp.position.set(-3.4, 0, 3.4); pivot.add(grp); this.towerPivot = pivot;
    let t = 0, vel = 0, ang = 0;
    m.every((dt) => { t += dt; vel += dt * (0.15 + ang * 1.6); ang = Math.min(1.45, ang + vel * dt); pivot.rotation.set(-ang * 0.55, 0, -ang * 0.84); if (ang >= 1.45) { this.towerDown = true; return false; } });
  }

  // ---------------- the north bowl and the adit ----------------
  bowl() {
    const g = this.game, scene = g.renderer.scene, M = this.M, w = g.world, A = GR.adit;
    A.y = terrainH(A.x, A.z);
    // the headwall face behind the portal and the timbered portal set
    const face = new THREE.Mesh(boxM(26, 16, 3, 4, 4), M.rock); face.position.set(A.x, A.y + 6, A.z - 2.2); scene.add(face);
    w.addBox(V(A.x - 13, A.y - 4, A.z - 3.7), V(A.x + 13, A.y + 14, A.z - 0.7), { walkable: false, surface: 'concrete' });
    const tm = []; for (const s of [-1.6, 1.6]) tm.push(boxM(0.35, 3.2, 0.35).translate(A.x + s, A.y + 1.6, A.z - 0.6)); tm.push(boxM(3.9, 0.4, 0.45).translate(A.x, A.y + 3.3, A.z - 0.6));
    mergeTo(tm, M.wood, scene, { area: 'mtn' });
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 3.1), M.black); hole.position.set(A.x, A.y + 1.55, A.z - 0.68); scene.add(hole);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.5), new THREE.MeshStandardMaterial({ map: signTexture('가령광업소 2갱', '1987 폐광 · 출입 금지', '#3a2a1a', '#e8d8b0') })); sg.position.set(A.x, A.y + 3.75, A.z - 0.35); scene.add(sg);
    // the avalanche: a rolling front of snow and its powder cloud (the mission drives it)
    const geo = new THREE.CylinderGeometry(7, 7, 110, 22, 6, true); geo.rotateZ(Math.PI / 2);
    const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.75 + fbm(p.getX(i) / 9, p.getY(i) / 3 + p.getZ(i) / 3) * 0.6; p.setY(i, p.getY(i) * k); p.setZ(i, p.getZ(i) * k); }
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: 0xf0f2f6, roughness: 1, map: M.snowPlain.map, transparent: true, opacity: 0.96 }); mat.userData.noBatch = true;
    const av = new THREE.Mesh(geo, mat); av.visible = false; av.userData.dynamic = true; av.userData.area = 'mtn'; scene.add(av);
    const cloud = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), new THREE.MeshBasicMaterial({ color: 0xe8ecf0, transparent: true, opacity: 0.55, depthWrite: false })); cloud.scale.set(70, 26, 26); cloud.visible = false; cloud.userData.dynamic = true; cloud.userData.area = 'mtn'; scene.add(cloud);
    this.aval = { mesh: av, cloud, on: false, z: -340, v: 0 };
    // the snow plug over the portal afterwards
    const plug = new THREE.Mesh(new THREE.SphereGeometry(6, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.snowPlain); plug.scale.set(1.6, 0.8, 1.2); plug.position.set(A.x, A.y - 0.5, A.z + 1.5); plug.visible = false; plug.userData.hidden = true; plug.userData.dynamic = true; scene.add(plug); this.aditPlug = plug;
  }
  // the front's centre-line z; the mission advances it
  avalancheAt(z) {
    const a = this.aval; a.z = z; const y = terrainH(22, z);
    a.mesh.position.set(22, y + 5.5, z); a.mesh.rotation.x -= 0.2; a.cloud.position.set(22, y + 14, z + 12);
  }

  // ---------------- the east-face exit ledge (the mine comes out here) ----------------
  exitLedge() {
    const g = this.game, scene = g.renderer.scene, M = this.M, w = g.world;
    const ex = ridgeX(GR.exitLedge.z) + 33, ez = GR.exitLedge.z, ey = GR.exitY; GR.exitLedge.set(ex, ey, ez);
    // the rock face behind (west) with the second portal, and a low wall of rock around the ledge
    const face = new THREE.Mesh(boxM(4, 14, 22, 4, 4), M.rock); face.position.set(ex - 11.5, ey + 6, ez); scene.add(face);
    w.addBox(V(ex - 14, ey - 3, ez - 11), V(ex - 9.5, ey + 14, ez + 11), { walkable: false, surface: 'concrete' });
    const tm = []; for (const s of [-1.5, 1.5]) tm.push(boxM(0.35, 3, 0.35).translate(ex - 9.3, ey + 1.5, ez + s)); tm.push(boxM(0.45, 0.4, 3.7).translate(ex - 9.3, ey + 3.1, ez));
    mergeTo(tm, M.wood, scene, { area: 'mtn' });
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.9).rotateY(Math.PI / 2), M.black); hole.position.set(ex - 9.45, ey + 1.45, ez); scene.add(hole);
    // edge boulders + invisible walls (the drop to the road is 40 m)
    const rk = []; for (let a = -1.2; a <= 1.2; a += 0.25) { const x = ex + Math.cos(a) * 8.4, z = ez + Math.sin(a) * 8.4; const r = 0.7 + rnd() * 0.6; const gg = new THREE.IcosahedronGeometry(r, 1); gg.translate(x, lowUnder(x, z, r) + r * 0.3, z); rk.push(gg.toNonIndexed()); }
    mergeTo(rk.map((r) => { r.computeVertexNormals(); return r; }), M.rockDark, scene, { area: 'mtn' });
    w.addBox(V(ex + 9.5, ey - 5, ez - 12), V(ex + 11, ey + 4, ez + 12), { walkable: false, cover: false });
    w.addBox(V(ex - 10, ey - 5, ez - 12), V(ex + 11, ey + 4, ez - 10.5), { walkable: false, cover: false });
    w.addBox(V(ex - 10, ey - 5, ez + 10.5), V(ex + 11, ey + 4, ez + 12), { walkable: false, cover: false });
  }

  // ---------------- the mine plate ----------------
  // rectangles in local (u, v) metres from the plate origin; walls wherever a cell has no neighbour
  mine() {
    const g = this.game, scene = g.renderer.scene, M = this.M, w = g.world, O = GR.M;
    const R = this.mineRects = [
      { id: 'portal', u0: 0, v0: 0, u1: 5, v1: 30, h: 3.0 },
      { id: 'lamp', u0: 5, v0: 20, u1: 16, v1: 32, h: 3.6 },
      { id: 'drift1', u0: 16, v0: 24, u1: 36, v1: 28.5, h: 2.8 },
      { id: 'fall', u0: 36, v0: 24, u1: 42, v1: 28.5, h: 1.3 },
      { id: 'drift1b', u0: 42, v0: 24, u1: 60, v1: 28.5, h: 2.8 },
      { id: 'vent1', u0: 51, v0: 6, u1: 54, v1: 24, h: 2.2 },
      { id: 'vent2', u0: 54, v0: 6, u1: 60, v1: 9, h: 2.2 },
      { id: 'stope', u0: 60, v0: 4, u1: 92, v1: 46, h: 7.0 },
      { id: 'drift2', u0: 74, v0: 46, u1: 78.5, v1: 128, h: 2.8 },
      { id: 'tool', u0: 63, v0: 70, u1: 74, v1: 81, h: 3.0 },
      { id: 'exitroom', u0: 70, v0: 128, u1: 83, v1: 140, h: 3.8 },
    ];
    this.mineAt = (u, v) => V(O.ox + u, 0, O.oz + v);
    const cs = 0.5, U0 = -2, V0 = -2, nu = Math.ceil(98 / cs), nv = Math.ceil(146 / cs);
    const occ = new Int16Array(nu * nv).fill(-1);
    R.forEach((r, k) => { for (let j = Math.round((r.v0 - V0) / cs); j < Math.round((r.v1 - V0) / cs); j++) for (let i = Math.round((r.u0 - U0) / cs); i < Math.round((r.u1 - U0) / cs); i++) if (occ[j * nu + i] < 0) occ[j * nu + i] = k; });
    const at = (i, j) => (i < 0 || j < 0 || i >= nu || j >= nv ? -1 : occ[j * nu + i]);
    // boundary runs: [axis, fixed, a0, a1, h, out(+1/-1), y0]
    const runs = [];
    const scan = (dir) => {
      // dir: 0 -v face, 1 +v face, 2 -u face, 3 +u face
      const alongU = dir < 2; const outer = alongU ? nv : nu, inner = alongU ? nu : nv;
      for (let a = 0; a < outer; a++) {
        let cur = null;
        for (let b = 0; b <= inner; b++) {
          const [i, j] = alongU ? [b, a] : [a, b]; const k = b < inner ? at(i, j) : -1;
          const [ni, nj] = dir === 0 ? [i, j - 1] : dir === 1 ? [i, j + 1] : dir === 2 ? [i - 1, j] : [i + 1, j];
          const kn = b < inner ? at(ni, nj) : -1;
          let seg = null;
          if (k >= 0 && kn < 0) seg = { h: R[k].h, y0: 0 };
          else if (k >= 0 && kn >= 0 && R[kn].h < R[k].h) seg = { h: R[k].h, y0: R[kn].h };   // a header over a lower opening
          if (seg && cur && cur.h === seg.h && cur.y0 === seg.y0) cur.b1 = b + 1;
          else { if (cur) runs.push(cur); cur = seg ? { dir, a, b0: b, b1: b + 1, h: seg.h, y0: seg.y0 } : null; }
        }
        if (cur) runs.push(cur);
      }
    };
    for (let d = 0; d < 4; d++) scan(d);
    const wallGeos = [];
    for (const r of runs) {
      const alongU = r.dir < 2; const fixed = alongU ? V0 + (r.a + (r.dir === 1 ? 1 : 0)) * cs : U0 + (r.a + (r.dir === 3 ? 1 : 0)) * cs;
      const s0 = (alongU ? U0 : V0) + r.b0 * cs, s1 = (alongU ? U0 : V0) + r.b1 * cs; const L = s1 - s0, Hh = r.h - r.y0;
      const nS = Math.max(1, Math.round(L / 0.8)), nY = Math.max(1, Math.round(Hh / 0.7));
      const gg = new THREE.PlaneGeometry(L, Hh, nS, nY); const p = gg.attributes.position, uv = gg.attributes.uv;
      const out = r.dir === 0 || r.dir === 2 ? -1 : 1;
      for (let i = 0; i < p.count; i++) {
        const s = p.getX(i) + L / 2 + s0, y = p.getY(i) + Hh / 2 + r.y0; const taper = Math.min(1, (s - s0) / 0.8, (s1 - s) / 0.8, y / 0.4 + 0.2);
        const disp = (fbm(s / 1.7 + fixed, y / 1.3) * 0.5 + fbm(s / 0.6, y / 0.5 + fixed) * 0.18) * Math.max(0, taper);
        const n = fixed + out * disp;
        if (alongU) p.setXYZ(i, O.ox + s, y, O.oz + n); else p.setXYZ(i, O.ox + n, y, O.oz + s);
        uv.setXY(i, s / 2.2, y / 2.2);
      }
      // faces point into the room
      if ((alongU && out > 0) || (!alongU && out < 0)) { const idx = gg.index.array; for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; } }
      gg.computeVertexNormals(); wallGeos.push(gg);
      if (r.y0 === 0) { const th = 0.6; if (alongU) w.addBox(V(O.ox + s0, -1, O.oz + (out > 0 ? fixed : fixed - th)), V(O.ox + s1, r.h + 1, O.oz + (out > 0 ? fixed + th : fixed)), { walkable: false, surface: 'concrete' }); else w.addBox(V(O.ox + (out > 0 ? fixed : fixed - th), -1, O.oz + s0), V(O.ox + (out > 0 ? fixed + th : fixed), r.h + 1, O.oz + s1), { walkable: false, surface: 'concrete' }); }
    }
    mergeTo(wallGeos, M.mRock, scene, { area: 'mine', cast: false });
    // floors + ceilings
    const fl = [], ce = [];
    for (const r of R) {
      const W = r.u1 - r.u0, D = r.v1 - r.v0;
      const f = new THREE.PlaneGeometry(W, D, Math.max(1, Math.round(W)), Math.max(1, Math.round(D))).rotateX(-Math.PI / 2); const p = f.attributes.position, uv = f.attributes.uv;
      for (let i = 0; i < p.count; i++) { const u = p.getX(i) + (r.u0 + r.u1) / 2, v = p.getZ(i) + (r.v0 + r.v1) / 2; p.setXYZ(i, O.ox + u, (fbm(u / 2, v / 2) - 0.5) * 0.06, O.oz + v); uv.setXY(i, u / 2.5, v / 2.5); }
      f.computeVertexNormals(); fl.push(f);
      const c = new THREE.PlaneGeometry(W, D, Math.max(1, Math.round(W / 0.9)), Math.max(1, Math.round(D / 0.9))).rotateX(Math.PI / 2); const q = c.attributes.position, uq = c.attributes.uv;
      for (let i = 0; i < q.count; i++) { const u = q.getX(i) + (r.u0 + r.u1) / 2, v = q.getZ(i) + (r.v0 + r.v1) / 2; const edge = Math.min(u - r.u0, r.u1 - u, v - r.v0, r.v1 - v); q.setXYZ(i, O.ox + u, r.h + fbm(u / 1.4, v / 1.4) * 0.45 * Math.min(1, edge / 0.6), O.oz + v); uq.setXY(i, u / 2.2, v / 2.2); }
      c.computeVertexNormals(); ce.push(c);
      w.addBox(V(O.ox + r.u0, r.h, O.oz + r.v0), V(O.ox + r.u1, r.h + 0.8, O.oz + r.v1), { walkable: false, surface: 'concrete' });
    }
    mergeTo(fl, M.mFloor, scene, { area: 'mine', cast: false }); mergeTo(ce, M.mRock, scene, { area: 'mine', cast: false });
    w.indoorZones.push({ min: V(O.ox - 3, -2, O.oz - 3), max: V(O.ox + 96, 12, O.oz + 144) });
    // timber sets along the drifts, rails, sleepers
    const tim = [], rail = [], sleep = [];
    const sets = (r, alongV) => { const L = alongV ? r.v1 - r.v0 : r.u1 - r.u0; for (let s = 1.2; s < L - 0.6; s += 2.4) { if (alongV) { const v = r.v0 + s; for (const u of [r.u0 + 0.18, r.u1 - 0.18]) tim.push(boxM(0.22, r.h - 0.15, 0.22).translate(O.ox + u, (r.h - 0.15) / 2, O.oz + v)); tim.push(boxM(r.u1 - r.u0, 0.24, 0.26).translate(O.ox + (r.u0 + r.u1) / 2, r.h - 0.12, O.oz + v)); } else { const u = r.u0 + s; for (const v of [r.v0 + 0.18, r.v1 - 0.18]) tim.push(boxM(0.22, r.h - 0.15, 0.22).translate(O.ox + u, (r.h - 0.15) / 2, O.oz + v)); tim.push(boxM(0.26, 0.24, r.v1 - r.v0).translate(O.ox + u, r.h - 0.12, O.oz + (r.v0 + r.v1) / 2)); } } };
    const byId = (id) => R.find((r) => r.id === id);
    sets(byId('portal'), true); sets(byId('drift1'), false); sets(byId('drift1b'), false); sets(byId('drift2'), true); sets(byId('vent1'), true);
    const track = (a, b) => { const d = b.clone().sub(a); const L = d.length(); const ang = Math.atan2(d.x, d.z); for (const s of [-0.3, 0.3]) { const gg = new THREE.BoxGeometry(0.05, 0.08, L); gg.rotateY(ang); gg.translate((a.x + b.x) / 2 + Math.cos(ang) * s, 0.12, (a.z + b.z) / 2 - Math.sin(ang) * s); rail.push(gg); } for (let k = 0.3; k < L; k += 0.7) { const gg = new THREE.BoxGeometry(1.0, 0.08, 0.16); gg.rotateY(ang); const pt = a.clone().addScaledVector(d, k / L); gg.translate(pt.x, 0.04, pt.z); sleep.push(gg); } };
    const P = (u, v) => this.mineAt(u, v);
    track(P(2.5, 2), P(2.5, 26)); track(P(2.5, 26), P(36, 26.2)); track(P(42, 26.2), P(74, 26.2)); track(P(76.2, 46), P(76.2, 126));
    mergeTo(tim, M.mWood, scene, { area: 'mine' }); mergeTo(rail, M.mSteel, scene, { area: 'mine', cast: false }); mergeTo(sleep, M.mWood, scene, { area: 'mine', cast: false });
    // the rockfall: a slope of broken rock and splintered timbers leaving a crawl space
    const fall = []; for (let i = 0; i < 26; i++) { const u = 36 + rnd() * 6, v = 24.3 + rnd() * 4; const r = 0.3 + rnd() * 0.5; const gg = new THREE.IcosahedronGeometry(r, 0); gg.translate(O.ox + u, 1.3 + rnd() * 0.9, O.oz + v); fall.push(gg.toNonIndexed()); }
    for (let i = 0; i < 9; i++) { const u = 34 + rnd() * 10, v = 24.4 + rnd() * 3.8; const gg = new THREE.IcosahedronGeometry(0.25 + rnd() * 0.3, 0); gg.translate(O.ox + u, 0.15, O.oz + v); fall.push(gg.toNonIndexed()); }
    mergeTo(fall.map((f) => { f.computeVertexNormals(); return f; }), M.mRock, scene, { area: 'mine' });
    const sp = []; for (const [u, v, a] of [[37, 25, 0.5], [39.5, 27.6, -0.4], [41, 25.4, 0.3]]) { const gg = boxM(0.2, 0.2, 3.4); gg.rotateX(a); gg.rotateY(0.3); gg.translate(O.ox + u, 1.0, O.oz + v); sp.push(gg); }
    mergeTo(sp, M.mWood, scene, { area: 'mine' });
    // the lamp room: cap-lamp racks, a desk, the old mine plan on the wall, a cart on the rails, a phone box
    const lr = []; for (let i = 0; i < 3; i++) lr.push(boxM(2.4, 1.6, 0.35).translate(O.ox + 7 + i * 2.6, 0.8, O.oz + 31.5));
    lr.push(boxM(1.6, 0.8, 0.8).translate(O.ox + 13.5, 0.4, O.oz + 21)); mergeTo(lr, M.mWood, scene, { area: 'mine' });
    w.addBox(V(O.ox + 5.5, 0, O.oz + 31.2), V(O.ox + 15, 1.6, O.oz + 32), { walkable: false });
    w.addBox(V(O.ox + 12.7, 0, O.oz + 20.6), V(O.ox + 14.3, 0.8, O.oz + 21.4), { walkable: true });
    const lamps = []; for (let i = 0; i < 22; i++) { const gg = new THREE.CylinderGeometry(0.06, 0.07, 0.14, 8); gg.rotateX(Math.PI / 2); gg.translate(O.ox + 6.2 + (i % 11) * 0.7, 1.0 + Math.floor(i / 11) * 0.5, O.oz + 31.25); lamps.push(gg); }
    mergeTo(lamps, M.mRust, scene, { area: 'mine', cast: false });
    const plan = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.3), new THREE.MeshStandardMaterial({ map: canvasTex('gr_plan', 512, 300, (g2, W, H) => {
      g2.fillStyle = '#c8bc98'; g2.fillRect(0, 0, W, H); for (let i = 0; i < 900; i++) { g2.fillStyle = `rgba(90,70,40,${rnd() * 0.1})`; g2.fillRect(rnd() * W, rnd() * H, 3, 3); }
      g2.fillStyle = '#2a2018'; g2.font = 'bold 22px sans-serif'; g2.fillText('가령광업소 2갱 갱내도', 16, 30); g2.font = '13px sans-serif'; g2.fillText('1986. 11 · 보안과', 16, 50);
      g2.strokeStyle = '#3a2a20'; g2.lineWidth = 6; g2.beginPath(); g2.moveTo(40, 270); g2.lineTo(40, 150); g2.lineTo(260, 150); g2.lineTo(330, 150); g2.stroke(); g2.strokeRect(330, 90, 80, 110); g2.beginPath(); g2.moveTo(380, 200); g2.lineTo(380, 290); g2.stroke();
      g2.lineWidth = 3; g2.setLineDash([6, 5]); g2.beginPath(); g2.moveTo(300, 150); g2.lineTo(300, 100); g2.lineTo(330, 100); g2.stroke(); g2.setLineDash([]);
      g2.fillStyle = '#8a1a10'; g2.font = 'bold 14px sans-serif'; g2.fillText('낙반 위험', 205, 140); g2.fillText('동쪽 사갱 출구 →', 360, 282); g2.fillStyle = '#2a2018'; g2.fillText('채굴장', 345, 140); g2.fillText('통기갱', 262, 92); g2.fillText('2갱 입구', 50, 290);
    }), roughness: 0.8 })); plan.position.set(O.ox + 15.73, 1.6, O.oz + 22); plan.rotation.y = -Math.PI / 2; scene.add(plan); this.minePlan = P(15.1, 22);
    { const bb = [boxM(0.1, 1.7, 2.6).translate(O.ox + 15.8, 1.6, O.oz + 22)]; for (const dv of [-1.42, 1.42]) bb.push(boxM(0.18, 3.6, 0.18).translate(O.ox + 15.82, 1.8, O.oz + 22 + dv)); mergeTo(bb, M.mWood, scene, { area: 'mine' }); }
    const cart = new THREE.Group(); cart.position.set(O.ox + 2.5, 0.1, O.oz + 18); scene.add(cart);
    const cb = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.55, 0.9, 4, 1, true).rotateY(Math.PI / 4), M.mRust); cb.position.y = 0.75; cb.scale.set(1, 1, 1.5); cart.add(cb);
    for (const z of [-0.5, 0.5]) for (const x of [-0.32, 0.32]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 10).rotateZ(Math.PI / 2), M.mSteel); wh.position.set(x, 0.18, z); cart.add(wh); }
    w.addBox(V(O.ox + 1.8, 0, O.oz + 16.8), V(O.ox + 3.2, 1.2, O.oz + 19.2), { walkable: false, cover: true });
    // the stope: timber cribbing pillars, an old winch, the ore chute, a ladder to a gallery, the enemy camp
    const crib = [];
    for (const [u, v] of [[66, 14], [66, 34], [74, 22], [82, 12], [84, 36], [74, 40], [88, 24]]) {
      for (let k = 0; k < 28; k++) { const y = k * 0.25, odd = k % 2; for (const s of [-0.85, 0.85]) crib.push(boxM(odd ? 2.1 : 0.3, 0.25, odd ? 0.3 : 2.1).translate(O.ox + u + (odd ? 0 : s), y + 0.125, O.oz + v + (odd ? s : 0))); }
      w.addBox(V(O.ox + u - 1.05, 0, O.oz + v - 1.05), V(O.ox + u + 1.05, 7, O.oz + v + 1.05), { walkable: false, surface: 'wood', cover: true });
    }
    mergeTo(crib, M.mWood, scene, { area: 'mine' });
    const winch = []; winch.push(new THREE.CylinderGeometry(0.6, 0.6, 1.6, 14).rotateZ(Math.PI / 2).translate(O.ox + 70, 0.9, O.oz + 6)); winch.push(boxM(2.4, 0.3, 1.4).translate(O.ox + 70, 0.15, O.oz + 6));
    mergeTo(winch, M.mRust, scene, { area: 'mine' }); w.addBox(V(O.ox + 68.8, 0, O.oz + 5.2), V(O.ox + 71.2, 1.5, O.oz + 6.8), { walkable: false, cover: true });
    const chute = new THREE.Mesh(boxM(2, 0.15, 6), M.mRust); chute.position.set(O.ox + 90, 3.4, O.oz + 30); chute.rotation.x = 0.7; chute.rotation.y = Math.PI / 2; scene.add(chute);
    const ores = []; for (let i = 0; i < 14; i++) { const gg = new THREE.IcosahedronGeometry(0.3 + rnd() * 0.4, 0); gg.translate(O.ox + 86 + rnd() * 4, 0.2, O.oz + 27 + rnd() * 6); ores.push(gg.toNonIndexed()); }
    mergeTo(ores.map((o) => { o.computeVertexNormals(); return o; }), M.mRock, scene, { area: 'mine' }); w.addBox(V(O.ox + 86, 0, O.oz + 27), V(O.ox + 90, 0.9, O.oz + 33), { walkable: false, cover: true });
    // the camp in the stope: a green chemical light on a crate, ration wrappers, a rifle stack
    this.campAt = P(78, 29);
    const crate = new THREE.Mesh(boxM(0.9, 0.6, 0.6), M.mWood); crate.position.set(O.ox + 78, 0.3, O.oz + 29); scene.add(crate); w.addBox(V(O.ox + 77.5, 0, O.oz + 28.7), V(O.ox + 78.5, 0.6, O.oz + 29.3), { walkable: false, cover: true });
    this.chem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.15, 6), M.green); this.chem.position.set(O.ox + 78.1, 0.68, O.oz + 29); this.chem.userData.dynamic = true; scene.add(this.chem);
    this.anchors.push({ pos: V(O.ox + 78, 0.9, O.oz + 29), color: 0x40ff70, power: 4, dist: 11, area: 'mine', chem: true });
    // the tool room: workbench, drill steels, the fallen prop
    const tb = new THREE.Mesh(boxM(2.4, 0.9, 0.9), M.mWood); tb.position.set(O.ox + 66, 0.45, O.oz + 70.7); scene.add(tb); w.addBox(V(O.ox + 64.8, 0, O.oz + 70.2), V(O.ox + 67.2, 0.9, O.oz + 71.2), { walkable: false, cover: true });
    const steels = []; for (let i = 0; i < 8; i++) steels.push(new THREE.CylinderGeometry(0.02, 0.02, 1.8, 5).translate(O.ox + 63.3, 0.9, O.oz + 72 + i * 0.12)); mergeTo(steels, M.mSteel, scene, { area: 'mine', cast: false });
    const prop = boxM(0.25, 0.25, 3.0); prop.rotateY(0.6); prop.rotateZ(0.25); prop.translate(O.ox + 67.5, 0.35, O.oz + 77.2); mergeTo([prop], M.mWood, scene, { area: 'mine' });
    this.woundedAt = P(68.2, 77.8);
    // the exit room: the east portal opening, moonlight and clean snow beyond
    const ex = byId('exitroom');
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.0), new THREE.MeshBasicMaterial({ color: 0x6a80a8, toneMapped: false })); sky.position.set(O.ox + (ex.u0 + ex.u1) / 2, 1.5, O.oz + ex.v1 - 0.05); sky.rotation.y = Math.PI; scene.add(sky);
    const sn = new THREE.Mesh(new THREE.PlaneGeometry(4, 3).rotateX(-Math.PI / 2), M.snowPlain); sn.position.set(O.ox + (ex.u0 + ex.u1) / 2, 0.05, O.oz + ex.v1 - 1.5); scene.add(sn);
    this.anchors.push({ pos: V(O.ox + 76.5, 2.2, O.oz + 137), color: 0x7890c0, power: 7, dist: 14, area: 'mine' });
    this.exitPortal = P(76.5, 138.5);
    // the entry portal: grey daylight until the avalanche seals it
    this.portalLight = { pos: P(2.5, 3), color: 0xb0b8c8, power: 9, dist: 16, area: 'mine' }; this.anchors.push(this.portalLight);
    const pd = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.9), new THREE.MeshBasicMaterial({ color: 0xc0c8d4, toneMapped: false })); pd.position.set(O.ox + 2.5, 1.45, O.oz + 0.05); pd.userData.dynamic = true; scene.add(pd); this.portalDay = pd;
    const plug = new THREE.Mesh(new THREE.SphereGeometry(3.2, 12, 8), M.snowPlain); plug.scale.set(1, 1, 0.6); plug.position.set(O.ox + 2.5, 1.2, O.oz + 1.2); plug.visible = false; plug.userData.hidden = true; plug.userData.dynamic = true; scene.add(plug); this.portalPlug = plug;
  }
  sealPortal() { this.hide(this.portalDay); this.hide(this.portalPlug, false); this.portalLight.power = 0; }

  // ---------------- lights ----------------
  lightsInit() {
    const scene = this.game.renderer.scene; this.pool = [];
    const n = { low: 4, medium: 6, high: 8, ultra: 10 }[settings.data.graphics.preset] ?? 6;
    for (let i = 0; i < n; i++) { const l = new THREE.PointLight(0xffffff, 0, 10, 2); scene.add(l); this.pool.push(l); }
    this.poolT = 0;
  }
  updateLights(dt) {
    this.poolT -= dt; if (this.poolT > 0) return; this.poolT = 0.15;
    const cam = this.game.renderer.camera.position, a = this.area || 'mtn';
    for (const x of this.anchors) if (x.follow) { if (x.follow.dead || x.follow.removed) x.power = 0; else x.pos.copy(x.follow.position).add(V(Math.sin(x.follow.yaw) * 0.6, 1.4, Math.cos(x.follow.yaw) * 0.6)); }
    const pool = this.anchors.filter((x) => x.area === a && x.power > 0).map((x) => ({ x, d: x.pos.distanceToSquared(cam) })).sort((p, q) => p.d - q.d);
    this.pool.forEach((l, i) => { const e = pool[i]; if (!e) { l.intensity = 0; return; } l.position.copy(e.x.pos); l.color.setHex(e.x.color); l.intensity = e.x.power * (e.x.flicker ? 0.6 + Math.random() * 0.4 : 1); l.distance = e.x.dist; });
  }
  setPower(on) {
    this.power = on; for (const a of this.anchors) if (a.power2) a.power = on ? a.on : 0;
    this.M.rack.emissiveIntensity = on ? 1.4 : 0; this.M.window.emissiveIntensity = on ? 0.7 : 0; this.M.lamp.color.setHex(on ? 0xfff4e0 : 0x3a3428);
    for (const f of this.floods) this.hide(f, !on); this.genLed.material.color.setHex(on ? 0x40ff70 : 0xff2a14); this.poolT = 0;
  }
  // a torch carried by an AI: a soft beam cone and a pooled light that follows it
  torch(agent) {
    const beam = new THREE.Mesh(new THREE.ConeGeometry(1.6, 9, 14, 1, true).translate(0, -4.5, 0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    beam.userData.dynamic = true; this.game.renderer.scene.add(beam);
    const an = { pos: agent.position.clone(), color: 0xfff0d0, power: 10, dist: 12, area: this.areaOf(agent.position.x, agent.position.z), follow: agent }; this.anchors.push(an);
    const t = { agent, beam, an, off: false };
    (this.torches ||= []).push(t); return t;
  }

  // ---------------- weather / time of day ----------------
  // targets: fog density, snow amount 0..1, wind 0..1, dusk 0..1 (16:20 → 18:30), clear (night sky after the storm)
  setWeather(o) { Object.assign(this.wxT, o); }
  applyWeather(dt) {
    const W = this.wx, T = this.wxT, k = Math.min(1, dt * 0.6);
    for (const key of Object.keys(T)) W[key] += (T[key] - W[key]) * k;
    if (this.area !== 'mtn') return;
    // whiteout pulses: gusts that close the world down to a few metres
    const pulse = W.white * (0.5 + 0.5 * Math.sin(this.time * 0.45) * Math.sin(this.time * 0.17 + 1));
    const dusk = W.dusk, clear = W.clear;
    const fogC = new THREE.Color(0xc4c8ce).lerp(new THREE.Color(0x4a5464), dusk).lerp(new THREE.Color(0x0a1020), clear);
    this.fogMtn.color.copy(fogC); this.fogMtn.density = (W.fog + pulse * 0.09) * (1 - clear * 0.8);
    this.hemi.intensity = (1.15 - dusk * 0.75) * (1 - clear * 0.55); this.hemi.color.set(0xd8dee8).lerp(new THREE.Color(0x6a7a9a), dusk);
    this.key.intensity = (0.55 - dusk * 0.4) * (1 - clear) + clear * 0.22; this.key.color.set(0xdfe4ec).lerp(new THREE.Color(0x9ab0d8), clear);
    const u = this.sky.uniforms; u.zenith.value.set(0x9aa2ac).lerp(new THREE.Color(0x2a3240), dusk).lerp(new THREE.Color(0x050914), clear); u.horizon.value.set(0xc8ccd2).lerp(new THREE.Color(0x5a6070), dusk).lerp(new THREE.Color(0x1a2438), clear); u.stars.value = clear * 0.8;
    this.game.renderer.renderer.toneMappingExposure = 1.05 - dusk * 0.12 + clear * 0.15;
    this.snow.mat.opacity = 0.85 * W.snow; this.drift.mat.opacity = 0.45 * W.snow * (0.4 + W.wind * 0.6);
    this.snow.wind.set(2 + W.wind * 9, 0, 1 + W.wind * 3); this.drift.wind.set(5 + W.wind * 12, 0, 2 + W.wind * 4);
    this.white = pulse;
  }

  areaOf(x, z = -400) { return inMine(x, z) ? 'mine' : 'mtn'; }
  setArea(a) {
    const g = this.game, scene = g.renderer.scene;
    if (!this.areaMeshes) {
      this.areaMeshes = { mtn: [], mine: [] };
      const box = new THREE.Box3(), c = new THREE.Vector3();
      for (const o of scene.children) {
        if (o.isLight || o === this.sky?.mesh || o === this.snow?.points || o === this.drift?.points) continue;
        let area = o.userData?.area || null;
        if (!area) { if (!(o.isMesh || o.isGroup || o.isSprite || o.userData?.dynamic || o.userData?.batched)) continue; box.setFromObject(o); if (box.isEmpty()) continue; box.getCenter(c); area = this.areaOf(c.x, c.z); }
        this.areaMeshes[area]?.push(o);
      }
    }
    this.area = a;
    for (const [k, list] of Object.entries(this.areaMeshes)) for (const o of list) o.visible = k === a && !o.userData.hidden;
    this.sky.mesh.visible = a === 'mtn'; this.snow.points.visible = this.drift.points.visible = a === 'mtn';
    if (a === 'mtn') { scene.fog = this.fogMtn; this.applyWeather(10); }
    else { scene.fog = this.fogMine; this.hemi.intensity = 0.025; this.hemi.color.setHex(0x8090a0); this.key.intensity = 0; this.game.renderer.renderer.toneMappingExposure = 1.15; }
    g.audio.setIndoor?.(a === 'mine' ? 1 : 0);
    this.poolT = 0;
  }
  hide(o, v = true) { o.userData.hidden = v; o.visible = !v && (!this.area || this.areaOf(o.position.x, o.position.z) === this.area); }

  update(dt, t) {
    const g = this.game, cam = g.renderer.camera.position; this.time += dt;
    if (!this.area) this.setArea('mtn');
    if (this.area === 'mtn') { this.sky.update(dt, g.renderer.camera); this.applyWeather(dt); const indoor = g.world.isIndoor(cam); this.snow.points.visible = this.drift.points.visible = !indoor && this.wx.snow > 0.03; if (!indoor && this.wx.snow > 0.03) { this.snow.update(dt, cam); this.drift.update(dt, cam); } }
    this.updateLights(dt);
    this.agentT = (this.agentT || 0) - dt;
    if (this.agentT <= 0) { this.agentT = 0.3; for (const a of g.director.agents) a.actor.root.visible = this.areaOf(a.position.x, a.position.z) === this.area; }
    // obstruction lights, the logger LED, the generator
    const on = Math.sin(this.time * 3.1) > 0; for (const o of this.obst) { o.l.visible = on; o.gl.visible = on && this.area === 'mtn'; }
    this.loggerLed.material.color.setHex(this.power && Math.sin(this.time * 9) > 0 ? 0xffa020 : 0x302008);
    if (this.genRunning) { this.genset.position.y = GR.SUMMIT + Math.sin(this.time * 60) * 0.006; this.exT = (this.exT || 0) - dt; if (this.exT <= 0 && this.area === 'mtn') { this.exT = 0.25; g.effects.smoke.spawn({ x: this.exhaustAt.x, y: this.exhaustAt.y, z: this.exhaustAt.z, vx: 1.5, vy: 2.5, vz: 0.4, size: 0.5, endSize: 2.2, life: 2.5, alpha: 0.3, r: 0.35, g: 0.35, b: 0.36, drag: 0.4 }); } }
    // torches carried by the enemy in the mine
    for (const tc of this.torches || []) { const a = tc.agent; const vis = !tc.off && !a.dead && !a.removed && !a.koed && this.area === tc.an.area; tc.beam.visible = vis; if (!vis) { tc.an.power = 0; continue; } tc.an.power = 10; tc.beam.position.copy(a.position).add(V(0, 1.35, 0)); tc.beam.rotation.set(0, a.yaw, 0); tc.beam.rotateX(-0.18); }
    // the chem light breathes
    for (const a of this.anchors) if (a.chem) a.power = 3.4 + Math.sin(this.time * 1.3) * 0.5;
    // the evacuation road: headlights creeping south (only drawn once the storm has gone)
    const show = this.area === 'mtn' && this.wx.clear > 0.2; const er = this.evacRoad;
    for (const c of this.evacCars) {
      c.a.visible = c.b.visible = show; if (!show) continue;
      c.s = (c.s + dt * c.v) % (er.length * 8 - 8); const i = Math.floor(c.s / 8), f = c.s / 8 - i; const p = er[i], q = er[Math.min(er.length - 1, i + 1)];
      const x = p.x + (q.x - p.x) * f, z = p.z + (q.z - p.z) * f, y = p.y + 1.0;
      // northbound cars would face us: these all run south (toward +z), so we see tail lights from the north end, headlights coming from the far north
      c.a.position.set(x - 1.5, y, z + 2); c.b.position.set(x - 1.5, y - 0.2, z - 2.2);
    }
    // the avalanche front
    const A = this.aval; A.mesh.visible = A.cloud.visible = A.on && this.area === 'mtn';
    if (A.on && this.area === 'mtn' && Math.random() < dt * 40) { const x = 22 + (Math.random() - 0.5) * 90; const y = terrainH(x, A.z); g.effects.smoke.spawn({ x, y: y + 2 + Math.random() * 8, z: A.z - 4 + Math.random() * 6, vx: (Math.random() - 0.5) * 4, vy: 4 + Math.random() * 6, vz: -6 - Math.random() * 6, size: 4, endSize: 14, life: 3.5, alpha: 0.5, r: 0.92, g: 0.94, b: 0.96, drag: 0.5 }); }
  }
}

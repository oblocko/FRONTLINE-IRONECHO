// Level: Mumbai, Mission 06 (NIGHT MARKET). Humid night, neon. Every name here is fictional.
//
// Z north (-) to south (+):
//   bazaar lane      x -4..4, z -60..80 — stalls on both sides under string lights, 3-5 storey buildings behind
//   cross lane       z 7..13, x -70..60 — east to the harbour yard, west to the laundry ghat
//   elevated railway z -24..-16, deck at y 8.5, piers every 18 m; station stairs east (x 14..17) and west (x -52..-49)
//   rooftop vantage  the block x 7..21, z -58..-34 (roof y 12.4) with an outside stair on its south face
//   harbour yard     x 40..100, z -80..-26: containers, the auction warehouse (x 70..95, z -74..-52) open to the west
//   laundry ghat     x -70..-20, z 24..84: grid of wash pens, lines of hanging cloth
//   godown           x -88..-72, z 40..70 at the ghat's west end — the courier's handover
import { ContainerYard, CONTAINER } from '../Containers.js';
import * as THREE from 'three';
import { pbr } from '../../render/TextureFactory.js';
import { Sky } from '../../render/Sky.js';
import { settings } from '../../core/Settings.js';
import { signTexture } from '../CityProps.js';
import * as SK from '../city/SignKit.js';
import { Facades } from '../Facade.js';
import { MumbaiBackdrop, HAZE } from './MumbaiBackdrop.js';
import { stall as stallKit, handcart, shopfrontTex, reseedStalls } from './MumbaiStalls.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
let seedN = 11; const rnd = () => ((seedN = (seedN * 16807) % 2147483647) / 2147483647);

export const MUMBAI = {
  bounds: { minX: -96, maxX: 108, minZ: -96, maxZ: 92 },
  lane: { x0: -4, x1: 4, z0: -60, z1: 80 }, cross: { z0: 7, z1: 13 },
  rail: { z0: -24, z1: -16, y: 8.5 },
  roof: { x0: 7, x1: 21, z0: -58, z1: -34, y: 12.4 }, roofStairTop: V(19.5, 12.4, -35.2),
  yard: { x0: 40, x1: 100, z0: -80, z1: -26 }, warehouse: { x0: 70, x1: 95, z0: -74, z1: -52 },
  auctionTable: V(78, 0, -63),
  ghat: { x0: -70, x1: -20, z0: 24, z1: 84 },
  godown: { x0: -88, x1: -72, z0: 40, z1: 70 }, godownDoor: V(-72, 0, 55),
  stationE: { x0: 41, x1: 44, z0: -16, z1: -2 }, stationW: { x0: -76, x1: -73, z0: -16, z1: -2 },
  start: V(1, 0, 74),
};

const cache = new Map();
function canvasTex(key, w, h, draw, srgb = true) {
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; cache.set(key, t); return t;
}
const speckle = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(20,16,12,${Math.random() * a})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3); } };
// weathered plaster facade with shuttered windows, stains and AC units painted in; some windows lit
function facadeTex(k) {
  const pal = [['#c9a77c', '#9c7c56'], ['#b9c2b0', '#8a9480'], ['#d6c39a', '#a8946a'], ['#a9b8c4', '#7b8a96'], ['#c79e8e', '#986e60'], ['#d8d2c2', '#a8a090']][k % 6];
  const lit = [];
  const map = canvasTex(`mfac${k}`, 512, 512, (g, W, H) => {
    g.fillStyle = pal[0]; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(40,30,20,${Math.random() * 0.09})`; g.fillRect(Math.random() * W, Math.random() * H, 3 + Math.random() * 10, 30 + Math.random() * 160); }   // monsoon stains
    speckle(g, W, H, 4000, 0.14);
    const bw = W / 4, fh = H / 4;
    for (let f = 0; f < 4; f++) for (let b = 0; b < 4; b++) {
      const wx = b * bw + bw * 0.22, wy = f * fh + fh * 0.2, ww = bw * 0.56, wh = fh * 0.55; const r = Math.random(); const isLit = r < 0.4; lit.push(isLit ? (r < 0.15 ? 2 : 1) : 0);
      g.fillStyle = pal[1]; g.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
      const gr = g.createLinearGradient(wx, wy, wx, wy + wh); if (isLit) { gr.addColorStop(0, r < 0.08 ? '#9fd0c0' : '#f0c070'); gr.addColorStop(1, '#a06a30'); } else { gr.addColorStop(0, '#1c2226'); gr.addColorStop(1, '#2c3236'); }
      g.fillStyle = gr; g.fillRect(wx, wy, ww, wh);
      g.strokeStyle = '#2a2a28'; g.lineWidth = 2; for (let x = wx; x <= wx + ww; x += ww / 4) { g.beginPath(); g.moveTo(x, wy); g.lineTo(x, wy + wh); g.stroke(); }   // window grilles
      g.fillStyle = 'rgba(30,24,18,0.35)'; g.fillRect(wx - 10, wy - 12, ww + 20, 6);   // sunshade shadow line
      g.fillStyle = 'rgba(40,30,20,0.18)'; g.fillRect(wx + ww * 0.2, wy + wh + 5, 4, 26 + Math.random() * 40);   // drip stain under the sill
    }
    g.fillStyle = 'rgba(30,24,18,0.5)'; for (let f = 1; f < 4; f++) g.fillRect(0, f * fh - 4, W, 6);
  });
  const emissive = canvasTex(`mface${k}`, 512, 512, (g, W, H) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H); const bw = W / 4, fh = H / 4; let i = 0;
    for (let f = 0; f < 4; f++) for (let b = 0; b < 4; b++) { const v = lit[i++]; if (!v) continue; g.fillStyle = v === 2 ? '#c08040' : '#704a20'; g.fillRect(b * bw + bw * 0.22 + 2, f * fh + fh * 0.2 + 2, bw * 0.56 - 4, fh * 0.55 - 4); }
  });
  return { map, emissive };
}
// the same plaster without windows, for the street faces that carry 3D windows (Facade.js)
const MPAL = ['#c9a77c', '#b9c2b0', '#d6c39a', '#a9b8c4', '#c79e8e', '#d8d2c2'];
const plainTex = (k) => canvasTex(`mfacp${k % 6}`, 512, 512, (g, W, H) => {
  g.fillStyle = MPAL[k % 6]; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 30; i++) { const r = 30 + Math.random() * 90, x = Math.random() * W, y = Math.random() * H, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(70,60,40,${0.05 + Math.random() * 0.08})`); gr.addColorStop(1, 'rgba(70,60,40,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < 220; i++) { g.fillStyle = `rgba(40,30,20,${Math.random() * 0.1})`; g.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 9, 30 + Math.random() * 200); }   // monsoon stains
  for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(250,245,230,${0.05 + Math.random() * 0.08})`; g.fillRect(Math.random() * W, Math.random() * H, 20 + Math.random() * 60, 14 + Math.random() * 40); }   // patched render
  speckle(g, W, H, 5000, 0.16);
  g.fillStyle = 'rgba(30,24,18,0.35)'; for (let f = 1; f < 4; f++) g.fillRect(0, f * H / 4 - 3, W, 4);
});
const tarpTex = (col) => canvasTex(`tarp${col}`, 128, 128, (g, W, H) => { g.fillStyle = col; g.fillRect(0, 0, W, H); for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`; g.fillRect(Math.random() * W, Math.random() * H, 3, 3); } for (let x = 0; x < W; x += 32) { g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(x, 0, 2, H); } });
const goodsTex = () => canvasTex('goods', 256, 128, (g, W, H) => { g.fillStyle = '#2a2420'; g.fillRect(0, 0, W, H);
  // stacked wares: cloth bolts, sacks, tins and boxes in market colours, muted by dust and lamplight
  const cols = ['#8a3a2a', '#a07a3a', '#4a6a3a', '#3a4a6a', '#b8ac98', '#6a3a5a', '#a0602a', '#7a7a6a'];
  for (let y = 0; y < H; y += 16) for (let x = (y / 16) % 2 ? -10 : 0; x < W; x += 18 + Math.random() * 10) { const w = 14 + Math.random() * 10, h = 12 + Math.random() * 3; g.fillStyle = cols[Math.floor(Math.random() * cols.length)]; g.fillRect(x, y + 1, w, h);
    g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x, y + 1, w, 2); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x, y + h - 2, w, 3); }
  speckle(g, W, H, 1500, 0.2); });
// a sheet or garment on the ghat lines: folds from the line, a darker damp hem, soap-faded patches
const ghatTex = (col) => canvasTex(`ghat${col}`, 128, 256, (g, W, H) => { g.fillStyle = col; g.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += 2) { g.fillStyle = `rgba(0,0,0,${0.05 + 0.09 * Math.pow(Math.abs(Math.sin(x * 0.11)), 2)})`; g.fillRect(x, 0, 2, H); }
  for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.08})`; g.fillRect(Math.random() * W, Math.random() * H, 20 + Math.random() * 40, 20 + Math.random() * 60); }
  const hg = g.createLinearGradient(0, H * 0.7, 0, H); hg.addColorStop(0, 'rgba(0,0,0,0)'); hg.addColorStop(1, 'rgba(20,20,30,0.3)'); g.fillStyle = hg; g.fillRect(0, H * 0.7, W, H * 0.3);
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, W, 5); });
const clothTex = (col) => canvasTex(`cloth${col}`, 64, 128, (g, W, H) => { g.fillStyle = col; g.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 6) { g.fillStyle = `rgba(0,0,0,${0.04 + Math.random() * 0.05})`; g.fillRect(0, y, W, 2); } g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, H - 6, W, 6); });

// washing draped over a balcony rail: shirts, trousers, towels and a saree, muted by sun and soap; transparent between pieces
const laundryTex = (v) => canvasTex(`laundry${v}`, 512, 160, (g, W, H) => {
  g.clearRect(0, 0, W, H); let r = 77 + v * 13; const R = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  const cols = ['#e8e4da', '#f0ece4', '#7a8aa8', '#8a3a3a', '#c8a050', '#6a7a5a', '#a8a8a8', '#3a4a6a', '#d8c8b0', '#b86a5a'];
  let x = 6 + R() * 20;
  while (x < W - 40) {
    const c = cols[Math.floor(R() * cols.length)], k = R(); let w;
    g.fillStyle = c;
    if (k < 0.3) { w = 70; g.fillRect(x, 0, w, 20); g.fillRect(x + 8, 0, w - 16, 96); }   // shirt folded over the rail: sleeves out, body hanging
    else if (k < 0.5) { w = 52; g.fillRect(x, 0, w, 24); g.fillRect(x, 0, 22, 130); g.fillRect(x + w - 22, 0, 22, 130); }   // trousers
    else if (k < 0.75) { w = 80; g.fillRect(x, 0, w, 84); g.fillStyle = 'rgba(0,0,0,0.12)'; for (let i = 0; i < 6; i++) g.fillRect(x + 6 + i * 12, 70, 3, 14); }   // towel with fringe
    else { w = 150; g.fillRect(x, 0, w, 150); g.fillStyle = 'rgba(200,150,60,0.5)'; g.fillRect(x, 120, w, 16); }   // saree length
    // folds: soft vertical shading, only on the cloth
    g.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < w; i += 6) { g.fillStyle = `rgba(0,0,0,${0.04 + 0.08 * Math.abs(Math.sin(i * 0.4 + x))})`; g.fillRect(x + i, 0, 3, H); }
    g.globalCompositeOperation = 'source-over';
    x += w + 8 + R() * 40;
  }
  // redraw transparency: the composite above keeps what is drawn; dim the top edge where it folds over the rail
  g.fillStyle = 'rgba(0,0,0,0.2)'; g.globalCompositeOperation = 'source-atop'; g.fillRect(0, 0, W, 6); g.globalCompositeOperation = 'source-over';
});
const balusterTex = () => canvasTex('baluster', 256, 64, (g, W, H) => { g.clearRect(0, 0, W, H); g.fillStyle = '#fff'; for (let x = 2; x < W; x += 16) g.fillRect(x, 0, 4, H); g.fillRect(0, 0, W, 6); g.fillRect(0, H - 6, W, 6); });

const NEON_SIGNS = [['SHREE MOBILE', '#40e0ff'], ['CHAI 24H', '#ffb040'], ['MEHTA SAREES', '#ff50a0'], ['RAJ ELECTRICALS', '#60ff80'], ['NOOR STORES', '#ffe060'], ['LUCKY TAILORS', '#ff7040'], ['SAI MEDICALS', '#40ff90'], ['GOLDEN BAKERY', '#ffd040']];

export class MumbaiMarket {
  constructor(game) { this.game = game; this.anchors = []; this.signs = []; }

  async build() {
    const g = this.game, w = g.world, M = MUMBAI; seedN = 11;
    w.bounds = { ...M.bounds };
    // ghat wash pens are a few cm below the walkway; everything else flat
    w.setTerrain(() => 0, (x, z) => (x > M.ghat.x0 && x < M.ghat.x1 && z > M.ghat.z0 && z < M.ghat.z1 ? 'concrete' : 'concrete'));
    this.hf = w.heightFn;
    this.mats();
    this.atmosphere();
    this.ground();
    this.fac = new Facades(g, 'mumbai', { night: true });
    this.steam = []; this.flicker = []; reseedStalls(3);
    this.bazaar();
    this.perimeter();
    this.cross();
    this.railway();
    this.vantage();
    this.harbour();
    this.ghat();
    this.godown();
    this.blockers();
    this.fac.build();
    this.backdrop = new MumbaiBackdrop(g, { bounds: M.bounds, coastX: 99, rail: M.rail }); this.backdrop.build();
    this.lightsInit();
    w.ladders = [];
  }

  mats() {
    const M = this.M = {};
    M.asph = pbr('asphalt', { color: 0x5c5a56, key: 'mb_asph' }); M.asph.roughness = 0.55;
    M.conc = pbr('concrete', { color: 0x8c8880, key: 'mb_conc' });
    M.concDark = pbr('concrete', { color: 0x5e5c58, key: 'mb_concd' });
    M.metal = pbr('metal', { color: 0x7a7e80, key: 'mb_metal' });
    M.rust = pbr('corrugated', { color: 0x8a5a3a, key: 'mb_rust' });
    M.corr = pbr('corrugated', { color: 0x9a9a92, key: 'mb_corr' });
    M.wood = pbr('wood', { color: 0x6a5240, key: 'mb_wood' });
    M.iron = new THREE.MeshStandardMaterial({ color: 0x1c1d1c, metalness: 0.5, roughness: 0.6 });
    M.bulb = new THREE.MeshBasicMaterial({ color: 0xffd290, toneMapped: false });
    M.goods = new THREE.MeshStandardMaterial({ map: goodsTex(), roughness: 0.7 });
    M.water = new THREE.MeshStandardMaterial({ color: 0x1a2a2c, metalness: 0.2, roughness: 0.08 });
    M.sea = new THREE.MeshStandardMaterial({ color: 0x0c1418, metalness: 0.3, roughness: 0.15 });
    M.wire = new THREE.MeshBasicMaterial({ color: 0x111111 });
    M.railSteel = new THREE.MeshStandardMaterial({ color: 0x8a8a8a, metalness: 0.8, roughness: 0.3 });
    M.tank = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 });
    M.tarpRoof = [new THREE.MeshStandardMaterial({ color: 0x2a5a9a, roughness: 0.8 }), new THREE.MeshStandardMaterial({ color: 0x3a6aa8, roughness: 0.8 })];
    M.laundry = [0, 1, 2, 3].map((v) => new THREE.MeshStandardMaterial({ map: laundryTex(v), transparent: false, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.95 }));
    M.baluster = new THREE.MeshStandardMaterial({ map: balusterTex(), color: 0x2a2c2c, alphaTest: 0.5, side: THREE.DoubleSide, metalness: 0.4, roughness: 0.6 });
  }

  atmosphere() {
    const g = this.game, scene = g.renderer.scene;
    scene.fog = new THREE.FogExp2(0x261f25, 0.0105);
    g.renderer.camera.far = 2600; g.renderer.camera.updateProjectionMatrix();   // the city and the far shore reach ~1.9 km
    scene.environment = g.renderer.envMap; scene.environmentIntensity = 0.3;
    // a humid city night: no stars to speak of, the low sky lit orange-brown by the streets, brightest over the land (west)
    this.sky = new Sky(scene, { zenith: 0x0a0a12, horizon: 0x4a3532, groundColor: HAZE, stars: 0.03, sunDir: [-0.3, 0.35, 0.8], sunColor: 0x9a8a7a, sunSize: 0.9999 });
    this.sky.uniforms.glowDir.value.set(-1, 0, -0.2); this.sky.uniforms.glowColor.value.setHex(0x8a4a2a); this.sky.uniforms.glow.value = 0.5;
    this.hemi = new THREE.HemisphereLight(0x6a6070, 0x2a2018, 0.7); scene.add(this.hemi);
    const key = new THREE.DirectionalLight(0xc0a080, 0.45); const sh = settings.data.graphics.shadows;
    key.castShadow = sh !== 'off'; const size = { medium: 1024, high: 2048, ultra: 4096 }[sh] || 1024;
    key.shadow.mapSize.set(size, size); Object.assign(key.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 200 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03;
    scene.add(key); scene.add(key.target); g.sun = key; g.sunOffset = V(30, 60, 30);
    g.renderer.renderer.toneMappingExposure = 1.3; g.effects.setSmokeLight(0.5);
  }

  plane(x0, x1, z0, z1, mat, y = 0, tile = 4) {
    const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0); const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / tile, uv.getY(i) * (z1 - z0) / tile);
    const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.receiveShadow = true; this.game.renderer.scene.add(m); return m;
  }
  ground() {
    const M = MUMBAI;
    this.plane(-110, 120, -110, 110, this.M.asph, -0.01, 5);
    this.plane(M.ghat.x0, M.ghat.x1, M.ghat.z0, M.ghat.z1, this.M.conc, 0.005, 3);
    this.plane(M.yard.x0, M.yard.x1, M.yard.z0, M.yard.z1, this.M.concDark, 0.006, 4);
    // the sea east of the quay
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), this.M.sea); sea.rotation.x = -Math.PI / 2; sea.position.set(300, -1.4, 0); this.game.renderer.scene.add(sea);
    const quay = new THREE.Mesh(new THREE.BoxGeometry(2, 1.4, 200), this.M.concDark); quay.position.set(101, -0.7, -10); this.game.renderer.scene.add(quay);
  }

  // a plaster block. `face`: one street-side normal [nx, nz] or a list of them; those faces get 3D windows (Facades),
  // balconies with laundry and a ground floor of shopfronts; `shops: false` leaves the ground floor plain
  block(x0, x1, z0, z1, { floors = 4, k = 0, face = null, roof = false, shops = true, clutter = true } = {}) {
    const scene = this.game.renderer.scene, w = this.game.world, M = this.M;
    const faces = !face ? [] : Array.isArray(face[0]) ? face : [face];
    const W = x1 - x0, D = z1 - z0, H = floors * 3.1, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const tex = facadeTex(k);
    const fm = (len) => { const m = new THREE.MeshStandardMaterial({ map: tex.map.clone(), emissiveMap: tex.emissive.clone(), emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.9 }); m.map.repeat.set(len / 12, floors / 4); m.emissiveMap.repeat.set(len / 12, floors / 4); m.map.needsUpdate = m.emissiveMap.needsUpdate = true; return m; };
    const pm = (len) => { const m = new THREE.MeshStandardMaterial({ map: plainTex(k).clone(), roughness: 0.92 }); m.map.repeat.set(len / 12, floors / 4); m.map.needsUpdate = true; return m; };
    const isF = (nx, nz) => faces.some((f) => f[0] === nx && f[1] === nz);
    const b = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), [(isF(1, 0) ? pm : fm)(D), (isF(-1, 0) ? pm : fm)(D), M.concDark, M.concDark, (isF(0, 1) ? pm : fm)(W), (isF(0, -1) ? pm : fm)(W)]);
    b.position.set(cx, H / 2, cz); b.castShadow = true; b.receiveShadow = true; scene.add(b);
    w.addBoxCentered(V(cx, H / 2, cz), V(W, H, D), { surface: 'concrete', cover: true, walkable: roof });
    for (const fc of faces) {
      this.fac.face({ cx: cx + fc[0] * W / 2, cz: cz + fc[1] * D / 2, nx: fc[0], nz: fc[1], len: fc[0] ? D : W, floors, startFloor: 1,
        wall: new THREE.Color(MPAL[k % 6]).getHex(), frame: [0x2a5a5a, 0x6a3a22, 0x3a4a6a, 0x5a5a4a, 0x2a4a2a][k % 5], lit: 0.38, ac: 0.22,
        skip: fc[0] ? (i, f) => { const len = D, nb = Math.floor((len - 0.8) / 3), a = -len / 2 + (len - nb * 3) / 2 + (i + 0.5) * 3; return this.signHit(cx + fc[0] * W / 2, cz - fc[0] * a, f * 3.1 + 0.3, f * 3.1 + 2.9, 0.9); } : null });
      if (shops) {   // shopfront band on the ground floor, 5 cm proud of the wall
        const len = fc[0] ? D : W, st = shopfrontTex((k * 7 + Math.round(cx + cz)) % 9 + 9) ;
        const mat = new THREE.MeshStandardMaterial({ map: st.map.clone(), emissiveMap: st.emissive.clone(), emissive: 0xffe0b0, emissiveIntensity: 0.6, roughness: 0.85 });
        mat.map.repeat.set(len / 12, 1); mat.emissiveMap.repeat.set(len / 12, 1); mat.map.offset.x = mat.emissiveMap.offset.x = (k * 0.37) % 1; mat.map.needsUpdate = mat.emissiveMap.needsUpdate = true;
        const sf = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.9), mat); sf.position.set(cx + fc[0] * (W / 2 + 0.05), 1.45, cz + fc[1] * (D / 2 + 0.05)); sf.rotation.y = Math.atan2(fc[0], fc[1]); scene.add(sf);
      }
    }
    // parapet + roof clutter: water tank on a stand, a stair head room, blue tarps weighed down over leaks, a dish
    const parW = 0.25; for (const [px, pz, sx, sz] of [[cx, z0 + parW / 2, W - parW * 2, parW], [cx, z1 - parW / 2, W - parW * 2, parW], [x0 + parW / 2, cz, parW, D], [x1 - parW / 2, cz, parW, D]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.9, sz), M.conc); p.position.set(px, H + 0.45, pz); scene.add(p); if (roof && pz !== z1 - parW / 2) w.addBoxCentered(V(px, H + 0.45, pz), V(sx, 0.9, sz), { surface: 'concrete', cover: true, walkable: false }); }
    if (rnd() < 0.7) { const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 1.4, 12), M.tank); tank.position.set(cx + (0.12 + rnd() * 0.2) * W, H + 0.7, cz - (0.12 + rnd() * 0.2) * D); scene.add(tank); }   // away from the stair room corner
    if (clutter && !roof) {
      const room = (rx, rz) => { const r = new THREE.Mesh(new THREE.BoxGeometry(3, 2.6, 3.2), M.conc); r.position.set(rx, H + 1.3, rz); scene.add(r); };
      if (W > 9 && D > 9) room(cx - W / 2 + 2.5, cz + D / 2 - 2.6);
      const nT = Math.floor(rnd() * 3); for (let i = 0; i < nT; i++) { const tw = 2 + rnd() * 3, td = 2 + rnd() * 3; const t = new THREE.Mesh(new THREE.BoxGeometry(tw, 0.04, td), M.tarpRoof[i % 2]); t.position.set(cx + (rnd() - 0.5) * (W - tw - 1), H + 0.02, cz + (rnd() - 0.5) * (D - td - 1)); t.rotation.y = (rnd() - 0.5) * 0.4; scene.add(t);
        for (let j = 0; j < 3; j++) { const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.1, 6, 10), M.iron); tyre.rotation.x = Math.PI / 2; tyre.position.set(t.position.x + (rnd() - 0.5) * tw * 0.7, H + 0.14, t.position.z + (rnd() - 0.5) * td * 0.7); scene.add(tyre); } }
      if (rnd() < 0.4) { const dish = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 6, 0, Math.PI * 2, 0, 0.9), M.metal); dish.rotation.x = -1.0; dish.position.set(x0 + 1, H + 1.35, z0 + 1); scene.add(dish); const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 6), M.iron); mast.position.set(x0 + 1, H + 0.7, z0 + 1); scene.add(mast); }
    }
    // balconies with railings + hanging laundry on the street side
    for (const fc of faces) {
      const along = fc[0] === 0; const len = along ? W : D; const n = Math.max(1, Math.floor(len / 4));
      for (let f = 1; f < floors; f++) for (let i = 0; i < n; i++) {
        if (rnd() < 0.45) continue;
        const o = -len / 2 + (i + 0.5) * len / n; const bx = along ? cx + o : cx + fc[0] * (W / 2 + 0.5), bz = along ? cz + fc[1] * (D / 2 + 0.5) : cz + o;
        if (!along && this.signHit(cx + fc[0] * W / 2, bz, f * 3.1 - 0.4, f * 3.1 + 1.1, 1.4)) continue;
        const slab = new THREE.Mesh(new THREE.BoxGeometry(along ? 2.6 : 1.0, 0.12, along ? 1.0 : 2.6), M.conc); slab.position.set(bx, f * 3.1, bz); scene.add(slab);
        // railing: iron balusters (alpha texture) under a solid top rail, front and both ends
        const ry = Math.atan2(fc[0], fc[1]), ex = bx + fc[0] * 0.47, ez = bz + fc[1] * 0.47;
        const front = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.9), M.baluster); front.position.set(ex, f * 3.1 + 0.51, ez); front.rotation.y = ry; scene.add(front);
        const top = new THREE.Mesh(new THREE.BoxGeometry(along ? 2.6 : 0.06, 0.05, along ? 0.06 : 2.6), M.iron); top.position.set(ex, f * 3.1 + 0.98, ez); scene.add(top);
        for (const sgn of [-1, 1]) { const end = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.9), M.baluster); end.position.set(bx + (along ? sgn * 1.27 : 0), f * 3.1 + 0.51, bz + (along ? 0 : sgn * 1.27)); end.rotation.y = ry + Math.PI / 2; scene.add(end); }
        if (rnd() < 0.55) { const cl = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.72), M.laundry[Math.floor(rnd() * 4)]); cl.position.set(bx + fc[0] * 0.52, f * 3.1 + 0.99 - 0.36, bz + fc[1] * 0.52); cl.rotation.y = ry; scene.add(cl); }
      }
    }
    return b;
  }

  // market stall: frame, sloping tarp, counter with goods, string of bulbs
  stall(x, z, rotY, k) {
    const scene = this.game.renderer.scene, M = this.M, w = this.game.world;
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; scene.add(g);
    const col = ['#b83a2a', '#2a6ab8', '#e0a030', '#3a8a4a', '#8a3aa0', '#d86a2a', '#2a8a8a'][k % 7];
    for (const [px, pz] of [[-1.3, -1.1], [1.3, -1.1], [-1.3, 1.1], [1.3, 1.1]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 6), M.iron); p.position.set(px, 1.3, pz); g.add(p); }
    const tarp = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.8), new THREE.MeshStandardMaterial({ map: tarpTex(col), side: THREE.DoubleSide, roughness: 0.85 })); tarp.rotation.x = -Math.PI / 2 + 0.22; tarp.position.set(0, 2.6, 0.1); g.add(tarp);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 0.9), M.wood); counter.position.set(0, 0.45, 0.6); g.add(counter);
    const goods = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.25, 0.8), M.goods); goods.position.set(0, 1.0, 0.6); g.add(goods);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, 0.4), M.goods); back.position.set(0, 0.8, -0.9); g.add(back);
    for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), M.bulb); b.position.set(-1.2 + i * 0.6, 2.35 + Math.sin(i * 1.3) * 0.05, 1.25); g.add(b); }
    const wp = new THREE.Vector3(0, 0, 0.6).applyAxisAngle(V(0, 1, 0), rotY);
    w.addBoxCentered(V(x + wp.x, 0.5, z + wp.z), Math.abs(Math.sin(rotY)) > 0.5 ? V(0.9, 1, 2.6) : V(2.6, 1, 0.9), { surface: 'wood', cover: true });
    if (k % 2 === 0) this.anchors.push({ pos: V(x + wp.x * 1.8, 2.3, z + wp.z * 1.8), color: [0xffc080, 0xff9a60, 0xffe0a0][k % 3], power: 14, dist: 8 });
  }
  neon(x, y, z, rotY, text, col) {
    const tex = canvasTex(`neon${text}`, 512, 128, (g, W, H) => { g.fillStyle = '#0a0a0a'; g.fillRect(0, 0, W, H); g.font = 'bold 64px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = col; g.shadowBlur = 24; g.fillStyle = col; g.fillText(text, W / 2, H / 2); g.shadowBlur = 0; g.fillStyle = '#fff8f0'; g.globalAlpha = 0.6; g.fillText(text, W / 2, H / 2); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); m.position.set(x, y, z); m.rotation.y = rotY; this.game.renderer.scene.add(m);
    this.anchors.push({ pos: V(x + Math.sin(rotY) * 1.2, y, z + Math.cos(rotY) * 1.2), color: new THREE.Color(col).getHex(), power: 10, dist: 9 });
  }

  // a wall sign covers what is behind it: windows, AC units and balconies there are left out
  signHit(x, z, y0, y1, padZ) { return (this.signZones || []).some((q) => Math.abs(q.x - x) < 1.6 && Math.abs(q.z - z) < q.hw + padZ && y1 > q.y0 && y0 < q.y1); }

  bazaar() {
    const M = MUMBAI; let k = 0;
    this.signZones = [];
    const zone = (side, y, z, hw, hh) => this.signZones.push({ x: side * 7, z, hw, y0: y - hh, y1: y + hh });
    NEON_SIGNS.forEach(([, , ], i) => { const z = -48 + i * 16 + (i === 2 ? 4 : 0); const sd = i % 2 && z > -26 ? 1 : -1; zone(sd, 4.2 + (i % 3) * 0.6, z, 1.6, 0.4); });
    zone(-1, 3.4, -40, 2.1, 0.45); zone(1, 3.4, -8, 2.0, 0.43); zone(-1, 3.4, 24, 2.3, 0.45);
    zone(1, 6.4, 40, 0.4, 2.0); zone(-1, 6.6, -4, 0.4, 2.3); zone(1, 3.6, 52, 0.3, 0.3); zone(-1, 3.7, 58, 0.3, 0.3);
    // the lane's buildings, one by one: different heights, colours and window frames (gaps for the cross lane and the railway)
    for (const [z0, z1, fl, kk] of [[-60, -50, 5, 0], [-50, -41, 3, 1], [-41, -33, 4, 2], [-33, -26, 6, 3], [-14, -6, 4, 4], [-6, 1, 3, 5], [1, 7, 5, 0], [13, 21, 4, 1], [21, 30, 6, 2], [30, 40, 3, 3],
      [40, 48, 5, 4], [48, 57, 3, 5], [57, 66, 4, 0], [66, 73, 6, 1], [73, 80, 3, 2]]) this.block(-20, -7, z0, z1, { floors: fl, k: kk + 6 * (k++ % 2), face: [1, 0] });
    for (const [z0, z1, fl, kk] of [[-14, -5, 3, 3], [-5, 7, 5, 4], [13, 24, 4, 5], [24, 32, 3, 0], [32, 40, 5, 1], [40, 47, 3, 2], [47, 58, 5, 3], [58, 68, 4, 4], [68, 80, 3, 5]])
      this.block(7, 21, z0, z1, { floors: fl, k: kk + 6 * (k++ % 2), face: [-1, 0] });
    // stalls, grouped by trade as real bazaars are: steel and spice at the north end, food around the middle,
    // cloth, phones and flowers toward the south; '.' leaves a gap (a shop door), 'cart' parks a handcart
    const zs = []; for (let z = -54; z < 78; z += 3.2) { if ((z > -27 && z < -12) || (z > 5 && z < 15)) continue; zs.push(z); }
    const west = ['steel', 'steel', '.', 'steel', 'spice', 'spice', 'sweets', 'chai', 'veg', 'veg', 'fruit', 'veg', 'chai', '.', 'fruit', 'fruit', 'sweets',
      'cloth', 'cloth', '.', 'cloth', 'cloth', 'phone', 'phone', 'flower', 'flower', 'cloth', '.', 'sweets', 'spice', 'fruit', 'chai', 'veg', 'fruit', 'fruit', 'flower'];
    const east = ['steel', 'spice', 'steel', 'sweets', 'fruit', 'veg', 'veg', 'chai', 'fruit', 'phone', 'phone', 'spice', 'veg', 'fruit', 'cart', 'fruit', 'flower',
      'cloth', 'phone', 'cloth', 'cloth', 'sweets', 'cloth', 'flower', 'flower', 'phone', 'cart', 'cloth', 'fruit', 'veg', 'spice', 'chai', 'sweets', 'fruit', 'cart', 'veg'];
    let n = 0;
    zs.forEach((z, i) => {
      for (const [side, list] of [[-1, west], [1, east]]) {
        const t = list[i] ?? 'fruit'; if (t === '.') continue;
        if (t === 'cart') { handcart(this, side * 4.95, z, 0, i % 2 ? 'mango' : 'coconut'); continue; }
        stallKit(this, side * 5.2, z, side < 0 ? Math.PI / 2 : -Math.PI / 2, t, n++);
      }
    });
    k = 50;
    // neon / shop signs (fictional)
    const signs = NEON_SIGNS;
    signs.forEach(([t, c], i) => { const z = -48 + i * 16 + (i === 2 ? 4 : 0); const s = i % 2 && z > -26 ? 1 : -1;   // no east-side building south of z -26: those signs go on the west side
      this.neon(s * 6.98, 4.2 + (i % 3) * 0.6, z, s > 0 ? -Math.PI / 2 : Math.PI / 2, t, c); });
    // a few more kinds, placed by hand above the stalls: lit flex boxes (one with marquee bulbs), projecting
    // blades for the hotel and the clinic upstairs, small point signs (fictional)
    { const sc = this.game.renderer.scene, put = (g, side, y, z) => { g.position.set(side * 6.98, y, z); g.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2; sc.add(g); };
      put(SK.flex('PATEL SWEETS', { sub: 'since 1962 · pure ghee', bg: '#f4d040', fg: '#8a1a10', w: 4.2, h: 0.9, bulbs: true }), -1, 3.4, -40);
      put(SK.flex('KRISHNA XEROX', { sub: 'print · lamination · courier', bg: '#ffffff', fg: '#1a3a8a', accent: '#d8261c', w: 4.0, h: 0.85 }), 1, 3.4, -8);
      put(SK.flex('BOMBAY CHAAT HOUSE', { sub: 'pani puri · bhel · sev puri', bg: '#c8261c', fg: '#ffffff', w: 4.6, h: 0.9 }), -1, 3.4, 24);
      put(SK.blade('HOTEL SAGAR', { bg: '#1a2a6a', fg: '#ffd040', w: 0.7, h: 4 }), 1, 6.4, 40);
      put(SK.blade('DR. DESAI CLINIC', { bg: '#ffffff', fg: '#1e6a3a', w: 0.7, h: 4.6 }), -1, 6.6, -4);
      put(SK.point('ATM', { shape: 'square', bg: '#1a4a8a', fg: '#ffffff', size: 0.6 }), 1, 3.6, 52);
      put(SK.point('Rx', { shape: 'round', bg: '#ffffff', fg: '#1e8a4a', size: 0.6 }), -1, 3.7, 58); }
    // overhead wires + bulb strings across the lane
    const scene = this.game.renderer.scene;
    // each wire sags between the facades at x ±7 and the bulbs hang from it; only where both sides have a building
    const walled = (z) => z > -14 && z < 80 && !(z > 7 && z < 13);
    for (let z = -50; z < 80; z += 7) {
      if (!walled(z)) continue;
      const base = 5.4 + Math.sin(z) * 0.3, sag = (x) => base - (1 - (x / 7) ** 2) * 0.5 + 0.065;
      const pts = []; for (let x = -7; x <= 7.001; x += 1) pts.push(new THREE.Vector3(x, sag(x), z));
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, 0.01, 3, false), this.M.wire));
      for (let x = -6; x <= 6; x += 1.5) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), this.M.bulb); b.position.set(x, sag(x) - 0.065, z); scene.add(b); } }
  }

  cross() {
    // cross lane: buildings to its north/south outside the bazaar, plus a few parked rickshaws (boxes)
    let k = 30; const M = this.M;
    this.block(-70, -20, -14, 7, { floors: 3, k: k++, face: [0, 1] });
    this.block(21, 40, -14, 7, { floors: 4, k: k++, face: [0, 1] });
    this.block(21, 40, 13, 40, { floors: 3, k: k++, face: [0, -1] });
    this.block(40, 60, 13, 40, { floors: 3, k: k++ });
    { k++; if (rnd() < 0.7) { rnd(); rnd(); } }   // (a block at -20..-7 / 13..24 sat inside the bazaar block there: removed, random sequence kept)
    for (const [x, z, r] of [[26, 10, 0.2], [32, 9.2, -0.1], [-30, 10.5, 1.5], [-42, 9, 1.7]]) {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = r; g.userData.dynamic = false;
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.5, 2.6), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 })); body.position.y = 1.0; g.add(body);
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.2, 2.2), new THREE.MeshStandardMaterial({ color: 0xe8c020, roughness: 0.6 })); top.position.y = 1.85; g.add(top);
      const nose = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, 0.6), new THREE.MeshStandardMaterial({ color: 0x2a6a3a, roughness: 0.6 })); nose.position.set(0, 0.8, 1.5); g.add(nose);
      this.game.renderer.scene.add(g); this.game.world.addBoxCentered(V(x, 0.9, z), V(1.8, 1.8, 2.8), { surface: 'metal', cover: true });
    }
  }

  // the blocks that close the map: every street ends in a building, an alley or the sea, never in open asphalt.
  // Placed by hand around the routes the mission uses (lane -> roof stair -> dock road -> yard -> under the line ->
  // cross lane -> ghat -> godown).
  perimeter() {
    const B = (x0, x1, z0, z1, floors, k, face, o = {}) => this.block(x0, x1, z0, z1, { floors, k, face, ...o });
    // north of the railway: a back street along the viaduct (z -30..-24), blocks with an alley between them, a tall row behind
    B(-96, 21, -96, -90, 7, 7, [0, 1], { shops: false });
    B(-96, -74, -90, -30, 6, 8, [0, 1]);
    B(-74, -58, -90, -30, 4, 9, [[0, 1], [1, 0]]);
    B(-54, -24, -90, -30, 5, 10, [[0, 1], [-1, 0]]);
    B(-24, -7, -90, -60, 5, 11, null);
    B(-7, 21, -90, -64, 6, 2, [0, 1]);   // closes the lane's north end; the alley z -64..-58 turns east to the dock road
    B(21, 40, -96, -84, 4, 3, [0, 1]);   // end of the dock road
    B(40, 100, -96, -90, 2, 4, [0, 1], { shops: false });   // godowns behind the container yard
    // between the viaduct and the cross lane
    B(-96, -79, -12, 22, 4, 5, [1, 0]);
    B(54, 76, -13, 3, 3, 0, [[0, 1], [-1, 0]]);
    B(80, 99, -13, 3, 2, 1, [0, 1]);
    // south-east
    B(21, 60, 40, 96, 5, 6, [1, 0]);
    B(64, 99, 13, 52, 4, 7, [[0, -1], [-1, 0]]);
    B(64, 99, 56, 96, 6, 8, [[-1, 0], [0, -1]]);
    // the lane's south end: an alley (z 80..84) runs west to the ghat
    B(-20, 21, 84, 96, 4, 9, [0, -1]);
  }

  // a chai stall's kettle: steam puffs when the camera is near
  steamAt(p) { this.steam.push({ p, acc: Math.random() }); }

  // elevated railway: deck on piers, parapets, tracks; stairs east and west
  railway() {
    const R = MUMBAI.rail, M = this.M, scene = this.game.renderer.scene, w = this.game.world, props = this.game.props;
    const x0 = -96, x1 = 108, L = x1 - x0, cx = (x0 + x1) / 2, cz = (R.z0 + R.z1) / 2, D = R.z1 - R.z0;
    props.box(V(L, 1.0, D), V(cx, R.y - 0.5, cz), M.concDark, { surface: 'concrete', walkable: true, uvScale: 0.5 });
    // parapets (gaps where the station stairs come up on the south side)
    props.box(V(L, 1.1, 0.3), V(cx, R.y + 0.55, cz - (D / 2 - 0.15)), M.conc, { surface: 'concrete', walkable: false });
    const gaps = [MUMBAI.stationW, MUMBAI.stationE].map((S) => [S.x0 - 0.3, S.x1 + 0.3]); let px = x0;
    for (const [g0, g1] of [...gaps, [x1, x1]]) { if (g0 - px > 0.1) props.box(V(g0 - px, 1.1, 0.3), V((px + g0) / 2, R.y + 0.55, cz + (D / 2 - 0.15)), M.conc, { surface: 'concrete', walkable: false }); px = g1; }
    for (let x = x0 + 9; x < x1; x += 18) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.4, R.y - 1, 2.2), M.concDark); p.position.set(x, (R.y - 1) / 2, cz); p.castShadow = true; scene.add(p); w.addBoxCentered(V(x, (R.y - 1) / 2, cz), V(1.4, R.y - 1, 2.2), { surface: 'concrete', walkable: false }); }
    for (const z of [cz - 1.8, cz - 0.7, cz + 0.7, cz + 1.8]) { const r = new THREE.Mesh(new THREE.BoxGeometry(L, 0.12, 0.08), M.railSteel); r.position.set(cx, R.y + 0.06, z); scene.add(r); }
    for (let x = x0; x < x1; x += 30) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 6, 6), M.iron); pole.position.set(x, R.y + 3, R.z0 + 0.3); scene.add(pole); const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, D - 0.6), M.iron); arm.position.set(x, R.y + 5.8, cz); scene.add(arm); }
    // stairs (steps as walkable boxes) from the street up to the deck
    const stair = (S, dir) => { const n = 30; const len = S.z1 - S.z0; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; const z = dir > 0 ? S.z0 + t * len : S.z1 - t * len; const h = (i + 1) * (R.y / n); props.box(V(S.x1 - S.x0, h, len / n + 0.02), V((S.x0 + S.x1) / 2, h / 2, z), M.conc, { surface: 'concrete', walkable: true, uvScale: 0.6 }); } };
    stair(MUMBAI.stationE, -1); stair(MUMBAI.stationW, -1);
    for (const S of [MUMBAI.stationE, MUMBAI.stationW]) {   // sign on two posts at the stair foot
      this.neon((S.x0 + S.x1) / 2, 3.2, S.z1 + 0.3, 0, 'STATION', '#80c0ff');
      for (const s of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.7, 6), M.iron); post.position.set((S.x0 + S.x1) / 2 + s * 1.45, 1.8, S.z1 + 0.25); scene.add(post); }
    }
    { // beyond the west boundary the line goes on (visual only): deck, parapets, piers, catenary
      const xa = -760, xb = x0, Lw = xb - xa, mx = (xa + xb) / 2;
      const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); scene.add(m); };
      add(new THREE.BoxGeometry(Lw, 1.0, D), M.concDark, mx, R.y - 0.5, cz);
      for (const s of [-1, 1]) add(new THREE.BoxGeometry(Lw, 1.1, 0.3), M.conc, mx, R.y + 0.55, cz + s * (D / 2 - 0.15));
      for (const z of [cz - 1.8, cz - 0.7, cz + 0.7, cz + 1.8]) add(new THREE.BoxGeometry(Lw, 0.12, 0.08), this.M.railSteel, mx, R.y + 0.06, z);
      for (let x = x0 - 9; x > xa; x -= 18) add(new THREE.BoxGeometry(1.4, R.y - 1, 2.2), M.concDark, x, (R.y - 1) / 2, cz);
      for (let x = x0 - 30; x > xa; x -= 30) { add(new THREE.CylinderGeometry(0.08, 0.08, 6, 6), M.iron, x, R.y + 3, R.z0 + 0.3); add(new THREE.BoxGeometry(0.08, 0.08, D - 0.6), M.iron, x, R.y + 5.8, cz); }
      // buffer stops at the harbour end of both tracks
      for (const z of [cz - 1.25, cz + 1.25]) { add(new THREE.BoxGeometry(0.6, 1.1, 2.4), M.rust, x1 - 2.2, R.y + 0.55, z); add(new THREE.BoxGeometry(0.3, 0.3, 2.0), new THREE.MeshStandardMaterial({ color: 0xc83a1a, roughness: 0.6 }), x1 - 2.6, R.y + 0.9, z); }
    }
    for (let x = x0 + 15; x < x1; x += 30) this.anchors.push({ pos: V(x, R.y + 5.4, cz), color: 0xd0e0ff, power: 20, dist: 14 });
  }

  // the block with the outside stair; its roof overlooks the harbour yard
  vantage() {
    const R = MUMBAI.roof, M = this.M, props = this.game.props;
    this.block(R.x0, R.x1, R.z0, R.z1, { floors: 4, k: 9, face: [-1, 0], roof: true });
    // outside steel stair on the south face (zig-zag of walkable steps) up to the roof
    const n = 40; for (let i = 0; i < n; i++) { const h = (i + 1) * R.y / n; props.box(V(0.32, 0.12, 1.2), V(R.x0 + 1.2 + i * 0.3, h - 0.06, R.z1 + 0.65), M.metal, { surface: 'metal', walkable: true }); }
    props.box(V(12.4, 0.08, 1.3), V((R.x0 + R.x1) / 2, R.y + 0.02, R.z1 + 0.65), M.metal, { surface: 'metal', walkable: true, collide: false });
    this.roofStair = { from: V(R.x0 + 1.0, 0, R.z1 + 0.65), to: V(R.x0 + 1.2 + n * 0.3, R.y, R.z1 + 0.65) };
  }

  harbour() {
    const Y = MUMBAI.yard, Wh = MUMBAI.warehouse, M = this.M, scene = this.game.renderer.scene, props = this.game.props, w = this.game.world;
    // containers (stacks) around the yard
    const yard = new ContainerYard(this.game); const lines = ['garam', 'hanbada', 'mir', 'plain', 'solbit', 'taebaek'];
    const cont = (x, z, rotQ, lvl, c) => yard.add({ x, y: lvl * CONTAINER.H, z, rotY: rotQ * Math.PI / 2, len: 20, line: lines[c % lines.length] });
    let c = 0; for (const [x, z, r, n] of [[46, -74, 0, 2], [49, -74, 0, 1], [46, -40, 0, 2], [52, -34, 1, 1], [60, -32, 1, 2], [66, -42, 0, 1], [56, -56, 0, 1], [62, -78, 1, 2], [97, -40, 0, 2], [97, -32, 0, 1]]) for (let l = 0; l < n; l++) cont(x, z, r, l, c++);
    yard.build();
    // auction warehouse: walls on 3 sides + roof, the west side open (roll-up door raised)
    const H = 7.5, cx = (Wh.x0 + Wh.x1) / 2, cz = (Wh.z0 + Wh.z1) / 2, D = Wh.z1 - Wh.z0, W = Wh.x1 - Wh.x0;
    props.box(V(0.3, H, D), V(Wh.x1, H / 2, cz), M.corr, { surface: 'metal', walkable: false });
    for (const z of [Wh.z0, Wh.z1]) props.box(V(W, H, 0.3), V(cx, H / 2, z), M.corr, { surface: 'metal', walkable: false });
    for (const [z0, z1] of [[Wh.z0, -68], [-58, Wh.z1]]) props.box(V(0.3, H, z1 - z0), V(Wh.x0, H / 2, (z0 + z1) / 2), M.corr, { surface: 'metal', walkable: false });
    props.box(V(0.3, 1.6, 10), V(Wh.x0, H - 0.8, -63), M.corr, { surface: 'metal', walkable: false });   // rolled-up door housing
    const roof = new THREE.Mesh(new THREE.BoxGeometry(W + 0.6, 0.2, D + 0.6), M.rust); roof.position.set(cx, H + 0.1, cz); scene.add(roof); w.addBoxCentered(V(cx, H + 0.1, cz), V(W, 0.2, D), { surface: 'metal', walkable: false });
    // skylight strip: lets the rooftop see in from above at an angle (no glass collider)
    // the auction: table, lamps, chairs, crates of "lots"
    const A = MUMBAI.auctionTable;
    props.box(V(3.6, 0.85, 1.2), V(A.x, 0.42, A.z), M.wood, { surface: 'wood' });
    for (const dx of [-1.2, 0, 1.2]) { const lamp = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.3, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, side: THREE.DoubleSide })); lamp.position.set(A.x + dx, 4.2, A.z); scene.add(lamp); const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 3.2, 4), M.wire); cord.position.set(A.x + dx, 5.93, A.z); scene.add(cord); const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 6), M.wire); sock.position.set(A.x + dx, 4.22, A.z); scene.add(sock); const b = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), M.bulb); b.position.set(A.x + dx, 4.05, A.z); scene.add(b); }
    this.anchors.push({ pos: V(A.x, 4.0, A.z), color: 0xfff0d0, power: 60, dist: 16, keep: true });
    this.anchors.push({ pos: V(A.x - 6, 4.0, A.z), color: 0xffe0b0, power: 30, dist: 14, keep: true });
    for (const [x, z] of [[90, -70], [91.4, -70], [90, -56], [92, -57.2]]) this.game.propLib?.place('wooden_crate_02', x, z, { rotQ: 0 });
    const caseM = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.15, 0.36), new THREE.MeshStandardMaterial({ color: 0x9a9a9a, metalness: 0.8, roughness: 0.3 })); caseM.position.set(A.x, 0.93, A.z); scene.add(caseM); this.case = caseM;
    for (const [x, z] of [[56, -50], [60, -70], [92, -30]]) this.anchors.push({ pos: V(x, 6, z), color: 0xffb060, power: 26, dist: 18 });
    for (const [x, z] of [[56, -50], [60, -70], [92, -30]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 6, 6), M.iron); p.position.set(x, 3, z); scene.add(p); const h = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.3), M.bulb); h.position.set(x, 6, z); scene.add(h); }
    // yard fence on the cross-lane side with a gate at z 10
    for (const [z0, z1] of [[-80, -30]]) props.fence?.(40, z0, 40, z1, { height: 2.4 });
  }

  ghat() {
    const G = MUMBAI.ghat, M = this.M, scene = this.game.renderer.scene, props = this.game.props;
    // wash pens: low concrete walls in a grid, water in each pen
    for (let z = G.z0 + 4; z < G.z1 - 4; z += 6) for (let x = G.x0 + 4; x < G.x1 - 6; x += 6) {
      if ((Math.round((x - G.x0) / 6) + Math.round(z / 6)) % 4 === 0) continue;   // walkways
      for (const [dx, dz, sx, sz] of [[0, -2.2, 4.6, 0.25], [0, 2.2, 4.6, 0.25], [-2.2, 0, 0.25, 4.6], [2.2, 0, 0.25, 4.6]]) props.box(V(sx, 0.8, sz), V(x + dx, 0.4, z + dz), M.conc, { surface: 'concrete', walkable: true });
      const wtr = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), M.water); wtr.rotation.x = -Math.PI / 2; wtr.position.set(x, 0.35, z); scene.add(wtr);
      const stone = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.5, 0.6), M.concDark); stone.position.set(x + 1.2, 0.25, z - 1.4); stone.rotation.x = -0.4; scene.add(stone);
    }
    // drying lines with hanging cloth (sight blockers)
    const cols = ['#e8e4dc', '#d8d0c0', '#f0f0e8', '#e4e8ec', '#d8d4c8', '#ece6d8', '#c8d4e0', '#b83a2a', '#2a5aa8', '#d8a030', '#3a7a5a', '#e8e4dc'];
    const ghatMats = cols.map((c) => new THREE.MeshStandardMaterial({ map: ghatTex(c), side: THREE.DoubleSide, roughness: 0.95 }));
    for (let z = G.z0 + 1; z < G.z1; z += 4.5) {
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, G.x1 - G.x0, 4), M.wire); wire.rotation.z = Math.PI / 2; wire.position.set((G.x0 + G.x1) / 2, 2.6, z); scene.add(wire);
      for (let x = G.x0 + 1; x < G.x1 - 1; x += 1.3) { if (rnd() < 0.35) continue; const h = 1.2 + rnd() * 0.6, wd = rnd() < 0.3 ? 0.6 : 1.15; const cl = new THREE.Mesh(new THREE.PlaneGeometry(wd, h, 8, 4), ghatMats[Math.floor(rnd() * cols.length)]);
        // hung folds: ripples across the width that open out toward the hem, a slight belly in the breeze
        const p = cl.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const px = p.getX(i), py = p.getY(i), d = (h / 2 - py) / h; p.setZ(i, Math.sin(px * 13 + x) * 0.03 * (0.4 + d) + Math.sin(py * 2 + x) * 0.05 * d); } cl.geometry.computeVertexNormals();
        cl.position.set(x, 2.6 - h / 2, z); cl.rotation.y = (rnd() - 0.5) * 0.2; scene.add(cl); (this.cloths ||= []).push(cl); }
      for (const x of [G.x0, G.x1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.8, 6), M.wood); p.position.set(x, 1.4, z); scene.add(p); }
    }
    for (let i = 0; i < 6; i++) this.anchors.push({ pos: V(G.x0 + 6 + i * 8, 3.5, G.z0 + 8 + (i % 3) * 18), color: 0xffd8a0, power: 16, dist: 12 });
    // block south and west of the ghat
    this.block(-96, -70, 72, 92, { floors: 3, k: 40 }); this.block(-70, -20, 84, 92, { floors: 3, k: 41, face: [0, -1] }); this.block(-96, -88, 24, 72, { floors: 3, k: 42 });
  }

  godown() {
    const Gd = MUMBAI.godown, M = this.M, props = this.game.props, scene = this.game.renderer.scene, w = this.game.world;
    const H = 5.5, cx = (Gd.x0 + Gd.x1) / 2, cz = (Gd.z0 + Gd.z1) / 2, W = Gd.x1 - Gd.x0, D = Gd.z1 - Gd.z0;
    props.box(V(0.3, H, D), V(Gd.x0, H / 2, cz), M.concDark, { surface: 'concrete', walkable: false });
    for (const z of [Gd.z0, Gd.z1]) props.box(V(W, H, 0.3), V(cx, H / 2, z), M.concDark, { surface: 'concrete', walkable: false });
    for (const [z0, z1] of [[Gd.z0, 52.5], [57.5, Gd.z1]]) props.box(V(0.3, H, z1 - z0), V(Gd.x1, H / 2, (z0 + z1) / 2), M.concDark, { surface: 'concrete', walkable: false });
    const roof = new THREE.Mesh(new THREE.BoxGeometry(W + 0.4, 0.2, D + 0.4), M.rust); roof.position.set(cx, H + 0.1, cz); scene.add(roof); w.addBoxCentered(V(cx, H + 0.1, cz), V(W, 0.2, D), { surface: 'metal', walkable: false });
    // jute sacks and crates inside (cover), a table with a lamp
    for (const [x, z] of [[-84, 44], [-84, 46.5], [-80, 60], [-82.5, 66], [-76, 44], [-86, 62]]) props.box(V(1.6, 1.0, 1.1), V(x, 0.5, z), pbr('fabric', { color: 0x8a7a5a, key: 'jute' }), { surface: 'wood' });
    for (const [x, z] of [[-78, 50], [-79.4, 50], [-78, 63]]) this.game.propLib?.place('wooden_crate_01', x, z, { rotQ: 0 });
    props.box(V(1.8, 0.85, 0.9), V(-81, 0.42, 55), M.wood, { surface: 'wood' });
    this.anchors.push({ pos: V(-81, 3.6, 55), color: 0xffc880, power: 26, dist: 12, keep: true, zone: 'godown' });
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), M.bulb); b.position.set(-81, 3.8, 55); scene.add(b); this.godownBulb = b;
    const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.08, 8), new THREE.MeshStandardMaterial({ color: 0x2a2a28, roughness: 0.6 })); sock.position.set(-81, 3.92, 55); scene.add(sock);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, H - 3.95, 4), sock.material); cord.position.set(-81, (H + 3.95) / 2, 55); scene.add(cord);
  }

  blockers() {
    const w = this.game.world, B = MUMBAI.bounds;
    for (const [x, z, sx, sz] of [[0, B.minZ - 1, 220, 2], [0, B.maxZ + 1, 220, 2], [B.minX - 1, 0, 2, 200], [B.maxX + 1, 0, 2, 200]]) w.addBoxCentered(V(x, 10, z), V(sx, 20, sz), { surface: 'concrete', walkable: false });
    w.addBox(V(100, -5, -96), V(102, 30, 92), { surface: 'concrete', walkable: false, cover: false }).passBullets = true;   // quay edge
  }

  // nearest lamps get real point lights (as in M05)
  lightsInit() {
    const scene = this.game.renderer.scene; this.pool = []; const n = { low: 5, medium: 7, high: 9, ultra: 11 }[settings.data.graphics.preset] ?? 7;
    for (let i = 0; i < n; i++) { const l = new THREE.PointLight(0xffffff, 0, 10, 2); scene.add(l); this.pool.push(l); } this.poolT = 0;
  }
  updateLights(dt) {
    this.poolT -= dt; if (this.poolT > 0) return; this.poolT = 0.2;
    const cam = this.game.renderer.camera.position;
    const list = this.anchors.filter((a) => !a.off).map((a) => ({ a, d: a.pos.distanceToSquared(cam) - (a.keep ? 400 : 0) })).sort((p, q) => p.d - q.d);
    this.pool.forEach((l, i) => { const e = list[i]; if (!e) { l.intensity = 0; return; } l.position.copy(e.a.pos); l.color.setHex(e.a.color); l.intensity = e.a.power; l.distance = e.a.dist; });
  }
  setGodownDark(on) { for (const a of this.anchors) if (a.zone === 'godown') a.off = on; if (this.godownBulb) this.godownBulb.visible = !on; this.poolT = 0; }
  update(dt, t) {
    this.sky.update(dt, this.game.renderer.camera);
    this.updateLights(dt);
    if (this.cloths) for (let i = 0; i < this.cloths.length; i += 3) this.cloths[i].rotation.y = Math.sin(t * 0.8 + i) * 0.12;
    const cam = this.game.renderer.camera.position;
    this.backdrop?.update(dt, t, cam);
    const fx = this.game.effects;
    if (fx?.smoke) for (const st of this.steam) {
      if (st.p.distanceToSquared(cam) > 45 * 45) continue;
      st.acc += dt * 5; while (st.acc > 1) { st.acc -= 1;
        fx.smoke.spawn({ x: st.p.x + (Math.random() - 0.5) * 0.05, y: st.p.y, z: st.p.z + (Math.random() - 0.5) * 0.05, vx: (Math.random() - 0.5) * 0.15, vy: 0.45 + Math.random() * 0.25, vz: (Math.random() - 0.5) * 0.15,
          size: 0.12, endSize: 0.9, life: 1.8 + Math.random() * 0.8, alpha: 0.2, endAlpha: 0, r: 0.95, g: 0.93, b: 0.9, fadeIn: 0.15, drag: 0.6 }); }
    }
    // a failing tube light or two: mostly on, now and then a stutter
    for (const tb of this.flicker) { tb.userData.ft = (tb.userData.ft ?? Math.random() * 4) - dt; if (tb.userData.ft < 0) { tb.visible = !tb.visible; tb.userData.ft = tb.visible ? 0.6 + Math.random() * 5 : 0.04 + Math.random() * 0.12; } }
  }
}

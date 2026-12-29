// Urban asset kit (procedural, original designs): building facades with window
// grids, storefront signage, sedans/SUVs, city bus, traffic lights, bus shelter,
// lane markings and crosswalks, subway entrance canopy.
import * as THREE from 'three';
import { pbr } from '../render/TextureFactory.js';
import { tenantSign, signStyleFor } from './korea/Signs.js';
import { furnishShop, shopTrade, SHOP_ROOM_DEPTH } from './korea/ShopInterior.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const facadeCache = new Map();

// Facade texture: 4 x 4 bays (each bay = one 3 m floor x 3 m window module)
// [photo texture, real size in metres, tint]
export const KOREA_WALLS = [['wallTile', 2, 0xf2efe8], ['wallRender', 2, 0xd4d8da], ['wallBeige', 3, 0xffffff], ['wallBrick', 1, 0xe6dcd6], ['wallConc', 1, 0xdedcd6], ['wallRender', 2, 0xe8e2d4]];
export const FACADE_WALLS = [['#c9c4b8', '#8d887c'], ['#9aa1a6', '#6d7378'], ['#d8d2c4', '#a39b88'], ['#7d7468', '#5a5249'], ['#b8b9b4', '#83847f']];
// plain = true: the wall only (render, panel joints, grime) for faces that carry 3D windows (Facade.js)
export function facadeTexture(kind = 0, seed = 1, plain = false) {
  const key = `${kind}:${seed}:${plain}`; if (facadeCache.has(key)) return facadeCache.get(key);
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  let r = seed * 9301 + 49297; const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  const [wc, wd] = FACADE_WALLS[kind % FACADE_WALLS.length];
  g.fillStyle = wc; g.fillRect(0, 0, S, S);
  // grime streaks
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(40,36,30,${rnd() * 0.08})`; g.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 6, 30 + rnd() * 120); }
  if (plain) {
    // painted render over concrete: faint panel joints, blotches, speckle, streaks from the floor bands
    for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '30,28,24' : '255,252,240'},${rnd() * 0.07})`; g.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 3, 1 + rnd() * 3); }
    for (let i = 0; i < 18; i++) { const r2 = 20 + rnd() * 60, x = rnd() * S, y = rnd() * S, gr = g.createRadialGradient(x, y, 0, x, y, r2); gr.addColorStop(0, `rgba(60,55,45,${0.03 + rnd() * 0.05})`); gr.addColorStop(1, 'rgba(60,55,45,0)'); g.fillStyle = gr; g.fillRect(x - r2, y - r2, r2 * 2, r2 * 2); }
    g.strokeStyle = 'rgba(40,38,34,0.16)'; g.lineWidth = 1.5;
    for (let x = 0; x <= S; x += S / 4) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, S); g.stroke(); }
    for (let y = S / 8; y < S; y += S / 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(35,32,26,${0.03 + rnd() * 0.06})`; g.fillRect(rnd() * S, ((rnd() * 4) | 0) * S / 4, 3 + rnd() * 8, 20 + rnd() * 70); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    facadeCache.set(key, t); return t;
  }
  const bay = S / 4;
  for (let fy = 0; fy < 4; fy++) for (let fx = 0; fx < 4; fx++) {
    const x0 = fx * bay, y0 = fy * bay;
    g.fillStyle = wd; g.fillRect(x0, y0 + bay * 0.88, bay, bay * 0.12);              // floor slab band
    const wx = x0 + bay * 0.14, wy = y0 + bay * 0.18, ww = bay * 0.72, wh = bay * 0.58;
    const state = rnd();
    const grd = g.createLinearGradient(wx, wy, wx + ww, wy + wh);
    if (state < 0.08) { grd.addColorStop(0, '#8e8676'); grd.addColorStop(1, '#6a6458'); }        // drawn blinds
    else if (state < 0.16) { grd.addColorStop(0, '#0b0b0c'); grd.addColorStop(1, '#151515'); }   // broken/black
    else { grd.addColorStop(0, '#5d7486'); grd.addColorStop(0.5, '#2c3a46'); grd.addColorStop(1, '#4a5d6c'); }
    g.fillStyle = grd; g.fillRect(wx, wy, ww, wh);
    g.strokeStyle = '#3a3a3a'; g.lineWidth = 4; g.strokeRect(wx, wy, ww, wh);
    g.beginPath(); g.moveTo(wx + ww / 2, wy); g.lineTo(wx + ww / 2, wy + wh); g.stroke();
    if (kind % 2 === 0) { g.fillStyle = 'rgba(70,70,70,0.9)'; g.fillRect(wx - 4, wy + wh, ww + 8, 8); for (let k = 0; k < 6; k++) g.fillRect(wx + k * ww / 5, wy + wh - 18, 3, 18); } // balcony rail
    if (state > 0.16 && state < 0.3) { g.fillStyle = 'rgba(200,190,170,0.55)'; g.fillRect(wx + 4, wy + 4, ww * 0.3, wh - 8); } // curtain
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  facadeCache.set(key, t); return t;
}

export function signTexture(text, sub = '', bg = '#1d4f8a', fg = '#ffffff') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 128);
  g.fillStyle = fg; g.font = 'bold 64px "WenQuanYi Zen Hei", "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, sub ? 52 : 66);
  if (sub) { g.font = '24px sans-serif'; g.globalAlpha = 0.85; g.fillText(sub, 256, 104); }
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(30,25,20,${Math.random() * 0.12})`; g.fillRect(Math.random() * 512, Math.random() * 128, 4, 3); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ground-floor tenants: [name, sub, colour, interior type] — interior types (InteriorGlass): 0 store, 1 cafe,
// 2 restaurant, 3 pharmacy/clinic, 4 office, 5 phone/optician, 6 salon
const SHOPS = [['365 편의점', '24시간', '#1f6f4a', 0], ['온누리 약국', '', '#2a8a4a', 3], ['바삭 치킨', '배달 · 포장', '#c23a2a', 2], ['카페 바다', 'COFFEE & BAKERY', '#5a3a2a', 1],
  ['연서 신협', '', '#1d3f7a', 4], ['밝은 안경', '안경 · 콘택트렌즈', '#2a4a7a', 5], ['엄마손 분식', '김밥 · 떡볶이 · 라면', '#d07a1a', 2], ['연서 공인중개사', '매매 · 전세 · 월세', '#4a4a4a', 4],
  ['스마트 폰', '5G 최신폰 · 개통', '#7a2a7a', 5], ['연서 내과의원', '내과 · 건강검진', '#2a6a8a', 3], ['크린 세탁', '수선 · 운동화', '#3a5a6a', 0], ['청춘 헤어', 'HAIR SALON', '#2a2a2a', 6],
  ['원조 순대국밥', '24시', '#8a2a1a', 2], ['빵굽는 마을', 'BAKERY', '#7a4a22', 1], ['꽃담 플라워', 'FLOWER', '#3a6a3a', 0], ['미소 치과', '임플란트 · 교정', '#00708a', 3],
  ['황금 족발', '', '#5a2a12', 2], ['다이소마트', '생활용품', '#c8141a', 0], ['연서 정육점', '한우 · 한돈', '#a01a1a', 0], ['연서 커피', 'ESPRESSO BAR', '#1a1a1a', 1]];
const SHOP_INTERIOR = Object.fromEntries(SHOPS.map((s) => [s[0], s[3]]));

const BUILDING_NAMES = ['연서빌딩', '대성빌딩', '한양프라자', '세종타워', '동아빌딩', '미래빌딩', '삼우빌딩', '연서프라자', '정우빌딩', '태평빌딩'];
// blue road-name address plate (도로명주소판)
const addrCache = new Map();
function addressTex(seed) {
  const k = seed % 40; if (addrCache.has(k)) return addrCache.get(k);
  const c = document.createElement('canvas'); c.width = 256; c.height = 124; const g = c.getContext('2d');
  g.fillStyle = '#1d4f9a'; g.fillRect(0, 0, 256, 124); g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.strokeRect(5, 5, 246, 114);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 40px "SGothicA1", "WenQuanYi Zen Hei", sans-serif'; g.fillText(`연서대로 ${100 + seed * 2}`, 128, 50);
  g.font = '20px "SGothicA1", "WenQuanYi Zen Hei", sans-serif'; g.fillText(`Yeonseo-daero ${100 + seed * 2}`, 128, 94);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; addrCache.set(k, t); return t;
}
// lobby tenant directory (층별 안내): a floor tag and a tenant name per line
const DIR_NAMES = ['내과의원', '수학학원', '세무회계', '치과', 'PC방', '스터디카페', '한의원', '필라테스', '법무사', '영어학원', '부동산', '노래연습장', '피부과', '태권도', '독서실'];
function directoryTex(seed, floors) {
  const c = document.createElement('canvas'); c.width = 200; c.height = 452; const g = c.getContext('2d');
  g.fillStyle = '#2a2c2e'; g.fillRect(0, 0, 200, 452); g.fillStyle = '#c8a860'; g.fillRect(0, 0, 200, 46);
  g.fillStyle = '#1a1a1a'; g.textAlign = 'center'; g.font = 'bold 24px "SGothicA1", "WenQuanYi Zen Hei", sans-serif'; g.fillText('층별 안내', 100, 31);
  const n = Math.min(10, Math.max(3, floors)), rh = 400 / n;
  for (let f = n; f >= 1; f--) { const y = 46 + (n - f) * rh; g.fillStyle = f % 2 ? '#34373a' : '#2e3134'; g.fillRect(0, y, 200, rh);
    g.fillStyle = '#c8a860'; g.textAlign = 'left'; g.font = `bold ${Math.min(22, rh * 0.5)}px "SGothicA1", sans-serif`; g.fillText(`${f}F`, 10, y + rh * 0.64);
    g.fillStyle = '#e8e6e0'; g.font = `${Math.min(20, rh * 0.45)}px "SGothicA1", "WenQuanYi Zen Hei", sans-serif`; g.fillText(f === 1 ? '근린생활시설' : DIR_NAMES[(seed * 3 + f * 7) % DIR_NAMES.length], 58, y + rh * 0.64); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// green urethane waterproofing as it looks after a few summers: recoated patches in a slightly different green,
// brushed seams, dirt streaks running to the drains, grime along the parapet; or bare weathered concrete
const roofCache = new Map();
function roofCoat(green, seed) {
  const key = `${green}|${seed % 4}`; if (roofCache.has(key)) return roofCache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); let r0 = seed % 4 * 7919 + 17; const r = () => ((r0 = (r0 * 16807) % 2147483647) / 2147483647);
  const base = green ? [58, 100, 66] : [100, 98, 92]; g.fillStyle = `rgb(${base})`; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 14; i++) { const k = (r() - 0.5) * (green ? 22 : 16); g.fillStyle = `rgba(${base.map((v, j) => Math.round(v + k + (j === 1 && green ? k * 0.4 : 0))).join(',')},0.55)`; g.fillRect(r() * 1024, r() * 1024, 80 + r() * 360, 60 + r() * 300); }
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.05})`; g.fillRect(r() * 1024, r() * 1024, 2 + r() * 8, 2 + r() * 8); }
  g.strokeStyle = `rgba(0,0,0,0.09)`; g.lineWidth = 3; for (let i = 0; i < 9; i++) { g.beginPath(); const x = r() * 1024; g.moveTo(x, 0); g.lineTo(x + (r() - 0.5) * 60, 1024); g.stroke(); }
  for (const [cx, cy] of [[60, 60], [964, 964]]) { const gr = g.createRadialGradient(cx, cy, 4, cx, cy, 240); gr.addColorStop(0, 'rgba(40,36,28,0.5)'); gr.addColorStop(1, 'rgba(40,36,28,0)'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024); }
  for (let i = 0; i < 4; i++) { const gr = [g.createLinearGradient(0, 0, 0, 70), g.createLinearGradient(0, 1024, 0, 954), g.createLinearGradient(0, 0, 70, 0), g.createLinearGradient(1024, 0, 954, 0)][i]; gr.addColorStop(0, 'rgba(30,28,22,0.45)'); gr.addColorStop(1, 'rgba(30,28,22,0)'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024); }
  for (let i = 0; i < 30; i++) { g.strokeStyle = `rgba(40,36,30,${0.05 + r() * 0.08})`; g.lineWidth = 2 + r() * 6; g.beginPath(); let x = r() * 1024, y = r() * 1024; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 80; y += (r() - 0.3) * 60; g.lineTo(x, y); } g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const n = pbr('concrete', { key: 'roofCoatN' });
  const m = new THREE.MeshStandardMaterial({ map: t, normalMap: n.normalMap, normalScale: new THREE.Vector2(green ? 0.25 : 0.8, green ? 0.25 : 0.8), roughness: green ? 0.55 : 0.92, metalness: 0 });
  roofCache.set(key, m); return m;
}

export class CityKit {
  constructor(game) { this.game = game; this.scene = game.renderer.scene; this.world = game.world; this.shopIdx = 0; this.shops = []; }

  // Solid city building (exterior only) with facade, storefront band and roof clutter.
  // faces: [{ n: [nx, nz], minY, startFloor }] get 3D windows from this.facades (Facade.js) on a plain wall
  building({ x, z, w, d, h, kind = 0, shopSide = null, seed = 1, faces = [], fplan = null, stair = false, rooftop = null }) {
    const tex = facadeTexture(kind, seed), plain = facadeTexture(kind, seed, true);
    const mk = (rx, ry, t = tex) => { const m = new THREE.MeshStandardMaterial({ map: t.clone(), roughness: 0.85, metalness: 0.05 }); m.map.repeat.set(rx, ry); m.map.needsUpdate = true; return m; };
    const roof = pbr('concrete', { color: 0x8a8a86, key: 'cityroof' });
    const F = this.facades ? faces : [];
    const has = (nx, nz) => F.find((f) => f.n[0] === nx && f.n[1] === nz);
    // Korean blocks: the faces that carry 3D windows get a photographed cladding per building kind —
    // ceramic facade tile, painted render, beige render, brick, weathered concrete (sizes = the photo's real size)
    const korea = this.facades?.style === 'korea';
    const wallMat = (len, hh) => { const [tk, size, tint] = KOREA_WALLS[(kind + seed) % KOREA_WALLS.length];
      return pbr(tk, { repeat: [len / size, hh / size], color: tint, key: `kw${tk}|${len.toFixed(1)}|${hh.toFixed(1)}` }); };
    const curtain = korea && fplan?.some((sg) => sg.style === 'korCurtain');
    const face = (len, n, hh = h) => (has(...n) ? (curtain ? pbr('metal', { color: 0x3c4248, key: 'curtainPanel' }) : korea ? wallMat(len, hh) : mk(len / 12, hh / 12, plain)) : mk(len / 12, hh / 12, tex));
    const roofKorea = korea && rooftop ? roofCoat(rooftop.green, seed) : roof;
    const mats = [face(d, [1, 0]), face(d, [-1, 0]), roofKorea, roof, face(w, [0, 1]), face(w, [0, -1])];
    const floors = Math.floor(h / 3);
    const fac = (st) => (this.facadeSet ? this.facadeSet.get(st) : this.facades);
    for (const f of F) {
      const [nx, nz] = f.n, len = nx ? d : w;
      const plan = fplan && f.plan !== false ? fplan : [{ style: 'korea', from: 0, to: floors }];
      // stairwell: the last bay of the main face carries the stair's tall window instead of room windows
      const sBay = stair && f === F[0] && !curtain ? Math.floor((len - 0.8) / 3) - 1 : -1;
      const skip = sBay >= 0 ? (i) => i === sBay : null; f.skip = skip;
      for (const sg of plan) {
        const st = Math.max(f.startFloor ?? 0, sg.from ?? 0), top = Math.min(floors, sg.to ?? floors); if (top <= st) continue;
        fac(sg.style).face({ cx: x + nx * w / 2, cz: z + nz * d / 2, nx, nz, len, floors: top, startFloor: st, minY: f.minY ?? -1, skip,
          wall: sg.style === 'korCurtain' ? 0x2c3238 : new THREE.Color(FACADE_WALLS[kind % FACADE_WALLS.length][0]).getHex(), frame: sg.style === 'korCurtain' ? 0x5a6066 : [0x8e9498, 0x3a3e42, 0xc8c8c0, 0x6a5a48][(seed + kind) % 4],
          lit: 0.03, guard: sg.style === 'korPunch' ? 0.6 : kind % 2 === 0 ? 0.55 : 0.08, ac: sg.style === 'korCurtain' ? 0 : (f.ac ?? 0.14) });
      }
      if (sBay >= 0) this.stairWindow(x + nx * w / 2, z + nz * d / 2, nx, nz, len, sBay, Math.max(2, f.startFloor ?? 2), floors);
    }
    // Korean avenue blocks: the ground floor is opened up into real shop rooms (SHOP_ROOM_DEPTH deep) behind
    // clear glass, so the block is built as an upper part over the full footprint and a lower part set back
    const open = korea && rooftop && shopSide, GH = 3.4, RD = SHOP_ROOM_DEPTH;
    let b;
    if (open) {
      const [sx, sz] = shopSide, mU = mats.map((m, i) => (i === 2 || i === 3 ? m : face(i < 2 ? d : w, [[1, 0], [-1, 0], 0, 0, [0, 1], [0, -1]][i], h - GH)));
      b = new THREE.Mesh(new THREE.BoxGeometry(w, h - GH, d), mU); b.position.set(x, GH + (h - GH) / 2, z); b.castShadow = true; b.receiveShadow = true; this.scene.add(b);
      const lw = sx ? w - RD : w, ld = sz ? d - RD : d, mL = mats.map((m, i) => (i === 2 || i === 3 ? m : face(i < 2 ? ld : lw, [[1, 0], [-1, 0], 0, 0, [0, 1], [0, -1]][i], GH)));
      const lo = new THREE.Mesh(new THREE.BoxGeometry(lw, GH, ld), mL); lo.position.set(x - sx * RD / 2, GH / 2, z - sz * RD / 2); lo.castShadow = true; lo.receiveShadow = true; this.scene.add(lo);
    } else { b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats); b.position.set(x, h / 2, z); b.castShadow = true; b.receiveShadow = true; this.scene.add(b); }
    this.world.addBoxCentered(V(x, h / 2, z), V(w, h, d), { surface: 'concrete', cover: true, walkable: false });
    if (korea && rooftop) this.koreanRoof({ x, z, w, d, h, seed, shopSide, ...rooftop });
    else {
    // parapet + rooftop units
    const par = pbr('concrete', { color: 0x9a9890, key: 'cityparapet' });
    for (const [px, pz, sx, sz] of [[0, d / 2, w, 0.3], [0, -d / 2, w, 0.3], [w / 2, 0, 0.3, d], [-w / 2, 0, 0.3, d]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(sx, 1.1, sz), par); p.position.set(x + px, h + 0.55, z + pz); this.scene.add(p); }
    const unit = pbr('metal', { color: 0x9aa0a0, key: 'ac' });
    for (let i = 0; i < 3; i++) { const u = new THREE.Mesh(new THREE.BoxGeometry(2 + (seed + i) % 3, 1.5, 2), unit); u.position.set(x + ((seed * 7 + i * 13) % 10 - 5) * w / 14, h + 0.75, z + ((seed * 3 + i * 11) % 10 - 5) * d / 14); u.castShadow = true; this.scene.add(u); }
    // stair / lift head with a door, a water tank on legs on the taller blocks, an antenna mast
    const head = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 3.4), par); const hx = x - w / 4 + (seed % 3) * w / 8, hz = z - d / 4 + (seed % 2) * d / 3;
    head.position.set(hx, h + 1.5, hz); head.castShadow = true; this.scene.add(head);
    const hcap = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.18, 3.7), roof); hcap.position.set(hx, h + 3.09, hz); this.scene.add(hcap);
    const hdoor = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 2.05), pbr('metal', { color: 0x5a6266, key: 'roofdoor' })); hdoor.position.set(hx, h + 1.03, hz + 1.71); this.scene.add(hdoor);
    if (h > 25) {
      const tank = new THREE.Group(); tank.position.set(x + w / 4 - (seed % 2) * w / 8, h, z + d / 4 - (seed % 3) * d / 8);
      const tm = pbr('paintedMetal', { color: 0x8aa0a8, key: 'roofTank' });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 2.2, 16), tm); body.position.y = 2.3; body.castShadow = true; tank.add(body);
      for (const [lx, lz] of [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.2, 0.12), unit); leg.position.set(lx, 0.6, lz); tank.add(leg); }
      this.scene.add(tank);
    }
    if (seed % 3 === 0) { const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 6, 6), unit); mast.position.set(hx + 1.2, h + 6, hz - 0.9); this.scene.add(mast); }
    }
    // storefront band facing the avenue
    if (shopSide) {
      const [nx, nz] = shopSide; const len = nx ? d : w; const lob = korea && len >= 16 ? 2.6 : 0; const rooms = []; const n = Math.max(1, Math.floor((len - lob) / 9)), seg = (len - lob) / n;
      for (let i = 0; i < n; i++) {
        const off = -len / 2 + lob + (i + 0.5) * seg; const [name, sub, col] = SHOPS[this.shopIdx++ % SHOPS.length];
        const cx = x + nx * (w / 2 + 0.02) + (nx ? 0 : off), cz = z + nz * (d / 2 + 0.02) + (nz ? 0 : off);
        { const it = SHOP_INTERIOR[name] ?? 0, shut = korea && ((this.shopIdx * 7 + seed) % 10) < 3 ? (((this.shopIdx + seed) % 3) !== 0 ? 'full' : 'half') : null;
          this.shops.push({ cx, cz, nx, nz, sw: seg - 1.2, name, sub, col: [col, '#ffffff', '#ffffff'], cat: it === 1 ? 'cafe' : it === 2 ? 'restaurant' : 'store', shut, idx: this.shopIdx }); }
        if (this.facades) {
          // shop window with the shop behind it, in an aluminium frame on a low stall riser
          if (open) {
            const glass = this._mat('shopGlassReal', () => new THREE.MeshStandardMaterial({ color: 0xb0c0c8, roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.14, depthWrite: false, envMapIntensity: 1.6 }));
            const gp = new THREE.Mesh(new THREE.PlaneGeometry(seg - 1.2, 3.0), glass); gp.position.set(cx, 1.8, cz); gp.rotation.y = Math.atan2(nx, nz); gp.renderOrder = 2; this.scene.add(gp);
            const shutS = ((this.shopIdx * 7 + seed) % 10) < 3 ? (((this.shopIdx + seed) % 3) !== 0 ? 'full' : 'half') : null;
            rooms.push({ off, sw: seg - 1.2, trade: shopTrade(name), door: (this.shopIdx % 2 ? 1 : -1) * ((seg - 1.2) / 2 - 1.15), shut: shutS });
          } else this.facades.shop(cx, 1.8, cz, Math.atan2(nx, nz), seg - 1.2, 3.0, { lit: 0.3, type: SHOP_INTERIOR[name] ?? 0 });
          const fr = pbr('metal', { color: 0x6a7074, key: 'shopframe' }), along = nx ? 0 : 1, sw = seg - 1.2;
          for (const [ox, oy, sx, sy] of [[0, 0.27, sw + 0.16, 0.14], [0, 3.33, sw + 0.16, 0.14], [-sw / 2, 1.8, 0.1, 3.2], [sw / 2, 1.8, 0.1, 3.2], [sw / 6, 1.8, 0.06, 3.0]]) {
            const m = new THREE.Mesh(new THREE.BoxGeometry(along ? sx : 0.1, sy, along ? 0.1 : sx), fr);
            m.position.set(cx + (along ? ox : nx * 0.04), oy, cz + (along ? nz * 0.04 : -ox * nx)); this.scene.add(m);
          }
          // roller shutter pulled down over some shops (evacuated street): full or half way, on guide rails
          if (this.facades.style === 'korea' && ((this.shopIdx * 7 + seed) % 10) < 3) {
            const full = ((this.shopIdx + seed) % 3) !== 0, top = 3.3, bot = full ? 0.3 : 1.7, sh = top - bot;
            const shm = pbr('corrugated', { color: 0xb8bcbc, repeat: [sw / 2, sh / 2], key: `shutter${sw.toFixed(1)}|${sh.toFixed(1)}` });
            const plate = new THREE.Mesh(new THREE.BoxGeometry(along ? sw + 0.1 : 0.03, sh, along ? 0.03 : sw + 0.1), shm);
            plate.position.set(cx + (along ? 0 : nx * 0.11), bot + sh / 2, cz + (along ? nz * 0.11 : 0)); plate.castShadow = true; this.scene.add(plate);
            const bar = new THREE.Mesh(new THREE.BoxGeometry(along ? sw + 0.1 : 0.06, 0.06, along ? 0.06 : sw + 0.1), pbr('metal', { color: 0x5a5e60, key: 'shutterbar' }));
            bar.position.set(plate.position.x, bot + 0.03, plate.position.z); this.scene.add(bar);
          }
          const riser = new THREE.Mesh(new THREE.BoxGeometry(along ? sw : 0.14, 0.3, along ? 0.14 : sw), pbr('concrete', { color: 0x5a5a58, key: 'riser' })); riser.position.set(cx, 0.15, cz); this.scene.add(riser);
        } else {
          const glass = new THREE.Mesh(new THREE.PlaneGeometry(seg - 1.2, 3.0), new THREE.MeshStandardMaterial({ color: 0x1c2328, metalness: 0.6, roughness: 0.1, emissive: 0x0a0a08 }));
          glass.position.set(cx, 1.8, cz); glass.rotation.y = Math.atan2(nx, nz); this.scene.add(glass);
        }
        if (this.facades?.style === 'korea') {
          // shop sign by trade: printed box, galvanised plate with raised letters, white acrylic in a frame, gold letters on wood
          const h0 = (seed * 13 + this.shopIdx * 7) % 97, rr = () => ((h0 * 9301 + 49297 + (this._sr = (this._sr || 0) + 1) * 233) % 233280) / 233280;
          const st = signStyleFor(name, rr), kind = st.kind === 'wall' ? 'channel' : st.kind, swd = seg - 1;
          const sp = { name, sub, font: st.font, kind, ac: col };
          if (kind === 'flex') Object.assign(sp, { bg: col, fg: '#ffffff' });
          else if (kind === 'frame') Object.assign(sp, { bg: '#f7f5ef', fg: col });
          else if (kind === 'scashi') Object.assign(sp, { bg: '#3c2a1c', fg: '#d9b45c' });
          else Object.assign(sp, { bg: rr() < 0.5 ? '#26282a' : '#3a3d40', fg: rr() < 0.5 ? '#ffffff' : col === '#1a1a1a' || col === '#2a2a2a' ? '#e8c46a' : '#ffffff' });
          const sign = tenantSign(sp, swd, 1.05, { lit: true }); sign.position.set(cx + nx * 0.02, 3.9, cz + nz * 0.02); sign.rotation.y = Math.atan2(nx, nz); this.scene.add(sign);
        } else {
          const sign = new THREE.Mesh(new THREE.BoxGeometry(seg - 1, 1.1, 0.25), [pbr('metal'), pbr('metal'), pbr('metal'), pbr('metal'), new THREE.MeshStandardMaterial({ map: signTexture(name, sub, col), roughness: 0.6 }), pbr('metal')]);
          sign.position.set(cx + nx * 0.15, 3.9, cz + nz * 0.15); sign.rotation.y = Math.atan2(nx, nz); sign.castShadow = true; this.scene.add(sign);
        }
      }
      // the rooms, and the piers / lobby block filling the set-back between them
      if (open && rooms.length) {
        const rot = Math.atan2(nx, nz), ux = Math.cos(rot), uz = -Math.sin(rot), ax = nx ? 0 : 1, az = nx ? 1 : 0, su = ax * ux + az * uz;
        const fx0 = x + nx * w / 2, fz0 = z + nz * d / 2;
        for (const rm of rooms) furnishShop(this, { ox: fx0 + ax * rm.off, oz: fz0 + az * rm.off, rot, W: rm.sw, D: RD, trade: rm.trade, door: rm.door, shut: rm.shut });
        const edges = [-len / 2]; for (const rm of rooms) edges.push(rm.off - rm.sw / 2, rm.off + rm.sw / 2); edges.push(len / 2);
        const [tk, size, tint] = KOREA_WALLS[(kind + seed) % KOREA_WALLS.length];
        for (let k = 0; k < edges.length; k += 2) { const a = edges[k], c = edges[k + 1], pw = c - a; if (pw < 0.05) continue;
          const pm = pbr(tk, { repeat: [pw / size, GH / size], color: tint, key: `pier${tk}|${pw.toFixed(2)}` });
          const pier = new THREE.Mesh(new THREE.BoxGeometry(nx ? RD : pw, GH, nx ? pw : RD), pm); pier.position.set(fx0 - nx * RD / 2 + ax * (a + c) / 2, GH / 2, fz0 - nz * RD / 2 + az * (a + c) / 2); pier.castShadow = true; pier.receiveShadow = true; this.scene.add(pier); }
        void su;
      }
      // building entrance (narrow lobby at one end): glazed doors in a dark recess, canopy with a downlight,
      // building name plate, tenant directory, road-name address plate (blue, as on every Korean building)
      if (lob) {
        const rot = Math.atan2(nx, nz), ax = nx ? 0 : 1, az = nx ? 1 : 0, o = -len / 2 + lob / 2;
        const L = (along, y, out) => [x + nx * (w / 2 + out) + ax * along, y, z + nz * (d / 2 + out) + az * along];
        const put = (geo, mat, along, y, out) => { const m = new THREE.Mesh(geo, mat); m.position.set(...L(along, y, out)); m.rotation.y = rot; this.scene.add(m); return m; };
        const dk = this._mat('lobbyDark', () => new THREE.MeshStandardMaterial({ color: 0x1c1e20, roughness: 0.8 })), st = this._mat('lobbySteel', () => new THREE.MeshStandardMaterial({ color: 0xb8bcc0, roughness: 0.3, metalness: 0.85 }));
        const gl = this._mat('lobbyGlass', () => new THREE.MeshStandardMaterial({ color: 0x9fb0b8, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.28 }));
        put(new THREE.PlaneGeometry(2.2, 2.75), this._mat('lobbyIn', () => new THREE.MeshStandardMaterial({ color: 0x3a3834, roughness: 0.8, emissive: 0x1a1814 })), o, 1.67, 0.015);
        for (const e of [-1, 1]) put(new THREE.BoxGeometry(0.1, 2.75, 0.12), st, o + e * 1.1, 1.67, 0.06);
        put(new THREE.BoxGeometry(2.3, 0.1, 0.12), st, o, 3.0, 0.06); put(new THREE.BoxGeometry(2.3, 0.06, 0.12), st, o, 2.55, 0.06);
        put(new THREE.PlaneGeometry(2.1, 2.2), gl, o, 1.42, 0.07); put(new THREE.BoxGeometry(0.04, 2.2, 0.06), st, o, 1.42, 0.07);
        for (const e of [-1, 1]) put(new THREE.CylinderGeometry(0.016, 0.016, 0.9, 6), st, o + e * 0.12, 1.25, 0.12);
        put(new THREE.BoxGeometry(2.6, 0.12, 1.0), pbr('concrete', { color: 0x8a8a86, key: 'lobbyCanopy' }), o, 3.55, 0.5);
        put(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 10), this._mat('downlight', () => new THREE.MeshStandardMaterial({ color: 0xfff6e0, emissive: 0xfff0d0, emissiveIntensity: 0.8 })), o, 3.48, 0.55);
        put(new THREE.BoxGeometry(2.2, 0.18, 1.0), pbr('concrete', { color: 0x9a9a96, key: 'lobbyStep' }), o, 0.09 + 0.06, 0.5);
        const bname = BUILDING_NAMES[seed % BUILDING_NAMES.length];
        const plate = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.32, 0.04), [st, st, st, st, new THREE.MeshStandardMaterial({ map: signTexture(bname, '', '#2a2c2e', '#e8d8a8'), roughness: 0.4, metalness: 0.4 }), st]);
        plate.position.set(...L(o, 3.8, 0.9)); plate.rotation.y = rot; plate.position.y = 3.8; this.scene.add(plate);
        const addr = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 0.02), [dk, dk, dk, dk, new THREE.MeshStandardMaterial({ map: addressTex(seed), roughness: 0.4 }), dk]);
        addr.position.set(...L(o + (lob / 2 + 0.35), 2.7, 0.012)); addr.rotation.y = rot; this.scene.add(addr);
        const dir = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.95), new THREE.MeshStandardMaterial({ map: directoryTex(seed, Math.floor(h / 3)), roughness: 0.35, metalness: 0.3, emissive: 0x181818 }));
        dir.position.set(...L(o + 0.72, 1.55, 0.08)); dir.rotation.y = rot; this.scene.add(dir);
      }
      // awning ledge
      const led = new THREE.Mesh(new THREE.BoxGeometry(nx ? 1.2 : w, 0.25, nx ? d : 1.2), pbr('concrete', { color: 0x777770, key: 'ledge' }));
      led.position.set(x + nx * (w / 2 + 0.6), 4.6, z + nz * (d / 2 + 0.6)); this.scene.add(led);
    }
    return b;
  }

  // ---------------------------------------------------------------- batching for the many small roof / stair parts
  _mat(k, f) { this._mc ||= new Map(); if (!this._mc.has(k)) this._mc.set(k, f()); return this._mc.get(k); }
  _add(geo, mat, x, y, z, ry = 0, rx = 0) {
    if (rx) geo.rotateX(rx); if (ry) geo.rotateY(ry); geo.translate(x, y, z);
    if (Array.isArray(mat)) { const idx = geo.index.array;
      for (const gr of geo.groups) { const sub = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(geo.attributes)) sub.setAttribute(k, a); sub.setIndex(Array.from(idx.slice(gr.start, gr.start + gr.count))); this._add(sub, mat[gr.materialIndex], 0, 0, 0); }
      return; }
    if (this.batchRoofs) { this._rb ||= new Map(); if (!this._rb.has(mat)) this._rb.set(mat, []); this._rb.get(mat).push(geo); }
    else { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; this.scene.add(m); }
  }
  // merge the queued parts per material and 120 m cell (so far streets still cull)
  flushRoofs() {
    const c = new THREE.Vector3();
    for (const [mat, list] of this._rb || []) {
      const cells = new Map();
      for (const g of list) { g.computeBoundingBox(); g.boundingBox.getCenter(c); const k = `${Math.floor(c.x / 120)},${Math.floor(c.z / 120)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(g); }
      for (const gs of cells.values()) { const m = new THREE.Mesh(mergeGeometries(gs), mat); m.castShadow = true; m.receiveShadow = true; this.scene.add(m); gs.forEach((g) => g.dispose()); }
    }
    this._rb = new Map();
  }
  // stairwell window: one tall glazed strip in the end bay, its panes at the half landings (offset half a storey)
  stairWindow(cx, cz, nx, nz, len, bay, from, floors) {
    const rot = Math.atan2(nx, nz), m0 = (len - Math.floor((len - 0.8) / 3) * 3) / 2, a = -len / 2 + m0 + (bay + 0.5) * 3;
    const rx = Math.cos(rot), rz = -Math.sin(rot), x = cx + rx * a, z = cz + rz * a, y0 = from * 3 - 1.2, y1 = floors * 3 - 0.6, H = y1 - y0;
    if (H < 3) return;
    const glass = this._mat('stairGlass', () => new THREE.MeshStandardMaterial({ color: 0x2a3238, roughness: 0.08, metalness: 0.7, envMapIntensity: 1.2 }));
    const alu = this._mat('stairAlu', () => new THREE.MeshStandardMaterial({ color: 0x9aa0a4, roughness: 0.4, metalness: 0.7 }));
    const trim = pbr('concrete', { color: 0xa8a69e, key: 'stairTrim' });
    const W = 1.3, o = (dx, dy, dz) => [x + rx * dx + nx * dz, dy, z + rz * dx + nz * dz];
    this._add(new THREE.PlaneGeometry(W, H), glass, ...o(0, y0 + H / 2, 0.025), rot);
    for (const sd of [-1, 1]) this._add(new THREE.BoxGeometry(0.16, H + 0.16, 0.16), trim, ...o(sd * (W / 2 + 0.08), y0 + H / 2, 0.08), rot);
    this._add(new THREE.BoxGeometry(W + 0.32, 0.14, 0.2), trim, ...o(0, y0 - 0.07, 0.1), rot);
    this._add(new THREE.BoxGeometry(W + 0.32, 0.14, 0.16), trim, ...o(0, y1 + 0.07, 0.08), rot);
    this._add(new THREE.BoxGeometry(0.05, H, 0.06), alu, ...o(0, y0 + H / 2, 0.05), rot);
    for (let y = y0 + 0.75; y < y1 - 0.2; y += 1.5) this._add(new THREE.BoxGeometry(W, 0.05, 0.06), alu, ...o(0, y, 0.05), rot);
  }

  // ---------------------------------------------------------------- Korean rooftop
  // green urethane waterproofing (or bare concrete), parapet with a coping, a stair head with its door, lift motor
  // room on the taller blocks, FRP / stainless water tanks, rows of outdoor AC units, dishes and TV masts; on some
  // low blocks a rooftop room (옥탑방) with a panel roof, pots and a laundry rack; solar panels; a church cross
  koreanRoof({ x, z, w, d, h, seed, shopSide, okt = false, solar = false, cross = false, billboard = null, rail = false, duct = false }) {
    let rs = seed * 7919 + 13; const r = () => ((rs = (rs * 16807) % 2147483647) / 2147483647);
    const [fx, fz] = shopSide || [-1, 0];        // street side
    const sgn = r() < 0.5 ? -1 : 1;              // which end the stair head sits at
    const par = pbr('concrete', { color: 0x9a9890, key: 'cityparapet' }), cap = pbr('concrete', { color: 0xb4b2aa, key: 'roofCap' });
    const render = pbr('wallConc', { color: 0xe2e0d8, key: 'roofRender' }), steel = pbr('metal', { color: 0x8a9094, key: 'ac' });
    const S = (k, o) => this._mat(k, () => new THREE.MeshStandardMaterial(o));
    // parapet 1.0 m with a coping that overhangs both sides
    for (const [px, pz, sx, sz] of [[0, d / 2 - 0.1, w, 0.2], [0, -d / 2 + 0.1, w, 0.2], [w / 2 - 0.1, 0, 0.2, d - 0.4], [-w / 2 + 0.1, 0, 0.2, d - 0.4]]) {
      this._add(new THREE.BoxGeometry(sx, 1.0, sz), par, x + px, h + 0.5, z + pz);
      this._add(new THREE.BoxGeometry(sx + (sx > sz ? 0.06 : 0.3), 0.07, sz + (sz > sx ? 0.06 : 0.3)), cap, x + px, h + 1.035, z + pz);
    }
    // local frame: a = across (street -> back), b = along the street
    const A = fx ? w : d, B = fx ? d : w, P = (a, b, y) => (fx ? [x - fx * a, y, z + b] : [x + b, y, z - fz * a]), ry = fx ? 0 : Math.PI / 2;
    // stair head at the back corner
    const hw = 3.4, hd = 3.2, hh = 2.9, ha = A / 2 - 0.2 - hd / 2, hb = sgn * (B / 2 - 0.2 - hw / 2);
    this._add(new THREE.BoxGeometry(hd, hh, hw), render, ...P(ha, hb, h + hh / 2), ry);
    this._add(new THREE.BoxGeometry(hd + 0.3, 0.18, hw + 0.3), cap, ...P(ha, hb, h + hh + 0.09), ry);
    // door on the face toward the roof, with a frame and a small light
    const door = S('roofDoor', { color: 0x5a6670, roughness: 0.5, metalness: 0.5 });
    const dB = hb - sgn * (hw / 2 + 0.012);
    this._add(new THREE.BoxGeometry(0.95, 2.05, 0.04), door, ...P(ha, dB, h + 1.03), ry);
    this._add(new THREE.BoxGeometry(1.1, 0.07, 0.07), steel, ...P(ha, dB, h + 2.1), ry);
    this._add(new THREE.BoxGeometry(0.25, 0.12, 0.1), S('roofLamp', { color: 0xf0eee0, emissive: 0x403c30, roughness: 0.3 }), ...P(ha, hb - sgn * (hw / 2 + 0.05), h + 2.45), ry);
    let topY = h + hh + 0.18;
    // lift motor room on the taller blocks
    if (h > 20) { this._add(new THREE.BoxGeometry(2.2, 2.0, 2.2), render, ...P(ha, hb, topY + 1.0), ry); this._add(new THREE.BoxGeometry(2.4, 0.14, 2.4), cap, ...P(ha, hb, topY + 2.07), ry);
      this._add(new THREE.BoxGeometry(0.9, 0.5, 0.04), S('louvre', { color: 0x6a7074, roughness: 0.6, metalness: 0.4 }), ...P(ha - 1.12, hb, topY + 1.3), ry + Math.PI / 2); topY += 2.14; }
    // lightning rod + aerial on the highest point
    this._add(new THREE.CylinderGeometry(0.02, 0.03, 2.2, 5), steel, ...P(ha, hb, topY + 1.1));
    // water: FRP tank on the stair head roof (low blocks), or a stainless panel tank on a steel stand
    const frp = S(`frp${seed % 3}`, { color: [0x6ea6c4, 0xe6e4da, 0x5e8fb0][seed % 3], roughness: 0.45, metalness: 0.05 });
    if (h <= 20) { this._add(new THREE.CylinderGeometry(0.85, 0.85, 1.5, 18), frp, ...P(ha, hb, topY + 0.85)); this._add(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 12), frp, ...P(ha, hb, topY + 1.66));
      this._add(new THREE.BoxGeometry(1.6, 0.1, 1.6), cap, ...P(ha, hb, topY + 0.05), ry); }
    else {
      const ta = ha - hd / 2 - 2.2, tb = hb; const ss = S('stainless', { color: 0xc4c8cc, roughness: 0.32, metalness: 0.85 });
      for (const [da, db] of [[-0.9, -1.3], [0.9, -1.3], [-0.9, 1.3], [0.9, 1.3]]) this._add(new THREE.BoxGeometry(0.15, 0.6, 0.15), steel, ...P(ta + da, tb + db, h + 0.3), ry);
      this._add(new THREE.BoxGeometry(2.1, 0.12, 3.0), steel, ...P(ta, tb, h + 0.66), ry);
      this._add(new THREE.BoxGeometry(2.0, 2.0, 2.9), ss, ...P(ta, tb, h + 1.72), ry);
      for (let k = -1; k <= 1; k++) this._add(new THREE.BoxGeometry(2.04, 0.04, 0.04), ss, ...P(ta, tb + k, h + 1.72 + 0.5), ry), this._add(new THREE.BoxGeometry(2.04, 0.04, 0.04), ss, ...P(ta, tb + k, h + 1.22), ry);
    }
    // outdoor AC units in a row along the back parapet, on two rails, with the pipe trunking to the edge
    const acn = Math.max(2, Math.min(9, Math.floor((B - hw - 3) / 1.05))), acS = S('acUnit', { color: 0xe2e2dc, roughness: 0.55, metalness: 0.15 }), dark = S('acGrille', { color: 0x1a1a1a, roughness: 0.9 });
    const a0 = A / 2 - 0.75, bStart = -sgn * (B / 2 - 0.9);
    for (let i = 0; i < acn; i++) { const b = bStart + sgn * i * 1.05;
      this._add(new THREE.BoxGeometry(0.34, 0.66, 0.88), acS, ...P(a0, b, h + 0.48), ry);
      const g = new THREE.CircleGeometry(0.24, 14); this._add(g, dark, ...P(a0 - 0.175, b + 0.1, h + 0.48), fx ? (fx > 0 ? Math.PI / 2 : -Math.PI / 2) : (fz > 0 ? 0 : Math.PI));
    }
    for (const db of [-0.3, 0.3]) this._add(new THREE.BoxGeometry(0.08, 0.12, acn * 1.05 + 0.3), steel, ...P(a0 + 0.0, bStart + sgn * (acn - 1) * 0.525 + db * 0, h + 0.1), ry);
    this._add(new THREE.BoxGeometry(0.12, 0.1, acn * 1.05), S('trunk', { color: 0xd8d6cc, roughness: 0.6 }), ...P(a0 + 0.32, bStart + sgn * (acn - 1) * 0.525, h + 0.85), ry);
    // dish and TV aerial
    if (r() < 0.6) { const dg = new THREE.SphereGeometry(0.4, 14, 8, 0, Math.PI * 2, 0, 0.9); dg.rotateX(-1.1); this._add(dg, S('dish', { color: 0xe8e8e4, roughness: 0.5, side: THREE.DoubleSide }), ...P(ha - hd / 2 - 0.6, hb - sgn * 1.2, h + 1.25), ry + 0.6);
      this._add(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 6), steel, ...P(ha - hd / 2 - 0.6, hb - sgn * 1.2, h + 0.55)); }
    if (r() < 0.5) { const ma = A / 2 - 2.6, mb = -sgn * (B / 2 - 1.0); this._add(new THREE.CylinderGeometry(0.03, 0.04, 4.5, 6), steel, ...P(ma, mb, h + 2.25));
      for (const yy of [3.4, 4.0]) { this._add(new THREE.BoxGeometry(0.03, 0.03, 1.6), steel, ...P(ma, mb, h + yy), ry); for (let k = -3; k <= 3; k++) this._add(new THREE.BoxGeometry(0.02, 0.02, 0.5 - Math.abs(k) * 0.05), steel, ...P(ma, mb + k * 0.21, h + yy), ry + Math.PI / 2); } }
    // roof drains at two corners
    for (const [da, db] of [[A / 2 - 0.45, B / 2 - 0.45], [-(A / 2 - 0.45), -(B / 2 - 0.45)]]) this._add(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 10), dark, ...P(da, db, h + 0.02));
    // safety rail on the coping (newer blocks)
    if (rail) for (const [px, pz, L, along] of [[0, d / 2 - 0.1, w, 1], [0, -d / 2 + 0.1, w, 1], [w / 2 - 0.1, 0, d, 0], [-w / 2 + 0.1, 0, d, 0]]) {
      for (const yy of [1.55, 2.1]) { const g = new THREE.CylinderGeometry(0.025, 0.025, L, 6); if (along) g.rotateZ(Math.PI / 2); else g.rotateX(Math.PI / 2); this._add(g, steel, x + px, h + yy, z + pz); }
      for (let t = -L / 2 + 0.2; t <= L / 2 - 0.2; t += 1.6) this._add(new THREE.BoxGeometry(0.05, 1.1, 0.05), steel, x + px + (along ? t : 0), h + 1.6, z + pz + (along ? 0 : t));
    }
    // second row of outdoor units along a side parapet, and a panel storage shed
    { const n2 = Math.max(2, Math.min(8, Math.floor((A - hd - 4) / 1.05))), b2 = -sgn * (B / 2 - 0.75);
      for (let i = 0; i < n2; i++) { const a = A / 2 - 0.4 - hd - 1.2 - i * 1.05; this._add(new THREE.BoxGeometry(0.88, 0.66, 0.34), acS, ...P(a, b2, h + 0.48), ry);
        const g = new THREE.CircleGeometry(0.24, 14); this._add(g, dark, ...P(a + 0.1, b2 + sgn * 0.175, h + 0.48), fx ? (sgn > 0 ? 0 : Math.PI) : (sgn > 0 ? Math.PI / 2 : -Math.PI / 2)); } }
    if (!okt && r() < 0.6) { const sa = 0, sb = sgn * (B / 2 - 2.0); const sh = S('shed', { color: 0xdcdcd4, roughness: 0.6, metalness: 0.2 });
      this._add(new THREE.BoxGeometry(2.0, 2.2, 2.6), sh, ...P(sa, sb, h + 1.1), ry); this._add(new THREE.BoxGeometry(2.2, 0.08, 2.8), S('shedRoof', { color: 0x8a9094, roughness: 0.5, metalness: 0.5 }), ...P(sa, sb, h + 2.24), ry);
      this._add(new THREE.BoxGeometry(0.04, 1.9, 0.9), door, ...P(sa - 1.02, sb, h + 0.95), ry); }
    // kitchen exhaust from the ground-floor restaurant: galvanised duct across the roof to a rain cap
    if (duct) { const galv = S('galv', { color: 0xaab0b4, roughness: 0.35, metalness: 0.8 }), db = -sgn * (B / 4);
      const g1 = new THREE.CylinderGeometry(0.22, 0.22, 5, 12); g1.rotateZ(Math.PI / 2); this._add(g1, galv, ...P(-A / 2 + 3.0, db, h + 1.3), ry);
      this._add(new THREE.CylinderGeometry(0.22, 0.22, 2.0, 12), galv, ...P(-A / 2 + 5.5, db, h + 2.1));
      this._add(new THREE.ConeGeometry(0.42, 0.3, 12), galv, ...P(-A / 2 + 5.5, db, h + 3.35));
      for (const da of [-A / 2 + 1.5, -A / 2 + 4.5]) this._add(new THREE.BoxGeometry(0.08, 1.1, 0.5), steel, ...P(da, db, h + 0.55), ry); }
    // rooftop billboard on a steel frame at the street edge, facing the avenue
    if (billboard) {
      const bw = Math.min(B - 6, 11), bh = 2.4, ba = -A / 2 + 1.6, bb = sgn * -1.5, base = h + 1.6;
      const sg = tenantSign(billboard, bw, bh, { lit: true }); const [sx0, , sz0] = P(ba - 0.2, bb, 0); sg.position.set(sx0, base + bh / 2, sz0);
      sg.rotation.y = fx ? (fx > 0 ? Math.PI / 2 : -Math.PI / 2) : (fz > 0 ? 0 : Math.PI); this.scene.add(sg);
      for (let t = -bw / 2 + 0.4; t <= bw / 2 - 0.3; t += (bw - 0.7) / 3) { this._add(new THREE.BoxGeometry(0.16, base + bh - h, 0.16), steel, ...P(ba + 0.1, bb + t, h + (base + bh - h) / 2), ry);
        const br = new THREE.BoxGeometry(0.08, 2.4, 0.08); br.rotateZ(0.6); this._add(br, steel, ...P(ba + 0.85, bb + t, h + 1.0), ry); this._add(new THREE.BoxGeometry(1.6, 0.1, 0.12), steel, ...P(ba + 0.8, bb + t, h + 0.05), ry); }
      this._add(new THREE.BoxGeometry(0.12, 0.12, bw), steel, ...P(ba + 0.1, bb, base - 0.05), ry); this._add(new THREE.BoxGeometry(0.12, 0.12, bw), steel, ...P(ba + 0.1, bb, base + bh), ry);
    }
    // rooftop room (옥탑방) on the street-side half: rendered block, sandwich-panel roof, window, door, pots, laundry
    if (okt) {
      const oa = -A / 2 + 3.0, ob = sgn * (B / 2 - 3.4), ow = 5.2, od = 3.6, oh = 2.5;
      this._add(new THREE.BoxGeometry(od, oh, ow), render, ...P(oa, ob, h + oh / 2), ry);
      const pc = S(`panel${seed % 3}`, { color: [0x2f5f9a, 0x3a7a4a, 0xc8642a][seed % 3], roughness: 0.55, metalness: 0.3 });
      this._add(new THREE.BoxGeometry(od + 0.6, 0.1, ow + 0.6), pc, ...P(oa, ob, h + oh + 0.18), ry, 0);
      const glass = S('oktGlass', { color: 0x30383e, roughness: 0.1, metalness: 0.6 });
      this._add(new THREE.BoxGeometry(0.04, 1.0, 1.4), glass, ...P(oa + od / 2 + 0.01, ob, h + 1.5), ry);
      this._add(new THREE.BoxGeometry(0.06, 1.1, 1.5), steel, ...P(oa + od / 2 - 0.01, ob, h + 1.5), ry);
      this._add(new THREE.BoxGeometry(0.85, 2.0, 0.04), door, ...P(oa + 0.6, ob - sgn * (ow / 2 + 0.01), h + 1.0), ry);
      const pot = S('pot', { color: 0x7a4a2a, roughness: 0.8 }), leaf = S('leaf', { color: 0x3c6a2e, roughness: 0.85 });
      for (let k = 0; k < 4; k++) { const pa = oa + od / 2 + 0.5, pb = ob - ow / 2 + 0.6 + k * 1.1; this._add(new THREE.CylinderGeometry(0.22, 0.17, 0.35, 10), pot, ...P(pa, pb, h + 0.175)); this._add(new THREE.IcosahedronGeometry(0.28, 1), leaf, ...P(pa, pb, h + 0.55)); }
      // laundry rack: two posts, a line, a few hanging cloths
      const la = oa + od / 2 + 1.6; for (const db of [-1.1, 1.1]) this._add(new THREE.CylinderGeometry(0.025, 0.025, 1.6, 6), steel, ...P(la, ob + db, h + 0.8));
      this._add(new THREE.BoxGeometry(0.02, 0.02, 2.2), steel, ...P(la, ob, h + 1.58), ry);
      const cl = [0xd8d4c8, 0x4a5a7a, 0xb84a3a, 0xe8e2c8]; for (let k = 0; k < 4; k++) this._add(new THREE.PlaneGeometry(0.42, 0.62), S(`cloth${k}`, { color: cl[k], roughness: 0.95, side: THREE.DoubleSide }), ...P(la, ob - 0.8 + k * 0.52, h + 1.26), ry + Math.PI / 2);
    }
    // solar panels on a raked steel frame, facing south (-z)
    if (solar) {
      const pv = S('pv', { color: 0x1c2638, roughness: 0.25, metalness: 0.6 });
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const [px, , pz] = P(-A / 2 + 1.8 + j * 2.2, (i - 1.5) * 1.1 - sgn * B / 5, 0);
        this._add(new THREE.BoxGeometry(1.0, 0.04, 1.65), pv, px, h + 0.75, pz, 0, -0.45); this._add(new THREE.BoxGeometry(0.05, 1.0, 0.05), steel, px, h + 0.5, pz + 0.6); this._add(new THREE.BoxGeometry(0.05, 0.5, 0.05), steel, px, h + 0.25, pz - 0.6); }
    }
    // church cross on the stair head: steel post, red-lit cross
    if (cross) {
      const red = S('crossRed', { color: 0xd01818, emissive: 0xc01010, emissiveIntensity: 0.7, roughness: 0.4 });
      this._add(new THREE.BoxGeometry(0.22, 4.6, 0.22), red, ...P(ha, hb, topY + 2.3), ry); this._add(new THREE.BoxGeometry(0.22, 0.22, 2.2), red, ...P(ha, hb, topY + 3.3), ry);
    }
  }

  // Sedan / SUV (original generic shapes). rotY in radians; collider is axis-aligned (approx).
  car({ x, z, rotY = 0, color = 0x8a8f96, kind = 'sedan', wrecked = false, collide = true, dynamic = false }) {
    const g = new THREE.Group(); g.userData.dynamic = dynamic; g.position.set(x, 0, z); g.rotation.y = rotY;
    const paint = new THREE.MeshStandardMaterial({ color: wrecked ? 0x1e1c1a : color, metalness: wrecked ? 0.1 : 0.6, roughness: wrecked ? 0.95 : 0.35 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x141c22, metalness: 0.4, roughness: 0.08 });
    const black = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
    const L = kind === 'suv' ? 4.7 : 4.5, W = 1.85, H = kind === 'suv' ? 0.9 : 0.75;
    const body = new THREE.Shape(); body.moveTo(-L / 2, 0.3); body.lineTo(L / 2, 0.3); body.lineTo(L / 2, 0.75); body.lineTo(L / 2 - 0.4, 0.3 + H); body.lineTo(-L / 2 + 0.2, 0.3 + H); body.lineTo(-L / 2, 0.75);
    const bg = new THREE.ExtrudeGeometry(body, { depth: W, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 }); bg.translate(0, 0, -W / 2); bg.rotateY(-Math.PI / 2);
    const bm = new THREE.Mesh(bg, paint); bm.castShadow = true; g.add(bm);
    const cab = new THREE.Shape(); const ch = kind === 'suv' ? 0.75 : 0.62, cl = kind === 'suv' ? 2.8 : 2.4, cz0 = kind === 'suv' ? -1.6 : -1.3;
    cab.moveTo(cz0, 0); cab.lineTo(cz0 + cl, 0); cab.lineTo(cz0 + cl - 0.7, ch); cab.lineTo(cz0 + 0.35, ch);
    const cg = new THREE.ExtrudeGeometry(cab, { depth: W - 0.2, bevelEnabled: false }); cg.translate(0, 0.3 + H, -(W - 0.2) / 2); cg.rotateY(-Math.PI / 2);
    g.add(new THREE.Mesh(cg, wrecked ? black : glass));
    const roof = new THREE.Mesh(new THREE.BoxGeometry(W - 0.15, 0.06, cl - 1.15), paint); roof.position.set(0, 0.3 + H + ch, -(cz0 + cl / 2 - 0.15)); g.add(roof);
    const wg = new THREE.CylinderGeometry(0.33, 0.33, 0.24, 14); wg.rotateZ(Math.PI / 2);
    for (const [sx, sz] of [[-1, 1.4], [1, 1.4], [-1, -1.4], [1, -1.4]]) { const wm = new THREE.Mesh(wg, black); wm.position.set(sx * (W / 2 - 0.05), 0.33, Math.sign(sz) * (L / 2 - 0.85)); g.add(wm); }
    const lamp = new THREE.MeshStandardMaterial({ color: 0xffeecc, emissive: wrecked ? 0 : 0x221a10 });
    for (const s of [-1, 1]) { const hl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.04), lamp); hl.position.set(s * 0.6, 0.65, L / 2 + 0.02); g.add(hl); const tl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.04), new THREE.MeshStandardMaterial({ color: 0x7a0a0a })); tl.position.set(s * 0.6, 0.7, -L / 2 - 0.02); g.add(tl); }
    if (wrecked) { g.rotation.z = (Math.random() - 0.5) * 0.08; }
    this.scene.add(g);
    if (collide) {
      const c = Math.abs(Math.cos(rotY)), s = Math.abs(Math.sin(rotY));
      const sx = W * c + L * s, sz = W * s + L * c;
      g.userData.collider = this.world.addBoxCentered(V(x, 0.75, z), V(sx * 0.92, 1.5, sz * 0.92), { surface: 'metal', cover: true });
    }
    return g;
  }

  bus({ x, z, rotY = 0, color = 0x2f7a4a }) {
    const g = new THREE.Group(); g.userData.dynamic = true; g.position.set(x, 0, z); g.rotation.y = rotY;
    const paint = new THREE.MeshStandardMaterial({ color, metalness: 0.4, roughness: 0.45 }), white = new THREE.MeshStandardMaterial({ color: 0xe8e8e2, metalness: 0.3, roughness: 0.5 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x121a20, metalness: 0.5, roughness: 0.08 }), black = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
    const add = (geo, m, px, py, pz) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); o.castShadow = true; g.add(o); return o; };
    add(new THREE.BoxGeometry(2.5, 1.3, 11), paint, 0, 1.0, 0); add(new THREE.BoxGeometry(2.5, 1.2, 11), white, 0, 2.25, 0); add(new THREE.BoxGeometry(2.4, 0.15, 10.9), white, 0, 2.92, 0);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.02, 0.95, 9.6), glass, s * 1.26, 2.2, -0.3);
    add(new THREE.BoxGeometry(2.3, 1.5, 0.04), glass, 0, 2.0, 5.51);
    const door = add(new THREE.BoxGeometry(0.03, 2.0, 1.1), glass, 1.27, 1.45, 3.6);
    const wg = new THREE.CylinderGeometry(0.5, 0.5, 0.3, 16); wg.rotateZ(Math.PI / 2);
    g.userData.wheels = [];
    for (const [sx, sz] of [[-1, 3.6], [1, 3.6], [-1, -3.3], [1, -3.3]]) g.userData.wheels.push(add(wg, black, sx * 1.15, 0.5, sz));
    const sign = add(new THREE.BoxGeometry(1.6, 0.3, 0.04), new THREE.MeshBasicMaterial({ map: signTexture('대피 · 연서시청', '', '#111', '#ffb000'), toneMapped: false }), 0, 2.75, 5.53);
    this.scene.add(g); g.userData.door = door;
    return g;
  }

  trafficLight(x, z, rotY = 0) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY;
    const m = pbr('paintedMetal', { color: 0x4a4e50, key: 'tl' });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 6, 8), m); pole.position.y = 3; g.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 5), m); arm.position.set(0, 5.8, 2.5); g.add(arm);
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, 0.3), new THREE.MeshStandardMaterial({ color: 0x1a1a1a })); box.position.set(0, 5.6, 4.6); g.add(box);
    for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), new THREE.MeshStandardMaterial({ color: 0x222222 })); l.position.set(-0.35 + i * 0.35, 5.6, 4.76); g.add(l); } // dark (blackout)
    this.scene.add(g); this.world.addBoxCentered(V(x, 3, z), V(0.3, 6, 0.3), { surface: 'metal', walkable: false });
  }

  busShelter(x, z, rotY = 0) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY;
    const m = pbr('metal', { color: 0x777a7a, key: 'shelter' });
    const glass = new THREE.MeshStandardMaterial({ color: 0x8aa0a8, transparent: true, opacity: 0.3, roughness: 0.1, side: THREE.DoubleSide });
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4, 0.12, 1.8), m); roof.position.set(0, 2.6, 0); g.add(roof);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.2), glass); back.position.set(0, 1.4, -0.85); g.add(back);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.6, 0.08), m); p.position.set(s * 1.95, 1.3, -0.85); g.add(p); }
    const bench = new THREE.Mesh(new THREE.BoxGeometry(3, 0.08, 0.45), m); bench.position.set(0, 0.5, -0.5); g.add(bench);
    for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.46, 0.32), m); leg.position.set(s * 1.3, 0.23, -0.52); g.add(leg); }
    this.scene.add(g);
  }

  // road paint: dashed lane lines and zebra crossings (thin unlit planes)
  laneLine(x, z0, z1, { dashed = true, color = 0xe8e2d0, width = 0.15, alongX = false } = {}) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -3 });
    const len = Math.abs(z1 - z0); const step = dashed ? 6 : len; const seg = dashed ? 3 : len;
    for (let t = 0; t < len; t += step) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(width, seg), m); p.rotation.x = -Math.PI / 2;
      const c = Math.min(z0, z1) + t + seg / 2; if (alongX) { p.rotation.z = Math.PI / 2; p.position.set(c, 0.02, x); } else p.position.set(x, 0.02, c);
      this.scene.add(p);
    }
  }
  crosswalk(x, z, width, alongX = false) {
    const m = new THREE.MeshStandardMaterial({ color: 0xe6e0d0, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -3 });
    for (let i = -width / 2; i < width / 2; i += 1.2) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 3.5), m); p.rotation.x = -Math.PI / 2;
      if (alongX) p.position.set(x, 0.021, z + i); else { p.rotation.z = Math.PI / 2; p.position.set(x + i, 0.021, z); }
      this.scene.add(p);
    }
  }
  subwayEntrance(x, z, rotY, label) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY;
    const m = pbr('metal', { color: 0x6a7a80, key: 'subway' });
    const glass = new THREE.MeshStandardMaterial({ color: 0x6a8890, transparent: true, opacity: 0.35, roughness: 0.1, side: THREE.DoubleSide });
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.15, 6), glass); roof.position.set(0, 2.9, 0); g.add(roof);
    for (const [px, pz] of [[-1.6, -2.9], [1.6, -2.9], [-1.6, 2.9], [1.6, 2.9]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.9, 0.1), m); p.position.set(px, 1.45, pz); g.add(p); }
    for (const s of [-1, 1]) { const wall = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.1, 6), pbr('concrete', { key: 'subwall' })); wall.position.set(s * 1.65, 0.55, 0); g.add(wall); }
    // stairs going down (visual) + dark opening
    const step = pbr('concrete', { color: 0x9a9a96, key: 'steps' });
    for (let i = 0; i < 8; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.18, 0.6), step); st.position.set(0, -0.09 - i * 0.18, 2.4 - i * 0.6); g.add(st); }
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 6), new THREE.MeshBasicMaterial({ color: 0x050505 })); hole.rotation.x = -Math.PI / 2; hole.position.set(0, -1.5, -0.6); g.add(hole);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.5, 0.1), new THREE.MeshBasicMaterial({ map: signTexture(label, 'YEONSEO STN · EXIT 3', '#2a5aa8'), toneMapped: false }));
    sign.position.set(0, 3.225, 2.95); g.add(sign);   // standing on the front edge of the canopy
    this.scene.add(g);
    for (const s of [-1, 1]) { const off = new THREE.Vector3(s * 1.65, 0, 0).applyAxisAngle(V(0, 1, 0), rotY); this.world.addBoxCentered(V(x + off.x, 0.55, z + off.z), Math.abs(Math.sin(rotY)) > 0.5 ? V(6, 1.1, 0.15) : V(0.15, 1.1, 6), { surface: 'concrete' }); }
    return g;
  }
}

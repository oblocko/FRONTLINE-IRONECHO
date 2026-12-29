// Urban asset kit (procedural, original designs): building facades with window
// grids, storefront signage, sedans/SUVs, city bus, traffic lights, bus shelter,
// lane markings and crosswalks, subway entrance canopy.
import * as THREE from 'three';
import { pbr } from '../render/TextureFactory.js';
import { tenantSign, signStyleFor } from './korea/Signs.js';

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

export class CityKit {
  constructor(game) { this.game = game; this.scene = game.renderer.scene; this.world = game.world; this.shopIdx = 0; this.shops = []; }

  // Solid city building (exterior only) with facade, storefront band and roof clutter.
  // faces: [{ n: [nx, nz], minY, startFloor }] get 3D windows from this.facades (Facade.js) on a plain wall
  building({ x, z, w, d, h, kind = 0, shopSide = null, seed = 1, faces = [] }) {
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
    const face = (len, n) => (has(...n) ? (korea ? wallMat(len, h) : mk(len / 12, h / 12, plain)) : mk(len / 12, h / 12, tex));
    const mats = [face(d, [1, 0]), face(d, [-1, 0]), roof, roof, face(w, [0, 1]), face(w, [0, -1])];
    const floors = Math.floor(h / 3);
    for (const f of F) {
      const [nx, nz] = f.n, len = nx ? d : w;
      this.facades.face({ cx: x + nx * w / 2, cz: z + nz * d / 2, nx, nz, len, floors, startFloor: f.startFloor ?? 0, minY: f.minY ?? -1,
        wall: new THREE.Color(FACADE_WALLS[kind % FACADE_WALLS.length][0]).getHex(), frame: [0x8e9498, 0x3a3e42, 0xc8c8c0, 0x6a5a48][(seed + kind) % 4],
        lit: 0.03, guard: kind % 2 === 0 ? 0.55 : 0.08, ac: f.ac ?? 0.14 });
    }
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats); b.position.set(x, h / 2, z); b.castShadow = true; b.receiveShadow = true; this.scene.add(b);
    this.world.addBoxCentered(V(x, h / 2, z), V(w, h, d), { surface: 'concrete', cover: true, walkable: false });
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
    // storefront band facing the avenue
    if (shopSide) {
      const [nx, nz] = shopSide; const len = nx ? d : w; const n = Math.max(1, Math.floor(len / 9));
      for (let i = 0; i < n; i++) {
        const off = -len / 2 + (i + 0.5) * len / n; const [name, sub, col] = SHOPS[this.shopIdx++ % SHOPS.length];
        const cx = x + nx * (w / 2 + 0.02) + (nx ? 0 : off), cz = z + nz * (d / 2 + 0.02) + (nz ? 0 : off);
        { const it = SHOP_INTERIOR[name] ?? 0; this.shops.push({ cx, cz, nx, nz, sw: len / n - 1.2, name, sub, col: [col, '#ffffff', '#ffffff'], cat: it === 1 ? 'cafe' : it === 2 ? 'restaurant' : 'store' }); }
        if (this.facades) {
          // shop window with the shop behind it, in an aluminium frame on a low stall riser
          this.facades.shop(cx, 1.8, cz, Math.atan2(nx, nz), len / n - 1.2, 3.0, { lit: 0.3, type: SHOP_INTERIOR[name] ?? 0 });
          const fr = pbr('metal', { color: 0x6a7074, key: 'shopframe' }), along = nx ? 0 : 1, sw = len / n - 1.2;
          for (const [ox, oy, sx, sy] of [[0, 0.27, sw + 0.16, 0.14], [0, 3.33, sw + 0.16, 0.14], [-sw / 2, 1.8, 0.1, 3.2], [sw / 2, 1.8, 0.1, 3.2], [sw / 6, 1.8, 0.06, 3.0]]) {
            const m = new THREE.Mesh(new THREE.BoxGeometry(along ? sx : 0.1, sy, along ? 0.1 : sx), fr);
            m.position.set(cx + (along ? ox : nx * 0.04), oy, cz + (along ? nz * 0.04 : -ox * nx)); this.scene.add(m);
          }
          // roller shutter pulled down over some shops (evacuated street): full or half way, on guide rails
          if (this.facades.style === 'korea' && ((this.shopIdx * 7 + seed) % 10) < 4) {
            const full = ((this.shopIdx + seed) % 3) !== 0, top = 3.3, bot = full ? 0.3 : 1.7, sh = top - bot;
            const shm = pbr('corrugated', { color: 0xb8bcbc, repeat: [sw / 2, sh / 2], key: `shutter${sw.toFixed(1)}|${sh.toFixed(1)}` });
            const plate = new THREE.Mesh(new THREE.BoxGeometry(along ? sw + 0.1 : 0.03, sh, along ? 0.03 : sw + 0.1), shm);
            plate.position.set(cx + (along ? 0 : nx * 0.11), bot + sh / 2, cz + (along ? nz * 0.11 : 0)); plate.castShadow = true; this.scene.add(plate);
            const bar = new THREE.Mesh(new THREE.BoxGeometry(along ? sw + 0.1 : 0.06, 0.06, along ? 0.06 : sw + 0.1), pbr('metal', { color: 0x5a5e60, key: 'shutterbar' }));
            bar.position.set(plate.position.x, bot + 0.03, plate.position.z); this.scene.add(bar);
          }
          const riser = new THREE.Mesh(new THREE.BoxGeometry(along ? sw : 0.14, 0.3, along ? 0.14 : sw), pbr('concrete', { color: 0x5a5a58, key: 'riser' })); riser.position.set(cx, 0.15, cz); this.scene.add(riser);
        } else {
          const glass = new THREE.Mesh(new THREE.PlaneGeometry(len / n - 1.2, 3.0), new THREE.MeshStandardMaterial({ color: 0x1c2328, metalness: 0.6, roughness: 0.1, emissive: 0x0a0a08 }));
          glass.position.set(cx, 1.8, cz); glass.rotation.y = Math.atan2(nx, nz); this.scene.add(glass);
        }
        if (this.facades?.style === 'korea') {
          // shop sign by trade: printed box, galvanised plate with raised letters, white acrylic in a frame, gold letters on wood
          const h0 = (seed * 13 + this.shopIdx * 7) % 97, rr = () => ((h0 * 9301 + 49297 + (this._sr = (this._sr || 0) + 1) * 233) % 233280) / 233280;
          const st = signStyleFor(name, rr), kind = st.kind === 'wall' ? 'channel' : st.kind, swd = len / n - 1;
          const sp = { name, sub, font: st.font, kind, ac: col };
          if (kind === 'flex') Object.assign(sp, { bg: col, fg: '#ffffff' });
          else if (kind === 'frame') Object.assign(sp, { bg: '#f7f5ef', fg: col });
          else if (kind === 'scashi') Object.assign(sp, { bg: '#3c2a1c', fg: '#d9b45c' });
          else Object.assign(sp, { bg: rr() < 0.5 ? '#26282a' : '#3a3d40', fg: rr() < 0.5 ? '#ffffff' : col === '#1a1a1a' || col === '#2a2a2a' ? '#e8c46a' : '#ffffff' });
          const sign = tenantSign(sp, swd, 1.05, { lit: true }); sign.position.set(cx + nx * 0.02, 3.9, cz + nz * 0.02); sign.rotation.y = Math.atan2(nx, nz); this.scene.add(sign);
        } else {
          const sign = new THREE.Mesh(new THREE.BoxGeometry(len / n - 1, 1.1, 0.25), [pbr('metal'), pbr('metal'), pbr('metal'), pbr('metal'), new THREE.MeshStandardMaterial({ map: signTexture(name, sub, col), roughness: 0.6 }), pbr('metal')]);
          sign.position.set(cx + nx * 0.15, 3.9, cz + nz * 0.15); sign.rotation.y = Math.atan2(nx, nz); sign.castShadow = true; this.scene.add(sign);
        }
      }
      // awning ledge
      const led = new THREE.Mesh(new THREE.BoxGeometry(nx ? 1.2 : w, 0.25, nx ? d : 1.2), pbr('concrete', { color: 0x777770, key: 'ledge' }));
      led.position.set(x + nx * (w / 2 + 0.6), 4.6, z + nz * (d / 2 + 0.6)); this.scene.add(led);
    }
    return b;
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

// Real 3D shop rooms behind the ground-floor glass of the Korean avenue (M02).
// The room is a box W wide, D deep, 3.25 m high; local frame: x across the shop front, y up, z out of the
// glass (the room runs from z = 0 back to z = -D). Everything is queued through kit._add (batched per material).
// The trade decides the fit-out, as on a real street: fridges and gondolas in a convenience store, counter and
// small tables in a cafe, stainless tables and stools in a restaurant, mirror stations in a salon, ...
// Shop lighting is faked with a little emissive on the interior materials (no real lights per shop).
import * as THREE from 'three';

export const shopTrade = (n) => /편의점/.test(n) ? 'cvs' : /치킨|분식|국밥|족발/.test(n) ? 'food' : /카페|커피|빵/.test(n) ? 'cafe' : /플라워/.test(n) ? 'flower'
  : /약국/.test(n) ? 'pharmacy' : /치과|내과/.test(n) ? 'clinic' : /폰/.test(n) ? 'phone' : /중개사/.test(n) ? 'realty' : /헤어/.test(n) ? 'salon'
  : /다이소/.test(n) ? 'mart' : /안경/.test(n) ? 'optic' : /신협/.test(n) ? 'bank' : /정육/.test(n) ? 'meat' : /세탁/.test(n) ? 'laundry' : 'mart';

// ------------------------------------------------------------------ canvas textures (cached)
const texCache = new Map();
function ctex(key, w, h, draw) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; texCache.set(key, t); return t;
}
let rs = 12345; const rnd = () => ((rs = (rs * 16807) % 2147483647) / 2147483647);
const PACK = ['#d8261c', '#f2d24a', '#1d4f9a', '#2a8a4a', '#f4f0e8', '#e87a2a', '#7a2a7a', '#2a2a2a', '#c8a878', '#5ab4d8'];
// shelf face: 4 shelves of packs, price strips, the odd gap
const goodsTex = (pale) => ctex(`goods${pale}`, 512, 256, (g, W, H) => {
  g.fillStyle = '#e8e8e4'; g.fillRect(0, 0, W, H);
  for (let r = 0; r < 4; r++) { const y0 = r * 64; let x = 2;
    while (x < W) { const w = 10 + rnd() * 26, h = 30 + rnd() * 26; if (rnd() < 0.06) { x += w; continue; }
      g.fillStyle = pale && rnd() < 0.6 ? '#f2f2ee' : PACK[Math.floor(rnd() * PACK.length)]; g.fillRect(x, y0 + 58 - h, w - 1, h);
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x + 2, y0 + 62 - h, w - 5, 4); x += w; }
    g.fillStyle = '#b8bcc0'; g.fillRect(0, y0 + 58, W, 6); g.fillStyle = '#f4e64a'; for (let x = 8; x < W; x += 46) g.fillRect(x, y0 + 59, 14, 4); }
});
// walk-in fridge: glass doors with lit bottle rows behind
const fridgeTex = () => ctex('fridge', 512, 256, (g, W, H) => {
  g.fillStyle = '#20262a'; g.fillRect(0, 0, W, H);
  for (let d = 0; d < 6; d++) { const x0 = d * W / 6 + 4, dw = W / 6 - 8;
    for (let r = 0; r < 5; r++) { const y0 = 10 + r * 48; g.fillStyle = '#e8eef0'; g.fillRect(x0, y0 + 40, dw, 3);
      for (let x = x0 + 2; x < x0 + dw - 6; x += 9) { g.fillStyle = PACK[Math.floor(rnd() * PACK.length)]; g.fillRect(x, y0 + 14 + rnd() * 6, 7, 26); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(x + 1, y0 + 16, 2, 20); } }
    g.strokeStyle = '#9aa0a4'; g.lineWidth = 4; g.strokeRect(x0 - 2, 2, dw + 4, H - 4); g.fillStyle = '#c0c4c8'; g.fillRect(x0 + dw - 8, H * 0.35, 4, H * 0.3); }
  g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(0, 0, W, H);
});
// menu board (cafe / restaurant) in display fonts
const menuTex = (kind) => ctex(`menu${kind}`, 512, 192, (g, W, H) => {
  const cafe = kind === 'cafe'; g.fillStyle = cafe ? '#1e1a16' : '#f4f0e4'; g.fillRect(0, 0, W, H);
  const items = cafe ? [['아메리카노', '2,000'], ['카페라떼', '2,800'], ['바닐라라떼', '3,300'], ['카푸치노', '3,000'], ['딸기라떼', '3,800'], ['아이스티', '2,500']]
    : [['순대국밥', '9,000'], ['김치찌개', '8,000'], ['된장찌개', '8,000'], ['제육볶음', '9,500'], ['비빔밥', '8,500'], ['공기밥', '1,000']];
  g.fillStyle = cafe ? '#e8d8b8' : '#c23a2a'; g.font = '30px "SBlackHanSans", sans-serif'; g.textAlign = 'center'; g.fillText(cafe ? 'MENU' : '메 뉴', W / 2, 36);
  g.font = '22px "SDoHyeon", sans-serif';
  items.forEach(([a, p], i) => { const x = i < 3 ? 30 : W / 2 + 20, y = 80 + (i % 3) * 38; g.fillStyle = cafe ? '#f0ece4' : '#222'; g.textAlign = 'left'; g.fillText(a, x, y); g.textAlign = 'right'; g.fillText(p, x + W / 2 - 60, y); });
});
// lit poster wall (phone shop) / product lightbox
const promoTex = () => ctex('promo', 512, 256, (g, W, H) => {
  const cols = ['#7a2a7a', '#1d4f9a', '#d8261c'];
  for (let i = 0; i < 3; i++) { const x0 = i * W / 3; const gr = g.createLinearGradient(x0, 0, x0, H); gr.addColorStop(0, cols[i]); gr.addColorStop(1, '#111'); g.fillStyle = gr; g.fillRect(x0 + 4, 4, W / 3 - 8, H - 8);
    g.fillStyle = '#e8e8ec'; g.fillRect(x0 + W / 6 - 28, 70, 56, 110); g.fillStyle = '#20242a'; g.fillRect(x0 + W / 6 - 24, 76, 48, 98);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '28px "SBlackHanSans", sans-serif'; g.fillText(['최신폰', '0원', '5G'][i], x0 + W / 6, 44); g.font = '16px "SGothicA1", sans-serif'; g.fillText('개통 상담 환영', x0 + W / 6, 214); }
});
// wall map / frames display / clothes
const mapTex = () => ctex('map', 256, 192, (g, W, H) => { g.fillStyle = '#e8e4d4'; g.fillRect(0, 0, W, H); g.strokeStyle = '#c8b890'; g.lineWidth = 6; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(rnd() * W, 0); g.lineTo(rnd() * W, H); g.stroke(); }
  g.fillStyle = '#9ac0e0'; g.beginPath(); g.ellipse(W * 0.7, H * 0.7, 60, 22, 0.4, 0, 7); g.fill(); g.fillStyle = '#d8261c'; for (let i = 0; i < 14; i++) g.fillRect(rnd() * W, rnd() * H, 6, 6); g.strokeStyle = '#3a2a1a'; g.lineWidth = 8; g.strokeRect(0, 0, W, H); });
const framesTex = () => ctex('frames', 512, 256, (g, W, H) => { g.fillStyle = '#f0f0ee'; g.fillRect(0, 0, W, H);
  for (let r = 0; r < 6; r++) for (let c = 0; c < 10; c++) { const x = 14 + c * 50, y = 14 + r * 40; g.strokeStyle = ['#222', '#6a4a2a', '#8a8a8e', '#1d3f7a'][(r + c) % 4]; g.lineWidth = 3; g.beginPath(); g.ellipse(x + 10, y + 12, 9, 7, 0, 0, 7); g.ellipse(x + 30, y + 12, 9, 7, 0, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x + 19, y + 12); g.lineTo(x + 21, y + 12); g.stroke(); g.fillStyle = '#c8c8cc'; g.fillRect(x - 2, y + 26, 44, 3); } });
const meatTex = () => ctex('meat', 512, 128, (g, W, H) => { g.fillStyle = '#e8eaec'; g.fillRect(0, 0, W, H); for (let i = 0; i < 16; i++) { const x = 8 + i * 31; g.fillStyle = '#fafafa'; g.fillRect(x, 30, 27, 70);
  g.fillStyle = ['#b8283a', '#c84a4a', '#a8202a', '#d86a6a'][i % 4]; g.fillRect(x + 3, 40, 21, 50); g.fillStyle = 'rgba(255,240,230,0.6)'; for (let k = 0; k < 4; k++) g.fillRect(x + 3, 46 + k * 11, 21, 2); g.fillStyle = '#222'; g.font = '11px sans-serif'; g.fillText(`${(1 + i % 5) * 1000 + 900}`, x + 1, 112); } });

// ------------------------------------------------------------------ the room
export function furnishShop(kit, { ox, oz, rot, W, D, trade, door = 0, shut = null }) {
  const H = 3.25, c = Math.cos(rot), s = Math.sin(rot), nx = s, nz = c, ux = c, uz = -s;
  // add a geometry given in shop-local coordinates
  const put = (geo, mat, lx, y, lz, ry = 0) => { if (ry) geo.rotateY(ry); geo.rotateY(rot); kit._add(geo, mat, ox + ux * lx + nx * lz, y, oz + uz * lx + nz * lz); };
  const L = (k, col, { glow = 0.07, ...o } = {}) => kit._mat(`si|${k}`, () => new THREE.MeshStandardMaterial({ color: col, roughness: 0.6, emissive: new THREE.Color(col).multiplyScalar(glow), ...o }));
  const T = (k, map, { lit = 0.22, ...o } = {}) => kit._mat(`si|${k}`, () => new THREE.MeshStandardMaterial({ map, roughness: 0.55, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: lit, ...o }));
  const F0 = 0.17;                                         // floor level
  const box = (w, h, d, mat, x, y, z, ry) => put(new THREE.BoxGeometry(w, h, d), mat, x, y, z, ry);
  const cyl = (r, h, mat, x, y, z, seg = 12) => put(new THREE.CylinderGeometry(r, r, h, seg), mat, x, y, z);
  // shell: floor, dropped ceiling with lights, painted walls
  const floorMat = { cafe: L('woodFloor', 0x8a6444, { roughness: 0.5 }), food: L('tileFloor', 0x9a968c), salon: L('darkFloor', 0x3a3836, { roughness: 0.3 }), realty: L('carpet', 0x5a5e66, { roughness: 0.95 }) }[trade] || L('vinylFloor', 0xa8a6a0, { roughness: 0.35 });
  const wallMat = { cafe: L('cafeWall', 0xd8ccb8), food: L('foodWall', 0xd4cebc, { glow: 0.03 }), salon: L('salonWall', 0x2e2e30), meat: L('tileWhite', 0xd8d8d4, { glow: 0.03 }), bank: L('bankWall', 0xdcdcd8) }[trade] || L('wallWhite', 0xcfcdc6, { glow: 0.03 });
  put(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), floorMat, 0, F0, -D / 2);
  put(new THREE.PlaneGeometry(W, D).rotateX(Math.PI / 2), L('ceil', 0xd4d4d0, { glow: 0.06 }), 0, H, -D / 2);
  put(new THREE.PlaneGeometry(W, H - F0), wallMat, 0, (H + F0) / 2, -D + 0.01);
  for (const e of [-1, 1]) put(new THREE.PlaneGeometry(D, H - F0).rotateY(-e * Math.PI / 2), wallMat, e * (W / 2 - 0.01), (H + F0) / 2, -D / 2);
  box(W, 0.12, 0.02, L('skirt', 0x4a4a48), 0, F0 + 0.06, -D + 0.02);
  // ceiling lights: LED panels (stores), downlights (cafe / salon / restaurant)
  const lightM = kit._mat('si|light', () => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff8ec, emissiveIntensity: shut === 'full' ? 0 : 1.6 }));
  if (['cafe', 'salon', 'food', 'realty'].includes(trade)) { for (let x = -W / 2 + 1; x < W / 2 - 0.5; x += 1.6) for (let z = -1; z > -D + 0.5; z -= 1.8) put(new THREE.CircleGeometry(0.09, 12).rotateX(Math.PI / 2), lightM, x, H - 0.005, z); }
  else for (let z = -0.9; z > -D + 0.4; z -= 1.5) put(new THREE.PlaneGeometry(W - 1.2, 0.14).rotateX(Math.PI / 2), lightM, 0, H - 0.005, z);
  const steel = L('steel', 0xc0c4c8, { metalness: 0.7, roughness: 0.3, glow: 0.05 }), white = L('fixWhite', 0xf2f2ee), dark = L('fixDark', 0x2a2c2e), wood = L('fixWood', 0x9a7450, { roughness: 0.5 });
  const shelfFront = T('goods', goodsTex(false)), shelfPale = T('goodsPale', goodsTex(true));
  // a shelf unit: shelf faces on the long sides (BoxGeometry face order +x,-x,+y,-y,+z,-z)
  const gondola = (len, h, x, z, along = false, face = shelfFront) => { const g = new THREE.BoxGeometry(along ? 0.9 : len, h, along ? len : 0.9);
    const m = along ? [face, face, white, white, white, white] : [white, white, white, white, face, face]; put(g, m, x, F0 + h / 2, z); };
  const wallShelf = (len, h, x, z, face = shelfFront) => { put(new THREE.BoxGeometry(len, h, 0.45), [white, white, white, white, face, white], x, F0 + h / 2, z); };
  const counter = (w, x, z, top = white, body = white) => { box(w, 0.05, 0.62, top, x, F0 + 1.0, z); box(w - 0.04, 0.97, 0.58, body, x, F0 + 0.49, z); };
  const chair = (x, z, ry, mat) => { box(0.42, 0.04, 0.42, mat, x, F0 + 0.45, z, ry); const bx = Math.sin(ry) * -0.19, bz = Math.cos(ry) * -0.19; box(0.42, 0.42, 0.04, mat, x + bx, F0 + 0.68, z + bz, ry);
    for (const [a, b] of [[-0.17, -0.17], [0.17, -0.17], [0.17, 0.17], [-0.17, 0.17]]) box(0.03, 0.43, 0.03, dark, x + a, F0 + 0.215, z + b); };
  const stool = (x, z, mat) => { cyl(0.17, 0.04, mat, x, F0 + 0.45, z); for (const [a, b] of [[-0.11, -0.11], [0.11, -0.11], [0.11, 0.11], [-0.11, 0.11]]) box(0.025, 0.44, 0.025, mat, x + a, F0 + 0.22, z + b); };
  const plant = (x, z, h = 1.2) => { cyl(0.2, 0.4, L('potC', 0xe6e2d8), x, F0 + 0.2, z); put(new THREE.IcosahedronGeometry(0.32, 1), L('leafC', 0x3e6a32), x, F0 + h, z); cyl(0.025, h - 0.5, wood, x, F0 + 0.4 + (h - 0.5) / 2, z, 6); };
  const keep = (x) => Math.abs(x - door) < 1.1;   // keep the doorway clear
  const back = -D + 0.3;

  if (trade === 'cvs' || trade === 'mart') {
    if (trade === 'cvs') { put(new THREE.BoxGeometry(W - 0.6, 2.1, 0.7), [white, white, white, white, T('fridge', fridgeTex(), { lit: 0.55, roughness: 0.15 }), white], 0, F0 + 1.05, -D + 0.35); }
    else wallShelf(W - 0.6, 2.0, 0, -D + 0.23);
    for (const e of [-1, 1]) put(new THREE.BoxGeometry(0.45, 1.9, D - 2.2), [white, white, white, white, white, white].map((m, i) => (i === (e > 0 ? 1 : 0) ? shelfFront : m)), e * (W / 2 - 0.23), F0 + 0.95, -D / 2 - 0.4);
    const rows = trade === 'mart' ? [-W / 4, W / 4] : [0]; for (const gx of rows) if (!keep(gx)) gondola(D - 3.4, 1.45, gx, -D / 2 - 0.2, true);
    const cx = -Math.sign(door || 1) * (W / 2 - 1.6); counter(2.2, cx, -1.0); box(0.35, 0.3, 0.25, dark, cx - 0.5, F0 + 1.18, -1.0); box(0.28, 0.2, 0.03, L('screen', 0x3a6a9a, { glow: 0.6 }), cx + 0.3, F0 + 1.2, -0.85);
    if (trade === 'cvs') put(new THREE.BoxGeometry(1.8, 1.0, 0.3), [white, white, white, white, shelfFront, white], cx, F0 + 1.75, -1.5);   // cigarettes / goods behind the till
  } else if (trade === 'cafe') {
    counter(W * 0.55, W * 0.12, back + 0.9, wood, L('cafeCounter', 0x3a2c22)); box(0.55, 0.45, 0.45, steel, W * 0.12 - 0.6, F0 + 1.25, back + 0.95); box(0.3, 0.35, 0.3, dark, W * 0.12 + 0.5, F0 + 1.2, back + 0.95);
    put(new THREE.PlaneGeometry(2.4, 0.9), T('menuCafe', menuTex('cafe'), { lit: 0.5 }), W * 0.12, 2.3, -D + 0.02);
    for (let x = -W / 2 + 1.2; x < W / 2 - 0.8; x += 1.0) { cyl(0.004, 0.7, dark, x, H - 0.35, -2.6, 4); put(new THREE.SphereGeometry(0.11, 10, 8), kit._mat('si|pend', () => new THREE.MeshStandardMaterial({ color: 0xfff0d0, emissive: 0xffd8a0, emissiveIntensity: shut === 'full' ? 0 : 1.4 })), x, H - 0.75, -2.6); }
    for (const [tx, tz] of [[-W / 2 + 1.1, -1.4], [-W / 2 + 1.1, -3.0], [W / 2 - 1.1, -1.4], [0.2, -2.4]]) { if (keep(tx) && tz > -2) continue;
      cyl(0.34, 0.03, wood, tx, F0 + 0.74, tz); cyl(0.03, 0.72, dark, tx, F0 + 0.37, tz, 6); chair(tx - 0.55, tz, Math.PI / 2, wood); chair(tx + 0.55, tz, -Math.PI / 2, wood); }
    for (const y of [1.5, 1.9]) { box(1.6, 0.03, 0.22, wood, -W / 2 + 1.2, y, -D + 0.12); for (let k = 0; k < 6; k++) cyl(0.04, 0.09, white, -W / 2 + 0.55 + k * 0.26, y + 0.06, -D + 0.12, 8); }
    plant(W / 2 - 0.5, -D + 0.6, 1.5);
  } else if (trade === 'food') {
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const tx = -W / 4 + i * W / 2, tz = -1.6 - j * 1.9; if (keep(tx) && j === 0) continue;
      box(1.2, 0.04, 0.72, steel, tx, F0 + 0.72, tz); box(0.06, 0.7, 0.06, dark, tx, F0 + 0.36, tz);
      for (const e of [-1, 1]) for (const f of [-1, 1]) stool(tx + e * 0.32, tz + f * 0.55, L('stoolR', 0xb8231c));
      cyl(0.04, 0.16, L('napkin', 0xe8e4d8), tx + 0.4, F0 + 0.82, tz, 8); cyl(0.035, 0.2, L('bottleR', 0xc8281a), tx + 0.3, F0 + 0.84, tz + 0.1, 8); }
    put(new THREE.PlaneGeometry(2.4, 0.9), T('menuFood', menuTex('food'), { lit: 0.35 }), -W / 2 + 1.6, 2.25, -D + 0.02);
    box(2.0, 0.9, 0.04, L('pass', 0x15120e, { glow: 0 }), W / 2 - 1.6, 1.6, -D + 0.03); box(2.2, 0.04, 0.35, steel, W / 2 - 1.6, 1.15, -D + 0.18);
    box(0.7, 0.42, 0.06, L('tv', 0x101214, { glow: 0 }), W / 2 - 0.03 - 0.03, 2.5, -2.5, Math.PI / 2); box(0.35, 1.3, 0.4, white, -W / 2 + 0.3, F0 + 0.65, -D + 0.5);
  } else if (trade === 'pharmacy' || trade === 'clinic' || trade === 'bank') {
    if (trade === 'pharmacy') { wallShelf(W - 0.6, 2.0, 0, -D + 0.23, shelfPale); for (const e of [-1, 1]) put(new THREE.BoxGeometry(0.45, 1.6, D - 2.4), [white, white, white, white, white, white].map((m, i) => (i === (e > 0 ? 1 : 0) ? shelfPale : m)), e * (W / 2 - 0.23), F0 + 0.8, -D / 2 - 0.6); counter(W * 0.6, 0, -D + 1.6); box(0.3, 0.3, 0.25, dark, 0.6, F0 + 1.18, -D + 1.6); }
    else if (trade === 'clinic') { counter(2.6, -W / 4, -D + 1.3, white, L('reception', 0x2a6a8a)); box(0.4, 0.3, 0.03, L('screen', 0x3a6a9a, { glow: 0.6 }), -W / 4, F0 + 1.2, -D + 1.15);
      for (let k = 0; k < 5; k++) { const x = -W / 2 + 0.8 + k * 0.55; if (!keep(x)) { box(0.5, 0.05, 0.48, L('seatB', 0x3a5a8a), x, F0 + 0.45, -1.4); box(0.5, 0.45, 0.05, L('seatB', 0x3a5a8a), x, F0 + 0.7, -1.62); } }
      box(1.1, 0.65, 0.06, L('tv', 0x101214, { glow: 0 }), W / 2 - 0.05, 2.2, -2.6, Math.PI / 2); plant(W / 2 - 0.5, -D + 0.6); }
    else { for (let k = 0; k < 3; k++) { const x = -W / 2 + 1.0 + k * 1.1; box(0.8, 1.7, 0.7, L('atm', 0xc8ccd0, { metalness: 0.4 }), x, F0 + 0.85, -D + 0.5); box(0.4, 0.3, 0.03, L('screen', 0x3a6a9a, { glow: 0.6 }), x, F0 + 1.25, -D + 0.86); }
      box(0.05, 2.2, D - 2, L('partition', 0x9aa4b0, { metalness: 0.3 }), W / 2 - 2.2, F0 + 1.1, -D / 2 - 0.5); }
  } else if (trade === 'phone' || trade === 'optic') {
    put(new THREE.PlaneGeometry(W - 1.0, 1.4), trade === 'phone' ? T('promo', promoTex(), { lit: 0.7 }) : T('framesWall', framesTex(), { lit: 0.3 }), 0, 1.9, -D + 0.02);
    for (const [tx, tz] of [[-W / 4, -2.0], [W / 4, -2.0], [0, -3.6]]) { if (keep(tx) && tz > -3) continue; box(1.6, 0.9, 0.8, white, tx, F0 + 0.45, tz);
      for (let k = 0; k < 5; k++) box(0.08, 0.01, 0.16, dark, tx - 0.6 + k * 0.3, F0 + 0.91, tz); }
    counter(2.0, -Math.sign(door || 1) * (W / 2 - 1.4), -D + 1.1);
  } else if (trade === 'realty') {
    for (const [tx, tz] of [[-W / 4, -2.6], [W / 4, -2.6]]) { box(1.4, 0.04, 0.7, wood, tx, F0 + 0.74, tz); box(1.36, 0.7, 0.04, wood, tx, F0 + 0.37, tz - 0.32); box(0.55, 0.34, 0.03, dark, tx, F0 + 1.0, tz - 0.2); box(0.05, 0.2, 0.05, dark, tx, F0 + 0.85, tz - 0.22);
      chair(tx, tz - 0.7, 0, dark); chair(tx, tz + 0.6, Math.PI, dark); }
    put(new THREE.PlaneGeometry(2.0, 1.4), T('map', mapTex(), { lit: 0.15 }), 0, 1.9, -D + 0.02); box(1.8, 0.42, 0.75, L('sofa', 0x2a2a2c), -W / 2 + 1.3, F0 + 0.21, -D + 0.6);
  } else if (trade === 'salon') {
    const mir = kit._mat('si|mirror', () => new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.02 }));
    for (let k = 0; k < 3; k++) { const z = -1.4 - k * 1.4; put(new THREE.PlaneGeometry(0.9, 1.2).rotateY(-Math.PI / 2), mir, W / 2 - 0.03, 1.6, z); box(0.3, 0.04, 0.9, white, W / 2 - 0.15, F0 + 0.85, z);
      box(0.55, 0.12, 0.55, L('salonChair', 0x141414, { roughness: 0.35 }), W / 2 - 0.9, F0 + 0.55, z); box(0.1, 0.6, 0.55, L('salonChair', 0x141414, { roughness: 0.35 }), W / 2 - 0.62, F0 + 0.9, z); cyl(0.2, 0.5, steel, W / 2 - 0.9, F0 + 0.25, z); }
    for (let k = 0; k < 2; k++) { box(0.6, 0.9, 0.6, dark, -W / 2 + 1.0 + k * 0.8, F0 + 0.45, -D + 0.4); cyl(0.2, 0.05, white, -W / 2 + 1.0 + k * 0.8, F0 + 0.92, -D + 0.4); }
    counter(1.4, -W / 2 + 1.2, -1.4, white, dark); plant(-W / 2 + 0.5, -2.6);
  } else if (trade === 'flower') {
    for (let k = 0; k < 3; k++) box(W - 1.4, 0.04, 0.5, wood, 0, F0 + 0.5 + k * 0.5, -D + 0.3);
    for (let i = 0; i < 18; i++) { const x = -W / 2 + 1.0 + (i % 9) * ((W - 2) / 8), y = F0 + 0.52 + Math.floor(i / 9) * 0.5; cyl(0.12, 0.2, L('potT', 0xb86a3a), x, y + 0.1, -D + 0.3); put(new THREE.IcosahedronGeometry(0.16, 0), L(`fl${i % 4}`, [0x3e6a32, 0xd83a5a, 0xf2d24a, 0x4a7a3a][i % 4]), x, y + 0.32, -D + 0.3); }
    for (let i = 0; i < 6; i++) { const x = -W / 2 + 0.9 + i * 0.6; if (keep(x)) continue; cyl(0.17, 0.45, dark, x, F0 + 0.22, -2.2); put(new THREE.IcosahedronGeometry(0.25, 1), L(`fb${i % 3}`, [0xd83a5a, 0xf4f0e8, 0xe87a2a][i % 3]), x, F0 + 0.7, -2.2); }
    counter(1.6, W / 2 - 1.2, -D + 1.4, wood, wood); plant(W / 2 - 0.5, -1.2, 1.6);
  } else if (trade === 'meat') {
    put(new THREE.BoxGeometry(W - 1.2, 1.0, 0.9), [white, white, L('caseTop', 0xa0b0b8, { metalness: 0.3, roughness: 0.1 }), white, T('meat', meatTex(), { lit: 0.45 }), white], 0, F0 + 0.5, -D + 1.6);
    box(W - 1.2, 0.04, 0.4, L('caseGlass', 0xd0e0e8, { transparent: true, opacity: 0.35 }), 0, F0 + 1.25, -D + 1.4); box(0.4, 0.15, 0.35, white, W / 2 - 1.0, F0 + 1.08, -D + 1.6);
    wallShelf(W - 1.0, 1.0, 0, -D + 0.23, shelfPale);
  } else if (trade === 'laundry') {
    box(W - 1.6, 0.04, 0.04, steel, 0, 2.1, -D + 0.6); for (let k = 0; k < 16; k++) box(0.5, 1.0, 0.04, L(`cl${k % 4}`, [0x2a2c3a, 0xe8e4dc, 0x5a3a2a, 0x3a4a6a][k % 4]), -W / 2 + 1.1 + k * (W - 2.2) / 15, 1.55, -D + 0.6, 0.9 + (k % 3) * 0.2);
    counter(2.4, 0, -1.4, white, L('laundryC', 0x3a5a6a)); box(0.8, 0.78, 0.5, white, -W / 2 + 0.6, F0 + 0.39, -2.8);
  }
}

export const SHOP_ROOM_DEPTH = 6;

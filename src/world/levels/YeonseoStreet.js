// M02 Yeonseo: what makes the avenue read as a Korean street (all names fictional).
//   - upper-floor tenants: 2F fascia boards, vinyl lettering on the 3F-5F windows (academies, clinics,
//     PC bang …), projecting vertical signs at the building ends, lettering on the parapet of the towers
//   - road paint: double yellow centre line (중앙선), stop lines, the side streets' yellow centre line and
//     no-parking edge lines
//   - signals: far-side poles with a mast arm over the lanes, horizontal 4-lens heads (dark: blackout),
//     pedestrian heads, blue road-name plates
//   - side streets: concrete utility poles with cross-arms, transformers, sagging wires and service drops
//   - sidewalks: grey concrete slabs (photo) with a granite kerb and yellow tactile blocks at the crossings
// Everything static is merged per material (a few dozen draw calls for the whole street).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TENANTS, boxSign, verticalSign, channelSign, boxTexture, tenantSign, signStyleFor } from '../korea/Signs.js';
import { windowSlots } from '../Facade.js';
import { pbr } from '../../render/TextureFactory.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// merge a set of placed Groups / Meshes per material
class Batch {
  constructor(scene) { this.scene = scene; this.byMat = new Map(); }
  addObject(o) {
    o.updateMatrixWorld(true);
    o.traverse((m) => {
      if (!m.isMesh) return;
      const src = m.geometry, mats = Array.isArray(m.material) ? m.material : [m.material];
      const parts = Array.isArray(m.material) && src.groups.length
        ? src.groups.map((gr) => { const ge = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) ge.setAttribute(k, src.attributes[k].clone()); ge.setIndex(new THREE.BufferAttribute(src.index.array.slice(gr.start, gr.start + gr.count), 1)); return [ge, mats[gr.materialIndex]]; })
        : [[src.clone(), mats[0]]];
      for (const [ge, mt] of parts) this.add(ge.applyMatrix4(m.matrixWorld), mt);
    });
  }
  add(geo, mat) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!this.byMat.has(mat)) this.byMat.set(mat, []); this.byMat.get(mat).push(g);
  }
  flush({ shadow = [] } = {}) {
    const out = [];
    for (const [mat, gs] of this.byMat) {
      const m = new THREE.Mesh(mergeGeometries(gs), mat); m.receiveShadow = true; m.castShadow = shadow.includes(mat);
      m.userData.streetDress = true; this.scene.add(m); out.push(m);
    }
    this.byMat.clear(); return out;
  }
}

// yellow tactile warning blocks (dots), 0.3 m tiles
let tactTex = null;
function tactile() {
  if (tactTex) return tactTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#c8a21c'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#7a6210'; g.fillRect(0, 0, 64, 2); g.fillRect(0, 0, 2, 64);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = '#e0b828'; g.beginPath(); g.arc(9 + i * 15, 9 + j * 15, 4.2, 0, 7); g.fill(); g.fillStyle = 'rgba(80,60,10,0.5)'; g.beginPath(); g.arc(10 + i * 15, 10.5 + j * 15, 4.2, 0, Math.PI); g.fill(); }
  tactTex = new THREE.CanvasTexture(c); tactTex.colorSpace = THREE.SRGBColorSpace; tactTex.wrapS = tactTex.wrapT = THREE.RepeatWrapping; return tactTex;
}
// blue road-name plate: '연서대로' / 'Yeonseo-daero'
const plateCache = new Map();
function plateTex(ko, en) {
  const key = ko + en; if (plateCache.has(key)) return plateCache.get(key);
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d');
  g.fillStyle = '#1d4f9a'; g.fillRect(0, 0, 512, 160); g.strokeStyle = '#e8eef6'; g.lineWidth = 5; g.strokeRect(8, 8, 496, 144);
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 70px "WenQuanYi Zen Hei", "Noto Sans KR", sans-serif'; g.fillText(ko, 256, 66);
  g.font = '30px sans-serif'; g.fillText(en, 256, 122);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; plateCache.set(key, t); return t;
}

// vinyl window sheet: bold letters in the tenant's colour with a white keyline (reads on dark glass), up to 2 lines
const sheetCache = new Map();
function windowSheet(text, color) {
  if (sheetCache.has(text + color)) return sheetCache.get(text + color);
  const W = 336, H = 168, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const words = text.split(' '), lines = words.length > 1 && text.length > 5 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [text];
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  lines.forEach((ln, i) => {
    let sz = lines.length > 1 ? 64 : 84; g.font = `bold ${sz}px "WenQuanYi Zen Hei", "Noto Sans KR", sans-serif`; const mw = g.measureText(ln).width; if (mw > W * 0.88) { sz = Math.floor(sz * W * 0.88 / mw); g.font = `bold ${sz}px "WenQuanYi Zen Hei", "Noto Sans KR", sans-serif`; }
    const y = lines.length > 1 ? H * (0.3 + i * 0.42) : H * 0.52;
    g.lineWidth = sz * 0.16; g.strokeStyle = '#f4f2ec'; g.strokeText(ln, W / 2, y); g.fillStyle = color; g.fillText(ln, W / 2, y);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.3, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  sheetCache.set(text + color, m); return m;
}

// fictional tower names for the parapet lettering
const TOWERS = ['연서 센트럴타워', '한빛빌딩', '대성 메디컬센터', '그린오피스텔', '연서프라자', '미래타워', '동방생명', '새한빌딩', '청운타워', '연서 비즈센터'];
// 2F fascia boards: [name, sub, [bg, fg, accent], style]
const FASCIA = [
  ['연세 내과의원', '내과 · 소아청소년과', ['#ffffff', '#1d6a3a', '#1d6a3a'], 'border'], ['밝은치과', '임플란트 · 교정', ['#00708a', '#ffffff', '#ffffff'], 'logo'],
  ['수학의 정석 학원', '초 · 중 · 고', ['#1d3f8a', '#ffffff', '#f2b705'], 'split'], ['영어 전문 학원', 'ENGLISH', ['#ffffff', '#c8141a', '#c8141a'], 'border'],
  ['PC방', '24시 · 고사양', ['#2a1a6a', '#ffffff', '#ff4aa0'], 'plain'], ['스터디카페', '24H 무인', ['#2a2a2a', '#f2e2c4', '#f2e2c4'], 'plain'],
  ['연서 한의원', '침 · 뜸 · 한약', ['#5a3a1a', '#f4ecd8', '#f4ecd8'], 'border'], ['당구장', '', ['#1a6a3a', '#ffffff', '#ffffff'], 'logo'],
  ['헬스 & 필라테스', 'FITNESS', ['#111111', '#f2b705', '#f2b705'], 'split'], ['노래연습장', '', ['#8a1a6a', '#ffffff', '#ffd400'], 'plain'],
  ['세무회계 사무소', '', ['#ffffff', '#1d3f8a', '#1d3f8a'], 'border'], ['태권도장', '어린이 · 성인', ['#c8141a', '#ffffff', '#ffffff'], 'logo'],
  ['안과의원', '라식 · 라섹', ['#ffffff', '#00508a', '#5ab0e0'], 'split'], ['공인중개사', '매매 · 전세 · 월세', ['#f2b705', '#1a1a1a', '#1a1a1a'], 'plain'],

  ['우리들 정형외과', '도수치료 · 물리치료', ['#ffffff', '#1d3f8a', '#1d3f8a'], 'border'], ['연서 소아청소년과', '영유아 검진 · 예방접종', ['#ffffff', '#e2731a', '#e2731a'], 'border'],
  ['맑은눈 안과', '라식 · 라섹 · 백내장', ['#ffffff', '#00708a', '#00708a'], 'border'], ['하나 이비인후과', '', ['#1f5a8a', '#ffffff', '#ffffff'], 'plain'],
  ['서울 피부과', '여드름 · 레이저', ['#f4ecf0', '#8a2a5a', '#8a2a5a'], 'border'], ['튼튼 재활의학과', '', ['#ffffff', '#1d6a3a', '#1d6a3a'], 'border'],
  ['대치 수학학원', '초 · 중 · 고 전문', ['#1d3f8a', '#ffffff', '#f2b705'], 'plain'], ['한빛 영수학원', '내신 · 수능', ['#ffffff', '#c8141a', '#c8141a'], 'border'],
  ['연서 국어논술', '독서 · 논술', ['#2a5a3a', '#ffffff', '#ffffff'], 'plain'], ['피아노 음악학원', '', ['#ffffff', '#5a2a8a', '#5a2a8a'], 'border'],
  ['YMCA 어학원', 'ENGLISH · 中國語', ['#c8141a', '#ffffff', '#ffffff'], 'plain'], ['미래 공인중개사', '아파트 · 상가 · 오피스텔', ['#ffffff', '#1d3f8a', '#f2b705'], 'border'],
  ['동방 법무사', '등기 · 공탁 · 경매', ['#ffffff', '#2a2a2a', '#2a2a2a'], 'border'], ['한결 세무회계', '기장 · 신고 · 컨설팅', ['#1d3f8a', '#ffffff', '#ffffff'], 'plain'],
  ['킹 PC방', '24시 · RTX', ['#111111', '#ffd400', '#ffd400'], 'plain'], ['스타 노래연습장', '', ['#5a1a6a', '#ffffff', '#ff4aa0'], 'plain'],
  ['청룡 태권도', '어린이 · 성인반', ['#ffffff', '#c8141a', '#1d3f8a'], 'border'], ['바디핏 휘트니스', 'PT · 요가 · 필라테스', ['#111111', '#ffffff', '#e2231a'], 'plain'],
  ['연서 당구클럽', '', ['#1a5a3a', '#ffffff', '#ffffff'], 'plain'], ['연서교회', '', ['#ffffff', '#5a2a1a', '#5a2a1a'], 'border'],
  ['굿모닝 치과', '임플란트 · 교정 · 미백', ['#ffffff', '#00708a', '#00708a'], 'border'], ['한국 경혈 한의원', '추나 · 침 · 한약', ['#5a3a1a', '#f4ecd8', '#f4ecd8'], 'plain'],
  ['더 스터디카페', '24H 무인 운영', ['#ffffff', '#2a2a2a', '#f2b705'], 'border'], ['연서 독서실', '', ['#2a3a5a', '#ffffff', '#ffffff'], 'plain'],
];
const BLADES = [['치과', '#00708a', '#ffffff'], ['학원', '#1d3f8a', '#ffffff'], ['PC방', '#2a1a6a', '#ffd400'], ['노래방', '#8a1a6a', '#ffffff'], ['내과', '#ffffff', '#1d6a3a'],
  ['당구', '#1a6a3a', '#ffffff'], ['한의원', '#5a3a1a', '#f4ecd8'], ['모텔', '#c8141a', '#ffffff'], ['호프', '#f2b705', '#3a1a0a'], ['약국', '#1f8a4c', '#ffffff'], ['교회', '#ffffff', '#5a1a1a']];



// colours and construction of one tenant board, by trade (signStyleFor) — the catalogue colour becomes the
// panel (printed flex), the lettering and frame (white acrylic), or the letters on a dark / metal plate
const PLATES = ['#26282a', '#3a3d40', '#e9e7e1', '#4a3424', '#1d2a3a'];
function boardSpec(name, sub, [bg, fg, ac], floor, phone, r) {
  const st = signStyleFor(name, r), col = /^#f/i.test(bg) ? fg : bg;
  const sp = { name, sub, floor, phone, font: st.font, kind: st.kind };
  if (st.kind === 'flex') Object.assign(sp, { bg: col, fg: /^#f/i.test(fg) || fg === '#ffffff' ? '#ffffff' : fg === col ? '#ffffff' : fg, ac: ac });
  else if (st.kind === 'frame') Object.assign(sp, { bg: '#f7f5ef', fg: col, ac: col });
  else if (st.kind === 'scashi') Object.assign(sp, { bg: r() < 0.6 ? '#3c2a1c' : '#2a2a2a', fg: '#d9b45c', ac: '#d9b45c', phone: null });
  else if (st.kind === 'wall') Object.assign(sp, { bg: null, fg: col, ac: col, phone: null, floor: null });
  else { const pl = PLATES[Math.floor(r() * PLATES.length)], light = /^#e/.test(pl); Object.assign(sp, { bg: pl, fg: light ? col : (r() < 0.5 ? '#ffffff' : (/^#[0-3]/.test(col) ? '#ffffff' : col)), ac: col }); }
  return sp;
}

// canvas helpers for the street-life pass
function canvasTex(w, h, draw, { srgb = true, repeat = false } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const awningTex = (col) => canvasTex(256, 128, (g, W, H) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f2eee4' : col; g.fillRect(i * W / 8, 0, W / 8 + 1, H); }
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(40,34,26,${Math.random() * 0.06})`; g.fillRect(Math.random() * W, Math.random() * H, 3, 2); }
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(40,30,20,0.18)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); });
// white road arrow (straight, or straight + right turn), alpha in the texture
const arrowTex = (turn) => canvasTex(192, 512, (g, W, H) => { g.fillStyle = '#fff'; const cx = turn ? W * 0.36 : W * 0.5, hw = W * 0.3;
  g.fillRect(cx - W * 0.075, H * 0.27, W * 0.15, H * 0.71); g.beginPath(); g.moveTo(cx, H * 0.02); g.lineTo(cx + hw, H * 0.3); g.lineTo(cx - hw, H * 0.3); g.fill();
  if (turn) { g.save(); g.translate(cx, H * 0.62); g.rotate(-0.55); g.fillRect(0, -W * 0.06, W * 0.42, W * 0.12); g.beginPath(); g.moveTo(W * 0.62, 0); g.lineTo(W * 0.4, -W * 0.16); g.lineTo(W * 0.4, W * 0.16); g.fill(); g.restore(); }
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 1100; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.6})`; g.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 4, 2 + Math.random() * 4); } });
const manholeTex = () => canvasTex(128, 128, (g, W) => { g.fillStyle = '#2a2826'; g.beginPath(); g.arc(W / 2, W / 2, W / 2 - 1, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#4a4642'; g.lineWidth = 3; for (let r = 14; r < W / 2 - 4; r += 9) { g.beginPath(); g.arc(W / 2, W / 2, r, 0, Math.PI * 2); g.stroke(); }
  for (let a = 0; a < 12; a++) { g.beginPath(); g.moveTo(W / 2, W / 2); g.lineTo(W / 2 + Math.cos(a / 12 * Math.PI * 2) * (W / 2 - 4), W / 2 + Math.sin(a / 12 * Math.PI * 2) * (W / 2 - 4)); g.stroke(); }
  g.fillStyle = '#5a5650'; g.font = 'bold 15px sans-serif'; g.textAlign = 'center'; g.fillText('하수', W / 2, W / 2 + 5); });
const gratingTex = () => canvasTex(128, 128, (g, W) => { g.fillStyle = '#1c1c1c'; g.fillRect(0, 0, W, W); g.fillStyle = '#3e3c38';
  for (let i = 0; i < W; i += 10) { g.fillRect(i, 0, 4, W); g.fillRect(0, i, W, 4); } g.fillStyle = '#2a2622'; g.beginPath(); g.arc(W / 2, W / 2, 22, 0, Math.PI * 2); g.fill(); });
const bagTex = () => canvasTex(128, 128, (g, W) => { g.fillStyle = '#e8ece8'; g.fillRect(0, 0, W, W); g.fillStyle = '#3a6ab0'; g.fillRect(0, W * 0.38, W, W * 0.2);
  g.fillStyle = '#fff'; g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; g.fillText('종량제', W / 2, W * 0.52);
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(120,120,120,${Math.random() * 0.3})`; g.beginPath(); const x = Math.random() * W; g.moveTo(x, 0); g.lineTo(x + (Math.random() - 0.5) * 30, W); g.stroke(); } });

export class YeonseoStreet {
  constructor(game, city) { this.game = game; this.city = city; this.scene = game.renderer.scene; this.world = game.world; let r = 20290314; this.rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647); }

  build(rows, C) {
    this.B = new Batch(this.scene); this.C = C;
    this.signage(rows);
    this.roadPaint();
    this.sidewalks();
    this.signals();
    this.poles(rows);
    this.streetLife();
    this.shopfronts();
    this.out = this.B.flush({ shadow: [this.mats().conc, this.mats().pole] });
  }

  mats() {
    if (this._m) return this._m;
    const std = (o) => new THREE.MeshStandardMaterial(o);
    const paint = (color) => std({ color, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    this._m = {
      white: paint(0xe2ddd0), yellow: paint(0xd8a818),
      pave: pbr('sidewalk', { repeat: [1.11, 1.11], color: 0xc4c2bc, key: 'yeonseoWalk' }), kerb: std({ color: 0xb4b0a6, roughness: 0.8 }),
      tact: std({ map: tactile(), roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      pole: std({ color: 0x9c9a94, roughness: 0.9 }), conc: std({ color: 0x8e8c86, roughness: 0.9 }),
      sig: std({ color: 0xc8c6be, roughness: 0.5, metalness: 0.3 }), head: std({ color: 0x1c1d1e, roughness: 0.6 }),
      lens: std({ color: 0x2a2a28, roughness: 0.25, metalness: 0.1 }), wire: std({ color: 0x151515, roughness: 0.7 }),
      can: std({ color: 0x7a8288, roughness: 0.5, metalness: 0.4 }), ins: std({ color: 0x5a4a3a, roughness: 0.4 }),
    };
    return this._m;
  }

  // ---------------------------------------------------------------- upper-floor signage
  signage(rows) {
    const r = this.rnd; let fi = Math.floor(r() * FASCIA.length), bi = Math.floor(r() * BLADES.length), ti = 0;
    for (const b of rows) {
      const s = b.side, nx = -s, len = b.d, wallX = b.x - s * b.w / 2, floors = Math.floor(b.h / 3), rot = Math.atan2(nx, 0);
      // along: + toward +z on the wall plane
      const place = (o, along, y, out = 0) => { o.position.set(wallX + nx * out, y, b.z + along); o.rotation.y = rot; this.B.addObject(o); };
      // vertical blade signs first: the horizontal boards stop short of them
      const blades = [];
      if (floors >= 4 && r() < 0.85) { const first = r() < 0.5 ? -1 : 1; blades.push(first); if (len > 20 && r() < 0.55) blades.push(-first); }
      // one board per tenant per floor, every board of the building on the same left / right lines (as the
      // signage ordinances require), 0.9 m tall on the spandrel; a wide building splits a floor between two tenants
      const mL = blades.includes(-1) ? 0.75 : 0.45, mR = blades.includes(1) ? 0.75 : 0.45, x0 = -len / 2 + mL, x1 = len / 2 - mR, SW = x1 - x0;
      const split = SW > 18;
      const phone = () => `02-${3100 + Math.floor(r() * 800)}-${1000 + Math.floor(r() * 9000)}`;
      const tenantOf = new Map();
      const board = (f, y, h) => {
        const parts = split && r() < 0.6 ? [[x0, x0 + SW / 2 - 0.15], [x0 + SW / 2 + 0.15, x1]] : [[x0, x1]];
        for (const [a, c] of parts) { const [name, sub, c0] = FASCIA[fi++ % FASCIA.length], sp = boardSpec(name, sub, c0, f + 1, phone(), r), span = c - a;
          const hh = sp.kind === 'wall' ? h * 0.85 : sp.kind === 'flex' ? h : h * 0.92;
          const ww = sp.kind === 'wall' ? Math.min(span, [...name].length * hh * 0.95 + hh * 1.8) : sp.kind === 'channel' || sp.kind === 'scashi' ? Math.min(span, [...name].length * hh * 0.9 + hh * 9) : span;
          place(tenantSign(sp, ww, hh), (a + c) / 2 - (span - ww) / 2 * (r() < 0.6 ? 1 : 0), y);
          if (!tenantOf.has(f)) tenantOf.set(f, [name.replace(/^(연서|서울|한국|우리들|대치|한빛|동방|한결|굿모닝|미래|청룡|바디핏|킹|스타|더|하나|맑은눈|튼튼|YMCA) /, ''), sp.kind === 'flex' ? sp.bg : sp.ac || sp.fg]); }
      };
      if (floors >= 3) board(1, 5.23, 0.9);                                   // 2F, between the shop sign ledge and the 3F windows
      for (const f of b.signFloors || []) board(f, f * 3 + 0.17, 0.85);
      // vinyl lettering on the 3F-5F windows
      const slots = (b.fplan || [{ style: 'korea', from: 0, to: floors }]).filter((sg) => sg.style !== 'korCurtain')
        .flatMap((sg) => windowSlots({ cx: wallX, cz: b.z, nx, nz: 0, len, floors: Math.min(floors, sg.to), startFloor: Math.max(2, sg.from), skip: b.skip }, sg.style).map((sl) => ({ ...sl, st: sg.style })));
      const byFloor = new Map();
      for (const sl of slots) { if (sl.f > 7) continue; if (!byFloor.has(sl.f)) byFloor.set(sl.f, []); byFloor.get(sl.f).push(sl); }
      for (const [fl, list] of byFloor) {
        if (!tenantOf.has(fl) || r() > 0.55) continue;   // window film carries the same tenant as that floor's board
        const [text, color] = tenantOf.get(fl);
        const n = Math.min(list.length, 1 + Math.floor(r() * 3)), i0 = Math.floor(r() * (list.length - n + 1));
        for (let i = i0; i < i0 + n; i++) {
          const sl = list[i]; if (sl.st === 'korPunch') continue; const l = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.05), windowSheet(text, color));
          l.position.set(sl.x + nx * 0.036, sl.y, sl.z); l.rotation.y = sl.rot; this.B.addObject(l);
        }
      }
      // projecting vertical signs at the building ends
      for (const end of blades) {
        const [text, bg, fg] = BLADES[bi++ % BLADES.length], H = Math.min(3 + Math.floor(r() * 2), floors - 2) * 3 - 0.8;
        place(verticalSign(text, bg, fg, 0.7, H, ['heavy', 'dohyeon', 'gothic', 'heavy'][bi % 4]), end * (len / 2 - 0.3), 6.4 + H / 2);
      }
      // the towers carry their name on the parapet
      if (b.h >= 45) { const sg = channelSign(TOWERS[ti % TOWERS.length], ['#1d3f8a', '#2a2a2a', '#8a1a1a', '#1d6a3a'][ti % 4], 0.85, { raceway: '#4a4c4e' }); ti++; place(sg, 0, b.h + 0.55, 0.15); }   // raceway bar against the parapet face (0.15 proud of the wall)
    }
  }

  // ---------------------------------------------------------------- road paint
  roadPaint() {
    const C = this.C, M = this.mats(), A = C.avenueHalf;
    const strip = (mat, x0, x1, z0, z1, y = 0.022) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2); this.B.add(g, mat); };
    // avenue double yellow, broken only where it crosses the side streets' box
    const zs = [C.bounds.minZ, ...C.cross.flatMap((z) => [z - 11.6, z + 11.6]), C.bounds.maxZ];
    for (let i = 0; i < zs.length; i += 2) {
      for (const x of [-0.2, 0.2]) strip(M.yellow, x - 0.075, x + 0.075, zs[i], zs[i + 1]);
      // white lane dashes: 3 m paint / 5 m gap
      for (const x of [-6, 6]) for (let z = zs[i] + 1; z + 3 < zs[i + 1] - 1; z += 8) strip(M.white, x - 0.075, x + 0.075, z, z + 3);
    }
    for (const zc of C.cross) {
      // stop lines (southbound traffic drives on x < 0, northbound on x > 0)
      strip(M.white, -A + 0.3, -0.35, zc - 12.05, zc - 11.6); strip(M.white, 0.35, A - 0.3, zc + 11.6, zc + 12.05);
      // side street: yellow centre line, yellow no-parking edge lines
      for (const s of [-1, 1]) {
        const x0 = s > 0 ? A + 5 : -51, x1 = s > 0 ? 51 : -A - 5;
        strip(M.yellow, x0, x1, zc - 0.075, zc + 0.075); for (const e of [-1, 1]) strip(M.yellow, x0, x1, zc + e * 6.55 - 0.06, zc + e * 6.55 + 0.06);
        strip(M.white, s > 0 ? A + 4.5 : -A - 5, s > 0 ? A + 5 : -A - 4.5, s > 0 ? zc - 6.6 : zc + 0.2, s > 0 ? zc - 0.2 : zc + 6.6);   // stop line where the side street meets the avenue
      }
    }
  }

  // ---------------------------------------------------------------- sidewalks: pavers, kerb, tactile blocks
  sidewalks() {
    const C = this.C, M = this.mats(), A = C.avenueHalf, W = C.walk;
    // the existing 4 m slabs stay (collision / height); their tops get pavers and a granite kerb on the road edge
    const zs = [C.bounds.minZ, ...C.cross.flatMap((z) => [z - 7, z + 7]), C.bounds.maxZ];
    for (let i = 0; i < zs.length; i += 2) for (const s of [-1, 1]) {
      const z0 = zs[i], z1 = zs[i + 1], L = z1 - z0;
      const top = new THREE.PlaneGeometry(W - 0.25, L).rotateX(-Math.PI / 2);
      const uv = top.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (W - 0.25) / 2, uv.getY(k) * L / 2);
      top.translate(s * (A + 0.24 + (W - 0.25) / 2), 0.1525, (z0 + z1) / 2); this.B.add(top, M.pave);
      const kerb = new THREE.BoxGeometry(0.25, 0.16, L + 0.02).translate(s * (A + 0.115), 0.08, (z0 + z1) / 2); this.B.add(kerb, M.kerb);   // 1 cm proud of the slab's faces
    }
    // tactile warning blocks where the crossings meet the kerb
    for (const zc of C.cross) for (const s of [-1, 1]) for (const e of [-1, 1]) {
      const z = zc + e * 9; const g = new THREE.PlaneGeometry(0.6, 3.3).rotateX(-Math.PI / 2);
      const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 2, uv.getY(k) * 11);
      g.translate(s * (A + 0.7), 0.154, z); this.B.add(g, M.tact);
    }
  }

  // ---------------------------------------------------------------- signals
  signals() {
    const C = this.C, M = this.mats(), A = C.avenueHalf;
    for (const zc of C.cross) for (const s of [-1, 1]) {
      // far side for each direction: southbound (x < 0, +z) sees the pole at z + 12.5 on the west kerb
      const x = s * (A + 0.9), z = zc + (s < 0 ? 12.6 : -12.6), face = s < 0 ? -1 : 1;   // heads face -z (southbound) / +z
      const g = new THREE.Group();
      g.add(this.mesh(new THREE.CylinderGeometry(0.13, 0.16, 7.8, 10), M.sig, 0, 3.9, 0));
      g.add(this.mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.5, 10), M.conc, 0, 0.25, 0));
      // mast arm out over the lanes toward the centre line, with a light tie rod
      const armL = A - 1.4; g.add(this.mesh(new THREE.CylinderGeometry(0.07, 0.09, armL, 8).rotateZ(Math.PI / 2), M.sig, -s * armL / 2, 6.6, 0));
      const tie = new THREE.CylinderGeometry(0.025, 0.025, Math.hypot(armL * 0.6, 1.0), 6); tie.rotateZ(-s * Math.atan2(armL * 0.6, 1.0)); g.add(this.mesh(tie, M.sig, -s * armL * 0.3, 7.1, 0));
      // two horizontal 4-lens heads: over the inner lane and the middle lane
      for (const off of [armL - 0.9, armL * 0.45]) {
        const hx = -s * off; g.add(this.mesh(new THREE.BoxGeometry(1.62, 0.42, 0.3), M.head, hx, 6.2, 0));
        g.add(this.mesh(new THREE.BoxGeometry(1.9, 0.62, 0.03), M.head, hx, 6.2, -face * 0.16));   // back plate
        g.add(this.mesh(new THREE.BoxGeometry(0.06, 0.4, 0.06), M.sig, hx, 6.42, 0));
        for (let i = 0; i < 4; i++) {
          const lx = hx - face * (-0.57 + i * 0.38);
          g.add(this.mesh(new THREE.CircleGeometry(0.13, 16).rotateY(face < 0 ? Math.PI : 0), M.lens, lx, 6.2, face * 0.152));
          const hood = new THREE.CylinderGeometry(0.16, 0.16, 0.2, 12, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2); g.add(this.mesh(hood, M.head, lx, 6.2, face * 0.25));
        }
      }
      // road-name plate on the arm near the pole, facing the traffic
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.47), new THREE.MeshStandardMaterial({ map: plateTex(s < 0 ? '연서대로' : '연서로', s < 0 ? 'Yeonseo-daero' : 'Yeonseo-ro'), roughness: 0.6 }));
      plate.position.set(-s * 1.4, 6.97, face * 0.06); if (face < 0) plate.rotation.y = Math.PI; g.add(plate);
      g.add(this.mesh(new THREE.BoxGeometry(1.56, 0.52, 0.04), M.sig, -s * 1.4, 6.97, 0));
      // pedestrian head on the pole, facing across the crosswalk
      const ph = this.mesh(new THREE.BoxGeometry(0.4, 0.75, 0.28), M.head, -s * 0.34, 2.9, 0); g.add(ph);
      for (const y of [3.1, 2.72]) g.add(this.mesh(new THREE.PlaneGeometry(0.28, 0.28).rotateY(-s * Math.PI / 2), M.lens, -s * 0.545, y, 0));
      g.position.set(x, 0, z); this.B.addObject(g);
      this.world.addBoxCentered(V(x, 3.9, z), V(0.34, 7.8, 0.34), { surface: 'metal', walkable: false });
    }
  }
  mesh(geo, mat, x, y, z) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; }

  // ---------------------------------------------------------------- utility poles in the side streets
  poles(rows) {
    const C = this.C, M = this.mats();
    const wireGeo = (a, b, sag) => { const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14; const p = a.clone().lerp(b, t); p.y -= sag * 4 * t * (1 - t); pts.push(p); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.014, 4); };
    for (const zc of C.cross) for (const s of [-1, 1]) {
      const zp = zc - 6.45, xs = [22, 38.5, 55].map((v) => s * v), tops = [];
      xs.forEach((x, i) => {
        const g = new THREE.Group();
        g.add(this.mesh(new THREE.CylinderGeometry(0.12, 0.19, 10.5, 10), M.pole, 0, 5.25, 0));
        g.add(this.mesh(new THREE.BoxGeometry(0.12, 0.12, 2.0), M.can, 0, 9.6, 0));             // cross-arm across the street
        for (const dz of [-0.85, 0, 0.85]) g.add(this.mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.2, 8), M.ins, 0, 9.76, dz));
        g.add(this.mesh(new THREE.BoxGeometry(0.1, 0.1, 1.2), M.can, 0, 7.9, 0));
        for (const y of [6.3, 5.9]) g.add(this.mesh(new THREE.BoxGeometry(0.34, 0.22, 0.34), M.wire, 0, y, 0));   // telecom clamps
        if (i === 1) for (const dz of [-0.5, 0.5]) { g.add(this.mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.95, 14), M.can, 0.32, 7.2, dz)); g.add(this.mesh(new THREE.BoxGeometry(0.3, 0.06, 0.06), M.can, 0.16, 7.5, dz)); }
        g.position.set(x, 0, zp); this.B.addObject(g);
        this.world.addBoxCentered(V(x, 5.25, zp), V(0.38, 10.5, 0.38), { surface: 'concrete', walkable: false });
        tops.push(x);
      });
      // power on the cross-arm, telecom bundles lower, between consecutive poles
      for (let i = 0; i + 1 < tops.length; i++) {
        const a = tops[i], b = tops[i + 1];
        for (const dz of [-0.85, 0, 0.85]) this.B.add(wireGeo(V(a, 9.86, zp + dz), V(b, 9.86, zp + dz), 0.45), M.wire);
        this.B.add(wireGeo(V(a, 6.3, zp + 0.12), V(b, 6.3, zp + 0.12), 0.55), M.wire);
        this.B.add(wireGeo(V(a, 5.9, zp - 0.1), V(b, 5.9, zp - 0.1), 0.7), M.wire);
        this.B.add(wireGeo(V(a, 6.1, zp - 0.16), V(b, 6.1, zp - 0.16), 0.62), M.wire);
      }
      // service drops from the first pole to the end walls of the corner buildings
      for (const ez of [-1, 1]) {
        const tx = s * 26; const b = rows.find((q) => Math.sign(q.x) === s && Math.abs(tx - q.x) < q.w / 2 - 0.5 && Math.abs((q.z - ez * q.d / 2) - (zc + ez * 7)) < 2.2 && ez * (q.z - zc) > 0);
        if (!b) continue; const wz = b.z - ez * b.d / 2;
        this.B.add(wireGeo(V(s * 22, 6.25, zp), V(tx, 6.8, wz - ez * 0.04), 0.3), M.wire);
        this.B.add(new THREE.BoxGeometry(0.16, 0.16, 0.08).translate(tx, 6.8, wz - ez * 0.04), M.can);
      }
    }
  }

  // ---------------------------------------------------------------- shopfronts: doors, window graphics, cube signs, goods out front
  // All stickers and small printed faces come from one 2048² atlas, so the whole avenue's graphics are one material.
  shopfronts() {
    const C = this.C, r = this.rnd, B = this.B, city = this.city, kit = city.kit;
    const SZ = 2048, cv = document.createElement('canvas'); cv.width = cv.height = SZ; const G = cv.getContext('2d');
    let ax = 0, ay = 0, rowH = 0; const cache = new Map();
    const FF = (k, px, w = 'normal') => `${w} ${px}px "S${k}", "SGothicA1", "WenQuanYi Zen Hei", sans-serif`;
    // draw(g, w, h) into the next free cell; returns its uv rect
    const cell = (key, w, h, draw) => { if (cache.has(key)) return cache.get(key); if (ax + w > SZ) { ax = 0; ay += rowH + 2; rowH = 0; } if (ay + h > SZ) return cache.get('_full') || null;
      G.save(); G.translate(ax, ay); G.beginPath(); G.rect(0, 0, w, h); G.clip(); draw(G, w, h); G.restore();
      const rc = [ax / SZ, 1 - (ay + h) / SZ, (ax + w) / SZ, 1 - ay / SZ]; ax += w + 2; rowH = Math.max(rowH, h); cache.set(key, rc); return rc; };
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const stick = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide });
    const lit = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.35 });
    const quad = (w, h, rc) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) ? rc[2] : rc[0], uv.getY(i) ? rc[3] : rc[1]); return g; };
    const std = (o) => new THREE.MeshStandardMaterial(o);
    const M = { steel: std({ color: 0xc0c4c8, metalness: 0.85, roughness: 0.28 }), dark: std({ color: 0x232527, metalness: 0.4, roughness: 0.5 }), mat: std({ color: 0x2a2826, roughness: 0.95 }),
      chair: std({ color: 0xe8e4d8, roughness: 0.6 }), chairR: std({ color: 0xc23a2a, roughness: 0.6 }), chairB: std({ color: 0x2f5a9a, roughness: 0.6 }), table: std({ color: 0xe0dcd0, roughness: 0.55 }),
      umbrella: std({ color: 0x2f7a4a, roughness: 0.7, side: THREE.DoubleSide }), crate: std({ color: 0x3a7a3a, roughness: 0.6 }), crate2: std({ color: 0xd8a818, roughness: 0.6 }),
      lpg: std({ color: 0x9aa0a4, metalness: 0.5, roughness: 0.45 }), pot: std({ color: 0x6a4a32, roughness: 0.8 }), potW: std({ color: 0xe6e2d8, roughness: 0.5 }), leaf: std({ color: 0x3e6a32, roughness: 0.85 }),
      bucket: std({ color: 0x3a3c40, roughness: 0.6 }), rack: std({ color: 0x8a9094, metalness: 0.6, roughness: 0.4 }) };
    const flowerCols = [0xd83a5a, 0xf2d24a, 0xf4f0e8, 0xe87a2a, 0xb84ab8].map((c) => std({ color: c, roughness: 0.7 }));
    const boxCols = [0xc8a878, 0xe8e2d0, 0x4a7ab8, 0xd84a3a].map((c) => std({ color: c, roughness: 0.7 }));
    const phone = () => `02-${3100 + Math.floor(r() * 800)}-${1000 + Math.floor(r() * 9000)}`;
    const trade = (n) => /편의점/.test(n) ? 'cvs' : /치킨|분식|국밥|족발/.test(n) ? 'food' : /카페|커피|빵/.test(n) ? 'cafe' : /플라워/.test(n) ? 'flower' : /약국|치과|내과/.test(n) ? 'med'
      : /폰/.test(n) ? 'phone' : /중개사/.test(n) ? 'realty' : /헤어/.test(n) ? 'salon' : /다이소/.test(n) ? 'mart' : /안경/.test(n) ? 'optic' : /신협/.test(n) ? 'bank' : /정육/.test(n) ? 'meat' : 'other';
    // window posters by trade: [headline, line 2, colour]
    const POST = { cvs: [['1+1', '행사 상품', '#d8261c'], ['택배', '접수 · 픽업', '#1d4f9a'], ['도시락', '신상품 출시', '#2a7a3a']], food: [['배달', '전 메뉴 가능', '#c23a2a'], ['오늘의 메뉴', '점심 특선 8,000원', '#2a2a2a'], ['포장 할인', '1,000원 할인', '#d07a1a']],
      cafe: [['아메리카노', '2,000원', '#4a2e1e'], ['NEW', '딸기 라떼', '#d84a6a'], ['테이크아웃', '할인', '#2a5a3a']], flower: [['꽃다발', '주문 제작', '#b83a6a'], ['화환 배달', '경조사', '#3a6a3a']],
      med: [['진료 시간', '평일 09:00~18:00', '#1d5f8a'], ['처방 조제', '친절 상담', '#2a8a4a']], phone: [['최신폰', '개통 상담', '#7a2a7a'], ['요금제', '할인 상담', '#1d4f9a'], ['중고폰', '매입', '#d8261c']],
      salon: [['커트', '15,000원', '#2a2a2a'], ['펌 · 염색', '예약 환영', '#b84a6a']], mart: [['생활용품', '1,000원부터', '#c8141a'], ['대용량', '세일', '#1d4f9a']], optic: [['안경 맞춤', '30분 완성', '#2a4a7a'], ['콘택트렌즈', '상시 할인', '#1d6a8a']],
      bank: [['365', '자동화 코너', '#1d3f7a'], ['적금 특판', '연 4.0%', '#d8261c']], meat: [['한우', '1등급', '#a01a1a'], ['삼겹살', '특가', '#d84a3a']], realty: [['매매 · 전세', '상담 환영', '#2a2a2a']], other: [['영업 중', 'OPEN', '#2a6a4a']] };
    const poster = (t, k) => cell(`po|${t}|${k}`, 128, 180, (g, w, h) => { const [a, b, col] = POST[t][k];
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = col; g.fillRect(0, 0, w, 64); g.fillRect(0, h - 14, w, 14);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = FF('BlackHanSans', a.length > 4 ? 22 : 34); g.fillText(a, w / 2, 34);
      g.fillStyle = col; g.font = FF('DoHyeon', b.length > 8 ? 15 : 20); g.fillText(b, w / 2, 100); g.fillStyle = '#888'; g.fillRect(16, 128, w - 32, 2); g.font = FF('GothicA1', 11); g.fillText('자세한 내용은 매장 문의', w / 2, 146); });
    const hours = cell('hours', 96, 128, (g, w, h) => { g.fillStyle = 'rgba(255,255,255,0.94)'; g.fillRect(0, 0, w, h); g.fillStyle = '#222'; g.textAlign = 'center'; g.font = FF('BlackHanSans', 18); g.fillText('OPEN', w / 2, 24);
      g.font = FF('GothicA1', 13); g.fillText('평일 10:00~22:00', w / 2, 50); g.fillText('주말 11:00~21:00', w / 2, 68); g.fillStyle = '#1d4f9a'; g.fillRect(8, 84, w - 16, 18); g.fillStyle = '#fff'; g.font = FF('GothicA1', 11); g.fillText('카드 · 현금 · 간편결제', w / 2, 97);
      g.fillStyle = '#d8261c'; g.fillRect(8, 106, w - 16, 16); g.fillStyle = '#fff'; g.fillText('CCTV 녹화 중', w / 2, 118); });
    const pp = (t) => cell(`pp|${t}`, 128, 32, (g, w, h) => { g.fillStyle = 'rgba(250,250,250,0.92)'; g.fillRect(0, 0, w, h); g.fillStyle = '#c8141a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = FF('GothicA1', 18); g.fillText(t, w / 2, h / 2 + 1); });
    const notice = cell('notice', 96, 128, (g, w, h) => { g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, w, h); g.fillStyle = '#222'; g.textAlign = 'center'; g.font = FF('BlackHanSans', 20); g.fillText('임시 휴업', w / 2, 30);
      g.font = FF('Gaegu', 13); ['주민 대피 안내에 따라', '당분간 영업을', '중단합니다.', '- 점주 -'].forEach((t, i) => g.fillText(t, w / 2, 56 + i * 17)); g.fillStyle = 'rgba(220,210,150,0.6)'; g.fillRect(30, -4, 36, 12); });
    const listing = (i) => cell(`ls|${i}`, 64, 80, (g, w, h) => { g.fillStyle = '#fafaf4'; g.fillRect(0, 0, w, h); g.fillStyle = ['#c8141a', '#1d4f9a', '#2a7a3a'][i % 3]; g.fillRect(0, 0, w, 18); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = FF('BlackHanSans', 12); g.fillText(['매매', '전세', '월세'][i % 3], w / 2, 14);
      g.fillStyle = '#222'; g.font = FF('GothicA1', 9); g.fillText(['아파트 84㎡', '오피스텔', '상가 1층', '빌라 3룸'][i % 4], w / 2, 34); g.font = FF('DoHyeon', 13); g.fillText(`${2 + (i * 7) % 9}억 ${(i * 3) % 10}천`, w / 2, 54); g.fillStyle = '#888'; g.fillRect(8, 64, w - 16, 1); });
    const band = (sh, cols) => cell(`bd|${sh.name}`, 512, 40, (g, w, h) => { g.fillStyle = cols; g.globalAlpha = 0.92; g.fillRect(0, 0, w, h); g.globalAlpha = 1; g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = FF('DoHyeon', 24); g.fillText(sh.name, 12, h / 2 + 1);
      g.textAlign = 'right'; g.font = FF('GothicA1', 18); g.fillText(`${sh.sub ? sh.sub + '   ' : ''}☎ ${phone()}`, w - 12, h / 2 + 1); });
    const cube = (sh, cols) => cell(`cb|${sh.name}`, 96, 96, (g, w, h) => { g.fillStyle = cols; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const t = sh.name.split(' ').pop(); g.font = FF('BlackHanSans', t.length > 3 ? 20 : 28); g.fillText(t, w / 2, h / 2 + 2); g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 3; g.strokeRect(5, 5, w - 10, h - 10); });
    const xban = (t, cols) => cell(`xb|${t}`, 96, 280, (g, w, h) => { const [a, b, col] = POST[t][0]; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = col; g.fillRect(0, 0, w, 90); g.fillRect(0, h - 40, w, 40);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = FF('BlackHanSans', a.length > 4 ? 18 : 28); g.fillText(a, w / 2, 56); g.fillStyle = col; g.font = FF('DoHyeon', 16); g.fillText(b, w / 2, 130);
      g.fillStyle = '#ddd'; g.fillRect(14, 150, w - 28, 80); g.fillStyle = '#999'; g.font = FF('GothicA1', 10); g.fillText('상담 · 문의 환영', w / 2, 248); g.fillStyle = '#fff'; g.fillText('매장 문의', w / 2, h - 16); });
    const barber = cell('barber', 64, 128, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); for (let k = -4; k < 10; k++) { g.fillStyle = k % 2 ? '#d8261c' : '#1d4f9a'; g.beginPath(); g.moveTo(0, k * 24); g.lineTo(w, k * 24 + 30); g.lineTo(w, k * 24 + 40); g.lineTo(0, k * 24 + 10); g.fill(); } });

    // pack by size class first so the shelves stay full: tall prints, posters, then the per-shop bands and cubes
    const avenue = (kit.shops || []).filter((sh) => Math.abs(sh.cx) >= 14 && Math.abs(sh.cx) <= 18);
    for (const t of ['med', 'phone', 'optic']) xban(t, '');
    for (const t of Object.keys(POST)) POST[t].forEach((_, k) => poster(t, k));
    for (let k = 0; k < 18; k++) listing(k);
    for (const sh of avenue) band(sh, sh.col[0]);
    for (const sh of avenue) cube(sh, sh.col[0]);
    for (const sh of avenue) {
      const g = new THREE.Group(), sw = sh.sw, t = trade(sh.name), col = sh.col[0], side = (sh.idx % 2) ? 1 : -1, d0 = side * (sw / 2 - 1.15);
      const add = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; };
      if (sh.shut === 'full') { add(quad(0.3, 0.4, notice), stick, -sw / 4 + r() * 0.6, 1.5, 0.135, (r() - 0.5) * 0.06); }
      else {
        // frameless glass double door: patch fittings, centre gap, two stainless pull bars on stand-offs, threshold, mat
        for (const e of [-1, 0, 1]) add(new THREE.BoxGeometry(e ? 0.06 : 0.02, 2.4, 0.06), M.steel, d0 + e * 0.9, 1.5, 0.04);
        add(new THREE.BoxGeometry(1.86, 0.06, 0.06), M.steel, d0, 2.73, 0.04);
        for (const e of [-1, 1]) for (const y of [0.42, 2.62]) add(new THREE.BoxGeometry(0.16, 0.12, 0.04), M.steel, d0 + e * 0.1, y, 0.04);
        for (const e of [-1, 1]) { add(new THREE.CylinderGeometry(0.016, 0.016, 0.95, 8), M.steel, d0 + e * 0.11, 1.15, 0.1); for (const y of [0.75, 1.55]) add(new THREE.BoxGeometry(0.02, 0.02, 0.07), M.steel, d0 + e * 0.11, y, 0.065); }
        add(new THREE.BoxGeometry(1.86, 0.02, 0.16), M.steel, d0, 0.31, 0.06);
        add(new THREE.PlaneGeometry(1.4, 0.7).rotateX(-Math.PI / 2), M.mat, d0, 0.157, 0.5);
        const low = sh.shut === 'half';
        add(quad(0.22, 0.055, pp('당기세요')), stick, d0 - 0.4, 1.35, 0.032); add(quad(0.22, 0.055, pp('미세요')), stick, d0 + 0.4, 1.35, 0.032);
        add(quad(0.26, 0.35, hours), stick, d0 - side * 1.2, low ? 1.2 : 1.45, 0.032);
        // posters on the fixed glass
        const nP = t === 'realty' ? 0 : 1 + Math.floor(r() * 3);
        for (let k = 0; k < nP; k++) { add(quad(0.5, 0.7, poster(t, k % POST[t].length)), stick, side < 0 ? sw / 2 - 0.45 - k * 0.68 : -sw / 2 + 0.45 + k * 0.68, low ? 1.0 : 1.4, 0.032); }
        if (t === 'realty') for (let k = 0; k < 18; k++) add(quad(0.21, 0.27, listing(k)), stick, (side < 0 ? 1 : -1) * (sw / 2 - 0.3 - (k % 6) * 0.25), (low ? 1.45 : 2.05) - Math.floor(k / 6) * 0.31, 0.032);
        if (!low) add(quad(Math.min(sw - 2.4, 4.2), 0.3, band(sh, col)), stick, -side * (sw / 2 - 0.2 - Math.min(sw - 2.4, 4.2) / 2), 2.98, 0.032);
        // small lit cube sign projecting at the shop edge (돌출 간판)
        const ce = -side * (sw / 2 + 0.25), cs = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.6, 0.6), [lit, lit, M.dark, M.dark, M.dark, M.dark]);
        const c2 = cube(sh, col); const cg = cs.geometry, uv = cg.attributes.uv; for (let i = 0; i < 8; i++) uv.setXY(i, uv.getX(i) ? c2[2] : c2[0], uv.getY(i) ? c2[3] : c2[1]);
        cs.position.set(ce, 2.95, 0.62); g.add(cs); add(new THREE.BoxGeometry(0.04, 0.04, 0.34), M.dark, ce, 3.15, 0.17); add(new THREE.BoxGeometry(0.04, 0.04, 0.34), M.dark, ce, 2.75, 0.17);
        if (t === 'salon') { add(new THREE.CylinderGeometry(0.12, 0.12, 0.7, 14), stick, ce, 2.0, 0.3); const cyl = g.children[g.children.length - 1]; const u2 = cyl.geometry.attributes.uv; for (let i = 0; i < u2.count; i++) u2.setXY(i, barber[0] + u2.getX(i) * (barber[2] - barber[0]), barber[1] + u2.getY(i) * (barber[3] - barber[1]));
          for (const y of [1.6, 2.4]) add(new THREE.SphereGeometry(0.13, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M.steel, ce, y, 0.3, 0).rotation.x = y < 2 ? Math.PI : 0; add(new THREE.BoxGeometry(0.04, 0.04, 0.3), M.dark, ce, 2.0, 0.15); }
        // goods and furniture on the pavement by trade
        if (t === 'cvs') { const tx = -side * (sw / 2 - 1.6);
          add(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 16), M.table, tx, 0.88, 1.7); add(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6), M.table, tx, 0.52, 1.7); add(new THREE.CylinderGeometry(0.25, 0.28, 0.02, 12), M.table, tx, 0.165, 1.7);
          add(new THREE.CylinderGeometry(0.025, 0.025, 2.3, 6), M.steel, tx, 1.3, 1.7); add(new THREE.ConeGeometry(1.15, 0.45, 8, 1, true), M.umbrella, tx, 2.35, 1.7);
          for (const [dx, dz] of [[-0.62, 0], [0.62, 0], [0, 0.62]]) { const ch = new THREE.Group(); ch.add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, 0.4).translate(0, 0.45, 0), M.chair), new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.38, 0.04).translate(0, 0.66, -0.19), M.chair));
            for (const [lx, lz] of [[-0.17, -0.17], [0.17, -0.17], [0.17, 0.17], [-0.17, 0.17]]) ch.add(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.3, 0.03).translate(lx, 0.29, lz), M.chair));
            ch.position.set(tx + dx, 0.1525, 1.7 + dz); ch.rotation.y = Math.atan2(-dx, -dz) + (r() - 0.5) * 0.5; g.add(ch); }
          for (let k = 0; k < 3; k++) add(new THREE.BoxGeometry(0.45, 0.28, 0.33), k % 2 ? M.crate2 : M.crate, d0 + side * 1.3, 0.3 + k * 0.29, 0.35, (r() - 0.5) * 0.2); }
        if (t === 'food') { const lx = -side * (sw / 2 - 0.35);
          for (const dz of [0.3, 0.72]) add(new THREE.CylinderGeometry(0.17, 0.17, 1.15, 12), M.lpg, lx, 0.73, dz);
          for (let k = 0; k < 6; k++) { const ch = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.38), k % 2 ? M.chairR : M.chairR); ch.position.set(d0 + side * 1.25, 0.2 + k * 0.07, 0.4); g.add(ch); }
          for (const [lx2, lz] of [[-0.16, -0.16], [0.16, -0.16], [0.16, 0.16], [-0.16, 0.16]]) add(new THREE.BoxGeometry(0.03, 0.42, 0.03), M.chairR, d0 + side * 1.25 + lx2, 0.36, 0.4 + lz); }
        if (t === 'cafe') for (const e of [-1, 1]) { const px = d0 + e * 1.25; add(new THREE.CylinderGeometry(0.24, 0.19, 0.5, 12), M.potW, px, 0.4, 0.35); add(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 6), M.pot, px, 1.0, 0.35); add(new THREE.IcosahedronGeometry(0.38, 1), M.leaf, px, 1.55, 0.35); }
        if (t === 'flower') for (let k = 0; k < 8; k++) { const bx = -side * (sw / 2 - 0.4 - (k % 4) * 0.42), bz = 0.35 + Math.floor(k / 4) * 0.42, hh = Math.floor(k / 4) ? 0.32 : 0.45;
          add(new THREE.CylinderGeometry(0.17, 0.14, hh, 10), M.bucket, bx, 0.1525 + hh / 2, bz); for (let f = 0; f < 5; f++) add(new THREE.IcosahedronGeometry(0.07, 0), flowerCols[(k + f) % 5], bx + (r() - 0.5) * 0.18, 0.1525 + hh + 0.12 + r() * 0.15, bz + (r() - 0.5) * 0.18);
          add(new THREE.IcosahedronGeometry(0.13, 0), M.leaf, bx, 0.1525 + hh + 0.06, bz); }
        if (t === 'mart') { const rx = -side * (sw / 2 - 0.9); add(new THREE.BoxGeometry(1.4, 1.3, 0.05), M.rack, rx, 0.82, 0.2); for (const y of [0.45, 0.85, 1.25]) { add(new THREE.BoxGeometry(1.4, 0.03, 0.45), M.rack, rx, y, 0.42); for (let k = 0; k < 4; k++) add(new THREE.BoxGeometry(0.28, 0.22, 0.3), boxCols[(k + Math.round(y * 10)) % 4], rx - 0.5 + k * 0.33, y + 0.125, 0.42); } }
        if (t === 'med' || t === 'phone' || t === 'optic') { const bx = -side * (sw / 2 - 0.7), fr = new THREE.Group();
          fr.add(new THREE.Mesh(quad(0.6, 1.75, xban(t, sh.name)), stick)); fr.children[0].position.set(0, 1.08, 0.012); fr.children[0].material = stick;
          for (const e of [-1, 1]) fr.add(new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 2.0, 5).rotateZ(e * 0.33).translate(0, 1.07, -0.02), M.dark));
          fr.add(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.0, 5).rotateX(Math.PI / 2 - 0.35).translate(0, 0.62, -0.2), M.dark));
          fr.position.set(bx, 0.1525, 0.9); fr.rotation.y = (r() - 0.5) * 0.6; g.add(fr); }
      }
      g.position.set(sh.cx, 0, sh.cz); g.rotation.y = Math.atan2(sh.nx, sh.nz); B.addObject(g);
    }
    tex.needsUpdate = true;
  }

  // ---------------------------------------------------------------- street life: what a lived-in Korean avenue has at eye level
  streetLife() {
    const C = this.C, A = C.avenueHalf, r = this.rnd, B = this.B, city = this.city, kit = city.kit;
    const std = (o) => new THREE.MeshStandardMaterial(o);
    const deco = (o) => std({ polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, ...o });
    const M = { steel: std({ color: 0xb8bcc0, metalness: 0.8, roughness: 0.35 }), dark: std({ color: 0x2a2c2e, metalness: 0.5, roughness: 0.5 }),
      green: std({ color: 0x4d6b52, metalness: 0.3, roughness: 0.55 }), red: std({ color: 0xb8231c, metalness: 0.3, roughness: 0.45 }), yellow: std({ color: 0xd8a818, roughness: 0.5 }),
      black: std({ color: 0x151617, roughness: 0.7 }), tyre: std({ color: 0x1b1b1c, roughness: 0.9 }), white: std({ color: 0xe8e6e0, roughness: 0.5 }),
      bag: std({ map: bagTex(), roughness: 0.55, metalness: 0.0 }), grate: deco({ map: gratingTex(), roughness: 0.7, metalness: 0.5 }),
      manhole: deco({ map: manholeTex(), roughness: 0.6, metalness: 0.5 }), patch: deco({ color: 0x4c4c4a, roughness: 0.85 }) };
    const shelters = [[-14.2, 66], [14.2, -70]], exit = [14.5, 22];
    const clear = (x, z, d) => !shelters.some(([sx, sz]) => Math.sign(sx) === Math.sign(x) && Math.abs(sz - z) < d + 2.2) && !(x > 0 && Math.abs(z - exit[1]) < d + 5)
      && !(city.trees || []).some((t) => Math.sign(t.x) === Math.sign(x) && Math.abs(t.z - z) < d + 0.8) && !C.cross.some((c) => Math.abs(z - c) < 12 + d);
    const lampZ = (x) => { const out = []; for (let z = -210; z < 215; z += 26) out.push(x < 0 ? z : z + 13); return out; };
    const nearLamp = (x, z, d) => lampZ(x).some((lz) => Math.abs(lz - z) < d);

    // shopfronts: striped awnings over cafes and restaurants, A-frame boards on the pavement
    const aw = new Map();
    for (const sh of kit.shops || []) {
      if (Math.abs(sh.cx) < 14 || Math.abs(sh.cx) > 18) continue;   // the avenue rows only
      const s = Math.sign(sh.cx), rot = Math.atan2(sh.nx, sh.nz), along = (o) => sh.cz + o;
      if ((sh.cat === 'cafe' || sh.cat === 'restaurant') && r() < 0.75 && clear(sh.cx, sh.cz, sh.sw / 2 - 1)) {
        const col = sh.col[0] === '#ffffff' || sh.col[0].startsWith('#f') ? sh.col[1] : sh.col[0];
        if (!aw.has(col)) aw.set(col, std({ map: awningTex(col), roughness: 0.85, side: THREE.DoubleSide }));
        const g = new THREE.Group(), w = sh.sw + 0.2, out = 1.35, drop = 0.55, slope = Math.hypot(out, drop);
        const cloth = new THREE.Mesh(new THREE.PlaneGeometry(w, slope), aw.get(col)); cloth.rotation.x = -Math.PI / 2 + Math.atan2(drop, out); cloth.position.set(0, 3.3 - drop / 2, out / 2); g.add(cloth);
        const val = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.22), aw.get(col)); val.position.set(0, 3.3 - drop - 0.11, out); g.add(val);
        g.add(new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, 0.06).translate(0, 3.3 - drop, out), M.dark), new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.1, 0.12).translate(0, 3.32, 0.06), M.dark));
        for (const e of [-1, 1]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, slope), M.dark); arm.rotation.x = Math.atan2(drop, out); arm.position.set(e * (w / 2 - 0.1), 3.3 - drop / 2 - 0.03, out / 2); g.add(arm); }
        g.position.set(sh.cx, 0, sh.cz); g.rotation.y = rot; B.addObject(g);
      }
      if (r() < 0.5) {
        const off = (r() < 0.5 ? -1 : 1) * (sh.sw / 2 - 0.6), z = along(off), x = sh.cx + sh.nx * 1.05;
        if (!clear(x, z, 0.6) || nearLamp(x, z, 1.2)) continue;
        const face = std({ map: boxTexture(sh.name, sh.sub || sh.cat.toUpperCase(), sh.col, 0.56, 0.86, 'border'), roughness: 0.5 });
        const g = new THREE.Group();
        for (const e of [-1, 1]) { const pnl = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.92, 0.025), [M.dark, M.dark, M.dark, M.dark, e > 0 ? face : M.dark, e > 0 ? M.dark : face]);
          pnl.rotation.x = -e * 0.2; pnl.position.set(0, 0.45, e * 0.1); g.add(pnl); }
        g.position.set(x, 0.1525, z); g.rotation.y = rot + (r() - 0.5) * 0.4; B.addObject(g);
      }
    }
    // tree grates around the street trees
    for (const t of city.trees || []) B.add(new THREE.PlaneGeometry(1.3, 1.3).rotateX(-Math.PI / 2).translate(t.x, 0.156, t.z), M.grate);
    // ground-level transformer cabinets (green), on the kerb side between the lamps
    for (const [x, z] of [[-12.95, -170], [-12.95, -67], [-12.95, 37], [-12.95, 140], [12.95, -158], [12.95, -80], [12.95, 50], [12.95, 152]]) {
      const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.25, 1.5).translate(0, 0.78, 0), M.green), new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.15, 1.6).translate(0, 0.08, 0), city.kit ? M.dark : M.dark));
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.04, 1.55).translate(0, 1.42, 0), M.green));
      for (const dz of [-0.36, 0.36]) g.add(new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.0, 0.68).translate(-Math.sign(x) * 0.385, 0.78, dz), M.green));
      const warn = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.2), M.yellow); warn.position.set(-Math.sign(x) * 0.397, 1.15, 0.36); warn.rotation.y = -Math.sign(x) * Math.PI / 2; g.add(warn);
      g.position.set(x, 0.1525, z); B.addObject(g); this.world.addBoxCentered(V(x, 0.8, z), V(0.85, 1.4, 1.6), { surface: 'metal', cover: true });
    }
    // fire hydrants (red, yellow cap band) near each crossing
    for (const zc of C.cross) for (const s of [-1, 1]) for (const e of [-1, 1]) {
      const x = s * 12.55, z = zc + e * 14.5; if (!clear(x, z - e * 3, 0) && Math.abs(z - zc) < 12) continue;
      const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.7, 14).translate(0, 0.35, 0), M.red), new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.7, 0), M.red));
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.06, 14).translate(0, 0.6, 0), M.yellow));
      for (const a of [0, Math.PI / 2, Math.PI]) { const n = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.12, 10), M.red); n.rotation.z = Math.PI / 2; n.position.set(Math.cos(a) * 0.17, 0.48, Math.sin(a) * 0.17); n.rotation.y = -a; g.add(n); }
      g.position.set(x, 0.1525, z); B.addObject(g); this.world.addBoxCentered(V(x, 0.5, z), V(0.32, 0.8, 0.32), { surface: 'metal', cover: false });
    }
    // stainless bollards along the kerb at the crossings
    const bol = new THREE.CylinderGeometry(0.1, 0.11, 0.85, 14);
    for (const zc of C.cross) for (const s of [-1, 1]) for (const e of [-1, 1]) for (let k = -2; k <= 2; k++) {
      const x = s * (A + 0.35), z = zc + e * 9 + k * 0.85; B.add(bol.clone().translate(x, 0.1525 + 0.425, z), M.steel);
      B.add(new THREE.CylinderGeometry(0.112, 0.112, 0.06, 14).translate(x, 0.1525 + 0.7, z), M.yellow);
      this.world.addBoxCentered(V(x, 0.58, z), V(0.22, 0.85, 0.22), { surface: 'metal', cover: false });
    }
    // volume-rate rubbish bags piled at the lamp posts (collection night)
    const bagG = new THREE.SphereGeometry(0.3, 12, 9);
    for (const [x, z] of [[-13.2, -157], [-13.2, -53], [-13.2, 77], [-13.2, 181], [13.2, -170], [13.2, -14], [13.2, 90], [13.2, 168]]) {
      const n = 3 + Math.floor(r() * 4);
      for (let i = 0; i < n; i++) { const g = bagG.clone(), sx = 0.8 + r() * 0.3, sy = 0.9 + r() * 0.4;
        g.scale(sx, sy, 0.8 + r() * 0.3); g.rotateY(r() * 6); const lay = i < 4 ? 0 : 1;
        const bx = x + (r() - 0.5) * 0.7 + Math.sign(x) * 0.15, by = 0.1525 + 0.3 * sy * 0.8 + lay * 0.4, bz = z + (i % 4 - 1.5) * 0.42 + (r() - 0.5) * 0.1;
        { const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const yy = p.getY(k); if (yy < -0.1) p.setY(k, -0.1 - (-0.1 - yy) * 0.35); } g.computeVertexNormals(); }   // flattened where it sits
        g.translate(bx, by, bz); B.add(g, M.bag);
        B.add(new THREE.ConeGeometry(0.07, 0.2, 8).rotateZ((r() - 0.5) * 0.8).translate(bx, by + 0.3 * sy + 0.04, bz), M.bag); }   // tied neck
    }
    // parked delivery scooters on the pavement, nose to the kerb
    const scooter = () => { const g = new THREE.Group();
      for (const zx of [-0.62, 0.62]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.065, 8, 18), M.tyre); t.position.set(0, 0.265, zx); t.rotation.y = Math.PI / 2; g.add(t);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 12), M.steel); hub.rotation.z = Math.PI / 2; hub.position.set(0, 0.265, zx); g.add(hub); }
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.7).translate(0, 0.34, -0.05), M.dark));              // floorboard
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.62).translate(0, 0.62, -0.38), M.white));           // rear body
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.55).translate(0, 0.88, -0.35), M.black));             // seat
      const fr = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.7, 0.14), M.white); fr.rotation.x = -0.32; fr.position.set(0, 0.68, 0.42); g.add(fr);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8), M.dark); stem.rotation.x = -0.32; stem.position.set(0, 1.05, 0.53); g.add(stem);
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.035, 0.035).translate(0, 1.28, 0.6), M.dark));
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.48).translate(0, 1.16, -0.62), M.red));               // delivery box
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.5).translate(0, 0.93, -0.62), M.dark));
      g.rotation.z = 0.09; return g; };
    for (const [x, z] of [[-15.1, -40], [-15.1, 112], [15.1, -105], [15.1, 121], [-15.1, -186]]) { if (!clear(x, z, 0.6)) continue;
      const sc = scooter(); sc.position.set(x, 0.1525, z); sc.rotation.y = (x < 0 ? -1 : 1) * Math.PI / 2 + (r() - 0.5) * 0.3; B.addObject(sc);
      this.world.addBoxCentered(V(x, 0.7, z), V(1.6, 1.4, 0.6), { surface: 'metal', cover: false }); }
    // litter: flyers, receipts and cups dropped along the kerbs and pavements during the evacuation
    { const paper = deco({ map: canvasTex(64, 64, (g) => { g.fillStyle = '#ece8de'; g.fillRect(4, 8, 56, 46); g.fillStyle = '#6a6a6a'; for (let y = 16; y < 50; y += 6) g.fillRect(10, y, 30 + Math.random() * 14, 2); }), transparent: true, alphaTest: 0.5, roughness: 0.9 });
      const cup = std({ color: 0xe8e4dc, roughness: 0.6 });
      for (let i = 0; i < 140; i++) { const side = r() < 0.5 ? -1 : 1, onWalk = r() < 0.55, x = side * (onWalk ? A + 0.4 + r() * 3.4 : A - 0.2 - r() * 1.6), z = C.bounds.minZ + 5 + r() * (C.bounds.maxZ - C.bounds.minZ - 10);
        const y = onWalk ? 0.157 : 0.026, sz = 0.18 + r() * 0.16;
        if (r() < 0.85) B.add(new THREE.PlaneGeometry(sz, sz * 1.3).rotateX(-Math.PI / 2).rotateY(r() * 6).translate(x, y, z), paper);
        else { const c = new THREE.CylinderGeometry(0.04, 0.03, 0.11, 10).rotateZ(Math.PI / 2).rotateY(r() * 6).translate(x, y + 0.037, z); B.add(c, cup); } } }
    // road: lane arrows before the stop lines, manholes, patched trenches
    const arS = deco({ map: arrowTex(false), transparent: true, alphaTest: 0.4, roughness: 0.8, color: 0xe2ddd0 }), arT = deco({ map: arrowTex(true), transparent: true, alphaTest: 0.4, roughness: 0.8, color: 0xe2ddd0 });
    for (const zc of C.cross) for (const [x, dir] of [[-3, 1], [-9, 1], [3, -1], [9, -1]]) {
      const z = zc - dir * 30; if (z < C.bounds.minZ + 5 || z > C.bounds.maxZ - 5) continue;
      const g = new THREE.PlaneGeometry(1.75, 5).rotateX(-Math.PI / 2); if (dir > 0) g.rotateY(Math.PI); g.translate(x, 0.024, z); B.add(g, Math.abs(x) === 9 ? arT : arS);
    }
    for (let i = 0; i < 16; i++) { const x = (r() - 0.5) * 2 * (A - 1.5), z = C.bounds.minZ + 10 + r() * (C.bounds.maxZ - C.bounds.minZ - 20);
      B.add(new THREE.CircleGeometry(0.33, 20).rotateX(-Math.PI / 2).translate(x, 0.02, z), M.manhole); }
    for (let i = 0; i < 9; i++) { const w = 0.6 + r() * 1.2, l = 3 + r() * 9, x = (r() - 0.5) * 2 * (A - 1.5), z = C.bounds.minZ + 10 + r() * (C.bounds.maxZ - C.bounds.minZ - 20);
      B.add(new THREE.PlaneGeometry(r() < 0.5 ? w : l, r() < 0.5 ? l : w).rotateX(-Math.PI / 2).translate(x, 0.018, z), M.patch); }
  }

}

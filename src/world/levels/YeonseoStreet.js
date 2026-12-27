// M02 Yeonseo: what makes the avenue read as a Korean street (all names fictional).
//   - upper-floor tenants: 2F fascia boards, vinyl lettering on the 3F-5F windows (academies, clinics,
//     PC bang …), projecting vertical signs at the building ends, lettering on the parapet of the towers
//   - road paint: double yellow centre line (중앙선), stop lines, the side streets' yellow centre line and
//     no-parking edge lines
//   - signals: far-side poles with a mast arm over the lanes, horizontal 4-lens heads (dark: blackout),
//     pedestrian heads, blue road-name plates
//   - side streets: concrete utility poles with cross-arms, transformers, sagging wires and service drops
//   - sidewalks: interlocking pavers with a granite kerb and yellow tactile blocks at the crossings
// Everything static is merged per material (a few dozen draw calls for the whole street).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TENANTS, boxSign, verticalSign, channelSign } from '../korea/Signs.js';
import { windowSlots } from '../Facade.js';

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

// interlocking pavers, 2 x 2 m tile: grey 200x100 blocks in a herringbone-ish stretcher bond with a few rose ones
let paverTex = null;
function pavers() {
  if (paverTex) return paverTex;
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  let r = 11; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  g.fillStyle = '#6e6c68'; g.fillRect(0, 0, S, S);
  const bw = S / 10, bh = S / 20;   // 0.2 x 0.1 m
  for (let row = 0; row < 20; row++) for (let col = -1; col < 11; col++) {
    const x = col * bw + (row % 2 ? bw / 2 : 0), y = row * bh; const v = rnd();
    const base = v < 0.12 ? [150, 118, 110] : v < 0.2 ? [120, 118, 112] : [146, 144, 138];
    const k = 0.9 + rnd() * 0.18; g.fillStyle = `rgb(${base.map((q) => Math.min(255, q * k | 0)).join(',')})`;
    g.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
  }
  for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '30,28,26' : '230,228,220'},${rnd() * 0.09})`; g.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 3, 1 + rnd() * 3); }
  for (let i = 0; i < 14; i++) { const x = rnd() * S, y = rnd() * S, rr = 10 + rnd() * 40, gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, `rgba(40,36,30,${0.05 + rnd() * 0.08})`); gr.addColorStop(1, 'rgba(40,36,30,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
  paverTex = new THREE.CanvasTexture(c); paverTex.colorSpace = THREE.SRGBColorSpace; paverTex.wrapS = paverTex.wrapT = THREE.RepeatWrapping; paverTex.anisotropy = 8;
  return paverTex;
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
];
const BLADES = [['치과', '#00708a', '#ffffff'], ['학원', '#1d3f8a', '#ffffff'], ['PC방', '#2a1a6a', '#ffd400'], ['노래방', '#8a1a6a', '#ffffff'], ['내과', '#ffffff', '#1d6a3a'],
  ['당구', '#1a6a3a', '#ffffff'], ['한의원', '#5a3a1a', '#f4ecd8'], ['모텔', '#c8141a', '#ffffff'], ['호프', '#f2b705', '#3a1a0a'], ['약국', '#1f8a4c', '#ffffff'], ['교회', '#ffffff', '#5a1a1a']];

export class YeonseoStreet {
  constructor(game, city) { this.game = game; this.city = city; this.scene = game.renderer.scene; this.world = game.world; let r = 20290314; this.rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647); }

  build(rows, C) {
    this.B = new Batch(this.scene); this.C = C;
    this.signage(rows);
    this.roadPaint();
    this.sidewalks();
    this.signals();
    this.poles(rows);
    this.out = this.B.flush({ shadow: [this.mats().conc, this.mats().pole] });
  }

  mats() {
    if (this._m) return this._m;
    const std = (o) => new THREE.MeshStandardMaterial(o);
    const paint = (color) => std({ color, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    this._m = {
      white: paint(0xe2ddd0), yellow: paint(0xd8a818),
      pave: std({ map: pavers(), roughness: 0.92, color: 0x8c8a86 }), kerb: std({ color: 0xb4b0a6, roughness: 0.8 }),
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
      // 2F fascia boards (one or two side by side) above the shop ledge
      if (floors >= 3) {
        const n = len > 22 && r() < 0.6 ? 2 : 1, w = Math.min(12, (len - 1.6) / n - 0.4);
        for (let i = 0; i < n; i++) {
          const [name, sub, cols, style] = FASCIA[fi++ % FASCIA.length];
          const along = n === 1 ? (r() - 0.5) * Math.max(0, len - 2 - w) : (i - 0.5) * (len - 1.6) / 2;
          place(boxSign(name, sub, cols, w, 1.15, { style }), along, 5.36);
        }
      }
      // vinyl lettering on the 3F-5F windows
      const p = { cx: wallX, cz: b.z, nx, nz: 0, len, floors, startFloor: 2 };
      const slots = windowSlots(p, 'korea'); const byFloor = new Map();
      for (const sl of slots) { if (sl.f > 4) continue; if (!byFloor.has(sl.f)) byFloor.set(sl.f, []); byFloor.get(sl.f).push(sl); }
      for (const [, list] of byFloor) {
        if (r() > 0.45) continue;
        const [text, color] = TENANTS[ti++ % TENANTS.length];
        const n = Math.min(list.length, 1 + Math.floor(r() * 3)), i0 = Math.floor(r() * (list.length - n + 1));
        for (let i = i0; i < i0 + n; i++) {
          const sl = list[i]; const l = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.05), windowSheet(text, color));
          l.position.set(sl.x + nx * 0.036, sl.y, sl.z); l.rotation.y = sl.rot; this.B.addObject(l);
        }
      }
      // projecting vertical sign at one end of the avenue face
      if (floors >= 4 && r() < 0.55) {
        const [text, bg, fg] = BLADES[bi++ % BLADES.length], H = Math.min(4, floors - 2) * 3 - 0.8;
        const end = r() < 0.5 ? -1 : 1; place(verticalSign(text, bg, fg, 0.7, H), end * (len / 2 - 0.3), 6.4 + H / 2);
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
}

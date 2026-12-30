// M03 Hantan river: the valley floor as it really looks along the Imjin/Hantan front in late autumn —
// harvested rice paddies stepped on the valley floor with earth levees and rain standing in them, white silage
// bales left at the field edges, vinyl greenhouse rows by the hamlet, reed beds on the river banks, the
// defense line's concertina wire with mine-warning triangles, and the clutter of a farm hamlet (jar terrace,
// LPG bottles, a raised wooden bench, boiler flues).
// Every plot is hand placed. Paddy plots flatten the terrain themselves (farmHeight), so the ground the
// player walks on and the drawn field agree.
import * as THREE from 'three';
import { pbr } from '../../render/TextureFactory.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// paddy plots [minX, maxX, minZ, maxZ] — each one its own terrace level
export const PADDIES = [
  [34, 62, 45, 63], [64, 92, 45, 63], [94, 124, 46, 64],
  [66, 92, 84, 104], [94, 122, 84, 104], [66, 92, 107, 128], [94, 122, 107, 128],
  [-62, -36, 70, 104], [-90, -64, 70, 104], [-122, -92, 72, 104],
];
export const GREENHOUSES = [[40, 84, 8, 24], [50, 84, 8, 24], [60, 84, 8, 24], [40, 112, 8, 16], [50, 112, 8, 16]];   // x, z0, width, length
// where nothing else (trees, tufts) may stand
export const farmReject = (x, z, m = 3) => PADDIES.some(([a, b, c, d]) => x > a - m && x < b + m && z > c - m && z < d + m)
  || GREENHOUSES.some(([gx, z0, w, l]) => Math.abs(x - gx) < w / 2 + m && z > z0 - m && z < z0 + l + m);

// wrap the valley height: flatten each paddy to its own level, sunk 0.18 m below an earth levee round the edge
export function farmHeight(base) {
  const lev = PADDIES.map(([a, b, c, d]) => base((a + b) / 2, (c + d) / 2) - 0.05);
  return (x, z) => {
    let h = base(x, z);
    for (let i = 0; i < PADDIES.length; i++) {
      const [a, b, c, d] = PADDIES[i]; const e = Math.min(x - a, b - x, z - c, d - z);
      if (e < -2.5) continue;
      const L = lev[i];
      if (e < 0) { h = h + (L + 0.22 - h) * smooth(-2.5, 0, e); continue; }   // the levee's outer slope
      h = e < 0.5 ? L + 0.22 : e < 1.1 ? L + 0.22 - 0.4 * smooth(0.5, 1.1, e) : L - 0.18;
    }
    return h;
  };
}

// ---------------------------------------------------------------- textures
function canvasTex(w, h, draw, rep = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// harvested paddy: wet grey-brown mud, rows of cut rice stubble every 30 cm, combine tracks
const stubbleTex = () => canvasTex(512, 512, (g, W, H) => {
  g.fillStyle = '#4a4134'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${30 + rnd() * 40},${26 + rnd() * 30},${20 + rnd() * 20},0.35)`; g.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 10, 2 + rnd() * 6); }
  for (let r = 0; r < 16; r++) { const y0 = r * 32 + 10;
    for (let x = 4; x < W; x += 11 + rnd() * 4) { const hh = 6 + rnd() * 7; g.strokeStyle = `rgb(${150 + rnd() * 40},${128 + rnd() * 30},${80 + rnd() * 20})`; g.lineWidth = 1.4;
      for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(x + k * 0.8, y0 + rnd() * 2); g.lineTo(x + k * 0.8 + (rnd() - 0.5) * 3, y0 - hh); g.stroke(); } } }
  g.fillStyle = 'rgba(25,20,16,0.35)'; g.fillRect(W * 0.3, 0, 26, H); g.fillRect(W * 0.3 + 60, 0, 26, H);
}, [4, 4]);
// standing rainwater in the low parts of the plot (alpha = water)
const puddleTex = () => canvasTex(256, 256, (g, W, H) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) { const x = rnd() * W, y = rnd() * H, r = 10 + rnd() * 40; const gr = g.createRadialGradient(x, y, r * 0.3, x, y, r); gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r * 1.6, r, 0, 0, 7); g.fill(); }
  g.fillStyle = '#fff'; g.globalAlpha = 0.8; g.fillRect(W * 0.3, 0, 26, H); g.fillRect(W * 0.3 + 60, 0, 26, H);   // the tracks hold water
});
// reeds: blades and grey-brown plumes, alpha tested
const reedTex = () => canvasTex(256, 256, (g, W, H) => {
  g.clearRect(0, 0, W, H);
  for (let i = 0; i < 46; i++) { const x = 10 + rnd() * (W - 20), top = 20 + rnd() * 90, lean = (rnd() - 0.5) * 30;
    g.strokeStyle = `rgb(${72 + rnd() * 34},${64 + rnd() * 28},${46 + rnd() * 18})`; g.lineWidth = 2 + rnd() * 1.5;
    g.beginPath(); g.moveTo(x, H); g.quadraticCurveTo(x + lean * 0.3, (H + top) / 2, x + lean, top); g.stroke();
    if (rnd() < 0.55) { g.fillStyle = `rgba(${112 + rnd() * 30},${104 + rnd() * 24},${92 + rnd() * 20},0.9)`; g.beginPath(); g.ellipse(x + lean + 3, top + 10, 5, 18, lean * 0.01, 0, 7); g.fill(); } }
}, [1, 1]);
const mineTex = () => canvasTex(128, 112, (g, W, H) => {
  g.clearRect(0, 0, W, H); g.fillStyle = '#c4201a'; g.beginPath(); g.moveTo(4, 4); g.lineTo(W - 4, 4); g.lineTo(W / 2, H - 4); g.closePath(); g.fill();
  g.strokeStyle = '#f2efe6'; g.lineWidth = 4; g.stroke();
  g.fillStyle = '#f7f4ea'; g.textAlign = 'center'; g.font = '34px "SBlackHanSans", sans-serif'; g.fillText('지뢰', W / 2, 46); g.font = 'bold 13px sans-serif'; g.fillText('MINE', W / 2, 64);
});

// ---------------------------------------------------------------- builders
export function buildFarm(level) {
  const g = level.game, scene = g.renderer.scene, w = g.world, hf = level.hf, p = g.props;
  // paddies: stubble mud + puddles at the plot level, inside the levee
  const mud = new THREE.MeshStandardMaterial({ map: stubbleTex(), roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2 });
  const water = new THREE.MeshStandardMaterial({ color: 0x1a2026, metalness: 0.6, roughness: 0.08, transparent: true, alphaMap: puddleTex(), depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  for (const [a, b, c, d] of PADDIES) {
    const W = b - a - 2.2, D = d - c - 2.2, cx = (a + b) / 2, cz = (c + d) / 2, y = hf(cx, cz);
    const m1 = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), mud); m1.position.set(cx, y + 0.015, cz); m1.receiveShadow = true;
    m1.material = mud; const uv = m1.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * W / 8, uv.getY(i) * D / 8); scene.add(m1);
    const m2 = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), water); m2.position.set(cx, y + 0.03, cz); m2.rotation.y = (cx * 0.13) % 1; m2.userData.dynamic = true;
    const u2 = m2.geometry.attributes.uv; for (let i = 0; i < u2.count; i++) u2.setXY(i, u2.getX(i) * W / 22, u2.getY(i) * D / 22); scene.add(m2);
    // a water inlet pipe through the levee and a wooden plank bridge over the ditch at the road side
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.6, 10, 1, true), new THREE.MeshStandardMaterial({ color: 0x9aa098, roughness: 0.6, side: THREE.DoubleSide }));
    pipe.rotation.x = Math.PI / 2; pipe.position.set(a + 3 + rnd() * (W - 6), hf(a + 3, d - 0.4) + 0.05, d - 0.4); scene.add(pipe);
  }
  // silage bales (white wrap) at field corners, a few stacked
  const bale = new THREE.CylinderGeometry(0.62, 0.62, 1.2, 18); bale.rotateZ(Math.PI / 2);
  const wrap = new THREE.MeshStandardMaterial({ color: 0xb8bab4, roughness: 0.38, metalness: 0.0 });
  for (const [x, z, n, r] of [[36, 64.6, 4, 0], [96, 65.4, 3, 0.1], [68, 105.5, 5, 0], [-60, 105.6, 4, -0.05], [-120, 70.6, 3, 0.05], [124.6, 98, 3, 1.57]]) {
    for (let i = 0; i < n; i++) { const bx = x + Math.cos(r) * i * 1.32, bz = z + Math.sin(r) * i * 1.32 * (r > 1 ? 0 : 1) + (r > 1 ? i * 1.32 : 0);
      const y = hf(bx, bz); const m = new THREE.Mesh(bale, wrap); m.position.set(bx, y + 0.6, bz); m.rotation.y = r; m.castShadow = m.receiveShadow = true; scene.add(m);
      w.addBoxCentered(V(bx, y + 0.6, bz), V(r > 1 ? 1.25 : 1.2, 1.2, r > 1 ? 1.2 : 1.25), { surface: 'wood', cover: true });
      if (i === 1 && n > 3) { const t = new THREE.Mesh(bale, wrap); t.position.set(bx + 0.66 * Math.cos(r), y + 1.68, bz); t.rotation.y = r; t.castShadow = true; scene.add(t); } }
  }
  // vinyl greenhouses: galvanised hoops, film with the rain sheen, end walls with a door
  const film = new THREE.MeshStandardMaterial({ color: 0xd4dcd8, roughness: 0.25, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false });
  const hoopM = new THREE.MeshStandardMaterial({ color: 0x9aa0a2, metalness: 0.7, roughness: 0.4 });
  for (const [gx, z0, gw, gl] of GREENHOUSES) {
    const y = Math.min(hf(gx, z0), hf(gx, z0 + gl), hf(gx - gw / 2, z0 + gl / 2), hf(gx + gw / 2, z0 + gl / 2)), r = gw / 2, hh = 3.0;
    const tun = new THREE.CylinderGeometry(r, r, gl, 20, 1, true, Math.PI / 2, Math.PI); tun.rotateX(Math.PI / 2); tun.scale(1, hh / r, 1);
    const tm = new THREE.Mesh(tun, film); tm.position.set(gx, y + 0.3, z0 + gl / 2); tm.renderOrder = 3; scene.add(tm);
    for (let z = z0; z <= z0 + gl + 0.01; z += 1.2) { const hp = new THREE.Mesh(new THREE.TorusGeometry(r, 0.02, 4, 20, Math.PI), hoopM); hp.scale.set(1, hh / r, 1); hp.position.set(gx, y + 0.3, z); scene.add(hp); }
    for (const zz of [z0, z0 + gl]) { const end = new THREE.Mesh(new THREE.CircleGeometry(r, 20, 0, Math.PI), film); end.scale.set(1, hh / r, 1); end.position.set(gx, y + 0.3, zz); end.renderOrder = 3; scene.add(end);
      const dr = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.0), new THREE.MeshStandardMaterial({ color: 0x4a5a6a, roughness: 0.6, side: THREE.DoubleSide })); dr.position.set(gx, y + 1.0, zz + (zz === z0 ? -0.02 : 0.02)); scene.add(dr); }
    const base = new THREE.Mesh(new THREE.BoxGeometry(gw + 0.1, 0.32, gl), pbr('concrete', { color: 0x6c6a62, key: 'ghbase' })); base.position.set(gx, y + 0.14, z0 + gl / 2); scene.add(base);
    w.addBox(V(gx - r, y - 0.5, z0), V(gx + r, y + 2.8, z0 + gl), { surface: 'wood', cover: false, passBullets: true }).passBullets = true;
  }
  // reed beds on both banks (crossed alpha cards, instanced)
  const reedG = new THREE.PlaneGeometry(1.6, 2.0); reedG.translate(0, 1.0, 0);
  const reedG2 = reedG.clone().rotateY(Math.PI / 2);
  const reedM = new THREE.MeshStandardMaterial({ map: reedTex(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9, color: 0xb0aa9a });
  const pts = [];
  for (let i = 0; i < 1400 && pts.length < 760; i++) { const x = -160 + rnd() * 320, s = rnd() < 0.5 ? -1 : 1, z = s * (13.2 + rnd() * 4.6);
    if (Math.abs(x) < 9) continue; const y = hf(x, z); if (y < -1.45 || y > 0.4) continue; pts.push([x, y, z, 0.7 + rnd() * 0.6, rnd() * 3]); }
  for (const geo of [reedG, reedG2]) { const im = new THREE.InstancedMesh(geo, reedM, pts.length); const o = new THREE.Object3D();
    pts.forEach(([x, y, z, sc, r], i) => { o.position.set(x, y - 0.05, z); o.rotation.set(0, r, (rnd() - 0.5) * 0.1); o.scale.set(sc, sc * (0.85 + rnd() * 0.3), sc); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
    im.receiveShadow = true; scene.add(im); }
  // concertina wire in front of the bank sandbags (two coils, a third on top), pickets every 4 m, mine triangles
  const helix = []; for (let i = 0; i <= 360; i++) { const t = i / 360, a = t * Math.PI * 2 * 18; helix.push(V(t * 6, Math.sin(a) * 0.42 + 0.42, Math.cos(a) * 0.42)); }
  const coil = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helix), 720, 0.008, 3);
  const wireM = new THREE.MeshStandardMaterial({ color: 0x6a6c68, metalness: 0.8, roughness: 0.35 });
  const runs = []; for (let x = -60; x < 60; x += 6) { if (x > -8 && x < 6) continue; runs.push(x); }
  const coilIM = new THREE.InstancedMesh(coil, wireM, runs.length * 3); const o = new THREE.Object3D(); let k = 0;
  for (const x of runs) for (const [dz, dy] of [[-0.45, 0], [0.45, 0], [0, 0.72]]) {
    const z = 21.2 + dz, y = Math.min(hf(x, z), hf(x + 6, z)) - 0.05; o.position.set(x, y + dy, z); o.rotation.set(0, 0, Math.atan2(hf(x + 6, z) - hf(x, z), 6)); o.updateMatrix(); coilIM.setMatrixAt(k++, o.matrix); }
  coilIM.castShadow = true; scene.add(coilIM);
  const picket = pbr('paintedMetal', { color: 0x3c4232, key: 'picket' }), tri = new THREE.MeshStandardMaterial({ map: mineTex(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6 });
  for (let x = -60; x <= 60; x += 4) { if (x > -8 && x < 8) continue; const z = 21.2, y = hf(x, z);
    const pk = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.5, 0.05), picket); pk.position.set(x, y + 0.7, z); scene.add(pk);
    if (((x + 60) / 4) % 3 === 0) { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.37), tri); s.position.set(x, y + 1.15, z - 0.04); s.rotation.y = Math.PI; scene.add(s); } }
  for (let x = -60; x < 60; x += 6) if (!(x > -8 && x < 6)) w.addBox(V(x, hf(x, 21.2) - 0.3, 20.6), V(x + 6, hf(x, 21.2) + 1.1, 21.8), { surface: 'metal', cover: false }).passBullets = true;
  // wire barricades (knife rests) pulled aside at the road on the south bridge head
  for (const [x, z, r] of [[-5.6, 31.5, 0.3], [5.9, 32.4, -0.4]]) {
    const kr = new THREE.Group(); kr.position.set(x, hf(x, z), z); kr.rotation.y = r; scene.add(kr);
    for (const e of [-1, 1]) for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.3, 0.06), picket); leg.position.set(e * 1.4, 0.55, s * 0.3); leg.rotation.x = s * 0.5; kr.add(leg); }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.06, 0.06), picket); beam.position.y = 1.1; kr.add(beam);
    const c2 = new THREE.Mesh(coil, wireM); c2.scale.set(0.5, 0.7, 0.7); c2.position.set(-1.5, 0.05, 0); kr.add(c2);
    w.addBoxCentered(V(x, hf(x, z) + 0.6, z), V(Math.abs(Math.cos(r)) * 3 + 0.5, 1.2, 1.4), { surface: 'metal', cover: false }).passBullets = true;
  }
  hamletClutter(level, p);
}

function hamletClutter(level) {
  const g = level.game, scene = g.renderer.scene, w = g.world, hf = level.hf;
  // 장독대: brown glazed onggi jars on a low concrete terrace behind the house
  const jarPts = []; for (let i = 0; i <= 14; i++) { const t = i / 14; jarPts.push(new THREE.Vector2(t > 0.93 ? 0.15 : 0.13 + 0.15 * Math.sin(Math.min(1, t / 0.85) * Math.PI * 0.95) ** 0.8 * (t < 0.62 ? 0.85 + t * 0.25 : 1), t * 0.78)); }
  const jarG = new THREE.LatheGeometry(jarPts, 16), lidG = new THREE.SphereGeometry(0.19, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.32);
  const jarM = new THREE.MeshStandardMaterial({ color: 0x3a2418, roughness: 0.22, metalness: 0.05 });
  const slab = pbr('concrete', { color: 0x8a8880, key: 'jarslab' });
  for (const h of level.houseSpecs) {
    const side = h.x > 0 ? 1 : -1, x0 = h.x + side * (h.w / 2 + 1.6), z0 = h.z - 1.2, y = hf(x0, z0);
    const s = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.25, 2.4), slab); s.position.set(x0, y + 0.1, z0); s.receiveShadow = true; scene.add(s);
    for (let i = 0; i < 6; i++) { const sc = 0.7 + ((i * 37 + h.z) % 5) * 0.12, jx = x0 - 0.45 + (i % 2) * 0.9, jz = z0 - 0.8 + Math.floor(i / 2) * 0.8;
      const j = new THREE.Mesh(jarG, jarM); j.scale.setScalar(sc); j.position.set(jx, y + 0.22, jz); j.castShadow = true; scene.add(j);
      const l = new THREE.Mesh(lidG, jarM); l.scale.setScalar(sc); l.position.set(jx, y + 0.22 + 0.66 * sc, jz); scene.add(l); }
    w.addBoxCentered(V(x0, y + 0.4, z0), V(1.6, 0.8, 2.4), { surface: 'concrete', cover: true });
    // LPG bottles chained at the wall, and the boiler flue up the side of the house
    const lx = h.x + side * (h.w / 2 + 0.3), lz = h.z + h.d / 2 - 0.8, ly = hf(lx, lz);
    for (let i = 0; i < 2; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.1, 12), new THREE.MeshStandardMaterial({ color: 0x8a8e92, metalness: 0.4, roughness: 0.5 })); b.position.set(lx, ly + 0.55, lz - i * 0.38); b.castShadow = true; scene.add(b); }
    const flue = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.6, 8), new THREE.MeshStandardMaterial({ color: 0x9a9c98, metalness: 0.6, roughness: 0.4 })); flue.position.set(h.x + side * (h.w / 2 + 0.12), hf(lx, h.z) + 1.8, h.z + h.d / 2 - 1.6); scene.add(flue);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.12, 8), flue.material); cap.position.set(flue.position.x, flue.position.y + 1.85, flue.position.z); scene.add(cap);
  }
  // 평상: a raised wooden platform under the road-side tree in the hamlet
  const wood = pbr('wood', { color: 0x7a5a3c, key: 'pyeong' });
  const py = hf(8.5, 92); const top = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 2.4), wood); top.position.set(8.5, py + 0.45, 92); top.castShadow = true; scene.add(top);
  for (const [a, b] of [[-0.8, -1.1], [0.8, -1.1], [-0.8, 1.1], [0.8, 1.1]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.08), wood); l.position.set(8.5 + a, py + 0.21, 92 + b); scene.add(l); }
  w.addBoxCentered(V(8.5, py + 0.25, 92), V(1.8, 0.5, 2.4), { surface: 'wood', cover: false });
}

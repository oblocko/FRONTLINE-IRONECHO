// M06 Mumbai: everything beyond the playable blocks. The city that goes on past the market (low-rise
// neighbourhoods, apartment towers, office clusters with aviation lights, two tower cranes), the sea
// link bridge off the coast with traffic on it, ships at anchor, the far shore across the harbour,
// and the local train that crosses the elevated line every so often.
//
// The far layers ignore the scene fog (it would swallow them past ~150 m); instead every material
// mixes toward a warm haze by distance layer and by height (the lower air is thicker and lit by the
// streets), which is how the light pollution over a city at night reads.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
let sd = 5; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
export const HAZE = 0x3a2c30;

const cache = new Map();
function canvasTex(key, w, h, draw) {
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; cache.set(key, t); return t;
}

// window grids for the far buildings: 32 x 32 cells, one window (or bay) per cell; cell (0,0) corner is
// plain wall and is where the roof faces sample
const CELL_W = 3.4, CELL_H = 3.1, N = 32;
function windowTex(kind) {
  return canvasTex(`mbwin_${kind}`, 1024, 1024, (g, W, H) => {
    const c = W / N;
    const wall = { res: '#2c2930', office: '#23272d', low: '#3b3531' }[kind];
    g.fillStyle = wall; g.fillRect(0, 0, W, H);
    for (let r = 0; r < N; r++) {
      const rowLit = kind === 'office' ? (Math.random() < 0.55 ? 0.75 : 0.08) : 1;
      if (kind === 'res') { g.fillStyle = '#38343a'; g.fillRect(0, r * c + c - 4, W, 3); }   // balcony slab line
      for (let q = 0; q < N; q++) {
        const x = q * c, y = r * c;
        let wx, wy, ww, wh;
        if (kind === 'office') { wx = x + 2; wy = y + 6; ww = c - 3; wh = c - 11; }
        else if (kind === 'low') { wx = x + 10; wy = y + 9; ww = c - 20; wh = c - 17; }
        else { wx = x + 6; wy = y + 8; ww = c - 12; wh = c - 15; }
        const p = kind === 'office' ? 0.62 * rowLit : kind === 'low' ? 0.22 : 0.3;
        // apartments light in pairs of windows
        const lit = Math.random() < p || (kind === 'res' && q % 2 === 1 && g.__lastLit);
        g.__lastLit = lit && q % 2 === 0;
        if (lit) {
          const k = Math.random();
          const col = kind === 'office' ? (k < 0.7 ? '#cddff0' : '#f2e6c8') : k < 0.62 ? '#f0bf72' : k < 0.84 ? '#e0ecf0' : k < 0.94 ? '#7e9ee0' : '#9ad8a8';
          g.fillStyle = col; g.fillRect(wx, wy, ww, wh);
          g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(wx, wy + wh * 0.62, ww, wh * 0.38);   // sill shadow / curtain
          if (kind !== 'office' && Math.random() < 0.4) { g.fillStyle = 'rgba(60,40,30,0.55)'; g.fillRect(wx + ww * (Math.random() < 0.5 ? 0 : 0.55), wy, ww * 0.45, wh); }   // half-drawn curtain
        } else { g.fillStyle = kind === 'office' ? '#151a20' : '#18171c'; g.fillRect(wx, wy, ww, wh); }
      }
    }
    // keep the roof sample corner clean wall
    g.fillStyle = wall; g.fillRect(0, 0, 6, 6);
  });
}

// basic material that ignores fog and mixes toward the haze: uK by layer, plus thicker air near the ground
function hazeMat(opts, k) {
  const m = new THREE.MeshBasicMaterial({ ...opts, fog: false });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uHaze = { value: new THREE.Color(HAZE) }; sh.uniforms.uK = { value: k };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWY;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWY = (modelMatrix * vec4(transformed, 1.0)).y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWY; uniform vec3 uHaze; uniform float uK;')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, clamp(uK + 0.45 * exp(-max(vWY, 0.0) / 35.0), 0.0, 0.97));');
  };
  m.customProgramCacheKey = () => `mbhaze${k}`;
  return m;
}

// a box whose side faces sample the window grid at metre scale from a random offset; top/bottom sample the wall corner
function boxUV(w, h, d, x, y0, z) {
  const g = new THREE.BoxGeometry(w, h, d); const uv = g.attributes.uv;
  const u0 = Math.floor(rnd() * N) / N, v0 = Math.floor(rnd() * N) / N;
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
    const j = f * 4 + i; const U = uv.getX(j), Vv = uv.getY(j);
    if (f === 2 || f === 3) { uv.setXY(j, 0.002, 0.998); continue; }
    const len = f < 2 ? d : w;
    uv.setXY(j, u0 + f * 0.27 + U * len / (CELL_W * N), v0 + Vv * h / (CELL_H * N));
  }
  g.translate(x, y0 + h / 2, z); return g;
}

export class MumbaiBackdrop {
  constructor(game, { center = V(6, 0, -2), bounds, coastX = 98, rail = null } = {}) {
    this.game = game; this.C = center; this.B = bounds; this.coastX = coastX; this.rail = rail;
    this.scene = game.renderer.scene; this.blink = []; this.cars = []; this.trains = [];
  }

  build() {
    sd = 5;
    this.root = new THREE.Group(); this.root.userData.dynamic = true; this.scene.add(this.root);
    this.mats();
    this.farGround();
    this.city();
    this.cranes();
    this.bridge();
    this.ships();
    this.farShore();
    this.flush();
    this.trainInit();
  }

  mats() {
    const L = [0.22, 0.4, 0.58];   // near / mid / far haze
    this.layers = L;
    this.wm = {}; for (const kind of ['res', 'office', 'low']) this.wm[kind] = L.map((k) => hazeMat({ map: windowTex(kind) }, k));
    this.solid = L.map((k) => hazeMat({ color: 0x1c1b20 }, k));
    this.steel = hazeMat({ color: 0x4c4c54 }, 0.35);
    this.lists = new Map();   // material -> geometries
  }
  put(mat, geo) { if (!this.lists.has(mat)) this.lists.set(mat, []); this.lists.get(mat).push(geo.index ? geo.toNonIndexed() : geo); }
  flush() {
    for (const [mat, list] of this.lists) { const m = new THREE.Mesh(mergeGeometries(list), mat); m.frustumCulled = false; this.root.add(m); }
    this.lists.clear();
    // aviation and crane lights: two sets, blinking out of phase
    for (let s = 0; s < 2; s++) {
      const pts = this.blink.filter((_, i) => i % 2 === s); if (!pts.length) continue;
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.PointsMaterial({ color: 0xff2a1a, size: 3.5, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false });
      const p = new THREE.Points(geo, mat); p.frustumCulled = false; this.root.add(p); (this.blinkSets ||= []).push(mat);
    }
  }

  // land beyond the playable asphalt (a frame around it so nothing overlaps the street plane)
  farGround() {
    const mat = new THREE.MeshStandardMaterial({ color: 0x141312, roughness: 1 });
    const x1 = this.coastX + 3;
    for (const [a, b, c, d] of [[-3000, x1, -3000, -110], [-3000, x1, 110, 3000], [-3000, -110, -110, 110]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(b - a, d - c).rotateX(-Math.PI / 2), mat); m.position.set((a + b) / 2, -0.03, (c + d) / 2); this.root.add(m);
    }
  }

  // the city: a 46 m grid of lots, each holding one building; heights by distance band and by hand-placed clusters
  city() {
    const C = this.C, B = this.B;
    const clusters = [   // [x, z, radius, minH, maxH, office share] — Lower-Parel-like towers NW, a midtown N, residential towers SW and S
      [-330, -470, 190, 110, 260, 0.55], [-60, -620, 150, 80, 190, 0.6], [-420, 260, 170, 70, 150, 0.15], [-160, 560, 140, 60, 130, 0.2], [-560, -80, 160, 60, 140, 0.3],
    ];
    const land = (x, z) => x < this.coastX - 6 + Math.max(0, Math.abs(z) - 420) * 0.35;
    for (let gx = -1100; gx <= 300; gx += 46) for (let gz = -1100; gz <= 1100; gz += 46) {
      const x = gx + (rnd() - 0.5) * 14, z = gz + (rnd() - 0.5) * 14; const d = Math.hypot(x - C.x, z - C.z);
      if (d < 120 || d > 1150 || !land(x, z)) { rnd(); rnd(); rnd(); continue; }
      let kind = 'low', h, w = 16 + rnd() * 18, dp = 16 + rnd() * 18;
      if (d < 280) { h = 9 + rnd() * 20; if (rnd() < 0.16) { kind = 'res'; h = 28 + rnd() * 30; } }
      else if (d < 520) { const r = rnd(); kind = r < 0.5 ? 'low' : 'res'; h = kind === 'low' ? 10 + rnd() * 18 : 26 + rnd() * 45; }
      else { const r = rnd(); kind = r < 0.3 ? 'low' : r < 0.85 ? 'res' : 'office'; h = kind === 'low' ? 12 + rnd() * 16 : 35 + rnd() * 60; }
      for (const [cx, cz, r, h0, h1, off] of clusters) {
        const dc = Math.hypot(x - cx, z - cz); if (dc > r) continue;
        if (rnd() < (1 - dc / r) * 0.85) { kind = rnd() < off ? 'office' : 'res'; h = h0 + rnd() * (h1 - h0) * (1 - dc / r * 0.5); w = 20 + rnd() * 14; dp = 20 + rnd() * 14; }
      }
      // never inside or right against the playable blocks
      if (x + w / 2 > B.minX - 8 && x - w / 2 < B.maxX + 8 && z + dp / 2 > B.minZ - 8 && z - dp / 2 < B.maxZ + 8) continue;
      const layer = d < 300 ? 0 : d < 600 ? 1 : 2;
      this.put(this.wm[kind][layer], boxUV(w, h, dp, x, 0, z));
      // roof plant: lift room / water tanks; a stepped crown on the tall ones
      if (h > 22) this.put(this.solid[layer], new THREE.BoxGeometry(w * 0.35, 3.5, dp * 0.3).translate(x + (rnd() - 0.5) * w * 0.3, h + 1.75, z + (rnd() - 0.5) * dp * 0.3));
      if (h > 90) { this.put(this.wm[kind][layer], boxUV(w * 0.7, 8 + rnd() * 10, dp * 0.7, x, h, z)); }
      if (h > 75) this.blink.push(V(x, h + (h > 90 ? 19 : 4), z));
    }
  }

  // two tower cranes over a site in the north-west cluster
  cranes() {
    for (const [x, z, h, yaw] of [[-250, -330, 120, 0.6], [-205, -365, 98, 2.2]]) {
      const m = this.steel;
      this.put(m, new THREE.BoxGeometry(2.2, h, 2.2).translate(x, h / 2, z));
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const jib = new THREE.BoxGeometry(62, 1.6, 1.6).translate(18, 0, 0).rotateY(yaw).translate(x, h + 1, z); this.put(m, jib);
      this.put(m, new THREE.BoxGeometry(5, 3, 3).rotateY(yaw).translate(x - c * 10, h + 0.5, z + s * 10));   // counterweight
      this.put(m, new THREE.BoxGeometry(2, 9, 2).translate(x, h + 5.5, z));   // tower top
      this.blink.push(V(x, h + 10.5, z), V(x + c * 48, h + 2.2, z - s * 48));
      // hook line
      this.put(m, new THREE.BoxGeometry(0.15, 30, 0.15).translate(x + c * 30, h - 14.8, z - s * 30));
    }
  }

  // the cable-stayed sea link a few hundred metres off the coast, with traffic
  bridge() {
    const P = (t) => V(230 + 100 * t + Math.sin(t * Math.PI) * 40, 22, -1000 + 2000 * t);
    const deck = hazeMat({ color: 0x3a3a40 }, 0.3), pylon = hazeMat({ color: 0x8a8a92 }, 0.28);
    const n = 80; const pts = Array.from({ length: n + 1 }, (_, i) => P(i / n));
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[i + 1], len = a.distanceTo(b), mid = a.clone().add(b).multiplyScalar(0.5), yaw = Math.atan2(b.x - a.x, b.z - a.z);
      this.put(deck, new THREE.BoxGeometry(24, 2.2, len + 0.5).rotateY(yaw).translate(mid.x, mid.y, mid.z));
      if (i % 2 === 0) this.put(deck, new THREE.BoxGeometry(5, a.y + 2, 7).rotateY(yaw).translate(a.x, (a.y - 2) / 2 - 1.4, a.z));   // piers into the sea
    }
    this.lamps = [];
    const cables = [];
    for (const t of [0.43, 0.58]) {
      const c = P(t), b = P(t + 0.01), yaw = Math.atan2(b.x - c.x, b.z - c.z), H = 128;
      const ax = Math.cos(yaw), az = -Math.sin(yaw);   // across the deck
      // inverted-Y pylon: two legs from below the deck edges meeting at 70 m, one shaft to the top
      for (const s of [-1, 1]) {
        const foot = V(c.x + ax * s * 13, -1.4, c.z + az * s * 13), knee = V(c.x, 72, c.z);
        const L = foot.distanceTo(knee), mid = foot.clone().add(knee).multiplyScalar(0.5);
        const g = new THREE.BoxGeometry(3.2, L, 4.5); const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), knee.clone().sub(foot).normalize());
        g.applyQuaternion(q); g.translate(mid.x, mid.y, mid.z); this.put(pylon, g);
      }
      this.put(pylon, new THREE.BoxGeometry(4.5, H - 72, 5).rotateY(yaw).translate(c.x, 72 + (H - 72) / 2, c.z));
      this.blink.push(V(c.x, H + 1, c.z));
      // fan of stays to both sides
      for (let k = 1; k <= 14; k++) for (const dir of [-1, 1]) {
        const tp = P(t + dir * k * 0.0055); const top = V(c.x, H - 4 - k * 2.6, c.z);
        for (const s of [-1, 1]) cables.push(top.x, top.y, top.z, tp.x + ax * s * 10, tp.y + 1.2, tp.z + az * s * 10);
      }
      for (let y = 30; y < H; y += 14) this.lamps.push(V(c.x, y, c.z));   // floodlit shaft
    }
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cables, 3));
    const cl = new THREE.LineSegments(cg, new THREE.LineBasicMaterial({ color: 0x9aa0a8, transparent: true, opacity: 0.45, fog: false })); cl.frustumCulled = false; this.root.add(cl);
    // sodium lamps along both edges + the pylon lights
    const lp = []; for (let i = 0; i <= 200; i++) { const a = P(i / 200), b = P(Math.min(1, i / 200 + 0.001)); const yaw = Math.atan2(b.x - a.x, b.z - a.z), ax = Math.cos(yaw), az = -Math.sin(yaw); for (const s of [-1, 1]) lp.push(V(a.x + ax * s * 11.5, a.y + 3, a.z + az * s * 11.5)); }
    const lm = new THREE.Points(new THREE.BufferGeometry().setFromPoints([...lp, ...this.lamps]), new THREE.PointsMaterial({ color: 0xffb060, size: 2.5, sizeAttenuation: false, fog: false }));
    lm.frustumCulled = false; this.root.add(lm);
    // traffic: headlights one way, tail lights the other
    this.bridgeP = P; const nCar = 46; const pos = new Float32Array(nCar * 3), col = new Float32Array(nCar * 3);
    for (let i = 0; i < nCar; i++) { const north = i % 2 === 0; this.cars.push({ t: rnd(), v: (north ? -1 : 1) * (0.006 + rnd() * 0.004), lane: (north ? -1 : 1) * (3 + (i % 4 < 2 ? 0 : 3.4)) });
      const c = north ? [1, 0.95, 0.85] : [1, 0.12, 0.08]; col.set(c, i * 3); }
    const cg2 = new THREE.BufferGeometry(); cg2.setAttribute('position', new THREE.BufferAttribute(pos, 3)); cg2.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.carPts = new THREE.Points(cg2, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, fog: false })); this.carPts.frustumCulled = false; this.root.add(this.carPts);
  }

  // ships at anchor in the harbour: hull, superstructure, deck lights
  ships() {
    const hull = hazeMat({ color: 0x101114 }, 0.32), sup = hazeMat({ color: 0x3a3c42 }, 0.32); const lights = [];
    for (const [x, z, L, yaw] of [[520, -420, 150, 0.3], [700, 260, 190, -0.2], [430, 520, 90, 1.2], [880, -150, 220, 0.1]]) {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      this.put(hull, new THREE.BoxGeometry(L * 0.16, 9, L).rotateY(yaw).translate(x, 3, z));
      this.put(sup, new THREE.BoxGeometry(L * 0.13, 12, L * 0.1).rotateY(yaw).translate(x - s * L * 0.38, 13.5, z - c * L * 0.38));
      for (let k = -0.45; k <= 0.45; k += 0.15) lights.push(V(x + s * L * k, 9, z + c * L * k));
      lights.push(V(x - s * L * 0.38, 20, z - c * L * 0.38));
    }
    const p = new THREE.Points(new THREE.BufferGeometry().setFromPoints(lights), new THREE.PointsMaterial({ color: 0xfff0d0, size: 2, sizeAttenuation: false, fog: false })); p.frustumCulled = false; this.root.add(p);
  }

  // across the harbour: a long low band of lights with a few towers
  farShore() {
    const m = this.wm.low[2], r = this.wm.res[2];
    for (let z = -1500; z < 1500; z += 30 + rnd() * 30) {
      const x = 1250 + Math.sin(z * 0.003) * 120 + rnd() * 40;
      const tall = rnd() < 0.12; this.put(tall ? r : m, boxUV(20 + rnd() * 30, tall ? 40 + rnd() * 50 : 8 + rnd() * 14, 20 + rnd() * 30, x, 0, z));
    }
    const land = new THREE.Mesh(new THREE.PlaneGeometry(1200, 3200).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x15141a, fog: false })); land.position.set(1850, -0.5, 0); this.root.add(land);
  }

  // ---- the local train on the elevated line: nine cars, open doors, lit inside
  trainInit() {
    if (!this.rail) return;
    const tex = canvasTex('mbtrain', 512, 128, (g, W, H) => {
      g.fillStyle = '#e8e0c8'; g.fillRect(0, 0, W, H); g.fillStyle = '#7a2a2e'; g.fillRect(0, 0, W, 22); g.fillRect(0, H - 34, W, 34);   // cream body, maroon bands
      for (let x = 10; x < W - 30; x += 46) {
        const door = x % 230 < 46;
        if (door) { g.fillStyle = '#f4ecc8'; g.fillRect(x, 28, 30, H - 30); g.fillStyle = '#2a2a2a'; for (let y = 34; y < H; y += 20) g.fillRect(x + 4, y, 22, 6); }   // open door, people's shapes
        else { g.fillStyle = '#f6e6b0'; g.fillRect(x, 34, 34, 40); g.strokeStyle = '#3a3a3a'; g.lineWidth = 2; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(x, 36 + k * 7); g.lineTo(x + 34, 36 + k * 7); g.stroke(); } }   // barred windows
      }
    });
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.6 });
    const roof = new THREE.MeshStandardMaterial({ color: 0x5a5c60, roughness: 0.5, metalness: 0.4 });
    const R = this.rail; const cz = (R.z0 + R.z1) / 2;
    for (const [lane, dir] of [[cz - 1.25, 1], [cz + 1.25, -1]]) {
      const grp = new THREE.Group(); grp.userData.dynamic = true;
      for (let i = 0; i < 9; i++) {
        const body = new THREE.Mesh(new THREE.BoxGeometry(20, 3.4, 3.6), [mat, mat, roof, roof, mat, mat]);
        const uv = body.geometry.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setX(j, uv.getX(j) * 4);
        body.position.set(i * 20.6, R.y + 0.6 + 1.7, 0); grp.add(body);
        for (const bxo of [-7, 7]) { const bo = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 2.6), roof); bo.position.set(i * 20.6 + bxo, R.y + 0.37, 0); grp.add(bo); }   // bogies
        const pan = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 1.4), roof); pan.position.set(i * 20.6, R.y + 4.25, 0); if (i % 3 === 1) grp.add(pan);
      }
      grp.position.set(-9999, 0, lane); grp.visible = false; this.scene.add(grp);
      // a terminus at the harbour end: each train runs in from the west, stops with its front at the buffers, waits and goes back out
      this.trains.push({ grp, state: 'wait', wait: dir > 0 ? 8 + rnd() * 10 : 70 + rnd() * 40, len: 9 * 20.6, stop: dir > 0 ? 97 : 92, x: -760, v: 0 });
    }
  }

  update(dt, t, cam) {
    if (this.blinkSets) this.blinkSets.forEach((m, i) => { const ph = (t * 0.7 + i * 0.5) % 1; m.opacity = ph < 0.35 ? 1 : 0.08; });
    if (this.carPts) {
      const a = this.carPts.geometry.attributes.position;
      this.cars.forEach((c, i) => { c.t = (c.t + c.v * dt + 1) % 1; const p = this.bridgeP(c.t), q = this.bridgeP(Math.min(1, c.t + 0.002)); const yaw = Math.atan2(q.x - p.x, q.z - p.z);
        a.setXYZ(i, p.x + Math.cos(yaw) * c.lane, p.y + 1.6, p.z - Math.sin(yaw) * c.lane); });
      a.needsUpdate = true;
    }
    // trains (x = rear of the train): in from the west, brake to the buffers, dwell, back out; hidden while the player is on the deck
    const pl = this.game.player?.position, R = this.rail;
    const onDeck = pl && pl.y > R.y - 1 && pl.z > R.z0 - 0.5 && pl.z < R.z1 + 0.5;
    for (const tr of this.trains) {
      if (onDeck && tr.state !== 'wait') { tr.state = 'wait'; tr.wait = 30; tr.grp.visible = false; }
      if (tr.state === 'wait') { tr.wait -= dt; if (tr.wait <= 0 && !onDeck) { tr.state = 'in'; tr.x = -760; tr.v = 14; tr.grp.visible = true; } continue; }
      const front = tr.x + tr.len;
      if (tr.state === 'in') { const left = tr.stop - front; tr.v = Math.min(14, Math.sqrt(Math.max(0, 2 * 0.75 * left)) + 0.15); tr.x += tr.v * dt; if (left < 0.05) { tr.state = 'dwell'; tr.wait = 22 + rnd() * 10; } }
      else if (tr.state === 'dwell') { tr.wait -= dt; if (tr.wait <= 0) { tr.state = 'out'; tr.v = 0; } }
      else if (tr.state === 'out') { tr.v = Math.min(14, tr.v + 0.6 * dt); tr.x -= tr.v * dt; if (front < -620) { tr.state = 'wait'; tr.wait = 50 + rnd() * 60; tr.grp.visible = false; } }
      tr.grp.position.x = tr.x;
    }
  }
}

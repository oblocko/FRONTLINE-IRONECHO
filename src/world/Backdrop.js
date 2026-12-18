// Shared backdrop kit: the world beyond a level's playable area (distant city blocks, mountain ridges,
// light points), drawn as a handful of merged meshes that ignore the scene fog and fade toward a haze
// colour by distance layer and height instead. That keeps far things readable as silhouettes and lit
// windows the way a real horizon looks, while the fog still closes in on the playable space.
//
//   const bd = new Backdrop(game, { haze: 0x3a2c30, layers: [0.22, 0.4, 0.58] });
//   bd.building('res', x, z, w, d, h, layer, { roof: 'flat' });
//   bd.ridgeRing({ center, r: 900, h0: 60, h1: 220, layer: 2, color: 0x1a2028 });
//   bd.flush();   // then bd.update(dt, t) each frame (blinking lights)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

const texCache = new Map();
function canvasTex(key, w, h, draw) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; texCache.set(key, t); return t;
}

// A 32 x 32 window grid. style: { wall, glass (unlit), lit (share), cols (lit colours), win: [x0, y0, w, h] in 0..1 of a cell,
// band (slab line colour or null), rowCorr (office floors lit together), day (glass reflects sky instead of rooms) }
export const N = 32;
export function windowTex(key, s) {
  return canvasTex(`bdwin_${key}`, 1024, 1024, (g, W, H) => {
    let r = 9 + key.length * 31; const R = () => ((r = (r * 16807) % 2147483647) / 2147483647);
    const c = W / N; g.fillStyle = s.wall; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${R() * 0.08})`; g.fillRect(R() * W, R() * H, 2 + R() * 6, 10 + R() * 60); }   // weathering
    const [fx, fy, fw, fh] = s.win;
    for (let row = 0; row < N; row++) {
      const rowLit = s.rowCorr ? (R() < 0.55 ? 1.3 : 0.15) : 1;
      if (s.band) { g.fillStyle = s.band; g.fillRect(0, row * c + c - 3, W, 3); }
      for (let q = 0; q < N; q++) {
        const x = q * c + fx * c, y = row * c + fy * c, w = fw * c, h = fh * c;
        if (s.day) {
          const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, s.glassTop || '#8a98a8'); gr.addColorStop(1, s.glass); g.fillStyle = gr; g.fillRect(x, y, w, h);
          if (R() < 0.3) { g.fillStyle = 'rgba(240,236,226,0.5)'; g.fillRect(x, y, w * (0.3 + R() * 0.7), h); }   // curtains
        } else if (R() < s.lit * rowLit) {
          g.fillStyle = s.cols[Math.floor(R() * s.cols.length)]; g.fillRect(x, y, w, h);
          g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(x, y + h * 0.65, w, h * 0.35);
          if (R() < 0.35) { g.fillStyle = 'rgba(60,40,30,0.5)'; g.fillRect(x + (R() < 0.5 ? 0 : w * 0.55), y, w * 0.45, h); }
        } else { g.fillStyle = s.glass; g.fillRect(x, y, w, h); }
      }
    }
    g.fillStyle = s.wall; g.fillRect(0, 0, 6, 6);   // roof sample corner
  });
}

// soft upper knee for ridge noise: peaks round off instead of flattening into plateaus at the clamp
const knee = (v) => Math.max(0, v < 0.8 ? v : 0.8 + 0.2 * Math.tanh((v - 0.8) / 0.2));

// basic material: no fog; mixes toward the haze by layer (uK) and more so near the ground
export function hazeMat(opts, k, haze, low = 0.45, lowH = 35) {
  const m = new THREE.MeshBasicMaterial({ ...opts, fog: false });
  const hz = new THREE.Color(haze);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uHaze = { value: hz }; sh.uniforms.uK = { value: k };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWY;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWY = (modelMatrix * vec4(transformed, 1.0)).y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWY; uniform vec3 uHaze; uniform float uK;')
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, clamp(uK + ${low.toFixed(3)} * exp(-max(vWY, 0.0) / ${lowH.toFixed(1)}), 0.0, 0.97));`);
  };
  m.customProgramCacheKey = () => `bdhaze${k}_${haze}_${low}_${lowH}_${opts.vertexColors ? 1 : 0}`;
  return m;
}

export class Backdrop {
  // kinds: { name: { tex, cellW, cellH } }; layers: haze share per distance layer
  constructor(game, { haze = 0x3a3a40, layers = [0.22, 0.4, 0.58], kinds = {}, low = 0.45, lowH = 35, seed = 5, blinkColor = 0xff2a1a } = {}) {
    this.game = game; this.haze = haze; this.layers = layers; this.low = low; this.lowH = lowH; this.blinkColor = blinkColor;
    this.sd = seed; this.root = new THREE.Group(); this.root.userData.dynamic = true; game.renderer.scene.add(this.root);
    this.lists = new Map(); this.blink = []; this.points = []; this.kinds = {}; this.solidCache = new Map();
    for (const [name, k] of Object.entries(kinds)) this.kinds[name] = { ...k, mats: layers.map((lk) => hazeMat({ map: k.tex }, lk, haze, low, lowH)) };
  }
  rnd() { return (this.sd = (this.sd * 16807) % 2147483647) / 2147483647; }
  // plain colour; layer = index into layers, or a haze share given directly
  solid(color, layer) { const key = `${color}|${layer}`; if (!this.solidCache.has(key)) this.solidCache.set(key, hazeMat({ color }, this.layers[layer] ?? layer, this.haze, this.low, this.lowH)); return this.solidCache.get(key); }
  // a textured material (signs, painted walls) with the same haze treatment
  texMat(map, layer) { return hazeMat({ map }, this.layers[layer] ?? layer, this.haze, this.low, this.lowH); }
  put(mat, geo) { if (!this.lists.has(mat)) this.lists.set(mat, []); this.lists.get(mat).push(geo.index ? geo.toNonIndexed() : geo); }

  // a box whose sides sample the kind's window grid at metre scale from a random offset; top and bottom sample the wall corner
  boxUV(w, h, d, x, y0, z, cellW = 3.4, cellH = 3.1, yaw = 0) {
    const g = new THREE.BoxGeometry(w, h, d); const uv = g.attributes.uv;
    const u0 = Math.floor(this.rnd() * N) / N, v0 = Math.floor(this.rnd() * N) / N;
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
      const j = f * 4 + i; const U = uv.getX(j), Vv = uv.getY(j);
      if (f === 2 || f === 3) { uv.setXY(j, 0.002, 0.998); continue; }
      uv.setXY(j, u0 + f * 0.27 + U * (f < 2 ? d : w) / (cellW * N), v0 + Vv * h / (cellH * N));
    }
    if (yaw) g.rotateY(yaw);
    g.translate(x, y0 + h / 2, z); return g;
  }
  // one building: walls from the kind's window grid; roof 'flat' (lift room + tanks), 'mansard' (zinc slope + chimneys),
  // 'pitched' (gable roof along the long side); tall ones get a crown and an aviation light
  building(kind, x, z, w, d, h, layer, { roof = 'flat', roofColor = 0x2a2c30, yaw = 0, y0 = 0 } = {}) {
    const K = this.kinds[kind]; const mat = K.mats[layer];
    this.put(mat, this.boxUV(w, h, d, x, y0, z, K.cellW, K.cellH, yaw));
    const top = y0 + h;
    if (roof === 'mansard') {
      const RH = 3.6, ins = 1.4; const geo = new THREE.BoxGeometry(w, RH, d); const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * Math.max(0.2, (w - ins * 2) / w)); p.setZ(i, p.getZ(i) * Math.max(0.2, (d - ins * 2) / d)); }
      geo.rotateY(yaw); geo.translate(x, top + RH / 2, z); this.put(this.solid(roofColor, layer), geo);
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      for (let k = 0; k < 2 + Math.floor(this.rnd() * 3); k++) { const ox = (this.rnd() - 0.5) * (w - ins * 2 - 2), oz = (this.rnd() - 0.5) * (d - ins * 2 - 2);
        this.put(this.solid(0x5a4038, layer), new THREE.BoxGeometry(0.8, 1.8, 2.2).rotateY(yaw).translate(x + ox * cy + oz * sy, top + RH + 0.6, z - ox * sy + oz * cy)); }
    } else if (roof === 'pitched') {
      const RH = Math.min(w, d) * 0.3; const along = w >= d;
      const shape = new THREE.Shape(); const s = (along ? d : w) / 2; shape.moveTo(-s, 0); shape.lineTo(s, 0); shape.lineTo(0, RH); shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, { depth: along ? w : d, bevelEnabled: false }); geo.translate(0, 0, -(along ? w : d) / 2);
      if (along) geo.rotateY(Math.PI / 2); geo.rotateY(yaw); geo.translate(x, top, z); this.put(this.solid(roofColor, layer), geo);
    } else {
      if (h > 14) this.put(this.solid(0x1c1b20, layer), new THREE.BoxGeometry(w * 0.35, 3.2, d * 0.3).rotateY(yaw).translate(x + (this.rnd() - 0.5) * w * 0.3, top + 1.6, z + (this.rnd() - 0.5) * d * 0.3));
      if (h > 90) this.put(mat, this.boxUV(w * 0.7, 8 + this.rnd() * 10, d * 0.7, x, top, z, K.cellW, K.cellH, yaw));
      if (h > 75) this.blink.push(V(x, top + (h > 90 ? 19 : 4), z));
    }
  }

  // a ring (or arc) of ridges around `center`: a strip of quads whose top follows layered sines + noise.
  // from/to: angle range (radians, 0 = -z / north, clockwise toward +x); snow: share of the height that is white
  ridgeRing({ center, r, h0, h1, layer, color, from = 0, to = Math.PI * 2, seg = 160, seed = 1, snow = 0, snowColor = 0xd8dde4, base = -20, wobble = 0.08 }) {
    const pos = [], col = [], idx = []; const c0 = new THREE.Color(color), cs = new THREE.Color(snowColor);
    const n = (a) => 0.5 + 0.28 * Math.sin(a * 3 + seed) + 0.16 * Math.sin(a * 7.3 + seed * 2.1) + 0.09 * Math.sin(a * 17.7 + seed * 3.7) + 0.05 * Math.sin(a * 41 + seed);
    for (let i = 0; i <= seg; i++) {
      const a = from + (to - from) * i / seg, rr = r * (1 + wobble * Math.sin(a * 5 + seed * 1.3));
      const x = center.x + Math.sin(a) * rr, z = center.z - Math.cos(a) * rr, h = h0 + (h1 - h0) * knee(n(a));
      pos.push(x, base, z, x, h, z);
      col.push(c0.r, c0.g, c0.b); const top = snow > 0 && n(a) > 1 - snow ? cs : c0; col.push(top.r, top.g, top.b);
      if (i < seg) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
    const k = this.layers[layer] ?? layer; const m = hazeMat({ vertexColors: true, side: THREE.DoubleSide }, k, this.haze, this.low, this.lowH);
    const mesh = new THREE.Mesh(geo.toNonIndexed(), m); mesh.frustumCulled = false; this.root.add(mesh); return mesh;
  }

  // the same curtain along an open polyline (a coastline, a valley side): pts [[x, z], ...], heights h0..h1 by layered
  // noise along the line, tapering to `tail` at both ends so the line sinks into the sea / plain instead of ending in a wall
  ridgeLine({ pts, h0, h1, layer, color, seed = 1, base = -20, tail = 0, step = 12 }) {
    const pos = [], idx = [], col = []; const c0 = new THREE.Color(color);
    const n = (u) => 0.5 + 0.3 * Math.sin(u * 0.011 + seed) + 0.17 * Math.sin(u * 0.029 + seed * 2.3) + 0.09 * Math.sin(u * 0.071 + seed * 3.1) + 0.04 * Math.sin(u * 0.19 + seed);
    let L = 0; const seg = []; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); L += d; }
    let k = 0;
    for (let i = 0, u = 0; i < seg.length; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1]; const m = Math.max(1, Math.round(seg[i] / step));
      for (let j = (i === 0 ? 0 : 1); j <= m; j++) {
        const t = j / m, x = ax + (bx - ax) * t, z = az + (bz - az) * t, uu = u + seg[i] * t;
        const end = Math.min(1, Math.min(uu, L - uu) / 220);   // taper over the last 220 m
        const h = tail + (h0 + (h1 - h0) * knee(n(uu)) - tail) * (end * end * (3 - 2 * end));
        pos.push(x, base, z, x, h, z); col.push(c0.r, c0.g, c0.b, c0.r, c0.g, c0.b);
        if (k > 0) { const q = (k - 1) * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
        k++;
      }
      u += seg[i];
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
    const kk = this.layers[layer] ?? layer; const mat = hazeMat({ vertexColors: true, side: THREE.DoubleSide }, kk, this.haze, this.low, this.lowH);
    const mesh = new THREE.Mesh(geo.toNonIndexed(), mat); mesh.frustumCulled = false; this.root.add(mesh); return mesh;
  }

  // a set of fixed light points (street lamps on far roads, windows of a far village...)
  lights(list, color, size = 2.2) { if (!list.length) return null; const p = new THREE.Points(new THREE.BufferGeometry().setFromPoints(list), new THREE.PointsMaterial({ color, size, sizeAttenuation: false, fog: false })); p.frustumCulled = false; this.root.add(p); return p; }

  flush() {
    for (const [mat, list] of this.lists) { const m = new THREE.Mesh(mergeGeometries(list), mat); m.frustumCulled = false; this.root.add(m); }
    this.lists.clear();
    this.blinkSets = [];
    for (let s = 0; s < 2; s++) {
      const pts = this.blink.filter((_, i) => i % 2 === s); if (!pts.length) continue;
      const mat = new THREE.PointsMaterial({ color: this.blinkColor, size: 3.5, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false });
      const p = new THREE.Points(new THREE.BufferGeometry().setFromPoints(pts), mat); p.frustumCulled = false; this.root.add(p); this.blinkSets.push(mat);
    }
  }
  update(dt, t) { for (let i = 0; i < this.blinkSets?.length; i++) { const ph = (t * 0.7 + i * 0.5) % 1; this.blinkSets[i].opacity = ph < 0.35 ? 1 : 0.08; } }
}

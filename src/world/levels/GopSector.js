// Level: Central-front GOP sector (Mission 01).
// ~400 m × 410 m playable area: patrol road and southern boundary fence,
// GOP-3 company outpost, sensor line, OP Baekdu-3 hilltop bunker reached by a
// communication trench, an evacuated civilian-control-line village, and the
// southern rally point. Terrain is a precomputed 0.5 m heightfield with
// flattened compounds, road beds and carved trenches.
import * as THREE from 'three';
import { wreck } from '../../render/Destruction.js';
import { pbr } from '../../render/TextureFactory.js';
import { Sky } from '../../render/Sky.js';
import { Weather } from '../../render/Effects.js';
import { settings } from '../../core/Settings.js';
import { buildTruck, buildAPC, buildHelicopter, coverageAlpha } from '../Props.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- smooth value noise (non-tiled) ----
function hash2(x, z) { let h = x * 374761393 + z * 668265263; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), w = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
}
const fbm2 = (x, z, o = 4) => { let s = 0, a = 0.5, f = 1, t = 0; for (let i = 0; i < o; i++) { s += vnoise(x * f, z * f) * a; t += a; a *= 0.5; f *= 2.03; } return s / t; };

// ---- layout ----
export const LAYOUT = {
  bounds: { minX: -200, maxX: 200, minZ: -175, maxZ: 230 },
  fenceZ: -58, breach: [84, 91],
  gp: V(0, 0, -28), op: V(76, 0, -37), village: V(82, 0, 64), rally: V(100, 0, 118),
  sensors: [V(-40, 0, -55.6), V(10, 0, -55.6), V(45, 0, -55.6)],
  truckRoute: [[-195, 40], [-150, 32], [-110, 20], [-70, 4], [-40, -8], [-18, -15], [-6, -15]],
  roads: [
    { pts: [[-205, 42], [-150, 32], [-110, 20], [-70, 4], [-40, -8], [-18, -15], [0, -16], [22, -12], [45, -2], [62, 14], [74, 38], [80, 62], [88, 90], [100, 118], [100, 235]], w: 6, mat: 'asphalt' },
    { pts: [[-205, -50], [205, -50]], w: 4.2, mat: 'dirt' },
    { pts: [[0, -16], [0, -47]], w: 4, mat: 'dirt' },
    { pts: [[100, 118], [150, 125], [205, 128]], w: 5, mat: 'asphalt' },
    { pts: [[80, 62], [40, 70], [-20, 80]], w: 4, mat: 'dirt' },
  ],
  trenches: [
    { pts: [[52, -47.5], [58, -45], [63, -42.5], [67.5, -40], [71, -38]], w: 2.0, d: 1.3 },
    { pts: [[71, -38], [71, -44], [78, -45.5], [85, -44], [88, -39]], w: 2.0, d: 1.25 },
  ],
  flats: [
    { x: 0, z: -29, r: 24, f: 10 }, { x: 82, z: 66, r: 38, f: 14 }, { x: 100, z: 120, r: 16, f: 10 }, { x: 77, z: -38, r: 9, f: 5 },
  ],
};

// Breaks up visible texture repetition on large terrain: a second sample of the same texture at another scale and
// rotation, blended in by a low-frequency world-space noise (the standard two-sample anti-tiling trick).
function antiTile(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
      #ifdef USE_MAP
        vec2 uvA = vMapUv; vec2 uvB = mat2(0.8, -0.6, 0.6, 0.8) * vMapUv * 0.37 + vec2(0.31, 0.17);
        vec2 q = vMapUv * 0.09; vec2 qi = floor(q), qf = fract(q); qf = qf * qf * (3.0 - 2.0 * qf);
        float h00 = fract(sin(dot(qi, vec2(127.1, 311.7))) * 43758.5), h10 = fract(sin(dot(qi + vec2(1, 0), vec2(127.1, 311.7))) * 43758.5);
        float h01 = fract(sin(dot(qi + vec2(0, 1), vec2(127.1, 311.7))) * 43758.5), h11 = fract(sin(dot(qi + vec2(1, 1), vec2(127.1, 311.7))) * 43758.5);
        float nz = mix(mix(h00, h10, qf.x), mix(h01, h11, qf.x), qf.y);
        vec4 sampledDiffuseColor = mix(texture2D(map, uvA), texture2D(map, uvB), smoothstep(0.3, 0.7, nz));
        sampledDiffuseColor.rgb *= 0.94 + nz * 0.1;
        diffuseColor *= sampledDiffuseColor;
      #endif`);
  };
  mat.customProgramCacheKey = () => 'antitile';
}

export class GopSector {
  constructor(game) { this.game = game; this.dawn = 0; this.flashes = []; this.lampLights = []; this.timers = []; }

  async build(progress = () => {}) {
    const g = this.game, world = g.world, props = g.props, scene = g.renderer.scene;
    const L = LAYOUT; world.bounds = { ...L.bounds };
    await this.buildTerrain(progress);
    progress(0.35, 'ATMOSPHERE');
    this.buildAtmosphere();
    progress(0.4, 'ROADS');
    for (const r of L.roads) this.roadRibbon(r);
    progress(0.5, 'FORTIFICATIONS');
    this.buildFenceLine();
    this.buildGP();
    this.buildOP();
    progress(0.65, 'VILLAGE');
    this.buildVillage();
    progress(0.8, 'VEGETATION');
    this.buildNature();
    this.buildRally();
    progress(0.95, 'VEHICLES');
    this.truck = buildTruck(); scene.add(this.truck); this.truck.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.weather = new Weather(scene, 'snow', 0.6);
    world.ladders = [];
  }

  // ---------------- terrain ----------------
  async buildTerrain(progress) {
    const L = LAYOUT, world = this.game.world;
    const res = 0.5, minX = -230, maxX = 230, minZ = -210, maxZ = 250;
    const nx = Math.round((maxX - minX) / res) + 1, nz = Math.round((maxZ - minZ) / res) + 1;
    const H = new Float32Array(nx * nz);
    const base = (x, z) => {
      let h = (fbm2(x * 0.012, z * 0.012, 4) - 0.5) * 9 + (fbm2(x * 0.05 + 7, z * 0.05, 3) - 0.5) * 1.6;
      h += smooth(-68, -170, z) * (14 + fbm2(x * 0.02, z * 0.02 + 30, 3) * 26);               // DMZ ridges
      h += 13 * Math.exp(-((x - 76) ** 2 + (z + 38) ** 2) / (2 * 15 ** 2));                       // OP hill
      h += 7 * Math.exp(-((x + 70) ** 2 + (z - 120) ** 2) / (2 * 40 ** 2));
      h += smooth(150, 220, Math.abs(x)) * 18 + smooth(180, 240, z) * 10;                          // edge hills
      return h;
    };
    for (let j = 0; j < nz; j++) { const z = minZ + j * res; for (let i = 0; i < nx; i++) H[j * nx + i] = base(minX + i * res, z); if (j % 80 === 0) { progress(0.05 + 0.15 * j / nz, 'TERRAIN'); await new Promise((r) => setTimeout(r, 0)); } }
    const at = (x, z) => H[Math.round((z - minZ) / res) * nx + Math.round((x - minX) / res)];
    // flatten compounds
    for (const f of L.flats) {
      const target = at(f.x, f.z);
      const R = f.r + f.f;
      for (let z = f.z - R; z <= f.z + R; z += res) for (let x = f.x - R; x <= f.x + R; x += res) {
        const d = Math.hypot(x - f.x, z - f.z); if (d > R) continue;
        const w = 1 - smooth(f.r, R, d); const k = Math.round((z - minZ) / res) * nx + Math.round((x - minX) / res);
        if (k >= 0 && k < H.length) H[k] = H[k] + (target - H[k]) * w;
      }
    }
    // road beds: smoothed centreline heights
    for (const r of L.roads) {
      const samples = []; const pts = r.pts;
      for (let s = 0; s < pts.length - 1; s++) { const [ax, az] = pts[s], [bx, bz] = pts[s + 1]; const len = Math.hypot(bx - ax, bz - az); const n = Math.ceil(len / 2); for (let i = 0; i < n; i++) { const t = i / n; samples.push([ax + (bx - ax) * t, az + (bz - az) * t]); } }
      samples.push(pts[pts.length - 1]);
      const hs = samples.map(([x, z]) => at(Math.max(minX, Math.min(maxX, x)), Math.max(minZ, Math.min(maxZ, z))));
      const sm = hs.map((_, i) => { let s = 0, c = 0; for (let k = -6; k <= 6; k++) { const v = hs[i + k]; if (v !== undefined) { s += v; c++; } } return s / c; });
      const hw = r.w / 2, fall = 3;
      for (let i = 0; i < samples.length; i++) {
        const [cx, cz] = samples[i];
        for (let z = cz - hw - fall; z <= cz + hw + fall; z += res) for (let x = cx - hw - fall; x <= cx + hw + fall; x += res) {
          const ii = Math.round((x - minX) / res), jj = Math.round((z - minZ) / res); if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue;
          const d = Math.hypot(x - cx, z - cz); if (d > hw + fall) continue;
          const w = 1 - smooth(hw, hw + fall, d); const k = jj * nx + ii; H[k] = H[k] + (sm[i] - H[k]) * w * 0.85;
        }
      }
    }
    // trenches: carve relative to local surface
    this.trenchSeg = [];
    for (const t of L.trenches) {
      for (let s = 0; s < t.pts.length - 1; s++) {
        const [ax, az] = t.pts[s], [bx, bz] = t.pts[s + 1]; this.trenchSeg.push({ ax, az, bx, bz, w: t.w });
        const minx = Math.min(ax, bx) - t.w, maxx = Math.max(ax, bx) + t.w, minz = Math.min(az, bz) - t.w, maxz = Math.max(az, bz) + t.w;
        for (let z = minz; z <= maxz; z += res) for (let x = minx; x <= maxx; x += res) {
          const dx = bx - ax, dz = bz - az; const l2 = dx * dx + dz * dz; const tt = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
          const d = Math.hypot(x - (ax + dx * tt), z - (az + dz * tt)); if (d > t.w / 2 + 0.4) continue;
          const k = Math.round((z - minZ) / res) * nx + Math.round((x - minX) / res);
          const depth = t.d * (1 - smooth(t.w / 2 - 0.15, t.w / 2 + 0.4, d));
          // floor level from the surface on the centreline (pre-carve), so the floor is level across and smooth along
          // the trench instead of copying every bump of the slope
          if (!this._trenchBase) this._trenchBase = new Map();
          const cxp = ax + dx * tt, czp = az + dz * tt, kc = Math.round((czp - minZ) / res) * nx + Math.round((cxp - minX) / res);
          if (!this._trenchBase.has(kc)) this._trenchBase.set(kc, H[kc]);
          if (!this._trenchBase.has(k)) this._trenchBase.set(k, H[k]);
          const surfC = this._trenchBase.get(kc), surfK = this._trenchBase.get(k);
          const w = smooth(t.w / 2 - 0.15, t.w / 2 + 0.4, d);
          H[k] = Math.min(H[k], (surfC * (1 - w) + surfK * w) - depth);
        }
      }
    }
    // spoil berms beside trenches (parapet)
    const hf = (x, z) => {
      const fx = (x - minX) / res, fz = (z - minZ) / res; const i = Math.max(0, Math.min(nx - 2, Math.floor(fx))), j = Math.max(0, Math.min(nz - 2, Math.floor(fz)));
      const u = Math.min(1, Math.max(0, fx - i)), w = Math.min(1, Math.max(0, fz - j));
      const a = H[j * nx + i], b = H[j * nx + i + 1], c = H[(j + 1) * nx + i], d = H[(j + 1) * nx + i + 1];
      return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
    };
    const roadDist = (x, z) => { let best = 1e9, mat = null; for (const r of L.roads) { const p = r.pts; for (let s = 0; s < p.length - 1; s++) { const [ax, az] = p[s], [bx, bz] = p[s + 1]; const dx = bx - ax, dz = bz - az; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); const d = Math.hypot(x - ax - dx * t, z - az - dz * t) - r.w / 2; if (d < best) { best = d; mat = r.mat; } } } return [best, mat]; };
    const surf = (x, z) => { const [d, m] = roadDist(x, z); if (d < 0) return m === 'asphalt' ? 'concrete' : 'gravel'; return 'snow'; };
    world.setTerrain(hf, surf);
    this.hf = hf;
    // ----- render mesh (chunked, 1 m) -----
    progress(0.25, 'TERRAIN MESH');
    const mat = pbr('snowground', { repeat: [1, 1], color: 0xc4c9d2 }).clone(); // slightly grey the photo snow so it isn't blown out at night
    antiTile(mat);
    const CH = 4, sx = (L.bounds.maxX - L.bounds.minX + 40) / CH, sz = (L.bounds.maxZ - L.bounds.minZ + 40) / CH;
    const ox = L.bounds.minX - 20, oz = L.bounds.minZ - 20;
    for (let cj = 0; cj < CH; cj++) for (let ci = 0; ci < CH; ci++) {
      const seg = Math.round(sx);
      const geo = new THREE.PlaneGeometry(sx, sz, seg, Math.round(sz)); geo.rotateX(-Math.PI / 2);
      const p = geo.attributes.position, uv = geo.attributes.uv;
      const cx = ox + (ci + 0.5) * sx, cz = oz + (cj + 0.5) * sz;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i) + cx, z = p.getZ(i) + cz; p.setXYZ(i, x, hf(x, z), z); uv.setXY(i, x / 7, z / 7); }
      geo.computeVertexNormals(); geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; this.game.renderer.scene.add(m);
      await new Promise((r) => setTimeout(r, 0));
    }
    // far mountains ring
    const far = new THREE.PlaneGeometry(2200, 2200, 110, 110); far.rotateX(-Math.PI / 2);
    const fp = far.attributes.position;
    for (let i = 0; i < fp.count; i++) {
      const x = fp.getX(i), z = fp.getZ(i); const inside = x > L.bounds.minX - 25 && x < L.bounds.maxX + 25 && z > L.bounds.minZ - 25 && z < L.bounds.maxZ + 25;
      const d = Math.max(Math.abs(x) - 200, z < 0 ? -z - 180 : z - 230, 0);
      fp.setY(i, inside ? -30 : (fbm2(x * 0.004, z * 0.004, 4) * 120 * smooth(0, 400, d) + (z < 0 ? smooth(0, 300, -z) * 70 : 0) + hf(Math.max(-229, Math.min(229, x)), Math.max(-209, Math.min(249, z))) * (1 - smooth(0, 60, d))));
    }
    far.computeVertexNormals();
    // far ridges: snow on gentle ground, dark forest and rock where it is steep (vertex colour from slope), snow photo tiled large
    { const fn = far.attributes.normal, col = new Float32Array(fp.count * 3), fuv = far.attributes.uv;
      for (let i = 0; i < fp.count; i++) { const ny = fn.getY(i), n = fbm2(fp.getX(i) * 0.02, fp.getZ(i) * 0.02, 2);
        const f = Math.min(1, Math.max(0, (0.93 - ny) / 0.12 + (n - 0.5) * 0.9)); const c = 0.95 - f * 0.62;
        col[i * 3] = c * 0.97; col[i * 3 + 1] = c * (1 - f * 0.05); col[i * 3 + 2] = c * 1.02; fuv.setXY(i, fp.getX(i) / 30, fp.getZ(i) / 30); }
      far.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
    const farMat = pbr('snowground', { repeat: [1, 1], color: 0xaab1ba }).clone(); farMat.vertexColors = true; farMat.normalScale.set(0.4, 0.4);
    const fm = new THREE.Mesh(far, farMat); fm.receiveShadow = false; this.game.renderer.scene.add(fm);
  }

  roadRibbon(r) {
    const hf = this.hf; const pts = [];
    const lift = r.mat === 'asphalt' ? 0.05 : 0.035;   // where a dirt track meets the paved road, the paved road lies on top
    for (let s = 0; s < r.pts.length - 1; s++) { const [ax, az] = r.pts[s], [bx, bz] = r.pts[s + 1]; const len = Math.hypot(bx - ax, bz - az); const n = Math.max(1, Math.ceil(len / 1.5)); for (let i = 0; i < n; i++) { const t = i / n; pts.push([ax + (bx - ax) * t, az + (bz - az) * t]); } }
    pts.push(r.pts.at(-1));
    const pos = [], uv = [], idx = []; let dist = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i]; const [px, pz] = pts[Math.max(0, i - 1)], [qx, qz] = pts[Math.min(pts.length - 1, i + 1)];
      let dx = qx - px, dz = qz - pz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const nxv = -dz * r.w / 2, nzv = dx * r.w / 2;
      if (i > 0) dist += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
      for (const s of [-1, 1]) { const vx = x + nxv * s, vz = z + nzv * s; pos.push(vx, hf(vx, vz) + lift, vz); uv.push((s + 1) / 2 * r.w / 4, dist / 4); }
      if (i > 0) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const mat = r.mat === 'asphalt' ? pbr('asphalt', { color: 0xc8c8c8 }) : pbr('dirt', { color: 0xd0c8c0 });
    const m = new THREE.Mesh(geo, mat); m.material.polygonOffset = true; m.material.polygonOffsetFactor = -2; m.receiveShadow = true; this.game.renderer.scene.add(m);
    // snow creeping onto the road edges: a strip of the terrain snow from 1 m inside each edge (transparent) out past the
    // edge (nearly opaque), with the terrain's own UVs so it blends into the field without a seam
    if (!this._edgeMat) { this._edgeMat = pbr('snowground', { repeat: [1, 1], color: 0xc4c9d2 }).clone(); Object.assign(this._edgeMat, { transparent: true, vertexColors: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); }
    // distance from the nearest edge of any other road: no snow is laid across a junction
    const otherRoad = (px, pz) => { let best = 1e9; for (const o of LAYOUT.roads) { if (o === r) continue; const q = o.pts; for (let k = 0; k < q.length - 1; k++) { const [ax, az] = q[k], [bx, bz] = q[k + 1]; const ddx = bx - ax, ddz = bz - az; const t = Math.max(0, Math.min(1, ((px - ax) * ddx + (pz - az) * ddz) / (ddx * ddx + ddz * ddz))); best = Math.min(best, Math.hypot(px - ax - ddx * t, pz - az - ddz * t) - o.w / 2); } } return best; };
    for (const side of [-1, 1]) {
      const ep = [], ec = [], eu = [], ei = []; const inner = r.w / 2 - (r.mat === 'asphalt' ? 1.1 : 0.8), outer = r.w / 2 + 0.1;
      for (let i = 0; i < pts.length; i++) {
        const [x, z] = pts[i]; const [px, pz] = pts[Math.max(0, i - 1)], [qx, qz] = pts[Math.min(pts.length - 1, i + 1)];
        let dx = qx - px, dz = qz - pz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        const wob = Math.sin(i * 1.7) * 0.25 + Math.sin(i * 0.53) * 0.2;
        for (const [o, a] of [[inner + wob, 0], [outer, 0.9]]) { const vx = x - dz * o * side, vz = z + dx * o * side; ep.push(vx, hf(vx, vz) + lift + 0.01, vz); ec.push(1, 1, 1, a * Math.min(1, Math.max(0, otherRoad(vx, vz) / 2.5))); eu.push(vx / 7, vz / 7); }
        if (i > 0) { const a = (i - 1) * 2; ei.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.Float32BufferAttribute(ep, 3)); eg.setAttribute('color', new THREE.Float32BufferAttribute(ec, 4)); eg.setAttribute('uv', new THREE.Float32BufferAttribute(eu, 2)); eg.setIndex(ei); eg.computeVertexNormals(); if (eg.attributes.normal.getY(0) < 0) { for (let k = 0; k < ei.length; k += 3) [ei[k + 1], ei[k + 2]] = [ei[k + 2], ei[k + 1]]; eg.setIndex(ei); eg.computeVertexNormals(); }
      const em = new THREE.Mesh(eg, this._edgeMat); em.receiveShadow = true; em.renderOrder = 1; this.game.renderer.scene.add(em);
    }
  }

  buildAtmosphere() {
    const g = this.game, scene = g.renderer.scene;
    scene.fog = new THREE.FogExp2(0x161c25, 0.0068);
    scene.environment = this.game.renderer.envMap; scene.environmentIntensity = 0.22;
    this.sky = new Sky(scene, { zenith: 0x050912, horizon: 0x252d3a, stars: 0.75, sunDir: [0.35, 0.3, -0.85], sunColor: 0xc8d6ff, sunSize: 0.99975 });
    this.sky.uniforms.glowDir.value.set(0.1, 0, -1);
    // snow-covered ground bounces a lot of moonlight back up: bright ground colour
    this.hemi = new THREE.HemisphereLight(0x6f80a4, 0x4a5262, 0.8); scene.add(this.hemi);
    const fill = new THREE.DirectionalLight(0x8090b8, 0.35); fill.position.set(-60, 30, 80); scene.add(fill);
    const moon = new THREE.DirectionalLight(0xa9bce8, 0.85);
    const sh = settings.data.graphics.shadows;
    moon.castShadow = sh !== 'off';
    const size = { medium: 1024, high: 2048, ultra: 4096 }[sh] || 1024;
    moon.shadow.mapSize.set(size, size); Object.assign(moon.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 1, far: 220 });
    moon.shadow.bias = -0.0004; moon.shadow.normalBias = 0.03;
    scene.add(moon); scene.add(moon.target);
    g.sun = moon; g.sunOffset = V(40, 70, -50);
    g.renderer.renderer.toneMappingExposure = 1.25;
    // distant battle flash light (north horizon)
    this.horizonLight = new THREE.PointLight(0xff8a40, 0, 600, 1.2); this.horizonLight.position.set(0, 40, -260); scene.add(this.horizonLight);
  }

  // ---------------- fence & sensors ----------------
  buildFenceLine() {
    const p = this.game.props, L = LAYOUT, z = L.fenceZ;
    p.fence(-200, z, L.breach[0], z); p.fence(L.breach[1], z, 200, z);
    // inner (second) fence line, breached at the same point
    p.fence(-200, z - 6, L.breach[0], z - 6, { height: 2.6 }); p.fence(L.breach[1], z - 6, 200, z - 6, { height: 2.6 });
    // breach: cut wire lying on ground
    const wire = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.01, 3, 12), new THREE.MeshStandardMaterial({ color: 0x777777, metalness: 0.8, roughness: 0.4 }));
    for (let i = 0; i < 10; i++) { const w = wire.clone(); w.position.set(L.breach[0] + 0.5 + i * 0.6, this.hf(86, z) + 0.05, z + (Math.random() - 0.5)); w.rotation.x = Math.PI / 2 + (Math.random() - 0.5) * 0.6; this.game.renderer.scene.add(w); }
    // the cut chain-link: each fence's panel over the gap is cut along one post and peeled back, hanging open on the other
    { const fm = p._fenceMat, scene = this.game.renderer.scene, [b0, b1] = L.breach;
      const flap = (hx, fz, hgt, w, yaw, lean) => {
        const g = new THREE.PlaneGeometry(w, hgt + 0.1, 6, 1); const uv = g.attributes.uv, pp = g.attributes.position;
        for (let k = 0; k < uv.count; k++) { const u = (pp.getX(k) + w / 2) / w; uv.setXY(k, uv.getX(k) * w * 5, uv.getY(k) * (hgt + 0.1) * 5); pp.setZ(k, Math.sin(u * Math.PI) * 0.25 * u); }   // the cut edge curls
        g.translate(w / 2, (hgt + 0.1) / 2, 0); g.computeVertexNormals();
        const m = new THREE.Mesh(g, fm); m.position.set(hx, this.hf(hx, fz) - 0.08, fz); m.rotation.set(0, yaw, lean); m.castShadow = true; scene.add(m);
      };
      flap(b0, z, 3.2, 2.6, 1.15, 0.05); flap(b1, z, 3.2, 2.2, Math.PI - 1.35, -0.06);              // outer fence: both halves swung north
      flap(b0, z - 6, 2.6, 2.8, 1.3, 0.04); flap(b1, z - 6, 2.6, 2.0, Math.PI - 1.1, -0.05); }
    // warning signs along the fence
    for (const x of [-120, -60, 30, 120]) p.sign(x, z + 1.2, '경고', { sub: '군사시설 · 접근 시 발포함', rotY: Math.PI, height: 1.3, w: 1.4, h: 0.7 });
    p.sign(-90, z + 1.2, '지뢰', { sub: 'MINE', rotY: Math.PI, height: 1.0, w: 0.8, h: 0.6 });
    // sensors
    this.sensors = L.sensors.map((s) => { const st = this.game.props.sensorPost(s.x, s.z); st.pos = V(s.x, this.hf(s.x, s.z) + 1.4, s.z); return st; });
    // watchtowers
    this.towers = [p.watchtower(-12, -52), p.watchtower(32, -52), p.watchtower(-90, -52, { light: false }), p.watchtower(130, -52)];
  }

  // ---------------- GOP-3 outpost ----------------
  buildGP() {
    const p = this.game.props, w = this.game.world, scene = this.game.renderer.scene;
    const plaster = pbr('plaster', { color: 0xd8d4c4 }); const greenWall = pbr('plaster', { color: 0x9aa58a, key: 'gpgreen' });
    this.barracks = p.building({ roofSnow: true, x: 2, z: -24, w: 16, d: 8, h: 3.2, wall: greenWall, roof: 'flat', light: { intensity: 5 }, lit: true,
      doors: [{ side: 's', at: -4, width: 1.4 }, { side: 'e', at: 0, width: 1.3 }], windows: [{ side: 's', at: 2, width: 1.6 }, { side: 's', at: 5.5, width: 1.6 }, { side: 'n', at: -3, width: 1.4 }, { side: 'n', at: 3, width: 1.4 }] });
    this.cmd = p.building({ roofSnow: true, x: -14, z: -32, w: 7, d: 6, h: 3, wall: plaster, roof: 'flat', light: { intensity: 4, color: 0xd8ecff }, lit: true, doors: [{ side: 'e', at: 1, width: 1.2 }], windows: [{ side: 's', at: 0, width: 1.4 }] });
    // interior props
    const fl = this.barracks.userData.floorY;
    for (let i = 0; i < 4; i++) p.bunkBed(-5 + i * 2.5, fl, -26);
    for (const lx of [-3.75, 1.25, 7.0, 7.65]) p.locker(lx, fl, -27.45, 0);   // clear of the beds and the north windows
    p.desk(6, fl, -21.3, 2, 0.9, 0);
    this.cmdRadio = p.radioSet(-15, this.cmd.userData.floorY + 0.763, -34, 0);
    p.desk(-15, this.cmd.userData.floorY, -34, 2.4, 1.0, 0);
    { const cf = this.cmd.userData.floorY;
      // folding chair at the desk, filing cabinet, situation map on the west wall
      const chairM = pbr('paintedMetal', { color: 0x3c403a, key: 'chair' }); const ch = new THREE.Group(); ch.position.set(-15.2, cf, -33.05); ch.rotation.y = Math.PI + 0.2; scene.add(ch);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.4), chairM); seat.position.y = 0.45; ch.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.35, 0.03), chairM); back.position.set(0, 0.72, -0.2); ch.add(back);
      for (const sx of [-0.19, 0.19]) for (const sz of [-0.18, 0.18]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.45, 0.025), chairM); l.position.set(sx, 0.225, sz); ch.add(l); }
      p.locker(-16.95, cf, -30.0, Math.PI / 2);
      const mc = document.createElement('canvas'); mc.width = 512; mc.height = 352; const mg = mc.getContext('2d');
      mg.fillStyle = '#d9d6c4'; mg.fillRect(0, 0, 512, 352); mg.strokeStyle = '#8a9a7a'; mg.lineWidth = 1;
      for (let i = 0; i < 26; i++) { mg.beginPath(); for (let x = 0; x <= 512; x += 16) { const y = 20 + i * 13 + Math.sin(x * 0.02 + i) * 12 + Math.sin(x * 0.05 + i * 2) * 5; x ? mg.lineTo(x, y) : mg.moveTo(x, y); } mg.stroke(); }
      mg.strokeStyle = '#c02020'; mg.lineWidth = 3; mg.setLineDash([10, 6]); mg.beginPath(); mg.moveTo(0, 120); mg.lineTo(512, 108); mg.stroke(); mg.setLineDash([]);
      mg.strokeStyle = '#2040a0'; mg.lineWidth = 2; for (const [x, y] of [[150, 200], [300, 190], [400, 230]]) { mg.strokeRect(x - 10, y - 8, 20, 16); }
      mg.fillStyle = '#222'; mg.font = 'bold 18px sans-serif'; mg.fillText('작전 상황도', 16, 336);
      const mt = new THREE.CanvasTexture(mc); mt.colorSpace = THREE.SRGBColorSpace;
      const board = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.1), new THREE.MeshStandardMaterial({ map: mt, roughness: 0.8 })); board.position.set(-17.215, cf + 1.55, -32.6); board.rotation.y = Math.PI / 2; scene.add(board);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.16, 1.66), pbr('wood', { color: 0x4a3a2a })); frame.position.set(-17.235, cf + 1.55, -32.6); scene.add(frame); }
    // generator shed
    this.genShed = p.building({ roofSnow: true, x: 13, z: -33, w: 4, d: 3, h: 2.4, wall: pbr('corrugated', { color: 0x7a8070 }), roof: 'flat', light: { intensity: 1.6, color: 0xffe0b0 }, lit: true, doors: [{ side: 'w', at: 0, width: 1.2 }] });
    this.genPos = V(13, this.hf(13, -33) + 1, -33);
    // diesel generator set inside the shed: skid, engine block, alternator, radiator, control panel, exhaust out the roof
    { const g0 = this.hf(13, -33) + 0.27, gm = pbr('paintedMetal', { color: 0x4f5a44, key: 'genset' }), dk = pbr('metal', { color: 0x3a3c3a, key: 'gendark' });
      const bx = (sx, sy, sz, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); o.position.set(x, g0 + y, z); o.castShadow = o.receiveShadow = true; scene.add(o); return o; };
      bx(2.2, 0.12, 1.0, 13.4, 0.06, -33, dk);                 // skid
      bx(1.0, 0.75, 0.8, 13.0, 0.5, -33, gm);                  // engine
      const alt = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.7, 16), gm); alt.rotation.z = Math.PI / 2; alt.position.set(13.85, g0 + 0.48, -33); alt.castShadow = true; scene.add(alt);
      bx(0.12, 0.85, 0.85, 12.4, 0.55, -33, dk);               // radiator
      bx(0.4, 0.5, 0.08, 13.6, 1.1, -32.55, dk);               // control panel
      const led = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.05), new THREE.MeshBasicMaterial({ color: 0x40ff60 })); led.position.set(13.5, g0 + 1.2, -32.505); scene.add(led);
      const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 8), dk); ex.position.set(13.2, g0 + 2.0, -33.2); scene.add(ex);
      this.game.world.addBoxCentered(V(13.3, g0 + 0.45, -33), V(2.2, 0.9, 1.0), { surface: 'metal' }); }
    // compound fence & gate
    p.fence(-22, -12, -22, -45, { height: 2.2, wire: false }); p.fence(24, -12, 24, -45, { height: 2.2, wire: false });
    p.fence(-22, -12, -7, -12, { height: 2.2, wire: false }); p.fence(7, -12, 24, -12, { height: 2.2, wire: false });
    // gate barrier
    // arm on a pivot post (south end) and resting in a fork post (north end)
    const by = this.hf(-25, -15) + 1.0;
    const stripe = document.createElement('canvas'); stripe.width = 256; stripe.height = 8; { const sg = stripe.getContext('2d'); for (let i = 0; i < 8; i++) { sg.fillStyle = i % 2 ? '#e8e4dc' : '#b8241c'; sg.fillRect(i * 32, 0, 32, 8); } }
    const stex = new THREE.CanvasTexture(stripe); stex.colorSpace = THREE.SRGBColorSpace;
    const barGeo = new THREE.BoxGeometry(6, 0.1, 0.1); { const uv = barGeo.attributes.uv, bp = barGeo.attributes.position; for (let k = 0; k < uv.count; k++) uv.setXY(k, bp.getX(k) / 6 + 0.5, 0.5); }
    const bar = new THREE.Mesh(barGeo, new THREE.MeshStandardMaterial({ map: stex, roughness: 0.6 })); bar.castShadow = true; bar.position.set(-25, by, -15.1); bar.rotation.y = Math.PI / 2; scene.add(bar);
    const gpost = pbr('paintedMetal', { color: 0x3d4436 });
    { const gy0 = Math.min(this.hf(-25, -18.3), this.hf(-25.2, -18.3)) - 0.1, top = by + 0.15; const pv = new THREE.Mesh(new THREE.BoxGeometry(0.3, top - gy0, 0.3), gpost); pv.position.set(-25, (top + gy0) / 2, -18.3); pv.castShadow = true; scene.add(pv); }
    { const gy1 = this.hf(-25, -12.4) - 0.1, top = by - 0.06; const rp = new THREE.Mesh(new THREE.BoxGeometry(0.1, top - gy1, 0.1), gpost); rp.position.set(-25, (top + gy1) / 2, -12.4); scene.add(rp); }
    p.sign(-27, -11, '제3소초', { sub: 'GOP 3RD OUTPOST', bg: '#2f4a33', rotY: Math.PI / 2 + 0.3, w: 2.2, h: 0.9 });
    // sandbag positions and jersey barriers
    p.sandbagWall(-6, -44, 5, 3); p.sandbagWall(8, -44, 5, 3); p.sandbagWall(-19, -40, 3, 3, 1);
    p.jerseyBarrier(-12, -16, 0); p.jerseyBarrier(-12, -19.5, 0);
    for (const [x, z] of [[18, -20], [19, -18.8], [17.6, -18.4]]) p.barrel(x, z);
    p.crate(-8, -36); p.crate(-8, -37.2, 0.8); p.ammoBox(-7, -38);
    this.game.propLib?.place('utility_box_01', 9.5, -28.6, { rotQ: 3 }); this.game.propLib?.place('metal_jerrycan_green', 11, -31, { yawJitter: 1, collide: false });
    this.ammoCrateGP = V(-8, this.hf(-8, -36) + 0.9, -36);
    // lights (switch off at blackout)
    for (const [x, z] of [[-10, -18], [12, -18], [0, -40], [-18, -38]]) { const l = p.streetLamp(x, z); this.lampLights.push(l); }
    this.interiorLights = [this.barracks.userData, this.cmd.userData, this.genShed.userData];
    // flagpole
    this.buildFlagpole(-4, -16);
    // vehicles parked
    const t2 = buildTruck(); t2.remove(t2.userData.cargoLamp); t2.position.set(16, this.hf(16, -26), -26); t2.rotation.y = Math.PI; scene.add(t2);
    w.addBoxCentered(V(16, this.hf(16, -26) + 1.4, -26), V(2.5, 2.8, 8), { surface: 'metal' });
  }

  // flagpole: concrete plinth, steel pole with a finial, halyard, and a national flag moving in the wind
  buildFlagpole(x, z) {
    const scene = this.game.renderer.scene, gy = this.hf(x, z);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.45, 1.0), pbr('concrete', { color: 0xb4b2aa, key: 'plinth' })); plinth.position.set(x, gy + 0.18, z); plinth.castShadow = plinth.receiveShadow = true; scene.add(plinth);
    const snowCap = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.05, 0.94), pbr('snowground', { repeat: [1, 1], color: 0xc4c9d2 })); snowCap.position.set(x, gy + 0.425, z); scene.add(snowCap);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 8, 10), pbr('metal', { color: 0xc8ccd0, key: 'flagpole' })); pole.position.set(x, gy + 0.4 + 4, z); pole.castShadow = true; scene.add(pole);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), new THREE.MeshStandardMaterial({ color: 0xc8a040, metalness: 1, roughness: 0.3 })); ball.position.set(x, gy + 8.48, z); scene.add(ball);
    const hal = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 7.6, 3), new THREE.MeshStandardMaterial({ color: 0xdddddd })); hal.position.set(x + 0.07, gy + 4.6, z); scene.add(hal);
    this.game.world.addBoxCentered(V(x, gy + 0.22, z), V(1, 0.45, 1), { surface: 'concrete' });
    // Taegukgi (3:2): red over blue taegeuk on the upper-left/lower-right axis, four trigrams on the diagonals
    const W = 384, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, W, H);
    const D = H / 2, r = D / 2, ang = Math.atan2(2, 3);
    g.save(); g.translate(W / 2, H / 2); g.rotate(ang);
    g.fillStyle = '#c60c30'; g.beginPath(); g.arc(0, 0, r, Math.PI, 0); g.fill();
    g.fillStyle = '#003478'; g.beginPath(); g.arc(0, 0, r, 0, Math.PI); g.fill();
    g.fillStyle = '#c60c30'; g.beginPath(); g.arc(-r / 2, 0, r / 2, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#003478'; g.beginPath(); g.arc(r / 2, 0, r / 2, 0, Math.PI * 2); g.fill();
    g.restore();
    const bar = D / 12, gap = D / 24, len = D / 2;
    const tri = (cx, cy, rot, pattern) => { g.save(); g.translate(cx, cy); g.rotate(rot); g.fillStyle = '#111';
      pattern.forEach((broken, i) => { const y = (i - 1) * (bar + gap) - bar / 2; if (broken) { g.fillRect(-len / 2, y, len / 2 - gap / 2, bar); g.fillRect(gap / 2, y, len / 2 - gap / 2, bar); } else g.fillRect(-len / 2, y, len, bar); });
      g.restore(); };
    const dd = D * 0.78, dx = Math.cos(ang) * dd, dy = Math.sin(ang) * dd;
    tri(W / 2 - dx, H / 2 - dy, ang + Math.PI / 2, [0, 0, 0]);       // geon
    tri(W / 2 + dx, H / 2 + dy, ang + Math.PI / 2, [1, 1, 1]);       // gon
    tri(W / 2 + dx, H / 2 - dy, -ang + Math.PI / 2, [1, 0, 1]);      // gam
    tri(W / 2 - dx, H / 2 + dy, -ang + Math.PI / 2, [0, 1, 0]);      // ri
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const geo = new THREE.PlaneGeometry(1.5, 1.0, 16, 6); geo.translate(0.75 + 0.07, 0, 0);
    const mat = new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.85 });
    const uT = { value: 0 };
    mat.onBeforeCompile = (sh) => { sh.uniforms.uT = uT;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
        float u = max(0.0, position.x - 0.07) / 1.5;
        transformed.z += sin(position.x * 4.2 - uT * 5.0) * 0.09 * u + sin(position.x * 9.0 + position.y * 2.0 - uT * 8.0) * 0.025 * u;
        transformed.y -= u * u * 0.12;`); };
    mat.customProgramCacheKey = () => 'flag';
    const flag = new THREE.Mesh(geo, mat); flag.position.set(x, gy + 7.8, z); flag.rotation.y = 0.6; flag.castShadow = true; scene.add(flag);
    this.game.props.animated.push({ update: (dt) => { uT.value += dt; } });
  }

  // ---------------- OP Baekdu-3 ----------------
  buildOP() {
    const p = this.game.props, scene = this.game.renderer.scene, L = LAYOUT;
    const conc = pbr('plaster', { color: 0xa9aba0, key: 'op' });   // painted concrete
    this.opBunker = p.building({ roofSnow: true, x: 77, z: -36, w: 6.5, d: 5, h: 2.4, wall: conc, roof: 'flat', light: { intensity: 2.2, color: 0xffd0a0 }, lit: false,
      doors: [{ side: 'w', at: -1, width: 1.2 }], windows: [{ side: 'n', at: -1.5, width: 1.4, sill: 1.2, height: 0.35 }, { side: 'n', at: 1.5, width: 1.4, sill: 1.2, height: 0.35 }, { side: 'e', at: 0, width: 1.2, sill: 1.2, height: 0.35 }] });
    const fy = this.opBunker.userData.floorY;
    // earth cover on roof
    const mound = new THREE.Mesh(new THREE.SphereGeometry(4.6, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), pbr('snowground', { repeat: [1, 1] })); mound.scale.set(0.72, 0.2, 0.56); mound.position.set(77, fy + 2.62, -36);   // earth cover kept within the roof edge (no overhang) mound.castShadow = true; mound.receiveShadow = true; scene.add(mound);
    // interior: table + radio + map board
    p.desk(78.5, fy, -34.2, 1.8, 0.8, 0, 0x5e5040);
    this.opRadio = p.radioSet(78.5, fy + 0.763, -34.2, Math.PI);
    this.opRadio.pos = V(78.5, fy + 1.1, -34.2);
    p.locker(75, fy, -37.95, 0);
    // antenna mast
    { const base = this.hf(81.5, -38.5) - 0.2, top = fy + 9; const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, top - base, 6), pbr('metal')); mast.position.set(81.5, (top + base) / 2, -38.5); scene.add(mast); }
    // fighting positions around OP (along trench 2)
    p.sandbagWall(74, -47.2, 4, 3, 0, this.hf(74, -47) + 0.0); p.sandbagWall(82, -47.4, 4, 3, 0, this.hf(82, -47));
    p.sandbagWall(89.5, -41, 3, 3, 1, this.hf(89.5, -41));
    p.sandbagWall(70, -32, 3, 2, 1); p.sandbagWall(84, -31, 4, 2, 0);
    p.crate(72.5, -33); p.ammoBox(73.2, -34.2);
    this.ammoCrateOP = V(72.5, this.hf(72.5, -33) + 0.9, -33);
    const lib = this.game.propLib;
    if (lib) {
      lib.place('metal_jerrycan_green', 73.6, -32.4, { yawJitter: 1, collide: false }); lib.place('metal_jerrycan_green', 74.1, -32.2, { yawJitter: 1, collide: false });
      lib.place('medical_box', 79.5, -34.3, { y: this.opBunker.userData.floorY, collide: false });
      lib.place('ammo_box', 77.4, -45.7, { yawJitter: 0.6, collide: false }); lib.place('ammo_box', 80.8, -45.9, { yawJitter: 0.6, collide: false });
      lib.place('old_military_crate', 86, -33, { rotQ: 1 });
    }
    // camo net: garnished netting (leaf cut-outs with holes) stretched over four poles, sagging between them and draping
    // down past the poles; snow caught on the garnish
    { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
      let sd = 7; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
      g.strokeStyle = 'rgba(40,42,34,1)'; g.lineWidth = 1.6;
      for (let i = 0; i <= 256; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); }
      const cols = ['#4b5236', '#5d5a3a', '#3e4630', '#6b6446', '#2f3628'];
      for (let i = 0; i < 260; i++) { const x = r() * 256, y = r() * 256, s0 = 5 + r() * 11; g.fillStyle = r() < 0.035 ? '#a9adb0' : cols[Math.floor(r() * cols.length)];
        g.beginPath(); g.moveTo(x, y - s0); for (let k = 1; k < 7; k++) { const a = k / 7 * Math.PI * 2, rr = s0 * (0.5 + r() * 0.6); g.lineTo(x + Math.sin(a) * rr, y - Math.cos(a) * rr); } g.closePath(); g.fill(); }
      const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.repeat.set(3, 2.2);
      const nm = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 });
      const W = 9.4, D = 7.0, cx = 84, cz = -31, px = 3.5, pz = 2.5, top = 2.3;
      const geo = new THREE.PlaneGeometry(W, D, 24, 18); geo.rotateX(-Math.PI / 2);
      const pp = geo.attributes.position;
      for (let i = 0; i < pp.count; i++) {
        const lx = pp.getX(i), lz = pp.getZ(i), wx = cx + lx, wz = cz + lz;
        const ox = Math.max(0, Math.abs(lx) - px), oz = Math.max(0, Math.abs(lz) - pz);
        let y = top;
        if (ox === 0 && oz === 0) y -= 0.32 * Math.cos(lx / px * Math.PI / 2) * Math.cos(lz / pz * Math.PI / 2);
        else y -= Math.min(1.5, Math.hypot(ox, oz) * 1.15) + Math.sin(i * 1.3) * 0.05;
        pp.setXYZ(i, wx, this.hf(wx, wz) + y, wz);
      }
      geo.computeVertexNormals();
      const net = new THREE.Mesh(geo, nm); net.castShadow = true; net.receiveShadow = true; scene.add(net);
      coverageAlpha(nm, 256, 0.3);
      for (const [x, z] of [[cx - px, cz - pz], [cx + px, cz - pz], [cx - px, cz + pz], [cx + px, cz + pz]]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, top + 0.05, 6), pbr('wood')); post.position.set(x, this.hf(x, z) + (top + 0.05) / 2, z); post.castShadow = true; scene.add(post); }
    }
    p.trenchWalls(L.trenches[0].pts, 2.0, 1.3); p.trenchWalls(L.trenches[1].pts, 2.0, 1.25);
    // duckboards along the trench floor: slatted walkway on two runners, following the floor
    { const wood = pbr('wood', { color: 0x7a6a56, key: 'duck' });
      for (const t of L.trenches) for (let i = 0; i < t.pts.length - 1; i++) {
        const [ax, az] = t.pts[i], [bx, bz] = t.pts[i + 1], len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bz - az, bx - ax);
        for (let u = 0.3; u < len - 0.2; u += 1.2) {
          const x = ax + Math.cos(ang) * (u + 0.5), z = az + Math.sin(ang) * (u + 0.5);
          const h0 = this.hf(x - Math.cos(ang) * 0.55, z - Math.sin(ang) * 0.55), h1 = this.hf(x + Math.cos(ang) * 0.55, z + Math.sin(ang) * 0.55);
          const grp = new THREE.Group(); grp.position.set(x, Math.min(this.hf(x, z), (h0 + h1) / 2) - 0.02, z); grp.rotation.order = 'YZX'; grp.rotation.y = -ang; grp.rotation.z = Math.atan2(h1 - h0, 1.1); scene.add(grp);   // laid along the floor slope, runners bedded in
          for (const sz of [-0.25, 0.25]) { const r = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.07), wood); r.position.set(0, 0.03, sz); grp.add(r); }
          for (let k = -0.48; k <= 0.49; k += 0.16) { const sl = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.7), wood); sl.position.set(k, 0.075, 0); sl.receiveShadow = true; grp.add(sl); }
        }
      } }
    // OP sign
    p.sign(70, -40.5, 'OP 백두-3', { bg: '#2f4a33', rotY: -Math.PI / 2, w: 1.6, h: 0.6, height: 1.0 });
  }

  // ---------------- civilian-control-line village ----------------
  buildVillage() {
    const p = this.game.props, scene = this.game.renderer.scene;
    const walls = [pbr('plaster', { color: 0xe0dccd, key: 'v1' }), pbr('brick', { color: 0xc8a898 }), pbr('plaster', { color: 0xc9d0c4, key: 'v2' })];
    const roofCols = [0x3a5068, 0x6a3a32, 0x3c5a48, 0x50545a];
    const houses = [
      { x: 62, z: 48, w: 9, d: 7, rotQ: 0, doors: [{ side: 's', at: 1.5, width: 1.2 }, { side: 'n', at: -2, width: 1.1 }], windows: [{ side: 's', at: -2.5, width: 1.6 }, { side: 'e', at: 0, width: 1.2 }] },
      { x: 74, z: 46, w: 7, d: 6, rotQ: 0, doors: [{ side: 's', at: 0, width: 1.2 }], windows: [{ side: 'w', at: 0, width: 1.2 }, { side: 'n', at: 1, width: 1.4 }] },
      { x: 96, z: 48, w: 10, d: 7, rotQ: 0, doors: [{ side: 'w', at: 1, width: 1.2 }, { side: 's', at: -3, width: 1.2 }], windows: [{ side: 's', at: 2, width: 1.8 }, { side: 'n', at: 0, width: 1.6 }] },
      { x: 60, z: 70, w: 8, d: 7, rotQ: 1, doors: [{ side: 's', at: 0, width: 1.2 }], windows: [{ side: 'e', at: 1.5, width: 1.4 }, { side: 'w', at: -1, width: 1.4 }] },
      { x: 99, z: 70, w: 9, d: 6, rotQ: 0, doors: [{ side: 'w', at: 0, width: 1.2 }], windows: [{ side: 'n', at: -2, width: 1.5 }, { side: 's', at: 2, width: 1.5 }] },
      { x: 104, z: 88, w: 8, d: 6, rotQ: 0, doors: [{ side: 'w', at: -1, width: 1.2 }], windows: [{ side: 'n', at: 1, width: 1.5 }] },
    ];
    this.houses = houses.map((h, i) => p.building({ roofSnow: true, ...h, h: 2.8, wall: walls[i % 3], roof: 'hip', roofColor: roofCols[i % 4], roofHeight: 1.5 + (i % 2) * 0.3 }));
    // village hall (2-storey look, flat roof) and shop with signage
    this.hall = p.building({ roofSnow: true, x: 80, z: 86, w: 14, d: 9, h: 3.6, wall: pbr('plaster', { color: 0xd6d2c2, key: 'hall' }), roof: 'flat', doors: [{ side: 'n', at: 0, width: 2 }, { side: 'w', at: 2, width: 1.2 }], windows: [{ side: 'n', at: -4.5, width: 2 }, { side: 'n', at: 4.5, width: 2 }, { side: 'e', at: 0, width: 1.6 }] });
    p.sign(80, 81.0, '대암리 마을회관', { bg: '#e8e4d8', fg: '#2a3a5a', rotY: Math.PI, w: 3.2, h: 0.7, height: 3.0 });
    this.shop = p.building({ roofSnow: true, x: 66, z: 90, w: 8, d: 6, h: 3, wall: pbr('plaster', { color: 0xe6e2d2, key: 'shop' }), roof: 'flat', doors: [{ side: 'n', at: 0, width: 1.8 }], windows: [{ side: 'n', at: -2.6, width: 1.8 }, { side: 'n', at: 2.6, width: 1.8 }] });
    p.sign(66, 86.8, '대암상회', { sub: '식품 · 잡화 · 농자재', bg: '#1d4f8a', rotY: Math.PI, w: 3, h: 0.8, height: 3.2 });
    // low stone/block yard walls (cover)
    const blk = pbr('concrete', { color: 0xb0aca0, key: 'blk' });
    const wall = (x, z, len, rot) => { const sx = rot ? 0.3 : len, sz = rot ? len : 0.3; p.box(V(sx, 1.15, sz), V(x, this.hf(x, z) + 0.57, z), blk, { surface: 'concrete' }); };
    wall(62, 54, 9, 0); wall(57, 50, 6, 1); wall(74, 51, 6, 0); wall(96, 54, 8, 0); wall(101.5, 51, 5, 1);
    wall(66, 70, 6, 1); wall(93, 70, 5, 1); wall(99, 75, 8, 0); wall(86, 58, 4, 0); wall(76, 66, 4, 1);
    wall(104, 83, 7, 0);
    // vinyl greenhouses
    const gm = new THREE.MeshStandardMaterial({ color: 0xc4ccce, transparent: true, opacity: 0.55, roughness: 0.6, side: THREE.DoubleSide, depthWrite: false });   // milky, weathered vinyl
    for (const [x, z] of [[118, 54], [118, 62], [118, 70]]) {
      const geo = new THREE.CylinderGeometry(2.4, 2.4, 16, 14, 1, true, 0, Math.PI); geo.rotateX(Math.PI / 2); geo.rotateZ(Math.PI / 2); geo.rotateY(Math.PI / 2);
      const gh = new THREE.Mesh(geo, gm); gh.position.set(x, this.hf(x, z), z); scene.add(gh);
      // end walls (vinyl over a half-disc frame, a door frame in one) and snow lying along the crown
      for (const e of [-8, 8]) { const cap = new THREE.Mesh(new THREE.CircleGeometry(2.4, 14, 0, Math.PI), gm); cap.position.set(x + e, this.hf(x, z), z); cap.rotation.y = Math.PI / 2; scene.add(cap);
        for (const s2 of [-0.5, 0.5]) { const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.9, 0.05), pbr('metal')); jamb.position.set(x + e, this.hf(x, z) + 0.95, z + s2); scene.add(jamb); } }
      const sg = new THREE.CylinderGeometry(2.43, 2.43, 15.6, 14, 1, true, Math.PI / 2 - 0.55, 1.1); sg.rotateZ(Math.PI / 2);
      const snowTop = new THREE.Mesh(sg, pbr('snowground', { repeat: [1, 1], color: 0xc4c9d2 })); snowTop.material.side = THREE.DoubleSide; snowTop.position.set(x, this.hf(x, z), z); scene.add(snowTop);
      for (let k = -7; k <= 7; k += 3.5) { const arc = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.025, 3, 14, Math.PI), pbr('metal')); arc.position.set(x + k, this.hf(x, z), z); arc.rotation.y = Math.PI / 2; scene.add(arc); }
      this.game.world.addBoxCentered(V(x, this.hf(x, z) + 1.2, z), V(16, 2.4, 4.6), { surface: 'metal', cover: false });
    }
    // utility poles + wires along the road
    const poles = [[70, 30], [76, 52], [84, 74], [92, 98], [99, 112]].map(([x, z]) => p.utilityPole(x + 4, z));
    for (let i = 0; i < poles.length - 1; i++) { p.wire(poles[i], poles[i + 1]); p.wire(poles[i].clone().add(V(0.7, 0, 0)), poles[i + 1].clone().add(V(0.7, 0, 0))); }
    // abandoned civilian 1-ton truck and props
    const civ = buildTruck({ model: false }); civ.remove(civ.userData.cargoLamp); civ.scale.set(0.7, 0.7, 0.7); civ.position.set(88, this.hf(88, 60), 60); civ.rotation.y = 0.4; scene.add(civ);
    civ.traverse((o) => { if (o.isMesh && o.material?.color && o.material.map) { o.material = o.material.clone(); o.material.color.setHex(0x5a7aa8); } });
    this.game.world.addBoxCentered(V(88, this.hf(88, 60) + 1, 60), V(2.2, 2, 4.4), { surface: 'metal' });
    for (const [x, z] of [[70, 58], [71, 58.8], [92, 82]]) p.barrel(x, z, { color: 0x2f5a8a });
    p.crate(58, 60); p.crate(103, 62); p.crate(83, 76); p.crate(84.2, 76.3, 0.8);
    const lib = this.game.propLib;
    if (lib) {
      for (const [x, z] of [[67.5, 51.2], [101.5, 67], [94, 51.5], [63.5, 73.5]]) lib.place('propane_tank', x, z, { yawJitter: 2 });
      lib.place('utility_box_02', 77.5, 81, { rotQ: 2, surface: 'metal' }); lib.place('utility_box_01', 71, 58.6, { rotQ: 0 });
      for (const [x, z] of [[73, 92.5], [86.5, 92], [92.5, 59.5]]) lib.place('metal_trash_can', x, z, { scale: 0.55, yawJitter: 0.4 });
      lib.place('plastic_jerrycan', 89.6, 57.8, { yawJitter: 2, collide: false }); lib.place('plastic_jerrycan', 102.5, 73.5, { yawJitter: 2, collide: false });
    }
    // jangdokdae: onggi jars of mixed sizes on a raised stone platform, lidded, snow on the lids
    { const px = 57.2, pz = 74.4, py = Math.max(this.hf(px - 1.7, pz - 1), this.hf(px + 1.7, pz + 1), this.hf(px, pz)) + 0.12;
      const plat = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.42, 2.0), pbr('concrete', { color: 0x9c968a, key: 'jangdok' })); plat.position.set(px, py - 0.09, pz); plat.castShadow = plat.receiveShadow = true; scene.add(plat);
      const clay = new THREE.MeshStandardMaterial({ color: 0x4a2a1c, roughness: 0.35, metalness: 0.05 });
      const prof = [[0.0, 0], [0.17, 0], [0.22, 0.04], [0.34, 0.25], [0.4, 0.45], [0.38, 0.6], [0.3, 0.72], [0.2, 0.78], [0.19, 0.82], [0.0, 0.82]].map(([x, y]) => new THREE.Vector2(x, y));
      const jarGeo = new THREE.LatheGeometry(prof, 20);
      const lidGeo = new THREE.LatheGeometry([[0, 0.08], [0.12, 0.07], [0.24, 0.02], [0.25, 0], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 20);
      const snowGeo = new THREE.SphereGeometry(0.2, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2); snowGeo.scale(1, 0.25, 1);
      const snowM = pbr('snowground', { repeat: [1, 1], color: 0xc4c9d2 });
      const jars = [[-1.2, -0.45, 1.15], [-0.35, -0.5, 1.0], [0.5, -0.45, 1.2], [1.3, -0.5, 0.9], [-0.8, 0.45, 0.75], [0.05, 0.45, 0.85], [0.85, 0.5, 0.7], [1.45, 0.4, 0.6]];
      for (const [ox, oz, k] of jars) {
        const x = px + ox, z = pz + oz;
        const j = new THREE.Mesh(jarGeo, clay); j.scale.setScalar(k); j.position.set(x, py + 0.12, z); j.castShadow = j.receiveShadow = true; scene.add(j);
        const lid = new THREE.Mesh(lidGeo, clay); lid.scale.setScalar(k); lid.position.set(x, py + 0.12 + 0.82 * k, z); scene.add(lid);
        const sn = new THREE.Mesh(snowGeo, snowM); sn.scale.setScalar(k); sn.position.set(x, py + 0.12 + 0.88 * k, z); scene.add(sn);
      }
      this.game.world.addBoxCentered(V(px, py + 0.35, pz), V(3.6, 1.0, 2.0), { surface: 'concrete' }); }
  }

  buildRally() {
    const p = this.game.props;
    p.sandbagWall(94, 112, 4, 3); p.sandbagWall(106, 112, 4, 3); p.jerseyBarrier(100, 108, 0);
    p.sign(108, 122, '집결지 B', { sub: 'RALLY POINT BRAVO', bg: '#2f4a33', rotY: -Math.PI / 2 });
    p.crate(92, 120); p.ammoBox(92.6, 121.2);
    this.game.propLib?.place('medical_box', 93.2, 118.6, { collide: false }); p.crate(108, 116); this.game.propLib?.place('metal_jerrycan_green', 107.2, 117.4, { yawJitter: 1, collide: false });
    this.ammoCrateRally = V(92, this.hf(92, 120) + 0.9, 120);
  }

  buildNature() {
    const p = this.game.props, L = LAYOUT;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const nearRoad = (x, z) => L.roads.some((r) => r.pts.some(([px, pz], i) => { const q = r.pts[i + 1]; if (!q) return false; const dx = q[0] - px, dz = q[1] - pz; const t = Math.max(0, Math.min(1, ((x - px) * dx + (z - pz) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - px - dx * t, z - pz - dz * t) < r.w / 2 + 3; }));
    const blocked = (x, z) => nearRoad(x, z) || L.flats.some((f) => Math.hypot(x - f.x, z - f.z) < f.r + 2) || Math.abs(z - L.fenceZ) < 9 || Math.hypot(x - 76, z + 38) < 22;
    const pines = [];
    // DMZ forest (north of fence) — no collision needed beyond fence but keep for AI cover
    for (let i = 0; i < 220; i++) { const x = rnd(-195, 195), z = rnd(-170, -70); if (!blocked(x, z)) pines.push({ x, z, s: rnd(0.9, 1.6), collide: z > -95 }); }
    // the DMZ ridges are forested to the crest: clustered stands (not an even scatter) so the slopes don't read as bare snow
    for (let c = 0; c < 26; c++) { const cx = rnd(-200, 200), cz = rnd(-205, -110), n = 8 + Math.floor(rnd(0, 10)); for (let i = 0; i < n; i++) { const x = cx + rnd(-14, 14), z = cz + rnd(-10, 10); if (z > -100 || Math.abs(x) > 228 || z < -208) continue; pines.push({ x, z, s: rnd(1.0, 1.7), collide: false }); } }
    // south woods
    for (let i = 0; i < 260; i++) { const x = rnd(-195, 195), z = rnd(-40, 225); if (!blocked(x, z) && !(x > 45 && x < 125 && z > 25 && z < 105)) pines.push({ x, z, s: rnd(0.8, 1.4) }); }
    p.pineForest(pines, { snow: true });
    p.bareTrees([[50, 40], [108, 40], [112, 96], [55, 94], [70, 102], [-30, -20], [30, -38], [92, 30]].map(([x, z]) => ({ x, z, s: rnd(0.8, 1.2) })));
    const rocks = []; for (let i = 0; i < 90; i++) { const x = rnd(-180, 180), z = rnd(-60, 220); if (!blocked(x, z)) rocks.push({ x, z, r: rnd(0.4, 1.3) }); }
    rocks.push({ x: 66, z: -30, r: 1.2 }, { x: 90.5, z: -26.5, r: 1.0 }, { x: 64, z: -22, r: 1.4 }, { x: 86, z: 20, r: 1.2 }, { x: 70, z: 18, r: 1.1 }, { x: 95, z: 10, r: 1.3 });
    p.rocks(rocks);
    p.grassTufts(Math.floor(2600 * ({ low: 0.3, medium: 0.6, high: 1 }[settings.data.graphics.effects] ?? 1)), { minX: -150, maxX: 150, minZ: -55, maxZ: 200, clustered: true, reject: (x, z) => nearRoad(x, z) || LAYOUT.flats.some((f) => Math.hypot(x - f.x, z - f.z) < f.r * 0.8) }, this.hf);
  }

  // ---------------- dynamic level state ----------------
  blackout() {
    for (const l of this.lampLights) { if (l.light) l.light.intensity = 0; l.glow.material.color.setHex(0x151515); }
    for (const u of this.interiorLights) { if (u.setPower) u.setPower(false); else { if (u.light) u.light.intensity = 0; if (u.bulb) u.bulb.material.color.setHex(0x222222); } }
    for (const t of this.towers) if (t.spot) { t.spot.intensity = 0; t.spot.userData.state.on = false; t.spot.userData.state.beam.visible = false; }
    this.scene().traverse((o) => { if (o.isMesh && o.material?.emissive && o.material.emissiveIntensity > 0 && o.material.transparent && o.material.opacity < 0.9) { o.material.emissiveIntensity = 0; o.material.color.setHex(0x1c2730); } });
  }
  scene() { return this.game.renderer.scene; }
  // Set piece: a shell hit topples a watchtower (falls away from `fromDir`)
  collapseTower(i, fromPos = null) {
    const t = this.towers[i]; if (!t || t.collapsed) return; t.collapsed = true;
    const g = this.game, base = t.base;
    for (const c of t.colliders) g.world.removeCollider(c);
    if (t.spot) { t.spot.intensity = 0; const st = t.spot.userData.state; st.on = false; st.beam.visible = false; }
    g.combat.explode(base.clone().add(V(0, 0.3, 0)), { radius: 5, damage: 80, scale: 1.3, playerSafe: g.player.position.distanceTo(base) > 12, snow: true });
    // pivot about the base edge on the far side
    const away = fromPos ? base.clone().sub(fromPos).setY(0).normalize() : V(0, 0, -1);
    const pivot = new THREE.Group(); pivot.position.copy(base).addScaledVector(away, 1.1); this.scene().add(pivot);
    this.scene().remove(t.grp); pivot.add(t.grp); t.grp.position.copy(base).sub(pivot.position);
    const axis = V(away.z, 0, -away.x); let a = 0, w = 0.05; const q0 = pivot.quaternion.clone();
    const landed = () => {
      const tip = base.clone().addScaledVector(away, 6.5);
      g.effects.explosion(V(tip.x, this.hf(tip.x, tip.z), tip.z), 0.9, { snow: true }); g.audio.explosion(tip, 0.8); g.player.addShake(0.3);
      { const W = wreck(g); W.chunks(V(tip.x, this.hf(tip.x, tip.z) + 0.6, tip.z), { count: 18, size: 0.3, speed: 5, up: 5, mat: 'metal' }); W.dustPuff(V(tip.x, this.hf(tip.x, tip.z) + 0.3, tip.z), 2.5); W.char(t.grp, 0.5); }
      g.world.addBoxCentered(base.clone().addScaledVector(away, 4).setY(this.hf(base.x, base.z) + 0.8), V(2.6, 1.6, 2.6), { surface: 'metal', cover: true });
    };
    g.mission.every((dt) => {
      w += dt * 2.6; a = Math.min(Math.PI / 2 - 0.05, a + w * dt);
      pivot.quaternion.copy(q0).multiply(new THREE.Quaternion().setFromAxisAngle(axis, a));
      if (a >= Math.PI / 2 - 0.05) { landed(); return false; }
    });
    g.audio.click(0.4, 600, 0.4); // metal groan
  }
  startWar() { this.war = true; this.flashT = 1; }
  update(dt, t) {
    const g = this.game;
    this.sky.update(dt, g.renderer.camera);
    this.weather.update(dt, g.renderer.camera.position);
    // dawn progression
    const d = this.dawn;
    this.sky.uniforms.horizon.value.setRGB(0.145 + d * 0.25, 0.176 + d * 0.2, 0.227 + d * 0.18);
    this.sky.uniforms.zenith.value.setRGB(0.02 + d * 0.12, 0.035 + d * 0.15, 0.07 + d * 0.22);
    this.sky.uniforms.stars.value = 0.75 * (1 - d);
    this.hemi.intensity = 0.8 + d * 0.6; g.effects.setSmokeLight(0.32 + d * 0.9); g.renderer.scene.fog.color.setRGB(0.086 + d * 0.2, 0.11 + d * 0.2, 0.145 + d * 0.22);
    // war: horizon flashes + distant artillery audio
    if (this.war) {
      this.flashT -= dt;
      if (this.flashT <= 0) {
        this.flashT = 0.4 + Math.random() * 2.2;
        this.horizonLight.position.set((Math.random() - 0.5) * 500, 30 + Math.random() * 30, -230 - Math.random() * 120);
        this.horizonLight.intensity = 1500 + Math.random() * 4000; this.sky.uniforms.glow.value = 2 + Math.random() * 2;
        this.sky.uniforms.glowDir.value.set(this.horizonLight.position.x / 300, 0, -1);
        if (Math.random() < 0.8) setTimeout(() => g.audio.distantArtillery(), 600 + Math.random() * 1500);
      }
      this.horizonLight.intensity *= Math.exp(-dt * 7);
      this.sky.uniforms.glow.value += (0.7 - this.sky.uniforms.glow.value) * dt * 1.5;
    }
  }
}

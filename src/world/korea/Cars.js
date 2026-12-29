// Korean street cars, procedural and generic (no real make is copied): sedan, hatchback, compact,
// SUV, minivan, 1-ton cab-over truck, taxi. Each type has its own side profile — lower body, glass
// house with A/B/C pillars and roof, wheel arches, lights, grille, bumpers, mirrors, plates. The
// geometry is built once per type and merged per material; cars only differ in materials and state
// (clean, dusty, damaged with broken glass and a flat, burnt-out).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// side profiles: x runs rear (-) to front (+); lower = body below the glass, cabin = glass house quad
// [rear-base, front-base, front-top, rear-top]; axles = wheel x; r = wheel radius
export const TYPES = {
  sedan: { L: 4.85, W: 1.85, r: 0.33, axles: [-1.42, 1.43],
    lower: [[-2.42, 0.3], [2.4, 0.3], [2.46, 0.5], [2.42, 0.74], [2.0, 0.84], [0.95, 0.93], [-1.4, 0.96], [-2.28, 0.93], [-2.45, 0.72]],
    cabin: [[-1.55, 0.94], [0.95, 0.91], [0.0, 1.44], [-0.95, 1.44]] },
  hatch: { L: 4.3, W: 1.8, r: 0.32, axles: [-1.3, 1.32],
    lower: [[-2.12, 0.3], [2.1, 0.3], [2.17, 0.5], [2.12, 0.74], [1.7, 0.84], [0.75, 0.92], [-1.95, 0.97], [-2.15, 0.75]],
    cabin: [[-2.0, 0.95], [0.75, 0.9], [-0.15, 1.46], [-1.82, 1.44]] },
  compact: { L: 3.6, W: 1.6, r: 0.29, axles: [-1.15, 1.2],
    lower: [[-1.78, 0.28], [1.78, 0.28], [1.83, 0.48], [1.79, 0.72], [1.05, 0.86], [-1.7, 0.92], [-1.83, 0.7]],
    cabin: [[-1.72, 0.9], [1.05, 0.86], [0.4, 1.52], [-1.63, 1.52]] },
  suv: { L: 4.7, W: 1.9, r: 0.38, axles: [-1.38, 1.4], ride: 0.08,
    lower: [[-2.33, 0.4], [2.33, 0.4], [2.38, 0.65], [2.32, 0.95], [1.9, 1.03], [1.15, 1.06], [-2.2, 1.1], [-2.37, 0.88]],
    cabin: [[-2.22, 1.09], [1.15, 1.05], [0.3, 1.7], [-2.05, 1.7]] },
  van: { L: 5.1, W: 1.99, r: 0.36, axles: [-1.55, 1.55],
    lower: [[-2.53, 0.34], [2.53, 0.34], [2.58, 0.6], [2.52, 0.86], [2.1, 0.96], [1.6, 1.0], [-2.4, 1.05], [-2.56, 0.8]],
    cabin: [[-2.45, 1.03], [1.6, 1.0], [0.72, 1.77], [-2.35, 1.77]] },
  truck: { L: 5.1, W: 1.74, r: 0.33, axles: [-1.25, 1.62], cab: true,
    lower: [[0.95, 0.45], [2.52, 0.45], [2.58, 0.72], [2.55, 1.12], [0.95, 1.15]],
    cabin: [[1.0, 1.14], [2.5, 1.14], [2.32, 1.98], [1.02, 1.98]] },
};
TYPES.taxi = { ...TYPES.sedan, taxi: true };

// ------------------------------------------------------------------ shared materials
const M = {};
function mats() {
  if (M.glass) return M;
  M.glass = new THREE.MeshStandardMaterial({ color: 0x1a2228, roughness: 0.05, metalness: 0.6, envMapIntensity: 1.3 });
  M.broken = new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 1 });
  M.black = new THREE.MeshStandardMaterial({ color: 0x141516, roughness: 0.85 });
  M.trim = new THREE.MeshStandardMaterial({ color: 0x232527, roughness: 0.5, metalness: 0.3 });
  M.tyre = new THREE.MeshStandardMaterial({ color: 0x1e1e20, roughness: 0.88 });
  M.rim = new THREE.MeshStandardMaterial({ color: 0x8e9296, roughness: 0.4, metalness: 0.85 });
  M.head = new THREE.MeshStandardMaterial({ color: 0xe8eef0, roughness: 0.1, metalness: 0.5, emissive: 0x111111 });
  M.tail = new THREE.MeshStandardMaterial({ color: 0x8a0c0c, roughness: 0.25, emissive: 0x200000 });
  M.amber = new THREE.MeshStandardMaterial({ color: 0xd88a10, roughness: 0.3 });
  M.burnt = grime(new THREE.MeshStandardMaterial({ color: 0x1c1a18, roughness: 1, metalness: 0.2 }), 1.2, 0x5a3420);
  M.burntRim = new THREE.MeshStandardMaterial({ color: 0x3a2a20, roughness: 1 });
  M.plate = new THREE.MeshStandardMaterial({ map: plateTex(), roughness: 0.5 });
  M.bed = new THREE.MeshStandardMaterial({ color: 0x9aa0a4, roughness: 0.6, metalness: 0.5 });
  M.taxiSign = new THREE.MeshStandardMaterial({ map: taxiTex(), roughness: 0.4, emissive: 0x222222 });
  return M;
}
// car paint: clear-coated metallic base; road grime builds up low on the body and dust settles on the
// up-facing panels (object-space height / normal + value noise, so no UVs are needed and instances share it)
function grime(mat, amount, tint = 0x6b6357) {
  mat.userData.dust = { value: amount }; mat.userData.dustCol = { value: new THREE.Color(tint) };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uDust = mat.userData.dust; sh.uniforms.uDustCol = mat.userData.dustCol;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying float vNU;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vNU = normal.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uDust; uniform vec3 uDustCol; varying vec3 vOP; varying float vNU;
float hsh(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnz(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hsh(i), hsh(i + vec3(1,0,0)), f.x), mix(hsh(i + vec3(0,1,0)), hsh(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hsh(i + vec3(0,0,1)), hsh(i + vec3(1,0,1)), f.x), mix(hsh(i + vec3(0,1,1)), hsh(i + vec3(1,1,1)), f.x), f.y), f.z); }
float dustAmt;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ float n = vnz(vOP * 1.7) * 0.65 + vnz(vOP * 6.0) * 0.35;
  float low = smoothstep(0.78, 0.3, vOP.y) * (0.55 + 0.45 * n);
  float up = smoothstep(0.55, 0.95, vNU) * (0.4 + 0.6 * n) * 0.28;
  float streak = smoothstep(0.62, 0.9, vnz(vec3(vOP.x * 9.0, vOP.y * 1.2, vOP.z * 9.0))) * smoothstep(1.0, 0.5, vOP.y) * 0.35;
  dustAmt = clamp((low + up + streak) * uDust, 0.0, 0.85);
  diffuseColor.rgb = mix(diffuseColor.rgb, uDustCol * (0.85 + 0.3 * n), dustAmt); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.92, dustAmt);')
      .replace('#include <clearcoat_fragment_maps>', '#include <clearcoat_fragment_maps>\nmaterial.clearcoat *= 1.0 - dustAmt;');
  };
  mat.customProgramCacheKey = () => 'cargrime';
  return mat;
}
const paintCache = new Map();
function paint(color, dusty) {
  const k = `${color}|${dusty}`; if (paintCache.has(k)) return paintCache.get(k);
  const m = grime(new THREE.MeshPhysicalMaterial({ color, metalness: 0.45, roughness: dusty ? 0.42 : 0.3, clearcoat: 1, clearcoatRoughness: dusty ? 0.18 : 0.05, envMapIntensity: 1 }), dusty ? 1 : 0.12);
  paintCache.set(k, m); return m;
}
export { grime as carGrime };
function plateTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 56; const g = c.getContext('2d');
  g.fillStyle = '#f2f2ee'; g.fillRect(0, 0, 256, 56); g.strokeStyle = '#222'; g.lineWidth = 3; g.strokeRect(2, 2, 252, 52);
  g.fillStyle = '#111'; g.font = 'bold 38px "WenQuanYi Zen Hei", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('12가 3456', 128, 30);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// French / EU plate: white with the blue band (EU stars ring, country letter F) and a regional blue strip, AB-123-CD
let euPlate = null;
function plateMatEU() {
  if (euPlate) return euPlate;
  const c = document.createElement('canvas'); c.width = 256; c.height = 56; const g = c.getContext('2d');
  g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, 256, 56); g.fillStyle = '#1f3f9a'; g.fillRect(0, 0, 26, 56); g.fillRect(230, 0, 26, 56);
  g.fillStyle = '#f2c400'; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.fillRect(13 + Math.cos(a) * 7 - 1, 17 + Math.sin(a) * 7 - 1, 2, 2); }
  g.fillStyle = '#ffffff'; g.font = 'bold 15px sans-serif'; g.textAlign = 'center'; g.fillText('F', 13, 46); g.font = 'bold 11px sans-serif'; g.fillText('75', 243, 46);
  g.strokeStyle = '#222'; g.lineWidth = 2; g.strokeRect(1, 1, 254, 54);
  g.fillStyle = '#111'; g.font = 'bold 34px sans-serif'; g.textBaseline = 'middle'; g.fillText('FV-318-LP', 128, 30);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; euPlate = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 }); return euPlate;
}
function taxiTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#f2f0e6'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#1d3f8a'; g.font = 'bold 40px "WenQuanYi Zen Hei", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('개인택시', 128, 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ------------------------------------------------------------------ geometry per type
const box = (sx, sy, sz, x, y, z) => new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z);
// extrude a side polygon across the width; geometry x = length, y = up, z = width
function extrude(pts, width, bevel = 0.04) {
  const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 1 });
  g.translate(0, 0, -(width - bevel * 2) / 2); return g;
}
// narrow the top of a geometry towards the centre line (tumblehome) above y0
function taper(g, y0, y1, k) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > y0) p.setZ(i, p.getZ(i) * (1 - k * Math.min(1, (y - y0) / (y1 - y0)))); } g.computeVertexNormals(); return g; }
// a thin bar between two (x, y) points on both sides at |z|
function bar(a, b, z, th = 0.07, w = 0.06) { const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy); const g = new THREE.BoxGeometry(len, th, w); g.rotateZ(Math.atan2(dy, dx)); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z); return g; }

// vertical extent of a side polygon at x ([yMin, yMax] or null) and its horizontal extent at y
function spanAtX(pts, x) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < pts.length; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
    if ((x0 - x) * (x1 - x) > 0 || x0 === x1) continue; const y = y0 + (y1 - y0) * (x - x0) / (x1 - x0); lo = Math.min(lo, y); hi = Math.max(hi, y); }
  return lo < hi ? [lo, hi] : null;
}
function spanAtY(pts, y) {
  const ys = pts.map((p) => p[1]); y = Math.min(Math.max(...ys) - 1e-3, Math.max(Math.min(...ys) + 1e-3, y));
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < pts.length; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
    if ((y0 - y) * (y1 - y) > 0 || y0 === y1) continue; const x = x0 + (x1 - x0) * (y - y0) / (y1 - y0); lo = Math.min(lo, x); hi = Math.max(hi, x); }
  return [lo, hi];
}
// cross-section: a superellipse |u|^n + |w|^n = 1, rounder over the shoulders (n 3.2) than at the sills (n 7)
const N_TOP = 3.2, N_BOT = 7;
const sideU = (v) => { const w = 2 * v - 1, n = w > 0 ? N_TOP : N_BOT; return Math.pow(Math.max(0, 1 - Math.pow(Math.abs(w), n)), 1 / n); };
// lower body as a loft of cross-sections along the length: smooth shading, rounded shoulders, sills tucked in,
// corners rounded in plan, and real wheel-arch openings (the section's floor follows the arch over each wheel)
function bodyLoft(T, W, ride) {
  const pts = T.lower, xs0 = pts.map((p) => p[0]), xmin = Math.min(...xs0) + 1e-4, xmax = Math.max(...xs0) - 1e-4;
  const Ra = T.r + 0.06, E = 0.55, xc = (xmin + xmax) / 2, half = (xmax - xmin) / 2;
  const hw = (x) => { const d = x - xc, s = Math.min(1, Math.max(0, (Math.abs(d) - (half - E)) / E)); return (T.cab && d < 0) ? W / 2 : W / 2 * (1 - 0.1 * s * s); };
  const range = (x) => { const r = spanAtX(pts, x); if (!r) return null; let [yb, yt] = r;
    for (const ax of T.axles) { const dx = x - ax; if (Math.abs(dx) < Ra) yb = Math.max(yb, T.r + ride + Math.sqrt(Ra * Ra - dx * dx)); }
    return [Math.min(yb, yt - 0.04), yt]; };
  const xs = []; for (let x = xmin; x < xmax; x += 0.045) xs.push(x); xs.push(xmax);
  for (const ax of T.axles) for (const e of [-Ra, Ra]) xs.push(ax + e - 0.004, ax + e + 0.004);
  xs.sort((a, b) => a - b);
  const R = 28, pos = [], idx = [];
  const ring = (u, w) => [u, w];
  const prof = []; for (let k = 0; k < R; k++) { const a = -Math.PI / 2 + k / R * Math.PI * 2, c = Math.cos(a), s2 = Math.sin(a), n = s2 > 0 ? N_TOP : N_BOT;
    prof.push(ring(Math.sign(c) * Math.pow(Math.abs(c), 2 / n), Math.sign(s2) * Math.pow(Math.abs(s2), 2 / n))); }
  let rows = 0;
  for (const x of xs) { const r = range(x); if (!r) continue; const [yb, yt] = r, h = hw(x);
    for (const [u, w] of prof) pos.push(x, yb + (w * 0.5 + 0.5) * (yt - yb), u * h); rows++; }
  for (let i = 0; i < rows - 1; i++) for (let k = 0; k < R; k++) { const a = i * R + k, b = i * R + (k + 1) % R, c = a + R, d = b + R; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals();
  // end caps (separate vertices: a crisp edge where the nose / tail face meets the sides)
  const caps = [];
  for (const [i0, sgn] of [[0, -1], [rows - 1, 1]]) { const cp = [], ci = []; const p = g.attributes.position;
    let cx = 0, cy = 0; for (let k = 0; k < R; k++) { cx += p.getX(i0 * R + k); cy += p.getY(i0 * R + k); } cp.push(cx / R, cy / R, 0);
    for (let k = 0; k < R; k++) cp.push(p.getX(i0 * R + k), p.getY(i0 * R + k), p.getZ(i0 * R + k));
    for (let k = 0; k < R; k++) { const a = 1 + k, b = 1 + (k + 1) % R; if (sgn > 0) ci.push(0, a, b); else ci.push(0, b, a); }
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); cg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(cp.length / 3 * 2), 2)); cg.setIndex(ci); cg.computeVertexNormals(); caps.push(cg); }
  const sideZ = (x, y) => { const r = range(x); if (!r) return W / 2; const v = Math.min(1, Math.max(0, (y - r[0]) / (r[1] - r[0]))); return hw(x) * sideU(v); };
  return { geos: [g, ...caps], hw, sideZ, range };
}

const geoCache = new Map();
function typeGeo(type) {
  if (geoCache.has(type)) return geoCache.get(type);
  const T = TYPES[type], W = T.W, ride = T.ride || 0;
  const G = { paint: [], glass: [], black: [], trim: [], head: [], tail: [], amber: [], plate: [], tyre: [], rim: [], bed: [], taxi: [] };
  const body = bodyLoft(T, W, ride); G.paint.push(...body.geos);
  const [c0, c1, c2, c3] = T.cabin, top = c2[1];
  // glass house: narrower than the body so it stands on the rounded shoulders; its base runs 10 cm down into the body
  const GH = W / 2 * 0.86, sink = 0.1;
  const gh = [[c0[0], c0[1] - sink], [c1[0], c1[1] - sink], c2, c3];
  G.glass.push(taper(extrude(gh, GH * 2, 0.03), c0[1], top, 0.14));
  const zs = (y) => (GH - 0.01) * (1 - 0.14 * Math.min(1, Math.max(0, (y - c0[1]) / (top - c0[1]))));
  // a thin strip laid on the curved body side from y0 to y1 at x (several short pieces, each on the surface)
  const onSide = (list, x, y0, y1, sgn, wx = 0.012, out = 0.004, n = 5) => { for (let i = 0; i < n; i++) { const a = y0 + (y1 - y0) * i / n, b = y0 + (y1 - y0) * (i + 1) / n, z = body.sideZ(x, (a + b) / 2);
    list.push(box(wx, b - a + 0.004, 0.012, x, (a + b) / 2, sgn * (z + out))); } };
  for (const sgn of [-1, 1]) {
    const zA = sgn * zs((c1[1] + c2[1]) / 2);
    G.paint.push(bar(c1, c2, zA, 0.08, 0.06), bar(c3, c0, sgn * zs((c0[1] + c3[1]) / 2), 0.12, 0.06));
    const bx = T.cab ? null : (c2[0] + c3[0]) / 2 + (type === 'van' || type === 'suv' ? 0.2 : 0);
    if (bx !== null) G.trim.push(box(0.09, top - c0[1], 0.05, bx, (top + c0[1]) / 2, sgn * zs((top + c0[1]) / 2)));
    if (type === 'van' || type === 'suv' || type === 'hatch') G.trim.push(box(0.08, top - c0[1] - 0.06, 0.05, (c3[0] + bx) / 2 - 0.1, (top + c0[1]) / 2, sgn * zs((top + c0[1]) / 2)));
    // window seal along the base of the glass
    G.black.push(bar([c0[0], c0[1] + 0.01], [c1[0], c1[1] + 0.01], sgn * (GH - 0.005), 0.025, 0.03));
    // sill: dark rocker strip on the tucked-in lower side between the arches
    { const x0 = T.axles[0] + T.r + 0.1, x1 = T.axles[1] - T.r - 0.1; for (let x = x0; x < x1 - 0.01; x += 0.3) { const xe = Math.min(x1, x + 0.3), xm = (x + xe) / 2, r = body.range(xm); if (!r) continue; const y = r[0] + 0.05;
      G.black.push(box(xe - x + 0.002, 0.08, 0.02, xm, y, sgn * (body.sideZ(xm, y) - 0.002))); } }
    // door shut lines and handles, on the body surface
    if (!T.cab) for (const x of [bx - 0.02, bx + (c1[0] - bx) * 0.98, (c0[0] + bx) / 2 - 0.25]) { const r = body.range(x); if (r) onSide(G.black, x, r[0] + 0.1, c0[1] - 0.06, sgn); }
    for (const x of T.cab ? [2.1] : [bx + 0.35, bx - 0.7]) { const y = c0[1] - 0.14; G.trim.push(box(0.16, 0.03, 0.025, x, y, sgn * (body.sideZ(x, y) + 0.01))); }
    // mirror on a stalk from the A-pillar base
    { const my = c1[1] + 0.1, mz = GH + 0.1; G.paint.push(box(0.12, 0.1, 0.14, c1[0] - 0.14, my, sgn * mz)); G.black.push(box(0.06, 0.04, 0.08, c1[0] - 0.12, my - 0.04, sgn * (GH + 0.02))); }
  }
  G.paint.push(bar(c2, c3, 0, 0.08, zs(top) * 2 + 0.02).translate(0, 0.01, 0));   // roof skin over the glass house's bevelled top
  // front / rear: valance, grille, lights, plates — each set onto the nose / tail surface at its height
  const front = (y) => spanAtY(T.lower, y)[1], rear = (y) => spanAtY(T.lower, y)[0];
  const fx = Math.max(...T.lower.map((p) => p[0])), rx = T.cab ? -T.L / 2 : Math.min(...T.lower.map((p) => p[0]));
  { const y = 0.38 + ride, x = front(y); G.black.push(box(0.1, 0.14, body.hw(x - 0.05) * 1.8, x - 0.03, y, 0)); }
  { const y = 0.6 + ride, x = front(y); G.black.push(box(0.04, 0.13, W * 0.42, x - 0.012, y, 0)); }   // grille
  for (const s of [-1, 1]) {
    const hy = (T.cab ? 0.82 : 0.68) + ride, hx = front(hy); G.head.push(box(0.06, 0.1, 0.32, hx - 0.022, hy, s * (body.hw(hx) * 0.92 - 0.2)));
    const ay = 0.5 + ride, axx = front(ay); G.amber.push(box(0.05, 0.05, 0.1, axx - 0.02, ay, s * (body.hw(axx) * 0.9 - 0.08)));
  }
  { const y = 0.47 + ride; G.plate.push(box(0.02, 0.11, 0.52, front(y) + 0.008, y, 0)); }
  if (!T.cab) {
    { const y = 0.4 + ride, x = rear(y); G.black.push(box(0.1, 0.14, body.hw(x + 0.05) * 1.8, x + 0.03, y, 0)); }
    for (const s of [-1, 1]) { const y = 0.78 + ride, x = rear(y); G.tail.push(box(0.06, 0.14, 0.4, x + 0.022, y, s * (body.hw(x) * 0.92 - 0.22))); }
    { const y = 0.6 + ride; G.plate.push(box(0.02, 0.11, 0.52, rear(y) - 0.008, y, 0)); }
  } else {
    // 1-ton truck: ladder frame, flat bed with drop sides, cab back wall
    G.black.push(box(3.4, 0.14, 0.9, -0.75, 0.6, 0));
    for (const s of [-1, 1]) G.black.push(box(3.4, 0.28, 0.1, -0.75, 0.805, s * 0.38));   // sub-frame sills carry the bed on the ladder frame
    G.black.push(box(0.14, 0.12, W - 0.2, -2.5, 0.8, 0), box(0.06, 0.14, 0.12, -2.56, 0.69, 0));   // rear under-run bar (lamps) + plate bracket
    G.bed.push(box(3.5, 0.08, W, -0.82, 0.98, 0));
    for (const s of [-1, 1]) G.bed.push(box(3.5, 0.38, 0.04, -0.82, 1.21, s * (W / 2 - 0.02)));
    G.bed.push(box(0.04, 0.38, W, -2.55, 1.21, 0), box(0.06, 1.1, W - 0.1, 0.9, 1.5, 0));
    for (const s of [-1, 1]) G.tail.push(box(0.05, 0.12, 0.2, -2.58, 0.82, s * (W / 2 - 0.2)));
    G.plate.push(box(0.02, 0.11, 0.52, -2.6, 0.62, 0));
  }
  // wheels: tyre + rim disc with a hub
  for (const ax of T.axles) for (const s of [-1, 1]) {
    const ty = new THREE.CylinderGeometry(T.r, T.r, 0.22, 20); ty.rotateX(Math.PI / 2); ty.translate(ax, T.r + ride, s * (W / 2 - 0.13)); G.tyre.push(ty);
    const rm = new THREE.CylinderGeometry(T.r * 0.62, T.r * 0.62, 0.24, 16); rm.rotateX(Math.PI / 2); rm.translate(ax, T.r + ride, s * (W / 2 - 0.13)); G.rim.push(rm);
  }
  if (T.taxi) G.taxi.push(box(0.26, 0.18, 0.6, (c2[0] + c3[0]) / 2, top + 0.11, 0));
  // merge each material group (convert to non-indexed so mixed geometry types merge)
  const out = {};
  for (const [k, list] of Object.entries(G)) if (list.length) out[k] = mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => { for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a); return g; }));
  geoCache.set(type, out); return out;
}

// colour mix of a Korean street: mostly white / silver / grey / black
const COLORS = [[0xe6e6e2, 30], [0xa9adb1, 18], [0x5c6064, 14], [0x15171a, 18], [0x1f2a44, 6], [0x6a1414, 4], [0xb8ab90, 4], [0x3e4a3e, 3], [0x7a8a9a, 3]];
export function carColor(rnd = Math.random) { let r = rnd() * 100; for (const [c, w] of COLORS) { r -= w; if (r <= 0) return c; } return COLORS[0][0]; }
const TYPE_MIX = [['sedan', 28], ['suv', 22], ['hatch', 10], ['compact', 12], ['van', 10], ['truck', 10], ['taxi', 8]];
export function carType(rnd = Math.random) { let r = rnd() * 100; for (const [t, w] of TYPE_MIX) { r -= w; if (r <= 0) return t; } return 'sedan'; }

// state: 'clean' | 'dusty' | 'damaged' | 'burnt'. Returns [{ geo, mat }] in car space (front = +x)
// plate: 'kr' (default) | 'eu'
export function carParts(type = 'sedan', { color = 0xa9adb1, state = 'dusty', plate = 'kr' } = {}) {
  const m = mats(), G = typeGeo(type);
  const burnt = state === 'burnt', broken = state === 'damaged' || burnt;
  const col = type === 'taxi' ? (color === 0xe6e6e2 ? color : 0xd8822a) : color;
  const pick = { paint: burnt ? m.burnt : paint(col, state !== 'clean'), glass: broken ? m.broken : m.glass, black: m.black, trim: burnt ? m.burnt : m.trim, head: burnt ? m.broken : m.head, tail: burnt ? m.broken : m.tail,
    amber: burnt ? m.broken : m.amber, plate: burnt ? m.burnt : plate === 'eu' ? plateMatEU() : m.plate, tyre: m.tyre, rim: burnt ? m.burntRim : m.rim, bed: burnt ? m.burnt : m.bed, taxi: m.taxiSign };
  return Object.entries(G).map(([k, geo]) => ({ k, geo, mat: pick[k] }));
}
export function buildCar(type = 'sedan', opts = {}) {
  const g = new THREE.Group(), T = TYPES[type];
  for (const { k, geo, mat } of carParts(type, opts)) { const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = k === 'paint' || k === 'glass' || k === 'bed'; mesh.receiveShadow = true; mesh.rotation.y = -Math.PI / 2; g.add(mesh); }
  g.userData.type = type; g.userData.size = V(T.W, 1.6, T.L);
  return g;
}
// static cars as instances. Per type the parts are merged into three geometries — paint (coloured per
// instance), fixed parts (tyres, trim, lights, plates: vertex colours) and glass (tinted per instance:
// dark, or black when broken) — so a whole street of cars costs three draw calls per type per cell.
const mergedCache = new Map();
export function mergedType(type) {
  if (mergedCache.has(type)) return mergedCache.get(type);
  const m = mats(), G = typeGeo(type), fixed = [], paintG = [], glassG = [];
  const fixedCol = { black: m.black.color, trim: m.trim.color, head: m.head.color, tail: m.tail.color, amber: m.amber.color, plate: new THREE.Color(0xe8e8e2), tyre: m.tyre.color, rim: m.rim.color, bed: m.bed.color, taxi: new THREE.Color(0xf0eee6) };
  for (const [k, geo] of Object.entries(G)) {
    const g = geo.clone(); g.rotateY(-Math.PI / 2);
    if (k === 'paint') paintG.push(g); else if (k === 'glass') glassG.push(g);
    else { const c = fixedCol[k] || new THREE.Color(0x222222), n = g.attributes.position.count, arr = new Float32Array(n * 3); for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); fixed.push(g); }
  }
  const out = { paint: mergeGeometries(paintG), glass: mergeGeometries(glassG), fixed: mergeGeometries(fixed) }; mergedCache.set(type, out); return out;
}
const batchMats = {};
export class CarBatch {
  constructor(scene) { this.scene = scene; this.list = []; }
  add(type, opts, x, y, z, rotY, owner) {
    const state = opts.state || 'dusty', burnt = state === 'burnt', broken = burnt || state === 'damaged';
    const col = type === 'taxi' ? (opts.color === 0xe6e6e2 ? opts.color : 0xd8822a) : opts.color;
    this.list.push({ type, owner, mtx: new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), rotY), V(1, 1, 1)),
      paint: new THREE.Color(burnt ? 0x2a2420 : col).multiplyScalar(state === 'clean' ? 1 : 0.88), glass: new THREE.Color(broken ? 0x050607 : 0x1a2228) });
  }
  build(removed = new Set()) {
    batchMats.paint ||= grime(new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.45, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.15, envMapIntensity: 0.9 }), 0.7);
    batchMats.glass ||= new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.6, roughness: 0.06, envMapIntensity: 1.3 });
    batchMats.fixed ||= new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.3, roughness: 0.6 });
    const groups = new Map(), p = new THREE.Vector3();
    for (const e of this.list) { if (removed.has(e.owner)) continue; p.setFromMatrixPosition(e.mtx); const key = `${e.type}|${Math.floor(p.x / 120)},${Math.floor(p.z / 120)}`; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(e); }
    for (const [key, l] of groups) {
      const [type, cell] = key.split('|'), G = mergedType(type);
      for (const part of ['paint', 'glass', 'fixed']) {
        const im = new THREE.InstancedMesh(G[part], batchMats[part], l.length);
        l.forEach((e, i) => { im.setMatrixAt(i, e.mtx); if (part !== 'fixed') im.setColorAt(i, e[part]); });
        im.castShadow = part === 'paint'; im.receiveShadow = true; im.computeBoundingSphere(); im.userData.cell = cell; im.userData.cellSize = 120; im.userData.lodNear = true; this.scene.add(im);
      }
    }
  }
}

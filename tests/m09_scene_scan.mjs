// Usage: run 'npx vite preview --port 4199' on a fresh build, then: node tests/m09_scene_scan.mjs   (START=<checkpoint>, PORT)
// Load M09 and scan the scene for floating objects and coplanar overlapping faces (z-fighting).
// For each area (mtn, mine): every visible static mesh is split into connected pieces; a piece floats when its bottom
// is above the terrain and no other surface is under it and it touches nothing. Coplanar triangles (same plane within
// TOL, same facing or double-sided) that overlap in area are reported as z-fight pairs.
import { createRequire } from 'node:module'; import { execSync } from 'node:child_process'; import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require(execSync('npm root -g').toString().trim() + '/playwright'); }
const OUT = new URL('./output/', import.meta.url).pathname;
const START = process.env.START || 'road';
const browser = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } }); const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.addInitScript(([start]) => { if (sessionStorage.getItem('init')) return; sessionStorage.setItem('init', 1); localStorage.clear();
  localStorage.setItem('fie.settings.v1', JSON.stringify({ graphics: { preset: 'low', shadows: 'off', renderScale: 0.5 } }));
  localStorage.setItem('fie.save.v1', JSON.stringify({ version: 1, unlocked: ['m01','m02','m03','m04','m05','m06','m07','m08','m09'], completed: {}, checkpoint: { missionId: 'm09', checkpointId: start, savedAt: Date.now() }, lastMission: 'm09', storyFlags: { m09_side: 'verify' } })); }, [START]);
await page.goto(`http://localhost:${process.env.PORT || 4199}/?nolock&autostart`); await page.waitForSelector('#menu', { timeout: 120000 });
await page.click('#menu [data-a=continue]'); await page.waitForSelector('#briefing .deploy .btn.primary:not([disabled])', { timeout: 300000 }); await page.click('#briefing .deploy .btn.primary');
for (let i = 0; i < 400; i++) { if (await page.evaluate(() => window.__game?.state === 'playing')) break; await page.waitForTimeout(1000); }
await page.evaluate(() => { window.__game.player.godMode = true; window.__game.timeScale = 0; });
const res = await page.evaluate((area) => {
  const g = window.__game, lv = g.level, scene = g.renderer.scene, H = g.world.heightAt ? (x, z) => g.world.heightAt(x, z) : lv.hf;
  const out = {};
  for (const AREA of ['mtn', 'mine']) {
    lv.setArea(AREA); scene.updateMatrixWorld(true);
    const skip = new Set(); for (const a of g.director.agents) { const r = a.actor?.root || a.root; if (r) skip.add(r); }
    const meshes = [];
    scene.traverseVisible((o) => { if (!o.isMesh || o.isSkinnedMesh) return; let p = o; while (p) { if (skip.has(p) || p.userData?.hidden) return; p = p.parent; } if (!o.geometry?.attributes?.position) return; const m = Array.isArray(o.material) ? o.material[0] : o.material; if (m && m.transparent && m.opacity < 0.4) return; meshes.push(o); });
    const name = (o) => { let n = o.name || ''; let p = o.parent; while (!n && p && p !== scene) { n = p.name; p = p.parent; } const m = Array.isArray(o.material) ? o.material[0] : o.material; return (n || o.geometry.type) + '|' + (m?.color ? '#' + m.color.getHexString() : '') + (m?.map?.image?.width ? ' tex' : ''); };
    const comps = []; const tris = []; // tris: [ax,ay,az,bx,by,bz,cx,cy,cz, compIndex, meshIndex]
    const e = new Float32Array(16);
    const xf = (el, x, y, z, o) => { o[0] = el[0] * x + el[4] * y + el[8] * z + el[12]; o[1] = el[1] * x + el[5] * y + el[9] * z + el[13]; o[2] = el[2] * x + el[6] * y + el[10] * z + el[14]; };
    const mul = (a, b) => { const r = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; r[i * 4 + j] = s; } return r; };
    meshes.forEach((o, mi) => {
      const pos = o.geometry.attributes.position, idx = o.geometry.index; const nm = name(o);
      const mat = Array.isArray(o.material) ? o.material[0] : o.material; const dbl = mat?.side === 2;
      if (o.isInstancedMesh) {
        o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox; const im = o.instanceMatrix.array;
        for (let i = 0; i < o.count; i++) { const M = mul(o.matrixWorld.elements, im.subarray(i * 16, i * 16 + 16)); const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; const v = [0, 0, 0]; for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) { xf(M, x, y, z, v); for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], v[k]); mx[k] = Math.max(mx[k], v[k]); } } comps.push({ mn, mx, nm: nm + ' inst' + i, mi, inst: true }); }
        return;
      }
      const el = o.matrixWorld.elements; const n = pos.count; const W = new Float32Array(n * 3); const v = [0, 0, 0];
      for (let i = 0; i < n; i++) { xf(el, pos.getX(i), pos.getY(i), pos.getZ(i), v); W[i * 3] = v[0]; W[i * 3 + 1] = v[1]; W[i * 3 + 2] = v[2]; }
      const triCount = idx ? idx.count / 3 : n / 3; const ix = (t, k) => (idx ? idx.getX(t * 3 + k) : t * 3 + k);
      // span
      let mnA = [1e9, 1e9, 1e9], mxA = [-1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { mnA[k] = Math.min(mnA[k], W[i * 3 + k]); mxA[k] = Math.max(mxA[k], W[i * 3 + k]); }
      const big = n > 15000 && (mxA[0] - mnA[0] > 100 || mxA[2] - mnA[2] > 100);
      if (big) { // terrain-like: only flat triangles join the z-fight set; no components
        for (let t = 0; t < triCount; t++) { const a = ix(t, 0), b = ix(t, 1), c = ix(t, 2); tris.push([W[a * 3], W[a * 3 + 1], W[a * 3 + 2], W[b * 3], W[b * 3 + 1], W[b * 3 + 2], W[c * 3], W[c * 3 + 1], W[c * 3 + 2], -1, mi, dbl]); }
        return;
      }
      // union-find over vertices sharing a position (merged geometry → separate pieces)
      const par = new Int32Array(n); for (let i = 0; i < n; i++) par[i] = i; const f = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; }; const u = (a, b) => { a = f(a); b = f(b); if (a !== b) par[a] = b; };
      const key = new Map(); for (let i = 0; i < n; i++) { const k = Math.round(W[i * 3] * 200) + ',' + Math.round(W[i * 3 + 1] * 200) + ',' + Math.round(W[i * 3 + 2] * 200); const j = key.get(k); if (j === undefined) key.set(k, i); else u(i, j); }
      for (let t = 0; t < triCount; t++) { const a = ix(t, 0), b = ix(t, 1), c = ix(t, 2); u(a, b); u(b, c); }
      const cmap = new Map();
      for (let i = 0; i < n; i++) { const r = f(i); let ci = cmap.get(r); if (ci === undefined) { ci = comps.length; cmap.set(r, ci); comps.push({ mn: [1e9, 1e9, 1e9], mx: [-1e9, -1e9, -1e9], nm, mi }); } const C = comps[ci]; for (let k = 0; k < 3; k++) { C.mn[k] = Math.min(C.mn[k], W[i * 3 + k]); C.mx[k] = Math.max(C.mx[k], W[i * 3 + k]); } }
      for (let t = 0; t < triCount; t++) { const a = ix(t, 0), b = ix(t, 1), c = ix(t, 2); tris.push([W[a * 3], W[a * 3 + 1], W[a * 3 + 2], W[b * 3], W[b * 3 + 1], W[b * 3 + 2], W[c * 3], W[c * 3 + 1], W[c * 3 + 2], cmap.get(f(a)), mi, dbl]); }
    });
    // ---- support: triangles in a 2 m xz grid ----
    const CS = 2, grid = new Map(); const gk = (i, j) => i * 100003 + j;
    tris.forEach((T, ti) => { const x0 = Math.min(T[0], T[3], T[6]), x1 = Math.max(T[0], T[3], T[6]), z0 = Math.min(T[2], T[5], T[8]), z1 = Math.max(T[2], T[5], T[8]); if ((x1 - x0) * (z1 - z0) > 400) return; for (let i = Math.floor(x0 / CS); i <= Math.floor(x1 / CS); i++) for (let j = Math.floor(z0 / CS); j <= Math.floor(z1 / CS); j++) { const k = gk(i, j); let l = grid.get(k); if (!l) grid.set(k, (l = [])); l.push(ti); } });
    // highest surface under (x, z) below yTop, from triangles not of comp ci
    const below = (x, z, yTop, ci) => { const l = grid.get(gk(Math.floor(x / CS), Math.floor(z / CS))); let best = -1e9; if (!l) return best; for (const ti of l) { const T = tris[ti]; if (T[9] === ci && ci >= 0) continue; const ax = T[0], az = T[2], bx = T[3], bz = T[5], cx = T[6], cz = T[8]; const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-9) continue; const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, l3 = 1 - l1 - l2; if (l1 < -1e-4 || l2 < -1e-4 || l3 < -1e-4) continue; const y = l1 * T[1] + l2 * T[4] + l3 * T[7]; if (y <= yTop + 0.02 && y > best) best = y; } return best; };
    // contact: bbox overlap with another small piece
    const CG = 4, cgrid = new Map(); comps.forEach((C, i) => { const sz = Math.max(C.mx[0] - C.mn[0], C.mx[2] - C.mn[2]); C.size = sz; if (sz > 14) return; for (let a = Math.floor(C.mn[0] / CG); a <= Math.floor(C.mx[0] / CG); a++) for (let b = Math.floor(C.mn[2] / CG); b <= Math.floor(C.mx[2] / CG); b++) { const k = gk(a, b); let l = cgrid.get(k); if (!l) cgrid.set(k, (l = [])); l.push(i); } });
    const touches = (i) => { const C = comps[i], E = 0.04; for (let a = Math.floor(C.mn[0] / CG); a <= Math.floor(C.mx[0] / CG); a++) for (let b = Math.floor(C.mn[2] / CG); b <= Math.floor(C.mx[2] / CG); b++) { const l = cgrid.get(gk(a, b)); if (!l) continue; for (const j of l) { if (j === i) continue; const D = comps[j]; if (C.mn[0] - E < D.mx[0] && C.mx[0] + E > D.mn[0] && C.mn[1] - E < D.mx[1] && C.mx[1] + E > D.mn[1] && C.mn[2] - E < D.mx[2] && C.mx[2] + E > D.mn[2]) return true; } } return false; };
    const tn = tris.map((T) => { const ux = T[3] - T[0], uy = T[4] - T[1], uz = T[5] - T[2], vx = T[6] - T[0], vy = T[7] - T[1], vz = T[8] - T[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.hypot(nx, ny, nz); if (L < 2e-4) return null; nx /= L; ny /= L; nz /= L; return [nx, ny, nz, nx * T[0] + ny * T[1] + nz * T[2], L / 2]; });
    // touching any other surface: a triangle whose bbox meets the piece's (grown 5 cm) and whose plane passes within reach
    const touchTri = (i) => { const C = comps[i], E = 0.05; const cx = (C.mn[0] + C.mx[0]) / 2, cy = (C.mn[1] + C.mx[1]) / 2, cz = (C.mn[2] + C.mx[2]) / 2; const R = Math.hypot(C.mx[0] - C.mn[0], C.mx[1] - C.mn[1], C.mx[2] - C.mn[2]) / 2 + E;
      for (let a = Math.floor((C.mn[0] - E) / CS); a <= Math.floor((C.mx[0] + E) / CS); a++) for (let b = Math.floor((C.mn[2] - E) / CS); b <= Math.floor((C.mx[2] + E) / CS); b++) { const l = grid.get(gk(a, b)); if (!l) continue; for (const ti of l) { const T = tris[ti]; if (T[9] === i && !C.inst) continue; if (Math.min(T[0], T[3], T[6]) > C.mx[0] + E || Math.max(T[0], T[3], T[6]) < C.mn[0] - E || Math.min(T[1], T[4], T[7]) > C.mx[1] + E || Math.max(T[1], T[4], T[7]) < C.mn[1] - E || Math.min(T[2], T[5], T[8]) > C.mx[2] + E || Math.max(T[2], T[5], T[8]) < C.mn[2] - E) continue; const N = tn[ti]; if (!N) continue; if (Math.abs(N[0] * cx + N[1] * cy + N[2] * cz - N[3]) <= R) return true; } } return false; };
    const floats = [];
    comps.forEach((C, i) => {
      if (C.size > 60) return;
      const cx = (C.mn[0] + C.mx[0]) / 2, cz = (C.mn[2] + C.mx[2]) / 2, hx = (C.mx[0] - C.mn[0]) * 0.4, hz = (C.mx[2] - C.mn[2]) * 0.4;
      const pts = [[cx, cz], [cx - hx, cz - hz], [cx + hx, cz - hz], [cx - hx, cz + hz], [cx + hx, cz + hz]];
      let ground = -1e9; for (const [x, z] of pts) { ground = Math.max(ground, H(x, z), below(x, z, C.mn[1], C.inst ? -2 : i)); }
      const gap = C.mn[1] - ground;
      if (gap < 0.08) return;
      if (touches(i) || touchTri(i)) return;
      floats.push({ nm: C.nm, gap: +gap.toFixed(2), at: [+cx.toFixed(1), +C.mn[1].toFixed(2), +cz.toFixed(1)], size: [+(C.mx[0] - C.mn[0]).toFixed(2), +(C.mx[1] - C.mn[1]).toFixed(2), +(C.mx[2] - C.mn[2]).toFixed(2)] });
    });
    floats.sort((a, b) => b.gap - a.gap);
    // overhang: natural pieces (rock, snow caps, trunks, poles) whose underside hangs over lower ground on a slope
    const byComp = new Map(); tris.forEach((T, ti) => { if (T[9] >= 0) { let l = byComp.get(T[9]); if (!l) byComp.set(T[9], (l = [])); l.push(ti); } });
    const over = [];
    comps.forEach((C, i) => {
      if (C.inst || C.size > 14 || !/#b4b0a8|#8c8882|#eef0f4|#a8a8a2|#4a3c30|#5e5a54/.test(C.nm)) return; const l = byComp.get(i); if (!l) return;
      let worst = 0, wx = 0, wz = 0;
      for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) {
        const x = C.mn[0] + (C.mx[0] - C.mn[0]) * (0.1 + a * 0.2), z = C.mn[2] + (C.mx[2] - C.mn[2]) * (0.1 + b * 0.2);
        let own = 1e9, ot = -1; for (const ti of l) { const T = tris[ti]; const ax = T[0], az = T[2], bx = T[3], bz = T[5], cx = T[6], cz = T[8]; const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-9) continue; const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, l3 = 1 - l1 - l2; if (l1 < 0 || l2 < 0 || l3 < 0) continue; const yy = l1 * T[1] + l2 * T[4] + l3 * T[7]; if (yy < own) { own = yy; ot = ti; } }
        if (own > 1e8) continue; const gnd = Math.max(H(x, z), below(x, z, own, i)); const gap = own - gnd; if (gap > worst) { worst = gap; wx = x; wz = z; C.dbg = { own: +own.toFixed(2), H: +H(x, z).toFixed(2), tri: tris[ot].slice(0, 9).map((v) => +v.toFixed(2)), mesh: meshes[tris[ot][10]].uuid.slice(0, 6), mv: meshes[tris[ot][10]].geometry.attributes.position.count }; }
      }
      if (worst > 0.15) over.push({ dbg: C.dbg, nm: C.nm, gap: +worst.toFixed(2), at: [+wx.toFixed(1), +wz.toFixed(1)], size: +C.size.toFixed(1) });
    });
    over.sort((a, b) => b.gap - a.gap);
    // ---- z-fighting: coplanar overlapping triangles ----
    const planes = new Map(); const TOL = 0.006;
    tris.forEach((T, ti) => { const N = tn[ti]; if (!N) return; if (T[9] === -1 && Math.abs(N[1]) < 0.9999) return; const s = N[0] + N[1] * 3 + N[2] * 9 >= 0 ? 1 : -1; const k = [Math.round(N[0] * s * 50), Math.round(N[1] * s * 50), Math.round(N[2] * s * 50), Math.round(N[3] * s / 0.02)].join(','); let l = planes.get(k); if (!l) planes.set(k, (l = [])); l.push(ti); });
    const clip = (P, a, b) => { const o = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; const sp = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), sq = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]); if (sp >= 0) o.push(p); if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } return o; };
    const area2 = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; s += p[0] * q[1] - q[0] * p[1]; } return s / 2; };
    const zf = new Map();
    for (const [k, l] of planes) {
      if (l.length < 2) continue; const [a0, a1, a2, dq] = k.split(',').map(Number);
      // include the neighbouring offset bucket
      const nb = planes.get([a0, a1, a2, dq + 1].join(',')) || []; const all = l.concat(nb); if (all.length > 6000) continue;
      for (let i = 0; i < l.length; i++) for (let j = i + 1; j < all.length; j++) {
        const ta = l[i], tb = all[j]; if (ta === tb) continue; const A = tris[ta], B = tris[tb], NA = tn[ta], NB = tn[tb];
        if (A[9] === B[9] && A[10] === B[10] && A[9] !== -1 && false) continue;
        if (A[9] === -1 && B[9] === -1) continue;
        const dot = NA[0] * NB[0] + NA[1] * NB[1] + NA[2] * NB[2]; if (Math.abs(dot) < 0.999) continue;
        if (dot < 0 && !A[11] && !B[11]) continue;
        const dd = Math.abs(NA[3] - NB[3] * Math.sign(dot)); if (dd > TOL) continue;
        // bbox
        if (Math.min(A[0], A[3], A[6]) > Math.max(B[0], B[3], B[6]) || Math.max(A[0], A[3], A[6]) < Math.min(B[0], B[3], B[6]) || Math.min(A[1], A[4], A[7]) > Math.max(B[1], B[4], B[7]) || Math.max(A[1], A[4], A[7]) < Math.min(B[1], B[4], B[7]) || Math.min(A[2], A[5], A[8]) > Math.max(B[2], B[5], B[8]) || Math.max(A[2], A[5], A[8]) < Math.min(B[2], B[5], B[8])) continue;
        // project on the dominant plane
        const ax = Math.abs(NA[0]), ay = Math.abs(NA[1]), az = Math.abs(NA[2]); const [p, q] = ax >= ay && ax >= az ? [1, 2] : ay >= az ? [0, 2] : [0, 1];
        let PA = [[A[p], A[q]], [A[3 + p], A[3 + q]], [A[6 + p], A[6 + q]]], PB = [[B[p], B[q]], [B[3 + p], B[3 + q]], [B[6 + p], B[6 + q]]];
        if (area2(PA) < 0) PA.reverse(); if (area2(PB) < 0) PB.reverse();
        let P = PA; for (let e2 = 0; e2 < 3 && P.length; e2++) P = clip(P, PB[e2], PB[(e2 + 1) % 3]);
        const ar = P.length > 2 ? Math.abs(area2(P)) : 0; if (ar < 0.003) continue;
        const ma = meshes[A[10]], mb = meshes[B[10]]; const key2 = [A[10], A[9], B[10], B[9]].join('/');
        let z = zf.get(key2); if (!z) zf.set(key2, (z = { a: name(ma) + (A[9] === -1 ? ' TERRAIN' : ''), b: name(mb) + (B[9] === -1 ? ' TERRAIN' : ''), area: 0, gap: dd, at: [+A[0].toFixed(2), +A[1].toFixed(2), +A[2].toFixed(2)], n: NA.slice(0,3).map((v)=>+v.toFixed(2)), bb: [Math.min(A[0],A[3],A[6],B[0],B[3],B[6]).toFixed(2), Math.max(A[0],A[3],A[6]).toFixed(2), Math.min(A[1],A[4],A[7]).toFixed(2), Math.max(A[1],A[4],A[7]).toFixed(2), Math.min(A[2],A[5],A[8]).toFixed(2), Math.max(A[2],A[5],A[8]).toFixed(2)].map(Number), same: A[10] === B[10] }));
        z.area += ar; z.gap = Math.min(z.gap, dd);
      }
    }
    const zl = [...zf.values()].map((z) => ({ ...z, area: +z.area.toFixed(3), gap: +z.gap.toFixed(4) })).sort((a, b) => b.area - a.area);
    out[AREA] = { over, meshes: meshes.length, comps: comps.length, tris: tris.length, floats, zfight: zl };
  }
  return out;
});
writeFileSync(OUT + 'scan9.json', JSON.stringify(res, null, 1));
for (const a of Object.keys(res)) { const r = res[a]; console.log(`== ${a}: meshes ${r.meshes} pieces ${r.comps} tris ${r.tris} floating ${r.floats.length} zfight ${r.zfight.length}`); for (const f of r.floats.slice(0, 120)) console.log('F', f.gap, f.nm, JSON.stringify(f.at), JSON.stringify(f.size)); console.log('overhang', r.over.length); for (const o of r.over.slice(0, 40)) console.log('O', o.gap, o.nm, JSON.stringify(o.at), o.size, JSON.stringify(o.dbg)); for (const z of r.zfight.slice(0, 60)) console.log('Z', z.area, z.gap, z.same ? 'SAME' : '', z.a, '<>', z.b, JSON.stringify(z.at), 'n', JSON.stringify(z.n), 'bb', JSON.stringify(z.bb)); }
console.log('errors', errors.slice(0, 5));
await browser.close();

// Scene scan: floating objects, objects hanging over a slope, and coplanar overlapping faces (z-fighting).
// Loads a mission at a checkpoint and inspects every visible static mesh (per level area when the level has areas).
//   MISSION=m01 START=<checkpoint> [PORT=4199 | URL=http://host:port] node tests/scene_scan.mjs
// Run against a fresh build served by `npx vite preview --port 4199`. Writes tests/output/scan_<mission>.json.
//
// floating   a connected piece of a mesh (merged geometry is split by shared vertices) whose bottom is above the
//            ground and every surface under it, and which touches no other surface
// overhang   rock / dirt / snow pieces resting on terrain whose underside hangs over lower ground on a slope
// zfight     two triangles of different pieces (or one merged mesh) on the same plane (within TOL), facing the same
//            way (or double-sided), overlapping by more than MIN_AREA
import { createRequire } from 'node:module'; import { execSync } from 'node:child_process'; import { writeFileSync, mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require(execSync('npm root -g').toString().trim() + '/playwright'); }
const OUT = new URL('./output/', import.meta.url).pathname; mkdirSync(OUT, { recursive: true });
const MISSION = process.env.MISSION || 'm09', START = process.env.START || '';
const BASE = process.env.URL || `http://localhost:${process.env.PORT || 4199}`;
const browser = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--max-old-space-size=6144'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } }); const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.addInitScript(([mission, start]) => { if (sessionStorage.getItem('init')) return; sessionStorage.setItem('init', 1); localStorage.clear();
  localStorage.setItem('fie.settings.v1', JSON.stringify({ graphics: { preset: 'low', shadows: 'off', renderScale: 0.5 } }));
  localStorage.setItem('fie.save.v1', JSON.stringify({ version: 1, unlocked: ['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07', 'm08', 'm09', 'dev_city'], completed: {}, checkpoint: { missionId: mission, checkpointId: start, savedAt: Date.now() }, lastMission: mission, storyFlags: {} })); }, [MISSION, START]);
await page.goto(`${BASE}/?nolock&autostart`); await page.waitForSelector('#menu', { timeout: 120000 });
await page.click('#menu [data-a=continue]'); await page.waitForSelector('#briefing .deploy .btn.primary:not([disabled])', { timeout: 300000 }); await page.click('#briefing .deploy .btn.primary', { noWaitAfter: true, timeout: 300000 });
for (let i = 0; i < 900; i++) { if (await page.evaluate(() => window.__game?.state === 'playing').catch(() => false)) break; await page.waitForTimeout(1000); }
await page.evaluate(() => { window.__game.player.godMode = true; });
const res = await page.evaluate(() => {
  const g = window.__game, lv = g.level, scene = g.renderer.scene;
  const H = (x, z) => { const v = lv?.hf ? lv.hf(x, z) : g.world.heightAt ? g.world.heightAt(x, z) : 0; return Number.isFinite(v) ? v : -1e9; };
  const TOL = 0.006, MIN_AREA = 0.003;
  const areas = lv?.setArea && lv.areaMeshes !== undefined ? (() => { lv.setArea(lv.area || Object.keys(lv.areaMeshes || {})[0] || 'x'); return Object.keys(lv.areaMeshes); })() : [null];
  const result = {};
  for (const AREA of areas) {
    if (AREA) lv.setArea(AREA); scene.updateMatrixWorld(true);
    const skip = new Set(); for (const a of g.director?.agents || []) { const r = a.actor?.root || a.root; if (r) skip.add(r); }
    const meshes = [];
    scene.traverseVisible((o) => { if (!o.isMesh || o.isSkinnedMesh) return; let p = o; while (p) { if (skip.has(p) || p.userData?.hidden) return; p = p.parent; } if (!o.geometry?.attributes?.position) return; const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m || m.visible === false || (m.transparent && m.opacity < 0.4) || m.colorWrite === false) return; meshes.push(o); });
    const mname = (o) => { const m = Array.isArray(o.material) ? o.material[0] : o.material; return (m?.name || (m?.map ? 'tex' : m?.type?.replace('Mesh', '').replace('Material', '') || '')) + (m?.color ? '#' + m.color.getHexString() : ''); };
    const label = (o) => { let n = o.name || ''; let p = o.parent; while (!n && p && p !== scene) { n = p.name; p = p.parent; } return (n ? n + ' ' : '') + mname(o); };
    // ---- triangles (typed) and pieces ----
    let nt = 0; for (const o of meshes) { if (o.isInstancedMesh) continue; const ix = o.geometry.index; nt += (ix ? ix.count : o.geometry.attributes.position.count) / 3; }
    const TV = new Float32Array(nt * 9), TC = new Int32Array(nt), TM = new Int32Array(nt), TD = new Uint8Array(nt); let t0 = 0;
    const comps = []; // {mn, mx, mi, inst}
    const xf = (e, x, y, z, o) => { o[0] = e[0] * x + e[4] * y + e[8] * z + e[12]; o[1] = e[1] * x + e[5] * y + e[9] * z + e[13]; o[2] = e[2] * x + e[6] * y + e[10] * z + e[14]; };
    const mul = (a, b) => { const r = new Float64Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; r[i * 4 + j] = s; } return r; };
    meshes.forEach((o, mi) => {
      const pos = o.geometry.attributes.position, idx = o.geometry.index; const mat = Array.isArray(o.material) ? o.material[0] : o.material; const dbl = mat?.side === 2 ? 1 : 0; const v = [0, 0, 0];
      if (o.isInstancedMesh) {
        o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox; const im = o.instanceMatrix.array;
        for (let i = 0; i < o.count; i++) { const M = mul(o.matrixWorld.elements, im.subarray(i * 16, i * 16 + 16)); const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) { xf(M, x, y, z, v); for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], v[k]); mx[k] = Math.max(mx[k], v[k]); } } comps.push({ mn, mx, mi, inst: i }); }
        return;
      }
      const e = o.matrixWorld.elements, n = pos.count; const W = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { xf(e, pos.getX(i), pos.getY(i), pos.getZ(i), v); W[i * 3] = v[0]; W[i * 3 + 1] = v[1]; W[i * 3 + 2] = v[2]; }
      const triCount = (idx ? idx.count : n) / 3; const ia = idx ? idx.array : null;
      const par = new Int32Array(n); for (let i = 0; i < n; i++) par[i] = i; const f = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; }; const u = (a, b) => { a = f(a); b = f(b); if (a !== b) par[a] = b; };
      const key = new Map(); for (let i = 0; i < n; i++) { const k = Math.round(W[i * 3] * 200) + ',' + Math.round(W[i * 3 + 1] * 200) + ',' + Math.round(W[i * 3 + 2] * 200); const j = key.get(k); if (j === undefined) key.set(k, i); else u(i, j); }
      for (let t = 0; t < triCount; t++) { const a = ia ? ia[t * 3] : t * 3, b = ia ? ia[t * 3 + 1] : t * 3 + 1, c = ia ? ia[t * 3 + 2] : t * 3 + 2; u(a, b); u(b, c); }
      const cmap = new Map();
      for (let i = 0; i < n; i++) { const r = f(i); let ci = cmap.get(r); if (ci === undefined) { ci = comps.length; cmap.set(r, ci); comps.push({ mn: [1e9, 1e9, 1e9], mx: [-1e9, -1e9, -1e9], mi }); } const C = comps[ci]; for (let k = 0; k < 3; k++) { const w = W[i * 3 + k]; if (w < C.mn[k]) C.mn[k] = w; if (w > C.mx[k]) C.mx[k] = w; } }
      for (let t = 0; t < triCount; t++) { const a = ia ? ia[t * 3] : t * 3, b = ia ? ia[t * 3 + 1] : t * 3 + 1, c = ia ? ia[t * 3 + 2] : t * 3 + 2; const q = t0 * 9; TV[q] = W[a * 3]; TV[q + 1] = W[a * 3 + 1]; TV[q + 2] = W[a * 3 + 2]; TV[q + 3] = W[b * 3]; TV[q + 4] = W[b * 3 + 1]; TV[q + 5] = W[b * 3 + 2]; TV[q + 6] = W[c * 3]; TV[q + 7] = W[c * 3 + 1]; TV[q + 8] = W[c * 3 + 2]; TC[t0] = cmap.get(f(a)); TM[t0] = mi; TD[t0] = dbl; t0++; }
    });
    nt = t0;
    for (const C of comps) { C.size = Math.max(C.mx[0] - C.mn[0], C.mx[2] - C.mn[2]); C.ground = C.size > 100; }
    // normals / planes
    const TN = new Float32Array(nt * 4), TA = new Float32Array(nt);
    for (let t = 0; t < nt; t++) { const q = t * 9; const ux = TV[q + 3] - TV[q], uy = TV[q + 4] - TV[q + 1], uz = TV[q + 5] - TV[q + 2], vx = TV[q + 6] - TV[q], vy = TV[q + 7] - TV[q + 1], vz = TV[q + 8] - TV[q + 2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.hypot(nx, ny, nz); TA[t] = L / 2; if (L < 2e-4) continue; nx /= L; ny /= L; nz /= L; TN[t * 4] = nx; TN[t * 4 + 1] = ny; TN[t * 4 + 2] = nz; TN[t * 4 + 3] = nx * TV[q] + ny * TV[q + 1] + nz * TV[q + 2]; }
    // 2 m xz grid of triangles
    const CS = 2, grid = new Map(), big = []; const gk = (i, j) => i * 1000003 + j;
    for (let t = 0; t < nt; t++) { const q = t * 9; const x0 = Math.min(TV[q], TV[q + 3], TV[q + 6]), x1 = Math.max(TV[q], TV[q + 3], TV[q + 6]), z0 = Math.min(TV[q + 2], TV[q + 5], TV[q + 8]), z1 = Math.max(TV[q + 2], TV[q + 5], TV[q + 8]); if ((x1 - x0) * (z1 - z0) > 900) { big.push(t); continue; } for (let i = Math.floor(x0 / CS); i <= Math.floor(x1 / CS); i++) for (let j = Math.floor(z0 / CS); j <= Math.floor(z1 / CS); j++) { const k = gk(i, j); let l = grid.get(k); if (!l) grid.set(k, (l = [])); l.push(t); } }
    const yAt = (t, x, z) => { const q = t * 9; const ax = TV[q], az = TV[q + 2], bx = TV[q + 3], bz = TV[q + 5], cx = TV[q + 6], cz = TV[q + 8]; const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-9) return null; const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, l3 = 1 - l1 - l2; if (l1 < -1e-4 || l2 < -1e-4 || l3 < -1e-4) return null; return l1 * TV[q + 1] + l2 * TV[q + 4] + l3 * TV[q + 7]; };
    const below = (x, z, yTop, ci) => { const l = (grid.get(gk(Math.floor(x / CS), Math.floor(z / CS))) || []).concat(big); let best = -1e9; for (const t of l) { if (TC[t] === ci) continue; const y = yAt(t, x, z); if (y !== null && y <= yTop + 0.02 && y > best) best = y; } return best; };
    // contact: a triangle of another piece within 5 cm of the piece's box
    const touch = (i) => { const C = comps[i], E = 0.05; const cx = (C.mn[0] + C.mx[0]) / 2, cy = (C.mn[1] + C.mx[1]) / 2, cz = (C.mn[2] + C.mx[2]) / 2; const R = Math.hypot(C.mx[0] - C.mn[0], C.mx[1] - C.mn[1], C.mx[2] - C.mn[2]) / 2 + E;
      const cells = [big]; for (let a = Math.floor((C.mn[0] - E) / CS); a <= Math.floor((C.mx[0] + E) / CS); a++) for (let b = Math.floor((C.mn[2] - E) / CS); b <= Math.floor((C.mx[2] + E) / CS); b++) { const l = grid.get(gk(a, b)); if (l) cells.push(l); }
      for (const l of cells) { for (const t of l) { if (TC[t] === i) continue; const q = t * 9; if (Math.min(TV[q], TV[q + 3], TV[q + 6]) > C.mx[0] + E || Math.max(TV[q], TV[q + 3], TV[q + 6]) < C.mn[0] - E || Math.min(TV[q + 1], TV[q + 4], TV[q + 7]) > C.mx[1] + E || Math.max(TV[q + 1], TV[q + 4], TV[q + 7]) < C.mn[1] - E || Math.min(TV[q + 2], TV[q + 5], TV[q + 8]) > C.mx[2] + E || Math.max(TV[q + 2], TV[q + 5], TV[q + 8]) < C.mn[2] - E) continue; if (TA[t] < 1e-6) continue; if (Math.abs(TN[t * 4] * cx + TN[t * 4 + 1] * cy + TN[t * 4 + 2] * cz - TN[t * 4 + 3]) <= R) return true; } }
      // instanced pieces: another instance's box
      if (C.inst !== undefined) for (let j = 0; j < comps.length; j++) { if (j === i) continue; const D = comps[j]; if (D.inst === undefined || D.size > 14) continue; if (C.mn[0] - E < D.mx[0] && C.mx[0] + E > D.mn[0] && C.mn[1] - E < D.mx[1] && C.mx[1] + E > D.mn[1] && C.mn[2] - E < D.mx[2] && C.mx[2] + E > D.mn[2]) return true; }
      return false; };
    const floats = [];
    comps.forEach((C, i) => {
      if (C.ground || C.size > 60) return;
      const cx = (C.mn[0] + C.mx[0]) / 2, cz = (C.mn[2] + C.mx[2]) / 2, hx = (C.mx[0] - C.mn[0]) * 0.4, hz = (C.mx[2] - C.mn[2]) * 0.4;
      let gr = -1e9; for (const [x, z] of [[cx, cz], [cx - hx, cz - hz], [cx + hx, cz - hz], [cx - hx, cz + hz], [cx + hx, cz + hz]]) gr = Math.max(gr, H(x, z), below(x, z, C.mn[1], i));
      const gap = C.mn[1] - gr; if (gap < 0.08 || gap > 500) return;
      if (touch(i)) return;
      floats.push({ what: label(meshes[C.mi]) + (C.inst !== undefined ? ' #' + C.inst : ''), gap: +gap.toFixed(2), at: [+cx.toFixed(1), +C.mn[1].toFixed(2), +cz.toFixed(1)], size: [+(C.mx[0] - C.mn[0]).toFixed(2), +(C.mx[1] - C.mn[1]).toFixed(2), +(C.mx[2] - C.mn[2]).toFixed(2)] });
    });
    floats.sort((a, b) => b.gap - a.gap);
    // overhang of natural pieces on slopes
    const byComp = new Map(); for (let t = 0; t < nt; t++) { let l = byComp.get(TC[t]); if (!l) byComp.set(TC[t], (l = [])); l.push(t); }
    const over = [];
    comps.forEach((C, i) => {
      if (C.inst !== undefined || C.ground || C.size > 14) return; const m = meshes[C.mi]; const mt = Array.isArray(m.material) ? m.material[0] : m.material;
      if (!/^(rock|dirt|snowground|sand|gravel|mud|grass)$/.test(mt?.name || '')) return; const l = byComp.get(i); if (!l) return;
      if (C.mn[1] - H((C.mn[0] + C.mx[0]) / 2, (C.mn[2] + C.mx[2]) / 2) > 0.3) return;   // only pieces resting on the terrain
      let worst = 0, at = null;
      for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) { const x = C.mn[0] + (C.mx[0] - C.mn[0]) * (0.15 + a * 0.175), z = C.mn[2] + (C.mx[2] - C.mn[2]) * (0.15 + b * 0.175); let own = 1e9; for (const t of l) { const y = yAt(t, x, z); if (y !== null && y < own) own = y; } if (own > 1e8) continue; const gap = own - Math.max(H(x, z), below(x, z, own, i)); if (gap > worst) { worst = gap; at = [+x.toFixed(1), +own.toFixed(2), +z.toFixed(1)]; } }
      if (worst > 0.2) over.push({ what: label(m), gap: +worst.toFixed(2), at, size: +C.size.toFixed(1) });
    });
    over.sort((a, b) => b.gap - a.gap);
    // z-fighting
    const planes = new Map();
    for (let t = 0; t < nt; t++) { if (TA[t] < 1e-4) continue; const nx = TN[t * 4], ny = TN[t * 4 + 1], nz = TN[t * 4 + 2]; if (comps[TC[t]].ground && Math.abs(ny) < 0.9999) continue; const s = nx + ny * 3 + nz * 9 >= 0 ? 1 : -1; const k = Math.round(nx * s * 50) + ',' + Math.round(ny * s * 50) + ',' + Math.round(nz * s * 50) + ',' + Math.round(TN[t * 4 + 3] * s / 0.02); let l = planes.get(k); if (!l) planes.set(k, (l = [])); l.push(t); }
    const clip = (P, a, b) => { const o = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; const sp = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), sq = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]); if (sp >= 0) o.push(p); if ((sp >= 0) !== (sq >= 0)) { const tt = sp / (sp - sq); o.push([p[0] + (q[0] - p[0]) * tt, p[1] + (q[1] - p[1]) * tt]); } } return o; };
    const area2 = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; s += p[0] * q[1] - q[0] * p[1]; } return s / 2; };
    const zf = new Map(); let skipped = 0;
    for (const [k, l] of planes) {
      const parts = k.split(','); const nb = planes.get(parts.slice(0, 3).join(',') + ',' + (+parts[3] + 1)) || []; const all = l.concat(nb);
      if (all.length < 2) continue; if (all.length > 8000) { skipped += all.length; continue; }
      for (let i = 0; i < l.length; i++) for (let j = i + 1; j < all.length; j++) {
        const A = l[i], B = all[j]; if (A === B) continue; if (comps[TC[A]].ground && comps[TC[B]].ground) continue;
        const dot = TN[A * 4] * TN[B * 4] + TN[A * 4 + 1] * TN[B * 4 + 1] + TN[A * 4 + 2] * TN[B * 4 + 2]; if (Math.abs(dot) < 0.999) continue; if (dot < 0 && !TD[A] && !TD[B]) continue;
        const dd = Math.abs(TN[A * 4 + 3] - TN[B * 4 + 3] * Math.sign(dot)); if (dd > TOL) continue;
        const qa = A * 9, qb = B * 9; let sep = false; for (let ax = 0; ax < 3 && !sep; ax++) { if (Math.min(TV[qa + ax], TV[qa + 3 + ax], TV[qa + 6 + ax]) > Math.max(TV[qb + ax], TV[qb + 3 + ax], TV[qb + 6 + ax]) || Math.max(TV[qa + ax], TV[qa + 3 + ax], TV[qa + 6 + ax]) < Math.min(TV[qb + ax], TV[qb + 3 + ax], TV[qb + 6 + ax])) sep = true; } if (sep) continue;
        const anx = Math.abs(TN[A * 4]), any = Math.abs(TN[A * 4 + 1]), anz = Math.abs(TN[A * 4 + 2]); const [p, q] = anx >= any && anx >= anz ? [1, 2] : any >= anz ? [0, 2] : [0, 1];
        let PA = [[TV[qa + p], TV[qa + q]], [TV[qa + 3 + p], TV[qa + 3 + q]], [TV[qa + 6 + p], TV[qa + 6 + q]]], PB = [[TV[qb + p], TV[qb + q]], [TV[qb + 3 + p], TV[qb + 3 + q]], [TV[qb + 6 + p], TV[qb + 6 + q]]];
        if (area2(PA) < 0) PA.reverse(); if (area2(PB) < 0) PB.reverse();
        let P = PA; for (let e2 = 0; e2 < 3 && P.length; e2++) P = clip(P, PB[e2], PB[(e2 + 1) % 3]);
        const ar = P.length > 2 ? Math.abs(area2(P)) : 0; if (ar < MIN_AREA) continue;
        const key2 = TC[A] < TC[B] ? TC[A] + '/' + TC[B] : TC[B] + '/' + TC[A];
        let z = zf.get(key2); if (!z) zf.set(key2, (z = { a: label(meshes[TM[A]]), b: label(meshes[TM[B]]), area: 0, gap: dd, at: [+TV[qa].toFixed(2), +TV[qa + 1].toFixed(2), +TV[qa + 2].toFixed(2)], n: [+TN[A * 4].toFixed(2), +TN[A * 4 + 1].toFixed(2), +TN[A * 4 + 2].toFixed(2)], same: TM[A] === TM[B], samePiece: TC[A] === TC[B] }));
        z.area += ar; z.gap = Math.min(z.gap, dd);
      }
    }
    const zl = [...zf.values()].filter((z) => !(z.n[1] < -0.99)).map((z) => ({ ...z, area: +z.area.toFixed(3), gap: +z.gap.toFixed(4) })).sort((a, b) => b.area - a.area);   // downward faces (undersides) are never seen
    result[AREA || 'all'] = { meshes: meshes.length, pieces: comps.length, tris: nt, skippedBuckets: skipped, floats, over, zfight: zl };
  }
  return result;
});
writeFileSync(`${OUT}scan_${MISSION}.json`, JSON.stringify(res, null, 1));
for (const a of Object.keys(res)) { const r = res[a]; console.log(`== ${MISSION} ${a}: meshes ${r.meshes} pieces ${r.pieces} tris ${r.tris} (unchecked ${r.skippedBuckets}) | floating ${r.floats.length} overhang ${r.over.length} zfight ${r.zfight.length}`);
  for (const f of r.floats.slice(0, +(process.env.N || 40))) console.log('F', f.gap, f.what, JSON.stringify(f.at), JSON.stringify(f.size));
  for (const o of r.over.slice(0, 20)) console.log('O', o.gap, o.what, JSON.stringify(o.at), o.size);
  for (const z of r.zfight.slice(0, +(process.env.N || 40))) console.log('Z', z.area, z.gap, z.samePiece ? 'PIECE' : z.same ? 'MESH' : '', z.a, '<>', z.b, JSON.stringify(z.at), 'n', JSON.stringify(z.n)); }
console.log('errors', JSON.stringify(errors.slice(0, 5)));
await browser.close();

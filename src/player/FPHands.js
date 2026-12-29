// First-person arms: a sculpted, skinned human arm/hand mesh (MakeHuman base, CC0 — "fps arms (rigged only)",
// OpenGameArt) with a full finger skeleton, worn as tactical gloves and combat-shirt sleeves; joint limits, a pose
// layer, two-bone arm IK, and a contact solver that closes each finger onto the weapon until it touches the surface
// (no gap, no penetration).
//
// Hand frame used for placing a hand (a "wrist frame"): origin at the wrist, fingers toward −Z, back of the hand +Y;
// the thumb ends up on −X for a right hand and +X for a left hand.
// Joint limits (active range of motion, AAOS normative values): MCP −20…90°, PIP 0…105°, DIP −5…80°, finger
// abduction ±20°; thumb MCP −10…55°, IP −15…80°; thumb CMC moves are relative to the relaxed rest.
// Pose = { f: [[mcp, pip, dip, spread] × 4 (index…little)], t: [cmcFlex, cmcAbd, cmcRoll, mcp, ip] } in radians.
// Finger angles are absolute flexion (0 = straight); spread is relative to the rest spread, + toward the little finger.
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

const D = Math.PI / 180;
export const ROM = {
  mcp: [-20 * D, 90 * D], pip: [0, 105 * D], dip: [-5 * D, 80 * D], spread: [-20 * D, 20 * D],
  cmcFlex: [-25 * D, 45 * D], cmcAbd: [-25 * D, 40 * D], cmcRoll: [-30 * D, 30 * D], tmcp: [-10 * D, 55 * D], tip: [-15 * D, 80 * D],
};
const clamp = (v, [a, b]) => Math.min(b, Math.max(a, v));
export const ARM_SCALE = 0.93;            // the source hand is 209 mm wrist→fingertip; ≈ 195 mm with the glove
const GLOVE = 0.0029, CUFF = 0.0062, SLEEVE = 0.0150;   // inflation over the skin, metres (padded glove, loose combat-shirt sleeve)
const CUFF_END = 0.052;                    // the sleeve starts this far up the forearm from the wrist

// ---------------- poses ----------------
export const POSES = {
  relaxed: { f: [[28 * D, 38 * D, 18 * D, 0], [34 * D, 44 * D, 22 * D, 0], [40 * D, 48 * D, 24 * D, 0], [46 * D, 50 * D, 26 * D, 0]], t: [0, 0, 0, 12 * D, 14 * D] },
  open: { f: [[-4 * D, 4 * D, 2 * D, 0], [-4 * D, 4 * D, 2 * D, 0], [-4 * D, 4 * D, 2 * D, 0], [-4 * D, 4 * D, 2 * D, 0]], t: [-12 * D, 10 * D, 0, 0, 0] },
  hook: { f: [[42 * D, 84 * D, 40 * D, 0], [46 * D, 88 * D, 42 * D, 0], [52 * D, 88 * D, 42 * D, 0], [58 * D, 86 * D, 40 * D, 0]], t: [8 * D, -8 * D, 0, 20 * D, 18 * D] },
  rack: { f: [[48 * D, 62 * D, 26 * D, -2 * D], [50 * D, 66 * D, 28 * D, 0], [54 * D, 66 * D, 28 * D, 2 * D], [58 * D, 64 * D, 28 * D, 4 * D]], t: [15 * D, 0, 0, 22 * D, 20 * D] },
};
export function clonePose(p) { return { f: p.f.map((a) => a.slice()), t: p.t.slice() }; }
export function lerpPose(a, b, k, out = clonePose(a)) {
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) out.f[i][j] = a.f[i][j] + (b.f[i][j] - a.f[i][j]) * k;
  for (let j = 0; j < 5; j++) out.t[j] = a.t[j] + (b.t[j] - a.t[j]) * k;
  return out;
}

// ---------------- materials ----------------
let MAT = null;
function weaveNormal() {
  const n = 128, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); const img = g.createImageData(n, n);
  // fine knit with a little irregularity
  const h = (x, y) => { x = (x + n) % n; y = (y + n) % n; const a = Math.sin((x / n) * Math.PI * 48) * 0.5 + Math.sin((y / n) * Math.PI * 48 + Math.sin(x * 0.3) * 0.4) * 0.5; const s = (((x * 73856093) ^ (y * 19349663)) >>> 0) % 101 / 101; return a * 0.7 + s * 0.3; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = h(x + 1, y) - h(x - 1, y), dy = h(x, y + 1) - h(x, y - 1); const v = new THREE.Vector3(-dx * 0.6, -dy * 0.6, 1).normalize(); const i = (y * n + x) * 4;
    img.data[i] = (v.x * 0.5 + 0.5) * 255; img.data[i + 1] = (v.y * 0.5 + 0.5) * 255; img.data[i + 2] = (v.z * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(12, 12); return t;
}
export function handMaterials() {
  if (MAT) return MAT;
  const nm = typeof document !== 'undefined' ? weaveNormal() : null;
  const glove = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, metalness: 0, vertexColors: true, normalMap: nm, normalScale: new THREE.Vector2(0.22, 0.22) });
  glove.onBeforeCompile = gloveShader; glove.customProgramCacheKey = () => 'tacglove1';
  MAT = { glove,
    colors: { back: new THREE.Color(0x262624), palm: new THREE.Color(0x46423a), knuckle: new THREE.Color(0x1e1e1a), cuff: new THREE.Color(0x262620) } };
  return MAT;
}
const _templates = [];
// Tactical glove surface detail (Mechanix-style): stretch-fabric back, synthetic-leather palm with grain and a
// perimeter seam, moulded knuckle guard with flex ridges, a hook-and-loop cuff strap with its pull tab, and
// stitching along every panel edge. Zones come in `gz` (palm, knuckle, cuff); `ga` = (distance up the forearm
// from the wrist, angle around the forearm, sleeve flag).
const GLSL_NOISE = `
  float gh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float gn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(gh(i), gh(i + vec3(1,0,0)), f.x), mix(gh(i + vec3(0,1,0)), gh(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(gh(i + vec3(0,0,1)), gh(i + vec3(1,0,1)), f.x), mix(gh(i + vec3(0,1,1)), gh(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
function gloveShader(sh) {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 gz; attribute vec3 ga; varying vec3 vGz; varying vec3 vGa; varying vec3 vRp;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGz = gz; vGa = ga; vRp = position;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGz; varying vec3 vGa; varying vec3 vRp;' + GLSL_NOISE)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
    {
      float palm = vGz.x, kn = vGz.y, cuff = vGz.z; vec3 rp = vRp * 60.0;
      // palm: synthetic leather grain, a little sheen and wear
      float grain = gn(rp * 9.0) * 0.6 + gn(rp * 23.0) * 0.4;
      diffuseColor.rgb *= mix(1.0, 0.86 + 0.24 * grain, palm);
      roughnessFactor = mix(roughnessFactor, 0.62 + 0.14 * grain, palm);
      // stretch fabric back: faint heathered yarn
      diffuseColor.rgb *= mix(0.93 + 0.12 * gn(rp * 40.0), 1.0, max(palm, kn));
      // knuckle guard: moulded rubber, glossier, flex ridges across the fingers
      float ridge = smoothstep(0.35, 0.5, abs(fract(vGa.x * 140.0) - 0.5));
      diffuseColor.rgb *= mix(1.0, 0.8 + 0.35 * ridge, kn);
      roughnessFactor = mix(roughnessFactor, 0.42, kn);
      // seams: where panels meet (palm/back, knuckle edge), a darker welt with lighter stitches
      float seamP = 1.0 - smoothstep(0.0, 0.09, abs(palm - 0.5));
      float seamK = (1.0 - smoothstep(0.0, 0.12, abs(kn - 0.45))) * step(0.02, kn);
      float st = step(0.45, fract((vRp.x + vRp.y + vRp.z) * 900.0));
      float seam = max(seamP, seamK);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.6, seam * 0.6);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.19, 0.17), seam * st * 0.35);
      // cuff: hook-and-loop strap over the back of the wrist, edged, with a rubber pull tab
      float strap = smoothstep(0.2, 0.5, cuff) * step(-0.008, vGa.x) * step(vGa.x, 0.032);
      float onBack = smoothstep(-0.9, -0.2, vGa.y) * (1.0 - smoothstep(2.2, 2.8, vGa.y));
      strap *= onBack;
      float edge = 1.0 - smoothstep(0.0, 0.0028, min(abs(vGa.x + 0.008), abs(vGa.x - 0.032)));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.085, 0.08) * (0.85 + 0.3 * gn(rp * 30.0)), strap);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03), strap * edge * 0.8);
      roughnessFactor = mix(roughnessFactor, 0.95, strap);
      float tab = step(abs(vGa.y - 0.4), 0.2) * step(-0.004, vGa.x) * step(vGa.x, 0.026) * smoothstep(0.2, 0.5, cuff);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05), tab * 0.85);
      roughnessFactor = mix(roughnessFactor, 0.45, tab);
      // cuff top edge binding
      float bind = (1.0 - smoothstep(0.0, 0.003, abs(vGa.x - 0.002))) * step(0.3, cuff);
      diffuseColor.rgb *= 1.0 - 0.45 * bind;
    }`);
}
// Combat-shirt sleeve: flat-felled seam along the underside of the forearm, a double-stitched hem, cloth weave
// shading and soft dirt toward the cuff.
export function sleeveShader(sh) {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 ga; varying vec3 vGa; varying vec3 vRp;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGa = ga; vRp = position;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGa; varying vec3 vRp;' + GLSL_NOISE)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
    {
      float u = vGa.x - ${CUFF_END.toFixed(4)}, a = vGa.y;
      vec3 rp = vRp * 60.0;
      // seam on the underside (palm side): a raised welt with two stitch rows
      float da = abs(a + 1.5708); da = min(da, abs(a + 1.5708 + 6.2832));
      float welt = 1.0 - smoothstep(0.03, 0.09, da);
      float rows = (1.0 - smoothstep(0.0, 0.012, abs(da - 0.07))) * step(0.5, fract(u * 260.0));
      diffuseColor.rgb *= 1.0 - 0.28 * welt;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.26, 0.27, 0.22), rows * 0.6);
      // hem: folded edge, darker band, two stitch lines
      float hem = 1.0 - smoothstep(0.012, 0.016, u);
      diffuseColor.rgb *= 1.0 - 0.18 * hem;
      float hs = (1.0 - smoothstep(0.0, 0.0012, abs(u - 0.006))) + (1.0 - smoothstep(0.0, 0.0012, abs(u - 0.011)));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.24, 0.25, 0.2), clamp(hs, 0.0, 1.0) * step(0.5, fract(a * 40.0)) * 0.7);
      // ripstop grid and wear
      float grid = max(step(0.93, fract(rp.x * 3.0 + rp.z * 0.2)), step(0.93, fract(rp.y * 3.0)));
      diffuseColor.rgb *= 1.0 - 0.06 * grid;
      float dirt = smoothstep(0.08, 0.0, u) * (0.5 + 0.5 * gn(rp * 4.0));
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.82, 0.78, 0.7), dirt * 0.5);
      diffuseColor.rgb *= 0.92 + 0.16 * gn(rp * 2.0);
      roughnessFactor = mix(roughnessFactor, 0.92, 0.6);
    }`);
}
// glove colours: back of the hand / palm leather / knuckle guard and cuff
export function setGloveColors(back, palm, knuckle) {
  const m = handMaterials(); m.colors.back.set(back); m.colors.palm.set(palm); m.colors.knuckle.set(knuckle); m.colors.cuff.set(knuckle).lerp(new THREE.Color(back), 0.5);
  for (const t of _templates) paintGlove(t);
}

// ---------------- template (shared geometry + calibration) ----------------
const SIDES = { right: 'R', left: 'L' };
const FINGERS = ['index', 'middle', 'ring', 'pinky'];
function paintGlove(t) {
  const { colors } = handMaterials(); const col = t.geometry.attributes.color; const z = t.zones;
  const c = new THREE.Color();
  for (let i = 0; i < col.count; i++) {
    const [palm, knuck, cuff] = [z[i * 3], z[i * 3 + 1], z[i * 3 + 2]];
    c.copy(colors.back).lerp(colors.palm, palm).lerp(colors.knuckle, knuck).lerp(colors.cuff, cuff);
    col.setXYZ(i, c.r, c.g, c.b);
  }
  col.needsUpdate = true;
}
// raw: the loaded glTF scene (GearLib raw cache). Prepares a shared, glove-and-sleeve geometry once.
export function armsTemplate(raw) {
  let t = _templates.find((x) => x.raw === raw); if (t) return t;
  raw.updateMatrixWorld(true);
  let sm = null; raw.traverse((o) => { if (o.isSkinnedMesh && !sm) sm = o; }); if (!sm) return null;
  const bones = sm.skeleton.bones; const byName = (n) => raw.getObjectByName(n);
  const W = (n) => byName(n).getWorldPosition(new THREE.Vector3());
  const src = sm.geometry; const pos = src.attributes.position, nrm = src.attributes.normal, si = src.attributes.skinIndex, sw = src.attributes.skinWeight;
  const mw = sm.matrixWorld, nmw = new THREE.Matrix3().getNormalMatrix(mw), inv = mw.clone().invert(), invN = new THREE.Matrix3().getNormalMatrix(inv);
  const scaleLocal = new THREE.Vector3().setFromMatrixScale(mw).x;            // world metres per mesh unit (rest)
  const dom = (i) => { let b = 0, w = -1; for (let k = 0; k < 4; k++) { const ww = sw.getComponent(i, k); if (ww > w) { w = ww; b = si.getComponent(i, k); } } return bones[b].name; };
  // per side: wrist, forearm axis, palm normal
  const side = {};
  for (const [sd, S] of Object.entries(SIDES)) {
    const wrist = W('hand' + S), elbow = W('forearm' + S);
    const iM = W('f_index01' + S), pM = W('f_pinky01' + S), mM = W('f_middle01' + S);
    const f = mM.clone().sub(wrist).normalize();
    const thumbSide = W('thumb01' + S).sub(wrist); thumbSide.addScaledVector(f, -thumbSide.dot(f)).normalize();
    const back = sd === 'right' ? new THREE.Vector3().crossVectors(f, thumbSide) : new THREE.Vector3().crossVectors(thumbSide, f);
    side[sd] = { wrist, toElbow: elbow.clone().sub(wrist).normalize(), palmN: back.clone().negate(), knuckles: [iM, pM], fingers: f, back };
  }
  // keep the arms below the shoulder: drop triangles of the shoulder / chest
  const dropBone = /^(caucasian|clavicle|deltoid)/;
  const keep = [];
  for (let i = 0; i < pos.count; i += 3) { let ok = true; for (let k = 0; k < 3; k++) if (dropBone.test(dom(i + k))) ok = false; if (ok) keep.push(i); }
  // build the glove/sleeve geometry (non-indexed, as the source): inflate along the normal, zone colours, groups
  const P = [], N = [], UV = [], SI = [], SW = [], Z = [], C = [], A = [];
  const groups = [[], []];   // triangle starts: glove, sleeve
  const v = new THREE.Vector3(), n = new THREE.Vector3();
  // source vertices (world), then every triangle is clipped at the cuff line so the sleeve hem is a clean edge
  const VX = (j) => { const bw = new Map(); for (let q = 0; q < 4; q++) { const w = sw.getComponent(j, q); if (w > 0) bw.set(si.getComponent(j, q), (bw.get(si.getComponent(j, q)) || 0) + w); }
    return { w: v.fromBufferAttribute(pos, j).applyMatrix4(mw).clone(), n: n.fromBufferAttribute(nrm, j).applyMatrix3(nmw).normalize().clone(), uv: [src.attributes.uv.getX(j), src.attributes.uv.getY(j)], bw }; };
  const mixV = (A, B, t) => { const bw = new Map(); for (const [k, w] of A.bw) bw.set(k, w * (1 - t)); for (const [k, w] of B.bw) bw.set(k, (bw.get(k) || 0) + w * t);
    return { w: A.w.clone().lerp(B.w, t), n: A.n.clone().lerp(B.n, t).normalize(), uv: [A.uv[0] + (B.uv[0] - A.uv[0]) * t, A.uv[1] + (B.uv[1] - A.uv[1]) * t], bw }; };
  const emit = (vs, sl, s) => {
    for (const V of vs) {
      const along = V.w.clone().sub(s.wrist).dot(s.toElbow);
      // inflation by distance along the forearm: glove → thicker gauntlet → rolled sleeve hem → sleeve
      let inf = GLOVE, cuff = 0;
      if (along > -0.012) { const k1 = THREE.MathUtils.smoothstep(along, -0.012, 0.004); inf = THREE.MathUtils.lerp(GLOVE, CUFF, k1); cuff = k1; }
      let nn = V.n;
      if (sl) {
        // a loose sleeve: it hangs off the forearm (more slack underneath, grows toward the elbow), the hem is
        // gathered over the glove cuff, and the cloth bunches into soft folds around the forearm
        const u = along - CUFF_END, rad = V.w.clone().sub(s.wrist).addScaledVector(s.toElbow, -along);
        const ang = Math.atan2(rad.dot(s.back), rad.dot(new THREE.Vector3().crossVectors(s.toElbow, s.back)));
        const under = Math.max(0, -V.n.dot(s.back));                   // palm side of the forearm sags
        const base = SLEEVE + 0.010 * THREE.MathUtils.smoothstep(u, 0.0, 0.16) + 0.006 * under * THREE.MathUtils.smoothstep(u, 0.01, 0.1);
        const ph = u / 0.034 * Math.PI * 2 + 1.6 * Math.sin(ang * 2 + 0.7) + 0.8 * Math.sin(ang * 3 + u * 9);
        const amp = (0.0058 - 0.0030 * THREE.MathUtils.smoothstep(u, 0.04, 0.2)) * THREE.MathUtils.smoothstep(u, 0.004, 0.018);
        const fold = amp * (Math.sin(ph) * 0.5 + 0.5) ** 1.6;
        const hem = 0.0035 * (1 - THREE.MathUtils.smoothstep(u, 0.0, 0.012));   // rolled, doubled hem edge
        inf = base + fold + hem;
        // tilt the normal with the fold slope so the folds catch the light
        const slope = amp * 1.6 * (Math.sin(ph) * 0.5 + 0.5) ** 0.6 * Math.cos(ph) * 0.5 * (Math.PI * 2 / 0.034);
        nn = V.n.clone().addScaledVector(s.toElbow, -Math.max(-1.2, Math.min(1.2, slope))).normalize();
      }
      if (!sl && along < 0.004) {   // padded knuckle guard on the back of the hand, a thicker palm patch
        const pd0 = V.n.dot(s.palmN);
        if (pd0 < -0.35) { const seg = new THREE.Line3(s.knuckles[0], s.knuckles[1]); const cp = seg.closestPointToPoint(V.w, true, new THREE.Vector3()); inf += 0.0024 * (1 - THREE.MathUtils.smoothstep(cp.distanceTo(V.w), 0.012, 0.02)); }
        if (pd0 > 0.4 && V.w.distanceTo(s.wrist) < 0.085) inf += 0.0010;
      }
      const p = V.w.clone().addScaledVector(V.n, inf);
      const lv = p.applyMatrix4(inv), ln = nn.clone().applyMatrix3(invN).normalize();
      P.push(lv.x, lv.y, lv.z); N.push(ln.x, ln.y, ln.z); UV.push(V.uv[0], V.uv[1]);
      const top = [...V.bw.entries()].sort((x, y) => y[1] - x[1]).slice(0, 4); const sum = top.reduce((a2, e) => a2 + e[1], 0) || 1;
      for (let q = 0; q < 4; q++) { SI.push(top[q] ? top[q][0] : 0); SW.push(top[q] ? top[q][1] / sum : 0); }
      // zones: palm leather (palmar side of hand and fingers), knuckle guard (back of the hand over the knuckles)
      const pd = V.n.dot(s.palmN); const handPart = along < 0.004;
      const palm = handPart ? THREE.MathUtils.smoothstep(pd, 0.15, 0.45) : 0;
      let kn = 0;
      if (handPart && pd < -0.35) { const seg = new THREE.Line3(s.knuckles[0], s.knuckles[1]); const cp = seg.closestPointToPoint(V.w, true, new THREE.Vector3()); kn = 1 - THREE.MathUtils.smoothstep(cp.distanceTo(V.w), 0.014, 0.019); }
      Z.push(palm, kn, !sl ? cuff * 0.85 : 0); C.push(1, 1, 1);
      { const r2 = V.w.clone().sub(s.wrist).addScaledVector(s.toElbow, -along); const sgn = s === side.right ? 1 : -1;
        A.push(along, Math.atan2(r2.dot(s.back), sgn * r2.dot(new THREE.Vector3().crossVectors(s.toElbow, s.back))), sl); }
    }
    groups[sl].push(P.length / 3 - 3);
  };
  const fan = (poly, sl, s) => { for (let k = 1; k + 1 < poly.length; k++) emit([poly[0], poly[k], poly[k + 1]], sl, s); };
  for (const i of keep) {
    const vs = [VX(i), VX(i + 1), VX(i + 2)];
    const cen = vs[0].w.clone().add(vs[1].w).add(vs[2].w).divideScalar(3);
    const s = side[cen.x > 0 ? 'right' : 'left'];
    const d = vs.map((V) => V.w.clone().sub(s.wrist).dot(s.toElbow) - CUFF_END);
    if (d.every((x) => x <= 0)) { fan(vs, 0, s); continue; }
    if (d.every((x) => x > 0)) { fan(vs, 1, s); continue; }
    const lo = [], hi = [];
    for (let k = 0; k < 3; k++) {
      const A = vs[k], B = vs[(k + 1) % 3], da = d[k], db = d[(k + 1) % 3];
      (da <= 0 ? lo : hi).push(A);
      if ((da <= 0) !== (db <= 0)) { const m2 = mixV(A, B, da / (da - db)); lo.push(m2); hi.push(m2); }
    }
    fan(lo, 0, s); fan(hi, 1, s);
  }
  // reorder into two contiguous groups
  const order = [...groups[0], ...groups[1]];
  const take = (arr, w) => { const out = new Float32Array(order.length * 3 * w); order.forEach((st, t) => { for (let k = 0; k < 3 * w; k++) out[t * 3 * w + k] = arr[st * w + k]; }); return out; };
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(take(P, 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(take(N, 3), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(take(UV, 2), 2)); g.setAttribute('color', new THREE.BufferAttribute(take(C, 3), 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(take(SI, 4)), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(take(SW, 4), 4));
  const zones = take(Z, 3);
  g.setAttribute('gz', new THREE.BufferAttribute(zones, 3)); g.setAttribute('ga', new THREE.BufferAttribute(take(A, 3), 3));
  g.addGroup(0, groups[0].length * 3, 0); g.addGroup(groups[0].length * 3, groups[1].length * 3, 1);
  t = { raw, geometry: g, zones, sm: sm.name, scaleLocal };
  paintGlove(t); _templates.push(t);
  return t;
}

// ---------------- rig instance ----------------
// One pair of arms per weapon. `hands.right/left` are wrist-frame Groups to be placed (children of the weapon);
// rig.update(elbows) moves the skeleton onto them every frame.
export class ArmsRig {
  constructor(raw, sleeveMaterial) {
    const t = armsTemplate(raw); this.ok = !!t; if (!t) return;
    this.root = cloneSkinned(raw); this.root.name = 'fpArms'; this.root.scale.setScalar(ARM_SCALE);
    let sm = null; this.root.traverse((o) => { if (o.isSkinnedMesh && !sm) sm = o; if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; o.receiveShadow = false; } });
    sm.geometry = t.geometry; sm.material = [handMaterials().glove, sleeveMaterial]; this.mesh = sm;
    this.root.updateMatrixWorld(true);
    const bones = sm.skeleton.bones; this.bone = (n) => this.root.getObjectByName(n);
    this.root.traverse((b) => { if (b.isBone) b.userData.restQ = b.quaternion.clone(); });
    this.hands = { right: this.makeHand('right'), left: this.makeHand('left') };
  }
  makeHand(side) {
    const S = SIDES[side], B = (n) => (n.endsWith('_end') ? this.bone(n.slice(0, -4) + S + '_end') : this.bone(n + S)), Wp = (n) => B(n).getWorldPosition(new THREE.Vector3());
    const wrist = Wp('hand'), mM = Wp('f_middle01'), iM = Wp('f_index01'), pM = Wp('f_pinky01');
    const f = mM.clone().sub(wrist).normalize();
    const thumbSide = Wp('thumb01').sub(wrist); thumbSide.addScaledVector(f, -thumbSide.dot(f)).normalize();
    const back = side === 'right' ? new THREE.Vector3().crossVectors(f, thumbSide) : new THREE.Vector3().crossVectors(thumbSide, f);
    const palmN = back.clone().negate(); const ulnar = pM.clone().sub(iM).normalize();
    // wrist frame (world, rest) and the hand bone relative to it
    const frame = new THREE.Object3D(); placeHand(frame, wrist, f, back);
    const C = frame.matrixWorld.clone().invert().multiply(B('hand').matrixWorld);
    const hand = new THREE.Group(); hand.name = side + 'Hand';
    const parentQ = (b) => b.parent.getWorldQuaternion(new THREE.Quaternion());
    const toParent = (b, a) => a.clone().applyQuaternion(parentQ(b).invert()).normalize();
    const signedAngle = (p, c, a) => Math.atan2(new THREE.Vector3().crossVectors(p, c).dot(a), p.dot(c));
    // fingers: flex axis = finger direction × palm normal (tip moves toward the palm); rest flexion measured
    const fingers = FINGERS.map((nm) => {
      const meta = Wp('palm_' + nm), j1 = Wp('f_' + nm + '01'), j2 = Wp('f_' + nm + '02'), j3 = Wp('f_' + nm + '03'), tip = Wp('f_' + nm + '03_end');
      const dM = j1.clone().sub(meta).normalize(), d1 = j2.clone().sub(j1).normalize(), d2 = j3.clone().sub(j2).normalize(), d3 = tip.clone().sub(j3).normalize();
      const a = new THREE.Vector3().crossVectors(d1, palmN).normalize();
      const chain = [B('f_' + nm + '01'), B('f_' + nm + '02'), B('f_' + nm + '03')];
      const sgn = new THREE.Vector3().crossVectors(palmN, d1).dot(ulnar) > 0 ? 1 : -1;
      return { chain, axes: chain.map((b) => toParent(b, a)), spreadAxis: toParent(chain[0], palmN).multiplyScalar(sgn),
        rest: [signedAngle(dM, d1, a), signedAngle(d1, d2, a), signedAngle(d2, d3, a)], tipBone: B('f_' + nm + '03_end') };
    });
    // thumb: CMC flex (toward the palm) / abduction (in the palm plane) / roll; MCP and IP flex toward the pad
    const t1 = Wp('thumb01'), t2 = Wp('thumb02'), t3 = Wp('thumb03'), tt = Wp('thumb03_end');
    const dT1 = t2.clone().sub(t1).normalize(), dT2 = t3.clone().sub(t2).normalize(), dT3 = tt.clone().sub(t3).normalize();
    const pad = iM.clone().sub(t2); pad.addScaledVector(dT2, -pad.dot(dT2)).normalize(); pad.add(palmN.clone().multiplyScalar(0.6)).normalize();
    const aT = new THREE.Vector3().crossVectors(dT2, pad).normalize();
    const tc = [B('thumb01'), B('thumb02'), B('thumb03')];
    const thumb = { chain: tc, flexAxis: toParent(tc[0], new THREE.Vector3().crossVectors(dT1, palmN).normalize()), abdAxis: toParent(tc[0], palmN.clone().multiplyScalar(side === 'right' ? 1 : -1)), rollAxis: toParent(tc[0], dT1),
      axes: [null, toParent(tc[1], aT), toParent(tc[2], aT)], rest: [0, signedAngle(dT1, dT2, aT), signedAngle(dT2, dT3, aT)], tipBone: B('thumb03_end') };
    // contact radii per segment from the mesh (palmar half-thickness incl. the glove), and palm sample points
    const segR = this.measure(side, fingers, thumb, palmN);
    const toFrame = frame.matrixWorld.clone().invert();
    const knuckle = mM.clone().applyMatrix4(toFrame);
    Object.assign(hand.userData, { side, rig: this, C, fingers, thumb, segR, palmSamples: segR.palm.map((p) => p.clone().applyMatrix4(toFrame)), knuckle, pose: clonePose(POSES.relaxed),
      handBone: B('hand'), upper: B('upper_arm'), fore: B('forearm'), foreEnd: B('forearm_end') });
    // arm twist references (bone-local): elbow hinge axis for the upper arm and forearm, back of the hand for the
    // forearm and hand bones. The IK swings each bone onto its line, then rolls it so these axes line up again.
    { const up = B('upper_arm'), fo = B('forearm'), hb = B('hand');
      const dU = Wp('forearm').sub(Wp('upper_arm')).normalize(), dF = Wp('forearm_end').sub(Wp('forearm')).normalize();
      let hinge = new THREE.Vector3().crossVectors(dU, dF);
      if (hinge.length() < 0.05) hinge = new THREE.Vector3().crossVectors(dF, palmN); // straight arm: palm-facing hinge
      hinge.normalize();
      const toLocal = (bn, x) => x.clone().applyQuaternion(bn.getWorldQuaternion(new THREE.Quaternion()).invert());
      up.userData.hingeL = toLocal(up, hinge); fo.userData.hingeL = toLocal(fo, hinge); fo.userData.backL = toLocal(fo, back); hb.userData.backL = toLocal(hb, back);
      hand.userData.restBend = Math.acos(THREE.MathUtils.clamp(dU.dot(dF), -1, 1)); }
    return hand;
  }
  measure(side, fingers, thumb, palmN) {
    const sm = this.mesh, geo = sm.geometry, pos = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight; const bones = sm.skeleton.bones;
    sm.updateMatrixWorld(true); const v = new THREE.Vector3(); const byBone = new Map();
    for (let i = 0; i < pos.count; i += 2) {
      let b = 0, w = -1; for (let k = 0; k < 4; k++) { const ww = sw.getComponent(i, k); if (ww > w) { w = ww; b = si.getComponent(i, k); } }
      const bn = bones[b]; if (!byBone.has(bn)) byBone.set(bn, []); byBone.get(bn).push(v.fromBufferAttribute(pos, i).applyMatrix4(sm.matrixWorld).clone());
    }
    const segRadius = (bone, a, b) => { const pts = byBone.get(bone) || []; const ds = pts.map((p) => new THREE.Line3(a, b).closestPointToPoint(p, true, new THREE.Vector3()).distanceTo(p)).sort((x, y) => x - y); return ds.length ? ds[Math.floor(ds.length * 0.3)] : 0.008; };
    const wp = (b) => b.getWorldPosition(new THREE.Vector3());
    const out = { f: fingers.map((fg) => fg.chain.map((b, k) => segRadius(b, wp(b), wp(k < 2 ? fg.chain[k + 1] : fg.tipBone)))),
      t: thumb.chain.map((b, k) => segRadius(b, wp(b), wp(k < 2 ? thumb.chain[k + 1] : thumb.tipBone))) };
    // palm: palmar-facing surface points of the hand bone / metacarpal bones
    const S = SIDES[side]; const palmBones = ['hand', 'palm_index', 'palm_middle', 'palm_ring', 'palm_pinky'].map((n) => this.bone(n + S));
    const nrm = geo.attributes.normal; const nm = new THREE.Matrix3().getNormalMatrix(sm.matrixWorld); const n = new THREE.Vector3(); const pts = [];
    for (let i = 0; i < pos.count; i += 3) {
      let b = 0, w = -1; for (let k = 0; k < 4; k++) { const ww = sw.getComponent(i, k); if (ww > w) { w = ww; b = si.getComponent(i, k); } }
      if (!palmBones.includes(bones[b])) continue; n.fromBufferAttribute(nrm, i).applyMatrix3(nm).normalize(); if (n.dot(palmN) < 0.75) continue;
      pts.push(v.fromBufferAttribute(pos, i).applyMatrix4(sm.matrixWorld).clone());
    }
    const step = Math.max(1, Math.floor(pts.length / 24)); out.palm = pts.filter((_, i) => i % step === 0);
    return out;
  }
  // put the skeleton's hands on the wrist frames, then solve the arms toward the elbow hints (all in the space of
  // `space`, normally the weapon group)
  update(space, elbows) {
    this.root.updateMatrixWorld(true);
    for (const side of ['right', 'left']) {
      const h = this.hands[side]; if (!h.parent) continue; const ud = h.userData;
      h.updateMatrixWorld(true);
      // hand bone
      setWorld(ud.handBone, h.matrixWorld.clone().multiply(ud.C));
      // arm: elbow from the hint at forearm length from the wrist, shoulder at upper-arm length beyond it
      const wrist = ud.handBone.getWorldPosition(new THREE.Vector3());
      const L2 = ud.fore.getWorldPosition(new THREE.Vector3()).distanceTo(ud.foreEnd.getWorldPosition(new THREE.Vector3()));
      const L1 = ud.upper.getWorldPosition(new THREE.Vector3()).distanceTo(ud.fore.getWorldPosition(new THREE.Vector3()));
      const eh = elbows[side].clone().applyMatrix4(space.matrixWorld), sh = elbows[side + 'Shoulder'].clone().applyMatrix4(space.matrixWorld);
      const E = wrist.clone().add(eh.sub(wrist).normalize().multiplyScalar(L2));
      const Sp = E.clone().add(sh.sub(E).normalize().multiplyScalar(L1));
      const hingeW = new THREE.Vector3().crossVectors(E.clone().sub(Sp), wrist.clone().sub(E));
      if (hingeW.lengthSq() < 1e-8) hingeW.copy(ud.upper.userData.hingeL).applyQuaternion(ud.upper.getWorldQuaternion(_qq)); hingeW.normalize();
      const backW = ud.handBone.userData.backL.clone().applyQuaternion(ud.handBone.getWorldQuaternion(new THREE.Quaternion()));
      aimBone(ud.upper, Sp, E, ud.fore, [[ud.upper.userData.hingeL, hingeW, 1]]);
      // forearm: half way between keeping the elbow hinge and following the hand's roll (radius/ulna pronation is
      // spread along the forearm; the wrist skin takes the rest)
      aimBone(ud.fore, E, wrist, ud.foreEnd, [[ud.fore.userData.hingeL, hingeW, 0.45], [ud.fore.userData.backL, backW, 0.55]]);
      ud.handBone.updateMatrixWorld(true);
      setWorld(ud.handBone, h.matrixWorld.clone().multiply(ud.C));
    }
    this.root.updateMatrixWorld(true);
  }
}
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _qq = new THREE.Quaternion();
function setWorld(bone, world) {
  bone.parent.updateMatrixWorld(true);
  _m.copy(bone.parent.matrixWorld).invert().multiply(world); _m.decompose(bone.position, bone.quaternion, _s);
  bone.updateMatrixWorld(true);
}
// place a bone at `from` and swing it so its child lands on the line toward `to`; the forearm also takes half of the
// hand's roll so the wrist does not twist like a candy wrapper
function aimBone(bone, from, to, child, twist = null) {
  bone.quaternion.copy(bone.userData.restQ); bone.parent.updateMatrixWorld(true);
  _m.copy(bone.parent.matrixWorld).invert(); bone.position.copy(from.clone().applyMatrix4(_m)); bone.updateMatrixWorld(true);
  const cur = child.getWorldPosition(new THREE.Vector3()).sub(from).normalize(), want = to.clone().sub(from).normalize();
  const wq = bone.getWorldQuaternion(new THREE.Quaternion());
  let nq = new THREE.Quaternion().setFromUnitVectors(cur, want).multiply(wq);
  if (twist) {
    // roll about the bone so each bone-local reference axis turns toward its target (weighted mean of the angles)
    const proj = (x) => x.clone().addScaledVector(want, -x.dot(want)).normalize();
    let ang = 0, base = null;
    for (const [loc, tgt, w] of twist) {
      let a = signedAround(proj(loc.clone().applyQuaternion(nq)), proj(tgt), want);
      if (base !== null) a = base + Math.atan2(Math.sin(a - base), Math.cos(a - base)); else base = a;
      ang += a * w;
    }
    nq = new THREE.Quaternion().setFromAxisAngle(want, ang).multiply(nq);
  }
  const pq = bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert(); bone.quaternion.copy(pq.multiply(nq)); bone.updateMatrixWorld(true);
}
function signedAround(a, b, axis) { return Math.atan2(new THREE.Vector3().crossVectors(a, b).dot(axis), a.dot(b)); }

// pose → bone rotations (relative to the rest pose, about the calibrated axes)
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion();
export function setHandPose(hand, pose) {
  const ud = hand.userData;
  ud.fingers.forEach((fg, i) => {
    const [mcp, pip, dip, spread] = pose.f[i]; const tgt = [clamp(mcp, ROM.mcp), clamp(pip, ROM.pip), clamp(dip, ROM.dip)];
    fg.chain.forEach((b, k) => {
      _qa.setFromAxisAngle(fg.axes[k], tgt[k] - fg.rest[k]);
      b.quaternion.copy(_qa).multiply(b.userData.restQ);
      if (k === 0) b.quaternion.premultiply(_qb.setFromAxisAngle(fg.spreadAxis, clamp(spread, ROM.spread)));
    });
  });
  const T = ud.thumb, [cf, ca, cr, tm, ti] = pose.t;
  T.chain[0].quaternion.copy(T.chain[0].userData.restQ)
    .premultiply(_qa.setFromAxisAngle(T.rollAxis, clamp(cr, ROM.cmcRoll)))
    .premultiply(_qa.setFromAxisAngle(T.flexAxis, clamp(cf, ROM.cmcFlex)))
    .premultiply(_qa.setFromAxisAngle(T.abdAxis, clamp(ca, ROM.cmcAbd)));
  T.chain[1].quaternion.copy(_qa.setFromAxisAngle(T.axes[1], clamp(tm, ROM.tmcp) - T.rest[1])).multiply(T.chain[1].userData.restQ);
  T.chain[2].quaternion.copy(_qa.setFromAxisAngle(T.axes[2], clamp(ti, ROM.tip) - T.rest[2])).multiply(T.chain[2].userData.restQ);
  if (pose !== ud.pose) { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) ud.pose.f[i][j] = pose.f[i][j]; for (let j = 0; j < 5; j++) ud.pose.t[j] = pose.t[j]; }
  // keep the skeleton on the wrist frame (the solver reads bone positions right after posing)
  if (hand.parent) { hand.updateMatrixWorld(true); setWorld(ud.handBone, hand.matrixWorld.clone().multiply(ud.C)); }
}

// place a hand: wrist position, the direction the fingers point (wrist → knuckles) and the direction the back of the
// hand faces, both in the parent's space
export function placeHand(hand, wrist, fingersDir, backDir) {
  const z = fingersDir.clone().normalize().negate(); const y = backDir.clone(); y.addScaledVector(z, -y.dot(z)).normalize(); const x = new THREE.Vector3().crossVectors(y, z);
  hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); hand.position.copy(wrist);
  hand.updateMatrixWorld(true);
}

// ---------------- contact solver ----------------
// triangle soup in a uniform grid; distance queries for points
export class ContactField {
  constructor(cell = 0.006) { this.cell = cell; this.tris = []; this.grid = new Map(); this.caps = []; this.stamp = 0; this.marks = []; }
  key(i, j, k) { return (i * 73856093) ^ (j * 19349663) ^ (k * 83492791); }
  addMesh(mesh, toSpace, box) {
    const g = mesh.geometry, pos = g.attributes.position, idx = g.index; if (!pos) return;
    const mw = mesh.matrixWorld.clone(); if (toSpace) mw.premultiply(toSpace);
    const n = idx ? idx.count : pos.count; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < n; i += 3) {
      a.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(mw); b.fromBufferAttribute(pos, idx ? idx.getX(i + 1) : i + 1).applyMatrix4(mw); c.fromBufferAttribute(pos, idx ? idx.getX(i + 2) : i + 2).applyMatrix4(mw);
      if (box) { const tb = new THREE.Box3().setFromPoints([a, b, c]); if (!tb.intersectsBox(box)) continue; }
      this.addTri(a, b, c);
    }
  }
  addTri(a, b, c) {
    const t = this.tris.length; this.tris.push([a.clone(), b.clone(), c.clone()]); this.marks.push(0);
    const s = this.cell; const lo = [Math.min(a.x, b.x, c.x), Math.min(a.y, b.y, c.y), Math.min(a.z, b.z, c.z)].map((v) => Math.floor(v / s)); const hi = [Math.max(a.x, b.x, c.x), Math.max(a.y, b.y, c.y), Math.max(a.z, b.z, c.z)].map((v) => Math.floor(v / s));
    if ((hi[0] - lo[0] + 1) * (hi[1] - lo[1] + 1) * (hi[2] - lo[2] + 1) > 20000) return;
    for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) { const key = this.key(i, j, k); let l = this.grid.get(key); if (!l) this.grid.set(key, (l = [])); l.push(t); }
  }
  // capsule obstacle (e.g. the other hand's fingers)
  addCapsule(a, b, r) { this.caps.push([a.clone(), b.clone(), r]); }
  dist(p, maxR = 0.02) {
    const s = this.cell, n = Math.ceil(maxR / s); const ci = Math.floor(p.x / s), cj = Math.floor(p.y / s), ck = Math.floor(p.z / s);
    let best = Infinity; const st = ++this.stamp;
    for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) for (let k = ck - n; k <= ck + n; k++) {
      const l = this.grid.get(this.key(i, j, k)); if (!l) continue;
      for (const t of l) { if (this.marks[t] === st) continue; this.marks[t] = st; const d = pointTriDist(p, this.tris[t]); if (d < best) best = d; }
    }
    for (const [a, b, r] of this.caps) { const d = pointSegDist(p, a, b) - r; if (d < best) best = d; }
    return best;
  }
}
const _ab = new THREE.Vector3(), _ac = new THREE.Vector3(), _ap = new THREE.Vector3(), _bp = new THREE.Vector3(), _cp = new THREE.Vector3(), _q = new THREE.Vector3();
function pointTriDist(p, [a, b, c]) {
  // Ericson, Real-Time Collision Detection 5.1.5
  _ab.subVectors(b, a); _ac.subVectors(c, a); _ap.subVectors(p, a);
  const d1 = _ab.dot(_ap), d2 = _ac.dot(_ap); if (d1 <= 0 && d2 <= 0) return p.distanceTo(a);
  _bp.subVectors(p, b); const d3 = _ab.dot(_bp), d4 = _ac.dot(_bp); if (d3 >= 0 && d4 <= d3) return p.distanceTo(b);
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return _q.copy(a).addScaledVector(_ab, v).distanceTo(p); }
  _cp.subVectors(p, c); const d5 = _ab.dot(_cp), d6 = _ac.dot(_cp); if (d6 >= 0 && d5 <= d6) return p.distanceTo(c);
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return _q.copy(a).addScaledVector(_ac, w).distanceTo(p); }
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); return _q.copy(b).add(_bp.subVectors(c, b).multiplyScalar(w)).distanceTo(p); }
  const den = 1 / (va + vb + vc); const v = vb * den, w = vc * den; return _q.copy(a).addScaledVector(_ab, v).addScaledVector(_ac, w).distanceTo(p);
}
function pointSegDist(p, a, b) { _ab.subVectors(b, a); const t = Math.max(0, Math.min(1, _ap.subVectors(p, a).dot(_ab) / Math.max(1e-12, _ab.lengthSq()))); return _q.copy(a).addScaledVector(_ab, t).distanceTo(p); }

// world-space capsules of one digit: [{a, b, r0, r1}] for its 3 segments (fingers) or metacarpal/proximal/distal (thumb)
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
export function digitSegments(hand, d) {
  const ud = hand.userData; const g = d < 4 ? ud.fingers[d] : ud.thumb; const R = d < 4 ? ud.segR.f[d] : ud.segR.t;
  const segs = [];
  for (let k = 0; k < 3; k++) {
    const a = g.chain[k].getWorldPosition(new THREE.Vector3()); const b = (k < 2 ? g.chain[k + 1] : g.tipBone).getWorldPosition(new THREE.Vector3());
    if (k === 2) b.addScaledVector(b.clone().sub(a).normalize(), R[2] * 0.35);   // the pad reaches a little past the tip joint
    segs.push({ a, b, r0: R[k], r1: R[k] * (k === 2 ? 0.85 : 0.95) });
  }
  return segs;
}
// clearance of a segment against the field: min(distance − radius) over samples (negative = inside the surface)
function segGap(field, s, from = 0) {
  let g = Infinity;
  for (let i = 0; i <= 6; i++) { const t = from + (1 - from) * (i / 6); _a.lerpVectors(s.a, s.b, t); const r = THREE.MathUtils.lerp(s.r0, s.r1, t); const d = field.dist(_a, r + 0.006) - r; if (d < g) g = d; }
  return g;
}
export function handGaps(hand, field) {
  hand.updateMatrixWorld(true); const out = [];
  for (let d = 0; d < 5; d++) out.push(digitSegments(hand, d).map((s, k) => segGap(field, s, k === 0 ? 0.25 : 0)));
  return out;
}

// flood fill over a grid of joint values for one digit: only collision-free states connected to the seed (the free
// cell nearest `near`) are reachable, so a digit never passes through a part or ends up inside it. Returns the
// reachable values with the highest score (or null).
function floodDigit(hand, field, d, { axes, apply, score, near, eps = 0.0004, pose, global = false }) {
  const dims = axes.map((a) => a[2]); const val = (idx) => idx.map((i, k) => axes[k][0] + (axes[k][1] - axes[k][0]) * i / (dims[k] - 1));
  const key = (idx) => idx.join(',');
  const memo = new Map();
  const ev = (idx) => { const k = key(idx); if (memo.has(k)) return memo.get(k); apply(pose, val(idx)); setHandPose(hand, pose); const segs = digitSegments(hand, d); const g = segs.map((s2, k2) => segGap(field, s2, k2 === 0 ? 0.3 : 0)); const r = { free: g.every((x) => x >= eps), g, segs }; memo.set(k, r); return r; };
  const all = []; const rec = (k, idx) => { if (k === dims.length) { all.push(idx.slice()); return; } for (let i = 0; i < dims[k]; i++) { idx[k] = i; rec(k + 1, idx); } }; rec(0, []);
  all.sort((x, y) => val(x).reduce((a2, v, k) => a2 + Math.abs(v - near[k]), 0) - val(y).reduce((a2, v, k) => a2 + Math.abs(v - near[k]), 0));
  let seed = null; for (const idx of all) if (ev(idx).free) { seed = idx; break; }
  if (!seed) return null;
  if (global) { // every free cell is a candidate (the digit can be lifted round an obstacle on the way)
    let best = null, bs = -Infinity; for (const idx of all) { const r = ev(idx); if (!r.free) continue; const sc = score(val(idx), r); if (sc > bs) { bs = sc; best = idx; } }
    apply(pose, val(best)); setHandPose(hand, pose); return val(best);
  }
  const seen = new Set([key(seed)]), queue = [seed]; let best = seed, bestS = -Infinity;
  while (queue.length) {
    const idx = queue.shift(); const r = ev(idx); const sc = score(val(idx), r); if (sc > bestS) { bestS = sc; best = idx; }
    for (let k = 0; k < dims.length; k++) for (const dd of [-1, 1]) { const n2 = idx.slice(); n2[k] += dd; if (n2[k] < 0 || n2[k] >= dims[k] || seen.has(key(n2))) continue; seen.add(key(n2)); if (ev(n2).free) queue.push(n2); }
  }
  apply(pose, val(best)); setHandPose(hand, pose);
  return val(best);
}
// trigger finger: reachable index pose whose fingertip pad is closest to the trigger face point
export function aimIndex(hand, field, trigger, pose, eps = 0.0004) {
  const D2 = Math.PI / 180; const side = hand.userData.side === 'right' ? -1 : 1; // tip must stay on the hand's side of the trigger
  // pad on the trigger face; the finger must not hook round the trigger (tip past the gun's centre plane) nor reach
  // past the trigger's face
  const score = (segs, g) => { const s2 = segs[2]; const pad = s2.a.clone().lerp(s2.b, 0.6);
    const over = Math.max(0, (s2.b.x - trigger.x) * side - 0.008) + Math.max(0, trigger.z - s2.b.z - 0.006);
    return -pad.distanceTo(trigger) - 2 * over + (g[2] < 0.002 ? 0.003 : 0); };
  const v = floodDigit(hand, field, 0, { pose, global: true, near: [pose.f[0][3], pose.f[0][0], pose.f[0][1]],
    axes: [[-20 * D2, 8 * D2, 8], [-10 * D2, 75 * D2, 18], [0, 95 * D2, 16]],
    apply: (p, [sp, m, pi]) => { p.f[0][3] = sp; p.f[0][0] = m; p.f[0][1] = pi; p.f[0][2] = pi * 0.66; },
    score: (v2, r) => score(r.segs, r.g) });
  if (!v) return null;
  // local refinement on all four index joints (spread, MCP, PIP, DIP) in 2° then 1° steps, staying collision free
  const lo = [-10 * D2, 0, 0, -20 * D2], hi = [75 * D2, 100 * D2, 75 * D2, 12 * D2];
  const evalP = () => { setHandPose(hand, pose); const segs = digitSegments(hand, 0); const g = segs.map((x, k) => segGap(field, x, k === 0 ? 0.3 : 0)); return g.every((x) => x >= eps) ? score(segs, g) : -Infinity; };
  let cur = evalP();
  for (const step of [2 * D2, 1 * D2]) for (let it = 0; it < 40; it++) {
    let improved = false;
    for (let j = 0; j < 4; j++) for (const dd of [-step, step]) {
      const old = pose.f[0][j]; pose.f[0][j] = THREE.MathUtils.clamp(old + dd, lo[j], hi[j]); const sc = evalP();
      if (sc > cur + 1e-6) { cur = sc; improved = true; } else pose.f[0][j] = old;
    }
    if (!improved) break;
  }
  setHandPose(hand, pose); return pose.f[0].slice();
}

// close every digit from `start` the way a hand wraps an object (power grasp): the knuckle (MCP) closes until the
// proximal segment touches; if the fingertip meets the surface first, the outer joints curl just enough to clear it and
// the knuckle keeps closing; then the middle joint closes until its segment touches, then the last joint. Every move
// stops at the joint limits and at `limit` (the most a relaxed hand curls when nothing is in the way); contacts are
// refined to a gap of `eps` (the glove touches, nothing sinks in).
export function solveGrip(hand, field, { start = POSES.open, limit = POSES.hook, eps = 0.0004, digits = [0, 1, 2, 3, 4], thumbNear = null } = {}) {
  const pose = clonePose(hand.userData.pose);
  const report = [];
  for (const d of digits) {
    const isT = d === 4;
    const get = () => (isT ? [pose.t[0], pose.t[3], pose.t[4]] : pose.f[d].slice(0, 3));
    const set = (v) => { if (isT) { pose.t[0] = v[0]; pose.t[3] = v[1]; pose.t[4] = v[2]; } else { pose.f[d][0] = v[0]; pose.f[d][1] = v[1]; pose.f[d][2] = v[2]; } setHandPose(hand, pose); hand.updateMatrixWorld(true); };
    const st = isT ? [start.t[0], start.t[3], start.t[4]] : start.f[d].slice(0, 3);
    const lim = isT ? [limit.t[0], limit.t[3], limit.t[4]] : limit.f[d].slice(0, 3);
    if (isT) { pose.t[1] = start.t[1]; pose.t[2] = start.t[2]; } else pose.f[d][3] = start.f[d][3];
    const gaps = () => digitSegments(hand, d).map((s, k) => segGap(field, s, k === 0 ? 0.3 : 0));
    set(st);
    // configuration-space search: flood fill over (proximal, middle) joint angles with the last joint coupled to the
    // middle one (as the tendons couple them). Only collision-free states connected to the start are reachable, so a
    // finger can never pass through a part or end up inside it; of those, the most closed one that touches the most
    // wins (a wrapped finger). The sequential pass below then tightens each joint to contact.
    if (isT) {
      const v = floodDigit(hand, field, 4, { pose, near: thumbNear || [st[0], pose.t[1], st[1]],
        axes: [[-25 * D, 45 * D, 10], [-25 * D, 40 * D, 9], [-5 * D, 55 * D, 7]],
        apply: (p, [cf, ca, tm]) => { p.t[0] = Math.min(cf, lim[0]); p.t[1] = ca; p.t[3] = Math.min(tm, lim[1]); p.t[4] = Math.min(tm * 0.9, lim[2]); },
        score: (v2, r) => v2[0] + 0.6 * v2[2] + r.g.filter((x) => x < 0.0025).length * 14 * D });
      if (!v) set(st);
    } else {
      const n0 = 24, n1 = 24, R0 = isT ? [-25 * D, 45 * D] : [-10 * D, 90 * D], R1 = isT ? [-5 * D, 55 * D] : [0, 105 * D];
      const cfg = (i, j) => { const a = R0[0] + (R0[1] - R0[0]) * i / (n0 - 1), b = R1[0] + (R1[1] - R1[0]) * j / (n1 - 1); return [Math.min(a, lim[0]), Math.min(b, lim[1]), Math.min(b * (isT ? 0.9 : 0.66), lim[2])]; };
      const memo = new Map();
      const evalC = (i, j) => { const k = i * 100 + j; if (memo.has(k)) return memo.get(k); set(cfg(i, j)); const g = gaps(); const r = { free: g.every((x) => x >= eps), contacts: g.filter((x) => x < 0.0025).length }; memo.set(k, r); return r; };
      // seed: the free cell nearest the start angles
      const cells = []; for (let i = 0; i < n0; i++) for (let j = 0; j < n1; j++) { const c = cfg(i, j); cells.push([i, j, Math.abs(c[0] - st[0]) + Math.abs(c[1] - st[1])]); }
      cells.sort((x, y) => x[2] - y[2]);
      let seed = null; for (const [i, j] of cells.slice(0, 60)) if (evalC(i, j).free) { seed = [i, j]; break; }
      if (seed) {
        const seen = new Set([seed[0] * 100 + seed[1]]), queue = [seed]; let best = seed, bestS = -Infinity;
        while (queue.length) {
          const [i, j] = queue.shift(); const c = cfg(i, j), r = evalC(i, j);
          const sc = c[0] + 0.8 * c[1] + r.contacts * 14 * D - 0.45 * Math.abs(c[0] - 0.8 * c[1]); if (sc > bestS) { bestS = sc; best = [i, j]; }
          for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a2 = i + di, b2 = j + dj; if (a2 < 0 || b2 < 0 || a2 >= n0 || b2 >= n1 || seen.has(a2 * 100 + b2)) continue; seen.add(a2 * 100 + b2); if (evalC(a2, b2).free) queue.push([a2, b2]); }
        }
        set(cfg(best[0], best[1]));
      } else set(st);
    }
    const startBlocked = gaps().map((g) => g < eps);
    const step = 1.5 * D;
    // advance joints (with ratios) by one step; on contact refine back to the touching angle. → { moved, hit }
    const advance = (ratios) => {
      const cur = get(); const tgt = cur.map((v, j) => Math.min(lim[j], v + ratios[j] * step));
      if (tgt.every((v, j) => v - cur[j] < 1e-6)) return { moved: false, hit: -1 };
      set(tgt); const g = gaps(); const hit = g.findIndex((x, k) => x < eps && !startBlocked[k]);
      if (hit < 0) return { moved: true, hit: -1 };
      let lo = 0, hi = 1;
      for (let r = 0; r < 7; r++) { const mid = (lo + hi) / 2; set(cur.map((v, j) => v + (tgt[j] - v) * mid)); if (gaps().some((x, k) => x < eps && !startBlocked[k])) hi = mid; else lo = mid; }
      set(cur.map((v, j) => v + (tgt[j] - v) * lo));
      return { moved: lo > 0.02, hit };
    };
    const contact = [false, false, false];
    if (!startBlocked[0]) for (let it = 0; it < 120; it++) {               // MCP phase
      const r = advance([1, 0, 0]);
      if (r.hit === 0) { contact[0] = true; break; }
      if (r.hit > 0) { const c = advance([0, 1, 0.7]); if (!c.moved && c.hit >= 0) break; continue; }
      if (!r.moved) break;
    }
    if (!startBlocked[1]) for (let it = 0; it < 120; it++) {               // PIP phase (DIP follows, as the tendons couple them)
      const r = advance([0, 1, 0.6]);
      if (r.hit === 1) { contact[1] = true; break; }
      if (r.hit === 2) { const c = advance([0, 0, 1]); if (!c.moved) break; continue; }
      if (!r.moved) break;
    }
    if (!startBlocked[2]) for (let it = 0; it < 120; it++) {               // DIP phase
      const r = advance([0, 0, 1]); if (r.hit === 2) { contact[2] = true; break; } if (!r.moved) break;
    }
    const fin = gaps();
    report.push({ digit: ['index', 'middle', 'ring', 'little', 'thumb'][d], joints: get().map((v) => Math.round(v / D)), gaps: fin.map((v) => +(v * 1000).toFixed(1)), startBlocked: startBlocked.some(Boolean) ? startBlocked : undefined });
  }
  hand.userData.report = report;
  return pose;
}

// slide the hand along the palm normal (toward the palm) until the palm surface touches the field
export function seatPalm(hand, field, { eps = 0.0005, maxTravel = 0.03, thumbBase = false } = {}) {
  const pts = hand.userData.palmSamples;
  hand.updateMatrixWorld(true);
  const nrm = new THREE.Vector3(0, -1, 0).transformDirection(hand.matrixWorld);
  const w = new THREE.Vector3();
  const palmGap = () => { hand.updateMatrixWorld(true); let g = Infinity; for (const p of pts) { w.copy(p).applyMatrix4(hand.matrixWorld); const d = field.dist(w, 0.02); if (d < g) g = d; } return g; };
  // the thumb metacarpal is part of the palm block (it cannot bend out of the way like a finger)
  const gap = () => { let g = palmGap(); if (thumbBase) { setHandPose(hand, hand.userData.pose); g = Math.min(g, segGap(field, digitSegments(hand, 4)[0], 0.3)); } return g; };
  let moved = 0; const step = 0.0005;
  if (gap() < eps) return { moved: 0, blocked: true, gap: 0, palm: palmGap() };
  while (moved < maxTravel) { hand.position.addScaledVector(nrm, step); moved += step; if (gap() < eps) { hand.position.addScaledVector(nrm, -step); moved -= step; break; } }
  hand.updateMatrixWorld(true); setHandPose(hand, hand.userData.pose);
  return { moved: +moved.toFixed(4), gap: +gap().toFixed(4), palm: +palmGap().toFixed(4) };
}

// world-space capsules of a posed hand (to use it as an obstacle for the other hand)
export function handCapsules(hand) {
  hand.updateMatrixWorld(true); const out = [];
  for (let d = 0; d < 5; d++) for (const s of digitSegments(hand, d)) out.push([s.a, s.b, Math.max(s.r0, s.r1)]);
  return out;
}


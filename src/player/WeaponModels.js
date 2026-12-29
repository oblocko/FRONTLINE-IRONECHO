// First-person weapon models.
//  - buildRifle(): original modern carbine design built from bevelled side-profile
//    extrusions (receiver, magwell, grip, curved magazine, stock), octagonal
//    handguard with slot pattern, picatinny rail, holographic sight, light,
//    flash hider. Units: metres. Model space: muzzle toward -Z, stock toward +Z.
//  - hands: FPHands.js skinned gloves, placed per grip and closed onto the weapon by the contact solver (fitHands).
//  - buildPistolFromGLTF(): wraps the CC0 Poly Haven "service_pistol" scan.
// Each model exposes userData { mag, slide, muzzle, sightY, sightZ, leftHand, rightHand }
// consumed by WeaponSystem's animation layer.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { pbr } from '../render/TextureFactory.js';
import { cloneGun, cloneRaw, rawScene, bakedHandFit } from '../gear/GearLib.js';
import { ArmsRig, aimIndex, placeHand, seatPalm, solveGrip, setHandPose, handCapsules, ContactField, POSES, clonePose, setGloveColors, sleeveShader } from './FPHands.js';

// ---------- materials ----------
let M = null;
function mats() {
  if (M) return M;
  const stipple = pbr('fabric', { repeat: [6, 6], color: 0x2b2c2d, key: 'gunpoly' });
  stipple.roughness = 0.75; stipple.normalScale.set(0.6, 0.6);
  M = {
    anod: new THREE.MeshStandardMaterial({ color: 0x232527, metalness: 0.65, roughness: 0.36 }),
    anodDark: new THREE.MeshStandardMaterial({ color: 0x141516, metalness: 0.6, roughness: 0.5 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x3b3d40, metalness: 0.9, roughness: 0.3 }),
    poly: stipple,
    polySmooth: new THREE.MeshStandardMaterial({ color: 0x1e1f20, metalness: 0.05, roughness: 0.72 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x151515, metalness: 0, roughness: 0.92 }),
    slot: new THREE.MeshStandardMaterial({ color: 0x050505, metalness: 0.2, roughness: 0.9 }),
    mag: new THREE.MeshStandardMaterial({ color: 0x3a3830, metalness: 0.1, roughness: 0.6 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x6fa3a0, metalness: 1, roughness: 0.04, transparent: true, opacity: 0.22, depthWrite: false }),
    lens: new THREE.MeshStandardMaterial({ color: 0xd8e8ff, emissive: 0x334455, metalness: 0.5, roughness: 0.1 }),
    dot: new THREE.MeshBasicMaterial({ color: 0xff2414, toneMapped: false }),
    glove: new THREE.MeshStandardMaterial({ color: 0x2a2a24, metalness: 0, roughness: 0.85 }),
    gloveKnuckle: new THREE.MeshStandardMaterial({ color: 0x1c1c18, metalness: 0, roughness: 0.7 }),
    sleeve: pbr('camoROK', { repeat: [1.5, 1.5] }),
    cuff: new THREE.MeshStandardMaterial({ color: 0x2f3426, roughness: 0.95 }),
  };
  // sleeve on the arm mesh: its UV islands are large, so the camo repeats more there
  M.sleeveArm = M.sleeve.clone(); M.sleeveArm.onBeforeCompile = sleeveShader; M.sleeveArm.customProgramCacheKey = () => 'cshirt1'; M.sleeveArm.side = THREE.DoubleSide; syncArmSleeve();
  return M;
}

function syncArmSleeve() {
  const m = M; const a = m.sleeveArm; a.color.copy(m.sleeve.color);
  const rep = (t) => { if (!t) return null; if (!t.userData.arm) { const c = t.clone(); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(6, 6); c.needsUpdate = true; t.userData.arm = c; } return t.userData.arm; };
  a.map = rep(m.sleeve.map); a.normalMap = rep(m.sleeve.normalMap); a.needsUpdate = true;
}
// first-person sleeve look per player character: 'rok' (granite camo) or 'jacket' (dark softshell, Voss)
export function setSleeveLook(kind = 'rok') {
  const m = mats();
  if (!m._rokSleeve) m._rokSleeve = { map: m.sleeve.map, normalMap: m.sleeve.normalMap, color: m.sleeve.color.clone() };
  if (kind === 'jacket') { m.sleeve.map = null; m.sleeve.color.set(0x23262a); m.cuff.color.set(0x15171a); setGloveColors(0x232323, 0x2c2b29, 0x141414); }
  else { m.sleeve.map = m._rokSleeve.map; m.sleeve.color.copy(m._rokSleeve.color); m.cuff.color.set(0x2f3426); setGloveColors(0x262624, 0x46423a, 0x121211); }
  m.sleeve.needsUpdate = true; syncArmSleeve();
}

// ---------- geometry helpers ----------
// Side profile given as [z, y] points, extruded symmetrically along X.
function profile(pts, width, { bevel = 0.0025, segs = 2 } = {}) {
  const s = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y)));
  const b = Math.min(bevel, width * 0.3);
  const g = new THREE.ExtrudeGeometry(s, { depth: width - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: segs, curveSegments: 6 });
  g.translate(0, 0, -(width - 2 * b) / 2); g.rotateY(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}
const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
const cylZ = (r, len, z, { x = 0, y = 0, seg = 16, r2 = r, open = false } = {}) => { const g = new THREE.CylinderGeometry(r, r2, len, seg, 1, open); g.rotateX(Math.PI / 2); g.translate(x, y, z); return g; };
function mesh(geo, mat, parent) { const m = new THREE.Mesh(geo, mat); parent.add(m); return m; }
function merged(list, mat, parent) { return mesh(mergeGeometries(list.map((g) => g.index ? g.toNonIndexed() : g)), mat, parent); }

// ======================================================================
export function buildRifle(gun = 'k2c1') {
  const m = mats(); const g = new THREE.Group(); g.name = gun === 'k2c1' ? 'rifle' : gun;
  // --- upper receiver ---
  mesh(profile([[-0.205, 0.0], [0.112, 0.0], [0.112, 0.046], [0.098, 0.056], [-0.205, 0.056]], 0.052), m.anod, g);
  // --- picatinny rail (full length) + teeth ---
  const rail = [box(0.042, 0.007, 0.715, 0, 0.0595, -0.245)];
  for (let z = -0.596; z < 0.105; z += 0.0105) rail.push(box(0.05, 0.0055, 0.0052, 0, 0.0655, z));
  merged(rail, m.anod, g);
  // --- lower receiver with flared magwell ---
  mesh(profile([[-0.17, 0.0], [0.088, 0.0], [0.088, -0.018], [0.062, -0.042], [-0.02, -0.042], [-0.05, -0.038], [-0.082, -0.044],
    [-0.086, -0.074], [-0.168, -0.074], [-0.178, -0.05], [-0.176, -0.02]], 0.047), m.anod, g);
  // magwell lip
  mesh(profile([[-0.17, -0.068], [-0.084, -0.068], [-0.083, -0.078], [-0.171, -0.078]], 0.05, { bevel: 0.002 }), m.anodDark, g);
  // trigger guard (tube) + trigger
  const tg = new THREE.CatmullRomCurve3([[-0.075, -0.04], [-0.07, -0.066], [-0.045, -0.076], [0.0, -0.075], [0.022, -0.047]].map(([z, y]) => new THREE.Vector3(0, y, z)));
  mesh(new THREE.TubeGeometry(tg, 24, 0.0035, 8, false), m.anod, g);
  const trig = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.032, -0.04], [-0.03, -0.054], [-0.036, -0.066]].map(([z, y]) => new THREE.Vector3(0, y, z))), 10, 0.0028, 6, false);
  mesh(trig, m.steel, g);
  // pistol grip (stippled polymer)
  mesh(profile([[0.012, -0.040], [0.062, -0.040], [0.099, -0.150], [0.092, -0.160], [0.052, -0.160], [0.043, -0.142], [0.046, -0.125], [0.035, -0.107], [0.037, -0.088], [0.026, -0.068], [0.018, -0.052]], 0.034, { bevel: 0.006, segs: 3 }), m.poly, g);
  // --- ejection port, forward assist, controls ---
  merged([box(0.002, 0.024, 0.062, 0.0262, 0.028, -0.06)], m.slot, g);                       // port opening
  mesh(box(0.003, 0.026, 0.066, 0.0272, 0.028, -0.06), m.anodDark, g).position.x = 0.0006;   // dust cover
  mesh(cylZ(0.0085, 0.024, 0.045, { x: 0.031, y: 0.04 }), m.anod, g);                          // forward assist
  mesh(profile([[0.04, 0.04], [0.08, 0.04], [0.08, 0.052], [0.05, 0.05]], 0.012, { bevel: 0.002 }), m.anod, g).position.x = 0.024; // brass deflector
  for (const s of [-1, 1]) {
    const sel = mesh(box(0.004, 0.006, 0.022, s * 0.026, -0.012, 0.046), m.steel, g); sel.rotation.x = -0.35;   // safety selector
    mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.004, 12).rotateZ(Math.PI / 2).translate(s * 0.0245, -0.012, 0.04), m.anodDark, g);
  }
  mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.006, 12).rotateZ(Math.PI / 2).translate(0.026, -0.022, -0.07), m.anodDark, g); // mag release
  mesh(box(0.004, 0.022, 0.012, -0.026, -0.012, -0.01), m.anodDark, g);                       // bolt catch
  // charging handle (T)
  mesh(profile([[0.098, 0.04], [0.13, 0.04], [0.13, 0.054], [0.098, 0.054]], 0.016, { bevel: 0.002 }), m.anod, g);
  mesh(box(0.05, 0.01, 0.012, 0, 0.047, 0.126), m.anod, g);
  // --- buffer tube + adjustable stock ---
  mesh(cylZ(0.0155, 0.22, 0.2, { y: 0.024, seg: 20 }), m.anod, g);
  mesh(cylZ(0.019, 0.012, 0.09, { y: 0.024, seg: 20 }), m.anodDark, g);                       // castle nut
  mesh(profile([[0.165, 0.044], [0.33, 0.05], [0.345, 0.036], [0.348, -0.07], [0.336, -0.082], [0.31, -0.066], [0.252, -0.026], [0.205, -0.012], [0.165, -0.004]], 0.042, { bevel: 0.005, segs: 3 }), m.polySmooth, g);
  mesh(box(0.046, 0.12, 0.012, 0, -0.016, 0.352), m.rubber, g);                                // butt pad
  mesh(profile([[0.2, 0.05], [0.31, 0.056], [0.315, 0.068], [0.205, 0.064]], 0.03, { bevel: 0.004 }), m.polySmooth, g);   // cheek riser
  mesh(box(0.012, 0.012, 0.03, 0, -0.004, 0.19), m.anodDark, g);                               // adjust lever
  // --- handguard (octagonal, slotted) ---
  const hg = cylZ(0.035, 0.385, -0.405, { y: 0.026, seg: 8 }); hg.rotateZ(Math.PI / 8); hg.translate(0, 0, 0);
  mesh(hg, m.anod, g);
  mesh(cylZ(0.0385, 0.016, -0.208, { y: 0.026, seg: 8 }).rotateZ(Math.PI / 8), m.anodDark, g); // barrel nut collar
  const slots = [];
  for (let i = 0; i < 6; i++) {
    const z = -0.255 - i * 0.055;
    for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI, Math.PI * 0.75, -Math.PI * 0.75]) {
      const sl = new THREE.BoxGeometry(0.003, 0.0085, 0.032);
      const rr = 0.0335; sl.rotateZ(Math.PI / 2 - a); sl.translate(Math.sin(a) * rr, 0.026 + Math.cos(a) * rr, z);
      slots.push(sl);
    }
  }
  merged(slots, m.slot, g);
  // side rail sections at 3 and 9 o'clock (front)
  for (const s of [-1, 1]) {
    const sr = [box(0.006, 0.02, 0.09, s * 0.038, 0.026, -0.53)];
    for (let z = -0.57; z < -0.49; z += 0.0105) sr.push(box(0.004, 0.024, 0.005, s * 0.0415, 0.026, z));
    merged(sr, m.anod, g);
  }
  // weapon light (left) and laser/IR box (right)
  mesh(cylZ(0.0135, 0.11, -0.525, { x: -0.058, y: 0.026, seg: 18 }), m.anodDark, g);
  mesh(cylZ(0.0165, 0.03, -0.585, { x: -0.058, y: 0.026, seg: 18 }), m.anod, g);
  mesh(new THREE.CircleGeometry(0.014, 18).rotateY(Math.PI).translate(-0.058, 0.026, -0.6005), m.lens, g);
  mesh(box(0.012, 0.016, 0.03, -0.045, 0.026, -0.53), m.anodDark, g);
  mesh(profile([[-0.565, 0.012], [-0.49, 0.012], [-0.49, 0.042], [-0.56, 0.042]], 0.026, { bevel: 0.003 }), m.polySmooth, g).position.x = 0.056;
  mesh(new THREE.CircleGeometry(0.004, 10).rotateY(Math.PI).translate(0.056, 0.032, -0.5665), m.lens, g);
  // vertical foregrip
  mesh(new THREE.CylinderGeometry(0.0145, 0.0125, 0.085, 16).translate(0, -0.052, -0.455), m.poly, g);
  mesh(box(0.024, 0.01, 0.04, 0, -0.008, -0.455), m.anodDark, g);
  mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.008, 16).translate(0, -0.097, -0.455), m.rubber, g);
  // --- barrel, gas block, flash hider ---
  mesh(cylZ(0.0098, 0.13, -0.655, { y: 0.026, seg: 16 }), m.steel, g);
  mesh(cylZ(0.0128, 0.012, -0.598, { y: 0.026, seg: 16 }), m.anodDark, g);
  mesh(cylZ(0.0135, 0.058, -0.746, { y: 0.026, seg: 18 }), m.anodDark, g);
  const prongs = []; for (let i = 0; i < 4; i++) { const p = new THREE.BoxGeometry(0.003, 0.009, 0.034); p.translate(0, 0.0135, 0); p.rotateZ(i * Math.PI / 2 + Math.PI / 4); p.translate(0, 0.026, -0.755); prongs.push(p); }
  merged(prongs, m.slot, g);
  // folding back-up sights
  mesh(profile([[0.07, 0.068], [0.1, 0.068], [0.1, 0.078], [0.074, 0.076]], 0.03, { bevel: 0.002 }), m.anodDark, g);
  mesh(profile([[-0.585, 0.068], [-0.55, 0.068], [-0.555, 0.08], [-0.58, 0.078]], 0.03, { bevel: 0.002 }), m.anodDark, g);
  // QD sling points
  for (const z of [0.32, -0.25]) { const t = new THREE.TorusGeometry(0.009, 0.0022, 6, 14); t.rotateY(Math.PI / 2); t.translate(-0.03, z > 0 ? -0.03 : 0.0, z); mesh(t, m.steel, g); }

  // --- holographic sight ---
  const sight = new THREE.Group(); g.add(sight);
  const SY = 0.069; // rail top
  mesh(box(0.034, 0.008, 0.062, 0, SY + 0.004, -0.085), m.anodDark, sight);                    // mount
  mesh(profile([[-0.122, SY + 0.008], [-0.042, SY + 0.008], [-0.042, SY + 0.024], [-0.122, SY + 0.024]], 0.046, { bevel: 0.004 }), m.anod, sight); // body
  // hood: two frames + roof
  const winW = 0.04, winH = 0.03, wy = SY + 0.024;
  for (const z of [-0.118, -0.05]) {
    const fr = [box(0.005, winH + 0.006, 0.008, -winW / 2 - 0.0025, wy + winH / 2, z), box(0.005, winH + 0.006, 0.008, winW / 2 + 0.0025, wy + winH / 2, z), box(winW + 0.01, 0.005, 0.008, 0, wy + winH + 0.0025, z)];
    merged(fr, m.anod, sight);
  }
  mesh(box(winW + 0.01, 0.004, 0.076, 0, wy + winH + 0.004, -0.084), m.anod, sight);
  for (const s of [-1, 1]) mesh(box(0.0035, winH, 0.07, s * (winW / 2 + 0.003), wy + winH / 2, -0.084), m.anodDark, sight);
  mesh(new THREE.PlaneGeometry(winW, winH).translate(0, wy + winH / 2, -0.1), m.glass, sight);
  for (let i = 0; i < 3; i++) mesh(box(0.004, 0.003, 0.006, 0.026, SY + 0.016, -0.1 + i * 0.012), m.rubber, sight);  // buttons
  const dotY = wy + winH / 2;
  // EOTech reticle (65 MOA ring, four ticks, 1 MOA dot) as one textured plane; the ring is kept as an empty
  // placeholder because Weapons toggles both. Size from the EXPS3 model's own reticle: ring radius 0.115 × the
  // window width (36 mm window → 4.1 mm), ticks out to 5.1 mm.
  const dot = mesh(new THREE.PlaneGeometry(0.0122, 0.0122), reticleMaterial(), sight); dot.position.set(0, dotY, -0.099); dot.renderOrder = 10; dot.layers.set(1);
  const ring = mesh(new THREE.BufferGeometry(), m.dot, sight); ring.position.set(0, dotY, -0.0991);

  // --- curved magazine ---
  const magG = new THREE.Group(); g.add(magG);
  const front = [], back = [];
  for (let i = 0; i <= 10; i++) { const t = i / 10; const y = -0.07 - 0.18 * t; const off = 0.052 * t * t; front.push([-0.162 - off, y]); back.push([-0.091 - off * 0.8, y]); }
  const magPts = [...front, [-0.162 - 0.052 - 0.006, -0.256], [-0.091 - 0.0416 + 0.004, -0.256], ...back.reverse()];
  mesh(profile(magPts, 0.026, { bevel: 0.003 }), m.mag, magG);
  const ribs = []; for (let i = 1; i < 8; i++) { const t = i / 8.5; ribs.push(box(0.0275, 0.0035, 0.05, 0, -0.07 - 0.18 * t, -0.128 - 0.047 * t * t)); }
  merged(ribs, m.mag, magG);
  mesh(box(0.032, 0.01, 0.082, 0, -0.258, -0.172), m.rubber, magG);                            // floor plate
  magG.position.set(0, 0, 0);

  let muzzle = new THREE.Vector3(0, 0.026, -0.78), sightDrop = 0;
  const real = realK2C1(gun);
  if (real) {
    // swap the procedural body for the real K2C1 model; keep the holo sight, hands, sleeves
    const keep = new Set([sight, magG]);
    for (const c of [...g.children]) if (!keep.has(c)) g.remove(c);
    magG.clear(); magG.add(real.mag); g.add(real.body);
    // the K2C1 model has an empty trigger guard: add the trigger blade (curved, hanging from the receiver)
    if (gun === 'k2c1') mesh(profile([[-0.0165, -0.054], [-0.0075, -0.054], [-0.0085, -0.061], [-0.0115, -0.068], [-0.0155, -0.0745], [-0.0205, -0.0755], [-0.0195, -0.0705], [-0.0170, -0.0625]], 0.0062, { bevel: 0.0008 }), m.anod, g);
    sightDrop = real.railTop - SY; sight.position.y = sightDrop;
    // the M4A1 model carries its own EOTech: aim through that one (window centre measured from a rear
    // render of the model: x +1.4 mm, y 0.0622, front glass z −0.062); the K2C1 gets the separate EXPS3
    const eo = gun === 'k2c1' ? eotech(real.railTop) : null;
    if (gun === 'm4a1') {
      for (const c of [...sight.children]) if (c !== dot && c !== ring) sight.remove(c);
      sight.position.y = 0; for (const grp of [real.body, real.mag]) grp.position.x = -0.0014;   // optic on the centre line (bore 1.4 mm aside)
      dot.position.set(0, 0.0622, -0.063); ring.position.set(0, 0.0622, -0.0631); sightDrop = 0.0622 - dotY;
    } else if (eo) { for (const c of [...sight.children]) if (c !== dot && c !== ring) sight.remove(c); sight.add(eo.group); sight.position.y = 0; dot.position.set(0, eo.cy, eo.cz); ring.position.set(0, eo.cy, eo.cz - 0.0001); sightDrop = eo.cy - dotY; eo.dotZ = eo.cz; }
    muzzle = real.muzzle;
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } });
  g.userData = { mag: magG, magBaseY: 0, muzzle, sightY: dotY + sightDrop, sightZ: dot.position.z, dot, ring, optic: true };
  fitHands(g, real ? gun : 'proc_rifle', [dot, ring]);
  return g;
}

// EOTech EXPS3 (Sketchfab, CC-BY) on the rail: base on the rail top, window centre returned for the reticle.
// The model's own reticle plane is hidden; the game draws the 65 MOA ring + 1 MOA dot at the window centre.
// The model's glass used the body atlas as its colour plus KHR transmission: a grey, blurred window and an extra
// scene pass every frame. Real EOTech glass is clear with a faint blue-violet coating and a soft reflection.
const HOLO_GLASS = new THREE.MeshPhysicalMaterial({ color: 0x9fb4d8, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 0.35, specularIntensity: 0.6 });
function eotech(railTop) {
  const src = cloneRaw('eotech'); if (!src) return null;
  const grp = new THREE.Group(); grp.name = 'eotech'; grp.add(src); src.updateMatrixWorld(true);
  let glass = null; src.traverse((o) => { if (!o.isMesh) return; const n = o.material.name; if (n === 'Sight') o.visible = false; if (n === 'Holo') { glass = o; o.material = HOLO_GLASS; o.renderOrder = 2; } });
  const b = new THREE.Box3().setFromObject(src), sz = b.getSize(new THREE.Vector3());
  const s = 0.095 / sz.z; src.scale.setScalar(s);
  // the clamp jaws hang down the rail sides; the flat base between them is what sits on the rail top
  const cx = (b.min.x + b.max.x) / 2; let baseY = Infinity; const v = new THREE.Vector3();
  src.traverse((o) => { if (!o.isMesh || !o.visible) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (Math.abs(v.x - cx) < sz.x * 0.12) baseY = Math.min(baseY, v.y); } });
  if (!isFinite(baseY)) baseY = b.min.y;
  src.position.set(-cx * s, railTop - baseY * s, -0.085 - (b.min.z + b.max.z) / 2 * s);
  grp.updateMatrixWorld(true);
  const gb = glass ? new THREE.Box3().setFromObject(glass) : new THREE.Box3().setFromObject(src);
  const c = gb.getCenter(new THREE.Vector3());
  return { group: grp, cy: c.y, cz: gb.min.z - 0.002 };
}
// Holographic reticle: laser red with a pink cast, built from speckle (coherent light on the hologram film gives
// the grainy edge seen through a real EOTech), additive so it glows over dark and bright scenes alike.
let RETICLE_MAT = null;
function reticleMaterial() {
  if (RETICLE_MAT) return RETICLE_MAT;
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
  const k = N / 0.0122, cx = N / 2;   // texture px per metre; plane = 12.2 mm
  const R = 0.00413 * k, TH = 0.00052 * k, T1 = 0.00511 * k, DOT = 0.00026 * k;
  const img = x.createImageData(N, N), d = img.data; let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
    const dx = px + 0.5 - cx, dy = py + 0.5 - cx, r = Math.hypot(dx, dy);
    let a = Math.max(0, 1 - Math.abs(r - R) / TH);                                       // ring
    const ax = Math.abs(dx), ay = Math.abs(dy);
    if ((ax < TH * 0.9 && ay > R && ay < T1) || (ay < TH * 0.9 && ax > R && ax < T1)) a = Math.max(a, 1 - Math.min(ax, ay) / TH);   // ticks
    a = Math.max(a, Math.max(0, 1 - r / (DOT * 1.6)) * 1.2);                               // dot
    if (a <= 0) continue;
    const sp = 0.45 + rnd() * 0.9;                                                         // speckle
    const i = (py * N + px) * 4; const v = Math.min(1, a * sp);
    d[i] = 255; d[i + 1] = 40 + rnd() * 30; d[i + 2] = 90 + rnd() * 30; d[i + 3] = Math.round(v * 255);
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  RETICLE_MAT = new THREE.MeshBasicMaterial({ map: t, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false });
  return RETICLE_MAT;
}
// The M4A1's EOTech shares one blended atlas: both window panes are 40 % opaque pale green (stacked: a milky
// haze) and the model's own reticle plane is an opaque white ring with a ×9.7 emissive. The game draws its own
// reticle, so the panes are thinned to a faint coating and the reticle plane is cut out.
let OPTIC_MAP = null;
function clearOptic(mat) {
  mat.emissiveMap = null; mat.emissive.setHex(0); mat.emissiveIntensity = 0;
  if (!OPTIC_MAP && mat.map && mat.map.image) {
    const img = mat.map.image, w = img.width, h = img.height, c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, w, h), px = d.data;
    for (let i = 0; i < px.length; i += 4) {
      const u = (i / 4) % w / w, v = Math.floor(i / 4 / w) / h;
      if (u > 0.885 && u < 0.985 && v > 0.89 && v < 0.975) { px[i + 3] = 0; continue; }           // reticle plane
      if (px[i + 3] < 200) { px[i + 3] = 14; px[i] = 150; px[i + 1] = 170; px[i + 2] = 205; }       // window panes
    }
    x.putImageData(d, 0, 0); OPTIC_MAP = new THREE.CanvasTexture(c);
    for (const k of ['flipY', 'colorSpace', 'wrapS', 'wrapT', 'anisotropy']) OPTIC_MAP[k] = mat.map[k];
  }
  if (OPTIC_MAP) mat.map = OPTIC_MAP;
  mat.depthWrite = true; mat.alphaTest = 0.02;
}
// Real K2C1 (Sketchfab, CC-BY) in the viewmodel frame (muzzle −Z, grip centre ≈ (0,-0.1,0.055)).
// The magazine triangles are split off into their own mesh so the reload animation can drop it.
function realK2C1(name = 'k2c1') {
  const src = cloneGun(name); if (!src) return null;
  src.rotation.y = Math.PI; src.position.set(0, -0.045, 0.02); src.updateMatrixWorld(true);
  const body = new THREE.Group(), mag = new THREE.Group();
  const v = new THREE.Vector3(), c = new THREE.Vector3();
  src.traverse((o) => {
    if (!o.isMesh) return;
    const geo = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld);
    const pos = geo.attributes.position, keepA = [], magA = [];
    for (let t = 0; t < pos.count; t += 3) {
      c.set(0, 0, 0); for (let k = 0; k < 3; k++) c.add(v.fromBufferAttribute(pos, t + k)); c.divideScalar(3);
      // magazine: below the receiver, ahead of the trigger guard (viewmodel frame: z −0.15..−0.03)
      if (name === 'k2c1' && c.y > 0.045 && c.z > -0.03 && c.z < 0.09) continue;   // fixed rear aperture sight: removed (an optic rides on the rail)
      (c.y < -0.085 && c.z < -0.03 && c.z > -0.17 ? magA : keepA).push(t);
    }
    const pick = (list) => { const g2 = new THREE.BufferGeometry(); for (const [name, a] of Object.entries(geo.attributes)) { const arr = new a.array.constructor(list.length * 3 * a.itemSize); list.forEach((t, i) => { for (let k = 0; k < 3; k++) for (let j = 0; j < a.itemSize; j++) arr[(i * 3 + k) * a.itemSize + j] = a.getComponent(t + k, j); }); g2.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize, a.normalized)); } return g2; };
    const mat = o.material.clone(); if (!mat.map) { mat.color.setHex(0x1c1d1e); mat.roughness = 0.5; mat.metalness = 0.35; }
    if (name === 'm4a1' && o.material.name === 'material') clearOptic(mat);
    if (keepA.length) body.add(new THREE.Mesh(pick(keepA), mat));
    if (magA.length) mag.add(new THREE.Mesh(pick(magA), mat));
  });
  // centre the bore on x = 0: the model's barrel sits a few millimetres off its bounding-box centre, which put
  // the front sight post (and the bullet line) beside the holographic reticle when aiming
  { let sx = 0, n = 0; const vv = new THREE.Vector3();
    body.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { vv.fromBufferAttribute(p, i); if (vv.z < -0.35 && vv.z > -0.62) { sx += vv.x; n++; } } });
    const off = n ? sx / n : 0; for (const grp of [body, mag]) grp.traverse((o) => { if (o.isMesh) o.geometry.translate(-off, 0, 0); }); }
  const bb = new THREE.Box3().setFromObject(body);
  if (name === 'k2c1') return { body, mag, railTop: 0.040, muzzle: new THREE.Vector3(0, -0.005, -0.625), size: bb.getSize(new THREE.Vector3()) };
  // other carbines: measure the top of the receiver rail over the optic's footprint and the muzzle
  const ys = []; let mz = Infinity, my = 0, mn = 0; const vv = new THREE.Vector3();
  body.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { vv.fromBufferAttribute(p, i); if (Math.abs(vv.x) < 0.012 && vv.z > -0.14 && vv.z < -0.03) ys.push(vv.y); if (vv.z < mz) mz = vv.z; } });
  body.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { vv.fromBufferAttribute(p, i); if (vv.z < mz + 0.01) { my += vv.y; mn++; } } });
  ys.sort((a, b) => b - a); const railTop = ys.length ? ys[Math.floor(ys.length * 0.03)] : 0.04;
  return { body, mag, railTop, muzzle: new THREE.Vector3(0, mn ? my / mn : 0, mz - 0.005), size: bb.getSize(new THREE.Vector3()) };
}

// ======================================================================
// Hands on the weapon. Each grip is written down the way it is taught (references below), placed by its middle-finger
// knuckle, then the palm is slid onto the surface and every finger is closed until it touches (FPHands.solveGrip).
//  - rifle firing hand: web of the hand high in the grip's tang, palm on the right side, middle/ring/little wrapped
//    around the front strap, thumb over the top on the left side, index pad on the trigger face
//  - rifle support hand: modern extended grip — palm under the left side of the handguard, fingers wrapped up the
//    right side, thumb along the left side pointing at the target, the wrist slightly behind the hand
//  - pistol: thumbs-forward two-hand grip — firing hand high on the backstrap, support palm filling the left grip
//    panel, support fingers over the firing-hand fingers under the trigger guard, both thumbs forward on the left
//  - magazine change: full grip on the magazine, palm on its left face, fingers round the front, thumb behind
//  - charging handle / slide: fingers hooked over the top from the left (palm down)
const DEG = Math.PI / 180;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const GRIPS = {
  k2c1: { right: { knuckle: V3(0.022, -0.095, 0.038), rake: 0, roll: 10, pitch: 0, trigger: V3(0, -0.067, -0.026) }, left: { knuckle: V3(0.031, -0.03, -0.27), fingers: V3(0.75, 0.12, -0.5), back: V3(0.3, -0.95, 0) }, mag: { h: 0.5 }, elbowR: V3(0.15, -0.14, 0.36), elbowL: V3(-0.3, -0.2, 0.0), shoulderR: V3(0.22, -0.2, 0.7), shoulderL: V3(-0.3, -0.25, 0.4) },
  m4a1: { right: { knuckle: V3(0.022, -0.105, 0.032), rake: 10, roll: 10, pitch: 0, trigger: V3(0, -0.066, -0.033) }, left: { knuckle: V3(0.035, -0.03, -0.335), fingers: V3(0.75, 0.12, -0.5), back: V3(0.3, -0.95, 0) }, mag: { h: 0.5 }, elbowR: V3(0.15, -0.11, 0.37), elbowL: V3(-0.3, -0.2, -0.05), shoulderR: V3(0.22, -0.2, 0.7), shoulderL: V3(-0.3, -0.25, 0.4) },
  proc_rifle: { right: { knuckle: V3(0.024, -0.075, 0.02), rake: 20, roll: 0 }, left: { knuckle: V3(0.036, -0.02, -0.36), fingers: V3(0.85, 0.3, -0.3), back: V3(0.3, -0.95, 0) }, mag: { h: 0.5 }, elbowR: V3(0.17, -0.27, 0.36), elbowL: V3(-0.21, -0.25, -0.05), shoulderR: V3(0.22, -0.2, 0.7), shoulderL: V3(-0.3, -0.25, 0.4) },
  g17: { right: { knuckle: V3(0.024, -0.030, -0.008), rake: 0, roll: 10, pitch: 0, trigger: V3(0, -0.010, -0.064) }, left: { knuckle: V3(-0.026, -0.045, -0.052), fingers: V3(0.12, -0.25, -0.96), back: V3(-1, 0, 0) }, mag: { h: 0.1, base: true }, elbowR: V3(0.14, -0.1, 0.3), elbowL: V3(-0.15, -0.05, 0.28), shoulderR: V3(0.2, -0.25, 0.65), shoulderL: V3(-0.2, -0.25, 0.65) },
  proc_pistol: { right: { knuckle: V3(0.024, -0.03, -0.022), rake: 20, roll: 0 }, left: { knuckle: V3(-0.026, -0.05, -0.045), fingers: V3(0.15, -0.5, -0.85), back: V3(-1, 0, 0) }, mag: { h: 0.1, base: true }, elbowR: V3(0.14, -0.1, 0.3), elbowL: V3(-0.15, -0.05, 0.28), shoulderR: V3(0.2, -0.25, 0.65), shoulderL: V3(-0.2, -0.25, 0.65) },
};
const START_R = { f: [[0, 5 * DEG, 3 * DEG, -16 * DEG], [12 * DEG, 18 * DEG, 8 * DEG, -1 * DEG], [12 * DEG, 18 * DEG, 8 * DEG, 3 * DEG], [12 * DEG, 18 * DEG, 8 * DEG, 7 * DEG]], t: [-20 * DEG, -10 * DEG, 0, -5 * DEG, 0] };
const START_L = { f: [[0, 8 * DEG, 4 * DEG, -3 * DEG], [0, 8 * DEG, 4 * DEG, 0], [0, 8 * DEG, 4 * DEG, 3 * DEG], [0, 8 * DEG, 4 * DEG, 6 * DEG]], t: [-20 * DEG, -20 * DEG, 0, -5 * DEG, 0] };
const FIST = { f: [[85 * DEG, 100 * DEG, 70 * DEG, 0], [88 * DEG, 100 * DEG, 70 * DEG, 0], [88 * DEG, 100 * DEG, 70 * DEG, 0], [88 * DEG, 100 * DEG, 70 * DEG, 0]], t: [40 * DEG, 0, 0, 50 * DEG, 60 * DEG] };
function knuckleOffset(hand) { return hand.userData.knuckle.clone().applyQuaternion(hand.quaternion); }
function putHand(hand, knuckle, fingers, back) { placeHand(hand, V3(0, 0, 0), fingers, back); hand.position.copy(knuckle).sub(knuckleOffset(hand)); hand.updateMatrixWorld(true); }
function backOff(hand, d) { hand.position.addScaledVector(V3(0, 1, 0).applyQuaternion(hand.quaternion), d); hand.updateMatrixWorld(true); }
function fieldOf(root, skip, space = root) {
  const f = new ContactField(0.006); const ex = new Set(); for (const o of skip) o?.traverse((c) => ex.add(c));
  space.updateMatrixWorld(true); const inv = space.matrixWorld.clone().invert();
  root.traverse((o) => { if (!o.isMesh || ex.has(o) || o.isSkinnedMesh || o.isSprite) return; for (let p = o; p && p !== root; p = p.parent) if (!p.visible) return; f.addMesh(o, inv); });
  return f;
}
function fitHands(g, key, exclude = []) {
  const spec = GRIPS[key] || GRIPS.proc_rifle; const u = g.userData; const m = mats();
  g.updateMatrixWorld(true);
  // firing hand on the pistol grip
  const rig = new ArmsRig(rawScene('fparms'), m.sleeveArm); if (!rig.ok) return;
  g.add(rig.root); const right = rig.hands.right, left = rig.hands.left; g.add(right, left);
  const fit = handFit(key, spec) || solveFit(g, key, spec, exclude, right, left);
  right.position.fromArray(fit.r.p); right.quaternion.fromArray(fit.r.q);
  const rPose = fit.r.pose, rIdxOff = fit.r.off, lPose = fit.l.pose, report = fit.report;
  const gripPos = V3().fromArray(fit.l.p), gripQuat = new THREE.Quaternion().fromArray(fit.l.q);
  const magHand = fit.mag ? { pos: V3().fromArray(fit.mag.p), quat: new THREE.Quaternion().fromArray(fit.mag.q), pose: fit.mag.pose } : null;
  // hooking the charging handle / racking the slide: palm down over the top, fingers to the right
  const hookQuat = (() => { const t = new THREE.Object3D(); placeHand(t, V3(0, 0, 0), V3(1, 0, 0.25), V3(0, 1, 0)); return t.quaternion.clone(); })();
  // the wrist from the middle phalanx of the middle finger (the part that hooks) in that orientation
  const hookKnuckle = left.userData.knuckle.clone(); hookKnuckle.z -= 0.03; hookKnuckle.y -= 0.022; hookKnuckle.applyQuaternion(hookQuat);
  left.position.copy(gripPos); left.quaternion.copy(gripQuat); setHandPose(left, lPose); left.updateMatrixWorld(true);
  setHandPose(right, rPose);
  const elbows = { right: spec.elbowR.clone(), left: spec.elbowL.clone(), rightShoulder: spec.shoulderR.clone(), leftShoulder: spec.shoulderL.clone() };
  rig.update(g, elbows);
  Object.assign(u, { rightHand: right, leftHand: left, leftHandBase: gripPos.clone(), leftHandQuat: gripQuat.clone(), leftGripPose: clonePose(lPose), rightGripPose: clonePose(rPose), rightIndexOff: rIdxOff,
    leftMag: magHand, leftHook: { quat: hookQuat, wristFromHook: hookKnuckle.negate(), pose: clonePose(key.includes('pistol') || key === 'g17' ? POSES.rack : POSES.hook) },
    armsRig: rig, elbows, handReport: report });
}
// The contact solve (distance fields over every gun triangle, flood fills per digit) costs seconds of CPU, and its
// result only depends on the gun model and its GRIPS entry: it runs once and is kept for the session and, keyed by
// a hash of the spec, in localStorage for later visits.
const FIT_VER = 3, FIT_MEM = new Map();
export const handFitsSolved = () => Object.fromEntries(FIT_MEM);
const fitKey = (key, spec) => { const t = FIT_VER + key + JSON.stringify(spec); let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return `fie.handfit.${key}.${(h >>> 0).toString(36)}`; };
function handFit(key, spec) {
  const k = fitKey(key, spec); if (FIT_MEM.has(k)) return FIT_MEM.get(k);
  const baked = bakedHandFit(k); if (baked) { FIT_MEM.set(k, baked); return baked; }
  try { const v = JSON.parse(localStorage.getItem(k) || 'null'); if (v && v.r && v.l) { FIT_MEM.set(k, v); return v; } } catch { /* private mode */ }
  return null;
}
function solveFit(g, key, spec, exclude, right, left) {
  const u = g.userData;
  const field = fieldOf(g, exclude);
  { const r = spec.right.rake * DEG, up = V3(0, Math.cos(r), -Math.sin(r)), fwd = V3(0, -Math.sin(r), -Math.cos(r)), side = V3(1, 0, 0);
    const q = new THREE.Quaternion().setFromAxisAngle(up, (spec.right.roll || 0) * DEG).multiply(new THREE.Quaternion().setFromAxisAngle(side, (spec.right.pitch ?? 15) * DEG));
    putHand(right, spec.right.knuckle, fwd.applyQuaternion(q), side.clone().applyQuaternion(q)); }
  // seat the palm on the grip (the thumb's metacarpal counts as part of the palm block)
  right.userData.pose = clonePose(spec.right.start || START_R); right.userData.pose.t = [40 * DEG, 30 * DEG, 0, 10 * DEG, 9 * DEG];
  backOff(right, 0.03); const rs = seatPalm(right, field, { maxTravel: 0.07, thumbBase: true });
  const report = {};
  const rPose = solveGrip(right, field, { start: spec.right.start || START_R, limit: FIST, thumbNear: spec.right.thumbNear || [40 * DEG, 30 * DEG, 10 * DEG] });
  // trigger discipline pose (finger straight along the frame) = the solved index; firing pose = pad on the trigger face
  const rIdxOff = rPose.f[0].slice(); if (spec.right.trigger) aimIndex(right, field, spec.right.trigger, rPose);
  report.trigger = { index: rPose.f[0].map((v) => Math.round(v / DEG)), off: rIdxOff.map((v) => Math.round(v / DEG)) };
  // support hand
  putHand(left, spec.left.knuckle, spec.left.fingers.clone(), spec.left.back.clone()); backOff(left, 0.03);
  if (key === 'g17' || key === 'proc_pistol') for (const c of handCapsules(right)) field.addCapsule(...c);
  const ls = seatPalm(left, field, { maxTravel: 0.06 });
  const lPose = solveGrip(left, field, { start: spec.left.start || START_L, limit: FIST });
  Object.assign(report, { right: { seat: rs, digits: right.userData.report }, left: { seat: ls, digits: left.userData.report } });
  const gripPos = left.position.clone(), gripQuat = left.quaternion.clone();
  // magazine change grasp (solved on the magazine alone)
  let magHand = null;
  if (u.mag) {
    const mf = fieldOf(u.mag, [], g); const mb = new THREE.Box3().setFromObject(u.mag);
    if (!mb.isEmpty()) {
      const inv = g.matrixWorld.clone().invert(); mb.applyMatrix4(inv);
      if (spec.mag.base) {
        // short pistol magazine: floor plate cupped in the palm, fingers curling up its front, thumb on the side
        const k = V3((mb.min.x + mb.max.x) / 2 + 0.006, mb.min.y - 0.016, mb.min.z + 0.004);
        putHand(left, k, V3(-0.15, 0.25, -0.95), V3(-0.25, -1, 0)); backOff(left, 0.03);
      } else {
        // rifle magazine: palm on its left face, fingers round the front edge onto the right face
        const k = V3(mb.min.x - 0.009, THREE.MathUtils.lerp(mb.min.y, mb.max.y, spec.mag.h), mb.min.z - 0.003);
        putHand(left, k, V3(0.12, -0.28, -0.95), V3(-1, 0, 0)); backOff(left, 0.03);
      }
      const fld = mf;
      const ms = seatPalm(left, fld, { maxTravel: 0.06 });
      const mp = solveGrip(left, fld, { start: START_L, limit: FIST, thumbNear: [0, 0, 10 * DEG] });
      magHand = { pos: left.position.clone(), quat: left.quaternion.clone(), pose: mp };
      report.mag = { seat: ms, digits: left.userData.report };
    }
  }
  const fit = { r: { p: right.position.toArray(), q: right.quaternion.toArray(), pose: rPose, off: rIdxOff }, l: { p: gripPos.toArray(), q: gripQuat.toArray(), pose: lPose },
    mag: magHand && { p: magHand.pos.toArray(), q: magHand.quat.toArray(), pose: magHand.pose }, report };
  const k = fitKey(key, spec); FIT_MEM.set(k, fit);
  try { localStorage.setItem(k, JSON.stringify(fit)); } catch { /* quota / private mode */ }
  return fit;
}

// ======================================================================
// Modern polymer-frame service pistol (original design). Muzzle -Z, grip at origin.
export function buildPistol() {
  const m = mats(); const g = new THREE.Group(); g.name = 'pistol';
  // frame: dust cover with accessory rail, trigger guard (squared front), raked grip
  mesh(profile([[-0.165, 0.022], [0.028, 0.022], [0.034, 0.0], [0.018, -0.005], [-0.035, -0.005], [-0.05, -0.002], [-0.165, 0.002]], 0.03, { bevel: 0.003 }), m.polySmooth, g);
  const rail = [box(0.024, 0.006, 0.05, 0, -0.004, -0.13)]; for (let z = -0.15; z < -0.11; z += 0.01) rail.push(box(0.03, 0.007, 0.004, 0, -0.006, z));
  merged(rail, m.polySmooth, g);
  const tg = new THREE.CatmullRomCurve3([[-0.075, 0.0], [-0.078, -0.022], [-0.062, -0.032], [-0.02, -0.032], [-0.006, -0.008]].map(([z, y]) => new THREE.Vector3(0, y, z)));
  mesh(new THREE.TubeGeometry(tg, 20, 0.004, 8, false), m.polySmooth, g);
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.044, 0.0], [-0.046, -0.014], [-0.05, -0.022]].map(([z, y]) => new THREE.Vector3(0, y, z))), 8, 0.003, 6, false), m.anodDark, g);
  mesh(profile([[-0.03, 0.004], [0.03, 0.004], [0.052, -0.092], [0.044, -0.104], [0.0, -0.104], [-0.008, -0.09], [-0.006, -0.075], [-0.014, -0.06], [-0.012, -0.045], [-0.022, -0.03], [-0.03, -0.012]], 0.031, { bevel: 0.006, segs: 3 }), m.poly, g);
  mesh(profile([[0.03, 0.004], [0.042, 0.004], [0.05, -0.012], [0.036, -0.012]], 0.028, { bevel: 0.003 }), m.polySmooth, g); // beavertail
  const magG = new THREE.Group(); g.add(magG);
  mesh(box(0.034, 0.012, 0.05, 0, -0.106, 0.022), m.polySmooth, magG).rotation.x = -0.2;      // magazine base plate
  // slide with front/rear serrations, ejection port, sights
  const slide = new THREE.Group(); g.add(slide);
  mesh(profile([[-0.17, 0.022], [0.03, 0.022], [0.036, 0.03], [0.036, 0.048], [0.03, 0.054], [-0.164, 0.054], [-0.17, 0.046]], 0.027, { bevel: 0.0035, segs: 2 }), m.anod, slide);
  const ser = []; for (let i = 0; i < 7; i++) { ser.push(box(0.0285, 0.022, 0.0018, 0, 0.037, 0.026 - i * 0.004)); ser.push(box(0.0285, 0.02, 0.0018, 0, 0.037, -0.148 + i * 0.004)); }
  merged(ser, m.slot, slide);
  mesh(box(0.004, 0.012, 0.032, 0.012, 0.046, -0.045), m.slot, slide);                          // ejection port
  mesh(box(0.004, 0.009, 0.03, 0.0125, 0.046, -0.045), m.steel, slide).position.x = 0.0005;   // barrel hood
  mesh(cylZ(0.0062, 0.004, -0.1705, { y: 0.039, seg: 16 }), m.slot, slide);                   // muzzle bore
  mesh(new THREE.RingGeometry(0.0062, 0.0082, 16).rotateY(Math.PI).translate(0, 0.039, -0.1715), m.steel, slide);
  const rear = [box(0.022, 0.008, 0.008, 0, 0.058, 0.02)]; rear.push(box(0.004, 0.003, 0.004, -0.007, 0.0625, 0.02), box(0.004, 0.003, 0.004, 0.007, 0.0625, 0.02));
  merged(rear, m.anodDark, slide);
  mesh(box(0.004, 0.008, 0.008, 0, 0.058, -0.155), m.anodDark, slide);                         // front post
  const tri = new THREE.MeshBasicMaterial({ color: 0x8dff6a, toneMapped: false });            // tritium dots
  for (const [x, z] of [[-0.007, 0.0158], [0.007, 0.0158], [0, -0.1592]]) mesh(new THREE.CircleGeometry(0.0013, 8).translate(x, z === 0.0158 ? 0.0585 : 0.06, z), tri, slide);
  let muzzleP = new THREE.Vector3(0, 0.039, -0.19), sightY = 0.062, sightZ = 0.02;
  const real = realG17();
  if (real) {
    // swap the procedural pistol for the Glock 17 model (user-chosen, Sketchfab); keep the hands/sleeves
    const keep = new Set();
    for (const c of [...g.children]) if (!keep.has(c)) g.remove(c);
    slide.clear(); slide.add(real.slide); magG.clear(); magG.add(real.mag); g.add(real.frame, slide, magG);
    muzzleP = real.muzzle; sightY = real.sightY; sightZ = real.sightZ;
  }
  // screw-on suppressor (hidden unless the mission issues one): thread collar + matte tube with end cap
  const sup = new THREE.Group(); sup.visible = false; g.add(sup);
  const supLen = 0.155, supR = 0.0165, sz0 = muzzleP.z + 0.006;
  mesh(cylZ(0.0075, 0.012, sz0 - 0.004, { y: muzzleP.y, seg: 14 }), m.anodDark, sup);
  mesh(cylZ(supR, supLen, sz0 - 0.012 - supLen / 2, { y: muzzleP.y, seg: 24 }), m.anod, sup);
  for (const dz of [0.004, supLen - 0.004]) mesh(cylZ(supR + 0.0012, 0.006, sz0 - 0.012 - dz, { y: muzzleP.y, seg: 24 }), m.anodDark, sup);
  mesh(cylZ(0.005, 0.002, sz0 - 0.013 - supLen, { y: muzzleP.y, seg: 12 }), m.slot, sup);
  g.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; } });
  g.userData = { mag: magG, magBaseY: 0, slide, slideAxis: 'z', slideBase: 0, muzzle: muzzleP, sightY, sightZ,
    suppressor: sup, suppressedMuzzle: new THREE.Vector3(muzzleP.x, muzzleP.y, sz0 - 0.014 - supLen) };
  fitHands(g, real ? 'g17' : 'proc_pistol', [sup]);
  return g;
}

// Glock 17 in the viewmodel frame (muzzle −Z, grip at the origin like the procedural pistol): slide top at y .054,
// slide rear at z .03; the magazine (modelled outside the gun) is seated in the grip.
function realG17() {
  const src = cloneRaw('g17'); if (!src) return null;
  src.rotation.y = Math.PI; src.updateMatrixWorld(true);
  const parts = {}; src.traverse((o) => { if (o.isMesh) parts[o.material.name] = o; });
  const up = parts.Upper_Material, lo = parts.Lower_Material, mg = parts.Magazine_Material; if (!up || !lo) return null;
  const bake = (o) => { const m = new THREE.Mesh(o.geometry.clone().applyMatrix4(o.matrixWorld), o.material); m.material.envMapIntensity = 0.6; return m; };
  const slideM = bake(up), frameM = bake(lo), magM = mg ? bake(mg) : new THREE.Group();
  const bs = new THREE.Box3().setFromObject(slideM), bf = new THREE.Box3().setFromObject(frameM);
  const off = new THREE.Vector3(-(bs.min.x + bs.max.x) / 2, 0.054 - bs.max.y, 0.03 - bs.max.z);
  for (const m of [slideM, frameM, magM]) m.geometry?.translate(off.x, off.y, off.z);
  bs.translate(off); bf.translate(off);
  if (mg) {
    // seat the magazine inside the grip: measure the grip's centre line (rake) from the frame mesh, tilt the
    // magazine to match and sink it so only the base plate shows under the grip
    const gp = frameM.geometry.attributes.position, yb = bf.min.y;
    const centre = (y0, y1) => { let zs = 0, n = 0, z0 = Infinity, z1 = -Infinity; for (let i = 0; i < gp.count; i++) { const y = gp.getY(i); if (y > y0 && y < y1) { const z = gp.getZ(i); z0 = Math.min(z0, z); z1 = Math.max(z1, z); n++; } } return n ? (z0 + z1) / 2 : null; };
    const zLo = centre(yb + 0.004, yb + 0.02), zHi = centre(yb + 0.06, yb + 0.075);
    // rake from the backstrap (rear edge of the grip): unaffected by the trigger guard in front
    const back = (y0, y1) => { let z1 = -Infinity; for (let i = 0; i < gp.count; i++) { const y = gp.getY(i); if (y > y0 && y < y1) z1 = Math.max(z1, gp.getZ(i)); } return z1; };
    const bLo = back(yb + 0.004, yb + 0.012), bHi = back(yb + 0.045, yb + 0.055);
    const rake = isFinite(bLo) && isFinite(bHi) ? Math.min(0.5, Math.max(0.2, Math.atan2(bLo - bHi, 0.042))) : 0.38;
    // magazine's own long axis: centroid of its lowest vs highest vertices
    const mp = magM.geometry.attributes.position; const bm = new THREE.Box3().setFromBufferAttribute(mp), h = bm.max.y - bm.min.y;
    const lo = new THREE.Vector3(), hi = new THREE.Vector3(); let nl = 0, nh = 0; const v = new THREE.Vector3();
    for (let i = 0; i < mp.count; i++) { v.fromBufferAttribute(mp, i); if (v.y < bm.min.y + h * 0.15) { lo.add(v); nl++; } else if (v.y > bm.max.y - h * 0.15) { hi.add(v); nh++; } }
    lo.divideScalar(nl || 1); hi.divideScalar(nh || 1);
    const magAxis = hi.clone().sub(lo).normalize();
    const gripAxis = new THREE.Vector3(0, Math.cos(rake), -Math.sin(rake));                      // grip leans: top toward the muzzle (−Z)
    magM.geometry.translate(-lo.x, -lo.y, -lo.z);                                                  // base-plate centre at the origin
    magM.geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(magAxis, gripAxis));
    magM.geometry.translate(0, yb - 0.006, (zLo ?? (bf.min.z + bf.max.z) / 2));
  }
  // sights: rear notch at the back of the slide top, front post at the front
  const sp = slideM.geometry.attributes.position; let rearTop = -1, frontTop = -1;
  for (let i = 0; i < sp.count; i++) { const y = sp.getY(i), z = sp.getZ(i); if (z > bs.max.z - 0.03) rearTop = Math.max(rearTop, y); if (z < bs.min.z + 0.03) frontTop = Math.max(frontTop, y); }
  return { slide: slideM, frame: frameM, mag: magM, muzzle: new THREE.Vector3(0, bs.max.y - 0.016, bs.min.z - 0.005), sightY: frontTop, sightZ: bs.max.z - 0.01, rearTop };
}

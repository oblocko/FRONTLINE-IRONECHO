// Level: Yeonseo City (fictional), Mission 02.
// Avenue "연서대로" runs north(-Z) to south(+Z). Cross streets at z = -120, -40, 40, 120
// end at barricades (x = ±56). Station exit 3 at the east sidewalk (z ≈ 22); the station
// interior is a separate enclosed area at x 300..380 entered through a stair transition.
import * as THREE from 'three';
import { wreck } from '../../render/Destruction.js';
import { pbr } from '../../render/TextureFactory.js';
import { Sky } from '../../render/Sky.js';
import { settings } from '../../core/Settings.js';
import { CityKit } from '../CityProps.js';
import { FacadeSet } from '../Facade.js';
import { buildTruck } from '../Props.js';
import { YeonseoBackdrop } from './YeonseoBackdrop.js';
import { YeonseoStreet } from './YeonseoStreet.js';
import { buildCar, TYPES, carColor } from '../korea/Cars.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const CITY = {
  bounds: { minX: -60, maxX: 392, minZ: -225, maxZ: 222 },
  cross: [-120, -40, 40, 120], avenueHalf: 12, walk: 4,
  stationExit: V(14.5, 0, 22), station: { x0: 300, x1: 380, z0: -45, z1: 45, pit: [358, 370] },
};

export class YeonseoCity {
  constructor(game) { this.game = game; this.dark = 0; }
  async build() {
    const g = this.game, w = g.world, scene = g.renderer.scene, C = CITY;
    w.bounds = { ...C.bounds };
    const S = C.station;
    w.setTerrain((x, z) => (x > S.pit[0] && x < S.pit[1] && z > S.z0 && z < S.z1 ? -1.3 : 0), () => 'concrete');
    this.hf = w.heightFn;
    this.kit = new CityKit(g);
    this.atmosphere();
    this.ground();
    this.buildings();
    g.renderer.camera.far = 3200; g.renderer.camera.updateProjectionMatrix();   // the mountain ring stands at 1.9-2.8 km
    this.backdrop = new YeonseoBackdrop(g, { bounds: { minX: -86, maxX: 86, minZ: -228, maxZ: 225 }, avoid: [{ minX: 280, maxX: 400, minZ: -60, maxZ: 60 }] }); this.backdrop.build();
    this.streetFurniture();
    this.street = new YeonseoStreet(g, this); this.street.build(this.rows, C);
    this.wrecks();
    this.buildStation();
    this.buildOverpass(165);
    this.truck = buildTruck(); scene.add(this.truck);
  }

  atmosphere() {
    const g = this.game, scene = g.renderer.scene;
    scene.fog = new THREE.FogExp2(0x8c8a84, 0.0058);   // half-hidden at ~140 m (was ~80 m: the streets closed in like a dream)
    scene.environment = g.renderer.envMap; scene.environmentIntensity = 0.45;
    this.sky = new Sky(scene, { zenith: 0x6d747c, horizon: 0xa9a49a, stars: 0, sunDir: [-0.3, 0.45, 0.6], sunColor: 0xd8d0c0, sunSize: 0.9996 });
    this.hemi = new THREE.HemisphereLight(0xb4b8bc, 0x5a554c, 1.25); scene.add(this.hemi);
    const sun = new THREE.DirectionalLight(0xe8dcc8, 1.6); const sh = settings.data.graphics.shadows;
    sun.castShadow = sh !== 'off'; const size = { medium: 1024, high: 2048, ultra: 4096 }[sh] || 1024;
    sun.shadow.mapSize.set(size, size); Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 260 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
    scene.add(sun); scene.add(sun.target); g.sun = sun; g.sunOffset = V(-45, 80, 60); this.sunLight = sun;
    g.renderer.renderer.toneMappingExposure = 1.0;
    g.effects.setSmokeLight(0.85);
  }

  ground() {
    const g = this.game, scene = g.renderer.scene, C = CITY, k = this.kit;
    const big = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), pbr('concrete', { repeat: [300, 300], color: 0x8e8c86, key: 'pavement' }));
    big.rotation.x = -Math.PI / 2; big.position.y = -0.01; big.receiveShadow = true; scene.add(big);
    const road = (x0, x1, z0, z1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), pbr('asphaltCity', { repeat: [(x1 - x0) / 4, (z1 - z0) / 4], color: 0x7f878f, key: `road${x0}${z0}` }));
      m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, 0.005, (z0 + z1) / 2); m.receiveShadow = true; scene.add(m); };
    road(-C.avenueHalf, C.avenueHalf, C.bounds.minZ, C.bounds.maxZ);
    for (const z of C.cross) road(-56, 56, z - 7, z + 7);
    // curbs (walkable 15 cm step) along the avenue, broken at crossings
    const curb = pbr('concrete', { color: 0xa8a69e, key: 'curb' });
    const zs = [C.bounds.minZ, ...C.cross.flatMap((z) => [z - 7, z + 7]), C.bounds.maxZ];
    for (let i = 0; i < zs.length; i += 2) for (const s of [-1, 1]) {
      const z0 = zs[i], z1 = zs[i + 1]; const m = new THREE.Mesh(new THREE.BoxGeometry(C.walk, 0.15, z1 - z0), curb);
      m.position.set(s * (C.avenueHalf + C.walk / 2), 0.075, (z0 + z1) / 2); m.receiveShadow = true; scene.add(m);
      g.world.addBoxCentered(m.position, V(C.walk, 0.15, z1 - z0), { surface: 'concrete', cover: false });
    }
    // road markings
    // centre line, lane dashes, stop lines and the side streets' paint: YeonseoStreet.roadPaint
    for (const z of C.cross) { k.crosswalk(0, z - 9, 22, false); k.crosswalk(0, z + 9, 22, false); }
  }

  buildings() {
    const C = CITY, k = this.kit; let seed = 3; this.rows = [];
    k.facadeSet = new FacadeSet(this.game); k.facades = k.facadeSet.get('korea'); k.batchRoofs = true; let crosses = 0;
    const spans = [[-218, -127], [-113, -47], [-33, 33], [47, 113], [127, 215]];
    for (const [z0, z1] of spans) for (const side of [-1, 1]) {
      let z = z0; const row = [];
      while (z < z1 - 8) {
        const len = Math.min(z1 - z, 18 + ((seed * 7) % 14)); const depth = 22 + (seed % 3) * 6;
        const x = side * (C.avenueHalf + C.walk + depth / 2);
        const tall = (seed % 4 === 0) ? 48 + (seed % 5) * 6 : 14 + (seed % 4) * 5;
        // leave a gap for the station exit plaza on the east side
        if (!(side > 0 && z0 === -33 && z < 30 && z + len > 12)) row.push({ x, z: z + len / 2, w: depth, d: len - 1.2, h: tall, kind: seed % 5, seed, shopSide: [-side, 0] });
        z += len; seed++;
      }
      // 3D windows: the avenue face (above the shop band); end walls on the cross streets / the plaza gap;
      // side walls of a block that rises above its neighbour, from the neighbour's roof up
      row.forEach((b, i) => {
        // upper-floor tenants with a panel sign on the spandrel under their windows (no AC unit on those floors)
        const fl = Math.floor(b.h / 3); b.signFloors = new Set();
        // window types per building, as Korean mixed-use blocks are really built: sliding windows, ribbon windows,
        // large fixed glazing on the commercial lower floors with small residential windows above, curtain walls
        const t = (b.seed * 5 + 3) % 10;
        b.fplan = b.h >= 45 ? (b.seed % 2 ? [{ style: 'korCurtain', from: 0, to: fl }] : [{ style: 'korStrip', from: 0, to: 6 }, { style: 'korea', from: 6, to: fl }])
          : t <= 2 ? [{ style: 'korea', from: 0, to: fl }] : t <= 4 ? [{ style: 'korStrip', from: 0, to: fl }]
          : t <= 6 ? [{ style: 'korTall', from: 0, to: 5 }, { style: 'korea', from: 5, to: fl }] : t === 7 ? [{ style: 'korTall', from: 0, to: 4 }, { style: 'korPunch', from: 4, to: fl }]
          : t === 8 ? [{ style: 'korStrip', from: 0, to: 5 }, { style: 'korPunch', from: 5, to: fl }] : b.h >= 24 ? [{ style: 'korCurtain', from: 0, to: fl }] : [{ style: 'korStrip', from: 0, to: fl }];
        const curtain = b.fplan[0].style === 'korCurtain';
        b.stair = !curtain && b.h < 45 && b.seed % 10 < 7;
        b.rooftop = { green: b.h < 45 && (b.seed * 3) % 10 < 6, okt: b.h <= 24 && b.seed % 4 === 1, solar: b.seed % 8 === 3, cross: b.h < 45 && b.h > 18 && b.seed % 17 === 5 && crosses++ < 2,
          rail: b.seed % 5 === 2 || b.h >= 45, duct: b.seed % 6 === 0 };
        // big lit tenant boards on steel frames on some roofs, facing the avenue (clinics, academies, halls)
        if (!b.rooftop.okt && !b.rooftop.solar && !b.rooftop.duct && b.h < 45 && b.seed % 3 === 0) {
          const BB = [['연서 웨딩홀', '#b0123a', 'heavy'], ['바른 정형외과', '#1d3f8a', 'gothic'], ['대치 수학학원', '#c8141a', 'heavy'], ['튼튼 요양병원', '#1d6a3a', 'dohyeon'], ['한빛 치과', '#00708a', 'gothic'], ['연서 산부인과', '#8a2a6a', 'gothic']];
          const [name, col, font] = BB[(b.seed >> 1) % BB.length];
          b.rooftop.billboard = b.seed % 2 ? { name, kind: 'flex', bg: col, fg: '#ffffff', font } : { name, kind: 'channel', bg: '#2a2c2e', fg: '#ffffff', ac: col, font };
        }
        if (b.h < 45 && !curtain) for (let f = 2; f < Math.min(fl - 1, 6); f++) if (((b.seed * 31 + f * 17) % 100) < 88 - f * 9) b.signFloors.add(f);   // 3F-6F, thinning out upward
        const faces = [{ n: [-side, 0], startFloor: 2, ac: (f) => (b.signFloors.has(f) ? 0 : 0.14) }];
        for (const [dz, j] of [[-1, i - 1], [1, i + 1]]) {
          const nb = row[j]; const gap = !nb || Math.abs(nb.z - b.z) > (nb.d + b.d) / 2 + 2;
          if (gap) faces.push({ n: [0, dz], startFloor: 1 }); else if (nb.h < b.h - 3) faces.push({ n: [0, dz], minY: nb.h + 1.5 });
        }
        k.building({ ...b, faces }); this.rows.push({ ...b, side, skip: faces[0].skip });
      });
    }
    // cross-street backdrops & barricade walls closing the side streets
    for (const zc of C.cross) for (const side of [-1, 1]) {
      k.building({ x: side * 72, z: zc, w: 20, d: 40, h: 30 + (seed++ % 3) * 12, kind: seed % 5, seed, faces: [{ n: [-side, 0], startFloor: 1 }], rooftop: { green: seed % 2 === 0 }, shopSide: [-side, 0] });
    }
    // station plaza building (east) behind the exit, with a set-back
    k.building({ x: 44, z: 0, w: 26, d: 26, h: 36, kind: 1, seed: 77, shopSide: [-1, 0], rooftop: {}, faces: [{ n: [-1, 0], startFloor: 2 }, { n: [0, 1], minY: 19.5 }, { n: [0, -1], startFloor: 1 }] });
    k.building({ x: 44, z: 26, w: 26, d: 14, h: 18, kind: 2, seed: 78, rooftop: { green: true, okt: true }, shopSide: [-1, 0], faces: [{ n: [-1, 0], startFloor: 1 }, { n: [0, 1], startFloor: 1 }] });
    k.facadeSet.build(); k.flushRoofs();
  }

  streetFurniture() {
    const g = this.game, p = g.props, k = this.kit, C = CITY;
    for (let z = -210; z < 215; z += 26) {
      if (C.cross.some((c) => Math.abs(z - c) < 10)) continue;
      if (!C.cross.some((c) => Math.abs(z - (c + 12.6)) < 3)) p.streetLamp(-13.5, z, { on: false });   // clear of the signal poles
      if (!C.cross.some((c) => Math.abs(z + 13 - (c - 12.6)) < 3)) p.streetLamp(13.5, z + 13, { on: false });
    }
    // signals: YeonseoStreet.signals (far-side mast arms over the lanes)
    k.busShelter(-14.2, 66, Math.PI / 2); k.busShelter(14.2, -70, -Math.PI / 2);
    this.trees = [-150, -95, -60, 0, 60, 90, 150, 180].flatMap((z) => [{ x: -14.4, z, s: 0.8 }, { x: 14.4, z: z + 9, s: 0.8 }]).filter((t) => !C.cross.some((c) => Math.abs(t.z - c) < 9) && !(t.x > 0 && Math.abs(t.z - 22) < 8));
    p.bareTrees(this.trees);
    this.exit = k.subwayEntrance(C.stationExit.x, C.stationExit.z, Math.PI / 2 * 0, '연서역 3번 출구');
    // barricades closing side streets
    for (const z of C.cross) for (const s of [-1, 1]) {
      for (let dz = -6.4; dz <= 6.41; dz += 1.6) p.jerseyBarrier(s * 52, z + dz, 0);   // continuous row of 1.57 m barriers
    }
    // evacuation checkpoint at the far south
    for (const sx of [-1, 1]) for (let x = 4.6; x <= 11.2; x += 1.6) p.jerseyBarrier(sx * x, 205, 1);   // two lanes left open for the checkpoint
    p.sandbagWall(-8, 200, 4, 3); p.sandbagWall(8, 200, 4, 3);
    p.sign(0, 207, '대피 검문소', { sub: 'EVACUATION CHECKPOINT', bg: '#2f4a33', rotY: Math.PI, w: 3, h: 1, height: 2.6 });
  }

  wrecks() {
    // Korean street cars (korea/Cars.js): the mix of a Korean avenue — sedans, SUVs, hatchbacks, a van, a taxi, a 1-ton truck
    const scene = this.game.renderer.scene, world = this.game.world; let r = 902, i = 0; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
    const mix = ['sedan', 'suv', 'sedan', 'hatch', 'compact', 'suv', 'van', 'sedan', 'taxi', 'truck', 'sedan', 'hatch', 'suv'];
    const car = (x, z, rot, { wrecked = false, dynamic = false } = {}) => {
      const type = mix[i++ % mix.length], T = TYPES[type];
      const g = buildCar(type, { color: carColor(rnd), state: wrecked ? 'burnt' : rnd() < 0.3 ? 'damaged' : 'dusty' });
      g.position.set(x, 0, z); g.rotation.y = rot; g.userData.dynamic = dynamic; if (wrecked) g.rotation.z = (rnd() - 0.5) * 0.06; scene.add(g);
      const c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot));
      g.userData.collider = world.addBoxCentered(V(x, 0.75, z), V((T.W * c + T.L * s) * 0.92, 1.5, (T.W * s + T.L * c) * 0.92), { surface: 'metal', cover: true });
      return g;
    };
    // northern traffic jam (truck must stop here)
    this.jamCar = car(-1.8, -112, 0.35, { dynamic: true }); car(4.5, -114, -0.2); car(-7.5, -109, 0.1); car(8.5, -118, 0.6, { wrecked: true });
    car(-9, -128, 0.05); car(9.5, -100, Math.PI + 0.1); car(-3, -98, Math.PI - 0.05);
    // abandoned cars down the avenue (cover)
    const spots = [[-5, -78, 0.4], [6, -70, -0.3], [-8, -55, 0.1, true], [3, -22, 1.2], [-6, -12, -0.2], [7, 8, 0.15], [-9, 30, -0.5, true], [9, 52, 0.2], [-2, 64, 1.4], [6, 90, -0.1], [-7, 104, 0.3], [5, 132, 0.6, true], [-6, 150, -0.2]];
    for (const [x, z, r, wr] of spots) car(x, z, r, { wrecked: !!wr });
    this.city_bus = null;
  }

  // ---------------- station interior (separate enclosed area) ----------------
  buildStation() {
    const g = this.game, p = g.props, scene = g.renderer.scene, w = g.world, S = CITY.station;
    const conc = pbr('concrete', { color: 0xb0aea6, key: 'stn' }); const tile = pbr('tileFloor', { color: 0xc8c6c0, repeat: [0.85, 0.85], key: 'stnfloor' });
    const wallT = pbr('tileWall', { color: 0xe4e2da, repeat: [2, 2], key: 'stnwall' }), pillarT = wallT;
    const H = 5;
    const box = (sx, sy, sz, x, y, z, mat, opts = {}) => p.box(V(sx, sy, sz), V(x, y, z), mat, opts);
    // floor (concourse + platform), ceiling, outer walls
    box(S.pit[0] - S.x0, 0.2, S.z1 - S.z0, (S.x0 + S.pit[0]) / 2, -0.1, 0, tile, { collide: false });
    const pitFloor = new THREE.Mesh(new THREE.PlaneGeometry(S.pit[1] - S.pit[0], S.z1 - S.z0), pbr('dirt', { color: 0x5a554e, key: 'ballast' })); pitFloor.rotation.x = -Math.PI / 2; pitFloor.position.set((S.pit[0] + S.pit[1]) / 2, -1.29, 0); scene.add(pitFloor);
    box(S.x1 - S.x0, 0.4, S.z1 - S.z0, (S.x0 + S.x1) / 2, H + 0.2, 0, pbr('concrete', { color: 0x8e8c86, key: 'stnceil' }), { walkable: false });
    // ceiling: rows of fluorescent fittings (dead in the blackout) and cable trays along the concourse
    { const pts = []; for (let x = 304; x < S.pit[0] - 2; x += 4.5) for (let z = S.z0 + 3; z < S.z1 - 2; z += 5) if (Math.abs(x - 334) > 1) pts.push([x, z]);
      const fit = new THREE.InstancedMesh(new THREE.BoxGeometry(0.32, 0.08, 1.25), new THREE.MeshStandardMaterial({ color: 0xd8dad6, roughness: 0.4, emissive: 0x15181a }), pts.length);
      pts.forEach(([x, z], i) => fit.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, H - 0.04, z))); scene.add(fit);
      for (const tz of [-12, 12]) p.box(V(S.pit[0] - S.x0 - 2, 0.08, 0.4), V((S.x0 + S.pit[0]) / 2, H - 0.35, tz), pbr('metal', { color: 0x7a7e80, key: 'tray' }), { collide: false });
      for (let x = 304; x < S.pit[0] - 2; x += 3) for (const tz of [-12, 12]) for (const dz of [-0.2, 0.2]) p.box(V(0.02, 0.31, 0.02), V(x, H - 0.155, tz + dz), pbr('metal', { color: 0x7a7e80, key: 'tray' }), { collide: false, cast: false }); }
    box(0.5, H, S.z1 - S.z0, S.x0, H / 2, 0, wallT); box(0.5, H, S.z1 - S.z0, S.x1, H / 2, 0, wallT);
    box(S.x1 - S.x0, H, 0.5, (S.x0 + S.x1) / 2, H / 2, S.z0, wallT); box(S.x1 - S.x0, H, 0.5, (S.x0 + S.x1) / 2, H / 2, S.z1, wallT);
    // concourse / platform divider wall with three openings
    const dx = 334;
    for (const [z0, z1] of [[S.z0, -26], [-20, -3], [3, 20], [26, S.z1]]) box(0.4, H, z1 - z0, dx, H / 2, (z0 + z1) / 2, wallT);
    // ticket gates: stainless cabinets along the walking direction, a reader and status lamp on each top, glass flaps
    // standing open (power is out) between them
    { const steel = new THREE.MeshStandardMaterial({ color: 0xb9bdc0, metalness: 0.85, roughness: 0.32 }), top = new THREE.MeshStandardMaterial({ color: 0x2a2d30, metalness: 0.3, roughness: 0.4 });
      const flap = new THREE.MeshStandardMaterial({ color: 0xa8b8bc, transparent: true, opacity: 0.35, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide });
      const lamp = new THREE.MeshStandardMaterial({ color: 0x401010, emissive: 0xff2a1a, emissiveIntensity: 0.9 });
      for (let z = -16; z <= 16; z += 2) {
        box(1.5, 1.0, 0.26, 322, 0.5, z, steel, { surface: 'metal' });
        p.box(V(1.46, 0.03, 0.22), V(322, 1.015, z), top, { collide: false });
        p.box(V(0.16, 0.012, 0.12), V(321.45, 1.035, z), new THREE.MeshStandardMaterial({ color: 0x1b5a3a, emissive: 0x0c3020, roughness: 0.3 }), { collide: false });
        p.box(V(0.05, 0.04, 0.08), V(322.68, 1.05, z), lamp, { collide: false });
        if (z < 16) for (const dz of [0.33, 1.67]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.55), flap); f.position.set(322.2, 0.8, z + dz); f.rotation.y = 0; scene.add(f); }
      } }
    // security shutter blocking the platform opening at z=0 (raised by the player)
    this.shutter = box(0.15, H, 6, dx + 0.1, H / 2, 0, pbr('corrugated', { color: 0x8a8c88, key: 'shutter' }), { surface: 'metal' }); this.shutter.userData.dynamic = true;
    // pillars on the platform
    for (let z = -36; z <= 36; z += 12) box(0.8, H, 0.8, 348, H / 2, z, pillarT);
    // platform edge strip
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.6, S.z1 - S.z0), new THREE.MeshStandardMaterial({ color: 0xc8a020, roughness: 0.8 })); edge.rotation.x = -Math.PI / 2; edge.position.set(S.pit[0] - 0.4, 0.011, 0); scene.add(edge);
    // platform screen doors (glass) along the edge
    const psd = new THREE.MeshStandardMaterial({ color: 0x9ab0b8, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.3, side: THREE.DoubleSide, depthWrite: false });
    // one door bay (z 1.5..4.5) stands open, facing the stalled car's door
    const D0 = 1.5, D1 = 4.5, px = S.pit[0] - 0.9;
    for (const [z0, z1] of [[S.z0, D0], [D1, S.z1]]) {
      const pm = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, 2.3), psd); pm.rotation.y = Math.PI / 2; pm.position.set(px, 1.15, (z0 + z1) / 2); scene.add(pm);
      w.addBox(V(px - 0.05, -2, z0), V(px + 0.05, 2.4, z1), { surface: 'metal', walkable: false, cover: false }).passBullets = true;
    }
    for (let z = S.z0 + 2; z < S.z1; z += 4) if (z < D0 - 0.2 || z > D1 + 0.2) box(0.12, 2.4, 0.12, px, 1.2, z, pbr('metal', { color: 0x9aa0a6, key: 'psd' }), { surface: 'metal' });
    for (const z of [D0, D1]) box(0.16, 2.5, 0.16, px, 1.25, z, pbr('metal', { color: 0x9aa0a6, key: 'psd' }), { surface: 'metal' });
    // the two sliding panels pushed open behind the fixed glass
    for (const [z, s2] of [[D0 - 0.75, -1], [D1 + 0.75, 1]]) { const pnl = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.2), psd); pnl.rotation.y = Math.PI / 2; pnl.position.set(px - 0.12, 1.1, z); scene.add(pnl); }
    const doorSign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.18), new THREE.MeshBasicMaterial({ color: 0x40d070, toneMapped: false })); doorSign.position.set(px - 0.081, 2.42, (D0 + D1) / 2); doorSign.rotation.y = -Math.PI / 2; scene.add(doorSign);
    const hdr = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, D1 - D0), new THREE.MeshStandardMaterial({ color: 0x3a3e42, roughness: 0.6, metalness: 0.4 })); hdr.position.set(px, 2.42, (D0 + D1) / 2); scene.add(hdr);   // door header between the two posts
    // emergency gangway plank laid from the platform edge across the pit to the car door
    const plank = pbr('metal', { color: 0x8a7a52, key: 'gangway' });
    box(362.4 - (S.pit[0] - 1.0), 0.1, 1.6, (S.pit[0] - 1.0 + 362.4) / 2, -0.05, 3, plank, { surface: 'metal' });
    for (const s2 of [-1, 1]) { box(362.4 - S.pit[0], 0.06, 0.06, (S.pit[0] + 362.4) / 2, 0.9, 3 + s2 * 0.8, pbr('metal', { color: 0xc8a020, key: 'rail' }), { surface: 'metal', collide: false }); for (const rx of [S.pit[0] + 0.05, (S.pit[0] + 362.4) / 2, 362.35]) box(0.05, 0.9, 0.05, rx, 0.45, 3 + s2 * 0.8, pbr('metal', { color: 0xc8a020, key: 'rail' }), { surface: 'metal', collide: false }); }
    for (const s2 of [-1, 1]) w.addBox(V(S.pit[0], 0, 3 + s2 * 0.8 - 0.05), V(362.4, 1.0, 3 + s2 * 0.8 + 0.05), { surface: 'metal', walkable: false, cover: false }).passBullets = true;
    // stopped train in the pit
    this.train = new THREE.Group(); scene.add(this.train);
    const tb = pbr('paintedMetal', { color: 0xc8ccd0, key: 'train' });
    for (let i = 0; i < 2; i++) {
      const cz = -18 + i * 21;
      box(3.0, 3.4, 20, 364, 0.4, cz, tb, { surface: 'metal' });
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.02, 0.3, 20.02), new THREE.MeshStandardMaterial({ color: 0x2a6ab0 })); stripe.position.set(364, 0.5, cz); scene.add(stripe);
      if (i === 1) { const door = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.0), new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 1 })); door.position.set(362.47, 0.95, 3); door.rotation.y = -Math.PI / 2; scene.add(door); }
      for (let wz = -8; wz <= 8; wz += 4) { if (i === 1 && Math.abs(cz + wz - 3) < 1.5) continue; const win = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.9), new THREE.MeshStandardMaterial({ color: 0x0c1014, roughness: 0.1, metalness: 0.4 })); win.position.set(362.48, 1.2, cz + wz); win.rotation.y = -Math.PI / 2; scene.add(win); }
    }
    // emergency lighting: few red lights + green exit signs
    this.emergency = [];
    for (const [x, z] of [[315, -30], [315, 30], [346, 0]]) { const l = new THREE.PointLight(0xff3a20, 9, 26, 2); l.position.set(x, H - 0.4, z); scene.add(l); this.emergency.push(l); }
    const exitTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 96; const x = c.getContext('2d'); x.fillStyle = '#0a8a3a'; x.fillRect(0, 0, 256, 96); x.fillStyle = '#fff'; x.font = 'bold 40px sans-serif'; x.fillText('비상구 EXIT', 18, 62); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    for (const [x, z, r] of [[300.3, 0, Math.PI / 2], [333.7, -23, -Math.PI / 2], [333.7, 23, -Math.PI / 2]]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.5), new THREE.MeshBasicMaterial({ map: exitTex, toneMapped: false })); s.position.set(x, 3.4, z); s.rotation.y = r; scene.add(s); if (x > 301) { const back = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 1.46), new THREE.MeshStandardMaterial({ color: 0xd8d8d4, roughness: 0.6 })); back.position.set(x + 0.031, 3.4, z); scene.add(back); for (const dz of [-0.55, 0.55]) { const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, H - 3.68, 5), back.material); rod.position.set(x + 0.031, (H + 3.68) / 2, z + dz); scene.add(rod); } } }
    // debris, benches, the power room charge site
    p.crate(326, -36); p.crate(327, -34.8, 0.8); this.game.propLib?.place('utility_box_02', 352.5, -40, { rotQ: 1 }); this.game.propLib?.place('metal_trash_can', 330, 8, { scale: 0.55 });
    for (let z = -30; z <= 30; z += 15) box(2.4, 0.45, 0.6, 342, 0.22, z, pbr('metal', { color: 0x6a7076, key: 'bench' }), { surface: 'metal' });
    this.chargeSite = V(353, 1.2, -40.5);
    // the station sits in the dark: an indoor acoustic zone
    w.indoorZones.push({ min: V(S.x0, -2, S.z0), max: V(S.x1, H, S.z1) });
    this.stationArrive = V(305, 0, 0); this.stationExitInside = V(302, 0, 0);
  }
  // elevated road crossing the avenue; its centre span can be dropped by script
  buildOverpass(z) {
    const g = this.game, scene = g.renderer.scene, conc = pbr('concrete', { color: 0x9c9a92, key: 'overpass' });
    this.overpass = { z, spans: [] };
    for (const [x0, x1] of [[-60, -9], [-9, 9], [9, 60]]) {
      const span = new THREE.Group(); span.position.set((x0 + x1) / 2, 7.6, z); span.userData.dynamic = true; scene.add(span);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 1.2, 12), conc); deck.castShadow = true; deck.receiveShadow = true; span.add(deck);
      for (const s of [-1, 1]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 1.0, 0.3), conc); rail.position.set(0, 1.1, s * 5.85); span.add(rail); }
      this.overpass.spans.push(span);
    }
    // box girders under each deck (they hang 0.9 m below it and travel with a span when it drops)
    for (const span of this.overpass.spans) { const len = span.children[0].geometry.parameters.width;
      for (const gz of [-3.6, 0, 3.6]) { const gd = new THREE.Mesh(new THREE.BoxGeometry(len, 0.9, 1.6), conc); gd.position.set(0, -1.05, gz); gd.castShadow = true; gd.receiveShadow = true; span.add(gd); }
      const drip = new THREE.Mesh(new THREE.BoxGeometry(len, 0.25, 0.25), conc); for (const s of [-1, 1]) { const d = drip.clone(); d.position.set(0, -0.5, s * 5.9); span.add(d); } }
    // piers: round columns carrying a cross-head beam that the girders sit on
    const colG = new THREE.CylinderGeometry(0.75, 0.75, 6.1, 20);
    for (const x of [-14.5, 14.5]) { for (const dz of [-4, 4]) { const c = new THREE.Mesh(colG, conc); c.position.set(x, 3.05, z + dz); c.castShadow = c.receiveShadow = true; scene.add(c); g.world.addBoxCentered(V(x, 3.05, z + dz), V(1.4, 6.1, 1.4), { surface: 'concrete' }); }
      g.props.box(V(1.8, 0.9, 12.4), V(x, 6.55, z), conc, { surface: 'concrete', collide: false }); }
    for (const x of [-40, 40]) g.props.box(V(2, 6.1, 8), V(x, 3.05, z), conc, { surface: 'concrete' });
  }
  collapseOverpass() {
    const g = this.game, o = this.overpass; if (o.down) return; o.down = true;
    const mid = o.spans[1]; let v = 0, rot = 0;
    for (const x of [-9, 9]) g.combat.explode(V(x, 7, o.z), { radius: 4, damage: 60, scale: 1.4, playerSafe: true });
    g.mission.every((dt) => {
      v += 15 * dt; mid.position.y = Math.max(2.0, mid.position.y - v * dt); rot = Math.min(0.22, rot + dt * 0.3); mid.rotation.z = rot;
      if (mid.position.y <= 2.0) {
        g.effects.explosion(V(0, 0.5, o.z), 1.6); g.audio.explosion(V(0, 1, o.z), 1.4); g.player.addShake(0.45);
        { const W = wreck(g); for (const x of [-8, 0, 8]) W.chunks(V(x, 1.5, o.z), { count: 20, size: 0.55, speed: 7, up: 5, mat: 'concrete' }); W.dustPuff(V(0, 0.8, o.z), 4); for (const x of [-9.5, 9.5]) { W.rebar(V(x, 7, o.z), V(-Math.sign(x), 0, 0).applyAxisAngle(V(0, 1, 0), 0), { width: 10, n: 9, len: 1.2 }); W.dustFall(V(x, 6.6, o.z), { width: 10, dur: 10, side: V(0, 0, 1) }); } }
        g.world.addBoxCentered(V(0, 1.5, o.z), V(20, 3, 12), { surface: 'concrete', cover: true });
        return false;
      }
    });
  }
  // light level for the interior (0 = outdoors, 1 = inside the station)
  setDark(v) {
    this.dark = v; const g = this.game;
    this.hemi.intensity = 1.25 * (1 - v * 0.93); this.sunLight.intensity = 1.6 * (1 - v);
    g.renderer.scene.environmentIntensity = 0.45 * (1 - v * 0.9);
    g.effects.setSmokeLight(0.85 - v * 0.6);
  }
  update(dt, t) {
    const g = this.game; this.sky.update(dt, g.renderer.camera); this.backdrop?.update(dt, t);
    for (const [i, l] of (this.emergency || []).entries()) l.intensity = 9 * (0.75 + 0.25 * Math.sin(t * 3 + i));
  }
}

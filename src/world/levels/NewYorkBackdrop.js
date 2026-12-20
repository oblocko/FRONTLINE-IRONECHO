// M07 New York: the city past the street plate. The avenue runs on north and south for 1.3 km between
// continuous frontages (shop fronts lit at street level, side streets every 80 m), the cross street runs on
// east and west; street lamps line both. Traffic keeps coming: one-way downtown (+z) like the plate's own
// cars — headlights approach from the north and turn off at the first side street (behind the corner
// block), tail lights drive away south. Red aviation lights blink on the tallest towers, and a setback
// tower with a lit crown closes the avenue view uptown. Everything lives in the skyline group, so it
// moves with it for the 32nd-floor view (where the ground is hidden: the skyline's lit street grid covers it).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Backdrop, windowTex } from '../Backdrop.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const HAZE = 0x4a5260;
const FAR = 1300;                    // how far the avenue and the cross street run on
const AVE = { x0: -9, x1: 9 }, WALK = 6, FRONT = 21;   // frontage depth stays clear of the skyline columns (|x| > 36)
const CROSS = { z0: 34, z1: 46 };
const PLATE = { x0: -160, x1: 120, z0: -160, z1: 160 };
const LANES = [-1.6, 1.6, 4.6];
const TURN_Z = -234;                 // the first side street north of the plate: approaching cars turn off here

export class NewYorkBackdrop {
  // M: the level's materials (facade[], granite, walk, asph); boxUV: the level's metre-UV box; parent: the skyline group
  constructor(game, { M, boxUV, canvasTex, parent, tallTops = [], fac }) { Object.assign(this, { game, M, boxUV, canvasTex, parent, tallTops, fac }); this.sd = 811; }
  r() { return (this.sd = (this.sd * 16807) % 2147483647) / 2147483647; }

  build() {
    const g = this.game, M = this.M, r = () => this.r();
    const bd = this.bd = new Backdrop(g, { haze: HAZE, layers: [0.5, 0.64, 0.78], low: 0.06, lowH: 80, seed: 23,
      kinds: { office: { tex: windowTex('nyland', { wall: '#1e2228', glass: '#12161c', lit: 0.42, cols: ['#ffd49a', '#d4e2ff', '#ffe6bc'], win: [0.1, 0.14, 0.8, 0.62], band: '#2a2e34', rowCorr: true }), cellW: 3.2, cellH: 3.8 } } });
    this.parent.add(bd.root);
    this.ground = new THREE.Group(); bd.root.add(this.ground);

    // ---- ground: dark blocks around the plate, roads and sidewalks on top ----
    const gm = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.85 });
    for (const [x0, x1, z0, z1] of [[-1600, 1600, -1600, PLATE.z0], [-1600, 1600, PLATE.z1, 1600], [-1600, PLATE.x0, PLATE.z0, PLATE.z1], [PLATE.x1, 1600, PLATE.z0, PLATE.z1]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), gm); m.position.set((x0 + x1) / 2, -0.03, (z0 + z1) / 2); this.ground.add(m);
    }
    const roadTex = (key, wide) => this.canvasTex(key, 256, 512, (c, W, H) => {
      c.fillStyle = '#25262a'; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 2500; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * 0.05})`; c.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
      if (wide) {   // 18 m one-way avenue (as on the plate): lane dashes at x -3.1 / 0 / 3.1, solid lines at the parking lanes (+-6.2)
        c.fillStyle = '#c8c8c4'; for (const xm of [-3.1, 0, 3.1]) for (let y = 0; y < H; y += H / 4) c.fillRect((xm + 9) / 18 * W - 1, y, 3, H / 12);
        for (const xm of [-6.2, 6.2]) c.fillRect((xm + 9) / 18 * W - 1, 0, 3, H);
      } else { c.fillStyle = '#c8c8c4'; for (let y = 0; y < H; y += H / 4) c.fillRect(W / 2 - 1, y, 3, H / 8); }
    });
    const roadMat = (tex) => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, envMap: M.nightEnv, envMapIntensity: 1.0 });
    const aveMat = roadMat(roadTex('nyroadA', true)), crossMat = roadMat(roadTex('nyroadC', false));
    const strip = (x0, x1, z0, z1, mat, along) => {   // a road plane; the texture runs along z (avenue) or x (cross street), 36 m per tile
      const L = along === 'z' ? z1 - z0 : x1 - x0; const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2);
      const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) { const u = uv.getX(i), v = uv.getY(i); if (along === 'z') uv.setXY(i, u, v * L / 36); else uv.setXY(i, v, u * L / 36); }
      const m = new THREE.Mesh(geo, mat); m.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); this.ground.add(m);
    };
    const walks = [];
    const walk = (x0, x1, z0, z1) => walks.push(this.boxUV(x1 - x0, 0.15, z1 - z0, 3, 3).translate((x0 + x1) / 2, 0.075, (z0 + z1) / 2));
    const END = FAR + 80;
    for (const [z0, z1] of [[-END, PLATE.z0], [PLATE.z1, END]]) { strip(AVE.x0, AVE.x1, z0, z1, aveMat, 'z'); walk(AVE.x0 - WALK, AVE.x0, z0, z1); walk(AVE.x1, AVE.x1 + WALK, z0, z1); }
    for (const [x0, x1] of [[-END, PLATE.x0], [PLATE.x1, END]]) { strip(x0, x1, CROSS.z0, CROSS.z1, crossMat, 'x'); walk(x0, x1, CROSS.z0 - WALK, CROSS.z0); walk(x0, x1, CROSS.z1, CROSS.z1 + WALK); }
    this.ground.add(new THREE.Mesh(mergeGeometries(walks), M.walk));

    // ---- frontage: blocks with a granite base, lit shop fronts, facade above (the level's own facade materials) ----
    const fac = M.facade.map(() => []), base = [], roofs = [], shops = [];
    const shopTex = this.canvasTex('nyshops', 1024, 128, (c, W, H) => {
      c.fillStyle = '#141416'; c.fillRect(0, 0, W, H);
      const pal = ['#c8955a', '#d8b890', '#9ab0c0', '#c07a48', '#c8c0a8', '#b86a5a', '#8ab098', '#d0a070'];
      for (let x = 0; x < W;) {
        const w = 70 + Math.random() * 90; const lit = Math.random() < 0.78; const col = pal[Math.floor(Math.random() * pal.length)];
        if (lit) { const gr = c.createLinearGradient(0, 40, 0, H); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(60,50,40,1)'); c.fillStyle = gr; c.fillRect(x + 4, 42, w - 8, H - 46); }
        else { c.fillStyle = '#26282c'; c.fillRect(x + 4, 42, w - 8, H - 46); c.fillStyle = 'rgba(120,120,120,0.35)'; for (let y = 46; y < H; y += 5) c.fillRect(x + 4, y, w - 8, 1); }   // roll-down shutter
        c.fillStyle = ['#8a1a1a', '#1a3a6a', '#1a4a2a', '#2a2a2a', '#6a4a1a'][Math.floor(Math.random() * 5)]; c.fillRect(x + 2, 12, w - 4, 24);   // sign band
        if (Math.random() < 0.7) { c.fillStyle = 'rgba(255,240,210,0.85)'; c.fillRect(x + 10, 20, (w - 20) * (0.4 + Math.random() * 0.5), 8); }   // lettering, read as a glow strip
        x += w;
      }
    }, true);
    const shopMat = new THREE.MeshStandardMaterial({ map: shopTex, emissive: 0xffffff, emissiveMap: shopTex, emissiveIntensity: 0.42, roughness: 0.4 });
    // face: the direction the shop fronts look ('+x' | '-x' | '+z' | '-z')
    const tanks = [], tankTops = [], legs = [], cornices = [], esc = [];
    const block = (x0, x1, z0, z1, h, face, near = false) => {
      const W = x1 - x0, D = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, k = Math.floor(r() * fac.length), kind = this.fac[k];
      // tall ones step back above the cornice line: 5 m from the street, 2 m from the other sides
      const sb = h >= 75 ? 6 + 15.2 * Math.max(2, Math.round((h * 0.55 - 6) / 15.2)) : h;
      fac[k].push(this.boxUV(W, sb - 6, D).translate(cx, 6 + (sb - 6) / 2, cz));
      base.push(new THREE.BoxGeometry(W, 6, D).translate(cx, 3, cz));
      const px = face[1] === 'x';   // party walls run across z (avenue rows) or across x (cross-street rows): no overhang there
      cornices.push(new THREE.BoxGeometry(px ? W + 0.8 : W - 0.04, 1.0, px ? D - 0.04 : D + 0.8).translate(cx, sb - 0.45, cz));   // crown cornice (its top clears the roof by 5 cm)
      let tx0 = x0, tx1 = x1, tz0 = z0, tz1 = z1;
      if (sb < h) {
        tx0 = x0 + (face === '-x' ? 5 : 2); tx1 = x1 - (face === '+x' ? 5 : 2); tz0 = z0 + (face === '-z' ? 5 : 2); tz1 = z1 - (face === '+z' ? 5 : 2);
        fac[k].push(this.boxUV(tx1 - tx0, h - sb, tz1 - tz0).translate((tx0 + tx1) / 2, sb + (h - sb) / 2, (tz0 + tz1) / 2));
        cornices.push(new THREE.BoxGeometry(tx1 - tx0 + 0.5, 0.8, tz1 - tz0 + 0.5).translate((tx0 + tx1) / 2, h - 0.35, (tz0 + tz1) / 2));
      }
      const TW = tx1 - tx0, TD = tz1 - tz0, tcx = (tx0 + tx1) / 2, tcz = (tz0 + tz1) / 2;
      if (h > 20) { const rh = 3 + r() * 5; roofs.push(new THREE.BoxGeometry(TW * 0.4, rh, TD * 0.3).translate(tcx + (r() - 0.5) * TW * 0.2, h + rh / 2, tcz + (r() - 0.5) * TD * 0.2)); }   // lift room, on the roof
      // a wooden water tank on its stand, at a roof corner (clear of the lift room)
      if (h < 75 && r() < 0.7) {
        const rr = 1.5 + r() * 0.8, tx = tcx + (TW / 2 - 3.5) * (r() < 0.5 ? -1 : 1), tz = tcz + (TD / 2 - 3.5) * (r() < 0.5 ? -1 : 1);
        tanks.push(new THREE.CylinderGeometry(rr, rr, 3.4, 12).translate(tx, h + 4.1, tz)); tankTops.push(new THREE.ConeGeometry(rr * 1.06, 1.2, 12).translate(tx, h + 6.4, tz));
        for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) legs.push(new THREE.BoxGeometry(0.2, 2.4, 0.2).translate(tx + lx * rr * 0.62, h + 1.2, tz + lz * rr * 0.62));
      }
      // fire escapes on the older fronts of the nearer blocks: gratings, railings and stairs on the street face
      if (near && kind.kind !== 'curtain' && (face[1] === 'x' ? D : W) >= 14) {
        const fm = 30.4 / kind.fl, alongX = face[1] === 'z', L = alongX ? W : D, nx = face === '+x' ? 1 : face === '-x' ? -1 : 0, nz = face === '+z' ? 1 : face === '-z' ? -1 : 0;
        const fx = face === '+x' ? x1 : face === '-x' ? x0 : 0, fz = face === '+z' ? z1 : face === '-z' ? z0 : 0;
        const box = (sx, sy, sz, off, y, along) => { const g2 = alongX ? new THREE.BoxGeometry(sz, sy, sx) : new THREE.BoxGeometry(sx, sy, sz); return g2.translate(alongX ? along : fx + nx * off, y, alongX ? fz + nz * off : along); };
        for (let i = 0; i < 1; i++) {
          const c = (alongX ? x0 : z0) + L * 0.5 + (r() - 0.5) * Math.max(0, L - 8);
          for (let y = 6 + fm; y < sb - 3; y += fm) {
            esc.push(box(1.2, 0.06, 6, 0.6, y, c), box(0.04, 0.9, 6, 1.18, y + 0.45, c), box(0.04, 0.04, 6, 1.18, y + 0.9, c));
            for (const d of [-3, 3]) esc.push(box(1.14, 0.9, 0.04, 0.58, y + 0.45, c + d));   // stops short of the front rail (no shared face)
            const st = box(0.7, 0.05, Math.hypot(fm, 4.4) - 0.03, 0.75, 0, 0); st.translate(alongX ? -0 : -(fx + nx * 0.75), 0, alongX ? -(fz + nz * 0.75) : 0);
            if (alongX) st.rotateZ(Math.atan2(fm, 4.4) * (Math.round((y - 6) / fm) % 2 ? 1 : -1)); else st.rotateX(Math.atan2(fm, 4.4) * (Math.round((y - 6) / fm) % 2 ? 1 : -1));
            st.translate(alongX ? c : fx + nx * 0.75, y + fm / 2, alongX ? fz + nz * 0.75 : c); esc.push(st);
          }
        }
      }
      const L = face[1] === 'x' ? D : W; const geo = new THREE.PlaneGeometry(L - 1, 4.35); const uv = geo.attributes.uv; const u0 = r();
      for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (L - 1) / 30, uv.getY(i));
      if (face === '+x') geo.rotateY(Math.PI / 2).translate(x1 + 0.05, 2.325, cz); else if (face === '-x') geo.rotateY(-Math.PI / 2).translate(x0 - 0.05, 2.325, cz);
      else if (face === '+z') geo.translate(cx, 2.325, z1 + 0.05); else geo.rotateY(Math.PI).translate(cx, 2.325, z0 - 0.05);
      shops.push(geo);
    };
    // a mix: five-storey walk-ups, pre-war mid-rises, the odd tower (more of them uptown)
    const heightAt = (z) => { const north = Math.max(0, -z) / FAR; const q = r(); return q < 0.22 ? 17 + r() * 8 : q < 0.72 ? 30 + r() * 45 : 70 + r() * 90 * (0.6 + north); };
    // one block front: several buildings 10-26 m wide, each its own height and facade; one shop-front cornice along it
    const row = (x0, x1, z0, z1, face, near) => {
      const px = face[1] === 'x', a0 = px ? z0 : x0, a1 = px ? z1 : x1;
      for (let a = a0; a < a1 - 0.01;) {
        let w = 10 + r() * 16; if (a1 - (a + w) < 9) w = a1 - a;
        const b0 = a, b1 = a + w; a = b1;
        if (px) block(x0, x1, b0, b1, heightAt(z0), face, near); else block(b0, b1, z0, z1, heightAt(0), face, near);
      }
      cornices.push(new THREE.BoxGeometry(x1 - x0 + 0.5, 0.46, z1 - z0 + 0.5).translate((x0 + x1) / 2, 6, (z0 + z1) / 2));   // 2 cm lower than the plate's own, where they meet
    };
    // the avenue: 68 m blocks, 12 m side streets
    for (const sgn of [-1, 1]) for (let a = PLATE.z1; a < FAR; a += 80) {
      const z0 = sgn < 0 ? -(a + 68) : a, z1 = sgn < 0 ? -a : a + 68;
      row(AVE.x0 - WALK - FRONT, AVE.x0 - WALK, z0, z1, '+x', a < 460);
      row(AVE.x1 + WALK, AVE.x1 + WALK + FRONT, z0, z1, '-x', a < 460);
    }
    // the cross street: 60 m blocks, 12 m streets, a 30 m avenue every fourth gap
    for (const sgn of [-1, 1]) for (let a = sgn < 0 ? -PLATE.x0 : PLATE.x1, n = 0; a < FAR; n++) {
      const len = 60, x0 = sgn < 0 ? -(a + len) : a, x1 = sgn < 0 ? -a : a + len;
      row(x0, x1, CROSS.z0 - WALK - FRONT, CROSS.z0 - WALK, '+z', n < 4);
      row(x0, x1, CROSS.z1 + WALK, CROSS.z1 + WALK + FRONT, '-z', n < 4);
      a += len + (n % 4 === 3 ? 30 : 12);
    }
    fac.forEach((L, k) => { if (L.length) bd.root.add(new THREE.Mesh(mergeGeometries(L), M.facade[k])); });
    bd.root.add(new THREE.Mesh(mergeGeometries(base), M.granite));
    bd.root.add(new THREE.Mesh(mergeGeometries(roofs), M.roof));
    bd.root.add(new THREE.Mesh(mergeGeometries(shops), shopMat));
    const ni = (l) => l.map((g2) => (g2.index ? g2.toNonIndexed() : g2));
    bd.root.add(new THREE.Mesh(mergeGeometries(ni(cornices)), M.concDark || M.roof));
    if (tanks.length) { bd.root.add(new THREE.Mesh(mergeGeometries(tanks), M.tankWood)); bd.root.add(new THREE.Mesh(mergeGeometries(tankTops), M.roof)); bd.root.add(new THREE.Mesh(mergeGeometries(legs), M.steel)); }
    if (esc.length) bd.root.add(new THREE.Mesh(mergeGeometries(ni(esc)), new THREE.MeshStandardMaterial({ color: 0x1c1c1e, metalness: 0.5, roughness: 0.6 })));

    // ---- street lamps: a pole and an arm (merged), the lamp head as a point ----
    const poles = [], heads = [];
    const lamp = (x, z, ax, az) => { poles.push(new THREE.BoxGeometry(0.2, 7.4, 0.2).translate(x, 3.7, z)); poles.push(new THREE.BoxGeometry(ax ? 2.4 : 0.12, 0.12, az ? 2.4 : 0.12).translate(x + ax * 1.2, 7.35, z + az * 1.2)); heads.push(V(x + ax * 2.3, 7.2, z + az * 2.3)); };
    for (const sgn of [-1, 1]) for (let a = PLATE.z1 + 12; a < FAR; a += 26) { lamp(AVE.x0 - 1.2, sgn * a, 1, 0); lamp(AVE.x1 + 1.2, sgn * (a + 13), -1, 0); }
    for (const sgn of [-1, 1]) for (let a = (sgn < 0 ? -PLATE.x0 : PLATE.x1) + 10; a < FAR; a += 30) { lamp(sgn * a, CROSS.z0 - 1.2, 0, 1); lamp(sgn * (a + 15), CROSS.z1 + 1.2, 0, -1); }
    this.ground.add(new THREE.Mesh(mergeGeometries(poles), new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.6, metalness: 0.4 })));
    const lampPts = new THREE.Points(new THREE.BufferGeometry().setFromPoints(heads), new THREE.PointsMaterial({ color: 0xffd09a, size: 4, sizeAttenuation: false, fog: true }));
    lampPts.frustumCulled = false; bd.root.add(lampPts);

    // ---- the uptown landmark: a setback tower with a lit crown and a spire, closing the avenue view ----
    const LX = -20, LZ = -1420;
    let y = 0; for (const [w, h] of [[64, 120], [50, 96], [38, 70], [28, 34]]) { bd.put(bd.kinds.office.mats[1], bd.boxUV(w, h, w, LX, y, LZ, 3.2, 3.8)); y += h; }
    bd.put(bd.solid(0x2c3038, 1), new THREE.BoxGeometry(18, 30, 18).translate(LX, y + 15, LZ));
    bd.put(bd.solid(0x3a3e46, 1), new THREE.CylinderGeometry(0.6, 1.8, 60, 8).translate(LX, y + 60, LZ));
    const crown = []; for (const [hw, yy] of [[14, y - 1], [9, y + 12], [9, y + 29]]) for (let i = 0; i <= 8; i++) { const t = -hw + (2 * hw * i) / 8; crown.push(V(LX + t, yy, LZ - hw - 0.5), V(LX + t, yy, LZ + hw + 0.5), V(LX - hw - 0.5, yy, LZ + t), V(LX + hw + 0.5, yy, LZ + t)); }
    bd.lights(crown, 0xffe2b0, 2.6);
    bd.blink.push(V(LX, y + 92, LZ));
    // downtown: a cluster of towers past the south end of the avenue
    for (const [x, z, w, h] of [[-70, 1420, 46, 300], [40, 1480, 40, 250], [-10, 1560, 52, 360], [90, 1380, 34, 210]]) { bd.put(bd.kinds.office.mats[2], bd.boxUV(w, h, w, x, 0, z, 3.2, 3.8)); bd.blink.push(V(x, h + 2, z)); }
    // aviation lights on the tallest towers of the skyline
    for (const p of this.tallTops) bd.blink.push(p.clone().setY(p.y + 2));
    bd.flush();

    // ---- traffic: pairs of lights, three lanes one-way downtown ----
    this.north = LANES.map((x) => ({ x, cars: [] })); this.south = LANES.map((x) => ({ x, cars: [] }));
    for (const L of this.north) for (let z = -FAR + r() * 40; z < TURN_Z - 20; z += 35 + r() * 60) L.cars.push({ z, v: 9, vmax: 9 + r() * 5, turn: 0, tx: L.x });
    for (const L of this.south) for (let z = 175 + r() * 40; z < FAR; z += 35 + r() * 70) L.cars.push({ z, v: 10, vmax: 9 + r() * 5 });
    const n = this.north.reduce((s, L) => s + L.cars.length, 0) + 12, sN = this.south.reduce((s, L) => s + L.cars.length, 0) + 12;
    const pts = (count, color) => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(count * 6), 3)); const p = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: 3, sizeAttenuation: false, fog: true })); p.frustumCulled = false; bd.root.add(p); return p; };
    this.head = pts(n, 0xfff4dc); this.tail = pts(sN, 0xff2a18);
    this.lightT = 7;
    return this;
  }

  // red: the far signals run their own cycle (offset from the plate's)
  update(dt, t) {
    this.bd.update(dt, t);
    this.lightT = (this.lightT + dt) % 40; const red = this.lightT > 26;
    const stopZ = TURN_Z - 14;
    const step = (L, lim0, wrapAt, respawn) => {
      const cs = L.cars;
      for (let i = 0; i < cs.length; i++) {
        const c = cs[i]; let lim = c.vmax;
        if (lim0) lim = Math.min(lim, lim0(c));
        for (const o of cs) if (o !== c && !o.turn && o.z > c.z && o.z - c.z < 30) lim = Math.min(lim, Math.max(0, (o.z - c.z - 7) * 0.8));
        c.v += Math.max(-6 * dt, Math.min(2.5 * dt, lim - c.v)); c.v = Math.max(0, c.v);
        if (c.turn) { c.tx += c.turn * c.v * dt; if (Math.abs(c.tx) > 60) { respawn(c); } }
        else { c.z += c.v * dt; if (c.z > wrapAt) { if (wrapAt === TURN_Z) { c.turn = L.x < 0 ? -1 : 1; c.z = TURN_Z + (L.x < 0 ? 2 : -2); c.v = Math.min(c.v, 5); } else respawn(c); } }
      }
    };
    // uptown: approach, stop for the red at the side street, then turn off behind the corner block
    for (const L of this.north) step(L, (c) => (red && !c.turn && c.z < stopZ && c.z > stopZ - 30 ? Math.max(0, (stopZ - c.z - 2) * 0.9) : c.turn ? 5 : 99), TURN_Z, (c) => {
      const minZ = Math.min(...L.cars.filter((o) => !o.turn).map((o) => o.z), TURN_Z); c.turn = 0; c.tx = L.x; c.z = Math.min(-FAR, minZ - 40 - this.r() * 40); c.v = 9;
    });
    for (const L of this.south) step(L, null, FAR, (c) => { c.z = 172; c.v = 9; });
    const write = (p, groups, near) => {
      const a = p.geometry.attributes.position; let k = 0;
      for (const L of groups) for (const c of L.cars) {
        if (k + 1 >= a.count) break;
        const x = c.turn ? c.tx : L.x, z = c.z; const side = c.turn ? 0 : 0.75, dz = c.turn ? 0.75 : 0;
        a.setXYZ(k++, x - side, near ? 0.75 : 0.85, z - dz); a.setXYZ(k++, x + side, near ? 0.75 : 0.85, z + dz);
      }
      for (; k < a.count; k++) a.setXYZ(k, 0, -50, 0);
      a.needsUpdate = true;
    };
    write(this.head, this.north, true); write(this.tail, this.south, false);
  }
}

// M08 Corrin Head: the coast past the storm. The cliff line runs on east and west of the headland in a
// row of darker headlands stepping into the haze, each dropping into the sea at its point; inland, two
// lines of moor hills rise into the cloud. Far out to sea a trawler's lights ride
// the swell. Only drawn in the exterior area (the level hides it in the tunnel and the flashback).
import * as THREE from 'three';
import { Backdrop } from '../Backdrop.js';

const HAZE = 0x2a343e, SEA = -36;

export class CorrinBackdrop {
  constructor(game) { this.game = game; }

  build() {
    const g = this.game, V = (x, y, z) => new THREE.Vector3(x, y, z);
    const bd = this.bd = new Backdrop(g, { haze: HAZE, layers: [0.5, 0.64, 0.78], low: 0.12, lowH: 40, seed: 41 });
    // the coast: west and east of the play area, a near line and a farther line of headlands behind it
    bd.ridgeLine({ pts: [[-880, 46], [-1000, 95], [-1120, 70], [-1260, 150], [-1420, 120], [-1600, 210], [-1820, 185], [-2050, 290], [-2400, 330]], h0: -12, h1: 34, tail: SEA - 1, base: SEA - 30, layer: 0.5, color: 0x161b20, seed: 2 });
    bd.ridgeLine({ pts: [[-1300, -40], [-1700, 20], [-2100, 80], [-2600, 160], [-3000, 260]], h0: 10, h1: 80, tail: SEA, base: SEA - 30, layer: 0.64, color: 0x1a2026, seed: 5 });
    bd.ridgeLine({ pts: [[420, 58], [600, 110], [760, 85], [940, 160], [1150, 130], [1380, 230], [1650, 210], [1950, 320], [2300, 360]], h0: -10, h1: 38, tail: SEA - 1, base: SEA - 30, layer: 0.5, color: 0x161b20, seed: 7 });
    bd.ridgeLine({ pts: [[1300, -60], [1700, 0], [2100, 90], [2600, 200], [3000, 300]], h0: 10, h1: 90, tail: SEA, base: SEA - 30, layer: 0.64, color: 0x1a2026, seed: 9 });
    // inland: moor hills, then the higher hills behind
    bd.ridgeRing({ center: V(0, 0, 0), r: 1500, h0: 30, h1: 120, layer: 0.6, color: 0x182026, from: -1.5, to: 1.5, seg: 140, seed: 3.3, wobble: 0.1, base: -20 });
    bd.ridgeRing({ center: V(0, 0, 0), r: 2250, h0: 120, h1: 330, layer: 0.74, color: 0x222a32, from: -1.4, to: 1.4, seg: 140, seed: 6.1, wobble: 0.06, base: -20 });
    // a trawler working far out, and a second boat farther still
    this.boat = bd.lights([V(-420, SEA + 6, 1700), V(-412, SEA + 9, 1700), V(-405, SEA + 5, 1700)], 0xfff0c8, 2.2);
    this.boatRed = bd.lights([V(-428, SEA + 5, 1700)], 0xff3020, 2.2);
    bd.lights([V(820, SEA + 7, 2200)], 0xfff0c8, 1.6);
    bd.flush();
    // the sea past the level's own water (that sheet covers x -1600..1000, z -200..2400)
    const wm = bd.solid(0x10161c, 0.55);
    for (const [a, b, c, d] of [[-4000, -1600, -200, 4000], [1000, 4000, -200, 4000], [-1600, 1000, 2400, 4000]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(b - a, d - c).rotateX(-Math.PI / 2), wm); m.position.set((a + b) / 2, SEA - 0.2, (c + d) / 2); bd.root.add(m);
    }
    this.root = bd.root; this.root.userData.area = 'ext';
  }

  update(dt, t) {
    this.bd?.update(dt, t);
    if (this.boat) { const s = Math.sin(t * 0.9) * 1.6; this.boat.position.y = s; this.boatRed.position.y = s; }
  }
}

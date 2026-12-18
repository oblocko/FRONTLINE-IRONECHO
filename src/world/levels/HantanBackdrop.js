// M03 Hantan river: what lies past the rain fog at night. Two ridgelines close the valley — the enemy's
// side to the north lit from behind by the fighting (a town burning on the far slope, the sky glowing
// over it and pulsing with the artillery flashes the level already fires), the home side to the south
// darker, with a few blacked-out farms. The ridges are darker than the sky's horizon band, so they read
// as silhouettes even through the rain.
import * as THREE from 'three';
import { Backdrop } from '../Backdrop.js';

const HAZE = 0x10151b;

export class HantanBackdrop {
  constructor(game, { bounds }) { this.game = game; this.B = bounds; }

  build(sky) {
    const g = this.game, B = this.B; this.sky = sky;
    const bd = this.bd = new Backdrop(g, { haze: HAZE, layers: [0.45, 0.6, 0.75], low: 0.15, lowH: 30, seed: 31 });
    const C = new THREE.Vector3(0, 0, 40);
    // north (enemy) ridges: nearer, higher, rough; a second line behind
    bd.ridgeRing({ center: C, r: 640, h0: 75, h1: 165, layer: 0.5, color: 0x07090b, from: -1.35, to: 1.35, seg: 120, seed: 4, wobble: 0.12, base: -10 });
    bd.ridgeRing({ center: C, r: 1000, h0: 140, h1: 290, layer: 0.62, color: 0x0a0d11, from: -1.6, to: 1.6, seg: 120, seed: 7.3, wobble: 0.08, base: -10 });
    // south and the flanks: lower, rounder hills
    bd.ridgeRing({ center: C, r: 700, h0: 50, h1: 110, layer: 0.5, color: 0x080a0c, from: 1.2, to: Math.PI * 2 - 1.2, seg: 120, seed: 2.2, wobble: 0.1, base: -10 });
    bd.ridgeRing({ center: C, r: 1150, h0: 100, h1: 210, layer: 0.66, color: 0x0b0e12, from: 1.4, to: Math.PI * 2 - 1.4, seg: 100, seed: 9.1, wobble: 0.06, base: -10 });
    // the burning town on the north slope: clusters of fire points that flicker, and a few lit windows still on
    // (the ridge is a curtain, so the fires sit just in front of it, below its crest, above 65 m, clear of the valley's own hills that close the view in front: they read as on the slope)
    const fires = [], embers = [];
    for (const [a0, n] of [[-0.42, 14], [-0.3, 10], [0.02, 12], [0.16, 8], [0.5, 6], [-0.68, 5]]) {
      for (let i = 0; i < n; i++) { const a = a0 + (bd.rnd() - 0.5) * 0.07, { rr, top } = this.ridgeAt(a); const d = rr - 25;
        (i % 3 ? embers : fires).push(new THREE.Vector3(C.x + Math.sin(a) * d, 65 + (top - 65) * (0.15 + bd.rnd() * 0.7), C.z - Math.cos(a) * d)); }
    }
    this.fireA = bd.lights(fires, 0xff7a2a, 3.2); this.fireB = bd.lights(embers, 0xffa040, 2.2);
    for (const m of [this.fireA.material, this.fireB.material]) { m.transparent = true; m.depthWrite = false; }
    // farms to the south (blacked out — only two lamps left burning)
    bd.lights([new THREE.Vector3(-260, 8, 620), new THREE.Vector3(410, 12, 560)], 0xffc070, 1.8);
    bd.flush();
    // far ground past the terrain's own skirt, so the ridges stand on land rather than on the sky
    const gm = bd.solid(0x090b0d, 0.55), m = 30;
    for (const [a, b, c, d] of [[-3000, 3000, -3000, B.minZ - m], [-3000, 3000, B.maxZ + m, 3000], [-3000, B.minX - m, B.minZ - m, B.maxZ + m], [B.maxX + m, 3000, B.minZ - m, B.maxZ + m]]) {
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(b - a, d - c).rotateX(-Math.PI / 2), gm); pl.position.set((a + b) / 2, -2.5, (c + d) / 2); bd.root.add(pl);
    }
    // the sky glows over the fighting to the north
    if (sky?.uniforms?.glow) { sky.uniforms.glowDir.value.set(0, 0, -1); sky.uniforms.glowColor.value.setHex(0xe07a3a); sky.uniforms.glow.value = 0.1; }
    this.root = bd.root;
  }

  // radius and crest height of the near north ridge at angle a (same formula as Backdrop.ridgeRing: seed 4, r 640, h 75..165)
  ridgeAt(a) {
    const seed = 4, n = 0.5 + 0.28 * Math.sin(a * 3 + seed) + 0.16 * Math.sin(a * 7.3 + seed * 2.1) + 0.09 * Math.sin(a * 17.7 + seed * 3.7) + 0.05 * Math.sin(a * 41 + seed);
    return { rr: 640 * (1 + 0.12 * Math.sin(a * 5 + seed * 1.3)), top: 75 + 90 * Math.max(0, Math.min(1, n)) };
  }

  // flash: 0..1 from the level's artillery flash, lifts the glow briefly
  update(dt, t, flash = 0) {
    this.bd?.update(dt, t);
    const f = 0.75 + 0.25 * Math.sin(t * 7.1) * Math.sin(t * 3.3);
    if (this.fireA) { this.fireA.material.opacity = 0.7 + 0.3 * f; this.fireB.material.opacity = 0.55 + 0.45 * Math.sin(t * 5.3 + 1); }
    if (this.sky?.uniforms?.glow) this.sky.uniforms.glow.value = 0.08 + 0.025 * f + flash * 0.4;
  }
}

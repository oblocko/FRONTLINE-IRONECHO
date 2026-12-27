// What a wet street reflects at night: a dark sky with the warm glow of the clouds over the city, a horizon of
// building walls with lit windows, dark ground with a few street lights. The shared environment map is a neutral
// bright room — in wet asphalt it showed up as a white glare. Materials take this one as their own envMap.
import * as THREE from 'three';

const cache = new Map();
export function nightCityEnv(renderer, { seed = 77, glow = '#5a4438', windows = 0.3, skyline = [30, 120] } = {}) {
  const key = `${seed}|${glow}|${windows}|${skyline}`; if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d');
  const sky = x.createLinearGradient(0, 0, 0, 256); sky.addColorStop(0, '#0a0d14'); sky.addColorStop(0.7, '#2a2630'); sky.addColorStop(1, glow); x.fillStyle = sky; x.fillRect(0, 0, 1024, 256);
  x.fillStyle = '#0a0b0d'; x.fillRect(0, 256, 1024, 256);
  let q = seed; const R = () => ((q = (q * 16807) % 2147483647) / 2147483647);
  for (let bx = 0; bx < 1024;) { const w = 14 + R() * 40, h = skyline[0] + R() * (skyline[1] - skyline[0]); x.fillStyle = '#101216'; x.fillRect(bx, 256 - h, w, h + 30);
    for (let wy = 256 - h + 4; wy < 280; wy += 5) for (let wx = bx + 2; wx < bx + w - 2; wx += 4) if (R() < windows) { x.fillStyle = R() < 0.7 ? 'rgba(255,196,120,0.9)' : 'rgba(200,220,255,0.8)'; x.fillRect(wx, wy, 2, 2); }
    bx += w; }
  for (let i = 0; i < 40; i++) { x.fillStyle = 'rgba(255,190,110,0.5)'; x.fillRect(R() * 1024, 284 + R() * 20, 3, 2); }
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  const pm = new THREE.PMREMGenerator(renderer); const env = pm.fromEquirectangular(t).texture; pm.dispose(); t.dispose();
  cache.set(key, env); return env;
}

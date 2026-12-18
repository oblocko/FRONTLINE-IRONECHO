// Interior mapping for shop windows (the technique open-world games use for lit rooms behind glass):
// the window is one flat quad, and the fragment shader traces the view ray into a virtual box room
// behind it — back wall, side walls, floor and ceiling — so the room shows real depth and parallax as
// the player walks past, at the cost of a single quad. The back wall and the side walls sample one
// canvas texture (shelving, counter, posters); floor and ceiling are shaded in the shader (tiles,
// light panels). A faint street reflection and the scene fog go on top.
//
//   const m = interiorMaterial({ tex, w: 6, h: 3.2, depth: 5, tint: 0xffe8c8, light: 0.9 });
//   new THREE.Mesh(new THREE.PlaneGeometry(6, 3.2), m)   // plane faces +z, the room lies behind it (-z)
import * as THREE from 'three';

const vert = /* glsl */`
#include <common>
#include <fog_pars_vertex>
varying vec3 vPos; varying vec3 vCam;
void main() {
  vPos = position;
  vCam = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const frag = /* glsl */`
#include <common>
#include <fog_pars_fragment>
uniform sampler2D map; uniform vec3 size; uniform vec3 tint; uniform float light; uniform vec3 refl; uniform float seed;
varying vec3 vPos; varying vec3 vCam;
float h1(float n) { return fract(sin(n * 91.37 + seed * 13.1) * 43758.55); }
void main() {
  vec3 d = normalize(vPos - vCam);
  vec3 half_ = vec3(size.x * 0.5, size.y * 0.5, 0.0);
  // distances to the side walls, floor/ceiling and back wall along the ray (the room is x,y within the quad, z in [-depth, 0])
  float tx = ((d.x > 0.0 ? half_.x : -half_.x) - vPos.x) / (abs(d.x) < 1e-4 ? 1e-4 : d.x);
  float ty = ((d.y > 0.0 ? half_.y : -half_.y) - vPos.y) / (abs(d.y) < 1e-4 ? 1e-4 : d.y);
  float tz = (-size.z - vPos.z) / min(d.z, -1e-4);
  float t = min(tz, min(tx, ty));
  vec3 p = vPos + d * t;
  float u = (p.x + half_.x) / size.x, v = (p.y + half_.y) / size.y, dep = -p.z / size.z;   // 0..1 each
  vec3 col;
  if (t == tz) {
    col = texture2D(map, vec2(u, v)).rgb;                                  // back wall
  } else if (t == tx) {
    // side wall: the same shelving, stretched along the depth, darker toward the window
    col = texture2D(map, vec2(d.x > 0.0 ? 1.0 - dep * 0.35 : dep * 0.35, v)).rgb * (0.55 + 0.35 * dep);
  } else if (d.y < 0.0) {
    // floor: worn tiles, darker under the counter line, lit pool in the middle
    vec2 q = vec2(p.x, p.z) / 0.5; float tile = mod(floor(q.x) + floor(q.y), 2.0);
    col = mix(vec3(0.13, 0.12, 0.11), vec3(0.17, 0.16, 0.14), tile) * (0.75 + 0.25 * smoothstep(0.0, 1.0, 1.0 - abs(u - 0.5) * 2.0));
  } else {
    // ceiling: dark tiles with two rows of light panels running into the room
    float panel = step(0.82, fract(p.z / 1.6 + 0.3)) * step(abs(abs(u - 0.5) - 0.22), 0.07);
    col = mix(vec3(0.12, 0.12, 0.13), vec3(1.1, 1.08, 1.02), panel);
  }
  // a free-standing shelf unit (gondola) across the middle of the room, 1.4 m high, with a gap at one side
  float zm = -size.z * 0.42, tm = (zm - vPos.z) / min(d.z, -1e-4);
  vec3 pm = vPos + d * tm; float um = (pm.x + half_.x) / size.x, hm = pm.y + half_.y;
  float gap = h1(1.0) < 0.5 ? step(0.72, um) : step(um, 0.28);
  if (tm < t && hm < 1.1 && um > 0.1 && um < 0.9 && gap < 0.5) {
    col = texture2D(map, vec2(fract(um * 1.7 + h1(2.0)), 0.18 + hm / size.y * 0.9)).rgb * 0.85;
    if (hm > 1.03) col = vec3(0.32, 0.3, 0.28);   // its top board
    dep = 0.42;
  }
  // light falls off toward the back of the room
  col *= tint * light * (1.0 - 0.35 * dep);
  // the glass: a fresnel street reflection and a slight darkening
  float fres = pow(1.0 - abs(d.z), 3.0);
  vec3 c = mix(col * 0.88, refl, clamp(0.08 + fres * 0.55, 0.0, 0.7));
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export function interiorMaterial({ tex, w, h, depth = 5, tint = 0xfff0dc, light = 1, refl = 0x2a2c30, seed = 0 }) {
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      map: { value: null }, size: { value: new THREE.Vector3(w, h, depth) }, tint: { value: new THREE.Color(tint) }, light: { value: light },
      refl: { value: new THREE.Color(refl) }, seed: { value: seed },
    }]),
    vertexShader: vert, fragmentShader: frag, fog: true,
  });
  m.uniforms.map.value = tex;
  return m;
}

// Renderer: WebGL2 + PBR + shadows + post-processing chain
// (RenderPass into an MSAA half-float target -> GTAO ambient occlusion -> UnrealBloom ->
//  cinematic grade [grain, vignette, damage, flash, letterbox] -> OutputPass)
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const DistanceBlurShader = {
  uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, cameraNear: { value: 0.05 }, cameraFar: { value: 1500 }, reversed: { value: 0 }, start: { value: 150 }, end: { value: 600 }, radius: { value: 2.5 }, resolution: { value: new THREE.Vector2(1, 1) } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform sampler2D tDepth; uniform float cameraNear, cameraFar, reversed, start, end, radius; uniform vec2 resolution; varying vec2 vUv;
    float lin(float d) { if (reversed > 0.5) return cameraNear * cameraFar / ((cameraFar - cameraNear) * d + cameraNear); float z = d * 2.0 - 1.0; return 2.0 * cameraNear * cameraFar / (cameraFar + cameraNear - z * (cameraFar - cameraNear)); }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv); float k = smoothstep(start, end, lin(texture2D(tDepth, vUv).x));
      if (k < 0.01) { gl_FragColor = c; return; }
      vec2 px = radius * k / resolution; vec4 s = c * 2.0; float w = 2.0;
      for (int i = 0; i < 8; i++) { float a = float(i) * 0.785398; vec2 o = vec2(cos(a), sin(a)) * px;
        float kk = smoothstep(start, end, lin(texture2D(tDepth, vUv + o).x)); s += texture2D(tDiffuse, vUv + o) * kk; w += kk; }
      gl_FragColor = s / w;
    }`,
};
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { settings } from '../core/Settings.js';
import { events } from '../core/Events.js';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, time: { value: 0 },
    grain: { value: 0.05 }, vignette: { value: 0.35 },
    damage: { value: 0 }, flash: { value: 0 }, desat: { value: 0 },
    tint: { value: new THREE.Vector3(1, 1, 1) }, letterbox: { value: 0 }, aberration: { value: 0 },
    blur: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time, grain, vignette, damage, flash, desat, letterbox, aberration, blur; uniform vec3 tint;
    varying vec2 vUv;
    float rand(vec2 co){ return fract(sin(dot(co, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec2 uv = vUv; vec2 c = uv - 0.5;
      float ab = aberration * 0.006 + damage * 0.004;
      vec3 col;
      col.r = texture2D(tDiffuse, uv + c * ab).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - c * ab).b;
      if (blur > 0.0) {
        vec3 acc = col; float o = blur * 0.004;
        acc += texture2D(tDiffuse, uv + vec2(o,0)).rgb; acc += texture2D(tDiffuse, uv - vec2(o,0)).rgb;
        acc += texture2D(tDiffuse, uv + vec2(0,o)).rgb; acc += texture2D(tDiffuse, uv - vec2(0,o)).rgb;
        col = acc / 5.0;
      }
      // grade: slight teal shadows / warm highlights, contrast
      float l = dot(col, vec3(0.2126,0.7152,0.0722));
      col = mix(col, vec3(l), desat + damage * 0.35);
      col *= tint;
      col = mix(col * vec3(0.94,1.0,1.04), col * vec3(1.05,1.0,0.94), smoothstep(0.2, 0.8, l));
      // damage vignette (red-free, non-gore: dark desaturated edges + pulse)
      float d = length(c);
      col *= 1.0 - vignette * smoothstep(0.35, 0.85, d);
      col = mix(col, col * vec3(0.55,0.42,0.40), damage * smoothstep(0.25, 0.75, d));
      col += flash;
      col += (rand(uv * (time * 0.001 + 1.0)) - 0.5) * grain;
      if (abs(c.y) > 0.5 - letterbox * 0.12) col = vec3(0.0);
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export class Renderer {
  constructor(container) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', stencil: false, reversedDepthBuffer: true });
    // reversed depth (+ a float depth buffer below): even precision from 0.05 m to 6 km, so big maps (Seoul) don't
    // z-fight / flicker on ground layers and facades at distance. Falls back to normal depth without EXT_clip_control.
    this.reversedDepth = this.renderer.capabilities.reversedDepthBuffer === true;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap; // PCFSoft was removed in r18x
    container.appendChild(this.renderer.domElement);
    this.canvas = this.renderer.domElement;
    this.canvas.id = 'game-canvas';

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(80, innerWidth / innerHeight, 0.05, 1500);
    this.scene.add(this.camera);
    // viewmodel layer rendered in a second pass with its own camera (no clipping into walls)
    this.vmScene = new THREE.Scene();
    this.vmCamera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.01, 10);
    this.vmScene.add(this.vmCamera);
    this.vmCamera.layers.enable(1);   // layer 1: holographic reticles (kept sharp when the optic housing is defocused)
    this.vmFocus = 0;                 // 0..1, set by Weapons while aiming through an optic
    // image-based lighting so metallic PBR surfaces have something to reflect
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.vmScene.environment = this.envMap; this.vmScene.environmentIntensity = 0.55;

    // the composer's own target would drop the canvas' antialiasing, so the scene renders into a
    // multisampled one (samples follow graphics.aa)
    this.sceneTarget = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 });
    this.sceneTarget.depthTexture = new THREE.DepthTexture(innerWidth, innerHeight, THREE.FloatType);   // read by the distance blur; float for reversed depth
    this.composer = new EffectComposer(this.renderer, this.sceneTarget);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);
    // ambient occlusion: darkens creases, corners, the ground under props and people (off on low/medium)
    this.ao = new GTAOPass(this.scene, this.camera, innerWidth, innerHeight);
    this.ao.output = GTAOPass.OUTPUT.Default; this.ao.blendIntensity = 0.85;
    this.ao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.4, thickness: 1.2, scale: 1.0, samples: 12, distanceFallOff: 1.0 });
    this.ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    // smoke, fire, glass, water, decals and sprites must not occlude in the AO depth/normal pass
    this.ao._overrideVisibility = function () {
      const cache = this._visibilityCache;
      this.scene.traverseVisible((o) => {
        const m = o.material; const soft = m && (Array.isArray(m) ? m.some((x) => x.transparent || !x.depthWrite) : (m.transparent || !m.depthWrite));
        if (o.isPoints || o.isLine || o.isLine2 || o.isSprite || (o.isMesh && soft)) cache.push(o);
      });
      for (const o of cache) o.visible = false;
    };
    this.composer.addPass(this.ao);
    // distance blur: far pixels (by scene depth) are softened, near ones untouched. Off unless a level turns it
    // on (setDistanceBlur); levels pair it with distance culling of small detail, which the blur hides
    this.dblur = new ShaderPass(DistanceBlurShader); this.dblur.enabled = false; this.composer.addPass(this.dblur);
    { const rp = this.renderPass, orig = rp.render.bind(rp), self = this; rp.render = function (r, w, rb, ...a) { self._depthRT = rb; return orig(r, w, rb, ...a); };
      const db = this.dblur, dorig = db.render.bind(db); db.render = function (r, w, rb, ...a) { const u = db.uniforms; u.tDepth.value = self._depthRT?.depthTexture ?? null; u.cameraNear.value = self.camera.near; u.cameraFar.value = self.camera.far; u.reversed.value = self.reversedDepth ? 1 : 0; u.resolution.value.set(rb.width, rb.height); return dorig(r, w, rb, ...a); }; }
    // clamp HDR before the bloom: a sun glint on glass / a metal roof is 10-50x brighter than white and the bloom
    // turned it into a screen-wide white flash for a frame while the camera moved. Above ~3 the tone map is white anyway.
    this.clampPass = new ShaderPass({ uniforms: { tDiffuse: { value: null }, maxL: { value: 3.0 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D tDiffuse; uniform float maxL; varying vec2 vUv; void main() { vec4 c = texture2D(tDiffuse, vUv); float m = max(c.r, max(c.g, c.b)); if (!(m < 1e6)) c.rgb = vec3(0.0); else if (m > maxL) c.rgb *= maxL / m; gl_FragColor = c; }' });
    this.composer.addPass(this.clampPass);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.3, 0.5, 0.9);
    this.composer.addPass(this.bloom);
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());

    this.fx = { damage: 0, flash: 0, desat: 0, letterbox: 0, aberration: 0, blur: 0 };
    this.applySettings();
    addEventListener('resize', () => this.resize());
    events.on('settings:changed', () => this.applySettings());
    this.info = this.renderer.info; this.renderer.info.autoReset = false;   // counted over the whole frame (scene + post passes + viewmodel), reset in render()
  }

  // opts: { start, end (metres), radius (px) } or null to switch it off
  // Compile every shader program the level and the viewmodel need while the loading screen is still up (parallel
  // compile where the driver supports it), so the first look at a material or a hidden effect doesn't stall a frame.
  async precompile(timeoutMs = 10000) {
    const r = this.renderer, hidden = [];
    const show = (root) => root.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
    show(this.scene); show(this.vmScene);
    try {
      const job = Promise.all([r.compileAsync(this.scene, this.camera), r.compileAsync(this.vmScene, this.vmCamera)]);
      for (const o of hidden) o.visible = false;   // compileAsync collects its materials synchronously
      hidden.length = 0;
      await Promise.race([job, new Promise((res) => setTimeout(res, timeoutMs))]);
    } catch (e) { console.warn('precompile', e); } finally { for (const o of hidden) o.visible = false; }
  }
  setDistanceBlur(opts) {
    this.dblur.enabled = !!opts; if (!opts) return;
    const u = this.dblur.uniforms; u.start.value = opts.start ?? 150; u.end.value = opts.end ?? 600; u.radius.value = opts.radius ?? 2.5;
  }
  applySettings() {
    const g = settings.data.graphics;
    this.camera.fov = g.fov; this.camera.updateProjectionMatrix();
    this.renderer.shadowMap.enabled = g.shadows !== 'off';
    this.shadowSize = { off: 512, medium: 1024, high: 2048, ultra: 4096 }[g.shadows] || 2048;
    this.bloom.enabled = !!g.post;
    this.postEnabled = !!g.post;
    const samples = g.aa ?? 4;
    for (const rt of [this.composer.renderTarget1, this.composer.renderTarget2]) if (rt.samples !== samples) { rt.samples = samples; rt.dispose(); }
    this.ao.enabled = (g.ao || 'off') !== 'off';
    this.aoScale = g.ao === 'high' ? 1 : 0.5;
    this.resize();
    events.emit('render:quality', g);
  }
  resize() {
    const g = settings.data.graphics;
    // HiDPI: past 1.5× the extra pixels cost far more than they show through MSAA + post
    const scale = Math.min(1.5, (window.devicePixelRatio || 1)) * (g.renderScale || 1) * (this.dynScale ?? 1);
    this.renderer.setPixelRatio(scale);
    this.renderer.setSize(innerWidth, innerHeight);
    this.composer.setPixelRatio(scale);
    this.composer.setSize(innerWidth, innerHeight);
    if (this.ao) this.ao.setSize(Math.round(innerWidth * scale * (this.aoScale ?? 1)), Math.round(innerHeight * scale * (this.aoScale ?? 1)));
    this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix();
    this.vmCamera.aspect = this.camera.aspect; this.vmCamera.updateProjectionMatrix();
  }
  // Dynamic resolution (as console/PC shooters do): the frame time is averaged over a second; slow frames step the
  // render scale down by 10 % (to 60 %), sustained headroom steps it back up. Steps are slow and few, because every
  // change reallocates the render targets.
  dynamicRes(dt) {
    const g = settings.data.graphics;
    if (!g.dynamicRes) { if (this.dynScale !== 1) { this.dynScale = 1; this.resize(); } return; }
    if (dt <= 0 || dt > 0.25) return;   // tab switches, loading stalls
    this._drT = (this._drT || 0) + dt; this._drN = (this._drN || 0) + 1; this._drS = (this._drS || 0) + dt;
    if (this._drT < 1.2) return;
    const avg = this._drS / this._drN; this._drT = this._drS = this._drN = 0;
    const target = g.frameLimit ? 1 / g.frameLimit : 1 / 60; const s0 = this.dynScale ?? 1;
    let s = s0;
    if (avg > target * 1.18) s = Math.max(0.6, s0 - 0.1);
    else if (avg < target * 0.85 && s0 < 1) s = Math.min(1, s0 + 0.05);
    if (s !== s0) { this.dynScale = s; this.resize(); }
  }
  render(dt, time, showViewmodel = true) {
    this.renderer.info.reset();
    this.dynamicRes(dt);
    const u = this.grade.uniforms;
    u.time.value = time; u.damage.value = this.fx.damage; u.flash.value = this.fx.flash; u.desat.value = this.fx.desat;
    u.letterbox.value = this.fx.letterbox; u.aberration.value = this.fx.aberration; u.blur.value = this.fx.blur;
    u.grain.value = this.postEnabled ? 0.014 : 0; u.vignette.value = this.postEnabled ? 0.24 : 0.14;   // light grain and vignette: heavier read as a dream filter
    this.fx.flash = Math.max(0, this.fx.flash - dt * 2.5);
    this.fx.aberration = Math.max(0, this.fx.aberration - dt * 1.5);
    this.fx.blur = Math.max(0, this.fx.blur - dt * 0.6);
    this.composer.render(dt);
    if (showViewmodel) {
      this.renderer.autoClear = false;
      this.renderer.clearDepth();
      this.vmFocus = this.vmCamera.userData.focus || 0;
      if (this.vmFocus > 0.02) this.renderDefocusedViewmodel();
      else this.renderer.render(this.vmScene, this.vmCamera);
      this.renderer.autoClear = true;
    }
  }
  // Aiming through a holographic sight the eye focuses at the target: the housing, rail and hands 10-30 cm away go
  // soft while the reticle (a virtual image at infinity) stays sharp. The viewmodel minus the reticle layer renders
  // into its own target, is blurred at half resolution (separable 9-tap gaussian) and composited, then the reticle.
  renderDefocusedViewmodel() {
    const r = this.renderer, cam = this.vmCamera;
    const size = r.getDrawingBufferSize(new THREE.Vector2()), w = size.x, h = size.y, hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1), qw = Math.max(1, w >> 2), qh = Math.max(1, h >> 2);
    if (!this.vmRT || this.vmRT.width !== w || this.vmRT.height !== h) {
      for (const t of [this.vmRT, this.vmRTa, this.vmRTb, this.vmRTh]) t?.dispose();
      const opt = { type: THREE.HalfFloatType };
      this.vmRT = new THREE.WebGLRenderTarget(w, h, { ...opt, samples: 4 });
      this.vmRTh = new THREE.WebGLRenderTarget(hw, hh, opt);
      this.vmRTa = new THREE.WebGLRenderTarget(qw, qh, opt); this.vmRTb = new THREE.WebGLRenderTarget(qw, qh, opt);
      const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
      this.vmBlurMat = new THREE.ShaderMaterial({ uniforms: { tex: { value: null }, dir: { value: new THREE.Vector2() }, clampHdr: { value: 0 } }, vertexShader: vs, depthTest: false, depthWrite: false,
        fragmentShader: `uniform sampler2D tex; uniform vec2 dir; uniform float clampHdr; varying vec2 vUv;
          vec4 t(vec2 uv){ vec4 c = texture2D(tex, uv); if (clampHdr > 0.5) c.rgb = min(c.rgb, vec3(c.a * 1.2)); return c; }
          void main(){ vec4 c = t(vUv) * 0.2270270;
            c += (t(vUv + dir * 1.3846154) + t(vUv - dir * 1.3846154)) * 0.3162162;
            c += (t(vUv + dir * 3.2307692) + t(vUv - dir * 3.2307692)) * 0.0702703;
            gl_FragColor = c; }` });
      this.vmCompMat = new THREE.ShaderMaterial({ uniforms: { tex: { value: null } }, vertexShader: vs, depthTest: false, depthWrite: false, transparent: true,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
        fragmentShader: `uniform sampler2D tex; varying vec2 vUv;
          void main(){ vec4 c = texture2D(tex, vUv); vec3 col = c.a > 0.001 ? c.rgb / c.a : vec3(0.0); gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            gl_FragColor.rgb *= c.a; gl_FragColor.a = c.a; }` });
      this.vmQuad = new FullScreenQuad(this.vmBlurMat);
    }
    const prevTarget = r.getRenderTarget(), prevClear = r.getClearColor(new THREE.Color()), prevAlpha = r.getClearAlpha();
    cam.layers.disable(1);
    r.setRenderTarget(this.vmRT); r.setClearColor(0x000000, 0); r.clear(); r.render(this.vmScene, cam);
    // blur: downsample to quarter resolution, then two H/V rounds; the radius grows with the aim
    const k = 0.5 * this.vmFocus, q = this.vmQuad, U = this.vmBlurMat.uniforms;
    q.material = this.vmBlurMat;
    const passes = [[this.vmRT, this.vmRTh, 1.2 / w, 0, 1], [this.vmRTh, this.vmRTa, 0, 1.2 / hh, 0],
      [this.vmRTa, this.vmRTb, 1.25 * k / qw, 0, 0], [this.vmRTb, this.vmRTa, 0, 1.25 * k / qh, 0], [this.vmRTa, this.vmRTb, 0.6 * k / qw, 0, 0], [this.vmRTb, this.vmRTa, 0, 0.6 * k / qh, 0]];
    for (const [src, dst, dx, dy, cl] of passes) { U.tex.value = src.texture; U.dir.value.set(dx, dy); U.clampHdr.value = cl; r.setRenderTarget(dst); r.clear(); q.render(r); }
    r.setRenderTarget(prevTarget); r.setClearColor(prevClear, prevAlpha);
    q.material = this.vmCompMat; this.vmCompMat.uniforms.tex.value = this.vmRTa.texture; q.render(r);
    // the reticle, sharp, on top
    cam.layers.set(1); r.clearDepth(); r.render(this.vmScene, cam);
    cam.layers.set(0); cam.layers.enable(1);
  }
  clearScene() {
    const dispose = (o) => {
      o.traverse((c) => {
        if (c.geometry) c.geometry.dispose();
      });
    };
    for (const c of [...this.scene.children]) { if (c !== this.camera) { dispose(c); this.scene.remove(c); } }
    for (const c of [...this.camera.children]) this.camera.remove(c);
    for (const c of [...this.vmScene.children]) { if (c !== this.vmCamera) this.vmScene.remove(c); }
    this.scene.fog = null; this.scene.background = null; this.scene.environment = this.envMap; this.scene.environmentIntensity = 0.2;
  }
}

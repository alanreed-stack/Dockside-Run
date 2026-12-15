// Post-processing chain, rebuilt when graphics settings change:
// scene -> ambient occlusion -> bloom -> tone mapping/sRGB -> colour grade, vignette, grain, speed blur.
import * as T from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { renderer, camera, view, setOnResize } from './renderer';
import { scene, sun } from './scene';
import { settings, onSettings } from './settings';
import { nightU } from './look';

let composer: EffectComposer | null = null, grade: ShaderPass | null = null, bloom: UnrealBloomPass | null = null;

const gradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, blur: { value: 0 }, grain: { value: 0 } },
  vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform float time,blur,grain;varying vec2 u;
    float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){
      vec3 c=texture2D(tDiffuse,u).rgb;
      if(blur>0.){vec2 d=(u-.5)*blur;for(int i=1;i<6;i++)c+=texture2D(tDiffuse,u-d*float(i)).rgb;c/=6.;}
      float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,1.16);c=mix(c,c*c*(3.-2.*c),.42);
      c*=mix(vec3(.96,.99,1.05),vec3(1.05,1.,.94),l);c*=1.-.35*pow(length(u-.5)*1.25,2.5);
      c+=(h(u*vec2(1920.,1080.)+fract(time)*100.)-.5)*grain;
      gl_FragColor=vec4(c,1.);}`,
};

function build() {
  const g = settings.gfx, { W, H, DPR } = view;
  composer = null; grade = null; bloom = null;
  if (!g.bloom && !g.ao && !g.motionBlur && !g.grain) return;
  // HDR target: bloom only picks up what is brighter than white (lamps, windows, headlights, the sun)
  const rt = new T.WebGLRenderTarget(W * DPR, H * DPR, { type: T.HalfFloatType, samples: 4 });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  if (g.ao) { const ao = new GTAOPass(scene, camera, W, H); ao.blendIntensity = .8; composer.addPass(ao); }
  if (g.bloom) composer.addPass(bloom = new UnrealBloomPass(new T.Vector2(W, H), .35, .5, 1.6));
  composer.addPass(new OutputPass());
  grade = new ShaderPass(gradeShader); composer.addPass(grade);
  composer.setPixelRatio(DPR); composer.setSize(W, H);
}

function apply() {
  const g = settings.gfx;
  view.DPR = Math.min(devicePixelRatio || 1, g.pixelRatio); renderer.setPixelRatio(view.DPR); renderer.setSize(view.W, view.H);
  sun.castShadow = g.shadows > 0;
  if (g.shadows && sun.shadow.mapSize.x !== g.shadows) {
    sun.shadow.mapSize.set(g.shadows, g.shadows); sun.shadow.map?.dispose(); sun.shadow.map = null;
    const r = g.shadows >= 4096 ? 800 : g.shadows >= 2048 ? 550 : 400;
    Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r }); sun.shadow.camera.updateProjectionMatrix();
  }
  camera.far = g.draw + 300; camera.updateProjectionMatrix();
  build();
}

export function initGraphics() {
  setOnResize(() => { if (composer) { composer.setPixelRatio(view.DPR); composer.setSize(view.W, view.H); } });
  onSettings(apply);
  apply();
}

/** speed is the player's speed, for the speed blur. */
export function render(speed: number) {
  if (!composer) { renderer.render(scene, camera); return; }
  grade.uniforms.time.value = performance.now() / 1000;
  grade.uniforms.grain.value = settings.gfx.grain ? .035 : 0;
  grade.uniforms.blur.value = settings.gfx.motionBlur && !settings.access.reduceMotion ? Math.max(0, Math.min(1, (speed - 220) / 200)) * .005 : 0; // light, only near the screen edges at top speed
  // sunlit paint and concrete are bright in HDR too, so by day only far brighter things (the sun on glass) bloom
  if (bloom) { bloom.threshold = 3.2 - nightU.value * 2; bloom.strength = .25 + nightU.value * .2; }
  composer.render();
}

// Post-processing (bloom and colour grade) and the High/Low graphics toggle.
import * as T from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass';
import { $ } from '../config';
import { renderer, camera, view, setOnResize } from './renderer';
import { scene, sun } from './scene';

const GFX_KEY = 'dockside-gfx';
let composer: EffectComposer | null = null, low = false;

function build() {
  if (!renderer.capabilities.isWebGL2) return;
  const { W, H, DPR } = view;
  const rt = new T.WebGLMultisampleRenderTarget(W * DPR, H * DPR); rt.texture.encoding = T.sRGBEncoding; rt.samples = 4;
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new T.Vector2(W, H), .42, .5, .86));
  composer.addPass(new ShaderPass({
    uniforms: { tDiffuse: { value: null } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform sampler2D tDiffuse;varying vec2 u;void main(){vec3 c=texture2D(tDiffuse,u).rgb;float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,1.12);c=mix(c,c*c*(3.-2.*c),.3);c*=mix(vec3(.96,.99,1.05),vec3(1.05,1.,.94),l);c*=1.-.35*pow(length(u-.5)*1.25,2.5);gl_FragColor=vec4(c,1.);}',
  }));
  composer.setPixelRatio(DPR); composer.setSize(W, H);
}

function quality() {
  $('gfx').textContent = 'Graphics: ' + (low ? 'Low' : 'High');
  view.DPR = low ? 1 : Math.min(devicePixelRatio || 1, 1.5); renderer.setPixelRatio(view.DPR); renderer.setSize(view.W, view.H);
  sun.castShadow = !low; composer = null; if (!low) build();
}

export function initGraphics() {
  try { low = localStorage.getItem(GFX_KEY) === 'low'; } catch (e) { /* storage blocked */ }
  setOnResize(() => { if (composer) { composer.setPixelRatio(view.DPR); composer.setSize(view.W, view.H); } });
  $('gfx').onclick = e => {
    low = !low; (e.target as HTMLElement).blur();
    try { localStorage.setItem(GFX_KEY, low ? 'low' : 'high'); } catch (e) { /* storage blocked */ }
    quality();
  };
  quality();
}

export function render() { composer ? composer.render() : renderer.render(scene, camera); }

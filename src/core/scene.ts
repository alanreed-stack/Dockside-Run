import * as T from 'three';
import { renderer } from './renderer';
import { lin } from './materials';

export const scene = new T.Scene();
export const sunDir = new T.Vector3(-.55, .5, .4).normalize();
export let sky: T.Mesh;
export let sun: T.DirectionalLight;

const skyFrag = 'uniform vec3 sun,top,mid,glow;varying vec3 d;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){vec3 v=normalize(d);vec3 c=mix(mid,top,pow(clamp(v.y,0.,1.),.55));float s=max(dot(v,sun),0.);vec2 q=v.xz/(v.y+.12)*1.6;float f=0.,a=.5;for(int i=0;i<5;i++){f+=a*n(q);q*=2.1;a*=.5;}float cl=smoothstep(.48,.78,f)*smoothstep(.02,.18,v.y);c=mix(c,mix(vec3(.55,.45,.5),vec3(1.,.82,.66),pow(s,2.)*.7+.3),cl*.85);c+=glow*(pow(s,8.)*.45+pow(s,900.)*6.*(1.-cl));gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}';

/** Sky dome, image-based lighting, fog, hemisphere light and the sun. */
export function initScene() {
  scene.fog = new T.Fog(lin('#d9b7a0'), 600, 2600);
  sky = new T.Mesh(new T.SphereGeometry(4000, 32, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { sun: { value: sunDir }, top: { value: lin('#4a78b5') }, mid: { value: lin('#d9b7a0') }, glow: { value: lin('#ffd9a0') } },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: skyFrag,
  }));
  scene.add(sky);
  {
    const pm = new T.PMREMGenerator(renderer), es = new T.Scene(), dome = sky.clone(); dome.scale.setScalar(.02); es.add(dome);
    const floor = new T.Mesh(new T.PlaneGeometry(200, 200), new T.MeshBasicMaterial({ color: lin('#4a4844') })); floor.rotation.x = -Math.PI / 2; floor.position.y = -4; es.add(floor);
    scene.environment = pm.fromScene(es, 0, .1, 100).texture; pm.dispose();
  }
  scene.add(new T.HemisphereLight(lin('#bcd4ff'), lin('#6b5a48'), .55));
  sun = new T.DirectionalLight(lin('#ffd3a1'), 2.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -550, right: 550, top: 550, bottom: -550, near: 100, far: 2200 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = 1.5;
  scene.add(sun, sun.target);
}

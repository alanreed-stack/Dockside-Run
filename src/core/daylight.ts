// Day/night cycle: moves the sun (or moon), recolours the sky, fog and lights, and turns on
// windows, street lamps and headlights after dark. One game hour passes per real minute.
import * as T from 'three';
import { renderer, camera } from './renderer';
import { scene, sky, sun, hemi, skyU, sunDir } from './scene';
import { glows, nightU, wx, wetU } from './look';
import { settings, onSettings } from './settings';
import { lampSpots } from '../world/props';
import { terrainH } from '../world/terrain';
import { beamM } from '../vehicles/car-mesh';
import { hdris } from './assets';

export const clock = { hours: 17.5 };
const FIXED = { morning: 8.5, noon: 13, evening: 17.7, night: 23 } as const;

// Colour keys by sun height (sine of its elevation): deep night, twilight, golden hour, day.
const KEYS = [-.3, -.06, .1, .38];
const ramp = (cols: string[]) => { const c = cols.map(x => new T.Color(x)); return (s: number, out: T.Color) => {
  if (s <= KEYS[0]) return out.copy(c[0]); if (s >= KEYS[3]) return out.copy(c[3]);
  let i = 0; while (s > KEYS[i + 1]) i++; return out.copy(c[i]).lerp(c[i + 1], (s - KEYS[i]) / (KEYS[i + 1] - KEYS[i]));
}; };
const lerpK = (v: number[]) => (s: number) => {
  if (s <= KEYS[0]) return v[0]; if (s >= KEYS[3]) return v[3];
  let i = 0; while (s > KEYS[i + 1]) i++; return v[i] + (v[i + 1] - v[i]) * (s - KEYS[i]) / (KEYS[i + 1] - KEYS[i]);
};
const topC = ramp(['#03060f', '#14213f', '#3d5f99', '#4a78b5']);
const midC = ramp(['#0b1120', '#3a3550', '#e0a27a', '#cfd3d2']);
const glowC = ramp(['#6f7fa8', '#d67a4a', '#ffbe7a', '#fff0d0']);
const sunC = ramp(['#8fa6e0', '#ff9a5a', '#ffc58a', '#fff3e0']);
const sunI = lerpK([.3, .25, 1.8, 2.1]);
const hemiSky = ramp(['#1c2742', '#3c4262', '#bcc6e8', '#bcd4ff']), hemiGround = ramp(['#141210', '#2a2420', '#6b5a48', '#6b5a48']);
const hemiI = lerpK([.3, .3, .45, .5]);
const envI = lerpK([.12, .2, .75, .85]);
const exposure = lerpK([1.3, 1.1, .9, .85]);
const grey = new T.Color('#5c6168'), rainTop = new T.Color('#3e464f'), tmp = new T.Color();

let spot: T.SpotLight, pools: T.InstancedMesh, poolM: T.ShaderMaterial;
let envT = 0, envKey = '';

/** Light pools under every street lamp: soft warm circles, stretched into streaks toward the camera on wet roads. */
function buildPools() {
  poolM = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, side: T.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -16,
    uniforms: { night: nightU, wet: wetU, far: { value: 1800 } },
    vertexShader: `uniform float wet,far;varying vec2 q;varying float fade;
      void main(){vec3 c=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;vec2 d=cameraPosition.xz-c.xz;float L=length(d);d/=max(L,1.);vec2 sd=vec2(-d.y,d.x);
      q=position.xy;float st=1.+wet*2.6;vec2 p=c.xz+sd*position.x*40.+d*position.y*40.*(position.y>0.?st:1.);
      fade=1.-smoothstep(far*.6,far,L);gl_Position=projectionMatrix*viewMatrix*vec4(p.x,c.y,p.y,1.);}`,
    fragmentShader: `uniform float night,wet;varying vec2 q;varying float fade;
      void main(){float r=length(q);float a=pow(max(0.,1.-r),2.2);gl_FragColor=vec4(vec3(1.,.78,.48)*a*night*(.4+wet*.7)*fade,1.);}`,
  });
  const g = new T.PlaneGeometry(2, 2);
  pools = new T.InstancedMesh(g, poolM, Math.max(1, lampSpots.length)); pools.frustumCulled = false;
  const d = new T.Object3D();
  lampSpots.forEach(([x, y], i) => { d.position.set(x, terrainH(x, y) + .9, y); d.updateMatrix(); pools.setMatrixAt(i, d.matrix); });
  pools.renderOrder = 2; scene.add(pools);
}

export function initDaylight() {
  buildPools();
  spot = new T.SpotLight(new T.Color('#fff2d6'), 0, 700, .55, .6, 1.4); spot.castShadow = false;
  scene.add(spot, spot.target);
  onSettings(() => { envKey = ''; poolM.uniforms.far.value = settings.gfx.draw * .7; });
  poolM.uniforms.far.value = settings.gfx.draw * .7;
  if (settings.time !== 'auto') clock.hours = FIXED[settings.time];
}

/** Rebuilds the reflection/lighting environment from the sky when it has changed enough. */
let hdriEnv: T.Texture | null = null;
function refreshEnv(dt: number) {
  // a downloaded daytime HDR sky gives better reflections by day; the painted sky covers dusk, night and storms
  const useHdri = hdris.has('day') && nightU.value < .4 && wx.cover < .5;
  envT -= dt; const key = useHdri ? 'hdri' : skyU.top.value.getHexString() + skyU.mid.value.getHexString() + (wx.cover * 4 | 0);
  if (envT > 0 || key === envKey) return; envT = 6; envKey = key;
  const pm = new T.PMREMGenerator(renderer), old = scene.environment;
  if (useHdri) scene.environment = hdriEnv || (hdriEnv = pm.fromEquirectangular(hdris.get('day')!).texture);
  else { const es = new T.Scene(), dome = sky.clone(); dome.position.set(0, 0, 0); dome.scale.setScalar(.02); es.add(dome); scene.environment = pm.fromScene(es, 0, .1, 100).texture; }
  pm.dispose(); if (old && old !== hdriEnv) old.dispose();
}

/** carPose: where the player's car is and which way it faces, or null on foot. */
export function updateDaylight(dt: number, carPose: { x: number; y: number; z: number; a: number } | null) {
  if (settings.time === 'auto') clock.hours = (clock.hours + dt / 60) % 24;
  else clock.hours += (FIXED[settings.time] - clock.hours) * Math.min(1, dt * 2);
  // sun rises at 6:00, peaks at noon, sets at 18:00; at night the moon (opposite side) lights the city
  const ang = (clock.hours - 6) / 24 * Math.PI * 2, s = Math.sin(ang) * .95, az = -Math.PI * .2 + ang * .5;
  const moon = s < 0, lel = Math.max(.2, Math.asin(Math.abs(s)));
  const laz = moon ? az + Math.PI * .5 : az;
  sunDir.set(Math.cos(laz) * Math.cos(lel), Math.sin(lel), Math.sin(laz) * Math.cos(lel) * .7 + .3).normalize();
  const cover = wx.cover, n = T.MathUtils.clamp((.12 - s) / .32, 0, 1);
  nightU.value = n;
  topC(s, skyU.top.value).lerp(tmp.copy(rainTop).multiplyScalar(1 - n * .85), cover * .85);
  midC(s, skyU.mid.value).lerp(tmp.copy(grey).multiplyScalar(1 - n * .8), cover * .75);
  glowC(s, skyU.glow.value).multiplyScalar(1 - cover * .9);
  skyU.night.value = n; skyU.cover.value = cover; skyU.flash.value = wx.flash;
  sunC(s, sun.color); sun.intensity = sunI(s) * Math.PI * (1 - cover * .75) + wx.flash * 6;
  hemiSky(s, hemi.color); hemiGround(s, hemi.groundColor); hemi.intensity = hemiI(s) * Math.PI * (1 - cover * .2) + wx.flash * 3;
  scene.environmentIntensity = envI(s) * (1 - cover * .3);
  renderer.toneMappingExposure = exposure(s);
  const fog = scene.fog as T.Fog, far = settings.gfx.draw * (1 - cover * .45);
  fog.color.copy(skyU.mid.value); fog.near = far * .2; fog.far = far;
  for (const g of glows) g.m.emissiveIntensity = g.day + (g.night - g.day) * Math.max(n, cover * .6);
  refreshEnv(dt);
  // player's headlights
  const lit = Math.max(n, cover * .7);
  spot.intensity = carPose ? lit * 1500 : 0;
  beamM.opacity = lit * .55; beamM.visible = lit > .02;
  if (carPose) {
    const c = Math.cos(carPose.a), d = Math.sin(carPose.a);
    spot.position.set(carPose.x + c * 20, carPose.z + 12, carPose.y + d * 20);
    spot.target.position.set(carPose.x + c * 220, carPose.z - 10, carPose.y + d * 220);
  }
  camera.updateMatrixWorld();
}

// Weather: rain streaks around the camera, wet roads, overcast skies, lightning and thunder.
// In auto mode dry spells and storms take turns, a few minutes each.
import * as T from 'three';
import { camera } from './renderer';
import { scene } from './scene';
import { wetU, wx, nightU } from './look';
import { settings, onSettings } from './settings';
import { thunder, rainVolume } from '../audio/sound';

const BOX = 420, HEIGHT = 300;
let rain: T.LineSegments | null = null, rainM: T.ShaderMaterial;
let target = 0, phaseT = 150 + Math.random() * 120, boltT = 8, flashT = 0;

/** Each drop is a short line; the shader moves it down and wraps it inside a box that follows the camera. */
function buildRain(n: number) {
  if (rain) { scene.remove(rain); rain.geometry.dispose(); }
  const pos = new Float32Array(n * 6), end = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const x = Math.random() * BOX, y = Math.random() * HEIGHT, z = Math.random() * BOX;
    pos.set([x, y, z, x, y, z], i * 6); end.set([0, 1], i * 2);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('end', new T.BufferAttribute(end, 1));
  rain = new T.LineSegments(g, rainM); rain.frustumCulled = false; rain.renderOrder = 5; scene.add(rain);
}

export function initWeather() {
  rainM = new T.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { time: { value: 0 }, amount: { value: 0 }, origin: { value: new T.Vector3() }, night: nightU, flash: { value: 0 } },
    vertexShader: `attribute float end;uniform float time,amount;uniform vec3 origin;varying float a;
      void main(){vec3 p=position;float sp=520.+fract(p.x*.37+p.z*.11)*160.;
      p.y=mod(p.y-time*sp,${HEIGHT}.);p.x=mod(p.x-origin.x+time*40.,${BOX}.);p.z=mod(p.z-origin.z+time*12.,${BOX}.);
      vec3 w=vec3(p.x+origin.x-${BOX / 2}.,p.y+origin.y-${HEIGHT / 2}.,p.z+origin.z-${BOX / 2}.);
      w+=end*vec3(-1.2,14.,-.4);
      float d=length(w-cameraPosition);a=(1.-smoothstep(60.,${BOX / 2}.,d))*step(fract(position.y*7.13),amount);
      gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `uniform float night,flash;varying float a;void main(){gl_FragColor=vec4(mix(vec3(.75,.8,.85),vec3(.4,.45,.55),night)+flash,a*.35);}`,
  });
  // a fixed choice starts in that state instead of fading in
  if (settings.weather === 'rain') { target = wx.rain = wx.cover = wetU.value = 1; }
  const count = () => Math.round(1200 + settings.gfx.draw * 1.4);
  buildRain(count()); let n = count();
  onSettings(() => { if (count() !== n) { n = count(); buildRain(n); } });
}

/** Called each frame with the frame time. */
export function updateWeather(dt: number) {
  const mode = settings.weather;
  if (mode === 'auto') {
    if ((phaseT -= dt) <= 0) { target = target > 0 ? 0 : .55 + Math.random() * .45; phaseT = target ? 120 + Math.random() * 120 : 180 + Math.random() * 300; }
  } else target = mode === 'rain' ? 1 : 0;
  const k = mode === 'auto' ? dt / 20 : dt / 3;
  wx.rain += T.MathUtils.clamp(target - wx.rain, -k, k);
  wx.cover += T.MathUtils.clamp(Math.min(1, target * 1.3) - wx.cover, -k * .8, k * .8);
  // roads soak up fast and dry slowly
  const wetTo = Math.min(1, wx.rain * 1.4);
  wetU.value += (wetTo - wetU.value) * Math.min(1, dt / (wetTo > wetU.value ? 12 : 60));
  if (mode !== 'auto' && Math.abs(wetU.value - wetTo) < .002) wetU.value = wetTo;
  // lightning in heavy rain
  if (wx.rain > .6 && (boltT -= dt) <= 0) { boltT = 7 + Math.random() * 20; flashT = .5; thunder(Math.random()); }
  flashT = Math.max(0, flashT - dt);
  wx.flash = flashT > 0 ? (Math.sin(flashT * 60) > 0 ? 1 : .3) * Math.min(1, flashT * 4) : 0;
  rainVolume(wx.rain);
  if (rain) {
    rain.visible = wx.rain > .01;
    const u = rainM.uniforms; u.time.value += dt; u.amount.value = wx.rain; u.flash.value = wx.flash * .5;
    u.origin.value.set(camera.position.x, camera.position.y, camera.position.z);
  }
}

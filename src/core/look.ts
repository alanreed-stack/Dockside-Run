// Shared hooks that let the day/night cycle and the weather change materials built anywhere in the world.
import * as T from 'three';

/** Lit materials whose glow follows the time of day: windows, shopfronts, lamps, headlights. */
export const glows: { m: T.MeshStandardMaterial; day: number; night: number }[] = [];
export const addGlow = <M extends T.MeshStandardMaterial>(m: M, day: number, night: number) => { glows.push({ m, day, night }); m.emissiveIntensity = day; return m; };

/** 0 is dry, 1 is soaked. Shared by every wet-capable material. */
export const wetU = { value: 0 };

/**
 * Makes a ground material react to rain: darker, glossier, with puddles that turn almost mirror-like.
 * Puddles come from noise on the world position, so they stay put as you drive. amount scales the effect (sidewalks dry faster).
 */
export function wettable<M extends T.MeshStandardMaterial>(m: M, amount = 1) {
  m.onBeforeCompile = s => {
    s.uniforms.wet = wetU; s.uniforms.wetAmt = { value: amount };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform float wet,wetAmt;varying vec3 vWP;
float wh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float wn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y);}
float wetMask(){float w=wet*wetAmt;float n=wn(vWP.xz/70.)*.65+wn(vWP.xz/17.)*.35;return w*mix(.55,1.,smoothstep(.55-w*.25,.7-w*.2,n));}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat wm=wetMask();diffuseColor.rgb*=1.-.45*wm;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.04,wm);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(mix(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz,smoothstep(.6,1.,wm)));');
  };
  m.customProgramCacheKey = () => 'wet' + amount;
  return m;
}

/** Weather as the sky and lights see it. Written by weather.ts, read by daylight.ts. */
export const wx = { rain: 0, cover: 0, flash: 0 };
/** 0 at noon, 1 at full night. Written by daylight.ts. */
export const nightU = { value: 0 };

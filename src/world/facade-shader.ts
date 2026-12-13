// Procedural office and tower facades, drawn per pixel instead of from a tiled photo.
// Each wall gets a grid of floors and window bays from its UVs (one UV unit is ~110 world units
// across and 100 up): spandrel bands, mullions, recessed reflective glass, and rooms that light up
// one by one after dark. No texture memory, crisp at any distance, and no repeating photo seams.
import * as T from 'three';
import { nightU } from '../core/look';

export interface FacadeStyle {
  bay: number;        // window bay width, world units (10 = 1 m)
  floor: number;      // floor height, world units
  wall: string;       // spandrel / structure colour
  frame: string;      // mullion colour
  glass: string;      // glass base colour
  span: number;       // fraction of each floor that is solid spandrel
  mull: number;       // half-width of the mullion as a fraction of the bay
  lit: number;        // fraction of rooms lit at full night
}

const frag = `
uniform vec3 fWall,fFrame,fGlass;uniform vec4 fGrid;uniform float fNight,fLit;varying vec2 vFUv;
float fh(vec2 p){return fract(sin(dot(p,vec2(41.37,289.13)))*43758.5453);}
`;

/** A standard material whose walls are a procedural curtain wall in the given style. */
export function facadeMaterial(s: FacadeStyle) {
  const m = new T.MeshStandardMaterial({ roughness: .8, metalness: 0, envMapIntensity: 1.4 });
  const u = {
    fWall: { value: new T.Color(s.wall) }, fFrame: { value: new T.Color(s.frame) }, fGlass: { value: new T.Color(s.glass) },
    fGrid: { value: new T.Vector4(110 / s.bay, 100 / s.floor, s.span, s.mull) }, fNight: nightU, fLit: { value: s.lit },
  };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFUv;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvFUv=uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + frag)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 fc=vec2(vFUv.x*fGrid.x,vFUv.y*fGrid.y),fid=floor(fc),ff=fract(fc);
        float fh1=fh(fid),fh2=fh(fid+vec2(17.3,5.1)),fh3=fh(vec2(fid.y,3.7));
        float fspan=step(ff.y,fGrid.z),fmull=1.-step(fGrid.w,ff.x)*step(ff.x,1.-fGrid.w);
        float fglass=(1.-fspan)*(1.-fmull);
        float frec=smoothstep(0.,.08,min(min(ff.x-fGrid.w,1.-fGrid.w-ff.x),min(ff.y-fGrid.z,1.-ff.y)));
        float fledge=smoothstep(.0,.02,ff.y)*(1.-smoothstep(fGrid.z-.03,fGrid.z,ff.y));
        vec3 fg=fGlass*(.8+.4*fh2)*(.55+.45*frec);
        vec3 fw=fWall*(.92+.16*fh3)*(1.-.25*(1.-fledge)*fspan);
        diffuseColor.rgb=mix(mix(fw,fFrame,fmull*(1.-fspan)),fg,fglass);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.82,.04+.12*fh2,fglass);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(fmull*(1.-fspan)*.6,.75,fglass);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float on=step(fh1,fLit*mix(.25,1.,fNight)*(.6+.8*fh3));
          vec3 room=mix(vec3(1.,.72,.42),vec3(.75,.85,1.),step(.7,fh2))*(.25+.9*pow(fh(fid+9.1),2.));
          float blind=.55+.45*smoothstep(.3,.7,fract(ff.y*1.3+fh2));
          totalEmissiveRadiance+=fglass*on*room*blind*frec*(.02+fNight*2.4); }`);
  };
  m.customProgramCacheKey = () => 'facade-proc';
  return m;
}

/** Tower and office styles used in place of photo facades 2, 5 and 6. */
export const PROC_STYLES: Record<number, FacadeStyle> = {
  2: { bay: 16, floor: 38, wall: '#4a5560', frame: '#2a3036', glass: '#5d7a92', span: .3, mull: .05, lit: .3 },
  5: { bay: 12, floor: 36, wall: '#2b3440', frame: '#1d232a', glass: '#405a70', span: .22, mull: .06, lit: .26 },
  6: { bay: 20, floor: 40, wall: '#8a98a4', frame: '#5e6b75', glass: '#6f93b0', span: .12, mull: .03, lit: .32 },
};

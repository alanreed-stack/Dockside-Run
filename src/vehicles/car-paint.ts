// Recolourable paint for downloaded car models that use one shared palette texture (Kenney style).
// The body's main palette patch is found from the texels under the body's triangles (area weighted) and
// flood filled into a mask; a shader paints that patch in the car's own colour, keeping its shading, and makes it glossy.
import * as T from 'three';

export interface PaintKey { color: T.Color; mask: T.Texture }
const keys = new WeakMap<T.Object3D, PaintKey | null>();

/** The most common palette colour under the model's body mesh (area weighted), in linear space. */
export function paintKey(root: T.Object3D): PaintKey | null {
  if (keys.has(root)) return keys.get(root)!;
  let body: T.Mesh | null = null, biggest = 0;
  root.traverse(o => {
    const m = o as T.Mesh; if (!m.isMesh || /wheel/i.test(m.name)) return;
    const n = m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count;
    if (/body/i.test(m.name) || /body/i.test(m.parent?.name || '')) { if (!body || n > biggest) { body = m; biggest = n; } }
  });
  if (!body) root.traverse(o => { const m = o as T.Mesh; if (m.isMesh && !/wheel/i.test(m.name)) { const n = m.geometry.attributes.position.count; if (n > biggest) { body = m; biggest = n; } } });
  const mesh = body as T.Mesh | null, mat = mesh && (mesh.material as T.MeshStandardMaterial), img = mat?.map?.image as CanvasImageSource & { width: number; height: number };
  if (!mesh || !img || !mesh.geometry.attributes.uv) { keys.set(root, null); return null; }
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
  const x = cv.getContext('2d', { willReadFrequently: true })!; x.drawImage(img, 0, 0);
  const px = x.getImageData(0, 0, cv.width, cv.height).data, g = mesh.geometry, uv = g.attributes.uv, pos = g.attributes.position;
  // label the palette into patches: neighbouring texels joined across smooth gradient steps
  const W = cv.width, H = cv.height, label = new Int32Array(W * H).fill(-1), stack: number[] = [];
  const smooth = (o: number, q: number) => Math.abs(px[q] - px[o]) + Math.abs(px[q + 1] - px[o + 1]) + Math.abs(px[q + 2] - px[o + 2]) < 14;
  let nl = 0;
  for (let s0 = 0; s0 < W * H; s0++) {
    if (label[s0] >= 0) continue; label[s0] = nl; stack.push(s0);
    while (stack.length) {
      const i = stack.pop()!, x0 = i % W, y0 = (i / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x1 = x0 + dx, y1 = y0 + dy; if (x1 < 0 || y1 < 0 || x1 >= W || y1 >= H) continue;
        const j = y1 * W + x1; if (label[j] < 0 && smooth(i * 4, j * 4)) { label[j] = nl; stack.push(j); }
      }
    }
    nl++;
  }
  // the patch covering the most body surface is the paint
  const idx = g.index ? (i: number) => g.index!.getX(i) : (i: number) => i, tris = (g.index ? g.index.count : pos.count) / 3;
  const votes = new Map<number, number>(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  for (let t = 0; t < tris; t++) {
    const i0 = idx(t * 3), i1 = idx(t * 3 + 1), i2 = idx(t * 3 + 2);
    a.fromBufferAttribute(pos, i0); b.fromBufferAttribute(pos, i1); c.fromBufferAttribute(pos, i2);
    const area = b.sub(a).cross(c.sub(a)).length();
    const u = (uv.getX(i0) + uv.getX(i1) + uv.getX(i2)) / 3, v = (uv.getY(i0) + uv.getY(i1) + uv.getY(i2)) / 3;
    const sx = Math.min(W - 1, Math.max(0, Math.floor((u - Math.floor(u)) * W)));
    const sy = Math.min(H - 1, Math.max(0, Math.floor((v - Math.floor(v)) * H))); // glTF uv: v down
    const l = label[sy * W + sx]; votes.set(l, (votes.get(l) || 0) + area);
  }
  // patches the body uses that share the winner's hue are the same paint, shaded differently
  const means = new Map<number, number[]>();
  for (let i = 0; i < W * H; i++) { const l = label[i]; if (!votes.has(l)) continue; const m = means.get(l) || means.set(l, [0, 0, 0, 0]).get(l)!; m[0] += px[i * 4]; m[1] += px[i * 4 + 1]; m[2] += px[i * 4 + 2]; m[3]++; }
  const hsl = (m: number[]) => new T.Color(m[0] / m[3] / 255, m[1] / m[3] / 255, m[2] / m[3] / 255).getHSL({ h: 0, s: 0, l: 0 });
  // grey chassis, tyres and glass often cover more area than the paint, so coloured patches count far more
  let best = -1, most = 0;
  for (const [k, w] of votes) { const sc = w * (hsl(means.get(k)!).s > .25 ? 1 : .15); if (sc > most) { most = sc; best = k; } }
  if (best < 0) { keys.set(root, null); return null; }
  const ref = hsl(means.get(best)!), same = new Set<number>();
  for (const [l, m] of means) { const q = hsl(m), dh = Math.min(Math.abs(q.h - ref.h), 1 - Math.abs(q.h - ref.h)); if (l === best || (dh < .04 && Math.abs(q.s - ref.s) < .25 && q.s > .15 && ref.s > .15)) same.add(l); }
  const mask = new Uint8Array(W * H), sum = [0, 0, 0]; let n = 0;
  for (let i = 0; i < W * H; i++) if (label[i] === best) { sum[0] += px[i * 4]; sum[1] += px[i * 4 + 1]; sum[2] += px[i * 4 + 2]; n++; }
  for (let i = 0; i < W * H; i++) if (same.has(label[i])) mask[i] = 1;
  const mc = document.createElement('canvas'); mc.width = W; mc.height = H; const mx = mc.getContext('2d')!, md = mx.createImageData(W, H);
  for (let i = 0; i < W * H; i++) { const v = mask[i] ? 255 : 0; md.data[i * 4] = md.data[i * 4 + 1] = md.data[i * 4 + 2] = v; md.data[i * 4 + 3] = 255; }
  mx.putImageData(md, 0, 0);
  const tex = new T.CanvasTexture(mc); tex.flipY = mat!.map!.flipY; tex.magFilter = T.NearestFilter; tex.minFilter = T.NearestFilter; tex.generateMipmaps = false;
  const col = new T.Color().setRGB(sum[0] / n / 255, sum[1] / n / 255, sum[2] / n / 255, T.SRGBColorSpace);
  const out = { color: col, mask: tex }; keys.set(root, out); return out;
}

/**
 * A copy of a car model's palette material as glossy car finishes: paint with a clear coat (and, when
 * recoloured, the car's own colour on the body and bumpers), dark tinted glass, satin black trim,
 * chrome bits, matte tyres and alloy rims. The surfaces are told apart by where the Kenney car palette
 * keeps them (u in eighths from the left, v in quarters from the top). paint is shared, so damage-view can tint it cheaply.
 */
export function carMaterial(base: T.MeshStandardMaterial, key: PaintKey | null, paint: T.Color, wheel: boolean) {
  const m = new T.MeshPhysicalMaterial({
    name: base.name, map: base.map, color: base.color.clone(), roughness: .5, metalness: .05, envMapIntensity: 1.35,
    clearcoat: wheel ? 0 : 1, clearcoatRoughness: .05, side: base.side, transparent: base.transparent,
  });
  const u = { paintKey: { value: key ? key.color : new T.Color() }, paintCol: { value: paint }, paintMask: { value: key ? key.mask : null } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 paintKey,paintCol;uniform sampler2D paintMask;float pm=0.,gl=0.,tr=0.,lo=0.,ch=0.,cc=0.;\n' +
        'float box2(vec2 q,float x0,float x1,float y0,float y1){return step(x0,q.x)*step(q.x,x1)*step(y0,q.y)*step(q.y,y1);}')
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec3 tx=diffuseColor.rgb; vec2 q=fract(vMapUv);
#ifdef CAR_WHEEL
          tr=box2(q,.25,.375,.5,.75); // tyre rubber; the rest of the wheel is the rim
          diffuseColor.rgb=mix(tx*1.1,tx*.55,tr);
#else
          gl=box2(q,0.,.125,.75,1.); tr=box2(q,.25,.375,.5,.75); ch=box2(q,.75,.875,.5,.75);
#ifdef CAR_PAINT
          pm=texture2D(paintMask,vMapUv).r; lo=box2(q,.375,.5,.5,.75)*(1.-pm);
          float shade=dot(tx,vec3(.3,.59,.11))/max(dot(paintKey,vec3(.3,.59,.11)),.02);
          diffuseColor.rgb=mix(tx,paintCol*min(shade,1.15),pm);
          diffuseColor.rgb=mix(diffuseColor.rgb,paintCol*.62,lo); // bumpers and sills in the body colour, a shade darker
          ch*=1.-pm; cc=pm+lo;
#else
          cc=1.-gl-tr; // police and taxi liveries keep their own colours
#endif
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.024,.03),gl); // tinted glass
          diffuseColor.rgb=mix(diffuseColor.rgb,tx*.35,tr);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.82,.85),ch);
#endif
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
#ifdef CAR_WHEEL
        roughnessFactor=mix(.35,.92,tr);
#else
        roughnessFactor=mix(mix(mix(roughnessFactor,.32,cc),.04,gl),.62,tr); roughnessFactor=mix(roughnessFactor,.16,ch);
#endif`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
#ifdef CAR_WHEEL
        metalnessFactor=mix(.75,0.,tr);
#else
        metalnessFactor=mix(mix(metalnessFactor,.35,pm),1.,ch);
#endif`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=cc;\n#endif');
  };
  m.defines = wheel ? { CAR_WHEEL: '' } : key ? { CAR_PAINT: '' } : {};
  m.customProgramCacheKey = () => wheel ? 'carwheel' : key ? 'carpaint' : 'carbody';
  return m;
}

// The Connector: elevated deck, barriers, median, pillars, ramp embankments. Pillars are solid.
import * as T from 'three';
import { mat, unit, lin } from '../core/materials';
import { wettable } from '../core/look';
import { applyTexSet } from '../core/assets';
import { many, Inst } from '../core/build';
import { ChunkedGeo, Geo, P3, UP } from '../core/geo';
import { nodes, edges, elevated, joints, edgePoint, edgeHeight, project, rampT, segDist, edgesNear, GEdge, SIDEWALK } from './roadgraph';
import { terrainH } from './terrain';
import { DECK } from './roadgraph';
import { addSolid, makeBox } from './collision';
import { ribbon, disc, layered, roadTextures } from './roads-mesh';

const STEP = 20, DOWN: P3 = [0, -1, 0];

/** Inside the deck of a different elevated edge? Used to leave gaps in barriers where roads join. */
const otherDeck = (self: GEdge, x: number, y: number, m: number) => elevated.some(e => e !== self && (() => { const p = project(e, x, y); return p.s > -2 && p.s < e.len + 2 && Math.abs(p.lat) < e.half + m; })());
const nearGroundRoad = (x: number, y: number, m: number) => edgesNear(x, y).some(i => !edges[i].elevated && segDist(edges[i], x, y) < edges[i].half + m);

/** Vertical strip along an edge at a sideways offset, from bottom(s) to top(s), facing out (sign of lat). */
function wall(g: Geo, e: GEdge, s0: number, s1: number, lat: number, face: number, bottom: (s: number, x: number, y: number) => number, top: (s: number) => number) {
  const n = Math.max(1, Math.ceil((s1 - s0) / STEP)), out: P3 = [-e.dy * face, 0, e.dx * face];
  for (let i = 0; i < n; i++) {
    const sa = s0 + (s1 - s0) * i / n, sb = s0 + (s1 - s0) * (i + 1) / n, a = edgePoint(e, sa, lat), b = edgePoint(e, sb, lat);
    g.quadF(out, [a.x, bottom(sa, a.x, a.y), a.y], [b.x, bottom(sb, b.x, b.y), b.y], [b.x, top(sb), b.y], [a.x, top(sa), a.y]);
  }
}

export function buildHighway() {
  const tx = roadTextures();
  const deck = new ChunkedGeo(), concrete = new ChunkedGeo(), paint = new ChunkedGeo(), pillars: Inst[] = [];
  for (const e of elevated) {
    const mid = edgePoint(e, e.len / 2), dg = deck.at(mid.x, mid.y), cg = concrete.at(mid.x, mid.y), pg = paint.at(mid.x, mid.y);
    const top = (s: number) => edgeHeight(e, s) + .4, under = (s: number) => edgeHeight(e, s) - 5;
    const ramp = e.kind === 'ramp', solidPart = (s: number) => ramp && rampT(e, s) < .55;
    const bottom = (s: number, x: number, y: number) => solidPart(s) ? terrainH(x, y) - 1 : under(s);
    const sub = e.kind !== 'highway';
    ribbon(dg, e, 0, e.len, -e.half, e.half, (x, y, s) => top(s) - (sub && otherDeck(e, x, y, 0) ? .2 : 0), 160);
    // underside where it's in the air
    const air: [number, number][] = [];
    if (ramp) { const sAt = (k: number) => nodes[e.a].deck ? (1 - k) * e.len : k * e.len; const a = sAt(.55), b = sAt(1); air.push([Math.min(a, b), Math.max(a, b)]); } else air.push([0, e.len]);
    for (const [s0, s1] of air) ribbon(cg, e, s0, s1, -e.half, e.half, (_x, _y, s) => under(s), 0, DOWN);
    for (const sgn of [-1, 1]) wall(cg, e, 0, e.len, sgn * e.half, sgn, bottom, top);
    if (ramp) { // end face of the embankment
      const s = nodes[e.a].deck ? .45 * e.len : .55 * e.len, a = edgePoint(e, s, -e.half), b = edgePoint(e, s, e.half), f = nodes[e.a].deck ? -1 : 1;
      cg.quadF([e.dx * f, 0, e.dy * f], [a.x, terrainH(a.x, a.y) - 1, a.y], [b.x, terrainH(b.x, b.y) - 1, b.y], [b.x, under(s), b.y], [a.x, under(s), a.y]);
    }
    // barriers, with gaps where another deck joins
    for (const sgn of [-1, 1]) for (let s = 0; s < e.len; s += STEP) {
      const s1 = Math.min(e.len, s + STEP), m = edgePoint(e, (s + s1) / 2, sgn * (e.half - 1));
      if (otherDeck(e, m.x, m.y, 1) || (ramp && rampT(e, (s + s1) / 2) < .04)) continue;
      const hb = (q: number) => top(q) + 6;
      wall(cg, e, s, s1, sgn * e.half, sgn, (q) => top(q) - .4, hb);
      wall(cg, e, s, s1, sgn * (e.half - 2.5), -sgn, (q) => top(q) - .4, hb);
      ribbon(cg, e, s, s1, Math.min(sgn * e.half, sgn * (e.half - 2.5)), Math.max(sgn * e.half, sgn * (e.half - 2.5)), (_x, _y, q) => hb(q));
    }
    // paint
    const P = (_x: number, _y: number, s: number) => top(s) + .25;
    for (const sgn of [-1, 1]) for (let s = 0; s < e.len; s += STEP / 2) {
      const s1 = Math.min(e.len, s + STEP / 2), m = edgePoint(e, (s + s1) / 2, sgn * (e.half - 8));
      if (sub && otherDeck(e, m.x, m.y, 2)) continue; // no ramp edge line painted over the highway's own lanes
      ribbon(pg, e, s, s1, sgn * (e.half - 9), sgn * (e.half - 7.5), P);
    }
    if (e.kind === 'highway') {
      for (const sgn of [-1, 1]) {
        wall(cg, e, 0, e.len, sgn * 1.5, sgn, (q) => top(q) - .4, (q) => top(q) + 5); // median barrier
        for (const l of [27, 51]) for (let s = 0; s < e.len; s += 40) ribbon(pg, e, s, Math.min(e.len, s + 18), sgn * (l - .7), sgn * (l + .7), P);
      }
      ribbon(cg, e, 0, e.len, -1.5, 1.5, (_x, _y, s) => top(s) + 5);
      for (const [n, s] of [[nodes[e.a], 0], [nodes[e.b], e.len]] as [typeof nodes[0], number][]) { // close off the wide end where it narrows to a ramp
        if (n.edges.filter(i => edges[i].kind === 'highway').length !== 1) continue;
        for (const sgn of [-1, 1]) {
          const a = edgePoint(e, s, sgn * 38), b = edgePoint(e, s, sgn * e.half), h = top(s);
          for (const f of [-1, 1]) cg.quadF([e.dx * f, 0, e.dy * f], [a.x, h - 5.4, a.y], [b.x, h - 5.4, b.y], [b.x, h + 6, b.y], [a.x, h + 6, a.y]);
        }
      }
    }
    // pillars
    const rot = Math.atan2(e.dy, e.dx);
    for (let s = e.kind === 'highway' ? 50 : 40; s < e.len; s += e.kind === 'highway' ? 100 : 80) {
      if (solidPart(s)) continue;
      for (const lat of e.kind === 'highway' ? [-40, 40] : [0]) {
        const p = edgePoint(e, s, lat); if (nearGroundRoad(p.x, p.y, SIDEWALK + 8)) continue;
        const g = terrainH(p.x, p.y), u = under(s);
        pillars.push([p.x, (g + u) / 2, p.y, 10, u - g, 10, -rot]); addSolid(makeBox(p.x, p.y, 10, 10, rot));
      }
    }
  }
  for (const j of joints) disc(deck.at(j.n.x, j.n.y), j.n.x, j.n.y, j.r, (x, y) => terrainH(x, y) + DECK + .22, 160); // just under the decks, so it never flickers against them
  const deckM = new T.MeshStandardMaterial({ map: tx.asphalt, roughness: .72, bumpMap: tx.roadBump, bumpScale: .8 }), concM = new T.MeshStandardMaterial({ color: lin('#b9b6ae'), roughness: .85 });
  applyTexSet(deckM, 'asphalt', 160);
  deck.add(layered(wettable(deckM), 1));
  concrete.add(concM);
  paint.add(layered(wettable(new T.MeshStandardMaterial({ color: lin('#e4e4de'), roughness: .6 }), .8), 3), false);
  many(unit, mat('#a7a49c', .85), pillars);
}

// Drives an AI car along the road graph to a target point: used by cars that flee in the story and by
// street-race rivals. It replans every second, skips nodes it has already passed, and brakes into sharp corners.
import { Car } from '../state';
import { nodes, nearestNode, route } from '../world/roadgraph';
import { angDiff } from '../config';
import { drive } from './traffic';

export function steerTo(c: Car, t: { x: number; y: number }, dt: number, top: number) {
  c.pathT = (c.pathT || 0) - dt;
  if (!c.path || !c.path.length || c.pathT <= 0 || c.pathTo !== t) { c.path = route(nearestNode(c.x, c.y, c.layer || 0), nearestNode(t.x, t.y)); c.pathT = 1; c.pathTo = t; }
  // drop nodes already reached, and a first node the car has already driven past (it would circle back for it)
  const past = () => { const a = nodes[c.path[0]], b = nodes[c.path[1]]; return (a.x - c.x) * (b.x - a.x) + (a.y - c.y) * (b.y - a.y) < 0; };
  while (c.path.length > 1 && (Math.hypot(nodes[c.path[0]].x - c.x, nodes[c.path[0]].y - c.y) < 50 || past())) c.path.shift();
  // past the last node, head straight for the target
  const n = c.path.length > 1 ? nodes[c.path[0]] : t, turn = angDiff(Math.atan2(n.y - c.y, n.x - c.x), c.a);
  if (c.stuck > 0) { c.stuck -= dt; drive(c, dt, -1, turn > 0 ? 1 : -1, false, 150); return; }
  // brake into sharp corners so the car makes the turn instead of looping around the node
  const sharp = Math.abs(turn), gas = sharp > 1 && c.v > 70 ? -.6 : sharp > .5 && c.v > 120 ? 0 : 1;
  const ox = c.x, oy = c.y; drive(c, dt, gas, Math.max(-1, Math.min(1, turn * 3)), false, top);
  c.slow = Math.hypot(c.x - ox, c.y - oy) < 15 * dt ? (c.slow || 0) + dt : 0; if (c.slow > .8) { c.stuck = .8; c.slow = 0; }
}

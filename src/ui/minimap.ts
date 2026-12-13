// Top-right city map drawn on a 2D canvas.
import { N, BLOCK, ROAD, SIZE } from '../config';
import { S } from '../state';
import { garage } from '../world/layout';

let mm: CanvasRenderingContext2D;
export function initMinimap() { mm = (document.getElementById('map') as HTMLCanvasElement).getContext('2d')!; }

/** a is the player's heading. */
export function drawMinimap(a: number) {
  const { player, job, crates, cops } = S;
  const s = 150 / SIZE; mm.fillStyle = '#16242a'; mm.fillRect(0, 0, 150, 150); mm.fillStyle = '#3b4d55';
  for (let k = 0; k <= N; k++) { mm.fillRect(k * BLOCK * s, 0, ROAD * s, 150); mm.fillRect(0, k * BLOCK * s, 150, ROAD * s); }
  const md = (o: { x: number; y: number }, c: string, r: number) => { mm.fillStyle = c; mm.fillRect(o.x * s - r, o.y * s - r, r * 2, r * 2); };
  md({ x: garage.x + 55, y: garage.y + 55 }, '#3ddc91', 3); crates.forEach(c => c.wait <= 0 && md(c, c.kind === 'health' ? '#ff8fb0' : '#9fd4ff', 2));
  md(job, '#ffc247', 4); cops.forEach(c => md(c, '#ff4d42', 3)); md(player, '#fff', 3);
  mm.strokeStyle = '#fff'; mm.lineWidth = 2; mm.beginPath(); mm.moveTo(player.x * s, player.y * s); mm.lineTo(player.x * s + Math.cos(a) * 10, player.y * s + Math.sin(a) * 10); mm.stroke();
}

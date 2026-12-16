// How Jo moves on foot: she speeds up and slows down instead of snapping between standing and full speed,
// jogs at first and breaks into a sprint after a moment of running straight, turns quickly when slow and in
// wider arcs at a sprint (leaning into the turn), walks backwards when backing up, and her feet make soft
// steps in time with her stride. The animation reads move.v and move.lean (render.ts and rigged.ts).
import { S, keys } from '../state';
import { tryMove } from '../world/collision';
import { bang } from '../audio/sound';

export const JOG = 82, SPRINT = 128, SLOW = 50, BACK = 42, ROLL = 150;
/** v: speed along her heading (negative backing up); turn: how fast she is turning; runT: seconds running
 *  straight (sprint builds from it); lean: sideways lean into a turn; stride: distance since the last step. */
export const move = { v: 0, turn: 0, runT: 0, lean: 0, stride: 0, land: 0 };

/** Back to standing still (a new round, getting out of a car, the end of a train ride). */
export function stopJo() { Object.assign(move, { v: 0, turn: 0, runT: 0, lean: 0, stride: 0 }); }

export function walkPlayer(dt: number) {
  const { player } = S, f = S.fx;
  const steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), fwd = !!keys.up, back = !!keys.down && !keys.up;
  const roll = S.clock - f.rollAt < .7, slow = S.aiming || S.crouch;
  // a sprint builds up after about a second of running straight ahead; turning hard or stopping resets it
  move.runT = fwd && !slow && !roll && Math.abs(move.turn) < 3 ? Math.min(2, move.runT + dt) : 0;
  const sprint = Math.min(1, Math.max(0, (move.runT - .9) / .6));
  const want = roll ? ROLL : fwd ? (slow ? SLOW : JOG + (SPRINT - JOG) * sprint) : back ? -(slow ? 30 : BACK) : 0;
  // she gets going quickly and stops in a step or two; a roll takes off at once
  const acc = roll ? 2400 : want === 0 ? 560 : Math.abs(want) > Math.abs(move.v) ? 380 : 300;
  move.v += Math.sign(want - move.v) * Math.min(Math.abs(want - move.v), acc * dt);
  // turning eases in; fast on the spot, a wider arc at a full sprint
  const rate = 4.2 - 2 * Math.min(1, Math.max(0, move.v) / SPRINT);
  move.turn += (steer * rate - move.turn) * Math.min(1, dt * 14);
  player.a += move.turn * dt;
  move.lean += (move.turn / 4.2 * Math.max(0, move.v) / SPRINT * .1 - move.lean) * Math.min(1, dt * 8);
  if (Math.abs(move.v) < .5) { S.fx.push = 0; return; }
  const x0 = player.x, y0 = player.y, nx = x0 + Math.cos(player.a) * move.v * dt, ny = y0 + Math.sin(player.a) * move.v * dt;
  let l = tryMove(player.layer, player.x, player.y, nx, player.y, 7); if (l >= 0) { player.x = nx; player.layer = l; }
  l = tryMove(player.layer, player.x, player.y, player.x, ny, 7); if (l >= 0) { player.y = ny; player.layer = l; }
  const went = Math.hypot(player.x - x0, player.y - y0);
  // walking straight into a wall: she slows right down, and after a moment leans on it and pushes
  if (went < Math.abs(move.v) * dt * .3) { move.v = Math.sign(move.v) * Math.min(Math.abs(move.v), 25); move.runT = 0; }
  S.fx.push = fwd && went < .05 ? S.fx.push + dt : 0;
  // footsteps: softer and quicker walking, heavier at a sprint; none in the air or while rolling
  move.stride += went;
  const len = move.v > 95 ? 34 : move.v > 45 ? 28 : 19;
  if (move.stride > len) { move.stride = 0; if (S.clock - f.jumpAt > .6 && !roll) bang(S.crouch ? .006 : .01 + Math.max(0, move.v) / SPRINT * .012, 170 + Math.random() * 60, .05); }
}

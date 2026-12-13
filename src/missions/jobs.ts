// Courier jobs: pick up a package, deliver it against the clock, get paid.
import { S } from '../state';
import { roadPoint } from '../world/roadgraph';
import { WORLD_W, WORLD_H } from '../world/terrain';
import { beep } from '../audio/sound';
import { toast } from '../ui/hud';

const BEST_KEY = 'dockside-best';
export function loadBest() { try { S.best = +localStorage.getItem(BEST_KEY) || 0; } catch (e) { /* storage blocked */ } }

export function earn(n: number) {
  S.cash = Math.max(0, S.cash + n);
  if (S.cash > S.best) { S.best = S.cash; try { localStorage.setItem(BEST_KEY, String(S.best)); } catch (e) { /* storage blocked */ } }
}

export function newJob() {
  const { job, player } = S;
  const stage = job && job.stage === 0 ? 1 : 0;
  let p: { x: number; y: number }; const from = player || { x: WORLD_W / 2, y: WORLD_H / 2 };
  let n = 0;
  do p = roadPoint(); while ((Math.hypot(p.x - from.x, p.y - from.y) < 800 || Math.hypot(p.x - from.x, p.y - from.y) > 2600) && ++n < 200);
  const d = Math.hypot(p.x - from.x, p.y - from.y);
  S.job = { x: p.x, y: p.y, stage, time: stage ? Math.round(d / 140 + 12) : 0, pay: Math.round(d / 4 / 10) * 10 };
}

export function updateJob(dt: number) {
  const { player } = S;
  if (S.job.stage) { S.job.time -= dt; if (S.job.time <= 0) { toast('Too slow. Deal is off.'); S.job = null; newJob(); } }
  const job = S.job;
  if (player.layer === 0 && Math.hypot(player.x - job.x, player.y - job.y) < 42) {
    beep(880, .15);
    if (job.stage) { earn(job.pay); toast(`Delivered! +$${job.pay}`); } else toast('Package loaded. Go!');
    newJob();
  }
}

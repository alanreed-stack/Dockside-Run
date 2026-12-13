// Round setup and the per-frame simulation step.
import { road } from './config';
import { S } from './state';
import { mkCar, trafficCar, drive, updateTraffic } from './vehicles/traffic';
import { ped, walkPlayer, updatePeds } from './characters/peds';
import { armUp, updateCombat } from './combat/weapons';
import { updatePolice } from './police/police';
import { newJob, updateJob } from './missions/jobs';
import { keys } from './state';

export function reset() {
  S.car = mkCar(road(4) + 26, road(4) + 120, -Math.PI / 2, '#ffc247', 'player');
  S.player = { x: S.car.x + 30, y: S.car.y, a: 0, inCar: S.car };
  S.cars = [S.car]; for (let i = 0; i < 34; i++) S.cars.push(trafficCar());
  S.peds = Array.from({ length: 70 }, ped); S.cops = []; S.heat = 0; S.bust = 0; armUp(); newJob();
}

/** Knocked out or busted: drop the job and start over (cash is kept). */
function restart() { S.job = null; reset(); }

export function update(dt: number) {
  S.clock += dt; if (updateCombat(dt)) { restart(); return; }
  const { player } = S, inCar = player.inCar;
  if (inCar) {
    drive(inCar, dt, (keys.up ? 1 : 0) - (keys.down ? 1 : 0), (keys.right ? 1 : 0) - (keys.left ? 1 : 0), keys.brake, 330);
    player.x = inCar.x; player.y = inCar.y;
  } else walkPlayer(dt);
  updateTraffic(dt, inCar);
  updatePeds(dt, inCar);
  if (updatePolice(dt, inCar)) { restart(); return; }
  updateJob(dt);
}

// Round setup and the per-frame simulation step.
import { resetFeed, feedEvent } from './ui/feed';
import { nodes, edges, edgePoint, LANE, roadPoint } from './world/roadgraph';
import { zone } from './world/districts';
import { S } from './state';
import { mkCar, trafficCar, drive, updateTraffic } from './vehicles/traffic';
import { ped, updatePeds } from './characters/peds';
import { walkPlayer, stopJo } from './characters/jo-move';
import { armUp, updateCombat } from './combat/weapons';
import { updatePolice } from './police/police';
import { refreshOffers, updateMissions, failMission } from './missions/missions';
import { keys } from './state';
import { settings } from './core/settings';
import { foodTrucks, tickEvents, resetEvents } from './world/events';
import { updateTrains, resetTrains, ride } from './vehicles/train';
import { checkPeaches } from './world/peaches';
import { tickDrops } from './world/dropped-cash';
import { tickSave, type Spot } from './save';
import { flying } from './world/stunts';
import { tickBodyShops } from './world/body-shops';
import { tickProperties } from './world/properties';
import { tickCarLot, lotCars } from './world/car-lot';
import { tickChallenges, loadDaily } from './missions/challenges';
import { tickDrift } from './missions/drift';
import { tickTrials, endTrial } from './missions/trials';
import { tickExports } from './missions/exports';
import { tickEncounters, resetEncounters } from './missions/encounters';

/** The street right outside the respray garage, the Southside home base. */
function spawnPoint() {
  const [gx, gy, gw, gh] = zone('garage').rect, cx = gx + gw / 2, cy = gy + gh / 2;
  let best = edges[0], bd = 1e18;
  for (const e of edges) {
    if (!e.ground || Math.abs(e.dx) > .3) continue; // a north-south street
    const A = nodes[e.a], B = nodes[e.b]; if (Math.min(A.y, B.y) > cy || Math.max(A.y, B.y) < cy) continue;
    const d = Math.abs((A.x + B.x) / 2 - cx); if (A.x > cx && d < bd) { bd = d; best = e; }
  }
  const north = best.dy < 0 ? 1 : -1, s = (cy + 60 - nodes[best.a].y) / best.dy;
  return { p: edgePoint(best, s, north * LANE / 2), a: -Math.PI / 2 };
}

/** A new round at the garage, or at a saved spot (in the saved car, or on foot with her car back at the garage). */
export function reset(spot?: Spot) {
  const sp = spawnPoint(); stopJo(); endTrial(); resetEncounters(); loadDaily();
  if (spot?.car) { S.car = mkCar(spot.x, spot.y, spot.a, spot.car.color, 'player', spot.car.kind); S.player = { x: spot.x, y: spot.y, a: spot.a, inCar: S.car, layer: 0 }; }
  else if (spot) { S.car = mkCar(sp.p.x, sp.p.y, sp.a, '#ffc247', 'parked', 'sports'); S.player = { x: spot.x, y: spot.y, a: spot.a, inCar: null, layer: 0 }; }
  else {
    S.car = mkCar(sp.p.x, sp.p.y, sp.a, '#ffc247', 'player');
    S.player = { x: S.car.x + 30, y: S.car.y, a: 0, inCar: S.car, layer: 0 };
  }
  S.car.own = true; // Jo's own wheels never go on the export list
  S.cars = [S.car, ...parkedBikes(), ...foodTrucks(), ...lotCars()]; resetEvents(); resetTrains(); for (let i = 0; i < Math.round(45 * settings.gfx.crowd); i++) S.cars.push(trafficCar(150, 1800));
  S.peds = Array.from({ length: Math.round(80 * settings.gfx.crowd) }, () => ped(60, 1200)); S.cops = []; S.heat = 0; S.bust = 0; S.heli = null; S.seen = null; S.searching = false; S.blockT = 0; S.crouch = false; armUp(); S.mission = null; S.wp = null; refreshOffers(); resetFeed();
}

/** A motorbike parked behind the player's car, and a few more on streets around town. */
function parkedBikes() {
  const c = S.car, out = [mkCar(c.x - Math.cos(c.a) * 30 + Math.cos(c.a - 1.57) * 30, c.y - Math.sin(c.a) * 30 + Math.sin(c.a - 1.57) * 30, c.a, '#d8452f', 'parked', 'bike')];
  for (let i = 0; i < 6; i++) { const p = roadPoint(); out.push(mkCar(p.x, p.y, Math.random() * 6.3, ['#d8452f', '#2f6fd8', '#1b1d21', '#e8b52a'][i % 4], 'parked', 'bike')); }
  return out;
}

/** Knocked out or busted: the mission fails and the round starts over (cash and story are kept). */
function restart() { failMission('you got stopped'); reset(); }

export function update(dt: number) {
  if (S.ko > 0) { if ((S.ko -= dt) <= 0) restart(); return; } // the knocked-out screen plays out first
  S.clock += dt; if (updateCombat(dt)) { S.ko = 2.6; feedEvent('ko'); return; }
  const { player } = S, inCar = player.inCar;
  if (inCar) {
    const hold = S.mission?.count > 0; // a race countdown holds the car on the line
    if (!flying(inCar, dt)) drive(inCar, dt, hold ? 0 : (keys.up ? 1 : 0) - (keys.down ? 1 : 0), (keys.right ? 1 : 0) - (keys.left ? 1 : 0), hold || keys.brake, inCar.hp !== undefined && inCar.hp < 30 ? 250 : 330); // a smoking car is slower
    player.x = inCar.x; player.y = inCar.y; player.layer = inCar.layer || 0;
  } else if (!ride.on) walkPlayer(dt);
  if (inCar || ride.on) stopJo(); // she gets out standing still
  updateTrains(dt);
  updateTraffic(dt, inCar);
  updatePeds(dt, inCar); tickEvents(dt);
  if (updatePolice(dt, inCar)) { restart(); return; }
  updateMissions(dt); checkPeaches(); tickDrops(dt); tickBodyShops(dt); tickProperties(dt); tickCarLot(dt); tickChallenges(dt); tickDrift(dt); tickTrials(dt); tickExports(dt); tickEncounters(dt); tickSave(dt);
}

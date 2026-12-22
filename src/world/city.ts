// Builds the static city in order: terrain, lots, roads, the highway, buildings, landmarks, props.
import { buildTerrain } from './terrain';
import { planLots, lots } from './lots';
import { buildRoads } from './roads-mesh';
import { buildHighway } from './highway-mesh';
import { buildBuildings } from './buildings';
import { buildLandmarks } from './landmarks';
import { buildPeachline } from './peachline';
import { buildProps } from './props';
import { buildTrafficLights } from './traffic-lights';
import { addSolid } from './collision';
import { planEvents } from './events';
import { buildRail } from './rail';
import { buildLockerRoom } from './locker-room';

import { buildPeaches } from './peaches';
import { buildStunts } from './stunts';
import { buildCourses, loadTrials } from '../missions/trials';
import { initTrialView } from './trial-view';
import { buildYard, loadExports } from '../missions/exports';
import { buildBodyShops } from './body-shops';
import { buildProperties } from './properties';
import { buildCarLot } from './car-lot';
export function buildCity() {
  buildTerrain();
  planLots();
  for (const l of lots) addSolid(l.box);
  buildRoads();
  buildHighway();
  buildRail();
  buildBuildings();
  buildLandmarks();
  buildLockerRoom();
  buildPeachline();
  buildProps();
  buildTrafficLights();
  planEvents();
  buildPeaches(); buildStunts(); buildBodyShops(); buildProperties(); buildCarLot();
  buildCourses(); loadTrials(); initTrialView(); buildYard(); loadExports();
}

// Entry point: builds the world in a fixed order (the seeded city layout depends on it), then runs the loop.
import './ui/style.css';
import { $ } from './config';
import { S, keys } from './state';
import { initRenderer, resize, renderer } from './core/renderer';
import { initScene, scene } from './core/scene';
import { initGraphics } from './core/post';
import { loadAssets } from './core/assets';
import { loadSettings } from './core/settings';
import { initDaylight } from './core/daylight';
import { initReflections } from './core/reflections';
import { initWeather } from './core/weather';
import { initSettingsMenu } from './ui/settings-menu';
import { initShopMenu, tickShop } from './ui/shop-menu';
import { initSpeedo, tickSpeedo } from './ui/speedo';
import { initDrift, drift } from './missions/drift';
import { gps } from './ui/gps';
import { courses, records, trial, startTrial, endTrial } from './missions/trials';
import { ghostInfo } from './world/trial-view';
import { exportsState, yard, wantFor } from './missions/exports';
import { drops, dropCash } from './world/dropped-cash';
import { initWardrobe, tickWardrobe, change as changeOutfit } from './ui/wardrobe';
import { tickLocker, room as lockerRoom } from './world/locker-room';
import { jo as joOutfit } from './characters/wardrobe';
import { initPause } from './ui/pause';
import { truckSpots, gameState } from './world/events';
import { billboardSpots } from './world/billboards';
import { STATIONS } from './world/rail';
import { trains, ride } from './vehicles/train';
import { lastPhoto } from './ui/camera';
import { peaches, found } from './world/peaches';
import { timeScale, kickers, cleared as stuntsCleared } from './world/stunts';
import { move as joMove } from './characters/jo-move';
import { shops, bodyShopState } from './world/body-shops';
import { enc, startEncounter } from './missions/encounters';
import { slots, kept, lotState } from './world/car-lot';
import { glowInfo } from './vehicles/underglow';
import { daily, progress, loadDaily } from './missions/challenges';
import { props, owned as propsOwned, propState, useProperty } from './world/properties';
import { guns, owned, select } from './combat/arsenal';
import { smokes, smokeBlocks } from './combat/smoke';
import { CHAPTERS } from './missions/story';
import { initAccess } from './ui/access';
import { initPhone, tickPhone } from './ui/phone';
import { tickFeed } from './ui/feed';
import { tickRadio } from './audio/radio';
import { wx } from './core/look';
import { pollGamepad } from './ui/gamepad';
import { loadGarage, look } from './missions/shop';
import { buildCity } from './world/city';
import { initCarMeshes } from './vehicles/car-mesh';
import { initTyres } from './vehicles/tyres';
import { initPeople } from './characters/person-mesh';
import { benchSpots } from './world/props';
import { initCombatView } from './combat/combat-view';
import { initDamageView } from './vehicles/damage-view';
import { initHeliView } from './police/heli-view';
import { peachDoor, peachLot } from './world/peachline';
import { initMarker } from './missions/marker';
import { loadBest } from './missions/jobs';
import { loadStory } from './missions/missions';
import { initTalk, tickTalk } from './ui/talk';
import { nodes, edges, route, nearestNode, heightAt } from './world/roadgraph';
import { refreshOffers } from './missions/missions';
import { solid, tryMove } from './world/collision';
import { initSound } from './audio/sound';
import { hud, tickToast, addSoundButton, toast } from './ui/hud';
import { initMinimap } from './ui/minimap';
import { initInput } from './ui/input';
import { reset, update } from './game';
import { loadSpot, restoreClock, initSave } from './save';
import { draw, initPlayerMesh } from './render';

const cv = $('c') as HTMLCanvasElement;
loadSettings();
addEventListener('resize', resize); resize();
loadBest(); loadStory(); loadGarage(); initTalk();
initMinimap();
initInput(cv);

let ok = true;
try { initRenderer(cv); } catch (e) {
  $('start').querySelector('div').innerHTML = '<p>This game needs WebGL, which is off or unavailable in this browser.</p>';
  ok = false; console.warn(e);
}

if (ok) start();

// downloaded models and textures load first, because the city is built with them
async function start() {
  const go = $('go') as HTMLButtonElement; go.disabled = true; go.textContent = 'Loading…';
  await loadAssets();
  go.disabled = false; go.textContent = 'Start';
  initScene();
  buildCity();
  initMarker();
  initCarMeshes();
  initPeople();
  const me = initPlayerMesh();
  initGraphics();
  initDaylight();
  initWeather();
  initReflections();
  initAccess(); initSettingsMenu(); initShopMenu(); initWardrobe(me); initSpeedo(); initDrift(); initPause(); initPhone();
  initTyres();
  addSoundButton();
  initCombatView(me); initDamageView(); initHeliView();

  let last = 0;
  const loop = (now: number) => {
    const dt = Math.min(.033, (now - last) / 1000 || 0); last = now;
    pollGamepad();
    if (S.running && !S.paused) { update(dt * timeScale()); tickToast(dt); tickTalk(dt); tickShop(); tickWardrobe(); tickLocker(dt, toast); tickSpeedo(dt); tickPhone(); tickFeed(dt, wx.rain); }
    tickRadio(Math.min(dt, .1));
    draw(); hud(); requestAnimationFrame(loop);
  };
  reset();
  // a returning player continues where they left off
  if (S.story > 0 || S.cash > 0) $('go').textContent = S.story < CHAPTERS.length ? `Continue (chapter ${S.story + 1} of ${CHAPTERS.length})` : 'Continue (free roam)';
  $('go').onclick = () => {
    const spot = loadSpot(); if (spot) { reset(spot); restoreClock(spot); }
    $('start').style.display = 'none'; $('go').blur(); initSound(); S.running = true;
  };
  initSave();
  requestAnimationFrame(loop);

  // Hooks for automated tests (only with ?test in the URL): game state, held keys, and a fixed-step update.
  if (new URLSearchParams(location.search).has('test')) Object.assign(window, { __dockside: S, __docksideKeys: keys, __docksideStep: (dt: number) => { update(dt); tickTalk(dt); }, __docksideDrops: { drops, dropCash }, __docksideLocker: { room: lockerRoom, outfit: joOutfit, change: changeOutfit, mesh: me }, __docksideNav: { nodes, edges, route, nearestNode, heightAt }, __docksideRefresh: refreshOffers, __docksideSolid: solid, __docksideTryMove: tryMove, __docksideRenderer: renderer, __docksideScene: scene, __docksidePeach: peachDoor, __docksidePeachLot: peachLot, __docksideBenches: benchSpots, __docksideEvents: { truckSpots, billboardSpots, gameState }, __docksideRail: { STATIONS, trains, ride }, __docksidePhoto: lastPhoto, __docksidePeaches: { peaches, found }, __docksideStunts: { kickers, cleared: stuntsCleared }, __docksideJo: joMove, __docksideShops: { shops, state: bodyShopState }, __docksideEnc: { enc, startEncounter }, __docksideLot: { slots, kept, state: lotState }, __docksideGlow: { look, info: glowInfo }, __docksideDrift: drift, __docksideGps: gps, __docksideTrials: { courses, records, trial, startTrial, endTrial, ghostInfo }, __docksideExports: { state: exportsState, yard: () => yard, wantFor }, __docksideDaily: { daily, progress, loadDaily }, __docksideProps: { props, owned: propsOwned, state: propState, useProperty }, __docksideArms: { guns, owned, select, smokes, smokeBlocks } });
}

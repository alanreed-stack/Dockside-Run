// Pause menu: Esc or P (Start on a controller). The world stops; from here you can see the controls, open the
// graphics menu, mute, or start a new game (which wipes the story, cash and upgrades, after a second click).
import { found, PEACH_COUNT } from '../world/peaches';
import { cleared as rampsDone, kickers, bestJump } from '../world/stunts';
import { exportLines } from '../missions/exports';
import { courses, records, MEDALS, fmt as fmtT } from '../missions/trials';
import { drift } from '../missions/drift';
import { owned as propsOwned, props, income } from '../world/properties';
import { kept } from '../world/car-lot';
import { dailyLines } from '../missions/challenges';
import { $ } from '../config';
import { S, keys } from '../state';
import { audio } from '../audio/sound';
import { ACTIONS, keyOf, keyName } from './keymap';

let panel: HTMLDivElement, wipeArmed = false;

const CONTROLS = [
  ['Drive / walk', 'W A S D or arrows', 'Left stick, RT gas, LT brake'],
  ['Get in or out', 'E', 'A / Cross'],
  ['Handbrake / jump', 'Space', 'B / Circle'],
  ['Fire', 'F or left click', 'RT on foot, RB in a car'],
  ['Aim', 'Right click, R or Shift', 'LT on foot'],
  ['Shove', 'G', 'X / Square'],
  ['Switch weapon', 'Q, mouse wheel or 1-8', 'Y / Triangle (D-pad down: back)'],
  ['Reload', 'X', 'D-pad left'],
  ['Crouch / cover', 'C', 'Left stick click'],
  ['Shop (at Big Clutch)', 'B', 'View / Share'],
  ['Pause', 'Esc or P', 'Menu / Options'],
  ['Phone', 'T (then 1-6 for its tabs)', 'D-pad up (left/right for tabs)'],
  ['Radio station', 'N, in a car', 'D-pad right, in a car'],
];

const otherOpen = () => ['settings', 'shop'].some(id => (document.getElementById(id) as HTMLElement | null)?.style.display === 'block');

function render() {
  panel.innerHTML = '<h2>Paused</h2>';
  const add = (label: string, cls: string, on: () => void) => { const b = document.createElement('button'); b.textContent = label; b.className = cls; b.onclick = on; panel.appendChild(b); return b; };
  add('Resume', 'big', () => setPaused(false));
  { const d = document.createElement('div'); d.className = 'hint'; d.innerHTML = '<b>Today\'s challenges</b><br>' + dailyLines().join('<br>'); panel.appendChild(d); }
  add('Settings and keys', '', () => { setPaused(false); ($('gfx') as HTMLButtonElement).click(); });
  add(`Sound: ${audio.mute ? 'Off' : 'On'}`, '', () => { ($('snd') as HTMLButtonElement)?.click(); render(); });
  const t = document.createElement('table'); t.innerHTML = '<tr><th></th><th>Keyboard</th><th>Controller</th></tr>';
  for (const [what, kb0, pad] of CONTROLS) {
    const act = ACTIONS.find(a => a[1] === what || (what === 'Drive / walk' && a[0] === 'up')), kb = act && what !== 'Drive / walk' && what !== 'Fire' && what !== 'Aim' ? keyName(keyOf(act[0])) + (what === 'Switch weapon' ? ', mouse wheel or 1-8' : what === 'Phone' ? ' (then 1-6 for its tabs)' : what === 'Radio station' ? ', in a car' : '') : kb0; const r = t.insertRow(); for (const v of [what, kb, pad]) r.insertCell().textContent = v; }
  panel.appendChild(t);
  const pc = document.createElement('p'); pc.className = 'hint'; pc.textContent = `Golden peaches found: ${found.size} of ${PEACH_COUNT}. Stunt ramps cleared: ${rampsDone.size} of ${kickers.length}${bestJump() ? ` (longest jump ${Math.round(bestJump() * .328)} ft)` : ''}. Time trials: ${courses.map((c, i) => `${c.name} ${records[i] ? fmtT(records[i]!.best) + (records[i]!.medal ? ' ' + MEDALS[records[i]!.medal] : '') : 'not run'}`).join(', ')}. Export list: ${exportLines().join(', ')}. Best drift: ${drift.best ? drift.best + ' points' : 'none yet'}. Businesses owned: ${propsOwned.size} of ${props.length}${propsOwned.size ? ` ($${income()} every 2 min)` : ''}. Cars kept at Big Clutch: ${kept.filter(Boolean).length} of 3 (stop any car on a numbered spot to keep it). Your spot saves on its own when things are calm.`; panel.appendChild(pc);
  add(wipeArmed ? 'Click again to wipe your save and start over' : 'New game', wipeArmed ? 'danger' : '', () => {
    if (!wipeArmed) { wipeArmed = true; render(); return; }
    for (const k of ['dockside-story', 'dockside-garage', 'dockside-best', 'dockside-spot', 'dockside-peaches', 'dockside-stunts', 'dockside-props', 'dockside-lot', 'dockside-daily', 'dockside-drift', 'dockside-trials', 'dockside-exports']) try { localStorage.removeItem(k); } catch (e) { /* storage blocked */ }
    location.reload();
  });
}

export function setPaused(on: boolean) {
  if (!S.running) return;
  S.paused = on; wipeArmed = false; panel.style.display = on ? 'block' : 'none';
  if (on) { for (const k in keys) keys[k] = 0; render(); }
}
export const togglePause = () => { if (!otherOpen()) setPaused(!S.paused); };

export function initPause() {
  panel = document.createElement('div'); panel.id = 'pause'; panel.className = 'box'; panel.style.display = 'none';
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Paused');
  document.body.appendChild(panel);
  // capture, so a panel that closes itself on Esc doesn't also open the pause menu in the same key press
  addEventListener('keydown', e => {
    if ((e.key === 'Escape' || e.code === 'KeyP') && !e.repeat && S.running && !otherOpen()) { e.stopImmediatePropagation(); togglePause(); }
  }, true);
  // a hidden tab pauses the game
  document.addEventListener('visibilitychange', () => { if (document.hidden && S.running && !S.paused) setPaused(true); });
}

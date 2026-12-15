// Settings menu: graphics presets and effects, time of day and weather, accessibility, and key bindings.
import { $ } from '../config';
import { settings, applyPreset, setOption, saveSettings, PRESETS, TimeMode, WeatherMode } from '../core/settings';
import { ACTIONS, keyOf, keyName, bind, resetKeys } from './keymap';
import { applyAccess } from './access';

const NAMES: Record<string, string> = { low: 'Low', medium: 'Medium', high: 'High', ultra: 'Ultra', custom: 'Custom' };
type Toggle = 'bloom' | 'ao' | 'motionBlur' | 'grain';
const TOGGLES: [Toggle, string][] = [['bloom', 'Bloom'], ['ao', 'Ambient occlusion'], ['motionBlur', 'Speed blur'], ['grain', 'Film grain']];

let panel: HTMLDivElement, waiting: string | null = null;

const seg = (name: string, opts: [string, string][], cur: string, on: (v: string) => void) => {
  const row = document.createElement('div'); row.className = 'row';
  row.innerHTML = `<span>${name}</span><div class="seg"></div>`;
  for (const [v, label] of opts) {
    const b = document.createElement('button'); b.textContent = label; b.className = v === cur ? 'on' : '';
    b.onclick = () => { on(v); render(); }; row.lastElementChild!.appendChild(b);
  }
  return row;
};

function render() {
  const g = settings.gfx; panel.innerHTML = '<h2>Graphics</h2>';
  panel.appendChild(seg('Preset', (Object.keys(PRESETS) as string[]).map(p => [p, NAMES[p]] as [string, string]), g.preset, v => applyPreset(v as keyof typeof PRESETS)));
  if (g.preset === 'custom') panel.lastElementChild!.querySelector('span')!.textContent = 'Preset (custom)';
  panel.appendChild(seg('Shadows', [['0', 'Off'], ['1024', 'Low'], ['2048', 'High'], ['4096', 'Ultra']], String(g.shadows), v => setOption('shadows', +v)));
  panel.appendChild(seg('Draw distance', [['1600', 'Near'], ['2200', 'Mid'], ['2800', 'Far'], ['3400', 'Max']], String(g.draw), v => setOption('draw', +v)));
  panel.appendChild(seg('Resolution', [['1', '1x'], ['1.25', '1.25x'], ['1.5', '1.5x'], ['2', '2x']], String(g.pixelRatio), v => setOption('pixelRatio', +v)));
  panel.appendChild(seg('Crowds', [['0.5', 'Light'], ['0.75', 'Some'], ['1', 'Busy'], ['1.2', 'Packed']], String(g.crowd), v => setOption('crowd', +v)));
  for (const [k, label] of TOGGLES) panel.appendChild(seg(label, [['0', 'Off'], ['1', 'On']], g[k] ? '1' : '0', v => setOption(k, v === '1')));
  const note = document.createElement('p'); note.className = 'note'; note.textContent = 'Crowd changes apply on the next run.'; panel.appendChild(note);
  panel.insertAdjacentHTML('beforeend', '<h2>World</h2>');
  panel.appendChild(seg('Time', [['auto', 'Cycle'], ['morning', 'Morning'], ['noon', 'Noon'], ['evening', 'Evening'], ['night', 'Night']], settings.time, v => { settings.time = v as TimeMode; saveSettings(); }));
  panel.appendChild(seg('Weather', [['auto', 'Changing'], ['clear', 'Clear'], ['rain', 'Rain']], settings.weather, v => { settings.weather = v as WeatherMode; saveSettings(); }));
  panel.insertAdjacentHTML('beforeend', '<h2>Accessibility</h2>');
  const acc = settings.access, flip = (k: keyof typeof acc) => (v: string) => { acc[k] = v === '1'; saveSettings(false); applyAccess(); };
  panel.appendChild(seg('Colour-blind markers', [['0', 'Off'], ['1', 'On']], acc.colorblind ? '1' : '0', flip('colorblind')));
  panel.appendChild(seg('Reduced motion', [['0', 'Off'], ['1', 'On']], acc.reduceMotion ? '1' : '0', flip('reduceMotion')));
  panel.appendChild(seg('Large text', [['0', 'Off'], ['1', 'On']], acc.bigText ? '1' : '0', flip('bigText')));
  const an = document.createElement('p'); an.className = 'note'; an.textContent = 'Colour-blind markers use colours that stay apart and put a letter on each job on the map. Reduced motion turns off the speed zoom, speed blur and screen animations.'; panel.appendChild(an);
  panel.insertAdjacentHTML('beforeend', '<h2>Keys</h2>');
  const grid = document.createElement('div'); grid.className = 'keys';
  for (const [a, label, , alt] of ACTIONS) {
    const name = document.createElement('span'); name.textContent = label + (alt ? ` (also ${keyName(alt)})` : '');
    const b = document.createElement('button'); b.dataset.action = a; b.textContent = waiting === a ? 'Press a key…' : keyName(keyOf(a)); if (waiting === a) b.className = 'wait';
    b.onclick = () => { waiting = waiting === a ? null : a; render(); }; grid.append(name, b);
  }
  panel.appendChild(grid);
  const rk = document.createElement('button'); rk.textContent = 'Reset keys'; rk.onclick = () => { resetKeys(); render(); }; panel.appendChild(rk);
  const kn = document.createElement('p'); kn.className = 'note'; kn.textContent = 'Click a key, then press the new one (Esc cancels). Esc, P and 1-6 stay as they are. Mouse buttons still fire and aim.'; panel.appendChild(kn);
  const close = document.createElement('button'); close.className = 'close'; close.textContent = 'Done'; close.onclick = () => toggle(false); panel.appendChild(close);
  $('gfx').textContent = 'Graphics: ' + NAMES[g.preset];
}

function toggle(open = panel.style.display !== 'block') { panel.style.display = open ? 'block' : 'none'; waiting = null; if (open) render(); ($('gfx') as HTMLButtonElement).blur(); }

export function initSettingsMenu() {
  panel = document.createElement('div'); panel.id = 'settings'; panel.className = 'box'; panel.style.display = 'none';
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Settings');
  document.body.appendChild(panel);
  $('gfx').onclick = () => toggle();
  // waiting for a new key: this listener runs first and keeps the key press from the game and the pause menu
  addEventListener('keydown', e => {
    if (!waiting || panel.style.display !== 'block') return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.key !== 'Escape' && !bind(waiting, e.code)) return; // a reserved key: keep waiting
    waiting = null; render();
  }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape' && panel.style.display === 'block') toggle(false); });
  render();
}

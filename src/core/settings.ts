// Graphics settings: presets plus individual toggles, saved in the browser.
export type Preset = 'low' | 'medium' | 'high' | 'ultra' | 'custom';
export interface Gfx {
  preset: Preset;
  pixelRatio: number;   // max device pixel ratio
  shadows: number;      // shadow map size, 0 = off
  bloom: boolean;
  ao: boolean;          // ambient occlusion (contact shadows)
  motionBlur: boolean;
  grain: boolean;
  draw: number;         // draw distance in world units
  crowd: number;        // traffic and pedestrian density multiplier
}
export type TimeMode = 'auto' | 'morning' | 'noon' | 'evening' | 'night';
export type WeatherMode = 'auto' | 'clear' | 'rain';

export const PRESETS: Record<Exclude<Preset, 'custom'>, Omit<Gfx, 'preset'>> = {
  low: { pixelRatio: 1, shadows: 0, bloom: false, ao: false, motionBlur: false, grain: false, draw: 1600, crowd: .5 },
  medium: { pixelRatio: 1.25, shadows: 1024, bloom: true, ao: false, motionBlur: false, grain: true, draw: 2200, crowd: .75 },
  high: { pixelRatio: 1.5, shadows: 2048, bloom: true, ao: false, motionBlur: false, grain: true, draw: 2800, crowd: 1 },
  ultra: { pixelRatio: 2, shadows: 4096, bloom: true, ao: true, motionBlur: false, grain: true, draw: 3400, crowd: 1.2 },
};

const KEY = 'dockside-settings';
const isPhone = typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches;

export const settings = {
  gfx: { preset: 'high', ...PRESETS.high } as Gfx,
  time: 'auto' as TimeMode,
  weather: 'auto' as WeatherMode,
  keys: {} as Record<string, string>, // changed key bindings (ui/keymap.ts)
  access: { colorblind: false, reduceMotion: false, bigText: false },
};

const listeners: (() => void)[] = [];
export const onSettings = (f: () => void) => { listeners.push(f); };

export function loadSettings() {
  let saved: any = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { /* storage blocked */ }
  if (saved) {
    // a named preset always takes its current values, so tuning a preset reaches saved players too
    const p = saved.gfx?.preset, gfx = p in PRESETS ? { preset: p, ...PRESETS[p as keyof typeof PRESETS] } : { ...settings.gfx, ...saved.gfx };
    Object.assign(settings, saved, { gfx, keys: saved.keys || {}, access: { ...settings.access, ...saved.access } });
  }
  else {
    let old: string | null = null; try { old = localStorage.getItem('dockside-gfx'); } catch (e) { /* storage blocked */ }
    applyPreset(old === 'low' || isPhone ? 'low' : 'high', false);
  }
}

/** Saves; notify=false skips rebuilding the graphics (for options that don't touch them). */
export function saveSettings(notify = true) {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (e) { /* storage blocked */ }
  if (notify) for (const f of listeners) f();
}

export function applyPreset(p: Exclude<Preset, 'custom'>, save = true) {
  settings.gfx = { preset: p, ...PRESETS[p] };
  if (save) saveSettings();
}

/** Change one option; the preset becomes "custom" unless it still matches one. */
export function setOption<K extends keyof Omit<Gfx, 'preset'>>(k: K, v: Gfx[K]) {
  settings.gfx[k] = v;
  const match = (Object.keys(PRESETS) as (keyof typeof PRESETS)[]).find(p => (Object.keys(PRESETS[p]) as (keyof typeof PRESETS.low)[]).every(o => PRESETS[p][o] === settings.gfx[o]));
  settings.gfx.preset = match || 'custom';
  saveSettings();
}

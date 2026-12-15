// Keyboard bindings. Each action has one key you can change in the settings menu, and some keep a fixed
// second key (the arrows for moving, Shift for aiming). Saved with the other settings.
import { settings, saveSettings } from '../core/settings';

export const ACTIONS: [string, string, string, string?][] = [ // action, label, default key, fixed second key
  ['up', 'Forward / gas', 'KeyW', 'ArrowUp'], ['down', 'Back / brake', 'KeyS', 'ArrowDown'],
  ['left', 'Turn left', 'KeyA', 'ArrowLeft'], ['right', 'Turn right', 'KeyD', 'ArrowRight'],
  ['brake', 'Handbrake / jump', 'Space'], ['use', 'Get in or out', 'KeyE'], ['fire', 'Fire', 'KeyF'],
  ['aim', 'Aim', 'KeyR', 'ShiftLeft'], ['shove', 'Shove', 'KeyG'], ['swap', 'Switch weapon', 'KeyQ'], ['reload', 'Reload', 'KeyX'],
  ['crouch', 'Crouch / cover', 'KeyC'], ['phone', 'Phone', 'KeyT'], ['radio', 'Radio station', 'KeyN'], ['shop', 'Shop (at Big Clutch)', 'KeyB'],
];
const FIXED = ['Escape', 'KeyP', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8']; // pause, phone tabs and weapons

/** The key for an action now. */
export const keyOf = (a: string) => settings.keys[a] || ACTIONS.find(x => x[0] === a)![2];

/** code -> action, rebuilt when a binding changes. */
export let keyMap: Record<string, string> = {};
export function buildKeyMap() {
  keyMap = {};
  for (const [a, , , alt] of ACTIONS) if (alt && !Object.values(settings.keys).includes(alt)) keyMap[alt] = a;
  for (const [a] of ACTIONS) keyMap[keyOf(a)] = a;
}
export const isKey = (a: string, code: string) => keyMap[code] === a;

/** Binds an action to a key; an action that had that key takes this one's old key. Returns false for reserved keys. */
export function bind(a: string, code: string) {
  if (FIXED.includes(code)) return false;
  const old = keyOf(a), other = ACTIONS.find(x => x[0] !== a && keyOf(x[0]) === code);
  if (other) settings.keys[other[0]] = old;
  settings.keys[a] = code; saveSettings(false); buildKeyMap(); return true;
}
export function resetKeys() { settings.keys = {}; saveSettings(false); buildKeyMap(); }

/** "KeyW" -> "W", "ArrowUp" -> "Up arrow". */
export function keyName(code: string) {
  if (/^(Shift|Control|Alt)(Left|Right)$/.test(code)) return code.replace(/^(\w+?)(Left|Right)$/, '$2 $1').replace('Control', 'Ctrl');
  return code.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Arrow(.*)/, '$1 arrow').replace(/(Left|Right)$/, ' ($1)').replace('Space', 'Space');
}

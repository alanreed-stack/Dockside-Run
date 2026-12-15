// Accessibility options: colour-blind friendly job colours (with letters on the maps), reduced motion
// (no speed zoom, speed blur or screen animations) and larger text. Applied on load and whenever they change.
import { settings } from '../core/settings';
import { KIND_COLOR } from '../missions/missions';

const BASE = { ...KIND_COLOR };
// Okabe-Ito colours, which stay apart for the common kinds of colour blindness
const SAFE: typeof KIND_COLOR = { story: '#009E73', courier: '#E69F00', fare: '#56B4E9', race: '#CC79A7', repo: '#F0E442', contract: '#D55E00' };
export const KIND_LETTER: Record<string, string> = { story: 'S', courier: 'C', fare: 'F', race: 'R', repo: 'P', contract: 'K' };

export const reduced = () => settings.access.reduceMotion;
export const colorblind = () => settings.access.colorblind;

export function applyAccess() {
  Object.assign(KIND_COLOR, settings.access.colorblind ? SAFE : BASE);
  document.body.classList.toggle('reduce', settings.access.reduceMotion);
  document.body.classList.toggle('big', settings.access.bigText);
}
export function initAccess() { applyAccess(); }

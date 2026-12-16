// Jo's wardrobe, opened with E at her gold locker in the crew locker room. Each row steps through the
// choices with arrow buttons and Jo changes on the spot; the look is saved for next time. Free, and it
// closes if she walks away.
import * as T from 'three';
import { S } from '../state';
import { CHOICES, USUAL, jo, cycle, optionName, saveOutfit, Slot } from '../characters/wardrobe';
import { atLocker } from '../world/locker-room';
import { toast } from './hud';
import { $ } from '../config';
import { beep } from '../audio/sound';

let panel: HTMLDivElement, me: T.Object3D, heldGun = 0;
/** While the wardrobe is open the camera swings round in front of Jo (render.ts). */
export const dressing = { on: false };
const isOpen = () => panel?.style.display === 'block';

function apply() { me?.userData.restyle?.(); saveOutfit(); }

function render() {
  panel.innerHTML = `<h2>Jo's locker</h2><p class="note">Pick what Jo wears. It's saved for next time.</p>`;
  for (const c of CHOICES) {
    const r = document.createElement('div'); r.className = 'row';
    const label = document.createElement('span'); label.innerHTML = '<b></b><br><small></small>';
    label.querySelector('b')!.textContent = c.name; label.querySelector('small')!.textContent = optionName(c.slot);
    const seg = document.createElement('span'); seg.className = 'seg';
    for (const [txt, dir] of [['◀', -1], ['▶', 1]] as [string, number][]) {
      const b = document.createElement('button'); b.textContent = txt; b.setAttribute('aria-label', `${dir < 0 ? 'Previous' : 'Next'} ${c.name.toLowerCase()}`);
      b.onclick = () => { change(c.slot, dir); }; seg.appendChild(b);
    }
    r.append(label, seg); panel.appendChild(r);
  }
  const usual = document.createElement('button'); usual.className = 'close'; usual.style.background = '#29414a'; usual.style.color = 'var(--ink)';
  usual.textContent = "Jo's usual (amber jacket)"; usual.onclick = () => { Object.assign(jo, USUAL); apply(); render(); beep(660, .08); };
  const done = document.createElement('button'); done.className = 'close'; done.textContent = 'Done'; done.onclick = () => toggleWardrobe(false);
  panel.append(usual, done);
}

/** Steps one slot and redresses Jo (used by the buttons and by tests). */
export function change(slot: Slot, dir = 1) { cycle(slot, dir); apply(); if (isOpen()) render(); beep(dir > 0 ? 760 : 620, .05); }

export function toggleWardrobe(open = !isOpen()) {
  panel.style.display = open ? 'block' : 'none'; dressing.on = open;
  if (open) { render(); S.player.a = -Math.PI / 2; $('toast').textContent = ''; heldGun = S.wi; S.wi = 0; } // the gun goes in the locker while she changes
  else { if (!S.wi) S.wi = heldGun; toast('Looking good'); }
}

/** E on foot at Jo's locker opens (or closes) the wardrobe. Returns true if it handled the key. */
export function useLocker() {
  if (S.player.inCar || !atLocker()) return false;
  toggleWardrobe(); return true;
}

export function initWardrobe(player: T.Object3D) {
  me = player;
  panel = document.createElement('div'); panel.id = 'wardrobe'; panel.className = 'box'; panel.style.display = 'none';
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', "Jo's wardrobe");
  document.body.appendChild(panel);
  addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) toggleWardrobe(false); });
}

/** Per frame: closes the wardrobe if Jo walks off. */
export function tickWardrobe() { if (isOpen() && !atLocker()) toggleWardrobe(false); }

// Heads-up display: cash, heat stars, weapon, health, job banner and toasts.
import { armsLabel } from '../combat/arsenal';
import { $ } from '../config';
import { S } from '../state';
import { guns } from '../combat/weapons';
import { audio } from '../audio/sound';
import { objective } from '../missions/missions';
import { crew } from '../missions/story';

export function toast(t: string) { $('toast').textContent = t; S.msgT = 2.2; }

/** Counts down the toast and clears it when time runs out. */
export function tickToast(dt: number) { if (S.msgT > 0 && (S.msgT -= dt) <= 0) $('toast').textContent = ''; }

export function hud() {
  const { wi, ammo } = S;
  $('arms').textContent = armsLabel() + (S.cover ? ' · In cover' : S.crouch ? ' · Crouched' : ''); $('hp').style.width = Math.max(0, S.health) + '%';
  $('cash').textContent = '$' + S.cash; $('best').textContent = 'Best $' + S.best;
  const n = Math.ceil(S.heat); $('heat').textContent = '★'.repeat(n) + '☆'.repeat(5 - n);
  $('heat').style.opacity = S.searching && (performance.now() / 400 & 1) ? '.35' : '1'; // stars blink while they search
  $('job').textContent = objective();
  $('hurt').style.opacity = S.hurtT > 0 ? String(Math.min(1, S.hurtT * 3)) : '0';
  const ko = $('ko'); ko.style.display = S.ko > 0 ? 'flex' : 'none';
  if (S.ko > 0) ko.querySelector('span').textContent = `Beanbag rounds. You wake up at Halden Street General with a $${S.bill} bill.`;
  const c = crew(S.story); $('debt').textContent = (S.debt > 0 ? `Owe Big Clutch: $${S.debt}` : 'Debt paid') + (c.length ? ` · Crew: ${c.join(', ')}` : '');
}

/** Adds the sound toggle next to the graphics button. */
export function addSoundButton() {
  const snb = document.createElement('button'); snb.id = 'snd'; snb.textContent = 'Sound: On';
  snb.style.cssText = 'margin:6px 0 0 4px;padding:3px 8px;background:#29414a;color:inherit;font-size:12px';
  $('gfx').after(snb); snb.onclick = () => { audio.mute = !audio.mute; snb.textContent = 'Sound: ' + (audio.mute ? 'Off' : 'On'); snb.blur(); };
}

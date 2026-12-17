// The Big Clutch shop panel. A Shop button shows in the stats box while Jo is at the garage; B opens it too.
// The game keeps running behind it (like the graphics menu), so it closes if Jo drives off.
import { $ } from '../config';
import { isKey, keyName, keyOf } from './keymap';
import { S } from '../state';
import { UPGRADES, up, nextPrice, buy, buyAmmo, AMMO_PRICE, atGarage, contractsDone, buyGun, look, SHOP_PAINTS, NEONS, PAINT_PRICE, GLOW_PRICE, paintCar, setGlow } from '../missions/shop';
import { guns, owned } from '../combat/arsenal';
import { toast } from './hud';
import { beep } from '../audio/sound';

let panel: HTMLDivElement, btn: HTMLButtonElement;

function render() {
  panel.innerHTML = `<h2>Big Clutch Garage</h2><p class="note">Cash $${S.cash}. Mari's crew tunes whatever you're driving.${contractsDone ? ` Contracts done: ${contractsDone}.` : ''}</p>`;
  const row = (name: string, what: string, label: string, on: () => void, off = false) => {
    const r = document.createElement('div'); r.className = 'row';
    r.innerHTML = `<span><b></b><br><small></small></span>`;
    r.querySelector('b')!.textContent = name; r.querySelector('small')!.textContent = what;
    const b = document.createElement('button'); b.textContent = label; b.disabled = off; b.className = off ? '' : 'on';
    b.onclick = () => { on(); render(); }; r.appendChild(b); panel.appendChild(r);
  };
  for (const u of UPGRADES) {
    const price = nextPrice(u.id), lvl = `${up[u.id]}/${u.prices.length}`;
    row(`${u.name} (${lvl})`, u.what, price ? `$${price}` : 'Maxed', () => { const t = buy(u.id); toast(t); beep(/fitted/.test(t) ? 880 : 200, .12); }, !price);
  }
  guns.forEach((g, i) => { if (!g.price) return; const have = owned.has(i), more = have && g.kind === 'throw';
    row(g.name, g.what || '', have && !more ? 'Owned' : `$${g.price}`, () => { const t = buyGun(i); toast(t); beep(/bought|\+/.test(t) ? 880 : 200, .12); }, have && !more); });
  row('Ammo', 'Tops every gun back up to a full load', `$${AMMO_PRICE}`, () => { const t = buyAmmo(guns.map(g => g.start || 0)); toast(t); beep(/topped/.test(t) ? 880 : 200, .12); });
  // looks: swatches for paint (on the car Jo is in) and underglow neon
  const swatches = (id: string, name: string, what: string, colors: string[], cur: string, pick: (c: string) => string, off = false) => {
    const r = document.createElement('div'); r.className = 'row'; r.id = id;
    r.innerHTML = `<span><b></b><br><small></small></span><div class="seg"></div>`;
    r.querySelector('b')!.textContent = name; r.querySelector('small')!.textContent = what;
    const seg = r.querySelector('.seg')!;
    for (const c of off ? ['', ...colors] : colors) {
      const b = document.createElement('button'); b.className = 'sw' + (c === cur ? ' on' : ''); b.dataset.c = c;
      b.setAttribute('aria-label', c || 'off'); b.style.background = c || '#29414a'; if (!c) b.textContent = 'Off';
      b.onclick = () => { const t = pick(c); toast(t); beep(/sharp|fitted|changed|off/i.test(t) ? 880 : 200, .12); render(); }; seg.appendChild(b);
    }
    panel.appendChild(r);
  };
  const car = S.player.inCar;
  swatches('paintRow', `Paint job ($${PAINT_PRICE})`, car ? 'A fresh coat for the car you drove in' : 'Drive a car into the bay first', SHOP_PAINTS, car?.color || '', paintCar);
  swatches('glowRow', look.glowOwned ? 'Underglow' : `Underglow ($${GLOW_PRICE})`, look.glowOwned ? 'Pick a colour any time, free' : 'Neon under every car you drive. Pay once', NEONS, look.glow, setGlow, look.glowOwned);
  const close = document.createElement('button'); close.className = 'close'; close.textContent = 'Back to the street'; close.onclick = () => toggle(false); panel.appendChild(close);
}

export function toggle(open = panel.style.display !== 'block') {
  if (open && !atGarage()) { toast('The shop is at Big Clutch Garage'); return; }
  panel.style.display = open ? 'block' : 'none'; if (open) { render(); $('toast').textContent = ''; } btn.blur();
}

export function initShopMenu() {
  panel = document.createElement('div'); panel.id = 'shop'; panel.className = 'box'; panel.style.display = 'none';
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Big Clutch shop');
  document.body.appendChild(panel);
  btn = document.createElement('button'); btn.id = 'shopBtn'; btn.textContent = 'Shop (B)'; btn.hidden = true;
  btn.style.cssText = 'margin-top:6px;margin-left:4px;padding:3px 8px;background:#3ddc91;color:#062b19;font-size:12px;font-weight:700';
  $('gfx').parentElement!.appendChild(btn); btn.onclick = () => toggle();
  addEventListener('keydown', e => {
    if (isKey('shop', e.code) && !e.repeat && S.running && !S.paused) toggle();
    if (e.key === 'Escape' && panel.style.display === 'block') toggle(false);
  });
}

let wasHere = false;
/** Called every frame: shows the button at the garage, hints once on arrival, closes the panel on leaving. */
export function tickShop() {
  const here = atGarage(); btn.hidden = !here;
  if (here && !wasHere && !S.mission) toast(`Big Clutch Garage: press ${keyName(keyOf('shop'))} to shop`);
  if (!here && panel.style.display === 'block') toggle(false);
  wasHere = here;
}

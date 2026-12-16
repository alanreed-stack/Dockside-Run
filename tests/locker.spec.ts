import { test, expect } from '@playwright/test';

// The crew locker room behind Big Clutch: solid walls with a doorway, E at Jo's gold locker opens her
// wardrobe, a change shows on her straight away and is still there after a reload.
test('locker room: walls, wardrobe and a saved outfit', async ({ page }) => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.clear(); localStorage.setItem('dockside-settings', JSON.stringify({ gfx: { preset: 'low' } })); } });
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');

  const r = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, L = w.__docksideLocker, room = L.room, step = (n = 1) => { for (let i = 0; i < n; i++) w.__docksideStep(1 / 60); };
    const solid = w.__docksideSolid, mid = room.x0 + room.w / 2;
    const walls = { north: solid(room.x0 + 8, room.y0, 2), door: solid(mid, room.y0, 2), south: solid(mid, room.y0 + room.d, 2), inside: solid(room.x0 + 10, room.y0 + 15, 3) };
    // walk in through the door and up to the gold locker
    const p = s.player; p.inCar = null; p.layer = 0; p.x = mid; p.y = room.y0 - 12; p.a = Math.PI / 2;
    const k = w.__docksideKeys; k.up = 1; step(60); k.up = 0;
    const walkedIn = p.y > room.y0 + 4;
    p.x = room.spot.x; p.y = room.spot.y; step(2);
    s.running = true; window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' })); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' })); s.running = false;
    const open = (document.getElementById('wardrobe') as HTMLElement).style.display === 'block';
    const before = L.outfit.shirt;
    (document.querySelector('#wardrobe [aria-label="Next top"]') as HTMLButtonElement).click();
    L.change('style', 1); L.change('shorts', 1);
    let shirtOnJo = '';
    L.mesh.traverse((o: any) => { const u = o.material?.userData?.outfit; if (u) shirtOnJo = '#' + u.uShirt.value.getHexString(); });
    let hairMeshes = 0; L.mesh.traverse((o: any) => { if (o.userData.hair) hairMeshes++; });
    return { walls, walkedIn, open, before, after: { ...L.outfit }, shirtOnJo, hairMeshes, saved: JSON.parse(localStorage.getItem('dockside-wardrobe') || 'null') };
  });
  expect(r.walls).toEqual({ north: true, door: false, south: true, inside: false });
  expect(r.walkedIn).toBe(true);
  expect(r.open).toBe(true);
  expect(r.after.shirt).not.toBe(r.before);
  expect(r.shirtOnJo).toBe(r.after.shirt);
  expect(r.after.style).toBe('long');
  expect(r.after.shorts).toBe(true);
  expect(r.hairMeshes).toBeGreaterThan(0);
  expect(r.saved.shirt).toBe(r.after.shirt);

  // the look survives a reload
  await page.reload();
  await page.waitForFunction(() => (window as any).__dockside?.player);
  const kept = await page.evaluate(() => (window as any).__docksideLocker.outfit);
  expect(kept.shirt).toBe(r.after.shirt);
  expect(kept.style).toBe('long');
  expect(errors).toEqual([]);
});

import { test, expect } from '@playwright/test';

// Jo's car lot: stop a car on a numbered spot by the garage and it's kept; after a reload it is parked there.
test('car lot: keep a car and find it after a reload', async ({ page }) => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => { localStorage.setItem('dockside-settings', JSON.stringify({ gfx: { preset: 'low' } })); if (!sessionStorage.getItem('again')) localStorage.removeItem('dockside-lot'); });
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');

  const r = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, L = w.__docksideLot, step = (n = 1) => { for (let i = 0; i < n; i++) w.__docksideStep(1 / 60); };
    s.running = false;
    const c = s.car, slot = L.slots[1]; c.color = '#2e86de'; c.kind = 'pickup';
    Object.assign(c, { x: slot.x, y: slot.y, a: slot.a, v: 0, vx: 0, vy: 0, layer: 0 }); s.player.x = c.x; s.player.y = c.y;
    step(30); const early = L.kept[1];
    step(80); const keptNow = L.kept[1];
    return { n: L.slots.length, early, keptNow, saved: JSON.parse(localStorage.getItem('dockside-lot') || '[]') };
  });
  console.log(JSON.stringify(r));
  expect(r.n).toBe(3);
  expect(r.early).toBeNull();
  expect(r.keptNow).toEqual({ kind: 'pickup', color: '#2e86de' });
  expect(r.saved[1]).toEqual({ kind: 'pickup', color: '#2e86de' });
  await page.evaluate(() => sessionStorage.setItem('again', '1'));
  await page.reload();
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');
  const back = await page.evaluate(() => { const w = window as any, s = w.__dockside, sl = w.__docksideLot.slots[1]; return s.cars.some((c: any) => c.type === 'parked' && c.kind === 'pickup' && c.color === '#2e86de' && Math.hypot(c.x - sl.x, c.y - sl.y) < 2); });
  expect(back).toBe(true);
  expect(errors).toEqual([]);
});

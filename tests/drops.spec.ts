import { test, expect } from '@playwright/test';

// Cash a walker drops: Jo picks it up on foot and gets paid, and it blows away after a while.
// The speedometer shows in a vehicle and hides on foot.
test('dropped cash and the speedometer', async ({ page }) => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => localStorage.setItem('dockside-settings', JSON.stringify({ gfx: { preset: 'low' } })));
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');

  const r = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, D = w.__docksideDrops, step = (n = 1) => { for (let i = 0; i < n; i++) w.__docksideStep(1 / 60); };
    s.running = false;
    const p = s.player, car = s.car; p.inCar = null; p.layer = 0; p.x = car.x + 60; p.y = car.y;
    D.drops.length = 0;
    const q = s.peds[0]; Object.assign(q, { x: p.x + 40, y: p.y, a: 0, down: 0, scare: 0 });
    const d = D.dropCash(q), cash0 = s.cash;
    step(); const stillThere = D.drops.includes(d);
    p.x = d.x; p.y = d.y; step(2);
    const got = s.cash - cash0, gone = !D.drops.includes(d);
    // an untouched drop blows away
    const d2 = D.dropCash(q); d2.x = p.x + 300; step(); d2.t = .01; step(2);
    s.running = true; // the HUD ticks again
    return { amt: d.amt, stillThere, got, gone, expired: !D.drops.includes(d2) };
  });
  expect(r.amt).toBeGreaterThan(0);
  expect(r.stillThere).toBe(true);
  expect(r.got).toBe(r.amt);
  expect(r.gone).toBe(true);
  expect(r.expired).toBe(true);

  // speedometer: hidden on foot, showing in the car once it's moving
  await expect(page.locator('#speedo')).toBeHidden();
  await page.evaluate(() => { const s = (window as any).__dockside; s.player.inCar = s.car; s.running = true; s.car.v = 300; s.car.vx = Math.cos(s.car.a) * 300; s.car.vy = Math.sin(s.car.a) * 300; });
  await expect(page.locator('#speedo')).toBeVisible();
  await expect(page.locator('#speedo')).toHaveAttribute('aria-label', /Speed [1-9]\d* miles per hour/, { timeout: 30000 });
  expect(errors).toEqual([]);
});

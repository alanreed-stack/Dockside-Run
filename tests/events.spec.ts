import { test, expect } from '@playwright/test';

// Billboards, BeltLine food trucks, game day at the Dome, and the phone camera.
test.setTimeout(180000);
test('billboards, food trucks, game day crowds and the phone camera', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go'); await page.waitForTimeout(1500);

  const r = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, ev = w.__docksideEvents, step = (n: number) => { for (let i = 0; i < n; i++) w.__docksideStep(1 / 60); };
    s.running = false;
    const out: any = { boards: ev.billboardSpots.length, trucks: s.cars.filter((c: any) => c.truck !== undefined).length };
    // the line at a food truck fills in when Jo is near
    const t = ev.truckSpots[0]; s.player.inCar = null; s.player.x = t.x + 200; s.player.y = t.y; step(300);
    out.truckLine = s.peds.filter((p: any) => p.hangId === 'truck0').length;
    // game day: fans outside the Dome and more cars
    const cars0 = s.cars.length; ev.gameState.force = true; s.player.x = 1830; s.player.y = 4060; step(900);
    out.fans = s.peds.filter((p: any) => p.hangId === 'fan').length; out.extraCars = s.cars.length - cars0; out.peds = s.peds.length;
    // after the game the fans head off
    ev.gameState.force = false; step(30);
    out.fansAfter = s.peds.filter((p: any) => p.hangId === 'fan').length;
    s.running = true; return out;
  });
  expect(r.boards).toBeGreaterThan(20);
  expect(r.trucks).toBeGreaterThanOrEqual(3);
  expect(r.truckLine).toBeGreaterThanOrEqual(2);
  expect(r.fans).toBeGreaterThan(10);
  expect(r.extraCars).toBeGreaterThan(5);
  expect(r.peds).toBe(80); // fans replace walkers, they don't add to the crowd
  expect(r.fansAfter).toBe(0);

  // phone camera: tab 6, take a photo, it downloads and shows in the gallery, and Squawk gets a post
  await page.keyboard.press('KeyT'); await page.keyboard.press('Digit6');
  const dl = page.waitForEvent('download');
  await page.locator('#phone button', { hasText: 'Take a photo' }).click();
  expect((await dl).suggestedFilename()).toMatch(/^dockside-photo-\d+\.jpg$/);
  await page.keyboard.press('KeyT'); await page.keyboard.press('Digit6');
  await expect(page.locator('#phone .photos img')).toHaveCount(1);
  await page.keyboard.press('Digit4');
  await expect(page.locator('#phone .post').first()).toContainText('you');
  expect(errors).toEqual([]);
});

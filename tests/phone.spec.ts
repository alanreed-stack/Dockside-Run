import { test, expect } from '@playwright/test';

// The phone opens with T, drops a pin on the map, lists jobs, makes a paid crew call, shows Squawk posts,
// and the radio changes station with N while driving.
test('phone, crew favours, social feed and radio', async ({ page }) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => {
    localStorage.setItem('dockside-story', JSON.stringify({ story: 9, debt: 0 }));
    localStorage.setItem('dockside-garage', JSON.stringify({ cash: 3000, up: {}, contracts: 0 }));
  });
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');
  await page.waitForTimeout(600);

  await page.keyboard.press('KeyT');
  await expect(page.locator('#phone')).toBeVisible();
  // map: a tap drops a pin
  const box = (await page.locator('#phone canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width * .3, box.y + box.height * .3);
  expect(await page.evaluate(() => !!(window as any).__dockside.wp)).toBe(true);
  // jobs
  await page.keyboard.press('Digit2');
  expect(await page.locator('#phone .screen button').count()).toBeGreaterThan(3);
  // Patch leaves a car for $400
  await page.keyboard.press('Digit3');
  const before = await page.evaluate(() => ({ cash: (window as any).__dockside.cash, cars: (window as any).__dockside.cars.length }));
  await page.locator('#phone .contact', { hasText: 'Patch' }).locator('button').click();
  const after = await page.evaluate(() => ({ cash: (window as any).__dockside.cash, cars: (window as any).__dockside.cars.length }));
  expect(after.cash).toBe(before.cash - 400);
  expect(after.cars).toBe(before.cars + 1);
  // Dash drops two stars
  await page.evaluate(() => { (window as any).__dockside.heat = 3; });
  await page.locator('#phone .contact', { hasText: 'Dash' }).locator('button').click();
  expect(await page.evaluate(() => (window as any).__dockside.heat)).toBeLessThanOrEqual(1);
  // the feed always has at least the welcome post
  await page.keyboard.press('KeyT');
  await page.keyboard.press('KeyT'); await page.keyboard.press('Digit4');
  expect(await page.locator('#phone .post').count()).toBeGreaterThan(0);
  await page.keyboard.press('KeyT');
  await expect(page.locator('#phone')).toBeHidden();

  // radio: in the car, N moves to the next station
  const st = async () => (await page.textContent('#radio')) || '';
  await page.keyboard.down('KeyW'); await page.waitForTimeout(800);
  const a = await st(); await page.keyboard.press('KeyN'); await page.waitForTimeout(400); const b = await st();
  await page.keyboard.up('KeyW');
  expect(a).toContain('98.1');
  expect(b).toContain('104.7');
  expect(errors).toEqual([]);
});

import { test, expect } from '@playwright/test';

// Loads the game, presses Start, drives forward for 3 seconds, and fails on any console error.
// Software WebGL in CI can run at only a few frames a second, so the movement check is loose.
test('game loads and the car drives with no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));

  await page.goto('/?test');
  await expect(page.locator('#go')).toBeVisible();
  await page.waitForFunction(() => (window as any).__dockside?.player);

  const start = await page.evaluate(() => {
    const s = (window as any).__dockside;
    return { x: s.car.x, y: s.car.y, inCar: s.player.inCar === s.car };
  });
  expect(start.inCar).toBe(true);

  await page.click('#go');
  await expect(page.locator('#start')).toBeHidden();

  await page.keyboard.down('KeyW');
  await page.waitForTimeout(3000);
  await page.keyboard.up('KeyW');

  const end = await page.evaluate(() => {
    const s = (window as any).__dockside;
    return { x: s.car.x, y: s.car.y };
  });
  const moved = Math.hypot(end.x - start.x, end.y - start.y);
  expect(moved, 'car should have moved while W was held').toBeGreaterThan(2);

  await expect(page.locator('#cash')).toHaveText(/^\$\d+$/);
  await expect(page.locator('#job')).not.toBeEmpty();
  expect(errors, errors.join('\n')).toEqual([]);
});

import { test, expect } from '@playwright/test';

// Loads the game, presses Start, drives forward for 3 seconds, and fails on any console error.
// Software WebGL (machines without a GPU) can run at about one frame a second, so after the real
// 3 second key hold, the test also runs 3 seconds of game time in fixed steps to check the car moves.
test('game loads and the car drives with no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));

  await page.goto('/?test');
  await expect(page.locator('#go')).toBeVisible();
  await page.waitForFunction(() => (window as any).__dockside?.player);
  expect(await page.evaluate(() => { const s = (window as any).__dockside; return s.player.inCar === s.car; })).toBe(true);

  await page.click('#go');
  await expect(page.locator('#start')).toBeHidden();

  // real keyboard input
  await page.keyboard.down('KeyW');
  expect(await page.evaluate(() => (window as any).__docksideKeys.up)).toBe(1);
  await page.waitForTimeout(3000);
  await page.keyboard.up('KeyW');

  // 3 seconds of driving in game time
  const moved = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, x = s.car.x, y = s.car.y;
    s.running = false; w.__docksideKeys.up = 1;
    for (let i = 0; i < 180; i++) w.__docksideStep(1 / 60);
    w.__docksideKeys.up = 0; s.running = true;
    return Math.hypot(s.car.x - x, s.car.y - y);
  });
  expect(moved, 'car should drive forward').toBeGreaterThan(100);

  await expect(page.locator('#cash')).toHaveText(/^\$\d+$/);
  await expect(page.locator('#job')).not.toBeEmpty();
  expect(errors, errors.join('\n')).toEqual([]);
});

import { test, expect } from '@playwright/test';

// Accessibility options and key rebinding, saved between visits.
test.setTimeout(300000);
test('colour-blind markers, reduced motion, large text and rebinding a key', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  // low graphics keeps the software renderer quick enough for clicks in menus
  await page.addInitScript(() => { if (!localStorage.getItem('dockside-settings')) localStorage.setItem('dockside-settings', JSON.stringify({ gfx: { preset: 'low' } })); });
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go'); await page.waitForTimeout(1000);
  await page.click('#gfx');
  const row = (name: string) => page.locator('#settings .row', { hasText: name });
  await row('Colour-blind markers').locator('button', { hasText: 'On' }).click();
  await row('Reduced motion').locator('button', { hasText: 'On' }).click();
  await row('Large text').locator('button', { hasText: 'On' }).click();
  expect(await page.evaluate(() => [document.body.classList.contains('reduce'), document.body.classList.contains('big')])).toEqual([true, true]);
  // rebind "Get in or out" from E to H
  await page.locator('#settings .keys button[data-action="use"]').click();
  await expect(page.locator('#settings .keys button[data-action="use"]')).toHaveText('Press a key…');
  await page.keyboard.press('KeyH');
  await expect(page.locator('#settings .keys button[data-action="use"]')).toHaveText('H');
  // taking a key another action has swaps them: give "Shove" the H key, and "Get in or out" gets G
  await page.locator('#settings .keys button[data-action="shove"]').click(); await page.keyboard.press('KeyH');
  await expect(page.locator('#settings .keys button[data-action="use"]')).toHaveText('G');
  await page.locator('#settings .keys button[data-action="shove"]').click(); await page.keyboard.press('KeyG');
  await expect(page.locator('#settings .keys button[data-action="use"]')).toHaveText('H');
  await page.locator('#settings button.close').click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('dockside-settings')!));
  expect(saved.access).toEqual({ colorblind: true, reduceMotion: true, bigText: true });
  expect(saved.keys.use).toBe('KeyH');
  // H now gets Jo out of the car, and E does nothing
  expect(await page.evaluate(() => !!(window as any).__dockside.player.inCar)).toBe(true);
  await page.keyboard.press('KeyE'); await page.waitForTimeout(200);
  expect(await page.evaluate(() => !!(window as any).__dockside.player.inCar)).toBe(true);
  await page.keyboard.press('KeyH'); await page.waitForTimeout(200);
  expect(await page.evaluate(() => !!(window as any).__dockside.player.inCar)).toBe(false);
  // still there after a reload
  await page.reload(); await page.waitForFunction(() => (window as any).__dockside?.player);
  expect(await page.evaluate(() => document.body.classList.contains('big'))).toBe(true);
  expect(errors).toEqual([]);
});

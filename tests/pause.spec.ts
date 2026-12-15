import { test, expect } from '@playwright/test';

// The pause menu stops the world and comes back; a (fake) controller drives the same controls as the keyboard.
test('pause menu, continue button and controller input', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => {
    localStorage.setItem('dockside-story', JSON.stringify({ story: 3, debt: 2300 }));
    // a fake standard-mapping controller the test can press
    const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    (window as any).__pad = pad; navigator.getGamepads = () => [pad as any];
  });
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  expect(await page.textContent('#go')).toContain('Continue (chapter 4 of 15)');
  await page.click('#go');
  await page.waitForTimeout(500);

  await page.keyboard.press('Escape');
  const paused = await page.evaluate(() => ({ p: (window as any).__dockside.paused, shown: document.getElementById('pause')!.style.display, t: (window as any).__dockside.clock }));
  expect(paused.p).toBe(true);
  expect(paused.shown).toBe('block');
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => (window as any).__dockside.clock)).toBe(paused.t);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => (window as any).__dockside.clock)).toBeGreaterThan(paused.t);

  // controller: A gets out of the car, the stick turns, Menu pauses
  const pad = await page.evaluate(async () => {
    const w = window as any, s = w.__dockside, pad = w.__pad, wait = (ms: number) => new Promise(r => setTimeout(r, ms));
    const inCar0 = !!s.player.inCar;
    pad.buttons[0] = { pressed: true, value: 1 }; await wait(600); pad.buttons[0] = { pressed: false, value: 0 }; await wait(600);
    const out = !s.player.inCar;
    pad.axes[0] = -1; await wait(600); const left = w.__docksideKeys.left; pad.axes[0] = 0; await wait(600);
    pad.buttons[9] = { pressed: true, value: 1 }; await wait(600); pad.buttons[9] = { pressed: false, value: 0 }; await wait(600);
    const paused = s.paused;
    pad.buttons[9] = { pressed: true, value: 1 }; await wait(600); pad.buttons[9] = { pressed: false, value: 0 }; await wait(600);
    return { inCar0, out, left, paused, resumed: !s.paused, leftAfter: w.__docksideKeys.left };
  });
  expect(pad).toEqual({ inCar0: true, out: true, left: 1, paused: true, resumed: true, leftAfter: 0 });
  expect(errors).toEqual([]);
});

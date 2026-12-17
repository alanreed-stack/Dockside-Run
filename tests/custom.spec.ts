import { test, expect } from '@playwright/test';

// Big Clutch looks: a paint job in a colour Jo picks, and underglow neon that is paid for once, glows under
// whatever she drives, can change colour or switch off for free, and comes back after a reload.
test('paint jobs and underglow at the Big Clutch shop', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('dockside-story', JSON.stringify({ story: 25, debt: 0 }));
      localStorage.setItem('dockside-garage', JSON.stringify({ cash: 1000, up: {}, contracts: 0 }));
      sessionStorage.setItem('seeded', '1');
    }
  });
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');

  const r = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, p = s.player, c = p.inCar;
    s.running = false; c.x = 1695; c.y = 5505; p.x = 1695; p.y = 5505; s.running = true;
    dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyB' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyB' }));
    const pick = (row: string, col: string) => (document.querySelector(`#${row} button[data-c="${col}"]`) as HTMLButtonElement).click();
    const want = c.color === '#2e86de' ? '#27ae60' : '#2e86de';
    const cash0 = s.cash; pick('paintRow', want);
    const painted = { color: c.color, spent: cash0 - s.cash };
    const cash1 = s.cash; pick('glowRow', '#28e0ff');
    const glow = { spent: cash1 - s.cash, owned: w.__docksideGlow.look.glowOwned };
    const cash2 = s.cash; pick('glowRow', '#ff2bd6');
    return { want, painted, glow, swap: cash2 - s.cash, look: { ...w.__docksideGlow.look } };
  });
  expect(r.painted.color).toBe(r.want);
  expect(r.painted.spent).toBe(300);
  expect(r.glow).toEqual({ spent: 500, owned: true });
  expect(r.swap).toBe(0);
  expect(r.look.glow).toBe('#ff2bd6');

  // the glow shows under the car once a frame is drawn, and switching it off hides it
  await page.waitForFunction(() => (window as any).__docksideGlow.info().visible);
  const info = await page.evaluate(() => (window as any).__docksideGlow.info());
  expect(info.color).toBe('ff2bd6'.padStart(7, '#'));
  expect(info.w).toBeGreaterThan(10);
  await page.evaluate(() => (document.querySelector('#glowRow button[data-c=""]') as HTMLButtonElement).click());
  await page.waitForFunction(() => !(window as any).__docksideGlow.info().visible);

  // it's saved: after a reload the underglow is still owned, and turning it back on costs nothing
  await page.reload();
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');
  const back = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, l = w.__docksideGlow.look;
    const owned = l.glowOwned, cash0 = s.cash; s.running = false;
    const c = s.player.inCar; c.x = 1695; c.y = 5505; s.player.x = 1695; s.player.y = 5505; s.running = true;
    dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyB' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyB' }));
    (document.querySelector('#glowRow button[data-c="#7dff3a"]') as HTMLButtonElement).click();
    return { owned, spent: cash0 - s.cash, glow: l.glow };
  });
  expect(back).toEqual({ owned: true, spent: 0, glow: '#7dff3a' });
  await page.waitForFunction(() => (window as any).__docksideGlow.info().visible);
  expect(errors).toEqual([]);
});

import { test, expect } from '@playwright/test';

// Wanted system: 4+ stars brings the helicopter, 5 stars puts up roadblocks, getting far from where the
// police last saw you makes them search and the heat drop. Also: ramming damages both cars, and crouching
// next to a car counts as cover.
test('helicopter, roadblocks, search, car damage and cover', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');

  const r = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, step = (n = 1) => { for (let i = 0; i < n; i++) w.__docksideStep(1 / 60); };
    s.running = false;
    const car = s.car;
    // ramming: a traffic car right in front, hit at speed
    const t = s.cars.find((c: any) => c.type === 'traffic');
    Object.assign(t, { x: car.x + Math.cos(car.a) * 26, y: car.y + Math.sin(car.a) * 26, layer: car.layer || 0, hit: 0, nav: undefined });
    car.v = 220; step(); const rammed = (t.hp ?? 100) < 100, mine = (car.hp ?? 100) < 100;
    // five stars while driving
    s.heat = 5; s.seen = { x: s.player.x, y: s.player.y }; s.blockT = 0;
    for (let i = 0; i < 30; i++) { car.v = 200; step(); }
    const heli = !!s.heli, blocks = s.cops.filter((c: any) => c.block).length;
    // vanish far from where they last saw you: they search, and the heat drops
    s.seen = { x: s.player.x, y: s.player.y };
    for (const o of [car, s.player]) { o.x = s.seen.x > 3000 ? 700 : 6000; o.y = s.seen.y > 3000 ? 700 : 6000; }
    car.v = 0; s.heli.x = s.player.x + 3000; s.heli.y = s.player.y;
    step(60 * 6); const searching = s.searching, heat = s.heat;
    // on foot, crouched beside a parked car
    s.heat = 0; step(); s.player.inCar = null; car.type = 'parked'; s.player.x = car.x + Math.cos(car.a + 1.57) * 26; s.player.y = car.y + Math.sin(car.a + 1.57) * 26;
    s.running = true; window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC' })); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyC' })); s.running = false;
    step(); const crouch = s.crouch, cover = s.cover;
    s.running = true;
    return { rammed, mine, heli, blocks, searching, heat, crouch, cover };
  });
  await page.waitForTimeout(500);
  expect(r.rammed).toBe(true);
  expect(r.mine).toBe(true);
  expect(r.heli).toBe(true);
  expect(r.blocks).toBe(2);
  expect(r.searching).toBe(true);
  expect(r.heat).toBeLessThan(5);
  expect(r.crouch).toBe(true);
  expect(r.cover).toBe(true);
  expect(errors).toEqual([]);
});

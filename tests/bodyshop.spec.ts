import { test, expect } from '@playwright/test';

// Fresh Coat body shops: stop in a bay to get a new colour and a fixed car for $150; out of the police's
// sight it also loses them, but with a cop watching the crew turns Jo away.
test('Fresh Coat: respray, repair, lose the cops', async ({ page }) => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => localStorage.setItem('dockside-settings', JSON.stringify({ gfx: { preset: 'low' } })));
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');

  const r = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, B = w.__docksideShops, step = (n = 1) => { for (let i = 0; i < n; i++) w.__docksideStep(1 / 60); };
    s.running = false;
    const count = B.shops.length, b = B.shops[0], c = s.car, a = Math.atan2(b.dy, b.dx);
    const park = () => { Object.assign(c, { x: b.x - b.dy * b.half / 2, y: b.y + b.dx * b.half / 2, a, v: 0, vx: 0, vy: 0, layer: 0 }); s.player.inCar = c; s.player.x = c.x; s.player.y = c.y; };
    for (const o of s.cars) if (o !== c && Math.hypot(o.x - b.x, o.y - b.y) < 300) o.x += 4000;
    // a plain respray
    s.cash = 500; c.hp = 40; const col0 = c.color; park(); B.state.cool = 0; step(100);
    const plain = { cash: s.cash, hp: c.hp, changed: c.color !== col0 };
    // wanted, but nobody can see her pull in
    B.state.cool = 0; s.cops.length = 0; s.heat = 3; s.seen = { x: b.x + 3000, y: b.y }; park(); step(100);
    const lost = { heat: s.heat, cash: s.cash };
    // wanted with a cop right there
    B.state.cool = 0; s.heat = 3; s.seen = { x: c.x, y: c.y }; s.cash = 500; park();
    const cop = { ...c, color: '#f4f6f8', type: 'cop', kind: 'cop', x: c.x + b.dx * 150, y: c.y + b.dy * 150, hp: 100 }; s.cops.push(cop); s.cars.push(cop);
    for (let i = 0; i < 100; i++) { park(); if (cop) Object.assign(cop, { x: c.x + b.dx * 150, y: c.y + b.dy * 150, v: 0 }); step(); }
    const watched = { heat: s.heat, cash: s.cash, hadCop: !!cop };
    return { count, plain, lost, watched };
  });
  console.log(JSON.stringify(r));
  expect(r.count).toBe(4);
  expect(r.plain).toEqual({ cash: 350, hp: 100, changed: true });
  expect(r.lost.heat).toBe(0);
  expect(r.lost.cash).toBe(200);
  expect(r.watched.heat).toBeGreaterThan(0);
  expect(r.watched.cash).toBe(500);
  expect(errors).toEqual([]);
});

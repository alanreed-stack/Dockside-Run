import { test, expect } from '@playwright/test';

// Drift scoring: a handbrake slide at speed builds points, straightening out banks them as cash, the best is
// saved, and a crash mid-drift throws the points away.
test('drifts score, bank as cash, and are lost on a crash', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');

  const r = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, solid = w.__docksideSolid, k = w.__docksideKeys, d = w.__docksideDrift;
    // an open patch with nothing solid nearby, and nobody else around
    let spot: number[] | null = null;
    for (let x = 200; x < 6000 && !spot; x += 100) for (let y = 200; y < 6000 && !spot; y += 100) {
      let ok = true; for (let a = 0; a < 6.28 && ok; a += .4) for (let rr = 0; rr <= 260 && ok; rr += 40) if (solid(x + Math.cos(a) * rr, y + Math.sin(a) * rr, 14, 0)) ok = false;
      if (ok) spot = [x, y];
    }
    s.running = false; s.cars = s.cars.filter((c: any) => c === s.player.inCar); s.cops.length = 0; s.peds.length = 0;
    const c = s.player.inCar, place = () => { c.x = spot![0]; c.y = spot![1]; c.a = 0; c.v = 260; c.vx = 260; c.vy = 0; c.hp = 100; s.player.x = c.x; s.player.y = c.y; };
    place(); s.running = true; d.off = false;
    const slide = (n: number) => { k.up = true; k.right = true; k.brake = true; let top = 0; for (let i = 0; i < n; i++) { w.__docksideStep(1 / 30); top = Math.max(top, d.pts); } k.right = false; k.brake = false; return top; };

    // 1: slide, then drive straight: banked
    const cash0 = s.cash, top1 = slide(45);
    for (let i = 0; i < 60; i++) w.__docksideStep(1 / 30);
    k.up = false;
    const first = { top: top1, left: d.pts, paid: s.cash - cash0, last: d.last, best: d.best, hud: document.getElementById('drift')!.hidden };

    // 2: slide, then a knock mid-drift: lost, no pay
    place(); const cash1 = s.cash, top2 = slide(30);
    c.hp -= 10; w.__docksideStep(1 / 30); k.up = false;
    const second = { top: top2, left: d.pts, paid: s.cash - cash1 };
    return { first, second, saved: +(localStorage.getItem('dockside-drift') || 0) };
  });
  expect(r.first.top).toBeGreaterThan(50);
  expect(r.first.left).toBe(0);
  expect(r.first.paid).toBe(Math.round(r.first.last / 5));
  expect(r.first.paid).toBeGreaterThan(0);
  expect(r.first.best).toBe(r.first.last);
  expect(r.first.hud).toBe(true);
  expect(r.saved).toBe(r.first.last);
  expect(r.second.top).toBeGreaterThan(0);
  expect(r.second.left).toBe(0);
  expect(r.second.paid).toBe(0);

  // the best drift comes back after a reload and shows in the pause menu
  await page.reload();
  await page.waitForFunction(() => (window as any).__dockside?.player);
  expect(await page.evaluate(() => (window as any).__docksideDrift.best)).toBe(r.first.last);
  expect(errors).toEqual([]);
});

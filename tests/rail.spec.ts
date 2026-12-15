import { test, expect } from '@playwright/test';

// PeachRail: wait at a station, board for $5, ride to another stop and get off there.
test.setTimeout(180000);
test('PeachRail: board a train, ride it and get off at another station', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go'); await page.waitForTimeout(1500);
  const e = async () => page.evaluate(() => { const w = window as any, s = w.__dockside; s.running = true; window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' })); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' })); s.running = false; });
  const r1 = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, R = w.__docksideRail, step = (n: number) => { for (let i = 0; i < n; i++) w.__docksideStep(1 / 60); };
    s.running = false; s.cash = 100; s.heat = 0;
    const st = R.STATIONS[2], p = s.player; p.inCar = null; p.x = st.pad.x; p.y = st.pad.y; p.layer = 0;
    // wait for a train to pull in here
    let k = 0; while (!R.trains.some((t: any) => t.dwell > 3 && Math.abs(t.y - st.y) < 1) && k++ < 60 * 200) step(1);
    return { pads: R.STATIONS.filter((x: any) => !w.__docksideSolid(x.pad.x, x.pad.y, 5)).length, waited: k / 60 };
  });
  expect(r1.pads).toBe(5);
  expect(r1.waited).toBeLessThan(200);
  await e();
  const r2 = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, R = w.__docksideRail, step = (n: number) => { for (let i = 0; i < n; i++) w.__docksideStep(1 / 60); };
    const on = !!R.ride.on, cash = s.cash, t = R.ride.on, from = t.y;
    // ride until the train has stopped at another station
    let k = 0; while (!(t.dwell > 2 && Math.abs(t.y - from) > 500) && k++ < 60 * 120) step(1);
    return { on, cash, moved: Math.abs(s.player.y - from), at: t.next };
  });
  expect(r2.on).toBe(true);
  expect(r2.cash).toBe(95);
  expect(r2.moved).toBeGreaterThan(500);
  await e();
  const r3 = await page.evaluate((at) => {
    const w = window as any, s = w.__dockside, R = w.__docksideRail, st = R.STATIONS[at];
    return { off: !R.ride.on, d: Math.hypot(s.player.x - st.pad.x, s.player.y - st.pad.y) };
  }, r2.at);
  expect(r3.off).toBe(true);
  expect(r3.d).toBeLessThan(2);
  await page.evaluate(() => { (window as any).__dockside.running = true; });
  expect(errors).toEqual([]);
});

import { test, expect } from '@playwright/test';

// Time trials: stopping at a flag starts a 3-2-1, the checkpoints go in order, the finish pays for each new
// medal once, the best run is saved with a ghost that drives alongside next time, and leaving the car ends a run.
test('time trials: medals, best times and the ghost car', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');

  // drives the course by hopping the car along each leg in small steps (so the ghost has a path)
  const run = (k: number, slow: number) => page.evaluate(({ k, slow }) => {
    const w = window as any, s = w.__dockside, T = w.__docksideTrials, co = T.courses[k], c = s.player.inCar;
    s.running = false; s.cars = s.cars.filter((o: any) => o === c); s.peds.length = 0; s.cops.length = 0; s.heat = 0; s.mission = null;
    const put = (x: number, y: number) => { c.x = x; c.y = y; c.v = c.vx = c.vy = 0; s.player.x = x; s.player.y = y; s.player.layer = 0; c.layer = 0; };
    put(co.start.x + 400, co.start.y + 400); s.running = true; w.__docksideStep(1 / 30); // away from the flag first
    put(co.start.x, co.start.y); w.__docksideStep(1 / 30);
    const started = T.trial.on === k, held: number[] = [];
    for (let i = 0; i < 100 && T.trial.count > 0; i++) { c.v = 200; w.__docksideStep(1 / 30); held.push(Math.round(Math.hypot(c.x - co.start.x, c.y - co.start.y))); }
    let from = { x: co.start.x, y: co.start.y }, cash0 = s.cash, ghostSeen = false;
    for (const g of co.checks) {
      for (let f = 1; f <= 10 * slow; f++) {
        put(from.x + (g.x - from.x) * f / (10 * slow), from.y + (g.y - from.y) * f / (10 * slow));
        w.__docksideStep(.1); w.__docksideStep(.0001);
        if (T.trial.on < 0) break;
      }
      if (T.trial.on < 0) break;
      from = g;
    }
    return { started, heldStill: Math.max(...held) < 5, on: T.trial.on, i: T.trial.i, rec: T.records[k], paid: s.cash - cash0, medals: co.medals, checks: co.checks.length, ghostSeen };
  }, { k, slow });

  const first = await run(1, 1);
  expect(first.started).toBe(true);
  expect(first.heldStill).toBe(true);
  expect(first.on).toBe(-1);
  expect(first.rec.best).toBeLessThanOrEqual(first.medals[2]);
  expect(first.rec.medal).toBe(3);
  expect(first.paid).toBe(300 + 600 + 1200);
  expect(first.rec.ghost.length).toBeGreaterThan(30);

  // during the next run the ghost of the best one is out on the course
  const ghost = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, T = w.__docksideTrials, co = T.courses[1], c = s.player.inCar;
    const put = (x: number, y: number) => { c.x = x; c.y = y; c.v = c.vx = c.vy = 0; s.player.x = x; s.player.y = y; };
    put(co.start.x + 400, co.start.y + 400); w.__docksideStep(1 / 30); put(co.start.x, co.start.y); w.__docksideStep(1 / 30);
    for (let i = 0; i < 100 && T.trial.count > 0; i++) w.__docksideStep(1 / 30);
    w.__docksideStep(.5); s.running = false;
    return { on: T.trial.on };
  });
  expect(ghost.on).toBe(1);
  await page.waitForFunction(() => (window as any).__docksideTrials.ghostInfo().visible);
  const gi = await page.evaluate(() => { const w = window as any, co = w.__docksideTrials.courses[1], g = w.__docksideTrials.ghostInfo(); w.__dockside.running = true; return Math.hypot(g.x - co.start.x, g.y - co.start.y); });
  expect(gi).toBeGreaterThan(20);

  // getting out of the car ends the run
  const out = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, T = w.__docksideTrials;
    dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' }));
    w.__docksideStep(1 / 30);
    const r = { inCar: !!s.player.inCar, on: T.trial.on };
    // back in for the next run
    dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' }));
    w.__docksideStep(1 / 30);
    return r;
  });
  expect(out).toEqual({ inCar: false, on: -1 });

  // a slower run: no more prize money and the best time stays
  const second = await run(1, 4);
  expect(second.on).toBe(-1);
  expect(second.i).toBe(second.checks);
  expect(second.paid).toBe(0);
  expect(second.rec.best).toBe(first.rec.best);

  // saved: after a reload the record and its ghost come back
  await page.reload();
  await page.waitForFunction(() => (window as any).__dockside?.player);
  const back = await page.evaluate(() => (window as any).__docksideTrials.records[1]);
  expect(back.best).toBe(first.rec.best);
  expect(back.ghost.length).toBe(first.rec.ghost.length);
  expect(errors).toEqual([]);
});

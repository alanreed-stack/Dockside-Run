import { test, expect } from '@playwright/test';

// Street encounters: a bag thief runs from Jo, a tackle makes him drop the bag, and returning it pays;
// running a thief down pays nothing. A stranded driver's car gets fixed by staying beside it.
test('street encounters: bag thief and stranded driver', async ({ page }) => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => localStorage.setItem('dockside-settings', JSON.stringify({ gfx: { preset: 'low' } })));
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');

  const r = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, E = w.__docksideEnc, step = (n = 1) => { for (let i = 0; i < n; i++) w.__docksideStep(1 / 60); };
    s.running = false;
    const pl = s.player; pl.inCar = null; s.car.type = 'parked'; pl.x += 30; pl.layer = 0;
    // the thief
    const started = E.startEncounter('thief'), p = E.enc.cur.p, d0 = Math.hypot(p.x - pl.x, p.y - pl.y);
    step(60); const d1 = Math.hypot(p.x - pl.x, p.y - pl.y);
    pl.x = p.x - 8; pl.y = p.y; step(2); const tackled = p.down > 0, bag = E.enc.cur && E.enc.cur.bag;
    const cash0 = s.cash; if (bag) { pl.x = bag.x; pl.y = bag.y; } step(2); const paid = s.cash - cash0, over = !E.enc.cur, done = E.enc.done;
    // a thief run down pays nothing
    Object.assign(s.peds[3], { x: pl.x + 120, y: pl.y, down: 0, dead: false, scare: 0, hang: undefined, thief: false }); E.startEncounter('thief'); const q = E.enc.cur.p; q.dead = true; q.down = 14; const cash1 = s.cash; step(2); const noPay = s.cash === cash1 && !E.enc.cur;
    // the stranded driver
    const st = E.startEncounter('stranded'), car = E.enc.cur && E.enc.cur.c, hp0 = car && car.hp;
    pl.x = car.x + 20; pl.y = car.y; const cash2 = s.cash; step(60 * 3.5);
    return { started, d0, d1, tackled, bag: !!bag, paid, over, done, noPay, st, hp0, hp1: car.hp, fixPay: s.cash - cash2, fixed: !E.enc.cur };
  });
  console.log(JSON.stringify(r));
  expect(r.started).toBe(true);
  expect(r.d1).toBeGreaterThan(r.d0);      // he runs away
  expect(r.tackled).toBe(true);
  expect(r.bag).toBe(true);
  expect(r.paid).toBeGreaterThanOrEqual(150);
  expect(r.over).toBe(true);
  expect(r.noPay).toBe(true);
  expect(r.st).toBe(true);
  expect(r.hp0).toBe(35);
  expect(r.hp1).toBe(100);
  expect(r.fixPay).toBeGreaterThanOrEqual(100);
  expect(r.fixed).toBe(true);
  expect(errors).toEqual([]);
});

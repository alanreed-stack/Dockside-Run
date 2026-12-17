import { test, expect } from '@playwright/test';

// Daily challenges: three a day, the same three for the same date, progress pays once and is saved;
// another date gets a fresh list. Driving fast counts toward a speed challenge.
test('daily challenges', async ({ page }) => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => { localStorage.setItem('dockside-settings', JSON.stringify({ gfx: { preset: 'low' } })); localStorage.removeItem('dockside-daily'); });
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');

  const r = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, D = w.__docksideDaily;
    s.running = false; D.daily.off = false;
    const list = D.daily.list.map((c: any) => c.kind), again = (() => { const before = JSON.stringify(D.daily.list.map((c: any) => c.text)); D.loadDaily(); return JSON.stringify(D.daily.list.map((c: any) => c.text)) === before; })();
    const c = D.daily.list[0], cash0 = s.cash;
    D.progress(c.kind, c.kind === 'speed' ? 200 : c.goal);
    const paid = s.cash - cash0, done = c.done;
    D.progress(c.kind, c.kind === 'speed' ? 200 : c.goal); const paidOnce = s.cash - cash0 === paid;
    const saved = JSON.parse(localStorage.getItem('dockside-daily') || '{}').list[0].done;
    // the speed check counts live driving
    D.daily.list[1] = { kind: 'speed', goal: 60, text: 'Hit 60 mph', pay: 100, have: 0, done: false };
    s.car.v = 300; s.player.inCar = s.car; const c1 = s.cash; w.__docksideStep(1 / 60);
    const speed = D.daily.list[1].done && s.cash - c1 >= 100;
    // other days differ
    const days = new Set<string>(); for (let d = 1; d <= 6; d++) { localStorage.removeItem('dockside-daily'); D.loadDaily('2027-1-' + d); days.add(D.daily.list.map((x: any) => x.kind).join()); }
    return { n: list.length, uniq: new Set(list).size, again, paid, pay: c.pay, done, paidOnce, saved, speed, days: days.size };
  });
  console.log(JSON.stringify(r));
  expect(r.n).toBe(3);
  expect(r.uniq).toBe(3);
  expect(r.again).toBe(true);
  expect(r.done).toBe(true);
  expect(r.paid).toBe(r.pay);
  expect(r.paidOnce).toBe(true);
  expect(r.saved).toBe(true);
  expect(r.speed).toBe(true);
  expect(r.days).toBeGreaterThan(2);
  expect(errors).toEqual([]);
});

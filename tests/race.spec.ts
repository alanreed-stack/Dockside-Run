import { test, expect } from '@playwright/test';

// Street races have three rivals: a countdown holds everyone, the rivals really drive the checkpoints to the
// finish, and Jo's place sets the pay (1st pays 1.5x, last pays nothing).
test('street races against rivals', async ({ page }) => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => localStorage.setItem('dockside-settings', JSON.stringify({ gfx: { preset: 'low' } })));
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');

  const r = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, k = w.__docksideKeys, step = (n = 1) => { for (let i = 0; i < n; i++) w.__docksideStep(1 / 60); };
    s.running = false;
    const p = s.player, put = (x: number, y: number) => { p.x = x; p.y = y; p.inCar.x = x; p.inCar.y = y; p.inCar.v = p.inCar.vx = p.inCar.vy = 0; };
    const startRace = () => { const o = s.offers.find((o: any) => o.kind === 'race'); put(o.x + 200, o.y); step(); put(o.x, o.y); step(); return s.mission; };

    // race 1: Jo blasts through the checkpoints right after GO and wins
    let m = startRace();
    const rivals = m.rivals.length, grid = m.rivals.map((c: any) => [c.x, c.y]);
    k.up = 1; step(60); k.up = 0;
    const held = Math.abs(p.inCar.v) < 1 && m.rivals.every((c: any, i: number) => Math.hypot(c.x - grid[i][0], c.y - grid[i][1]) < 15); // a bump from a neighbour is fine
    const banner1 = document.querySelector('#obj')?.textContent || '';
    step(60 * 2.5);
    step(60 * 3); const moved = m.rivals.filter((c: any) => Math.hypot(c.x - grid[0][0], c.y - grid[0][1]) > 200).length; // then Jo goes before they can finish
    const cash0 = s.cash, pay1 = m.pay;
    for (let n = 0; s.mission === m && n < 60; n++) { const g = m.goals[m.i]; put(g.x, g.y); step(); }
    const won = { earned: s.cash - cash0, expect: Math.round(pay1 * 1.5 / 10) * 10, left: s.cars.filter((c: any) => c.rival).length };

    // race 2: Jo waits at the start; every rival should reach the finish on their own
    put(p.x + 300, p.y); step(); s.offers.forEach((o: any) => o.armed = true);
    m = startRace();
    const t0 = s.clock; let doneAll = false;
    for (let sec = 0; sec < 240 && !doneAll; sec++) { step(60); doneAll = m.rivals.every((c: any) => c.rival.done > 0); }
    const secs = Math.round(s.clock - t0), stuck = m.rivals.filter((c: any) => !c.rival.done).map((c: any) => `${c.rival.name} at ${c.rival.next}/${m.goals.length}`);
    const cash1 = s.cash;
    for (let n = 0; s.mission === m && n < 60; n++) { const g = m.goals[m.i]; put(g.x, g.y); step(); }
    s.running = true;
    return { rivals, held, banner1, moved, won, doneAll, secs, stuck, last: s.cash - cash1, record: JSON.parse(localStorage.getItem('dockside-racing') || '{}') };
  });
  expect(r.rivals).toBe(3);
  expect(r.held).toBe(true);
  expect(r.moved).toBeGreaterThan(0);
  expect(r.won.earned).toBe(r.won.expect);
  expect(r.won.left).toBe(0);
  expect(r.stuck).toEqual([]);
  expect(r.doneAll).toBe(true);
  expect(r.last).toBe(0);
  expect(r.record).toEqual({ wins: 1, races: 2 });
  console.log('rivals finished in', r.secs, 's');
  expect(errors).toEqual([]);
});

import { test, expect } from '@playwright/test';

// Plays every story chapter (Act 1 and Act 2) by moving onto each goal, then checks the crew joined, the
// debt is paid, Act 2 paid out cash, and the repo chapter's vehicle was a box truck. Also checks that vehicle
// classes handle differently and that motorbikes are parked around town.
test('Act 2: the crew joins, and vehicle classes differ', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => localStorage.removeItem('dockside-story'));
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');

  const r = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, step = (n = 1) => { for (let i = 0; i < n; i++) w.__docksideStep(1 / 60); };
    s.running = false;
    const go = (p: { x: number; y: number }) => { for (const o of [s.car, s.player]) { o.x = p.x; o.y = p.y; } s.car.v = 0; step(); };
    const titles: string[] = []; let repoKind = '', cash0 = 0;
    for (let ch = 0; ch < 10; ch++) {
      if (ch === 5) cash0 = s.cash;
      const o = s.offers.find((o: any) => o.kind === 'story'); if (!o) break;
      go({ x: o.x + 200, y: o.y }); go(o); titles.push(s.mission?.title); // step away first: an offer only fires once you've left it
      if (s.mission?.car) { repoKind = s.mission.car.kind; s.player.inCar = s.car = s.mission.car; s.car.type = 'player'; step(); }
      for (let n = 0; s.mission && n < 40; n++) go(s.mission.goals[s.mission.i]);
      s.heat = 0; s.cops = [];
    }
    // classes: a sports car and a box truck flat out for 4 seconds on the same spot
    const top = (kind: string) => {
      const c = s.cars.find((c: any) => c.kind === kind) || s.car; Object.assign(c, { kind, v: 0, vx: 0, vy: 0, x: 3000, y: 3000, a: 0, layer: 0, hp: 100 });
      s.player.inCar = s.car = c; c.type = 'player'; w.__docksideKeys.up = 1; let best = 0;
      for (let i = 0; i < 240; i++) { c.x = 3000; c.y = 3000; step(); best = Math.max(best, c.v); }
      w.__docksideKeys.up = 0; return Math.round(best);
    };
    const sports = top('sports'), truck = top('boxtruck'), bikes = s.cars.filter((c: any) => c.kind === 'bike').length;
    s.running = true;
    return { titles, story: s.story, debt: s.debt, actTwoCash: s.cash - cash0, repoKind, sports, truck, bikes };
  });
  await page.waitForFunction(() => document.getElementById('debt')!.textContent!.includes('Crew'), null, { timeout: 20000 }).catch(() => {});
  const hud = await page.evaluate(() => document.getElementById('debt')!.textContent);
  expect(r.story).toBe(10);
  expect(r.titles.slice(5)).toEqual(['Pole Position', 'Patch Notes', 'Eyes on the Street', 'Heavy Lifting', 'Dry Run']);
  expect(r.debt).toBe(0);
  expect(r.actTwoCash).toBeGreaterThan(5000);
  expect(r.repoKind).toBe('boxtruck');
  expect(hud).toContain('Crew: Dash, Patch, Ray');
  expect(r.sports).toBeGreaterThan(r.truck + 60);
  expect(r.bikes).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

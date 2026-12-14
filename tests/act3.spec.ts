import { test, expect } from '@playwright/test';

// Plays Act 3 (the Peachline heist and the fallout) step by step from a save that has finished Act 2:
// each step is satisfied the way a player would (drive there, walk there, take the right car, hold the spot,
// lose the heat, ram Lenny three times), and the story must end with every chapter passed.
test('Act 3: the Peachline heist and the chase can be finished', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => localStorage.setItem('dockside-story', JSON.stringify({ story: 10, debt: 0 })));
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');

  const r = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, step = (n = 1) => { for (let i = 0; i < n; i++) w.__docksideStep(1 / 60); };
    s.running = false;
    const p = s.player, put = (x: number, y: number) => { p.x = x; p.y = y; if (p.inCar) { p.inCar.x = x; p.inCar.y = y; p.inCar.v = 0; p.inCar.vx = p.inCar.vy = 0; } };
    const board = (c: any) => { p.inCar = c; c.type = 'player'; s.car = c; c.layer = 0; };
    const titles: string[] = [], log: string[] = [];
    for (let ch = 0; ch < 5; ch++) {
      const o = s.offers.find((o: any) => o.kind === 'story'); if (!o) { log.push('no offer'); break; }
      put(o.x + 200, o.y); step(); put(o.x, o.y); step(); const m = s.mission; if (!m?.steps) { log.push('no steps'); break; }
      titles.push(m.title);
      for (let guard = 0; s.mission === m && guard < 30; guard++) {
        const st = m.steps[m.i];
        if (st.lose) { s.heat = 0; step(); continue; }
        if (st.chase) {
          const c = m.cars[st.at]; if (!p.inCar) board(s.car);
          for (let k = 0; k < 3; k++) { put(c.x - Math.cos(c.a) * 25, c.y - Math.sin(c.a) * 25); p.inCar.a = c.a; p.inCar.v = 200; step(); put(c.x + 400, c.y); step(90); }
          continue;
        }
        if (st.need === 'foot') { if (p.inCar) { p.inCar.type = 'parked'; p.inCar = null; } }
        else if (st.need && st.need !== 'car') board(m.cars[st.need]);
        else if (!p.inCar) board(s.car);
        const t = s.job || { x: p.x, y: p.y }; put(t.x, t.y); step(Math.ceil((st.hold || 0) * 60) + 5);
        if (m.steps[m.i] === st && s.mission === m) log.push(`stuck: ${st.text} (${m.warn || ''})`);
      }
    }
    s.running = true;
    return { titles, story: s.story, log, mission: !!s.mission };
  });
  expect(r.log).toEqual([]);
  expect(r.titles).toEqual(['Paper Trail', 'Getaway Ride', 'Wing Night', 'The Peachline Job', 'Fallout']);
  expect(r.story).toBe(15);
  expect(r.mission).toBe(false);
  expect(errors).toEqual([]);
});

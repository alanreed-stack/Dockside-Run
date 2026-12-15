import { test, expect } from '@playwright/test';

// Plays Act 4 (Crane's comeback) step by step from a save that has finished Act 3. Each step is satisfied the
// way a player would: drive or walk there, take the photo, ride PeachRail, grab Kenji's truck, lose the heat,
// beat Crane to the convention center. The story must end with every chapter passed.
test('Act 4: Crane\'s comeback can be finished', async ({ page }) => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => localStorage.setItem('dockside-story', JSON.stringify({ story: 15, debt: 0 })));
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');

  const r = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, rail = w.__docksideRail, photo = w.__docksidePhoto;
    const step = (n = 1) => { for (let i = 0; i < n; i++) w.__docksideStep(1 / 60); };
    s.running = false;
    const p = s.player, put = (x: number, y: number) => { p.x = x; p.y = y; if (p.inCar) { p.inCar.x = x; p.inCar.y = y; p.inCar.v = 0; p.inCar.vx = p.inCar.vy = 0; } };
    const board = (c: any) => { p.inCar = c; c.type = 'player'; s.car = c; c.layer = 0; };
    const titles: string[] = [], log: string[] = [], seen: string[] = [];
    for (let ch = 0; ch < 5; ch++) {
      const o = s.offers.find((o: any) => o.kind === 'story'); if (!o) { log.push('no offer'); break; }
      put(o.x + 200, o.y); step(); put(o.x, o.y); step(); const m = s.mission; if (!m?.steps) { log.push('no steps'); break; }
      titles.push(m.title);
      for (let guard = 0; s.mission === m && guard < 30; guard++) {
        const st = m.steps[m.i];
        if (rail.ride.on && st.need !== 'train') { rail.ride.on = null; }
        if (st.lose) { s.heat = 0; step(); continue; }
        if (st.need === 'train') {
          const at = rail.STATIONS[+st.at.slice(8)], t = rail.trains[0];
          if (p.inCar) { p.inCar.type = 'parked'; p.inCar = null; }
          rail.ride.on = t; t.y = at.y; t.v = 0; t.dwell = 5; step(2);
          if (m.steps[m.i] === st) log.push(`stuck: ${st.text} (${m.warn || ''})`);
          rail.ride.on = null; put(at.pad.x, at.pad.y); continue;
        }
        if (st.need === 'foot') { if (p.inCar) { p.inCar.type = 'parked'; p.inCar = null; } }
        else if (st.need && st.need !== 'car') board(m.cars[st.need]);
        else if (!p.inCar && !st.photo) board(s.car);
        const t = s.job || { x: p.x, y: p.y }; put(t.x, t.y); step();
        if (st.photo) { seen.push(m.warn || ''); Object.assign(photo, { x: p.x, y: p.y, at: s.clock }); }
        step(Math.ceil((st.hold || 0) * 60) + 5);
        if (m.steps[m.i] === st && s.mission === m) log.push(`stuck: ${st.text} (${m.warn || ''})`);
      }
      if (s.mission) log.push(`left in: ${s.mission.title} ${s.mission.i}`);
    }
    s.running = true;
    return { titles, story: s.story, log, seen, mission: !!s.mission, force: w.__docksideEvents.gameState.force };
  });
  expect(r.log).toEqual([]);
  expect(r.titles).toEqual(['Bad Press', 'Off the Rails', 'Tow Truck Tango', 'Kudzu Night', 'Council Night']);
  expect(r.story).toBe(20);
  expect(r.mission).toBe(false);
  expect(r.force).toBe(null);
  expect(r.seen.every(t => t.startsWith('Take the photo'))).toBe(true);
  expect(errors).toEqual([]);
});

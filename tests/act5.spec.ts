import { test, expect } from '@playwright/test';

// Plays Act 5 (the Neon Kings) from a save that finished Act 4. Steps are done the way a player would:
// drive, walk, throw the smoke grenade the crew hands over, tase Grits's van, shoot Lou's engine with the rifle,
// and win the races. The story must end with every chapter passed.
test('Act 5: the Neon Kings can be finished with the new weapons', async ({ page }) => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => localStorage.setItem('dockside-story', JSON.stringify({ story: 20, debt: 0 })));
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');

  const r = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, k = w.__docksideKeys, step = (n = 1) => { for (let i = 0; i < n; i++) w.__docksideStep(1 / 60); };
    s.running = false;
    const p = s.player, put = (x: number, y: number) => { p.x = x; p.y = y; if (p.inCar) { p.inCar.x = x; p.inCar.y = y; p.inCar.v = 0; p.inCar.vx = p.inCar.vy = 0; } };
    const board = (c: any) => { p.inCar = c; c.type = 'player'; s.car = c; c.layer = 0; };
    const foot = () => { if (p.inCar) { p.inCar.type = 'parked'; p.inCar = null; } };
    // stand 60 away from a car, facing it, and fire the current weapon (aiming) until the step moves on
    const fireAt = (c: any, st: any, m: any) => {
      foot(); const clear = (a: number) => { for (let f = 0; f <= 60; f += 6) if (w.__docksideSolid(c.x + Math.cos(a) * f, c.y + Math.sin(a) * f, 3)) return false; return true; };
      const a = [c.a + Math.PI, c.a, c.a + Math.PI / 2, c.a - Math.PI / 2, c.a + 2.4, c.a - 2.4].find(clear) ?? c.a + Math.PI; p.x = c.x + Math.cos(a) * 60; p.y = c.y + Math.sin(a) * 60; p.a = a + Math.PI; p.layer = 0;
      for (let t = 0; t < 40 && m.steps[m.i] === st; t++) { c.v = c.vx = c.vy = 0; s.cool = 0; k.aim = 1; step(2); k.fire = 1; step(2); k.fire = 0; step(10); }
      k.aim = 0;
    };
    const titles: string[] = [], log: string[] = [], gave: number[] = [];
    for (let ch = 0; ch < 5; ch++) {
      const o = s.offers.find((o: any) => o.kind === 'story'); if (!o) { log.push('no offer'); break; }
      if (!p.inCar) board(s.car);
      put(o.x + 200, o.y); step(); put(o.x, o.y); step(5); const m = s.mission; if (!m?.steps) { log.push('no steps'); break; }
      titles.push(m.title);
      for (let guard = 0; s.mission === m && guard < 30; guard++) {
        const st = m.steps[m.i];
        if (st.give !== undefined) gave.push(s.wi);
        if (st.lose) { s.heat = 0; step(); continue; }
        if (st.smoke) { foot(); s.cool = 0; s.drawAt = -9; k.fire = 1; step(); k.fire = 0; step(90); if (m.steps[m.i] === st) log.push(`stuck: ${st.text} (${m.warn || ''})`); continue; }
        if (st.zap || st.hit) { fireAt(m.cars[st.zap || st.hit], st, m); if (m.steps[m.i] === st) log.push(`stuck: ${st.text} hp ${m.cars[st.hit]?.hp} (${m.warn || ''})`); continue; }
        if (st.need === 'foot') foot();
        else if (st.need && st.need !== 'car') board(m.cars[st.need]);
        else if (!p.inCar) board(s.car);
        const t = s.job || { x: p.x, y: p.y }; put(t.x, t.y); step(Math.ceil((st.hold || 0) * 60) + 5);
        if (m.steps[m.i] === st && s.mission === m) log.push(`stuck: ${st.text} (${m.warn || ''})`);
      }
      if (s.mission) { log.push(`left in: ${s.mission.title} ${s.mission.i}`); break; }
    }
    s.running = true;
    return { titles, story: s.story, log, gave, mission: !!s.mission };
  });
  expect(r.log).toEqual([]);
  expect(r.titles).toEqual(['New Kid in Town', 'Smoke Show', 'Shock Value', 'Engine Trouble', 'Dockside Grand Prix']);
  expect(r.gave).toEqual([7, 5, 6]); // the crew hands over the smoke, the taser and the rifle
  expect(r.story).toBe(25);
  expect(r.mission).toBe(false);
  expect(errors).toEqual([]);
});

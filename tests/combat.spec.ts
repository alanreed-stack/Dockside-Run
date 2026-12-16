import { test, expect } from '@playwright/test';

// On foot: aiming locks on, a shove knocks someone down (and costs heat), they get back up, a shot kills (no blood) and the body fades,
// and when the police knock Jo out the knocked-out screen shows before the round restarts.
test('aim, shove, get back up, and the police knockout screen', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');

  const r = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, k = w.__docksideKeys, step = (n = 1) => { for (let i = 0; i < n; i++) w.__docksideStep(1 / 60); };
    s.running = false;
    // step out of the car, with one pedestrian standing just ahead
    const p = s.player, c = s.car; p.inCar = null; c.type = 'parked'; p.x = c.x + Math.cos(c.a - 1.57) * 34; p.y = c.y + Math.sin(c.a - 1.57) * 34; p.a = c.a + Math.PI; s.wi = 1; // in the road, clear of sidewalk lamp posts s.heat = 0;
    // nothing else nearby to lock onto: other cars and people moved off
    for (const o of s.cars) if (o !== c && Math.hypot(o.x - p.x, o.y - p.y) < 300) Object.assign(o, { x: o.x + 4000, v: 0, vx: 0, vy: 0 });
    for (const o of s.peds.slice(1)) if (Math.hypot(o.x - p.x, o.y - p.y) < 300) Object.assign(o, { x: o.x - 3000, tx: o.x - 3000, v: 0 });
    const q = s.peds[0]; Object.assign(q, { x: p.x + Math.cos(p.a) * 60, y: p.y + Math.sin(p.a) * 60, v: 0, scare: 0, mode: 'free', down: 0 });
    k.aim = 1; step(3); const aiming = s.aiming, locked = s.target === q; k.aim = 0;
    // walk up close and shove
    q.x = p.x + Math.cos(p.a) * 15; q.y = p.y + Math.sin(p.a) * 15;
    s.running = true; window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyG' })); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyG' })); s.running = false;
    const down = q.down > 0, heat = s.heat;
    step(60 * 5); const up = !q.down;
    // shot: dies (no blood), costs heat, stays down, then fades and someone new takes their place
    s.heat = 0; q.down = 0; q.x = p.x + Math.cos(p.a) * 50; q.y = p.y + Math.sin(p.a) * 50; s.cool = 0;
    k.aim = 1; step(3); k.fire = 1; step(10); k.fire = 0; k.aim = 0;
    const shot = !!q.dead && q.down > 0 && s.heat > 0;
    step(60 * 7); const stays = s.peds.includes(q) && q.down > 0;
    step(60 * 9); const cleared = stays && !s.peds.includes(q);
    // knocked out by the police
    s.heat = 3; s.health = 0; step(); const ko = s.ko > 0; s.heat = 0;
    step(60 * 3); const back = s.ko <= 0 && s.health === 100;
    s.running = true;
    return { aiming, locked, down, heat, up, shot, cleared, ko, back };
  });
  await page.waitForTimeout(300);
  expect(r.aiming).toBe(true);
  expect(r.locked).toBe(true);
  expect(r.down).toBe(true);
  expect(r.heat).toBeGreaterThan(0);
  expect(r.up).toBe(true);
  expect(r.shot).toBe(true);
  expect(r.cleared).toBe(true);
  expect(r.ko).toBe(true);
  expect(r.back).toBe(true);
  expect(errors).toEqual([]);
});

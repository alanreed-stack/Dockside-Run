import { test, expect } from '@playwright/test';

// Stunt ramps: ten of them in fixed spots; driving off one fast sends the car flying, the landing pays by
// distance plus a one-time bonus per ramp, and cleared ramps are saved. Slow traffic just rolls over.
test('stunt jumps: launch, land, pay and save', async ({ page }) => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => { localStorage.setItem('dockside-settings', JSON.stringify({ gfx: { preset: 'low' } })); localStorage.removeItem('dockside-stunts'); });
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');

  const r = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, K = w.__docksideStunts, k = w.__docksideKeys, nav = w.__docksideNav;
    const step = (n = 1) => { for (let i = 0; i < n; i++) w.__docksideStep(1 / 60); };
    s.running = false;
    const count = K.kickers.length, ramp = K.kickers[0], c = s.car;
    const top = nav.heightAt(ramp.x + ramp.dx * ramp.up, ramp.y + ramp.dy * ramp.up, 0) - nav.heightAt(ramp.x - ramp.dx * 30, ramp.y - ramp.dy * 30, 0);
    const jump = () => {
      for (const o of s.cars) if (o !== c && Math.hypot(o.x - ramp.x, o.y - ramp.y) < 700) { o.x += 5000; if (o.nav) o.nav = undefined; o.type = o.type === 'traffic' ? 'parked' : o.type; }
      for (const p of s.peds) if (Math.hypot(p.x - ramp.x, p.y - ramp.y) < 700) p.x += 5000;
      const a = Math.atan2(ramp.dy, ramp.dx);
      Object.assign(c, { x: ramp.x - ramp.dx * 90, y: ramp.y - ramp.dy * 90, a, v: 320, vx: Math.cos(a) * 320, vy: Math.sin(a) * 320, layer: 0, jump: undefined, air: 0, hp: 100 });
      s.player.inCar = c; s.player.x = c.x; s.player.y = c.y; s.heat = 0;
      const cash0 = s.cash; let maxAir = 0, flew = false; k.up = 1;
      for (let i = 0; i < 60 * 5; i++) { step(); maxAir = Math.max(maxAir, c.air || 0); if (c.jump) flew = true; if (flew && !c.jump) break; }
      k.up = 0;
      return { maxAir, flew, landed: !c.jump, paid: s.cash - cash0, dist: Math.hypot(c.x - ramp.x, c.y - ramp.y) };
    };
    const first = jump(), second = jump();
    return { count, top, first, second, saved: JSON.parse(localStorage.getItem('dockside-stunts') || '{}'), cleared: [...K.cleared] };
  });
  console.log(JSON.stringify(r));
  expect(r.count).toBe(10);
  expect(r.top).toBeGreaterThan(8);         // traffic rolls up and over the ramp
  expect(r.first.flew).toBe(true);
  expect(r.first.maxAir).toBeGreaterThan(15);
  expect(r.first.landed).toBe(true);
  expect(r.first.dist).toBeGreaterThan(250);
  expect(r.first.paid).toBeGreaterThan(500);  // distance pay plus the new-ramp bonus
  expect(r.second.flew).toBe(true);
  expect(r.second.paid).toBeGreaterThan(0);
  expect(r.second.paid).toBeLessThan(500);    // no bonus the second time
  expect(r.cleared).toEqual([0]);
  expect(r.saved.cleared).toEqual([0]);
  expect(errors).toEqual([]);
});

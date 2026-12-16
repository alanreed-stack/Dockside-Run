import { test, expect } from '@playwright/test';

// How Jo moves on foot: she builds up speed, jogs and then breaks into a sprint, eases to a stop,
// backs up slowly, crouches and aims at a walk, and a wall stops her without her speed building up.
test('Jo on foot: speed builds, sprint, stop, back up, walls', async ({ page }) => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => localStorage.setItem('dockside-settings', JSON.stringify({ gfx: { preset: 'low' } })));
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');

  const r = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, k = w.__docksideKeys, J = w.__docksideJo, solid = w.__docksideSolid;
    const step = (n = 1) => { for (let i = 0; i < n; i++) w.__docksideStep(1 / 60); };
    s.running = false;
    const p = s.player, c = s.car; p.inCar = null; c.type = 'parked';
    // an open stretch of road: find a heading with 400 clear ahead
    const spot = () => {
      for (let a = 0; a < 6.28; a += .2) { let ok = true; for (let d = 0; d < 400 && ok; d += 10) ok = !solid(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, 9); if (ok) return a; }
      return c.a;
    };
    const a = spot(); Object.assign(p, { x: c.x, y: c.y, a }); c.x += 3000;
    k.up = 1; step(6); const early = J.v; step(30); const jog = J.v; step(90); const sprint = J.v; k.up = 0;
    step(8); const slowing = J.v; step(40); const stopped = J.v;
    k.down = 1; step(60); const back = J.v; k.down = 0; step(40);
    s.crouch = true; k.up = 1; step(150); const crouch = J.v; k.up = 0; s.crouch = false; step(40);
    // walk into a wall: speed stays low
    let wall = 0; for (let d = 0; d < 2000; d += 5) if (solid(p.x + Math.cos(p.a) * d, p.y + Math.sin(p.a) * d, 7)) { wall = d; break; }
    k.up = 1; step(60 * 8); const atWall = J.v; k.up = 0;
    return { early, jog, sprint, slowing, stopped, back, crouch, atWall, wall };
  });
  console.log(JSON.stringify(r));
  expect(r.early).toBeGreaterThan(10);
  expect(r.early).toBeLessThan(60);        // not instant
  expect(r.jog).toBeGreaterThan(75);
  expect(r.jog).toBeLessThan(95);          // a jog first
  expect(r.sprint).toBeGreaterThan(115);   // then a sprint
  expect(r.slowing).toBeGreaterThan(5);    // eases to a stop
  expect(r.stopped).toBe(0);
  expect(r.back).toBeLessThan(-30);
  expect(r.back).toBeGreaterThan(-50);
  expect(r.crouch).toBeLessThanOrEqual(50);
  if (r.wall) expect(r.atWall).toBeLessThanOrEqual(25);
  expect(errors).toEqual([]);
});

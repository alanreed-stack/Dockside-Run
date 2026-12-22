import { test, expect } from '@playwright/test';

// GPS: dropping a pin on the phone map draws a road route to it on the minimap, with the miles left; the route
// follows Jo when she moves, and goes away when the pin is cleared or she gets there.
test('the minimap shows a road route to the map pin', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');

  // a pin about 2500 units away
  const start = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, p = s.player;
    s.job = null; s.wp = { x: p.x + 1800, y: p.y - 1700 };
    return { x: p.x, y: p.y };
  });
  await page.waitForFunction(() => (window as any).__docksideGps.pts.length > 2);
  const r = await page.evaluate(() => {
    const w = window as any, g = w.__docksideGps, nav = w.__docksideNav, s = w.__dockside, q = g.pts;
    // every point between the ends is a road node, and neighbours are joined by a road
    const mids = q.slice(1, -1), onNodes = mids.every((m: any) => nav.nodes.some((n: any) => n.x === m.x && n.y === m.y));
    const id = (m: any) => nav.nodes.findIndex((n: any) => n.x === m.x && n.y === m.y);
    let joined = true;
    for (let i = 0; i + 1 < mids.length; i++) { const a = id(mids[i]), b = id(mids[i + 1]); if (!nav.edges.some((e: any) => (e.a === a && e.b === b) || (e.a === b && e.b === a))) joined = false; }
    const last = q[q.length - 1], crow = Math.hypot(s.wp.x - s.player.x, s.wp.y - s.player.y) / 10 / 1609.34;
    return { n: q.length, onNodes, joined, endsAtPin: last.x === s.wp.x && last.y === s.wp.y, miles: g.miles, crow, redone: g.redone };
  });
  expect(r.onNodes).toBe(true);
  expect(r.joined).toBe(true);
  expect(r.endsAtPin).toBe(true);
  expect(r.miles).toBeGreaterThanOrEqual(r.crow * .95);
  expect(r.miles).toBeLessThan(r.crow * 3);

  // moving well off the route makes a new one from where Jo is now
  const moved = await page.evaluate(async (st) => {
    const w = window as any, s = w.__dockside, g = w.__docksideGps, c = s.player.inCar, before = g.redone;
    s.running = false; c.x = st.x + 600; c.y = st.y + 400; s.player.x = c.x; s.player.y = c.y; s.running = true;
    await new Promise(res => setTimeout(res, 1500));
    return { redone: g.redone > before, from: g.pts[0], player: { x: s.player.x, y: s.player.y } };
  }, start);
  expect(moved.redone).toBe(true);
  expect(Math.hypot(moved.from.x - moved.player.x, moved.from.y - moved.player.y)).toBeLessThan(40);

  // clearing the pin clears the route
  await page.evaluate(() => { (window as any).__dockside.wp = null; });
  await page.waitForFunction(() => (window as any).__docksideGps.pts.length === 0);
  expect(errors).toEqual([]);
});

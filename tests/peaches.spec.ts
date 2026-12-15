import { test, expect } from '@playwright/test';

// Golden peaches are spread across the map, stay put between loads, pay out (with a bonus at 10), and stay found.
// The player's spot (car kind/colour, position) is saved when things are calm and Continue puts them back there.
test('golden peaches and the saved spot', async ({ page }) => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('dockside-settings', JSON.stringify({ gfx: { preset: 'low' } })); } });
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');

  const a = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, P = w.__docksidePeaches, step = (n = 1) => { for (let i = 0; i < n; i++) w.__docksideStep(1 / 60); };
    s.running = false;
    const pts = P.peaches.map((p: any) => [Math.round(p.x), Math.round(p.y)]);
    let minGap = 1e9; for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) minGap = Math.min(minGap, Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]));
    const blocked = P.peaches.filter((p: any) => w.__docksideSolid(p.x, p.y, 3)).length;
    s.running = true;
    const cash0 = s.cash, p = s.player;
    // drive over the first 10 peaches
    for (let i = 0; i < 10; i++) { const q = P.peaches[i]; p.x = q.x; p.y = q.y; if (p.inCar) { p.inCar.x = q.x; p.inCar.y = q.y; } step(); }
    const after = { found: P.found.size, earned: s.cash - cash0 };
    // park the car somewhere else, as a red van, and let the autosave run
    const q = P.peaches[20]; p.inCar.x = q.x + 200; p.inCar.y = q.y; p.inCar.kind = 'van'; p.inCar.color = '#c0392b'; p.inCar.a = 1.2; step(60 * 9);
    return { pts, minGap, blocked, after, spot: JSON.parse(localStorage.getItem('dockside-spot') || 'null'), at: [Math.round(p.x), Math.round(p.y)] };
  });
  expect(a.pts.length).toBe(30);
  expect(a.minGap).toBeGreaterThan(250);
  expect(a.blocked).toBe(0);
  expect(a.after).toEqual({ found: 10, earned: 10 * 250 + 1000 });
  expect(a.spot?.car).toEqual({ kind: 'van', color: '#c0392b' });

  // reload: same peach spots, 10 still found, and Continue puts Jo back in the red van
  await page.reload();
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');
  const b = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, P = w.__docksidePeaches;
    return { pts: P.peaches.map((p: any) => [Math.round(p.x), Math.round(p.y)]), found: P.found.size, car: s.player.inCar && { kind: s.player.inCar.kind, color: s.player.inCar.color }, at: [Math.round(s.player.x), Math.round(s.player.y)] };
  });
  expect(b.pts).toEqual(a.pts);
  expect(b.found).toBe(10);
  expect(b.car).toEqual({ kind: 'van', color: '#c0392b' });
  expect(Math.hypot(b.at[0] - a.at[0], b.at[1] - a.at[1])).toBeLessThan(2);
  expect(errors).toEqual([]);
});

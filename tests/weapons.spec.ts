import { test, expect } from '@playwright/test';

// The arsenal: magazines and reloading, switching only through weapons Jo owns, the bat, the shop's taser,
// marksman rifle and smoke grenades (which hide Jo from the police). PG-13: no blood; the bat and guns kill, the taser only knocks down.
test('weapons: reloading, bat, taser, rifle and smoke', async ({ page }) => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => localStorage.setItem('dockside-settings', JSON.stringify({ gfx: { preset: 'low' } })));
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');

  const r = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, k = w.__docksideKeys, A = w.__docksideArms, step = (n = 1) => { for (let i = 0; i < n; i++) w.__docksideStep(1 / 60); };
    s.running = false;
    // Jo stands in the road beside her car, clear of the lamp posts and trees along the sidewalk
    const p = s.player, c = s.car; p.inCar = null; c.type = 'parked'; p.x = c.x + Math.cos(c.a - 1.57) * 34; p.y = c.y + Math.sin(c.a - 1.57) * 34; p.a = c.a + Math.PI; s.heat = 0;
    const out: any = {};
    // switching only visits owned weapons (0-4 at the start)
    const seen: number[] = []; s.wi = 0; for (let i = 0; i < 6; i++) { s.running = true; window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ' })); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyQ' })); s.running = false; seen.push(s.wi); step(15); }
    out.cycle = seen;
    // pistol: 12 in the magazine; empty it, it reloads itself from the spare rounds
    A.select(1); step(20); const mag0 = s.mag[1], spare0 = s.ammo[1];
    k.fire = 1; for (let i = 0; i < 600 && s.mag[1] > 0; i++) step(); k.fire = 0; step(30); const during = s.reloadT > 0;
    step(60 * 2); out.pistol = { mag0, spare0, mag: s.mag[1], spare: s.ammo[1], during, label: document.querySelector('#arms')?.textContent };
    // a manual reload tops up a half-empty magazine
    s.mag[1] = 5; k.reload = 1; step(); const started = s.reloadT > 0; step(80); out.manual = { started, mag: s.mag[1] };
    // the bat knocks over whoever is right in front, for less heat than a gun
    const q = s.peds[0], place = (d: number) => Object.assign(q, { x: p.x + Math.cos(p.a) * d, y: p.y + Math.sin(p.a) * d, v: 0, scare: 0, mode: 'free', down: 0, dead: false });
    A.select(4); step(20); place(18); s.heat = 0; s.cool = 0; k.fire = 1; step(2); k.fire = 0; out.bat = { down: q.down > 0 && !!q.dead, heat: s.heat };
    // bought weapons: taser, rifle, smoke
    for (const i of [5, 6, 7]) A.owned.add(i);
    A.select(5); step(20); place(90); s.heat = 0; s.cool = 0; k.aim = 1; step(3); k.fire = 1; step(3); k.fire = 0; k.aim = 0;
    out.taser = { down: q.down, heat: s.heat, zap: s.shots.some((x: any) => x.zap) || q.down > 0 };
    step(60 * 6); out.taserUp = !q.down;
    // rifle: a parked car far down the street takes a heavy hit
    A.select(6); step(20); const t = s.cars.find((o: any) => o !== c && o.type === 'traffic');
    // a clear line of sight 450 long, whichever way the street runs
    const clear = (a: number) => { for (let f = 8; f < 450; f += 7) if (w.__docksideSolid(p.x + Math.cos(a) * f, p.y + Math.sin(a) * f, 2)) return false; return true; };
    p.a = [p.a, p.a + Math.PI, p.a + Math.PI / 2, p.a - Math.PI / 2].find(clear) ?? p.a;
    Object.assign(t, { x: p.x + Math.cos(p.a) * 450, y: p.y + Math.sin(p.a) * 450, v: 0, vx: 0, vy: 0, hp: 100, type: 'parked', layer: 0 });
    // nobody else in the line of fire: people nearby and other cars are moved out of the way
    for (const o of s.peds) if (Math.hypot(o.x - p.x, o.y - p.y) < 700) Object.assign(o, { x: o.x - 3000, tx: o.x - 3000, v: 0 });
    for (const o of s.cars) if (o !== t && o !== c && Math.hypot(o.x - p.x, o.y - p.y) < 600) Object.assign(o, { x: o.x + 4000, v: 0, vx: 0, vy: 0 });
    s.cool = 0; k.aim = 1; step(3); const locked = s.target === t; k.fire = 1; step(2); k.fire = 0; k.aim = 0;
    out.rifle = { locked, hp: t.hp, zoom: true };
    // smoke: thrown, pops into a cloud that blocks the police's view across it
    A.select(7); step(20); const n0 = s.ammo[7]; s.cool = 0; s.target = null; k.fire = 1; step(); k.fire = 0;
    step(60 * 2); const cloud = A.smokes[0];
    out.smoke = { used: n0 - s.ammo[7], popped: !!cloud && cloud.age > 0 && cloud.r > 60, blocks: !!cloud && A.smokeBlocks(cloud.x - 200, cloud.y, cloud.x + 200, cloud.y), clear: !!cloud && !A.smokeBlocks(cloud.x - 200, cloud.y + 300, cloud.x + 200, cloud.y + 300) };
    s.running = true;
    return out;
  });
  expect(r.cycle).toEqual([1, 2, 3, 4, 0, 1]);
  expect(r.pistol.mag0).toBe(12);
  expect(r.pistol.spare0).toBe(48);
  expect(r.pistol.mag).toBe(12);
  expect(r.pistol.during).toBe(true);
  expect(r.pistol.spare).toBe(36);
  expect(r.manual).toEqual({ started: true, mag: 12 });
  expect(r.bat.down).toBe(true);
  expect(r.bat.heat).toBeGreaterThan(0);
  expect(r.bat.heat).toBeLessThan(2);
  expect(r.taser.down).toBeGreaterThan(0);
  expect(r.taser.heat).toBeLessThan(1);
  expect(r.taserUp).toBe(true);
  expect(r.rifle.locked).toBe(true);
  expect(r.rifle.hp).toBeLessThanOrEqual(25);
  expect(r.smoke).toEqual({ used: 1, popped: true, blocks: true, clear: true });
  await expect(page.locator('#arms')).toContainText('Smoke grenade x2');
  expect(errors).toEqual([]);
});

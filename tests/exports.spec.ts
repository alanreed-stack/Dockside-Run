import { test, expect } from '@playwright/test';

// Mari's export list: a car of a wanted kind, stopped in the yard's box, is taken and paid for by its
// condition; wrong kinds, hot cars and Jo's own car are turned away; the full list pays a bonus and a new
// list comes in; progress is saved.
test('export list: deliver wanted cars to the yard', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');

  const r = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, X = w.__docksideExports, st = X.state, yard = X.yard();
    s.running = false; s.peds.length = 0; s.cops.length = 0; s.heat = 0; s.mission = null; s.job = null; s.wp = null;
    const own = s.player.inCar, ownWanted = X.wantFor(own);
    const kinds = ['sedan', 'suv', 'pickup', 'van', 'boxtruck', 'sports', 'cop'];
    // a fresh car of a kind, Jo at the wheel, stopped in the yard's box
    const drive = (kind: string, hp = 100) => {
      const c = { ...own, own: false, kind, hp, type: 'player', v: 0, vx: 0, vy: 0, x: yard.x, y: yard.y, nav: undefined };
      s.cars.push(c); s.player.inCar = c; s.player.x = c.x; s.player.y = c.y; s.player.layer = 0; return c;
    };
    const wait = (sec: number) => { for (let i = 0; i < sec * 30; i++) w.__docksideStep(1 / 30); };
    s.running = true;
    const list0 = st.list.map((x: any) => x.kind), out: any = { ownWanted: !!ownWanted, list0 };

    // a kind nobody wants is turned away
    const unwanted = kinds.find(k => !list0.includes(k))!;
    let c = drive(unwanted); wait(2.2); out.wrong = { taken: !s.cars.includes(c) ? 'gone' : 'kept', inCar: !!s.player.inCar };

    // a hot car is turned away until the heat is gone
    c = drive(list0[0]); s.heat = 1; wait(2.2); out.hot = s.cars.includes(c) && !st.list[0].done;
    s.heat = 0;
    // stop in the box: not before 1.5 s, then taken and paid in full
    const cash0 = s.cash; wait(1); const early = st.list[0].done; wait(.8);
    out.first = { early, done: st.list[0].done, paid: s.cash - cash0, gone: !s.cars.includes(c), onFoot: !s.player.inCar };

    // a beat-up one pays less
    const cash1 = s.cash; c = drive(list0[1], 50); wait(1.8);
    out.second = { done: st.list[1].done, paid: s.cash - cash1 };

    // the last one finishes the list: bonus, and a new list
    const cash2 = s.cash; c = drive(list0[2]); wait(1.8);
    out.third = { paid: s.cash - cash2, newList: st.list.every((x: any) => !x.done), lists: st.lists, sent: st.sent };
    out.saved = JSON.parse(localStorage.getItem('dockside-exports') || '{}');
    return out;
  });
  const PAY: Record<string, number> = { sedan: 600, suv: 800, pickup: 800, van: 900, boxtruck: 1200, sports: 1400, cop: 2500 };
  expect(r.ownWanted).toBe(false);
  expect(r.wrong).toEqual({ taken: 'kept', inCar: true });
  expect(r.hot).toBe(true);
  expect(r.first).toEqual({ early: false, done: true, paid: PAY[r.list0[0]], gone: true, onFoot: true });
  expect(r.second).toEqual({ done: true, paid: Math.round(PAY[r.list0[1]] * .7 / 10) * 10 });
  expect(r.third.paid).toBe(PAY[r.list0[2]] + 1000);
  expect(r.third.newList).toBe(true);
  expect(r.third.lists).toBe(1);
  expect(r.third.sent).toBe(3);
  expect(r.saved.sent).toBe(3);

  // after a reload the count and the new list are still there
  await page.reload();
  await page.waitForFunction(() => (window as any).__dockside?.player);
  const back = await page.evaluate(() => (window as any).__docksideExports.state);
  expect(back.sent).toBe(3);
  expect(back.list.map((x: any) => x.kind)).toEqual(r.saved.list.map((x: any) => x.kind));
  expect(errors).toEqual([]);
});

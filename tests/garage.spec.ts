import { test, expect } from '@playwright/test';

// After the story: the Big Clutch shop sells upgrades (saved with the cash), and Mari's contracts can be
// played over and over. Each contract step is satisfied the way a player would, like the Act 3 test.
test('shop upgrades are saved, and contracts can be finished again and again', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('dockside-story', JSON.stringify({ story: 25, debt: 0 }));
      localStorage.setItem('dockside-garage', JSON.stringify({ cash: 10000, up: {}, contracts: 0 }));
      sessionStorage.setItem('seeded', '1');
    }
  });
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');

  // the shop: at the garage, B opens it and the engine tune can be bought
  const shop = await page.evaluate(() => {
    const w = window as any, s = w.__dockside; s.running = false;
    const p = s.player, o = s.offers.find((o: any) => o.kind === 'contract');
    const g = s.offers.find((o: any) => o.kind === 'story');
    p.inCar.x = 1695; p.inCar.y = 5505; p.x = 1695; p.y = 5505;
    s.running = true; dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyB' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyB' }));
    const open = document.getElementById('shop')!.style.display === 'block';
    const cash0 = s.cash; (document.querySelector('#shop .row button.on') as HTMLButtonElement).click();
    return { open, contractOffer: !!o, storyOffer: !!g, spent: cash0 - s.cash };
  });
  expect(shop.open).toBe(true);
  expect(shop.contractOffer).toBe(true);
  expect(shop.storyOffer).toBe(false);
  expect(shop.spent).toBe(1500);

  // reload: cash and the engine level come back
  await page.reload();
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('dockside-garage') || '{}'));
  expect(saved.up.engine).toBe(1);
  expect(await page.evaluate(() => (window as any).__dockside.cash)).toBe(8500);

  const r = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, step = (n = 1) => { for (let i = 0; i < n; i++) w.__docksideStep(1 / 60); };
    s.running = false;
    const p = s.player, put = (x: number, y: number) => { p.x = x; p.y = y; if (p.inCar) { p.inCar.x = x; p.inCar.y = y; p.inCar.v = 0; p.inCar.vx = p.inCar.vy = 0; } };
    const board = (c: any) => { p.inCar = c; c.type = 'player'; s.car = c; c.layer = 0; };
    const titles: string[] = [], log: string[] = []; const cash0 = s.cash;
    for (let n = 0; n < 6; n++) {
      const o = s.offers.find((o: any) => o.kind === 'contract'); if (!o) { log.push('no offer'); break; }
      if (!p.inCar) board(s.car);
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
        if (m.steps[m.i] === st && s.mission === m) log.push(`stuck: ${m.title}: ${st.text} (${m.warn || ''})`);
      }
      step(400); // walk off the toasts and dialogue; the next offer comes back
    }
    s.running = true;
    return { titles, log, earned: s.cash - cash0, saved: JSON.parse(localStorage.getItem('dockside-garage') || '{}').contracts };
  });
  expect(r.log).toEqual([]);
  expect(r.titles.length).toBe(6);
  expect(r.titles.every(t => t.startsWith('Contract: '))).toBe(true);
  expect(r.earned).toBeGreaterThan(6 * 1500);
  expect(r.saved).toBe(6);
  expect(errors).toEqual([]);
});

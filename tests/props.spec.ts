import { test, expect } from '@playwright/test';

// Businesses: six shops for sale; E at the board buys one if Jo can pay and isn't wanted, it pays out every
// two minutes of play, and what she owns is saved.
test('businesses: buy, refuse, payout, saved', async ({ page }) => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => { localStorage.setItem('dockside-settings', JSON.stringify({ gfx: { preset: 'low' } })); if (!sessionStorage.getItem('again')) localStorage.removeItem('dockside-props'); });
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');

  const r = await page.evaluate(() => {
    const w = window as any, s = w.__dockside, P = w.__docksideProps, step = (n = 1) => { for (let i = 0; i < n; i++) w.__docksideStep(1 / 60); };
    s.running = false;
    const pl = s.player, p = P.props[0]; pl.inCar = null; s.car.type = 'parked'; pl.x = p.x; pl.y = p.y; pl.layer = 0;
    s.cash = 100; const poor = P.useProperty() && !P.owned.has(0);
    s.cash = 50000; s.heat = 2; const hot = P.useProperty() && !P.owned.has(0); s.heat = 0; s.seen = null;
    const cash0 = s.cash; P.useProperty(); const bought = P.owned.has(0), paid = cash0 - s.cash;
    // a payout after two minutes
    s.cops.length = 0; const c1 = s.cash; P.state.t = 119; step(90); const payout = s.cash - c1;
    return { count: P.props.length, names: P.props.map((q: any) => q.name), poor, hot, bought, paid, price: p.price, cut: p.cut, payout, saved: JSON.parse(localStorage.getItem('dockside-props') || '{}') };
  });
  console.log(JSON.stringify(r));
  expect(r.count).toBe(6);
  expect(r.poor).toBe(true);
  expect(r.hot).toBe(true);
  expect(r.bought).toBe(true);
  expect(r.paid).toBe(r.price);
  expect(r.payout).toBeGreaterThanOrEqual(r.cut);
  expect(r.saved.owned).toEqual([0]);
  // still owned after a reload
  await page.evaluate(() => sessionStorage.setItem('again', '1'));
  await page.reload();
  await page.waitForFunction(() => (window as any).__docksideProps?.props.length);
  expect(await page.evaluate(() => [...(window as any).__docksideProps.owned])).toEqual([0]);
  expect(errors).toEqual([]);
});

import { test, expect } from '@playwright/test';

// Plays story chapter 1 by moving the player's car onto each goal in turn (game time is stepped by hand,
// since software WebGL is slow), and checks that the debt goes down and a side job can be taken after.
test('story chapter 1 and every kind of side job can be finished', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => localStorage.removeItem('dockside-story'));
  await page.goto('/?test');
  await page.waitForFunction(() => (window as any).__dockside?.player);
  await page.click('#go');

  const result = await page.evaluate(() => {
    const w = window as any, s = w.__dockside; s.running = false;
    const go = (p: { x: number; y: number }) => { for (const o of [s.car, s.player]) { o.x = p.x; o.y = p.y; } s.car.v = 0; w.__docksideStep(1 / 60); };
    const story = s.offers.find((o: any) => o.kind === 'story');
    go(story);
    const started = s.mission?.title;
    for (let n = 0; s.mission && n < 10; n++) go(s.mission.goals[s.mission.i]);
    const afterStory = { story: s.story, debt: s.debt };
    const courier = s.offers.find((o: any) => o.kind === 'courier'), cash = s.cash;
    go(courier); const kind = s.mission?.kind;
    for (let n = 0; s.mission && n < 10; n++) go(s.mission.goals[s.mission.i]);
    // the other side jobs: fare, race and repo (for the repo, the player takes the marked car first)
    const done: string[] = [];
    for (const k of ['fare', 'race', 'repo']) {
      const o = s.offers.find((o: any) => o.kind === k); go(o);
      if (s.mission?.car) { s.player.inCar = s.car = s.mission.car; s.car.type = 'player'; w.__docksideStep(1 / 60); }
      for (let n = 0; s.mission && n < 400; n++) go(s.mission.goals[s.mission.i]); // a race counts down 3 s first
      if (!s.mission) done.push(k);
    }
    s.running = true;
    return { started, ...afterStory, kind, earned: s.cash - cash, done };
  });
  expect(result.started).toBe('Wheels Up');
  expect(result.story).toBe(1);
  expect(result.debt).toBe(4200);
  expect(result.kind).toBe('courier');
  expect(result.earned).toBeGreaterThan(0);
  expect(result.done).toEqual(['fare', 'race', 'repo']);
  await expect(page.locator('#debt')).toHaveText('Owe Big Clutch: $4200');
  expect(errors, errors.join('\n')).toEqual([]);
});

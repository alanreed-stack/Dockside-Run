// Screenshots of the time trials: a start flag, and a run with the clock, the checkpoint ring and the ghost
// car of a saved best run out ahead. npm run build first.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
const out = process.argv[2] || 'shots';
const server = spawn('npx', ['vite', 'preview', '--port', '4176', '--strictPort'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 7000));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript(() => localStorage.setItem('dockside-settings', JSON.stringify({ gfx: { preset: 'high' }, time: 'noon' })));
  await page.goto('http://localhost:4176/?test');
  await page.waitForFunction(() => window.__dockside?.player);
  await page.evaluate(() => document.getElementById('go').click());
  await page.waitForTimeout(2000);
  const K = 1;
  // the flag
  await page.evaluate(K => {
    const w = window, s = w.__dockside, co = w.__docksideTrials.courses[K], c = s.player.inCar; s.running = false;
    c.x = co.start.x - Math.cos(co.a) * 160; c.y = co.start.y - Math.sin(co.a) * 160; c.a = co.a; s.player.x = c.x; s.player.y = c.y;
    s.running = true;
  }, K);
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `${out}/trial-flag.jpg`, quality: 82 });
  // a quick best run to make a ghost, then a new run with the ghost out in front
  await page.evaluate(K => {
    const w = window, s = w.__dockside, T = w.__docksideTrials, co = T.courses[K], c = s.player.inCar;
    s.running = false; s.cars = s.cars.filter(o => o === c); s.peds.length = 0; s.cops.length = 0; s.heat = 0;
    const put = (x, y, a) => { c.x = x; c.y = y; if (a !== undefined) c.a = a; c.v = c.vx = c.vy = 0; s.player.x = x; s.player.y = y; };
    s.running = true; put(co.start.x, co.start.y); w.__docksideStep(1 / 30);
    for (let i = 0; i < 100 && T.trial.count > 0; i++) w.__docksideStep(1 / 30);
    let from = co.start;
    for (const g of co.checks) { const a = Math.atan2(g.y - from.y, g.x - from.x); for (let f = 1; f <= 14; f++) { put(from.x + (g.x - from.x) * f / 14, from.y + (g.y - from.y) * f / 14, a); w.__docksideStep(.1); } from = g; }
    put(co.start.x + 400, co.start.y + 400); w.__docksideStep(1 / 30); put(co.start.x, co.start.y); w.__docksideStep(1 / 30);
    for (let i = 0; i < 100 && T.trial.count > 0; i++) w.__docksideStep(1 / 30);
    w.__docksideStep(.6); s.running = false;
  }, K);
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `${out}/trial-ghost.jpg`, quality: 82 });
} finally { await browser.close(); server.kill(); }

// Screenshots of a stunt ramp from the road and a car in mid-air off it. npm run build first.
// node scripts/stunt-shots.mjs [outDir] [rampIndex]
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
const out = process.argv[2] || 'shots', idx = +(process.argv[3] || 0);
const server = spawn('npx', ['vite', 'preview', '--port', '4176', '--strictPort'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 7000));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript(() => localStorage.setItem('dockside-settings', JSON.stringify({ gfx: { preset: 'high' } })));
  await page.goto('http://localhost:4176/?test');
  await page.waitForFunction(() => window.__dockside?.player);
  await page.evaluate(() => document.getElementById('go').click());
  await page.evaluate(i => {
    const w = window, s = w.__dockside, k = w.__docksideStunts.kickers[i], c = s.car, a = Math.atan2(k.dy, k.dx);
    s.running = false;
    for (const o of s.cars) if (o !== c && Math.hypot(o.x - k.x, o.y - k.y) < 300) o.x += 5000;
    Object.assign(c, { x: k.x - k.dx * 150, y: k.y - k.dy * 150, a, v: 0, vx: 0, vy: 0 }); s.player.x = c.x; s.player.y = c.y;
  }, idx);
  await page.waitForTimeout(6000);
  await page.screenshot({ path: `${out}/stunt-ramp.jpg`, quality: 82 });
  await page.evaluate(i => {
    const w = window, s = w.__dockside, k = w.__docksideStunts.kickers[i], c = s.car, a = Math.atan2(k.dy, k.dx);
    Object.assign(c, { x: k.x - k.dx * 90, y: k.y - k.dy * 90, a, v: 300, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300 });
    w.__docksideKeys.up = 1; let up = false;
    for (let n = 0; n < 400; n++) { w.__docksideStep(1 / 60); s.player.x = c.x; s.player.y = c.y; if (c.jump && c.jump.vh < 15) { up = true; break; } }
    w.__docksideKeys.up = 0;
  }, idx);
  await page.waitForTimeout(5000);
  if (process.env.DEBUG) console.log(await page.evaluate(() => { const c = window.__dockside.car; return JSON.stringify({ air: c.air, jump: c.jump, inCar: window.__dockside.player.inCar === c }); }));
  await page.screenshot({ path: `${out}/stunt-air.jpg`, quality: 82 });
} finally { await browser.close(); server.kill(); }

// Screenshot of a bag thief running from Jo with the blue marker over him. npm run build first.
// node scripts/encounter-shots.mjs [outDir]
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
const out = process.argv[2] || 'shots';
const server = spawn('npx', ['vite', 'preview', '--port', '4176', '--strictPort'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 7000));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript(() => localStorage.setItem('dockside-settings', JSON.stringify({ gfx: { preset: 'high' } })));
  await page.goto('http://localhost:4176/?test');
  await page.waitForFunction(() => window.__dockside?.player);
  await page.evaluate(() => document.getElementById('go').click());
  await page.evaluate(() => {
    const w = window, s = w.__dockside, pl = s.player; s.running = false;
    pl.inCar = null; s.car.type = 'parked'; pl.x += 30; pl.layer = 0;
    w.__docksideEnc.startEncounter('thief'); const p = w.__docksideEnc.enc.cur.p;
    for (let i = 0; i < 30; i++) w.__docksideStep(1 / 60);
    pl.x = p.x - Math.cos(p.a) * 70; pl.y = p.y - Math.sin(p.a) * 70; pl.a = p.a;
    for (let i = 0; i < 10; i++) w.__docksideStep(1 / 60);
  });
  await page.waitForTimeout(5000);
  await page.screenshot({ path: `${out}/bag-thief.jpg`, quality: 82 });
} finally { await browser.close(); server.kill(); }

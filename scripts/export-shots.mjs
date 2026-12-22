// Screenshot of the Dockside Exports yard with a car rolling into the box. npm run build first.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
const out = process.argv[2] || 'shots';
const server = spawn('npx', ['vite', 'preview', '--port', '4176', '--strictPort'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 7000));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript(() => localStorage.setItem('dockside-settings', JSON.stringify({ gfx: { preset: 'high' }, time: 'evening' })));
  await page.goto('http://localhost:4176/?test');
  await page.waitForFunction(() => window.__dockside?.player);
  await page.evaluate(() => document.getElementById('go').click());
  await page.waitForTimeout(2000);
  await page.evaluate(() => {
    const w = window, s = w.__dockside, y = w.__docksideExports.yard(), c = s.player.inCar, h = w.__docksideNav.heightAt(y.x, y.y, 0);
    s.running = false; c.x = y.x - 70; c.y = y.y + 10; c.a = 0; s.player.x = c.x; s.player.y = c.y;
    w.__docksideCam = [y.x - 150, h + 110, y.y + 150, y.x, h, y.y];
  });
  await page.waitForTimeout(5000);
  await page.screenshot({ path: `${out}/export-yard.jpg`, quality: 82 });
} finally { await browser.close(); server.kill(); }

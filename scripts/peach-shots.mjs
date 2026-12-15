// Screenshots of golden peaches. npm run build, then node scripts/peach-shots.mjs [outdir]
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] || 'shots'; mkdirSync(out, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4179', '--strictPort'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', e => console.log('error:', e.message));
  await page.addInitScript(() => localStorage.setItem('dockside-settings', JSON.stringify({ time: 'evening', weather: 'clear', gfx: { preset: 'high' } })));
  await page.goto('http://localhost:4179/?test');
  await page.waitForFunction(() => window.__dockside?.player);
  await page.click('#go'); await page.waitForTimeout(2000);
  for (const i of (process.env.PEACHES || '0,5').split(',').map(Number)) {
    await page.evaluate(i => {
      const w = window, s = w.__dockside, p = s.player, q = w.__docksidePeaches.peaches[i];
      // stand Jo a few steps away so the peach isn't picked up, and look at it over her shoulder
      p.inCar = null; p.x = q.x + 40; p.y = q.y + 40; p.layer = 0;
      const h = w.__docksideNav.heightAt(q.x, q.y, 0); w.__docksideCam = [q.x + 70, h + 32, q.y + 70, q.x, h + 9, q.y];
    }, i);
    await page.waitForTimeout(2500); await page.screenshot({ path: `${out}/peach-${i}.jpg`, quality: 85 });
  }
} finally { await browser.close(); server.kill(); }

// Screenshots of the streets and cars: chase view, a close side view of the player's car, a parked
// traffic car, and a look down an avenue. npm run build, then node scripts/road-shots.mjs [outdir]
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] || 'shots'; mkdirSync(out, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4176', '--strictPort'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 4000));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', e => console.log('error:', e.message));
  await page.addInitScript(() => localStorage.setItem('dockside-settings', JSON.stringify({ time: 'noon', weather: 'clear', gfx: { preset: 'high' } })));
  await page.goto('http://localhost:4176/?test');
  await page.waitForFunction(() => window.__dockside?.player);
  await page.evaluate(() => document.getElementById('go').click());
  await page.waitForTimeout(6000);
  const shot = async (name, cam) => {
    await page.evaluate(c => { window.__docksideCam = c; }, cam);
    await page.waitForTimeout(1500); await page.screenshot({ path: `${out}/${name}.jpg`, quality: 82 });
  };
  const c = await page.evaluate(() => { const s = window.__dockside; s.running = false; return { x: s.car.x, y: s.car.y, a: s.car.a }; });
  const fx = Math.cos(c.a), fy = Math.sin(c.a), sx = -fy, sy = fx;
  await shot('chase', [c.x - fx * 95, 34, c.y - fy * 95, c.x + fx * 40, 8, c.y + fy * 40]);
  await shot('side', [c.x + sx * 62 + fx * 18, 12, c.y + sy * 62 + fy * 18, c.x, 7, c.y]);
  await shot('front', [c.x + fx * 60 + sx * 30, 14, c.y + fy * 60 + sy * 30, c.x, 7, c.y]);
  await shot('street', [c.x - fx * 30, 60, c.y - fy * 30, c.x + fx * 400, 0, c.y + fy * 400]);
  await shot('top', [c.x, 420, c.y + 1, c.x, 0, c.y]);
} finally { await browser.close(); server.kill(); }

// Screenshots of the crew locker room: outside, Jo inside with the walls cut down, and the wardrobe open.
// npm run build, then node scripts/locker-shots.mjs [outdir]
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] || 'shots'; mkdirSync(out, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4176', '--strictPort'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 6000));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', e => console.log('error:', e.message));
  await page.addInitScript(() => localStorage.setItem('dockside-settings', JSON.stringify({ time: 'noon', weather: 'clear', gfx: { preset: 'high' } })));
  await page.goto('http://localhost:4176/?test');
  await page.waitForFunction(() => window.__dockside?.player);
  await page.evaluate(() => document.getElementById('go').click());
  await page.waitForTimeout(5000);
  const room = await page.evaluate(() => window.__docksideLocker.room);
  const mid = room.x0 + room.w / 2;
  // outside: Jo at the door
  await page.evaluate(r => { const p = window.__dockside.player; p.inCar = null; p.x = r.x0 + r.w / 2; p.y = r.y0 - 14; p.a = Math.PI / 2; window.__docksideCam = [r.x0 + r.w / 2 - 60, r.g + 40, r.y0 - 110, r.x0 + r.w / 2, r.g + 14, r.y0 + 10]; }, room);
  await page.waitForTimeout(2500); await page.screenshot({ path: `${out}/locker-outside.jpg`, quality: 82 });
  // inside, with the normal camera behind Jo
  await page.evaluate(r => { const p = window.__dockside.player; p.x = r.spot.x - 10; p.y = r.spot.y - 14; p.a = Math.PI / 2; window.__docksideCam = null; }, room);
  await page.waitForTimeout(3000); await page.screenshot({ path: `${out}/locker-inside.jpg`, quality: 82 });
  await page.evaluate(r => { window.__docksideCam = [r.x0 + 12, r.g + 70, r.y0 + 8, r.x0 + r.w / 2, r.g, r.y0 + r.d * .6]; }, room);
  await page.waitForTimeout(2000); await page.screenshot({ path: `${out}/locker-overview.jpg`, quality: 82 });
  // the wardrobe, after a change
  await page.evaluate(r => {
    const s = window.__dockside, p = s.player; s.running = true; p.x = r.spot.x; p.y = r.spot.y; p.a = -Math.PI / 2;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' })); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' }));
    const L = window.__docksideLocker; L.change('shirt', 2); L.change('shorts', 1); L.change('style', 1); L.change('hair', 4);
    window.__docksideCam = null; // the wardrobe's own camera, facing Jo
  }, room);
  await page.waitForTimeout(2500); await page.screenshot({ path: `${out}/locker-wardrobe.jpg`, quality: 82 });
} finally { await browser.close(); server.kill(); }

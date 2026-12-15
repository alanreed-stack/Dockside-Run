// Screenshots of car life: a traffic car signalling a turn, and the player's car reversing with exhaust.
// npm run build, then node scripts/car-shots.mjs [outdir]
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] || 'shots'; mkdirSync(out, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4176', '--strictPort'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', e => console.log('error:', e.message));
  await page.addInitScript(() => localStorage.setItem('dockside-settings', JSON.stringify({ time: 'evening', weather: 'clear', gfx: { preset: 'high' } })));
  await page.goto('http://localhost:4176/?test');
  await page.waitForFunction(() => window.__dockside?.player);
  await page.evaluate(() => document.getElementById('go').click());
  await page.waitForTimeout(5000);
  // let traffic run until one car near the player blinks
  const found = await page.evaluate(async () => {
    const s = window.__dockside;
    for (let i = 0; i < 400; i++) {
      for (let k = 0; k < 3; k++) window.__docksideStep(1 / 30);
      const c = s.cars.find(c => c.type === 'traffic' && c.sig && Math.hypot(c.x - s.player.x, c.y - s.player.y) < 900);
      if (c) { s.running = false; const b = c.a + Math.PI; window.__docksideCam = [c.x + Math.cos(b) * 55 + Math.cos(c.a + 1.57) * 22 * c.sig, 26, c.y + Math.sin(b) * 55 + Math.sin(c.a + 1.57) * 22 * c.sig, c.x, 8, c.y]; s.player.x = c.x; s.player.y = c.y; return { sig: c.sig, lc: c.lc || 0 }; }
    }
    return null;
  });
  console.log('signal car', found);
  for (let i = 0; i < 6; i++) { await page.waitForTimeout(170); await page.screenshot({ path: `${out}/signal-${i}.jpg`, quality: 80 }); }
  // the player's car reversing (white lamps) and revving (exhaust)
  await page.evaluate(() => {
    const s = window.__dockside, c = s.car; s.running = true; window.__docksideCam = null;
    const b = c.a; window.__docksideCam = [c.x - Math.cos(b) * 60 + Math.cos(b + 1.57) * 25, 20, c.y - Math.sin(b) * 60 + Math.sin(b + 1.57) * 25, c.x, 6, c.y];
    window.__docksideKeys.down = true;
  });
  await page.waitForTimeout(1200); await page.screenshot({ path: `${out}/reverse.jpg`, quality: 80 });
} finally { await browser.close(); server.kill(); }

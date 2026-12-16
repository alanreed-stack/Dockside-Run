// Screenshot of a Fresh Coat bay with Jo's car pulling in. npm run build first. node scripts/bodyshop-shots.mjs [outDir] [shop]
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
    const w = window, s = w.__dockside, b = w.__docksideShops.shops[i], c = s.car, a = Math.atan2(b.dy, b.dx);
    s.running = false;
    for (const o of s.cars) if (o !== c && Math.hypot(o.x - b.x, o.y - b.y) < 300) o.x += 4000;
    Object.assign(c, { x: b.x - b.dx * 70 - b.dy * b.half / 2, y: b.y - b.dy * 70 + b.dx * b.half / 2, a, v: 0 }); s.player.x = c.x; s.player.y = c.y;
    w.__docksideShops.state.puff = 1.0; w.__docksideShops.state.at = i;
  }, idx);
  await page.waitForTimeout(6000);
  await page.screenshot({ path: `${out}/fresh-coat.jpg`, quality: 82 });
} finally { await browser.close(); server.kill(); }

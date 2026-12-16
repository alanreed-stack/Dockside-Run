// Screenshot of Jo at a FOR SALE board. npm run build first. node scripts/props-shots.mjs [outDir] [index]
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
const out = process.argv[2] || 'shots', idx = +(process.argv[3] || 0);
const server = spawn('npx', ['vite', 'preview', '--port', '4176', '--strictPort'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 7000));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript(() => { localStorage.setItem('dockside-settings', JSON.stringify({ gfx: { preset: 'high' } })); localStorage.removeItem('dockside-props'); });
  await page.goto('http://localhost:4176/?test');
  await page.waitForFunction(() => window.__dockside?.player);
  await page.evaluate(() => document.getElementById('go').click());
  await page.evaluate(i => {
    const w = window, s = w.__dockside, p = w.__docksideProps.props[i], pl = s.player;
    s.running = false; pl.inCar = null; s.car.type = 'parked'; s.car.x += 3000;
    pl.x = p.x + Math.cos(p.a) * 45 + Math.cos(p.a + 1.57) * 12; pl.y = p.y + Math.sin(p.a) * 45 + Math.sin(p.a + 1.57) * 12; pl.a = p.a + Math.PI - .25; pl.layer = 0;
  }, idx);
  await page.waitForTimeout(6000);
  await page.screenshot({ path: `${out}/for-sale.jpg`, quality: 82 });
} finally { await browser.close(); server.kill(); }

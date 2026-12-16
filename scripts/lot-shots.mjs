// Screenshot of Jo's three parking spots by Big Clutch with cars kept on them. npm run build first.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
const out = process.argv[2] || 'shots';
const server = spawn('npx', ['vite', 'preview', '--port', '4176', '--strictPort'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 7000));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript(() => { localStorage.setItem('dockside-settings', JSON.stringify({ gfx: { preset: 'high' } })); localStorage.setItem('dockside-lot', JSON.stringify([{ kind: 'pickup', color: '#2e86de' }, { kind: 'bike', color: '#d8452f' }, null])); });
  await page.goto('http://localhost:4176/?test');
  await page.waitForFunction(() => window.__dockside?.player);
  await page.evaluate(() => document.getElementById('go').click());
  await page.evaluate(() => {
    const w = window, s = w.__dockside, sl = w.__docksideLot.slots; s.running = false;
    const cx = (sl[0].x + sl[1].x + sl[2].x) / 3, cy = (sl[0].y + sl[1].y + sl[2].y) / 3;
    w.__docksideCam = [cx + 90, 110, cy + 90, cx, 0, cy];
  });
  await page.waitForTimeout(6000);
  await page.screenshot({ path: `${out}/car-lot.jpg`, quality: 82 });
} finally { await browser.close(); server.kill(); }

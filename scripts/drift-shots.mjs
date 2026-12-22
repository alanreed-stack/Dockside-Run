// Screenshot of a handbrake drift with the drift meter showing. npm run build first.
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
  await page.waitForTimeout(3000);
  await page.evaluate(() => {
    const w = window, s = w.__dockside, k = w.__docksideKeys, nav = w.__docksideNav, c = s.player.inCar;
    s.running = false;
    const n = nav.nodes[nav.nearestNode(2300, 5000)]; c.x = n.x; c.y = n.y; c.a = 0; c.v = 270; c.vx = 270; c.vy = 0; c.hp = 100;
    s.player.x = c.x; s.player.y = c.y;
    for (const o of s.cars) if (o !== c && Math.hypot(o.x - c.x, o.y - c.y) < 500) o.x += 900;
    s.running = true; w.__docksideDrift.off = false;
    k.up = true; k.right = true; k.brake = true;
    for (let i = 0; i < 26; i++) w.__docksideStep(1 / 30);
    s.running = false;
  });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `${out}/drift.jpg`, quality: 82 });
} finally { await browser.close(); server.kill(); }

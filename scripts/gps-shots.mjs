// Screenshots of the GPS route on the minimap: the whole screen, and the map blown up. npm run build first.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
const out = process.argv[2] || 'shots';
const server = spawn('npx', ['vite', 'preview', '--port', '4176', '--strictPort'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 7000));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
  await page.goto('http://localhost:4176/?test');
  await page.waitForFunction(() => window.__dockside?.player);
  await page.evaluate(() => document.getElementById('go').click());
  await page.waitForTimeout(2000);
  const ms = await page.evaluate(() => {
    const s = window.__dockside, p = s.player, nav = window.__docksideNav;
    s.wp = { x: p.x + 700, y: p.y - 650 };
    const t0 = performance.now(); nav.route(nav.nearestNode(p.x, p.y), nav.nearestNode(s.wp.x, s.wp.y)); return { route: performance.now() - t0, nodes: nav.nodes.length };
  });
  console.log(JSON.stringify(ms));
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `${out}/gps.jpg`, quality: 82 });
  await page.screenshot({ path: `${out}/gps-map.png`, clip: { x: 1110, y: 0, width: 170, height: 170 } });
} finally { await browser.close(); server.kill(); }

// Screenshots of the underglow neon on Jo's car at night, from the side and behind. npm run build first.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
const out = process.argv[2] || 'shots';
const server = spawn('npx', ['vite', 'preview', '--port', '4176', '--strictPort'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 7000));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript(() => {
    localStorage.setItem('dockside-settings', JSON.stringify({ gfx: { preset: 'high' }, time: 'night' }));
    localStorage.setItem('dockside-garage', JSON.stringify({ cash: 5000, up: {}, look: { glowOwned: true, glow: '#ff2bd6' } }));
  });
  await page.goto('http://localhost:4176/?test');
  await page.waitForFunction(() => window.__dockside?.player);
  await page.evaluate(() => document.getElementById('go').click());
  for (const [name, col] of [['underglow-pink', '#ff2bd6'], ['underglow-cyan', '#28e0ff']]) {
    await page.evaluate(col => {
      const w = window, s = w.__dockside, c = s.player.inCar, nav = w.__docksideNav; w.__docksideGlow.look.glow = col; s.running = false; s.fx.useAt = -99;
      // park on an open stretch of road, a few blocks from the garage
      const n = nav.nodes[nav.nearestNode(2300, 5000)]; c.x = n.x; c.y = n.y; c.v = 0; s.player.x = n.x; s.player.y = n.y;
      for (const o of s.cars) if (o !== c && Math.hypot(o.x - c.x, o.y - c.y) < 150) { o.x += 400; }
      const fx = Math.cos(c.a), fy = Math.sin(c.a), h = nav.heightAt(c.x, c.y, 0);
      w.__docksideCam = [c.x - fy * 75 - fx * 35, h + 20, c.y + fx * 75 - fy * 35, c.x, h + 3, c.y];
    }, col);
    await page.waitForTimeout(5000);
    await page.screenshot({ path: `${out}/${name}.jpg`, quality: 82 });
  }
} finally { await browser.close(); server.kill(); }

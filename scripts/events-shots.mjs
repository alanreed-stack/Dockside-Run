// Screenshots of the city-life additions: rooftop billboards, BeltLine food trucks, game day at the Dome
// and the phone camera. npm run build, then node scripts/events-shots.mjs [outdir]
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] || 'shots'; mkdirSync(out, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4179', '--strictPort'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const time = process.env.TIME || 'evening';
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, acceptDownloads: true });
  page.on('pageerror', e => console.log('error:', e.message));
  page.on('console', m => { if (m.type() === 'error') console.log('console:', m.text().slice(0, 200)); });
  await page.addInitScript(t => { localStorage.setItem('dockside-settings', JSON.stringify({ time: t, weather: 'clear', gfx: { preset: 'high' } })); }, time);
  await page.goto('http://localhost:4179/?test');
  await page.waitForFunction(() => window.__dockside?.player);
  await page.click('#go'); await page.waitForTimeout(3000);
  const info = await page.evaluate(() => { const e = window.__docksideEvents; return { boards: e.billboardSpots.length, trucks: e.truckSpots.length }; });
  console.log('billboards', info.boards, 'trucks', info.trucks);
  // move Jo (on foot) somewhere, let the crowd fill in, and look from a fixed camera
  const visit = async (x, y, cam, name, wait = 5000) => {
    await page.evaluate(([x, y, cam]) => {
      const s = window.__dockside, p = s.player; if (p.inCar) { p.inCar = null; } p.x = x; p.y = y; p.layer = 0;
      s.running = false; for (let i = 0; i < 600; i++) window.__docksideStep(1 / 60); s.running = true;
      const h = window.__docksideNav.heightAt(cam[3], cam[5], 0); window.__docksideCam = [cam[0], h + cam[1], cam[2], cam[3], h + cam[4], cam[5]];
    }, [x, y, cam]);
    await page.waitForTimeout(wait); await page.screenshot({ path: `${out}/${name}.jpg`, quality: 82 });
  };
  const b = await page.evaluate(() => { const s = window.__docksideEvents.billboardSpots, p = window.__dockside.player; return s.map(o => ({ ...o, d: Math.hypot(o.x - p.x, o.y - p.y) })).sort((a, b) => a.d - b.d).slice(0, 3); });
  for (let i = 0; i < 2 && i < b.length; i++) {
    const o = b[i]; const g = await page.evaluate(([x, y]) => window.__docksideNav.heightAt(x, y, 0), [o.x, o.y]);
    await visit(o.x + o.nx * 300, o.y + o.nz * 300, [o.x + o.nx * 190 + o.nz * 60, o.z - g - 10, o.y + o.nz * 190 - o.nx * 60, o.x, o.z - g, o.y], 'billboard' + i, 2500);
    await page.waitForTimeout(4600); await page.screenshot({ path: `${out}/billboard${i}-next.jpg`, quality: 82 });
  }
  const t = await page.evaluate(() => window.__docksideEvents.truckSpots[1] || window.__docksideEvents.truckSpots[0]);
  await visit(t.x + 600, t.y, [t.x - Math.sin(t.a) * t.side * 85 + Math.cos(t.a) * 50, 32, t.y + Math.cos(t.a) * t.side * 85 + Math.sin(t.a) * 50, t.x, 8, t.y], 'food-truck', 9000);
  await page.evaluate(() => { window.__docksideEvents.gameState.force = true; });
  const cp = await page.evaluate(() => { for (let k = 1.75; k > 1.3; k -= .05) for (let a = .3; a < 6.3; a += .3) { const x = 1600 + Math.cos(a) * 150 * k, y = 4000 + Math.sin(a) * 120 * k; if (!window.__docksideSolid(x, y, 25)) return [x, y]; } return [1800, 4180]; });
  await visit(1600 + 230, 4000 + 60, [cp[0], 45, cp[1], 1600, 25, 4000], 'game-day', 12000);
  await page.evaluate(() => { window.__docksideCam = null; });
  await page.keyboard.press('KeyT'); await page.waitForTimeout(400); await page.keyboard.press('Digit6'); await page.waitForTimeout(400);
  const dl = page.waitForEvent('download');
  await page.locator('#phone button', { hasText: 'Take a photo' }).click(); const d = await dl; console.log('download:', d.suggestedFilename());
  await page.waitForTimeout(800); await page.keyboard.press('KeyT'); await page.waitForTimeout(400); await page.keyboard.press('Digit6'); await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/phone-camera.jpg`, quality: 82 });
} finally { await browser.close(); server.kill(); }

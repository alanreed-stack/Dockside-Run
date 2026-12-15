// Screenshots of the weapons: Jo holding each new one, a bat swing, a reload, and a smoke cloud.
// npm run build, then node scripts/weapon-shots.mjs [outdir]
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] || 'shots'; mkdirSync(out, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4179', '--strictPort'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 640 } });
  page.on('pageerror', e => console.log('error:', e.message));
  await page.addInitScript(() => localStorage.setItem('dockside-settings', JSON.stringify({ time: 'noon', weather: 'clear', gfx: { preset: 'high' } })));
  await page.goto('http://localhost:4179/?test');
  await page.waitForFunction(() => window.__dockside?.player);
  await page.click('#go'); await page.waitForTimeout(2000);
  await page.evaluate(() => {
    const w = window, s = w.__dockside, p = s.player, c = s.car; p.inCar = null; c.type = 'parked'; c.x += 400;
    p.x = c.x - 400; p.y = c.y; p.a = c.a; s.running = true; /* in the middle of the street, facing along it */ for (const i of [5, 6, 7]) w.__docksideArms.owned.add(i);
  });
  const shot = async (name, setup, wait = 1200) => {
    await page.evaluate(setup);
    await page.evaluate(() => {
      const w = window, p = w.__dockside.player, h = w.__docksideNav.heightAt(p.x, p.y, 0), a = p.a;
      // in front of Jo and off to her right, looking back at her
      const cx = p.x + Math.cos(a) * 34 + Math.cos(a + 1.57) * 12, cy = p.y + Math.sin(a) * 34 + Math.sin(a + 1.57) * 12;
      w.__docksideCam = [cx, h + 18, cy, p.x, h + 11, p.y];
    });
    await page.waitForTimeout(wait); await page.screenshot({ path: `${out}/${name}.jpg`, quality: 85 });
  };
  await shot('w-rifle', () => window.__docksideArms.select(6));
  await shot('w-taser', () => window.__docksideArms.select(5));
  await shot('w-bat-swing', () => { window.__docksideArms.select(4); }, 900);
  await page.evaluate(() => { window.__dockside.cool = 0; window.__docksideKeys.fire = 1; setTimeout(() => window.__docksideKeys.fire = 0, 50); });
  await page.waitForTimeout(150); await page.screenshot({ path: `${out}/w-bat-swing.jpg`, quality: 85 });
  await shot('w-reload', () => { const s = window.__dockside; window.__docksideArms.select(1); s.mag[1] = 3; }, 600);
  await page.evaluate(() => { window.__docksideKeys.reload = 1; }); await page.waitForTimeout(450); await page.screenshot({ path: `${out}/w-reload.jpg`, quality: 85 });
  // smoke: thrown ahead, seen from behind Jo once it has spread
  await page.evaluate(() => { const w = window; w.__docksideArms.select(7); w.__dockside.cool = 0; w.__dockside.drawAt = -9; w.__docksideKeys.fire = 1; setTimeout(() => w.__docksideKeys.fire = 0, 50); w.__docksideCam = null; });
  await page.waitForTimeout(300); await page.evaluate(() => { window.__docksideKeys.fire = 0; for (let i = 0; i < 150; i++) window.__docksideStep(1 / 60); });
  await page.waitForTimeout(1500); await page.screenshot({ path: `${out}/w-smoke.jpg`, quality: 85 });
} finally { await browser.close(); server.kill(); }

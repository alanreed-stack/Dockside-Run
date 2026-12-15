// Close-up of a line of people and Jo, to check the character models, clothes and hair.
// npm run build, then node scripts/people-shots.mjs [outdir]
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] || 'shots'; mkdirSync(out, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4177', '--strictPort'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', e => console.log('error:', e.message));
  page.on('console', m => { if (m.type() === 'warning' || m.type() === 'error') console.log(m.type(), m.text().slice(0, 200)); });
  await page.addInitScript(() => localStorage.setItem('dockside-settings', JSON.stringify({ time: 'noon', weather: 'clear', gfx: { preset: 'high' } })));
  await page.goto('http://localhost:4177/?test');
  await page.waitForFunction(() => window.__dockside?.player);
  await page.evaluate(() => document.getElementById('go').click());
  await page.waitForTimeout(5000);
  await page.evaluate(() => {
    const s = window.__dockside, p = s.player, c = s.car, h = window.__docksideNav.heightAt; s.running = false;
    p.inCar = null; c.type = 'parked'; c.x += 300;
    const a = s.car.a, fx = Math.cos(a), fy = Math.sin(a), rx = -fy, ry = fx;
    const bx = p.x, by = p.y;
    s.peds.slice(0, 6).forEach((o, i) => Object.assign(o, { x: bx + rx * (i - 2.5) * 13 + fx * 30, y: by + ry * (i - 2.5) * 13 + fy * 30, a: a + Math.PI, scare: 0, down: 0, act: 'wait', actT: 99, mode: 'walk' }));
    p.x = bx + fx * 30 + rx * 45; p.y = by + fy * 30 + ry * 45; p.a = a + Math.PI;
    const g = h(bx, by, 0); window.__docksideCam = [bx - fx * 25 + rx * 8, g + 13, by - fy * 25 + ry * 8, bx + fx * 30 + rx * 8, g + 9, by + fy * 30 + ry * 8];
  });
  await page.waitForTimeout(3000); await page.screenshot({ path: `${out}/people.jpg`, quality: 85 });
} finally { await browser.close(); server.kill(); }

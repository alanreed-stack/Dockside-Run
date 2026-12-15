// Screenshots of PeachRail: a station from the street, a train on the line, and the view while riding.
// npm run build, then node scripts/rail-shots.mjs [outdir]
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] || 'shots'; mkdirSync(out, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4179', '--strictPort'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const time = process.env.TIME || 'noon';
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', e => console.log('error:', e.message));
  page.on('console', m => { if (m.type() === 'error') console.log('console:', m.text().slice(0, 200)); });
  await page.addInitScript(t => { localStorage.setItem('dockside-settings', JSON.stringify({ time: t, weather: 'clear', gfx: { preset: 'high' } })); }, time);
  await page.goto('http://localhost:4179/?test');
  await page.waitForFunction(() => window.__dockside?.player);
  await page.click('#go'); await page.waitForTimeout(3000);
  const st = await page.evaluate(() => { const w = window, s = w.__dockside, R = w.__docksideRail, st = R.STATIONS[1]; s.player.inCar = null; s.player.x = st.pad.x; s.player.y = st.pad.y + 30; s.player.a = -Math.PI / 2; s.cash = 50;
    // park the southbound train at this station
    const t = R.trains[0]; t.y = st.y; t.next = 1; t.dir = 1; t.v = 0; t.dwell = 60; return { ...st.pad, y0: st.y }; });
  await page.waitForTimeout(4000); await page.screenshot({ path: `${out}/rail-street.jpg`, quality: 82 });
  await page.evaluate(([x, y]) => { const h = window.__docksideNav.heightAt(2860, y, 1); window.__docksideCam = [x + 160, h + 30, y - 260, 2860, h + 50, y]; }, [st.x, st.y0]);
  await page.waitForTimeout(3000); await page.screenshot({ path: `${out}/rail-station.jpg`, quality: 82 });
  await page.evaluate(() => { window.__docksideCam = null; const s = window.__dockside, R = window.__docksideRail, st = R.STATIONS[1]; s.player.x = st.pad.x; s.player.y = st.pad.y; R.trains[0].dwell = 5; });
  await page.keyboard.press('KeyE'); await page.waitForTimeout(8000);
  console.log('riding:', await page.evaluate(() => !!window.__docksideRail.ride.on), await page.textContent('#toast'));
  await page.screenshot({ path: `${out}/rail-ride.jpg`, quality: 82 });
} finally { await browser.close(); server.kill(); }

// Screenshots of the phone's tabs, with a few feed posts and a crew call. npm run build, then node scripts/phone-shots.mjs [outdir]
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] || 'shots'; mkdirSync(out, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4178', '--strictPort'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', e => console.log('error:', e.message));
  page.on('console', m => { if (m.type() === 'error') console.log('console:', m.text().slice(0, 200)); });
  await page.addInitScript(() => {
    localStorage.setItem('dockside-settings', JSON.stringify({ time: 'evening', weather: 'clear', gfx: { preset: 'high' } }));
    localStorage.setItem('dockside-story', JSON.stringify({ story: 9, debt: 0 }));
    localStorage.setItem('dockside-garage', JSON.stringify({ cash: 3000, up: {}, contracts: 0 }));
  });
  await page.goto('http://localhost:4178/?test');
  await page.waitForFunction(() => window.__dockside?.player);
  await page.click('#go'); await page.waitForTimeout(4000);
  const key = async code => { await page.keyboard.down(code); await page.waitForTimeout(60); await page.keyboard.up(code); };
  await page.evaluate(() => { window.__dockside.heat = 1.2; });
  await key('KeyT'); await page.waitForTimeout(800);
  for (const [n, name] of [[1, 'map'], [2, 'jobs'], [3, 'contacts'], [4, 'feed'], [5, 'radio']]) {
    await key('Digit' + n); await page.waitForTimeout(700); await page.screenshot({ path: `${out}/phone-${name}.jpg`, quality: 80 });
  }
  // call Patch for a car, then drive with the radio on
  await key('Digit3'); await page.waitForTimeout(300);
  await page.locator('#phone .contact', { hasText: 'Patch' }).locator('button').click(); await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/phone-call.jpg`, quality: 80 });
  await key('KeyT');
  await page.evaluate(() => { const s = window.__dockside; s.heat = 0; });
  for (let i = 0; i < 3; i++) { await key('KeyN'); await page.waitForTimeout(300); }
  await page.keyboard.down('KeyW'); await page.waitForTimeout(9000); await page.keyboard.up('KeyW');
  console.log('radio:', await page.textContent('#radio'), '| ping:', await page.textContent('#ping'));
  await page.screenshot({ path: `${out}/radio.jpg`, quality: 80 });
} finally { await browser.close(); server.kill(); }

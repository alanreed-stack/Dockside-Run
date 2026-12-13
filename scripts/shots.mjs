// Screenshots of the game in several looks: npm run build, then node scripts/shots.mjs [outdir].
// Uses vite preview on port 4173. Software WebGL is slow, so each shot waits for a few frames.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] || 'shots'; mkdirSync(out, { recursive: true });
const looks = (process.env.LOOKS || 'noon-clear,evening-clear,night-clear,night-rain,noon-rain').split(',');
const preset = process.env.PRESET || 'high';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  for (const look of looks) {
    const [time, weather] = look.split('-');
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', e => console.log(look, 'error:', e.message));
    await page.addInitScript(([time, weather, preset]) => {
      localStorage.setItem('dockside-settings', JSON.stringify({ time, weather, gfx: { preset } }));
    }, [time, weather, preset]);
    await page.goto('http://localhost:4173/?test');
    await page.click('#go');
    await page.evaluate(() => { for (let i = 0; i < 30; i++) window.__docksideStep(1 / 60); });
    await page.waitForTimeout(Number(process.env.WAIT || 9000));
    await page.screenshot({ path: `${out}/${preset}-${look}.jpg`, quality: 80 });
    console.log('shot', look);
    await page.close();
  }
} finally { await browser.close(); server.kill(); }

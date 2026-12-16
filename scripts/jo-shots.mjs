// Screenshots of Jo on foot: sprinting through a turn (lean), and backing up. npm run build first.
// node scripts/jo-shots.mjs [outDir]
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
const out = process.argv[2] || 'shots';
const server = spawn('npx', ['vite', 'preview', '--port', '4176', '--strictPort'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 7000));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript(() => localStorage.setItem('dockside-settings', JSON.stringify({ gfx: { preset: 'high' } })));
  await page.goto('http://localhost:4176/?test');
  await page.waitForFunction(() => window.__dockside?.player);
  await page.evaluate(() => document.getElementById('go').click());
  const log = [];
  for (const [name, keys, secs] of [['jo-sprint-turn', { up: 1, right: 1 }, 2.2], ['jo-back', { down: 1 }, 1.2]]) {
    log.push(await page.evaluate(([keys, secs, name]) => {
      const w = window, s = w.__dockside, k = w.__docksideKeys, c = s.car, p = s.player;
      s.running = false;
      if (p.inCar) { p.inCar = null; c.type = 'parked'; p.x = c.x + Math.cos(c.a + 1.57) * 34; p.y = c.y + Math.sin(c.a + 1.57) * 34; p.a = c.a; }
      if (name === 'jo-sprint-turn') { k.up = 1; for (let i = 0; i < 90; i++) w.__docksideStep(1 / 60); k.up = 0; }
      Object.assign(k, keys); for (let i = 0; i < secs * 60; i++) w.__docksideStep(1 / 60);
      const j = w.__docksideJo; return `${name}: v=${j.v.toFixed(0)} lean=${j.lean.toFixed(3)} turn=${j.turn.toFixed(2)}`;
    }, [keys, secs, name]));
    // let the animation catch up with a few real frames while the keys stay held
    await page.evaluate(() => { window.__dockside.running = true; });
    await page.waitForTimeout(1500);
    await page.evaluate(() => { window.__dockside.running = false; });
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${out}/${name}.jpg`, quality: 82 });
    await page.evaluate(() => { const k = window.__docksideKeys; k.up = k.down = k.left = k.right = 0; });
  }
  console.log(log.join('\n'));
} finally { await browser.close(); server.kill(); }

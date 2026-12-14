// Draw calls and triangles per frame at a few map spots and presets: npm run build, then node scripts/perf.mjs.
// SPOTS=x,y;x,y (default: the spawn, Little Five Points, Buckhead), PRESETS=low,high. Uses vite preview on 4173.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';

const roads = JSON.parse(readFileSync('data/roads.json', 'utf8'));
const node = at => { const [x, y] = at.split(',').map(Number); let b = roads.nodes[0], bd = 1e18; for (const n of roads.nodes) { const d = (n[0] - x) ** 2 + (n[1] - y) ** 2; if (d < bd) { bd = d; b = n; } } return b; };
const spots = (process.env.SPOTS || 'spawn;3950,4500;2200,700').split(';'), presets = (process.env.PRESETS || 'low,high').split(',');
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  for (const preset of presets) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.addInitScript(p => localStorage.setItem('dockside-settings', JSON.stringify({ time: 'night', weather: 'rain', gfx: { preset: p } })), preset);
    await page.goto('http://localhost:4173/?test'); await page.click('#go');
    for (const at of spots) {
      await page.evaluate(n => {
        const w = window, s = w.__dockside;
        if (n) for (const o of [s.car, s.player]) { o.x = n[0] + 40; o.y = n[1]; }
        for (let i = 0; i < 20; i++) w.__docksideStep(1 / 60);
      }, at === 'spawn' ? null : node(at));
      await page.waitForTimeout(4000);
      // count one whole frame (scene, shadow and post passes): reset in one animation frame, read in the next
      const r = await page.evaluate(() => new Promise(done => {
        const ri = window.__docksideRenderer.info;
        requestAnimationFrame(() => { ri.autoReset = false; ri.reset(); requestAnimationFrame(() => { done({ calls: ri.render.calls, tris: ri.render.triangles }); ri.autoReset = true; }); });
      }));
      console.log(preset.padEnd(6), at.padEnd(10), 'draw calls', r.calls, 'triangles', (r.tris / 1e6).toFixed(2) + 'M');
    }
    await page.close();
  }
} finally { await browser.close(); server.kill(); }

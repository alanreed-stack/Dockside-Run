// Screenshots of the game in several looks: npm run build, then node scripts/shots.mjs [outdir].
// Uses vite preview on port 4173. Software WebGL is slow, so each shot waits for a few frames.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';

// AT=x,y (or look@x,y) puts the player's car on the road node nearest that map point, facing along a street from it
const roads = JSON.parse(readFileSync('data/roads.json', 'utf8'));
function spot(at) {
  const [x, y] = at.split(',').map(Number); let best = 0, bd = 1e18;
  roads.nodes.forEach((n, i) => { const d = (n[0] - x) ** 2 + (n[1] - y) ** 2; if (d < bd) { bd = d; best = i; } });
  const e = roads.edges.find(e => e[0] === best || e[1] === best), o = roads.nodes[e[0] === best ? e[1] : e[0]], n = roads.nodes[best];
  const a = Math.atan2(o[1] - n[1], o[0] - n[0]); return [n[0] + Math.cos(a) * 60, n[1] + Math.sin(a) * 60, a];
}

const out = process.argv[2] || 'shots'; mkdirSync(out, { recursive: true });
const L = process.env.LOOKS || 'noon-clear,evening-clear,night-clear,night-rain,noon-rain', looks = L.split(L.includes(';') ? ';' : ','); // use ; between looks that carry @x,y
const preset = process.env.PRESET || 'high';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  for (const look of looks) {
    const [name, at = process.env.AT] = look.split('@'), [time, weather] = name.split('-');
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', e => console.log(look, 'error:', e.message));
    await page.addInitScript(([time, weather, preset]) => {
      localStorage.setItem('dockside-settings', JSON.stringify({ time, weather, gfx: { preset } }));
    }, [time, weather, preset]);
    await page.goto('http://localhost:4173/?test');
    await page.click('#go');
    if (at) await page.evaluate(([x, y, a]) => { const s = window.__dockside; for (const o of [s.car, s.player]) { o.x = x; o.y = y; o.a = a; } }, spot(at));
    // DECK=x,y[,a]: the player's car up on the highway deck at that point (heading a, default north)
    if (process.env.DECK) await page.evaluate(([x, y, a = -Math.PI / 2]) => { const s = window.__dockside; for (const o of [s.car, s.player]) { o.x = x; o.y = y; o.a = a; o.layer = 1; } }, process.env.DECK.split(',').map(Number));
    // FOOT=1: the player steps out of the car first
    if (process.env.FOOT) await page.evaluate(side => { const s = window.__dockside, c = s.car; s.player.inCar = null; s.player.x = c.x + Math.cos(c.a + 1.57) * 34; s.player.y = c.y + Math.sin(c.a + 1.57) * 34; s.player.a = c.a + Math.PI; c.type = 'parked'; if (side) s.player.a -= .8; }, process.env.FOOT === 'side');
    // WANTED=1: five stars, a smoking car, the helicopter overhead and a roadblock up ahead
    if (process.env.WANTED) await page.evaluate(() => { const s = window.__dockside, c = s.car; s.heat = 5; s.seen = { x: c.x, y: c.y }; c.hp = 18; s.blockT = 0; for (let i = 0; i < 20; i++) { c.v = 200; window.__docksideStep(1 / 60); } c.v = 0; s.heli.x = c.x + Math.cos(c.a) * 520; s.heli.y = c.y + Math.sin(c.a) * 520; s.heli.h = 120; s.heli.a = c.a + 2; s.seen = { x: s.heli.x, y: s.heli.y }; for (const k of s.cops) if (!k.block) { k.x = c.x + 2000; } });
    // BIKE=1: Jo rides the motorbike parked behind her car
    if (process.env.BIKE) await page.evaluate(() => { const s = window.__dockside, b = s.cars.find(c => c.kind === 'bike'), c = s.car; Object.assign(b, { x: c.x, y: c.y, a: c.a + .5 }); c.x += 300; s.player.inCar = b; b.type = 'player'; s.car = b; for (let i = 0; i < 20; i++) { b.v = 150; window.__docksideKeys.right = 1; window.__docksideStep(1 / 60); } window.__docksideKeys.right = 0; });
    // KIND=boxtruck (or pickup, suv...): Jo drives one of that class, with her sports car parked alongside
    if (process.env.KIND) await page.evaluate(kind => { const s = window.__dockside, c = s.car, t = s.cars.find(o => o.kind === kind && o.type === 'traffic'); if (!t) return; Object.assign(t, { x: c.x, y: c.y, a: c.a, layer: c.layer, nav: undefined, type: 'player', v: 0 }); c.x += Math.cos(c.a + 1.57) * 34; c.y += Math.sin(c.a + 1.57) * 34; c.type = 'parked'; s.player.inCar = s.car = t; }, process.env.KIND);
    // TOWER=1: parked down the street from the Peachline Tower, looking up at it
    if (process.env.TOWER) await page.evaluate(() => { const s = window.__dockside, l = window.__docksidePeachLot(), d = window.__docksidePeach(10), nx = (d.x - l.cx) / Math.hypot(d.x - l.cx, d.y - l.cy), ny = (d.y - l.cy) / Math.hypot(d.x - l.cx, d.y - l.cy); for (const o of [s.car, s.player]) { o.x = d.x; o.y = d.y; } const top = l.base + l.h; window.__docksideCam = [l.cx + nx * top * 1.5 - ny * top * .5, top * .55, l.cy + ny * top * 1.5 + nx * top * .5, l.cx, top * .72, l.cy]; });
    // AIM=1: hold aim with someone standing a little way ahead to lock on to
    // TOP=x,y: a camera straight above that map point (for checking where things get stuck)
    if (process.env.TOP) await page.evaluate(([x, y, h]) => { const s = window.__dockside; s.car.x = x; s.car.y = y + 1; window.__docksideCam = [x, h, y + 1, x, 0, y]; }, [...process.env.TOP.split(',').map(Number), Number(process.env.TOPH || 700)]);
    if (process.env.AIM) await page.evaluate(() => { const s = window.__dockside, p = s.player, q = s.peds[0]; window.__docksideKeys.aim = 1; Object.assign(q, { x: p.x + Math.cos(p.a + .15) * 70, y: p.y + Math.sin(p.a + .15) * 70, v: 0, scare: 0, mode: 'free', down: 0 }); });
    await page.evaluate(() => { for (let i = 0; i < 30; i++) window.__docksideStep(1 / 60); });
    await page.waitForTimeout(Number(process.env.WAIT || 9000));
    await page.screenshot({ path: `${out}/${preset}-${name}${at ? '-' + at.replace(',', '_') : ''}.jpg`, quality: 80 });
    console.log('shot', look);
    await page.close();
  }
} finally { await browser.close(); server.kill(); }

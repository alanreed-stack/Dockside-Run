// Screenshots of the new animations and the shop: npm run build, then node scripts/anim-shots.mjs [outdir].
// door: Jo reaching for the door as it swings open; crowd: people gawking at someone who is down, one ducking;
// jump: Jo mid-hop; shop: the Big Clutch shop panel.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] || 'shots'; mkdirSync(out, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4175', '--strictPort'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', e => console.log('error:', e.message));
  await page.addInitScript(() => {
    localStorage.setItem('dockside-settings', JSON.stringify({ time: 'noon', weather: 'clear', gfx: { preset: 'high' } }));
    localStorage.setItem('dockside-story', JSON.stringify({ story: 15, debt: 0 }));
    localStorage.setItem('dockside-garage', JSON.stringify({ cash: 7400, up: { engine: 1 }, contracts: 3 }));
  });
  await page.goto('http://localhost:4175/?test');
  await page.waitForFunction(() => window.__dockside?.player);
  await page.evaluate(() => document.getElementById('go').click());
  await page.waitForTimeout(6000);
  const freeze = () => page.evaluate(() => { window.__dockside.running = false; });

  // crowd: one person down, four around them staring, one ducking
  await page.evaluate(() => {
    const s = window.__dockside, p = s.player, c = s.car; s.running = false;
    p.inCar = null; c.type = 'parked'; p.x = c.x + Math.cos(c.a) * 40; p.y = c.y + Math.sin(c.a) * 40; p.a = c.a;
    const fx = p.x + Math.cos(p.a) * 70, fy = p.y + Math.sin(p.a) * 70;
    const [v, ...rest] = s.peds.slice(0, 6);
    Object.assign(v, { x: fx, y: fy, down: 20, shot: true, scare: 0, mode: 'free' }); s.splats.push({ x: fx, y: fy, a: 1, r: 13, t: 25 });
    rest.slice(0, 4).forEach((o, i) => { const a = i * 1.4 + .6; Object.assign(o, { x: fx + Math.cos(a) * 32, y: fy + Math.sin(a) * 32, a: a + Math.PI, act: 'gawk', actT: 99, scare: 0, mode: 'free', down: 0 }); });
    Object.assign(rest[4], { x: fx + 45, y: fy - 40, act: 'crouch', actT: 99, scare: 0, mode: 'free', down: 0 });
    window.__docksideCam = [p.x - Math.cos(p.a) * 10, 34, p.y - Math.sin(p.a) * 10, fx, 4, fy];
  });
  await page.waitForTimeout(5000); await page.screenshot({ path: `${out}/anim-crowd.jpg`, quality: 80 });

  // door: Jo gets in, caught as the door swings
  await page.evaluate(() => {
    const s = window.__dockside, p = s.player, c = s.car; window.__docksideCam = null;
    p.x = c.x + Math.cos(c.a + 1.57) * 26; p.y = c.y + Math.sin(c.a + 1.57) * 26; p.a = c.a - 1.57;
    s.running = true; dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' }));
    s.running = false; s.fx.useAt = s.clock - .22; // hold the moment: half-open door, Jo at the handle
    const sx = c.x + Math.cos(c.a) * 75 + Math.cos(c.a + 1.57) * 40, sy = c.y + Math.sin(c.a) * 75 + Math.sin(c.a + 1.57) * 40;
    window.__docksideCam = [sx, 30, sy, c.x, 8, c.y];
  });
  await page.waitForTimeout(3500); await page.screenshot({ path: `${out}/anim-door.jpg`, quality: 80 });

  // jump
  await page.evaluate(() => {
    const s = window.__dockside, p = s.player, c = s.car; p.inCar = null; c.type = 'parked';
    p.x = c.x + Math.cos(c.a) * 60; p.y = c.y + Math.sin(c.a) * 60; p.a = c.a + 1.57; s.fx.jumpAt = s.clock - .3; s.fx.useAt = -9;
    window.__docksideCam = [p.x + Math.cos(c.a) * 45, 16, p.y + Math.sin(c.a) * 45, p.x, 10, p.y];
  });
  await page.waitForTimeout(3500); await page.screenshot({ path: `${out}/anim-jump.jpg`, quality: 80 });

  // street life: someone on a bench, two people talking, one dancing, one getting back up; Jo rolling
  await page.evaluate(() => {
    const s = window.__dockside, p = s.player, h = window.__docksideNav.heightAt; s.fx.jumpAt = -9;
    const b = window.__docksideBenches.reduce((a, x) => Math.hypot(x[0] - p.x, x[1] - p.y) < Math.hypot(a[0] - p.x, a[1] - p.y) ? x : a);
    const [sit, t1, t2, dj, up] = s.peds.slice(0, 5), fx = Math.cos(b[2]), fy = Math.sin(b[2]), rx = -fy, ry = fx;
    const at = (o, f, r) => Object.assign(o, { x: b[0] + fx * f + rx * r, y: b[1] + fy * f + ry * r, scare: 0, down: 0, shot: false, mode: 'walk' });
    Object.assign(at(sit, 0, 0), { x: b[0], y: b[1], a: b[2], act: 'sit', actT: 99 });
    Object.assign(at(t1, 30, -22), { act: 'chat', actT: 99 }); Object.assign(at(t2, 30, -8), { act: 'chat', actT: 99 }); t1.a = Math.atan2(t2.y - t1.y, t2.x - t1.x); t2.a = t1.a + Math.PI;
    Object.assign(at(dj, 34, 18), { act: 'dance', actT: 99, a: b[2] + Math.PI });
    Object.assign(at(up, 52, 0), { down: 99, shot: false, act: undefined, actT: 0 });
    p.inCar = null; p.x = b[0] + fx * 60 + rx * 30; p.y = b[1] + fy * 60 + ry * 30; p.a = Math.atan2(ry, rx) + Math.PI; p.layer = 0; s.fx.rollAt = s.clock - .25;
    const g = h(b[0], b[1], 0); window.__docksideCam = [b[0] + fx * 75 + rx * 45, g + 32, b[1] + fy * 75 + ry * 45, b[0] + fx * 25, g + 6, b[1] + fy * 25];
    window.__animUp = up;
  });
  await page.waitForTimeout(2500); await page.screenshot({ path: `${out}/anim-street.jpg`, quality: 80 });
  await page.evaluate(() => { window.__animUp.down = .9; window.__dockside.fx.rollAt = window.__dockside.clock - .4; });
  await page.waitForTimeout(500); await page.screenshot({ path: `${out}/anim-getup.jpg`, quality: 80 });

  // shop
  await page.evaluate(() => {
    const s = window.__dockside, p = s.player; window.__docksideCam = null; s.fx.jumpAt = -9;
    p.x = 1695; p.y = 5505; s.running = true; window.__dockside.player.layer = 0;
  });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyB' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyB' })); });
  await freeze(); await page.waitForTimeout(2500); await page.screenshot({ path: `${out}/shop.jpg`, quality: 80 });
} finally { await browser.close(); server.kill(); }

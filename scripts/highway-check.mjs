// Drives every highway ramp up onto the deck and along it with the real controls, and reports where a car
// fails to get on, drops off the deck, or gets stuck. npm run build first; node scripts/highway-check.mjs
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4176', '--strictPort'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('pageerror', e => console.log('error:', e.message));
  await page.addInitScript(() => localStorage.setItem('dockside-settings', JSON.stringify({ gfx: { preset: 'low' } })));
  await page.goto('http://localhost:4176/?test');
  await page.waitForFunction(() => window.__dockside?.player);
  await page.evaluate(() => document.getElementById('go').click());
  const r = await page.evaluate(() => {
    const w = window, s = w.__dockside, k = w.__docksideKeys, N = w.__docksideNav, dt = 1 / 60; s.running = false;
    const c = s.car, p = s.player, ang = a => Math.atan2(Math.sin(a), Math.cos(a));
    s.peds.length = 0; s.cars = s.cars.filter(o => o === c); // an empty road: this is about the roads themselves
    const drive = (path, secs) => {
      // follows node ids on the current layer; returns what happened
      let i = 0, stuck = 0, log = [], maxDrop = 0;
      for (let t = 0; t < secs; t += dt) {
        while (i < path.length && Math.hypot(N.nodes[path[i]].x - c.x, N.nodes[path[i]].y - c.y) < 40) i++;
        if (i >= path.length) return { ok: true, t: +t.toFixed(1), log, maxDrop };
        const n = N.nodes[path[i]], turn = ang(Math.atan2(n.y - c.y, n.x - c.x) - c.a);
        k.up = Math.abs(turn) < 1 || Math.abs(c.v) < 60 ? 1 : 0; k.left = turn < -.06 ? 1 : 0; k.right = turn > .06 ? 1 : 0; k.brake = Math.abs(turn) > .9 && Math.abs(c.v) > 120 ? 1 : 0;
        const ox = c.x, oy = c.y, ol = c.layer || 0, oh = N.heightAt(c.x, c.y, ol);
        w.__docksideStep(dt);
        const nh = N.heightAt(c.x, c.y, c.layer || 0); if (oh - nh > maxDrop) maxDrop = oh - nh;
        if ((c.layer || 0) !== ol) log.push(`${t.toFixed(1)}s layer ${ol}->${c.layer || 0} at ${Math.round(c.x)},${Math.round(c.y)}`);
        if (Math.hypot(c.x - ox, c.y - oy) < 15 * dt && k.up) { if ((stuck += dt) > 2) return { ok: false, why: `stuck at ${Math.round(c.x)},${Math.round(c.y)} layer ${c.layer || 0} heading to node ${path[i]} (${Math.round(n.x)},${Math.round(n.y)} deck ${n.deck})`, log, maxDrop }; } else stuck = 0;
      }
      return { ok: false, why: `too slow, at ${Math.round(c.x)},${Math.round(c.y)} layer ${c.layer || 0}`, log, maxDrop };
    };
    const out = [];
    const ramps = N.edges.filter(e => e.kind === 'ramp');
    for (const e of ramps) {
      const deckEnd = N.nodes[e.a].deck ? e.a : e.b, groundEnd = deckEnd === e.a ? e.b : e.a, gN = N.nodes[groundEnd], dN = N.nodes[deckEnd];
      // start on the ground street a little before the ramp foot, facing up the ramp
      const a = Math.atan2(dN.y - gN.y, dN.x - gN.x);
      Object.assign(c, { x: gN.x - Math.cos(a) * 60, y: gN.y - Math.sin(a) * 60, a, v: 0, vx: 0, vy: 0, layer: 0, hp: 100 }); p.inCar = c; c.type = 'player'; p.layer = 0;
      const up = drive([groundEnd, deckEnd], 12), onDeck = (c.layer || 0) === 1;
      // then drive along the deck to the farthest deck node reachable
      let along = null;
      if (onDeck) {
        const deckNodes = N.nodes.filter(n => n.deck); const far = deckNodes.sort((x, y) => Math.hypot(y.x - c.x, y.y - c.y) - Math.hypot(x.x - c.x, x.y - c.y))[0];
        const path = N.route(N.nearestNode(c.x, c.y, 1), far.id).filter(i => N.nodes[i].deck);
        along = drive(path, 60); along.end = (c.layer || 0);
      }
      out.push({ ramp: e.id, from: [Math.round(gN.x), Math.round(gN.y)], up: up.ok ? `ok ${up.t}s` : up.why, upLog: up.log, onDeck, along: along && (along.ok ? `ok ${along.t}s, ended on layer ${along.end}, worst drop ${along.maxDrop.toFixed(1)}` : along.why), alongLog: along && along.log.slice(0, 4) });
    }
    k.up = k.left = k.right = k.brake = 0;
    return { ramps: ramps.length, deckNodes: N.nodes.filter(n => n.deck).length, out };
  });
  console.log('ramps', r.ramps, 'deck nodes', r.deckNodes);
  for (const o of r.out) console.log(JSON.stringify(o));
} finally { await browser.close(); server.kill(); }

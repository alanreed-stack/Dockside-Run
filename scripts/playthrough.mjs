// A bot plays the whole story the way a player would: it drives and walks with the real controls (no
// teleporting), follows the road graph, gets in and out of cars, rams Lenny and runs from the police.
// It reports, for every chapter, whether it passed, how long it took, how much clock was left and where it got
// stuck (TRAP lines: position, what is solid ahead and behind, cars nearby). The bot is a sloppy driver, so a few
// police busts per run are normal; a TRAP with hundreds of hits at one spot is a real bug.
// npm run build first; then node scripts/playthrough.mjs [fromChapter] [toChapter]
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';

const from = +(process.argv[2] || 0), to = +(process.argv[3] || 15);
const server = spawn('npx', ['vite', 'preview', '--port', '4174', '--strictPort'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(([story]) => {
    localStorage.setItem('dockside-story', JSON.stringify({ story, debt: story >= 5 ? 0 : 5000 - [0, 800, 1700, 2700, 3800][story] }));
    localStorage.setItem('dockside-settings', JSON.stringify({ gfx: { preset: 'low' } }));
  }, [from]);
  await page.goto('http://localhost:4174/?test');
  await page.waitForFunction(() => window.__dockside?.player);
  await page.evaluate(() => document.getElementById('go').click());
  await page.evaluate(() => { window.__dockside.running = false; });

  if (process.env.CONTRACTS) await page.evaluate(() => { const s = window.__dockside; s.story = 15; window.__offerKind = 'contract'; window.__docksideRefresh(); });
  for (let ch = from; ch < to; ch++) {
    const r = await page.evaluate((ch) => {
      const w = window, s = w.__dockside, k = w.__docksideKeys, N = w.__docksideNav, dt = 1 / 60;
      const p = s.player, notes = [], toasts = [];
      const press = code => { s.running = true; dispatchEvent(new KeyboardEvent('keydown', { code })); dispatchEvent(new KeyboardEvent('keyup', { code })); s.running = false; k.use = 0; };
      const ang = (a) => Math.atan2(Math.sin(a), Math.cos(a));
      const toastEl = document.getElementById('toast'); let lastToast = '';
      const stuckAt = {}; let odo = 0; let path = null, pathFor = '', pathT = 0, slow = 0, back = 0, stuckN = 0, t = 0, busted = 0, minClock = 1e9;
      const steerTo = (x, y, mover, fast) => {
        const key = `${Math.round(x / 80)},${Math.round(y / 80)}`;
        if (!path || pathFor !== key || (pathT -= dt) <= 0) { path = N.route(N.nearestNode(mover.x, mover.y, mover.layer || 0), N.nearestNode(x, y)); pathFor = key; pathT = 2; }
        // already past the first node of the path (between it and the next): drop it rather than turn back
        if (path.length > 1) { const a = N.nodes[path[0]], b = N.nodes[path[1]], ex = b.x - a.x, ey = b.y - a.y, L = Math.hypot(ex, ey) || 1, along = ((mover.x - a.x) * ex + (mover.y - a.y) * ey) / L, side = Math.abs((mover.x - a.x) * ey - (mover.y - a.y) * ex) / L; if (along > 30 && along < L && side < 45) path.shift(); }
        while (path.length && Math.hypot(N.nodes[path[0]].x - mover.x, N.nodes[path[0]].y - mover.y) < (p.inCar ? 55 : 40)) path.shift();
        const direct = Math.hypot(x - mover.x, y - mover.y) < (p.inCar ? 160 : 120) || !path.length;
        const tx = direct ? x : N.nodes[path[0]].x, ty = direct ? y : N.nodes[path[0]].y;
        const turn = ang(Math.atan2(ty - mover.y, tx - mover.x) - mover.a);
        k.up = k.down = k.left = k.right = k.brake = 0;
        if (back > 0) { back -= dt; k.down = 1; if (turn > 0) k.left = 1; else k.right = 1; return; }
        if (turn > .08) k.right = 1; else if (turn < -.08) k.left = 1;
        if (p.inCar) { const v = Math.abs(p.inCar.v); if (Math.abs(turn) > 1.1 && v > 110) k.brake = 1; else if (Math.abs(turn) > .6 && v > 170 && !fast) k.up = 0; else k.up = 1; }
        else k.up = Math.abs(turn) < .5 ? 1 : 0;
      };
      const want = () => {
        const m = s.mission;
        if (!m) { const o = s.offers.find(o => o.kind === (w.__offerKind || 'story')); if (o && !o.armed) { const n = N.nodes[N.nearestNode(o.x, o.y - 260)]; return { x: n.x, y: n.y, need: null }; } return o ? { x: o.x, y: o.y, need: null } : null; }
        if (m.steps) {
          const st = m.steps[m.i]; if (!st) return null;
          if (st.lose) return { lose: true };
          if (st.chase) { const c = m.cars[st.at]; return { x: c.x, y: c.y, need: 'car', chase: c }; }
          const need = st.need === 'car' || st.need === 'foot' || !st.need ? st.need : m.cars[st.need];
          return { x: s.job?.x ?? p.x, y: s.job?.y ?? p.y, need, hold: st.hold };
        }
        if (m.car && m.i === 0) return { x: m.car.x, y: m.car.y, need: m.car };
        const g = m.goals[m.i]; return g ? { x: g.x, y: g.y, need: g.needCar || m.car ? (m.car || 'car') : null } : null;
      };
      const cash0 = s.cash, startStory = s.story, startMission = () => s.mission;
      let began = false, title = '', result = '', clock0 = 0;
      for (t = 0; t < 600; t += dt) {
        const m = s.mission;
        if (m !== w.__lastM) { w.__lastM = m; notes.push(`${t.toFixed(0)}s mission: ${m ? m.kind + ' ' + m.title : 'none'}`); }
        if (!began && m && (w.__offerKind === 'contract' ? m.kind === 'contract' : m.story === startStory)) { began = true; title = m.title; clock0 = t; notes.push(`clock ${Math.round(m.time)} goals ${m.goals.length} ` + m.goals.map(g => `${Math.round(g.x)},${Math.round(g.y)}`).join(' ')); }
        if (began && m && m.i !== w.__gi) { w.__gi = m.i; notes.push(`${(t - clock0).toFixed(0)}s goal ${m.i} @${Math.round(p.x)},${Math.round(p.y)}`); }
        if (toastEl.textContent !== lastToast) { lastToast = toastEl.textContent; if (lastToast) toasts.push(`${t.toFixed(0)}s ${lastToast}`); if (/failed/.test(lastToast)) notes.push(lastToast); }
        if (began && !m) { result = (w.__offerKind === 'contract' ? s.cash > cash0 : s.story > startStory) ? 'passed' : 'failed'; break; }
        const g = want();
        if (g && !g.lose) {
          // get into or out of the right vehicle first
          if (g.need === 'foot' && p.inCar && Math.hypot(g.x - p.x, g.y - p.y) < 300) press('KeyE');
          else if (g.need && g.need !== 'foot' && (g.need === 'car' ? !p.inCar : p.inCar !== g.need)) {
            const c = g.need === 'car' ? (s.car && s.car.type !== 'wreck' ? s.car : s.cars.filter(c => c.type === 'parked' || c.type === 'traffic').sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]) : g.need;
            const far = Math.hypot(c.x - p.x, c.y - p.y) > 500;
            if (p.inCar && !far) press('KeyE');
            else if (p.inCar && far) steerTo(c.x, c.y, p.inCar, false);
            else if (Math.hypot(c.x - p.x, c.y - p.y) < 40) press('KeyE');
            else if (far) { const n = s.cars.filter(o => o.type === 'parked' || o.type === 'traffic').sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; if (n && Math.hypot(n.x - p.x, n.y - p.y) < 40) press('KeyE'); else steerTo(n ? n.x : c.x, n ? n.y : c.y, p, false); }
            else steerTo(c.x, c.y, p, false);
          } else {
            const mover = p.inCar || p, d = Math.hypot(g.x - mover.x, g.y - mover.y);
            if (g.hold && d < (p.inCar ? 38 : 25)) { k.up = k.down = k.left = k.right = 0; if (p.inCar) k.brake = 1; }
            else steerTo(g.x, g.y, mover, !!g.chase);
          }
        } else if (g?.lose) {
          // run: drive to a point far from the nearest cop
          const cop = s.cops[0], mover = p.inCar || p;
          if (!p.inCar) { const c = s.car; if (c && Math.hypot(c.x - p.x, c.y - p.y) < 40) press('KeyE'); else if (c) steerTo(c.x, c.y, p, false); }
          else { if (!w.__flee || Math.hypot(w.__flee.x - mover.x, w.__flee.y - mover.y) < 200) { const a = cop ? Math.atan2(mover.y - cop.y, mover.x - cop.x) : Math.random() * 6; w.__flee = { x: mover.x + Math.cos(a) * 2500, y: mover.y + Math.sin(a) * 2500 }; } steerTo(w.__flee.x, w.__flee.y, mover, true); }
        }
        // stuck check
        const mover = p.inCar || p; const ox = mover.x, oy = mover.y;
        w.__docksideStep(dt);
        if (s.ko > 0) { busted++; }
        if (m && (m.time > 0 && m.i >= m.clockFrom)) minClock = Math.min(minClock, m.time);
        if (m && m.stepTime > 0) minClock = Math.min(minClock, m.stepTime);
        const moved = Math.hypot(mover.x - ox, mover.y - oy) / dt;
        if ((k.up || k.down) && moved < (p.inCar ? 12 : 5)) { if ((slow += dt) > 1.2) { slow = 0; back = .9; stuckN++; const key = `${Math.round(mover.x / 50) * 50},${Math.round(mover.y / 50) * 50},L${mover.layer || 0}${p.inCar ? 'car' : 'foot'}`; stuckAt[key] = (stuckAt[key] || 0) + 1; if (stuckAt[key] === 12) notes.push(`TRAP tm=${[0, 1.57, 3.14, 4.71].map(d => w.__docksideTryMove(mover.layer || 0, mover.x, mover.y, mover.x + Math.cos(mover.a + d) * 3, mover.y + Math.sin(mover.a + d) * 3, 14)).join('/')} vx=${p.inCar?.vx?.toFixed(1)} vy=${p.inCar?.vy?.toFixed(1)} ${key} car=${Math.round(mover.x)},${Math.round(mover.y)} a=${mover.a.toFixed(2)} v=${(p.inCar?.v || 0).toFixed(0)} path=${(path || []).slice(0, 3).map(i => Math.round(N.nodes[i].x) + ',' + Math.round(N.nodes[i].y)).join(' ')} job=${Math.round(s.job?.x)},${Math.round(s.job?.y)} ahead=${[20, 35].map(f => +w.__docksideSolid(mover.x + Math.cos(mover.a) * f, mover.y + Math.sin(mover.a) * f, 7, 0)).join('')} behind=${[20, 35].map(f => +w.__docksideSolid(mover.x - Math.cos(mover.a) * f, mover.y - Math.sin(mover.a) * f, 7, 0)).join('')} here=${+w.__docksideSolid(mover.x, mover.y, 14, 0)} type=${p.inCar?.type} kind=${p.inCar?.kind} hp=${p.inCar?.hp} ko=${s.ko} hl=${s.health} lay=${p.inCar?.layer} play=${p.layer} cover=${s.cover} crouch=${s.crouch} keys=${['up','down','left','right','brake'].filter(q => k[q]).join('+')} cars=${s.cars.filter(c => c !== p.inCar && Math.hypot(c.x - mover.x, c.y - mover.y) < 60).map(c => c.type + ':' + Math.round(c.x) + ',' + Math.round(c.y)).join(' ')}`); } } else slow = 0;
        if (began && s.mission) { odo += moved * dt; }
        if (!Number.isFinite(mover.x) || !Number.isFinite(mover.y)) { notes.push('NaN position'); break; }
      }
      k.up = k.down = k.left = k.right = k.brake = 0; w.__flee = null;
      if (!result) { result = 'timeout'; const m = s.mission; notes.push(`at: ${m ? (m.steps ? m.steps[m.i]?.text : m.goals[m.i]?.text) : 'no mission'} warn=${m?.warn || ''} heat=${s.heat.toFixed(1)} inCar=${!!p.inCar}`); }
      const hot = Object.entries(stuckAt).filter(e => e[1] >= 3).sort((a, b) => b[1] - a[1]).slice(0, 4);
      return { ch, title, avg: Math.round(odo / Math.max(1, t - clock0)), hot, clock0time: null, result, secs: Math.round(t - clock0), minClock: minClock < 1e9 ? Math.round(minClock) : null, stuckN, busted, notes, toasts: toasts.slice(-6), story: s.story, heat: +s.heat.toFixed(1) };
    }, ch);
    console.log(JSON.stringify(r));
    if (r.result !== 'passed' && process.env.CONTRACTS) await page.evaluate(() => { const s = window.__dockside; s.mission = null; s.heat = 0; window.__docksideRefresh(); });
    else if (r.result !== 'passed') { // put the save past this chapter so the run can go on
      await page.evaluate((ch) => { const s = window.__dockside; s.mission && (s.mission = null); s.story = ch + 1; s.heat = 0; window.__docksideRefresh(); }, ch);
    }
    // step away from the garage so the next offer arms
    await page.evaluate(() => { const s = window.__dockside, p = s.player; for (let i = 0; i < 60; i++) window.__docksideStep(1 / 60); });
  }
  console.log('errors', JSON.stringify(errors.slice(0, 10)));
} finally { await browser.close(); server.kill(); }

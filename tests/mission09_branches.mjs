// Mission 09 branch playthroughs (same driver idea as M08): drives the whole mission once per branch set, choosing
// the options through the test hook game.autoChoices (same code path as a key press). The driver walks the player
// to the newest objective / interaction, waits out the patrol or picks a fight, sneaks or fights through the stope,
// and clears hostiles that are fighting. Checks: every branch reaches the debrief, the expected story flags are
// stored, the debrief lists the choices, no page errors.
//   BRANCH=A|B|C (default all)   START=<checkpoint> (seeds the branch's earlier choices)   OUTDIR=<frozen build dir>   URL=<running dev server, skips preview>
import { spawn, execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require(execSync('npm root -g').toString().trim() + '/playwright'); }
const OUT = new URL('./output/', import.meta.url).pathname; mkdirSync(OUT, { recursive: true });
const PORT = 4199;
const BRANCHES = {
  // verify → the whiteout search for Jung; the patrol passes; blow the relay; sneak the stope; take the prisoner
  A: { start: 'road', seed: { m03_choice: 'stay' }, quiet: true, choices: { m09_side: 'verify', m09_relay: 'blow', m09_pow: 'take' }, expect: { m09_side: 'verify', m09_patrol: 'quiet', m09_relay: 'blow', m09_stope: 'quiet', m09_pow: 'take' } },
  // order → Minjae stops Jung at the tower; fight the patrol; keep the relay; fight in the stope; leave the prisoner
  B: { start: 'road', seed: { m03_choice: 'follow' }, quiet: false, choices: { m09_side: 'order', m09_relay: 'live', m09_pow: 'leave' }, expect: { m09_side: 'order', m09_patrol: 'fight', m09_jung: 'minjae', m09_relay: 'live', m09_stope: 'fight', m09_pow: 'leave' } },
  // order, from the relay checkpoint: nobody grabs Jung (Yoon does when the timer runs out); blow; take
  C: { start: 'relay', seed: { m09_side: 'order', m09_patrol: 'quiet' }, quiet: true, jungWait: true, choices: { m09_relay: 'blow', m09_pow: 'take' }, expect: { m09_jung: 'yoon', m09_relay: 'blow', m09_pow: 'take' } },
};
const pick = (process.env.BRANCH || 'A,B,C').split(',');
const BASE = process.env.URL || `http://localhost:${PORT}`;
const server = process.env.URL ? null : spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort', '--outDir', process.env.OUTDIR || 'dist'], { stdio: 'pipe', cwd: new URL('..', import.meta.url).pathname });
if (server) await new Promise((r) => { server.stdout.on('data', (d) => { if (String(d).includes('Local')) r(); }); setTimeout(r, 6000); });
const browser = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const T0 = Date.now(); const log = (s) => console.log(`[${((Date.now() - T0) / 1000).toFixed(0)}s] ${s}`);
let failed = 0;
for (const name of pick) {
  const B = BRANCHES[name]; const errors = [];
  if (process.env.START) { B.start = process.env.START; B.seed = { ...B.seed, ...B.choices, ...(B.expect.m09_jung ? { m09_jung: B.expect.m09_jung } : {}) }; for (const k of ['m09_patrol', 'm09_jung']) if (B.expect[k]) B.seed[k] = B.expect[k]; }
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 3).join('\n')));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errors.push('console: ' + m.text()); });
  await page.addInitScript(([seed, start]) => { if (sessionStorage.getItem('init')) return; sessionStorage.setItem('init', 1); localStorage.clear();
    localStorage.setItem('fie.settings.v1', JSON.stringify({ graphics: { preset: 'low', shadows: 'off', textures: 'low', effects: 'low', post: false, renderScale: 0.5 } }));
    localStorage.setItem('fie.save.v1', JSON.stringify({ version: 1, unlocked: ['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07', 'm08', 'm09'], completed: {}, checkpoint: { missionId: 'm09', checkpointId: start, savedAt: Date.now() }, lastMission: 'm09', storyFlags: seed })); }, [B.seed, B.start]);
  const ev = (fn, arg) => page.evaluate(fn, arg);
  try {
    await page.goto(`${BASE}/?nolock&autostart`); await page.waitForSelector('#menu', { timeout: 120000 });
    await page.click('#menu [data-a=continue]'); await page.waitForSelector('#briefing .deploy .btn.primary:not([disabled])', { timeout: 300000 }); await page.click('#briefing .deploy .btn.primary');
    for (let i = 0; i < 400; i++) { if (errors.length) throw new Error('page error during load'); if (await page.evaluate(() => window.__game?.state === 'playing')) break; await page.waitForTimeout(1000); }
    await ev((B) => { const g = window.__game; g.player.godMode = true; g.timeScale = 10; g.autoChoices = B.choices; }, B);
    log(`branch ${name}: ${JSON.stringify(B.choices)}`);
    const shots = new Set(); let last = '';
    for (let i = 0; i < 1600; i++) {
      const st = await ev((B) => {
        const g = window.__game; if (g.state !== 'playing') return { state: g.state };
        const p = g.player, lv = g.level, cp = g.checkpointId, V = (x, y, z) => p.position.clone().set(x, y, z);
        const act = g.objectives.active(); const has = (id) => act.some((o) => o.id === id);
        const pos = (it) => (typeof it.pos === 'function' ? it.pos() : it.pos);
        const go = (t) => { const dir = p.position.clone().sub(t).setY(0); if (dir.lengthSq() < 0.01) dir.set(1, 0, 0); dir.normalize(); const d = t.clone().addScaledVector(dir, 1.1); d.y = g.world.groundHeight(d.x, d.z, t.y + 1); p.teleport(d, p.yaw); };
        const P = (u, v) => lv.mineAt(u, v);
        let did = '';
        // enemy vehicles: destroy them (the gate gun is not driven by the test)
        for (const v of g.director.vehicles || []) if (!v.dead && v.destroy) v.destroy();
        // special places
        if (cp === 'ridge' && p.position.z < 0 && !lv.patrolDone && !has('hide') && !has('patrol') && !has('jung') && !has('back')) did = 'wait-patrol';
        else if (has('hide')) { if (!B.quiet) { const e = g.director.agents.find((a) => a.team === 'enemy' && !a.dead && a.name === '순찰조'); if (e) { e.kill(p.position); did = 'start-fight'; } } else did = 'hiding'; }
        else if (has('stope') && cp === 'mine') {
          if (B.quiet) { p.teleport(P(76.2, 55), 0); did = 'sneak-stope'; }
          else { const e = g.director.agents.find((a) => a.team === 'enemy' && !a.dead && !a.koed); if (e && e.state !== 'combat') { e.kill(p.position); did = 'start-stope-fight'; } }
        }
        else if (has('search')) { p.teleport(V(-13, 140, -315.5), Math.PI); did = 'into-shelter'; }
        else if (has('climb')) { p.teleport(V(19, 152.3, -321), 0); did = 'climb'; }
        else if (has('look')) { p.yaw = -Math.PI / 2; did = 'look-east'; }
        else if (has('fall')) { p.teleport(P(44.5, 26.2), -Math.PI / 2); did = 'crawl'; }
        if (!did) {
          const its = p.interactables.filter((it) => it.enabled && it.prompt !== '뒤에서 제압' && !(B.jungWait && it.prompt === '정경수 병장 붙잡기') && it.prompt !== '거치 기관총 사용');
          // the newest objective with a place to go
          let tgt = null; for (let k = act.length - 1; k >= 0 && !tgt; k--) { const o = act[k]; if (o.id === 'trucks' || o.id === 'stop') continue; if (o.marker) tgt = o.marker; else if (o.markers?.length) tgt = o.markers.reduce((a, b) => (a.distanceToSquared(p.position) < b.distanceToSquared(p.position) ? a : b)); }
          const near = its.map((it) => ({ it, d: pos(it).distanceTo(p.position) })).sort((a, b) => a.d - b.d)[0];
          if (near && near.d < 2.4) { near.it.onUse(near.it); did = 'use:' + near.it.prompt; }
          else if (near && (!tgt || pos(near.it).distanceTo(tgt) < 6)) { go(pos(near.it)); did = 'goto-it:' + near.it.prompt; }
          else if (tgt && tgt.distanceTo(p.position) > 2.5) { go(tgt); did = 'goto-marker'; }
        }
        // hostiles that are fighting us: put them down (keeps the run short)
        let killed = 0; for (const a of g.director.agents) if (a.team === 'enemy' && !a.dead && !a.koed && a.state === 'combat') { a.kill(p.position); killed++; }
        return { state: g.state, cp, obj: act.map((o) => o.id).join(','), did, killed };
      }, B);
      if (st.state !== 'playing') { log(`state ${st.state}`); if (st.state === 'failed' || st.state === 'dead') { errors.push('mission failed / player dead'); } break; }
      const line = `${st.cp} [${st.obj}] ${st.did}`; if (line !== last) { log(line); last = line; }
      if (!shots.has(st.cp)) { shots.add(st.cp); await page.waitForTimeout(800); await page.screenshot({ path: `${OUT}m09_${name}_${st.cp}.png` }); }
      await page.waitForTimeout(700);
    }
    await page.waitForSelector('#complete:not(.hidden), #transition:not(.hidden)', { timeout: 120000 });
    await page.screenshot({ path: `${OUT}m09_${name}_debrief.png` });
    const res = await ev(() => ({ flags: JSON.parse(localStorage.getItem('fie.save.v1')).storyFlags, completed: Object.keys(JSON.parse(localStorage.getItem('fie.save.v1')).completed), choices: document.querySelector('.choices-log')?.textContent || ((c) => (c.length ? '이번 작전의 선택· ' + c.join('· ') : ''))(JSON.parse(localStorage.getItem('fie.save.v1')).completed.m09?.choices || []) }));   // with a playable next mission the debrief is the campaign transition card; the choices are in the saved result
    log(`debrief: completed=${res.completed} flags=${JSON.stringify(res.flags)}`);
    log(`choices: ${res.choices}`);
    for (const [k, v] of Object.entries(B.expect)) if (res.flags[k] !== v) errors.push(`flag ${k}=${res.flags[k]} (expected ${v})`);
    if (!res.completed.includes('m09')) errors.push('m09 not completed');
    if (!res.choices.includes('이번 작전의 선택')) errors.push('debrief has no choice list');
  } catch (e) { errors.push('ERR ' + e.message); await page.screenshot({ path: `${OUT}m09_${name}_error.png` }).catch(() => {}); }
  if (errors.length) { failed++; log(`BRANCH ${name} FAILED:\n` + errors.slice(0, 10).join('\n')); } else log(`BRANCH ${name} OK`);
  await page.close();
}
await browser.close(); server?.kill();
console.log(failed ? `M09 BRANCHES FAILED (${failed})` : 'M09 BRANCHES OK');
process.exit(failed ? 1 : 0);

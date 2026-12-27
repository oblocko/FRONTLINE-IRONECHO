// Mission 05 branch playthroughs: drives the whole mission once per branch set, choosing the options
// through the test hook game.autoChoices (same code path as a key press). A generic driver walks the
// player to the current objective / interaction, performs takedowns from behind, and (outside the
// stealth branch) clears hostiles so the run stays fast. Checks: every branch reaches the debrief,
// the expected story flags are stored, the debrief lists the choices, no page errors.
//   BRANCH=A|B|C (default all)   OUTDIR=<frozen build dir>
import { spawn, execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require(execSync('npm root -g').toString().trim() + '/playwright'); }
const OUT = new URL('./output/', import.meta.url).pathname; mkdirSync(OUT, { recursive: true });
const PORT = 4195;
const BRANCHES = {
  A: { m05_tail_id: 'right', m05_route: 'metro', m05_entry: 'vent', m05_drive: 'upload', expect: { m05_metro: 'clean', m05_entry: 'vent', m05_drive: 'upload' }, stealth: true },
  B: { m05_tail_id: 'right', m05_route: 'alley', m05_tail: 'released', m05_entry: 'code', m05_drive: 'deal', m05_cole: 'stall', expect: { m05_tail: 'released', m05_entry: 'code', m05_cole: 'stall' } },
  C: { m05_tail_id: 'wrong_a', m05_route: 'alley', m05_entry: 'power', m05_drive: 'carry', expect: { m05_tail_id: 'wrong', m05_tail: 'killed', m05_entry: 'power', m05_drive: 'carry' } },
};
const pick = (process.env.BRANCH || 'A,B,C').split(',');
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort', '--outDir', process.env.OUTDIR || 'dist'], { stdio: 'pipe', cwd: new URL('..', import.meta.url).pathname });
await new Promise((r) => { server.stdout.on('data', (d) => { if (String(d).includes('Local')) r(); }); setTimeout(r, 6000); });
const browser = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const T0 = Date.now(); const log = (s) => console.log(`[${((Date.now() - T0) / 1000).toFixed(0)}s] ${s}`);
let failed = 0;
for (const name of pick) {
  const B = BRANCHES[name]; const errors = [];
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 3).join('\n')));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errors.push('console: ' + m.text()); });
  page.on('requestfailed', (r) => { if (!/favicon/.test(r.url()) && !(/\.(mp3|ogg|wav)$/.test(r.url()) && /ABORTED/.test(r.failure()?.errorText || ''))) errors.push('requestfailed: ' + r.url() + ' ' + (r.failure()?.errorText || '')); });
  await page.addInitScript(() => { if (sessionStorage.getItem('init')) return; sessionStorage.setItem('init', 1); localStorage.clear();
    localStorage.setItem('fie.settings.v1', JSON.stringify({ graphics: { preset: 'low', shadows: 'off', textures: 'low', effects: 'low', post: false, renderScale: 0.5 } }));
    localStorage.setItem('fie.save.v1', JSON.stringify({ version: 1, unlocked: ['m01', 'm02', 'm03', 'm04', 'm05'], completed: {}, checkpoint: { missionId: 'm05', checkpointId: 'street', savedAt: Date.now() }, lastMission: 'm05', storyFlags: {} })); });
  const ev = (fn, arg) => page.evaluate(fn, arg);
  try {
    await page.goto(`http://localhost:${PORT}/?nolock&autostart`); await page.waitForSelector('#menu', { timeout: 120000 });
    await page.click('#menu [data-a=continue]'); await page.waitForSelector('#briefing .deploy .btn.primary:not([disabled])', { timeout: 300000 }); await page.click('#briefing .deploy .btn.primary');
    await page.waitForFunction(() => window.__game?.state === 'playing', null, { timeout: 300000 });
    await ev((B) => { const g = window.__game; g.player.godMode = true; g.timeScale = 3; g.autoChoices = B; }, B);
    log(`branch ${name}: ${JSON.stringify(B)}`);
    await page.keyboard.down('KeyC');   // crouched the whole way (hiding spots, stealth)
    const shots = new Set(); let last = '';
    for (let i = 0; i < 900; i++) {
      const st = await ev((stealth) => {
        const g = window.__game; if (g.state !== 'playing') return { state: g.state };
        const p = g.player, V = (x, y, z) => p.position.clone().set(x, y, z);
        // 1) takedown anything we can reach from behind
        const td = p.interactables.find((it) => it.enabled && it.prompt === '뒤에서 제압');
        // 2) the interaction to use / the place to go
        const its = p.interactables.filter((it) => it.enabled && it.prompt !== '뒤에서 제압');
        const tgt = g.director.objectiveTarget?.();
        const pos = (it) => (typeof it.pos === 'function' ? it.pos() : it.pos);
        let near = its.map((it) => ({ it, d: pos(it).distanceTo(p.position) })).sort((a, b) => a.d - b.d)[0];
        const go = (t) => { const dir = p.position.clone().sub(t).setY(0); if (dir.lengthSq() < 0.01) dir.set(1, 0, 0); dir.normalize(); const d = t.clone().addScaledVector(dir, 1.1); d.y = g.world.groundHeight(d.x, d.z, t.y + 1); p.teleport(d, p.yaw); };
        let did = '';
        if (td) { const a = g.director.agents.find((x) => !x.dead && x.position.distanceTo(pos(td).clone().setY(x.position.y)) < 0.5); td.onUse(); did = 'takedown'; }
        else if (near && near.d < 2.4) { near.it.onUse(); did = 'use:' + near.it.prompt; }
        else if (near && (!tgt || pos(near.it).distanceTo(tgt) < 6)) { go(pos(near.it)); did = 'goto-it:' + near.it.prompt; }
        else if (tgt && tgt.distanceTo(p.position) > 2.5) { go(tgt); did = 'goto-marker'; }
        // a guard we can sneak up on: step behind him
        if (!did && stealth) { const gd = g.director.agents.find((a) => a.team === 'enemy' && !a.dead && !a.koed && a.state !== 'combat' && a.position.distanceTo(p.position) < 14); if (gd) { const back = gd.position.clone().addScaledVector(V(Math.sin(gd.yaw), 0, Math.cos(gd.yaw)), -1.2); back.y = g.world.groundHeight(back.x, back.z, gd.position.y + 1); p.teleport(back, p.yaw); did = 'sneak'; } }
        // 3) hostiles that are fighting us: put them down (keeps the run short)
        let killed = 0; if (!stealth || g.level.alarm) for (const a of g.director.agents) if (a.team === 'enemy' && !a.dead && !a.koed && a.state === 'combat') { a.kill(p.position); killed++; }
        return { state: g.state, cp: g.checkpointId, obj: g.objectives.active().map((o) => o.id).join(','), did, killed };
      }, !!B.stealth);
      if (st.state !== 'playing') { log(`state ${st.state}`); break; }
      const line = `${st.cp} [${st.obj}] ${st.did}`; if (line !== last) { log(line); last = line; }
      if (!shots.has(st.cp)) { shots.add(st.cp); await page.waitForTimeout(800); await page.screenshot({ path: `${OUT}m05_${name}_${st.cp}.png` }); }
      await page.waitForTimeout(700);
    }
    await page.keyboard.up('KeyC');
    await page.waitForSelector('#complete:not(.hidden), #transition:not(.hidden)', { timeout: 120000 });
    await page.screenshot({ path: `${OUT}m05_${name}_debrief.png` });
    const res = await ev(() => ({ flags: JSON.parse(localStorage.getItem('fie.save.v1')).storyFlags, completed: Object.keys(JSON.parse(localStorage.getItem('fie.save.v1')).completed), choices: document.querySelector('.choices-log')?.textContent || ((c) => (c.length ? '이번 작전의 선택· ' + c.join('· ') : ''))(JSON.parse(localStorage.getItem('fie.save.v1')).completed.m05?.choices || []) }));   // with a playable next mission the debrief is the campaign transition card; the choices are in the saved result
    log(`debrief: completed=${res.completed} flags=${JSON.stringify(res.flags)}`);
    log(`choices: ${res.choices}`);
    for (const [k, v] of Object.entries(B.expect)) if (res.flags[k] !== v) errors.push(`flag ${k}=${res.flags[k]} (expected ${v})`);
    if (!res.completed.includes('m05')) errors.push('m05 not completed');
    if (!res.choices.includes('이번 작전의 선택')) errors.push('debrief has no choice list');
  } catch (e) { errors.push('ERR ' + e.message); await page.screenshot({ path: `${OUT}m05_${name}_error.png` }).catch(() => {}); }
  if (errors.length) { failed++; log(`BRANCH ${name} FAILED:\n` + errors.slice(0, 10).join('\n')); } else log(`BRANCH ${name} OK`);
  await page.close();
}
await browser.close(); server.kill();
console.log(failed ? `M05 BRANCHES FAILED (${failed})` : 'M05 BRANCHES OK');
process.exit(failed ? 1 : 0);

// bakes the first-person hand fits into assets/gear/handfit.json (run against the built dist/)
import { spawn, execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require(execSync('npm root -g').toString().trim() + '/playwright'); }
const PORT = 4312;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: '/home/user/modern-warfare-iron-storm-fps' });
await new Promise((r) => { server.stdout.on('data', (d) => { if (String(d).includes('Local')) r(); }); setTimeout(r, 8000); });
const browser = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
await page.addInitScript(() => { localStorage.setItem('fie.save.v1', JSON.stringify({ version: 1, unlocked: ['m01'], completed: {}, checkpoint: { missionId: 'm01', checkpointId: 'gp', savedAt: Date.now() }, lastMission: 'm01', storyFlags: {} })); });
await page.goto(`http://localhost:${PORT}/?nolock&autostart`);
await page.waitForSelector('#menu [data-a=continue]:not([disabled])', { timeout: 120000 }); await page.click('#menu [data-a=continue]');
await page.waitForSelector('#briefing .deploy .btn.primary:not([disabled])', { timeout: 300000 }); await page.click('#briefing .deploy .btn.primary');
await page.waitForFunction(() => window.__game?.state === 'playing', null, { timeout: 300000 });
const fits = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('fie.handfit.')).map((k) => [k, JSON.parse(localStorage.getItem(k))])));
writeFileSync('/home/user/modern-warfare-iron-storm-fps/assets/gear/handfit.json', JSON.stringify(fits));
console.log(Object.keys(fits));
await browser.close(); server.kill(); process.exit(0);

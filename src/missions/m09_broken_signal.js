// MISSION 09 — BROKEN SIGNAL (끊어진 신호)
// POV: 한민재 이병. 2029-03-24 16:20 → 18:50 KST, 가령산 (fictional), Gangwon mountains. Snowstorm, then a clear night.
//
// The squad's truck is stuck on the pass of route 31. A data order arrives on its radio — "[작전명령 0324-17]: the enemy
// holds the Garyeong radio relay and is directing artillery onto the route 31 evacuation column; destroy it". Jung's
// mother and sister are on that road. The order's header says it came through the relay at 15:52. Up the ridge in a
// whiteout, a KPA patrol at the old knoll, the summit compound, the relay operator hiding in the battery room, the
// generator, the NMS log: the relay was dead from 14:09 to 16:51. Nothing passed through it. The link to battalion is
// brought back on the tower; Lee Seo-yeon answers. An enemy column comes up the access road to take the relay intact.
// The avalanche, the old mine, a wounded KPA soldier whose unit got the mirror order at the same minute.
//
// Carries: m03_choice (stay / follow) → Yoon's line about the bridge.
// New decisions:
//   ① the order                m09_side   verify (go and check first: Jung takes point alone and is lost in the whiteout)
//                                          order  (do as ordered: Jung carries the charges and rigs the tower)
//   ② the relay               m09_relay  blow (Jung's charges, the tower falls, the link dies) / live (Seo-yeon locks it remotely)
//   ③ the wounded KPA soldier  m09_pow    take (lift the prop, he walks out with the squad) / leave (water and dressings)
// Recorded: m09_patrol quiet / fight · m09_jung minjae / yoon (order branch) · m09_stope quiet / fight
import * as THREE from 'three';
import { GaryeongRelay, GR, ridgeX, heightAt } from '../world/levels/GaryeongRelay.js';
import { events } from '../core/Events.js';
import { saves } from '../core/SaveSystem.js';
import { keyName } from '../player/Player.js';
import { setEnemyMix } from '../ai/CharacterLib.js';
import { MountedWeapon } from '../gameplay/MountedWeapon.js';
import { EnemyVehicle } from '../gameplay/EnemyVehicle.js';
import { V, attackOrder, interact, choose, flag, giveLoadout, squadFollow } from './common.js';
import { fade, takedowns } from './stealth.js';

export const TEXTURES = ['concrete', 'asphalt', 'metal', 'paintedMetal', 'rock', 'snowground', 'wood', 'dirt', 'corrugated', 'sandbag', 'fabric'];
export const PROPS = ['Barrel_01', 'Barrel_02'];
const rand = (a, b) => a + Math.random() * (b - a);
const k = (game, a) => `<kbd>${keyName(game.input.binding(a))}</kbd>`;
const facing = (dx, dz) => Math.atan2(-dx, -dz);
const Y = GR.SUMMIT;
const G = (x, z, dy = 0) => V(x, heightAt(x, z) + dy, z);            // a point on the ground
const R = (z, dx = 0, dy = 0) => G(ridgeX(z) + dx, z, dy);            // a point on the ridge line
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const eastLip = (z) => 7 + 62 * smooth(-200, -268, z) * (1 - smooth(-345, -372, z));
const side = () => flag('m09_side', 'verify');
const relay = () => flag('m09_relay', 'live');

export function EPILOGUE() {
  const f = saves.data.storyFlags; const out = [];
  out.push('3월 24일 18시 30분, 국도 31호선 피난 행렬의 선두가 가령 고개를 넘었다. 그날 밤 그 길에는 포탄이 한 발도 떨어지지 않았다.');
  if (f.m09_relay === 'blow') out.push('가령 중계소의 탑은 북동쪽 사면에 누운 채 봄을 맞았다. 3대대가 대대와 다시 이어진 것은 이틀 뒤였다.');
  else out.push('가령 중계소는 그날 밤부터 대대 지휘통제실의 원격 잠금 아래 있었다. 적은 장비를 만졌지만, 아무것도 내보내지 못했다.');
  out.push('이서연 중위의 보고서에는 같은 시각, 같은 형식으로 남과 북의 군 무선망에 각각 들어간 두 개의 명령이 나란히 실렸다. 내용만 서로를 향해 거꾸로였다.');
  if (f.m09_pow === 'take') out.push('갱도에서 데리고 나온 북한군 전사는 포로 심문에서 자기 중대가 받은 명령문을 한 글자도 틀리지 않고 적었다. 그 종이는 보고서의 마지막 장이 되었다.');
  else out.push('사갱 공구실에 남겨진 북한군 전사의 위치는 대대를 통해 적십자 채널로 전달되었다. 그 뒤의 일은 기록에 없다.');
  if (f.m09_side === 'order' && f.m09_jung === 'minjae') out.push('정경수 병장은 그날 일을 아무에게도 말하지 않았다. 한민재의 손목에 남은 멍도 그랬다.');
  else if (f.m09_side === 'order') out.push('윤태호 중사는 그날 밤 기록에 "폭약 설치 보류 — 분대장 판단"이라고만 적었다.');
  else out.push('능선에서 길을 잃었던 정경수 병장은 그 뒤로 화이트아웃 속에서 한 번도 앞장서지 않았다. 전신주를 세는 사람은 이제 한민재였다.');
  out.push('정경수의 어머니와 여동생은 다음 날 아침 원주 임시 대피소에서 그의 전화를 받았다. 전역까지는 아직 27일이 남아 있었다.');
  return out.join(' ');
}

// ---------------------------------------------------------------------------------------------
function minjae(game) { giveLoadout(game, { grenades: 2 }); }
function put(game, a, pos, yaw = null) {
  if (!a) return; a.actor.root.position.set(pos.x, game.world.groundHeight(pos.x, pos.z, pos.y + 1.2), pos.z); a._placed = true; a.path = null;
  if (yaw !== null) { a.yaw = yaw; a.actor.root.rotation.y = yaw; }
}
function squad(game) {
  const d = game.director, s = game.squad;
  if (!s.yoon) { s.yoon = d.spawn({ team: 'friendly', name: '윤태호', pos: V(0, 0, 0), invulnerable: true, accuracy: 1.2, followOffset: V(-2.2, 0, 2.5) }); game.dialogue.bindSpeaker('yoon', s.yoon); }
  if (!s.jung) { s.jung = d.spawn({ team: 'friendly', name: '정경수', pos: V(0, 0, 0), invulnerable: true, accuracy: 1.15, followOffset: V(2.2, 0, 3) }); game.dialogue.bindSpeaker('jung', s.jung); }
  return s;
}
// 구민석 하사: the relay operator, a leg wound, no rifle
function guAt(game, pos, { sit = false } = {}) {
  const lv = game.level;
  if (!lv.gu) { lv.gu = game.director.spawn({ team: 'friendly', name: '구민석', pos: pos.clone(), invulnerable: true, weapon: false, followOffset: V(0, 0, 4.5) }); lv.gu.setPassive(true); lv.gu.limp = true; game.dialogue.bindSpeaker('gu', lv.gu); game.squadList.push({ id: 'gu', rank: 'SSG', name: '구민석 (중계소 운용반)', status: '부상' }); }
  put(game, lv.gu, pos); if (sit) lv.gu.pose('sit'); else { lv.gu.unpose(); lv.gu.hold(lv.gu.position.clone()); }
  return lv.gu;
}
const kpa = (game, pos, extra = {}) => game.director.spawn({ team: 'enemy', faction: 'kpa', pos, accuracy: 0.85, state: 'idle', visionRange: 45, ...extra });
async function clear(game, m, id, text, list, { timeout = 900 } = {}) {
  game.objectives.add(id, text, { count: list.length });
  let done = 0;
  m.every(() => { const live = list.filter((e) => !e.dead && !e.koed); const n = list.length - live.length; if (n > done) { game.objectives.progress(id, n - done); done = n; } if (!live.length) return false; game.objectives.setMarkers(id, live.map((e) => e.position.clone().setY(e.position.y + 2.1))); });
  await m.until(() => list.every((e) => e.dead || e.koed), timeout);
  for (const e of list) if (!e.dead && !e.koed) e.kill(game.player.position);
  game.objectives.complete(id);
}
function bar(game, m, label) {
  const el = document.createElement('div'); el.className = 'stealth-meter'; el.innerHTML = `<div class="lbl">${label}</div><div class="bar"><i></i></div><div class="st"></div>`;
  const used = new Set([...game.ui.hud.querySelectorAll('.stealth-meter')].map((e) => e.dataset.slot)); let slot = 0; while (used.has(String(slot))) slot++;
  el.dataset.slot = slot; el.style.top = `${92 + slot * 54}px`;
  game.ui.hud.appendChild(el);
  const off = m.bind(() => el.remove());
  return { set(v, txt = '', cls = '') { el.querySelector('i').style.width = `${Math.round(Math.max(0, Math.min(1, v)) * 100)}%`; el.querySelector('.st').textContent = txt; el.classList.toggle('warn', cls === 'warn'); el.classList.toggle('danger', cls === 'danger'); }, remove() { el.remove(); off(); } };
}
function seeRate(game, e, R0, fov = 0.45) {
  const p = game.player; if (e.dead || e.koed || e.removed) return 0;
  const eye = e.eyePos(new THREE.Vector3()), tp = p.chestPos(new THREE.Vector3()); const d = eye.distanceTo(tp);
  const RR = R0 * (p.flashOn ? 1.7 : 1); if (d > RR) return 0;
  const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw); const tx = tp.x - eye.x, tz = tp.z - eye.z; const cosA = (tx * fx + tz * fz) / Math.max(0.01, Math.hypot(tx, tz));
  if (cosA < fov && d > 2.5) return 0;
  if (!game.world.lineOfSight(eye, tp)) return 0;
  return (1 - d / RR) * (p.crouching ? 0.45 : 1) * (p.sprinting ? 2 : p.speed > 0.6 ? 1.2 : 0.75) * (d < 5 ? 2.6 : 1) * 1.15;
}
function detector(game, m, label, sources, onSpot) {
  const b = bar(game, m, label); const st = { v: 0, spotted: false, done: false, stop() { st.done = true; b.remove(); } };
  m.every((dt) => {
    if (st.done) return false;
    let rate = 0, msg = ''; for (const s of sources) { const r = s(dt); if (r) { rate += r.rate ?? r; if ((r.rate ?? r) > 0 && r.msg) msg = r.msg; } }
    st.v = rate > 0 ? Math.min(1, st.v + rate * dt) : Math.max(0, st.v - dt * 0.22);
    b.set(st.v, rate > 0 ? (st.v > 0.75 ? '발각 직전!' : msg || '누군가 이쪽을 보고 있다') : st.v > 0.05 ? '의심이 가라앉는 중' : '눈에 띄지 않음', st.v > 0.75 ? 'danger' : st.v > 0.35 ? 'warn' : '');
    if (st.v >= 1 && !st.spotted) { st.spotted = true; onSpot?.(); }
  });
  st.bump = (v) => { st.v = Math.min(1, st.v + v); };
  return st;
}
// unsuppressed shots give you away
function onShots(game, m, fn) { let last = game.weapons.lastShot; m.every(() => { const s = game.weapons.lastShot; if (s && s !== last) { last = s; if (fn(s) === false) return false; } }); }
// a paper / screen on the HUD: the radio order, the NMS log
function card(game, m, html, { cls = '' } = {}) {
  const el = document.createElement('div'); el.className = `doc-card ${cls}`;
  el.style.cssText = 'position:absolute;left:4%;top:18%;max-width:min(520px,88vw);padding:16px 18px;background:rgba(8,12,10,0.86);border:1px solid rgba(140,220,160,0.35);color:#cfe8d4;font:14px/1.55 ui-monospace,Menlo,Consolas,monospace;white-space:pre-wrap;letter-spacing:0.01em;box-shadow:0 8px 30px rgba(0,0,0,0.5);pointer-events:none;opacity:0;transition:opacity .6s';
  el.innerHTML = html; game.ui.hud.appendChild(el); requestAnimationFrame(() => { el.style.opacity = '1'; });
  const off = m.bind(() => el.remove());
  return { el, remove() { el.style.opacity = '0'; setTimeout(() => el.remove(), 700); off(); } };
}
function barks(game, m, { until = () => false, lines = null } = {}) {
  let t = 4;
  m.every((dt) => {
    if (until()) return false; t -= dt; if (t > 0) return; t = 6 + Math.random() * 6;
    if (!game.director.enemies().some((e) => e.state === 'combat')) return;
    const L = lines || [['yoon', '엄폐하고 쏴!'], ['jung', '사격 중!'], ['yoon', '왼쪽, 막사 모퉁이!'], ['jung', '재장전! 엄호!'], ['enemy', '저기다, 저 모래주머니 뒤!'], ['enemy', '수류탄!']];
    const l = L[Math.floor(Math.random() * L.length)]; game.dialogue.bark(l[0], l[1]);
  });
}
// a low wind-borne roar (the avalanche, the generator room) on the ambient bus
function noiseLoop(game, m, { freq = 300, gain = 0.15 } = {}) {
  const a = game.audio; if (!a.ready || !a.ctx) return { set() {}, stop() {} };
  const c = a.ctx; const n = a.noiseSrc(a.brown); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = freq; const gg = c.createGain(); gg.gain.value = gain;
  n.connect(lp).connect(gg); a.route(gg, null, { bus: 'amb' }); n.start();
  const st = { set(v, f) { gg.gain.value = v; if (f) lp.frequency.value = f; }, stop() { try { n.stop(); } catch {} } }; m.bind(() => st.stop()); return st;
}
// the cornice on the east side of the ridge: a crack, then it goes
function hazards(game, m) {
  const p = game.player, lv = game.level; let warnT = 0;
  m.every((dt) => {
    if (game.state !== 'playing' || !p.alive || lv.noHazard || lv.area !== 'mtn') return;
    const z = p.position.z; if (z > 190 || z < -205) return;
    const d = p.position.x - ridgeX(z) - eastLip(z);
    warnT -= dt;
    if (d > 1.5 && warnT <= 0) { warnT = 6; game.audio.click(0.5, 120, 0.25); p.addShake?.(0.15); game.ui.hint('발밑에서 눈이 갈라지는 소리 — <b>처마눈</b>. 서쪽, 전신주 쪽으로 물러나라', 4); if (!lv.corniceTold) { lv.corniceTold = true; game.dialogue.bark('yoon', '민재! 동쪽으로 붙지 마! 그 밑은 허공이다!'); } }
    if (d > 5) { p.godMode = false; game.audio.click(0.8, 90, 0.4); game.failMission('처마눈이 무너졌습니다', '능선 동쪽 끝은 눈으로 덮인 허공이다 — 전신주가 선 서쪽으로 걸어라'); return false; }
  });
}

export async function build(game) {
  setEnemyMix({ kpa: 0.75, kpa_sf: 0.15, kpa_officer: 0.1 });
  const lv = new GaryeongRelay(game); game.level = lv; await lv.build();
  Object.assign(lv.wx, { fog: 0.03, snow: 1, wind: 0.75, dusk: 0, clear: 0, white: 0.3 }); lv.setWeather({ ...lv.wx });
  game.director.visionRange = 45;
  game.squad = {}; squad(game);
  game.squadList = [{ id: 'yoon', rank: 'SSG', name: '윤태호', status: '' }, { id: 'jung', rank: 'SGT', name: '정경수', status: '' }];
  game.audio.startWind(0.2);
  const d = game.director;
  game.mission.every(() => {
    const p = game.player.position;
    for (const a of d.agents) if (a.team === 'enemy' && a.dead && a.ammoDrop === undefined) a.ammoDrop = true;
    for (const a of d.agents) if (a.ammoDrop && a.dead && a.position.distanceTo(p) < 1.8) { a.ammoDrop = false; const got = game.weapons.addAmmo('rifle', 45); if (got > 0) game.ui.hint(`탄약 +${got}`, 1.5); }
  });
  hazards(game, game.mission);
}

// out of the east portal onto the ledge above the road: a clear night
function toLedge(game) {
  const lv = game.level, p = game.player, E = GR.exitLedge;
  if (lv.onLedge) return; lv.onLedge = true;
  lv.setArea('mtn'); lv.noHazard = true;
  Object.assign(lv.wx, { fog: 0.0035, white: 0, snow: 0, wind: 0.1, dusk: 1, clear: 1 }); lv.setWeather({ ...lv.wx });
  game.audio.startWind(0.06);
  p.teleport(V(E.x - 6.5, E.y, E.z), facing(1, 0));
}
// the state of the summit after the assault (used by the later checkpoints)
function summitAfter(game, { power = false, link = false } = {}) {
  const lv = game.level; lv.setArea('mtn');
  if (power && !lv.power) { lv.setPower(true); lv.genRunning = true; lv.drawTerm('log'); lv.fuelWheel.rotation.z = 1.6; }
  if (link) lv.linkFixed();
}

export const SEGMENTS = [
  // ============ 0. THE PASS: the truck in the ditch, the order ============
  {
    id: 'road',
    async setup(game) {
      minjae(game); const lv = game.level; lv.setArea('mtn');
      const T = GR.truck, s = squad(game);
      game.player.teleport(G(T.x - 2.4, T.z - 4.2), facing(0, 1));
      put(game, s.yoon, G(T.x + 3.6, T.z - 3.4), Math.PI); put(game, s.jung, G(T.x - 5.2, T.z - 3), Math.PI * 0.8);
      game.audio.setMusic('ambient');
    },
    async run(game, m) {
      const lv = game.level, p = game.player, s = squad(game), T = GR.truck;
      s.yoon.hold(s.yoon.position.clone()); s.jung.hold(s.jung.position.clone()); s.yoon.lookAt(p.position); s.jung.lookAt(lv.truckObj.position);
      game.cine.title('BROKEN SIGNAL', '2029. 03. 24  16:20 KST\n강원 산악 지대 · 국도 31호선 가령 고개\n한민재 이병', 7);
      m.spawn(async () => { for (let i = 0; i < 3; i++) { await m.wait(rand(14, 24)); game.audio.distantArtillery?.(); } });
      await m.wait(2);
      await m.talk([
        ['yoon', '민재. 삽. 앞바퀴부터 판다.', {}],
        ['minjae', '예, 알겠습니다.', {}],
        ['jung', '(트럭 옆구리에 기대며) 오늘로 D-28.', {}],
        ['yoon', '전역은 미뤄졌다고 했다, 정경수.', {}],
        ['jung', '미뤄져도 셉니다. 세는 건 제 자유입니다.', {}],
      ]);
      // grunt work: dig both front wheels out of the bank
      game.objectives.add('dig', '앞바퀴 주변 눈 파내기', { count: 2, markers: lv.wheelDig.map((w) => w.clone().setY(w.y + 1)) });
      game.ui.hint(`표시된 바퀴 옆에서 ${k(game, 'interact')} 길게 눌러 눈을 파낸다`, 6);
      const dug = [false, false];
      await Promise.all(lv.wheelDig.map((w, i) => interact(game, { pos: w.clone().setY(w.y + 0.6), prompt: '야전삽으로 눈 파내기', hold: 2.6, radius: 2.2 }).then(() => {
        dug[i] = true; game.objectives.progress('dig'); game.audio.footstep?.('snow', 1); p.addShake?.(0.05);
        game.objectives.setMarkers('dig', lv.wheelDig.filter((_, j) => !dug[j]).map((q) => q.clone().setY(q.y + 1)));
        if (dug.filter(Boolean).length === 1) m.spawn(() => m.say('jung', '체인은 어디 있냐고 묻지 마라. 연서에 두고 왔다.', { priority: 2 }));
      })));
      lv.hide(lv.snowBank); game.objectives.complete('dig');
      // the engine: it turns over, catches, dies
      s.yoon.moveTo(G(T.x + 2.6, T.z - 2.2)); await m.wait(1.4);
      await m.say('yoon', '시동 건다. 물러서.', {});
      for (let i = 0; i < 2; i++) {
        const eng = game.audio.engineLoop?.('truck'); eng?.setPos?.(lv.truckObj.position); eng?.set(0.25, 0.3); await m.wait(1.1); eng?.set(0.12, 0.15); await m.wait(0.6); eng?.stop(); game.audio.click(0.4, 160, 0.15); await m.wait(1.4);
      }
      await m.talk([
        ['jung', '경유가 얼었습니다. 필터에서 젤이 됐을 겁니다.', {}],
        ['yoon', '녹일 시간 없다. 무전기는.', {}],
        ['minjae', '…대대도, 중대도 응답이 없습니다. 오후 내내 그랬습니다.', {}],
      ]);
      // the order comes in on the truck's radio: a data burst and a printed header
      await m.wait(1);
      for (let i = 0; i < 6; i++) { game.audio.click(0.18, 2400 - i * 180, 0.05); await m.wait(0.12); }
      await m.say('minjae', '데이터 수신입니다. 작전명령입니다.', { priority: 3 });
      const order = card(game, m, '<b style="color:#ffd27a">[작전명령 0324-17]  긴급</b>\n발신  7사단 사령부 작전처\n경유  가령 중계소(GR-2)  <b>15:52</b>\n수신  3대대 잔존 병력 전 제대\n\n1. 적이 가령산 무선중계소를 점거, 국도 31호선\n   피난 행렬에 대한 포병 관측·사격 유도에 사용 중.\n2. 인근 가용 병력은 즉시 중계소로 이동,\n   중계 설비 및 안테나탑을 파괴할 것.\n3. 피난 행렬 선두 18:30 가령 고개 통과 예정.\n   시한 엄수.');
      s.yoon.lookAt(p.position); s.jung.moveTo(G(T.x + 0.5, T.z - 3.4)); s.jung.lookAt(p.position);
      await m.talk([
        ['yoon', '(종이를 받아 읽으며) …가령 중계소. 저 위다.', { priority: 3 }],
        ['jung', '31번 국도요.', { priority: 3 }],
        ['jung', '어제 통화했습니다. 엄마랑 수아, 홍천에서 31번 타고 내려간다고.', { priority: 3 }],
        ['yoon', '…그래.', { priority: 3 }],
      ]);
      order.remove();
      const m03 = flag('m03_choice', 'stay');
      await m.talk([
        ['yoon', '한탄강에서도 명령이 하나 날아왔었다. 사단장 직접 명령이라고.', { priority: 3 }],
        ...(m03 === 'follow'
          ? [['yoon', '민재 너는 그때 명령대로 가자고 했지. 틀린 말은 아니었다. 명령이 틀렸을 뿐이지.', { priority: 3 }]]
          : [['yoon', '그때 저건 가짜라고 한 게 민재 너였다.', { priority: 3 }]]),
        ['jung', '이번에도 가짜라는 증거 있습니까. 없잖습니까.', { priority: 3 }],
        ['jung', '확인하는 사이에 포탄이 떨어지면요. 그 길 위에 피난민이 몇 천 명입니다.', { priority: 3 }],
        ['yoon', '진짜라는 증거도 없다. 저 위에 가면 둘 중 하나는 나온다.', { priority: 3 }],
        ['yoon', '민재. 무전은 네가 받았다. 네 생각부터 듣자.', { priority: 3 }],
      ]);
      const pick = await choose(game, m, { flag: 'm09_side', tag: '결정 // 윤태호 중사에게', timeout: 30, fallback: 0, options: [
        { key: 'verify', text: '중계소에 가서 먼저 확인해야 합니다', note: '파괴 여부는 중계소에서 정한다' },
        { key: 'order', text: '명령대로 하는 게 맞다고 생각합니다', note: '정경수 병장이 폭약을 맡는다' },
      ] });
      if (pick === 'verify') {
        await m.talk([
          ['minjae', '…중계소에 가면 송수신 기록이 있을 겁니다. 그걸 먼저 보고 싶습니다.', { priority: 3 }],
          ['jung', '기록 보는 동안 사람이 죽으면, 그건 누가 책임지는데.', { priority: 3 }],
          ['yoon', '내가 진다. 확인하고 결정한다. 폭약은 챙겨. 가방은 민재가 멘다.', { priority: 3 }],
          ['jung', '(대꾸 없이 트럭 화물칸에서 소총을 꺼낸다)', { priority: 2 }],
        ]);
      } else {
        await m.talk([
          ['minjae', '…명령서 형식은 맞습니다. 틀렸다는 근거가 저한테는 없습니다.', { priority: 3 }],
          ['jung', '들었죠, 중사님.', { priority: 3 }],
          ['yoon', '들었다. 명령대로 간다. 폭약은 경수가 맡는다.', { priority: 3 }],
          ['yoon', '다만 터뜨리는 건 내 신호다. 그 전엔 아무것도 하지 마라. 민재는 기관총 탄통.', { priority: 3 }],
          ['jung', '예.', { priority: 2 }],
        ]);
      }
      game.ui.hint(pick === 'verify' ? '폭약 가방을 멨다 — 조금 느려진다' : '기관총 탄통을 들었다 — 조금 느려진다', 4);
    },
  },

  // ============ 1. THE RIDGE: whiteout, the cornice, the patrol at the knoll ============
  {
    id: 'ridge',
    async setup(game) {
      minjae(game); const lv = game.level; lv.setArea('mtn');
      const T = GR.truck, s = squad(game);
      game.player.teleport(G(T.x + 2, T.z - 9), facing(0.2, -1));
      put(game, s.yoon, G(T.x + 4, T.z - 13)); put(game, s.jung, G(T.x + 1, T.z - 12));
    },
    async run(game, m) {
      const lv = game.level, p = game.player, s = squad(game);
      p.speedScale = 0.93; m.bind(() => { p.speedScale = 1; });
      game.audio.setMusic('ambient'); game.audio.startWind(0.26);
      lv.setWeather({ fog: 0.03, snow: 1, wind: 0.8, white: 0.35 });
      squadFollow(game, ['yoon', 'jung']);
      // navigation: a bearing pin some way up the ridge (the compass), moving ahead as you go
      game.objectives.add('ridge', '능선을 따라 가령산 중계소로', { marker: R(120, 0, 2), compassOnly: true });
      let navZ = 120; const nav = m.every(() => { const want = Math.max(-224, Math.min(navZ, p.position.z - 70)); if (want < navZ - 8) { navZ = want; game.objectives.setMarker('ridge', want <= -224 ? GR.overlook.clone().setY(heightAt(GR.overlook.x, GR.overlook.z) + 2) : R(want, -1, 2)); } });
      await m.talk([
        ['yoon', '고개 밑 차단 표지에서 능선으로 오른다. 정상까지 2킬로가 안 된다.', {}],
        ['yoon', '시야가 닫히면 전신주를 따라간다. 전신주는 능선 서쪽에 서 있다. 동쪽은 처마눈이다. 밟으면 끝이다.', {}],
        ['minjae', '예. 서쪽으로 붙겠습니다.', {}],
      ]);
      game.ui.hint('나침반의 방위를 따라 능선을 오른다 — 앞이 안 보이면 <b>전신주</b>를 따라가라', 7);
      // the whiteout closes in on the middle of the ridge and lifts near the top
      m.every(() => {
        const z = p.position.z;
        if (z < 150 && z > -110 && !lv.whiteOn) { lv.whiteOn = true; lv.setWeather({ fog: 0.05, white: 1, wind: 1 }); game.audio.startWind(0.36); }
        if (z < -110 && lv.whiteOn && !lv.whiteOff) { lv.whiteOff = true; lv.setWeather({ fog: 0.03, white: 0.35, wind: 0.7 }); game.audio.startWind(0.24); }
        if (z < -190) { lv.setWeather({ fog: 0.007, white: 0, snow: 0.35, wind: 0.35 }); game.audio.startWind(0.12); return false; }
      });
      m.spawn(async () => { await m.until(() => p.position.z < 150, 900); await m.say('jung', '전신주 몇 번째냐.', { priority: 2 }); await m.say('minjae', '일곱 번째입니다.', { priority: 2 }); });

      // ---- the branch in the whiteout ----
      if (side() === 'verify') {
        // Jung takes point alone; past the scoured stretch (no stakes, a pole down) he loses the line
        await m.until(() => p.position.z < 125, 900);
        await m.talk([
          ['jung', '이 속도면 18시 30분 넘습니다. 제가 먼저 가서 길 봅니다.', { priority: 3 }],
          ['yoon', '정경수. 대열 유지해.', { priority: 3 }],
          ['jung', '전신주만 따라가면 된다면서요.', { priority: 3 }],
        ]);
        const J = s.jung; J.setPassive(true); J.moveTo(R(40, -2), { run: true });
        await m.until(() => p.position.z < 70 || J.position.z < 50, 60);
        // out of sight in the white: he is somewhere down the west slope below the pole that is down
        const lost = G(ridgeX(8) - 34, 8); put(game, J, lost); J.hold(lost.clone()); J.pose('sit');
        const glow = lv.glow(lost.clone().setY(lost.y + 1.1), 0xff2a10, 2.6); m.bind(() => { glow.parent?.remove(glow); });
        m.every(() => { glow.visible = lv.area === 'mtn' && Math.sin(m.time * 4) > -0.2; });
        await m.until(() => p.position.z < 46, 900);
        s.yoon.hold(R(44, -1)); s.yoon.lookAt(R(0));
        await m.talk([
          ['yoon', '정경수. …경수, 응답해.', { radio: true, priority: 3 }],
          ['jung', '…여기, 전신주 쓰러진 데까지는 왔습니다. 거기서 말뚝이 안 보여서— 왼쪽으로 내려온 것 같습니다.', { radio: true, priority: 3 }],
          ['jung', '아무것도 안 보입니다. 위도 아래도 하얗습니다.', { radio: true, priority: 3 }],
          ['yoon', '그 자리에서 움직이지 마. 적색 경광봉 켜고 흔들어.', { radio: true, priority: 3 }],
          ['yoon', '민재. 나는 여기서 전신주를 지킨다. 방위 따라 내려가서 데려와. 불빛 안 보이면 바로 돌아와.', { priority: 3 }],
          ['minjae', '예, 다녀오겠습니다.', { priority: 3 }],
        ]);
        game.objectives.add('jung', '정경수 병장 찾기 — 방위를 따라 서쪽 사면으로', { marker: lost.clone().setY(lost.y + 2), compassOnly: true });
        game.ui.hint('나침반의 붉은 핀 방향으로 — 경광봉 불빛을 찾아라', 6);
        await interact(game, { pos: lost.clone().setY(lost.y + 0.8), prompt: '정경수 병장 부축', hold: 1.2, radius: 2.4 });
        game.objectives.complete('jung');
        J.unpose(); J.setPassive(false); J.follow(p, V(1.4, 0, 2.2));
        await m.talk([
          ['jung', '(손을 잡고 일어서며) …막내가 찾으러 왔네.', { priority: 3 }],
          ['minjae', '전신주가 위쪽 40미터 거리에 있습니다. 중사님이 거기 계십니다.', { priority: 3 }],
          ['jung', '…그래. 앞에 가라.', { priority: 3 }],
        ]);
        game.objectives.add('back', '능선으로 복귀 — 윤태호 중사', { marker: s.yoon.position.clone().setY(s.yoon.position.y + 2.2), compassOnly: true });
        await m.until(() => p.position.distanceTo(s.yoon.position) < 6, 600);
        game.objectives.complete('back');
        await m.talk([
          ['yoon', '앞장설 거면 길은 알고 서라, 정경수.', { priority: 3 }],
          ['jung', '…예.', { priority: 3 }],
          ['yoon', '민재가 앞에서 전신주 센다. 경수는 민재 뒤. 나는 맨 뒤.', { priority: 3 }],
        ]);
        s.yoon.follow(p, V(-1.6, 0, 5.5)); s.jung.follow(p, V(1.4, 0, 2.4));
      } else {
        // Jung keeps the line; at the downed pole he talks about his mother, once
        await m.until(() => p.position.z < 30, 900);
        await m.talk([
          ['jung', '(쓰러진 전신주를 넘으며) 우리 엄마는 운전을 못 해. 수아가 몬다. 면허 딴 지 넉 달.', { priority: 2 }],
          ['minjae', '…눈길이면 천천히 가실 겁니다.', { priority: 2 }],
          ['jung', '천천히 가면 18시 30분에 고개를 넘는다는 얘기지.', { priority: 2 }],
          ['jung', '입대하는 날 엄마가 마지막으로 한 말이 "밥 잘 챙겨 먹어"였다. 그 얘기 하려던 건 아니고.', { priority: 2 }],
        ]);
      }

      // ---- the patrol at the knoll ----
      await m.until(() => p.position.z < -8, 900);
      s.yoon.hold(s.yoon.position.clone()); s.jung.hold(s.jung.position.clone()); s.yoon.script.crouch = true; s.jung.script.crouch = true;
      await m.say('yoon', '멈춰. 엎드려. …앞에 움직임.', { priority: 3 });
      game.audio.setMusic('tension');
      const rx = ridgeX(-46);
      const route = [G(rx - 48, -58), G(rx - 12, -50), G(rx + 1, -44), R(-80, 1), R(-130, 0), R(-190, 0)];
      const patrol = [0, 1, 2, 3].map((i) => kpa(game, G(rx - 62 - i * 2.6, -62 + (i % 2) * 1.4), { name: '순찰조', visionRange: 0.1, patrol: route.map((q) => q.clone().add(V((i % 2) * 1.3, 0, i * 2.4))) }));
      m.bind(() => { for (const e of patrol) if (!e.dead && !e.removed) game.director.remove(e); });
      game.objectives.add('hide', '적 순찰조가 지나갈 때까지 숨어서 대기');
      game.ui.hint(`${k(game, 'crouch')} 앉아서 움직이지 마라 — 눈보라가 시야를 가려 준다`, 6);
      m.spawn(async () => { await m.wait(4); await m.talk([['enemy', '(바람 속에서) …중계소 접수는 끝났다. 남조선 놈들 아직 안 왔소?', { priority: 2 }], ['enemy', '이 눈에 누가 올라오겠소. 빨리 돌고 들어갑시다.', { priority: 2 }]]); });
      let fight = false;
      const startFight = () => {
        if (fight) return; fight = true; lv.alerted = true; game.audio.setMusic('combat');
        for (const e of patrol) if (!e.dead) { e.visionRange = 60; e.patrol = null; e.setPassive(false); }
        attackOrder(game, patrol.filter((e) => !e.dead), p); squadFollow(game, ['yoon', 'jung']);
        m.spawn(() => m.say('yoon', '들켰다! 사격!', { priority: 3 }));
      };
      const det = detector(game, m, '발각 위험', [() => patrol.reduce((sum, e) => sum + seeRate(game, e, lv.white > 0.4 ? 13 : 20), 0)], startFight);
      onShots(game, m, () => { if (fight) return false; det.bump(1); });
      m.every(() => { if (fight) return false; if (patrol.some((e) => e.dead)) { startFight(); return false; } });
      const gone = () => patrol.every((e) => e.dead || e.position.z < -150 || e.position.distanceTo(p.position) > 75);
      await m.until(() => fight || gone(), 140);
      if (fight) {
        det.stop(); game.objectives.complete('hide');
        barks(game, m, { until: () => patrol.every((e) => e.dead) });
        await clear(game, m, 'patrol', '순찰조 제압', patrol, { timeout: 240 });
        await m.talk([
          ['yoon', '…총소리는 위에서도 들었다. 놈들이 기다리고 있을 거다.', { priority: 3 }],
          ['jung', '눈보라에 묻혔을 수도 있습니다.', { priority: 2 }],
          ['yoon', '그렇게 믿고 올라가는 게 제일 위험하다.', { priority: 2 }],
        ]);
      } else {
        det.stop(); game.objectives.complete('hide');
        for (const e of patrol) if (!e.removed) game.director.remove(e);
        await m.talk([
          ['yoon', '…지나갔다. 넷. 중계소 쪽으로 간다.', { priority: 3 }],
          ['jung', '중계소 접수는 끝났다고 했습니다.', { priority: 2 }],
          ['yoon', '"끝났다"는 말이 마음에 걸린다. 언제 시작했는지는 말 안 했지.', { priority: 2 }],
        ]);
      }
      saves.setFlag('m09_patrol', fight ? 'fight' : 'quiet'); lv.patrolDone = true;
      game.audio.setMusic('ambient');
      squadFollow(game, ['yoon', 'jung']);
      // the last of the ridge: the cloud tears open on the overlook
      await m.until(() => p.position.distanceTo(GR.overlook.clone().setY(heightAt(GR.overlook.x, GR.overlook.z))) < 14 || p.position.z < -230, 900);
      nav(); game.objectives.complete('ridge');
      lv.setWeather({ fog: 0.006, white: 0, snow: 0.3, wind: 0.3 });
    },
  },

  // ============ 2. THE SUMMIT: Jung's gun on the rocks, the breach in the wire ============
  {
    id: 'assault',
    async setup(game) {
      minjae(game); const lv = game.level; lv.setArea('mtn');
      Object.assign(lv.wx, { fog: 0.006, white: 0, snow: 0.3, wind: 0.3 }); lv.setWeather({ ...lv.wx });
      const O = GR.overlook, s = squad(game);
      game.player.teleport(G(O.x - 2, O.z + 6), facing(0, -1));
      put(game, s.yoon, G(O.x + 2, O.z + 4)); put(game, s.jung, G(O.x, O.z + 2));
    },
    async run(game, m) {
      const lv = game.level, p = game.player, s = squad(game), O = GR.overlook;
      const alert = lv.alerted || flag('m09_patrol') === 'fight';
      // the defenders
      const E = (x, z, extra = {}, y = Y) => kpa(game, V(x, y, z), extra);
      const nest = [E(GR.mgNest.x - 0.6, GR.mgNest.z, { name: '기관총 사수' }), E(GR.mgNest.x + 0.8, GR.mgNest.z + 0.9)];
      const roof = E(-17, -318, { accuracy: 0.9 }, Y + 3.7);
      const tower = E(22.6, -321.6, { accuracy: alert ? 1 : 0.8 }, Y + GR.plat1 + 0.2);
      const bks = [E(26, -272.5), E(31, -273), E(36.5, -285.5)];
      const south = [E(-6, -259.5), E(12, -263.5)];
      const genG = E(-44, -312.5); const padG = E(-8, -276);
      const defenders = [...nest, roof, tower, ...bks, ...south, genG, padG];
      for (const e of [roof, tower]) e.hold(e.position.clone());
      nest.forEach((e) => { e.hold(e.position.clone()); e.lookAt(V(-120, Y, -290)); });
      if (alert) defenders.push(E(-20, -268), E(16, -278), E(0, -292));
      if (alert) for (const e of defenders) e.visionRange = 60;
      m.bind(() => { /* defenders stay where they fall */ });
      // the reveal
      game.cine.letterbox(true);
      const sy = heightAt(O.x, O.z);
      await game.cine.rail([V(O.x - 4, sy + 3, O.z + 8), V(O.x + 2, sy + 4.5, O.z - 4), V(O.x + 6, sy + 5, O.z - 14)], 7, { lookPoints: [V(0, Y + 8, -300), V(10, Y + 14, -310), V(20, Y + 20, -318)] });
      game.cine.release();
      game.audio.setMusic('tension');
      await m.talk([
        ['yoon', '(쌍안경을 내리며) 정문에 기관총 진지 하나. 모래주머니는 새것이다.', { priority: 3 }],
        ['yoon', '막사 앞에 셋, 통신소 지붕에 하나, 탑 1단 플랫폼에 하나.', { priority: 3 }],
        ['jung', '저 기관총이 정문 접근로를 보고 있습니다. 여기서는 옆구리가 다 보입니다.', { priority: 3 }],
        ['yoon', '경수는 여기서 정문 진지를 잡는다. 민재랑 나는 남쪽 철조망 끊긴 데로 들어간다.', { priority: 3 }],
        ...(alert ? [['yoon', '놈들이 깨어 있다. 지붕이랑 탑부터 봐라.', { priority: 3 }]] : []),
      ]);
      // Jung on the rocks
      const J = s.jung; put(game, J, G(O.x + 1.5, O.z - 3)); J.unpose(); J.setPassive(true); J.hold(J.position.clone()); J.lookAt(V(GR.mgNest.x, Y + 1, GR.mgNest.z)); J.accuracy = 1.35;
      s.yoon.unpose(); s.yoon.setPassive(false); s.yoon.follow(p, V(-1.8, 0, 2.2));
      game.objectives.add('breach', '남쪽 철조망 절단 지점으로', { marker: V((GR.breach.x0 + GR.breach.x1) / 2, Y + 1.2, GR.breach.z + 3) });
      let opened = false;
      const open = () => {
        if (opened) return; opened = true; game.objectives.complete('breach'); game.audio.setMusic('combat');
        // Jung's first burst takes the gate nest
        m.spawn(async () => {
          J.setPassive(false);
          const from = J.position.clone().add(V(0, 1.3, 0));
          for (let i = 0; i < 9; i++) { const tgt = nest[i % 2]; const to = tgt.position.clone().add(V(rand(-0.4, 0.4), 1.1 + rand(-0.3, 0.4), rand(-0.4, 0.4))); game.effects.tracer(from, to); game.audio.shot(from, { enemy: false }); await m.wait(0.09); }
          for (const e of nest) if (!e.dead) e.kill(from);
          await m.say('jung', '정문 진지 정리!', { priority: 3 });
        });
        for (const e of defenders) { if (e.dead) continue; e.visionRange = 70; }
        attackOrder(game, defenders.filter((e) => !e.dead && !nest.includes(e) && e !== roof && e !== tower), p);
        roof.setPassive(false); tower.setPassive(false); roof.state = tower.state = 'combat'; roof.target = tower.target = p;
      };
      m.spawn(async () => {
        await m.until(() => p.position.distanceTo(V(6.7, Y, GR.breach.z)) < 7 || opened, 900);
        if (!opened) { await m.say('yoon', '경수. 열어.', { radio: true, priority: 3 }); open(); }
      });
      // being seen first starts it too
      m.every(() => { if (opened) return false; if (defenders.some((e) => e.state === 'combat' || e.dead)) open(); });
      onShots(game, m, () => { if (opened) return false; open(); });
      await m.until(() => opened, 900);
      barks(game, m, { until: () => defenders.every((e) => e.dead) });
      m.spawn(async () => { await m.wait(10); if (!tower.dead) await m.say('yoon', '탑 위! 1단 플랫폼!', { priority: 3 }); await m.wait(14); if (!roof.dead) await m.say('jung', '통신소 지붕, 아직 하나 있습니다!', { radio: true, priority: 3 }); });
      await clear(game, m, 'clear', '중계소 확보', defenders, { timeout: 600 });
      game.audio.setMusic('ambient');
      await m.talk([
        ['yoon', '확보. …경수, 내려와.', { radio: true, priority: 3 }],
        ['jung', '내려갑니다.', { radio: true, priority: 2 }],
      ]);
      J.setPassive(false); J.moveTo(V(4, Y, -262), { run: true });
      m.spawn(async () => { await m.wait(25); if (J.position.z > -255) put(game, J, V(2, Y, -268)); });
    },
  },

  // ============ 3. THE RELAY: the man in the battery room, the generator, the log ============
  {
    id: 'relay',
    async setup(game) {
      minjae(game); const lv = game.level; summitAfter(game);
      Object.assign(lv.wx, { fog: 0.006, white: 0, snow: 0.3, wind: 0.3 }); lv.setWeather({ ...lv.wx });
      const s = squad(game);
      game.player.teleport(V(-4, Y, -296), facing(-0.6, -1));
      put(game, s.yoon, V(-2, Y, -294)); put(game, s.jung, V(2, Y, -268));
      s.yoon.follow(game.player, V(-1.8, 0, 2.2));
    },
    async run(game, m) {
      const lv = game.level, p = game.player, s = squad(game), S = GR.shelter;
      const order = side() === 'order';
      const gu = guAt(game, V(-10.6, Y, -324.4), { sit: true }); gu.lookAt(V(-12, Y + 1, -320));
      s.yoon.follow(p, V(-1.8, 0, 2.2));
      game.objectives.add('search', '통신소 내부 수색', { marker: GR.shelterDoor.clone().setY(Y + 2) });
      await m.until(() => p.position.x > S.x0 && p.position.x < S.x1 && p.position.z > S.z0 && p.position.z < S.z1 + 0.2, 900);
      await m.say('gu', '쏘지 마십시오! 아군입니다! 축전지실— 축전지실에 있습니다!', { priority: 3 });
      game.objectives.complete('search');
      game.objectives.add('gu', '축전지실', { marker: gu.position.clone().setY(Y + 1.6) });
      await interact(game, { pos: gu.position.clone().setY(Y + 0.8), prompt: '부상자 확인', radius: 2.2 });
      game.objectives.complete('gu');
      s.yoon.hold(V(-12.4, Y, -321.4)); s.yoon.lookAt(gu.position);
      await m.talk([
        ['gu', '정보통신대대 가령 운용반, 하사 구민석입니다. …허벅지에 한 발 맞아서 못 나갔습니다.', { priority: 3 }],
        ['yoon', '3대대 윤태호 중사다. 언제부터 여기 있었나.', { priority: 3 }],
        ['gu', '14시 조금 넘어서 놈들이 올라왔습니다. 주전원은 밑에서 먼저 끊겼고요.', { priority: 3 }],
        ['gu', '발전기 연료 밸브는 제가 잠갔습니다. 놈들이 장비를 못 쓰게. 축전지는 14시 9분에 바닥났습니다.', { priority: 3 }],
        ['yoon', '그럼 그 뒤로 이 중계소는.', { priority: 3 }],
        ['gu', '죽어 있었습니다. 지금까지요.', { priority: 3 }],
        ['yoon', '(작전명령을 펼치며) 15시 52분에 이 중계소를 경유했다는 명령이 있다.', { priority: 3 }],
        ['gu', '…그럴 리가 없습니다. 기록을 보시면 압니다. 발전기만 돌리면 단말이 켜집니다.', { priority: 3 }],
        ['yoon', '민재. 발전기.', { priority: 3 }],
        ['minjae', '예.', { priority: 2 }],
        ['gu', '창고 동쪽 벽에 연료 밸브, 안에 제어반. 프라이밍 먼저 하고 시동입니다. 한 번에 안 걸릴 겁니다.', { priority: 3 }],
      ]);
      if (order) {
        await m.talk([
          ['yoon', '경수, 탑 밑에 폭약 준비만 해 둬. 신호 전까지 손대지 마.', { radio: true, priority: 3 }],
          ['jung', '예.', { radio: true, priority: 2 }],
        ]);
        const J = s.jung; J.setPassive(true); J.moveTo(V(GR.tower.x - 1.2, Y, GR.tower.z + 4.6));
      } else { s.jung.setPassive(false); s.jung.hold(V(-10, Y, -308)); s.jung.lookAt(V(-60, Y, -296)); }
      // ---- the generator ----
      const fuel = GR.fuelValve, panel = GR.genPanel;
      game.objectives.add('fuel', '발전기 연료 밸브 열기', { marker: fuel.clone().setY(Y + 1.8) });
      await interact(game, { pos: fuel.clone().setY(Y + 1.0), prompt: '연료 밸브 열기', hold: 2.2, radius: 2.0 });
      game.objectives.complete('fuel');
      m.every((dt) => { lv.fuelWheel.rotation.z = Math.min(1.6, lv.fuelWheel.rotation.z + dt * 2.4); if (lv.fuelWheel.rotation.z >= 1.6) return false; });
      game.audio.click(0.3, 500, 0.2);
      // Gu limps to the rack room meanwhile
      put(game, gu, V(-19.2, Y, -323.8)); gu.pose('sit'); gu.lookAt(GR.termPos);
      game.objectives.add('prime', '발전기 제어반 — 연료 펌프 프라이밍', { marker: panel.clone().setY(Y + 1.8) });
      await interact(game, { pos: panel.clone().setY(Y + 1.1), prompt: '연료 펌프 프라이밍', hold: 3.0, radius: 1.9 });
      for (let i = 0; i < 5; i++) { game.audio.click(0.2, 700, 0.05); await m.wait(0.1); }
      game.objectives.complete('prime');
      game.objectives.add('start', '발전기 시동', { marker: panel.clone().setY(Y + 1.8) });
      await interact(game, { pos: panel.clone().setY(Y + 1.1), prompt: '시동', radius: 1.9 });
      const eng = game.audio.engineLoop?.('truck'); eng?.setPos?.(lv.genset.position); eng?.set(0.2, 0.3); await m.wait(1.2); eng?.stop(); game.audio.click(0.4, 140, 0.2);
      await m.say('gu', '(무전) 예열 플러그 4초 누르고 다시 거십시오. 여기선 늘 그렇습니다.', { radio: true, priority: 3 });
      await interact(game, { pos: panel.clone().setY(Y + 1.1), prompt: '예열 후 시동', hold: 4.0, radius: 1.9 });
      const gen = game.audio.engineLoop?.('truck'); gen?.setPos?.(lv.genset.position); gen?.set(0.35, 0.4); lv.genLoop = gen; m.bind(() => gen?.stop());
      lv.genRunning = true; await m.wait(1.2); lv.setPower(true); lv.drawTerm('boot'); game.objectives.complete('start');
      await m.say('gu', '(무전) …걸렸습니다. 단말 켜집니다. 랙실로 오십시오.', { radio: true, priority: 3 });
      // ---- the log ----
      game.objectives.add('term', 'NMS 단말 — 운용 기록 확인', { marker: GR.termPos.clone().setY(Y + 1.8) });
      await interact(game, { pos: GR.termPos.clone().setY(Y + 1.2), prompt: '운용 기록 확인', radius: 2.0 });
      game.objectives.complete('term');
      s.yoon.hold(V(-17.2, Y, -321.6)); s.yoon.lookAt(GR.termPos);
      lv.drawTerm('log');
      const log = card(game, m, '<b style="color:#7dff9a">가령 중계소 NMS · 운용 기록</b>\n03-24 13:58  정상 운용  송수신 1,214건\n03-24 14:07  <span style="color:#ffd060">주전원 차단 (외부)</span>\n03-24 14:09  <span style="color:#ffd060">발전기 2호 정지</span>\n03-24 14:09  <span style="color:#ff7060">축전지 잔량 0% · 전 장비 정지</span>\n             ── 기록 없음 ──\n03-24 16:51  발전기 2호 기동\n03-24 16:52  장비 재기동 · 링크 대기\n\n<b>14:09 ~ 16:51  송수신 0건</b>');
      await m.talk([
        ['gu', '14시 9분부터 16시 51분까지. 송수신 0건입니다.', { priority: 3 }],
        ['minjae', '…15시 52분에는 이 중계소를 거쳐 갈 수 있는 게 없었습니다.', { priority: 3 }],
        ['yoon', '그래. 그 명령은 다른 길로 왔다. 그리고 그 길이 어딘지 우리는 모른다.', { priority: 3 }],
      ]);
      log.remove();
      await m.talk([
        ['gu', '그리고 저기, 랙 밑에 붙은 회색 상자. 대대 통신정보장교님이 사흘 전에 달고 간 겁니다. 수집기 03이라고만 하셨습니다.', { priority: 3 }],
        ['yoon', '…이서연 중위.', { priority: 3 }],
        ['gu', '전원 들어오니까 저것도 다시 깜빡이네요.', { priority: 2 }],
      ]);
      if (!order) {
        await m.talk([
          ['jung', '(문간에서) …그럼 우리 엄마 머리 위로 포탄이 떨어진다는 얘기도.', { priority: 3 }],
          ['yoon', '누군가 우리가 그렇게 믿기를 바랐다는 얘기다.', { priority: 3 }],
          ['jung', '…', { priority: 2 }],
        ]);
        return;
      }
      // ---- the order branch: Jung is at the tower with the charges and is not putting them down ----
      await m.talk([
        ['yoon', '경수. 들었나. 손 떼.', { radio: true, priority: 3 }],
        ['jung', '들었습니다. …그래도 저 길 위에 우리 엄마가 있습니다.', { radio: true, priority: 3 }],
        ['jung', '기록이 틀렸을 수도 있잖습니까. 탑 하나 없어진다고 달라지는 게 뭡니까.', { radio: true, priority: 3 }],
      ]);
      const J = s.jung; J.hold(V(GR.tower.x - 1.2, Y, GR.tower.z + 4.6)); J.lookAt(GR.tower.clone().setY(Y + 1)); J.script.crouch = true;
      game.objectives.add('stop', '정경수 병장을 멈춘다', { marker: J.position.clone().setY(Y + 2.2) });
      let left = 38; events.emit('hud:timer', { label: '기폭 준비', seconds: left });
      m.every((dt) => { left -= dt; events.emit('hud:timer', { label: '기폭 준비', seconds: Math.max(0, left) }); if (left <= 0 || lv.jungStopped) { events.emit('hud:timer', null); return false; } });
      m.bind(() => events.emit('hud:timer', null));
      s.yoon.moveTo(V(GR.tower.x - 4, Y, GR.tower.z + 9), { run: true });
      const stopIt = new Promise((resolve) => { const it = p.addInteractable({ pos: () => J.position.clone().setY(Y + 1.2), prompt: '정경수 병장 붙잡기', radius: 2.4, onUse: () => { it.enabled = false; p.removeInteractable(it); resolve('minjae'); } }); m.bind(() => p.removeInteractable(it)); });
      const who = await Promise.race([stopIt, (async () => { await m.until(() => left <= 0, 60); return 'yoon'; })()]);
      lv.jungStopped = true; events.emit('hud:timer', null); game.objectives.complete('stop');
      saves.setFlag('m09_jung', who);
      if (who === 'minjae') {
        await m.talk([
          ['minjae', '(기폭기를 쥔 손목을 잡으며) 병장님. 잠깐만, 잠깐만 기다려 주십시오.', { priority: 3 }],
          ['jung', '놔, 민재.', { priority: 3 }],
          ['minjae', '안 놓겠습니다. 기록 보셨잖습니까. 그 명령은 여기를 거쳐 올 수가 없었습니다.', { priority: 3 }],
          ['minjae', '이걸 누르면, 그 명령 쓴 사람이 바란 대로 되는 겁니다.', { priority: 3 }],
          ['jung', '…', { priority: 3 }],
          ['jung', '(손가락을 편다) …손목 아프냐.', { priority: 3 }],
          ['minjae', '괜찮습니다.', { priority: 3 }],
        ]);
        put(game, s.yoon, V(GR.tower.x - 4, Y, GR.tower.z + 9)); s.yoon.lookAt(J.position);
        await m.say('yoon', '(도착해서 둘을 본다) …기폭기 이리 줘.', { priority: 3 });
      } else {
        put(game, s.yoon, V(GR.tower.x - 2.2, Y, GR.tower.z + 6)); s.yoon.lookAt(J.position);
        await m.talk([
          ['yoon', '정경수. 내 얼굴 봐라.', { priority: 3 }],
          ['jung', '…', { priority: 3 }],
          ['yoon', '네 어머니를 지키는 방법이 이건 아니다. 그건 내가 안다.', { priority: 3 }],
          ['yoon', '기폭기 이리 줘. 터뜨려야 할 때가 오면, 그건 내가 누른다.', { priority: 3 }],
          ['jung', '(기폭기를 넘긴다) …예.', { priority: 3 }],
        ]);
      }
      J.setPassive(false);
    },
  },

  // ============ 4. THE LINK: the tower, the feed, the drum, the lights in the gorge, Lee Seo-yeon ============
  {
    id: 'link',
    async setup(game) {
      minjae(game); const lv = game.level; summitAfter(game, { power: true });
      Object.assign(lv.wx, { fog: 0.006, white: 0, snow: 0.3, wind: 0.3 }); lv.setWeather({ ...lv.wx });
      const s = squad(game); guAt(game, V(-19.2, Y, -323.8), { sit: true });
      game.player.teleport(V(-15, Y, -309), facing(1, -0.3));
      put(game, s.yoon, V(-13, Y, -309)); put(game, s.jung, V(-8, Y, -306));
      if (!lv.genLoop) { const gen = game.audio.engineLoop?.('truck'); gen?.setPos?.(lv.genset.position); gen?.set(0.35, 0.4); lv.genLoop = gen; game.mission.bind(() => gen?.stop()); }
    },
    async run(game, m) {
      const lv = game.level, p = game.player, s = squad(game), T = GR.tower, L = GR.ladder;
      s.yoon.hold(V(18, Y, -309)); s.yoon.lookAt(T.clone().setY(Y + 12)); s.jung.hold(V(14, Y, -306)); s.jung.lookAt(V(-60, Y, -296));
      await m.talk([
        ['gu', '(무전) 대대 링크를 살리려면 1단 플랫폼에서 급전선을 다시 물리고, 링크 안테나를 남서쪽으로 돌려야 합니다.', { radio: true, priority: 3 }],
        ['gu', '(무전) 놈들이 북동쪽으로 돌려 놨습니다. 자기네 쪽으로요. …제 다리로는 못 올라갑니다.', { radio: true, priority: 3 }],
        ['yoon', '민재.', { priority: 3 }],
        ['minjae', '예. 올라가겠습니다.', { priority: 3 }],
      ]);
      game.objectives.add('climb', '안테나탑 1단 플랫폼으로 (12 m)', { marker: V((L.x0 + L.x1) / 2, Y + 2, L.z1 + 0.4) });
      game.ui.hint(`사다리를 마주 보고 ${k(game, 'forward')} — 꼭대기에서 계속 밀면 플랫폼으로 올라선다`, 6);
      await m.until(() => p.position.y > Y + GR.plat1 - 0.3 && Math.abs(p.position.x - T.x) < 5 && Math.abs(p.position.z - T.z) < 5, 900);
      game.objectives.complete('climb');
      p.addShake?.(0.05); game.audio.startWind(0.22);
      await m.say('minjae', '(바람에 플랫폼이 운다) …올라왔습니다.', { radio: true, priority: 2 });
      game.objectives.add('feed', '급전선 재연결', { marker: GR.feed.clone().setY(GR.feed.y + 1.4) });
      await interact(game, { pos: GR.feed.clone().setY(GR.feed.y + 0.9), prompt: '급전선 커넥터 체결', hold: 3.0, radius: 1.8 });
      game.objectives.complete('feed'); lv.hide(lv.feedLoose); game.audio.click(0.3, 900, 0.08);
      const dishPos = lv.linkDish.getWorldPosition(new THREE.Vector3());
      game.objectives.add('dish', '링크 안테나를 남서쪽(대대 방향)으로', { marker: dishPos.clone().setY(dishPos.y + 1) });
      const sig = bar(game, m, '대대 링크 신호');
      let turning = false; const r0 = lv.linkDish.rotation.y, r1 = Math.PI * 1.15;
      const dishIt = p.addInteractable({ pos: dishPos.clone().setY(dishPos.y - 0.2), prompt: '안테나 돌리기', hold: 4.5, radius: 2.0, onUse: () => { dishIt.enabled = false; turning = true; } });
      m.bind(() => p.removeInteractable(dishIt));
      let f = 0; m.every((dt) => { const held = p.focus === dishIt ? p.holdT : 0; if (!turning) f = Math.max(f, Math.min(0.9, held / 4.5)); else f = Math.min(1, f + dt); lv.linkDish.rotation.y = r0 + (r1 - r0) * f; sig.set(f * f, f >= 1 ? '동기화' : f > 0.6 ? '신호 잡히는 중' : '신호 없음', f > 0.6 ? '' : 'warn'); if (f >= 1) return false; });
      await m.until(() => turning, 900);
      await m.until(() => f >= 1, 5);
      lv.linkFixed(); game.objectives.complete('dish'); sig.set(1, '링크 동기화');
      await m.say('gu', '(무전) 잡혔습니다! 대대 링크 동기화 중— 1분만 주십시오.', { radio: true, priority: 3 });
      sig.remove();
      // the lights in the gorge
      lv.setWeather({ clear: 0.32, dusk: 0.35, snow: 0.15, fog: 0.004 });
      await m.talk([
        ['jung', '(무전) 민재. 동쪽 봐라. 골짜기 밑.', { radio: true, priority: 3 }],
      ]);
      game.objectives.add('look', '동쪽 골짜기', { marker: V(GR.tower.x + 90, 30, -250), compassOnly: true });
      await m.until(() => { const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw); return fx > 0.75; }, 25);
      game.objectives.complete('look');
      await m.talk([
        ['minjae', '…불빛이 줄지어 있습니다. 끝이 안 보입니다.', { radio: true, priority: 3 }],
        ['jung', '(무전) 31번 국도다.', { radio: true, priority: 3 }],
        ['jung', '(무전) …저 중에 하나다.', { radio: true, priority: 2 }],
      ]);
      // down
      game.objectives.add('down', '탑에서 내려온다', { marker: V((L.x0 + L.x1) / 2, Y + GR.plat1 + 1.2, L.z0 - 0.4) });
      const downIt = interact(game, { pos: V((L.x0 + L.x1) / 2, Y + GR.plat1 + 0.6, L.z0 - 0.5), prompt: '사다리로 내려가기', radius: 1.8 });
      await Promise.race([downIt, m.until(() => p.position.y < Y + 2, 900)]);
      if (p.position.y > Y + 2) await fade(game, m, async () => { p.teleport(V((L.x0 + L.x1) / 2, Y, L.z1 + 1.2), facing(0, 1)); });
      game.objectives.complete('down');
      // Lee Seo-yeon
      for (let i = 0; i < 4; i++) { game.audio.click(0.16, 1800, 0.04); await m.wait(0.15); }
      await m.talk([
        ['seoyeon', '…가령, 가령. 여기는 대대 지휘통제실, 이서연 중위. 링크 들어왔어요. 누구예요?', { radio: true, priority: 3 }],
        ['yoon', '3대대 윤태호 중사입니다. 중계소 확보했습니다. 운용반 구민석 하사 생존.', { radio: true, priority: 3 }],
        ['seoyeon', '윤 중사님. …살아 계셨네요. 오후 내내 3대대 쪽은 아무것도 안 잡혔어요.', { radio: true, priority: 3 }],
        ['yoon', '작전명령 0324-17. 15시 52분, 사단 작전처 발신. 받으셨습니까.', { radio: true, priority: 3 }],
        ['seoyeon', '…지금 처음 들어요. 그 번호는 대대 명령 대장에 없어요. 사단에도 조회 넣을게요.', { radio: true, priority: 3 }],
        ['seoyeon', '그리고 수집기 03 데이터가 지금 들어오고 있어요. 사흘치요. …고마워요, 정말로.', { radio: true, priority: 3 }],
        ['seoyeon', '나쁜 소식도 있어요. OP 화악-2 보고예요. 적 트럭 두 대가 서쪽 접근로로 올라가고 있어요. 20분 전 출발.', { radio: true, priority: 3 }],
        ['gu', '(무전) 놈들 손에 이 탑이 들어가면 31번 국도가 처음부터 끝까지 다 보입니다.', { radio: true, priority: 3 }],
        ['gu', '(무전) 그때는 그 명령이 거짓말이 아니게 되는 겁니다.', { radio: true, priority: 3 }],
        ['yoon', '폭파하고 빠지거나, 살려 두고 대대가 원격으로 잠그거나.', { priority: 3 }],
        ['seoyeon', '원격 잠금은 1분 남짓이면 돼요. 그동안 링크가 살아 있어야 해요. 폭파하면 이 링크도 같이 끊기고요.', { radio: true, priority: 3 }],
        ['yoon', '민재. 탑에 올라간 건 너다. 네 생각은.', { priority: 3 }],
      ]);
      const pick = await choose(game, m, { flag: 'm09_relay', tag: '결정 // 가령 중계소', timeout: 30, fallback: 1, options: [
        { key: 'blow', text: '폭파해야 합니다 — 적이 쓰지 못하게', note: '정경수 병장이 탑 기둥에 폭약을 건다 · 대대 링크도 끊긴다' },
        { key: 'live', text: '살려 둬야 합니다 — 대대가 잠그게', note: '원격 잠금이 끝날 때까지 정문을 지킨다' },
      ] });
      if (pick === 'blow') await m.talk([
        ['minjae', '…저희가 내려가고 나면 지킬 사람이 없습니다. 놈들이 이 탑을 쓰게 둘 수는 없습니다.', { priority: 3 }],
        ['yoon', '그래. 경수, 폭약. 탑 기둥 네 개. 이번엔 내 신호에 네가 누른다.', { priority: 3 }],
        ['jung', '…예.', { priority: 3 }],
        ['seoyeon', '수집기 데이터는 다 받았어요. 남은 건 제가 가지고 있을게요.', { radio: true, priority: 3 }],
      ]);
      else await m.talk([
        ['minjae', '…이 링크가 오늘 저희가 처음 잡은 진짜 신호입니다. 끊고 싶지 않습니다.', { priority: 3 }],
        ['yoon', '그럼 버틴다. 중위님, 잠그십시오.', { radio: true, priority: 3 }],
        ['seoyeon', '시작할게요. 끝나면 말씀드릴게요.', { radio: true, priority: 3 }],
      ]);
    },
  },

  // ============ 5. DUSK AT THE GATE: the column on the access road ============
  {
    id: 'withdraw',
    async setup(game) {
      minjae(game); const lv = game.level; summitAfter(game, { power: true, link: true });
      Object.assign(lv.wx, { fog: 0.005, white: 0, snow: 0.15, wind: 0.3, dusk: 0.35, clear: 0.32 }); lv.setWeather({ ...lv.wx });
      const s = squad(game); guAt(game, V(-19.2, Y, -323.8), { sit: true });
      game.player.teleport(V(22, Y, -308), facing(-1, 0.1));
      put(game, s.yoon, V(19, Y, -306)); put(game, s.jung, V(17, Y, -309));
    },
    async run(game, m) {
      const lv = game.level, p = game.player, s = squad(game), N = GR.mgNest;
      const blow = relay() === 'blow';
      game.audio.setMusic('tension');
      lv.setWeather({ dusk: 0.75, clear: 0.2, fog: 0.008, snow: 0.25, wind: 0.4 });
      // the gate gun
      const mg = new MountedWeapon(game, { kind: 'mg', pos: V(N.x - 0.7, Y + 0.95, N.z), yaw: Math.PI / 2, yawRange: 1.25, pitchRange: [-0.35, 0.3], prompt: '거치 기관총 사용' });
      game.mounted.push(mg); m.bind(() => { if (mg.manned) mg.dismount?.(); });
      game.objectives.add('gate', '정문 기관총 진지로', { marker: V(N.x - 0.7, Y + 2, N.z) });
      s.yoon.unpose(); s.yoon.setPassive(false); s.yoon.hold(V(-55, Y, -296)); s.yoon.lookAt(V(-120, Y, -285));
      if (blow) { s.jung.setPassive(true); s.jung.hold(V(GR.tower.x - 3.6, Y, GR.tower.z + 3.2)); s.jung.lookAt(GR.tower.clone().setY(Y + 1)); s.jung.script.crouch = true; }
      else { s.jung.setPassive(false); s.jung.hold(V(-52, Y, -289)); s.jung.lookAt(V(-120, Y, -285)); }
      await m.talk([
        ['yoon', '민재, 정문 기관총. 놈들은 접근로로 온다. 트럭부터 세워.', { priority: 3 }],
        ...(blow ? [['jung', '(탑 밑에서) 기둥 네 개. 한 개당 15초.', { radio: true, priority: 2 }]] : [['seoyeon', '원격 잠금 들어갑니다. 인증서 교체부터.', { radio: true, priority: 2 }]]),
      ]);
      await m.until(() => mg.manned || p.position.distanceTo(V(N.x, Y, N.z)) < 3, 120);
      game.objectives.complete('gate');
      // the column
      const road = GR.accessPts.slice(2).map(([x, z]) => G(x, z));
      const stop1 = road.slice(0, -1), stop2 = road.slice(0, -2).concat([G(-130, -292)]);
      const trucks = [];
      const T = (pts, speed, hp) => { const t = new EnemyVehicle(game, { path: pts, speed, hp, fireRange: 80 }); trucks.push(t); return t; };
      m.every(() => { for (const t of trucks) if (!t.dead) t.position.y = heightAt(t.position.x, t.position.z); });
      m.bind(() => { for (const t of trucks) if (!t.dead) t.remove?.(); });
      T(stop1, 9, 700);
      m.spawn(async () => { await m.wait(7); T(stop2, 9, 650); });
      const foot = [];
      const drop = (t, n) => { const c = t.position; for (let i = 0; i < n; i++) foot.push(kpa(game, G(c.x + rand(-3, 3), c.z + rand(-3, 3)), { visionRange: 80, accuracy: 0.7 })); attackOrder(game, foot.filter((e) => !e.dead), p); };
      m.spawn(async () => { const t = trucks[0]; await m.until(() => t.dead || t.position.distanceTo(road[road.length - 2]) < 4, 90); if (!t.dead) drop(t, 4); else drop(t, 2); });
      m.spawn(async () => { await m.until(() => trucks[1], 30); const t = trucks[1]; await m.until(() => t.dead || t.position.distanceTo(stop2[stop2.length - 1]) < 4, 90); if (!t.dead) drop(t, 4); else drop(t, 2); });
      game.objectives.add('trucks', '접근로의 적 트럭 저지', { markers: [] });
      m.every(() => { const live = trucks.filter((t) => !t.dead); game.objectives.setMarkers('trucks', live.map((t) => t.position.clone().setY(t.position.y + 4))); if (trucks.length === 2 && !live.length) { game.objectives.complete('trucks'); return false; } });
      await m.wait(4);
      game.audio.setMusic('combat');
      await m.say('yoon', '온다! 선두 트럭!', { priority: 3 });
      barks(game, m, { until: () => lv.holdDone, lines: [['yoon', '트럭 엔진 블록을 쏴!'], ['jung', '보병 하차한다!'], ['yoon', '정문 왼쪽, 바위 뒤!'], ['enemy', '정문 기관총! 측면으로 돌아!'], ['enemy', '탑은 건드리지 마라! 온전히 접수한다!']] });
      const secs = blow ? 55 : 65, label = blow ? '폭약 설치' : '원격 잠금';
      let left = secs; events.emit('hud:timer', { label, seconds: left });
      m.every((dt) => { left -= dt; events.emit('hud:timer', { label, seconds: Math.max(0, left) }); if (left <= 0) { events.emit('hud:timer', null); return false; } });
      m.bind(() => events.emit('hud:timer', null));
      m.spawn(async () => { await m.wait(secs * 0.45); await m.say(blow ? 'jung' : 'seoyeon', blow ? '기둥 두 개 끝. 두 개 남았습니다.' : '절반 왔어요. 링크 끊기면 처음부터예요.', { radio: true, priority: 3 }); });
      m.spawn(async () => { await m.wait(secs * 0.7); for (let i = 0; i < 3; i++) { const e = kpa(game, G(-150 + i * 3, -255 + i * 2), { visionRange: 90 }); foot.push(e); } attackOrder(game, foot.filter((e) => !e.dead), p); await m.say('yoon', '북서쪽 사면으로 셋 더!', { priority: 3 }); });
      await m.until(() => left <= 0, secs + 5);
      lv.holdDone = true;
      await m.talk(blow
        ? [['jung', '네 개 끝났습니다. 기폭선 북문까지 깝니다.', { radio: true, priority: 3 }], ['yoon', '전원 북문으로! 구 하사는 내가 부축한다!', { priority: 3 }]]
        : [['seoyeon', '잠금 완료. 지금부터 가령 중계소는 대대 말만 들어요. 놈들이 뭘 눌러도 아무것도 안 나가요.', { radio: true, priority: 3 }], ['yoon', '됐다. 전원 북문으로! 구 하사는 내가 부축한다!', { priority: 3 }]]);
      if (mg.manned) mg.dismount?.();
      // north gate: the leaf swings, out onto the lip of the bowl
      game.world.removeCollider(lv.northGateC); lv.northLeaf.rotation.y = -1.3; lv.northLeaf.position.x += 0.9; lv.northLeaf.position.z -= 0.8;
      const NG = V((GR.northGate.x0 + GR.northGate.x1) / 2, Y, GR.C.z0);
      game.objectives.add('north', '북문으로 — 북쪽 사면', { marker: NG.clone().setY(Y + 2) });
      s.yoon.setPassive(true); s.yoon.moveTo(NG.clone().add(V(-1.5, 0, -4)), { run: true });
      s.jung.setPassive(true); s.jung.unpose(); s.jung.moveTo(NG.clone().add(V(1.5, 0, -4)), { run: true });
      const gu = guAt(game, V(-13, Y, -311)); gu.moveTo(NG.clone().add(V(0, 0, -5.5)));
      m.spawn(async () => { await m.wait(14); for (const a of [s.yoon, s.jung, gu]) if (a.position.z > GR.C.z0 + 2) put(game, a, NG.clone().add(V(rand(-2, 2), 0, -4 - rand(0, 2)))); });
      await m.until(() => p.position.z < GR.C.z0 + 1.5 && Math.abs(p.position.x - NG.x) < 8, 300);
      game.objectives.complete('north');
      game.audio.setMusic('cinematic');
      if (blow) {
        await m.say('yoon', '경수.', { priority: 3 });
        await m.say('jung', '점화.', { priority: 3 });
        const T0 = GR.tower; const legs = [[-3.4, -3.4], [3.4, -3.4], [3.4, 3.4], [-3.4, 3.4]];
        for (const [dx, dz] of legs) { game.combat.explode(V(T0.x + dx, Y + 0.5, T0.z + dz), { radius: 4, damage: 0, scale: 1.4, shake: 0.6, kind: 'artillery' }); await m.wait(0.18); }
        lv.collapseTower(m); lv.setPower(false); lv.genRunning = false; lv.genLoop?.stop(); lv.drawTerm('off');
        await m.wait(2.4); p.addShake?.(1.2); game.audio.explosion?.(V(T0.x + 10, Y, T0.z - 10), 1.6);
        await m.talk([['gu', '(무너지는 탑을 보며) …14년 지킨 탑입니다.', { priority: 3 }], ['yoon', '…밑에서 소리 난다. 사면이 움직인다!', { priority: 3 }]]);
      } else {
        m.spawn(async () => { for (let i = 0; i < 5; i++) { const at = V(rand(-20, 30), 0, -360 - rand(0, 30)); at.y = heightAt(at.x, at.z); game.combat.explode(at, { radius: 6, damage: 30, scale: 1.3, shake: 0.9, snow: true, kind: 'artillery' }); await m.wait(rand(0.6, 1.2)); } });
        await m.talk([['yoon', '박격포! 놈들이 북쪽 퇴로를 친다!', { priority: 3 }], ['gu', '안 됩니다, 저 사면에 대고 쏘면—', { priority: 3 }]]);
        await m.wait(2.2); p.addShake?.(1.0);
        await m.say('yoon', '사면이 움직인다!', { priority: 3 });
      }
    },
  },

  // ============ 6. THE AVALANCHE: down the bowl to the old adit ============
  {
    id: 'avalanche',
    async setup(game) {
      minjae(game); const lv = game.level; summitAfter(game, { power: relay() === 'live', link: true });
      Object.assign(lv.wx, { fog: 0.008, white: 0, snow: 0.25, wind: 0.4, dusk: 0.75, clear: 0.2 }); lv.setWeather({ ...lv.wx });
      game.world.removeCollider(lv.northGateC); lv.northLeaf.rotation.y = -1.3;
      if (relay() === 'blow' && !lv.towerDown) lv.collapseTower(game.mission);
      const s = squad(game); const NG = V((GR.northGate.x0 + GR.northGate.x1) / 2, Y, GR.C.z0);
      game.player.teleport(NG.clone().add(V(0, 0, -3)), facing(0.2, -1));
      put(game, s.yoon, NG.clone().add(V(-1.5, 0, -4))); put(game, s.jung, NG.clone().add(V(1.5, 0, -4))); guAt(game, NG.clone().add(V(0, 0, -5.5)));
    },
    async run(game, m) {
      const lv = game.level, p = game.player, s = squad(game), A = GR.adit;
      const gu = lv.gu;
      game.audio.setMusic('combat');
      const roar = noiseLoop(game, m, { freq: 160, gain: 0.05 });
      game.objectives.add('adit', '갱도 입구로 — 멈추지 마라', { marker: V(A.x, A.y + 3, A.z + 1) });
      game.ui.hint(`${k(game, 'sprint')} 달려라 — 사면 아래 바위 벽의 갱도 입구`, 5);
      await m.say('yoon', '뛰어! 저 밑에 갱도 입구! 바위 벽!', { priority: 3 });
      // squad: they run, and if they fall behind they turn up ahead in the powder
      for (const a of [s.yoon, s.jung, gu]) { a.unpose(); a.setPassive(true); a.moveTo(V(A.x + rand(-2, 2), 0, A.z + 3), { run: true }); }
      const cam = game.renderer.camera;
      m.every(() => {
        for (const a of [s.yoon, s.jung, gu]) {
          if (a.position.z < p.position.z - 6) continue;
          const to = a.position.clone().sub(cam.position); const seen = to.dot(cam.getWorldDirection(new THREE.Vector3())) > 0 && to.length() < 40;
          if (!seen || a.position.z > lv.aval.z - 6) { const z = Math.max(A.z + 4, p.position.z - rand(9, 16)); put(game, a, G(p.position.x + rand(-6, 6), z)); a.moveTo(V(A.x + rand(-2, 2), 0, A.z + 3), { run: true }); }
        }
      });
      // the front: z(t) = z0 - (v0 t + a t² / 2)
      const z0 = GR.C.z0 + 26; let t = 0; lv.aval.on = true; lv.avalancheAt(z0);
      lv.setWeather({ fog: 0.016, white: 0.25 });
      let caught = false;
      m.every((dt) => {
        t += dt; const z = z0 - (3 * t + 0.096 * t * t); lv.avalancheAt(z);
        const gap = z - p.position.z;   // how far the front is behind the player (the front runs toward -z; below 0 it is on top of him)
        roar.set(Math.min(0.5, 0.08 + 0.42 * Math.max(0, 1 - Math.abs(gap) / 70)), 120 + Math.max(0, 60 - Math.abs(gap)) * 4);
        p.addShake?.(Math.max(0, 0.03 * (1 - Math.abs(gap) / 50)));
        if (gap < 1.5 && !caught && game.state === 'playing') { caught = true; p.godMode = false; game.failMission('눈사태에 휩쓸렸습니다', '멈추지 말고 사면 아래 갱도 입구까지 달려라'); return false; }
        if (lv.inAdit) return false;
      });
      m.spawn(async () => { await m.wait(6); await m.say('jung', '뒤돌아보지 마!', { priority: 3 }); });
      await m.until(() => Math.hypot(p.position.x - A.x, p.position.z - (A.z + 1)) < 4.5, 120);
      lv.inAdit = true; game.objectives.complete('adit');
      await fade(game, m, async () => {
        lv.setArea('mine'); lv.aval.on = false; lv.hide(lv.aditPlug, false);
        p.teleport(lv.mineAt(2.5, 7), facing(0, 1));
        put(game, s.yoon, lv.mineAt(1.6, 10)); put(game, s.jung, lv.mineAt(3.4, 10.5)); put(game, gu, lv.mineAt(2.4, 12));
        for (const a of [s.yoon, s.jung, gu]) a.hold(a.position.clone());
      });
      // the portal goes white, then dark
      roar.set(0.6, 300); p.addShake?.(1.4);
      for (let i = 0; i < 8; i++) game.effects.smoke.spawn({ x: lv.mineAt(2.5, 1).x + rand(-1.5, 1.5), y: 1.2, z: lv.mineAt(2.5, 1).z, vx: rand(-1, 1), vy: rand(0, 1), vz: rand(4, 9), size: 1.2, endSize: 4, life: 2.4, alpha: 0.5, r: 0.9, g: 0.92, b: 0.95, drag: 0.6 });
      await m.wait(0.8); lv.sealPortal();
      await m.wait(1.4); roar.set(0.08, 120); await m.wait(1.2); roar.stop();
    },
  },

  // ============ 7. THE MINE: darkness, the rockfall, the stope, the tool room ============
  {
    id: 'mine',
    async setup(game) {
      minjae(game); const lv = game.level; lv.setArea('mine'); lv.sealPortal(); lv.hide(lv.aditPlug, false);
      const s = squad(game); game.player.teleport(lv.mineAt(2.5, 7), facing(0, 1));
      put(game, s.yoon, lv.mineAt(1.6, 10)); put(game, s.jung, lv.mineAt(3.4, 10.5)); guAt(game, lv.mineAt(2.4, 12));
    },
    async run(game, m) {
      const lv = game.level, p = game.player, s = squad(game), gu = lv.gu, P = (u, v) => lv.mineAt(u, v);
      const blow = relay() === 'blow';
      game.audio.setMusic('ambient'); game.audio.stopWind?.();
      const drip = noiseLoop(game, m, { freq: 220, gain: 0.025 });
      await m.talk([
        ['yoon', '(기침) …다 있나.', { priority: 3 }],
        ['jung', '있습니다.', { priority: 3 }],
        ['gu', '있습니다. …다리는 아직 붙어 있습니다.', { priority: 3 }],
        ['minjae', '입구가 막혔습니다. 완전히요.', { priority: 3 }],
        ['yoon', '그럼 다른 구멍을 찾는다. 광산은 구멍이 하나뿐인 데가 없다.', { priority: 3 }],
      ]);
      if (!p.flashOn) game.ui.hint(`${k(game, 'flashlight')} 손전등`, 5);
      squadFollow(game, ['yoon', 'jung']); gu.unpose(); gu.follow(s.yoon, V(0, 0, 3.5));
      game.objectives.add('plan', '갱도 안쪽 — 사무실 벽의 갱내도', { marker: lv.minePlan.clone().setY(2) });
      await interact(game, { pos: lv.minePlan.clone().setY(1.4), prompt: '갱내도 확인', radius: 2.2 });
      game.objectives.complete('plan');
      await m.talk([
        ['yoon', '(손전등으로 도면을 짚으며) 2갱 입구, 운반갱도, 낙반 위험… 채굴장. 그 너머 동쪽 사갱 출구.', { priority: 3 }],
        ['gu', '동쪽 사면이면 31번 국도 위 절벽으로 나옵니다.', { priority: 3 }],
        ['jung', 'D-28. 이런 데서 세 보기는 처음입니다.', { priority: 2 }],
        ['yoon', '세라. 나가서도 세라.', { priority: 2 }],
      ]);
      // the rockfall
      game.objectives.add('fall', '무너진 구간 — 낮은 틈으로', { marker: P(39, 26.2).setY(1.2) });
      game.ui.hint(`천장이 낮다 — ${k(game, 'crouch')} 앉아서 지나간다`, 5);
      await m.until(() => p.position.x > P(43, 0).x, 900);
      game.objectives.complete('fall');
      // they come through after him (the crawl is too low for the squad's pathing)
      for (const [a, u] of [[s.yoon, 45], [s.jung, 44.5], [gu, 44]]) { put(game, a, P(u, 25.4 + rand(0, 2))); }
      squadFollow(game, ['yoon', 'jung']); gu.follow(s.yoon, V(0, 0, 3.5));
      // ---- the stope ----
      game.objectives.add('drift', '운반갱도를 따라 동쪽으로', { marker: P(51.5, 26.2).setY(1.6) });
      await m.until(() => p.position.x > P(49.5, 0).x, 900);
      game.objectives.complete('drift');
      for (const a of [s.yoon, s.jung, gu]) { a.setPassive(true); a.hold(P(50 - (a === gu ? 3 : a === s.jung ? 1.5 : 0), 26.2)); a.script.crouch = true; }
      await m.talk([
        ['yoon', '(속삭이며) 불빛 꺼. …앞에 불빛.', { priority: 3 }],
        ['yoon', '채굴장에 누가 있다. 몇인지 모른다. 우리는 여기서 기다린다.', { priority: 3 }],
        ['yoon', '민재, 먼저 가서 봐라. 도면에 통기갱이 있었다. 오른쪽 아래로 돌면 채굴장 남쪽 구석이다.', { priority: 3 }],
        ['minjae', '예.', { priority: 3 }],
      ]);
      game.audio.setMusic('tension');
      const camp = lv.campAt;
      const pts = blow ? [[78.6, 29.6], [77, 30.4], [70, 20], [76, 43]] : [[78.6, 29.6], [77, 30.4], [70, 20], [76, 43], [70, 12], [86, 38]];
      const guards = pts.map(([u, v], i) => {
        const e = kpa(game, P(u, v), { name: '북한군', visionRange: 0.1, patrol: i === 2 ? [P(64, 20), P(86, 20), P(86, 12), P(64, 12)] : i === 5 ? [P(86, 38), P(66, 38)] : null });
        if (i < 2) { e.hold(e.position.clone()); e.lookAt(camp); }
        if (i === 3) { e.hold(e.position.clone()); e.yaw = Math.PI; e.lookAt(P(76, 30)); }
        if (i === 4) { e.hold(e.position.clone()); e.lookAt(P(56, 7.5)); }
        return e;
      });
      for (const i of [0, 2, 3, 5]) if (guards[i]) lv.torch(guards[i]);
      m.bind(() => { for (const tc of lv.torches || []) { tc.off = true; tc.an.power = 0; tc.beam.visible = false; } });
      takedowns(game, m, guards);
      game.objectives.add('stope', '채굴장을 지나 북쪽 운반갱도로', { markers: [P(76.2, 50).setY(1.6), P(52.5, 22).setY(1.4)] });
      m.spawn(async () => { await m.wait(6); await m.talk([['kpa', '(채굴장 안에서) …입구가 막혔다니까. 중대장 동지는 무전이 안 되오.', { priority: 2 }], ['kpa', '중계소 접수하러 왔다가 땅 속에 갇히는구나. 동쪽으로 되돌아 나가야지.', { priority: 2 }], ['kpa', '되돌아가서 뭐라고 보고하오. 남조선 놈들이 먼저 왔다고?', { priority: 2 }]]); });
      let fight = false;
      const startFight = () => {
        if (fight) return; fight = true; game.audio.setMusic('combat');
        for (const e of guards) if (!e.dead && !e.koed) { e.visionRange = 40; e.patrol = null; e.setPassive(false); }
        attackOrder(game, guards.filter((e) => !e.dead && !e.koed), p);
        m.spawn(async () => { await m.say('yoon', '들켰다! 들어간다!', { priority: 3 }); for (const [a, u] of [[s.yoon, 58], [s.jung, 57.5]]) { put(game, a, P(u, 26.2 + rand(-1, 1))); a.setPassive(false); a.follow(p, V(rand(-2, 2), 0, 3)); } });
      };
      const det = detector(game, m, '발각 위험', [() => guards.reduce((sum, e) => sum + seeRate(game, e, p.flashOn ? 20 : 9), 0)], startFight);
      onShots(game, m, (sh) => { if (fight) return false; if (!sh.suppressed) det.bump(1); });
      m.every(() => { if (fight) return false; if (guards.some((e) => e.dead)) { startFight(); return false; } });
      await m.until(() => fight || p.position.z > P(0, 52).z, 900);
      det.stop();
      if (fight) {
        barks(game, m, { until: () => guards.every((e) => e.dead || e.koed), lines: [['yoon', '나무 기둥 뒤로!'], ['jung', '사격 중!'], ['kpa', '남조선 놈들이다!'], ['yoon', '불빛 쏴, 불빛!']] });
        await clear(game, m, 'stopeclear', '채굴장 제압', guards, { timeout: 300 });
        game.objectives.complete('stope');
        game.objectives.add('north2', '북쪽 운반갱도로', { marker: P(76.2, 54).setY(1.6) });
        await m.until(() => p.position.z > P(0, 52).z, 900); game.objectives.complete('north2');
      } else {
        game.objectives.complete('stope');
        for (const e of guards) if (!e.dead && !e.removed && !e.koed) game.director.remove(e);
        await m.say('minjae', '(무전, 속삭이며) 지났습니다. 북쪽 갱도입니다.', { radio: true, priority: 3 });
      }
      saves.setFlag('m09_stope', fight ? 'fight' : 'quiet');
      game.audio.setMusic('ambient');
      for (const [a, dz] of [[s.yoon, 3], [s.jung, 4.5], [gu, 6]]) { put(game, a, P(76.2, Math.max(48, (p.position.z - lv.mineAt(0, 0).z) - dz))); a.setPassive(false); }
      squadFollow(game, ['yoon', 'jung']); gu.unpose(); gu.follow(s.yoon, V(0, 0, 3.5));
      if (!fight) await m.say('yoon', '(뒤따라 붙으며) …잘했다.', { priority: 2 });
      // ---- the tool room ----
      game.objectives.add('out', '동쪽 사갱 출구로', { marker: lv.exitPortal.clone().setY(2), compassOnly: true });
      await m.until(() => p.position.z > P(0, 64).z, 900);
      const W = lv.woundedAt;
      const pw = game.director.spawn({ team: 'civilian', faction: 'kpa', name: '북한군 부상병', pos: W.clone(), weapon: false, passive: true, invulnerable: true });
      lv.pow = pw; pw.pose('wounded'); pw.lookAt(P(74, 76)); game.dialogue.bindSpeaker('kpaw', pw);
      await m.say('kpaw', '(옆방에서, 쉰 목소리로) …거기 누구요. 물… 물 좀.', { priority: 3 });
      game.objectives.add('tool', '공구실', { marker: W.clone().setY(1.6) });
      await interact(game, { pos: W.clone().setY(0.8), prompt: '다가간다', radius: 2.4 });
      game.objectives.complete('tool');
      for (const [a, u, v] of [[s.yoon, 72.6, 74.5], [s.jung, 72.8, 78.5], [gu, 75.5, 76]]) { put(game, a, P(u, v)); a.hold(a.position.clone()); a.lookAt(W); }
      await m.talk([
        ['kpaw', '쏘지 마시오. 총은… 저 밑에 깔렸소. 다리도.', { priority: 3 }],
        ['jung', '(총구를 내리지 않으며) 버팀목에 깔렸습니다. 혼자서는 못 나옵니다.', { priority: 3 }],
        ['yoon', '어느 부대냐.', { priority: 3 }],
        ['kpaw', '…말 못 하오.', { priority: 3 }],
        ['yoon', '여기는 왜 왔나.', { priority: 3 }],
        ['kpaw', '명령을 받았소. 남조선 놈들이 중계소를 폭파하러 올라오니, 그 전에 온전히 접수하라고.', { priority: 3 }],
        ['kpaw', '오늘 오후 세 시 오십 분에. 우리 중대는 동쪽 사갱으로 들어왔소. 절반은… 눈 밑에 있겠지.', { priority: 3 }],
        ['gu', '15시 50분. 우리 쪽은 15시 52분이었습니다.', { priority: 3 }],
        ['yoon', '…양쪽에 하나씩. 서로 부딪치라고.', { priority: 3 }],
        ['jung', '(총구를 내린다)', { priority: 2 }],
        ['yoon', '구 하사 다리로는 한 사람 더 못 부축한다. 우리 탄약도 반이다.', { priority: 3 }],
      ]);
      const pick = await choose(game, m, { flag: 'm09_pow', tag: '결정 // 한민재', timeout: 30, fallback: 1, options: [
        { key: 'take', text: '버팀목을 들어 올린다 — 데리고 나간다', note: '그를 부축하는 건 민재의 몫이 된다' },
        { key: 'leave', text: '수통과 붕대를 두고 간다', note: '출구에 나가서 위치를 알린다' },
      ] });
      if (pick === 'take') {
        game.objectives.add('lift', '버팀목 들어 올리기', { marker: W.clone().setY(1.2) });
        await interact(game, { pos: W.clone().add(V(-0.6, 0.5, -0.4)), prompt: '버팀목 들어 올리기', hold: 3.2, radius: 2.2 });
        game.objectives.complete('lift'); p.addShake?.(0.12); game.audio.click(0.4, 180, 0.2);
        await m.talk([
          ['yoon', '네가 들었으면 네가 부축해라.', { priority: 3 }],
          ['minjae', '예, 알겠습니다.', { priority: 3 }],
          ['kpaw', '…고맙소.', { priority: 3 }],
        ]);
        pw.unpose(); pw.limp = true; pw.follow(p, V(1.1, 0, 1.6));
        m.spawn(async () => {
          await m.wait(8);
          await m.talk([
            ['kpaw', '남쪽 길에 피난민 행렬이 있다고 들었소. 우리 포가 거길 친다고… 그것도 거짓말이오?', { priority: 2 }],
            ['minjae', '…모르겠습니다. 오늘은 거짓말이 너무 많았습니다.', { priority: 2 }],
            ['kpaw', '그건 우리 쪽도 마찬가지요.', { priority: 2 }],
          ]);
        });
      } else {
        game.objectives.add('leave', '수통과 붕대 두고 가기', { marker: W.clone().setY(1.2) });
        await interact(game, { pos: W.clone().setY(0.8), prompt: '수통과 붕대 두고 가기', hold: 1.0, radius: 2.4 });
        game.objectives.complete('leave');
        await m.talk([
          ['minjae', '…나가면 위치를 알리겠습니다.', { priority: 3 }],
          ['kpaw', '(수통을 끌어안으며) …남조선 군대가 약속을 지키는지 한번 봅시다.', { priority: 3 }],
          ['jung', '가자, 민재.', { priority: 2 }],
        ]);
      }
      squadFollow(game, ['yoon', 'jung']); gu.unpose(); gu.follow(s.yoon, V(0, 0, 3.5));
      // the exit room: cold air, moonlight in the portal
      await m.until(() => p.position.distanceTo(lv.exitPortal) < 3.2, 900);
      game.objectives.complete('out'); drip.stop();
      await fade(game, m, async () => { toLedge(game); });
    },
  },

  // ============ 8. THE EAST FACE: night, the road below ============
  {
    id: 'exit',
    async setup(game) { minjae(game); toLedge(game); },
    async run(game, m) {
      const lv = game.level, p = game.player, s = squad(game), E = GR.exitLedge;
      const blow = relay() === 'blow';
      toLedge(game); void p;
      game.audio.setMusic('cinematic');
      put(game, s.yoon, V(E.x - 4, E.y, E.z - 2.4), Math.PI / 2); put(game, s.jung, V(E.x - 3.2, E.y, E.z + 2.2), Math.PI / 2);
      const gu = guAt(game, V(E.x - 7.5, E.y, E.z - 3.2), { sit: true });
      for (const a of [s.yoon, s.jung]) { a.hold(a.position.clone()); a.setPassive(true); a.lookAt(V(E.x + 60, E.y - 40, E.z)); }
      if (lv.pow && !lv.pow.removed) { put(game, lv.pow, V(E.x - 7, E.y, E.z + 3.6)); lv.pow.pose('sit'); }
      else if (flag('m09_pow') === 'take') { const pw = game.director.spawn({ team: 'civilian', faction: 'kpa', name: '북한군 부상병', pos: V(E.x - 7, E.y, E.z + 3.6), weapon: false, passive: true, invulnerable: true }); pw.pose('sit'); }
      void gu;
      await m.wait(1.5);
      await m.talk([
        ['gu', '…저기 보입니다. 31번 국도.', { priority: 3 }],
        ['minjae', '(절벽 아래로 불빛이 천천히 남쪽으로 흐른다) …고개를 넘고 있습니다.', { priority: 3 }],
      ]);
      for (let i = 0; i < 4; i++) { game.audio.click(0.16, 1800, 0.04); await m.wait(0.15); }
      await m.talk(blow ? [
        ['seoyeon', '윤 중사님, 피난 행렬 통신차 무전을 빌려서 듣고 있어요. 중계소 신호는 18시 4분에 끊겼어요. 폭파 확인했어요.', { radio: true, priority: 3 }],
      ] : [
        ['seoyeon', '윤 중사님. 원격 잠금 유지 중이에요. 적이 중계소 장비를 만지고 있는데, 아무것도 안 나가요.', { radio: true, priority: 3 }],
      ]);
      await m.talk([
        ['seoyeon', '수집기 03 분석이 나왔어요. 0324-17은 사단 망에서 만들어진 게 아니에요. 바깥에서 형식만 맞춰 밀어 넣은 거예요.', { radio: true, priority: 3 }],
        ['seoyeon', '그리고 같은 2분 사이에, 같은 경로로 북측 군 무선망에도 한 통이 나갔어요. 내용만 거꾸로요.', { radio: true, priority: 3 }],
        ['yoon', '…알고 있습니다. 갱도에서 들었습니다.', { radio: true, priority: 3 }],
      ]);
      // Jung
      const sideK = flag('m09_side', 'verify'), jk = flag('m09_jung');
      s.jung.lookAt(p.position);
      if (sideK === 'verify') await m.talk([
        ['jung', '민재야.', { priority: 3 }],
        ['minjae', '예, 병장님.', { priority: 3 }],
        ['jung', '능선에서. …네가 맞았다는 말을 하려는 건 아니다. 그건 아직 모르겠다.', { priority: 3 }],
        ['jung', '혼자 앞서 간 거, 트럭에서 너한테 소리 지른 거. 미안하다.', { priority: 3 }],
        ['minjae', '…괜찮습니다.', { priority: 3 }],
        ['yoon', '괜찮은 건 아니다. 그래도 됐다.', { priority: 3 }],
      ]);
      else if (jk === 'minjae') await m.talk([
        ['jung', '민재야. …손목 아직 아프냐.', { priority: 3 }],
        ['minjae', '괜찮습니다.', { priority: 3 }],
        ['jung', '그때 네가 안 잡았으면 나는 눌렀다. 저 밑에 우리 엄마 차가 있는 걸 알면서.', { priority: 3 }],
        ['jung', '미안하다.', { priority: 3 }],
      ]);
      else await m.talk([
        ['jung', '중사님 아니었으면 저는 눌렀습니다. 민재 너도 봤지.', { priority: 3 }],
        ['jung', '…미안하다. 둘 다한테.', { priority: 3 }],
        ['yoon', '그 말은 나중에 네 어머니 앞에서 한 번 더 해라. 듣고 싶어 하실 거다.', { priority: 3 }],
      ]);
      await m.talk([
        ['jung', '(불빛을 내려다보며) D-28이다. …아직 세도 되나.', { priority: 2 }],
        ['yoon', '세라. 끝까지.', { priority: 2 }],
        ['seoyeon', '윤 중사님. 그리고 다들.', { radio: true, priority: 3 }],
        ['seoyeon', '그 명령, 우리 망에서 만들어진 게 아니에요.', { radio: true, priority: 3, duration: 5 }],
      ]);
      await m.wait(3);
    },
  },
];


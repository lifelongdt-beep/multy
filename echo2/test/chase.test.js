import test from 'node:test';
import assert from 'node:assert/strict';
import EchoSim from '../../src/sim.js';
import { Chase, CHASE, BLOCKS } from '../src/chase.js';
import { runner } from './runner.js';

const { TICK, W, H } = EchoSim;
const make = (seed = 3, echoes = []) => new Chase({ seed, echoes, world: 'school' });
const pickCards = (s) => { if (s.choices) s.choose(s.choices[0].id); };
/** n틱 보내기. god: 다치지 않게 */
function go(s, n, { dx = 0, dy = 0, god = true, each } = {}) { for (let i = 0; i < n && !s.over; i++) { if (god) s.player.hp = s.player.maxhp; pickCards(s); s.step({ dx, dy }); if (each) each(s); s.drainEvents(); } return s; }
/** 적·장애물·예고가 없는 빈 길 */
function empty(s) { s._spawnLogic = () => {}; s._rows = () => {}; s._attack = () => {}; s.enemies.length = s.ebullets.length = s.bullets.length = s.hazards.length = s.blocks.length = 0; return s; }
/** 선생님을 만나 막 원 안에 들어선 빈 길 */
function ride(seed) { const s = make(seed); while (!s.helper) go(s, 1); assert.ok(s.helper.y > H, '앞에서 다가온다'); const h = s.helper; while (h.y > 420) { s.player.x = h.x > 180 ? 20 : 340; go(s, 1); } empty(s); s.player.x = h.x; s.player.y = h.y; return s; }

test('길은 서서히 흐르기 시작해 점점 빨라지고, 대결이 시작될 때 멈춘다', () => {
  const s = make(), v = []; go(s, s.due + 5, { each: (q) => { if (q.helperShield()) q.helper = null; v.push(q.v); } });
  assert.ok(v[0] < 0.1); assert.ok(Math.abs(v[CHASE.start + 30] - CHASE.speed[0]) < 0.1); const late = v[s.due - CHASE.stop - 5]; assert.ok(late > CHASE.speed[1] * 0.93 && late <= CHASE.speed[1]);
  assert.equal(v.at(-1), 0); assert.equal(s.run, false); assert.ok(s.bossAlive);
  for (let i = 1; i < v.length; i++) assert.ok(Math.abs(v[i] - v[i - 1]) < 0.06 || v[i] === 0 || v[i - 1] === 0, `${i}틱에 갑자기 바뀜`);
});
test('바닥의 것은 길과 함께 위로 흐르고, 총알과 나는 그대로다', () => {
  const s = empty(go(make(), 400)); s.gems = [{ x: 30, y: 500, v: 1 }]; s.hazards.push({ kind: 'drop', x: 300, y: 500, r: 34, state: 'warn', t: 0, warn: 66 }); s.player.x = 180; s.player.y = 300; const d0 = s.dist;
  go(s, 30); const moved = s.dist - d0; assert.ok(moved > 30); assert.ok(Math.abs(500 - s.gems[0].y - moved) < 1e-6); assert.ok(Math.abs(500 - s.hazards[0].y - moved) < 1e-6); assert.equal(s.player.y, 300);
});
test('적은 앞과 앞쪽 옆에서만 나오고, 어둠에 들어가면 사라진다', () => {
  const s = make(); let count = 0; const seen = new WeakSet(), kill = s._killEnemy.bind(s); s._killEnemy = (i) => { kill(i); s.enemies.forEach((e) => seen.add(e)); };   // 게으름이 쓰러지며 나온 것은 빼고
  go(s, s.due - 10, { each: (q) => { for (const e of q.enemies) { if (!seen.has(e)) { seen.add(e); count += 1; if (!e.guard) assert.ok(e.y > H * 0.35, `${e.type} ${e.y}`); } assert.ok(e.y + e.r >= q.front() - 12, '어둠 속에 남은 적'); } } });
  assert.ok(count > 120, `적이 ${count}마리만 나옴`);
});
test('1편에서 가져다 쓰는 이름이 모두 있다', async () => { const src = (await import('node:fs')).readFileSync(new URL('../src/chase.js', import.meta.url), 'utf8'); for (const k of src.match(/const \{([^}]+)\} = EchoSim/)[1].split(',').map((x) => x.trim())) assert.ok(EchoSim[k] !== undefined, k); });
test('장애물 줄에는 언제나 지나갈 틈이 있다', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const s = make(seed); let rows = 0; const first = new WeakSet();
    go(s, s.due - 10, { each: (q) => {
      const fresh = q.blocks.filter((b) => !first.has(b)); if (!fresh.length) return; rows += 1; fresh.forEach((b) => first.add(b));
      const span = fresh.map((b) => [b.x - b.w / 2, b.x + b.w / 2]).sort((a, b) => a[0] - b[0]); let x = 0, gap = 0; for (const [l, r] of span) { gap = Math.max(gap, l - x); x = Math.max(x, r); } gap = Math.max(gap, W - x);
      assert.ok(gap >= CHASE.gap, `틈 ${gap} (씨앗 ${seed})`); for (const b of fresh) assert.ok(b.kind in BLOCKS && b.y - b.h / 2 > H + 60, '화면 밖에서 나타난다');
    } });
    assert.ok(rows > 25, `${rows}줄`);
  }
});
test('장애물은 통과할 수 없고 나를 보스 쪽으로 민다. 다치게 하지는 않는다', () => {
  const s = empty(go(make(), 300)); s.player.x = 180; s.player.y = 300; s._block('locker', 180, 340); const b = s.blocks[0]; let bumps = 0;
  for (let i = 0; i < 60; i++) { const hp = s.player.hp; s.player.cd = 1e9; s.step({ dx: 0, dy: 1 }); assert.equal(s.player.hp, hp); bumps += s.drainEvents().filter((e) => e.k === 'bump').length; const nx = Math.max(b.x - b.w / 2, Math.min(b.x + b.w / 2, s.player.x)), ny = Math.max(b.y - b.h / 2, Math.min(b.y + b.h / 2, s.player.y)); assert.ok(Math.hypot(s.player.x - nx, s.player.y - ny) >= s.player.r, '장애물 안에 들어감'); }
  assert.ok(s.player.y < 270, `${s.player.y}`); assert.ok(bumps >= 1 && bumps <= 3);
});
test('총알은 장애물에 막히고, 여러 번 맞으면 부서진다', () => {
  const s = empty(go(make(), 300)); s.player.x = 180; s.player.y = 200; s._block('desk', 180, 330); let broken = 0;
  for (let i = 0; i < 400 && s.blocks.length; i++) { s.chaser.y = -40; s.step({ dx: 0, dy: 0 }); broken += s.drainEvents().filter((e) => e.k === 'break').length; if (s.blocks.length) { s.blocks[0].y = 330; for (const q of s.bullets) assert.ok(q.y < 345, '장애물을 뚫고 지나감'); } }
  assert.equal(broken, 1); assert.equal(s.blocks.length, 0);
});
test('다치면 어둠이 다가오고, 가만히 두면 제자리로 물러난다', () => {
  const s = empty(go(make(), 600)); s.player.y = 560; go(s, 200); const rest = s.chaser.y; s._hurtPlayer(5); go(s, 40); assert.ok(s.chaser.y > rest + CHASE.hurt * 0.6, `${rest} → ${s.chaser.y}`); go(s, 600); assert.ok(Math.abs(s.chaser.y - s.rest()) < 3);
});
test('잡히면 크게 다치고, 어둠은 물러나며, 나는 앞으로 튕겨 나가고 가까운 장애물은 부서진다', () => {
  const s = empty(go(make(), 600)); s.player.x = 180; s.player.y = s.chaser.y - 10; s.player.inv = 0; s._block('locker', 180, s.chaser.y + 60); const y = s.player.y, c = s.chaser.y, hp = s.player.hp; let caught = 0;
  for (let i = 0; i < 40; i++) { s.step({ dx: 0, dy: 0 }); caught += s.drainEvents().filter((e) => e.k === 'caught').length; }
  assert.equal(caught, 1); assert.ok(hp - s.player.hp >= 20); assert.ok(s.chaser.y < c - 40); assert.ok(s.player.y > y + 50); assert.equal(s.blocks.length, 0); assert.ok(s.player.inv > 0);
});
test('덮치기는 빨간 띠로 먼저 알리고 나서 온다', () => {
  const s = make(7); let warn = 0, reach = 0; go(s, s.due, { each: (q) => { const c = q.chaser; if (c.state === 'warn') { warn += 1; assert.equal(c.reach, 0); } else if (warn && c.state === 'lunge') { assert.ok(warn >= 45, `예고 ${warn}틱`); warn = 0; reach += 1; } assert.ok(c.reach <= CHASE.lunge + 1e-6); } });
  assert.ok(reach >= 4, `${reach}번`);
});
test('공부하는 동안에는 책을 타고 떠서 길을 계속 간다. 보스는 다가오지 못하고, 마치면 멀리 밀려난다', () => {
  const s = ride(5), h = s.helper; s.chaser.y = 150; s.chaser.push = 0; const d = s.dist; go(s, 1); assert.ok(s.air > 0);
  go(s, 40); assert.equal(s.air, 1); assert.ok(s.dist - d > 41 * CHASE.speed[0] * 0.9, `길은 멈추지 않는다: ${s.dist - d}`); assert.ok(s.helperShield(), '선생님이 길에 떠밀려 가지 않는다'); assert.ok(s.chaser.y <= 150);
  const before = s.chaser.y; while (!(h.guard > 0)) go(s, 1); go(s, 60); assert.ok(s.chaser.y < before - CHASE.study * 0.7, `${before} → ${s.chaser.y}`);
  let t = 0; while (s.air > 0) { go(s, 1); assert.ok(++t < 400); } assert.ok(!s.helperShield(), '공부가 끝나면 내려앉는다');
});
test('나는 동안 선생님은 내가 어디로 가든 옆에서 따라온다', () => {
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) {
    const s = ride(5), h = s.helper, p = s.player; let n = 0; while (h.state === 'wait') { s.choices = null; empty(s); s.step({ dx, dy }); s.drainEvents(); if (h.state === 'wait') assert.ok(s.helperShield(), `${dx},${dy} ${n}틱: 선생님과 떨어졌다`); assert.ok(++n < 1500); }
    assert.ok(Math.hypot(h.x - p.x, h.y - p.y) > 20, '나와 겹치지 않는다'); assert.ok(h.x >= 48 && h.x <= W - 48 && h.y >= 48 && h.y <= H - 48, `${h.x},${h.y}`);
  }
});
test('떠 있으면 장애물이 발밑으로 지나가고, 내려앉는 자리의 장애물은 부서져 끼지 않는다', () => {
  const s = ride(5), p = s.player; while (s.air < 1) go(s, 1); const at = () => { s.blocks = [{ kind: 'desk', x: p.x, y: p.y, w: 54, h: 32, hp: 99, maxhp: 99, vx: 0, flash: 0, id: 1 }]; };
  at(); const { x, y } = p; go(s, 1); assert.ok(Math.hypot(p.x - x, p.y - y) < 1e-6, '밀리지 않는다'); assert.equal(s.blocks.length, 1);
  while (s.air > 0) { at(); go(s, 1); } assert.equal(s.blocks.length, 0, '내려앉으며 부서진다'); assert.ok(p.inv > 0);
});
test('들르지 않은 선생님은 어둠이 오기 전에 떠난다', () => { const s = make(5); while (!s.helper) go(s, 1); s.player.x = s.helper.x > 180 ? 20 : 340; let t = 0; while (s.helper) { s.player.x = s.helper.x > 180 ? 20 : 340; s.player.y = 620; go(s, 1); if (s.helper && s.helper.state === 'wait') assert.ok(s.helper.y > s.front() - 2); assert.ok(++t < 900); } });
test('도움이 필요한 사람은 앞에서 나타나고, 못 도와줘도 어둠에 삼켜지지 않는다', () => {
  const s = make(9); while (!s.deeds.rescue) { s.helper = null; go(s, 1); } const rs = s.deeds.rescue; assert.ok(rs.y > H); assert.ok(rs.guards.every((e) => Math.hypot(e.x - rs.x, e.y - rs.y) < 60)); let done = false;
  s._fire = () => false; while (s.deeds.rescue === rs && rs.state === 'wait') { s.helper = null; s.player.x = rs.x > 180 ? 20 : 340; s.player.y = 600; s.player.inv = 9; go(s, 1, { each: (q) => { done ||= q.deeds.done > 0; } }); }
  assert.equal(rs.state, 'gone'); assert.ok(!done, '지키던 적이 어둠에 사라져도 구한 것으로 치지 않는다'); assert.ok(rs.y > s.front());
});
test('다친 친구는 곁에 있으면 함께 달리고, 떨어지면 뒤로 처진다', () => {
  const s = make(11); while (!s.deeds.escort) { s.helper = null; go(s, 1); } const es = s.deeds.escort; empty(s); s._spawnHelper = () => {}; assert.ok(es.y > H);
  while (es.y > 430) { s.player.x = 180; s.player.y = 330; go(s, 1); } const y = es.y; for (let i = 0; i < 120; i++) { s.player.x = es.x + 30; s.player.y = y; go(s, 1); } assert.ok(Math.abs(es.y - y) < 12, '함께 달린다'); const x = es.x;
  s.player.x = es.x > 180 ? 10 : 350; s.player.y = 630; const y2 = es.y; go(s, 40); assert.ok(es.y < y2 - 30, '뒤로 처진다'); assert.ok(Math.abs(es.x - x) < 60);
  let won = false; for (let i = 0; i < 900 && s.deeds.escort; i++) { s.player.x = Math.max(8, Math.min(352, es.x + 20)); s.player.y = Math.min(600, es.y + 20); s.chaser.y = -40; go(s, 1); won ||= s.deeds.escorts === 1; } assert.ok(won);
});
test('교문은 길이 멈출 때 바로 앞에 오고, 대결에서는 1편 규칙으로 돌아간다', () => {
  for (const seed of [1, 2, 3]) { const s = make(seed); go(s, s.due - 60); assert.ok(s.gate() > H + 14); go(s, 62); assert.equal(s.run, false); assert.ok(Math.abs(s.gate() - (H + 14)) < 2, `${s.gate()}`); assert.equal(s.blocks.length, 0, '대결 자리에는 장애물이 없다'); const b = s.enemies.find((e) => e.type === 'boss'); assert.ok(b && b.y < 260 && b.y > 30); const d = s.dist; go(s, 200); assert.equal(s.dist, d); }
});
test('보스를 이기면 깨끗하게 끝난다', () => { const s = make(4); go(s, s.due + 30); for (let i = 0; i < 6000 && !s.over; i++) { const b = s.enemies.find((e) => e.type === 'boss'); if (b) b.hp = Math.min(b.hp, 1); go(s, 1); } assert.equal(s.result, 'clear'); });
test('봇이 끝까지 달려도 숫자가 깨지지 않고, 같은 씨앗은 같은 판이 된다. 에코 기록은 창 안에 있다', () => {
  let echoes = [];
  for (let n = 0; n < 4; n++) {
    const a = make(40 + n, echoes), b = make(40 + n, echoes); while (!a.over && a.tick < 12000) { const i = runner(a); a.step(i); b.step(i); a.drainEvents(); b.drainEvents(); for (const q of [a.player.x, a.player.y, a.dist, a.chaser.y]) assert.ok(Number.isFinite(q)); }
    assert.ok(a.over); assert.equal(a.tick, b.tick); assert.equal(a.kills, b.kills); assert.equal(a.dist, b.dist); const e = a.exportEcho(); assert.equal(e.path.length, e.ticks * 2); assert.ok(e.path.every((v, i) => v >= 0 && v <= (i % 2 ? H : W))); echoes = EchoSim.addEcho(echoes, e, 10).list;
  }
});
test('예전 교실 버전에서 저장한 에코도 함께 달릴 수 있다', () => { const path = []; for (let i = 0; i < 9000; i++) path.push(180 + Math.sin(i / 50) * 150, 40 + (i % 500)); const s = make(6, [{ path, ups: [{ t: 10, id: 'dmg' }], kills: 1, ticks: 9000 }]); go(s, 7000); assert.ok(s.tick >= 6000); assert.equal(s.echoes.length, 1); });

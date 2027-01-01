import test from 'node:test';
import assert from 'node:assert/strict';
import EchoSim from '../../src/sim.js';
import { Sim, TEACHER } from '../src/rules.js';

const { TICK, W, H, TUNING } = EchoSim;
/** 선생님이 온 순간까지 보낸 판. 나는 원의 (dx, dy) 자리에 선다 */
function visit(seed = 5, dx = 0, dy = 30) {
  const s = new Sim({ seed, echoes: [], world: 'school' });
  while (!s.helper) { s.player.hp = s.player.maxhp; if (s.choices) s.choose(s.choices[0].id); s.step({ dx: 0, dy: 0 }); s.drainEvents(); }
  s.enemies.length = s.ebullets.length = s.hazards.length = 0; s._spawnLogic = () => {}; s.player.x = s.helper.x + dx; s.player.y = s.helper.y + dy; s.player.inv = 0; s.player.cd = 1e9; return s;
}
const near = (s) => Math.min(...s.enemies.map((e) => Math.hypot(e.x - s.helper.x, e.y - s.helper.y) - e.r - s.helper.r));

test('선생님의 원은 1편보다 크고, 언제나 경기장 안에 다 들어온다', () => {
  for (let seed = 1; seed <= 40; seed++) { const h = visit(seed).helper; assert.equal(h.r, TEACHER.r); assert.ok(h.r > 46 * 1.5); assert.ok(h.x >= h.r && h.x <= W - h.r && h.y >= h.r && h.y <= H - h.r, `${h.x},${h.y}`); }
});
test('기다리는 시간이 늘었고, 선물을 준 뒤에도 정해진 만큼 더 지켜 준 다음 떠난다', () => {
  const s = visit(); let gift = 0, safe = 0;
  while (s.helper) { s.step({ dx: 0, dy: 0 }); for (const ev of s.drainEvents()) if (ev.k === 'helped') gift += 1; if (s.helperShield()) safe += 1; if (s.choices) s.choose(s.choices[0].id); }
  assert.equal(gift, 1, '선물은 한 번만'); assert.equal(s.helped, 1); assert.ok(Math.abs(safe - (TUNING.helperNeed + TEACHER.guard * TICK)) <= 2, `${safe}틱 보호`);
  const far = visit(5, 0, 0); far.player.x = far.helper.x > W / 2 ? 10 : W - 10; far.player.y = H - 20; let t = 0; while (far.helper.state === 'wait') { far.step({ dx: 0, dy: 0 }); t += 1; } assert.ok(Math.abs(t - TEACHER.stay * TICK) <= 2); assert.equal(far.helper.state, 'gone');
});
test('내가 원 안에 있으면 적과 보스도 못 들어오고, 안에 있던 적은 밀려나며, 나는 다치지 않는다', () => {
  for (const type of ['hw', 'test', 'alarm', 'late', 'boss']) {
    for (const top of [false, true]) {
    const s = visit(7), h = s.helper, hp = s.player.hp; if (top) { h.y = 95; s.player.y = 120; }
    for (const [x, y] of [[0, 0], [20, 10], [h.r + 40, 0], [-h.r - 40, 20], [0, -h.r - 50]]) s._make(type, h.x + x, h.y + y, 0);
    const since = new Map();   // 원 안에서 새로 나타난 적도 있으므로, 20틱 안에는 밖으로 밀려나 있어야 한다
    for (let t = 0; t < 200; t++) {
      s.step({ dx: 0, dy: 0 }); s.drainEvents(); if (s.choices) s.choose(s.choices[0].id); if (!s.helperShield()) break;
      for (const e of s.enemies) { const out = Math.hypot(e.x - h.x, e.y - h.y) - e.r - h.r; if (!since.has(e) || out > -0.01) since.set(e, t); assert.ok(Number.isFinite(out)); assert.ok(t - since.get(e) <= 20, `${type}: ${e.type}이(가) ${t}틱에 ${out.toFixed(1)}만큼 들어옴`); }
    }
    assert.ok(s.enemies.length >= 5); assert.ok(s.player.hp >= hp, type);
    }
  }
});
test('원 안에서는 총알과 떨어지는 돌에도 다치지 않고, 원 밖에서는 그대로 다친다', () => {
  const hit = (dx, dy) => { const s = visit(5, dx, dy), p = s.player; s.hazards.push({ kind: 'drop', x: p.x, y: p.y, r: TUNING.dropR, state: 'warn', t: TUNING.dropWarn - 3, warn: TUNING.dropWarn }); const hp = p.hp; for (let t = 0; t < 10; t++) s.step({ dx: 0, dy: 0 }); return hp - p.hp; };
  assert.equal(hit(0, 30), 0); assert.ok(hit(0, TEACHER.r + 40) > 0);
});
test('원 밖에 있으면 적은 자유롭게 지나다닌다', () => {
  const s = visit(); s.player.x = s.helper.x; s.player.y = Math.min(H - 20, s.helper.y + s.helper.r + 60); s._make('hw', s.helper.x, s.helper.y - 20, 0); s.step({ dx: 0, dy: 0 }); assert.ok(near(s) < 0);
});
test('같은 씨앗이면 언제나 같은 판이 된다', () => {
  const play = () => { const s = new Sim({ seed: 9, echoes: [], world: 'school' }); for (let t = 0; t < 3000 && !s.over; t++) { if (s.choices) s.choose(s.choices[0].id); s.step({ dx: Math.sin(t / 50), dy: Math.cos(t / 70) }); s.drainEvents(); } return JSON.stringify([s.tick, s.kills, s.player.hp, s.enemies.map((e) => [e.x, e.y])]); };
  assert.equal(play(), play());
});

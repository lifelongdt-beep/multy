import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Matrix4, Scene, Vector3 } from 'three';
import EchoSim from '../../src/sim.js';
import { Chase } from '../src/chase.js';
import { S } from '../src/coords.js';
import { EVENTS } from '../src/events.js';
import { View } from '../src/view.js';
import { runner } from './runner.js';

const opts = (seed, echoes = []) => ({ seed, echoes, world: 'school' }), HH = EchoSim.H * S / 2;
const play = (s, view, until) => { for (let t = 0; !s.over && t < 20000 && !until(s); t++) { s.player.hp = s.player.maxhp; if (s.choices) s.choose(s.choices[0].id); s.step(runner(s, { study: true, help: true })); for (const ev of s.drainEvents()) view.event(ev, s); view.sync(s, t * 16.7, 1); } };
const at = (pool, i = 0) => { const m = new Matrix4(); pool.mesh.getMatrixAt(i, m); return new Vector3().setFromMatrixPosition(m); };
const size = (pool, i = 0) => { const m = new Matrix4(); pool.mesh.getMatrixAt(i, m); return m.getMaxScaleOnAxis(); };

test('추격전이 알리는 모든 사건을 소리와 화면이 처리한다', () => {
  const src = fs.readFileSync(new URL('../src/chase.js', import.meta.url), 'utf8'), kinds = new Set([...src.matchAll(/_ev\(\{ k: '(\w+)'/g)].map((m) => m[1]));
  for (const k of ['bump', 'break', 'caught', 'lungeWarn', 'lunge', 'throw', 'turn']) assert.ok(kinds.has(k), k);
  for (const k of kinds) assert.ok(k in EVENTS, k); assert.equal(EVENTS.break({ dark: true }), null, '어둠 속에서 부서지는 소리는 내지 않는다');
});
test('한 판을 끝까지 옮겨도 숫자가 멀쩡하고, 규칙 상태를 바꾸지 않는다', () => {
  let echoes = []; for (const seed of [3, 4]) {
    const s = new Chase(opts(seed, echoes)), plain = new Chase(opts(seed, echoes)), view = new View(new Scene()); let t = 0;
    for (; !s.over && t < 20000; t++) { const i = runner(s, { study: true, help: true }); for (const q of [s, plain]) { if (q.choices) q.choose(q.choices[0].id); q.step(i); } plain.drainEvents(); for (const ev of s.drainEvents()) view.event(ev, s); if (t % 3 === 0) { view.sync(s, t * 16.7, 3); for (const p of [view.person.kid, view.enemy.giant, view.enemy.boss, ...Object.values(view.block)]) for (let j = 0; j < p.mesh.count * 16; j++) assert.ok(Number.isFinite(p.mesh.instanceMatrix.array[j])); } }
    assert.deepEqual([s.tick, s.kills, s.player.hp, s.dist, s.result], [plain.tick, plain.kills, plain.player.hp, plain.dist, plain.result]); echoes = EchoSim.addEcho(echoes, s.exportEcho(), 10).list;
  }
});
test('달릴 때는 거대한 보스가 어둠 앞자락에, 돌아서면 작아져 제자리에 있다', () => {
  const s = new Chase(opts(7)), view = new View(new Scene()); play(s, view, (q) => q.tick > 600);
  assert.ok(view.moods && Object.keys(view.moods).length, '표정이 살아 있다'); assert.equal(view.enemy.giant.mesh.count, 1); assert.equal(view.enemy.boss.mesh.count, 0); const big = size(view.enemy.giant), z = at(view.enemy.giant).z, edge = s.front() * S - HH; assert.ok(z < edge && z > edge - 5, `${z} / ${edge}`); assert.ok(view.wave.group.visible);
  play(s, view, (q) => !q.run); play(s, view, (q) => q.tick > q.due + 130); assert.equal(view.enemy.giant.mesh.count, 0); assert.equal(view.enemy.boss.mesh.count, 1); assert.ok(size(view.enemy.boss) < big * 0.65, `${big} → ${size(view.enemy.boss)}`); assert.ok(!view.wave.group.visible);
});
test('주인공은 달릴 때 앞(아래)을 보고 뛰고, 돌아선 직후에는 보스를 바라본다', () => {
  const s = new Chase(opts(9)), view = new View(new Scene()), ahead = () => { const m = new Matrix4(); view.person.kid.mesh.getMatrixAt(0, m); return new Vector3(0, 0, 1).transformDirection(m); };
  const still = (n) => { for (let i = 0; i < n; i++) { s.player.hp = s.player.maxhp; if (s.choices) s.choose(s.choices[0].id); s.step({ dx: 0, dy: 0 }); for (const ev of s.drainEvents()) view.event(ev, s); view.sync(s, i * 16.7, 1); } };
  still(240); assert.ok(ahead().z > 0.8, `달릴 때 ${ahead().z}`); play(s, view, (q) => !q.run); s.player.x = s.chaser.x; s.player.y = 430; still(30); assert.ok(ahead().z < -0.6, `돌아섰을 때 ${ahead().z}`);
});
test('보건실 표지판은 앞에서 다가와, 친구가 다 왔을 때 나란해진다', () => {
  const s = new Chase(opts(12)), view = new View(new Scene()); play(s, view, (q) => q.deeds.escort?.state === 'walk'); assert.ok(s.deeds.escort, '다친 친구가 나오지 않음'); play(s, view, (q) => q.tick % 30 === 0);
  const es = s.deeds.escort, left = Math.abs(es.goal - es.x); assert.ok(left > 40); assert.ok(view.goal.y > es.y + 20, `${view.goal.y} / ${es.y}`);
  es.x = es.goal - es.dir * 0.01; view.sync(s, 0, 1); assert.ok(Math.abs(view.goal.y - es.y) < 2);
});
test('바닥의 흔적은 길과 함께 흐른다', () => {
  const s = new Chase(opts(5)), view = new View(new Scene()); play(s, view, (q) => q.tick > 300); view.waves.length = 0; view.waves.push({ x: 100, y: 400, r: 50, t: 0, c: '#ffffff' }); const d = s.dist; s.step({ dx: 0, dy: 0 }); s.drainEvents(); view.sync(s, 0, 0); assert.ok(Math.abs(view.waves[0].y - (400 - (s.dist - d))) < 1e-9 && s.dist > d);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { contact, headLift, legAngle, Walker } from '../src/motion.js';

const LEG = 27;
const side = (g, k) => g.phase + k * Math.PI;
/** 발의 앞뒤 위치와 높이 (몸 기준) */
const foot = (g, k) => LEG * Math.sin(legAngle(side(g, k), g.amp)), sole = (g, k) => g.h + LEG * (1 - Math.cos(legAngle(side(g, k), g.amp)));
const down = (g, k) => { const u = side(g, k) / Math.PI / 2 - 0.25; return u - Math.floor(u) < contact(g.amp); };
/** 일정한 빠르기로 걸려서 마지막 몇 걸음의 기록을 돌려준다 */
function walk(speed, ticks = 400, dt = 1) {
  const w = new Walker(LEG), log = []; let x = 0;
  for (let i = 0; i < ticks; i++) { x += speed * dt; log.push({ x, ...w.step(x, 0, dt) }); }
  return log.slice(-200);
}

for (const v of [0.75, 1.4, 2.1, 2.8]) test(`속도 ${v}: 디딘 발이 미끄러지지도, 바닥에서 뜨거나 파묻히지도 않는다`, () => {
  const l = walk(v); let slip = 0, n = 0;
  for (let i = 1; i < l.length; i++) for (const k of [0, 1]) if (down(l[i], k) && down(l[i - 1], k)) {
    slip = Math.max(slip, Math.abs(l[i].x - l[i - 1].x + foot(l[i], k) - foot(l[i - 1], k))); n += 1;
    assert.ok(Math.abs(sole(l[i], k)) < 0.05, `발바닥 높이 ${sole(l[i], k)}`);
  }
  assert.ok(n > 60); assert.ok(slip < v * 0.05, `한 틱에 최대 ${slip.toFixed(3)}만큼 미끄러짐`);
});
test('빨리 움직일수록 보폭이 넓어지고, 발놀림이 지나치게 빨라지지 않는다', () => {
  const rate = (v) => { const l = walk(v); let t = 0; for (let i = 1; i < l.length; i++) t += (l[i].phase - l[i - 1].phase + Math.PI * 2) % (Math.PI * 2); return t / (Math.PI * 2) / (l.length - 1) * 60; };
  assert.ok(walk(2.1).at(-1).amp > walk(0.75).at(-1).amp + 0.1);
  for (const v of [0.75, 2.1, 3]) assert.ok(rate(v) > 0.4 && rate(v) < 3.2, `속도 ${v}: 초당 ${rate(v).toFixed(2)}걸음`);
});
test('멈추면 다리를 모으고, 앉거나 뜨지 않는다', () => {
  const w = new Walker(LEG); let x = 0; for (let i = 0; i < 200; i++) w.step(x += 2, 0, 1);
  let g; for (let i = 0; i < 60; i++) g = w.step(x, 0, 1);
  assert.ok(g.amp < 0.01); assert.ok(Math.abs(g.h) < 0.05);
});
test('가는 쪽을 바라보고, 방향을 바꿔도 가까운 쪽으로 돈다', () => {
  const w = new Walker(LEG); let y = 0, x = 0;
  for (let i = 0; i < 60; i++) w.step(0, y -= 2, 1);
  assert.ok(Math.cos(w.yaw - Math.PI) > 0.98);
  for (let i = 0; i < 60; i++) w.step(x += 2, y, 1);
  assert.ok(Math.cos(w.yaw - Math.PI / 2) > 0.98);
});
test('걸을 때 머리는 거의 흔들리지 않는다', () => {
  const span = (a) => Math.max(...a) - Math.min(...a);
  for (const v of [0.75, 1.4, 2.1, 2.8]) {
    const l = walk(v), body = span(l.map((g) => g.h)), head = span(l.map((g) => g.h + LEG * headLift(g.phase, g.amp)));
    assert.ok(head < LEG * 0.035 && head < body * 0.25, `속도 ${v}: 몸 ${body.toFixed(2)}, 머리 ${head.toFixed(2)}`); assert.ok(span(l.map((g) => g.tilt)) < 0.005);
  }
});
test('좌우로 기울이는 값이 없다 (뒤뚱거림 방지)', () => { assert.deepEqual(Object.keys(walk(2).at(-1)).filter((k) => /roll/.test(k)), []); });
test('자리를 건너뛰거나 화면이 멈췄다 돌아와도 숫자가 깨지지 않는다', () => {
  const w = new Walker(LEG);
  for (const [x, y, dt] of [[10, 10, 1], [300, 500, 1], [300, 500, 0], [302, 500, 6], [302, 500, 1]]) for (const v of Object.values(w.step(x, y, dt))) assert.ok(Number.isFinite(v));
});

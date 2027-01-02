import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import EchoSim from '../../src/sim.js';
import { toWorld, fitCamera, S } from '../src/coords.js';
import { loadEchoes, loadLook, saveEchoes, saveLook, KEY, LOOK_KEY } from '../src/store.js';
import { Scaler } from '../src/scaler.js';

const { W, H } = EchoSim;
const fakeStorage = (init = {}) => ({ d: { ...init }, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = v; } });
const echo = (n, off = 0) => ({ path: Array.from({ length: n * 2 }, (_, i) => 100 + off + i * 0.37), ups: [{ t: 3, id: 'dmg' }], kills: 5, ticks: n });

test('좌표: 경기장 가운데가 원점, 아래쪽이 카메라 쪽(+z)', () => {
  assert.deepEqual(toWorld(W / 2, H / 2), { x: 0, y: 0, z: 0 });
  assert.deepEqual(toWorld(W, H, 20), { x: W / 2 * S, y: 20 * S, z: H / 2 * S });
});

for (const aspect of [0.42, 0.46, 0.56, 0.75, 1, 1.8]) {
  test(`카메라: 화면비 ${aspect}에서 네 모서리가 여백 안에 모두 보인다`, () => {
    const cam = new PerspectiveCamera(30, aspect, 0.1, 400);
    fitCamera(cam, aspect, 0.1, 0.06);
    const pts = [[0, 0], [W, 0], [0, H], [W, H]].map(([x, y]) => { const p = toWorld(x, y); return new Vector3(p.x, p.y, p.z).project(cam); });
    for (const p of pts) {
      assert.ok(Math.abs(p.x) <= 1.001, `x ${p.x}`);
      assert.ok(p.y <= 1 - 0.1 * 2 + 0.001 && p.y >= -1 + 0.06 * 2 - 0.001, `y ${p.y}`);
    }
    // 쓸데없이 멀지 않다: 가로나 세로 중 하나는 꽉 찬다
    const wide = Math.max(...pts.map((p) => Math.abs(p.x))), tall = (pts[0].y - pts[2].y) / (2 - 0.32);
    assert.ok(wide > 0.97 || tall > 0.97, `가로 ${wide} 세로 ${tall}`);
  });
}

test('저장: 에코가 그대로 돌아온다', () => {
  const st = fakeStorage(), e = echo(500);
  assert.equal(saveEchoes(st, { echoes: [e], runs: 3 }), true);
  const r = loadEchoes(st);
  assert.equal(r.runs, 3); assert.equal(r.echoes.length, 1);
  r.echoes[0].path.forEach((v, i) => assert.ok(Math.abs(v - e.path[i]) <= 0.0501));
  assert.deepEqual(r.echoes[0].ups, e.ups); assert.equal(r.echoes[0].ticks, 500);
  assert.ok(KEY.startsWith('echo2-'));
});

test('저장: 내용이 깨졌거나 저장이 막혀도 에코 0명으로 시작한다', () => {
  for (const bad of ['{', 'null', '{"echoes":3}', '{"echoes":[{"p":"@@"}]}', '[]', '{"echoes":[{"p":"AAA="}]}']) {
    assert.deepEqual(loadEchoes(fakeStorage({ [KEY]: bad })), { echoes: [], runs: 0 }, bad);
  }
  const blocked = { getItem() { throw new Error('막힘'); }, setItem() { throw new Error('막힘'); } };
  assert.deepEqual(loadEchoes(blocked), { echoes: [], runs: 0 });
  assert.equal(saveEchoes(blocked, { echoes: [], runs: 0 }), false);
  assert.deepEqual(loadEchoes(null), { echoes: [], runs: 0 });
});

test('에코 정원: 11명째가 오면 1편처럼 가장 짧은 에코가 나가고 저장된다', () => {
  let list = []; for (let i = 0; i < 10; i++) list.push(echo(100 + i, i));
  const r = EchoSim.addEcho(list, echo(500), EchoSim.MAX_ECHOES);
  assert.equal(r.list.length, 10); assert.equal(r.removed[0].ticks, 100);
  const st = fakeStorage(); saveEchoes(st, { echoes: r.list, runs: 11 });
  assert.equal(loadEchoes(st).echoes.length, 10);
});

test('해상도: 느릴 때만 내려가고 0.6 아래로는 안 내려간다', () => {
  const fast = new Scaler(2); for (let i = 0; i < 600; i++) assert.equal(fast.frame(16.7), null);
  assert.equal(fast.ratio, 2);
  const slow = new Scaler(2); let changes = 0;
  for (let i = 0; i < 3000; i++) if (slow.frame(40) !== null) changes++;
  assert.ok(changes > 1); assert.ok(Math.abs(slow.ratio - 0.6) < 1e-9);
  const hiccup = new Scaler(2); for (let i = 0; i < 300; i++) hiccup.frame(i === 50 ? 3000 : 16.7);   // 앱을 잠깐 내렸다 온 것은 무시
  assert.equal(hiccup.ratio, 2);
});

test('그림 스타일과 효과 스위치를 기억하고, 저장이 깨져도 기본값으로 시작한다', () => {
  const st = fakeStorage(); assert.deepEqual(loadLook(st), { skin: 'real', flags: {} });
  saveLook(st, { skin: 'toy', flags: { shadow: false } }); assert.deepEqual(loadLook(st), { skin: 'toy', flags: { shadow: false } });
  for (const bad of ['{', 'null', '{"skin":"x","flags":3}']) assert.deepEqual(loadLook(fakeStorage({ [LOOK_KEY]: bad })), { skin: 'real', flags: {} });
  assert.ok(LOOK_KEY.startsWith('echo2-') && LOOK_KEY !== KEY);
});

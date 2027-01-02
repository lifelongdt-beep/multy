import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import EchoSim from '../../src/sim.js';
import { blinkOf, FACE, poseCode } from '../src/faces.js';
import { echoFace, heroFace, HOLD, hurtFace, idle, Mood, rescueFace, show, study, teach } from '../src/mood.js';
import { PERSON } from '../src/models.js';
import { REAL_PERSON } from '../src/real.js';
import { POSE, RIG } from '../src/surface.js';

const NAMES = Object.keys(FACE);
/** 표정 하나에서 보이는 얼굴 조각들: 눈높이 위·아래로 나눠 모양을 글로 적는다 */
function seen(g, f) {
  const p = g.getAttribute('position'), r = g.getAttribute('aRig'), b = g.getAttribute('aPivB'); let eyes = 0, mouth = 0, back = 0, eyeY = 0; const key = [];
  for (let i = 0; i < p.count; i++) if (r.getX(i) === RIG.head && b.getZ(i) > 0) eyeY = b.getY(i);
  g.computeBoundingBox(); const wide = g.boundingBox.max.x;
  for (let i = 0; i < p.count; i++) {
    if (r.getX(i) !== RIG.head || b.getX(i) < 1 || !((b.getX(i) >> f) & 1)) continue;
    const x = p.getX(i), y = p.getY(i) - eyeY; if (p.getZ(i) < 0) back++;
    if (Math.abs(x) < 0.17 * wide && y < -0.1) mouth++; else if (Math.abs(y) < 0.15) eyes++;
    if (i % 3 === 0) key.push(Math.round(x * 50), Math.round(y * 50));
  }
  return { eyes, mouth, back, key: key.join() };
}
for (const [skin, set] of Object.entries({ 장난감: PERSON, 사실적: REAL_PERSON })) for (const who of Object.keys(set)) {
  test(`${skin} ${who}: 열 가지 표정마다 눈과 입이 있고, 모두 다르게 생겼다`, () => {
    const g = set[who](), looks = NAMES.map((n) => [n, seen(g, FACE[n])]);
    for (const [n, s] of looks) { assert.ok(s.eyes > 20, `${n} 눈 ${s.eyes}`); assert.ok(s.mouth > 20, `${n} 입 ${s.mouth}`); assert.equal(s.back, 0, `${n}: 얼굴 뒤쪽에 붙은 조각`); }
    assert.equal(new Set(looks.map(([, s]) => s.key)).size, NAMES.length);
  });
}
test('얼굴 조각은 모두 바깥을 향한다 (뒤집히면 화면에서 사라진다)', () => {
  for (const set of [PERSON, REAL_PERSON]) {
    const g = set.friend(), p = g.getAttribute('position'), b = g.getAttribute('aPivB'), r = g.getAttribute('aRig'), ix = g.index ? g.index.array : [...Array(p.count).keys()]; let bad = 0, all = 0;
    for (let i = 0; i < ix.length; i += 3) {
      const [a, c, d] = [ix[i], ix[i + 1], ix[i + 2]]; if (r.getX(a) !== RIG.head || b.getX(a) < 1) continue;
      const z = (p.getX(c) - p.getX(a)) * (p.getY(d) - p.getY(a)) - (p.getX(d) - p.getX(a)) * (p.getY(c) - p.getY(a)); if (Math.abs(z) < 1e-9) continue; all++; if (z < 0) bad++;
    }
    assert.ok(all > 500 && bad / all < 0.01, `${bad}/${all}`);
  }
});
test('몸짓·표정·눈 깜빡임을 숫자 하나에 담아도 셰이더가 그대로 풀어낸다', () => {
  for (const pose of Object.values(POSE)) for (const f of Object.values(FACE)) for (const b of [0, 0.5, 1]) { const c = Math.fround(poseCode(pose, f, b)) | 0; assert.deepEqual([c & 7, (c >> 3) & 15, (c >> 7) / 8], [pose, f, b]); }
});
test('눈은 가끔, 짧게 깜빡인다', () => {
  for (const seed of [0, 1, 7]) { let shut = 0, times = 0, was = 0; for (let t = 0; t < 60000; t += 16) { const b = blinkOf(t, seed); assert.ok(b >= 0 && b <= 1); if (b > 0.5) shut++; if (b > 0.5 && was <= 0.5) times++; was = b; } assert.ok(times >= 10 && times <= 40, `1분에 ${times}번`); assert.ok(shut / 3750 < 0.07); }
});
test('표정은 금방 바뀌지 않지만, 아플 때는 바로 바뀐다', () => {
  const m = new Mood(); m.feel('brave', 0, 1); assert.equal(m.face, 'brave');
  m.feel('smile', 0, 1); assert.equal(m.face, 'brave'); m.feel('ouch', 0, 1); assert.equal(m.face, 'ouch');
  m.feel('happy', 0, 1); assert.equal(m.face, 'ouch'); m.feel('happy', 0, HOLD); assert.equal(m.face, 'happy');
});
test('상황에 맞는 표정', () => {
  const sim = (o = {}) => ({ player: { x: 0, y: 0, hp: 100, maxhp: 100 }, hazards: [], enemies: [], ...o }), s = { ouch: 0, cheer: 0, treat: 0 }, f = (o, e = {}, still = 0) => heroFace(sim(o), { ...s, ...e }, still, 0);
  assert.equal(f(), 'smile'); assert.equal(f({}, { ouch: 5, cheer: 5 }), 'ouch'); assert.equal(f({}, { cheer: 5 }), 'happy'); assert.equal(f({}, { treat: 5 }), 'star');
  assert.equal(f({ enemies: [{ x: 40, y: 0, r: 14 }] }), 'brave'); assert.equal(f({ enemies: [{ x: 400, y: 0, r: 14 }] }), 'smile'); assert.equal(f({ hazards: [{ state: 'warn', x: 10, y: 0, r: 40 }] }), 'wow');
  assert.equal(f({ player: { x: 0, y: 0, hp: 20, maxhp: 100 } }), 'worry'); assert.equal(f({}, { near: 0.3 }), 'worry'); assert.equal(f({}, { near: 0.8 }), 'wow'); assert.equal(f({ over: true, result: 'clear' }), 'star'); assert.equal(f({ over: true, result: 'dead' }), 'cry');
  assert.equal(hurtFace({ state: 'walk', inv: 0 }, 10, 300), 'cry'); assert.equal(hurtFace({ state: 'walk', inv: 0 }, 400, 300), 'smile'); assert.equal(hurtFace({ state: 'walk', inv: 0 }, 400, 60), 'star'); assert.equal(hurtFace({ state: 'walk', inv: 0, waiting: true }, 400, 300), 'worry');
  assert.equal(rescueFace({ state: 'wait', kind: 'child', t: 0 }), 'cry'); assert.equal(rescueFace({ state: 'done', kind: 'child', t: 0 }), 'happy'); assert.equal(echoFace({ inv: 3 }, 0, 0, 0), 'ouch');
  const used = new Set(); for (let t = 0; t < 30000; t += 100) { used.add(show(t)); assert.ok(FACE[idle(t, 3)] !== undefined); } assert.ok(used.size >= 7);
});
test('한 판 동안 내 얼굴에 여러 표정이 나온다', () => {
  const sim = new EchoSim.Sim({ seed: 5, echoes: [], world: 'school' }), m = new Mood(), used = {}, s = { ouch: 0, cheer: 0, treat: 0 }; let flips = 0, last = '';
  for (let i = 0; i < EchoSim.RUN_TICKS && !sim.over; i++) {
    if (sim.choices) sim.choose(sim.choices[0].id);
    sim.step({ dx: Math.cos(i / 90), dy: Math.sin(i / 90) });
    for (const e of sim.drainEvents()) { if (e.k === 'hurt') s.ouch = 34; if (e.k === 'gotItem') s.treat = 70; if (e.k === 'helped') s.cheer = 50; }
    for (const k in s) s[k] = Math.max(0, s[k] - 1);
    m.feel(heroFace(sim, s, 0, i * 16), i * 16, 1); used[m.face] = (used[m.face] || 0) + 1; if (m.face !== last) { flips++; last = m.face; }
  }
  assert.ok(Object.keys(used).length >= 5, JSON.stringify(used)); assert.ok(flips / (sim.tick / 60) < 1.5, `1초에 ${flips / (sim.tick / 60)}번`);
});
test('사람은 2등신: 머리가 키의 절반쯤이다', () => {
  for (const [skin, set] of Object.entries({ 장난감: PERSON, 사실적: REAL_PERSON })) for (const who of ['kid', 'friend']) {
    const g = set[who](), p = g.getAttribute('position'), r = g.getAttribute('aRig'); let top = 0, chin = 9;
    for (let i = 0; i < p.count; i++) { top = Math.max(top, p.getY(i)); if (r.getX(i) === RIG.head && Math.abs(p.getX(i)) > 0.2) chin = Math.min(chin, p.getY(i)); }
    const heads = top / (top - chin); assert.ok(heads > 1.7 && heads < 2.15, `${skin} ${who}: ${heads.toFixed(2)}등신`);
  }
});
test('나를 밝게 번지게 하는 흰 윤곽선을 쓰지 않는다', () => { assert.ok(!/LINE = \{ hero: \[\['#f/i.test(fs.readFileSync(new URL('../src/view.js', import.meta.url), 'utf8'))); });

test('공부 구역 안에서는 나와 선생님이 여러 표정으로 배우고 가르친다', () => {
  const learn = new Set(), t = new Set(); for (let now = 0; now < 9000; now += 100) { learn.add(study(now)); t.add(teach(now)); }
  for (const s of [learn, t]) { assert.ok(s.size >= 3); for (const f of s) assert.ok(f in FACE, f); }
});

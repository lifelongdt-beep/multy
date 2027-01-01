import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import EchoSim from '../../src/sim.js';
import { ENEMY, PERSON, ITEM, BURST } from '../src/models.js';

const src = fs.readFileSync(new URL('../../src/sim.js', import.meta.url), 'utf8');
const listAfter = (re) => [...src.matchAll(re)].flatMap((m) => [...m[1].matchAll(/'(\w+)'/g)].map((x) => x[1]));

test('학교의 모든 방해 요소와 보스에 모양과 처치 색이 있다', () => {
  for (const t of [...Object.keys(EchoSim.WORLDS.school.enemies), 'boss']) { assert.ok(ENEMY[t], t); assert.ok(BURST[t], t); }
});
test('규칙이 만드는 사람과 줍는 물건에 모두 모양이 있다', () => {
  const kinds = listAfter(/const kinds = \[([^\]]+)\]/g);
  assert.ok(kinds.length >= 6);
  for (const k of kinds) assert.ok(PERSON[k] || ITEM[k], k);
  for (const k of ['teacher', 'kid']) assert.ok(PERSON[k], k);
  for (const k of ['gem', 'milk', 'pencil', 'orb', 'anger', 'heart', 'bang', 'arrow', 'gift', 'cube']) assert.ok(ITEM[k], k);
});
for (const [group, set] of Object.entries({ ENEMY, PERSON, ITEM })) for (const k of Object.keys(set)) {
  test(`모양 ${group}.${k}: 가볍고, 색이 있고, 바닥 위에 있다`, () => {
    const g = set[k](), p = g.getAttribute('position');
    assert.ok(p.count / 3 <= (k === 'boss' ? 4500 : group === 'PERSON' ? 2500 : 1600), `삼각형 ${p.count / 3}`);
    assert.equal(g.getAttribute('color').count, p.count); assert.equal(g.getAttribute('normal').count, p.count);
    assert.ok(p.array.every(Number.isFinite));
    g.computeBoundingBox();
    if (group !== 'ITEM') assert.ok(g.boundingBox.min.y >= -0.05, `바닥 ${g.boundingBox.min.y}`);
  });
}

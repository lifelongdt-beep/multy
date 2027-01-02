import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import EchoSim from '../../src/sim.js';
import { ENEMY, PERSON, ITEM, BURST, clinicSign } from '../src/models.js';
import { REAL_ENEMY, REAL_PERSON } from '../src/real.js';
import { RIG, SURF } from '../src/surface.js';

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
const NEED = { position: 3, normal: 3, color: 3, aSurf: 4, aTex: 4, aRig: 4, aPivA: 3, aPivB: 3 };
/** 셰이더가 읽는 값이 모두 있고, 숫자가 멀쩡하고, 너무 무겁지 않은지 */
function check(g, limit, floor = true) {
  const n = g.getAttribute('position').count, tris = (g.index ? g.index.count : n) / 3;
  assert.ok(tris <= limit, `삼각형 ${tris}`);
  for (const [k, size] of Object.entries(NEED)) { const a = g.getAttribute(k); assert.ok(a, k); assert.equal(a.count, n, k); assert.equal(a.itemSize, size, k); assert.ok(a.array.every(Number.isFinite), k); }
  const rig = g.getAttribute('aRig'); for (let i = 0; i < n; i++) assert.ok(Object.values(RIG).includes(rig.getX(i)) && rig.getW(i) > 0 && rig.getW(i) <= 1);
  g.computeBoundingBox(); if (floor) assert.ok(g.boundingBox.min.y >= -0.05, `바닥 ${g.boundingBox.min.y}`);
  return new Set(Array.from({ length: n }, (_, i) => rig.getX(i)));
}
/** 보스는 마주 볼 때(boss)와 쫓아올 때(giant) 가운데 하나만 화면에 나온다 */
const walks = (joints, name) => { for (const j of ['legL', 'legR', 'armL', 'armR', 'head']) assert.ok(joints.has(RIG[j]), `${name}: ${j} 관절`); };
for (const [group, set] of Object.entries({ ENEMY, PERSON, ITEM })) for (const k of Object.keys(set)) {
  test(`장난감 ${group}.${k}: 가볍고, 재질과 관절이 있고, 바닥 위에 있다`, () => {
    const joints = check(set[k](), k === 'boss' || k === 'giant' ? 4500 : group === 'PERSON' ? 4700 : 1600, group !== 'ITEM');
    if (group === 'PERSON') walks(joints, k);
  });
}
test('보건실 표지판', () => { check(clinicSign(), 1600); });
test('사실적 스킨에 장난감 스킨과 똑같은 종류가 모두 있다', () => {
  assert.deepEqual(Object.keys(REAL_PERSON).sort(), Object.keys(PERSON).sort());
  assert.deepEqual(Object.keys(REAL_ENEMY).sort(), Object.keys(ENEMY).sort());
});
for (const [group, set] of Object.entries({ REAL_ENEMY, REAL_PERSON })) for (const k of Object.keys(set)) {
  test(`사실적 ${group}.${k}: 재질이 여러 가지이고, 관절이 있고, 감당할 무게다`, () => {
    const g = set[k](), joints = check(g, k === 'boss' || k === 'giant' ? 17000 : group === 'REAL_PERSON' ? 20000 : 7000), a = g.getAttribute('aTex'), kinds = new Set(Array.from({ length: a.count }, (_, i) => a.getX(i)));
    if (group === 'REAL_PERSON') { walks(joints, k); assert.ok(kinds.size >= 5, `결 ${kinds.size}가지`); } else assert.ok(kinds.size >= 2, `결 ${kinds.size}가지`);
  });
}
test('두 스킨의 키가 비슷해서, 스킨을 바꿔도 크기가 달라 보이지 않는다', () => {
  const tall = (g) => { g.computeBoundingBox(); return g.boundingBox.max.y; };
  for (const k in PERSON) assert.ok(Math.abs(tall(PERSON[k]()) - tall(REAL_PERSON[k]())) < 0.45, k);
});
test('재질표의 값이 모두 범위 안에 있다', () => { for (const [k, v] of Object.entries(SURF)) { assert.ok(v.surf.every((n) => n >= 0 && n <= 1), k); assert.ok(Number.isInteger(v.tex[0]), k); } });

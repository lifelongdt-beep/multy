import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import EchoSim from '../../src/sim.js';
import * as words from '../src/words.js';

const { ITEMS, SYNERGY, PICK, SAY } = words, KO = /[ㄱ-ㅎ가-힣]/;
const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

test('1편 규칙에 있는 모든 아이템·조언·시너지에 짧은 영어 이름이 있다', () => {
  for (const u of EchoSim.UPGRADES) assert.ok(ITEMS[u.id], u.id);
  for (const k of Object.keys(EchoSim.WORLDS.school.helper.boons)) assert.ok(ITEMS['boon_' + k], k);
  for (const k of Object.keys(EchoSim.SYNERGIES)) assert.ok(SYNERGY[k], k);
  for (const [k, [name, effect]] of Object.entries(ITEMS)) assert.ok(name.length <= 11 && effect.length <= 8, k);
  for (const k of [...read('../../src/sim.js').matchAll(/_offer\([^\n]*, '(\w+)'\)/g)].map((m) => m[1])) assert.ok(PICK[k], k);
});
test('아이템 효과 숫자가 규칙과 같다', () => {
  const st = (o = {}) => ({ ...Object.fromEntries(EchoSim.UPGRADES.map((u) => [u.id, 0])), ...o }), d = (o) => EchoSim.derive(st(o)), base = d(), pct = (v) => `+${Math.round(v * 100)}%`, T = EchoSim.TUNING;
  assert.equal(ITEMS.rate[1], pct(1 / T.rateMul - 1)); assert.equal(ITEMS.dmg[1], pct(d({ dmg: 1 }).dmg / base.dmg - 1)); assert.equal(ITEMS.speed[1], pct(d({ speed: 1 }).speed / base.speed - 1)); assert.equal(ITEMS.crit[1], pct(d({ crit: 1 }).crit));
  assert.equal(d({ multi: 1 }).shots - base.shots, 1); assert.equal(d({ pierce: 1 }).pierce - base.pierce, 1); assert.equal(d({ orbit: 1 }).orbN, 1); assert.equal(ITEMS.regen[1], `+${d({ regen: 1 }).regen * EchoSim.TICK} HP/s`); assert.equal(ITEMS.boon_heal[1], pct(T.boonHealFrac));
});
test('화면에 나가는 말에 한국어가 없다', () => {
  const all = (o) => (typeof o === 'string' ? [o] : Object.values(o).flatMap(all));
  for (const s of all({ ...words })) assert.ok(!KO.test(s), s);
  const body = read('../index.html').replace(/<head>[\s\S]*<\/head>|<!--[\s\S]*?-->/g, ''); assert.ok(!KO.test(body), body.match(KO)?.input.slice(0, 50));
});
test('그래픽 스위치는 켜고 끌 때 화면이 정말 달라지는 것만 있다', () => {
  assert.deepEqual(Object.keys(words.EFFECTS), ['line', 'shadow', 'sunlight', 'ao', 'material', 'bloom', 'tone', 'impact', 'cinema', 'grass', 'sunset', 'birds', 'follow']);
  const shown = read('../src/hud.js') + read('../src/graphics.js'); for (const gone of ['fur', 'fog', 'mirror']) assert.ok(!new RegExp(`\\b${gone}\\b`, 'i').test(shown), gone);   // 효과가 잘 보이지 않아 뺀 것들
});
test('말풍선은 짧다', () => { for (const s of Object.values(SAY)) assert.ok(s.length <= 24, s); });

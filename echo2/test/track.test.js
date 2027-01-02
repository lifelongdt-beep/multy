import test from 'node:test';
import assert from 'node:assert/strict';
import { MeshBasicMaterial } from 'three';
import EchoSim from '../../src/sim.js';
import { BLOCK, CHIPS } from '../src/blocks.js';
import { BLOCKS, Chase, SPAN } from '../src/chase.js';
import { S } from '../src/coords.js';
import { shared } from '../src/surface.js';
import { Track } from '../src/track.js';

const { H, W } = EchoSim, HH = H * S / 2, L = SPAN * S, track = new Track(new MeshBasicMaterial());
const shown = (t) => Object.entries(t.kits).flatMap(([k, l]) => l.filter(([m]) => m.visible).map(([m]) => [k, m.position.z])).sort((a, b) => a[1] - b[1]);

test('장애물마다 모형과 부스러기 색이 있고, 모형이 막는 자리와 크기가 맞는다', () => {
  assert.deepEqual(Object.keys(BLOCK).sort(), Object.keys(BLOCKS).sort()); assert.deepEqual(Object.keys(CHIPS).sort(), Object.keys(BLOCKS).sort());
  for (const [k, { w, h }] of Object.entries(BLOCKS)) {
    const g = BLOCK[k](), n = g.getAttribute('position').count / 3; assert.ok(n < 2200, `${k} 삼각형 ${n}`); g.computeBoundingBox(); const { min, max } = g.boundingBox;
    assert.ok(Math.abs(max.x - min.x - w * S) < 0.55, `${k} 가로 ${max.x - min.x} / ${w * S}`); assert.ok(max.z - min.z < h * S + 0.5, `${k} 세로 ${max.z - min.z}`); assert.ok(min.y > -0.05, k);
  }
});
test('길 조각은 빈틈없이 이어져 늘 화면을 덮는다', () => {
  for (const dist of [0, 100, 479, 480, 5000, 12345.6]) {
    track.sync({ dist, zones: [{ from: -1e9, kind: 'class' }, { from: 1920, kind: 'hall' }, { from: 5760, kind: 'yard' }] }); const s = shown(track);
    for (let i = 1; i < s.length; i++) assert.ok(Math.abs(s[i][1] - s[i - 1][1] - L) < 1e-6);
    assert.ok(s[0][1] <= -HH - 10 && s.at(-1)[1] + L >= HH + 10, `${dist}: ${s[0][1]} ~ ${s.at(-1)[1] + L}`);
  }
});
test('구간은 정해진 자리에서 바뀌고, 운동장부터는 햇빛이 가득하다', () => {
  const zones = [{ from: -1e9, kind: 'class' }, { from: 1920, kind: 'hall' }, { from: 5760, kind: 'yard' }];
  track.sync({ dist: 1700, zones }); const s = shown(track), z = -HH + (1920 - 1700) * S;
  for (const [k, at] of s) assert.equal(k, at >= z - 1e-6 ? 'hall' : 'class'); assert.ok(track.doors[0].visible && Math.abs(track.doors[0].position.z - z) < 1e-6);
  track.sync({ dist: 5500, zones }); assert.ok(Math.abs(shared.uYard.value - (-HH + 260 * S)) < 1e-6); track.sync({ dist: 0, zones: [zones[0]] }); assert.ok(shared.uYard.value > 1e3);
});
test('실제 한 판 내내 길이 이어지고, 교문은 대결 때 화면 바로 아래에 서 있다가 이기면 열린다', () => {
  const s = new Chase({ seed: 5, echoes: [], world: 'school' });
  while (s.run && !s.over) { s.player.hp = s.player.maxhp; s.player.y = 400; s.player.x = W / 2; if (s.choices) s.choose(s.choices[0].id); s.step({ dx: 0, dy: 0 }); if (s.tick % 97 === 0) { track.sync({ dist: s.dist, zones: s.zones, gate: s.gate() }); const q = shown(track); assert.ok(q[0][1] <= -HH - 10 && q.at(-1)[1] + L >= HH + 10); } }
  track.sync({ dist: s.dist, zones: s.zones, gate: s.gate() }); assert.ok(track.pillars.visible && track.pillars.position.z > HH && track.pillars.position.z < HH + 2.5, track.pillars.position.z);
  assert.ok(track.leaves.every((m) => m.visible && Math.abs(m.position.x) < 1e-6)); for (let i = 0; i < 200; i++) track.sync({ dist: s.dist, zones: s.zones, gate: s.gate(), clear: true }, 0, 1); assert.ok(track.leaves[1].position.x > 6);
});

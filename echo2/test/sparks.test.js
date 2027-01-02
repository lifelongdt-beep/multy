import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene } from 'three';
import { Chase } from '../src/chase.js';
import { Sparks } from '../src/sparks.js';
import { View } from '../src/view.js';

test('불꽃은 저절로 사라진다', () => {
  const s = new Sparks(new Scene(), 50), frame = () => { s.begin(); s.tick(1); s.end(); };
  s.burst(10, 10, 5, 12, 3, '#ffffff'); s.pillar(10, 10, 9, 90, '#00ff00'); frame();
  assert.ok(s.geo.instanceCount >= 13); for (const a of [s.pos, s.axis, s.glow]) for (const v of a.array) assert.ok(Number.isFinite(v));
  for (let i = 0; i < 60; i++) frame(); assert.equal(s.live.length, 0); assert.equal(s.mesh.visible, false);
});

test('불꽃이 아무리 많아도 정해진 수를 넘지 않는다', () => {
  const s = new Sparks(new Scene(), 40); for (let i = 0; i < 40; i++) s.burst(0, 0, 5, 30, 4, '#ffffff');
  s.begin(); s.tick(1); s.end(); assert.ok(s.geo.instanceCount <= 40); assert.ok(s.live.length <= 260);
});

test('총알에는 빛 꼬리가 늘 붙고, 보석은 빛나거나 반짝이지 않는다', () => {
  const view = new View(new Scene()), sim = new Chase({ seed: 3, echoes: [] }), count = (o, now = 0) => { Object.assign(sim, { gems: [], bullets: [], ebullets: [], hazards: [], ...o }); view.sync(sim, now, 1); return view.sparks.n; };
  const gems = [1, 4, 9].map((v, i) => ({ x: 60 + i * 90, y: 300, v }));
  for (let now = 0; now < 2400; now += 60) assert.equal(count({ gems }, now), 0);
  assert.equal(view.item.gem.mesh.count, 3); assert.equal(count({ bullets: [{ x: 90, y: 200, vx: 0, vy: 5, tier: 0 }] }), 1); assert.equal(count({ ebullets: [{ x: 90, y: 200, r: 6 }] }), 1);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene } from 'three';
import { Sparks } from '../src/sparks.js';

test('불꽃은 저절로 사라지고, 스위치를 끄면 새로 생기지도 그려지지도 않는다', () => {
  const s = new Sparks(new Scene(), 50), frame = () => { s.begin(); s.tick(1); s.end(); };
  s.burst(10, 10, 5, 12, 3, '#ffffff'); s.pillar(10, 10, 9, 90, '#00ff00'); frame();
  assert.ok(s.geo.instanceCount >= 13); for (const a of [s.pos, s.axis, s.glow]) for (const v of a.array) assert.ok(Number.isFinite(v));
  for (let i = 0; i < 60; i++) frame(); assert.equal(s.live.length, 0); assert.equal(s.mesh.visible, false);
  s.on = false; s.burst(10, 10, 5, 12, 3, '#ffffff'); s.begin(); s.add(1, 1, 1, 1, '#ffffff', 1); s.end(); assert.equal(s.live.length, 0); assert.equal(s.geo.instanceCount, 0);
});

test('불꽃이 아무리 많아도 정해진 수를 넘지 않는다', () => {
  const s = new Sparks(new Scene(), 40); for (let i = 0; i < 40; i++) s.burst(0, 0, 5, 30, 4, '#ffffff');
  s.begin(); s.tick(1); s.end(); assert.ok(s.geo.instanceCount <= 40); assert.ok(s.live.length <= 260);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { Color, MeshBasicMaterial, Scene, Vector3 } from 'three';
import EchoSim from '../../src/sim.js';
import { Chase, SPAN } from '../src/chase.js';
import { S } from '../src/coords.js';
import { AFTERNOON, dayTime, sunAt } from '../src/daylight.js';
import { BLOOMS, FAR, Field, NEAR, paintPath, plantFlowers, plantGrass, sway } from '../src/field.js';
import { SUN } from '../src/surface.js';
import { Track } from '../src/track.js';
import { View } from '../src/view.js';
import { runner } from './runner.js';

const { H, W } = EchoSim, HW = W * S / 2, HH = H * S / 2, L = SPAN * S;
const zones = [{ from: -1e9, kind: 'class' }, { from: 1920, kind: 'hall' }, { from: 5760, kind: 'yard' }], opts = (seed) => ({ seed, echoes: [], world: 'school' });

test('풀과 꽃은 길 밖에만 뿌리를 내리고, 바람에 누워도 길 안을 거의 덮지 않는다', () => {
  const grass = [...plantGrass(HW, NEAR, 15, 11), ...plantGrass(NEAR, FAR, 8, 12)], flowers = [...plantFlowers(HW, NEAR, 9, 13), ...plantFlowers(NEAR, FAR, 6, 14)]; assert.ok(grass.length > 3000 && flowers.length > 150);
  for (const [x, z, h, , , , wide] of grass) { assert.ok(Math.abs(x) >= HW && z >= 0 && z < L && h > 0.1); assert.ok(h + wide - (Math.abs(x) - HW) < 0.45, `x ${x}, 키 ${h}`); }   // 키만큼 완전히 누워도 0.45칸(게임 좌표 9) 안쪽까지만
  for (const [x, z, h, , kind, , size] of flowers) { assert.ok(Math.abs(x) - size >= HW && z >= 0 && z < L); assert.ok(h + size - (Math.abs(x) - HW) < 0.75, `꽃 x ${x}, 키 ${h}`); assert.ok(BLOOMS[kind]); }
  const c = new Color(), hsl = {}; for (const [petal] of BLOOMS) { c.set(petal).getHSL(hsl); assert.ok(!(hsl.s > 0.5 && (hsl.h < 0.03 || hsl.h > 0.96) && hsl.l < 0.8), `${petal}는 적 총알과 비슷한 빨강`); }
});
test('들꽃은 같은 종류끼리 무리 지어 핀다', () => {
  const f = plantFlowers(HW, NEAR, 9, 13); let same = 0; for (const a of f) { const near = f.filter((b) => b !== a).sort((p, q) => Math.hypot(p[0] - a[0], p[1] - a[1]) - Math.hypot(q[0] - a[0], q[1] - a[1]))[0]; if (near[4] === a[4]) same++; } assert.ok(same / f.length > 0.75, `${same}/${f.length}`);
});
test('바닥 그림은 조각끼리 이어지고, 길 한가운데는 풀색이 아니다', () => {
  const N = 128, t = paintPath(N), at = (x, y) => [...t.image.data.slice((y * N + x) * 4, (y * N + x) * 4 + 3)], gap = (y0, y1) => { let d = 0; for (let x = 0; x < N; x++) { const a = at(x, y0), b = at(x, y1); d += Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]); } return d / N; };
  assert.ok(gap(N - 1, 0) < 1.6 * Math.max(gap(20, 21), gap(60, 61), gap(90, 91)), `${gap(N - 1, 0)}`);
  let g = 0, n = 0; for (let y = 0; y < N; y++) for (let x = Math.round(N * 0.27); x < N * 0.73; x++) { const [r, gg, b] = at(x, y); n++; if (gg > r + 18 && gg > b + 18) g++; } assert.ok(g / n < 0.12, `풀색 ${g / n}`);
});
test('교실은 한낮, 복도는 늦은 오후, 들판은 노을이고 시간은 거꾸로 가지 않는다', () => {
  let last = 0; for (let d = 0; d < 9000; d += 40) { const t = dayTime(d, zones.filter((z) => z.from < d + 1300)); assert.ok(t >= last - 1e-9 && t <= 1); last = t; }
  assert.equal(dayTime(1000, zones.slice(0, 1)), 0); assert.ok(dayTime(4900, zones.slice(0, 2)) <= AFTERNOON); assert.equal(dayTime(7400, zones), 1);
  const v = new Vector3(); assert.ok(sunAt(0, v).distanceTo(SUN) < 1e-9); assert.ok(sunAt(AFTERNOON, v).distanceTo(SUN) < 1e-9); assert.ok(sunAt(1, v).y < SUN.y - 0.15 && Math.abs(v.length() - 1) < 1e-9);
  const s = new Chase(opts(5)); while (s.run && !s.over) { s.player.hp = s.player.maxhp; if (s.choices) s.choose(s.choices[0].id); s.step({ dx: 0, dy: 0 }); } assert.equal(dayTime(s.dist, s.zones), 1, '대결 때는 완전한 노을');
});
test('풀은 들판에만 있고, 스위치와 느린 기기 설정을 따른다', () => {
  const t = new Track(new MeshBasicMaterial()), f = t.field, trees = () => t.kits.yard.flat().filter((m) => m.userData.field === 'wide' && m.visible).length, count = (k) => f.live.filter((m) => m.visible && (!k || m.userData.field === k)).length;
  t.sync({ dist: 1700, zones: zones.slice(0, 2) }); assert.equal(count(), 0); t.sync({ dist: 6500, zones }); assert.ok(count('near') >= 3 && count('bloom') >= 3); assert.equal(count('far') + trees(), 0, '좁은 화면에서는 바깥쪽을 그리지 않는다');
  f.wide = true; t.sync({ dist: 6500, zones }); assert.ok(count('far') >= 3); f.on = false; t.sync({ dist: 6500, zones }); assert.equal(count(), 0); assert.ok(trees() >= 3, '나무는 풀 스위치와 상관없다'); assert.ok(t.kits.yard[0][0].visible, '풀을 꺼도 바닥은 남는다');
  const all = f.geos.near.instanceCount; f.relax(true); assert.ok(Math.abs(f.geos.near.instanceCount - all / 2) <= 1); f.relax(false); assert.equal(f.geos.near.instanceCount, all);
});
test('주인공 자리의 풀이 갈라지고, 지나온 자취는 길과 함께 흘러가며 옅어진다', () => {
  const f = new Field(), p = sway.uPush.value, hero = { x: 300, y: 320 }; f.sync(hero, 0, null, 1); assert.deepEqual([p[0].x, p[0].y], [(300 - W / 2) * S, 0]); assert.ok(p[0].z > 1); assert.ok(sway.uFront.value < -100);
  for (let d = 2; d <= 120; d += 2) f.sync(hero, d, 90, 1); const on = p.slice(1).filter((v) => v.z > 0); assert.ok(on.length >= 2); assert.ok(on.every((v) => v.y <= p[0].y + 1e-9 && v.z < p[0].z)); assert.ok(Math.abs(sway.uFront.value - (90 * S - HH)) < 1e-9); f.clear(); f.sync(null, 0, null, 1); assert.ok(p.every((v) => v.z === 0));
});
test('들판은 규칙을 바꾸지 않는다 (같은 씨앗이면 화면이 있든 없든 같은 판)', () => {
  const a = new Chase(opts(21)), b = new Chase(opts(21)), view = new View(new Scene()); for (let t = 0; !a.over && a.tick < 5200; t++) { const i = runner(a, {}); for (const s of [a, b]) { s.player.hp = s.player.maxhp; if (s.choices) s.choose(s.choices[0].id); s.step(i); } b.drainEvents(); for (const ev of a.drainEvents()) view.event(ev, a); if (t % 5 === 0) view.sync(a, t * 16.7, 5); }
  assert.deepEqual([a.tick, a.kills, a.player.x, a.player.y, a.dist], [b.tick, b.kills, b.player.x, b.player.y, b.dist]); assert.ok(view.room.day > 0.9, '들판까지 갔다');
});

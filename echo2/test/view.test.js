import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Scene } from 'three';
import EchoSim from '../../src/sim.js';
import { View, FX_KINDS } from '../src/view.js';
import { EVENTS } from '../src/events.js';

const src = fs.readFileSync(new URL('../../src/sim.js', import.meta.url), 'utf8');

test('규칙이 만드는 모든 이펙트를 화면이 처리한다', () => {
  const kinds = new Set([...src.matchAll(/fx\.push\(\{[^}]*kind: '(\w+)'/g)].map((m) => m[1]));
  assert.ok(kinds.size >= 7);
  for (const k of kinds) assert.ok(FX_KINDS.includes(k), k);
});
test('규칙이 알리는 모든 사건을 처리한다', () => {
  const kinds = new Set([...src.matchAll(/_ev\(\{ k: '(\w+)'/g)].map((m) => m[1]));
  assert.ok(kinds.size >= 20);
  for (const k of kinds) assert.ok(k in EVENTS, k);
});

/** 가까운 적을 피해 도는 간단한 봇 */
export function bot(sim) {
  const p = sim.player; let dx = (180 - p.x) / 200, dy = (320 - p.y) / 200;
  for (const e of sim.enemies) { const x = p.x - e.x, y = p.y - e.y, d = Math.hypot(x, y) || 1; if (d < 90) { dx += x / d * (90 - d) / 30; dy += y / d * (90 - d) / 30; } }
  return { dx, dy };
}

test('봇으로 여러 판을 끝까지 옮겨도 오류와 잘못된 숫자가 없고, 규칙 상태를 바꾸지 않는다', () => {
  let echoes = []; const seen = new Set();
  for (let run = 0; run < 4; run++) {
    const opts = () => ({ seed: 100 + run, echoes, world: 'school' });
    const sim = new EchoSim.Sim(opts()), plain = new EchoSim.Sim(opts()), view = new View(new Scene());
    for (let t = 0; !sim.over && t < 20000; t++) {
      const i = bot(sim); sim.step(i); plain.step(i); plain.drainEvents();
      for (const ev of sim.drainEvents()) { view.event(ev, sim); seen.add(ev.k); }
      if (t % 3 === 0 || sim.over) {
        view.sync(sim, t * 16.7, 1);
        const drawn = Object.values(view.enemy).reduce((n, p) => n + p.mesh.count, 0);
        assert.equal(drawn, sim.enemies.length + (view.ghost ? 1 : 0), `틱 ${t}`);
        if (t % 60 === 0) for (const p of view.pools) { const a = p.mesh.instanceMatrix.array; for (let k = 0; k < p.mesh.count * 16; k++) if (!Number.isFinite(a[k])) assert.fail(`숫자 오류 ${t}`); }
      }
    }
    assert.ok(sim.over); assert.equal(sim.kills, plain.kills); assert.equal(sim.tick, plain.tick); assert.equal(sim.result, plain.result);
    echoes = EchoSim.addEcho(echoes, sim.exportEcho(), 10).list;
  }
  assert.ok(seen.has('kill') && seen.has('gem') && seen.has('helper'));
});

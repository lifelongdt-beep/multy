import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Matrix4, PerspectiveCamera, Scene, Vector3 } from 'three';
import EchoSim from '../../src/sim.js';
import { View, FX_KINDS } from '../src/view.js';
import { fitCamera, S, skyline } from '../src/coords.js';
import { EVENTS } from '../src/events.js';
import { SAY } from '../src/words.js';

const { TUNING } = EchoSim;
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
    if (run % 2) view.setSkin('real');   // 모형을 아직 빚지 않았어도 돌아가야 한다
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

test('다리를 다친 친구에게 목적지·길 안내·말풍선·진행률이 있고, 도착하면 고마워한다', () => {
  const sim = new EchoSim.Sim({ seed: 5, echoes: [], world: 'school' }), view = new View(new Scene()), said = new Set(); let arrows = 0, last = 0, done = false;
  const arrow = view.floor.arrow.bind(view.floor); view.floor.arrow = (...a) => { arrows += 1; arrow(...a); };
  for (let t = 0; t < 12000 && !sim.over; t++) {
    const es = sim.deeds.escort, p = sim.player; p.hp = p.maxhp; if (sim.choices) sim.choose(sim.choices[0].id);
    if (es) es.hp = es.maxhp;
    const far = es && es.state === 'walk' && Math.abs(es.x - 180) < 30 && !said.has('wait');   // 한 번은 일부러 멀리 떨어져 본다
    const to = es && es.state === 'walk' ? (far ? { x: es.x, y: es.y > 320 ? 60 : 580 } : { x: es.x - es.dir * 30, y: es.y + 20 }) : { x: 180, y: 320 };
    sim.step({ dx: (to.x - p.x) / 20, dy: (to.y - p.y) / 20 }); for (const ev of sim.drainEvents()) view.event(ev, sim);
    view.sync(sim, t * 16.7, 1);
    for (const s of view.talk) { assert.ok(s.text.length <= 24, `말풍선이 너무 김: ${s.text}`); said.add(s.tone); said.add(s.text); }
    if (es && es.state === 'walk' && sim.deeds.escort === es) { assert.ok(view.mission && view.sign.visible); assert.ok(view.person.nurse.mesh.count === 1 && view.person.hurt.mesh.count === 1); assert.ok(view.mission.progress >= last - 1e-6); last = view.mission.progress; }
    if (sim.deeds.escorts > 0) { done = true; if (said.has(SAY.healed)) break; }
  }
  assert.ok(done, '보건실에 도착'); assert.ok(arrows > 100); assert.ok(last > 0.9);
  for (const s of ['wait', SAY.hurt, SAY.near, SAY.healed]) assert.ok(said.has(s), s);
});

test('떨어지는 돌: 예고 초반에는 원과 그림자만 보이고, 화면 위 바깥에서 들어와 점점 빠르게 떨어진다', () => {
  for (const [aspect, y] of [[390 / 844, 90], [390 / 844, 320], [390 / 844, 590], [844 / 390, 320], [320 / 568, 590]]) {
    const sim = new EchoSim.Sim({ seed: 1, echoes: [], world: 'school' }), view = new View(new Scene()), camera = new PerspectiveCamera(30, 1, 1, 400);
    fitCamera(camera, aspect, 0.1, 0.1); view.sky = skyline(camera);
    const h = { kind: 'drop', x: 200, y, r: TUNING.dropR, state: 'warn', t: 0, warn: TUNING.dropWarn }, rock = view.item.anger.mesh, m = new Matrix4(), at = new Vector3(), high = []; sim.hazards.push(h);
    for (; h.t <= h.warn; h.t++) {
      view.sync(sim, h.t * 16.7, 1); assert.ok(view.danger.mesh.count >= 1, '빨간 원은 처음부터 보인다');
      if (h.t <= h.warn * 0.45) { assert.equal(rock.count, 0, `${h.t}틱에 벌써 돌이 보임`); continue; }
      assert.equal(rock.count, 1); rock.getMatrixAt(0, m); at.setFromMatrixPosition(m); high.push(at.y / S);
      if (high.length === 1) { at.y -= 13 * S; assert.ok(at.project(camera).y > 0.9, `화면 안에서 갑자기 나타남 ${at.y}`); }
    }
    const drop = high.slice(1).map((v, i) => high[i] - v); assert.ok(high.length >= 30); assert.ok(Math.abs(high.at(-1) - 14) < 0.5, '바닥에 닿으며 끝난다');
    for (let i = 1; i < drop.length; i++) assert.ok(drop[i] > drop[i - 1], '갈수록 빨라진다');
  }
});

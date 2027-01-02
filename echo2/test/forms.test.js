import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Scene } from 'three';
import EchoSim from '../../src/sim.js';
import { FORM, FORM_IDS } from '../src/forms.js';
import { FACE } from '../src/faces.js';
import { RIG } from '../src/surface.js';
import { View } from '../src/view.js';

test('에코의 상징물은 1편과 같은 20가지, 같은 순서다', () => {
  const meta = fs.readFileSync(new URL('../../src/meta.js', import.meta.url), 'utf8'), list = meta.slice(meta.indexOf('const ECHO_FORMS = ['), meta.indexOf('];', meta.indexOf('const ECHO_FORMS = [')));
  assert.deepEqual(FORM_IDS, [...list.matchAll(/id: '(\w+)'/g)].map((m) => m[1])); assert.equal(FORM_IDS.length, 20);
});

test('상징물마다 크기·방향이 맞고, 모든 표정에서 얼굴이 보이며, 가볍다', () => {
  const shapes = new Set();
  for (const id of FORM_IDS) {
    const g = FORM[id](), p = g.getAttribute('position'), n = g.getAttribute('normal'), r = g.getAttribute('aRig'), b = g.getAttribute('aPivB'); let lo = 9, hi = -9, wide = 0, seen = 0;
    for (let i = 0; i < p.count; i++) {
      for (const v of [p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)]) if (!Number.isFinite(v)) assert.fail(id);
      lo = Math.min(lo, p.getY(i)); hi = Math.max(hi, p.getY(i)); wide = Math.max(wide, Math.abs(p.getX(i)));
      if (r.getX(i) === RIG.head && b.getX(i) > 0) { seen |= b.getX(i); assert.ok(p.getZ(i) > 0, `${id}: 얼굴은 앞쪽`); }
    }
    assert.ok(lo > -0.25 && hi > 1.7 && hi < 3.2 && wide < 1.9, `${id} ${lo.toFixed(2)}~${hi.toFixed(2)} 폭 ${wide.toFixed(2)}`);
    for (const f in FACE) assert.ok((seen >> FACE[f]) & 1, `${id}: ${f}`);
    assert.ok(p.count / 3 < 7000, `${id}: 삼각형 ${p.count / 3}`); shapes.add(`${p.count}-${hi.toFixed(3)}-${wide.toFixed(3)}`);
  }
  assert.equal(shapes.size, 20, '모두 다른 모양');
});

test('1편처럼 한 종류만 나온다: 에코가 몇이든 모두 지금 고른 모습이고, 처음에는 기억 별이다', () => {
  const path = []; for (let i = 0; i < 600; i++) path.push(100 + i * 0.1, 200 + i * 0.1);
  const sim = new EchoSim.Sim({ seed: 3, echoes: Array.from({ length: EchoSim.MAX_ECHOES }, () => ({ path, ups: [] })), world: 'school' }), view = new View(new Scene());
  const shown = () => { for (let t = 0; t < 30; t++) { sim.step({ dx: 0, dy: 0 }); view.sync(sim, t * 16.7, 1); } return Object.fromEntries(Object.entries(view.ally).filter(([, p]) => p.mesh.count).map(([k, p]) => [k, [p.mesh.count, p.mask.count]])); };
  for (const skin of ['toy', 'real']) {
    view.setSkin(skin); const n = sim.echoes.filter((e) => e.alive && !e.down).length; assert.ok(n > 1);
    view.form = FORM_IDS[0]; assert.deepEqual(shown(), { star: [n, n] });
    view.form = 'whale'; assert.deepEqual(shown(), { whale: [n, n] });
    assert.equal(view.person.kid.mesh.count, 1, '주인공 모습은 나 하나뿐');
  }
});

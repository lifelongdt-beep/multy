import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Scene } from 'three';
import EchoSim from '../../src/sim.js';
import { FORM, FORM_ICON, FORM_IDS, nextForm } from '../src/forms.js';
import { FACE } from '../src/faces.js';
import { RIG } from '../src/surface.js';
import { View } from '../src/view.js';
import { loadEchoes, saveEchoes } from '../src/store.js';

test('에코의 상징물은 1편과 같은 20가지, 같은 순서다', () => {
  const meta = fs.readFileSync(new URL('../../src/meta.js', import.meta.url), 'utf8'), list = meta.slice(meta.indexOf('const ECHO_FORMS = ['), meta.indexOf('];', meta.indexOf('const ECHO_FORMS = [')));
  assert.deepEqual(FORM_IDS, [...list.matchAll(/id: '(\w+)'/g)].map((m) => m[1])); assert.equal(FORM_IDS.length, 20);
  assert.equal(new Set(FORM_IDS.map((id) => FORM_ICON[id])).size, 20);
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

test('판마다 새로운 상징물이 들어오고, 함께하는 에코끼리는 겹치지 않는다', () => {
  let list = []; const met = new Set();
  for (let run = 0; run < 45; run++) {
    const form = nextForm(run, list.map((e) => e.form)); met.add(form); if (run < 10) assert.equal(form, FORM_IDS[run]);
    list = EchoSim.addEcho(list, { path: [1, 2], ups: [], kills: 0, ticks: (run * 7919) % 101, form }, 10).list;
    assert.equal(new Set(list.map((e) => e.form)).size, list.length);
  }
  assert.ok(met.size > 15);
  const mem = {}, st = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } }; saveEchoes(st, { echoes: list, runs: 45 });
  assert.deepEqual(loadEchoes(st).echoes.map((e) => e.form), list.map((e) => e.form));
});

test('화면의 에코는 저마다 정해진 상징물이고, 주인공 모습은 나 하나뿐이다', () => {
  const path = []; for (let i = 0; i < 600; i++) path.push(100 + i * 0.1, 200 + i * 0.1);
  const forms = ['whale', 'star', 'fox'], sim = new EchoSim.Sim({ seed: 3, echoes: forms.map((form) => ({ path, ups: [], form })), world: 'school' }), view = new View(new Scene()); view.forms = forms;
  for (const skin of ['toy', 'real']) {
    view.setSkin(skin);
    for (let t = 0; t < 30; t++) { sim.step({ dx: 0, dy: 0 }); view.sync(sim, t * 16.7, 1); }
    assert.deepEqual(Object.entries(view.ally).filter(([, p]) => p.mesh.count === 1 && p.mask.count === 1).map(([k]) => k).sort(), [...forms].sort());
    assert.equal(view.person.kid.mesh.count, 1);
  }
});

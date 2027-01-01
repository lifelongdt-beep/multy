/* 교실. 책상과 가구는 경기장 밖(양옆·뒤)에 두어 캐릭터가 뚫고 지나가지 않는다 */
import { AdditiveBlending, BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Points, PointsMaterial } from 'three';
import EchoSim from '../../src/sim.js';
import { S } from './coords.js';
import { createMirror, NO_MIRROR } from './mirror.js';
import { box, build, cyl, ball, part } from './models.js';
import { SUN } from './surface.js';

const HW = EchoSim.W * S / 2, HH = EchoSim.H * S / 2, BACK = -HH - 2.6, SIDE = HW + 6.5;
const flat = (w, h, d) => new BoxGeometry(w, h, d);
const FLOOR = ['#7d909b', '#778a95', '#82959f', '#738691'], GAP = '#64757f';

function floor() {
  // 캐릭터가 도드라지도록 바닥은 채도와 무늬 차이를 낮춘다
  const tones = FLOOR, out = [], w = 1.5;
  let n = 0;
  for (let x = -SIDE; x < SIDE; x += w) {
    let z = BACK - (n % 3) * 1.7;
    while (z < HH + 10) { const l = 5 + ((n * 7) % 4); out.push(part(flat(w - 0.05, 0.2, l - 0.05), tones[(n * 5 + (n >> 2)) % 4], [x + w / 2, -0.1, z + l / 2], { m: 'floor' })); z += l; n += 1; }
  }
  out.push(part(flat(SIDE * 2, 0.1, HH * 2 + 20), GAP, [0, -0.13, 4]));
  return build(out);
}

const desk = (x, z, i) => [
  part(box(2.5, 0.22, 1.7, 0.08), '#e9bd83', [x, 1.55, z], { m: 'wood' }), part(box(2.2, 0.35, 1.3, 0.06), '#b9855a', [x, 1.3, z], { m: 'wood' }),
  [-1, 1].flatMap((a) => [-1, 1].map((b) => part(cyl(0.09, 0.09, 1.3, 7), '#7b8499', [x + a * 1, 0.65, z + b * 0.6], { m: 'steel' }))),
  part(box(1.3, 0.18, 1.2, 0.07), '#e9bd83', [x, 0.95, z + 1.75], { m: 'wood' }), part(box(1.3, 0.9, 0.16, 0.07), '#e9bd83', [x, 1.75, z + 2.3], { m: 'wood' }),
  [-1, 1].map((a) => part(cyl(0.07, 0.07, 0.95, 6), '#7b8499', [x + a * 0.5, 0.47, z + 1.75], { m: 'steel' })),
  part(box(0.9, 0.16, 0.66, 0.03), ['#4d8cff', '#ff7f8f', '#4fbf67', '#ffc247'][i % 4], [x - 0.45, 1.75, z], { r: [0, 0.25, 0], m: 'card' }),
  part(box(0.6, 0.04, 0.8, 0.01), '#fffdf5', [x + 0.55, 1.69, z + 0.1], { r: [0, -0.2, 0], m: 'paper' }),
];

function furniture() {
  const out = [];
  let i = 0;
  for (let z = -HH + 2.6; z < HH; z += 5.2) for (const k of [-1, 1]) out.push(desk(k * (HW + 2.2), z, i++));
  // 뒤쪽: 칠판, 분필, 교탁, 사물함, 화분
  out.push(part(box(12, 4.4, 0.3, 0.1), '#8a5a3b', [0, 4.1, BACK + 0.2], { m: 'wood' }), part(box(11.4, 3.8, 0.3, 0.05), '#2f6b55', [0, 4.1, BACK + 0.3], { m: 'board' }), part(box(11, 0.18, 0.5, 0.05), '#a8744c', [0, 1.95, BACK + 0.45], { m: 'wood' }));
  [[-3.6, 5, 2.4], [-3.2, 4.4, 3.2], [-3.9, 3.8, 1.8]].forEach(([x, y, l]) => out.push(part(flat(l, 0.1, 0.05), '#d7efe2', [x, y, BACK + 0.47])));
  out.push(part(flat(0.1, 1.6, 0.05), '#ffe08a', [2.4, 4.4, BACK + 0.47]), part(flat(1.6, 0.1, 0.05), '#ffe08a', [3.2, 3.6, BACK + 0.47]), part(flat(1.9, 0.08, 0.05), '#ffb3c6', [3.2, 4.4, BACK + 0.47], { r: [0, 0, 0.7] }));
  ['#ffffff', '#ffd34d', '#ff8fb8'].forEach((c, k) => out.push(part(box(0.4, 0.12, 0.12, 0.03), c, [-1 + k * 0.7, 2.1, BACK + 0.55])));
  for (const k of [-1, 1]) {
    for (let j = 0; j < 3; j++) out.push(part(box(1.5, 2.9, 1.1, 0.08), ['#8fc7e8', '#f5b8a0', '#b9d99a'][j], [k * (7.3 + j * 1.6), 1.45, BACK + 0.6], { m: 'painted' }), part(box(0.1, 0.4, 0.1, 0.03), '#ffffff', [k * (7.3 + j * 1.6) + 0.5, 1.6, BACK + 1.2], { m: 'steel' }));
    out.push(part(cyl(0.5, 0.35, 0.7, 12), '#d9793f', [k * 7.4, 3.25, BACK + 0.6], { m: 'terracotta' }), part(ball(), '#4fa85f', [k * 7.4, 4.1, BACK + 0.6], { s: [0.75, 0.7, 0.7], m: 'leaf' }), part(ball(), '#63c272', [k * 7.4 + 0.3, 4.5, BACK + 0.7], { s: 0.45, m: 'leaf' }));
  }
  return build(out);
}

function walls() {
  const out = [part(flat(SIDE * 2 + 1, 9, 0.4), '#f3e3c6', [0, 4.5, BACK - 0.2], { m: 'wall' }), part(flat(SIDE * 2, 1.1, 0.1), '#9fc7b6', [0, 0.55, BACK + 0.05], { m: 'painted' })];
  for (const k of [-1, 1]) out.push(part(flat(0.4, 9, HH * 2 + 14), '#eed9b6', [k * (SIDE + 0.2), 4.5, 3], { m: 'wall' }));
  return build(out);
}

/** 가장자리가 투명해지는 바닥 판 (구석 음영). dir: 어두운 쪽 */
function shade(w, d, x, z, along) {
  const g = new PlaneGeometry(w, d).rotateX(-Math.PI / 2), p = g.getAttribute('position'), a = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) a[i * 4 + 3] = Math.sign(along === 'z' ? -p.getZ(i) : -p.getX(i) * Math.sign(-x)) > 0 ? 0.42 : 0;
  g.setAttribute('color', new Float32BufferAttribute(a, 4));
  const m = new Mesh(g, new MeshBasicMaterial({ color: new Color('#3a2010'), vertexColors: true, transparent: true, depthWrite: false }));
  m.material.color.set(0xffffff); m.position.set(x, 0.015, z); return m;
}

/** 창문에서 비껴 드는 빛줄기와 떠다니는 먼지. 자리는 surface.js의 windowLight와 같다 */
function sunshine() {
  const group = new Group(), L = SUN, up = 11, pos = [], col = [], turn = (x, z) => [x * 0.949 + z * 0.315 - 2.6, -x * 0.315 + z * 0.949 + 1.5];
  for (const id of [-1, 0, 1]) for (const a of [-1, 1]) {
    const x0 = a * 2.15 - 1.9, x1 = a * 2.15 + 1.9;
    for (const z of [-1.5, 0, 1.5]) {   // 얇은 빛 커튼을 세 겹 겹친다
      const [ax, az] = turn(x0, z + id * 9.6), [bx, bz] = turn(x1, z + id * 9.6), ux = L.x / L.y * up, uz = L.z / L.y * up, v = [[ax, 0, az, 1], [bx, 0, bz, 1], [bx + ux, up, bz + uz, 0], [ax + ux, up, az + uz, 0]];
      for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(v[i][0], v[i][1], v[i][2]); const k = v[i][3] * 0.032; col.push(k, k * 0.86, k * 0.6); }
    }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3));
  const rays = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: 2, fog: false })); rays.renderOrder = 3;
  const N = 70, dust = new Float32Array(N * 3), seed = [...Array(N).keys()].map((i) => [(i * 0.618) % 1, (i * 0.414) % 1, (i * 0.732) % 1]);
  const dg = new BufferGeometry(); dg.setAttribute('position', new Float32BufferAttribute(dust, 3));
  const motes = new Points(dg, new PointsMaterial({ color: '#ffe9b8', size: 0.09, transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false, fog: false })); motes.frustumCulled = false; motes.renderOrder = 3;
  group.add(rays, motes);
  return { group, tick(now) {
    const a = dg.getAttribute('position');
    seed.forEach(([u, v, w], i) => { const h = 0.5 + v * 6, z = (w - 0.5) * 27, x = (u - 0.5) * 8; a.setXYZ(i, x - 2.6 + L.x / L.y * h + Math.sin(now / 3100 + i) * 0.7, h + Math.sin(now / 2300 + i * 2) * 0.4, z + 1.5 + Math.cos(now / 2700 + i * 3) * 0.6); });
    a.needsUpdate = true;
  } };
}

export function createClassroom(material) {
  const g = new Group(), ao = new Group();
  for (const [geo, cast] of [[floor(), false], [walls(), false], [furniture(), true]]) { const m = new Mesh(geo, material); m.receiveShadow = true; m.castShadow = cast; if (!cast) m.layers.set(NO_MIRROR); g.add(m); }
  ao.add(shade(SIDE * 2, 5, 0, BACK + 2.5, 'z'), shade(4, HH * 2 + 14, -SIDE + 2, 3, 'x'), shade(4, HH * 2 + 14, SIDE - 2, 3, 'x'));
  const air = sunshine(), mirror = createMirror(SIDE * 2, HH * 2 + 20, 4); for (const o of [...air.group.children, ...ao.children, mirror]) o.layers.set(NO_MIRROR);
  g.add(ao, air.group, mirror);
  return { group: g, ao, air, mirror };
}

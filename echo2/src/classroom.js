/* 교실. 책상과 가구는 경기장 밖(양옆·뒤)에 두어 캐릭터가 뚫고 지나가지 않는다 */
import { BoxGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import EchoSim from '../../src/sim.js';
import { S } from './coords.js';
import { box, build, cyl, ball, part } from './models.js';

const HW = EchoSim.W * S / 2, HH = EchoSim.H * S / 2, BACK = -HH - 2.6, SIDE = HW + 6.5;
const flat = (w, h, d) => new BoxGeometry(w, h, d);

function floor() {
  const tones = ['#8d735f', '#87705d', '#937963', '#836a57'], out = [], w = 1.5;
  let n = 0;
  for (let x = -SIDE; x < SIDE; x += w) {
    let z = BACK - (n % 3) * 1.7;
    while (z < HH + 10) { const l = 5 + ((n * 7) % 4); out.push(part(flat(w - 0.05, 0.2, l - 0.05), tones[(n * 5 + (n >> 2)) % 4], [x + w / 2, -0.1, z + l / 2])); z += l; n += 1; }
  }
  out.push(part(flat(SIDE * 2, 0.1, HH * 2 + 20), '#5d4a3e', [0, -0.13, 4]));
  return build(out);
}

const desk = (x, z, i) => [
  part(box(2.5, 0.22, 1.7, 0.08), '#e9bd83', [x, 1.55, z]), part(box(2.2, 0.35, 1.3, 0.06), '#b9855a', [x, 1.3, z]),
  [-1, 1].flatMap((a) => [-1, 1].map((b) => part(cyl(0.09, 0.09, 1.3, 7), '#7b8499', [x + a * 1, 0.65, z + b * 0.6]))),
  part(box(1.3, 0.18, 1.2, 0.07), '#e9bd83', [x, 0.95, z + 1.75]), part(box(1.3, 0.9, 0.16, 0.07), '#e9bd83', [x, 1.75, z + 2.3]),
  [-1, 1].map((a) => part(cyl(0.07, 0.07, 0.95, 6), '#7b8499', [x + a * 0.5, 0.47, z + 1.75])),
  part(box(0.9, 0.16, 0.66, 0.03), ['#4d8cff', '#ff7f8f', '#4fbf67', '#ffc247'][i % 4], [x - 0.45, 1.75, z], { r: [0, 0.25, 0] }),
  part(box(0.6, 0.04, 0.8, 0.01), '#fffdf5', [x + 0.55, 1.69, z + 0.1], { r: [0, -0.2, 0] }),
];

function furniture() {
  const out = [];
  let i = 0;
  for (let z = -HH + 2.6; z < HH; z += 5.2) for (const k of [-1, 1]) out.push(desk(k * (HW + 2.2), z, i++));
  // 뒤쪽: 칠판, 분필, 교탁, 사물함, 화분
  out.push(part(box(12, 4.4, 0.3, 0.1), '#8a5a3b', [0, 4.1, BACK + 0.2]), part(box(11.4, 3.8, 0.3, 0.05), '#2f6b55', [0, 4.1, BACK + 0.3]), part(box(11, 0.18, 0.5, 0.05), '#a8744c', [0, 1.95, BACK + 0.45]));
  [[-3.6, 5, 2.4], [-3.2, 4.4, 3.2], [-3.9, 3.8, 1.8]].forEach(([x, y, l]) => out.push(part(flat(l, 0.1, 0.05), '#d7efe2', [x, y, BACK + 0.47])));
  out.push(part(flat(0.1, 1.6, 0.05), '#ffe08a', [2.4, 4.4, BACK + 0.47]), part(flat(1.6, 0.1, 0.05), '#ffe08a', [3.2, 3.6, BACK + 0.47]), part(flat(1.9, 0.08, 0.05), '#ffb3c6', [3.2, 4.4, BACK + 0.47], { r: [0, 0, 0.7] }));
  ['#ffffff', '#ffd34d', '#ff8fb8'].forEach((c, k) => out.push(part(box(0.4, 0.12, 0.12, 0.03), c, [-1 + k * 0.7, 2.1, BACK + 0.55])));
  for (const k of [-1, 1]) {
    for (let j = 0; j < 3; j++) out.push(part(box(1.5, 2.9, 1.1, 0.08), ['#8fc7e8', '#f5b8a0', '#b9d99a'][j], [k * (7.3 + j * 1.6), 1.45, BACK + 0.6]), part(box(0.1, 0.4, 0.1, 0.03), '#ffffff', [k * (7.3 + j * 1.6) + 0.5, 1.6, BACK + 1.2]));
    out.push(part(cyl(0.5, 0.35, 0.7, 12), '#d9793f', [k * 7.4, 3.25, BACK + 0.6]), part(ball(), '#4fa85f', [k * 7.4, 4.1, BACK + 0.6], { s: [0.75, 0.7, 0.7] }), part(ball(), '#63c272', [k * 7.4 + 0.3, 4.5, BACK + 0.7], { s: 0.45 }));
  }
  return build(out);
}

function walls() {
  const out = [part(flat(SIDE * 2 + 1, 9, 0.4), '#f3e3c6', [0, 4.5, BACK - 0.2]), part(flat(SIDE * 2, 1.1, 0.1), '#9fc7b6', [0, 0.55, BACK + 0.05])];
  for (const k of [-1, 1]) out.push(part(flat(0.4, 9, HH * 2 + 14), '#eed9b6', [k * (SIDE + 0.2), 4.5, 3]));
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

export function createClassroom(material) {
  const g = new Group(), ao = new Group();
  for (const [geo, cast] of [[floor(), false], [walls(), false], [furniture(), true]]) { const m = new Mesh(geo, material); m.receiveShadow = true; m.castShadow = cast; g.add(m); }
  ao.add(shade(SIDE * 2, 5, 0, BACK + 2.5, 'z'), shade(4, HH * 2 + 14, -SIDE + 2, 3, 'x'), shade(4, HH * 2 + 14, SIDE - 2, 3, 'x'));
  // 창문으로 들어온 햇빛 자국
  const sun = new Group(), mat = new MeshBasicMaterial({ color: '#ffd08a', transparent: true, opacity: 0.2, depthWrite: false });
  for (const z of [-8.5, 1.5, 11.5]) {
    const win = new Group(); win.position.set(-2.6, 0.02, z); win.rotation.y = -0.32;
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const m = new Mesh(new PlaneGeometry(3.6, 2.1), mat);
      m.rotation.x = -Math.PI / 2; m.position.set(a * 1.95, 0, b * 1.2); win.add(m);
    }
    sun.add(win);
  }
  g.add(ao, sun);
  return { group: g, ao };
}

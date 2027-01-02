/* 코드로 만든 장난감 모형들. 적은 반지름 1, 사람은 키 2.6 기준이고 모두 +z(카메라 쪽)를 바라본다.
 * 부품을 하나로 합쳐 색을 점마다 넣어 두므로 한 종류를 한 번에 그릴 수 있다. */
import { BoxGeometry, CapsuleGeometry, Color, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, IcosahedronGeometry, Shape, SphereGeometry, TorusGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RIG } from './surface.js';
import { tag } from './sculpt.js';
import { face } from './faces.js';

const col = new Color();
/** 부품 하나: 크기 → 회전 → 위치 순으로 놓는다. m: 재질 이름(사실적 스킨에서 쓰임), rig: 관절 */
export function part(geo, color, [x = 0, y = 0, z = 0] = [], { s = 1, r = [0, 0, 0], m = 'plain', rig } = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  const k = Array.isArray(s) ? s : [s, s, s];
  g.scale(...k); g.rotateX(r[0]); g.rotateY(r[1]); g.rotateZ(r[2]); g.translate(x, y, z);
  g.deleteAttribute('uv'); col.set(color);
  const n = g.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
  g.setAttribute('color', new Float32BufferAttribute(a, 3));
  return tag(g, m, rig);
}
export const ball = (w = 12, h = 8) => new SphereGeometry(1, w, h);
const dot = () => new SphereGeometry(1, 6, 4);
export const box = (w, h, d, r = 0.12) => new RoundedBoxGeometry(w, h, d, 1, r);
export const cyl = (a, b, h, n = 14) => new CylinderGeometry(a, b, h, n);
const pill = (r, l) => new CapsuleGeometry(r, l, 2, 7);
const ring = (r, t, arc = Math.PI * 2) => new TorusGeometry(r, t, 4, arc < 4 ? 7 : 14, arc);
export const build = (...parts) => mergeGeometries(parts.flat(Infinity));

const INK = '#2a2440', WHITE = '#ffffff';
/** 두 눈 (+반짝임). 눈 사이 간격 dx, 높이 y, 앞뒤 z, 크기 r */
const eyes = (dx, y, z, r, color = INK) => [-1, 1].flatMap((k) => [
  part(dot(), color, [k * dx, y, z], { s: [r, r * 1.25, r * 0.6] }),
  part(dot(), WHITE, [k * dx + r * 0.3, y + r * 0.45, z + r * 0.5], { s: r * 0.34 }),
]);
/** 감은 눈: 아래로 처진 반달 */
const shutEyes = (dx, y, z, r) => [-1, 1].map((k) => part(ring(r, r * 0.22, Math.PI), INK, [k * dx, y, z], { r: [0, 0, Math.PI] }));
const cheeks = (dx, y, z, r, c = '#ff9db0') => [-1, 1].map((k) => part(dot(), c, [k * dx, y, z], { s: [r, r * 0.6, r * 0.4] }));
/** 입: 아치. up=true면 걱정스러운 입(∩) */
const mouth = (y, z, r, up) => part(ring(r, r * 0.2, Math.PI), INK, [0, y, z], { r: [0, 0, up ? 0 : Math.PI] });
const brow = (dx, y, z, l, tilt) => [-1, 1].map((k) => part(box(l, l * 0.24, l * 0.24, 0.02), INK, [k * dx, y, z], { r: [0, 0, k * tilt] }));

const heartShape = () => {
  const h = new Shape();
  h.moveTo(0, -0.9); h.bezierCurveTo(-0.5, -0.4, -1.05, 0, -1, 0.42); h.bezierCurveTo(-0.95, 0.95, -0.25, 1, 0, 0.5);
  h.bezierCurveTo(0.25, 1, 0.95, 0.95, 1, 0.42); h.bezierCurveTo(1.05, 0, 0.5, -0.4, 0, -0.9);
  return new ExtrudeGeometry(h, { depth: 0.3, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.12, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, -0.15);
};

export const ENEMY = {
  /** 미루기: 느긋한 달팽이 */
  hw: () => build(
    part(ball(), '#f3d9a4', [0, 0.3, 0.15], { s: [0.62, 0.3, 1.05] }),
    part(ball(), '#f3d9a4', [0, 0.75, 0.85], { s: [0.48, 0.55, 0.42] }),
    part(ball(14, 10), '#d9793f', [0, 1.05, -0.3], { s: [0.62, 0.85, 0.85] }),
    [-1, 1].map((k) => part(ring(0.5, 0.11), '#f6b26b', [k * 0.52, 1.05, -0.3], { r: [0, Math.PI / 2, 0] })),
    [-1, 1].map((k) => part(ring(0.2, 0.09), '#f6b26b', [k * 0.6, 1.05, -0.3], { r: [0, Math.PI / 2, 0] })),
    [-1, 1].map((k) => part(pill(0.06, 0.4), '#f3d9a4', [k * 0.24, 1.4, 0.95], { r: [0, 0, -k * 0.25] })),
    eyes(0.3, 1.68, 1.02, 0.17), cheeks(0.3, 0.68, 1.18, 0.1), mouth(0.68, 1.26, 0.1, false),
  ),
  /** 걱정: 식은땀 흘리는 노란 얼굴 */
  test: () => build(
    part(ball(14, 10), '#ffd45e', [0, 1, 0]), eyes(0.34, 1.1, 0.88, 0.17), brow(0.36, 1.48, 0.86, 0.34, -0.45), mouth(0.58, 0.9, 0.2, true),
    part(ball(), '#9fd8ff', [0, 1.72, 0], { s: [0.82, 0.3, 0.82] }),
    part(dot(), '#55b9ff', [0.9, 1.35, 0.5], { s: [0.16, 0.24, 0.16] }),
    [-1, 1].map((k) => part(pill(0.12, 0.3), '#e8a93a', [k * 0.38, 0.14, 0.2], { r: [Math.PI / 2, 0, 0] })),
  ),
  /** 딴생각: 둥실 뜬 생각 구름 */
  alarm: () => build(
    [[0, 1.05, 0, 0.78], [-0.72, 0.95, 0, 0.52], [0.72, 0.95, 0, 0.52], [-0.36, 1.45, -0.05, 0.5], [0.4, 1.42, -0.05, 0.48], [0, 0.8, -0.35, 0.55]]
      .map(([x, y, z, s]) => part(ball(12, 9), '#a3b0ec', [x, y, z], { s })),
    eyes(0.27, 1.12, 0.72, 0.13), mouth(0.86, 0.78, 0.1, false), cheeks(0.48, 0.94, 0.66, 0.11, '#c0a6ff'),
    part(ball(8, 6), '#93a1e0', [0.35, 0.3, 0.2], { s: 0.18 }), part(ball(8, 6), '#93a1e0', [0.55, 0.1, 0.3], { s: 0.1 }),
  ),
  /** 지각: 종종걸음 알람 시계 */
  late: () => build(
    part(cyl(0.95, 0.95, 0.5, 22), '#ff5a5f', [0, 1.15, 0], { r: [Math.PI / 2, 0, 0] }),
    part(cyl(0.76, 0.76, 0.54, 22), '#fff6e4', [0, 1.15, 0.02], { r: [Math.PI / 2, 0, 0] }),
    [-1, 1].map((k) => part(ball(), '#ffd34d', [k * 0.58, 2.02, 0], { s: [0.38, 0.28, 0.38], r: [0, 0, -k * 0.5] })),
    part(cyl(0.06, 0.06, 0.3, 8), INK, [0, 2.2, 0]),
    part(box(0.1, 0.5, 0.06, 0.02), INK, [0, 1.38, 0.31]), part(box(0.36, 0.1, 0.06, 0.02), '#ff5a5f', [0.17, 1.17, 0.31]),
    eyes(0.34, 1.0, 0.3, 0.13), mouth(0.68, 0.31, 0.12, true),
    [-1, 1].map((k) => part(pill(0.14, 0.24), '#a33a44', [k * 0.45, 0.22, 0.05], { r: [0, 0, k * 0.35], rig: () => [k > 0 ? RIG.legL : RIG.legR, 1, 0, [k * 0.42, 0.42, 0]] })),
  ),
  /** 졸음: 잠자는 모자를 쓴 말랑이 */
  chalk: () => build(
    part(ball(14, 10), '#8fb7ff', [0, 0.78, 0], { s: [1.05, 0.8, 0.95] }),
    shutEyes(0.38, 0.95, 0.88, 0.17), part(dot(), INK, [0, 0.62, 0.92], { s: [0.12, 0.15, 0.08] }), cheeks(0.66, 0.72, 0.74, 0.14),
    part(new ConeGeometry(0.66, 1.1, 14), '#5b5bd6', [-0.18, 1.85, -0.05], { r: [0, 0, 0.35] }),
    part(ring(0.6, 0.15), WHITE, [0, 1.42, 0], { r: [Math.PI / 2, 0, 0] }), part(ball(8, 6), WHITE, [-0.4, 2.38, -0.05], { s: 0.2 }),
  ),
  /** 게으름: 통나무를 안은 나무늘보 */
  group: () => build(
    part(ball(), '#a57c58', [0, 0.75, -0.1], { s: [0.85, 0.75, 0.75] }),
    part(ball(14, 10), '#b98d66', [0, 1.5, 0.15], { s: [0.72, 0.62, 0.62] }),
    part(ball(), '#f4dfc0', [0, 1.47, 0.42], { s: [0.56, 0.44, 0.42] }),
    [-1, 1].map((k) => part(dot(), '#6f4d36', [k * 0.3, 1.53, 0.74], { s: [0.24, 0.13, 0.12], r: [0, 0, k * 0.45] })),
    eyes(0.25, 1.53, 0.82, 0.09), part(dot(), INK, [0, 1.38, 0.86], { s: [0.12, 0.08, 0.08] }), mouth(1.28, 0.8, 0.11, false),
    part(cyl(0.3, 0.3, 1.9, 12), '#8a5a3b', [0, 0.5, 0.72], { r: [0, 0, Math.PI / 2] }),
    [-1, 1].map((k) => part(cyl(0.31, 0.31, 0.06, 12), '#e0b98a', [k * 0.95, 0.5, 0.72], { r: [0, 0, Math.PI / 2] })),
    [-1, 1].map((k) => part(pill(0.18, 0.5), '#a57c58', [k * 0.55, 0.72, 0.58], { r: [0.9, 0, 0] })),
  ),
  boss: () => storm(false),
  giant: () => storm(true),
};
/** 보스 '시험 불안': 시험지를 두른 커다란 먹구름 마음. wild: 뒤에서 쫓아올 때의 사나운 모습 */
const storm = (wild) => build(
    part(ball(24, 18), '#6a4fc4', [0, 1.05, 0], { s: [1, 1, 0.92] }),
    [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = i / 8 * Math.PI * 2; return part(ball(10, 7), i % 2 ? '#5a3fb0' : '#7b60d6', [Math.cos(a) * 0.72, 0.32, Math.sin(a) * 0.66], { s: 0.36 }); }),
    [-1, 1].map((k) => part(ball(12, 9), '#f4f0ff', [k * 0.35, 1.25, 0.76], { s: [0.25, 0.3, 0.16] })),
    eyes(0.33, 1.2, 0.9, 0.11, wild ? '#d3163a' : INK), brow(0.38, wild ? 1.6 : 1.66, wild ? 0.84 : 0.78, wild ? 0.46 : 0.38, wild ? 0.5 : -0.5),
    part(ball(12, 9), '#2b1c5c', [0, 0.68, 0.84], { s: wild ? [0.46, 0.24, 0.12] : [0.24, 0.2, 0.1] }), part(ball(8, 6), '#ff8fa3', [0, 0.57, 0.91], { s: [wild ? 0.25 : 0.13, 0.08, 0.05] }),
    wild ? [-0.27, -0.09, 0.09, 0.27].map((x) => part(new ConeGeometry(0.08, 0.17, 7), '#fff8ea', [x, 0.8, 0.93 - Math.abs(x) * 0.2], { r: [Math.PI, 0, 0] })) : [],
    [-1, 1].map((k) => (wild ? [part(pill(0.2, 0.5), '#5a3fb0', [k * 1.08, 1.1, 0.45], { r: [1, 0, -k * 0.7] }), [-0.18, 0, 0.18].map((a) => part(pill(0.08, 0.26), '#8f74ea', [k * (1.3 + a), 1.24 - Math.abs(a) * 0.3, 0.9], { r: [1.3, 0, -a * k * 2] }))] : part(ball(10, 7), '#5a3fb0', [k * 0.98, 0.85, 0.42], { s: [0.22, 0.3, 0.22], r: [0, 0, k * 0.6] }))),
    [[-0.3, 2.02, 0.35], [0.28, 2.1, -0.3], [0.05, 2.2, 0.1]].map(([x, y, r]) => part(new ConeGeometry(0.13, 0.5, 8), '#8f74ea', [x, y, 0], { r: [0, 0, -r] })),
    [[-1.02, 1.55, 0.3, 0.4], [1.05, 1.5, 0.25, -0.35], [0.75, 1.95, -0.35, 0.25]].flatMap(([x, y, z, r]) => [
      part(box(0.42, 0.54, 0.05, 0.02), '#fffdf5', [x, y, z], { r: [-0.2, 0, r] }),
      part(box(0.26, 0.06, 0.03, 0.01), '#ff4d5e', [x, y + 0.12, z + 0.05], { r: [-0.2, 0, r] }),
      part(box(0.28, 0.04, 0.03, 0.01), '#9aa3c7', [x, y - 0.03, z + 0.05], { r: [-0.2, 0, r] }),
    ]),
    wild ? [] : part(dot(), '#6cc8ff', [0.72, 1.72, 0.55], { s: [0.1, 0.16, 0.1] }),
);
export const BURST = { hw: '#f6b26b', test: '#ffd45e', alarm: '#dfe4ff', late: '#ff6b6f', chalk: '#8fb7ff', group: '#b98d66', boss: '#9a80ff' };

/* 장난감 사람의 관절 자리 */
const hipOf = (k) => [k * 0.22, 0.66, 0], kneeOf = (k) => [k * 0.22, 0.36, 0], shoulderOf = (k) => [k * 0.42, 1.2, 0.02], elbowOf = (k) => [k * 0.56, 0.96, 0.04];
const thigh = (k) => ({ rig: () => [k > 0 ? RIG.legL : RIG.legR, 1, 0, hipOf(k), kneeOf(k)] }), shin = (k) => ({ rig: () => [k > 0 ? RIG.legL : RIG.legR, 1, 1, hipOf(k), kneeOf(k)] });
const upper = (k) => ({ rig: () => [k > 0 ? RIG.armL : RIG.armR, 1, 0, shoulderOf(k), elbowOf(k)] }), fore = (k) => ({ rig: () => [k > 0 ? RIG.armL : RIG.armR, 1, 1, shoulderOf(k), elbowOf(k)] });
const chest = { rig: () => [RIG.none, 1, 0] }, pack = { rig: () => [RIG.none, 1, 1] }, head = { rig: () => [RIG.head, 1, 0, [0, 1.4, 0]] };
const withRig = (o, list) => list.flat(Infinity).map((g) => tag(g, 'plain', o.rig));

/** 사람: 머리가 큰 장난감 인형. o = {skin, hair, top, bottom, extra[]} */
function person(o) {
  const skin = o.skin || '#ffd9b8';
  return build(
    [-1, 1].map((k) => [part(pill(0.17, 0.2), o.bottom, [k * 0.22, 0.56, 0], thigh(k)), part(pill(0.155, 0.16), o.bottom, [k * 0.22, 0.3, 0], shin(k))]),
    [-1, 1].map((k) => part(ball(8, 6), o.shoe || '#3a3350', [k * 0.22, 0.12, 0.08], { s: [0.19, 0.12, 0.27], ...shin(k) })),
    part(pill(0.4, 0.22), o.top, [0, 1.06, 0], { s: [1, 1, 0.85], ...chest }), part(ball(14, 8), o.bottom, [0, 0.72, 0], { s: [0.385, 0.25, 0.34], rig: () => [RIG.none, 0.3, 0] }),
    [-1, 1].map((k) => [part(pill(0.13, 0.2), o.top, [k * 0.49, 1.08, 0.03], { r: [0, 0, k * 0.5], ...upper(k) }), part(pill(0.115, 0.16), o.top, [k * 0.58, 0.87, 0.05], { r: [0, 0, k * 0.15], ...fore(k) })]),
    [-1, 1].map((k) => part(ball(8, 6), skin, [k * 0.6, 0.71, 0.07], { s: 0.13, ...fore(k) })),
    withRig(head, [
      part(ball(14, 10), skin, [0, 1.95, 0], { s: [0.68, 0.64, 0.62] }),
      part(ball(14, 9), o.hair, [0, 2.12, -0.1], { s: [0.74, 0.62, 0.66] }),
      o.head || [],
    ]),
    face({ at: (x, y) => 0.62 * Math.sqrt(Math.max(0.05, 1 - (x / 0.68) ** 2 - ((y - 1.95) / 0.64) ** 2)), u: 0.66, ey: 1.86, neck: [0, 1.4, 0], skin, iris: o.iris, brow: o.hair, lash: o.lash }),
    o.extra || [],
  );
}
const bangs = (c) => [-0.3, 0, 0.3].map((x) => part(ball(8, 6), c, [x, 2.36, 0.42], { s: [0.25, 0.16, 0.2], r: [0, 0, -x] }));
const friendLook = { hair: '#26304f', iris: '#3f63a8', top: '#ffb52e', bottom: '#3c7d6b' };
const cross = (x, y, z, l, c) => [part(box(l, l * 0.32, 0.05, 0.02), c, [x, y, z]), part(box(l * 0.32, l, 0.05, 0.02), c, [x, y, z + 0.005])];
export const PERSON = {
  /** 나: 책가방 멘 학생 (에코는 forms.js의 상징물) */
  kid: () => person({ hair: '#5a3a28', iris: '#8a5226', top: '#3f7bff', bottom: '#2c3566', shoe: '#ffffff',
    head: [bangs('#5a3a28'), part(ball(16, 8), '#ffd34d', [0, 2.52, -0.16], { s: [0.62, 0.3, 0.56] }), part(box(0.66, 0.07, 0.3, 0.03), '#ffb52e', [0, 2.54, 0.42], { r: [-0.25, 0, 0] })],
    extra: [withRig(pack, [part(box(0.72, 0.82, 0.4, 0.14), '#ff8a3c', [0, 1.14, -0.5]), part(box(0.5, 0.3, 0.14, 0.06), '#ffc15e', [0, 0.96, -0.72])]),
      [-1, 1].map((k) => part(box(0.1, 0.6, 0.1, 0.03), '#ff8a3c', [k * 0.24, 1.18, 0.33], chest))] }),
  teacher: () => person({ hair: '#5a3a2a', iris: '#3f7a52', lash: true, top: '#2fa67a', bottom: '#41506b',
    head: [bangs('#5a3a2a'), part(ball(10, 8), '#5a3a2a', [0, 2.72, -0.25], { s: 0.27 }), [-1, 1].map((k) => part(ring(0.18, 0.022), '#ffe7a0', [k * 0.265, 1.86, 0.64], { r: [0, k * 0.3, 0] })), part(box(0.14, 0.03, 0.03, 0.01), '#ffe7a0', [0, 1.88, 0.68])],
    extra: [part(box(0.42, 0.54, 0.12, 0.03), '#ff6b8a', [0.55, 0.72, 0.2], { r: [0, -0.3, -0.1], ...fore(1) })] }),
  /** 보건 선생님: 흰 가운과 초록 십자 */
  nurse: () => person({ hair: '#4d3326', iris: '#4f7f8c', lash: true, top: '#ffffff', bottom: '#8fc9cf', shoe: '#ffffff',
    head: [bangs('#4d3326'), part(box(0.66, 0.26, 0.3, 0.08), '#ffffff', [0, 2.72, 0.02]), cross(0, 2.72, 0.18, 0.2, '#22b573')],
    extra: [withRig(chest, cross(0.14, 1.16, 0.34, 0.24, '#22b573'))] }),
  child: () => person({ hair: '#7a4a2c', iris: '#a0562c', lash: true, top: '#ff8fb8', bottom: '#ff8fb8', head: [bangs('#7a4a2c'), [-1, 1].map((k) => part(ball(9, 7), '#7a4a2c', [k * 0.82, 2.05, -0.1], { s: [0.2, 0.32, 0.2] })), [-1, 1].map((k) => part(ball(6, 5), '#ffe066', [k * 0.72, 2.26, 0], { s: 0.12 }))] }),
  elder: () => person({ hair: '#e6e6ee', iris: '#6a5a78', top: '#9a7bd0', bottom: '#6b6480', head: [part(ball(10, 8), '#e6e6ee', [0, 2.7, -0.2], { s: 0.24 })], extra: [part(ball(12, 9), '#d9534a', [0, 0.95, 0.62], { s: [0.48, 0.36, 0.34], ...chest }), part(ball(8, 6), '#f2d8a0', [0, 1.3, 0.62], { s: [0.16, 0.14, 0.12], ...chest })] }),
  friend: () => person({ ...friendLook, head: [bangs('#26304f')] }),
  /** 다리를 다친 친구: 머리와 무릎에 붕대, 목발 */
  hurt: () => person({ ...friendLook,
    head: [bangs('#26304f'), part(ring(0.69, 0.08), '#ffffff', [0, 2.3, -0.04], { r: [Math.PI / 2, 0, 0] }), part(box(0.16, 0.12, 0.05, 0.02), '#ff6b6b', [-0.24, 2.32, 0.66])],
    extra: [[0, 1].map((i) => part(ring(0.18, 0.05), '#ffffff', [-0.22, 0.42 - i * 0.09, 0], { r: [Math.PI / 2, 0, 0], ...shin(-1) })),
      part(cyl(0.05, 0.05, 1.05, 8), '#c98a4b', [-0.78, 0.62, 0.1], upper(-1)), part(box(0.14, 0.1, 0.34, 0.04), '#6b4a3a', [-0.78, 1.18, 0.1], upper(-1)), part(cyl(0.08, 0.09, 0.1, 8), '#4a4050', [-0.78, 0.07, 0.1], upper(-1))] }),
};

/** 보건실 표지판: 어느 나라에서나 알아보는 응급 처치 표시(초록 바탕에 흰 십자) */
export const clinicSign = () => build(
  [-1, 1].map((k) => part(cyl(0.07, 0.07, 2.2, 10), '#c79a63', [k * 0.62, 1.1, 0], { m: 'wood' })), part(box(1.9, 0.14, 0.5, 0.04), '#c79a63', [0, 0.07, 0], { m: 'wood' }),
  part(box(1.9, 1.7, 0.16, 0.08), '#eef3ee', [0, 2.35, 0.02], { m: 'painted' }), part(box(1.72, 1.52, 0.16, 0.06), '#169a5f', [0, 2.35, 0.06], { m: 'painted' }), cross(0, 2.35, 0.16, 1.15, '#f2f6f2'),
);

export const ITEM = {
  gem: () => { const cut = (r0, r1, h, y, c) => { const g = new CylinderGeometry(r0, r1, h, 6, 1, true).toNonIndexed(); g.computeVertexNormals(); return part(g, c, [0, y, 0], { m: 'gem' }); }, top = new CylinderGeometry(0.46, 0.46, 0.01, 6).toNonIndexed(); return build(cut(0.46, 0.86, 0.5, 0.45, '#5dffb8'), cut(0.86, 0.02, 1.1, -0.35, '#17b877'), part(top, '#c9ffe6', [0, 0.7, 0], { m: 'gem' })); },
  milk: () => build(part(box(0.95, 1.2, 0.95, 0.08), '#ffffff', [0, 0, 0], { m: 'card' }), part(new CylinderGeometry(0.1, 0.72, 0.5, 4), '#58b7ff', [0, 0.82, 0], { r: [0, Math.PI / 4, 0], m: 'card' }), part(box(0.99, 0.42, 0.99, 0.05), '#58b7ff', [0, -0.05, 0], { m: 'card' })),
  litter: () => build(part(cyl(0.62, 0.45, 1.3, 14), '#ffffff', [0, 0, 0], { r: [0, 0, 1.1], m: 'card' }), part(cyl(0.58, 0.52, 0.5, 14), '#ff7f6b', [0, 0, 0], { r: [0, 0, 1.1], m: 'card' }), part(cyl(0.06, 0.06, 1, 6), '#58b7ff', [-0.85, 0.5, 0], { r: [0, 0, 1.1] })),
  pot: () => build(part(cyl(0.62, 0.42, 0.85, 14), '#d9793f', [0, -0.25, 0], { r: [0, 0, 0.5], m: 'terracotta' }), part(ball(8, 6), '#4fbf67', [-0.5, 0.45, 0], { s: [0.4, 0.3, 0.3], r: [0, 0, 0.8], m: 'leaf' }), part(ball(8, 6), '#4fbf67', [0, 0.65, 0.1], { s: [0.4, 0.28, 0.3], m: 'leaf' }), part(ball(8, 6), '#ff8fb8', [-0.4, 0.95, 0], { s: 0.28 })),
  toy: () => build(part(ball(12, 9), '#c98a55', [0, -0.35, 0], { s: [0.62, 0.6, 0.55], m: 'fur' }), part(ball(12, 9), '#c98a55', [0, 0.45, 0], { s: 0.55, m: 'fur' }), [-1, 1].map((k) => part(ball(8, 6), '#c98a55', [k * 0.42, 0.88, 0], { s: 0.22, m: 'fur' })), part(ball(8, 6), '#f4dfc0', [0, 0.34, 0.45], { s: [0.26, 0.2, 0.16], m: 'fur' }), eyes(0.2, 0.55, 0.47, 0.07), [-1, 1].map((k) => part(ball(8, 6), '#c98a55', [k * 0.5, -0.65, 0.3], { s: 0.24, m: 'fur' }))),
  /** 내 공격: 앞(+z)으로 날아가는 연필 */
  pencil: () => build(part(cyl(0.3, 0.3, 1.7, 6), WHITE, [0, 0, -0.2], { r: [Math.PI / 2, 0, 0] }), part(new ConeGeometry(0.3, 0.6, 6), '#ffe9c9', [0, 0, 0.95], { r: [Math.PI / 2, 0, 0] }), part(cyl(0.31, 0.31, 0.3, 6), '#ff8fa3', [0, 0, -1.15], { r: [Math.PI / 2, 0, 0] })),
  orb: () => build(part(box(0.7, 0.7, 1.7, 0.12), '#d8ff3c', [0, 0, 0]), part(box(0.74, 0.74, 0.5, 0.1), '#ff8a1f', [0, 0, -0.75]), part(box(0.4, 0.4, 0.4, 0.06), '#fff6c9', [0, 0, 1.0])),
  /** 짜증 폭탄: 뾰족한 빨간 덩어리 */
  anger: () => build(part(new IcosahedronGeometry(1, 1), '#ff3b4e', [0, 0, 0], { s: 0.8 }), [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0.7, 0.7, 0], [-0.7, 0.7, 0], [0.7, -0.5, 0.5], [-0.7, -0.5, 0.5]].map(([x, y, z]) => part(new ConeGeometry(0.26, 0.6, 6), '#ffb03b', [x * 0.9, y * 0.9, z * 0.9], { r: [Math.atan2(z, 1) + (z ? Math.PI / 4 * Math.sign(z) : 0), 0, -Math.atan2(x, y || 0.0001)] }))),
  heart: () => build(part(heartShape(), '#ff6fa3')),
  bang: () => build(part(new CylinderGeometry(0.3, 0.17, 1.1, 10), '#ffd34d', [0, 0.35, 0]), part(ball(8, 6), '#ffd34d', [0, -0.55, 0], { s: 0.24 })),
  arrow: () => build(part(new ConeGeometry(0.8, 1, 4), WHITE, [0, 0, 0], { r: [Math.PI, 0, 0] })),
  gift: () => build(part(box(1.3, 1, 1.3, 0.08), '#ff7fa8', [0, 0, 0], { m: 'paper' }), part(box(1.36, 1.04, 0.28, 0.03), '#ffe066', [0, 0, 0]), part(box(0.28, 1.04, 1.36, 0.03), '#ffe066', [0, 0, 0]), [-1, 1].map((k) => part(ring(0.24, 0.09), '#ffe066', [k * 0.25, 0.68, 0]))),
  cube: () => build(part(new BoxGeometry(1, 1, 1), WHITE)),
  /** 공부 시간: 펼친 책과, 책에서 떠오르는 글자들 */
  book: () => build([-1, 1].map((k) => [
    part(box(1.2, 0.1, 1.72, 0.04), '#e8503f', [k * 0.6, 0.05, 0], { r: [0, 0, k * 0.16], m: 'card' }), part(box(0.96, 0.16, 1.36, 0.05), '#fffdf2', [k * 0.5, 0.17, 0], { r: [0, 0, k * 0.16], m: 'paper' }),
    [-0.4, -0.13, 0.14, 0.41].map((z, i) => part(new BoxGeometry(i === 3 ? 0.4 : 0.64, 0.02, 0.07), i ? '#8fa3b8' : '#ff8fa3', [k * 0.5, 0.262, z], { r: [0, 0, k * 0.16] })),
  ]), part(box(0.1, 0.12, 1.72, 0.04), '#b23327', [0, 0.02, 0], { m: 'card' })),
  letterA: () => build([-1, 1].map((k) => part(box(0.34, 1.9, 0.34, 0.1), WHITE, [k * 0.38, 0, 0], { r: [0, 0, k * 0.38] })), part(box(0.8, 0.3, 0.34, 0.1), WHITE, [0, -0.3, 0])),
  letter1: () => build(part(box(0.36, 1.9, 0.34, 0.1), WHITE, [0, 0, 0]), part(box(0.34, 0.75, 0.34, 0.1), WHITE, [-0.22, 0.62, 0], { r: [0, 0, -0.8] }), part(box(1.1, 0.32, 0.34, 0.1), WHITE, [0, -0.86, 0])),
  plus: () => build(part(box(0.4, 1.5, 0.34, 0.1), WHITE, [0, 0, 0]), part(box(1.5, 0.4, 0.34, 0.1), WHITE, [0, 0, 0])),
};

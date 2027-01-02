/* 달리는 길: 교실 → 복도 → 노을 지는 들판길(규칙 속 이름은 yard). 구간마다 한 조각(SPAN)을 만들어 두고, 이어 붙인 조각들이 위로 흐른다.
 * 옆에 놓는 것은 모두 경기장(가로 ±HW) 밖에 있어서 캐릭터가 뚫고 지나가지 않는다. */
import { BoxGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import EchoSim from '../../src/sim.js';
import { SPAN } from './chase.js';
import { createAir } from './air.js';
import { S } from './coords.js';
import { dayTime } from './daylight.js';
import { Field, turf } from './field.js';
import { ball, box, build, cyl, part } from './models.js';
import { shared } from './surface.js';

const HW = EchoSim.W * S / 2, HH = EchoSim.H * S / 2, L = SPAN * S, SIDE = HW + 6.5, WALL = HW + 2.1;
const flat = (w, h, d) => new BoxGeometry(w, h, d), both = (f) => [-1, 1].map(f), every = (n, f) => [...Array(n).keys()].map(f);

/* ---------- 바닥과 벽 ---------- */
const TONES = { class: ['#4f6b7d', '#466172', '#587586', '#3f5869'], hall: ['#54807c', '#4b7672', '#5d8a85', '#466e6b'] };
/** 널마다 면의 기울기를 조금씩 다르게: 흐르면서 반짝이는 널이 달라진다 */
const tilt = (i, g) => { const n = g.getAttribute('normal'), a = Math.sin(i * 12.9898) * 0.05, b = Math.sin(i * 78.233) * 0.05; for (let k = 0; k < n.count; k++) if (n.getY(k) > 0.9) n.setXYZ(k, a, 1, b); return g; };
/** 나뭇결 바닥: 조각 끝에서 이어져도 티가 나지 않게 널을 엇갈려 깐다 */
const JOINT = [2, 0, 3, 1, 2, 0, 3, 1, 3, 0, 2, 1];   // 나무 그림(art/wood.webp)에서 널이 끝나는 자리: 줄마다 3칸 단위
function boards(tones) {
  const out = [], w = 1.5, long = L / 2;
  for (let n = -11; n < 11; n++) {
    const from = JOINT[((n % 12) + 12) % 12] * 3, cut = from ? [0, from, from + long, L] : [0, long, L];
    for (let i = 0; i < cut.length - 1; i++) { const a = cut[i] + (i || !from ? 0.02 : 0), b = cut[i + 1] - (i < cut.length - 2 || !from ? 0.02 : 0); out.push(tilt((n + 11) * 3 + (i % 2), part(flat(w - 0.04, 0.2, b - a), tones[((n + 11) * 5 + (i % 2) * 3 + (n >> 2)) & 3], [(n + 0.5) * w, -0.1, (a + b) / 2], { m: 'floor' }))); }
  }
  return [...out, part(flat(33, 0.1, L), '#16222c', [0, -0.16, L / 2])];
}
function tiles() {   // 복도: 큰 네모 타일과 가운데를 따라가는 안내 줄
  const out = [], w = 3; for (let i = 0; i < L / w; i++) for (let x = -12; x < 12; x += w) out.push(tilt(x * 7 + i * 3, part(flat(w - 0.04, 0.2, w - 0.04), TONES.hall[((x + 12) / w * 3 + i * 5) % 4], [x + w / 2, -0.1, (i + 0.5) * w], { m: 'tile' })));
  both((k) => out.push(part(flat(0.28, 0.02, L), '#d9b565', [k * (HW - 0.5), 0.005, L / 2])));
  return [...out, part(flat(24, 0.1, L), '#6f827c', [0, -0.16, L / 2])];
}
/* ---------- 옆 풍경 ---------- */
const plant = (x, z, s = 1) => [part(cyl(0.5 * s, 0.35 * s, 0.7 * s, 12), '#d9793f', [x, 0.35 * s, z], { m: 'terracotta' }), part(ball(), '#4fa85f', [x, 1.2 * s, z], { s: [0.75 * s, 0.75 * s, 0.7 * s], m: 'leaf' }), part(ball(), '#63c272', [x + 0.3 * s, 1.65 * s, z + 0.1], { s: 0.45 * s, m: 'leaf' })];
const desk = (x, z, i) => [
  part(box(2.5, 0.22, 1.7, 0.08), '#e9bd83', [x, 1.55, z], { m: 'wood' }), part(box(2.2, 0.35, 1.3, 0.06), '#b9855a', [x, 1.3, z], { m: 'wood' }),
  both((a) => both((b) => part(cyl(0.09, 0.09, 1.3, 7), '#7b8499', [x + a * 1, 0.65, z + b * 0.6], { m: 'steel' }))),
  part(box(1.3, 0.18, 1.2, 0.07), '#e9bd83', [x, 0.95, z + 1.75], { m: 'wood' }), part(box(1.3, 0.9, 0.16, 0.07), '#e9bd83', [x, 1.75, z + 2.3], { m: 'wood' }),
  part(box(0.9, 0.16, 0.66, 0.03), ['#4d8cff', '#ff7f8f', '#4fbf67', '#ffc247'][i % 4], [x - 0.45, 1.75, z], { r: [0, 0.25, 0], m: 'card' }), part(box(0.6, 0.04, 0.8, 0.01), '#fffdf5', [x + 0.55, 1.69, z + 0.1], { r: [0, -0.2, 0], m: 'paper' }),
];
/** 벽에 붙은 창문. k: 어느 쪽 벽 */
const windowOn = (k, x, z, w = 4) => [part(flat(0.12, 3.2, w), '#a9d8f2', [k * x, 4.4, z], { m: 'glass' }), part(flat(0.2, 0.22, w + 0.5), '#fffaf0', [k * x, 2.75, z], { m: 'painted' }), part(flat(0.2, 0.22, w + 0.5), '#fffaf0', [k * x, 6, z], { m: 'painted' }), [-1, 0, 1].map((i) => part(flat(0.2, 3.3, 0.2), '#fffaf0', [k * x, 4.4, z + i * (w / 2 + 0.1)], { m: 'painted' }))];
const classSide = () => [every(4, (i) => both((k) => desk(k * (HW + 2.2), 2.4 + i * 6, i * 2 + (k + 1) / 2))), every(2, (i) => both((k) => plant(k * (SIDE - 1.2), 11.5 + i * 12, 1.3)))];
const classWalls = () => both((k) => [part(flat(0.4, 9, L), '#eed9b6', [k * (SIDE + 0.2), 4.5, L / 2], { m: 'wall' }), part(flat(0.1, 1.1, L), '#9fc7b6', [k * (SIDE - 0.03), 0.55, L / 2], { m: 'painted' }), windowOn(k, SIDE - 0.02, 6, 6), windowOn(k, SIDE - 0.02, 18, 6)]);

const LOCK = ['#3f87ad', '#3a7b9f', '#4b95b8', '#357292'];
/** 복도: 사물함, 교실 문, 게시판이 번갈아 붙어 있다 */
const hallSide = () => both((k) => {
  const x = k * (HW + 0.95), out = [], turn = (w, h, d) => flat(d, h, w);   // 벽을 따라 놓는다
  const lockers = (z0, n) => every(n, (i) => { const z = z0 + i * 1.5; return [part(box(1.3, 3.5, 1.42, 0.06), LOCK[(i + (k > 0 ? 2 : 0)) % 4], [x, 1.75, z], { m: 'painted' }), part(turn(0.9, 0.08, 0.04), '#5b6a7a', [x - k * 0.67, 3, z]), part(turn(0.9, 0.08, 0.04), '#5b6a7a', [x - k * 0.67, 2.8, z]), part(box(0.12, 0.34, 0.12, 0.03), '#ffffff', [x - k * 0.7, 1.8, z + 0.45], { m: 'steel' })]; });
  const door = (z) => [part(turn(3.4, 4.9, 0.3), '#c48f5c', [k * (WALL - 0.1), 2.45, z], { m: 'wood' }), part(turn(2.9, 4.6, 0.34), '#e3b77d', [k * (WALL - 0.14), 2.3, z], { m: 'wood' }), part(turn(1.5, 1.5, 0.4), '#bfe6f7', [k * (WALL - 0.15), 3.3, z], { m: 'glass' }), part(ball(8, 6), '#ffe08a', [k * (WALL - 0.45), 2.1, z + 1.1], { s: 0.16, m: 'brass' }), part(turn(1.5, 0.7, 0.2), '#4f86c6', [k * (WALL - 0.2), 5.5, z], { m: 'painted' })];
  const board = (z) => [part(turn(5, 2.4, 0.2), '#8a5a3b', [k * (WALL - 0.1), 3.5, z], { m: 'wood' }), part(turn(4.7, 2.1, 0.24), '#e8c68f', [k * (WALL - 0.12), 3.5, z], { m: 'paper' }), [['#fffdf5', -1.5, 0.3], ['#ffd6e0', -0.3, -0.25], ['#d5ecff', 0.8, 0.35], ['#fff0b8', 1.7, -0.3]].map(([c, dz, dy]) => part(turn(0.85, 1, 0.28), c, [k * (WALL - 0.14), 3.5 + dy, z + dz], { m: 'paper' }))];
  if (k > 0) out.push(lockers(1.2, 5), door(11.2), plant(x, 14.2), lockers(16.2, 5)); else out.push(door(2.6), lockers(6, 5), board(16.4), plant(x, 13.6), plant(x, 20.2), door(22.2));
  return out;
});
const hallWalls = () => both((k) => [part(flat(0.4, 7.5, L), '#f1e2c8', [k * (WALL + 0.2), 3.75, L / 2], { m: 'wall' }), part(flat(0.1, 1.2, L), '#8fb9c9', [k * WALL, 0.6, L / 2], { m: 'painted' })]);

const WARM = ['#7f9c48', '#9db052', '#6c8b42', '#bdb95c'];   // 노을에 물든 잎
const tree = (x, z, s) => [part(cyl(0.28 * s, 0.4 * s, 2.2 * s, 9), '#8a6242', [x, 1.1 * s, z], { m: 'bark' }), [[0, 3.2, 0, 1.5], [0.9, 2.7, 0.4, 1.05], [-0.8, 2.8, -0.4, 1.1], [0.1, 4.2, 0.1, 1]].map(([dx, y, dz, r], i) => part(ball(9, 7), WARM[i], [x + dx * s, y * s, z + dz * s], { s: r * s, m: 'leaf' }))];
const bushes = (k, z) => every(3, (i) => part(ball(10, 7), i % 2 ? '#8faa50' : '#769a49', [k * (HW + 2.3 + (i % 2) * 0.5), 0.45, z + i * 1.1], { s: [0.85, 0.75, 0.8], m: 'leaf' }));
/** 나무 울타리: 기둥 사이에 가로대가 살짝 어긋나게 걸려 있다 */
const fence = (k, x = HW + 5.6) => every(6, (i) => { const z = (i + 0.5) * L / 6; return [part(box(0.26, 1.7, 0.26, 0.06), '#c9a47c', [k * x, 0.8, z], { r: [0, 0.2 * i, 0.04 * (i % 3 - 1)], m: 'bark' }), [0.65, 1.25].map((y, j) => part(box(0.14, 0.18, L / 6 + 0.3, 0.05), j ? '#d9b78f' : '#cba67c', [k * x + 0.05, y, z + L / 12], { r: [0.03 * ((i + j) % 3 - 1), 0, 0], m: 'bark' }))]; });
const bale = (x, z, r = 0.9) => [part(cyl(r, r, 1.5 * r, 18), '#d9b45e', [x, r, z], { r: [0, 0.3, Math.PI / 2], m: 'fluff' }), [0.3, 0.62].map((q) => part(cyl(r * q, r * q, 1.54 * r, 14), q > 0.5 ? '#c79c48' : '#e6c877', [x, r, z], { r: [0, 0.3, Math.PI / 2], m: 'fluff' }))];
const rock = (x, z, s) => [part(ball(8, 6), '#a7a2b0', [x, 0.25 * s, z], { s: [0.7 * s, 0.5 * s, 0.6 * s], m: 'terracotta' }), part(ball(7, 5), '#bdb6bf', [x + 0.55 * s, 0.14 * s, z + 0.3 * s], { s: 0.34 * s, m: 'terracotta' })];
const yardSide = () => both((k) => [bushes(k, k > 0 ? 8.5 : 14.4), rock(k * (HW + 1.7), k > 0 ? 20.5 : 5.5, 1), k > 0 ? bale(HW + 3.6, 14) : bale(-HW - 3.8, 19.5)]);
/** 울타리와 그 너머. 좁은 화면에서는 보이지 않으므로 그리지 않는다 */
const yardFar = () => both((k) => [tree(k * (HW + 7.6), k > 0 ? 4 : 10, 1.2), tree(k * (HW + 8.6), k > 0 ? 17 : 22, 1), tree(k * (HW + 14), k > 0 ? 11 : 3, 1.35), bale(k * (HW + 11), k > 0 ? 21 : 15, 1.1), fence(k), every(5, (i) => tree(k * (HW + 21 + (i * 7) % 5), (i * 11 + (k > 0 ? 3 : 8)) % 24, 1.2 + (i % 3) * 0.25))]);

/* ---------- 구간이 바뀌는 곳과 끝 ---------- */
/** 구간 사이 문: 기둥과 활짝 열린 문짝은 길 밖에, 길 위에는 문턱만 */
const doorway = () => [part(flat(HW * 2 + 2.4, 0.06, 1.1), '#c9a06a', [0, 0.02, 0], { m: 'wood' }), both((k) => [part(box(1.1, 7.6, 1.3, 0.1), '#c48f5c', [k * (HW + 1.5), 3.8, 0], { m: 'wood' }), part(flat(5.2, 7.5, 0.5), '#f1e2c8', [k * (HW + 4.6), 3.75, 0], { m: 'wall' }), part(box(0.24, 5.2, 3.2, 0.06), '#e3b77d', [k * (HW + 0.85), 2.6, 2.1], { r: [0, k * 0.16, 0], m: 'wood' }), part(box(0.3, 1.8, 1.4, 0.04), '#bfe6f7', [k * (HW + 0.84), 3.4, 2.1], { r: [0, k * 0.16, 0], m: 'glass' })])];
/** 출발한 교실의 앞벽과 칠판 */
function front() {
  const out = [part(flat(SIDE * 2 + 1, 9, 0.4), '#f3e3c6', [0, 4.5, -0.2], { m: 'wall' }), part(flat(SIDE * 2, 1.1, 0.1), '#9fc7b6', [0, 0.55, 0.05], { m: 'painted' }), part(box(12, 4.4, 0.3, 0.1), '#8a5a3b', [0, 4.1, 0.2], { m: 'wood' }), part(box(11.4, 3.8, 0.3, 0.05), '#2f6b55', [0, 4.1, 0.3], { m: 'board' }), part(box(11, 0.18, 0.5, 0.05), '#a8744c', [0, 1.95, 0.45], { m: 'wood' })];
  [[-3.6, 5, 2.4], [-3.2, 4.4, 3.2], [-3.9, 3.8, 1.8]].forEach(([x, y, l]) => out.push(part(flat(l, 0.1, 0.05), '#d7efe2', [x, y, 0.47])));
  both((k) => { for (let j = 0; j < 3; j++) out.push(part(box(1.5, 2.9, 1.1, 0.08), LOCK[j], [k * (7.3 + j * 1.6), 1.45, 0.6], { m: 'painted' }), part(box(0.1, 0.4, 0.1, 0.03), '#ffffff', [k * (7.3 + j * 1.6) + 0.5, 1.6, 1.2], { m: 'steel' })); });
  return out;
}
/** 교문 앞 결승선 */
const finishLine = () => every(3, (j) => every(18, (i) => part(flat(1, 0.02, 1), (i + j) % 2 ? '#2f3a52' : '#ffffff', [i - 8.5, 0.012, j - 7.5], { m: 'plain' })));
/** 교문: 벽돌 기둥과 양쪽으로 열리는 살문 */
const pillars = () => both((k) => [part(box(1.7, 4.4, 1.7, 0.1), '#c0654c', [k * (HW + 1.1), 2.2, 0], { m: 'terracotta' }), part(box(2, 0.4, 2, 0.08), '#f0e6d6', [k * (HW + 1.1), 4.5, 0], { m: 'wall' }), part(ball(), '#ffe9a8', [k * (HW + 1.1), 5.1, 0], { s: 0.5, m: 'glass' }), part(flat(9, 2.4, 0.6), '#c0654c', [k * (HW + 6.4), 1.2, 0], { m: 'terracotta' }), part(flat(9, 0.3, 0.8), '#f0e6d6', [k * (HW + 6.4), 2.5, 0], { m: 'wall' })]);
const leaf = (k) => [[0.35, 1.5, 2.35].map((y) => part(box(HW - 0.1, 0.22, 0.22, 0.05), '#3f5570', [k * HW / 2, y, 0], { m: 'painted' })), every(8, (i) => [part(cyl(0.1, 0.1, 2.6, 7), '#516a88', [k * (i + 0.5) * HW / 8, 1.3, 0], { m: 'painted' }), part(ball(8, 6), '#ffd34d', [k * (i + 0.5) * HW / 8, 2.68, 0], { s: 0.15, m: 'brass' })]), part(box(1.1, 0.9, 0.16, 0.06), '#ffd34d', [k * 0.75, 1.5, 0.05], { m: 'brass' })];

/** 칠판 벽 아래의 구석 음영 */
function shade(w, d) {
  const g = new PlaneGeometry(w, d).rotateX(-Math.PI / 2), p = g.getAttribute('position'), a = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) a[i * 4 + 3] = p.getZ(i) < 0 ? 0.42 : 0;
  g.setAttribute('color', new Float32BufferAttribute(a, 4));
  const m = new Mesh(g, new MeshBasicMaterial({ color: new Color('#ffffff'), vertexColors: true, transparent: true, depthWrite: false })); m.position.y = 0.015; return m;
}

/** 조각 하나: 바닥·벽은 비치지 않는 층에, 가구는 그림자와 비침이 있는 층에 */
const KITS = { class: [() => [boards(TONES.class), classWalls()], classSide], hall: [() => [tiles(), hallWalls()], hallSide], yard: [null, yardSide] };   // 들판의 바닥과 풀은 field.js가 만든다
const COPIES = 4, BEFORE = 12;   // 화면을 덮는 조각 수, 창 위로 더 보이는 길이(3D 칸)

export class Track {
  constructor(material) {
    this.group = new Group(); this.kits = {};
    const mesh = (geo, solid) => { const m = new Mesh(geo, material); m.receiveShadow = true; m.castShadow = solid; this.group.add(m); return m; };
    const f = this.field = new Field(), outer = turf(), beyond = build(yardFar()), wide = (m) => { m.userData.field = 'wide'; return m; }, add = (m) => { m.receiveShadow = true; this.group.add(m); return m; };
    for (const [k, [base, side]] of Object.entries(KITS)) { const a = base && build(base()), b = build(side()); this.kits[k] = every(COPIES, () => (base ? [mesh(a, false), mesh(b, true)] : [add(new Mesh(f.path, f.floor)), mesh(b, true), mesh(outer, false), wide(mesh(beyond, true)), ...f.tile().map(add)])); }
    this.doors = [mesh(build(doorway()), true), mesh(build(doorway()), true)]; this.front = mesh(build(front()), false); this.pillars = mesh(build(pillars()), true); this.line = mesh(build(finishLine()), false); this.leaves = [-1, 1].map((k) => mesh(build(leaf(k)), true)); this.open = 0;
    this.ao = new Group(); this.ao.add(shade(SIDE * 2, 5)); this.air = createAir(); this.group.add(this.ao, this.air.group);
  }
  /** dist: 지나온 길(게임 좌표). zones: 구간 목록. gate: 교문의 창 안 y (없으면 null). clear: 이겼으면 교문이 열린다 */
  sync({ dist = 0, zones = [{ from: -1e9, kind: 'class' }], gate = null, clear = false, hero = null, front = null } = {}, now = 0, dt = 0) {
    const z0 = -HH - dist * S, kind = (u) => { let k = zones[0].kind; for (const q of zones) if (u >= q.from) k = q.kind; return k; }, used = { class: 0, hall: 0, yard: 0 };
    for (const list of Object.values(this.kits)) for (const pair of list) for (const m of pair) m.visible = false;
    for (let i = Math.floor((dist * S - BEFORE) / L); used.class + used.hall + used.yard < COPIES; i++) { const k = kind(i * SPAN + 1), pair = this.kits[k][used[k]++]; for (const m of pair) { m.visible = this.field.shows(m); m.position.z = z0 + i * L; } }
    this.doors.forEach((d, i) => { const q = zones[i + 1]; d.visible = !!q && Math.abs(z0 + q.from * S) < 40; if (d.visible) d.position.z = z0 + q.from * S; });
    this.front.position.z = z0 - 2.6; this.ao.position.z = z0 - 0.1; this.front.visible = this.front.position.z > -HH - 24;
    const near = gate !== null && gate < EchoSim.H + 380, zg = (gate - EchoSim.H / 2) * S + 0.4; this.open += ((clear ? 1 : 0) - this.open) * Math.min(1, 0.05 * dt);
    for (const m of [this.pillars, this.line, ...this.leaves]) { m.visible = near; m.position.z = zg; } this.leaves.forEach((m, i) => { m.position.x = (i ? 1 : -1) * this.open * (HW - 1); });
    const yard = zones.find((q) => q.kind === 'yard'), zy = yard ? z0 + yard.from * S : 1e4;   // 이 z부터는 바깥이라 온통 햇빛이다
    if (yard) this.field.sync(hero, dist, front, dt);
    this.day = dayTime(dist, zones); shared.uRoll.value = (dist * S) % 960; shared.uYard.value = zy; this.air.tick(now, dist * S, Math.max(0, Math.min(1, (zy + HH) / (HH * 2))));
  }
}

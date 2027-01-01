/* 에코(과거의 나)의 모습 20가지. 1편과 같은 상징물·같은 순서를 3D로 옮겼다 (사람은 나 하나뿐이라 헷갈리지 않는다).
 * 크기 약속은 적과 같다: 반지름 약 1, 키 약 2, +z를 바라본다. 색은 1편처럼 은은한 잿빛에 부리·귀 안쪽만 살짝 물들인다. */
import { ConeGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } from 'three';
import { box, build, cyl, part } from './models.js';
import { FACE } from './faces.js';
import { RIG } from './surface.js';

const INK = '#1c1930', BASE = '#eef2fb', SHADE = '#bcc6dc', SOFT = '#ffffff', DARK = '#6f7a99', PINK = '#ffa9c4', BEAK = '#ffc94f';
const { PI, sin, cos, sqrt, abs, atan2, hypot } = Math, ALL = (1 << Object.keys(FACE).length) - 1, when = (...names) => names.reduce((m, n) => m | (1 << FACE[n]), 0);
const both = (f) => [f(1), f(-1)], ball = (w = 12, h = 9) => new SphereGeometry(1, w, h);
/** 타원 공 */
const egg = (at, r, color, o = {}) => part(ball(...(o.seg || [])), color, at, { ...o, s: r });
const cone = (r, h, n = 10) => new ConeGeometry(r, h, n), arc = (r, t, a = PI, n = 9) => new TorusGeometry(r, t, 5, n, a);
/** 굵기가 변하는 굽은 꼬리: 점들을 공으로 잇는다 */
const chain = (pts, color, o) => pts.flatMap(([x, y, z, r], i) => { const q = pts[i + 1]; return q ? [0, 1, 2].map((k) => egg([x + (q[0] - x) * k / 3, y + (q[1] - y) * k / 3, z + (q[2] - z) * k / 3], r + (q[3] - r) * k / 3, color, { seg: [8, 6], ...o })) : [egg([x, y, z], r, color, { seg: [8, 6], ...o })]; });

/* 관절: 머리(끄덕임), 살랑(꼬리·귀), 날개, 다리 */
const nod = (pivot, w = 1) => ({ rig: () => [RIG.head, w, 0, pivot] });
const sway = (pivot, w = 1) => ({ rig: () => [RIG.sway, w, 0, pivot] });
const flap = (pivot, w = 1) => ({ rig: () => [RIG.flap, w, 0, pivot] });
const leg = (k, pivot) => ({ rig: () => [k > 0 ? RIG.legL : RIG.legR, 1, 0, pivot] });

/** 얼굴: 크고 반짝이는 눈(깜빡임), 웃는 눈, 웃는 입·놀란 입, 볼터치. c·r: 얼굴이 붙는 타원의 가운데와 반지름, y: 눈높이 */
function face(c, r, { y = c[1], dx = 0.34, e = 0.15, my = 0.26, pivot = c, w = 1, mouth = true, color = INK, cheek = true } = {}) {
  const at = (x, yy, out = 0) => [x, yy, c[2] + r[2] * sqrt(Math.max(0.02, 1 - ((x - c[0]) / r[0]) ** 2 - ((yy - c[1]) / r[1]) ** 2)) + out], show = (mask, blink = 0) => ({ rig: () => [RIG.head, w, 0, pivot, [mask, y, blink]] });
  const shut = when('happy', 'ouch', 'calm'), m = at(0, y - my, 0.015);
  return [
    both((k) => { const q = at(k * dx, y), hide = k > 0 ? shut | when('wink') : shut, open = show(ALL & ~hide, 1); return [
      egg(q, [e, e * 1.22, e * 0.55], color, open), egg([q[0] + e * 0.32, y + e * 0.48, q[2] + e * 0.46], e * 0.36, SOFT, { seg: [6, 5], ...open }), egg([q[0] - e * 0.34, y - e * 0.5, q[2] + e * 0.44], e * 0.17, SOFT, { seg: [5, 4], ...open }),
      part(arc(e * 0.95, e * 0.24), color, [q[0], y - e * 0.35, q[2] + e * 0.2], show(hide))]; }),
    mouth ? [part(arc(0.085, 0.024), INK, m, { r: [0, 0, PI], ...show(ALL & ~when('ouch', 'happy', 'star', 'wow')) }), egg(m, [0.1, 0.085, 0.05], '#c2455f', { seg: [8, 6], ...show(when('ouch', 'happy', 'star', 'wow')) })] : [],
    cheek ? both((k) => egg(at(k * (dx + e * 1.15), y - my * 0.72, -0.012), [0.12, 0.075, 0.05], PINK, { seg: [8, 6], ...show(ALL) })) : [],
  ];
}
const feet = (color = SHADE, x = 0.34, y = 0.13) => both((k) => egg([k * x, y, 0.12], [0.22, 0.14, 0.3], color, { m: 'fur', ...leg(k, [k * x, 0.5, 0]) }));
/** 폭신한 별: 공을 별 모양으로 눌러 만든다 */
function puffyStar(R, r, thick, w = 50, h = 14) {
  const g = new SphereGeometry(1, w, h).rotateX(PI / 2), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), q = hypot(x, y), a = atan2(x, y) / (PI * 2) * 5, t = abs(a - Math.round(a)) * 2, k = r + (R - r) * (1 - t) ** 1.35; p.setXYZ(i, x * k, y * k, p.getZ(i) * thick * (1 - 0.25 * q * (1 - t))); }
  g.computeVertexNormals(); return g;
}

const NECK = [0, 0.85, 0], HEAD = [0, 1.38, 0.04], HR = [0.92, 0.79, 0.78], onHead = nod(NECK);
/** 네발 동물: 머리 큰 꼬마 체형 */
function critter(o = {}) {
  const fur = { m: 'fur' }, hr = o.hr || HR;
  return build(
    egg([0, 0.55, -0.05], [0.62, 0.52, 0.56], o.body || BASE, fur), o.belly ? egg([0, 0.52, 0.16], [0.42, 0.38, 0.4], o.belly, fur) : [], feet(o.foot || o.body || SHADE),
    both((k) => egg([k * 0.5, 0.66, 0.3], [0.17, 0.25, 0.2], o.body || BASE, { r: [-0.5, 0, k * 0.35], ...fur })),
    egg(HEAD, hr, o.head || BASE, { seg: [20, 14], ...fur, ...onHead }), o.extra || [],
    face(HEAD, hr, { y: 1.34, pivot: NECK, mouth: o.mouth, my: o.my, dx: o.dx, cheek: o.cheek }),
    o.nose === false ? [] : egg([0, 1.2, HEAD[2] + hr[2] * 0.985], [0.075, 0.055, 0.05], INK, { seg: [8, 6], ...onHead }),
  );
}
const pointy = (x, h, color, inner) => both((k) => [part(cone(0.3, h, 12), color, [k * x, 1.98 + h * 0.22, -0.02], { s: [1, 1, 0.55], r: [0, 0, -k * 0.34], m: 'fur', ...onHead }), inner ? part(cone(0.18, h * 0.72, 10), inner, [k * x, 1.95 + h * 0.2, 0.1], { s: [1, 1, 0.45], r: [0, 0, -k * 0.34], ...onHead }) : []]);
const round = (x, y, r, color, inner) => both((k) => [egg([k * x, y, -0.05], [r, r, r * 0.55], color, { m: 'fur', ...onHead }), inner ? egg([k * x, y, r * 0.38], [r * 0.58, r * 0.58, r * 0.3], inner, onHead) : []]);
const wing = (k, at, r, color, tilt, w = 1) => egg(at.map((v, i) => (i ? v : k * v)), r, color, { r: [0, 0, k * tilt], ...flap([k * (at[0] - r[0] * 0.8), at[1], at[2]], w) });
const bird = { c: [0, 1, 0], r: [0.94, 0.9, 0.86] };
const beak = (y, z, l = 0.3, w = 0.2, pivot = bird.c) => part(cone(w, l, 12), BEAK, [0, y, z + l * 0.3], { s: [1, 1, 0.75], r: [PI / 2, 0, 0], ...nod(pivot, 0.5) });

export const FORM = {
  /** 기억 별 */
  star: () => { const c = [0, 1.12, 0], o = nod(c, 0.6); return build(part(puffyStar(1.2, 0.68, 0.5), '#ffe9a8', c, { m: 'gem', ...o }), face(c, [0.95, 0.95, 0.5], { y: 1.14, dx: 0.27, e: 0.14, my: 0.24, w: 0.6 }), [[1.12, 1.9, 0.13], [-1.16, 0.5, 0.1]].map(([x, y, r]) => part(puffyStar(r * 1.5, r * 0.6, r * 0.5, 20, 5), SOFT, [x, y, 0], o))); },
  /** 메아리 새 */
  bird: () => build(egg(bird.c, bird.r, BASE, { seg: [20, 14], m: 'fur', ...nod(bird.c, 0.5) }), egg([0, 0.82, 0.3], [0.62, 0.58, 0.58], SOFT, nod(bird.c, 0.5)), both((k) => wing(k, [1.12, 1.05, -0.1], [0.55, 0.2, 0.36], SHADE, 0.3, 1.5)),
    egg([0, 0.85, -0.98], [0.26, 0.1, 0.42], SHADE, { r: [0.5, 0, 0], ...sway([0, 0.9, -0.7], 1.4) }), [-0.24, 0, 0.24].map((a) => egg([a * 0.9, 1.98 - abs(a) * 0.3, -0.05], [0.09, 0.24, 0.09], SHADE, { r: [-0.3, 0, -a * 2], ...nod(bird.c, 0.5) })),
    face(bird.c, bird.r, { y: 1.16, e: 0.14, w: 0.5, mouth: false, my: 0.34 }), beak(0.98, 0.84)),
  /** 기록 로봇 */
  robot: () => { const o = nod([0, 0.9, 0], 0.7); return build(part(box(1.56, 1.14, 1.05, 0.26), BASE, [0, 1.52, 0], { m: 'painted', ...o }), part(box(1.2, 0.76, 0.12, 0.05), '#2b3560', [0, 1.52, 0.5], { m: 'glass', ...o }),
    face([0, 1.52, 0.46], [3, 3, 0.1], { y: 1.56, dx: 0.3, e: 0.13, my: 0.24, color: '#8ff0ff', pivot: [0, 0.9, 0], w: 0.7, mouth: false }), part(arc(0.1, 0.028), '#8ff0ff', [0, 1.36, 0.58], { r: [0, 0, PI], ...o }),
    part(cyl(0.045, 0.045, 0.34, 8), DARK, [0, 2.2, 0], { m: 'steel', ...o }), egg([0, 2.42, 0], 0.15, BEAK, o), both((k) => part(cyl(0.2, 0.2, 0.16, 16), DARK, [k * 0.84, 1.52, 0], { r: [0, 0, PI / 2], m: 'steel', ...o })),
    part(box(0.98, 0.74, 0.72, 0.18), SHADE, [0, 0.6, 0], { m: 'painted' }), part(new ConeGeometry(0.15, 0.26, 3), '#63e0a6', [0.02, 0.62, 0.38], { r: [0, 0, -PI / 2], s: [1, 1, 0.3] }),
    both((k) => egg([k * 0.66, 0.62, 0.1], [0.15, 0.32, 0.16], DARK, { r: [0, 0, k * 0.3], m: 'steel', ...sway([k * 0.5, 0.85, 0], 1.6) })), feet(DARK, 0.28, 0.12)); },
  /** 반딧불 */
  firefly: () => { const c = [0, 1.3, 0.1], r = [0.82, 0.76, 0.74], o = nod(c, 0.5); return build(egg([0, 0.42, -0.12], [0.52, 0.46, 0.54], '#ffe14d', { seg: [16, 11], m: 'gem' }), egg(c, r, BASE, { seg: [20, 14], ...o }), both((k) => wing(k, [0.95, 1.7, -0.3], [0.62, 0.14, 0.38], SOFT, 0.55, 1.7)),
    face(c, r, { y: 1.33, dx: 0.3, w: 0.5 }), both((k) => [part(arc(0.34, 0.035, PI * 0.5, 8), DARK, [k * 0.5, 1.97, 0.14], { r: [0, k > 0 ? PI : 0, 0], ...o }), egg([k * 0.5, 2.32, 0.14], 0.09, '#ffe873', { seg: [8, 6], ...o })])); },
  /** 병아리 */
  chick: () => build(egg(bird.c, [0.95, 0.9, 0.86], '#fff1b8', { seg: [20, 14], m: 'fur', ...nod(bird.c, 0.5) }), both((k) => wing(k, [0.98, 0.9, 0], [0.2, 0.34, 0.3], '#ffe291', 0.5, 0.7)), [-0.3, 0.1].map((a) => egg([a * 0.5, 1.98, 0], [0.08, 0.22, 0.08], '#ffe291', { r: [0, 0, -a * 2.4], ...nod(bird.c, 0.5) })),
    feet(BEAK, 0.32, 0.08), face(bird.c, [0.95, 0.9, 0.86], { y: 1.16, e: 0.15, w: 0.5, mouth: false, my: 0.34 }), beak(0.98, 0.84, 0.24, 0.17)),
  /** 아기 고양이 */
  cat: () => critter({ extra: [pointy(0.56, 0.62, BASE, PINK), chain([[0, 0.5, -0.5, 0.13], [0.35, 0.55, -0.85, 0.13], [0.62, 0.95, -0.9, 0.12], [0.6, 1.35, -0.8, 0.1]], SHADE, sway([0, 0.5, -0.5], 1.8)), both((k) => [0.05, -0.1].map((d) => part(cyl(0.014, 0.014, 0.42, 5), INK, [k * 0.86, 1.18 + d, 0.52], { r: [0, k * 0.5, PI / 2 + k * d * 2], ...onHead }))), [-0.22, 0, 0.22].map((x) => egg([x, 2.04 - abs(x) * 0.3, 0.36], [0.055, 0.12, 0.2], DARK, { r: [-0.5, 0, 0], ...onHead }))] }),
  /** 강아지 */
  puppy: () => critter({ belly: SOFT, extra: [both((k) => egg([k * 0.92, 1.42, 0.02], [0.2, 0.48, 0.3], DARK, { r: [0, 0, k * 0.22], m: 'fur', ...sway([k * 0.72, 1.85, 0], 0.9) })), egg([0.34, 1.42, 0.55], [0.3, 0.34, 0.24], SHADE, onHead), egg([0, 1.14, 0.7], [0.3, 0.2, 0.18], SOFT, onHead), chain([[0, 0.7, -0.5, 0.12], [0, 1.0, -0.78, 0.09]], SHADE, sway([0, 0.6, -0.45], 3.4))], my: 0.3 }),
  /** 토끼 */
  bunny: () => critter({ extra: [both((k) => [egg([k * 0.36, 2.46, -0.05], [0.2, 0.62, 0.14], BASE, { r: [0, 0, -k * 0.16], m: 'fur', ...sway([k * 0.3, 1.95, 0], 0.8) }), egg([k * 0.36, 2.46, 0.07], [0.1, 0.44, 0.06], PINK, { r: [0, 0, -k * 0.16], ...sway([k * 0.3, 1.95, 0], 0.8) })]), egg([0, 0.55, -0.62], 0.24, SOFT, { m: 'fur' }), both((k) => part(box(0.07, 0.11, 0.04, 0.01), SOFT, [k * 0.04, 1.0, 0.8], onHead))] }),
  /** 햄스터 */
  hamster: () => critter({ hr: [1.02, 0.84, 0.82], belly: SOFT, cheek: false, extra: [round(0.66, 2.02, 0.26, SHADE, PINK), both((k) => egg([k * 0.58, 1.08, 0.42], [0.36, 0.3, 0.34], SOFT, { m: 'fur', ...onHead })), both((k) => egg([k * 0.62, 1.08, 0.73], [0.13, 0.08, 0.05], PINK, onHead)), egg([0, 1.95, -0.05], [0.3, 0.24, 0.5], SHADE, onHead)] }),
  /** 아기 펭귄 */
  penguin: () => { const c = [0, 1.05, 0], r = [0.86, 1.0, 0.78], o = nod([0, 0.4, 0], 0.5); return build(egg(c, r, DARK, { seg: [20, 14], ...o }), egg([0, 0.82, 0.2], [0.64, 0.68, 0.64], SOFT, o), both((k) => egg([k * 0.28, 1.36, 0.33], [0.36, 0.36, 0.4], SOFT, { seg: [16, 11], ...o })), both((k) => wing(k, [0.92, 0.9, 0], [0.14, 0.46, 0.28], DARK, 0.45, 0.6)), feet(BEAK, 0.34, 0.09),
    face([0, 1.36, 0.33], [0.66, 0.36, 0.4], { y: 1.38, dx: 0.29, e: 0.14, my: 0.3, pivot: [0, 0.4, 0], w: 0.5, mouth: false }), beak(1.22, 0.7, 0.24, 0.15, [0, 0.4, 0])); },
  /** 아기 곰 */
  bear: () => critter({ belly: SOFT, mouth: false, nose: false, extra: [round(0.68, 1.98, 0.3, SHADE, PINK), egg([0, 1.14, 0.66], [0.34, 0.25, 0.24], SOFT, onHead), egg([0, 1.24, 0.9], [0.12, 0.085, 0.06], INK, onHead), part(arc(0.08, 0.022), INK, [0, 1.11, 0.9], { r: [0, 0, PI], ...onHead })] }),
  /** 부엉이 */
  owl: () => { const r = [0.98, 1.02, 0.82], c = [0, 1.05, 0], o = nod(c, 0.5); return build(egg(c, r, SHADE, { seg: [20, 14], m: 'fur', ...o }), egg([0, 0.72, 0.24], [0.62, 0.56, 0.62], SOFT, { m: 'fur', ...o }), both((k) => [part(cone(0.24, 0.6, 14), DARK, [k * 0.6, 2.02, 0], { s: [1, 1, 0.5], r: [0, 0, -k * 0.5], ...o }), egg([k * 0.33, 1.36, 0.54], [0.39, 0.39, 0.24], SOFT, { seg: [16, 11], ...o })]), both((k) => wing(k, [1.0, 0.95, -0.05], [0.18, 0.52, 0.4], DARK, 0.25, 0.6)), feet(BEAK, 0.34, 0.08),
    face([0, 1.36, 0.58], [1.2, 0.8, 0.24], { y: 1.36, dx: 0.32, e: 0.2, my: 0.42, w: 0.5, pivot: c, mouth: false }), beak(1.16, 0.8, 0.22, 0.14, c)); },
  /** 다람쥐 */
  squirrel: () => critter({ belly: SOFT, extra: [pointy(0.5, 0.46, BASE, PINK), chain([[0, 0.35, -0.55, 0.22], [0, 0.6, -1.05, 0.38], [0, 1.25, -1.25, 0.46], [0, 1.9, -1.05, 0.42], [0, 2.2, -0.6, 0.28]], SHADE, { m: 'fur', ...sway([0, 0.3, -0.5], 0.8) }), egg([0, 0.62, 0.66], [0.19, 0.22, 0.18], '#e0a868', { m: 'wood' }), egg([0, 0.76, 0.66], [0.22, 0.12, 0.21], '#9a6a44', { m: 'wood' })] }),
  /** 아기 여우 */
  fox: () => critter({ head: '#ffd9bd', body: '#ffd9bd', belly: SOFT, foot: DARK, extra: [pointy(0.58, 0.74, '#ffd9bd', DARK), both((k) => egg([k * 0.42, 1.1, 0.34], [0.46, 0.32, 0.42], SOFT, { m: 'fur', ...onHead })), egg([0, 1.12, 0.66], [0.22, 0.17, 0.2], SOFT, onHead), chain([[0, 0.45, -0.5, 0.18], [0.45, 0.5, -0.95, 0.32], [0.9, 0.85, -1.05, 0.3]], '#ffd9bd', { m: 'fur', ...sway([0, 0.45, -0.5], 1.4) }), chain([[1.0, 0.98, -1.03, 0.25], [1.14, 1.24, -0.95, 0.1]], SOFT, sway([0, 0.45, -0.5], 1.4))] }),
  /** 판다 */
  panda: () => critter({ head: SOFT, body: '#4b5470', belly: SOFT, foot: '#4b5470', extra: [round(0.68, 1.98, 0.28, '#4b5470'), both((k) => egg([k * 0.36, 1.33, 0.56], [0.27, 0.32, 0.22], '#4b5470', { r: [0, 0, -k * 0.45], ...onHead }))] }),
  /** 코알라 */
  koala: () => critter({ head: SHADE, body: SHADE, belly: SOFT, nose: false, my: 0.36, extra: [round(0.98, 1.72, 0.44, SHADE, SOFT), egg([0, 1.26, 0.8], [0.16, 0.24, 0.14], '#4b5470', { m: 'leather', ...onHead })] }),
  /** 아기 고래 */
  whale: () => { const c = [0, 0.98, 0.1], r = [0.98, 0.8, 1.05], o = nod(c, 0.6); return build(egg(c, r, '#a9cdf2', { seg: [22, 14], m: 'wet', ...o }), egg([0, 0.78, 0.22], [0.86, 0.62, 0.97], SOFT, { seg: [18, 12], ...o }), both((k) => wing(k, [1.08, 0.72, 0.1], [0.42, 0.1, 0.26], '#8fb8e6', -0.35, 0.8)), chain([[0, 1.0, -0.8, 0.42], [0, 1.25, -1.3, 0.2]], '#a9cdf2', sway([0, 1, -0.7], 0.8)), both((k) => egg([k * 0.34, 1.4, -1.5], [0.4, 0.1, 0.24], '#8fb8e6', { r: [0, k * 0.5, k * 0.3], ...sway([0, 1, -0.7], 0.8) })),
    face(c, r, { y: 1.06, dx: 0.44, e: 0.14, my: 0.24, w: 0.6 }), [[0, 1.95, 0.1], [-0.24, 2.22, 0.08], [0.24, 2.22, 0.08], [-0.42, 2.06, 0.06], [0.42, 2.06, 0.06]].map(([x, y, s]) => egg([x, y, 0], s, '#d7f1ff', sway([0, 1.7, 0], 1))), part(cyl(0.05, 0.07, 0.4, 8), '#d7f1ff', [0, 1.84, 0], sway([0, 1.7, 0], 1))); },
  /** 아기 공룡 */
  dino: () => critter({ head: '#bfe9cf', body: '#bfe9cf', belly: SOFT, nose: false, extra: [[[0, 2.2, 0.12, 0.2], [0, 2.14, -0.32, 0.24], [0, 1.78, -0.7, 0.22], [0, 0.92, -0.62, 0.18]].map(([x, y, z, s]) => part(cone(s, s * 2, 12), '#8fcfae', [x, y, z], { s: [0.55, 1, 1], r: [z * 1.3, 0, 0], ...(y > 1.5 ? onHead : {}) })), chain([[0, 0.45, -0.45, 0.34], [0, 0.32, -0.95, 0.22], [0, 0.42, -1.4, 0.08]], '#bfe9cf', sway([0, 0.45, -0.4], 1.2)), both((k) => egg([k * 0.09, 1.24, 0.82], 0.03, '#5d8d76', onHead))] }),
  /** 꼬마 용 */
  dragon: () => critter({ head: '#d6c8ff', body: '#d6c8ff', belly: '#fff0c2', nose: false, extra: [both((k) => [part(cone(0.13, 0.5, 12), BEAK, [k * 0.44, 2.2, -0.1], { r: [-0.25, 0, -k * 0.35], ...onHead }), [[0.95, 1.15, 0.62, 0.3], [1.35, 1.35, 0.42, 0.2]].map(([x, y, a, b]) => egg([k * x, y, -0.45], [a, b, 0.07], '#b49bff', { r: [0, k * 0.3, k * 0.45], ...flap([k * 0.35, 0.95, -0.45], 1.2) }))]), chain([[0, 0.45, -0.45, 0.26], [0.1, 0.35, -0.95, 0.17], [0.35, 0.6, -1.3, 0.1]], '#d6c8ff', sway([0, 0.45, -0.4], 1.4)), part(cone(0.18, 0.32, 4), '#b49bff', [0.45, 0.82, -1.38], sway([0, 0.45, -0.4], 1.4)), both((k) => egg([k * 0.09, 1.22, 0.82], 0.03, '#7c66b8', onHead))] }),
  /** 꼬마 UFO */
  ufo: () => { const c = [0, 1.12, 0], r = [0.72, 0.84, 0.7], o = nod([0, 0.8, 0], 0.7); return build(egg(c, r, '#d7f4ff', { seg: [20, 14], m: 'glass', ...o }), face(c, r, { y: 1.42, dx: 0.26, e: 0.14, my: 0.24, pivot: [0, 0.8, 0], w: 0.7 }), egg([0, 0.78, 0], [1.3, 0.34, 1.3], SHADE, { seg: [32, 12], m: 'painted' }), part(new CylinderGeometry(0.92, 1.06, 0.14, 32), SOFT, [0, 1.02, 0], { m: 'painted' }), egg([0, 0.5, 0], [0.6, 0.2, 0.6], DARK, { m: 'steel' }),
    [...Array(10).keys()].map((i) => { const a = (i + 0.5) / 10 * PI * 2; return egg([sin(a) * 1.18, 0.84, cos(a) * 1.18], 0.11, i % 2 ? '#ffe873' : '#7fe9ff', { seg: [8, 6] }); }), part(cyl(0.03, 0.03, 0.26, 6), DARK, [0, 2.06, 0], o), egg([0, 2.22, 0], 0.1, '#ff9ab4', { seg: [8, 6], ...o })); },
};
export const FORM_IDS = Object.keys(FORM);
/** 떠다니는 것들 (나머지는 걸어 다닌다) */
export const FLOATS = new Set(['star', 'bird', 'firefly', 'whale', 'dragon', 'ufo']);
/** 끝났을 때 어떤 동료가 되었는지 글 대신 보여 주는 그림 */
export const FORM_ICON = { star: '⭐', bird: '🐦', robot: '🤖', firefly: '✨', chick: '🐤', cat: '🐱', puppy: '🐶', bunny: '🐰', hamster: '🐹', penguin: '🐧', bear: '🐻', owl: '🦉', squirrel: '🐿️', fox: '🦊', panda: '🐼', koala: '🐨', whale: '🐳', dino: '🦕', dragon: '🐲', ufo: '🛸' };
/** run번째(0부터) 판의 에코 모습: 순서대로 하나씩, 이미 함께하는 모습은 건너뛴다 */
export function nextForm(run, used = []) {
  for (let i = 0; i < FORM_IDS.length; i++) { const id = FORM_IDS[(run + i) % FORM_IDS.length]; if (!used.includes(id)) return id; }
  return FORM_IDS[run % FORM_IDS.length];
}

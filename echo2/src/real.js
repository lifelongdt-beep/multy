/* 사실적 스킨의 조각 모형들. 크기 약속은 장난감 스킨(models.js)과 같다: 적은 반지름 1, 사람은 키 2.6, 모두 +z를 바라본다. */
import { BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { part } from './models.js';
import { RIG } from './surface.js';
import { face } from './faces.js';
import { assemble, both, carve, clamp, ell, chibi, fine, floorAt, hoop, join, limb, lump, ripple, sculpt, slab, smooth } from './sculpt.js';

const { sin, cos, PI, abs, hypot, atan2 } = Math;
const ball = (w = 16, h = 12) => new SphereGeometry(1, w, h), box = (a, b, c, r = 0.03) => new RoundedBoxGeometry(a, b, c, 2, r), cyl = (a, b, h, n = 24) => new CylinderGeometry(a, b, h, n), ring = (r, t, arc = PI * 2, n = 24) => new TorusGeometry(r, t, 8, n, arc);
/** 딱딱한 부품 (재질 이름 m, 관절 rig) */
const hard = (geo, color, pos, m, o = {}) => part(geo, color, pos, { ...o, m });
/** 두 색 사이를 얼룩지게 섞기 */
const mixHex = (a, b, t) => { t = clamp(t, 0, 1); const p = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16); return '#' + [0, 1, 2].map((i) => Math.round((p(a, i) + (p(b, i) - p(a, i)) * t) / 6) * 6).map((v) => Math.min(255, v).toString(16).padStart(2, '0')).join(''); };

/** 눈: 흰자, 눈동자, 반짝임. c=가운데 높이·앞뒤, r=크기, look=[좌우, 위아래], lid=감긴 정도 */
function eyes(dx, y, z, r, { iris = '#4a2f22', look = [0, 0], lid = 0, lidColor = '#e8b795', rig, white = '#fbf7f2' } = {}) {
  return both((k) => {
    const X = k * dx, px = X + look[0] * r * 0.4, py = y + look[1] * r * 0.4;
    return [
      hard(ball(), white, [X, y, z], 'eye', { s: [r, r * 1.08, r * 0.8], rig }),
      hard(ball(14, 10), iris, [px, py, z + r * 0.42], 'eye', { s: [r * 0.58, r * 0.64, r * 0.46], rig }),
      hard(ball(12, 8), '#0d0a10', [px, py, z + r * 0.62], 'eye', { s: [r * 0.34, r * 0.4, r * 0.3], rig }),
      hard(ball(8, 6), '#ffffff', [px + r * 0.24, py + r * 0.3, z + r * 0.84], 'glint', { s: r * 0.17, rig }),
      lid ? hard(new SphereGeometry(1, 16, 8, 0, PI * 2, 0, PI * 0.5), lidColor, [X, y, z], 'skin', { s: [r * 1.14, r * 1.16, r * 1.02], r: [0.55 - 1.1 * (1 - lid), 0, 0], rig }) : [],
    ];
  });
}

/* ================= 사람 ================= */
const EYE = 2.175, HIP = 1.12, KNEE = 0.62, HX = 0.145, SHY = 1.73, SHX = 0.27, ELY = 1.4, ELX = 0.34, WRY = 1.1, WRX = 0.375, NECK = 1.9;
/** 가랑이(가운데)는 두 다리가 함께 쓰므로 덜 움직이게 해서 천이 찢어져 보이지 않게 한다 */
const legRig = (x, y) => { const k = x > 0 ? 1 : -1, mid = Math.max(smooth(0, 0.11, abs(x)), smooth(HIP - 0.16, HIP - 0.3, y)); return [k > 0 ? RIG.legL : RIG.legR, smooth(HIP + 0.1, HIP - 0.14, y) * mid, smooth(KNEE + 0.07, KNEE - 0.07, y), [k * HX, HIP, 0], [k * HX, KNEE, 0.01]]; };
const armRig = (x, y) => { const k = x > 0 ? 1 : -1; return [k > 0 ? RIG.armL : RIG.armR, smooth(0.13, 0.3, abs(x)), smooth(ELY + 0.06, ELY - 0.06, y), [k * SHX, SHY, 0], [k * ELX, ELY, 0]]; };
const bodyRig = (x, y) => [RIG.none, smooth(1.1, 1.6, y), 0];
const packRig = () => [RIG.none, 1, 1];
const headRig = () => [RIG.head, 1, 0, [0, NECK, 0]];
const headBounce = (x, y) => [RIG.head, 1, smooth(2.5, 2.1, y), [0, NECK, 0]];

/** 2등신: 머리가 키의 절반 */
const BODY = { k: 1.86, wide: 1.06, tall: 0.57, drop: 0.13 };
/** 다리 길이 ÷ 키 (걸음 폭을 맞추는 데 쓴다) */
export const LEG_LENGTH = HIP * BODY.tall;
/** o: {skin, hair, hairDark, top, topSurf, trim, bottom, bottomSurf, shoe, sole, skirt, fringe, shortSleeve, lash, iris, extra()} */
function person(o, lod = 1.1) {
  const skin = o.skin || '#f0bd98', dark = o.hairDark || '#1d1412', blush = (x, y, z) => {   // 볼과 코끝, 귀는 붉고 턱밑은 살짝 어둡다
    const c = 0.9 * Math.exp(-(x * x + (y - 2.118) ** 2 + (z - 0.3) ** 2) * 700) + (abs(x) > 0.3 ? 0.6 : 0);
    return mixHex(skin, '#ff9c8c', c * 0.6);
  };
  fine.size = 1.38 * lod;
  const fold = (x, y, z) => lump(x * 5, y * 9, z * 5) * 0.8 + sin(y * 26 + x * 7 + lump(x * 3, y * 3, z * 3) * 4) * 0.35;
  const out = [];
  // 다리와 신발
  out.push(sculpt(ripple(join(0.07, both((k) => [limb([k * HX, HIP, 0], [k * HX, KNEE, 0.02], 0.15, 0.118), limb([k * HX, KNEE, 0.02], [k * HX, 0.2, -0.01], 0.116, 0.112)]), ell([0, HIP + 0.05, 0], [0.265, 0.18, 0.19])), 0.014, fold), 0.042, (x, y) => (y < 0.16 ? o.cuff || mixHex(o.bottom, '#ffffff', 0.12) : o.bottom), o.bottomSurf || 'denim', legRig));
  out.push(both((k) => {
    const rig = () => [k > 0 ? RIG.legL : RIG.legR, 1, 1, [k * HX, HIP, 0], [k * HX, KNEE, 0.01]];
    return [
      sculpt(floorAt(join(0.05, ell([k * HX, 0.18, 0.13], [0.128, 0.16, 0.17]), ell([k * HX, 0.21, -0.03], [0.114, 0.18, 0.125])), 0.05), 0.034, (x, y, z) => (z > 0.2 && y < 0.15 ? o.toe || mixHex(o.shoe, '#ffffff', 0.5) : o.shoe), 'leather', rig),
      hard(box(0.215, 0.085, 0.36, 0.042), o.sole || '#f5f1e8', [k * HX, 0.042, 0.07], 'rubber', { rig }),
      [0.15, 0.2].map((z) => hard(box(0.1, 0.016, 0.022, 0.006), '#ffffff', [k * HX, 0.352 - (z - 0.11) * 0.6, z], 'cotton', { r: [0.5, 0, 0], rig })),
    ];
  }));
  // 윗옷: 몸통, 소매, 깃
  const torso = join(0.1, ell([0, 1.5, 0.005], [0.262, 0.33, 0.192]), ell([0, 1.25, 0], [0.255, 0.19, 0.195]), limb([-0.19, 1.74, -0.01], [0.19, 1.74, -0.01], 0.105));
  out.push(sculpt(ripple(torso, 0.013, fold), 0.042, (x, y, z) => (y < 1.13 ? o.trim || o.top : o.print ? o.print(x, y, z) : o.top), o.topSurf || 'knit', bodyRig));
  const cuffY = o.shortSleeve ? ELY + 0.06 : WRY + 0.05;
  out.push(sculpt(ripple(join(0.06, both((k) => (o.shortSleeve ? [limb([k * (SHX - 0.04), SHY, 0], [k * (ELX - 0.01), ELY + 0.05, 0], 0.115, 0.108)] : [limb([k * (SHX - 0.04), SHY, 0], [k * ELX, ELY, 0], 0.112, 0.092), limb([k * ELX, ELY, 0], [k * WRX, WRY + 0.04, 0.015], 0.092, 0.084)]))), 0.011, fold), 0.038, (x, y) => (y < cuffY ? o.trim || o.top : o.top), o.topSurf || 'knit', armRig));
  out.push(sculpt(hoop([0, 1.845, 0.005], 0.118, 0.036, [0.12, 0, 0]), 0.026, o.trim || o.top, o.topSurf || 'knit', bodyRig));
  // 손, 목, 머리
  out.push(sculpt(join(0.035, both((k) => [o.shortSleeve ? limb([k * ELX, ELY + 0.04, 0], [k * WRX, WRY, 0.015], 0.068, 0.052) : [], limb([k * WRX, WRY + 0.02, 0.015], [k * (WRX + 0.005), WRY - 0.16, 0.03], 0.064, 0.082), limb([k * (WRX - 0.03), WRY - 0.05, 0.06], [k * (WRX - 0.05), WRY - 0.13, 0.105], 0.032, 0.03)])), 0.028, skin, 'skin', armRig));
  out.push(sculpt(limb([0, 1.78, -0.01], [0, 2.02, 0], 0.088), 0.035, mixHex(skin, '#c98662', 0.25), 'skin', headRig));
  // 둥근 머리, 통통한 볼, 콩알 코
  const skull = join(0.07, ell([0, 2.27, -0.015], [0.305, 0.275, 0.285]), ell([0, 2.13, 0.05], [0.235, 0.165, 0.215]), both((k) => ell([k * 0.155, 2.115, 0.1], [0.125, 0.105, 0.135])), both((k) => ell([k * 0.31, 2.17, -0.02], [0.04, 0.066, 0.05], [0, 0, k * 0.15]))), headShape = join(0.018, skull, ell([0, 2.118, 0.285], [0.02, 0.016, 0.019]));
  out.push(sculpt(headShape, 0.032, blush, 'skin', headRig));
  const at = (x, y) => { let z = 0.5; for (let i = 0; i < 40; i++) { const d = skull.d(x, y, z); if (d < 0.0004) break; z -= d * 0.9; } return z; };   // 앞에서 얼굴 표면까지
  out.push(face({ at, u: 0.3, ey: EYE, neck: [0, NECK, 0], skin, iris: o.iris, brow: dark, lash: o.lash }));
  // 머리카락: 뭉치와 결
  const strands = (x, y, z) => 0.55 * sin(atan2(x, z + 0.05) * 22 + lump(x * 4, y * 4, z * 4) * 2.4) + 0.5 * lump(x * 9, y * 3, z * 9), hairCol = (x, y, z) => mixHex(dark, o.hair, 0.55 + 0.45 * lump(x * 11, y * 2, z * 11));
  const open = ell([0, 2.115, 0.33], [0.275, 0.235, 0.27]), fringe = (o.fringe || [[-0.19, 2.39, -0.5], [-0.07, 2.385, -0.12], [0.07, 2.39, 0.2], [0.19, 2.39, 0.55]]).map(([x, y, t]) => limb([x * 0.75, 2.53, 0.17], [x + t * 0.045, y - 0.03, 0.285 - abs(x) * 0.2], 0.085, 0.03));
  const under = { lo: [0, 0, 0], hi: [0, 0, 0], d: (x, y, z) => 2.455 - y }, cap = carve(0.05, join(0.05, ell([0, 2.345, -0.045], [0.35, 0.295, 0.335]), ell([0, 2.16, -0.13], [0.285, o.longHair ? 0.34 : 0.2, 0.2])), open);
  const locks = ripple(join(0.03, cap, fringe, both((k) => limb([k * 0.315, 2.36, 0.06], [k * 0.315, 2.14, 0.07], 0.05, 0.02)), o.hairExtra ? o.hairExtra() : []), 0.013, strands);
  out.push(sculpt(o.hat ? carve(0.02, locks, under) : locks, 0.034, hairCol, 'hair', headBounce));
  out.push(o.extra ? o.extra() : []);
  fine.size = 1;
  return chibi(assemble(out, { reach: 0.24 }), 1.84, BODY);
}

/** 동그란 안경 */
const glasses = (color, m) => [both((k) => [hard(ring(0.088, 0.0085), color, [k * 0.12, EYE, 0.3], m, { r: [-0.05, k * 0.3, 0], rig: headRig }), hard(box(0.009, 0.013, 0.24, 0.003), color, [k * 0.235, EYE + 0.02, 0.15], m, { r: [0, -k * 0.35, 0], rig: headRig })]), hard(box(0.06, 0.011, 0.011, 0.003), color, [0, EYE + 0.012, 0.335], m, { rig: headRig })];
/** 붕대: 감긴 띠 세 줄 */
const wrap = (c, R, rig, rot) => [-1, 0, 1].map((i) => sculpt(hoop([c[0], c[1] + i * 0.045, c[2]], R + 0.006 * (i & 1), 0.028, rot), 0.02, i ? '#f6f1e6' : '#e9e2d2', 'cotton', rig));

export const REAL_PERSON = {
  /** 나(그리고 에코): 노란 통학 모자와 책가방 */
  kid: (lod = 1) => person({
    hair: '#6b4630', hairDark: '#2a1912', top: '#2f6fe0', trim: '#f4f1ea', topSurf: 'knit', bottom: '#39456b', bottomSurf: 'denim', shoe: '#e9463f', toe: '#ffffff', hat: true, iris: '#8a5226',
    print: (x, y) => (abs(y - 1.5) < 0.05 ? '#f4f1ea' : abs(y - 1.4) < 0.022 ? '#ffc93c' : '#2f6fe0'),
    extra: () => [
      sculpt(floorAt(ripple(join(0.03, ell([0, 2.47, -0.05], [0.362, 0.225, 0.362], [-0.12, 0, 0])), 0.006, (x, y, z) => -Math.pow(abs(cos(atan2(x, z + 0.045) * 3)), 18) * 2), 2.425), 0.03, '#ffc928', 'cotton', headRig),
      sculpt(join(0.02, ell([0, 2.5, 0.265], [0.25, 0.026, 0.16], [-0.42, 0, 0])), 0.022, '#f2a81d', 'cotton', headRig),
      sculpt(hoop([0, 2.45, -0.05], 0.358, 0.02, [-0.1, 0, 0], 1.0), 0.022, '#e9463f', 'cotton', headRig),
      hard(ball(10, 8), '#f2a81d', [0, 2.695, -0.075], 'cotton', { s: [0.035, 0.025, 0.035], rig: headRig }),
      // 책가방
      sculpt(ripple(slab([0, 1.5, -0.335], [0.255, 0.3, 0.14], 0.1), 0.01, (x, y, z) => lump(x * 6, y * 6, z * 6)), 0.038, (x, y) => (y > 1.63 ? '#c8401f' : '#e5532a'), 'nylon', packRig),
      sculpt(slab([0, 1.38, -0.485], [0.185, 0.135, 0.055], 0.045), 0.032, '#c8401f', 'nylon', packRig),
      hard(box(0.3, 0.022, 0.02, 0.008), '#d9dde4', [0, 1.475, -0.53], 'steel', { rig: packRig }), hard(box(0.4, 0.035, 0.012, 0.005), '#e8ff6a', [0, 1.31, -0.545], 'card', { rig: packRig }),
      hard(ring(0.07, 0.016, PI, 12), '#2a2f3a', [0, 1.79, -0.31], 'nylon', { rig: packRig }),
      both((k) => sculpt(join(0.02, limb([k * 0.17, 1.84, -0.1], [k * 0.175, 1.77, 0.15], 0.03), limb([k * 0.175, 1.77, 0.15], [k * 0.19, 1.45, 0.185], 0.03, 0.027), limb([k * 0.19, 1.45, 0.185], [k * 0.25, 1.28, -0.02], 0.024, 0.02)), 0.024, '#c8401f', 'nylon', bodyRig)),
    ],
  }, lod),
  teacher: () => person({
    hair: '#7a4b31', hairDark: '#2e1a12', top: '#2c9a72', trim: '#257f5f', topSurf: 'knit', bottom: '#4a4f63', bottomSurf: 'cotton', shoe: '#2c2530', sole: '#3a3238', iris: '#3f7a52', lash: true,
    extra: () => [
      sculpt(ripple(ell([0, 2.66, -0.16], [0.15, 0.13, 0.15]), 0.012, (x, y, z) => sin(atan2(x, z + 0.16) * 9 + y * 24)), 0.026, '#64402b', 'hair', headRig),
      glasses('#a87f3e', 'brass'),
      sculpt(join(0.02, both((k) => limb([k * 0.1, 1.84, 0.08], [k * 0.02, 1.6, 0.2], 0.014))), 0.018, '#35507a', 'cotton', bodyRig), hard(box(0.13, 0.17, 0.014, 0.01), '#ffffff', [0, 1.5, 0.215], 'card', { rig: bodyRig }), hard(box(0.05, 0.06, 0.016, 0.005), '#f0bd98', [-0.025, 1.52, 0.218], 'card', { rig: bodyRig }),
      // 왼팔에 안은 공책
      hard(box(0.3, 0.4, 0.07, 0.02), '#d9496b', [0.34, 1.13, 0.1], 'leather', { r: [0.25, -0.2, 0.1], rig: () => [RIG.armL, 1, 1, [SHX, SHY, 0], [ELX, ELY, 0]] }),
    ],
  }),
  /** 보건 선생님: 흰 가운 */
  nurse: () => person({
    hair: '#4d3326', hairDark: '#1f120d', top: '#f3f5f4', trim: '#dfe7e6', topSurf: 'cotton', bottom: '#8fb9bd', bottomSurf: 'cotton', shoe: '#ffffff', toe: '#ffffff', sole: '#d5dfe2', longHair: true, iris: '#4f7f8c', lash: true,
    extra: () => [
      sculpt(ripple(floorAt(limb([0, 1.36, 0], [0, 0.72, 0], 0.225, 0.285), 0.76), 0.014, (x, y, z) => sin(atan2(x, z) * 9)), 0.045, '#f3f5f4', 'cotton', (x, y) => [RIG.none, smooth(0.9, 1.6, y), 0]),
      hard(box(0.13, 0.042, 0.02, 0.006), '#22a06b', [-0.13, 1.62, 0.185], 'card', { r: [-0.15, -0.3, 0], rig: bodyRig }), hard(box(0.042, 0.13, 0.02, 0.006), '#22a06b', [-0.13, 1.62, 0.187], 'card', { r: [-0.15, -0.3, 0], rig: bodyRig }),
      sculpt(join(0.02, limb([-0.11, 1.85, 0.06], [-0.07, 1.62, 0.2], 0.018), limb([0.11, 1.85, 0.06], [0.07, 1.62, 0.2], 0.018), limb([-0.07, 1.62, 0.2], [0.07, 1.62, 0.2], 0.016)), 0.018, '#39434f', 'rubber', bodyRig), hard(cyl(0.04, 0.04, 0.02, 14), '#cfd6dc', [0.07, 1.57, 0.215], 'steel', { r: [PI / 2, 0, 0], rig: bodyRig }),
    ],
  }),
  child: () => person({
    hair: '#a0623a', hairDark: '#4f2a18', top: '#f08cae', trim: '#ffffff', topSurf: 'knit', bottom: '#e06f98', bottomSurf: 'cotton', shoe: '#8f5fd0', iris: '#a0562c', lash: true, shortSleeve: true,
    hairExtra: () => both((k) => [ell([k * 0.41, 2.36, -0.08], [0.1, 0.11, 0.1]), limb([k * 0.45, 2.31, -0.08], [k * 0.5, 2.06, -0.06], 0.1, 0.045)]),
    extra: () => [both((k) => hard(ball(12, 8), '#ffd23f', [k * 0.355, 2.4, -0.05], 'plain', { s: 0.055, rig: headRig })), sculpt(ripple(floorAt(ell([0, 1.16, 0], [0.33, 0.24, 0.27]), 0.93), 0.02, (x, y, z) => sin(atan2(x, z) * 14)), 0.04, '#e06f98', 'cotton', (x, y) => [RIG.none, smooth(0.9, 1.5, y), 0])],
  }),
  elder: () => person({
    skin: '#e6b795', hair: '#f2f0ee', hairDark: '#a9a6a8', top: '#8c6bb8', trim: '#73559c', topSurf: 'knit', bottom: '#6d6672', bottomSurf: 'cotton', shoe: '#5d4435', iris: '#6a5a78',
    extra: () => [
      sculpt(ripple(ell([0, 2.6, -0.2], [0.12, 0.11, 0.12]), 0.012, (x, y, z) => sin(atan2(x, z + 0.2) * 9)), 0.026, '#dcd9d8', 'hair', headRig), hard(box(0.24, 0.018, 0.018, 0.006), '#3f8f6b', [0, 2.6, -0.19], 'plain', { r: [0, 0.3, 0.1], rig: headRig }),
      glasses('#6b5a86', 'steel'),
      // 무거운 짐 보따리
      sculpt(ripple(join(0.06, ell([0, 1.18, 0.46], [0.33, 0.26, 0.24]), ell([0, 1.43, 0.46], [0.08, 0.09, 0.08]), both((k) => limb([0, 1.46, 0.46], [k * 0.15, 1.54, 0.46], 0.05, 0.03))), 0.016, (x, y, z) => sin(atan2(x, z - 0.46) * 12) * smooth(1.05, 1.4, y)), 0.04, (x, y, z) => (lump(x * 7 + 3, y * 7, z * 7) > 0.28 ? '#f2d8a0' : '#c2463f'), 'cotton', bodyRig),
    ],
  }),
  friend: () => person({ hair: '#33406b', hairDark: '#10131f', top: '#f2a51e', trim: '#fff3da', topSurf: 'knit', bottom: '#3c7d6b', bottomSurf: 'cotton', shoe: '#ffffff', toe: '#f2a51e', iris: '#3f63a8' }),
  /** 다리를 다친 친구: 이마와 무릎에 붕대, 목발 */
  hurt: () => person({
    hair: '#33406b', hairDark: '#10131f', top: '#f2a51e', trim: '#fff3da', topSurf: 'knit', bottom: '#3c7d6b', bottomSurf: 'cotton', shoe: '#ffffff', toe: '#f2a51e', iris: '#3f63a8',
    extra: () => [
      wrap([-HX, KNEE, 0.02], 0.118, () => [RIG.legR, 1, 0.5, [-HX, HIP, 0], [-HX, KNEE, 0.01]]), wrap([-HX, 0.33, 0], 0.108, () => [RIG.legR, 1, 1, [-HX, HIP, 0], [-HX, KNEE, 0.01]]),
      sculpt(hoop([0, 2.42, -0.035], 0.345, 0.036, [0.1, 0, 0.06], 1.0), 0.025, '#f8f3e8', 'cotton', headRig), hard(box(0.09, 0.07, 0.02, 0.01), '#e5614f', [-0.13, 2.43, 0.31], 'cotton', { r: [0, -0.4, 0], rig: headRig }),
      hard(box(0.085, 0.042, 0.016, 0.01), '#fff0d8', [0.205, 2.1, 0.222], 'cotton', { r: [0, 0.8, 0.35], rig: headRig }),
      // 목발: 겨드랑이 받침, 손잡이, 두 기둥, 고무 발
      (() => { const rig = () => [RIG.armR, 0.9, 0, [-SHX, SHY, 0], [-ELX, ELY, 0]], X = -0.47; return [
        hard(box(0.1, 0.07, 0.26, 0.03), '#4a3a34', [X, 1.56, 0.02], 'leather', { rig }), both((k) => hard(cyl(0.02, 0.02, 1.02, 10), '#d9a566', [X, 1.05, 0.02 + k * 0.07], 'wood', { r: [k * 0.045, 0, 0], rig })),
        hard(cyl(0.022, 0.022, 0.19, 10), '#4a3a34', [X, 1.03, 0.02], 'rubber', { r: [PI / 2, 0, 0], rig }), hard(cyl(0.026, 0.026, 0.52, 10), '#d9a566', [X, 0.34, 0.02], 'wood', { rig }), hard(cyl(0.036, 0.042, 0.08, 12), '#3a3438', [X, 0.06, 0.02], 'rubber', { rig })]; })(),
    ],
  }),
};

/* ================= 방해 요소 ================= */
const swayAt = (pivot, w = 1) => () => [RIG.sway, w, 0, pivot];
const spiral = (i) => { const a = i * 0.42, k = Math.pow(0.925, i); return [a, k]; };

const ENEMIES = {
  /** 미루기: 나선 껍데기를 진 달팽이 */
  hw: () => {
    const C = [0, 1.0, -0.32], coil = [];
    for (let i = 0; i < 30; i++) { const [a, k] = spiral(i); coil.push([C[0] + 0.1 - i * 0.0035, C[1] + sin(a - 1.9) * 0.56 * k, C[2] + cos(a - 1.9) * 0.56 * k, 0.37 * k]); }
    const shell = join(0.05, coil.map(([x, y, z, r]) => ell([x * 0.4, y, z], [r * 1.28, r, r]))), body = join(0.16, ell([0, 0.2, -0.25], [0.4, 0.2, 0.95]), ell([0, 0.3, 0.45], [0.36, 0.3, 0.45]), limb([0, 0.35, 0.55], [0, 0.86, 0.86], 0.3, 0.27), ell([0, 0.88, 0.92], [0.34, 0.3, 0.29]), limb([0, 0.12, -0.9], [0, 0.07, -1.35], 0.16, 0.05));
    return assemble([
      sculpt(floorAt(ripple(body, 0.022, (x, y, z) => lump(x * 8, y * 8, z * 8) + 0.6 * sin(z * 26 + y * 14)), 0.0), 0.075, (x, y, z) => mixHex('#d8a873', '#8b5f3f', clamp(0.4 - y * 0.35 + 0.3 * lump(x * 5, y * 5, z * 5), 0, 1)), 'wet'),
      sculpt(shell, 0.07, (x, y, z) => { const a = atan2(y - C[1], z - C[2]), r = hypot(y - C[1], z - C[2]); return mixHex('#b4511f', '#f5cf93', 0.5 + 0.5 * sin(a * 9 + r * 14 + lump(x * 3, y * 3, z * 3) * 1.6)); }, 'shell'),
      both((k) => [sculpt(limb([k * 0.15, 1.08, 0.98], [k * 0.3, 1.66, 1.12], 0.075, 0.055), 0.05, '#c99565', 'wet', swayAt([k * 0.15, 1.05, 0.98], 0.6)), sculpt(limb([k * 0.1, 0.78, 1.16], [k * 0.16, 0.7, 1.4], 0.045, 0.03), 0.035, '#b9855a', 'wet')]),
      eyes(0.3, 1.74, 1.13, 0.17, { iris: '#5b3a1e', lid: 0.62, lidColor: '#b98355', look: [0, -0.3] }),
      hard(ring(0.11, 0.022, PI * 0.8, 10), '#6b3a2a', [0, 0.77, 1.2], 'lips', { r: [0.2, 0, PI * 0.1] }),
    ], { reach: 0.4 });
  },
  /** 걱정: 식은땀 흘리는 얼굴 */
  test: () => assemble([
    sculpt(carve(0.16, join(0.1, ell([0, 1, 0], [1, 0.98, 0.95]), both((k) => limb([k * 0.14, 1.5, 0.84], [k * 0.56, 1.3, 0.78], 0.13, 0.1)), both((k) => ell([k * 0.52, 0.72, 0.68], [0.24, 0.18, 0.18])), ell([0, 0.98, 0.95], [0.1, 0.09, 0.1])), join(0.02, both((k) => ell([k * 0.34, 1.1, 1.02], [0.24, 0.22, 0.2])), ell([0, 0.5, 0.98], [0.24, 0.13, 0.2]))), 0.075,
      (x, y, z) => mixHex(mixHex('#f2b52c', '#e07f2a', clamp(0.55 - y * 0.45 + 0.25 * lump(x * 3, y * 3, z * 3), 0, 1)), '#8fc4e6', smooth(1.5, 1.95, y) * 0.85), 'clay'),
    eyes(0.34, 1.1, 0.74, 0.23, { iris: '#7a4a1c', look: [0.1, 0.35] }),
    sculpt(both((k) => limb([k * 0.16, 1.5, 0.98], [k * 0.54, 1.33, 0.9], 0.05, 0.03)).reduce((a, b) => join(0, a, b)), 0.045, '#6b3f16', 'hair'),
    sculpt(ell([0, 0.5, 0.82], [0.2, 0.09, 0.08]), 0.05, '#4a1712', 'lips'), hard(box(0.24, 0.05, 0.05, 0.02), '#fbf4e6', [0, 0.56, 0.88], 'eye'),
    [[0.72, 1.45, 0.62, 0.13], [-0.55, 1.72, 0.52, 0.1], [0.9, 1.0, 0.45, 0.1], [-0.88, 1.2, 0.5, 0.08]].map(([x, y, z, r]) => sculpt(join(0.08, ell([x, y, z], [r, r, r]), limb([x, y, z], [x, y + r * 2, z - r * 0.3], r * 0.7, r * 0.12)), 0.04, '#8fd4ff', 'glass')),
    both((k) => sculpt(floorAt(ell([k * 0.4, 0.1, 0.25], [0.24, 0.16, 0.34]), 0), 0.06, '#c77822', 'clay')),
  ], { reach: 0.35 }),
  /** 딴생각: 솜 같은 생각 구름 */
  alarm: () => assemble([
    sculpt(ripple(join(0.12, [[0, 1.08, 0, 0.74], [-0.72, 0.95, 0, 0.5], [0.74, 0.97, 0, 0.5], [-0.38, 1.5, -0.05, 0.46], [0.36, 1.56, -0.08, 0.5], [0, 0.82, -0.35, 0.55], [-0.34, 0.68, 0.22, 0.36], [0.36, 0.68, 0.2, 0.38]].map(([x, y, z, r]) => ell([x, y, z], [r, r * 0.94, r]))), 0.07, (x, y, z) => lump(x * 4.5, y * 4.5, z * 4.5) + 0.5 * lump(x * 10, y * 10, z * 10)), 0.078,
      (x, y) => mixHex('#6b7bd2', '#b9c4f7', smooth(0.5, 1.75, y)), 'fluff'),
    eyes(0.27, 1.16, 0.64, 0.17, { iris: '#3a4a9a', lid: 0.3, lidColor: '#aab5ee', look: [0.5, 0.5] }),
    sculpt(ell([0, 0.86, 0.76], [0.09, 0.07, 0.05]), 0.035, '#5b4a8a', 'lips'),
    [[0.5, 0.33, 0.35, 0.18], [0.72, 0.12, 0.5, 0.1]].map(([x, y, z, r]) => sculpt(ripple(ell([x, y, z], [r, r * 0.9, r]), 0.02, (a, b, c) => lump(a * 9, b * 9, c * 9)), 0.045, '#98a5ea', 'fluff')),
  ], { reach: 0.35 }),
  /** 지각: 뛰어가는 금속 자명종 */
  late: () => {
    const face = [0, 1.18, 0], lay = { r: [PI / 2, 0, 0] }, num = [...Array(12).keys()].map((i) => { const a = i / 12 * PI * 2, b = i % 3 === 0; return hard(new BoxGeometry(b ? 0.07 : 0.035, b ? 0.16 : 0.09, 0.02), '#2b2730', [sin(a) * 0.62, face[1] + cos(a) * 0.62, 0.345], 'plain', { r: [0, 0, -a] }); });
    return assemble([
      hard(cyl(0.94, 0.94, 0.5, 40), '#d92b32', face, 'enamel', lay), hard(ring(0.9, 0.09, PI * 2, 40), '#e8c069', [0, 1.18, 0.25], 'brass'), hard(ring(0.9, 0.07, PI * 2, 40), '#b3222a', [0, 1.18, -0.25], 'enamel'),
      hard(cyl(0.82, 0.82, 0.04, 40), '#fdf6e6', [0, 1.18, 0.31], 'paper', lay), num,
      hard(new BoxGeometry(0.07, 0.42, 0.025), '#1f1c24', [0.0, 1.36, 0.365], 'steel', { r: [0, 0, 0] }), hard(new BoxGeometry(0.055, 0.56, 0.025), '#1f1c24', [0.2, 1.32, 0.375], 'steel', { r: [0, 0, -0.95] }), hard(cyl(0.06, 0.06, 0.05, 16), '#e8c069', [0, 1.18, 0.38], 'brass', lay),
      eyes(0.3, 1.02, 0.31, 0.15, { iris: '#7a2a22', look: [0, 0.2] }), hard(ring(0.1, 0.026, PI, 10), '#5b1a1c', [0, 0.72, 0.37], 'lips'),
      both((k) => [hard(new SphereGeometry(1, 20, 10, 0, PI * 2, 0, PI * 0.55), '#e8c069', [k * 0.56, 1.98, 0], 'brass', { s: [0.4, 0.34, 0.4], r: [0, 0, -k * 0.5] }), hard(ball(8, 6), '#e8c069', [k * 0.73, 2.29, 0], 'brass', { s: 0.06 }), hard(cyl(0.03, 0.03, 0.3, 8), '#9aa2ad', [k * 0.45, 1.9, 0], 'steel', { r: [0, 0, -k * 0.5] })]),
      hard(cyl(0.035, 0.035, 0.34, 8), '#9aa2ad', [0, 2.18, 0], 'steel'), hard(ball(12, 8), '#e8c069', [0, 2.38, 0], 'brass', { s: [0.1, 0.08, 0.08] }), hard(ring(0.22, 0.03, PI, 14), '#9aa2ad', [0, 2.34, 0], 'steel'),
      both((k) => { const X = k * 0.42, rig = () => [k > 0 ? RIG.legL : RIG.legR, 1, 0, [X, 0.42, 0]]; return [hard(cyl(0.07, 0.055, 0.42, 12), '#9aa2ad', [X, 0.28, 0], 'steel', { rig }), sculpt(floorAt(ell([X, 0.06, 0.1], [0.15, 0.13, 0.26]), 0), 0.05, '#e8c069', 'brass', rig)]; }),
    ], { reach: 0.3 });
  },
  /** 졸음: 털실 모자를 쓴 젤리 */
  chalk: () => assemble([
    sculpt(floorAt(join(0.2, ell([0, 0.8, 0], [1.0, 0.82, 0.92]), ell([0, 0.16, 0], [1.14, 0.2, 1.05]), both((k) => ell([k * 0.5, 0.62, 0.68], [0.26, 0.2, 0.2]))), 0), 0.08, (x, y) => mixHex('#3f6fe0', '#9cc6ff', smooth(0.05, 1.3, y)), 'slime'),
    both((k) => hard(ring(0.19, 0.042, PI, 14), '#1f2a5c', [k * 0.38, 1.0, 0.875], 'plain', { r: [-0.15, k * 0.4, PI] })),
    sculpt(ell([0, 0.62, 0.92], [0.13, 0.15, 0.08]), 0.045, '#1f2a5c', 'lips'),
    sculpt(join(0.1, ell([0, 1.5, 0], [0.66, 0.36, 0.64]), limb([0, 1.7, 0], [-0.42, 2.22, -0.1], 0.38, 0.17), limb([-0.42, 2.22, -0.1], [-0.84, 1.98, -0.05], 0.17, 0.09)), 0.07, (x, y, z) => (sin(y * 15 + x * 5) > 0.1 ? '#4a4bc4' : '#ece9ff'), 'knit', (x, y) => [RIG.sway, smooth(1.6, 2.3, y) * 0.9, 0, [0, 1.6, 0]]),
    sculpt(ripple(hoop([0, 1.4, 0], 0.64, 0.15), 0.02, (x, y, z) => sin(atan2(x, z) * 30)), 0.065, '#f3f0ff', 'knit'),
    sculpt(ripple(ell([-0.92, 1.9, -0.05], [0.2, 0.2, 0.2]), 0.035, (x, y, z) => lump(x * 14, y * 14, z * 14)), 0.045, '#ffffff', 'fluff', swayAt([0, 1.6, 0], 0.9)),
  ], { reach: 0.35 }),
  /** 게으름: 통나무를 안은 나무늘보 */
  group: () => {
    const furCol = (x, y, z) => mixHex('#6e4a30', '#b98b5e', 0.5 + 0.5 * lump(x * 4, y * 2, z * 4) + 0.15 * y);
    return assemble([
      sculpt(floorAt(ripple(join(0.2, ell([0, 0.72, -0.15], [0.78, 0.74, 0.7]), ell([0, 1.5, 0.08], [0.64, 0.58, 0.56]), both((k) => limb([k * 0.6, 1.0, 0.1], [k * 0.66, 0.62, 0.75], 0.24, 0.17)), both((k) => limb([k * 0.5, 0.35, 0.1], [k * 0.66, 0.22, 0.62], 0.27, 0.18))), 0.035, (x, y, z) => lump(x * 7, y * 4, z * 7)), 0), 0.085, furCol, 'fur'),
      sculpt(join(0.06, ell([0, 1.5, 0.46], [0.5, 0.42, 0.24]), ell([0, 1.36, 0.64], [0.2, 0.15, 0.13])), 0.06, (x, y) => { const e = hypot((abs(x) - 0.25 - (y - 1.55) * -0.35) / 0.21, (y - 1.53) / 0.13); return mixHex('#4f3423', '#ecd3ac', smooth(0.75, 1.15, e)); }, 'fur'),
      eyes(0.21, 1.55, 0.66, 0.1, { iris: '#2d1a10', lid: 0.55, lidColor: '#4f3423', look: [0, -0.2] }),
      sculpt(ell([0, 1.43, 0.78], [0.1, 0.07, 0.06]), 0.035, '#1f1512', 'leather'), hard(ring(0.13, 0.02, PI * 0.75, 12), '#3b241a', [0, 1.35, 0.765], 'lips', { r: [0.15, 0, PI * 1.125] }),
      sculpt(ripple(limb([-0.95, 0.5, 0.78], [0.95, 0.5, 0.78], 0.27), 0.03, (x, y, z) => sin(atan2(y - 0.5, z - 0.78) * 13 + lump(x * 2, 0, 0) * 3)), 0.07, (x, y, z) => mixHex('#3e2a1e', '#7d573a', 0.5 + 0.5 * lump(x * 3, y * 9, z * 9)), 'bark'),
      both((k) => [hard(cyl(0.235, 0.235, 0.05, 20), '#dcb585', [k * 1.2, 0.5, 0.78], 'wood', { r: [0, 0, PI / 2] }), [0.09, 0.16].map((r) => hard(ring(r, 0.012, PI * 2, 18), '#a87a4b', [k * 1.226, 0.5, 0.78], 'wood', { r: [0, PI / 2, 0] }))]),
      both((k) => [-1, 0, 1].map((i) => sculpt(limb([k * 0.66 + i * 0.09, 0.66, 0.96], [k * 0.66 + i * 0.09, 0.42, 1.08], 0.045, 0.014), 0.035, '#efe3cb', 'shell'))),
    ], { reach: 0.4 });
  },
  /** 보스 '시험 불안': 시험지가 꽂힌 먹구름 마음. 마주 보면 걱정 많은 얼굴이지만, 뒤에서 쫓아올 때(giant)는 눈썹을 세우고 이를 드러내며 손을 뻗는다 */
  boss: () => storm(false),
  giant: () => storm(true),
};
function storm(wild) {
    const legs = [...Array(9).keys()].map((i) => { const a = (i + 0.5) / 9 * PI * 2; return [cos(a), sin(a)]; });
    return assemble([
      sculpt(floorAt(ripple(carve(0.1, join(0.16, ell([0, 1.1, 0], [0.98, 0.95, 0.88]), legs.map(([x, z]) => limb([x * 0.55, 0.45, z * 0.5], [x * 0.92, 0.16, z * 0.84], 0.34, 0.2)), both((k) => (wild ? join(0.08, limb([k * 0.8, 1.02, 0.15], [k * 1.3, 1.2, 0.72], 0.26, 0.17), [-0.2, 0, 0.2].map((a) => limb([k * 1.3, 1.2, 0.72], [k * (1.34 + a * 0.9), 1.2 - abs(a) * 0.4, 1.12 - abs(a) * 0.3], 0.13, 0.055))) : limb([k * 0.85, 0.98, 0.2], [k * 1.12, 0.72, 0.62], 0.24, 0.16))), both((k) => (wild ? limb([k * 0.1, 1.46, 0.84], [k * 0.64, 1.74, 0.6], 0.13, 0.09) : limb([k * 0.12, 1.66, 0.74], [k * 0.6, 1.5, 0.66], 0.13, 0.09))), [[-0.34, 0.5], [0.3, 0.45], [0.02, 0.62]].map(([x, l]) => limb([x, 1.85, 0], [x * 1.9, 1.95 + l * 0.75, -0.05], 0.17, 0.03))),
        join(0.02, both((k) => ell([k * 0.35, 1.26, 0.95], [0.25, 0.27, 0.22])), wild ? ell([0, 0.66, 0.98], [0.5, 0.27, 0.3]) : ell([0, 0.68, 0.98], [0.27, 0.2, 0.28]))), 0.045, (x, y, z) => lump(x * 4, y * 4, z * 4) + 0.55 * lump(x * 9, y * 9, z * 9)), 0), 0.062,
      (x, y, z) => mixHex('#2e1d6b', '#8c6cf0', clamp(0.15 + y * 0.4 + 0.3 * lump(x * 3, y * 3, z * 3), 0, 1)), 'storm'),
      eyes(0.35, 1.26, 0.66, 0.265, { iris: wild ? '#ff2f4f' : '#c33a5c', look: wild ? [0, -0.15] : [0.1, 0.1], white: wild ? '#fff3c9' : '#fff4f2' }),
      wild ? [sculpt(ell([0, 0.64, 0.74], [0.48, 0.25, 0.1]), 0.05, '#1a0f38', 'lips'), sculpt(ell([0, 0.5, 0.84], [0.28, 0.09, 0.07]), 0.04, '#e0506a', 'lips'), [-0.3, -0.1, 0.1, 0.3].map((x) => hard(new CylinderGeometry(0.085, 0.01, 0.2, 7), '#fbf4e6', [x, 0.82 - abs(x) * 0.25, 0.88 - abs(x) * 0.16], 'eye')), [-0.2, 0, 0.2].map((x) => hard(new CylinderGeometry(0.01, 0.075, 0.15, 7), '#fbf4e6', [x, 0.47 + abs(x) * 0.2, 0.92 - abs(x) * 0.1], 'eye'))] : [
      sculpt(ell([0, 0.66, 0.78], [0.25, 0.17, 0.1]), 0.05, '#1a0f38', 'lips'), sculpt(ell([0, 0.58, 0.86], [0.15, 0.08, 0.06]), 0.04, '#d9546e', 'lips'), hard(box(0.3, 0.06, 0.05, 0.02), '#f7efe6', [0, 0.78, 0.86], 'eye')],
      both((k) => sculpt(wild ? limb([k * 0.12, 1.5, 0.95], [k * 0.66, 1.84, 0.68], 0.08, 0.035) : limb([k * 0.14, 1.72, 0.86], [k * 0.6, 1.52, 0.76], 0.055, 0.03), 0.04, '#170d33', 'hair')),
      [[-1.06, 1.62, 0.3, 0.4, -0.5], [1.1, 1.55, 0.22, -0.35, 0.45], [0.72, 2.12, -0.3, 0.25, 0.1], [-0.62, 2.16, -0.35, -0.2, -0.2]].map(([x, y, z, r, q]) => { const rig = swayAt([x * 0.85, y - 0.35, z], 0.9), o = (dx, dy, dz) => { const c = cos(r), s = sin(r); return [x + dx * c - dy * s, y + dx * s + dy * c, z + dz]; }, t = { r: [-0.2, q * 0.3, r], rig }; return [
        hard(box(0.5, 0.66, 0.025, 0.01), '#f9f4e8', [x, y, z], 'paper', t), hard(box(0.13, 0.13, 0.03, 0.01), '#e0344a', o(-0.13, 0.2, 0.02), 'plain', t),
        [0.06, -0.04, -0.14, -0.23].map((d, i) => hard(box(0.34 - i * 0.04, 0.022, 0.03, 0.004), '#7c839c', o(0.01, d, 0.012 - d * 0.2), 'plain', t))]; }),
      wild ? [] : sculpt(join(0.1, ell([0.74, 1.72, 0.52], [0.1, 0.11, 0.1]), limb([0.74, 1.74, 0.52], [0.72, 1.98, 0.48], 0.07, 0.012)), 0.035, '#8fd4ff', 'glass'),
    ], { reach: 0.35 });
}
/** 여럿이 한꺼번에 나오는 적은 그물을 성기게 떠서 가볍게 한다 */
export const REAL_ENEMY = Object.fromEntries(Object.entries(ENEMIES).map(([k, f]) => [k, () => { fine.size = { boss: 1.42, giant: 1.5 }[k] || 1.75; try { return f(); } finally { fine.size = 1; } }]));

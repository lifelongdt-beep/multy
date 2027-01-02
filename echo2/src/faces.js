/* 귀여운 얼굴. 표정마다 눈·눈썹·입을 얼굴 위에 얇게 붙여 두고, 셰이더가 지금 표정에 맞는 것만 보여 준다.
 * 두 스킨이 같은 얼굴을 쓴다. 길이는 얼굴 반폭을 1로 본 값이고, y는 눈높이에서 잰다. */
import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { RIG } from './surface.js';
import { tag } from './sculpt.js';

/** 표정 번호 */
export const FACE = { smile: 0, happy: 1, brave: 2, wow: 3, worry: 4, ouch: 5, calm: 6, star: 7, wink: 8, cry: 9 };
/** 이 부품이 보이는 표정들 (비트) */
const when = (...names) => names.reduce((m, n) => m | (1 << FACE[n]), 0);
const ALL = when(...Object.keys(FACE)), INK = '#2b1a20', { sin, cos, PI, hypot, abs } = Math;
const col = new Color(), col2 = new Color();
const mix = (a, b, t) => '#' + col.set(a).lerp(col2.set(b), Math.max(0, Math.min(1, t))).getHexString();

/** 개체마다 셰이더로 보내는 숫자 하나: 몸짓 + 표정 + 눈 감은 정도(0~1) */
export const poseCode = (pose, face = 0, blink = 0) => pose + 8 * face + 128 * Math.round(blink * 8);
/** 몇 초에 한 번 눈을 깜빡인다. seed가 다르면 서로 다른 때에 */
export function blinkOf(now, seed = 0) {
  const beat = 2900 + (seed * 677) % 1700, t = (now + seed * 1931) % beat, one = (s) => Math.max(0, 1 - abs(t - s) / 85);
  return Math.max(one(100), Math.floor((now + seed * 1931) / beat) % 3 === 0 ? one(330) : 0);   // 가끔은 두 번 연달아
}

/** at(x, y): 얼굴 표면의 앞뒤 자리. u: 얼굴 반폭, ey: 눈높이, neck: 목 관절 자리 */
export function face({ at, u, ey, neck, skin = '#ffd9b8', iris = '#7a4a2a', brow = '#3b2a24', lash = false, cheek = '#ff8f9c', wide = 0.41, low = 0, big = 1.16 }) {
  const out = [];
  /** 표면에 붙인 얇은 조각. verts: [x, y, 도드라짐, 색], tris: 번호 */
  const add = (verts, tris, m, surf, blink) => {
    const g = new BufferGeometry(), P = [], C = [];
    for (const [x, y, z, c] of verts) { const X = x * u, Y = ey + y * u; P.push(X, Y, at(X, Y) + z * u); col.set(c); C.push(col.r, col.g, col.b); }
    g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setAttribute('color', new Float32BufferAttribute(C, 3)); g.setIndex(tris); g.computeVertexNormals();
    const eye = blink === undefined ? [m, 0, 0] : [m, ey + blink * u, 1];
    out.push(tag(g.toNonIndexed(), surf, () => [RIG.head, 1, 0, neck, eye]));
  };
  /** 둥근 판. edge(a): 테두리 모양, color: 색 또는 (안쪽 0~1, x, y)=>색 */
  const disc = (cx, cy, edge, color, m, { lift = 0.014, bulge = 0.03, seg = 16, rings = 2, surf = 'plain', blink } = {}) => {
    const V = [], T = [], c = typeof color === 'function' ? color : () => color;
    V.push([cx, cy, lift + bulge, c(0, 0, 0)]);
    for (let r = 1; r <= rings; r++) for (let i = 0; i < seg; i++) { const k = r / rings, [x, y] = edge(i / seg * PI * 2); V.push([cx + x * k, cy + y * k, lift + bulge * (1 - k * k), c(k, x * k, y * k)]); }
    for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; T.push(0, 1 + i, 1 + j); for (let r = 1; r < rings; r++) { const a = 1 + (r - 1) * seg, b = a + seg; T.push(a + i, b + i, b + j, a + i, b + j, a + j); } }
    add(V, T, m, surf, blink);
  };
  const oval = (a, b) => (t) => [a * cos(t), b * sin(t)];
  /** 붓으로 그은 선 (끝으로 갈수록 가늘다) */
  const line = (f, w, color, m, { n = 9, lift = 0.018, bulge = 0.022, surf = 'plain', taper = 0.45, blink } = {}) => {
    const V = [], T = [], p = Array.from({ length: n }, (_, i) => f(i / (n - 1)));
    p.forEach(([x, y], i) => {
      const [ax, ay] = p[Math.max(0, i - 1)], [bx, by] = p[Math.min(n - 1, i + 1)], l = hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l, ny = (bx - ax) / l, t = i / (n - 1), h = w / 2 * (1 - taper + taper * Math.sqrt(sin(Math.max(0.04, Math.min(0.96, t)) * PI)));
      V.push([x + nx * h, y + ny * h, lift, color], [x, y, lift + bulge, color], [x - nx * h, y - ny * h, lift, color]);
    });
    for (let i = 0; i < n - 1; i++) { const a = i * 3, b = a + 3; T.push(a, a + 1, b + 1, a, b + 1, b, a + 1, a + 2, b + 2, a + 1, b + 2, b + 1); }
    add(V, T, m, surf, blink);
  };

  for (const k of [1, -1]) {
    const X = k * wide, bright = mix(iris, '#ffd08a', 0.62);
    /** 뜬 눈: 위는 짙고 아래로 갈수록 밝은 큰 눈동자와 반짝임 두 개 */
    const open = (m, s = 1, pupil = 1, y = 0) => {
      s *= big; const a = 0.172 * s, b = 0.232 * s, o = { blink: y, surf: 'gaze' };
      disc(X, y, oval(a, b), (r, px, py) => (r > 0.9 ? INK : mix(iris, INK, 0.25 + 0.75 * (py / b + 0.35))), m, { ...o, seg: 18, rings: 3 });
      disc(X, y - b * 0.4, oval(a * 0.68, b * 0.42), (r) => mix(bright, iris, r * r * 0.85), m, { ...o, lift: 0.036, bulge: 0.012, seg: 14, rings: 1 });
      disc(X, y + b * 0.02, oval(a * 0.46 * pupil, b * 0.48 * pupil), '#170c12', m, { ...o, lift: 0.046, bulge: 0.008, seg: 12, rings: 1 });
      disc(X - a * 0.3, y + b * 0.4, oval(a * 0.38, b * 0.32), '#ffffff', m, { blink: y, surf: 'glint', lift: 0.056, bulge: 0.01, seg: 12, rings: 1 });
      disc(X + a * 0.36, y - b * 0.36, oval(a * 0.17, b * 0.13), '#ffffff', m, { blink: y, surf: 'glint', lift: 0.056, bulge: 0.008, seg: 8, rings: 1 });
      const t0 = k > 0 ? PI * 0.9 : PI * 0.1, t1 = k > 0 ? 0.08 * PI : PI * 0.92;   // 안쪽 → 바깥쪽
      line((t) => { const w = t0 + (t1 - t0) * t, flick = lash ? Math.max(0, t - 0.72) * 0.24 : 0; return [X + a * 1.06 * cos(w) + k * flick, y + b * 1.05 * sin(w) + flick * 0.7]; }, lash ? 0.074 : 0.06, INK, m, { blink: y, lift: 0.03, taper: 0.7 });
    };
    open(when('smile', 'brave', 'worry', 'cry', ...(k < 0 ? ['wink'] : [])));
    open(when('wow'), 1.14, 0.72, 0.02);
    disc(X + 0.03, -0.155, oval(0.085, 0.045), '#cfefff', when('cry'), { surf: 'glint', lift: 0.05, bulge: 0.02, seg: 10, rings: 1 });   // 그렁그렁한 눈물
    disc(X + k * 0.07, -0.37, (t) => [0.05 * cos(t) * (1 - 0.55 * Math.max(0, sin(t))), 0.085 * sin(t)], '#8fd6ff', when('cry'), { surf: 'glint', lift: 0.03, bulge: 0.05, seg: 12, rings: 2 });
    // 감은 눈들: 활짝 웃음 ^ ^, 평온 ‿ ‿, 아야 > <
    line((t) => { const x = t * 2 - 1; return [X + x * 0.165, -0.07 + 0.17 * (1 - x * x)]; }, 0.1, INK, when('happy', ...(k > 0 ? ['wink'] : [])), { n: 11 });
    line((t) => { const x = t * 2 - 1; return [X + x * 0.155, 0.03 - 0.1 * (1 - x * x)]; }, 0.084, INK, when('calm'), { n: 11 });
    if (lash) for (const d of [0.35, 0.85]) line((t) => [X + k * (d * 0.155 + t * 0.035), 0.03 - 0.1 * (1 - d * d) - t * 0.05], 0.03, INK, when('calm'), { n: 2 });
    for (const s of [1, -1]) line((t) => [X + k * (-0.12 + t * 0.25), s * t * 0.125 - 0.01], 0.092, INK, when('ouch'), { n: 5, taper: 0.3 });
    const star = (r) => (t) => { const q = r * (0.72 + 0.28 * cos(5 * (t - PI / 2))); return [q * cos(t), q * sin(t)]; };
    disc(X, 0, star(0.235), '#8a4a12', when('star'), { seg: 20, rings: 1 }); disc(X, 0, star(0.19), (r) => mix('#fff3a8', '#ffb91f', r * r), when('star'), { lift: 0.034, seg: 20, rings: 2, surf: 'eye' });
    disc(X - 0.05, 0.06, oval(0.034, 0.042), '#ffffff', when('star'), { lift: 0.07, bulge: 0.01, seg: 8, rings: 1, surf: 'glint' });
    // 눈썹
    const eyebrow = (inner, outer, arch, w, m) => line((t) => [X + k * (-0.14 + 0.28 * t), inner + (outer - inner) * t + arch * (1 - (t * 2 - 1) ** 2)], w, brow, m, { n: 7, surf: 'hair' });
    eyebrow(0.3, 0.29, 0.045, 0.062, when('smile', 'happy', 'calm', 'star', 'wink')); eyebrow(0.22, 0.34, 0.02, 0.084, when('brave')); eyebrow(0.38, 0.27, 0.01, 0.068, when('worry', 'cry')); eyebrow(0.36, 0.35, 0.06, 0.062, when('wow')); eyebrow(0.28, 0.2, 0.01, 0.068, when('ouch'));
    // 볼: 가장자리로 갈수록 살빛에 스민다. 기분이 좋으면 더 발그레하다
    const blush = (a, b, t, m) => disc(k * 0.68, -0.235 + low * 0.4, oval(a, b), (r) => mix(mix(skin, cheek, t), skin, r ** 2), m, { lift: 0.008, bulge: 0.012, seg: 14, rings: 2, surf: 'skin' });
    const glad = when('happy', 'star', 'wink', 'cry', 'ouch'); blush(0.15, 0.1, 0.62, ALL & ~glad); blush(0.18, 0.125, 0.95, glad);
  }

  // 입
  const Y = -0.37 + low, LIP = '#8a3038', IN = '#7d2230', TONGUE = '#ff8d92';
  line((t) => { const x = t * 2 - 1; return [x * 0.14, Y + 0.025 - 0.085 * (1 - x * x)]; }, 0.074, LIP, when('smile', 'calm'), { surf: 'lips' });
  line((t) => { const x = t * 2 - 1; return [0.02 + x * 0.14, Y - 0.005 - 0.06 * (1 - x * x) + 0.045 * x]; }, 0.078, LIP, when('brave'), { surf: 'lips' });
  const grin = (w, h) => (t) => { const s = sin(t); return [w * cos(t) * (s > 0 ? 1 : 0.5 + 0.5 * Math.sqrt(1 - s * s) + 0.12), s > 0 ? h * 0.16 * s : h * s]; };   // 위는 평평하고 아래는 둥근 입
  disc(0, Y + 0.03, grin(0.205, 0.235), (r) => (r > 0.9 ? LIP : IN), when('happy', 'star', 'wink'), { surf: 'lips', seg: 20 }); disc(0, Y - 0.115, oval(0.104, 0.066), TONGUE, when('happy', 'star', 'wink'), { surf: 'lips', lift: 0.034, bulge: 0.02, seg: 12, rings: 1 });
  disc(0, Y - 0.03, oval(0.09, 0.12), (r) => (r > 0.9 ? LIP : IN), when('wow'), { surf: 'lips' }); disc(0, Y - 0.09, oval(0.054, 0.042), TONGUE, when('wow'), { surf: 'lips', lift: 0.034, seg: 10, rings: 1 });
  line((t) => { const x = t * 2 - 1; return [x * 0.14, Y - 0.005 + 0.028 * sin(x * PI * 1.5 + PI / 2)]; }, 0.072, LIP, when('worry'), { surf: 'lips', n: 13 });
  line((t) => { const x = t * 2 - 1; return [x * 0.16, Y - 0.01 + 0.036 * sin(x * PI * 2)]; }, 0.076, LIP, when('ouch'), { surf: 'lips', n: 15 });
  disc(0, Y - 0.045, (t) => { const [x, y] = grin(0.15, 0.16)(-t); return [x, -y]; }, (r) => (r > 0.9 ? LIP : IN), when('cry'), { surf: 'lips', seg: 20 }); disc(0, Y - 0.035, oval(0.075, 0.036), TONGUE, when('cry'), { surf: 'lips', lift: 0.034, seg: 10, rings: 1 });
  // 걱정할 때 이마의 땀방울
  disc(0.72, 0.16, (t) => [0.05 * cos(t) * (1 - 0.55 * Math.max(0, sin(t))), 0.085 * sin(t)], '#a5dfff', when('worry', 'wow'), { surf: 'glint', lift: 0.03, bulge: 0.05, seg: 12 });
  return out;
}

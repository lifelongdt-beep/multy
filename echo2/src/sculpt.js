/* 점토처럼 붙이고 깎아 만드는 조각 도구.
 * 덩어리를 "표면까지의 거리" 함수로 적고, 그 표면을 그물로 떠서 3D 모형으로 만든다. 구석 음영도 미리 계산해 점마다 넣는다. */
import { BufferAttribute, BufferGeometry, Color } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RIG, SURF } from './surface.js';

const { sqrt, min, max, abs, sin, cos, PI } = Math;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const around = (c, r) => ({ lo: c.map((v, i) => v - r[i]), hi: c.map((v, i) => v + r[i]) });

/** 회전(라디안 x→y→z)의 반대 방향으로 점을 돌리는 함수 */
function turn(rot) {
  const [a = 0, b = 0, c = 0] = rot || [];
  if (!a && !b && !c) return null;
  const ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b), cc = cos(c), sc = sin(c);
  return (x, y, z, o) => { const x1 = x * cc + y * sc, y1 = -x * sc + y * cc, x2 = x1 * cb - z * sb, z2 = x1 * sb + z * cb; o[0] = x2; o[1] = y1 * ca + z2 * sa; o[2] = -y1 * sa + z2 * ca; };
}
const o3 = [0, 0, 0];
/** 타원 공 */
export function ell(c, r, rot) {
  const [cx, cy, cz] = c, [a, b, d] = r, t = turn(rot), R = max(a, b, d);
  return { ...around(c, rot ? [R, R, R] : r), d(x, y, z) {
    x -= cx; y -= cy; z -= cz; if (t) { t(x, y, z, o3); [x, y, z] = o3; }
    const k0 = sqrt((x / a) ** 2 + (y / b) ** 2 + (z / d) ** 2), k1 = sqrt((x / (a * a)) ** 2 + (y / (b * b)) ** 2 + (z / (d * d)) ** 2);
    return k1 < 1e-6 ? -min(a, b, d) : k0 * (k0 - 1) / k1;
  } };
}
/** 두 점을 잇는 막대 (양 끝 굵기 다름) */
export function limb(a, b, r1, r2 = r1) {
  const [ax, ay, az] = a, bx = b[0] - ax, by = b[1] - ay, bz = b[2] - az, bb = bx * bx + by * by + bz * bz, R = max(r1, r2);
  return { lo: a.map((v, i) => min(v, b[i]) - R), hi: a.map((v, i) => max(v, b[i]) + R), d(x, y, z) {
    x -= ax; y -= ay; z -= az; const h = clamp((x * bx + y * by + z * bz) / bb, 0, 1); x -= bx * h; y -= by * h; z -= bz * h;
    return sqrt(x * x + y * y + z * z) - r1 - (r2 - r1) * h;
  } };
}
/** 모서리가 둥근 상자 (반쪽 크기) */
export function slab(c, half, r, rot) {
  const [cx, cy, cz] = c, [a, b, d] = half.map((v) => v - r), t = turn(rot), R = sqrt(half[0] ** 2 + half[1] ** 2 + half[2] ** 2);
  return { ...around(c, rot ? [R, R, R] : half), d(x, y, z) {
    x -= cx; y -= cy; z -= cz; if (t) { t(x, y, z, o3); [x, y, z] = o3; }
    const qx = abs(x) - a, qy = abs(y) - b, qz = abs(z) - d, ux = max(qx, 0), uy = max(qy, 0), uz = max(qz, 0);
    return sqrt(ux * ux + uy * uy + uz * uz) + min(max(qx, qy, qz), 0) - r;
  } };
}
/** 가락지 (기본은 바닥에 눕힌 모양) */
export function hoop(c, R, r, rot, squash = 1) {
  const [cx, cy, cz] = c, t = turn(rot), B = R * max(1, squash) + r;
  return { ...around(c, [B, rot ? B : r, B]), d(x, y, z) { x -= cx; y -= cy; z -= cz; if (t) { t(x, y, z, o3); [x, y, z] = o3; } const q = sqrt(x * x + (z / squash) ** 2) - R; return sqrt(q * q + y * y) - r; } };
}
/** 부드럽게 붙이기 (k: 이음매 넓이) */
export function join(k, ...list) {
  const a = list.flat(Infinity);
  return { lo: [0, 1, 2].map((i) => min(...a.map((p) => p.lo[i]))), hi: [0, 1, 2].map((i) => max(...a.map((p) => p.hi[i]))), d(x, y, z) {
    let v = a[0].d(x, y, z);
    for (let i = 1; i < a.length; i++) { const w = a[i].d(x, y, z), h = k > 0 ? max(k - abs(v - w), 0) / k : 0; v = min(v, w) - h * h * k * 0.25; }
    return v;
  } };
}
/** 깎아 내기 */
export const carve = (k, a, b) => ({ lo: a.lo, hi: a.hi, d(x, y, z) { const v = a.d(x, y, z), w = -b.d(x, y, z), h = k > 0 ? max(k - abs(v - w), 0) / k : 0; return max(v, w) + h * h * k * 0.25; } });
/** 바닥(y) 아래를 잘라 평평하게 */
export const floorAt = (a, y0, k = 0.03) => carve(k, a, { lo: [0, 0, 0], hi: [0, 0, 0], d: (x, y) => y - y0 });
/** 표면을 올록볼록하게 (f는 대략 -1~1) */
export const ripple = (a, amt, f) => ({ lo: a.lo.map((v) => v - amt), hi: a.hi.map((v) => v + amt), d: (x, y, z) => a.d(x, y, z) - amt * f(x, y, z) });
export const both = (f) => [f(1), f(-1)];

/** 3D 잡음 (-1~1) */
const h3 = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1; };
export function lump(x, y, z) {
  const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), u = x - a, v = y - b, w = z - c, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v), sw = w * w * (3 - 2 * w), m = (p, q, t) => p + (q - p) * t;
  return m(m(m(h3(a, b, c), h3(a + 1, b, c), su), m(h3(a, b + 1, c), h3(a + 1, b + 1, c), su), sv), m(m(h3(a, b, c + 1), h3(a + 1, b, c + 1), su), m(h3(a, b + 1, c + 1), h3(a + 1, b + 1, c + 1), su), sv), sw);
}

/** 표면을 그물로 뜬다. h: 그물 한 칸 크기 */
function net(shape, h) {
  const lo = shape.lo.map((v) => v - h * 1.5), n = shape.hi.map((v, i) => Math.ceil((v + h * 1.5 - lo[i]) / h) + 1), [nx, ny, nz] = n, d = shape.d, g = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k);
  const B = 4, half = (B - 1) * h / 2, far = half * 1.74 * 1.6 + h;
  for (let k0 = 0; k0 < nz; k0 += B) for (let j0 = 0; j0 < ny; j0 += B) for (let i0 = 0; i0 < nx; i0 += B) {
    const c = d(lo[0] + i0 * h + half, lo[1] + j0 * h + half, lo[2] + k0 * h + half), skip = abs(c) > far;   // 표면에서 먼 칸은 건너뛴다
    for (let k = k0; k < min(nz, k0 + B); k++) for (let j = j0; j < min(ny, j0 + B); j++) for (let i = i0; i < min(nx, i0 + B); i++) g[at(i, j, k)] = skip ? c : d(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  }
  const id = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let neg = 0; for (let c = 0; c < 8; c++) { v[c] = g[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (v[c] < 0) neg++; }
    if (neg === 0 || neg === 8) continue;
    let x = 0, y = 0, z = 0, m = 0;
    for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; m++; }
    id[at(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + x / m) * h, lo[1] + (j + y / m) * h, lo[2] + (k + z / m) * h);
  }
  const quad = (a, b, c, e, flip) => { if (a < 0 || b < 0 || c < 0 || e < 0) return; if (flip) idx.push(a, c, b, a, e, c); else idx.push(a, b, c, a, c, e); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = g[at(i, j, k)] < 0;
    if (s !== g[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== g[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (s !== g[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  }
  return { pos, idx };
}

const col = new Color();
const NO_RIG = () => null;
/** 그물 눈 크기 배율 (클수록 가볍다) */
export const fine = { size: 1 };
/** 조각 한 덩이. color: 색 또는 (x,y,z,n)=>색, surf: 재질 이름, rig: (x,y,z)=>[관절, 윗비율, 아랫비율, 윗자리, 아랫자리] */
export function sculpt(shape, h, color, surf, rig = NO_RIG) {
  h *= fine.size;
  const { pos, idx } = net(shape, h), count = pos.length / 3, P = new Float32Array(pos), nor = new Float32Array(count * 3), C = new Float32Array(count * 3), e = h * 0.4, d = shape.d, cache = new Map();
  for (let i = 0; i < count; i++) {
    let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], a, b, c;
    for (let it = 0; it < 3; it++) {
      a = d(x + e, y, z) - d(x - e, y, z); b = d(x, y + e, z) - d(x, y - e, z); c = d(x, y, z + e) - d(x, y, z - e); const l = sqrt(a * a + b * b + c * c) || 1; a /= l; b /= l; c /= l;
      if (it < 2) { const s = clamp(d(x, y, z), -h * 0.5, h * 0.5) * 0.9; x -= a * s; y -= b * s; z -= c * s; }
    }
    P.set([x, y, z], i * 3); nor.set([a, b, c], i * 3);
    const k = typeof color === 'function' ? color(x, y, z, [a, b, c]) : color; let q = cache.get(k); if (!q) { col.set(k); cache.set(k, q = [col.r, col.g, col.b]); } C.set(q, i * 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3)); g.setAttribute('color', new BufferAttribute(C, 3)); g.setIndex(idx);
  tag(g, surf, rig); g.userData.solid = shape;
  return g;
}

/** 재질·관절 값을 점마다 적는다 */
export function tag(g, surf = 'plain', rig = NO_RIG) {
  const p = g.getAttribute('position'), n = p.count, k = SURF[surf]; if (!k) throw new Error('재질 이름 ' + surf);
  const A = new Float32Array(n * 4), T = new Float32Array(n * 4), R = new Float32Array(n * 4), U = new Float32Array(n * 3), L = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    A.set(k.surf, i * 4); T.set(k.tex, i * 4); R[i * 4 + 3] = 1;
    const r = rig(p.getX(i), p.getY(i), p.getZ(i)); if (r) { R[i * 4] = r[0]; R[i * 4 + 1] = r[1]; R[i * 4 + 2] = r[2] || 0; if (r[3]) U.set(r[3], i * 3); if (r[4]) L.set(r[4], i * 3); }
  }
  g.setAttribute('aSurf', new BufferAttribute(A, 4)); g.setAttribute('aTex', new BufferAttribute(T, 4)); g.setAttribute('aRig', new BufferAttribute(R, 4)); g.setAttribute('aPivA', new BufferAttribute(U, 3)); g.setAttribute('aPivB', new BufferAttribute(L, 3));
  return g;
}

/** 조각들을 하나로 합치고, 서로 가려 어두워지는 구석 음영을 계산한다. reach: 음영이 퍼지는 거리 */
export function assemble(parts, { reach = 0.3, ground = true } = {}) {
  const list = parts.flat(Infinity), solids = list.map((g) => g.userData.solid).filter(Boolean), steps = [0.12, 0.3, 0.6, 1].map((v) => v * reach);
  const dist = (x, y, z) => { let v = ground ? y : 9; for (const s of solids) { const l = s.lo, u = s.hi; if (x < l[0] - reach || x > u[0] + reach || y < l[1] - reach || y > u[1] + reach || z < l[2] - reach || z > u[2] + reach) continue; const w = s.d(x, y, z); if (w < v) v = w; } return v; };
  for (const g of list) {
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), r = g.getAttribute('aRig');
    for (let i = 0; i < p.count; i++) {
      let o = 0, w = 0.5;
      for (const s of steps) { o += w * max(0, s - dist(p.getX(i) + n.getX(i) * s, p.getY(i) + n.getY(i) * s, p.getZ(i) + n.getZ(i) * s)) / s; w *= 0.72; }
      r.setW(i, clamp(1 - o * 0.8, r.getX(i) === RIG.armL || r.getX(i) === RIG.armR ? 0.6 : 0.2, 1));   // 팔은 움직이므로 겨드랑이 음영을 옅게
    }
    if (!g.index) g.setIndex([...Array(p.count).keys()]);
    g.deleteAttribute('uv'); g.userData = {};
  }
  const out = mergeGeometries(list); if (!out) throw new Error('조각을 합치지 못함');
  return out;
}
/** 귀여운 비율: 목(neck) 위의 머리는 k배로 키우고, 몸은 wide·tall배로 통통하고 짧게. drop: 머리를 어깨에 내려 앉히는 정도 */
export function chibi(g, neck, { k, wide, tall, drop }) {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), r = g.getAttribute('aRig'), A = g.getAttribute('aPivA'), B = g.getAttribute('aPivB'), base = neck * tall - drop, up = (y) => base + (y - neck) * k;
  for (let i = 0; i < p.count; i++) {
    if (r.getX(i) === RIG.head) { p.setXYZ(i, p.getX(i) * k, up(p.getY(i)), p.getZ(i) * k); A.setXYZ(i, A.getX(i) * k, up(A.getY(i)), A.getZ(i) * k); if (B.getX(i) > 0) B.setY(i, up(B.getY(i))); continue; }
    for (const a of [p, A, B]) a.setXYZ(i, a.getX(i) * wide, a.getY(i) * tall, a.getZ(i) * wide);
    const x = n.getX(i) / wide, y = n.getY(i) / tall, z = n.getZ(i) / wide, l = sqrt(x * x + y * y + z * z) || 1; n.setXYZ(i, x / l, y / l, z / l);
  }
  return g;
}
/** 털이 나는 면만 골라낸 모형 (없으면 null) */
export function furry(g) {
  const s = g.getAttribute('aSurf'), x = g.index.array, out = [];
  for (let i = 0; i < x.length; i += 3) if (s.getZ(x[i]) > 0.65 && s.getZ(x[i + 1]) > 0.65 && s.getZ(x[i + 2]) > 0.65) out.push(x[i], x[i + 1], x[i + 2]);
  if (!out.length) return null;
  const f = new BufferGeometry(); for (const k in g.attributes) f.setAttribute(k, g.attributes[k]); f.setIndex(out); return f;
}

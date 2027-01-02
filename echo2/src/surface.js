/* 재질과 관절. 모든 캐릭터·교실이 같은 셰이더를 쓰고, 점마다 적어 둔 값으로 천·피부·나무·금속을 구분한다.
 *  aSurf = 거칠기, 금속, 보풀, 살결 투과   aTex = 결 번호, 결 크기, 결 깊이, 색 얼룩
 *  aRig  = 관절 번호, 윗관절 비율, 아랫관절 비율, 구석 음영   aPivA/aPivB = 윗관절/아랫관절 자리
 *          (머리 관절은 aPivB = 보이는 표정들, 눈높이, 깜빡임 여부: faces.js)
 *  aWalk(개체마다) = 걸음 위상, 걸음 크기, 몸짓+표정+눈 감은 정도(faces.js의 poseCode), 몸짓 세기 */
import { BackSide, Color, DataArrayTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshBasicMaterial, MeshDepthMaterial, MeshStandardMaterial, RepeatWrapping, RGBAFormat, ShaderChunk, UnsignedByteType, Vector3 } from 'three';

import { FLY, RUN, STEADY } from './motion.js';

/* ---------- 결(무늬) 만들기: 이어 붙여도 티가 안 나는 256×256 장 ---------- */
const N = 256;
const hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** 가로 px칸, 세로 py칸으로 반복되는 부드러운 잡음 */
export function noise(u, v, px, py, s) {
  const x = u * px, y = v * py, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), w = (a, b) => hash(((a % px) + px) % px, ((b % py) + py) % py, s);
  const a = w(xi, yi), b = w(xi + 1, yi), c = w(xi, yi + 1), d = w(xi + 1, yi + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
export const fbm = (u, v, px, py, s, o = 4) => { let t = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { t += a * noise(u, v, px << i, py << i, s + i); n += a; a /= 2; } return t / n; };
/** 가장 가까운 점까지의 거리 (세포 무늬) */
export function cell(u, v, p, s) {
  const x = u * p, y = v * p, xi = Math.floor(x), yi = Math.floor(y); let best = 9, id = 0;
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
    const cx = ((xi + i) % p + p) % p, cy = ((yi + j) % p + p) % p, dx = xi + i + hash(cx, cy, s) - x, dy = yi + j + hash(cx, cy, s + 1) - y, d = dx * dx + dy * dy;
    if (d < best) { best = d; id = hash(cx, cy, s + 2); }
  }
  return [Math.sqrt(best), id];
}
const tri = (x) => Math.abs((x - Math.floor(x)) * 2 - 1);
/** 결마다 [높이, 색 얼룩] (0~1) */
const LAYERS = {
  knit: (u, v) => { const c = u * 14, k = tri(c), y = v * 20 + k * 0.55, s = Math.sin((y - Math.floor(y)) * Math.PI); return [Math.pow(s, 0.7) * (0.45 + 0.55 * Math.sin(k * Math.PI)), 0.5 + 0.5 * fbm(u, v, 6, 6, 3)]; },
  denim: (u, v) => { const t = tri(u * 30 + v * 30), w = tri(v * 60); return [0.65 * t + 0.35 * w, 0.35 * t + 0.65 * fbm(u, v, 5, 7, 11)]; },
  strand: (u, v) => { const w = noise(u, v, 6, 2, 21) * 0.06, a = noise(u + w, v, 48, 3, 22), b = noise(u + w, v, 110, 5, 23); return [0.6 * a + 0.4 * b, 0.55 * a + 0.45 * noise(u + w, v, 20, 2, 24)]; },
  skin: (u, v) => { const [d] = cell(u, v, 34, 31); return [0.35 + 0.65 * Math.min(1, d * 1.5), fbm(u, v, 4, 4, 33)]; },
  wood: (u, v) => { const w = fbm(u, v, 3, 1, 41, 3), r = tri(u * 7 + w * 3.4), f = noise(u, v, 128, 4, 44); return [0.55 * r + 0.45 * f, 0.5 * r + 0.3 * f + 0.2 * w]; },
  paper: (u, v) => [fbm(u, v, 40, 40, 51, 3), fbm(u, v, 5, 5, 52)],
  leather: (u, v) => { const [d] = cell(u, v, 26, 61); return [Math.min(1, d * 1.6), fbm(u, v, 5, 5, 62)]; },
  metal: (u, v) => [0.6 * noise(u, v, 4, 128, 71) + 0.4 * fbm(u, v, 8, 8, 72), Math.pow(fbm(u, v, 6, 6, 73), 2)],
  cotton: (u, v) => [fbm(u, v, 7, 7, 81, 5), fbm(u, v, 4, 4, 82)],
  plaster: (u, v) => [fbm(u, v, 18, 18, 91, 4), fbm(u, v, 3, 3, 92)],
  wrinkle: (u, v) => { const w = fbm(u, v, 4, 4, 111), [d] = cell(u + w * 0.05, v, 16, 112); return [Math.pow(Math.min(1, d * 1.5), 0.6), w]; },
};
const LAYER_ID = Object.fromEntries(Object.keys(LAYERS).map((k, i) => [k, i]));
function detailTexture() {
  const list = Object.values(LAYERS), data = new Uint8Array(N * N * 4 * list.length), H = new Float32Array(N * N), one = (v) => Math.max(0, Math.min(1, v)) * 255;
  let i = 0;
  for (const f of list) {   // 높이, 색 얼룩, 가로·세로 기울기
    const base = i;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const [h, c] = f(x / N, y / N); H[y * N + x] = h; data[base + (y * N + x) * 4] = one(h); data[base + (y * N + x) * 4 + 1] = one(c); }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, i += 4) { const at = (a, b) => H[((b + N) % N) * N + ((a + N) % N)]; data[i + 2] = one(0.5 + (at(x + 1, y) - at(x - 1, y)) * 0.9); data[i + 3] = one(0.5 + (at(x, y + 1) - at(x, y - 1)) * 0.9); }
  }
  const t = new DataArrayTexture(data, N, N, list.length);
  t.format = RGBAFormat; t.type = UnsignedByteType; t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

/** 재질표: [거칠기, 금속, 보풀, 살결 투과,  결, 결 크기(1칸에 몇 번 반복), 결 깊이, 색 얼룩] */
const S = (r, m, f, s, layer = 'plaster', scale = 0.5, bump = 0, vary = 0, pic = 0) => ({ surf: [r, m, f, s], tex: [LAYER_ID[layer] + 16 * pic, scale, bump, vary] });   // pic: 바닥 그림 번호(art.js의 순서, 1부터)
export const SURF = {
  plain: S(0.55, 0, 0, 0), eye: S(0.06, 0, 0, 0), gaze: S(0.4, 0, 0, 0), glint: S(0.1, 0, 0, 0),
  skin: S(0.5, 0, 0.12, 0.75, 'skin', 1.3, 0.1, 0.16), lips: S(0.35, 0, 0, 0.5),
  hair: S(0.44, 0, 0.3, 0.25, 'strand', 0.7, 0.22, 0.16),
  knit: S(0.88, 0, 0.5, 0.05, 'knit', 0.95, 0.5, 0.14), cotton: S(0.88, 0, 0.4, 0.1, 'denim', 0.8, 0.35, 0.18), denim: S(0.82, 0, 0.3, 0, 'denim', 0.85, 0.3, 0.2),
  nylon: S(0.48, 0, 0.2, 0, 'denim', 1.6, 0.35, 0.15), leather: S(0.42, 0, 0.05, 0, 'leather', 1.1, 0.5, 0.25), rubber: S(0.6, 0, 0, 0, 'leather', 1.6, 0.25, 0.15),
  slime: S(0.12, 0, 0, 0.9, 'cotton', 0.4, 0.1, 0.18), wet: S(0.22, 0, 0, 0.7, 'wrinkle', 0.9, 0.8, 0.35), clay: S(0.42, 0, 0.1, 0.55, 'skin', 0.75, 0.25, 0.2),
  shell: S(0.16, 0, 0, 0.35), fluff: S(0.95, 0, 0.9, 0.8, 'cotton', 0.6, 0.35, 0.1), fur: S(0.85, 0, 0.7, 0.15, 'strand', 0.9, 0.7, 0.45),
  storm: S(0.5, 0, 0.35, 0.7, 'cotton', 0.5, 0.35, 0.3), bark: S(0.92, 0, 0, 0, 'wood', 0.55, 1.6, 0.8), wood: S(0.55, 0, 0, 0, 'wood', 0.3, 0.45, 0.5), floor: S(0.36, 0, 0, 0, 'wood', 0.17, 0.16, 0.5, 1),
  enamel: S(0.2, 0.05, 0, 0, 'metal', 0.4, 0.04, 0.12), brass: S(0.24, 1, 0, 0, 'metal', 0.6, 0.12, 0.4), steel: S(0.34, 0.9, 0, 0, 'metal', 0.6, 0.15, 0.4), painted: S(0.45, 0.15, 0, 0, 'metal', 0.25, 0.08, 0.3),
  paper: S(0.9, 0, 0.1, 0.35, 'paper', 0.8, 0.3, 0.16), card: S(0.6, 0, 0, 0.1, 'paper', 0.6, 0.15, 0.14), glass: S(0.05, 0, 0, 0.2), gem: S(0.08, 0, 0, 0.9), straw: S(0.9, 0, 0.5, 0.35, 'strand', 0.7, 0.9, 0.7),
  field: S(0.95, 0, 0, 0, 'plaster', 5 / 24, 0.3, 0.3, 4), tile: S(0.22, 0, 0, 0, 'cotton', 0.25, 0.05, 0.55, 2),
  wall: S(0.95, 0, 0, 0, 'plaster', 0.14, 0.35, 0.1), board: S(0.8, 0, 0, 0, 'cotton', 0.1, 0.15, 0.55), leaf: S(0.5, 0, 0.1, 0.7, 'wrinkle', 0.9, 0.5, 0.35), terracotta: S(0.85, 0, 0, 0, 'plaster', 0.5, 0.5, 0.35),
};
export const RIG = { none: 0, legL: 1, legR: 2, armL: 3, armR: 4, head: 5, sway: 6, flap: 7 };
export const POSE = { none: 0, cheer: 1, limp: 2, cower: 3, hold: 4, carry: 5 };

/** 햇살 방향 (해 쪽을 가리킴). 그림자와 창문 빛이 같은 방향을 쓴다 */
export const SUN = new Vector3(-13, 24, -5).normalize();
/** 창문 빛이 되풀이되는 길이(3D 칸) */
export const PANE = 9.6;

/** 바람과 구름이 함께 쓰는 얼룩 (이어 붙여도 티가 안 난다): r = 구름, g = 바람 물결 */
function weather(n = 128) {
  const d = new Uint8Array(n * n * 4); for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) { d[i] = 255 * fbm(x / n, y / n, 3, 3, 301, 4); d[i + 1] = 255 * fbm(x / n, y / n, 5, 4, 311, 3); d[i + 3] = 255; }
  const t = new DataTexture(d, n, n, RGBAFormat); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

/** 모든 재질이 함께 쓰는 스위치. uDusk: 0 = 한낮, 1 = 노을 */
export const shared = {
  uDusk: { value: 0 }, uNoise: { value: weather() }, uArt: { value: new DataArrayTexture(new Uint8Array([128, 128, 128, 255]), 1, 1, 1) }, uArtOn: { value: 0 },
  uReal: { value: 0 }, uAo: { value: 1 }, uRimOn: { value: 1 }, uTime: { value: 0 }, uSunlight: { value: 1 }, uDetail: { value: null }, uSunDir: { value: SUN }, uRoll: { value: 0 }, uYard: { value: 1e4 }, uLine: { value: 1 }, uFront: { value: -1e3 },
};
let detail = null;
export function useRealTextures() { detail ||= detailTexture(); shared.uDetail.value = detail; }

/* ---------- 관절 (점 셰이더) ---------- */
const RIG_GLSL = `
  attribute vec4 aRig; attribute vec3 aPivA; attribute vec3 aPivB; attribute vec4 aWalk;
  vec3 rx(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); }
  vec3 ry(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s); }
  vec3 rz(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z); }
  uniform float uTime;
  /* motion.js의 legAngle과 같은 식 */
  float legAngle(float f, float A) {
    float d = 0.5 / (1.0 + ${FLY.toFixed(3)} * smoothstep(${RUN[0].toFixed(3)}, ${RUN[1].toFixed(3)}, A)), u = fract(f / 6.2831853 - 0.25);
    return asin(clamp(sin(A) * (u < d ? 1.0 - 2.0 * u / d : -cos((u - d) / (1.0 - d) * 3.14159265)), -1.0, 1.0));
  }
  /* motion.js의 headLift와 같은 식 (다리 길이 0.66): 걸을 때 머리는 흔들리지 않는다 */
  float headLift(float f, float A) {
    float d = 0.5 / (1.0 + ${FLY.toFixed(3)} * smoothstep(${RUN[0].toFixed(3)}, ${RUN[1].toFixed(3)}, A)), u = mod(fract(f / 6.2831853 - 0.25), 0.5), s = sin(A) * (1.0 - 2.0 * u / d);
    return 0.66 * ${STEADY.toFixed(3)} * (0.6 * (cos(A) - 1.0) - ((u < d ? sqrt(max(0.0, 1.0 - s * s)) : cos(A)) - 1.0));
  }
  /* 걸음: 다리는 앞으로 나갈 때만 무릎을 굽히고, 팔은 반대쪽 다리와 함께 흔들린다 */
  void pose(inout vec3 p, inout vec3 n) {
    int code = int(aWalk.z + 0.5), face = (code >> 3) & 15; float id = aRig.x, ph = aWalk.x, A = aWalk.y, kind = float(code & 7), k = aWalk.w, shut = float(code >> 7) * 0.125;
    bool limp = kind > 1.5 && kind < 2.5;
    if (id > 0.5 && id < 2.5) {
      bool right = id > 1.5;
      float f = ph + (right ? 3.14159265 : 0.0), th = legAngle(f, A) + A * 0.06, kn = A * (0.22 + 1.55 * pow(max(0.0, cos(f)), 1.4));
      if (limp && right) { th *= 0.55; kn = 0.12; }
      if (kind > 2.5 && kind < 3.5) { th += 0.5 * k; kn += 1.0 * k; }
      p = aPivB + rx(p - aPivB, kn * aRig.z); n = rx(n, kn * aRig.z);
      p = aPivA + rx(p - aPivA, -th * aRig.y); n = rx(n, -th * aRig.y);
    } else if (id > 2.5 && id < 4.5) {
      bool right = id > 3.5; float side = right ? -1.0 : 1.0;
      float f = ph + (right ? 0.0 : 3.14159265), th = A * 0.8 * sin(f), el = 0.18 + A * (0.75 + 0.3 * sin(f)), out_ = 0.03 * sin(uTime * 1.7);
      if (kind > 0.5 && kind < 1.5) { th = mix(th, 0.3, k); el = mix(el, 0.1, k); out_ = mix(out_, 2.05 + 0.28 * sin(uTime * 11.0), k); }
      else if (kind > 2.5 && kind < 3.5) { th = mix(th, 1.15, k); el = mix(el, 1.95, k); out_ -= 0.25 * k; }
      else if (kind > 3.5 && kind < 4.5) { th = mix(th, 0.45, k); el = mix(el, 1.25, k); }
      else if (kind > 4.5) { th = mix(th, 0.95, k); el = mix(el, 0.75, k); }
      if (limp && right) { th *= 0.6; el = 0.2; }
      p = aPivB + rx(p - aPivB, -el * aRig.z); n = rx(n, -el * aRig.z);
      p = aPivA + rx(p - aPivA, -th * aRig.y); n = rx(n, -th * aRig.y);
      p = aPivA + rz(p - aPivA, side * out_ * aRig.y); n = rz(n, side * out_ * aRig.y);
      float tw = -0.16 * A * sin(ph); p = ry(p, tw); n = ry(n, tw);
    } else if (id > 4.5 && id < 5.5) {
      if (aPivB.x > 0.5) {   // 얼굴: 지금 표정이 아닌 조각은 머리 속 한 점으로 접어 숨긴다
        if (((int(aPivB.x + 0.5) >> face) & 1) == 0) { p = aPivA; p.y += headLift(ph, A); return; }
        p.y = mix(p.y, aPivB.y, 0.86 * shut * aPivB.z);
      }
      float still = max(0.0, 1.0 - 6.0 * A), nod = 0.03 * sin(uTime * 1.3 + ph) * still, turn = 0.12 * sin(uTime * 0.7 + ph) * still;   // 두리번거림은 서 있을 때만
      if (kind > 2.5 && kind < 3.5) nod += 0.45 * k;
      p = aPivA + ry(rx(p - aPivA, nod * aRig.y), turn * aRig.y); n = ry(rx(n, nod * aRig.y), turn * aRig.y);
      p.y += headLift(ph, A) + aRig.z * 0.012 * A * sin(2.0 * ph - 0.9);
    } else if (id > 6.5) {   // 날개: 몸통 쪽을 축으로 퍼덕인다
      float a = sign(aPivA.x) * (0.1 + 0.42 * sin(uTime * 13.0 + ph)) * aRig.y;
      p = aPivA + rz(p - aPivA, a); n = rz(n, a);
    } else if (id > 5.5) {
      float a = 0.16 * sin(uTime * 2.1 + ph + aPivA.x * 5.0);
      p = aPivA + rz(rx(p - aPivA, a * 0.7 * aRig.y), a * aRig.y); n = rz(rx(n, a * 0.7 * aRig.y), a * aRig.y);
    } else {
      float tw = -0.16 * A * sin(ph) * aRig.y; p = ry(p, tw); n = ry(n, tw);
      p.y += aRig.z * 0.05 * A * sin(2.0 * ph - 0.9);
    }
  }`;

/* 창문으로 들어온 햇빛 모양: 창마다 유리 4칸. 길(uRoll)과 함께 흐르고, 바깥(uYard부터)은 온통 햇빛이다.
 * 바깥에서는 구름 그림자가 길 위를 지나간다. k: 노을에 물드는 정도 (배경 1, 캐릭터는 제 색이 남도록 조금만) */
export const SUN_GLSL = `
  uniform float uSunlight; uniform vec3 uSunDir; uniform float uRoll; uniform float uYard; uniform float uDusk; uniform float uTime; uniform sampler2D uNoise;
  float pane(float v, float half_, float soft) { return smoothstep(half_ + soft, half_ - soft, abs(v)); }
  float windowLight(vec3 w) {
    vec2 q = w.xz - uSunDir.xz / uSunDir.y * w.y;
    q -= vec2(-2.6, 1.5 - uRoll); q.y -= floor(q.y / ${PANE.toFixed(1)} + 0.5) * ${PANE.toFixed(1)};
    q = vec2(q.x * 0.949 - q.y * 0.315, q.x * 0.315 + q.y * 0.949);
    return pane(abs(q.x) - 2.15, 1.9, 0.16) * pane(abs(q.y) - 1.5, 1.3, 0.16);
  }
  float outdoors(vec3 w) { return smoothstep(uYard - 0.2, uYard + 0.2, w.z); }
  vec3 sunColor(vec3 w, float k) {
    float dusk = uDusk * k, cloud = smoothstep(0.5, 0.64, texture2D(uNoise, vec2(w.x, w.z + uRoll) / 60.0 + vec2(0.011, 0.007) * uTime).r);
    vec3 room = mix(vec3(0.5, 0.58, 0.8), mix(vec3(2.9, 1.95, 1.08), vec3(3.0, 1.6, 0.66), dusk), windowLight(w));
    float beam = smoothstep(0.36, 0.62, texture2D(uNoise, vec2(w.x * 0.38 - (w.z + uRoll) * 0.925, 0.0) / 15.0 + vec2(0.0, (w.x * 0.925 + w.z * 0.38) / 70.0)).g);   // 낮은 해가 나무 사이로 비껴 들어 생긴 긴 빛줄기
    vec3 field = mix(vec3(1.2, 1.11, 1.0), mix(vec3(0.62, 0.5, 0.56), vec3(2.45, 1.3, 0.5), beam), dusk) * mix(vec3(1.0), vec3(0.5, 0.5, 0.68), cloud * dusk);
    return mix(room, field, outdoors(w));
  }
  vec3 skyColor(vec3 w, float k) { return mix(vec3(1.0), vec3(0.92, 0.9, 1.06), uDusk * k * outdoors(w)); }`;   // 노을의 그늘은 보랏빛으로 서늘하다

export const BEGIN_LIGHT = ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n directLight.color *= sunAmount;');
if (!BEGIN_LIGHT.includes('sunAmount')) throw new Error('three.js 조명 코드가 바뀌어 햇살을 넣지 못했어요');

/** 조각·교실 공용 재질. rig: 관절 사용, ground: 들판 바닥 */
export function surfaceMaterial({ rim = 0.35, rimColor = '#fff2d9', rig = true, ground = false, ...opts } = {}) {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0, ...opts });
  const own = { uRim: { value: rim }, uRimColor: { value: new Color(rimColor) } };
  m.userData.own = own;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared, own);
    sh.vertexShader = `${rig ? RIG_GLSL : 'attribute vec4 aRig;'}
      attribute vec4 aSurf; attribute vec4 aTex;
      varying vec3 vRest; varying vec3 vRestN; varying vec3 vWorld; varying vec4 vSurf; varying vec4 vTex; varying float vOcc;\n` + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        vec3 posed = position; vRest = position; vRestN = normal; vSurf = aSurf; vTex = aTex; vOcc = aRig.w;
        ${rig ? 'pose(posed, objectNormal);' : ''}`)
      .replace('#include <begin_vertex>', 'vec3 transformed = posed;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        vWorld = (modelMatrix * wp).xyz;`);
    sh.fragmentShader = `precision highp sampler2DArray;
      uniform float uRim; uniform vec3 uRimColor; uniform float uReal; uniform float uAo; uniform float uRimOn; uniform sampler2DArray uDetail; uniform sampler2DArray uArt; uniform float uArtOn;
      varying vec3 vRest; varying vec3 vRestN; varying vec3 vWorld; varying vec4 vSurf; varying vec4 vTex; varying float vOcc;
      const vec3 LUM = vec3(0.2126, 0.7152, 0.0722);
      ${SUN_GLSL}
      /* 세 방향에서 결을 입힌다. slope에는 표면의 기울기를 담는다 */
      vec2 grain(vec3 p, vec3 w, float layer, out vec3 slope) {
        vec4 a = texture(uDetail, vec3(p.zy, layer)), b = texture(uDetail, vec3(p.xz, layer)), c = texture(uDetail, vec3(p.xy, layer));
        a.ba -= 0.5; b.ba -= 0.5; c.ba -= 0.5;
        slope = vec3(0.0, a.a, a.b) * w.x + vec3(b.b, 0.0, b.a) * w.y + vec3(c.b, c.a, 0.0) * w.z;
        return a.rg * w.x + b.rg * w.y + c.rg * w.z;
      }\n` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float occ = mix(1.0, vOcc, uAo);   // 창가 햇살: 드는 곳은 따뜻하고 밝게, 그 밖은 살짝 서늘하게. 캐릭터는 제 색이 남도록 약하게
        vec3 sunAmount = mix(vec3(1.0), sunColor(vWorld, ${rig ? '0.45' : '1.0'}), uSunlight * ${rig ? '0.4' : '1.0'});
        float relief = 0.0, code = floor(vTex.x + 0.5), pic = floor(code / 16.0); vec2 det = vec2(0.5); vec3 triW = vec3(0.0), slope = vec3(0.0), slope2;
        if (uReal > 0.5) {
          triW = pow(abs(normalize(vRestN)), vec3(4.0)); triW /= triW.x + triW.y + triW.z;
          det = grain(vRest * vTex.y, triW, code - pic * 16.0, slope);
          if (uArtOn < 0.5 || pic < 0.5) diffuseColor.rgb *= 1.0 + (det.g - 0.5) * 1.5 * vTex.w + (det.r - 0.5) * 0.9 * vTex.z * min(vTex.w * 2.0, 0.6);
        }
        ${ground ? `{   // 들판: 흙 그림과 풀 그림을 길 모양(바탕 색)에 맞춰 섞는다. 되풀이되는 티가 나지 않게 돌려 놓은 그림과 번갈아 쓴다
          vec2 q = vRest.xz / 12.0, q2 = q.yx + vec2(0.37, 0.61); float swap = smoothstep(-0.25, 0.25, sin(vRest.z * 0.2618 + vRest.x * 0.37) + 0.6 * sin(vRest.z * 0.5236 - vRest.x * 0.63 + 1.7));
          vec3 mud = mix(texture(uArt, vec3(q, 2.0)).rgb, texture(uArt, vec3(q2, 2.0)).rgb, swap), lawn = mix(texture(uArt, vec3(q, 3.0)).rgb, texture(uArt, vec3(q2, 3.0)).rgb, swap);
          float lm = dot(mud, LUM), lg = dot(lawn, LUM), cover = diffuseColor.a + (clamp(lg * 6.0, 0.0, 1.0) - 0.5) * 0.5, turf = smoothstep(0.42, 0.56, cover), base = dot(diffuseColor.rgb, LUM);
          if (uReal * uArtOn > 0.5) {
            diffuseColor.rgb = mix(mix(vec3(lm), mud, 0.62) * 1.42 * (1.0 - 0.4 * smoothstep(0.15, 0.45, cover)) * clamp(base / 0.2, 0.75, 1.2), mix(vec3(lg), lawn, 0.9) * 1.55 * clamp(base / 0.18, 0.85, 1.2), turf); relief = mix(lm * 0.35, lg * 0.5, turf);
          }
        }` : rig ? '' : `{   // 교실 마루(1)·복도 타일(2)·먼 풀밭(4): 위를 보는 면에만 그림을 입힌다
          vec3 at = vec3(pic < 1.5 ? vRest.xz / vec2(18.0, 24.0) : vRest.xz / 12.0, pic - 1.0), art = texture(uArt, at).rgb; float la = dot(art, LUM), soft = dot(texture(uArt, at, 2.0).rgb, LUM), base = dot(diffuseColor.rgb, LUM);
          if (uReal * uArtOn > 0.5 && pic > 0.5 && vRestN.y > 0.5) {
            if (pic < 1.5) { diffuseColor.rgb = mix(vec3(la), art, 0.8) * 3.5 * mix(1.0, base / 0.135, 0.4); relief = soft * 0.5; det = vec2(0.5); slope *= 0.15; }
            else if (pic < 2.5) { diffuseColor.rgb = mix(vec3(la), art, 0.85) * 1.6 * mix(1.0, base / 0.19, 0.6); relief = soft * 0.25; det = vec2(0.5); slope *= 0.2; }
            else { diffuseColor.rgb = mix(vec3(la), art, 0.9) * 1.55 * clamp(base / 0.15, 0.6, 1.4); relief = soft * 0.5; }
          }
        }`}
        diffuseColor.rgb *= mix(1.0, occ, 0.55);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = uReal > 0.5 ? clamp(vSurf.x + (0.5 - det.r) * 0.3 * min(1.0, vTex.z + vTex.w), 0.05, 1.0) : roughness;`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = uReal > 0.5 ? vSurf.y : 0.0;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (uReal > 0.5 && vTex.z > 0.0) {
          vec3 G = slope * vTex.z * 1.6; vec2 dH = vec2(dot(G, dFdx(vRest)) + dFdx(relief), dot(G, dFdy(vRest)) + dFdy(relief));
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dd = dot(sx, r1);
          vec3 g = sign(dd) * (dH.x * r1 + dH.y * r2); normal = normalize(max(abs(dd), 1e-9) * normal - g);
        }`)
      .replace('#include <lights_fragment_begin>', BEGIN_LIGHT)
      .replace('#include <opaque_fragment>', 'outgoingLight = clamp(outgoingLight, 0.0, 5.0);   // 반짝이는 점 하나가 너무 밝으면 빛 번짐이 화면을 하얗게 덮는다\n#include <opaque_fragment>')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse *= occ * skyColor(vWorld, ${rig ? '0.3' : '1.0'}); reflectedLight.indirectSpecular *= occ * occ; reflectedLight.directDiffuse *= mix(1.0, occ, 0.35);
        float ndv = saturate(dot(normal, normalize(vViewPosition)));
        #if NUM_DIR_LIGHTS > 0
          if (uReal > 0.5) {   // 살결·젤리: 빛이 조금 스며들어 그늘 가장자리가 붉고 따뜻하다 / 천: 가장자리 보풀
            float ndl = dot(normal, directionalLights[0].direction), soak = smoothstep(-0.55, 0.25, ndl) - saturate(ndl) * 0.9;
            vec3 warm = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.25, 0.72, 0.62), 0.6);
            reflectedLight.directDiffuse += warm * directionalLights[0].color * sunAmount * max(0.0, soak) * vSurf.w * 0.2 * occ;
            reflectedLight.directDiffuse += mix(diffuseColor.rgb, vec3(1.0), 0.25) * vSurf.z * pow(1.0 - ndv, 2.5) * (0.35 + 0.4 * saturate(ndl + 0.3)) * occ;
          }
        #endif
        reflectedLight.indirectDiffuse += uRimColor * uRim * uRimOn * pow(1.0 - ndv, 3.0) * (0.45 + 0.55 * saturate(normal.y + 0.4));`);
  };
  m.customProgramCacheKey = () => `surface-${rig}-${!!ground}`;
  return m;
}

/** 그림자도 같은 자세로 */
export function shadowMaterial() {
  const m = new MeshDepthMaterial();
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shared.uTime;
    sh.vertexShader = RIG_GLSL + '\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position, unusedN = normal; pose(transformed, unusedN);');
  };
  m.customProgramCacheKey = () => 'surface-shadow';
  return m;
}

/** 윤곽선: 살짝 부풀린 뒷면. width는 화면 기준 두께. 조금 뒤로 물려서 얼굴 안쪽 굴곡에는 선이 생기지 않는다 */
export function outlineMaterial(color, width, opts = {}) {
  const m = new MeshBasicMaterial({ color, side: BackSide, toneMapped: false, vertexColors: true, ...opts });
  m.userData.width = { value: width };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shared.uTime; sh.uniforms.uWidth = m.userData.width; sh.uniforms.uReal = shared.uReal;
    sh.vertexShader = RIG_GLSL + '\nuniform float uWidth; uniform float uReal; attribute vec4 aSurf;\n' + sh.vertexShader
      .replace('#include <begin_vertex>', 'vec3 transformed = position, lineN = normal; pose(transformed, lineN);')
      .replace('#include <project_vertex>', `#include <project_vertex>
        #ifdef USE_INSTANCING
          lineN = mat3(instanceMatrix) * lineN;
        #endif
        lineN = normalize(normalMatrix * lineN);
        mvPosition.xyz += vec3(lineN.xy, lineN.z * 0.3) * uWidth * -mvPosition.z * 0.001;
        mvPosition.xyz *= 1.0 - (0.38 + uWidth * 0.04) / mvPosition.z;
        gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = mix(vColor.rgb * 0.2, diffuseColor.rgb, 0.5);');   // 부품마다 제 색을 어둡게 한 선
  };
  m.customProgramCacheKey = () => 'surface-line';
  return m;
}

/* 들판길: 바닥 그림, 길 양옆의 풀과 들꽃. 풀은 조각(SPAN)마다 한 번 심어 두고, 바람·주인공·어둠에 눕는 것은 셰이더가 한다.
 * 적과 총알이 가려지지 않도록 뿌리는 모두 경기장(가로 ±HW) 밖에 있고, 길 가까이는 키가 작다. 길 위의 풀은 바닥 그림이다. */
import { BufferAttribute, BufferGeometry, Color, DataTexture, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshLambertMaterial, RepeatWrapping, RGBAFormat, Sphere, SRGBColorSpace, Vector3 } from 'three';
import EchoSim from '../../src/sim.js';
import { SPAN } from './chase.js';
import { S } from './coords.js';
import { tag } from './sculpt.js';
import { BEGIN_LIGHT, cell, fbm, noise, shared, SUN_GLSL, surfaceMaterial } from './surface.js';

const { H, mulberry32, W } = EchoSim, HW = W * S / 2, HH = H * S / 2, L = SPAN * S;
export const PATH = 24;               // 바닥 그림 한 장이 덮는 가로(세로는 조각 길이와 같다)
export const NEAR = HW + 5, FAR = HW + 17;   // 안쪽 풀밭과 넓은 화면에서만 보이는 바깥 풀밭의 끝
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

/* ---------- 바닥 그림: 흙길 가장자리로 잔풀이 번지고, 꽃잎과 잔돌이 흩어져 있다 ---------- */
const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const SOIL = [rgb('#85746a'), rgb('#9c8a78'), rgb('#685d5c')], TURF = [rgb('#4a7d42'), rgb('#86ad52'), rgb('#33613a')], PETAL = ['#fff4ea', '#ffc9d8', '#ffe7a0'].map(rgb), STONE = rgb('#c9c2c0');
const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
/** x(가로, 경기장 가운데가 0)에서 풀이 덮은 정도. 경기장 안쪽은 흙길이다 */
const green = (x, u, v) => { const d = Math.abs(x) + (fbm(u, v, 9, 9, 201, 4) - 0.5) * 3.6, tuft = smooth(0.52, 0.8, fbm(u, v, 12, 12, 205, 3)) * smooth(1.5, 7, Math.abs(x)); return clamp(smooth(6.3, 9.2, d) + tuft * 0.55, 0, 1); };
export function paintPath(N = 512) {
  const data = new Uint8Array(N * N * 4);
  for (let y = 0, i = 0; y < N; y++) for (let px = 0; px < N; px++, i += 4) {
    const u = px / N, v = y / N, x = (u - 0.5) * PATH, g = green(x, u, v), big = fbm(u, v, 5, 5, 211, 2), fine = fbm(u, v, 64, 64, 214, 2), rut = smooth(1.3, 0.2, Math.abs(Math.abs(x + (big - 0.5) * 1.6) - 3.3));
    let c = mix3(mix3(SOIL[0], SOIL[1], clamp(big * 1.5 - 0.3, 0, 1)), SOIL[2], rut * 0.35); const grit = 0.9 + 0.2 * fine; c = [c[0] * grit, c[1] * grit, c[2] * grit];
    const [d, id] = cell(u, v, 44, 221); if (id > 0.93 && d < 0.26 && g < 0.5) c = mix3(c, STONE, 0.5 - d * 1.4);
    if (g > 0.01) {   // 풀 결: 세로로 길쭉한 얼룩
      const blade = 0.6 * noise(u, v, 140, 40, 231) + 0.4 * noise(u, v, 70, 24, 232), t = mix3(mix3(TURF[2], TURF[0], clamp(blade * 1.6, 0, 1)), TURF[1], smooth(0.55, 0.95, blade) * 0.8 + 0.2 * big); c = mix3(c, t, smooth(0.3, 0.85, g * 0.85 + (blade - 0.5) * 0.9 + 0.12));   // 풀잎 하나하나가 흙 위로 삐져나온다
    }
    const [pd, pid] = cell(u, v, 62, 241); if (pid > 0.965 && pd < 0.3 && Math.abs(x) > 6) c = mix3(c, PETAL[Math.floor(pid * 997) % 3], 0.8);
    data[i] = clamp(c[0], 0, 255); data[i + 1] = clamp(c[1], 0, 255); data[i + 2] = clamp(c[2], 0, 255); data[i + 3] = 255 * clamp(smooth(5.6, 9.8, Math.abs(x) + (fbm(u, v, 9, 9, 201, 4) - 0.5) * 3.6) + smooth(0.56, 0.84, fbm(u, v, 12, 12, 205, 3)) * smooth(2.5, 7.5, Math.abs(x)) * 0.5, 0, 1);   // 투명도 칸에는 풀이 덮은 정도를 적어 둔다(바닥 그림을 섞을 때 쓴다)
  }
  const t = new DataTexture(data, N, N, RGBAFormat); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
/** 바닥 그림을 입힐 판 (조각 끝끼리 그림이 이어진다) */
function pathGeometry() {
  const x = PATH / 2, g = new BufferGeometry(), at = [[-x, 0], [-x, L], [x, L], [-x, 0], [x, L], [x, 0]];
  g.setAttribute('position', new BufferAttribute(new Float32Array(at.flatMap(([a, z]) => [a, 0, z])), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(at.flatMap(() => [0, 1, 0])), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(18).fill(1), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(at.flatMap(([a, z]) => [a / PATH + 0.5, z / L])), 2)); return tag(g, 'field');
}
/** 길 그림 바깥의 땅: 완만한 색 얼룩이 있는 풀밭 */
export function turf(from = PATH / 2, to = 40) {
  const pos = [], col = [], step = 1.5, n = Math.ceil((to - from) / step), m = L / step, c = new Color(), a = new Color('#4c7440'), b = new Color('#7f9449'), tint = (x, z) => c.copy(a).lerp(b, clamp(fbm((x + 60) / 120, (((z % L) + L) % L) / L, 12, 3, 251, 2) * 1.6 - 0.3, 0, 1));
  for (const k of [-1, 1]) for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const x0 = from + i * step, x1 = from + (i + 1) * step, z0 = j * step, z1 = z0 + step, q = [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]];
    for (const [x, z] of k > 0 ? q : q.reverse()) { pos.push(k * x, -0.02, z); const t = tint(k * x, z); col.push(t.r, t.g, t.b); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); return tag(g, 'field');
}

/* ---------- 심기 ---------- */
/** 길에서 떨어진 만큼만 키가 크다: 바람에 길 쪽으로 누워도 경기장 안을 덮지 않는다 */
const tall = (x) => 0.34 + 0.85 * (Math.abs(x) - HW);
/** 풀 한 포기의 자리: [x, z, 키, 방향, 색, 굽은 정도, 폭, 위상] */
export function plantGrass(from, to, perArea, seed) {
  const r = mulberry32(seed), out = [], n = Math.round((to - from) * L * 2 * perArea);
  for (let i = 0; i < n; i++) {
    const k = r() < 0.5 ? -1 : 1, x = k * (from + r() * (to - from)), z = r() * L, patch = fbm(x / 48 + 0.5, z / L, 10, 5, 261, 2), want = (0.75 + 0.75 * r()) * (0.7 + 0.9 * patch);
    out.push([x, z, Math.min(tall(x), want), (r() - 0.5) * 2.2, clamp(patch * 1.9 - 0.55 + (r() - 0.5) * 0.5, 0, 1), 0.15 + 0.4 * r(), 0.055 + 0.045 * r(), r()]);
  }
  return out;
}
/** 꽃 색: [꽃잎, 가운데]. 적 총알과 헷갈리지 않게 빨강은 쓰지 않는다 */
export const BLOOMS = [['#fffaf0', '#ffc933'], ['#ffb3cf', '#ffe27a'], ['#c9b4ff', '#fff0a8'], ['#ffd84f', '#e8912c'], ['#a9c8ff', '#fff6d0']];
/** 들꽃은 같은 종류끼리 무리 지어 핀다: [x, z, 키, 방향, 종류, 굽은 정도, 꽃 크기, 위상] */
export function plantFlowers(from, to, groves, seed) {
  const r = mulberry32(seed), out = [], bell = () => (r() + r() + r() - 1.5) * 1.5;
  for (const k of [-1, 1]) for (let c = 0; c < groves; c++) {
    const cx = from + 0.5 + Math.pow(r(), 1.5) * (to - from - 0.8), cz = (c + r()) * L / groves, kind = Math.floor(r() * BLOOMS.length), n = 7 + Math.floor(r() * 9), mine = [];
    for (let t = 0; mine.length < n && t < 90; t++) {
      const x = cx + bell() * 0.9, z = (((cz + bell() * 1.15) % L) + L) % L, size = 0.19 + 0.12 * r(); if (x < HW + 0.2 + size || x > to || mine.some((q) => Math.hypot(q[0] * k - x, q[1] - z) < 0.36)) continue;
      mine.push([k * x, z, Math.min(tall(x) + 0.15, 0.55 + 0.5 * r()), (r() - 0.5) * 6.28, kind, 0.1 + 0.25 * r(), size, r()]);
    }
    out.push(...mine);
  }
  return out;
}

/* ---------- 모양: 풀잎은 삼각형 셋, 꽃은 꽃잎 여섯 장과 줄기 ---------- */
function instanced(points, index, list, reach) {
  const g = new InstancedBufferGeometry(), A = new Float32Array(list.length * 4), B = new Float32Array(list.length * 4); list.forEach((q, i) => { A.set(q.slice(0, 4), i * 4); B.set(q.slice(4), i * 4); });
  g.setAttribute('position', new BufferAttribute(new Float32Array(points), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(points.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(index);
  g.setAttribute('aRoot', new InstancedBufferAttribute(A, 4)); g.setAttribute('aKind', new InstancedBufferAttribute(B, 4)); g.instanceCount = list.length; g.userData.all = list.length; g.boundingSphere = new Sphere(new Vector3(0, 0.5, L / 2), Math.hypot(reach, L / 2) + 1.5); return g;
}
const bladeGeometry = (list, reach) => instanced([-1, 0, 0, 1, 0, 0, -0.78, 0.5, 0, 0.78, 0.5, 0, 0, 1, 0], [0, 1, 3, 0, 3, 2, 2, 3, 4], list, reach);
/** z = 0 줄기, 1 꽃잎(x = 각도, y = 중심에서의 거리), 2 가운데 */
function flowerGeometry(list, reach) {
  const p = [-1, 0, 0, 1, 0, 0, 0, 1, 0], ix = [0, 1, 2];
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, b = p.length / 3; p.push(a, 0.16, 1, a - 0.42, 0.72, 1, a, 1, 1, a + 0.42, 0.72, 1); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const b = p.length / 3; p.push(0, 0, 2); for (let i = 0; i < 6; i++) p.push(i * Math.PI / 3, 0.34, 2); for (let i = 0; i < 6; i++) ix.push(b, b + 1 + i, b + 1 + (i + 1) % 6);
  return instanced(p, ix, list, reach);
}

/* ---------- 흔들림과 빛 ---------- */
const PUSH = 5;   // 풀을 밀어내는 것: 주인공과 지나온 자취 넷
export const sway = { uPush: { value: Array.from({ length: PUSH }, () => new Vector3(0, 0, 0)) }, uFront: { value: -1e3 } };
const SWAY_GLSL = `
  attribute vec4 aRoot; attribute vec4 aKind; uniform float uTime, uRoll, uFront; uniform vec3 uPush[${PUSH}]; uniform sampler2D uNoise;
  varying vec3 vTint, vWorld; varying float vBack;
  vec3 tip, along, grownN; float gust;
  /* 뿌리에서 k(0~1)만큼 올라간 자리. 바람은 들판을 가로지르는 물결로 온다 */
  vec3 grow(float k) {
    vec3 w = (modelMatrix * vec4(aRoot.x, 0.0, aRoot.y, 1.0)).xyz; float turn = aKind.w * 6.2831853;
    gust = smoothstep(0.38, 0.66, texture2D(uNoise, vec2(w.x, w.z + uRoll) / 40.0 - vec2(0.062, 0.034) * uTime).g);
    vec2 lean = vec2(cos(turn), sin(turn)) * aKind.y + vec2(0.86, 0.5) * (0.06 + 0.78 * gust + (0.05 + 0.1 * gust) * sin(uTime * 5.0 + turn + w.x));
    for (int i = 0; i < ${PUSH}; i++) { vec2 d = w.xz - uPush[i].xy; float r = length(d); lean += d / max(r, 0.25) * uPush[i].z * (1.0 - smoothstep(0.4, 2.7, r)); }   // 스친 자리는 갈라진다
    lean.y += 1.1 * (1.0 - smoothstep(0.0, 5.0, abs(w.z - uFront)));   // 밀려오는 어둠 앞에서는 앞으로 눕는다
    float l = max(length(lean), 0.001), a = clamp(l, 0.06, 1.3); vec2 dir = lean / l; float t = a * k;
    along = vec3(dir.x * sin(t), cos(t), dir.y * sin(t)); return vec3(aRoot.x, 0.0, aRoot.y) + aRoot.z / a * vec3(dir.x * (1.0 - cos(t)), sin(t), dir.y * (1.0 - cos(t)));
  }`;
const GROW_BLADE = `
  float k = position.y; vec3 side = vec3(cos(aRoot.w), 0.0, sin(aRoot.w)), grown = grow(k) + side * position.x * aKind.z; vec3 face = normalize(cross(side, along));
  vec3 objectNormal = normalize(vec3(0.0, 1.0, 0.0) + face * (face.y < 0.0 ? -0.5 : 0.5));
  vec3 low = vec3(0.03, 0.075, 0.03), mid = mix(vec3(0.1, 0.235, 0.05), vec3(0.3, 0.32, 0.08), aKind.x), top = mix(vec3(0.33, 0.5, 0.12), vec3(0.72, 0.6, 0.24), aKind.x);
  vTint = mix(mix(low, mid, smoothstep(0.0, 0.5, k)), top, smoothstep(0.4, 1.0, k)) * (0.88 + 0.5 * gust * k); vBack = k * (0.35 + 0.65 * abs(dot(face, uSunDir)));`;
const GROW_FLOWER = `
  vec3 objectNormal = vec3(0.0, 1.0, 0.0), grown;
  if (position.z < 0.5) { grown = grow(position.y) + vec3(position.x * 0.025, 0.0, 0.0); vTint = vec3(0.1, 0.22, 0.06); vBack = 0.0; }
  else {
    vec3 up = normalize(vec3(0.0, 0.75, 0.55) + 0.5 * (grow(1.0) * 0.0 + along)), ax = normalize(cross(vec3(0.0, 0.0, 1.0), up)), az = cross(ax, up); bool petal = position.z < 1.5; float a = position.x + aRoot.w;
    grown = grow(1.0) + (ax * cos(a) + az * sin(a)) * position.y * aKind.z + up * (petal ? 0.3 * position.y * position.y : 0.14) * aKind.z;
    int id = int(aKind.x + 0.5); vTint = (petal ? uPetal[id] : uHeart[id]) * (petal ? 0.82 + 0.24 * position.y : 1.0); objectNormal = normalize(up + vec3(0.0, 0.6, 0.0)); vBack = petal ? 0.45 : 0.0;
  }`;
const LATE = 'vec3 transformed = grown; vWorld = (modelMatrix * vec4(grown, 1.0)).xyz;';
function swayMaterial(flower) {
  const m = new MeshLambertMaterial({ side: DoubleSide }), lin = (i) => ({ value: BLOOMS.map((b) => new Color(b[i])) });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared, sway, flower ? { uPetal: lin(0), uHeart: lin(1) } : {});
    sh.vertexShader = `uniform vec3 uSunDir; ${flower ? `uniform vec3 uPetal[${BLOOMS.length}], uHeart[${BLOOMS.length}];` : ''}${SWAY_GLSL}\n` + sh.vertexShader.replace('#include <beginnormal_vertex>', flower ? GROW_FLOWER : GROW_BLADE).replace('#include <begin_vertex>', LATE);
    sh.fragmentShader = `varying vec3 vTint, vWorld; varying float vBack; ${SUN_GLSL}\n` + sh.fragmentShader
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vTint; vec3 sunAmount = mix(vec3(1.0), sunColor(vWorld, 1.0), uSunlight);')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')   // 잎의 앞뒤가 같은 밝기를 받는다
      .replace('#include <lights_fragment_begin>', BEGIN_LIGHT)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse *= skyColor(vWorld, 1.0);
        #if NUM_DIR_LIGHTS > 0
          reflectedLight.directDiffuse += vTint * vec3(1.25, 1.1, 0.45) * directLight.color * vBack * (0.16 + 0.16 * uDusk);   // 해를 등진 잎은 빛이 비쳐 끝이 노랗게 빛난다
        #endif`);
  };
  m.customProgramCacheKey = () => `field-${flower}`;
  return m;
}

/** 조각마다 풀·꽃을 나눠 쓰고, 바람과 자취를 관리한다 */
export class Field {
  constructor() {
    this.path = pathGeometry(); this.floor = surfaceMaterial({ rim: 0, rig: false, roughness: 0.95, map: paintPath(), ground: true });
    this.blade = swayMaterial(false); this.bloom = swayMaterial(true); this.on = true; this.wide = false; this.light = false; this.trail = [];
    this.geos = { near: bladeGeometry(plantGrass(HW, NEAR, 15, 11), NEAR), far: bladeGeometry(plantGrass(NEAR, FAR, 8, 12), FAR), bloom: flowerGeometry(plantFlowers(HW, NEAR, 9, 13), NEAR), farBloom: flowerGeometry(plantFlowers(NEAR, FAR, 6, 14), FAR) }; this.live = [];
  }
  get materials() { return { floor: this.floor, blade: this.blade, bloom: this.bloom }; }
  /** 조각 하나에 심을 풀과 꽃 */
  tile() {
    return ['near', 'bloom', 'far', 'farBloom'].map((k) => { const m = new Mesh(this.geos[k], /loom/.test(k) ? this.bloom : this.blade); m.receiveShadow = true; m.userData.field = k; this.live.push(m); return m; });
  }
  /** 이 조각의 풀을 지금 그려야 하나 */
  shows(mesh) { const k = mesh.userData.field; return !k || (k === 'wide' ? this.wide : this.on && (this.wide || !/^far/.test(k))); }
  /** 느린 기기에서는 절반만 (뿌리는 마구 섞여 있어 고르게 성겨진다) */
  relax(light) { this.light = light; for (const k of ['near', 'far']) this.geos[k].instanceCount = Math.round(this.geos[k].userData.all * (light ? 0.5 : 1)); }
  clear() { this.trail = []; }
  /** hero: 창 안의 자리(게임 좌표) 또는 null, dist: 지나온 길, front: 어둠의 앞자락(창 안 y) 또는 null */
  sync(hero, dist, front, dt) {
    const p = sway.uPush.value, t = this.trail; for (const q of t) q.t += dt;
    if (hero) { const last = t[0], far = last ? Math.hypot(hero.x - last.x, hero.y + dist - last.y) : 1e9; if (far > 26) t.unshift({ x: hero.x, y: hero.y + dist, t: 0 }); } while (t.length > PUSH - 1) t.pop();
    for (const v of p) v.z = 0; const put = (v, x, y, k) => v.set((x - W / 2) * S, y * S - HH, k); if (hero) put(p[0], hero.x, hero.y, 1.9);
    t.forEach((q, i) => put(p[i + 1], q.x, q.y - dist, 1.5 * clamp(1 - q.t / 55, 0, 1))); sway.uFront.value = front === null ? -1e3 : front * S - HH;
  }
}

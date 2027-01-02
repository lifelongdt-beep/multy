/* 뒤에서 밀려오는 어둠: 바닥을 덮는 깊은 보라색 구덩이, 그 앞에서 부풀어 오르는 연기 덩이, 날리는 불씨, 덮치기 전에 바닥에 깔리는 빨간 예고 띠 */
import { Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import EchoSim from '../../src/sim.js';
import { S } from './coords.js';

const HW = EchoSim.W * S / 2, HH = EchoSim.H * S / 2, DEEP = 34, WIDE = 76, AHEAD = 3, PUFFS = 84, EMBERS = 46;
const NOISE = `
  float h2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
  float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  float cloud(vec2 p) { return 0.55 * ns(p) + 0.3 * ns(p * 2.1 + 7.0) + 0.15 * ns(p * 4.3 + 3.0); }`;
const WALL = `uniform float uHall, uYard;
  float inside(vec3 w) { float wide = w.z > uYard ? ${(WIDE / 2).toFixed(1)} : w.z > uHall ? ${(HW + 2.1).toFixed(1)} : ${(HW + 6.5).toFixed(1)}; return 1.0 - smoothstep(wide - 1.0, wide, abs(w.x)); }   // 벽 밖으로는 나가지 않는다`;
const GLOW = 'vec3 hot = mix(vec3(0.72, 0.2, 1.5), vec3(1.9, 0.18, 0.3), uRage);';
const own = (m, order) => { m.frustumCulled = false; m.renderOrder = order; return m; };

/** 연기 덩이: 늘 카메라를 보는 네모에 공처럼 둥근 빛과 그늘을 그린다. 뒤로 갈수록 높이 쌓인다 */
function puffs(u) {
  const quad = new PlaneGeometry(2, 2), g = new InstancedBufferGeometry(), A = new Float32Array(PUFFS * 4), B = new Float32Array(PUFFS * 2), r = EchoSim.mulberry32(71);
  g.index = quad.index; g.setAttribute('position', quad.getAttribute('position'));
  const list = [...Array(PUFFS).keys()].map((i) => { const row = i < 30 ? 0 : i < 58 ? 1 : 2; return [((i * 0.618034) % 1 - 0.5) * (HW + 7) * 2, [1.0, 3.1, 6.2][row] + r() * 1.8, [1.25, 1.95, 2.7][row] * (0.8 + 0.5 * r()), [0.45, 1.35, 2.3][row] + r() * 0.5, r(), row]; }).sort((a, b) => b[1] - a[1]);   // 먼 것부터
  list.forEach((q, i) => { A.set(q.slice(0, 4), i * 4); B.set(q.slice(4), i * 2); });
  g.setAttribute('aPuff', new InstancedBufferAttribute(A, 4)); g.setAttribute('aMore', new InstancedBufferAttribute(B, 2)); g.instanceCount = PUFFS;
  return new Mesh(g, new ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aPuff; attribute vec2 aMore; uniform float uFront, uTime, uHigh; varying vec2 vP; varying vec3 vC; varying float vSeed, vRow;
      void main() {
        float t = uTime * (0.55 + 0.3 * aMore.x) + aMore.x * 6.28, swell = 1.0 + 0.12 * sin(t * 1.3);
        vec3 c = vec3(aPuff.x + 0.35 * sin(t * 0.7), aPuff.w * uHigh + 0.22 * sin(t), uFront - aPuff.y + 0.3 * sin(t * 0.9 + 1.0));
        vP = position.xy; vC = c; vSeed = aMore.x * 37.0; vRow = aMore.y; vec4 v = viewMatrix * vec4(c, 1.0); v.xy += position.xy * aPuff.z * swell; gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `uniform float uTime, uRage; varying vec2 vP; varying vec3 vC; varying float vSeed, vRow; ${NOISE} ${WALL}
      void main() {
        float r = length(vP), lumps = cloud(vP * 1.9 + vSeed + vec2(0.0, -uTime * 0.35)), edge = 1.0 - r - (lumps - 0.5) * 0.75;
        float a = smoothstep(0.0, 0.34, edge) * inside(vC); if (a < 0.01) discard;
        float z = sqrt(max(0.0, 1.0 - r * r)); vec3 n = normalize(vec3(vP + (vec2(cloud(vP * 2.6 + vSeed + 4.0), cloud(vP * 2.6 + vSeed + 9.0)) - 0.5) * 1.5, z + 0.25)); ${GLOW}
        float lit = clamp(dot(n, normalize(vec3(-0.55, 0.75, 0.45))) * 0.5 + 0.5, 0.0, 1.0), under = clamp(-n.y * 0.8 + 0.1, 0.0, 1.0) * (1.0 - vRow * 0.34);
        vec3 col = mix(vec3(0.016, 0.006, 0.05), vec3(0.2, 0.085, 0.46), lit * lit * (0.55 + 0.75 * lumps)); col += vec3(0.5, 0.36, 0.95) * pow(lit, 5.0) * 0.22;   // 위쪽은 보라빛, 아래쪽은 깊은 그늘
        col += hot * under * (0.5 + 0.5 * smoothstep(0.35, 0.7, lumps)) * 0.55;   // 아래에서 비치는 불빛
        gl_FragColor = vec4(col, a * 0.94);
        #include <colorspace_fragment>
      }` }));
}
/** 어둠에서 앞으로 튀어 나가는 불씨 */
function embers(u) {
  const quad = new PlaneGeometry(2, 2), g = new InstancedBufferGeometry(), A = new Float32Array(EMBERS * 4), r = EchoSim.mulberry32(5); g.index = quad.index; g.setAttribute('position', quad.getAttribute('position'));
  for (let i = 0; i < EMBERS; i++) A.set([(r() - 0.5) * (HW * 2 + 5), r(), 0.5 + r() * 2.6, 0.05 + r() * 0.07], i * 4);
  g.setAttribute('aEmber', new InstancedBufferAttribute(A, 4)); g.instanceCount = EMBERS;
  return new Mesh(g, new ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aEmber; uniform float uFront, uTime; varying vec2 vP; varying float vK; varying vec3 vC;
      void main() { float k = fract(uTime * (0.22 + aEmber.y * 0.25) + aEmber.y * 9.0); vK = k; vP = position.xy; vec3 c = vec3(aEmber.x + 0.5 * sin(uTime * 2.0 + aEmber.y * 40.0), 0.3 + aEmber.z * sin(k * 3.1416), uFront - 1.5 + k * 4.2); vC = c; vec4 v = viewMatrix * vec4(c, 1.0); v.xy += position.xy * aEmber.w * 2.4; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform float uRage; varying vec2 vP; varying float vK; varying vec3 vC; ${WALL}
      void main() { float r = length(vP), a = pow(max(0.0, 1.0 - r), 2.0) * (1.0 - vK) * inside(vC); ${GLOW} gl_FragColor = vec4(mix(hot, vec3(1.0, 0.8, 1.0), 0.4) * 2.6, a);
        #include <colorspace_fragment>
      }` }));
}

export class Wave {
  constructor(parent) {
    this.group = new Group(); this.group.visible = false; parent.add(this.group);
    const u = this.u = { uFront: { value: 0 }, uTime: { value: 0 }, uRage: { value: 0 }, uHigh: { value: 1 }, uHall: { value: 1e4 }, uYard: { value: 1e4 } };
    const pit = own(new Mesh(new PlaneGeometry(WIDE, DEEP + AHEAD).rotateX(-Math.PI / 2).translate(0, 0, (AHEAD - DEEP) / 2), new ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
      vertexShader: 'uniform float uFront; varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); w.z += uFront; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform float uFront, uTime, uRage; varying vec3 vW; ${NOISE} ${WALL}
        void main() {
          float t = uTime, e = uFront - vW.z + (cloud(vec2(vW.x * 0.8, t * 0.8)) - 0.5) * 1.3 + 0.18 * sin(vW.x * 2.1 + t * 3.0); ${GLOW}
          float a = inside(vW) * smoothstep(-0.06, 0.12, e), spill = inside(vW) * exp(-max(0.0, -e) * 1.5) * step(e, 0.06) * 0.5; if (a + spill < 0.01) discard;
          vec2 p = vec2(vW.x, vW.z - uFront); float c = cloud(p * 0.34 + vec2(t * 0.12, -t * 0.4)), d = cloud(p * 0.9 + vec2(-t * 0.2, -t * 0.9) + c * 2.0);
          float flash = pow(max(0.0, sin(t * 0.9) * sin(t * 2.3 + 1.0)), 6.0), vein = smoothstep(0.055, 0.0, abs(d - 0.5)) * smoothstep(0.45, 0.75, c);
          vec3 col = mix(vec3(0.012, 0.004, 0.04), vec3(0.11, 0.04, 0.28), smoothstep(0.35, 0.8, c) * (0.4 + 0.9 * d)) + hot * vein * (0.1 + 0.9 * flash);
          float rim = exp(-max(0.0, e) * 2.1); col = mix(col, hot * 1.5, rim * 0.85);   // 앞자락은 밝게 타올라 어디까지가 위험한지 보인다
          gl_FragColor = e > 0.0 ? vec4(col, a * 0.97) : vec4(hot * 0.9, spill);
          #include <colorspace_fragment>
        }` })), 2.4); pit.position.y = 0.05;
    const bu = this.bu = { uK: { value: 0 }, uTime: u.uTime, uA: { value: 0 } };
    this.band = own(new Mesh(new PlaneGeometry(HW * 2, 1).rotateX(-Math.PI / 2), new ShaderMaterial({ uniforms: bu, transparent: true, depthWrite: false, depthTest: false,
      vertexShader: 'varying vec2 vP; varying vec3 vW; void main() { vP = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform float uK, uTime, uA; varying vec2 vP; varying vec3 vW;
        void main() {
          float y = 1.0 - vP.y, stripe = smoothstep(0.46, 0.54, abs(fract((vW.x + vW.z * 1.2) * 0.32 - uTime * 1.2) - 0.5) * 2.0), fill = step(y, uK), edge = smoothstep(0.93, 0.97, y);
          gl_FragColor = vec4(vec3(1.6, 0.2, 0.28), uA * clamp(0.1 + 0.16 * stripe + 0.24 * fill + edge, 0.0, 0.9));
          #include <colorspace_fragment>
        }` })), 8); this.band.position.y = 0.06; this.band.visible = false;
    this.smoke = own(puffs(u), 2.5); this.embers = own(embers(u), 6.1); this.group.add(pit, this.smoke, this.embers, this.band);
  }
  /** front: 앞자락의 창 안 y. warn: 덮치기 예고가 찬 정도(0~1), long: 덮치는 거리. rage: 붉어지는 정도 */
  sync(front, now, { warn = -1, long = 0, rage = 0, high = 1, zones = [], dist = 0 } = {}) {
    this.group.visible = front !== null; if (front === null) return;
    const z = (front * S) - HH; this.u.uFront.value = z; this.u.uTime.value = (now / 1000) % 1000; this.u.uRage.value = rage; this.u.uHigh.value = high; for (const [u, k] of [['uHall', 'hall'], ['uYard', 'yard']]) { const q = zones.find((o) => o.kind === k); this.u[u].value = q ? (q.from - dist) * S - HH : 1e4; }
    this.band.visible = warn >= 0; if (warn >= 0) { this.bu.uK.value = warn; this.bu.uA.value = Math.min(1, warn * 8); this.band.scale.z = long * S; this.band.position.z = z + long * S / 2; }
  }
}

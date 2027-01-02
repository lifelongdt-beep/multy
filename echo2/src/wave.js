/* 뒤에서 밀려오는 어둠: 바닥부터 겹겹이 쌓인 보라색 안개 파도와, 덮치기 전에 바닥에 깔리는 빨간 예고 띠 */
import { Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import EchoSim from '../../src/sim.js';
import { S } from './coords.js';
import { NO_MIRROR } from './mirror.js';

const HW = EchoSim.W * S / 2, HH = EchoSim.H * S / 2, LAYERS = 7, DEEP = 34, WIDE = 76, AHEAD = 3;
const NOISE = `
  float h2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
  float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  float cloud(vec2 p) { return 0.55 * ns(p) + 0.3 * ns(p * 2.1 + 7.0) + 0.15 * ns(p * 4.3 + 3.0); }`;

export class Wave {
  constructor(parent) {
    this.group = new Group(); this.group.visible = false; parent.add(this.group);
    const u = this.u = { uFront: { value: 0 }, uTime: { value: 0 }, uRage: { value: 0 }, uHigh: { value: 1 }, uHall: { value: 1e4 }, uYard: { value: 1e4 } };
    const geo = new PlaneGeometry(WIDE, DEEP + AHEAD).rotateX(-Math.PI / 2).translate(0, 0, (AHEAD - DEEP) / 2); geo.setAttribute('aLayer', new InstancedBufferAttribute(new Float32Array(LAYERS).map((_, i) => i / (LAYERS - 1)), 1));
    const fog = this.fog = new InstancedMesh(geo, new ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
      vertexShader: `attribute float aLayer; uniform float uFront, uHigh; varying vec3 vW; varying float vL;
        void main() { vL = aLayer; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); w.y += aLayer * uHigh * 3.4; w.z += uFront; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float uFront, uTime, uRage, uHall, uYard; varying vec3 vW; varying float vL; ${NOISE}
        void main() {
          float t = uTime, side = abs(vW.x) / ${HW.toFixed(1)}, curl = cloud(vec2(vW.x * 0.55 + vL * 3.1, t * 0.9 + vL * 5.0)) - 0.5;
          float back = vL * 2.6 + vL * vL * 1.6, e = uFront - vW.z - back + curl * (1.1 + vL * 2.4) + 0.35 * sin(vW.x * 1.3 + t * 3.0) * vL;   // 위 겹일수록 뒤로 물러난다
          float wide = vW.z > uYard ? WIDE_YARD : vW.z > uHall ? WIDE_HALL : WIDE_CLASS, wall = 1.0 - smoothstep(wide - 1.0, wide, abs(vW.x));   // 벽 밖으로는 나가지 않는다
          float a = wall * smoothstep(-0.05, 0.9 + vL, e); if (a < 0.01) discard;
          float c = cloud(vec2(vW.x, vW.z + uFront * -1.0) * 0.5 + vec2(t * 0.25, -t * 0.7) + vL * 9.0);
          vec3 col = mix(vec3(0.045, 0.018, 0.13), vec3(0.24, 0.10, 0.46), smoothstep(0.35, 0.85, c) * (0.35 + 0.65 * vL));
          float rim = exp(-max(0.0, e) * (1.7 - vL)) * (1.0 - vL * 0.55); col += mix(vec3(0.62, 0.22, 0.95), vec3(1.0, 0.16, 0.25), uRage) * rim * (vL < 0.01 ? 0.95 : 0.3);   // 앞자락은 밝게 빛나 어디까지가 위험한지 보인다
          float thin = vL < 0.01 ? 0.96 : 0.5 * smoothstep(0.28, 0.7, c + 0.25 * min(1.0, e * 0.2));
          gl_FragColor = vec4(col, a * thin * (1.0 - 0.5 * smoothstep(1.2, 2.0, side) * vL));
          #include <colorspace_fragment>
        }`.replace('WIDE_YARD', (WIDE / 2).toFixed(1)).replace('WIDE_HALL', (HW + 2.1).toFixed(1)).replace('WIDE_CLASS', (HW + 6.5).toFixed(1)) }), LAYERS);
    const one = new Matrix4(); for (let i = 0; i < LAYERS; i++) fog.setMatrixAt(i, one); fog.position.y = 0.05; fog.renderOrder = 2.4;
    const bu = this.bu = { uK: { value: 0 }, uTime: u.uTime, uA: { value: 0 } };
    this.band = new Mesh(new PlaneGeometry(HW * 2, 1).rotateX(-Math.PI / 2), new ShaderMaterial({ uniforms: bu, transparent: true, depthWrite: false, depthTest: false,
      vertexShader: 'varying vec2 vP; varying vec3 vW; void main() { vP = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform float uK, uTime, uA; varying vec2 vP; varying vec3 vW;
        void main() {
          float y = 1.0 - vP.y, stripe = smoothstep(0.46, 0.54, abs(fract((vW.x + vW.z * 1.2) * 0.32 - uTime * 1.2) - 0.5) * 2.0), fill = step(y, uK), edge = smoothstep(0.93, 0.97, y);
          gl_FragColor = vec4(1.0, 0.2, 0.28, uA * clamp(0.1 + 0.16 * stripe + 0.24 * fill + edge, 0.0, 0.9));
          #include <colorspace_fragment>
        }` })); this.band.renderOrder = 8; this.band.position.y = 0.06; this.band.visible = false;
    for (const m of [fog, this.band]) { m.frustumCulled = false; m.layers.set(NO_MIRROR); this.group.add(m); }
  }
  /** front: 앞자락의 창 안 y. warn: 덮치기 예고가 찬 정도(0~1), long: 덮치는 거리. rage: 붉어지는 정도 */
  sync(front, now, { warn = -1, long = 0, rage = 0, high = 1, zones = [], dist = 0 } = {}) {
    this.group.visible = front !== null; if (front === null) return;
    const z = (front * S) - HH; this.u.uFront.value = z; this.u.uTime.value = (now / 1000) % 1000; this.u.uRage.value = rage; this.u.uHigh.value = high; for (const [u, k] of [['uHall', 'hall'], ['uYard', 'yard']]) { const q = zones.find((o) => o.kind === k); this.u[u].value = q ? (q.from - dist) * S - HH : 1e4; }
    this.band.visible = warn >= 0; if (warn >= 0) { this.bu.uK.value = warn; this.bu.uA.value = Math.min(1, warn * 8); this.band.scale.z = long * S; this.band.position.z = z + long * S / 2; }
  }
}

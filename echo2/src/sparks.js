/* 빛 조각: 총알 꼬리, 튀는 불꽃, 빛기둥. 모두 한 번에 그린다 (Impact 스위치) */
import { Color, CustomBlending, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial } from 'three';
import { S, toWorld } from './coords.js';
import { NO_MIRROR } from './mirror.js';

const C = new Color();
const vertexShader = `
  attribute vec3 aPos; attribute vec4 aAxis; attribute vec4 aGlow; varying vec2 vP; varying vec3 vColor; varying float vLong;
  void main() {
    vP = position.xy * 2.0; vColor = aGlow.rgb * aGlow.a; float size = aAxis.w, len = length(aAxis.xyz); vLong = step(0.001, len);
    vec4 c = viewMatrix * vec4(aPos, 1.0); vec3 up = vec3(0.0, 1.0, 0.0), side = vec3(1.0, 0.0, 0.0);
    if (len > 0.001) { up = normalize((viewMatrix * vec4(aAxis.xyz, 0.0)).xyz); side = normalize(cross(up, c.xyz)); }   // 길쭉한 것은 늘 카메라를 본다
    c.xyz += side * vP.x * size + up * vP.y * (len + size * (1.0 - vLong)); gl_Position = projectionMatrix * c;
  }`;
const fragmentShader = `
  varying vec2 vP; varying vec3 vColor; varying float vLong;
  void main() {
    float round = pow(max(0.0, 1.0 - length(vP)), 2.0), w = max(0.0, 1.0 - abs(vP.x)), t = vP.y * 0.5 + 0.5;
    float streak = w * w * pow(t, 1.6) * (1.0 - smoothstep(0.86, 1.0, t));   // 머리는 밝고 꼬리로 갈수록 옅다
    vec3 c = vColor * mix(round, streak, vLong); gl_FragColor = vec4(c, clamp(max(c.r, max(c.g, c.b)) * 0.8, 0.0, 0.9));   // 밝은 바닥에서도 색이 날아가지 않게 바탕을 조금 덮는다
    #include <colorspace_fragment>
  }`;

export class Sparks {
  constructor(parent, cap = 1500) {
    const quad = new PlaneGeometry(1, 1), g = new InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.getAttribute('position'));
    const attr = (name, n) => { const a = new InstancedBufferAttribute(new Float32Array(cap * n), n).setUsage(DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.pos = attr('aPos', 3); this.axis = attr('aAxis', 4); this.glow = attr('aGlow', 4); this.cap = cap; this.geo = g; this.on = true;
    this.mesh = new Mesh(g, new ShaderMaterial({ vertexShader, fragmentShader, transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.layers.set(NO_MIRROR); parent.add(this.mesh);
    this.begin(); this.clear();
  }
  clear() { this.live = []; }
  begin() { this.n = 0; }
  /** 자리(게임 좌표)와 높이, 크기, 색, 밝기. (ax, ay, ah)를 주면 그 방향으로 길쭉한 빛줄기가 된다 */
  add(x, y, h, size, color, power, ax = 0, ay = 0, ah = 0) {
    const i = this.n; if (i >= this.cap || power <= 0.01) return;
    const p = toWorld(x, y, h); this.pos.setXYZ(i, p.x, p.y, p.z); this.axis.setXYZW(i, ax * S, ah * S, ay * S, size * S);
    if (color.isColor) C.copy(color); else C.set(color); this.glow.setXYZW(i, C.r, C.g, C.b, power); this.n = i + 1;
  }
  /** 사방으로 튀는 불꽃 */
  burst(x, y, h, n, speed, color, power = 2, size = 2.2) {
    const c = new Color(color);
    for (let i = 0; i < n; i++) { const a = Math.PI * 2 * (i + Math.random()) / n, v = speed * (0.55 + Math.random() * 0.9); this._live({ kind: 'spark', x, y, h, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vh: (0.5 + Math.random()) * speed * 0.8, size, c, power, t: 0, max: 14 + Math.random() * 12 }); }
  }
  /** 위로 솟는 빛기둥 */
  pillar(x, y, size, high, color, power = 0.9, max = 34) { this._live({ kind: 'pillar', x, y, size, high, c: new Color(color), power, t: 0, max }); }
  _live(q) { if (this.on && this.live.length < 260) this.live.push(q); }
  tick(dt) {
    for (const q of this.live) {
      q.t += dt; const k = Math.max(0, 1 - q.t / q.max);
      if (q.kind === 'pillar') for (const s of [1, 0.45]) this.add(q.x, q.y, q.high, q.size * s * (0.4 + 0.6 * k), q.c, q.power * k, 0, 0, -q.high);
      else { const f = 0.93 ** dt; q.x += q.vx * dt; q.y += q.vy * dt; q.h = Math.max(1, q.h + q.vh * dt); q.vx *= f; q.vy *= f; q.vh = q.vh * f - 0.12 * dt; this.add(q.x, q.y, q.h, q.size, q.c, q.power * k, q.vx * 2.6, q.vy * 2.6, q.vh * 2.6); }
    }
    this.live = this.live.filter((q) => q.t < q.max);
  }
  end() { if (!this.on) this.n = 0; this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; for (const a of [this.pos, this.axis, this.glow]) a.needsUpdate = true; }
}

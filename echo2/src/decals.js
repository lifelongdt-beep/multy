/* 바닥 표시(고리·원·진행 막대)를 한 번에 그리는 묶음. 조명과 안개의 영향을 받지 않는다 */
import { Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, ShaderMaterial } from 'three';
import { S, toWorld } from './coords.js';

const M = new Matrix4(), C = new Color();
const vertexShader = `
  attribute vec4 aColor; attribute vec4 aShape; varying vec2 vP; varying vec4 vColor; varying vec4 vShape;
  void main() { vP = position.xz; vColor = aColor; vShape = aShape; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`;
const fragmentShader = `
  varying vec2 vP; varying vec4 vColor; varying vec4 vShape;
  void main() {
    float r = length(vP), w = fwidth(r) + 0.001;
    if (r > 1.0) discard;
    float a;
    if (vShape.w > 1.5) {                                                            // 길 안내 화살표
      float e = abs(vP.x * vShape.x + abs(vP.y) * 0.9 - 0.3), q = fwidth(e) + 0.01;
      a = vColor.a * (1.0 - smoothstep(0.24 - q, 0.24 + q, e)) * (1.0 - smoothstep(0.66, 0.72, abs(vP.y)));
    } else if (vShape.w > 0.5) a = vColor.a * (1.0 - smoothstep(0.1, 1.0, r));           // 부드러운 얼룩
    else {
      float edge = 1.0 - smoothstep(1.0 - w, 1.0, r);
      float ring = smoothstep(vShape.x - w, vShape.x, r);
      float ang = fract(atan(vP.x, -vP.y) / 6.2831853 + 1.0);
      ring *= 1.0 - step(vShape.y, ang) * 0.82;                                     // 진행률: 남은 부분은 흐리게
      a = vColor.a * edge * max(ring, vShape.z + 0.42 * pow(r, 5.0) * (1.0 - vShape.z));
    }
    gl_FragColor = vec4(vColor.rgb * (vShape.w > 0.5 && vShape.w < 1.5 ? 1.0 : 1.9), a);
    #include <colorspace_fragment>
  }`;

export class Decals {
  /** onTop: 물체에 가려지지 않게 (위험 예고용) */
  constructor(parent, cap, { height = 0.5, onTop = false, order = 0 } = {}) {
    const geo = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.color = new InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(DynamicDrawUsage);
    this.shape = new InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(DynamicDrawUsage);
    geo.setAttribute('aColor', this.color); geo.setAttribute('aShape', this.shape);
    this.mesh = new InstancedMesh(geo, new ShaderMaterial({ vertexShader, fragmentShader, transparent: true, depthWrite: false, depthTest: !onTop }), cap);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.count = 0; this.cap = cap; this.height = height; parent.add(this.mesh);
  }
  begin() { this.mesh.count = 0; }
  _put(x, y, rx, rz, color, alpha, a, b, c, d) {
    const i = this.mesh.count; if (i >= this.cap || alpha <= 0) return;
    const p = toWorld(x, y, this.height);
    M.makeScale(rx * S, 1, rz * S).setPosition(p.x, p.y, p.z); this.mesh.setMatrixAt(i, M);
    C.set(color); this.color.setXYZW(i, C.r, C.g, C.b, alpha); this.shape.setXYZW(i, a, b, c, d); this.mesh.count += 1;
  }
  /** 고리: 반지름 r, 두께 w(게임 좌표), progress 0~1, 안쪽 채움 fill 0~1 */
  ring(x, y, r, w, color, alpha = 1, progress = 1, fill = 0) { if (r > 0) this._put(x, y, r, r, color, alpha, Math.max(0, 1 - w / r), progress, fill, 0); }
  blob(x, y, r, color, alpha) { this._put(x, y, r, r, color, alpha, 0, 1, 0, 1); }
  /** 길 안내 화살표 (dir: 1 오른쪽, -1 왼쪽) */
  arrow(x, y, r, dir, color, alpha) { this._put(x, y, r, r, color, alpha, dir, 0, 0, 2); }
  end() { this.mesh.visible = this.mesh.count > 0; this.mesh.instanceMatrix.needsUpdate = this.color.needsUpdate = this.shape.needsUpdate = true; }
}

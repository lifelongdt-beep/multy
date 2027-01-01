/* 같은 모양 여러 개를 한 번에 그리는 묶음. 매 화면 begin → add… → end.
 * 스킨마다 모양(geos.toy / geos.real)을 바꿔 끼울 수 있고, 윤곽선과 털은 같은 자리를 나눠 쓰는 덧그림이다. */
import { Color, DynamicDrawUsage, Euler, InstancedBufferAttribute, InstancedMesh, Object3D, Quaternion, Vector3 } from 'three';
import { furry } from './sculpt.js';
import { NO_MIRROR } from './mirror.js';
import { outlineMaterial, shadowMaterial, surfaceMaterial } from './surface.js';

const o = new Object3D(), e = new Euler(), q = new Quaternion(), X = new Vector3(1, 0, 0), Z = new Vector3(0, 0, 1);
const WHITE = new Color(1, 1, 1), STAND = [0, 0, 0, 0];
const SHELLS = [0.3, 0.6, 0.9];
let depth = null, shells = null;

export class Pool {
  /** geo: 모양 하나 또는 {toy, real}. line: [[색, 두께], …] 안쪽부터. mask: 반투명한 것의 속이 비치지 않게 깊이만 먼저 그리는 재질 */
  constructor(parent, geo, mat, cap, { shadow = false, order = 0, line = null, mask = null } = {}) {
    this.geos = geo.isBufferGeometry ? { toy: geo } : geo; this.cap = cap; this.parent = parent;
    this.walk = new InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(DynamicDrawUsage);
    const m = this.mesh = new InstancedMesh(this._ready(this.geos.toy), mat, cap);
    m.instanceColor = new InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
    m.instanceMatrix.setUsage(DynamicDrawUsage); m.instanceColor.setUsage(DynamicDrawUsage);
    m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = shadow; m.renderOrder = order; m.count = 0; parent.add(m);
    if (shadow) m.customDepthMaterial = depth ||= shadowMaterial();
    this.lines = (line || []).map(([color, w]) => { const t = this._twin(m.geometry, outlineMaterial(color, w)); t.w = w; t.layers.set(NO_MIRROR); return t; }); this.fur = []; this.furOn = true;
    if (mask) { this.mask = this._twin(m.geometry, mask); this.mask.renderOrder = order - 0.5; }
  }
  _ready(g) { if (g.getAttribute('aRig')) g.setAttribute('aWalk', this.walk); return g; }
  /** 같은 자리에 겹쳐 그리는 덧그림 */
  _twin(geo, mat) {
    const t = new InstancedMesh(geo, mat, 1); t.instanceMatrix = this.mesh.instanceMatrix; t.frustumCulled = false; t.count = 0; t.renderOrder = this.mesh.renderOrder; this.parent.add(t); return t;
  }
  skin(name) {
    const g = this._ready(this.geos[name] || this.geos.toy); this.mesh.geometry = g; if (this.mask) this.mask.geometry = g; for (const t of this.lines) { t.geometry = g; t.material.userData.width.value = t.w * (name === 'real' ? 0.7 : 1); }
    if (name === 'real' && this.geos.real && !this.furMade) {
      this.furMade = true; const f = furry(this.geos.real);
      if (f) { shells ||= SHELLS.map((shell) => surfaceMaterial({ rim: 0.3, shell })); this.fur = shells.map((mat) => { const t = this._twin(f, mat); t.instanceColor = this.mesh.instanceColor; t.receiveShadow = true; t.layers.set(NO_MIRROR); return t; }); }
    }
    this.real = name === 'real';
  }
  begin() { this.mesh.count = 0; }
  /** pos {x,y,z} · 크기 s(숫자 또는 [x,y,z]) · 방향 yaw/pitch/roll · 색을 곱하는 tint · 걸음 walk[위상, 크기, 몸짓, 세기] · 몸을 앞으로 숙임 tilt */
  add(pos, s, yaw = 0, pitch = 0, roll = 0, tint = WHITE, walk = STAND, tilt = 0) {
    const m = this.mesh; if (m.count >= this.cap) return;
    o.position.set(pos.x, pos.y, pos.z); o.quaternion.setFromEuler(e.set(pitch, yaw, 0, 'XYZ'));
    if (tilt) o.quaternion.multiply(q.setFromAxisAngle(X, tilt)); if (roll) o.quaternion.multiply(q.setFromAxisAngle(Z, roll));
    if (typeof s === 'number') o.scale.setScalar(s); else o.scale.set(s[0], s[1], s[2]);
    o.updateMatrix(); m.setMatrixAt(m.count, o.matrix); m.setColorAt(m.count, tint); this.walk.set(walk, m.count * 4); m.count += 1;
  }
  end() {
    const m = this.mesh; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = this.walk.needsUpdate = true;
    if (this.mask) { this.mask.count = m.count; this.mask.visible = m.visible; }
    for (const t of this.lines) { t.count = m.count; t.visible = m.visible && this.lineOn !== false; }
    for (const f of this.fur) { f.count = m.count; f.visible = m.visible && this.real && this.furOn; }
  }
}

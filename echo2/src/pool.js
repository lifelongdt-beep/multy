/* 같은 모양 여러 개를 한 번에 그리는 묶음. 매 화면 begin → add… → end */
import { Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Object3D } from 'three';

const o = new Object3D(); // 기본 순서(XYZ): pitch는 항상 카메라 쪽 기준이라, 어느 쪽을 보든 얼굴이 카메라로 살짝 들린다
const WHITE = new Color(1, 1, 1);

export class Pool {
  constructor(parent, geo, mat, cap, { shadow = false, order = 0 } = {}) {
    const m = this.mesh = new InstancedMesh(geo, mat, cap);
    m.instanceColor = new InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
    m.instanceMatrix.setUsage(DynamicDrawUsage); m.instanceColor.setUsage(DynamicDrawUsage);
    m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = shadow; m.renderOrder = order; m.count = 0;
    this.cap = cap; parent.add(m);
  }
  begin() { this.mesh.count = 0; }
  /** pos {x,y,z} · 크기 s(숫자 또는 [x,y,z]) · 방향 yaw/pitch/roll · 색을 곱하는 tint */
  add(pos, s, yaw = 0, pitch = 0, roll = 0, tint = WHITE) {
    const m = this.mesh; if (m.count >= this.cap) return;
    o.position.set(pos.x, pos.y, pos.z); o.rotation.set(pitch, yaw, roll);
    if (typeof s === 'number') o.scale.setScalar(s); else o.scale.set(s[0], s[1], s[2]);
    o.updateMatrix(); m.setMatrixAt(m.count, o.matrix); m.setColorAt(m.count, tint); m.count += 1;
  }
  end() { const m = this.mesh; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
}

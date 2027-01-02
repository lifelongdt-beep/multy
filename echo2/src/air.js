/* 창문에서 비껴 드는 빛줄기와 떠다니는 먼지. 빛 자리는 surface.js의 windowLight와 같다 */
import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, Points, PointsMaterial } from 'three';
import { PANE, shared, SUN } from './surface.js';

const mod = (v, m) => ((v % m) + m) % m;

export function createAir() {
  const group = new Group(), L = SUN, up = 11, pos = [], col = [], turn = (x, z) => [x * 0.949 + z * 0.315 - 2.6, -x * 0.315 + z * 0.949 + 1.5];
  for (const id of [-2, -1, 0, 1, 2]) for (const a of [-1, 1]) {
    const x0 = a * 2.15 - 1.9, x1 = a * 2.15 + 1.9;
    for (const z of [-1.5, 0, 1.5]) {   // 얇은 빛 커튼을 세 겹 겹친다
      const [ax, az0] = turn(x0, z), [bx, bz0] = turn(x1, z), az = az0 + id * PANE, bz = bz0 + id * PANE, ux = L.x / L.y * up, uz = L.z / L.y * up, mx = (ax + bx) / 2, mz = (az + bz) / 2;
      for (const [px, pz] of [[ax, az], [bx, bz]]) {   // 가운데가 밝고 양옆과 위로 갈수록 옅다
        const v = [[px, 0, pz, 0], [mx, 0, mz, 1], [mx + ux, up, mz + uz, 0], [px + ux, up, pz + uz, 0]]; for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(v[i][0], v[i][1], v[i][2]); const k = v[i][3] * 0.062; col.push(k, k * 0.84, k * 0.55); }
      }
    }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3));
  const rays = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: 2 })); rays.renderOrder = 3;
  rays.material.onBeforeCompile = (sh) => { sh.uniforms.uFront = shared.uFront; sh.vertexShader = 'varying float vZ;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vZ = (modelMatrix * vec4(transformed, 1.0)).z;'); sh.fragmentShader = 'varying float vZ; uniform float uFront;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= smoothstep(uFront - 1.0, uFront + 5.0, vZ);'); };
  const N = 70, dust = new Float32Array(N * 3), seed = [...Array(N).keys()].map((i) => [(i * 0.618) % 1, (i * 0.414) % 1, (i * 0.732) % 1]);
  const dg = new BufferGeometry(); dg.setAttribute('position', new Float32BufferAttribute(dust, 3));
  const motes = new Points(dg, new PointsMaterial({ color: '#ffe9b8', size: 0.09, transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false })); motes.frustumCulled = false; motes.renderOrder = 3;
  group.add(rays, motes);
  /** roll: 길이 흘러간 거리(3D 칸), inside: 1 = 실내, 0 = 바깥 */
  return { group, tick(now, roll = 0, inside = 1) {
    rays.position.z = -mod(roll, PANE); rays.material.opacity = inside; motes.material.opacity = 0.55 * inside; rays.visible = motes.visible = inside > 0.01; if (!rays.visible) return;
    const a = dg.getAttribute('position');
    seed.forEach(([u, v, w], i) => { const h = 0.5 + v * 6, z = mod(w * 27 - roll, 27) - 13.5, x = (u - 0.5) * 8; a.setXYZ(i, x - 2.6 + L.x / L.y * h + Math.sin(now / 3100 + i) * 0.7, h + Math.sin(now / 2300 + i * 2) * 0.4, z + 1.5 + Math.cos(now / 2700 + i * 3) * 0.6); });
    a.needsUpdate = true;
  } };
}

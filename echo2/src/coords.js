/* 1편의 평면 좌표(360×640, 아래로 갈수록 y 증가)를 3D 공간으로 옮긴다. */
import { Vector3 } from 'three';
import EchoSim from '../../src/sim.js';

export const { W, H } = EchoSim;
export const S = 1 / 20;                 // 게임 좌표 20 = 3D 1칸
const TILT = 58 * Math.PI / 180;         // 바닥에서 올려 잰 카메라 각도

/** 경기장 가운데가 원점. h는 바닥에서의 높이(게임 좌표 단위) */
export const toWorld = (x, y, h = 0) => ({ x: (x - W / 2) * S, y: h * S, z: (y - H / 2) * S });

const corners = [[0, 0], [W, 0], [0, H], [W, H]].map(([x, y]) => { const p = toWorld(x, y); return new Vector3(p.x, p.y, p.z); });
const v = new Vector3();

/** 경기장 네 모서리가 화면 안(위 topFrac, 아래 bottomFrac 여백 제외)에 들어오는 가장 가까운 자리에 카메라를 둔다 */
export function fitCamera(camera, aspect, topFrac = 0, bottomFrac = 0) {
  camera.aspect = aspect; camera.updateProjectionMatrix();
  const top = 1 - 2 * topFrac, bottom = -1 + 2 * bottomFrac;
  const place = (d, c) => {
    camera.position.set(0, Math.sin(TILT) * d, c + Math.cos(TILT) * d);
    camera.lookAt(0, 0, c); camera.updateMatrixWorld();
    let x = 0, hi = -Infinity, lo = Infinity;
    for (const k of corners) { v.copy(k).project(camera); x = Math.max(x, Math.abs(v.x)); hi = Math.max(hi, v.y); lo = Math.min(lo, v.y); }
    return { x, hi, lo };
  };
  /** 거리 d에서 위·아래 여백이 맞도록 바라보는 곳을 앞뒤로 옮긴다 */
  const centre = (d) => {
    let a = -H * S, b = H * S, r;
    for (let i = 0; i < 40; i++) { const c = (a + b) / 2; r = place(d, c); if ((r.hi + r.lo) / 2 > (top + bottom) / 2) b = c; else a = c; if (!Number.isFinite(r.hi)) break; }
    return r;
  };
  let near = 25, far = 300;
  for (let i = 0; i < 40; i++) { const d = (near + far) / 2, r = centre(d); if (r.x <= 1 && r.hi <= top && r.lo >= bottom) far = d; else near = d; }
  centre(far);
  return far;
}

/** 카메라가 바라보는 바닥의 앞뒤 자리 (fitCamera 바로 뒤에 부른다) */
export const gazeOf = (camera) => camera.position.z - camera.position.y / Math.tan(TILT);

/** 바닥의 세로 자리 y에서 곧장 위로 올라갈 때 화면 위쪽 끝을 벗어나는 높이 (게임 좌표 단위) */
export function skyline(camera) {
  const c = camera.position.clone(), slope = Math.tan(TILT - camera.fov * Math.PI / 360);
  return (y) => (c.y - (c.z - toWorld(0, y).z) * slope) / S;
}

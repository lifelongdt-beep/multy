/* 카메라가 주인공을 반 박자 늦게, 아주 조금만 따라간다 (Camera 스위치). 경기장 모서리는 늘 화면 안에 남는다 */
import { H, toWorld, W } from './coords.js';

const PULL = 0.085;   // 따라붙는 빠르기(1/60초마다). 클수록 빨리 따라간다
/** 주인공이 끝에 있을 때의 이동: 카메라 자리와 바라보는 곳(3D 칸) */
export const REACH = { at: 0.7, look: 0.16, ahead: 0.25 };
const clamp = (v) => Math.max(-1, Math.min(1, v));

export class Follow {
  constructor() { this.reset(); }
  reset() { this.x = this.y = this.vx = this.vy = 0; }
  /** hero: 창 안의 자리(게임 좌표). null이면 천천히 가운데로 돌아온다. 넘치지 않는 용수철이라 출렁이지 않는다 */
  step(hero, dt) {
    const e = Math.exp(-PULL * dt), go = (k, v, want) => { const d = this[k] - want, t = (this[v] + PULL * d) * dt; this[v] = (this[v] - PULL * t) * e; this[k] = want + (d + t) * e; if (Math.abs(this[k] - want) + Math.abs(this[v]) < 1e-5) { this[k] = want; this[v] = 0; } };
    go('x', 'vx', hero ? clamp((hero.x - W / 2) / (W / 2)) : 0); go('y', 'vy', hero ? clamp((hero.y - H * 0.6) / (H / 2)) : 0); return this;
  }
  /** base: 기준 자리와 바라보는 곳 {p, z}, jolt: 흔들림(가로, 세로) */
  aim(camera, base, jolt = [0, 0]) {
    camera.position.set(base.p.x + this.x * REACH.at + jolt[0], base.p.y + jolt[1], base.p.z + this.y * REACH.ahead);
    if (this.x || this.y || camera.userData.turned) { const c = toWorld(W / 2, H / 2); camera.lookAt(c.x + this.x * REACH.look + jolt[0], c.y + jolt[1], base.z + this.y * REACH.ahead * 0.4); camera.userData.turned = !!(this.x || this.y); }
  }
}

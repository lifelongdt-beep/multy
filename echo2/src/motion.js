/* 걸음걸이. 실제로 움직인 거리만큼만 발을 내딛어 미끄러지지 않고, 몸은 좌우로 기울지 않는다 */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** 걸음 크기가 RUN 사이를 지나며 걷기 → 달리기로 바뀐다. 달릴 때는 보폭이 FLY만큼 공중에서 늘어난다 (surface.js의 셰이더도 이 값을 쓴다) */
export const RUN = [0.38, 0.54], FLY = 0.9;
const TURN = Math.PI * 2, part = (f) => { const u = f / TURN - 0.25; return u - Math.floor(u); };
/** 한 걸음 중 발이 바닥에 붙어 있는 비율 */
export const contact = (amp) => 0.5 / (1 + FLY * ease(RUN[0], RUN[1], amp));
/** 다리 각도(앞이 +). 디딘 발은 땅과 같은 빠르기로 뒤로 가고, 든 발은 부드럽게 앞으로 나온다 */
export function legAngle(phase, amp) {
  const d = contact(amp), u = part(phase), w = u < d ? 1 - 2 * u / d : -Math.cos((u - d) / (1 - d) * Math.PI);
  return Math.asin(Math.sin(amp) * w);
}

/** 몸 높이(다리 길이 1 기준): 디딘 발이 바닥에 붙어 있도록 골반이 오르내린다 */
export function hipDrop(phase, amp) {
  const half = part(phase) % 0.5, d = contact(amp);   // 두 발이 번갈아 디디므로 반 걸음씩 같다
  return (half < d ? Math.cos(Math.asin(Math.sin(amp) * (1 - 2 * half / d))) : Math.cos(amp)) - 1;
}
/** 머리는 몸이 오르내리는 만큼 거꾸로 움직여 거의 같은 높이에 머문다 (STEADY: 지워 주는 비율). 셰이더도 같은 식을 쓴다 */
export const STEADY = 0.8;
export const headLift = (phase, amp) => STEADY * (0.6 * (Math.cos(amp) - 1) - hipDrop(phase, amp));

export class Walker {
  /** leg: 다리 길이(게임 좌표) */
  constructor(leg, phase = 0) { this.leg = leg; this.phase = phase; this.reset(); }
  reset() { this.x = null; this.y = null; this.yaw = 0; this.v = 0; this.amp = 0; this.still = 0; }
  /** 이번 화면의 위치를 알려 주면 자세를 돌려준다. rest: 서 있을 때 바라볼 방향 */
  step(x, y, dt, rest = 0) {
    if (this.x === null || dt <= 0) { this.x = x; this.y = y; return this.pose(); }
    const dx = x - this.x, dy = y - this.y, dist = Math.hypot(dx, dy); this.x = x; this.y = y;
    if (dist > 40) return this.pose();                       // 순간 이동은 걸음이 아니다
    this.v += (dist / dt - this.v) * Math.min(1, 0.22 * dt);
    const moving = dist / dt > 0.12;
    if (moving) { this.still = 0; this.yaw = wrap(this.yaw + wrap(Math.atan2(dx, dy) - this.yaw) * Math.min(1, 0.2 * dt)); }
    else if ((this.still += dt) > 24) this.yaw = wrap(this.yaw + wrap(rest - this.yaw) * Math.min(1, 0.07 * dt));
    this.amp += ((moving ? 0.36 + 0.18 * ease(0.5, 2.1, this.v) : 0) - this.amp) * Math.min(1, 0.2 * dt);
    this.phase = (this.phase + Math.PI * 2 * dist / this.stride()) % (Math.PI * 2);
    return this.pose();
  }
  /** 두 걸음에 나아가는 거리. 빨리 달릴수록 공중에 떠서 더 멀리 간다 */
  stride() { return 4 * this.leg * Math.sin(Math.max(0.34, this.amp)) * (1 + FLY * ease(RUN[0], RUN[1], this.amp)); }
  /** phase·amp: 팔다리, h: 몸 높이(디딘 발이 바닥에 붙어 있게), tilt: 앞으로 숙임 */
  pose() {
    const { amp, leg, phase } = this;
    return { phase, amp, yaw: this.yaw, h: leg * hipDrop(phase, amp), tilt: amp * 0.05 + ease(RUN[0], RUN[1], amp) * 0.05 };
  }
}

/* 길가에서 쉬던 새 떼. 주인공이 달려오면 차례로 날아올라, 서로 부딪히지 않고 무리 지어 날아간다 (Birds 스위치).
 * 화면을 꾸미기만 한다: 길 위에서는 늘 머리 위 높이(CLEAR)보다 높이 날아 적과 총알을 가리지 않는다. */
import EchoSim from '../../src/sim.js';
import { S } from './coords.js';
import { ball, build, part } from './models.js';
import { RIG } from './surface.js';

const { H, mulberry32, W } = EchoSim, HW = W * S / 2, HH = H * S / 2, both = (f) => [-1, 1].map(f);
export const FLOCK = 7, GAP = 470, CLEAR = 3.2;   // 한 무리의 수, 무리 사이 거리(게임 좌표), 길 위를 지날 때의 가장 낮은 높이(3D 칸)
const NEAR = 1.15, SIZE = 0.36, SCARE = 130;
const cone = (r, l) => ball(5, 4).scale(r, r, l);

const head = (y, z) => [part(ball(9, 7), '#f6f1ea', [0, y, z], { s: 0.56, m: 'fluff' }), part(ball(7, 4), '#7f92b8', [0, y + 0.2, z - 0.06], { s: [0.5, 0.42, 0.5], m: 'fluff' }), part(cone(0.12, 0.26), '#ff9d3c', [0, y - 0.06, z + 0.58], { m: 'leather' }), both((k) => part(ball(5, 3), '#2a2440', [k * 0.26, y + 0.08, z + 0.44], { s: 0.1, m: 'eye' })), both((k) => part(ball(5, 3), '#ffb9a8', [k * 0.38, y - 0.12, z + 0.34], { s: [0.1, 0.07, 0.06] }))];
const MODEL = {
  rest: () => build(part(ball(9, 7), '#f6f1ea', [0, 0.85, 0], { s: [0.78, 0.76, 0.92], m: 'fluff' }), part(ball(8, 5), '#8d9fc4', [0, 1.08, -0.22], { s: [0.74, 0.58, 0.9], m: 'fluff' }), both((k) => part(ball(7, 4), '#6b7ea8', [k * 0.66, 0.92, -0.16], { s: [0.18, 0.42, 0.78], r: [0.2, 0, 0], m: 'fluff' })), part(ball(6, 4), '#5c6d96', [0, 0.95, -1.15], { s: [0.3, 0.1, 0.5], r: [0.2, 0, 0], m: 'fluff' }), head(1.55, 0.42), both((k) => part(ball(5, 3), '#ff9d3c', [k * 0.28, 0.1, 0.12], { s: [0.16, 0.1, 0.24] }))),
  fly: () => build(part(ball(9, 7), '#f6f1ea', [0, 0, 0], { s: [0.62, 0.56, 1.05], m: 'fluff' }), part(ball(8, 5), '#8d9fc4', [0, 0.2, -0.16], { s: [0.58, 0.42, 1], m: 'fluff' }), part(ball(6, 4), '#5c6d96', [0, 0.08, -1.3], { s: [0.4, 0.09, 0.56], m: 'fluff' }), head(0.24, 0.86),
    both((k) => { const rig = () => [RIG.flap, 1.5, 0, [k * 0.45, 0.2, 0]]; return [part(ball(7, 4), '#8d9fc4', [k * 1.15, 0.24, -0.05], { s: [0.85, 0.09, 0.56], m: 'fluff', rig }), part(ball(7, 4), '#5c6d96', [k * 1.95, 0.26, -0.24], { s: [0.72, 0.07, 0.38], r: [0, k * 0.35, 0], m: 'fluff', rig })]; })),
};

/** n번째 무리가 앉는 자리: 길 위의 거리(들판 시작부터)와 쪽 */
export const perch = (n) => ({ u: 130 + n * GAP, side: n % 2 ? -1 : 1 });

export class Birds {
  /** pool(모양) → 한 번에 그리는 묶음 */
  constructor(pool) { this.rest = pool(MODEL.rest()); this.fly = pool(MODEL.fly()); this.on = true; this.clear(); }
  clear() { this.flocks = []; this.next = 0; }
  _land(n, from) {
    const { u, side } = perch(n), r = mulberry32(977 + n * 31), list = [];
    for (let t = 0; list.length < FLOCK && t < 200; t++) { const x = side * (HW + 0.75 + r() * 2.1), z = (r() - 0.5) * 5; if (list.every((b) => Math.hypot(b.x - x, b.z - z) > NEAR * 0.7)) list.push({ x, z, h: 0, vx: 0, vz: 0, vh: 0, yaw: (r() - 0.5) * 4, k: r() * 6, wait: -1 }); }
    return { u: from + u, side, list, up: false, t: 0 };   // z는 무리 자리(u)에서 길을 따라 잰 거리
  }
  /** from: 들판이 시작되는 자리, dist: 지나온 길, hero: 창 안의 자리. 모두 게임 좌표 */
  sync({ from = null, dist = 0, hero = null, run = false }, now, dt) {
    if (from !== null && run) while (from + perch(this.next).u - dist < H + 160) this.flocks.push(this._land(this.next++, from));
    for (const f of this.flocks) {
      const gap = hero ? f.u - dist - hero.y : 1e9;
      if (!f.up && (gap < SCARE || !run)) { f.up = true; const hx = hero ? (hero.x - W / 2) * S : 0; for (const b of f.list) b.wait = Math.min(26, Math.hypot(b.x - hx, b.z + gap * S) * 2.2); }
      if (f.up) { f.t += dt; for (let left = dt; left > 0; left -= 1) this._soar(f, Math.min(1, left)); }
      if (!this.on) continue;
      for (const b of f.list) {
        const pos = { x: b.x, y: b.h, z: (f.u - dist) * S - HH + b.z }; if (pos.z > HH + 8 || pos.z < -HH - 26) continue;
        if (b.h <= 0) { const peck = Math.max(0, Math.sin(now / 420 + b.k * 3)) ** 6; this.rest.add(pos, SIZE, b.yaw + Math.sin(now / 1900 + b.k) * 0.5, peck * 0.7, 0); }
        else this.fly.add(pos, SIZE * 1.1, Math.atan2(b.vx, b.vz), -Math.min(0.5, b.vh * 3), -b.vx * 1.6, undefined, [b.k * 2, 0, 0, 0]);
      }
    }
    const near = (f) => { const z = (f.u - dist) * S - HH; return f.list.some((b) => Math.abs(b.x) < 44 && z + b.z > -HH - 26 && z + b.z < HH + 12); }; this.flocks = this.flocks.filter((f) => !f.up || f.t < 60 || near(f));   // 화면 밖으로 다 나가면 잊는다
  }
  /** 무리 짓기: 가까우면 떨어지고(분리), 방향을 맞추고(정렬), 무리 가운데로 모인다(응집) */
  _soar(f, dt) {
    const up = f.list.filter((b) => b.wait >= 0 && f.t > b.wait);
    for (const b of up) {
      let sx = 0, sz = 0, sh = 0, ax = 0, az = 0, cx = 0, cz = 0, ch = 0, n = 0;
      for (const o of up) if (o !== b) { const dx = b.x - o.x, dz = b.z - o.z, dh = b.h - o.h, d = Math.hypot(dx, dz, dh) || 0.01; n++; ax += o.vx; az += o.vz; cx += o.x; cz += o.z; ch += o.h; if (d < NEAR * 1.5) { const k = (NEAR * 1.5 - d) / d; sx += dx * k; sz += dz * k; sh += dh * k; } }
      const age = f.t - b.wait, high = b.h > CLEAR + 0.6, goX = f.side * (high ? 0.022 : 0.012), goZ = 0.1 + Math.max(0, age) * 0.0012 + 0.02 * Math.sin(b.k), goH = b.h < 9 ? 0.13 : 0.03;   // 길 밖에서 솟구쳐, 나보다 앞서 길을 따라 날아간다
      b.vx += ((goX - b.vx) * 0.05 + sx * 0.012) * dt; b.vz += ((goZ - b.vz) * 0.05 + sz * 0.012) * dt; b.vh += ((goH - b.vh) * (age < 12 ? 0.2 : 0.06) + sh * 0.01) * dt;
      if (n && high) { b.vx += ((ax / n - b.vx) * 0.04 + (cx / n - b.x) * 0.0009) * dt; b.vz += ((az / n - b.vz) * 0.04 + (cz / n - b.z) * 0.0009) * dt; b.vh += (ch / n - b.h) * 0.0012 * dt; }
      b.x += b.vx * dt; b.z += b.vz * dt; b.h = Math.max(0.05, b.h + b.vh * dt);
      if (b.h < CLEAR && Math.abs(b.x) < HW + 0.3) { b.x = Math.sign(b.x) * (HW + 0.3); b.vx = Math.max(0, b.vx * Math.sign(b.x)) * Math.sign(b.x); }
    }
  }
}

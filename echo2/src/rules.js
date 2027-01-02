/* 2편에서만 다른 규칙. 1편의 규칙(src/sim.js)은 고치지 않고 그 위에 덧붙인다 */
import EchoSim from '../../src/sim.js';

const { TICK, W, PLAY_BOTTOM } = EchoSim;
const BOSS_TOP = 125;   // 1편 규칙: 보스는 이 높이 위로 올라가지 못한다

/** 선생님의 보호 원. r: 반지름(1편 46), stay: 기다려 주는 초(1편 7), guard: 선물을 준 뒤에도 더 지켜 주는 초(1편 0), push: 적을 밀어내는 빠르기 */
export const TEACHER = { r: 80, stay: 10, guard: 3, push: 8 };
/** 공부하는 동안은 책을 타고 떠 있다. up·down: 떠오르고 내려앉는 시간(틱), calm: 내려앉은 뒤 다치지 않는 시간(틱) */
export const FLIGHT = { up: 18, down: 26, calm: 24 };

export class Sim extends EchoSim.Sim {
  /** 떠 있는 정도 (0 = 땅, 1 = 다 떠오름) */
  air = 0;
  /** 원이 커졌으므로 경기장 안에 다 들어오는 자리로 옮긴다 */
  _spawnHelper() {
    super._spawnHelper();
    const h = this.helper, r = TEACHER.r;
    h.r = r; h.stay = TEACHER.stay * TICK; h.guard = null;   // guard: 선물을 준 뒤 남은 보호 시간(틱)
    h.x = Math.min(W - r, Math.max(r, h.x)); h.y = Math.min(PLAY_BOTTOM - r, Math.max(r + 10, h.y));
  }

  /** 선물을 준 뒤에도 바로 떠나지 않고 guard초 동안 더 지켜 준다 */
  _updateHelper() {
    const h = this.helper;
    if (h && h.guard > 0) { h.t += 1; if (--h.guard === 0) { h.state = 'done'; h.fade = 45; } return; }
    super._updateHelper();
    if (h && h.state === 'done' && h.guard === null) { h.state = 'wait'; h.guard = TEACHER.guard * TICK; }
  }

  step(input) {
    if (this.helperShield() || this.air > 0) this.player.inv = Math.max(this.player.inv, 2);   // 원 안에서는, 그리고 떠 있는 동안은 부딪힘·총알·떨어지는 돌에 다치지 않는다
    super.step(input); if (this.over) return;
    const study = this.helperShield(), was = this.air; this.air = study ? Math.min(1, was + 1 / FLIGHT.up) : Math.max(0, was - 1 / FLIGHT.down);
    if (study && !was) this._ev({ k: 'lift', x: this.player.x, y: this.player.y });
    if (was && !this.air) { this.player.inv = Math.max(this.player.inv, FLIGHT.calm); this._ev({ k: 'land', x: this.player.x, y: this.player.y }); this._land(); }
    if (study) this._keepOut();
  }
  /** 땅에 내려앉는 순간 */
  _land() {}

  /** 내가 원 안에 있으면 적은 원 안에 들어오지 못하고, 이미 들어와 있으면 밀려난다 */
  _keepOut() {
    const h = this.helper;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i], R = h.r + e.r, x = e.x - h.x, y = e.y - h.y, d = Math.hypot(x, y);
      if (d >= R) continue;
      const a = d > 0.01 ? Math.atan2(y, x) : i * 2.4, to = Math.min(R, d + TEACHER.push);
      if (e.type === 'boss' && h.y + Math.sin(a) * R < BOSS_TOP) {   // 보스는 그 위로 올라갈 수 없으므로 옆으로 비켜선다
        const side = (x || W / 2 - h.x) < 0 ? -1 : 1, goal = h.x + side * Math.sqrt(Math.max(0, R * R - (BOSS_TOP - h.y) ** 2));
        e.x += Math.max(-TEACHER.push, Math.min(TEACHER.push, goal - e.x)); e.y = BOSS_TOP; continue;
      }
      e.x = h.x + Math.cos(a) * to; e.y = h.y + Math.sin(a) * to;
      if (this.tick % 14 === 0) this.fx.push({ x: h.x + Math.cos(a) * h.r, y: h.y + Math.sin(a) * h.r, t: 14, kind: 'block' });
    }
  }
}

/* 지금 어떤 표정을 지을지 정한다. 규칙(sim)은 읽기만 한다. */
import EchoSim from '../../src/sim.js';
import { blinkOf, FACE } from './faces.js';

const { TICK } = EchoSim;
/** 한 표정을 적어도 이만큼(1/60초)은 유지해서 얼굴이 정신없이 바뀌지 않게 한다 */
export const HOLD = 22;
/** 바로 바뀌어야 하는 표정 */
const AT_ONCE = new Set(['ouch', 'happy', 'star']);

/** 사람마다 하나: 표정을 부드럽게 이어 준다 */
export class Mood {
  constructor(seed = 0) { this.seed = seed; this.face = 'smile'; this.t = HOLD; }
  /** want: 짓고 싶은 표정. 셰이더에 줄 표정 번호와 눈 깜빡임을 돌려준다 */
  feel(want, now, dt) {
    this.t += dt;
    if (want !== this.face && (this.t >= HOLD || (AT_ONCE.has(want) && this.face !== 'ouch'))) { this.face = want; this.t = 0; }
    return [FACE[this.face], blinkOf(now, this.seed)];
  }
}

/** 돌아가며 짓기: [표정, 길이(ms)] 목록 */
const loop = (list) => { const all = list.reduce((s, [, d]) => s + d, 0); return (now) => { let t = now % all; for (const [f, d] of list) { if (t < d) return f; t -= d; } return list[0][0]; }; };
/** 별일 없을 때: 주로 웃고, 가끔 윙크하거나 눈을 지그시 감는다 */
const easy = loop([['smile', 3400], ['wink', 800], ['smile', 2900], ['calm', 1300], ['smile', 2600], ['happy', 1100]]);
export const idle = (now, seed = 0) => easy(now + seed * 2377);
/** 시작 화면에서는 여러 표정을 차례로 보여 준다 */
export const show = loop([['smile', 2200], ['wink', 1000], ['smile', 1200], ['happy', 1700], ['smile', 1000], ['star', 1600], ['calm', 1400], ['smile', 900], ['wow', 1100], ['brave', 1500]]);

/** 공부할 때: 책을 보다가 알겠다 싶으면 눈이 반짝인다 */
export const study = loop([['calm', 1100], ['smile', 800], ['star', 900], ['calm', 900], ['happy', 800]]);
/** 가르칠 때: 설명하고, 잘했다고 웃어 준다 */
export const teach = loop([['smile', 1200], ['happy', 900], ['wow', 500], ['smile', 1000], ['wink', 700]]);

/** 내 표정. s: {ouch, cheer, treat} 방금 있었던 일이 남은 시간, still: 가만히 서 있은 시간 */
export function heroFace(sim, s, still, now) {
  const p = sim.player;
  if (sim.over) return sim.result === 'dead' ? 'cry' : sim.result === 'clear' ? 'star' : 'happy';
  if (s.ouch > 0) return 'ouch';
  if (s.cheer > 0) return 'happy';
  if (s.treat > 0) return 'star';
  if (sim.helperShield?.()) return study(now);
  const near = (o, r) => Math.hypot(o.x - p.x, o.y - p.y) < r;
  if (sim.hazards.some((h) => h.state === 'warn' && near(h, (h.r || 40) + 26)) || sim.enemies.some((e) => e.warn && near(e, e.r + 70))) return 'wow';
  if (s.near > 0.45) return 'wow';   // 어둠이 바로 등 뒤에 있다
  if (s.near > 0.15 || p.hp < p.maxhp * 0.3) return 'worry';
  if (sim.bossAlive || sim.enemies.some((e) => !(e.calm > 0) && near(e, e.r + 74))) return 'brave';
  return still > 1.5 * TICK ? idle(now) : 'smile';
}
/** 에코 표정 */
export const echoFace = (ec, i, cheer, now) => (ec.inv > 0 ? 'ouch' : cheer > 0 ? 'happy' : idle(now, i + 3));
/** 다리를 다친 친구: 아파서 울먹이다가, 함께 걸으면 웃고, 보건실이 보이면 눈이 반짝인다 */
export const hurtFace = (es, t, left) => (es.state === 'fail' ? 'worry' : es.inv > 20 ? 'ouch' : t < 200 ? 'cry' : es.waiting ? 'worry' : left < 80 ? 'star' : left < 150 ? 'happy' : 'smile');
/** 도움을 기다리는 사람 */
export const rescueFace = (rs) => (rs.state !== 'wait' ? 'happy' : { child: 'cry', elder: 'worry' }[rs.kind] || (rs.t % 160 < 90 ? 'wow' : 'worry'));

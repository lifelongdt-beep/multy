/* 규칙이 알리는 사건 → 1편 효과음 이름 (null이면 소리 없음) */
const deed = { spot: 'deed', rescued: 'levelup', escortDone: 'levelup', gaugeFull: 'levelup', visitGift: 'levelup', rescueStart: 'heal', escortStart: 'heal', visitStart: 'heal' };
export const EVENTS = {
  shoot: 'shoot', dmg: 'hit', kill: (e) => (e.type === 'boss' ? 'bossDown' : 'kill'), gem: 'gem', levelup: 'levelup', hurt: 'hurt', nova: 'nova',
  echoDown: 'echoDown', heal: 'heal', drink: 'drink', banner: null, swarm: 'boss', boss: 'boss', phase: 'boss', helper: 'heal', helped: 'levelup',
  warm: null, deed: (e) => deed[e.what] || null, dropWarn: 'dropWarn', dropHit: 'dropHit', gotItem: null, autoPick: null, synergy: 'levelup',
  bump: 'hit', break: (e) => (e.dark ? null : 'kill'), lungeWarn: 'dropWarn', lunge: 'dropHit', throw: 'boss', caught: 'hurt', turn: 'nova',   // 추격전
  lift: 'heal', land: 'deed',   // 책을 타고 떠오르고 내려앉기
  train: null, trainPass: null,   // 학교에는 나오지 않음
};
export const soundOf = (ev) => { const s = EVENTS[ev.k]; return typeof s === 'function' ? s(ev) : s; };

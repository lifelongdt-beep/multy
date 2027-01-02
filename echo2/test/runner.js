/* 추격전을 달리는 간단한 봇: 어둠에서 떨어져 있고, 장애물의 틈을 찾고, 적과 총알을 피한다. skill이 낮을수록 늦게 반응한다 */
import EchoSim from '../../src/sim.js';
const { W, H } = EchoSim, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function runner(s, { study = false, help = false } = {}) {
  const p = s.player, top = s.run ? s.front() + (s.chaser.state === 'warn' ? 110 : 0) : 0; let dx = (W / 2 - p.x) / 500, dy = (clamp(top + 230, 300, 470) - p.y) / 90;
  for (const e of s.enemies) { const x = p.x - e.x, y = p.y - e.y, d = Math.hypot(x, y) || 1, R = 80 + e.r; if (d < R) { dx += x / d * (R - d) / 26; dy += y / d * (R - d) / 26; } }
  for (const b of s.ebullets) { const x = p.x - b.x, y = p.y - b.y, d = Math.hypot(x, y) || 1; if (d < 60) { dx += x / d * (60 - d) / 26; dy += y / d * (60 - d) / 26; } }
  for (const h of s.hazards) if (h.kind === 'drop' && h.state === 'warn') { const x = p.x - h.x, y = p.y - h.y, d = Math.hypot(x, y) || 1, R = h.r + 26; if (d < R) { dx += x / d * (R - d) / 12; dy += y / d * (R - d) / 12; } }
  if (p.y - top < 70) dy += 2;
  // 앞의 장애물: 가장 가까운 틈으로 비켜선다
  const next = (s.blocks || []).filter((b) => b.y + b.h / 2 > p.y - 12 && b.y - p.y < 190), row = next.length ? next.filter((b) => b.y < Math.min(...next.map((q) => q.y)) + 50) : [];
  if (row.some((b) => Math.abs(b.x - p.x) < b.w / 2 + 16)) {
    let best = null; for (let x = 14; x <= W - 14; x += 6) if (row.every((b) => Math.abs(b.x - x) > b.w / 2 + 18) && (best === null || Math.abs(x - p.x) < Math.abs(best - p.x))) best = x;
    if (best !== null) { dx = dx * 0.3 + Math.sign(best - p.x) * 2; if (Math.min(...row.map((b) => b.y - b.h / 2)) - p.y < 60) dy = Math.min(dy, -0.4); }
  }
  const to = (q, k) => { const x = q.x - p.x, y = q.y - p.y, d = Math.hypot(x, y) || 1; dx += x / d * k; dy += y / d * k; };
  if (study && s.helper && s.helper.state === 'wait' && s.helper.y < H - 20) to(s.helper, 2.2);
  const rs = s.deeds.rescue, es = s.deeds.escort;
  if (help && rs && rs.state === 'wait' && rs.y < H && Math.hypot(rs.x - p.x, rs.y - p.y) > 120) to(rs, 1); if (help && es && es.state === 'walk' && es.y < H && Math.hypot(es.x - p.x, es.y - p.y) > 90) to(es, 1.6);
  const d = Math.hypot(dx, dy); return d > 1 ? { dx: dx / d, dy: dy / d } : { dx, dy };
}

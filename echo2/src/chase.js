/* 추격전: 시험 불안이 뒤(화면 위)에서 쫓아오고, 나는 아래로 달린다.
 * 360×640 창은 그대로 두고 바닥의 것만 위로 흐르게 해서, 1편 규칙과 에코 기록(창 안의 자리)을 그대로 쓴다.
 * 길이 끝나면(run = false) 1편의 보스전으로 돌아간다. */
import EchoSim from '../../src/sim.js';
import { Sim } from './rules.js';

const { H, mulberry32, TICK, W } = EchoSim;
const CROWD = 70;       // 달리는 동안 한꺼번에 나와 있는 적의 상한
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * clamp(k, 0, 1);

/** 추격전에서 만지는 값 */
export const CHASE = {
  speed: [1.25, 2.3],   // 길이 흐르는 빠르기: 처음 → 마지막
  start: 90, stop: 150, // 달리기 시작하며 빨라지는 시간, 교문 앞에서 멈추는 시간(틱)
  rest: [84, 164],      // 어둠의 앞자락이 머무는 자리: 처음 → 마지막
  hurt: 34, study: 150, kind: 70,   // 다치면 이만큼 다가오고, 공부를 마치거나 좋은 일을 하면 이만큼 밀려난다
  grab: 0.28, grabMin: 24, back: 130,   // 잡혔을 때: 최대 체력의 몇 할을 잃는지, 어둠이 물러나는 거리
  lunge: 110, warn: 55, every: [12, 8], // 덮치는 거리, 예고(틱), 간격(초)
  drift: 0.45,          // 적은 길의 이만큼만 떠밀린다
  trail: [5, 9],        // 길 위에 줄지어 놓인 구슬 수: 처음 → 마지막
  gap: 84, row: [2.5, 1.85],   // 장애물 줄의 가장 좁은 틈, 줄 사이 시간(초)
  zones: [['class', 0], ['hall', 14], ['yard', 60]],   // 구간과 시작하는 때(초)
};
/** 풍경 한 조각의 길이 (track.js도 이 길이로 만든다) */
export const SPAN = 480;
/** 장애물: 가로·세로(게임 좌표), 단단함, 굴러다니는 빠르기 */
export const BLOCKS = {
  desk: { w: 54, h: 32, hp: 5 }, shelf: { w: 96, h: 32, hp: 9 },
  locker: { w: 92, h: 34, hp: 10 }, bin: { w: 34, h: 32, hp: 4 }, cart: { w: 46, h: 34, hp: 6, roll: 0.7 },
  vault: { w: 62, h: 34, hp: 7 }, bench: { w: 96, h: 28, hp: 9 }, balls: { w: 44, h: 38, hp: 6, roll: 0.9 },
};
const KINDS = { class: { small: ['desk'], wide: ['shelf'], roll: ['desk'] }, hall: { small: ['bin'], wide: ['locker'], roll: ['cart'] }, yard: { small: ['vault'], wide: ['bench'], roll: ['balls'] } };
const AHEAD = H + 120;  // 새 장애물이 놓이는 줄 (화면 밖)
const BODY = 3;         // 장애물에 닿는 몸집은 맞는 몸집보다 조금 크다
const LOW = -90;        // 어둠이 가장 멀리 물러났을 때
const BESIDE = 50, EDGE = 48;   // 날 때 선생님은 내 옆 이만큼 떨어진 자리에서, 벽에서는 EDGE보다 안쪽에서 난다

export class Chase extends Sim {
  constructor(opts) {
    super(opts);
    this.due = this.world.boss.times[0] * TICK;   // 길이 끝나고 대결이 시작되는 때
    this.run = true; this.v = 0; this.dist = 0; this.blocks = []; this.toss = 0; this.crng = mulberry32((this.seed ^ 0xC4A5E) >>> 0);
    this.chaser = { x: W / 2, y: LOW, reach: 0, push: 0, state: 'run', t: 0, next: 13 * TICK, turn: 0 };
    this.zones = [{ from: -1e9, kind: CHASE.zones[0][0] }]; this.rowGap = 330; this.bumpT = 0; this.grabbed = false;
  }

  /** 어둠의 앞자락 (이 위는 어둠 속) */
  front() { return this.chaser.y + this.chaser.reach; }
  /** 아무 일 없을 때 앞자락이 머무는 자리. 갈수록 가까워진다 */
  rest() { return lerp(CHASE.rest[0], CHASE.rest[1], this.tick / this.due); }
  /** 길 위의 자리(지나온 길 + 창 안의 y)가 어느 구간인가 */
  zoneAt(u) { let k = this.zones[0].kind; for (const z of this.zones) if (u >= z.from) k = z.kind; return k; }
  /** 교문이 있는 창 안의 y. 길이 멈출 때 창 바로 아래에 온다 */
  gate() { const n = Math.max(0, this.due - this.tick), k = Math.min(n, CHASE.stop); return H + 14 + CHASE.speed[1] * (k * (k + 1) / 2 / CHASE.stop + n - k); }

  _pace(t) {
    const left = this.due - t, [a, b] = CHASE.speed;
    if (left <= CHASE.stop) return b * Math.max(0, left) / CHASE.stop;   // 교문 앞에서는 정해진 만큼만 간다
    const k = clamp(t / CHASE.start, 0, 1); return lerp(a, b, t / (this.due - CHASE.stop)) * k * k * (3 - 2 * k);
  }

  step(input) {
    if (this.over || !this.run) { super.step(input); return; }
    const t = this.tick, helped = this.helped, done = this.deeds.done; this.v = this._pace(t);
    for (const [kind, sec] of CHASE.zones) if (sec && t === sec * TICK) this.zones.push({ from: Math.ceil((this.dist + AHEAD) / SPAN) * SPAN, kind });
    if (t === this.due - CHASE.stop && this.helper) this._dismiss();
    super.step(input);
    if (this.over || !this.run) return;
    const c = this.chaser; if (this.helped > helped) c.push -= CHASE.study; if (this.deeds.done > done) c.push -= CHASE.kind;
    this._flow(); this._rows(t); this._solid(); this._attack(t); this._hunt();
  }

  /* ---------- 길 ---------- */
  /** 바닥에 놓인 것은 모두 길과 함께 위로 흐른다 */
  _flow() {
    const v = this.v, p = this.player, d = this.deeds, F = this.front(); this.dist += v;
    for (const list of [this.gems, this.hazards, d.spots, this.fx]) for (const o of list) o.y -= v;
    this.gems = this.gems.filter((g) => g.y > F - 6); d.spots = d.spots.filter((s) => s.y > F - 6); this.bullets = this.bullets.filter((b) => b.y > F - 10);
    for (const b of this.blocks) { b.y -= v; if (b.vx) { b.x += b.vx; if (b.x < b.w / 2 || b.x > W - b.w / 2) { b.vx = -b.vx; b.x = clamp(b.x, b.w / 2, W - b.w / 2); } } if (b.flash > 0) b.flash -= 1; }
    this.blocks = this.blocks.filter((b) => b.y + b.h / 2 > F - 4 || (this._smash(b, true), false));
    const h = this.helper; if (h && this.helperShield()) this._glide(h); else if (h) { h.y -= v; if (h.state === 'wait' && h.y < F + 24) this._dismiss(); }

    const rs = d.rescue; if (rs) { rs.y -= v; if (rs.state === 'wait' && rs.y < F + 44) { rs.state = 'gone'; rs.fade = 24; for (const e of rs.guards) e.guard = null; this._ev({ k: 'deed', what: 'rescueLeft' }); } if (rs.state === 'gone') rs.y = Math.max(rs.y, F + 30); }
    const es = d.escort; if (es) {   // 곁에 있으면 함께 달리고, 떨어지면 길에 떠밀려 뒤로 처진다
      if (es.state === 'walk' && !es.waiting) es.y += clamp(p.y - es.y, -1.2, 1.2); else es.y -= v;
      if (es.state === 'walk' && es.y < F + 16) es.hp = 0; if (es.state === 'fail') es.y = Math.max(es.y, F + 30);
    }
    for (const a of this.allies) a.y = Math.max(F + 34, a.y - v * 0.3);   // 도와준 사람은 잠깐 함께 달리다가 옆으로 빠진다
    for (const e of this.enemies) { e.y -= v * (rs && e.guard === rs && rs.state === 'wait' ? 1 : CHASE.drift); }
    for (let i = this.enemies.length - 1; i >= 0; i--) { const e = this.enemies[i]; if (e.y + e.r * 0.5 < F) { this.fx.push({ x: e.x, y: e.y, t: 16, kind: 'vanish' }); this.enemies[i] = this.enemies[this.enemies.length - 1]; this.enemies.pop(); } }
    for (const ec of this.echoes) if (ec.alive && !ec.down && !ec.inv && ec.y < F) this._hurtEcho(ec, 99);
    if (this.toss > 0.3) { p.y = Math.min(H - p.r, p.y + this.toss * 0.55); this.toss *= 0.85; } else this.toss = 0;
  }

  /** 공부하는 동안: 선생님과 내가 책을 타고 길 위를 나란히 날아간다. 길은 발밑으로 계속 흐르고, 선생님은 내가 가는 쪽으로 따라온다 */
  _glide(h) {
    const p = this.player; h.side = p.x < 90 ? 1 : p.x > W - 90 ? -1 : h.side || (h.x < p.x ? -1 : 1);
    h.x += clamp((clamp(p.x + h.side * BESIDE, EDGE, W - EDGE) - h.x) * 0.2, -4, 4); h.y += clamp((clamp(p.y - 6, EDGE + 10, H - EDGE) - h.y) * 0.2, -4, 4);
  }
  /** 내려앉는 자리의 장애물은 부서진다 */
  _land() { const p = this.player, R = p.r + BODY + 6; if (this.run) this.blocks = this.blocks.filter((b) => Math.abs(b.x - p.x) > b.w / 2 + R || Math.abs(b.y - p.y) > b.h / 2 + R || (this._smash(b), false)); }

  /** 길 위의 선생님이 자리를 뜬다 */
  _dismiss() { const h = this.helper; if (h.state !== 'wait') return; h.state = 'gone'; h.guard = 0; h.fade = 30; }

  /* ---------- 장애물 ---------- */
  _block(kind, x, y, vx = 0) { const b = BLOCKS[kind], hp = b.hp * this._hpScale(); this.blocks.push({ kind, x, y, w: b.w, h: b.h, hp, maxhp: hp, vx, flash: 0, id: this.blocks.seq = (this.blocks.seq || 0) + 1 }); }

  /** 앞쪽에 장애물 한 줄. 어떤 줄에도 CHASE.gap보다 넓은 틈이 있다 */
  _rows(t) {
    if (t > this.due - CHASE.stop - 260 || (this.rowGap -= this.v) > 0) return;
    const r = this.crng, y = AHEAD, near = (o, d) => o && o.state === 'wait' && Math.abs(o.y - y) < d;
    if (near(this.helper, 150) || near(this.deeds.rescue, 120)) { this.rowGap = 30; return; }   // 선생님과 도움이 필요한 사람 둘레는 비워 둔다
    let way = null;   // 구슬 줄이 지나갈 자리 (장애물 사이 틈)
    const k = KINDS[this.zoneAt(this.dist + y)], prog = t / this.due, pick = (l) => l[Math.floor(r() * l.length)], put = (kind, x, vx) => this._block(kind, x, y + (r() - 0.5) * 18, vx), roll = r();
    if (prog > 0.14 && roll < 0.24) { const kind = pick(k.roll), v = BLOCKS[kind].roll || 0.5; put(kind, 60 + r() * (W - 120), (r() < 0.5 ? -1 : 1) * v * (0.8 + 0.5 * prog)); }
    else if (roll < lerp(0.72, 0.4, prog)) {   // 하나나 둘
      const kind = pick(r() < 0.5 ? k.small : k.wide), w = BLOCKS[kind].w, x = w / 2 + r() * (W - w); put(kind, x);
      if (r() < 0.55) { const two = pick(k.small), q = BLOCKS[two].w / 2, room = [[q, x - w / 2 - CHASE.gap - q], [x + w / 2 + CHASE.gap + q, W - q]].filter(([a, b]) => b > a); if (room.length) { const [a, b] = pick(room); put(two, a + r() * (b - a)); } }
    } else {   // 벽: 틈 하나만 남기고 막는다
      const g = way = CHASE.gap / 2 + 8 + r() * (W - CHASE.gap - 16), half = lerp(56, CHASE.gap / 2, prog);
      for (const s of [-1, 1]) for (let edge = g + s * half; ;) {
        const room = s < 0 ? edge : W - edge, kind = [pick(k.wide), pick(k.small)].filter((n) => BLOCKS[n].w <= room + 20)[r() < 0.3 ? 1 : 0] || k.small.find((n) => BLOCKS[n].w <= room + 20); if (!kind) break;
        put(kind, edge + s * BLOCKS[kind].w / 2); edge += s * (BLOCKS[kind].w + 5);
      }
    }
    this.rowGap = this.v * TICK * lerp(CHASE.row[0], CHASE.row[1], prog) * (0.85 + 0.3 * r()) + 30;
    // 구슬 줄: 틈을 지나 다음 줄 쪽으로 휘어지며 이어진다
    const n = Math.round(lerp(CHASE.trail[0], CHASE.trail[1], prog)), from = way ?? 40 + r() * (W - 80), bend = (r() - 0.5) * 150, step = Math.min(24, (this.rowGap - 50) / n);
    for (let i = 0; i < n; i++) { const x = clamp(from + bend * Math.sin(i / n * Math.PI / 2), 16, W - 16), q = y + 26 + i * step; if (!this.blocks.some((b) => Math.abs(b.x - x) < b.w / 2 + 8 && Math.abs(b.y - q) < b.h / 2 + 8)) this.gems.push({ x, y: q, v: 1 }); }
  }

  /** 장애물은 나를 막고 밀며(떠 있을 때는 발밑으로 지나간다), 총알은 장애물에 막힌다 */
  _solid() {
    const p = this.player, R = p.r + BODY; if (this.bumpT > 0) this.bumpT -= 1;
    if (!this.air) for (const b of this.blocks) {
      const l = b.x - b.w / 2, r = b.x + b.w / 2, u = b.y - b.h / 2, d = b.y + b.h / 2, x = p.x - clamp(p.x, l, r), y = p.y - clamp(p.y, u, d), q = Math.hypot(x, y); if (q >= R) continue;
      if (q > 0.01) { p.x += x / q * (R - q); p.y += y / q * (R - q); }
      else { const out = [[p.x - l + R, -1, 0], [r - p.x + R, 1, 0], [p.y - u + R, 0, -1], [d - p.y + R, 0, 1]].sort((a, c) => a[0] - c[0])[0]; p.x += out[1] * out[0]; p.y += out[2] * out[0]; }   // 안에 들어갔으면 가까운 변으로
      if (this.bumpT === 0) { this._ev({ k: 'bump', x: p.x, y: p.y }); this.chaser.push += 4; } this.bumpT = 40;
      if (p.x < p.r) { p.x = p.r; p.y = Math.min(p.y, u - R); } else if (p.x > W - p.r) { p.x = W - p.r; p.y = Math.min(p.y, u - R); }   // 벽과 장애물 사이에 끼면 뒤로 밀린다
    }
    p.x = clamp(p.x, p.r, W - p.r); p.y = clamp(p.y, p.r, H - p.r);
    if (!this.blocks.length) return;
    const hit = (o, m) => this.blocks.find((b) => Math.abs(o.x - b.x) < b.w / 2 + m && Math.abs(o.y - b.y) < b.h / 2 + m);
    this.bullets = this.bullets.filter((q) => { const b = hit(q, 2); if (!b) return true; b.hp -= q.dmg; b.flash = 5; return false; });
    this.ebullets = this.ebullets.filter((q) => !hit(q, 0));   // 뒤에 숨으면 적의 총알도 막아 준다
    for (const e of this.enemies) { if (e.type === 'boss' || e.guard) continue; const b = hit(e, e.r * 0.6); if (b) e.x += (e.x < b.x ? -1 : 1) * 1.6; }
    this.blocks = this.blocks.filter((b) => b.hp > 0 || (this._smash(b), false));
  }
  _smash(b, dark = false) {
    this._ev({ k: 'break', x: b.x, y: b.y, kind: b.kind, dark });
    if (!dark) for (let i = 0; i < 2; i++) this.gems.push({ x: b.x + (this.crng() - 0.5) * b.w * 0.6, y: b.y + (this.crng() - 0.5) * 16, v: 1 });
  }
  /** 적이 없거나 장애물이 코앞이면 장애물을 쏜다 */
  _nearest(x, y, range) {
    const e = super._nearest(x, y, range), d = e ? Math.hypot(e.x - x, e.y - y) : 1e9; let best = null, near = e ? Math.min(90, d * 0.6) : Math.min(range, 210);
    for (const b of this.blocks) { const q = Math.hypot(b.x - x, b.y - y); if (b.y > y - 10 && b.y < H + 20 && q < near) { near = q; best = b; } }
    return best || e;
  }

  /* ---------- 쫓아오는 보스 ---------- */
  /** 가끔 덮치거나 시험지를 던진다. 덮치기는 빨간 띠로 먼저 알린다 */
  _attack(t) {
    const c = this.chaser, free = !this.helperShield(); c.t += 1;
    if (c.state === 'run') {
      if (t < c.next || t > this.due - CHASE.stop) return; if (!free) { c.next = t + 2 * TICK; return; }
      c.t = 0; c.turn += 1; if (c.turn % 2) { c.state = 'warn'; this._ev({ k: 'lungeWarn' }); } else { c.state = 'throw'; this._ev({ k: 'throw' }); }
    } else if (c.state === 'warn') { if (!free) c.state = 'back'; else if (c.t >= CHASE.warn) { c.state = 'lunge'; c.t = 0; this._ev({ k: 'lunge' }); } }
    else if (c.state === 'lunge') { c.reach = CHASE.lunge * Math.min(1, c.t / 12) ** 0.7; if (c.t >= 24 || !free) c.state = 'back'; }
    else if (c.state === 'throw') {
      const p = this.player; if (c.t % 14 === 0) { const x = clamp(c.x + (c.t / 14 - 2) * 46, 20, W - 20), y = this.front() + 6; this._ebullet(x, y, Math.atan2(p.y - y, p.x - x), 2.5, 5); }
      if (c.t >= 42) c.state = 'back';
    } else { c.reach = Math.max(0, c.reach - 2.6); if (c.reach === 0) { c.state = 'run'; c.next = t + lerp(CHASE.every[0], CHASE.every[1], t / this.due) * TICK * (0.85 + 0.3 * this.crng()); } }
  }
  /** 어둠이 다가오고 물러난다. 닿으면 잡힌다 */
  _hunt() {
    const c = this.chaser, p = this.player, h = this.helper, safe = this.helperShield(), rest = this.rest();
    c.x += (clamp(p.x, 90, W - 90) - c.x) * 0.03; const k = c.push * 0.12; c.y += k; c.push -= k;
    if (safe) { const edge = h.y - h.r - 14 - c.reach; if (c.y > edge) c.y = Math.max(edge, c.y - 4); }   // 공부하는 동안은 원 밖에서 기다린다
    else if (c.y < rest) c.y += Math.min(rest - c.y, this.tick < 4 * TICK ? 1 : 0.45); else c.y -= Math.min(c.y - rest, 0.16);
    c.y = clamp(c.y, LOW, 380);
    if (safe || p.inv > 0 || p.y - p.r >= this.front()) return;
    this.grabbed = true; this._hurtPlayer(Math.max(CHASE.grabMin, p.maxhp * CHASE.grab), true); this.grabbed = false;
    p.inv = 100; c.push = -CHASE.back; if (c.state !== 'run') c.state = 'back'; this.toss = 16; this._ev({ k: 'caught', x: p.x, y: p.y });
    this.blocks = this.blocks.filter((b) => Math.abs(b.x - p.x) > 90 + b.w / 2 || Math.abs(b.y - p.y) > 120 || (this._smash(b), false));   // 끼지 않도록 가까운 장애물은 부서진다
  }
  _hurtPlayer(dmg, raw) { super._hurtPlayer(dmg, raw); if (this.run && !this.grabbed) this.chaser.push += CHASE.hurt; }

  /* ---------- 1편이 내보내는 것들의 자리를 길에 맞춘다 ---------- */
  /** 적은 앞(아래)에서 많이, 앞쪽 옆에서 조금 나온다 */
  _spawn(wave) {
    if (!this.run) { super._spawn(wave); return; }
    const r = this.rng; for (let n = r() < 0.45 ? 2 : 1; n > 0 && this.enemies.length < CROWD; n--) { const side = r(); if (side < 0.7) this._make(this._pickType(wave.w), 16 + r() * (W - 32), H + 70 + r() * 30); else this._make(this._pickType(wave.w), side < 0.85 ? -12 : W + 12, H * (0.45 + 0.5 * r())); }
  }
  _ring(s) {
    if (!this.run) { super._ring(s); return; }
    for (let i = 0; i < s.n && this.enemies.length < CROWD; i++) this._make(s.type, (i + 0.5) / s.n * W, H + 80 + (i % 2) * 34);   // 앞에서 한 줄로 몰려온다
    this._ev({ k: 'banner', text: '⚠ ' + s.text, hint: true }); this._ev({ k: 'swarm' });
  }
  _spawnLogic(t) {
    const n = this.hazards.length; super._spawnLogic(t);
    if (this.run) for (const h of this.hazards.slice(n)) if (h.kind === 'drop') h.y = Math.min(H + 40, h.y + this.v * h.warn);   // 흘러가 나를 지날 때 떨어지도록 앞에 놓는다
  }
  _spawnHelper() {
    super._spawnHelper(); if (!this.run) return;
    const h = this.helper; h.y = H + h.r + 30; h.stay = 1e9; this.blocks = this.blocks.filter((b) => Math.abs(b.y - h.y) > h.r + b.h || Math.abs(b.x - h.x) > h.r + b.w / 2);
  }
  _updateDeeds(t) {
    const d = this.deeds, rs = d.rescue, es = d.escort; super._updateDeeds(t); if (!this.run) return;
    if (d.rescue && d.rescue !== rs) { const q = d.rescue, up = H + 70 - q.y; q.x = clamp(q.x, 80, W - 80); for (const g of q.guards) { g.x = q.x + Math.cos(g.gAng) * 34; g.y += up; } q.y += up; this.blocks = this.blocks.filter((b) => Math.abs(b.y - q.y) > 90); }
    if (d.escort && d.escort !== es) d.escort.y = H + 50;
    for (const s of d.spots) if (!s.ahead) { s.ahead = true; s.y = H + 40; s.t = 30 * TICK; }
  }
  _make(type, x, y, idx) {
    if (type === 'boss' && this.run) {   // 돌아서서 맞선다
      const c = this.chaser; this.run = false; this.v = 0; this.toss = 0; for (const b of this.blocks) this._smash(b, true); this.blocks = []; this.player.inv = Math.max(this.player.inv, 70);
      x = clamp(c.x, 70, W - 70); y = clamp(c.y - 10, 60, 220); this._ev({ k: 'turn', x, y });
    }
    super._make(type, x, y, idx);
  }
}

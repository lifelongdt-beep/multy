/* 규칙(1편 sim)의 상태를 읽어 3D로 옮긴다. 규칙의 값은 절대 바꾸지 않는다. */
import { Color, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry } from 'three';
import EchoSim from '../../src/sim.js';
import { S, toWorld } from './coords.js';
import { ENEMY, PERSON, ITEM, BURST } from './models.js';
import { Pool } from './pool.js';
import { Decals } from './decals.js';
import { createClassroom } from './classroom.js';

const { W, H, TICK, TUNING } = EchoSim;
const WHITE = new Color(1, 1, 1), FLASH = new Color(1.9, 1.9, 1.9), CALM = new Color(1.25, 0.85, 1.05), HURT = new Color(3, 1.2, 1.2), tint = new Color();
const BULLET = ['#ffd84d', '#ff9f43', '#ff6f91', '#c77dff', '#5ec8ff', '#3ddc97'].map((c) => new Color(c)), CRIT = new Color('#fff3a0'), ECHO = new Color('#8fe3ff');
const PERSON_S = 52 / 2.6 * S;   // 사람 키를 게임 좌표 52로
const LEAN = -0.5;               // 위에서 내려다봐도 얼굴이 보이게 몸을 뒤로 젖힘
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** 밝은 곳과 어두운 곳이 부드러운 장난감 재질 + 테두리 빛(rim) */
export function toyMaterial(rim, opts = {}) {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0, ...opts });
  m.userData.rim = { value: rim }; m.userData.rimMax = rim;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRim = m.userData.rim;
    sh.fragmentShader = 'uniform float uRim;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.0, 0.95, 0.85) * uRim * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);');
  };
  return m;
}

const FX = {
  pop: (d, f) => d.ring(f.x, f.y, 18 - f.t, 2, '#ffffff', f.t / 14),
  block: (d, f) => d.ring(f.x, f.y, 4 + (14 - f.t), 2.5, '#ffe58a', f.t / 14),
  hurt: (d, f) => d.ring(f.x, f.y, 30 - f.t, 5, '#ff4d6d', f.t / 10),
  vanish: (d, f) => d.ring(f.x, f.y, 24 - f.t, 3, '#6fe8ff', f.t / 30),
  echoUp: (d, f) => d.ring(f.x, f.y, 4 + f.t * 0.8, 3, '#6fe8ff', f.t / 20),
  nova: (d, f) => d.ring(f.x, f.y, (f.r || 90) * (1 - f.t / 24), 6, '#ffd34d', f.t / 24 + 0.15),
  deed: (d, f) => d.ring(f.x, f.y, 28 - f.t, 3, '#ff8cc0', f.t / 20),
};
export const FX_KINDS = Object.keys(FX);

export class View {
  constructor(scene) {
    this.materials = { room: toyMaterial(0, { roughness: 0.8 }), toy: toyMaterial(0.35), hero: toyMaterial(0.9), echo: toyMaterial(1.1, { color: '#8fd8ff', emissive: '#1d7fe0', emissiveIntensity: 0.45, transparent: true, opacity: 0.5 }), shiny: toyMaterial(0.5, { roughness: 0.25, emissive: '#ffffff', emissiveIntensity: 0.12 }) };
    const m = this.materials, glow = (order) => new MeshBasicMaterial({ vertexColors: false, toneMapped: false, fog: false, depthTest: order < 9 }), lit = new MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false });
    this.room = createClassroom(m.room); scene.add(this.room.group);
    this.pools = [];
    const pool = (geo, mat, cap, o) => { const p = new Pool(scene, geo, mat, cap, o); this.pools.push(p); return p; };
    this.contact = new Decals(scene, 400, { height: 0.5, order: 1 });       // 발밑 어둠 (구석 음영 스위치)
    this.floor = new Decals(scene, 260, { height: 0.8, order: 2 });
    this.danger = new Decals(scene, 40, { height: 1, order: 8, onTop: true });
    this.enemy = {}; for (const t in ENEMY) this.enemy[t] = pool(ENEMY[t](), m.toy, t === 'boss' ? 2 : 260, { shadow: true });
    this.person = {}; for (const k in PERSON) this.person[k] = pool(PERSON[k](), k === 'kid' ? m.hero : m.toy, 8, { shadow: true });
    this.echo = pool(PERSON.kid(), m.echo, 10, { order: 3 });
    this.item = {};
    for (const k of ['milk', 'litter', 'pot', 'toy', 'gift']) this.item[k] = pool(ITEM[k](), m.toy, 12, { shadow: true });
    this.item.gem = pool(ITEM.gem(), m.shiny, 400);
    for (const k of ['anger', 'heart', 'bang', 'arrow', 'orb']) this.item[k] = pool(ITEM[k](), lit, k === 'orb' ? 80 : 120, { order: 4 });
    this.bullet = pool(ITEM.pencil(), lit, 500);
    this.shotOut = pool(new SphereGeometry(1, 10, 8), glow(9), 320, { order: 9 }); this.shotIn = pool(new SphereGeometry(1, 8, 6), glow(10), 320, { order: 10 });
    this.bits = pool(ITEM.cube(), lit, 260);
    this.reset();
  }

  reset() {
    this.seen = new WeakMap(); this.particles = []; this.waves = []; this.ghost = null; this.shake = 0; this.cheer = 0;
    this.hero = { x: null, y: null, yaw: 0, walk: 0 }; this.echoPose = [];
  }

  burst(x, y, color, n, power = 1, kind = 'cube') {
    const c = new Color(color);
    for (let i = 0; i < n && this.particles.length < 240; i++) {
      const a = Math.random() * Math.PI * 2, v = (0.6 + Math.random() * 1.6) * power;
      this.particles.push({ x, y, h: 12, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vh: (1.6 + Math.random() * 2) * power, t: 0, max: 26 + Math.random() * 16, s: (1.6 + Math.random() * 2) * Math.sqrt(power), c, kind });
    }
  }

  /** 규칙이 알린 사건 중 눈에 보이는 것 */
  event(ev, sim) {
    switch (ev.k) {
      case 'kill':
        if (ev.type === 'boss') { this.ghost = { x: ev.x, y: ev.y, r: ev.r, t: 0 }; this.shake = 10; } else this.burst(ev.x, ev.y, BURST[ev.type] || '#ffffff', 7);
        break;
      case 'hurt': this.shake = Math.max(this.shake, 6); break;
      case 'nova': this.waves.push({ x: sim.player.x, y: sim.player.y, r: EchoSim.derive(sim.player.stats, sim.bonus).novaR, t: 0, c: '#ffd34d' }); break;
      case 'boss': case 'phase': this.shake = Math.max(this.shake, 8); break;
      case 'dropHit': this.shake = Math.max(this.shake, 4); this.burst(ev.x, ev.y, '#ff6a4d', 14, 1.2); this.waves.push({ x: ev.x, y: ev.y, r: TUNING.dropR * 1.5, t: 0, c: '#ff8a5c' }); break;
      case 'warm': this.waves.push({ x: ev.x, y: ev.y, r: ev.r, t: 0, c: '#ffb3d4' }); break;
      case 'helped': this.cheer = 50; this.burst(ev.x, ev.y, '#ff6fa3', 8, 0.9, 'heart'); break;
      case 'drink': case 'heal': this.burst(sim.player.x, sim.player.y, '#7dffb2', 8, 0.7); break;
      case 'levelup': this.waves.push({ x: sim.player.x, y: sim.player.y, r: 46, t: 0, c: '#7dffb2' }); break;
      case 'deed': if (ev.x !== undefined && ['spot', 'rescued', 'escortDone', 'visitGift', 'allyBye'].includes(ev.what)) this.burst(ev.x, ev.y, '#ff6fa3', ev.what === 'spot' ? 4 : 9, 0.8, 'heart'); break;
      default: break;
    }
  }

  /** 걸을 때 통통 튀고 가는 쪽을 바라보는 자세 */
  _walk(pose, x, y, dt) {
    if (pose.x !== null && pose.x !== undefined) {
      const dx = x - pose.x, dy = y - pose.y, v = Math.hypot(dx, dy);
      if (v > 0.15) { const to = Math.atan2(dx, dy); let d = to - pose.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); pose.yaw += d * Math.min(1, 0.22 * dt); pose.walk += 0.3 * dt; }
      else { pose.walk = 0; let d = Math.atan2(Math.sin(-pose.yaw), Math.cos(-pose.yaw)); pose.yaw += d * Math.min(1, 0.06 * dt); }   // 서 있으면 천천히 앞을 본다
    }
    pose.x = x; pose.y = y;
    return { h: Math.abs(Math.sin(pose.walk)) * 5, roll: Math.sin(pose.walk) * 0.12 };
  }

  _person(kind, x, y, yaw, h = 0, roll = 0, size = 1, color = WHITE) {
    this.person[kind].add(toWorld(x, y, h), PERSON_S * size, yaw, LEAN, roll, color);
    this.contact.blob(x, y, 15 * size, '#2a1608', 0.5 * size);
  }

  /** now: 실제 시각(ms), dt: 지난 시간(1/60초 단위) */
  sync(sim, now, dt) {
    for (const p of this.pools) p.begin();
    for (const d of [this.contact, this.floor, this.danger]) d.begin();
    const p = sim.player, toPlayer = (x, y) => Math.atan2(p.x - x, p.y - y), fl = this.floor, add = (k, x, y, h, s, ...r) => this.item[k].add(toWorld(x, y, h), s * S, ...r);

    // 나
    const pose = this._walk(this.hero, p.x, p.y, dt), pulse = 0.5 + 0.5 * Math.sin(now / 200);
    if (this.cheer > 0) { this.cheer -= dt; pose.h = Math.abs(Math.sin(now / 90)) * 12; }
    const blink = p.inv > 0 && Math.floor(p.inv / 5) % 2;
    this._person('kid', p.x, p.y, this.hero.yaw, pose.h, pose.roll, 1, blink ? HURT : WHITE);
    fl.ring(p.x, p.y, 19 + 4 * pulse, 4, '#5dffa0', 0.95); add('arrow', p.x, p.y - 20, 56 + 2 * pulse, 4, now / 500, 0, 0, tint.set('#7dffb2'));
    if (sim.cheer > 0) { const a = Math.min(1, sim.cheer / 60); fl.ring(p.x, p.y, 28, 3, '#ff8cc0', 0.8 * a); for (let k = 0; k < 2; k++) { const g = now / 400 + k * Math.PI; add('heart', p.x + Math.cos(g) * 22, p.y + Math.sin(g) * 22, 26, 4 * a, 0); } }

    // 에코
    sim.echoes.forEach((ec, i) => {
      if (!ec.alive || ec.down > 0) { if (this.echoPose[i]) this.echoPose[i].x = null; return; }
      const q = this.echoPose[i] || (this.echoPose[i] = { x: null, y: null, yaw: 0, walk: i }), w = this._walk(q, ec.x, ec.y, dt);
      this.echo.add(toWorld(ec.x, ec.y, w.h), PERSON_S * 0.92 * (ec.inv > 0 && Math.floor(ec.inv / 4) % 2 ? 0.85 : 1), q.yaw, LEAN, w.roll);
      fl.ring(ec.x, ec.y, 14, 2, '#6fd6ff', 0.45);
    });

    // 방해 요소
    const life = TUNING.enemyLifeSec * TICK, fade = TUNING.enemyFadeTicks;
    for (const e of sim.enemies) {
      let m = this.seen.get(e); if (!m) this.seen.set(e, m = { t: 0, k: Math.random() * 6 });
      m.t += dt;
      const boss = e.type === 'boss', out = Math.max(0, -e.x, e.x - W, -e.y, e.y - H);   // 벽 밖에서 들어올 때는 작게 시작
      let s = e.r * (boss ? 1.4 : 1.75) * clamp(m.t / 10, 0.05, 1) * (boss ? 1 : clamp(1 - (out - 10) / 30, 0.01, 1));
      if (!boss && e.age > life - fade) s *= Math.max(0.35, (life - e.age) / fade);
      const beat = now / (boss ? 420 : 130) + m.k, hop = boss ? 5 + Math.sin(beat) * 4 : e.type === 'hw' ? 0 : e.type === 'alarm' ? 6 + Math.sin(beat / 2) * 3 : e.calm > 0 ? 0 : Math.abs(Math.sin(beat)) * 4;
      const squash = boss || e.type === 'hw' ? Math.sin(beat / (boss ? 1 : 1.5)) * 0.06 : 0, shiver = e.warn ? Math.sin(now / 18) * 0.12 : 0;
      this.enemy[e.type in this.enemy ? e.type : 'test'].add(toWorld(e.x, e.y, hop), [s * S * (1 + squash), s * S * (1 - squash), s * S * (1 + squash)], toPlayer(e.x, e.y) * 0.45, LEAN, shiver, e.flash > 0 ? FLASH : e.calm > 0 ? CALM : WHITE);
      this.contact.blob(e.x, e.y, s * 1.15, '#2a1608', 0.5);
      if (out < 10) fl.ring(e.x, e.y, s + 2, boss ? 3.5 : 2, '#ff4d62', boss ? 0.9 : 0.75);
      if (e.warn) this.danger.ring(e.x, e.y, e.r + 12, 3, '#ff3b4e', 0.95);
      if (e.calm > 0) add('heart', e.x, e.y, s * 2.2 + 8, 4.5 * Math.min(1, e.calm / 30), 0);
    }
    if (this.ghost) {   // 보스 극복 순간: 부풀었다가 반짝이며 사라진다
      const g = this.ghost; g.t += dt;
      if (g.t < 40) { const k = g.r * 1.4 * (1 + Math.sin(g.t / 40 * Math.PI * 0.6) * 0.4) * S; this.enemy.boss.add(toWorld(g.x, g.y, 6 + g.t * 0.3), k, Math.sin(g.t * 1.3) * 0.25, LEAN, 0, Math.floor(g.t / 4) % 2 ? FLASH : WHITE); }
      else { for (const c of ['#9a80ff', '#ffe066', '#ffffff']) this.burst(g.x, g.y, c, 26, 2.4); this.waves.push({ x: g.x, y: g.y, r: 190, t: 0, c: '#ffe066' }); this.shake = 12; this.ghost = null; }
    }

    // 선생님과 상담 구역
    const hp = sim.helper;
    if (hp) {
      const a = hp.state === 'wait' ? 1 : clamp(hp.fade / 25, 0, 1), bye = hp.state !== 'wait';
      fl.ring(hp.x, hp.y, hp.r, sim.helperShield() ? 5 : 3, '#ffd34d', a, 1, 0.28);
      if (hp.prog > 0 && !bye) fl.ring(hp.x, hp.y, hp.r - 6, 5, '#2fe08a', 1, hp.prog / hp.need);
      this._person('teacher', hp.x, hp.y, toPlayer(hp.x, hp.y) * 0.5, bye ? Math.abs(Math.sin(now / 110)) * 7 : Math.sin(now / 300) * 1.5 + 1.5, bye ? Math.sin(now / 110) * 0.12 : 0, 1.1 * Math.max(0.05, a));
      if (hp.state === 'done') add('heart', hp.x, hp.y, 64, 7 * a, 0);
    }

    // 도움이 필요한 사람들
    const d = sim.deeds, rs = d.rescue, es = d.escort, vs = d.visitor;
    if (rs) {
      const wait = rs.state === 'wait', k = wait ? 1 : clamp(rs.fade / 30, 0, 1);
      // 도움을 받은 사람은 같은 자리의 allies가 이어서 보여 준다
      if (rs.state !== 'done') this._person(PERSON[rs.kind] ? rs.kind : 'friend', rs.x + (wait ? Math.sin(now / 35) * 0.9 : 0), rs.y, toPlayer(rs.x, rs.y) * 0.5, 0, wait ? Math.sin(now / 240) * 0.06 : 0, Math.max(0.05, k));
      if (wait) { const left = clamp(1 - rs.t / (TUNING.deedRescueStay * TICK), 0, 1); fl.ring(rs.x, rs.y, 24, 4, left > 0.35 ? '#ffd84d' : '#ff6b8a', 1, left, 0.15); add('bang', rs.x, rs.y, 62 + Math.sin(now / 200) * 3, 9, Math.sin(now / 300) * 0.5); }
    }
    if (es) {
      const walk = es.state === 'walk', k = walk ? 1 : clamp(es.fade / 40, 0, 1), go = walk && !es.waiting;
      if (es.state !== 'done') this._person('friend', es.x, es.y, go ? es.dir * 1.2 : toPlayer(es.x, es.y) * 0.5, go ? Math.abs(Math.sin(now / 130)) * 4 : 0, 0, Math.max(0.05, k), es.inv > 30 ? HURT : WHITE);
      if (walk) { fl.ring(es.x, es.y, 22, 4, '#6fd6ff', 1, clamp(es.hp / es.maxhp, 0, 1), 0.15); add(es.waiting ? 'bang' : 'heart', es.x, es.y, 60 + Math.sin(now / 200) * 2, es.waiting ? 9 : 6, 0); fl.ring(es.goal, es.y, 20, 3, '#6fd6ff', 0.5 + 0.3 * pulse, 1, 0.3); }
    }
    for (const a of sim.allies) {
      const wave = a.wave > 0, k = clamp(a.t / 40, 0.05, 1);
      this._person(PERSON[a.kind] ? a.kind : 'friend', a.x, a.y, wave ? toPlayer(a.x, a.y) * 0.5 : a.dir * 1.3, Math.abs(Math.sin(now / 110)) * (a.wave > 50 ? 9 : 4), wave ? Math.sin(now / 110) * 0.15 : 0, k);
      if (wave) add('heart', a.x, a.y, 60 + Math.sin(now / 150) * 3, 6, 0);
    }
    if (vs) { const k = vs.state === 'come' ? 1 : clamp(vs.fade / 40, 0.05, 1); this._person(PERSON[vs.kind] ? vs.kind : 'friend', vs.x, vs.y, toPlayer(vs.x, vs.y) * 0.6, Math.abs(Math.sin(now / 130)) * 4, 0, k); if (vs.state === 'come') add('gift', vs.x, vs.y + 12, 24, 7, 0.3); }
    for (const sp of d.spots) {
      const a = Math.min(1, sp.t / 60);
      add(sp.kind in this.item ? sp.kind : 'litter', sp.x, sp.y, 13, 10 * a, now / 900 + sp.x);
      fl.ring(sp.x, sp.y, 18 + 3 * pulse, 2.5, '#7fe6ff', a, 1, 0.28); add('arrow', sp.x, sp.y, 36 + Math.abs(Math.sin(now / 220 + sp.x)) * 7, 5 * a, now / 500, 0, 0, tint.set('#ffd84d'));
    }

    // 구슬·회복 아이템·공격
    for (const g of sim.gems) { const bob = Math.sin(now / 260 + g.x) * 2; if (g.kind === 'milk') { add('milk', g.x, g.y, 11 + bob, 8, now / 700); fl.ring(g.x, g.y, 14, 2, '#ffffff', 0.7); } else add('gem', g.x, g.y, 7 + bob, 5.6 + Math.min(3, g.v * 0.5), now / 500 + g.y); }
    for (const b of sim.bullets) { const e = b.owner === 'echo'; this.bullet.add(toWorld(b.x, b.y, 15), (e ? 4 : 5.5 + (b.crit ? 2 : 0)) * S, Math.atan2(b.vx, b.vy), 0, now / 90, e ? ECHO : b.crit ? CRIT : BULLET[b.tier % BULLET.length]); }
    for (const o of sim.orbs) { const e = o.owner === 'echo'; this.item.orb.add(toWorld(o.x, o.y, 15), (e ? 4.5 : 7) * S, -o.ang, 0, 0, e ? ECHO : WHITE); }
    const red = tint.set('#ff3d55');
    for (const b of sim.ebullets) { const q = toWorld(b.x, b.y, 12); this.shotOut.add(q, (b.r + 3.2) * S, 0, 0, 0, red); this.shotIn.add(q, (b.r - 0.6) * S); this.danger.ring(b.x, b.y, b.r + 1, 2, '#ff3d55', 0.4); }

    // 위험 예고: 짜증 폭탄
    for (const h of sim.hazards) if (h.kind === 'drop') {
      if (h.state === 'warn') { const k = clamp(h.t / h.warn, 0, 1); this.danger.ring(h.x, h.y, h.r, 3, '#ff3b4e', 1, 1, 0.2); this.danger.ring(h.x, h.y, h.r * k, 2, '#ff3b4e', 0.75, 1, 0.5); add('anger', h.x, h.y, 14 + 300 * (1 - k) * (1 - k), 13, now / 120, 0, now / 200); }
      else { const k = h.t / 18; this.danger.ring(h.x, h.y, h.r * (1 + k * 0.3), 6, '#ff8a5c', 1 - k, 1, 0.5); }
    }

    for (const f of sim.fx) if (FX[f.kind]) FX[f.kind](fl, f);
    for (const w of this.waves) { w.t += dt; const k = w.t / 30; if (k < 1) fl.ring(w.x, w.y, w.r * (0.15 + 0.85 * k), 7 * (1 - k) + 1, w.c, 1 - k, 1, 0.12); }
    this.waves = this.waves.filter((w) => w.t < 30);
    for (const q of this.particles) {
      q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.h += q.vh * dt; q.vh -= 0.16 * dt; if (q.h < 2) { q.h = 2; q.vh *= -0.45; }
      const k = clamp(1 - q.t / q.max, 0, 1);
      if (q.kind === 'heart') add('heart', q.x, q.y, q.h + 20, q.s * 1.6 * k, 0); else this.bits.add(toWorld(q.x, q.y, q.h), q.s * 2 * k * S, q.t * 0.2, q.t * 0.15, 0, q.c);
    }
    this.particles = this.particles.filter((q) => q.t < q.max);
    this.shake = Math.max(0, this.shake - 0.45 * dt);

    for (const q of this.pools) q.end();
    for (const q of [this.contact, this.floor, this.danger]) q.end();
  }
}

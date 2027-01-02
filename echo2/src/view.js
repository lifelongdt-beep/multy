/* 규칙(1편 sim)의 상태를 읽어 3D로 옮긴다. 규칙의 값은 절대 바꾸지 않는다. */
import { Birds } from './birds.js';
import { Color, Mesh, MeshBasicMaterial, SphereGeometry } from 'three';
import EchoSim from '../../src/sim.js';
import { S, toWorld } from './coords.js';
import { ENEMY, PERSON, ITEM, BURST, clinicSign } from './models.js';
import { Pool } from './pool.js';
import { Decals } from './decals.js';
import { BLOCK, CHIPS } from './blocks.js';
import { CHASE } from './chase.js';
import { Track } from './track.js';
import { Wave } from './wave.js';
import { Walker } from './motion.js';
import { POSE, shared, surfaceMaterial } from './surface.js';
import { SAY } from './words.js';
import { poseCode } from './faces.js';
import { echoFace, heroFace, hurtFace, idle, Mood, rescueFace, show, teach } from './mood.js';
import { FLOATS, FORM, FORM_IDS } from './forms.js';
import { LEG_LENGTH, REAL_ENEMY, REAL_PERSON } from './real.js';
import { TEACHER } from './rules.js';
import { Sparks } from './sparks.js';

const { W, H, TICK, TUNING } = EchoSim;
const WHITE = new Color(1, 1, 1), FLASH = new Color(1.9, 1.9, 1.9), CALM = new Color(1.25, 0.85, 1.05), HURT = new Color(1.55, 1.3, 1.3), tint = new Color();
const BULLET = ['#ffd84d', '#ff9f43', '#ff6f91', '#c77dff', '#5ec8ff', '#3ddc97'].map((c) => new Color(c)), CRIT = new Color('#fff3a0'), ECHO = new Color('#8fe3ff');
const PERSON_S = { toy: 66 / 2.84 * S, real: 76 / 2.53 * S };   // 사람 키를 게임 좌표로 (표정이 보이게 조금 크게)
const LEG = { toy: 16, real: LEG_LENGTH * 76 / 2.53 };          // 다리 길이 (게임 좌표)
const ALLY_S = 18 * S, ALLY_LEG = 9;      // 에코 상징물의 크기와 다리 길이
const LEAN = { toy: -0.46, real: -0.5 };   // 위에서 내려다봐도 얼굴이 보이게 뒤로 살짝 젖힘
const LINE = { hero: [['#14265e', 1.7]], foe: [['#3a0718', 1.5]], friend: [['#123a5c', 1.2]], block: [['#3b2416', 1.5]] };   // 윤곽선: 사람은 남색(나는 조금 더 굵게), 적은 검붉은색, 장애물은 밤색
const GIANT = 84, SHRINK = 70;   // 쫓아올 때 보스의 크기(대결 때는 42), 돌아서면 작아지는 데 걸리는 시간
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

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

const FALL = 0.45;   // 예고 시간이 이만큼 지난 뒤에야 떨어지는 것이 보인다 (1편과 같다)
const LETTERS = ['letterA', 'letter1', 'plus'], INK = ['#ff9a1f', '#2f95ff', '#ff4f8b', '#17b868'];   // 공부할 때 책에서 떠오르는 글자
const REST = { phase: 0, amp: 0, yaw: 0, h: 0, tilt: 0 };

export class View {
  constructor(scene) {
    const faint = { rim: 0.9, rimColor: '#bfeaff', color: '#dcebff', emissive: '#2f7fd6', emissiveIntensity: 0.16, transparent: true, opacity: 0.78 };
    this.materials = {
      room: surfaceMaterial({ rim: 0, rig: false, roughness: 0.8 }), toy: surfaceMaterial({ rim: 0.5 }), person: surfaceMaterial({ rim: 0.15 }),
      echo: surfaceMaterial(faint), echoMask: surfaceMaterial({ ...faint, colorWrite: false }),
      shiny: surfaceMaterial({ rim: 0.5, roughness: 0.25, emissive: '#1fd68c', emissiveIntensity: 0.16 }),
    };
    const m = this.materials, glow = (order) => new MeshBasicMaterial({ vertexColors: false, toneMapped: false, depthTest: order < 9 }), lit = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    this.room = new Track(m.room); scene.add(this.room.group); this.wave = new Wave(scene);
    this.pools = [];
    const pool = this._pool = (geo, mat, cap, o) => { const p = new Pool(scene, geo, mat, cap, o); this.pools.push(p); return p; };
    this.contact = new Decals(scene, 400, { height: 0.5, order: 1 });       // 발밑 어둠 (구석 음영 스위치)
    this.floor = new Decals(scene, 260, { height: 0.8, order: 2 });
    this.danger = new Decals(scene, 40, { height: 1, order: 8, onTop: true });
    this.sparks = new Sparks(scene);
    this.enemy = {}; for (const t in ENEMY) this.enemy[t] = pool(ENEMY[t](), m.toy, t === 'boss' || t === 'giant' ? 2 : 260, { shadow: true, line: LINE.foe });
    this.person = {}; for (const k in PERSON) this.person[k] = pool(PERSON[k](), m.person, 8, { shadow: true, line: k === 'kid' ? LINE.hero : LINE.friend });
    this.ally = {}; this.form = FORM_IDS[0];   // 에코의 상징물: 모두 지금 고른 모습(form) 하나로 나온다. 모양은 처음 쓸 때 만든다
    this.item = {};
    for (const k of ['milk', 'litter', 'pot', 'toy', 'gift']) this.item[k] = pool(ITEM[k](), m.toy, 12, { shadow: true });
    this.item.gem = pool(ITEM.gem(), m.shiny, 400);
    this.item.book = pool(ITEM.book(), m.toy, 4, { shadow: true });   // 손에 든 책, 타고 나는 책 둘
    for (const k of ['anger', 'heart', 'bang', 'arrow', 'orb', ...LETTERS]) this.item[k] = pool(ITEM[k](), lit, k === 'orb' ? 80 : 120, { order: 4 });
    this.block = {}; for (const k in BLOCK) this.block[k] = pool(BLOCK[k](), m.toy, 12, { shadow: true, line: LINE.block });
    this.bullet = pool(ITEM.pencil(), lit, 500);
    this.shotOut = pool(new SphereGeometry(1, 10, 8), glow(9), 320, { order: 9 }); this.shotIn = pool(new SphereGeometry(1, 8, 6), glow(10), 320, { order: 10 });
    this.bits = pool(ITEM.cube(), lit, 260);
    this.birds = new Birds((geo) => pool(geo, m.toy, 40, { shadow: true }));
    this.sign = new Mesh(clinicSign(), m.room); this.sign.castShadow = true; this.sign.visible = false; scene.add(this.sign);   // 보건실 표지판
    this.skin = 'toy'; this.sky = () => 600; this.reset();   // sky(y): 화면 위로 벗어나는 높이 (카메라가 정해지면 바뀐다)
  }

  /** 사실적 스킨 모양을 하나씩 빚는다 (한 번만). 화면이 멈추지 않도록 사이사이 쉰다 */
  sculptReal(progress = () => {}) {
    return this.sculpting ||= (async () => {
      const jobs = [...Object.keys(REAL_PERSON).map((k) => [this.person[k], REAL_PERSON[k]]), ...Object.keys(REAL_ENEMY).map((k) => [this.enemy[k], REAL_ENEMY[k]])];
      for (let i = 0; i < jobs.length; i++) { jobs[i][0].geos.real = jobs[i][1](); progress((i + 1) / jobs.length); await new Promise((r) => setTimeout(r)); }
    })();
  }
  setSkin(name) {
    this.skin = name; for (const p of this.pools) p.skin(name);
    for (const w of [this.hero, ...Object.values(this.walkers)]) if (w) w.leg = LEG[name];
  }

  reset() {
    this.seen = new WeakMap(); this.particles = []; this.waves = []; this.ghost = null; this.shake = 0; this.cheer = this.ouch = this.treat = 0; this.moods = {};
    this.hero = new Walker(LEG[this.skin]); this.echoPose = []; this.walkers = {}; this.talk = []; this.escort = null; this.healed = new WeakSet(); this.signT = 0; this.sparks.clear(); this.glows = []; this.dist = 0; this.shrink = 0; this.near = 0; this.lift = this.bank = 0; this.lastX = undefined; this.goal = null; this.birds.clear(); this.room.field.clear();
  }

  burst(x, y, color, n, power = 1, kind = 'cube') {
    const c = new Color(color);
    for (let i = 0; i < n && this.particles.length < 240; i++) {
      const a = Math.random() * Math.PI * 2, v = (0.6 + Math.random() * 1.6) * power;
      this.particles.push({ x, y, h: 12, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vh: (1.6 + Math.random() * 2) * power, t: 0, max: 26 + Math.random() * 16, s: (1.6 + Math.random() * 2) * Math.sqrt(power), c, kind });
    }
  }

  /** 발밑에서 번지는 빛. 캐릭터 색을 덮지 않도록 바닥에만 깐다 */
  glow(x, y, r, c, a, max = 22) { if (this.sparks.on) this.glows.push({ x, y, r, c, a, max, t: 0 }); }

  /** 규칙이 알린 사건 중 눈에 보이는 것 */
  event(ev, sim) {
    const sp = this.sparks, me = sim.player;
    switch (ev.k) {
      case 'kill':
        if (ev.type === 'boss') { this.ghost = { x: ev.x, y: ev.y, r: ev.r, t: 0 }; this.shake = 10; } else { const c = BURST[ev.type] || '#ffffff'; this.burst(ev.x, ev.y, c, 7); this.glow(ev.x, ev.y, ev.r * 2.6, c, 0.6, 14); sp.burst(ev.x, ev.y, 14, 8, 3.2, c, 1.8); }
        break;
      case 'hurt': this.shake = Math.max(this.shake, 6); this.ouch = 34; this.glow(me.x, me.y, 64, '#ff3d55', 0.75); sp.burst(me.x, me.y, 30, 12, 4, '#ff6a7d', 2); break;
      case 'nova': this.waves.push({ x: sim.player.x, y: sim.player.y, r: EchoSim.derive(sim.player.stats, sim.bonus).novaR, t: 0, c: '#ffd34d' }); this.glow(me.x, me.y, 120, '#ffc933', 0.7); sp.burst(me.x, me.y, 16, 30, 6.5, '#ffd34d', 2.2, 2.8); break;
      case 'boss': case 'phase': this.shake = Math.max(this.shake, 8); break;
      case 'dropHit': this.shake = Math.max(this.shake, 7); this.glow(ev.x, ev.y, 95, '#ff7a2e', 0.85); sp.burst(ev.x, ev.y, 8, 26, 6, '#ffae52', 2.4, 2.8); this.burst(ev.x, ev.y, '#ff6a4d', 14, 1.2); this.waves.push({ x: ev.x, y: ev.y, r: TUNING.dropR * 1.5, t: 0, c: '#ff8a5c' }); break;
      case 'bump': this.shake = Math.max(this.shake, 3); this.burst(ev.x, ev.y, '#ffe6b8', 5, 0.7); break;
      case 'break': if (!ev.dark) { for (const c of CHIPS[ev.kind]) this.burst(ev.x, ev.y, c, 9, 1.3); this.glow(ev.x, ev.y, 55, '#ffd08a', 0.6, 16); sp.burst(ev.x, ev.y, 14, 12, 4, '#ffdca0', 2); this.shake = Math.max(this.shake, 3); } break;
      case 'lift': this.waves.push({ x: ev.x, y: ev.y, r: 90, t: 0, c: '#ffe066' }); this.glow(ev.x, ev.y, 90, '#ffd34d', 0.8); sp.burst(ev.x, ev.y, 10, 18, 4, '#ffe066', 2, 2.4); break;
      case 'land': this.waves.push({ x: ev.x, y: ev.y, r: 50, t: 0, c: '#ffffff' }); this.burst(ev.x, ev.y, '#fff6d8', 7, 0.8); break;
      case 'lungeWarn': this.shake = Math.max(this.shake, 3); break;
      case 'lunge': this.shake = Math.max(this.shake, 7); break;
      case 'caught': this.shake = 12; this.ouch = 50; this.glow(me.x, me.y, 130, '#7a2bff', 0.9, 30); sp.burst(me.x, me.y, 20, 30, 6, '#b478ff', 2.4, 2.8); this.waves.push({ x: me.x, y: me.y, r: 120, t: 0, c: '#b478ff' }); break;
      case 'turn': this.shrink = SHRINK; this.shake = 9; this.waves.push({ x: ev.x, y: ev.y, r: 260, t: 0, c: '#ffffff' }); this.glow(ev.x, ev.y, 170, '#ffffff', 0.8, 30); for (const c of ['#9a80ff', '#5a3fb0']) this.burst(ev.x, ev.y, c, 20, 2); break;
      case 'warm': this.waves.push({ x: ev.x, y: ev.y, r: ev.r, t: 0, c: '#ffb3d4' }); break;
      case 'helped': this.cheer = 50; this.glow(ev.x, ev.y, 70, '#ff8fc0', 0.7); this.burst(ev.x, ev.y, '#ff6fa3', 8, 0.9, 'heart'); break;
      case 'gotItem': case 'synergy': this.treat = 70; this.glow(me.x, me.y, 70, '#ffcf3d', 0.8); sp.burst(me.x, me.y, 30, 16, 3.6, '#ffe066', 2); break;
      case 'drink': case 'heal': this.treat = 50; this.burst(sim.player.x, sim.player.y, '#7dffb2', 8, 0.7); break;
      case 'levelup': this.waves.push({ x: sim.player.x, y: sim.player.y, r: 46, t: 0, c: '#7dffb2' }); this.glow(me.x, me.y, 80, '#3dffa0', 0.7); sp.pillar(me.x - 26, me.y, 9, 95, '#5dffa0', 0.9); sp.pillar(me.x + 26, me.y, 9, 95, '#5dffa0', 0.9); sp.burst(me.x, me.y, 10, 18, 3.4, '#9dffc8', 2); break;
      case 'deed':
        if (ev.what === 'escortStart') this.escort = { t: 0, from: ev.x };
        if (ev.what === 'escortDone') { const a = sim.allies[sim.allies.length - 1]; if (a) this.healed.add(a); }
        if (ev.x !== undefined && ['spot', 'rescued', 'escortDone', 'visitGift', 'allyBye'].includes(ev.what)) this.burst(ev.x, ev.y, '#ff6fa3', ev.what === 'spot' ? 4 : 9, 0.8, 'heart'); break;
      default: break;
    }
  }

  /** 사람 하나 그리기. g: 걸음(Walker.pose), pose: 몸짓 번호, force: 몸짓 세기 */
  _person(pool, x, y, g, { yaw = g.yaw, pose = POSE.none, force = 1, h = 0, size = 1, color = WHITE, face = [0, 0] } = {}) {
    pool.add(toWorld(x, y, g.h * size + h), PERSON_S[this.skin] * size, yaw, LEAN[this.skin], 0, color, [g.phase, g.amp, poseCode(pose, ...face), force], g.tilt);
    const up = Math.max(0, h - 8) / 50; this.contact.blob(x, y, 15 * size * (1 + 0.5 * up), '#14100f', 0.6 * size / (1 + 0.5 * up));   // 높이 뜨면 그림자가 넓고 옅어진다
  }
  /** 공부하며 나는 동안 타고 있는 커다란 책. 빛 꼬리를 길게 남긴다 */
  _ride(x, y, bank, k, i, now, run) {
    const h = this.lift + Math.sin(now / 260 + i * 2) * 2.5 * k; this.item.book.add(toWorld(x, y + 3, h - 7), 23 * k * S, 0, -0.1, bank);
    if (run) for (const [d, c] of [[-22, INK[i]], [0, '#fff1b0'], [22, INK[i + 2]]]) { const long = (26 + 8 * Math.sin(now / 90 + d)) * k; this.sparks.add(x + d, y - 12 - long, h - 4, 4, c, 0.85 * k, 0, long, 0); }
    return h;
  }
  /** 이름표마다 표정을 기억한다 */
  _face(id, want) { const m = this.moods[id] ||= new Mood(Object.keys(this.moods).length); return m.feel(want, this.now, this.dt); }
  /** 이름표마다 걸음을 기억한다 */
  _gait(id, x, y, dt, rest) { return (this.walkers[id] ||= new Walker(LEG[this.skin])).step(x, y, dt, rest); }
  /** 말풍선이 뜨는 높이 (머리 바로 위) */
  get top() { return this.skin === 'real' ? 82 : 76; }
  say(x, y, text, tone = '', h = this.top) { this.talk.push({ x, y, h, text, tone }); }

  /** 다리를 다친 친구를 보건실까지: 친구, 가는 길 화살표, 도착 자리, 표지판, 보건 선생님 */
  _clinic(es, sim, now, dt, toPlayer, pulse) {
    const fl = this.floor, walk = !!es && es.state === 'walk', arrived = sim.allies.some((a) => this.healed.has(a));
    const ahead = walk ? (sim.v || 0) * Math.abs(es.goal - es.x) / TUNING.friendSpeed : 0;   // 달리는 동안 표지판은 앞에서 다가와, 친구가 다 왔을 때 나란해진다
    if (walk) this.goal = { x: es.goal, y: es.y + ahead, dir: es.dir, from: es.dir > 0 ? 16 : W - 16 };
    this.signT = clamp(this.signT + (walk || arrived || (es && es.state === 'done') ? 0.07 : -0.05) * dt, 0, 1);
    const g = this.goal, k = this.signT * this.signT * (3 - 2 * this.signT) * (g && sim.run ? clamp((g.y - sim.front() - 20) / 60, 0, 1) : 1); this.sign.visible = !!g && k > 0.01; this.mission = null;
    if (!g) return;
    if (this.sign.visible) {
      const q = toWorld(g.x - g.dir * 52, g.y - 26, 0); this.sign.position.set(q.x, 0, q.z); this.sign.rotation.set(-0.3, -g.dir * 0.12, 0); this.sign.scale.setScalar(k * 1.2);
      this._person(this.person.nurse, g.x - g.dir * 4, g.y - 20, REST, { yaw: -g.dir * 0.9, pose: arrived ? POSE.cheer : POSE.none, force: 0.8, size: 1.08 * Math.max(0.05, k), face: this._face('nurse', arrived ? 'happy' : idle(now, 5)) });
      fl.ring(g.x, g.y, 24 + 2 * pulse, 4, '#35e39a', k, 1, 0.35);
    }
    if (!es) { delete this.walkers.hurt; return; }
    const e = this.escort ||= { t: 0 }; e.t += dt;
    if (walk) {
      const gait = this._gait('hurt', es.x, es.y + this.dist, dt, toPlayer(es.x, es.y) * 0.5), left = Math.abs(es.goal - es.x), whole = Math.abs(g.x - g.from) || 1;
      this._person(this.person.hurt, es.x, es.y, gait, { pose: POSE.limp, h: gait.amp * 2.2 * Math.max(0, Math.sin(gait.phase)), color: es.inv > 30 ? HURT : WHITE, face: this._face('hurt', hurtFace(es, e.t, left)) });
      fl.ring(es.x, es.y, 22, 4, '#6fd6ff', 1, clamp(es.hp / es.maxhp, 0, 1), 0.18);
      // 남은 길만 화살표로: 목적지 쪽으로 흘러간다
      const gap = 30, flow = (now / 26) % gap;
      for (let d = 30 + flow; d < left - 22; d += gap) fl.arrow(es.x + es.dir * d, es.y + ahead * d / left, 13, es.dir, es.waiting ? '#ffb300' : '#0fa968', 1 * clamp((d - 28) / 14, 0, 1) * clamp((left - 20 - d) / 14, 0, 1));
      if (es.inv > 20) this.say(es.x, es.y, SAY.ouch, 'hurt');
      else if (e.t < 230) this.say(es.x, es.y, SAY.hurt);      // 왜 도와야 하는지부터
      else if (es.waiting) this.say(es.x, es.y, SAY.wait, 'wait');
      else if (left < 80) this.say(es.x, es.y, SAY.near);
      if (es.waiting) fl.ring(es.x, es.y, 30 + 6 * pulse, 2, '#ffd84d', 0.9);
      this.mission = { progress: clamp(1 - left / whole, 0, 1), waiting: es.waiting, hp: es.hp / es.maxhp };
    } else if (es.state === 'fail') {
      this._person(this.person.hurt, es.x, es.y, REST, { pose: POSE.cower, size: Math.max(0.05, clamp(es.fade / 40, 0, 1)), face: this._face('hurt', hurtFace(es, 0, 0)) }); this.say(es.x, es.y, SAY.rest, 'hurt');
    }
  }

  /** 돌아선 직후에는 보스를 바라보다가, 천천히 평소 모습으로 돌아온다 */
  _turned(yaw, dx, dy) { const at = Math.atan2(dx, dy), t = SHRINK - this.shrink, k = clamp(t / 14, 0, 1) * clamp(this.shrink / 16, 0, 1); return yaw + Math.atan2(Math.sin(at - yaw), Math.cos(at - yaw)) * k; }
  /** 추격전: 밀려오는 어둠과 거대한 보스, 길을 막는 장애물 */
  _chase(sim, now, run) {
    const c = sim.chaser; if (!c || (!run && this.shrink <= 0)) { this.wave.sync(null); if (!c) return; }
    shared.uFront.value = -1e3;
    if (run || this.shrink > 0) {
      const F = run ? sim.front() : c.y - (1 - this.shrink / SHRINK) * 260, warn = run && c.state === 'warn' ? clamp(c.t / CHASE.warn, 0, 1) : -1, close = clamp(1 - (sim.player.y - F) / 150, 0, 1); this.near = run ? close : 0;
      shared.uFront.value = F * S - H * S / 2; this.wave.sync(F, now, { zones: sim.zones, dist: this.dist, warn, long: CHASE.lunge, rage: run ? Math.max(close * 0.8, warn >= 0 || c.state === 'lunge' ? 1 : 0) : 0 });
      if (run && F > -60) {
        const jump = c.state === 'lunge' ? 1 : 0, beat = now / (warn >= 0 ? 90 : 210), s = GIANT * (1 + 0.05 * Math.max(0, warn)) * (1 + 0.1 * jump), q = Math.sin(beat) * 0.05, shiver = warn >= 0 ? Math.sin(now / 20) * 0.05 : 0;
        this.enemy.giant.add(toWorld(c.x, F - 46 + 10 * jump, 4 + Math.abs(Math.sin(beat / 2)) * 9), [s * S * (1 + q), s * S * (1 - q), s * S * (1 + q)], clamp(Math.atan2(sim.player.x - c.x, 300) * 1.4, -0.5, 0.5), -0.3 + 0.16 * jump, shiver + Math.sin(beat / 2) * 0.04, warn >= 0 ? tint.set('#ffb0b0') : WHITE, [now / 300, 0, 0, 0]);
      }
    } else this.near = 0;
    for (const b of sim.blocks) {
      const hit = b.flash > 0 ? 1 + 0.05 * Math.sin(b.flash * 2) : 1, sway = b.vx ? Math.sin(now / 120 + b.id) * 0.05 : 0;
      this.block[b.kind].add(toWorld(b.x, b.y), [hit, 2 - hit, hit], 0, 0, sway + (1 - b.hp / b.maxhp) * 0.08 * (b.id % 2 ? 1 : -1), b.flash > 0 ? FLASH : WHITE);
      this.contact.blob(b.x, b.y + 4, b.w * 0.62, '#14100f', 0.5);
    }
  }

  /** now: 실제 시각(ms), dt: 지난 시간(1/60초 단위), stage: 시작 화면이면 주인공을 크게 보여 준다 */
  sync(sim, now, dt, stage = false) {
    this.now = now; this.dt = dt;
    for (const p of this.pools) p.begin();
    for (const d of [this.contact, this.floor, this.danger, this.sparks]) d.begin();
    this.talk.length = 0; shared.uTime.value = (now / 1000) % 1000;
    const run = sim.run === true, roll = (sim.dist || 0) - this.dist; this.dist = sim.dist || 0;   // run: 추격전에서 달리는 중
    if (roll) { for (const l of [this.particles, this.waves, this.glows]) for (const o of l) o.y -= roll; if (this.goal) this.goal.y -= roll; }   // 바닥에 남은 흔적도 길과 함께 흐른다
    this.room.sync({ dist: this.dist, zones: sim.zones, gate: sim.gate ? sim.gate() : null, clear: sim.result === 'clear' || !!sim.bossDead, hero: stage ? null : sim.player, front: run ? sim.front() : null }, now, dt);
    const field = (sim.zones || []).find((z) => z.kind === 'yard'); this.birds.sync({ from: field ? field.from : null, dist: this.dist, hero: stage ? null : sim.player, run }, now, dt);
    const p = sim.player, toPlayer = (x, y) => Math.atan2(p.x - x, p.y - y), fl = this.floor, add = (k, x, y, h, s, ...r) => this.item[k].add(toWorld(x, y, h), s * S, ...r);

    // 나
    const pulse = 0.5 + 0.5 * Math.sin(now / 200), me = this.hero.step(p.x, p.y + this.dist, dt), happy = this.cheer > 0;
    for (const k of ['cheer', 'ouch', 'treat']) this[k] = Math.max(0, this[k] - dt);
    const mine = stage ? show(now) : heroFace(sim, this, this.hero.still, now), big = stage ? 2.1 : 1, wave = happy || (stage && mine === 'happy');
    const air = stage ? 0 : sim.air || 0, fly = air * air * (3 - 2 * air), study = !stage && sim.helperShield(), blink = !air && p.inv > 0 && Math.floor(p.inv / 5) % 2;
    this.lift = 50 * fly; const bank = clamp((p.x - (this.lastX ?? p.x)) / Math.max(0.5, dt), -3, 3) * -0.07; this.lastX = p.x; this.bank += (bank - this.bank) * Math.min(1, 0.15 * dt);
    const ride = fly > 0 ? this._ride(p.x, p.y, this.bank, fly, 0, now, run) : 0;
    this._person(this.person.kid, p.x, p.y, fly > 0 ? { ...me, amp: me.amp * (1 - fly), h: me.h * (1 - fly), tilt: me.tilt * (1 - fly) + this.bank } : me, { yaw: run ? me.yaw * 0.75 : this.shrink > 0 ? this._turned(me.yaw, sim.chaser.x - p.x, sim.chaser.y - p.y) : me.yaw, pose: wave ? POSE.cheer : study ? POSE.hold : POSE.none, h: ride + (wave ? Math.abs(Math.sin(now / 130)) * 7 * big : 0), color: blink ? HURT : WHITE, size: big, face: this._face('me', mine) });
    if (study && !wave) {   // 공부 시간: 책을 펼쳐 들고, 글자가 책에서 떠오른다
      const c = Math.sin(me.yaw), s = Math.cos(me.yaw), bx = p.x + c * 15, by = p.y + s * 15; add('book', bx, by, ride + 25 + pulse, 10, me.yaw, 0.35);
      const z = sim.helper, L = 9;   // 얼굴을 가리지 않게 글자는 원 안쪽을 빙 둘러 떠오르고, 달리는 동안은 뒤로 흩날린다
      for (let i = 0; i < L; i++) { const t = now / 3000 + i * 0.37, u = t % 1, n = Math.floor(t) + i, g = i * Math.PI * 2 / L + now / 9000; add(LETTERS[n % 3], z.x + Math.cos(g) * z.r * 0.78, z.y + Math.sin(g) * z.r * 0.78 - (run ? 70 * u * u * fly : 0), 6 + this.lift * 0.5 + 46 * u, 8.5 * Math.min(1, 5 * u, 3 * (1 - u)), Math.sin(now / 500 + i) * 0.5, LEAN.toy, 0, tint.set(INK[(n + i) % 4])); }
    }
    fl.ring(p.x, p.y, (19 + 4 * pulse) * big, 4, '#5dffa0', 0.95); if (!stage) add('arrow', p.x, p.y - 20, this.lift + 60 + 2 * pulse, 4, now / 500, 0, 0, tint.set('#7dffb2'));
    if (sim.cheer > 0) { const a = Math.min(1, sim.cheer / 60); fl.ring(p.x, p.y, 28, 3, '#ff8cc0', 0.8 * a); for (let k = 0; k < 2; k++) { const g = now / 400 + k * Math.PI; add('heart', p.x + Math.cos(g) * 22, p.y + Math.sin(g) * 22, 26, 4 * a, 0); } }

    // 에코: 사람이 아니라 상징물. 얼굴이 늘 보이도록 가는 쪽으로 반쯤만 몸을 튼다
    const ally = this.ally[this.form] ||= this._pool(FORM[this.form](), this.materials.echo, EchoSim.MAX_ECHOES, { order: 3, mask: this.materials.echoMask }), floats = FLOATS.has(this.form);
    sim.echoes.forEach((ec, i) => {
      if (!ec.alive || ec.down > 0) { if (this.echoPose[i]) this.echoPose[i].reset(); return; }
      const g = (this.echoPose[i] ||= new Walker(ALLY_LEG, i)).step(ec.x, ec.y + this.dist, dt), bob = floats ? 7 + Math.sin(now / 400 + i * 1.7) * 2.5 : Math.abs(Math.sin(g.phase)) * 9 * g.amp;
      ally.add(toWorld(ec.x, ec.y, bob), ALLY_S * (ec.inv > 0 && Math.floor(ec.inv / 4) % 2 ? 0.85 : 1), Math.sin(g.yaw) * 0.9, -0.46, floats ? -Math.sin(g.yaw) * g.amp * 0.3 : 0, WHITE, [g.phase, floats ? 0 : g.amp, poseCode(0, ...this._face(`echo${i}`, echoFace(ec, i, this.cheer, now))), 0], 0);
      this.contact.blob(ec.x, ec.y, 13, '#14100f', 0.3); fl.ring(ec.x, ec.y, 15, 2, '#6fd6ff', 0.55);
    });

    // 방해 요소
    const life = TUNING.enemyLifeSec * TICK, fade = TUNING.enemyFadeTicks;
    for (const e of sim.enemies) {
      let m = this.seen.get(e); if (!m) this.seen.set(e, m = { t: 0, k: Math.random() * 6, leg: 0, x: e.x, y: e.y + this.dist });
      m.t += dt; m.leg += Math.min(0.5, Math.hypot(e.x - m.x, e.y + this.dist - m.y) * 0.32); m.x = e.x; m.y = e.y + this.dist;
      const boss = e.type === 'boss', out = Math.max(0, -e.x, e.x - W, run ? 0 : Math.max(-e.y, e.y - H));   // 벽 밖에서 들어올 때는 작게 시작
      let s = e.r * (boss ? 1.4 : 1.75) * clamp(m.t / 10, 0.05, 1) * (boss ? 1 : clamp(1 - (out - 10) / 30, 0.01, 1));
      if (boss && this.shrink > 0) s *= 1 + (GIANT / 42 - 1) * (this.shrink / SHRINK) ** 0.6;   // 돌아서서 마주 보면 거대하던 불안이 작아진다
      if (!boss && e.age > life - fade) s *= Math.max(0.35, (life - e.age) / fade);
      const beat = now / (boss ? 420 : 130) + m.k, hop = boss ? 5 + Math.sin(beat) * 4 : e.type === 'hw' || e.type === 'group' ? 0 : e.type === 'late' ? Math.abs(Math.cos(m.leg)) * 1.5 : e.type === 'alarm' ? 6 + Math.sin(beat / 2) * 3 : e.calm > 0 ? 0 : Math.abs(Math.sin(beat)) * 4;
      const squash = boss || e.type === 'hw' ? Math.sin(beat / (boss ? 1 : 1.5)) * 0.06 : 0, shiver = e.warn ? Math.sin(now / 18) * 0.12 : 0;
      this.enemy[e.type in this.enemy ? e.type : 'test'].add(toWorld(e.x, e.y, hop), [s * S * (1 + squash), s * S * (1 - squash), s * S * (1 + squash)], e.type === 'hw' ? clamp(toPlayer(e.x, e.y) * 0.45, -0.85, 0.85) : clamp(toPlayer(e.x, e.y) * 0.4, -0.65, 0.65), -0.42, shiver, e.flash > 0 ? FLASH : e.calm > 0 ? CALM : WHITE, [e.type === 'late' ? m.leg : m.k, e.type === 'late' && !(e.calm > 0) ? 0.75 : 0, 0, 0]);
      this.contact.blob(e.x, e.y, s * 1.2, '#14100f', 0.62);
      if (out < 10) fl.ring(e.x, e.y, s + 2, boss ? 3.5 : 2, '#ff4d62', boss ? 0.9 : 0.75);
      if (e.warn) this.danger.ring(e.x, e.y, e.r + 12, 3, '#ff3b4e', 0.95);
      if (e.calm > 0) add('heart', e.x, e.y, s * 2.2 + 8, 4.5 * Math.min(1, e.calm / 30), 0);
    }
    this.shrink = Math.max(0, this.shrink - dt); this._chase(sim, now, run);
    if (this.ghost) {   // 보스 극복 순간: 부풀었다가 반짝이며 사라진다
      const g = this.ghost; g.t += dt;
      if (g.t < 40) { const k = g.r * 1.4 * (1 + Math.sin(g.t / 40 * Math.PI * 0.6) * 0.4) * S; this.enemy.boss.add(toWorld(g.x, g.y, 6 + g.t * 0.3), k, Math.sin(g.t * 1.3) * 0.25, -0.42, 0, Math.floor(g.t / 4) % 2 ? FLASH : WHITE); }
      else { for (const c of ['#9a80ff', '#ffe066', '#ffffff']) this.burst(g.x, g.y, c, 26, 2.4); this.waves.push({ x: g.x, y: g.y, r: 190, t: 0, c: '#ffe066' }); this.shake = 12; this.ghost = null; }
    }

    // 선생님과 상담 구역
    const hp = sim.helper;
    if (hp) {
      const a = hp.state === 'wait' ? 1 : clamp(hp.fade / 25, 0, 1), bye = hp.state !== 'wait';
      const safe = sim.helperShield(), guard = hp.guard > 0;   // guard: 선물을 준 뒤 더 지켜 주는 동안
      fl.ring(hp.x, hp.y, hp.r, safe ? 6 : 3, '#ffd34d', a, 1, safe ? 0.3 : 0.2);
      if (safe) fl.ring(hp.x, hp.y, hp.r + 6 + 3 * pulse, 2, '#fff1b0', 0.5 + 0.4 * pulse);
      if (guard) fl.ring(hp.x, hp.y, hp.r - 8, 5, '#4cc3ff', 1, hp.guard / (TEACHER.guard * TICK)); else if (hp.prog > 0 && !bye) fl.ring(hp.x, hp.y, hp.r - 8, 5, '#2fe08a', 1, hp.prog / hp.need);
      const up = fly > 0 && a > 0.05 ? this._ride(hp.x, hp.y, this.bank * 0.7, fly * a, 1, now, run) : 0;
      this._person(this.person.teacher, hp.x, hp.y, up ? { ...REST, tilt: this.bank * 0.7 } : REST, { h: up, yaw: toPlayer(hp.x, hp.y) * 0.5 + (safe ? Math.sin(now / 420) * 0.12 : 0), pose: bye ? POSE.cheer : POSE.hold, size: 1.12 * Math.max(0.05, a), face: this._face('teacher', bye ? 'happy' : safe ? teach(now) : idle(now, 9)) });
      if (!bye) this.say(hp.x, hp.y, !safe ? (hp.t % 240 < 140 ? SAY.teacher : SAY.shield) : guard ? `${SAY.safe} ${Math.ceil(hp.guard / TICK)}` : SAY.gift, safe ? 'happy' : '', this.top * 1.5 + up);   // 무엇을 하는 원인지 늘 머리 위에
      if (hp.state === 'done') add('heart', hp.x, hp.y, 64 + up, 7 * a, 0);
    }

    // 도움이 필요한 사람들
    const d = sim.deeds, rs = d.rescue, es = d.escort, vs = d.visitor;
    if (rs) {
      const wait = rs.state === 'wait', k = wait ? 1 : clamp(rs.fade / 30, 0, 1);
      // 도움을 받은 사람은 같은 자리의 allies가 이어서 보여 준다
      if (rs.state !== 'done') this._person(this.person[rs.kind] || this.person.friend, rs.x + (wait && rs.kind === 'child' ? Math.sin(now / 35) * 0.7 : 0), rs.y, REST, { yaw: toPlayer(rs.x, rs.y) * 0.5, pose: !wait ? POSE.none : rs.kind === 'child' ? POSE.cower : rs.kind === 'elder' ? POSE.carry : POSE.cheer, force: rs.kind === 'friend' ? 0.8 : 1, size: Math.max(0.05, k), face: this._face('rescue', rescueFace(rs)) });
      if (wait && rs.t % 420 < 260) this.say(rs.x, rs.y, SAY.help);
      if (wait) { const left = clamp(1 - rs.t / (TUNING.deedRescueStay * TICK), 0, 1); fl.ring(rs.x, rs.y, 24, 4, left > 0.35 ? '#ffd84d' : '#ff6b8a', 1, left, 0.15); add('bang', rs.x, rs.y, 62 + Math.sin(now / 200) * 3, 9, Math.sin(now / 300) * 0.5); }
    }
    this._clinic(es, sim, now, dt, toPlayer, pulse);
    for (const a of sim.allies) {
      const wave = a.wave > 0, k = clamp(a.t / 40, 0.05, 1), id = this.healed.has(a) ? 'healed' : `ally${a.kind}`, g = this._gait(id, a.x, a.y + this.dist, dt, toPlayer(a.x, a.y) * 0.5);
      this._person(this.person[id === 'healed' ? 'hurt' : a.kind] || this.person.friend, a.x, a.y, g, { pose: wave ? POSE.cheer : id === 'healed' ? POSE.limp : POSE.none, h: a.wave > 50 ? Math.abs(Math.sin(now / 130)) * 7 : 0, size: k, face: this._face(id, wave ? 'happy' : idle(now, 2)) });
      if (wave) { add('heart', a.x - 20, a.y, 50 + Math.sin(now / 150) * 3, 6, 0); this.say(a.x, a.y, id === 'healed' ? SAY.healed : SAY.thanks, 'happy'); }
    }
    if (vs) { const k = vs.state === 'come' ? 1 : clamp(vs.fade / 40, 0.05, 1); this._person(this.person[vs.kind] || this.person.friend, vs.x, vs.y, this._gait('visitor', vs.x, vs.y, dt, toPlayer(vs.x, vs.y) * 0.6), { pose: vs.state === 'come' ? POSE.carry : POSE.cheer, size: k, face: this._face('visitor', vs.state === 'come' ? 'star' : 'happy') }); if (vs.state === 'come') this.say(vs.x, vs.y, SAY.visit, 'happy'); if (vs.state === 'come') add('gift', vs.x, vs.y + 12, 24, 7, 0.3); }
    for (const sp of d.spots) {
      const a = Math.min(1, sp.t / 60);
      add(sp.kind in this.item ? sp.kind : 'litter', sp.x, sp.y, 13, 10 * a, now / 900 + sp.x);
      fl.ring(sp.x, sp.y, 18 + 3 * pulse, 2.5, '#7fe6ff', a, 1, 0.28); add('arrow', sp.x, sp.y, 36 + Math.abs(Math.sin(now / 220 + sp.x)) * 7, 5 * a, now / 500, 0, 0, tint.set('#ffd84d'));
    }

    // 구슬·회복 아이템·공격
    for (const g of sim.gems) { const bob = Math.sin(now / 260 + g.x) * 2; if (g.kind === 'milk') { add('milk', g.x, g.y, 11 + bob, 8, now / 700); fl.ring(g.x, g.y, 14, 2, '#ffffff', 0.7); } else { const s = 5.8 + Math.min(3, g.v * 0.5), w = (now / 620 + g.x * 0.37 + g.y * 0.011) % 3; add('gem', g.x, g.y, 9 + bob, s, now / 700 + g.x); this.sparks.add(g.x, g.y, 9 + bob, s * 2.3, '#2dffa6', 0.5); if (w < 0.5) { const k = Math.sin(w * Math.PI * 2) * s; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) this.sparks.add(g.x + a * k * 1.1, g.y, 13 + bob + b * k * 1.1, 1.5, '#eafff4', 1.6, -a * k, 0, -b * k); } } }
    for (const b of sim.bullets) { const e = b.owner === 'echo', c = e ? ECHO : b.crit ? CRIT : BULLET[b.tier % BULLET.length]; this.sparks.add(b.x - b.vx * 3, b.y - b.vy * 3, 15, e ? 4 : b.crit ? 8 : 6, c, e ? 0.8 : 1.8, b.vx * 3.8, b.vy * 3.8); this.bullet.add(toWorld(b.x, b.y, 15), (e ? 4 : 5.5 + (b.crit ? 2 : 0)) * S, Math.atan2(b.vx, b.vy), 0, now / 90, c); }
    for (const o of sim.orbs) { const e = o.owner === 'echo'; this.item.orb.add(toWorld(o.x, o.y, 15), (e ? 4.5 : 7) * S, -o.ang, 0, 0, e ? ECHO : WHITE); }
    const red = tint.set('#ff3d55');
    for (const b of sim.ebullets) { const q = toWorld(b.x, b.y, 12); this.shotOut.add(q, (b.r + 3.2) * S, 0, 0, 0, red); this.shotIn.add(q, (b.r - 0.6) * S); this.danger.ring(b.x, b.y, b.r + 1, 2, '#ff3d55', 0.4); this.sparks.add(b.x, b.y, 12, b.r * 2.7, '#ff3d55', 0.55); }

    // 위험 예고: 짜증 폭탄
    for (const h of sim.hazards) if (h.kind === 'drop') {
      if (h.state === 'warn') { const k = clamp(h.t / h.warn, 0, 1); this.danger.ring(h.x, h.y, h.r, 3, '#ff3b4e', 1, 1, 0.2); this.danger.ring(h.x, h.y, h.r * k, 2, '#ff3b4e', 0.75, 1, 0.5); this.contact.blob(h.x, h.y, 8 + 14 * k, '#14100f', 0.12 + 0.33 * k);
        // 먼저 빨간 원과 그림자만. 그다음 화면 위쪽 바깥에서 들어와 점점 빠르게 떨어진다 (가까이 지날 때 너무 커 보이지 않게 작게 시작)
        const f = (k - FALL) / (1 - FALL), up = 1 - f * (0.35 + 0.65 * f); if (f > 0) add('anger', h.x, h.y, 14 + (this.sky(h.y) + 14) * up, 13 * (1 - 0.5 * up), now / 120, 0, now / 200), this.sparks.add(h.x, h.y, 14 + (this.sky(h.y) + 14) * up + 60 * f, 15 * f, '#ff7a3d', 1.2 * f, 0, 0, -60 * f); }
      else { const k = h.t / 18; this.danger.ring(h.x, h.y, h.r * (1 + k * 0.3), 6, '#ff8a5c', 1 - k, 1, 0.5); }
    }

    for (const f of sim.fx) if (FX[f.kind]) FX[f.kind](fl, f);
    for (const g of this.glows) { g.t += dt; const k = clamp(1 - g.t / g.max, 0, 1); this.contact.blob(g.x, g.y, g.r * (1.15 - 0.5 * k), g.c, g.a * k); }
    this.glows = this.glows.filter((g) => g.t < g.max);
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
    this.sparks.tick(dt); for (const q of [this.contact, this.floor, this.danger, this.sparks]) q.end();
  }
}

/* 에코러시 2 시험판: 게임 진행 */
import { PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import EchoSim from '../../src/sim.js';
import '../../src/audio.js';
import '../../src/music.js';
import { Chase as Sim } from './chase.js';
import { fitCamera, gazeOf, skyline, toWorld } from './coords.js';
import { Follow } from './follow.js';
import { loadEchoes, loadLook, saveEchoes, saveLook } from './store.js';
import { Scaler } from './scaler.js';
import { View } from './view.js';
import { loadArt } from './art.js';
import { createGraphics } from './graphics.js';
import { createInput } from './input.js';
import { createHud, $ } from './hud.js';
import { soundOf } from './events.js';
import { BOSS, SYNERGY, UI } from './words.js';

const { TICK, MAX_ECHOES } = EchoSim, { Sfx, Music } = window;
const storage = (() => { try { return window.localStorage; } catch { return null; } })();

function start() {
  const canvas = $('c');
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const scene = new Scene(), camera = new PerspectiveCamera(30, 1, 1, 400), view = new View(scene), look = loadLook(storage), gfx = createGraphics(renderer, scene, camera, view, look);
  const input = createInput(canvas), hud = createHud({ onPick: pick, input });
  let { echoes, runs } = loadEchoes(storage), state = 'menu', sim = new Sim({ seed: 1, echoes: [] });
  let last = performance.now(), acc = 0, slow = 0, endWait = 0, now = 0, lost = false;
  const cap = Math.min(2, window.devicePixelRatio || 1), base = { p: null, z: 0 }, follow = new Follow();
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), scaler = new Scaler(cap);
  let saved = true, options = false, sample = null;

  function resize() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
    // 그래픽 옵션이 열려 있으면 그 막대 위로 교실 전체가 보이게 물러난다
    // 세로 화면은 알림 한 줄을 경기장 위에, 카드 줄을 경기장 아래에 비워 둔다 (가로 화면은 옆이 비어 있다)
    const wide = w / h >= 1.2, head = wide ? 62 : 94, foot = wide ? 16 : 86 + (parseFloat(getComputedStyle($('fps')).paddingBottom) || 0);
    const bar = options && !wide ? h - $('settings').getBoundingClientRect().top + 4 : 0;
    fitCamera(camera, w / h, Math.min(0.2, head / h), Math.max(Math.min(0.2, foot / h), Math.min(0.34, bar / h)));
    base.p = camera.position.clone(); base.z = gazeOf(camera); view.sky = skyline(camera); gfx.resize(w, h, scaler.ratio);
  }
  addEventListener('resize', resize); resize();
  const spot = new Vector3(), at = (x, y, h) => { const q = toWorld(x, y, h); spot.set(q.x, q.y, q.z).project(camera); return { x: (spot.x + 1) / 2 * innerWidth, y: (1 - spot.y) / 2 * innerHeight }; };

  let want = look.skin; const art = loadArt();
  /** 스킨 바꾸기. 모형을 빚는 동안에는 시작 단추에 진행률을 보여 준다 */
  async function skin(name) {
    want = name; saveLook(storage, { skin: name, flags: gfx.flags });
    if (name !== 'real') { hud.skin(name); await gfx.setSkin(name); return; }
    hud.skin(name, 0); await new Promise((r) => setTimeout(r, 30));
    try { await art; await gfx.setSkin(name, (k) => { if (want === name) hud.skin(name, Math.min(0.99, k)); }); } catch (e) { console.warn('사실적 스킨을 만들지 못함:', e && e.message); want = 'toy'; }
    if (want !== gfx.skin) await gfx.setSkin(want); hud.skin(want);
  }

  /** 그래픽 옵션용 한 장면: 여러 적이 둘러싼 순간에서 멈춰 있다 (효과마다 무엇이 바뀌는지 보이도록) */
  function preview() {
    const s = new Sim({ seed: 526, echoes: [], world: 'school' });   // 위쪽은 복도(바닥 비침·창문 햇살), 아래쪽은 들판(풀·꽃·새·노을)인 순간
    while (s.tick < 4320 && !s.over) { s.player.hp = s.player.maxhp; if (s.choices) s.choose(s.choices[0].id); s.step({ dx: 0, dy: 0 }); s.drainEvents(); }
    s.player.inv = 0; return s;
  }
  /** 그래픽 옵션 열고 닫기. 놀던 중이면 멈춘 그 장면을, 시작 화면이면 미리보기 장면을 보여 준다 */
  function setOptions(on) {
    if (on === options) return;
    options = on; hud.show('settings', on); document.body.classList.toggle('options', on);
    if (state === 'menu') { view.reset(); follow.reset(); if (on) sample ||= preview(); }
    resize();
  }

  function go(next) {
    setOptions(false); state = next; input.clear(); document.body.dataset.state = next;
    for (const s of ['menu', 'paused', 'end']) hud.show(s, s === next);
    hud.show('hud', next === 'play' || next === 'paused');
    last = performance.now();
  }
  const menuInfo = () => hud.text('menuinfo', echoes.length ? `👥 ${echoes.length}` : UI.first);

  function play() {
    Sfx.unlock(); sim = new Sim({ seed: (Math.random() * 2 ** 32) >>> 0, echoes, world: 'school' });
    view.reset(); follow.reset(); hud.clear(); acc = 0; slow = 0; endWait = 0; go('play'); hud.banner(BOSS.run, 130); Sfx.play('boss'); Music.play('school'); Music.resume();
  }
  function pause() { if (state === 'play' && !endWait) { go('paused'); Music.pause(); } }
  function resume() { if (state === 'paused' && !lost) { go('play'); Music.resume(); } }
  function menu() { Music.stop(); sim = new Sim({ seed: 1, echoes: [] }); view.reset(); follow.reset(); hud.clear(); menuInfo(); go('menu'); }

  function finish() {
    const r = EchoSim.addEcho(echoes, sim.exportEcho(), MAX_ECHOES); echoes = r.list; runs += 1;
    saved = saveEchoes(storage, { echoes, runs });
    const clear = sim.result === 'clear'; Music.stop(); Sfx.play(clear ? 'win' : 'lose');
    hud.text('endtitle', clear ? UI.clear : sim.result === 'survive' ? UI.survive : UI.dead);
    hud.text('endtext', `👥 ${echoes.length - 1 + r.removed.length} → ${echoes.length}${r.removed.length ? ' MAX' : ''}`);
    const sec = Math.floor(sim.tick / TICK);
    hud.text('endstats', `⏱ ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}   ⭐ ${sim.player.level}   💥 ${sim.kills}   💛 ${sim.deeds.done}`);
    hud.text('endsave', saved ? '' : UI.noSave);
    hud.clear(); go('end');
  }

  function pick(list, i) { if (state === 'play' && sim.choices === list && list[i]) { Sfx.play('click'); sim.choose(list[i].id); events(); } }
  function events() {
    for (const ev of sim.drainEvents()) {
      view.event(ev, sim); const s = soundOf(ev); if (s) Sfx.play(s);
      if (ev.k === 'hurt') { hud.flash('hurt'); try { navigator.vibrate?.(Math.min(120, 20 + ev.dmg * 3)); } catch { /* 진동 없음 */ } }
      else if (ev.k === 'synergy') hud.banner(`⚡ ${SYNERGY[ev.id] || ''}`);
      else if (ev.k === 'swarm') hud.flash('edge');
      else if (ev.k === 'caught') { hud.flash('dark'); try { navigator.vibrate?.(200); } catch { /* 진동 없음 */ } }
      else if (ev.k === 'banner' && !ev.hint) hud.banner(BOSS.turn, 200);   // 1편의 긴 설명(hint)은 말풍선·화살표·빨간 원이 대신한다
      else if (ev.k === 'autoPick') hud.banner(`🎁 ${ev.icon}`);
      if (ev.k === 'kill' && ev.type === 'boss') slow = 50;
    }
  }

  let fpsN = 0, fpsT = 0, worst = 0;
  function meter(ms) {
    if (ms > 500) { fpsN = fpsT = 0; return; }
    fpsN += 1; fpsT += ms; worst = Math.max(worst, ms);
    if (fpsT >= 1000) { hud.text('fps', `${Math.round(1000 * fpsN / fpsT)} fps · low ${Math.round(1000 / worst)} · ${Math.round(scaler.ratio / cap * 100)}%`); fpsN = fpsT = worst = 0; }
  }

  function frame(t) {
    requestAnimationFrame(frame);
    const ms = Math.max(0, t - last); last = t; if (lost) return;
    const dt = Math.min(6, ms / (1000 / 60)); meter(ms);
    if (state === 'play') {
      now += ms; const next = scaler.frame(ms); if (next !== null) { if (next < cap * 0.75) gfx.relax(); resize(); }
      if (!sim.over) {
        acc += Math.min(100, ms) * (slow > 0 ? 0.3 : 1);
        while (acc >= 1000 / TICK && !sim.over) { acc -= 1000 / TICK; sim.step(input.read()); events(); }
        if (sim.over) { endWait = sim.result === 'clear' ? 100 : 45; input.clear(); }
        const boss = sim.bossAlive ? sim.enemies.find((e) => e.type === 'boss') : null; Music.setBoss(!!boss, boss && boss.def);
      } else if ((endWait -= dt) <= 0) { endWait = 0; finish(); }
      if (slow > 0) slow -= dt;
      view.sync(sim, now, dt); if (state === 'play') { hud.update(sim, dt); hud.mission(view.mission); hud.talk(view.talk, at, { x: sim.player.x, y: sim.player.y, h: view.top + view.lift }); }
    } else if (state === 'menu') { now += ms; if (options) view.sync(sample, now, dt); else view.sync(sim, now, dt, true); }
    else if (options) view.sync(sim, now, 0);   // 멈춘 장면에도 외곽선·털 스위치가 바로 보이게
    const k = state === 'play' && !calm.matches ? view.shake * 0.018 : 0;   // '동작 줄이기' 설정이면 화면을 흔들지 않는다
    const who = gfx.flags.follow && !calm.matches ? (state === 'menu' ? options && sample.player : sim.player) : null;   // 반 박자 늦게 따라가는 카메라
    follow.step(who || null, state === 'paused' && !options ? 0 : dt).aim(camera, base, [(Math.random() - 0.5) * k, (Math.random() - 0.5) * k]);
    gfx.render(k ? view.shake : 0);
  }

  hud.switches(gfx, () => saveLook(storage, { skin: want, flags: gfx.flags })); hud.skins(skin); skin(want);
  for (const [id, fn] of Object.entries({ play, again: play, resume, quit: menu, home: menu, pause, gear: () => setOptions(true), gear2: () => setOptions(true), closeset: () => setOptions(false) })) $(id).addEventListener('click', fn);
  const sound = () => { const off = Sfx.isMuted(); hud.text('sound', off ? '🔇' : '🔊'); $('sound').setAttribute('aria-label', off ? UI.soundOff : UI.soundOn); }; sound();
  $('sound').addEventListener('click', () => { Sfx.setMuted(!Sfx.isMuted()); sound(); });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || e.code === 'KeyP') { if (options) setOptions(false); else if (state === 'play') pause(); else resume(); }
    else if (['1', '2', '3'].includes(e.key) && sim.choices) pick(sim.choices, +e.key - 1);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; pause(); hud.show('lost', true); });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; hud.show('lost', false); last = performance.now(); resize(); });

  window.__echo2 = { get sim() { return sim; }, get state() { return state; }, get echoes() { return echoes; }, get input() { return input; }, view, gfx, renderer, scaler, resize, at, events, play, pause, sync: () => view.sync(sim, now, 1) };
  menuInfo(); go('menu'); requestAnimationFrame(frame);
}

try { start(); } catch (e) { console.warn('3D를 시작하지 못함:', e && e.message); document.body.dataset.state = 'failed'; for (const id of ['menu', 'hud']) $(id).hidden = true; $('failed').hidden = false; }

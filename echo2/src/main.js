/* 에코러시 2 시험판: 게임 진행 */
import { PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import EchoSim from '../../src/sim.js';
import '../../src/audio.js';
import '../../src/music.js';
import { fitCamera } from './coords.js';
import { loadEchoes, saveEchoes } from './store.js';
import { Scaler } from './scaler.js';
import { View } from './view.js';
import { createGraphics } from './graphics.js';
import { createInput } from './input.js';
import { createHud, $ } from './hud.js';
import { soundOf } from './events.js';

const { Sim, TICK, MAX_ECHOES } = EchoSim, { Sfx, Music } = window;
const storage = (() => { try { return window.localStorage; } catch { return null; } })();

function start() {
  const canvas = $('c');
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const scene = new Scene(), camera = new PerspectiveCamera(30, 1, 1, 400), view = new View(scene), gfx = createGraphics(renderer, scene, camera, view);
  const input = createInput(canvas), hud = createHud({ onPick: pick, input });
  let { echoes, runs } = loadEchoes(storage), state = 'menu', sim = new Sim({ seed: 1, echoes: [] });
  let last = performance.now(), acc = 0, slow = 0, endWait = 0, now = 0, lost = false;
  const cap = Math.min(2, window.devicePixelRatio || 1), base = { p: null };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), scaler = new Scaler(cap);
  let saved = true;

  function resize() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
    const d = fitCamera(camera, w / h, Math.min(0.2, 62 / h), Math.min(0.1, 16 / h));
    base.p = camera.position.clone(); gfx.resize(w, h, scaler.ratio, d);
  }
  addEventListener('resize', resize); resize();

  function go(next) {
    state = next; input.clear(); document.body.dataset.state = next;
    for (const s of ['menu', 'paused', 'end']) hud.show(s, s === next);
    hud.show('hud', next === 'play' || next === 'paused'); if (next !== 'play') hud.show('settings', false);
    last = performance.now();
  }
  const menuInfo = () => hud.text('menuinfo', echoes.length ? `함께할 에코 ${echoes.length}명 · 지금까지 ${runs}판` : '첫 판이에요. 이번 판의 내가 다음 판의 에코가 돼요.');

  function play() {
    Sfx.unlock(); sim = new Sim({ seed: (Math.random() * 2 ** 32) >>> 0, echoes, world: 'school' });
    view.reset(); hud.clear(); acc = 0; slow = 0; endWait = 0; go('play'); Music.play('school'); Music.resume();
  }
  function pause() { if (state === 'play' && !endWait) { go('paused'); Music.pause(); } }
  function resume() { if (state === 'paused' && !lost) { go('play'); Music.resume(); } }
  function menu() { Music.stop(); sim = new Sim({ seed: 1, echoes: [] }); view.reset(); hud.clear(); menuInfo(); go('menu'); }

  function finish() {
    const before = echoes.length, r = EchoSim.addEcho(echoes, sim.exportEcho(), MAX_ECHOES); echoes = r.list; runs += 1;
    saved = saveEchoes(storage, { echoes, runs });
    const clear = sim.result === 'clear'; Music.stop(); Sfx.play(clear ? 'win' : 'lose');
    hud.text('endtitle', clear ? '시험 불안을 극복했어요!' : sim.result === 'survive' ? '끝까지 버텼어요!' : '괜찮아요, 잘했어요');
    hud.text('endtext', r.removed.length ? '새 에코가 들어오고, 가장 짧았던 에코는 쉬러 갔어요.' : `이번 판의 내가 에코가 됐어요. 다음 판은 에코 ${echoes.length}명과 함께해요.`);
    const sec = Math.floor(sim.tick / TICK);
    hud.text('endstats', `${Math.floor(sec / 60)}분 ${sec % 60}초 · Lv ${sim.player.level} · 물리친 방해 ${sim.kills} · 선행 ${sim.deeds.done}`);
    hud.text('endsave', saved ? '' : '이 기기에는 저장할 수 없어서, 창을 닫으면 에코가 사라져요.');
    hud.clear(); go('end'); return before;
  }

  function pick(list, i) { if (state === 'play' && sim.choices === list && list[i]) { Sfx.play('click'); sim.choose(list[i].id); events(); } }
  function events() {
    for (const ev of sim.drainEvents()) {
      view.event(ev, sim); const s = soundOf(ev); if (s) Sfx.play(s);
      if (ev.k === 'hurt') { hud.flash('hurt'); try { navigator.vibrate?.(Math.min(120, 20 + ev.dmg * 3)); } catch { /* 진동 없음 */ } }
      else if (ev.k === 'boss') hud.banner(ev.text, 110);
      else if (ev.k === 'synergy') hud.banner(`시너지: ${ev.name}`);
      else if (ev.k === 'swarm') hud.flash('edge');
      else if (ev.k === 'banner' && (!ev.hint || echoes.length === 0)) hud.banner(ev.text, 170);   // 설명 문구는 첫 판에만
      if (ev.k === 'kill' && ev.type === 'boss') slow = 50;
    }
  }

  let fpsN = 0, fpsT = 0, worst = 0;
  function meter(ms) {
    if (ms > 500) { fpsN = fpsT = 0; return; }
    fpsN += 1; fpsT += ms; worst = Math.max(worst, ms);
    if (fpsT >= 1000) { hud.text('fps', `초당 ${Math.round(1000 * fpsN / fpsT)}장 · 가장 느린 순간 ${Math.round(1000 / worst)}장 · 해상도 ${Math.round(scaler.ratio / cap * 100)}%`); fpsN = fpsT = worst = 0; }
  }

  function frame(t) {
    requestAnimationFrame(frame);
    const ms = Math.max(0, t - last); last = t; if (lost) return;
    const dt = Math.min(6, ms / (1000 / 60)); meter(ms);
    if (state === 'play') {
      now += ms; const next = scaler.frame(ms); if (next !== null) resize();
      if (!sim.over) {
        acc += Math.min(100, ms) * (slow > 0 ? 0.3 : 1);
        while (acc >= 1000 / TICK && !sim.over) { acc -= 1000 / TICK; sim.step(input.read()); events(); }
        if (sim.over) { endWait = sim.result === 'clear' ? 100 : 45; input.clear(); }
        const boss = sim.bossAlive ? sim.enemies.find((e) => e.type === 'boss') : null; Music.setBoss(!!boss, boss && boss.def);
      } else if ((endWait -= dt) <= 0) { endWait = 0; finish(); }
      if (slow > 0) slow -= dt;
      view.sync(sim, now, dt); if (state === 'play') hud.update(sim, dt);
    } else if (state === 'menu') { now += ms; view.sync(sim, now, dt); }
    const k = state === 'play' && !calm.matches ? view.shake * 0.018 : 0;   // '동작 줄이기' 설정이면 화면을 흔들지 않는다
    camera.position.set(base.p.x + (Math.random() - 0.5) * k, base.p.y + (Math.random() - 0.5) * k, base.p.z);
    gfx.render();
  }

  hud.switches(gfx, () => {});
  for (const [id, fn] of Object.entries({ play, again: play, resume, quit: menu, home: menu, pause, gear: () => hud.show('settings', $('settings').hidden), gear2: () => hud.show('settings', $('settings').hidden), closeset: () => hud.show('settings', false) })) $(id).addEventListener('click', fn);
  const sound = () => hud.text('sound', Sfx.isMuted() ? '소리 꺼짐' : '소리 켜짐'); sound();
  $('sound').addEventListener('click', () => { Sfx.setMuted(!Sfx.isMuted()); sound(); });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || e.code === 'KeyP') { if (state === 'play') pause(); else resume(); }
    else if (['1', '2', '3'].includes(e.key) && sim.choices) pick(sim.choices, +e.key - 1);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; pause(); hud.show('lost', true); });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; hud.show('lost', false); last = performance.now(); resize(); });

  window.__echo2 = { get sim() { return sim; }, get state() { return state; }, get echoes() { return echoes; }, get input() { return input; }, view, gfx, renderer, events, play, pause, sync: () => view.sync(sim, now, 1) };
  menuInfo(); go('menu'); requestAnimationFrame(frame);
}

try { start(); } catch (e) { console.warn('3D를 시작하지 못함:', e && e.message); document.body.dataset.state = 'failed'; for (const id of ['menu', 'hud']) $(id).hidden = true; $('failed').hidden = false; }

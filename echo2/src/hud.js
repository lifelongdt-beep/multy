/* 3D 위에 얹는 글자 화면 */
import EchoSim from '../../src/sim.js';
import { BOSS, EFFECTS, ITEMS, PICK, SKINS, UI } from './words.js';
const { TICK, TUNING, UPGRADES } = EchoSim;
export const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const text = (id, s) => { const e = $(id); if (e.textContent !== s) e.textContent = s; };

export function createHud({ onPick, input }) {
  let shown = null, bannerT = 0, bag = '';
  const bubbles = [...Array(4)].map(() => { const e = el('div', 'bubble'); e.hidden = true; $('talk').append(e); return e; });
  const show = (id, on) => { $(id).hidden = !on; };

  function cards(sim) {
    const list = sim.choices;
    if (list !== shown) {
      shown = list; const box = $('cards'); box.replaceChildren(); box.hidden = !list; document.body.classList.toggle('choosing', !!list);
      if (list) {
        const head = el('div', 'chead'), bar = el('div', 'ctime'); bar.append(el('i'));
        head.append(el('span', '', PICK[sim.choiceKind] || PICK.levelup), bar); box.append(head);
        const row = el('div', 'crow');
        list.forEach((u, i) => {
          const b = el('button', `card ${sim.choiceKind}`), lv = sim.player.stats[u.id], [name, effect] = ITEMS[u.id] || [u.id, ''];
          const words = el('span', 'cw'); words.append(el('b', '', name), el('small', '', lv ? `${effect} · Lv ${lv + 1}` : effect)); b.append(el('span', 'ic', u.icon), words); b.setAttribute('aria-label', `${name} ${effect}`);
          let press = null;   // 톡 누르면 선택, 누른 채 12px 넘게 끌면 선택하지 않고 이동
          b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); press = { x: e.clientX, y: e.clientY, moved: false }; });
          b.addEventListener('pointermove', (e) => {
            if (!press) return;
            if (!press.moved && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 12) { press.moved = true; input.start(press.x, press.y); }
            if (press.moved) input.move(e.clientX, e.clientY);
          });
          b.addEventListener('pointerup', () => { const q = press; press = null; if (q && q.moved) input.end(); else if (q) onPick(list, i); });
          b.addEventListener('pointercancel', () => { if (press && press.moved) input.end(); press = null; });
          b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(list, i); } });
          row.append(b);
        });
        box.append(row);
      }
    }
    if (list) $('cards').querySelector('.ctime i').style.transform = `scaleX(${Math.max(0, 1 - sim.choiceT / (TUNING.choiceAutoSec * TICK))})`;
  }

  return {
    show,
    banner(s, t = 130) { text('banner', s); bannerT = t; show('banner', true); },
    flash(id) { const e = $(id); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); },
    update(sim, dt) {
      const p = sim.player, left = Math.max(0, Math.ceil((sim.runTicks - sim.tick) / TICK));
      $('hp').style.transform = `scaleX(${Math.max(0, p.hp / p.maxhp)})`; $('xp').style.transform = `scaleX(${Math.min(1, p.xp / p.need)})`;
      $('hpbar').classList.toggle('low', p.hp / p.maxhp < 0.3);
      text('level', `Lv ${p.level}`); text('time', sim.tick >= sim.runTicks ? UI.overtime : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
      text('echoes', `${sim.echoes.filter((e) => e.alive && !e.down).length}/${sim.echoes.length}`);
      text('hearts', '♥'.repeat(sim.deeds.gauge) + '♡'.repeat(Math.max(0, TUNING.deedGaugeNeed - sim.deeds.gauge)));
      const mine = UPGRADES.filter((u) => p.stats[u.id] && !u.instant), key = mine.map((u) => u.id + p.stats[u.id]).join();
      if (key !== bag) { bag = key; $('items').replaceChildren(...mine.map((u) => { const e = el('span', '', u.icon); if (p.stats[u.id] > 1) e.append(el('b', '', p.stats[u.id])); return e; })); }
      const boss = sim.enemies.find((e) => e.type === 'boss'); show('boss', !!boss);
      if (boss) { text('bossname', `${BOSS.name} ${boss.phase}/3`); $('bosshp').style.transform = `scaleX(${Math.max(0, boss.hp / boss.maxhp)})`; }
      show('road', !!sim.run); if (sim.run) {   // 보스 · 나 · 교문
        const me = sim.tick / sim.due, gap = Math.max(0, p.y - sim.front()) / 560; $('me').style.left = `${8 + 82 * me}%`; $('foe').style.left = `${Math.max(0, 8 + 82 * me - 4 - 20 * gap)}%`; $('roadfill').style.transform = `scaleX(${me})`; $('road').setAttribute('aria-label', `${Math.round(me * 100)}%`);
      }
      if (bannerT > 0 && (bannerT -= dt) <= 0) show('banner', false);
      cards(sim);
    },
    /** 길 안내: 다친 친구와 보건실까지 */
    mission(m) {
      show('mission', !!m); if (!m) return;
      $('mission').classList.toggle('wait', m.waiting); show('missionwait', m.waiting); text('missionwait', UI.stay);
      $('missionbar').style.transform = `scaleX(${m.progress})`; $('mission').setAttribute('aria-label', `${Math.round(m.progress * 100)}%`);
    },
    /** 말풍선: 머리 위에 작게. at(x, y, h) → 화면 좌표 */
    /** me: 내 자리와 머리 높이. 말풍선이 내 얼굴을 가리면 머리 위로 올린다 */
    talk(list, at, me) {
      const top = me && at(me.x, me.y, me.h), chin = me && at(me.x, me.y, me.h * 0.4);
      bubbles.forEach((b, i) => {
        const s = list[i]; b.hidden = !s; if (!s) return;
        if (b.textContent !== s.text) { b.textContent = s.text; b.half = 0; } b.dataset.tone = s.tone;
        b.half ||= b.offsetWidth / 2; const q = at(s.x, s.y, s.h), x = Math.max(b.half + 4, Math.min(innerWidth - b.half - 4, q.x)); let y = q.y;
        if (me && Math.abs(x - top.x) < b.half + 20 && y > top.y && y - 26 < chin.y) y = top.y;
        b.style.transform = `translate(${x - b.half}px, ${y}px) translateY(-100%)`; b.style.setProperty('--tail', `${Math.max(10, Math.min(b.half * 2 - 10, q.x - x + b.half))}px`);
      });
    },
    clear() { shown = null; $('cards').hidden = true; document.body.classList.remove('choosing'); bannerT = 0; for (const id of ['banner', 'boss', 'mission', 'road']) show(id, false); for (const b of bubbles) b.hidden = true; },
    /** 스킨 고르기 단추 (시작 화면과 설정에 하나씩) */
    skins(onPick) {
      for (const box of document.querySelectorAll('.seg')) for (const [k, name] of Object.entries(SKINS)) { const b = el('button', '', name); b.type = 'button'; b.dataset.skin = k; b.addEventListener('click', () => onPick(k)); box.append(b); }
    },
    skin(name, progress = 1) {
      for (const b of document.querySelectorAll('[data-skin]')) b.setAttribute('aria-pressed', String(b.dataset.skin === name));
      const busy = progress < 1; document.querySelector('#settings [data-skin="real"]').textContent = busy ? `${Math.round(progress * 100)}%` : SKINS.real; $('play').disabled = busy; text('play', busy ? `${UI.loading} ${Math.round(progress * 100)}%` : UI.play);
    },
    switches(gfx, onChange) {
      const chip = (icon, name, tap) => { const b = el('button', 'chip'); b.type = 'button'; b.append(el('span', '', icon), el('small', '', name)); b.addEventListener('click', () => { tap(); paint(); onChange(); }); $('effects').append(b); return b; };
      const every = () => Object.values(gfx.flags).every(Boolean), press = (b, on) => b.setAttribute('aria-pressed', String(on));
      const list = Object.entries(EFFECTS).map(([k, [icon, name]]) => { const b = chip(icon, name, () => gfx.set(k, !gfx.flags[k])); b.dataset.fx = k; return b; });
      const all = chip('✅', UI.all, () => { const on = !every(); for (const k of Object.keys(EFFECTS)) gfx.set(k, on); }); all.id = 'allfx'; $('closeset').before(all);
      const paint = () => { for (const b of list) press(b, gfx.flags[b.dataset.fx]); press(all, every()); }; paint();
    },
    text,
  };
}

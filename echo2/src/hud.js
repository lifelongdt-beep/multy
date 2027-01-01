/* 3D 위에 얹는 글자 화면 */
import EchoSim from '../../src/sim.js';
import { EFFECTS } from './graphics.js';
const { TICK, TUNING, UPGRADES } = EchoSim;
export const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const text = (id, s) => { const e = $(id); if (e.textContent !== s) e.textContent = s; };

export function createHud({ onPick, input }) {
  let shown = null, bannerT = 0;
  const show = (id, on) => { $(id).hidden = !on; };

  function cards(sim) {
    const list = sim.choices;
    if (list !== shown) {
      shown = list; const box = $('cards'); box.replaceChildren(); box.hidden = !list;
      if (list) {
        box.append(el('div', 'ctitle', sim.choiceKind === 'helper' ? '담임 선생님의 조언' : sim.choiceKind === 'deed' ? '고마워! 선물을 골라요' : '성장! 하나를 골라요'));
        const row = el('div', 'crow');
        list.forEach((u, i) => {
          const b = el('button', `card ${sim.choiceKind}`), lv = sim.player.stats[u.id];
          b.append(el('span', 'ic', u.icon), el('b', '', u.name), el('small', '', lv ? `Lv${lv} → ${lv + 1}` : u.desc));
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
        const bar = el('div', 'ctime'); bar.append(el('i')); box.append(row, bar);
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
      text('level', `Lv ${p.level}`); text('time', sim.tick >= sim.runTicks ? '연장전' : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
      text('echoes', `에코 ${sim.echoes.filter((e) => e.alive && !e.down).length}/${sim.echoes.length}`);
      text('hearts', '♥'.repeat(sim.deeds.gauge) + '♡'.repeat(Math.max(0, TUNING.deedGaugeNeed - sim.deeds.gauge)));
      text('items', UPGRADES.filter((u) => p.stats[u.id] && !u.instant).map((u) => `${u.icon}${p.stats[u.id]}`).join(' '));
      const boss = sim.enemies.find((e) => e.type === 'boss'); show('boss', !!boss);
      if (boss) { text('bossname', `${boss.label} ${boss.phase}/3`); $('bosshp').style.transform = `scaleX(${Math.max(0, boss.hp / boss.maxhp)})`; }
      if (bannerT > 0 && (bannerT -= dt) <= 0) show('banner', false);
      cards(sim);
    },
    clear() { shown = null; $('cards').hidden = true; bannerT = 0; show('banner', false); show('boss', false); },
    switches(gfx, onChange) {
      for (const [k, name] of Object.entries(EFFECTS)) {
        const l = el('label', 'sw'), i = el('input'); i.type = 'checkbox'; i.checked = gfx.flags[k]; i.dataset.fx = k;
        i.addEventListener('change', () => { gfx.set(k, i.checked); onChange(); }); l.append(el('span', '', name), i); $('effects').append(l);
      }
      $('allfx').addEventListener('click', () => { const on = !Object.values(gfx.flags).every(Boolean); document.querySelectorAll('[data-fx]').forEach((i) => { i.checked = on; gfx.set(i.dataset.fx, on); }); onChange(); });
    },
    text,
  };
}

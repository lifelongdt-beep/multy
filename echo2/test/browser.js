/* 실제 브라우저에서 처음부터 끝까지 확인:  npm run test:browser  (Playwright가 있는 환경에서) */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';

const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require(execSync('npm root -g').toString().trim() + '/playwright'); }
const PAGE = new URL('../dist/index.html', import.meta.url).href;
const errors = [];
const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function open(viewport, init) {
  const ctx = await browser.newContext({ viewport, hasTouch: true });
  if (init) await ctx.addInitScript(init);
  // 전 세계용: 노는 동안 화면에 한국어가 한 번이라도 나오면 기록한다
  await ctx.addInitScript(() => { window.korean = []; addEventListener('DOMContentLoaded', () => new MutationObserver((l) => { for (const m of l) { const t = m.target === document.body ? '' : m.target.textContent; if (/[가-힣]/.test(t)) window.korean.push(t.slice(0, 80)); } }).observe(document.getElementById('hud').parentNode, { childList: true, subtree: true, characterData: true })); });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => { if (!/^(file|blob|data):/.test(r.url())) errors.push('외부 요청 ' + r.url()); });
  await page.goto(PAGE);
  return page;
}
const state = (p) => p.evaluate(() => __echo2.state);
async function step(name, fn) { const t = Date.now(); await fn(); console.log('ok', name, `(${((Date.now() - t) / 1000).toFixed(1)}초)`); }

const english = async (p) => assert.deepEqual(await p.evaluate(() => [...window.korean, ...(document.body.innerText.match(/[가-힣]+/g) || [])]), []);

async function flow() {
  const p = await open({ width: 390, height: 844 });
  await step('처음 화면과 시작', async () => {
    assert.equal(await state(p), 'menu');
    await p.waitForSelector('#play:not([disabled])', { timeout: 60000 });   // 사실적 모형을 빚는 동안 기다린다
    assert.equal(await p.evaluate(() => __echo2.gfx.skin), 'real');
    await p.click('#play');
    assert.equal(await state(p), 'play');
  });
  await step('길이 흐르고, 어둠과 장애물이 보이고, 진행 줄이 움직인다', async () => {
    assert.ok(await p.isVisible('#road')); const at = () => p.evaluate(() => [__echo2.sim.dist, parseFloat(document.getElementById('me').style.left), __echo2.view.room.kits.class.filter(([m]) => m.visible).map(([m]) => m.position.z).join()]), a = await at();
    await p.waitForFunction((d) => __echo2.sim.dist > d + 60, a[0]); await p.evaluate(() => { const g = __echo2, s = g.sim; while (s.tick < 600) { s.player.hp = s.player.maxhp; if (s.choices) s.choose(s.choices[0].id); s.step({ dx: 0, dy: 0 }); } s.blocks.push({ kind: 'desk', x: 60, y: 500, w: 54, h: 32, hp: 9, maxhp: 9, vx: 0, flash: 0, id: 1 }); g.events(); });
    await p.waitForFunction(() => __echo2.view.wave.group.visible && __echo2.view.enemy.giant.mesh.count === 1 && __echo2.view.block.desk.mesh.count > 0); const b = await at(); assert.ok(b[1] > a[1], `${a} → ${b}`); assert.notEqual(a[2], b[2]);
  });
  await step('끌면 그쪽으로 움직인다', async () => {
    const x0 = await p.evaluate(() => __echo2.sim.player.x);
    await p.mouse.move(195, 700); await p.mouse.down(); await p.mouse.move(260, 700, { steps: 4 });
    await p.waitForFunction((x) => __echo2.sim.player.x > x + 15, x0);
    await p.mouse.up();
    assert.deepEqual(await p.evaluate(() => ({ ...__echo2.input.read() })), { dx: 0, dy: 0 });
  });
  await step('카드 위에서 끌면 이동만 하고 카드는 남는다', async () => {
    await p.evaluate(() => { const s = __echo2.sim; s.choices = null; s._levelUp(); s.choiceT = -600; s.drainEvents(); });
    const q = await (await p.waitForSelector('.card')).boundingBox();
    await p.mouse.move(q.x + 30, q.y + 30); await p.mouse.down(); await p.mouse.move(q.x + 90, q.y + 30, { steps: 5 });
    assert.ok(await p.evaluate(() => __echo2.input.read().dx > 0.5));
    await p.mouse.up();
    assert.ok(await p.evaluate(() => !!__echo2.sim.choices && __echo2.input.read().dx === 0));
  });
  await step('카드를 톡 누르면 그 아이템을 얻는다', async () => {
    const id = await p.evaluate(() => __echo2.sim.choices[1].id);
    const q = await (await p.$$('.card'))[1].boundingBox();
    await p.mouse.click(q.x + q.width / 2, q.y + q.height / 2);
    assert.equal(await p.evaluate(() => __echo2.sim.choices), null);
    assert.ok(await p.evaluate((i) => __echo2.sim.player.stats[i] > 0 || i === 'heal', id));
  });
  await step('스킨을 바꿔도 이어서 놀 수 있고, 모양이 실제로 바뀐다', async () => {
    const heavy = () => p.evaluate(() => __echo2.view.person.kid.mesh.geometry.getAttribute('position').count);
    const real = await heavy(); await p.click('#pause'); await p.click('#gear2');
    await p.click('#settings [data-skin="toy"]'); await p.waitForFunction(() => __echo2.gfx.skin === 'toy'); const toy = await heavy(); assert.ok(toy < real, `${toy} < ${real}`);
    assert.equal(await p.getAttribute('#settings [data-skin="toy"]', 'aria-pressed'), 'true');
    await p.click('#settings [data-skin="real"]'); await p.waitForFunction(() => __echo2.gfx.skin === 'real'); assert.equal(await heavy(), real);
    await p.click('#closeset'); await p.click('#resume');
  });
  await step('멈춘 채로 효과를 꺼도 그 자리에서 바로 바뀐다', async () => {
    const line = () => p.evaluate(() => __echo2.view.person.kid.lines.some((l) => l.visible)), tick = await p.evaluate(() => __echo2.sim.tick + (__echo2.pause(), 0));
    await p.click('#gear2'); assert.equal(await line(), true);
    await p.click('[data-fx="line"]'); await p.waitForFunction(() => !__echo2.view.person.kid.lines.some((l) => l.visible));
    assert.equal(await p.getAttribute('[data-fx="line"]', 'aria-pressed'), 'false'); assert.equal(await p.getAttribute('#allfx', 'aria-pressed'), 'false');
    await p.click('#allfx'); await p.waitForFunction(() => __echo2.view.person.kid.lines.every((l) => l.visible)); assert.equal(await p.evaluate(() => __echo2.sim.tick), tick);
    await p.keyboard.press('Escape'); assert.equal(await state(p), 'paused'); assert.ok(await p.isVisible('#resume')); await p.click('#resume');
  });
  await step('다친 친구가 나오면 안내판과 말풍선이 보인다', async () => {
    await p.evaluate(() => { const s = __echo2.sim; while (!(s.deeds.escort && s.deeds.escort.state === 'walk')) { s.player.hp = s.player.maxhp; if (s.choices) s.choose(s.choices[0].id); s.step({ dx: 0, dy: 0 }); } __echo2.events(); });
    await p.waitForSelector('#mission:not([hidden])'); assert.match(await p.textContent('#mission'), /🎁×2/);
    await p.waitForFunction(() => [...document.querySelectorAll('.bubble:not([hidden])')].some((b) => /nurse/.test(b.textContent)));
  });
  await step('화면을 숨기면 멈추고, 계속하기로 돌아온다', async () => {
    await p.evaluate(() => { window.hide = true; Object.defineProperty(document, 'hidden', { get: () => window.hide, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); window.hide = false; });
    assert.equal(await state(p), 'paused');
    const t = await p.evaluate(() => __echo2.sim.tick);
    await p.waitForTimeout(300);
    assert.equal(await p.evaluate(() => __echo2.sim.tick), t);
    await p.click('#resume');
    assert.equal(await state(p), 'play');
  });
  await step('화면에 한국어가 한 번도 나오지 않는다', () => english(p)); await p.context().close();
}

async function effects() {
  const p = await open({ width: 390, height: 844 }); await p.waitForSelector('#play:not([disabled])', { timeout: 60000 });
  await step('효과를 하나씩 끄고 켜도 오류가 없다', async () => {
    await p.click('#play'); await p.waitForFunction(() => __echo2.sim.tick > 3); await p.click('#pause'); await p.click('#gear2');
    for (const i of await p.$$('[data-fx]')) { await i.click(); await p.waitForTimeout(120); }
    assert.ok(await p.evaluate(() => Object.values(__echo2.gfx.flags).every((v) => !v)));
    await p.click('#allfx');
    assert.ok(await p.evaluate(() => Object.values(__echo2.gfx.flags).every(Boolean)));
    await p.click('#closeset'); await p.click('#resume');
  });
  await step('들판에서는 풀·꽃·새가 보이고, 스위치를 끄면 사라지고, 카메라가 주인공을 조금 따라간다', async () => {
    await p.evaluate(() => { const g = __echo2, s = g.sim; while (!(s.zones[2] && s.zones[2].from - s.dist < 330)) { s.player.hp = s.player.maxhp; if (s.choices) s.choose(s.choices[0].id); s.step({ dx: 1, dy: 0 }); } s.step = () => {}; g.events(); });
    const see = () => p.evaluate(() => { const v = __echo2.view; return { grass: v.room.field.live.some((m) => m.visible), birds: v.birds.rest.mesh.count + v.birds.fly.mesh.count, dusk: v.materials.room && __echo2.gfx.flags.sunset ? v.room.day : 0, x: __echo2.at(180, 320, 0).x }; });
    await p.waitForFunction(() => __echo2.view.birds.rest.mesh.count + __echo2.view.birds.fly.mesh.count > 0 && __echo2.at(180, 320, 0).x < innerWidth / 2 - 0.5); const on = await see(); assert.ok(on.grass && on.birds > 0 && on.dusk > 0.5, JSON.stringify(on));
    await p.evaluate(() => { for (const k of ['grass', 'sunset', 'birds', 'follow']) __echo2.gfx.set(k, false); }); await p.waitForFunction(() => Math.abs(__echo2.at(180, 320, 0).x - innerWidth / 2) < 0.05); const off = await see(); assert.ok(!off.grass && off.birds === 0, JSON.stringify(off));
  });
  await p.context().close();
}

async function finish() {
  const p = await open({ width: 390, height: 844 }); await p.waitForSelector('#play:not([disabled])', { timeout: 60000 }); await p.click('#play');
  await step('보스를 극복하면 연출 뒤 결과가 나온다', async () => {
    await p.evaluate(() => {
      const s = __echo2.sim;
      while (!s.bossAlive) { s.player.hp = 110; s.step({ dx: 0, dy: 0 }); s.drainEvents(); }
    });
    await p.waitForSelector('#boss:not([hidden])'); assert.ok(!(await p.isVisible('#road')));
    await p.waitForFunction(() => __echo2.view.enemy.boss.mesh.count === 1 && __echo2.view.enemy.giant.mesh.count === 0);   // 돌아서면 마주 본 모습이 된다
    // 남은 시간을 빨리 보내며 보스 체력을 1로 유지 → 공격이 닿으면 극복
    await p.evaluate(() => {
      const s = __echo2.sim;
      for (let i = 0; i < 20000 && !s.over; i++) {
        s.player.hp = 110;
        const b = s.enemies.find((e) => e.type === 'boss');
        if (b) b.hp = 1;
        s.step({ dx: 0, dy: 0 });
        __echo2.events();
      }
    });
    await p.waitForFunction(() => __echo2.state === 'end', null, { timeout: 30000 });
    assert.match(await p.textContent('#endtitle'), /did it/);
    assert.equal(await p.evaluate(() => __echo2.echoes.length), 1);
  });
  await step('다음 판에 에코가 나오고, 새로고침해도 남는다', async () => {
    await p.click('#again');
    assert.equal(await p.evaluate(() => __echo2.sim.echoes.length), 1);
    await p.waitForFunction(() => __echo2.view.ally.star?.mesh.count === 1 && __echo2.view.person.kid.mesh.count === 1);
    assert.deepEqual(await p.evaluate(() => Object.keys(__echo2.view.ally)), ['star']);
    await p.reload(); await p.waitForFunction(() => window.__echo2); await p.waitForSelector('#play:not([disabled])', { timeout: 60000 });
    assert.equal(await p.evaluate(() => __echo2.echoes.length), 1);
    assert.deepEqual(await p.evaluate(() => Object.keys(localStorage).filter((k) => !k.startsWith('echo2-'))), []);
  });
  await step('그만두면 에코로 남지 않는다', async () => {
    await p.click('#play'); await p.click('#pause'); await p.click('#quit');
    assert.equal(await state(p), 'menu');
    assert.equal(await p.evaluate(() => __echo2.echoes.length), 1);
  });
  await step('3D가 끊기면 멈추고 안내한 뒤 되살아난다', async () => {
    await p.click('#play');
    await p.evaluate(() => { window.ext = __echo2.renderer.getContext().getExtension('WEBGL_lose_context'); window.ext.loseContext(); });
    await p.waitForSelector('#lost:not([hidden])');
    assert.equal(await state(p), 'paused');
    await p.evaluate(() => window.ext.restoreContext());
    await p.waitForSelector('#lost', { state: 'hidden' });
    await p.click('#resume');
    assert.equal(await state(p), 'play');
    await p.waitForTimeout(400);
  });
  await step('결과 화면까지도 한국어가 나오지 않는다', () => english(p));
  await p.context().close();
}

async function optionSizes() {
  for (const [w, h] of [[320, 568], [390, 844], [844, 390], [820, 1180]]) await step(`화면 ${w}×${h}에서 그래픽 옵션을 열어도 교실이 다 보인다`, async () => {
    const p = await open({ width: w, height: h }, () => localStorage.setItem('echo2-look', '{"skin":"toy","flags":{"bloom":false,"shadow":false}}')), before = () => p.evaluate(() => { const q = __echo2.at(0, 640, 0); return `${q.x.toFixed(6)} ${q.y.toFixed(6)}`; }), home = await before();
    const check = async () => {
      assert.ok(!(await p.isVisible('#menu .panel')) && !(await p.isVisible('#paused .panel')), '다른 창이 남아 있음');
      const r = await p.evaluate(() => { const g = __echo2, b = document.querySelector('#settings').getBoundingClientRect(); return { box: [b.left, b.top, b.right, b.bottom], field: [[0, 0], [360, 0], [360, 640], [0, 640], [180, 640]].map(([x, y]) => g.at(x, y, 0)), chips: [...document.querySelectorAll('.chip')].map((c) => [c.offsetWidth, c.offsetHeight, c.querySelector('small').scrollWidth]) }; }), [l, t, rr, bt] = r.box;
      assert.ok(l >= 0 && t >= 0 && rr <= w && bt <= h && (rr - l) * (bt - t) < w * h * 0.28, JSON.stringify(r.box));
      for (const q of r.field) assert.ok(!(q.x > l + 8 && q.x < rr - 8 && q.y > t + 2 && q.y < bt), `옵션이 경기장을 가림 ${JSON.stringify(r)}`);
      assert.ok(await p.evaluate(() => { const b = document.querySelector('#settings').getBoundingClientRect(); const ok = [...document.querySelectorAll('#settings button')].every((x) => { x.scrollIntoView({ inline: 'nearest', block: 'nearest' }); const q = x.getBoundingClientRect(); return q.left >= b.left && q.right <= b.right && x.scrollWidth <= x.clientWidth; }); document.querySelector('#effects').scrollLeft = 0; return ok; }), '옆으로 밀어도 보이지 않는 단추가 있음');
      assert.equal(r.chips.length, 17); assert.ok(await p.isDisabled('[data-fx="fur"]'), '장난감 그림에는 털이 없다'); for (const [cw, ch, text] of r.chips) assert.ok(cw >= 44 && ch >= 44 && text <= cw, `단추 ${cw}×${ch}, 글자 ${text}`);
    };
    await p.click('#gear'); await p.waitForFunction(() => Object.values(__echo2.view.enemy).filter((e) => e.mesh.count).length >= 4);   // 시작 화면에서도 적이 함께 보인다
    await check(); await p.click('#closeset'); assert.ok(await p.isVisible('#play')); assert.equal(await before(), home); await p.waitForFunction(() => Object.values(__echo2.view.enemy).every((e) => !e.mesh.count));
    await p.click('#play'); await p.waitForFunction(() => __echo2.sim.tick > 3); await p.evaluate(() => __echo2.pause()); await p.click('#gear2'); await check();
    await p.click('#closeset'); await p.click('#resume'); assert.equal(await state(p), 'play'); assert.ok(await p.isVisible('#hud')); await p.context().close();
  });
}

async function others() {
  for (const [w, h] of [[320, 568], [390, 844], [844, 390], [820, 1180]]) {
    await step(`화면 ${w}×${h}에서 시작되고, 카드가 경기장을 가리지 않는다`, async () => {
      const p = await open({ width: w, height: h }, () => localStorage.setItem('echo2-look', '{"skin":"toy"}'));
      const q = await (await p.$('#play')).boundingBox();
      assert.ok(q.y >= 0 && q.y + q.height <= h, JSON.stringify(q));
      await p.click('#play');
      await p.waitForFunction(() => __echo2.sim.tick > 3);
      // 선택 카드와 알림이 경기장(적과 총알이 다니는 곳)을 가리지 않는다
      const r = await p.evaluate(async () => {
        const g = __echo2, s = g.sim; s.choices = null; s._levelUp(); s.choiceT = -6000; s.drainEvents(); await new Promise((k) => setTimeout(k, 400));
        const at = (x, y) => g.at(x, y, 0), box = (q) => { const b = document.querySelector(q).getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; };
        for (const id of ['road', 'boss', 'mission', 'banner']) document.getElementById(id).hidden = true; document.getElementById('boss').hidden = false; const info = [box('#info')]; document.getElementById('boss').hidden = true; document.getElementById('road').hidden = false; document.getElementById('mission').hidden = false; info.push(box('#info')); document.getElementById('mission').hidden = true; document.body.classList.remove('choosing'); document.getElementById('items').textContent = '📝1 📍2 💯1'; const bag = box('#items'); document.body.classList.add('choosing');
        return { info, bag, field: [at(0, 0), at(360, 0), at(360, 640), at(0, 640)], cards: box('#cards'), each: [...document.querySelectorAll('.card')].map((c) => { const b = c.getBoundingClientRect(); return [b.width, b.height]; }) };
      });
      const [a, b, c, d] = r.field, inside = (x, y) => { const k = (y - a.y) / (d.y - a.y); return k > 0 && k < 1 && x > a.x + (d.x - a.x) * k && x < b.x + (c.x - b.x) * k; }, [x0, y0, x1, y1] = r.cards;
      for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1], [(x0 + x1) / 2, y0]]) assert.ok(!inside(x, y), `카드가 경기장을 가림 ${JSON.stringify(r)}`);
      for (const [l, t, rr, bt] of [...r.info, r.bag]) for (const [x, y] of [[l, t], [rr, t], [l, bt], [rr, bt], [(l + rr) / 2, bt - 2]]) assert.ok(!inside(x, y), `알림이 경기장을 가림 ${JSON.stringify(r)}`);
      assert.ok(x0 >= 0 && x1 <= w && y1 <= h, JSON.stringify(r.cards)); for (const [cw, ch] of r.each) assert.ok(cw >= 44 && ch >= 44 && ch <= 56, `카드 크기 ${cw}×${ch}`);
      await p.context().close();
    });
  }
  await step('3D를 못 쓰면 빈 화면 대신 안내가 나온다', async () => {
    const p = await open({ width: 390, height: 844 }, () => {
      const g = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); };
    });
    assert.ok(await p.isVisible('#failed'));
    assert.ok(!(await p.isVisible('#menu')));
    await p.context().close();
  });
}

// 나눠 돌릴 때: node test/browser.js flow | effects | finish | sizes | options (여러 창에서 동시에)
const parts = { flow, effects, finish, sizes: others, options: optionSizes }, pick = process.argv[2];
assert.ok(!pick || parts[pick], `없는 묶음: ${pick}`);
try { await Promise.all((pick ? [parts[pick]] : Object.values(parts)).map((f) => f())); } finally { await browser.close(); }
// 3D를 일부러 막거나 끊었을 때 three.js가 남기는 안내는 오류로 세지 않는다
const real = errors.filter((e) => !/Error creating WebGL context|WebGL context could not be created|Context Lost|CONTEXT_LOST/i.test(e));
assert.deepEqual(real, []);
console.log('모두 통과');

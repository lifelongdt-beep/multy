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
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => { if (!/^(file|blob|data):/.test(r.url())) errors.push('외부 요청 ' + r.url()); });
  await page.goto(PAGE);
  return page;
}
const state = (p) => p.evaluate(() => __echo2.state);
async function step(name, fn) { await fn(); console.log('ok', name); }

async function flow() {
  const p = await open({ width: 390, height: 844 });
  await step('처음 화면과 시작', async () => {
    assert.equal(await state(p), 'menu');
    await p.click('#play');
    assert.equal(await state(p), 'play');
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
  await step('화면을 숨기면 멈추고, 계속하기로 돌아온다', async () => {
    await p.evaluate(() => { window.hide = true; Object.defineProperty(document, 'hidden', { get: () => window.hide, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); window.hide = false; });
    assert.equal(await state(p), 'paused');
    const t = await p.evaluate(() => __echo2.sim.tick);
    await p.waitForTimeout(300);
    assert.equal(await p.evaluate(() => __echo2.sim.tick), t);
    await p.click('#resume');
    assert.equal(await state(p), 'play');
  });
  await step('효과를 하나씩 끄고 켜도 오류가 없다', async () => {
    await p.click('#pause'); await p.click('#gear2');
    for (const i of await p.$$('[data-fx]')) { await i.click(); await p.waitForTimeout(120); }
    assert.ok(await p.evaluate(() => Object.values(__echo2.gfx.flags).every((v) => !v)));
    await p.click('#allfx');
    assert.ok(await p.evaluate(() => Object.values(__echo2.gfx.flags).every(Boolean)));
    await p.click('#closeset'); await p.click('#resume');
  });
  await step('보스를 극복하면 연출 뒤 결과가 나온다', async () => {
    await p.evaluate(() => {
      const s = __echo2.sim;
      while (!s.bossAlive) { s.player.hp = 110; s.step({ dx: 0, dy: 0 }); s.drainEvents(); }
    });
    await p.waitForSelector('#boss:not([hidden])');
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
    assert.match(await p.textContent('#endtitle'), /극복/);
    assert.equal(await p.evaluate(() => __echo2.echoes.length), 1);
  });
  await step('다음 판에 에코가 나오고, 새로고침해도 남는다', async () => {
    await p.click('#again');
    assert.equal(await p.evaluate(() => __echo2.sim.echoes.length), 1);
    await p.waitForFunction(() => __echo2.view.echo.mesh.count === 1);
    await p.reload(); await p.waitForFunction(() => window.__echo2);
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
  await p.context().close();
}

async function others() {
  for (const [w, h] of [[320, 568], [844, 390], [820, 1180]]) {
    await step(`화면 ${w}×${h}에서 시작 버튼이 보이고 시작된다`, async () => {
      const p = await open({ width: w, height: h });
      const q = await (await p.$('#play')).boundingBox();
      assert.ok(q.y >= 0 && q.y + q.height <= h, JSON.stringify(q));
      await p.click('#play');
      await p.waitForFunction(() => __echo2.sim.tick > 3);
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

try { await Promise.all([flow(), others()]); } finally { await browser.close(); }
// 3D를 일부러 막거나 끊었을 때 three.js가 남기는 안내는 오류로 세지 않는다
const real = errors.filter((e) => !/Error creating WebGL context|WebGL context could not be created|Context Lost|CONTEXT_LOST/i.test(e));
assert.deepEqual(real, []);
console.log('모두 통과');

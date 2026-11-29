/* Echo Rush — 인스타그램 슬라이드 게시물 만들기 (4:5, 1080×1350)
 * 실제 게임을 시계를 멈춘 채 돌려서 그림·영상을 만든다.
 *   node tools/make-insta.js cover   → docs/insta/cover-A.png, cover-B.png (표지 시안)
 *   node tools/make-insta.js mock    → docs/insta/slide-mock.png (설명 화면 틀 시안)
 *   node tools/make-insta.js slide 1 → docs/insta/slide-1.mp4 (설명 화면 영상, 1~4)
 *   node tools/make-insta.js follow  → docs/insta/follow.mp4 (마지막 팔로우 홍보 화면)
 * (Playwright 필요) */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'docs', 'insta');
const MODE = process.argv[2] || 'cover';
const W = 1080, H = 1350;
// 게시물에 들어가는 모든 글자 (글꼴 미리 불러오기용)
const ALL_TEXT = '선생님이 만든 마음 성장 게임 구글 플레이 출시 예정 에코 러시 ' +
  '손가락 하나로 끝 끌면 움직이고 공격은 자동이에요. 레벨이 오르면 카드만 톡 고르면 돼요. ' +
  '한 판 끝나면, 과거의 내가 동료가 돼요 지난 판의 내 움직임이 그대로 돌아와 함께 싸워요. 최대 10명까지! ' +
  '착한 일 하면 진짜 세져요 쓰레기를 줍고 친구를 도와 마음 하트를 모으면 능력이 올라가요. ' +
  "적은 괴물이 아니라 '마음'이에요 시험 불안, 야근 스트레스… 12곳의 마음 보스를 이겨 내요. " +
  '팔로우하고 출시 소식 받아 보세요 @bojogaessamaiclass 0123456789!? ' +
  '팔로우 팔로잉 ✓ 에코 러시 ' +
  '시험 불안 번아웃 불면증 무대 공포증 슬럼프 태풍 12곳의 마음 보스 ' +
  '혼자일 땐 힘들어요… 지난 판의 나 동료 등장! 10명 쓰레기 줍기 친구 돕기 마음 +1 공격력 업 학교 학원 회사 지하철 바닷가 꿈의 무대 보스';

async function openGame(b, dpr = 6) {
  const ctx = await b.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: dpr });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.errs = errs;
  await p.addInitScript(() => {
    let now = 0; const q = []; Date.now = () => 1767225600000;
    performance.now = () => now;
    window.requestAnimationFrame = (cb) => { q.push(cb); return q.length; };
    window.__step = (ms) => { now += ms; const cbs = q.splice(0); for (const cb of cbs) cb(now); };
    localStorage.setItem('echo-gfx', JSON.stringify({ mode: 'high' })); window.ART_SPRITE_SCALE = 6;   // (확대해도 선명하게)
    localStorage.setItem('echo-meta-v1', JSON.stringify({ v: 1, coins: 0, tutorial: true, stats: { runs: 30 }, worlds: { selected: 'school', clears: { school: 1 }, cycleClears: {}, best: {} } }));
  });
  await p.goto('file://' + path.join(ROOT, 'index.html'));
  // 구글 글꼴은 글자 묶음별로 내려받으므로, 쓸 글자를 모두 넣어 미리 불러옴
  await p.evaluate((txt) => Promise.all([document.fonts.load('80px "Black Han Sans"', txt), document.fonts.load('80px "Luckiest Guy"', 'ECHO RUSH')]), ALL_TEXT);
  await p.evaluate(() => { for (let i = 0; i < 10; i++) __step(16); });
  await p.evaluate(() => { window.__T = 0; window.__sfx = []; const KEEP = { click: 1, deed: 1, levelup: 1, drink: 1, heal: 1 }; Sfx.play = (n) => { if (KEEP[n]) window.__sfx.push([n, window.__T]); }; });   // 게임 효과음은 시각만 기록 → 녹음 때 재생
  return p;
}

// 장면 준비: 월드 시작 → 상태 맞추기
const stage = (p, o) => p.evaluate((o) => {
  GameUI.worldId = () => o.world;
  GameEchoes.replace({ world: o.world, echoes: EchoTutorial.makeTutorialEchoes(7) });
  ['start', 'end'].forEach((id) => document.getElementById(id).classList.add('hidden'));
  document.getElementById('go').click();
  const s = __echo.sim, wig = (i) => ({ dx: Math.sin(i / 40) * 0.6, dy: Math.cos(i / 55) * 0.4 });
  const run = (n) => { for (let i = 0; i < n; i++) { s.player.hp = Math.max(s.player.hp, s.player.maxhp * 0.9); if (s.choices) s.choose(s.choices[0].id); s.step(wig(i)); } };
  let n = 0; while (!s.bossAlive && n++ < 20000) run(1);
  const bs = s.enemies.find((e) => e.type === 'boss');
  s.enemies = s.enemies.filter((e) => e.type !== 'boss' && Math.hypot(e.x - o.hx, e.y - o.hy) > 120).slice(0, o.keep || 14); if (bs) s.enemies.unshift(bs);   // 보스는 꼭 남김
  if (bs) { bs.x = o.bx; bs.y = o.by; bs.hp = bs.maxhp * 0.45; bs.speed = 0; }
  s.player.x = o.hx; s.player.y = o.hy;
  const t = s.tick;
  s.echoes.forEach((ec, k) => { ec.alive = true; ec.down = 0; ec.hp = 1e9; const a0 = k / s.echoes.length * Math.PI * 2; const pth = ec.path.slice(0, t * 2); while (pth.length < t * 2) pth.push(o.hx, o.hy);
    for (let j = 0; j < 60 * 30; j++) { const a = a0 + j * 0.01; pth.push(o.hx + Math.cos(a) * o.r, o.hy + Math.sin(a) * o.r * 0.78); } ec.path = pth; });
  s.helper = null; if (s.deeds) { s.deeds.spots = []; s.deeds.rescue = null; } s.bullets && (s.bullets.length = 0);
  s.drainEvents();
}, o);

// 표지 한 장: 게임 화면 잘라 붙이기 + 제목
const coverShot = (p, o) => p.evaluate((o) => {
  for (let i = 0; i < o.steps; i++) { const s = __echo.sim; s.player.hp = s.player.maxhp; __step(1000 / 60); }
  const src = document.getElementById('c'), k = src.width / 360;
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const g = c.getContext('2d');
  const cw = o.cw, ch = cw * 1350 / 1080;
  g.imageSmoothingQuality = 'high'; g.drawImage(src, o.cx * k, o.cy * k, cw * k, ch * k, 0, 0, 1080, 1350);
  // 빛: 주인공 뒤 금빛 후광 + 빛줄기, 에코마다 은은한 빛 (밝게 겹치기)
  const s = __echo.sim, px = (x) => (x - o.cx) * 1080 / cw, py = (y) => (y - o.cy) * 1080 / cw;
  g.save(); g.globalCompositeOperation = 'screen';
  const hx = px(s.player.x), hy = py(s.player.y) - 10;
  g.translate(hx, hy); g.fillStyle = 'rgba(255,214,110,.07)';
  for (let r = 0; r < 14; r++) { g.rotate(Math.PI / 7); g.beginPath(); g.moveTo(-14, -150); g.lineTo(-70, -900); g.lineTo(70, -900); g.lineTo(14, -150); g.fill(); }
  g.setTransform(1, 0, 0, 1, 0, 0);
  let hg = g.createRadialGradient(hx, hy, 130, hx, hy, 330); hg.addColorStop(0, 'rgba(255,225,140,.28)'); hg.addColorStop(1, 'rgba(255,225,140,0)'); g.fillStyle = hg; g.fillRect(0, 0, 1080, 1350);
  for (const ec of s.echoes) { if (!ec.alive) continue; const ex = px(ec.x), ey = py(ec.y); const eg = g.createRadialGradient(ex, ey, 30, ex, ey, 85); eg.addColorStop(0, 'rgba(150,220,255,.3)'); eg.addColorStop(1, 'rgba(150,220,255,0)'); g.fillStyle = eg; g.fillRect(ex - 90, ey - 90, 180, 180); }
  g.restore();
  // 위쪽 어둡게 (제목 자리) + 가장자리
  let gr = g.createLinearGradient(0, 0, 0, 640); gr.addColorStop(0, 'rgba(18,10,40,.92)'); gr.addColorStop(0.6, 'rgba(18,10,40,.55)'); gr.addColorStop(1, 'rgba(18,10,40,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 1080, 640);
  const vg = g.createRadialGradient(540, 900, 420, 540, 900, 1050); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,5,25,.5)'); g.fillStyle = vg; g.fillRect(0, 0, 1080, 1350);
  const text = (t, x, y, size, fill, font, shadow) => { g.save(); g.font = `${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    if (shadow) { g.lineWidth = size * 0.3; g.strokeStyle = shadow; g.strokeText(t, x + 6, y + 9); g.fillStyle = shadow; g.fillText(t, x + 6, y + 9); }
    g.lineWidth = size * 0.2; g.strokeStyle = '#1b0f2e'; g.strokeText(t, x, y);
    const lg = g.createLinearGradient(0, y - size / 2, 0, y + size / 2); lg.addColorStop(0, '#ffffff'); lg.addColorStop(0.5, fill); lg.addColorStop(1, fill); g.fillStyle = lg; g.fillText(t, x, y); g.restore(); };
  // 로고 배지
  g.save(); g.fillStyle = 'rgba(255,213,79,.95)'; const bw = 330, bh = 64; g.beginPath(); g.roundRect(540 - bw / 2, 70, bw, bh, 32); g.fill();
  g.font = '40px "Luckiest Guy", sans-serif'; g.fillStyle = '#2a1650'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ECHO RUSH', 540, 106); g.restore();
  text('선생님이 만든', 540, 235, 92, '#ffffff', '"Black Han Sans", sans-serif', '#ff3d7f');
  text('마음 성장 게임', 540, 375, 140, '#ffd54f', '"Black Han Sans", sans-serif', '#ff3d7f');
  // 아래 작은 띠
  g.save(); g.font = '40px "Black Han Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const tag = '구글 플레이 출시 예정'; const tw = g.measureText(tag).width + 70; g.fillStyle = 'rgba(20,12,45,.82)'; g.beginPath(); g.roundRect(540 - tw / 2, 478, tw, 66, 33); g.fill();
  g.fillStyle = '#7dffb2'; g.fillText(tag, 540, 513); g.restore();
  return c.toDataURL('image/png').split(',')[1];
}, o);

// 설명 화면 합성기: 위 = 게임 화면(카메라로 확대·축소) + 움직이는 그래픽, 아래 = 설명 글
async function openComp(b) {
  const p = await (await b.newContext({ viewport: { width: 1080, height: 1350 } })).newPage();
  await p.setContent(`<html><head><link href="https://fonts.googleapis.com/css2?family=Black+Han+Sans&family=Noto+Sans+KR:wght@500;700&family=Luckiest+Guy&display=swap" rel="stylesheet"></head><body style="margin:0"></body></html>`);
  await p.evaluate((txt) => Promise.all([document.fonts.load('80px "Black Han Sans"', txt), document.fonts.load('700 40px "Noto Sans KR"', txt), document.fonts.load('500 40px "Noto Sans KR"', txt), document.fonts.load('40px "Luckiest Guy"', 'ECHO RUSH')]), ALL_TEXT);
  await p.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const g = c.getContext('2d'); window.__c = c;
    const TOP = 700;   // 위 영상 칸 높이
    const wrap = (t, maxW) => { const out = []; let line = ''; for (const w of t.split(' ')) { const tr = line ? line + ' ' + w : w; if (g.measureText(tr).width > maxW && line) { out.push(line); line = w; } else line = tr; } if (line) out.push(line); return out; };
    // f: { img(dataURL), cam:{x,y,z} 게임 좌표, vw: 화면 폭(px), fx:[{type,...}], idx, total, title, body, t(초), textT(글 나타난 뒤 초) }
    // 팔로우 화면: 배경(게임, 어둡게) + 글자 톡톡 + 팔로우 버튼 누르기
    window.__drawFollow = async (f) => {
      const im = new Image(); im.src = f.img; await im.decode();
      const k = im.width / 360, vw = 360 / f.z, vh = vw * 1350 / 1080, x0 = Math.max(0, Math.min(360 - vw, f.cx - vw / 2)), y0 = Math.max(0, Math.min(640 - vh, f.cy - vh / 2));
      g.globalAlpha = 1; g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingQuality = 'high';
      g.drawImage(im, x0 * k, y0 * k, vw * k, vh * k, 0, 0, 1080, 1350);
      g.fillStyle = 'rgba(20,10,48,.55)'; g.fillRect(0, 0, 1080, 1350);
      const vg = g.createRadialGradient(540, 700, 300, 540, 700, 900); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,5,25,.6)'); g.fillStyle = vg; g.fillRect(0, 0, 1080, 1350);
      const t = f.t, pop = (d) => { const u = Math.max(0, Math.min(1, (t - d) / 0.25)); return u === 0 ? 0 : 1 + 0.25 * Math.sin(u * Math.PI) * (1 - u) + (u < 1 ? (1 - u) * -0.4 : 0); };
      const slam = (txt, x, y, size, fill, d, font) => { const sc = pop(d); if (!sc) return; g.save(); g.translate(x, y); g.scale(sc, sc); g.font = `${size}px ${font || '"Black Han Sans"'}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
        g.lineWidth = size * 0.3; g.strokeStyle = '#ff3d7f'; g.strokeText(txt, 6, 9); g.fillStyle = '#ff3d7f'; g.fillText(txt, 6, 9); g.lineWidth = size * 0.2; g.strokeStyle = '#1b0f2e'; g.strokeText(txt, 0, 0); g.fillStyle = fill; g.fillText(txt, 0, 0); g.restore(); };
      // 로고
      if (t > 0.05) { g.save(); g.globalAlpha = Math.min(1, t * 4); g.fillStyle = '#ffd54f'; g.beginPath(); g.roundRect(375, 120, 330, 64, 32); g.fill(); g.font = '40px "Luckiest Guy"'; g.fillStyle = '#2a1650'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ECHO RUSH', 540, 156); g.restore(); }
      slam('팔로우하고', 540, 300, 104, '#ffffff', 0.25);
      slam('출시 소식 받아 보세요', 540, 430, 96, '#ffd54f', 0.5);
      // 프로필 카드
      const cu = Math.max(0, Math.min(1, (t - 0.9) / 0.35)), cy = 900 + 60 * (1 - cu) * (1 - cu);
      if (cu > 0) {
        g.save(); g.globalAlpha = cu; g.fillStyle = 'rgba(255,255,255,.96)'; g.beginPath(); g.roundRect(120, cy - 150, 840, 300, 40); g.fill();
        // 아바타: 게임 주인공 얼굴
        g.save(); g.beginPath(); g.arc(250, cy - 30, 78, 0, 7); g.clip(); g.fillStyle = '#2a1656'; g.fillRect(170, cy - 110, 160, 160);
        const ak = im.width / 360; g.drawImage(im, (f.hx - 16) * ak, (f.hy - 24) * ak, 32 * ak, 32 * ak, 172, cy - 108, 156, 156); g.restore();
        g.lineWidth = 8; const rg = g.createLinearGradient(170, cy - 110, 330, cy + 50); rg.addColorStop(0, '#feda75'); rg.addColorStop(0.5, '#d62976'); rg.addColorStop(1, '#4f5bd5'); g.strokeStyle = rg; g.beginPath(); g.arc(250, cy - 30, 86, 0, 7); g.stroke();
        g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#1b0f2e'; g.font = '700 44px "Noto Sans KR"'; g.fillText('@bojogaessamaiclass', 360, cy - 62);
        g.font = '500 32px "Noto Sans KR"'; g.fillStyle = '#6b6290'; g.fillText('에코 러시 · 구글 플레이 출시 예정', 360, cy - 10);
        // 팔로우 버튼
        const on = t >= f.tapAt, bx = 360, by = cy + 40, bw = 300, bh = 76, press = on && t - f.tapAt < 0.12 ? 0.94 : 1;
        g.save(); g.translate(bx + bw / 2, by + bh / 2); g.scale(press, press); g.fillStyle = on ? '#efefef' : '#0095f6'; g.beginPath(); g.roundRect(-bw / 2, -bh / 2, bw, bh, 18); g.fill();
        g.fillStyle = on ? '#1b0f2e' : '#fff'; g.font = '700 38px "Noto Sans KR"'; g.textAlign = 'center'; g.fillText(on ? '팔로잉 ✓' : '팔로우', 0, 2); g.restore();
        g.restore();
        // 손가락 + 물결 + 하트
        const fxB = bx + bw / 2, fyB = by + bh / 2;
        if (t > f.tapAt - 0.7 && t < f.tapAt + 0.9) {
          const m = Math.max(0, Math.min(1, (t - (f.tapAt - 0.7)) / 0.6)), e = 1 - Math.pow(1 - m, 3), px = fxB + 160 * (1 - e), py = fyB + 160 * (1 - e) + 30;
          g.save(); g.globalAlpha = Math.min(1, (f.tapAt + 0.9 - t) * 3); g.translate(px, py); g.rotate(-0.35); g.fillStyle = '#fff'; g.strokeStyle = '#1b0f2e'; g.lineWidth = 6; g.lineJoin = 'round';
          g.beginPath(); g.roundRect(-16, -6, 32, 70, 16); g.moveTo(-16, 40); g.roundRect(-30, 34, 62, 80, 26); g.fill(); g.stroke(); g.beginPath(); g.roundRect(-16, -6, 32, 70, 16); g.fill(); g.restore();
        }
        if (t >= f.tapAt && t < f.tapAt + 0.8) { const u = (t - f.tapAt) / 0.8; for (let i = 0; i < 2; i++) { const v = (u + i * 0.4) % 1; g.beginPath(); g.arc(fxB, fyB, 30 + v * 110, 0, 7); g.lineWidth = 8 * (1 - v); g.strokeStyle = `rgba(255,255,255,${1 - v})`; g.stroke(); } }
        if (t >= f.tapAt) { const u = Math.min(1, (t - f.tapAt) / 1.2); for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.28, r = 60 + u * 260, hx = fxB + Math.cos(a) * r, hy = fyB + Math.sin(a) * r - u * 60, sz = 26 * (1 - u * 0.4);
          g.save(); g.globalAlpha = 1 - u; g.fillStyle = i % 2 ? '#ff5fa2' : '#ffd54f'; g.translate(hx, hy); g.beginPath(); g.moveTo(0, sz * 0.35); g.bezierCurveTo(-sz, -sz * 0.4, -sz * 0.4, -sz, 0, -sz * 0.35); g.bezierCurveTo(sz * 0.4, -sz, sz, -sz * 0.4, 0, sz * 0.35); g.fill(); g.restore(); } }
      }
      // 아래 띠
      if (t > 1.4) { g.save(); g.globalAlpha = Math.min(1, (t - 1.4) * 4); g.font = '40px "Black Han Sans"'; g.textAlign = 'center'; g.textBaseline = 'middle'; const tag = '구글 플레이 출시 예정'; const tw = g.measureText(tag).width + 70;
        g.fillStyle = 'rgba(20,12,45,.85)'; g.beginPath(); g.roundRect(540 - tw / 2, 1190, tw, 70, 35); g.fill(); g.fillStyle = '#7dffb2'; g.fillText(tag, 540, 1226); g.restore(); }
      return c.toDataURL('image/jpeg', 0.92).split(',')[1];
    };
    window.__draw = async (f) => {
      const im = new Image(); im.src = f.img; await im.decode();
      const k = im.width / 360;   // 스크린숏 1 게임 단위 = k px
      const vw = 360 / f.cam.z, vh = vw * TOP / 1080;
      const x0 = Math.max(0, Math.min(360 - vw, f.cam.x - vw / 2)), y0 = Math.max(0, Math.min(640 - vh, f.cam.y - vh / 2));
      g.fillStyle = '#000'; g.fillRect(0, 0, 1080, 1350);
      g.imageSmoothingQuality = 'high'; g.drawImage(im, x0 * k, y0 * k, vw * k, vh * k, 0, 0, 1080, TOP);
      const S = 1080 / vw, P = (x, y) => [(x - x0) * S, (y - y0) * S];
      // 움직이는 그래픽 (게임 좌표 기준)
      for (const e of f.fx || []) {
        const [x, y] = P(e.x, e.y), a = e.a == null ? 1 : e.a;
        g.save(); g.globalAlpha = a;
        if (e.type === 'ripple') { for (let i = 0; i < 2; i++) { const u = (e.u + i * 0.5) % 1; g.beginPath(); g.arc(x, y, 20 + u * 90, 0, 7); g.lineWidth = 8 * (1 - u); g.strokeStyle = `rgba(255,255,255,${0.9 * (1 - u)})`; g.stroke(); } }
        if (e.type === 'finger') { g.translate(x, y); g.rotate(-0.35); g.scale(e.s || 1, e.s || 1);
          g.fillStyle = '#fff'; g.strokeStyle = '#1b0f2e'; g.lineWidth = 6; g.lineJoin = 'round';
          g.beginPath(); g.roundRect(-16, -6, 32, 70, 16); g.moveTo(-16, 40); g.roundRect(-30, 34, 62, 80, 26); g.fill(); g.stroke();
          g.beginPath(); g.roundRect(-16, -6, 32, 70, 16); g.fill(); g.beginPath(); g.ellipse(0, 4, 9, 7, 0, 0, 7); g.fillStyle = '#ffd6e2'; g.fill(); }
        if (e.type === 'ring') { g.beginPath(); g.arc(x, y, (e.r || 8) * S, 0, 7); /* r: 게임 단위 */ g.lineWidth = 9; g.strokeStyle = e.color || '#ffd54f'; g.setLineDash([22, 14]); g.lineDashOffset = -f.t * 60; g.stroke(); }
        if (e.type === 'label') { g.font = `${e.size || 46}px "Black Han Sans"`; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(e.text).width + 44;
          g.fillStyle = e.bg || '#ff3d7f'; g.beginPath(); g.roundRect(x - w / 2, y - 36, w, 72, 36); g.fill(); g.fillStyle = '#fff'; g.fillText(e.text, x, y + 2); }
        if (e.type === 'flash') { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#fff'; g.fillRect(0, 0, 1080, TOP); }
        if (e.type === 'arrow') { const [x2, y2] = P(e.x2, e.y2); g.strokeStyle = e.color || '#ffd54f'; g.lineWidth = 12; g.lineCap = 'round'; g.setLineDash([2, 26]); g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); }
        g.restore();
      }
      // 위아래 경계 그림자
      const sh = g.createLinearGradient(0, TOP - 40, 0, TOP); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = sh; g.fillRect(0, TOP - 40, 1080, 40);
      // 아래: 설명
      const bg = g.createLinearGradient(0, TOP, 0, 1350); bg.addColorStop(0, '#24145a'); bg.addColorStop(1, '#140a33'); g.fillStyle = bg; g.fillRect(0, TOP, 1080, 650);
      g.fillStyle = '#ffd54f'; g.fillRect(0, TOP, 1080, 8);
      const tt = f.textT == null ? 9 : f.textT, ap = (d) => Math.max(0, Math.min(1, (tt - d) * 4)), ease = (u) => 1 - Math.pow(1 - u, 3);
      g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      // 번호 칩
      g.save(); g.globalAlpha = ap(0); g.font = '700 34px "Noto Sans KR"'; const chip = `${String(f.idx).padStart(2, '0')} / ${String(f.total).padStart(2, '0')}`; const cw = g.measureText(chip).width + 44;
      g.fillStyle = '#ffd54f'; g.beginPath(); g.roundRect(80, TOP + 70, cw, 60, 30); g.fill(); g.fillStyle = '#24145a'; g.fillText(chip, 102, TOP + 112); g.restore();
      // 제목
      g.save(); g.globalAlpha = ap(0.12); g.translate(-40 * (1 - ease(ap(0.12))), 0); g.font = '82px "Black Han Sans"';
      const tl = wrap(f.title, 920); tl.forEach((l, i) => { g.lineWidth = 0; g.fillStyle = '#ff3d7f'; g.fillText(l, 84, TOP + 238 + i * 100); g.fillStyle = '#ffffff'; g.fillText(l, 80, TOP + 232 + i * 100); }); g.restore();
      // 설명
      g.save(); g.globalAlpha = ap(0.35); g.font = '500 42px "Noto Sans KR"'; g.fillStyle = '#d9d0ff';
      const by = TOP + 232 + (tl.length - 1) * 100 + 95; wrap(f.body, 920).forEach((l, i) => g.fillText(l, 80, by + i * 64)); g.restore();
      // 아래 표시
      g.save(); g.font = '30px "Luckiest Guy"'; g.fillStyle = 'rgba(255,213,79,.85)'; g.fillText('ECHO RUSH', 80, 1300); g.textAlign = 'right'; g.font = '500 28px "Noto Sans KR"'; g.fillStyle = 'rgba(217,208,255,.7)'; g.fillText('@bojogaessamaiclass', 1000, 1298); g.restore();
      // 진행 점
      for (let i = 0; i < f.total; i++) { g.beginPath(); g.arc(540 - (f.total - 1) * 18 + i * 36, 1290, i + 1 === f.idx ? 9 : 6, 0, 7); g.fillStyle = i + 1 === f.idx ? '#ffd54f' : 'rgba(255,255,255,.3)'; g.fill(); }
      return c.toDataURL(f.png ? 'image/png' : 'image/jpeg', 0.92).split(',')[1];
    };
  });
  return p;
}
// ── 설명 화면 영상 ──
const FPS = 30;
const lerp = (a, b, u) => a + (b - a) * u, ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
function camAt(keys, t, hero) {   // [[t,{x,y,z}],...] 사이를 부드럽게 ({follow:true}는 주인공을 따라감)
  const R = (c) => (c.boss && hero.boss ? hero.boss : c.rescue && hero.rescue ? { x: hero.rescue.x, y: hero.rescue.y, z: c.z } : c.echo != null && hero.echo ? { x: hero.echo.x, y: hero.echo.y, z: c.z } : c.follow ? (c.with ? { x: (hero.x + c.with.x) / 2, y: (hero.y + c.with.y) / 2, z: c.z } : { x: hero.x + (c.dx || 0), y: hero.y + (c.dy || 0), z: c.z }) : c);
  if (t <= keys[0][0]) return R(keys[0][1]);
  for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [t0, a0] = keys[i - 1], [t1, b0] = keys[i], a = R(a0), b = R(b0), u = ease((t - t0) / (t1 - t0)); return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), z: lerp(a.z, b.z, u) }; }
  return R(keys[keys.length - 1][1]);
}
const SLIDES = {
  1: {
    music: { world: 'school' }, cues: [['click', 1.1]],
    title: '손가락 하나로 끝', body: '끌면 움직이고 공격은 자동이에요. 레벨이 오르면 카드만 톡 고르면 돼요.', dur: 7.5,
    setup: (p) => p.evaluate(() => {
      GameUI.worldId = () => 'school'; GameEchoes.reset('school');
      ['start', 'end'].forEach((id) => document.getElementById(id).classList.add('hidden'));
      document.getElementById('go').click();
      const s = __echo.sim; for (let i = 0; i < 60 * 22; i++) { s.player.hp = s.player.maxhp; if (s.choices) s.choose(s.choices[0].id); s.step({ dx: Math.sin(i / 50) * 0.5, dy: 0 }); }
      s.player.x = 150; s.player.y = 470; s.helper = null; s.deeds.spots = []; s.deeds.rescue = null;
      s.enemies = s.enemies.filter((e) => Math.hypot(e.x - 150, e.y - 470) > 90); s.drainEvents();
    }),
    // 카메라: 전체 → 손가락 끄는 주인공 확대 → 조금 축소 → 카드 확대 → 전체
    cams: [[0, { x: 180, y: 430, z: 1.0 }], [0.7, { x: 180, y: 430, z: 1.0 }], [1.4, { follow: true, with: { x: 150, y: 535 }, z: 1.6 }], [3.2, { follow: true, with: { x: 150, y: 535 }, z: 1.6 }], [3.8, { follow: true, dy: 10, z: 1.2 }],
           [4.5, { x: 180, y: 578, z: 1.6 }], [6.1, { x: 180, y: 578, z: 1.6 }], [7.0, { x: 180, y: 450, z: 1.0 }]],
    // 손가락 길: 주인공 아래에 손가락을 대고 작은 원을 그리면 주인공이 빙 돌며 움직임
    drag: { t0: 1.1, t1: 3.3, path: (u) => { const r = 15 * Math.min(1, u * 8), a = u * Math.PI * 2.4; return { x: 150 + r * Math.cos(a), y: 535 - r * Math.sin(a) }; } },
    levelUpAt: 3.7, tapAt: 5.0,
  },
  2: {
    music: { world: 'stage', boss: true }, cues: [...Array.from({ length: 10 }, (_, k) => ['heal', 1.25 + k * 0.16]), ['win', 5.3]],
    title: '한 판 끝나면, 과거의 내가 동료가 돼요', body: '지난 판의 내 움직임이 그대로 돌아와 함께 싸워요. 최대 10명까지!', dur: 7.5,
    setup: async (p) => {
      await stage(p, { world: 'stage', bx: 180, by: 330, hx: 180, hy: 500, r: 62, keep: 7 });
      await p.evaluate(() => { const s = __echo.sim; const kill = s._killEnemy; s._killEnemy = function (i) { const e = this.enemies[i]; if (e.type === 'boss') { e.hp = e.maxhp * 0.4; return; } kill.call(this, i); };   /* 영상 동안 보스는 쓰러지지 않음 */
        s.echoes.forEach((ec, k) => { ec.down = Math.round((1.25 + k * 0.16) * 60); }); const bs = s.enemies.find((e) => e.type === 'boss'); if (bs) { bs.hp = bs.maxhp * 0.9; } });
    },
    cams: [[0, { x: 180, y: 430, z: 1.0 }], [0.5, { x: 180, y: 430, z: 1.0 }], [1.1, { follow: true, dy: -10, z: 2.0 }], [1.5, { follow: true, dy: -10, z: 2.0 }], [2.8, { follow: true, dy: -15, z: 1.45 }],
           [3.4, { echo: 0, z: 2.5 }], [4.4, { echo: 0, z: 2.5 }], [5.3, { x: 180, y: 432, z: 1.0 }], [7.5, { x: 180, y: 432, z: 0.98 }]],
    frame: async (p, t) => {
      const st = await p.evaluate(() => { const s = __echo.sim; if (s.choices) s.choose(s.choices[0].id); s.helper = null; const bs = s.enemies.find((e) => e.type === 'boss'); if (bs) { bs.x = 180; bs.y = 365; bs.hp = Math.max(bs.hp, bs.maxhp * 0.3); } return { h: { x: s.player.x, y: s.player.y }, e: s.echoes.map((ec) => ({ x: ec.x, y: ec.y, on: ec.alive && !ec.down })), b: bs && { x: bs.x, y: bs.y } }; });
      const fx = [], fade = (a, b) => Math.max(0, Math.min(1, (t - a) * 4, (b - t) * 4));
      if (t < 1.25) fx.push({ type: 'label', x: st.h.x, y: st.h.y - 62, text: '혼자일 땐 힘들어요…', bg: '#5a5480', a: fade(0.4, 1.25) });
      if (t > 1.25 && t < 3.0) fx.push({ type: 'label', x: st.h.x, y: st.h.y - 62, text: '동료 등장!', a: fade(1.35, 3.0) });
      const me = st.e.find((e) => e.on) || st.e[0];   // 화면에 나와 있는 첫 에코
      if (t > 3.3 && t < 4.6) { fx.push({ type: 'ring', x: me.x, y: me.y, r: 19, a: fade(3.3, 4.6) }); fx.push({ type: 'label', x: me.x, y: me.y - 30, text: '지난 판의 나', a: fade(3.4, 4.6) }); }
      if (t > 5.2 && st.b) fx.push({ type: 'ring', x: st.b.x, y: st.b.y, r: 38, color: '#ff5fa2', a: fade(5.3, 9) });
      if (t > 5.2) fx.push({ type: 'label', x: st.h.x, y: st.h.y - 76, text: '최대 10명!', bg: '#ff3d7f', size: 56, a: fade(5.3, 9) });
      if (process.env.DEBUG_RINGS) st.e.forEach((e) => fx.push({ type: 'ring', x: e.x, y: e.y, r: 20, color: e.on ? '#0f0' : '#f00' }));
      return { fx, cam: { echo: me } };
    },
  },
  3: {
    music: { world: 'academy' }, cues: [],
    title: '착한 일 하면 진짜 세져요', body: '쓰레기를 줍고 친구를 도와 마음 하트를 모으면 능력이 올라가요.', dur: 7.5,
    setup: (p) => p.evaluate(() => {
      GameUI.worldId = () => 'academy'; GameEchoes.reset('academy');
      ['start', 'end'].forEach((id) => document.getElementById(id).classList.add('hidden'));
      document.getElementById('go').click();
      const s = __echo.sim; let n = 0;
      while (!(s.deeds && s.deeds.rescue) && n++ < 20000) { s.player.hp = s.player.maxhp; if (s.choices) s.choose(s.choices[0].id); s.step({ dx: Math.sin(n / 50) * 0.5, dy: 0 }); }
      const rs = s.deeds.rescue; rs.kind = 'child'; const dx = 250 - rs.x, dy = 430 - rs.y; rs.x += dx; rs.y += dy;
      for (const e of rs.guards) { e.x += dx; e.y += dy; e.hp = e.maxhp = 1e9; e.speed = 0; }
      s.enemies = s.enemies.filter((e) => e.guard || (Math.hypot(e.x - 150, e.y - 480) > 170 && Math.hypot(e.x - 250, e.y - 430) > 150));
      s.player.x = 60; s.player.y = 520; s.helper = null;
      s.deeds.spots = [[105, 512], [150, 500]].map(([x, y]) => ({ x, y, kind: 'litter', t: 99999 }));
      const kill = s._killEnemy; s._killEnemy = function (i) { kill.call(this, i); };
      s.drainEvents();
    }),
    cams: [[0, { x: 160, y: 470, z: 1.05 }], [0.5, { x: 160, y: 470, z: 1.05 }], [1.1, { follow: true, dx: 25, dy: 12, z: 2.0 }], [2.6, { follow: true, dx: 25, dy: 12, z: 2.0 }],
           [3.3, { rescue: true, z: 2.0 }], [5.4, { rescue: true, z: 2.0 }], [6.3, { x: 180, y: 470, z: 1.05 }]],
    frame: async (p, t) => {
      const st = await p.evaluate((t) => {
        const s = __echo.sim; if (s.choices) s.choose(s.choices[0].id); s.helper = null;
        s.enemies = s.enemies.filter((e) => e.guard || e.type === 'boss' || Math.hypot(e.x - s.player.x, e.y - s.player.y) > 90);   /* 장면을 가리는 적은 치움 */
        const P = s.player, left = s.deeds.spots.filter((q) => q.kind === 'litter'), rs = s.deeds.rescue;
        if (window.__litN !== undefined && left.length < window.__litN) { s._ev({ k: 'deed', what: 'allyBye', x: P.x + 8, y: P.y - 14 }); window.__picked = t; }
        window.__litN = left.length;
        const go = (tx, ty, v) => { const dx = tx - P.x, dy = ty - P.y, d = Math.hypot(dx, dy); if (d > 1) { P.x += dx / d * Math.min(d, v); P.y += dy / d * Math.min(d, v); } };
        if (t > 0.6 && t < 2.8 && left.length) { const q = left.sort((a, b) => a.x - b.x)[0]; go(q.x, q.y, 2.2); }
        if (t >= 2.8 && rs && rs.state === 'wait') go(rs.x - 46, rs.y + 22, 2.6);
        if (t >= 4.0 && rs && rs.state === 'wait') { for (const e of rs.guards) { if (window.Art) Art.burst(e.x, e.y, '#ffd84d', 12, false); s.fx.push({ x: e.x, y: e.y, t: 20, kind: 'vanish' }); } s.enemies = s.enemies.filter((e) => rs.guards.indexOf(e) < 0); }
        if (rs && rs.state === 'done' && !window.__helped) { window.__helped = t; s._ev({ k: 'helped', x: rs.x, y: rs.y }); s._ev({ k: 'deed', what: 'cheer', x: rs.x, y: rs.y }); }
        return { h: { x: P.x, y: P.y }, r: rs && { x: rs.x, y: rs.y }, picked: window.__picked || -9, helped: window.__helped || -9 };
      }, t);
      const fx = [], fade = (a, b) => Math.max(0, Math.min(1, (t - a) * 4, (b - t) * 4));
      if (t > 0.7 && t < 2.8) fx.push({ type: 'label', x: st.h.x - 8, y: st.h.y + 34, text: '쓰레기 줍기', a: fade(0.7, 2.8) });
      if (t - st.picked < 0.7) fx.push({ type: 'label', x: st.h.x + 52, y: st.h.y - 18, text: '마음 +1', bg: '#ff5fa2', size: 40, a: Math.min(1, (0.7 - (t - st.picked)) * 3) });
      if (st.r && t > 3.0 && t < 4.2) { fx.push({ type: 'ring', x: st.r.x, y: st.r.y, r: 26, color: '#ff8cc0', a: fade(3.0, 4.2) }); fx.push({ type: 'label', x: st.r.x - 10, y: st.r.y + 36, text: '친구 돕기', a: fade(3.1, 4.2) }); }
      if (st.helped > 0 && t - st.helped > 0.3 && t < 6.2) fx.push({ type: 'label', x: st.h.x, y: st.h.y + 40, text: '공격력 업!', bg: '#3b7bff', size: 48, a: fade(st.helped + 0.3, 6.2) });
      return { fx, cam: { rescue: st.r ? { x: (st.r.x + st.h.x) / 2, y: (st.r.y + st.h.y) / 2 + 14 } : st.h } };
    },
  },
  4: {
    music: { world: 'school', boss: true }, cues: [0, 1, 2, 3, 4].map((i) => ['boss', i * 1.3 + 0.02]).concat(['office', 'home', 'academy', 'beach'].map((w, i) => ['music:' + w + ':boss', (i + 1) * 1.3]), [['win', 6.4]]),   // 장면마다 그 보스의 음악
    title: "적은 괴물이 아니라 '마음'이에요", body: '시험 불안, 번아웃, 불면증… 12곳의 마음 보스를 이겨 내요.', dur: 7.5,
    // 빠른 장면 전환: 월드마다 마음 보스를 확대
    cuts: [['school', '시험 불안'], ['office', '번아웃'], ['home', '불면증'], ['academy', '슬럼프'], ['beach', '태풍']].map(([w, name], i) => ({ at: i * 1.3, world: w, name })),
    setup: async () => {},
    cams: [[0, { boss: true, z: 2.2 }], [7.5, { boss: true, z: 2.2 }]],
    frame: async (p, t, d) => {
      const ci = d.cuts.filter((c) => t >= c.at).length - 1, cut = d.cuts[ci], k = t - cut.at;
      if (d.__cut !== ci) { d.__cut = ci; await stage(p, { world: cut.world, bx: 180, by: 400, hx: 180, hy: 560, r: 50, keep: 6 }); await p.evaluate(() => { const s = __echo.sim; s.echoes.forEach((e) => { e.down = 99999; }); const kill = s._killEnemy; s._killEnemy = function (i) { const e = this.enemies[i]; if (e.type === 'boss') { e.hp = e.maxhp * 0.5; return; } kill.call(this, i); }; }); }
      const st = await p.evaluate(() => { const s = __echo.sim; if (s.choices) s.choose(s.choices[0].id); s.helper = null; const bs = s.enemies.find((e) => e.type === 'boss'); if (bs) { bs.x = 180; bs.y = 400; } return { b: bs && { x: bs.x, y: bs.y } }; });
      const last = ci === d.cuts.length - 1, fx = [];
      const zoom = last ? Math.max(1.05, 1.8 - Math.max(0, k - 0.6) * 1.0) : 1.75 + k * 0.25;   // 각 장면은 천천히 다가가고, 마지막은 크게 물러남
      if (st.b) fx.push({ type: 'label', x: st.b.x, y: st.b.y + 50, text: cut.name, bg: '#ff3d7f', size: 58, a: Math.min(1, k * 5) });
      if (last && k > 1.2) fx.push({ type: 'label', x: 180, y: 335, text: '12곳의 마음 보스', bg: '#3b7bff', size: 64, a: Math.min(1, (k - 1.2) * 4) });
      return { fx, cam: { boss: st.b ? { x: st.b.x, y: st.b.y + 6, z: zoom } : null }, flash: k < 0.12 && ci > 0 ? 1 - k / 0.12 : 0 };
    },
  },
};
async function renderSlide(b, n) {
  const d = SLIDES[n];
  const p = await openGame(b, 5), comp = await openComp(b);
  await d.setup(p);
  const out = path.join(OUT, `slide-${n}.mp4`);
  const { spawn } = require('child_process');
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-movflags', '+faststart', out]);
  const done = new Promise((r) => ff.on('close', r));
  const N = Math.min(Math.round(d.dur * FPS), Number(process.env.MAXF || 1e9)); let down = false, tapped = false, card = null, tapFx = -1;
  for (let f = 0; f < N; f++) {
    const t = f / FPS; let fx = [], extra = {};
    await p.evaluate((t) => { window.__T = t; }, t);
    if (d.frame) { const r = await d.frame(p, t, d); fx = r.fx; extra = r.cam || {}; if (r.flash) fx.push({ type: 'flash', a: r.flash }); }
    // 손가락 끌기 (진짜 터치 입력)
    if (d.drag) {
      const { t0, t1, path: P } = d.drag;
      if (t >= t0 - 0.35 && t < t1 + 0.3) {
        const u = Math.max(0, Math.min(1, (t - t0) / (t1 - t0))), q = P(u);
        if (t >= t0 && !down) { await p.mouse.move(q.x, q.y); await p.mouse.down(); down = true; }
        if (down) await p.mouse.move(q.x, q.y);
        if (t >= t1 && down) { await p.mouse.up(); down = false; }
        const fade = Math.min(1, (t - (t0 - 0.35)) / 0.3, (t1 + 0.3 - t) / 0.3);
        fx.push({ type: 'arrow', x: P(0).x, y: P(0).y, x2: q.x, y2: q.y, a: fade * 0.8 });
        fx.push({ type: 'finger', x: q.x, y: q.y, s: 1.1, a: fade });
        if (t >= t0 && t < t0 + 0.6) fx.push({ type: 'ripple', x: P(0).x, y: P(0).y, u: (t - t0) / 0.6 });
        if (u > 0.15 && t < t1) fx.push({ type: 'label', x: q.x + 2, y: q.y - 62, text: '끌면 이동', a: Math.min(1, (u - 0.15) * 5) });
      }
    }
    if (d.levelUpAt && Math.abs(t - d.levelUpAt) < 0.5 / FPS) card = await p.evaluate(() => { const s = __echo.sim; s._levelUp(); return true; });
    if (d.levelUpAt && t > d.levelUpAt && !tapped) {
      card = await p.evaluate(() => { const b = document.querySelectorAll('#cards .mini')[1]; if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height }; });
      if (card) {
        const k = Math.max(0, Math.min(1, (t - d.levelUpAt - 0.3) / (d.tapAt - d.levelUpAt - 0.3)));
        const sx = card.x + 70 * (1 - ease(k)), sy = card.y + 90 * (1 - ease(k));
        fx.push({ type: 'ring', x: card.x, y: card.y, r: 24, a: Math.min(1, (t - d.levelUpAt) * 3) });
        fx.push({ type: 'finger', x: sx, y: sy + 6, s: 1.1 });
        if (t >= d.tapAt) { await p.mouse.click(card.x, card.y); tapped = true; tapFx = t; }
      }
    }
    if (tapFx >= 0 && t - tapFx < 0.8 && card) { fx.push({ type: 'ripple', x: card.x, y: card.y, u: (t - tapFx) / 0.8 }); fx.push({ type: 'label', x: card.x, y: card.y - 75, text: '톡!', a: Math.min(1, (0.8 - (t - tapFx)) * 3) }); fx.push({ type: 'finger', x: card.x, y: card.y + 6, s: 1.1, a: Math.min(1, (0.8 - (t - tapFx)) * 2) }); }
    // 공격은 자동 (끌기 끝난 뒤 잠깐)
    if (d.drag && d.levelUpAt && t > d.drag.t1 + 0.2 && t < d.levelUpAt) { const h = await p.evaluate(() => ({ x: __echo.sim.player.x, y: __echo.sim.player.y })); fx.push({ type: 'label', x: h.x, y: h.y - 58, text: '공격은 자동!', bg: '#3b7bff', a: Math.min(1, (t - d.drag.t1 - 0.2) * 4) }); }
    await p.evaluate(() => { const s = __echo.sim; s.player.hp = s.player.maxhp; if (!s.__safe) { s.__safe = true; s._hurtPlayer = () => {}; } __step(1000 / 30); });   // 영상에선 다치지 않게 (빨간 번쩍임·깜빡임 없음)
    const img = await shot(p);
    const hero = Object.assign(await p.evaluate(() => ({ x: __echo.sim.player.x, y: __echo.sim.player.y })), extra);
    const jpg = await comp.evaluate((fr) => window.__draw(fr), { img, cam: camAt(d.cams, t, hero), fx, idx: n, total: 4, title: d.title, body: d.body, t, textT: t - 0.2 });
    if (!ff.stdin.write(Buffer.from(jpg, 'base64'))) await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end(); await done;
  if (p.errs.length) console.log(p.errs);
  const logged = await p.evaluate(() => window.__sfx);   // 게임이 낸 효과음(카드 톡·하트·고마워…)
  await p.context().close(); await comp.context().close();
  if (d.music) await addAudio(b, out, d.dur, d.music, (d.cues || []).concat(logged));
  return out;
}
// 소리: 게임 음악 + 효과음을 실제 시간으로 녹음해서 영상에 입힘
async function addAudio(b, video, dur, music, cues) {
  const ap = await (await b.newContext()).newPage();
  await ap.addInitScript(() => {
    const orig = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (dst, ...a) { const r = orig.call(this, dst, ...a); if (dst instanceof AudioDestinationNode) { const c = dst.context; if (!c.__tap) c.__tap = c.createMediaStreamDestination(); orig.call(this, c.__tap); } return r; };
  });
  await ap.goto('file://' + path.join(ROOT, 'index.html'));
  const webm = await ap.evaluate(async ([dur, music, cues]) => {
    Sfx.unlock(); Music.stop(); const c = Sfx.context(); await c.resume();
    const playMusic = (w, boss) => { Music.stop(); Music.play(w); if (boss && w !== 'menu') Music.setBoss(true, EchoWorlds.WORLDS[w].boss); };
    playMusic(music.world, music.boss);
    const rec = new MediaRecorder(c.__tap.stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 192000 }), chunks = [];
    rec.ondataavailable = (e) => chunks.push(e.data); rec.start();
    for (const [n, t] of cues) setTimeout(() => (n.startsWith('music:') ? playMusic(...n.slice(6).split(':').map((x, i) => (i ? x === 'boss' : x))) : Sfx.play(n)), t * 1000);
    await new Promise((r) => setTimeout(r, (dur + 0.4) * 1000));
    await new Promise((r) => { rec.onstop = r; rec.stop(); });
    const u = new Uint8Array(await new Blob(chunks).arrayBuffer()); let bin = ''; for (let i = 0; i < u.length; i += 32768) bin += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
    return btoa(bin);
  }, [dur, music, cues]);
  await ap.context().close();
  const wav = video.replace(/\.mp4$/, '.webm'), tmp = video.replace(/\.mp4$/, '.tmp.mp4');
  fs.writeFileSync(wav, Buffer.from(webm, 'base64'));
  const { execFileSync } = require('child_process');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', video, '-i', wav, '-filter_complex', `[1:a]atrim=0:${dur},afade=t=in:d=0.1,afade=t=out:st=${dur - 0.8}:d=0.8,loudnorm=I=-16:TP=-1.5[a]`, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', tmp]);
  fs.renameSync(tmp, video); fs.unlinkSync(wav);
}
const shot = async (p) => 'data:image/jpeg;base64,' + (await p.screenshot({ type: 'jpeg', quality: 92 })).toString('base64');

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  if (MODE === 'cover') {
    const variants = [
      { name: 'A', world: 'school', bx: 180, by: 392, hx: 180, hy: 472, r: 54, cx: 70, cy: 240, cw: 220, steps: 24 },
      { name: 'B', world: 'stage',  bx: 180, by: 392, hx: 180, hy: 472, r: 54, cx: 70, cy: 240, cw: 220, steps: 24 },
    ];
    for (const v of variants) {
      const p = await openGame(b); await stage(p, v);
      fs.writeFileSync(path.join(OUT, `cover-${v.name}.png`), Buffer.from(await coverShot(p, v), 'base64'));
      if (p.errs.length) console.log(v.name, p.errs);
      await p.context().close();
    }
  }
  if (MODE === 'mock') {
    const p = await openGame(b);
    await stage(p, { world: 'school', bx: 180, by: 250, hx: 150, hy: 500, r: 60, keep: 10 });
    // 레벨 업 카드 띄우기
    await p.evaluate(() => { const s = __echo.sim; s.echoes.forEach((e) => { e.alive = false; }); s._levelUp(); for (let i = 0; i < 6; i++) __step(1000 / 60); });
    const info = await p.evaluate(() => { const s = __echo.sim; const b = document.querySelector('#cards .mini'); const r = b && b.getBoundingClientRect(); return { choices: !!s.choices, card: r && { x: r.x + r.width / 2, y: r.y + r.height / 2 } }; });
    console.log(info);
    const comp = await openComp(b);
    const img = await shot(p);
    const card = info.card || { x: 60, y: 600 };
    const png = await comp.evaluate((f) => window.__draw(f), { img, cam: { x: 150, y: 548, z: 1.3 }, fx: [{ type: 'ripple', x: card.x, y: card.y, u: 0.3 }, { type: 'finger', x: card.x + 6, y: card.y + 8, s: 1 }, { type: 'ring', x: card.x, y: card.y, r: 22 }, { type: 'label', x: card.x + 46, y: card.y - 56, text: '톡!' }],
      idx: 1, total: 4, title: '손가락 하나로 끝', body: '끌면 움직이고 공격은 자동이에요. 레벨이 오르면 카드만 톡 고르면 돼요.', t: 1, png: true });
    fs.writeFileSync(path.join(OUT, 'slide-mock.png'), Buffer.from(png, 'base64'));
    if (p.errs.length) console.log(p.errs);
  }
  if (MODE === 'follow') {
    const p = await openGame(b, 5), comp = await openComp(b);
    await stage(p, { world: 'stage', bx: 180, by: 330, hx: 180, hy: 470, r: 62, keep: 0 });
    await p.evaluate(() => { const s = __echo.sim; s.enemies = []; s._hurtPlayer = () => {}; });
    const out = path.join(OUT, 'follow.mp4'), { spawn } = require('child_process');
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-movflags', '+faststart', out]);
    const done = new Promise((r) => ff.on('close', r));
    for (let f = 0; f < Math.round(4.5 * FPS); f++) {
      const t = f / FPS;
      const h = await p.evaluate(() => { const s = __echo.sim; s.enemies = []; if (s.choices) s.choose(s.choices[0].id); s.helper = null; __step(1000 / 30); return { x: s.player.x, y: s.player.y }; });
      const jpg = await comp.evaluate((fr) => window.__drawFollow(fr), { img: await shot(p), t, z: 1.25 + t * 0.03, cx: 180, cy: 505, hx: h.x, hy: h.y, tapAt: 2.6 });
      if (!ff.stdin.write(Buffer.from(jpg, 'base64'))) await new Promise((r) => ff.stdin.once('drain', r));
    }
    ff.stdin.end(); await done;
    await addAudio(b, out, 4.5, { world: 'menu' }, [['click', 2.6], ['deedFull', 2.65]]);
    console.log(out);
  }
  if (MODE === 'slide') console.log(await renderSlide(b, Number(process.argv[3] || 1)));
  console.log('done: ' + MODE);
  await b.close();
})();

/* 조작: 1편과 같은 상대 드래그 + 키보드 */
export function createInput(target) {
  const drag = { on: false, ax: 0, ay: 0 }, out = { dx: 0, dy: 0 }, keys = {};
  const scale = () => Math.max(0.1, Math.min(innerWidth / 360, innerHeight / 640));
  const REACH = 46, DEAD = 4, FULL = 23;
  const api = {
    get dragging() { return drag.on; },
    start(x, y) { drag.on = true; drag.ax = x; drag.ay = y; out.dx = out.dy = 0; },
    move(x, y) {
      if (!drag.on) return;
      const k = scale(); let vx = (x - drag.ax) / k, vy = (y - drag.ay) / k; const len = Math.hypot(vx, vy);
      if (len > REACH) { drag.ax += vx / len * (len - REACH) * k; drag.ay += vy / len * (len - REACH) * k; vx *= REACH / len; vy *= REACH / len; }
      const m = Math.hypot(vx, vy); if (m <= DEAD) { out.dx = out.dy = 0; return; }
      const f = Math.min(1, (m - DEAD) / (FULL - DEAD)) / m; out.dx = vx * f; out.dy = vy * f;
    },
    end() { drag.on = false; out.dx = out.dy = 0; },
    clear() { api.end(); for (const k in keys) keys[k] = false; },
    read() {
      if (drag.on) return out;
      const on = (...k) => (k.some((x) => keys[x]) ? 1 : 0);
      return { dx: on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA'), dy: on('ArrowDown', 'KeyS') - on('ArrowUp', 'KeyW') };
    },
  };
  let id = null;
  target.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; target.setPointerCapture(id); api.start(e.clientX, e.clientY); });
  target.addEventListener('pointermove', (e) => { if (e.pointerId === id) api.move(e.clientX, e.clientY); });
  for (const t of ['pointerup', 'pointercancel']) target.addEventListener(t, (e) => { if (e.pointerId === id) { id = null; api.end(); } });
  addEventListener('keydown', (e) => { if (e.code.startsWith('Arrow')) e.preventDefault(); keys[e.code] = true; });
  addEventListener('keyup', (e) => { keys[e.code] = false; });
  addEventListener('blur', () => api.clear());
  return api;
}

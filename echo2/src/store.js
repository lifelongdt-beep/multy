/* 에코 저장 (2편 전용 이름. 1편 저장과 섞이지 않는다). f = 에코의 상징물 이름 */
export const KEY = 'echo2-proto-v1';

export function pack(e) {
  const a = new Int16Array(e.path.length);
  for (let i = 0; i < a.length; i++) a[i] = Math.round(e.path[i] * 10);
  const u = new Uint8Array(a.buffer); let bin = '';
  for (let i = 0; i < u.length; i += 8192) bin += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
  return { p: btoa(bin), u: e.ups, k: e.kills, t: e.ticks, f: e.form };
}

export function unpack(o) {
  const bin = atob(o.p), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  if (!u.length || u.length % 4) throw new Error('에코 기록 길이가 맞지 않음');
  return { path: Array.from(new Int16Array(u.buffer), (n) => n / 10), ups: Array.isArray(o.u) ? o.u : [], kills: o.k | 0, ticks: o.t | 0, form: typeof o.f === 'string' ? o.f : undefined };
}

/** 저장이 없거나 깨졌거나 막혀 있으면 처음부터 */
export function loadEchoes(storage) {
  try {
    const s = JSON.parse(storage.getItem(KEY));
    return { echoes: s.echoes.map(unpack), runs: s.runs | 0 };
  } catch { return { echoes: [], runs: 0 }; }
}

export function saveEchoes(storage, { echoes, runs }) {
  try { storage.setItem(KEY, JSON.stringify({ echoes: echoes.map(pack), runs })); return true; } catch { return false; }
}

/* 그림 스타일과 효과 스위치 */
export const LOOK_KEY = 'echo2-look';
export function loadLook(storage) {
  try { const s = JSON.parse(storage.getItem(LOOK_KEY)); return { skin: s.skin === 'toy' ? 'toy' : 'real', flags: s.flags && typeof s.flags === 'object' ? s.flags : {} }; } catch { return { skin: 'real', flags: {} }; }
}
export function saveLook(storage, { skin, flags }) { try { storage.setItem(LOOK_KEY, JSON.stringify({ skin, flags })); } catch { /* 저장이 막혀 있으면 이번만 적용 */ } }

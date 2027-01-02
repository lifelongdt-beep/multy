/* 느려지면 화면 해상도 배율부터 낮춘다 (다시 올리지는 않아 화면이 오락가락하지 않음) */
export class Scaler {
  constructor(max) { this.ratio = max; this.sum = 0; this.n = 0; }
  /** 화면 한 장에 걸린 시간(ms). 배율이 바뀌면 새 배율, 아니면 null */
  frame(ms) {
    if (ms > 500) return null;          // 앱을 내렸다가 돌아온 경우
    this.sum += ms; this.n += 1;
    if (this.sum < 2000) return null;
    const fps = 1000 * this.n / this.sum; this.sum = 0; this.n = 0;
    if (fps >= 48 || this.ratio <= 0.6) return null;
    this.ratio = Math.max(0.6, this.ratio - 0.15);
    return this.ratio;
  }
}

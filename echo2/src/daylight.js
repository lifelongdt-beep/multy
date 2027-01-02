/* 하루의 흐름: 교실은 한낮, 복도는 늦은 오후, 들판은 노을. 지나온 길만으로 정해져서 언제 봐도 같은 빛이다 */
import { Color, Vector3 } from 'three';
import EchoSim from '../../src/sim.js';
import { SUN } from './surface.js';

const ease = (v) => { const k = Math.max(0, Math.min(1, v)); return k * k * (3 - 2 * k); };
export const AFTERNOON = 0.45;   // 복도 끝의 시각 (0 = 한낮, 1 = 노을)
/** 시각(0~1). 들판이 화면 아래에서 들어오기 시작하면 빠르게 노을이 진다 */
export function dayTime(dist, zones) {
  const from = (k) => zones.find((z) => z.kind === k)?.from, hall = from('hall'), yard = from('yard');
  const day = hall === undefined ? 0 : AFTERNOON * ease((dist + EchoSim.H / 2 - hall) / 3000); return yard === undefined ? day : day + (1 - day) * ease((dist + EchoSim.H - yard) / 1000);
}
/** 노을의 해는 낮게 비껴 든다: 그림자가 길어진다 */
const LOW = new Vector3(-17, 12.5, -7).normalize();
export const sunAt = (day, out) => out.copy(SUN).lerp(LOW, ease((day - AFTERNOON) / (1 - AFTERNOON))).normalize();
const AIR = { fog: [new Color('#e6dfd0'), new Color('#f2c199')], back: [new Color('#e9e2d2'), new Color('#e8b48c')] };
export const airAt = (name, day, out) => out.copy(AIR[name][0]).lerp(AIR[name][1], ease(day));

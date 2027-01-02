/* 화면에 나오는 모든 말. 전 세계에서 쓰도록 아이콘과 숫자로 줄이고, 꼭 필요한 말만 짧은 영어로 둔다.
 * 1편 규칙 파일의 한국어 이름은 그대로 두고, 여기서 번호(id)로 짝지어 바꿔 보여 준다. */

/** 아이템 카드: [이름, 효과]. 효과 수치는 1편 규칙(sim.js의 derive·TUNING)과 같다 */
export const ITEMS = {
  rate: ['Fire Rate', '+25%'], multi: ['Multishot', '+1'], dmg: ['Power', '+50%'], speed: ['Speed', '+15%'], magnet: ['Magnet', 'Wider'], pierce: ['Pierce', '+1'], crit: ['Critical', '+14%'],
  nova: ['Shockwave', '+1'], orbit: ['Orbit', '+1'], regen: ['Regen', '+1 HP/s'], echo: ['Echo Power', '+25%'], heal: ['Heal', '+35 HP'], deedmag: ['Kind Magnet', 'Wider'],
  boon_heal: ['Heal', '+50%'], boon_power: ['Power', '+1 Lv'], boon_focus: ['Fire Rate', '+1 Lv'], boon_team: ['Echo Power', '+1 Lv'],
};
export const SYNERGY = { focus: 'Power +30%', shotgun: 'Pierce +1', exam: 'Critical +10%', bellring: 'Shockwave +30%' };
export const PICK = { levelup: 'LEVEL UP', helper: 'GIFT', deed: 'THANK YOU' };
export const BOSS = { name: 'TEST ANXIETY', warn: '⚠ BOSS', run: 'RUN! 🏃', turn: 'Turn and face it! 💪' };
export const EFFECTS = { line: ['✏️', 'Lines'], shadow: ['🌑', 'Shadow'], sunlight: ['☀️', 'Sun'], ao: ['📐', 'Corners'], material: ['🧱', 'Texture'], fur: ['🧸', 'Fur'], fog: ['🌫️', 'Fog'], bloom: ['✨', 'Glow'], tone: ['🎨', 'Tone'], impact: ['💥', 'Impact'], mirror: ['💧', 'Shine'], cinema: ['🎬', 'Cinema'], grass: ['🌾', 'Grass'], sunset: ['🌇', 'Sunset'], birds: ['🐦', 'Birds'], follow: ['🎥', 'Camera'] };
export const SKINS = { toy: 'Toy', real: 'Realistic' };
/** 말풍선 */
export const SAY = {
  help: 'Help!', teacher: 'Study zone! Step in 📖', shield: 'Study time = safe! 🛡️', gift: 'Learning... 📖', safe: 'Safe while learning 📖', hurt: 'To the nurse! 🩹', wait: 'Wait for me!', near: 'Almost there!', ouch: 'Ouch!', rest: 'I need a rest…', healed: 'Thank you! 💛', thanks: 'Thanks! 💛', visit: 'For you! 🎁',
};
export const UI = {
  play: 'PLAY', loading: 'Loading', first: 'Every run becomes an ally.', overtime: 'OVERTIME', stay: 'Stay close!', all: 'All',
  clear: 'You did it!', survive: 'You made it!', dead: 'Nice try!', noSave: "Can't save on this device", soundOn: 'Sound on', soundOff: 'Sound off',
};

/* 빛·그림자·빛 번짐. 효과마다 켜고 끄는 스위치가 있고, 스킨(장난감·사실적)에 따라 조명을 맞춘다 */
import { Color, DirectionalLight, HalfFloatType, HemisphereLight, NeutralToneMapping, NoToneMapping, PCFShadowMap, PMREMGenerator, Vector2, Vector3, WebGLRenderTarget } from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createCinema } from './cinema.js';
import { airAt, sunAt } from './daylight.js';
import { NEAR } from './field.js';
import { shared, SUN, useRealTextures } from './surface.js';
import { EFFECTS } from './words.js';

const LIGHT = {
  toy: { sky: 1.5, sun: 2.5, env: 0.35, exposure: 0.94, bloom: 0.24 },
  real: { sky: 0.62, sun: 3.3, env: 0.5, exposure: 1.0, bloom: 0.34 },
};

export function createGraphics(renderer, scene, camera, view, saved = {}) {
  const flags = Object.fromEntries(Object.keys(EFFECTS).map((k) => [k, saved.flags?.[k] !== false]));
  let skin = 'toy';
  scene.background = new Color('#e9e2d2');
  const sky = new HemisphereLight('#d9e4ff', '#8a7468', 1.5), sun = new DirectionalLight('#ffe3b0', 2.7);
  sun.position.copy(SUN).multiplyScalar(28); sun.target.position.set(0, 0, 0);
  const c = sun.shadow.camera; c.left = -17; c.right = 17; c.top = 24; c.bottom = -24; c.near = 1; c.far = 62;
  sun.shadow.mapSize.set(1536, 1536); sun.shadow.radius = 3; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  scene.add(sky, sun, sun.target);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  const gen = new PMREMGenerator(renderer); scene.environment = gen.fromScene(new RoomEnvironment(), 0.04).texture; gen.dispose();

  const composer = new EffectComposer(renderer, new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4 }));
  const bloom = new UnrealBloomPass(new Vector2(4, 4), 0.26, 0.55, 1.5);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());
  const cinema = createCinema(), edge = new Vector3(); composer.addPass(cinema);

  const field = view.room.field;
  function apply() {
    const L = LIGHT[skin], real = skin === 'real';
    sky.intensity = L.sky; sun.intensity = L.sun; sun.castShadow = flags.shadow; bloom.strength = L.bloom;
    renderer.toneMapping = flags.tone ? NeutralToneMapping : NoToneMapping; renderer.toneMappingExposure = L.exposure;
    scene.environmentIntensity = flags.material ? L.env : 0;
    shared.uReal.value = real && flags.material ? 1 : 0; shared.uRimOn.value = flags.material ? 1 : 0; shared.uAo.value = flags.ao ? 1 : 0; shared.uSunlight.value = flags.sunlight ? 1 : 0;
    view.room.ao.visible = flags.ao; view.contact.mesh.layers.set(flags.ao ? 0 : 1); view.room.air.group.visible = flags.sunlight;
    bloom.enabled = flags.bloom; cinema.enabled = flags.cinema; view.sparks.on = flags.impact; field.on = flags.grass; view.birds.on = flags.birds;
    for (const p of view.pools) p.lineOn = flags.line;
  }
  /** 지나온 길에 맞춰 해의 높이와 공기 색을 바꾼다 (Sunset 스위치) */
  function daylight() {
    const day = flags.sunset ? view.room.day || 0 : 0; shared.uDusk.value = day; cinema.uniforms.uDusk.value = day;
    sunAt(day, sun.position).multiplyScalar(28); airAt(day, scene.background);
  }
  apply();
  return {
    flags,
    get skin() { return skin; },
    set(name, on) { if (name in flags) { flags[name] = !!on; apply(); } },
    /** 스킨 바꾸기. 사실적 스킨은 처음 한 번 모양을 빚는 시간이 걸린다 (progress: 0~1) */
    async setSkin(name, progress) {
      if (name === 'real') { useRealTextures(); await view.sculptReal(progress); }
      skin = name; view.setSkin(name); apply();
    },
    resize(w, h, ratio) {
      renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); composer.setPixelRatio(ratio); composer.setSize(w, h);
      const reach = (z) => { const a = edge.set(0, 0, z).project(camera).x, b = edge.set(10, 0, z).project(camera).x; return 10 / Math.max(1e-6, b - a); }; field.wide = reach(-16) > NEAR;   // 화면 위쪽(가장 넓게 보이는 곳)에서 옆으로 보이는 거리
      cinema.uniforms.uPx.value.set(1 / (w * ratio), 1 / (h * ratio));
    },
    /** 해상도를 낮춰도 느릴 때 부른다 */
    relax() { field.relax(true); },
    /** hit: 부딪혔을 때 화면이 흔들리는 세기 */
    render(hit = 0) { daylight(); cinema.uniforms.uHit.value = Math.min(1, hit / 10); if (flags.bloom || flags.cinema) composer.render(); else renderer.render(scene, camera); },
  };
}

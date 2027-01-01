/* 빛·그림자·안개·빛 번짐. 효과마다 켜고 끄는 스위치가 있고, 스킨(장난감·사실적)에 따라 조명을 맞춘다 */
import { Color, DirectionalLight, Fog, HalfFloatType, HemisphereLight, NeutralToneMapping, NoToneMapping, PCFShadowMap, PMREMGenerator, Vector2, WebGLRenderTarget } from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { shared, SUN, useRealTextures } from './surface.js';
import { EFFECTS } from './words.js';

const LIGHT = {
  toy: { sky: 1.5, sun: 2.5, env: 0.35, exposure: 0.94, bloom: 0.24 },
  real: { sky: 0.85, sun: 2.7, env: 0.62, exposure: 0.98, bloom: 0.12 },
};

export function createGraphics(renderer, scene, camera, view, saved = {}) {
  const flags = Object.fromEntries(Object.keys(EFFECTS).map((k) => [k, saved.flags?.[k] !== false]));
  let skin = 'toy';
  scene.background = new Color('#e9e2d2');
  const sky = new HemisphereLight('#eef3ff', '#a08c7c', 1.5), sun = new DirectionalLight('#ffe3b0', 2.7);
  sun.position.copy(SUN).multiplyScalar(28); sun.target.position.set(0, 0, 0);
  const c = sun.shadow.camera; c.left = -17; c.right = 17; c.top = 24; c.bottom = -24; c.near = 1; c.far = 62;
  sun.shadow.mapSize.set(1536, 1536); sun.shadow.radius = 3; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  scene.add(sky, sun, sun.target);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  const gen = new PMREMGenerator(renderer); scene.environment = gen.fromScene(new RoomEnvironment(), 0.04).texture; gen.dispose();
  const fog = new Fog('#e6dfd0', 1, 2);

  const composer = new EffectComposer(renderer, new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4 }));
  const bloom = new UnrealBloomPass(new Vector2(4, 4), 0.26, 0.5, 1.0);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());

  const mats = Object.values(view.materials);
  function apply() {
    const L = LIGHT[skin], real = skin === 'real';
    sky.intensity = L.sky; sun.intensity = L.sun; sun.castShadow = flags.shadow; bloom.strength = L.bloom;
    renderer.toneMapping = flags.tone ? NeutralToneMapping : NoToneMapping; renderer.toneMappingExposure = L.exposure;
    scene.environmentIntensity = flags.material ? L.env : 0;
    shared.uReal.value = real && flags.material ? 1 : 0; shared.uRimOn.value = flags.material ? 1 : 0; shared.uAo.value = flags.ao ? 1 : 0; shared.uSunlight.value = flags.sunlight ? 1 : 0;
    const had = !!scene.fog; scene.fog = flags.fog ? fog : null; if (had !== flags.fog) for (const m of mats) m.needsUpdate = true;
    view.room.ao.visible = flags.ao; view.contact.mesh.layers.set(flags.ao ? 0 : 1); view.room.air.group.visible = flags.sunlight;
    for (const p of view.pools) { p.lineOn = flags.line; p.furOn = flags.fur && flags.material; }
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
    /** 카메라 거리에 맞춰 안개가 교실 뒤쪽에만 옅게 끼도록 */
    resize(w, h, ratio, distance) {
      renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); composer.setPixelRatio(ratio); composer.setSize(w, h);
      fog.near = distance + 3; fog.far = distance + 62;
    },
    render() { if (flags.bloom) composer.render(); else renderer.render(scene, camera); },
  };
}

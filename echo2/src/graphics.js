/* 빛·그림자·안개·빛 번짐. 효과마다 켜고 끄는 스위치가 있다 */
import { Color, DirectionalLight, Fog, HalfFloatType, HemisphereLight, NeutralToneMapping, NoToneMapping, PCFShadowMap, PMREMGenerator, Vector2, WebGLRenderTarget } from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const EFFECTS = { shadow: '그림자', tone: '밝기 조절', material: '재질과 테두리 빛', fog: '안개', ao: '구석 음영', bloom: '빛 번짐' };

export function createGraphics(renderer, scene, camera, view) {
  const flags = Object.fromEntries(Object.keys(EFFECTS).map((k) => [k, true]));
  scene.background = new Color('#f0dcb8');
  const sky = new HemisphereLight('#fff4e0', '#b98d6a', 1.5), sun = new DirectionalLight('#ffe3b0', 2.7);
  sun.position.set(-13, 24, -5); sun.target.position.set(0, 0, 1);
  const c = sun.shadow.camera; c.left = -17; c.right = 17; c.top = 24; c.bottom = -24; c.near = 1; c.far = 62;
  sun.shadow.mapSize.set(1536, 1536); sun.shadow.radius = 3; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  scene.add(sky, sun, sun.target);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  const gen = new PMREMGenerator(renderer); scene.environment = gen.fromScene(new RoomEnvironment(), 0.04).texture; gen.dispose();
  const fog = new Fog('#f3dcb4', 1, 2);

  const composer = new EffectComposer(renderer, new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4 }));
  const bloom = new UnrealBloomPass(new Vector2(4, 4), 0.3, 0.5, 1.0);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());

  const mats = Object.values(view.materials);
  function apply() {
    sun.castShadow = flags.shadow;
    renderer.toneMapping = flags.tone ? NeutralToneMapping : NoToneMapping; renderer.toneMappingExposure = 0.92;
    scene.environmentIntensity = flags.material ? 0.35 : 0;
    for (const m of mats) { m.userData.rim.value = flags.material ? m.userData.rimMax : 0; m.userData.rough ??= m.roughness; m.roughness = flags.material ? m.userData.rough : 1; }
    const had = !!scene.fog; scene.fog = flags.fog ? fog : null; if (had !== flags.fog) for (const m of mats) m.needsUpdate = true;
    view.room.ao.visible = flags.ao; view.contact.mesh.layers.set(flags.ao ? 0 : 1);
  }
  apply();
  return {
    flags,
    set(name, on) { if (name in flags) { flags[name] = !!on; apply(); } },
    /** 카메라 거리에 맞춰 안개가 교실 뒤쪽에만 옅게 끼도록 */
    resize(w, h, ratio, distance) {
      renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); composer.setPixelRatio(ratio); composer.setSize(w, h);
      fog.near = distance + 3; fog.far = distance + 62;
    },
    render() { if (flags.bloom) composer.render(); else renderer.render(scene, camera); },
  };
}

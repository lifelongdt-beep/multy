/* 윤기 나는 마룻바닥: 캐릭터와 책상이 옅게 비친다 (Shine 스위치). 벽·바닥 표시·윤곽선·털은 비치지 않게 NO_MIRROR 층에 둔다 */
import { PlaneGeometry, ShaderMaterial } from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

export const NO_MIRROR = 2;

export function createMirror(width, depth, z) {
  const mesh = new Reflector(new PlaneGeometry(width, depth), { textureWidth: 64, textureHeight: 64, multisample: 0, clipBias: 0.002, shader: {
    name: 'Shine', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uYard: { value: 1e4 } },
    vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv4; varying vec3 vW; void main() { vUv4 = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform float uYard; varying vec4 vUv4; varying vec3 vW;
      void main() {
        vec2 uv = vUv4.xy / vUv4.w, g = vec2(sin(vW.x * 23.0 + sin(vW.z * 3.1) * 2.0), sin(vW.z * 7.0)) * 0.0012; vec4 s = vec4(0.0);   // 나뭇결을 따라 살짝 흔들린 상
        for (int i = -2; i <= 2; i++) s += texture2D(tDiffuse, uv + g + vec2(0.0, float(i) * 0.0022)) * (i == 0 ? 0.3 : 0.175);
        float glance = 1.0 - normalize(cameraPosition - vW).y; if (s.a < 0.004) discard;
        gl_FragColor = vec4(s.rgb / max(s.a, 0.001), s.a * (0.22 + 0.6 * glance) * (0.25 + 0.75 * smoothstep(-19.0, -7.0, vW.z)) * (1.0 - smoothstep(uYard - 0.1, uYard + 0.1, vW.z)));   // 뒤쪽은 옅게, 운동장에서는 비치지 않는다
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` } });
  Object.assign(mesh.material, { transparent: true, depthWrite: false }); mesh.rotation.x = -Math.PI / 2; mesh.position.set(0, 0.01, z); mesh.renderOrder = 0.5;
  const draw = mesh.onBeforeRender; let n = 0;   // 빈 곳은 비치는 것이 없도록 배경 없이, 두 화면에 한 번만 그린다
  mesh.onBeforeRender = (renderer, scene, camera) => { if (n++ % 2) return; const bg = scene.background, a = renderer.getClearAlpha(); scene.background = null; renderer.setClearAlpha(0); camera.layers.disable(NO_MIRROR); draw.call(mesh, renderer, scene, camera); camera.layers.enable(NO_MIRROR); scene.background = bg; renderer.setClearAlpha(a); };
  return mesh;
}

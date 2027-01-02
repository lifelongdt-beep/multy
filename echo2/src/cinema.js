/* 마지막에 화면 전체에 입히는 효과: 경기장 밖만 흐린 미니어처 느낌, 또렷한 대비, 어두운 가장자리 (Cinema 스위치) */
import { Vector2 } from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

export function createCinema() {
  const pass = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uPx: { value: new Vector2(1, 1) }, uBand: { value: new Vector2(0, 1) }, uHit: { value: 0 }, uDusk: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform vec2 uPx, uBand; uniform float uHit, uDusk; varying vec2 vUv;
      void main() {
        vec2 c = vUv - 0.5; float far = dot(c, c) * 2.0, blur = smoothstep(uBand.y, uBand.y + 0.14, vUv.y) + 1.0 - smoothstep(uBand.x - 0.14, uBand.x, vUv.y); vec3 col;
        if (blur > 0.03) {   // 경기장 밖(위아래)만 흐리게. 적과 총알이 다니는 곳은 늘 또렷하다
          vec2 r = uPx * 4.5 * min(1.0, blur); col = texture2D(tDiffuse, vUv).rgb * 2.0;
          for (int i = 0; i < 10; i++) { float a = float(i) * 2.39996, k = sqrt((float(i) + 0.7) / 10.0); col += texture2D(tDiffuse, vUv + vec2(cos(a), sin(a)) * k * r).rgb; }
          col /= 12.0;
        } else { vec2 s = c * (0.0016 + 0.012 * uHit) * far; col = vec3(texture2D(tDiffuse, vUv + s).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - s).b); }
        col = 1.0 - (1.0 - col) * (1.0 - vec3(1.0, 0.56, 0.24) * uDusk * 0.4 * smoothstep(1.0, 0.0, length(vUv - vec2(0.0, 1.06))));   // 왼쪽 위에서 비껴 드는 노을빛
        float l = dot(col, vec3(0.299, 0.587, 0.114)); col = clamp(mix(vec3(l), col, 1.1), 0.0, 1.0);   // 색상은 그대로 두고 대비만 조금 살린다
        col = mix(col, col * col * (3.0 - 2.0 * col), 0.2); col *= 1.0 - 0.2 * smoothstep(0.25, 1.0, far);
        col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;   // 어두운 곳의 띠 무늬를 없앤다
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  return pass;
}

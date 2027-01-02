/* 마지막에 화면 전체에 입히는 효과: 또렷한 선, 영화 같은 색 대비(그늘은 푸르게, 밝은 곳은 따뜻하게), 어두운 가장자리 (Cinema 스위치) */
import { Vector2 } from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

export function createCinema() {
  return new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uPx: { value: new Vector2(1, 1) }, uHit: { value: 0 }, uDusk: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform vec2 uPx; uniform float uHit, uDusk; varying vec2 vUv;
      vec3 at(vec2 o) { return texture2D(tDiffuse, vUv + o * uPx).rgb; }
      void main() {
        vec2 c = vUv - 0.5; float far = dot(c, c) * 2.0; vec2 s = c * 0.014 * uHit * far; vec3 col = vec3(texture2D(tDiffuse, vUv + s).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - s).b);
        vec3 a = at(vec2(0.0, 1.0)), b = at(vec2(0.0, -1.0)), d = at(vec2(1.0, 0.0)), e = at(vec2(-1.0, 0.0)), lo = min(min(a, b), min(d, e)), hi = max(max(a, b), max(d, e));
        vec3 amp = sqrt(clamp(min(lo, 1.0 - hi) / max(hi, 0.001), 0.0, 1.0)) * -0.16; col = clamp((col + (a + b + d + e) * amp) / (1.0 + 4.0 * amp), 0.0, 1.0);   // 이미 또렷한 경계는 덜, 흐린 결은 더 또렷하게
        col = 1.0 - (1.0 - col) * (1.0 - vec3(1.0, 0.56, 0.24) * uDusk * 0.3 * smoothstep(1.0, 0.0, length(vUv - vec2(0.0, 1.06))));   // 왼쪽 위에서 비껴 드는 노을빛
        float l = dot(col, vec3(0.299, 0.587, 0.114)); col = mix(vec3(l), col, 1.16);
        col += mix(vec3(-0.012, 0.0, 0.03), vec3(0.03, 0.012, -0.02), smoothstep(0.15, 0.75, l)) * (1.0 - abs(l * 2.0 - 1.0) * 0.6);
        col = clamp(col, 0.0, 1.0); col = mix(col, col * col * (3.0 - 2.0 * col), 0.38); col *= 1.0 - 0.32 * smoothstep(0.22, 1.05, far);
        col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;   // 어두운 곳의 띠 무늬를 없앤다
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

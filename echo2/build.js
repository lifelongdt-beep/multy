/* 게임 전체를 파일 하나(dist/index.html)로 묶는다:  npm run build */
import fs from 'node:fs';
import { build } from 'esbuild';
const at = (p) => new URL(p, import.meta.url).pathname;

/** 1편 소리 설정과 섞이지 않게, 묶을 때만 저장 이름을 2편 것으로 바꾼다 (1편 파일은 그대로) */
const ownSoundKey = { name: 'own-sound-key', setup(b) {
  b.onLoad({ filter: /[\\/]src[\\/]audio\.js$/ }, ({ path }) => {
    const src = fs.readFileSync(path, 'utf8'), out = src.replaceAll("'echo-sound'", "'echo2-sound'");
    if (out === src) throw new Error('1편 audio.js의 저장 이름이 바뀌었어요. build.js를 확인하세요');
    return { contents: out, loader: 'js' };
  });
} };

const r = await build({ entryPoints: [at('src/main.js')], bundle: true, minify: true, write: false, format: 'iife', target: 'es2021', charset: 'utf8', loader: { '.webp': 'dataurl' }, legalComments: 'eof', plugins: [ownSoundKey] });
if (r.warnings.length) throw new Error('묶는 중에 경고가 있어요: ' + r.warnings.map((w) => w.text).join(', '));   // 같은 이름의 기능이 두 번 있으면 앞의 것이 조용히 사라진다
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script');
fs.mkdirSync(at('dist'), { recursive: true });
fs.writeFileSync(at('dist/index.html'), fs.readFileSync(at('index.html'), 'utf8').replace('<!--APP-->', () => `<script>${js}</script>`));
console.log(`dist/index.html ${(fs.statSync(at('dist/index.html')).size / 1024).toFixed(0)}KB`);

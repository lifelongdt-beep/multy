# 에코러시 2 · 3D 학교 시험판

1편의 규칙(`../src/sim.js`)을 그대로 쓰고, 화면만 3D로 바꾼 시험판입니다. 1편 파일은 고치지 않습니다.

```bash
npm ci                 # 처음 한 번
npm test               # 규칙·모양·화면 옮기기 검사
npm run build          # dist/index.html 파일 하나로 묶기
npm run test:browser   # 묶은 파일을 실제 브라우저에서 검사 (Playwright 필요)
```

`dist/index.html`은 인터넷 연결 없이 브라우저로 바로 열립니다.

| 파일 | 하는 일 |
|---|---|
| `src/main.js` | 게임 진행, 저장, 일시정지, 결과 |
| `src/view.js` | 규칙의 상태를 읽어 3D로 옮김 (규칙의 값은 바꾸지 않음) |
| `src/models.js`, `src/classroom.js` | 캐릭터·아이템·교실 모양 |
| `src/graphics.js` | 빛과 효과 6가지, 효과별 스위치 |
| `src/scaler.js` | 느려지면 해상도를 자동으로 낮춤 |
| `src/input.js`, `src/hud.js` | 조작, 글자 화면 |

저장 이름은 `echo2-`로 시작하므로 1편 기록과 섞이지 않습니다.
3D 라이브러리는 [three.js](https://threejs.org) 0.188.0 (MIT)입니다.

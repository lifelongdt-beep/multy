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
| `src/models.js`, `src/classroom.js` | 장난감 스타일의 캐릭터·아이템, 교실 모양 |
| `src/real.js`, `src/sculpt.js` | 사실적 스타일의 캐릭터와, 그 모양을 빚는 도구 |
| `src/forms.js` | 에코(과거의 나)의 상징물 20가지 (1편과 같은 것, 같은 순서) |
| `src/surface.js` | 천·피부·나무·금속 같은 재질과 팔다리 관절 |
| `src/motion.js` | 걸은 거리에 맞춘 걸음걸이 |
| `src/faces.js`, `src/mood.js` | 사람 얼굴의 열 가지 표정과, 언제 어떤 표정을 지을지 |
| `src/graphics.js` | 빛과 효과 9가지, 효과별 스위치, 그림 스타일 바꾸기 |
| `src/words.js` | 화면에 나오는 모든 말 (짧은 영어) |
| `src/scaler.js` | 느려지면 해상도를 자동으로 낮춤 |
| `src/input.js`, `src/hud.js` | 조작, 글자 화면 |

전 세계에서 쓸 수 있게 화면의 글은 아이콘과 숫자로 줄이고, 꼭 필요한 말만 `src/words.js`에 영어로 둡니다.
사람 캐릭터는 두 스타일 모두 2등신으로 귀엽게, 표정은 다양하게 만듭니다.
에코는 사람 모습을 쓰지 않습니다. 한 판이 끝날 때마다 기억 별, 메아리 새, 기록 로봇…이 차례로 동료가 됩니다.

저장 이름은 `echo2-`로 시작하므로 1편 기록과 섞이지 않습니다.
3D 라이브러리는 [three.js](https://threejs.org) 0.188.0 (MIT)입니다.
